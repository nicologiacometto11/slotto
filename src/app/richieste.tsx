/** Per il titolare: come si confermano le prenotazioni online. Vale anche nella demo. */
export function SceltaConferma({ manuale }: { manuale: boolean }) {
  return (
    <fieldset key={String(manuale)} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm">Come confermi le prenotazioni online?</legend>
      {(
        [
          ["automatica", "Automaticamente", "Il cliente prenota ed è subito confermato."],
          ["manuale", "Le confermo io", "L'orario resta bloccato finché accetti o rifiuti."],
        ] as const
      ).map(([valore, nome, spiegazione]) => (
        <label
          key={valore}
          className="scelta flex cursor-pointer items-start gap-3 has-checked:border-blu has-checked:bg-blu-lieve"
        >
          <input
            type="radio"
            name="conferma"
            value={valore}
            defaultChecked={(valore === "manuale") === manuale}
            className="mt-1 h-5 w-5 shrink-0 accent-blu"
          />
          <span>
            <span className="block font-semibold">{nome}</span>
            <span className="text-sm text-tenue">{spiegazione}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** Al posto di "Prenotazione confermata", quando l'attività deve ancora accettare. */
export function Esito({ inAttesa, attivita }: { inAttesa: boolean; attivita: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <span
        aria-hidden
        className={`grid h-16 w-16 place-items-center rounded-full text-3xl ${
          inAttesa ? "bg-avviso-sfondo text-avviso" : "bg-blu text-white"
        }`}
      >
        {inAttesa ? "…" : "✓"}
      </span>
      <p className="text-2xl font-bold">
        {inAttesa ? "Richiesta inviata" : "Prenotazione confermata"}
      </p>
      {inAttesa && (
        <p className="text-tenue">
          {attivita} deve ancora confermarla. Se hai lasciato l&apos;email ti avvisiamo; altrimenti
          controlla dal tuo link o contatta l&apos;attività.
        </p>
      )}
    </div>
  );
}

/** Nella pagina personale, finché la richiesta è in attesa. */
export const InAttesa = ({ spostata }: { spostata?: boolean }) => (
  <p role="status" className="rounded-xl bg-avviso-sfondo px-4 py-3 font-semibold text-avviso">
    {spostata ? "Richiesta di spostamento inviata. " : ""}In attesa di conferma.
  </p>
);
