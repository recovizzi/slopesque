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

## 6. Second tour (2026-11-30) : les réglages du jeu, le jeu en cours, les commandes selon le contexte

- [x] 6.1 [spec] Proposition, décisions 8 à 11 (`design.md`), « Commandes du chat » (le nombre de joueurs, « en
  cours », la règle de contexte de chaque commande, pas de `/aide`), « Activité Cartes et liste des jeux »,
  « Commandes du chat déclarées une fois » (le contexte) ; `update-protocol-v2` (décision 9) corrigé en place
- [x] 6.2 [shared] `ActivityChoice` : `players` pour chaque jeu de cartes (remplace `tarotPlayers`) ;
  `CardsTableView.round` ; `sameChoice` ; `hostStays` déplacé du serveur ; empreintes ; tests
- [x] 6.3 [server] migration `0008` (`tarotPlayers` → `players`) et son test ; `CardsActivity` (le nombre gardé comme
  « Joueurs », le libellé « Trou du cul à 6 ») ; `ActivitySwitch.choose` refuse le même choix ; `askKick` (texte) ;
  `round` dans la vue ; tests
- [x] 6.4 [web] La fenêtre : le nombre de joueurs de chaque jeu (`Segmented`, le réglage de la table d'abord), « en
  cours » sur le format en cours, le même choix grisé avec sa raison ; tests
- [x] 6.5 [web] Le registre : `CommandContext` complet (`contextOf`), `when` de `/activity`, `/hote`,
  `/credit-social`, `/kick` ; la liste « / », la suite et la note « Commande inconnue » filtrées ; le même choix refusé
  par `/activity` ; les nombres de tout jeu dans la suite ; tests
- [x] 6.6 [e2e] `run/commands.mjs` : `/kick` hors d'une partie (pas proposé, refusé par une note), `/hote` absent pour
  l'hôte ; `run/cards.mjs` : le Tarot à 5 marqué « en cours », grisé à 5, choisi à 4 ; captures
- [x] 6.7 [check] `pnpm check`, `pnpm build`, les cinq suites e2e, `openspec validate update-chat-commands --strict`

## 7. Troisième tour (2026-11-30) : un jeu sans son nombre, les jeux alignés

- [x] 7.1 [spec] « Commandes du chat » (un jeu sans nombre ouvre la fenêtre sur lui ; les jeux alignés), « Activité
  Cartes et liste des jeux » ; décision 12
- [x] 7.2 [web] `parseActivity` (`{ kind, game }`), `CommandWindow.game`, la fenêtre sur le jeu (ligne marquée, nombre
  en focus) ; la grille des jeux (une colonne pour les nombres, sous le jeu à moins de 560 px) ; tests
- [x] 7.3 [e2e] `run/commands-extras.mjs` : `/activity poker` ouvre la fenêtre sur le Texas Hold'em, son nombre en
  focus ; les jeux de même largeur, à la largeur habituelle et à 360 px ; captures
- [x] 7.4 [check] `pnpm check`, `pnpm build`, les cinq suites e2e, `openspec validate update-chat-commands --strict`
