"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { slugDaNome } from "@/lib/abbonamento";
import { crea } from "./azioni";

const campo = "campo font-normal";

export function Modulo() {
  const [stato, invia, inCorso] = useActionState(crea, { nome: "", slug: "", errore: null });
  const [nome, setNome] = useState("");
  // l'indirizzo segue il nome finché non lo si scrive a mano
  const [scelto, setScelto] = useState<string | null>(null);
  const slug = scelto ?? slugDaNome(nome);

  return (
    <form action={invia} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 font-semibold">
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
      <label className="flex flex-col gap-1.5 font-semibold">
        Link della tua pagina
        <input
          name="slug"
          required
          maxLength={40}
          value={slug}
          onChange={(e) => setScelto(e.target.value.toLowerCase())}
          className={campo}
        />
        <span className="text-sm font-normal text-tenue">I clienti prenoteranno su …/{slug || "nome"}</span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="accordo" value="si" required className="mt-0.5 h-6 w-6 shrink-0" />
        <span>
          Accetto l&apos;
          <Link className="font-semibold text-blu-testo underline" href="/trattamento-dati" target="_blank">
            accordo sul trattamento dei dati
          </Link>{" "}
          dei miei clienti.
        </span>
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
        {inCorso ? "Creo…" : "Crea attività"}
      </button>
    </form>
  );
}
