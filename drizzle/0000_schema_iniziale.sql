CREATE TYPE "public"."per_requisito" AS ENUM('sessione', 'partecipante');--> statement-breakpoint
CREATE TYPE "public"."ruolo_membro" AS ENUM('titolare', 'staff');--> statement-breakpoint
CREATE TYPE "public"."stato_prenotazione" AS ENUM('confermata', 'annullata', 'no_show');--> statement-breakpoint
CREATE TYPE "public"."tipo_notifica" AS ENUM('conferma', 'promemoria', 'disdetta');--> statement-breakpoint
CREATE TABLE "appuntamenti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"servizio_id" uuid NOT NULL,
	"inizio" timestamp with time zone NOT NULL,
	"fine" timestamp with time zone NOT NULL,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appuntamenti_attivita_id_id_unique" UNIQUE("attivita_id","id"),
	CONSTRAINT "appuntamenti_intervallo" CHECK ("appuntamenti"."fine" > "appuntamenti"."inizio")
);
--> statement-breakpoint
ALTER TABLE "appuntamenti" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attivita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"logo_url" text,
	"indirizzo" text,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attivita_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "attivita" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "chiusure" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"risorsa_id" uuid,
	"inizio" timestamp with time zone NOT NULL,
	"fine" timestamp with time zone NOT NULL,
	"motivo" text,
	CONSTRAINT "chiusure_intervallo" CHECK ("chiusure"."fine" > "chiusure"."inizio")
);
--> statement-breakpoint
ALTER TABLE "chiusure" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clienti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"telefono" text,
	"email" text,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clienti_attivita_id_id_unique" UNIQUE("attivita_id","id")
);
--> statement-breakpoint
ALTER TABLE "clienti" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "membri" (
	"attivita_id" uuid NOT NULL,
	"utente_id" uuid NOT NULL,
	"ruolo" "ruolo_membro" NOT NULL,
	CONSTRAINT "membri_attivita_id_utente_id_pk" PRIMARY KEY("attivita_id","utente_id")
);
--> statement-breakpoint
ALTER TABLE "membri" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notifiche" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"prenotazione_id" uuid NOT NULL,
	"tipo" "tipo_notifica" NOT NULL,
	"programmata_per" timestamp with time zone NOT NULL,
	"inviata_il" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "notifiche" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "occupazioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"appuntamento_id" uuid NOT NULL,
	"prenotazione_id" uuid,
	"risorsa_id" uuid NOT NULL,
	"durante" "tstzrange" NOT NULL,
	"attiva" boolean DEFAULT true NOT NULL,
	CONSTRAINT "occupazioni_non_vuota" CHECK (not isempty("occupazioni"."durante"))
);
--> statement-breakpoint
ALTER TABLE "occupazioni" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "orari" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"risorsa_id" uuid,
	"giorno_settimana" smallint NOT NULL,
	"dalle" time NOT NULL,
	"alle" time NOT NULL,
	CONSTRAINT "orari_giorno" CHECK ("orari"."giorno_settimana" between 1 and 7),
	CONSTRAINT "orari_intervallo" CHECK ("orari"."alle" > "orari"."dalle")
);
--> statement-breakpoint
ALTER TABLE "orari" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "prenotazioni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"appuntamento_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"n_partecipanti" integer DEFAULT 1 NOT NULL,
	"stato" "stato_prenotazione" DEFAULT 'confermata' NOT NULL,
	"note" text,
	"token_disdetta" uuid DEFAULT gen_random_uuid() NOT NULL,
	"creata_il" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prenotazioni_token_disdetta_unique" UNIQUE("token_disdetta"),
	CONSTRAINT "prenotazioni_attivita_id_id_unique" UNIQUE("attivita_id","id"),
	CONSTRAINT "prenotazioni_partecipanti" CHECK ("prenotazioni"."n_partecipanti" >= 1)
);
--> statement-breakpoint
ALTER TABLE "prenotazioni" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profili" (
	"utente_id" uuid PRIMARY KEY NOT NULL,
	"super_admin" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profili" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "risorse" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"tipo_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"attiva" boolean DEFAULT true NOT NULL,
	CONSTRAINT "risorse_attivita_id_id_unique" UNIQUE("attivita_id","id")
);
--> statement-breakpoint
ALTER TABLE "risorse" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "servizi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"durata_minuti" integer NOT NULL,
	"buffer_minuti" integer DEFAULT 0 NOT NULL,
	"prezzo_centesimi" integer,
	"capienza_max" integer DEFAULT 1 NOT NULL,
	"anticipo_minimo_minuti" integer DEFAULT 0 NOT NULL,
	"attivo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "servizi_attivita_id_id_unique" UNIQUE("attivita_id","id"),
	CONSTRAINT "servizi_durata" CHECK ("servizi"."durata_minuti" > 0),
	CONSTRAINT "servizi_buffer" CHECK ("servizi"."buffer_minuti" >= 0),
	CONSTRAINT "servizi_prezzo" CHECK ("servizi"."prezzo_centesimi" >= 0),
	CONSTRAINT "servizi_capienza" CHECK ("servizi"."capienza_max" >= 1),
	CONSTRAINT "servizi_anticipo" CHECK ("servizi"."anticipo_minimo_minuti" >= 0)
);
--> statement-breakpoint
ALTER TABLE "servizi" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "servizi_requisiti" (
	"attivita_id" uuid NOT NULL,
	"servizio_id" uuid NOT NULL,
	"tipo_id" uuid NOT NULL,
	"quantita" integer DEFAULT 1 NOT NULL,
	"per" "per_requisito" DEFAULT 'sessione' NOT NULL,
	CONSTRAINT "servizi_requisiti_servizio_id_tipo_id_pk" PRIMARY KEY("servizio_id","tipo_id"),
	CONSTRAINT "servizi_requisiti_quantita" CHECK ("servizi_requisiti"."quantita" >= 1)
);
--> statement-breakpoint
ALTER TABLE "servizi_requisiti" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "servizi_risorse_ammesse" (
	"attivita_id" uuid NOT NULL,
	"servizio_id" uuid NOT NULL,
	"risorsa_id" uuid NOT NULL,
	CONSTRAINT "servizi_risorse_ammesse_servizio_id_risorsa_id_pk" PRIMARY KEY("servizio_id","risorsa_id")
);
--> statement-breakpoint
ALTER TABLE "servizi_risorse_ammesse" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tipi_risorsa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attivita_id" uuid NOT NULL,
	"nome_singolare" text NOT NULL,
	"nome_plurale" text NOT NULL,
	CONSTRAINT "tipi_risorsa_attivita_id_id_unique" UNIQUE("attivita_id","id")
);
--> statement-breakpoint
ALTER TABLE "tipi_risorsa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appuntamenti" ADD CONSTRAINT "appuntamenti_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appuntamenti" ADD CONSTRAINT "appuntamenti_attivita_id_servizio_id_servizi_attivita_id_id_fk" FOREIGN KEY ("attivita_id","servizio_id") REFERENCES "public"."servizi"("attivita_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chiusure" ADD CONSTRAINT "chiusure_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chiusure" ADD CONSTRAINT "chiusure_attivita_id_risorsa_id_risorse_attivita_id_id_fk" FOREIGN KEY ("attivita_id","risorsa_id") REFERENCES "public"."risorse"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clienti" ADD CONSTRAINT "clienti_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membri" ADD CONSTRAINT "membri_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifiche" ADD CONSTRAINT "notifiche_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifiche" ADD CONSTRAINT "notifiche_attivita_id_prenotazione_id_prenotazioni_attivita_id_id_fk" FOREIGN KEY ("attivita_id","prenotazione_id") REFERENCES "public"."prenotazioni"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occupazioni" ADD CONSTRAINT "occupazioni_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occupazioni" ADD CONSTRAINT "occupazioni_attivita_id_appuntamento_id_appuntamenti_attivita_id_id_fk" FOREIGN KEY ("attivita_id","appuntamento_id") REFERENCES "public"."appuntamenti"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occupazioni" ADD CONSTRAINT "occupazioni_attivita_id_prenotazione_id_prenotazioni_attivita_id_id_fk" FOREIGN KEY ("attivita_id","prenotazione_id") REFERENCES "public"."prenotazioni"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occupazioni" ADD CONSTRAINT "occupazioni_attivita_id_risorsa_id_risorse_attivita_id_id_fk" FOREIGN KEY ("attivita_id","risorsa_id") REFERENCES "public"."risorse"("attivita_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orari" ADD CONSTRAINT "orari_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orari" ADD CONSTRAINT "orari_attivita_id_risorsa_id_risorse_attivita_id_id_fk" FOREIGN KEY ("attivita_id","risorsa_id") REFERENCES "public"."risorse"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD CONSTRAINT "prenotazioni_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD CONSTRAINT "prenotazioni_attivita_id_appuntamento_id_appuntamenti_attivita_id_id_fk" FOREIGN KEY ("attivita_id","appuntamento_id") REFERENCES "public"."appuntamenti"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prenotazioni" ADD CONSTRAINT "prenotazioni_attivita_id_cliente_id_clienti_attivita_id_id_fk" FOREIGN KEY ("attivita_id","cliente_id") REFERENCES "public"."clienti"("attivita_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risorse" ADD CONSTRAINT "risorse_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risorse" ADD CONSTRAINT "risorse_attivita_id_tipo_id_tipi_risorsa_attivita_id_id_fk" FOREIGN KEY ("attivita_id","tipo_id") REFERENCES "public"."tipi_risorsa"("attivita_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi" ADD CONSTRAINT "servizi_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_requisiti" ADD CONSTRAINT "servizi_requisiti_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_requisiti" ADD CONSTRAINT "servizi_requisiti_attivita_id_servizio_id_servizi_attivita_id_id_fk" FOREIGN KEY ("attivita_id","servizio_id") REFERENCES "public"."servizi"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_requisiti" ADD CONSTRAINT "servizi_requisiti_attivita_id_tipo_id_tipi_risorsa_attivita_id_id_fk" FOREIGN KEY ("attivita_id","tipo_id") REFERENCES "public"."tipi_risorsa"("attivita_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_risorse_ammesse" ADD CONSTRAINT "servizi_risorse_ammesse_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_risorse_ammesse" ADD CONSTRAINT "servizi_risorse_ammesse_attivita_id_servizio_id_servizi_attivita_id_id_fk" FOREIGN KEY ("attivita_id","servizio_id") REFERENCES "public"."servizi"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servizi_risorse_ammesse" ADD CONSTRAINT "servizi_risorse_ammesse_attivita_id_risorsa_id_risorse_attivita_id_id_fk" FOREIGN KEY ("attivita_id","risorsa_id") REFERENCES "public"."risorse"("attivita_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tipi_risorsa" ADD CONSTRAINT "tipi_risorsa_attivita_id_attivita_id_fk" FOREIGN KEY ("attivita_id") REFERENCES "public"."attivita"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appuntamenti_attivita_id_inizio_index" ON "appuntamenti" USING btree ("attivita_id","inizio");--> statement-breakpoint
CREATE INDEX "chiusure_attivita_id_inizio_index" ON "chiusure" USING btree ("attivita_id","inizio");--> statement-breakpoint
CREATE INDEX "membri_utente_id_index" ON "membri" USING btree ("utente_id");--> statement-breakpoint
CREATE INDEX "notifiche_programmata_per_index" ON "notifiche" USING btree ("programmata_per") WHERE "notifiche"."inviata_il" is null;--> statement-breakpoint
CREATE INDEX "occupazioni_attivita_id_appuntamento_id_index" ON "occupazioni" USING btree ("attivita_id","appuntamento_id");--> statement-breakpoint
CREATE INDEX "orari_attivita_id_risorsa_id_index" ON "orari" USING btree ("attivita_id","risorsa_id");--> statement-breakpoint
CREATE INDEX "prenotazioni_attivita_id_appuntamento_id_index" ON "prenotazioni" USING btree ("attivita_id","appuntamento_id");