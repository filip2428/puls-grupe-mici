"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Încotro voia să plece: o legătură din aplicație sau „înapoi" pe telefon. */
type Iesire = { href: string } | "inapoi";

/**
 * Oprește ieșirea de pe o foaie cât timp `atentioneaza` e adevărat și lasă
 * foaia să întrebe întâi (vezi `AtentionareIesire`).
 *
 * Sunt trei feluri de a pleca și fiecare se prinde altfel:
 *  - o legătură din pagină sau din antet: clicul e prins înainte să ajungă la
 *    `Link`, ca să nu fie nevoie de o legătură specială peste tot;
 *  - „înapoi" (butonul sau gestul telefonului): nu poate fi oprit, așa că
 *    punem dinainte în istoric încă o dată aceeași pagină. Primul „înapoi" o
 *    consumă pe aceea, iar foaia rămâne pe ecran;
 *  - închiderea filei sau reîncărcarea: acolo întreabă browserul, cu vorbele
 *    lui (`laInchidere`).
 *
 * Când aplicația instalată e închisă din lista de aplicații nu se poate
 * întreba nimic. De-aia bifele se salvează oricum la fiecare atingere.
 */
export function usePazaIesire({
  atentioneaza,
  laInchidere,
  inapoi,
}: {
  atentioneaza: boolean;
  laInchidere: boolean;
  /** Unde ieși dacă foaia a fost deschisă direct și n-ai la ce te întoarce. */
  inapoi: string;
}) {
  const router = useRouter();
  const [iesire, setIesire] = useState<Iesire | null>(null);

  /** Pagina pusă în plus în istoric e încă acolo. */
  const inPlus = useRef(false);
  /** A ales să iasă: de aici nu mai întrebăm nimic. */
  const pleaca = useRef(false);

  /*
    Copia poartă starea pe care Next o ține în istoric, deci pentru el e
    aceeași pagină și nu reîncarcă nimic - nici nu întrerupe o bifă pe drum.
  */
  function punePagina() {
    if (inPlus.current) return;
    inPlus.current = true;
    window.history.pushState({ ...window.history.state }, "");
  }

  function mergiInapoi() {
    let sAMiscat = false;
    const laMiscare = () => {
      sAMiscat = true;
    };
    window.addEventListener("popstate", laMiscare, { once: true });
    window.addEventListener("pagehide", laMiscare, { once: true });
    window.history.back();
    setTimeout(() => {
      window.removeEventListener("popstate", laMiscare);
      window.removeEventListener("pagehide", laMiscare);
      if (!sAMiscat) router.replace(inapoi);
    }, 600);
  }

  useEffect(() => {
    if (atentioneaza) punePagina();
  }, [atentioneaza]);

  const laClic = useEffectEvent((e: MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
      return;
    }
    const legatura = (e.target as Element | null)?.closest?.("a[href]");
    if (!(legatura instanceof HTMLAnchorElement)) return;
    if (legatura.target && legatura.target !== "_self") return;
    if (legatura.hasAttribute("download")) return;
    if (legatura.origin !== window.location.origin) return;
    if (!inPlus.current) return;

    e.preventDefault();
    e.stopPropagation();
    const href = legatura.pathname + legatura.search + legatura.hash;
    if (atentioneaza && !pleaca.current) setIesire({ href });
    // Pagina nouă ia locul celei puse în plus, ca „înapoi" să nu dea de ea.
    else router.replace(href);
  });

  const laInapoi = useEffectEvent((adresa: string) => {
    if (!inPlus.current || window.location.href !== adresa) return;
    inPlus.current = false;
    if (atentioneaza && !pleaca.current) setIesire("inapoi");
    else mergiInapoi();
  });

  /*
    Se ascultă o singură dată, la deschidere. La „înapoi" Next redesenează
    pagina chiar în timpul evenimentului; un ascultător pus din nou la fiecare
    redesenare ar fi scos exact atunci și n-ar mai afla nimic.
  */
  useEffect(() => {
    const adresa = window.location.href;
    const clic = (e: MouseEvent) => laClic(e);
    const inapoiApasat = () => laInapoi(adresa);
    window.addEventListener("click", clic, true);
    window.addEventListener("popstate", inapoiApasat);
    return () => {
      window.removeEventListener("click", clic, true);
      window.removeEventListener("popstate", inapoiApasat);
    };
  }, []);

  useEffect(() => {
    if (!laInchidere) return;
    const intreaba = (e: BeforeUnloadEvent) => {
      if (!pleaca.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", intreaba);
    return () => window.removeEventListener("beforeunload", intreaba);
  }, [laInchidere]);

  return {
    /** A încercat să iasă și așteaptă întrebarea. */
    intreaba: iesire !== null,
    ramane() {
      pleaca.current = false;
      setIesire(null);
      if (atentioneaza) punePagina();
    },
    iese() {
      if (!iesire) return;
      pleaca.current = true;
      if (iesire === "inapoi") mergiInapoi();
      else router.replace(iesire.href);
    },
  };
}
