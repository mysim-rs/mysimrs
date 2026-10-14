ALTER TABLE "encounters" ADD COLUMN "rescheduled_from_id" uuid;
--> statement-breakpoint
ALTER TABLE "encounters" ADD COLUMN "cancellation_reason" text;