import Link from "next/link";

/** Banner blu delle pagine di chi gestisce, con l'eventuale ritorno. */
export function Intestazione(props: {
  titolo: string;
  attivita: string;
  ritorno?: { href: string; testo: string };
}) {
  return (
    <header className="bg-banner text-su-banner">
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-5 py-5">
        {props.ritorno && (
          <Link
            href={props.ritorno.href}
            aria-label={`Torna a ${props.ritorno.testo}`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="h-6 w-6 fill-none stroke-current"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 5-7 7 7 7" />
            </svg>
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold">{props.titolo}</h1>
          <p className="text-sm break-words text-banner-tenue">{props.attivita}</p>
        </div>
      </div>
    </header>
  );
}
