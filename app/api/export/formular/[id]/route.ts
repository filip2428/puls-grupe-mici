import ExcelJS from "exceljs";
import { NextResponse } from "next/server";

import { scrieAudit } from "@/lib/audit";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { adaugaFoaie, adaugaFoaieDespre, type ColoanaExcel } from "@/lib/excel";
import { esteIntrebare } from "@/lib/formulare/tipuri";
import { valoareCaText } from "@/lib/formulare/verificare";
import {
  formularul,
  intrebarileLui,
  raspunsurileFormularului,
} from "@/lib/interogari/formulare";
import { dataAzi, momentLizibil } from "@/lib/util/date";
import { etichetaClasa } from "@/lib/util/etichete";

const FEL = { pulsist: "pulsist", nou: "și-a scris numele", insotitor: "însoțitor" };

/**
 * Răspunsurile unui formular, în Excel: o foaie cu câte un rând de răspuns (ca
 * la Google) și una cu câte un rând de om, bună de tipărit pentru intrare.
 */
export async function GET(
  _cerere: Request,
  ctx: RouteContext<"/api/export/formular/[id]">,
) {
  const admin = await ceruteAdmin();
  const f = await formularul(Number((await ctx.params).id));
  if (!f) return new NextResponse("Formularul nu există.", { status: 404 });

  const intrebari = intrebarileLui(f).filter((i) => esteIntrebare(i.tip));
  const raspunsuri = await raspunsurileFormularului(f.id);
  const simple = intrebari.filter((i) => i.tip !== "cine" && i.tip !== "insotitori");
  const areCine = intrebari.some((i) => i.tip === "cine");
  const areInsotitori = intrebari.some((i) => i.tip === "insotitori");

  const registru = new ExcelJS.Workbook();
  registru.creator = "Puls · Grupe mici";
  registru.created = new Date();

  const coloane: ColoanaExcel[] = [{ antet: "Trimis", cheie: "trimis", latime: 20 }];
  if (areCine) {
    coloane.push({ antet: "Cine", cheie: "cine", latime: 32, rupeTextul: true });
  }
  if (areInsotitori) {
    coloane.push({ antet: "Însoțitori", cheie: "insotitori", latime: 32, rupeTextul: true });
  }
  for (const i of simple) {
    coloane.push({
      antet: i.titlu,
      cheie: i.id,
      latime: i.tip === "nota" || i.tip === "numar" || i.tip === "da_nu" ? 16 : 34,
      rupeTextul: true,
      format: i.tip === "data" ? "data" : undefined,
    });
  }
  adaugaFoaie(registru, {
    nume: "Răspunsuri",
    inghetate: areCine ? 2 : 1,
    coloane,
    randuri: raspunsuri.map((r) => ({
      trimis: momentLizibil(r.creatLa),
      cine: r.persoane
        .filter((p) => p.fel !== "insotitor")
        .map((p) => p.nume)
        .join(", "),
      insotitori: r.persoane
        .filter((p) => p.fel === "insotitor")
        .map((p) => (p.adult ? `${p.nume} (adult)` : p.nume))
        .join(", "),
      ...Object.fromEntries(
        simple.map((i) => {
          const v = r.valori[i.id];
          const caAtare = typeof v === "number" || i.tip === "data";
          return [i.id, caAtare ? v : valoareCaText(i, v)];
        }),
      ),
    })),
  });

  const persoane = raspunsuri
    .flatMap((r) => r.persoane)
    .sort((a, b) => a.nume.localeCompare(b.nume, "ro"));
  if (areCine || areInsotitori) {
    adaugaFoaie(registru, {
      nume: "Persoane",
      inghetate: 1,
      coloane: [
        { antet: "Nume", cheie: "nume", latime: 30 },
        { antet: "Grupa mică", cheie: "grupa", latime: 26 },
        { antet: "Clasa", cheie: "clasa", latime: 18 },
        { antet: "Cine e", cheie: "fel", latime: 20 },
        { antet: "Telefon", cheie: "telefon", latime: 16 },
      ],
      randuri: persoane.map((p) => ({
        nume: p.nume,
        grupa: p.grupaNume ?? "",
        clasa: etichetaClasa(p.clasa),
        fel: p.musafir
          ? "musafir"
          : p.fel === "insotitor" && p.adult
            ? "însoțitor adult"
            : FEL[p.fel],
        telefon: p.telefon ?? "",
      })),
    });
  }

  adaugaFoaieDespre(registru, {
    titlu: f.titlu || "Formular",
    detalii: [
      { eticheta: "Răspunsuri", valoare: String(raspunsuri.length) },
      { eticheta: "Persoane", valoare: String(persoane.length) },
      { eticheta: "Descărcat", valoare: momentLizibil(new Date()) },
    ],
  });

  await scrieAudit(admin.id, "export:formular", { formularId: f.id, titlu: f.titlu });

  const continut = await registru.xlsx.writeBuffer();
  return new NextResponse(continut as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="puls-formular-${f.id}-${dataAzi()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
