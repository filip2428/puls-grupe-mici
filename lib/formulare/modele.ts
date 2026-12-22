import { intrebareNoua, type Intrebare } from "@/lib/formulare/tipuri";
import { dataNumerica } from "@/lib/util/date";

/**
 * Formularele gata făcute, de la care pornești.
 *
 * Primele două și „Cum e la Puls" sunt formularele pe care lucrarea le avea în
 * Google Forms, puse pe ce știe aplicația: numele se aleg de pe listă în loc să
 * se scrie, iar o familie își trece toți oamenii pe o singură pagină.
 *
 * Nu sunt decât un început: odată creat, formularul e al tău și se schimbă
 * oricum. Pentru al doilea Game Night copiezi de obicei formularul primului.
 */

export type Model =
  | "game_night"
  | "seara_parinti"
  | "eveniment"
  | "evaluare"
  | "feedback"
  | "gol";

export type FormularDeInceput = {
  titlu: string;
  descriere: string;
  mesajFinal: string;
  mesajInchis: string;
  unSingurRaspuns: boolean;
  intrebari: Intrebare[];
};

/** Întâlnirea din calendar pentru care se face formularul. */
export type IntalnireaModelului = {
  titlu: string;
  data: string;
  ora: string | null;
  locatie: string | null;
};

export const MODELE: {
  cheie: Model;
  nume: string;
  explicatie: string;
  /** Se închide singur când începe întâlnirea. */
  inscriere: boolean;
}[] = [
  {
    cheie: "game_night",
    nume: "Game Night",
    explicatie: "Înscriere, cu bifele despre bani și costumație",
    inscriere: true,
  },
  {
    cheie: "seara_parinti",
    nume: "Seară cu părinții",
    explicatie: "Toată familia odată și ce aduce de mâncare",
    inscriere: true,
  },
  {
    cheie: "eveniment",
    nume: "Altă înscriere",
    explicatie: "Ieșire, tabără: cine vine și cu cine",
    inscriere: true,
  },
  {
    cheie: "evaluare",
    nume: "Cum e la Puls",
    explicatie: "Evaluare fără nume, doar cu grupul mic",
    inscriere: false,
  },
  {
    cheie: "feedback",
    nume: "Feedback după o seară",
    explicatie: "Cum a fost, cu note și păreri",
    inscriere: false,
  },
  {
    cheie: "gol",
    nume: "Formular gol",
    explicatie: "Îl faci de la zero",
    inscriere: false,
  },
];

export function esteModel(v: unknown): v is Model {
  return MODELE.some((m) => m.cheie === v);
}

const INCHIS =
  "Înscrierile s-au oprit. Dacă nu ai reușit să te înscrii, ia legătura cu liderul tău de grup mic.";

/**
 * Rândurile cu ziua, ora și locul. Ce nu știm din calendar rămâne în paranteze
 * drepte, iar formularul nu se deschide cât mai are așa ceva în el.
 */
function candSiUnde(e: IntalnireaModelului | null): string {
  return [
    `📅 ${e ? dataNumerica(e.data) : "[data]"}`,
    `🕒 ${e?.ora || "[ora]"}`,
    `📍 ${e?.locatie || "Biserica Harvest"}`,
  ].join("\n");
}

const nota = (titlu: string, capatMic: string, capatMare: string, obligatorie = true) =>
  intrebareNoua("nota", { titlu, capatMic, capatMare, obligatorie });

const confirmare = (titlu: string, varianta: string) =>
  intrebareNoua("mai_multe", {
    titlu,
    variante: [varianta],
    obligatorie: true,
  });

export function formularDinModel(
  model: Model,
  intalnire: IntalnireaModelului | null = null,
): FormularDeInceput {
  switch (model) {
    case "game_night":
      return {
        titlu: intalnire?.titlu ?? "Înscriere Game Night – PULS",
        descriere: [
          "Ești clasa a VI-a, a VII-a sau a VIII-a? Te așteptăm la Game Night PULS!",
          "",
          candSiUnde(intalnire),
          "💵 20 ron (pentru mâncare)",
          "🙋‍♂️ [costumația]",
          "",
          "Completează datele de mai jos ca să te înscrii. Dacă vrei să aduci un prieten cu tine, trimite-i linkul să se înscrie și el/ea!",
        ].join("\n"),
        mesajFinal: "Mulțumim! Ești înscris la Game Night. Ne vedem acolo! 🎲",
        mesajInchis: INCHIS,
        unSingurRaspuns: true,
        intrebari: [
          intrebareNoua("cine", {
            titlu: "Cine ești?",
            descriere: "Alege grupul mic, apoi numele tău.",
            telefonMusafir: true,
          }),
          confirmare(
            "Banii pentru mâncare",
            "Am înțeles că trebuie să aduc 20 de lei la Game Night.",
          ),
          confirmare(
            "Costumația",
            "Am înțeles cum trebuie să mă îmbrac la această ediție.",
          ),
          confirmare("Clasa", "Sunt clasa a 6-a, a 7-a sau a 8-a."),
        ],
      };

    case "seara_parinti":
      return {
        titlu: intalnire?.titlu ?? "PULS – Seară cu părinții & Game Night 🎲",
        descriere: [
          "Dragilor, vă așteptăm la o seară specială: întâlnire cu părinții + game night! 🎉",
          "Vom avea un timp de mâncare împreună, apoi pulsiștii vor merge în multifuncțională pentru Game Night, în timp ce împreună cu părinții vom parcurge următoarele:",
          "- Vom cunoaște echipa de lideri",
          "- Vom cunoaște planul și activitățile pentru anul acesta bisericesc",
          "",
          candSiUnde(intalnire),
          "🍽️ Fiecare familie va aduce ceva de mâncare, echipa PULS aduce sucurile, tacâmurile și pâinea",
        ].join("\n"),
        mesajFinal: "Mulțumim! V-am înscris. Ne vedem la PULS! 🎲🎉",
        mesajInchis: INCHIS,
        unSingurRaspuns: true,
        intrebari: [
          intrebareNoua("text", {
            titlu: "Numele familiei / persoana de contact",
            obligatorie: true,
          }),
          intrebareNoua("telefon", {
            titlu: "Telefon",
            descriere: "Dacă vine doar pulsistul, treceți telefonul unui părinte.",
            obligatorie: true,
          }),
          intrebareNoua("pagina", { titlu: "Cine vine" }),
          // Poate să vină doar părinții, deci nu e obligatoriu niciun pulsist.
          intrebareNoua("cine", {
            titlu: "Ce pulsiști vin?",
            descriere:
              "Alegeți grupul mic, apoi numele. Pentru frați, adăugați-i pe rând. Dacă vin doar părinții, treceți mai departe.",
            maiMulti: true,
            obligatorie: false,
          }),
          intrebareNoua("insotitori", {
            titlu: "Cine mai vine?",
            descriere: "Adulții, plus frații sau surorile care nu sunt la Puls.",
          }),
          intrebareNoua("pagina", {
            titlu: "🍽️ Ce aduceți de mâncare?",
            descriere:
              "Ca să avem de toate, alegeți o categorie din cele încă disponibile.",
          }),
          intrebareNoua("una", {
            titlu: "Ce categorie de mâncare aduceți?",
            obligatorie: true,
            ...feluriCuLocuri(
              [
                "🍲 Fel principal",
                "🥗 Salată",
                "🍰 Desert / dulce",
                "🥨 Gustări sărate / aperitive",
              ],
              15,
            ),
          }),
          intrebareNoua("text", {
            titlu: "Ce aduceți exact?",
            descriere: "Ex: salată de boeuf, brioșe, sarmale...",
            obligatorie: true,
          }),
          intrebareNoua("text_lung", { titlu: "Alte mențiuni" }),
        ],
      };

    case "eveniment":
      return {
        titlu: intalnire?.titlu ?? "Înscriere",
        descriere: [
          candSiUnde(intalnire),
          "",
          "Completează ca să știm câți suntem.",
        ].join("\n"),
        mesajFinal: "Te-am trecut pe listă. Ne vedem acolo!",
        mesajInchis: INCHIS,
        unSingurRaspuns: true,
        intrebari: [
          intrebareNoua("cine", {
            titlu: "Cine vine?",
            descriere:
              "Alege grupa mică, apoi numele. Dacă vii cu un frate sau o soră de la Puls, adaugă-i tot aici.",
            maiMulti: true,
            telefonMusafir: true,
          }),
          intrebareNoua("insotitori", {
            descriere: "Frați, prieteni sau părinți care nu sunt la Puls.",
          }),
          intrebareNoua("text", {
            titlu: "Alergii sau altceva ce trebuie să știm?",
          }),
        ],
      };

    case "evaluare":
      return {
        titlu: "PULS - Evaluare scurtă",
        descriere:
          "Durează aproximativ 2 minute. Vrem să știm sincer cum ți s-a părut până acum la PULS, ca să putem face lucrurile și mai bine. Nu îți cerem numele, doar grupul mic din care faci parte.",
        mesajFinal: "Mulțumim că ți-ai făcut timp! Feedback-ul tău contează. 💛",
        mesajInchis: "",
        unSingurRaspuns: true,
        intrebari: [
          intrebareNoua("grupa", { obligatorie: true }),
          intrebareNoua("sectiune", { titlu: "PULS" }),
          nota("Cât de mult ți-a plăcut până acum la PULS?", "Deloc", "Foarte mult"),
          intrebareNoua("text_lung", {
            titlu: "Care a fost predica ta preferată?",
            descriere: "Subiectul sau titlul, cum mai ții minte.",
          }),
          nota(
            "Cât de relevante ți s-au părut predicile până acum?",
            "Deloc",
            "Foarte relevante",
          ),
          nota("Cât de atent ai reușit să fii la predici?", "Deloc", "Foarte atent"),
          intrebareNoua("mai_multe", {
            titlu: "Ce te-a ajutat să fii atent la predici?",
            variante: [
              "Faptul că nu am telefon",
              "Faptul că am unde să îmi iau notițe",
              "Modul în care se predică",
              "Faptul că predicile au fost suficient de scurte",
            ],
            cuAlta: true,
          }),
          intrebareNoua("text_lung", {
            titlu: "Ce te-ar ajuta să fii și mai atent?",
          }),
          intrebareNoua("text_lung", {
            titlu: "Ce teme ți-ar plăcea să abordăm în predicile de la PULS?",
            descriere: "Orice îți vine în minte, nu există idei proaste.",
          }),
          intrebareNoua("text_lung", {
            titlu: "Care a fost activitatea ta preferată?",
          }),
          intrebareNoua("sectiune", { titlu: "Grupul mic" }),
          nota(
            "Cât de mult ți-a plăcut ieșirea cu grupul mic?",
            "Deloc",
            "Foarte mult",
          ),
          nota("Cât de fain a fost la game night?", "Deloc fain", "Super fain"),
          nota(
            "Cum a fost relația ta cu liderul grupului mic?",
            "Slabă",
            "Excelentă",
          ),
          intrebareNoua("text_lung", {
            titlu: "Ce ar putea face mai bine liderul tău de grup mic?",
            descriere: "Spune-ne sincer și cu bunăvoință. Ne ajută să creștem.",
          }),
          intrebareNoua("sectiune", { titlu: "Încă câteva întrebări (opțional)" }),
          nota(
            "Cât de bine te-ai simțit primit(ă) și integrat(ă) la PULS?",
            "Deloc",
            "Foarte bine",
            false,
          ),
          intrebareNoua("una", {
            titlu: "Ai invita un prieten la PULS?",
            variante: ["Da, cu siguranță", "Poate", "Încă nu"],
          }),
          intrebareNoua("text_lung", {
            titlu: "Ce ai schimba sau ce ți-ar plăcea să vezi în plus la PULS?",
          }),
          intrebareNoua("text_lung", { titlu: "Altceva ce vrei să ne spui?" }),
        ],
      };

    case "feedback":
      return {
        titlu: intalnire ? `Cum a fost la ${intalnire.titlu}?` : "Cum a fost la Game Night?",
        descriere: "Două minute, ca data viitoare să fie și mai bine.",
        mesajFinal: "Mulțumim! Citim tot ce ne-ai scris.",
        mesajInchis: "",
        unSingurRaspuns: true,
        intrebari: [
          intrebareNoua("cine"),
          nota("Cât de mult ți-a plăcut seara?", "deloc", "foarte mult"),
          intrebareNoua("mai_multe", {
            titlu: "Ce ți-a plăcut cel mai mult?",
            variante: ["Jocurile", "Mâncarea", "Timpul cu prietenii", "Atmosfera"],
            cuAlta: true,
          }),
          nota("Cum ți s-au părut jocurile?", "slabe", "super", false),
          nota("Cum a fost mâncarea?", "slabă", "super", false),
          intrebareNoua("una", {
            titlu: "Te-ai simțit inclus și bine primit?",
            variante: ["Da, absolut", "Mai mult da", "Mai mult nu", "Nu"],
          }),
          intrebareNoua("text_lung", {
            titlu: "Ce am putea face mai bine data viitoare?",
          }),
          intrebareNoua("una", {
            titlu: "Mai vii și data viitoare?",
            variante: ["Sigur că da!", "Probabil", "Nu sunt sigur"],
          }),
        ],
      };

    case "gol":
      return {
        titlu: intalnire?.titlu ?? "Formular nou",
        descriere: "",
        mesajFinal: "Mulțumim! Am primit răspunsul tău.",
        mesajInchis: "",
        unSingurRaspuns: true,
        intrebari: [intrebareNoua("cine")],
      };
  }
}

/** Variante care se termină: același număr de locuri la fiecare, de potrivit. */
function feluriCuLocuri(variante: string[], locuri: number) {
  return {
    variante,
    limite: Object.fromEntries(variante.map((v) => [v, locuri])),
    // Câte familii vin nu se știe dinainte; niciuna nu rămâne fără ce alege.
    seRedeschide: true,
  };
}
