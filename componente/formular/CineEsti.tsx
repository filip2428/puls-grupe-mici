"use client";

import { useState, useTransition } from "react";

import { oameniiGrupei, aRaspunsDeja } from "@/app/f/[cod]/actions";
import { Icoana, initiale } from "@/componente/Icoane";
import { LIMITE } from "@/lib/formulare/tipuri";
import type { GrupaPublica, PersoanaPublica } from "@/lib/interogari/formulare";
import { CLASE, etichetaClasa } from "@/lib/util/etichete";

/** Un om ales, cu ce ne trebuie ca să-l arătăm pe ecran. */
export type OmAles =
  | { fel: "pulsist"; membruId: number; nume: string; grupa: string }
  | { fel: "nou"; nume: string; clasa: number | null; telefon: string };

type Pas =
  | { la: "grupe" }
  | { la: "nume"; grupa: GrupaPublica; oameni: PersoanaPublica[] | null };

/**
 * „Cine ești": întâi grupa mică, apoi numele din lista ei.
 *
 * Cine nu e pe nicio listă își scrie numele. Nu-i spunem „nu exiști": poate e
 * prima dată aici, sau poate liderul nu l-a trecut încă.
 */
export function CineEsti({
  cod,
  grupe,
  maiMulti,
  alesi,
  onSchimba,
  raspunsId,
  idEroare,
}: {
  cod: string;
  grupe: GrupaPublica[];
  maiMulti: boolean;
  alesi: OmAles[];
  onSchimba: (alesi: OmAles[]) => void;
  raspunsId: number | null;
  idEroare?: string;
}) {
  const [adauga, setAdauga] = useState(false);
  const [pas, setPas] = useState<Pas>({ la: "grupe" });
  const [blocat, setBlocat] = useState<string | null>(null);
  const [seCauta, startCautare] = useTransition();

  const alege = alesi.length === 0 || adauga;
  const poateMaiMulti = maiMulti && alesi.length < LIMITE.pulsisti;

  function adaugaOmul(om: OmAles) {
    onSchimba([...alesi, om]);
    setAdauga(false);
    setPas({ la: "grupe" });
    setBlocat(null);
  }

  function deschideGrupa(grupa: GrupaPublica) {
    setBlocat(null);
    setPas({ la: "nume", grupa, oameni: null });
    startCautare(async () => {
      try {
        const oameni = await oameniiGrupei(cod, grupa.id);
        setPas({ la: "nume", grupa, oameni });
      } catch {
        setPas({ la: "grupe" });
        setBlocat("Lista n-a venit. Verifică netul și mai încearcă o dată.");
      }
    });
  }

  function alegeNumele(p: PersoanaPublica, grupa: GrupaPublica) {
    setBlocat(null);
    if (alesi.some((a) => a.fel === "pulsist" && a.membruId === p.id)) {
      setBlocat(`${p.nume} e deja pe listă.`);
      return;
    }
    startCautare(async () => {
      try {
        const candva = await aRaspunsDeja(cod, p.id, raspunsId);
        if (candva) {
          setBlocat(
            `${p.nume} a trimis deja răspunsul, pe ${candva}. Se poate modifica de pe telefonul de pe care a fost trimis; altfel, scrie-i liderului.`,
          );
          return;
        }
      } catch {
        // Fără verificarea de aici, serverul oricum oprește al doilea răspuns.
      }
      adaugaOmul({ fel: "pulsist", membruId: p.id, nume: p.nume, grupa: grupa.nume });
    });
  }

  return (
    <div className="flex flex-col gap-3" aria-describedby={idEroare}>
      {alesi.length > 0 && (
        <ul className="flex flex-col gap-2">
          {alesi.map((om, i) => (
            <li key={om.fel === "pulsist" ? `m${om.membruId}` : `n${i}`}>
              {om.fel === "pulsist" ? (
                <div className="flex items-center gap-3 rounded-xl bg-turcoaz-pal py-2 pr-1 pl-3">
                  <span className="avatar bg-hartie" aria-hidden>
                    {initiale(om.nume)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{om.nume}</span>
                    {om.grupa && <span className="block text-sm">{om.grupa}</span>}
                  </span>
                  <button
                    type="button"
                    className="link px-3"
                    onClick={() => onSchimba(alesi.filter((_, j) => j !== i))}
                  >
                    {maiMulti ? "Scoate" : "Schimbă"}
                    <span className="sr-only"> pe {om.nume}</span>
                  </button>
                </div>
              ) : (
                <OmNou
                  om={om}
                  onSchimba={(nou) => onSchimba(alesi.map((a, j) => (j === i ? nou : a)))}
                  onScoate={() => onSchimba(alesi.filter((_, j) => j !== i))}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {alege && pas.la === "grupe" && (
        <div>
          <p className="mb-2 text-sm font-bold">Din ce grupă mică ești?</p>
          <ul className="flex flex-col gap-2">
            {grupe.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  className="buton buton-secundar w-full justify-between text-left"
                  onClick={() => deschideGrupa(g)}
                >
                  <span className="min-w-0">{g.nume}</span>
                  <Icoana nume="inainte" marime={18} className="shrink-0 text-cenusiu" />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="link"
                onClick={() =>
                  adaugaOmul({ fel: "nou", nume: "", clasa: null, telefon: "" })
                }
              >
                Sunt musafir sau nu am grupă mică
              </button>
            </li>
          </ul>
        </div>
      )}

      {alege && pas.la === "nume" && (
        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <p className="text-sm font-bold">{pas.grupa.nume}: cine ești?</p>
            <button
              type="button"
              className="link shrink-0"
              onClick={() => {
                setBlocat(null);
                setPas({ la: "grupe" });
              }}
            >
              Altă grupă
            </button>
          </div>
          {pas.oameni === null ? (
            <p className="py-3 text-sm text-cenusiu" role="status">
              Caut lista...
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-2">
              {pas.oameni.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={seCauta}
                    className="buton buton-secundar h-full w-full justify-start px-3 text-left"
                    onClick={() => alegeNumele(p, pas.grupa)}
                  >
                    {p.nume}
                  </button>
                </li>
              ))}
              <li className="col-span-2">
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    adaugaOmul({ fel: "nou", nume: "", clasa: null, telefon: "" })
                  }
                >
                  Nu mă găsesc pe listă
                </button>
              </li>
            </ul>
          )}
        </div>
      )}

      {blocat && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {blocat}
        </p>
      )}

      {!alege && poateMaiMulti && (
        <button
          type="button"
          className="buton buton-secundar self-start"
          onClick={() => setAdauga(true)}
        >
          <Icoana nume="plus" marime={18} />
          Încă un pulsist
        </button>
      )}
      {alesi.length > 0 && adauga && (
        <button
          type="button"
          className="link self-start"
          onClick={() => {
            setAdauga(false);
            setPas({ la: "grupe" });
            setBlocat(null);
          }}
        >
          Renunță
        </button>
      )}
    </div>
  );
}

function OmNou({
  om,
  onSchimba,
  onScoate,
}: {
  om: Extract<OmAles, { fel: "nou" }>;
  onSchimba: (om: OmAles) => void;
  onScoate: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-turcoaz-pal p-3">
      <label>
        <span className="eticheta">Prenume și nume</span>
        <input
          className="camp"
          value={om.nume}
          maxLength={LIMITE.numePersoana}
          autoComplete="off"
          autoCapitalize="words"
          onChange={(e) => onSchimba({ ...om, nume: e.target.value })}
        />
      </label>
      <label>
        <span className="eticheta">Clasa</span>
        <select
          className="camp"
          value={om.clasa ?? ""}
          onChange={(e) =>
            onSchimba({ ...om, clasa: e.target.value ? Number(e.target.value) : null })
          }
        >
          <option value="">Alege</option>
          {CLASE.map((c) => (
            <option key={c} value={c}>
              {etichetaClasa(c)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="eticheta">Telefonul unui părinte (opțional)</span>
        <input
          className="camp"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={om.telefon}
          maxLength={20}
          onChange={(e) => onSchimba({ ...om, telefon: e.target.value })}
        />
      </label>
      <button type="button" className="link self-start" onClick={onScoate}>
        Alege din listă
      </button>
    </div>
  );
}
