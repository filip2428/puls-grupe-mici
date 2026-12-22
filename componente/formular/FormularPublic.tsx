"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";

import { trimiteRaspunsul } from "@/app/f/[cod]/actions";
import logo from "@/componente/brand/logo.svg";
import { CampIntrebare } from "@/componente/formular/CampIntrebare";
import { CineEsti, type OmAles } from "@/componente/formular/CineEsti";
import { Icoana } from "@/componente/Icoane";
import {
  LIMITE,
  type InsotitorTrimis,
  type Intrebare,
  type RaspunsTrimis,
  type Valori,
} from "@/lib/formulare/tipuri";
import { verificaRaspunsul, type Erori } from "@/lib/formulare/verificare";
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
  butonText: string;
  butonLink: string;
};

type Schita = { persoane: OmAles[]; insotitori: InsotitorTrimis[]; valori: Valori };

const GOL: Schita = { persoane: [], insotitori: [], valori: {} };

type Ecran =
  /** `raspunsId` = modifică un răspuns trimis; null = unul nou. */
  | { la: "completare"; raspunsId: number | null }
  | { la: "trimis"; nume: string[] }
  /** S-a trimis deja de pe telefonul ăsta. */
  | { la: "dinainte" };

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
  const sus = useRef<HTMLDivElement>(null);
  const ecranVazut = useRef(ecran);

  // La schimbarea ecranului, pagina o ia de sus.
  useEffect(() => {
    if (ecranVazut.current === ecran) return;
    ecranVazut.current = ecran;
    sus.current?.scrollIntoView({ block: "start" });
    sus.current?.querySelector<HTMLElement>("[data-titlu-ecran]")?.focus({
      preventScroll: true,
    });
  }, [ecran]);

  const areCine = f.intrebari.some((i) => i.tip === "cine");
  const plin = locuriRamase === 0;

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
    setErori({});
    setEroare(null);
    setEcran({ la: "completare", raspunsId: raspuns?.id ?? null });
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

  function arataErorile(gasite: Erori) {
    setErori(gasite);
    const prima = f.intrebari.find((i) => gasite[i.id]);
    if (!prima) return;
    const loc = document.getElementById(`intrebare-${prima.id}`);
    loc?.scrollIntoView({ block: "start", behavior: "smooth" });
    loc
      ?.querySelector<HTMLElement>("input, select, textarea, button")
      ?.focus({ preventScroll: true });
  }

  function trimite() {
    if (ecran.la !== "completare") return;
    const { raspunsId } = ecran;
    setEroare(null);

    const trimis: RaspunsTrimis = {
      persoane: schita.persoane.map((p) =>
        p.fel === "pulsist"
          ? { fel: "pulsist", membruId: p.membruId }
          : { fel: "nou", nume: p.nume, clasa: p.clasa, telefon: p.telefon },
      ),
      insotitori: schita.insotitori,
      valori: schita.valori,
    };
    const verificat = verificaRaspunsul(f.intrebari, trimis);
    if (Object.keys(verificat.erori).length > 0) {
      setEroare("Mai e ceva de completat, vezi mai sus.");
      arataErorile(verificat.erori);
      return;
    }

    const nume = [
      ...schita.persoane.map((p) => p.nume),
      ...schita.insotitori.map((p) => p.nume),
    ];
    if (previzualizare) {
      setEcran({ la: "trimis", nume });
      return;
    }

    startTrimitere(async () => {
      try {
        const r = await trimiteRaspunsul(f.cod, raspunsId, verificat.curat, capcana);
        if (r.reusit) {
          setAleMele(r.aleMele);
          setEcran({ la: "trimis", nume });
          return;
        }
        setEroare(r.eroare);
        if (r.erori) arataErorile(r.erori);
      } catch {
        setEroare("N-a plecat. Verifică netul și apasă din nou pe Trimite.");
      }
    });
  }

  const numeleDin = (r: RaspunsPropriu) =>
    [...r.persoane, ...r.insotitori].map((p) => p.nume).join(", ");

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
            {f.mesajFinal && (
              <p className="mt-3 text-lg whitespace-pre-line">{f.mesajFinal}</p>
            )}
            {ecran.nume.length > 0 && (
              <p className="mt-3">
                Pe listă: <strong>{ecran.nume.join(", ")}</strong>.
              </p>
            )}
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
                    ? setEcran({ la: "completare", raspunsId: null })
                    : setEcran({ la: "dinainte" })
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
            </div>
          </section>
        ) : (
          <>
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
                <p className="mt-4 text-[1.0625rem] leading-relaxed whitespace-pre-line">
                  {f.descriere}
                </p>
              )}
              {!inchis && locuriRamase !== null && locuriRamase > 0 && (
                <p className="mt-4 font-bold">
                  {locuriRamase === 1
                    ? "A mai rămas un singur loc."
                    : `Mai sunt ${locuriRamase} locuri.`}
                </p>
              )}
            </header>

            {ecran.la === "dinainte" && (
              <section className="card bg-hartie p-5">
                <h2 className="titlu-sectiune">Ai trimis deja răspunsul</h2>
                <ul className="mt-3 flex flex-col divide-y divide-linie">
                  {aleMele.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2">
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
                    </li>
                  ))}
                </ul>
                {!inchis && !plin && areCine && (
                  <button
                    type="button"
                    className="buton buton-secundar mt-3 w-full"
                    onClick={() => incepe(null)}
                  >
                    Completează pentru altcineva
                  </button>
                )}
                {inchis && (
                  <p className="mt-2 text-sm">
                    Formularul s-a închis, deci nu se mai poate modifica. Dacă
                    s-a schimbat ceva, scrie-i liderului tău.
                  </p>
                )}
              </section>
            )}

            {ecran.la === "completare" && ecran.raspunsId === null && (inchis || plin) ? (
              <section className="card bg-hartie p-5">
                <h2 className="titlu-sectiune">
                  {inchis ? "Formularul s-a închis" : "S-au ocupat toate locurile"}
                </h2>
                <p className="mt-1">
                  {inchis
                    ? "Nu mai primim răspunsuri aici."
                    : "Nu mai avem loc pentru alte înscrieri."}{" "}
                  Pentru orice întrebare, scrie-i liderului tău.
                </p>
              </section>
            ) : (
              ecran.la === "completare" && (
                <form
                  noValidate
                  className="flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    trimite();
                  }}
                >
                  {f.intrebari.map((i) =>
                    i.tip === "sectiune" ? (
                      <div key={i.id} className="px-1 pt-5 pb-1">
                        {i.titlu && (
                          <h2 className="font-subtitlu text-xl font-bold">{i.titlu}</h2>
                        )}
                        {i.descriere && (
                          <p className="mt-1 whitespace-pre-line">{i.descriere}</p>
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
                          {!i.obligatorie && (
                            <span className="font-sans text-sm font-normal tracking-normal text-cenusiu">
                              {" "}
                              (opțional)
                            </span>
                          )}
                        </h2>
                        {i.descriere && (
                          <p className="mt-0.5 text-sm whitespace-pre-line text-cenusiu">
                            {i.descriere}
                          </p>
                        )}
                        <div className="mt-3">
                          {i.tip === "cine" ? (
                            <CineEsti
                              cod={f.cod}
                              grupe={grupe}
                              maiMulti={i.maiMulti}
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
                              onSchimba={(v) =>
                                schimba(
                                  { valori: { ...schita.valori, [i.id]: v } },
                                  i.id,
                                )
                              }
                            />
                          )}
                        </div>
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
                  <button
                    type="submit"
                    disabled={seTrimite}
                    className="buton buton-principal mt-2 min-h-14 w-full text-lg"
                  >
                    {seTrimite
                      ? "Se trimite..."
                      : ecran.raspunsId !== null
                        ? "Salvează modificările"
                        : "Trimite"}
                  </button>
                  {ecran.raspunsId !== null && (
                    <button
                      type="button"
                      className="link self-center decoration-maro"
                      onClick={() => setEcran({ la: "dinainte" })}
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
