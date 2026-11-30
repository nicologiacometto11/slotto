import Link from "next/link";
import { PaginaSemplice } from "../../semplice";
import { Richiesta } from "../moduli";

export const metadata = { title: "Password dimenticata — Slotto" };

export default function Dimenticata() {
  return (
    <PaginaSemplice titolo="Password dimenticata">
      <Richiesta />
      <Link className="collegamento self-center" href="/accedi">
        ← Torna all&apos;accesso
      </Link>
    </PaginaSemplice>
  );
}
