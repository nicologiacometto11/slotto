// Servizi di un'attività: dati, risorse richieste e risorse ammesse.
import { and, eq, inArray } from "drizzle-orm";
import { errore, idValido, NON_TROVATO, OK, type Risultato } from "./esito";
import * as s from "./schema";
import type { Db } from "./tipi";

export type Requisito = { tipoId: string; quantita: number; per: "sessione" | "partecipante" };

/** Valori come arrivano dal modulo. */
export type DatiServizio = {
  nome: string;
  durata: string; // minuti
  pausa: string; // minuti
  prezzo: string; // euro, vuoto = non indicato
  posti: string;
  anticipoOre: string;
  passo?: string; // minuti, vuoto = secondo la durata
  requisiti: Requisito[];
  ammesse: string[]; // nessuna di un tipo = vanno bene tutte
};

const PASSI = [15, 30, 60];

function intero(testo: string, min: number, max: number) {
  const n = /^\d+$/.test(testo.trim()) ? Number(testo) : NaN;
  return n >= min && n <= max ? n : null;
}

function decimale(testo: string, max: number) {
  const t = testo.trim().replace(",", ".");
  const n = /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
  return n <= max ? n : null;
}

function controlla(d: DatiServizio) {
  const nome = d.nome.trim().replace(/\s+/g, " ");
  if (!nome || nome.length > 80) return errore("Scrivi un nome (massimo 80 caratteri).");
  const durataMinuti = intero(d.durata, 5, 1440);
  if (durataMinuti === null) return errore("La durata va da 5 a 1440 minuti.");
  const bufferMinuti = intero(d.pausa || "0", 0, 1440);
  if (bufferMinuti === null) return errore("La pausa va indicata in minuti (0 se non serve).");
  const euro = d.prezzo.trim() ? decimale(d.prezzo, 100_000) : undefined;
  if (euro === null) return errore("Scrivi il prezzo in euro, per esempio 25 o 17,50.");
  const capienzaMax = intero(d.posti, 1, 100);
  if (capienzaMax === null) return errore("I posti vanno da 1 a 100.");
  const ore = decimale(d.anticipoOre || "0", 720);
  if (ore === null) return errore("L'anticipo va indicato in ore (0 se non serve).");
  const passoMinuti = d.passo ? Number(d.passo) : null;
  if (passoMinuti !== null && !PASSI.includes(passoMinuti))
    return errore("Scegli ogni quanto può iniziare dall'elenco.");
  if (!d.requisiti.length)
    return errore("Indica almeno chi o cosa serve, altrimenti non ci sono orari.");
  if (
    d.requisiti.some(
      (r) =>
        !Number.isInteger(r.quantita) ||
        r.quantita < 1 ||
        r.quantita > 20 ||
        (r.per !== "sessione" && r.per !== "partecipante"),
    )
  )
    return errore("La quantità di ogni risorsa va da 1 a 20.");

  return {
    ok: true as const,
    valori: {
      nome,
      durataMinuti,
      bufferMinuti,
      prezzoCentesimi: euro === undefined ? null : Math.round(euro * 100),
      capienzaMax,
      anticipoMinimoMinuti: Math.round(ore * 60),
      passoMinuti,
    },
  };
}

/** `id` null = nuovo servizio. */
export async function salvaServizio(
  db: Db,
  attivitaId: string,
  id: string | null,
  dati: DatiServizio,
): Promise<Risultato> {
  const controllo = controlla(dati);
  if (!("valori" in controllo)) return controllo;
  const { valori } = controllo;
  const tipiChiesti = dati.requisiti.map((r) => r.tipoId);
  if ((id !== null && !idValido(id)) || ![...tipiChiesti, ...dati.ammesse].every(idValido))
    return NON_TROVATO;

  return db.transaction(async (tx): Promise<Risultato> => {
    const tipi = await tx
      .select({ id: s.tipiRisorsa.id })
      .from(s.tipiRisorsa)
      .where(
        and(eq(s.tipiRisorsa.attivitaId, attivitaId), inArray(s.tipiRisorsa.id, tipiChiesti)),
      );
    if (tipi.length !== new Set(tipiChiesti).size || tipi.length !== tipiChiesti.length)
      return NON_TROVATO;
    const scelte = dati.ammesse.length
      ? await tx
          .select({ id: s.risorse.id, tipoId: s.risorse.tipoId })
          .from(s.risorse)
          .where(
            and(eq(s.risorse.attivitaId, attivitaId), inArray(s.risorse.id, dati.ammesse)),
          )
      : [];
    if (scelte.length !== new Set(dati.ammesse).size) return NON_TROVATO;

    let servizioId = id;
    if (servizioId === null) {
      const [nuovo] = await tx
        .insert(s.servizi)
        .values({ attivitaId, ...valori })
        .returning({ id: s.servizi.id });
      servizioId = nuovo.id;
    } else {
      const questo = and(eq(s.servizi.attivitaId, attivitaId), eq(s.servizi.id, servizioId));
      const [attuale] = await tx.select().from(s.servizi).where(questo).for("update");
      if (!attuale) return NON_TROVATO;
      // l'annullamento libera le risorse in modo diverso tra individuale e gruppo
      if (attuale.capienzaMax > 1 !== valori.capienzaMax > 1) {
        const [usato] = await tx
          .select({ id: s.appuntamenti.id })
          .from(s.appuntamenti)
          .where(
            and(
              eq(s.appuntamenti.attivitaId, attivitaId),
              eq(s.appuntamenti.servizioId, servizioId),
            ),
          )
          .limit(1);
        if (usato)
          return errore(
            "Ha già prenotazioni: non può passare da individuale a gruppo (o viceversa). Crea un nuovo servizio e disattiva questo.",
          );
      }
      await tx.update(s.servizi).set(valori).where(questo);
      for (const tabella of [s.serviziRequisiti, s.serviziRisorseAmmesse])
        await tx
          .delete(tabella)
          .where(and(eq(tabella.attivitaId, attivitaId), eq(tabella.servizioId, servizioId)));
    }

    await tx
      .insert(s.serviziRequisiti)
      .values(dati.requisiti.map((r) => ({ attivitaId, servizioId, ...r })));
    const ammesse = scelte.filter((r) => tipiChiesti.includes(r.tipoId));
    if (ammesse.length)
      await tx
        .insert(s.serviziRisorseAmmesse)
        .values(ammesse.map((r) => ({ attivitaId, servizioId, risorsaId: r.id })));
    return OK;
  });
}

/** I servizi non si cancellano (restano nello storico): si disattivano. */
export async function attivaServizio(
  db: Db,
  attivitaId: string,
  id: string,
  attivo: boolean,
): Promise<Risultato> {
  if (!idValido(id)) return NON_TROVATO;
  const righe = await db
    .update(s.servizi)
    .set({ attivo })
    .where(and(eq(s.servizi.attivitaId, attivitaId), eq(s.servizi.id, id)))
    .returning({ id: s.servizi.id });
  return righe.length ? OK : NON_TROVATO;
}

/** Risorse ammesse per servizio. */
export async function leggiAmmesse(db: Db, attivitaId: string) {
  const righe = await db
    .select()
    .from(s.serviziRisorseAmmesse)
    .where(eq(s.serviziRisorseAmmesse.attivitaId, attivitaId));
  const mappa = new Map<string, string[]>();
  for (const r of righe)
    mappa.set(r.servizioId, [...(mappa.get(r.servizioId) ?? []), r.risorsaId]);
  return mappa;
}
