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
      <p className="text-zinc-500">
        L&apos;attività non esiste oppure appartiene a un altro account.
      </p>
      <Link
        href="/agenda"
        className="self-start rounded-lg bg-teal-600 px-4 py-2 font-medium text-white"
      >
        Vai alle tue attività
      </Link>
      <form action={esci}>
        <button className="text-teal-600 underline">Esci e cambia account</button>
      </form>
    </main>
  );
}
