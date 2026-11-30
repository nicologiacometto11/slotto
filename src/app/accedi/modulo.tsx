"use client";

import { useActionState } from "react";
import { accedi } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function Modulo() {
  const [stato, invia, inCorso] = useActionState(accedi, { email: "", errore: null });

  return (
    <form action={invia} className="flex flex-col gap-3">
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
          autoComplete="current-password"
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
        {inCorso ? "Entro…" : "Accedi"}
      </button>
    </form>
  );
}
