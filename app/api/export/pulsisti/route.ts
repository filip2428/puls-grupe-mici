import ExcelJS from "exceljs";
import { NextResponse } from "next/server";

import { ceruteLider } from "@/lib/auth/sesiune";
import { scrieAudit } from "@/lib/audit";
import { TON, adaugaFoaie, adaugaFoaieDespre } from "@/lib/excel";
import { ETICHETE_STARE, type StareCitire } from "@/lib/citire";
import { grupeAccesibile, vedeTotiPulsistii } from "@/lib/interogari/acces";
import { avansulPulsistilor, planulDeCitire } from "@/lib/interogari/citire";
import { prieteniiMaiMultora } from "@/lib/interogari/prietenii";
import {
  cautaPulsisti,
  filtruDinParametri,
  type FiltruPulsisti,
} from "@/lib/interogari/pulsisti";
import { dataAzi, momentLizibil } from "@/lib/util/date";
import {
  BISERICI,
  BOTEZ,
  FARA_GRUPA,
  bisericaPeLarg,
  etichetaBotez,
  etichetaClasa,
  etichetaParintiDivortati,
  etichetaSex,
} from "@/lib/util/etichete";

/**
 * Tabelul cu pulsiști, în Excel, cu aceleași filtre ca pe pagina
 * /pulsisti (grupă, statut, sex, clasă, vârstă, căutare).
 */
export async function GET(cerere: Request) {
  const lider = await ceruteLider();
  const parametri = new URL(cerere.url).searchParams;
  const filtru = filtruDinParametri(parametri);

  // Descarcă exact ce vede pe pagină, nici mai mult.
  if (!vedeTotiPulsistii(lider)) {
    const aleMele = await grupeAccesibile(lider);
    filtru.grupePermise = aleMele.map((g) => g.id);
  }

  const lista = await cautaPulsisti(filtru);
  const prieteni = await prieteniiMaiMultora(lista.map((a) => a.id));

  const registru = new ExcelJS.Workbook();
  registru.creator = "Puls · Grupe mici";
  registru.created = new Date();

  const randuri = lista.map((a) => ({
    nume: a.nume,
    grupa: a.grupaNume ?? FARA_GRUPA,
    statut: a.status === "musafir" ? "musafir" : "membru",
    sex: etichetaSex(a.sex),
    clasa: etichetaClasa(a.clasa),
    biserica: bisericaPeLarg(a.biserica, a.bisericaNume),
    botez: a.botez ? etichetaBotez(a.botez) : "",
    botezatLa: a.botezatLa,
    acordImagine: a.acordImagine ? "da" : "nu",
    varsta: a.varsta,
    dataNasterii: a.dataNasterii,
    telefon: a.telefon,
    email: a.email,
    parinte1Nume: a.parinte1Nume,
    parinte1Telefon: a.parinte1Telefon,
    parinte1Email: a.parinte1Email,
    parinte2Nume: a.parinte2Nume,
    parinte2Telefon: a.parinte2Telefon,
    parinte2Email: a.parinte2Email,
    parintiDivortati: etichetaParintiDivortati(a.parintiDivortati),
    activ: a.activ ? "da" : "nu",
    intalniri: a.intalniri,
    prezente: a.prezente,
    procent: a.procent,
    devenitMembruLa: a.devenitMembruLa,
    prieteni: (prieteni.get(a.id) ?? []).join(", "),
  }));

  adaugaFoaie(registru, {
    nume: "Pulsiști",
    inghetate: 1,
    coloane: [
      { antet: "Nume", cheie: "nume", latime: 26 },
      { antet: "Grupa", cheie: "grupa", latime: 20 },
      { antet: "Statut", cheie: "statut", latime: 10, ton: TON.statut },
      { antet: "Sex", cheie: "sex", latime: 8 },
      { antet: "Clasa", cheie: "clasa", latime: 12 },
      { antet: "Biserica", cheie: "biserica", latime: 22 },
      { antet: "Botez", cheie: "botez", latime: 12 },
      {
        antet: "Data botezului",
        cheie: "botezatLa",
        latime: 14,
        format: "data",
      },
      {
        antet: "Acord imagine",
        cheie: "acordImagine",
        latime: 14,
        ton: TON.acordImagine,
      },
      { antet: "Vârstă", cheie: "varsta", latime: 8 },
      {
        antet: "Data nașterii",
        cheie: "dataNasterii",
        latime: 14,
        format: "data",
      },
      { antet: "Telefon", cheie: "telefon", latime: 14 },
      { antet: "Email", cheie: "email", latime: 26 },
      { antet: "Părinte 1", cheie: "parinte1Nume", latime: 22 },
      { antet: "Telefon părinte 1", cheie: "parinte1Telefon", latime: 16 },
      { antet: "Email părinte 1", cheie: "parinte1Email", latime: 26 },
      { antet: "Părinte 2", cheie: "parinte2Nume", latime: 22 },
      { antet: "Telefon părinte 2", cheie: "parinte2Telefon", latime: 16 },
      { antet: "Email părinte 2", cheie: "parinte2Email", latime: 26 },
      {
        antet: "Părinți divorțați",
        cheie: "parintiDivortati",
        latime: 12,
      },
      { antet: "Activ", cheie: "activ", latime: 8, ton: TON.activ },
      { antet: "Întâlniri", cheie: "intalniri", latime: 10 },
      { antet: "Prezențe", cheie: "prezente", latime: 10 },
      {
        antet: "% prezență",
        cheie: "procent",
        latime: 12,
        format: "procent",
        ton: TON.procent,
      },
      {
        antet: "Primit în grupă la",
        cheie: "devenitMembruLa",
        latime: 18,
        format: "data",
      },
      {
        antet: "Prieteni apropiați",
        cheie: "prieteni",
        latime: 34,
        rupeTextul: true,
      },
    ],
    randuri,
  });

  /*
    Cititul Bibliei, pe o foaie a lui - doar membrii cu grupă: de la musafiri
    și de la nerepartizați nu se așteaptă, deci n-au ce căuta în socoteală.
  */
  const plan = await planulDeCitire();
  if (plan.length > 0) {
    const cititori = lista.filter(
      (a) => a.status === "membru" && a.activ && a.grupaId !== null,
    );
    const avansuri = await avansulPulsistilor(cititori);
    adaugaFoaie(registru, {
      nume: "Cititul Bibliei",
      inghetate: 1,
      coloane: [
        { antet: "Nume", cheie: "nume", latime: 26 },
        { antet: "Grupa", cheie: "grupa", latime: 20 },
        { antet: "Socotit de la", cheie: "deLa", latime: 14, format: "data" },
        { antet: "Bifat până la", cheie: "panaLa", latime: 14, format: "data" },
        { antet: "Zile cerute din plan", cheie: "asteptate", latime: 14 },
        { antet: "Zile citite", cheie: "citite", latime: 12 },
        { antet: "Zile în urmă", cheie: "inUrma", latime: 12 },
        {
          antet: "% citit",
          cheie: "procent",
          latime: 10,
          format: "procent",
          ton: TON.procent,
        },
        { antet: "Stare", cheie: "stare", latime: 16, ton: tonStareCitire },
      ],
      randuri: cititori.map((a) => {
        const av = avansuri.get(a.id)!;
        return {
          nume: a.nume,
          grupa: a.grupaNume ?? FARA_GRUPA,
          deLa: av.deLa,
          panaLa: av.panaLa,
          asteptate: av.asteptate,
          citite: av.citite,
          inUrma: av.inUrma,
          procent: av.procent,
          stare: ETICHETE_STARE[av.stare],
        };
      }),
    });
  }

  adaugaFoaieDespre(registru, {
    titlu: "Lista de pulsiști",
    detalii: [
      { eticheta: "Descărcat de", valoare: lider.nume },
      { eticheta: "Când", valoare: momentLizibil(new Date()) },
      { eticheta: "Câți", valoare: String(lista.length) },
      { eticheta: "Filtre", valoare: descrieFiltrul(filtru, randuri) },
    ],
    legenda: [
      { ton: "bine", text: "prezență peste 80%" },
      { ton: "atentie", text: "prezență între 50 și 80%" },
      { ton: "slab", text: "prezență sub 50%" },
      { ton: "aparte", text: "musafir - vine, dar nu e (încă) în grupă" },
      { ton: "stins", text: "nu mai vine (inactiv) - rămâne pentru istoric" },
      { ton: "atentie", text: "citit: puțin în urmă (1-7 zile din plan)" },
      { ton: "slab", text: "citit: mult în urmă (peste 7 zile din plan)" },
    ],
  });

  const continut = await registru.xlsx.writeBuffer();
  await scrieAudit(lider.id, "export:pulsisti", {
    randuri: lista.length,
    filtru: parametri.toString() || "fara filtre",
  });

  return new NextResponse(continut as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="puls-pulsisti-${dataAzi()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Culoarea stării la citit, după eticheta scrisă în celulă. */
function tonStareCitire(valoare: unknown) {
  const stare = (Object.keys(ETICHETE_STARE) as StareCitire[]).find(
    (s) => ETICHETE_STARE[s] === valoare,
  );
  if (stare === "la_zi") return "bine" as const;
  if (stare === "putin") return "atentie" as const;
  if (stare === "mult") return "slab" as const;
  if (stare === "necompletat") return "stins" as const;
  return null;
}

/**
 * Filtrele, scrise pe românește.
 *
 * Numele grupei îl luăm din rândurile exportate, nu dintr-o interogare în
 * plus - când s-a filtrat pe o grupă, toate rândurile sunt oricum din ea.
 */
function descrieFiltrul(
  filtru: FiltruPulsisti,
  randuri: { grupa: string }[],
): string {
  const bucati: string[] = [];

  if (filtru.grupaId !== undefined) {
    bucati.push(`grupa ${randuri[0]?.grupa ?? filtru.grupaId}`);
  }
  if (filtru.status) {
    bucati.push(filtru.status === "membru" ? "doar membri" : "doar musafiri");
  }
  if (filtru.sex) bucati.push(filtru.sex === "baiat" ? "doar băieți" : "doar fete");
  if (filtru.biserica) {
    bucati.push(
      filtru.biserica === "nescris"
        ? "doar cei fără biserica scrisă"
        : `biserica: ${BISERICI.find((b) => b.valoare === filtru.biserica)?.titlu ?? filtru.biserica}`,
    );
  }
  if (filtru.botez) {
    bucati.push(
      filtru.botez === "nescris"
        ? "doar cei fără botezul scris"
        : `botez: ${BOTEZ.find((b) => b.valoare === filtru.botez)?.titlu ?? filtru.botez}`,
    );
  }
  if (filtru.clasa !== undefined) bucati.push(`clasa ${filtru.clasa}`);
  if (filtru.varstaMin !== undefined) bucati.push(`de la ${filtru.varstaMin} ani`);
  if (filtru.varstaMax !== undefined) bucati.push(`până la ${filtru.varstaMax} ani`);
  if (filtru.activi === "inactivi") bucati.push("doar cei care nu mai vin");
  else if (filtru.activi === "toti") bucati.push("cu tot cu cei care nu mai vin");
  if (filtru.q) bucati.push(`căutare după „${filtru.q}"`);

  return bucati.length > 0 ? bucati.join(" · ") : "fără filtre - toată lista";
}
