"use client";

// Elenco e scheda dei clienti nella demo.
import Link from "next/link";
import { useState } from "react";
import { notaDi, persone, salvaNota, servizioDi } from "@/lib/demo";
import { cerca } from "@/lib/clienti";
import { oggiRoma } from "@/lib/tempo";
import { Pagina } from "../agenda/[slug]/pagina";
import { CampoCerca, CampoNota, ElencoClienti, etichettaStato, SchedaCliente } from "../clienti";
import { Modulo, quando, testo, useDemo } from "./comuni";

export function Clienti() {
  const { stato, query, vai } = useDemo();
  const cercato = query.get("cerca") ?? "";
  return (
    <Pagina
      titolo="Clienti"
      attivita={stato.attivita.nome}
      ritorno={{ href: "/agenda/demo/altro", testo: "Altro" }}
    >
      <Modulo
        classe="flex gap-2"
        salva={(dati) => vai(`/agenda/demo/clienti?cerca=${encodeURIComponent(testo(dati, "cerca"))}`)}
      >
        <CampoCerca valore={cercato} />
      </Modulo>
      {cercato && (
        <Link className="torna self-start" href="/agenda/demo/clienti">
          ← Tutti i clienti
        </Link>
      )}
      <ElencoClienti
        persone={cerca(persone(stato), cercato)}
        base="/agenda/demo/clienti"
        cercato={Boolean(cercato)}
      />
    </Pagina>
  );
}

export function Scheda({ id }: { id: string }) {
  const { stato, cambia, adesso } = useDemo();
  const [salvata, setSalvata] = useState(false);
  const persona = persone(stato).find((p) => p.ids.includes(id));
  if (!persona) return <Clienti />;
  const sue = stato.prenotazioni
    .filter((p) => persona.ids.includes(p.id))
    .sort((a, b) => b.inizio.getTime() - a.inizio.getTime());

  return (
    <Pagina
      titolo={persona.nome}
      attivita={stato.attivita.nome}
      ritorno={{ href: "/agenda/demo/clienti", testo: "Clienti" }}
    >
      <SchedaCliente
        telefono={persona.telefono}
        email={persona.email}
        storico={sue.map((p) => ({
          id: p.id,
          quando: quando(p.inizio),
          servizio: servizioDi(stato, p.servizioId).nome,
          partecipanti: p.partecipanti,
          note: p.note,
          etichetta: etichettaStato(p),
          giorno: `/agenda/demo?giorno=${oggiRoma(p.inizio)}`,
          futuro: p.inizio > adesso && p.stato !== "annullata",
          disdetta: Boolean(p.disdettaClienteIl),
          assente: p.stato === "no_show",
        }))}
      >
        <Modulo
          classe="flex flex-col gap-3"
          salva={(dati) => {
            cambia(salvaNota(stato, persona, testo(dati, "nota")));
            setSalvata(true);
          }}
        >
          <CampoNota nota={notaDi(stato, sue[0])} />
          <button className="bottone">Salva nota</button>
          {salvata && (
            <p role="status" className="text-blu-testo">
              Salvata ✓
            </p>
          )}
        </Modulo>
      </SchedaCliente>
    </Pagina>
  );
}
