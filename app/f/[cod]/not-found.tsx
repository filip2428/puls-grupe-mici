import Image from "next/image";

import logo from "@/componente/brand/logo.svg";

/** Link greșit sau formular șters. */
export default function FormularNegasit() {
  return (
    <main data-sus="turcoaz" className="flex min-h-dvh flex-col bg-turcoaz text-maro-inchis">
      <div className="mx-auto w-full max-w-xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <Image src={logo} alt="Puls" className="h-11 w-auto" />
        <h1 className="mt-10 font-titlu text-[2.375rem] leading-[1.08]">
          Nu găsim formularul
        </h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed">
          Poate linkul nu s-a copiat întreg. Cere-i-l din nou celui care ți l-a trimis.
        </p>
      </div>
    </main>
  );
}
