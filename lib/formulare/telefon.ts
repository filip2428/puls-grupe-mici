import "server-only";

import { createHmac } from "node:crypto";

import { cookies } from "next/headers";

import { secretulAplicatiei } from "@/lib/auth/secret";
import { cheieNoua } from "@/lib/interogari/formulare";

/**
 * Cum recunoaștem telefonul de pe care s-a trimis un răspuns.
 *
 * O cheie la întâmplare, ținută într-un cookie. Nu spune cine e omul și nu-l
 * leagă de nimic; doar îi dă voie să-și corecteze propriul răspuns.
 */

const NUME_COOKIE = "puls_formulare";
const UN_AN = 365 * 24 * 60 * 60;

/**
 * În baza de date ajunge doar amprenta, alta la fiecare formular: din ea nu
 * se poate afla că două răspunsuri la formulare diferite vin de pe același
 * telefon.
 */
function amprenta(cheie: string, formularId: number): string {
  return createHmac("sha256", secretulAplicatiei())
    .update(`formular:${formularId}:${cheie}`)
    .digest("base64url");
}

/** Amprenta telefonului, dacă a mai trimis vreun formular. */
export async function amprentaTelefonului(formularId: number): Promise<string | null> {
  const cheie = (await cookies()).get(NUME_COOKIE)?.value;
  return cheie ? amprenta(cheie, formularId) : null;
}

/** La fel, dar îi dă telefonului o cheie dacă n-are. Doar din acțiuni. */
export async function amprentaSauNoua(formularId: number): Promise<string> {
  const dulap = await cookies();
  let cheie = dulap.get(NUME_COOKIE)?.value;
  if (!cheie || cheie.length < 32) cheie = cheieNoua();
  dulap.set(NUME_COOKIE, cheie, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/f",
    maxAge: UN_AN,
  });
  return amprenta(cheie, formularId);
}
