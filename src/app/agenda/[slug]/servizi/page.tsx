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

type Configurazione = NonNullable<Awaited<ReturnType<typeof leggiConfigurazione>>>;
type Servizio = Configurazione["servizi"][number];

const campo =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700";
const salva = "self-start rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white";
const riquadro = "rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800";
const virgola = (n: number) => String(n).replace(".", ",");

function Campi(props: { c: Configurazione; servizio?: Servizio; ammesse: string[] }) {
  const { c, servizio: s, ammesse } = props;
  const numero = (
    nome: string,
    etichetta: string,
    valore: string | number,
    obbligatorio = false,
  ) => (
    <label className="flex flex-col gap-1">
      {etichetta}
      <input
        name={nome}
        inputMode="decimal"
        defaultValue={valore}
        required={obbligatorio}
        className={campo}
      />
    </label>
  );

  return (
    <>
      <label className="flex flex-col gap-1">
        Nome
        <input name="nome" defaultValue={s?.nome} required maxLength={80} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {numero("durata", "Durata (minuti)", s?.durataMinuti ?? 60, true)}
        {numero("pausa", "Pausa dopo (minuti)", s?.bufferMinuti ?? 0)}
        {numero(
          "prezzo",
          "Prezzo in € (facoltativo)",
          s?.prezzoCentesimi != null ? virgola(s.prezzoCentesimi / 100) : "",
        )}
        {numero("posti", "Posti (1 = individuale)", s?.capienzaMax ?? 1, true)}
        {numero(
          "anticipo",
          "Anticipo minimo (ore)",
          virgola((s?.anticipoMinimoMinuti ?? 0) / 60),
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-medium">Cosa serve (0 = non serve)</legend>
        {c.tipi.map((tipo) => {
          const r = s?.requisiti.find((x) => x.tipoId === tipo.id);
          return (
            <div key={tipo.id} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <input
                  name={`q-${tipo.id}`}
                  type="number"
                  min={0}
                  max={20}
                  defaultValue={r?.quantita ?? 0}
                  aria-label={`Quantità: ${tipo.nomePlurale}`}
                  className={`${campo} max-w-20`}
                />
                <span className="flex-1">{tipo.nomePlurale}</span>
                <select
                  name={`per-${tipo.id}`}
                  defaultValue={r?.per ?? "sessione"}
                  aria-label={`${tipo.nomePlurale}: per`}
                  className={`${campo} max-w-44`}
                >
                  <option value="sessione">per appuntamento</option>
                  <option value="partecipante">per partecipante</option>
                </select>
              </div>
              {tipo.risorse.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-zinc-500">
                    Solo alcuni (facoltativo)
                  </summary>
                  <div className="mt-1 flex flex-wrap gap-3">
                    {tipo.risorse.map((x) => (
                      <label key={x.id} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          name="ammessa"
                          value={x.id}
                          defaultChecked={ammesse.includes(x.id)}
                        />
                        {x.nome}
                        {!x.attiva && " (disattivato)"}
                      </label>
                    ))}
                  </div>
                  <p className="text-zinc-500">Nessuna spunta = vanno bene tutti.</p>
                </details>
              )}
            </div>
          );
        })}
      </fieldset>
    </>
  );
}

/** Motivo per cui un servizio attivo non avrà mai orari, se c'è. */
function problema(s: Servizio, c: Configurazione, ammesse: string[]) {
  if (s.capienzaMax > 1)
    return "I servizi di gruppo non sono ancora prenotabili online: arriveranno con il calendario dei gruppi.";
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
  if (!(await attivitaSeAccessibile(db, utente, slug))) notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const ammesse = await leggiAmmesse(db, c.attivita.id);

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Servizi di {c.attivita.nome}</h1>
      <Link className="text-sm text-teal-600 underline" href={`/${slug}`}>
        Vedi la pagina di prenotazione →
      </Link>
      {!c.tipi.length && (
        <p className="text-amber-600">
          Prima aggiungi{" "}
          <Link className="underline" href={`/agenda/${slug}/impostazioni`}>
            persone e cose
          </Link>
          .
        </p>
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
                    classe="text-red-600"
                    conferma={`Disattivare ${s.nome}? Non sarà più prenotabile; le prenotazioni già prese restano.`}
                  />
                ) : (
                  <Pulsante testo="Riattiva" classe="text-teal-600" />
                )}
              </Modulo>
            </div>
            <p className="text-zinc-500">
              {s.durataMinuti} min
              {s.prezzoCentesimi !== null && ` · ${virgola(s.prezzoCentesimi / 100)} €`}
              {s.capienzaMax > 1 && ` · ${s.capienzaMax} posti`}
            </p>
            {avviso && <p className="text-amber-600">{avviso}</p>}
            <details>
              <summary className="cursor-pointer text-teal-600">Modifica</summary>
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
    </>
  );
}

export default function PaginaServizi(props: PageProps<"/agenda/[slug]/servizi">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
