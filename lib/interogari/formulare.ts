import "server-only";

import { randomBytes, randomInt } from "node:crypto";

import { and, asc, count, desc, eq, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { db } from "@/lib/db";
import {
  evenimente,
  formulare,
  grupe,
  imaginiFormular,
  membri,
  persoaneRaspuns,
  raspunsuri,
  type Formular,
} from "@/lib/db/schema";
import {
  areLimite,
  locuriLaVariante,
  luatePeVariante,
  varianteleAlese,
  type LuatePeVariante,
} from "@/lib/formulare/pagini";
import {
  citesteIntrebari,
  citesteValori,
  type Intrebare,
  type RaspunsTrimis,
  type Valori,
} from "@/lib/formulare/tipuri";
import { inscrieriInAsteptare } from "@/lib/interogari/inscrieri";
import { momentulAcum } from "@/lib/util/date";
import { etichetaClasa } from "@/lib/util/etichete";
import { acelasiNume, cuvinteleNumelui, poateAcelasiOm } from "@/lib/util/text";

/**
 * Formularele și răspunsurile lor.
 *
 * Două feluri de citiri, ținute separat: cele pentru pagina publică dau doar
 * numele și nimic altceva de pe fișe; cele pentru coordonatori, tot.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/* ------------------------------------------------------------ formularul */

/** Fără 0/O și 1/l/i: codul se mai și dictează. */
const LITERE_COD = "abcdefghjkmnpqrstuvwxyz23456789";

export function codNou(): string {
  return Array.from({ length: 10 }, () => LITERE_COD[randomInt(LITERE_COD.length)]).join("");
}

export function cheieNoua(): string {
  return randomBytes(24).toString("base64url");
}

export async function formularulDupaCod(cod: string): Promise<Formular | null> {
  if (!/^[a-z0-9]{6,20}$/.test(cod)) return null;
  const [f] = await db.select().from(formulare).where(eq(formulare.cod, cod));
  return f ?? null;
}

export async function formularul(id: number): Promise<Formular | null> {
  if (!Number.isInteger(id)) return null;
  const [f] = await db.select().from(formulare).where(eq(formulare.id, id));
  return f ?? null;
}

/** S-a închis, fie din buton, fie pentru că i-a trecut ora. */
export function esteInchis(f: Pick<Formular, "stare" | "inchideLa">): boolean {
  return f.stare !== "deschis" || (!!f.inchideLa && f.inchideLa <= momentulAcum());
}

export async function catePersoane(
  formularId: number,
  inAfaraDe?: number,
  tx: Tx | typeof db = db,
): Promise<number> {
  const [r] = await tx
    .select({ c: count() })
    .from(persoaneRaspuns)
    .where(
      and(
        eq(persoaneRaspuns.formularId, formularId),
        inAfaraDe ? ne(persoaneRaspuns.raspunsId, inAfaraDe) : undefined,
      ),
    );
  return Number(r?.c ?? 0);
}

/* -------------------------------------------------------- pagina publică */

export type GrupaPublica = { id: number; nume: string };
export type PersoanaPublica = { id: number; nume: string };

/** Grupele din care se poate alege: cele active, cu cineva în ele. */
export async function grupelePublice(): Promise<GrupaPublica[]> {
  return db
    .selectDistinct({ id: grupe.id, nume: grupe.nume })
    .from(grupe)
    .innerJoin(membri, and(eq(membri.grupaId, grupe.id), eq(membri.activ, true)))
    .where(eq(grupe.activa, true))
    .orderBy(asc(grupe.nume));
}

/**
 * Oamenii unei grupe, cu numele întregi: din „Lucas A." și „Lucas A." nu știe
 * nimeni care e el. Doi cu exact același nume primesc și clasa. Nimic altceva
 * nu pleacă de aici.
 */
export async function oameniiPublici(grupaId: number): Promise<PersoanaPublica[]> {
  const randuri = await db
    .select({ id: membri.id, nume: membri.nume, clasa: membri.clasa })
    .from(membri)
    .innerJoin(grupe, eq(grupe.id, membri.grupaId))
    .where(
      and(eq(membri.grupaId, grupaId), eq(membri.activ, true), eq(grupe.activa, true)),
    );
  randuri.sort((a, b) => a.nume.localeCompare(b.nume, "ro"));
  return randuri.map((r) => {
    const areOmonim = randuri.some((x) => x.id !== r.id && acelasiNume(x.nume, r.nume));
    const clasa = areOmonim ? etichetaClasa(r.clasa) : "";
    return { id: r.id, nume: clasa ? `${r.nume} (${clasa})` : r.nume };
  });
}

/**
 * Câți au ales fiecare variantă cu limită, din toate răspunsurile primite.
 * La un formular fără limite nu citește nimic.
 */
export async function alegerileCuLimita(
  formularId: number,
  intrebari: Intrebare[],
): Promise<LuatePeVariante> {
  if (!intrebari.some(areLimite)) return {};
  const toate = await db
    .select({ valori: raspunsuri.valori })
    .from(raspunsuri)
    .where(eq(raspunsuri.formularId, formularId));
  return luatePeVariante(intrebari, toate.map((r) => citesteValori(r.valori)));
}

/** Când a trimis cineva răspunsul la un formular, dacă l-a trimis. */
export async function candARaspuns(
  formularId: number,
  membruId: number,
  inAfaraDe?: number,
): Promise<Date | null> {
  const [r] = await db
    .select({ creatLa: raspunsuri.creatLa })
    .from(persoaneRaspuns)
    .innerJoin(raspunsuri, eq(raspunsuri.id, persoaneRaspuns.raspunsId))
    .where(
      and(
        eq(persoaneRaspuns.formularId, formularId),
        eq(persoaneRaspuns.membruId, membruId),
        eq(persoaneRaspuns.fel, "pulsist"),
        inAfaraDe ? ne(raspunsuri.id, inAfaraDe) : undefined,
      ),
    )
    .limit(1);
  return r?.creatLa ?? null;
}

/** Un răspuns trimis de pe telefonul ăsta, gata de pus înapoi în formular. */
export type RaspunsPropriu = {
  id: number;
  creatLa: Date;
  persoane: (
    | { fel: "pulsist"; membruId: number; nume: string; grupa: string }
    | { fel: "nou"; nume: string; clasa: number | null; telefon: string }
  )[];
  insotitori: { nume: string; adult: boolean }[];
  valori: Valori;
  /** Doar la înscrierea la Puls; le pune `cuInvitatiile`. */
  copil?: string;
  invitatie?: {
    link: string;
    /** Celălalt contact, căruia i-o poate trimite chiar părintele. */
    altul: { nume: string; whatsapp: string } | null;
  } | null;
};

export async function raspunsurileTelefonului(
  formularId: number,
  cheieHash: string,
): Promise<RaspunsPropriu[]> {
  const ale = await db
    .select()
    .from(raspunsuri)
    .where(
      and(eq(raspunsuri.formularId, formularId), eq(raspunsuri.cheieHash, cheieHash)),
    )
    .orderBy(asc(raspunsuri.id));
  if (ale.length === 0) return [];

  const oameni = await db
    .select({
      p: persoaneRaspuns,
      membruNume: membri.nume,
      grupaNume: grupe.nume,
    })
    .from(persoaneRaspuns)
    .leftJoin(membri, eq(membri.id, persoaneRaspuns.membruId))
    .leftJoin(grupe, eq(grupe.id, membri.grupaId))
    .where(inArray(persoaneRaspuns.raspunsId, ale.map((r) => r.id)))
    .orderBy(asc(persoaneRaspuns.id));

  return ale.map((r) => {
    const aiLui = oameni.filter((o) => o.p.raspunsId === r.id);
    return {
      id: r.id,
      creatLa: r.creatLa,
      valori: citesteValori(r.valori),
      persoane: aiLui.flatMap((o): RaspunsPropriu["persoane"] => {
        if (o.p.fel === "insotitor") return [];
        if (o.p.membruId !== null) {
          return [
            {
              fel: "pulsist",
              membruId: o.p.membruId,
              nume: o.membruNume ?? o.p.nume,
              grupa: o.grupaNume ?? "",
            },
          ];
        }
        return [
          { fel: "nou", nume: o.p.nume, clasa: o.p.clasa, telefon: o.p.telefon ?? "" },
        ];
      }),
      insotitori: aiLui
        .filter((o) => o.p.fel === "insotitor")
        .map((o) => ({ nume: o.p.nume, adult: o.p.adult })),
    };
  });
}

/* -------------------------------------------------------------- salvarea */

const cheiaPulsistului = (membruId: number) => `m:${membruId}`;
const cheiaNumelui = (nume: string) => `n:${cuvinteleNumelui(nume).join(" ")}`;

export type RezultatSalvare =
  | { fel: "salvat" }
  /** Cineva din răspuns a mai trimis unul. */
  | { fel: "deja"; nume: string; candva: Date | null }
  | { fel: "fara-locuri"; ramase: number }
  /** S-a ales o variantă care s-a completat; `intrebari` = la ce întrebări. */
  | { fel: "variante-pline"; intrebari: string[] }
  | { fel: "persoana-disparuta" }
  | { fel: "raspuns-disparut" };

/**
 * Scrie un răspuns, nou sau modificat.
 *
 * Tot ce depinde de ceilalți (locurile, variantele, „a mai răspuns?") se verifică în
 * aceeași tranzacție cu scrierea. Altfel două familii care apasă deodată ar
 * lua amândouă ultimul loc.
 */
export async function salveazaRaspunsul(optiuni: {
  formular: Formular;
  curat: RaspunsTrimis;
  cheieHash: string;
  /** La modificare: răspunsul trimis mai demult de pe același telefon. */
  raspunsId?: number;
}): Promise<RezultatSalvare> {
  const { formular: f, curat, cheieHash, raspunsId } = optiuni;

  const activi = await db
    .select({ id: membri.id, nume: membri.nume, clasa: membri.clasa, activ: membri.activ })
    .from(membri);
  const dupaId = new Map(activi.map((m) => [m.id, m]));

  return db.transaction(async (tx) => {
    const vechi = raspunsId
      ? await tx
          .select()
          .from(persoaneRaspuns)
          .where(eq(persoaneRaspuns.raspunsId, raspunsId))
      : [];
    if (raspunsId) {
      const [r] = await tx
        .select({ id: raspunsuri.id })
        .from(raspunsuri)
        .where(
          and(
            eq(raspunsuri.id, raspunsId),
            eq(raspunsuri.formularId, f.id),
            eq(raspunsuri.cheieHash, cheieHash),
          ),
        );
      if (!r) return { fel: "raspuns-disparut" };
    }

    const deScris: Omit<
      typeof persoaneRaspuns.$inferInsert,
      "raspunsId" | "formularId"
    >[] = [];

    for (const p of curat.persoane) {
      if (p.fel === "pulsist") {
        const m = dupaId.get(p.membruId);
        const eraAici = vechi.some((v) => v.membruId === p.membruId);
        if (!m || (!m.activ && !eraAici)) return { fel: "persoana-disparuta" };
        deScris.push({
          fel: "pulsist",
          membruId: m.id,
          nume: m.nume,
          clasa: m.clasa,
          cheie: f.unSingurRaspuns ? cheiaPulsistului(m.id) : null,
        });
      } else {
        // Seamănă cu exact o fișă: o arătăm coordonatorului, nu legăm singuri.
        const asemanatori = activi.filter((m) => m.activ && poateAcelasiOm(m.nume, p.nume));
        const cheie = cheiaNumelui(p.nume);
        deScris.push({
          fel: "nou",
          nume: p.nume,
          clasa: p.clasa,
          telefon: p.telefon || null,
          seamanaCuId: asemanatori.length === 1 ? asemanatori[0].id : null,
          lamurit: vechi.some((v) => v.lamurit && cheiaNumelui(v.nume) === cheie),
          cheie: f.unSingurRaspuns ? cheie : null,
        });
      }
    }
    for (const i of curat.insotitori) {
      // Dacă i s-a făcut între timp fișă de musafir, rămâne legat de ea.
      const eraAici = vechi.find(
        (v) => v.fel === "insotitor" && v.membruId !== null && acelasiNume(v.nume, i.nume),
      );
      deScris.push({
        fel: "insotitor",
        nume: i.nume,
        adult: i.adult,
        membruId: eraAici?.membruId ?? null,
      });
    }

    // A mai răspuns cineva dintre ei?
    const chei = deScris.flatMap((p) => (p.cheie ? [p.cheie] : []));
    if (new Set(chei).size !== chei.length) {
      const dublu = deScris.find((p, i) => p.cheie && chei.indexOf(p.cheie) !== i);
      return { fel: "deja", nume: dublu?.nume ?? "Cineva", candva: null };
    }
    if (chei.length > 0) {
      const [altul] = await tx
        .select({
          nume: persoaneRaspuns.nume,
          creatLa: raspunsuri.creatLa,
        })
        .from(persoaneRaspuns)
        .innerJoin(raspunsuri, eq(raspunsuri.id, persoaneRaspuns.raspunsId))
        .where(
          and(
            eq(persoaneRaspuns.formularId, f.id),
            inArray(persoaneRaspuns.cheie, chei),
            raspunsId ? ne(persoaneRaspuns.raspunsId, raspunsId) : undefined,
          ),
        )
        .limit(1);
      if (altul) {
        return {
          fel: "deja",
          nume: altul.nume,
          candva: altul.creatLa,
        };
      }
    }

    if (f.locuri !== null) {
      const ocupate = await catePersoane(f.id, raspunsId, tx);
      const ramase = Math.max(0, f.locuri - ocupate);
      // Cine doar își corectează răspunsul nu-și pierde locul pe care îl are.
      if (deScris.length > ramase && deScris.length > vechi.length) {
        return { fel: "fara-locuri", ramase };
      }
    }

    const cuLimita = intrebarileLui(f).filter(
      (i) => areLimite(i) && curat.valori[i.id] !== undefined,
    );
    if (cuLimita.length > 0) {
      const toate = await tx
        .select({ id: raspunsuri.id, valori: raspunsuri.valori })
        .from(raspunsuri)
        .where(eq(raspunsuri.formularId, f.id));
      const valori = toate.map((r) => ({ id: r.id, v: citesteValori(r.valori) }));
      const luate = luatePeVariante(cuLimita, valori.map((r) => r.v));
      const aleMele = valori.find((r) => r.id === raspunsId)?.v ?? {};
      const pline = cuLimita.filter((i) => {
        const ramase = new Map(
          Object.entries(locuriLaVariante(i, luate, aleMele[i.id]) ?? {}),
        );
        return varianteleAlese(curat.valori[i.id]).some((v) => ramase.get(v) === 0);
      });
      if (pline.length > 0) {
        return { fel: "variante-pline", intrebari: pline.map((i) => i.id) };
      }
    }

    let id = raspunsId;
    if (id) {
      await tx
        .update(raspunsuri)
        .set({ valori: JSON.stringify(curat.valori), modificatLa: new Date() })
        .where(eq(raspunsuri.id, id));
      await tx.delete(persoaneRaspuns).where(eq(persoaneRaspuns.raspunsId, id));
    } else {
      const [nou] = await tx
        .insert(raspunsuri)
        .values({ formularId: f.id, valori: JSON.stringify(curat.valori), cheieHash })
        .returning({ id: raspunsuri.id });
      id = nou.id;
    }
    if (deScris.length > 0) {
      const alRaspunsului = id;
      await tx
        .insert(persoaneRaspuns)
        .values(
          deScris.map((p) => ({ ...p, raspunsId: alRaspunsului, formularId: f.id })),
        );
    }
    return { fel: "salvat" };
  });
}

/**
 * Pune sau scoate cheile de „un singur răspuns", când se schimbă regula la un
 * formular care are deja răspunsuri. Cine a răspuns deja de două ori rămâne cu
 * amândouă; de aici încolo nu mai poate trimite.
 */
export async function refaCheile(formularId: number, unSingurRaspuns: boolean) {
  await db.transaction(async (tx) => {
    await tx
      .update(persoaneRaspuns)
      .set({ cheie: null })
      .where(eq(persoaneRaspuns.formularId, formularId));
    if (!unSingurRaspuns) return;
    const toti = await tx
      .select()
      .from(persoaneRaspuns)
      .where(
        and(
          eq(persoaneRaspuns.formularId, formularId),
          ne(persoaneRaspuns.fel, "insotitor"),
        ),
      );
    const puse = new Set<string>();
    for (const p of toti) {
      const cheie =
        p.membruId !== null ? cheiaPulsistului(p.membruId) : cheiaNumelui(p.nume);
      if (puse.has(cheie)) continue;
      puse.add(cheie);
      await tx
        .update(persoaneRaspuns)
        .set({ cheie })
        .where(eq(persoaneRaspuns.id, p.id));
    }
  });
}

/* ------------------------------------------------------ pentru coordonatori */

export type FormularInLista = {
  id: number;
  titlu: string;
  stare: Formular["stare"];
  inchis: boolean;
  creatLa: Date;
  raspunsuri: number;
  persoane: number;
  deLamurit: number;
  /** Înscrieri la Puls care așteaptă să fie primite. */
  inscrieriNoi: number;
  evenimentId: number | null;
  eveniment: string | null;
  dataEveniment: string | null;
};

/** Cine și-a scris numele și încă n-are fișă. */
const eDeLamurit = sql`${persoaneRaspuns.fel} = 'nou' and ${persoaneRaspuns.lamurit} = 0`;

export async function listaFormularelor(): Promise<FormularInLista[]> {
  const [toate, raspunse, oameni, inscrieri] = await Promise.all([
    db
      .select({
        f: formulare,
        eveniment: evenimente.titlu,
        dataEveniment: evenimente.data,
      })
      .from(formulare)
      .leftJoin(evenimente, eq(evenimente.id, formulare.evenimentId))
      .orderBy(desc(formulare.creatLa), desc(formulare.id)),
    db
      .select({ id: raspunsuri.formularId, c: count() })
      .from(raspunsuri)
      .groupBy(raspunsuri.formularId),
    db
      .select({
        id: persoaneRaspuns.formularId,
        c: count(),
        deLamurit: sql<number>`sum(case when ${eDeLamurit} then 1 else 0 end)`,
      })
      .from(persoaneRaspuns)
      .groupBy(persoaneRaspuns.formularId),
    inscrieriInAsteptare(),
  ]);
  const nr = new Map(raspunse.map((r) => [r.id, Number(r.c)]));
  const om = new Map(oameni.map((r) => [r.id, r]));

  return toate.map(({ f, eveniment, dataEveniment }) => ({
    id: f.id,
    titlu: f.titlu,
    stare: f.stare,
    inchis: esteInchis(f),
    creatLa: f.creatLa,
    raspunsuri: nr.get(f.id) ?? 0,
    persoane: Number(om.get(f.id)?.c ?? 0),
    deLamurit: Number(om.get(f.id)?.deLamurit ?? 0),
    inscrieriNoi: inscrieri.get(f.id) ?? 0,
    evenimentId: f.evenimentId,
    eveniment,
    dataEveniment,
  }));
}

export type PersoanaInRaspuns = {
  id: number;
  fel: "pulsist" | "nou" | "insotitor";
  membruId: number | null;
  /** Are fișă, dar de musafir: vine pe la noi, nu e încă primit într-o grupă. */
  musafir: boolean;
  nume: string;
  clasa: number | null;
  telefon: string | null;
  adult: boolean;
  lamurit: boolean;
  grupaNume: string | null;
  seamanaCu: { id: number; nume: string; grupaNume: string | null } | null;
};

export type RaspunsComplet = {
  id: number;
  creatLa: Date;
  modificatLa: Date | null;
  valori: Valori;
  persoane: PersoanaInRaspuns[];
};

/** Toate răspunsurile unui formular, cele mai noi întâi. */
export async function raspunsurileFormularului(
  formularId: number,
): Promise<RaspunsComplet[]> {
  const semanat = alias(membri, "semanat");
  const grupaSemanat = alias(grupe, "grupa_semanat");

  const [ale, oameni] = await Promise.all([
    db
      .select()
      .from(raspunsuri)
      .where(eq(raspunsuri.formularId, formularId))
      .orderBy(desc(raspunsuri.creatLa), desc(raspunsuri.id)),
    db
      .select({
        p: persoaneRaspuns,
        membruNume: membri.nume,
        membruClasa: membri.clasa,
        membruStatus: membri.status,
        grupaNume: grupe.nume,
        semanatNume: semanat.nume,
        semanatGrupa: grupaSemanat.nume,
      })
      .from(persoaneRaspuns)
      .leftJoin(membri, eq(membri.id, persoaneRaspuns.membruId))
      .leftJoin(grupe, eq(grupe.id, membri.grupaId))
      .leftJoin(semanat, eq(semanat.id, persoaneRaspuns.seamanaCuId))
      .leftJoin(grupaSemanat, eq(grupaSemanat.id, semanat.grupaId))
      .where(eq(persoaneRaspuns.formularId, formularId))
      .orderBy(asc(persoaneRaspuns.id)),
  ]);

  const peRaspuns = new Map<number, PersoanaInRaspuns[]>();
  for (const o of oameni) {
    const lista = peRaspuns.get(o.p.raspunsId) ?? [];
    lista.push({
      id: o.p.id,
      fel: o.p.fel,
      membruId: o.p.membruId,
      musafir: o.membruStatus === "musafir",
      nume: o.membruNume ?? o.p.nume,
      clasa: o.membruClasa ?? o.p.clasa,
      telefon: o.p.telefon,
      adult: o.p.adult,
      lamurit: o.p.lamurit,
      grupaNume: o.grupaNume,
      seamanaCu:
        o.p.seamanaCuId !== null && o.semanatNume
          ? { id: o.p.seamanaCuId, nume: o.semanatNume, grupaNume: o.semanatGrupa }
          : null,
    });
    peRaspuns.set(o.p.raspunsId, lista);
  }

  return ale.map((r) => ({
    id: r.id,
    creatLa: r.creatLa,
    modificatLa: r.modificatLa,
    valori: citesteValori(r.valori),
    persoane: peRaspuns.get(r.id) ?? [],
  }));
}

/** Câți au răspuns la fiecare întrebare - ca editorul să avertizeze înainte de ștergere. */
export async function cateRaspunsuriPeIntrebare(
  formularId: number,
): Promise<Record<string, number>> {
  const randuri = await db
    .select({ valori: raspunsuri.valori })
    .from(raspunsuri)
    .where(eq(raspunsuri.formularId, formularId));
  const numere: Record<string, number> = {};
  for (const r of randuri) {
    for (const id of Object.keys(citesteValori(r.valori))) {
      numere[id] = (numere[id] ?? 0) + 1;
    }
  }
  return numere;
}

export type RezultatLegare = "legat" | "disparut" | "a-raspuns-deja";

/** Leagă un nume scris de mână de fișa unui pulsist. */
export async function leagaPersoana(
  persoanaId: number,
  membruId: number,
): Promise<RezultatLegare> {
  return db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(persoaneRaspuns)
      .where(and(eq(persoaneRaspuns.id, persoanaId), eq(persoaneRaspuns.fel, "nou")));
    const [m] = await tx.select().from(membri).where(eq(membri.id, membruId));
    if (!p || !m) return "disparut";

    const [altul] = await tx
      .select({ id: persoaneRaspuns.id })
      .from(persoaneRaspuns)
      .where(
        and(
          eq(persoaneRaspuns.formularId, p.formularId),
          eq(persoaneRaspuns.membruId, membruId),
        ),
      )
      .limit(1);
    if (altul && p.cheie !== null) return "a-raspuns-deja";

    await tx
      .update(persoaneRaspuns)
      .set({
        fel: "pulsist",
        membruId,
        nume: m.nume,
        lamurit: true,
        seamanaCuId: null,
        cheie: p.cheie !== null ? cheiaPulsistului(membruId) : null,
      })
      .where(eq(persoaneRaspuns.id, p.id));
    return "legat";
  });
}

/**
 * La ușă s-a văzut că numele scris e al cuiva care are fișă. Merge și la
 * însoțitori, și când omul s-a înscris separat, cu numele lui: spre deosebire de
 * `leagaPersoana`, aici nu se schimbă felul rândului și nici cheia lui.
 */
export async function legaturaDeLaUsa(persoanaId: number, membruId: number) {
  await db
    .update(persoaneRaspuns)
    .set({ membruId, lamurit: true, seamanaCuId: null })
    .where(and(eq(persoaneRaspuns.id, persoanaId), isNull(persoaneRaspuns.membruId)));
}

export type RezultatMusafir =
  | { fel: "facut"; membruId: number; nume: string }
  /** E deja cineva cu numele ăsta în aplicație. */
  | { fel: "dublura"; nume: string; grupaNume: string | null }
  | { fel: "disparut" };

/**
 * Îi face o fișă de musafir cuiva scris de mână într-un răspuns.
 *
 * E aceeași fișă ca la musafirii scriși la ușă: fără grupă, deci ajunge la
 * „Nerepartizați". O face mereu un coordonator, niciodată pagina publică.
 */
export async function faFisaDeMusafir(
  persoanaId: number,
  oricum: boolean,
): Promise<RezultatMusafir> {
  return db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(persoaneRaspuns)
      .where(eq(persoaneRaspuns.id, persoanaId));
    if (!p || p.membruId !== null || p.adult) return { fel: "disparut" };

    if (!oricum) {
      const activi = await tx
        .select({ nume: membri.nume, grupaNume: grupe.nume })
        .from(membri)
        .leftJoin(grupe, eq(grupe.id, membri.grupaId))
        .where(eq(membri.activ, true));
      const acelasi = activi.find((m) => acelasiNume(m.nume, p.nume));
      if (acelasi) return { fel: "dublura", ...acelasi };
    }

    const [m] = await tx
      .insert(membri)
      .values({
        grupaId: null,
        nume: p.nume,
        clasa: p.clasa,
        // În formular se cere telefonul unui părinte, nu al copilului.
        parinte1Telefon: p.telefon,
        status: "musafir",
      })
      .returning({ id: membri.id });
    await tx
      .update(persoaneRaspuns)
      .set(
        p.fel === "nou"
          ? {
              fel: "pulsist",
              membruId: m.id,
              lamurit: true,
              seamanaCuId: null,
              cheie: p.cheie !== null ? cheiaPulsistului(m.id) : null,
            }
          : // Însoțitorul rămâne al celui care l-a adus, doar că are acum fișă.
            { membruId: m.id },
      )
      .where(eq(persoaneRaspuns.id, p.id));
    return { fel: "facut", membruId: m.id, nume: p.nume };
  });
}

/** Întrebările unui formular, citite din rândul lui. */
export function intrebarileLui(f: Pick<Formular, "intrebari">): Intrebare[] {
  return citesteIntrebari(f.intrebari);
}

/** Un formular, așa cum se vede la întâlnirea lui din calendar. */
export type FormularLaIntalnire = {
  id: number;
  titlu: string;
  /** Partea din adresă: /f/<cod>. */
  cod: string;
  deschis: boolean;
  persoane: number;
};

/**
 * Formularele legate de niște întâlniri, în ordinea în care s-au făcut: de
 * obicei întâi înscrierea, apoi feedbackul.
 */
export async function formulareleIntalnirilor(
  evenimentIds: number[],
  doarDeschise: boolean,
): Promise<Map<number, FormularLaIntalnire[]>> {
  const rezultat = new Map<number, FormularLaIntalnire[]>();
  if (evenimentIds.length === 0) return rezultat;
  const ale = (
    await db
      .select({
        id: formulare.id,
        titlu: formulare.titlu,
        cod: formulare.cod,
        stare: formulare.stare,
        inchideLa: formulare.inchideLa,
        evenimentId: formulare.evenimentId,
      })
      .from(formulare)
      .where(inArray(formulare.evenimentId, evenimentIds))
      .orderBy(asc(formulare.id))
  ).filter((f) => !doarDeschise || !esteInchis(f));
  if (ale.length === 0) return rezultat;

  const oameni = await db
    .select({ id: persoaneRaspuns.formularId, c: count() })
    .from(persoaneRaspuns)
    .where(inArray(persoaneRaspuns.formularId, ale.map((f) => f.id)))
    .groupBy(persoaneRaspuns.formularId);
  const cati = new Map(oameni.map((o) => [o.id, Number(o.c)]));

  for (const f of ale) {
    if (f.evenimentId === null) continue;
    const lista = rezultat.get(f.evenimentId) ?? [];
    lista.push({
      id: f.id,
      titlu: f.titlu,
      cod: f.cod,
      deschis: !esteInchis(f),
      persoane: cati.get(f.id) ?? 0,
    });
    rezultat.set(f.evenimentId, lista);
  }
  return rezultat;
}

/**
 * Pozele pe care nu le mai folosește niciun formular.
 *
 * Le lăsăm o zi: cineva poate avea editorul deschis, cu poza încărcată și
 * formularul încă nesalvat.
 */
export async function curataPozele() {
  const ieri = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await db
    .delete(imaginiFormular)
    .where(
      and(
        lt(imaginiFormular.creatLa, ieri),
        sql`not exists (select 1 from ${formulare} where ${formulare.imagineId} = ${imaginiFormular.id})`,
      ),
    );
}
