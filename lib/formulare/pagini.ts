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

/* ------------------------------------------------------- variante cu locuri */

/** Câți au ales fiecare variantă limitată: întrebare -> variantă -> câți. */
export type LuatePeVariante = Record<string, Record<string, number>>;

export const areLimite = (i: Intrebare) => Object.keys(i.limite ?? {}).length > 0;

/** Variantele dintr-un răspuns, oricare ar fi felul întrebării. */
export const varianteleAlese = (v: Valoare | undefined): string[] =>
  Array.isArray(v) ? v : typeof v === "string" && v ? [v] : [];

export function luatePeVariante(
  intrebari: Intrebare[],
  raspunsuri: Valori[],
): LuatePeVariante {
  return Object.fromEntries(
    intrebari.filter(areLimite).map((i) => {
      const alese = raspunsuri.map((v) => varianteleAlese(v[i.id]));
      return [
        i.id,
        Object.fromEntries(
          Object.keys(i.limite!).map((v) => [v, alese.filter((a) => a.includes(v)).length]),
        ),
      ];
    }),
  );
}

/**
 * Câte locuri mai sunt la fiecare variantă limitată, pentru cel de aici.
 *
 * Cu `seRedeschide`, când s-au umplut toate, fiecare mai primește câte un loc,
 * apoi încă unul, și tot așa: cine vine peste socoteală tot are ce alege, iar
 * mâncarea rămâne echilibrată.
 *
 * `alMeu` e ce alesese deja cine își modifică răspunsul. Nu se pune la
 * socoteală, iar varianta lui rămâne a lui, chiar dacă limita a scăzut.
 */
export function locuriLaVariante(
  i: Intrebare,
  luate: LuatePeVariante,
  alMeu?: Valoare,
): Record<string, number> | undefined {
  if (!areLimite(i)) return undefined;
  const ale = varianteleAlese(alMeu);
  const libere = Object.entries(i.limite!).map(([v, limita]): [string, number] => [
    v,
    limita - Math.max(0, (luate[i.id]?.[v] ?? 0) - (ale.includes(v) ? 1 : 0)),
  ]);
  const inPlus = i.seRedeschide
    ? Math.max(0, 1 - Math.max(...libere.map(([, cate]) => cate)))
    : 0;
  return Object.fromEntries(
    libere.map(([v, cate]) => [v, Math.max(ale.includes(v) ? 1 : 0, cate + inPlus)]),
  );
}

/** Toate variantele s-au ocupat și nu se poate scrie altceva. */
export function nimicDeAles(
  i: Intrebare,
  ramase: Record<string, number> | undefined,
): boolean {
  return (
    ramase !== undefined &&
    !i.cuAlta &&
    i.variante.length > 0 &&
    i.variante.every((v) => ramase[v] === 0)
  );
}

/**
 * O întrebare la care nu mai e nimic de ales nu mai e obligatorie: altfel n-ar
 * mai putea trimite nimeni formularul.
 */
export function faraCereriImposibile(
  intrebari: Intrebare[],
  luate: LuatePeVariante,
  aleMele: Valori = {},
): Intrebare[] {
  return intrebari.map((i) =>
    i.obligatorie && nimicDeAles(i, locuriLaVariante(i, luate, aleMele[i.id]))
      ? { ...i, obligatorie: false }
      : i,
  );
}
