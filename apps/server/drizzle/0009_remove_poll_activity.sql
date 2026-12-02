-- The Sondage is no room activity any more (openspec: remove-poll-activity): a room left on it goes back to the Chat;
-- its settings (rules.poll) and its poll that was running (rules.live.poll) are dropped. Its polls already in the chat
-- stay: they are polls of the chat. Run twice: the same.
UPDATE "rooms" SET "rules" = ((CASE
  WHEN "rules" #>> '{activity,activity}' = 'poll' THEN jsonb_set("rules", '{activity}', '{"activity": "chat"}'::jsonb)
  ELSE "rules"
END) - 'poll') #- '{live,poll}'
WHERE "rules" #>> '{activity,activity}' = 'poll' OR "rules" ? 'poll' OR "rules" -> 'live' ? 'poll';
