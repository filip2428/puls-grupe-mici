import ExcelJS from "exceljs";
import { NextResponse } from "next/server";

import { ceruteLider } from "@/lib/auth/sesiune";
import { scrieAudit } from "@/lib/audit";
import { TON, adaugaFoaie, adaugaFoaieDespre } from "@/lib/excel";
import { adaugaFoilePuls } from "@/lib/excel-puls";
import { grupeAccesibile } from "@/lib/interogari/acces";
import { statisticiPerioada } from "@/lib/interogari/perioada";
import { statisticiCuToti } from "@/lib/interogari/prezenta-eveniment";
import { statisticiPuls } from "@/lib/interogari/puls";
import {
  anulBisericesc,
  dataAzi,
  esteDataValida,
  momentLizibil,
  perioadaLizibila,
  dataNumerica,
} from "@/lib/util/date";

/**
 * Statisticile pe o perioadă, în Excel.
 *
 * Aceleași cifre ca pe pagina /statistici, în aceeași ordine: întâi Puls ca
 * întreg, pe seri, apoi restul. Fiecare tabel de acolo e aici o foaie - ca să poți face grafice, să le lipești în raportul de sfârșit
 * de an sau doar să le tipărești.
 */
export async function GET(cerere: Request) {
  const lider = await ceruteLider();
  const parametri = new URL(cerere.url).searchParams;

  const anul = anulBisericesc();
  const deLa = citesteData(parametri.get("deLa")) ?? anul.deLa;
  const panaLa = citesteData(parametri.get("panaLa")) ?? anul.panaLa;

  const grupele = await grupeAccesibile(lider);
  const cerutaGrupa = Number(parametri.get("grupa"));
  const grupaAleasa =
    Number.isInteger(cerutaGrupa) && grupele.some((g) => g.id === cerutaGrupa)
      ? cerutaGrupa
      : undefined;

  const grupaIds = grupaAleasa
    ? [grupaAleasa]
    : lider.rol === "admin"
      ? undefined
      : grupele.map((g) => g.id);

  const [puls, s, cuToti] = await Promise.all([
    statisticiPuls({ deLa, panaLa, grupaIds }),
    statisticiPerioada({ deLa, panaLa, grupaIds }),
    statisticiCuToti({ deLa, panaLa, grupaIds }),
  ]);

  const registru = new ExcelJS.Workbook();
  registru.creator = "Puls · Grupe mici";
  registru.created = new Date();

  adaugaFoilePuls(registru, puls);

  adaugaFoaie(registru, {
    nume: "Rezumat",
    inghetate: 1,
    coloane: [
      { antet: "Ce", cheie: "ce", latime: 44 },
      { antet: "Cât", cheie: "cat", latime: 14 },
    ],
    randuri: [
      { ce: "Seri Puls", cat: puls.rezumat.seri },
      {
        ce: "Oameni pe seară, în medie (cu musafiri)",
        cat: puls.rezumat.oameniPeSeara ?? "-",
      },
      {
        ce: "   din care pulsiști",
        cat: puls.rezumat.pulsistiPeSeara ?? "-",
      },
      {
        ce: "   din care musafiri",
        cat: puls.rezumat.musafiriPeSeara ?? "-",
      },
      { ce: "Prezență medie (%)", cat: puls.rezumat.procent ?? "-" },
      {
        ce: "Cea mai plină seară (cu musafiri)",
        cat: puls.rezumat.ceaMaiPlina?.total ?? "-",
      },
      { ce: "Oameni care au fost măcar o dată", cat: puls.rezumat.oameni },
      { ce: "Pulsiști care au fost măcar o dată", cat: puls.rezumat.pulsisti },
      { ce: "Musafiri care au fost măcar o dată", cat: puls.rezumat.musafiri },
      { ce: "Pulsiști noi adăugați", cat: s.rezumat.pulsistiNoi },
      { ce: "Primiți în grupă", cat: s.rezumat.primitiInGrupa },
      { ce: "Botezuri", cat: s.rezumat.botezuri },
      { ce: "Slujiri programate", cat: s.rezumat.slujiri },
      { ce: "Pulsiști care au slujit", cat: s.rezumat.auSlujit },
      { ce: "Foi de prezență, câte una pe grupă și seară", cat: s.rezumat.intalniri },
      { ce: "Bife „prezent” pe foi", cat: s.rezumat.prezente },
      { ce: "Bife „a anunțat” pe foi", cat: s.rezumat.anuntate },
      { ce: "Bife „absent” pe foi", cat: s.rezumat.absente },
    ],
  });

  adaugaFoaie(registru, {
    nume: "Grupe mici",
    inghetate: 1,
    coloane: [
      { antet: "Grupa", cheie: "nume", latime: 24 },
      { antet: "Foi de prezență", cheie: "intalniri", latime: 11 },
      { antet: "Membri", cheie: "membri", latime: 10 },
      { antet: "Musafiri", cheie: "musafiri", latime: 10 },
      { antet: "Prezenți în medie", cheie: "prezentiInMedie", latime: 17 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: s.peGrupe,
  });

  adaugaFoaie(registru, {
    nume: "Pe biserici",
    inghetate: 1,
    coloane: [
      { antet: "Biserica", cheie: "nume", latime: 30 },
      { antet: "Pulsiști", cheie: "pulsisti", latime: 11 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: s.peBiserici,
  });

  // Foaia asta lipsește dacă nu s-a scris nicio denominațiune - la fel ca pe ecran.
  if (s.peDenominatiuni.length > 0) {
    adaugaFoaie(registru, {
      nume: "Pe denominațiuni",
      inghetate: 1,
      coloane: [
        { antet: "Denominațiunea", cheie: "nume", latime: 30 },
        { antet: "Pulsiști", cheie: "pulsisti", latime: 11 },
        {
          antet: "% prezență",
          cheie: "procent",
          latime: 12,
          format: "procent",
          ton: TON.procent,
        },
      ],
      randuri: s.peDenominatiuni,
    });
  }

  adaugaFoaie(registru, {
    nume: "Pe botez",
    inghetate: 1,
    coloane: [
      { antet: "Botez", cheie: "nume", latime: 22 },
      { antet: "Pulsiști", cheie: "pulsisti", latime: 11 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: s.peBotez,
  });

  adaugaFoaie(registru, {
    nume: "Grupe mici · luni",
    inghetate: 1,
    coloane: [
      { antet: "Luna", cheie: "nume", latime: 20 },
      { antet: "Foi de prezență", cheie: "intalniri", latime: 11 },
      { antet: "Media pe o foaie", cheie: "prezentiInMedie", latime: 17 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: s.peLuni,
  });

  adaugaFoaie(registru, {
    nume: "Pe clase",
    inghetate: 1,
    coloane: [
      { antet: "Clasa", cheie: "nume", latime: 18 },
      { antet: "Pulsiști", cheie: "pulsisti", latime: 11 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: s.peClase,
  });

  adaugaFoaie(registru, {
    nume: "Pulsiști",
    inghetate: 1,
    coloane: [
      { antet: "Nume", cheie: "nume", latime: 26 },
      { antet: "Grupa", cheie: "grupa", latime: 22 },
      { antet: "Prezent la", cheie: "prezente", latime: 12 },
      { antet: "A anunțat", cheie: "anuntate", latime: 12 },
      { antet: "Absent", cheie: "absente", latime: 10 },
      { antet: "Din câte", cheie: "dinCate", latime: 11 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    /*
      Cele două capete ale listei, într-o singură foaie: mai întâi cei rari,
      pentru că de la ei începe treaba, apoi cei care n-au lipsit deloc.
    */
    randuri: [...s.deCautat, ...s.faraLipsa],
  });

  /*
    Întâlnirile cu toți, pe foile lor. Nu se amestecă cu cele de mai sus:
    acolo fiecare om are o bifă la fiecare seară, aici se bifează doar cine
    a venit, iar cine lipsea se deduce.
  */
  adaugaFoaie(registru, {
    nume: "Cu toți · întâlniri",
    inghetate: 1,
    coloane: [
      { antet: "Întâlnirea", cheie: "titlu", latime: 26 },
      { antet: "Data", cheie: "data", latime: 12, format: "data" },
      { antet: "Au venit", cheie: "veniti", latime: 10 },
      { antet: "Dintre ei musafiri", cheie: "musafiri", latime: 12 },
    ],
    randuri: cuToti.intalniri,
  });

  adaugaFoaie(registru, {
    nume: "Cu toți · pe grupe",
    inghetate: 1,
    coloane: [
      { antet: "Grupa", cheie: "nume", latime: 24 },
      { antet: "Membri", cheie: "membri", latime: 10 },
      { antet: "Veniți în medie", cheie: "venitiInMedie", latime: 16 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: cuToti.peGrupe,
  });

  adaugaFoaie(registru, {
    nume: "Cu toți · pulsiști",
    inghetate: 1,
    coloane: [
      { antet: "Nume", cheie: "nume", latime: 26 },
      { antet: "Grupa", cheie: "grupa", latime: 22 },
      { antet: "A venit la", cheie: "aVenit", latime: 11 },
      { antet: "Din câte", cheie: "dinCate", latime: 11 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
    ],
    randuri: cuToti.pePulsisti,
  });

  adaugaFoaieDespre(registru, {
    titlu: `Statistici · ${perioadaLizibila(deLa, panaLa)}`,
    detalii: [
      { eticheta: "Descărcat de", valoare: lider.nume },
      { eticheta: "Când", valoare: momentLizibil(new Date()) },
      { eticheta: "Perioada", valoare: `${dataNumerica(deLa)} - ${dataNumerica(panaLa)}` },
      {
        eticheta: "Grupe",
        valoare: grupaAleasa
          ? (grupele.find((g) => g.id === grupaAleasa)?.nume ?? "-")
          : grupaIds === undefined
            ? "toate"
            : grupele.map((g) => g.nume).join(", "),
      },
      { eticheta: "Seri Puls", valoare: String(puls.rezumat.seri) },
      {
        eticheta: "Întâlniri cu toți",
        valoare: String(cuToti.rezumat.intalniri),
      },
      {
        eticheta: "Ce e o seară Puls",
        valoare:
          "O zi în care s-au întâlnit grupele sau toată lumea la un loc. 13 grupe în aceeași vineri înseamnă o seară, nu 13.",
      },
      {
        eticheta: "Media pe seară",
        valoare:
          "Toți oamenii prezenți, cu musafiri cu tot. Un om se numără o dată pe seară.",
      },
      {
        eticheta: "Cum se socotesc procentele",
        valoare:
          "Doar pe membri: câți au venit din cei așteptați. Musafirii intră în totaluri, nu și în procente.",
      },
      {
        eticheta: "La întâlnirile cu toți",
        valoare:
          "Se bifează doar cine a venit. Un membru e socotit așteptat la întâlnirile ținute de când e în aplicație.",
      },
    ],
    legenda: [
      { ton: "bine", text: "prezență peste 80%" },
      { ton: "atentie", text: "prezență între 50 și 80%" },
      { ton: "slab", text: "prezență sub 50%" },
    ],
  });

  const continut = await registru.xlsx.writeBuffer();
  await scrieAudit(lider.id, "export:statistici", {
    deLa,
    panaLa,
    grupaId: grupaAleasa ?? "toate",
    seri: puls.rezumat.seri,
  });

  return new NextResponse(continut as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="puls-statistici-${deLa}_${panaLa}-${dataAzi()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

function citesteData(brut: string | null): string | undefined {
  return brut && esteDataValida(brut) ? brut : undefined;
}
