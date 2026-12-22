import Link from "next/link";

import type { SearaPuls } from "@/lib/interogari/puls";
import { dataLunga, dataScurta } from "@/lib/util/date";
import { numarat } from "@/componente/statistici/Comune";

/** Înălțimea celei mai pline seri, în pixeli. */
const INALTIME = 120;

/**
 * Câți au fost în fiecare seară Puls. Bara duce la seara respectivă.
 *
 * Pe telefon încap vreo șapte seri; restul se derulează în cutia lor. Rândul
 * e întors (`flex-row-reverse`, cu cea mai nouă seară prima în listă) ca să
 * pornească derulat la capătul din dreapta: serile recente se caută cel mai
 * des, iar așa nu e nevoie de JavaScript.
 */
export function GraficSeri({ seri }: { seri: SearaPuls[] }) {
  const maxim = Math.max(1, ...seri.map((s) => s.total));
  const cuMusafiri = seri.some((s) => s.musafiri > 0);
  const necompletata = seri.findLast(lipsescGrupe)?.grupe;
  const inaltime = (n: number) => `${Math.round((n / maxim) * INALTIME)}px`;

  return (
    <>
      <ul className="-mx-4 flex flex-row-reverse items-end gap-1.5 overflow-x-auto px-4 pb-1">
        {[...seri].reverse().map((s, i) => (
          // Puține seri: marginea primei le împinge pe toate la stânga.
          <li key={s.data} className={`max-w-16 min-w-11 flex-1 ${i === 0 ? "mr-auto" : ""}`}>
            <Link
              href={`/statistici/seara?data=${s.data}`}
              title={descriere(s)}
              aria-label={descriere(s)}
              className="flex flex-col items-center gap-1 rounded-t pt-1"
            >
              <span className="cifra text-sm">{s.arePrezenta ? s.total : "-"}</span>
              <span className="flex w-full max-w-9 flex-col gap-0.5">
                {s.musafiri > 0 && (
                  <span
                    className="rounded-t border border-turcoaz bg-turcoaz-pal"
                    style={{ height: inaltime(s.musafiri), minHeight: 4 }}
                  />
                )}
                <span
                  className={`bg-turcoaz ${s.musafiri > 0 ? "" : "rounded-t"}`}
                  style={{ height: inaltime(s.pulsisti), minHeight: 2 }}
                />
              </span>
              <span className="text-[11px] whitespace-nowrap text-cenusiu">
                {dataScurta(s.data)}
              </span>
              {/* Rândul e la toate, chiar gol, ca barele să stea pe aceeași linie. */}
              {necompletata && (
                <span className="text-[11px] leading-none font-semibold tabular-nums">
                  {lipsescGrupe(s)
                    ? `${s.grupe!.auCompletat}/${s.grupe!.dinCate}`
                    : "\u00a0"}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      {(cuMusafiri || necompletata) && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-cenusiu">
          {cuMusafiri && (
            <>
              <li className="flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-turcoaz" />
                pulsiști
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 rounded-sm border border-turcoaz bg-turcoaz-pal"
                />
                musafiri
              </li>
            </>
          )}
          {necompletata && (
            <li>
              <span className="font-semibold text-maro">
                {necompletata.auCompletat}/{necompletata.dinCate}
              </span>{" "}
              = au completat doar {necompletata.auCompletat} din{" "}
              {necompletata.dinCate} grupe
            </li>
          )}
        </ul>
      )}
    </>
  );
}

/** Dacă totalul serii e mai mic decât a fost, fiindcă n-au completat toate grupele. */
export function lipsescGrupe(s: SearaPuls): boolean {
  return s.grupe !== null && s.grupe.lipsesc.length > 0;
}

/** Seara în cuvinte, pentru cititorul de ecran și pentru cursorul de pe laptop. */
function descriere(s: SearaPuls): string {
  const zi = s.titlu ? `${dataLunga(s.data)} (${s.titlu})` : dataLunga(s.data);
  if (!s.arePrezenta) return `${zi}: fără prezență completată`;
  const parti = [numarat(s.total, "prezent", "prezenți")];
  if (s.musafiri > 0) {
    parti.push(`din care ${numarat(s.musafiri, "musafir", "musafiri")}`);
  }
  if (s.procent !== null) parti.push(`${s.procent}% din membri`);
  if (lipsescGrupe(s)) {
    parti.push(`${s.grupe!.auCompletat} din ${s.grupe!.dinCate} grupe au completat`);
  }
  return `${zi}: ${parti.join(", ")}`;
}
