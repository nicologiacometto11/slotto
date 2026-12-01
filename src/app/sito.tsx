"use client";

import { toDataURL } from "qrcode";
import { useEffect, useState } from "react";
import { codicePulsante, codiceRiquadro } from "@/lib/incorpora";

type Props = {
  nome: string;
  /** Indirizzo completo della pagina di prenotazione. */
  indirizzo: string;
  /** Nella demo i codici non si copiano. */
  demo?: boolean;
};

function Codice(props: { titolo: string; spiegazione: string; codice: string; demo?: boolean }) {
  const [copiato, setCopiato] = useState<boolean | null>(null);
  return (
    <section className="carta flex flex-col gap-3">
      <h2 className="text-lg font-bold">{props.titolo}</h2>
      <p className="text-sm text-tenue">{props.spiegazione}</p>
      <textarea
        readOnly
        rows={3}
        value={props.codice}
        aria-label={`Codice: ${props.titolo}`}
        onFocus={(e) => e.target.select()}
        className="w-full rounded-lg bg-lieve px-3 py-2 font-mono text-xs break-all"
      />
      <button
        type="button"
        className="bottone"
        onClick={() => {
          if (props.demo)
            return window.alert("Nella demo non si copia niente: il codice vero è nella tua agenda.");
          navigator.clipboard.writeText(props.codice).then(
            () => setCopiato(true),
            () => setCopiato(false),
          );
        }}
      >
        {copiato ? "Codice copiato ✓" : "Copia codice"}
      </button>
      {copiato === false && (
        <p role="status" className="font-semibold text-avviso">
          Copia non riuscita: seleziona il codice qui sopra.
        </p>
      )}
    </section>
  );
}

/** Pulsante, riquadro e QR code per portare i clienti alla prenotazione. */
export function SitoEQr({ nome, indirizzo, demo }: Props) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    toDataURL(indirizzo, { width: 1024, margin: 2, errorCorrectionLevel: "M" }).then(
      setQr,
      (errore) => console.error(errore),
    );
  }, [indirizzo]);
  const file = `qr-${indirizzo.split("/").pop()}.png`;

  return (
    <>
      <p className="text-sm text-tenue">
        Copia un codice e incollalo nel tuo sito, in un blocco «HTML» o «Codice incorporato». Se il
        sito lo gestisce un&apos;altra persona, mandaglielo.
      </p>
      <Codice
        titolo="Pulsante «Prenota»"
        spiegazione="Apre la tua pagina di prenotazione. Funziona su qualsiasi sito."
        codice={codicePulsante(indirizzo)}
        demo={demo}
      />
      <Codice
        titolo="Prenotazione dentro il sito"
        spiegazione="Il cliente prenota senza lasciare il tuo sito. Alcuni siti lo permettono solo nei piani a pagamento: in quel caso usa il pulsante."
        codice={codiceRiquadro(indirizzo, nome)}
        demo={demo}
      />
      <section className="carta flex flex-col items-center gap-3 text-center">
        <h2 className="self-start text-lg font-bold">QR code</h2>
        <p className="self-start text-left text-sm text-tenue">
          Da appendere in negozio: chi lo inquadra apre la prenotazione.
        </p>
        {/* solo questo si vede sul foglio stampato */}
        <div className="foglio flex flex-col items-center gap-3 text-center">
          <p className="hidden text-4xl font-extrabold print:block">{nome}</p>
          <p className="hidden text-2xl print:block">Prenota online: inquadra il codice</p>
          {qr ? (
            // un'immagine creata nel browser: non serve ottimizzarla
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr}
              alt={`QR code della pagina di ${nome}`}
              className="w-56 rounded-xl bg-white print:w-[12cm]"
            />
          ) : (
            <p className="text-tenue">Preparo il codice…</p>
          )}
          <p className="text-sm break-all text-tenue print:text-lg print:text-black">{indirizzo}</p>
        </div>
        {qr && (
          <>
            <button type="button" className="bottone" onClick={() => window.print()}>
              Stampa
            </button>
            <a href={qr} download={file} className="bottone-bordo">
              Scarica immagine
            </a>
          </>
        )}
      </section>
    </>
  );
}
