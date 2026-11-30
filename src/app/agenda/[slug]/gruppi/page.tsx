// Programmazione delle date di gruppo.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { MAX_SETTIMANE } from "@/db/gruppi";
import { leggiAmmesse } from "@/db/servizi";
import { candidate } from "@/lib/slot";
import { utenteCollegato } from "@/lib/sessione";
import { oggiRoma, validaGiorno } from "@/lib/tempo";
import { Modulo } from "./modulo";

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]/gruppi">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  if (!(await attivitaSeAccessibile(db, utente, slug))) notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const ammesse = await leggiAmmesse(db, c.attivita.id);
  const risorse = c.tipi.flatMap((t) => t.risorse);
  const oggi = oggiRoma(new Date());
  const giorno =
    typeof query.giorno === "string" && validaGiorno(query.giorno) && query.giorno >= oggi
      ? query.giorno
      : oggi;

  const servizi = c.servizi
    .filter((s) => s.attivo && s.capienzaMax > 1)
    .map((s) => ({
      id: s.id,
      nome: `${s.nome} (${s.durataMinuti} min, ${s.capienzaMax} posti)`,
      scelte: s.requisiti
        .filter((r) => r.per === "sessione")
        .flatMap((r) =>
          Array.from({ length: r.quantita }, (_, i) => ({
            etichetta: r.tipo.nomeSingolare + (r.quantita > 1 ? ` ${i + 1}` : ""),
            opzioni: candidate(risorse, ammesse.get(s.id) ?? [], r.tipoId),
          })),
        ),
    }));

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}?giorno=${giorno}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Date di gruppo</h1>
      <p className="text-sm text-zinc-500">
        I clienti potranno iscriversi alle date che programmi qui, finché ci sono posti.
      </p>
      {servizi.length ? (
        <Modulo
          slug={slug}
          servizi={servizi}
          giorno={giorno}
          oggi={oggi}
          massimo={MAX_SETTIMANE}
        />
      ) : (
        <p>
          Prima crea un servizio di gruppo: in{" "}
          <Link className="text-teal-600 underline" href={`/agenda/${slug}/servizi`}>
            Servizi
          </Link>
          , nelle opzioni avanzate, metti più di 1 posto.
        </p>
      )}
    </>
  );
}

export default function PaginaGruppi(props: PageProps<"/agenda/[slug]/gruppi">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
