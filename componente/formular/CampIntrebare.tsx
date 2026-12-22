"use client";

import { useState } from "react";

import { CampData } from "@/componente/CampData";
import {
  LIMITE,
  type CampFisa,
  type Intrebare,
  type Valoare,
} from "@/lib/formulare/tipuri";

/** Rândul apăsabil al unei variante: tot rândul, nu doar cerculețul. */
const RAND =
  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-linie-tare bg-hartie px-3.5 py-2 has-checked:border-portocaliu has-checked:bg-piersica has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-maro";

/** Varianta plină: se vede că a existat, dar nu se mai poate alege. */
const RAND_PLIN =
  "flex min-h-12 items-center gap-3 rounded-xl border border-dashed border-linie-tare px-3.5 py-2 text-cenusiu";

/** „au mai rămas 3" sau „s-a completat"; gol la variantele fără limită. */
function cateMaiSunt(ramase: number | undefined): string {
  if (ramase === undefined) return "";
  if (ramase === 0) return "s-a completat";
  return ramase === 1 ? "a mai rămas 1" : `au mai rămas ${ramase}`;
}

/** Ce poate completa singur telefonul: doar datele părintelui care îl ține în mână. */
const DE_LA_TELEFON: Partial<Record<CampFisa, string>> = {
  p1Nume: "family-name",
  p1Prenume: "given-name",
  p1Telefon: "tel",
  p1Email: "email",
};

/** Câmpul potrivit pentru o întrebare obișnuită. */
export function CampIntrebare({
  intrebare: i,
  valoare,
  onSchimba,
  idTitlu,
  idEroare,
  ramase,
}: {
  intrebare: Intrebare;
  valoare: Valoare | undefined;
  onSchimba: (v: Valoare) => void;
  idTitlu: string;
  idEroare?: string;
  /** Câte locuri mai sunt la variantele cu limită. */
  ramase?: Record<string, number>;
}) {
  const comune = {
    "aria-labelledby": idTitlu,
    "aria-describedby": idEroare,
    "aria-invalid": idEroare ? true : undefined,
    "aria-required": i.obligatorie || undefined,
  };
  // Un grup nu poate fi „obligatoriu" sau „greșit" pentru cititorul de ecran.
  const grup = { "aria-labelledby": idTitlu, "aria-describedby": idEroare };
  // Un cerculeț apăsat din greșeală nu se mai poate debifa singur.
  const sterge = !i.obligatorie && valoare !== undefined && valoare !== null && (
    <button
      type="button"
      className="link self-end"
      onClick={() => onSchimba(null)}
    >
      Șterge alegerea
    </button>
  );
  const text = typeof valoare === "string" ? valoare : "";
  const completare = i.camp && (DE_LA_TELEFON[i.camp] ?? "off");
  const email = i.camp?.endsWith("Email");

  switch (i.tip) {
    case "text":
      return (
        <input
          {...comune}
          className="camp"
          type={email ? "email" : "text"}
          inputMode={email ? "email" : undefined}
          autoCapitalize={email ? "none" : i.camp ? "words" : undefined}
          autoComplete={completare}
          value={text}
          maxLength={LIMITE.textScurt}
          onChange={(e) => onSchimba(e.target.value)}
        />
      );
    case "text_lung":
      return (
        <textarea
          {...comune}
          className="camp"
          rows={4}
          value={text}
          maxLength={LIMITE.textLung}
          onChange={(e) => onSchimba(e.target.value)}
        />
      );
    case "telefon":
      return (
        <input
          {...comune}
          className="camp"
          type="tel"
          inputMode="tel"
          autoComplete={completare ?? "tel"}
          placeholder="0722 123 456"
          value={text}
          maxLength={20}
          onChange={(e) => onSchimba(e.target.value)}
        />
      );
    case "numar":
      return (
        <input
          {...comune}
          className="camp max-w-40"
          inputMode="numeric"
          value={typeof valoare === "number" ? String(valoare) : ""}
          maxLength={6}
          onChange={(e) => {
            const cifre = e.target.value.replace(/\D/g, "");
            onSchimba(cifre ? Number(cifre) : null);
          }}
        />
      );
    case "data":
      return (
        <div role="group" {...grup}>
          <CampData name={i.id} defaultValue={text} onSchimba={onSchimba} />
        </div>
      );
    case "lista":
    case "grupa":
      return (
        <select
          {...comune}
          className="camp"
          value={text}
          onChange={(e) => onSchimba(e.target.value || null)}
        >
          <option value="">Alege</option>
          {i.variante.map((v) => {
            const cate = cateMaiSunt(ramase?.[v]);
            return (
              <option key={v} value={v} disabled={ramase?.[v] === 0}>
                {cate ? `${v} (${cate})` : v}
              </option>
            );
          })}
        </select>
      );
    case "da_nu":
      return (
        <div className="flex flex-col">
          <div role="radiogroup" {...comune} className="grid grid-cols-2 gap-2">
            {(["da", "nu"] as const).map((v) => (
              <label key={v} className={RAND}>
                <input
                  type="radio"
                  className="h-5 w-5 shrink-0 outline-none"
                  name={i.id}
                  checked={valoare === v}
                  onChange={() => onSchimba(v)}
                />
                {v === "da" ? "Da" : "Nu"}
              </label>
            ))}
          </div>
          {sterge}
        </div>
      );
    case "nota":
      return (
        <div className="flex flex-col">
          <div role="radiogroup" {...comune} className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={`${RAND} justify-center px-0 text-lg font-bold`}>
                <input
                  type="radio"
                  className="sr-only"
                  name={i.id}
                  checked={valoare === n}
                  onChange={() => onSchimba(n)}
                />
                {n}
              </label>
            ))}
          </div>
          {(i.capatMic || i.capatMare) && (
            <div className="mt-1.5 flex justify-between gap-4 text-sm text-cenusiu">
              <span>{i.capatMic}</span>
              <span className="text-right">{i.capatMare}</span>
            </div>
          )}
          {sterge}
        </div>
      );
    case "una":
    case "mai_multe":
      return (
        <Variante
          i={i}
          valoare={valoare}
          onSchimba={onSchimba}
          comune={i.tip === "una" ? comune : grup}
          ramase={ramase}
        />
      );
    default:
      return null;
  }
}

function Variante({
  i,
  valoare,
  onSchimba,
  comune,
  ramase,
}: {
  i: Intrebare;
  valoare: Valoare | undefined;
  onSchimba: (v: Valoare) => void;
  comune: Record<string, unknown>;
  ramase?: Record<string, number>;
}) {
  const multe = i.tip === "mai_multe";
  const alese = Array.isArray(valoare)
    ? valoare
    : typeof valoare === "string" && valoare
      ? [valoare]
      : [];
  const scris = alese.find((v) => !i.variante.includes(v)) ?? "";
  // „Altceva" poate fi bifat înainte să se scrie ceva în el.
  const [altaDeschisa, setAltaDeschisa] = useState(scris !== "");

  function pune(bifate: string[], alta: string) {
    if (multe) onSchimba(alta ? [...bifate, alta] : bifate);
    else onSchimba(alta || bifate[0] || null);
  }
  const bifate = alese.filter((v) => i.variante.includes(v));

  return (
    <div role={multe ? "group" : "radiogroup"} {...comune} className="flex flex-col gap-2">
      {i.variante.map((v) => (
        <label key={v} className={ramase?.[v] === 0 ? RAND_PLIN : RAND}>
          <input
            type={multe ? "checkbox" : "radio"}
            className="h-5 w-5 shrink-0 outline-none"
            name={i.id}
            disabled={ramase?.[v] === 0}
            checked={bifate.includes(v)}
            onChange={(e) => {
              if (multe) {
                pune(e.target.checked ? [...bifate, v] : bifate.filter((x) => x !== v), scris);
              } else {
                setAltaDeschisa(false);
                pune([v], "");
              }
            }}
          />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{v}</span>
          {ramase?.[v] !== undefined && (
            <span className="shrink-0 text-sm text-cenusiu">{cateMaiSunt(ramase[v])}</span>
          )}
        </label>
      ))}
      {i.cuAlta && (
        <div className="flex flex-col gap-2">
          <label className={RAND}>
            <input
              type={multe ? "checkbox" : "radio"}
              className="h-5 w-5 shrink-0 outline-none"
              name={i.id}
              checked={altaDeschisa}
              onChange={(e) => {
                setAltaDeschisa(e.target.checked);
                pune(multe ? bifate : [], "");
              }}
            />
            Altceva
          </label>
          {altaDeschisa && (
            <input
              className="camp"
              aria-label="Altceva: scrie aici"
              placeholder="Scrie aici"
              value={scris}
              maxLength={LIMITE.textScurt}
              onChange={(e) => pune(multe ? bifate : [], e.target.value)}
            />
          )}
        </div>
      )}
      {!multe && !i.obligatorie && (alese.length > 0 || altaDeschisa) && (
        <button
          type="button"
          className="link self-end"
          onClick={() => {
            setAltaDeschisa(false);
            onSchimba(null);
          }}
        >
          Șterge alegerea
        </button>
      )}
    </div>
  );
}
