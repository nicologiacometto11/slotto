// 23P01: l'EXCLUDE ha trovato una sovrapposizione; 40P01: due inserimenti incrociati
const CONFLITTI = ["23P01", "40P01"];
const TENTATIVI = 5;

export function conflitto(errore: unknown): boolean {
  if (typeof errore !== "object" || errore === null) return false;
  const e = errore as { code?: string; cause?: unknown };
  return CONFLITTI.includes(e.code ?? "") || conflitto(e.cause);
}

/** Se qualcun altro prende la stessa risorsa nel frattempo, si riprova. */
export async function conRitentativi<T>(seFallisce: T, prova: () => Promise<T>): Promise<T> {
  for (let tentativo = 1; tentativo <= TENTATIVI; tentativo++) {
    try {
      return await prova();
    } catch (errore) {
      if (!conflitto(errore)) throw errore;
    }
  }
  return seFallisce;
}
