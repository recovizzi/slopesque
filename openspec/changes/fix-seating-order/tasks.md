## 1. Spec

- [x] 1.1 [spec] `card-games` : « Ordre du jeu autour de la table » (prendre une place, l'ordre des places, qui donne,
  parle et entame, le sens du jeu, les pastilles dans l'ordre du jeu depuis ma place)

## 2. Ordre du jeu

- [x] 2.1 [engines] Tests de l'ordre du jeu des quatre jeux : places dans divers ordres, robots, sorties et
  éliminations, donnes qui tournent (premier à parler, donneur, bouton et blindes, tête-à-tête)
- [x] 2.2 [server] Table d'un salon chargé préparée (on peut s'asseoir avant la première donne) ; tests : prendre,
  quitter, reprendre sa place entre deux donnes, le premier à parler qui avance quelle que soit la place des joueurs
- [x] 2.3 [web] `seatsAround` : les pastilles des autres places dans l'ordre du jeu depuis la mienne (Trou du cul,
  Tarot, Hold'em, Coinche), l'ordre de la table pour un spectateur ; tests

## 3. Tests sans chronomètre

- [x] 3.1 [engines] Robots « fort » du Hold'em et du Tarot : travail d'une décision compté (mains évaluées, coups
  simulés) et borné, sur un hasard semé, au lieu d'un temps mesuré
- [x] 3.2 [engines] Parties entières des robots (Trou du cul, Tarot, Hold'em, Coinche) sur un hasard semé : les mêmes
  donnes et décisions à chaque fois

## 4. Vérification

- [x] 4.1 `pnpm check`, `pnpm build`, suites e2e `cards`, `holdem`, `coinche`
