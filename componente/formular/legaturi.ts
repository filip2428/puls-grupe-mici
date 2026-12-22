import {
  FARA_GRUP_MIC,
  LA_TRIMITERE,
  LIMITE,
  TOATE_GRUPELE,
  areVariante,
  esteIntrebare,
  intrebareNoua,
  poateSari,
  type Intrebare,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";

/**
 * Întrebările, așa cum se lucrează la ele în editor.
 *
 * În formularul salvat, locurile și trimiterile unei variante se țin după
 * textul ei. Cât scrii, textul se schimbă la fiecare literă, trece prin gol
 * sau e o clipă la fel cu al altei variante, așa că aici stau lipite chiar de
 * variantă: cum o redenumești, muți sau ștergi, merg cu ea.
 *
 * Tot aici rămân și trimiterile către o secțiune ștearsă sau mutată mai sus.
 * Ele nu se văd și nu se salvează (`dinLucru` le scoate), dar când pui
 * secțiunea la loc sunt din nou bune.
 *
 * Fără nimic de server și de React: serverul trece ce primește prin aceleași
 * două funcții, deci ce curăță editorul curăță și el.
 */

export type Varianta = {
  text: string;
  /** Unde duce: id-ul unei secțiuni sau `LA_TRIMITERE`. Lipsă = mai departe. */
  salt?: string;
  /** Câți o pot alege. Lipsă = oricâți. */
  limita?: number;
};

export type IntrebareInLucru = Omit<Intrebare, "variante" | "salturi" | "limite"> & {
  variante: Varianta[];
  /** Bifele din editor; valorile rămân și cât sunt scoase. */
  cuSalturi: boolean;
  cuLimite: boolean;
  /** Trimiterile răspunsurilor care nu sunt variante scrise de el. */
  salturiFixe: { da?: string; nu?: string; grupe?: string; faraGrup?: string };
};

/** `salturi["constructor"]` ar găsi ceva și într-un obiect gol. */
function luat<T>(din: Record<string, T> | undefined, cheie: string): T | undefined {
  return din && Object.hasOwn(din, cheie) ? din[cheie] : undefined;
}

export function inLucru(i: Intrebare): IntrebareInLucru {
  const { variante, salturi, limite, ...rest } = i;
  return {
    ...rest,
    variante: variante.map((text) => ({
      text,
      salt: luat(salturi, text),
      limita: luat(limite, text),
    })),
    cuSalturi: Object.keys(salturi ?? {}).length > 0,
    cuLimite: Object.keys(limite ?? {}).length > 0,
    salturiFixe: {
      da: luat(salturi, "da"),
      nu: luat(salturi, "nu"),
      faraGrup: luat(salturi, FARA_GRUP_MIC),
      grupe: luat(salturi, TOATE_GRUPELE),
    },
  };
}

/** Perechile cu valoare, ca obiect; la două variante la fel contează prima. */
function caObiect<T>(perechi: [string, T | undefined][]): Record<string, T> | undefined {
  const pline = new Map<string, T>();
  for (const [cheie, valoare] of perechi) {
    if (cheie && valoare !== undefined && !pline.has(cheie)) pline.set(cheie, valoare);
  }
  return pline.size > 0 ? Object.fromEntries(pline) : undefined;
}

/**
 * Întrebările, gata de salvat: fără variante goale, fără trimiteri înapoi sau
 * spre secțiuni care nu mai sunt, fără ce nu ține de tipul lor.
 */
export function dinLucru(lista: IntrebareInLucru[]): Intrebare[] {
  return lista.map((i, loc) => {
    const dupa = new Set(sectiunileDupa(lista, loc).map((s) => s.id));
    // Fără nicio secțiune după, oricum urmează trimiterea.
    const buna = (tinta: string | undefined) =>
      dupa.size > 0 && tinta && (tinta === LA_TRIMITERE || dupa.has(tinta))
        ? tinta
        : undefined;

    const variante = areVariante(i.tip)
      ? i.variante
          .map((v) => ({ ...v, text: v.text.trim() }))
          .filter((v) => v.text)
      : [];

    let salturi: Record<string, string> | undefined;
    if (i.cuSalturi && poateSari(i.tip)) {
      const fixe = i.salturiFixe;
      if (i.tip === "da_nu") {
        salturi = caObiect([
          ["da", buna(fixe.da)],
          ["nu", buna(fixe.nu)],
        ]);
      } else if (i.tip === "grupa") {
        salturi = caObiect([
          [FARA_GRUP_MIC, i.cuAlta ? buna(fixe.faraGrup) : undefined],
          [TOATE_GRUPELE, buna(fixe.grupe)],
        ]);
      } else {
        salturi = caObiect(variante.map((v) => [v.text, buna(v.salt)]));
      }
    }
    const limite = i.cuLimite
      ? caObiect(variante.map((v) => [v.text, v.limita]))
      : undefined;
    const apoi = i.tip === "pagina" ? buna(i.apoi) : undefined;
    const nota = i.tip === "nota";

    return {
      id: i.id,
      tip: i.tip,
      titlu: i.titlu.trim(),
      descriere: i.descriere.trim(),
      obligatorie: esteIntrebare(i.tip) && i.obligatorie,
      variante: variante.map((v) => v.text),
      cuAlta: (i.tip === "una" || i.tip === "mai_multe" || i.tip === "grupa") && i.cuAlta,
      maiMulti: i.tip === "cine" && i.maiMulti,
      capatMic: nota ? i.capatMic.trim() : "",
      capatMare: nota ? i.capatMare.trim() : "",
      ...(salturi && { salturi }),
      ...(limite && { limite }),
      ...(limite && i.seRedeschide && { seRedeschide: true }),
      ...(apoi && { apoi }),
      ...(i.tip === "cine" && i.telefonMusafir && { telefonMusafir: true }),
      ...(esteIntrebare(i.tip) && i.camp && { camp: i.camp }),
    };
  });
}

/* --------------------------------------------------------------- secțiuni */

export type Sectiune = { id: string; nr: number; titlu: string };

/** Secțiunile făcute de el. Prima, fără nume, e cea de la început: are numărul 1. */
export function sectiunile(lista: IntrebareInLucru[]): Sectiune[] {
  return lista
    .filter((i) => i.tip === "pagina")
    .map((i, k) => ({ id: i.id, nr: k + 2, titlu: i.titlu.trim() }));
}

/** Unde se poate trimite de la locul ăsta: doar înainte. */
export function sectiunileDupa(lista: IntrebareInLucru[], loc: number): Sectiune[] {
  const dupa = new Set(
    lista.slice(loc + 1).flatMap((i) => (i.tip === "pagina" ? [i.id] : [])),
  );
  return sectiunile(lista).filter((s) => dupa.has(s.id));
}

export function numeSectiune(s: Sectiune): string {
  return s.titlu ? `Secțiunea ${s.nr} · ${s.titlu}` : `Secțiunea ${s.nr}`;
}

/* --------------------------------------------------------------- întrebări */

export function intrebareInLucru(tip: TipIntrebare): IntrebareInLucru {
  return inLucru(intrebareNoua(tip));
}

export function copieInLucru(i: IntrebareInLucru): IntrebareInLucru {
  return {
    ...i,
    id: intrebareNoua(i.tip).id,
    // Pe fișă merge un singur răspuns: cel de la întrebarea dintâi.
    camp: undefined,
    variante: i.variante.map((v) => ({ ...v })),
    salturiFixe: { ...i.salturiFixe },
  };
}

/** Mută o întrebare de la un loc la altul; `la` e locul ei în lista nouă. */
export function muta<T>(lista: T[], de: number, la: number): T[] {
  if (de === la || !(de in lista) || !(la in lista)) return lista;
  const nou = [...lista];
  nou.splice(la, 0, ...nou.splice(de, 1));
  return nou;
}

/** Ce se schimbă la o întrebare când îi alegi alt fel de răspuns. */
export function schimbaTipul(
  i: IntrebareInLucru,
  tip: TipIntrebare,
): Partial<IntrebareInLucru> {
  return {
    tip,
    titlu: i.titlu || intrebareNoua(tip).titlu,
    variante:
      areVariante(tip) && i.variante.length < 2
        ? [...i.variante, { text: "" }, { text: "" }].slice(0, 2)
        : i.variante,
    // La „grupa", bifa asta înseamnă altceva decât „Altceva".
    cuAlta: (tip === "grupa") === (i.tip === "grupa") && i.cuAlta,
    // Trimiterile țin de variante; „da" și „nu" sau grupele au altele.
    cuSalturi: areVariante(tip) && areVariante(i.tip) && i.cuSalturi,
  };
}

/* --------------------------------------------------------------- variante */

export function schimbaVarianta(
  variante: Varianta[],
  nr: number,
  peste: Partial<Varianta>,
): Varianta[] {
  return variante.map((v, j) => (j === nr ? { ...v, ...peste } : v));
}

/** O variantă goală la locul `nr`; la capătul puterii, lista rămâne cum e. */
export function adaugaVarianta(variante: Varianta[], nr: number): Varianta[] {
  if (variante.length >= LIMITE.variante) return variante;
  return [...variante.slice(0, nr), { text: "" }, ...variante.slice(nr)];
}

/**
 * O listă copiată din altă parte: fiecare rând e o variantă. `null` dacă e un
 * singur rând, adică o lipire obișnuită în câmp.
 */
export function lipesteVariante(
  variante: Varianta[],
  nr: number,
  text: string,
): Varianta[] | null {
  const randuri = text
    .split(/\r?\n/)
    .map((r) => r.trim().slice(0, LIMITE.varianta))
    .filter(Boolean);
  if (randuri.length < 2) return null;

  const aici = variante[nr];
  const noi: Varianta[] = randuri.map((r) => ({ text: r }));
  return [
    ...variante.slice(0, nr),
    // În câmpul gol intră primul rând, cu locurile și trimiterea puse deja.
    ...(aici.text.trim() ? [aici, ...noi] : [{ ...aici, ...noi[0] }, ...noi.slice(1)]),
    ...variante.slice(nr + 1).filter((v) => v.text.trim()),
  ].slice(0, LIMITE.variante);
}
