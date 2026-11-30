import "server-only";
import { after } from "next/server";
import { getDb } from "@/db";
import { inviaNotifiche } from "@/db/notifiche";
import { postino } from "./posta";

/** Spedisce le email in coda dopo aver risposto, senza far aspettare chi usa la pagina. */
export function spedisciDopo() {
  after(async () => {
    const p = postino();
    if (!p) return;
    try {
      await inviaNotifiche(getDb(), new Date(), p);
    } catch (errore) {
      console.error(errore);
    }
  });
}
