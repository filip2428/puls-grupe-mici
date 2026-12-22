import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { FormularPublic } from "@/componente/formular/FormularPublic";
import { sesiuneCurenta } from "@/lib/auth/sesiune";
import { amprentaTelefonului } from "@/lib/formulare/telefon";
import {
  catePersoane,
  esteInchis,
  formularulDupaCod,
  grupelePublice,
  intrebarileLui,
  alegerileCuLimita,
  raspunsurileTelefonului,
} from "@/lib/interogari/formulare";
import { cuInvitatiile } from "@/lib/interogari/inscrieri";

const iaFormularul = cache(formularulDupaCod);

/** Ce se vede când linkul e trimis pe WhatsApp. */
export async function generateMetadata({
  params,
}: PageProps<"/f/[cod]">): Promise<Metadata> {
  const f = await iaFormularul((await params).cod);
  if (!f || f.stare === "ciorna") return { title: "Formular · Puls" };
  const descriere = f.descriere?.replace(/\s+/g, " ").slice(0, 160) || "Lucrarea cu tineri Puls";
  return {
    title: `${f.titlu} · Puls`,
    description: descriere,
    openGraph: {
      title: f.titlu,
      description: descriere,
      siteName: "Puls",
      locale: "ro_RO",
      type: "website",
      images: f.imagineId ? [`/api/formulare/imagine/${f.imagineId}`] : undefined,
    },
  };
}

export const viewport: Viewport = { themeColor: "#6ed0d3" };

/**
 * Pagina publică a unui formular. Stă în afara aplicației: fără cont, fără
 * bara de jos, fără nimic în afară de formular.
 */
export default async function PaginaFormularPublic({ params }: PageProps<"/f/[cod]">) {
  const f = await iaFormularul((await params).cod);
  if (!f) notFound();

  const ciorna = f.stare === "ciorna";
  if (ciorna && (await sesiuneCurenta())?.rol !== "admin") notFound();

  const inchis = !ciorna && esteInchis(f);
  const intrebari = intrebarileLui(f);
  const amprenta = await amprentaTelefonului(f.id);

  const cereGrupele = intrebari.some((i) => i.tip === "cine" || i.tip === "grupa");

  const [grupe, aleMele, ocupate, luate] = await Promise.all([
    !inchis && cereGrupele ? grupelePublice() : [],
    amprenta ? raspunsurileTelefonului(f.id, amprenta) : [],
    f.locuri !== null ? catePersoane(f.id) : 0,
    inchis ? {} : alegerileCuLimita(f.id, intrebari),
  ]);

  return (
    <main data-sus={ciorna ? "maro" : "turcoaz"} className="flex min-h-dvh flex-col">
      {ciorna && (
        <p className="bg-maro px-4 py-2 text-center text-sm font-bold text-piersica">
          Previzualizare. Linkul merge pentru ceilalți după ce deschizi formularul.
        </p>
      )}
      <FormularPublic
        formular={{
          cod: f.cod,
          titlu: f.titlu,
          descriere: f.descriere ?? "",
          imagineId: f.imagineId,
          intrebari,
          mesajFinal: f.mesajFinal ?? "",
          mesajInchis: f.mesajInchis ?? "",
          butonText: f.butonText ?? "",
          butonLink: f.butonLink ?? "",
          luate,
        }}
        grupe={grupe}
        aleMele={cuInvitatiile(f, aleMele)}
        locuriRamase={f.locuri !== null ? Math.max(0, f.locuri - ocupate) : null}
        inchis={inchis}
        previzualizare={ciorna}
      />
    </main>
  );
}
