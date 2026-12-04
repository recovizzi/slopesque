-- The Paquets de cartes app (openspec: add-decks-app): a player's creations (trump sets, card backs) and their pictures;
-- an animated card's first picture, still.
CREATE TABLE "card_design_cards" (
	"design_id" uuid NOT NULL,
	"card" integer NOT NULL,
	"media_id" uuid NOT NULL,
	CONSTRAINT "card_design_cards_design_id_card_pk" PRIMARY KEY("design_id","card")
);
--> statement-breakpoint
CREATE TABLE "card_designs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"edge" boolean DEFAULT true NOT NULL,
	"mirror" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "still_key" text;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "still_bytes" integer;--> statement-breakpoint
ALTER TABLE "card_design_cards" ADD CONSTRAINT "card_design_cards_design_id_card_designs_id_fk" FOREIGN KEY ("design_id") REFERENCES "public"."card_designs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_design_cards" ADD CONSTRAINT "card_design_cards_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_designs" ADD CONSTRAINT "card_designs_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "card_design_cards_media" ON "card_design_cards" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "card_designs_owner" ON "card_designs" USING btree ("owner_id");