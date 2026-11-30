import { statoAbbonamento } from "../lib/abbonamento";
import { controllaCliente, type DatiCliente, type Errori } from "../lib/prenotazione";
import type { Slot } from "../lib/slot";
import { oggiRoma } from "../lib/tempo";
import { schedaCliente } from "./clienti";
import { leggiConfigurazione } from "./configurazione";
import { conRitentativi } from "./conflitti";
import { troppeFuture } from "./limiti";
import { accoda } from "./notifiche";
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
  // `token` è il segreto del link con cui il cliente disdice o sposta
  | { ok: true; inizio: Date; token: string; inAttesa?: boolean }
  | { ok: false; motivo: "occupato" }
  // troppe prenotazioni future con lo stesso telefono
  | { ok: false; motivo: "limite" }
  | { ok: false; motivo: "dati"; errori: Errori };

const OCCUPATO = { ok: false, motivo: "occupato" } as const;

/** Impegna le risorse di uno slot: prima quelle preferite, se libere. */
export async function occupaSlot(
  db: Db,
  d: {
    attivitaId: string;
    appuntamentoId: string;
    prenotazioneId: string;
    servizio: {
      bufferMinuti: number;
      requisiti: { tipoId: string; quantita: number; per: "sessione" | "partecipante" }[];
    };
    slot: Slot;
    preferite: string[];
  },
) {
  const { inizio, fine, libere } = d.slot;
  const preferita = (id: string) => Number(d.preferite.includes(id));
  // l'occupazione comprende la pausa dopo il servizio
  const fineImpegno = new Date(fine.getTime() + d.servizio.bufferMinuti * 60_000);
  const durante = `[${inizio.toISOString()},${fineImpegno.toISOString()})`;
  await db.insert(s.occupazioni).values(
    d.servizio.requisiti.flatMap((r) =>
      [...libere[r.tipoId]]
        .sort((a, b) => preferita(b) - preferita(a))
        .slice(0, r.quantita)
        .map((risorsaId) => ({
          attivitaId: d.attivitaId,
          appuntamentoId: d.appuntamentoId,
          prenotazioneId: r.per === "partecipante" ? d.prenotazioneId : null,
          risorsaId,
          durante,
        })),
    ),
  );
}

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

        if (!manuale && (await troppeFuture(tx, attivitaId, controllo.cliente.telefono, adesso)))
          return { ok: false, motivo: "limite" };

        const clienteId = await schedaCliente(tx, attivitaId, controllo.cliente);

        const [appuntamento] = await tx
          .insert(s.appuntamenti)
          .values({ attivitaId, servizioId, inizio, fine: slot.fine })
          .returning({ id: s.appuntamenti.id });
        // quelle inserite da chi gestisce sono già accettate
        const inAttesa = !manuale && c.attivita.confermaManuale;
        const [prenotazione] = await tx
          .insert(s.prenotazioni)
          .values({
            stato: inAttesa ? "in_attesa" : "confermata",
            attivitaId,
            appuntamentoId: appuntamento.id,
            clienteId,
            note,
          })
          .returning({ id: s.prenotazioni.id, token: s.prenotazioni.tokenDisdetta });

        await occupaSlot(tx, {
          attivitaId,
          appuntamentoId: appuntamento.id,
          prenotazioneId: prenotazione.id,
          servizio,
          slot,
          preferite,
        });
        await accoda(tx, {
          attivitaId,
          prenotazioneId: prenotazione.id,
          tipo: inAttesa ? "richiesta" : "conferma",
          // ciò che il titolare inserisce da sé non serve segnalarglielo
          avvisaAttivita: !manuale,
          // il promemoria si programma solo per ciò che è confermato
          inizio: inAttesa ? undefined : inizio,
          adesso,
        });
        return { ok: true, inizio, token: prenotazione.token, inAttesa };
      }),
  );
}
