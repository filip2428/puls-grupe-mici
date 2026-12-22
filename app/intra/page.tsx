import Image from "next/image";
import { redirect } from "next/navigation";

import logo from "@/componente/brand/logo.svg";
import telefon from "@/componente/brand/telefon.webp";
import { FormularIntrare } from "@/componente/FormularIntrare";
import { UitaPaginile } from "@/componente/ServiceWorker";
import { sesiuneCurenta } from "@/lib/auth/sesiune";

export const metadata = { title: "Intră · Puls" };
export const viewport = { themeColor: "#6ed0d3" };

/**
 * Ecranul de intrare, făcut ca un afiș al lucrării: e primul lucru pe care îl
 * vede un lider nou, și singurul ecran pe care nu-l deschide cu treabă.
 */
export default async function PaginaIntrare() {
  const lider = await sesiuneCurenta();
  if (lider) redirect(lider.rol === "admin" ? "/admin" : "/grupe");

  return (
    <main data-sus="turcoaz" className="relative flex min-h-dvh flex-col overflow-hidden bg-turcoaz">
      {/* Ecranul de intrare = cineva a ieșit din cont. Uităm ce era salvat. */}
      <UitaPaginile />

      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-8 sm:justify-center">
        <Image src={logo} alt="Puls" className="h-14 w-auto self-start" preload />

        <div className="relative mt-4 h-60">
          {/* Stickerul iese din ecran, ca pe materialele seriei; titlul trece peste el. */}
          <Image
            src={telefon}
            alt=""
            unoptimized
            preload
            className="absolute top-1 -right-14 w-[19.5rem] max-w-none rotate-3"
          />
          <h1 className="absolute font-titlu font-bold bottom-4 left-0 text-[3rem] leading-[0.95]">
            Grupe
            <br />
            mici
          </h1>
        </div>

        <div className="card relative mt-9 bg-hartie p-5">
          <FormularIntrare />
        </div>

        <p className="mt-5 text-center text-sm leading-relaxed">
          Codul rămâne valabil pe telefonul tău 90 de zile. Dacă îl pierzi,
          coordonatorul îți generează altul.
        </p>
      </div>
    </main>
  );
}
