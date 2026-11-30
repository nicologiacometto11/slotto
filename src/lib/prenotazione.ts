// Controllo dei dati inseriti da chi prenota.

export type DatiCliente = { nome: string; telefono: string; email: string; note: string };
export type Errori = Partial<Record<keyof DatiCliente, string>>;
export type Cliente = {
  nome: string;
  telefono: string;
  email: string | null;
  note: string | null;
};

export function controllaCliente(
  dati: DatiCliente,
): { ok: true; cliente: Cliente } | { ok: false; errori: Errori } {
  const nome = dati.nome.trim().replace(/\s+/g, " ");
  const telefono = dati.telefono.replace(/[\s./()-]/g, "");
  const email = dati.email.trim().toLowerCase();
  const note = dati.note.trim();
  const errori: Errori = {};

  if (nome.length < 2 || nome.length > 80) errori.nome = "Scrivi nome e cognome.";
  if (!/^\+?\d{6,15}$/.test(telefono)) errori.telefono = "Scrivi un numero di telefono valido.";
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
    errori.email = "Questa email non sembra valida.";
  if (note.length > 500) errori.note = "Massimo 500 caratteri.";

  if (Object.keys(errori).length) return { ok: false, errori };
  return {
    ok: true,
    cliente: { nome, telefono, email: email || null, note: note || null },
  };
}
