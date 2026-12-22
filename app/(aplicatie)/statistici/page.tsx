import { AlegePerioada } from "@/componente/statistici/AlegePerioada";
import {
  ListaOameni,
  Rand,
  Tabel,
  TitluParte,
  laSuta,
} from "@/componente/statistici/Comune";
import { PeGrupeMici } from "@/componente/statistici/PeGrupeMici";
import { SectiuneCitire } from "@/componente/statistici/SectiuneCitire";
import {
  OameniCuToti,
  SectiuneCuToti,
} from "@/componente/statistici/SectiuneCuToti";
import { SectiunePuls } from "@/componente/statistici/SectiunePuls";
import { ceruteLider } from "@/lib/auth/sesiune";
import { grupeAccesibile } from "@/lib/interogari/acces";
import { raportCitire } from "@/lib/interogari/citire";
import { statisticiPerioada, type RandPulsist } from "@/lib/interogari/perioada";
import { statisticiCuToti } from "@/lib/interogari/prezenta-eveniment";
import { statisticiPuls } from "@/lib/interogari/puls";
import {
  anulBisericesc,
  dataAzi,
  esteDataValida,
  perioadaLizibila,
} from "@/lib/util/date";

export const metadata = { title: "Statistici · Puls" };

/**
 * Ordinea paginii e ordinea întrebărilor: întâi cum merge Puls ca întreg
 * (serile), apoi cine sunt oamenii, iar grupele mici luate una câte una la
 * urmă, închise.
 */
export default async function PaginaStatistici({
  searchParams,
}: PageProps<"/statistici">) {
  const lider = await ceruteLider();
  const cerute = await searchParams;

  const azi = dataAzi();
  const anul = anulBisericesc(azi);
  const deLa = dataCeruta(cerute.deLa) ?? anul.deLa;
  const panaLa = dataCeruta(cerute.panaLa) ?? anul.panaLa;

  const grupele = await grupeAccesibile(lider);
  const esteAdmin = lider.rol === "admin";

  /* Filtrul pe o singură grupă, dacă e cerut și dacă are voie s-o vadă. */
  const cerutaGrupa = Number(cerute.grupa);
  const grupaAleasa = grupele.find((g) => g.id === cerutaGrupa);

  const grupaIds = grupaAleasa
    ? [grupaAleasa.id]
    : esteAdmin
      ? undefined
      : grupele.map((g) => g.id);

  const [puls, s, citire, cuToti] = await Promise.all([
    statisticiPuls({ deLa, panaLa, grupaIds }),
    statisticiPerioada({ deLa, panaLa, grupaIds }),
    raportCitire(grupaIds),
    statisticiCuToti({ deLa, panaLa, grupaIds }),
  ]);

  const dinCine = grupaAleasa
    ? "din grupa aleasă"
    : esteAdmin
      ? null
      : "din grupele tale";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="titlu-pagina">Statistici</h1>
        <p className="text-sm text-cenusiu">
          {grupaAleasa
            ? grupaAleasa.nume
            : esteAdmin
              ? "Puls, cu toate grupele la un loc"
              : "Serile Puls, cu cei din grupele tale"}
          , {perioadaLizibila(deLa, panaLa)}.
        </p>
      </div>

      <AlegePerioada
        deLa={deLa}
        panaLa={panaLa}
        azi={azi}
        grupe={grupele}
        grupaAleasa={grupaAleasa?.id}
      />

      <SectiunePuls s={puls} dinCine={dinCine} />

      <section className="card p-4">
        <h2 className="mb-1 titlu-sectiune">Ce s-a mai întâmplat</h2>
        <dl className="flex flex-col divide-y divide-linie text-sm">
          <Rand
            cheie="Musafiri care au fost la o seară Puls"
            valoare={puls.rezumat.musafiri}
          />
          <Rand cheie="Pulsiști noi adăugați" valoare={s.rezumat.pulsistiNoi} />
          <Rand cheie="Primiți în grupă" valoare={s.rezumat.primitiInGrupa} />
          <Rand cheie="Botezuri" valoare={s.rezumat.botezuri} />
          <Rand cheie="Slujiri programate" valoare={s.rezumat.slujiri} />
          <Rand cheie="Pulsiști care au slujit" valoare={s.rezumat.auSlujit} />
        </dl>
        {/*
          Spunem limpede de unde vine cifra: „0 botezuri" ar fi înșelător
          dacă de fapt sunt trei botezați cărora nu le-a scris nimeni data.
        */}
        <p className="mt-3 text-xs text-cenusiu">
          La botezuri intră doar cei cu data botezului scrisă pe fișă. Cine e
          trecut „botezat&rdquo; fără dată s-a botezat cândva, nu neapărat în
          perioada asta.
        </p>
      </section>

      <TitluParte
        titlu="La întâlnirile cu toți"
        explicatie="Gamenight, seri de rugăciune și alte întâlniri la care nu se stă pe grupe. Acolo se bifează doar cine a venit."
      />
      <SectiuneCuToti s={cuToti} dinCine={dinCine} />

      {s.rezumat.membri > 0 && (
        <>
          <TitluParte
            titlu="Cine sunt pulsiștii"
            explicatie="Membrii care au fost pe vreo foaie de prezență și cât la sută din serile lor de grupă au fost prezenți."
          />

          <Tabel
            titlu="Pe clase"
            explicatie="Ce vârste ține lucrarea și pe care le pierde."
            capete={["Clasa", "Pulsiști", "%"]}
            randuri={s.peClase.map((c) => [c.nume, c.pulsisti, laSuta(c.procent)])}
          />

          <Tabel
            titlu="Pe biserici"
            explicatie="De unde vin pulsiștii, și cât de des vin."
            capete={["Biserica", "Pulsiști", "%"]}
            randuri={s.peBiserici.map((b) => [
              b.nume,
              b.pulsisti,
              laSuta(b.procent),
            ])}
          />

          <Tabel
            titlu="Pe denominațiuni"
            explicatie="Din ce lume bisericească vin cei care nu sunt de la noi."
            capete={["Denominațiunea", "Pulsiști", "%"]}
            randuri={s.peDenominatiuni.map((d) => [
              d.nume,
              d.pulsisti,
              laSuta(d.procent),
            ])}
          />

          <Tabel
            titlu="Pe botez"
            explicatie="Câți au făcut pasul, câți nu încă - și cât de des vin unii și alții."
            capete={["Botez", "Pulsiști", "%"]}
            randuri={s.peBotez.map((b) => [b.nume, b.pulsisti, laSuta(b.procent)])}
          />

          <Tabel
            titlu="Cât de statornic vin"
            explicatie="Câți pulsiști intră în fiecare prag de prezență."
            capete={["Prag", "Pulsiști"]}
            randuri={s.fidelitate.map((f) => [f.prag, f.pulsisti])}
          />

          <ListaOameni
            titlu="De căutat"
            explicatie="Au fost prezenți la mai puțin de jumătate din serile de grupă la care erau așteptați. Merită un telefon."
            oameni={s.deCautat.map(cuPrezenta)}
            accent
          />

          <ListaOameni
            titlu="N-au lipsit deloc"
            explicatie="Au fost la fiecare seară de grupă din perioadă. Cineva ar trebui să le-o spună."
            oameni={s.faraLipsa.map(cuPrezenta)}
          />
        </>
      )}

      <OameniCuToti s={cuToti} />

      {citire.arePlan && <SectiuneCitire raport={citire} />}

      <PeGrupeMici s={s} cuToti={cuToti} citire={citire} />
    </div>
  );
}

/** Un om din liste, cu grupa și de câte ori a fost. */
function cuPrezenta(o: RandPulsist) {
  return {
    membruId: o.membruId,
    nume: o.nume,
    detaliu: `${o.grupa} · prezent la ${o.prezente} din ${o.dinCate}`,
    dreapta: laSuta(o.procent),
  };
}

function dataCeruta(brut: string | string[] | undefined): string | undefined {
  const text = Array.isArray(brut) ? brut[0] : brut;
  return text && esteDataValida(text) ? text : undefined;
}
