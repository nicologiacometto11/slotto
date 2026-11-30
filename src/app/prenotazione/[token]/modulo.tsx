"use client";

import { useActionState } from "react";
import { disdici, sposta } from "./azioni";

export function Modulo(props: {
  azione: "disdici" | "sposta";
  campi: Record<string, string>;
  testo: string;
  conferma: string;
}) {
  const [stato, invia, inCorso] = useActionState(
    props.azione === "disdici" ? disdici : sposta,
    { avviso: null },
  );
  const rosso = props.azione === "disdici";

  return (
    <form
      action={invia}
      onSubmit={(e) => {
        if (!window.confirm(props.conferma)) e.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      {Object.entries(props.campi).map(([nome, valore]) => (
        <input key={nome} type="hidden" name={nome} value={valore} />
      ))}
      <button
        disabled={inCorso}
        className={rosso ? "bottone-bordo !border-errore text-errore" : "bottone"}
      >
        {inCorso ? "Un attimo…" : props.testo}
      </button>
      {stato.avviso && (
        <p role="alert" className="text-sm text-errore">
          {stato.avviso}
        </p>
      )}
    </form>
  );
}
