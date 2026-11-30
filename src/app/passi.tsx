/** Le tre tappe della prenotazione: servizio, quando, dati. */
export function Passi({ passo }: { passo: 1 | 2 | 3 }) {
  return (
    <div role="img" aria-label={`Passo ${passo} di 3`} className="flex gap-1.5">
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={`h-1.5 flex-1 rounded-full ${n <= passo ? "bg-arancio" : "bg-linea"}`}
        />
      ))}
    </div>
  );
}
