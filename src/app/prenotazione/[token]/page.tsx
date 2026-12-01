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
import { AggiungiAlCalendario } from "../../calendario";
import { InAttesa } from "../../richieste";
import { PaginaCliente } from "../../testata";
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
      {fatto === "spostata" && p.stato === "confermata" && (
        <p role="status" className="rounded-xl bg-blu-lieve px-4 py-3 font-semibold text-blu-testo">
          Prenotazione spostata ✓
        </p>
      )}
      {p.stato === "in_attesa" && p.inizio > adesso && <InAttesa spostata={fatto === "spostata"} />}
      <h2 className="text-xl font-bold tracking-tight">La tua prenotazione</h2>
      <div className="carta border-l-6 !border-l-arancio">
        <p className={`text-lg font-semibold ${p.stato === "annullata" ? "line-through opacity-60" : ""}`}>
          {servizio.nome}
        </p>
        <p className="first-letter:uppercase">{quando(p.inizio)}</p>
        <p className="text-tenue">
          {p.nome}
          {p.nPartecipanti > 1 && ` · ${p.nPartecipanti} persone`}
        </p>
      </div>
    </>
  );
  const calendario = p.stato === "confermata" && p.fine > adesso && (
    <AggiungiAlCalendario file={`${base}/calendario`} google={`${base}/calendario?google`} />
  );
  const prenotaAncora = (
    <Link className="bottone" href={`/${c.attivita.slug}`}>
      Prenota di nuovo
    </Link>
  );

  if (!p.modificabile) {
    return (
      <PaginaCliente attivita={c.attivita}>
        {riepilogo}
        <p role="status">
          {p.rifiutataIl
            ? `${c.attivita.nome} non ha potuto accettare la richiesta.`
            : p.scadutaIl || (p.stato === "in_attesa" && p.inizio <= adesso)
              ? "La richiesta è scaduta senza conferma."
              : p.stato === "annullata"
            ? "Questa prenotazione è annullata."
            : p.inizio <= adesso || p.stato !== "confermata"
              ? "Questa prenotazione è già passata."
              : `Non si può più modificare online (serve un preavviso di ${c.attivita.preavvisoOre} ore). Contatta ${c.attivita.nome}${c.attivita.telefono ? ` al ${c.attivita.telefono}` : ""}.`}
        </p>
        {calendario}
        {prenotaAncora}
      </PaginaCliente>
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
      <PaginaCliente attivita={c.attivita}>
        {riepilogo}
        {calendario}
        {puoSpostare && (
          <Link
            href={`${base}?sposta=1`}
            className="bottone"
          >
            Sposta in un altro orario
          </Link>
        )}
        {disdetta}
        <p className="text-center text-sm text-tenue">
          Puoi farlo fino a{" "}
          {p.stato === "confermata" && c.attivita.preavvisoOre
            ? `${c.attivita.preavvisoOre} ore prima`
            : "quando inizia"}
          . Conserva questo link.
        </p>
      </PaginaCliente>
    );
  }

  // cosa succede spostando, se l'attività conferma a mano
  const avvertenza =
    c.attivita.confermaManuale || p.stato === "in_attesa"
      ? " Il nuovo orario dovrà essere confermato."
      : "";
  const indietro = (
    <Link className="torna self-start" href={base}>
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
      <PaginaCliente attivita={c.attivita}>
        {riepilogo}
        {indietro}
        <h2 className="text-xl font-bold tracking-tight">Scegli la nuova data</h2>
        {!date.length && <p>Non ci sono altre date con abbastanza posti.</p>}
        {date.slice(0, 20).map((d) => (
          <Modulo
            key={d.id}
            azione="sposta"
            campi={{ token, data: d.id }}
            testo={quando(d.inizio)}
            conferma={`Spostare la prenotazione a ${quando(d.inizio)}?${avvertenza}`}
          />
        ))}
      </PaginaCliente>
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
    <PaginaCliente attivita={c.attivita}>
      {riepilogo}
      {indietro}
      <h2 className="text-xl font-bold tracking-tight">Scegli il nuovo orario</h2>
      <nav aria-label="Giorni" className="grid grid-cols-3 gap-2 text-sm">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${base}?sposta=1&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            className={`scelta text-center font-semibold ${g === giorno ? "scelta-attiva" : ""}`}
          >
            {dataBreve.format(mezzogiorno(g))}
          </Link>
        ))}
      </nav>
      {!slot.length ? (
        <p>Nessun orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${qui}&ora=${s.inizio.toISOString()}`}
              className={`scelta text-center text-lg font-semibold tabular-nums ${s === nuovo ? "scelta-attiva" : ""}`}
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
          conferma={`Spostare la prenotazione a ${quando(nuovo.inizio)}?${avvertenza}`}
        />
      )}
    </PaginaCliente>
  );
}

export default function PaginaPrenotazione(props: PageProps<"/prenotazione/[token]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
