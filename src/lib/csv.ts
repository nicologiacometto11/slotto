// File CSV che Excel in italiano apre direttamente (punto e virgola, UTF-8 con BOM).

/** Un testo che inizia così verrebbe eseguito da Excel come formula. */
const FORMULA = /^[=+\-@\t\r]/;
/** Solo cifre: Excel toglierebbe lo zero o il + iniziale dai numeri di telefono. */
const TELEFONO = /^\+?\d{6,}$/;

function cella(valore: unknown) {
  let testo = valore === null || valore === undefined ? "" : String(valore);
  // la tabulazione iniziale dice a Excel di tenerlo come testo
  if (TELEFONO.test(testo)) testo = `\t${testo}`;
  else if (FORMULA.test(testo)) testo = `'${testo}`;
  return /[";\n\r\t]/.test(testo) ? `"${testo.replaceAll('"', '""')}"` : testo;
}

export const csv = (colonne: string[], righe: unknown[][]) =>
  "﻿" + [colonne, ...righe].map((r) => r.map(cella).join(";")).join("\r\n") + "\r\n";
