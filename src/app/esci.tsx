"use client";

import { esci } from "./accedi/azioni";

/** Chi esce non deve più ricevere i nomi dei clienti su questo telefono. */
async function spegniQuestoTelefono() {
  try {
    const registrazione = await navigator.serviceWorker?.getRegistration();
    await (await registrazione?.pushManager?.getSubscription())?.unsubscribe();
  } catch (errore) {
    console.error(errore);
  }
}

export function Esci(props: {
  classe: string;
  testo?: string;
  /** Un'uscita diversa da quella solita (per esempio dall'invito). */
  azione?: (form: FormData) => Promise<void>;
  campi?: Record<string, string>;
}) {
  return (
    <form
      action={async (form) => {
        await spegniQuestoTelefono();
        await (props.azione ?? esci)(form);
      }}
    >
      {Object.entries(props.campi ?? {}).map(([nome, valore]) => (
        <input key={nome} type="hidden" name={nome} value={valore} />
      ))}
      <button className={props.classe}>{props.testo ?? "Esci"}</button>
    </form>
  );
}
