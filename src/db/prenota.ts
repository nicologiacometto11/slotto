import { statoAbbonamento } from "../lib/abbonamento";
import { controllaCliente, type DatiCliente, type Errori } from "../lib/prenotazione";
import { oggiRoma } from "../lib/tempo";
import { schedaCliente } from "./clienti";
import { leggiConfigurazione } from "./configurazione";
import { conRitentativi } from "./conflitti";
import * as s from "./schema";
import { leggiSlot } from "./slot";
import type { Db } from "./tipi";

export type Richiesta = {
  slug: string;
  servizioId: string;
  inizio: Date;
  cliente: DatiCliente;
};

export type Esito =
  | { ok: true; inizio: Date }
  | { ok: false; motivo: "occupato" }
  | { ok: false; motivo: "dati"; errori: Errori };

const OCCUPATO = { ok: false, motivo: "occupato" } as const;

/** Solo per chi gestisce l'attività: mai da richieste della pagina pubblica. */
export type Manuale = {
  /** Risorse scelte a mano; quelle non indicate si assegnano in automatico. */
  preferite: string[];
};

/**
 * Crea una prenotazione di un servizio individuale. La disponibilità si
 * ricontrolla nella transazione; se qualcun altro prende la stessa risorsa nel
 * frattempo si riprova con quelle rimaste.
 */
export async function creaPrenotazione(
  db: Db,
  richiesta: Richiesta,
  adesso: Date,
  manuale?: Manuale,
): Promise<Esito> {
  const controllo = controllaCliente(richiesta.cliente);
  if (!controllo.ok) return { ok: false, motivo: "dati", errori: controllo.errori };
  const { note } = controllo.cliente;
  const { slug, servizioId, inizio } = richiesta;
  if (Number.isNaN(inizio.getTime())) return OCCUPATO;

  return conRitentativi(OCCUPATO, () =>
    db.transaction(async (tx): Promise<Esito> => {
        let c = await leggiConfigurazione(tx, slug);
        // senza prova né abbonamento la pagina pubblica non accetta prenotazioni
        if (!c || !statoAbbonamento(c.attivita, adesso).attivo) return OCCUPATO;
        // il titolare può inserire anche all'ultimo momento
        if (manuale)
          c = { ...c, servizi: c.servizi.map((x) => ({ ...x, anticipoMinimoMinuti: 0 })) };
        const slot = (await leggiSlot(tx, c, servizioId, oggiRoma(inizio), adesso)).find(
          (x) => x.inizio.getTime() === inizio.getTime(),
        );
        if (!slot) return OCCUPATO;
        const servizio = c.servizi.find((x) => x.id === servizioId)!;
        const attivitaId = c.attivita.id;
        // una scelta non libera blocca tutto: niente sostituzioni di nascosto
        const preferite = manuale?.preferite ?? [];
        const libere = Object.values(slot.libere).flat();
        if (!preferite.every((id) => libere.includes(id))) return OCCUPATO;

        const clienteId = await schedaCliente(tx, attivitaId, controllo.cliente);

        const [appuntamento] = await tx
          .insert(s.appuntamenti)
          .values({ attivitaId, servizioId, inizio, fine: slot.fine })
          .returning({ id: s.appuntamenti.id });
        const [prenotazione] = await tx
          .insert(s.prenotazioni)
          .values({
            attivitaId,
            appuntamentoId: appuntamento.id,
            clienteId,
            note,
          })
          .returning({ id: s.prenotazioni.id });

        // l'occupazione comprende la pausa dopo il servizio
        const fineImpegno = new Date(slot.fine.getTime() + servizio.bufferMinuti * 60_000);
        const durante = `[${inizio.toISOString()},${fineImpegno.toISOString()})`;
        await tx.insert(s.occupazioni).values(
          servizio.requisiti.flatMap((r) =>
            // prima le scelte a mano, poi le altre libere
            [...slot.libere[r.tipoId]]
              .sort((a, b) => Number(preferite.includes(b)) - Number(preferite.includes(a)))
              .slice(0, r.quantita)
              .map((risorsaId) => ({
              attivitaId,
              appuntamentoId: appuntamento.id,
              prenotazioneId: r.per === "partecipante" ? prenotazione.id : null,
              risorsaId,
              durante,
            })),
          ),
        );
        return { ok: true, inizio };
      }),
  );
}
