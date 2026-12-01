// Testi delle email: funzioni pure.
import { oggiRoma, oraRoma } from "./tempo";

export type DatiMessaggio = {
  tipo: "conferma" | "promemoria" | "disdetta" | "spostamento" | "richiesta" | "rifiuto";
  destinatario: "cliente" | "attivita";
  attivita: {
    nome: string;
    indirizzo: string | null;
    telefono: string | null;
    slug: string;
    logoUrl?: string | null;
  };
  servizio: string;
  inizio: Date;
  partecipanti: number;
  cliente: { nome: string; telefono: string | null; note: string | null; email?: string | null };
  token: string;
  /** Per le disdette: l'ha chiesta il cliente. */
  dalCliente: boolean;
  /** La richiesta da confermare viene da uno spostamento. */
  spostata?: boolean;
  /** Il rifiuto è una scadenza: nessuno ha risposto. */
  scaduta?: boolean;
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

type Contenuto = {
  oggetto: string;
  /** Nome in testata: l'attività, oppure Slotto. */
  testata: string;
  logo?: string | null;
  titolo: string;
  frasi: string[];
  /** Le righe del riquadro; la prima in evidenza. */
  dettagli?: string[];
  link: { testo: string; url: string };
  /** Collegamenti in più, meno in vista del bottone. */
  altri?: { testo: string; url: string }[];
  nota?: string;
};

const CARATTERE = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";

// Posta: tabelle e stili in linea, gli unici che tutti i programmi rispettano.
function html(c: Contenuto) {
  const p = (t: string, stile: string) => `<p style="margin:0 0 12px;${stile}">${proteggi(t)}</p>`;
  const logo = c.logo?.startsWith("https://")
    ? `<img src="${proteggi(c.logo)}" alt="" width="48" height="48" style="display:inline-block;vertical-align:middle;border-radius:12px;background:#ffffff;margin-right:12px;object-fit:contain">`
    : "";
  const riquadro = c.dettagli?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="border:1px solid #cbd5e1;border-left:6px solid #f97316;border-radius:12px;padding:16px 18px">${c.dettagli
        .map((r, i) =>
          // servizio e data in evidenza: sono ciò che si cerca
          p(r, i < 2 ? "font-size:18px;font-weight:700;color:#0f172a" : "font-size:15px;color:#475569"),
        )
        .join("")}</td></tr></table>`
    : "";

  return (
    `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${proteggi(c.oggetto)}</title></head>` +
    `<body style="margin:0;padding:0;background:#f1f5f9;${CARATTERE}">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden;${CARATTERE}">` +
    `<tr><td style="background:#1e40af;color:#ffffff;padding:22px 24px;font-size:20px;font-weight:700">${logo}<span style="vertical-align:middle">${proteggi(c.testata)}</span></td></tr>` +
    `<tr><td style="padding:28px 24px 24px">` +
    `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#0f172a">${proteggi(c.titolo)}</h1>` +
    c.frasi.map((t) => p(t, "font-size:16px;line-height:1.5;color:#0f172a")).join("") +
    riquadro +
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px"><tr><td style="background:#1d4ed8;border-radius:14px">` +
    `<a href="${proteggi(c.link.url)}" style="display:inline-block;padding:15px 26px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">${proteggi(c.link.testo)}</a>` +
    `</td></tr></table>` +
    (c.altri ?? [])
      .map(
        (l) =>
          `<p style="margin:14px 0 0;font-size:15px"><a href="${proteggi(l.url)}" style="color:#1d4ed8;font-weight:700">${proteggi(l.testo)}</a></p>`,
      )
      .join("") +
    (c.nota ? p(c.nota, "margin-top:16px;font-size:13px;line-height:1.5;color:#475569") : "") +
    `</td></tr></table>` +
    `<p style="margin:16px 0 0;font-size:12px;color:#64748b">Inviata con Slotto</p>` +
    `</td></tr></table></body></html>`
  );
}

function email(c: Contenuto) {
  const righe = [c.titolo, ...c.frasi, ...(c.dettagli ?? []), c.nota].filter(Boolean);
  return {
    oggetto: unaRiga(c.oggetto),
    testo: `${righe.join("\n")}\n\n${[c.link, ...(c.altri ?? [])]
      .map((l) => `${l.testo}: ${l.url}`)
      .join("\n")}\n`,
    html: html(c),
  };
}

export const componiInvito = (attivita: string, url: string, giorni: number) =>
  email({
    oggetto: `Invito a collaborare con ${attivita}`,
    testata: attivita,
    titolo: "Sei stato invitato",
    frasi: [`${attivita} ti invita a usare la sua agenda su Slotto.`],
    link: { testo: "Accetta l'invito", url },
    nota: `L'invito vale ${giorni} giorni, solo per questa email.`,
  });

// il logo sta sullo stesso sito del link
const logoSlotto = (url: string) => new URL("/logo-slotto.png", url).toString();

export const componiPassword = (url: string) =>
  email({
    logo: logoSlotto(url),
    oggetto: "Scegli una nuova password",
    testata: "Slotto",
    titolo: "Nuova password",
    frasi: ["Hai chiesto di reimpostare la password di Slotto."],
    link: { testo: "Scegli la password", url },
    nota: "Il link vale per poco tempo e una volta sola. Se non sei stato tu, ignora questa email.",
  });

export const componiRegistrazione = (url: string) =>
  email({
    logo: logoSlotto(url),
    oggetto: "Conferma la tua email",
    testata: "Slotto",
    titolo: "Ci sei quasi",
    frasi: ["Conferma il tuo indirizzo e scegli la password: poi potrai usare Slotto."],
    link: { testo: "Conferma e scegli la password", url },
    nota: "Il link vale per poco tempo e una volta sola. Se non sei stato tu, ignora questa email.",
  });

const titoloAttivita = (d: DatiMessaggio) =>
  ({
    conferma: "Nuova prenotazione",
    promemoria: "Promemoria",
    spostamento: "Prenotazione spostata",
    disdetta: "Disdetta",
    richiesta: d.spostata ? "Spostamento da confermare" : "Richiesta da confermare",
    rifiuto: "Richiesta non accettata",
  })[d.tipo];

const giornoInAgenda = (d: DatiMessaggio) =>
  `/agenda/${d.attivita.slug}?giorno=${oggiRoma(d.inizio)}`;

export function componi(d: DatiMessaggio) {
  const quando = `${lunga.format(d.inizio)} alle ${oraRoma(d.inizio)}`;
  const nome = d.attivita.nome;
  const presenti = (righe: (string | null | false)[]) =>
    righe.filter((r): r is string => Boolean(r));
  const comuni = [
    d.servizio,
    quando,
    d.partecipanti > 1 && `${d.partecipanti} persone`,
  ];

  if (d.destinatario === "cliente") {
    const [titolo, frase] = {
      conferma: ["Prenotazione confermata", "La tua prenotazione è confermata."],
      promemoria: ["Promemoria", "Ti ricordiamo la tua prenotazione."],
      spostamento: ["Prenotazione spostata", "La tua prenotazione è stata spostata. Ecco i nuovi dati."],
      richiesta: [
        "Richiesta ricevuta",
        `${nome} deve ancora confermarla: ti scriviamo appena risponde.`,
      ],
      rifiuto: d.scaduta
        ? ["Richiesta scaduta", `${nome} non ha risposto in tempo: la prenotazione non è confermata.`]
        : ["Richiesta non accettata", `${nome} non ha potuto accettare la tua richiesta.`],
      disdetta: d.dalCliente
        ? ["Prenotazione disdetta", "Hai disdetto questa prenotazione."]
        : ["Prenotazione annullata", `${nome} ha annullato questa prenotazione.`],
    }[d.tipo];
    return email({
      oggetto: `${titolo} - ${nome}`,
      testata: nome,
      logo: d.attivita.logoUrl,
      titolo,
      frasi: [`Ciao ${d.cliente.nome},`, frase],
      dettagli: presenti([
        ...comuni,
        d.attivita.indirizzo,
        d.attivita.telefono && `Telefono: ${d.attivita.telefono}`,
      ]),
      link:
        d.tipo === "disdetta" || d.tipo === "rifiuto"
          ? { testo: "Prenota di nuovo", url: `${d.sito}/${d.attivita.slug}` }
          : {
              testo: d.tipo === "richiesta" ? "Controlla la richiesta" : "Sposta o disdici",
              url: `${d.sito}/prenotazione/${d.token}`,
            },
      // da salvare solo quando c'è un orario confermato e nuovo
      altri:
        d.tipo === "conferma" || d.tipo === "spostamento"
          ? [
              { testo: "Aggiungi al calendario (iPhone, Outlook)", url: `${d.sito}/prenotazione/${d.token}/calendario` },
              { testo: "Aggiungi a Google Calendar", url: `${d.sito}/prenotazione/${d.token}/calendario?google` },
            ]
          : undefined,
    });
  }

  const titolo = titoloAttivita(d);
  return email({
    oggetto: `${titolo}: ${d.cliente.nome}, ${breve.format(d.inizio)} ${oraRoma(d.inizio)}`,
    testata: nome,
    logo: d.attivita.logoUrl,
    titolo,
    frasi: [`${titolo} per ${nome}.`],
    dettagli: presenti([
      ...comuni,
      `Cliente: ${d.cliente.nome}`,
      d.cliente.telefono && `Telefono: ${d.cliente.telefono}`,
      d.cliente.note && `Note: ${d.cliente.note}`,
    ]),
    link: {
      testo: "Apri l'agenda",
      url: `${d.sito}${giornoInAgenda(d)}`,
    },
  });
}

/** La notifica sul telefono di chi gestisce: corta, si legge a schermo bloccato. */
export function componiNotifica(d: DatiMessaggio) {
  return {
    titolo: titoloAttivita(d),
    testo: [
      unaRiga(d.cliente.nome),
      d.servizio,
      `${breve.format(d.inizio)}, ${oraRoma(d.inizio)}`,
      d.partecipanti > 1 && `${d.partecipanti} persone`,
    ]
      .filter(Boolean)
      .join(" · "),
    // relativo: si apre nell'app, qualunque sia l'indirizzo con cui è installata
    url: giornoInAgenda(d),
  };
}
