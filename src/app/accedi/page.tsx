import { Modulo } from "./modulo";

export const metadata = { title: "Accedi — Slotto" };

export default function Accedi() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Area riservata</h1>
      <Modulo />
    </main>
  );
}
