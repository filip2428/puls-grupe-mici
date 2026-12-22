import Link from "next/link";

import {
  Caseta,
  Tabel,
  cuVirgula,
  laSuta,
  numarat,
} from "@/componente/statistici/Comune";
import { GraficSeri, lipsescGrupe } from "@/componente/statistici/GraficSeri";
import type { Impartire, StatisticiPuls } from "@/lib/interogari/puls";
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
  const { rezumat, seri, luni, impartiri, zileSingure } = s;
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
                ? `Câți oameni au fost ${dinCine}, cu musafiri cu tot. Apasă pe o bară ca să vezi cine.`
                : "Câți oameni am fost, cu musafiri cu tot. Apasă pe o bară ca să vezi cine."}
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
            explicatie="Media = câți oameni vin la o seară, cu musafiri cu tot. Maxim = seara cea mai plină. Procentul e doar pe membri."
            capete={["Luna", "Seri", "Media", "Maxim", "%"]}
            randuri={luni.map((l) => [
              l.nume,
              l.seri,
              cuVirgula(l.oameniPeSeara),
              l.celMaiMult ?? "-",
              laSuta(l.procent),
            ])}
          />

          {impartiri && impartiri.length > 0 && (
            <DinCine impartiri={impartiri} total={rezumat.oameniPeSeara} />
          )}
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

/** Totalul pe seară, tăiat în bucăți. Fiecare împărțire dă același total. */
function DinCine({
  impartiri,
  total,
}: {
  impartiri: Impartire[];
  total: number | null;
}) {
  return (
    <section className="card p-4">
      <h2 className="titlu-sectiune">Din cine e făcută o seară</h2>
      <p className="mb-4 text-xs text-cenusiu">
        Cei {cuVirgula(total)} dintr-o seară obișnuită, cu musafiri cu tot,
        împărțiți pe rând. Clasa și biserica sunt cele de acum de pe fișă.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {impartiri.map((i) => (
          <div key={i.titlu}>
            <h3 className="mb-1 text-sm font-bold">{i.titlu}</h3>
            <dl className="flex flex-col gap-2 text-sm">
              {i.randuri.map((r) => (
                <div key={r.nume}>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-cenusiu">{r.nume}</dt>
                    <dd className="font-semibold tabular-nums">{cuVirgula(r.peSeara)}</dd>
                  </div>
                  <div aria-hidden className="mt-1 h-1.5 rounded-full bg-insigna">
                    <div
                      className="h-full rounded-full bg-turcoaz"
                      style={{ width: `${total ? Math.min(100, (r.peSeara / total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Cele patru cifre de sus, cu totalul întâi. Aceleași și la anul arhivat. */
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
        valoare={cuVirgula(rezumat.oameniPeSeara)}
        eticheta="oameni pe seară, în medie"
        detaliu={dinCine ? `${dinCine}, cu musafiri cu tot` : "cu musafiri cu tot"}
      />
      <Caseta
        valoare={ceaMaiPlina ? String(ceaMaiPlina.total) : "-"}
        eticheta="cea mai plină seară"
        detaliu={
          ceaMaiPlina
            ? dataScurta(ceaMaiPlina.data)
            : undefined
        }
      />
      <Caseta
        valoare={String(rezumat.seri)}
        eticheta={rezumat.seri === 1 ? "seară Puls" : "seri Puls"}
        detaliu={`${numarat(rezumat.oameni, "om a", "oameni au")} fost măcar o dată`}
      />
      <Caseta
        valoare={laSuta(rezumat.procent)}
        eticheta="prezență medie"
        detaliu="dintre membri, la serile pe grupe"
      />
    </section>
  );
}
