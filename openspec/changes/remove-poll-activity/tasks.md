## 1. Protocole et données

- [ ] 1.1 [shared] Retirer le choix `poll`, `ACTIVITY_NAMES.poll`, `RoomState.poll`, l'événement `poll`, `PollView`
  et les intentions de l'activité ; `PollContent`, `PollOutcome` ; `poll:chat-answer` → `poll:answer`,
  `poll:chat-end` → `poll:end` ; instantanés mis à jour exprès
- [ ] 1.2 [server] Migration `0009_remove_poll_activity` (salon sur le Sondage → Chat, `rules.poll` et
  `rules.live.poll` retirés) et son test

## 2. Serveur

- [ ] 2.1 [server] `PollActivity` supprimée ; `activities/poll/` : `ChatPolls`, `PollDrafts`, la passerelle des trois
  intentions du sondage du chat
- [ ] 2.2 [server] Tests : le cœur (activités, chargement, minuteurs) sans le Sondage ; `poll.test.ts` → la Roulette
  seule ; les intentions renommées

## 3. Interface

- [ ] 3.1 [web] Supprimer la scène, les actions et les réglages du Sondage ; la tuile du sélecteur, `/activity
  sondage`, l'onglet Partie, l'événement du store
- [ ] 3.2 [web] Compositeur : réglages de départ fixes (5 min, nominatif) ; la carte du chat aux intentions renommées

## 4. Bout en bout et docs

- [ ] 4.1 [e2e] Suite `polls` sans l'activité (le chat et l'application gardés) ; `run` et `cards` sans le Sondage
- [ ] 4.2 [docs] `CLAUDE.md`, `README.md`, `ARCHITECTURE.md`, `openspec/config.yaml` et les mentions des specs
