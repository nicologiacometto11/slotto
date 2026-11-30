// Pagina pubblica di prenotazione: servizio → giorno e ora → dati → conferma.
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiConfigurazione } from "@/db/configurazione";
import { leggiSessioni } from "@/db/gruppi";
import { leggiSlot } from "@/db/slot";
import { statoAbbonamento } from "@/lib/abbonamento";
import { giornoSettimana, oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { Testata } from "../testata";
import { Modulo } from "./modulo";

const GIORNI_PROPOSTI = 14;
const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const dataBreve = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const mezzogiorno = (giorno: string) => new Date(`${giorno}T12:00:00Z`);
const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const scelta =
  "rounded-lg border border-zinc-300 px-3 py-2 text-center hover:border-teal-600 dark:border-zinc-700";

async function Prenotazione({ params, searchParams }: PageProps<"/[slug]">) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  const c = await leggiConfigurazione(db, slug);
  if (!c) notFound();

  const titolo = <Testata attivita={c.attivita} />;
  if (!statoAbbonamento(c.attivita, new Date()).attivo) {
    return (
      <>
        {titolo}
        <p>Le prenotazioni online non sono al momento disponibili. Contatta l&apos;attività.</p>
      </>
    );
  }

  const prenotabili = c.servizi.filter((s) => s.attivo);
  const servizio = prenotabili.find((s) => s.id === testo(query.servizio));

  if (!servizio) {
    return (
      <>
        {titolo}
        <h2 className="font-semibold">Cosa vuoi prenotare?</h2>
        {!prenotabili.length && <p>Al momento non ci sono servizi prenotabili online.</p>}
        {prenotabili.map((s) => (
          <Link key={s.id} href={`/${slug}?servizio=${s.id}`} className={scelta}>
            <span className="block font-medium">{s.nome}</span>
            <span className="text-sm text-zinc-500">
              {s.capienzaMax > 1 && "Di gruppo · "}
              {s.durataMinuti} min
              {s.prezzoCentesimi !== null && ` · ${euro.format(s.prezzoCentesimi / 100)}`}
            </span>
          </Link>
        ))}
      </>
    );
  }

  const adesso = new Date();

  if (servizio.capienzaMax > 1) {
    const primaUtile = new Date(adesso.getTime() + servizio.anticipoMinimoMinuti * 60_000);
    const sue = (
      await leggiSessioni(db, c, primaUtile, new Date(adesso.getTime() + 200 * 86_400_000))
    ).filter((d) => d.servizio.id === servizio.id && !d.annullata);
    const chiesta = testo(query.data);
    const data = sue.find((d) => d.id === chiesta);
    const quando = (d: (typeof sue)[number]) =>
      `${dataLunga.format(mezzogiorno(oggiRoma(d.inizio)))} alle ${oraRoma(d.inizio)}`;
    const elenco = `/${slug}?servizio=${servizio.id}`;

    if (chiesta) {
      return (
        <>
          {titolo}
          <Link className="text-sm text-teal-600 underline" href={elenco}>
            ← Cambia data
          </Link>
          <Modulo
            key={chiesta}
            slug={slug}
            data={chiesta}
            posti={data?.posti ?? 0}
            riepilogo={data ? `${servizio.nome} · ${quando(data)}` : servizio.nome}
            disponibile={Boolean(data && data.posti > 0)}
            ritorno={elenco}
          />
        </>
      );
    }

    return (
      <>
        {titolo}
        <Link className="text-sm text-teal-600 underline" href={`/${slug}`}>
          ← Cambia servizio
        </Link>
        <h2 className="font-semibold">{servizio.nome}: scegli una data</h2>
        {!sue.length && <p>Al momento non ci sono date in programma.</p>}
        {sue.slice(0, 20).map((d) => {
          const contenuto = (
            <>
              <span className="block font-medium first-letter:uppercase">{quando(d)}</span>
              <span className="text-sm text-zinc-500">
                {d.posti === 0 ? "Completo" : d.posti === 1 ? "1 posto libero" : `${d.posti} posti liberi`}
              </span>
            </>
          );
          return d.posti > 0 ? (
            <Link key={d.id} href={`${elenco}&data=${d.id}`} className={scelta}>
              {contenuto}
            </Link>
          ) : (
            <div key={d.id} className={`${scelta} opacity-50 hover:border-zinc-300`}>
              {contenuto}
            </div>
          );
        })}
      </>
    );
  }

  const oggi = oggiRoma(adesso);
  // prossimi giorni in cui l'attività è aperta
  const aperti = Array.from({ length: GIORNI_PROPOSTI }, (_, i) =>
    new Date(mezzogiorno(oggi).getTime() + i * 86_400_000).toISOString().slice(0, 10),
  ).filter((g) =>
    c.orari.some((o) => o.risorsaId === null && o.giornoSettimana === giornoSettimana(g)),
  );
  const chiesto = testo(query.giorno);
  const giorno = chiesto && validaGiorno(chiesto) ? chiesto : (aperti[0] ?? oggi);
  const slot = await leggiSlot(db, c, servizio.id, giorno, adesso);
  const base = `/${slug}?servizio=${servizio.id}`;
  const ritorno = `${base}&giorno=${giorno}`;
  const ora = testo(query.ora);
  const inizio = ora ? new Date(ora) : null;

  if (inizio && !Number.isNaN(inizio.getTime())) {
    return (
      <>
        {titolo}
        <Link className="text-sm text-teal-600 underline" href={ritorno}>
          ← Cambia orario
        </Link>
        <Modulo
          key={`${servizio.id}-${inizio.toISOString()}`}
          slug={slug}
          servizio={servizio.id}
          inizio={inizio.toISOString()}
          riepilogo={`${servizio.nome} · ${dataLunga.format(mezzogiorno(oggiRoma(inizio)))} alle ${oraRoma(inizio)}`}
          disponibile={slot.some((s) => s.inizio.getTime() === inizio.getTime())}
          ritorno={ritorno}
        />
      </>
    );
  }

  return (
    <>
      {titolo}
      <Link className="text-sm text-teal-600 underline" href={`/${slug}`}>
        ← Cambia servizio
      </Link>
      <h2 className="font-semibold">{servizio.nome}: quando?</h2>
      <nav aria-label="Giorni" className="grid grid-cols-3 gap-2 text-sm">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${base}&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            className={`${scelta} ${g === giorno ? "border-teal-600 bg-teal-600 text-white dark:border-teal-600" : ""}`}
          >
            {dataBreve.format(mezzogiorno(g))}
          </Link>
        ))}
      </nav>
      <h3 className="font-medium first-letter:uppercase">
        {dataLunga.format(mezzogiorno(giorno))}
      </h3>
      {!slot.length ? (
        <p>Nessun orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 font-mono">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${ritorno}&ora=${s.inizio.toISOString()}`}
              className={scelta}
            >
              {oraRoma(s.inizio)}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function PaginaPubblica(props: PageProps<"/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Prenotazione {...props} />
      </Suspense>
    </main>
  );
}
