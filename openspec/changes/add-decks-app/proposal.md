## Why

Les atouts du Tarot ne s'habillent aujourd'hui que **par salon**, par l'hôte, dans Paramètres → Partie (une grille de
22 images, `trump_art`). L'utilisateur veut que **chaque joueur** crée ses propres habillages dans une application, et
que l'hôte d'un salon choisisse ensuite, dans les paramètres de la partie, le jeu d'atouts ou le dos d'un joueur
(tâche APPS-005, « Paquets de cartes ») :

> « le but est uniquement de customiser ses atouts de tarot […] ainsi que de créer des arrières de cartes customisé à
> l'aide d'une image, ensuite depuis la configuration de la partie l'hôte pourra choisir d'utiliser le paquet d'un
> joueur […] ainsi que le dos créé par un joueur ; par défaut et dans le temps on conserve le style basique défini dans
> l'app et on peut toujours le resélectionner […] maximum 10 créations […] sur cette app tu pourras utiliser notre style
> de terrain de jeux pour présenter les cartes et pouvoir les manipuler afin de les déplacer […] ainsi que créer un effet
> carte où cette dernière se tourne en suivant la souris […] »

La maquette (`scratchpad/decks-mockup/` : 18 scènes en clair et en sombre, 780 et 360 px, le harnais sur le vrai
panneau, `NOTES.md`) est **validée entièrement**, avec les réponses de l'utilisateur à ses 14 questions.

## What Changes

- **L'application « Paquets de cartes »** (`decks`, déjà au registre en « Bientôt ») devient prête : deux onglets,
  « Atouts du Tarot » et « Dos de cartes », un compteur unique `x/10`, les créations posées sur **le tapis vert des
  cartes**, en petits paquets qui **s'inclinent sous le pointeur** (lumière et reflet qui le suivent) et qu'on
  **prend, déplace et lance** (glissé, frottement, rebond sur le bord) ; un clic ouvre la création ; « Classique »
  (l'habillage de Slopesque) est toujours le premier paquet, ni modifiable ni supprimable.
- **Un jeu d'atouts** : l'Excuse et les 21 atouts, une image pour tous ou quelques-uns (les autres gardent le
  Classique) ; import de plusieurs fichiers (rangés d'après le numéro de leur nom) ou dépôt sur la table ; une carte
  glissée sur une autre **échange leurs images** ; un clic ouvre le **cadrage** (glisser, zoomer, la taille réelle « en
  main » et « au choix de l'hôte », recentrer, changer l'image, remettre le Classique, atout voisin) ; renommer,
  **dupliquer**, supprimer (confirmé) ; le poids du jeu sur le serveur affiché.
- **Un dos** : une image cadrée au format d'une carte, **bord blanc** (par défaut) et **miroir**, l'aperçu « à table ».
- **Les GIF animés** sont permis, importés comme une image (fichier, dépôt), cadrés comme elle, et **restent animés**,
  dans des limites (images, durée, poids) adaptées à la taille de la carte.
- **Paramètres → Partie** : la grille « Habillage des atouts » disparaît ; à sa place, une section **« Apparence des
  cartes »** : deux listes déroulantes riches, **Atouts** (Tarot seulement : chaque option porte le nom du joueur au-dessus
  à gauche, puis ses 22 cartes sur une ligne qui **défile sans fin, seulement sous le pointeur**) et **Dos des cartes**
  (tous les jeux : une grille, sans défilement) ; « Classique » toujours premier ; « Créer les tiens : Paquets de
  cartes » ouvre l'application. Les autres joueurs voient le choix, en lecture seule.
- **À la table** : les atouts choisis partout où un atout est dessiné, le dos choisi partout où un dos l'est, pour
  toute la table, **à partir de la donne suivante** (un instantané par donne).
- **Sur l'appareil** : l'option « **Toujours voir les cartes Classique** » (Paramètres → Extension).
- **Images** : un nouvel usage `card` (deux versions, table et grande, et pour une animation sa première image fixe) ;
  l'usage `trump`, la table `trump_art`, les intentions `tarot:art` / `tarot:art-reset` et le champ `art` de la table
  disparaissent (**BREAKING** pour le protocole : permis, la 0.2.0 ne garde pas la compatibilité 0.1.0).
- **Console d'admin** : `decks <nom>` (les créations d'un compte) et `decks:delete <id>`.
- **Bibliothèque** : quatre nouvelles pièces, `Felt` (le tapis), `Tilt` / `useTilt` (la carte qui penche),
  `RichSelect` (une liste déroulante aux options libres) et `Marquee` (une rangée qui défile sans fin au survol).

## Décisions de l'utilisateur (2026-12-03, réponses aux 14 questions de la maquette)

1. **10 créations au total** par joueur, jeux d'atouts et dos ensemble.
2. Un jeu **partiel** est proposé à l'hôte **dès sa première image** ; les cartes sans image restent « Classique ».
3. L'hôte voit les créations des **membres actuels du salon, connectés ou non, mais pas de ceux qui l'ont quitté**. Si
   la création choisie est celle d'un joueur parti, le salon **revient au Classique**. Une création modifiée ou
   supprimée pendant une donne : la donne se termine avec, le changement vaut **à partir de la donne suivante** ; **de
   même quand l'hôte change le réglage** (un instantané à chaque donne).
4. Une modification de l'auteur est vue **à la donne suivante**.
5. Supprimer une création utilisée : **permis, avec confirmation** ; la donne suivante repasse au Classique.
6. L'habillage par salon d'aujourd'hui (`trump_art`, `tarot:art`, `TrumpArt`) **disparaît** : la migration efface ses
   données (à dire dans les notes de la 0.2.0).
7. **GIF permis et animés** : importés comme une image (sélecteur de fichiers, dépôt ; pas l'outil de recherche de
   GIF), cadrés et réduits comme une image ; l'optimisation suit la taille réelle de la carte ; respect de
   `prefers-reduced-motion` et de l'option « Toujours voir les cartes Classique ».
8. **Aucune source plus grande gardée** (on recadre dans la grande version gardée).
9. L'auteur est **crédité dans les listes et dans « Partie »**, sans message dans le chat.
10. L'option de l'appareil « **Toujours voir les cartes Classique** » : oui.
11. **Un seul dos par salon**, quel que soit le jeu.
12. « **Dupliquer** » en V1 (les images sont partagées : aucun stockage en plus).
13. Commandes d'admin **minimales** : `decks <nom>`, `decks:delete <id>`.
14. Les positions des cartes sur le tapis de l'application sont **remises à zéro dès qu'on change d'onglet** dans
    l'application : un clin d'œil, rien n'est gardé (pas même sur l'appareil).

## Choix par défaut (à confirmer par l'utilisateur)

- **Un membre « parti »** : un joueur qui a **retiré le salon de sa liste** (« Retirer »), ou dont le compte n'existe
  plus. Un joueur absent depuis longtemps, mais qui garde le salon dans sa liste, reste un membre.
- **Les GIF (animations)** — limites, par carte :
  - au plus **64 images** et **8 secondes** gardées (la suite de l'animation est coupée) ;
  - version **table** (160 px de large) : **80 Ko** au plus ; **grande** (400 px) : **250 Ko** au plus ; la **première
    image fixe** (160 px) : **12 Ko** au plus ; la boucle d'aujourd'hui baisse la qualité puis la taille pour tenir ;
  - une image fixe : table **12 Ko**, grande **40 Ko** (la maquette).
- **Où une carte animée bouge** (le coût de nombreuses animations) :
  - un **dos** animé bouge partout (c'est une seule image, décodée une fois pour toutes ses copies) ;
  - un **atout** animé bouge **posé sur le pli** et **survolé dans la main**, dans l'application (la carte survolée, le
    cadrage, la taille réelle) ; ailleurs — la main au repos, les plis ramassés ou revus, le chien, les listes de
    l'hôte — il montre sa **première image fixe** ;
  - sous « réduire les animations » (`prefers-reduced-motion`), **aucune** carte ne bouge : la première image partout ;
  - « Toujours voir les cartes Classique » : le Classique partout, sans rien télécharger.
- **Formats** : un format que le navigateur ne peut pas montrer (HEIC, TIFF) ne peut pas être cadré : il est refusé
  pour une carte (« Ce format ne peut pas être cadré dans le panneau : choisis une image JPEG, PNG, WebP, GIF ou
  AVIF. »).
- **Les noms** : « Atouts de Hugo », « Dos de Hugo », numérotés s'il y en a déjà (« Atouts de Hugo 2 ») ; 32 caractères
  au plus, sans obligation d'être uniques ; « Dupliquer » donne « <nom> (copie) ».
- **Un nouveau dos** : bord blanc, sans miroir.
- **L'ordre des listes** : Classique, puis les joueurs dans l'ordre du salon (moi d'abord), leurs créations des plus
  récentes aux plus anciennes.
- **Les images libérées** (remplacées, retirées, supprimées) restent **6 heures** avant le ménage : une donne en cours
  qui les montre les garde.

## Impact

- Specs : `decks-app` (nouvelle), `card-games` (habillage des atouts remplacé, apparence des cartes à la table),
  `media-storage` (usage `card`), `personal-apps` (registre), `admin-console`, `ui-library`.
- Code : `packages/shared` (protocole `decks`, `CardsTableView.look`, réglage `look`), `apps/server` (`decks/`, la
  table : `look.service.ts`, `media/` : usage `card`, migration `0013`, console), `apps/web` (`features/decks/`, les
  listes de Partie, la table, `design/` : `Felt`, `Tilt`, `RichSelect`, `Marquee`), `tests/e2e` (suite `decks`).
- Données : la table `trump_art` et les images `trump` effacées (leurs fichiers par le ménage horaire).

## Retouche : les jeux de noms de robots (APPS-009, 2026-12-04)

L'utilisateur, après l'essai de l'application (tâche APPS-009) :

> « il faut ajouter dans paquet et carte un onglet pour créer un jeu de nom de bot à la manière du paquet de tarot qui
> ouvre un tableau de 10 positions avec les noms de bots par défaut lorsqu'on crée un nouveau paquet […] ensuite l'hôte
> peut choisir un de ces paquets afin que les noms des bots soient piochés dedans aléatoirement sans doublon. En règle
> […] il faut bien 10 noms complets et sans doublon, la présentation doit être propre et claire et on peut réorganiser
> les lignes à la manière des choix dans le sondage […] pour présenter les groupes sur le plateau on fera un groupe de
> trois pastilles décalées l'une au-dessus de l'autre avec une petite rotation pour voir les trois premiers noms du
> paquet en reprenant le style des jeux de carte pastille de bot dans le tarot avec évidemment l'icône de bot sur chaque
> pastille. Pour le choix de l'hôte dans les paramètres de la partie ce sera à la manière du choix des atouts de tarot
> […] avec les noms qui défilent au hover sur la ligne de choix avec le nom de l'auteur par-dessus. […] 10 pastilles de
> bot les unes au-dessus des autres avec la possibilité de changer le nom directement sur cette dernière »

- **Un troisième onglet, « Noms de robots »** : des jeux de **10 noms** ; « Nouveau jeu » ouvre les 10 pastilles de
  robot, pré-remplies des noms de Slopesque (« Classique »), chacune modifiable sur place, déplaçable comme les choix
  d'un sondage (poignée, ↑ ↓) ; le jeu n'est créé qu'à « Créer le jeu ». Règle : **10 noms remplis et tous
  différents**, une erreur sur la pastille fautive, l'enregistrement grisé tant qu'il en reste une.
- **Sur le tapis**, un jeu de noms est un groupe de **trois pastilles de robot** (ses trois premiers noms), décalées
  l'une au-dessus de l'autre et un peu tournées.
- **Paramètres → Partie → « Apparence des cartes »** : une troisième liste, **« Noms des robots »** (tous les jeux de
  cartes), comme celle des atouts : l'auteur au-dessus, puis les 10 noms en pastilles qui défilent sous le pointeur.
- **À la table** : les robots portent des noms tirés au hasard, sans doublon, dans le jeu choisi, à partir de la
  donne suivante (le même instantané que les atouts et le dos).

Choix par défaut (à confirmer par l'utilisateur) :

- **Les noms de robots comptent dans les 10 créations** (atouts, dos et noms ensemble).
- **12 caractères au plus par nom** : mesuré dans le panneau, le nom d'une pastille de Tarot à 4 à 780 px a ≈ 88 px,
  soit un nom courant de 11 à 12 lettres en gras (« Barbe-Noire » 81 px, « William Kidd » 85 px ; « Edward Teach »,
  93 px, y est déjà coupé) ; à 360 px (et à 7 ou 8 places), les pastilles sont à leur minimum (124 px) et coupent par
  « … » au-delà de ≈ 7 lettres, comme « Clafoutis » aujourd'hui. Plus de 12 serait coupé presque partout.
- **Deux noms sont « les mêmes »** quand ils le sont **sans tenir compte des majuscules ni des espaces autour** (« Pixel »
  et « pixel  » sont un doublon) ; les espaces en trop d'un nom sont retirés à l'enregistrement.
- **Le tirage** : un robot reçoit son nom quand il s'assied (table préparée, joueur qui part entre deux manches, place
  libérée à la fin d'une manche), dans le jeu de l'instantané ; quand l'instantané pris au début d'une **nouvelle
  manche** (une donne au Tarot et au Trou du cul, une partie au Hold'em et à la Coinche) apporte d'autres noms, tous
  les robots sont renommés à ce moment-là ; sinon ils gardent leur nom. Un robot garde donc son nom pendant toute une
  partie de Hold'em ou de Coinche.
- **Les noms** : « Robots de Hugo », numérotés s'il y en a déjà ; « Dupliquer » comme les autres créations.

## Retouche : avant la donne, tout de suite (APPS-009, 2026-12-04)

L'utilisateur, après l'essai des noms de robots :

> « il faut juste changer que tant que l'on n'a pas distribué si on change les choix de dos de carte, atout design et
> nom de bot ça doit être directement mis à jour par contre une fois la distribution faite cela ne doit plus être
> changé jusqu'à la prochaine comme pour le style des cartes. »

- **Hors d'une donne, tout de suite** : tant qu'aucune donne n'est en cours (la table attend sa première donne, ou une
  donne est finie et la suivante pas encore distribuée), le choix de l'hôte (atouts, dos, noms des robots), une
  modification ou la suppression d'une création choisie, ou le départ de son auteur, MUST se voir **aussitôt** à la
  table (les robots assis renommés, le dos et les atouts montrés).
- **Pendant une donne, figé** : une fois la donne distribuée, rien ne change jusqu'à la **distribution suivante**,
  comme l'apparence des cartes aujourd'hui (l'instantané pris à chaque distribution).
- **Les noms des robots suivent la même règle que les cartes** : ils sont relus à chaque distribution — la main
  suivante au Hold'em, la donne suivante à la Coinche —, plus seulement à chaque nouvelle partie (le choix par défaut
  de la première retouche, remplacé par la règle de l'utilisateur : « jusqu'à la prochaine »).

## Retouche : figée jusqu'à la donne suivante, résultats compris (APPS-009, 2026-12-04)

L'utilisateur, à la question « entre deux donnes (les résultats affichés), le choix se voit-il tout de suite ? » :

> « non les nouveau paramètre de design ne sont montré qu'après le rechargement et la distribution donc pas pendant
> les résultats mais bien au moment avant la distribution pour la nouvelle donnes. »

- **Tout de suite seulement avant la première donne** : tant qu'aucune donne n'est sur la table (la table attend sa
  première donne : un jeu ou une activité choisi, un autre nombre de places, un salon chargé), le choix de l'hôte, une
  création choisie modifiée ou supprimée, ou le départ de son auteur, se voient aussitôt.
- **Une fois distribuée, figée jusqu'à la distribution suivante, résultats compris** : la donne garde son apparence
  et ses noms de robots pendant qu'elle se joue **et pendant que ses résultats sont montrés** ; le nouveau choix
  apparaît au moment de distribuer la donne suivante (la main suivante au Hold'em). Remplace « entre deux donnes, tout
  de suite » de la retouche précédente.
