import Link from "next/link";
import { PaginaSemplice } from "../semplice";
import { Demo } from "./demo";

export const metadata = {
  title: "Demo — Slotto",
  description: "Prova Slotto: prenota come un cliente e guarda l'agenda dell'attività.",
};

export default function PaginaDemo() {
  return (
    <PaginaSemplice
      titolo="Prova Slotto"
      sottotitolo="Prenota come un cliente, poi guarda cosa vede l'attività."
    >
      <Demo />
      <section className="carta flex flex-col items-center gap-3 !border-blu text-center">
        <p className="text-xl font-bold">Ti piace? Fallo con la tua attività</p>
        <p className="text-tenue">14 giorni di prova gratuita. La configuri in pochi minuti.</p>
        <Link href="/registrati" className="bottone">
          Prova gratis per 14 giorni
        </Link>
      </section>
    </PaginaSemplice>
  );
}
