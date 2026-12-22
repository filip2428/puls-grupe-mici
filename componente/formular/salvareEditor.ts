"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { salveazaFormularul } from "@/app/(aplicatie)/admin/formulare/actions";
import type { FormularDeEditat } from "@/lib/formulare/pregatire";

const PAUZA_MS = 900;

/**
 * Editorul se salvează singur, la o clipă după ce te oprești din scris.
 *
 * Pleacă o singură cerere odată, mereu cu ultima variantă: dacă scrii cât
 * timp o salvare e pe drum, după ea mai pleacă una.
 */
export function useSalvareEditor(formularId: number, f: FormularDeEditat) {
  const text = JSON.stringify(f);
  const [salvat, setSalvat] = useState(text);
  const [eroare, setEroare] = useState<string | null>(null);

  const ultima = useRef(f);
  const pusLaLoc = useRef(text);
  const peDrum = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    ultima.current = f;
  }, [f]);

  const salveaza = useCallback((): Promise<boolean> => {
    if (peDrum.current) return peDrum.current;
    const drum = (async () => {
      // O clipă de răgaz: `peDrum` trebuie pus înainte să ajungem la `finally`,
      // altfel, când nu e nimic de salvat, ar rămâne ocupat pentru totdeauna.
      await Promise.resolve();
      try {
        while (JSON.stringify(ultima.current) !== pusLaLoc.current) {
          const acum = ultima.current;
          const r = await salveazaFormularul(formularId, acum);
          if (r.eroare) {
            setEroare(r.eroare);
            return false;
          }
          pusLaLoc.current = JSON.stringify(acum);
          setSalvat(pusLaLoc.current);
          setEroare(null);
        }
        setEroare(null);
        return true;
      } catch {
        setEroare("Nu e semnal.");
        return false;
      } finally {
        peDrum.current = null;
      }
    })();
    peDrum.current = drum;
    return drum;
  }, [formularId]);

  const nesalvat = text !== salvat;

  useEffect(() => {
    if (!nesalvat) return;
    const ceas = setTimeout(() => void salveaza(), PAUZA_MS);
    return () => clearTimeout(ceas);
  }, [text, nesalvat, salveaza]);

  // Închizi fila cu ceva nesalvat: browserul întreabă.
  useEffect(() => {
    if (!nesalvat) return;
    const opreste = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", opreste);
    return () => window.removeEventListener("beforeunload", opreste);
  }, [nesalvat]);

  // Pleci pe altă pagină a aplicației înainte de cele 900 ms: salvăm din mers.
  useEffect(() => () => void salveaza(), [salveaza]);

  // Ai pus la loc ce era: nu mai e nimic de salvat, deci nici greșeală.
  return { nesalvat, eroare: nesalvat ? eroare : null, salveaza };
}
