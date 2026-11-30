// Pagina interna di sviluppo: mostra se il database risponde.
import { sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";

export const metadata = { title: "Stato — Slotto" };

async function leggiTabelle() {
  try {
    return await getDb().execute<{ nome: string; rls: boolean }>(sql`
      select tablename as nome, rowsecurity as rls
      from pg_tables where schemaname = 'public' order by tablename
    `);
  } catch (errore) {
    console.error(errore);
    return null;
  }
}

async function Database() {
  await connection(); // si legge a ogni richiesta, mai in fase di build
  const tabelle = await leggiTabelle();

  if (!tabelle) {
    return (
      <p className="font-medium text-red-600">
        Database non raggiungibile: controlla DATABASE_URL (dettagli nel
        terminale).
      </p>
    );
  }

  return (
    <>
      <p className="font-medium text-teal-600">
        Database collegato · {tabelle.length} tabelle
      </p>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {tabelle.map((t) => (
          <li key={t.nome} className="flex justify-between py-2">
            <span className="font-mono text-sm">{t.nome}</span>
            <span className="text-sm text-zinc-500">
              {t.rls ? "RLS attiva" : "RLS spenta"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Stato() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Stato di Slotto</h1>
      <Suspense fallback={<p>Controllo il database…</p>}>
        <Database />
      </Suspense>
    </main>
  );
}
