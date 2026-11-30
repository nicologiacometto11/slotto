// Cosa può fare chi: regole pure.
export type Ruolo = "titolare" | "staff";

// il resto della configurazione è riservato al titolare
const DEI_COLLABORATORI = ["nuova-chiusura", "elimina-chiusura"];

export const operazionePermessa = (ruolo: Ruolo, operazione: string) =>
  ruolo === "titolare" || DEI_COLLABORATORI.includes(operazione);

/** Pagina a cui tornare dopo l'accesso: solo un invito di Slotto. */
export function ritornoValido(percorso: unknown) {
  return typeof percorso === "string" && /^\/invito\/[A-Za-z0-9_-]+$/.test(percorso)
    ? percorso
    : null;
}
