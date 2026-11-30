import Link from "next/link";
import { Modulo } from "./modulo";

export const metadata = { title: "Accedi — Slotto" };

export default function Accedi() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Area riservata</h1>
      <Modulo />
      <Link className="text-sm text-teal-600 underline" href="/password/dimenticata">
        Password dimenticata?
      </Link>
      <p className="text-sm">
        Non hai un account?{" "}
        <Link className="text-teal-600 underline" href="/registrati">
          Registra la tua attività
        </Link>
      </p>
    </main>
  );
}
