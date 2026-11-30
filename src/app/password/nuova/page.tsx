import Link from "next/link";
import { Suspense } from "react";
import { PaginaSemplice } from "../../semplice";
import { NuovaPassword } from "../moduli";

export const metadata = { title: "Nuova password — Slotto", robots: { index: false } };

async function Contenuto({ searchParams }: PageProps<"/password/nuova">) {
  const { token } = await searchParams;
  return typeof token === "string" ? (
    <NuovaPassword token={token} />
  ) : (
    <p>Link incompleto.</p>
  );
}

export default function Nuova(props: PageProps<"/password/nuova">) {
  return (
    <PaginaSemplice titolo="Nuova password">
      <Suspense fallback={<p className="text-tenue">Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
      <Link className="collegamento self-center" href="/password/dimenticata">
        Chiedi un nuovo link
      </Link>
    </PaginaSemplice>
  );
}
