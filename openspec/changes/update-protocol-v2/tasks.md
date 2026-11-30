## 1. Spécification

- [x] 1.1 [spec] Ce changement : « Protocole sur le fil figé » modifiée (`code-architecture`) ; décisions dans
  `design.md` (inventaire, données gardées, version minimale à la release)
- [x] 1.2 [spec] Raisonnements corrigés en place, datés du 2026-11-29 : `refactor-architecture` (note),
  `add-mentions` (« Mentions et extension publiée » retirée, décisions 2 et 5), `add-message-times`,
  `add-unread-badge`, `update-host-command`, `add-message-edit`

## 2. Protocole et moteurs

- [x] 2.1 [shared] `PROTOCOL_VERSION = 2` ; `mentions` obligatoire dans `chat:send`, `chat:media`, `chat:gif`,
  `sticker:send`, `chat:edit` ; `host:ask` sans `'vote'` ; `MessageView`, `Quote` et `MediaView` sans champ
  facultatif ; instantané de `protocol.test.ts` mis à jour (la version, cinq schémas)
- [x] 2.2 [engines] `VoteKind` sans `'host'` ; le test des votes sur un vote d'activité

## 3. Serveur et interface

- [x] 3.1 [server] `messageView`, `quote` et la vue d'une image posent chaque champ ; les mentions toujours reçues
  des passerelles ; tests serveur (`mentions: []`, `host:ask`)
- [x] 3.2 [web] Les mentions toujours envoyées (`useSend`) ; `Quote.mentions` lu tel quel ; le chat gardé sous
  `slp-chat:v<version>:`, les autres effacés (test) ; fixtures des tests

## 4. Release et vérification

- [ ] 4.1 [release] La prochaine release (décidée par l'utilisateur, 2026-11-30 : la 0.2.0) :
  `pnpm release 0.2.0 --min-extension`, portée « tout » (`RELEASE.md`)
- [x] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e

## 5. Suites (2026-11-30)

- [x] 5.1 [spec] Décisions 5 (« une valeur toujours envoyée n'est jamais facultative », l'inventaire) et 6 (la version
  minimale, le garde-fou) ; la prochaine release est la 0.2.0 (proposition, `RELEASE.md`)
- [x] 5.2 [shared] `MIN_EXTENSION_VERSION` vide permis (test), documenté dans `.env.example` ; `protocolMinimum` (test) ;
  le refus `protocol` du serveur nomme une version que l'extension n'a pas (test serveur)
- [x] 5.3 [tools] `release-guard.mjs` : protocole changé → portée « tout », `--min-extension`, version incompatible ;
  `pnpm test:tools` (dans `pnpm check`) ; la ligne « protocole » du plan, `--dry-run` compris
- [x] 5.4 [shared] Les champs toujours envoyés obligatoires, les unions de la Coinche, du Hold'em et des images d'un
  sondage ; instantané mis à jour (14 intentions)
- [x] 5.5 [server] Les producteurs : aperçu relu champ par champ, `since` et `notice` posés, `triesLeft`/`retryIn` nuls,
  les réglages de la table avec leurs défauts ; tests serveur (chaque champ envoyé)
- [x] 5.6 [web] `request` typé par intention (`IntentArgs`), les producteurs corrigés ; les défauts des réglages de
  la table retirés du panneau ; fixtures des tests
- [x] 5.7 [check] `pnpm check` (21/21 et `pnpm test:tools`), `pnpm build`, les cinq suites e2e (574 vérifications)

## 6. Troisième série (2026-11-30)

- [x] 6.1 [spec] Décisions 7 (les deux sens), 8 (quand relever `PROTOCOL_VERSION`) et 9 (`ActivityChoice` en union) ;
  exigences `code-architecture` et `realtime-sync` ; `RELEASE.md`
- [x] 6.2 [shared] La liste de contrôle de `PROTOCOL_VERSION` ; `ServerVersions.protocol` (`Hello` sans `protocol`)
- [x] 6.3 [server] Les refus portent le protocole du serveur ; une extension plus récente : la version minimale telle
  quelle (test `realtime.test.ts`)
- [x] 6.4 [web] La page « Le serveur n'est pas encore à jour » (un refus sans protocole : le 1) ; test des deux pages
- [x] 6.5 [shared] `activityChoice` en union ; instantané ; `cardGameOf`, `scoreKey`
- [x] 6.6 [server] Les activités sur l'union ; la migration `0005` des règles (test) ; tests
- [x] 6.7 [web] Les producteurs du choix (le choix « Activité » de l'hôte : `mode: null`, le premier jeu) ; tests ; e2e
- [x] 6.8 [check] `pnpm check` (21/21, `pnpm test:tools`), `pnpm build`, les cinq suites e2e (574 vérifications), `openspec validate --strict`
