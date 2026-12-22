import { etichetaBiserica, type Biserica } from "@/lib/util/etichete";

/**
 * Insigna care spune dintr-o privire de unde vine pulsistul.
 *
 * Culorile nu sunt note: tonul neutru înseamnă „de la noi", nu „mai bun". Cei
 * de la alte biserici capătă turcoaz, ca să sară în ochi când te uiți peste o
 * listă lungă - de ei ai nevoie când suni acasă sau când pregătești o tabără.
 * Cine n-are nimic scris rămâne text simplu, cu semn de întrebare: e o întrebare
 * nepusă încă, nu un răspuns.
 */
const STILURI: Record<string, string> = {
  harvest: "px-2 font-semibold bg-insigna text-maro",
  alta: "px-2 font-semibold bg-turcoaz-pal text-maro",
  fara: "px-2 font-semibold bg-insigna text-cenusiu",
  nescris: "text-cenusiu",
};

export function InsignaBiserica({
  biserica,
  bisericaNume,
}: {
  biserica: Biserica | null;
  bisericaNume: string | null;
}) {
  const stil = STILURI[biserica ?? "nescris"];
  return (
    <span
      className={`max-w-40 truncate rounded-md py-0.5 text-[11px] ${stil}`}
    >
      {etichetaBiserica(biserica, bisericaNume)}
    </span>
  );
}
