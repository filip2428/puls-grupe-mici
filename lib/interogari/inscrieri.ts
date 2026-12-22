import "server-only";

import { and, count, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  biserici,
  formulare,
  grupe,
  membri,
  raspunsuri,
  type Formular,
} from "@/lib/db/schema";
import {
  dateleInscrierii,
  diferentele,
  esteInscriere,
  mesajInvitatie,
  parintiiInOrdineaFisei,
  type DateInscriere,
  type Diferenta,
  type FisaDeComparat,
  type GrupParinti,
} from "@/lib/formulare/inscriere";
import { citesteIntrebari, citesteValori } from "@/lib/formulare/tipuri";
import { gasesteSauCreeaza } from "@/lib/interogari/biserici";
import type { RaspunsPropriu } from "@/lib/interogari/formulare";
import { dataAzi } from "@/lib/util/date";
import { numarDeWhatsapp } from "@/lib/util/telefon";
import { acelasiNume, poateAcelasiOm } from "@/lib/util/text";

/**
 * Înscrierile la Puls, de la răspunsul părintelui la fișă.
 *
 * Pagina publică nu scrie niciodată pe o fișă: înscrierea așteaptă până o
 * primește un coordonator. De acolo pleacă înapoi doar linkul grupului, și
 * doar către telefonul care tocmai a trimis o înscriere.
 */

const linkulGrupului = (f: Formular, grup: GrupParinti) =>
  grup === "harvest" ? f.grupHarvest : f.grupAltii;

/** Încă nu s-a primit sau s-a schimbat ceva în ea după aceea. */
const eNoua = or(
  isNull(raspunsuri.primitLa),
  gt(raspunsuri.modificatLa, raspunsuri.primitLa),
);

/* -------------------------------------------------------- pagina publică */

/** Pune la fiecare înscriere trimisă de pe telefonul ăsta copilul și grupul ei. */
export function cuInvitatiile(f: Formular, ale: RaspunsPropriu[]): RaspunsPropriu[] {
  const intrebari = citesteIntrebari(f.intrebari);
  if (!esteInscriere(intrebari)) return ale;
  return ale.map((r) => {
    const { nume, parinti } = dateleInscrierii(intrebari, r.valori);
    const [eu, altul] = parinti;
    const link = eu && linkulGrupului(f, eu.grup);
    const numar = numarDeWhatsapp(altul?.telefon ?? null);
    const linkulLui = altul && linkulGrupului(f, altul.grup);
    return {
      ...r,
      copil: nume,
      invitatie: link
        ? {
            link,
            altul:
              altul && numar && linkulLui
                ? {
                    nume: altul.nume,
                    whatsapp: `https://wa.me/${numar}?text=${encodeURIComponent(
                      `Aici e grupul de WhatsApp al părinților de la Puls: ${linkulLui}`,
                    )}`,
                  }
                : null,
          }
        : null,
    };
  });
}

/** Părintele a apăsat pe invitație: nu mai trebuie să-i scrie nimeni. */
export async function aDeschisInvitatia(
  formularId: number,
  raspunsId: number,
  cheieHash: string,
) {
  await db
    .update(raspunsuri)
    .set({ invitatLa: new Date() })
    .where(
      and(
        eq(raspunsuri.id, raspunsId),
        eq(raspunsuri.formularId, formularId),
        eq(raspunsuri.cheieHash, cheieHash),
        isNull(raspunsuri.invitatLa),
      ),
    );
}

/* ------------------------------------------------------ pentru coordonatori */

/** Câte înscrieri așteaptă, la fiecare formular de înscriere. */
export async function inscrieriInAsteptare(): Promise<Map<number, number>> {
  const randuri = await db
    .select({ id: raspunsuri.formularId, c: count() })
    .from(raspunsuri)
    .innerJoin(formulare, eq(formulare.id, raspunsuri.formularId))
    .where(and(sql`${formulare.intrebari} like '%"camp":"%'`, eNoua))
    .groupBy(raspunsuri.formularId);
  return new Map(randuri.map((r) => [r.id, Number(r.c)]));
}

/** O fișă care pare a lui, cu ce ar schimba înscrierea pe ea. */
export type FisaPosibila = {
  id: number;
  nume: string;
  grupaNume: string | null;
  activ: boolean;
  diferente: Diferenta[];
};

export type Inscriere = {
  raspunsId: number;
  creatLa: Date;
  date: DateInscriere;
  /** Așteaptă să fie primită; „modificata" = a mai fost primită o dată. */
  stare: "noua" | "modificata" | "primita";
  membruId: number | null;
  posibile: FisaPosibila[];
  invitatLa: Date | null;
  /** Părinții cărora li se poate scrie, cu mesajul gata făcut. */
  invitatii: { nume: string; grup: GrupParinti; whatsapp: string }[];
};

const COLOANE_FISA = {
  id: membri.id,
  activ: membri.activ,
  grupaNume: grupe.nume,
  nume: membri.nume,
  status: membri.status,
  sex: membri.sex,
  dataNasterii: membri.dataNasterii,
  clasa: membri.clasa,
  biserica: membri.biserica,
  bisericaNume: biserici.nume,
  telefon: membri.telefon,
  email: membri.email,
  acordImagine: membri.acordImagine,
  parinte1Nume: membri.parinte1Nume,
  parinte1Telefon: membri.parinte1Telefon,
  parinte1Email: membri.parinte1Email,
  parinte2Nume: membri.parinte2Nume,
  parinte2Telefon: membri.parinte2Telefon,
  parinte2Email: membri.parinte2Email,
};

type Fisa = FisaDeComparat & { id: number; activ: boolean; grupaNume: string | null };

const toateFisele = (): Promise<Fisa[]> =>
  db
    .select(COLOANE_FISA)
    .from(membri)
    .leftJoin(grupe, eq(grupe.id, membri.grupaId))
    .leftJoin(biserici, eq(biserici.id, membri.bisericaId));

/** Fișele care ar putea fi ale lui: numele la fel întâi, apoi cele care seamănă. */
function fiselePosibile(nume: string, fise: Fisa[]): Fisa[] {
  const scor = (f: Fisa) => Number(acelasiNume(f.nume, nume)) * 2 + Number(f.activ);
  return fise
    .filter((f) => acelasiNume(f.nume, nume) || poateAcelasiOm(f.nume, nume))
    .sort((a, b) => scor(b) - scor(a));
}

/** Înscrierile unui formular, cele mai noi întâi. */
export async function inscrierile(f: Formular): Promise<Inscriere[]> {
  const intrebari = citesteIntrebari(f.intrebari);
  const [ale, fise] = await Promise.all([
    db
      .select()
      .from(raspunsuri)
      .where(eq(raspunsuri.formularId, f.id))
      .orderBy(desc(raspunsuri.creatLa), desc(raspunsuri.id)),
    toateFisele(),
  ]);

  return ale.map((r) => {
    const date = dateleInscrierii(intrebari, citesteValori(r.valori));
    const stare =
      r.primitLa === null
        ? "noua"
        : r.modificatLa && r.modificatLa > r.primitLa
          ? "modificata"
          : "primita";
    const aLui = fise.filter((x) => x.id === r.membruId);
    const posibile =
      stare === "primita" ? [] : aLui.length > 0 ? aLui : fiselePosibile(date.nume, fise);
    return {
      raspunsId: r.id,
      creatLa: r.creatLa,
      date,
      stare,
      membruId: r.membruId,
      posibile: posibile.map((x) => ({
        id: x.id,
        nume: x.nume,
        grupaNume: x.grupaNume,
        activ: x.activ,
        diferente: diferentele(date, x),
      })),
      invitatLa: r.invitatLa,
      invitatii: date.parinti.flatMap((p) => {
        const numar = numarDeWhatsapp(p.telefon);
        const link = linkulGrupului(f, p.grup);
        if (!numar || !link) return [];
        const text = encodeURIComponent(mesajInvitatie(date.nume, link));
        return [
          { nume: p.nume, grup: p.grup, whatsapp: `https://wa.me/${numar}?text=${text}` },
        ];
      }),
    };
  });
}

/** Ce se scrie pe o fișă nouă. */
async function valoriFisa(d: DateInscriere) {
  const [p1, p2] = d.parinti;
  return {
    grupaId: null,
    nume: d.nume,
    sex: d.sex,
    dataNasterii: d.dataNasterii,
    clasa: d.clasa,
    status: "membru" as const,
    devenitMembruLa: dataAzi(),
    biserica: d.biserica,
    bisericaId: d.bisericaNume ? await gasesteSauCreeaza(d.bisericaNume) : null,
    telefon: d.telefon,
    email: d.email,
    acordImagine: d.acordImagine ?? true,
    parinte1Nume: p1?.numePeFisa ?? null,
    parinte1Telefon: p1?.telefon ?? null,
    parinte1Email: p1?.email ?? null,
    parinte2Nume: p2?.numePeFisa ?? null,
    parinte2Telefon: p2?.telefon ?? null,
    parinte2Email: p2?.email ?? null,
  };
}

export type RezultatPrimire =
  | { fel: "primit"; membruId: number; nume: string; fisaNoua: boolean }
  | { fel: "disparut" }
  | { fel: "deja" };

/** Răspunsul, cu datele din el. `null` dacă nu e o înscriere sau s-a șters. */
async function inscrierea(raspunsId: number) {
  const [r] = await db
    .select({ r: raspunsuri, intrebari: formulare.intrebari })
    .from(raspunsuri)
    .innerJoin(formulare, eq(formulare.id, raspunsuri.formularId))
    .where(eq(raspunsuri.id, raspunsId));
  if (!r) return null;
  const intrebari = citesteIntrebari(r.intrebari);
  if (!esteInscriere(intrebari)) return null;
  const date = dateleInscrierii(intrebari, citesteValori(r.r.valori));
  return date.nume ? { ...r.r, date } : null;
}

/**
 * Face fișa din înscriere, fără grupă: ajunge la „Nerepartizați", ca la import.
 *
 * Înscrierea se „ia" întâi, în aceeași tranzacție: doi coordonatori care
 * apasă deodată fac o singură fișă.
 */
export async function primesteCuFisaNoua(raspunsId: number): Promise<RezultatPrimire> {
  const i = await inscrierea(raspunsId);
  if (!i) return { fel: "disparut" };
  if (i.membruId !== null) return { fel: "deja" };
  const valori = await valoriFisa(i.date);
  return db.transaction(async (tx) => {
    const luate = await tx
      .update(raspunsuri)
      .set({ primitLa: new Date() })
      .where(and(eq(raspunsuri.id, raspunsId), eNoua))
      .returning({ id: raspunsuri.id });
    if (luate.length === 0) return { fel: "deja" };
    const [m] = await tx.insert(membri).values(valori).returning({ id: membri.id });
    await tx
      .update(raspunsuri)
      .set({ membruId: m.id })
      .where(eq(raspunsuri.id, raspunsId));
    return { fel: "primit", membruId: m.id, nume: valori.nume, fisaNoua: true };
  });
}

/**
 * Trece pe o fișă care există doar ce s-a bifat. Diferențele se socotesc din
 * nou aici: ce nu mai diferă între timp nu se mai scrie.
 */
export async function primestePeFisa(
  raspunsId: number,
  membruId: number,
  bifate: string[],
): Promise<RezultatPrimire> {
  const [i, fise] = await Promise.all([inscrierea(raspunsId), toateFisele()]);
  const fisa = fise.find((f) => f.id === membruId);
  if (!i || !fisa) return { fel: "disparut" };

  const chei = new Set<string>(
    diferentele(i.date, fisa)
      .map((x) => x.cheie)
      .filter((c) => bifate.includes(c)),
  );
  const nou = await valoriFisa({
    ...i.date,
    // Biserica nouă se face în listă doar dacă chiar ajunge pe fișă.
    bisericaNume: chei.has("biserica") ? i.date.bisericaNume : null,
  });
  const [p1, p2] = parintiiInOrdineaFisei(i.date.parinti, fisa);
  const peFisa: Record<string, unknown> = {
    ...nou,
    parinte1Nume: p1?.numePeFisa,
    parinte1Telefon: p1?.telefon,
    parinte1Email: p1?.email,
    parinte2Nume: p2?.numePeFisa,
    parinte2Telefon: p2?.telefon,
    parinte2Email: p2?.email,
  };
  const schimbari: Partial<typeof membri.$inferInsert> = Object.fromEntries(
    [...chei].map((c) => [c, peFisa[c]]),
  );
  if (chei.has("biserica")) schimbari.bisericaId = nou.bisericaId;
  if (chei.has("status")) schimbari.devenitMembruLa = nou.devenitMembruLa;

  return db.transaction(async (tx) => {
    const luate = await tx
      .update(raspunsuri)
      .set({ primitLa: new Date(), membruId })
      .where(and(eq(raspunsuri.id, raspunsId), eNoua))
      .returning({ id: raspunsuri.id });
    if (luate.length === 0) return { fel: "deja" };
    if (Object.keys(schimbari).length > 0) {
      await tx.update(membri).set(schimbari).where(eq(membri.id, membruId));
    }
    return { fel: "primit", membruId, nume: fisa.nume, fisaNoua: false };
  });
}

/**
 * Primește dintr-odată înscrierile la care nu e nimic de hotărât: noi și cu
 * un nume care nu seamănă cu al nimănui, nici între ele.
 */
export async function primesteToateSimple(f: Formular): Promise<number> {
  const simple = faraDubii(await inscrierile(f));
  let cate = 0;
  for (const i of simple) {
    if ((await primesteCuFisaNoua(i.raspunsId)).fel === "primit") cate++;
  }
  return cate;
}

/** Înscrierile noi fără nicio fișă care să semene. Același copil de două ori nu intră. */
export function faraDubii(toate: Inscriere[]): Inscriere[] {
  const noi = toate.filter((i) => i.stare === "noua" && i.date.nume);
  return noi.filter(
    (i) =>
      i.posibile.length === 0 &&
      !noi.some(
        (x) =>
          x !== i &&
          (acelasiNume(x.date.nume, i.date.nume) || poateAcelasiOm(x.date.nume, i.date.nume)),
      ),
  );
}

export type DeInvitat = {
  /** Înscrierile lui: un părinte cu doi copii primește o singură invitație. */
  raspunsIds: number[];
  copii: string[];
  invitatii: Inscriere["invitatii"];
};

/** Părinții care n-au deschis invitația și cărora nu le-a scris nimeni. */
export function deInvitat(toate: Inscriere[]): DeInvitat[] {
  const peNumar = new Map<string, DeInvitat>();
  const invitati = new Set<string>();
  for (const i of toate) {
    const numar = numarDeWhatsapp(i.date.parinti[0]?.telefon ?? null);
    if (!numar || i.invitatii.length === 0) continue;
    if (i.invitatLa) invitati.add(numar);
    const p = peNumar.get(numar) ?? { raspunsIds: [], copii: [], invitatii: i.invitatii };
    p.raspunsIds.push(i.raspunsId);
    if (!p.copii.includes(i.date.nume)) p.copii.push(i.date.nume);
    peNumar.set(numar, p);
  }
  return [...peNumar].flatMap(([numar, p]) => (invitati.has(numar) ? [] : [p]));
}

/** Un coordonator i-a scris părintelui, cu linkul grupului. */
export async function noteazaInvitatia(raspunsIds: number[]) {
  if (raspunsIds.length === 0) return;
  await db
    .update(raspunsuri)
    .set({ invitatLa: new Date() })
    .where(inArray(raspunsuri.id, raspunsIds));
}
