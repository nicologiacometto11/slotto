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
        className={`rounded-lg border px-4 py-2 font-medium disabled:opacity-60 ${
          rosso ? "border-red-600 text-red-600" : "border-teal-600 bg-teal-600 text-white"
        }`}
      >
        {inCorso ? "Un attimo…" : props.testo}
      </button>
      {stato.avviso && (
        <p role="alert" className="text-red-600">
          {stato.avviso}
        </p>
      )}
    </form>
  );
}
