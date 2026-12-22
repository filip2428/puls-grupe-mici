import "server-only";

import { and, asc, count, eq } from "drizzle-orm";

import { MESAJ_IMPLICIT } from "@/lib/anunt-parinti";
import { db } from "@/lib/db";
import {
  intalniri,
  lideri,
  membri,
  prezente,
  setariAplicatie,
} from "@/lib/db/schema";
import { momentLizibil } from "@/lib/util/date";
import { numarDeWhatsapp } from "@/lib/util/telefon";

const CHEIE_MESAJ = "mesaj_absenta";

/** Mesajul scris de coordonator sau, dacă n-a schimbat nimic, al nostru. */
export async function mesajulDeAbsenta(): Promise<string> {
  const [r] = await db
    .select({ valoare: setariAplicatie.valoare })
    .from(setariAplicatie)
    .where(eq(setariAplicatie.cheie, CHEIE_MESAJ));
  return r?.valoare ?? MESAJ_IMPLICIT;
}

/** `null` = înapoi la mesajul de la început. */
export async function pastreazaMesajulDeAbsenta(mesaj: string | null) {
  if (mesaj === null) {
    await db.delete(setariAplicatie).where(eq(setariAplicatie.cheie, CHEIE_MESAJ));
    return;
  }
  await db
    .insert(setariAplicatie)
    .values({ cheie: CHEIE_MESAJ, valoare: mesaj })
    .onConflictDoUpdate({ target: setariAplicatie.cheie, set: { valoare: mesaj } });
}

export type ParinteDeAnuntat = { nume: string | null; numar: string };

export type AbsentNeanuntat = {
  membruId: number;
  nume: string;
  /** Doar cei cu un număr care merge pe WhatsApp. */
  parinti: ParinteDeAnuntat[];
  /** Atunci nu alegem noi un părinte în locul liderului. */
  parintiDivortati: boolean;
  anuntat: { cand: string; deCine: string | null } | null;
};

/**
 * Cei marcați „absent" la grupa asta, în ziua asta.
 *
 * Fără „anunțat" (părintele sau copilul a spus deja) și fără musafiri, care
 * n-au promis nimănui că vin.
 */
export async function absentiiNeanuntati(
  grupaId: number,
  data: string,
): Promise<AbsentNeanuntat[]> {
  const randuri = await db
    .select({
      membruId: membri.id,
      nume: membri.nume,
      nume1: membri.parinte1Nume,
      telefon1: membri.parinte1Telefon,
      nume2: membri.parinte2Nume,
      telefon2: membri.parinte2Telefon,
      divortati: membri.parintiDivortati,
      anuntatLa: prezente.parinteAnuntatLa,
      deCine: lideri.nume,
    })
    .from(prezente)
    .innerJoin(intalniri, eq(intalniri.id, prezente.intalnireId))
    .innerJoin(membri, eq(membri.id, prezente.membruId))
    .leftJoin(lideri, eq(lideri.id, prezente.parinteAnuntatDeId))
    .where(
      and(
        eq(intalniri.grupaId, grupaId),
        eq(intalniri.data, data),
        eq(prezente.stare, "absent"),
        eq(membri.status, "membru"),
        eq(membri.activ, true),
      ),
    )
    .orderBy(asc(membri.nume));

  return randuri.map((r) => {
    const parinti: ParinteDeAnuntat[] = [];
    for (const p of [
      { nume: r.nume1, numar: numarDeWhatsapp(r.telefon1) },
      { nume: r.nume2, numar: numarDeWhatsapp(r.telefon2) },
    ]) {
      if (p.numar && !parinti.some((x) => x.numar === p.numar)) {
        parinti.push({ nume: p.nume, numar: p.numar });
      }
    }
    return {
      membruId: r.membruId,
      nume: r.nume,
      parinti,
      parintiDivortati: r.divortati === true,
      anuntat: r.anuntatLa
        ? { cand: momentLizibil(r.anuntatLa), deCine: r.deCine }
        : null,
    };
  });
}

/** Notează (sau șterge nota) că i s-a scris părintelui. */
export async function noteazaParinteleAnuntat(optiuni: {
  grupaId: number;
  data: string;
  membruId: number;
  /** `null` = de fapt nu i s-a scris. */
  liderId: number | null;
}): Promise<{ gasit: boolean; primul: boolean }> {
  const { grupaId, data, membruId, liderId } = optiuni;
  const [intalnire] = await db
    .select({ id: intalniri.id })
    .from(intalniri)
    .where(and(eq(intalniri.grupaId, grupaId), eq(intalniri.data, data)));
  if (!intalnire) return { gasit: false, primul: false };

  const [dinainte] = await db
    .select({ cati: count(prezente.parinteAnuntatLa) })
    .from(prezente)
    .where(eq(prezente.intalnireId, intalnire.id));

  const scrise = await db
    .update(prezente)
    .set({
      parinteAnuntatLa: liderId === null ? null : new Date(),
      parinteAnuntatDeId: liderId,
    })
    .where(
      and(
        eq(prezente.intalnireId, intalnire.id),
        eq(prezente.membruId, membruId),
        eq(prezente.stare, "absent"),
      ),
    )
    .returning({ id: prezente.id });
  return {
    gasit: scrise.length > 0,
    primul: liderId !== null && Number(dinainte?.cati ?? 0) === 0,
  };
}
