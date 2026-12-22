"use client";

import { useState } from "react";

import {
  actualizeazaFisa,
  amInvitat,
  primesteInscrierea,
  primesteToate,
} from "@/app/(aplicatie)/admin/formulare/actions";
import { useActiune } from "@/componente/formular/RaspunsuriFormular";
import { TitluSectiune } from "@/componente/TitluSectiune";
import type { Diferenta, GrupParinti } from "@/lib/formulare/inscriere";

type Posibila = {
  id: number;
  nume: string;
  grupaNume: string;
  diferente: Diferenta[];
};

export type InscriereDePrimit = {
  raspunsId: number;
  nume: string;
  detalii: string;
  parinti: string[];
  /** A mai fost primită, iar părintele a schimbat ceva după aceea. */
  modificata: boolean;
  areFisa: boolean;
  posibile: Posibila[];
};

function Eroare({ text }: { text: string | null }) {
  return (
    text && (
      <p role="alert" className="w-full text-sm text-red-700">
        {text}
      </p>
    )
  );
}

/** Înscrierile la Puls care își așteaptă fișa. */
export function InscrieriNoi({
  formularId,
  inscrieri,
  simple,
}: {
  formularId: number;
  inscrieri: InscriereDePrimit[];
  /** La câte nu e nimic de hotărât. */
  simple: number;
}) {
  const { eroare, lucreaza, fa } = useActiune();
  return (
    <section className="card p-4">
      <TitluSectiune icoana="oameni">Înscrieri noi ({inscrieri.length})</TitluSectiune>
      <p className="mt-1 text-sm text-cenusiu">
        Când primești una, copilul are fișă cu tot ce a scris părintele și așteaptă la
        Nerepartizați să-i alegi grupa.
      </p>
      {simple > 1 && (
        <div className="mt-3">
          <button
            type="button"
            className="buton buton-secundar"
            disabled={lucreaza}
            onClick={() => fa(() => primesteToate(formularId))}
          >
            {lucreaza
              ? "Se fac fișele..."
              : simple === inscrieri.length
                ? `Primește-le pe toate ${simple}`
                : `Primește-le pe cele ${simple} fără întrebări`}
          </button>
          <Eroare text={eroare} />
        </div>
      )}
      <ul className="mt-2 divide-y divide-linie">
        {inscrieri.map((i) => (
          <DePrimit key={i.raspunsId} inscriere={i} />
        ))}
      </ul>
    </section>
  );
}

function DePrimit({ inscriere: i }: { inscriere: InscriereDePrimit }) {
  const { eroare, lucreaza, fa } = useActiune();
  /*
    Cât n-a ales nimic, e prima fișă care seamănă: poate tocmai s-a făcut, din
    înscrierea trimisă de celălalt părinte. null = „E altcineva".
  */
  const [alesId, setAlesId] = useState<number | null>();
  const ales =
    alesId === undefined ? i.posibile[0] : i.posibile.find((p) => p.id === alesId);

  return (
    <li className="flex flex-col gap-2 py-4">
      <div>
        <p className="font-bold">{i.nume}</p>
        <p className="text-sm text-cenusiu">{i.detalii}</p>
        {i.parinti.map((p) => (
          <p key={p} className="text-sm">
            {p}
          </p>
        ))}
        {i.modificata && (
          <p className="text-sm font-bold">Părintele a schimbat ceva după ce ai primit-o.</p>
        )}
      </div>

      {ales ? (
        <PeFisa
          key={ales.id}
          inscriere={i}
          fisa={ales}
          onAlta={i.areFisa ? undefined : setAlesId}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            className="buton buton-secundar buton-mic"
            disabled={lucreaza}
            onClick={() => fa(() => primesteInscrierea(i.raspunsId))}
          >
            {lucreaza ? "Se face fișa..." : "Primește"}
          </button>
          {i.posibile.length > 0 && (
            <button
              type="button"
              className="link"
              onClick={() => setAlesId(i.posibile[0].id)}
            >
              Ba da, e deja în aplicație
            </button>
          )}
          <Eroare text={eroare} />
        </div>
      )}
    </li>
  );
}

/** E deja în aplicație: ce ar schimba înscrierea pe fișa lui. */
function PeFisa({
  inscriere: i,
  fisa,
  onAlta,
}: {
  inscriere: InscriereDePrimit;
  fisa: Posibila;
  /** Alege altă fișă care seamănă sau, cu null, fișă nouă. Lipsă = e sigur a lui. */
  onAlta?: (id: number | null) => void;
}) {
  const { eroare, lucreaza, fa } = useActiune();
  // Numele de pe fișă l-a ales un lider; al părintelui are de obicei și al doilea prenume.
  const [bifate, setBifate] = useState<string[]>(() =>
    fisa.diferente.filter((d) => d.cheie !== "nume" || !d.vechi).map((d) => d.cheie),
  );

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-turcoaz-pal p-3">
      <p className="text-sm">
        E deja în aplicație: <strong>{fisa.nume}</strong> · {fisa.grupaNume}
      </p>
      {onAlta && i.posibile.length > 1 && (
        <select
          className="camp"
          aria-label={`Care fișă e a lui ${i.nume}`}
          value={fisa.id}
          onChange={(e) => onAlta(Number(e.target.value))}
        >
          {i.posibile.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nume} · {p.grupaNume}
            </option>
          ))}
        </select>
      )}
      {fisa.diferente.length === 0 ? (
        <p className="text-sm">Pe fișă scrie deja tot ce a completat părintele.</p>
      ) : (
        <fieldset>
          <legend className="text-sm font-bold">Ce trecem pe fișă</legend>
          {fisa.diferente.map((d) => (
            <label
              key={d.cheie}
              className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm"
            >
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0"
                checked={bifate.includes(d.cheie)}
                onChange={(e) =>
                  setBifate(
                    e.target.checked
                      ? [...bifate, d.cheie]
                      : bifate.filter((c) => c !== d.cheie),
                  )
                }
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {d.eticheta}: <strong>{d.nou}</strong>
                {d.vechi && (
                  <span className="block text-cenusiu">pe fișă acum: {d.vechi}</span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          className="buton buton-secundar buton-mic"
          disabled={lucreaza}
          onClick={() => fa(() => actualizeazaFisa(i.raspunsId, fisa.id, bifate))}
        >
          {lucreaza ? "Se salvează..." : bifate.length > 0 ? "Trece pe fișă" : "Am văzut"}
        </button>
        {onAlta && (
          <button type="button" className="link" onClick={() => onAlta(null)}>
            E altcineva
          </button>
        )}
        <Eroare text={eroare} />
      </div>
    </div>
  );
}

const GRUP: Record<GrupParinti, string> = {
  harvest: "grupul Harvest",
  altii: "grupul celor din afară",
};

export type ParinteDeInvitat = {
  raspunsIds: number[];
  copii: string;
  invitatii: { nume: string; grup: GrupParinti; whatsapp: string }[];
};

/** Cine n-a apăsat pe invitația de la final: îi scrii tu, cu mesajul gata făcut. */
export function ParintiDeInvitat({ parinti }: { parinti: ParinteDeInvitat[] }) {
  return (
    <section className="card p-4">
      <TitluSectiune icoana="mesaj">
        Încă nu au deschis invitația ({parinti.length})
      </TitluSectiune>
      <p className="mt-1 text-sm text-cenusiu">
        Au trimis înscrierea, dar n-au apăsat pe butonul grupului. Se deschide WhatsApp cu
        mesajul scris; îl trimiți tu.
      </p>
      <ul className="divide-y divide-linie">
        {parinti.map((p) => (
          <DeInvitat key={p.raspunsIds[0]} parinte={p} />
        ))}
      </ul>
    </section>
  );
}

function DeInvitat({ parinte: p }: { parinte: ParinteDeInvitat }) {
  const { eroare, lucreaza, fa } = useActiune();
  const [scris, setScris] = useState(false);
  return (
    <li className="flex flex-col gap-2 py-3">
      <p className="text-sm text-cenusiu">Pentru {p.copii}</p>
      {p.invitatii.map((i) => (
        <div key={i.whatsapp} className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="min-w-40 flex-1">
            <span className="block font-bold">{i.nume}</span>
            <span className="block text-sm text-cenusiu">{GRUP[i.grup]}</span>
          </p>
          <a
            href={i.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="buton buton-secundar buton-mic"
            onClick={() => setScris(true)}
          >
            Trimite invitația
            <span className="sr-only"> către {i.nume}</span>
          </a>
        </div>
      ))}
      <button
        type="button"
        className="link self-start"
        disabled={lucreaza}
        onClick={() => fa(() => amInvitat(p.raspunsIds))}
      >
        {scris ? "Am trimis, scoate din listă" : "E deja în grup"}
      </button>
      <Eroare text={eroare} />
    </li>
  );
}
