import { Rand, Tabel, cuVirgula, laSuta } from "@/componente/statistici/Comune";
import type { raportCitire } from "@/lib/interogari/citire";
import type { StatisticiPerioada } from "@/lib/interogari/perioada";
import type { StatisticiCuToti } from "@/lib/interogari/prezenta-eveniment";
import { dataScurta } from "@/lib/util/date";

/**
 * Tot ce e pe câte o grupă mică, strâns la un loc și închis.
 *
 * Întrebarea obișnuită e cum merge Puls; cum merge o grupă anume se caută mai
 * rar. Aici se numără foi de prezență, câte una pe grupă și pe seară, deci nu
 * folosim cuvântul „întâlniri": s-ar confunda cu serile de sus.
 */
export function PeGrupeMici({
  s,
  cuToti,
  citire,
}: {
  s: StatisticiPerioada;
  cuToti: StatisticiCuToti;
  citire: Awaited<ReturnType<typeof raportCitire>>;
}) {
  if (s.peGrupe.length === 0 && cuToti.peGrupe.length === 0 && !citire.arePlan) {
    return null;
  }

  return (
    <details>
      <summary className="card min-h-14 cursor-pointer justify-between px-4 py-3">
        <span>
          <span className="block text-xl">Pe grupe mici</span>
          <span className="block font-sans text-sm font-normal text-cenusiu">
            Fiecare grupă în parte: prezența, întâlnirile cu toți, cititul.
          </span>
        </span>
      </summary>

      <div className="mt-5 flex flex-col gap-5">
        <Tabel
          titlu="Prezența pe grupe"
          explicatie="Foi = de câte ori a făcut grupa prezența. Media = câți membri vin la grupă într-o seară. Procentele sunt doar pe membri."
          capete={["Grupa", "Foi", "Membri", "Musafiri", "Media", "%"]}
          randuri={s.peGrupe.map((g) => [
            g.nume,
            g.intalniri,
            g.membri,
            g.musafiri,
            cuVirgula(g.prezentiInMedie),
            laSuta(g.procent),
          ])}
        />

        {s.rezumat.intalniri > 0 && (
          <section className="card p-4">
            <h2 className="mb-1 titlu-sectiune">Foile de prezență, la un loc</h2>
            <dl className="flex flex-col divide-y divide-linie text-sm">
              <Rand cheie="Foi completate" valoare={s.rezumat.intalniri} />
              <Rand cheie="Bife „prezent”" valoare={s.rezumat.prezente} />
              <Rand cheie="Bife „a anunțat”" valoare={s.rezumat.anuntate} />
              <Rand cheie="Bife „absent”" valoare={s.rezumat.absente} />
            </dl>
          </section>
        )}

        <Tabel
          titlu="La întâlnirile cu toți"
          explicatie="Cât din fiecare grupă vine și la întâlnirile cu toți. Doar membrii, pe grupa lor de acum."
          capete={["Grupa", "Membri", "Media", "%"]}
          randuri={cuToti.peGrupe.map((g) => [
            g.nume,
            g.membri,
            cuVirgula(g.venitiInMedie),
            laSuta(g.procent),
          ])}
        />

        {citire.arePlan && (
          <Tabel
            titlu="Cititul pe grupe"
            explicatie="Media = cât la sută din zilele cerute din plan a citit, în medie, un pulsist al grupei."
            capete={["Grupa", "Media", "La zi", "Puțin", "Mult", "Bifat până la"]}
            randuri={citire.peGrupe.map((g) => [
              g.nume,
              laSuta(g.procentMediu),
              g.laZi,
              g.putin,
              g.mult,
              g.completatPanaLa ? dataScurta(g.completatPanaLa) : "niciodată",
            ])}
          />
        )}
      </div>
    </details>
  );
}
