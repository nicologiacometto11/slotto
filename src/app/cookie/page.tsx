// Informativa sui cookie. Solo strumenti tecnici: non serve il banner di consenso.
import Link from "next/link";
import { GESTORE } from "@/lib/legale";
import { Aggiornato, Parte } from "../documento";
import { PaginaSemplice } from "../semplice";

export const metadata = { title: "Cookie — Slotto" };

export default function Cookie() {
  return (
    <PaginaSemplice titolo="Cookie" sottotitolo="Solo il necessario">
      <Aggiornato />
      <p>
        Slotto usa <strong>solo strumenti tecnici</strong>, necessari a far funzionare il
        servizio o a ricordare una tua scelta. Non usa cookie di profilazione, pubblicità,
        statistiche o di altri siti. Per questo non compare una richiesta di consenso.
      </p>
      <Parte titolo="Cosa viene salvato sul tuo dispositivo">
        <ul>
          <li>
            <strong>Cookie di accesso</strong> (nome che inizia con <code>sb-</code>): solo
            se accedi all&apos;area riservata. Ti tengono collegato. Si cancellano quando
            esci; altrimenti restano al massimo 400 giorni.
          </li>
          <li>
            <strong>Preferenza del tema</strong> (<code>tema</code>, nella memoria del
            browser): solo se scegli Chiaro o Scuro. Resta finché scegli Automatico o
            cancelli i dati del browser. Non viene inviata a nessuno.
          </li>
        </ul>
      </Parte>
      <Parte titolo="Come cancellarli">
        <p>
          Puoi cancellare o bloccare cookie e dati dei siti dalle impostazioni del browser.
          Bloccando i cookie di accesso non potrai usare l&apos;area riservata; le
          prenotazioni funzionano comunque.
        </p>
      </Parte>
      <Parte titolo="Chi è il titolare">
        <p>
          {GESTORE.nome}, {GESTORE.indirizzo}, {GESTORE.email}. Diritti e altri dettagli
          nell&apos;
          <Link className="font-semibold text-blu-testo underline" href="/privacy">
            informativa privacy
          </Link>
          .
        </p>
      </Parte>
    </PaginaSemplice>
  );
}
