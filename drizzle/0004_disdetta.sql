ALTER TABLE "attivita" ADD COLUMN "preavviso_ore" integer DEFAULT 24 NOT NULL;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD COLUMN "disdetta_cliente_il" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD COLUMN "spostata_cliente_il" timestamp with time zone;