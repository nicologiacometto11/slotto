// Schema di Slotto. Istanti in UTC (timestamptz); gli orari settimanali sono
// ore locali (Europe/Rome). Ogni tabella di un'attività ha `attivita_id` e le
// foreign key composte (attivita_id, id) impediscono di mescolare i tenant.
// L'EXCLUDE contro le sovrapposizioni è in una migrazione SQL scritta a mano.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const tstzrange = customType<{ data: string }>({
  dataType: () => "tstzrange",
});

const id = () => uuid("id").primaryKey().defaultRandom();
const istante = (nome: string) => timestamp(nome, { withTimezone: true });
const attivitaId = () =>
  uuid("attivita_id")
    .notNull()
    .references(() => attivita.id, { onDelete: "cascade" });

export const ruoloMembro = pgEnum("ruolo_membro", ["titolare", "staff"]);
export const perRequisito = pgEnum("per_requisito", ["sessione", "partecipante"]);
export const statoPrenotazione = pgEnum("stato_prenotazione", [
  "confermata",
  "annullata",
  "no_show",
  // richiesta che l'attività deve ancora accettare: l'orario è già bloccato
  "in_attesa",
]);
export const tipoNotifica = pgEnum("tipo_notifica", [
  "conferma",
  "promemoria",
  "disdetta",
  "spostamento",
  "richiesta",
  "rifiuto",
]);
export const destinatarioNotifica = pgEnum("destinatario_notifica", [
  "cliente",
  "attivita",
]);

// --- Protezioni ---

// Quante volte è stata fatta un'azione in una finestra di tempo. La chiave non
// contiene indirizzi o email in chiaro.
export const limiti = pgTable(
  "limiti",
  {
    chiave: text("chiave").notNull(),
    finestra: istante("finestra").notNull(),
    conteggio: integer("conteggio").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.chiave, t.finestra] })],
).enableRLS();

// --- Piattaforma ---

export const attivita = pgTable("attivita", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nome: text("nome").notNull(),
  logoUrl: text("logo_url"),
  indirizzo: text("indirizzo"),
  telefono: text("telefono"),
  provaFinoAl: istante("prova_fino_al")
    .notNull()
    .default(sql`now() + interval '14 days'`),
  // accordo sul trattamento dei dati accettato alla creazione
  accordoVersione: text("accordo_versione"),
  accordoAccettatoIl: istante("accordo_accettato_il"),
  // fino a quante ore prima il cliente può disdire o spostare
  preavvisoOre: integer("preavviso_ore").notNull().default(24),
  // le prenotazioni online vanno accettate a mano
  confermaManuale: boolean("conferma_manuale").notNull().default(false),
  // vuoto = mai attivato un abbonamento a pagamento
  abbonamentoFinoAl: istante("abbonamento_fino_al"),
  creatoIl: istante("creato_il").notNull().defaultNow(),
}).enableRLS();

// utente_id = id dell'utente in Supabase Auth
export const profili = pgTable("profili", {
  utenteId: uuid("utente_id").primaryKey(),
  superAdmin: boolean("super_admin").notNull().default(false),
}).enableRLS();

export const membri = pgTable(
  "membri",
  {
    attivitaId: attivitaId(),
    utenteId: uuid("utente_id").notNull(),
    ruolo: ruoloMembro("ruolo").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.attivitaId, t.utenteId] }),
    index().on(t.utenteId),
  ],
).enableRLS();

// Inviti ai collaboratori. Del segreto nel link si salva solo l'impronta.
export const inviti = pgTable(
  "inviti",
  {
    id: id(),
    attivitaId: attivitaId(),
    email: text("email").notNull(),
    improntaToken: text("impronta_token").notNull().unique(),
    scadeIl: istante("scade_il").notNull(),
    accettatoIl: istante("accettato_il"),
  },
  (t) => [unique().on(t.attivitaId, t.email)],
).enableRLS();

// --- Risorse ---

export const tipiRisorsa = pgTable(
  "tipi_risorsa",
  {
    id: id(),
    attivitaId: attivitaId(),
    nomeSingolare: text("nome_singolare").notNull(),
    nomePlurale: text("nome_plurale").notNull(),
  },
  (t) => [unique().on(t.attivitaId, t.id)],
).enableRLS();

export const risorse = pgTable(
  "risorse",
  {
    id: id(),
    attivitaId: attivitaId(),
    tipoId: uuid("tipo_id").notNull(),
    nome: text("nome").notNull(),
    attiva: boolean("attiva").notNull().default(true),
  },
  (t) => [
    unique().on(t.attivitaId, t.id),
    foreignKey({
      columns: [t.attivitaId, t.tipoId],
      foreignColumns: [tipiRisorsa.attivitaId, tipiRisorsa.id],
    }),
  ],
).enableRLS();

// --- Servizi ---

export const servizi = pgTable(
  "servizi",
  {
    id: id(),
    attivitaId: attivitaId(),
    nome: text("nome").notNull(),
    durataMinuti: integer("durata_minuti").notNull(),
    bufferMinuti: integer("buffer_minuti").notNull().default(0),
    prezzoCentesimi: integer("prezzo_centesimi"),
    capienzaMax: integer("capienza_max").notNull().default(1),
    anticipoMinimoMinuti: integer("anticipo_minimo_minuti").notNull().default(0),
    attivo: boolean("attivo").notNull().default(true),
    // ogni quanto può iniziare; null = secondo la durata
    passoMinuti: integer("passo_minuti"),
  },
  (t) => [
    unique().on(t.attivitaId, t.id),
    check("servizi_passo", sql`${t.passoMinuti} in (15, 30, 60)`),
    check("servizi_durata", sql`${t.durataMinuti} > 0`),
    check("servizi_buffer", sql`${t.bufferMinuti} >= 0`),
    check("servizi_prezzo", sql`${t.prezzoCentesimi} >= 0`),
    check("servizi_capienza", sql`${t.capienzaMax} >= 1`),
    check("servizi_anticipo", sql`${t.anticipoMinimoMinuti} >= 0`),
  ],
).enableRLS();

export const serviziRequisiti = pgTable(
  "servizi_requisiti",
  {
    attivitaId: attivitaId(),
    servizioId: uuid("servizio_id").notNull(),
    tipoId: uuid("tipo_id").notNull(),
    quantita: integer("quantita").notNull().default(1),
    per: perRequisito("per").notNull().default("sessione"),
  },
  (t) => [
    primaryKey({ columns: [t.servizioId, t.tipoId] }),
    foreignKey({
      columns: [t.attivitaId, t.servizioId],
      foreignColumns: [servizi.attivitaId, servizi.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.attivitaId, t.tipoId],
      foreignColumns: [tipiRisorsa.attivitaId, tipiRisorsa.id],
    }),
    check("servizi_requisiti_quantita", sql`${t.quantita} >= 1`),
  ],
).enableRLS();

// Facoltativa: se per un servizio non ci sono righe di un tipo, vanno bene
// tutte le risorse di quel tipo.
export const serviziRisorseAmmesse = pgTable(
  "servizi_risorse_ammesse",
  {
    attivitaId: attivitaId(),
    servizioId: uuid("servizio_id").notNull(),
    risorsaId: uuid("risorsa_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.servizioId, t.risorsaId] }),
    foreignKey({
      columns: [t.attivitaId, t.servizioId],
      foreignColumns: [servizi.attivitaId, servizi.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.attivitaId, t.risorsaId],
      foreignColumns: [risorse.attivitaId, risorse.id],
    }).onDelete("cascade"),
  ],
).enableRLS();

// --- Disponibilità (risorsa_id vuoto = vale per tutta l'attività) ---

export const orari = pgTable(
  "orari",
  {
    id: id(),
    attivitaId: attivitaId(),
    risorsaId: uuid("risorsa_id"),
    giornoSettimana: smallint("giorno_settimana").notNull(), // 1 = lunedì
    dalle: time("dalle").notNull(),
    alle: time("alle").notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.attivitaId, t.risorsaId],
      foreignColumns: [risorse.attivitaId, risorse.id],
    }).onDelete("cascade"),
    index().on(t.attivitaId, t.risorsaId),
    check("orari_giorno", sql`${t.giornoSettimana} between 1 and 7`),
    check("orari_intervallo", sql`${t.alle} > ${t.dalle}`),
  ],
).enableRLS();

export const chiusure = pgTable(
  "chiusure",
  {
    id: id(),
    attivitaId: attivitaId(),
    risorsaId: uuid("risorsa_id"),
    inizio: istante("inizio").notNull(),
    fine: istante("fine").notNull(),
    motivo: text("motivo"),
  },
  (t) => [
    foreignKey({
      columns: [t.attivitaId, t.risorsaId],
      foreignColumns: [risorse.attivitaId, risorse.id],
    }).onDelete("cascade"),
    index().on(t.attivitaId, t.inizio),
    check("chiusure_intervallo", sql`${t.fine} > ${t.inizio}`),
  ],
).enableRLS();

// --- Prenotazioni ---

export const clienti = pgTable(
  "clienti",
  {
    id: id(),
    attivitaId: attivitaId(),
    nome: text("nome").notNull(),
    telefono: text("telefono"),
    email: text("email"),
    // appunti di chi gestisce: il cliente non li vede
    notaPrivata: text("nota_privata"),
    creatoIl: istante("creato_il").notNull().defaultNow(),
  },
  (t) => [unique().on(t.attivitaId, t.id)],
).enableRLS();

export const appuntamenti = pgTable(
  "appuntamenti",
  {
    id: id(),
    attivitaId: attivitaId(),
    servizioId: uuid("servizio_id").notNull(),
    inizio: istante("inizio").notNull(),
    fine: istante("fine").notNull(),
    // solo per le date di gruppo annullate (restano per avvisare gli iscritti)
    annullatoIl: istante("annullato_il"),
    creatoIl: istante("creato_il").notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.attivitaId, t.id),
    foreignKey({
      columns: [t.attivitaId, t.servizioId],
      foreignColumns: [servizi.attivitaId, servizi.id],
    }),
    index().on(t.attivitaId, t.inizio),
    check("appuntamenti_intervallo", sql`${t.fine} > ${t.inizio}`),
  ],
).enableRLS();

export const prenotazioni = pgTable(
  "prenotazioni",
  {
    id: id(),
    attivitaId: attivitaId(),
    appuntamentoId: uuid("appuntamento_id").notNull(),
    clienteId: uuid("cliente_id").notNull(),
    nPartecipanti: integer("n_partecipanti").notNull().default(1),
    stato: statoPrenotazione("stato").notNull().default("confermata"),
    note: text("note"),
    tokenDisdetta: uuid("token_disdetta").notNull().unique().defaultRandom(),
    creataIl: istante("creata_il").notNull().defaultNow(),
    disdettaClienteIl: istante("disdetta_cliente_il"),
    spostataClienteIl: istante("spostata_cliente_il"),
    // richiesta non accettata, o rimasta senza risposta fino all'orario
    rifiutataIl: istante("rifiutata_il"),
    scadutaIl: istante("scaduta_il"),
  },
  (t) => [
    unique().on(t.attivitaId, t.id),
    foreignKey({
      columns: [t.attivitaId, t.appuntamentoId],
      foreignColumns: [appuntamenti.attivitaId, appuntamenti.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.attivitaId, t.clienteId],
      foreignColumns: [clienti.attivitaId, clienti.id],
    }),
    index().on(t.attivitaId, t.appuntamentoId),
    check("prenotazioni_partecipanti", sql`${t.nPartecipanti} >= 1`),
  ],
).enableRLS();

// prenotazione_id vuoto = risorsa legata a tutta la sessione (es. istruttore)
export const occupazioni = pgTable(
  "occupazioni",
  {
    id: id(),
    attivitaId: attivitaId(),
    appuntamentoId: uuid("appuntamento_id").notNull(),
    prenotazioneId: uuid("prenotazione_id"),
    risorsaId: uuid("risorsa_id").notNull(),
    durante: tstzrange("durante").notNull(),
    attiva: boolean("attiva").notNull().default(true),
  },
  (t) => [
    foreignKey({
      columns: [t.attivitaId, t.appuntamentoId],
      foreignColumns: [appuntamenti.attivitaId, appuntamenti.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.attivitaId, t.prenotazioneId],
      foreignColumns: [prenotazioni.attivitaId, prenotazioni.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.attivitaId, t.risorsaId],
      foreignColumns: [risorse.attivitaId, risorse.id],
    }),
    index().on(t.attivitaId, t.appuntamentoId),
    check("occupazioni_non_vuota", sql`not isempty(${t.durante})`),
  ],
).enableRLS();

// --- Notifiche ---

// Telefoni di chi gestisce che hanno acceso le notifiche. Se la persona non è
// più membro dell'attività, spariscono con lei.
export const dispositivi = pgTable(
  "dispositivi",
  {
    id: id(),
    attivitaId: attivitaId(),
    utenteId: uuid("utente_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    creatoIl: istante("creato_il").notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.attivitaId, t.endpoint),
    foreignKey({
      columns: [t.attivitaId, t.utenteId],
      foreignColumns: [membri.attivitaId, membri.utenteId],
    }).onDelete("cascade"),
    index().on(t.utenteId),
  ],
).enableRLS();

export const notifiche = pgTable(
  "notifiche",
  {
    id: id(),
    attivitaId: attivitaId(),
    prenotazioneId: uuid("prenotazione_id").notNull(),
    tipo: tipoNotifica("tipo").notNull(),
    destinatario: destinatarioNotifica("destinatario").notNull().default("cliente"),
    tentativi: integer("tentativi").notNull().default(0),
    programmataPer: istante("programmata_per").notNull(),
    inviataIl: istante("inviata_il"),
  },
  (t) => [
    foreignKey({
      columns: [t.attivitaId, t.prenotazioneId],
      foreignColumns: [prenotazioni.attivitaId, prenotazioni.id],
    }).onDelete("cascade"),
    index().on(t.programmataPer).where(sql`${t.inviataIl} is null`),
  ],
).enableRLS();
