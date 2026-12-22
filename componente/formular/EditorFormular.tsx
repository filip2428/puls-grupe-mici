"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { CampData } from "@/componente/CampData";
import { Bifa, EditorIntrebare } from "@/componente/formular/EditorIntrebare";
import { FormularPublic } from "@/componente/formular/FormularPublic";
import {
  copieInLucru,
  dinLucru,
  inLucru,
  intrebareInLucru,
  muta,
  sectiunile,
  sectiunileDupa,
  type IntrebareInLucru,
} from "@/componente/formular/legaturi";
import { PozaFormular } from "@/componente/formular/PozaFormular";
import { useSalvareEditor } from "@/componente/formular/salvareEditor";
import { Icoana } from "@/componente/Icoane";
import { esteInscriere } from "@/lib/formulare/inscriere";
import type { FormularDeEditat } from "@/lib/formulare/pregatire";
import {
  LIMITE,
  ORDINEA_TIPURILOR,
  TIPURI,
  esteIntrebare,
  esteSpecial,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";
import type { GrupaPublica } from "@/lib/interogari/formulare";
import { dataNumerica } from "@/lib/util/date";

export type IntalnireDeLegat = { id: number; titlu: string; data: string };

type FormularInLucru = Omit<FormularDeEditat, "intrebari"> & {
  intrebari: IntrebareInLucru[];
};

/** Ultima ștearsă, cât se mai poate pune la loc. */
type Stearsa = {
  intrebare: IntrebareInLucru;
  /** Id-ul celei de după ea; null dacă era ultima. */
  inainteDe: string | null;
};

/** Editorul de formulare. Se salvează singur; vezi `useSalvareEditor`. */
export function EditorFormular({
  formularId,
  cod,
  deschis,
  initial,
  grupe,
  intalniri,
  raspunsuriPeIntrebare,
}: {
  formularId: number;
  cod: string;
  /** Oamenii îl completează deja: ce schimbi se vede imediat. */
  deschis: boolean;
  initial: FormularDeEditat;
  grupe: GrupaPublica[];
  intalniri: IntalnireDeLegat[];
  raspunsuriPeIntrebare: Record<string, number>;
}) {
  const router = useRouter();
  const [f, setF] = useState<FormularInLucru>(() => ({
    ...initial,
    intrebari: initial.intrebari.map(inLucru),
  }));
  const [deschisa, setDeschisa] = useState<string | null>(null);
  /** Unde se pune întrebarea nouă; null = alegerea tipului e închisă. */
  const [adaugaLa, setAdaugaLa] = useState<number | null>(null);
  const [stearsa, setStearsa] = useState<Stearsa | null>(null);
  /** Întrebarea trasă cu mouse-ul și locul dintre rânduri în care ar cădea. */
  const [trasa, setTrasa] = useState<{ de: number; la: number } | null>(null);
  const [previzualizare, setPrevizualizare] = useState(false);
  const [seInchide, setSeInchide] = useState(false);

  // Ce pleacă la server și ce se vede în previzualizare: forma curată.
  const curat = useMemo<FormularDeEditat>(
    () => ({ ...f, intrebari: dinLucru(f.intrebari) }),
    [f],
  );
  const { nesalvat, eroare, salveaza } = useSalvareEditor(formularId, curat);

  const pune = (peste: Partial<FormularInLucru>) => setF((x) => ({ ...x, ...peste }));
  const punIntrebari = (cum: (lista: IntrebareInLucru[]) => IntrebareInLucru[]) =>
    setF((x) => ({ ...x, intrebari: cum(x.intrebari) }));

  /** Aduce rândul în ecran; cu `focus`, degetul (sau cititorul) ajunge în el. */
  function arata(id: string, focus?: "titlu" | "rand") {
    requestAnimationFrame(() => {
      const loc = document.getElementById(`editor-${id}`);
      loc?.scrollIntoView({ block: "nearest" });
      if (focus === "titlu") loc?.querySelector<HTMLElement>("[data-titlu]")?.focus();
      if (focus === "rand") loc?.focus({ preventScroll: true });
    });
  }

  function insereaza(noua: IntrebareInLucru, loc: number) {
    punIntrebari((l) => [...l.slice(0, loc), noua, ...l.slice(loc)]);
    setAdaugaLa(null);
    setDeschisa(noua.id);
  }

  function adauga(tip: TipIntrebare, loc: number) {
    const noua = intrebareInLucru(tip);
    insereaza(noua, loc);
    // „Cine ești" e una singură: cea ștearsă nu mai are unde să se întoarcă.
    if (esteSpecial(tip) && stearsa?.intrebare.tip === tip) setStearsa(null);
    arata(noua.id, "titlu");
  }

  function mutaIntrebarea(de: number, la: number) {
    const id = f.intrebari[de].id;
    punIntrebari((l) => muta(l, de, la));
    setAdaugaLa(null);
    arata(id);
  }

  async function gata() {
    setSeInchide(true);
    if (await salveaza()) router.push(`/admin/formulare/${formularId}`);
    else setSeInchide(false);
  }

  const lista = f.intrebari;
  const areOameni = lista.some((i) => esteSpecial(i.tip));
  const areCine = lista.some((i) => i.tip === "cine");
  const inscriere = esteInscriere(lista);
  const plin = lista.length >= LIMITE.intrebari;
  const cateSectiuni = sectiunile(lista).length + 1;
  const numeleGrupelor = grupe.map((g) => g.nume);
  const loculStersei = stearsa
    ? lista.findIndex((i) => i.id === stearsa.inainteDe)
    : -1;

  /** Al câtelea e: întrebările se numără între ele, secțiunile între ele. */
  function numarul(loc: number): number | null {
    const { tip } = lista[loc];
    const pana = lista.slice(0, loc + 1);
    if (tip === "pagina") return pana.filter((x) => x.tip === "pagina").length + 1;
    return esteIntrebare(tip) ? pana.filter((x) => esteIntrebare(x.tip)).length : null;
  }

  const randulStersei = stearsa && (
    <RandulStersei
      stearsa={stearsa}
      raspunsuri={raspunsuriPeIntrebare[stearsa.intrebare.id] ?? 0}
      sePoate={!plin}
      onPuneLaLoc={() => {
        const loc = loculStersei === -1 ? lista.length : loculStersei;
        insereaza(stearsa.intrebare, loc);
        setStearsa(null);
        arata(stearsa.intrebare.id, "rand");
      }}
    />
  );

  /** Sub întrebarea deschisă sau la capătul listei. */
  const adaugare = (loc: number) =>
    adaugaLa === loc ? (
      <AlegeTipul
        folosite={lista}
        onAlege={(tip) => adauga(tip, loc)}
        onRenunta={() => setAdaugaLa(null)}
      />
    ) : plin ? (
      loc === lista.length && (
        <p className="text-sm text-cenusiu">
          Ai ajuns la {LIMITE.intrebari} de rânduri, cât încap într-un formular.
        </p>
      )
    ) : (
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-label="Adaugă întrebare"
          className="buton buton-secundar px-2"
          onClick={() => setAdaugaLa(loc)}
        >
          <Icoana nume="plus" marime={20} className="shrink-0" />
          Întrebare
        </button>
        <button
          type="button"
          aria-label="Adaugă secțiune"
          className="buton buton-secundar px-2"
          onClick={() => adauga("pagina", loc)}
        >
          <Icoana nume="plus" marime={20} className="shrink-0" />
          Secțiune
        </button>
      </div>
    );

  return (
    <>
      <div className="flex flex-col gap-5">
        {deschis && (
          <p className="card bg-turcoaz-pal p-3 text-sm">
            Formularul e deschis: ce schimbi aici se vede imediat la cei care îl
            completează.
          </p>
        )}

        <section className="card flex flex-col gap-3 p-4">
          <label>
            <span className="eticheta">Titlul</span>
            <input
              className="camp text-lg font-bold"
              value={f.titlu}
              maxLength={LIMITE.titlu}
              onChange={(e) => pune({ titlu: e.target.value })}
            />
          </label>
          <label>
            <span className="eticheta">Descrierea (opțional)</span>
            <textarea
              className="camp"
              rows={4}
              value={f.descriere}
              maxLength={LIMITE.descriere}
              onChange={(e) => pune({ descriere: e.target.value })}
            />
          </label>
          <PozaFormular
            imagineId={f.imagineId}
            onSchimba={(imagineId) => pune({ imagineId })}
          />
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="titlu-sectiune">Întrebările</h2>
          {cateSectiuni > 1 && (
            <p className="flex min-h-14 items-center rounded-[0.875rem] bg-turcoaz px-4 py-3 font-subtitlu font-bold">
              Secțiunea 1 din {cateSectiuni} · Începutul
            </p>
          )}
          {lista.map((i, loc) => (
            <Fragment key={i.id}>
              {loculStersei === loc && randulStersei}
              <div
                className={`relative ${i.tip === "pagina" ? "mt-4" : ""}`}
                onDragOver={(e) => {
                  if (!trasa) return;
                  e.preventDefault();
                  const { top, height } = e.currentTarget.getBoundingClientRect();
                  const la = e.clientY > top + height / 2 ? loc + 1 : loc;
                  if (la !== trasa.la) setTrasa({ ...trasa, la });
                }}
                onDrop={(e) => {
                  if (!trasa) return;
                  e.preventDefault();
                  const { de, la } = trasa;
                  setTrasa(null);
                  mutaIntrebarea(de, la > de ? la - 1 : la);
                }}
              >
                {trasa &&
                  (trasa.la === loc ||
                    (trasa.la === lista.length && loc === lista.length - 1)) && (
                    <span
                      aria-hidden
                      className={`absolute inset-x-0 z-10 h-1 rounded-full bg-portocaliu ${
                        trasa.la === loc ? "-top-2" : "-bottom-2"
                      }`}
                    />
                  )}
                <Maner
                  onTrage={(e) => {
                    // Fără date puse, Firefox nu pornește.
                    e.dataTransfer.setData("text/plain", i.titlu);
                    e.dataTransfer.effectAllowed = "move";
                    const rand = e.currentTarget.parentElement;
                    if (rand) e.dataTransfer.setDragImage(rand, 0, 20);
                    setTrasa({ de: loc, la: loc });
                  }}
                  onGata={() => setTrasa(null)}
                />
                <EditorIntrebare
                  intrebare={i}
                  numar={numarul(loc)}
                  sectiuni={cateSectiuni}
                  dupa={sectiunileDupa(lista, loc)}
                  grupe={numeleGrupelor}
                  deschisa={deschisa === i.id}
                  prima={loc === 0}
                  ultima={loc === lista.length - 1}
                  sePoateCopia={!plin}
                  onDeschide={() => {
                    setDeschisa(i.id);
                    setAdaugaLa(null);
                    arata(i.id, "rand");
                  }}
                  onStrange={() => {
                    setDeschisa(null);
                    setAdaugaLa(null);
                    arata(i.id, "rand");
                  }}
                  onSchimba={(peste) =>
                    punIntrebari((l) =>
                      l.map((x) => (x.id === i.id ? { ...x, ...peste } : x)),
                    )
                  }
                  onMuta={(cu) => mutaIntrebarea(loc, loc + cu)}
                  onCopiaza={() => {
                    const copia = copieInLucru(i);
                    insereaza(copia, loc + 1);
                    arata(copia.id, "rand");
                  }}
                  onSterge={() => {
                    punIntrebari((l) => l.filter((x) => x.id !== i.id));
                    setDeschisa(null);
                    setAdaugaLa(null);
                    setStearsa({ intrebare: i, inainteDe: lista[loc + 1]?.id ?? null });
                  }}
                />
              </div>
              {deschisa === i.id && adaugare(loc + 1)}
            </Fragment>
          ))}
          {loculStersei === -1 && randulStersei}
          {(lista.length === 0 || deschisa !== lista[lista.length - 1].id) &&
            adaugare(lista.length)}
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="titlu-sectiune">Reguli</h2>
          {!inscriere && (
            <Bifa
              text="O singură dată de persoană"
              explicatie={
                areCine
                  ? "Cine a trimis deja răspunsul nu-l mai poate trimite încă o dată. Îl poate modifica de pe telefonul lui."
                  : "Fără „Cine ești”, merge doar după telefon: un răspuns de pe fiecare."
              }
              bifat={f.unSingurRaspuns}
              onSchimba={(unSingurRaspuns) => pune({ unSingurRaspuns })}
            />
          )}
          <Inchidere
            valoare={f.inchideLa}
            onSchimba={(inchideLa) => pune({ inchideLa })}
          />
          {areOameni && (
            <label>
              <span className="eticheta">Câte locuri sunt (opțional)</span>
              <input
                className="camp max-w-40"
                inputMode="numeric"
                placeholder="oricâte"
                value={f.locuri ?? ""}
                maxLength={4}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, ""));
                  pune({ locuri: n > 0 ? Math.min(n, 5000) : null });
                }}
              />
              <span className="mt-1 block text-sm text-cenusiu">
                Se numără toți, cu tot cu însoțitori.
              </span>
            </label>
          )}
          <label>
            <span className="eticheta">Pentru ce întâlnire e (opțional)</span>
            <select
              className="camp"
              value={f.evenimentId ?? ""}
              onChange={(e) =>
                pune({ evenimentId: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">Nicio întâlnire</option>
              {intalniri.map((e) => (
                <option key={e.id} value={e.id}>
                  {dataNumerica(e.data)} · {e.titlu}
                </option>
              ))}
            </select>
          </label>
          {areOameni && f.evenimentId !== null && (
            <Bifa
              text="Prezența se face după înscrieri"
              explicatie="Pe foaia de prezență a întâlnirii apar cei înscriși aici, nu tot Pulsul. Nu bifa la un formular de feedback."
              bifat={f.prezentaDupaInscrieri}
              onSchimba={(prezentaDupaInscrieri) => pune({ prezentaDupaInscrieri })}
            />
          )}
        </section>

        {inscriere && (
          <section className="card flex flex-col gap-3 p-4">
            <div>
              <h2 className="titlu-sectiune">Grupurile de WhatsApp</h2>
              <p className="mt-0.5 text-sm text-cenusiu">
                După ce trimite, părintele vede butonul spre un singur grup, după
                biserica scrisă de el. În WhatsApp, linkul e la informațiile
                grupului, „Invită prin link”.
              </p>
            </div>
            <LinkGrup
              eticheta="Părinții din Harvest"
              valoare={f.grupHarvest}
              onSchimba={(grupHarvest) => pune({ grupHarvest })}
            />
            <LinkGrup
              eticheta="Părinții din afară"
              valoare={f.grupAltii}
              onSchimba={(grupAltii) => pune({ grupAltii })}
            />
          </section>
        )}

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="titlu-sectiune">După ce trimite</h2>
          <label>
            <span className="eticheta">Mesajul (opțional)</span>
            <textarea
              className="camp"
              rows={3}
              value={f.mesajFinal}
              maxLength={LIMITE.descriere}
              onChange={(e) => pune({ mesajFinal: e.target.value })}
            />
          </label>
          {/* La înscriere, butonul e cel spre grup; al doilea doar ar încurca. */}
          {(!inscriere || f.butonText || f.butonLink) && (
            <>
              <label>
                <span className="eticheta">Un buton (opțional)</span>
                <input
                  className="camp"
                  value={f.butonText}
                  maxLength={60}
                  placeholder="Intră în grupul de WhatsApp"
                  onChange={(e) => pune({ butonText: e.target.value })}
                />
              </label>
              <label>
                <span className="eticheta">Unde duce butonul</span>
                <input
                  className="camp"
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={f.butonLink}
                  maxLength={500}
                  placeholder="https://chat.whatsapp.com/..."
                  onChange={(e) => pune({ butonLink: e.target.value })}
                />
              </label>
            </>
          )}
          <label>
            <span className="eticheta">Mesajul după ce se închide (opțional)</span>
            <textarea
              className="camp"
              rows={3}
              value={f.mesajInchis}
              maxLength={LIMITE.descriere}
              placeholder={MESAJ_INCHIS}
              onChange={(e) => pune({ mesajInchis: e.target.value })}
            />
            <span className="mt-1 block text-sm text-cenusiu">
              Îl vede cine deschide linkul prea târziu.
            </span>
          </label>
        </section>
      </div>

      <div className="bara-jos">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 pt-2.5 pb-3">
          <p role="status" className="min-h-5 text-[0.8125rem] leading-5">
            {eroare ? (
              <span className="font-bold text-red-700">Nesalvat. {eroare}</span>
            ) : nesalvat ? (
              <span className="text-cenusiu">Se salvează...</span>
            ) : (
              <span className="flex items-center gap-1 font-semibold">
                <Icoana nume="bifa" marime={16} grosime={2.6} />
                Salvat
              </span>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="buton buton-secundar"
              onClick={() => setPrevizualizare(true)}
            >
              Vezi cum arată
            </button>
            <button
              type="button"
              className="buton buton-principal"
              disabled={seInchide}
              onClick={gata}
            >
              {seInchide ? "Se salvează..." : "Gata"}
            </button>
          </div>
        </div>
      </div>

      {previzualizare && (
        <Previzualizare onInchide={() => setPrevizualizare(false)}>
          <FormularPublic
            formular={{ cod, ...curat }}
            grupe={grupe}
            aleMele={[]}
            locuriRamase={f.locuri}
            inchis={false}
            previzualizare
          />
        </Previzualizare>
      )}
    </>
  );
}

function LinkGrup({
  eticheta,
  valoare,
  onSchimba,
}: {
  eticheta: string;
  valoare: string;
  onSchimba: (valoare: string) => void;
}) {
  return (
    <label>
      <span className="eticheta">{eticheta}</span>
      <input
        className="camp"
        type="url"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        value={valoare}
        maxLength={500}
        placeholder="https://chat.whatsapp.com/..."
        onChange={(e) => onSchimba(e.target.value)}
      />
    </label>
  );
}

/** Ce scrie în locul mesajului de închidere, dacă îl lasă gol. */
const MESAJ_INCHIS =
  "Nu mai primim răspunsuri aici. Pentru orice întrebare, scrie-i liderului tău.";

/**
 * Mânerul de tras, în stânga rândului. Doar pe ecran lat și cu mouse; pe
 * telefon și din tastatură se mută cu săgețile din întrebarea deschisă.
 */
function Maner({
  onTrage,
  onGata,
}: {
  onTrage: (e: React.DragEvent<HTMLSpanElement>) => void;
  onGata: () => void;
}) {
  return (
    <span
      draggable
      aria-hidden
      title="Trage ca s-o muți"
      className="absolute top-1.5 -left-11 hidden h-11 w-11 cursor-grab items-center justify-center text-cenusiu lg:pointer-fine:flex"
      onDragStart={onTrage}
      onDragEnd={onGata}
    >
      <svg width={12} height={20} viewBox="0 0 12 20" fill="currentColor">
        {[3, 10, 17].map((y) => (
          <Fragment key={y}>
            <circle cx={2.5} cy={y} r={1.8} />
            <circle cx={9.5} cy={y} r={1.8} />
          </Fragment>
        ))}
      </svg>
    </span>
  );
}

/** Rândul care ține locul întrebării șterse, cât te poți răzgândi. */
function RandulStersei({
  stearsa: { intrebare: i },
  raspunsuri,
  sePoate,
  onPuneLaLoc,
}: {
  stearsa: Stearsa;
  raspunsuri: number;
  sePoate: boolean;
  onPuneLaLoc: () => void;
}) {
  return (
    <div role="status" className="card flex items-center gap-3 bg-insigna p-3">
      <p className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
        Ai șters „{i.titlu || TIPURI[i.tip].nume}”.
        {i.tip === "pagina" && " Întrebările din ea au rămas, la secțiunea dinainte."}
        {raspunsuri > 0 &&
          ` ${raspunsuri === 1 ? "Un răspuns" : `${raspunsuri} răspunsuri`} la ea nu se mai văd.`}
      </p>
      {sePoate && (
        <button type="button" className="link shrink-0" onClick={onPuneLaLoc}>
          Pune-o la loc
        </button>
      )}
    </div>
  );
}

/** Tipurile de întrebări. Cele care știu de pulsiști stau primele, o dată fiecare. */
function AlegeTipul({
  folosite,
  onAlege,
  onRenunta,
}: {
  folosite: IntrebareInLucru[];
  onAlege: (tip: TipIntrebare) => void;
  onRenunta: () => void;
}) {
  const libere = ORDINEA_TIPURILOR.filter(
    (t) => !esteSpecial(t) || !folosite.some((i) => i.tip === t),
  );
  const titlu = useRef<HTMLHeadingElement>(null);
  // Butonul apăsat a dispărut: de aici se merge mai departe cu tastatura.
  useEffect(() => {
    titlu.current?.focus({ preventScroll: true });
    titlu.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div className="card border-2 border-portocaliu p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 ref={titlu} tabIndex={-1} className="titlu-mic scroll-mb-80 outline-none">
          Ce fel de întrebare?
        </h3>
        <button type="button" className="link" onClick={onRenunta}>
          Renunță
        </button>
      </div>
      <ul className="mt-1 grid gap-x-3 sm:grid-cols-2">
        {libere.map((t) => (
          <li key={t}>
            <button
              type="button"
              className="flex min-h-12 w-full flex-col justify-center rounded-xl px-2 py-1.5 text-left hover:bg-(--atingere)"
              onClick={() => onAlege(t)}
            >
              <span className="font-bold">{TIPURI[t].nume}</span>
              <span className="text-sm text-cenusiu">{TIPURI[t].explicatie}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Inchidere({
  valoare,
  onSchimba,
}: {
  valoare: string | null;
  onSchimba: (valoare: string | null) => void;
}) {
  const data = valoare?.slice(0, 10) ?? "";
  const ora = valoare?.slice(11) ?? "23:59";
  const [scoateri, setScoateri] = useState(0);
  return (
    <div>
      <span className="eticheta">Se închide singur (opțional)</span>
      <div className="flex flex-wrap items-center gap-x-2">
        <div className="flex-1">
          {/* Cheia: câmpul de dată își ține singur valoarea, deci la „Scoate" îl refacem. */}
          <CampData
            key={scoateri}
            name="inchide-data"
            defaultValue={data}
            onSchimba={(d) => onSchimba(d ? `${d}T${ora}` : null)}
          />
        </div>
        {data && (
          <>
            <input
              type="time"
              aria-label="Ora la care se închide"
              className="camp w-32"
              value={ora}
              onChange={(e) => e.target.value && onSchimba(`${data}T${e.target.value}`)}
            />
            <button
              type="button"
              className="link"
              onClick={() => {
                setScoateri((n) => n + 1);
                onSchimba(null);
              }}
            >
              Scoate
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Previzualizare({
  children,
  onInchide,
}: {
  children: React.ReactNode;
  onInchide: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} onClose={onInchide} aria-label="Cum arată formularul" className="facuta">
      <div className="flex min-h-full flex-col">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-maro py-1 pr-2 pl-4 text-piersica">
          <p className="text-sm font-bold">Așa îl văd ei. De aici nu se trimite nimic.</p>
          <button
            type="button"
            className="min-h-11 shrink-0 px-3 font-subtitlu font-bold underline underline-offset-2"
            onClick={() => ref.current?.close()}
          >
            Închide
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
