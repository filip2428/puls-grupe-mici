import Link from "next/link";

import { CapPagina, CAPURI } from "@/componente/CapPagina";
import {
  FormularEchipaNoua,
  FormularProgramareEditare,
  FormularProgramareNoua,
} from "@/componente/AdminSlujiri";
import { Icoana } from "@/componente/Icoane";
import { RandProgramare } from "@/componente/RandProgramare";
import { TitluSectiune } from "@/componente/TitluSectiune";
import { ceruteLider } from "@/lib/auth/sesiune";
import { grupeAccesibile } from "@/lib/interogari/acces";
import { listaLideri, toateGrupele } from "@/lib/interogari/lideri";
import {
  grupeFaraProgramare,
  listaEchipe,
  programariPentruLider,
} from "@/lib/interogari/slujiri";
import { dataAzi } from "@/lib/util/date";
import { stergeProgramare } from "./actions";

export const metadata = { title: "Slujiri · Puls" };
export const viewport = { themeColor: "#6ed0d3" };

export default async function PaginaSlujiri() {
  const lider = await ceruteLider();
  const esteAdmin = lider.rol === "admin";

  const grupeleMele = await grupeAccesibile(lider);
  const [echipe, urmatoarele] = await Promise.all([
    listaEchipe(),
    programariPentruLider({
      esteAdmin,
      liderId: lider.id,
      grupaIds: grupeleMele.map((g) => g.id),
      limita: 25,
    }),
  ]);

  const [toateGrupeleLista, toti, faraProgramare] = esteAdmin
    ? await Promise.all([toateGrupele(), listaLideri(), grupeFaraProgramare()])
    : [[], [], []];

  const azi = dataAzi();

  // Aceleași liste în toate formularele de programare de pe pagină.
  const grupeDeAles = toateGrupeleLista
    .filter((g) => g.activa)
    .map((g) => ({ id: g.id, nume: g.nume }));
  const echipeDeAles = echipe
    .filter((e) => e.activa)
    .map((e) => ({ id: e.id, nume: e.nume }));

  return (
    <div className="flex flex-col gap-5">
      <CapPagina {...CAPURI["/slujiri"]}>
        <h1 className="titlu-pagina">Slujiri</h1>
        <p className="max-w-[14rem] text-sm font-semibold sm:max-w-md">
          {esteAdmin
            ? "Calendarul slujirilor și locurile în care sunt implicați pulsiștii."
            : "Când slujește grupa ta și unde slujesc pulsiștii tăi."}
        </p>
      </CapPagina>

      {/* Ce urmează */}
      <section className="card p-4">
        <TitluSectiune icoana="calendar" className="mb-2">
          Ce urmează
        </TitluSectiune>
        {urmatoarele.length === 0 ? (
          <p className="text-sm text-cenusiu">
            {esteAdmin
              ? "Nu e nimic în calendar. Adaugă mai jos prima slujire."
              : "Grupa ta nu e programată la nimic deocamdată."}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-linie">
            {urmatoarele.map((p) => (
              <li key={p.id} className="py-3">
                <RandProgramare programare={p} azi={azi} poateFacePrezenta />
                {esteAdmin && (
                  <details className="mt-2">
                    <summary className="min-h-9 cursor-pointer py-1 text-xs text-maro">
                      modifică
                    </summary>
                    <div className="pt-2">
                      <FormularProgramareEditare
                        programareId={p.id}
                        grupe={grupeDeAles}
                        echipe={echipeDeAles}
                        initial={{
                          data: p.data,
                          titlu: p.titlu,
                          ora: p.ora,
                          locatie: p.locatie,
                          detalii: p.detalii,
                          grupaIds: p.grupe.map((g) => g.id),
                          echipaId: p.echipaId,
                        }}
                      />
                      <form
                        action={stergeProgramare.bind(null, p.id)}
                        className="mt-3 border-t border-linie pt-3"
                      >
                        <button
                          type="submit"
                          className="text-xs text-red-700 underline"
                        >
                          scoate din calendar
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Echipele */}
      <section className="card p-4">
        <TitluSectiune icoana="slujiri" className="mb-1">
          Locuri de slujire
        </TitluSectiune>
        <p className="mb-3 text-xs text-cenusiu">
          Harvest Kids, cafeneaua, laudă... Intră într-unul ca să vezi cine slujește acolo.
        </p>

        {echipe.length === 0 ? (
          <p className="text-sm text-cenusiu">
            Nu e creat niciun loc de slujire încă.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-linie">
            {echipe.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/slujiri/${e.id}`}
                  className="flex min-h-11 items-center gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {e.nume}
                      {!e.activa && (
                        <span className="ml-2 text-xs text-cenusiu">arhivată</span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-cenusiu">
                      {e.cati} {e.cati === 1 ? "pulsist" : "pulsiști"}
                      {e.lideri.length > 0
                        ? ` · ${e.lideri.map((l) => l.nume).join(", ")}`
                        : ""}
                      {e.descriere ? ` · ${e.descriere}` : ""}
                    </span>
                  </div>
                  <Icoana
                    nume="inainte"
                    marime={18}
                    className="shrink-0 text-cenusiu"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {esteAdmin && (
        <>
          {faraProgramare.length > 0 && (
            <section className="card bg-turcoaz-pal p-4">
              <h2 className="titlu-sectiune">Grupe neprogramate</h2>
              <p className="mt-1 text-xs text-maro/80">
                N-au nimic în calendar de acum înainte:{" "}
                {faraProgramare.map((g) => g.nume).join(", ")}.
              </p>
            </section>
          )}

          <section className="card p-4">
            <details>
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-maro">
                + Programează o slujire
              </summary>
              <div className="pt-2">
                <FormularProgramareNoua
                  grupe={grupeDeAles}
                  echipe={echipeDeAles}
                  azi={azi}
                />
              </div>
            </details>
          </section>

          <section className="card p-4">
            <details>
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-maro">
                + Adaugă un loc de slujire
              </summary>
              <div className="pt-2">
                <FormularEchipaNoua
                  lideri={toti
                    .filter((l) => l.activ)
                    .map((l) => ({ id: l.id, nume: l.nume }))}
                />
              </div>
            </details>
          </section>
        </>
      )}
    </div>
  );
}
