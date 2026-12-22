import { etichetaBotez, type Botez } from "@/lib/util/etichete";

/**
 * Insigna care spune dintr-o privire dacă pulsistul e botezat.
 *
 * Nu e o notă și nu e o bifă de îndeplinit: „nebotezat" nu e o problemă de
 * rezolvat, e doar unde e omul acum. De-aia amândouă răspunsurile stau
 * potolit, iar singurul care iese în evidență e cel
 * necompletat - fiindcă acela e o întrebare nepusă încă.
 */
const STILURI: Record<string, string> = {
  botezat: "px-2 font-semibold bg-turcoaz-pal text-maro",
  nebotezat: "px-2 font-semibold bg-insigna text-cenusiu",
  nescris: "text-cenusiu",
};

export function InsignaBotez({ botez }: { botez: Botez | null }) {
  return (
    <span
      className={`rounded-md py-0.5 text-[11px] ${STILURI[botez ?? "nescris"]}`}
    >
      {etichetaBotez(botez)}
    </span>
  );
}
