// Agenda del titolare: vista del giorno o della settimana.
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { type Azione, leggiAgenda } from "@/db/agenda";
import { leggiConfigurazione } from "@/db/configurazione";
import { leggiSessioni } from "@/db/gruppi";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import {
  aggiungiGiorni,
  lunedi,
  oggiRoma,
  oraRoma,
  romaInUtc,
  validaGiorno,
} from "@/lib/tempo";
import { CopiaLink } from "../../copia-link";
import { esci } from "../../accedi/azioni";
import { annullaData, cambia } from "./azioni";
import { Modulo } from "./impostazioni/modulo";
import { LinkPubblico } from "./link-pubblico";
import { Pulsante } from "./pulsante";

type Voce = Awaited<ReturnType<typeof leggiAgenda>>[number];
type Data = Awaited<ReturnType<typeof leggiSessioni>>[number];

const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const nomeGiorno = (g: string) => dataLunga.format(new Date(`${g}T12:00:00Z`));

const quandoFu = (d: Date) => `${nomeGiorno(oggiRoma(d))} alle ${oraRoma(d)}`;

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

function Prenotato(props: { slug: string; voce: Voce; adesso: Date; servizio?: boolean }) {
  const { voce: v, servizio = true } = props;
  return (
    <div className="flex flex-col gap-1">
      <div className={v.stato === "annullata" ? "line-through opacity-50" : ""}>
        <p className="font-medium">
          {v.cliente}
          {v.nPartecipanti > 1 && ` (${v.nPartecipanti} persone)`}
        </p>
        <p className="text-sm text-zinc-500">
          {[servizio && v.servizio, v.risorse.join(", ")].filter(Boolean).join(" · ")}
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
      {v.stato === "annullata" && (
        <p className="text-sm text-red-600">
          {v.disdettaClienteIl ? `Disdetta dal cliente il ${quandoFu(v.disdettaClienteIl)}` : "Annullata"}
        </p>
      )}
      {v.stato === "confermata" && v.spostataClienteIl && (
        <p className="text-sm text-amber-600">
          Spostata dal cliente il {quandoFu(v.spostataClienteIl)}
        </p>
      )}
      {v.stato === "no_show" && <p className="text-sm text-amber-600">Non si è presentato</p>}
      <Azioni slug={props.slug} voce={v} adesso={props.adesso} />
      {v.stato === "confermata" && v.inizio > props.adesso && (
        <CopiaLink
          percorso={`/prenotazione/${v.token}`}
          testo="Copia link del cliente"
          classe="self-start text-sm text-teal-600 underline"
        />
      )}
    </div>
  );
}

function Gruppo(props: { slug: string; data: Data; iscritti: Voce[]; adesso: Date }) {
  const { slug, data: d, iscritti, adesso } = props;
  const futura = d.inizio > adesso;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-teal-600/50 p-3">
      <div>
        <p className={`font-semibold ${d.annullata ? "line-through opacity-50" : ""}`}>
          {d.servizio.nome} · gruppo
        </p>
        {d.risorse.length > 0 && (
          <p className="text-sm text-zinc-500">{d.risorse.join(", ")}</p>
        )}
        {d.annullata ? (
          <p className="text-sm text-red-600">Data annullata: avvisa gli iscritti.</p>
        ) : (
          <p className="text-sm">
            {d.iscritti} / {d.servizio.capienzaMax} iscritti
            {futura && !d.bloccata && ` · ${d.posti} posti liberi`}
          </p>
        )}
        {d.bloccata && futura && (
          <p className="text-sm text-amber-600">
            C&apos;è una chiusura o chi la tiene non è disponibile: non accetta iscrizioni.
          </p>
        )}
      </div>

      {iscritti.length > 0 && (
        <ul className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {iscritti.map((v) => (
            <li key={v.id} className="py-2">
              <Prenotato slug={slug} voce={v} adesso={adesso} servizio={false} />
            </li>
          ))}
        </ul>
      )}

      {futura && !d.annullata && (
        <div className="flex flex-wrap gap-4 text-sm">
          {d.posti > 0 && (
            <Link
              className="text-teal-600 underline"
              href={`/agenda/${slug}/prenota?servizio=${d.servizio.id}&giorno=${oggiRoma(d.inizio)}&data=${d.id}`}
            >
              Iscrivi qualcuno
            </Link>
          )}
          <form action={annullaData}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="id" value={d.id} />
            <Pulsante
              testo="Annulla questa data"
              classe="text-red-600"
              conferma={
                d.iscritti
                  ? `Annullare la data del ${nomeGiorno(oggiRoma(d.inizio))} alle ${oraRoma(d.inizio)}? Ci sono ${d.iscritti} iscritti da avvisare.`
                  : `Togliere la data del ${nomeGiorno(oggiRoma(d.inizio))} alle ${oraRoma(d.inizio)}?`
              }
            />
          </form>
        </div>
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
  const accesso = await attivitaSeAccessibile(db, utente, slug);
  if (!accesso) notFound();
  const titolare = accesso.ruolo === "titolare";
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
  const date = await leggiSessioni(
    db,
    c,
    romaInUtc(da, "00:00")!,
    romaInUtc(aggiungiGiorni(da, quanti), "00:00")!,
  );
  const giorni = Array.from({ length: quanti }, (_, i) => aggiungiGiorni(da, i));
  // prenotazioni singole e date di gruppo, in ordine di orario
  const righe = [
    ...voci
      .filter((v) => !date.some((d) => d.id === v.appuntamentoId))
      .map((voce) => ({ inizio: voce.inizio, fine: voce.fine, voce, data: null })),
    ...date.map((data) => ({ inizio: data.inizio, fine: data.fine, voce: null, data })),
  ].sort((a, b) => a.inizio.getTime() - b.inizio.getTime());
  const link = (g: string, vista = settimana) =>
    `/agenda/${slug}?giorno=${g}${vista ? "&vista=settimana" : ""}`;

  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="flex-1 text-2xl font-bold">{c.attivita.nome}</h1>
        {(
          [
            ["dati", "Dati attività"],
            ["impostazioni", "Persone e cose"],
            ["orari", titolare ? "Orari" : "Orari e chiusure"],
            ["servizi", "Servizi"],
            ["accessi", "Collaboratori (facoltativo)"],
          ] as const
        )
          .filter(([pagina]) => titolare || pagina === "orari")
          .map(([pagina, nome]) => (
            <Link
              key={pagina}
              className="text-sm text-teal-600 underline"
              href={`/agenda/${slug}/${pagina}`}
            >
              {nome}
            </Link>
          ))}
        <form action={esci}>
          <button className="text-sm text-zinc-500 underline">Esci</button>
        </form>
      </header>

      <Abbonamento stato={statoAbbonamento(c.attivita, adesso)} />
      <LinkPubblico indirizzo={`${origine}/${slug}`} nome={c.attivita.nome} />
      {titolare && <details className="text-sm">
        <summary className="cursor-pointer text-zinc-500">
          I clienti possono disdire o spostare fino a {c.attivita.preavvisoOre} ore prima ·
          Modifica
        </summary>
        <Modulo
          slug={slug}
          operazione="preavviso"
          conserva="sempre"
          classe="mt-2 flex flex-wrap items-center gap-2"
        >
          <label className="flex items-center gap-2">
            Ore di preavviso (0 = fino all&apos;inizio)
            <input
              key={c.attivita.preavvisoOre}
              type="number"
              name="ore"
              min={0}
              max={720}
              required
              defaultValue={c.attivita.preavvisoOre}
              className="w-24 rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700"
            />
          </label>
          <button className="rounded-lg bg-teal-600 px-3 py-1.5 font-medium text-white">
            Salva
          </button>
        </Modulo>
      </details>}
      {titolare && (!c.tipi.some((t) => t.risorse.length) || !c.orari.length || !c.servizi.length) && (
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

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/agenda/${slug}/prenota?giorno=${giorno}`}
          className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white"
        >
          + Nuova prenotazione
        </Link>
        {c.servizi.some((s) => s.attivo && s.capienzaMax > 1) && (
          <Link
            href={`/agenda/${slug}/gruppi?giorno=${giorno}`}
            className="rounded-lg border border-teal-600 px-4 py-2 font-medium text-teal-600"
          >
            + Date di gruppo
          </Link>
        )}
      </div>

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
        const delGiorno = righe.filter((r) => oggiRoma(r.inizio) === g);
        return (
          <section key={g}>
            <h2 className="border-b border-zinc-300 pb-1 font-semibold first-letter:uppercase dark:border-zinc-700">
              {nomeGiorno(g)}
            </h2>
            {!delGiorno.length && (
              <p className="py-2 text-sm text-zinc-500">Nessuna prenotazione.</p>
            )}
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {delGiorno.map((r) => (
                <li key={r.voce?.id ?? r.data!.id} className="flex gap-4 py-3">
                  <div className="font-mono">
                    <p className="font-medium">{oraRoma(r.inizio)}</p>
                    <p className="text-sm text-zinc-500">{oraRoma(r.fine)}</p>
                  </div>
                  <div className="flex-1">
                    {r.voce ? (
                      <Prenotato slug={slug} voce={r.voce} adesso={adesso} />
                    ) : (
                      <Gruppo
                        slug={slug}
                        data={r.data!}
                        iscritti={voci.filter((v) => v.appuntamentoId === r.data!.id)}
                        adesso={adesso}
                      />
                    )}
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
