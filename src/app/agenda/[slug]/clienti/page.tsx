// Clienti dell'attività, con ricerca. Titolare e collaboratori.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiPersone } from "@/db/clienti";
import { cerca, MAX_ELENCO } from "@/lib/clienti";
import { utenteCollegato } from "@/lib/sessione";
import { CampoCerca, ElencoClienti } from "../../../clienti";
import { Pagina } from "../pagina";

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]/clienti">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const { cerca: chiesto } = await searchParams;
  const db = getDb();
  const a = await attivitaSeAccessibile(db, utente, slug);
  if (!a) notFound();
  const testo = typeof chiesto === "string" ? chiesto.slice(0, 80) : "";
  const trovate = cerca(await leggiPersone(db, a.id), testo);

  return (
    <Pagina titolo="Clienti" attivita={a.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <form key={testo} className="flex gap-2">
        <CampoCerca valore={testo} />
      </form>
      {testo && (
        <Link className="torna self-start" href={`/agenda/${slug}/clienti`}>
          ← Tutti i clienti
        </Link>
      )}
      <ElencoClienti
        persone={trovate.slice(0, MAX_ELENCO)}
        base={`/agenda/${slug}/clienti`}
        cercato={Boolean(testo)}
      />
      {trovate.length > MAX_ELENCO && (
        <p className="text-sm text-tenue">
          Sono mostrati i primi {MAX_ELENCO} su {trovate.length}: usa la ricerca.
        </p>
      )}
    </Pagina>
  );
}

export default function PaginaClienti(props: PageProps<"/agenda/[slug]/clienti">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
