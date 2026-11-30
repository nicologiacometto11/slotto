ALTER TABLE "servizi" ADD COLUMN "passo_minuti" integer;--> statement-breakpoint
ALTER TABLE "servizi" ADD CONSTRAINT "servizi_passo" CHECK ("servizi"."passo_minuti" in (15, 30, 60));