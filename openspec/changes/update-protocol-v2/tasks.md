## 1. Spécification

- [x] 1.1 [spec] Ce changement : « Protocole sur le fil figé » modifiée (`code-architecture`) ; décisions dans
  `design.md` (inventaire, données gardées, version minimale à la release)
- [x] 1.2 [spec] Raisonnements corrigés en place, datés du 2026-11-29 : `refactor-architecture` (note),
  `add-mentions` (« Mentions et extension publiée » retirée, décisions 2 et 5), `add-message-times`,
  `add-unread-badge`, `update-host-command`, `add-message-edit`

## 2. Protocole et moteurs

- [ ] 2.1 [shared] `PROTOCOL_VERSION = 2` ; `mentions` obligatoire dans `chat:send`, `chat:media`, `chat:gif`,
  `sticker:send`, `chat:edit` ; `host:ask` sans `'vote'` ; `MessageView`, `Quote` et `MediaView` sans champ
  facultatif ; instantané de `protocol.test.ts` mis à jour (la version, cinq schémas)
- [ ] 2.2 [engines] `VoteKind` sans `'host'` ; le test des votes sur un vote d'activité

## 3. Serveur et interface

- [ ] 3.1 [server] `messageView`, `quote` et la vue d'une image posent chaque champ ; les mentions toujours reçues
  des passerelles ; tests serveur (`mentions: []`, `host:ask`)
- [ ] 3.2 [web] Les mentions toujours envoyées (`useSend`) ; `Quote.mentions` lu tel quel ; le chat gardé sous
  `slp-chat:v<version>:`, les autres effacés (test) ; fixtures des tests

## 4. Release et vérification

- [ ] 4.1 [release] La prochaine release (décidée par l'utilisateur) : `pnpm release major --min-extension`, portée
  « tout » (`RELEASE.md`)
- [ ] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e
