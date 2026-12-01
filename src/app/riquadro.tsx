"use client";

import { useEffect } from "react";

/**
 * Quando la pagina di prenotazione sta dentro il sito dell'attività: dice quanto
 * è alta e apre in una nuova scheda ciò che non può stare nel riquadro.
 */
export function Riquadro({ slug }: { slug: string }) {
  useEffect(() => {
    if (window.self === window.top) return;
    let indirizzo = window.location.href;
    // si comunica solo l'altezza: niente dati di chi prenota
    const misura = () => {
      const cambiata = indirizzo !== window.location.href;
      indirizzo = window.location.href;
      window.parent.postMessage(
        { slotto: "altezza", altezza: Math.ceil(document.body.scrollHeight), cambiata },
        "*",
      );
    };
    const osserva = new ResizeObserver(misura);
    osserva.observe(document.body);
    const ripeti = (e: MessageEvent) => {
      if (e.data?.slotto === "ripeti") misura();
    };
    const clic = (e: MouseEvent) => {
      const link = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
      if (!link || !link.protocol.startsWith("http")) return;
      const resta =
        link.origin === window.location.origin &&
        (link.pathname === `/${slug}` || link.pathname.startsWith(`/${slug}/`));
      if (!resta) {
        link.target = "_blank";
        link.rel = "noopener";
      }
    };
    window.addEventListener("message", ripeti);
    document.addEventListener("click", clic, true);
    return () => {
      osserva.disconnect();
      window.removeEventListener("message", ripeti);
      document.removeEventListener("click", clic, true);
    };
  }, [slug]);
  return null;
}
