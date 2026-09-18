CREATE TYPE "public"."patient_gender" AS ENUM('male', 'female', 'other', 'unknown');--> statement-breakpoint
CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resource_type" text DEFAULT 'Patient' NOT NULL,
	"satusehat_organization" text NOT NULL,
	"satusehat_id" text,
	"meta" jsonb,
	"identifier" jsonb NOT NULL,
	"nik" text,
	"nik_ibu" text,
	"active" boolean DEFAULT true NOT NULL,
	"name" jsonb NOT NULL,
	"name_text" text NOT NULL,
	"telecom" jsonb,
	"gender" "patient_gender",
	"birth_date" date,
	"deceased_boolean" boolean DEFAULT false NOT NULL,
	"address" jsonb,
	"marital_status" jsonb,
	"multiple_birth_integer" integer,
	"contact" jsonb,
	"communication" jsonb,
	"link" jsonb,
	"extension" jsonb,
	"satusehat_last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patients_satusehat_id_unique" UNIQUE("satusehat_id"),
	CONSTRAINT "patients_nik_unique" UNIQUE("nik")
);
--> statement-breakpoint
CREATE TABLE "todos" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "patients_satusehat_organization_idx" ON "patients" USING btree ("satusehat_organization");--> statement-breakpoint
CREATE INDEX "patients_nik_ibu_idx" ON "patients" USING btree ("nik_ibu");--> statement-breakpoint
CREATE INDEX "patients_name_birth_date_idx" ON "patients" USING btree ("name_text","birth_date");