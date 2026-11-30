import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { superAdmin } from "@/db/abbonamento";
import { attivitaAccessibili } from "@/db/accesso";
import { utenteCollegato } from "@/lib/sessione";
import { esci } from "../accedi/azioni";
import { PaginaSemplice } from "../semplice";

export const metadata = { title: "Agenda — Slotto" };

async function Scelta() {
  const utente = await utenteCollegato();
  const db = getDb();
  const elenco = await attivitaAccessibili(db, utente);
  const admin = await superAdmin(db, utente);
  if (!admin) {
    if (!elenco.length) redirect("/agenda/nuova");
    if (elenco.length === 1) redirect(`/agenda/${elenco[0].slug}`);
  }

  return (
    <>
      {!elenco.length && (
        <Link href="/agenda/nuova" className="bottone">
          Crea la tua attività
        </Link>
      )}
      {elenco.map((a) => (
        <Link
          key={a.id}
          href={`/agenda/${a.slug}`}
          className="scelta flex items-center justify-between gap-3"
        >
          <span className="text-lg font-semibold">{a.nome}</span>
          <span aria-hidden className="text-2xl text-arancio">
            ›
          </span>
        </Link>
      ))}
      {admin && (
        <Link href="/abbonamenti" className="bottone-bordo">
          Gestione abbonamenti
        </Link>
      )}
      <form action={esci} className="self-center">
        <button className="collegamento cursor-pointer">Esci</button>
      </form>
    </>
  );
}

export default function Agenda() {
  return (
    <PaginaSemplice titolo="Le tue attività">
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Scelta />
      </Suspense>
    </PaginaSemplice>
  );
}
