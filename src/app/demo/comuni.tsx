// Pezzi condivisi dalle due viste della demo.
import type { ReactNode } from "react";
import { ESEMPI, GIORNI_DEMO, type StatoDemo } from "@/lib/demo";

export type Cambia = (nuovo: StatoDemo) => void;

export const dati = (stato: StatoDemo) => ESEMPI[stato.esempio];
export const servizioDi = (stato: StatoDemo, id: string) =>
  dati(stato).servizi.find((s) => s.id === id)!;
export const nomeGiorno = (data: string) => GIORNI_DEMO.find((g) => g.data === data)!.nome;

/** La cornice che imita lo schermo di un telefono. */
export function Schermo(props: {
  titolo: string;
  sotto: string;
  children: ReactNode;
  barra?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[2rem] border-4 border-linea bg-sfondo shadow-xl">
      <div className="flex items-center gap-3 bg-banner px-5 py-4 text-su-banner">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-xl font-extrabold text-[#1e40af]"
        >
          {props.titolo.slice(0, 1)}
        </span>
        <div className="min-w-0">
          <p className="text-lg leading-tight font-bold">{props.titolo}</p>
          <p className="text-sm text-banner-tenue">{props.sotto}</p>
        </div>
      </div>
      <div className="flex min-h-96 flex-col gap-3 p-4">{props.children}</div>
      {props.barra}
    </div>
  );
}

export function Giorni(props: { scelto: string; scegli: (data: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {GIORNI_DEMO.map((g) => (
        <button
          key={g.data}
          type="button"
          aria-pressed={g.data === props.scelto}
          onClick={() => props.scegli(g.data)}
          className={`scelta cursor-pointer !px-1 text-center text-sm font-semibold ${
            g.data === props.scelto ? "scelta-attiva" : ""
          }`}
        >
          {g.nome}
        </button>
      ))}
    </div>
  );
}

export function Orari(props: { orari: string[]; scegli: (ora: string) => void }) {
  if (!props.orari.length) return <p>Nessun orario libero in questo giorno.</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {props.orari.map((ora) => (
        <button
          key={ora}
          type="button"
          onClick={() => props.scegli(ora)}
          className="scelta cursor-pointer text-center text-lg font-semibold tabular-nums"
        >
          {ora}
        </button>
      ))}
    </div>
  );
}
