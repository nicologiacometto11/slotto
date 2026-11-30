"use client";

import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useRef,
} from "react";
import { salva } from "./azioni";

/** Modulo di una singola modifica, con il suo eventuale errore. */
export function Modulo(props: {
  slug: string;
  operazione: string;
  id?: string;
  classe?: string;
  /** Per i moduli lunghi: non svuotare i campi dopo un errore. */
  conserva?: "sempre" | "solo-errore";
  children: ReactNode;
}) {
  const [stato, invia] = useActionState(salva, { errore: null });
  const modulo = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // un modulo "nuovo" si svuota solo quando il salvataggio è riuscito
    if (props.conserva === "solo-errore" && stato.salvato) modulo.current?.reset();
  }, [stato, props.conserva]);

  return (
    <form
      ref={modulo}
      action={invia}
      onSubmit={
        props.conserva &&
        ((e) => {
          e.preventDefault();
          const dati = new FormData(e.currentTarget);
          startTransition(() => invia(dati));
        })
      }
      className={props.classe ?? "flex flex-wrap items-center gap-2"}
    >
      <input type="hidden" name="slug" value={props.slug} />
      <input type="hidden" name="operazione" value={props.operazione} />
      {props.id && <input type="hidden" name="id" value={props.id} />}
      {props.children}
      {stato.errore && (
        <p role="alert" className="w-full text-sm text-red-600">
          {stato.errore}
        </p>
      )}
      {props.conserva && stato.salvato && (
        <p role="status" className="w-full text-sm text-teal-600">
          Salvato ✓
        </p>
      )}
    </form>
  );
}
