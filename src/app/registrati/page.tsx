import Link from "next/link";
import { Modulo } from "../accedi/modulo";

export const metadata = { title: "Registrati — Slotto" };

export default function Registrati() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Registra la tua attività</h1>
      <p className="text-sm text-zinc-500">
        14 giorni di prova gratuita. Prima crei il tuo account, poi l&apos;attività.
      </p>
      <Modulo nuovo />
      <p className="text-sm">
        Hai già un account?{" "}
        <Link className="text-teal-600 underline" href="/accedi">
          Accedi
        </Link>
      </p>
    </main>
  );
}
