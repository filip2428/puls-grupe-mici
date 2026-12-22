"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { Icoana } from "@/componente/Icoane";

/**
 * „Prezența e făcută": ecranul de la sfârșitul oricărei foi de prezență.
 *
 * Acoperă tot ecranul dinadins. Apare doar după ce serverul a confirmat că
 * are tot, deci e răspunsul la singura întrebare a liderului în clipa aia:
 * s-a salvat sau nu? De aici, un singur drum firesc - înapoi de unde a venit.
 */
export function PrezentaFacuta({
  titlu,
  detaliu,
  cifre,
  nota,
  iesire,
  onModifica,
}: {
  titlu: string;
  /** A cui și din ce zi. */
  detaliu: string;
  cifre: { valoare: number; eticheta: string }[];
  /** Un rând sub cifre, ex. câți musafiri. */
  nota?: string;
  /** Butonul care te scoate de pe foaie. */
  iesire: ReactNode;
  onModifica: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onModifica}
      aria-labelledby="prezenta-facuta"
      className="facuta"
    >
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center px-5 py-10">
        <span className="facuta-bifa">
          <Icoana nume="bifa" marime={72} grosime={2.4} />
        </span>
        <h2
          id="prezenta-facuta"
          className="titlu-pagina mt-6 font-titlu text-[2.375rem] leading-[1.12]"
        >
          {titlu}
        </h2>
        <p className="mt-2 font-semibold">{detaliu}</p>

        <dl className="mt-7 flex gap-7">
          {cifre.map((c) => (
            <div key={c.eticheta} className="flex flex-col-reverse">
              <dt className="text-sm">{c.eticheta}</dt>
              <dd className="cifra text-[2.5rem]">{c.valoare}</dd>
            </div>
          ))}
        </dl>
        {nota && <p className="mt-3 text-sm">{nota}</p>}

        <div className="mt-9 flex flex-col gap-2">
          {iesire}
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="min-h-11 text-sm font-semibold underline underline-offset-4"
          >
            Mai schimb ceva
          </button>
        </div>
      </div>
    </dialog>
  );
}
