import Link from "next/link";
import { Suspense } from "react";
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
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Nuova password</h1>
      <Suspense fallback={<p>Carico…</p>}>
        <Contenuto {...props} />
      </Suspense>
      <Link className="text-sm text-teal-600 underline" href="/password/dimenticata">
        Chiedi un nuovo link
      </Link>
    </main>
  );
}
