"use client";

import { useFormStatus } from "react-dom";

export function Pulsante(props: { testo: string; conferma?: string; classe: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={`azione ${props.classe}`}
      onClick={(e) => {
        if (props.conferma && !window.confirm(props.conferma)) e.preventDefault();
      }}
    >
      {props.testo}
    </button>
  );
}
