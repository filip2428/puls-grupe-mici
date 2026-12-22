import { intrebareNoua, type Intrebare } from "@/lib/formulare/tipuri";

/**
 * Formularele gata făcute, de la care pornești.
 *
 * Nu sunt decât un început: odată creat, formularul e al tău și se schimbă
 * oricum. Pentru al doilea Game Night copiezi de obicei formularul primului.
 */

export type Model = "eveniment" | "feedback" | "gol";

export type FormularDeInceput = {
  titlu: string;
  descriere: string;
  mesajFinal: string;
  intrebari: Intrebare[];
};

export const MODELE: { cheie: Model; nume: string; explicatie: string }[] = [
  {
    cheie: "eveniment",
    nume: "Înscriere la eveniment",
    explicatie: "Game Night, tabără: cine vine și cu cine",
  },
  {
    cheie: "feedback",
    nume: "Feedback",
    explicatie: "Cum a fost, cu note și păreri",
  },
  { cheie: "gol", nume: "Formular gol", explicatie: "Îl faci de la zero" },
];

export function formularDinModel(model: Model): FormularDeInceput {
  switch (model) {
    case "eveniment":
      return {
        titlu: "Game Night",
        descriere:
          "O seară de jocuri, mâncare și prieteni.\nCompletează ca să știm câți suntem.",
        mesajFinal: "Te-am trecut pe listă. Ne vedem acolo!",
        intrebari: [
          intrebareNoua("cine", {
            titlu: "Cine vine?",
            descriere:
              "Alege grupa mică, apoi numele. Dacă vii cu un frate sau o soră de la Puls, adaugă-i tot aici.",
            maiMulti: true,
          }),
          intrebareNoua("insotitori", {
            descriere: "Frați, prieteni sau părinți care nu sunt la Puls.",
          }),
          intrebareNoua("text", {
            titlu: "Alergii sau altceva ce trebuie să știm?",
          }),
          intrebareNoua("text", {
            titlu: "Ce joc ai vrea neapărat să jucăm?",
          }),
        ],
      };
    case "feedback":
      return {
        titlu: "Cum a fost la Game Night?",
        descriere: "Două minute, ca data viitoare să fie și mai bine.",
        mesajFinal: "Mulțumim! Citim tot ce ne-ai scris.",
        intrebari: [
          intrebareNoua("cine"),
          intrebareNoua("nota", {
            titlu: "Cât de mult ți-a plăcut seara?",
            obligatorie: true,
            capatMic: "deloc",
            capatMare: "foarte mult",
          }),
          intrebareNoua("mai_multe", {
            titlu: "Ce ți-a plăcut cel mai mult?",
            variante: ["Jocurile", "Mâncarea", "Timpul cu prietenii", "Atmosfera"],
            cuAlta: true,
          }),
          intrebareNoua("nota", {
            titlu: "Cum ți s-au părut jocurile?",
            capatMic: "slabe",
            capatMare: "super",
          }),
          intrebareNoua("nota", {
            titlu: "Cum a fost mâncarea?",
            capatMic: "slabă",
            capatMare: "super",
          }),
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
        titlu: "Formular nou",
        descriere: "",
        mesajFinal: "Mulțumim! Am primit răspunsul tău.",
        intrebari: [intrebareNoua("cine")],
      };
  }
}
