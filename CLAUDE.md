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
Deciso (vedi `docs/PIANO.md` → "Decisioni prese"): Next.js + TypeScript, PostgreSQL su Supabase, Drizzle, Supabase Auth, Resend, Vercel (Cron), Vitest. Il progetto non è ancora inizializzato: prima proponi il piano di inizializzazione e aspetta conferma.

## Comandi
(da compilare quando il progetto è inizializzato: dev, test, migrazioni, lint)
