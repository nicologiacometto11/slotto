import Link from "next/link";
import { PaginaSemplice } from "./semplice";

export default function NonTrovata() {
  return (
    <PaginaSemplice titolo="Pagina non trovata">
      <p className="text-tenue">
        Controlla che il link sia scritto bene. Se stavi cercando di prenotare, chiedi il
        link all&apos;attività.
      </p>
      <Link href="/" className="bottone">
        Vai alla home di Slotto
      </Link>
    </PaginaSemplice>
  );
}
