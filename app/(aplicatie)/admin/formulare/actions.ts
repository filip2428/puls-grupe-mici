"use server";

import { createHash } from "node:crypto";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { dinLucru, inLucru } from "@/componente/formular/legaturi";
import { scrieAudit } from "@/lib/audit";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { db } from "@/lib/db";
import {
  evenimente,
  formulare,
  imaginiFormular,
  persoaneRaspuns,
  raspunsuri,
  type Formular,
} from "@/lib/db/schema";
import {
  MODELE,
  esteModel,
  formularDinModel,
  type Model,
} from "@/lib/formulare/modele";
import { esteInscriere } from "@/lib/formulare/inscriere";
import { PRIMA_PAGINA } from "@/lib/formulare/pagini";
import {
  ceMaiLipseste,
  linkCurat,
  linkDeGrup,
  type FormularDeEditat,
} from "@/lib/formulare/pregatire";
import {
  CAMPURI_FISA,
  LA_TRIMITERE,
  LIMITE,
  TIPURI,
  esteSpecial,
  type CampFisa,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";
import {
  codNou,
  curataPozele,
  faFisaDeMusafir,
  formularul,
  intrebarileLui,
  leagaPersoana,
  refaCheile,
} from "@/lib/interogari/formulare";
import {
  noteazaInvitatia,
  primesteCuFisaNoua,
  primestePeFisa,
  primesteToateSimple,
  type RezultatPrimire,
} from "@/lib/interogari/inscrieri";
import { esteDataValida, momentulAcum } from "@/lib/util/date";
import { acelasiNume } from "@/lib/util/text";

export type StareFormular = { eroare?: string; reusit?: boolean };

function improspateaza() {
  revalidatePath("/admin/formulare", "layout");
  revalidatePath("/calendar");
  revalidatePath("/f/[cod]", "page");
}

/** Face un formular nou dintr-un model și te duce direct în editor. */
export async function creeazaFormular(cerut: Model, evenimentId: number | null) {
  const admin = await ceruteAdmin();
  const model = esteModel(cerut) ? cerut : "gol";
  const [intalnire] = Number.isInteger(evenimentId)
    ? await db
        .select({
          id: evenimente.id,
          titlu: evenimente.titlu,
          data: evenimente.data,
          ora: evenimente.ora,
          locatie: evenimente.locatie,
        })
        .from(evenimente)
        .where(eq(evenimente.id, evenimentId as number))
    : [];
  const inceput = formularDinModel(model, intalnire ?? null);

  const inscriere = MODELE.find((m) => m.cheie === model)?.inscriere ?? false;
  let inchideLa: string | null = null;
  if (intalnire && inscriere) {
    // Înscrierea se închide când începe seara.
    const { data, ora } = intalnire;
    const inceputul = `${data}T${/^\d{2}:\d{2}$/.test(ora ?? "") ? ora : "23:59"}`;
    if (inceputul > momentulAcum()) inchideLa = inceputul;
  }

  const [nou] = await db
    .insert(formulare)
    .values({
      cod: codNou(),
      titlu: inceput.titlu,
      descriere: inceput.descriere || null,
      intrebari: JSON.stringify(inceput.intrebari),
      unSingurRaspuns: inceput.unSingurRaspuns,
      mesajFinal: inceput.mesajFinal || null,
      mesajInchis: inceput.mesajInchis || null,
      inchideLa,
      evenimentId: intalnire?.id ?? null,
      prezentaDupaInscrieri: inscriere,
      creatDeId: admin.id,
    })
    .returning({ id: formulare.id });
  await scrieAudit(admin.id, "formular:creat", {
    formularId: nou.id,
    titlu: inceput.titlu,
  });
  improspateaza();
  redirect(`/admin/formulare/${nou.id}/modifica`);
}

/** Copia pornește ca ciornă, fără răspunsuri și fără data de închidere veche. */
export async function copiazaFormularul(formularId: number) {
  const admin = await ceruteAdmin();
  const f = await formularul(formularId);
  if (!f) redirect("/admin/formulare");

  const [nou] = await db
    .insert(formulare)
    .values({
      cod: codNou(),
      titlu: f.titlu,
      descriere: f.descriere,
      imagineId: f.imagineId,
      intrebari: f.intrebari,
      unSingurRaspuns: f.unSingurRaspuns,
      locuri: f.locuri,
      mesajFinal: f.mesajFinal,
      mesajInchis: f.mesajInchis,
      butonText: f.butonText,
      butonLink: f.butonLink,
      grupHarvest: f.grupHarvest,
      grupAltii: f.grupAltii,
      prezentaDupaInscrieri: f.prezentaDupaInscrieri,
      creatDeId: admin.id,
    })
    .returning({ id: formulare.id });
  await scrieAudit(admin.id, "formular:creat", {
    formularId: nou.id,
    titlu: f.titlu,
    copieDupa: f.id,
  });
  improspateaza();
  redirect(`/admin/formulare/${nou.id}/modifica`);
}

const schemaId = z.string().regex(/^[a-z0-9]{2,24}$/i);
const schemaTinta = z.union([z.literal(LA_TRIMITERE), schemaId]);
const schemaVarianta = z.string().max(LIMITE.varianta);

/** Cel mult atâtea trimiteri la o întrebare; la „grupa" e câte una de grupă. */
const MAX_SALTURI = 200;

const schemaIntrebare = z.object({
  // Astea două înseamnă altceva într-o trimitere.
  id: schemaId.refine((id) => id !== LA_TRIMITERE && id !== PRIMA_PAGINA),
  tip: z.enum(Object.keys(TIPURI) as [TipIntrebare, ...TipIntrebare[]]),
  titlu: z.string().max(LIMITE.titlu),
  descriere: z.string().max(LIMITE.descriere),
  obligatorie: z.boolean(),
  variante: z.array(schemaVarianta).max(LIMITE.variante),
  cuAlta: z.boolean(),
  maiMulti: z.boolean(),
  capatMic: z.string().max(60),
  capatMare: z.string().max(60),
  salturi: z
    .record(schemaVarianta, schemaTinta)
    .refine((s) => Object.keys(s).length <= MAX_SALTURI)
    .optional(),
  limite: z
    .record(schemaVarianta, z.number().int().min(1).max(5000))
    .refine((l) => Object.keys(l).length <= LIMITE.variante)
    .optional(),
  seRedeschide: z.boolean().optional(),
  apoi: schemaTinta.optional(),
  telefonMusafir: z.boolean().optional(),
  camp: z.enum(Object.keys(CAMPURI_FISA) as [CampFisa, ...CampFisa[]]).optional(),
});

const schemaFormular = z.object({
  titlu: z.string().max(LIMITE.titlu),
  descriere: z.string().max(LIMITE.descriere),
  imagineId: z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .nullable(),
  intrebari: z.array(schemaIntrebare).max(LIMITE.intrebari),
  unSingurRaspuns: z.boolean(),
  inchideLa: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/)
    .refine((v) => esteDataValida(v.slice(0, 10)))
    .nullable(),
  locuri: z.number().int().min(1).max(5000).nullable(),
  mesajFinal: z.string().max(LIMITE.descriere),
  mesajInchis: z.string().max(LIMITE.descriere),
  butonText: z.string().max(60),
  butonLink: z.string().max(500),
  grupHarvest: z.string().max(500),
  grupAltii: z.string().max(500),
  evenimentId: z.number().int().positive().nullable(),
  prezentaDupaInscrieri: z.boolean(),
});

/** Salvează tot formularul. O cheamă editorul, singur, după fiecare schimbare. */
export async function salveazaFormularul(
  formularId: number,
  brut: FormularDeEditat,
): Promise<StareFormular> {
  await ceruteAdmin();
  const f = await formularul(formularId);
  if (!f) return { eroare: "Formularul a fost șters între timp." };

  const citit = schemaFormular.safeParse(brut);
  if (!citit.success) return { eroare: "Ceva e prea lung sau scris greșit." };
  const date = citit.data;

  const ids = date.intrebari.map((i) => i.id);
  const speciale = date.intrebari.filter((i) => esteSpecial(i.tip)).map((i) => i.tip);
  const campuri = date.intrebari.flatMap((i) => (i.camp ? [i.camp] : []));
  if ([ids, speciale, campuri].some((l) => new Set<string>(l).size !== l.length)) {
    return { eroare: "O întrebare apare de două ori." };
  }

  // Prin aceleași funcții ca în editor: chei fără variantă, trimiteri înapoi
  // sau spre secțiuni care nu mai sunt, bife de la alt tip - toate cad aici.
  const intrebari = dinLucru(date.intrebari.map(inLucru));

  const link = linkCurat(date.butonLink);
  if (link === null) return { eroare: "Linkul butonului nu e bun." };
  const grupHarvest = linkDeGrup(date.grupHarvest);
  const grupAltii = linkDeGrup(date.grupAltii);
  if (grupHarvest === null || grupAltii === null) {
    return {
      eroare: "Linkul grupului trebuie să fie o invitație: https://chat.whatsapp.com/...",
    };
  }
  // Un părinte își înscrie toți copiii de pe același telefon.
  const unSingurRaspuns = date.unSingurRaspuns && !esteInscriere(intrebari);

  if (f.stare === "deschis") {
    const [prima] = ceMaiLipseste({ ...date, intrebari });
    if (prima) return { eroare: prima };
  }
  if (date.evenimentId !== null) {
    const [e] = await db
      .select({ id: evenimente.id })
      .from(evenimente)
      .where(eq(evenimente.id, date.evenimentId));
    if (!e) return { eroare: "Întâlnirea a fost ștearsă din calendar." };
  }

  await db
    .update(formulare)
    .set({
      titlu: date.titlu.trim(),
      descriere: date.descriere.trim() || null,
      imagineId: date.imagineId,
      intrebari: JSON.stringify(intrebari),
      unSingurRaspuns,
      inchideLa: date.inchideLa,
      locuri: date.locuri,
      mesajFinal: date.mesajFinal.trim() || null,
      mesajInchis: date.mesajInchis.trim() || null,
      butonText: date.butonText.trim() || null,
      butonLink: link || null,
      grupHarvest: grupHarvest || null,
      grupAltii: grupAltii || null,
      evenimentId: date.evenimentId,
      prezentaDupaInscrieri: date.prezentaDupaInscrieri,
    })
    .where(eq(formulare.id, f.id));
  if (unSingurRaspuns !== f.unSingurRaspuns) {
    await refaCheile(f.id, unSingurRaspuns);
  }
  improspateaza();
  return { reusit: true };
}

function pentruVerificare(f: Formular): FormularDeEditat {
  return {
    ...f,
    descriere: f.descriere ?? "",
    intrebari: intrebarileLui(f),
    mesajFinal: f.mesajFinal ?? "",
    mesajInchis: f.mesajInchis ?? "",
    butonText: f.butonText ?? "",
    butonLink: f.butonLink ?? "",
    grupHarvest: f.grupHarvest ?? "",
    grupAltii: f.grupAltii ?? "",
  };
}

/** Deschide sau închide formularul. */
export async function schimbaStarea(
  formularId: number,
  stare: "deschis" | "inchis",
): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  const f = await formularul(formularId);
  if (!f) return { eroare: "Formularul a fost șters între timp." };

  if (stare === "deschis") {
    const lipsuri = ceMaiLipseste(pentruVerificare(f));
    if (lipsuri.length > 0) return { eroare: lipsuri.join(" ") };
    if (f.inchideLa && f.inchideLa <= momentulAcum()) {
      return {
        eroare: "Data de închidere a trecut. Schimb-o sau scoate-o din „Modifică”.",
      };
    }
  }

  await db
    .update(formulare)
    .set({ stare: stare === "deschis" ? "deschis" : "inchis" })
    .where(eq(formulare.id, f.id));
  await scrieAudit(admin.id, `formular:${stare === "deschis" ? "deschis" : "inchis"}`, {
    formularId: f.id,
    titlu: f.titlu,
  });
  improspateaza();
  return { reusit: true };
}

/** Cât poate avea o poză după micșorarea din browser. */
const MAX_POZA = 400 * 1024;

/** Păstrează poza de sus. Vine deja micșorată, ca JPEG în base64. */
export async function incarcaPoza(
  base64: string,
): Promise<{ id: string } | { eroare: string }> {
  await ceruteAdmin();
  if (typeof base64 !== "string" || base64.length > MAX_POZA * 1.4) {
    return { eroare: "Poza e prea mare." };
  }
  const octeti = Buffer.from(base64, "base64");
  const eJpeg = octeti[0] === 0xff && octeti[1] === 0xd8 && octeti[2] === 0xff;
  if (!eJpeg || octeti.length > MAX_POZA) {
    return { eroare: "Poza nu s-a putut citi." };
  }

  const id = createHash("sha256").update(octeti).digest("hex").slice(0, 32);
  await db
    .insert(imaginiFormular)
    .values({ id, date: octeti.toString("base64") })
    .onConflictDoUpdate({ target: imaginiFormular.id, set: { creatLa: new Date() } });
  await curataPozele();
  return { id };
}

/** Șterge formularul cu tot cu răspunsuri. Cere titlul scris, ca la oameni. */
export async function stergeFormularul(
  formularId: number,
  _stare: StareFormular,
  formData: FormData,
): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  const f = await formularul(formularId);
  if (!f) redirect("/admin/formulare");
  if (!acelasiNume(String(formData.get("confirmare") ?? ""), f.titlu || "formular")) {
    return { eroare: "Titlul nu se potrivește." };
  }

  await db.transaction(async (tx) => {
    await tx.delete(persoaneRaspuns).where(eq(persoaneRaspuns.formularId, f.id));
    await tx.delete(raspunsuri).where(eq(raspunsuri.formularId, f.id));
    await tx.delete(formulare).where(eq(formulare.id, f.id));
  });
  await curataPozele();
  await scrieAudit(admin.id, "formular:sters", { titlu: f.titlu });
  improspateaza();
  redirect("/admin/formulare");
}

/** Șterge un răspuns, ca omul să-l poată trimite din nou. */
export async function stergeRaspunsul(
  formularId: number,
  raspunsId: number,
): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  const [r] = await db
    .select({ id: raspunsuri.id })
    .from(raspunsuri)
    .where(and(eq(raspunsuri.id, raspunsId), eq(raspunsuri.formularId, formularId)));
  if (!r) return { eroare: "Răspunsul era deja șters." };

  await db.transaction(async (tx) => {
    await tx.delete(persoaneRaspuns).where(eq(persoaneRaspuns.raspunsId, r.id));
    await tx.delete(raspunsuri).where(eq(raspunsuri.id, r.id));
  });
  await scrieAudit(admin.id, "formular:raspuns-sters", { formularId, raspunsId });
  improspateaza();
  return { reusit: true };
}

/** „De lămurit": numele scris de mână e chiar pulsistul ăsta. */
export async function leagaDePulsist(
  persoanaId: number,
  membruId: number,
): Promise<StareFormular> {
  await ceruteAdmin();
  if (!Number.isInteger(persoanaId) || !Number.isInteger(membruId)) {
    return { eroare: "Alege un pulsist din listă." };
  }
  const rezultat = await leagaPersoana(persoanaId, membruId);
  if (rezultat === "a-raspuns-deja") {
    return {
      eroare: "Pulsistul ăsta are deja un răspuns aici. Șterge unul dintre ele.",
    };
  }
  if (rezultat === "disparut") {
    return { eroare: "Răspunsul s-a schimbat între timp. Reîncarcă pagina." };
  }
  improspateaza();
  return { reusit: true };
}

/** E nou pe la noi: primește fișă de musafir, fără grupă. */
export async function faMusafir(
  persoanaId: number,
  oricum: boolean,
): Promise<StareFormular & { dublura?: boolean }> {
  const admin = await ceruteAdmin();
  if (!Number.isInteger(persoanaId)) return { eroare: "Reîncarcă pagina." };
  const r = await faFisaDeMusafir(persoanaId, oricum === true);
  if (r.fel === "disparut") {
    return { eroare: "Răspunsul s-a schimbat între timp. Reîncarcă pagina." };
  }
  if (r.fel === "dublura") {
    return {
      dublura: true,
      eroare: `${r.nume}${r.grupaNume ? ` din ${r.grupaNume}` : ""} e deja în aplicație. Dacă e altcineva cu același nume, apasă încă o dată.`,
    };
  }
  await scrieAudit(admin.id, "musafir:adaugat", {
    membruId: r.membruId,
    nume: r.nume,
    dinFormular: true,
  });
  // Musafirul nou apare și la Nerepartizați, și la Pulsiști.
  revalidatePath("/", "layout");
  return { reusit: true };
}

/** Leagă un formular făcut deja de o întâlnire din calendar. */
export async function leagaDeIntalnire(
  formularId: number,
  evenimentId: number,
): Promise<StareFormular> {
  await ceruteAdmin();
  if (!Number.isInteger(formularId) || !Number.isInteger(evenimentId)) {
    return { eroare: "Alege un formular din listă." };
  }
  const [e] = await db
    .select({ id: evenimente.id, data: evenimente.data })
    .from(evenimente)
    .where(eq(evenimente.id, evenimentId));
  if (!e) return { eroare: "Întâlnirea a fost ștearsă din calendar." };
  const legate = await db
    .update(formulare)
    .set({ evenimentId })
    .where(eq(formulare.id, formularId))
    .returning({ id: formulare.id });
  if (legate.length === 0) return { eroare: "Formularul a fost șters între timp." };
  improspateaza();
  redirect(`/calendar?luna=${e.data.slice(0, 7)}&zi=${e.data}`);
}

/** „De lămurit": nu e nimeni din aplicație, rămâne doar un nume. */
export async function lasaDoarNumele(persoanaId: number): Promise<StareFormular> {
  await ceruteAdmin();
  if (!Number.isInteger(persoanaId)) return { eroare: "Reîncarcă pagina." };
  await db
    .update(persoaneRaspuns)
    .set({ lamurit: true })
    .where(eq(persoaneRaspuns.id, persoanaId));
  improspateaza();
  return { reusit: true };
}

/* ------------------------------------------------- înscrierile la Puls */

const DISPARUT = "Înscrierea s-a schimbat între timp. Reîncarcă pagina.";

async function dupaPrimire(liderId: number, r: RezultatPrimire): Promise<StareFormular> {
  if (r.fel === "disparut") return { eroare: DISPARUT };
  if (r.fel === "deja") return { eroare: "A primit-o deja altcineva. Reîncarcă pagina." };
  await scrieAudit(liderId, r.fisaNoua ? "membru:adaugat" : "membru:modificat", {
    membruId: r.membruId,
    nume: r.nume,
    dinFormular: true,
  });
  // Fișa apare la Pulsiști, la Nerepartizați și la grupa ei.
  revalidatePath("/", "layout");
  return { reusit: true };
}

/** Face fișa din înscriere. */
export async function primesteInscrierea(raspunsId: number): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  if (!Number.isInteger(raspunsId)) return { eroare: DISPARUT };
  return dupaPrimire(admin.id, await primesteCuFisaNoua(raspunsId));
}

/** E deja în aplicație: trece pe fișa lui doar ce a rămas bifat. */
export async function actualizeazaFisa(
  raspunsId: number,
  membruId: number,
  bifate: string[],
): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  const chei = z.array(z.string().max(30)).max(30).safeParse(bifate);
  if (!Number.isInteger(raspunsId) || !Number.isInteger(membruId) || !chei.success) {
    return { eroare: DISPARUT };
  }
  return dupaPrimire(admin.id, await primestePeFisa(raspunsId, membruId, chei.data));
}

/** Face fișe pentru toți cei la care nu e nimic de hotărât. */
export async function primesteToate(formularId: number): Promise<StareFormular> {
  const admin = await ceruteAdmin();
  const f = await formularul(formularId);
  if (!f) return { eroare: "Formularul a fost șters între timp." };
  const cati = await primesteToateSimple(f);
  await scrieAudit(admin.id, "pulsisti:primiti", { cati, formularId: f.id });
  revalidatePath("/", "layout");
  return { reusit: true };
}

/** I-a scris părintelui pe WhatsApp sau știe că e deja în grup. */
export async function amInvitat(raspunsIds: number[]): Promise<StareFormular> {
  await ceruteAdmin();
  const ids = z.array(z.number().int().positive()).max(50).safeParse(raspunsIds);
  if (!ids.success) return { eroare: DISPARUT };
  await noteazaInvitatia(ids.data);
  revalidatePath("/admin/formulare", "layout");
  return { reusit: true };
}
