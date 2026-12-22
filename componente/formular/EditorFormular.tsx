"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CampData } from "@/componente/CampData";
import { Bifa, EditorIntrebare } from "@/componente/formular/EditorIntrebare";
import { FormularPublic } from "@/componente/formular/FormularPublic";
import { PozaFormular } from "@/componente/formular/PozaFormular";
import { useSalvareEditor } from "@/componente/formular/salvareEditor";
import { Icoana } from "@/componente/Icoane";
import type { FormularDeEditat } from "@/lib/formulare/pregatire";
import {
  LIMITE,
  ORDINEA_TIPURILOR,
  TIPURI,
  copieIntrebare,
  esteSpecial,
  intrebareNoua,
  type Intrebare,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";
import type { GrupaPublica } from "@/lib/interogari/formulare";
import { dataNumerica } from "@/lib/util/date";

export type IntalnireDeLegat = { id: number; titlu: string; data: string };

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
  const [f, setF] = useState(initial);
  const [deschisa, setDeschisa] = useState<string | null>(null);
  /** Unde se pune întrebarea nouă; null = alegerea tipului e închisă. */
  const [adaugaLa, setAdaugaLa] = useState<number | null>(null);
  const [stearsa, setStearsa] = useState<{ intrebare: Intrebare; loc: number } | null>(
    null,
  );
  const [previzualizare, setPrevizualizare] = useState(false);
  const [seInchide, setSeInchide] = useState(false);
  const { nesalvat, eroare, salveaza } = useSalvareEditor(formularId, f);

  const pune = (peste: Partial<FormularDeEditat>) => setF((x) => ({ ...x, ...peste }));
  const punIntrebari = (cum: (lista: Intrebare[]) => Intrebare[]) =>
    setF((x) => ({ ...x, intrebari: cum(x.intrebari) }));

  function arata(id: string, focus = false) {
    requestAnimationFrame(() => {
      const loc = document.getElementById(`editor-${id}`);
      loc?.scrollIntoView({ block: "nearest" });
      if (focus) loc?.querySelector<HTMLElement>("[data-titlu]")?.focus();
    });
  }

  function adauga(tip: TipIntrebare, loc: number) {
    const noua = intrebareNoua(tip);
    punIntrebari((l) => [...l.slice(0, loc), noua, ...l.slice(loc)]);
    setAdaugaLa(null);
    setDeschisa(noua.id);
    arata(noua.id, true);
  }

  function muta(loc: number, cu: -1 | 1) {
    const id = f.intrebari[loc].id;
    punIntrebari((l) => {
      const nou = [...l];
      [nou[loc], nou[loc + cu]] = [nou[loc + cu], nou[loc]];
      return nou;
    });
    arata(id);
  }

  async function gata() {
    setSeInchide(true);
    if (await salveaza()) router.push(`/admin/formulare/${formularId}`);
    else setSeInchide(false);
  }

  const areOameni = f.intrebari.some((i) => esteSpecial(i.tip));
  const areCine = f.intrebari.some((i) => i.tip === "cine");
  const cateLaStearsa = stearsa ? (raspunsuriPeIntrebare[stearsa.intrebare.id] ?? 0) : 0;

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
          {f.intrebari.map((i, loc) => (
            <div key={i.id} className="flex flex-col gap-2.5">
              {adaugaLa === loc && (
                <AlegeTipul
                  folosite={f.intrebari}
                  onAlege={(tip) => adauga(tip, loc)}
                  onRenunta={() => setAdaugaLa(null)}
                />
              )}
              <EditorIntrebare
                intrebare={i}
                numar={
                  i.tip === "sectiune"
                    ? null
                    : f.intrebari.slice(0, loc + 1).filter((x) => x.tip !== "sectiune")
                        .length
                }
                deschisa={deschisa === i.id}
                prima={loc === 0}
                ultima={loc === f.intrebari.length - 1}
                onDeschide={() => {
                  setDeschisa(i.id);
                  arata(i.id);
                }}
                onSchimba={(peste) =>
                  punIntrebari((l) =>
                    l.map((x) => (x.id === i.id ? { ...x, ...peste } : x)),
                  )
                }
                onMuta={(cu) => muta(loc, cu)}
                onCopiaza={() => {
                  const copia = copieIntrebare(i);
                  punIntrebari((l) => [
                    ...l.slice(0, loc + 1),
                    copia,
                    ...l.slice(loc + 1),
                  ]);
                  setDeschisa(copia.id);
                  arata(copia.id);
                }}
                onSterge={() => {
                  punIntrebari((l) => l.filter((x) => x.id !== i.id));
                  setDeschisa(null);
                  setStearsa({ intrebare: i, loc });
                }}
                onAdaugaSub={() => setAdaugaLa(loc + 1)}
              />
            </div>
          ))}

          {stearsa && (
            <div role="status" className="card flex items-center gap-3 bg-insigna p-3">
              <p className="min-w-0 flex-1 text-sm">
                Ai șters „{stearsa.intrebare.titlu || TIPURI[stearsa.intrebare.tip].nume}”.
                {cateLaStearsa > 0 &&
                  ` ${cateLaStearsa === 1 ? "Un răspuns" : `${cateLaStearsa} răspunsuri`} la ea nu se mai văd.`}
              </p>
              <button
                type="button"
                className="link shrink-0"
                onClick={() => {
                  punIntrebari((l) => [
                    ...l.slice(0, stearsa.loc),
                    stearsa.intrebare,
                    ...l.slice(stearsa.loc),
                  ]);
                  setStearsa(null);
                }}
              >
                Pune-o la loc
              </button>
            </div>
          )}

          {adaugaLa === f.intrebari.length ? (
            <AlegeTipul
              folosite={f.intrebari}
              onAlege={(tip) => adauga(tip, f.intrebari.length)}
              onRenunta={() => setAdaugaLa(null)}
            />
          ) : (
            f.intrebari.length < LIMITE.intrebari && (
              <button
                type="button"
                className="buton buton-secundar w-full"
                onClick={() => setAdaugaLa(f.intrebari.length)}
              >
                <Icoana nume="plus" marime={20} />
                Adaugă o întrebare
              </button>
            )
          )}
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="titlu-sectiune">Reguli</h2>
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
        </section>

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
            formular={{
              cod,
              ...f,
              intrebari: f.intrebari.map((i) => ({
                ...i,
                variante: i.variante.filter((v) => v.trim()),
              })),
            }}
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

/** Tipurile de întrebări. Cele care știu de pulsiști stau primele, o dată fiecare. */
function AlegeTipul({
  folosite,
  onAlege,
  onRenunta,
}: {
  folosite: Intrebare[];
  onAlege: (tip: TipIntrebare) => void;
  onRenunta: () => void;
}) {
  const libere = ORDINEA_TIPURILOR.filter(
    (t) => !esteSpecial(t) || !folosite.some((i) => i.tip === t),
  );
  return (
    <div className="card border-2 border-portocaliu p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="titlu-mic">Ce fel de întrebare?</h3>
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
      <div className="flex items-center gap-2">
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
