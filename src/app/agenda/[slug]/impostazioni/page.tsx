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
import { Pagina } from "../pagina";

const campo = "campo min-w-0 flex-1";
const aggiungi =
  "min-h-12 cursor-pointer rounded-xl bg-blu px-4 text-sm font-bold text-white";

const riquadro = "carta flex flex-col gap-3";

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
    <Pagina titolo="Persone e cose" attivita={c.attivita.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <div className="flex flex-col gap-1">
        <p className="font-medium">Chi o cosa serve per fare una prenotazione?</p>
        <p className="text-sm text-tenue">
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
            <p className="text-sm text-blu-testo">
              2. Ora scrivi i nomi, uno alla volta, e premi Aggiungi.
            </p>
          )}

          {tipo.risorse.map((r) => {
            const quanti = impegni.get(r.id) ?? 0;
            return (
              <div key={r.id} className="flex flex-col gap-2 border-b border-linea pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Modulo
                    slug={slug}
                    operazione="rinomina-risorsa"
                    id={r.id}
                    classe="flex w-full items-center gap-2"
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
                    <Pulsante testo="Salva" classe="text-blu-testo" />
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
                        classe="text-errore"
                        conferma={
                          quanti
                            ? `${r.nome} ha ${quanti} prenotazioni future, che NON vengono annullate. Disattivare comunque?`
                            : `Disattivare ${r.nome}? Non sarà più prenotabile.`
                        }
                      />
                    ) : (
                      <Pulsante testo="Riattiva" classe="text-blu-testo" />
                    )}
                  </Modulo>
                  {!conStorico.has(r.id) && (
                    <Modulo slug={slug} operazione="elimina-risorsa" id={r.id}>
                      <Pulsante
                        testo="Elimina"
                        classe="text-errore"
                        conferma={`Eliminare ${r.nome}? Si cancellano anche i suoi orari e le sue assenze. Non si può annullare.`}
                      />
                    </Modulo>
                  )}
                </div>
                {!r.attiva && quanti > 0 && (
                  <p className="text-sm text-avviso">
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
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-tenue">Rinomina o elimina il gruppo</summary>
            <div className="mt-2 flex flex-col gap-2">
              <Modulo slug={slug} operazione="modifica-tipo" id={tipo.id}>
                <input key={`s-${tipo.nomeSingolare}`} name="singolare" aria-label="Nome per uno" defaultValue={tipo.nomeSingolare} required maxLength={60} className={campo} />
                <input key={`p-${tipo.nomePlurale}`} name="plurale" aria-label="Nome per più di uno" defaultValue={tipo.nomePlurale} required maxLength={60} className={campo} />
                <Pulsante testo="Salva" classe="text-blu-testo" />
              </Modulo>
              {!tipo.risorse.length && (
                <Modulo slug={slug} operazione="elimina-tipo" id={tipo.id}>
                  <Pulsante
                    testo="Elimina gruppo"
                    classe="text-errore"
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
              className="bottone"
              href={`/agenda/${slug}/orari`}
            >
              Avanti: orari di apertura →
            </Link>
          )}
        </>
      )}
    </Pagina>
  );
}

export default function Impostazioni(props: PageProps<"/agenda/[slug]/impostazioni">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
