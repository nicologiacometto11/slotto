// Chi è "la stessa persona": stesso nome e stesso telefono. Funzioni pure.

export const MAX_NOTA = 1000;
/** Quante persone si mostrano in una volta. */
export const MAX_ELENCO = 50;

const pulito = (nome: string) => nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("it");
/** Ultime 9 cifre: il prefisso internazionale non cambia la persona. */
const coda = (telefono: string) => telefono.replace(/\D/g, "").slice(-9);

export const chiavePersona = (nome: string, telefono: string | null) =>
  `${pulito(nome)}|${coda(telefono ?? "")}`;

export type RigaCliente = {
  id: string;
  nome: string;
  telefono: string | null;
  email: string | null;
  notaPrivata: string | null;
  creatoIl: Date;
};

export type Persona = {
  /** Una delle sue righe: serve per l'indirizzo della scheda. */
  id: string;
  ids: string[];
  nome: string;
  telefono: string | null;
  email: string[];
  nota: string | null;
};

/** Unisce le righe della stessa persona; i dati più recenti prevalgono. */
export function raggruppa(righe: RigaCliente[]): Persona[] {
  const persone = new Map<string, Persona>();
  for (const r of [...righe].sort((a, b) => b.creatoIl.getTime() - a.creatoIl.getTime())) {
    const chiave = chiavePersona(r.nome, r.telefono);
    const p = persone.get(chiave);
    if (!p) {
      persone.set(chiave, {
        id: r.id,
        ids: [r.id],
        nome: r.nome,
        telefono: r.telefono,
        email: r.email ? [r.email] : [],
        nota: r.notaPrivata,
      });
      continue;
    }
    p.ids.push(r.id);
    p.nota ??= r.notaPrivata;
    if (r.email && !p.email.includes(r.email)) p.email.push(r.email);
  }
  return [...persone.values()].sort((a, b) => a.nome.localeCompare(b.nome, "it"));
}

const senzaAccenti = (t: string) =>
  t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("it");

/** Cerca nel nome (anche senza accenti) o nelle cifre del telefono. */
export function cerca<P extends Persona>(persone: P[], testo: string) {
  const parole = senzaAccenti(testo).split(/\s+/).filter(Boolean);
  if (!parole.length) return persone;
  const cifre = testo.replace(/[\s./()+-]/g, "");
  return persone.filter(
    (p) =>
      (/^\d{3,}$/.test(cifre) && p.telefono?.replace(/\D/g, "").includes(cifre)) ||
      parole.every((x) => senzaAccenti(p.nome).includes(x)),
  );
}

/** Testo della nota come si salva: vuoto = nessuna nota. */
export function pulisciNota(testo: string) {
  const nota = testo.replace(/\r\n?/g, "\n").trim();
  if (nota.length > MAX_NOTA) return null;
  return { nota: nota || null };
}
