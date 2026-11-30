// Nome, contatti e logo che i clienti vedono.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { archivioConfigurato } from "@/lib/archivio";
import { utenteCollegato } from "@/lib/sessione";
import { Testata } from "../../../testata";
import { ModuloDati, ModuloLogo } from "./moduli";

const riquadro = "flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800";

async function Contenuto({ params }: PageProps<"/agenda/[slug]/dati">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const a = await attivitaSeAccessibile(getDb(), utente, slug);
  if (a?.ruolo !== "titolare") notFound();

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h2 className="text-sm text-zinc-500">Così ti vedono i clienti:</h2>
      <Testata attivita={a} />

      <section className={riquadro}>
        <h2 className="font-semibold">Dati dell&apos;attività</h2>
        <ModuloDati
          slug={slug}
          nome={a.nome}
          indirizzo={a.indirizzo ?? ""}
          telefono={a.telefono ?? ""}
        />
        <p className="text-sm text-zinc-500">
          Il link della pagina (/{a.slug}) non cambia, così quelli già condivisi funzionano.
        </p>
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Logo</h2>
        {archivioConfigurato() ? (
          <ModuloLogo slug={slug} presente={Boolean(a.logoUrl)} />
        ) : (
          <p className="text-sm text-amber-600">
            Il caricamento del logo non è ancora configurato.
          </p>
        )}
      </section>
    </>
  );
}

export default function PaginaDati(props: PageProps<"/agenda/[slug]/dati">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
