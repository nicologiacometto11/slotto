// Il resto dell'agenda: link per i clienti, impostazioni, tema, uscita.
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import { Esci } from "../../../esci";
import { Notifiche } from "../../../notifiche";
import { RiquadroAbbonamento } from "../../../riquadro-abbonamento";
import { Installa } from "../../../installa";
import { SceltaConferma } from "../../../richieste";
import { SelettoreTema } from "../../../tema";
import { Modulo } from "../impostazioni/modulo";
import { Intestazione } from "../intestazione";
import { LinkPubblico } from "../link-pubblico";

const PAGINE = [
  ["sito", "Sito e QR code", "Pulsante per il tuo sito e codice da stampare"],
  ["dati", "Dati attività", "Nome, contatti e logo"],
  ["impostazioni", "Persone e cose", "Chi o cosa si prenota"],
  ["servizi", "Servizi", "Durata, prezzo e cosa serve"],
  ["accessi", "Collaboratori", "Facoltativo"],
] as const;

async function Contenuto({ params }: PageProps<"/agenda/[slug]/altro">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const a = await attivitaSeAccessibile(getDb(), utente, slug);
  if (!a) notFound();
  const titolare = a.ruolo === "titolare";
  // senza chiavi le notifiche non si possono spedire: il riquadro non compare
  const chiave = process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PUBLIC_KEY?.trim();
  // l'indirizzo con cui è stato raggiunto Slotto (computer o dominio online)
  const richiesta = await headers();
  const origine = `${richiesta.get("x-forwarded-proto") ?? "http"}://${richiesta.get("host")}`;

  return (
    <>
      <Intestazione titolo="Altro" attivita={a.nome} />
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-4">
        <LinkPubblico indirizzo={`${origine}/${slug}`} nome={a.nome} />
        {chiave && <Notifiche slug={slug} chiave={chiave} />}
        <Installa />

        <Link
          href={`/agenda/${slug}/clienti`}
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

        {titolare && (
          <>
            <nav aria-label="Impostazioni" className="flex flex-col gap-2">
              {PAGINE.map(([pagina, nome, spiegazione]) => (
                <Link
                  key={pagina}
                  href={`/agenda/${slug}/${pagina}`}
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
              <Modulo slug={slug} operazione="conferma" conserva="sempre" classe="flex flex-col gap-3">
                <SceltaConferma manuale={a.confermaManuale} />
                <button className="bottone">Salva</button>
              </Modulo>
            </section>

            <section className="carta flex flex-col gap-2">
              <h2 className="text-lg font-bold">Disdette e spostamenti</h2>
              <Modulo
                slug={slug}
                operazione="preavviso"
                conserva="sempre"
                classe="flex flex-col gap-3"
              >
                <label className="flex flex-col gap-1.5 text-sm">
                  I clienti possono farlo fino a quante ore prima? (0 = fino all&apos;inizio)
                  <input
                    key={a.preavvisoOre}
                    type="number"
                    name="ore"
                    min={0}
                    max={720}
                    required
                    defaultValue={a.preavvisoOre}
                    className="campo"
                  />
                </label>
                <button className="bottone">Salva</button>
              </Modulo>
            </section>

            <RiquadroAbbonamento attivita={a} stato={statoAbbonamento(a, new Date())} />
          </>
        )}

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-tenue">Tema</h2>
          <SelettoreTema />
        </section>
        <Link href="/agenda" className="torna self-center">
          ← Le tue attività
        </Link>
        <Esci classe="bottone-bordo" />
      </main>
    </>
  );
}

export default function Altro(props: PageProps<"/agenda/[slug]/altro">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
