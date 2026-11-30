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
import { PaginaSemplice } from "../semplice";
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
    <ul className="flex flex-col gap-3">
      {elenco.map((a) => {
        const stato = statoAbbonamento(a, adesso);
        return (
          <li key={a.id} className="carta flex flex-col gap-2">
            <p className="text-lg font-bold break-words">
              {a.nome} <span className="text-sm font-normal text-tenue">/{a.slug}</span>
            </p>
            <p className={`text-sm font-semibold ${stato.attivo ? "text-blu-testo" : "text-avviso"}`}>
              {{ prova: "In prova", abbonamento: "Abbonato", scaduto: "Scaduto" }[stato.tipo]} ·{" "}
              {stato.attivo ? "fino al" : "dal"} {data.format(stato.fino)}
            </p>
            <div className="flex flex-wrap gap-2">
              {bottone(a.id, a.nome, 1, "1 mese", "text-blu-testo")}
              {bottone(a.id, a.nome, 12, "12 mesi", "text-blu-testo")}
              {a.abbonamentoFinoAl &&
                bottone(a.id, a.nome, 0, "Togli abbonamento", "text-errore")}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function Abbonamenti() {
  return (
    <PaginaSemplice titolo="Abbonamenti">
      <Link className="collegamento self-start" href="/agenda">
        ← Le tue attività
      </Link>
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Elenco />
      </Suspense>
    </PaginaSemplice>
  );
}
