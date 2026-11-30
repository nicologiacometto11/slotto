// Pagina interna di prova: orari liberi di un servizio in un giorno.
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiConfigurazione } from "@/db/configurazione";
import { leggiSlot } from "@/db/slot";
import { oggiRoma, oraRoma, validaGiorno } from "@/lib/tempo";

async function Orari({ params, searchParams }: PageProps<"/interno/[slug]/orari">) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  const c = await leggiConfigurazione(db, slug);
  if (!c) notFound();

  const singoli = c.servizi.filter((s) => s.attivo && s.capienzaMax === 1);
  const servizio = singoli.find((s) => s.id === query.servizio) ?? singoli[0];
  const adesso = new Date();
  const giorno =
    typeof query.giorno === "string" && validaGiorno(query.giorno)
      ? query.giorno
      : oggiRoma(adesso);
  const slot = servizio ? await leggiSlot(db, c, servizio.id, giorno, adesso) : [];
  const nomi = new Map(c.tipi.flatMap((t) => t.risorse.map((r) => [r.id, r.nome])));

  const campo = "rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/interno/${slug}`}>
        ← {c.attivita.nome}
      </Link>
      <h1 className="text-2xl font-bold">Orari liberi</h1>

      {!servizio ? (
        <p>Nessun servizio individuale.</p>
      ) : (
        <>
          <form key={`${servizio.id}-${giorno}`} className="flex flex-col gap-3">
            <select name="servizio" defaultValue={servizio.id} className={campo}>
              {singoli.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} ({s.durataMinuti} min)
                </option>
              ))}
            </select>
            <input type="date" name="giorno" defaultValue={giorno} className={campo} />
            <button className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white">
              Mostra orari
            </button>
          </form>

          {!slot.length ? (
            <p>Nessun orario libero in questo giorno.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {slot.map((s) => (
                <li key={s.inizio.toISOString()} className="flex gap-4 py-2">
                  <span className="font-mono font-medium">{oraRoma(s.inizio)}</span>
                  <span className="text-sm text-zinc-500">
                    {Object.values(s.libere)
                      .map((ids) => ids.map((id) => nomi.get(id)).join(", "))
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

export default function PaginaOrari(props: PageProps<"/interno/[slug]/orari">) {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <Suspense fallback={<p>Carico…</p>}>
        <Orari {...props} />
      </Suspense>
    </main>
  );
}
