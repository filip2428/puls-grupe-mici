"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { scrieAudit } from "@/lib/audit";
import { ceruteLider } from "@/lib/auth/sesiune";
import type { SchimbariFoaie } from "@/app/(aplicatie)/grupe/[id]/prezenta/actions";
import {
  foaiaSlujirii,
  programareCuPrezenta,
  salveazaSchimbarileSlujirii,
  verificaAccesProgramare,
} from "@/lib/interogari/prezenta-slujire";
import { dataAzi } from "@/lib/util/date";

const schema = z.object({
  nota: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v ? v : null))
    .optional(),
  stari: z.record(z.string(), z.enum(["prezent", "absent", "motivat"])),
});

/** Salvează ce s-a atins pe foaia unei slujiri. Se cheamă la fiecare bifă. */
export async function salveazaBifeleSlujirii(
  programareId: number,
  schimbari: SchimbariFoaie,
): Promise<{ eroare?: string }> {
  const lider = await ceruteLider();

  const programare = await programareCuPrezenta(programareId);
  if (!programare) return { eroare: "Slujirea asta nu mai există." };

  const acces = await verificaAccesProgramare(lider, programare);
  if (!acces.permis) return { eroare: "Nu mai ai acces la slujirea asta." };

  if (programare.data > dataAzi()) {
    return { eroare: "Slujirea nu a avut loc încă." };
  }

  const rezultat = schema.safeParse({
    ...schimbari.texte,
    stari: schimbari.stari,
  });
  if (!rezultat.success) {
    return { eroare: rezultat.error.issues[0]?.message ?? "Date invalide." };
  }

  const foaie = await foaiaSlujirii(programare);
  const salvat = await salveazaSchimbarileSlujirii({
    programareId,
    liderId: lider.id,
    peLista: foaie.persoane.map((p) => p.id),
    ...rezultat.data,
  });

  if (salvat.deJurnal) {
    await scrieAudit(
      lider.id,
      salvat.eraNoua
        ? "prezenta-slujire:creata"
        : "prezenta-slujire:modificata",
      {
        programareId,
        data: programare.data,
        prinInlocuire: acces.prinInlocuire,
      },
    );
  }

  revalidatePath(`/slujiri/programare/${programareId}/prezenta`);
  revalidatePath("/slujiri");
  for (const g of programare.grupe) revalidatePath(`/grupe/${g.id}`);
  revalidatePath("/grupe");
  return {};
}
