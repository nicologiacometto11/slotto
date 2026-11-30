"use client";

import { startTransition, useActionState } from "react";
import { inserisci } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

const CAMPI = [
  { nome: "nome", etichetta: "Nome e cognome", tipo: "text", obbligatorio: true },
  { nome: "telefono", etichetta: "Telefono", tipo: "tel", obbligatorio: true },
  { nome: "email", etichetta: "Email (facoltativa)", tipo: "email", obbligatorio: false },
] as const;

export function Modulo(props: {
  slug: string;
  scelte?: { etichetta: string; opzioni: { id: string; nome: string }[] }[];
} & (
  | { servizio: string; inizio: string }
  // iscrizione a una data di gruppo
  | { data: string; posti: number }
)) {
  const [stato, invia, inCorso] = useActionState(inserisci, {
    valori: { nome: "", telefono: "", email: "", note: "" },
    errori: {},
    avviso: null,
  });

  return (
    <form
      action={invia}
      // così dopo un errore le scelte restano com'erano
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        startTransition(() => invia(dati));
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="slug" value={props.slug} />
      {"data" in props ? (
        <>
          <input type="hidden" name="data" value={props.data} />
          <label className="flex flex-col gap-1 text-sm">
            Quante persone?
            <select name="partecipanti" className={campo}>
              {Array.from({ length: props.posti }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <input type="hidden" name="servizio" value={props.servizio} />
          <input type="hidden" name="inizio" value={props.inizio} />
        </>
      )}
      {CAMPI.map((c) => (
        <label key={c.nome} className="flex flex-col gap-1 text-sm">
          {c.etichetta}
          <input
            name={c.nome}
            type={c.tipo}
            // i dati sono del cliente, non di chi scrive
            autoComplete="off"
            required={c.obbligatorio}
            defaultValue={stato.valori[c.nome]}
            className={campo}
          />
          {stato.errori[c.nome] && <span className="text-red-600">{stato.errori[c.nome]}</span>}
        </label>
      ))}
      {props.scelte?.map((s, i) => (
        <label key={i} className="flex flex-col gap-1 text-sm">
          {s.etichetta}
          <select name="scelta" className={campo}>
            <option value="">Automatico</option>
            {s.opzioni.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="flex flex-col gap-1 text-sm">
        Note (facoltative)
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          defaultValue={stato.valori.note}
          className={campo}
        />
        {stato.errori.note && <span className="text-red-600">{stato.errori.note}</span>}
      </label>
      {stato.avviso && (
        <p role="alert" className="text-red-600">
          {stato.avviso}
        </p>
      )}
      <button
        disabled={inCorso}
        className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {inCorso ? "Salvo…" : "Salva prenotazione"}
      </button>
    </form>
  );
}
