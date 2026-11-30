// "Persone e cose": i gruppi (tipi di risorsa) e i loro nomi (risorse).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { impegniFuturi } from "@/db/risorse";
import { utenteCollegato } from "@/lib/sessione";
import { Pulsante } from "../pulsante";
import { Modulo } from "./modulo";

const campo =
  "min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700";
const aggiungi = "rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white";

const riquadro = "flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800";

function NuovoGruppo({ slug }: { slug: string }) {
  return (
    <Modulo slug={slug} operazione="nuovo-tipo" classe="flex flex-col gap-3 text-sm">
      <label className="flex flex-col gap-1">
        Come si chiama uno?
        <input name="singolare" placeholder="Istruttore" required maxLength={60} className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        E quando sono più di uno?
        <input name="plurale" placeholder="Istruttori" required maxLength={60} className={campo} />
      </label>
      <button className={`${aggiungi} self-start`}>Crea gruppo</button>
    </Modulo>
  );
}

async function Contenuto({ params }: PageProps<"/agenda/[slug]/impostazioni">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const db = getDb();
  // configurazione: solo il titolare
  if ((await attivitaSeAccessibile(db, utente, slug))?.ruolo !== "titolare") notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const impegni = await impegniFuturi(db, c.attivita.id, new Date());
  // anche quelle passate: chi ne ha non si può eliminare
  const conStorico = await impegniFuturi(db, c.attivita.id, new Date(0));

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Persone e cose di {c.attivita.nome}</h1>
      <div className="flex flex-col gap-1">
        <p className="font-medium">Chi o cosa serve per fare una prenotazione?</p>
        <p className="text-sm text-zinc-500">
          Per esempio, un maneggio ha istruttori e cavalli; un parrucchiere operatori e
          poltrone. Creane un gruppo per ciascuno, poi scrivi i nomi.
        </p>
      </div>

      {!c.tipi.length && (
        <section className={riquadro}>
          <h2 className="font-semibold">1. Crea il primo gruppo</h2>
          <NuovoGruppo slug={slug} />
        </section>
      )}

      {c.tipi.map((tipo) => (
        <section key={tipo.id} className={riquadro}>
          <h2 className="font-semibold">{tipo.nomePlurale}</h2>
          {!tipo.risorse.length && (
            <p className="text-sm text-teal-600">
              2. Ora scrivi i nomi, uno alla volta, e premi Aggiungi.
            </p>
          )}

          {tipo.risorse.map((r) => {
            const quanti = impegni.get(r.id) ?? 0;
            return (
              <div key={r.id} className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <Modulo
                    slug={slug}
                    operazione="rinomina-risorsa"
                    id={r.id}
                    classe="flex flex-1 flex-wrap items-center gap-2"
                  >
                    <input
                      key={r.nome}
                      name="nome"
                      aria-label="Nome"
                      defaultValue={r.nome}
                      required
                      maxLength={60}
                      className={`${campo} ${r.attiva ? "" : "line-through opacity-50"}`}
                    />
                    <Pulsante testo="Salva" classe="text-teal-600" />
                  </Modulo>
                  <Modulo
                    key={String(r.attiva)}
                    slug={slug}
                    operazione={r.attiva ? "disattiva-risorsa" : "attiva-risorsa"}
                    id={r.id}
                  >
                    {r.attiva ? (
                      <Pulsante
                        testo="Disattiva"
                        classe="text-red-600"
                        conferma={
                          quanti
                            ? `${r.nome} ha ${quanti} prenotazioni future, che NON vengono annullate. Disattivare comunque?`
                            : `Disattivare ${r.nome}? Non sarà più prenotabile.`
                        }
                      />
                    ) : (
                      <Pulsante testo="Riattiva" classe="text-teal-600" />
                    )}
                  </Modulo>
                  {!conStorico.has(r.id) && (
                    <Modulo slug={slug} operazione="elimina-risorsa" id={r.id}>
                      <Pulsante
                        testo="Elimina"
                        classe="text-red-600"
                        conferma={`Eliminare ${r.nome}? Si cancellano anche i suoi orari e le sue assenze. Non si può annullare.`}
                      />
                    </Modulo>
                  )}
                </div>
                {!r.attiva && quanti > 0 && (
                  <p className="text-sm text-amber-600">
                    Ha ancora {quanti} prenotazioni future: controllale in agenda.
                  </p>
                )}
              </div>
            );
          })}

          <Modulo slug={slug} operazione="nuova-risorsa" id={tipo.id}>
            <input
              name="nome"
              aria-label={`Nuovo: ${tipo.nomeSingolare}`}
              placeholder={`Nome (${tipo.nomeSingolare.toLowerCase()})`}
              required
              maxLength={60}
              className={campo}
            />
            <button className={aggiungi}>Aggiungi</button>
          </Modulo>

          <details className="text-sm">
            <summary className="cursor-pointer text-zinc-500">Rinomina o elimina il gruppo</summary>
            <div className="mt-2 flex flex-col gap-2">
              <Modulo slug={slug} operazione="modifica-tipo" id={tipo.id}>
                <input key={`s-${tipo.nomeSingolare}`} name="singolare" aria-label="Nome per uno" defaultValue={tipo.nomeSingolare} required maxLength={60} className={campo} />
                <input key={`p-${tipo.nomePlurale}`} name="plurale" aria-label="Nome per più di uno" defaultValue={tipo.nomePlurale} required maxLength={60} className={campo} />
                <Pulsante testo="Salva" classe="text-teal-600" />
              </Modulo>
              {!tipo.risorse.length && (
                <Modulo slug={slug} operazione="elimina-tipo" id={tipo.id}>
                  <Pulsante
                    testo="Elimina gruppo"
                    classe="text-red-600"
                    conferma={`Eliminare il gruppo ${tipo.nomePlurale}?`}
                  />
                </Modulo>
              )}
            </div>
          </details>
        </section>
      ))}

      {c.tipi.length > 0 && (
        <>
          <details className={`${riquadro} text-sm`}>
            <summary className="cursor-pointer font-semibold">+ Altro gruppo</summary>
            <NuovoGruppo slug={slug} />
          </details>
          {c.tipi.some((t) => t.risorse.length) && (
            <Link
              className="self-end rounded-lg bg-teal-600 px-4 py-2 font-medium text-white"
              href={`/agenda/${slug}/orari`}
            >
              Avanti: orari di apertura →
            </Link>
          )}
        </>
      )}
    </>
  );
}

export default function Impostazioni(props: PageProps<"/agenda/[slug]/impostazioni">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-5 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
