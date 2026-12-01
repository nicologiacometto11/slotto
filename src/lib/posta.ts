// Spedizione con Resend. La chiave sta solo sul server.
import type { Postino } from "../db/notifiche";
import { mittente } from "./messaggi";
import { spinta } from "./spinta";

/** `null` se le email non sono configurate. */
export function postino(): Postino | null {
  const chiave = process.env.RESEND_API_KEY;
  // i link nelle email vengono solo da qui, mai dalla richiesta ricevuta
  const sito = process.env.SITO_URL?.replace(/\/+$/, "");
  if (!chiave || !sito) return null;
  const indirizzo = process.env.EMAIL_MITTENTE || "info@slotto.eu";

  return {
    sito,
    telefono: spinta(indirizzo),
    invia: async (m) => {
      const risposta = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${chiave}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `slotto/${m.id}`,
        },
        body: JSON.stringify({
          from: mittente(m.nomeMittente, indirizzo),
          to: m.a,
          subject: m.oggetto,
          text: m.testo,
          html: m.html,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!risposta.ok)
        throw new Error(`Resend ${risposta.status}: ${(await risposta.text()).slice(0, 300)}`);
    },
  };
}
