import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-600 text-2xl font-bold text-white">
          S
        </span>
        <span className="text-4xl font-bold tracking-tight">Slotto</span>
      </div>
      <h1 className="max-w-xl text-2xl font-semibold leading-snug sm:text-3xl">
        Le prenotazioni online per la tua attività, semplici e senza doppioni.
      </h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Maneggi, parrucchieri, personal trainer, circoli sportivi: un solo
        link, i tuoi clienti prenotano, tu vedi tutto in agenda.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/registrati"
          className="rounded-lg bg-teal-600 px-5 py-2.5 font-medium text-white"
        >
          Prova gratis per 14 giorni
        </Link>
        <Link href="/accedi" className="text-teal-600 underline">
          Accedi
        </Link>
      </div>
    </main>
  );
}
