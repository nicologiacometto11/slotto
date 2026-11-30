CREATE TABLE "inviti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"email" text NOT NULL,
	"impronta_token" text NOT NULL,
	"scade_il" timestamp with time zone NOT NULL,
	"accettato_il" timestamp with time zone,
	CONSTRAINT "inviti_impronta_token_unique" UNIQUE("impronta_token"),
	CONSTRAINT "inviti_attivita_id_email_unique" UNIQUE("attivita_id","email")
);
--> statement-breakpoint
ALTER TABLE "inviti" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "inviti" ADD CONSTRAINT "inviti_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;