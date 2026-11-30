"use client";

import { useActionState } from "react";
import { Trappola } from "../trappola";
import { accedi, registra } from "./azioni";

const campo = "campo font-normal";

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
      {nuovo && <Trappola />}
      <label className="flex flex-col gap-1.5 font-semibold">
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
      <label className="flex flex-col gap-1.5 font-semibold">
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
        <p role="alert" className="font-semibold text-errore">
          {stato.errore}
        </p>
      )}
      <button
        disabled={inCorso}
        className="bottone"
      >
        {inCorso ? "Un attimo…" : nuovo ? "Crea account" : "Accedi"}
      </button>
    </form>
  );
}
