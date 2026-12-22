import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Piesele din care e făcută pagina de statistici (și anul arhivat): cifra,
 * rândul, tabelul, lista de oameni.
 */

/** Despărțitura dintre părțile mari ale paginii. */
export function TitluParte({
  titlu,
  explicatie,
}: {
  titlu: string;
  explicatie: string;
}) {
  return (
    <div className="pt-5">
      <h2 className="font-subtitlu text-xl font-bold">{titlu}</h2>
      <p className="mt-1 text-sm text-cenusiu">{explicatie}</p>
    </div>
  );
}

export function Caseta({
  valoare,
  eticheta,
  detaliu,
}: {
  valoare: string;
  eticheta: string;
  /** Rândul al treilea, doar unde cifra singură s-ar putea înțelege greșit. */
  detaliu?: string;
}) {
  return (
    <div>
      <div className="cifra text-2xl">{valoare}</div>
      <div className={`text-xs ${detaliu ? "font-semibold" : "text-cenusiu"}`}>
        {eticheta}
      </div>
      {detaliu && <div className="mt-0.5 text-xs text-cenusiu">{detaliu}</div>}
    </div>
  );
}

export function Rand({ cheie, valoare }: { cheie: string; valoare: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-cenusiu">{cheie}</dt>
      <dd className="font-semibold tabular-nums">{valoare}</dd>
    </div>
  );
}

/**
 * Un tabel simplu.
 *
 * Pe telefon nu încape niciodată tot, așa că se derulează pe orizontală în
 * cutia lui - pagina însăși rămâne pe loc.
 */
export function Tabel({
  titlu,
  explicatie,
  capete,
  randuri,
}: {
  titlu: string;
  explicatie?: string;
  capete: string[];
  randuri: (string | number)[][];
}) {
  if (randuri.length === 0) return null;

  return (
    <section className="card p-4">
      <h2 className={`titlu-sectiune ${explicatie ? "" : "mb-3"}`}>{titlu}</h2>
      {explicatie && <p className="mb-3 text-xs text-cenusiu">{explicatie}</p>}
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-linie text-left text-xs text-cenusiu">
              {capete.map((c, i) => (
                <th
                  key={c}
                  className={`py-2 font-medium ${i === 0 ? "pr-3" : "px-2 text-right last:pr-0"}`}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {randuri.map((r, index) => (
              <tr key={index} className="border-b border-linie last:border-0">
                {r.map((celula, i) => (
                  <td
                    key={i}
                    className={`py-2 ${
                      i === 0
                        ? "pr-3 font-medium"
                        : "px-2 text-right tabular-nums last:pr-0"
                    }`}
                  >
                    {celula}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Lista de nume, cu link către fișă - de aici se sună. */
export function ListaOameni({
  titlu,
  explicatie,
  oameni,
  accent,
}: {
  titlu: string;
  explicatie: string;
  oameni: { membruId: number; nume: string; detaliu: string; dreapta: ReactNode }[];
  accent?: boolean;
}) {
  if (oameni.length === 0) return null;

  return (
    <section className={accent ? "card bg-red-50 p-4" : "card p-4"}>
      <h2 className={`titlu-sectiune ${accent ? "text-red-800" : ""}`}>
        {titlu} ({oameni.length})
      </h2>
      <p
        className={`mb-3 text-xs ${accent ? "text-red-700/80" : "text-cenusiu"}`}
      >
        {explicatie}
      </p>
      <ul className="flex flex-col divide-y divide-linie">
        {oameni.map((o) => (
          <li key={o.membruId} className="py-2">
            <Link
              href={`/membri/${o.membruId}`}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {o.nume}
                </span>
                <span className="text-xs text-cenusiu">{o.detaliu}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {o.dreapta}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Procentul, sau liniuța când n-avem din ce-l socoti. */
export function laSuta(procent: number | null): string {
  return procent !== null ? `${procent}%` : "-";
}

/** Media, cu virgulă, ca pe românește: 70,3. */
export function cuVirgula(n: number | null): string {
  return n !== null ? n.toLocaleString("ro-RO", { maximumFractionDigits: 1 }) : "-";
}

/** „un musafir" nu, dar „1 musafir", „5 musafiri" și „71 de pulsiști" da. */
export function numarat(n: number, unul: string, multi: string): string {
  if (n === 1) return `1 ${unul}`;
  const cuDe = n >= 20 && (n % 100 === 0 || n % 100 >= 20);
  return `${n} ${cuDe ? "de " : ""}${multi}`;
}
