"use client";

import { useActionState } from "react";
import { CopiaLink } from "../../../copia-link";
import { invita } from "./azioni";

export function Modulo({ slug }: { slug: string }) {
  const [stato, invia, inCorso] = useActionState(invita, { errore: null });

  return (
    <div className="flex flex-col gap-2 text-sm">
      <form action={invia} className="flex flex-wrap gap-2">
        <input type="hidden" name="slug" value={slug} />
        <input
          type="email"
          name="email"
          required
          placeholder="Email del collaboratore"
          aria-label="Email del collaboratore"
          className="campo min-w-0 flex-1"
        />
        <button
          disabled={inCorso}
          className="bottone"
        >
          {inCorso ? "Invio…" : "Invita"}
        </button>
      </form>
      {stato.errore && (
        <p role="alert" className="text-errore">
          {stato.errore}
        </p>
      )}
      {stato.invito && (
        <div role="status" className="flex flex-col items-start gap-1">
          <p className={stato.invito.spedito ? "text-blu-testo" : "text-avviso"}>
            {stato.invito.spedito
              ? `Invito spedito a ${stato.invito.email} ✓`
              : "Invito creato, ma l'email non è partita: manda tu il link."}
          </p>
          <CopiaLink
            key={stato.invito.percorso}
            percorso={stato.invito.percorso}
            testo="Copia il link d'invito"
          />
        </div>
      )}
    </div>
  );
}
