"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CopiaLink } from "../copia-link";
import { prenota, type Stato } from "./azioni";

const INIZIALE: Stato = {
  valori: { nome: "", telefono: "", email: "", note: "" },
  esito: null,
};

const CAMPI = [
  { nome: "nome", etichetta: "Nome e cognome", tipo: "text", auto: "name", obbligatorio: true },
  { nome: "telefono", etichetta: "Telefono", tipo: "tel", auto: "tel", obbligatorio: true },
  { nome: "email", etichetta: "Email (facoltativa)", tipo: "email", auto: "email", obbligatorio: false },
] as const;

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function Modulo(props: {
  slug: string;
  riepilogo: string;
  disponibile: boolean;
  ritorno: string;
} & (
  | { servizio: string; inizio: string }
  // iscrizione a una data di gruppo
  | { data: string; posti: number }
)) {
  const [stato, invia, inCorso] = useActionState(prenota, INIZIALE);
  const { esito, valori } = stato;
  // per ricordare la scelta dopo un errore e mostrarla nella conferma
  const [persone, setPersone] = useState(1);
  const errori = esito && !esito.ok && esito.motivo === "dati" ? esito.errori : {};

  if (esito?.ok) {
    return (
      <div role="status" className="rounded-2xl bg-teal-50 p-5 dark:bg-teal-950">
        <p className="text-lg font-bold">Prenotazione confermata ✓</p>
        <p>{props.riepilogo}</p>
        <p className="mt-2 text-sm">
          A nome di {valori.nome}
          {persone > 1 && `, per ${persone} persone`}.
        </p>
        <div className="mt-4 flex flex-col items-start gap-1 border-t border-teal-600/40 pt-3 text-sm">
          <p>Per spostare o disdire usa il tuo link personale. Conservalo:</p>
          <Link className="font-medium text-teal-600 underline" href={`/prenotazione/${esito.token}`}>
            Gestisci la prenotazione
          </Link>
          <CopiaLink percorso={`/prenotazione/${esito.token}`} testo="Copia il link" />
        </div>
        <Link className="mt-4 inline-block text-teal-600 underline" href={`/${props.slug}`}>
          Torna all&apos;inizio
        </Link>
      </div>
    );
  }

  if (!props.disponibile || (esito && !esito.ok && esito.motivo === "occupato")) {
    return (
      <div role="alert" className="flex flex-col gap-2">
        <p className="font-medium">
          {"data" in props
            ? "In questa data non ci sono abbastanza posti."
            : "Questo orario non è più disponibile."}
        </p>
        <Link className="text-teal-600 underline" href={props.ritorno}>
          {"data" in props ? "Torna alle date" : "Scegline un altro"}
        </Link>
      </div>
    );
  }

  return (
    <form action={invia} className="flex flex-col gap-3">
      <p className="font-medium">{props.riepilogo}</p>
      <input type="hidden" name="slug" value={props.slug} />
      {"data" in props ? (
        <>
          <input type="hidden" name="data" value={props.data} />
          <label className="flex flex-col gap-1 text-sm">
            Quante persone?
            <select
              key={`${props.posti}-${persone}`}
              name="partecipanti"
              defaultValue={persone}
              onChange={(e) => setPersone(Number(e.target.value))}
              className={campo}
            >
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
            autoComplete={c.auto}
            required={c.obbligatorio}
            defaultValue={valori[c.nome]}
            aria-invalid={Boolean(errori[c.nome])}
            className={campo}
          />
          {errori[c.nome] && <span className="text-red-600">{errori[c.nome]}</span>}
        </label>
      ))}
      <label className="flex flex-col gap-1 text-sm">
        Note (facoltative)
        <textarea name="note" rows={3} maxLength={500} defaultValue={valori.note} className={campo} />
        {errori.note && <span className="text-red-600">{errori.note}</span>}
      </label>
      {esito && !esito.ok && esito.motivo === "errore" && (
        <p role="alert" className="text-red-600">
          Qualcosa è andato storto, riprova tra poco.
        </p>
      )}
      <button
        disabled={inCorso}
        className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {inCorso ? "Prenoto…" : "Conferma prenotazione"}
      </button>
    </form>
  );
}
