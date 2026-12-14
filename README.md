# Slotto

Prenotazioni online per chi lavora su appuntamento: parrucchieri, maneggi, personal trainer,
istruttori, circoli sportivi. Un'unica applicazione multi-tenant: ogni attività ha la sua
agenda, i suoi dati e la sua pagina pubblica.

Online: <https://slotto.eu> · Demo senza registrazione: <https://slotto.eu/demo>

## Cosa fa

**Per chi prenota** (senza registrarsi)

- Sceglie servizio, giorno e orario libero
- Riceve conferma e promemoria per email, se la lascia
- Sposta o disdice dal proprio link, entro il preavviso deciso dall'attività
- Aggiunge l'appuntamento al calendario (iPhone, Google, Outlook)

**Per l'attività**

- Agenda giornaliera e settimanale, prenotazioni telefoniche, spostamenti, assenze
- Servizi singoli e di gruppo, con le persone e le cose che servono a ciascuno
- Orari, ferie e chiusure
- Conferma automatica o manuale
- Clienti con storico e note private
- Collaboratori con accesso limitato
- App installabile con notifiche sul telefono
- Pulsante o riquadro per il proprio sito e QR code

**Per chi gestisce Slotto**

- Registrazione autonoma delle attività, prova di 14 giorni, abbonamento attivato a mano

Il calcolo degli orari liberi è in [`src/lib/slot.ts`](src/lib/slot.ts). Le prenotazioni si
creano in una transazione che ricontrolla la disponibilità, e il database vieta le
sovrapposizioni.

## Strumenti

Next.js 16 (App Router) e React 19, TypeScript, Tailwind 4 · PostgreSQL su Supabase con
Drizzle · Supabase Auth e Storage · Resend (email) · Web Push · Vercel · Vitest.

## Avvio in locale

Serve Node 24 e un progetto Supabase.

```bash
npm install
cp .env.example .env   # poi compila i valori: ogni riga è spiegata nel file
npm run db:migrate
npm run dev            # http://localhost:3000
```

In Supabase: disattiva la registrazione pubblica (gli account li crea il server) e la Data API
(al database si accede solo dal server). Lo spazio per i loghi viene creato al primo caricamento.

> **Attenzione:** i comandi `db:*`, `email:invia` e i test `test:db` usano il database indicato
> in `.env`. Se è quello di produzione, lavorano sui dati veri.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm run dev` / `build` / `start` | sviluppo, compilazione, avvio |
| `npm run lint` / `typecheck` | controlli sul codice |
| `npm test` | test senza database |
| `npm run test:db` | test sul database vero, in transazioni annullate |
| `npm run db:generate` | nuova migrazione da `src/db/schema.ts` |
| `npm run db:migrate` | applica le migrazioni |
| `npm run db:seed` | aggiunge le attività demo mancanti |
| `npm run db:admin -- email` | rende super admin un utente esistente |
| `npm run db:membro -- email slug [titolare\|staff]` | dà accesso all'agenda di un'attività |
| `npm run db:esporta -- slug` | salva in `esportazioni/` i dati di un'attività |
| `npm run db:chiudi -- slug` | cancella per sempre un'attività (chiede conferma) |
| `npm run db:cron` | programma su Supabase il richiamo di `/api/email` |
| `npm run email:invia` | spedisce le email in coda e i promemoria scaduti |

## Messa online

Il sito è su Vercel (Francoforte): ogni push su `main` va online.

- Le variabili di `.env.example` vanno impostate su Vercel. `DATABASE_URL` usa il
  *Transaction pooler* (porta 6543) e `SITO_URL` è l'indirizzo pubblico.
- `npm run db:cron` si esegue una volta, e di nuovo se cambiano dominio o `CRON_SECRET`.
  Legge `SITO_URL` e `CRON_SECRET` da `.env.vercel`; per `DATABASE_URL` usa prima quello di `.env`.
- Le migrazioni non partono da sole: si applicano con `npm run db:migrate` prima del push.
- Se cambiano le chiavi VAPID, ognuno deve riattivare le notifiche.

## Cartelle

| Percorso | Contenuto |
|---|---|
| `src/app` | pagine e azioni |
| `src/lib` | regole senza database (orari, testi, permessi) |
| `src/db` | schema, operazioni sul database e comandi |
| `drizzle` | migrazioni |
| `public` | logo, file dell'app installabile, script del riquadro |
| `docs/PIANO.md` | piano, decisioni prese e avanzamento |
