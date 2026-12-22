"use client";

import { useState, useTransition } from "react";

import { salveazaMesajul } from "@/app/(aplicatie)/admin/mesaj-parinti/actions";
import {
  LOCURI,
  MESAJ_IMPLICIT,
  MESAJ_MAXIM,
  completeazaMesajul,
} from "@/lib/anunt-parinti";

/** Mesajul, cu locurile care se completează singure și cu un exemplu. */
export function MesajParinti({ initial, lider }: { initial: string; lider: string }) {
  const [mesaj, setMesaj] = useState(initial);
  const [rezultat, setRezultat] = useState<{ eroare?: string; reusit?: boolean }>({});
  const [seSalveaza, start] = useTransition();

  function scrie(nou: string) {
    setMesaj(nou);
    setRezultat({});
  }

  return (
    <section className="card flex flex-col gap-4 p-4">
      <label>
        <span className="eticheta">Mesajul</span>
        <textarea
          className="camp min-h-36"
          value={mesaj}
          maxLength={MESAJ_MAXIM}
          onChange={(e) => scrie(e.target.value)}
        />
      </label>

      <div>
        <p className="eticheta">Se completează singure</p>
        <ul className="flex flex-col gap-1 text-sm">
          {Object.entries(LOCURI).map(([loc, explicatie]) => (
            <li key={loc}>
              <strong>{`{${loc}}`}</strong>{" "}
              <span className="text-cenusiu">{explicatie}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="eticheta">Cum ajunge la părinte</p>
        <p className="rounded-xl bg-insigna p-3 text-sm whitespace-pre-line">
          {completeazaMesajul(mesaj.trim() || MESAJ_IMPLICIT, {
            salut: "Bună seara",
            lider,
            copil: "Andrei",
            cand: "azi",
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          className="buton buton-principal"
          disabled={seSalveaza}
          onClick={() =>
            start(async () => {
              try {
                setRezultat(await salveazaMesajul(mesaj));
              } catch {
                setRezultat({ eroare: "N-a mers. Verifică netul și mai încearcă o dată." });
              }
            })
          }
        >
          {seSalveaza ? "Se salvează..." : "Salvează"}
        </button>
        {mesaj !== MESAJ_IMPLICIT && (
          <button type="button" className="link" onClick={() => scrie(MESAJ_IMPLICIT)}>
            Pune textul de la început
          </button>
        )}
        {rezultat.reusit && <span role="status">Salvat</span>}
      </div>
      {rezultat.eroare && (
        <p role="alert" className="text-sm text-red-700">
          {rezultat.eroare}
        </p>
      )}
    </section>
  );
}
