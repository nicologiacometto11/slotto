"use client";

import { useFormStatus } from "react-dom";

export function Pulsante(props: { testo: string; conferma?: string; classe: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={`inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4 disabled:opacity-60 ${props.classe}`}
      onClick={(e) => {
        if (props.conferma && !window.confirm(props.conferma)) e.preventDefault();
      }}
    >
      {props.testo}
    </button>
  );
}
