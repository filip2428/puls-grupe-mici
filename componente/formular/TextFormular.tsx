import type { ReactNode } from "react";

const LINK = /https?:\/\/[^\s<>"„”«»]+/gi;
const PUNCT = /^\s*[-•]\s+/;

/** Punctul sau paranteza de după un link sunt ale propoziției, nu ale lui. */
function faraCoada(link: string): string {
  let l = link;
  for (;;) {
    const scurt = l.replace(/[.,;:!?'’*]+$/, "");
    const parantezaInPlus =
      scurt.endsWith(")") && scurt.split(")").length > scurt.split("(").length;
    const nou = parantezaInPlus ? scurt.slice(0, -1) : scurt;
    if (nou === l) return l;
    l = nou;
  }
}

function cuLinkuri(text: string): ReactNode[] {
  const bucati: ReactNode[] = [];
  let deLa = 0;
  for (const gasit of text.matchAll(LINK)) {
    const link = faraCoada(gasit[0]);
    if (!URL.canParse(link)) continue;
    if (gasit.index > deLa) bucati.push(text.slice(deLa, gasit.index));
    bucati.push(
      <a
        key={gasit.index}
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="link-text [overflow-wrap:anywhere]"
      >
        {link}
      </a>,
    );
    deLa = gasit.index + link.length;
  }
  if (deLa < text.length) bucati.push(text.slice(deLa));
  return bucati;
}

/** Rândurile, strânse în bucăți de text și liste („- așa" sau „• așa"). */
function bucatile(text: string): { lista: boolean; randuri: string[] }[] {
  const toate: { lista: boolean; randuri: string[] }[] = [];
  for (const rand of text.replace(/\r\n?/g, "\n").trim().split("\n")) {
    const lista = PUNCT.test(rand);
    const ultima = toate.at(-1);
    if (ultima?.lista === lista) ultima.randuri.push(rand);
    else toate.push({ lista, randuri: [rand] });
  }
  return toate;
}

/**
 * Textul scris de coordonator, cu linkuri apăsabile și liste. Rămâne text: nu
 * trece prin HTML, deci ce scrie cineva acolo nu poate deveni altceva.
 */
export function TextFormular({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-2 [overflow-wrap:anywhere] ${className}`}>
      {bucatile(text).map((b, nr) => {
        if (b.lista) {
          return (
            <ul key={nr} className="flex list-disc flex-col gap-1 pl-5">
              {b.randuri.map((r, i) => (
                <li key={i}>{cuLinkuri(r.replace(PUNCT, ""))}</li>
              ))}
            </ul>
          );
        }
        // Rândurile goale de lângă o listă le ține deja distanța dintre bucăți.
        const curat = b.randuri.join("\n").replace(/^\s*\n|\n\s*$/g, "");
        return curat.trim() ? (
          <p key={nr} className="whitespace-pre-line">
            {cuLinkuri(curat)}
          </p>
        ) : null;
      })}
    </div>
  );
}

/** Steluța roșie de lângă ce trebuie neapărat completat. */
export function Steluta() {
  return (
    <span className="text-red-700">
      <span aria-hidden> *</span>
      <span className="sr-only"> (obligatoriu)</span>
    </span>
  );
}
