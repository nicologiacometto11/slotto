import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { superAdmin } from "@/db/abbonamento";
import { attivitaAccessibili } from "@/db/accesso";
import { utenteCollegato } from "@/lib/sessione";
import { esci } from "../accedi/azioni";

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
        <Link href="/agenda/nuova" className="font-medium text-teal-600 underline">
          Crea la tua attività
        </Link>
      )}
      {elenco.map((a) => (
        <Link
          key={a.id}
          href={`/agenda/${a.slug}`}
          className="font-medium text-teal-600 underline"
        >
          {a.nome}
        </Link>
      ))}
      {admin && (
        <Link href="/abbonamenti" className="text-sm text-teal-600 underline">
          Gestione abbonamenti
        </Link>
      )}
      <form action={esci}>
        <button className="text-sm text-zinc-500 underline">Esci</button>
      </form>
    </>
  );
}

export default function Agenda() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Le tue attività</h1>
      <Suspense fallback={<p>Carico…</p>}>
        <Scelta />
      </Suspense>
    </main>
  );
}
