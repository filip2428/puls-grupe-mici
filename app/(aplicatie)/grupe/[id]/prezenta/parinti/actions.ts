"use server";

import { revalidatePath } from "next/cache";

import { scrieAudit } from "@/lib/audit";
import { ceruteLider } from "@/lib/auth/sesiune";
import { verificaAccesGrupa } from "@/lib/interogari/acces";
import { noteazaParinteleAnuntat } from "@/lib/interogari/anunt-parinti";
import { esteDataValida } from "@/lib/util/date";

/**
 * Notează că liderul i-a scris unui părinte (sau că, de fapt, nu).
 *
 * Mesajul pleacă din telefonul lui, deci noi știm doar că a deschis WhatsApp;
 * de-aia nota se poate și scoate.
 */
export async function noteazaAnuntat(
  grupaId: number,
  data: string,
  membruId: number,
  anuntat: boolean,
): Promise<{ eroare?: string }> {
  const lider = await ceruteLider();
  if (!Number.isInteger(membruId) || !esteDataValida(data)) {
    return { eroare: "Date invalide." };
  }
  const acces = await verificaAccesGrupa(lider, grupaId);
  if (!acces.permis) return { eroare: "Nu mai ai acces la grupa asta." };

  const { gasit, primul } = await noteazaParinteleAnuntat({
    grupaId,
    data,
    membruId,
    liderId: anuntat ? lider.id : null,
  });
  if (!gasit) return { eroare: "Între timp nu mai e trecut absent. Reîncarcă pagina." };

  // O dată pe seară, nu la fiecare părinte: cine a scris stă lângă fiecare bifă.
  if (primul) {
    await scrieAudit(lider.id, "prezenta:parinti-anuntati", { grupaId, data });
  }
  revalidatePath(`/grupe/${grupaId}/prezenta`, "layout");
  return {};
}
