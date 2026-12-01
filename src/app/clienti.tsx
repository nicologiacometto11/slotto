// Elenco e scheda dei clienti, solo presentazione: valgono anche nella demo.
import Link from "next/link";
import type { ReactNode } from "react";
import { MAX_NOTA } from "@/lib/clienti";

type Riga = { id: string; nome: string; telefono: string | null; nota: string | null; assenze: number };

export function ElencoClienti(props: { persone: Riga[]; base: string; cercato: boolean }) {
  if (!props.persone.length)
    return (
      <p>
        {props.cercato
          ? "Nessun cliente trovato: prova con meno lettere o con il telefono."
          : "Qui compaiono i clienti dopo la prima prenotazione."}
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {props.persone.map((p) => (
        <li key={p.id}>
          <Link href={`${props.base}/${p.id}`} className="scelta flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-lg font-semibold break-words">{p.nome}</span>
              <span className="text-sm text-tenue">
                {p.telefono}
                {p.nota && " · con nota"}
                {p.assenze > 0 && ` · ${p.assenze === 1 ? "1 assenza" : `${p.assenze} assenze`}`}
              </span>
            </span>
            <span aria-hidden className="text-2xl text-arancio">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type Appuntamento = {
  id: string;
  quando: string;
  servizio: string;
  partecipanti: number;
  note: string | null;
  /** Vuoto = in programma o già fatto. */
  etichetta: string | null;
  /** La pagina dell'agenda di quel giorno. */
  giorno: string;
  futuro: boolean;
};

/** Come si chiama, in uno storico, lo stato di una prenotazione. */
export function etichettaStato(p: {
  stato: "confermata" | "annullata" | "no_show" | "in_attesa";
  disdettaClienteIl?: Date | null;
  rifiutataIl?: Date | null;
  scadutaIl?: Date | null;
}) {
  if (p.stato === "no_show") return "Non si è presentato";
  if (p.stato === "in_attesa") return "Da confermare";
  if (p.stato !== "annullata") return null;
  if (p.disdettaClienteIl) return "Disdetta dal cliente";
  if (p.rifiutataIl) return "Richiesta rifiutata";
  return p.scadutaIl ? "Richiesta scaduta" : "Annullata";
}

export function SchedaCliente(props: {
  telefono: string | null;
  email: string[];
  storico: (Appuntamento & { disdetta: boolean; assente: boolean })[];
  /** Il modulo della nota. */
  children: ReactNode;
}) {
  const quante = (n: number, uno: string, tante: string) => `${n} ${n === 1 ? uno : tante}`;
  const gruppi = [
    ["In programma", props.storico.filter((a) => a.futuro).reverse()],
    ["Passate e annullate", props.storico.filter((a) => !a.futuro)],
  ] as const;
  return (
    <>
      <section className="carta flex flex-col gap-2">
        <p className="text-lg font-semibold">{props.telefono}</p>
        {props.email.map((e) => (
          <a key={e} href={`mailto:${e}`} className="collegamento break-all">
            {e}
          </a>
        ))}
        {props.telefono && (
          <a href={`tel:${props.telefono}`} className="bottone">
            Chiama
          </a>
        )}
        <p className="text-sm text-tenue">
          {quante(props.storico.length, "prenotazione", "prenotazioni")} ·{" "}
          {quante(props.storico.filter((a) => a.assente).length, "assenza", "assenze")} ·{" "}
          {quante(props.storico.filter((a) => a.disdetta).length, "disdetta", "disdette")}
        </p>
      </section>

      <section className="carta flex flex-col gap-2">{props.children}</section>

      {gruppi.map(
        ([titolo, elenco]) =>
          elenco.length > 0 && (
            <section key={titolo} className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">{titolo}</h2>
              <ul className="flex flex-col gap-2">
                {elenco.map((a) => (
                  <li key={a.id}>
                    <Link href={a.giorno} className="scelta">
                      <span className="block font-semibold first-letter:uppercase">{a.quando}</span>
                      <span className="block text-sm text-tenue">
                        {a.servizio}
                        {a.partecipanti > 1 && ` · ${a.partecipanti} persone`}
                      </span>
                      {a.note && <span className="block text-sm">“{a.note}”</span>}
                      {a.etichetta && (
                        <span className="block text-sm font-semibold text-avviso">{a.etichetta}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}

/** Il campo della nota privata; il bottone e l'esito li mette il modulo intorno. */
export function CampoNota({ nota }: { nota: string | null }) {
  return (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="text-lg font-bold">Nota privata</span>
        <span className="text-sm text-tenue">
          La vedete solo tu e i collaboratori. Non scrivere dati sulla salute.
        </span>
        <textarea
          key={nota ?? ""}
          name="nota"
          rows={4}
          maxLength={MAX_NOTA}
          defaultValue={nota ?? ""}
          placeholder="Per esempio: preferisce il pomeriggio"
          className="campo"
        />
      </label>
    </>
  );
}

/** Ricerca per nome o telefono. */
export function CampoCerca({ valore }: { valore: string }) {
  return (
    <>
      <input
        type="search"
        name="cerca"
        defaultValue={valore}
        aria-label="Cerca per nome o telefono"
        placeholder="Nome o telefono"
        className="campo min-w-0 flex-1"
      />
      <button className="min-h-12 cursor-pointer rounded-xl bg-blu px-4 text-sm font-bold text-white">
        Cerca
      </button>
    </>
  );
}

/** La nota privata sulla prenotazione, distinta da quella scritta dal cliente. */
export function NotaInAgenda({ testo }: { testo: string }) {
  return (
    <p className="mt-1 rounded-lg border border-blu-testo px-3 py-1.5 text-sm break-words whitespace-pre-line">
      <span className="font-semibold">Nota privata:</span> {testo}
    </p>
  );
}
