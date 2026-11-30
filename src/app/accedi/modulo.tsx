"use client";

import Link from "next/link";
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
      {!nuovo && (
        <label className="flex flex-col gap-1.5 font-semibold">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={campo}
          />
        </label>
      )}
      {nuovo && (
        <p className="text-sm text-tenue">
          Usiamo la tua email per creare l&apos;account.{" "}
          <Link className="font-semibold text-blu-testo underline" href="/privacy" target="_blank">
            Informativa privacy
          </Link>
          .
        </p>
      )}
      {stato.errore && (
        <p role="alert" className="font-semibold text-errore">
          {stato.errore}
        </p>
      )}
      <button
        disabled={inCorso}
        className="bottone"
      >
        {inCorso ? "Un attimo…" : nuovo ? "Mandami il link" : "Accedi"}
      </button>
    </form>
  );
}
