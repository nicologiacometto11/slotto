// Spostare una prenotazione dall'agenda: stesso servizio, nuovo giorno e orario.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { daSpostare } from "@/db/gestione";
import { leggiSessioni } from "@/db/gruppi";
import { leggiSlot } from "@/db/slot";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import { oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { RiepilogoDaSpostare } from "../../../../spostamento";
import { Pagina } from "../../pagina";
import { Vuoto } from "../../vuoto";
import { Modulo } from "./modulo";

const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const nomeGiorno = (g: string) => dataLunga.format(new Date(`${g}T12:00:00Z`));
const quando = (d: Date) => `${nomeGiorno(oggiRoma(d))} alle ${oraRoma(d)}`;
const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]/sposta/[id]">) {
  const utente = await utenteCollegato();
  const { slug, id } = await params;
  const query = await searchParams;
  const db = getDb();
  const accesso = await attivitaSeAccessibile(db, utente, slug);
  if (!accesso) notFound();
  const adesso = new Date();
  // solo prenotazioni di questa attività
  const p = await daSpostare(db, accesso.id, id, adesso);

  const cornice = (giorno: string, children: React.ReactNode) => (
    <Pagina
      titolo="Sposta"
      attivita={accesso.nome}
      ritorno={{ href: `/agenda/${slug}?giorno=${giorno}`, testo: "Agenda" }}
    >
      {children}
    </Pagina>
  );
  if (!p)
    return cornice(
      oggiRoma(adesso),
      <p>Questa prenotazione non si può spostare: è annullata, in attesa o già iniziata.</p>,
    );

  const { c, servizio } = p;
  const attuale = oggiRoma(p.inizio);
  const riepilogo = (
    <RiepilogoDaSpostare
      cliente={p.nome}
      partecipanti={p.nPartecipanti}
      servizio={servizio.nome}
      quando={quando(p.inizio)}
    />
  );
  if (!statoAbbonamento(c.attivita, adesso).attivo || !servizio.attivo)
    return cornice(
      attuale,
      <>
        {riepilogo}
        <p>
          {servizio.attivo
            ? "Abbonamento scaduto: non si possono spostare le prenotazioni."
            : "Il servizio è disattivato: riattivalo per spostare la prenotazione."}
        </p>
      </>,
    );

  const base = `/agenda/${slug}/sposta/${id}`;

  if (servizio.capienzaMax > 1) {
    const date = (
      await leggiSessioni(db, c, adesso, new Date(adesso.getTime() + 200 * 86_400_000))
    ).filter(
      (d) =>
        d.servizio.id === servizio.id &&
        d.id !== p.appuntamentoId &&
        d.inizio > adesso &&
        d.posti >= p.nPartecipanti,
    );
    return cornice(
      attuale,
      <>
        {riepilogo}
        <h2 className="font-semibold">Scegli la nuova data</h2>
        {!date.length && (
          <Vuoto
            titolo="Nessun'altra data con abbastanza posti"
            href={`/agenda/${slug}/gruppi`}
            azione="Programma delle date"
          />
        )}
        {date.slice(0, 20).map((d) => (
          <Modulo
            key={d.id}
            slug={slug}
            id={id}
            data={d.id}
            testo={`${quando(d.inizio)} · ${d.posti} liberi`}
            conferma={`Spostare ${p.nome} a ${quando(d.inizio)}?`}
          />
        ))}
      </>,
    );
  }

  const chiesto = testo(query.giorno);
  const oggi = oggiRoma(adesso);
  const giorno = chiesto && validaGiorno(chiesto) && chiesto >= oggi ? chiesto : attuale;
  // come online, ma senza anticipo minimo; la sua prenotazione non conta come occupata
  const senzaAnticipo = {
    ...c,
    servizi: c.servizi.map((s) => ({ ...s, anticipoMinimoMinuti: 0 })),
  };
  const slot = (
    await leggiSlot(db, senzaAnticipo, servizio.id, giorno, adesso, p.appuntamentoId)
  ).filter((s) => s.inizio.getTime() !== p.inizio.getTime());
  const scelto = slot.find((s) => s.inizio.toISOString() === testo(query.ora));
  const risorse = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));

  return cornice(
    attuale,
    <>
      {riepilogo}
      <form key={giorno} className="flex flex-col gap-2 text-sm">
        <label className="flex flex-col gap-1">
          Nuovo giorno
          <input type="date" name="giorno" min={oggi} defaultValue={giorno} className="campo" />
        </label>
        <button className="bottone-bordo">Mostra orari</button>
      </form>

      <h2 className="font-semibold first-letter:uppercase">{nomeGiorno(giorno)}</h2>
      {!slot.length ? (
        <p>Nessun altro orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${base}?giorno=${giorno}&ora=${s.inizio.toISOString()}`}
              aria-current={s === scelto ? "time" : undefined}
              className={`scelta text-center text-lg font-semibold tabular-nums ${s === scelto ? "scelta-attiva" : ""}`}
            >
              {oraRoma(s.inizio)}
            </Link>
          ))}
        </div>
      )}

      {scelto && (
        <Modulo
          key={scelto.inizio.toISOString()}
          slug={slug}
          id={id}
          inizio={scelto.inizio.toISOString()}
          testo={`Sposta alle ${oraRoma(scelto.inizio)}`}
          conferma={`Spostare ${p.nome} a ${quando(scelto.inizio)}?`}
          scelte={servizio.requisiti.flatMap((r) =>
            Array.from({ length: r.quantita }, (_, i) => ({
              etichetta: r.tipo.nomeSingolare + (r.quantita > 1 ? ` ${i + 1}` : ""),
              opzioni: scelto.libere[r.tipoId].map((x) => ({ id: x, nome: risorse.get(x)! })),
            })),
          )}
        />
      )}
    </>,
  );
}

export default function PaginaSposta(props: PageProps<"/agenda/[slug]/sposta/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
