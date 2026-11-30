// Servizi prenotabili: durata, prezzo, posti e risorse necessarie.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { leggiAmmesse } from "@/db/servizi";
import { utenteCollegato } from "@/lib/sessione";
import { Modulo } from "../impostazioni/modulo";
import { Pulsante } from "../pulsante";
import { Pagina } from "../pagina";
import { Vuoto } from "../vuoto";

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;
type Servizio = Configurazione["servizi"][number];

const campo = "campo";
const salva = "bottone";
const riquadro = "carta flex flex-col gap-3";
const virgola = (n: number) => String(n).replace(".", ",");

function Campi(props: { c: Configurazione; servizio?: Servizio; ammesse: string[] }) {
  const { c, servizio: s, ammesse } = props;
  const requisito = (tipoId: string) => s?.requisiti.find((x) => x.tipoId === tipoId);
  const numero = (nome: string, etichetta: string, valore: string | number) => (
    <label className="flex flex-col gap-1">
      {etichetta}
      <input name={nome} inputMode="decimal" defaultValue={valore} className={campo} />
    </label>
  );

  return (
    <>
      <label className="flex flex-col gap-1">
        Nome
        <input name="nome" defaultValue={s?.nome} required maxLength={80} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {numero("durata", "Durata (minuti)", s?.durataMinuti ?? 60)}
        {numero(
          "prezzo",
          "Prezzo in € (facoltativo)",
          s?.prezzoCentesimi != null ? virgola(s.prezzoCentesimi / 100) : "",
        )}
      </div>

      <label className="flex flex-col gap-1">
        Ogni quanto può iniziare?
        <select name="passo" defaultValue={s?.passoMinuti ?? ""} className={campo}>
          <option value="">Secondo la durata (uno dopo l&apos;altro)</option>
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
          {c.tipi.map((tipo) => (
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
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-tenue">Opzioni avanzate</summary>
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            {numero("pausa", "Pausa dopo (minuti)", s?.bufferMinuti ?? 0)}
            {numero("posti", "Posti (1 = individuale)", s?.capienzaMax ?? 1)}
            {numero(
              "anticipo",
              "Anticipo minimo (ore)",
              virgola((s?.anticipoMinimoMinuti ?? 0) / 60),
            )}
          </div>
          <p className="text-tenue">
            Le scelte qui sotto valgono solo per ciò che hai spuntato.
          </p>
          {c.tipi.map((tipo) => {
            const r = requisito(tipo.id);
            return (
              <fieldset
                key={tipo.id}
                className="flex flex-col gap-3 rounded-xl bg-lieve p-3"
              >
                <legend className="float-left w-full text-base font-bold">
                  {tipo.nomePlurale}
                </legend>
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
                      className={`${campo} !px-3 text-center`}
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 font-semibold">
                    Si conta
                    <select
                      name={`per-${tipo.id}`}
                      defaultValue={r?.per ?? "sessione"}
                      className={campo}
                    >
                      <option value="sessione">in tutto</option>
                      <option value="partecipante">per ogni partecipante</option>
                    </select>
                  </label>
                </div>
                {tipo.risorse.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold">Solo questi (facoltativo)</span>
                    <div className="flex flex-wrap gap-2">
                      {tipo.risorse.map((x) => (
                        <label key={x.id} className="gettone bg-carta">
                          <input
                            type="checkbox"
                            name="ammessa"
                            value={x.id}
                            defaultChecked={ammesse.includes(x.id)}
                            className="sr-only"
                          />
                          {x.nome}
                          {!x.attiva && " (disattivato)"}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </fieldset>
            );
          })}
          <p className="text-tenue">Se non ne scegli nessuno, vanno bene tutti.</p>
        </div>
      </details>
    </>
  );
}

/** Motivo per cui un servizio attivo non avrà mai orari, se c'è. */
function problema(s: Servizio, c: Configurazione, ammesse: string[]) {
  for (const r of s.requisiti) {
    const tipo = c.tipi.find((t) => t.id === r.tipoId)!;
    const scelte = tipo.risorse.filter((x) => ammesse.includes(x.id));
    const disponibili = (scelte.length ? scelte : tipo.risorse).filter((x) => x.attiva);
    if (disponibili.length < r.quantita)
      return `Non ci sono abbastanza ${tipo.nomePlurale.toLowerCase()} attivi: nessun orario disponibile.`;
  }
  return null;
}

async function Contenuto({ params }: PageProps<"/agenda/[slug]/servizi">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const db = getDb();
  // configurazione: solo il titolare
  if ((await attivitaSeAccessibile(db, utente, slug))?.ruolo !== "titolare") notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const ammesse = await leggiAmmesse(db, c.attivita.id);

  return (
    <Pagina titolo="Servizi" attivita={c.attivita.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <Link className="collegamento" href={`/${slug}`}>
        Vedi la pagina di prenotazione →
      </Link>
      {!c.tipi.length && (
        <Vuoto
          titolo="Prima aggiungi persone e cose"
          href={`/agenda/${slug}/impostazioni`}
          azione="Aggiungi persone e cose"
        >
          Servono per dire cosa richiede ogni servizio.
        </Vuoto>
      )}

      {c.servizi.map((s) => {
        const scelte = ammesse.get(s.id) ?? [];
        const avviso = s.attivo ? problema(s, c, scelte) : null;
        return (
          <section key={s.id} className={`${riquadro} flex flex-col gap-2 text-sm`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={`text-base font-semibold ${s.attivo ? "" : "line-through opacity-50"}`}>
                {s.nome}
              </h2>
              <Modulo
                key={String(s.attivo)}
                slug={slug}
                operazione={s.attivo ? "disattiva-servizio" : "attiva-servizio"}
                id={s.id}
              >
                {s.attivo ? (
                  <Pulsante
                    testo="Disattiva"
                    classe="text-errore"
                    conferma={`Disattivare ${s.nome}? Non sarà più prenotabile; le prenotazioni già prese restano.`}
                  />
                ) : (
                  <Pulsante testo="Riattiva" classe="text-blu-testo" />
                )}
              </Modulo>
            </div>
            <p className="text-tenue">
              {s.durataMinuti} min
              {s.prezzoCentesimi !== null && ` · ${virgola(s.prezzoCentesimi / 100)} €`}
              {s.capienzaMax > 1 && ` · ${s.capienzaMax} posti`}
            </p>
            {avviso && <p className="text-avviso">{avviso}</p>}
            {s.attivo && s.capienzaMax > 1 && (
              <p>
                Servizio di gruppo: i clienti vedono solo le date che programmi.{" "}
                <Link className="text-blu-testo underline" href={`/agenda/${slug}/gruppi`}>
                  Programma le date
                </Link>
              </p>
            )}
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-blu-testo">Modifica</summary>
              <Modulo
                slug={slug}
                operazione="modifica-servizio"
                id={s.id}
                conserva="sempre"
                classe="mt-3 flex flex-col gap-3"
              >
                <Campi c={c} servizio={s} ammesse={scelte} />
                <button className={salva}>Salva</button>
              </Modulo>
            </details>
          </section>
        );
      })}

      {c.tipi.length > 0 && (
        <details className={`${riquadro} text-sm`}>
          <summary className="cursor-pointer text-base font-semibold">+ Nuovo servizio</summary>
          <Modulo
            slug={slug}
            operazione="nuovo-servizio"
            conserva="solo-errore"
            classe="mt-3 flex flex-col gap-3"
          >
            <Campi c={c} ammesse={[]} />
            <button className={salva}>Crea servizio</button>
          </Modulo>
        </details>
      )}
    </Pagina>
  );
}

export default function PaginaServizi(props: PageProps<"/agenda/[slug]/servizi">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
