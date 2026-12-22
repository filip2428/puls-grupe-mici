/**
 * `npm run db:migrate`        - baza de pe calculatorul tău (din .env.local)
 * `npm run db:migrate:prod`   - baza din producție (din .env.productie)
 *
 * Aplică migrările din folderul ./drizzle și spune dinainte care sunt noi.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { createClient } from "@libsql/client";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const FISIER_PRODUCTIE = ".env.productie";
const MIGRARI = "./drizzle";

type Baza = { url: string; authToken?: string };

/**
 * Datele producției se citesc din fișierul lor și numai de acolo. Un
 * `$env:DATABASE_URL` rămas în fereastră ar bate fișierul dacă l-am încărca
 * cu `--env-file`, iar comanda ar migra altă bază decât cea pe care o scrie.
 */
function bazaDinProductie(): Baza {
  if (!existsSync(FISIER_PRODUCTIE)) {
    throw new Error(
      `Lipsește ${FISIER_PRODUCTIE}. Fă-l lângă .env.local, cu DATABASE_URL și DATABASE_AUTH_TOKEN din Turso.`,
    );
  }

  const env = parseEnv(readFileSync(FISIER_PRODUCTIE, "utf8"));
  const url = env.DATABASE_URL?.trim();
  const authToken = env.DATABASE_AUTH_TOKEN?.trim();

  if (!url || !authToken) {
    throw new Error(
      `Completează DATABASE_URL și DATABASE_AUTH_TOKEN în ${FISIER_PRODUCTIE}.`,
    );
  }
  if (!/^(libsql|https):\/\//.test(url)) {
    throw new Error(
      `DATABASE_URL din ${FISIER_PRODUCTIE} trebuie să înceapă cu libsql:// - altfel nu e baza din producție.`,
    );
  }
  return { url, authToken };
}

function bazaObisnuita(): Baza {
  return {
    url: process.env.DATABASE_URL ?? "file:./local.db",
    authToken: process.env.DATABASE_AUTH_TOKEN,
  };
}

/** Migrările care nu sunt încă în bază, după aceeași regulă ca drizzle. */
async function migrariNoi(db: ReturnType<typeof drizzle>): Promise<string[]> {
  const jurnal = JSON.parse(
    readFileSync(`${MIGRARI}/meta/_journal.json`, "utf8"),
  ) as { entries: { tag: string; when: number }[] };

  // Pe o bază goală tabelul ăsta nu există încă: atunci toate sunt noi.
  const [tabel] = await db.values(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'`,
  );
  const [ultima] = tabel
    ? await db.values<[number | null]>(
        sql`SELECT max(created_at) FROM __drizzle_migrations`,
      )
    : [];
  const panaLa = Number(ultima?.[0] ?? 0);

  return jurnal.entries.filter((m) => m.when > panaLa).map((m) => m.tag);
}

async function main() {
  const productie = process.argv.includes("--productie");
  const { url, authToken } = productie ? bazaDinProductie() : bazaObisnuita();
  console.log(`Migrez baza ${productie ? "din PRODUCȚIE" : "de date"}: ${url}`);

  const client = createClient({ url, authToken });
  try {
    const db = drizzle(client);

    const noi = await migrariNoi(db);
    if (noi.length === 0) {
      console.log("Nu e nimic de aplicat: baza e la zi.");
      return;
    }
    console.log(`De aplicat: ${noi.join(", ")}`);

    await migrate(db, { migrationsFolder: MIGRARI });
    console.log("Migrările au fost aplicate.");
  } finally {
    client.close();
  }
}

main().catch((eroare) => {
  console.error(eroare instanceof Error ? eroare.message : eroare);
  if (eroare instanceof Error && eroare.cause) console.error(eroare.cause);
  process.exit(1);
});
