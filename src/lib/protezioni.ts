import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { getDb } from "@/db";
import { consuma, restituisci } from "@/db/limiti";

const ORA = 3_600_000;

const REGOLE = {
  "prenotazione-connessione": { massimo: 5, durata: ORA },
  "registrazione-connessione": { massimo: 3, durata: ORA },
  "password-connessione": { massimo: 3, durata: ORA },
  "password-email": { massimo: 3, durata: ORA },
  "inviti-attivita": { massimo: 10, durata: 24 * ORA },
} as const;

export const TROPPE = "Troppe richieste: riprova più tardi.";

/** Indirizzo di chi chiama; online lo imposta la piattaforma, non il visitatore. */
export async function connessioneAttuale() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "locale";
}

function chiave(regola: string, chi: string) {
  const segreto = process.env.CRON_SECRET || process.env.DATABASE_URL || "slotto";
  return `${regola}:${createHmac("sha256", segreto).update(chi).digest("base64url")}`;
}

/** `true` se l'azione è ancora permessa (e la conta). */
export function permesso(regola: keyof typeof REGOLE, chi: string) {
  const { massimo, durata } = REGOLE[regola];
  return consuma(getDb(), chiave(regola, chi), massimo, durata, new Date());
}

export function nonContare(regola: keyof typeof REGOLE, chi: string) {
  return restituisci(getDb(), chiave(regola, chi), REGOLE[regola].durata, new Date());
}

/** Il campo nascosto lo compilano solo i programmi automatici. */
export const sembraUnRobot = (form: FormData) => Boolean(form.get("campo_vuoto"));
