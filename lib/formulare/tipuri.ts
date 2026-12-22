/**
 * Din ce e făcut un formular.
 *
 * Fișierul e curat, fără nimic de server: îl folosesc și editorul, și pagina
 * publică, și verificarea de pe server. Așa, ce vede omul ca „obligatoriu" e
 * exact ce cere și serverul.
 */

export type TipIntrebare =
  /* Întrebările care știu de pulsiști. Cel mult una din fiecare. */
  | "cine"
  | "insotitori"
  /* Întrebările obișnuite. */
  | "text"
  | "text_lung"
  | "una"
  | "mai_multe"
  | "lista"
  | "da_nu"
  | "nota"
  | "numar"
  | "data"
  | "telefon"
  /* Nu întreabă nimic: un titlu și un text între întrebări. */
  | "sectiune";

export type Intrebare = {
  id: string;
  tip: TipIntrebare;
  titlu: string;
  /** Explicația de sub titlu. */
  descriere: string;
  obligatorie: boolean;
  /** La „una", „mai_multe" și „lista". */
  variante: string[];
  /** La „una" și „mai_multe": și o căsuță „Altceva". */
  cuAlta: boolean;
  /** La „cine": un părinte poate bifa mai mulți copii deodată. */
  maiMulti: boolean;
  /** La „nota": ce înseamnă 1 și ce înseamnă 5. */
  capatMic: string;
  capatMare: string;
};

export const TIPURI: Record<
  TipIntrebare,
  { nume: string; explicatie: string; special?: boolean }
> = {
  cine: {
    nume: "Cine ești",
    explicatie: "Își alege grupa mică, apoi numele",
    special: true,
  },
  insotitori: {
    nume: "Cine mai vine",
    explicatie: "Frați, prieteni sau părinți care nu sunt la Puls",
    special: true,
  },
  text: { nume: "Text scurt", explicatie: "Un rând" },
  text_lung: { nume: "Text lung", explicatie: "Câteva rânduri" },
  una: { nume: "O variantă", explicatie: "Alege una din mai multe" },
  mai_multe: { nume: "Mai multe variante", explicatie: "Bifează oricâte" },
  lista: { nume: "Listă", explicatie: "Alege una dintr-o listă lungă" },
  da_nu: { nume: "Da sau nu", explicatie: "Două butoane" },
  nota: { nume: "Notă de la 1 la 5", explicatie: "Pentru feedback" },
  numar: { nume: "Număr", explicatie: "Câți, câte" },
  data: { nume: "Dată", explicatie: "O zi din calendar" },
  telefon: { nume: "Telefon", explicatie: "Verifică dacă numărul e întreg" },
  sectiune: { nume: "Titlu și text", explicatie: "Desparte întrebările" },
};

export const ORDINEA_TIPURILOR = Object.keys(TIPURI) as TipIntrebare[];

export function esteSpecial(tip: TipIntrebare): boolean {
  return TIPURI[tip].special === true;
}

export function areVariante(tip: TipIntrebare): boolean {
  return tip === "una" || tip === "mai_multe" || tip === "lista";
}

/** Limitele, la un loc: le folosesc și câmpurile, și serverul. */
export const LIMITE = {
  intrebari: 40,
  variante: 40,
  titlu: 200,
  descriere: 2000,
  varianta: 120,
  textScurt: 200,
  textLung: 2000,
  numePersoana: 80,
  pulsisti: 8,
  insotitori: 12,
} as const;

function idNou(): string {
  return "i" + Math.random().toString(36).slice(2, 10);
}

/** O întrebare nouă, cu restul câmpurilor goale. */
export function intrebareNoua(
  tip: TipIntrebare,
  peste: Partial<Omit<Intrebare, "id" | "tip">> = {},
): Intrebare {
  return {
    id: idNou(),
    tip,
    titlu: tip === "cine" ? "Cine ești?" : tip === "insotitori" ? "Mai vine cineva cu tine?" : "",
    descriere: "",
    obligatorie: tip === "cine",
    variante: areVariante(tip) ? ["", ""] : [],
    cuAlta: false,
    maiMulti: false,
    capatMic: "",
    capatMare: "",
    ...peste,
  };
}

export function copieIntrebare(i: Intrebare): Intrebare {
  return { ...i, id: idNou(), variante: [...i.variante] };
}

/** Ce s-a răspuns la o întrebare obișnuită. */
export type Valoare = string | string[] | number | null;
export type Valori = Record<string, Valoare>;

/** Un om dintr-un răspuns, așa cum pleacă din pagina publică. */
export type PersoanaTrimisa =
  | { fel: "pulsist"; membruId: number }
  | { fel: "nou"; nume: string; clasa: number | null; telefon: string };

export type InsotitorTrimis = { nume: string; adult: boolean };

export type RaspunsTrimis = {
  persoane: PersoanaTrimisa[];
  insotitori: InsotitorTrimis[];
  valori: Valori;
};

/** Citește întrebările din baza de date. */
export function citesteIntrebari(json: string): Intrebare[] {
  try {
    const brut: unknown = JSON.parse(json);
    return Array.isArray(brut) ? (brut as Intrebare[]) : [];
  } catch {
    return [];
  }
}

export function citesteValori(json: string): Valori {
  try {
    const brut: unknown = JSON.parse(json);
    return brut && typeof brut === "object" && !Array.isArray(brut)
      ? (brut as Valori)
      : {};
  } catch {
    return {};
  }
}
