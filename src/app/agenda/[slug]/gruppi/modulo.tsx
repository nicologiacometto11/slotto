"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { programma } from "./azioni";

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

type Servizio = {
  id: string;
  nome: string;
  /** Una tendina per ogni persona o cosa che tiene la data. */
  scelte: { etichetta: string; opzioni: { id: string; nome: string }[] }[];
};

export function Modulo(props: {
  slug: string;
  servizi: Servizio[];
  giorno: string;
  oggi: string;
  massimo: number;
}) {
  const [stato, invia, inCorso] = useActionState(programma, { esito: null });
  const [servizioId, setServizio] = useState(props.servizi[0].id);
  const servizio = props.servizi.find((s) => s.id === servizioId) ?? props.servizi[0];
  const { esito } = stato;

  return (
    <form
      // i campi restano compilati, per programmare facilmente un altro orario
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        startTransition(() => invia(dati));
      }}
      action={invia}
      className="flex flex-col gap-3 text-sm"
    >
      <input type="hidden" name="slug" value={props.slug} />
      <label className="flex flex-col gap-1">
        Servizio di gruppo
        <select
          name="servizio"
          value={servizio.id}
          onChange={(e) => setServizio(e.target.value)}
          className={campo}
        >
          {props.servizi.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          Primo giorno
          <input
            type="date"
            name="giorno"
            required
            min={props.oggi}
            defaultValue={props.giorno}
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1">
          Ora di inizio
          <input type="time" name="ora" required className={campo} />
        </label>
      </div>
      {servizio.scelte.map((s, i) => (
        <label key={`${servizio.id}-${i}`} className="flex flex-col gap-1">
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
      <label className="flex flex-col gap-1">
        Ripeti ogni settimana, per quante settimane? (1 = una volta sola)
        <input
          type="number"
          name="settimane"
          min={1}
          max={props.massimo}
          defaultValue={1}
          required
          className={campo}
        />
      </label>
      <button
        disabled={inCorso}
        className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60"
      >
        {inCorso ? "Programmo…" : "Programma"}
      </button>

      {esito && !esito.ok && (
        <p role="alert" className="text-red-600">
          {esito.errore}
        </p>
      )}
      {esito?.ok && (
        <div role="status" className="flex flex-col gap-2">
          <p className={esito.create ? "text-teal-600" : "text-amber-600"}>
            {esito.create === 0
              ? "Nessuna data aggiunta."
              : esito.create === 1
                ? "1 data aggiunta ✓"
                : `${esito.create} date aggiunte ✓`}
          </p>
          {esito.saltate.length > 0 && (
            <div className="text-amber-600">
              <p>Date saltate:</p>
              <ul className="list-disc pl-5">
                {esito.saltate.map((s) => (
                  <li key={s.giorno}>
                    {data.format(new Date(`${s.giorno}T12:00:00Z`))}: {s.motivo}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link className="text-teal-600 underline" href={`/agenda/${props.slug}?vista=settimana`}>
            Vai all&apos;agenda →
          </Link>
        </div>
      )}
    </form>
  );
}
