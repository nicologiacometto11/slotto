// Prenotazione inserita da chi gestisce l'attività (telefonate, di persona).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { attivitaSeAccessibile } from "@/db/accesso";
import { leggiConfigurazione } from "@/db/configurazione";
import { leggiSlot } from "@/db/slot";
import { statoAbbonamento } from "@/lib/abbonamento";
import { utenteCollegato } from "@/lib/sessione";
import { oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";
import { Modulo } from "./modulo";

const dataLunga = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const campo =
  "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";
const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Contenuto({ params, searchParams }: PageProps<"/agenda/[slug]/prenota">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  if (!(await attivitaSeAccessibile(db, utente, slug))) notFound();
  const c = (await leggiConfigurazione(db, slug))!;
  const adesso = new Date();

  const chiesto = testo(query.giorno);
  const oggi = oggiRoma(adesso);
  const giorno = chiesto && validaGiorno(chiesto) && chiesto >= oggi ? chiesto : oggi;
  const singoli = c.servizi.filter((s) => s.attivo && s.capienzaMax === 1);
  const servizio = singoli.find((s) => s.id === testo(query.servizio)) ?? singoli[0];
  const intestazione = (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}?giorno=${giorno}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Nuova prenotazione</h1>
    </>
  );

  if (!statoAbbonamento(c.attivita, adesso).attivo || !servizio) {
    return (
      <>
        {intestazione}
        <p>
          {servizio
            ? "Abbonamento scaduto: non si possono inserire nuove prenotazioni."
            : "Non c'è nessun servizio individuale attivo."}
        </p>
      </>
    );
  }

  // come online, ma senza anticipo minimo
  const senzaAnticipo = {
    ...c,
    servizi: c.servizi.map((s) => ({ ...s, anticipoMinimoMinuti: 0 })),
  };
  const slot = await leggiSlot(db, senzaAnticipo, servizio.id, giorno, adesso);
  const scelto = slot.find((s) => s.inizio.toISOString() === testo(query.ora));
  const base = `/agenda/${slug}/prenota?servizio=${servizio.id}&giorno=${giorno}`;
  const risorse = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));

  return (
    <>
      {intestazione}
      <form key={`${servizio.id}-${giorno}`} className="flex flex-col gap-2 text-sm">
        <label className="flex flex-col gap-1">
          Servizio
          <select name="servizio" defaultValue={servizio.id} className={campo}>
            {singoli.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome} ({s.durataMinuti} min)
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Giorno
          <input type="date" name="giorno" min={oggi} defaultValue={giorno} className={campo} />
        </label>
        <button className="self-start rounded-lg border border-teal-600 px-3 py-1.5 font-medium text-teal-600">
          Mostra orari
        </button>
      </form>

      <h2 className="font-semibold first-letter:uppercase">
        {dataLunga.format(new Date(`${giorno}T12:00:00Z`))}
      </h2>
      {!slot.length ? (
        <p>Nessun orario libero in questo giorno.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 font-mono">
          {slot.map((s) => (
            <Link
              key={s.inizio.toISOString()}
              href={`${base}&ora=${s.inizio.toISOString()}`}
              aria-current={s === scelto ? "time" : undefined}
              className={`rounded-lg border px-3 py-2 text-center ${
                s === scelto
                  ? "border-teal-600 bg-teal-600 text-white"
                  : "border-zinc-300 hover:border-teal-600 dark:border-zinc-700"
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
          <Modulo
            key={`${servizio.id}-${scelto.inizio.toISOString()}`}
            slug={slug}
            servizio={servizio.id}
            inizio={scelto.inizio.toISOString()}
            // una tendina per ogni risorsa richiesta, con le sole libere
            scelte={servizio.requisiti.flatMap((r) =>
              Array.from({ length: r.quantita }, (_, i) => ({
                etichetta:
                  r.tipo.nomeSingolare + (r.quantita > 1 ? ` ${i + 1}` : ""),
                opzioni: scelto.libere[r.tipoId].map((id) => ({ id, nome: risorse.get(id)! })),
              })),
            )}
          />
        </section>
      )}
    </>
  );
}

export default function NuovaPrenotazione(props: PageProps<"/agenda/[slug]/prenota">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
