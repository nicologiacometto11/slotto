// Calcolo degli orari liberi: funzione pura, nessun accesso al database.
import { giornoSettimana, romaInUtc } from "./tempo";

export const PASSO_MINUTI = 30;
const MINUTO = 60_000;

type Intervallo = { inizio: Date; fine: Date };

export type DatiSlot = {
  giorno: string; // AAAA-MM-GG, calendario italiano
  adesso: Date;
  servizio: {
    durataMinuti: number;
    bufferMinuti: number;
    anticipoMinimoMinuti: number;
    requisiti: { tipoId: string; quantita: number }[];
  };
  risorse: { id: string; tipoId: string; attiva: boolean }[];
  /** Se di un tipo non c'è nessuna risorsa qui, vanno bene tutte quelle del tipo. */
  risorseAmmesse: string[];
  /** Orari settimanali in ora italiana; `risorsaId` null = apertura dell'attività. */
  orari: { risorsaId: string | null; giornoSettimana: number; dalle: string; alle: string }[];
  /** `risorsaId` null = chiusa tutta l'attività. */
  chiusure: (Intervallo & { risorsaId: string | null })[];
  /** Solo quelle attive; includono già la pausa dopo il servizio. */
  occupazioni: (Intervallo & { risorsaId: string })[];
};

export type Slot = Intervallo & {
  /** Per ogni tipo richiesto, le risorse libere in questo orario. */
  libere: Record<string, string[]>;
};

const sovrapposti = (a: Intervallo, b: Intervallo) => a.inizio < b.fine && b.inizio < a.fine;
const dentro = (a: Intervallo, fasce: Intervallo[]) =>
  fasce.some((f) => f.inizio <= a.inizio && a.fine <= f.fine);

/** Fasce di un giorno come istanti, unendo quelle attaccate o sovrapposte. */
function fasceDelGiorno(giorno: string, orari: DatiSlot["orari"]): Intervallo[] {
  const settimana = giornoSettimana(giorno);
  // un estremo nell'ora inesistente si sposta avanti di un'ora
  const istante = (ora: string) => {
    const [h, m] = ora.split(":").map(Number);
    return romaInUtc(giorno, ora) ?? romaInUtc(giorno, `${h + 1}:${m}`)!;
  };
  const fasce = orari
    .filter((o) => o.giornoSettimana === settimana)
    .map((o) => ({ inizio: istante(o.dalle), fine: istante(o.alle) }))
    .sort((a, b) => a.inizio.getTime() - b.inizio.getTime());

  const unite: Intervallo[] = [];
  for (const f of fasce) {
    const ultima = unite.at(-1);
    if (ultima && f.inizio <= ultima.fine) {
      if (f.fine > ultima.fine) ultima.fine = f.fine;
    } else unite.push(f);
  }
  return unite;
}

export function calcolaSlot(d: DatiSlot): Slot[] {
  const { durataMinuti, bufferMinuti, anticipoMinimoMinuti, requisiti } = d.servizio;
  if (!requisiti.length) return [];

  const apertura = fasceDelGiorno(d.giorno, d.orari.filter((o) => o.risorsaId === null));
  const primoUtile = d.adesso.getTime() + anticipoMinimoMinuti * MINUTO;
  const chiusureAttivita = d.chiusure.filter((c) => c.risorsaId === null);

  const candidate = requisiti.map(({ tipoId, quantita }) => {
    const delTipo = d.risorse.filter((r) => r.tipoId === tipoId);
    const ammesse = delTipo.filter((r) => d.risorseAmmesse.includes(r.id));
    const risorse = (ammesse.length ? ammesse : delTipo)
      .filter((r) => r.attiva)
      .map((r) => {
        const propri = d.orari.filter((o) => o.risorsaId === r.id);
        return {
          id: r.id,
          // senza orari propri segue quelli dell'attività
          fasce: propri.length ? fasceDelGiorno(d.giorno, propri) : null,
          chiusure: d.chiusure.filter((c) => c.risorsaId === r.id),
          occupazioni: d.occupazioni.filter((o) => o.risorsaId === r.id),
        };
      });
    return { tipoId, quantita, risorse };
  });

  const slot: Slot[] = [];
  for (let minuti = 0; minuti < 24 * 60; minuti += PASSO_MINUTI) {
    const inizio = romaInUtc(d.giorno, `${Math.floor(minuti / 60)}:${minuti % 60}`);
    if (!inizio || inizio.getTime() < primoUtile) continue;

    const servizio = { inizio, fine: new Date(inizio.getTime() + durataMinuti * MINUTO) };
    // la pausa deve essere libera da altre prenotazioni, ma può superare la chiusura
    const impegno = { inizio, fine: new Date(servizio.fine.getTime() + bufferMinuti * MINUTO) };
    if (!dentro(servizio, apertura)) continue;
    if (chiusureAttivita.some((c) => sovrapposti(servizio, c))) continue;

    const libere: Slot["libere"] = {};
    const bastano = candidate.every(({ tipoId, quantita, risorse }) => {
      libere[tipoId] = risorse
        .filter(
          (r) =>
            (!r.fasce || dentro(servizio, r.fasce)) &&
            !r.chiusure.some((c) => sovrapposti(servizio, c)) &&
            !r.occupazioni.some((o) => sovrapposti(impegno, o)),
        )
        .map((r) => r.id);
      return libere[tipoId].length >= quantita;
    });
    if (bastano) slot.push({ ...servizio, libere });
  }
  return slot;
}
