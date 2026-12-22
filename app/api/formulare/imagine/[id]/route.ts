import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { imaginiFormular } from "@/lib/db/schema";

/**
 * Poza de sus a unui formular. Publică, fiindcă și formularul e public.
 *
 * Adresa e amprenta pozei: altă poză, altă adresă. De-aia browserul o poate
 * ține minte la nesfârșit, fără să mai întrebe.
 */
export async function GET(
  _cerere: Request,
  ctx: RouteContext<"/api/formulare/imagine/[id]">,
) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 404 });

  const [poza] = await db
    .select({ date: imaginiFormular.date })
    .from(imaginiFormular)
    .where(eq(imaginiFormular.id, id));
  if (!poza) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(Buffer.from(poza.date, "base64")), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
