import Link from "next/link";
import { GESTORE } from "@/lib/legale";
import { PiedeLegale } from "./documento";
import { Funzioni } from "./funzioni";
import { Marchio } from "./semplice";
import { SelettoreTema } from "./tema";

const SENZA = [
  "Rispondi al telefono mentre lavori",
  "Messaggi la sera per fissare un orario",
  "Agenda di carta, che è sempre da un'altra parte",
  "Due persone alla stessa ora",
];

const CON = [
  "Il cliente sceglie l'orario libero da solo, senza registrarsi",
  "Prenota quando vuole, anche di notte",
  "L'agenda è sul tuo telefono e sul computer",
  "Un orario già preso non si può riprendere",
];

function Confronto(props: { titolo: string; voci: string[]; con?: boolean }) {
  return (
    <section className={`carta !p-5 ${props.con ? "!border-2 !border-blu" : ""}`}>
      <h3 className="text-lg font-bold">{props.titolo}</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {props.voci.map((voce) => (
          <li key={voce} className={`flex gap-2.5 ${props.con ? "" : "text-tenue"}`}>
            <span aria-hidden className={`font-bold ${props.con ? "text-blu-testo" : ""}`}>
              {props.con ? "✓" : "✕"}
            </span>
            {voce}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Home() {
  return (
    <>
      {/* in fondo il blu sfuma nello sfondo; il testo resta tutto sul pieno */}
      <header className="bg-[linear-gradient(to_bottom,var(--banner)_calc(100%-6rem),var(--sfondo))] text-su-banner">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 pt-5 pb-24">
          <div className="flex items-center justify-between gap-4">
            <Marchio />
            <div className="flex gap-2">
              <Link
                href="/demo"
                className="flex min-h-11 items-center rounded-xl bg-white px-4 font-bold text-[#1e40af]"
              >
                Demo
              </Link>
              <Link
                href="/accedi"
                className="flex min-h-11 items-center rounded-xl border-[1.5px] border-white/60 px-4 font-semibold"
              >
                Accedi
              </Link>
            </div>
          </div>
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
            Le prenotazioni online per la tua attività, semplici e senza doppioni.
          </h1>
          <p className="text-lg text-banner-tenue">
            Maneggi, parrucchieri, personal trainer, circoli sportivi: un solo link, i tuoi
            clienti prenotano, tu vedi tutto in un&apos;agenda gestibile ovunque.
          </p>
          <Link
            href="/registrati"
            className="flex min-h-14 items-center justify-center rounded-2xl bg-[#fb923c] px-6 text-lg font-bold text-[#0f172a] sm:self-start"
          >
            Prova gratis per 14 giorni
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-5 pt-2 pb-8">
        <h2 className="mb-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Cosa cambia da domani
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Confronto titolo="Senza Slotto" voci={SENZA} />
          <Confronto titolo="Con Slotto" voci={CON} con />
        </div>
        <h2 className="mt-8 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Tutto quello che ti serve
        </h2>
        <p className="mb-2 text-tenue">Per chi lavora da solo e per chi ha collaboratori.</p>
        <Funzioni />
        <section className="carta mt-5 flex flex-col items-center gap-3 !border-blu text-center">
          <h2 className="text-xl font-bold">
            Vuoi aggiungerlo al tuo sito e non sai come fare?
          </h2>
          <a
            className="bottone sm:!w-auto"
            href={`mailto:${GESTORE.email}?subject=${encodeURIComponent("Slotto sul mio sito")}`}
          >
            Contattami
          </a>
        </section>
        <section className="mt-5 flex flex-col items-center gap-3 text-center">
          <h2 className="text-xl font-bold">Hai altre domande?</h2>
          <a className="bottone-bordo break-all sm:!w-auto" href={`mailto:${GESTORE.email}`}>
            {GESTORE.email}
          </a>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-md flex-col gap-3 px-5 pb-8">
        <SelettoreTema />
        <PiedeLegale />
      </footer>
    </>
  );
}
