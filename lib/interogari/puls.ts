import "server-only";

import { and, count, eq, gte, inArray, lte, type SQL } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  evenimente,
  grupe,
  intalniri,
  membri,
  prezenteEveniment,
  prezente,
  type StarePrezenta,
} from "@/lib/db/schema";
import { dataDinMoment, lunaLizibila } from "@/lib/util/date";

/**
 * Statisticile Puls ca întreg: pe seri, nu pe foi de prezență.
 *
 * O SEARĂ PULS e o zi. În vinerea în care se întâlnesc 13 grupe sunt 13 foi,
 * dar o singură seară: au fost toți acolo. O zi e seară Puls dacă:
 *  - e trecută pe grupe mici în calendar și măcar o grupă a făcut prezența;
 *  - sau au făcut prezența cel puțin două grupe, chiar dacă nu e în calendar;
 *  - sau s-a făcut prezența la o întâlnire cu toți (Game Night...).
 * Ziua cu o singură grupă și fără calendar e ieșirea grupei aceleia sau o
 * dată greșită. Nu intră în medii, dar se arată separat (`zileSingure`).
 *
 * Ce zile sunt seri se hotărăște pe TOATĂ lucrarea; oamenii se numără doar
 * din grupele pe care le vede cel care se uită. Altfel, pentru liderul unei
 * singure grupe n-ar exista nicio seară.
 *
 * MEDIA PE SEARĂ = câți pulsiști (membri) au fost prezenți, fără musafiri.
 * Totalul unei seri îi numără și pe musafiri, spuși separat.
 */

export type FiltruPuls = {
  deLa: string;
  panaLa: string;
  /** Grupele pe care le vede cel care se uită. Lipsă = toată lucrarea. */
  grupaIds?: number[];
};

export type SearaPuls = {
  data: string;
  /** Cum se cheamă în calendar, dacă e trecută acolo. */
  titlu: string | null;
  /** Oameni diferiți: cine a fost și la grupă, și la întâlnirea cu toți, e unul. */
  pulsisti: number;
  musafiri: number;
  /** Pulsiști și musafiri - câți au fost în total. */
  total: number;
  /** Doar pe membri și doar din bifele de la grupe. Gol la serile fără foi. */
  procent: number | null;
  /**
   * Fals când grupele urmărite n-au nicio foaie în seara asta: atunci zeroul
   * nu e o cifră, e o lipsă, și nu intră în medie.
   */
  arePrezenta: boolean;
  /**
   * Câte grupe au completat și care nu. Doar când se numără toată lucrarea -
   * un lider n-are ce afla de aici despre alte grupe - și doar la serile pe grupe.
   */
  grupe: { auCompletat: number; dinCate: number; lipsesc: string[] } | null;
};

export type LunaPuls = {
  luna: string;
  nume: string;
  seri: number;
  pulsistiPeSeara: number | null;
  musafiriPeSeara: number | null;
  /** Totalul celei mai pline seri din lună, cu musafiri cu tot. */
  celMaiMult: number | null;
  procent: number | null;
};

export type StatisticiPuls = {
  rezumat: {
    seri: number;
    /** Din câte seri iese media: cele la care există prezență (vezi `arePrezenta`). */
    seriCuPrezenta: number;
    pulsistiPeSeara: number | null;
    musafiriPeSeara: number | null;
    procent: number | null;
    ceaMaiPlina: { data: string; total: number; musafiri: number } | null;
    /** Pulsiști diferiți care au fost la cel puțin o seară. */
    pulsisti: number;
    /** Musafiri diferiți care au fost la cel puțin o seară. */
    musafiri: number;
  };
  /** De la cea mai veche la cea mai nouă. */
  seri: SearaPuls[];
  luni: LunaPuls[];
  /** Zilele cu o singură grupă, fără nimic în calendar. */
  zileSingure: { data: string; grupaId: number; grupa: string }[];
};

/* ───────────────────────── Socoteala, fără baza de date ───────────────────────── */

type Statut = "membru" | "musafir";

type DateBrute = {
  /** Ce grupe au bife, în ce zi - din toată lucrarea. */
  foi: { data: string; grupaId: number }[];
  /** Calendarul, fără întâlnirile liderilor. */
  calendar: { data: string; titlu: string; peGrupeMici: boolean; veniti: number }[];
  /** Bifele de pe foile grupelor urmărite. */
  bifeGrupe: { data: string; membruId: number; stare: StarePrezenta; status: Statut }[];
  /** Cine a venit la întâlnirile cu toți, dintre cei urmăriți. */
  bifeCuToti: { data: string; membruId: number; status: Statut }[];
  /** Grupele urmărite. */
  grupe: { id: number; nume: string; activa: boolean; dinZiua: string }[];
  /** Dacă se numără toată lucrarea, nu doar niște grupe. */
  toataLucrarea: boolean;
};

function medie(suma: number, cate: number): number | null {
  return cate ? Math.round((suma / cate) * 10) / 10 : null;
}

function procentul(prezenti: number, asteptati: number): number | null {
  return asteptati ? Math.round((prezenti / asteptati) * 100) : null;
}

function peZile<T extends { data: string }>(randuri: T[]): Map<string, T[]> {
  const pe = new Map<string, T[]>();
  for (const r of randuri) {
    const lista = pe.get(r.data);
    if (lista) lista.push(r);
    else pe.set(r.data, [r]);
  }
  return pe;
}

/** Care zile sunt seri Puls și care sunt zilele unei singure grupe. */
function alegeSerile(foi: DateBrute["foi"], calendar: DateBrute["calendar"]) {
  const foiPeZi = peZile(foi);
  const calendarPeZi = peZile(calendar);
  const seri: string[] = [];
  const singure: { data: string; grupaId: number }[] = [];

  for (const data of [...new Set([...foiPeZi.keys(), ...calendarPeZi.keys()])].sort()) {
    const foileZilei = foiPeZi.get(data) ?? [];
    const inCalendar = calendarPeZi.get(data) ?? [];
    const cuToti = inCalendar.some((e) => e.veniti > 0);
    const peGrupe =
      foileZilei.length >= 2 ||
      (foileZilei.length === 1 && inCalendar.some((e) => e.peGrupeMici));

    if (cuToti || peGrupe) seri.push(data);
    else if (foileZilei.length === 1) singure.push(foileZilei[0]);
  }
  return { seri, singure, foiPeZi, calendarPeZi };
}

/**
 * Câte grupe au completat într-o seară.
 *
 * Cele fără prezență se iau dintre grupele active ACUM: nu ținem minte ce
 * grupe erau active atunci. Lăsăm deoparte doar grupele care sigur nu existau
 * încă (făcute după seara aia și fără vreo foaie dinainte) - altfel, după ce
 * se reformează grupele toamna, serile de anul trecut ar părea necompletate.
 */
function completarea(
  data: string,
  auCompletat: Set<number>,
  toate: DateBrute["grupe"],
  primaFoaie: Map<number, string>,
): NonNullable<SearaPuls["grupe"]> {
  const lipsesc = toate
    .filter(
      (g) =>
        g.activa &&
        !auCompletat.has(g.id) &&
        (g.dinZiua <= data || (primaFoaie.get(g.id) ?? data) < data),
    )
    .map((g) => g.nume)
    .sort((a, b) => a.localeCompare(b, "ro"));
  return {
    auCompletat: auCompletat.size,
    dinCate: auCompletat.size + lipsesc.length,
    lipsesc,
  };
}

/** Toată socoteala, din rânduri deja citite. */
export function socotestePuls(d: DateBrute): StatisticiPuls {
  const { seri, singure, foiPeZi, calendarPeZi } = alegeSerile(d.foi, d.calendar);
  const bifeGrupePeZi = peZile(d.bifeGrupe);
  const bifeCuTotiPeZi = peZile(d.bifeCuToti);

  const primaFoaie = new Map<number, string>();
  for (const f of d.foi) {
    const pana = primaFoaie.get(f.grupaId);
    if (!pana || f.data < pana) primaFoaie.set(f.grupaId, f.data);
  }

  const totiPulsistii = new Set<number>();
  const totiMusafirii = new Set<number>();
  /** Bifele membrilor, pe zile: din ele ies și procentele pe luni. */
  const numere = new Map<string, { prezenti: number; asteptati: number }>();

  const randuri = seri.map((data): SearaPuls => {
    const laGrupe = bifeGrupePeZi.get(data) ?? [];
    const inCalendar = calendarPeZi.get(data) ?? [];
    const aleSerii = inCalendar.filter((e) => e.veniti > 0 || e.peGrupeMici);

    const pulsisti = new Set<number>();
    const musafiri = new Set<number>();
    for (const b of [
      ...laGrupe.filter((b) => b.stare === "prezent"),
      ...(bifeCuTotiPeZi.get(data) ?? []),
    ]) {
      const aiSerii = b.status === "membru" ? pulsisti : musafiri;
      const aiPerioadei = b.status === "membru" ? totiPulsistii : totiMusafirii;
      aiSerii.add(b.membruId);
      aiPerioadei.add(b.membruId);
    }

    const aleMembrilor = laGrupe.filter((b) => b.status === "membru");
    const n = {
      prezenti: aleMembrilor.filter((b) => b.stare === "prezent").length,
      asteptati: aleMembrilor.length,
    };
    numere.set(data, n);

    const auCompletat = new Set((foiPeZi.get(data) ?? []).map((f) => f.grupaId));
    // La un Game Night cu o singură foaie rătăcită, „1 din 13" ar fi un reproș nedrept.
    const searaPeGrupe =
      auCompletat.size >= 2 ||
      (auCompletat.size === 1 && inCalendar.some((e) => e.peGrupeMici));

    return {
      data,
      titlu: aleSerii.map((e) => e.titlu).join(" · ") || null,
      pulsisti: pulsisti.size,
      musafiri: musafiri.size,
      total: pulsisti.size + musafiri.size,
      procent: procentul(n.prezenti, n.asteptati),
      // La întâlnirea cu toți lista e a tuturor, deci zero înseamnă chiar zero.
      arePrezenta: laGrupe.length > 0 || inCalendar.some((e) => e.veniti > 0),
      grupe:
        d.toataLucrarea && searaPeGrupe
          ? completarea(data, auCompletat, d.grupe, primaFoaie)
          : null,
    };
  });

  /** Cifrele unui șir de seri - aceleași pentru o lună și pentru toată perioada. */
  const aduna = (lista: SearaPuls[]) => {
    const cuPrezenta = lista.filter((s) => s.arePrezenta);
    const suma = (cat: (s: SearaPuls) => number) =>
      cuPrezenta.reduce((t, s) => t + cat(s), 0);
    return {
      cuPrezenta,
      pulsistiPeSeara: medie(suma((s) => s.pulsisti), cuPrezenta.length),
      musafiriPeSeara: medie(suma((s) => s.musafiri), cuPrezenta.length),
      procent: procentul(
        suma((s) => numere.get(s.data)!.prezenti),
        suma((s) => numere.get(s.data)!.asteptati),
      ),
    };
  };

  const tot = aduna(randuri);
  const ceaMaiPlina = tot.cuPrezenta.reduce<SearaPuls | null>(
    (max, s) => (!max || s.total > max.total ? s : max),
    null,
  );

  const luni = [...new Set(seri.map((data) => data.slice(0, 7)))].map(
    (luna): LunaPuls => {
      const aleLunii = randuri.filter((s) => s.data.startsWith(luna));
      const a = aduna(aleLunii);
      return {
        luna,
        nume: lunaLizibila(luna),
        seri: aleLunii.length,
        pulsistiPeSeara: a.pulsistiPeSeara,
        musafiriPeSeara: a.musafiriPeSeara,
        celMaiMult: a.cuPrezenta.length
          ? Math.max(...a.cuPrezenta.map((s) => s.total))
          : null,
        procent: a.procent,
      };
    },
  );

  const numeGrupa = new Map(d.grupe.map((g) => [g.id, g.nume]));

  return {
    rezumat: {
      seri: randuri.length,
      seriCuPrezenta: tot.cuPrezenta.length,
      pulsistiPeSeara: tot.pulsistiPeSeara,
      musafiriPeSeara: tot.musafiriPeSeara,
      procent: tot.procent,
      ceaMaiPlina:
        ceaMaiPlina && ceaMaiPlina.total > 0
          ? {
              data: ceaMaiPlina.data,
              total: ceaMaiPlina.total,
              musafiri: ceaMaiPlina.musafiri,
            }
          : null,
      pulsisti: totiPulsistii.size,
      musafiri: totiMusafirii.size,
    },
    seri: randuri,
    luni,
    // Doar ale grupelor urmărite: a altei grupe nu-l privește pe cel care se uită.
    zileSingure: singure.flatMap((z) => {
      const grupa = numeGrupa.get(z.grupaId);
      return grupa === undefined ? [] : [{ ...z, grupa }];
    }),
  };
}

/* ───────────────────────── Citirile ───────────────────────── */

export async function statisticiPuls(filtru: FiltruPuls): Promise<StatisticiPuls> {
  const { deLa, panaLa, grupaIds } = filtru;
  if (grupaIds && grupaIds.length === 0) {
    return socotestePuls({
      foi: [],
      calendar: [],
      bifeGrupe: [],
      bifeCuToti: [],
      grupe: [],
      toataLucrarea: false,
    });
  }

  /*
    Totul se leagă prin perioadă, nu prin liste de id-uri: la „tot ce avem"
    lista ar crește cu fiecare an.
  */
  const foiInPerioada = and(gte(intalniri.data, deLa), lte(intalniri.data, panaLa));
  const calendarInPerioada = and(
    gte(evenimente.data, deLa),
    lte(evenimente.data, panaLa),
    eq(evenimente.doarLideri, false),
  );
  const dinGrupe = (coloana: typeof intalniri.grupaId | typeof membri.grupaId | typeof grupe.id): SQL | undefined =>
    grupaIds ? inArray(coloana, grupaIds) : undefined;

  const [foi, calendar, bifeGrupe, bifeCuToti, grupele] = await Promise.all([
    // Legătura cu bifele lasă afară foile deschise și nemarcate.
    db
      .selectDistinct({ data: intalniri.data, grupaId: intalniri.grupaId })
      .from(intalniri)
      .innerJoin(prezente, eq(prezente.intalnireId, intalniri.id))
      .where(foiInPerioada),
    db
      .select({
        data: evenimente.data,
        titlu: evenimente.titlu,
        peGrupeMici: evenimente.peGrupeMici,
        veniti: count(prezenteEveniment.membruId),
      })
      .from(evenimente)
      .leftJoin(prezenteEveniment, eq(prezenteEveniment.evenimentId, evenimente.id))
      .where(calendarInPerioada)
      .groupBy(evenimente.id)
      .orderBy(evenimente.data, evenimente.ora),
    db
      .select({
        data: intalniri.data,
        membruId: prezente.membruId,
        stare: prezente.stare,
        status: membri.status,
      })
      .from(prezente)
      .innerJoin(intalniri, eq(intalniri.id, prezente.intalnireId))
      .innerJoin(membri, eq(membri.id, prezente.membruId))
      // Grupa foii, nu a omului: cine a fost mutat rămâne numărat unde a fost.
      .where(and(foiInPerioada, dinGrupe(intalniri.grupaId))),
    db
      .select({
        data: evenimente.data,
        membruId: prezenteEveniment.membruId,
        status: membri.status,
      })
      .from(prezenteEveniment)
      .innerJoin(evenimente, eq(evenimente.id, prezenteEveniment.evenimentId))
      .innerJoin(membri, eq(membri.id, prezenteEveniment.membruId))
      .where(and(calendarInPerioada, dinGrupe(membri.grupaId))),
    db
      .select({
        id: grupe.id,
        nume: grupe.nume,
        activa: grupe.activa,
        creatLa: grupe.creatLa,
      })
      .from(grupe)
      .where(dinGrupe(grupe.id)),
  ]);

  return socotestePuls({
    foi,
    calendar,
    bifeGrupe,
    bifeCuToti,
    grupe: grupele.map(({ creatLa, ...g }) => ({ ...g, dinZiua: dataDinMoment(creatLa) })),
    toataLucrarea: grupaIds === undefined,
  });
}
