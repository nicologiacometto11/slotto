// Un appuntamento da salvare nel calendario del cliente. Funzioni pure.

export type Evento = {
  /** Stabile per la stessa prenotazione: riaggiungendola si aggiorna, dove il calendario lo permette. */
  id: string;
  titolo: string;
  inizio: Date;
  fine: Date;
  luogo: string | null;
  descrizione: string;
};

/** 20270112T090000Z */
const istante = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

const proteggi = (testo: string) =>
  testo.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");

/** Righe di massimo 75 byte (RFC 5545), senza spezzare un carattere. */
function piega(riga: string) {
  const misura = new TextEncoder();
  const parti = [""];
  let byte = 0;
  for (const carattere of riga) {
    const quanti = misura.encode(carattere).length;
    // le righe successive iniziano con uno spazio, che conta
    if (byte + quanti > (parti.length === 1 ? 75 : 74)) {
      parti.push("");
      byte = 0;
    }
    parti[parti.length - 1] += carattere;
    byte += quanti;
  }
  return parti.join("\r\n ");
}

/** File .ics, per Calendario di Apple, Outlook e gli altri. */
export function fileIcs(e: Evento, adesso: Date) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Slotto//Prenotazioni//IT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@slotto.eu`,
    `DTSTAMP:${istante(adesso)}`,
    `DTSTART:${istante(e.inizio)}`,
    `DTEND:${istante(e.fine)}`,
    `SUMMARY:${proteggi(e.titolo)}`,
    ...(e.luogo ? [`LOCATION:${proteggi(e.luogo)}`] : []),
    `DESCRIPTION:${proteggi(e.descrizione)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(piega)
    .join("\r\n");
}

export function linkGoogle(e: Evento) {
  const dati = new URLSearchParams({
    action: "TEMPLATE",
    text: e.titolo,
    dates: `${istante(e.inizio)}/${istante(e.fine)}`,
    details: e.descrizione,
    ...(e.luogo && { location: e.luogo }),
  });
  return `https://calendar.google.com/calendar/render?${dati}`;
}
