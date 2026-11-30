import Link from "next/link";
import { Modulo } from "../accedi/modulo";
import { PaginaSemplice } from "../semplice";

export const metadata = { title: "Registrati — Slotto" };

export default function Registrati() {
  return (
    <PaginaSemplice
      titolo="Registra la tua attività"
      sottotitolo="14 giorni di prova gratuita"
    >
      <p className="text-tenue">
        Scrivi la tua email: riceverai un link per confermarla e scegliere la password.
        Poi crei l&apos;attività.
      </p>
      <Modulo nuovo />
      <p className="text-center text-tenue">Hai già un account?</p>
      <Link className="bottone-bordo" href="/accedi">
        Accedi
      </Link>
    </PaginaSemplice>
  );
}
