// Attività inesistente o di un altro account: la risposta è la stessa, per non
// rivelare quali attività esistono.
import Link from "next/link";
import { esci } from "../../accedi/azioni";
import { Account } from "./account";

export default function NonAccessibile() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Non puoi vedere questa pagina</h1>
      <Account />
      <p className="text-tenue">
        L&apos;attività non esiste oppure appartiene a un altro account.
      </p>
      <Link
        href="/agenda"
        className="bottone"
      >
        Vai alle tue attività
      </Link>
      <form action={esci}>
        <button className="bottone-bordo">Esci e cambia account</button>
      </form>
    </main>
  );
}
