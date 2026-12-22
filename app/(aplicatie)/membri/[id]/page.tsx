import Link from "next/link";
import { notFound } from "next/navigation";

import {
  FormularEditareMembru,
  FormularNota,
} from "@/componente/MembruFormulare";
import { InsignaAcordImagine } from "@/componente/InsignaAcordImagine";
import {
  mutaMembruDinFormular,
  scoateDinGrupa,
} from "@/app/(aplicatie)/admin/actions";
import { ceruteLider } from "@/lib/auth/sesiune";
import {
  grupeAccesibile,
  inlocuiriGrupa,
  liderilGrupei,
  vedeTotiPulsistii,
  verificaAccesMembru,
} from "@/lib/interogari/acces";
import { bisericileCunoscute } from "@/lib/interogari/biserici";
import {
  prieteniiMembrului,
  pulsistiDeLegat,
} from "@/lib/interogari/prietenii";
import {
  grupeActive,
  istoricMembru,
  membru as iaMembru,
  noteleMembrului,
} from "@/lib/interogari/grupe";
import { istoricIntalniriCuToti } from "@/lib/interogari/prezenta-eveniment";
import { RandProgramare } from "@/componente/RandProgramare";
import { ZonaStergere } from "@/componente/ZonaStergere";
import {
  adaugaSlujireaMembrului,
  scoateSlujireaMembrului,
} from "@/app/(aplicatie)/slujiri/actions";
import {
  echipeleMembrului,
  programariMembrului,
  slujiriDisponibilePentru,
} from "@/lib/interogari/slujiri";
import { pierderiMembru } from "@/lib/interogari/stergere";
import { avansulPulsistului, planulDeCitire } from "@/lib/interogari/citire";
import { CULORI_STARE, ETICHETE_STARE } from "@/lib/citire";
import {
  dataAzi,
  dataCuAn,
  dataNumerica,
  dataScurta,
  momentLizibil,
  varsta,
} from "@/lib/util/date";
import {
  etichetaBiserica,
  etichetaBotez,
  etichetaClasa,
  etichetaGrupa,
  etichetaSex,
  etichetaStatus,
} from "@/lib/util/etichete";
import {
  adaugaPrieten,
  primesteInGrupa,
  schimbaActiv,
  scoatePrieten,
  stergeMembru,
  schimbaStartCitire,
  stergeNota,
  treceLaMusafiri,
} from "./actions";
import { CampData } from "@/componente/CampData";

const CULORI: Record<string, string> = {
  prezent: "bg-turcoaz-pal text-maro",
  motivat: "bg-piersica-tare text-maro",
  absent: "bg-insigna text-cenusiu",
};

const ETICHETE: Record<string, string> = {
  prezent: "P",
  motivat: "A",
  absent: "–",
};

export default async function PaginaMembru({ params }: PageProps<"/membri/[id]">) {
  const { id } = await params;
  const membruId = Number(id);
  if (!Number.isInteger(membruId)) notFound();

  const lider = await ceruteLider();
  const date = await iaMembru(membruId);
  if (!date) notFound();

  const acces = await verificaAccesMembru(lider, date.membru.grupaId);
  if (!acces.permis) notFound();

  /*
    Adminul i-a dat vedere peste toți pulsiștii, dar ăsta nu e al lui: fișa se
    citește, nu se schimbă. Ascundem tot ce ar duce la o modificare, în loc să
    lăsăm butoane care oricum n-ar face nimic - și notele, care rămân între
    liderii grupei lui.
  */
  const poateSchimba = !acces.doarVede;

  /*
    Un pulsist poate să n-aibă grupă: abia a fost înscris și nu s-a hotărât
    unde merge, ori grupa lui a fost ștearsă. Fișa merge și așa - doar că în
    locul cartonașului cu grupa și liderii ei apare unul de repartizare.
  */
  const grupa = date.grupa;

  /*
    Cu cine poate fi legat ca prieten: liderul alege dintre pulsiștii grupelor
    lui, coordonatorul dintre toți. Prieteniile trec peste grupe - de-aia și
    ajută la împărțirea pe camere - dar cine le scrie rămâne cel care are
    treabă cu amândoi.
  */
  const grupePermise =
    lider.rol === "admin"
      ? undefined
      : (await grupeAccesibile(lider)).map((g) => g.id);

  const [
    istoric,
    note,
    echipe,
    disponibile,
    slujiri,
    pierderi,
    lideriiGrupei,
    inlocuiri,
    prieteni,
    deLegat,
    biserici,
    grupeDeAles,
    citire,
    plan,
    cuToti,
  ] = await Promise.all([
    istoricMembru(membruId, 16),
    noteleMembrului(membruId),
    echipeleMembrului(membruId),
    slujiriDisponibilePentru(membruId),
    programariMembrului(membruId, 3),
    pierderiMembru(membruId),
    liderilGrupei(date.membru.grupaId),
    inlocuiriGrupa(date.membru.grupaId),
    prieteniiMembrului(membruId),
    pulsistiDeLegat(membruId, grupePermise),
    bisericileCunoscute(),
    // Adminul îl poate muta oricând; ceilalți doar îl repartizează (vezi mai jos).
    !grupa || lider.rol === "admin" ? grupeActive() : [],
    avansulPulsistului(membruId),
    planulDeCitire(),
    istoricIntalniriCuToti(membruId, date.membru.creatLa, dataAzi()),
  ]);
  const azi = dataAzi();

  /* Cine ține locul chiar azi - nu și înlocuirile care abia urmează. */
  const tinLocul = inlocuiri.filter((d) => d.deLa <= azi && d.panaLa >= azi);

  const candSeVede = [
    grupa?.oraIntalnire ? `ora ${grupa.oraIntalnire}` : "",
    grupa?.locatie ?? "",
  ]
    .filter(Boolean)
    .join(" · ");

  /*
    A cui fișă se poate deschide de aici. Cine are vedere peste toți pulsiștii
    le deschide pe toate; ceilalți, doar pe ale grupelor lor - iar cel fără
    grupă rămâne al coordonatorilor.
  */
  const potVedea = (grupaId: number | null) =>
    vedeTotiPulsistii(lider) ||
    (grupaId !== null && (grupePermise ?? []).includes(grupaId));

  const m = date.membru;
  const ani = varsta(m.dataNasterii);
  const prezenteNr = istoric.filter((i) => i.stare === "prezent").length;
  const esteMusafir = m.status === "musafir";

  /*
    Datele de bază, ca într-un registru. Ce lipsește se scrie „necompletat”,
    nu se ascunde: e o întrebare nepusă încă, și aici se vede că mai e de pus.
  */
  const randuri: [string, string][] = [
    ["Clasa", etichetaClasa(m.clasa)],
    ["Vârsta", ani !== null ? `${ani} ani` : ""],
    ["Data nașterii", m.dataNasterii ? dataCuAn(m.dataNasterii) : ""],
    ["Sex", etichetaSex(m.sex)],
    ["Biserica", m.biserica ? etichetaBiserica(m.biserica, date.bisericaNume) : ""],
    [
      "Botez",
      m.botez
        ? `${etichetaBotez(m.botez)}${m.botezatLa ? `, ${dataCuAn(m.botezatLa)}` : ""}`
        : "",
    ],
    ["Statut", `${etichetaStatus(m.status)}${m.activ ? "" : ", inactiv"}`],
    [
      "Prezență",
      istoric.length > 0
        ? `${prezenteNr} din ultimele ${istoric.length}`
        : "nicio întâlnire",
    ],
  ];

  return (
    <div className="flex flex-col gap-5">
      <div>
        {/*
          Înapoi de unde a venit. Cine doar vede fișa n-are acces nici la grupa
          ei, nici la nerepartizați, deci l-ar duce într-un perete.
        */}
        {!poateSchimba ? (
          <Link href="/pulsisti" className="inapoi">
            Pulsiști
          </Link>
        ) : grupa ? (
          <Link href={`/grupe/${grupa.id}`} className="inapoi">
            {grupa.nume}
          </Link>
        ) : (
          <Link href="/admin/nerepartizati" className="inapoi">
            Nerepartizați
          </Link>
        )}
        <h1 className="titlu-pagina flex flex-wrap items-center gap-2">
          {m.nume}
          {esteMusafir && (
            <span className="rounded-md bg-turcoaz-pal px-2 py-0.5 text-xs font-semibold">
              musafir
            </span>
          )}
          <InsignaAcordImagine acord={m.acordImagine} />
        </h1>
        {(m.telefon || m.email) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {m.telefon && (
              <>
                <a href={`tel:${m.telefon}`} className="buton buton-secundar">
                  Sună {m.telefon}
                </a>
                <a
                  href={`https://wa.me/${numarInternational(m.telefon)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="buton buton-secundar"
                >
                  WhatsApp
                </a>
              </>
            )}
            {m.email && (
              <a
                href={`mailto:${m.email}`}
                className="buton buton-secundar max-w-full"
              >
                <span className="min-w-0 truncate">{m.email}</span>
              </a>
            )}
          </div>
        )}
      </div>

      <dl className="card cifre grid-cols-2 sm:grid-cols-4">
        {randuri.map(([cheie, valoare]) => (
          <div key={cheie} className="min-w-0">
            <dt className="text-xs text-cenusiu">{cheie}</dt>
            <dd
              className={`text-[0.9375rem] break-words ${
                valoare ? "font-semibold" : "text-cenusiu"
              }`}
            >
              {valoare || "necompletat"}
            </dd>
          </div>
        ))}
      </dl>

      {!poateSchimba && (
        <p className="rounded-xl bg-turcoaz-pal px-3 py-2 text-xs">
          Îl vezi fiindcă ai vedere peste toți pulsiștii, dar nu e în grupele
          tale. De schimbat datele, notele și prezența lui se ocupă{" "}
          {grupa ? "liderii grupei lui" : "coordonatorii"}.
        </p>
      )}

      {/*
        Grupa lui, cu liderii ei - primul lucru pe care vrei să-l știi.
        Când n-are grupă, în locul cartonașului stă chiar repartizarea: e locul
        unde te uiți oricum, și ai sub ochi clasa și vârsta când alegi.
      */}
      {!grupa ? (
        <section className="card p-4">
          <h2 className="titlu-sectiune">Nu e încă într-o grupă</h2>
          <p className="mt-1 text-sm text-cenusiu">
            Până e repartizat nu apare pe nicio foaie de prezență și nu intră în
            statistici. Datele lui sunt însă toate aici.
          </p>
          {!poateSchimba ? (
            <p className="mt-3 text-sm text-cenusiu">
              Coordonatorii îl repartizează.
            </p>
          ) : grupeDeAles.length === 0 ? (
            <p className="mt-3 text-sm text-cenusiu">
              Nu e nicio grupă activă în care să-l pui.{" "}
              <Link href="/admin/grupe" className="link-text">
                Fă una întâi
              </Link>
              .
            </p>
          ) : (
            <form
              action={mutaMembruDinFormular.bind(null, membruId)}
              className="mt-3 flex flex-wrap items-end gap-2 border-t border-linie pt-3"
            >
              <div className="min-w-40 flex-1">
                <label className="eticheta" htmlFor="grupaId">
                  Pune-l în
                </label>
                <select id="grupaId" name="grupaId" className="camp" defaultValue="">
                  <option value="">- alege grupa -</option>
                  {grupeDeAles.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nume}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="buton buton-principal">
                Repartizează
              </button>
            </form>
          )}
        </section>
      ) : (
      <section className="card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="titlu-sectiune">
            {poateSchimba ? (
              <Link href={`/grupe/${grupa.id}`} className="link-text">
                {grupa.nume}
              </Link>
            ) : (
              grupa.nume
            )}
          </h2>
          {candSeVede && (
            <span className="text-xs text-cenusiu">{candSeVede}</span>
          )}
        </div>

        <ul className="mt-3 flex flex-col gap-2 border-t border-linie pt-3">
          {lideriiGrupei.length === 0 && (
            <li className="text-sm text-cenusiu">
              Grupa n-are niciun lider repartizat.
            </li>
          )}
          {lideriiGrupei.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{l.nume}</span>
              {l.rol === "admin" && (
                <span className="rounded-md bg-insigna px-2 py-0.5 text-[11px] text-cenusiu">
                  coordonator
                </span>
              )}
              {!l.activ && (
                <span className="text-xs text-cenusiu">inactiv</span>
              )}
              {l.telefon && (
                <a
                  href={`tel:${l.telefon}`}
                  className="buton buton-secundar buton-mic ml-auto"
                >
                  Sună
                </a>
              )}
            </li>
          ))}
        </ul>

        {/*
          Cine ține locul azi. Fără rândul ăsta, cine se uită pe fișă ar suna
          liderul titular tocmai în săptămâna în care el lipsește.
        */}
        {tinLocul.map((d) => (
          <p
            key={d.id}
            className="mt-2 rounded-xl bg-turcoaz-pal px-3 py-2 text-xs"
          >
            <span className="font-semibold">{d.liderNume}</span> ține locul
            până pe {dataScurta(d.panaLa)}
            {d.motiv ? ` · ${d.motiv}` : ""}
          </p>
        ))}

        {/* Musafir sau membru */}
        {poateSchimba && (
        <div className="mt-3 border-t border-linie pt-3">
          {esteMusafir ? (
            <>
              <p className="mb-3 text-xs text-cenusiu">
                Vine în vizită, dar nu e (încă) parte din grupă: nu intră în
                statistici și nu apare la „de căutat”.
              </p>
              <form action={primesteInGrupa.bind(null, membruId)}>
                <button type="submit" className="buton buton-principal">
                  Primește-l în grupă
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="mb-3 text-xs text-cenusiu">
                E parte din grupă
                {m.devenitMembruLa
                  ? ` din ${dataScurta(m.devenitMembruLa)}`
                  : ""}
                : intră în statistici și în alertele de absență.
              </p>
              <form action={treceLaMusafiri.bind(null, membruId)}>
                <button
                  type="submit"
                  className="buton buton-secundar buton-mic"
                >
                  Trece-l înapoi la musafiri
                </button>
              </form>
            </>
          )}
        </div>
        )}

        {/* Mutarea și scoaterea din grupă - treaba coordonatorului */}
        {lider.rol === "admin" && (
          <div className="mt-3 flex flex-col gap-3 border-t border-linie pt-3">
            {grupeDeAles.some((g) => g.id !== grupa.id) && (
              <form
                action={mutaMembruDinFormular.bind(null, membruId)}
                className="flex flex-wrap items-end gap-2"
              >
                <div className="min-w-40 flex-1">
                  <label className="eticheta" htmlFor="grupaNoua">
                    Mută-l în altă grupă
                  </label>
                  <select id="grupaNoua" name="grupaId" className="camp" defaultValue="">
                    <option value="" disabled>
                      - alege grupa -
                    </option>
                    {grupeDeAles
                      .filter((g) => g.id !== grupa.id)
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nume}
                        </option>
                      ))}
                  </select>
                </div>
                <button type="submit" className="buton buton-secundar">
                  Mută
                </button>
              </form>
            )}
            <form action={scoateDinGrupa.bind(null, membruId)}>
              <button type="submit" className="text-sm text-red-700 underline">
                Scoate-l din grupă
              </button>
              <p className="mt-1 text-xs text-cenusiu">
                Nu se șterge nimic: trece la Nerepartizați, cu tot istoricul, și
                îl pui oricând într-o grupă.
              </p>
            </form>
          </div>
        )}
      </section>
      )}

      {/* Părinții */}
      {(m.parinte1Nume ||
        m.parinte1Telefon ||
        m.parinte1Email ||
        m.parinte2Nume ||
        m.parinte2Telefon ||
        m.parinte2Email ||
        m.parintiDivortati !== null ||
        (poateSchimba && m.parintiDetalii)) && (
        <section className="card p-4">
          <h2 className="mb-3 titlu-sectiune">Părinți</h2>
          {/*
            Stă aici, deasupra numerelor, nu în antet: e de știut înainte să
            suni, dar nu e ceva de pus în ochii oricui deschide fișa.
          */}
          {m.parintiDivortati !== null && (
            <p className="mb-3 text-sm text-cenusiu">
              {m.parintiDivortati
                ? "Părinții sunt divorțați."
                : "Părinții nu sunt divorțați."}
            </p>
          )}
          {/* Detaliile se poartă ca notele: cine doar vede fișa nu le vede. */}
          {poateSchimba && m.parintiDetalii && (
            <p className="mb-3 text-sm break-words whitespace-pre-wrap">
              {m.parintiDetalii}
            </p>
          )}
          <ul className="flex flex-col">
            <Parinte
              nume={m.parinte1Nume}
              telefon={m.parinte1Telefon}
              email={m.parinte1Email}
            />
            <Parinte
              nume={m.parinte2Nume}
              telefon={m.parinte2Telefon}
              email={m.parinte2Email}
            />
          </ul>
        </section>
      )}

      {/* Prietenii apropiați - de ei ținem cont când împărțim camerele */}
      <section className="card p-4">
        <h2 className="titlu-sectiune">Prieteni apropiați</h2>
        <p className="mb-3 text-xs text-cenusiu">
          Cu cine se are bine. Prietenia merge în amândouă părțile: apare și pe
          fișa celuilalt.
        </p>

        {prieteni.length === 0 ? (
          <p className="text-sm text-cenusiu">
            Nu e legat încă de nimeni.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-linie">
            {prieteni.map((p) => {
              const detaliiPrieten = [
                etichetaGrupa(p.grupaNume),
                etichetaClasa(p.clasa),
                p.status === "musafir" ? "musafir" : "",
                p.activ ? "" : "nu mai vine",
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li key={p.id} className="flex items-center gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    {/*
                      Numele e link doar dacă cel care se uită are acces la
                      grupa prietenului. Altfel rămâne text: se vede cu cine
                      se are bine, fără să se deschidă o fișă străină.
                    */}
                    {potVedea(p.grupaId) ? (
                      <Link
                        href={`/membri/${p.id}`}
                        className="text-sm font-medium text-maro"
                      >
                        {p.nume}
                      </Link>
                    ) : (
                      <span className="text-sm font-medium">{p.nume}</span>
                    )}
                    <span className="block text-xs text-cenusiu">
                      {detaliiPrieten}
                    </span>
                  </div>
                  {poateSchimba && (
                    <form action={scoatePrieten.bind(null, membruId, p.id)}>
                      <button
                        type="submit"
                        className="buton buton-secundar buton-mic"
                      >
                        Scoate
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {!poateSchimba ? null : deLegat.length > 0 ? (
          <form
            action={adaugaPrieten.bind(null, membruId)}
            className="mt-3 flex items-end gap-2 border-t border-linie pt-3"
          >
            <div className="min-w-0 flex-1">
              <label className="eticheta" htmlFor="prietenId">
                Adaugă un prieten
              </label>
              <select id="prietenId" name="prietenId" className="camp" required>
                <option value="">Alege</option>
                {deLegat.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nume} - {etichetaGrupa(p.grupaNume)}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="buton buton-secundar shrink-0">
              Adaugă
            </button>
          </form>
        ) : (
          <p className="mt-3 border-t border-linie pt-3 text-xs text-cenusiu">
            {lider.rol === "admin"
              ? "Nu mai e nimeni de legat."
              : "Poți lega doar pulsiști din grupele tale. Pentru prietenii din alte grupe, cere-i coordonatorului."}
          </p>
        )}
      </section>

      {/* Unde slujește */}
      <section className="card p-4">
        <h2 className="titlu-sectiune">Unde slujește</h2>
        <p className="mb-3 text-xs text-cenusiu">
          Locurile în care e implicat: Harvest Kids, cafeneaua, laudă și
          așa mai departe.
        </p>

        {echipe.length === 0 ? (
          <p className="text-sm text-cenusiu">Nu slujește nicăieri deocamdată.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-linie">
            {echipe.map((e) => (
              <li key={e.echipaId} className="flex items-center gap-2 py-2.5">
                <Link
                  href={`/slujiri/${e.echipaId}`}
                  className="min-w-0 flex-1 text-sm font-medium text-maro"
                >
                  {e.nume}
                  {e.rol && (
                    <span className="font-normal text-cenusiu"> · {e.rol}</span>
                  )}
                  {!e.activa && (
                    <span className="ml-2 text-xs text-cenusiu">arhivată</span>
                  )}
                </Link>
                {poateSchimba && (
                  <form
                    action={scoateSlujireaMembrului.bind(null, membruId, e.echipaId)}
                  >
                    <button type="submit" className="buton buton-secundar buton-mic">
                      Scoate
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {!poateSchimba ? null : disponibile.length > 0 ? (
          <form
            action={adaugaSlujireaMembrului.bind(null, membruId)}
            className="mt-3 flex flex-col gap-3 border-t border-linie pt-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="eticheta" htmlFor="echipaId">
                  Adaugă o slujire
                </label>
                <select id="echipaId" name="echipaId" className="camp" required>
                  <option value="">Alege</option>
                  {disponibile.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nume}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="eticheta" htmlFor="rolSlujire">
                  Ce face acolo
                </label>
                <input
                  id="rolSlujire"
                  name="rol"
                  className="camp"
                  placeholder="opțional"
                  maxLength={60}
                />
              </div>
            </div>
            <button type="submit" className="buton buton-secundar self-start">
              Adaugă
            </button>
          </form>
        ) : (
          <p className="mt-3 border-t border-linie pt-3 text-xs text-cenusiu">
            {echipe.length > 0
              ? "E deja în toate locurile de slujire din aplicație."
              : "Nu e creat niciun loc de slujire încă. Coordonatorul le adaugă din pagina Slujiri."}
          </p>
        )}

        {slujiri.length > 0 && (
          <div className="mt-4 border-t border-linie pt-3">
            <h3 className="mb-2 titlu-mic">
              Ce urmează
            </h3>
            <ul className="flex flex-col divide-y divide-linie">
              {slujiri.map((p) => (
                <li key={p.id} className="py-3">
                  <RandProgramare programare={p} azi={azi} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Istoricul prezenței */}
      <section className="card p-4">
        <h2 className="mb-3 titlu-sectiune">Ultimele întâlniri</h2>
        {istoric.length === 0 ? (
          <p className="text-sm text-cenusiu">Nu are încă nicio prezență trecută.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {[...istoric].reverse().map((i) => (
              <li
                key={i.data}
                className={`flex w-16 flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs ${CULORI[i.stare]}`}
                title={`${dataNumerica(i.data)}${i.subiect ? ` · ${i.subiect}` : ""}`}
              >
                <span className="text-base font-bold">{ETICHETE[i.stare]}</span>
                <span className="opacity-80">{dataScurta(i.data)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-cenusiu">
          P = prezent · A = a anunțat că lipsește · – = absent
        </p>
      </section>

      {/*
        Întâlnirile cu toți stau separat de grupă: acolo se numără altceva,
        iar un copil care vine doar la gamenight nu e unul care lipsește de
        la grupă. Doar întâlnirile la care s-a făcut prezența.
      */}
      {cuToti.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3 titlu-sectiune">
            La întâlnirile cu toți
            <span className="ml-2 font-normal text-cenusiu">
              {cuToti.filter((i) => i.aVenit).length} din {cuToti.length}
            </span>
          </h2>
          <ul className="flex flex-wrap gap-2">
            {[...cuToti].reverse().map((i) => (
              <li
                key={i.id}
                className={`flex w-16 flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs ${
                  i.aVenit ? CULORI.prezent : CULORI.absent
                }`}
                title={`${dataNumerica(i.data)} · ${i.titlu}`}
              >
                <span className="text-base font-bold">
                  {i.aVenit ? "✓" : "–"}
                </span>
                <span className="opacity-80">{dataScurta(i.data)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-cenusiu">
            ✓ = a venit · – = n-a venit. Gamenight, seri de rugăciune și alte
            întâlniri la care nu se stă pe grupe.
          </p>
        </section>
      )}

      {/* Cititul Bibliei - doar la membri: de la musafiri nu se așteaptă */}
      {!esteMusafir && citire && plan.length > 0 && (
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="titlu-sectiune">Cititul Bibliei</h2>
            <span
              className={`rounded-md px-2 py-0.5 text-xs ${CULORI_STARE[citire.avans.stare]}`}
            >
              {citire.avans.stare === "putin" || citire.avans.stare === "mult"
                ? `${citire.avans.inUrma} ${citire.avans.inUrma === 1 ? "zi" : "zile"} în urmă`
                : ETICHETE_STARE[citire.avans.stare]}
            </span>
          </div>

          {citire.avans.panaLa === null ? (
            <p className="text-sm text-cenusiu">
              Liderii grupei n-au completat încă cititul, deci nu se știe unde e.
            </p>
          ) : (
            <p className="text-sm">
              A citit <strong>{citire.avans.citite}</strong> din{" "}
              {citire.avans.asteptate} zile din plan
              {citire.avans.procent !== null ? ` (${citire.avans.procent}%)` : ""}
              <span className="text-cenusiu">
                {" "}
                · completat până la {dataScurta(citire.avans.panaLa)}
              </span>
            </p>
          )}
          {citire.avans.deLa && (
            <p className="mt-1 text-xs text-cenusiu">
              I se socotește de la {dataCuAn(citire.avans.deLa)} (
              {plan.find((z) => z.data === citire.avans.deLa)?.portiune ??
                "zi liberă"}
              ){citire.citireDeLa ? ", pus de mână" : ""}.
            </p>
          )}

          {citire.recente.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {citire.recente.map((z) => (
                <li
                  key={z.data}
                  title={`${dataNumerica(z.data)} · ${z.portiune}`}
                  className={`flex w-12 flex-col items-center rounded-lg px-1 py-1.5 text-[11px] ${
                    z.citit ? "bg-turcoaz-pal text-maro" : "bg-insigna text-cenusiu"
                  }`}
                >
                  <span className="text-sm font-bold">{z.citit ? "✓" : "–"}</span>
                  <span className="opacity-80">{dataScurta(z.data)}</span>
                </li>
              ))}
            </ul>
          )}

          {lider.rol === "admin" && (
            <details className="mt-3 border-t border-linie pt-3">
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-maro">
                Schimbă ziua de la care i se socotește
              </summary>
              <p className="mb-3 text-xs text-cenusiu">
                De obicei nu e nevoie: cine intră mai târziu începe singur de la
                începutul cărții la care e planul. Scrie o zi doar dacă regula
                nu i se potrivește.
              </p>
              <form
                action={schimbaStartCitire.bind(null, membruId)}
                className="flex flex-wrap items-end gap-2"
              >
                <CampData
                  name="deLa"
                  className="camp flex-1"
                  defaultValue={citire.citireDeLa ?? ""}
                />
                <button type="submit" className="buton buton-secundar">
                  Salvează
                </button>
              </form>
              {citire.citireDeLa && (
                <form action={schimbaStartCitire.bind(null, membruId)} className="mt-2">
                  <input type="hidden" name="deLa" value="" />
                  <button type="submit" className="text-xs link-text">
                    Înapoi la regula obișnuită
                  </button>
                </form>
              )}
            </details>
          )}
        </section>
      )}

      {/* Note - doar pentru liderii lui, nu și pentru cine trece în vizită */}
      {poateSchimba && (
      <section className="card p-4">
        <h2 className="mb-1 titlu-sectiune">Note</h2>
        <p className="mb-3 text-xs text-cenusiu">
          Le văd doar liderii grupei și coordonatorii.
        </p>

        <FormularNota membruId={membruId} />

        {note.length > 0 && (
          <ul className="mt-4 flex flex-col divide-y divide-linie">
            {note.map((n) => (
              <li key={n.id} className="py-3">
                <p className="text-sm whitespace-pre-wrap">{n.text}</p>
                <div className="mt-1 flex items-center gap-3">
                  <span className="text-xs text-cenusiu">
                    {n.autorNume ?? "cineva"} · {momentLizibil(n.creatLa)}
                  </span>
                  {(n.autorId === lider.id || lider.rol === "admin") && (
                    <form action={stergeNota.bind(null, membruId, n.id)}>
                      <button
                        type="submit"
                        className="text-xs text-red-700 underline"
                      >
                        șterge
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {/* Editare */}
      {poateSchimba && (
      <section className="card p-4">
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-maro">
            Modifică datele și părinții
          </summary>
          <div className="pt-2">
            <FormularEditareMembru
              bisericiCunoscute={biserici}
              membruId={membruId}
              initial={{
                nume: m.nume,
                telefon: m.telefon,
                email: m.email,
                dataNasterii: m.dataNasterii,
                sex: m.sex,
                clasa: m.clasa,
                biserica: m.biserica,
                bisericaId: m.bisericaId,
                botez: m.botez,
                botezatLa: m.botezatLa,
                acordImagine: m.acordImagine,
                parintiDivortati: m.parintiDivortati,
                parintiDetalii: m.parintiDetalii,
                parinte1Nume: m.parinte1Nume,
                parinte1Telefon: m.parinte1Telefon,
                parinte1Email: m.parinte1Email,
                parinte2Nume: m.parinte2Nume,
                parinte2Telefon: m.parinte2Telefon,
                parinte2Email: m.parinte2Email,
              }}
            />

            <form
              action={schimbaActiv.bind(null, membruId, !m.activ)}
              className="mt-4 border-t border-linie pt-4"
            >
              <button type="submit" className="buton buton-secundar">
                {m.activ
                  ? "Marchează ca inactiv (nu mai vine)"
                  : "Readu-l în grupă"}
              </button>
              <p className="mt-2 text-xs text-cenusiu">
                Nu se șterge nimic - doar nu mai apare pe foaia de prezență.
              </p>
            </form>
          </div>
        </details>
      </section>
      )}

      {/* Ștergerea definitivă */}
      {poateSchimba && pierderi && (
        <ZonaStergere
          actiune={stergeMembru.bind(null, membruId)}
          nume={m.nume}
          titlu="Șterge definitiv din aplicație"
          avertisment={`${pierderiText(pierderi)} Nu se mai poate aduce înapoi. Dacă doar nu mai vine, folosește „Marchează ca inactiv” - acolo istoricul rămâne întreg.`}
          textButon="Șterge definitiv"
        />
      )}
    </div>
  );
}

/** „Dispar cu totul 4 prezențe, 2 note și o echipă de slujire." */
function pierderiText(p: {
  prezente: number;
  laIntalniriCuToti: number;
  note: number;
  echipe: number;
  prieteni: number;
}): string {
  const bucati = [
    p.prezente === 0
      ? ""
      : p.prezente === 1
        ? "o prezență"
        : `${p.prezente} prezențe`,
    p.laIntalniriCuToti === 0
      ? ""
      : p.laIntalniriCuToti === 1
        ? "o bifă de la întâlnirile cu toți"
        : `${p.laIntalniriCuToti} bife de la întâlnirile cu toți`,
    p.note === 0 ? "" : p.note === 1 ? "o notă" : `${p.note} note`,
    p.echipe === 0
      ? ""
      : p.echipe === 1
        ? "o echipă de slujire"
        : `${p.echipe} echipe de slujire`,
    p.prieteni === 0
      ? ""
      : p.prieteni === 1
        ? "o prietenie"
        : `${p.prieteni} prietenii`,
  ].filter(Boolean);

  if (bucati.length === 0) {
    return "Nu are nimic în istoric, deci nu se pierde decât fișa lui.";
  }
  const lista =
    bucati.length === 1
      ? bucati[0]
      : `${bucati.slice(0, -1).join(", ")} și ${bucati.at(-1)}`;
  return `Dispar cu totul ${lista}.`;
}

/**
 * Un părinte, cu butoane de contact.
 *
 * Numele stă singur pe rândul lui, iar butoanele dedesubt. Pe telefon, cu
 * toate pe același rând, nu mai rămânea loc și se tăia tocmai partea care
 * contează: „Mama, Ana Rem..." nu-i spune nimănui pe cine sună.
 */
function Parinte({
  nume,
  telefon,
  email,
}: {
  nume: string | null;
  telefon: string | null;
  email: string | null;
}) {
  if (!nume && !telefon && !email) return null;
  return (
    <li className="flex flex-col gap-2 border-t border-linie py-3 first:border-0 first:pt-0 last:pb-0">
      <span className="text-sm font-medium break-words">
        {nume ?? "Părinte"}
      </span>
      {(telefon || email) && (
        <div className="flex flex-wrap gap-2">
          {telefon && (
            <>
              <a
                href={`tel:${telefon}`}
                className="buton buton-secundar buton-mic"
              >
                Sună {telefon}
              </a>
              <a
                href={`https://wa.me/${numarInternational(telefon)}`}
                target="_blank"
                rel="noreferrer"
                className="buton buton-secundar buton-mic"
              >
                WhatsApp
              </a>
            </>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              className="buton buton-secundar buton-mic max-w-full"
            >
              {/* Adresa se taie cu trei puncte la capăt, nu pe la mijloc:
                  butonul e centrat, iar textul ar ieși în afară de amândouă
                  părțile dacă l-am lăsa direct în el. */}
              <span className="min-w-0 truncate">{email}</span>
            </a>
          )}
        </div>
      )}
    </li>
  );
}

/** 0722... -> 40722... (formatul cerut de WhatsApp) */
function numarInternational(telefon: string): string {
  return telefon.replace(/[^0-9]/g, "").replace(/^0/, "40");
}
