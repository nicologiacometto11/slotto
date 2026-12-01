"use client";

import { useSyncExternalStore } from "react";

type Tema = "auto" | "chiaro" | "scuro";
const EVENTO = "tema-cambiato";

/** Va eseguito prima di disegnare la pagina, per non vedere lampi di colore. */
export const SCRIPT_TEMA = `(function(){
  var buio = window.matchMedia("(prefers-color-scheme: dark)");
  // dentro il sito di un'attività: senza banner, e chiaro come la maggior parte dei siti
  var dentro = window.self !== window.top;
  if (dentro) document.documentElement.setAttribute("data-riquadro", "");
  function applica() {
    var scelto;
    try { scelto = localStorage.getItem("tema"); } catch (e) {}
    if (scelto !== "chiaro" && scelto !== "scuro") scelto = buio.matches && !dentro ? "scuro" : "chiaro";
    document.documentElement.setAttribute("data-tema", scelto);
  }
  applica();
  buio.addEventListener("change", applica);
  window.addEventListener("storage", applica);
  window.addEventListener("${EVENTO}", applica);
})()`;

function leggi(): Tema {
  try {
    const t = localStorage.getItem("tema");
    return t === "chiaro" || t === "scuro" ? t : "auto";
  } catch {
    return "auto";
  }
}

function ascolta(avvisa: () => void) {
  window.addEventListener(EVENTO, avvisa);
  window.addEventListener("storage", avvisa);
  return () => {
    window.removeEventListener(EVENTO, avvisa);
    window.removeEventListener("storage", avvisa);
  };
}

export function SelettoreTema() {
  const tema = useSyncExternalStore(ascolta, leggi, () => "auto" as const);
  const scegli = (nuovo: Tema) => {
    try {
      if (nuovo === "auto") localStorage.removeItem("tema");
      else localStorage.setItem("tema", nuovo);
    } catch {
      // navigazione privata: la scelta non si può ricordare
    }
    window.dispatchEvent(new Event(EVENTO));
  };

  return (
    <fieldset className="flex rounded-xl bg-lieve p-1 text-sm font-semibold">
      <legend className="sr-only">Tema</legend>
      {(
        [
          ["auto", "Automatico"],
          ["chiaro", "Chiaro"],
          ["scuro", "Scuro"],
        ] as const
      ).map(([valore, nome]) => (
        <label
          key={valore}
          className={`flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 has-focus-visible:outline-3 has-focus-visible:outline-arancio ${
            tema === valore ? "bg-blu text-white" : "text-tenue"
          }`}
        >
          <input
            type="radio"
            name="tema"
            value={valore}
            checked={tema === valore}
            onChange={() => scegli(valore)}
            className="sr-only"
          />
          {nome}
        </label>
      ))}
    </fieldset>
  );
}
