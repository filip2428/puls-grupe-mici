import Link from "next/link";
import { notFound } from "next/navigation";

import { AnuntaParintii } from "@/componente/AnuntaParintii";
import {
  candAFost,
  completeazaMesajul,
  prenumele,
  salutul,
} from "@/lib/anunt-parinti";
import { ceruteLider } from "@/lib/auth/sesiune";
import { verificaAccesGrupa } from "@/lib/interogari/acces";
import { absentiiNeanuntati, mesajulDeAbsenta } from "@/lib/interogari/anunt-parinti";
import { grupa as iaGrupa } from "@/lib/interogari/grupe";
import { dataAzi, dataLunga, esteDataValida, momentulAcum } from "@/lib/util/date";

export const metadata = { title: "Anunță părinții · Puls" };

export default async function PaginaParinti({
  params,
  searchParams,
}: PageProps<"/grupe/[id]/prezenta/parinti">) {
  const grupaId = Number((await params).id);
  if (!Number.isInteger(grupaId)) notFound();
  const lider = await ceruteLider();
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) notFound();
  const g = await iaGrupa(grupaId);
  if (!g) notFound();

  const cerut = (await searchParams).data;
  const azi = dataAzi();
  const data = typeof cerut === "string" && esteDataValida(cerut) ? cerut : azi;
  const [absenti, sablon] = await Promise.all([
    absentiiNeanuntati(grupaId, data),
    mesajulDeAbsenta(),
  ]);
  const salut = salutul(momentulAcum());

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href={`/grupe/${grupaId}/prezenta?data=${data}`} className="inapoi">
          Prezența
        </Link>
        <h1 className="titlu-pagina">Anunță părinții</h1>
        <p className="text-sm text-cenusiu">
          {g.nume}, {dataLunga(data)}
        </p>
      </div>

      {absenti.length === 0 ? (
        <p className="card p-5 text-sm text-cenusiu">
          Nu e nimeni trecut absent fără să fi anunțat.
        </p>
      ) : (
        <AnuntaParintii
          key={data}
          grupaId={grupaId}
          data={data}
          absenti={absenti.map((a) => ({
            ...a,
            mesaj: completeazaMesajul(sablon, {
              salut,
              lider: lider.nume,
              copil: prenumele(a.nume),
              cand: candAFost(data, azi),
            }),
          }))}
        />
      )}

      {lider.rol === "admin" && (
        <Link href="/admin/mesaj-parinti" className="link self-start">
          Schimbă mesajul
        </Link>
      )}
    </div>
  );
}
