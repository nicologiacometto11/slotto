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
- Staff/risorse: chi o cosa si prenota (persona, campo, cavallo...)
- Servizi: nome, durata, prezzo, staff abilitato
- Disponibilità: orari per staff, pause, ferie
- Prenotazioni: cliente, servizio, staff, data/ora, stato (confermata/annullata/no-show)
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
Differenziarsi con: una nicchia precisa e funzioni fatte per lei, italiano, WhatsApp,
semplicità, e supporto diretto (lo configuro io per i clienti).
Partire da un cliente reale tra quelli che seguo già, costruire sulle sue esigenze, poi allargare.

## Decisioni aperte
- Verificare dominio (slotto.it / .com), marchio e social per "Slotto"
- Nicchia di partenza e primo cliente pilota (proposta: maneggio, es. La Dea Ranch)
- Stack definitivo e hosting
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

## Primo passo
Scegliere la nicchia e il cliente pilota, poi definire lo stack e lo schema del database.
