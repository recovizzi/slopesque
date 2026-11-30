-- Every card game chosen with its number of players (openspec: update-chat-commands, decision 8): the cards' variant
-- of a room's activity carries `players` (one of its game's seats, or null: the table's), in place of the Tarot's
-- `tarotPlayers`. Nothing is lost: a Tarot keeps its 4 or 5, every other game takes null (it had none); a value
-- already written by this migration is kept (run twice: the same).
UPDATE "rooms" SET "rules" = jsonb_set("rules", '{activity}', jsonb_build_object(
  'activity', 'cards',
  'cardGame', "rules" #> '{activity,cardGame}',
  'players', CASE
    WHEN "rules" #>> '{activity,cardGame}' = 'tarot' AND "rules" #>> '{activity,tarotPlayers}' IN ('4', '5')
      THEN "rules" #> '{activity,tarotPlayers}'
    WHEN "rules" #>> '{activity,cardGame}' = 'tdc' AND "rules" #>> '{activity,players}' IN ('3', '4', '5', '6', '7', '8')
      THEN "rules" #> '{activity,players}'
    WHEN "rules" #>> '{activity,cardGame}' = 'tarot' AND "rules" #>> '{activity,players}' IN ('4', '5')
      THEN "rules" #> '{activity,players}'
    WHEN "rules" #>> '{activity,cardGame}' = 'holdem' AND "rules" #>> '{activity,players}' IN ('2', '3', '4', '5', '6', '7', '8')
      THEN "rules" #> '{activity,players}'
    WHEN "rules" #>> '{activity,cardGame}' = 'coinche' AND "rules" #>> '{activity,players}' = '4'
      THEN "rules" #> '{activity,players}'
    ELSE 'null'::jsonb
  END))
WHERE "rules" #>> '{activity,activity}' = 'cards';
