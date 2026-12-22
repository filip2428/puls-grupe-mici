import Link from "next/link";

import { CapPagina, CAPURI } from "@/componente/CapPagina";
import { Icoana } from "@/componente/Icoane";
import { ceruteLider } from "@/lib/auth/sesiune";
import { grupeAccesibile, type GrupaAccesibila } from "@/lib/interogari/acces";
import { prezentaPeZile } from "@/lib/interogari/grupe";
import { intalnirileCuTotiDin } from "@/lib/interogari/prezenta-eveniment";
import { serileDeGrupe } from "@/lib/interogari/seri-grupe";
import {
  rezumatGrupe,
  type RezumatGrupaAdmin,
} from "@/lib/interogari/statistici";
import {
  adaugaZile,
  dataAzi,
  dataLunga,
  dataScurta,
  ziuaPeScurt,
} from "@/lib/util/date";

export const metadata = { title: "Grupele mele · Puls" };
export const viewport = { themeColor: "#6ed0d3" };

export default async function PaginaGrupe() {
  const lider = await ceruteLider();
  const esteAdmin = lider.rol === "admin";
  const azi = dataAzi();
  // Seara de azi sau, dacă azi nu e, ultima dinainte.
  const [grupe, [seara = null]] = await Promise.all([
    grupeAccesibile(lider),
    serileDeGrupe(azi, 1),
  ]);

  const [rezumate, prezentaSerii, cuTotiAzi] = await Promise.all([
    rezumatGrupe({ ids: grupe.map((g) => g.id) }),
    prezentaPeZile(
      grupe.map((g) => g.id),
      seara ? [seara] : [],
    ),
    intalnirileCuTotiDin(azi),
  ]);
  const dupaId = new Map(rezumate.map((r) => [r.grupaId, r]));
  const nemarcatiLa = (grupaId: number) => {
    const p = prezentaSerii.get(`${grupaId}:${seara}`);
    if (!p) return null;
    // La o seară mai veche, cine s-a mutat între timp la grupă ar părea uitat.
    return seara && seara >= adaugaZile(azi, -7) ? p.nemarcati : 0;
  };

  /*
    Un lider are o singură grupă a lui și, cel mult, ține locul la altele.
    Le ținem despărțite pe ecran: ce e al tău sus, ce e împrumutat dedesubt,
    cu chenar punctat și cu data până când. Altfel, într-o listă la rând, a
    treia săptămână de înlocuire arată exact ca grupa ta.
  */
  const aleMele = grupe.filter((g) => !g.prinInlocuire);
  const inlocuiri = grupe.filter((g) => g.prinInlocuire);

  return (
    <>
      <CapPagina {...CAPURI["/grupe"]}>
        {/* Ziua de azi, sus: prezența de azi e motivul pentru care deschizi aplicația. */}
        <p className="mb-2 pr-32 font-subtitlu text-sm font-bold first-letter:uppercase">
          {dataLunga(azi)}
        </p>
        <h1 className="titlu-pagina min-h-[2.08em] max-w-[5.5em]">
          {esteAdmin
            ? "Toate grupele"
            : aleMele.length === 1
              ? "Grupa mea"
              : "Grupele mele"}
        </h1>
      </CapPagina>

      {/* Marginea din dreapta lasă loc piciorului care atârnă din capul paginii. */}
      <div className="mt-2 mb-5 min-h-20 pr-28">
        <p className="text-sm text-cenusiu">
          {esteAdmin
            ? "Alege grupa ca să faci prezența sau să vezi istoricul."
            : aleMele.length === 0 && inlocuiri.length > 0
              ? "Deocamdată ții doar locul altcuiva."
              : "Alege grupa ca să faci prezența sau să vezi istoricul."}
        </p>

        {/* Drumul scurt către cifrele pe o perioadă - un an bisericesc, de obicei. */}
        {grupe.length > 0 && (
          <Link
            href="/statistici"
            className="buton buton-secundar buton-mic mt-3"
          >
            <Icoana nume="grafic" marime={16} />
            Statistici pe o perioadă
          </Link>
        )}
      </div>

      {/*
        În ziua unei întâlniri cu toți, drumul spre prezența ei stă primul:
        liderul care deschide aplicația la ușă n-are timp să caute prin
        calendar, iar prezența pe grupă nu e ce trebuie în seara aia.
      */}
      {cuTotiAzi.map((e) => (
        <section
          key={e.id}
          className="card mb-4 flex flex-col gap-3 bg-portocaliu p-4 text-maro-inchis"
        >
          <div>
            <p className="font-subtitlu text-sm font-bold">
              Azi, toți împreună{e.ora ? `, la ora ${e.ora}` : ""}
            </p>
            <h2 className="cifra mt-1 text-2xl text-maro-inchis">{e.titlu}</h2>
            <p className="mt-1 text-sm">
              {e.veniti > 0
                ? `${e.veniti} au venit până acum.`
                : "Prezența se face pe întâlnire, nu pe grupe."}
            </p>
          </div>
          <Link
            href={`/calendar/${e.id}/prezenta`}
            className="buton buton-maro"
          >
            <Icoana nume="bifa" marime={18} grosime={2.2} />
            {e.veniti > 0 ? "Continuă prezența" : "Fă prezența la întâlnire"}
          </Link>
        </section>
      ))}

      {grupe.length === 0 && (
        <div className="card p-5 text-sm">
          Nu ești repartizat încă la nicio grupă. Vorbește cu coordonatorul
          lucrării.
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {aleMele.map((g) => (
          <CardGrupa
            key={g.id}
            grupa={g}
            rezumat={dupaId.get(g.id)}
            nemarcati={nemarcatiLa(g.id)}
            seara={seara}
            azi={azi}
          />
        ))}
      </ul>

      {inlocuiri.length > 0 && (
        <section className="mt-7">
          <h2 className="titlu-sectiune">Ții locul la</h2>
          <p className="mt-1 mb-3 text-xs text-cenusiu">
            Nu sunt grupele tale. Cât ține înlocuirea poți face prezența și
            vedea istoricul, exact ca liderul lor - se va vedea că ai completat
            tu.
          </p>
          <ul className="flex flex-col gap-3">
            {inlocuiri.map((g) => (
              <CardGrupa
                key={g.id}
                grupa={g}
                rezumat={dupaId.get(g.id)}
                nemarcati={nemarcatiLa(g.id)}
                seara={seara}
                azi={azi}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Un card de grupă din listă. Punctat, dacă e o grupă la care doar ții locul. */
function CardGrupa({
  grupa: g,
  rezumat: r,
  nemarcati,
  seara,
  azi,
}: {
  grupa: GrupaAccesibila;
  rezumat: RezumatGrupaAdmin | undefined;
  /** Câți n-au bifă în seara aia: 0 = prezența e făcută, `null` = nici începută. */
  nemarcati: number | null;
  /** Ultima seară pe grupe mici din calendar; null = niciuna încă. */
  seara: string | null;
  azi: string;
}) {
  return (
    <li
      className={`card overflow-hidden ${
        g.prinInlocuire ? "border-dashed border-portocaliu bg-hartie" : ""
      }`}
    >
      <Link href={`/grupe/${g.id}`} className="block p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="titlu-sectiune truncate text-xl">
                {g.nume}
              </h2>
              {g.prinInlocuire && (
                <span className="rounded-md bg-turcoaz-pal px-2 py-0.5 text-[11px] font-semibold text-maro">
                  până {dataScurta(g.inlocuirePanaLa!)}
                </span>
              )}
              {!g.activa && (
                <span className="rounded-md bg-insigna px-2 py-0.5 text-[11px] font-semibold text-cenusiu">
                  inactivă
                </span>
              )}
            </div>
            {(g.oraIntalnire || g.locatie) && (
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-cenusiu">
                {g.oraIntalnire && (
                  <span className="flex items-center gap-1">
                    <Icoana nume="ceas" marime={15} />
                    ora {g.oraIntalnire}
                  </span>
                )}
                {g.locatie && (
                  <span className="flex min-w-0 items-center gap-1">
                    <Icoana nume="loc" marime={15} />
                    <span className="truncate">{g.locatie}</span>
                  </span>
                )}
              </p>
            )}
          </div>

          {r?.alerte ? (
            <span
              className="flex shrink-0 items-center gap-1 rounded-md bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"
              title="Pulsiști care au lipsit de mai multe ori la rând"
            >
              <Icoana nume="alerta" marime={14} grosime={2.2} />
              {r.alerte} de căutat
            </span>
          ) : (
            <Icoana
              nume="inainte"
              marime={20}
              className="mt-1 shrink-0 text-portocaliu"
            />
          )}
        </div>

        {/* Cifrele grupei, mari, ca să le prinzi dintr-o privire. */}
        <dl className="mt-4 grid grid-cols-[auto_auto_1fr] gap-x-6">
          <Cifra valoare={String(r?.membriActivi ?? 0)} eticheta="pulsiști" />
          <Cifra
            valoare={
              r?.mediePrezenta !== null && r?.mediePrezenta !== undefined
                ? `${r.mediePrezenta}%`
                : "–"
            }
            eticheta="prezență medie"
          />
          <Cifra
            valoare={r?.ultimaIntalnire ? dataScurta(r.ultimaIntalnire) : "–"}
            eticheta={
              r?.ultimaIntalnire && r.prezentiUltima !== null
                ? `ultima · ${r.prezentiUltima} prezenți`
                : "ultima întâlnire"
            }
          />
        </dl>
      </Link>

      {seara && (
        <div className="px-4 pb-4">
          <Link
            href={`/grupe/${g.id}/prezenta?data=${seara}`}
            className={`buton w-full ${nemarcati === 0 ? "buton-secundar" : "buton-principal"}`}
          >
            <Icoana nume="bifa" marime={18} grosime={2.1} />
            {nemarcati === null
              ? `Fă prezența de ${ziuaPeScurt(seara, azi)}`
              : nemarcati === 0
                ? `Prezența de ${ziuaPeScurt(seara, azi)} e făcută`
                : `Termină prezența: ${nemarcati} ${nemarcati === 1 ? "rămas" : "rămași"}`}
          </Link>
        </div>
      )}
    </li>
  );
}

/** O cifră din rândul de sub numele grupei: valoarea mare, eticheta dedesubt. */
function Cifra({ valoare, eticheta }: { valoare: string; eticheta: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dt className="text-xs leading-snug text-cenusiu">{eticheta}</dt>
      <dd className="cifra truncate text-[1.375rem]">{valoare}</dd>
    </div>
  );
}
