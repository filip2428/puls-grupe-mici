import {
  FARA_GRUP_MIC,
  LA_TRIMITERE,
  TOATE_GRUPELE,
  poateSari,
  type Intrebare,
  type Valoare,
  type Valori,
} from "@/lib/formulare/tipuri";

/**
 * Paginile unui formular și drumul prin ele.
 *
 * La fel ca în tipuri: fără nimic de server. Telefonul merge din pagină în
 * pagină cu funcțiile astea, iar serverul reface același drum din răspunsuri,
 * ca să nu ceară o întrebare pe care omul n-a văzut-o.
 */

export type Pagina = {
  /** Id-ul întrebării „pagina" cu care începe; „inceput" la prima. */
  id: string;
  titlu: string;
  descriere: string;
  /** Fără „pagina" în ele. */
  intrebari: Intrebare[];
  apoi?: string;
};

export const PRIMA_PAGINA = "inceput";

export function paginileLui(intrebari: Intrebare[]): Pagina[] {
  const pagini: Pagina[] = [
    { id: PRIMA_PAGINA, titlu: "", descriere: "", intrebari: [] },
  ];
  for (const i of intrebari) {
    if (i.tip === "pagina") {
      pagini.push({
        id: i.id,
        titlu: i.titlu,
        descriere: i.descriere,
        intrebari: [],
        apoi: i.apoi,
      });
    } else {
      pagini[pagini.length - 1].intrebari.push(i);
    }
  }
  return pagini;
}

/** Unde duce răspunsul ăsta, dacă duce undeva anume. */
export function saltul(i: Intrebare, v: Valoare | undefined): string | undefined {
  if (!poateSari(i.tip) || !i.salturi || typeof v !== "string" || !v) return undefined;
  const cheie = i.tip === "grupa" && v !== FARA_GRUP_MIC ? TOATE_GRUPELE : v;
  return Object.hasOwn(i.salturi, cheie) ? i.salturi[cheie] : undefined;
}

/**
 * Ce urmează după pagina `nr`: numărul altei pagini sau `null`, adică se trimite.
 *
 * Întâi hotărăște răspunsul (ultimul, dacă sunt mai multe întrebări cu salt),
 * apoi pagina. Se sare doar înainte: un salt înapoi ar învârti omul în cerc,
 * așa că e luat drept „pagina următoare".
 */
export function paginaUrmatoare(
  pagini: Pagina[],
  nr: number,
  valori: Valori,
): number | null {
  const pagina = pagini[nr];
  let tinta = pagina.apoi;
  for (const i of pagina.intrebari) {
    tinta = saltul(i, valori[i.id]) ?? tinta;
  }
  if (tinta === LA_TRIMITERE) return null;
  const loc = pagini.findIndex((p) => p.id === tinta);
  const urmatoarea = loc > nr ? loc : nr + 1;
  return urmatoarea < pagini.length ? urmatoarea : null;
}

/** Paginile prin care trece cine a răspuns așa. */
export function drumul(intrebari: Intrebare[], valori: Valori): Pagina[] {
  const pagini = paginileLui(intrebari);
  const trecute: Pagina[] = [];
  for (let nr: number | null = 0; nr !== null; ) {
    trecute.push(pagini[nr]);
    nr = paginaUrmatoare(pagini, nr, valori);
  }
  return trecute;
}

/**
 * Pune grupele de acum ca variante la întrebările „grupa". Se cheamă și când
 * se arată formularul, și înainte de verificarea unui răspuns.
 */
export function cuGrupele(
  intrebari: Intrebare[],
  grupe: { nume: string }[],
): Intrebare[] {
  return intrebari.map((i) =>
    i.tip === "grupa"
      ? {
          ...i,
          variante: [
            ...grupe.map((g) => g.nume),
            ...(i.cuAlta ? [FARA_GRUP_MIC] : []),
          ],
        }
      : i,
  );
}

/** Câte locuri mai are fiecare variantă limitată: întrebare -> variantă -> câte. */
export type LocuriPeVariante = Record<string, Record<string, number>>;

export function locuriPeVariante(
  intrebari: Intrebare[],
  /** Răspunsurile celorlalți, fără cel care se modifică acum. */
  raspunsuri: Valori[],
): LocuriPeVariante {
  const ramase: LocuriPeVariante = {};
  for (const i of intrebari) {
    if (!i.limite || Object.keys(i.limite).length === 0) continue;
    ramase[i.id] = {};
    for (const [varianta, limita] of Object.entries(i.limite)) {
      const luate = raspunsuri.filter((v) => {
        const ales = v[i.id];
        return Array.isArray(ales) ? ales.includes(varianta) : ales === varianta;
      }).length;
      ramase[i.id][varianta] = Math.max(0, limita - luate);
    }
  }
  return ramase;
}
