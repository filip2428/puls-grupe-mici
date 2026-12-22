import Link from "next/link";

import { CampData } from "@/componente/CampData";
import { anulBisericesc } from "@/lib/util/date";

/**
 * Perioada și grupa pe care se uită pagina.
 *
 * Aproape mereu e anul bisericesc, pe toată lucrarea: perioadele obișnuite
 * sunt la o apăsare, iar câmpurile stau închise, ca primul lucru de pe ecran
 * să fie cifrele, nu un formular.
 */
export function AlegePerioada({
  deLa,
  panaLa,
  azi,
  grupe,
  grupaAleasa,
}: {
  deLa: string;
  panaLa: string;
  azi: string;
  grupe: { id: number; nume: string }[];
  grupaAleasa: number | undefined;
}) {
  const adresa = (d: string, p: string) => {
    const parametri = new URLSearchParams({ deLa: d, panaLa: p });
    if (grupaAleasa) parametri.set("grupa", String(grupaAleasa));
    return parametri.toString();
  };

  const anul = anulBisericesc(azi);
  const scurtaturi = [
    { eticheta: "anul bisericesc", ...anul },
    {
      eticheta: "anul trecut",
      deLa: mutaAnul(anul.deLa, -1),
      panaLa: mutaAnul(anul.panaLa, -1),
    },
    { eticheta: "tot ce avem", deLa: "2000-01-01", panaLa: azi },
  ];

  return (
    <section className="card px-4 pt-4 pb-2">
      <ul className="flex flex-wrap gap-2">
        {scurtaturi.map((s) => {
          const activa = s.deLa === deLa && s.panaLa === panaLa;
          return (
            <li key={s.eticheta}>
              <Link
                href={`/statistici?${adresa(s.deLa, s.panaLa)}`}
                aria-current={activa ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold ${
                  activa ? "bg-maro text-piersica" : "bg-insigna text-cenusiu"
                }`}
              >
                {s.eticheta}
              </Link>
            </li>
          );
        })}
      </ul>

      <details className="mt-1">
        <summary className="min-h-11 cursor-pointer text-sm">
          {grupe.length > 1 ? "Altă perioadă sau o grupă" : "Altă perioadă"}
        </summary>
        {/* `key`: la o scurtătură câmpurile trebuie să ia datele cele noi. */}
        <form
          key={adresa(deLa, panaLa)}
          action="/statistici"
          className="flex flex-col gap-3 pt-1 pb-2"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="eticheta" htmlFor="deLa">
                De la
              </label>
              <CampData id="deLa" name="deLa" defaultValue={deLa} />
            </div>
            <div>
              <label className="eticheta" htmlFor="panaLa">
                Până la
              </label>
              <CampData id="panaLa" name="panaLa" defaultValue={panaLa} />
            </div>
          </div>
          {grupe.length > 1 && (
            <div>
              <label className="eticheta" htmlFor="grupa">
                Grupa
              </label>
              <select
                id="grupa"
                name="grupa"
                className="camp"
                defaultValue={grupaAleasa ?? ""}
              >
                <option value="">toate grupele</option>
                {grupe.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nume}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button type="submit" className="buton buton-principal">
            Arată
          </button>
        </form>
      </details>

      <a href={`/api/export/statistici?${adresa(deLa, panaLa)}`} className="link">
        Descarcă în Excel
      </a>
    </section>
  );
}

/** „2026-09-01" cu -1 dă „2025-09-01". */
function mutaAnul(data: string, cu: number): string {
  return `${Number(data.slice(0, 4)) + cu}${data.slice(4)}`;
}
