import { adaugaZile, dataLunga } from "@/lib/util/date";

/**
 * Mesajul către părintele unui pulsist care a lipsit fără să anunțe.
 *
 * Pleacă din WhatsApp-ul liderului, cu mâna lui: aplicația doar îl scrie.
 */

/** Ce se înlocuiește în mesaj, cu explicația de pe ecran. */
export const LOCURI = {
  salut: "Bună ziua sau Bună seara, după oră",
  lider: "numele liderului care trimite",
  copil: "prenumele copilului",
  cand: "azi, ieri sau ziua întâlnirii",
} as const;

export const MESAJ_IMPLICIT =
  "{salut}! Sunt {lider}, de la Puls. {copil} nu a ajuns {cand} la întâlnire și nu știam că lipsește. Voiam să mă asigur că e totul bine.";

export const MESAJ_MAXIM = 600;

export function completeazaMesajul(
  sablon: string,
  valori: Record<keyof typeof LOCURI, string>,
): string {
  return sablon.replace(
    /\{(salut|lider|copil|cand)\}/g,
    (_, loc: keyof typeof LOCURI) => valori[loc],
  );
}

/** `acum` = ora României, „AAAA-LL-ZZTHH:MM". */
export function salutul(acum: string): string {
  const ora = Number(acum.slice(11, 13));
  if (ora < 11) return "Bună dimineața";
  return ora < 18 ? "Bună ziua" : "Bună seara";
}

/** „azi", „ieri" sau „vineri, 4 septembrie". */
export function candAFost(data: string, azi: string): string {
  if (data === azi) return "azi";
  if (data === adaugaZile(azi, -1)) return "ieri";
  return dataLunga(data).replace(/ \d{4}$/, "");
}

/** Numele se scriu „Andrei Crișan", deci prenumele e primul cuvânt. */
export function prenumele(nume: string): string {
  return nume.trim().split(/\s+/)[0] ?? nume;
}
