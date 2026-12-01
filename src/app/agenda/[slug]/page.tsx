// Agenda del titolare: vista del giorno o della settimana.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { type Azione, leggiAgenda, leggiRichieste } from "@/db/agenda";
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
import { NotaInAgenda } from "../../clienti";
import { CopiaLink } from "../../copia-link";
import { EsitoSpostamento } from "../../spostamento";
import { annullaData, cambia } from "./azioni";
import { Intestazione } from "./intestazione";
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

const quadrato =
  "flex h-12 min-w-12 items-center justify-center rounded-xl border-[1.5px] border-linea bg-carta px-3 font-semibold";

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
    return modulo("presente", "Correggi: era presente", "text-blu-testo");
  if (voce.stato === "in_attesa")
    return voce.inizio > adesso ? (
      <>
        {modulo("accetta", "Accetta", "!border-blu !bg-blu text-white")}
        {modulo(
          "rifiuta",
          "Rifiuta",
          "text-errore",
          `Rifiutare la richiesta di ${voce.cliente} alle ${oraRoma(voce.inizio)}? L'orario torna libero.`,
        )}
      </>
    ) : null;
  if (voce.stato !== "confermata") return null;
  return (
    <>
      {voce.inizio <= adesso && modulo("assente", "Non si è presentato", "text-avviso")}
      {modulo(
        "annulla",
        "Annulla",
        "text-errore",
        `Annullare la prenotazione di ${voce.cliente} alle ${oraRoma(voce.inizio)}? L'orario torna libero.`,
      )}
    </>
  );
}

function Etichetta({ children, tono }: { children: React.ReactNode; tono: "avviso" | "errore" }) {
  return (
    <p
      className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        tono === "avviso" ? "bg-avviso-sfondo text-avviso" : "border border-errore text-errore"
      }`}
    >
      {children}
    </p>
  );
}

function Prenotato(props: { slug: string; voce: Voce; adesso: Date; servizio?: boolean }) {
  const { voce: v, servizio = true } = props;
  return (
    <div className="flex flex-col items-start">
      <div className={v.stato === "annullata" ? "line-through opacity-60" : ""}>
        <p className="text-lg leading-snug font-bold break-words">
          {v.cliente}
          {v.nPartecipanti > 1 && ` (${v.nPartecipanti} persone)`}
        </p>
        <p className="text-sm text-tenue">
          {[servizio && v.servizio, v.risorse.join(", ")].filter(Boolean).join(" · ")}
        </p>
        {(v.telefono || v.email) && (
          <p className="text-sm break-all text-tenue">
            {[v.telefono, v.email].filter(Boolean).join(" · ")}
          </p>
        )}
        {v.note && <p className="mt-1 rounded-lg bg-lieve px-3 py-1.5 text-sm">“{v.note}”</p>}
        {v.notaPrivata && <NotaInAgenda testo={v.notaPrivata} />}
      </div>
      {v.stato === "annullata" && (
        <Etichetta tono="errore">
          {v.disdettaClienteIl
            ? `Disdetta dal cliente il ${quandoFu(v.disdettaClienteIl)}`
            : v.rifiutataIl
              ? "Richiesta rifiutata"
              : v.scadutaIl
                ? "Richiesta scaduta senza risposta"
                : "Annullata"}
        </Etichetta>
      )}
      {v.stato === "in_attesa" && <Etichetta tono="avviso">Da confermare</Etichetta>}
      {(v.stato === "confermata" || v.stato === "in_attesa") && v.spostataClienteIl && (
        <Etichetta tono="avviso">
          Spostata dal cliente il {quandoFu(v.spostataClienteIl)}
        </Etichetta>
      )}
      {v.stato === "no_show" && <Etichetta tono="avviso">Non si è presentato</Etichetta>}
      <div className="mt-3 flex flex-wrap gap-2">
        {v.telefono && (
          <a href={`tel:${v.telefono}`} className="azione text-blu-testo">
            Chiama
          </a>
        )}
        {v.stato === "confermata" && v.inizio > props.adesso && (
          <CopiaLink
            percorso={`/prenotazione/${v.token}`}
            testo="Copia link"
            classe="azione text-blu-testo"
          />
        )}
        {v.stato === "confermata" && v.inizio > props.adesso && (
          <Link className="azione text-blu-testo" href={`/agenda/${props.slug}/sposta/${v.id}`}>
            Sposta
          </Link>
        )}
        <Link className="azione text-blu-testo" href={`/agenda/${props.slug}/clienti/${v.clienteId}`}>
          Scheda
        </Link>
        <Azioni slug={props.slug} voce={v} adesso={props.adesso} />
      </div>
    </div>
  );
}

function Gruppo(props: { slug: string; data: Data; iscritti: Voce[]; adesso: Date }) {
  const { slug, data: d, iscritti, adesso } = props;
  const futura = d.inizio > adesso;
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className={`text-lg font-bold ${d.annullata ? "line-through opacity-60" : ""}`}>
          {d.servizio.nome} · gruppo
        </p>
        {d.risorse.length > 0 && (
          <p className="text-sm text-tenue">{d.risorse.join(", ")}</p>
        )}
        {d.annullata ? (
          <Etichetta tono="errore">Data annullata: avvisa gli iscritti</Etichetta>
        ) : (
          <>
            <p className="text-sm font-semibold">
              {d.iscritti} / {d.servizio.capienzaMax} iscritti
              {futura &&
                !d.bloccata &&
                ` · ${d.posti === 1 ? "1 posto libero" : `${d.posti} posti liberi`}`}
            </p>
            <div aria-hidden className="mt-1 h-2 max-w-48 overflow-hidden rounded-full bg-linea">
              <div
                className="h-full rounded-full bg-arancio"
                style={{ width: `${Math.min(100, (d.iscritti / d.servizio.capienzaMax) * 100)}%` }}
              />
            </div>
          </>
        )}
        {d.bloccata && futura && (
          <p className="mt-1 text-sm font-semibold text-avviso">
            C&apos;è una chiusura o chi la tiene non è disponibile: non accetta iscrizioni.
          </p>
        )}
      </div>

      {iscritti.length > 0 && (
        <ul className="divide-y divide-linea border-t border-linea">
          {iscritti.map((v) => (
            <li key={v.id} className="py-2">
              <Prenotato slug={slug} voce={v} adesso={adesso} servizio={false} />
            </li>
          ))}
        </ul>
      )}

      {futura && !d.annullata && (
        <div className="flex flex-wrap gap-2">
          {d.posti > 0 && (
            <Link
              className="azione text-blu-testo"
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
              classe="text-errore"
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
      <p className="rounded-xl bg-blu-lieve px-4 py-2.5 text-sm font-semibold text-blu-testo">
        Prova gratuita fino a {scadenza}.
      </p>
    );
  if (stato.tipo === "scaduto")
    return (
      <p
        role="alert"
        className="rounded-xl bg-avviso-sfondo px-4 py-2.5 text-sm font-semibold text-avviso"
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
  const richieste = await leggiRichieste(db, c, adesso);
  // appena spostata: si dice se il cliente è avvisato
  const spostata = voci.find((v) => v.id === query.spostata && v.stato === "confermata");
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

  const daCompletare = [
    ["impostazioni", "Persone e cose", c.tipi.some((t) => t.risorse.length)],
    ["orari", "Orari di apertura", c.orari.length > 0],
    ["servizi", "Servizi", c.servizi.length > 0],
  ] as const;

  return (
    <>
      <Intestazione titolo="Agenda" attivita={c.attivita.nome} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-4">
        <Abbonamento stato={statoAbbonamento(c.attivita, adesso)} />
        {titolare && daCompletare.some(([, , fatto]) => !fatto) && (
          <div className="carta !border-blu">
            <p className="font-bold">Per ricevere prenotazioni completa questi passi:</p>
            <ol>
              {daCompletare.map(([pagina, nome, fatto], i) => (
                <li key={pagina}>
                  <Link className="collegamento" href={`/agenda/${slug}/${pagina}`}>
                    {i + 1}. {nome}
                    {fatto && " ✓"}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        )}

        {spostata && (
          <EsitoSpostamento
            cliente={spostata.cliente}
            quando={quandoFu(spostata.inizio)}
            email={spostata.email}
            telefono={spostata.telefono}
          />
        )}

        {/* in cima, di qualunque giorno: aspettano una risposta */}
        {richieste.length > 0 && (
          <section aria-label="Da confermare" className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">Da confermare ({richieste.length})</h2>
            <ul className="flex flex-col gap-2">
              {richieste.map((v) => (
                <li key={v.id} className="carta flex flex-col gap-1 !border-arancio">
                  <p className="font-extrabold first-letter:uppercase">{quandoFu(v.inizio)}</p>
                  <Prenotato slug={slug} voce={v} adesso={adesso} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex rounded-xl bg-lieve p-1 font-semibold">
          {(
            [
              [false, "Giorno"],
              [true, "Settimana"],
            ] as const
          ).map(([vista, nome]) => (
            <Link
              key={nome}
              href={link(giorno, vista)}
              aria-current={vista === settimana ? "true" : undefined}
              className={`flex min-h-11 flex-1 items-center justify-center rounded-lg ${
                vista === settimana ? "bg-blu text-white" : "text-tenue"
              }`}
            >
              {nome}
            </Link>
          ))}
        </div>
        <nav aria-label="Date" className="flex gap-2">
          <Link href={link(aggiungiGiorni(giorno, -quanti))} className={quadrato} aria-label="Indietro">
            ←
          </Link>
          <Link href={link(oggi)} className={`${quadrato} flex-1`}>
            Oggi
          </Link>
          <Link href={link(aggiungiGiorni(giorno, quanti))} className={quadrato} aria-label="Avanti">
            →
          </Link>
        </nav>

        {giorni.map((g) => {
          const delGiorno = righe.filter((r) => oggiRoma(r.inizio) === g);
          return (
            <section key={g} className="flex flex-col gap-2">
              <h2 className="text-lg font-bold first-letter:uppercase">{nomeGiorno(g)}</h2>
              {!delGiorno.length && <p className="text-sm text-tenue">Nessuna prenotazione.</p>}
              <ul className="flex flex-col gap-2">
                {delGiorno.map((r) => (
                  <li
                    key={r.voce?.id ?? r.data!.id}
                    className={`carta flex flex-col gap-1 ${r.data ? "border-l-6 !border-l-arancio" : ""}`}
                  >
                    <p className="tabular-nums">
                      <span className="text-xl font-extrabold">{oraRoma(r.inizio)}</span>
                      <span className="text-sm text-tenue"> – {oraRoma(r.fine)}</span>
                    </p>
                    <div className="min-w-0">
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

        {/* resta a portata di pollice, sopra la barra */}
        <div className="sticky bottom-24 mt-2">
          <Link href={`/agenda/${slug}/prenota?giorno=${giorno}`} className="bottone shadow-lg">
            + Nuova prenotazione
          </Link>
        </div>
      </main>
    </>
  );
}

export default function PaginaAgenda(props: PageProps<"/agenda/[slug]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
