-- Una risorsa non può avere due occupazioni attive che si sovrappongono.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "occupazioni"
  ADD CONSTRAINT "occupazioni_no_sovrapposizioni"
  EXCLUDE USING gist ("risorsa_id" WITH =, "durante" WITH &&)
  WHERE ("attiva");
