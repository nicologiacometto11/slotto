"use client";

import { useEffect, useState } from "react";
import {
  accendiNotifiche,
  notificheAccese,
  provaNotifica,
  spegniNotifiche,
} from "./agenda/[slug]/altro/azioni";
import { RiquadroNotifiche, type StatoNotifiche } from "./riquadro-notifiche";

/** La chiave pubblica nel formato chiesto dal browser. */
function inByte(base64url: string) {
  const testo = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(testo, (c) => c.charCodeAt(0));
}

async function lavoratore() {
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

async function situazione(slug: string): Promise<StatoNotifiche> {
  const ua = navigator.userAgent;
  const iphone =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window))
    return iphone ? "iphone" : "non-supportate";
  if (Notification.permission === "denied") return "bloccate";
  const iscrizione = await (await lavoratore()).pushManager.getSubscription();
  if (!iscrizione || Notification.permission !== "granted") return "spente";
  return (await notificheAccese(slug, iscrizione.endpoint)) ? "accese" : "spente";
}

const NON_RIUSCITO = "Non è riuscito: controlla la connessione e riprova.";

export function Notifiche({ slug, chiave }: { slug: string; chiave: string }) {
  const [stato, setStato] = useState<StatoNotifiche>("ignota");
  const [attesa, setAttesa] = useState(false);
  const [messaggio, setMessaggio] = useState("");

  useEffect(() => {
    let vivo = true;
    situazione(slug)
      .catch((errore) => {
        console.error(errore);
        return "spente" as const;
      })
      .then((s) => vivo && setStato(s));
    return () => {
      vivo = false;
    };
  }, [slug]);

  async function esegui(fai: () => Promise<void>) {
    setAttesa(true);
    setMessaggio("");
    try {
      await fai();
    } catch (errore) {
      console.error(errore);
      setMessaggio(NON_RIUSCITO);
    }
    setAttesa(false);
  }

  const iscritto = async () => (await lavoratore()).pushManager.getSubscription();

  return (
    <RiquadroNotifiche
      stato={stato}
      attesa={attesa}
      messaggio={messaggio}
      accendi={() =>
        esegui(async () => {
          // per prima cosa: l'iPhone chiede il permesso solo subito dopo il tocco
          const permesso = await Notification.requestPermission();
          if (permesso !== "granted") {
            setStato(permesso === "denied" ? "bloccate" : "spente");
            return;
          }
          const { pushManager } = await lavoratore();
          const opzioni = { userVisibleOnly: true, applicationServerKey: inByte(chiave) };
          const iscrizione = await pushManager.subscribe(opzioni).catch(async () => {
            // un'iscrizione fatta con una chiave vecchia va prima tolta
            await (await pushManager.getSubscription())?.unsubscribe();
            return pushManager.subscribe(opzioni);
          });
          const { endpoint, keys } = iscrizione.toJSON();
          if (!(await accendiNotifiche(slug, { endpoint, ...keys })))
            return setMessaggio(NON_RIUSCITO);
          setStato("accese");
        })
      }
      spegni={() =>
        esegui(async () => {
          // l'iscrizione del telefono resta: può servire a un'altra attività
          const iscrizione = await iscritto();
          if (iscrizione) await spegniNotifiche(slug, iscrizione.endpoint);
          setStato("spente");
        })
      }
      prova={() =>
        esegui(async () => {
          const iscrizione = await iscritto();
          if (iscrizione && (await provaNotifica(slug, iscrizione.endpoint)))
            return setMessaggio("Spedita: dovrebbe arrivare tra pochi secondi.");
          setMessaggio("La prova non è partita: disattiva, riattiva e riprova.");
        })
      }
    />
  );
}
