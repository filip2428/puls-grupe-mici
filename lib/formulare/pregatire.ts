import { areVariante, esteIntrebare, type Intrebare } from "@/lib/formulare/tipuri";
import { campuriLipsa, esteInscriere } from "@/lib/formulare/inscriere";
import { paginileLui } from "@/lib/formulare/pagini";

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
  /** Ce citește cine ajunge după închidere. Gol = textul obișnuit. */
  mesajInchis: string;
  butonText: string;
  butonLink: string;
  /** Doar la înscrierea la Puls: grupurile de WhatsApp ale părinților. */
  grupHarvest: string;
  grupAltii: string;
  evenimentId: number | null;
  /** Prezența la întâlnire se face pe cei înscriși aici. */
  prezentaDupaInscrieri: boolean;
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

/** La fel, dar numai o invitație de WhatsApp: un alt link pus din greșeală ar pleca la toți părinții. */
export function linkDeGrup(brut: string): string | null {
  const link = linkCurat(brut);
  if (!link) return link;
  const { hostname, pathname } = new URL(link);
  return hostname === "chat.whatsapp.com" && pathname.length > 1 ? link : null;
}

/** Locurile lăsate goale de template: „[data]", „[locul]". */
const DE_COMPLETAT = /\[[^\]\n]{2,60}\]/g;

/**
 * Ce-i mai lipsește formularului ca să poată fi trimis oamenilor.
 *
 * O ciornă se poate salva oricum ar fi; un formular deschis, nu - altfel ar
 * vedea cineva o întrebare pe jumătate scrisă.
 */
export function ceMaiLipseste(f: FormularDeEditat): string[] {
  const lipsuri: string[] = [];
  if (!f.titlu.trim()) lipsuri.push("Formularul n-are titlu.");

  const texte = [
    f.titlu,
    f.descriere,
    f.mesajFinal,
    f.mesajInchis,
    ...f.intrebari.flatMap((i) => [i.titlu, i.descriere, ...i.variante]),
  ];
  const goluri = new Set(texte.flatMap((t) => t.match(DE_COMPLETAT) ?? []));
  if (goluri.size > 0) {
    lipsuri.push(`Mai ai de scris în locul lui ${[...goluri].join(", ")}.`);
  }

  for (const [nr, p] of paginileLui(f.intrebari).entries()) {
    if (nr > 0 && p.intrebari.length === 0 && !p.descriere.trim()) {
      lipsuri.push(
        `Secțiunea ${p.titlu.trim() ? `„${p.titlu.trim()}”` : nr + 1} e goală.`,
      );
    }
  }

  let nr = 0;
  for (const i of f.intrebari) {
    if (i.tip === "sectiune") {
      if (!i.titlu.trim() && !i.descriere.trim()) {
        lipsuri.push("Un „Titlu și text” e gol.");
      }
      continue;
    }
    if (!esteIntrebare(i.tip)) continue;
    nr++;
    const care = i.titlu.trim() ? `„${i.titlu.trim()}”` : `Întrebarea ${nr}`;
    if (!i.titlu.trim()) lipsuri.push(`${care} n-are text.`);
    if (areVariante(i.tip)) {
      const pline = i.variante.map((v) => v.trim()).filter(Boolean);
      // O singură bifă e bună: „Am înțeles că trebuie să aduc 20 de lei".
      const minim = i.tip === "mai_multe" || i.cuAlta ? 1 : 2;
      if (pline.length < minim) {
        lipsuri.push(
          minim === 1
            ? `${care} n-are nicio variantă.`
            : `${care} are nevoie de cel puțin două variante.`,
        );
      } else if (new Set(pline).size !== pline.length) {
        lipsuri.push(`${care} are aceeași variantă de două ori.`);
      }
    }
  }
  if (nr === 0) lipsuri.push("Formularul n-are nicio întrebare.");

  if (esteInscriere(f.intrebari)) {
    const faraCamp = campuriLipsa(f.intrebari);
    if (faraCamp.length > 0) {
      lipsuri.push(`Pentru fișă mai trebuie întrebat: ${faraCamp.join(", ")}.`);
    }
    if (!f.grupHarvest.trim()) {
      lipsuri.push("Lipsește linkul grupului pentru părinții din Harvest.");
    }
    if (!f.grupAltii.trim()) {
      lipsuri.push("Lipsește linkul grupului pentru ceilalți părinți.");
    }
  }

  if (f.butonText.trim() && !f.butonLink.trim()) {
    lipsuri.push("Butonul de la final n-are link.");
  }
  if (!f.butonText.trim() && f.butonLink.trim()) {
    lipsuri.push("Butonul de la final n-are text.");
  }
  return lipsuri;
}
