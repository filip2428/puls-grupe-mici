import { desc, eq, gte, or } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EditorFormular } from "@/componente/formular/EditorFormular";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { db } from "@/lib/db";
import { evenimente } from "@/lib/db/schema";
import {
  cateRaspunsuriPeIntrebare,
  formularul,
  grupelePublice,
  intrebarileLui,
} from "@/lib/interogari/formulare";
import { adaugaZile, dataAzi } from "@/lib/util/date";

export const metadata = { title: "Modifică formularul · Puls" };

export default async function PaginaEditorFormular({
  params,
}: PageProps<"/admin/formulare/[id]/modifica">) {
  await ceruteAdmin();
  const f = await formularul(Number((await params).id));
  if (!f) notFound();

  const [grupe, intalniri, raspunsuriPeIntrebare] = await Promise.all([
    grupelePublice(),
    // Cele care urmează și cele de curând (pentru feedback), plus cea legată deja.
    db
      .select({ id: evenimente.id, titlu: evenimente.titlu, data: evenimente.data })
      .from(evenimente)
      .where(
        or(
          gte(evenimente.data, adaugaZile(dataAzi(), -60)),
          f.evenimentId !== null ? eq(evenimente.id, f.evenimentId) : undefined,
        ),
      )
      .orderBy(desc(evenimente.data))
      .limit(80),
    cateRaspunsuriPeIntrebare(f.id),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href={`/admin/formulare/${f.id}`} className="inapoi">
          Formularul
        </Link>
        <h1 className="titlu-pagina">Modifică formularul</h1>
      </div>
      <EditorFormular
        formularId={f.id}
        cod={f.cod}
        deschis={f.stare === "deschis"}
        initial={{
          titlu: f.titlu,
          descriere: f.descriere ?? "",
          imagineId: f.imagineId,
          intrebari: intrebarileLui(f),
          unSingurRaspuns: f.unSingurRaspuns,
          inchideLa: f.inchideLa,
          locuri: f.locuri,
          mesajFinal: f.mesajFinal ?? "",
          mesajInchis: f.mesajInchis ?? "",
          butonText: f.butonText ?? "",
          butonLink: f.butonLink ?? "",
          grupHarvest: f.grupHarvest ?? "",
          grupAltii: f.grupAltii ?? "",
          evenimentId: f.evenimentId,
          prezentaDupaInscrieri: f.prezentaDupaInscrieri,
        }}
        grupe={grupe}
        intalniri={intalniri}
        raspunsuriPeIntrebare={raspunsuriPeIntrebare}
      />
    </div>
  );
}
