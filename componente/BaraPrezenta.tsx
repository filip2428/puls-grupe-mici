"use client";

import Link from "next/link";
import { useOffline } from "next/offline";
import { useState } from "react";

import { AtentionareIesire } from "@/componente/AtentionareIesire";
import { Icoana } from "@/componente/Icoane";
import { usePazaIesire } from "@/componente/pazaIesire";
import { PrezentaFacuta } from "@/componente/PrezentaFacuta";
import type { StareSalvare } from "@/componente/salvareAutomata";
import type { StarePrezenta } from "@/lib/db/schema";

export type NumerePrezenta = {
  prezenti: number;
  anuntati: number;
  absenti: number;
  /** Id-urile celor fără bifă, în ordinea de pe foaie. */
  nemarcati: number[];
  total: number;
};

export function numara(
  ids: number[],
  stari: Record<number, StarePrezenta | undefined>,
): NumerePrezenta {
  const cu = (s: StarePrezenta) => ids.filter((id) => stari[id] === s).length;
  return {
    prezenti: cu("prezent"),
    anuntati: cu("motivat"),
    absenti: cu("absent"),
    nemarcati: ids.filter((id) => stari[id] === undefined),
    total: ids.length,
  };
}

/** Rândul cuiva de pe foaie - ca să poată fi găsit de „Mai ai N de marcat". */
export const idRand = (persoanaId: number) => `rand-${persoanaId}`;

/**
 * Bara de jos a foilor de prezență: cifrele, dacă s-a salvat, și un buton.
 *
 * Butonul spune mereu ce mai e de făcut și nu e niciodată blocat. Cât mai
 * sunt oameni nemarcați, te duce la primul; când sunt toți, e „Gata", iar
 * „Gata" așteaptă confirmarea serverului și deschide `PrezentaFacuta`.
 *
 * Tot de aici se întreabă la ieșire, dacă prezența e începută și neterminată
 * sau dacă ceva n-a ajuns la server. O foaie pe care n-ai atins nimic nu
 * întreabă: ai intrat doar să te uiți.
 */
export function BaraPrezenta({
  numere,
  musafiri = 0,
  stare,
  eroare,
  salveaza,
  detaliu,
  inapoi,
  parinti,
  onArata,
}: {
  numere: NumerePrezenta;
  /** Musafirii prezenți; se numără separat, ca peste tot. */
  musafiri?: number;
  stare: StareSalvare;
  eroare: string | null;
  salveaza: () => Promise<boolean>;
  detaliu: string;
  inapoi: { href: string; text: string };
  /** Unde se anunță părinții absenților. Lipsește la foile fără așa ceva. */
  parinti?: string;
  onArata: (persoanaId: number) => void;
}) {
  const faraSemnal = useOffline();
  const [seInchide, setSeInchide] = useState(false);
  const [facuta, setFacuta] = useState(false);

  const ramasi = numere.nemarcati.length;
  const cuvinte = {
    prezenti: numere.prezenti === 1 ? "prezent" : "prezenți",
    anuntati: numere.anuntati === 1 ? "anunțat" : "anunțați",
    absenti: numere.absenti === 1 ? "absent" : "absenți",
  };
  const notaMusafiri =
    musafiri > 0
      ? `+ ${musafiri} ${musafiri === 1 ? "musafir" : "musafiri"}`
      : undefined;

  const nesalvat = stare === "eroare" || (stare === "se-salveaza" && faraSemnal);
  const inceputa = ramasi < numere.total || stare !== "neatins";
  const paza = usePazaIesire({
    atentioneaza: nesalvat || (inceputa && ramasi > 0),
    laInchidere:
      nesalvat || stare === "se-salveaza" || (inceputa && ramasi > 0),
    inapoi: inapoi.href,
  });

  function arataPrimul() {
    const id = numere.nemarcati[0];
    if (id === undefined) return;
    const rand = document.getElementById(idRand(id));
    const lin = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rand?.scrollIntoView({ block: "center", behavior: lin ? "smooth" : "auto" });
    rand?.querySelector("button")?.focus({ preventScroll: true });
    onArata(id);
  }

  async function gata() {
    setSeInchide(true);
    const ok = await salveaza();
    setSeInchide(false);
    if (ok) setFacuta(true);
  }

  return (
    <>
      <div className="bara-jos">
        {/* Cât din listă e marcat: se umple pe măsură ce bifezi. */}
        <div aria-hidden className="h-1 bg-linie">
          <div
            className="h-full bg-portocaliu transition-[width] duration-200"
            style={{
              width: `${numere.total ? Math.round(((numere.total - ramasi) / numere.total) * 100) : 0}%`,
            }}
          />
        </div>
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 pt-2.5 pb-3">
          <div className="flex min-h-5 items-center justify-between gap-3 text-[0.8125rem] leading-5">
            <span className="min-w-0 truncate text-cenusiu">
              <span className="font-bold text-maro">
                {numere.prezenti} {cuvinte.prezenti}
              </span>
              {" · "}
              {numere.anuntati} {cuvinte.anuntati}
              {" · "}
              {numere.absenti} {cuvinte.absenti}
            </span>
            <span role="status" className="shrink-0">
              {stare === "se-salveaza" ? (
                <span className="text-cenusiu">
                  {faraSemnal ? "Așteaptă semnal" : "Se salvează..."}
                </span>
              ) : stare === "salvat" ? (
                <span className="flex items-center gap-1 font-semibold text-maro">
                  <Icoana nume="bifa" marime={16} grosime={2.6} />
                  Salvat
                </span>
              ) : null}
            </span>
          </div>

          {stare === "eroare" && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl bg-red-50 py-1 pr-1 pl-3 text-sm text-red-700"
            >
              <span>
                {eroare} Bifele sunt încă aici, pe ecran.
              </span>
              <button
                type="button"
                onClick={() => void salveaza()}
                className="min-h-11 shrink-0 px-3 font-bold underline underline-offset-2"
              >
                Încearcă din nou
              </button>
            </div>
          )}

          {ramasi > 0 ? (
            <button
              type="button"
              onClick={arataPrimul}
              className="buton buton-secundar w-full"
            >
              Mai ai {ramasi === 1 ? "unul" : ramasi} de marcat
              <Icoana nume="inainte" marime={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={gata}
              disabled={seInchide}
              className="buton buton-principal w-full"
            >
              {seInchide ? (
                faraSemnal ? (
                  "Aștept semnal ca să salvez..."
                ) : (
                  "Se salvează..."
                )
              ) : (
                <>
                  <Icoana nume="bifa" marime={20} grosime={2.4} />
                  Gata
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {paza.intreaba && (
        <AtentionareIesire
          {...intrebarea(ramasi, stare, faraSemnal)}
          onRamane={() => {
            paza.ramane();
            if (!nesalvat) arataPrimul();
          }}
          onIese={paza.iese}
        />
      )}

      {facuta && (
        <PrezentaFacuta
          titlu="Prezența e făcută"
          detaliu={detaliu}
          cifre={[
            { valoare: numere.prezenti, eticheta: cuvinte.prezenti },
            { valoare: numere.anuntati, eticheta: cuvinte.anuntati },
            { valoare: numere.absenti, eticheta: cuvinte.absenti },
          ]}
          nota={notaMusafiri}
          onModifica={() => setFacuta(false)}
          iesire={
            parinti && numere.absenti > 0 ? (
              <>
                <Link href={parinti} className="buton buton-principal w-full">
                  Anunță părinții ({numere.absenti})
                </Link>
                <Link href={inapoi.href} className="buton buton-secundar w-full">
                  {inapoi.text}
                </Link>
              </>
            ) : (
              <Link href={inapoi.href} className="buton buton-principal w-full">
                {inapoi.text}
              </Link>
            )
          }
        />
      )}
    </>
  );
}

/** Ce spune întrebarea de la ieșire: întâi ce s-ar pierde, apoi ce lipsește. */
function intrebarea(ramasi: number, stare: StareSalvare, faraSemnal: boolean) {
  if (stare === "eroare") {
    return {
      titlu: "Ultimele bife nu s-au salvat",
      text: "Dacă ieși acum, se pierd. Rămâi pe foaie și apasă „Încearcă din nou”.",
      ramai: "Rămân aici",
    };
  }
  if (stare === "se-salveaza" && faraSemnal) {
    return {
      titlu: "Bifele așteaptă semnal",
      text: "Ultimele n-au ajuns încă la server. Rămâi pe foaie până revine semnalul, altfel s-ar putea pierde.",
      ramai: "Rămân aici",
    };
  }
  // S-a rezolvat cât era întrebarea pe ecran: a revenit semnalul.
  if (ramasi === 0) {
    return {
      titlu: "Acum e totul salvat",
      text: "Toți sunt marcați, deci poți ieși.",
      ramai: "Rămân aici",
      iesi: "Ies",
    };
  }
  return {
    titlu: "Prezența nu e gata",
    text: `${ramasi === 1 ? "A rămas unul nemarcat" : `Au rămas ${ramasi} nemarcați`}. Ce ai bifat până acum e salvat și poți continua și mai târziu.`,
    ramai: "Continui prezența",
  };
}
