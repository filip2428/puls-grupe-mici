"use client";

import { idRand } from "@/componente/BaraPrezenta";
import { Icoana, type NumeIcoana } from "@/componente/Icoane";
import type { StarePrezenta } from "@/lib/db/schema";

/**
 * Un rând de prezență: numele și cele trei butoane.
 *
 * Stă separat pentru că îl folosesc două foi diferite - cea de la grupa mică
 * și cea de la slujire. Dacă ar fi fost copiat în amândouă, s-ar fi despărțit
 * la prima schimbare de aspect.
 *
 * Cât timp n-a fost ales nimic, rândul e doar un contur gol; cum alegi, se
 * umple. Derulând repede, golurile sunt cei rămași. Starea nu
 * depinde doar de culoare: butonul ales are iconiță, iar rândul gol are și
 * eticheta „nemarcat".
 */

export const OPTIUNI: {
  valoare: StarePrezenta;
  eticheta: string;
  icoana: NumeIcoana;
  clase: string;
}[] = [
  {
    valoare: "prezent",
    eticheta: "Prezent",
    icoana: "bifa",
    clase: "bg-turcoaz text-maro",
  },
  {
    valoare: "motivat",
    eticheta: "Anunțat",
    icoana: "mesaj",
    clase: "bg-portocaliu text-maro-inchis",
  },
  {
    valoare: "absent",
    eticheta: "Absent",
    icoana: "x",
    clase: "bg-maro text-piersica",
  },
];

export function RandPrezenta({
  id,
  nume,
  detaliu,
  aleasa,
  punctat,
  evidentiat,
  onAlege,
}: {
  id: number;
  nume: string;
  /** Rând mic sub nume, ex. echipa din care vine. */
  detaliu?: string;
  aleasa: StarePrezenta | undefined;
  /** Chenar punctat: cineva care nu e membru deplin (musafir, om din echipă). */
  punctat?: boolean;
  /** Rândul la care tocmai te-a dus „Mai ai N de marcat". */
  evidentiat?: boolean;
  onAlege: (valoare: StarePrezenta) => void;
}) {
  const nemarcat = aleasa === undefined;
  return (
    <li
      id={idRand(id)}
      className={`card p-3 ${evidentiat ? "outline-2 outline-portocaliu" : ""} ${nemarcat ? "border-linie-tare" : "bg-insigna"} ${
        punctat ? "border-dashed border-portocaliu" : ""
      }`}
    >
      <div className="mb-2 flex min-h-6 items-center justify-between gap-2 pl-0.5">
        <span className="min-w-0">
          <span className="block truncate text-[1.0625rem] font-bold">{nume}</span>
          {detaliu && (
            <span className="block truncate text-xs text-cenusiu">
              {detaliu}
            </span>
          )}
        </span>
        {nemarcat && !punctat && (
          <span className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
            nemarcat
          </span>
        )}
      </div>
      <div
        role="group"
        aria-label={`Prezența pentru ${nume}`}
        className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${
          nemarcat ? "bg-insigna" : "bg-hartie"
        }`}
      >
        {OPTIUNI.map((o) => {
          const activa = aleasa === o.valoare;
          return (
            <button
              key={o.valoare}
              type="button"
              onClick={() => onAlege(o.valoare)}
              aria-pressed={activa}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-bold transition-colors duration-100 ${
                activa ? o.clase : "text-cenusiu active:bg-linie"
              }`}
            >
              <Icoana nume={o.icoana} marime={18} grosime={activa ? 2.8 : 2.2} />
              {o.eticheta}
            </button>
          );
        })}
      </div>
    </li>
  );
}
