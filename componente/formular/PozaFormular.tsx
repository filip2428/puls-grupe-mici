"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";

import { incarcaPoza } from "@/app/(aplicatie)/admin/formulare/actions";

const LATIME_MAXIMA = 1200;
const TINTA_OCTETI = 200 * 1024;

/**
 * Micșorează poza în browser, înainte să plece.
 *
 * Pozele stau în baza de date, iar baza se copiază toată la fiecare copie de
 * siguranță: una de 5 MB, direct din telefon, ar strica-o pentru toți.
 */
async function micsoreaza(fisier: File): Promise<string> {
  const poza = await createImageBitmap(fisier);
  const raport = Math.min(1, LATIME_MAXIMA / poza.width);
  const panza = document.createElement("canvas");
  panza.width = Math.max(1, Math.round(poza.width * raport));
  panza.height = Math.max(1, Math.round(poza.height * raport));
  const c = panza.getContext("2d");
  if (!c) throw new Error("fără canvas");
  // JPEG n-are transparență: fără fondul ăsta, un PNG decupat ar ieși negru.
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, panza.width, panza.height);
  c.drawImage(poza, 0, 0, panza.width, panza.height);
  poza.close();

  let adresa = "";
  for (const calitate of [0.85, 0.75, 0.65, 0.5, 0.35]) {
    adresa = panza.toDataURL("image/jpeg", calitate);
    if (adresa.length * 0.75 <= TINTA_OCTETI) break;
  }
  return adresa.slice(adresa.indexOf(",") + 1);
}

export function PozaFormular({
  imagineId,
  onSchimba,
}: {
  imagineId: string | null;
  onSchimba: (id: string | null) => void;
}) {
  const camp = useRef<HTMLInputElement>(null);
  const [eroare, setEroare] = useState<string | null>(null);
  const [seIncarca, startIncarcare] = useTransition();

  function alege(fisier: File | undefined) {
    if (!fisier) return;
    setEroare(null);
    startIncarcare(async () => {
      try {
        const r = await incarcaPoza(await micsoreaza(fisier));
        if ("eroare" in r) setEroare(r.eroare);
        else onSchimba(r.id);
      } catch {
        setEroare("Poza nu s-a putut deschide. Încearcă una JPG sau PNG.");
      }
    });
  }

  return (
    <div>
      <span className="eticheta">Poza de sus (opțional)</span>
      {imagineId && (
        <Image
          src={`/api/formulare/imagine/${imagineId}`}
          alt="Poza formularului"
          width={1200}
          height={675}
          unoptimized
          className="mb-2 h-auto max-h-64 w-full rounded-xl object-cover"
        />
      )}
      <input
        ref={camp}
        type="file"
        accept="image/*"
        aria-label="Alege poza"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          alege(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={seIncarca}
          className="buton buton-secundar buton-mic"
          onClick={() => camp.current?.click()}
        >
          {seIncarca ? "Se încarcă..." : imagineId ? "Schimbă poza" : "Alege o poză"}
        </button>
        {imagineId && !seIncarca && (
          <button type="button" className="link" onClick={() => onSchimba(null)}>
            Scoate poza
          </button>
        )}
      </div>
      {eroare && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {eroare}
        </p>
      )}
    </div>
  );
}
