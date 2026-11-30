// Pagina aperta dal link di invito.
import Link from "next/link";
import { Suspense } from "react";
import { getDb } from "@/db";
import { leggiInvito } from "@/db/accessi";
import { utenteAttuale } from "@/lib/utente";
import { Modulo } from "../../accedi/modulo";
import { PaginaSemplice } from "../../semplice";
import { accetta, cambiaAccount } from "./azioni";

export const metadata = { title: "Invito — Slotto", robots: { index: false } };

async function Contenuto({ params, searchParams }: PageProps<"/invito/[token]">) {
  const utente = await utenteAttuale();
  const { token } = await params;
  const invito = await leggiInvito(getDb(), token, new Date());
  if (!invito)
    return (
      <>
        <p>Questo invito non è più valido. Chiedi al titolare di mandartene un altro.</p>
        <Link className="bottone" href="/agenda">
          Vai alle tue attività
        </Link>
      </>
    );

  const intro = (
    <p>
      <strong>{invito.attivita}</strong> ti invita a usare la sua agenda, con l&apos;email{" "}
      <strong className="break-all">{invito.email}</strong>.
    </p>
  );
  const percorso = `/invito/${token}`;

  if (!utente) {
    const nuovo = (await searchParams).accedi === undefined;
    return (
      <>
        {intro}
        <h2 className="text-xl font-bold">{nuovo ? "Crea il tuo account" : "Accedi"}</h2>
        <Modulo key={String(nuovo)} nuovo={nuovo} email={invito.email} ritorno={percorso} />
        <Link className="collegamento self-center" href={nuovo ? `${percorso}?accedi=1` : percorso}>
          {nuovo ? "Ho già un account" : "Non ho ancora un account"}
        </Link>
      </>
    );
  }

  const giusto = utente.email.toLowerCase() === invito.email;
  return (
    <>
      {intro}
      {!giusto && (
        <p role="alert" className="rounded-xl bg-avviso-sfondo px-4 py-3 font-semibold text-avviso">
          Sei collegato come {utente.email}: esci ed entra con l&apos;email invitata.
        </p>
      )}
      <form action={giusto ? accetta : cambiaAccount}>
        <input type="hidden" name="token" value={token} />
        <button className="bottone">
          {giusto ? "Accetta l'invito" : "Esci e cambia account"}
        </button>
      </form>
    </>
  );
}

export default function Invito(props: PageProps<"/invito/[token]">) {
  return (
    <PaginaSemplice titolo="Invito">
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
    </PaginaSemplice>
  );
}
