import { areVariante, type Intrebare } from "@/lib/formulare/tipuri";

/** Ce se poate schimba la un formular din editor. */
export type FormularDeEditat = {
  titlu: string;
  descriere: string;
  imagineId: string | null;
  intrebari: Intrebare[];
  unSingurRaspuns: boolean;
  /** AAAA-LL-ZZTHH:MM, ora României. */
  inchideLa: string | null;
  locuri: number | null;
  mesajFinal: string;
  butonText: string;
  butonLink: string;
  evenimentId: number | null;
};

/**
 * Linkul butonului de la final, așa cum se salvează. Fără „https://" îl punem
 * noi; orice altceva decât o pagină web nu trece (null).
 */
export function linkCurat(brut: string): string | null {
  const text = brut.trim();
  if (!text) return "";
  const cuProtocol = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  if (/\s/.test(cuProtocol)) return null;
  try {
    const url = new URL(cuProtocol);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Ce-i mai lipsește formularului ca să poată fi trimis oamenilor.
 *
 * O ciornă se poate salva oricum ar fi; un formular deschis, nu - altfel ar
 * vedea cineva o întrebare pe jumătate scrisă.
 */
export function ceMaiLipseste(f: FormularDeEditat): string[] {
  const lipsuri: string[] = [];
  if (!f.titlu.trim()) lipsuri.push("Formularul n-are titlu.");

  let nr = 0;
  for (const i of f.intrebari) {
    if (i.tip === "sectiune") {
      if (!i.titlu.trim() && !i.descriere.trim()) {
        lipsuri.push("Un „Titlu și text” e gol.");
      }
      continue;
    }
    nr++;
    const care = i.titlu.trim() ? `„${i.titlu.trim()}”` : `Întrebarea ${nr}`;
    if (!i.titlu.trim()) lipsuri.push(`${care} n-are text.`);
    if (areVariante(i.tip)) {
      const pline = i.variante.map((v) => v.trim()).filter(Boolean);
      if (pline.length < 2 && !(pline.length === 1 && i.cuAlta)) {
        lipsuri.push(`${care} are nevoie de cel puțin două variante.`);
      } else if (new Set(pline).size !== pline.length) {
        lipsuri.push(`${care} are aceeași variantă de două ori.`);
      }
    }
  }
  if (nr === 0) lipsuri.push("Formularul n-are nicio întrebare.");

  if (f.butonText.trim() && !f.butonLink.trim()) {
    lipsuri.push("Butonul de la final n-are link.");
  }
  if (!f.butonText.trim() && f.butonLink.trim()) {
    lipsuri.push("Butonul de la final n-are text.");
  }
  return lipsuri;
}
