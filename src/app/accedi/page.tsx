import Link from "next/link";
import { PaginaSemplice } from "../semplice";
import { Modulo } from "./modulo";

export const metadata = { title: "Accedi — Slotto" };

export default function Accedi() {
  return (
    <PaginaSemplice titolo="Accedi" sottotitolo="Area riservata alle attività">
      <Modulo />
      <Link className="collegamento self-center" href="/password/dimenticata">
        Password dimenticata?
      </Link>
      <p className="text-center text-tenue">Non hai un account?</p>
      <Link className="bottone-bordo" href="/registrati">
        Registra la tua attività
      </Link>
    </PaginaSemplice>
  );
}
