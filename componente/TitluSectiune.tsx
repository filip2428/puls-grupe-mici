import type { ReactNode } from "react";

import { Icoana, type NumeIcoana } from "@/componente/Icoane";

const TONURI = {
  registru: "text-(--icoana)",
  rosu: "text-red-700",
  maro: "text-maro",
} as const;

/**
 * Titlul unei secțiuni, cu iconița ei desenată în fața textului. Iconița nu e
 * podoabă: pe o pagină lungă (grupa, fișa pulsistului) o recunoști derulând,
 * înainte să citești titlul. Culoarea și-o ia din registrul paginii:
 * portocalie sub un cap colorat, stinsă pe paginile de lucru.
 */
export function TitluSectiune({
  icoana,
  ton = "registru",
  children,
  dreapta,
  className = "",
}: {
  icoana: NumeIcoana;
  ton?: keyof typeof TONURI;
  children: ReactNode;
  /** Ce stă în dreapta titlului: un link, un număr. */
  dreapta?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Icoana
        nume={icoana}
        marime={22}
        grosime={2.2}
        className={`-ml-0.5 shrink-0 ${TONURI[ton]}`}
      />
      <h2 className="titlu-sectiune min-w-0 flex-1">{children}</h2>
      {dreapta}
    </div>
  );
}
