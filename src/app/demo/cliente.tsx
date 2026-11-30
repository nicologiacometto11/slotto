"use client";

import { useState } from "react";
import {
  annulla,
  GIORNI_DEMO,
  orariLiberi,
  postiGruppo,
  prenota,
  sposta,
  type StatoDemo,
} from "@/lib/demo";
import { type Cambia, dati, Giorni, nomeGiorno, Orari, Schermo, servizioDi } from "./comuni";

export type Percorso = {
  servizio?: string;
  giorno: string;
  ora?: string;
  /** Id della prenotazione appena fatta. */
  fatta?: number;
  sposta?: boolean;
};

export const INIZIO: Percorso = { giorno: GIORNI_DEMO[0].data };

export function Cliente(props: {
  stato: StatoDemo;
  cambia: Cambia;
  percorso: Percorso;
  vai: (p: Percorso) => void;
  versoAttivita: () => void;
}) {
  const { stato, cambia, percorso: p, vai } = props;
  const e = dati(stato);
  const [nome, setNome] = useState("Mario Rossi");
  const mia = stato.prenotazioni.find((x) => x.id === p.fatta);
  const servizio = p.servizio ? servizioDi(stato, p.servizio) : null;
  const passo = mia || p.ora ? 3 : servizio ? 2 : 1;

  const indietro = (testo: string, dove: Percorso) => (
    <button type="button" className="collegamento cursor-pointer self-start" onClick={() => vai(dove)}>
      ← {testo}
    </button>
  );

  let contenuto;
  if (mia && p.sposta) {
    contenuto = (
      <>
        {indietro("Lascia com'è", { ...p, sposta: false })}
        <h3 className="text-xl font-bold">Scegli il nuovo orario</h3>
        <Giorni scelto={p.giorno} scegli={(giorno) => vai({ ...p, giorno })} />
        <Orari
          orari={orariLiberi(stato, mia.servizioId, p.giorno, mia.id)
            .map((o) => o.ora)
            .filter((ora) => ora !== mia.ora || p.giorno !== mia.giorno)}
          scegli={(ora) => {
            cambia(sposta(stato, mia.id, p.giorno, ora));
            vai({ ...p, sposta: false });
          }}
        />
      </>
    );
  } else if (mia) {
    const annullata = mia.stato === "annullata";
    const quando = `${nomeGiorno(mia.giorno)} alle ${mia.ora}`;
    contenuto = (
      <>
        <div role="status" className="flex flex-col items-center gap-2 text-center">
          <span
            aria-hidden
            className={`grid h-16 w-16 place-items-center rounded-full text-3xl text-white ${
              annullata ? "bg-errore" : "bg-blu"
            }`}
          >
            {annullata ? "×" : "✓"}
          </span>
          <p className="text-2xl font-bold">
            {annullata
              ? "Prenotazione disdetta"
              : mia.spostata
                ? "Prenotazione spostata"
                : "Prenotazione confermata"}
          </p>
          {annullata && <p className="text-tenue">L&apos;orario è tornato libero.</p>}
        </div>

        {/* l'email che arriva davvero, in piccolo */}
        <p className="text-sm font-semibold text-tenue">L&apos;email che riceve il cliente</p>
        <div className="overflow-hidden rounded-2xl border border-linea bg-white text-[#0f172a]">
          <p className="bg-[#1e40af] px-4 py-3 font-bold text-white">{e.nome}</p>
          <div className="flex flex-col gap-2 p-4">
            <p className="text-lg font-bold">
              {annullata ? "Prenotazione disdetta" : "Prenotazione confermata"}
            </p>
            <p className="text-sm">Ciao {mia.nome},</p>
            <div className="rounded-xl border border-l-6 border-[#cbd5e1] border-l-[#f97316] p-3 font-bold">
              <p>{servizioDi(stato, mia.servizioId).nome}</p>
              <p>{quando}</p>
            </div>
            <span className="self-start rounded-xl bg-[#1d4ed8] px-4 py-2.5 text-sm font-bold text-white">
              {annullata ? "Prenota di nuovo" : "Sposta o disdici"}
            </span>
          </div>
        </div>

        {!annullata && (
          <>
            <button type="button" className="bottone-bordo" onClick={() => vai({ ...p, sposta: true })}>
              Sposta in un altro orario
            </button>
            <button
              type="button"
              className="bottone-bordo !border-errore text-errore"
              onClick={() => cambia(annulla(stato, mia.id))}
            >
              Disdici la prenotazione
            </button>
          </>
        )}
        <button type="button" className="bottone" onClick={props.versoAttivita}>
          Guarda cosa vede l&apos;attività →
        </button>
        <button type="button" className="collegamento cursor-pointer self-center" onClick={() => vai(INIZIO)}>
          Fai un&apos;altra prenotazione
        </button>
      </>
    );
  } else if (servizio && p.ora) {
    const gruppo = servizio.posti > 1;
    contenuto = (
      <>
        {indietro("Cambia orario", { servizio: servizio.id, giorno: p.giorno })}
        <p className="carta border-l-6 !border-l-arancio text-lg font-semibold">
          {servizio.nome} · {nomeGiorno(p.giorno)} alle {p.ora}
        </p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(evento) => {
            evento.preventDefault();
            const nuovo = prenota(stato, {
              servizioId: servizio.id,
              giorno: p.giorno,
              ora: p.ora!,
              nome: nome.trim() || "Mario Rossi",
              daSito: true,
            });
            if (nuovo === stato) return vai({ giorno: p.giorno, servizio: servizio.id });
            cambia(nuovo);
            vai({ giorno: p.giorno, servizio: servizio.id, fatta: nuovo.prenotazioni.at(-1)!.id });
          }}
        >
          <label className="flex flex-col gap-1.5 font-semibold">
            Il tuo nome
            <input className="campo font-normal" value={nome} maxLength={60} onChange={(x) => setNome(x.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">
            Telefono
            <input className="campo font-normal text-tenue" value="333 000 0000" readOnly />
          </label>
          {gruppo && <p className="text-sm text-tenue">Nella demo si iscrive una persona alla volta.</p>}
          <button className="bottone">Conferma prenotazione</button>
        </form>
      </>
    );
  } else if (servizio) {
    const g = e.gruppo;
    contenuto = (
      <>
        {indietro("Cambia servizio", INIZIO)}
        <h3 className="text-xl font-bold">
          {servizio.posti > 1 ? "Scegli una data" : "Quando vuoi venire?"}
        </h3>
        <p className="text-tenue">
          {servizio.nome} · {servizio.durata} min · {servizio.prezzo} €
        </p>
        {servizio.posti > 1 && g ? (
          <button
            type="button"
            disabled={!postiGruppo(stato, servizio.id)}
            onClick={() => vai({ ...p, giorno: g.giorno, ora: g.ora })}
            className="scelta cursor-pointer text-left disabled:opacity-60"
          >
            <span className="block text-lg font-semibold">
              {nomeGiorno(g.giorno)} alle {g.ora}
            </span>
            <span className="text-sm text-tenue">
              {postiGruppo(stato, servizio.id)
                ? `${postiGruppo(stato, servizio.id)} posti liberi`
                : "Completo"}
            </span>
          </button>
        ) : (
          <>
            <Giorni scelto={p.giorno} scegli={(giorno) => vai({ ...p, giorno })} />
            <Orari
              orari={orariLiberi(stato, servizio.id, p.giorno).map((o) => o.ora)}
              scegli={(ora) => vai({ ...p, ora })}
            />
          </>
        )}
      </>
    );
  } else {
    contenuto = (
      <>
        <h3 className="text-xl font-bold">Cosa vuoi prenotare?</h3>
        {e.servizi.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => vai({ ...p, servizio: s.id })}
            className="scelta flex cursor-pointer items-center justify-between gap-3 text-left"
          >
            <span>
              <span className="block text-lg font-semibold">{s.nome}</span>
              <span className="text-sm text-tenue">
                {s.posti > 1 && "Di gruppo · "}
                {s.durata} min · {s.prezzo} €
              </span>
            </span>
            <span aria-hidden className="text-2xl text-arancio">
              ›
            </span>
          </button>
        ))}
        <p className="text-center text-sm text-tenue">Senza registrazione e senza app.</p>
      </>
    );
  }

  return (
    <Schermo titolo={e.nome} sotto={`${e.indirizzo} · ${e.telefono}`}>
      <div role="img" aria-label={`Passo ${passo} di 3`} className="flex gap-1.5">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= passo ? "bg-arancio" : "bg-linea"}`} />
        ))}
      </div>
      {contenuto}
    </Schermo>
  );
}
