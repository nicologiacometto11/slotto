"use client";

import { useActionState } from "react";
import { accedi, registra } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function Modulo({
  nuovo = false,
  email = "",
  ritorno,
}: {
  nuovo?: boolean;
  email?: string;
  /** Pagina di invito a cui tornare dopo. */
  ritorno?: string;
}) {
  const [stato, invia, inCorso] = useActionState(nuovo ? registra : accedi, {
    email,
    errore: null,
  });

  if (stato.messaggio) return <p role="status">{stato.messaggio}</p>;

  return (
    <form action={invia} className="flex flex-col gap-3">
      {ritorno && <input type="hidden" name="ritorno" value={ritorno} />}
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={stato.email}
          className={campo}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Password
        <input
          name="password"
          type="password"
          autoComplete={nuovo ? "new-password" : "current-password"}
          minLength={nuovo ? 8 : undefined}
          required
          className={campo}
        />
      </label>
      {stato.errore && (
        <p role="alert" className="text-red-600">
          {stato.errore}
        </p>
      )}
      <button
        disabled={inCorso}
        className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {inCorso ? "Un attimo…" : nuovo ? "Crea account" : "Accedi"}
      </button>
    </form>
  );
}
