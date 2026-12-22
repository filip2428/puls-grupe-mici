import { Caseta, ListaOameni, laSuta } from "@/componente/statistici/Comune";
import { CULORI_STARE, PRAG_PUTIN_IN_URMA } from "@/lib/citire";
import type { raportCitire } from "@/lib/interogari/citire";
import { dataScurta } from "@/lib/util/date";

/**
 * Cititul Bibliei. Nu ține de perioada aleasă mai sus: e mereu socotit față
 * de plan, de la începutul lui până unde au completat liderii.
 */
export function SectiuneCitire({
  raport,
}: {
  raport: Awaited<ReturnType<typeof raportCitire>>;
}) {
  const { total, evolutie, multInUrma } = raport;
  const maxim = Math.max(1, ...evolutie.map((e) => e.laZi + e.putin + e.mult));

  return (
    <>
      <section className="card p-4">
        <h2 className="titlu-sectiune">Cititul Bibliei</h2>
        <p className="mb-3 text-xs text-cenusiu">
          Față de planul de citire, până unde au bifat liderii. Nu depinde de
          perioada aleasă mai sus.
          {raport.portiuneaDeAzi
            ? ` Planul de azi: ${raport.portiuneaDeAzi.portiune}.`
            : ""}
        </p>
        <div className="cifre grid-cols-2 rounded-xl border border-linie sm:grid-cols-4">
          <Caseta
            valoare={laSuta(total.procentMediu)}
            eticheta="citit în medie"
          />
          <Caseta valoare={String(total.laZi)} eticheta="la zi" />
          <Caseta
            valoare={String(total.putin)}
            eticheta={`puțin în urmă (1–${PRAG_PUTIN_IN_URMA} zile)`}
          />
          <Caseta
            valoare={String(total.mult)}
            eticheta={`mult în urmă (peste ${PRAG_PUTIN_IN_URMA} zile)`}
          />
        </div>
        {total.necompletat > 0 && (
          <p className="mt-3 text-xs text-cenusiu">
            La încă {total.necompletat}{" "}
            {total.necompletat === 1 ? "pulsist" : "pulsiști"} liderii n-au
            bifat deloc cititul, deci nu se știe unde sunt.
          </p>
        )}
      </section>

      {evolutie.length > 0 && (
        <section className="card p-4">
          <h2 className="titlu-sectiune">Cititul pe săptămâni</h2>
          <p className="mb-4 text-xs text-cenusiu">
            Cum stăteau pulsiștii la sfârșitul fiecărei săptămâni. Intră doar
            grupele care au bifat săptămâna întreagă.
          </p>
          <ul className="flex h-32 items-end gap-2">
            {evolutie.map((e) => {
              const cati = e.laZi + e.putin + e.mult;
              const inaltime = (n: number) => `${(n / maxim) * 100}%`;
              return (
                <li
                  key={e.panaLa}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  title={`${e.laZi} la zi · ${e.putin} puțin în urmă · ${e.mult} mult în urmă`}
                >
                  <span className="text-[11px] font-semibold text-maro">
                    {cati > 0 ? `${Math.round((e.laZi / cati) * 100)}%` : ""}
                  </span>
                  <div className="flex w-full flex-1 flex-col justify-end overflow-hidden rounded-t">
                    <div className="bg-maro" style={{ height: inaltime(e.mult) }} />
                    <div className="bg-portocaliu" style={{ height: inaltime(e.putin) }} />
                    <div className="bg-turcoaz" style={{ height: inaltime(e.laZi) }} />
                  </div>
                  <span className="text-[11px] text-cenusiu">{dataScurta(e.panaLa)}</span>
                </li>
              );
            })}
          </ul>
          <ul className="mt-3 flex flex-wrap gap-3 text-xs text-cenusiu">
            <li className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-turcoaz" /> la zi
            </li>
            <li className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-portocaliu" /> puțin în urmă
            </li>
            <li className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-maro" /> mult în urmă
            </li>
          </ul>
          <p className="mt-2 text-xs text-cenusiu">
            Procentul de deasupra = câți erau la zi.
          </p>
        </section>
      )}

      <ListaOameni
        titlu="Mult în urmă cu cititul"
        explicatie={`Mai mult de ${PRAG_PUTIN_IN_URMA} zile din plan necitite. Poate au nevoie de un imbold, sau de un plan de recuperare.`}
        oameni={multInUrma.map((o) => ({
          membruId: o.membruId,
          nume: o.nume,
          detaliu: `${o.grupa} · ${o.avans.citite} din ${o.avans.asteptate} zile din plan`,
          dreapta: (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${CULORI_STARE.mult}`}
            >
              {o.avans.inUrma} zile în urmă
            </span>
          ),
        }))}
        accent
      />
    </>
  );
}
