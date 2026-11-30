import Link from "next/link";
import type { ReactNode } from "react";

/** Quando in una pagina non c'è ancora niente: cosa fare, con un bottone. */
export function Vuoto(props: { titolo: string; href: string; azione: string; children?: ReactNode }) {
  return (
    <div className="carta flex flex-col items-center gap-3 !border-dashed !p-6 text-center">
      <span
        aria-hidden
        className="grid h-14 w-14 place-items-center rounded-full bg-blu-lieve text-3xl text-blu-testo"
      >
        +
      </span>
      <p className="text-lg font-bold">{props.titolo}</p>
      {props.children && <p className="text-tenue">{props.children}</p>}
      <Link href={props.href} className="bottone">
        {props.azione}
      </Link>
    </div>
  );
}
