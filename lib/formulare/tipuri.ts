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
  /** Doar grupa, fără nume: pentru păreri la care nu contează cine le scrie. */
  | "grupa"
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
  | "sectiune"
  /* De aici începe o pagină nouă, cu „Înainte" și „Înapoi". */
  | "pagina";

/**
 * Unde merge răspunsul pe fișa pulsistului. Doar la înscrierea la Puls; „p1" e
 * părintele care completează, „p2" al doilea contact.
 */
export const CAMPURI_FISA = {
  copilNume: "numele de familie",
  copilPrenume: "prenumele",
  copilSex: "băiat sau fată",
  copilNastere: "data nașterii",
  copilClasa: "clasa",
  copilTelefon: "telefonul pulsistului",
  copilEmail: "emailul pulsistului",
  copilBiserica: "biserica",
  acordImagine: "acordul pentru poze",
  p1Nume: "numele părintelui",
  p1Prenume: "prenumele părintelui",
  p1Relatie: "cine e pentru pulsist",
  p1Telefon: "telefonul părintelui",
  p1Email: "emailul părintelui",
  p1Biserica: "biserica și grupul de WhatsApp",
  p2Nume: "numele celui de-al doilea contact",
  p2Prenume: "prenumele celui de-al doilea contact",
  p2Relatie: "cine e al doilea contact",
  p2Telefon: "telefonul celui de-al doilea contact",
  p2Email: "emailul celui de-al doilea contact",
  p2Biserica: "biserica celui de-al doilea contact",
} as const;

export type CampFisa = keyof typeof CAMPURI_FISA;

/** Unde se poate sări: la o pagină (id-ul ei) sau direct la trimitere. */
export const LA_TRIMITERE = "trimite";

export type Intrebare = {
  id: string;
  tip: TipIntrebare;
  titlu: string;
  /** Explicația de sub titlu. */
  descriere: string;
  obligatorie: boolean;
  /** La „una", „mai_multe" și „lista". */
  variante: string[];
  /**
   * La „una" și „mai_multe": și o căsuță „Altceva". La „grupa": și varianta
   * `FARA_GRUP_MIC`.
   */
  cuAlta: boolean;
  /** La „cine": un părinte poate bifa mai mulți copii deodată. */
  maiMulti: boolean;
  /** La „nota": ce înseamnă 1 și ce înseamnă 5. */
  capatMic: string;
  capatMare: string;

  /*
    Cele de mai jos lipsesc la formularele făcute înainte să existe ele, deci
    se citesc mereu cu „?? ceva". Varianta e cheia, cu textul ei: când i se
    schimbă textul, editorul mută și cheia.
  */
  /**
   * La „una", „lista", „da_nu" (cheile „da" și „nu") și „grupa" (cheile
   * `TOATE_GRUPELE` și `FARA_GRUP_MIC`): la ce pagină duce fiecare răspuns.
   * Lipsă = pagina următoare.
   */
  salturi?: Record<string, string>;
  /** La „una", „mai_multe" și „lista": câți pot alege o variantă. */
  limite?: Record<string, number>;
  /**
   * Când s-au umplut toate variantele cu limită, se redeschide câte un loc la
   * fiecare (ce mâncare aduce fiecare familie). Lipsă = rămân închise.
   */
  seRedeschide?: boolean;
  /** La „pagina": ce urmează după ea. Lipsă = pagina următoare. */
  apoi?: string;
  /** La „cine": cine nu e pe listă trebuie să lase telefonul unui părinte. */
  telefonMusafir?: boolean;
  /** La înscrierea la Puls: unde merge răspunsul pe fișă. */
  camp?: CampFisa;
};

/** Varianta de la „grupa" pentru cine nu e încă repartizat. */
export const FARA_GRUP_MIC = "Nu sunt încă într-un grup mic";

/**
 * Cheia din `salturi` pentru oricare grupă. Nu pe nume: grupele se fac și se
 * redenumesc și după ce formularul a plecat la oameni.
 */
export const TOATE_GRUPELE = "*";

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
  grupa: {
    nume: "Grupa mică, fără nume",
    explicatie: "Pentru păreri anonime: grupele se pun singure",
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
  pagina: {
    nume: "Secțiune nouă",
    explicatie: "Ce urmează se vede pe altă pagină",
  },
};

export const ORDINEA_TIPURILOR = Object.keys(TIPURI) as TipIntrebare[];

export function esteSpecial(tip: TipIntrebare): boolean {
  return TIPURI[tip].special === true;
}

export function areVariante(tip: TipIntrebare): boolean {
  return tip === "una" || tip === "mai_multe" || tip === "lista";
}

/** „Titlu și text" și „Secțiune nouă": n-au răspuns, deci nici număr. */
export function esteIntrebare(tip: TipIntrebare): boolean {
  return tip !== "sectiune" && tip !== "pagina";
}

/** Răspunsul la ea poate duce la altă pagină. */
export function poateSari(tip: TipIntrebare): boolean {
  return tip === "una" || tip === "lista" || tip === "da_nu" || tip === "grupa";
}

/** Limitele, la un loc: le folosesc și câmpurile, și serverul. */
export const LIMITE = {
  intrebari: 60,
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

const TITLURI: Partial<Record<TipIntrebare, string>> = {
  cine: "Cine ești?",
  insotitori: "Mai vine cineva cu tine?",
  grupa: "Din ce grup mic faci parte?",
};

/** O întrebare nouă, cu restul câmpurilor goale. */
export function intrebareNoua(
  tip: TipIntrebare,
  peste: Partial<Omit<Intrebare, "id" | "tip">> = {},
): Intrebare {
  return {
    id: idNou(),
    tip,
    titlu: TITLURI[tip] ?? "",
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
  return {
    ...i,
    id: idNou(),
    variante: [...i.variante],
    ...(i.salturi && { salturi: { ...i.salturi } }),
    ...(i.limite && { limite: { ...i.limite } }),
  };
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
