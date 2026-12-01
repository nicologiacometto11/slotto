"use client";

// Le schermate del cliente, come la pagina pubblica e il link personale veri.
import Link from "next/link";
import { useState } from "react";
import {
  annulla,
  giorniAperti,
  modificabile,
  orariLiberi,
  prenota,
  prenotaGruppo,
  servizioDi,
  sessioni,
  sposta,
} from "@/lib/demo";
import { fileIcs, linkGoogle } from "@/lib/calendario";
import { eventoPrenotazione } from "@/lib/calendario-prenotazione";
import type { Errori } from "@/lib/prenotazione";
import { oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { AggiungiAlCalendario } from "../calendario";
import { Passi } from "../passi";
import { Esito, InAttesa } from "../richieste";
import { PaginaCliente } from "../testata";
import {
  euro,
  giornoLungo,
  giornoMedio,
  meseBreve,
  quando,
  settimanaBreve,
  testo,
  useDemo,
} from "./comuni";

const titoletto = "text-xl font-bold tracking-tight";
const GIORNO_MS = 86_400_000;

function Pagina({ children }: { children: React.ReactNode }) {
  const { stato } = useDemo();
  return <PaginaCliente attivita={stato.attivita}>{children}</PaginaCliente>;
}

/** Come nell'app vera, ma il file si crea nel browser. */
function CalendarioDemo({ id }: { id: string }) {
  const { stato, adesso } = useDemo();
  const p = stato.prenotazioni.find((x) => x.id === id);
  if (!p || p.stato !== "confermata" || p.fine <= adesso) return null;
  const evento = eventoPrenotazione({
    id: `demo-${p.id}`,
    servizio: servizioDi(stato, p.servizioId).nome,
    attivita: stato.attivita,
    inizio: p.inizio,
    fine: p.fine,
    link: "https://slotto.eu/demo",
  });
  return (
    <AggiungiAlCalendario
      file={`data:text/calendar;charset=utf-8,${encodeURIComponent(fileIcs(evento, adesso))}`}
      google={linkGoogle(evento)}
      scarica
    />
  );
}

const CAMPI = [
  { nome: "nome", etichetta: "Nome e cognome", tipo: "text", auto: "name", obbligatorio: true },
  { nome: "telefono", etichetta: "Telefono", tipo: "tel", auto: "tel", obbligatorio: true },
  { nome: "email", etichetta: "Email (facoltativa)", tipo: "email", auto: "email", obbligatorio: false },
] as const;

function DatiCliente(props: { riepilogo: string; ritorno: string } & (
  | { servizio: string; inizio: Date }
  | { data: string; posti: number }
)) {
  const { stato, cambia, adesso } = useDemo();
  const [errori, setErrori] = useState<Errori>({});
  const [fatta, setFatta] = useState<{ id: string; nome: string; persone: number } | null>(null);
  const [occupato, setOccupato] = useState(false);

  if (fatta) {
    return (
      <div role="status" data-fatta className="flex flex-col gap-4">
        <Esito
          inAttesa={stato.attivita.confermaManuale}
          attivita={stato.attivita.nome}
        />
        <div className="carta">
          <p className="text-lg font-semibold">{props.riepilogo}</p>
          <p className="text-tenue">
            A nome di {fatta.nome}
            {fatta.persone > 1 && `, per ${fatta.persone} persone`}
          </p>
        </div>
        <CalendarioDemo id={fatta.id} />
        <p className="text-sm text-tenue">
          Per spostare o disdire usa il tuo link personale. Conservalo.
        </p>
        <Link className="bottone" href={`/prenotazione/${fatta.id}`}>
          {stato.attivita.confermaManuale ? "Controlla la richiesta" : "Gestisci la prenotazione"}
        </Link>
        <Link className="torna self-center" href="/demo">
          ← Torna all&apos;inizio
        </Link>
      </div>
    );
  }

  if (occupato) {
    return (
      <div role="alert" className="carta flex flex-col gap-3">
        <p className="text-lg font-semibold">Questo orario non è più disponibile.</p>
        <Link className="bottone" href={props.ritorno}>
          Scegline un altro
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        const cliente = {
          nome: testo(dati, "nome"),
          telefono: testo(dati, "telefono"),
          email: testo(dati, "email"),
          note: testo(dati, "note"),
        };
        const persone = Number(dati.get("partecipanti") ?? 1);
        const esito =
          "data" in props
            ? prenotaGruppo(stato, { dataId: props.data, partecipanti: persone, cliente }, adesso)
            : prenota(stato, { servizioId: props.servizio, inizio: props.inizio, cliente }, adesso);
        if (esito.ok) {
          cambia(esito.stato);
          setFatta({ id: esito.id, nome: cliente.nome, persone });
          window.scrollTo(0, 0);
        } else if (esito.motivo === "dati") setErrori(esito.errori);
        else setOccupato(true);
      }}
      className="flex flex-col gap-3"
    >
      <p className="carta border-l-6 !border-l-arancio text-lg font-semibold">{props.riepilogo}</p>
      {"data" in props && (
        <label className="flex flex-col gap-1.5 font-semibold">
          Quante persone?
          <select name="partecipanti" className="campo font-normal">
            {Array.from({ length: props.posti }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {CAMPI.map((c) => (
        <label key={c.nome} className="flex flex-col gap-1.5 font-semibold">
          {c.etichetta}
          <input
            name={c.nome}
            type={c.tipo}
            autoComplete={c.auto}
            required={c.obbligatorio}
            aria-invalid={Boolean(errori[c.nome])}
            className="campo font-normal"
          />
          {errori[c.nome] && <span className="text-sm text-errore">{errori[c.nome]}</span>}
        </label>
      ))}
      <label className="flex flex-col gap-1.5 font-semibold">
        Note (facoltative)
        <textarea name="note" rows={3} maxLength={500} className="campo font-normal" />
        {errori.note && <span className="text-sm text-errore">{errori.note}</span>}
      </label>
      <p className="text-sm text-tenue">
        I tuoi dati servono a gestire la prenotazione.{" "}
        <Link className="font-semibold text-blu-testo underline" href="/demo/privacy">
          Informativa privacy
        </Link>
        . Non scrivere dati sulla salute.
      </p>
      {stato.attivita.confermaManuale && (
        <p className="text-sm font-semibold">La prenotazione vale dopo la conferma dell&apos;attività.</p>
      )}
      <button className="bottone mt-2">
        {stato.attivita.confermaManuale ? "Invia la richiesta" : "Conferma prenotazione"}
      </button>
    </form>
  );
}

export function Cliente() {
  const { stato, adesso, query } = useDemo();
  const prenotabili = stato.servizi.filter((s) => s.attivo);
  const servizio = prenotabili.find((s) => s.id === query.get("servizio"));

  if (!servizio) {
    return (
      <Pagina>
        <Passi passo={1} />
        <h2 className={titoletto}>Cosa vuoi prenotare?</h2>
        {!prenotabili.length && <p>Al momento non ci sono servizi prenotabili online.</p>}
        {prenotabili.map((s) => (
          <Link
            key={s.id}
            href={`/demo?servizio=${s.id}`}
            className="scelta flex items-center justify-between gap-3"
          >
            <span>
              <span className="block text-lg font-semibold">{s.nome}</span>
              <span className="text-sm text-tenue">
                {s.capienzaMax > 1 && "Di gruppo · "}
                {s.durataMinuti} min
                {s.prezzoCentesimi !== null && ` · ${euro(s.prezzoCentesimi)}`}
              </span>
            </span>
            <span aria-hidden className="text-2xl text-arancio">
              ›
            </span>
          </Link>
        ))}
      </Pagina>
    );
  }

  const elenco = `/demo?servizio=${servizio.id}`;

  if (servizio.capienzaMax > 1) {
    const sue = sessioni(stato, adesso, new Date(adesso.getTime() + 200 * GIORNO_MS)).filter(
      (d) => d.servizio.id === servizio.id && !d.annullata,
    );
    const chiesta = query.get("data");
    const data = sue.find((d) => d.id === chiesta);
    if (chiesta) {
      return (
        <Pagina>
          <Passi passo={3} />
          <Link className="torna self-start" href={elenco}>
            ← Cambia data
          </Link>
          <DatiCliente
            data={chiesta}
            posti={data?.posti ?? 0}
            riepilogo={data ? `${servizio.nome} · ${quando(data.inizio)}` : servizio.nome}
            ritorno={elenco}
          />
        </Pagina>
      );
    }
    return (
      <Pagina>
        <Passi passo={2} />
        <Link className="torna self-start" href="/demo">
          ← Cambia servizio
        </Link>
        <h2 className={titoletto}>{servizio.nome}: scegli una data</h2>
        {!sue.length && <p>Al momento non ci sono date in programma.</p>}
        {sue.slice(0, 20).map((d) => {
          const contenuto = (
            <>
              <span className="block text-lg font-semibold first-letter:uppercase">
                {quando(d.inizio)}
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
      </Pagina>
    );
  }

  const aperti = giorniAperti(stato, adesso);
  const chiesto = query.get("giorno");
  const giorno = chiesto && validaGiorno(chiesto) ? chiesto : (aperti[0] ?? oggiRoma(adesso));
  const slot = orariLiberi(stato, servizio.id, giorno, adesso);
  const ritorno = `${elenco}&giorno=${giorno}`;
  const ora = query.get("ora");

  if (ora) {
    const inizio = new Date(ora);
    return (
      <Pagina>
        <Passi passo={3} />
        <Link className="torna self-start" href={ritorno}>
          ← Cambia orario
        </Link>
        <DatiCliente
          servizio={servizio.id}
          inizio={inizio}
          riepilogo={`${servizio.nome} · ${quando(inizio)}`}
          ritorno={ritorno}
        />
      </Pagina>
    );
  }

  const parti = [
    { nome: "Mattina", orari: slot.filter((s) => oraRoma(s.inizio) < "13:00") },
    { nome: "Pomeriggio", orari: slot.filter((s) => oraRoma(s.inizio) >= "13:00") },
  ].filter((p) => p.orari.length);

  return (
    <Pagina>
      <Passi passo={2} />
      <Link className="torna self-start" href="/demo">
        ← Cambia servizio
      </Link>
      <div>
        <h2 className={titoletto}>Quando vuoi venire?</h2>
        <p className="text-tenue">
          {servizio.nome} · {servizio.durataMinuti} min
          {servizio.prezzoCentesimi !== null && ` · ${euro(servizio.prezzoCentesimi)}`}
        </p>
      </div>
      <nav aria-label="Giorni" className="grid grid-cols-5 gap-2">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${elenco}&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            aria-label={giornoLungo(g)}
            className={`scelta flex flex-col items-center !px-1 !py-2 leading-tight ${
              g === giorno ? "scelta-attiva" : ""
            }`}
          >
            <span className="text-xs">{settimanaBreve(g)}</span>
            <span className="text-xl font-bold">{Number(g.slice(8))}</span>
            <span className="text-xs">{meseBreve(g)}</span>
          </Link>
        ))}
      </nav>
      <h3 className="text-lg font-bold first-letter:uppercase">{giornoLungo(giorno)}</h3>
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
    </Pagina>
  );
}

/** Il link personale: vedere, spostare o disdire. */
export function Prenotazione({ id }: { id: string }) {
  const { stato, cambia, adesso, query, vai } = useDemo();
  const p = stato.prenotazioni.find((x) => x.id === id);
  if (!p) return <Cliente />;
  const servizio = servizioDi(stato, p.servizioId);
  const base = `/prenotazione/${id}`;

  const riepilogo = (
    <>
      {query.get("fatto") === "spostata" && p.stato === "confermata" && (
        <p role="status" className="rounded-xl bg-blu-lieve px-4 py-3 font-semibold text-blu-testo">
          Prenotazione spostata ✓
        </p>
      )}
      {p.stato === "in_attesa" && p.inizio > adesso && (
        <InAttesa spostata={query.get("fatto") === "spostata"} />
      )}
      <h2 className={titoletto}>La tua prenotazione</h2>
      <div className="carta border-l-6 !border-l-arancio">
        <p className={`text-lg font-semibold ${p.stato === "annullata" ? "line-through opacity-60" : ""}`}>
          {servizio.nome}
        </p>
        <p className="first-letter:uppercase">{quando(p.inizio)}</p>
        <p className="text-tenue">
          {p.nome}
          {p.partecipanti > 1 && ` · ${p.partecipanti} persone`}
        </p>
      </div>
    </>
  );

  if (!modificabile(stato, p, adesso)) {
    return (
      <Pagina>
        {riepilogo}
        <p role="status">
          {p.rifiutataIl
            ? `${stato.attivita.nome} non ha potuto accettare la richiesta.`
            : p.stato === "annullata"
            ? "Questa prenotazione è annullata."
            : p.inizio <= adesso || p.stato !== "confermata"
              ? "Questa prenotazione è già passata."
              : `Non si può più modificare online (serve un preavviso di ${stato.attivita.preavvisoOre} ore). Contatta ${stato.attivita.nome}.`}
        </p>
        <CalendarioDemo id={id} />
        <Link className="bottone" href="/demo">
          Prenota di nuovo
        </Link>
      </Pagina>
    );
  }

  const disdetta = (
    <button
      type="button"
      className="bottone-bordo !border-errore text-errore"
      onClick={() => {
        if (window.confirm(`Disdire la prenotazione di ${quando(p.inizio)}?`))
          cambia(annulla(stato, id, adesso, true));
      }}
    >
      Disdici la prenotazione
    </button>
  );

  if (!query.has("sposta") || !servizio.attivo) {
    return (
      <Pagina>
        {riepilogo}
        <CalendarioDemo id={id} />
        {servizio.attivo && (
          <Link href={`${base}?sposta=1`} className="bottone">
            Sposta in un altro orario
          </Link>
        )}
        {disdetta}
        <p className="text-center text-sm text-tenue">
          Puoi farlo fino a{" "}
          {p.stato === "confermata" && stato.attivita.preavvisoOre
            ? `${stato.attivita.preavvisoOre} ore prima`
            : "quando inizia"}
          . Conserva questo link.
        </p>
      </Pagina>
    );
  }

  const spostaA = (nuovo: { inizio: Date } | { dataId: string }, descrizione: string) => {
    const avvertenza =
      stato.attivita.confermaManuale || p.stato === "in_attesa"
        ? " Il nuovo orario dovrà essere confermato."
        : "";
    if (!window.confirm(`Spostare la prenotazione a ${descrizione}?${avvertenza}`)) return;
    const dopo = sposta(stato, id, nuovo, adesso);
    if (!dopo) return window.alert("Questo orario non è più disponibile.");
    cambia(dopo);
    vai(`${base}?fatto=spostata`);
  };
  const indietro = (
    <Link className="torna self-start" href={base}>
      ← Lascia com&apos;è
    </Link>
  );

  if (servizio.capienzaMax > 1) {
    const date = sessioni(stato, adesso, new Date(adesso.getTime() + 200 * GIORNO_MS)).filter(
      (d) => d.servizio.id === servizio.id && d.id !== p.dataId && d.posti >= p.partecipanti,
    );
    return (
      <Pagina>
        {riepilogo}
        {indietro}
        <h2 className={titoletto}>Scegli la nuova data</h2>
        {!date.length && <p>Non ci sono altre date con abbastanza posti.</p>}
        {date.slice(0, 20).map((d) => (
          <button
            key={d.id}
            type="button"
            className="bottone"
            onClick={() => spostaA({ dataId: d.id }, quando(d.inizio))}
          >
            {quando(d.inizio)}
          </button>
        ))}
      </Pagina>
    );
  }

  const aperti = giorniAperti(stato, adesso);
  const chiesto = query.get("giorno");
  const attuale = oggiRoma(p.inizio);
  const giorno = chiesto ?? (aperti.includes(attuale) ? attuale : (aperti[0] ?? attuale));
  const slot = orariLiberi(stato, servizio.id, giorno, adesso, id).filter(
    (s) => s.inizio.getTime() !== p.inizio.getTime(),
  );
  const nuovo = slot.find((s) => s.inizio.toISOString() === query.get("ora"));
  const qui = `${base}?sposta=1&giorno=${giorno}`;

  return (
    <Pagina>
      {riepilogo}
      {indietro}
      <h2 className={titoletto}>Scegli il nuovo orario</h2>
      <nav aria-label="Giorni" className="grid grid-cols-3 gap-2 text-sm">
        {aperti.map((g) => (
          <Link
            key={g}
            href={`${base}?sposta=1&giorno=${g}`}
            aria-current={g === giorno ? "date" : undefined}
            className={`scelta text-center font-semibold ${g === giorno ? "scelta-attiva" : ""}`}
          >
            {giornoMedio(g)}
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
        <button
          type="button"
          className="bottone"
          onClick={() => spostaA({ inizio: nuovo.inizio }, quando(nuovo.inizio))}
        >
          Sposta alle {oraRoma(nuovo.inizio)}
        </button>
      )}
    </Pagina>
  );
}

export function PrivacyDemo() {
  return (
    <Pagina>
      <h2 className={titoletto}>Informativa privacy</h2>
      <p>
        Nella pagina vera qui c&apos;è l&apos;informativa privacy dell&apos;attività. Questa è una
        demo: quello che scrivi resta sul tuo dispositivo e non viene salvato né inviato.
      </p>
      <Link className="torna self-start" href="/demo">
        ← Torna alla prenotazione
      </Link>
    </Pagina>
  );
}
