// Attività inesistente o di un altro account: la risposta è la stessa, per non
// rivelare quali attività esistono.
import Link from "next/link";
import { esci } from "../../accedi/azioni";
import { PaginaSemplice } from "../../semplice";
import { Account } from "./account";

export default function NonAccessibile() {
  return (
    <PaginaSemplice titolo="Non puoi vedere questa pagina">
      <Account />
      <p className="text-tenue">
        L&apos;attività non esiste oppure appartiene a un altro account.
      </p>
      <Link href="/agenda" className="bottone">
        Vai alle tue attività
      </Link>
      <form action={esci}>
        <button className="bottone-bordo">Esci e cambia account</button>
      </form>
    </PaginaSemplice>
  );
}
