// Orari settimanali e chiusure (ferie, festivi, blocchi).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { chiusureFuture } from "@/db/orari";
import { utenteCollegato } from "@/lib/sessione";
import { aggiungiGiorni, oggiRoma, oraRoma } from "@/lib/tempo";
import { Modulo } from "../impostazioni/modulo";
import { Pulsante } from "../pulsante";
import { DateChiusura } from "./date-chiusura";

const GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const nomeData = (giorno: string) => data.format(new Date(`${giorno}T12:00:00Z`));

/** "mar 15 gen 2030" per giornate intere, altrimenti con gli orari. */
function periodo(inizio: Date, fine: Date) {
  const dal = oggiRoma(inizio);
  const intere = oraRoma(inizio) === "00:00" && oraRoma(fine) === "00:00";
  const al = intere ? aggiungiGiorni(oggiRoma(fine), -1) : oggiRoma(fine);
  if (intere) return dal === al ? nomeData(dal) : `${nomeData(dal)} → ${nomeData(al)}`;
  return dal === al
    ? `${nomeData(dal)}, ${oraRoma(inizio)}–${oraRoma(fine)}`
    : `${nomeData(dal)} ${oraRoma(inizio)} → ${nomeData(al)} ${oraRoma(fine)}`;
}

const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700";
const aggiungi = "rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white";
const riquadro = "flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800";

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]/orari">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  const accesso = await attivitaSeAccessibile(db, utente, slug);
  if (!accesso) notFound();
  // il collaboratore vede gli orari ma gestisce solo le chiusure
  const titolare = accesso.ruolo === "titolare";
  const c = (await leggiConfigurazione(db, slug))!;
  const risorse = c.tipi.flatMap((t) => t.risorse).filter((r) => r.attiva);
  const scelta = risorse.find((r) => r.id === query.risorsa);
  const fasce = c.orari.filter((o) => o.risorsaId === (scelta?.id ?? null));
  const chiusure = await chiusureFuture(db, c, new Date());

  const linguetta = (attiva: boolean) =>
    `rounded-lg border px-3 py-1 text-sm ${
      attiva ? "border-teal-600 bg-teal-600 text-white" : "border-zinc-300 dark:border-zinc-700"
    }`;

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Orari di {c.attivita.nome}</h1>

      <section className={riquadro}>
        <h2 className="font-semibold">Orario settimanale</h2>
        <nav aria-label="Di chi" className="flex flex-wrap gap-2">
          <Link href={`/agenda/${slug}/orari`} className={linguetta(!scelta)}>
            Apertura
          </Link>
          {risorse.map((r) => (
            <Link
              key={r.id}
              href={`/agenda/${slug}/orari?risorsa=${r.id}`}
              className={linguetta(r.id === scelta?.id)}
            >
              {r.nome}
            </Link>
          ))}
        </nav>
        {scelta && (
          <p className="text-sm text-zinc-500">
            {fasce.length
              ? `${scelta.nome} è disponibile solo in queste fasce (e sempre dentro l'apertura). Nei giorni vuoti non c'è.`
              : `${scelta.nome} segue l'orario di apertura. Aggiungi fasce solo se ha orari diversi.`}
          </p>
        )}

        <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
          {GIORNI.map((nome, i) => {
            const delGiorno = fasce.filter((o) => o.giornoSettimana === i + 1);
            return (
              <li key={nome} className="flex justify-between gap-3 py-2">
                <span>{nome}</span>
                <span className="flex flex-wrap justify-end gap-2">
                  {!delGiorno.length && (
                    <span className="text-zinc-500">
                      {scelta ? (fasce.length ? "assente" : "—") : "chiuso"}
                    </span>
                  )}
                  {delGiorno.map((o) => (
                    <Modulo key={o.id} slug={slug} operazione="elimina-fascia" id={o.id}>
                      <span className="font-mono">
                        {o.dalle.slice(0, 5)}–{o.alle.slice(0, 5)}
                      </span>
                      {titolare && <Pulsante testo="togli" classe="text-red-600" />}
                    </Modulo>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>

        {titolare && (
          <Modulo
            key={scelta?.id ?? "apertura"}
            slug={slug}
            operazione="nuova-fascia"
            classe="flex flex-col gap-2"
          >
            <input type="hidden" name="risorsa" value={scelta?.id ?? ""} />
            <fieldset className="flex flex-wrap gap-3 text-sm">
              <legend className="mb-1 font-medium">Aggiungi una fascia nei giorni:</legend>
              {GIORNI.map((nome, i) => (
                <label key={nome} className="flex items-center gap-1">
                  <input type="checkbox" name="giorno" value={i + 1} />
                  {nome.slice(0, 3)}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label>
                dalle <input type="time" name="dalle" required className={campo} />
              </label>
              <label>
                alle <input type="time" name="alle" required className={campo} />
              </label>
              <button className={aggiungi}>Aggiungi</button>
            </div>
            <p className="text-sm text-zinc-500">
              Per la pausa pranzo aggiungi due fasce (es. 09:00–13:00 e 15:00–19:00).
            </p>
          </Modulo>
        )}
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Chiusure e assenze</h2>
        {!chiusure.length && <p className="text-sm text-zinc-500">Nessuna in programma.</p>}
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {chiusure.map((x) => (
            <li key={x.id} className="flex flex-col gap-1 py-2 text-sm">
              <div className="flex justify-between gap-3">
                <p>
                  <span className="font-medium">{x.risorsa ?? "Tutta l'attività"}</span> ·{" "}
                  {periodo(x.inizio, x.fine)}
                  {x.motivo && <span className="text-zinc-500"> · {x.motivo}</span>}
                </p>
                <Modulo slug={slug} operazione="elimina-chiusura" id={x.id}>
                  <Pulsante testo="togli" classe="text-red-600" conferma="Togliere questa chiusura?" />
                </Modulo>
              </div>
              {x.prenotazioni.length > 0 && (
                <div className="text-amber-600">
                  <p>Prenotazioni già prese in questo periodo (da avvisare):</p>
                  <ul>
                    {x.prenotazioni.map((p) => (
                      <li key={p.id}>
                        <Link
                          className="underline"
                          href={`/agenda/${slug}?giorno=${oggiRoma(p.inizio)}`}
                        >
                          {nomeData(oggiRoma(p.inizio))} {oraRoma(p.inizio)} · {p.cliente}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>

        <Modulo slug={slug} operazione="nuova-chiusura" classe="flex flex-col gap-2 text-sm">
          <p className="font-medium">Aggiungi una chiusura</p>
          <label className="flex flex-col gap-1">
            Chi
            <select name="risorsa" className={campo}>
              <option value="">Tutta l&apos;attività</option>
              {risorse.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <DateChiusura classe={campo} />
            <label className="flex flex-col gap-1">
              Dalle (facoltativo) <input type="time" name="dalle" className={campo} />
            </label>
            <label className="flex flex-col gap-1">
              Alle (facoltativo) <input type="time" name="alle" className={campo} />
            </label>
          </div>
          <input name="motivo" placeholder="Motivo (facoltativo)" maxLength={200} className={campo} />
          <p className="text-zinc-500">
            Senza orari vale tutto il giorno. Le prenotazioni già prese non vengono annullate.
          </p>
          <button className={`${aggiungi} self-start`}>Blocca</button>
        </Modulo>
      </section>
    </>
  );
}

export default function PaginaOrari(props: PageProps<"/agenda/[slug]/orari">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-5 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
