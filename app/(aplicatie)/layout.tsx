import Image from "next/image";
import Link from "next/link";

import logo from "@/componente/brand/logo.svg";
import { BaraOffline } from "@/componente/BaraOffline";
import { Icoana, initiale } from "@/componente/Icoane";
import { NavigareJos } from "@/componente/NavigareJos";
import { ServiceWorker } from "@/componente/ServiceWorker";
import { ceruteLider } from "@/lib/auth/sesiune";
import { cateNecitite } from "@/lib/notificari";

/**
 * Cadrul comun al aplicației.
 *
 * Gândit întâi pentru telefon: antet subțire sus, navigare mare jos (unde
 * ajunge degetul), conținutul pe toată lățimea, cu marginile respirând.
 *
 * Antetul n-are fundal: logo-ul și butoanele stau direct pe culoarea paginii
 * (`CapPagina` urcă pe sub ele). Stilurile sunt în `globals.css`, la `.antet`,
 * `.cap` și `.bara-tab`.
 *
 * Setările și notificările stau sus, în dreapta: sunt ale tale, nu ale
 * lucrării, și le deschizi rar - bara de jos rămâne cu cel mult cinci locuri,
 * cât încap fără să se înghesuie sub deget.
 */
export default async function LayoutAplicatie({ children }: LayoutProps<"/">) {
  const lider = await ceruteLider();
  const esteAdmin = lider.rol === "admin";
  const necitite = await cateNecitite(lider.id);

  return (
    <div className="flex min-h-dvh flex-col">
      <ServiceWorker />
      <BaraOffline />
      <header className="antet">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-4">
          <Link
            href="/grupe"
            className="flex h-11 items-center transition-transform active:scale-[0.96]"
          >
            <Image src={logo} alt="Puls, grupe mici" className="h-6 w-auto" preload />
          </Link>

          <div className="-mr-1 ml-auto flex items-center gap-0.5">
            <Link
              href="/setari#notificari"
              aria-label={
                necitite > 0
                  ? `Notificări, ${necitite} ${necitite === 1 ? "nouă" : "noi"}`
                  : "Notificări"
              }
              className="relative flex h-11 w-11 items-center justify-center rounded-full text-maro transition-transform active:scale-[0.9]"
            >
              <Icoana nume="clopot" marime={25} grosime={2.1} />
              {necitite > 0 && (
                <span className="absolute top-0 right-0 min-w-5 rounded-full bg-maro px-1 text-center text-[11px] leading-5 font-bold text-piersica">
                  {necitite > 9 ? "9+" : necitite}
                </span>
              )}
            </Link>
            <Link
              href="/setari"
              aria-label={`Setări · ${lider.nume}${esteAdmin ? ", coordonator" : ""}`}
              className="flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-[0.9]"
            >
              <span className="avatar h-9 w-9 bg-maro text-xs text-piersica">
                {initiale(lider.nume)}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-28">
        {children}
      </main>

      <NavigareJos esteAdmin={esteAdmin} />
    </div>
  );
}
