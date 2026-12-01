// Accordo tra l'attività (titolare) e Slotto (responsabile), art. 28 GDPR.
import { GESTORE, MESI_CONSERVAZIONE } from "@/lib/legale";
import { Aggiornato, Parte } from "../documento";
import { PaginaSemplice } from "../semplice";

export const metadata = { title: "Accordo sul trattamento dei dati — Slotto" };

export default function TrattamentoDati() {
  return (
    <PaginaSemplice titolo="Accordo sul trattamento dei dati" sottotitolo="Art. 28 GDPR">
      <Aggiornato />
      <p>
        Questo accordo vale tra l&apos;attività che usa Slotto (il <strong>titolare</strong>)
        e {GESTORE.nome}, {GESTORE.indirizzo}, che gestisce Slotto (il{" "}
        <strong>responsabile</strong>). Si accetta creando l&apos;attività e dura finché
        l&apos;attività usa il servizio.
      </p>

      <Parte titolo="1. Oggetto">
        <ul>
          <li>Scopo: gestire prenotazioni, agenda e comunicazioni ai clienti.</li>
          <li>Interessati: clienti dell&apos;attività, anche minorenni, e collaboratori.</li>
          <li>
            Dati: nome, telefono, email, note (anche quelle interne del titolare),
            appuntamenti, partecipanti, disdette e spostamenti, assenze; per i collaboratori
            l&apos;email.
          </li>
          <li>
            Operazioni: raccolta, conservazione, consultazione, invio di email e di
            notifiche, cancellazione.
          </li>
        </ul>
        <p>
          Slotto non è fatto per categorie particolari di dati (per esempio sulla salute): il
          titolare si impegna a non inserirli, anche nelle note.
        </p>
      </Parte>

      <Parte titolo="2. Obblighi del titolare">
        <ul>
          <li>Avere una base giuridica per trattare i dati e informare gli interessati.</li>
          <li>
            Inserire dati veri e aggiornati e non usare Slotto per comunicazioni
            pubblicitarie.
          </li>
          <li>Proteggere le proprie password e dare accesso solo a chi deve averlo.</li>
        </ul>
      </Parte>

      <Parte titolo="3. Obblighi del responsabile">
        <ul>
          <li>
            Trattare i dati solo su istruzione documentata del titolare, cioè per fornire il
            servizio descritto e le funzioni che il titolare usa, anche per i trasferimenti
            fuori dall&apos;UE, salvo obblighi di legge (di cui lo informa, se consentito).
          </li>
          <li>Far trattare i dati solo a persone tenute alla riservatezza.</li>
          <li>
            Adottare misure di sicurezza adeguate (art. 32 GDPR): connessioni cifrate,
            password non leggibili, separazione dei dati tra attività, controllo degli
            accessi, limiti contro gli abusi. L&apos;agenda e i dati dei clienti non sono
            consultabili nell&apos;applicazione da chi gestisce Slotto, salvo che il titolare
            lo aggiunga; l&apos;accesso tecnico al database avviene solo quando serve per
            assistenza o manutenzione.
          </li>
          <li>
            Aiutare il titolare a rispondere alle richieste degli interessati e a rispettare
            gli artt. 32-36 GDPR, comprese le valutazioni d&apos;impatto.
          </li>
          <li>
            Avvisare il titolare di una violazione dei dati senza ingiustificato ritardo e
            comunque entro 48 ore da quando ne viene a conoscenza, con le informazioni
            disponibili.
          </li>
          <li>
            Mettere a disposizione le informazioni necessarie a dimostrare il rispetto di
            questo accordo e consentire verifiche, concordate con un preavviso ragionevole.
          </li>
          <li>Informare il titolare se un&apos;istruzione gli sembra contraria alla legge.</li>
        </ul>
      </Parte>

      <Parte titolo="4. Altri responsabili">
        <p>
          Il titolare autorizza in via generale l&apos;uso di: Supabase (database, accesso e
          file, server in Germania), Vercel (pubblicazione del sito), Resend (invio email,
          dati conservati negli Stati Uniti), Aruba (dominio e posta, Italia) e, se qualcuno
          attiva le notifiche sul telefono, i servizi di notifica di Apple, Google, Mozilla o
          Microsoft, che consegnano i messaggi cifrati. Il
          responsabile impone loro obblighi di protezione equivalenti e ne risponde. Avvisa
          per email di nuovi fornitori o sostituzioni almeno 15 giorni prima; il titolare può
          opporsi e, se non si trova una soluzione, smettere di usare il servizio. I
          trasferimenti fuori dallo Spazio economico europeo avvengono con le garanzie del
          capo V del GDPR (Data Privacy Framework o clausole contrattuali standard).
        </p>
      </Parte>

      <Parte titolo="5. Durata, restituzione e cancellazione">
        <p>
          Le prenotazioni passate vengono cancellate dopo {MESI_CONSERVAZIONE} mesi, e il
          titolare lo accetta come istruzione. Quando il rapporto finisce, su richiesta il
          responsabile consegna i dati in un formato di uso comune e poi li cancella entro 30
          giorni, salvo obblighi di legge. La richiesta va inviata a {GESTORE.email}.
        </p>
      </Parte>

      <Parte titolo="6. Legge applicabile">
        <p>
          Si applicano il Regolamento (UE) 2016/679 e la legge italiana. Per quanto riguarda
          la protezione dei dati, questo accordo prevale su altre condizioni in contrasto.
        </p>
      </Parte>
    </PaginaSemplice>
  );
}
