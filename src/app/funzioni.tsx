// Le funzioni di Slotto raccontate nella home.
const FUNZIONI = [
  [
    "Notifiche sul telefono",
    "Sai subito di prenotazioni, spostamenti e disdette.",
    <path key="i" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4" />,
  ],
  [
    "Promemoria automatici",
    "Email di conferma e avviso il giorno prima, a chi la lascia.",
    <path key="i" d="M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM4 7l8 6 8-6" />,
  ],
  [
    "Si spostano da soli",
    "Il cliente sposta o disdice dal suo link, con il preavviso che decidi tu.",
    <path key="i" d="M4 8h13l-3-3M20 16H7l3 3" />,
  ],
  [
    "Lezioni di gruppo",
    "Date con posti limitati, anche ripetute ogni settimana.",
    <path
      key="i"
      d="M5.5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14c2 .8 3 3 3 6"
    />,
  ],
  [
    "Clienti e note",
    "Contatti, storico e appunti privati per ogni persona.",
    <path key="i" d="M5 6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM9 8h6M9 12h6M9 16h3" />,
  ],
  [
    "Telefonate comprese",
    "Segni tu chi chiama e blocchi ferie o chiusure.",
    <path key="i" d="M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />,
  ],
  [
    "Nel tuo sito",
    "Pulsante o riquadro da incollare, e QR code da stampare.",
    <path key="i" d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3M20 14v6h-6" />,
  ],
  [
    "Collaboratori",
    "Se non lavori da solo, danno una mano in agenda.",
    <path key="i" d="M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21c0-4 3.6-7 8-7s8 3 8 7" />,
  ],
  [
    "Calendario del cliente",
    "Con un tocco salva l'appuntamento su iPhone, Google o Outlook.",
    <path key="i" d="M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4" />,
  ],
] as const;

export function Funzioni() {
  return (
    // sul telefono l'icona sta di fianco, per non allungare troppo la pagina
    <ul className="grid gap-3 sm:grid-cols-3">
      {FUNZIONI.map(([titolo, spiegazione, disegno]) => (
        <li key={titolo} className="carta flex gap-3.5 sm:flex-col">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blu-lieve text-blu-testo">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {disegno}
            </svg>
          </span>
          <div>
            <h3 className="font-bold">{titolo}</h3>
            <p className="text-sm text-tenue">{spiegazione}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
