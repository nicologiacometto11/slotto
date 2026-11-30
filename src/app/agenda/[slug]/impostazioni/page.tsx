// Impostazioni dell'attività: categorie di risorse e risorse.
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

async function Contenuto({ params }: PageProps<"/agenda/[slug]/impostazioni">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const db = getDb();
  if (!(await attivitaSeAccessibile(db, utente, slug))) notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const impegni = await impegniFuturi(db, c.attivita.id, new Date());

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Risorse di {c.attivita.nome}</h1>
      <p className="text-sm text-zinc-500">
        Le persone e le cose che i clienti prenotano: istruttori, operatori, campi,
        poltrone…
      </p>

      {c.tipi.map((tipo) => (
        <section
          key={tipo.id}
          className="flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <h2 className="font-semibold">{tipo.nomePlurale}</h2>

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
              placeholder={`Aggiungi ${tipo.nomeSingolare.toLowerCase()}…`}
              required
              maxLength={60}
              className={campo}
            />
            <button className={aggiungi}>Aggiungi</button>
          </Modulo>

          <details className="text-sm">
            <summary className="cursor-pointer text-zinc-500">Modifica categoria</summary>
            <div className="mt-2 flex flex-col gap-2">
              <Modulo slug={slug} operazione="modifica-tipo" id={tipo.id}>
                <input key={`s-${tipo.nomeSingolare}`} name="singolare" aria-label="Singolare" defaultValue={tipo.nomeSingolare} required maxLength={60} className={campo} />
                <input key={`p-${tipo.nomePlurale}`} name="plurale" aria-label="Plurale" defaultValue={tipo.nomePlurale} required maxLength={60} className={campo} />
                <Pulsante testo="Salva" classe="text-teal-600" />
              </Modulo>
              {!tipo.risorse.length && (
                <Modulo slug={slug} operazione="elimina-tipo" id={tipo.id}>
                  <Pulsante
                    testo="Elimina categoria"
                    classe="text-red-600"
                    conferma={`Eliminare la categoria ${tipo.nomePlurale}?`}
                  />
                </Modulo>
              )}
            </div>
          </details>
        </section>
      ))}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Nuova categoria</h2>
        <Modulo slug={slug} operazione="nuovo-tipo">
          <input name="singolare" aria-label="Singolare" placeholder="Singolare (es. Campo)" required maxLength={60} className={campo} />
          <input name="plurale" aria-label="Plurale" placeholder="Plurale (es. Campi)" required maxLength={60} className={campo} />
          <button className={aggiungi}>Crea</button>
        </Modulo>
      </section>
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
