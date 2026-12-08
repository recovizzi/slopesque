-- The wire's names kept as they are in the database follow its renaming (openspec: update-wire-names, decision 5): a
-- poll's tie broken by its author and its choices' pictures (a poll continued from the former activity takes its host
-- for author), a vote's voters and deadline (and the number of players of the card game it proposed), a YouTube
-- preview's video, a Palmarès result's player, points and numbers of players, a room's card game chosen with its number
-- of players. No column is renamed. Run twice: the same.
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,outcome,hostEdge}',
  '{chatPoll,outcome,authorEdge}', "data" #> '{chatPoll,outcome,hostEdge}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,outcome}') ? 'hostEdge';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,poll,pics}',
  '{chatPoll,poll,pictures}', "data" #> '{chatPoll,poll,pics}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,poll}') ? 'pics';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,host}', '{chatPoll,author}',
  COALESCE(NULLIF("data" #> '{chatPoll,author}', 'null'::jsonb), "data" #> '{chatPoll,host}'))
WHERE "kind" = 'poll' AND ("data" -> 'chatPoll') ? 'host';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data", '{vote}', (("data" -> 'vote') - 'yes' - 'no' - 'ends')
  || jsonb_build_object('yesVoters', COALESCE("data" #> '{vote,yes}', '[]'::jsonb),
    'noVoters', COALESCE("data" #> '{vote,no}', '[]'::jsonb), 'deadline', "data" #> '{vote,ends}'))
WHERE "kind" = 'vote' AND ("data" -> 'vote') ?| array['yes', 'no', 'ends'];--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{vote,choice,players}', '{vote,choice,playerCount}',
  "data" #> '{vote,choice,players}')
WHERE "kind" = 'vote' AND ("data" #> '{vote,choice}') ? 'players';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{preview,youtube}', '{preview,videoId}',
  "data" #> '{preview,youtube}')
WHERE ("data" -> 'preview') ? 'youtube';--> statement-breakpoint
UPDATE "palmares" SET "data" = ("data" - 'account' - 'pts' - 'of' - 'humans') || jsonb_strip_nulls(
  jsonb_build_object('player', "data" -> 'account', 'points', "data" -> 'pts', 'playerCount', "data" -> 'of',
    'humanCount', "data" -> 'humans'))
WHERE "data" ?| array['account', 'pts', 'of', 'humans'];--> statement-breakpoint
UPDATE "rooms" SET "rules" = jsonb_set("rules" #- '{activity,players}', '{activity,playerCount}',
  "rules" #> '{activity,players}')
WHERE "rules" #>> '{activity,activity}' = 'cards' AND ("rules" -> 'activity') ? 'players';
