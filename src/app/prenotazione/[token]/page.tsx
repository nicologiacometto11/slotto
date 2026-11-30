// Pagina personale del cliente: vede, disdice o sposta la sua prenotazione.
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiPerToken } from "@/db/gestione";
import { leggiSessioni } from "@/db/gruppi";
import { leggiSlot } from "@/db/slot";
import { statoAbbonamento } from "@/lib/abbonamento";
import { giornoSettimana, oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { Testata } from "../../testata";
import { Modulo } from "./modulo";

// il link è personale: non deve finire nei motori di ricerca
export const metadata = { title: "La tua prenotazione", robots: { index: false } };

const data = (opzioni: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", ...opzioni });
const dataLunga = data({ weekday: "long", day: "numeric", month: "long" });
const dataBreve = data({ weekday: "short", day: "numeric", month: "short" });
const mezzogiorno = (giorno: string) => new Date(`${giorno}T12:00:00Z`);
const quando = (d: Date) =>
  `${dataLunga.format(mezzogiorno(oggiRoma(d)))} alle ${oraRoma(d)}`;
const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const scelta =
  "rounded-lg border border-zinc-300 px-3 py-2 text-center hover:border-teal-600 dark:border-zinc-700";

async function Contenuto({ params, searchParams }: PageProps<"/prenotazione/[token]">) {
  await connection();
  const { token } = await params;
  const query = await searchParams;
  const db = getDb();
  const adesso = new Date();
  const p = await leggiPerToken(db, token, adesso);
  if (!p) notFound();
  const { c, servizio } = p;
  const base = `/prenotazione/${token}`;
  const fatto = testo(query.fatto);
  const puoSpostare = servizio.attivo && statoAbbonamento(c.attivita, adesso).attivo;

  const riepilogo = (
    <>
      <Testata attivita={c.attivita} />
      {fatto === "spostata" && p.stato === "confermata" && (
        <p role="status" className="font-medium text-teal-600">
          Prenotazione spostata ✓
        </p>
      )}
      <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
        <p className={`font-semibold ${p.stato === "annullata" ? "line-through opacity-50" : ""}`}>
          {servizio.nome}
        </p>
        <p className="first-letter:uppercase">{quando(p.inizio)}</p>
        <p className="text-sm text-zinc-500">
          {p.nome}
          {p.nPartecipanti > 1 && ` · ${p.nPartecipanti} persone`}
        </p>
      </div>
    </>
  );
  const prenotaAncora = (
    <Link className="text-teal-600 underline" href={`/${c.attivita.slug}`}>
      Prenota di nuovo
    </Link>
  );

  if (!p.modificabile) {
    return (
      <>
        {riepilogo}
        <p role="status">
          {p.stato === "annullata"
            ? "Questa prenotazione è annullata."
            : p.inizio <= adesso || p.stato !== "confermata"
              ? "Questa prenotazione è già passata."
              : `Non si può più modificare online (serve un preavviso di ${c.attivita.preavvisoOre} ore). Contatta ${c.attivita.nome}${c.attivita.telefono ? ` al ${c.attivita.telefono}` : ""}.`}
        </p>
        {prenotaAncora}
      </>
    );
  }

  const disdetta = (
    <Modulo
      azione="disdici"
      campi={{ token }}
      testo="Disdici la prenotazione"
      conferma={`Disdire la prenotazione di ${quando(p.inizio)}?`}
    />
  );

  if (query.sposta === undefined || !puoSpostare) {
    return (
      <>
        {riepilogo}
        {puoSpostare && (
          <Link
            href={`${base}?sposta=1`}
            className="rounded-lg bg-teal-600 px-4 py-2 text-center font-medium text-white"
          >
            Sposta in un altro orario
          </Link>
        )}
        {disdetta}
        <p className="text-sm text-zinc-500">
          Puoi farlo fino a{" "}
          {c.attivita.preavvisoOre
            ? `${c.attivita.preavvisoOre} ore prima`
            : "quando inizia"}
          . Conserva questo link.
        </p>
      </>
    );
  }

  const indietro = (
    <Link className="text-sm text-teal-600 underline" href={base}>
      ← Lascia com&apos;è
    </Link>
  );
  const primaUtile = new Date(adesso.getTime() + servizio.anticipoMinimoMinuti * 60_000);

  if (servizio.capienzaMax > 1) {
    const date = (
      await leggiSessioni(db, c, primaUtile, new Date(adesso.getTime() + 200 * 86_400_000))
    ).filter(
      (d) =>
        d.servizio.id === servizio.id &&
        d.id !== p.appuntamentoId &&
        d.posti >= p.nPartecipanti,
    );
    return (
      <>
        {riepilogo}
        {indietro}
        <h2 className="font-semibold">Scegli la nuova data</h2>
        {!date.length && <p>Non ci sono altre date con abbastanza posti.</p>}
        {date.slice(0, 20).map((d) => (
          <Modulo
            key={d.id}
            azione="sposta"
            campi={{ token, data: d.id }}
            testo={quando(d.inizio)}
            conferma={`Spostare la prenotazione a ${quando(d.inizio)}?`}
          />
        ))}
      </>
    );
  }

  const oggi = oggiRoma(adesso);
  const aperti = Array.from({ length: 14 }, (_, i) =>
    new Date(mezzogiorno(oggi).getTime() + i * 86_400_000).toISOString().slice(0, 10),
  ).filter((g) =>
    c.orari.some((o) => o.risorsaId === null && o.giornoSettimana === giornoSettimana(g)),
  );
  const chiesto = testo(query.giorno);
  const attuale = oggiRoma(p.inizio);
  const giorno =
    chiesto && validaGiorno(chiesto)
      ? chiesto
      : aperti.includes(attuale)
        ? attuale
        : (aperti[0] ?? oggi);
  const slot = (
    await leggiSlot(db, c, servizio.id, giorno, adesso, p.appuntamentoId)
  ).filter((s) => s.inizio.getTime() !== p.inizio.getTime());
  const nuovo = slot.find((s) => s.inizio.toISOString() === testo(query.ora));
  const qui = `${base}?sposta=1&giorno=${giorno}`;

  return (
    <>
      {riepilogo}
      {indietro}
      <h2 className="font-semibold">Scegli il nuovo orario</h2>
      <nav aria-label="Giorni" className="grid grid-cols-3 gap-2 text-sm">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${base}?sposta=1&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            className={`${scelta} ${g === giorno ? "border-teal-600 bg-teal-600 text-white" : ""}`}
          >
            {dataBreve.format(mezzogiorno(g))}
          </Link>
        ))}
      </nav>
      {!slot.length ? (
        <p>Nessun orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 font-mono">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${qui}&ora=${s.inizio.toISOString()}`}
              className={`${scelta} ${s === nuovo ? "border-teal-600 bg-teal-600 text-white" : ""}`}
            >
              {oraRoma(s.inizio)}
            </Link>
          ))}
        </div>
      )}
      {nuovo && (
        <Modulo
          key={nuovo.inizio.toISOString()}
          azione="sposta"
          campi={{ token, inizio: nuovo.inizio.toISOString() }}
          testo={`Sposta alle ${oraRoma(nuovo.inizio)}`}
          conferma={`Spostare la prenotazione a ${quando(nuovo.inizio)}?`}
        />
      )}
    </>
  );
}

export default function PaginaPrenotazione(props: PageProps<"/prenotazione/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
