import Link from "next/link";
import { notFound } from "next/navigation";

import { FoaiePrezenta } from "@/componente/FoaiePrezenta";
import { Icoana } from "@/componente/Icoane";
import { ceruteLider } from "@/lib/auth/sesiune";
import { verificaAccesGrupa } from "@/lib/interogari/acces";
import { absentiiNeanuntati } from "@/lib/interogari/anunt-parinti";
import { grupa as iaGrupa } from "@/lib/interogari/grupe";
import { foaiaDePrezenta } from "@/lib/interogari/prezenta";
import { intalnirileCuTotiDin } from "@/lib/interogari/prezenta-eveniment";
import { eSearaDeGrupe, serileDeGrupe } from "@/lib/interogari/seri-grupe";
import { dataAzi, dataLunga, esteDataValida, ziuaPeScurt } from "@/lib/util/date";
import { stergeIntalnirea } from "./actions";

export default async function PaginaPrezenta({
  params,
  searchParams,
}: PageProps<"/grupe/[id]/prezenta">) {
  const { id } = await params;
  const cautare = await searchParams;
  const grupaId = Number(id);
  if (!Number.isInteger(grupaId)) notFound();

  const lider = await ceruteLider();
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) notFound();

  const g = await iaGrupa(grupaId);
  if (!g) notFound();

  const cerut = typeof cautare.data === "string" ? cautare.data : "";
  const azi = dataAzi();
  const serile = await serileDeGrupe(azi, 3);
  const data = esteDataValida(cerut) ? cerut : (serile[0] ?? azi);
  const [foaie, absenti, inCalendar, cuToti] = await Promise.all([
    foaiaDePrezenta(grupaId, data),
    absentiiNeanuntati(grupaId, data),
    eSearaDeGrupe(data),
    intalnirileCuTotiDin(data),
  ]);
  const deAnuntat = absenti.filter((a) => !a.anuntat).length;
  const inViitor = data > azi;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href={`/grupe/${grupaId}`} className="inapoi">
          {g.nume}
        </Link>
        <h1 className="titlu-pagina">Prezența</h1>
        <p className="text-sm text-cenusiu">{dataLunga(data)}</p>
        {acces.prinInlocuire && (
          <p className="mt-2 rounded-xl bg-turcoaz-pal px-3 py-2 text-xs">
            Completezi ca înlocuitor - se va vedea că prezența a fost făcută de tine.
          </p>
        )}
      </div>

      {inViitor ? (
        <div className="card p-5 text-sm text-cenusiu">
          Ziua asta nu a venit încă. Prezența se face în ziua întâlnirii sau
          după.
        </div>
      ) : !inCalendar && foaie.intalnireId === null ? (
        <div className="card flex flex-col gap-3 p-5">
          <p className="font-bold">
            Nu e seară pe grupe mici {data === azi ? "azi" : "în ziua asta"}.
          </p>
          <p className="text-sm text-cenusiu">
            Prezența se face doar la serile din calendar.
            {serile.length > 0 ? " Alege seara pentru care o faci:" : ""}
          </p>
          {cuToti.map((e) => (
            <Link
              key={e.id}
              href={`/calendar/${e.id}/prezenta`}
              className="buton buton-secundar"
            >
              {e.titlu}, cu toți
            </Link>
          ))}
          {serile.map((s, i) => (
            <Link
              key={s}
              href={`/grupe/${grupaId}/prezenta?data=${s}`}
              className={`buton ${i === 0 ? "buton-principal" : "buton-secundar"}`}
            >
              Prezența de {ziuaPeScurt(s, azi)}
            </Link>
          ))}
          <p className="text-sm text-cenusiu">
            {lider.rol === "admin" ? (
              <>
                Lipsește o seară?{" "}
                <Link
                  href={`/calendar?luna=${data.slice(0, 7)}&zi=${data}`}
                  className="link-text"
                >
                  Trece-o în calendar
                </Link>{" "}
                ca „pe grupe mici”.
              </>
            ) : (
              "Dacă lipsește o seară, spune-i coordonatorului s-o treacă în calendar."
            )}
          </p>
        </div>
      ) : (
        <>
          {!inCalendar && (
            <p className="rounded-xl bg-turcoaz-pal px-3 py-2 text-sm">
              Ziua asta nu e în calendar ca seară pe grupe mici. Dacă ai greșit
              ziua, șterge prezența de mai jos și fă-o la seara potrivită.
            </p>
          )}
          {/* `key`: altă zi e altă foaie, nu aceeași cu bifele rămase pe ea. */}
          <FoaiePrezenta
            key={data}
            grupaId={grupaId}
            grupaNume={g.nume}
            data={data}
            dataScrisa={dataLunga(data)}
            membri={foaie.membri.map((m) => ({ id: m.id, nume: m.nume }))}
            musafiriInitiali={foaie.musafiri.map((m) => ({
              id: m.id,
              nume: m.nume,
            }))}
            stariInitiale={foaie.stari}
            subiectInitial={foaie.subiect}
            notaInitiala={foaie.nota}
          />

          {/* Loc sub foaie, ca bara de jos să nu acopere nimic. */}
          <div className="mb-32 flex flex-col gap-3">
            {absenti.length > 0 && (
              <Link
                href={`/grupe/${grupaId}/prezenta/parinti?data=${data}`}
                className="card flex min-h-14 items-center gap-3 p-4"
              >
                <Icoana nume="mesaj" marime={22} className="shrink-0 text-portocaliu" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">Anunță părinții</span>
                  <span className="block text-sm text-cenusiu">
                    {deAnuntat === 0
                      ? "Toți părinții absenților sunt anunțați."
                      : deAnuntat === 1
                        ? "Un absent n-a anunțat că lipsește."
                        : `${deAnuntat} absenți n-au anunțat că lipsesc.`}
                  </span>
                </span>
                <Icoana nume="inainte" marime={18} className="shrink-0 text-cenusiu" />
              </Link>
            )}
            {foaie.intalnireId !== null && (
              <details className="card bg-red-50 p-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-red-800">
                  Șterge prezența de la această dată
                </summary>
                <form
                  action={stergeIntalnirea.bind(null, grupaId, data)}
                  className="pt-2"
                >
                  <p className="mb-3 text-xs text-red-800/90">
                    Dispar toate bifele de pe {dataLunga(data)}, plus subiectul și
                    nota zilei. Pulsiștii și musafirii rămân neatinși - poți
                    reface prezența oricând. Bun dacă ai completat-o din greșeală
                    pe altă dată.
                  </p>
                  <button type="submit" className="buton bg-red-700 text-white">
                    Șterge prezența zilei
                  </button>
                </form>
              </details>
            )}
          </div>
        </>
      )}
    </div>
  );
}
