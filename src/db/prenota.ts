import { and, eq, isNull } from "drizzle-orm";
import { statoAbbonamento } from "../lib/abbonamento";
import { controllaCliente, type DatiCliente, type Errori } from "../lib/prenotazione";
import { oggiRoma } from "../lib/tempo";
import { leggiConfigurazione } from "./configurazione";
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
const TENTATIVI = 5;
// 23P01: l'EXCLUDE ha trovato una sovrapposizione; 40P01: due inserimenti incrociati
const CONFLITTI = ["23P01", "40P01"];

function conflitto(errore: unknown): boolean {
  if (typeof errore !== "object" || errore === null) return false;
  const e = errore as { code?: string; cause?: unknown };
  return CONFLITTI.includes(e.code ?? "") || conflitto(e.cause);
}

/**
 * Crea una prenotazione di un servizio individuale. La disponibilità si
 * ricontrolla nella transazione; se qualcun altro prende la stessa risorsa nel
 * frattempo si riprova con quelle rimaste.
 */
export async function creaPrenotazione(
  db: Db,
  richiesta: Richiesta,
  adesso: Date,
): Promise<Esito> {
  const controllo = controllaCliente(richiesta.cliente);
  if (!controllo.ok) return { ok: false, motivo: "dati", errori: controllo.errori };
  const { nome, telefono, email, note } = controllo.cliente;
  const { slug, servizioId, inizio } = richiesta;
  if (Number.isNaN(inizio.getTime())) return OCCUPATO;

  for (let tentativo = 1; tentativo <= TENTATIVI; tentativo++) {
    try {
      return await db.transaction(async (tx): Promise<Esito> => {
        const c = await leggiConfigurazione(tx, slug);
        // senza prova né abbonamento la pagina pubblica non accetta prenotazioni
        if (!c || !statoAbbonamento(c.attivita, adesso).attivo) return OCCUPATO;
        const slot = (await leggiSlot(tx, c, servizioId, oggiRoma(inizio), adesso)).find(
          (x) => x.inizio.getTime() === inizio.getTime(),
        );
        if (!slot) return OCCUPATO;
        const servizio = c.servizi.find((x) => x.id === servizioId)!;
        const attivitaId = c.attivita.id;

        // stessa persona (nome, telefono, email uguali) = stessa scheda cliente
        let [cliente] = await tx
          .select({ id: s.clienti.id })
          .from(s.clienti)
          .where(
            and(
              eq(s.clienti.attivitaId, attivitaId),
              eq(s.clienti.telefono, telefono),
              eq(s.clienti.nome, nome),
              email ? eq(s.clienti.email, email) : isNull(s.clienti.email),
            ),
          )
          .limit(1);
        if (!cliente) {
          [cliente] = await tx
            .insert(s.clienti)
            .values({ attivitaId, nome, telefono, email })
            .returning({ id: s.clienti.id });
        }

        const [appuntamento] = await tx
          .insert(s.appuntamenti)
          .values({ attivitaId, servizioId, inizio, fine: slot.fine })
          .returning({ id: s.appuntamenti.id });
        const [prenotazione] = await tx
          .insert(s.prenotazioni)
          .values({
            attivitaId,
            appuntamentoId: appuntamento.id,
            clienteId: cliente.id,
            note,
          })
          .returning({ id: s.prenotazioni.id });

        // l'occupazione comprende la pausa dopo il servizio
        const fineImpegno = new Date(slot.fine.getTime() + servizio.bufferMinuti * 60_000);
        const durante = `[${inizio.toISOString()},${fineImpegno.toISOString()})`;
        await tx.insert(s.occupazioni).values(
          servizio.requisiti.flatMap((r) =>
            slot.libere[r.tipoId].slice(0, r.quantita).map((risorsaId) => ({
              attivitaId,
              appuntamentoId: appuntamento.id,
              prenotazioneId: r.per === "partecipante" ? prenotazione.id : null,
              risorsaId,
              durante,
            })),
          ),
        );
        return { ok: true, inizio };
      });
    } catch (errore) {
      if (!conflitto(errore)) throw errore;
    }
  }
  return OCCUPATO;
}
