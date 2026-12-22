import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ButonCopiaza } from "@/componente/formular/ListaFormulare";
import { InscrieriNoi, ParintiDeInvitat } from "@/componente/formular/InscrieriNoi";
import { DeLamurit, RaspunsPrimit } from "@/componente/formular/RaspunsuriFormular";
import { InsignaStare, StareaFormularului } from "@/componente/formular/StareFormular";
import { TitluSectiune } from "@/componente/TitluSectiune";
import { ZonaStergere } from "@/componente/ZonaStergere";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { db } from "@/lib/db";
import { evenimente, grupe, membri } from "@/lib/db/schema";
import { esteInscriere } from "@/lib/formulare/inscriere";
import { ceMaiLipseste } from "@/lib/formulare/pregatire";
import { areVariante } from "@/lib/formulare/tipuri";
import { rezumatulIntrebarilor } from "@/lib/formulare/rezumat";
import { valoareCaText } from "@/lib/formulare/verificare";
import {
  esteInchis,
  formularul,
  intrebarileLui,
  raspunsurileFormularului,
} from "@/lib/interogari/formulare";
import { deInvitat, faraDubii, inscrierile } from "@/lib/interogari/inscrieri";
import { dataLunga, dataNumerica, momentLizibil } from "@/lib/util/date";
import { etichetaBiserica, etichetaClasa, etichetaGrupa } from "@/lib/util/etichete";
import { stergeFormularul } from "../actions";

export const metadata = { title: "Formular · Puls" };

export default async function PaginaFormular({
  params,
}: PageProps<"/admin/formulare/[id]">) {
  await ceruteAdmin();
  const f = await formularul(Number((await params).id));
  if (!f) notFound();

  const h = await headers();
  const gazda = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const protocol =
    h.get("x-forwarded-proto")?.split(",")[0] ??
    (gazda.startsWith("localhost") ? "http" : "https");

  const [raspunsuri, [intalnire]] = await Promise.all([
    raspunsurileFormularului(f.id),
    f.evenimentId !== null
      ? db.select().from(evenimente).where(eq(evenimente.id, f.evenimentId))
      : Promise.resolve([]),
  ]);
  const persoane = raspunsuri.flatMap((r) => r.persoane);
  const deLamurit = persoane.filter((p) => p.fel === "nou" && !p.lamurit);
  const pulsisti =
    deLamurit.length > 0
      ? await db
          .select({ id: membri.id, nume: membri.nume, grupa: grupe.nume })
          .from(membri)
          .leftJoin(grupe, eq(grupe.id, membri.grupaId))
          .where(eq(membri.activ, true))
          .orderBy(asc(membri.nume))
      : [];

  const intrebari = intrebarileLui(f);
  const inchis = esteInchis(f);
  const inscriere = esteInscriere(intrebari);
  const inscrisi = inscriere && raspunsuri.length > 0 ? await inscrierile(f) : [];
  const noi = inscrisi.filter((i) => i.stare !== "primita");
  const simple = new Set(faraDubii(inscrisi).map((i) => i.raspunsId));
  const invitati = deInvitat(inscrisi);
  // La înscriere, numele și telefoanele nu se adună „pe scurt": sunt ale fiecăruia.
  const rezumat = rezumatulIntrebarilor(
    intrebari.filter((i) => !i.camp || areVariante(i.tip)),
    raspunsuri,
  ).filter((r) => r.cati > 0);
  // Prietenul adus de cineva și având deja fișă e musafir, nu doar însoțitor.
  const pulsistii = persoane.filter((p) => p.membruId !== null && !p.musafir).length;
  const insotitori = persoane.filter((p) => p.membruId === null && p.fel === "insotitor").length;
  const musafiri = persoane.length - pulsistii - insotitori;
  const arePersoane = intrebari.some((i) => i.tip === "cine" || i.tip === "insotitori");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/admin/formulare" className="inapoi">
          Formulare
        </Link>
        <h1 className="titlu-pagina">
          {f.titlu || "Fără titlu"} <InsignaStare stare={f.stare} inchis={inchis} />
        </h1>
        {intalnire && (
          <p className="text-sm text-cenusiu">
            Pentru {intalnire.titlu},{" "}
            <Link
              href={`/calendar?luna=${intalnire.data.slice(0, 7)}&zi=${intalnire.data}`}
              className="link-text"
            >
              {dataNumerica(intalnire.data)}
            </Link>
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/admin/formulare/${f.id}/modifica`}
            className="buton buton-secundar buton-mic"
          >
            Modifică
          </Link>
          <ButonCopiaza formularId={f.id} />
          {raspunsuri.length > 0 && (
            <a
              href={`/api/export/formular/${f.id}`}
              className="buton buton-secundar buton-mic"
            >
              Descarcă în Excel
            </a>
          )}
        </div>
      </div>

      <StareaFormularului
        formularId={f.id}
        titlu={f.titlu}
        adresa={`${protocol}://${gazda}/f/${f.cod}`}
        ciorna={f.stare === "ciorna"}
        inchis={inchis}
        seInchide={
          f.inchideLa
            ? `${dataLunga(f.inchideLa.slice(0, 10))}, ora ${f.inchideLa.slice(11)}`
            : null
        }
        lipsuri={ceMaiLipseste({
          ...f,
          intrebari,
          descriere: f.descriere ?? "",
          mesajFinal: f.mesajFinal ?? "",
          mesajInchis: f.mesajInchis ?? "",
          butonText: f.butonText ?? "",
          butonLink: f.butonLink ?? "",
          grupHarvest: f.grupHarvest ?? "",
          grupAltii: f.grupAltii ?? "",
        })}
      />

      {noi.length > 0 && (
        <InscrieriNoi
          formularId={f.id}
          inscrieri={noi.map((i) => ({
            raspunsId: i.raspunsId,
            nume: i.date.nume || "Fără nume",
            detalii: [
              etichetaClasa(i.date.clasa),
              etichetaBiserica(i.date.biserica, i.date.bisericaNume),
              `trimisă ${momentLizibil(i.creatLa)}`,
            ]
              .filter(Boolean)
              .join(" · "),
            parinti: i.date.parinti.map((p) =>
              [p.numePeFisa, p.telefon].filter(Boolean).join(" · "),
            ),
            modificata: i.stare === "modificata",
            areFisa: i.membruId !== null,
            posibile: i.posibile.map((p) => ({
              ...p,
              grupaNume: p.activ ? etichetaGrupa(p.grupaNume) : "inactiv",
            })),
          }))}
          simple={simple.size}
        />
      )}

      {invitati.length > 0 && (
        <ParintiDeInvitat
          parinti={invitati.map((p) => ({
            raspunsIds: p.raspunsIds,
            copii: p.copii.join(", "),
            invitatii: p.invitatii,
          }))}
        />
      )}

      {raspunsuri.length > 0 && arePersoane && (
        <dl className="card cifre grid-cols-2 sm:grid-cols-4">
          <Cifra
            valoare={f.locuri !== null ? `${persoane.length} / ${f.locuri}` : persoane.length}
            eticheta={f.locuri !== null ? "locuri ocupate" : "în total"}
          />
          <Cifra valoare={pulsistii} eticheta="pulsiști" />
          <Cifra valoare={musafiri} eticheta="musafiri" />
          <Cifra valoare={insotitori} eticheta="însoțitori" />
        </dl>
      )}

      {deLamurit.length > 0 && (
        <section className="card p-4">
          <TitluSectiune icoana="alerta">De lămurit</TitluSectiune>
          <p className="mt-1 text-sm text-cenusiu">
            Nu s-au găsit pe listă și și-au scris numele. Leagă-i de fișa lor, dacă o au;
            dacă sunt noi, fă-le una de musafir.
          </p>
          <ul className="divide-y divide-linie">
            {deLamurit.map((p) => (
              <DeLamurit
                key={p.id}
                persoana={p}
                pulsisti={pulsisti.map((x) => ({ ...x, grupa: etichetaGrupa(x.grupa) }))}
              />
            ))}
          </ul>
        </section>
      )}

      {rezumat.length > 0 && (
        <section className="card p-4">
          <TitluSectiune icoana="grafic">Pe scurt</TitluSectiune>
          <ul className="divide-y divide-linie">
            {rezumat.map((r) => {
              const maxim = Math.max(1, ...r.impartire.map((x) => x.cati));
              return (
                <li key={r.id} className="py-4 last:pb-0">
                  <h3 className="titlu-mic">{r.titlu}</h3>
                  <p className="text-sm text-cenusiu">
                    {r.cati === 1 ? "un răspuns" : `${r.cati} răspunsuri`}
                    {r.cifra && <strong className="text-maro"> · {r.cifra}</strong>}
                  </p>
                  {r.impartire.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-2">
                      {r.impartire.map((x) => (
                        <li key={x.text} className="text-sm">
                          <div className="flex justify-between gap-3">
                            <span className="min-w-0 [overflow-wrap:anywhere]">{x.text}</span>
                            <span className="font-bold tabular-nums">{x.cati}</span>
                          </div>
                          <div aria-hidden className="mt-0.5 h-2 rounded-full bg-insigna">
                            <div
                              className="h-full rounded-full bg-turcoaz"
                              style={{ width: `${(x.cati / maxim) * 100}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.texte.length > 0 && (
                    <details className="mt-1" open={r.texte.length <= 5}>
                      <summary className="min-h-11 cursor-pointer text-sm">
                        Ce au scris
                      </summary>
                      <ul className="flex flex-col gap-1.5 text-sm">
                        {r.texte.map((t, nr) => (
                          <li
                            key={nr}
                            className="rounded-lg bg-insigna px-3 py-2 whitespace-pre-line [overflow-wrap:anywhere]"
                          >
                            {t}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <TitluSectiune icoana="mesaj">
          Răspunsuri{raspunsuri.length > 0 ? ` (${raspunsuri.length})` : ""}
        </TitluSectiune>
        {raspunsuri.length === 0 ? (
          <p className="mt-1 text-sm text-cenusiu">Încă nu a răspuns nimeni.</p>
        ) : (
          <ul className="divide-y divide-linie">
            {raspunsuri.map((r) => (
              <li key={r.id}>
                <RaspunsPrimit
                  formularId={f.id}
                  raspunsId={r.id}
                  titlu={
                    inscrisi.find((i) => i.raspunsId === r.id)?.date.nume ||
                    r.persoane.map((p) => p.nume).join(", ") ||
                    "Fără nume"
                  }
                  fisaId={inscrisi.find((i) => i.raspunsId === r.id)?.membruId}
                  candva={momentLizibil(r.creatLa)}
                  modificat={r.modificatLa ? momentLizibil(r.modificatLa) : null}
                  persoane={r.persoane}
                  raspunsuri={intrebari.flatMap((i) => {
                    const text = valoareCaText(i, r.valori[i.id]);
                    return text ? [{ id: i.id, intrebare: i.titlu, text }] : [];
                  })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <ZonaStergere
        actiune={stergeFormularul.bind(null, f.id)}
        nume={f.titlu || "formular"}
        titlu="Șterge formularul"
        avertisment={
          raspunsuri.length > 0
            ? `Se șterg definitiv și ${raspunsuri.length === 1 ? "răspunsul primit" : `cele ${raspunsuri.length} răspunsuri`}. Dacă ai nevoie de ele, descarcă întâi Excelul.`
            : "Formularul se șterge definitiv."
        }
        textButon="Șterge definitiv"
      />
    </div>
  );
}

function Cifra({ valoare, eticheta }: { valoare: number | string; eticheta: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm text-cenusiu">{eticheta}</dt>
      <dd className="cifra text-2xl">{valoare}</dd>
    </div>
  );
}
