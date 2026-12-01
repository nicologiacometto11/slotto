// Pezzi dello spostamento dall'agenda. Valgono anche nella demo.

export function RiepilogoDaSpostare(props: {
  cliente: string;
  partecipanti: number;
  servizio: string;
  quando: string;
}) {
  return (
    <div className="carta border-l-6 !border-l-arancio">
      <p className="text-lg font-bold break-words">
        {props.cliente}
        {props.partecipanti > 1 && ` (${props.partecipanti} persone)`}
      </p>
      <p className="text-tenue">{props.servizio}</p>
      <p className="first-letter:uppercase">Ora: {props.quando}</p>
    </div>
  );
}

export function SceltePersone(props: {
  scelte: { etichetta: string; opzioni: { id: string; nome: string }[] }[];
}) {
  return props.scelte.map((s, i) => (
    <label key={i} className="flex flex-col gap-1.5 text-sm font-semibold">
      {s.etichetta}
      <select name="scelta" className="campo">
        <option value="">Come prima, se libero</option>
        {s.opzioni.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  ));
}

/** In agenda, dopo uno spostamento: cosa sa il cliente. */
export function EsitoSpostamento(props: {
  cliente: string;
  quando: string;
  email: string | null;
  telefono: string | null;
}) {
  return (
    <div role="status" className="carta flex flex-col gap-2 !border-blu">
      <p className="font-bold">
        {props.cliente}: spostata a {props.quando} ✓
      </p>
      {props.email ? (
        <p className="text-sm text-tenue">Parte un&apos;email con il nuovo orario.</p>
      ) : (
        <>
          <p className="text-sm font-semibold text-avviso">
            Non c&apos;è un&apos;email: avvisa tu il cliente.
          </p>
          {props.telefono && (
            <a href={`tel:${props.telefono}`} className="bottone">
              Chiama {props.cliente}
            </a>
          )}
        </>
      )}
    </div>
  );
}
