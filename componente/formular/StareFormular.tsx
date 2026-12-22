"use client";

import { useState, useTransition } from "react";

import { schimbaStarea } from "@/app/(aplicatie)/admin/formulare/actions";
import { Icoana } from "@/componente/Icoane";

/** Insigna cu starea unui formular, aceeași în listă și pe pagina lui. */
export function InsignaStare({ stare, inchis }: { stare: string; inchis: boolean }) {
  const [text, culoare] =
    stare === "ciorna"
      ? ["ciornă", "bg-insigna"]
      : inchis
        ? ["închis", "bg-insigna"]
        : ["deschis", "bg-turcoaz"];
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${culoare}`}>
      {text}
    </span>
  );
}

/** Linkul formularului și butonul care îl deschide sau îl închide. */
export function StareaFormularului({
  formularId,
  titlu,
  adresa,
  ciorna,
  inchis,
  seInchide,
  lipsuri,
}: {
  formularId: number;
  titlu: string;
  adresa: string;
  ciorna: boolean;
  inchis: boolean;
  /** „12 octombrie, ora 19:00", dacă se închide singur. */
  seInchide: string | null;
  lipsuri: string[];
}) {
  const [eroare, setEroare] = useState<string | null>(null);
  const [copiat, setCopiat] = useState(false);
  const [seSchimba, startSchimbare] = useTransition();
  const deschis = !ciorna && !inchis;

  function schimba(stare: "deschis" | "inchis") {
    setEroare(null);
    startSchimbare(async () => {
      try {
        const r = await schimbaStarea(formularId, stare);
        if (r.eroare) setEroare(r.eroare);
      } catch {
        setEroare("N-a mers. Verifică netul și mai încearcă o dată.");
      }
    });
  }

  async function copiaza() {
    setEroare(null);
    try {
      await navigator.clipboard.writeText(adresa);
      setCopiat(true);
      setTimeout(() => setCopiat(false), 2500);
    } catch {
      setEroare("Nu l-am putut copia. Ține apăsat pe link și copiază-l de acolo.");
    }
  }

  return (
    <section className="card flex flex-col gap-3 p-4">
      {deschis ? (
        <>
          <div>
            <h2 className="titlu-sectiune">Linkul formularului</h2>
            <a
              href={adresa}
              target="_blank"
              rel="noopener"
              className="link-text [overflow-wrap:anywhere]"
            >
              {adresa.replace(/^https?:\/\//, "")}
            </a>
            {seInchide && (
              <p className="mt-1 text-sm text-cenusiu">Se închide singur pe {seInchide}.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="buton buton-principal" onClick={copiaza}>
              {copiat && <Icoana nume="bifa" marime={18} grosime={2.6} />}
              {copiat ? "Copiat" : "Copiază linkul"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${titlu}\n${adresa}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="buton buton-secundar"
            >
              Trimite pe WhatsApp
            </a>
            <button
              type="button"
              className="link px-2"
              disabled={seSchimba}
              onClick={() => schimba("inchis")}
            >
              {seSchimba ? "Se închide..." : "Închide formularul"}
            </button>
          </div>
          <span className="sr-only" role="status">
            {copiat ? "Linkul a fost copiat" : ""}
          </span>
        </>
      ) : (
        <>
          <div>
            <h2 className="titlu-sectiune">
              {ciorna ? "Încă nu l-ai deschis" : "Nu mai primește răspunsuri"}
            </h2>
            <p className="text-sm text-cenusiu">
              {ciorna
                ? "Cât e ciornă, linkul nu merge pentru nimeni. Când îl deschizi, primești linkul de trimis."
                : "Cine deschide linkul vede că formularul s-a închis."}
            </p>
          </div>
          {lipsuri.length > 0 ? (
            <div className="rounded-xl bg-turcoaz-pal p-3 text-sm">
              <p className="font-bold">Mai întâi, din „Modifică”:</p>
              <ul className="mt-1 list-disc pl-5">
                {lipsuri.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          ) : (
            <button
              type="button"
              className="buton buton-principal self-start"
              disabled={seSchimba}
              onClick={() => schimba("deschis")}
            >
              {seSchimba ? "Se deschide..." : ciorna ? "Deschide formularul" : "Deschide din nou"}
            </button>
          )}
        </>
      )}
      {eroare && (
        <p role="alert" className="text-sm text-red-700">
          {eroare}
        </p>
      )}
    </section>
  );
}
