"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AggiungiAlCalendario } from "../calendario";
import { CopiaLink } from "../copia-link";
import { Esito } from "../richieste";
import { Trappola } from "../trappola";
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

export function Modulo(props: {
  slug: string;
  riepilogo: string;
  disponibile: boolean;
  ritorno: string;
  attivita: string;
  /** L'attività accetta le richieste a mano. */
  confermaManuale: boolean;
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
      <div role="status" data-fatta className="flex flex-col gap-4">
        <Esito inAttesa={Boolean(esito.inAttesa)} attivita={props.attivita} />
        <div className="carta">
          <p className="text-lg font-semibold">{props.riepilogo}</p>
          <p className="text-tenue">
            A nome di {valori.nome}
            {persone > 1 && `, per ${persone} persone`}
          </p>
        </div>
        {!esito.inAttesa && (
          <AggiungiAlCalendario
            file={`/prenotazione/${esito.token}/calendario`}
            google={`/prenotazione/${esito.token}/calendario?google`}
          />
        )}
        <p className="text-sm text-tenue">
          Per spostare o disdire usa il tuo link personale. Conservalo.
        </p>
        <Link className="bottone" href={`/prenotazione/${esito.token}`}>
          {esito.inAttesa ? "Controlla la richiesta" : "Gestisci la prenotazione"}
        </Link>
        <CopiaLink
          percorso={`/prenotazione/${esito.token}`}
          testo="Copia il link"
          classe="bottone-bordo"
        />
        <Link className="torna self-center" href={`/${props.slug}`}>
          ← Torna all&apos;inizio
        </Link>
      </div>
    );
  }

  if (!props.disponibile || (esito && !esito.ok && esito.motivo === "occupato")) {
    return (
      <div role="alert" className="carta flex flex-col gap-3">
        <p className="text-lg font-semibold">
          {"data" in props
            ? "In questa data non ci sono abbastanza posti."
            : "Questo orario non è più disponibile."}
        </p>
        <Link className="bottone" href={props.ritorno}>
          {"data" in props ? "Torna alle date" : "Scegline un altro"}
        </Link>
      </div>
    );
  }

  return (
    <form action={invia} className="flex flex-col gap-3">
      <p className="carta border-l-6 !border-l-arancio text-lg font-semibold">{props.riepilogo}</p>
      <input type="hidden" name="slug" value={props.slug} />
      <Trappola />
      {"data" in props ? (
        <>
          <input type="hidden" name="data" value={props.data} />
          <label className="flex flex-col gap-1.5 font-semibold">
            Quante persone?
            <select
              key={`${props.posti}-${persone}`}
              name="partecipanti"
              defaultValue={persone}
              onChange={(e) => setPersone(Number(e.target.value))}
              className="campo font-normal"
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
        <label key={c.nome} className="flex flex-col gap-1.5 font-semibold">
          {c.etichetta}
          <input
            name={c.nome}
            type={c.tipo}
            autoComplete={c.auto}
            required={c.obbligatorio}
            defaultValue={valori[c.nome]}
            aria-invalid={Boolean(errori[c.nome])}
            className="campo font-normal"
          />
          {errori[c.nome] && <span className="text-sm text-errore">{errori[c.nome]}</span>}
        </label>
      ))}
      <label className="flex flex-col gap-1.5 font-semibold">
        Note (facoltative)
        <textarea name="note" rows={3} maxLength={500} defaultValue={valori.note} className="campo font-normal" />
        {errori.note && <span className="text-sm text-errore">{errori.note}</span>}
      </label>
      {esito && !esito.ok && (esito.motivo === "limite" || esito.motivo === "troppe") && (
        <p role="alert" className="rounded-xl bg-avviso-sfondo px-4 py-3 font-semibold text-avviso">
          {esito.motivo === "limite"
            ? "Con questo numero hai già il massimo di prenotazioni in programma: per altre contatta l'attività."
            : "Troppe richieste: riprova più tardi o contatta l'attività."}
        </p>
      )}
      {esito && !esito.ok && esito.motivo === "errore" && (
        <p role="alert" className="text-sm text-errore">
          Qualcosa è andato storto, riprova tra poco.
        </p>
      )}
      <p className="text-sm text-tenue">
        I tuoi dati servono a gestire la prenotazione.{" "}
        <Link
          className="font-semibold text-blu-testo underline"
          href={`/${props.slug}/privacy`}
          target="_blank"
        >
          Informativa privacy
        </Link>
        . Non scrivere dati sulla salute.
      </p>
      {props.confermaManuale && (
        <p className="text-sm font-semibold">La prenotazione vale dopo la conferma dell&apos;attività.</p>
      )}
      <button disabled={inCorso} className="bottone mt-2">
        {inCorso ? "Invio…" : props.confermaManuale ? "Invia la richiesta" : "Conferma prenotazione"}
      </button>
    </form>
  );
}
