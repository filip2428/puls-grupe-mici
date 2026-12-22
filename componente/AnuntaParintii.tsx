"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { noteazaAnuntat } from "@/app/(aplicatie)/grupe/[id]/prezenta/parinti/actions";
import { Icoana } from "@/componente/Icoane";
import type { AbsentNeanuntat } from "@/lib/interogari/anunt-parinti";

type Absent = AbsentNeanuntat & { mesaj: string };

/**
 * Părinții de anunțat, unul după altul.
 *
 * Liderul scrie pe WhatsApp, se întoarce în aplicație, iar următorul e deja pe
 * ecran. Așa merge la fel de repede și când lipsește jumătate de grupă.
 */
export function AnuntaParintii({
  grupaId,
  data,
  absenti,
}: {
  grupaId: number;
  data: string;
  absenti: Absent[];
}) {
  const router = useRouter();
  /** Ce s-a atins aici, până ajunge și răspunsul serverului. */
  const [atinse, setAtinse] = useState<Record<number, boolean>>({});
  const [amanati, setAmanati] = useState<number[]>([]);
  const [eroare, setEroare] = useState<string | null>(null);

  // La întoarcerea din WhatsApp: poate a scris și celălalt lider între timp.
  useEffect(() => {
    const laIntoarcere = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", laIntoarcere);
    return () => document.removeEventListener("visibilitychange", laIntoarcere);
  }, [router]);

  const eAnuntat = (a: Absent) => atinse[a.membruId] ?? a.anuntat !== null;
  const cuTelefon = absenti.filter((a) => a.parinti.length > 0);
  const ramasi = cuTelefon
    .filter((a) => !eAnuntat(a))
    // Cei lăsați pe mai târziu, la coadă, în ordinea în care au fost lăsați.
    .sort((a, b) => amanati.indexOf(a.membruId) - amanati.indexOf(b.membruId));
  const acum = ramasi[0];

  async function noteaza(membruId: number, anuntat: boolean) {
    setEroare(null);
    setAtinse((v) => ({ ...v, [membruId]: anuntat }));
    /*
      Telefonul poate opri cererea când trece în WhatsApp. O mai încercăm o
      dată; dacă nici atunci nu merge, omul reapare în listă și spunem de ce.
    */
    for (let incercare = 1; ; incercare++) {
      try {
        const r = await noteazaAnuntat(grupaId, data, membruId, anuntat);
        if (!r.eroare) return;
        setEroare(r.eroare);
        break;
      } catch {
        if (incercare === 2) {
          setEroare(
            "N-am putut nota că ai scris. Verifică netul; dacă mesajul a plecat, apasă „Am vorbit deja”.",
          );
          break;
        }
        await new Promise((gata) => setTimeout(gata, 1500));
      }
    }
    setAtinse((v) => ({ ...v, [membruId]: !anuntat }));
  }

  return (
    <>
      {acum ? (
        <DeScris
          key={acum.membruId}
          absent={acum}
          pozitie={cuTelefon.length - ramasi.length + 1}
          total={cuTelefon.length}
          /*
            Abia după ce browserul a deschis linkul: schimbat în timpul
            atingerii, mesajul ar pleca spre părintele următor.
          */
          onScris={() => setTimeout(() => void noteaza(acum.membruId, true))}
          onVorbit={() => void noteaza(acum.membruId, true)}
          onMaiTarziu={
            ramasi.length > 1
              ? () =>
                  setAmanati((v) => [
                    ...v.filter((id) => id !== acum.membruId),
                    acum.membruId,
                  ])
              : null
          }
        />
      ) : (
        cuTelefon.length > 0 && (
          <section className="card flex flex-col gap-3 bg-turcoaz-pal p-4">
            <p className="flex items-center gap-2 font-bold" role="status">
              <Icoana nume="bifa" marime={20} grosime={2.4} />
              {cuTelefon.length === absenti.length
                ? "Gata, toți părinții sunt anunțați."
                : "Gata cu cei care au telefonul unui părinte pe fișă."}
            </p>
            <Link href={`/grupe/${grupaId}`} className="buton buton-principal">
              Înapoi la grupă
            </Link>
          </section>
        )
      )}

      {eroare && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {eroare}
        </p>
      )}

      <section className="card p-4">
        <h2 className="titlu-sectiune">Absenți neanunțați ({absenti.length})</h2>
        <ul className="divide-y divide-linie">
          {absenti.map((a) => {
            const anuntat = eAnuntat(a);
            return (
              <li
                key={a.membruId}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block font-bold">{a.nume}</span>
                  <span className="block text-sm text-cenusiu">
                    {anuntat
                      ? a.anuntat && atinse[a.membruId] === undefined
                        ? `Anunțat${a.anuntat.deCine ? ` de ${a.anuntat.deCine}` : ""}, ${a.anuntat.cand}`
                        : "Anunțat acum"
                      : a.parinti.length === 0
                        ? "Lipsește telefonul unui părinte"
                        : "De anunțat"}
                  </span>
                </span>
                {anuntat ? (
                  <button
                    type="button"
                    className="link"
                    onClick={() => void noteaza(a.membruId, false)}
                  >
                    Nu i-am scris
                    <span className="sr-only"> părintelui lui {a.nume}</span>
                  </button>
                ) : (
                  a.parinti.length === 0 && (
                    <Link href={`/membri/${a.membruId}`} className="link">
                      Vezi fișa
                      <span className="sr-only"> lui {a.nume}</span>
                    </Link>
                  )
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function DeScris({
  absent: a,
  pozitie,
  total,
  onScris,
  onVorbit,
  onMaiTarziu,
}: {
  absent: Absent;
  pozitie: number;
  total: number;
  onScris: () => void;
  onVorbit: () => void;
  onMaiTarziu: (() => void) | null;
}) {
  // La părinți divorțați alege liderul: el știe cui e bine să-i scrie.
  const [ales, setAles] = useState<string | null>(
    a.parinti.length === 1 || !a.parintiDivortati ? a.parinti[0].numar : null,
  );

  return (
    <section className="card flex flex-col gap-3 p-4">
      <div>
        <p className="text-sm text-cenusiu">
          {pozitie} din {total}
        </p>
        <h2 className="titlu-sectiune text-xl">{a.nume}</h2>
      </div>

      {a.parinti.length > 1 ? (
        <fieldset>
          <legend className="eticheta">Cui îi scrii?</legend>
          {a.parintiDivortati && (
            <p className="mb-1 text-sm text-cenusiu">
              Părinții sunt divorțați.{" "}
              <Link href={`/membri/${a.membruId}`} className="link-text">
                Vezi fișa
              </Link>
            </p>
          )}
          {a.parinti.map((p, i) => (
            <label key={p.numar} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name={`parinte-${a.membruId}`}
                className="size-5 accent-portocaliu"
                checked={ales === p.numar}
                onChange={() => setAles(p.numar)}
              />
              {p.nume ?? `Părintele ${i + 1}`}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="text-sm">
          Către <strong>{a.parinti[0].nume ?? "părinte"}</strong>
        </p>
      )}

      <p className="rounded-xl bg-insigna p-3 text-sm whitespace-pre-line">{a.mesaj}</p>

      {ales ? (
        <a
          href={`https://wa.me/${ales}?text=${encodeURIComponent(a.mesaj)}`}
          target="_blank"
          rel="noreferrer"
          className="buton buton-principal"
          onClick={onScris}
        >
          <Icoana nume="mesaj" marime={20} />
          Scrie pe WhatsApp
        </a>
      ) : (
        <p className="text-sm font-semibold">Alege întâi părintele.</p>
      )}
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className="link" onClick={onVorbit}>
          Am vorbit deja
        </button>
        {onMaiTarziu && (
          <button type="button" className="link" onClick={onMaiTarziu}>
            Mai târziu
          </button>
        )}
      </div>
    </section>
  );
}
