"use client";

import { useEffect, useRef, useState } from "react";

/**
 * „Prezența nu e gata": întrebarea de la ieșirea dintr-o foaie neterminată.
 *
 * Butonul mare te ține pe foaie, fiindcă de cele mai multe ori ieșirea e o
 * scăpare. Tot acolo duc și Esc, și „înapoi" apăsat încă o dată pe Android.
 */
export function AtentionareIesire({
  titlu,
  text,
  ramai,
  iesi = "Ies oricum",
  onRamane,
  onIese,
}: {
  titlu: string;
  text: string;
  /** Ce scrie pe butonul care te ține pe foaie. */
  ramai: string;
  iesi?: string;
  onRamane: () => void;
  onIese: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [iese, setIese] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onRamane}
      aria-labelledby="atentionare-titlu"
      aria-describedby="atentionare-text"
      className="atentionare"
    >
      <h2 id="atentionare-titlu" className="font-titlu text-2xl leading-tight">
        {titlu}
      </h2>
      <p id="atentionare-text" className="mt-2 text-[0.9375rem]">
        {text}
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="buton buton-principal w-full"
        >
          {ramai}
        </button>
        <button
          type="button"
          onClick={() => {
            setIese(true);
            onIese();
          }}
          disabled={iese}
          className="buton buton-secundar w-full"
        >
          {iese ? "Se iese..." : iesi}
        </button>
      </div>
    </dialog>
  );
}
