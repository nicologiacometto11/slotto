"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

// pagine raggiunte da "Altro"
const ALTRO = ["altro", "clienti", "sito", "dati", "impostazioni", "servizi", "accessi"];

const VOCI = [
  { pagina: "", nome: "Agenda", disegno: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" },
  { pagina: "gruppi", nome: "Gruppi", disegno: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5" },
  { pagina: "orari", nome: "Orari", disegno: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3.5 2" },
  { pagina: "altro", nome: "Altro", disegno: "M5 12h.01M12 12h.01M19 12h.01" },
];

export function Barra() {
  const { slug } = useParams<{ slug: string }>();
  const qui = usePathname().split("/")[3] ?? "";
  return <BarraSezioni slug={slug} qui={qui} />;
}

/** La barra in basso, per l'agenda vera e per la demo. */
export function BarraSezioni({ slug, qui }: { slug: string; qui: string }) {
  const attiva = qui === "prenota" || qui === "sposta" ? "" : ALTRO.includes(qui) ? "altro" : qui;

  return (
    <nav
      aria-label="Sezioni"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-carta pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 py-2">
        {VOCI.map((v) => (
          <li key={v.nome}>
            <Link
              href={`/agenda/${slug}${v.pagina && `/${v.pagina}`}`}
              aria-current={attiva === v.pagina ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
                attiva === v.pagina ? "bg-blu-lieve text-blu-testo" : "text-tenue"
              }`}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-none stroke-current"
                strokeWidth={v.pagina === "altro" ? 3.5 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={v.disegno} />
              </svg>
              {v.nome}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
