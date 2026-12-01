CREATE TABLE "dispositivi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"utente_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dispositivi_attivita_id_endpoint_unique" UNIQUE("attivita_id","endpoint")
);
--> statement-breakpoint
ALTER TABLE "dispositivi" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "dispositivi" ADD CONSTRAINT "dispositivi_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispositivi" ADD CONSTRAINT "dispositivi_attivita_id_utente_id_membri_attivita_id_utente_id_fk" FOREIGN KEY ("attivita_id","utente_id") REFERENCES "public"."membri"("attivita_id","utente_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dispositivi_utente_id_index" ON "dispositivi" USING btree ("utente_id");