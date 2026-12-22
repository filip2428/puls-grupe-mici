import Link from "next/link";

import { Icoana } from "@/componente/Icoane";
import { InsignaBiserica } from "@/componente/InsignaBiserica";
import { InsignaBotez } from "@/componente/InsignaBotez";
import { ceruteLider } from "@/lib/auth/sesiune";
import { grupeAccesibile, vedeTotiPulsistii } from "@/lib/interogari/acces";
import { toateGrupele } from "@/lib/interogari/lideri";
import {
  cautaPulsisti,
  filtruDinParametri,
  type FiltruPulsisti,
} from "@/lib/interogari/pulsisti";
import {
  BISERICI,
  BOTEZ,
  CLASE,
  FARA_GRUPA,
  etichetaClasa,
  etichetaClasaScurta,
  etichetaSex,
} from "@/lib/util/etichete";

export const metadata = { title: "Pulsiști · Puls" };

export default async function PaginaPulsisti({
  searchParams,
}: PageProps<"/pulsisti">) {
  const lider = await ceruteLider();
  const parametri = await searchParams;
  const filtru = filtruDinParametri(parametri);

  /*
    Cine n-are vedere peste toți rămâne la grupele lui. Filtrul de grupă arată
    exact grupele ai căror pulsiști îi are în listă - altfel ar fi acolo o
    grupă care nu întoarce niciodată pe nimeni.
  */
  const vedeTot = vedeTotiPulsistii(lider);
  let grupe: { id: number; nume: string }[];
  if (vedeTot) {
    grupe = await toateGrupele();
  } else {
    const aleMele = await grupeAccesibile(lider);
    filtru.grupePermise = aleMele.map((g) => g.id);
    grupe = aleMele;
  }

  const lista = await cautaPulsisti(filtru);
  const membriNr = lista.filter((a) => a.status === "membru").length;
  const musafiriNr = lista.length - membriNr;

  const adresaExport = `/api/export/pulsisti?${sirDeParametri(filtru)}`;
  const areFiltre =
    !!filtru.q ||
    !!filtru.grupaId ||
    !!filtru.faraGrupa ||
    !!filtru.status ||
    !!filtru.sex ||
    !!filtru.clasa ||
    !!filtru.biserica ||
    !!filtru.botez ||
    filtru.varstaMin !== undefined ||
    filtru.varstaMax !== undefined ||
    (filtru.activi ?? "activi") !== "activi";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="titlu-pagina">Pulsiști</h1>
          <p className="text-sm text-cenusiu">
            <span className="font-semibold text-maro tabular-nums">
              {lista.length}
            </span>{" "}
            {lista.length === 1 ? "pulsist" : "pulsiști"}
            {musafiriNr > 0 && ` · ${membriNr} membri, ${musafiriNr} musafiri`}
            {!vedeTot && " · din grupele tale"}
          </p>
        </div>
        <a
          href={adresaExport}
          className="buton buton-secundar buton-mic shrink-0"
          aria-label="Descarcă lista în Excel"
        >
          <Icoana nume="descarca" marime={16} />
          Excel
        </a>
      </div>

      {/* Căutare și filtre */}
      <form action="/pulsisti" className="card flex flex-col gap-3 p-4">
        <div className="flex gap-2">
          <input
            name="q"
            className="camp"
            placeholder="Caută după nume, telefon, email, părinte"
            defaultValue={filtru.q ?? ""}
            enterKeyHint="search"
          />
          <button type="submit" className="buton buton-principal shrink-0">
            Caută
          </button>
        </div>

        <details open={areFiltre}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-maro">
            Filtre
          </summary>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="col-span-2">
              <label className="eticheta" htmlFor="grupa">
                Grupa
              </label>
              <select
                id="grupa"
                name="grupa"
                className="camp"
                defaultValue={filtru.faraGrupa ? "fara" : (filtru.grupaId ?? "")}
              >
                <option value="">toate grupele</option>
                {grupe.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nume}
                  </option>
                ))}
                {/* Nerepartizații n-au grupă, dar sunt tot pulsiști - se caută de aici. */}
                <option value="fara">fără grupă</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="eticheta" htmlFor="biserica">
                Biserica
              </label>
              <select
                id="biserica"
                name="biserica"
                className="camp"
                defaultValue={filtru.biserica ?? ""}
              >
                <option value="">toți</option>
                {BISERICI.map((b) => (
                  <option key={b.valoare} value={b.valoare}>
                    {b.titlu}
                  </option>
                ))}
                <option value="nescris">fără răspuns încă</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="eticheta" htmlFor="botez">
                Botez
              </label>
              <select
                id="botez"
                name="botez"
                className="camp"
                defaultValue={filtru.botez ?? ""}
              >
                <option value="">toți</option>
                {BOTEZ.map((b) => (
                  <option key={b.valoare} value={b.valoare}>
                    {b.titlu}
                  </option>
                ))}
                <option value="nescris">fără răspuns încă</option>
              </select>
            </div>

            <div>
              <label className="eticheta" htmlFor="status">
                Statut
              </label>
              <select
                id="status"
                name="status"
                className="camp"
                defaultValue={filtru.status ?? ""}
              >
                <option value="">toți</option>
                <option value="membru">membri</option>
                <option value="musafir">musafiri</option>
              </select>
            </div>

            <div>
              <label className="eticheta" htmlFor="sex">
                Sex
              </label>
              <select
                id="sex"
                name="sex"
                className="camp"
                defaultValue={filtru.sex ?? ""}
              >
                <option value="">toți</option>
                <option value="baiat">băieți</option>
                <option value="fata">fete</option>
              </select>
            </div>

            <div>
              <label className="eticheta" htmlFor="clasa">
                Clasa
              </label>
              <select
                id="clasa"
                name="clasa"
                className="camp"
                defaultValue={filtru.clasa ?? ""}
              >
                <option value="">toate</option>
                {CLASE.map((c) => (
                  <option key={c} value={c}>
                    {etichetaClasa(c)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="eticheta" htmlFor="activi">
                Situație
              </label>
              <select
                id="activi"
                name="activi"
                className="camp"
                defaultValue={filtru.activi ?? "activi"}
              >
                <option value="activi">activi</option>
                <option value="inactivi">inactivi</option>
                <option value="toti">toți</option>
              </select>
            </div>

            <div>
              <label className="eticheta" htmlFor="varstaMin">
                Vârstă de la
              </label>
              <input
                id="varstaMin"
                name="varstaMin"
                type="number"
                min={5}
                max={30}
                className="camp"
                defaultValue={filtru.varstaMin ?? ""}
              />
            </div>

            <div>
              <label className="eticheta" htmlFor="varstaMax">
                până la
              </label>
              <input
                id="varstaMax"
                name="varstaMax"
                type="number"
                min={5}
                max={30}
                className="camp"
                defaultValue={filtru.varstaMax ?? ""}
              />
            </div>

            <div className="col-span-2 flex flex-wrap gap-2 pt-1">
              <button type="submit" className="buton buton-principal">
                Aplică filtrele
              </button>
              {areFiltre && (
                <Link href="/pulsisti" className="buton buton-secundar">
                  Șterge filtrele
                </Link>
              )}
            </div>
          </div>
        </details>
      </form>

      {lista.length > 0 && (
        <div className="card overflow-hidden">
          {/* Capul de tabel, doar unde încap coloanele. Pe telefon rândul se citește singur. */}
          <div
            aria-hidden
            className="hidden items-center border-b border-linie bg-insigna text-xs font-semibold text-cenusiu sm:flex"
          >
            <div className={`flex-1 px-4 py-2.5 ${COLOANE}`}>
              <span>Nume</span>
              <span>Biserica · botez</span>
              <span className="text-right">Prezență</span>
            </div>
            <span className="w-28 pr-4 text-right">Sună</span>
          </div>

          <ul className="divide-y divide-linie">
            {lista.map((a) => (
              <li key={a.id} className="flex items-center">
                <Link
                  href={`/membri/${a.id}`}
                  className={`min-w-0 flex-1 self-stretch px-4 py-3 ${COLOANE}`}
                >
                  <span className={`min-w-0 ${a.activ ? "" : "opacity-60"}`}>
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[0.9375rem] font-bold">
                        {a.nume}
                      </span>
                      {a.status === "musafir" && (
                        <span className="shrink-0 rounded-md bg-turcoaz-pal px-1.5 py-0.5 text-[11px] font-semibold">
                          musafir
                        </span>
                      )}
                      {!a.activ && (
                        <span className="shrink-0 rounded-md bg-insigna px-1.5 py-0.5 text-[11px] text-cenusiu">
                          inactiv
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-cenusiu">
                      {[
                        a.grupaNume ?? FARA_GRUPA,
                        etichetaClasaScurta(a.clasa),
                        a.varsta !== null ? `${a.varsta} ani` : "",
                        etichetaSex(a.sex),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {(a.parinte1Nume || a.parinte2Nume) && (
                      <span className="block text-xs text-cenusiu">
                        părinți:{" "}
                        {[a.parinte1Nume, a.parinte2Nume]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    )}
                  </span>

                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:mt-0">
                    <InsignaBiserica
                      biserica={a.biserica}
                      bisericaNume={a.bisericaNume}
                    />
                    <InsignaBotez botez={a.botez} />
                    {a.procent !== null && (
                      <span className="text-xs text-cenusiu sm:hidden">
                        prezență{" "}
                        <span className="font-bold text-maro tabular-nums">
                          {a.procent}%
                        </span>
                      </span>
                    )}
                  </span>

                  <span
                    className="hidden text-right text-sm font-bold tabular-nums sm:block"
                    title="Prezența la grupa mică"
                  >
                    {a.procent !== null ? (
                      `${a.procent}%`
                    ) : (
                      <span className="font-normal text-cenusiu">–</span>
                    )}
                  </span>
                </Link>

                {a.telefon && (
                  <div className="flex shrink-0 justify-end pr-2 sm:w-28">
                    <Suna
                      numar={a.telefon}
                      cine={a.nume}
                      eticheta="pulsist"
                    />
                    {a.parinte1Telefon && (
                      <Suna
                        numar={a.parinte1Telefon}
                        cine={`părintele lui ${a.nume}`}
                        eticheta="părinte"
                      />
                    )}
                  </div>
                )}
                {!a.telefon && <div className="hidden w-28 sm:block" />}
              </li>
            ))}
          </ul>
        </div>
      )}

      {lista.length === 0 && (
        <div className="card p-6 text-center text-sm text-cenusiu">
          Niciun pulsist nu se potrivește cu filtrele alese.
        </div>
      )}
    </div>
  );
}

/** Coloanele listei de la tabletă în sus; pe telefon, totul stă unul sub altul. */
const COLOANE =
  "sm:grid sm:grid-cols-[minmax(0,1fr)_11rem_4.5rem] sm:items-center sm:gap-4";

/**
 * Butonul de sunat din rând. Eticheta de sub iconiță spune la cine sună:
 * două receptoare identice, unul lângă altul, ar fi o ghicitoare.
 */
function Suna({
  numar,
  cine,
  eticheta,
}: {
  numar: string;
  cine: string;
  eticheta: string;
}) {
  return (
    <a
      href={`tel:${numar}`}
      aria-label={`Sună: ${cine}`}
      className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] leading-none text-cenusiu"
    >
      <Icoana nume="telefon" marime={19} className="text-maro" />
      {eticheta}
    </a>
  );
}

/** Transformă filtrele înapoi în adresă, pentru linkul de export. */
function sirDeParametri(filtru: FiltruPulsisti): string {
  const p = new URLSearchParams();
  if (filtru.q) p.set("q", filtru.q);
  if (filtru.faraGrupa) p.set("grupa", "fara");
  else if (filtru.grupaId) p.set("grupa", String(filtru.grupaId));
  if (filtru.status) p.set("status", filtru.status);
  if (filtru.sex) p.set("sex", filtru.sex);
  if (filtru.clasa) p.set("clasa", String(filtru.clasa));
  if (filtru.biserica) p.set("biserica", filtru.biserica);
  if (filtru.botez) p.set("botez", filtru.botez);
  if (filtru.varstaMin !== undefined) p.set("varstaMin", String(filtru.varstaMin));
  if (filtru.varstaMax !== undefined) p.set("varstaMax", String(filtru.varstaMax));
  if (filtru.activi) p.set("activi", filtru.activi);
  return p.toString();
}
