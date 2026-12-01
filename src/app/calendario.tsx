/** Salvare l'appuntamento sul telefono. Vale anche nella demo. */
export function AggiungiAlCalendario(props: {
  /** Il file .ics. */
  file: string;
  google: string;
  /** Solo per i file creati nel browser (demo): vanno scaricati. */
  scarica?: boolean;
}) {
  return (
    <section aria-label="Aggiungi al calendario" className="flex flex-col gap-2">
      <p className="text-center text-sm font-semibold text-tenue">Aggiungi al calendario</p>
      <div className="grid grid-cols-2 gap-2">
        {/* link veri, non di Next: scaricano un file o portano fuori da Slotto */}
        {/* senza "download" l'iPhone apre direttamente la scheda del calendario */}
        <a
          href={props.file}
          download={props.scarica ? "appuntamento.ics" : undefined}
          className="bottone-bordo !px-2 text-center"
        >
          iPhone o Outlook
        </a>
        <a href={props.google} target="_blank" rel="noopener noreferrer" className="bottone-bordo !px-2 text-center">
          Google
        </a>
      </div>
    </section>
  );
}
