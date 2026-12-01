// Invio delle notifiche sul telefono (Web Push). La chiave privata sta solo sul
// server; il contenuto viaggia cifrato fino al telefono.
import { sendNotification } from "web-push";
import type { Postino } from "../db/notifiche";

/** `undefined` se le notifiche non sono configurate. */
export function spinta(contatto: string): Postino["telefono"] {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return undefined;

  return async ({ endpoint, p256dh, auth }, messaggio) => {
    try {
      await sendNotification(
        { endpoint, keys: { p256dh, auth } },
        JSON.stringify(messaggio),
        {
          vapidDetails: { subject: `mailto:${contatto}`, publicKey, privateKey },
          // se il telefono è spento, il servizio ci riprova per un giorno
          TTL: 86_400,
          urgency: "high",
          timeout: 10_000,
        },
      );
      return "inviata";
    } catch (errore) {
      const stato = (errore as { statusCode?: number }).statusCode;
      if (stato === 404 || stato === 410) return "scaduta";
      // senza l'indirizzo del telefono nei registri
      throw new Error(`Servizio di notifica: ${stato ?? (errore as Error).message}`);
    }
  };
}
