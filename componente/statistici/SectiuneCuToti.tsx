import Link from "next/link";

import {
  Caseta,
  ListaOameni,
  cuVirgula,
  laSuta,
} from "@/componente/statistici/Comune";
import type {
  PulsistLaCuToti,
  StatisticiCuToti,
} from "@/lib/interogari/prezenta-eveniment";
import { dataScurta } from "@/lib/util/date";

/**
 * Întâlnirile cu toți pe perioada aleasă.
 *
 * Aici nu există „absent" bifat: cine lipsește se deduce - era membru și era
 * deja în aplicație în ziua întâlnirii. De-aia cifrele nu se amestecă cu
 * cele de la grupe, unde fiecare om are o bifă la fiecare seară.
 */
export function SectiuneCuToti({
  s,
  dinCine,
}: {
  s: StatisticiCuToti;
  /**
   * Pe cine numărăm, când nu e toată lucrarea: liderul își vede doar
   * grupele, iar „au venit" înseamnă atunci doar ai lui.
   */
  dinCine: string | null;
}) {
  if (s.rezumat.intalniri === 0) {
    return (
      <div className="card p-6 text-center text-sm text-cenusiu">
        În perioada asta nu s-a făcut prezența la nicio întâlnire cu toți.
      </div>
    );
  }

  return (
    <>
      <section className="card cifre grid-cols-2 sm:grid-cols-4">
        <Caseta valoare={String(s.rezumat.intalniri)} eticheta="întâlniri cu toți" />
        <Caseta
          valoare={cuVirgula(s.rezumat.venitiInMedie)}
          eticheta={dinCine ? `au venit ${dinCine}, în medie` : "au venit în medie"}
        />
        <Caseta
          valoare={laSuta(s.rezumat.procent)}
          eticheta="din membri, în medie"
        />
        <Caseta valoare={String(s.rezumat.musafiri)} eticheta="musafiri" />
      </section>

      {/*
        Listă, nu tabel: titlurile întâlnirilor sunt lungi și, cu patru
        coloane, pe telefon s-ar fi tăiat tocmai numărul. Rândul duce la
        prezența întâlnirii, să se vadă și cine anume a venit.
      */}
      <section className="card p-4">
        <h2 className="titlu-sectiune">Fiecare întâlnire</h2>
        <p className="mb-3 text-xs text-cenusiu">
          {dinCine
            ? `Câți au venit ${dinCine}. Apasă ca să vezi cine.`
            : "Câți au venit. Apasă ca să vezi cine."}
        </p>
        <ul className="flex flex-col divide-y divide-linie">
          {s.intalniri.map((i) => (
            <li key={i.id} className="py-2">
              <Link
                href={`/calendar/${i.id}/prezenta`}
                className="flex items-baseline justify-between gap-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {i.titlu}
                  </span>
                  <span className="text-xs text-cenusiu">
                    {dataScurta(i.data)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums">
                    {i.veniti} au venit
                  </span>
                  {i.musafiri > 0 && (
                    <span className="text-xs text-cenusiu">
                      dintre ei {i.musafiri}{" "}
                      {i.musafiri === 1 ? "musafir" : "musafiri"}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Cele două capete ale listei: cine n-a venit niciodată și cine n-a lipsit. */
export function OameniCuToti({ s }: { s: StatisticiCuToti }) {
  // Cu una sau două întâlniri, „niciuna" e o coincidență, nu un obicei.
  const cuAsteptari = s.pePulsisti.filter((p) => p.dinCate >= 3);
  const laNiciuna = cuAsteptari
    .filter((p) => p.aVenit === 0)
    .sort((a, b) => b.dinCate - a.dinCate || a.nume.localeCompare(b.nume, "ro"));
  const laToate = cuAsteptari.filter((p) => p.aVenit === p.dinCate);
  const cuPrezenta = (p: PulsistLaCuToti) => ({
    membruId: p.membruId,
    nume: p.nume,
    detaliu: `${p.grupa} · a venit la ${p.aVenit} din ${p.dinCate}`,
    dreapta: laSuta(p.procent),
  });

  return (
    <>
      <ListaOameni
        titlu="N-au venit la nicio întâlnire cu toți"
        explicatie="Membri așteptați la cel puțin trei întâlniri cu toți, care n-au fost la niciuna. Poate nu știu de ele sau n-au cu cine veni."
        oameni={laNiciuna.map(cuPrezenta)}
        accent
      />
      <ListaOameni
        titlu="Au fost la toate întâlnirile cu toți"
        explicatie="N-au lipsit de la niciuna din perioadă (cel puțin trei)."
        oameni={laToate.map(cuPrezenta)}
      />
    </>
  );
}
