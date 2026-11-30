import Link from "next/link";
import type { ReactNode } from "react";
import { DATA_DOCUMENTI } from "@/lib/legale";

/** Una parte di un documento, con il suo titolo. */
export function Parte({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      <h2 className="mt-3 text-lg font-bold">{titolo}</h2>
      {children}
    </section>
  );
}

export const Aggiornato = () => (
  <p className="text-sm text-tenue">Ultimo aggiornamento: {DATA_DOCUMENTI}.</p>
);

/** I collegamenti ai documenti di Slotto, in fondo alle pagine. */
export function PiedeLegale() {
  return (
    <nav aria-label="Privacy" className="flex flex-wrap justify-center gap-x-5 text-sm">
      <Link className="collegamento" href="/privacy">
        Privacy
      </Link>
      <Link className="collegamento" href="/cookie">
        Cookie
      </Link>
      <Link className="collegamento" href="/trattamento-dati">
        Trattamento dati
      </Link>
    </nav>
  );
}
