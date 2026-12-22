import "server-only";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  intalniri,
  membri as tabelMembri,
  prezente,
  type Membru,
  type StarePrezenta,
} from "@/lib/db/schema";
import { membriGrupei, musafiriRecenti } from "./grupe";

export type FoaieDePrezenta = {
  intalnireId: number | null;
  data: string;
  subiect: string | null;
  nota: string | null;
  numarInvitati: number;
  /** Pulsiștii care fac parte din grupă. */
  membri: Membru[];
  /** Musafirii care au trecut pe la grupă în ultima vreme. */
  musafiri: Membru[];
  /** membruId -> stare, doar pentru cei deja marcați. */
  stari: Record<number, StarePrezenta>;
};

/**
 * Pregătește foaia de prezență a unei grupe pentru o dată anume.
 * Dacă întâlnirea nu există încă, întoarce listele fără stări.
 */
export async function foaiaDePrezenta(
  grupaId: number,
  data: string,
): Promise<FoaieDePrezenta> {
  const [intalnire] = await db
    .select()
    .from(intalniri)
    .where(and(eq(intalniri.grupaId, grupaId), eq(intalniri.data, data)));

  const [membri, musafiri] = await Promise.all([
    membriGrupei(grupaId),
    musafiriRecenti(grupaId, data),
  ]);

  const stari: Record<number, StarePrezenta> = {};
  if (intalnire) {
    const randuri = await db
      .select({ membruId: prezente.membruId, stare: prezente.stare })
      .from(prezente)
      .where(eq(prezente.intalnireId, intalnire.id));
    for (const r of randuri) stari[r.membruId] = r.stare;
  }

  return {
    intalnireId: intalnire?.id ?? null,
    data,
    subiect: intalnire?.subiect ?? null,
    nota: intalnire?.nota ?? null,
    numarInvitati: intalnire?.numarInvitati ?? 0,
    membri,
    musafiri,
    stari,
  };
}

/**
 * Cât timp ține „aceeași ședință" de bifat. Foaia se salvează la fiecare
 * atingere; în jurnal intră o singură dată, nu de zece ori pe seară.
 */
export const PAUZA_JURNAL_MS = 30 * 60 * 1000;

export type SchimbariPrezenta = {
  grupaId: number;
  data: string;
  liderId: number;
  prinInlocuire: boolean;
  /** Lipsă = neatins. `null` = șters. */
  subiect?: string | null;
  nota?: string | null;
  /** Doar bifele atinse acum, nu toată foaia. */
  stari: Record<string, StarePrezenta>;
};

export type RezultatSalvare = {
  eraNoua: boolean;
  /** Dacă schimbarea merită un rând în jurnal. */
  deJurnal: boolean;
};

/**
 * Salvează ce s-a schimbat pe foaia unei întâlniri (o creează la prima bifă).
 *
 * Primește doar schimbările, dinadins: doi lideri care bifează deodată nu-și
 * șterg unul altuia bifele. Acceptă doar membri care chiar aparțin grupei.
 */
export async function salveazaSchimbarile(
  date: SchimbariPrezenta,
): Promise<RezultatSalvare> {
  const aiGrupei = await db
    .select({ id: tabelMembri.id })
    .from(tabelMembri)
    .where(eq(tabelMembri.grupaId, date.grupaId));
  const idValide = new Set(aiGrupei.map((m) => m.id));

  const bife = Object.entries(date.stari)
    .map(([id, stare]) => ({ membruId: Number(id), stare }))
    .filter((b) => idValide.has(b.membruId));

  // Ce n-a fost atins rămâne `undefined`, iar Drizzle nu-l pune în UPDATE.
  const campuri = {
    subiect: date.subiect,
    nota: date.nota,
    marcatDeId: date.liderId,
    prinInlocuire: date.prinInlocuire,
  };

  return db.transaction(async (tx) => {
    const unde = and(
      eq(intalniri.grupaId, date.grupaId),
      eq(intalniri.data, date.data),
    );
    // Doi lideri pot începe foaia în aceeași clipă: rămâne o singură întâlnire.
    const [creata] = await tx
      .insert(intalniri)
      .values({ grupaId: date.grupaId, data: date.data, ...campuri })
      .onConflictDoNothing()
      .returning({ id: intalniri.id });

    let intalnireId: number;
    let deJurnal = true;
    if (creata) {
      intalnireId = creata.id;
    } else {
      const [existenta] = await tx
        .select({
          id: intalniri.id,
          marcatDeId: intalniri.marcatDeId,
          actualizatLa: intalniri.actualizatLa,
        })
        .from(intalniri)
        .where(unde);
      intalnireId = existenta.id;
      deJurnal =
        existenta.marcatDeId !== date.liderId ||
        Date.now() - existenta.actualizatLa.getTime() > PAUZA_JURNAL_MS;
      await tx
        .update(intalniri)
        .set({ ...campuri, actualizatLa: new Date() })
        .where(eq(intalniri.id, intalnireId));
    }

    if (bife.length > 0) {
      await tx
        .insert(prezente)
        .values(bife.map((b) => ({ intalnireId, ...b })))
        .onConflictDoUpdate({
          target: [prezente.intalnireId, prezente.membruId],
          set: { stare: sql`excluded.stare` },
        });
    }

    return { eraNoua: !!creata, deJurnal };
  });
}
