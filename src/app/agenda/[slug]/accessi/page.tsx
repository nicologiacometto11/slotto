// Chi può entrare nell'agenda: solo il titolare gestisce questa pagina.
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
import { Pagina } from "../pagina";

const data = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});
const riquadro = "carta flex flex-col gap-3";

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
      <Pulsante testo={testo} classe="text-errore" conferma={conferma} />
    </form>
  );

  return (
    <Pagina titolo="Collaboratori" attivita={a.nome} ritorno={{ href: `/agenda/${slug}/altro`, testo: "Altro" }}>
      <p className="font-medium">
        È facoltativo: se lavori da solo non devi fare niente.
      </p>
      <p className="text-sm text-tenue">
        Chi lavora con te entra con la sua email. Può usare l&apos;agenda, le date di gruppo
        e le chiusure; non può cambiare servizi, orari, persone e dati.
      </p>

      <section className={riquadro}>
        <h2 className="font-semibold">Invita qualcuno (se ti serve)</h2>
        <Modulo slug={slug} />
      </section>

      <section className={riquadro}>
        <h2 className="font-semibold">Chi ha accesso</h2>
        <ul className="divide-y divide-linea text-sm">
          {membri.map((m) => (
            <li key={m.utenteId} className="flex justify-between gap-3 py-2">
              <span className="break-all">
                {m.email ?? "Account senza email"}
                <span className="text-tenue">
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
                <span className="text-avviso">
                  {" "}
                  · invitato, scade il {data.format(new Date(`${oggiRoma(i.scadeIl)}T12:00:00Z`))}
                </span>
              </span>
              {bottone("invito", i.id, "Annulla", `Annullare l'invito a ${i.email}?`)}
            </li>
          ))}
        </ul>
      </section>
    </Pagina>
  );
}

export default function PaginaAccessi(props: PageProps<"/agenda/[slug]/accessi">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-tenue">Carico…</p>}>
      <Contenuto {...props} />
    </Suspense>
  );
}
