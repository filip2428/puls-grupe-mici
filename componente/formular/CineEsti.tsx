"use client";

import { useEffect, useRef, useState } from "react";

import { aRaspunsDeja, oameniiGrupei } from "@/app/f/[cod]/actions";
import { Steluta } from "@/componente/formular/TextFormular";
import { Icoana, initiale } from "@/componente/Icoane";
import { FARA_GRUP_MIC, LIMITE } from "@/lib/formulare/tipuri";
import { areNumeIntreg, telefonCurat } from "@/lib/formulare/verificare";
import type { GrupaPublica, PersoanaPublica } from "@/lib/interogari/formulare";
import { CLASE, etichetaClasa } from "@/lib/util/etichete";

/** Un om ales, cu ce ne trebuie ca să-l arătăm pe ecran. */
export type OmAles =
  | { fel: "pulsist"; membruId: number; nume: string; grupa: string }
  | { fel: "nou"; nume: string; clasa: number | null; telefon: string };

/** Valorile din liste care nu sunt un id de grupă sau de om. */
const FARA_GRUPA = "fara";
const NU_E_PE_LISTA = "lipsa";

/**
 * Rândul la care se alege acum: cele două liste, cu ce e ales în ele. E mereu
 * ultimul; oamenii dinaintea lui sunt deja aleși.
 */
type Rand = {
  loc: number;
  grupa: string;
  numele: string;
  /** null = lista încă n-a venit. */
  oameni: PersoanaPublica[] | null;
};

const randGol = (loc: number): Rand => ({ loc, grupa: "", numele: "", oameni: null });

/**
 * „Cine ești": întâi grupa mică, apoi numele din lista ei, ca în Google Forms.
 *
 * Listele rămân pe ecran și după alegere, ca o apăsare greșită să se poată
 * îndrepta pe loc. Asta contează și la tastatură, unde săgețile schimbă
 * alegerea la fiecare apăsare.
 *
 * Cine nu e pe nicio listă își scrie numele. Nu-i spunem „nu exiști": poate e
 * prima dată aici, sau poate liderul nu l-a trecut încă.
 */
export function CineEsti({
  cod,
  idTitlu,
  grupe,
  maiMulti,
  obligatorie,
  telefonMusafir,
  alesi,
  onSchimba,
  raspunsId,
  idEroare,
}: {
  cod: string;
  idTitlu: string;
  grupe: GrupaPublica[];
  maiMulti: boolean;
  obligatorie: boolean;
  /** Cine nu e pe listă trebuie să lase telefonul unui părinte. */
  telefonMusafir: boolean;
  alesi: OmAles[];
  onSchimba: (alesi: OmAles[]) => void;
  raspunsId: number | null;
  idEroare?: string;
}) {
  const [randDeschis, setRand] = useState<Rand | null>(null);
  const [blocat, setBlocat] = useState<string | null>(null);
  /** Lista de nume n-a venit: se poate cere din nou. */
  const [faraLista, setFaraLista] = useState(false);
  const [seVerifica, setSeVerifica] = useState(false);
  /** Doar răspunsul la ultima cerere contează; celelalte au rămas în urmă. */
  const cerere = useRef(0);
  useEffect(
    () => () => {
      cerere.current++;
    },
    [],
  );

  const rand = randDeschis ?? (alesi.length === 0 ? randGol(0) : null);
  const inchisi = rand ? alesi.slice(0, rand.loc) : alesi;
  const omul = rand ? alesi.at(rand.loc) : undefined;
  const dejaAlesi = new Set(
    inchisi.flatMap((a) => (a.fel === "pulsist" ? [a.membruId] : [])),
  );
  const incaUnul = maiMulti && alesi.length < LIMITE.pulsisti && (!rand || !!omul);

  function schimba(lista: OmAles[], randNou: Rand | null): number {
    setBlocat(null);
    setFaraLista(false);
    setSeVerifica(false);
    setRand(randNou);
    onSchimba(lista);
    return ++cerere.current;
  }

  /** Cine își scrie numele. Ce a scris rămâne când din „Nu sunt pe listă" trece
      la „fără grup mic". */
  const omNou = (): OmAles =>
    omul?.fel === "nou" ? omul : { fel: "nou", nume: "", clasa: null, telefon: "" };

  async function alegeGrupa(loc: number, grupa: string) {
    const nou = { ...randGol(loc), grupa };
    if (grupa === FARA_GRUPA) {
      schimba([...inchisi, omNou()], nou);
      return;
    }
    const nr = schimba(inchisi, nou);
    if (!grupa) return;
    try {
      const oameni = await oameniiGrupei(cod, Number(grupa));
      if (nr === cerere.current) setRand({ ...nou, oameni });
    } catch {
      if (nr === cerere.current) setFaraLista(true);
    }
  }

  async function alegeNumele(deUnde: Rand, numele: string) {
    const nou = { ...deUnde, numele };
    if (numele === NU_E_PE_LISTA) {
      schimba([...inchisi, omNou()], nou);
      return;
    }
    const p = deUnde.oameni?.find((o) => String(o.id) === numele);
    if (!p) {
      schimba(inchisi, nou);
      return;
    }
    const grupa = grupe.find((g) => String(g.id) === deUnde.grupa)?.nume ?? "";
    const nr = schimba(
      [...inchisi, { fel: "pulsist", membruId: p.id, nume: p.nume, grupa }],
      nou,
    );
    setSeVerifica(true);
    try {
      const candva = await aRaspunsDeja(cod, p.id, raspunsId);
      if (nr !== cerere.current) return;
      if (candva) {
        onSchimba(inchisi);
        setBlocat(
          `${p.nume} a trimis deja răspunsul, pe ${candva}. Se poate modifica de pe telefonul de pe care a fost trimis; altfel, scrie-i liderului.`,
        );
      }
    } catch {
      // Fără verificarea de aici, serverul oricum oprește al doilea răspuns.
    }
    if (nr === cerere.current) setSeVerifica(false);
  }

  function scoate(nr: number) {
    const ramasi = alesi.filter((_, j) => j !== nr);
    // Listele apar la loc când nu mai e nimeni ales; altfel rămân unde erau.
    if (rand && nr < rand.loc) schimba(ramasi, { ...rand, loc: rand.loc - 1 });
    else schimba(ramasi, ramasi.length === 0 ? randGol(0) : null);
  }

  const lipseste = idEroare !== undefined && !omul;
  const camp = {
    "aria-describedby": lipseste ? idEroare : undefined,
    "aria-invalid": lipseste || undefined,
    "aria-required": obligatorie || undefined,
  };

  return (
    <div role="group" aria-labelledby={idTitlu} className="flex flex-col gap-3">
      {inchisi.length > 0 && (
        <ul className="flex flex-col gap-2">
          {inchisi.map((om, i) => (
            <li key={om.fel === "pulsist" ? `m${om.membruId}` : `n${i}`}>
              {om.fel === "pulsist" ? (
                <div className="flex items-center gap-3 rounded-xl bg-turcoaz-pal py-2 pr-1 pl-3">
                  <span className="avatar bg-hartie" aria-hidden>
                    {initiale(om.nume.replace(/ \(.*\)$/, ""))}
                  </span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block font-bold">{om.nume}</span>
                    {om.grupa && <span className="block text-sm">{om.grupa}</span>}
                  </span>
                  <button type="button" className="link px-3" onClick={() => scoate(i)}>
                    {maiMulti ? "Scoate" : "Schimbă"}
                    <span className="sr-only"> pe {om.nume}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-turcoaz-pal p-3">
                  <OmNou
                    om={om}
                    telefonMusafir={telefonMusafir}
                    idEroare={idEroare}
                    onSchimba={(nou) => onSchimba(alesi.map((a, j) => (j === i ? nou : a)))}
                  />
                  <button type="button" className="link mt-1" onClick={() => scoate(i)}>
                    {alesi.length > 1 ? "Scoate" : "Alege din listă"}
                    {om.nume && <span className="sr-only"> în loc de {om.nume}</span>}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {rand && (
        <div key={`rand-${rand.loc}`} className="flex flex-col gap-3">
          <label>
            <span className="eticheta">Grupa mică</span>
            <select
              {...camp}
              className="camp"
              // Doar când listele apar în locul butonului apăsat.
              autoFocus={randDeschis !== null}
              value={rand.grupa}
              onChange={(e) => alegeGrupa(rand.loc, e.target.value)}
            >
              <option value="">Alege grupa</option>
              {grupe.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nume}
                </option>
              ))}
              <option value={FARA_GRUPA}>{FARA_GRUP_MIC}</option>
            </select>
          </label>

          {rand.grupa && rand.grupa !== FARA_GRUPA && !faraLista && (
            <label>
              <span className="eticheta">Numele</span>
              <select
                {...camp}
                className="camp"
                disabled={rand.oameni === null}
                value={rand.numele}
                onChange={(e) => alegeNumele(rand, e.target.value)}
              >
                <option value="">
                  {rand.oameni === null ? "Caut lista..." : "Alege numele"}
                </option>
                {rand.oameni?.map((p) => (
                  <option key={p.id} value={p.id} disabled={dejaAlesi.has(p.id)}>
                    {dejaAlesi.has(p.id) ? `${p.nume} (ales deja)` : p.nume}
                  </option>
                ))}
                {rand.oameni !== null && (
                  <option value={NU_E_PE_LISTA}>Nu sunt pe listă</option>
                )}
              </select>
            </label>
          )}

          {omul?.fel === "nou" && (
            <div className="rounded-xl bg-turcoaz-pal p-3">
              <OmNou
                om={omul}
                telefonMusafir={telefonMusafir}
                idEroare={idEroare}
                onSchimba={(nou) => onSchimba([...inchisi, nou])}
              />
            </div>
          )}
        </div>
      )}

      {faraLista && rand && (
        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <p>Lista n-a venit. Verifică netul.</p>
          <button
            type="button"
            className="link"
            onClick={() => alegeGrupa(rand.loc, rand.grupa)}
          >
            Încearcă din nou
          </button>
        </div>
      )}
      {blocat && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {blocat}
        </p>
      )}

      {(incaUnul || (rand && inchisi.length > 0)) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {incaUnul && (
            <button
              type="button"
              className="buton buton-secundar"
              disabled={seVerifica}
              onClick={() => schimba(alesi, randGol(alesi.length))}
            >
              <Icoana nume="plus" marime={18} />
              Încă un pulsist
            </button>
          )}
          {rand && inchisi.length > 0 && (
            <button type="button" className="link" onClick={() => schimba(inchisi, null)}>
              {omul ? "Scoate" : "Renunță"}
              {omul?.nume && <span className="sr-only"> pe {omul.nume}</span>}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Cine nu e pe listă: își scrie numele, clasa și telefonul unui părinte. */
function OmNou({
  om,
  telefonMusafir,
  idEroare,
  onSchimba,
}: {
  om: Extract<OmAles, { fel: "nou" }>;
  telefonMusafir: boolean;
  idEroare?: string;
  onSchimba: (om: OmAles) => void;
}) {
  // Roșul stă pe câmpul greșit, nu pe toate.
  const greseala = (gresit: boolean) =>
    idEroare && gresit
      ? { "aria-invalid": true, "aria-describedby": idEroare }
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      <label>
        <span className="eticheta">
          Prenume și nume
          <Steluta />
        </span>
        <input
          {...greseala(!areNumeIntreg(om.nume))}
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
        <span className="eticheta">
          Telefonul unui părinte
          {telefonMusafir && <Steluta />}
        </span>
        <input
          {...greseala(om.telefon.trim() ? !telefonCurat(om.telefon) : telefonMusafir)}
          className="camp"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={om.telefon}
          maxLength={20}
          onChange={(e) => onSchimba({ ...om, telefon: e.target.value })}
        />
      </label>
    </div>
  );
}
