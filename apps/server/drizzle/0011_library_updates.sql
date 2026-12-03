-- The room's library (openspec: add-stickers-app): a sticker's date of addition, who changed a sticker or an emoji last
-- and when, an emoji's id kept through a rename, and the messages the server rewrote (a device that kept them gets them
-- again). A sticker kept before has its last use for date of addition.
ALTER TABLE "custom_emoji" ADD COLUMN "id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "custom_emoji" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "custom_emoji" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "rewritten_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stickers" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "stickers" SET "created_at" = "used_at" WHERE "created_at" > "used_at";--> statement-breakpoint
ALTER TABLE "stickers" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "stickers" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "custom_emoji" ADD CONSTRAINT "custom_emoji_updated_by_accounts_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stickers" ADD CONSTRAINT "stickers_updated_by_accounts_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_emoji" ADD CONSTRAINT "custom_emoji_id_unique" UNIQUE("id");
