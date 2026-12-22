"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";

import { amDeschisInvitatia, trimiteRaspunsul } from "@/app/f/[cod]/actions";
import logo from "@/componente/brand/logo.svg";
import { CampIntrebare } from "@/componente/formular/CampIntrebare";
import { CineEsti, type OmAles } from "@/componente/formular/CineEsti";
import { Steluta, TextFormular } from "@/componente/formular/TextFormular";
import { Icoana } from "@/componente/Icoane";
import { esteInscriere } from "@/lib/formulare/inscriere";
import { paginiRamase } from "@/lib/formulare/numarPagini";
import {
  cuGrupele,
  drumul,
  faraCereriImposibile,
  locuriLaVariante,
  nimicDeAles,
  paginaUrmatoare,
  paginileLui,
  type LuatePeVariante,
} from "@/lib/formulare/pagini";
import {
  LIMITE,
  esteIntrebare,
  type InsotitorTrimis,
  type Intrebare,
  type RaspunsTrimis,
  type Valoare,
  type Valori,
} from "@/lib/formulare/tipuri";
import {
  valoriCurate,
  verificaIntrebarile,
  verificaRaspunsul,
  type Erori,
} from "@/lib/formulare/verificare";
import type { GrupaPublica, RaspunsPropriu } from "@/lib/interogari/formulare";
import { dataDinMoment, dataCuAn } from "@/lib/util/date";

/** Cât vede din formular cel care îl completează. */
export type FormularDeCompletat = {
  cod: string;
  titlu: string;
  descriere: string;
  imagineId: string | null;
  intrebari: Intrebare[];
  mesajFinal: string;
  /** Ce citește cine ajunge după închidere; gol = textul obișnuit. */
  mesajInchis: string;
  butonText: string;
  butonLink: string;
  /** Câți au ales fiecare variantă cu limită. Lipsă în previzualizare. */
  luate?: LuatePeVariante;
};

type Schita = { persoane: OmAles[]; insotitori: InsotitorTrimis[]; valori: Valori };

const GOL: Schita = { persoane: [], insotitori: [], valori: {} };

type Ecran =
  /** `raspunsId` = modifică un răspuns trimis; null = unul nou. */
  | { la: "completare"; raspunsId: number | null }
  /** `raspunsId` lipsește în previzualizare. */
  | { la: "trimis"; nume: string[]; raspunsId: number | null }
  /** S-a trimis deja de pe telefonul ăsta. */
  | { la: "dinainte" };

/** Scoate variantele care s-au completat, ca omul să aleagă alta. */
function faraPline(v: Valoare | undefined, ramase: Record<string, number>): Valoare {
  if (Array.isArray(v)) return v.filter((x) => ramase[x] !== 0);
  return typeof v === "string" && ramase[v] !== 0 ? v : null;
}

/**
 * Formularul, așa cum îl vede cine primește linkul. E făcut ca un afiș al
 * lucrării, nu ca un ecran de aplicație: aici ajung copii și părinți, de
 * obicei din WhatsApp, cu o singură treabă de făcut.
 *
 * Același ecran e și previzualizarea din editor: acolo nu trimite nimic.
 */
export function FormularPublic({
  formular: f,
  grupe,
  aleMele: trimiseDinainte,
  locuriRamase,
  inchis,
  previzualizare = false,
}: {
  formular: FormularDeCompletat;
  grupe: GrupaPublica[];
  aleMele: RaspunsPropriu[];
  /** null = fără limită. */
  locuriRamase: number | null;
  inchis: boolean;
  previzualizare?: boolean;
}) {
  const [aleMele, setAleMele] = useState(trimiseDinainte);
  const [ecran, setEcran] = useState<Ecran>(
    trimiseDinainte.length > 0
      ? { la: "dinainte" }
      : { la: "completare", raspunsId: null },
  );
  const [schita, setSchita] = useState<Schita>(GOL);
  const [erori, setErori] = useState<Erori>({});
  const [eroare, setEroare] = useState<string | null>(null);
  const [seTrimite, startTrimitere] = useTransition();
  const [capcana, setCapcana] = useState("");
  /** Paginile prin care a trecut, cu cea de acum la coadă; „Înapoi" merge pe ele. */
  const [trecute, setTrecute] = useState<number[]>([0]);
  const [luate, setLuate] = useState<LuatePeVariante>(f.luate ?? {});
  /** Unde se duce ecranul: la o întrebare greșită sau (null) la titlu. */
  const [mutare, setMutare] = useState<{ intrebare: string | null } | null>(null);
  const mutatLa = useRef(-Infinity);
  const sus = useRef<HTMLDivElement>(null);

  // Abia după ce s-a desenat: întrebarea poate fi pe o pagină care tocmai s-a deschis.
  useEffect(() => {
    if (!mutare) return;
    if (mutare.intrebare === null) {
      sus.current?.scrollIntoView({ block: "start" });
      sus.current
        ?.querySelector<HTMLElement>("[data-titlu-ecran]")
        ?.focus({ preventScroll: true });
      return;
    }
    const loc = document.getElementById(`intrebare-${mutare.intrebare}`);
    const faraMiscare = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    loc?.scrollIntoView({ block: "start", behavior: faraMiscare ? "auto" : "smooth" });
    const camp =
      loc?.querySelector<HTMLElement>(
        ":is(input, select, textarea)[aria-invalid='true']:enabled",
      ) ?? loc?.querySelector<HTMLElement>(":is(input, select, textarea, button):enabled");
    camp?.focus({ preventScroll: true });
  }, [mutare]);

  const areCine = f.intrebari.some((i) => i.tip === "cine");
  /** Înscrierea la Puls: o completează părintele, câte una de copil. */
  const inscriere = esteInscriere(f.intrebari);
  const plin = locuriRamase === 0;
  const seCompleteaza =
    ecran.la === "completare" && (ecran.raspunsId !== null || (!inchis && !plin));

  const alMeu =
    ecran.la === "completare" && ecran.raspunsId !== null
      ? aleMele.find((r) => r.id === ecran.raspunsId)?.valori
      : undefined;
  const intrebari = faraCereriImposibile(cuGrupele(f.intrebari, grupe), luate, alMeu);
  const pagini = paginileLui(intrebari);
  const nr = Math.min(trecute[trecute.length - 1], pagini.length - 1);
  const pagina = pagini[nr];
  const curate = valoriCurate(intrebari, schita.valori);
  const urmatoarea = paginaUrmatoare(pagini, nr, curate);
  const maiSunt = paginiRamase(pagini, nr, curate);
  const totalPagini = trecute.length + maiSunt.maxim;

  function arataEcranul(nou: Ecran) {
    setEcran(nou);
    setTrecute([0]);
    setErori({});
    setEroare(null);
    setMutare({ intrebare: null });
  }

  function incepe(raspuns: RaspunsPropriu | null) {
    setSchita(
      raspuns
        ? {
            persoane: raspuns.persoane,
            insotitori: raspuns.insotitori,
            valori: raspuns.valori,
          }
        : GOL,
    );
    arataEcranul({ la: "completare", raspunsId: raspuns?.id ?? null });
  }

  /** Pentru al doilea copil rămân scrise datele părinților. */
  function inscrieAltCopil(dupa: Valori) {
    const aleParintilor = paginileLui(f.intrebari)
      .filter((p) => p.intrebari.some((i) => /^p\d/.test(i.camp ?? "")))
      .flatMap((p) => p.intrebari.map((i) => i.id));
    setSchita({
      ...GOL,
      valori: Object.fromEntries(
        Object.entries(dupa).filter(([id]) => aleParintilor.includes(id)),
      ),
    });
    arataEcranul({ la: "completare", raspunsId: null });
  }

  function schimba(peste: Partial<Schita>, intrebareId: string) {
    setSchita((s) => ({ ...s, ...peste }));
    if (erori[intrebareId]) {
      setErori((e) => {
        const ramase = { ...e };
        delete ramase[intrebareId];
        return ramase;
      });
    }
  }

  /** Duce la prima greșeală, și dacă e pe altă pagină. */
  function arataErorile(gasite: Erori, valori: Valori) {
    const drum = drumul(intrebari, valori);
    const cu = drum.findIndex((p) => p.intrebari.some((i) => gasite[i.id]));
    if (cu === -1) {
      // Serverul cere ceva ce pagina asta nu are: s-a modificat formularul.
      setEroare("Formularul s-a schimbat între timp. Reîncarcă pagina și completează-l din nou.");
      return;
    }
    setErori(gasite);
    setTrecute(drum.slice(0, cu + 1).map((p) => pagini.findIndex((x) => x.id === p.id)));
    setMutare({ intrebare: drum[cu].intrebari.find((i) => gasite[i.id])?.id ?? null });
  }

  const trimis = (): RaspunsTrimis => ({
    persoane: schita.persoane.map((p) =>
      p.fel === "pulsist"
        ? { fel: "pulsist", membruId: p.membruId }
        : { fel: "nou", nume: p.nume, clasa: p.clasa, telefon: p.telefon },
    ),
    insotitori: schita.insotitori,
    valori: schita.valori,
  });

  function inainte(catre: number, candva: number) {
    const { erori: gasite } = verificaIntrebarile(pagina.intrebari, trimis());
    if (Object.keys(gasite).length > 0) {
      setEroare("Mai e ceva de completat, vezi mai sus.");
      setErori(gasite);
      setMutare({
        intrebare: pagina.intrebari.find((i) => gasite[i.id])?.id ?? null,
      });
      return;
    }
    setErori({});
    setEroare(null);
    mutatLa.current = candva;
    setTrecute([...trecute, catre]);
    setMutare({ intrebare: null });
  }

  function inapoi() {
    setErori({});
    setEroare(null);
    setTrecute(trecute.slice(0, -1));
    setMutare({ intrebare: null });
  }

  function trimite() {
    if (ecran.la !== "completare") return;
    const { raspunsId } = ecran;
    setEroare(null);

    const verificat = verificaRaspunsul(intrebari, trimis());
    if (Object.keys(verificat.erori).length > 0) {
      setEroare("Mai e ceva de completat, vezi mai sus.");
      arataErorile(verificat.erori, curate);
      return;
    }

    const nume = [
      // Pe o pagină sărită nu s-a ales nimeni, orice ar fi rămas în ea.
      ...(verificat.curat.persoane.length > 0 ? schita.persoane : []).map((p) => p.nume),
      ...verificat.curat.insotitori.map((p) => p.nume),
    ];
    if (previzualizare) {
      arataEcranul({ la: "trimis", nume, raspunsId: null });
      return;
    }

    startTrimitere(async () => {
      try {
        const r = await trimiteRaspunsul(f.cod, raspunsId, verificat.curat, capcana);
        if (r.luate) setLuate(r.luate);
        if (r.reusit) {
          setAleMele(r.aleMele);
          // Cel nou e ultimul: vin în ordinea în care s-au trimis.
          const id = raspunsId ?? r.aleMele[r.aleMele.length - 1]?.id ?? null;
          arataEcranul({ la: "trimis", nume, raspunsId: id });
          return;
        }
        setEroare(r.eroare);
        if (!r.erori) return;

        let valori = schita.valori;
        for (const id of Object.keys(r.erori)) {
          const i = intrebari.find((x) => x.id === id);
          const libere = i && r.luate && locuriLaVariante(i, r.luate, alMeu?.[id]);
          if (libere) valori = { ...valori, [id]: faraPline(valori[id], libere) };
        }
        setSchita((s) => ({ ...s, valori }));
        arataErorile(r.erori, valoriCurate(intrebari, valori));
      } catch {
        setEroare("N-a plecat. Verifică netul și apasă din nou pe Trimite.");
      }
    });
  }

  const numeleDin = (r: RaspunsPropriu) =>
    r.copil || [...r.persoane, ...r.insotitori].map((p) => p.nume).join(", ");
  const abiaTrimis =
    ecran.la === "trimis" ? aleMele.find((r) => r.id === ecran.raspunsId) : undefined;

  return (
    <div
      ref={sus}
      className="flex flex-1 scroll-mt-14 flex-col bg-turcoaz text-maro-inchis"
    >
      <div className="mx-auto w-full max-w-xl flex-1 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12">
        <Image src={logo} alt="Puls" className="h-11 w-auto" preload={!previzualizare} />

        {ecran.la === "trimis" ? (
          <section className="pt-12">
            <span className="facuta-bifa">
              <Icoana nume="bifa" marime={72} grosime={2.4} />
            </span>
            <h1
              data-titlu-ecran
              tabIndex={-1}
              className="mt-6 font-titlu text-[2.375rem] leading-[1.12] outline-none"
            >
              Trimis!
            </h1>
            {f.mesajFinal && <TextFormular text={f.mesajFinal} className="mt-3 text-lg" />}
            {ecran.nume.length > 0 && (
              <p className="mt-3">
                Pe listă: <strong>{ecran.nume.join(", ")}</strong>.
              </p>
            )}
            {abiaTrimis?.copil && (
              <p className="mt-3 text-lg">
                Înscriere pentru <strong>{abiaTrimis.copil}</strong>.
              </p>
            )}
            {inscriere && previzualizare && (
              <p className="card mt-6 bg-hartie p-4">
                Aici apare butonul spre grupul de WhatsApp, după biserica scrisă de
                părinte.
              </p>
            )}
            {abiaTrimis && <Invitatie cod={f.cod} raspuns={abiaTrimis} />}
            {f.butonText && f.butonLink && (
              <a
                href={f.butonLink}
                target="_blank"
                rel="noopener noreferrer"
                className="buton buton-principal mt-7 w-full sm:w-auto"
              >
                {f.butonText}
              </a>
            )}
            <div className="mt-7 flex flex-wrap gap-x-5">
              <button
                type="button"
                className="link decoration-maro"
                onClick={() =>
                  previzualizare
                    ? arataEcranul({ la: "completare", raspunsId: null })
                    : arataEcranul({ la: "dinainte" })
                }
              >
                Modifică răspunsul
              </button>
              {areCine && !previzualizare && (
                <button
                  type="button"
                  className="link decoration-maro"
                  onClick={() => incepe(null)}
                >
                  Completează pentru altcineva
                </button>
              )}
              {abiaTrimis && inscriere && !inchis && (
                <button
                  type="button"
                  className="link decoration-maro"
                  onClick={() => inscrieAltCopil(abiaTrimis.valori)}
                >
                  Înscrie încă un copil
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {nr > 0 && seCompleteaza ? (
              <header className="pt-7 pb-5">
                {pagina.titlu && (
                  <p className="font-bold [overflow-wrap:anywhere]">{f.titlu}</p>
                )}
                <Progres
                  pagina={trecute.length}
                  total={totalPagini}
                  sigur={maiSunt.minim === maiSunt.maxim}
                />
                <h1
                  data-titlu-ecran
                  tabIndex={-1}
                  className="mt-5 font-titlu text-[1.75rem] leading-[1.15] text-balance [overflow-wrap:anywhere] outline-none"
                >
                  {pagina.titlu || f.titlu || "Fără titlu"}
                </h1>
                {pagina.descriere && (
                  <TextFormular
                    text={pagina.descriere}
                    className="mt-3 text-[1.0625rem] leading-relaxed"
                  />
                )}
              </header>
            ) : (
              <header className="pt-7 pb-6">
                <h1
                  data-titlu-ecran
                  tabIndex={-1}
                  className="font-titlu text-[2.375rem] leading-[1.08] text-balance [overflow-wrap:anywhere] outline-none"
                >
                  {f.titlu || "Fără titlu"}
                </h1>
                {f.imagineId && (
                  <Image
                    src={`/api/formulare/imagine/${f.imagineId}`}
                    alt=""
                    width={1200}
                    height={675}
                    unoptimized
                    className="mt-5 h-auto w-full rounded-2xl"
                  />
                )}
                {f.descriere && (
                  <TextFormular
                    text={f.descriere}
                    className="mt-4 text-[1.0625rem] leading-relaxed"
                  />
                )}
                {!inchis && locuriRamase !== null && locuriRamase > 0 && (
                  <p className="mt-4 font-bold">
                    {locuriRamase === 1
                      ? "A mai rămas un singur loc."
                      : `Mai sunt ${locuriRamase} locuri.`}
                  </p>
                )}
                {seCompleteaza && pagini.length > 1 && (
                  <Progres
                    pagina={1}
                    total={totalPagini}
                    sigur={maiSunt.minim === maiSunt.maxim}
                  />
                )}
              </header>
            )}

            {ecran.la === "dinainte" && (
              <section className="card bg-hartie p-5">
                <h2 className="titlu-sectiune">Ai trimis deja răspunsul</h2>
                <ul className="mt-3 flex flex-col divide-y divide-linie">
                  {aleMele.map((r) => (
                    <li key={r.id} className="py-2">
                      <div className="flex items-center gap-3">
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold">
                            {numeleDin(r) || "Răspunsul tău"}
                          </span>
                          <span className="block text-sm text-cenusiu">
                            trimis pe {dataCuAn(dataDinMoment(r.creatLa))}
                          </span>
                        </span>
                        {!inchis && (
                          <button type="button" className="link" onClick={() => incepe(r)}>
                            Modifică
                          </button>
                        )}
                      </div>
                      <Invitatie cod={f.cod} raspuns={r} />
                    </li>
                  ))}
                </ul>
                {!inchis && !plin && (areCine || inscriere) && (
                  <button
                    type="button"
                    className="buton buton-secundar mt-3 w-full"
                    onClick={() =>
                      inscriere
                        ? inscrieAltCopil(aleMele[aleMele.length - 1].valori)
                        : incepe(null)
                    }
                  >
                    {inscriere ? "Înscrie încă un copil" : "Completează pentru altcineva"}
                  </button>
                )}
                {inchis && (
                  <div className="mt-2 text-sm">
                    <p>
                      Formularul s-a închis, deci nu se mai poate modifica.
                      {!f.mesajInchis && " Dacă s-a schimbat ceva, scrie-i liderului tău."}
                    </p>
                    {f.mesajInchis && <TextFormular text={f.mesajInchis} className="mt-2" />}
                  </div>
                )}
              </section>
            )}

            {ecran.la === "completare" && !seCompleteaza ? (
              <section className="card bg-hartie p-5">
                <h2 className="titlu-sectiune">
                  {inchis ? "Formularul s-a închis" : "S-au ocupat toate locurile"}
                </h2>
                {inchis && f.mesajInchis ? (
                  <TextFormular text={f.mesajInchis} className="mt-1" />
                ) : (
                  <p className="mt-1">
                    {inchis
                      ? "Nu mai primim răspunsuri aici."
                      : "Nu mai avem loc pentru alte înscrieri."}{" "}
                    Pentru orice întrebare, scrie-i liderului tău.
                  </p>
                )}
              </section>
            ) : (
              ecran.la === "completare" && (
                <form
                  noValidate
                  className="flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    // A doua apăsare dintr-una dublă pe „Înainte" ar cădea pe „Trimite".
                    if (seTrimite || e.timeStamp - mutatLa.current < 500) return;
                    if (urmatoarea === null) trimite();
                    else inainte(urmatoarea, e.timeStamp);
                  }}
                >
                  {pagina.intrebari.some((i) => esteIntrebare(i.tip) && i.obligatorie) && (
                    <p className="px-1 text-sm">
                      <span aria-hidden className="font-bold text-red-800">
                        *{" "}
                      </span>
                      întrebare obligatorie
                    </p>
                  )}
                  {pagina.intrebari.map((i) =>
                    !esteIntrebare(i.tip) ? (
                      <div key={i.id} className="px-1 pt-5 pb-1">
                        {i.titlu && (
                          <h2 className="font-subtitlu text-xl font-bold">{i.titlu}</h2>
                        )}
                        {i.descriere && (
                          <TextFormular text={i.descriere} className="mt-1" />
                        )}
                      </div>
                    ) : (
                      <section
                        key={i.id}
                        id={`intrebare-${i.id}`}
                        className={`card scroll-mt-4 bg-hartie p-4 sm:p-5 ${
                          erori[i.id] ? "border-2 border-red-600" : ""
                        }`}
                      >
                        <h2
                          id={`titlu-${i.id}`}
                          className="titlu-sectiune [overflow-wrap:anywhere]"
                        >
                          {i.titlu || "Întrebare fără titlu"}
                          {i.obligatorie && <Steluta />}
                        </h2>
                        {i.descriere && (
                          <TextFormular
                            text={i.descriere}
                            className="mt-0.5 text-sm text-cenusiu"
                          />
                        )}
                        <div className="mt-3">
                          {i.tip === "cine" ? (
                            <CineEsti
                              cod={f.cod}
                              idTitlu={`titlu-${i.id}`}
                              grupe={grupe}
                              maiMulti={i.maiMulti}
                              obligatorie={i.obligatorie}
                              telefonMusafir={i.telefonMusafir ?? false}
                              alesi={schita.persoane}
                              raspunsId={ecran.raspunsId}
                              idEroare={erori[i.id] ? `eroare-${i.id}` : undefined}
                              onSchimba={(persoane) => schimba({ persoane }, i.id)}
                            />
                          ) : i.tip === "insotitori" ? (
                            <Insotitori
                              lista={schita.insotitori}
                              onSchimba={(insotitori) => schimba({ insotitori }, i.id)}
                            />
                          ) : (
                            <CampIntrebare
                              intrebare={i}
                              valoare={schita.valori[i.id]}
                              idTitlu={`titlu-${i.id}`}
                              idEroare={erori[i.id] ? `eroare-${i.id}` : undefined}
                              ramase={locuriLaVariante(i, luate, alMeu?.[i.id])}
                              onSchimba={(v) =>
                                schimba(
                                  { valori: { ...schita.valori, [i.id]: v } },
                                  i.id,
                                )
                              }
                            />
                          )}
                        </div>
                        {!erori[i.id] &&
                          nimicDeAles(i, locuriLaVariante(i, luate, alMeu?.[i.id])) && (
                            <p className="mt-2 text-sm font-bold">
                              S-au ocupat toate. Poți merge mai departe fără să alegi.
                            </p>
                          )}
                        {erori[i.id] && (
                          <p
                            id={`eroare-${i.id}`}
                            className="mt-2 text-sm font-bold text-red-700"
                          >
                            {erori[i.id]}
                          </p>
                        )}
                      </section>
                    ),
                  )}

                  {/* Capcana pentru roboți: oamenii nu o văd și nu ajung la ea. */}
                  <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                    <label>
                      Adresa
                      <input
                        name="adresa"
                        tabIndex={-1}
                        autoComplete="off"
                        value={capcana}
                        onChange={(e) => setCapcana(e.target.value)}
                      />
                    </label>
                  </div>

                  {eroare && (
                    <p role="alert" className="card bg-red-50 p-3 text-red-800">
                      {eroare}
                    </p>
                  )}
                  <div className="mt-2 flex gap-3">
                    {trecute.length > 1 && (
                      <button
                        type="button"
                        disabled={seTrimite}
                        className="buton buton-secundar min-h-14"
                        onClick={inapoi}
                      >
                        Înapoi
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={seTrimite}
                      className="buton buton-principal min-h-14 min-w-0 flex-1 text-lg"
                    >
                      {urmatoarea !== null
                        ? "Înainte"
                        : seTrimite
                          ? "Se trimite..."
                          : ecran.raspunsId !== null
                            ? "Salvează modificările"
                            : "Trimite"}
                    </button>
                  </div>
                  {ecran.raspunsId !== null && (
                    <button
                      type="button"
                      className="link self-center decoration-maro"
                      onClick={() => arataEcranul({ la: "dinainte" })}
                    >
                      Renunță
                    </button>
                  )}
                </form>
              )
            )}

            <p className="mt-8 text-sm">
              Răspunsurile ajung doar la coordonatorii lucrării Puls.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Butonul spre grupul părinților; apare doar la înscrierea la Puls. */
function Invitatie({ cod, raspuns }: { cod: string; raspuns: RaspunsPropriu }) {
  if (!raspuns.invitatie) return null;
  const { link, altul } = raspuns.invitatie;
  return (
    <div className="mt-3 flex flex-col items-start gap-1">
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="buton buton-principal w-full sm:w-auto"
        // Doar ca să știe coordonatorul că nu mai trebuie să-i scrie.
        onClick={() => void amDeschisInvitatia(cod, raspuns.id).catch(() => {})}
      >
        Intrați în grupul părinților
      </a>
      {altul && (
        <a
          href={altul.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="link decoration-maro"
        >
          Trimiteți invitația și către {altul.nume}
        </a>
      )}
    </div>
  );
}

/** „Pagina 2 din 4", cu bara ei. Unde se poate sări, totalul e „cel mult". */
function Progres({
  pagina,
  total,
  sigur,
}: {
  pagina: number;
  total: number;
  sigur: boolean;
}) {
  return (
    <div className="mt-4">
      <p className="text-sm font-bold">
        Pagina {pagina} din {sigur ? total : `cel mult ${total}`}
      </p>
      <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-hartie">
        <div
          className="h-full rounded-full bg-maro transition-[width] duration-200 motion-reduce:transition-none"
          style={{ width: `${(pagina / total) * 100}%` }}
        />
      </div>
    </div>
  );
}

/** Cine mai vine: un rând de om, cu numele și dacă e copil sau adult. */
function Insotitori({
  lista,
  onSchimba,
}: {
  lista: InsotitorTrimis[];
  onSchimba: (lista: InsotitorTrimis[]) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {lista.map((om, nr) => (
        <div key={nr} className="flex flex-col gap-2 rounded-xl bg-turcoaz-pal p-3">
          <label>
            <span className="eticheta">Prenume și nume</span>
            <input
              className="camp"
              value={om.nume}
              autoComplete="off"
              autoCapitalize="words"
              maxLength={LIMITE.numePersoana}
              onChange={(e) =>
                onSchimba(
                  lista.map((x, j) => (j === nr ? { ...x, nume: e.target.value } : x)),
                )
              }
            />
          </label>
          <div className="flex items-center gap-5">
            {[false, true].map((adult) => (
              <label
                key={String(adult)}
                className="flex min-h-11 cursor-pointer items-center gap-2"
              >
                <input
                  type="radio"
                  className="h-5 w-5"
                  name={`insotitor-${nr}`}
                  checked={om.adult === adult}
                  onChange={() =>
                    onSchimba(lista.map((x, j) => (j === nr ? { ...x, adult } : x)))
                  }
                />
                {adult ? "Adult" : "Copil"}
              </label>
            ))}
            <button
              type="button"
              className="link ml-auto"
              onClick={() => onSchimba(lista.filter((_, j) => j !== nr))}
            >
              Scoate
              <span className="sr-only"> {om.nume || "rândul"}</span>
            </button>
          </div>
        </div>
      ))}
      {lista.length < LIMITE.insotitori && (
        <button
          type="button"
          className="buton buton-secundar self-start"
          onClick={() => onSchimba([...lista, { nume: "", adult: false }])}
        >
          <Icoana nume="plus" marime={18} />
          {lista.length === 0 ? "Adaugă o persoană" : "Încă o persoană"}
        </button>
      )}
    </div>
  );
}
