// Nome, contatti e logo che i clienti vedono.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { archivioConfigurato } from "@/lib/archivio";
import { utenteCollegato } from "@/lib/sessione";
import { Testata } from "../../../testata";
import { ModuloDati, ModuloLogo } from "./moduli";
import { Pagina } from "../pagina";

const riquadro = "carta flex flex-col gap-3";

async function Contenuto({ params }: PageProps<"/agenda/[slug]/dati">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const a = await attivitaSeAccessibile(getDb(), utente, slug);
  if (a?.ruolo !== "titolare") notFound();

  return (
    <Pagina titolo="Dati attività" attivita={a.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <h2 className="text-sm text-tenue">Così ti vedono i clienti:</h2>
      <div className="overflow-hidden rounded-2xl">
        <Testata attivita={a} />
      </div>

      <section className={riquadro}>
        <h2 className="font-semibold">Dati dell&apos;attività</h2>
        <ModuloDati
          slug={slug}
          nome={a.nome}
          indirizzo={a.indirizzo ?? ""}
          telefono={a.telefono ?? ""}
        />
        <p className="text-sm text-tenue">
          Il link della pagina (/{a.slug}) non cambia, così quelli già condivisi funzionano.
        </p>
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Logo</h2>
        {archivioConfigurato() ? (
          <ModuloLogo slug={slug} presente={Boolean(a.logoUrl)} />
        ) : (
          <p className="text-sm text-avviso">
            Il caricamento del logo non è ancora configurato.
          </p>
        )}
      </section>
    </Pagina>
  );
}

export default function PaginaDati(props: PageProps<"/agenda/[slug]/dati">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
