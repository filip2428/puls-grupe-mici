import Image from "next/image";

import sezand from "@/componente/brand/sezand.webp";
import { ButonReincarca } from "@/componente/ButonReincarca";

export const metadata = { title: "Fără semnal · Puls" };
export const viewport = { themeColor: "#6ed0d3" };

/**
 * Ce vede liderul când deschide aplicația fără net, la o pagină pe care n-a
 * mai deschis-o de pe telefonul lui.
 *
 * Pagina asta e salvată în telefon de service worker, deci se afișează chiar
 * și când nu se poate ajunge la server. Desenul e același ca pe pagina
 * grupelor: cine a deschis aplicația măcar o dată îl are deja în telefon.
 */
export default function PaginaFaraSemnal() {
  return (
    <main data-sus="turcoaz" className="relative flex min-h-dvh flex-col overflow-hidden bg-turcoaz">
      <Image
        src={sezand}
        alt=""
        unoptimized
        preload
        className="mt-10 h-72 w-auto self-start sm:h-96"
      />
      <div className="mx-auto w-full max-w-sm flex-1 px-5 pt-8 pb-10">
        <h1 className="titlu-pagina font-titlu text-[2.375rem]">Nu ai semnal</h1>
        <p className="mt-3">
          Pagina asta n-a mai fost deschisă pe telefonul tău, așa că nu e
          salvată aici. Paginile pe care le-ai vizitat deja se văd și fără net.
        </p>
        <p className="mt-3">
          Dacă bifezi prezența și îți pică netul, nu se pierde nimic: se trimite
          singură când revine semnalul.
        </p>
        <div className="mt-6">
          <ButonReincarca />
        </div>
      </div>
    </main>
  );
}
