// Testi delle email: funzioni pure.
import { oggiRoma, oraRoma } from "./tempo";

export type DatiMessaggio = {
  tipo: "conferma" | "promemoria" | "disdetta" | "spostamento";
  destinatario: "cliente" | "attivita";
  attivita: { nome: string; indirizzo: string | null; telefono: string | null; slug: string };
  servizio: string;
  inizio: Date;
  partecipanti: number;
  cliente: { nome: string; telefono: string | null; note: string | null };
  token: string;
  /** Per le disdette: l'ha chiesta il cliente. */
  dalCliente: boolean;
  /** Indirizzo di Slotto, senza barra finale. */
  sito: string;
};

const formato = (opzioni: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...opzioni });
const lunga = formato({ weekday: "long", day: "numeric", month: "long" });
const breve = formato({ weekday: "short", day: "numeric", month: "short" });

const HTML: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const proteggi = (t: string) => t.replace(/[&<>"']/g, (c) => HTML[c]);

const unaRiga = (t: string) => t.replace(/\s+/g, " ").trim();

/** `"Nome tramite Slotto" <indirizzo>`: dal nome si tolgono i caratteri speciali. */
export function mittente(nome: string, indirizzo: string) {
  const pulito = unaRiga(nome.replace(/["<>\\]/g, ""));
  return `"${pulito === "Slotto" ? pulito : `${pulito} tramite Slotto`}" <${indirizzo}>`;
}

function conLink(oggetto: string, righe: string[], link: { testo: string; url: string }) {
  return {
    oggetto: unaRiga(oggetto),
    testo: `${righe.join("\n")}\n\n${link.testo}: ${link.url}\n`,
    html:
      righe.map((r) => `<p>${proteggi(r)}</p>`).join("") +
      `<p><a href="${proteggi(link.url)}">${proteggi(link.testo)}</a></p>`,
  };
}

export const componiInvito = (attivita: string, url: string, giorni: number) =>
  conLink(
    `Invito a collaborare con ${attivita}`,
    [
      `${attivita} ti invita a usare la sua agenda su Slotto.`,
      `L'invito vale ${giorni} giorni, solo per questa email.`,
    ],
    { testo: "Accetta l'invito", url },
  );

export const componiPassword = (url: string) =>
  conLink(
    "Scegli una nuova password",
    [
      "Hai chiesto di reimpostare la password di Slotto.",
      "Il link vale per poco tempo e una volta sola. Se non sei stato tu, ignora questa email.",
    ],
    { testo: "Nuova password", url },
  );

export function componi(d: DatiMessaggio) {
  const quando = `${lunga.format(d.inizio)} alle ${oraRoma(d.inizio)}`;
  const nome = d.attivita.nome;
  const persone = d.partecipanti > 1 ? `${d.partecipanti} persone` : null;
  const righe: (string | null)[] = [];
  let oggetto: string;
  let link: { testo: string; url: string } | null = null;

  if (d.destinatario === "cliente") {
    const [titolo, frase] = {
      conferma: ["Prenotazione confermata", "La tua prenotazione è confermata."],
      promemoria: ["Promemoria", "Ti ricordiamo la tua prenotazione."],
      spostamento: ["Prenotazione spostata", "La tua prenotazione è stata spostata. Ecco i nuovi dati."],
      disdetta: d.dalCliente
        ? ["Prenotazione disdetta", "Hai disdetto questa prenotazione."]
        : ["Prenotazione annullata", `${nome} ha annullato questa prenotazione.`],
    }[d.tipo];
    oggetto = `${titolo} - ${nome}`;
    righe.push(
      `Ciao ${d.cliente.nome},`,
      frase,
      `${d.servizio}, ${quando}`,
      persone,
      d.attivita.indirizzo,
      d.attivita.telefono && `Telefono: ${d.attivita.telefono}`,
    );
    link =
      d.tipo === "disdetta"
        ? { testo: "Prenota di nuovo", url: `${d.sito}/${d.attivita.slug}` }
        : { testo: "Sposta o disdici", url: `${d.sito}/prenotazione/${d.token}` };
  } else {
    const titolo = {
      conferma: "Nuova prenotazione",
      promemoria: "Promemoria",
      spostamento: "Prenotazione spostata",
      disdetta: "Disdetta",
    }[d.tipo];
    oggetto = `${titolo}: ${d.cliente.nome}, ${breve.format(d.inizio)} ${oraRoma(d.inizio)}`;
    righe.push(
      `${titolo} per ${nome}.`,
      `${d.servizio}, ${quando}`,
      persone,
      `Cliente: ${d.cliente.nome}`,
      d.cliente.telefono && `Telefono: ${d.cliente.telefono}`,
      d.cliente.note && `Note: ${d.cliente.note}`,
    );
    link = {
      testo: "Apri l'agenda",
      url: `${d.sito}/agenda/${d.attivita.slug}?giorno=${oggiRoma(d.inizio)}`,
    };
  }

  return conLink(
    oggetto,
    righe.filter((r): r is string => Boolean(r)),
    link,
  );
}
