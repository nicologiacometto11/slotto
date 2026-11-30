import Link from "next/link";

export default function NonTrovata() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Pagina non trovata</h1>
      <p className="text-zinc-500">
        Controlla che il link sia scritto bene. Se stavi cercando di prenotare, chiedi il
        link all&apos;attività.
      </p>
      <Link href="/" className="text-teal-600 underline">
        Vai alla home di Slotto
      </Link>
    </main>
  );
}
