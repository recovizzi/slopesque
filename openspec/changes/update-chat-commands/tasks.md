## 1. Spec

- [x] 1.1 [spec] L'audit des chemins du choix d'une activité, les décisions (`design.md`) ; « Commandes du chat »,
  « Activité Cartes et liste des jeux », « Commandes du chat déclarées une fois » ; `update-protocol-v2` (décision 9)
  corrigé en place

## 2. « Cartes » cohérent

- [x] 2.1 [server] Le jeu de la table gardé (`rules.cardGame`) et relu au chargement (sinon l'activité gardée, sinon le
  Trou du cul) ; tests `test/cards/`
- [x] 2.2 [web] La liste « Activité » de Partie : « Cartes » = le jeu de la table ; test

## 3. Le registre des commandes

- [x] 3.1 [web] `features/chat/commands/` : `registry.ts`, `/activity`, `/credit-social`, `/effet`, `/hote` et `/kick`,
  la liste ; `lib/commands.ts`, `features/chat/commands.ts` et `COMMANDS` de `lib/emoji.ts` retirés
- [x] 3.2 [web] `useDraft` et `useSend` sur le registre (un seul exécutant) ; « menu » pris : la commande lancée
- [x] 3.3 [web] Tests : les anciens gardés, des tableaux sur le registre (noms, suggestions, complétion, lecture)

## 4. `/activity menu`

- [x] 4.1 [web] « menu » en première suggestion de `/activity`, la fenêtre ouverte ; tests
- [x] 4.2 [e2e] `run/commands.mjs` : « menu » en premier, Entrée ouvre la fenêtre ; « Cartes » de la liste « Activité »
  après un autre jeu

## 5. Vérification

- [x] 5.1 [check] `pnpm check` (21/21), `pnpm build`, les cinq suites e2e (580 vérifications), `openspec validate update-chat-commands --strict`
