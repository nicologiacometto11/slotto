"use client";

// La demo a schermo intero: le schermate vere di Slotto con dati che restano sul
// dispositivo. I link interni non cambiano pagina: li intercetta questo componente.
import Link from "next/link";
import { type MouseEvent, useEffect, useState, useSyncExternalStore } from "react";
import { statoIniziale } from "@/lib/demo";
import { Agenda, Gruppi, NuovaPrenotazione, Sposta } from "./agenda";
import { Altro, Collaboratori, DatiAttivita, PersoneECose, Servizi, Sito } from "./altro";
import { Cliente, Prenotazione, PrivacyDemo } from "./cliente";
import { Clienti, Scheda } from "./clienti";
import { type Contesto, DemoContesto } from "./comuni";
import { Orari } from "./orari";
import { BarraSezioni } from "../agenda/[slug]/barra";

const INIZIO = "/demo";
const interno = (href: string) =>
  /^\/(demo(?=$|[/?])|agenda\/demo|prenotazione\/)/.test(href);

const mai = () => () => {};

export function Demo() {
  // le date dipendono da quando la si apre: si disegna solo nel browser
  const pronto = useSyncExternalStore(mai, () => true, () => false);
  return pronto ? <Interno /> : <p className="p-6 text-center text-tenue">Carico…</p>;
}

function Interno() {
  const [stato, cambia] = useState(() => statoIniziale(new Date()));
  const [adesso, setAdesso] = useState(() => new Date());
  const [url, setUrl] = useState(INIZIO);
  // quante prenotazioni c'erano all'inizio: le successive le ha fatte chi prova
  const [iniziali, setIniziali] = useState(() => stato.prenotazioni.length);
  // il giro serve a svuotare i moduli quando si ricomincia
  const [giro, setGiro] = useState(0);

  const mostra = (nuovo: string) => {
    setAdesso(new Date());
    setUrl(nuovo);
    window.scrollTo(0, 0);
  };
  const vai = (nuovo: string) => {
    // così il tasto "indietro" del telefono torna alla schermata prima
    window.history.pushState({ demo: nuovo }, "");
    mostra(nuovo);
  };

  useEffect(() => {
    const indietro = (e: PopStateEvent) => mostra(e.state?.demo ?? INIZIO);
    window.addEventListener("popstate", indietro);
    return () => window.removeEventListener("popstate", indietro);
  }, []);

  const clic = (e: MouseEvent) => {
    const href = (e.target as Element).closest("a")?.getAttribute("href");
    if (!href || !interno(href)) return;
    e.preventDefault();
    vai(href);
  };
  const ricomincia = () => {
    if (!window.confirm("Ricominciare la demo da capo?")) return;
    const daCapo = statoIniziale(new Date());
    cambia(daCapo);
    setIniziali(daCapo.prenotazioni.length);
    setGiro((n) => n + 1);
    vai(INIZIO);
  };

  const { pathname, searchParams: query } = new URL(url, "http://demo");
  const [, prima, seconda, terza = "", quarta = ""] = pathname.split("/");
  const gestione = prima === "agenda";
  const ctx: Contesto = { stato, cambia, adesso, vai, query };

  const schermata = () => {
    if (prima === "prenotazione") return <Prenotazione id={seconda} />;
    if (!gestione) return seconda === "privacy" ? <PrivacyDemo /> : <Cliente />;
    const pagine: Record<string, React.ReactNode> = {
      "": <Agenda />,
      prenota: <NuovaPrenotazione />,
      sposta: <Sposta id={quarta} />,
      clienti: quarta ? <Scheda key={quarta} id={quarta} /> : <Clienti />,
      gruppi: <Gruppi />,
      orari: <Orari />,
      altro: <Altro ricomincia={ricomincia} />,
      sito: <Sito />,
      dati: <DatiAttivita />,
      impostazioni: <PersoneECose />,
      servizi: <Servizi />,
      accessi: <Collaboratori />,
    };
    return pagine[terza] ?? <Agenda />;
  };

  // passando all'agenda si apre il giorno dell'ultima prenotazione fatta da cliente
  const versoAgenda = () => {
    const nuova = stato.prenotazioni.slice(iniziali).at(-1);
    vai(nuova ? `/agenda/demo?evidenzia=${nuova.id}` : "/agenda/demo");
  };

  return (
    <DemoContesto value={ctx}>
      <div className="sticky top-0 z-20 border-b border-linea bg-carta">
        <div className="mx-auto flex w-full max-w-lg items-center gap-2 px-3 py-2">
          <span className="rounded-md bg-arancio px-1.5 py-1 text-xs font-extrabold text-[#0f172a]">
            DEMO
          </span>
          <div role="group" aria-label="Chi sei" className="flex flex-1 rounded-xl bg-lieve p-1">
            {(
              [
                [false, "Cliente", () => vai(INIZIO)],
                [true, "Attività", versoAgenda],
              ] as const
            ).map(([lato, nome, apri]) => (
              <button
                key={nome}
                type="button"
                aria-pressed={lato === gestione}
                onClick={apri}
                className={`min-h-10 flex-1 cursor-pointer rounded-lg text-sm font-bold ${
                  lato === gestione ? "bg-blu text-white" : "text-tenue"
                }`}
              >
                {nome}
              </button>
            ))}
          </div>
          <Link
            href="/"
            aria-label="Esci dalla demo"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl font-bold text-tenue hover:bg-lieve"
          >
            ✕
          </Link>
        </div>
      </div>

      <div
        key={`${giro}-${url}`}
        onClickCapture={clic}
        className={`flex flex-1 flex-col ${gestione ? "pb-24" : ""}`}
      >
        {schermata()}
      </div>
      {gestione && (
        <div onClickCapture={clic}>
          <BarraSezioni slug="demo" qui={terza} />
        </div>
      )}
    </DemoContesto>
  );
}
