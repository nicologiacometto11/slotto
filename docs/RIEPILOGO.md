# Slotto — riepilogo per Claude Code (VS Code)

Leggi prima `CLAUDE.md` e `docs/PIANO.md` (decisioni e avanzamento). Rispondi in italiano, conciso. Commit in italiano e push consentiti.

**Cos'è**: piattaforma web multi-tenant di prenotazioni per piccole attività. Pilota: maneggio La Dea Ranch. Generica, nessuna logica di settore nel codice.

**Stack**: Next.js 16 (App Router) + TypeScript + Tailwind, PostgreSQL su Supabase (piano gratuito in sviluppo, Pro prima della produzione), Drizzle, Supabase Auth, Resend, Vercel Cron, Vitest. Next.js è recente: leggi `node_modules/next/dist/docs/` prima di scrivere codice Next.

**Schema**: `attivita`, `profili`, `membri`; `tipi_risorsa`, `risorse`; `servizi`, `servizi_requisiti` (per sessione/partecipante), `servizi_risorse_ammesse`; `orari`, `chiusure`; `clienti`, `appuntamenti`, `prenotazioni`, `occupazioni` (con `EXCLUDE USING gist (risorsa_id WITH =, durante WITH &&) WHERE attiva`); `notifiche`. Orari in UTC, mostrati in Europe/Rome. Ogni query filtra per `attivita_id`; FK composte `(attivita_id, id)`.

**Maneggio**: lezione = Istruttore (1, per sessione) + Cavallo (1, per partecipante). Gruppi a calendario fisso creato dal titolare; singole generate dagli slot liberi. Il cavallo lo assegna il maneggio; preferenze nel campo note. Fuori MVP: livelli cavaliere, ore max per cavallo, nomi dei partecipanti.

**Prenotazione**: transazione con `SELECT … FOR UPDATE` sull'appuntamento, ricontrollo, insert; errore 23P01 = slot occupato. Il calcolo slot è una funzione pura, test prima del codice.

**Comandi**: `npm run dev` (localhost:3000), `build`, `lint`, `typecheck`, `npm test`, `test:db`, `db:generate`, `db:migrate`, `db:seed`, `db:admin`, `db:membro`, `email:invia`.

**Metodo**: passi piccoli con risvolto visibile; prima di ogni passo piano breve e conferma di Nicolò. Segreti solo in `.env` (mai committato), tieni aggiornato `.env.example`.

**Avanzamento**: prima versione completa e online su https://slotto.eu. Restano: prova completa dal vero, `www`, sicurezza degli account, piani a pagamento prima dei clienti veri.
