"use client";

import { startTransition, useActionState, useState } from "react";
import { MAX_LOGO } from "@/lib/dati";
import { cambiaLogo, salva } from "./azioni";

const campo = "campo";
const pulsante = "bottone";

function Esito({ stato }: { stato: { errore: string | null; salvato?: boolean } }) {
  if (stato.errore)
    return (
      <p role="alert" className="text-errore">
        {stato.errore}
      </p>
    );
  return stato.salvato ? (
    <p role="status" className="text-blu-testo">
      Salvato ✓
    </p>
  ) : null;
}

export function ModuloDati(props: {
  slug: string;
  nome: string;
  indirizzo: string;
  telefono: string;
}) {
  const [stato, invia, inCorso] = useActionState(salva, { errore: null });

  return (
    <form
      action={invia}
      // dopo un errore i campi restano compilati
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        startTransition(() => invia(dati));
      }}
      className="flex flex-col gap-3 text-sm"
    >
      <input type="hidden" name="slug" value={props.slug} />
      <label className="flex flex-col gap-1">
        Nome
        <input name="nome" defaultValue={props.nome} required maxLength={80} className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        Indirizzo (facoltativo)
        <input name="indirizzo" defaultValue={props.indirizzo} maxLength={200} className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        Telefono per i clienti (facoltativo)
        <input name="telefono" type="tel" defaultValue={props.telefono} className={campo} />
      </label>
      <button disabled={inCorso} className={pulsante}>
        Salva
      </button>
      <Esito stato={stato} />
    </form>
  );
}

export function ModuloLogo(props: { slug: string; presente: boolean }) {
  const [stato, invia, inCorso] = useActionState(cambiaLogo, { errore: null });
  const [troppo, setTroppo] = useState(false);

  return (
    <div className="flex flex-col gap-3 text-sm">
      <form action={invia} className="flex flex-col gap-2">
        <input type="hidden" name="slug" value={props.slug} />
        <label className="flex flex-col gap-1">
          Immagine PNG o JPG, massimo 2 MB (meglio quadrata)
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg"
            className="w-full font-normal file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-[1.5px] file:border-solid file:border-blu-testo file:bg-transparent file:px-4 file:font-semibold file:text-blu-testo"
            required
            // un file enorme si ferma qui, senza nemmeno inviarlo
            onChange={(e) => setTroppo((e.target.files?.[0]?.size ?? 0) > MAX_LOGO)}
          />
        </label>
        {troppo && (
          <p role="alert" className="text-errore">
            L&apos;immagine supera i 2 MB.
          </p>
        )}
        <button disabled={inCorso || troppo} className={pulsante}>
          {inCorso ? "Carico…" : "Carica logo"}
        </button>
      </form>
      {props.presente && (
        <form action={invia}>
          <input type="hidden" name="slug" value={props.slug} />
          <input type="hidden" name="togli" value="1" />
          <button disabled={inCorso} className="azione text-errore">
            Togli il logo
          </button>
        </form>
      )}
      <Esito stato={stato} />
    </div>
  );
}
