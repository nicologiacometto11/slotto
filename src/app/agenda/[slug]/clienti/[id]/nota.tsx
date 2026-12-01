"use client";

import { startTransition, useActionState, useState } from "react";
import { CampoNota } from "../../../../clienti";
import { salva } from "./azioni";

export function Nota(props: { slug: string; id: string; nota: string | null }) {
  const [stato, invia, inCorso] = useActionState(salva, { errore: null });
  // "Salvato" sparisce appena si ricomincia a scrivere
  const [modificata, setModificata] = useState(false);

  return (
    <form
      action={invia}
      onChange={() => setModificata(true)}
      // dopo un errore il testo resta
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        setModificata(false);
        startTransition(() => invia(dati));
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="slug" value={props.slug} />
      <input type="hidden" name="id" value={props.id} />
      <CampoNota nota={props.nota} />
      <button disabled={inCorso} className="bottone">
        {inCorso ? "Salvo…" : "Salva nota"}
      </button>
      {stato.errore && (
        <p role="alert" className="text-errore">
          {stato.errore}
        </p>
      )}
      {stato.salvato && !modificata && !inCorso && (
        <p role="status" className="text-blu-testo">
          Salvata ✓
        </p>
      )}
    </form>
  );
}
