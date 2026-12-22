"use client";

import { useState, useTransition } from "react";

import {
  copiazaFormularul,
  creeazaFormular,
  leagaDeIntalnire,
} from "@/app/(aplicatie)/admin/formulare/actions";
import { Icoana } from "@/componente/Icoane";
import { MODELE, type Model } from "@/lib/formulare/modele";

/** Modelele de la care pornești un formular nou. */
export function FormularNou({ evenimentId }: { evenimentId: number | null }) {
  const [ales, setAles] = useState<Model | null>(null);
  const [seFace, startFacere] = useTransition();
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {MODELE.map((m) => (
        <li key={m.cheie}>
          <button
            type="button"
            disabled={seFace}
            className={`flex h-full min-h-16 w-full items-center gap-3 rounded-xl border border-linie-tare px-3.5 py-3 text-left hover:bg-(--atingere) disabled:opacity-50 ${
              m.cheie === "gol" ? "border-dashed" : ""
            }`}
            onClick={() => {
              setAles(m.cheie);
              startFacere(() => creeazaFormular(m.cheie, evenimentId));
            }}
          >
            <Icoana nume="plus" marime={22} className="shrink-0 text-portocaliu" />
            <span className="min-w-0">
              <span className="block font-bold">{m.nume}</span>
              <span className="block text-sm text-cenusiu">
                {seFace && ales === m.cheie ? "Se face..." : m.explicatie}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Formularul e făcut deja: îl legăm de întâlnire, nu facem altul. */
export function LeagaFormular({
  evenimentId,
  formulare,
}: {
  evenimentId: number;
  formulare: { id: number; nume: string }[];
}) {
  const [ales, setAles] = useState("");
  const [eroare, setEroare] = useState<string | null>(null);
  const [seLeaga, startLegare] = useTransition();
  return (
    <div className="mt-4 border-t border-linie pt-4">
      <label>
        <span className="eticheta">Sau leagă unul făcut deja</span>
        <select className="camp" value={ales} onChange={(e) => setAles(e.target.value)}>
          <option value="">Alege formularul</option>
          {formulare.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nume}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="buton buton-secundar buton-mic mt-2"
        disabled={!ales || seLeaga}
        onClick={() => {
          setEroare(null);
          startLegare(async () => {
            const r = await leagaDeIntalnire(Number(ales), evenimentId);
            if (r?.eroare) setEroare(r.eroare);
          });
        }}
      >
        {seLeaga ? "Se leagă..." : "Leagă"}
      </button>
      {eroare && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {eroare}
        </p>
      )}
    </div>
  );
}

export function ButonCopiaza({ formularId }: { formularId: number }) {
  const [seFace, startFacere] = useTransition();
  return (
    <button
      type="button"
      disabled={seFace}
      className="buton buton-secundar buton-mic"
      onClick={() => startFacere(() => copiazaFormularul(formularId))}
    >
      {seFace ? "Se copiază..." : "Fă unul la fel"}
    </button>
  );
}
