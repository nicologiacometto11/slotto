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
  const pulsante = "rounded-lg border border-teal-600 px-3 py-1.5 font-medium text-teal-600";

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
      <h2 className="font-semibold">La tua pagina per i clienti</h2>
      <p className="break-all font-mono select-all">{indirizzo}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-lg bg-teal-600 px-3 py-1.5 font-medium text-white"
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
            className={pulsante}
            onClick={() =>
              // chiudere il menu senza inviare non è un errore
              navigator.share({ title: `Prenota da ${nome}`, url: indirizzo }).catch(() => {})
            }
          >
            Invia
          </button>
        )}
        <a href={indirizzo} target="_blank" rel="noreferrer" className={pulsante}>
          Apri
        </a>
      </div>
      {copiato !== null && (
        <p role="status" className={copiato ? "text-teal-600" : "text-amber-600"}>
          {copiato ? "Link copiato ✓" : "Copia non riuscita: seleziona il link qui sopra."}
        </p>
      )}
    </section>
  );
}
