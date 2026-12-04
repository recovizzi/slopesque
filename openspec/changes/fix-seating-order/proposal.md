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

## Décisions de l'utilisateur (2026-12-04, deuxième tour)

Ses mots, aux trois questions ouvertes du premier tour : « 1, je souhaite suivre la règle officielle des jeux donc
adapte toi à cela. 2, Non en priorité l'utilisateur prend la place occupée par aucun utilisateur précédemment ensuite
une fois toutes les places précédemment occupées par un utilisateur il prend la place la plus anciennement libérée.
3, Quand l'hôte change de jeu alors il faut toujours reprendre une place ce qui rend le fonctionnement moins injuste
permettant à tous par rapidité de reprendre une place et cela permet même de switch les positions en fonction de
l'ordre d'arrivée. »

- **Le sens du jeu suit la règle officielle de chaque jeu** : le Tarot (règlement FFT : « Le joueur placé à droite du
  donneur parle le premier », l'entame « en tournant dans le sens inverse à celui des aiguilles d'une montre ») et la
  Coinche (belote contrée : FFB, pagat « Deal and play are anticlockwise ») tournent **vers la droite** ; le Texas
  Hold'em (TDA) et le Trou du cul **vers la gauche** — le Président n'a pas de fédération ; pagat (« The game is
  played clockwise ») et Wikipédia (« dans le sens des aiguilles d'une montre ») le jouent ainsi. Les moteurs ne
  changent pas : le jeu passe toujours à la place suivante ; c'est le **côté** de la place suivante qui change, donc
  le dessin des pastilles (la place qui joue après moi à droite au Tarot et à la Coinche), les règles affichées et la
  spec de la Coinche (« à sa gauche » devient « à sa droite »). Chaque jeu déclare son sens (`CardGameEntry.direction`).
- **Quelle place prend un joueur** : la sienne s'il l'a quittée pendant la manche en cours (un robot la joue pour lui,
  ses points restent les siens) ; sinon une place qu'aucun joueur n'a tenue, dans l'ordre de la table ; sinon la place
  libérée depuis le plus longtemps. La table retient l'heure à laquelle chaque place a été libérée (`freed`), remise à
  zéro quand la table est mise (autre jeu, autre nombre de places, salon chargé). Le retour sur sa propre place en
  pleine donne est gardé : la règle de l'utilisateur porte sur les places des autres, et sans lui un joueur revenu
  aurait les points de deux places (à la Coinche, dans les deux équipes). Entre deux donnes, sa place n'est plus la
  sienne : il suit la règle commune. *À confirmer.*
- **Un autre jeu libère toutes les places** : tous les joueurs assis redeviennent spectateurs (plus comptés « joueurs »)
  et reprennent une place dans l'ordre d'arrivée ; une ligne du chat le dit. Un autre **nombre de places** du même jeu
  garde les joueurs assis (regroupés depuis la place 1) : appliqué en pleine donne à la donne suivante, libérer les
  places donnerait une donne de robots ; ceux qui n'ont plus de place (table réduite) redeviennent spectateurs, dit
  dans le chat. *À confirmer.*

## Décisions de l'utilisateur (2026-12-04, troisième tour)

Ses mots, aux quatre points « à confirmer » du deuxième tour : « 1, oui il reprend en priorité son ancienne place à
chaque fois qu'il revient par cohérence de vision de la main afin de ne pas utiliser ça pour changer de main. 2, Si il
y a 5 joueurs humains il n'est pas possible de réduire le nombre de joueurs ce qui les exclurait de la partie. C'est la
même chose pour toutes les activités pour ne pas faire d'exclusion de joueur humain mais seulement de bot. Si quand on
change d'activité et qu'on revient sur un jeu alors les places sont toujours libérées et à reprendre systématiquement
pour éviter d'inclure un utilisateur qui est parti entre temps. 4, Non cf règle 2 quand on change d'activité il faut
toujours explicitement reparticiper/prendre une place. »

- **Sa place d'abord, à chaque retour** : un joueur qui revient reprend **la dernière place qu'il a tenue**, chaque fois
  qu'il revient (pas seulement pendant la manche qu'il a quittée), tant qu'aucun autre joueur ne s'y est assis depuis ;
  sinon la règle commune (une place jamais tenue, puis la plus anciennement libérée). Ainsi on ne quitte pas la table
  pour changer de main (ni, au Hold'em, de tapis). La table retient, pour chaque place, le dernier joueur qui l'a tenue
  (`held`), jusqu'à ce qu'elle soit mise à nouveau.
- **Jamais un joueur exclu par un réglage** : l'hôte ne peut pas mettre moins de places que de joueurs assis (le choix
  est grisé avec sa raison, et le serveur le refuse) ; seuls les robots perdent leur place. Si des joueurs se sont
  assis entre un réglage pris pendant une donne et la donne suivante, la table garde assez de places pour eux (le plus
  petit nombre permis qui les assoit tous), et le chat le dit. La ligne « Plus de place pour … » disparaît. Les autres
  activités n'ont aucun réglage qui limite le nombre de joueurs (Demi-disque, Roulette, sondages du chat : vérifié) :
  rien à y changer.
- **Tout changement d'activité libère les places**, revenir au même jeu compris (Cartes → Chat → le même jeu) : les
  places sont libres, la mémoire de la table repart de zéro, chacun reprend une place. Changer seulement le nombre de
  places du jeu en cours n'est pas un changement d'activité : les joueurs gardent leur place.
- **Tout changement d'activité remet chacun spectateur** : personne n'est plus compté « joueur » (le « Participer » du
  Demi-disque compris) ; il faut de nouveau cliquer « Participer » ou « Prendre une place ».

## Décisions de l'utilisateur (2026-12-04, quatrième tour)

Ses mots, aux points « à confirmer » du troisième tour : « 2, Oui je valide que si on passe à un jeu avec moins de
place ce n'est pas grave car on doit reprendre une place systématiquement, par contre pour un même jeux on ne peut pas
réduire le nom de joueur en cours déjà présent et même si un joueur prend une place pendant une partie et qu'il n'y a
plus de bot à remplacer alors il attend la fin du tour pour pouvoir rejoindre (sauf texas hold'em ou ce serait
contradictoire avec le concept). 3 oui exactement si on réduit le nombre de place cela écrase les bot qui remplaçait le
joueur si il n'y a pas d'autre bot neutre avant. »

- **Un autre jeu avec moins de places** : rien à changer (toutes les places sont libérées, chacun en reprend une).
  **Le même jeu** : jamais moins de places que de joueurs assis (déjà en place, vérifié).
- **Attendre une place** (tous les jeux sauf le Texas Hold'em) : un joueur qui clique « Prendre une place » quand
  aucun robot ne tient de place est mis **en attente**, dans l'ordre d'arrivée, et s'assied **à la donne suivante**
  (la manche suivante au Trou du cul), avant qu'elle soit distribuée : sur une place tenue par un robot (un joueur
  parti entre-temps), sinon la table **s'agrandit** pour lui jusqu'au nombre de places le plus grand du jeu (le
  réglage de l'hôte suit, dit dans le chat). Au maximum du jeu, il attend qu'un joueur quitte la table. Tant qu'aucune
  donne n'est sur la table (avant la première donne : rien n'est en jeu), rien à attendre : la table s'agrandit (ou la
  place libérée est prise) tout de suite. Choix par défaut, *à confirmer* : la table s'agrandit au-delà du réglage de
  l'hôte (sinon le joueur attendrait sans fin à une table pleine de joueurs, contre « il attend la fin du tour pour
  pouvoir rejoindre ») ; une place libérée pendant une donne attend la donne suivante (le joueur parti peut revenir à
  sa main pendant la donne : « sa place à chaque retour ») ; un nouveau venu passe derrière ceux qui attendent, sauf
  pour reprendre sa propre place. Le joueur en attente le voit (« Tu attends une place… ») et peut ne plus attendre
  (« Ne plus attendre ») ; il quitte la file s'il part du salon ou si l'activité change (toutes les places libérées).
  **Le Texas Hold'em** garde sa règle : une partie est un tournoi par élimination, on n'y entre que sur une place
  encore en jeu qu'un robot tient (avec ses jetons) ; sinon « Table complète », sans file ni place ajoutée.
- **Moins de places, pour le même jeu** (hors d'une donne ; pendant une donne, à la donne suivante) : les joueurs
  assis gardent **leur** place (plus de regroupement depuis la place 1). Les places retirées sont d'abord celles des
  **robots neutres** (aucun joueur ne les a tenues depuis que la table est mise ; la dernière de la table d'abord),
  puis seulement, s'il n'en reste plus, celles des **robots qui remplaçaient un joueur parti** (la plus anciennement
  libérée d'abord, *à confirmer*) : la mémoire de ce joueur pour cette place est perdue. Les places gardées gardent
  leur mémoire (qui les a tenues, quand elles ont été libérées) ; les places restantes sont renumérotées dans l'ordre
  de la table. **Plus de places** : des robots neutres s'ajoutent après la dernière. Une table d'un autre nombre de
  places recommence comme une table neuve (la première donne : la place 1 parle, le 3 de trèfle commence au Trou du
  cul), selon « Ordre du jeu autour de la table ».
