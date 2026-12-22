"use client";

import { useMemo, useState } from "react";

import { salveazaBifeleSlujirii } from "@/app/(aplicatie)/slujiri/programare/[id]/prezenta/actions";
import { BaraPrezenta, numara } from "@/componente/BaraPrezenta";
import { Icoana } from "@/componente/Icoane";
import { RandPrezenta } from "@/componente/RandPrezenta";
import { useSalvareAutomata } from "@/componente/salvareAutomata";
import type { StarePrezenta } from "@/lib/db/schema";
import type { PersoanaDeSlujire } from "@/lib/interogari/prezenta-slujire";

/**
 * Foaia de prezență la o slujire.
 *
 * Seamănă cu cea de la grupa mică, dar e mai scurtă dinadins: aici nu există
 * musafiri, subiect sau invitați. Slujirea are o singură întrebare - cine a
 * venit - plus, dacă vrea liderul, un rând despre cum a fost.
 */
export function FoaieSlujire({
  programareId,
  persoane,
  stariInitiale,
  notaInitiala,
  numeEchipa,
  completataDe,
  detaliu,
  inapoi,
}: {
  programareId: number;
  persoane: PersoanaDeSlujire[];
  stariInitiale: Record<number, StarePrezenta>;
  notaInitiala: string | null;
  numeEchipa: string | null;
  /** Cine a completat-o deja, dacă a completat-o cineva. */
  completataDe: string | null;
  /** Ce slujire și din ce zi, pentru confirmarea de la sfârșit. */
  detaliu: string;
  inapoi: { href: string; text: string };
}) {
  // Ca la grupa mică: doar ce s-a atins aici, peste ce vine de la server.
  const [atinse, setAtinse] = useState<Record<number, StarePrezenta>>({});
  const stari: Record<number, StarePrezenta | undefined> = {
    ...stariInitiale,
    ...atinse,
  };
  /*
    Cum era când s-a deschis foaia. Pagina vine din nou de la server după
    fiecare bifă; dacă rândul ăsta ar apărea pe parcurs, lista ar sări.
  */
  const [completataInainte] = useState(completataDe);
  const [cautat, setCautat] = useState<number | null>(null);
  const salvare = useSalvareAutomata((s) =>
    salveazaBifeleSlujirii(programareId, s),
  );

  const numere = numara(
    persoane.map((p) => p.id),
    stari,
  );
  const ramasi = numere.nemarcati.length;

  function marcheaza(noi: Record<number, StarePrezenta>) {
    setAtinse((vechi) => ({ ...vechi, ...noi }));
    setCautat(null);
    salvare.noteaza({ stari: noi });
  }

  /*
    Când slujesc mai multe grupe, fiecare cu titlul ei. Liderul completează
    de obicei pentru oamenii lui, iar o listă de patruzeci de nume amestecate
    l-ar pune să caute pe fiecare.
  */
  const peGrupe = useMemo(() => {
    const dupaGrupa = new Map<string, PersoanaDeSlujire[]>();
    for (const p of persoane) {
      if (p.sursa !== "grupa") continue;
      const cheie = p.grupaNume ?? "Din grupă";
      dupaGrupa.set(cheie, [...(dupaGrupa.get(cheie) ?? []), p]);
    }
    return [...dupaGrupa.entries()];
  }, [persoane]);

  const dinEchipa = persoane.filter((p) => p.sursa === "echipa");

  return (
    <div className="flex flex-col gap-4 pb-32">
      {completataInainte && (
        <p className="text-xs text-cenusiu">
          Completată deja de {completataInainte}. Dacă schimbi ceva, se
          salvează peste.
        </p>
      )}

      {ramasi > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() =>
              marcheaza(
                Object.fromEntries(
                  numere.nemarcati.map((id) => [id, "prezent" as const]),
                ),
              )
            }
            className="buton buton-secundar buton-mic"
          >
            <Icoana nume="bifa" marime={16} grosime={2.2} />
            {ramasi === persoane.length ? "Toți prezenți" : "Restul prezenți"}
          </button>
        </div>
      )}

      {persoane.length === 0 && (
        <div className="card p-5 text-center text-sm text-cenusiu">
          Nu e nimeni pe lista slujirii ăsteia. Dacă slujește o grupă, adaugă
          pulsiști în ea; dacă slujește o echipă, adaugă-i oameni.
        </div>
      )}

      {peGrupe.map(([numeGrupa, aiEi]) => (
        <section key={numeGrupa} className="flex flex-col gap-2">
          {peGrupe.length > 1 && (
            <h2 className="pt-2 titlu-sectiune">{numeGrupa}</h2>
          )}
          <ul className="flex flex-col gap-2">
            {aiEi.map((p) => (
              <RandPrezenta
                key={p.id}
                id={p.id}
                nume={p.nume}
                aleasa={stari[p.id]}
                evidentiat={cautat === p.id}
                onAlege={(v) => marcheaza({ [p.id]: v })}
              />
            ))}
          </ul>
        </section>
      ))}

      {dinEchipa.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2 pt-2">
            <h2 className="titlu-sectiune">
              {numeEchipa ? `Din echipa ${numeEchipa}` : "Din echipă"}
            </h2>
            <span className="text-xs text-cenusiu">nu sunt din grupa ta</span>
          </div>
          <ul className="flex flex-col gap-2">
            {dinEchipa.map((p) => (
              <RandPrezenta
                key={p.id}
                id={p.id}
                nume={p.nume}
                aleasa={stari[p.id]}
                punctat
                evidentiat={cautat === p.id}
                onAlege={(v) => marcheaza({ [p.id]: v })}
              />
            ))}
          </ul>
        </section>
      )}

      {persoane.length > 0 && (
        <div className="card p-4">
          <label className="eticheta" htmlFor="nota">
            Cum a fost slujirea (opțional)
          </label>
          <textarea
            id="nota"
            name="nota"
            className="camp min-h-24"
            maxLength={2000}
            defaultValue={notaInitiala ?? ""}
            onChange={(e) =>
              salvare.noteaza({ texte: { nota: e.target.value } }, 900)
            }
            onBlur={() => void salvare.salveaza()}
            placeholder="Cum s-au descurcat, ce a mers, ce ai observat..."
          />
        </div>
      )}

      {persoane.length > 0 && (
        <BaraPrezenta
          numere={numere}
          stare={salvare.stare}
          eroare={salvare.eroare}
          salveaza={salvare.salveaza}
          detaliu={detaliu}
          inapoi={inapoi}
          onArata={setCautat}
        />
      )}
    </div>
  );
}
