"use client";

// "Altro" e le pagine di configurazione. Quello che si cambia qui si vede subito
// nella pagina del cliente.
import Link from "next/link";
import { useState } from "react";
import { GIORNI_PROVA } from "@/lib/abbonamento";
import { nuovoId, type Servizio, type Stato } from "@/lib/demo";
import { Intestazione } from "../agenda/[slug]/intestazione";
import { Pagina } from "../agenda/[slug]/pagina";
import { RiquadroAbbonamento } from "../riquadro-abbonamento";
import { RiquadroNotifiche } from "../riquadro-notifiche";
import { SceltaConferma } from "../richieste";
import { SelettoreTema } from "../tema";
import { SitoEQr } from "../sito";
import { Testata } from "../testata";
import { Modulo, testo, useDemo } from "./comuni";

const riquadro = "carta flex flex-col gap-3";
const aggiungi = "min-h-12 cursor-pointer rounded-xl bg-blu px-4 text-sm font-bold text-white";
const ritorno = { href: "/agenda/demo/altro", testo: "Altro" };
const virgola = (n: number) => String(n).replace(".", ",");
const numero = (valore: string) => Number(valore.replace(",", ".") || 0);

const PAGINE = [
  ["sito", "Sito e QR code", "Pulsante per il tuo sito e codice da stampare"],
  ["dati", "Dati attività", "Nome, contatti e logo"],
  ["impostazioni", "Persone e cose", "Chi o cosa si prenota"],
  ["servizi", "Servizi", "Durata, prezzo e cosa serve"],
  ["accessi", "Collaboratori", "Facoltativo"],
] as const;

function Elimina(props: { testo: string; conferma: string; fai: () => void; classe?: string }) {
  return (
    <button
      type="button"
      className={`azione ${props.classe ?? "text-errore"}`}
      onClick={() => {
        if (!props.conferma || window.confirm(props.conferma)) props.fai();
      }}
    >
      {props.testo}
    </button>
  );
}

export function Altro({ ricomincia }: { ricomincia: () => void }) {
  const { stato, cambia, adesso, vai } = useDemo();
  const [copiato, setCopiato] = useState(false);
  const [salvato, setSalvato] = useState(false);
  const [confermaSalvata, setConferma] = useState(false);
  const [notifiche, setNotifiche] = useState(false);
  return (
    <>
      <Intestazione titolo="Altro" attivita={stato.attivita.nome} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-4">
        <section className="carta flex flex-col gap-3">
          <h2 className="text-lg font-bold">La tua pagina per i clienti</h2>
          <p className="rounded-lg bg-lieve px-3 py-2 font-mono text-sm break-all">
            https://slotto.eu/studio-chioma
          </p>
          <button type="button" className="bottone" onClick={() => setCopiato(true)}>
            {copiato ? "Link copiato ✓" : "Copia link"}
          </button>
          <button type="button" className="bottone-bordo" onClick={() => vai("/demo")}>
            Apri
          </button>
        </section>

        <RiquadroNotifiche
          stato={notifiche ? "accese" : "spente"}
          accendi={() => setNotifiche(true)}
          spegni={() => setNotifiche(false)}
          prova={() =>
            window.alert(
              `Nella demo non arriva niente. Nella tua agenda vedresti:\n\nNuova prenotazione\nMario Rossi · Taglio · mar 12 gen, 10:00`,
            )
          }
        />

        {/* nella demo si mostra soltanto: l'app si installa dalla propria agenda */}
        <section className="carta flex flex-col gap-3">
          <h2 className="text-lg font-bold">Installa l&apos;app</h2>
          <p className="text-sm text-tenue">
            L&apos;agenda con la sua icona sul telefono, a schermo intero.
          </p>
          <button
            type="button"
            className="bottone"
            onClick={() => window.alert("Nella demo non si installa niente: si fa dalla propria agenda.")}
          >
            Installa Slotto
          </button>
        </section>

        <Link
          href="/agenda/demo/clienti"
          className="scelta flex items-center justify-between gap-3"
        >
          <span>
            <span className="block text-lg font-semibold">Clienti</span>
            <span className="text-sm text-tenue">Contatti, storico e note private</span>
          </span>
          <span aria-hidden className="text-2xl text-arancio">
            ›
          </span>
        </Link>

        <nav aria-label="Impostazioni" className="flex flex-col gap-2">
          {PAGINE.map(([pagina, nome, spiegazione]) => (
            <Link
              key={pagina}
              href={`/agenda/demo/${pagina}`}
              className="scelta flex items-center justify-between gap-3"
            >
              <span>
                <span className="block text-lg font-semibold">{nome}</span>
                <span className="text-sm text-tenue">{spiegazione}</span>
              </span>
              <span aria-hidden className="text-2xl text-arancio">
                ›
              </span>
            </Link>
          ))}
        </nav>

        <section className="carta flex flex-col gap-2">
          <h2 className="text-lg font-bold">Conferma delle prenotazioni</h2>
          <Modulo
            classe="flex flex-col gap-3"
            salva={(dati) => {
              const confermaManuale = dati.get("conferma") === "manuale";
              cambia({ ...stato, attivita: { ...stato.attivita, confermaManuale } });
              setConferma(true);
            }}
          >
            <SceltaConferma manuale={stato.attivita.confermaManuale} />
            <button className="bottone">Salva</button>
            {confermaSalvata && <p role="status" className="text-sm text-blu-testo">Salvato ✓</p>}
          </Modulo>
        </section>

        <section className="carta flex flex-col gap-2">
          <h2 className="text-lg font-bold">Disdette e spostamenti</h2>
          <Modulo
            classe="flex flex-col gap-3"
            salva={(dati) => {
              cambia({
                ...stato,
                attivita: { ...stato.attivita, preavvisoOre: Number(dati.get("ore")) },
              });
              setSalvato(true);
            }}
          >
            <label className="flex flex-col gap-1.5 text-sm">
              I clienti possono farlo fino a quante ore prima? (0 = fino all&apos;inizio)
              <input
                type="number"
                name="ore"
                min={0}
                max={720}
                required
                defaultValue={stato.attivita.preavvisoOre}
                className="campo"
              />
            </label>
            <button className="bottone">Salva</button>
            {salvato && <p role="status" className="text-sm text-blu-testo">Salvato ✓</p>}
          </Modulo>
        </section>

        <RiquadroAbbonamento
          attivita={{ nome: stato.attivita.nome, slug: "studio-chioma" }}
          // come un'attività appena registrata
          stato={{
            tipo: "prova",
            attivo: true,
            fino: new Date(adesso.getTime() + GIORNI_PROVA * 86_400_000),
          }}
          chiudi={() =>
            window.alert("Nella demo non si invia niente: nell'app vera si apre un'email per Slotto.")
          }
        />

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-tenue">Tema</h2>
          <SelettoreTema />
        </section>

        <section className="carta flex flex-col items-center gap-3 !border-blu text-center">
          <p className="text-xl font-bold">Ti piace? Fallo con la tua attività</p>
          <p className="text-tenue">14 giorni di prova gratuita. La configuri in pochi minuti.</p>
          <Link href="/registrati" className="bottone">
            Prova gratis per 14 giorni
          </Link>
        </section>
        <button type="button" className="collegamento cursor-pointer self-center" onClick={ricomincia}>
          Ricomincia la demo
        </button>
        <Link href="/" className="bottone-bordo">
          Esci
        </Link>
      </main>
    </>
  );
}

export function Sito() {
  const { stato } = useDemo();
  return (
    <Pagina titolo="Sito e QR code" attivita={stato.attivita.nome} ritorno={ritorno}>
      {/* il codice QR porta alla demo, così inquadrandolo si apre qualcosa di vero */}
      <SitoEQr nome={stato.attivita.nome} indirizzo="https://slotto.eu/demo" demo />
    </Pagina>
  );
}

export function DatiAttivita() {
  const { stato, cambia } = useDemo();
  const [salvato, setSalvato] = useState(false);
  const a = stato.attivita;
  const metti = (cambio: Partial<Stato["attivita"]>) =>
    cambia({ ...stato, attivita: { ...a, ...cambio } });
  return (
    <Pagina titolo="Dati attività" attivita={a.nome} ritorno={ritorno}>
      <h2 className="text-sm text-tenue">Così ti vedono i clienti:</h2>
      <div className="overflow-hidden rounded-2xl">
        <Testata attivita={a} />
      </div>
      <section className={riquadro}>
        <h2 className="font-semibold">Dati dell&apos;attività</h2>
        <Modulo
          classe="flex flex-col gap-3 text-sm"
          salva={(dati) => {
            const nome = testo(dati, "nome").trim();
            if (!nome) return "Scrivi il nome.";
            metti({
              nome,
              indirizzo: testo(dati, "indirizzo").trim() || null,
              telefono: testo(dati, "telefono").trim() || null,
            });
            setSalvato(true);
          }}
        >
          <label className="flex flex-col gap-1">
            Nome
            <input name="nome" defaultValue={a.nome} required maxLength={80} className="campo" />
          </label>
          <label className="flex flex-col gap-1">
            Indirizzo (facoltativo)
            <input name="indirizzo" defaultValue={a.indirizzo ?? ""} maxLength={200} className="campo" />
          </label>
          <label className="flex flex-col gap-1">
            Telefono per i clienti (facoltativo)
            <input name="telefono" type="tel" defaultValue={a.telefono ?? ""} className="campo" />
          </label>
          <button className="bottone">Salva</button>
          {salvato && <p role="status" className="text-blu-testo">Salvato ✓</p>}
        </Modulo>
      </section>
      <section className={riquadro}>
        <h2 className="font-semibold">Logo</h2>
        <label className="flex flex-col gap-1 text-sm">
          Immagine PNG o JPG (nella demo resta sul tuo dispositivo)
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="w-full font-normal file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-[1.5px] file:border-solid file:border-blu-testo file:bg-transparent file:px-4 file:font-semibold file:text-blu-testo"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) metti({ logoUrl: URL.createObjectURL(file) });
            }}
          />
        </label>
        {a.logoUrl && (
          <button type="button" className="azione self-start text-errore" onClick={() => metti({ logoUrl: null })}>
            Togli il logo
          </button>
        )}
      </section>
    </Pagina>
  );
}

export function PersoneECose() {
  const { stato, cambia } = useDemo();
  /** Chi ha prenotazioni non si può eliminare, solo disattivare. */
  const usata = (id: string) =>
    stato.prenotazioni.some((p) => p.risorse.includes(id)) ||
    stato.date.some((d) => d.risorse.includes(id));
  const aggiorna = (id: string, cambio: { nome?: string; attiva?: boolean }) =>
    cambia({
      ...stato,
      risorse: stato.risorse.map((r) => (r.id === id ? { ...r, ...cambio } : r)),
    });

  return (
    <Pagina titolo="Persone e cose" attivita={stato.attivita.nome} ritorno={ritorno}>
      <div className="flex flex-col gap-1">
        <p className="font-medium">Chi o cosa serve per fare una prenotazione?</p>
        <p className="text-sm text-tenue">
          Per esempio, un maneggio ha istruttori e cavalli; un parrucchiere operatori e
          poltrone. Creane un gruppo per ciascuno, poi scrivi i nomi.
        </p>
      </div>
      {stato.tipi.map((tipo) => (
        <section key={tipo.id} className={riquadro}>
          <h2 className="font-semibold">{tipo.nomePlurale}</h2>
          {stato.risorse
            .filter((r) => r.tipoId === tipo.id)
            .map((r) => (
              <div key={r.id} className="flex flex-col gap-2 border-b border-linea pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Modulo
                    classe="flex w-full items-center gap-2"
                    salva={(dati) => aggiorna(r.id, { nome: testo(dati, "nome").trim() || r.nome })}
                  >
                    <input
                      name="nome"
                      aria-label="Nome"
                      defaultValue={r.nome}
                      required
                      maxLength={60}
                      className={`campo min-w-0 flex-1 ${r.attiva ? "" : "line-through opacity-50"}`}
                    />
                    <button className="azione text-blu-testo">Salva</button>
                  </Modulo>
                  {r.attiva ? (
                    <Elimina
                      testo="Disattiva"
                      conferma={`Disattivare ${r.nome}? Non sarà più prenotabile.`}
                      fai={() => aggiorna(r.id, { attiva: false })}
                    />
                  ) : (
                    <Elimina testo="Riattiva" classe="text-blu-testo" conferma="" fai={() => aggiorna(r.id, { attiva: true })} />
                  )}
                  {!usata(r.id) && (
                    <Elimina
                      testo="Elimina"
                      conferma={`Eliminare ${r.nome}? Si cancellano anche i suoi orari e le sue assenze. Non si può annullare.`}
                      fai={() =>
                        cambia({
                          ...stato,
                          risorse: stato.risorse.filter((x) => x.id !== r.id),
                          orari: stato.orari.filter((x) => x.risorsaId !== r.id),
                          chiusure: stato.chiusure.filter((x) => x.risorsaId !== r.id),
                        })
                      }
                    />
                  )}
                </div>
              </div>
            ))}
          <Modulo
            svuota
            classe="flex flex-wrap gap-2"
            salva={(dati) => {
              const nome = testo(dati, "nome").trim();
              if (!nome) return "Scrivi il nome.";
              cambia({
                ...stato,
                contatore: stato.contatore + 1,
                risorse: [...stato.risorse, { id: nuovoId(stato), tipoId: tipo.id, nome, attiva: true }],
              });
            }}
          >
            <input
              name="nome"
              aria-label={`Nuovo: ${tipo.nomeSingolare}`}
              placeholder={`Nome (${tipo.nomeSingolare.toLowerCase()})`}
              required
              maxLength={60}
              className="campo min-w-0 flex-1"
            />
            <button className={aggiungi}>Aggiungi</button>
          </Modulo>
        </section>
      ))}
      <details className={`${riquadro} text-sm`}>
        <summary className="cursor-pointer font-semibold">+ Altro gruppo</summary>
        <Modulo
          svuota
          classe="flex flex-col gap-3 text-sm"
          salva={(dati) => {
            const nomeSingolare = testo(dati, "singolare").trim();
            const nomePlurale = testo(dati, "plurale").trim();
            if (!nomeSingolare || !nomePlurale) return "Scrivi entrambi i nomi.";
            cambia({
              ...stato,
              contatore: stato.contatore + 1,
              tipi: [...stato.tipi, { id: nuovoId(stato), nomeSingolare, nomePlurale }],
            });
          }}
        >
          <label className="flex flex-col gap-1">
            Come si chiama uno?
            <input name="singolare" placeholder="Istruttore" required maxLength={60} className="campo" />
          </label>
          <label className="flex flex-col gap-1">
            E quando sono più di uno?
            <input name="plurale" placeholder="Istruttori" required maxLength={60} className="campo" />
          </label>
          <button className={`${aggiungi} self-start`}>Crea gruppo</button>
        </Modulo>
      </details>
      <Link className="bottone" href="/agenda/demo/orari">
        Avanti: orari di apertura →
      </Link>
    </Pagina>
  );
}

/** Legge i campi di un servizio; torna l'errore o il servizio. */
function leggiServizio(stato: Stato, dati: FormData, prima?: Servizio): string | Servizio {
  const nome = testo(dati, "nome").trim();
  const durata = numero(testo(dati, "durata"));
  const prezzo = testo(dati, "prezzo").trim();
  const posti = numero(testo(dati, "posti"));
  const serve = dati.getAll("serve").map(String);
  if (!nome) return "Scrivi il nome del servizio.";
  if (!Number.isInteger(durata) || durata < 5 || durata > 720)
    return "La durata va da 5 a 720 minuti.";
  if (prezzo && !(numero(prezzo) >= 0)) return "Il prezzo non è valido.";
  if (!Number.isInteger(posti) || posti < 1 || posti > 100) return "I posti vanno da 1 a 100.";
  if (!serve.length) return "Scegli cosa serve per questo servizio.";
  return {
    id: prima?.id ?? nuovoId(stato),
    nome,
    durataMinuti: durata,
    prezzoCentesimi: prezzo ? Math.round(numero(prezzo) * 100) : null,
    capienzaMax: posti,
    bufferMinuti: Math.max(0, numero(testo(dati, "pausa")) || 0),
    anticipoMinimoMinuti: Math.max(0, Math.round(numero(testo(dati, "anticipo")) * 60) || 0),
    attivo: prima?.attivo ?? true,
    passoMinuti: Number(testo(dati, "passo")) || null,
    requisiti: serve.map((tipoId) => ({
      tipoId,
      quantita: Math.max(1, Number(dati.get(`q-${tipoId}`)) || 1),
      per: dati.get(`per-${tipoId}`) === "partecipante" ? "partecipante" : "sessione",
    })),
    ammesse: dati.getAll("ammessa").map(String),
  };
}

function Campi({ servizio: s }: { servizio?: Servizio }) {
  const { stato } = useDemo();
  const requisito = (tipoId: string) => s?.requisiti.find((x) => x.tipoId === tipoId);
  const campo = (nome: string, etichetta: string, valore: string | number) => (
    <label className="flex flex-col gap-1">
      {etichetta}
      <input name={nome} inputMode="decimal" defaultValue={valore} className="campo" />
    </label>
  );
  return (
    <>
      <label className="flex flex-col gap-1">
        Nome
        <input name="nome" defaultValue={s?.nome} required maxLength={80} className="campo" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {campo("durata", "Durata (minuti)", s?.durataMinuti ?? 60)}
        {campo(
          "prezzo",
          "Prezzo in € (facoltativo)",
          s?.prezzoCentesimi != null ? virgola(s.prezzoCentesimi / 100) : "",
        )}
      </div>
      <label className="flex flex-col gap-1">
        Ogni quanto può iniziare?
        <select name="passo" defaultValue={s?.passoMinuti ?? ""} className={"campo"}>
          <option value="">Secondo la durata</option>
          {[15, 30, 60].map((m) => (
            <option key={m} value={m}>
              Ogni {m} minuti
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="mb-2 font-semibold">Cosa serve per questo servizio?</legend>
        <div className="flex flex-wrap gap-2">
          {stato.tipi.map((tipo) => (
            <label key={tipo.id} className="gettone">
              <input
                type="checkbox"
                name="serve"
                value={tipo.id}
                defaultChecked={Boolean(requisito(tipo.id))}
                className="sr-only"
              />
              {tipo.nomeSingolare}
            </label>
          ))}
        </div>
      </fieldset>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-tenue">
          Opzioni avanzate
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            {campo("pausa", "Pausa dopo (minuti)", s?.bufferMinuti ?? 0)}
            {campo("posti", "Posti (1 = individuale)", s?.capienzaMax ?? 1)}
            {campo("anticipo", "Anticipo minimo (ore)", virgola((s?.anticipoMinimoMinuti ?? 0) / 60))}
          </div>
          <p className="text-tenue">Le scelte qui sotto valgono solo per ciò che hai spuntato.</p>
          {stato.tipi.map((tipo) => {
            const r = requisito(tipo.id);
            return (
              <fieldset key={tipo.id} className="flex flex-col gap-3 rounded-xl bg-lieve p-3">
                <legend className="float-left w-full text-base font-bold">{tipo.nomePlurale}</legend>
                <div className="grid grid-cols-[6rem_1fr] gap-2">
                  <label className="flex flex-col gap-1 font-semibold">
                    Quantità
                    <input
                      name={`q-${tipo.id}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={20}
                      defaultValue={r?.quantita ?? 1}
                      className="campo !px-3 text-center"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 font-semibold">
                    Si conta
                    <select name={`per-${tipo.id}`} defaultValue={r?.per ?? "sessione"} className="campo">
                      <option value="sessione">in tutto</option>
                      <option value="partecipante">per ogni partecipante</option>
                    </select>
                  </label>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-semibold">Solo questi (facoltativo)</span>
                  <div className="flex flex-wrap gap-2">
                    {stato.risorse
                      .filter((x) => x.tipoId === tipo.id)
                      .map((x) => (
                        <label key={x.id} className="gettone bg-carta">
                          <input
                            type="checkbox"
                            name="ammessa"
                            value={x.id}
                            defaultChecked={s?.ammesse.includes(x.id)}
                            className="sr-only"
                          />
                          {x.nome}
                        </label>
                      ))}
                  </div>
                </div>
              </fieldset>
            );
          })}
          <p className="text-tenue">Se non ne scegli nessuno, vanno bene tutti.</p>
        </div>
      </details>
    </>
  );
}

export function Servizi() {
  const { stato, cambia } = useDemo();
  const [salvato, setSalvato] = useState<string | null>(null);
  const metti = (s: Servizio) =>
    cambia({ ...stato, servizi: stato.servizi.map((x) => (x.id === s.id ? s : x)) });

  return (
    <Pagina titolo="Servizi" attivita={stato.attivita.nome} ritorno={ritorno}>
      <Link className="collegamento" href="/demo">
        Vedi la pagina di prenotazione →
      </Link>
      {stato.servizi.map((s) => (
        <section key={s.id} className={`${riquadro} !gap-2 text-sm`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={`text-base font-semibold ${s.attivo ? "" : "line-through opacity-50"}`}>
              {s.nome}
            </h2>
            {s.attivo ? (
              <Elimina
                testo="Disattiva"
                conferma={`Disattivare ${s.nome}? Non sarà più prenotabile; le prenotazioni già prese restano.`}
                fai={() => metti({ ...s, attivo: false })}
              />
            ) : (
              <Elimina testo="Riattiva" classe="text-blu-testo" conferma="" fai={() => metti({ ...s, attivo: true })} />
            )}
          </div>
          <p className="text-tenue">
            {s.durataMinuti} min
            {s.prezzoCentesimi !== null && ` · ${virgola(s.prezzoCentesimi / 100)} €`}
            {s.capienzaMax > 1 && ` · ${s.capienzaMax} posti`}
          </p>
          {s.attivo && s.capienzaMax > 1 && (
            <p>
              Servizio di gruppo: i clienti vedono solo le date che programmi.{" "}
              <Link className="text-blu-testo underline" href="/agenda/demo/gruppi">
                Programma le date
              </Link>
            </p>
          )}
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-blu-testo">
              Modifica
            </summary>
            <Modulo
              classe="mt-3 flex flex-col gap-3"
              salva={(dati) => {
                const nuovo = leggiServizio(stato, dati, s);
                if (typeof nuovo === "string") return nuovo;
                metti(nuovo);
                setSalvato(s.id);
              }}
            >
              <Campi servizio={s} />
              <button className="bottone">Salva</button>
              {salvato === s.id && <p role="status" className="text-blu-testo">Salvato ✓</p>}
            </Modulo>
          </details>
        </section>
      ))}
      <details className={`${riquadro} text-sm`}>
        <summary className="cursor-pointer text-base font-semibold">+ Nuovo servizio</summary>
        <Modulo
          svuota
          classe="mt-3 flex flex-col gap-3"
          salva={(dati) => {
            const nuovo = leggiServizio(stato, dati);
            if (typeof nuovo === "string") return nuovo;
            cambia({
              ...stato,
              contatore: stato.contatore + 1,
              servizi: [...stato.servizi, nuovo],
            });
          }}
        >
          <Campi />
          <button className="bottone">Crea servizio</button>
        </Modulo>
      </details>
    </Pagina>
  );
}

export function Collaboratori() {
  const { stato, cambia } = useDemo();
  const togli = (id: string) =>
    cambia({ ...stato, collaboratori: stato.collaboratori.filter((c) => c.id !== id) });
  return (
    <Pagina titolo="Collaboratori" attivita={stato.attivita.nome} ritorno={ritorno}>
      <p className="font-medium">È facoltativo: se lavori da solo non devi fare niente.</p>
      <p className="text-sm text-tenue">
        Chi lavora con te entra con la sua email. Può usare l&apos;agenda, le date di gruppo e le
        chiusure; non può cambiare servizi, orari, persone e dati.
      </p>
      <section className={riquadro}>
        <h2 className="font-semibold">Invita qualcuno (se ti serve)</h2>
        <Modulo
          svuota
          classe="flex flex-wrap gap-2 text-sm"
          salva={(dati) => {
            cambia({
              ...stato,
              contatore: stato.contatore + 1,
              collaboratori: [
                ...stato.collaboratori,
                { id: nuovoId(stato), email: testo(dati, "email"), invitato: true },
              ],
            });
          }}
        >
          <input
            type="email"
            name="email"
            required
            placeholder="Email del collaboratore"
            aria-label="Email del collaboratore"
            className="campo min-w-0 flex-1"
          />
          <button className="bottone">Invita</button>
        </Modulo>
      </section>
      <section className={riquadro}>
        <h2 className="font-semibold">Chi ha accesso</h2>
        <ul className="divide-y divide-linea text-sm">
          <li className="py-2">
            tu@example.com<span className="text-tenue"> · titolare</span>
          </li>
          {stato.collaboratori.map((c) => (
            <li key={c.id} className="flex justify-between gap-3 py-2">
              <span className="break-all">
                {c.email}
                {c.invitato ? (
                  <span className="text-avviso"> · invitato (nella demo non parte nessuna email)</span>
                ) : (
                  <span className="text-tenue"> · collaboratore</span>
                )}
              </span>
              <Elimina
                testo={c.invitato ? "Annulla" : "Togli"}
                conferma={`Togliere l'accesso a ${c.email}?`}
                fai={() => togli(c.id)}
              />
            </li>
          ))}
        </ul>
      </section>
    </Pagina>
  );
}
