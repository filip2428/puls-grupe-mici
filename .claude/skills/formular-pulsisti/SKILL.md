---
name: formular-pulsisti
description: Transformă exportul Google Forms al formularului de înscriere Puls („PULS 2026-2027 (Responses).xlsx", „PULS 2026-2027 V2 (Responses).xlsx" și variantele (1), (2)...) în fișierul Excel de import al pulsiștilor, doar cu răspunsurile noi. Folosește-l când utilizatorul atașează sau pomenește un export nou al formularului, spune „am mai primit răspunsuri", „vezi care sunt noi", „fă-mi excelul cu pulsiștii / pentru import", sau cere să adaptezi exportul pentru aplicație.
---

# Exportul formularului → Excel de import

Formularul de înscriere rămâne deschis tot anul, deci utilizatorul revine cu
exporturi tot mai lungi. Treaba e mereu aceeași: găsești ce e nou față de
exportul trecut, îl cureți și îi dai înapoi un fișier gata de urcat în
*Administrare · Import Excel*.

Toată curățarea e deja scrisă în `scripturi/formular.ts`. Nu scrie de mână
fișierul de import și nu face un script nou: rulezi convertorul, citești ce
raportează, iar când greșește, îl repari pe el, ca data viitoare să iasă bine
din prima.

## 1. Care e exportul nou și care e cel vechi

Exporturile stau în `C:\Users\hacfi\Downloads`. Google le numește la fel, iar
Windows adaugă un număr la fiecare descărcare:

```
PULS 2026-2027 (Responses).xlsx       ← cel mai vechi
PULS 2026-2027 (Responses) (1).xlsx
PULS 2026-2027 (Responses) (2).xlsx   ← cel mai nou
```

- **Nou** = fișierul atașat de utilizator; dacă n-a atașat nimic, cel cu data
  modificării cea mai recentă (`ls -lt`).
- **Vechi** = exportul prelucrat data trecută - de obicei cel imediat dinainte.
  Tabelul cu exporturile deja prelucrate e la finalul fișierului ăstuia; adaugă
  un rând în el de fiecare dată.

Atenție: **amândouă formularele primesc răspunsuri** - pe 24 oct. formularul
vechi avea 9 răspunsuri noi, iar V2 unul. Uită-te la data fiecărui export, nu
presupune că cel vechi s-a oprit.

Din 20 oct. 2026 răspunsurile vin și în **formular nou, „V2"** („PULS 2026-2027 V2
(Responses).xlsx"), cu aceleași întrebări - doar acordul pentru poze e
reformulat și nu mai are coloanele de evidență ale utilizatorului. V2 numără
rândurile de la capăt, deci dă-i lui `--fata-de` ultimul export al formularului
vechi (`(Responses) (5).xlsx`, 84 de rânduri): așa sunt săriți cei care se
înscriseseră deja acolo.

Numărul din nume nu spune care e cel mai nou: după ce utilizatorul șterge
exporturile vechi, Windows refolosește numerele libere, așa că un „(1)"
descărcat azi e mai nou decât „(3)". Mergi după data modificării și după câte
rânduri are, niciodată după număr.

Utilizatorul face curat în Downloads, deci exportul vechi poate să nu mai
existe. Atunci uită-te în tabelul de la final câte rânduri avea, verifică în
exportul nou că rândurile alea sunt neatinse și fă-ți din el o copie tăiată la
numărul acela de rânduri (în scratchpad), pe care s-o dai lui `--fata-de`.

Verifică repede, înainte de orice, că noul chiar îl conține pe cel vechi:
primele rânduri identice (aceeași marcă de timp, același nume) și mai multe
rânduri în total. Dacă un rând vechi s-a schimbat sau lipsește, spune-i
utilizatorului - înseamnă că cineva a editat foaia de răspunsuri.

## 2. Rulează convertorul

Din directorul proiectului:

```bash
npm run formular -- "C:\Users\hacfi\Downloads\PULS 2026-2027 (Responses) (2).xlsx" --fata-de "C:\Users\hacfi\Downloads\PULS 2026-2027 (Responses) (1).xlsx"
```

- Scrie `pulsisti-noi-pentru-import.xlsx` lângă exportul nou (în Downloads) și
  **suprascrie** fișierul cu același nume de data trecută. Dacă vrei să încerci
  ceva fără să atingi Downloads, adaugă `--iese "<cale în scratchpad>"`.
- Fără `--fata-de` scoate toată lista, în `pulsisti-pentru-import.xlsx`. E
  nevoie de ea doar dacă utilizatorul cere explicit lista întreagă.
- Cine era în exportul vechi e sărit după nume (fără diacritice, fără
  majuscule). Cine a completat de două ori apare separat, la „Au mai completat
  o dată" - uită-te ce a schimbat și spune-i utilizatorului.
- **Dă-i și exportul aplicației**, cu `--din-aplicatie "<puls-grupe-...xlsx>"`
  sau `"<puls-pulsisti-...xlsx>"`. Formularul rămâne deschis și unii îl
  completează după ce au fost deja puși pe o fișă; convertorul îi scoate din
  fișierul de import și-i pune în raport, la „Sunt deja în aplicație". Îi
  găsește și când numele e scris puțin altfel („Darian Stirbu" pe fișă,
  „Darian Nathanael Stirbu" în formular) - importul, care potrivește numele
  literă cu literă, ar fi scris omul a doua oară. Pentru ei raportul spune ce
  a venit altfel în formular decât e pe fișă (de obicei biserica), ca să le
  completeze de mână.
  Dacă utilizatorul nu ți-a dat exportul aplicației, caută cel mai nou
  `puls-pulsisti-*.xlsx` sau `puls-grupe-*.xlsx` din Downloads; dacă e vechi
  de câteva săptămâni, cere-i unul proaspăt (Administrare · Export).

## 3. Citește raportul și repară convertorul unde greșește

Raportul arată câți sunt pe clase și băieți/fete, lista „De verificat" și cine
a fost sărit. Semne că trebuie umblat în `lib/util/inscriere-text.ts` (nume, biserici) sau `scripturi/formular.ts`:

| Ce vezi | Ce schimbi |
| --- | --- |
| rânduri fără sex („?" la băieți/fete) | prenumele lipsește din `BAIETI` / `FETE` - adaugă-l, în ordine alfabetică |
| aceeași biserică scrisă în mai multe feluri, sau o biserică nouă | un rând în `BISERICI`: în stânga cum o scriu oamenii (fără diacritice, litere mici), în dreapta numele pe care îl ținem |
| „Nu are", „/", „-" raportate ca telefon sau email greșit | cuvântul în `NIMIC` |
| un email cu terminație ciudată scăpat (`@gmail.co`) | furnizorul în `TERMINATII` |
| nume și prenume inversate nedetectate | de obicei tot un prenume lipsă din `BAIETI` / `FETE` |

După fiecare schimbare rulează din nou convertorul, apoi `npx tsc --noEmit`
și `npx eslint scripturi/formular.ts`. Rulează-l o dată și **fără**
`--fata-de`, cu `--iese` în scratchpad, ca să vezi că rândurile vechi ies la fel
ca înainte - o regulă nouă nu trebuie să strice ce mergea.

Comentariile și numele din cod sunt în română, cu diacritice, ca în restul
fișierului. Schimbările la convertor se fac commit (fără fișierele xlsx - au
date personale ale unor minori și nu intră niciodată în git).

**Acordul pentru poze** intră în coloana „Acord imagine" (`da` / `nu`), din
întrebarea cu postările / materialele regizate. Cine a răspuns „nu" are și o
notă la „De verificat" - spune-i utilizatorului pe nume cine sunt, fiindcă pe
aceia echipa trebuie să-i ocolească în materiale.

**Biserica e a părinților, nu a copilului** (cerut de utilizator pe 22 sep.
2026): copiii nu sunt botezați, deci contează dacă familia e membră undeva.
Convertorul ia biserica unui părinte membru; „/" sau două biserici deodată
(„Harvest/Metanoia"), „-" și orice „ortodox"/„catolic" înseamnă fără biserică.
Dacă utilizatorul îți dă și exportul din aplicație (`puls-pulsisti-*.xlsx`),
compară biserica de acolo cu ce iese acum pentru cei vechi și spune-i ce
diferă - importul nu actualizează pulsiștii existenți.

## 4. Ce nu prinde convertorul - uită-te tu

Citește rândurile noi cu ochii, nu doar raportul:

- **frați**: același telefon de părinte cu nume de părinte diferite (convertorul
  semnalează doar dacă apar în aceeași rulare - uită-te și față de exporturile
  vechi);
- **greșeli în partea din fața lui `@`** (`dani.vintet@` lângă numele Vinter);
- răspunsul **„Nu"** la *Frecventează PULS* - utilizatorul poate vrea să știe;
- clase care nu se potrivesc cu vârsta.

Astea nu se schimbă în fișier: le spui utilizatorului, iar el hotărăște.

## 5. Dă-i fișierul și spune-i ce e în el

Trimite fișierul cu `SendUserFile` (`display: "attach"`). Răspunsul, în
română, pe scurt:

1. câte răspunsuri noi sunt și câți oameni noi (alții pot fi completări repetate);
2. un tabel pe clase: băieți | fete, cu numele;
3. „De verificat": fiecare rând, cu ce e de verificat, plus ce ai văzut tu la pasul 4;
4. ce ai schimbat în convertor, dacă ai schimbat ceva;
5. bisericile care apar prima dată - după import trebuie completate cu
   localitatea în *Administrare · Biserici*.

Amintește-i, dacă nu știe deja: pulsiștii intră fără grupă, iar grupa se dă
după import, din *Administrare · Nerepartizați*. Importul sare singur peste cine
e deja în aplicație.

## Exporturi prelucrate

| Data | Exportul nou | Față de | Rânduri | Noi |
| --- | --- | --- | --- | --- |
| 9 sep. 2026 | `PULS 2026-2027 (Responses).xlsx` | - | 52 | 52 (lista întreagă) |
| 15 sep. 2026 | `PULS 2026-2027 (Responses) (1).xlsx` | `(Responses).xlsx` | 70 | 17 + Jhonatan Galea completat din nou |
| 22 sep. 2026 | `PULS 2026-2027 (Responses) (2).xlsx` | `(Responses) (1).xlsx` | 74 | 4 |
| 23 sep. 2026 | `PULS 2026-2027 (Responses) (3).xlsx` | primele 75 de rânduri din el | 75 | 1 |
| 24 sep. 2026 | `PULS 2026-2027 (Responses) (1).xlsx` | `(Responses) (3).xlsx` | 77 | 2 |
| 1 oct. 2026 | `PULS 2026-2027 (Responses) (2).xlsx` | `(Responses) (1).xlsx` | 79 | 2 (frați) |
| 8 oct. 2026 | `PULS 2026-2027 (Responses) (4).xlsx` | `(Responses) (2).xlsx` | 81 | 2 |
| 15 oct. 2026 | `PULS 2026-2027 (Responses) (5).xlsx` | `(Responses) (4).xlsx` | 84 | 3 |
| 20 oct. 2026 | `PULS 2026-2027 V2 (Responses).xlsx` (formular nou) | `(Responses) (5).xlsx` | 1 | 1 |
| 24 oct. 2026 | `PULS 2026-2027 (Responses) (6).xlsx` (tot formularul vechi) | `(Responses) (5).xlsx` | 94 | 9 |
| 28 oct. 2026 | `PULS 2026-2027 (Responses) (8).xlsx` (V2 (1) - nimic nou) | `(Responses) (6).xlsx` | 96 | 2, amândouă deja musafiri goi în app |
| 11 dec. 2026 | `PULS 2026-2027 (Responses) (9).xlsx` | `(Responses) (8).xlsx` + `puls-grupe-2026-12-11.xlsx` | 99 | 1 (ceilalți 2 erau deja pe fișe) |
