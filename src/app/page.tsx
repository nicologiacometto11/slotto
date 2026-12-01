import Link from "next/link";
import { GESTORE } from "@/lib/legale";
import { PiedeLegale } from "./documento";
import { Marchio } from "./semplice";
import { SelettoreTema } from "./tema";

const PUNTI = [
  ["Un link per i tuoi clienti", "Scelgono servizio e orario dal telefono, senza registrarsi."],
  ["Tutto in agenda", "Prenotazioni, telefonate e lezioni di gruppo in un posto solo."],
  ["Niente doppioni", "Un orario già preso non si può prenotare due volte."],
] as const;

export default function Home() {
  return (
    <>
      <header className="bg-banner text-su-banner">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-5 pb-10">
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
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 px-5 py-8">
        {PUNTI.map(([titolo, spiegazione]) => (
          <section key={titolo} className="carta border-l-6 !border-l-arancio">
            <h2 className="text-lg font-bold">{titolo}</h2>
            <p className="text-tenue">{spiegazione}</p>
          </section>
        ))}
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
