import { drumul } from "@/lib/formulare/pagini";
import {
  LIMITE,
  esteIntrebare,
  type Intrebare,
  type RaspunsTrimis,
  type Valoare,
  type Valori,
} from "@/lib/formulare/tipuri";
import { dataNumerica, esteDataValida, varsta } from "@/lib/util/date";
import { emailValid } from "@/lib/util/email";

/**
 * Verificarea unui răspuns, aceeași în telefon și pe server.
 *
 * În telefon arată greșelile pe loc, lângă întrebare; pe server e cea care
 * contează, fiindcă o cerere se poate trimite și fără pagina noastră.
 */

export type Erori = Record<string, string>;

/** „0722 123 456", „+40722123456" -> „0722123456". Numerele străine rămân cu +. */
export function telefonCurat(brut: string): string | null {
  let cifre = brut.replace(/[^\d+]/g, "");
  if (cifre.startsWith("+40")) cifre = "0" + cifre.slice(3);
  else if (cifre.startsWith("0040")) cifre = "0" + cifre.slice(4);
  else if (cifre.startsWith("00")) cifre = "+" + cifre.slice(2);
  else if (/^7\d{8}$/.test(cifre)) cifre = "0" + cifre;

  if (/^0\d{9}$/.test(cifre)) return cifre;
  if (/^\+[1-9]\d{7,14}$/.test(cifre)) return cifre;
  return null;
}

/** Taie spațiile de prisos din numele cuiva. */
export function numeCurat(brut: string): string {
  return brut.replace(/\s+/g, " ").trim().slice(0, LIMITE.numePersoana);
}

/** Prenume și nume, nu doar unul din ele. */
export const areNumeIntreg = (nume: string) =>
  numeCurat(nume).split(" ").filter((c) => c.length >= 2).length >= 2;

/** Verifică un răspuns obișnuit și îl aduce la forma în care se salvează. */
function verificaValoarea(
  i: Intrebare,
  v: Valoare | undefined,
): { valoare: Valoare; eroare?: string } {
  const gol = { valoare: null };
  const lipsa = i.obligatorie
    ? { valoare: null, eroare: "Răspunde la întrebarea asta." }
    : gol;

  switch (i.tip) {
    case "text":
    case "text_lung": {
      const maxim = i.tip === "text" ? LIMITE.textScurt : LIMITE.textLung;
      const text = typeof v === "string" ? v.trim() : "";
      if (!text) return lipsa;
      if (text.length > maxim) {
        return { valoare: null, eroare: `Scrie cel mult ${maxim} de caractere.` };
      }
      if (i.camp?.endsWith("Email") && !emailValid(text)) {
        return { valoare: null, eroare: "Adresa nu pare întreagă. Ex. ana@exemplu.ro." };
      }
      return { valoare: text };
    }
    case "una":
    case "lista":
    case "grupa": {
      const text = typeof v === "string" ? v.trim() : "";
      if (!text) return lipsa;
      // Varianta se salvează cum e scrisă în formular, cu tot cu spațiile ei.
      const varianta = i.variante.find((x) => x.trim() === text);
      if (varianta !== undefined) return { valoare: varianta };
      if (i.tip === "una" && i.cuAlta && text.length <= LIMITE.textScurt) {
        return { valoare: text };
      }
      return { valoare: null, eroare: "Alege una dintre variante." };
    }
    case "mai_multe": {
      const alese = Array.isArray(v)
        ? [...new Set(v.map((x) => String(x).trim()).filter(Boolean))]
        : [];
      if (alese.length === 0) {
        // O singură variantă, obligatorie: nu e o alegere, e o confirmare.
        const confirmare = i.obligatorie && i.variante.length === 1 && !i.cuAlta;
        return confirmare
          ? { valoare: null, eroare: "Bifează căsuța ca să mergi mai departe." }
          : lipsa;
      }
      const altele = alese.filter((x) => !i.variante.includes(x));
      const bune =
        altele.length === 0 ||
        (i.cuAlta && altele.length === 1 && altele[0].length <= LIMITE.textScurt);
      if (!bune) return { valoare: null, eroare: "Alege dintre variante." };
      return {
        valoare: [...i.variante.filter((x) => alese.includes(x)), ...altele],
      };
    }
    case "da_nu":
      if (v === "da" || v === "nu") return { valoare: v };
      return lipsa;
    case "nota":
      if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5) {
        return { valoare: v };
      }
      return lipsa;
    case "numar": {
      if (v === null || v === undefined || v === "") return lipsa;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 100000) {
        return { valoare: null, eroare: "Scrie un număr întreg." };
      }
      return { valoare: n };
    }
    case "data":
      if (typeof v !== "string" || !v) return lipsa;
      if (!esteDataValida(v)) return { valoare: null, eroare: "Data nu e bună." };
      if (i.camp === "copilNastere") {
        // Greșeala obișnuită: anul de acum sau anul părintelui.
        const ani = varsta(v);
        if (ani === null || ani < 8 || ani > 20) {
          return { valoare: null, eroare: "Verificați anul nașterii." };
        }
      }
      return { valoare: v };
    case "telefon": {
      const text = typeof v === "string" ? v.trim() : "";
      if (!text) return lipsa;
      const numar = telefonCurat(text);
      return numar
        ? { valoare: numar }
        : { valoare: null, eroare: "Numărul nu pare întreg. Ex. 0722 123 456." };
    }
    default:
      return gol;
  }
}

/**
 * Valorile, în forma în care se salvează; cele greșite lipsesc.
 *
 * Drumul prin pagini se hotărăște din ele, nu din ce s-a tastat: „Vin " scris
 * la „Altceva" e tot varianta „Vin", cu saltul ei, și în telefon, și pe server.
 */
export function valoriCurate(intrebari: Intrebare[], valori: Valori): Valori {
  const curate: Valori = {};
  for (const i of intrebari) {
    const { valoare } = verificaValoarea(i, valori[i.id]);
    if (valoare !== null) curate[i.id] = valoare;
  }
  return curate;
}

/**
 * Verifică tot răspunsul. Întoarce ce se salvează și, la fiecare întrebare
 * greșită, de ce. Dacă `erori` e gol, răspunsul e bun.
 *
 * Contează doar paginile prin care trece omul: ce n-a văzut nu i se cere, iar
 * ce a rămas completat pe o pagină părăsită nu se salvează.
 */
export function verificaRaspunsul(
  intrebari: Intrebare[],
  trimis: RaspunsTrimis,
): { curat: RaspunsTrimis; erori: Erori } {
  const vazute = drumul(intrebari, valoriCurate(intrebari, trimis.valori));
  return verificaIntrebarile(vazute.flatMap((p) => p.intrebari), trimis);
}

/** Verifică doar întrebările date: cele de pe o pagină, la „Înainte". */
export function verificaIntrebarile(
  intrebari: Intrebare[],
  trimis: RaspunsTrimis,
): { curat: RaspunsTrimis; erori: Erori } {
  const erori: Erori = {};
  const valori: Valori = {};
  let persoane: RaspunsTrimis["persoane"] = [];
  let insotitori: RaspunsTrimis["insotitori"] = [];

  for (const i of intrebari) {
    if (!esteIntrebare(i.tip)) continue;

    if (i.tip === "cine") {
      const maxim = i.maiMulti ? LIMITE.pulsisti : 1;
      persoane = trimis.persoane.slice(0, maxim).map((p) =>
        p.fel === "pulsist"
          ? p
          : { ...p, nume: numeCurat(p.nume), telefon: p.telefon.trim() },
      );
      if (persoane.length === 0) {
        if (i.obligatorie) erori[i.id] = "Alege-ți grupa și numele.";
        continue;
      }
      const ids = persoane.flatMap((p) => (p.fel === "pulsist" ? [p.membruId] : []));
      if (new Set(ids).size !== ids.length) {
        erori[i.id] = "Ai ales aceeași persoană de două ori.";
      }
      for (const p of persoane) {
        if (p.fel !== "nou") continue;
        if (!areNumeIntreg(p.nume)) {
          erori[i.id] = "Scrie numele întreg, prenume și nume.";
        } else if (p.telefon) {
          const numar = telefonCurat(p.telefon);
          if (numar) p.telefon = numar;
          else erori[i.id] = "Telefonul nu pare întreg. Ex. 0722 123 456.";
        } else if (i.telefonMusafir) {
          erori[i.id] = "Scrie și telefonul unui părinte.";
        }
      }
      continue;
    }

    if (i.tip === "insotitori") {
      insotitori = trimis.insotitori
        .slice(0, LIMITE.insotitori)
        .map((p) => ({ nume: numeCurat(p.nume), adult: p.adult }));
      if (insotitori.some((p) => p.nume.length < 2)) {
        erori[i.id] = "Scrie numele fiecăruia sau scoate rândul gol.";
      } else if (i.obligatorie && insotitori.length === 0) {
        erori[i.id] = "Adaugă cel puțin o persoană.";
      }
      continue;
    }

    const r = verificaValoarea(i, trimis.valori[i.id]);
    if (r.eroare) erori[i.id] = r.eroare;
    else if (r.valoare !== null) valori[i.id] = r.valoare;
  }

  return { curat: { persoane, insotitori, valori }, erori };
}

/** Răspunsul, ca text de citit: în pagina coordonatorului și în Excel. */
export function valoareCaText(i: Intrebare, v: Valoare | undefined): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (i.tip === "data" && typeof v === "string" && esteDataValida(v)) {
    return dataNumerica(v);
  }
  return String(v);
}
