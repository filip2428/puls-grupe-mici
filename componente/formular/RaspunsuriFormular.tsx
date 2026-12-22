"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import {
  faMusafir,
  lasaDoarNumele,
  leagaDePulsist,
  stergeRaspunsul,
  type StareFormular,
} from "@/app/(aplicatie)/admin/formulare/actions";
import type { PersoanaInRaspuns } from "@/lib/interogari/formulare";
import { etichetaClasa } from "@/lib/util/etichete";

const FARA_NET = "N-a mers. Verifică netul și mai încearcă o dată.";

export function useActiune() {
  const [eroare, setEroare] = useState<string | null>(null);
  const [lucreaza, start] = useTransition();
  function fa(actiune: () => Promise<StareFormular>) {
    setEroare(null);
    start(async () => {
      try {
        const r = await actiune();
        if (r.eroare) setEroare(r.eroare);
      } catch {
        setEroare(FARA_NET);
      }
    });
  }
  return { eroare, lucreaza, fa };
}

/** Face fișa de musafir; dacă numele există deja, întreabă o dată. */
function ButonMusafir({ persoanaId, nume }: { persoanaId: number; nume: string }) {
  const { eroare, lucreaza, fa } = useActiune();
  const [oricum, setOricum] = useState(false);
  return (
    <>
      <button
        type="button"
        className="link"
        disabled={lucreaza}
        onClick={() =>
          fa(async () => {
            const r = await faMusafir(persoanaId, oricum);
            if (r.dublura) setOricum(true);
            return r;
          })
        }
      >
        {lucreaza ? "Se face..." : oricum ? "Fă-i fișă oricum" : "Fă-i fișă de musafir"}
        <span className="sr-only"> lui {nume}</span>
      </button>
      {eroare && (
        <p role="alert" className="w-full text-sm text-red-700">
          {eroare}
        </p>
      )}
    </>
  );
}

export type PulsistDeAles = { id: number; nume: string; grupa: string };

/** Un nume scris de mână: e cineva din aplicație sau nu? Hotărăște un om. */
export function DeLamurit({
  persoana: p,
  pulsisti,
}: {
  persoana: PersoanaInRaspuns;
  pulsisti: PulsistDeAles[];
}) {
  const { eroare, lucreaza, fa } = useActiune();
  const [cauta, setCauta] = useState(false);
  const [ales, setAles] = useState("");
  const detalii = [etichetaClasa(p.clasa), p.telefon].filter(Boolean).join(" · ");

  return (
    <li className="flex flex-col gap-2 py-3">
      <div>
        <p className="font-bold">{p.nume}</p>
        {detalii && <p className="text-sm text-cenusiu">{detalii}</p>}
        {p.seamanaCu && (
          <p className="text-sm">
            Pare să fie <strong>{p.seamanaCu.nume}</strong>
            {p.seamanaCu.grupaNume ? ` din ${p.seamanaCu.grupaNume}` : ""}.
          </p>
        )}
      </div>

      {cauta ? (
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="camp sm:w-auto sm:flex-1"
            aria-label={`Cine e ${p.nume}`}
            value={ales}
            onChange={(e) => setAles(e.target.value)}
          >
            <option value="">Alege pulsistul</option>
            {pulsisti.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nume} · {x.grupa}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="buton buton-secundar buton-mic"
            disabled={!ales || lucreaza}
            onClick={() => fa(() => leagaDePulsist(p.id, Number(ales)))}
          >
            Leagă
          </button>
          <button type="button" className="link" onClick={() => setCauta(false)}>
            Renunță
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {p.seamanaCu && (
            <button
              type="button"
              className="buton buton-secundar buton-mic"
              disabled={lucreaza}
              onClick={() => fa(() => leagaDePulsist(p.id, p.seamanaCu!.id))}
            >
              Da, e aceeași persoană
            </button>
          )}
          <button type="button" className="link" onClick={() => setCauta(true)}>
            {p.seamanaCu ? "E altcineva din listă" : "E în listă, îl caut"}
          </button>
          <ButonMusafir persoanaId={p.id} nume={p.nume} />
          <button
            type="button"
            className="link"
            disabled={lucreaza}
            onClick={() => fa(() => lasaDoarNumele(p.id))}
          >
            Lasă doar numele
          </button>
        </div>
      )}
      {eroare && (
        <p role="alert" className="text-sm text-red-700">
          {eroare}
        </p>
      )}
    </li>
  );
}

/** Un răspuns: numele la vedere, restul la atingere. */
export function RaspunsPrimit({
  formularId,
  raspunsId,
  titlu,
  candva,
  modificat,
  persoane,
  raspunsuri,
  fisaId = null,
}: {
  formularId: number;
  raspunsId: number;
  titlu: string;
  candva: string;
  modificat: string | null;
  persoane: PersoanaInRaspuns[];
  raspunsuri: { id: string; intrebare: string; text: string }[];
  /** La înscrierea la Puls: fișa în care s-au trecut datele. */
  fisaId?: number | null;
}) {
  const { eroare, lucreaza, fa } = useActiune();
  const [sigur, setSigur] = useState(false);

  return (
    <details>
      <summary className="min-h-12 cursor-pointer py-2">
        <span className="min-w-0 flex-1 font-sans">
          <span className="block [overflow-wrap:anywhere]">{titlu}</span>
          <span className="block text-sm font-normal text-cenusiu">
            {candva}
            {modificat ? `, modificat ${modificat}` : ""}
          </span>
        </span>
      </summary>
      <div className="flex flex-col gap-3 pb-4">
        {fisaId !== null && (
          <Link href={`/membri/${fisaId}`} className="link self-start">
            Vezi fișa
          </Link>
        )}
        {persoane.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {persoane.map((p) => (
              <li key={p.id}>
                {p.membruId !== null ? (
                  <Link href={`/membri/${p.membruId}`} className="link-text">
                    {p.nume}
                  </Link>
                ) : (
                  <strong>{p.nume}</strong>
                )}
                <span className="text-cenusiu">
                  {" "}
                  {[
                    p.fel === "insotitor" ? (p.adult ? "însoțitor adult" : "însoțitor copil") : "",
                    p.fel === "nou" ? "și-a scris numele" : "",
                    p.musafir ? "musafir" : "",
                    etichetaClasa(p.clasa),
                    p.fel === "pulsist" ? (p.grupaNume ?? "") : "",
                    p.telefon ?? "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {p.fel === "insotitor" && !p.adult && p.membruId === null && (
                  <span className="flex flex-wrap">
                    <ButonMusafir persoanaId={p.id} nume={p.nume} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {raspunsuri.length > 0 && (
          <dl className="flex flex-col gap-2 text-sm">
            {raspunsuri.map((r) => (
              <div key={r.id}>
                <dt className="text-cenusiu">{r.intrebare}</dt>
                <dd className="font-semibold whitespace-pre-line [overflow-wrap:anywhere]">
                  {r.text}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {sigur ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-red-50 p-3">
            <p className="w-full text-sm text-red-800">
              Răspunsul se șterge definitiv. După asta se poate trimite altul.
            </p>
            <button
              type="button"
              className="buton buton-mic bg-red-700 text-white"
              disabled={lucreaza}
              onClick={() => fa(() => stergeRaspunsul(formularId, raspunsId))}
            >
              {lucreaza ? "Șterg..." : "Șterge răspunsul"}
            </button>
            <button type="button" className="link" onClick={() => setSigur(false)}>
              Renunță
            </button>
          </div>
        ) : (
          <button type="button" className="link self-start" onClick={() => setSigur(true)}>
            Șterge răspunsul
          </button>
        )}
        {eroare && (
          <p role="alert" className="text-sm text-red-700">
            {eroare}
          </p>
        )}
      </div>
    </details>
  );
}
