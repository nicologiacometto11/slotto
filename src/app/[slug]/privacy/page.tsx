// Informativa per chi prenota: il titolare è l'attività, Slotto lavora per lei.
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiConfigurazione } from "@/db/configurazione";
import { GESTORE, MESI_CONSERVAZIONE } from "@/lib/legale";
import { Aggiornato, Parte } from "../../documento";
import { PaginaCliente } from "../../testata";

export const metadata = { title: "Informativa privacy per le prenotazioni" };

async function Contenuto({ params }: PageProps<"/[slug]/privacy">) {
  await connection();
  const { slug } = await params;
  const c = await leggiConfigurazione(getDb(), slug);
  if (!c) notFound();
  const a = c.attivita;
  const contatti = [a.indirizzo, a.telefono && `tel. ${a.telefono}`].filter(Boolean).join(", ");

  return (
    <PaginaCliente attivita={a}>
      <Link className="torna self-start" href={`/${slug}`}>
        ← Torna alla prenotazione
      </Link>
      <h2 className="text-2xl font-bold">Informativa privacy</h2>
      <Aggiornato />

      <Parte titolo="Chi tratta i tuoi dati">
        <p>
          Titolare del trattamento è <strong>{a.nome}</strong>
          {contatti && `, ${contatti}`}. Per qualsiasi richiesta rivolgiti all&apos;attività
          {contatti ? " a questi recapiti" : " di persona o con i contatti che usi di solito"}
          .
        </p>
        <p>
          La prenotazione online è gestita con Slotto ({GESTORE.nome}, {GESTORE.email}), che
          tratta i dati per conto dell&apos;attività come responsabile (art. 28 GDPR).
        </p>
      </Parte>

      <Parte titolo="Quali dati e perché">
        <ul>
          <li>
            Nome, telefono, email e note che inserisci, con servizio, data, ora e numero di
            partecipanti. L&apos;attività può aggiungere sue note interne, per gestire meglio
            gli appuntamenti: puoi chiedere di vederle o cancellarle.
          </li>
          <li>
            Per registrare e gestire la prenotazione, contattarti se serve e mandarti
            conferme, modifiche e promemoria: esecuzione di quanto richiedi (art. 6.1.b
            GDPR). Non serve un consenso.
          </li>
          <li>
            Il tuo indirizzo IP, trasformato in un codice non leggibile, per impedire abusi:
            legittimo interesse (art. 6.1.f GDPR).
          </li>
        </ul>
        <p>
          Nome e telefono sono necessari: senza non si può prenotare. L&apos;email è
          facoltativa (senza, non ricevi messaggi). Non scrivere nelle note dati sulla salute
          o altre informazioni delicate. Se prenoti per un minore, usa i tuoi recapiti di
          genitore o tutore. I dati non servono a fare pubblicità o profilazione.
        </p>
      </Parte>

      <Parte titolo="Per quanto tempo">
        <p>
          Fino a {MESI_CONSERVAZIONE} mesi dalla data dell&apos;appuntamento, poi vengono
          cancellati, salvo obblighi di legge. Puoi chiedere di cancellarli prima.
        </p>
      </Parte>

      <Parte titolo="Chi può riceverli">
        <p>
          L&apos;attività e i suoi collaboratori; Slotto e i suoi fornitori (Supabase,
          Vercel, Resend, Aruba) per far funzionare il servizio; i servizi di notifica dei
          telefoni (Apple, Google, Mozilla o Microsoft), che consegnano cifrati gli avvisi
          all&apos;attività. Alcuni conservano o trattano
          dati fuori dall&apos;Unione europea, in particolare negli Stati Uniti, con le
          garanzie previste dagli artt. 45 e 46 GDPR (Data Privacy Framework o clausole
          contrattuali standard). Dettagli nell&apos;
          <Link className="font-semibold text-blu-testo underline" href="/privacy">
            informativa di Slotto
          </Link>
          .
        </p>
      </Parte>

      <Parte titolo="I tuoi diritti">
        <p>
          Puoi chiedere all&apos;attività accesso, rettifica, cancellazione, limitazione e
          portabilità dei tuoi dati, e opporti ai trattamenti basati sul legittimo interesse
          (artt. 15-22 GDPR). Puoi presentare reclamo al Garante per la protezione dei dati
          personali (www.garanteprivacy.it).
        </p>
      </Parte>
    </PaginaCliente>
  );
}

export default function PrivacyAttivita(props: PageProps<"/[slug]/privacy">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
