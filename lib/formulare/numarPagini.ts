import { paginaUrmatoare, saltul, type Pagina } from "@/lib/formulare/pagini";
import { poateSari, type Valori } from "@/lib/formulare/tipuri";

/** Unde se poate ajunge de pe pagina `nr`, după ce s-a răspuns până acum. */
function urmatoarele(pagini: Pagina[], nr: number, valori: Valori): (number | null)[] {
  let tinte: (string | undefined)[] = [pagini[nr].apoi];
  for (const i of pagini[nr].intrebari) {
    if (!poateSari(i.tip) || !i.salturi) continue;
    const v = valori[i.id];
    if (typeof v !== "string") tinte = [...tinte, ...Object.values(i.salturi)];
    else {
      const tinta = saltul(i, v);
      if (tinta !== undefined) tinte = [tinta];
    }
  }
  // Ținta o citește tot `paginaUrmatoare`, ca regulile să stea într-un singur loc.
  return tinte.map((apoi) =>
    paginaUrmatoare(
      pagini.map((p, i) => (i === nr ? { ...p, apoi, intrebari: [] } : p)),
      nr,
      {},
    ),
  );
}

/**
 * Câte pagini mai urmează după pagina `nr`: cel puțin și cel mult.
 *
 * Unde un răspuns încă nedat poate sări peste pagini, totalul nu se știe; atunci
 * cele două cifre diferă, iar pe ecran scriem „din cel mult 4", nu un număr care
 * s-ar schimba sub ochii omului.
 */
export function paginiRamase(
  pagini: Pagina[],
  nr: number,
  valori: Valori,
): { minim: number; maxim: number } {
  // De la coadă la cap: se sare doar înainte, deci ce urmează e deja socotit.
  const ramase: { minim: number; maxim: number }[] = [];
  for (let p = pagini.length - 1; p >= nr; p--) {
    const variante = urmatoarele(pagini, p, valori).map((u) =>
      u === null
        ? { minim: 0, maxim: 0 }
        : { minim: ramase[u].minim + 1, maxim: ramase[u].maxim + 1 },
    );
    ramase[p] = {
      minim: Math.min(...variante.map((v) => v.minim)),
      maxim: Math.max(...variante.map((v) => v.maxim)),
    };
  }
  return ramase[nr];
}
