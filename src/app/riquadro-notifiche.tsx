// L'aspetto del riquadro delle notifiche: usato dall'agenda vera e dalla demo.
export type StatoNotifiche =
  | "ignota"
  /** iPhone dal browser: le notifiche ci sono solo nell'app installata. */
  | "iphone"
  | "non-supportate"
  | "bloccate"
  | "spente"
  | "accese";

export function RiquadroNotifiche(props: {
  stato: StatoNotifiche;
  attesa?: boolean;
  messaggio?: string;
  accendi: () => void;
  spegni: () => void;
  prova: () => void;
}) {
  const { stato, attesa } = props;
  if (stato === "ignota") return null;

  return (
    <section className="carta flex flex-col gap-3">
      <h2 className="text-lg font-bold">Notifiche</h2>
      <p className="text-sm text-tenue">
        Un avviso su questo telefono quando un cliente prenota, sposta o disdice.
      </p>
      {stato === "iphone" && (
        <p>
          Su iPhone funzionano nell&apos;app: aggiungi Slotto alla schermata Home, aprilo dalla
          nuova icona e torna qui (serve iOS 16.4 o successivo).
        </p>
      )}
      {stato === "non-supportate" && <p>Questo browser non può ricevere notifiche.</p>}
      {stato === "bloccate" && (
        <p>
          Le notifiche di Slotto sono bloccate: consentile dalle impostazioni del telefono o del
          browser, poi torna qui.
        </p>
      )}
      {stato === "spente" && (
        <button type="button" className="bottone" disabled={attesa} onClick={props.accendi}>
          Attiva le notifiche
        </button>
      )}
      {stato === "accese" && (
        <>
          <p className="font-semibold text-blu-testo">Attive su questo telefono ✓</p>
          <button type="button" className="bottone" disabled={attesa} onClick={props.prova}>
            Manda una prova
          </button>
          <button type="button" className="bottone-bordo" disabled={attesa} onClick={props.spegni}>
            Disattiva
          </button>
        </>
      )}
      {props.messaggio && (
        <p role="status" className="text-sm">
          {props.messaggio}
        </p>
      )}
    </section>
  );
}
