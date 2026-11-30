"use client";

import { useActionState } from "react";
import { cambia, chiedi } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";
const pulsante =
  "rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60";

export function Richiesta() {
  const [stato, invia, inCorso] = useActionState(chiedi, { errore: null });
  if (stato.inviata)
    return (
      <p role="status">
        Se esiste un account con questa email, tra poco riceverai il link. Controlla anche
        lo spam.
      </p>
    );
  return (
    <form action={invia} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Email del tuo account
        <input type="email" name="email" autoComplete="username" required className={campo} />
      </label>
      {stato.errore && (
        <p role="alert" className="text-red-600">
          {stato.errore}
        </p>
      )}
      <button disabled={inCorso} className={pulsante}>
        Mandami il link
      </button>
    </form>
  );
}

export function NuovaPassword({ token }: { token: string }) {
  const [stato, invia, inCorso] = useActionState(cambia, { errore: null });
  return (
    <form action={invia} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <label className="flex flex-col gap-1 text-sm">
        Nuova password (almeno 8 caratteri)
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={campo}
        />
      </label>
      {stato.errore && (
        <p role="alert" className="text-red-600">
          {stato.errore}
        </p>
      )}
      <button disabled={inCorso} className={pulsante}>
        Salva la password
      </button>
    </form>
  );
}
