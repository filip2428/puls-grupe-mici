import "server-only";

import { and, desc, eq, lte } from "drizzle-orm";

import { db } from "@/lib/db";
import { evenimente, intalniri } from "@/lib/db/schema";

/**
 * Serile pe grupe mici, așa cum sunt trecute în calendar.
 *
 * Doar la ele se face prezența pe grupă. Cine uită vineri și deschide aplicația
 * sâmbătă ajunge tot la foaia de vineri; altfel iese o zi cu o singură grupă,
 * iar seara adevărată rămâne fără ea.
 */
export async function serileDeGrupe(panaLa: string, limita: number): Promise<string[]> {
  const randuri = await db
    .selectDistinct({ data: evenimente.data })
    .from(evenimente)
    .where(and(eq(evenimente.peGrupeMici, true), lte(evenimente.data, panaLa)))
    .orderBy(desc(evenimente.data))
    .limit(limita);
  return randuri.map((r) => r.data);
}

export async function eSearaDeGrupe(data: string): Promise<boolean> {
  const [e] = await db
    .select({ id: evenimente.id })
    .from(evenimente)
    .where(and(eq(evenimente.peGrupeMici, true), eq(evenimente.data, data)))
    .limit(1);
  return !!e;
}

/**
 * Dacă grupa poate completa prezența într-o zi. O foaie începută rămâne
 * deschisă și dacă seara a fost scoasă din calendar: ce s-a bifat trebuie să se
 * poată corecta sau șterge.
 */
export async function sePoateFacePrezenta(grupaId: number, data: string) {
  if (await eSearaDeGrupe(data)) return true;
  const [foaie] = await db
    .select({ id: intalniri.id })
    .from(intalniri)
    .where(and(eq(intalniri.grupaId, grupaId), eq(intalniri.data, data)))
    .limit(1);
  return !!foaie;
}
