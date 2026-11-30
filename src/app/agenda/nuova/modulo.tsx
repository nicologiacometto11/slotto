"use client";

import { useActionState, useState } from "react";
import { slugDaNome } from "@/lib/abbonamento";
import { crea } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function Modulo() {
  const [stato, invia, inCorso] = useActionState(crea, { nome: "", slug: "", errore: null });
  const [nome, setNome] = useState("");
  // l'indirizzo segue il nome finché non lo si scrive a mano
  const [scelto, setScelto] = useState<string | null>(null);
  const slug = scelto ?? slugDaNome(nome);

  return (
    <form action={invia} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Nome dell&apos;attività
        <input
          name="nome"
          required
          maxLength={80}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className={campo}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Indirizzo della tua pagina
        <input
          name="slug"
          required
          maxLength={40}
          value={slug}
          onChange={(e) => setScelto(e.target.value.toLowerCase())}
          className={campo}
        />
        <span className="text-zinc-500">I clienti prenoteranno su …/{slug || "nome"}</span>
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
        {inCorso ? "Creo…" : "Crea attività"}
      </button>
    </form>
  );
}
