// Solo super admin: stato e attivazione degli abbonamenti. Nessun dato dei clienti.
import { asc } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { superAdmin } from "@/db/abbonamento";
import { attivita } from "@/db/schema";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import { Pulsante } from "../agenda/[slug]/pulsante";
import { cambiaAbbonamento } from "./azioni";

export const metadata = { title: "Abbonamenti — Slotto" };

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "numeric",
  month: "short",
  year: "numeric",
});

async function Elenco() {
  const utente = await utenteCollegato();
  const db = getDb();
  if (!(await superAdmin(db, utente))) notFound();
  const elenco = await db.select().from(attivita).orderBy(asc(attivita.nome));
  const adesso = new Date();

  const bottone = (id: string, nome: string, mesi: number, testo: string, classe: string) => (
    <form action={cambiaAbbonamento}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="mesi" value={mesi} />
      <Pulsante
        testo={testo}
        classe={classe}
        conferma={
          mesi ? `Aggiungere ${testo} a ${nome}?` : `Togliere l'abbonamento a ${nome}?`
        }
      />
    </form>
  );

  return (
    <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {elenco.map((a) => {
        const stato = statoAbbonamento(a, adesso);
        return (
          <li key={a.id} className="flex flex-col gap-1 py-3">
            <p className="font-medium">
              {a.nome} <span className="text-sm text-zinc-500">/{a.slug}</span>
            </p>
            <p className={`text-sm ${stato.attivo ? "text-teal-600" : "text-amber-600"}`}>
              {{ prova: "In prova", abbonamento: "Abbonato", scaduto: "Scaduto" }[stato.tipo]} ·{" "}
              {stato.attivo ? "fino al" : "dal"} {data.format(stato.fino)}
            </p>
            <div className="flex gap-4">
              {bottone(a.id, a.nome, 1, "1 mese", "text-teal-600")}
              {bottone(a.id, a.nome, 12, "12 mesi", "text-teal-600")}
              {a.abbonamentoFinoAl &&
                bottone(a.id, a.nome, 0, "Togli abbonamento", "text-red-600")}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function Abbonamenti() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-6 py-10">
      <Link className="text-sm text-teal-600 underline" href="/agenda">
        ← Le tue attività
      </Link>
      <h1 className="text-2xl font-bold">Abbonamenti</h1>
      <Suspense fallback={<p>Carico…</p>}>
        <Elenco />
      </Suspense>
    </main>
  );
}
