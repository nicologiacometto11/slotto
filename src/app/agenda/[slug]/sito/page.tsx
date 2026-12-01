// Come portare i clienti alla prenotazione: codici per il sito e QR code.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { utenteCollegato } from "@/lib/sessione";
import { SitoEQr } from "../../../sito";
import { Pagina } from "../pagina";

async function Contenuto({ params }: PageProps<"/agenda/[slug]/sito">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const a = await attivitaSeAccessibile(getDb(), utente, slug);
  if (a?.ruolo !== "titolare") notFound();
  // l'indirizzo con cui è stato raggiunto Slotto (computer o dominio online)
  const richiesta = await headers();
  const origine = `${richiesta.get("x-forwarded-proto") ?? "http"}://${richiesta.get("host")}`;

  return (
    <Pagina titolo="Sito e QR code" attivita={a.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <SitoEQr nome={a.nome} indirizzo={`${origine}/${slug}`} />
    </Pagina>
  );
}

export default function PaginaSito(props: PageProps<"/agenda/[slug]/sito">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
