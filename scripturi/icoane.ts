/**
 * Generează icoanele aplicației, pornind de la logo-ul din `app/icon.svg`.
 *
 * Rulezi `npm run icoane` doar dacă schimbi logo-ul. Fișierele rezultate se
 * pun în git, ca să nu fie nevoie de `sharp` la construirea aplicației.
 *
 * De ce mai multe variante:
 *  - Android cere PNG (192 și 512) și, separat, o variantă „maskable”: sistemul
 *    o taie în ce formă vrea el (cerc, pătrat rotunjit), deci fundalul trebuie
 *    să meargă până la margine;
 *  - iOS ignoră SVG-ul și rotunjește el colțurile, deci îi dăm un pătrat plin;
 *  - notificările pe Android folosesc o „insignă” mică, doar alb pe transparent.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const PORTOCALIU = "#fe741f";
const MARO = "#2e2015";

/** Litera P din logo-ul Puls, cu tăietura ei, așezată în caroiajul de 512×512. */
const LITERA =
  "M69 13.5C68 14 67.5 15 67 16.5C67 17.5 66.5 19 66 20C66 21 65.5 23 65 24.5C65 26 64 28 64 29.5C63.5 30.5 63 32 63 33C63 33.5 62.5 35.5 62 37C61.5 38.5 61 40 61 41C61 42 60.5 43.5 60 45C59.5 46.5 59 48 59 49C59 50 58.5 51.5 58 53C57.5 54.5 57 56 57 57C57 58 56.5 59.5 56 61C55.5 62.5 55 64 55 65C55 65.5 54.5 67.5 54 69.5C53 73 51.5 78 51 82C50.5 84 50 85.5 49.5 86.5C49.5 87 49 88.5 48.5 90C48.5 91.5 48 93.5 47.5 94C47.5 95 47 97 46.5 98.5C46.5 100.5 46 102 46 102.5C45 104.5 59 114 63.5 114C65 114 69.5 116.5 69.5 117.5C69 118 64.5 120 56 122.5C55 123 52.5 124 51.5 124.5C50 125 47.5 125.5 46.5 126C45 126.5 43 127 42 127.5C41 128 39 128.5 38 129C36.5 129 35 130 34 130C33 130.5 32 131 31.5 131C31 131 29 132 26.5 133C24 134 20.5 135.5 19 136C2 142.5 0.5 147.5 14 149.5C16 149.5 18 150.5 19 150.5C20 151 21.5 151.5 22.5 151.5C29.5 151.5 33.5 155.5 31 160.5C30.5 162 30 163.5 30 164.5C30 165.5 29.5 167.5 29 168.5C28.5 170 28 171.5 28 172.5C28 173.5 27.5 175.5 27 176.5C26.5 178 26 179.5 26 180.5C26 181.5 25.5 183.5 25 184.5C24.5 186 24 187.5 24 188.5C24 189.5 23.5 191.5 23 193C22.5 194 22 196.5 22 197.5C21.5 199 21 200.5 21 201.5C20.5 202.5 20 203.5 20 204.5C20 205 19.5 207 19 208.5C17.5 213 15 212.5 50 213L81 213 82.5 212C83 211 83.5 210 83.5 209C83.5 208 84 206 84.5 204.5C85 203 85.5 201.5 85.5 200.5C85.5 199.5 86 198 86.5 196.5C87 195 87.5 193.5 87.5 192.5C87.5 191.5 88 190 88.5 188.5C89 187 89.5 185.5 89.5 184.5C89.5 183.5 90 182 90.5 180.5C91 179 91.5 177 91.5 176.5C91.5 175.5 92 174 92.5 173C92.5 171.5 93.5 169.5 93.5 168C95 159.5 95 159.5 114 159.5C125.5 159 129.5 159 130.5 158.5C131.5 158 135 157.5 142 157.5L152 157 154 156C157.5 153.5 157 151.5 153.5 149.5C146 146 151.5 140.5 164.5 139C165.5 138.5 167 138 168 138C171 136.5 176.5 135 177.5 135C178 135 180 134.5 181.5 134C183 133.5 185 133 185.5 133C186.5 133 188 132.5 189.5 132C190.5 132 192.5 131 194.5 131C196 130.5 198 130 198.5 130C199 129.5 201 129 203 129C205 128.5 207.5 128 209 127.5C210.5 127 212.5 126.5 213.5 126.5C214 126.5 216 126 217.5 125.5C219 125 220.5 124.5 221.5 124.5C222.5 124.5 224 124 225 123.5C226 123.5 228 122.5 229.5 122.5C234 122 237.5 119 236.5 117C236.5 116.5 232 113.5 226 110.5C213 104 212 103.5 214 100C214.5 99.5 215 97 215 95C215.5 93 216 90 216 89C217.5 86 217.5 68.5 216.5 65.5C216 64.5 215.5 62.5 215 61C214 55.5 210 45.5 207 41.5C206.5 40.5 205 39 205 38C204 36.5 195.5 28 194.5 28C194.5 28 193.5 27.5 192 26.5C190 24.5 177 18.5 174.5 17.5C173.5 17.5 172 17 171.5 17C171 16.5 169 16 167.5 16C166 15.5 164.5 15 163.5 14.5C162 14.5 159 14 155 13.5C151.5 13.5 148 13 147 12.5C145.5 12 137.5 12 107.5 12L70.5 12 69 13.5M120 67.5C119 68.5 116.5 74.5 116.5 77C116.5 77.5 116 79 115.5 80.5C115.5 81.5 114.5 83.5 114.5 85.5C114 87 113.5 89 113.5 89.5C113 90 112.5 92 112.5 93.5C112 95 111.5 97 111 97.5C111 98.5 110.5 100 110 101.5C110 103 109.5 105 109 105.5C108.5 107.5 108.5 108.5 109.5 109.5C110.5 111 123.5 111 127 109.5C128.5 109 130.5 108.5 131.5 108.5C132 108.5 133.5 108 135 107.5C136 107 137.5 106.5 138.5 106.5C157 103 154.5 70.5 136 68.5C134 68.5 131.5 68 130.5 67.5C128.5 67 121 67 120 67.5";

/** Litera la mărimea cerută: `parte` = cât din lățimea icoanei ocupă. */
function litera(parte: number, culoare: string): string {
  const scara = (512 * parte) / 237;
  const x = 256 - 119 * scara;
  const y = 256 - 112.5 * scara;
  return `<path transform="translate(${x} ${y}) scale(${scara})" d="${LITERA}" fill="${culoare}" fill-rule="evenodd"/>`;
}

/** Logo pe fundal plin, cu colțuri rotunjite sau drepte, după caz. */
function logo({ rotunjit }: { rotunjit: boolean }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512"${rotunjit ? ' rx="112"' : ""} fill="${PORTOCALIU}"/>
  ${litera(rotunjit ? 0.72 : 0.6, MARO)}
</svg>`;
}

/** Insigna pentru notificări: Android păstrează doar forma, nu și culorile. */
const INSIGNA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${litera(0.94, "#ffffff")}
</svg>`;

const radacina = path.join(import.meta.dirname, "..");
const inPublic = (nume: string) => path.join(radacina, "public", nume);

const deFacut: { sursa: string; catre: string; latura: number }[] = [
  // Android / manifest.
  { sursa: logo({ rotunjit: true }), catre: inPublic("icon-192.png"), latura: 192 },
  { sursa: logo({ rotunjit: true }), catre: inPublic("icon-512.png"), latura: 512 },
  // „Maskable”: fundalul merge până în colț, sistemul decupează cum vrea.
  {
    sursa: logo({ rotunjit: false }),
    catre: inPublic("icon-maskable-512.png"),
    latura: 512,
  },
  // iOS: pătrat plin, fără colțuri rotunjite (le face el).
  {
    sursa: logo({ rotunjit: false }),
    catre: path.join(radacina, "app", "apple-icon.png"),
    latura: 180,
  },
  // Insigna din bara de notificări.
  { sursa: INSIGNA, catre: inPublic("badge.png"), latura: 96 },
];

async function main() {
  await mkdir(path.join(radacina, "public"), { recursive: true });

  for (const { sursa, catre, latura } of deFacut) {
    const png = await sharp(Buffer.from(sursa))
      .resize(latura, latura)
      .png({ compressionLevel: 9 })
      .toBuffer();
    await writeFile(catre, png);
    console.log(`${path.relative(radacina, catre)} - ${latura}px, ${png.length} bytes`);
  }
}

main();
