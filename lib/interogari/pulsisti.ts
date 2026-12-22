import "server-only";

import { and, eq, inArray, isNull, like, or, type SQL } from "drizzle-orm";

import { db } from "@/lib/db";
import { biserici, grupe, intalniri, membri, prezente } from "@/lib/db/schema";
import { varsta } from "@/lib/util/date";
import type { Biserica, Botez } from "@/lib/util/etichete";

/** Filtrele listei de pulsiști (vin din adresa paginii). */
export type FiltruPulsisti = {
  /** Căutare după numele lui, al unui părinte, telefon sau email. */
  q?: string;
  grupaId?: number;
  /** Doar cei nerepartizați. Se cere separat, nu ca `grupaId` gol. */
  faraGrupa?: boolean;
  status?: "membru" | "musafir";
  sex?: "baiat" | "fata";
  clasa?: number;
  /** De unde vine; „nescris" îi scoate pe cei la care încă n-am răspuns. */
  biserica?: Biserica | "nescris";
  /** Botezat sau nu; „nescris" îi scoate pe cei la care încă n-am răspuns. */
  botez?: Botez | "nescris";
  varstaMin?: number;
  varstaMax?: number;
  /** "activi" (implicit), "inactivi" sau "toti". */
  activi?: "activi" | "inactivi" | "toti";
  /** Limitarea de acces: grupele pe care le poate vedea cel care caută. */
  grupePermise?: number[];
};

export type PulsistDinLista = {
  id: number;
  nume: string;
  telefon: string | null;
  email: string | null;
  dataNasterii: string | null;
  varsta: number | null;
  sex: "baiat" | "fata" | null;
  clasa: number | null;
  status: "membru" | "musafir";
  activ: boolean;
  devenitMembruLa: string | null;
  creatLa: Date;
  /** Startul cititului pus de mână (vezi `membri.citireDeLa`). */
  citireDeLa: string | null;
  biserica: Biserica | null;
  bisericaNume: string | null;
  botez: Botez | null;
  botezatLa: string | null;
  acordImagine: boolean;
  parinte1Nume: string | null;
  parinte1Telefon: string | null;
  parinte1Email: string | null;
  parinte2Nume: string | null;
  parinte2Telefon: string | null;
  parinte2Email: string | null;
  parintiDivortati: boolean | null;
  /** Gol la cei nerepartizați încă într-o grupă. */
  grupaId: number | null;
  grupaNume: string | null;
  /** Câte întâlniri a avut și la câte a fost prezent (tot istoricul). */
  intalniri: number;
  prezente: number;
  procent: number | null;
};

/**
 * Lista pulsiștilor, cu filtre.
 * Adminul vede pe toți; un lider primește `grupePermise` cu grupele lui.
 */
export async function cautaPulsisti(
  filtru: FiltruPulsisti,
): Promise<PulsistDinLista[]> {
  const conditii: SQL[] = [];

  if (filtru.grupePermise) {
    if (filtru.grupePermise.length === 0) return [];
    conditii.push(inArray(membri.grupaId, filtru.grupePermise));
  }
  if (filtru.faraGrupa) conditii.push(isNull(membri.grupaId));
  else if (filtru.grupaId) conditii.push(eq(membri.grupaId, filtru.grupaId));
  if (filtru.status) conditii.push(eq(membri.status, filtru.status));
  if (filtru.sex) conditii.push(eq(membri.sex, filtru.sex));
  if (filtru.clasa) conditii.push(eq(membri.clasa, filtru.clasa));
  if (filtru.biserica === "nescris") conditii.push(isNull(membri.biserica));
  else if (filtru.biserica) conditii.push(eq(membri.biserica, filtru.biserica));
  if (filtru.botez === "nescris") conditii.push(isNull(membri.botez));
  else if (filtru.botez) conditii.push(eq(membri.botez, filtru.botez));

  const activi = filtru.activi ?? "activi";
  if (activi === "activi") conditii.push(eq(membri.activ, true));
  if (activi === "inactivi") conditii.push(eq(membri.activ, false));

  const cautare = filtru.q?.trim();
  if (cautare) {
    const tipar = `%${cautare}%`;
    const potriviri = or(
      like(membri.nume, tipar),
      like(membri.telefon, tipar),
      like(membri.email, tipar),
      like(membri.parinte1Nume, tipar),
      like(membri.parinte1Email, tipar),
      like(membri.parinte2Nume, tipar),
      like(membri.parinte2Email, tipar),
    );
    if (potriviri) conditii.push(potriviri);
  }

  const lista = await db
    .select({ membru: membri, grupaNume: grupe.nume, bisericaNume: biserici.nume })
    .from(membri)
    .leftJoin(grupe, eq(grupe.id, membri.grupaId))
    .leftJoin(biserici, eq(biserici.id, membri.bisericaId))
    .where(conditii.length ? and(...conditii) : undefined);

  if (lista.length === 0) return [];

  // Totalurile de prezență, dintr-o singură interogare.
  const stari = await db
    .select({ membruId: prezente.membruId, stare: prezente.stare })
    .from(prezente)
    .innerJoin(intalniri, eq(intalniri.id, prezente.intalnireId))
    .where(
      inArray(
        prezente.membruId,
        lista.map((r) => r.membru.id),
      ),
    );

  const totaluri = new Map<number, { total: number; prezente: number }>();
  for (const s of stari) {
    const t = totaluri.get(s.membruId) ?? { total: 0, prezente: 0 };
    t.total++;
    if (s.stare === "prezent") t.prezente++;
    totaluri.set(s.membruId, t);
  }

  const rezultat = lista.map(({ membru: m, grupaNume, bisericaNume }) => {
    const t = totaluri.get(m.id) ?? { total: 0, prezente: 0 };
    return {
      id: m.id,
      nume: m.nume,
      telefon: m.telefon,
      email: m.email,
      dataNasterii: m.dataNasterii,
      varsta: varsta(m.dataNasterii),
      sex: m.sex,
      clasa: m.clasa,
      status: m.status,
      activ: m.activ,
      devenitMembruLa: m.devenitMembruLa,
      creatLa: m.creatLa,
      citireDeLa: m.citireDeLa,
      biserica: m.biserica,
      bisericaNume,
      botez: m.botez,
      botezatLa: m.botezatLa,
      acordImagine: m.acordImagine,
      parinte1Nume: m.parinte1Nume,
      parinte1Telefon: m.parinte1Telefon,
      parinte1Email: m.parinte1Email,
      parinte2Nume: m.parinte2Nume,
      parinte2Telefon: m.parinte2Telefon,
      parinte2Email: m.parinte2Email,
      parintiDivortati: m.parintiDivortati,
      grupaId: m.grupaId,
      grupaNume,
      intalniri: t.total,
      prezente: t.prezente,
      procent: t.total ? Math.round((t.prezente / t.total) * 100) : null,
    };
  });

  // Vârsta se calculează după data nașterii, deci filtrăm aici, nu în SQL.
  const filtrat = rezultat.filter((a) => {
    if (filtru.varstaMin !== undefined) {
      if (a.varsta === null || a.varsta < filtru.varstaMin) return false;
    }
    if (filtru.varstaMax !== undefined) {
      if (a.varsta === null || a.varsta > filtru.varstaMax) return false;
    }
    return true;
  });

  return filtrat.sort((a, b) => a.nume.localeCompare(b.nume, "ro"));
}

/** Citește filtrele din adresa paginii (?q=...&grupa=3&clasa=9...). */
export function filtruDinParametri(
  parametri: URLSearchParams | Record<string, string | string[] | undefined>,
): FiltruPulsisti {
  const ia = (cheie: string): string | undefined => {
    if (parametri instanceof URLSearchParams) {
      return parametri.get(cheie) ?? undefined;
    }
    const valoare = parametri[cheie];
    return Array.isArray(valoare) ? valoare[0] : valoare;
  };

  const numar = (cheie: string): number | undefined => {
    const brut = ia(cheie);
    if (!brut) return undefined;
    const n = Number(brut);
    return Number.isFinite(n) ? n : undefined;
  };

  const status = ia("status");
  const sex = ia("sex");
  const activi = ia("activi");
  const biserica = ia("biserica");
  const botez = ia("botez");

  return {
    q: ia("q") || undefined,
    // „grupa=fara" e altceva decât „grupa lipsă din adresă" (= toate grupele).
    faraGrupa: ia("grupa") === "fara" || undefined,
    grupaId: numar("grupa"),
    status: status === "membru" || status === "musafir" ? status : undefined,
    sex: sex === "baiat" || sex === "fata" ? sex : undefined,
    clasa: numar("clasa"),
    biserica:
      biserica === "harvest" ||
      biserica === "alta" ||
      biserica === "fara" ||
      biserica === "nescris"
        ? biserica
        : undefined,
    botez:
      botez === "botezat" || botez === "nebotezat" || botez === "nescris"
        ? botez
        : undefined,
    varstaMin: numar("varstaMin"),
    varstaMax: numar("varstaMax"),
    activi:
      activi === "inactivi" || activi === "toti" || activi === "activi"
        ? activi
        : undefined,
  };
}
