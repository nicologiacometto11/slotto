"use client";

import { useActionState } from "react";
import { Trappola } from "../trappola";
import { cambia, chiedi } from "./azioni";

const campo = "campo font-normal";
const pulsante = "bottone";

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
      <Trappola />
      <label className="flex flex-col gap-1.5 font-semibold">
        Email del tuo account
        <input type="email" name="email" autoComplete="username" required className={campo} />
      </label>
      {stato.errore && (
        <p role="alert" className="font-semibold text-errore">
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
      <label className="flex flex-col gap-1.5 font-semibold">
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
        <p role="alert" className="font-semibold text-errore">
          {stato.errore}
        </p>
      )}
      <button disabled={inCorso} className={pulsante}>
        Salva la password
      </button>
    </form>
  );
}
