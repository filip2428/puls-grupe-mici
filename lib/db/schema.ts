/**
 * Schema bazei de date (SQLite / Turso, prin Drizzle ORM).
 *
 * Idei de bază:
 *  - un LIDER poate avea mai multe GRUPE, iar o GRUPĂ poate avea mai mulți lideri
 *    (tabelul de legătură `lideriGrupe`);
 *  - un MEMBRU (pulsist) aparține unei singure grupe, sau niciuneia;
 *  - o SLUJIRE (echipă) e ținută de mai mulți lideri (`lideriEchipe`), iar la
 *    o PROGRAMARE pot sluji mai multe grupe deodată (`programariGrupe`);
 *  - o ÎNTÂLNIRE e o dată calendaristică dintr-o grupă; PREZENȚELE sunt câte una
 *    per membru per întâlnire;
 *  - DELEGĂRILE permit ca un lider să facă prezența la altă grupă o perioadă
 *    (când liderul titular lipsește);
 *  - la întâlnirile CU TOȚI din calendar prezența e a întâlnirii, nu a unei
 *    grupe (`prezenteEveniment`);
 *  - AUDIT-ul reține cine și ce a modificat.
 */
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const acum = sql`(unixepoch())`;

/** Liderii și administratorii. Autentificarea se face cu un cod de acces. */
export const lideri = sqliteTable(
  "lideri",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nume: text("nume").notNull(),
    telefon: text("telefon"),
    /** Adresa pe care primește notificări. Opțională - fără ea nu pleacă email-uri. */
    email: text("email"),
    /** Ce vrea să afle pe email. Notificarea se vede oricum în aplicație. */
    notifZileNastere: integer("notif_zile_nastere", { mode: "boolean" })
      .notNull()
      .default(true),
    notifSlujiri: integer("notif_slujiri", { mode: "boolean" })
      .notNull()
      .default(true),
    notifPrezenta: integer("notif_prezenta", { mode: "boolean" })
      .notNull()
      .default(true),
    notifRezumat: integer("notif_rezumat", { mode: "boolean" })
      .notNull()
      .default(true),
    /** "admin" vede tot și administrează; "lider" vede doar grupele lui. */
    rol: text("rol", { enum: ["admin", "lider"] })
      .notNull()
      .default("lider"),
    /**
     * Dacă vede lista tuturor pulsiștilor, nu doar pe cei din grupele lui.
     *
     * E doar vedere: fișa unui pulsist din altă grupă se deschide, dar nu se
     * poate schimba nimic în ea, iar notele rămân la liderii grupei lui. E
     * pentru cine are treabă cu toată lucrarea - cel care ține evidența, cel
     * care organizează tabăra - fără să-l facem administrator.
     */
    vedeTotiPulsistii: integer("vede_toti_pulsistii", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Prima parte a codului de acces (ex. "7QF4") - publică, servește la căutare. */
    codPublic: text("cod_public").notNull(),
    /** Hash-ul părții secrete a codului (scrypt). Codul în clar NU se salvează nicăieri. */
    codHash: text("cod_hash").notNull(),
    /** Crește la fiecare regenerare de cod, ca sesiunile vechi să devină invalide. */
    versiuneSesiuni: integer("versiune_sesiuni").notNull().default(1),
    activ: integer("activ", { mode: "boolean" }).notNull().default(true),
    ultimaAutentificare: integer("ultima_autentificare", { mode: "timestamp" }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [uniqueIndex("lideri_cod_public_uq").on(t.codPublic)],
);

/**
 * Grupele mici.
 *
 * Ziua în care se stă pe grupe nu e aici: ea vine din calendar, din serile
 * trecute ca fiind pe grupe mici. Rămân doar ora și locul, care chiar țin de
 * grupă - fiecare cu sala și ceasul ei în aceeași seară.
 */
export const grupe = sqliteTable("grupe", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nume: text("nume").notNull(),
  oraIntalnire: text("ora_intalnire"),
  locatie: text("locatie"),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
  creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
});

/** Legătura mulți-la-mulți lider - grupă. */
export const lideriGrupe = sqliteTable(
  "lideri_grupe",
  {
    liderId: integer("lider_id")
      .notNull()
      .references(() => lideri.id, { onDelete: "cascade" }),
    grupaId: integer("grupa_id")
      .notNull()
      .references(() => grupe.id, { onDelete: "cascade" }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.liderId, t.grupaId] }),
    index("lideri_grupe_grupa_idx").on(t.grupaId),
  ],
);

/**
 * Bisericile din care ne vin pulsiști.
 *
 * Sunt un tabel, nu text liber pe fiecare pulsist, dintr-un motiv simplu:
 * „Betel", „betel" și „Betel " ar fi fost trei biserici diferite în
 * statistici. Aici sunt una singură.
 *
 * Se țin din „Administrare · Biserici", dar se pot adăuga și de pe fișa unui
 * pulsist, fără să pleci din ea. Localitatea și denominațiunea sunt opționale:
 * de multe ori se știe doar numele, iar o biserică fără ele e mai bună decât
 * una nescrisă.
 */
export const biserici = sqliteTable(
  "biserici",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nume: text("nume").notNull(),
    /** Orașul sau satul - desparte două biserici cu același nume. */
    localitate: text("localitate"),
    /** Baptistă, penticostală, ortodoxă... așa cum se numesc ei. */
    denominatiune: text("denominatiune"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [uniqueIndex("biserici_nume_uq").on(t.nume)],
);

/**
 * Pulsiștii.
 *
 * `status` face diferența dintre cineva care e cu adevărat parte din grupă și
 * cineva care doar a fost în vizită:
 *  - "musafir" = a venit (o dată sau de mai multe ori), dar nu e încă în grupă;
 *  - "membru"  = a fost primit în grupă, după procedura internă.
 * Musafirii nu intră în statistici și nu apar la „de căutat".
 */
export const membri = sqliteTable(
  "membri",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /**
     * Grupa în care e acum. Una singură, și poate să lipsească.
     *
     * Lipsește în două situații, amândouă normale: a fost înscris (din formular
     * sau din import) și încă nu s-a hotărât unde merge; ori grupa lui a fost
     * ștearsă, iar el a rămas al lucrării până i se dă alta. De-aia e
     * `set null`, nu `cascade`: o grupă desființată nu ia oamenii cu ea.
     *
     * Cei fără grupă se văd la „Administrare · Nerepartizați" și nu apar
     * nicăieri unde s-ar aștepta cineva să vadă o grupă - nici pe foaia de
     * prezență, nici în statistici, care se socotesc pe grupe.
     */
    grupaId: integer("grupa_id").references(() => grupe.id, {
      onDelete: "set null",
    }),
    nume: text("nume").notNull(),
    telefon: text("telefon"),
    /**
     * Adresa lui de email, dacă are una.
     *
     * E pentru anunțuri - tabere, programul verii, ce se trimite deodată la
     * toată lucrarea. Nu servește la autentificare: pulsiștii nu intră în
     * aplicație, iar liderii intră cu un cod, nu cu email.
     */
    email: text("email"),
    /** Format AAAA-LL-ZZ, opțional (pentru zile de naștere). */
    dataNasterii: text("data_nasterii"),
    /** "baiat" | "fata" - folosit la filtrare. */
    sex: text("sex", { enum: ["baiat", "fata"] }),
    /** Clasa la școală: 5 ... 13 (13 = a XII-a terminată / student). */
    clasa: integer("clasa"),
    status: text("status", { enum: ["membru", "musafir"] })
      .notNull()
      .default("membru"),
    /** Când a fost primit în grupă (AAAA-LL-ZZ). */
    devenitMembruLa: text("devenit_membru_la"),
    /**
     * De unde vine:
     *  - "harvest" = de la noi, din Harvest Arad;
     *  - "alta"    = de la altă biserică - care, arată `bisericaId`;
     *  - "fara"    = nu vine dintr-o biserică.
     *
     * Gol înseamnă că nu s-a întrebat încă. Nu punem „harvest" din start:
     * ar fi o presupunere despre om, scrisă ca și cum ar fi un fapt.
     *
     * `bisericaId` are sens doar la „alta", și nici acolo nu e obligatoriu:
     * se poate ști că vine de altundeva fără să se știe de unde.
     */
    biserica: text("biserica", { enum: ["harvest", "alta", "fara"] }),
    bisericaId: integer("biserica_id").references(() => biserici.id, {
      onDelete: "set null",
    }),
    /**
     * Dacă e botezat sau nu. Gol înseamnă că nu s-a întrebat încă.
     *
     * Stă separat de `biserica`, pentru că nu se deduce una din alta: sunt
     * botezați care nu mai merg nicăieri și pulsiști de la noi, veniți de
     * ani de zile, care încă n-au făcut pasul.
     */
    botez: text("botez", { enum: ["botezat", "nebotezat"] }),
    /**
     * Când s-a botezat (AAAA-LL-ZZ), dacă se știe.
     *
     * Are sens doar la „botezat", și nici acolo nu e obligatoriu: de multe ori
     * se știe că s-a botezat, dar nu și când. Când e scrisă, botezul se poate
     * număra pe o perioadă - câți au făcut pasul anul ăsta.
     */
    botezatLa: text("botezat_la"),
    /**
     * Dacă părinții au dat acordul ca el să apară în poze și în filmări.
     *
     * Se întreabă în formularul de înscriere, iar aproape toți răspund „da" -
     * de-aia e adevărat din start. Ce ne trebuie de fapt e lista scurtă a
     * celor pentru care răspunsul e „nu": pe aceia echipa îi ocolește când
     * face materiale, iar o greșeală aici nu se mai poate lua înapoi după ce
     * poza a plecat pe Instagram.
     */
    acordImagine: integer("acord_imagine", { mode: "boolean" })
      .notNull()
      .default(true),
    /**
     * Datele părinților, pentru contact rapid.
     *
     * Email-ul stă lângă telefon pentru că la părinți e de multe ori singura
     * cale bună: un anunț lung despre tabără nu se trimite pe WhatsApp.
     */
    parinte1Nume: text("parinte1_nume"),
    parinte1Telefon: text("parinte1_telefon"),
    parinte1Email: text("parinte1_email"),
    parinte2Nume: text("parinte2_nume"),
    parinte2Telefon: text("parinte2_telefon"),
    parinte2Email: text("parinte2_email"),
    /**
     * Dacă părinții lui sunt divorțați. Gol = nu știm încă.
     *
     * Trei stări, nu două, ca la botez: la cei înscriși până acum nu s-a
     * întrebat, iar un „nu" pus din oficiu ar spune ceva ce nu știm. Ține de
     * cum vorbești cu el și cu părinții (cui suni, unde stă în weekend),
     * deci stă pe fișă lângă părinți, nu în antet.
     */
    parintiDivortati: integer("parinti_divortati", { mode: "boolean" }),
    /**
     * Cum stau lucrurile între părinți, cu cuvintele liderului: dacă s-au
     * despărțit urât, la cine stă, pe cine să nu suni.
     *
     * E mai aproape de o notă decât de o dată de contact, deci se poartă ca
     * notele: o văd doar cei care pot schimba fișa și nu iese în Excel.
     */
    parintiDetalii: text("parinti_detalii"),
    /** Inactiv = nu mai vine; rămâne în istoric, dar nu apare la prezență. */
    activ: integer("activ", { mode: "boolean" }).notNull().default(true),
    /**
     * De la ce zi a planului de citire i se socotește cititul (AAAA-LL-ZZ).
     *
     * Gol înseamnă regula obișnuită (vezi `lib/citire.ts`): cine a intrat după
     * ce a început planul pornește de la începutul cărții la care era planul
     * atunci. Adminul îl scrie doar când regula nu se potrivește omului.
     */
    citireDeLa: text("citire_de_la"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    index("membri_grupa_idx").on(t.grupaId),
    index("membri_status_idx").on(t.status),
  ],
);

/**
 * Prieteniile dintre pulsiști: cine cu cine se are bine.
 *
 * Ne trebuie mai ales când se împart camerele în tabără - și, în general, ca
 * să știm pe cine să nu despărțim.
 *
 * Prietenia merge în amândouă părțile: dacă Ana e prietenă cu Maria, atunci
 * și Maria e prietenă cu Ana. Ca să nu ținem același lucru de două ori, un
 * rând se scrie o singură dată, cu id-ul mai mic pus mereu în `membruAId`
 * (vezi `perechea` din interogări). Cine caută prietenii cuiva trebuie deci
 * să se uite în amândouă coloanele.
 */
export const prietenii = sqliteTable(
  "prietenii",
  {
    membruAId: integer("membru_a_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    membruBId: integer("membru_b_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    /** Cine a scris legătura - util când cineva se întreabă de unde se știe. */
    creatDeId: integer("creat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.membruAId, t.membruBId] }),
    index("prietenii_b_idx").on(t.membruBId),
  ],
);

/** O întâlnire a unei grupe, într-o anumită zi. */
export const intalniri = sqliteTable(
  "intalniri",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    grupaId: integer("grupa_id")
      .notNull()
      .references(() => grupe.id, { onDelete: "cascade" }),
    /** Data în format AAAA-LL-ZZ (ora României). */
    data: text("data").notNull(),
    /** Cine a completat prezența. */
    marcatDeId: integer("marcat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    /** Adevărat dacă cel care a completat a fost înlocuitor (prin delegare). */
    prinInlocuire: integer("prin_inlocuire", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Subiectul / tema întâlnirii. */
    subiect: text("subiect"),
    /** Nota liderului despre întâlnire (vizibilă liderilor grupei și adminilor). */
    nota: text("nota"),
    numarInvitati: integer("numar_invitati").notNull().default(0),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
    actualizatLa: integer("actualizat_la", { mode: "timestamp" })
      .notNull()
      .default(acum),
  },
  (t) => [
    uniqueIndex("intalniri_grupa_data_uq").on(t.grupaId, t.data),
    index("intalniri_data_idx").on(t.data),
  ],
);

/** Starea unui membru la o întâlnire. */
export const prezente = sqliteTable(
  "prezente",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    intalnireId: integer("intalnire_id")
      .notNull()
      .references(() => intalniri.id, { onDelete: "cascade" }),
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    /** prezent | absent | motivat (a anunțat că lipsește) */
    stare: text("stare", { enum: ["prezent", "absent", "motivat"] }).notNull(),
    /**
     * Când i s-a scris unui părinte că a lipsit fără să anunțe, și cine a
     * scris - ca doi lideri să nu trimită același mesaj.
     */
    parinteAnuntatLa: integer("parinte_anuntat_la", { mode: "timestamp" }),
    parinteAnuntatDeId: integer("parinte_anuntat_de_id").references(
      () => lideri.id,
      { onDelete: "set null" },
    ),
  },
  (t) => [
    uniqueIndex("prezente_intalnire_membru_uq").on(t.intalnireId, t.membruId),
    index("prezente_membru_idx").on(t.membruId),
  ],
);

/** Note despre un pulsist (rugăciune, situații, follow-up). */
export const noteMembru = sqliteTable(
  "note_membru",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    autorId: integer("autor_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [index("note_membru_membru_idx").on(t.membruId)],
);

/**
 * Delegare: liderul `liderId` poate face prezența la grupa `grupaId`
 * în intervalul [deLa, panaLa] (date AAAA-LL-ZZ, inclusiv).
 */
export const delegari = sqliteTable(
  "delegari",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    grupaId: integer("grupa_id")
      .notNull()
      .references(() => grupe.id, { onDelete: "cascade" }),
    liderId: integer("lider_id")
      .notNull()
      .references(() => lideri.id, { onDelete: "cascade" }),
    deLa: text("de_la").notNull(),
    panaLa: text("pana_la").notNull(),
    motiv: text("motiv"),
    creatDeId: integer("creat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    anulata: integer("anulata", { mode: "boolean" }).notNull().default(false),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    index("delegari_lider_idx").on(t.liderId),
    index("delegari_grupa_idx").on(t.grupaId),
  ],
);

/** Jurnal: cine, ce și când a modificat. */
export const audit = sqliteTable(
  "audit",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liderId: integer("lider_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    actiune: text("actiune").notNull(),
    detalii: text("detalii"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [index("audit_creat_idx").on(t.creatLa)],
);

/** Încercări de autentificare - pentru limitarea atacurilor automate. */
export const incercariLogin = sqliteTable(
  "incercari_login",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Hash al IP-ului sau al codului public încercat (nu păstrăm IP-uri în clar). */
    cheie: text("cheie").notNull(),
    reusita: integer("reusita", { mode: "boolean" }).notNull().default(false),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [index("incercari_cheie_idx").on(t.cheie, t.creatLa)],
);

/**
 * Echipele de slujire (Laudă, Media, Protocol, Copii...).
 * Aici sunt pulsiștii implicați pe termen lung într-o slujire.
 *
 * Cine o coordonează nu e aici, ci în `lideriEchipe`: o slujire e ținută de
 * obicei de mai mulți, iar dacă am ține minte doar unul, ceilalți n-ar afla
 * de programări și n-ar putea face prezența.
 */
export const echipeSlujire = sqliteTable("echipe_slujire", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nume: text("nume").notNull(),
  descriere: text("descriere"),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
  creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
});

/**
 * Legătura mulți-la-mulți lider - loc de slujire.
 *
 * Aceiași lideri primesc anunțurile despre programările slujirii și pot face
 * prezența la ea, exact ca liderii unei grupe la grupa lor.
 */
export const lideriEchipe = sqliteTable(
  "lideri_echipe",
  {
    liderId: integer("lider_id")
      .notNull()
      .references(() => lideri.id, { onDelete: "cascade" }),
    echipaId: integer("echipa_id")
      .notNull()
      .references(() => echipeSlujire.id, { onDelete: "cascade" }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.liderId, t.echipaId] }),
    index("lideri_echipe_echipa_idx").on(t.echipaId),
  ],
);

/** Cine e implicat în ce echipă de slujire. */
export const membriEchipe = sqliteTable(
  "membri_echipe",
  {
    echipaId: integer("echipa_id")
      .notNull()
      .references(() => echipeSlujire.id, { onDelete: "cascade" }),
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    /** Ce face acolo (ex. "chitară", "cameră"). */
    rol: text("rol"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.echipaId, t.membruId] }),
    index("membri_echipe_membru_idx").on(t.membruId),
  ],
);

/**
 * Calendarul slujirilor: la data X slujesc niște grupe mici, o echipă, sau
 * și una și alta (de exemplu două grupe ajută echipa de protocol).
 *
 * Grupele programate stau în `programariGrupe`. La sărbători și la zilele
 * mari slujesc mai multe deodată, iar înainte ar fi trebuit scrisă aceeași
 * slujire de trei ori, cu trei prezențe de completat.
 */
export const programariSlujire = sqliteTable(
  "programari_slujire",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Data în format AAAA-LL-ZZ. */
    data: text("data").notNull(),
    titlu: text("titlu").notNull(),
    detalii: text("detalii"),
    ora: text("ora"),
    locatie: text("locatie"),
    echipaId: integer("echipa_id").references(() => echipeSlujire.id, {
      onDelete: "cascade",
    }),
    creatDeId: integer("creat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),

    /*
      Prezenta la slujire. Programarea e si evenimentul, deci nu mai avem
      nevoie de un tabel de „intalniri" separat: cine a completat si cand
      stau chiar aici. `prezentaMarcataLa` null inseamna „nu s-a facut inca".
    */
    prezentaMarcataDeId: integer("prezenta_marcata_de_id").references(
      () => lideri.id,
      { onDelete: "set null" },
    ),
    prezentaMarcataLa: integer("prezenta_marcata_la", { mode: "timestamp" }),
    prezentaNota: text("prezenta_nota"),
  },
  (t) => [
    index("programari_data_idx").on(t.data),
    index("programari_echipa_idx").on(t.echipaId),
  ],
);

/** Ce grupe mici slujesc la o programare. */
export const programariGrupe = sqliteTable(
  "programari_grupe",
  {
    programareId: integer("programare_id")
      .notNull()
      .references(() => programariSlujire.id, { onDelete: "cascade" }),
    grupaId: integer("grupa_id")
      .notNull()
      .references(() => grupe.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.programareId, t.grupaId] }),
    index("programari_grupe_grupa_idx").on(t.grupaId),
  ],
);

/**
 * Cine a fost prezent la o slujire.
 *
 * E cu totul altceva decât prezența de la grupa mică: acolo se numără cine a
 * venit la întâlnirea săptămânală, aici cine a venit efectiv să slujească.
 * Un pulsist poate lipsi de la grupă și totuși să slujească, sau invers, iar
 * cele două nu trebuie amestecate în statistici.
 *
 * Legarea se face direct de programare (data + titlul + cine slujește), nu de
 * o „întâlnire" separată.
 */
export const prezenteSlujire = sqliteTable(
  "prezente_slujire",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    programareId: integer("programare_id")
      .notNull()
      .references(() => programariSlujire.id, { onDelete: "cascade" }),
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    /** prezent | absent | motivat (a anunțat că nu poate) */
    stare: text("stare", { enum: ["prezent", "absent", "motivat"] }).notNull(),
  },
  (t) => [
    uniqueIndex("prezente_slujire_programare_membru_uq").on(
      t.programareId,
      t.membruId,
    ),
    index("prezente_slujire_membru_idx").on(t.membruId),
  ],
);

/**
 * Planul de citire a Bibliei: ce se citește în fiecare zi.
 *
 * Un singur plan, comun pentru toată lucrarea. Fiecare rând e o zi din
 * calendar; o zi care lipsește (duminică, zi de recuperare) e zi liberă și
 * nu se așteaptă nimic de la nimeni în ziua aia.
 *
 * `carte` e cartea la care e planul în ziua respectivă - scoasă din textul planului
 * la import, sau scrisă de mână în Excel. Din ea se socotește de unde începe
 * cineva care intră mai târziu.
 */
export const planCitire = sqliteTable("plan_citire", {
  /** Data în format AAAA-LL-ZZ. */
  data: text("data").primaryKey(),
  /** Ce se citește, cum e scris în plan (ex. "Ioan 1-2"). */
  portiune: text("portiune").notNull(),
  carte: text("carte").notNull(),
});

/**
 * Cine ce zi din plan a citit.
 *
 * Un rând înseamnă „a citit planul din ziua asta"; lipsa rândului
 * înseamnă că n-a citit-o (sau nu s-a bifat încă). Legătura cu planul e prin
 * dată, nu prin id: dacă planul se reîncarcă, bifele rămân pe zilele lor.
 */
export const citiri = sqliteTable(
  "citiri",
  {
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    data: text("data").notNull(),
    marcatDeId: integer("marcat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.membruId, t.data] }),
    index("citiri_data_idx").on(t.data),
  ],
);

/**
 * Săptămânile de citit completate de liderii unei grupe.
 *
 * Liderul bifează cititul o dată pe săptămână. Până nu l-a completat, o
 * săptămână fără bife nu spune că pulsiștii n-au citit, ci doar că nu s-a
 * întrebat încă - de-aia ținem minte până unde s-a completat, și avansul
 * fiecăruia se socotește doar până acolo.
 */
export const citireSaptamani = sqliteTable(
  "citire_saptamani",
  {
    grupaId: integer("grupa_id")
      .notNull()
      .references(() => grupe.id, { onDelete: "cascade" }),
    /** Lunea săptămânii (AAAA-LL-ZZ). */
    saptamana: text("saptamana").notNull(),
    /** Ultima zi bifată: duminica, sau ziua salvării dacă săptămâna nu s-a încheiat. */
    completatPanaLa: text("completat_pana_la").notNull(),
    marcatDeId: integer("marcat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    actualizatLa: integer("actualizat_la", { mode: "timestamp" })
      .notNull()
      .default(acum),
  },
  (t) => [primaryKey({ columns: [t.grupaId, t.saptamana] })],
);

/**
 * Calendarul lucrării: ce se întâmplă și când.
 *
 * Atenție la nume: tabelul `intalniri` de mai sus e altceva - acolo se ține
 * prezența unei grupe la o dată anume, adică ce s-a întâmplat. Aici e
 * programul pus dinainte de coordonator: „vineri e Puls", „sâmbătă e
 * gamenight".
 *
 * `peGrupeMici` spune dacă în seara aia lucrarea se împarte pe grupe mici.
 * La gamenight nu se împarte, deci n-are rost să aștepte nimeni prezența pe
 * grupe în ziua aia.
 *
 * `doarLideri` e pentru ce nu e al pulsiștilor deloc - o ședință, o pregătire
 * a liderilor. Stă în același calendar, dar la ea nu se face nicio prezență,
 * iar `peGrupeMici` e atunci mereu fals.
 */
export const evenimente = sqliteTable(
  "evenimente",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Data în format AAAA-LL-ZZ. */
    data: text("data").notNull(),
    titlu: text("titlu").notNull(),
    detalii: text("detalii"),
    ora: text("ora"),
    locatie: text("locatie"),
    /** Adevărat dacă în ziua aia se stă pe grupe mici. */
    peGrupeMici: integer("pe_grupe_mici", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Adevărat dacă e o întâlnire doar a liderilor, fără pulsiști. */
    doarLideri: integer("doar_lideri", { mode: "boolean" })
      .notNull()
      .default(false),
    creatDeId: integer("creat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [index("evenimente_data_idx").on(t.data)],
);

/**
 * Cine a venit la o întâlnire cu toți (gamenight, o seară de rugăciune...).
 *
 * E a treia prezență din aplicație, separată de celelalte două: aici nu se
 * stă pe grupe, deci nu e a niciunei grupe, ci a întâlnirii din calendar.
 * Pe listă sunt toți pulsiștii, iar un rând înseamnă „a venit". Lipsa
 * rândului înseamnă că n-a venit - la o sută de oameni nu se bifează fiecare
 * absent în parte.
 *
 * Bifele se scriu una câte una, pe loc, nu cu o foaie salvată la sfârșit: la
 * ușă bifează de obicei mai mulți lideri deodată, fiecare de pe telefonul
 * lui, iar bifele lor trebuie să se adune, nu să se calce una pe alta.
 * `marcatDeId` spune cine a pus fiecare bifă.
 */
export const prezenteEveniment = sqliteTable(
  "prezente_eveniment",
  {
    evenimentId: integer("eveniment_id")
      .notNull()
      .references(() => evenimente.id, { onDelete: "cascade" }),
    membruId: integer("membru_id")
      .notNull()
      .references(() => membri.id, { onDelete: "cascade" }),
    marcatDeId: integer("marcat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    primaryKey({ columns: [t.evenimentId, t.membruId] }),
    index("prezente_eveniment_membru_idx").on(t.membruId),
  ],
);

/**
 * Formularele noastre: înscrierea la un eveniment, feedback, orice întrebare.
 *
 * Au luat locul formularelor Google. Oricine are linkul le poate completa,
 * fără cont; de-aia `cod` e la întâmplare și nu se poate ghici.
 *
 * Întrebările stau ca JSON (vezi `lib/formulare/tipuri.ts`), nu într-un tabel
 * al lor: se citesc și se scriu mereu toate odată, în ordine, iar niciodată
 * n-avem de căutat o întrebare printre formulare.
 */
export const formulare = sqliteTable(
  "formulare",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Partea din adresă: /f/<cod>. */
    cod: text("cod").notNull(),
    titlu: text("titlu").notNull(),
    descriere: text("descriere"),
    /** Poza de sus (vezi `imaginiFormular`). */
    imagineId: text("imagine_id"),
    /**
     *  - "ciorna"  = încă se lucrează la el, linkul nu merge;
     *  - "deschis" = primește răspunsuri;
     *  - "inchis"  = linkul merge, dar spune că s-a închis.
     */
    stare: text("stare", { enum: ["ciorna", "deschis", "inchis"] })
      .notNull()
      .default("ciorna"),
    /** JSON: `Intrebare[]`. */
    intrebari: text("intrebari").notNull(),
    /** Un singur răspuns de persoană. */
    unSingurRaspuns: integer("un_singur_raspuns", { mode: "boolean" })
      .notNull()
      .default(true),
    /** Când se închide singur, ora României: AAAA-LL-ZZTHH:MM. */
    inchideLa: text("inchide_la"),
    /** Câte persoane încap, cu tot cu însoțitori. Gol = oricâte. */
    locuri: integer("locuri"),
    mesajFinal: text("mesaj_final"),
    /** Ce citește cine ajunge după ce s-a închis. Gol = textul obișnuit. */
    mesajInchis: text("mesaj_inchis"),
    /** Butonul de la final - de obicei linkul comunității de WhatsApp. */
    butonText: text("buton_text"),
    butonLink: text("buton_link"),
    /**
     * Doar la înscrierea la Puls: grupurile de WhatsApp ale părinților, unul
     * pentru cei din Harvest și unul pentru ceilalți. Pleacă din aplicație
     * abia după ce s-a trimis înscrierea, și doar cel potrivit.
     */
    grupHarvest: text("grup_harvest"),
    grupAltii: text("grup_altii"),
    /** Întâlnirea din calendar pentru care e formularul, dacă e una. */
    evenimentId: integer("eveniment_id").references(() => evenimente.id, {
      onDelete: "set null",
    }),
    /**
     * Prezența la întâlnirea lui se face pe cei înscriși aici, nu pe toată
     * lista. Nu la orice formular al unei întâlniri: la feedback răspund abia
     * după, și doar o parte.
     */
    prezentaDupaInscrieri: integer("prezenta_dupa_inscrieri", { mode: "boolean" })
      .notNull()
      .default(false),
    creatDeId: integer("creat_de_id").references(() => lideri.id, {
      onDelete: "set null",
    }),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    uniqueIndex("formulare_cod_uq").on(t.cod),
    index("formulare_eveniment_idx").on(t.evenimentId),
  ],
);

/**
 * Pozele formularelor, micșorate în browser înainte să ajungă aici.
 *
 * `id` e amprenta conținutului: un formular copiat folosește aceeași poză,
 * iar browserul o poate ține minte la nesfârșit.
 */
export const imaginiFormular = sqliteTable("imagini_formular", {
  id: text("id").primaryKey(),
  /** JPEG, în base64. */
  date: text("date").notNull(),
  creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
});

/** Un formular trimis. Cine sunt oamenii din el stă în `persoaneRaspuns`. */
export const raspunsuri = sqliteTable(
  "raspunsuri",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    formularId: integer("formular_id")
      .notNull()
      .references(() => formulare.id, { onDelete: "cascade" }),
    /** JSON: id-ul întrebării -> răspunsul. */
    valori: text("valori").notNull(),
    /**
     * Amprenta cheii din telefonul celui care a trimis. Cu ea își poate
     * modifica răspunsul; cheia în clar stă doar la el.
     */
    cheieHash: text("cheie_hash").notNull(),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
    modificatLa: integer("modificat_la", { mode: "timestamp" }),
    /**
     * Doar la înscrierea la Puls: când a trecut un coordonator datele pe fișă
     * și care e fișa. Dacă părintele modifică ceva după aceea, înscrierea se
     * arată din nou.
     */
    primitLa: integer("primit_la", { mode: "timestamp" }),
    membruId: integer("membru_id").references(() => membri.id, {
      onDelete: "set null",
    }),
    /** Când a deschis părintele invitația în grup sau i-a trimis-o cineva. */
    invitatLa: integer("invitat_la", { mode: "timestamp" }),
  },
  (t) => [index("raspunsuri_formular_idx").on(t.formularId, t.creatLa)],
);

/**
 * Oamenii dintr-un răspuns: cine s-a ales de pe listă, cine și-a scris numele
 * și cine vine cu ei.
 *
 * Fiecare e un rând al lui, nu o listă în JSON: așa baza de date însăși
 * oprește al doilea răspuns al aceluiași om (`cheie`), chiar dacă doi frați
 * apasă „Trimite" în aceeași clipă.
 */
export const persoaneRaspuns = sqliteTable(
  "persoane_raspuns",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    raspunsId: integer("raspuns_id")
      .notNull()
      .references(() => raspunsuri.id, { onDelete: "cascade" }),
    formularId: integer("formular_id")
      .notNull()
      .references(() => formulare.id, { onDelete: "cascade" }),
    /**
     *  - "pulsist"   = legat de o fișă (`membruId`);
     *  - "nou"       = nu s-a găsit pe listă și și-a scris numele;
     *  - "insotitor" = vine cu ei, dar nu e la Puls.
     */
    fel: text("fel", { enum: ["pulsist", "nou", "insotitor"] }).notNull(),
    membruId: integer("membru_id").references(() => membri.id, {
      onDelete: "cascade",
    }),
    nume: text("nume").notNull(),
    clasa: integer("clasa"),
    telefon: text("telefon"),
    /** Doar la însoțitori: adult sau copil. */
    adult: integer("adult", { mode: "boolean" }).notNull().default(false),
    /** Fișa cu care seamănă numele scris, de confirmat de un coordonator. */
    seamanaCuId: integer("seamana_cu_id").references(() => membri.id, {
      onDelete: "set null",
    }),
    /** Un coordonator a hotărât că numele scris rămâne așa, fără fișă. */
    lamurit: integer("lamurit", { mode: "boolean" }).notNull().default(false),
    /**
     * Ce nu se poate repeta într-un formular: „m:12" sau „n:ana pop". Gol la
     * însoțitori și la formularele care primesc mai multe răspunsuri.
     */
    cheie: text("cheie"),
  },
  (t) => [
    uniqueIndex("persoane_raspuns_cheie_uq").on(t.formularId, t.cheie),
    index("persoane_raspuns_raspuns_idx").on(t.raspunsId),
    index("persoane_raspuns_membru_idx").on(t.membruId),
  ],
);

/**
 * Notificările liderilor.
 *
 * Se generează o dată pe zi (vezi `/api/cron/notificari`), se văd în aplicație
 * și, dacă liderul și-a pus adresa de email, pleacă și pe email.
 * `cheie` e unică per lider, ca aceeași veste să nu fie anunțată de două ori.
 */
export const notificari = sqliteTable(
  "notificari",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liderId: integer("lider_id")
      .notNull()
      .references(() => lideri.id, { onDelete: "cascade" }),
    tip: text("tip", {
      enum: ["zi_nastere", "slujire", "prezenta", "rezumat", "citire"],
    }).notNull(),
    /** Cheie de dedublare, ex. "zi_nastere:2026:12". */
    cheie: text("cheie").notNull(),
    titlu: text("titlu").notNull(),
    mesaj: text("mesaj").notNull(),
    /** Unde duce notificarea în aplicație (ex. "/membri/12"). */
    link: text("link"),
    citita: integer("citita", { mode: "boolean" }).notNull().default(false),
    /** Când a plecat pe email (null = încă n-a plecat). */
    trimisaLa: integer("trimisa_la", { mode: "timestamp" }),
    /** Când a ajuns pe telefon, ca notificare de sistem. */
    pushTrimisLa: integer("push_trimis_la", { mode: "timestamp" }),
    /** Motivul pentru care nu a plecat, dacă e cazul. */
    eroareTrimitere: text("eroare_trimitere"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
  },
  (t) => [
    uniqueIndex("notificari_lider_cheie_uq").on(t.liderId, t.cheie),
    index("notificari_lider_idx").on(t.liderId, t.creatLa),
  ],
);

/**
 * Telefoanele pe care liderul vrea notificări.
 *
 * Un lider poate avea mai multe: telefonul și laptopul, de exemplu. Fiecare
 * abonament e legat de un browser anume, prin `endpoint` (adresa la care
 * Google/Apple/Mozilla livrează mesajul). Dacă omul șterge aplicația sau
 * refuză notificările, adresa moare, iar noi ștergem rândul la prima
 * încercare eșuată.
 */
export const abonamentePush = sqliteTable(
  "abonamente_push",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    liderId: integer("lider_id")
      .notNull()
      .references(() => lideri.id, { onDelete: "cascade" }),
    /** Adresa serviciului de livrare. Unică - un browser, un abonament. */
    endpoint: text("endpoint").notNull(),
    /** Cheile de criptare ale browserului; fără ele mesajul nu poate fi citit. */
    cheieP256dh: text("cheie_p256dh").notNull(),
    cheieAuth: text("cheie_auth").notNull(),
    /** Ca liderul să recunoască de pe ce telefon e, când are mai multe. */
    descriere: text("descriere"),
    creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
    ultimaFolosire: integer("ultima_folosire", { mode: "timestamp" }),
  },
  (t) => [
    uniqueIndex("abonamente_push_endpoint_uq").on(t.endpoint),
    index("abonamente_push_lider_idx").on(t.liderId),
  ],
);

/**
 * Anii bisericești încheiați.
 *
 * La închiderea unui an se face o fotografie a lui: statisticile, cititul,
 * lista pulsiștilor cu grupele de atunci, liderii grupelor și planul de citire.
 * Se păstrează în `date`, ca JSON, așa cum erau în ziua închiderii - după aia
 * oamenii se mută, urcă o clasă sau pleacă, dar anul rămâne cum a fost.
 */
export const aniArhivati = sqliteTable("ani_arhivati", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Ex. "2025-2026". */
  nume: text("nume").notNull(),
  deLa: text("de_la").notNull(),
  panaLa: text("pana_la").notNull(),
  /** Fotografia anului (vezi `lib/arhiva.ts`). */
  date: text("date").notNull(),
  creatDeId: integer("creat_de_id").references(() => lideri.id, {
    onDelete: "set null",
  }),
  creatLa: integer("creat_la", { mode: "timestamp" }).notNull().default(acum),
});

/**
 * Lucrurile care se potrivesc o dată, pentru toată lucrarea: deocamdată
 * mesajul către părinții absenților. Ce lipsește de aici are valoarea din cod.
 */
export const setariAplicatie = sqliteTable("setari_aplicatie", {
  cheie: text("cheie").primaryKey(),
  valoare: text("valoare").notNull(),
});

export type Lider = typeof lideri.$inferSelect;
export type Grupa = typeof grupe.$inferSelect;
export type Membru = typeof membri.$inferSelect;
/** De unde vine pulsistul: de la noi, de la altă biserică sau de nicăieri. */
export type Biserica = NonNullable<Membru["biserica"]>;
export type Intalnire = typeof intalniri.$inferSelect;
export type Prezenta = typeof prezente.$inferSelect;
export type NotaMembru = typeof noteMembru.$inferSelect;
export type Delegare = typeof delegari.$inferSelect;
export type StarePrezenta = Prezenta["stare"];
export type EchipaSlujire = typeof echipeSlujire.$inferSelect;
export type ProgramareSlujire = typeof programariSlujire.$inferSelect;
export type PrezentaSlujire = typeof prezenteSlujire.$inferSelect;
export type Eveniment = typeof evenimente.$inferSelect;
export type Formular = typeof formulare.$inferSelect;
export type Raspuns = typeof raspunsuri.$inferSelect;
export type PersoanaRaspuns = typeof persoaneRaspuns.$inferSelect;
export type Notificare = typeof notificari.$inferSelect;
export type AbonamentPush = typeof abonamentePush.$inferSelect;
export type TipNotificare = Notificare["tip"];
export type ZiPlanCitire = typeof planCitire.$inferSelect;
