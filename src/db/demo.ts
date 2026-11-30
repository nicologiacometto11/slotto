// Attività di esempio con dati INVENTATI: servono per sviluppo e demo finché
// non c'è il pannello di configurazione. Aggiungerne una = aggiungere dati qui.
import type { Db } from "./tipi";
import * as s from "./schema";

type Demo = {
  slug: string;
  nome: string;
  tipi: { singolare: string; plurale: string; risorse: string[] }[];
  servizi: {
    nome: string;
    durataMinuti: number;
    bufferMinuti: number;
    prezzoCentesimi: number;
    capienzaMax: number;
    passoMinuti?: number;
    // `tipo` = nome singolare di un tipo qui sopra
    requisiti: { tipo: string; per: "sessione" | "partecipante" }[];
  }[];
  giorni: number[]; // 1 = lunedì
  fasce: [dalle: string, alle: string][];
};

const lezione = [
  { tipo: "Istruttore", per: "sessione" },
  { tipo: "Cavallo", per: "partecipante" },
] satisfies Demo["servizi"][number]["requisiti"];

const poltrona = [
  { tipo: "Operatore", per: "sessione" },
  { tipo: "Poltrona", per: "sessione" },
] satisfies Demo["servizi"][number]["requisiti"];

export const DEMO: Demo[] = [
  {
    slug: "ladearanch",
    nome: "La Dea Ranch",
    tipi: [
      { singolare: "Istruttore", plurale: "Istruttori", risorse: ["Giulia", "Marco"] },
      {
        singolare: "Cavallo",
        plurale: "Cavalli",
        risorse: ["Fulmine", "Luna", "Nuvola", "Stella", "Toffee"],
      },
    ],
    servizi: [
      { nome: "Lezione singola", durataMinuti: 60, bufferMinuti: 15, prezzoCentesimi: 3500, capienzaMax: 1, passoMinuti: 30, requisiti: lezione },
      { nome: "Lezione di gruppo", durataMinuti: 60, bufferMinuti: 15, prezzoCentesimi: 2500, capienzaMax: 4, passoMinuti: 30, requisiti: lezione },
    ],
    giorni: [2, 3, 4, 5, 6, 7],
    fasce: [["09:00", "13:00"], ["15:00", "19:00"]],
  },
  {
    slug: "salone-demo",
    nome: "Salone Demo",
    tipi: [
      { singolare: "Operatore", plurale: "Operatori", risorse: ["Anna", "Luca"] },
      { singolare: "Poltrona", plurale: "Poltrone", risorse: ["Poltrona 1", "Poltrona 2"] },
    ],
    servizi: [
      { nome: "Taglio", durataMinuti: 30, bufferMinuti: 0, prezzoCentesimi: 2000, capienzaMax: 1, passoMinuti: 30, requisiti: poltrona },
      { nome: "Colore", durataMinuti: 90, bufferMinuti: 10, prezzoCentesimi: 5500, capienzaMax: 1, passoMinuti: 30, requisiti: poltrona },
    ],
    giorni: [2, 3, 4, 5, 6],
    fasce: [["09:00", "13:00"], ["14:30", "19:00"]],
  },
];

/** Crea l'attività; se lo slug esiste già non tocca niente e torna `false`. */
export function creaAttivitaDemo(db: Db, demo: Demo): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [a] = await tx
      .insert(s.attivita)
      // le attività di esempio non scadono
      .values({
        slug: demo.slug,
        nome: demo.nome,
        abbonamentoFinoAl: new Date("2100-01-01T00:00:00Z"),
      })
      .onConflictDoNothing({ target: s.attivita.slug })
      .returning({ id: s.attivita.id });
    if (!a) return false;
    const attivitaId = a.id;

    const tipoId = new Map<string, string>();
    for (const t of demo.tipi) {
      const [tipo] = await tx
        .insert(s.tipiRisorsa)
        .values({ attivitaId, nomeSingolare: t.singolare, nomePlurale: t.plurale })
        .returning({ id: s.tipiRisorsa.id });
      tipoId.set(t.singolare, tipo.id);
      await tx
        .insert(s.risorse)
        .values(t.risorse.map((nome) => ({ attivitaId, tipoId: tipo.id, nome })));
    }

    for (const { requisiti, ...dati } of demo.servizi) {
      const [servizio] = await tx
        .insert(s.servizi)
        .values({ attivitaId, ...dati })
        .returning({ id: s.servizi.id });
      await tx.insert(s.serviziRequisiti).values(
        requisiti.map((r) => ({
          attivitaId,
          servizioId: servizio.id,
          tipoId: tipoId.get(r.tipo)!,
          per: r.per,
        })),
      );
    }

    await tx.insert(s.orari).values(
      demo.giorni.flatMap((giornoSettimana) =>
        demo.fasce.map(([dalle, alle]) => ({ attivitaId, giornoSettimana, dalle, alle })),
      ),
    );
    return true;
  });
}
