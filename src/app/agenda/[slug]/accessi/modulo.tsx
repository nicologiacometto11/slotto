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
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
        />
        <button
          disabled={inCorso}
          className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {inCorso ? "Invio…" : "Invita"}
        </button>
      </form>
      {stato.errore && (
        <p role="alert" className="text-red-600">
          {stato.errore}
        </p>
      )}
      {stato.invito && (
        <div role="status" className="flex flex-col items-start gap-1">
          <p className={stato.invito.spedito ? "text-teal-600" : "text-amber-600"}>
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
