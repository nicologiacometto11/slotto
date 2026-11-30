// Regole di prova, abbonamento e indirizzo della pagina di un'attività.

export const GIORNI_PROVA = 14;

export function statoAbbonamento(
  a: { provaFinoAl: Date; abbonamentoFinoAl: Date | null },
  adesso: Date,
) {
  if (a.abbonamentoFinoAl && a.abbonamentoFinoAl > adesso)
    return { tipo: "abbonamento" as const, attivo: true, fino: a.abbonamentoFinoAl };
  if (a.provaFinoAl > adesso)
    return { tipo: "prova" as const, attivo: true, fino: a.provaFinoAl };
  return {
    tipo: "scaduto" as const,
    attivo: false,
    fino:
      a.abbonamentoFinoAl && a.abbonamentoFinoAl > a.provaFinoAl
        ? a.abbonamentoFinoAl
        : a.provaFinoAl,
  };
}

// indirizzi usati dalle pagine di Slotto
const RISERVATI = [
  "abbonamenti",
  "accedi",
  "admin",
  "agenda",
  "api",
  "cookie",
  "demo",
  "interno",
  "invito",
  "nuova",
  "password",
  "privacy",
  "prenotazione",
  "registrati",
  "stato",
  "trattamento-dati",
];

export function slugValido(slug: string) {
  return (
    slug.length >= 3 &&
    slug.length <= 40 &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
    !RISERVATI.includes(slug)
  );
}

export function slugDaNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}
