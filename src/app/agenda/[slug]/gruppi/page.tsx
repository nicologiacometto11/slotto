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
import { Pagina } from "../pagina";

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
    <Pagina titolo="Date di gruppo" attivita={c.attivita.nome}>
      <p className="text-sm text-tenue">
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
          <Link className="text-blu-testo underline" href={`/agenda/${slug}/servizi`}>
            Servizi
          </Link>
          , nelle opzioni avanzate, metti più di 1 posto.
        </p>
      )}
    </Pagina>
  );
}

export default function PaginaGruppi(props: PageProps<"/agenda/[slug]/gruppi">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
