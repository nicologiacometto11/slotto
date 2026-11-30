// Calcolo degli orari liberi: funzione pura, nessun accesso al database.
import { giornoSettimana, romaInUtc } from "./tempo";

const MINUTO = 60_000;

export type Intervallo = { inizio: Date; fine: Date };

export type DatiSlot = {
  giorno: string; // AAAA-MM-GG, calendario italiano
  adesso: Date;
  servizio: {
    durataMinuti: number;
    bufferMinuti: number;
    anticipoMinimoMinuti: number;
    /** Ogni quanto può iniziare; null = secondo la durata (più la pausa). */
    passoMinuti: number | null;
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

export const sovrapposti = (a: Intervallo, b: Intervallo) =>
  a.inizio < b.fine && b.inizio < a.fine;
export const dentro = (a: Intervallo, fasce: Intervallo[]) =>
  fasce.some((f) => f.inizio <= a.inizio && a.fine <= f.fine);

/** Risorse attive di un tipo; se tra le ammesse ce n'è di quel tipo, solo quelle. */
export function candidate<R extends { id: string; tipoId: string; attiva: boolean }>(
  risorse: R[],
  ammesse: string[],
  tipoId: string,
) {
  const delTipo = risorse.filter((r) => r.tipoId === tipoId);
  const scelte = delTipo.filter((r) => ammesse.includes(r.id));
  return (scelte.length ? scelte : delTipo).filter((r) => r.attiva);
}

/** Fasce di un giorno come istanti, unendo quelle attaccate o sovrapposte. */
export function fasceDelGiorno(giorno: string, orari: DatiSlot["orari"]): Intervallo[] {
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

/** Inizi allineati all'orologio: ogni `passo` minuti dalla mezzanotte. */
function ogniTanto(giorno: string, passo: number) {
  return Array.from({ length: Math.ceil((24 * 60) / passo) }, (_, i) =>
    romaInUtc(giorno, `${Math.floor((i * passo) / 60)}:${(i * passo) % 60}`),
  ).filter((istante) => istante !== null);
}

/** Inizi in fila a partire da ogni apertura, senza buchi. */
function unoDopoLAltro(fasce: Intervallo[], minuti: number) {
  return fasce.flatMap((f) =>
    Array.from(
      { length: Math.ceil((f.fine.getTime() - f.inizio.getTime()) / (minuti * MINUTO)) },
      (_, i) => new Date(f.inizio.getTime() + i * minuti * MINUTO),
    ),
  );
}

export function calcolaSlot(d: DatiSlot): Slot[] {
  const { durataMinuti, bufferMinuti, anticipoMinimoMinuti, passoMinuti, requisiti } = d.servizio;
  if (!requisiti.length) return [];

  const apertura = fasceDelGiorno(d.giorno, d.orari.filter((o) => o.risorsaId === null));
  const primoUtile = d.adesso.getTime() + anticipoMinimoMinuti * MINUTO;
  const chiusureAttivita = d.chiusure.filter((c) => c.risorsaId === null);

  const richieste = requisiti.map(({ tipoId, quantita }) => {
    const risorse = candidate(d.risorse, d.risorseAmmesse, tipoId).map((r) => {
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
  for (const inizio of passoMinuti
    ? ogniTanto(d.giorno, passoMinuti)
    : unoDopoLAltro(apertura, durataMinuti + bufferMinuti)) {
    if (inizio.getTime() < primoUtile) continue;

    const servizio = { inizio, fine: new Date(inizio.getTime() + durataMinuti * MINUTO) };
    // la pausa deve essere libera da altre prenotazioni, ma può superare la chiusura
    const impegno = { inizio, fine: new Date(servizio.fine.getTime() + bufferMinuti * MINUTO) };
    if (!dentro(servizio, apertura)) continue;
    if (chiusureAttivita.some((c) => sovrapposti(servizio, c))) continue;

    const libere: Slot["libere"] = {};
    const bastano = richieste.every(({ tipoId, quantita, risorse }) => {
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
