# Slotto — istruzioni per Claude Code

Slotto è una piattaforma web multi-tenant di prenotazioni online per piccole attività
(maneggi, parrucchieri, personal trainer, istruttori, circoli sportivi).
Il piano completo, con decisioni e priorità, è in `docs/PIANO.md`: leggilo prima di iniziare un lavoro nuovo.

## Regole
- Rispondi in italiano, in modo conciso e diretto.
- Prima di scrivere codice per una funzione nuova, proponi un piano breve e aspetta conferma.
- Lavora a piccoli passi: una funzione alla volta, con commit chiari in italiano.
- Se una decisione cambia (stack, schema, priorità), aggiorna `docs/PIANO.md` nella sezione "Decisioni prese".
- Non inventare requisiti: se qualcosa non è nel piano, chiedi.

## Principi tecnici
- Multi-tenant: ogni tabella di dati di un'attività ha `attivita_id`; ogni query filtra per attività. Mai dati mescolati tra attività.
- Il calcolo degli slot liberi è il cuore del sistema: deve avere test automatici.
- Le prenotazioni si creano in una transazione che verifica di nuovo la disponibilità (niente doppie prenotazioni).
- Date e orari: salva in UTC, mostra nel fuso Europe/Rome.
- Segreti solo in `.env` (mai committato); tieni aggiornato `.env.example`.

## Stack
Deciso (vedi `docs/PIANO.md` → "Decisioni prese"): Next.js + TypeScript, PostgreSQL su Supabase, Drizzle, Supabase Auth, Resend, Vercel (Cron), Vitest. Si procede a passi: avanzamento in `docs/PIANO.md`.

## Comandi
```
npm run dev        # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm test           # Vitest, senza database
npm run test:db    # vincoli sul database vero (transazioni annullate)
npm run db:generate  # nuova migrazione da src/db/schema.ts
npm run db:migrate   # applica le migrazioni a DATABASE_URL
npm run email:invia  # spedisce le email in coda e i promemoria scaduti
npm run db:cron      # programma su Supabase il richiamo di /api/email (usa .env.vercel)
npm run db:esporta -- slug  # salva in esportazioni/ i dati di un'attività
npm run db:chiudi -- slug   # cancella per sempre un'attività (chiede conferma)
npm run db:seed      # attività demo (non sovrascrive quelle esistenti)
npm run db:admin -- email  # rende super admin un utente creato in Supabase
npm run db:membro -- email slug  # accesso all'agenda di un'attività
```

## Messa online e dati veri
- Online su https://slotto.eu (Vercel, Francoforte): ogni push su `main` va in produzione.
- Le migrazioni non partono da sole: `npm run db:migrate` prima del push.
- I comandi `db:*`, `email:invia` e `test:db` usano il database di `.env`: se è quello di produzione, toccano dati veri.
- Il repository è pubblico: niente dati di clienti né segreti nei file committati.

Nota: Next.js è una versione recente con differenze rispetto al passato; prima di scrivere codice Next consulta `node_modules/next/dist/docs/` (vedi `AGENTS.md`).
