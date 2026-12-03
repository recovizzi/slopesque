-- A Texte riche document's edit opened by its author (openspec: add-richtext-app): its save is accepted 15 minutes
-- from then.
ALTER TABLE "messages" ADD COLUMN "edit_opened_at" timestamp with time zone;