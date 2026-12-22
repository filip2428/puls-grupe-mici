# Puls · sistemul de design

Sursa de adevăr pentru cum arată aplicația. Valorile trăiesc în `app/globals.css`;
aici e de ce sunt așa și cum le folosești.

## Direcția

Aplicația arată ca restul materialelor Puls (ghidul din Canva, seria „Totul despre
mine”): culoare plină, litere rotunde și grase, forme fluide, personaje desenate
cu linie portocalie.

### Două registre

| | De brand | De lucru |
|---|---|---|
| Unde | Grupe, Calendar, Slujiri, Admin, intrarea, „fără semnal” | Pulsiști, fișa, o grupă, prezența, statistici, setări, paginile din Admin |
| Sus | capul colorat (`<CapPagina>`) | titlu simplu pe alb |
| Carduri | piersică, tăiate cu mâna | albe, linie fină, colț de 14px |
| Titlu | Corben, mare | Quicksand, 26px |
| Iconițe de secțiune | portocalii | stinse |

Datele oamenilor se citesc ca într-un registru, nu ca pe un afiș: acolo nu punem
personaje, forme fluide sau Corben. Registrul de lucru e cel implicit; cel de brand se
aplică singur la tot ce vine după un cap colorat (`.cap ~ *` în `globals.css`).

Butoanele, câmpurile, insignele și cifrele arată la fel în amândouă. Un singur buton
portocaliu plin pe ecran; restul au contur neutru.

Ce nu folosim nicăieri: sticlă, degradeuri, umbre, iconițe în pătrățele colorate,
dungi pe marginea cardurilor.

## Culori (`@theme` în `globals.css`)

| Nume | Valoare | Pentru ce |
|---|---|---|
| `turcoaz` | `#6ed0d3` | capuri, prezent |
| `portocaliu` | `#fe741f` | acțiunea principală, tabul activ, linii și iconițe, anunțat |
| `piersica` | `#fceadc` | cardurile din registrul de brand |
| `maro` | `#453322` | textul, bara de jos, absent, avatarele liderilor |
| `turcoaz-pal` | `#d2f0f0` | anunțuri, insigne, musafiri, avatarele pulsiștilor |
| `portocaliu-tare` | `#f0620b` | butonul apăsat |
| `piersica-tare` | `#f8d6bf` | atingere și schelete pe piersică, „a anunțat” în istoric |
| `maro-inchis` | `#2e2015` | textul de pe portocaliu |
| `cenusiu` | `#715c49` | textul de-al doilea rând |
| `fundal` / `hartie` | `#fff` | pagina / câmpurile și insignele din carduri |
| `insigna` | `#f5f0eb` / `#fff` | fondul insignelor: la lucru / pe piersică |
| `linie` | `#e9e0d8` / `#f2d3bd` | între rânduri: la lucru / pe piersică |
| `linie-tare` | `#cbbbae` / `#d9b397` | în jurul câmpurilor și butoanelor: la lucru / pe piersică |

Primele patru sunt ale lucrării și nu se ating. Pe portocaliu se scrie cu
`maro-inchis`, niciodată cu alb (albul are prea puțin contrast). Portocaliul nu se
folosește pentru text mic, doar pentru linii, iconițe și suprafețe.

Roșul (`red-*`) e rescris în temă, mai închis și mai cald, ca să nu se confunde cu
portocaliul; e doar pentru alerte, erori și ștergeri.

**Nu scrie culori brute** în componente: folosește numele.

## Tipografie

- **Corben 700** (`font-titlu`) - doar în capul colorat și la intrare. Ghidul cere „Keep on
  Truckin”, dar fontul acela n-are ș, ț și ă; Corben e cel mai apropiat care le are.
- **Quicksand** (`font-subtitlu`) - titlurile de pagină și de secțiune.
- **Nunito Sans** (`font-sans`) - tot restul, inclusiv butoanele și cifrele (`.cifra`: 800, lățime egală).
- **Geist Mono** - doar codul de acces.

`.titlu-pagina` e unul pe pagină, iar rândul de sub el primește singur distanța.
`.titlu-sectiune` stă în carduri (cu iconiță: `<TitluSectiune icoana=… />`). Nimic sub 11px.

## Componente comune

| Clasă / componentă | Ce e |
|---|---|
| `<CapPagina>` | capul colorat cu margine unduită; culoarea și desenul fiecărei pagini sunt în `CAPURI` |
| `.card` | cutia unei secțiuni; își ia aspectul din registru |
| `.card .cifre` | mai multe date într-o cutie împărțită cu linii: cifrele din statistici, datele de pe fișă |
| `.buton` + `-principal` / `-secundar` / `-maro` / `-mic` | portocaliu plin / contur neutru / maro; 48px (44px mic) |
| `.camp`, `.eticheta` | câmpuri de 48px, 16px (sub 16px iPhone-ul face zoom) |
| `.inapoi` | linkul „înapoi” de deasupra titlului |
| `.link`, `.link-text` | link subliniat cu portocaliu |
| `.avatar` | inițialele într-un cerc |
| `.bara-jos` | bara lipită jos: cifrele, starea salvării și butonul foii |
| `.facuta` | „Prezența e făcută”: confirmarea pe tot ecranul (`PrezentaFacuta`) |
| `.bara-tab` | navigarea de jos: capsulă maro, pata portocalie se mută pe tabul activ |
| `<Icoana nume=… />` | iconițele aplicației, desenate cu mâna, puțin strâmbe; fără emoji |

Clasele stau în `@layer components`, deci **o clasă Tailwind pusă lângă ele câștigă**.

## Elementele de brand (`componente/brand/`)

`logo.svg` (logo-ul vectorizat), `sezand.webp` și `telefon.webp` (personajele din
seria „Totul despre mine”, fundal transparent). Un singur personaj pe ecran, mare,
lipit de o margine. Nu le micșora la mărime de iconiță și nu le pune în carduri.

Iconița aplicației se generează cu `npm run icoane`. Când se schimbă, crește
`VERSIUNE` în `lib/service-worker.js`, altfel telefoanele rămân cu cea veche.

## Reguli de interacțiune

- Ținte de atingere de cel puțin 44px; butoanele principale 48-56px.
- Foile de prezență se salvează la fiecare atingere (`useSalvareAutomata`), nu
  dintr-un buton. Starea se vede mereu în bară: „Se salvează...”, „Salvat”,
  „Așteaptă semnal” sau eroarea cu „Încearcă din nou”.
- Butonul principal al unei foi nu stă blocat fără explicație: spune ce mai e de
  făcut („Mai ai 3 de marcat”) și te duce acolo. „Gata” confirmă doar după ce a
  răspuns serverul.
- Ieșirea dintr-o prezență începută și neterminată întreabă întâi
  (`usePazaIesire` + `AtentionareIesire`); butonul principal te ține pe foaie.
  O foaie neatinsă nu întreabă.
- Starea nu se spune doar prin culoare: prezent/anunțat/absent au și iconiță și
  text, iar rândul nemarcat e alb, cel marcat e plin.
- Focus vizibil (`:focus-visible`) - nu-l scoate.
- `prefers-reduced-motion` oprește mișcările.
- Fără ceață sus: `.fasie-sus` (din `app/layout.tsx`) ține bara de stare a
  iPhone-ului pe culoarea plină a paginii. O pagină colorată fără `<CapPagina>`
  își spune culoarea cu `data-sus="turcoaz"` pe `<main>`.
- Navigarea de jos are cel mult 5 locuri. Setările și notificările stau în antet.
