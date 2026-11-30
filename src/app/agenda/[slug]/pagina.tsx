import type { ReactNode } from "react";
import { Intestazione } from "./intestazione";

/** Pagina di chi gestisce: banner e contenuto. */
export function Pagina(props: {
  titolo: string;
  attivita: string;
  ritorno?: { href: string; testo: string };
  children: ReactNode;
}) {
  return (
    <>
      <Intestazione titolo={props.titolo} attivita={props.attivita} ritorno={props.ritorno} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-5">
        {props.children}
      </main>
    </>
  );
}
