// Pagina interna di sviluppo: elenco delle attività.
import { asc } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivita } from "@/db/schema";

export const metadata = { title: "Attività — Slotto" };

async function Elenco() {
  await connection();
  // unica lettura senza filtro per attività: è l'elenco delle attività stesse
  const elenco = await getDb().select().from(attivita).orderBy(asc(attivita.nome));
  if (!elenco.length) return <p>Nessuna attività: esegui `npm run db:seed`.</p>;

  return (
    <ul className="flex flex-col gap-2">
      {elenco.map((a) => (
        <li key={a.id}>
          <Link className="font-medium text-teal-600 underline" href={`/interno/${a.slug}`}>
            {a.nome}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Interno() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Attività</h1>
      <Suspense fallback={<p>Carico…</p>}>
        <Elenco />
      </Suspense>
    </main>
  );
}
