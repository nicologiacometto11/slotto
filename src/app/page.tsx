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
      <span className="rounded-full bg-teal-50 px-4 py-1.5 text-sm font-medium text-teal-700 dark:bg-teal-950 dark:text-teal-300">
        In costruzione
      </span>
    </main>
  );
}
