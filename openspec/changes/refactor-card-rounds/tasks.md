## 1. Spec

- [x] 1.1 [spec] `card-games` : « Déroulé commun d'une manche de cartes » (les écarts alignés) ; `code-architecture` :
  « Le déroulé d'une manche dans la table commune » (le contrat d'un jeu)

## 2. Moteurs

- [x] 2.1 [engines] `firstLegal` du Trou du cul, du Tarot, du Hold'em et de la Coinche ; tests sur des parties entières
  semées (accepté par la règle à chaque pas)
- [x] 2.2 [engines] `Tarot.call` refuse hors de la phase d'appel (sans erreur) ; `TarotAI.simplest` retiré

## 3. Serveur

- [x] 3.1 [server] `TableRounds` (`rounds.ts`) : « Distribuer », donne suivante, coup d'un joueur, coup d'un robot
  (premier coup permis), pas suivant, compte, annulation ; les minuteurs de la table y passent
- [x] 3.2 [server] Les quatre jeux réduits à leurs règles (crochets de `CardGame`) ; leurs constructeurs ne prennent
  plus que la table (et la voix du salon pour leurs propres lignes)
- [x] 3.3 [server] Tests : le déroulé une fois pour les quatre jeux (`rounds.test.ts`), les crochets propres à chaque
  jeu (`round-hooks.test.ts`)

## 4. Docs et vérification

- [x] 4.1 [docs] `ARCHITECTURE.md` (contrat d'un jeu, « Ajouter un jeu de cartes »), `CLAUDE.md`
- [x] 4.2 `pnpm check`, `pnpm build`, suites e2e `cards`, `holdem`, `coinche` ; duels semés identiques avant et après
