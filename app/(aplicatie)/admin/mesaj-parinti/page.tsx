import Link from "next/link";

import { MesajParinti } from "@/componente/MesajParinti";
import { ceruteAdmin } from "@/lib/auth/sesiune";
import { mesajulDeAbsenta } from "@/lib/interogari/anunt-parinti";

export const metadata = { title: "Mesajul către părinți · Puls" };

export default async function PaginaMesajParinti() {
  const admin = await ceruteAdmin();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/admin" className="inapoi">
          Administrare
        </Link>
        <h1 className="titlu-pagina">Mesajul către părinți</h1>
        <p className="text-sm text-cenusiu">
          Pentru absenții care n-au anunțat, la grupele mici. Liderul îl trimite de
          pe WhatsApp-ul lui și îl poate schimba înainte să plece.
        </p>
      </div>
      <MesajParinti initial={await mesajulDeAbsenta()} lider={admin.nume} />
    </div>
  );
}
