import type { ReactNode } from "react";
import Image from "next/image";

import sezand from "@/componente/brand/sezand.webp";

export type TonCap = "turcoaz" | "piersica";
export type DesenCap = "sezand" | "colt" | "stropi" | "linii";

/**
 * Zona de culoare din capul paginilor aflate în bara de jos.
 *
 * Fiecare pagină are culoarea și desenul ei, mereu aceleași: după câteva zile
 * știi unde ești înainte să citești titlul. Paginile de sub ele (o grupă, o
 * fișă, prezența) rămân pe alb - acolo se lucrează.
 *
 * Desenele vin din ghidul de brand: personajele ca stickere supradimensionate
 * și formele „rotunjite, fluide, linii curbe, bule". Sunt podoabă, deci
 * cititorul de ecran le sare.
 */
export function CapPagina({
  ton,
  desen,
  children,
}: {
  ton: TonCap;
  desen: DesenCap;
  children: ReactNode;
}) {
  return (
    <div className={`cap cap-${ton}`}>
      <div aria-hidden className="cap-fond">
        <svg className="cap-val" viewBox="0 0 1000 40" preserveAspectRatio="none">
          <path d="M0 0H1000V20C930 35 850 33 740 22C600 8 480 9 340 26C215 41 95 39 0 15Z" />
        </svg>
        {(desen === "colt" || desen === "stropi" || desen === "linii") && (
          <Forma desen={desen} />
        )}
      </div>
      {desen === "sezand" && (
        <Image src={sezand} alt="" unoptimized preload className="cap-sezand" />
      )}
      <div className="cap-text">{children}</div>
    </div>
  );
}

/** Formele fluide din ghid, lipite de colțul din dreapta sus. */
function Forma({ desen }: { desen: "colt" | "stropi" | "linii" }) {
  return (
    <svg className="cap-forma" viewBox="0 0 220 200" preserveAspectRatio="xMaxYMin meet">
      {desen === "colt" && (
        <>
          <path
            className="fill-turcoaz"
            d="M62 0C54 24 74 36 84 54C98 80 78 100 96 122C112 141 146 134 164 152C180 168 186 190 220 196V0Z"
          />
          <path
            className="fill-none stroke-maro"
            strokeWidth="3.500"
            strokeLinecap="round"
            d="M104 0C108 20 98 34 108 48C122 68 158 58 178 74C198 91 192 118 220 132"
          />
        </>
      )}
      {desen === "stropi" && (
        <>
          <path
            className="fill-portocaliu"
            d="M118 66C130 54 146 62 156 76C167 92 176 98 190 92C205 85 222 92 222 112C222 132 204 139 188 135C173 131 160 141 153 156C146 171 126 166 129 149C131 136 143 129 141 118C139 107 128 122 117 116C100 107 106 78 118 66Z"
          />
          <path className="fill-portocaliu" d="M98 60C104 57 109 61 107 67C105 73 96 72 94 67C93 64 95 61 98 60Z" />
          <path className="fill-portocaliu" d="M104 82C107 80 110 83 109 86C107 90 102 88 102 85Z" />
          <path className="fill-maro" d="M66 132C74 124 84 130 84 140C84 151 74 155 66 151C58 147 59 139 66 132Z" />
          <path className="fill-maro" d="M96 158C101 153 109 156 108 163C107 170 97 171 94 166C92 163 93 161 96 158Z" />
          <path className="fill-maro" d="M52 164C56 160 63 163 61 168C59 173 51 172 50 168Z" />
        </>
      )}
      {desen === "linii" && (
        <>
          <path
            className="fill-portocaliu"
            d="M166 0C168 26 160 46 172 66C184 85 206 84 220 98V52C208 44 200 34 200 0Z"
          />
          <path
            className="fill-none stroke-portocaliu"
            strokeWidth="7"
            strokeLinecap="round"
            d="M112 0C122 26 106 50 118 78C130 104 178 88 220 112"
          />
        </>
      )}
    </svg>
  );
}

/** Capul paginilor din bara de jos, după adresă. Îl folosesc și scheletele. */
export const CAPURI: Record<string, { ton: TonCap; desen: DesenCap }> = {
  "/grupe": { ton: "turcoaz", desen: "sezand" },
  "/calendar": { ton: "piersica", desen: "colt" },
  "/slujiri": { ton: "turcoaz", desen: "stropi" },
  "/admin": { ton: "piersica", desen: "linii" },
};
