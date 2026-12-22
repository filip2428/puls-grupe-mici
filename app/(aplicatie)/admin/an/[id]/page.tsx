import Link from "next/link";
import { notFound } from "next/navigation";

import { Caseta, Tabel, cuVirgula, laSuta as pr } from "@/componente/statistici/Comune";
import { CifrePuls } from "@/componente/statistici/SectiunePuls";
import { anArhivat } from "@/lib/arhiva";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { ETICHETE_STARE } from "@/lib/citire";
import { dataNumerica, momentLizibil } from "@/lib/util/date";

export const metadata = { title: "Anul arhivat · Puls" };

export default async function PaginaAnArhivat({
  params,
}: PageProps<"/admin/an/[id]">) {
  await ceruteAdmin();
  const { id } = await params;
  const an = await anArhivat(Number(id));
  if (!an) notFound();

  const { f } = an;
  const s = f.statistici;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/admin/an" className="inapoi">
          Anul bisericesc
        </Link>
        <h1 className="titlu-pagina">Anul {f.nume}</h1>
        <p className="text-sm text-cenusiu">
          {dataNumerica(f.deLa)} – {dataNumerica(f.panaLa)} · arhivat{" "}
          {momentLizibil(an.creatLa)}
          {an.creatDe ? ` de ${an.creatDe}` : ""}. Cifrele sunt cele din ziua
          arhivării.
        </p>
        <a href={`/api/export/an/${an.id}`} className="buton buton-secundar mt-3">
          Descarcă anul în Excel
        </a>
      </div>

      {f.puls && <CifrePuls s={f.puls} />}

      <section className={`card cifre grid-cols-2 ${f.puls ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
        {/* Anii arhivați înainte de cifrele pe seri au doar foile grupelor. */}
        {!f.puls && (
          <>
            <Caseta valoare={String(s.rezumat.intalniri)} eticheta="întâlniri" />
            <Caseta valoare={pr(s.rezumat.procent)} eticheta="prezență medie" />
          </>
        )}
        <Caseta valoare={String(s.rezumat.membri)} eticheta="pulsiști" />
        <Caseta valoare={String(s.rezumat.botezuri)} eticheta="botezuri" />
        <Caseta valoare={String(s.rezumat.musafiri)} eticheta="musafiri" />
        <Caseta valoare={String(s.rezumat.primitiInGrupa)} eticheta="primiți în grupă" />
        <Caseta valoare={String(s.rezumat.slujiri)} eticheta="slujiri" />
        <Caseta valoare={pr(f.citire.total.procentMediu)} eticheta="citit în medie" />
      </section>

      {f.puls ? (
        <>
          <Tabel
            titlu="Pe luni"
            explicatie="Media = câți oameni veneau la o seară, cu musafiri cu tot. Maxim = seara cea mai plină. Procentul e doar pe membri."
            capete={["Luna", "Seri", "Media", "Maxim", "%"]}
            randuri={f.puls.luni.map((l) => [
              l.nume,
              l.seri,
              cuVirgula(l.oameniPeSeara),
              l.celMaiMult ?? "-",
              pr(l.procent),
            ])}
          />
          <Tabel
            titlu={`Serile anului (${f.puls.seri.length})`}
            capete={["Seara", "Total", "Pulsiști", "Musafiri", "%"]}
            randuri={f.puls.seri.map((z) => [
              z.titlu ? `${dataNumerica(z.data)} · ${z.titlu}` : dataNumerica(z.data),
              z.total,
              z.pulsisti,
              z.musafiri,
              pr(z.procent),
            ])}
          />
        </>
      ) : (
        <Tabel
          titlu="Pe luni"
          capete={["Luna", "Întâlniri", "Media", "%"]}
          randuri={s.peLuni.map((l) => [
            l.nume,
            l.intalniri,
            l.prezentiInMedie ?? "-",
            pr(l.procent),
          ])}
        />
      )}

      <Tabel
        titlu="Grupele anului"
        capete={["Grupa", "Lideri", f.puls ? "Foi de prezență" : "Întâlniri", "Membri", "%"]}
        randuri={s.peGrupe.map((g) => [
          g.nume,
          f.grupe.find((x) => x.id === g.grupaId)?.lideri.join(", ") || "-",
          g.intalniri,
          g.membri,
          pr(g.procent),
        ])}
      />

      <Tabel
        titlu="Pe clase"
        capete={["Clasa", "Pulsiști", "%"]}
        randuri={s.peClase.map((c) => [c.nume, c.pulsisti, pr(c.procent)])}
      />

      {f.citire.peGrupe.length > 0 && (
        <Tabel
          titlu="Cititul Bibliei pe grupe"
          capete={["Grupa", "Media", "La zi", "Puțin", "Mult"]}
          randuri={f.citire.peGrupe.map((g) => [
            g.nume,
            pr(g.procentMediu),
            g.laZi,
            g.putin,
            g.mult,
          ])}
        />
      )}

      <Tabel
        titlu={`Pulsiștii anului (${f.pulsisti.length})`}
        capete={["Nume", "Grupa", "Prezent", "%", "Citit"]}
        randuri={[...f.pulsisti]
          .sort((a, b) => a.nume.localeCompare(b.nume, "ro"))
          .map((p) => [
            p.nume,
            p.grupa ?? "-",
            `${p.prezente}/${p.intalniri}`,
            pr(p.procent),
            p.citit ? ETICHETE_STARE[p.citit.stare] : "-",
          ])}
      />

      <section className="card p-4 text-sm">
        <h2 className="mb-2 titlu-sectiune">Ce s-a schimbat la închidere</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-cenusiu">
          <li>
            {f.schimbari.auUrcatClasa
              ? "Toată lumea a urcat o clasă."
              : "Clasele au rămas neschimbate."}
          </li>
          {f.schimbari.auIesit.length > 0 && (
            <li>Au ieșit din Puls: {f.schimbari.auIesit.join(", ")}.</li>
          )}
          <li>
            {f.schimbari.grupeReformate
              ? "Grupele au fost arhivate, pulsiștii au trecut la Nerepartizați."
              : "Grupele au rămas cum erau."}
          </li>
          <li>
            {f.schimbari.planInchis
              ? `Planul de citire (${f.plan.length} zile) a fost închis.`
              : "Planul de citire a rămas."}
          </li>
        </ul>
      </section>
    </div>
  );
}
