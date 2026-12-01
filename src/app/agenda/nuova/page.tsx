import { Suspense } from "react";
import { utenteCollegato } from "@/lib/sessione";
import { Esci } from "../../esci";
import { PaginaSemplice } from "../../semplice";
import { Modulo } from "./modulo";

export const metadata = { title: "Nuova attività — Slotto" };

async function Contenuto() {
  await utenteCollegato();
  return (
    <>
      <Modulo />
      <div className="self-center">
        <Esci classe="collegamento cursor-pointer" />
      </div>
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
