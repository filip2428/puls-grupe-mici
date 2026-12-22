import Link from "next/link";

import type { ProgramareAfisata } from "@/lib/interogari/slujiri";
import { dataLunga, dataScurta } from "@/lib/util/date";

/** Un rând din calendarul slujirilor: cine slujește, când și unde. */
export function RandProgramare({
  programare: p,
  azi,
  poateFacePrezenta = false,
}: {
  programare: ProgramareAfisata;
  azi: string;
  /**
   * Arată butonul de prezență. Se dă doar din paginile unde știm sigur că
   * liderul are acces la slujirea asta - altfel l-am trimite într-un zid.
   */
  poateFacePrezenta?: boolean;
}) {
  const cine = [...p.grupe.map((g) => g.nume), p.echipaNume]
    .filter(Boolean)
    .join(" + ");
  const detaliu = [
    p.data === azi ? "azi" : dataLunga(p.data),
    p.ora ? `ora ${p.ora}` : "",
    p.locatie ?? "",
  ]
    .filter(Boolean)
    .join(" · ");

  const aVenitZiua = p.data <= azi;
  const prezentaFacuta = p.prezentaMarcataLa !== null;

  return (
    <div className="flex items-start gap-3">
      <span className="flex min-h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-turcoaz-pal px-1 text-center text-[0.8125rem] leading-tight font-bold">
        {p.data === azi ? "azi" : dataScurta(p.data)}
      </span>
      <div className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-bold">{p.titlu}</span>
        <span className="block text-xs text-cenusiu">
          {cine ? `${cine} · ` : ""}
          {detaliu}
        </span>
        {p.detalii && (
          <span className="block text-xs text-cenusiu">{p.detalii}</span>
        )}

        {poateFacePrezenta && aVenitZiua && (
          <Link
            href={`/slujiri/programare/${p.id}/prezenta`}
            className={`buton buton-mic mt-2 ${
              prezentaFacuta ? "buton-secundar" : "buton-principal"
            }`}
          >
            {prezentaFacuta ? "Vezi prezența" : "Fă prezența la slujire"}
          </Link>
        )}
      </div>
    </div>
  );
}
