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
- Fatto: notifiche sul telefono per chi gestisce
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
- Verificare marchio e social per "Slotto" (dominio scelto: slotto.eu)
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

- 30/11/2026 — **Supabase**: piano gratuito (organizzazione "Slotto", progetto `slotto`, regione UE) per sviluppo e demo. Prima di mettere La Dea Ranch in produzione si passa al piano Pro (~25 $/mese per progetto): il gratuito mette in pausa il progetto dopo ~1 settimana di inattività e non ha backup automatici. Un solo progetto Supabase serve tutte le attività (multi-tenant). Nessuna modifica al codice al passaggio.
- 30/11/2026 — **Supabase creato**: regione Francoforte (eu-central-1), connessione via Session pooler. **Data API disattivata** (al database si accede solo dal server con Drizzle), RLS attiva su tutte le tabelle senza policy.
- 30/11/2026 — **Dati demo**: finché non c'è il pannello di configurazione si usano due attività con dati inventati (`ladearanch` e `salone-demo`, la seconda per verificare che il prodotto resti generico). I dati veri de La Dea Ranch si inseriscono più avanti.
- 30/11/2026 — **Pannello di configurazione** (servizi, risorse, orari): passo a sé dopo il login del titolare; all'inizio lo usa il super admin.
- 30/11/2026 — **Regole degli slot** (`src/lib/slot.ts`): inizi proposti secondo la scelta del servizio (vedi «Inizio dei servizi»). Il servizio deve stare nell'apertura dell'attività; una risorsa con orari propri è disponibile solo in quelli (dentro l'apertura), altrimenti segue l'attività. La pausa dopo il servizio è inclusa nell'occupazione, ma può superare l'orario di chiusura. Le risorse ammesse di un servizio limitano solo il tipo a cui appartengono. Slot generati solo per i servizi individuali (`capienza_max` = 1).
- 30/11/2026 — **Pagina pubblica** (`/[slug]`): nome e telefono obbligatori, email e note facoltative; risorse assegnate in automatico e non mostrate al cliente. Per i servizi individuali, in caso di conflitto sulla stessa risorsa la prenotazione riprova con quelle rimaste (il `FOR UPDATE` sull'appuntamento servirà per i gruppi). Stessa scheda cliente solo se nome, telefono ed email coincidono. Prima di andare online: protezione antispam, limite di anticipo massimo e slug riservati (`interno`, `stato`, `accedi`, `agenda`).
- 30/11/2026 — **Accesso**: Supabase Auth con email e password (`@supabase/ssr`, `src/proxy.ts` per rinnovare la sessione). Gli utenti si creano da Supabase, nessuna registrazione pubblica. Il controllo dei permessi è in ogni pagina e azione: solo i `membri` vedono l'agenda della propria attività.
- 30/11/2026 — **Agenda** (`/agenda/[slug]`): vista giorno e settimana; annullare libera le risorse (nei gruppi solo quelle della persona); «non si è presentato» solo a lezione iniziata, correggibile. Inserimento manuale e blocco orari in un passo successivo.
- 30/11/2026 — **Privacy super admin**: il super admin crea e configura le attività ma non vede né modifica le agende dei clienti, salvo che sia aggiunto come membro (`npm run db:membro`). Vale per l'app (dal database i dati restano accessibili): da scrivere nell'informativa/accordo con i clienti.
- 30/11/2026 — **Registrazione e abbonamento**: l'attività si registra da sola e configura servizi, risorse e orari in autonomia; per usare Slotto serve un abbonamento. Sostituisce la creazione degli account solo da parte del super admin. Da definire: periodo di prova, modalità di pagamento, prezzo, cosa succede senza abbonamento.
- 30/11/2026 — **Abbonamento, prima versione**: prova gratuita di 14 giorni, poi abbonamento attivato a mano dal super admin (Stripe più avanti). Senza abbonamento la pagina pubblica non accetta prenotazioni; il titolare vede ancora l'agenda e non perde dati. Prezzo da definire.
- 30/11/2026 — **Ordine dei lavori**: pannello del titolare (7), registrazione e abbonamento (7b), poi prenotazioni manuali e blocco orari (6b) ed email (8).
- 30/11/2026 — **Risorse nel pannello**: le risorse si disattivano, non si cancellano; le prenotazioni future restano (con avviso). Una categoria si elimina solo se vuota e non richiesta da servizi.
- 30/11/2026 — **Orari nel pannello** (`/agenda/[slug]/orari`): fasce settimanali per apertura e per singola risorsa, senza sovrapposizioni; chiusure per tutta l'attività o una risorsa, a giornate o a ore. Le prenotazioni già prese non vengono annullate: sono elencate sotto la chiusura. Cambiare l'orario settimanale non tocca le prenotazioni esistenti (nessun avviso per ora). Le chiusure coprono il «blocco orari» del 6b.
- 30/11/2026 — **Grafica**: rifinita in un passo dedicato, dopo le funzioni principali e prima di andare online, per tutte le pagine insieme. Le pagine attuali sono volutamente essenziali.
- 30/11/2026 — **Servizi nel pannello** (`/agenda/[slug]/servizi`): si disattivano, non si cancellano; serve almeno una risorsa richiesta; un servizio con prenotazioni non passa da individuale a gruppo. Modificare un servizio non tocca le prenotazioni esistenti. I gruppi si possono definire ma non sono ancora prenotabili: manca il calendario dei gruppi (passo da pianificare).
- 30/11/2026 — **Registrazione** (`/registrati` → `/agenda/nuova`): prima l'account (Supabase Auth), poi l'attività con indirizzo scelto; una sola attività da titolare per account. Pagine riservate di Slotto escluse dagli indirizzi. Abbonamenti gestiti in `/abbonamenti` (solo super admin): +1 o +12 mesi dalla scadenza più lontana, prova compresa. Le attività demo non scadono.
- 30/11/2026 — **Conferma email**: in sviluppo disattivata in Supabase (l'invio incluso nel piano gratuito è molto limitato). **Prima di andare online**: SMTP con Resend, conferma email attiva, protezione antispam sulla registrazione, recupero password.
- 30/11/2026 — **Facilità d'uso**: requisito esplicito. Nell'interfaccia «risorse/categorie» si chiamano «Persone e cose» e «gruppi», con spiegazione, passi guidati ed esempi (nel codice e nel database restano risorse e tipi).
- 30/11/2026 — **Modulo servizi semplificato**: in vista solo nome, durata, prezzo e «cosa serve» a spunte (quantità 1); pausa, posti, anticipo, quantità, conteggio per partecipante e risorse ammesse in «Opzioni avanzate».
- 30/11/2026 — **Eliminare persone e cose**: con conferma, solo se non hanno occupazioni attive (anche passate) e non sono le uniche ammesse da un servizio; altrimenti si disattivano. Sostituisce «le risorse non si cancellano».
- 30/11/2026 — **Prenotazioni inserite a mano** (`/agenda/[slug]/prenota`): solo servizi individuali, in orario e non nel passato, senza anticipo minimo; risorse automatiche o scelte tra quelle libere. Non disponibili con abbonamento scaduto.
- 30/11/2026 — **Link ai clienti**: in agenda un riquadro con il link della pagina pubblica (copia, invia, apri).
- 30/11/2026 — **Calendario dei gruppi**: chi gestisce programma le date (`/agenda/[slug]/gruppi`), anche ripetute ogni settimana (max 26); le date impossibili si saltano e si segnalano. Le date non sono limitate dall'orario di apertura; contano chiusure, occupazioni e, per le risorse a partecipante, i loro orari propri. Chi tiene la data è impegnato da subito; le risorse a partecipante si assegnano in automatico all'iscrizione (blocco `FOR UPDATE` sulla data). Annullare una data senza iscritti la toglie; con iscritti li annulla e li lascia in agenda per avvisarli. I posti per partecipante non sono riservati in anticipo: una lezione singola può usare un cavallo non ancora assegnato al gruppo.
- 30/11/2026 — **Priorità**: completare tutte le funzioni prima della messa online: gruppi, disdetta/spostamento dal link, dati dell'attività, email, accessi (collaboratori e recupero password), grafica, protezioni e online.
- 30/11/2026 — **Disdetta e spostamento** (`/prenotazione/[token]`): link personale mostrato alla conferma e copiabile dall'agenda; consentiti fino a N ore prima (predefinito 24, modificabile dall'attività). Lo spostamento mantiene link e, se libere, le stesse risorse, in un'unica transazione; solo stesso servizio. Con abbonamento scaduto si può solo disdire.
- 30/11/2026 — **Dominio**: acquistato `slotto.eu` su Aruba (dominio con email, 5 caselle). `slotto.it` e `slotto.com` risultano di altri. I DNS si configurano con la messa online e le email (Resend).
- 30/11/2026 — **Dati dell'attività** (`/agenda/[slug]/dati`): nome, indirizzo, telefono per i clienti (aggiunto allo schema) e logo; il link della pagina non si cambia. Loghi PNG/JPG fino a 2 MB nello spazio file pubblico `loghi` di Supabase Storage, caricati dal server con la secret key (`SUPABASE_SECRET_KEY`) dopo il controllo di accesso.
- 30/11/2026 — **Email**: coda `notifiche` scritta nella stessa transazione della prenotazione, spedita subito dopo (`after`) e ripresa da `/api/email` (protetta da `CRON_SECRET`) o `npm run email:invia`; massimo 5 tentativi. Al cliente (se ha lasciato l'email): conferma, spostamento, disdetta/annullamento, promemoria 24 ore prima. Ai titolari, all'email di accesso: nuova prenotazione online, spostamento e disdetta del cliente. Mittente `info@slotto.eu` con il nome dell'attività. Per ricevere le risposte serve la casella su Aruba.
- 30/11/2026 — **Accessi**: ruoli `titolare` e `staff` (collaboratore). Il collaboratore usa agenda, prenotazioni, date di gruppo e chiusure; servizi, orari settimanali, persone e cose, dati, preavviso e collaboratori sono del titolare. I collaboratori sono facoltativi: chi lavora da solo non deve fare nulla. Inviti via email (`inviti`, solo impronta del token, 7 giorni, validi per l'email invitata). Recupero password con link generato da Supabase e spedito da Slotto con Resend. Alla messa online: limiti veri su recupero password, inviti e registrazione.
- 30/11/2026 — **Stile**: semplice, moderno, accessibile, pensato per il telefono. Blu, bianco e arancione: banner blu in testa, pulsanti blu, arancione negli accenti (`src/app/globals.css`). Tema chiaro e scuro, automatico dal dispositivo con selettore Automatico/Chiaro/Scuro. Ordine: pagina del cliente, agenda con barra in basso, pannello, pagine di accesso. Dal telefono le azioni sono bottoni, non link.
- 30/11/2026 — **Antispam**: limiti in database (`limiti`, chiavi non in chiaro): 5 prenotazioni online all'ora per connessione e 5 future per telefono per attività; 3 registrazioni e 3 recuperi password all'ora; 10 inviti al giorno per attività; campo trappola nei moduli pubblici. Nessun limite per ciò che inserisce chi gestisce. Niente captcha per ora.
- 30/11/2026 — **Conferma email**: registrazione con la sola email; il link spedito da Slotto (Resend) conferma l'indirizzo e fa scegliere la password. Stesso meccanismo del recupero: risposta sempre uguale, nessun server di posta da configurare su Supabase. In Supabase la registrazione pubblica va **disattivata** (gli account li crea il server, con i limiti antispam). Sostituisce l'idea di usare l'SMTP in Supabase.
- 30/11/2026 — **Aspetto delle email**: testata blu con nome e logo dell'attività, riquadro con i dati, pulsante; versione di solo testo sempre inclusa.
- 30/11/2026 — **Privacy e cookie**: `/privacy` (Slotto, titolare Nicolò), `/[slug]/privacy` (l'attività è titolare, Slotto responsabile), `/trattamento-dati` (art. 28, accettato alla creazione dell'attività e registrato), `/cookie`. Solo strumenti tecnici: nessun banner. Dati in `src/lib/legale.ts`. **Sono bozze da far controllare** a un consulente.
- 30/11/2026 — **Conservazione**: prenotazioni e clienti cancellati 24 mesi dopo l'appuntamento (con la chiamata periodica a `/api/email`). Impegni scritti nei documenti da rispettare a mano: chiusura account e consegna dati su richiesta entro 30 giorni, violazioni comunicate entro 48 ore, preavviso di 15 giorni per nuovi fornitori. Alla messa online: funzioni Vercel in regione UE (fra1); verificare DPA di Vercel per il piano scelto e scaricare quelli di Resend e Supabase.
- 30/11/2026 — **Attività di prova**: `ladearanch`, `salone-demo` e `provagiaco` stanno nello stesso database che andrà online: si cancellano subito prima della pubblicazione (avvisando). La Dea Ranch si registrerà con i dati veri.
- 30/11/2026 — **Pubblicazione**: Vercel (preferito a Hetzner e Aruba Cloud perché gestito), funzioni in `fra1` (`vercel.json`); dominio e posta restano su Aruba. Online `DATABASE_URL` usa il transaction pooler (6543, query preparate disattivate); migrazioni e test col session pooler dal Mac. Piano Hobby solo per le prove, Pro prima dei clienti paganti.
- 30/11/2026 — **Logo**: la S a due frecce blu e arancione (`public/logo-slotto.png`, icone in `src/app/`), su riquadro bianco nei banner blu. Anteprime di condivisione: una di Slotto e una per attività.
- 30/11/2026 — **Demo** (`/demo`, pulsante in home): nel browser, senza account né database; un esempio (parrucchiere), vista cliente e attività collegate. Calcolo orari vero (`src/lib/slot.ts`), dati in `src/lib/demo.ts`. Mostra solo funzioni esistenti: da aggiornare quando cambia l'app.
- 30/11/2026 — **Promemoria online**: cron di Supabase (`pg_cron` + `pg_net`) ogni 10 minuti su `https://slotto.eu/api/email`, segreto nel Vault; si configura con `npm run db:cron` (da rieseguire se cambiano `CRON_SECRET` o l'indirizzo). Sostituisce l'idea di Vercel Cron.
- 30/11/2026 — **Online**: Slotto è pubblicato su https://slotto.eu.
- 30/11/2026 — **Demo a schermo intero**: `/demo` ricopia le schermate vere (cliente e attività) con un parrucchiere inventato; i dati restano nel browser. Tolto l'esempio maneggio. Se cambiano le schermate vere va aggiornata anche la demo.
- 30/11/2026 — **Disdetta e chiusura account**: finché si attiva a mano non c'è niente da disdire (nessun addebito né rinnovo). In "Altro" il titolare vede stato e scadenza e può chiedere la chiusura con un'email già compilata a info@slotto.eu; cancellazione manuale entro 30 giorni. Con i pagamenti automatici servirà la disdetta dall'app.
- 30/11/2026 — **Inizio dei servizi**: per ogni servizio "Ogni quanto può iniziare": secondo la durata più la pausa, a partire da ogni apertura (predefinito, anche per i servizi già creati), oppure ogni 15, 30 o 60 minuti dall'orologio. Sostituisce il passo fisso di 30 minuti.
- 30/11/2026 — **Chiusura di un'attività**: a mano dal computer del gestore: `npm run db:esporta -- slug` (CSV e logo in `esportazioni/`, esclusa da git), poi `npm run db:chiudi -- slug` (conferma riscrivendo lo slug; cancella dati, logo e account non usati altrove, mai i super admin). Le copie nei backup scadono secondo il piano Supabase.
- 30/11/2026 — **App sul telefono (PWA), passo 1**: installabile solo dalle pagine di chi gestisce (`public/app.webmanifest`, avvio su `/agenda`); riquadro "Installa l'app" in "Altro"; `public/sw.js` serve soltanto la pagina "senza connessione", senza conservare dati. Passo 2, rimandato: notifiche push per nuove prenotazioni, spostamenti e disdette. I clienti non installano niente.
- 30/11/2026 — **Conferma delle prenotazioni**: l'attività sceglie in "Altro" tra automatica (predefinita) e a mano. A mano: la richiesta (`in_attesa`) blocca l'orario; l'attività accetta o rifiuta dall'agenda; senza risposta scade all'orario dell'appuntamento (col cron di `/api/email`); lo spostamento fatto dal cliente torna in attesa (se rifiutato la prenotazione è annullata, il vecchio orario non si recupera); il cliente può ritirare una richiesta fino all'inizio; le prenotazioni inserite dall'attività sono già confermate; promemoria solo per le confermate.
- 01/12/2026 — **Sito e QR code** ("Altro", solo titolare): codice di un pulsante "Prenota online", codice della prenotazione in un riquadro (`iframe` + `public/riquadro.js` per l'altezza) e QR code da stampare o scaricare (libreria `qrcode`). Solo `/[slug]` e `/[slug]/privacy` possono essere inserite in altri siti (`frame-ancestors`); dentro il riquadro non ci sono banner e scelta del tema, e il resto si apre in una nuova scheda. In home l'invito a contattare il gestore per l'installazione sul proprio sito.
- 01/12/2026 — **Aggiungi al calendario**: per le prenotazioni confermate, nella conferma, nel link personale e nelle email di conferma e spostamento: file `.ics` (`/prenotazione/[token]/calendario`) o Google Calendar (`?google`). L'evento salvato non si aggiorna se la prenotazione viene spostata o annullata.
- 01/12/2026 — **Sposta dall'agenda** (`/agenda/[slug]/sposta/[id]`, titolare e collaboratori): prenotazioni confermate non ancora iniziate, stesso servizio e stesso link; nessun preavviso né anticipo minimo; si può scegliere con chi (altrimenti le stesse risorse, se libere); per i gruppi si sposta l'iscritto in un'altra data. Resta confermata anche con la conferma a mano; il cliente riceve l'email, altrimenti l'agenda invita a chiamarlo.
- 01/12/2026 — **Clienti e note private**: "Altro → Clienti" (titolare e collaboratori) con ricerca per nome o telefono; scheda con contatti, storico, assenze e disdette. Stessa persona = stesso nome e stesso telefono (ultime 9 cifre); le righe `clienti` restano separate per email, la nota (`nota_privata`, massimo 1000 caratteri) si scrive su tutte. La nota si vede in agenda, mai al cliente né nelle email; entra nell'esportazione e segue la conservazione di 24 mesi. Documenti privacy aggiornati (versione 2026-12-01).
- 01/12/2026 — **Notifiche sul telefono (PWA, passo 2)**: Web Push (`web-push`, chiavi `VAPID_*`). Le attivano titolare e collaboratori in "Altro", telefono per telefono (tabella `dispositivi`, per attività, legata ai `membri`). Suonano per ciò che fa il cliente (prenotazione, richiesta, spostamento, disdetta), con nome del cliente, servizio e orario; toccandole si apre il giorno in agenda. Partono dalla stessa coda delle email, al primo giro, una volta sola; le email restano. Uscendo o cambiando password si spengono. Si accettano solo i servizi di notifica di Apple, Google, Mozilla e Microsoft. Su iPhone servono l'app installata e iOS 16.4.
- 30/11/2026 — **Metodo**: si procede a passi piccoli, ognuno con un risvolto visibile nel browser; Claude può committare e pushare.

## Avanzamento
- [x] 1. Next.js + TypeScript + Tailwind + Vitest, home Slotto su localhost:3000
- [x] 2. Drizzle + Supabase: `.env.example`, schema in `src/db/`, migrazioni in `drizzle/` (con `EXCLUDE`), test dei vincoli, pagina di sviluppo `/stato`
- [x] 3. Dati demo (`npm run db:seed`) + pagine di sviluppo `/interno` con risorse, servizi e orari
- [x] 4. Calcolo slot (test prima) + pagina di prova `/interno/[slug]/orari`
- [x] 5. Pagina pubblica `/ladearanch` + prenotazione transazionale (solo servizi individuali)
- [x] 6. Login titolare + agenda (giorno/settimana, annulla, assente)
- [x] 6b. Inserimento manuale delle prenotazioni telefoniche (il blocco orari è nelle chiusure del passo 7)
- [x] 7. Pannello di configurazione: risorse e categorie, orari e chiusure, servizi
- [x] 7b. Registrazione autonoma delle attività, prova di 14 giorni, stato dell'abbonamento
- [x] 9. Calendario dei gruppi
- [x] 10. Disdetta e spostamento dal link del cliente
- [x] 11. Dati dell'attività: nome, indirizzo, telefono, logo
- [x] 8. Email di conferma, aggiornamenti e promemoria 24h (promemoria automatici dalla messa online)
- [x] 12. Collaboratori (inviti e permessi) e recupero password
- [x] 13. Grafica: pagina del cliente e temi, agenda con barra in basso, pagine interne, accesso e home
- [x] 14. Protezioni e messa online: [x] antispam, [x] conferma email, [x] privacy e cookie (bozze), [x] chiave nuova, [x] online, [x] promemoria automatici

Prima di ogni passo: piano breve e conferma di Nicolò.
