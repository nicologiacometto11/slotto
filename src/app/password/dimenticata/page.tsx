import Link from "next/link";
import { Richiesta } from "../moduli";

export const metadata = { title: "Password dimenticata — Slotto" };

export default function Dimenticata() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Password dimenticata</h1>
      <Richiesta />
      <Link className="text-sm text-teal-600 underline" href="/accedi">
        ← Torna all&apos;accesso
      </Link>
    </main>
  );
}
