"use client";

import Link from "next/link";
import { useState } from "react";
import { aggiungiChiusura, aggiungiFascia, prenotazioniNelPeriodo } from "@/lib/demo";
import { aggiungiGiorni, oggiRoma, oraRoma } from "@/lib/tempo";
import { DateChiusura } from "../agenda/[slug]/orari/date-chiusura";
import { Pagina } from "../agenda/[slug]/pagina";
import { giornoConAnno as nomeData, Modulo, testo, useDemo } from "./comuni";

const GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
const aggiungi = "min-h-12 cursor-pointer rounded-xl bg-blu px-4 text-sm font-bold text-white";
const riquadro = "carta flex flex-col gap-3";

function periodo(inizio: Date, fine: Date) {
  const dal = oggiRoma(inizio);
  const intere = oraRoma(inizio) === "00:00" && oraRoma(fine) === "00:00";
  const al = intere ? aggiungiGiorni(oggiRoma(fine), -1) : oggiRoma(fine);
  if (intere) return dal === al ? nomeData(dal) : `${nomeData(dal)} → ${nomeData(al)}`;
  return dal === al
    ? `${nomeData(dal)}, ${oraRoma(inizio)}–${oraRoma(fine)}`
    : `${nomeData(dal)} ${oraRoma(inizio)} → ${nomeData(al)} ${oraRoma(fine)}`;
}

export function Orari() {
  const { stato, cambia, adesso } = useDemo();
  const [di, setDi] = useState<string | null>(null);
  const risorse = stato.risorse.filter((r) => r.attiva);
  const scelta = risorse.find((r) => r.id === di);
  const fasce = stato.orari
    .filter((o) => o.risorsaId === (scelta?.id ?? null))
    .sort((a, b) => a.dalle.localeCompare(b.dalle));
  const chiusure = stato.chiusure
    .filter((c) => c.fine > adesso)
    .sort((a, b) => a.inizio.getTime() - b.inizio.getTime());

  return (
    <Pagina titolo="Orari" attivita={stato.attivita.nome}>
      <section className={riquadro}>
        <h2 className="font-semibold">Orario settimanale</h2>
        <div role="group" aria-label="Di chi" className="flex flex-wrap gap-2">
          {[{ id: null, nome: "Apertura" }, ...risorse].map((r) => (
            <button
              key={r.id ?? "apertura"}
              type="button"
              aria-pressed={r.id === (scelta?.id ?? null)}
              onClick={() => setDi(r.id)}
              className={`flex min-h-11 cursor-pointer items-center rounded-xl border-[1.5px] px-4 text-sm font-semibold ${
                r.id === (scelta?.id ?? null) ? "border-blu bg-blu text-white" : "border-linea"
              }`}
            >
              {r.nome}
            </button>
          ))}
        </div>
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
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg tabular-nums">
                      {o.dalle}–{o.alle}
                    </span>
                    <button
                      type="button"
                      className="azione text-errore"
                      onClick={() =>
                        cambia({ ...stato, orari: stato.orari.filter((x) => x.id !== o.id) })
                      }
                    >
                      Togli
                    </button>
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
        <Modulo
          key={scelta?.id ?? "apertura"}
          svuota
          classe="flex flex-col gap-2"
          salva={(dati) => {
            const esito = aggiungiFascia(
              stato,
              scelta?.id ?? null,
              dati.getAll("giorno").map(Number),
              testo(dati, "dalle"),
              testo(dati, "alle"),
            );
            if (!esito.ok) return esito.errore;
            cambia(esito.stato);
          }}
        >
          <fieldset>
            <legend className="mb-2 font-semibold">Aggiungi una fascia nei giorni:</legend>
            <div className="grid grid-cols-4 gap-2">
              {GIORNI.map((nome, i) => (
                <label key={nome} className="gettone !px-1">
                  <input type="checkbox" name="giorno" value={i + 1} className="sr-only" />
                  {nome.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
            <label className="flex flex-col gap-1">
              Dalle <input type="time" name="dalle" required className="campo" />
            </label>
            <label className="flex flex-col gap-1">
              Alle <input type="time" name="alle" required className="campo" />
            </label>
          </div>
          <button className={aggiungi}>Aggiungi</button>
          <p className="text-sm text-tenue">
            Per la pausa pranzo aggiungi due fasce (es. 09:00–13:00 e 15:00–19:00).
          </p>
        </Modulo>
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Chiusure e assenze</h2>
        {!chiusure.length && <p className="text-sm text-tenue">Nessuna in programma.</p>}
        <ul className="divide-y divide-linea">
          {chiusure.map((x) => {
            const dentro = prenotazioniNelPeriodo(stato, x);
            return (
              <li key={x.id} className="flex flex-col gap-1 py-2 text-sm">
                <div className="flex flex-col items-start gap-2">
                  <p>
                    <span className="font-medium">
                      {stato.risorse.find((r) => r.id === x.risorsaId)?.nome ?? "Tutta l'attività"}
                    </span>{" "}
                    · {periodo(x.inizio, x.fine)}
                    {x.motivo && <span className="text-tenue"> · {x.motivo}</span>}
                  </p>
                  <button
                    type="button"
                    className="azione text-errore"
                    onClick={() => {
                      if (window.confirm("Togliere questa chiusura?"))
                        cambia({ ...stato, chiusure: stato.chiusure.filter((c) => c.id !== x.id) });
                    }}
                  >
                    togli
                  </button>
                </div>
                {dentro.length > 0 && (
                  <div className="text-avviso">
                    <p>Prenotazioni già prese in questo periodo (da avvisare):</p>
                    <ul>
                      {dentro.map((p) => (
                        <li key={p.id}>
                          <Link className="underline" href={`/agenda/demo?giorno=${oggiRoma(p.inizio)}`}>
                            {nomeData(oggiRoma(p.inizio))} {oraRoma(p.inizio)} · {p.nome}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <Modulo
          svuota
          classe="flex flex-col gap-2 text-sm"
          salva={(dati) => {
            const esito = aggiungiChiusura(
              stato,
              {
                risorsaId: testo(dati, "risorsa") || null,
                dal: testo(dati, "dal"),
                al: testo(dati, "al"),
                dalle: testo(dati, "dalle"),
                alle: testo(dati, "alle"),
                motivo: testo(dati, "motivo"),
              },
              adesso,
            );
            if (!esito.ok) return esito.errore;
            cambia(esito.stato);
          }}
        >
          <p className="font-medium">Aggiungi una chiusura</p>
          <label className="flex flex-col gap-1">
            Chi
            <select name="risorsa" className="campo">
              <option value="">Tutta l&apos;attività</option>
              {risorse.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <DateChiusura classe="campo" />
            <label className="flex flex-col gap-1">
              Dalle (facoltativo) <input type="time" name="dalle" className="campo" />
            </label>
            <label className="flex flex-col gap-1">
              Alle (facoltativo) <input type="time" name="alle" className="campo" />
            </label>
          </div>
          <input name="motivo" placeholder="Motivo (facoltativo)" maxLength={200} className="campo" />
          <p className="text-tenue">
            Senza orari vale tutto il giorno. Le prenotazioni già prese non vengono annullate.
          </p>
          <button className={aggiungi}>Blocca</button>
        </Modulo>
      </section>
    </Pagina>
  );
}
