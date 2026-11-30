# Progetto: Slotto — piattaforma di prenotazioni per piccole attività

## Idea
Una web app multi-tenant per far prenotare online i clienti di piccole attività
(parrucchieri, centri estetici, personal trainer, istruttori, maneggi, circoli sportivi).
Un'unica applicazione: ogni attività ha il suo spazio, i suoi dati e la sua pagina pubblica
(es. slotto.it/nome-attivita).

## Utenti
1. Super admin (io): crea e gestisce le attività e gli abbonamenti
2. Attività (titolare + staff): configura servizi, orari e staff; vede e gestisce l'agenda
3. Cliente finale: prenota dalla pagina pubblica, senza registrazione

## Modello dati principale
- Attività: nome, logo, indirizzo, orari di apertura, giorni di chiusura
- Risorse: chi o cosa si prenota, con un tipo libero definito dall'attività (istruttore, cavallo, campo, poltrona...)
- Servizi: nome, durata, prezzo, capienza (singolo o gruppo), risorse richieste (una o più insieme, es. istruttore + cavallo)
- Etichette personalizzabili per attività (es. "Istruttori", "Cavalli" invece di "Staff")
- Disponibilità: orari per risorsa, pause, ferie
- Prenotazioni: cliente, servizio, risorse, data/ora, stato (confermata/annullata/no-show)
- Clienti: nome, telefono, email, storico

## Punto critico
Il calcolo degli slot liberi: tenere conto di orari, pause, ferie, durata del servizio
e prenotazioni esistenti, ed evitare doppie prenotazioni concorrenti (lock/transazioni).

## Flussi
- Prenotazione: servizio → (staff) → giorno/ora libera → nome e telefono → conferma
- Promemoria automatico 24h prima, con link per disdire/spostare
- Disdetta: lo slot torna libero (poi: avviso alla lista d'attesa)
- Lato attività: agenda giornaliera/settimanale, inserimento manuale (prenotazioni telefoniche), blocco orari

## Notifiche
- MVP: email
- Poi: Telegram (gratis), WhatsApp (API ufficiale Meta, a pagamento per messaggio)

## Distribuzione ai clienti
- SaaS unico: non si installa presso il cliente; ogni cliente = un'attività (tenant) dentro Slotto
- Onboarding: creo l'attività dal pannello super admin, configuro servizi/staff/orari (supporto diretto), consegno il login al titolare
- Integrazione: link/pulsante "Prenota" sul loro sito, widget incorporabile (script/iframe), QR code, bio Instagram, WhatsApp Business, link di prenotazione su Google Business
- Dopo l'MVP: dominio personalizzato (es. prenota.nomeattivita.it)
- Aggiornamenti e bugfix arrivano a tutti i clienti insieme
- Per i siti che realizzo io: sito + widget Slotto come pacchetto unico

## MVP
1. Registrazione attività + configurazione di servizi, staff e orari
2. Pagina pubblica di prenotazione
3. Calcolo slot + prenotazione
4. Agenda per l'attività
5. Email di conferma e promemoria

## Dopo l'MVP
Pagamenti/caparre (Stripe), WhatsApp, lista d'attesa, statistiche, recensioni,
abbonamento mensile per le attività, app/PWA per lo staff, widget incorporabile, dominio personalizzato.

## Stack proposto (da confermare)
- Next.js (frontend + backend), PostgreSQL, ORM Prisma o Drizzle
- Auth per le attività: Auth.js o Clerk
- Email: Resend; promemoria con cron/coda
- Deploy: Vercel + DB gestito (Neon/Supabase), oppure self-hosted con Docker

## Posizionamento
Concorrenti: Fresha, Treatwell, Calendly (alcuni gratuiti).
Differenziarsi con: prodotto configurabile per ogni tipo di attività, italiano, WhatsApp,
semplicità, supporto diretto (lo configuro io per i clienti) e pacchetto sito + prenotazioni.
Partire da un cliente reale tra quelli che seguo già, costruire sulle sue esigenze, poi allargare.

## Decisioni aperte
- Verificare dominio (slotto.it / .com), marchio e social per "Slotto"
- Modello di prezzo (abbonamento mensile? per numero di staff? + quota di configurazione iniziale?)

## Metodo di lavoro
- Repo GitHub privato: https://github.com/nicologiacometto11/slotto (in ~/Sviluppo/slotto, gestito anche con Fork)
- CLAUDE.md (istruzioni per Claude Code) e docs/PIANO.md (questo piano) nel repo
- Progetto su claude.ai per decidere, Claude Code da terminale per scrivere il codice
- Le decisioni prese vanno aggiornate in docs/PIANO.md

## Decisioni prese
- 30/11/2026 — **Nome**: Slotto (scartato il provvisorio "Fissa"). Da verificare dominio e social.
- 30/11/2026 — Creato un prototipo cliccabile (pagina cliente + agenda titolare, dati finti) per visualizzare i flussi dell'MVP: https://claude.ai/artifact/2mFGAQpZDPQVmJaM1M5Ak9
- 30/11/2026 — **Distribuzione**: SaaS unico multi-tenant; integrazione nei siti dei clienti via link, widget, QR e canali social; configurazione iniziale fatta da me.
- 30/11/2026 — **Strumenti**: decisioni su claude.ai, codice con Claude Code da terminale.
- 30/11/2026 — **Repo** creato su GitHub (privato) e aperto in Fork.
- 30/11/2026 — **Nicchia**: prodotto generico e configurabile, nessuna logica specifica di settore nel codice. Cliente pilota e banco di prova: un maneggio (La Dea Ranch); l'MVP si valida sul suo caso reale.

- 30/11/2026 — **Stack definitivo**: Next.js (App Router) + TypeScript, PostgreSQL su Supabase, Drizzle (migrazioni SQL a mano per gli `EXCLUDE`), Supabase Auth per titolari/staff, Resend per le email, Vercel Cron ogni 10 min per i promemoria (legge la tabella `notifiche`), Vitest, deploy su Vercel. Isolamento tra attività: helper che filtra per `attivita_id` + foreign key composte `(attivita_id, id)`; RLS come seconda barriera più avanti.
- 30/11/2026 — **Schema database** (nomi in italiano, orari in UTC):
  - Piattaforma: `attivita`, `profili` (super admin), `membri` (titolare/staff).
  - Risorse: `tipi_risorsa` (nome singolare/plurale = le etichette personalizzate), `risorse`.
  - Servizi: `servizi` (durata, buffer, prezzo, `capienza_max`, anticipo minimo), `servizi_requisiti` (tipo risorsa, quantità, `per` = sessione|partecipante), `servizi_risorse_ammesse` (opzionale).
  - Disponibilità: `orari` (settimanali, per risorsa o attività; più righe al giorno = pause), `chiusure` (ferie, festivi, blocchi).
  - Prenotazioni: `clienti`, `appuntamenti` (evento in calendario), `prenotazioni` (cliente in un appuntamento, `n_partecipanti`, stato, token disdetta), `occupazioni` (risorsa + intervallo `tstzrange`).
  - `occupazioni` ha `EXCLUDE USING gist (risorsa_id WITH =, durante WITH &&) WHERE attiva`: il DB impedisce la doppia prenotazione di una risorsa.
  - Notifiche: `notifiche` (conferma/promemoria/disdetta, programmata_per, inviata_il).
- 30/11/2026 — **Caso maneggio**: lezione singola = requisiti Istruttore (1, per sessione) + Cavallo (1, per partecipante). Gruppo = stessi requisiti con `capienza_max` > 1: 1 occupazione istruttore per appuntamento, 1 occupazione cavallo per partecipante; capienza reale = min(capienza_max, cavalli liberi).
- 30/11/2026 — **Prenotazione**: transazione con `SELECT … FOR UPDATE` sull'appuntamento, ricontrollo di capienza/chiusure/orari, poi insert; errore 23P01 dell'`EXCLUDE` = "slot appena occupato". Il calcolo slot è una funzione pura con test.
- 30/11/2026 — **Cavalli nei gruppi**: li assegna il maneggio (o il sistema in automatico), il cliente non sceglie. Eventuali preferenze (cavallo, livello, ecc.) vanno nel campo note libero della prenotazione, visibile nell'agenda.
- 30/11/2026 — **Lezioni**: i gruppi sono a calendario fisso creato dal titolare (con ripetizione settimanale); le lezioni singole sono generate dagli slot liberi.
- 30/11/2026 — **Fuori dall'MVP**: livelli del cavaliere (cavalli adatti per livello), ore massime al giorno per cavallo, nomi dei singoli partecipanti (si salva solo il numero).

## Primo passo
Inizializzare il progetto (Next.js + Drizzle + Supabase) e scrivere le migrazioni dello schema sopra. Prima di scrivere codice: piano breve e conferma.
