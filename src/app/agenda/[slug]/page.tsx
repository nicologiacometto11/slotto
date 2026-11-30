// Agenda del titolare: vista del giorno o della settimana.
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { type Azione, leggiAgenda } from "@/db/agenda";
import { leggiConfigurazione } from "@/db/configurazione";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import { aggiungiGiorni, lunedi, oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { esci } from "../../accedi/azioni";
import { cambia } from "./azioni";
import { LinkPubblico } from "./link-pubblico";
import { Pulsante } from "./pulsante";

type Voce = Awaited<ReturnType<typeof leggiAgenda>>[number];

const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const nomeGiorno = (g: string) => dataLunga.format(new Date(`${g}T12:00:00Z`));

const linguetta = (attiva: boolean) =>
  `rounded-lg border px-3 py-1 text-sm ${
    attiva
      ? "border-teal-600 bg-teal-600 text-white"
      : "border-zinc-300 dark:border-zinc-700"
  }`;

function Azioni({ slug, voce, adesso }: { slug: string; voce: Voce; adesso: Date }) {
  const modulo = (azione: Azione, testo: string, classe: string, conferma?: string) => (
    <form action={cambia}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="id" value={voce.id} />
      <input type="hidden" name="azione" value={azione} />
      <Pulsante testo={testo} classe={classe} conferma={conferma} />
    </form>
  );

  if (voce.stato === "no_show")
    return modulo("presente", "Correggi: era presente", "text-teal-600");
  if (voce.stato !== "confermata") return null;
  return (
    <div className="flex gap-4">
      {voce.inizio <= adesso && modulo("assente", "Non si è presentato", "text-amber-600")}
      {modulo(
        "annulla",
        "Annulla",
        "text-red-600",
        `Annullare la prenotazione di ${voce.cliente} alle ${oraRoma(voce.inizio)}? L'orario torna libero.`,
      )}
    </div>
  );
}

function Abbonamento({ stato }: { stato: ReturnType<typeof statoAbbonamento> }) {
  const scadenza = nomeGiorno(oggiRoma(stato.fino));
  if (stato.tipo === "prova")
    return (
      <p className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800 dark:bg-teal-950 dark:text-teal-200">
        Prova gratuita fino a {scadenza}.
      </p>
    );
  if (stato.tipo === "scaduto")
    return (
      <p
        role="alert"
        className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        Abbonamento scaduto: la pagina pubblica non accetta prenotazioni. I tuoi dati restano
        qui. Contatta Slotto per attivarlo.
      </p>
    );
  return null;
}

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  if (!(await attivitaSeAccessibile(db, utente, slug))) notFound();
  const c = (await leggiConfigurazione(db, slug))!;

  const adesso = new Date();
  // l'indirizzo con cui è stato raggiunto Slotto (computer o dominio online)
  const richiesta = await headers();
  const origine = `${richiesta.get("x-forwarded-proto") ?? "http"}://${richiesta.get("host")}`;
  const oggi = oggiRoma(adesso);
  const settimana = query.vista === "settimana";
  const giorno =
    typeof query.giorno === "string" && validaGiorno(query.giorno) ? query.giorno : oggi;
  const da = settimana ? lunedi(giorno) : giorno;
  const quanti = settimana ? 7 : 1;
  const voci = await leggiAgenda(db, c, da, aggiungiGiorni(da, quanti));
  const giorni = Array.from({ length: quanti }, (_, i) => aggiungiGiorni(da, i));
  const link = (g: string, vista = settimana) =>
    `/agenda/${slug}?giorno=${g}${vista ? "&vista=settimana" : ""}`;

  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="flex-1 text-2xl font-bold">{c.attivita.nome}</h1>
        <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}/impostazioni`}>
          Persone e cose
        </Link>
        <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}/orari`}>
          Orari
        </Link>
        <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}/servizi`}>
          Servizi
        </Link>
        <form action={esci}>
          <button className="text-sm text-zinc-500 underline">Esci</button>
        </form>
      </header>

      <Abbonamento stato={statoAbbonamento(c.attivita, adesso)} />
      <LinkPubblico indirizzo={`${origine}/${slug}`} nome={c.attivita.nome} />
      {(!c.tipi.some((t) => t.risorse.length) || !c.orari.length || !c.servizi.length) && (
        <div className="rounded-2xl border border-teal-600 p-4 text-sm">
          <p className="font-medium">Per ricevere prenotazioni completa questi passi:</p>
          <ol className="list-decimal pl-5">
            {[
              ["impostazioni", "Persone e cose", c.tipi.some((t) => t.risorse.length)],
              ["orari", "Orari di apertura", c.orari.length > 0],
              ["servizi", "Servizi", c.servizi.length > 0],
            ].map(([pagina, nome, fatto]) => (
              <li key={String(pagina)}>
                <Link className="text-teal-600 underline" href={`/agenda/${slug}/${pagina}`}>
                  {nome}
                </Link>
                {fatto && " ✓"}
              </li>
            ))}
          </ol>
        </div>
      )}

      <Link
        href={`/agenda/${slug}/prenota?giorno=${giorno}`}
        className="self-start rounded-lg bg-teal-600 px-4 py-2 font-medium text-white"
      >
        + Nuova prenotazione
      </Link>

      <nav className="flex flex-wrap gap-2">
        <Link href={link(giorno, false)} className={linguetta(!settimana)}>
          Giorno
        </Link>
        <Link href={link(giorno, true)} className={linguetta(settimana)}>
          Settimana
        </Link>
        <span className="flex-1" />
        <Link href={link(aggiungiGiorni(giorno, -quanti))} className={linguetta(false)} aria-label="Indietro">
          ←
        </Link>
        <Link href={link(oggi)} className={linguetta(false)}>
          Oggi
        </Link>
        <Link href={link(aggiungiGiorni(giorno, quanti))} className={linguetta(false)} aria-label="Avanti">
          →
        </Link>
      </nav>

      {giorni.map((g) => {
        const delGiorno = voci.filter((v) => oggiRoma(v.inizio) === g);
        return (
          <section key={g}>
            <h2 className="border-b border-zinc-300 pb-1 font-semibold first-letter:uppercase dark:border-zinc-700">
              {nomeGiorno(g)}
            </h2>
            {!delGiorno.length && (
              <p className="py-2 text-sm text-zinc-500">Nessuna prenotazione.</p>
            )}
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {delGiorno.map((v) => (
                <li key={v.id} className="flex gap-4 py-3">
                  <div className="font-mono">
                    <p className="font-medium">{oraRoma(v.inizio)}</p>
                    <p className="text-sm text-zinc-500">{oraRoma(v.fine)}</p>
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <div className={v.stato === "annullata" ? "line-through opacity-50" : ""}>
                      <p className="font-medium">
                        {v.cliente}
                        {v.nPartecipanti > 1 && ` (${v.nPartecipanti} persone)`}
                      </p>
                      <p className="text-sm text-zinc-500">
                        {v.servizio} · {v.risorse.join(", ")}
                      </p>
                      <p className="text-sm">
                        {v.telefono && (
                          <a href={`tel:${v.telefono}`} className="text-teal-600 underline">
                            {v.telefono}
                          </a>
                        )}
                        {v.email && ` · ${v.email}`}
                      </p>
                      {v.note && <p className="text-sm italic">“{v.note}”</p>}
                    </div>
                    {v.stato === "annullata" && <p className="text-sm text-red-600">Annullata</p>}
                    {v.stato === "no_show" && (
                      <p className="text-sm text-amber-600">Non si è presentato</p>
                    )}
                    <Azioni slug={slug} voce={v} adesso={adesso} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

export default function PaginaAgenda(props: PageProps<"/agenda/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-5 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
