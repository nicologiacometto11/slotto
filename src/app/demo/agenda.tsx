"use client";

// Agenda, prenotazione telefonica e date di gruppo, come nell'agenda vera.
import Link from "next/link";
import { useState } from "react";
import {
  annulla,
  annullaSessione,
  apertoIl,
  creaSessioni,
  MAX_SETTIMANE,
  nomiRisorse,
  notaDi,
  orariLiberi,
  type Prenotazione,
  prenota,
  prenotaGruppo,
  richieste,
  rispondi,
  segnaPresenza,
  servizioDi,
  spostaDaAttivita,
  type Sessione,
  sessioni,
} from "@/lib/demo";
import { candidate } from "@/lib/slot";
import { aggiungiGiorni, lunedi, oggiRoma, oraRoma, romaInUtc, validaGiorno } from "@/lib/tempo";
import { NotaInAgenda } from "../clienti";
import { EsitoSpostamento, RiepilogoDaSpostare, SceltePersone } from "../spostamento";
import { Intestazione } from "../agenda/[slug]/intestazione";
import { Pagina } from "../agenda/[slug]/pagina";
import { Vuoto } from "../agenda/[slug]/vuoto";
import { giornoLungo, giornoMedio, Modulo, quando, testo, useDemo } from "./comuni";

const quadrato =
  "flex h-12 min-w-12 items-center justify-center rounded-xl border-[1.5px] border-linea bg-carta px-3 font-semibold";

function Azione(props: { testo: string; classe: string; conferma?: string; fai: () => void }) {
  return (
    <button
      type="button"
      className={`azione ${props.classe}`}
      onClick={() => {
        if (!props.conferma || window.confirm(props.conferma)) props.fai();
      }}
    >
      {props.testo}
    </button>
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

function Prenotato({ voce: v, servizio = true }: { voce: Prenotazione; servizio?: boolean }) {
  const { stato, cambia, adesso } = useDemo();
  const [copiato, setCopiato] = useState(false);
  const data = stato.date.find((d) => d.id === v.dataId);
  const risorse = nomiRisorse(stato, [...(data?.risorse ?? []), ...v.risorse]);
  return (
    <div className="flex flex-col items-start">
      <div className={v.stato === "annullata" ? "line-through opacity-60" : ""}>
        <p className="text-lg leading-snug font-bold break-words">
          {v.nome}
          {v.partecipanti > 1 && ` (${v.partecipanti} persone)`}
        </p>
        <p className="text-sm text-tenue">
          {[servizio && servizioDi(stato, v.servizioId).nome, risorse.join(", ")]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="text-sm break-all text-tenue">
          {[v.telefono, v.email].filter(Boolean).join(" · ")}
        </p>
        {v.note && <p className="mt-1 rounded-lg bg-lieve px-3 py-1.5 text-sm">“{v.note}”</p>}
        {notaDi(stato, v) && <NotaInAgenda testo={notaDi(stato, v)!} />}
      </div>
      {v.stato === "annullata" && (
        <Etichetta tono="errore">
          {v.disdettaClienteIl
            ? `Disdetta dal cliente il ${quando(v.disdettaClienteIl)}`
            : v.rifiutataIl
              ? "Richiesta rifiutata"
              : "Annullata"}
        </Etichetta>
      )}
      {v.stato === "in_attesa" && <Etichetta tono="avviso">Da confermare</Etichetta>}
      {(v.stato === "confermata" || v.stato === "in_attesa") && v.spostataClienteIl && (
        <Etichetta tono="avviso">Spostata dal cliente il {quando(v.spostataClienteIl)}</Etichetta>
      )}
      {v.stato === "no_show" && <Etichetta tono="avviso">Non si è presentato</Etichetta>}
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`tel:${v.telefono}`} className="azione text-blu-testo">
          Chiama
        </a>
        {v.stato === "confermata" && v.inizio > adesso && (
          <Azione
            testo={copiato ? "Link copiato ✓" : "Copia link"}
            classe="text-blu-testo"
            fai={() => setCopiato(true)}
          />
        )}
        {v.stato === "confermata" && v.inizio > adesso && (
          <Link className="azione text-blu-testo" href={`/agenda/demo/sposta/${v.id}`}>
            Sposta
          </Link>
        )}
        <Link className="azione text-blu-testo" href={`/agenda/demo/clienti/${v.id}`}>
          Scheda
        </Link>
        {v.stato === "no_show" && (
          <Azione
            testo="Correggi: era presente"
            classe="text-blu-testo"
            fai={() => cambia(segnaPresenza(stato, v.id, true))}
          />
        )}
        {v.stato === "in_attesa" && v.inizio > adesso && (
          <>
            <Azione
              testo="Accetta"
              classe="!border-blu !bg-blu text-white"
              fai={() => cambia(rispondi(stato, v.id, true, adesso))}
            />
            <Azione
              testo="Rifiuta"
              classe="text-errore"
              conferma={`Rifiutare la richiesta di ${v.nome} alle ${oraRoma(v.inizio)}? L'orario torna libero.`}
              fai={() => cambia(rispondi(stato, v.id, false, adesso))}
            />
          </>
        )}
        {v.stato === "confermata" && (
          <>
            {v.inizio <= adesso && (
              <Azione
                testo="Non si è presentato"
                classe="text-avviso"
                fai={() => cambia(segnaPresenza(stato, v.id, false))}
              />
            )}
            <Azione
              testo="Annulla"
              classe="text-errore"
              conferma={`Annullare la prenotazione di ${v.nome} alle ${oraRoma(v.inizio)}? L'orario torna libero.`}
              fai={() => cambia(annulla(stato, v.id, adesso))}
            />
          </>
        )}
      </div>
    </div>
  );
}

function Gruppo({ data: d, iscritti }: { data: Sessione; iscritti: Prenotazione[] }) {
  const { stato, cambia, adesso } = useDemo();
  const futura = d.inizio > adesso;
  const risorse = nomiRisorse(stato, d.risorse);
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className={`text-lg font-bold ${d.annullata ? "line-through opacity-60" : ""}`}>
          {d.servizio.nome} · gruppo
        </p>
        {risorse.length > 0 && <p className="text-sm text-tenue">{risorse.join(", ")}</p>}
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
              <Prenotato voce={v} servizio={false} />
            </li>
          ))}
        </ul>
      )}
      {futura && !d.annullata && (
        <div className="flex flex-wrap gap-2">
          {d.posti > 0 && (
            <Link
              className="azione text-blu-testo"
              href={`/agenda/demo/prenota?servizio=${d.servizio.id}&giorno=${oggiRoma(d.inizio)}&data=${d.id}`}
            >
              Iscrivi qualcuno
            </Link>
          )}
          <Azione
            testo="Annulla questa data"
            classe="text-errore"
            conferma={
              d.iscritti
                ? `Annullare la data del ${giornoLungo(oggiRoma(d.inizio))} alle ${oraRoma(d.inizio)}? Ci sono ${d.iscritti} iscritti da avvisare.`
                : `Togliere la data del ${giornoLungo(oggiRoma(d.inizio))} alle ${oraRoma(d.inizio)}?`
            }
            fai={() => cambia(annullaSessione(stato, d.id, adesso))}
          />
        </div>
      )}
    </div>
  );
}

// fuori dal componente: così si scorre una volta sola, non a ogni modifica
const centra = (voce: HTMLElement | null) => voce?.scrollIntoView({ block: "center" });

export function Agenda() {
  const { stato, adesso, query } = useDemo();
  const oggi = oggiRoma(adesso);
  const settimana = query.get("vista") === "settimana";
  const evidenzia = stato.prenotazioni.find((p) => p.id === query.get("evidenzia"));
  // di domenica si parte dal primo giorno di apertura
  const primo = apertoIl(stato, oggi) ? oggi : aggiungiGiorni(oggi, 1);
  const chiesto = query.get("giorno");
  const giorno =
    chiesto && validaGiorno(chiesto) ? chiesto : evidenzia ? oggiRoma(evidenzia.inizio) : primo;
  const da = settimana ? lunedi(giorno) : giorno;
  const quanti = settimana ? 7 : 1;
  const inizio = romaInUtc(da, "00:00")!;
  const fine = romaInUtc(aggiungiGiorni(da, quanti), "00:00")!;
  const date = sessioni(stato, inizio, fine);
  const voci = stato.prenotazioni.filter((p) => p.inizio >= inizio && p.inizio < fine);
  const giorni = Array.from({ length: quanti }, (_, i) => aggiungiGiorni(da, i));
  const righe = [
    ...voci
      .filter((v) => !v.dataId)
      .map((voce) => ({ inizio: voce.inizio, fine: voce.fine, voce, data: null })),
    ...date.map((data) => ({ inizio: data.inizio, fine: data.fine, voce: null, data })),
  ].sort((a, b) => a.inizio.getTime() - b.inizio.getTime());
  const spostata = voci.find((v) => v.id === query.get("spostata") && v.stato === "confermata");
  const link = (g: string, vista = settimana) =>
    `/agenda/demo?giorno=${g}${vista ? "&vista=settimana" : ""}`;

  return (
    <>
      <Intestazione titolo="Agenda" attivita={stato.attivita.nome} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-4">
        {spostata && (
          <EsitoSpostamento
            cliente={spostata.nome}
            quando={quando(spostata.inizio)}
            email={spostata.email}
            telefono={spostata.telefono}
          />
        )}
        {richieste(stato, adesso).length > 0 && (
          <section aria-label="Da confermare" className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">Da confermare ({richieste(stato, adesso).length})</h2>
            <ul className="flex flex-col gap-2">
              {richieste(stato, adesso).map((v) => (
                <li key={v.id} className="carta flex flex-col gap-1 !border-arancio">
                  <p className="font-extrabold first-letter:uppercase">{quando(v.inizio)}</p>
                  <Prenotato voce={v} />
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
              <h2 className="text-lg font-bold first-letter:uppercase">{giornoLungo(g)}</h2>
              {!delGiorno.length && <p className="text-sm text-tenue">Nessuna prenotazione.</p>}
              <ul className="flex flex-col gap-2">
                {delGiorno.map((r) => (
                  <li
                    key={r.voce?.id ?? r.data!.id}
                    // la prenotazione appena fatta da cliente si porta in vista
                    ref={evidenzia && r.voce?.id === evidenzia.id ? centra : undefined}
                    className={`carta flex flex-col gap-1 ${r.data ? "border-l-6 !border-l-arancio" : ""} ${
                      evidenzia &&
                      (r.voce?.id === evidenzia.id ||
                        (evidenzia.dataId && r.data?.id === evidenzia.dataId))
                        ? "!border-arancio ring-2 ring-arancio"
                        : ""
                    }`}
                  >
                    <p className="tabular-nums">
                      <span className="text-xl font-extrabold">{oraRoma(r.inizio)}</span>
                      <span className="text-sm text-tenue"> – {oraRoma(r.fine)}</span>
                    </p>
                    <div className="min-w-0">
                      {r.voce ? (
                        <Prenotato voce={r.voce} />
                      ) : (
                        <Gruppo data={r.data!} iscritti={voci.filter((v) => v.dataId === r.data!.id)} />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <div className="sticky bottom-24 mt-2">
          <Link href={`/agenda/demo/prenota?giorno=${giorno}`} className="bottone shadow-lg">
            + Nuova prenotazione
          </Link>
        </div>
      </main>
    </>
  );
}

function DatiTelefonata(props: {
  scelte?: { etichetta: string; opzioni: { id: string; nome: string }[] }[];
} & ({ servizio: string; inizio: Date } | { data: string; posti: number })) {
  const { stato, cambia, adesso, vai } = useDemo();
  return (
    <Modulo
      classe="flex flex-col gap-3"
      salva={(dati) => {
        const cliente = {
          nome: testo(dati, "nome"),
          telefono: testo(dati, "telefono"),
          email: testo(dati, "email"),
          note: testo(dati, "note"),
        };
        const esito =
          "data" in props
            ? prenotaGruppo(
                stato,
                { dataId: props.data, partecipanti: Number(dati.get("partecipanti")), cliente },
                adesso,
                true,
              )
            : prenota(
                stato,
                {
                  servizioId: props.servizio,
                  inizio: props.inizio,
                  cliente,
                  preferite: dati.getAll("scelta").map(String).filter(Boolean),
                },
                adesso,
                true,
              );
        if (!esito.ok)
          return esito.motivo === "dati"
            ? Object.values(esito.errori).join(" ")
            : "Questo orario non è più disponibile.";
        cambia(esito.stato);
        const quale = esito.stato.prenotazioni.at(-1)!;
        vai(`/agenda/demo?giorno=${oggiRoma(quale.inizio)}`);
      }}
    >
      {"data" in props && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Quante persone?
          <select name="partecipanti" className="campo">
            {Array.from({ length: props.posti }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {(
        [
          ["nome", "Nome e cognome", "text", true],
          ["telefono", "Telefono", "tel", true],
          ["email", "Email (facoltativa)", "email", false],
        ] as const
      ).map(([nome, etichetta, tipo, obbligatorio]) => (
        <label key={nome} className="flex flex-col gap-1.5 text-sm font-semibold">
          {etichetta}
          <input name={nome} type={tipo} autoComplete="off" required={obbligatorio} className="campo" />
        </label>
      ))}
      {props.scelte?.map((s, i) => (
        <label key={i} className="flex flex-col gap-1.5 text-sm font-semibold">
          {s.etichetta}
          <select name="scelta" className="campo">
            <option value="">Automatico</option>
            {s.opzioni.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Note (facoltative)
        <textarea name="note" rows={2} maxLength={500} className="campo" />
      </label>
      <button className="bottone">Salva prenotazione</button>
    </Modulo>
  );
}

export function NuovaPrenotazione() {
  const { stato, adesso, query, vai } = useDemo();
  const oggi = oggiRoma(adesso);
  const chiesto = query.get("giorno");
  const giorno = chiesto && validaGiorno(chiesto) && chiesto >= oggi ? chiesto : oggi;
  const attivi = stato.servizi.filter((s) => s.attivo);
  const servizio = attivi.find((s) => s.id === query.get("servizio")) ?? attivi[0];
  const cornice = (children: React.ReactNode) => (
    <Pagina
      titolo="Nuova prenotazione"
      attivita={stato.attivita.nome}
      ritorno={{ href: `/agenda/demo?giorno=${giorno}`, testo: "Agenda" }}
    >
      {children}
    </Pagina>
  );
  if (!servizio) return cornice(<p>Non c&apos;è nessun servizio attivo.</p>);

  const selettore = (
    <Modulo
      classe="flex flex-col gap-2 text-sm"
      salva={(dati) =>
        vai(`/agenda/demo/prenota?servizio=${testo(dati, "servizio")}&giorno=${testo(dati, "giorno")}`)
      }
    >
      <label className="flex flex-col gap-1">
        Servizio
        <select name="servizio" defaultValue={servizio.id} className="campo">
          {attivi.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome} ({s.durataMinuti} min{s.capienzaMax > 1 ? ", gruppo" : ""})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        Giorno
        <input type="date" name="giorno" min={oggi} defaultValue={giorno} className="campo" />
      </label>
      <button className="bottone-bordo">
        {servizio.capienzaMax > 1 ? "Mostra date" : "Mostra orari"}
      </button>
    </Modulo>
  );
  const base = `/agenda/demo/prenota?servizio=${servizio.id}&giorno=${giorno}`;

  if (servizio.capienzaMax > 1) {
    const date = sessioni(
      stato,
      romaInUtc(giorno, "00:00")!,
      romaInUtc(aggiungiGiorni(giorno, 200), "00:00")!,
    ).filter((d) => d.servizio.id === servizio.id && d.posti > 0 && d.inizio > adesso);
    const scelta = date.find((d) => d.id === query.get("data"));
    return cornice(
      <>
        {selettore}
        {!date.length && (
          <Vuoto titolo="Nessuna data con posti liberi" href="/agenda/demo/gruppi" azione="Programma delle date" />
        )}
        <ul className="flex flex-col gap-2">
          {date.slice(0, 20).map((d) => (
            <li key={d.id}>
              <Link
                href={`${base}&data=${d.id}`}
                aria-current={d === scelta ? "true" : undefined}
                className={`flex justify-between rounded-lg border px-3 py-2 ${
                  d === scelta ? "border-blu bg-blu text-white" : "border-linea hover:border-blu"
                }`}
              >
                <span className="first-letter:uppercase">
                  {giornoLungo(oggiRoma(d.inizio))}, {oraRoma(d.inizio)}
                </span>
                <span>{d.posti} liberi</span>
              </Link>
            </li>
          ))}
        </ul>
        {scelta && <DatiTelefonata key={scelta.id} data={scelta.id} posti={scelta.posti} />}
      </>,
    );
  }

  const slot = orariLiberi(
    { ...stato, servizi: stato.servizi.map((s) => ({ ...s, anticipoMinimoMinuti: 0 })) },
    servizio.id,
    giorno,
    adesso,
  );
  const scelto = slot.find((s) => s.inizio.toISOString() === query.get("ora"));

  return cornice(
    <>
      {selettore}
      <h2 className="font-semibold first-letter:uppercase">{giornoLungo(giorno)}</h2>
      {!slot.length ? (
        <p>Nessun orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 font-semibold tabular-nums">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${base}&ora=${s.inizio.toISOString()}`}
              aria-current={s === scelto ? "time" : undefined}
              className={`rounded-lg border px-3 py-2 text-center ${
                s === scelto ? "border-blu bg-blu text-white" : "border-linea hover:border-blu"
              }`}
            >
              {oraRoma(s.inizio)}
            </Link>
          ))}
        </div>
      )}
      {scelto && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">
            {servizio.nome} alle {oraRoma(scelto.inizio)}
          </h2>
          <DatiTelefonata
            key={scelto.inizio.toISOString()}
            servizio={servizio.id}
            inizio={scelto.inizio}
            scelte={servizio.requisiti.flatMap((r) =>
              Array.from({ length: r.quantita }, (_, i) => ({
                etichetta:
                  stato.tipi.find((t) => t.id === r.tipoId)!.nomeSingolare +
                  (r.quantita > 1 ? ` ${i + 1}` : ""),
                opzioni: scelto.libere[r.tipoId].map((id) => ({ id, nome: nomiRisorse(stato, [id])[0] })),
              })),
            )}
          />
        </section>
      )}
    </>,
  );
}

export function Gruppi() {
  const { stato, cambia, adesso } = useDemo();
  const oggi = oggiRoma(adesso);
  const servizi = stato.servizi.filter((s) => s.attivo && s.capienzaMax > 1);
  const [scelto, setScelto] = useState(servizi[0]?.id);
  const [esito, setEsito] = useState<{ create: number; saltate: { giorno: string; motivo: string }[] } | null>(null);
  const servizio = servizi.find((s) => s.id === scelto) ?? servizi[0];

  return (
    <Pagina titolo="Date di gruppo" attivita={stato.attivita.nome}>
      <p className="text-sm text-tenue">
        I clienti potranno iscriversi alle date che programmi qui, finché ci sono posti.
      </p>
      {servizio ? (
        <Modulo
          classe="flex flex-col gap-3 text-sm"
          salva={(dati) => {
            const nuovo = creaSessioni(
              stato,
              {
                servizioId: servizio.id,
                giorno: testo(dati, "giorno"),
                ora: testo(dati, "ora"),
                settimane: Number(dati.get("settimane")),
                preferite: dati.getAll("scelta").map(String).filter(Boolean),
              },
              adesso,
            );
            cambia(nuovo.stato);
            setEsito(nuovo);
          }}
        >
          <label className="flex flex-col gap-1">
            Servizio di gruppo
            <select value={servizio.id} onChange={(e) => setScelto(e.target.value)} className="campo">
              {servizi.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} ({s.durataMinuti} min, {s.capienzaMax} posti)
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              Primo giorno
              <input type="date" name="giorno" required min={oggi} defaultValue={oggi} className="campo" />
            </label>
            <label className="flex flex-col gap-1">
              Ora di inizio
              <input type="time" name="ora" required className="campo" />
            </label>
          </div>
          {servizio.requisiti
            .filter((r) => r.per === "sessione")
            .map((r) => (
              <label key={`${servizio.id}-${r.tipoId}`} className="flex flex-col gap-1">
                {stato.tipi.find((t) => t.id === r.tipoId)!.nomeSingolare}
                <select name="scelta" className="campo">
                  <option value="">Automatico</option>
                  {candidate(stato.risorse, servizio.ammesse, r.tipoId).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          <label className="flex flex-col gap-1">
            Ripeti ogni settimana, per quante settimane? (1 = una volta sola)
            <input type="number" name="settimane" min={1} max={MAX_SETTIMANE} defaultValue={1} required className="campo" />
          </label>
          <button className="bottone">Programma</button>
          {esito && (
            <div role="status" className="flex flex-col gap-2">
              <p className={esito.create ? "text-blu-testo" : "text-avviso"}>
                {esito.create === 0
                  ? "Nessuna data aggiunta."
                  : esito.create === 1
                    ? "1 data aggiunta ✓"
                    : `${esito.create} date aggiunte ✓`}
              </p>
              {esito.saltate.length > 0 && (
                <div className="text-avviso">
                  <p>Date saltate:</p>
                  <ul className="list-disc pl-5">
                    {esito.saltate.map((s) => (
                      <li key={s.giorno}>
                        {giornoMedio(s.giorno)}: {s.motivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Link className="text-blu-testo underline" href="/agenda/demo?vista=settimana">
                Vai all&apos;agenda →
              </Link>
            </div>
          )}
        </Modulo>
      ) : (
        <Vuoto titolo="Non hai ancora un servizio di gruppo" href="/agenda/demo/servizi" azione="Vai ai Servizi">
          Creane uno e, nelle opzioni avanzate, metti più di 1 posto.
        </Vuoto>
      )}
    </Pagina>
  );
}

export function Sposta({ id }: { id: string }) {
  const { stato, cambia, adesso, query, vai } = useDemo();
  const p = stato.prenotazioni.find((x) => x.id === id);
  const oggi = oggiRoma(adesso);
  const attuale = p ? oggiRoma(p.inizio) : oggi;
  const cornice = (children: React.ReactNode) => (
    <Pagina
      titolo="Sposta"
      attivita={stato.attivita.nome}
      ritorno={{ href: `/agenda/demo?giorno=${attuale}`, testo: "Agenda" }}
    >
      {children}
    </Pagina>
  );
  if (!p || p.stato !== "confermata" || p.inizio <= adesso)
    return cornice(
      <p>Questa prenotazione non si può spostare: è annullata, in attesa o già iniziata.</p>,
    );
  const servizio = servizioDi(stato, p.servizioId);
  const riepilogo = (
    <RiepilogoDaSpostare
      cliente={p.nome}
      partecipanti={p.partecipanti}
      servizio={servizio.nome}
      quando={quando(p.inizio)}
    />
  );
  const fai = (nuovo: { inizio: Date } | { dataId: string }, verso: Date, scelte: string[] = []) => {
    if (!window.confirm(`Spostare ${p.nome} a ${quando(verso)}?`)) return null;
    const dopo = spostaDaAttivita(stato, id, nuovo, adesso, scelte);
    if (!dopo) return "Orario o scelta non più disponibili: la prenotazione non è cambiata. Riprova.";
    cambia(dopo);
    vai(`/agenda/demo?giorno=${oggiRoma(verso)}&spostata=${id}`);
    return null;
  };

  if (servizio.capienzaMax > 1) {
    const date = sessioni(stato, adesso, new Date(adesso.getTime() + 200 * 86_400_000)).filter(
      (d) => d.servizio.id === servizio.id && d.id !== p.dataId && d.inizio > adesso && d.posti >= p.partecipanti,
    );
    return cornice(
      <>
        {riepilogo}
        <h2 className="font-semibold">Scegli la nuova data</h2>
        {!date.length && (
          <Vuoto titolo="Nessun'altra data con abbastanza posti" href="/agenda/demo/gruppi" azione="Programma delle date" />
        )}
        {date.slice(0, 20).map((d) => (
          <button
            key={d.id}
            type="button"
            className="bottone-bordo"
            onClick={() => {
              const errore = fai({ dataId: d.id }, d.inizio);
              if (errore) window.alert(errore);
            }}
          >
            {quando(d.inizio)} · {d.posti} liberi
          </button>
        ))}
      </>,
    );
  }

  const chiesto = query.get("giorno");
  const giorno = chiesto && validaGiorno(chiesto) && chiesto >= oggi ? chiesto : attuale;
  const slot = orariLiberi(
    { ...stato, servizi: stato.servizi.map((s) => ({ ...s, anticipoMinimoMinuti: 0 })) },
    servizio.id,
    giorno,
    adesso,
    id,
  ).filter((s) => s.inizio.getTime() !== p.inizio.getTime());
  const scelto = slot.find((s) => s.inizio.toISOString() === query.get("ora"));
  const base = `/agenda/demo/sposta/${id}`;

  return cornice(
    <>
      {riepilogo}
      <Modulo
        classe="flex flex-col gap-2 text-sm"
        salva={(dati) => vai(`${base}?giorno=${testo(dati, "giorno")}`)}
      >
        <label className="flex flex-col gap-1">
          Nuovo giorno
          <input type="date" name="giorno" min={oggi} defaultValue={giorno} className="campo" />
        </label>
        <button className="bottone-bordo">Mostra orari</button>
      </Modulo>
      <h2 className="font-semibold first-letter:uppercase">{giornoLungo(giorno)}</h2>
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
          classe="flex flex-col gap-3"
          salva={(dati) =>
            fai({ inizio: scelto.inizio }, scelto.inizio, dati.getAll("scelta").map(String).filter(Boolean))
          }
        >
          <SceltePersone
            scelte={servizio.requisiti.flatMap((r) =>
              Array.from({ length: r.quantita }, (_, i) => ({
                etichetta:
                  stato.tipi.find((t) => t.id === r.tipoId)!.nomeSingolare +
                  (r.quantita > 1 ? ` ${i + 1}` : ""),
                opzioni: scelto.libere[r.tipoId].map((x) => ({ id: x, nome: nomiRisorse(stato, [x])[0] })),
              })),
            )}
          />
          <button className="bottone">Sposta alle {oraRoma(scelto.inizio)}</button>
        </Modulo>
      )}
    </>,
  );
}
