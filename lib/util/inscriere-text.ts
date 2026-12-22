import { faraBiserica, spuneCaNuEMembru } from "@/lib/util/biserica-text";
import { normalizeaza } from "@/lib/util/text";

/**
 * Ce scriu părinții la înscriere, adus la forma în care stă pe fișă.
 *
 * Aceleași reguli și pentru formularul din aplicație, și pentru convertorul
 * răspunsurilor de la Google (`scripturi/formular.ts`). Fără nimic de server.
 */

/**
 * „BOLD" / „bătrâna " -> „Bold" / „Bătrâna"
 *
 * Unii completează formularul cu Caps Lock pornit. În listele din aplicație
 * numele acelea ar țipa, așa că le aducem la forma celorlalte.
 */
export function numeFrumos(brut: string): string {
  return brut
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*-\s*/g, "-")
    .toLocaleLowerCase("ro-RO")
    .replace(
      /(^|[\s-])(\p{L})/gu,
      (_, inainte: string, litera: string) => inainte + litera.toLocaleUpperCase("ro-RO"),
    );
}

/**
 * Ce scrie omul într-o căsuță obligatorie când n-are ce pune acolo: „Nu are",
 * „/", „-". E un răspuns limpede, nu o greșeală, deci rămâne gol fără să mai
 * apară la „De verificat".
 */
const NIMIC = ["-", "--", "/", ".", "x", "nu", "nu are", "nu am", "nu detine", "n/a", "na"];

export function eNimic(brut: string): boolean {
  return NIMIC.includes(normalizeaza(brut));
}

/** Biserica noastră, cum iese din `bisericaCurata`. */
export const HARVEST = "Harvest Arad";

/**
 * Bisericile, scrise la fel de fiecare dată.
 *
 * „Metanoia" și „METANOIA ARAD" sunt o singură biserică; dacă intră așa cum
 * au fost scrise, în statistici ies două. Lista se completează când apare o
 * biserică nouă în formular: în stânga e ce scrie omul (fără diacritice, cu
 * litere mici), în dreapta numele pe care îl ținem noi.
 */
const BISERICI: { potriviri: string[]; nume: string; nota?: string }[] = [
  { potriviri: ["harvest", "harveat", "harevest", "hervest", "harvset"], nume: HARVEST },
  { potriviri: ["metanoia"], nume: "Metanoia Arad" },
  { potriviri: ["adoram"], nume: "Adoram Arad" },
  { potriviri: ["betania"], nume: "Betania Arad" },
  { potriviri: ["victory"], nume: "Victory of Christ Arad" },
  { potriviri: ["elim"], nume: "Elim Curtici" },
  { potriviri: ["oastea domnului"], nume: "Oastea Domnului" },
  // A apărut scrisă în patru feluri în aceeași săptămână.
  { potriviri: ["ekklesia", "ekklessia", "eklessia", "eklesia", "ecclesia"], nume: "Ekklesia" },
];

/**
 * Două nume care seamănă prea mult ca să fie două nume adevărate.
 *
 * „Leucuta" și „Leucuția", „Ardeu" și „Ardej" - o literă în plus sau alta în
 * loc. Numele scurte le lăsăm în pace: la trei litere, o literă schimbată
 * poate fi chiar alt nume.
 */
export function aproapeLaFel(unul: string, altul: string): boolean {
  const a = normalizeaza(unul);
  const b = normalizeaza(altul);
  if (a.length < 4 || b.length < 4 || a === b) return false;
  if (Math.abs(a.length - b.length) > 2) return false;
  return distanta(a, b) <= 2;
}

/** Câte litere trebuie schimbate ca un cuvânt să devină celălalt (Levenshtein). */
function distanta(a: string, b: string): number {
  // Pe două rânduri - cuvintele au câteva litere, nu mii.
  let rand = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const urmator = [i];
    for (let j = 1; j <= b.length; j++) {
      urmator[j] = Math.min(
        rand[j] + 1,
        urmator[j - 1] + 1,
        rand[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    rand = urmator;
  }
  return rand[b.length];
}

export function bisericaCurata(brut: string): { nume: string; nota?: string } {
  const curat = normalizeaza(brut);
  if (!curat) return { nume: "" };
  // „-", „Momentan nu", „Nici una" - un răspuns limpede, deci fără notă.
  if (spuneCaNuEMembru(brut)) return { nume: "-" };

  /*
    „Ortodoxă", „Biserica catolică" - o denominațiune scrisă în locul unei
    biserici. Înseamnă, aproape întotdeauna, „am fost botezat acolo", nu „merg
    acolo duminica", deci trec la „fără biserică". Cine chiar ține de o parohie
    scrie parohia, iar aceea intră ca orice altă biserică.
  */
  const scris = brut.replace(/\s+/g, " ").trim();

  /*
    La ortodocși și catolici mergem mai departe decât `faraBiserica`: și
    „Biserica creștin ortodoxă Grădiște" e tot „fără biserică" pentru noi. Ne
    interesează dacă familia e membră într-o biserică de-a noastră, iar la
    ortodocși și catolici nu există membralitate de felul ăsta.
  */
  if (faraBiserica(brut) || /ortodox|catolic/.test(curat)) {
    return {
      nume: "-",
      nota: `A scris „${scris}" - o denominațiune, nu o biserică anume, deci l-am trecut fără biserică. Dacă totuși ține de o parohie și e implicat acolo, scrie-o pe fișa lui.`,
    };
  }

  /*
    „In viitor Harvest" - o biserică la care omul abia vrea să ajungă. Deci
    acum nu e membru nicăieri, oricât de limpede e unde se duce; biserica se
    scrie pe fișă când mutarea s-a făcut.
  */
  if (/\b(in viitor|pe viitor|urmeaza|urmeaza sa|vom|o sa|intentionez)\b/.test(curat)) {
    return {
      nume: "-",
      nota: `A scris „${scris}" - deci încă nu e membru acolo; l-am trecut fără biserică. Când mutarea se face, scrie biserica pe fișa lui.`,
    };
  }

  /*
    „Harvest/Metanoia", „Frecventăm Harvest și Ekklesia" - cine scrie două
    biserici merge pe la amândouă, dar nu e membru în niciuna.
  */
  const stiute = BISERICI.filter((b) => b.potriviri.some((p) => curat.includes(p)));
  if (curat.includes("/") || stiute.length > 1) {
    return {
      nume: "-",
      nota: `A scris „${scris}" - două biserici, deci nu e membru în niciuna; l-am trecut fără biserică.`,
    };
  }

  const stiuta = stiute[0];
  if (stiuta) return { nume: stiuta.nume, nota: stiuta.nota };

  return {
    nume: scris,
    nota: `Biserică nouă: „${scris}". Verifică numele, apoi pune-i localitatea și denominațiunea în Administrare · Biserici.`,
  };
}

/**
 * Biserica pe care o trecem pe fișă e a părinților, nu a copilului.
 *
 * Copiii nu sunt botezați, deci nu sunt membri nicăieri; ce scriu ei spune
 * doar unde vin duminica. Ne interesează dacă familia e membră într-o
 * biserică: dacă măcar un părinte e, luăm biserica lui. Dacă părinții au
 * răspuns, dar niciunul nu e membru nicăieri, e „fără biserică" - chiar dacă
 * copilul a scris „Harvest". Doar dacă niciun părinte n-a scris nimic ne
 * întoarcem la răspunsul copilului.
 *
 * În al doilea bloc mai scrie și câte un unchi sau o bunică. Aceia rămân pe
 * fișă ca persoane de contact, dar biserica lor nu spune nimic despre familie,
 * deci n-o luăm în seamă cât timp a răspuns un părinte.
 */
const PARINTI = ["mama", "tata", "parinte", "tutore"];

export function bisericaFamiliei(
  brutCopil: string,
  aleParintilorBrute: { relatie: string; biserica: string }[],
): { nume: string; note: string[] } {
  const cuRaspuns = aleParintilorBrute.filter((p) => p.biserica.trim());
  const doarParinti = cuRaspuns.filter((p) =>
    PARINTI.some((r) => normalizeaza(p.relatie).includes(r)),
  );
  const scrise = (doarParinti.length > 0 ? doarParinti : cuRaspuns).map((p) => p.biserica);
  const copil = bisericaCurata(brutCopil);

  if (scrise.length === 0) {
    const note = copil.nota ? [copil.nota] : [];
    if (copil.nume) {
      note.push("Părinții n-au scris biserica - am luat-o pe a copilului. Verifică.");
    }
    return { nume: copil.nume, note };
  }

  const aleParintilor = scrise.map(bisericaCurata);
  const membri = aleParintilor.filter((b) => b.nume && b.nume !== "-");
  const aleasa = membri[0] ?? aleParintilor[0];
  const note = aleasa.nota ? [`Părinte: ${aleasa.nota}`] : [];

  const altele = [...new Set(membri.map((b) => b.nume))];
  if (altele.length > 1) {
    /*
      „Vrtical Graz" lângă „Vertical Graz" nu sunt două biserici, e una scrisă
      de două ori, din care o dată greșit. Spus așa, se repară; spus ca
      „biserici diferite", îl trimite să caute o despărțire care nu există.
    */
    const laFel = altele.length === 2 && aproapeLaFel(altele[0], altele[1]);
    note.push(
      laFel
        ? `Părinții au scris aceeași biserică în două feluri („${altele[0]}" și „${altele[1]}") - unul e scris greșit. Am luat-o pe prima.`
        : `Părinții sunt în biserici diferite (${altele.join(", ")}) - am luat-o pe prima.`,
    );
  }
  if (copil.nume && copil.nume !== aleasa.nume) {
    const deLa = aleasa.nume === "-" ? "fără biserică" : aleasa.nume;
    note.push(
      `Copilul a scris „${brutCopil.replace(/\s+/g, " ").trim()}", dar părinții - ${deLa}. Am trecut biserica părinților.`,
    );
  }
  return { nume: aleasa.nume, note };
}

/**
 * Băiat sau fată, după prenume.
 *
 * Formularul nu întreabă, iar aplicația filtrează după asta. Ghicim din listă,
 * nu după cum se termină numele - „Iosua" și „Luca" ne-ar strica regula. Ce nu
 * e în listă rămâne gol și ajunge în „De verificat": mai bine o căsuță goală
 * decât o presupunere trecută ca fapt.
 */
const BAIETI = `abel adrian albert alex alexandru alin amos andrei anton aurel beniamin bogdan
caleb calin catalin ciprian claudiu constantin cosmin costi cristi cristian damian dan daniel darian darius david
denis dorel dorin dragos eduard edward elias emanuel emil eric eusebiu ezra fabian filip flavius florin
gabriel george gheorghe horia iacob ianis ilie ioan ioas ion ionut iosif iosua isaac iulian iustin
jeremy jhonatan jonathan kevin liviu luca lucas marcel marcu marcus marian marius mark matei mateo matias
mihai mircea moise natan natanael nathanael nelu nicolae noe oliver ovidiu patrick paul pavel petru radu
rares raul rawad robert roman samuel samuil sebastian sem serafino seth silviu simon sorin stefan
teodor tiberiu timotei tudor valentin vasile victor vlad vladimir`;

const FETE = `abbigail abi abigail ada adela adina adriana agnes alesia alessia alexandra alina
alisa amalia ana anastasia anca andreea anelisse aneta antonia ariana aurora aylin beatrice bianca camelia
carla carmen casandra catalina cezara clara claudia corina cristina dalia damaris dana daniela
daria debora delia denisa diana doina dorina doris elena eliana eliane elina elisabeta elisabeth elissa eliza ella
emanuela emima emma erika estera eva evelina fabiola felicia flavia florina gabriela georgiana giulia gloria hadina
iasmina iemima ileana ilinca ioana iulia iuliana ivona joellin julia karina larisa laura lavinia lea
lidia ligia liliana lois loredana luiza magdalena maia mara maria mariana marta medeea melania mihaela
miriam monica nadia natalia nicoleta noemi oana olivia otilia patricia paula petra rahela raisa
rafaela raluca rania rebeca rebecca roberta ruth salma samira sara sarah sefora sidonia silvia simona
sofia sonia sophia sophie stefania tabita teodora tiana timea valentina vanessa veronica
victoria viorica violeta vivienne`;

const DUPA_PRENUME = new Map<string, "băiat" | "fată">([
  ...BAIETI.split(/\s+/).map((n) => [n, "băiat"] as const),
  ...FETE.split(/\s+/).map((n) => [n, "fată"] as const),
]);

export function sexDinPrenume(prenume: string): "băiat" | "fată" | null {
  for (const bucata of normalizeaza(prenume).split(/[\s-]+/)) {
    const gasit = DUPA_PRENUME.get(bucata);
    if (gasit) return gasit;
  }
  return null;
}

/**
 * Prenumele știut care seamănă cel mai mult cu unul pe care nu-l cunoaștem.
 *
 * „Crudu Loan" e „Ioan" scris cu L mic în loc de I mare - aceeași literă pe
 * ecran, altă literă în tabel. Nu reparăm numele nimănui singuri: îl punem
 * la „De verificat" și hotărăște omul.
 */
export function prenumeApropiat(prenume: string): string | null {
  for (const bucata of normalizeaza(prenume).split(/[\s-]+/)) {
    if (bucata.length < 4 || DUPA_PRENUME.has(bucata)) continue;
    for (const stiut of DUPA_PRENUME.keys()) {
      if (Math.abs(stiut.length - bucata.length) <= 1 && distanta(bucata, stiut) === 1) {
        return numeFrumos(stiut);
      }
    }
  }
  return null;
}

/**
 * Numele întreg, „Prenume Nume", din cele două căsuțe ale formularului.
 *
 * Uneori sunt completate invers - „Nume: Rafaela, Prenume: Todor". Le întoarcem
 * doar când e limpede: în căsuța de prenume nu e niciun prenume știut, iar în
 * cea de nume e. Altfel lăsăm cum a scris omul.
 *
 * Alteori tot numele e la „Nume", iar la „Prenume" vine doar alintul -
 * „Nume: Nan Diana Beatrice, Prenume: Bea". Alintul nu intră în nume, iar din
 * căsuța de nume prenumele știute merg în față și restul e numele de familie.
 *
 * Cel mai bun semn e însă numele de familie al părinților, scris mai jos în
 * același rând: „Călin" și „Ion" sunt și prenume, dar dacă așa se numește
 * mama, atunci în căsuța de nume e numele de familie, nu un prenume.
 */
export function numeleAdolescentului(
  numeFamilie: string,
  prenume: string,
  familiaParintilor: string[] = [],
): { nume: string; prenume: string; inversat: boolean; alint?: string } | null {
  if (!numeFamilie && !prenume) return null;

  const cuvinte = numeFamilie.trim().split(/\s+/);
  const alint = normalizeaza(prenume);
  const eAlint =
    alint.length > 0 &&
    !sexDinPrenume(prenume) &&
    cuvinte.some((c) => normalizeaza(c) !== alint && normalizeaza(c).startsWith(alint));
  if (eAlint) {
    const prenumele = cuvinte.filter((c) => sexDinPrenume(c));
    const familia = cuvinte.filter((c) => !sexDinPrenume(c));
    if (prenumele.length > 0 && familia.length > 0) {
      const primul = prenumele.join(" ");
      return {
        nume: `${numeFrumos(primul)} ${numeFrumos(familia.join(" "))}`,
        prenume: primul,
        inversat: false,
        alint: prenume.trim(),
      };
    }
  }

  const alParintilor = familiaParintilor.map(normalizeaza).filter(Boolean);
  const inversat = alParintilor.includes(normalizeaza(numeFamilie))
    ? false
    : alParintilor.includes(normalizeaza(prenume))
      ? true
      : !sexDinPrenume(prenume) && sexDinPrenume(numeFamilie) !== null;
  const [familia, primul] = inversat ? [prenume, numeFamilie] : [numeFamilie, prenume];
  return {
    // În aplicație numele se scriu „Prenume Nume", ca într-o agendă de telefon.
    nume: `${numeFrumos(primul)} ${numeFrumos(familia)}`.trim(),
    prenume: primul,
    inversat,
  };
}

/**
 * Numele întreg al unui părinte, „Prenume Nume".
 *
 * Și la părinți căsuțele se completează uneori invers („Todor Lidia"). Numele
 * de familie al copilului e arbitrul: „Ion" și „Matei" sunt și prenume, dar
 * când copilul se numește așa, în căsuța de nume e numele de familie - oricât
 * de mult ar semăna cu un prenume.
 */
export function numeleParintelui(
  brutNume: string,
  brutPrenume: string,
  numeleCopilului: string,
): string {
  const prenume = eNimic(brutPrenume) ? "" : numeFrumos(brutPrenume);
  // „Nume: Nan Adina, Prenume: Adina" - prenumele scris și la nume nu se dublează.
  const familie = eNimic(brutNume)
    ? ""
    : numeFrumos(brutNume)
        .split(" ")
        .filter((c) => !prenume || normalizeaza(c) !== normalizeaza(prenume))
        .join(" ") || numeFrumos(brutNume);

  const familiaCopilului = normalizeaza(numeleCopilului.split(" ").at(-1) ?? "");
  const inversat =
    normalizeaza(familie) === familiaCopilului
      ? false
      : normalizeaza(prenume) === familiaCopilului
        ? true
        : !sexDinPrenume(prenume) && sexDinPrenume(familie) !== null;
  return (inversat ? `${familie} ${prenume}` : `${prenume} ${familie}`)
    .replace(/\s+/g, " ")
    .trim();
}
