"use client";

import { startTransition, useActionState } from "react";
import { SceltePersone } from "../../../../spostamento";
import { sposta } from "./azioni";

export function Modulo(props: {
  slug: string;
  id: string;
  testo: string;
  conferma: string;
  /** Una tendina per ogni persona o cosa richiesta. */
  scelte?: { etichetta: string; opzioni: { id: string; nome: string }[] }[];
  inizio?: string;
  data?: string;
}) {
  const [stato, invia, inCorso] = useActionState(sposta, { avviso: null });

  return (
    <form
      action={invia}
      // dopo un errore le scelte restano com'erano
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm(props.conferma)) return;
        const dati = new FormData(e.currentTarget);
        startTransition(() => invia(dati));
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="slug" value={props.slug} />
      <input type="hidden" name="id" value={props.id} />
      {props.inizio && <input type="hidden" name="inizio" value={props.inizio} />}
      {props.data && <input type="hidden" name="data" value={props.data} />}
      {props.scelte && <SceltePersone scelte={props.scelte} />}
      <button disabled={inCorso} className={props.data ? "bottone-bordo" : "bottone"}>
        {inCorso ? "Sposto…" : props.testo}
      </button>
      {stato.avviso && (
        <p role="alert" className="text-errore">
          {stato.avviso}
        </p>
      )}
    </form>
  );
}
