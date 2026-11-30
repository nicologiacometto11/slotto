"use client";

import { useRef, useState } from "react";
import { ESEMPI, statoIniziale } from "@/lib/demo";
import { Attivita } from "./attivita";
import { Cliente, INIZIO, type Percorso } from "./cliente";

type Esempio = keyof typeof ESEMPI;
type Vista = "cliente" | "attivita";

export function Demo() {
  const [stato, setStato] = useState(() => statoIniziale("maneggio"));
  const [vista, setVista] = useState<Vista>("cliente");
  const [percorso, setPercorso] = useState<Percorso>(INIZIO);
  const cima = useRef<HTMLDivElement>(null);

  const mostra = (v: Vista) => {
    setVista(v);
    cima.current?.scrollIntoView({ block: "start" });
  };
  const ricomincia = (esempio: Esempio) => {
    setStato(statoIniziale(esempio));
    setPercorso(INIZIO);
    setVista("cliente");
  };

  const fatta = stato.prenotazioni.some((p) => p.nuova && p.daSito);
  const suggerimento =
    vista === "cliente"
      ? fatta
        ? "Prenotazione fatta! Ora passa a «Sono l'attività»: la trovi in agenda."
        : "Sei un cliente: scegli un servizio e prenota. Ci vogliono pochi secondi."
      : fatta
        ? "La tua prenotazione è evidenziata in arancione. L'orario non è più disponibile per gli altri."
        : "Questa è l'agenda di chi gestisce. Prova ad annullare, a inserire una telefonata o a chiudere un pomeriggio.";

  return (
    <div ref={cima} className="flex scroll-mt-2 flex-col gap-4">
      <p className="text-center text-sm text-tenue">
        Dimostrazione con dati inventati: resta sul tuo dispositivo, non salva né invia niente.
      </p>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Scegli un esempio</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(ESEMPI) as Esempio[]).map((nome) => (
            <button
              key={nome}
              type="button"
              aria-pressed={stato.esempio === nome}
              onClick={() => ricomincia(nome)}
              className="gettone capitalize aria-pressed:border-blu aria-pressed:bg-blu aria-pressed:text-white"
            >
              {nome}
            </button>
          ))}
        </div>
      </fieldset>

      {/* resta in vista mentre si scorre: è il passaggio che convince */}
      <div className="sticky top-2 z-10 grid grid-cols-2 gap-1 rounded-2xl border border-linea bg-lieve p-1 shadow-md">
        {(
          [
            ["cliente", "Sono un cliente"],
            ["attivita", "Sono l'attività"],
          ] as const
        ).map(([v, nome]) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => mostra(v)}
            className={`min-h-12 cursor-pointer rounded-xl px-2 text-sm font-bold ${
              vista === v ? "bg-blu text-white" : "text-tenue"
            }`}
          >
            {nome}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="rounded-xl bg-avviso-sfondo px-4 py-3 text-sm font-semibold text-avviso">
        {suggerimento}
      </p>

      {vista === "cliente" ? (
        <Cliente
          stato={stato}
          cambia={setStato}
          percorso={percorso}
          vai={setPercorso}
          versoAttivita={() => mostra("attivita")}
        />
      ) : (
        <Attivita key={stato.esempio} stato={stato} cambia={setStato} />
      )}

      <button type="button" className="collegamento cursor-pointer self-center" onClick={() => ricomincia(stato.esempio)}>
        Ricomincia la demo
      </button>
    </div>
  );
}
