import { FARA_GRUP_MIC, esteIntrebare, type Intrebare } from "@/lib/formulare/tipuri";
import { valoareCaText } from "@/lib/formulare/verificare";
import type { RaspunsComplet } from "@/lib/interogari/formulare";

/** Ce iese dintr-o întrebare când pui toate răspunsurile la un loc. */
export type RezumatIntrebare = {
  id: string;
  titlu: string;
  cati: number;
  /** Câți au ales fiecare variantă. */
  impartire: { text: string; cati: number }[];
  /** „4,3 din 5" sau „34 în total". */
  cifra: string | null;
  /** Ce s-a scris de mână. */
  texte: string[];
};

const cifra1 = (n: number) =>
  n.toLocaleString("ro-RO", { maximumFractionDigits: 1 });

export function rezumatulIntrebarilor(
  intrebari: Intrebare[],
  raspunsuri: RaspunsComplet[],
): RezumatIntrebare[] {
  return intrebari.flatMap((i): RezumatIntrebare[] => {
    if (!esteIntrebare(i.tip) || i.tip === "cine" || i.tip === "insotitori") return [];
    const valori = raspunsuri
      .map((r) => r.valori[i.id])
      .filter((v) => v !== undefined && v !== null && v !== "");
    const baza = { id: i.id, titlu: i.titlu, cati: valori.length, texte: [], cifra: null };

    const numara = (posibile: string[], alese: string[]) => {
      const toate = [...posibile, ...new Set(alese.filter((a) => !posibile.includes(a)))];
      return toate.map((text) => ({ text, cati: alese.filter((a) => a === text).length }));
    };

    switch (i.tip) {
      case "una":
      case "lista":
        return [{ ...baza, impartire: numara(i.variante, valori.map(String)) }];
      case "grupa": {
        // Grupele nu stau în întrebare: le luăm din răspunsuri, în ordine.
        const alese = valori.map(String);
        const posibile = [...new Set(alese)].sort(
          (a, b) =>
            Number(a === FARA_GRUP_MIC) - Number(b === FARA_GRUP_MIC) ||
            a.localeCompare(b, "ro"),
        );
        return [{ ...baza, impartire: numara(posibile, alese) }];
      }
      case "mai_multe":
        return [
          {
            ...baza,
            impartire: numara(
              i.variante,
              valori.flatMap((v) => (Array.isArray(v) ? v : [String(v)])),
            ),
          },
        ];
      case "da_nu":
        return [{ ...baza, impartire: numara(["da", "nu"], valori.map(String)) }];
      case "nota": {
        const note = valori.map(Number);
        const media = note.reduce((s, n) => s + n, 0) / (note.length || 1);
        return [
          {
            ...baza,
            cifra: note.length ? `${cifra1(media)} din 5` : null,
            impartire: numara(["5", "4", "3", "2", "1"], note.map(String)),
          },
        ];
      }
      case "numar":
        return [
          {
            ...baza,
            cifra: valori.length
              ? `${cifra1(valori.reduce<number>((s, v) => s + Number(v), 0))} în total`
              : null,
            impartire: [],
          },
        ];
      case "data":
      case "telefon":
        // Fiecare e altul: se citesc la răspunsul lui, nu grămadă.
        return [{ ...baza, impartire: [] }];
      default:
        return [{ ...baza, impartire: [], texte: valori.map((v) => valoareCaText(i, v)) }];
    }
  });
}
