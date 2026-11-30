import { Suspense } from "react";
import { utenteCollegato } from "@/lib/sessione";
import { esci } from "../../accedi/azioni";
import { PaginaSemplice } from "../../semplice";
import { Modulo } from "./modulo";

export const metadata = { title: "Nuova attività — Slotto" };

async function Contenuto() {
  await utenteCollegato();
  return (
    <>
      <Modulo />
      <form action={esci} className="self-center">
        <button className="collegamento cursor-pointer">Esci</button>
      </form>
    </>
  );
}

export default function Nuova() {
  return (
    <PaginaSemplice titolo="La tua attività" sottotitolo="Come si chiama?">
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Contenuto />
      </Suspense>
    </PaginaSemplice>
  );
}
