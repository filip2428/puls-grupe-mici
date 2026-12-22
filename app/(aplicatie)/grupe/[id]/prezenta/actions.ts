"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ceruteLider } from "@/lib/auth/sesiune";
import { scrieAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { intalniri, membri, type StarePrezenta } from "@/lib/db/schema";
import { verificaAccesGrupa } from "@/lib/interogari/acces";
import { salveazaSchimbarile } from "@/lib/interogari/prezenta";
import { sePoateFacePrezenta } from "@/lib/interogari/seri-grupe";
import {
  pierderiIntalnire,
  stergeIntalnireDefinitiv,
} from "@/lib/interogari/stergere";
import { dataAzi, esteDataValida } from "@/lib/util/date";

/** Ce s-a schimbat pe foaie de la ultima salvare. */
export type SchimbariFoaie = {
  stari: Record<string, StarePrezenta>;
  /** `subiect`, `nota` - doar dacă s-a scris în ele. */
  texte: Record<string, string>;
};

const text = (maxim: number) =>
  z
    .string()
    .trim()
    .max(maxim)
    .transform((v) => (v ? v : null))
    .optional();

const schema = z.object({
  data: z.string().refine(esteDataValida, "Data nu e validă."),
  subiect: text(120),
  nota: text(2000),
  stari: z.record(z.string(), z.enum(["prezent", "absent", "motivat"])),
});

export type StareMusafir = {
  eroare?: string;
  /** Musafirul creat, ca să apară imediat pe foaie, fără reîncărcare. */
  musafir?: { id: number; nume: string };
};

/**
 * Adaugă un musafir (cineva venit în vizită) la o grupă.
 *
 * Musafirul NU devine membru al grupei: apare separat pe foaia de prezență,
 * nu intră în statistici și nu declanșează alerte de absență. Când grupa
 * hotărăște că e parte din ea, se apasă „Primește în grupă".
 */
export async function adaugaMusafir(
  grupaId: number,
  _stare: StareMusafir,
  formData: FormData,
): Promise<StareMusafir> {
  const lider = await ceruteLider();
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) return { eroare: "Nu ai acces la grupa asta." };

  const nume = String(formData.get("nume") ?? "").trim();
  if (nume.length < 2) return { eroare: "Scrie numele musafirului." };
  if (nume.length > 80) return { eroare: "Numele e prea lung." };

  const telefonScris = String(formData.get("telefon") ?? "").trim();

  const [creat] = await db
    .insert(membri)
    .values({
      grupaId,
      nume,
      telefon: telefonScris ? telefonScris.slice(0, 30) : null,
      status: "musafir",
    })
    .returning({ id: membri.id, nume: membri.nume });

  await scrieAudit(lider.id, "musafir:adaugat", {
    grupaId,
    membruId: creat.id,
    nume,
  });

  revalidatePath(`/grupe/${grupaId}`);
  return { musafir: creat };
}

/**
 * Șterge prezența unei zile întregi - de obicei pentru că a fost completată
 * din greșeală pe altă dată. Dispar toate bifele, subiectul și nota zilei;
 * pulsiștii și musafirii rămân neatinși.
 */
export async function stergeIntalnirea(grupaId: number, data: string) {
  const lider = await ceruteLider();
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) return;

  const [intalnire] = await db
    .select({ id: intalniri.id })
    .from(intalniri)
    .where(and(eq(intalniri.grupaId, grupaId), eq(intalniri.data, data)));
  if (!intalnire) return;

  const pierderi = await pierderiIntalnire(intalnire.id);
  await stergeIntalnireDefinitiv(intalnire.id);
  await scrieAudit(lider.id, "prezenta:stearsa", {
    grupaId,
    data,
    prezente: pierderi?.prezente ?? 0,
  });

  revalidatePath("/", "layout");
  redirect(`/grupe/${grupaId}`);
}

/**
 * Salvează ce s-a atins pe foaia de prezență a unei grupe.
 *
 * Se cheamă singură la fiecare bifă. Întoarce `eroare` doar când liderul
 * chiar trebuie să știe ceva; altfel, obiect gol = salvat.
 */
export async function salveazaBifele(
  grupaId: number,
  data: string,
  schimbari: SchimbariFoaie,
): Promise<{ eroare?: string }> {
  const lider = await ceruteLider();
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) return { eroare: "Nu mai ai acces la grupa asta." };

  const rezultat = schema.safeParse({
    data,
    ...schimbari.texte,
    stari: schimbari.stari,
  });
  if (!rezultat.success) {
    return { eroare: rezultat.error.issues[0]?.message ?? "Date invalide." };
  }
  if (rezultat.data.data > dataAzi()) {
    return { eroare: "Nu poți face prezența pentru o zi din viitor." };
  }
  if (!(await sePoateFacePrezenta(grupaId, rezultat.data.data))) {
    return { eroare: "Ziua asta nu e în calendar ca seară pe grupe mici." };
  }

  const salvat = await salveazaSchimbarile({
    grupaId,
    liderId: lider.id,
    prinInlocuire: acces.prinInlocuire,
    ...rezultat.data,
  });

  if (salvat.deJurnal) {
    await scrieAudit(
      lider.id,
      salvat.eraNoua ? "prezenta:creata" : "prezenta:modificata",
      { grupaId, data: rezultat.data.data, prinInlocuire: acces.prinInlocuire },
    );
  }

  revalidatePath(`/grupe/${grupaId}`);
  revalidatePath("/grupe");
  revalidatePath("/admin");
  return {};
}
