// Pagina pubblica di prenotazione: servizio → giorno e ora → dati → conferma.
import type { Metadata } from "next";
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
import { PaginaCliente } from "../testata";
import { Modulo } from "./modulo";

const GIORNI_PROPOSTI = 14;
const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const mezzogiorno = (giorno: string) => new Date(`${giorno}T12:00:00Z`);
const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const titoletto = "text-xl font-bold tracking-tight";
const giornoBreve = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "short" });
const meseBreve = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", month: "short" });

/** Le tre tappe: servizio, quando, dati. */
function Passi({ passo }: { passo: 1 | 2 | 3 }) {
  return (
    <div role="img" aria-label={`Passo ${passo} di 3`} className="flex gap-1.5">
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={`h-1.5 flex-1 rounded-full ${n <= passo ? "bg-arancio" : "bg-linea"}`}
        />
      ))}
    </div>
  );
}

/** Titolo della pagina e dell'anteprima condivisa: il nome dell'attività. */
export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const c = await leggiConfigurazione(getDb(), slug);
  if (!c) return {};
  return {
    title: `Prenota da ${c.attivita.nome}`,
    description: `Scegli servizio, giorno e ora: prenoti online da ${c.attivita.nome}.`,
  };
}

async function Prenotazione({ params, searchParams }: PageProps<"/[slug]">) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  const c = await leggiConfigurazione(db, slug);
  if (!c) notFound();

  if (!statoAbbonamento(c.attivita, new Date()).attivo) {
    return (
      <PaginaCliente attivita={c.attivita}>
        <p>Le prenotazioni online non sono al momento disponibili. Contatta l&apos;attività.</p>
      </PaginaCliente>
    );
  }

  const prenotabili = c.servizi.filter((s) => s.attivo);
  const servizio = prenotabili.find((s) => s.id === testo(query.servizio));

  if (!servizio) {
    return (
      <PaginaCliente attivita={c.attivita}>
        <Passi passo={1} />
        <h2 className={titoletto}>Cosa vuoi prenotare?</h2>
        {!prenotabili.length && <p>Al momento non ci sono servizi prenotabili online.</p>}
        {prenotabili.map((s) => (
          <Link
            key={s.id}
            href={`/${slug}?servizio=${s.id}`}
            className="scelta flex items-center justify-between gap-3"
          >
            <span>
              <span className="block text-lg font-semibold">{s.nome}</span>
              <span className="text-sm text-tenue">
                {s.capienzaMax > 1 && "Di gruppo · "}
                {s.durataMinuti} min
                {s.prezzoCentesimi !== null && ` · ${euro.format(s.prezzoCentesimi / 100)}`}
              </span>
            </span>
            <span aria-hidden className="text-2xl text-arancio">
              ›
            </span>
          </Link>
        ))}
      </PaginaCliente>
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
        <PaginaCliente attivita={c.attivita}>
          <Passi passo={3} />
          <Link className="collegamento self-start" href={elenco}>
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
        </PaginaCliente>
      );
    }

    return (
      <PaginaCliente attivita={c.attivita}>
        <Passi passo={2} />
        <Link className="collegamento self-start" href={`/${slug}`}>
          ← Cambia servizio
        </Link>
        <h2 className={titoletto}>{servizio.nome}: scegli una data</h2>
        {!sue.length && <p>Al momento non ci sono date in programma.</p>}
        {sue.slice(0, 20).map((d) => {
          const contenuto = (
            <>
              <span className="block text-lg font-semibold first-letter:uppercase">
                {quando(d)}
              </span>
              <span className={`text-sm ${d.posti === 1 ? "font-semibold text-avviso" : "text-tenue"}`}>
                {d.posti === 0
                  ? "Completo"
                  : d.posti === 1
                    ? "Ultimo posto"
                    : `${d.posti} posti liberi`}
              </span>
            </>
          );
          return d.posti > 0 ? (
            <Link key={d.id} href={`${elenco}&data=${d.id}`} className="scelta">
              {contenuto}
            </Link>
          ) : (
            <div key={d.id} className="carta opacity-60">
              {contenuto}
            </div>
          );
        })}
      </PaginaCliente>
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
      <PaginaCliente attivita={c.attivita}>
        <Passi passo={3} />
        <Link className="collegamento self-start" href={ritorno}>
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
      </PaginaCliente>
    );
  }

  const parti = [
    { nome: "Mattina", orari: slot.filter((s) => oraRoma(s.inizio) < "13:00") },
    { nome: "Pomeriggio", orari: slot.filter((s) => oraRoma(s.inizio) >= "13:00") },
  ].filter((p) => p.orari.length);

  return (
    <PaginaCliente attivita={c.attivita}>
      <Passi passo={2} />
      <Link className="collegamento self-start" href={`/${slug}`}>
        ← Cambia servizio
      </Link>
      <div>
        <h2 className={titoletto}>Quando vuoi venire?</h2>
        <p className="text-tenue">
          {servizio.nome} · {servizio.durataMinuti} min
          {servizio.prezzoCentesimi !== null &&
            ` · ${euro.format(servizio.prezzoCentesimi / 100)}`}
        </p>
      </div>
      <nav aria-label="Giorni" className="grid grid-cols-5 gap-2">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${base}&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            aria-label={dataLunga.format(mezzogiorno(g))}
            className={`scelta flex flex-col items-center !px-1 !py-2 leading-tight ${
              g === giorno ? "scelta-attiva" : ""
            }`}
          >
            <span className="text-xs">{giornoBreve.format(mezzogiorno(g))}</span>
            <span className="text-xl font-bold">{Number(g.slice(8))}</span>
            <span className="text-xs">{meseBreve.format(mezzogiorno(g))}</span>
          </Link>
        ))}
      </nav>
      <h3 className="text-lg font-bold first-letter:uppercase">
        {dataLunga.format(mezzogiorno(giorno))}
      </h3>
      {!slot.length && <p>Nessun orario libero in questo giorno.</p>}
      {parti.map((p) => (
        <section key={p.nome} className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold text-tenue">{p.nome}</h4>
          <div className="grid grid-cols-3 gap-2">
            {p.orari.map((s) => (
              <Link
                key={s.inizio.toISOString()}
                href={`${ritorno}&ora=${s.inizio.toISOString()}`}
                className="scelta text-center text-lg font-semibold tabular-nums"
              >
                {oraRoma(s.inizio)}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </PaginaCliente>
  );
}

export default function PaginaPubblica(props: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Prenotazione {...props} />
    </Suspense>
  );
}
