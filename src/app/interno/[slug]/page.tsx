// Pagina interna di sviluppo: risorse, servizi e orari di un'attività.
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiConfigurazione } from "@/db/configurazione";

const GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

async function Configurazione({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const c = await leggiConfigurazione(getDb(), slug);
  if (!c) notFound();

  return (
    <>
      <h1 className="text-2xl font-bold">{c.attivita.nome}</h1>
      <Link
        className="font-medium text-teal-600 underline"
        href={`/interno/${slug}/orari`}
      >
        Prova gli orari liberi →
      </Link>
      <Link className="font-medium text-teal-600 underline" href={`/${slug}`}>
        Pagina pubblica di prenotazione →
      </Link>

      {c.tipi.map((tipo) => (
        <section key={tipo.id}>
          <h2 className="mb-1 font-semibold">{tipo.nomePlurale}</h2>
          <p>{tipo.risorse.map((r) => r.nome).join(", ") || "—"}</p>
        </section>
      ))}

      <section>
        <h2 className="mb-1 font-semibold">Servizi</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {c.servizi.map((s) => (
            <li key={s.id} className="py-3">
              <p className="font-medium">{s.nome}</p>
              <p className="text-sm text-zinc-500">
                {[
                  `${s.durataMinuti} min`,
                  s.bufferMinuti && `${s.bufferMinuti} min di pausa`,
                  s.prezzoCentesimi !== null && euro.format(s.prezzoCentesimi / 100),
                  s.capienzaMax > 1 ? `fino a ${s.capienzaMax} persone` : "individuale",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="text-sm text-zinc-500">
                Serve:{" "}
                {s.requisiti
                  .map(
                    (r) =>
                      `${r.quantita} ${(r.quantita > 1 ? r.tipo.nomePlurale : r.tipo.nomeSingolare).toLowerCase()} per ${r.per}`,
                  )
                  .join(", ")}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Orari di apertura</h2>
        <ul className="text-sm">
          {GIORNI.map((nome, i) => {
            const fasce = c.orari.filter(
              (o) => o.risorsaId === null && o.giornoSettimana === i + 1,
            );
            return (
              <li key={nome} className="flex justify-between py-1">
                <span>{nome}</span>
                <span className="text-zinc-500">
                  {fasce
                    .map((o) => `${o.dalle.slice(0, 5)}–${o.alle.slice(0, 5)}`)
                    .join(", ") || "chiuso"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

export default function PaginaAttivita({ params }: PageProps<"/interno/[slug]">) {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 py-16">
      <Link className="text-sm text-teal-600 underline" href="/interno">
        ← Tutte le attività
      </Link>
      <Suspense fallback={<p>Carico…</p>}>
        <Configurazione params={params} />
      </Suspense>
    </main>
  );
}
