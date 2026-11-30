ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "full_key" text;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "full_bytes" integer;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "animated" boolean DEFAULT false NOT NULL;