import { Suspense } from "react";
import { utenteCollegato } from "@/lib/sessione";
import { esci } from "../../accedi/azioni";
import { Modulo } from "./modulo";

export const metadata = { title: "Nuova attività — Slotto" };

async function Contenuto() {
  await utenteCollegato();
  return (
    <>
      <Modulo />
      <form action={esci}>
        <button className="text-sm text-zinc-500 underline">Esci</button>
      </form>
    </>
  );
}

export default function Nuova() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">La tua attività</h1>
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto />
      </Suspense>
    </main>
  );
}
