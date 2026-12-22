import "server-only";

import type ExcelJS from "exceljs";

import { TON, adaugaFoaie } from "@/lib/excel";
import type { StatisticiPuls } from "@/lib/interogari/puls";

/**
 * Foile „Puls · seri" și „Puls · luni", aceleași în statistici și în anul
 * arhivat. Stau primele: despre Puls ca întreg e prima întrebare.
 */
export function adaugaFoilePuls(registru: ExcelJS.Workbook, puls: StatisticiPuls) {
  const procent = {
    antet: "% prezență",
    cheie: "procent",
    latime: 12,
    format: "procent",
    ton: TON.procent,
  } as const;
  // Coloanele despre grupe au rost doar când se numără toată lucrarea.
  const cuGrupe = puls.seri.some((s) => s.grupe !== null);

  adaugaFoaie(registru, {
    nume: "Puls · seri",
    inghetate: 1,
    coloane: [
      { antet: "Seara", cheie: "data", latime: 12, format: "data" },
      { antet: "În calendar", cheie: "titlu", latime: 28 },
      { antet: "În total", cheie: "total", latime: 10 },
      { antet: "Din care pulsiști", cheie: "pulsisti", latime: 11 },
      { antet: "Din care musafiri", cheie: "musafiri", latime: 11 },
      procent,
      ...(cuGrupe
        ? [
            { antet: "Grupe care au completat", cheie: "auCompletat", latime: 16 },
            { antet: "Din câte", cheie: "dinCate", latime: 10 },
            { antet: "Fără prezență", cheie: "lipsesc", latime: 36, rupeTextul: true },
          ]
        : []),
    ],
    randuri: puls.seri.map((s) => ({
      data: s.data,
      titlu: s.titlu,
      // Fără prezență completată căsuțele rămân goale: un zero ar strica media făcută în Excel.
      pulsisti: s.arePrezenta ? s.pulsisti : null,
      musafiri: s.arePrezenta ? s.musafiri : null,
      total: s.arePrezenta ? s.total : null,
      procent: s.procent,
      auCompletat: s.grupe?.auCompletat,
      dinCate: s.grupe?.dinCate,
      lipsesc: s.grupe?.lipsesc.join(", "),
    })),
  });

  adaugaFoaie(registru, {
    nume: "Puls · luni",
    inghetate: 1,
    coloane: [
      { antet: "Luna", cheie: "nume", latime: 20 },
      { antet: "Seri", cheie: "seri", latime: 8 },
      { antet: "Oameni pe seară", cheie: "oameniPeSeara", latime: 17 },
      { antet: "Din care pulsiști", cheie: "pulsistiPeSeara", latime: 17 },
      { antet: "Din care musafiri", cheie: "musafiriPeSeara", latime: 17 },
      { antet: "Cea mai plină seară", cheie: "celMaiMult", latime: 17 },
      procent,
    ],
    randuri: puls.luni,
  });

  if (puls.impartiri?.length) {
    adaugaFoaie(registru, {
      nume: "Puls · din cine",
      inghetate: 1,
      coloane: [
        { antet: "Împărțit pe", cheie: "titlu", latime: 22 },
        { antet: "Cine", cheie: "nume", latime: 22 },
        { antet: "Oameni pe seară", cheie: "peSeara", latime: 17 },
      ],
      randuri: puls.impartiri.flatMap((i) =>
        i.randuri.map((r) => ({ titlu: i.titlu, ...r })),
      ),
    });
  }
}
