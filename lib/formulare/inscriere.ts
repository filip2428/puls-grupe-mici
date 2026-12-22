import {
  CAMPURI_FISA,
  type CampFisa,
  type Intrebare,
  type Valori,
} from "@/lib/formulare/tipuri";
import { dataNumerica } from "@/lib/util/date";
import {
  bisericaPeLarg,
  etichetaClasa,
  etichetaSex,
  CLASE,
  type Biserica,
} from "@/lib/util/etichete";
import {
  HARVEST,
  bisericaCurata,
  bisericaFamiliei,
  numeFrumos,
  numeleAdolescentului,
  numeleParintelui,
  sexDinPrenume,
} from "@/lib/util/inscriere-text";
import { numarInternational } from "@/lib/util/telefon";
import { acelasiNume, normalizeaza } from "@/lib/util/text";

/**
 * Înscrierea la Puls: din răspunsurile unui părinte, datele de pe o fișă.
 *
 * E un formular ca oricare altul, doar că întrebările lui știu unde merg
 * (`camp`). Fișierul e curat, fără nimic de server.
 */

/** Formularul face fișe: are măcar o întrebare legată de fișă. */
export function esteInscriere(intrebari: Pick<Intrebare, "camp">[]): boolean {
  return intrebari.some((i) => i.camp);
}

/** Fără astea nu iese o fișă sau nu știm în ce grup merge părintele. */
const DE_NELIPSIT: CampFisa[] = [
  "copilNume",
  "copilPrenume",
  "p1Nume",
  "p1Prenume",
  "p1Telefon",
  "p1Biserica",
];

/** Ce-i lipsește formularului, în cuvinte. */
export function campuriLipsa(intrebari: Intrebare[]): string[] {
  return DE_NELIPSIT.filter(
    (c) => !intrebari.some((i) => i.camp === c && i.obligatorie),
  ).map((c) => CAMPURI_FISA[c]);
}

export type GrupParinti = "harvest" | "altii";

export type ParinteInscris = {
  /** „Ana Pop" */
  nume: string;
  /** „Mama, Ana Pop", cum stă pe fișă. */
  numePeFisa: string;
  telefon: string | null;
  email: string | null;
  /** După biserica lui, nu după a familiei. */
  grup: GrupParinti;
};

export type DateInscriere = {
  nume: string;
  sex: "baiat" | "fata" | null;
  dataNasterii: string | null;
  clasa: number | null;
  biserica: Biserica | null;
  bisericaNume: string | null;
  telefon: string | null;
  email: string | null;
  /** null = nu s-a întrebat. */
  acordImagine: boolean | null;
  parinti: ParinteInscris[];
};

/** Pune la locul lor răspunsurile unei înscrieri. */
export function dateleInscrierii(intrebari: Intrebare[], valori: Valori): DateInscriere {
  const ia = (camp: CampFisa): string => {
    const i = intrebari.find((x) => x.camp === camp);
    const v = i ? valori[i.id] : null;
    if (v === null || v === undefined) return "";
    return (Array.isArray(v) ? v.join(", ") : String(v)).trim();
  };

  const familiaParintilor = [ia("p1Nume"), ia("p2Nume")];
  const scris = numeleAdolescentului(ia("copilNume"), ia("copilPrenume"), familiaParintilor);
  const nume = (scris?.nume ?? "").slice(0, 80);

  const parinti = (["p1", "p2"] as const).flatMap((p): ParinteInscris[] => {
    const numeParinte = numeleParintelui(ia(`${p}Nume`), ia(`${p}Prenume`), nume);
    if (!numeParinte) return [];
    const relatie = numeFrumos(ia(`${p}Relatie`));
    return [
      {
        nume: numeParinte,
        numePeFisa: (relatie ? `${relatie}, ${numeParinte}` : numeParinte).slice(0, 80),
        telefon: ia(`${p}Telefon`) || null,
        email: ia(`${p}Email`).toLowerCase() || null,
        grup: bisericaCurata(ia(`${p}Biserica`)).nume === HARVEST ? "harvest" : "altii",
      },
    ];
  });

  const biserica = bisericaFamiliei(
    ia("copilBiserica"),
    (["p1", "p2"] as const).map((p) => ({
      relatie: ia(`${p}Relatie`),
      biserica: ia(`${p}Biserica`),
    })),
  ).nume;

  const sex = normalizeaza(ia("copilSex"));
  const ghicit = scris && sexDinPrenume(scris.prenume);
  const clasa = normalizeaza(ia("copilClasa"));
  const acord = normalizeaza(ia("acordImagine"));

  return {
    nume,
    sex: sex.startsWith("baiat")
      ? "baiat"
      : sex.startsWith("fata")
        ? "fata"
        : ghicit === "băiat"
          ? "baiat"
          : ghicit === "fată"
            ? "fata"
            : null,
    dataNasterii: ia("copilNastere") || null,
    clasa: CLASE.find((c) => clasa === normalizeaza(etichetaClasa(c))) ?? null,
    biserica: !biserica
      ? null
      : biserica === HARVEST
        ? "harvest"
        : biserica === "-"
          ? "fara"
          : "alta",
    bisericaNume:
      biserica && biserica !== HARVEST && biserica !== "-" ? biserica.slice(0, 80) : null,
    telefon: ia("copilTelefon") || null,
    email: ia("copilEmail").toLowerCase() || null,
    acordImagine: acord ? !acord.startsWith("nu") : null,
    parinti,
  };
}

/* --------------------------------------------------- față de fișa existentă */

/** Ce ne trebuie de pe o fișă ca s-o punem lângă înscriere. */
export type FisaDeComparat = {
  nume: string;
  status: "membru" | "musafir";
  sex: "baiat" | "fata" | null;
  dataNasterii: string | null;
  clasa: number | null;
  biserica: Biserica | null;
  bisericaNume: string | null;
  telefon: string | null;
  email: string | null;
  acordImagine: boolean;
  parinte1Nume: string | null;
  parinte1Telefon: string | null;
  parinte1Email: string | null;
  parinte2Nume: string | null;
  parinte2Telefon: string | null;
  parinte2Email: string | null;
};

type CheieFisa = Exclude<keyof FisaDeComparat, "bisericaNume">;

export type Diferenta = {
  cheie: CheieFisa;
  eticheta: string;
  /** Ce scrie acum pe fișă; gol dacă nu scrie nimic. */
  vechi: string;
  nou: string;
};

const acelasiTelefon = (a: string | null, b: string | null) =>
  !!a && !!b && numarInternational(a) === numarInternational(b);

/** „Mama, Ana Pop" -> „Ana Pop" */
const faraRelatie = (nume: string | null) => (nume ?? "").replace(/^[^,]*,\s*/, "");

/**
 * Părinții în ordinea de pe fișă: dacă tatăl e primul acolo, iar acum a scris
 * mama prima, n-au schimbat nimic.
 */
export function parintiiInOrdineaFisei(
  parinti: ParinteInscris[],
  f: FisaDeComparat,
): (ParinteInscris | undefined)[] {
  const [a, b] = parinti;
  const este = (p: ParinteInscris | undefined, nr: 1 | 2) =>
    !!p &&
    (acelasiTelefon(p.telefon, f[`parinte${nr}Telefon`]) ||
      acelasiNume(p.nume, faraRelatie(f[`parinte${nr}Nume`])));
  if (este(a, 1) || este(b, 2)) return [a, b];
  if (este(a, 2) || este(b, 1)) return [b, a];
  // Pe fișă e scris altcineva: cel nou se pune pe locul liber, nu peste el.
  if (!b && f.parinte1Nume && !f.parinte2Nume && !f.parinte2Telefon) return [undefined, a];
  return [a, b];
}

/** Ce ar schimba înscrierea pe fișă. Ce n-a scris părintele nu șterge nimic. */
export function diferentele(d: DateInscriere, f: FisaDeComparat): Diferenta[] {
  const lista: Diferenta[] = [];
  const pune = (cheie: CheieFisa, eticheta: string, vechi: string, nou: string) =>
    lista.push({ cheie, eticheta, vechi, nou });

  if (f.status === "musafir") pune("status", "Statut", "musafir", "membru");
  if (d.nume && !acelasiNume(d.nume, f.nume)) pune("nume", "Numele", f.nume, d.nume);
  if (d.clasa !== null && d.clasa !== f.clasa) {
    pune("clasa", "Clasa", etichetaClasa(f.clasa), etichetaClasa(d.clasa));
  }
  if (d.dataNasterii && d.dataNasterii !== f.dataNasterii) {
    pune(
      "dataNasterii",
      "Data nașterii",
      f.dataNasterii ? dataNumerica(f.dataNasterii) : "",
      dataNumerica(d.dataNasterii),
    );
  }
  if (d.sex && d.sex !== f.sex) pune("sex", "Sex", etichetaSex(f.sex), etichetaSex(d.sex));
  if (
    d.biserica &&
    (d.biserica !== f.biserica ||
      (d.bisericaNume !== null && !acelasiNume(d.bisericaNume, f.bisericaNume ?? "")))
  ) {
    pune(
      "biserica",
      "Biserica",
      bisericaPeLarg(f.biserica, f.bisericaNume),
      bisericaPeLarg(d.biserica, d.bisericaNume),
    );
  }
  if (d.acordImagine !== null && d.acordImagine !== f.acordImagine) {
    const text = (acord: boolean) => (acord ? "cu acord" : "fără acord");
    pune("acordImagine", "Poze", text(f.acordImagine), text(d.acordImagine));
  }

  const telefon = (cheie: CheieFisa, eticheta: string, vechi: string | null, nou: string | null) => {
    if (nou && !acelasiTelefon(nou, vechi)) pune(cheie, eticheta, vechi ?? "", nou);
  };
  const text = (cheie: CheieFisa, eticheta: string, vechi: string | null, nou: string | null) => {
    if (nou && !acelasiNume(nou, vechi ?? "")) pune(cheie, eticheta, vechi ?? "", nou);
  };
  telefon("telefon", "Telefonul lui", f.telefon, d.telefon);
  text("email", "Emailul lui", f.email, d.email);
  parintiiInOrdineaFisei(d.parinti, f).forEach((p, loc) => {
    if (!p) return;
    const nr = loc === 0 ? 1 : 2;
    const vechi = f[`parinte${nr}Nume`];
    if (!acelasiNume(p.nume, faraRelatie(vechi))) {
      pune(`parinte${nr}Nume`, `Părinte ${nr}`, vechi ?? "", p.numePeFisa);
    }
    telefon(`parinte${nr}Telefon`, `Telefon părinte ${nr}`, f[`parinte${nr}Telefon`], p.telefon);
    text(`parinte${nr}Email`, `Email părinte ${nr}`, f[`parinte${nr}Email`], p.email);
  });
  return lista;
}

/* --------------------------------------------------------------- invitația */

/** Mesajul gata scris către un părinte, cu grupul în care intră. */
export function mesajInvitatie(copil: string, link: string): string {
  return [
    `Bună ziua! Mulțumim pentru înscrierea la Puls${copil ? ` (${copil})` : ""}.`,
    `Aici e grupul de WhatsApp al părinților: ${link}`,
  ].join("\n");
}
