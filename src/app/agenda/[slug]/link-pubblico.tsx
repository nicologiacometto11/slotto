"use client";

import { useState, useSyncExternalStore } from "react";

const mai = () => () => {};

export function LinkPubblico({ indirizzo, nome }: { indirizzo: string; nome: string }) {
  const [copiato, setCopiato] = useState<boolean | null>(null);
  // il menu "Condividi" del telefono o del Mac non c'è in tutti i browser
  const condivisibile = useSyncExternalStore(
    mai,
    () => typeof navigator.share === "function",
    () => false,
  );
  return (
    <section className="carta flex flex-col gap-3">
      <h2 className="text-lg font-bold">La tua pagina per i clienti</h2>
      <p className="rounded-lg bg-lieve px-3 py-2 font-mono text-sm break-all select-all">{indirizzo}</p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          className="bottone"
          onClick={() =>
            navigator.clipboard.writeText(indirizzo).then(
              () => setCopiato(true),
              () => setCopiato(false),
            )
          }
        >
          Copia link
        </button>
        {condivisibile && (
          <button
            type="button"
            className="bottone-bordo"
            onClick={() =>
              // chiudere il menu senza inviare non è un errore
              navigator.share({ title: `Prenota da ${nome}`, url: indirizzo }).catch(() => {})
            }
          >
            Invia
          </button>
        )}
        <a href={indirizzo} target="_blank" rel="noreferrer" className="bottone-bordo">
          Apri
        </a>
      </div>
      {copiato !== null && (
        <p role="status" className={copiato ? "font-semibold text-blu-testo" : "font-semibold text-avviso"}>
          {copiato ? "Link copiato ✓" : "Copia non riuscita: seleziona il link qui sopra."}
        </p>
      )}
    </section>
  );
}
