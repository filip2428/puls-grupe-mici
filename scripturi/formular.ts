/**
 * `npm run formular -- "C:\...\PULS 2026-2027 (Responses).xlsx"`
 *
 * Ia răspunsurile formularului de înscriere (așa cum le scoate Google Forms)
 * și scrie din ele fișierul de import al pulsiștilor.
 *
 * De ce un script și nu copiere de mână: formularul rămâne deschis, deci
 * răspunsurile se tot adună. Rulezi asta din nou pe exportul proaspăt, iar
 * importul sare peste cine e deja în aplicație.
 *
 * Ca să iasă doar cei veniți între timp, dă-i și exportul de data trecută:
 *
 *   `npm run formular -- "PULS (Responses) (1).xlsx" --fata-de "PULS (Responses).xlsx"`
 *
 * Așa verifici doar rândurile noi, nu toată lista de la capăt. Cine era deja
 * în exportul vechi e sărit după nume - la fel cum face și importul.
 *
 * Dă-i și exportul aplicației („puls-pulsisti-...", „puls-grupe-..."), ca să-i
 * sară și pe cei care sunt deja pe o fișă, chiar dacă numele e scris puțin
 * altfel („Darian Stirbu" în aplicație, „Darian Nathanael Stirbu" acum):
 *
 *   `npm run formular -- "nou.xlsx" --fata-de "vechi.xlsx" --din-aplicatie "puls-grupe-....xlsx"`
 *
 * Pentru ei scrie în raport ce a venit altfel în formular decât e pe fișă.
 *
 * Două lucruri nu se pot scoate din formular, așa că rămân rubrici goale:
 *  - GRUPA - formularul nu întreabă cine merge la care grupă. Nu e nevoie s-o
 *    completezi aici: importul primește și rânduri fără grupă, iar împărțirea
 *    se face în aplicație, la „Administrare · Nerepartizați", unde se văd
 *    clasele și vârstele deodată. Rândurile ies oricum sortate pe clasă și pe
 *    băieți/fete, dacă preferi s-o scrii totuși aici.
 *  - BOTEZUL - nici asta nu se întreabă.
 * Restul se scoate din răspunsuri și se curăță: nume scrise cu Caps Lock,
 * telefoane în șapte formate, aceeași biserică scrisă în trei feluri. Ce nu se
 * înțelege ajunge în coloana „De verificat", nu în baza de date.
 */
import { basename, dirname, resolve } from "node:path";

import ExcelJS from "exceljs";

import { COLOANE } from "../lib/import-coloane";
import { faraBiserica, spuneCaNuEMembru } from "../lib/util/biserica-text";
import { emailValid } from "../lib/util/email";

/* ------------------------------------------------------------------ *
 * Ajutoare
 * ------------------------------------------------------------------ */

/** Fără diacritice, fără spații în plus, litere mici. */
function normalizeaza(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function textDinCelula(valoare: ExcelJS.CellValue): string {
  if (valoare === null || valoare === undefined) return "";
  if (valoare instanceof Date) return valoare.toISOString().slice(0, 10);
  if (typeof valoare === "object") {
    if ("text" in valoare && typeof valoare.text === "string") return valoare.text;
    if ("richText" in valoare && Array.isArray(valoare.richText)) {
      return valoare.richText.map((r) => r.text).join("");
    }
    if ("result" in valoare) return String(valoare.result ?? "");
    return "";
  }
  return String(valoare);
}

/**
 * „BOLD" / „bătrâna " -> „Bold" / „Bătrâna"
 *
 * Unii completează formularul cu Caps Lock pornit. În listele din aplicație
 * numele acelea ar țipa, așa că le aducem la forma celorlalte.
 */
function numeFrumos(brut: string): string {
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
 * Orice a scris omul în căsuța de telefon -> 07xxxxxxxx.
 *
 * În primele 52 de răspunsuri au ieșit șapte formate: cu prefix de țară, cu
 * paranteze, cu cratime, cu spații, unul fără zeroul de la început. Le aducem
 * la aceeași formă, altfel căutarea după număr nu găsește nimic.
 */
/**
 * Ce scrie omul într-o căsuță obligatorie când n-are ce pune acolo: „Nu are",
 * „/", „-". E un răspuns limpede, nu o greșeală, deci rămâne gol fără să mai
 * apară la „De verificat".
 */
const NIMIC = ["-", "--", "/", ".", "x", "nu", "nu are", "nu am", "nu detine", "n/a", "na"];

function eNimic(brut: string): boolean {
  return NIMIC.includes(normalizeaza(brut));
}

function telefonCurat(brut: string): { numar: string | null; nota?: string } {
  const text = brut.replace(/\s+/g, " ").trim();
  if (!text || eNimic(text)) return { numar: null };

  let cifre = text.replace(/[^\d+]/g, "");
  if (cifre.startsWith("+40")) cifre = "0" + cifre.slice(3);
  else if (cifre.startsWith("0040")) cifre = "0" + cifre.slice(4);
  else if (cifre.startsWith("40") && cifre.length === 11) cifre = "0" + cifre.slice(2);
  else if (/^7\d{8}$/.test(cifre)) cifre = "0" + cifre;

  if (/^07\d{8}$/.test(cifre)) return { numar: cifre };
  return { numar: text, nota: `Telefonul „${text}" nu arată ca un număr de mobil.` };
}

/**
 * Ce a scris omul în căsuța de email -> o adresă sau nimic.
 *
 * În răspunsuri au apărut și „-", și o adresă cu o paranteză după ea („nu-l
 * prea folosește"), și una cu un spațiu înainte de „.com". Primele două se pot
 * salva; ce rămâne și tot nu seamănă a adresă se lasă gol - o adresă stricată e
 * mai rea decât una lipsă, că anunțul pleacă și nu-l primește nimeni.
 */
function emailCurat(brut: string): { adresa: string | null; nota?: string } {
  const text = brut.trim();
  if (!text || eNimic(text)) return { adresa: null };

  const curat = text
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
  if (emailValid(curat)) {
    const adresa = curat.slice(0, 120);
    const domeniu = domeniuSuspect(adresa);
    return domeniu
      ? { adresa, nota: `Emailul „${adresa}" pare scris greșit la final (${domeniu}). Verifică-l.` }
      : { adresa };
  }
  return { adresa: null, nota: `Emailul „${text}" nu seamănă a adresă - l-am lăsat gol.` };
}

/**
 * Adresele de la furnizorii mari au terminații știute. „yahoo.comt" sau
 * „gmail.con" trec de verificarea de formă, dar anunțul nu ajunge nicăieri.
 * Nu le reparăm singuri - nu știm sigur ce a vrut omul - doar le arătăm.
 */
const TERMINATII: Record<string, string[]> = {
  gmail: ["com"],
  yahoo: ["com", "ro", "fr", "de", "it", "co.uk", "es"],
  icloud: ["com"],
  hotmail: ["com", "ro", "fr", "de", "it", "co.uk", "es"],
  outlook: ["com", "ro", "fr", "de", "it", "es"],
};

function domeniuSuspect(adresa: string): string | null {
  const domeniu = adresa.split("@")[1] ?? "";
  const [furnizor, ...rest] = domeniu.split(".");
  const permise = TERMINATII[furnizor];
  if (!permise) return null;
  const terminatie = rest.join(".");
  return permise.includes(terminatie) ? null : `@${domeniu}`;
}

/**
 * Bisericile, scrise la fel de fiecare dată.
 *
 * „Metanoia" și „METANOIA ARAD" sunt o singură biserică; dacă intră așa cum
 * au fost scrise, în statistici ies două. Lista se completează când apare o
 * biserică nouă în formular: în stânga e ce scrie omul (fără diacritice, cu
 * litere mici), în dreapta numele pe care îl ținem noi.
 */
const BISERICI: { potriviri: string[]; nume: string; nota?: string }[] = [
  { potriviri: ["harvest", "harveat", "harevest", "hervest", "harvset"], nume: "Harvest Arad" },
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
 * Răspunsul la întrebarea cu pozele -> „da" / „nu".
 *
 * Google scrie acolo toată varianta bifată, nu un „da" curat: „NU, nu sunt de
 * acord. Echipa va evita includerea copilului în materialele regizate." De
 * aceea ne uităm doar cu ce începe răspunsul.
 *
 * Gol înseamnă „da": întrebarea e obligatorie în formular, iar la cei înscriși
 * înainte ca ea să existe acordul a fost semnat pe hârtie, la înscriere.
 */
function acordDinText(brut: string): { valoare: "da" | "nu"; nota?: string } {
  const curat = normalizeaza(brut);
  if (!curat || curat.startsWith("da")) return { valoare: "da" };
  if (curat.startsWith("nu")) return { valoare: "nu" };
  return {
    valoare: "da",
    nota: `La întrebarea cu pozele a răspuns „${brut.replace(/\s+/g, " ").trim()}" - nu mă prind dacă e da sau nu, deci l-am trecut cu acord. Verifică.`,
  };
}

/**
 * Două nume care seamănă prea mult ca să fie două nume adevărate.
 *
 * „Leucuta" și „Leucuția", „Ardeu" și „Ardej" - o literă în plus sau alta în
 * loc. Numele scurte le lăsăm în pace: la trei litere, o literă schimbată
 * poate fi chiar alt nume.
 */
function aproapeLaFel(unul: string, altul: string): boolean {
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

function bisericaCurata(brut: string): { nume: string; nota?: string } {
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

function bisericaFamiliei(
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

function sexDinPrenume(prenume: string): "băiat" | "fată" | null {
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
function prenumeApropiat(prenume: string): string | null {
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
function numeleAdolescentului(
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

const CLASE_ROMANE: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
};

/** „Clasa a VIII-a", „a 8-a", „8" -> 8 */
function clasaDinText(text: string): number | null {
  const curat = normalizeaza(text).replace(/clasa/g, "").replace(/-a\b/g, "").trim();
  if (!curat) return null;

  const cifre = curat.replace(/[^0-9]/g, "");
  if (cifre && Number(cifre) >= 1 && Number(cifre) <= 13) return Number(cifre);

  const roman = curat.replace(/^a\s+/, "").replace(/[^ivx]/g, "");
  return CLASE_ROMANE[roman] ?? null;
}

/** Data din celulă (dată adevărată sau scrisă de om) -> AAAA-LL-ZZ. */
function dataCurata(valoare: ExcelJS.CellValue): string | null {
  if (valoare instanceof Date) return valoare.toISOString().slice(0, 10);
  const text = textDinCelula(valoare).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);

  const potrivire = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!potrivire) return null;
  const [, zi, luna, an] = potrivire;
  return `${an}-${luna.padStart(2, "0")}-${zi.padStart(2, "0")}`;
}

/** „2013-06-12" -> o dată pe care Excel o înțelege, la miezul nopții UTC. */
function caData(zi: string): Date {
  const [an, luna, data] = zi.split("-").map(Number);
  return new Date(Date.UTC(an, luna - 1, data));
}

/* ------------------------------------------------------------------ *
 * Găsirea coloanelor în exportul din Google Forms
 * ------------------------------------------------------------------ */

/**
 * Întrebările din formular sunt propoziții întregi, nu titluri de coloană, și
 * se reformulează de la un an la altul. Așa că nu căutăm titluri exacte, ci
 * cuvintele care nu pot lipsi din întrebare.
 */
const INTREBARI = {
  nume: ["nume adolescent", "numele adolescent"],
  prenume: ["prenume adolescent", "prenumele adolescent"],
  dataNasterii: ["nasterii"],
  clasa: ["clasa"],
  telefon: ["telefon al adolescent", "telefonul adolescent"],
  email: ["email a adolescent", "email al adolescent", "emailul adolescent"],
  biserica: ["biserica din care face parte"],
  frecventa: ["frecventeaza"],
  /*
    Acordul pentru poze. În formularul vechi întrebarea era „Îmi asum că
    adolescentul va apărea în postările de grup", în V2 „Îmi dau acordul [...]
    în materialele regizate" - de-aia ne agățăm de „postăril" / „materialele",
    nu de toată propoziția.
  */
  acordImagine: ["postaril", "materialele regizate"],
} as const;

type CheieIntrebare = keyof typeof INTREBARI;

/** Un părinte, așa cum stă în formular: patru coloane una după alta. */
type BlocParinte = {
  nume: number;
  prenume: number;
  relatie: number;
  telefon: number;
  email: number;
  biserica: number;
};

function gasesteColoane(antet: ExcelJS.Row) {
  const titluri = new Map<number, string>();
  antet.eachCell({ includeEmpty: false }, (celula, coloana) => {
    titluri.set(coloana, normalizeaza(textDinCelula(celula.value)));
  });

  const gasite = new Map<CheieIntrebare, number>();
  for (const [cheie, bucati] of Object.entries(INTREBARI) as [
    CheieIntrebare,
    readonly string[],
  ][]) {
    for (const [coloana, titlu] of titluri) {
      if (gasite.has(cheie)) break;
      if (bucati.some((b) => titlu.includes(b))) gasite.set(cheie, coloana);
    }
  }

  /*
    Părinții sunt altă poveste: cele două blocuri au aceleași titluri („Nume",
    „Prenume", „Număr de telefon"), deosebite doar de un spațiu sau de un „2"
    pus de Google. Ne agățăm de întrebarea care apare o dată în fiecare bloc -
    „Cine ești pentru adolescent?" - și luăm coloanele de lângă ea.
  */
  const parinti: BlocParinte[] = [];
  for (const [coloana, titlu] of titluri) {
    if (!titlu.startsWith("cine esti pentru adolescent")) continue;
    const bloc = {
      nume: coloana - 2,
      prenume: coloana - 1,
      relatie: coloana,
      telefon: coloana + 1,
      email: coloana + 2,
      biserica: coloana + 3,
    };
    const arataBine =
      (titluri.get(bloc.nume) ?? "").includes("nume") &&
      (titluri.get(bloc.prenume) ?? "").includes("prenume") &&
      (titluri.get(bloc.telefon) ?? "").includes("telefon") &&
      (titluri.get(bloc.email) ?? "").includes("email") &&
      (titluri.get(bloc.biserica) ?? "").includes("biserica");
    if (!arataBine) {
      console.warn(
        `  Atenție: coloanele părintelui din jurul coloanei ${coloana} nu arată cum mă așteptam. Verifică-le în fișierul scos.`,
      );
    }
    parinti.push(bloc);
  }

  return { gasite, parinti };
}

/* ------------------------------------------------------------------ *
 * Conversia
 * ------------------------------------------------------------------ */

type RandIesire = {
  /** Rândul din formular, ca să știi unde să te uiți dacă e ceva de lămurit. */
  randFormular: number;
  nume: string;
  clasa: number | null;
  sex: "băiat" | "fată" | null;
  dataNasterii: string | null;
  biserica: string;
  telefon: string | null;
  email: string | null;
  parinte1Nume: string | null;
  parinte1Telefon: string | null;
  parinte1Email: string | null;
  parinte2Nume: string | null;
  parinte2Telefon: string | null;
  parinte2Email: string | null;
  frecventa: string;
  /** „da" / „nu" - acordul părinților pentru poze, așa cum îl cere importul. */
  acordImagine: "da" | "nu";
  note: string[];
};

/**
 * 1 septembrie al anului școlar în curs.
 *
 * Vârstele se socotesc de la ziua aceea, nu de la ziua de azi: altfel un
 * formular deschis în februarie ar spune că toți copiii sunt cu un an mai mari
 * decât clasa în care sunt.
 */
function inceputulAnuluiScolar(azi: Date): Date {
  const an = azi.getMonth() >= 7 ? azi.getFullYear() : azi.getFullYear() - 1;
  return new Date(Date.UTC(an, 8, 1));
}

async function main() {
  const cale = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!cale) {
    console.error(
      'Lipsește fișierul. Exemplu: npm run formular -- "C:\\Downloads\\PULS (Responses).xlsx"',
    );
    process.exit(1);
  }

  const intrare = resolve(cale);
  const registru = new ExcelJS.Workbook();
  await registru.xlsx.readFile(intrare);
  const foaie = registru.worksheets[0];
  if (!foaie || foaie.rowCount < 2) {
    console.error("Fișierul e gol sau n-are decât rândul cu întrebările.");
    process.exit(1);
  }

  const { gasite, parinti } = gasesteColoane(foaie.getRow(1));
  for (const cheie of ["nume", "prenume"] as const) {
    if (!gasite.has(cheie)) {
      console.error(
        `Nu găsesc în formular coloana cu ${cheie}le adolescentului. S-au schimbat întrebările?`,
      );
      process.exit(1);
    }
  }

  // Cei din exportul trecut, dacă s-a cerut doar ce e nou. Numărăm, nu doar
  // ținem minte: cine a completat de două ori acum și o dată atunci are un
  // rând în plus care merită văzut.
  const indiceFataDe = process.argv.indexOf("--fata-de");
  const dinExportulVechi =
    indiceFataDe === -1
      ? null
      : await numeleDinExport(resolve(process.argv[indiceFataDe + 1] ?? ""));
  const saritiDinVechi = new Map<string, number>();
  const completatDinNou: string[] = [];

  // Exportul aplicației, ca să nu scriem a doua oară pe cineva care e deja acolo.
  const indiceAplicatie = process.argv.indexOf("--din-aplicatie");
  const dinAplicatie =
    indiceAplicatie === -1
      ? null
      : await pulsistiiDinAplicatie(resolve(process.argv[indiceAplicatie + 1] ?? ""));
  const dejaInAplicatie: string[] = [];

  const text = (rand: ExcelJS.Row, cheie: CheieIntrebare): string => {
    const coloana = gasite.get(cheie);
    return coloana ? textDinCelula(rand.getCell(coloana).value).trim() : "";
  };

  const inceputAnul = inceputulAnuluiScolar(new Date());
  const randuri: RandIesire[] = [];
  const vazute = new Map<string, number>();

  for (let nrRand = 2; nrRand <= foaie.rowCount; nrRand++) {
    const rand = foaie.getRow(nrRand);
    const scris = numeleAdolescentului(
      text(rand, "nume"),
      text(rand, "prenume"),
      parinti.map((bloc) => textDinCelula(rand.getCell(bloc.nume).value)),
    );
    if (!scris) continue;
    const { nume, prenume } = scris;

    const note: string[] = [];
    if (scris.inversat) {
      note.push(
        `Numele și prenumele erau scrise invers în formular - le-am întors („${nume}"). Verifică.`,
      );
    }
    if (scris.alint) {
      note.push(
        `La prenume scria doar „${scris.alint}", iar tot numele era la „Nume" - l-am luat de acolo („${nume}"). Verifică.`,
      );
    }

    if (dinExportulVechi) {
      const cheie = normalizeaza(nume);
      const atunci = dinExportulVechi.get(cheie) ?? 0;
      if (atunci > 0) {
        const deja = saritiDinVechi.get(cheie) ?? 0;
        saritiDinVechi.set(cheie, deja + 1);
        if (deja >= atunci) completatDinNou.push(`${nume} (rândul ${nrRand})`);
        continue;
      }
    }

    const primaData = vazute.get(normalizeaza(nume));
    if (primaData) {
      note.push(`Apare de două ori în formular (și pe rândul ${primaData}). Șterge un rând.`);
    } else {
      vazute.set(normalizeaza(nume), nrRand);
    }

    const clasa = clasaDinText(text(rand, "clasa"));
    if (!clasa) note.push("Nu se înțelege clasa.");

    const coloanaData = gasite.get("dataNasterii");
    const brutData = text(rand, "dataNasterii");
    const dataNasterii = coloanaData ? dataCurata(rand.getCell(coloanaData).value) : null;
    if (brutData && !dataNasterii) {
      note.push(`Data nașterii „${brutData}" nu se înțelege.`);
    } else if (dataNasterii && clasa) {
      /*
        Cea mai frecventă greșeală din formular e anul nașterii: cine completează
        de pe telefon nimerește alt an în calendarul care se deschide. Se prinde
        punând vârsta lângă clasă - un elev de clasa a VIII-a are 14 ani, nu 5.
      */
      const ani =
        (inceputAnul.getTime() - caData(dataNasterii).getTime()) /
        (365.2425 * 24 * 3600 * 1000);
      const asteptat = clasa + 6;
      if (ani < 0) {
        note.push(`Data nașterii e în viitor: ${dataNasterii}.`);
      } else if (Math.abs(ani - asteptat) > 1.5) {
        note.push(
          `Data nașterii pare greșită: ar avea ${Math.round(ani)} ani în clasa a ${clasa}-a, unde ceilalți au ${asteptat}.`,
        );
      }
    }

    const sex = sexDinPrenume(prenume);
    if (!sex) {
      const seamana = prenumeApropiat(prenume);
      note.push(
        seamana
          ? `Nu-mi dau seama dacă e băiat sau fată - „${prenume.trim()}" nu e un prenume știut, dar seamănă cu „${seamana}". Verifică-l și completează coloana Sex.`
          : "Nu-mi dau seama dacă e băiat sau fată - completează coloana Sex.",
      );
    }

    const biserica = bisericaFamiliei(
      text(rand, "biserica"),
      parinti.map((bloc) => ({
        relatie: textDinCelula(rand.getCell(bloc.relatie).value),
        biserica: textDinCelula(rand.getCell(bloc.biserica).value),
      })),
    );
    note.push(...biserica.note);

    const telefon = telefonCurat(text(rand, "telefon"));
    if (telefon.nota) note.push(telefon.nota);

    const email = emailCurat(text(rand, "email"));
    if (email.nota) note.push(email.nota);

    const acord = acordDinText(text(rand, "acordImagine"));
    if (acord.nota) note.push(acord.nota);
    if (acord.valoare === "nu") {
      note.push("Părinții NU dau acordul pentru poze și filmări - nu intră în materiale.");
    }

    /*
      Un părinte intră doar dacă are nume. Al doilea bloc din formular e des
      lăsat pe jumătate - un prenume și nimic altceva - iar un „părinte" fără
      nume întreg și fără telefon n-ajută la nimic pe fișă.
    */
    const contacte: {
      nume: string;
      numeGol: string;
      telefon: string | null;
      email: string | null;
    }[] = [];
    for (const bloc of parinti) {
      const brutNumeP = textDinCelula(rand.getCell(bloc.nume).value);
      const brutPrenumeP = textDinCelula(rand.getCell(bloc.prenume).value);
      const prenumeP = eNimic(brutPrenumeP) ? "" : numeFrumos(brutPrenumeP);
      // „Nume: Nan Adina, Prenume: Adina" - prenumele scris și la nume nu se dublează.
      const numeP = eNimic(brutNumeP)
        ? ""
        : numeFrumos(brutNumeP)
            .split(" ")
            .filter((c) => !prenumeP || normalizeaza(c) !== normalizeaza(prenumeP))
            .join(" ") || numeFrumos(brutNumeP);
      const relatie = textDinCelula(rand.getCell(bloc.relatie).value).trim();
      const telefonP = telefonCurat(textDinCelula(rand.getCell(bloc.telefon).value));
      if (telefonP.nota) note.push(`Părinte: ${telefonP.nota}`);
      const emailP = emailCurat(textDinCelula(rand.getCell(bloc.email).value));
      if (emailP.nota) note.push(`Părinte: ${emailP.nota}`);

      /*
        Și la părinți căsuțele se completează uneori invers („Todor Lidia").
        Numele de familie al copilului e arbitrul: „Ion" și „Matei" sunt și
        prenume, dar când copilul se numește așa, în căsuța de nume e numele
        de familie - oricât de mult ar semăna cu un prenume.
      */
      const familiaCopilului = normalizeaza(nume.split(" ").at(-1) ?? "");
      const parinteInversat =
        normalizeaza(numeP) === familiaCopilului
          ? false
          : normalizeaza(prenumeP) === familiaCopilului
            ? true
            : !sexDinPrenume(prenumeP) && sexDinPrenume(numeP) !== null;
      const numeIntreg = (parinteInversat ? `${numeP} ${prenumeP}` : `${prenumeP} ${numeP}`)
        .replace(/\s+/g, " ")
        .trim();
      if (!numeIntreg) continue;

      /*
        Al doilea bloc e des lăsat pe jumătate: numai un prenume, care e chiar
        prenumele mamei scris a doua oară. De-aia nu comparăm numele întregi, ci
        ne uităm dacă unul e bucată din celălalt.
      */
      const laFel = contacte.some(
        (c) =>
          normalizeaza(c.numeGol).includes(normalizeaza(numeIntreg)) ||
          normalizeaza(numeIntreg).includes(normalizeaza(c.numeGol)),
      );
      if (laFel && !telefonP.numar) {
        note.push(
          `Al doilea părinte are același nume ca primul („${numeIntreg}") și n-are telefon - în formular a rămas pe jumătate completat.`,
        );
        continue;
      }
      if (laFel) {
        note.push(`Cei doi părinți au același nume („${numeIntreg}"). Verifică-l pe al doilea.`);
      }
      if (!telefonP.numar && !emailP.adresa) {
        note.push(`${numeIntreg} n-are nici telefon, nici email în formular.`);
      }

      /*
        „Hriscu Sem" la mamă, pe fișa lui Sem Hriscu: la rubrica părintelui a
        fost scris din nou numele copilului. Telefonul rămâne - e al familiei,
        și e bun - dar numele trebuie cerut.
      */
      if (normalizeaza(numeIntreg) === normalizeaza(nume)) {
        note.push(
          `La părinte e scris numele copilului („${numeIntreg}") - cere numele părintelui.`,
        );
      }

      contacte.push({
        // „Mama, Patricia Bătrâna" - așa cum ai salva contactul în telefon.
        nume: relatie ? `${numeFrumos(relatie)}, ${numeIntreg}` : numeIntreg,
        numeGol: numeIntreg,
        telefon: telefonP.numar,
        email: emailP.adresa,
      });
    }

    if (contacte.length === 0) {
      note.push("N-are niciun părinte scris în formular - cere un contact al familiei.");
    }

    if (telefon.numar && contacte.some((c) => c.telefon === telefon.numar)) {
      note.push(
        "Telefonul pulsistului e același cu al unui părinte - probabil n-are telefon al lui.",
      );
    }

    /*
      O familie cu un singur email îl scrie în toate cele trei căsuțe. Adresa e
      bună, dar anunțul care pleacă „la pulsist" ajunge tot la părinți, deci e
      bine de știut înainte, nu după.
    */
    const adrese = [email.adresa, ...contacte.map((c) => c.email)].filter(
      (a): a is string => a !== null,
    );
    if (adrese.length > 1 && new Set(adrese).size === 1) {
      note.push(
        `Toată familia are același email (${adrese[0]}) - nu are fiecare adresa lui. Verifică.`,
      );
    } else if (email.adresa && contacte.some((c) => c.email === email.adresa)) {
      note.push("Emailul pulsistului e același cu al unui părinte - probabil n-are email al lui.");
    }

    /*
      „Leucuta" la copil și la tată, „Leucuția" la mamă - una din ele e scrisă
      greșit. Nu ne atingem de numele de familie care chiar diferă (mama cu alt
      nume e ceva obișnuit), doar de cele care seamănă prea mult ca să fie două
      nume adevărate.
    */
    const feluri = new Map<string, { nume: string; ai: string[] }>();
    for (const { cui, deFamilie } of [
      { cui: "pulsistul", deFamilie: nume.split(" ").at(-1) ?? "" },
      ...contacte.map((c) => ({ cui: c.numeGol, deFamilie: c.numeGol.split(" ").at(-1) ?? "" })),
    ]) {
      if (!deFamilie) continue;
      const fel = feluri.get(normalizeaza(deFamilie)) ?? { nume: deFamilie, ai: [] };
      fel.ai.push(cui);
      feluri.set(normalizeaza(deFamilie), fel);
    }
    const scrieri = [...feluri.values()];
    for (let i = 0; i < scrieri.length; i++) {
      for (let j = i + 1; j < scrieri.length; j++) {
        const a = scrieri[i];
        const b = scrieri[j];
        if (!aproapeLaFel(a.nume, b.nume)) continue;
        note.push(
          `Numele de familie e scris în două feluri: „${a.nume}" (${a.ai.join(", ")}) și „${b.nume}" (${b.ai.join(", ")}). Alege o formă.`,
        );
      }
    }

    /*
      Cine e deja în aplicație nu intră în fișierul de import: importul l-ar
      scrie din nou, dacă numele diferă fie și cu un prenume. Ce a scris acum
      în formular și nu se potrivește cu fișa lui iese în raport.
    */
    if (dinAplicatie) {
      const potrivit = potrivireaDinAplicatie(nume, dinAplicatie);
      if (potrivit) {
        const { om, exact } = potrivit;
        const unde = om.grupa ? ` (${om.grupa})` : "";
        const spus: string[] = [];
        if (!exact) {
          spus.push(`în aplicație e scris „${om.nume}" - dacă e el, completează-l pe fișă`);
        }
        const alLui = om.biserica.replace(/^altă biserică:\s*/, "").trim();
        const acum = biserica.nume === "-" ? "fără biserică" : biserica.nume;
        const peFisa = alLui ? alLui : "fără biserică";
        if (biserica.nume && normalizeaza(alLui) !== normalizeaza(biserica.nume === "-" ? "" : biserica.nume)) {
          spus.push(`biserica: pe fișă „${peFisa}", în formular „${acum}"`);
        }
        dejaInAplicatie.push(
          `${nume}${unde}${spus.length > 0 ? ` - ${spus.join("; ")}` : ""}`,
        );
        continue;
      }
    }

    randuri.push({
      randFormular: nrRand,
      nume,
      clasa,
      sex,
      dataNasterii,
      biserica: biserica.nume,
      telefon: telefon.numar,
      email: email.adresa,
      parinte1Nume: contacte[0]?.nume ?? null,
      parinte1Telefon: contacte[0]?.telefon ?? null,
      parinte1Email: contacte[0]?.email ?? null,
      parinte2Nume: contacte[1]?.nume ?? null,
      parinte2Telefon: contacte[1]?.telefon ?? null,
      parinte2Email: contacte[1]?.email ?? null,
      frecventa: text(rand, "frecventa"),
      acordImagine: acord.valoare,
      note,
    });
  }

  /*
    Frații se înscriu de obicei de același părinte, pe rânduri diferite. Dacă
    același număr apare cu două nume de părinte („Cristina Ardeu" și „Cristina
    Ardej"), unul e greșit - și pe fișă ar rămâne așa.
  */
  const numeLaTelefon = new Map<string, Set<string>>();
  for (const r of randuri) {
    for (const [n, tel] of [
      [r.parinte1Nume, r.parinte1Telefon],
      [r.parinte2Nume, r.parinte2Telefon],
    ] as const) {
      if (!n || !tel) continue;
      const fara = normalizeaza(n.replace(/^[^,]*,\s*/, ""));
      numeLaTelefon.set(tel, (numeLaTelefon.get(tel) ?? new Set()).add(fara));
    }
  }
  for (const r of randuri) {
    for (const [n, tel] of [
      [r.parinte1Nume, r.parinte1Telefon],
      [r.parinte2Nume, r.parinte2Telefon],
    ] as const) {
      if (!n || !tel || (numeLaTelefon.get(tel)?.size ?? 0) < 2) continue;
      const toate = [...numeLaTelefon.get(tel)!].join(" / ");
      r.note.push(`Părintele cu ${tel} e scris diferit la frați (${toate}). Alege o formă.`);
    }
  }

  if (randuri.length === 0) {
    console.error(
      dinExportulVechi
        ? "Nu e niciun răspuns nou față de exportul vechi."
        : "N-am găsit niciun răspuns completat în fișier.",
    );
    process.exit(1);
  }

  /*
    Ordinea în care se completează grupa: pe clase, iar în clasă băieții
    separat de fete. Așa se poate selecta un bloc întreg și trage în jos.
  */
  randuri.sort(
    (a, b) =>
      (a.clasa ?? 99) - (b.clasa ?? 99) ||
      (a.sex ?? "z").localeCompare(b.sex ?? "z", "ro") ||
      a.nume.localeCompare(b.nume, "ro"),
  );

  const iesire = new ExcelJS.Workbook();
  iesire.creator = "Puls · grupe mici";
  iesire.created = new Date();
  scriePulsisti(iesire, randuri);
  scrieCeMaiTrebuie(iesire, randuri);

  const indiceIese = process.argv.indexOf("--iese");
  const numeIesire =
    indiceIese === -1
      ? resolve(
          dirname(intrare),
          dinExportulVechi
            ? "pulsisti-noi-pentru-import.xlsx"
            : "pulsisti-pentru-import.xlsx",
        )
      : resolve(process.argv[indiceIese + 1]);
  await iesire.xlsx.writeFile(numeIesire);

  raporteaza(basename(intrare), numeIesire, randuri);

  if (dejaInAplicatie.length > 0) {
    console.log(`  Sunt deja în aplicație, deci nu-i mai import (${dejaInAplicatie.length}):`);
    for (const cine of dejaInAplicatie) console.log(`    ${cine}`);
    console.log("");
  }

  if (dinExportulVechi) {
    const sariti = [...saritiDinVechi.values()].reduce((a, b) => a + b, 0);
    console.log(`  Săriți, fiindcă erau și în exportul vechi: ${sariti}.`);
    if (completatDinNou.length > 0) {
      console.log("  Au mai completat o dată formularul (poate au schimbat ceva):");
      for (const cine of completatDinNou) console.log(`    ${cine}`);
    }
    console.log("");
  }
}

/**
 * Câte rânduri are fiecare nume într-un export mai vechi al formularului.
 * Numele se compun la fel ca mai sus, ca „IOAS Ardeu" să fie găsit și când
 * între timp s-a scris frumos.
 */
async function numeleDinExport(cale: string): Promise<Map<string, number>> {
  const registru = new ExcelJS.Workbook();
  try {
    await registru.xlsx.readFile(cale);
  } catch {
    console.error(`Nu pot deschide exportul vechi: ${cale}`);
    process.exit(1);
  }
  const foaie = registru.worksheets[0];
  const { gasite } = gasesteColoane(foaie.getRow(1));
  const colNume = gasite.get("nume");
  const colPrenume = gasite.get("prenume");
  if (!colNume || !colPrenume) {
    console.error("Exportul vechi n-are coloanele cu numele adolescentului.");
    process.exit(1);
  }

  const numar = new Map<string, number>();
  for (let nrRand = 2; nrRand <= foaie.rowCount; nrRand++) {
    const rand = foaie.getRow(nrRand);
    const scris = numeleAdolescentului(
      textDinCelula(rand.getCell(colNume).value).trim(),
      textDinCelula(rand.getCell(colPrenume).value).trim(),
    );
    if (!scris) continue;
    const cheie = normalizeaza(scris.nume);
    numar.set(cheie, (numar.get(cheie) ?? 0) + 1);
  }
  return numar;
}

/** Un pulsist așa cum îl scoate aplicația în Excel. */
type DinAplicatie = { nume: string; grupa: string; biserica: string };

/**
 * Pulsiștii care sunt deja în aplicație, din exportul ei („puls-pulsisti-...",
 * „puls-grupe-...").
 *
 * Importul sare peste cine e deja acolo, dar potrivește numele literă cu
 * literă: „Darian Nathanael Stirbu" din formular și „Darian Stirbu" din
 * aplicație sunt pentru el doi oameni, și s-ar scrie de două ori. De-aia ne
 * uităm noi înainte, cu ochii mai buni (vezi `potrivireaDinAplicatie`).
 */
async function pulsistiiDinAplicatie(cale: string): Promise<DinAplicatie[]> {
  const registru = new ExcelJS.Workbook();
  try {
    await registru.xlsx.readFile(cale);
  } catch {
    console.error(`Nu pot deschide exportul aplicației: ${cale}`);
    process.exit(1);
  }

  const foaie =
    registru.getWorksheet("Pulsiști") ??
    registru.worksheets.find((f) =>
      f
        .getRow(1)
        .values.toString()
        .toLowerCase()
        .includes("nume"),
    );
  if (!foaie) {
    console.error("Exportul aplicației n-are o foaie cu pulsiști.");
    process.exit(1);
  }

  const coloane = new Map<string, number>();
  foaie.getRow(1).eachCell({ includeEmpty: false }, (celula, nr) => {
    coloane.set(normalizeaza(textDinCelula(celula.value)), nr);
  });
  const colNume = coloane.get("nume");
  if (!colNume) {
    console.error(`În exportul aplicației nu găsesc coloana „Nume".`);
    process.exit(1);
  }

  const lista: DinAplicatie[] = [];
  for (let nrRand = 2; nrRand <= foaie.rowCount; nrRand++) {
    const rand = foaie.getRow(nrRand);
    const ia = (titlu: string) => {
      const nr = coloane.get(titlu);
      return nr ? textDinCelula(rand.getCell(nr).value).trim() : "";
    };
    const nume = textDinCelula(rand.getCell(colNume).value).trim();
    if (!nume) continue;
    lista.push({ nume, grupa: ia("grupa"), biserica: ia("biserica") });
  }
  return lista;
}

/**
 * Pulsistul din aplicație care pare a fi cel din formular.
 *
 * Potrivirea „apropiată" cere același nume de familie și prenume care se
 * cuprind unul în altul - „Darian" și „Darian Nathanael". Atât: două fete cu
 * același nume de familie și prenume diferite rămân două fete.
 */
function potrivireaDinAplicatie(
  nume: string,
  lista: DinAplicatie[],
): { om: DinAplicatie; exact: boolean } | null {
  const curat = normalizeaza(nume);
  const exact = lista.find((o) => normalizeaza(o.nume) === curat);
  if (exact) return { om: exact, exact: true };

  const bucati = curat.split(" ");
  const familia = bucati.at(-1);
  const prenumele = new Set(bucati.slice(0, -1));
  if (!familia || prenumele.size === 0) return null;

  const apropiat = lista.find((o) => {
    const alele = normalizeaza(o.nume).split(" ");
    const familiaLui = alele.at(-1);
    const prenumeleLui = new Set(alele.slice(0, -1));
    if (familiaLui !== familia || prenumeleLui.size === 0) return false;
    const cuprinse = (mici: Set<string>, mari: Set<string>) =>
      [...mici].every((p) => mari.has(p));
    return cuprinse(prenumele, prenumeleLui) || cuprinse(prenumeleLui, prenumele);
  });
  return apropiat ? { om: apropiat, exact: false } : null;
}

const ANTET_APLICATIE = "FFEEF1F7";
const ANTET_AJUTOR = "FFFBF0D9";
const DE_COMPLETAT = "FFFBEAE7";
const CHIHLIMBAR = "FF8A5B00";

function scriePulsisti(registru: ExcelJS.Workbook, randuri: RandIesire[]) {
  const foaie = registru.addWorksheet("Pulsiști");

  // Coloanele aplicației, în ordinea din model, plus două de care ea n-are nevoie.
  foaie.columns = [
    ...COLOANE.map((c) => ({
      header: c.titlu,
      key: c.cheie,
      width: Math.max(14, c.titlu.length + 4),
    })),
    { header: "Frecventează PULS", key: "frecventa", width: 18 },
    { header: "De verificat", key: "note", width: 70 },
  ];

  const antet = foaie.getRow(1);
  antet.font = { bold: true };
  for (let i = 1; i <= COLOANE.length + 2; i++) {
    // Ultimele două coloane sunt galbene, ca să se vadă că nu intră în aplicație.
    const culoare = i <= COLOANE.length ? ANTET_APLICATIE : ANTET_AJUTOR;
    antet.getCell(i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: culoare } };
  }
  foaie.views = [{ state: "frozen", ySplit: 1 }];
  foaie.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: COLOANE.length + 2 },
  };

  for (const r of randuri) {
    const adaugat = foaie.addRow({
      nume: r.nume,
      grupa: "",
      statut: "membru",
      sex: r.sex ?? "",
      clasa: r.clasa ?? "",
      dataNasterii: r.dataNasterii ? caData(r.dataNasterii) : "",
      biserica: r.biserica,
      botez: "",
      botezatLa: "",
      acordImagine: r.acordImagine,
      telefon: r.telefon ?? "",
      email: r.email ?? "",
      parinte1Nume: r.parinte1Nume ?? "",
      parinte1Telefon: r.parinte1Telefon ?? "",
      parinte1Email: r.parinte1Email ?? "",
      parinte2Nume: r.parinte2Nume ?? "",
      parinte2Telefon: r.parinte2Telefon ?? "",
      parinte2Email: r.parinte2Email ?? "",
      frecventa: r.frecventa,
      note: r.note.join(" "),
    });

    adaugat.getCell("dataNasterii").numFmt = "dd.mm.yyyy";
    adaugat.getCell("note").alignment = { wrapText: true, vertical: "top" };
    if (r.note.length > 0) adaugat.getCell("note").font = { color: { argb: CHIHLIMBAR } };
    /*
      Grupa se poate lăsa goală - importul o primește așa - dar rămâne colorată:
      e singura coloană pe care formularul n-are de unde s-o știe, deci merită
      să se vadă că e o alegere, nu o scăpare.
    */
    adaugat.getCell("grupa").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: DE_COMPLETAT },
    };
  }
}

function scrieCeMaiTrebuie(registru: ExcelJS.Workbook, randuri: RandIesire[]) {
  const foaie = registru.addWorksheet("Ce mai trebuie");
  foaie.columns = [
    { header: "Pas", key: "pas", width: 6 },
    { header: "Ce faci", key: "ce", width: 100 },
  ];
  foaie.getRow(1).font = { bold: true };
  foaie.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: ANTET_APLICATIE },
  };

  const deVerificat = randuri.filter((r) => r.note.length > 0).length;
  const pasi = [
    `Coloana „Grupa" (cea roșiatică) se poate lăsa goală. Cine intră fără grupă așteaptă la Administrare · Nerepartizați, unde îi dai grupa pe blocuri - de obicei e mai ușor decât s-o scrii aici, rând cu rând.`,
    `Dacă vrei totuși s-o completezi aici: fă-ți întâi grupele în Administrare · Grupe și scrie numele exact. Rândurile sunt sortate pe clase și pe băieți/fete, deci se poate completa pe blocuri.`,
    deVerificat > 0
      ? `Uită-te la coloana „De verificat": ${deVerificat} rânduri au ceva de lămurit - mai ales ani de naștere care nu se potrivesc cu clasa.`
      : `Coloana „De verificat" e goală - n-am găsit nimic ciudat.`,
    `Cine a răspuns „Nu" la „frecventează PULS" e nou. Dacă vrei să intre ca musafir până e primit în grupă, schimbă-i „Statut" în musafir.`,
    `„Botez" și „Data botezului" nu se întreabă în formular. Le lași goale și le completezi pe fișe, sau le scrii aici dacă le știi.`,
    `Nici „Părinți divorțați" nu se întreabă în formular. Gol înseamnă „nu știm încă"; scrii da / nu doar unde știi sigur, aici sau pe fișă.`,
    `Cine a scris în dreptul bisericii doar o denominațiune („Ortodoxă", „Catolică") e trecut fără biserică, iar rândul lui e însemnat la „De verificat". Dacă vreunul chiar ține de o parohie și e implicat acolo, scrie-o pe fișa lui după import.`,
    "Încarcă fișierul la Administrare · Import. Îți arată întâi ce urmează să intre; abia după ce confirmi se scrie ceva în baza de date.",
    "După import, treci prin Administrare · Biserici și pune localitatea și denominațiunea la bisericile nou apărute.",
    "Ultimele două coloane (cele galbene) sunt doar pentru tine - aplicația le ignoră.",
  ];

  for (const [i, ce] of pasi.entries()) {
    const rand = foaie.addRow({ pas: i + 1, ce });
    rand.getCell("ce").alignment = { wrapText: true, vertical: "top" };
  }
}

function raporteaza(numeIntrare: string, numeIesire: string, randuri: RandIesire[]) {
  const peClase = new Map<string, number>();
  for (const r of randuri) {
    const cheie = `clasa a ${r.clasa ?? "?"}-a, ${r.sex === "băiat" ? "băieți" : r.sex === "fată" ? "fete" : "sex nescris"}`;
    peClase.set(cheie, (peClase.get(cheie) ?? 0) + 1);
  }

  console.log("");
  console.log(
    `  ${numeIntrare}: ${randuri.length} ${randuri.length === 1 ? "pulsist" : "pulsiști"}`,
  );
  console.log(`  Scris în: ${numeIesire}`);
  console.log("");
  for (const [cheie, cati] of [...peClase].sort()) {
    console.log(`    ${cheie}: ${cati}`);
  }

  const deVerificat = randuri.filter((r) => r.note.length > 0);
  if (deVerificat.length > 0) {
    console.log("");
    console.log(`  De verificat (${deVerificat.length}):`);
    for (const r of deVerificat) {
      console.log(`    ${r.nume} - rândul ${r.randFormular} din formular`);
      for (const nota of r.note) console.log(`      · ${nota}`);
    }
  }

  console.log("");
  console.log("  Mai departe: încarcă fișierul la Administrare · Import. Grupa se poate");
  console.log(`  lăsa goală - o dai după aceea, la „Nerepartizați". Restul e scris în`);
  console.log(`  foaia „Ce mai trebuie".`);
  console.log("");
}

void main();
