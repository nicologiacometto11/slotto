import Link from "next/link";
import type { ReactNode } from "react";
import { Intestazione } from "./intestazione";

/** Pagina di chi gestisce: banner, eventuale ritorno e contenuto. */
export function Pagina(props: {
  titolo: string;
  attivita: string;
  ritorno?: { href: string; testo: string };
  children: ReactNode;
}) {
  return (
    <>
      <Intestazione titolo={props.titolo} attivita={props.attivita} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-4">
        {props.ritorno && (
          <Link className="collegamento self-start" href={props.ritorno.href}>
            ← {props.ritorno.testo}
          </Link>
        )}
        {props.children}
      </main>
    </>
  );
}
