## 1. Spec

- [x] 1.1 [spec] L'audit des chemins du choix d'une activité, les décisions (`design.md`) ; « Commandes du chat »,
  « Activité Cartes et liste des jeux », « Commandes du chat déclarées une fois » ; `update-protocol-v2` (décision 9)
  corrigé en place

## 2. « Cartes » cohérent

- [ ] 2.1 [server] Le jeu de la table gardé (`rules.cardGame`) et relu au chargement (sinon l'activité gardée, sinon le
  Trou du cul) ; tests `test/cards/`
- [ ] 2.2 [web] La liste « Activité » de Partie : « Cartes » = le jeu de la table ; test

## 3. Le registre des commandes

- [ ] 3.1 [web] `features/chat/commands/` : `registry.ts`, `/activity`, `/credit-social`, `/effet`, `/hote` et `/kick`,
  la liste ; `lib/commands.ts`, `features/chat/commands.ts` et `COMMANDS` de `lib/emoji.ts` retirés
- [ ] 3.2 [web] `useDraft` et `useSend` sur le registre (un seul exécutant) ; « menu » pris : la commande lancée
- [ ] 3.3 [web] Tests : les anciens gardés, des tableaux sur le registre (noms, suggestions, complétion, lecture)

## 4. `/activity menu`

- [ ] 4.1 [web] « menu » en première suggestion de `/activity`, la fenêtre ouverte ; tests
- [ ] 4.2 [e2e] `run/commands.mjs` : « menu » en premier, Entrée ouvre la fenêtre ; « Cartes » de la liste « Activité »
  après un autre jeu

## 5. Vérification

- [ ] 5.1 [check] `pnpm check`, `pnpm build`, les cinq suites e2e, `openspec validate update-chat-commands --strict`
