import Image from "next/image";

/** Logo, nome e contatti di un'attività, nelle pagine per i clienti. */
export function Testata({
  attivita,
}: {
  attivita: {
    nome: string;
    logoUrl: string | null;
    indirizzo: string | null;
    telefono: string | null;
  };
}) {
  return (
    <header className="flex items-center gap-4">
      {attivita.logoUrl && (
        <Image
          src={attivita.logoUrl}
          alt=""
          width={64}
          height={64}
          unoptimized
          className="h-16 w-16 rounded-xl object-contain"
        />
      )}
      <div>
        <h1 className="text-2xl font-bold">{attivita.nome}</h1>
        {attivita.indirizzo && <p className="text-sm text-zinc-500">{attivita.indirizzo}</p>}
        {attivita.telefono && (
          <a
            className="text-sm text-teal-600 underline"
            href={`tel:${attivita.telefono.replace(/[^\d+]/g, "")}`}
          >
            {attivita.telefono}
          </a>
        )}
      </div>
    </header>
  );
}
