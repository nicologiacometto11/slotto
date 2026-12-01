// Scheda di un cliente: contatti, storico e nota privata.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiScheda } from "@/db/clienti";
import { utenteCollegato } from "@/lib/sessione";
import { oggiRoma, oraRoma } from "@/lib/tempo";
import { etichettaStato, SchedaCliente } from "../../../../clienti";
import { Pagina } from "../../pagina";
import { Nota } from "./nota";

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

async function Contenuto({ params }: PageProps<"/agenda/[slug]/clienti/[id]">) {
  const utente = await utenteCollegato();
  const { slug, id } = await params;
  const db = getDb();
  const a = await attivitaSeAccessibile(db, utente, slug);
  if (!a) notFound();
  const scheda = await leggiScheda(db, a.id, id);
  if (!scheda) notFound();
  const { persona, storico } = scheda;
  const adesso = new Date();

  return (
    <Pagina
      titolo={persona.nome}
      attivita={a.nome}
      ritorno={{ href: `/agenda/${slug}/clienti`, testo: "Clienti" }}
    >
      <SchedaCliente
        telefono={persona.telefono}
        email={persona.email}
        storico={storico.map((p) => {
          const giorno = oggiRoma(p.inizio);
          return {
            id: p.id,
            quando: `${data.format(new Date(`${giorno}T12:00:00Z`))} alle ${oraRoma(p.inizio)}`,
            servizio: p.servizio,
            partecipanti: p.partecipanti,
            note: p.note,
            etichetta: etichettaStato(p),
            giorno: `/agenda/${slug}?giorno=${giorno}`,
            futuro: p.inizio > adesso && p.stato !== "annullata",
            disdetta: p.disdettaClienteIl !== null,
            assente: p.stato === "no_show",
          };
        })}
      >
        <Nota key={persona.id} slug={slug} id={persona.id} nota={persona.nota} />
      </SchedaCliente>
    </Pagina>
  );
}

export default function PaginaCliente(props: PageProps<"/agenda/[slug]/clienti/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
