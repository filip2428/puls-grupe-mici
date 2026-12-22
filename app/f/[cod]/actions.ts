"use server";

import { z } from "zod";

import {
  cheieAnonima,
  inregistreazaIncercare,
  verificaLimita,
} from "@/lib/auth/limitare";
import { ipulCererii, sesiuneCurenta } from "@/lib/auth/sesiune";
import type { Formular } from "@/lib/db/schema";
import { amprentaSauNoua, amprentaTelefonului } from "@/lib/formulare/telefon";
import {
  cuGrupele,
  faraCereriImposibile,
  locuriLaVariante,
  nimicDeAles,
  type LuatePeVariante,
} from "@/lib/formulare/pagini";
import { LIMITE, type Valori } from "@/lib/formulare/tipuri";
import { verificaRaspunsul, type Erori } from "@/lib/formulare/verificare";
import {
  candARaspuns,
  esteInchis,
  formularulDupaCod,
  grupelePublice,
  intrebarileLui,
  alegerileCuLimita,
  oameniiPublici,
  raspunsurileTelefonului,
  salveazaRaspunsul,
  type PersoanaPublica,
  type RaspunsPropriu,
} from "@/lib/interogari/formulare";
import { aDeschisInvitatia, cuInvitatiile } from "@/lib/interogari/inscrieri";
import { CLASE } from "@/lib/util/etichete";
import { dataDinMoment, dataCuAn } from "@/lib/util/date";

/**
 * Ce se poate face fără cont, de pe pagina publică a unui formular.
 *
 * Oricine poate chema acțiunile astea, cu orice în ele. Deci: nimic nu se
 * crede pe cuvânt, nimic de aici nu scrie pe fișele pulsiștilor, iar înapoi
 * pleacă doar numele, și doar cât timp formularul întreabă de ele.
 */

/**
 * Câte răspunsuri primim într-un sfert de oră de la aceeași adresă de net.
 * Mult peste cele 5 de la intrare: la biserică toți telefoanele ies pe net
 * prin același router.
 */
const MAX_TRIMITERI = 150;

/** Formularul, dacă primește răspunsuri - sau dacă îl încearcă un coordonator. */
async function formularulFolosibil(cod: string): Promise<Formular | null> {
  const f = await formularulDupaCod(String(cod));
  if (!f) return null;
  if (!esteInchis(f)) return f;
  const lider = await sesiuneCurenta();
  return lider?.rol === "admin" ? f : null;
}

const areListaDeNume = (f: Formular) => intrebarileLui(f).some((i) => i.tip === "cine");

/** Oamenii unei grupe, pentru „alege-ți numele". */
export async function oameniiGrupei(
  cod: string,
  grupaId: number,
): Promise<PersoanaPublica[]> {
  const f = await formularulFolosibil(cod);
  if (!f || !areListaDeNume(f) || !Number.isInteger(grupaId)) return [];
  return oameniiPublici(grupaId);
}

/** A trimis deja omul ăsta răspunsul? Întoarce ziua, ex. „12 octombrie 2026". */
export async function aRaspunsDeja(
  cod: string,
  membruId: number,
  raspunsId: number | null,
): Promise<string | null> {
  const f = await formularulFolosibil(cod);
  if (!f || !f.unSingurRaspuns || !areListaDeNume(f)) return null;
  if (!Number.isInteger(membruId)) return null;

  // Când îți modifici răspunsul, al tău nu se pune la socoteală.
  let alMeu: number | undefined;
  if (raspunsId !== null) {
    const amprenta = await amprentaTelefonului(f.id);
    const ale = amprenta ? await raspunsurileTelefonului(f.id, amprenta) : [];
    alMeu = ale.find((r) => r.id === raspunsId)?.id;
  }
  const candva = await candARaspuns(f.id, membruId, alMeu);
  return candva ? dataCuAn(dataDinMoment(candva)) : null;
}

/** Părintele a apăsat pe butonul grupului: coordonatorul nu-i mai scrie. */
export async function amDeschisInvitatia(cod: string, raspunsId: number) {
  const f = await formularulDupaCod(String(cod));
  if (!f || !Number.isInteger(raspunsId)) return;
  const amprenta = await amprentaTelefonului(f.id);
  if (amprenta) await aDeschisInvitatia(f.id, raspunsId, amprenta);
}

const schemaRaspuns = z.object({
  persoane: z
    .array(
      z.discriminatedUnion("fel", [
        z.object({ fel: z.literal("pulsist"), membruId: z.number().int().positive() }),
        z.object({
          fel: z.literal("nou"),
          nume: z.string().max(200),
          clasa: z
            .number()
            .int()
            .refine((c) => CLASE.includes(c))
            .nullable(),
          telefon: z.string().max(40),
        }),
      ]),
    )
    .max(20),
  insotitori: z
    .array(z.object({ nume: z.string().max(200), adult: z.boolean() }))
    .max(30),
  valori: z
    .record(
      z.string().max(40),
      z.union([
        z.string().max(4000),
        z.array(z.string().max(400)).max(LIMITE.variante + 1),
        z.number(),
        z.null(),
      ]),
    )
    .refine((v: Valori) => Object.keys(v).length <= LIMITE.intrebari),
});

export type RezultatTrimitere =
  | { reusit: true; aleMele: RaspunsPropriu[]; luate: LuatePeVariante }
  | { reusit: false; eroare: string; erori?: Erori; luate?: LuatePeVariante };

const GRESIT = "N-am putut salva răspunsul. Mai încearcă o dată.";

/** Trimite un răspuns nou sau îl modifică pe cel trimis de pe același telefon. */
export async function trimiteRaspunsul(
  cod: string,
  raspunsId: number | null,
  brut: unknown,
  /** Câmpul-capcană: oamenii nu-l văd, roboții îl completează. */
  capcana: string,
): Promise<RezultatTrimitere> {
  const f = await formularulDupaCod(String(cod));
  if (!f || f.stare === "ciorna") {
    return { reusit: false, eroare: "Formularul nu mai există." };
  }
  if (esteInchis(f)) {
    return { reusit: false, eroare: "Formularul s-a închis între timp." };
  }
  if (capcana) return { reusit: false, eroare: GRESIT };

  const citit = schemaRaspuns.safeParse(brut);
  if (!citit.success || (raspunsId !== null && !Number.isInteger(raspunsId))) {
    return { reusit: false, eroare: GRESIT };
  }

  const scrise = intrebarileLui(f);
  const intrebari = scrise.some((i) => i.tip === "grupa")
    ? cuGrupele(scrise, await grupelePublice())
    : scrise;
  let { curat, erori } = verificaRaspunsul(intrebari, citit.data);
  if (Object.keys(erori).length > 0) {
    // Poate n-a ales fiindcă n-a mai avut ce: atunci întrebarea nu se cere.
    const luate = await alegerileCuLimita(f.id, intrebari);
    ({ curat, erori } = verificaRaspunsul(
      faraCereriImposibile(intrebari, luate),
      citit.data,
    ));
    if (Object.keys(erori).length > 0) {
      return { reusit: false, eroare: "Mai e ceva de completat.", erori, luate };
    }
  }

  const cheieIp = cheieAnonima("formular", await ipulCererii());
  if (!(await verificaLimita([cheieIp], MAX_TRIMITERI)).permis) {
    return {
      reusit: false,
      eroare: "Au venit prea multe răspunsuri deodată. Mai încearcă peste câteva minute.",
    };
  }
  await inregistreazaIncercare([cheieIp], false);

  const amprenta = await amprentaSauNoua(f.id);

  // Nu știm cine e (nu s-a întrebat sau n-a vrut să spună): „o singură dată" e
  // atunci pe telefon.
  if (f.unSingurRaspuns && raspunsId === null && curat.persoane.length === 0) {
    if ((await raspunsurileTelefonului(f.id, amprenta)).length > 0) {
      return { reusit: false, eroare: "Ai trimis deja răspunsul de pe telefonul ăsta." };
    }
  }

  let rezultat;
  for (let incercare = 1; ; incercare++) {
    try {
      rezultat = await salveazaRaspunsul({
        formular: f,
        curat,
        cheieHash: amprenta,
        raspunsId: raspunsId ?? undefined,
      });
      break;
    } catch (eroare) {
      /*
        Când linkul ajunge pe un grup mare, zeci de telefoane trimit deodată,
        iar baza de date scrie unul câte unul. Mai încercăm noi de câteva ori,
        nu-l punem pe om să apese din nou.
      */
      if (incercare === 4) {
        console.error("Răspunsul la formular nu s-a salvat", f.id, eroare);
        return { reusit: false, eroare: GRESIT };
      }
      await new Promise((gata) =>
        setTimeout(gata, incercare * 150 + Math.random() * 200),
      );
    }
  }

  switch (rezultat.fel) {
    case "salvat":
      return {
        reusit: true,
        aleMele: cuInvitatiile(f, await raspunsurileTelefonului(f.id, amprenta)),
        luate: await alegerileCuLimita(f.id, intrebari),
      };
    case "deja":
      return {
        reusit: false,
        eroare: rezultat.candva
          ? `${rezultat.nume} a trimis deja răspunsul, pe ${dataCuAn(dataDinMoment(rezultat.candva))}.`
          : `${rezultat.nume} apare de două ori.`,
      };
    case "fara-locuri":
      return {
        reusit: false,
        eroare:
          rezultat.ramase === 0
            ? "S-au ocupat toate locurile."
            : rezultat.ramase === 1
              ? "A mai rămas un singur loc."
              : `Au mai rămas doar ${rezultat.ramase} locuri.`,
      };
    case "variante-pline": {
      const luate = await alegerileCuLimita(f.id, intrebari);
      const deCe = (id: string) => {
        const i = intrebari.find((x) => x.id === id);
        return i && nimicDeAles(i, locuriLaVariante(i, luate))
          ? "S-au ocupat toate între timp. Poți trimite fără să alegi."
          : "S-a completat între timp. Alege altceva.";
      };
      return {
        reusit: false,
        eroare: "Ce ai ales s-a completat între timp.",
        erori: Object.fromEntries(rezultat.intrebari.map((id) => [id, deCe(id)])),
        luate,
      };
    }
    case "persoana-disparuta":
      return {
        reusit: false,
        eroare: "Lista s-a schimbat între timp. Alege-ți din nou numele.",
      };
    case "raspuns-disparut":
      return {
        reusit: false,
        eroare: "Răspunsul tău a fost șters între timp. Reîncarcă pagina și trimite-l din nou.",
      };
  }
}
