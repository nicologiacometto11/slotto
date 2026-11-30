// Chi può entrare nell'agenda: solo il titolare gestisce questa pagina.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { elencoAccessi } from "@/db/accessi";
import { attivitaSeAccessibile } from "@/db/accesso";
import { utenteCollegato } from "@/lib/sessione";
import { oggiRoma } from "@/lib/tempo";
import { Pulsante } from "../pulsante";
import { togli } from "./azioni";
import { Modulo } from "./modulo";

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});
const riquadro = "flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800";

async function Contenuto({ params }: PageProps<"/agenda/[slug]/accessi">) {
  const utente = await utenteCollegato();
  const { slug } = await params;
  const db = getDb();
  const a = await attivitaSeAccessibile(db, utente, slug);
  if (a?.ruolo !== "titolare") notFound();
  const { membri, inviti } = await elencoAccessi(db, a.id, new Date());

  const bottone = (cosa: "invito" | "membro", id: string, testo: string, conferma: string) => (
    <form action={togli}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="cosa" value={cosa} />
      <input type="hidden" name="id" value={id} />
      <Pulsante testo={testo} classe="text-red-600" conferma={conferma} />
    </form>
  );

  return (
    <>
      <Link className="text-sm text-teal-600 underline" href={`/agenda/${slug}`}>
        ← Agenda
      </Link>
      <h1 className="text-2xl font-bold">Collaboratori</h1>
      <p className="font-medium">
        È facoltativo: se lavori da solo non devi fare niente.
      </p>
      <p className="text-sm text-zinc-500">
        Chi lavora con te entra con la sua email. Può usare l&apos;agenda, le date di gruppo
        e le chiusure; non può cambiare servizi, orari, persone e dati.
      </p>

      <section className={riquadro}>
        <h2 className="font-semibold">Invita qualcuno (se ti serve)</h2>
        <Modulo slug={slug} />
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Chi ha accesso</h2>
        <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
          {membri.map((m) => (
            <li key={m.utenteId} className="flex justify-between gap-3 py-2">
              <span className="break-all">
                {m.email ?? "Account senza email"}
                <span className="text-zinc-500">
                  {" "}
                  · {m.ruolo === "titolare" ? "titolare" : "collaboratore"}
                </span>
              </span>
              {m.ruolo === "staff" &&
                bottone(
                  "membro",
                  m.utenteId,
                  "Togli",
                  `Togliere l'accesso a ${m.email ?? "questo account"}?`,
                )}
            </li>
          ))}
          {inviti.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <span className="break-all">
                {i.email}
                <span className="text-amber-600">
                  {" "}
                  · invitato, scade il {data.format(new Date(`${oggiRoma(i.scadeIl)}T12:00:00Z`))}
                </span>
              </span>
              {bottone("invito", i.id, "Annulla", `Annullare l'invito a ${i.email}?`)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function PaginaAccessi(props: PageProps<"/agenda/[slug]/accessi">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-6 py-10">
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </main>
  );
}
