import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PiedeLegale } from "./documento";
import { SelettoreTema } from "./tema";

/** Il marchio di Slotto, per i banner blu. */
export function Marchio() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2.5">
      {/* il riquadro bianco tiene leggibile il logo sul blu */}
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-white">
        <Image src="/logo-slotto.png" alt="" width={32} height={32} loading="eager" />
      </span>
      <span className="text-xl font-extrabold tracking-tight">Slotto</span>
    </Link>
  );
}

/** Pagine di Slotto senza un'attività: accesso, registrazione, inviti, errori. */
export function PaginaSemplice(props: {
  titolo: string;
  sottotitolo?: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="bg-banner text-su-banner">
        <div className="mx-auto flex w-full max-w-md flex-col items-start gap-3 px-5 py-5">
          <Marchio />
          <div>
            <h1 className="text-2xl font-bold">{props.titolo}</h1>
            {props.sottotitolo && <p className="text-banner-tenue">{props.sottotitolo}</p>}
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-5">
        {props.children}
      </main>
      <footer className="mx-auto flex w-full max-w-md flex-col gap-3 px-5 pt-4 pb-8">
        <SelettoreTema />
        <PiedeLegale />
      </footer>
    </>
  );
}
