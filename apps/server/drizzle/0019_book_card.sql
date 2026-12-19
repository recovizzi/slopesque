-- A published book's author and interior pages, as its manifest says them (the chat's card, the console's counts). A
-- book published before has neither until its next publication: an empty author and no interior page, then the
-- defaults go.
ALTER TABLE "books" ADD COLUMN "author" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "interior_pages" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ALTER COLUMN "author" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "books" ALTER COLUMN "interior_pages" DROP DEFAULT;
