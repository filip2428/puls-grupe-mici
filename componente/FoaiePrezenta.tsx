"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import {
  adaugaMusafir,
  salveazaBifele,
} from "@/app/(aplicatie)/grupe/[id]/prezenta/actions";
import { BaraPrezenta, numara } from "@/componente/BaraPrezenta";
import { Icoana } from "@/componente/Icoane";
import { RandPrezenta } from "@/componente/RandPrezenta";
import { useSalvareAutomata } from "@/componente/salvareAutomata";
import type { StarePrezenta } from "@/lib/db/schema";

type PersoanaScurta = { id: number; nume: string };

/**
 * Foaia de prezență: pentru fiecare pulsist alegi Prezent / Anunțat / Absent.
 * „Anunțat" înseamnă că a spus dinainte că lipsește. Fiecare atingere se
 * salvează pe loc (vezi `useSalvareAutomata`).
 *
 * Musafirii stau într-o listă separată, sub grupă: ei nu fac parte din grupă
 * până când nu sunt primiți oficial, dar prezența lor se notează la fel.
 */
export function FoaiePrezenta({
  grupaId,
  grupaNume,
  data,
  dataScrisa,
  membri,
  musafiriInitiali,
  stariInitiale,
  subiectInitial,
  notaInitiala,
}: {
  grupaId: number;
  grupaNume: string;
  data: string;
  /** Ziua, scrisă cu litere, pentru confirmarea de la sfârșit. */
  dataScrisa: string;
  membri: PersoanaScurta[];
  musafiriInitiali: PersoanaScurta[];
  stariInitiale: Record<number, StarePrezenta>;
  subiectInitial: string | null;
  notaInitiala: string | null;
}) {
  /*
    Ținem minte doar ce s-a atins aici, peste ce vine de la server: dacă
    bifează și alt lider în același timp, bifele lui apar și la noi.
  */
  const [atinse, setAtinse] = useState<Record<number, StarePrezenta>>({});
  const stari: Record<number, StarePrezenta | undefined> = {
    ...stariInitiale,
    ...atinse,
  };
  const [adaugati, setAdaugati] = useState<PersoanaScurta[]>([]);
  const musafiri = [
    ...musafiriInitiali,
    ...adaugati.filter((a) => !musafiriInitiali.some((m) => m.id === a.id)),
  ];
  const [cautat, setCautat] = useState<number | null>(null);
  const salvare = useSalvareAutomata((s) => salveazaBifele(grupaId, data, s));

  const numere = numara(
    membri.map((m) => m.id),
    stari,
  );
  const ramasi = numere.nemarcati.length;
  const musafiriPrezenti = musafiri.filter(
    (m) => stari[m.id] === "prezent",
  ).length;

  function marcheaza(noi: Record<number, StarePrezenta>) {
    setAtinse((vechi) => ({ ...vechi, ...noi }));
    setCautat(null);
    salvare.noteaza({ stari: noi });
  }

  // Doar cei nemarcați: ce ai pus deja „absent" nu se răstoarnă dintr-o atingere.
  function restulPrezenti() {
    marcheaza(
      Object.fromEntries(numere.nemarcati.map((id) => [id, "prezent" as const])),
    );
  }

  function musafirNou(persoana: PersoanaScurta) {
    setAdaugati((lista) => [...lista, persoana]);
    marcheaza({ [persoana.id]: "prezent" });
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-cenusiu">
          <span className="font-semibold text-maro">{membri.length}</span> în
          grupă
        </p>
        {ramasi > 0 && (
          <button
            type="button"
            onClick={restulPrezenti}
            className="buton buton-secundar buton-mic"
          >
            <Icoana nume="bifa" marime={16} grosime={2.2} />
            {ramasi === membri.length ? "Toți prezenți" : "Restul prezenți"}
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {membri.map((m) => (
          <RandPrezenta
            key={m.id}
            id={m.id}
            nume={m.nume}
            aleasa={stari[m.id]}
            evidentiat={cautat === m.id}
            onAlege={(v) => marcheaza({ [m.id]: v })}
          />
        ))}
      </ul>

      {membri.length === 0 && (
        <div className="card p-5 text-center text-sm text-cenusiu">
          Grupa nu are pulsiști încă.{" "}
          <Link href={`/grupe/${grupaId}`} className="link-text">
            Adaugă-i din pagina grupei.
          </Link>
        </div>
      )}

      {/* Musafirii */}
      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 pt-2">
          <h2 className="titlu-sectiune">Musafiri</h2>
          <span className="text-xs text-cenusiu">nu intră în statistici</span>
        </div>

        {musafiri.length === 0 && (
          <p className="text-sm text-cenusiu">
            Dacă a venit cineva nou, adaugă-l aici. Rămâne musafir până când
            grupa hotărăște că e parte din ea.
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {musafiri.map((m) => (
            <RandPrezenta
              key={m.id}
              id={m.id}
              nume={m.nume}
              aleasa={stari[m.id]}
              punctat
              onAlege={(v) => marcheaza({ [m.id]: v })}
            />
          ))}
        </ul>

        <FormularMusafir grupaId={grupaId} onAdaugat={musafirNou} />
      </section>

      <div className="card flex flex-col gap-3 p-4">
        <div>
          <label className="eticheta" htmlFor="subiect">
            Subiectul întâlnirii (opțional)
          </label>
          <input
            id="subiect"
            name="subiect"
            className="camp"
            maxLength={120}
            defaultValue={subiectInitial ?? ""}
            onChange={(e) =>
              salvare.noteaza({ texte: { subiect: e.target.value } }, 900)
            }
            onBlur={() => void salvare.salveaza()}
            placeholder="ex. Rugăciunea"
          />
        </div>
        <div>
          <label className="eticheta" htmlFor="nota">
            Cum a fost întâlnirea (opțional)
          </label>
          <textarea
            id="nota"
            name="nota"
            className="camp min-h-24"
            maxLength={2000}
            defaultValue={notaInitiala ?? ""}
            onChange={(e) =>
              salvare.noteaza({ texte: { nota: e.target.value } }, 900)
            }
            onBlur={() => void salvare.salveaza()}
            placeholder="Ce a mers bine, ce ai observat, pentru ce te rogi..."
          />
        </div>
      </div>

      {membri.length + musafiri.length > 0 && (
        <BaraPrezenta
          numere={numere}
          musafiri={musafiriPrezenti}
          stare={salvare.stare}
          eroare={salvare.eroare}
          salveaza={salvare.salveaza}
          detaliu={`${grupaNume}, ${dataScrisa}`}
          inapoi={{ href: `/grupe/${grupaId}`, text: "Înapoi la grupă" }}
          parinti={`/grupe/${grupaId}/prezenta/parinti?data=${data}`}
          onArata={setCautat}
        />
      )}
    </div>
  );
}

/**
 * Caseta „a venit cineva nou" - creează musafirul fără să reîncarce foaia.
 *
 * Apelăm acțiunea de pe server direct, ca pe o funcție obișnuită, ca să
 * primim înapoi musafirul creat și să-l bifăm pe loc.
 */
function FormularMusafir({
  grupaId,
  onAdaugat,
}: {
  grupaId: number;
  onAdaugat: (musafir: PersoanaScurta) => void;
}) {
  const [deschis, setDeschis] = useState(false);
  const [nume, setNume] = useState("");
  const [telefon, setTelefon] = useState("");
  const [eroare, setEroare] = useState<string | null>(null);
  const [seTrimite, startTransition] = useTransition();

  function trimite() {
    setEroare(null);
    startTransition(async () => {
      const date = new FormData();
      date.set("nume", nume);
      date.set("telefon", telefon);
      const rezultat = await adaugaMusafir(grupaId, {}, date);
      if (rezultat.eroare) {
        setEroare(rezultat.eroare);
        return;
      }
      if (rezultat.musafir) {
        onAdaugat(rezultat.musafir);
        setNume("");
        setTelefon("");
        setDeschis(false);
      }
    });
  }

  if (!deschis) {
    return (
      <button
        type="button"
        onClick={() => setDeschis(true)}
        className="buton buton-secundar w-full border-dashed"
      >
        + A venit un musafir
      </button>
    );
  }

  return (
    <div className="card flex flex-col gap-2 border-dashed p-3">
      <input
        className="camp"
        placeholder="Numele musafirului"
        value={nume}
        onChange={(e) => setNume(e.target.value)}
        maxLength={80}
        autoFocus
      />
      <input
        className="camp"
        inputMode="tel"
        placeholder="Telefon (opțional)"
        value={telefon}
        onChange={(e) => setTelefon(e.target.value)}
        maxLength={30}
      />
      {eroare && <p className="text-sm text-red-700">{eroare}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={trimite}
          disabled={seTrimite || nume.trim().length < 2}
          className="buton buton-principal flex-1"
        >
          {seTrimite ? "Adaug..." : "Adaugă musafirul"}
        </button>
        <button
          type="button"
          onClick={() => setDeschis(false)}
          className="buton buton-secundar"
        >
          Renunț
        </button>
      </div>
    </div>
  );
}
