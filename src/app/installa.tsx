"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** L'invito del browser (Android e computer) a installare l'app. */
type Invito = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const EVENTO = "installazione-cambiata";
let invito: Invito | null = null;
let installata = false;

// arriva una volta sola, appena si apre la pagina: va tenuto da parte subito
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    invito = e as Invito;
    window.dispatchEvent(new Event(EVENTO));
  });
  window.addEventListener("appinstalled", () => {
    installata = true;
    invito = null;
    window.dispatchEvent(new Event(EVENTO));
  });
}

type Situazione = "ignota" | "installata" | "bottone" | "iphone" | "menu";

function situazione(): Situazione {
  if (
    installata ||
    window.matchMedia("(display-mode: standalone)").matches ||
    // iPhone, aperta dalla schermata Home
    (navigator as { standalone?: boolean }).standalone
  )
    return "installata";
  if (invito) return "bottone";
  // gli iPad recenti si presentano come un Mac, ma hanno il tocco
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    ? "iphone"
    : "menu";
}

function ascolta(avvisa: () => void) {
  window.addEventListener(EVENTO, avvisa);
  return () => window.removeEventListener(EVENTO, avvisa);
}

/** Attiva l'app nelle pagine di chi gestisce. */
export function AppSlotto() {
  useEffect(() => {
    // senza, l'app funziona lo stesso: manca solo la pagina "senza connessione"
    navigator.serviceWorker
      ?.register("/sw.js", { updateViaCache: "none" })
      .catch((errore) => console.error(errore));
  }, []);
  return null;
}

/** Come mettere Slotto sulla schermata Home. Sparisce se è già installata. */
export function Installa() {
  const come = useSyncExternalStore(ascolta, situazione, () => "ignota" as const);
  const [attesa, setAttesa] = useState(false);
  if (come === "ignota" || come === "installata") return null;

  return (
    <section className="carta flex flex-col gap-3">
      <h2 className="text-lg font-bold">Installa l&apos;app</h2>
      <p className="text-sm text-tenue">
        L&apos;agenda con la sua icona sul telefono, a schermo intero.
      </p>
      {come === "bottone" && (
        <button
          type="button"
          className="bottone"
          disabled={attesa}
          onClick={async () => {
            const questo = invito;
            if (!questo) return;
            setAttesa(true);
            await questo.prompt();
            await questo.userChoice;
            // ogni invito vale una volta sola
            invito = null;
            setAttesa(false);
            window.dispatchEvent(new Event(EVENTO));
          }}
        >
          Installa Slotto
        </button>
      )}
      {come === "iphone" && (
        <>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            <li>
              Tocca <strong>Condividi</strong> (il quadrato con la freccia in su).
            </li>
            <li>
              Scegli <strong>Aggiungi alla schermata Home</strong>.
            </li>
            <li>
              Tocca <strong>Aggiungi</strong> e apri Slotto dalla nuova icona.
            </li>
          </ol>
          <p className="text-sm text-tenue">La prima volta nell&apos;app rifai l&apos;accesso.</p>
        </>
      )}
      {come === "menu" && (
        <p>
          Apri il menu del browser e scegli <strong>Installa app</strong> o{" "}
          <strong>Aggiungi a schermata Home</strong>.
        </p>
      )}
    </section>
  );
}
