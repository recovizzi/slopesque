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
