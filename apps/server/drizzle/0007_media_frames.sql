ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "frames" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
-- an animation stored before: its count unknown, the least an animation has (the download counts the real file)
UPDATE "media" SET "frames" = 2 WHERE "animated" AND "frames" = 1;
