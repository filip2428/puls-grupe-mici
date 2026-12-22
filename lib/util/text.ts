/**
 * Compararea textelor scrise de oameni.
 *
 * Nimeni nu tastează la fel de două ori: „Ștefan Ioneț", „stefan ionet" și
 * „Ștefan  Ioneț" sunt același om, iar „Clasa a VII-a" e aceeași clasă
 * oriunde ar fi scrisă. Peste tot unde comparăm ce a scris cineva - la
 * import, la confirmarea unei ștergeri, la căutarea unui omonim - ne uităm
 * la intenție, nu la tastatură.
 */

/** „Ștefan  Ioneț" -> „stefan ionet" */
export function normalizeaza(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Același nume, oricum ar fi scris? Gol nu se potrivește cu nimic. */
export function acelasiNume(unul: string, altul: string): boolean {
  const a = normalizeaza(unul);
  return a !== "" && a === normalizeaza(altul);
}

/** „Pop Ana-Maria" -> ["ana", "maria", "pop"]: aceleași cuvinte, oricare le-ar fi ordinea. */
export function cuvinteleNumelui(nume: string): string[] {
  return [...new Set(normalizeaza(nume).split(/[\s-]+/))]
    .filter((c) => c.length > 1)
    .sort();
}

/**
 * Ar putea fi același om, deși numele e scris altfel?
 *
 * „Știrbu Darian" și „Darian Nathanael Știrbu" - da: toate cuvintele numelui
 * mai scurt se găsesc în celălalt. E doar o bănuială bună de arătat unui om,
 * nu o potrivire pe care s-o facem singuri.
 */
export function poateAcelasiOm(unul: string, altul: string): boolean {
  const a = cuvinteleNumelui(unul);
  const b = cuvinteleNumelui(altul);
  const [scurt, lung] = a.length <= b.length ? [a, b] : [b, a];
  return scurt.length >= 2 && scurt.every((c) => lung.includes(c));
}

/**
 * Numele așa cum apar pe o pagină publică: „Andrei P.".
 *
 * Cât să se recunoască fiecare, nu mai mult - sunt copii, iar linkul poate
 * ajunge oriunde. Doi „Andrei P." din aceeași grupă primesc litere în plus
 * până se deosebesc („Andrei Pa.", „Andrei Po.").
 */
export function numeScurte(nume: string[]): string[] {
  const parti = nume.map((n) => {
    const cuvinte = n.replace(/\s+/g, " ").trim().split(" ");
    return cuvinte.length > 1
      ? { prenume: cuvinte[0], familie: cuvinte[cuvinte.length - 1] }
      : { prenume: cuvinte[0], familie: "" };
  });
  const cu = (i: number, litere: number) => {
    const { prenume, familie } = parti[i];
    if (!familie) return prenume;
    return familie.length <= litere
      ? `${prenume} ${familie}`
      : `${prenume} ${familie.slice(0, litere)}.`;
  };

  return nume.map((intreg, i) => {
    for (let litere = 1; litere <= parti[i].familie.length; litere++) {
      const al = normalizeaza(cu(i, litere));
      if (!nume.some((_, j) => j !== i && normalizeaza(cu(j, litere)) === al)) {
        return cu(i, litere);
      }
    }
    // Același prenume și același nume de familie: doar numele întreg îi mai desparte.
    return parti[i].familie ? intreg : cu(i, 1);
  });
}
