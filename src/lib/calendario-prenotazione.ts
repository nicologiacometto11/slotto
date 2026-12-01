import type { Evento } from "./calendario";

/** Come si presenta una prenotazione nel calendario. */
export function eventoPrenotazione(p: {
  id: string;
  servizio: string;
  attivita: { nome: string; indirizzo: string | null; telefono: string | null };
  inizio: Date;
  fine: Date;
  /** La pagina personale da cui spostare o disdire. */
  link: string;
}): Evento {
  return {
    id: p.id,
    titolo: `${p.servizio} - ${p.attivita.nome}`,
    inizio: p.inizio,
    fine: p.fine,
    luogo: p.attivita.indirizzo,
    descrizione: [
      p.attivita.telefono && `Telefono: ${p.attivita.telefono}`,
      `Sposta o disdici: ${p.link}`,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
