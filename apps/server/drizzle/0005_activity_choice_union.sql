-- The activity choice becomes one variant per activity (openspec: update-protocol-v2, decision 9): each room's activity
-- is rewritten with exactly its variant's fields. Nothing is lost: each room keeps the activity and the format it
-- played. A Demi-disque without a mode: null (it keeps its own); cards without a game: the Trou du cul (what they
-- played); a Tarot without seats: null (the table's); another variant's fields dropped; an unknown activity: the Chat.
UPDATE "rooms" SET "rules" = jsonb_set("rules", '{activity}', CASE
  WHEN "rules" #>> '{activity,activity}' IN ('chat', 'poll', 'wheel', 'lowtide')
    THEN jsonb_build_object('activity', "rules" #>> '{activity,activity}')
  WHEN "rules" #>> '{activity,activity}' = 'disk'
    THEN jsonb_build_object('activity', 'disk', 'mode', CASE
      WHEN "rules" #>> '{activity,mode}' IN ('ray', 'amphi') THEN "rules" #> '{activity,mode}' ELSE 'null'::jsonb END)
  WHEN "rules" #>> '{activity,activity}' = 'cards' AND "rules" #>> '{activity,cardGame}' = 'tarot'
    THEN jsonb_build_object('activity', 'cards', 'cardGame', 'tarot', 'tarotPlayers', CASE
      WHEN "rules" #>> '{activity,tarotPlayers}' IN ('4', '5') THEN "rules" #> '{activity,tarotPlayers}' ELSE 'null'::jsonb END)
  WHEN "rules" #>> '{activity,activity}' = 'cards' AND "rules" #>> '{activity,cardGame}' IN ('tdc', 'holdem', 'coinche')
    THEN jsonb_build_object('activity', 'cards', 'cardGame', "rules" #> '{activity,cardGame}')
  WHEN "rules" #>> '{activity,activity}' = 'cards' THEN '{"activity": "cards", "cardGame": "tdc"}'::jsonb
  ELSE '{"activity": "chat"}'::jsonb
END)
WHERE "rules" ? 'activity';
