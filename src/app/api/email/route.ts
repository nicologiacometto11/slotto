// Chiamata a intervalli (cron) per spedire promemoria ed email rimaste in coda.
import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { scadiRichieste } from "@/db/agenda";
import { pulisciStorico } from "@/db/conservazione";
import { pulisciLimiti } from "@/db/limiti";
import { inviaNotifiche } from "@/db/notifiche";
import { postino } from "@/lib/posta";

export async function GET(richiesta: Request) {
  const segreto = process.env.CRON_SECRET;
  const ricevuto = Buffer.from(richiesta.headers.get("authorization") ?? "");
  const atteso = Buffer.from(`Bearer ${segreto}`);
  if (!segreto || ricevuto.length !== atteso.length || !timingSafeEqual(ricevuto, atteso))
    return new Response("Non autorizzato", { status: 401 });
  await pulisciLimiti(getDb(), new Date());
  await pulisciStorico(getDb(), new Date());
  // prima delle email, così l'avviso di scadenza parte subito
  await scadiRichieste(getDb(), new Date());
  const p = postino();
  if (!p) return new Response("Email non configurate", { status: 503 });
  return Response.json(await inviaNotifiche(getDb(), new Date(), p));
}
