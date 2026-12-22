import { eq } from "drizzle-orm";
import Link from "next/link";

import { FormularNou, LeagaFormular } from "@/componente/formular/ListaFormulare";
import { InsignaStare } from "@/componente/formular/StareFormular";
import { Icoana } from "@/componente/Icoane";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { db } from "@/lib/db";
import { evenimente } from "@/lib/db/schema";
import { listaFormularelor } from "@/lib/interogari/formulare";
import { dataDinMoment, dataNumerica } from "@/lib/util/date";

export const metadata = { title: "Formulare · Puls" };

/**
 * Formularele lucrării. Din calendar se ajunge aici cu `?intalnire=…`, ca
 * formularul nou să fie legat din start de seara lui.
 */
export default async function PaginaFormulare({
  searchParams,
}: PageProps<"/admin/formulare">) {
  await ceruteAdmin();
  const cerut = Number((await searchParams).intalnire);

  const [lista, [intalnire]] = await Promise.all([
    listaFormularelor(),
    Number.isInteger(cerut) && cerut > 0
      ? db
          .select({ id: evenimente.id, titlu: evenimente.titlu, data: evenimente.data })
          .from(evenimente)
          .where(eq(evenimente.id, cerut))
      : Promise.resolve([]),
  ]);

  const deLegat = intalnire
    ? lista
        .filter((f) => f.evenimentId !== intalnire.id)
        .map((f) => ({
          id: f.id,
          nume: [
            f.titlu || "Fără titlu",
            f.dataEveniment
              ? `acum la ${dataNumerica(f.dataEveniment)}`
              : `făcut pe ${dataNumerica(dataDinMoment(f.creatLa))}`,
          ].join(" · "),
        }))
    : [];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/admin" className="inapoi">
          Administrare
        </Link>
        <h1 className="titlu-pagina">Formulare</h1>
        <p className="text-sm text-cenusiu">
          Înscrieri și feedback, completate de pe un link, fără cont. Răspunsurile
          vin direct aici.
        </p>
      </div>

      <section className="card p-4">
        <h2 className="titlu-sectiune">
          {intalnire
            ? `Formular pentru ${intalnire.titlu}, ${dataNumerica(intalnire.data)}`
            : "Formular nou"}
        </h2>
        <p className="mt-0.5 mb-3 text-sm text-cenusiu">
          Pornești de la un model și schimbi în el orice vrei.
        </p>
        <FormularNou evenimentId={intalnire?.id ?? null} />
        {intalnire && deLegat.length > 0 && (
          <LeagaFormular evenimentId={intalnire.id} formulare={deLegat} />
        )}
      </section>

      <section className="card p-4">
        <h2 className="titlu-sectiune">Formularele tale</h2>
        {lista.length === 0 ? (
          <p className="mt-1 text-sm text-cenusiu">
            Încă niciunul. Alege mai sus un model și schimbă-l cum vrei.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-linie">
            {lista.map((f) => (
              <li key={f.id}>
                <Link
                  href={`/admin/formulare/${f.id}`}
                  className="flex min-h-14 items-center gap-3 py-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="font-bold [overflow-wrap:anywhere]">
                        {f.titlu || "Fără titlu"}
                      </span>
                      <InsignaStare stare={f.stare} inchis={f.inchis} />
                    </span>
                    <span className="block text-sm text-cenusiu">
                      {[
                        f.dataEveniment
                          ? `pentru ${dataNumerica(f.dataEveniment)}`
                          : `făcut pe ${dataNumerica(dataDinMoment(f.creatLa))}`,
                        f.raspunsuri === 1 ? "un răspuns" : `${f.raspunsuri} răspunsuri`,
                        f.persoane > f.raspunsuri ? `${f.persoane} persoane` : "",
                        f.inscrieriNoi === 1
                          ? "o înscriere nouă"
                          : f.inscrieriNoi > 1
                            ? `${f.inscrieriNoi} înscrieri noi`
                            : "",
                        f.deLamurit > 0 ? `${f.deLamurit} de lămurit` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <Icoana nume="inainte" marime={18} className="shrink-0 text-cenusiu" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
