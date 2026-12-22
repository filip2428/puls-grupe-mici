"use server";

import { revalidatePath } from "next/cache";

import { MESAJ_IMPLICIT, MESAJ_MAXIM } from "@/lib/anunt-parinti";
import { scrieAudit } from "@/lib/audit";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { pastreazaMesajulDeAbsenta } from "@/lib/interogari/anunt-parinti";

export async function salveazaMesajul(
  mesaj: string,
): Promise<{ eroare?: string; reusit?: boolean }> {
  const admin = await ceruteAdmin();
  const curat = String(mesaj).trim();
  if (curat.length > MESAJ_MAXIM) return { eroare: "Mesajul e prea lung." };
  if (curat && !curat.includes("{copil}")) {
    return { eroare: "Pune {copil} undeva în mesaj, ca părintele să știe despre cine e." };
  }
  // Gol sau neschimbat: rămâne mesajul de la început.
  await pastreazaMesajulDeAbsenta(!curat || curat === MESAJ_IMPLICIT ? null : curat);
  await scrieAudit(admin.id, "mesaj-absenta:schimbat", {});
  revalidatePath("/admin/mesaj-parinti");
  return { reusit: true };
}
