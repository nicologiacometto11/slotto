"use client";

import { useState } from "react";
import {
  annulla,
  chiudiPomeriggio,
  GIORNI_DEMO,
  orariLiberi,
  postiGruppo,
  prenota,
  type Prenotazione,
  type StatoDemo,
} from "@/lib/demo";
import { type Cambia, dati, Giorni, nomeGiorno, Orari, Schermo, servizioDi } from "./comuni";

const SEZIONI = ["Agenda", "Gruppi", "Orari", "Altro"] as const;
type Sezione = (typeof SEZIONI)[number];

export function Attivita({ stato, cambia }: { stato: StatoDemo; cambia: Cambia }) {
  const e = dati(stato);
  const [sezione, setSezione] = useState<Sezione>("Agenda");
  // si apre sul giorno dell'ultima prenotazione arrivata dalla demo
  const [giorno, setGiorno] = useState(
    () => stato.prenotazioni.findLast((p) => p.nuova)?.giorno ?? GIORNI_DEMO[0].data,
  );
  const [telefonata, setTelefonata] = useState<{ servizio: string; nome: string } | null>(null);
  const [avviso, setAvviso] = useState("");
  const nellaDemo = (cosa: string) => setAvviso(`Nell'app vera: ${cosa}`);

  const scheda = (p: Prenotazione, conServizio = true) => (
    <div className="flex flex-col items-start">
      <p
        className={`text-lg leading-snug font-bold ${p.stato === "annullata" ? "line-through opacity-60" : ""}`}
      >
        {p.nome}
      </p>
      <p className="text-sm text-tenue">
        {[conServizio && servizioDi(stato, p.servizioId).nome, p.risorse.join(", ")]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {p.nota && <p className="mt-1 rounded-lg bg-lieve px-3 py-1.5 text-sm">“{p.nota}”</p>}
      {p.stato === "annullata" ? (
        <p className="mt-1 rounded-full border border-errore px-3 py-1 text-xs font-semibold text-errore">
          Annullata
        </p>
      ) : (
        <>
          {p.nuova && (
            <p className="mt-1 rounded-full bg-arancio px-3 py-1 text-xs font-bold text-[#0f172a]">
              {p.spostata
                ? "Spostata dal cliente"
                : p.daSito
                  ? "Nuova dal sito"
                  : "Inserita da te"}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" className="azione !px-3 text-blu-testo" onClick={() => nellaDemo("parte la telefonata al cliente.")}>
              Chiama
            </button>
            <button type="button" className="azione !px-3 text-blu-testo" onClick={() => nellaDemo("copi il link con cui il cliente sposta o disdice.")}>
              Copia link
            </button>
            <button type="button" className="azione !px-3 text-errore" onClick={() => cambia(annulla(stato, p.id))}>
              Annulla
            </button>
          </div>
        </>
      )}
    </div>
  );

  const delGiorno = stato.prenotazioni.filter((p) => p.giorno === giorno);
  const gruppo = e.gruppo;
  const iscritti = delGiorno.filter((p) => p.servizioId === gruppo?.servizioId);
  const righe = [
    ...delGiorno
      .filter((p) => p.servizioId !== gruppo?.servizioId)
      .map((p) => ({ ora: p.ora, p })),
    ...(gruppo && gruppo.giorno === giorno ? [{ ora: gruppo.ora, p: null }] : []),
  ].sort((a, b) => a.ora.localeCompare(b.ora));

  const schedaGruppo = () => {
    if (!gruppo) return null;
    const s = servizioDi(stato, gruppo.servizioId);
    const liberi = postiGruppo(stato, s.id);
    return (
      <>
        <p className="text-lg font-bold">{s.nome} · gruppo</p>
        <p className="text-sm text-tenue">{gruppo.chi}</p>
        <p className="text-sm font-semibold">
          {s.posti - liberi} / {s.posti} iscritti · {liberi === 1 ? "1 posto libero" : `${liberi} posti liberi`}
        </p>
        <div aria-hidden className="mt-1 h-2 max-w-48 overflow-hidden rounded-full bg-linea">
          <div className="h-full rounded-full bg-arancio" style={{ width: `${((s.posti - liberi) / s.posti) * 100}%` }} />
        </div>
      </>
    );
  };

  let contenuto;
  if (telefonata) {
    const singoli = e.servizi.filter((s) => s.posti === 1);
    contenuto = (
      <>
        <button type="button" className="collegamento cursor-pointer self-start" onClick={() => setTelefonata(null)}>
          ← Agenda
        </button>
        <h3 className="text-xl font-bold">Prenotazione al telefono</h3>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Nome del cliente
          <input
            className="campo font-normal"
            value={telefonata.nome}
            maxLength={60}
            onChange={(x) => setTelefonata({ ...telefonata, nome: x.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Servizio
          <select
            className="campo font-normal"
            value={telefonata.servizio}
            onChange={(x) => setTelefonata({ ...telefonata, servizio: x.target.value })}
          >
            {singoli.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <Giorni scelto={giorno} scegli={setGiorno} />
        <p className="text-sm text-tenue">Tocca un orario libero per salvare.</p>
        <Orari
          orari={orariLiberi(stato, telefonata.servizio, giorno).map((o) => o.ora)}
          scegli={(ora) => {
            cambia(
              prenota(stato, {
                servizioId: telefonata.servizio,
                giorno,
                ora,
                nome: telefonata.nome.trim() || "Laura Conti",
                daSito: false,
              }),
            );
            setTelefonata(null);
          }}
        />
      </>
    );
  } else if (sezione === "Agenda") {
    contenuto = (
      <>
        <Giorni scelto={giorno} scegli={setGiorno} />
        {!righe.length && <p className="text-sm text-tenue">Nessuna prenotazione.</p>}
        <ul className="flex flex-col gap-2">
          {righe.map((r) => (
            <li
              key={r.p?.id ?? "gruppo"}
              className={`carta flex flex-col gap-1 ${r.p ? "" : "border-l-6 !border-l-arancio"} ${
                r.p?.nuova && r.p.stato === "confermata" ? "!border-[3px] !border-arancio" : ""
              }`}
            >
              <p className="text-xl font-extrabold tabular-nums">{r.ora}</p>
              {r.p ? (
                scheda(r.p)
              ) : (
                <>
                  {schedaGruppo()}
                  <ul className="divide-y divide-linea border-t border-linea">
                    {iscritti.map((p) => (
                      <li key={p.id} className="py-2">
                        {scheda(p, false)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="bottone"
          onClick={() =>
            setTelefonata({ servizio: e.servizi.find((s) => s.posti === 1)!.id, nome: "Laura Conti" })
          }
        >
          + Nuova prenotazione
        </button>
      </>
    );
  } else if (sezione === "Gruppi") {
    contenuto = gruppo ? (
      <>
        <h3 className="text-xl font-bold">Date di gruppo</h3>
        <div className="carta border-l-6 !border-l-arancio">
          <p className="font-extrabold">
            {nomeGiorno(gruppo.giorno)} alle {gruppo.ora}
          </p>
          {schedaGruppo()}
        </div>
        <button
          type="button"
          className="bottone-bordo"
          onClick={() => nellaDemo("programmi nuove date, anche ripetute ogni settimana.")}
        >
          + Programma altre date
        </button>
      </>
    ) : (
      <>
        <h3 className="text-xl font-bold">Date di gruppo</h3>
        <p className="text-tenue">
          Questo salone non fa corsi di gruppo. Prova l&apos;esempio del maneggio per vedere
          date, iscritti e posti liberi.
        </p>
      </>
    );
  } else if (sezione === "Orari") {
    contenuto = (
      <>
        <h3 className="text-xl font-bold">Orari e chiusure</h3>
        <div className="carta">
          <p className="font-semibold">Lunedì – sabato</p>
          <p className="text-lg tabular-nums">09:00–13:00 · 15:00–19:00</p>
        </div>
        <button
          type="button"
          aria-pressed={stato.pomeriggioChiuso}
          className={stato.pomeriggioChiuso ? "bottone" : "bottone-bordo"}
          onClick={() => cambia(chiudiPomeriggio(stato, !stato.pomeriggioChiuso))}
        >
          {stato.pomeriggioChiuso ? "Domani pomeriggio: chiuso ✓ (riapri)" : "Chiudi domani pomeriggio"}
        </button>
        <p className="text-sm text-tenue">
          Ferie, festivi o imprevisti: gli orari bloccati spariscono subito dalla pagina dei
          clienti. Prova: chiudi e torna alla vista cliente.
        </p>
      </>
    );
  } else {
    contenuto = (
      <>
        <h3 className="text-xl font-bold">La tua pagina per i clienti</h3>
        <p className="rounded-lg bg-lieve px-3 py-2 font-mono text-sm break-all">
          slotto.eu/{e.slug}
        </p>
        <button
          type="button"
          className="bottone"
          onClick={() => nellaDemo("copi o condividi il link su WhatsApp, Instagram o il tuo sito.")}
        >
          Copia link
        </button>
        <h3 className="mt-2 text-lg font-bold">Servizi</h3>
        {e.servizi.map((s) => (
          <div key={s.id} className="carta">
            <p className="font-semibold">{s.nome}</p>
            <p className="text-sm text-tenue">
              {s.durata} min · {s.prezzo} €{s.posti > 1 && ` · ${s.posti} posti`}
            </p>
          </div>
        ))}
        <p className="text-sm text-tenue">
          Decidi tu servizi, prezzi, persone e cose, orari, logo e collaboratori.
        </p>
      </>
    );
  }

  return (
    <Schermo
      titolo={e.nome}
      sotto={sezione}
      barra={
        <nav aria-label="Sezioni della demo" className="grid grid-cols-4 gap-1 border-t border-linea bg-carta p-2">
          {SEZIONI.map((s) => (
            <button
              key={s}
              type="button"
              aria-current={s === sezione ? "page" : undefined}
              onClick={() => {
                setSezione(s);
                setTelefonata(null);
                setAvviso("");
              }}
              className={`min-h-12 cursor-pointer rounded-xl text-xs font-semibold ${
                s === sezione ? "bg-blu-lieve text-blu-testo" : "text-tenue"
              }`}
            >
              {s}
            </button>
          ))}
        </nav>
      }
    >
      {avviso && (
        <p role="status" className="rounded-xl bg-blu-lieve px-4 py-3 text-sm font-semibold text-blu-testo">
          {avviso}
        </p>
      )}
      {contenuto}
    </Schermo>
  );
}
