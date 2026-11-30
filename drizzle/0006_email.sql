CREATE TYPE "public"."destinatario_notifica" AS ENUM('cliente', 'attivita');--> statement-breakpoint
ALTER TYPE "public"."tipo_notifica" ADD VALUE 'spostamento';--> statement-breakpoint
ALTER TABLE "notifiche" ADD COLUMN "destinatario" "destinatario_notifica" DEFAULT 'cliente' NOT NULL;--> statement-breakpoint
ALTER TABLE "notifiche" ADD COLUMN "tentativi" integer DEFAULT 0 NOT NULL;