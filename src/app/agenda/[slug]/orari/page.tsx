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
import { Pagina } from "../pagina";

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

const campo = "campo";
const aggiungi =
  "min-h-12 cursor-pointer rounded-xl bg-blu px-4 text-sm font-bold text-white";
const riquadro = "carta flex flex-col gap-3";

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
    `flex min-h-11 items-center rounded-xl border-[1.5px] px-4 text-sm font-semibold ${
      attiva ? "border-blu bg-blu text-white" : "border-linea"
    }`;

  return (
    <Pagina titolo="Orari" attivita={c.attivita.nome}>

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
          <p className="text-sm text-tenue">
            {fasce.length
              ? `${scelta.nome} è disponibile solo in queste fasce (e sempre dentro l'apertura). Nei giorni vuoti non c'è.`
              : `${scelta.nome} segue l'orario di apertura. Aggiungi fasce solo se ha orari diversi.`}
          </p>
        )}

        <ul className="divide-y divide-linea">
          {GIORNI.map((nome, i) => {
            const delGiorno = fasce.filter((o) => o.giornoSettimana === i + 1);
            return (
              <li key={nome} className="flex flex-col gap-1 py-2">
                <div className="flex justify-between gap-3">
                  <span className="font-semibold">{nome}</span>
                  {!delGiorno.length && (
                    <span className="text-tenue">
                      {scelta ? (fasce.length ? "assente" : "—") : "chiuso"}
                    </span>
                  )}
                </div>
                {delGiorno.map((o) => (
                  <Modulo
                    key={o.id}
                    slug={slug}
                    operazione="elimina-fascia"
                    id={o.id}
                    classe="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-lg tabular-nums">
                      {o.dalle.slice(0, 5)}–{o.alle.slice(0, 5)}
                    </span>
                    {titolare && <Pulsante testo="Togli" classe="text-errore" />}
                  </Modulo>
                ))}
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
            <fieldset>
              <legend className="mb-2 font-semibold">Aggiungi una fascia nei giorni:</legend>
              <div className="grid grid-cols-4 gap-2">
                {GIORNI.map((nome, i) => (
                  <label
                    key={nome}
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-linea text-sm font-semibold has-checked:border-blu has-checked:bg-blu has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-arancio"
                  >
                    <input type="checkbox" name="giorno" value={i + 1} className="sr-only" />
                    {nome.slice(0, 3)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
              <label className="flex flex-col gap-1">
                Dalle <input type="time" name="dalle" required className={campo} />
              </label>
              <label className="flex flex-col gap-1">
                Alle <input type="time" name="alle" required className={campo} />
              </label>
            </div>
            <button className={aggiungi}>Aggiungi</button>
            <p className="text-sm text-tenue">
              Per la pausa pranzo aggiungi due fasce (es. 09:00–13:00 e 15:00–19:00).
            </p>
          </Modulo>
        )}
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Chiusure e assenze</h2>
        {!chiusure.length && <p className="text-sm text-tenue">Nessuna in programma.</p>}
        <ul className="divide-y divide-linea">
          {chiusure.map((x) => (
            <li key={x.id} className="flex flex-col gap-1 py-2 text-sm">
              <div className="flex flex-col items-start gap-2">
                <p>
                  <span className="font-medium">{x.risorsa ?? "Tutta l'attività"}</span> ·{" "}
                  {periodo(x.inizio, x.fine)}
                  {x.motivo && <span className="text-tenue"> · {x.motivo}</span>}
                </p>
                <Modulo slug={slug} operazione="elimina-chiusura" id={x.id}>
                  <Pulsante testo="togli" classe="text-errore" conferma="Togliere questa chiusura?" />
                </Modulo>
              </div>
              {x.prenotazioni.length > 0 && (
                <div className="text-avviso">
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
          <p className="text-tenue">
            Senza orari vale tutto il giorno. Le prenotazioni già prese non vengono annullate.
          </p>
          <button className={aggiungi}>Blocca</button>
        </Modulo>
      </section>
    </Pagina>
  );
}

export default function PaginaOrari(props: PageProps<"/agenda/[slug]/orari">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
