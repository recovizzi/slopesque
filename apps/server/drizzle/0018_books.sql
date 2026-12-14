CREATE TABLE "book_files" (
	"book_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"sha256" text NOT NULL,
	"bytes" integer NOT NULL,
	CONSTRAINT "book_files_book_id_kind_sha256_pk" PRIMARY KEY("book_id","kind","sha256")
);
--> statement-breakpoint
CREATE TABLE "books" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text NOT NULL,
	"lang" text NOT NULL,
	"build_hash" text NOT NULL,
	"bytes" bigint NOT NULL,
	"files" integer NOT NULL,
	"pages" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book_files" ADD CONSTRAINT "book_files_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "books_name_key" ON "books" USING btree ("name");--> statement-breakpoint
CREATE INDEX "books_expires" ON "books" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "books_owner" ON "books" USING btree ("owner_id");