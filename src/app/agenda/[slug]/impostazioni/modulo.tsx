"use client";

import { type ReactNode, useActionState } from "react";
import { salva } from "./azioni";

/** Modulo di una singola modifica, con il suo eventuale errore. */
export function Modulo(props: {
  slug: string;
  operazione: string;
  id?: string;
  classe?: string;
  children: ReactNode;
}) {
  const [stato, invia] = useActionState(salva, { errore: null });

  return (
    <form action={invia} className={props.classe ?? "flex flex-wrap items-center gap-2"}>
      <input type="hidden" name="slug" value={props.slug} />
      <input type="hidden" name="operazione" value={props.operazione} />
      {props.id && <input type="hidden" name="id" value={props.id} />}
      {props.children}
      {stato.errore && (
        <p role="alert" className="w-full text-sm text-red-600">
          {stato.errore}
        </p>
      )}
    </form>
  );
}
