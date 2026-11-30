// Posti di una data di gruppo: funzione pura, nessun accesso al database.
import {
  candidate,
  dentro,
  fasceDelGiorno,
  type DatiSlot,
  type Intervallo,
  sovrapposti,
} from "./slot";
import { oggiRoma } from "./tempo";

export type DatiPosti = Intervallo &
  Pick<DatiSlot, "risorse" | "risorseAmmesse" | "orari" | "chiusure" | "occupazioni"> & {
    bufferMinuti: number;
    capienzaMax: number;
    iscritti: number;
    requisiti: { tipoId: string; quantita: number; per: "sessione" | "partecipante" }[];
    /** Chi tiene la data (es. l'istruttore), già prenotato per lei. */
    risorseSessione: string[];
  };

export function postiLiberi(d: DatiPosti) {
  const data = { inizio: d.inizio, fine: d.fine };
  const impegno = {
    inizio: d.inizio,
    fine: new Date(d.fine.getTime() + d.bufferMinuti * 60_000),
  };
  const chiusa = (risorsaId: string | null) =>
    d.chiusure.some((c) => c.risorsaId === risorsaId && sovrapposti(data, c));

  // chiusura arrivata dopo la programmazione, o chi la tiene non c'è più
  const bloccata =
    chiusa(null) ||
    d.risorseSessione.some(
      (id) => chiusa(id) || !d.risorse.some((r) => r.id === id && r.attiva),
    );

  const libere: Record<string, string[]> = {};
  let posti = Math.max(0, d.capienzaMax - d.iscritti);
  for (const { tipoId, quantita, per } of d.requisiti) {
    if (per !== "partecipante") continue;
    libere[tipoId] = candidate(d.risorse, d.risorseAmmesse, tipoId)
      .filter((r) => {
        // chi ha orari propri li rispetta; l'apertura non limita le date di gruppo
        const propri = d.orari.filter((o) => o.risorsaId === r.id);
        return (
          (!propri.length || dentro(data, fasceDelGiorno(oggiRoma(d.inizio), propri))) &&
          !chiusa(r.id) &&
          !d.occupazioni.some((o) => o.risorsaId === r.id && sovrapposti(impegno, o))
        );
      })
      .map((r) => r.id);
    posti = Math.min(posti, Math.floor(libere[tipoId].length / quantita));
  }
  return { posti: bloccata ? 0 : posti, bloccata, libere };
}
