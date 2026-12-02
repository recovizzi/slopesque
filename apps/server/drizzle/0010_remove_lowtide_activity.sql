-- Low Tide and the web games are no room activity any more (openspec: add-browser-app): a room left on it goes back to
-- the Chat; the integrations' addresses (rules.web) are dropped. Run twice: the same.
UPDATE "rooms" SET "rules" = (CASE
  WHEN "rules" #>> '{activity,activity}' = 'lowtide' THEN jsonb_set("rules", '{activity}', '{"activity": "chat"}'::jsonb)
  ELSE "rules"
END) - 'web'
WHERE "rules" #>> '{activity,activity}' = 'lowtide' OR "rules" ? 'web';
