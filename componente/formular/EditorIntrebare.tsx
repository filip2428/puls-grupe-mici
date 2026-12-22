"use client";

import { Icoana } from "@/componente/Icoane";
import {
  adaugaVarianta,
  lipesteVariante,
  numeSectiune,
  schimbaTipul,
  schimbaVarianta,
  type IntrebareInLucru,
  type Sectiune,
  type Varianta,
} from "@/componente/formular/legaturi";
import {
  CAMPURI_FISA,
  FARA_GRUP_MIC,
  LA_TRIMITERE,
  LIMITE,
  ORDINEA_TIPURILOR,
  TIPURI,
  areVariante,
  esteIntrebare,
  esteSpecial,
  poateSari,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";

type Schimba = (peste: Partial<IntrebareInLucru>) => void;

/** Cât loc are un buton cu un singur desen: un deget întreg. */
const BUTON_DESEN =
  "flex h-11 min-w-11 items-center justify-center rounded-xl disabled:opacity-30";

/**
 * O întrebare din editor. Închisă, e un rând pe care îl recunoști; atinsă, se
 * deschide pe loc cu tot ce se poate schimba la ea. Una singură e deschisă
 * odată, ca pe telefon să vezi și ce e în jur.
 *
 * Tot așa se lucrează și la o „secțiune nouă", doar că ea arată ca un început
 * de pagină, nu ca o întrebare.
 */
export function EditorIntrebare({
  intrebare: i,
  numar,
  sectiuni,
  dupa,
  grupe,
  deschisa,
  prima,
  ultima,
  sePoateCopia,
  onDeschide,
  onStrange,
  onSchimba,
  onMuta,
  onCopiaza,
  onSterge,
}: {
  intrebare: IntrebareInLucru;
  /** La întrebări și la secțiuni; null la „Titlu și text", care n-are număr. */
  numar: number | null;
  /** Câte secțiuni are formularul, cu tot cu prima. */
  sectiuni: number;
  /** Secțiunile de după ea: singurele la care se poate sări. */
  dupa: Sectiune[];
  /** Numele grupelor de acum, pentru „grupa". */
  grupe: string[];
  deschisa: boolean;
  prima: boolean;
  ultima: boolean;
  sePoateCopia: boolean;
  onDeschide: () => void;
  onStrange: () => void;
  onSchimba: Schimba;
  onMuta: (cu: -1 | 1) => void;
  onCopiaza: () => void;
  onSterge: () => void;
}) {
  const special = esteSpecial(i.tip);
  const pagina = i.tip === "pagina";
  const intreaba = esteIntrebare(i.tip);
  const locul = pagina
    ? `Secțiunea ${numar} din ${sectiuni}`
    : numar !== null
      ? `Întrebarea ${numar}`
      : TIPURI[i.tip].nume;

  if (!deschisa) {
    if (pagina) {
      const urmeaza = numeleDestinatiei(i.apoi, dupa);
      return (
        <button
          type="button"
          id={`editor-${i.id}`}
          className="flex min-h-14 w-full scroll-mb-32 items-center gap-3 rounded-[0.875rem] bg-turcoaz px-4 py-3 text-left"
          aria-expanded={false}
          onClick={onDeschide}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-subtitlu font-bold [overflow-wrap:anywhere]">
              {locul}
              {i.titlu && ` · ${i.titlu}`}
            </span>
            {urmeaza && <span className="block text-sm">După ea: {urmeaza}</span>}
          </span>
          <span className="link shrink-0 decoration-maro" aria-hidden>
            Modifică
          </span>
        </button>
      );
    }

    const variante = i.variante.map((v) => v.text.trim()).filter(Boolean);
    const detalii = [
      areVariante(i.tip) && variante.length > 0
        ? `${TIPURI[i.tip].nume}: ${variante.join(", ")}`
        : TIPURI[i.tip].nume,
      intreaba && i.obligatorie ? "obligatorie" : "",
      i.camp ? "merge pe fișă" : "",
      areVariante(i.tip) && i.cuLimite ? "cu locuri" : "",
      sare(i, dupa) ? "sare la altă secțiune" : "",
    ];
    return (
      <button
        type="button"
        id={`editor-${i.id}`}
        className={`card flex w-full scroll-mb-32 items-center gap-3 p-4 text-left active:scale-100 ${
          intreaba ? "" : "bg-insigna"
        }`}
        aria-expanded={false}
        onClick={onDeschide}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-bold [overflow-wrap:anywhere]">
            {numar !== null && <span className="text-cenusiu">{numar}. </span>}
            {i.titlu || (intreaba ? "Întrebare fără text" : "Titlu și text")}
          </span>
          <span className="block text-sm text-cenusiu [overflow-wrap:anywhere]">
            {detalii.filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="link shrink-0" aria-hidden>
          Modifică
        </span>
      </button>
    );
  }

  return (
    <div
      id={`editor-${i.id}`}
      role="group"
      aria-label={i.titlu ? `${locul}: ${i.titlu}` : locul}
      tabIndex={-1}
      className="card scroll-mt-4 scroll-mb-32 overflow-hidden border-2 border-portocaliu outline-none"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 ${
          pagina ? "bg-turcoaz" : ""
        }`}
      >
        <p className={`titlu-mic ${pagina ? "" : "text-cenusiu"}`}>{locul}</p>
        <button
          type="button"
          className={`link ${pagina ? "decoration-maro" : ""}`}
          onClick={onStrange}
        >
          Strânge
        </button>
      </div>

      <div className={`flex flex-col gap-3 px-4 ${pagina ? "pt-3" : ""}`}>
        <label>
          <span className="eticheta">{intreaba ? "Întrebarea" : "Titlul"}</span>
          <input
            className="camp font-bold"
            value={i.titlu}
            maxLength={LIMITE.titlu}
            data-titlu
            onChange={(e) => onSchimba({ titlu: e.target.value })}
          />
        </label>

        {i.camp && (
          <p className="rounded-lg bg-turcoaz-pal px-3 py-2 text-sm">
            <strong>Merge pe fișă:</strong> {CAMPURI_FISA[i.camp]}. Poți schimba
            textul oricum; dacă o ștergi, nu se mai completează.
          </p>
        )}

        {special ? (
          <p className="rounded-lg bg-turcoaz-pal px-3 py-2 text-sm">
            <strong>{TIPURI[i.tip].nume}.</strong>{" "}
            {i.tip === "cine"
              ? "Aici își alege grupa mică și apoi numele. De aici știe aplicația cine a răspuns."
              : "Aici trece pe cine mai aduce. Se numără la locuri, dar nu ajung în lista de pulsiști."}
          </p>
        ) : (
          intreaba && (
            <label>
              <span className="eticheta">Cum se răspunde</span>
              <select
                className="camp"
                value={i.tip}
                onChange={(e) => onSchimba(schimbaTipul(i, e.target.value as TipIntrebare))}
              >
                {ORDINEA_TIPURILOR.filter((t) => !esteSpecial(t) && esteIntrebare(t)).map(
                  (t) => (
                    <option key={t} value={t}>
                      {TIPURI[t].nume}
                    </option>
                  ),
                )}
              </select>
            </label>
          )
        )}

        <label>
          <span className="eticheta">
            {intreaba ? "Explicația de sub ea (opțional)" : "Textul (opțional)"}
          </span>
          <textarea
            className="camp"
            rows={2}
            value={i.descriere}
            maxLength={LIMITE.descriere}
            onChange={(e) => onSchimba({ descriere: e.target.value })}
          />
        </label>

        {areVariante(i.tip) && <Variante i={i} dupa={dupa} onSchimba={onSchimba} />}

        {i.tip === "grupa" && (
          <>
            <p className="rounded-lg bg-turcoaz-pal px-3 py-2 text-sm">
              <strong>Variantele se pun singure din aplicație:</strong>{" "}
              {grupe.length > 0
                ? `${grupe.join(", ")}.`
                : "deocamdată nu e nicio grupă cu pulsiști în ea."}
            </p>
            <Bifa
              text={`Și „${FARA_GRUP_MIC}”`}
              explicatie="Pentru cine nu a fost încă pus într-o grupă."
              bifat={i.cuAlta}
              onSchimba={(cuAlta) => onSchimba({ cuAlta })}
            />
          </>
        )}

        {i.tip === "nota" && (
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="eticheta">Ce înseamnă 1</span>
              <input
                className="camp"
                value={i.capatMic}
                maxLength={60}
                placeholder="deloc"
                onChange={(e) => onSchimba({ capatMic: e.target.value })}
              />
            </label>
            <label>
              <span className="eticheta">Ce înseamnă 5</span>
              <input
                className="camp"
                value={i.capatMare}
                maxLength={60}
                placeholder="foarte mult"
                onChange={(e) => onSchimba({ capatMare: e.target.value })}
              />
            </label>
          </div>
        )}

        {i.tip === "cine" && (
          <>
            <Bifa
              text="Se pot alege mai mulți deodată"
              explicatie="Pentru frați, sau pentru un părinte care îi înscrie pe toți."
              bifat={i.maiMulti}
              onSchimba={(maiMulti) => onSchimba({ maiMulti })}
            />
            <Bifa
              text="Cine nu e pe listă lasă telefonul unui părinte"
              explicatie="Fără telefon, un nume nou nu se poate trimite."
              bifat={i.telefonMusafir ?? false}
              onSchimba={(telefonMusafir) => onSchimba({ telefonMusafir })}
            />
          </>
        )}

        {poateSari(i.tip) && dupa.length > 0 && (
          <Bifa
            text="Du-l la altă secțiune după răspuns"
            explicatie="Pleacă acolo după ce termină secțiunea asta. Dacă mai multe întrebări din ea trimit undeva, hotărăște ultima."
            bifat={i.cuSalturi}
            onSchimba={(cuSalturi) => onSchimba({ cuSalturi })}
          />
        )}
        {i.cuSalturi && dupa.length > 0 && (i.tip === "da_nu" || i.tip === "grupa") && (
          <SalturiFixe i={i} dupa={dupa} onSchimba={onSchimba} />
        )}

        {pagina &&
          (dupa.length > 0 ? (
            <div>
              <span className="eticheta" aria-hidden>
                După secțiunea asta
              </span>
              <Destinatie
                eticheta="După secțiunea asta"
                implicit="Continuă cu următoarea"
                valoare={i.apoi}
                dupa={dupa}
                onSchimba={(apoi) => onSchimba({ apoi })}
              />
            </div>
          ) : (
            <p className="text-sm text-cenusiu">
              E ultima secțiune: după ea se trimite formularul.
            </p>
          ))}
      </div>

      <div className="mx-4 mt-3 flex flex-wrap items-center gap-x-1 border-t border-linie py-1.5">
        <ButonMutare sus dezactivat={prima} onClick={() => onMuta(-1)} />
        <ButonMutare dezactivat={ultima} onClick={() => onMuta(1)} />
        {intreaba && (
          <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm font-bold">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0"
              checked={i.obligatorie}
              onChange={(e) => onSchimba({ obligatorie: e.target.checked })}
            />
            Obligatorie
          </label>
        )}
        <div className={`flex items-center ${intreaba ? "" : "ml-auto"}`}>
          {!special && (
            <button
              type="button"
              aria-label="Copiază"
              title="Copiază"
              className={BUTON_DESEN}
              disabled={!sePoateCopia}
              onClick={onCopiaza}
            >
              <Desen linie={DESENE.copiaza} />
            </button>
          )}
          <button
            type="button"
            aria-label="Șterge"
            title="Șterge"
            className={BUTON_DESEN}
            onClick={onSterge}
          >
            <Desen linie={DESENE.sterge} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Două foi și un coș de gunoi, trase cu aceeași mână ca `Icoana`. */
const DESENE = {
  copiaza:
    "M9 8.300c3.300-.3 6.700-.2 10.200 0 .3 3.900.2 7.800-.1 11.800-3.400.3-6.800.3-10.100 0-.3-3.900-.3-7.900 0-11.800M5.400 15.500c-.5-3.600-.5-7.300-.1-10.900 3.400-.4 6.800-.3 10.200-.1",
  sterge:
    "M4.800 7c4.800-.4 9.600-.4 14.500 0M9.200 6.600c0-1 .1-2 .3-2.900 1.700-.2 3.400-.2 5.100 0 .2.9.3 1.900.3 2.900M6.700 7.200c.2 4.400.5 8.900 1 13.200 2.900.3 5.800.3 8.700 0 .5-4.300.8-8.800 1-13.200M10.200 10.900c.1 2.100.2 4.200.3 6.300M13.800 10.900c-.1 2.100-.2 4.200-.3 6.300",
};

function Desen({ linie }: { linie: string }) {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={linie} />
    </svg>
  );
}

function ButonMutare({
  sus = false,
  dezactivat,
  onClick,
}: {
  sus?: boolean;
  dezactivat: boolean;
  onClick: () => void;
}) {
  const nume = sus ? "Mută mai sus" : "Mută mai jos";
  return (
    <button
      type="button"
      disabled={dezactivat}
      aria-label={nume}
      title={nume}
      className={BUTON_DESEN}
      onClick={onClick}
    >
      <Icoana
        nume="inainte"
        marime={24}
        grosime={2.4}
        className={sus ? "-rotate-90" : "rotate-90"}
      />
    </button>
  );
}

export function Bifa({
  text,
  explicatie,
  bifat,
  onSchimba,
}: {
  text: string;
  explicatie?: string;
  bifat: boolean;
  onSchimba: (bifat: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0"
        checked={bifat}
        onChange={(e) => onSchimba(e.target.checked)}
      />
      <span>
        <span className="block font-bold">{text}</span>
        {explicatie && <span className="block text-sm text-cenusiu">{explicatie}</span>}
      </span>
    </label>
  );
}

/* -------------------------------------------------------------- trimiteri */

/** Numele locului în care duce; "" dacă merge mai departe, ca de obicei. */
function numeleDestinatiei(tinta: string | undefined, dupa: Sectiune[]): string {
  if (dupa.length === 0) return "";
  if (tinta === LA_TRIMITERE) return "se trimite";
  const s = dupa.find((x) => x.id === tinta);
  return s ? numeSectiune(s) : "";
}

function sare(i: IntrebareInLucru, dupa: Sectiune[]): boolean {
  if (!i.cuSalturi || !poateSari(i.tip)) return false;
  const { da, nu, grupe, faraGrup } = i.salturiFixe;
  const tinte =
    i.tip === "da_nu"
      ? [da, nu]
      : i.tip === "grupa"
        ? [grupe, i.cuAlta ? faraGrup : undefined]
        : i.variante.map((v) => v.salt);
  return tinte.some((t) => numeleDestinatiei(t, dupa) !== "");
}

/** Lista cu secțiunile de după și „Trimite formularul". */
function Destinatie({
  eticheta,
  implicit = "Continuă",
  valoare,
  dupa,
  onSchimba,
}: {
  eticheta: string;
  /** Ce scrie la „fără salt". */
  implicit?: string;
  valoare: string | undefined;
  dupa: Sectiune[];
  onSchimba: (tinta: string | undefined) => void;
}) {
  // O secțiune ștearsă sau mutată mai sus nu mai e bună: se vede „Continuă".
  const buna = valoare === LA_TRIMITERE || dupa.some((s) => s.id === valoare);
  return (
    <select
      className="camp"
      aria-label={eticheta}
      value={buna ? valoare : ""}
      onChange={(e) => onSchimba(e.target.value || undefined)}
    >
      <option value="">{implicit}</option>
      {dupa.map((s) => (
        <option key={s.id} value={s.id}>
          Mergi la {numeSectiune(s)}
        </option>
      ))}
      <option value={LA_TRIMITERE}>Trimite formularul</option>
    </select>
  );
}

/** Trimiterile la întrebările la care răspunsurile nu le scrie el. */
function SalturiFixe({
  i,
  dupa,
  onSchimba,
}: {
  i: IntrebareInLucru;
  dupa: Sectiune[];
  onSchimba: Schimba;
}) {
  const randuri: { cheie: keyof IntrebareInLucru["salturiFixe"]; nume: string }[] =
    i.tip === "da_nu"
      ? [
          { cheie: "da", nume: "Da" },
          { cheie: "nu", nume: "Nu" },
        ]
      : [
          { cheie: "grupe", nume: "Oricare dintre grupe" },
          ...(i.cuAlta ? [{ cheie: "faraGrup" as const, nume: FARA_GRUP_MIC }] : []),
        ];
  return (
    <div className="flex flex-col gap-3">
      {randuri.map(({ cheie, nume }) => (
        <div key={cheie}>
          <span className="eticheta" aria-hidden>
            {nume}
          </span>
          <Destinatie
            eticheta={`După „${nume}”`}
            valoare={i.salturiFixe[cheie]}
            dupa={dupa}
            onSchimba={(tinta) =>
              onSchimba({ salturiFixe: { ...i.salturiFixe, [cheie]: tinta } })
            }
          />
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- variante */

function Variante({
  i,
  dupa,
  onSchimba,
}: {
  i: IntrebareInLucru;
  dupa: Sectiune[];
  onSchimba: Schimba;
}) {
  const cuSalturi = i.cuSalturi && poateSari(i.tip) && dupa.length > 0;
  const plin = i.variante.length >= LIMITE.variante;
  const pune = (variante: Varianta[]) => onSchimba({ variante });

  /** O variantă goală la locul `nr`, cu degetul deja în ea. */
  function adauga(nr: number, lista: Element | null) {
    if (plin) return;
    pune(adaugaVarianta(i.variante, nr));
    requestAnimationFrame(() =>
      lista?.querySelectorAll<HTMLInputElement>("[data-varianta]")[nr]?.focus(),
    );
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="eticheta">Variantele</legend>
      {i.tip === "mai_multe" && (
        <p className="text-sm text-cenusiu">
          Cu o singură variantă, e o bifă de confirmare: „Am înțeles că...”.
        </p>
      )}
      {i.variante.map((v, nr) => {
        const nume = v.text.trim() ? `„${v.text.trim()}”` : `varianta ${nr + 1}`;
        return (
          <div key={nr} className="flex flex-col gap-1">
            <div className="flex items-center gap-1">
              <input
                className="camp min-w-0 flex-1"
                data-varianta
                aria-label={`Varianta ${nr + 1}`}
                placeholder={`Varianta ${nr + 1}`}
                enterKeyHint="next"
                value={v.text}
                maxLength={LIMITE.varianta}
                onChange={(e) =>
                  pune(schimbaVarianta(i.variante, nr, { text: e.target.value }))
                }
                onPaste={(e) => {
                  const noi = lipesteVariante(i.variante, nr, e.clipboardData.getData("text"));
                  if (!noi) return;
                  e.preventDefault();
                  pune(noi);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  adauga(nr + 1, e.currentTarget.closest("fieldset"));
                }}
              />
              {i.cuLimite && (
                <input
                  className="camp w-17 shrink-0 px-1 text-center"
                  aria-label={`Câte locuri sunt la ${nume}`}
                  inputMode="numeric"
                  placeholder="oricâte"
                  maxLength={4}
                  value={v.limita ?? ""}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/\D/g, ""));
                    pune(
                      schimbaVarianta(i.variante, nr, {
                        limita: n > 0 ? Math.min(n, 5000) : undefined,
                      }),
                    );
                  }}
                />
              )}
              <button
                type="button"
                aria-label={`Scoate ${nume}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-cenusiu"
                onClick={() => pune(i.variante.filter((_, j) => j !== nr))}
              >
                <Icoana nume="x" marime={20} />
              </button>
            </div>
            {cuSalturi && (
              <div className="mb-2 flex items-center gap-1 pr-12">
                <Icoana nume="inainte" className="shrink-0 text-portocaliu" />
                <Destinatie
                  eticheta={`După ${nume}`}
                  valoare={v.salt}
                  dupa={dupa}
                  onSchimba={(salt) => pune(schimbaVarianta(i.variante, nr, { salt }))}
                />
              </div>
            )}
          </div>
        );
      })}
      {!plin && (
        <button
          type="button"
          className="link self-start"
          onClick={(e) => adauga(i.variante.length, e.currentTarget.closest("fieldset"))}
        >
          Adaugă o variantă
        </button>
      )}
      {i.tip !== "lista" && (
        <Bifa
          text="Și „Altceva”"
          explicatie="Lasă omul să scrie singur ceva."
          bifat={i.cuAlta}
          onSchimba={(cuAlta) => onSchimba({ cuAlta })}
        />
      )}
      <Bifa
        text="Fiecare variantă are un număr de locuri"
        explicatie="Când se ocupă, varianta nu mai poate fi aleasă. Gol înseamnă oricâte."
        bifat={i.cuLimite}
        onSchimba={(cuLimite) => onSchimba({ cuLimite })}
      />
      {i.cuLimite && (
        <label className="mt-1 block">
          <span className="eticheta">Când s-au umplut toate</span>
          <select
            className="camp"
            value={i.seRedeschide ? "da" : "nu"}
            onChange={(e) => onSchimba({ seRedeschide: e.target.value === "da" })}
          >
            <option value="nu">Rămân închise</option>
            <option value="da">Se redeschid cu câte 1 loc</option>
          </select>
          <span className="mt-1 block text-sm text-cenusiu">
            {i.seRedeschide
              ? "Fiecare variantă mai primește un loc, apoi încă unul, ca toți să aibă ce alege și să rămână echilibrat."
              : "Omul poate trimite formularul și fără să aleagă, chiar dacă întrebarea e obligatorie."}
          </span>
        </label>
      )}
    </fieldset>
  );
}
