CREATE TABLE "limiti" (
	"chiave" text NOT NULL,
	"finestra" timestamp with time zone NOT NULL,
	"conteggio" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "limiti_chiave_finestra_pk" PRIMARY KEY("chiave","finestra")
);
--> statement-breakpoint
ALTER TABLE "limiti" ENABLE ROW LEVEL SECURITY;