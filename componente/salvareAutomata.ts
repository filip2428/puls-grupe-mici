"use client";

import { useEffect, useRef, useState } from "react";

import type { SchimbariFoaie } from "@/app/(aplicatie)/grupe/[id]/prezenta/actions";

export type StareSalvare = "neatins" | "se-salveaza" | "salvat" | "eroare";

const goale = (): SchimbariFoaie => ({ stari: {}, texte: {} });
const eGoala = (s: SchimbariFoaie) =>
  Object.keys(s.stari).length === 0 && Object.keys(s.texte).length === 0;

/** Pune schimbările noi peste cele vechi: ultima atingere câștigă. */
const aduna = (vechi: SchimbariFoaie, noi: Partial<SchimbariFoaie>) => ({
  stari: { ...vechi.stari, ...noi.stari },
  texte: { ...vechi.texte, ...noi.texte },
});

/**
 * Salvarea foilor de prezență, fără buton: ce atingi pleacă pe loc la server.
 *
 * Pleacă o singură cerere odată. Ce se atinge cât timp e una pe drum se
 * strânge și pleacă împreună în următoarea - zece bife la rând înseamnă două-
 * trei cereri, nu zece, și niciodată nu ajunge una veche peste una nouă.
 *
 * Dacă una nu reușește, schimbările ei rămân aici și pleacă din nou la
 * următoarea atingere sau din „Încearcă din nou". Fără semnal nu e eroare:
 * Next ține cererea și o trimite singur când revine netul.
 */
export function useSalvareAutomata(
  trimite: (schimbari: SchimbariFoaie) => Promise<{ eroare?: string }>,
) {
  const [stare, setStare] = useState<StareSalvare>("neatins");
  const [eroare, setEroare] = useState<string | null>(null);

  const deTrimis = useRef<SchimbariFoaie>(goale());
  const peDrum = useRef<Promise<boolean> | null>(null);
  const ceas = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function trimiteTot(): Promise<boolean> {
    while (!eGoala(deTrimis.current)) {
      const acum = deTrimis.current;
      deTrimis.current = goale();
      let motiv: string | undefined;
      try {
        motiv = (await trimite(acum)).eroare;
      } catch {
        motiv = "Nu s-a salvat.";
      }
      if (motiv) {
        deTrimis.current = aduna(acum, deTrimis.current);
        setEroare(motiv);
        setStare("eroare");
        return false;
      }
    }
    setStare("salvat");
    return true;
  }

  /** Trimite tot ce așteaptă. Răspunde `true` când chiar e salvat tot. */
  function salveaza(): Promise<boolean> {
    clearTimeout(ceas.current);
    if (peDrum.current) return peDrum.current;
    if (eGoala(deTrimis.current)) return Promise.resolve(true);
    setEroare(null);
    setStare("se-salveaza");
    const cerere = trimiteTot().finally(() => {
      peDrum.current = null;
    });
    peDrum.current = cerere;
    return cerere;
  }

  /** `intarziere`: pentru text, ca să nu plece o cerere la fiecare literă. */
  function noteaza(schimbari: Partial<SchimbariFoaie>, intarziere = 0) {
    deTrimis.current = aduna(deTrimis.current, schimbari);
    if (!intarziere) {
      void salveaza();
      return;
    }
    setEroare(null);
    setStare("se-salveaza");
    clearTimeout(ceas.current);
    ceas.current = setTimeout(() => void salveaza(), intarziere);
  }

  // Închide fila cu ceva nesalvat: browserul întreabă întâi.
  const nesalvat = stare === "se-salveaza" || stare === "eroare";
  useEffect(() => {
    if (!nesalvat) return;
    const intreaba = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", intreaba);
    return () => window.removeEventListener("beforeunload", intreaba);
  }, [nesalvat]);

  return { stare, eroare, noteaza, salveaza };
}
