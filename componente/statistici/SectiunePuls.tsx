import Link from "next/link";

import {
  Caseta,
  Tabel,
  cuVirgula,
  laSuta,
  numarat,
} from "@/componente/statistici/Comune";
import { GraficSeri, lipsescGrupe } from "@/componente/statistici/GraficSeri";
import type { StatisticiPuls } from "@/lib/interogari/puls";
import { dataScurta } from "@/lib/util/date";

/** Puls ca întreg: câți am fost, seară de seară și lună de lună. */
export function SectiunePuls({
  s,
  dinCine,
}: {
  s: StatisticiPuls;
  /** Pe cine numărăm, când nu e toată lucrarea: „din grupele tale". */
  dinCine: string | null;
}) {
  const { rezumat, seri, luni, zileSingure } = s;
  const necompletate = seri.filter(lipsescGrupe).reverse();
  const faraPrezenta = rezumat.seri - rezumat.seriCuPrezenta;

  return (
    <>
      {rezumat.seri === 0 ? (
        <div className="card p-6 text-center text-sm text-cenusiu">
          În perioada asta nu e nicio seară Puls cu prezența completată.
        </div>
      ) : (
        <>
          <CifrePuls s={s} dinCine={dinCine} />

          <section className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="titlu-sectiune">Seară de seară</h2>
              <Link href="/statistici/seara" className="link shrink-0">
                toate serile
              </Link>
            </div>
            <p className="mb-3 text-xs text-cenusiu">
              {dinCine
                ? `Câți au fost ${dinCine}, cu musafiri cu tot. Apasă pe o bară ca să vezi cine.`
                : "Câți am fost, cu musafiri cu tot. Apasă pe o bară ca să vezi cine."}
            </p>
            <GraficSeri seri={seri} />

            {faraPrezenta > 0 && (
              <p className="mt-3 text-xs text-cenusiu">
                La {faraPrezenta === 1 ? "o seară" : numarat(faraPrezenta, "seară", "seri")} nu e nicio prezență{" "}
                {dinCine ?? "completată"}. Nu intră în medie.
              </p>
            )}

            {necompletate.length > 0 && (
              <details className="mt-3 border-t border-linie pt-1">
                <summary className="min-h-11 cursor-pointer text-sm">
                  Unde n-au completat toate grupele ({necompletate.length})
                </summary>
                <p className="mb-1 text-xs text-cenusiu">
                  La serile astea totalul e mai mic decât a fost de fapt.
                </p>
                <ul className="flex flex-col divide-y divide-linie">
                  {necompletate.map((z) => (
                    <li key={z.data}>
                      <Link
                        href={`/statistici/seara?data=${z.data}`}
                        className="block py-2.5 text-sm"
                      >
                        <span className="font-semibold">{dataScurta(z.data)}</span>:{" "}
                        {z.grupe!.auCompletat} din {z.grupe!.dinCate} grupe au
                        completat
                        <span className="block text-xs text-cenusiu">
                          fără prezență: {z.grupe!.lipsesc.join(", ")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <Tabel
            titlu="Pe luni"
            explicatie="Media e de pulsiști pe seară, fără musafiri. „Maxim” e seara cea mai plină a lunii, cu musafiri cu tot."
            capete={["Luna", "Seri", "Media", "Maxim", "%"]}
            randuri={luni.map((l) => [
              l.nume,
              l.seri,
              cuVirgula(l.pulsistiPeSeara),
              l.celMaiMult ?? "-",
              laSuta(l.procent),
            ])}
          />
        </>
      )}

      {/* Discret: de obicei e o ieșire a grupei, dar uneori e ziua greșită pe foaie. */}
      {zileSingure.length > 0 && (
        <p className="px-1 text-xs text-cenusiu">
          Nu le-am numărat ca seri, fiindcă a făcut prezența o singură grupă și
          nu era nimic în calendar:{" "}
          {zileSingure.map((z, i) => (
            <span key={z.data}>
              {i > 0 && ", "}
              <Link
                href={`/grupe/${z.grupaId}/prezenta?data=${z.data}`}
                className="link-text"
              >
                {dataScurta(z.data)} ({z.grupa})
              </Link>
            </span>
          ))}
          . Dacă nu a fost o ieșire a grupei, poate e greșită ziua.
        </p>
      )}
    </>
  );
}

/** Cele patru cifre de sus. Aceleași și la anul arhivat. */
export function CifrePuls({
  s: { rezumat },
  dinCine = null,
}: {
  s: StatisticiPuls;
  dinCine?: string | null;
}) {
  const { ceaMaiPlina } = rezumat;
  return (
    <section className="card cifre grid-cols-2 sm:grid-cols-4">
      <Caseta
        valoare={String(rezumat.seri)}
        eticheta={rezumat.seri === 1 ? "seară Puls" : "seri Puls"}
        detaliu={`${numarat(rezumat.pulsisti, "pulsist a", "pulsiști au")} fost măcar o dată`}
      />
      <Caseta
        valoare={cuVirgula(rezumat.pulsistiPeSeara)}
        eticheta="pulsiști pe seară, în medie"
        detaliu={
          [
            dinCine,
            rezumat.musafiriPeSeara
              ? `plus ${cuVirgula(rezumat.musafiriPeSeara)} musafiri`
              : null,
          ]
            .filter(Boolean)
            .join(", ") || undefined
        }
      />
      <Caseta
        valoare={laSuta(rezumat.procent)}
        eticheta="prezență medie"
        detaliu="dintre membri, la serile pe grupe"
      />
      <Caseta
        valoare={ceaMaiPlina ? String(ceaMaiPlina.total) : "-"}
        eticheta="cea mai plină seară"
        detaliu={
          ceaMaiPlina
            ? `${dataScurta(ceaMaiPlina.data)}${
                ceaMaiPlina.musafiri > 0
                  ? `, din care ${numarat(ceaMaiPlina.musafiri, "musafir", "musafiri")}`
                  : ""
              }`
            : undefined
        }
      />
    </section>
  );
}
