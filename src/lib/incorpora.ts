// Il codice che l'attività incolla nel proprio sito. Funzioni pure.

const HTML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const proteggi = (t: string) => t.replace(/[&<>"]/g, (c) => HTML[c]);

/** Un pulsante che apre la pagina di prenotazione. Funziona ovunque. */
export const codicePulsante = (indirizzo: string) =>
  `<a href="${proteggi(indirizzo)}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 28px;border-radius:14px;background:#1d4ed8;color:#ffffff;font:700 16px sans-serif;text-decoration:none">Prenota online</a>`;

/**
 * La prenotazione dentro il sito. Lo script regola l'altezza; se il sito lo
 * toglie, resta un riquadro alto 720 che scorre.
 */
export const codiceRiquadro = (indirizzo: string, nome: string) =>
  `<iframe src="${proteggi(indirizzo)}" title="Prenota da ${proteggi(nome)}" data-slotto allow="clipboard-write" style="display:block;width:100%;max-width:480px;height:720px;margin:0 auto;border:0"></iframe>\n` +
  `<script src="${proteggi(new URL("/riquadro.js", indirizzo).toString())}" async></script>`;
