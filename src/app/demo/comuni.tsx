"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import type { Stato } from "@/lib/demo";
import { oggiRoma, oraRoma } from "@/lib/tempo";

export type Contesto = {
  stato: Stato;
  cambia: (nuovo: Stato) => void;
  adesso: Date;
  vai: (url: string) => void;
  /** I parametri dell'indirizzo della schermata. */
  query: URLSearchParams;
};

export const DemoContesto = createContext<Contesto | null>(null);
export const useDemo = () => useContext(DemoContesto)!;

const formato = (opzioni: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", ...opzioni });
  return (giorno: string) => f.format(new Date(`${giorno}T12:00:00Z`));
};
export const giornoLungo = formato({ weekday: "long", day: "numeric", month: "long" });
export const giornoMedio = formato({ weekday: "short", day: "numeric", month: "short" });
export const giornoConAnno = formato({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const settimanaBreve = formato({ weekday: "short" });
export const meseBreve = formato({ month: "short" });
export const quando = (d: Date) => `${giornoLungo(oggiRoma(d))} alle ${oraRoma(d)}`;
export const euro = (centesimi: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(centesimi / 100);

export const testo = (dati: FormData, nome: string) => String(dati.get(nome) ?? "");

/** Un modulo che resta nel browser: `salva` torna l'errore da mostrare, se c'è. */
export function Modulo(props: {
  salva: (dati: FormData) => string | null | void;
  classe?: string;
  /** Svuota i campi quando va a buon fine. */
  svuota?: boolean;
  children: ReactNode;
}) {
  const [errore, setErrore] = useState<string | null>(null);
  return (
    <form
      className={props.classe}
      onSubmit={(e) => {
        e.preventDefault();
        const modulo = e.currentTarget;
        const esito = props.salva(new FormData(modulo)) ?? null;
        setErrore(esito);
        if (!esito && props.svuota) modulo.reset();
      }}
    >
      {props.children}
      {errore && (
        <p role="alert" className="w-full text-sm text-errore">
          {errore}
        </p>
      )}
    </form>
  );
}
