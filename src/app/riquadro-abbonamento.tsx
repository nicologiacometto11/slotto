import type { statoAbbonamento } from "@/lib/abbonamento";
import { GESTORE } from "@/lib/legale";
import { oggiRoma } from "@/lib/tempo";

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const TITOLI = {
  prova: "Prova gratuita fino al",
  abbonamento: "Abbonamento attivo fino al",
  scaduto: "Scaduto il",
};

/** Per il titolare: stato, scadenza e come chiudere l'account. Vale anche nella demo. */
export function RiquadroAbbonamento(props: {
  attivita: { nome: string; slug: string };
  stato: ReturnType<typeof statoAbbonamento>;
  /** Nella demo non si apre nessuna email. */
  chiudi?: () => void;
}) {
  const { attivita, stato, chiudi } = props;
  const oggetto = `Chiusura account Slotto: ${attivita.nome}`;
  const testo = `Chiedo di chiudere l'account dell'attività "${attivita.nome}" (slotto.eu/${attivita.slug}).\n\nVoglio ricevere i miei dati prima della cancellazione: sì / no`;
  const email = `mailto:${GESTORE.email}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo)}`;
  const scadenza = data.format(new Date(`${oggiRoma(stato.fino)}T12:00:00Z`));

  return (
    <section className="carta flex flex-col gap-2">
      <h2 className="text-lg font-bold">Abbonamento</h2>
      <p className="font-semibold">
        {TITOLI[stato.tipo]} {scadenza}.
      </p>
      <p className="text-sm text-tenue">Non si rinnova da solo e non ti addebitiamo nulla.</p>
      {chiudi ? (
        <button type="button" className="bottone-bordo" onClick={chiudi}>
          Chiedi di chiudere l&apos;account
        </button>
      ) : (
        <a href={email} className="bottone-bordo">
          Chiedi di chiudere l&apos;account
        </a>
      )}
      <p className="text-sm text-tenue">
        Si apre un&apos;email per <span className="font-semibold select-all">{GESTORE.email}</span>:
        inviala dall&apos;indirizzo con cui accedi. I dati vengono cancellati entro 30 giorni.
      </p>
    </section>
  );
}
