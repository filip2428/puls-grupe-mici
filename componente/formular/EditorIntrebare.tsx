"use client";

import { Icoana } from "@/componente/Icoane";
import {
  LIMITE,
  ORDINEA_TIPURILOR,
  TIPURI,
  areVariante,
  esteSpecial,
  type Intrebare,
  type TipIntrebare,
} from "@/lib/formulare/tipuri";

/**
 * O întrebare din editor. Închisă, e un rând pe care îl recunoști; atinsă, se
 * deschide cu tot ce se poate schimba la ea. Una singură e deschisă odată,
 * ca pe telefon să vezi și ce e în jur.
 */
export function EditorIntrebare({
  intrebare: i,
  numar,
  deschisa,
  prima,
  ultima,
  onDeschide,
  onSchimba,
  onMuta,
  onCopiaza,
  onSterge,
  onAdaugaSub,
}: {
  intrebare: Intrebare;
  /** null la „Titlu și text", care nu e o întrebare. */
  numar: number | null;
  deschisa: boolean;
  prima: boolean;
  ultima: boolean;
  onDeschide: () => void;
  onSchimba: (peste: Partial<Intrebare>) => void;
  onMuta: (cu: -1 | 1) => void;
  onCopiaza: () => void;
  onSterge: () => void;
  onAdaugaSub: () => void;
}) {
  const special = esteSpecial(i.tip);
  const sectiune = i.tip === "sectiune";
  const numeleEi = i.titlu || (sectiune ? "Titlu și text" : "Întrebare fără text");

  if (!deschisa) {
    return (
      <button
        type="button"
        id={`editor-${i.id}`}
        className={`card flex w-full items-center gap-3 p-4 text-left active:scale-100 ${
          sectiune ? "bg-insigna" : ""
        }`}
        aria-expanded={false}
        onClick={onDeschide}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-bold [overflow-wrap:anywhere]">
            {numar !== null && <span className="text-cenusiu">{numar}. </span>}
            {numeleEi}
          </span>
          <span className="block text-sm text-cenusiu">
            {TIPURI[i.tip].nume}
            {areVariante(i.tip) && i.variante.some(Boolean)
              ? `: ${i.variante.filter(Boolean).join(", ")}`
              : ""}
            {!sectiune && i.obligatorie ? " · obligatorie" : ""}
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
      className="card scroll-mt-4 border-2 border-portocaliu p-4"
    >
      <div className="flex flex-col gap-3">
        {special ? (
          <p className="rounded-lg bg-turcoaz-pal px-3 py-2 text-sm">
            <strong>{TIPURI[i.tip].nume}.</strong>{" "}
            {i.tip === "cine"
              ? "Aici își alege grupa mică și apoi numele. De aici știe aplicația cine a răspuns."
              : "Aici trece pe cine mai aduce. Se numără la locuri, dar nu ajung în lista de pulsiști."}
          </p>
        ) : (
          !sectiune && (
            <label>
              <span className="eticheta">Cum se răspunde</span>
              <select
                className="camp"
                value={i.tip}
                onChange={(e) => {
                  const tip = e.target.value as TipIntrebare;
                  onSchimba({
                    tip,
                    variante:
                      areVariante(tip) && i.variante.length < 2
                        ? [...i.variante, "", ""].slice(0, 2)
                        : i.variante,
                  });
                }}
              >
                {ORDINEA_TIPURILOR.filter((t) => !esteSpecial(t) && t !== "sectiune").map(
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
          <span className="eticheta">{sectiune ? "Titlul" : "Întrebarea"}</span>
          <input
            className="camp font-bold"
            value={i.titlu}
            maxLength={LIMITE.titlu}
            data-titlu
            onChange={(e) => onSchimba({ titlu: e.target.value })}
          />
        </label>
        <label>
          <span className="eticheta">
            {sectiune ? "Textul (opțional)" : "Explicația de sub ea (opțional)"}
          </span>
          <textarea
            className="camp"
            rows={2}
            value={i.descriere}
            maxLength={LIMITE.descriere}
            onChange={(e) => onSchimba({ descriere: e.target.value })}
          />
        </label>

        {areVariante(i.tip) && <Variante i={i} onSchimba={onSchimba} />}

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
          <Bifa
            text="Se pot alege mai mulți deodată"
            explicatie="Pentru frați, sau pentru un părinte care îi înscrie pe toți."
            bifat={i.maiMulti}
            onSchimba={(maiMulti) => onSchimba({ maiMulti })}
          />
        )}
        {!sectiune && i.tip !== "cine" && (
          <Bifa
            text="Obligatorie"
            bifat={i.obligatorie}
            onSchimba={(obligatorie) => onSchimba({ obligatorie })}
          />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center border-t border-linie pt-2">
        <ButonMutare sus dezactivat={prima} onClick={() => onMuta(-1)} />
        <ButonMutare dezactivat={ultima} onClick={() => onMuta(1)} />
        <div className="ml-auto flex flex-wrap items-center gap-x-4">
          {!special && (
            <button type="button" className="link" onClick={onCopiaza}>
              Copiază
            </button>
          )}
          <button type="button" className="link" onClick={onSterge}>
            Șterge
          </button>
          <button type="button" className="link" onClick={onAdaugaSub}>
            Adaugă sub ea
          </button>
        </div>
      </div>
    </div>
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
  return (
    <button
      type="button"
      disabled={dezactivat}
      aria-label={sus ? "Mută mai sus" : "Mută mai jos"}
      className="flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-30"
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

function Variante({
  i,
  onSchimba,
}: {
  i: Intrebare;
  onSchimba: (peste: Partial<Intrebare>) => void;
}) {
  function pune(variante: string[]) {
    onSchimba({ variante: variante.slice(0, LIMITE.variante) });
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="eticheta">Variantele</legend>
      {i.variante.map((v, nr) => (
        <div key={nr} className="flex items-center gap-1">
          <input
            className="camp"
            aria-label={`Varianta ${nr + 1}`}
            placeholder={`Varianta ${nr + 1}`}
            value={v}
            maxLength={LIMITE.varianta}
            onChange={(e) => pune(i.variante.map((x, j) => (j === nr ? e.target.value : x)))}
            onPaste={(e) => {
              // O listă copiată din altă parte: fiecare rând e o variantă.
              const randuri = e.clipboardData
                .getData("text")
                .split(/\r?\n/)
                .map((r) => r.trim().slice(0, LIMITE.varianta))
                .filter(Boolean);
              if (randuri.length < 2) return;
              e.preventDefault();
              pune([
                ...i.variante.slice(0, nr),
                ...(v.trim() ? [v] : []),
                ...randuri,
                ...i.variante.slice(nr + 1).filter((x) => x.trim()),
              ]);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const lista = e.currentTarget.closest("fieldset");
              pune([...i.variante.slice(0, nr + 1), "", ...i.variante.slice(nr + 1)]);
              requestAnimationFrame(() =>
                lista?.querySelectorAll<HTMLInputElement>("input.camp")[nr + 1]?.focus(),
              );
            }}
          />
          <button
            type="button"
            aria-label={`Scoate varianta ${nr + 1}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-cenusiu"
            onClick={() => pune(i.variante.filter((_, j) => j !== nr))}
          >
            <Icoana nume="x" marime={20} />
          </button>
        </div>
      ))}
      {i.variante.length < LIMITE.variante && (
        <button
          type="button"
          className="link self-start"
          onClick={() => pune([...i.variante, ""])}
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
    </fieldset>
  );
}
