"use client";

import { useState } from "react";

/** Copia un percorso di Slotto come indirizzo completo. */
export function CopiaLink(props: { percorso: string; testo?: string; classe?: string }) {
  const [esito, setEsito] = useState<string | null>(null);
  return (
    <button
      type="button"
      className={props.classe ?? "collegamento cursor-pointer text-sm"}
      onClick={() => {
        const indirizzo = `${window.location.origin}${props.percorso}`;
        navigator.clipboard.writeText(indirizzo).then(
          () => setEsito("Link copiato ✓"),
          () => window.prompt("Copia il link:", indirizzo),
        );
      }}
    >
      {esito ?? props.testo ?? "Copia link"}
    </button>
  );
}
