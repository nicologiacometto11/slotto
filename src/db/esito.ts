// Pezzi comuni alle modifiche fatte dal pannello.
export type Risultato = { ok: true } | { ok: false; errore: string };

export const OK: Risultato = { ok: true };
export const errore = (testo: string): Risultato => ({ ok: false, errore: testo });
export const NON_TROVATO = errore("Elemento non trovato: ricarica la pagina.");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const idValido = (id: string) => UUID.test(id);
