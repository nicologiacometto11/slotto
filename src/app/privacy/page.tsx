// Informativa di Slotto per visitatori e utenti con un account (artt. 13-14 GDPR).
import Link from "next/link";
import { GESTORE, MESI_CONSERVAZIONE } from "@/lib/legale";
import { Aggiornato, Parte } from "../documento";
import { PaginaSemplice } from "../semplice";

export const metadata = { title: "Informativa privacy — Slotto" };

export default function Privacy() {
  return (
    <PaginaSemplice titolo="Informativa privacy" sottotitolo="Slotto">
      <Aggiornato />
      <p>
        Questa informativa riguarda chi visita Slotto e chi ha un account (titolari e
        collaboratori delle attività). Se hai prenotato presso un&apos;attività, il titolare
        dei tuoi dati è quell&apos;attività: leggi l&apos;informativa nella sua pagina di
        prenotazione.
      </p>

      <Parte titolo="Chi tratta i dati">
        <p>
          Titolare del trattamento: {GESTORE.nome}, {GESTORE.indirizzo}. Contatto:{" "}
          <a className="font-semibold text-blu-testo underline" href={`mailto:${GESTORE.email}`}>
            {GESTORE.email}
          </a>
          .
        </p>
      </Parte>

      <Parte titolo="Quali dati, perché e su quale base">
        <ul>
          <li>
            <strong>Account</strong>: email, password (conservata solo in forma cifrata non
            reversibile dal servizio di accesso) e ruolo nelle attività. Servono a creare e
            usare l&apos;account: esecuzione del contratto o di misure richieste prima di
            concluderlo (art. 6.1.b GDPR).
          </li>
          <li>
            <strong>Attività e abbonamento</strong>: nome, indirizzo, telefono e logo
            dell&apos;attività, periodo di prova e di abbonamento, data di accettazione
            dell&apos;accordo sui dati. Stessa base.
          </li>
          <li>
            <strong>Email di servizio</strong>: conferma dell&apos;indirizzo, password,
            inviti, avvisi sulle prenotazioni. Stessa base.
          </li>
          <li>
            <strong>Notifiche sul telefono</strong>, solo se le attivi: l&apos;indirizzo
            tecnico e le chiavi del dispositivo, usati per avvisarti delle prenotazioni. La
            notifica contiene nome del cliente, servizio, giorno e ora e passa, cifrata, dal
            servizio di notifiche del dispositivo o del browser. Stessa base; le disattivi
            quando vuoi.
          </li>
          <li>
            <strong>Sicurezza e antispam</strong>: l&apos;indirizzo IP e l&apos;email vengono
            trasformati in codici non leggibili per limitare gli abusi; i registri tecnici
            dei fornitori possono contenere l&apos;indirizzo IP. Legittimo interesse a
            proteggere il servizio (art. 6.1.f GDPR).
          </li>
          <li>
            <strong>Richieste di assistenza</strong>: ciò che ci scrivi, per risponderti
            (art. 6.1.b o 6.1.f GDPR).
          </li>
          <li>
            Quando la legge lo impone (per esempio obblighi fiscali sugli abbonamenti),
            trattiamo i dati necessari per rispettarla (art. 6.1.c GDPR).
          </li>
        </ul>
        <p>
          I dati dell&apos;account sono necessari: senza non si può usare l&apos;area
          riservata. Non facciamo pubblicità, profilazione o decisioni automatizzate, e non
          vendiamo dati.
        </p>
      </Parte>

      <Parte titolo="Per quanto tempo">
        <ul>
          <li>
            Account e dati dell&apos;attività: finché l&apos;account è attivo; dopo la
            richiesta di chiusura vengono cancellati entro 30 giorni.
          </li>
          <li>
            Prenotazioni e relativi clienti: {MESI_CONSERVAZIONE} mesi dalla data
            dell&apos;appuntamento, salvo cancellazione precedente.
          </li>
          <li>
            Dati per le notifiche: finché non le disattivi, esci, cambi password o perdi
            l&apos;accesso all&apos;attività; quelli non più validi si cancellano al primo invio
            non riuscito.
          </li>
          <li>Codici antispam: circa 2 giorni. Inviti non accettati: fino a 37 giorni.</li>
          <li>
            Dati richiesti da obblighi di legge: per il tempo previsto dalla legge. I
            registri tecnici seguono i tempi dei fornitori.
          </li>
        </ul>
      </Parte>

      <Parte titolo="Chi riceve i dati">
        <p>
          Fornitori che lavorano per conto nostro, con un accordo sul trattamento dei dati:
        </p>
        <ul>
          <li>Supabase: database, accesso e file (server in Germania, Francoforte).</li>
          <li>Vercel: pubblicazione del sito.</li>
          <li>Resend: invio delle email (i dati delle email sono conservati negli Stati Uniti).</li>
          <li>Aruba: dominio e casella di posta (Italia).</li>
          <li>Google: applicazione con cui leggiamo la posta di assistenza.</li>
        </ul>
        <p>
          Se attivi le notifiche, per consegnarle intervengono anche i servizi di notifica del
          tuo dispositivo o browser (Apple, Google, Mozilla o Microsoft), che non possono
          leggerne il contenuto.
        </p>
        <p>
          I dati possono anche essere comunicati alle autorità quando la legge lo richiede.
        </p>
      </Parte>

      <Parte titolo="Trasferimenti fuori dall'Unione europea">
        <p>
          Alcuni fornitori hanno sede o infrastrutture fuori dallo Spazio economico europeo,
          in particolare negli Stati Uniti. I trasferimenti si basano sulle garanzie degli
          artt. 45 e 46 GDPR: la decisione di adeguatezza EU-US Data Privacy Framework per i
          fornitori certificati, oppure le clausole contrattuali standard della Commissione
          europea. Puoi chiederci informazioni sulle garanzie applicate.
        </p>
      </Parte>

      <Parte titolo="I tuoi diritti">
        <p>
          Puoi chiedere accesso, rettifica, cancellazione, limitazione e portabilità dei
          dati, e opporti ai trattamenti basati sul legittimo interesse (artt. 15-22 GDPR),
          scrivendo a {GESTORE.email}. Rispondiamo entro un mese, salvo le proroghe previste
          dalla legge.
        </p>
        <p>
          Puoi presentare reclamo al Garante per la protezione dei dati personali
          (www.garanteprivacy.it).
        </p>
        <p>
          Slotto non è destinato a persone sotto i 18 anni per quanto riguarda gli account
          delle attività.
        </p>
      </Parte>

      <p>
        Vedi anche l&apos;
        <Link className="font-semibold text-blu-testo underline" href="/cookie">
          informativa sui cookie
        </Link>
        .
      </p>
    </PaginaSemplice>
  );
}
