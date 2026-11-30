/** Banner blu delle pagine di chi gestisce. */
export function Intestazione({ titolo, attivita }: { titolo: string; attivita: string }) {
  return (
    <header className="bg-banner text-su-banner">
      <div className="mx-auto w-full max-w-lg px-5 py-5">
        <h1 className="text-2xl font-bold">{titolo}</h1>
        <p className="text-sm break-words text-banner-tenue">{attivita}</p>
      </div>
    </header>
  );
}
