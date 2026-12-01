// L'appuntamento di un link personale, per il calendario del cliente:
// il file .ics, oppure (con ?google) il passaggio a Google Calendar.
import { connection } from "next/server";
import { getDb } from "@/db";
import { leggiPerToken } from "@/db/gestione";
import { fileIcs, linkGoogle } from "@/lib/calendario";
import { eventoPrenotazione } from "@/lib/calendario-prenotazione";

export async function GET(
  richiesta: Request,
  { params }: RouteContext<"/prenotazione/[token]/calendario">,
) {
  await connection();
  const { token } = await params;
  const adesso = new Date();
  const p = await leggiPerToken(getDb(), token, adesso);
  // si salva solo ciò che è confermato
  if (!p || p.stato !== "confermata")
    return new Response("Prenotazione non disponibile", { status: 404 });

  const url = new URL(richiesta.url);
  // lo stesso indirizzo con cui è stato raggiunto Slotto
  const host = richiesta.headers.get("host") ?? url.host;
  const protocollo = richiesta.headers.get("x-forwarded-proto") ?? url.protocol.slice(0, -1);
  const evento = eventoPrenotazione({
    id: p.id,
    servizio: p.servizio.nome,
    attivita: p.c.attivita,
    inizio: p.inizio,
    fine: p.fine,
    link: `${protocollo}://${host}/prenotazione/${token}`,
  });
  const comuni = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

  if (url.searchParams.has("google"))
    return new Response(null, { status: 302, headers: { ...comuni, Location: linkGoogle(evento) } });
  return new Response(fileIcs(evento, adesso), {
    headers: {
      ...comuni,
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="appuntamento.ics"',
    },
  });
}
