import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Riquadro } from "./riquadro";
import { SelettoreTema } from "./tema";

type Attivita = {
  nome: string;
  logoUrl: string | null;
  indirizzo: string | null;
  telefono: string | null;
  slug: string;
};

/** Banner blu con logo, nome e contatti di un'attività. */
export function Testata({ attivita }: { attivita: Attivita }) {
  return (
    <header data-testata className="bg-banner text-su-banner">
      <div className="mx-auto flex w-full max-w-md items-center gap-4 px-5 py-5">
        {attivita.logoUrl ? (
          <Image
            src={attivita.logoUrl}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="h-14 w-14 shrink-0 rounded-2xl bg-white object-contain p-1"
          />
        ) : (
          <span
            aria-hidden
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-2xl font-extrabold text-[#1e40af] uppercase"
          >
            {attivita.nome.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-xl leading-tight font-bold break-words">{attivita.nome}</h1>
          <p className="text-sm text-banner-tenue">
            {attivita.indirizzo}
            {attivita.indirizzo && attivita.telefono && " · "}
            {attivita.telefono && (
              <a
                className="underline underline-offset-2"
                href={`tel:${attivita.telefono.replace(/[^\d+]/g, "")}`}
              >
                {attivita.telefono}
              </a>
            )}
          </p>
        </div>
      </div>
    </header>
  );
}

/** Pagina vista dai clienti: banner, contenuto e scelta del tema in fondo. */
export function PaginaCliente(props: { attivita: Attivita; children: ReactNode }) {
  return (
    <>
      <Riquadro slug={props.attivita.slug} />
      <Testata attivita={props.attivita} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-5">
        {props.children}
      </main>
      <footer className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-5 pt-4 pb-8">
        <div data-testata>
          <SelettoreTema />
        </div>
        <nav aria-label="Privacy" className="flex flex-wrap justify-center gap-x-5 text-sm">
          <Link className="collegamento" href={`/${props.attivita.slug}/privacy`}>
            Privacy
          </Link>
          <Link className="collegamento" href="/cookie">
            Cookie
          </Link>
        </nav>
        <p className="text-xs text-tenue">Prenotazioni con Slotto</p>
      </footer>
    </>
  );
}
