## Why

L'utilisateur demande (2026-12-04, tâche CARTES-002) de revoir « la fonction de placement lorsqu'on prend une place, de
qui parle en premier puis que ça tourne autour de la table », pour les quatre jeux de cartes, et de remplacer le test
du robot du Hold'em qui mesurait un temps (« < 400 ms », échoué en CI à 486 ms) par une méthode moins aléatoire.

La revue montre que les moteurs font tourner le jeu dans l'ordre des places (donneur, premier à parler, entame, bouton
et blindes du Hold'em, tête-à-tête compris), mais que la spec ne le dit nulle part (le Tarot ne dit pas qui commence),
et trouve deux défauts :

- **Les pastilles ne se lisent pas dans l'ordre du jeu** au Trou du cul, au Tarot et au Hold'em : les autres places
  sont rangées dans l'ordre de la table (ou, au Tarot, dans l'ordre de la donne, qui tourne à chaque donne) au lieu de
  partir de la place qui joue après moi. Au Tarot, assis place 1 à la troisième donne, je vois places 3, 4, 2 : la
  place 2, qui joue après moi, est à droite, et les pastilles changent de place à chaque donne. La Coinche, seule, les
  rangeait déjà depuis ma gauche.
- **Après le chargement d'un salon** resté en Cartes (redémarrage du serveur, salon rechargé), la table n'a aucune
  place jusqu'à la donne : « Prendre une place » répond « Table complète ».

## What Changes

- Spec `card-games` : une exigence « Ordre du jeu autour de la table » écrit ce que font les moteurs (prendre une
  place, l'ordre des places, qui donne, parle et entame à chaque donne, le sens du jeu) et ce que montre la table
  (les autres places dans l'ordre du jeu à partir de la mienne, toujours au même endroit).
- [web] Les pastilles des autres places : dans l'ordre du jeu depuis la mienne, pour les quatre jeux (une seule règle,
  `seatsAround`) ; un spectateur voit l'ordre de la table, le même à chaque donne.
- [server] La table d'un salon chargé est préparée tout de suite (des robots sur toutes les places) : on peut s'asseoir
  avant la première donne.
- [engines] Tests de l'ordre du jeu pour chaque jeu (places prises dans divers ordres, places vides et robots,
  sorties et éliminations, donnes qui tournent) ; tests du serveur (prendre, quitter, reprendre sa place entre deux
  donnes, le premier à parler qui avance).
- [engines] Tests des robots « fort » sans chronomètre : la quantité de travail d'une décision (mains évaluées,
  coups simulés) est comptée et bornée, sur un hasard semé ; les parties entières jouées par les robots le sont aussi.
  Le comportement des robots ne change pas.

## Impact

- Spec `card-games` : une exigence ajoutée. Aucune règle de jeu ne change ; le protocole non plus.
- Code : `apps/web/src/features/cards/model.ts` et les pastilles des quatre jeux, `apps/server/src/activities/cards/table.service.ts`,
  tests des moteurs, du serveur et du web.

## Questions ouvertes (à confirmer par l'utilisateur)

- **Le sens du jeu** : Slopesque fait passer le jeu « à gauche » (de ma place à la pastille la plus à gauche, comme
  le dit déjà la spec de la Coinche et comme au poker), donc dans le sens des aiguilles d'une montre vu d'en haut.
  Les règles françaises (FFT pour le Tarot, l'usage à la Belote et à la Coinche) jouent dans l'autre sens : la donne et
  le jeu vont vers la droite, et c'est le joueur à droite du donneur qui parle le premier. Garder un seul sens pour
  tous les jeux, ou passer le Tarot et la Coinche vers la droite (seul l'affichage changerait : les pastilles dans
  l'autre ordre), reste à décider.
