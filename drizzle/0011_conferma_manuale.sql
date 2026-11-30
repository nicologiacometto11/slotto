ALTER TYPE "public"."stato_prenotazione" ADD VALUE 'in_attesa';--> statement-breakpoint
ALTER TYPE "public"."tipo_notifica" ADD VALUE 'richiesta';--> statement-breakpoint
ALTER TYPE "public"."tipo_notifica" ADD VALUE 'rifiuto';--> statement-breakpoint
ALTER TABLE "attivita" ADD COLUMN "conferma_manuale" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD COLUMN "rifiutata_il" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD COLUMN "scaduta_il" timestamp with time zone;