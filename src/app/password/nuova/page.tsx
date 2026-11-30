import Link from "next/link";
import { Suspense } from "react";
import { PaginaSemplice } from "../../semplice";
import { NuovaPassword } from "../moduli";

export const metadata = { title: "Scegli la password — Slotto", robots: { index: false } };

async function Contenuto({ searchParams }: PageProps<"/password/nuova">) {
  const { token, tipo, ritorno } = await searchParams;
  const testo = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  return typeof token === "string" ? (
    <NuovaPassword token={token} tipo={testo(tipo)} ritorno={testo(ritorno)} />
  ) : (
    <p>Link incompleto.</p>
  );
}

export default function Nuova(props: PageProps<"/password/nuova">) {
  return (
    <PaginaSemplice titolo="Scegli la password">
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
      <Link className="collegamento self-center" href="/password/dimenticata">
        Chiedi un nuovo link
      </Link>
    </PaginaSemplice>
  );
}
