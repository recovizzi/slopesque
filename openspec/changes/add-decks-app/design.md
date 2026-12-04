## Context

Aujourd'hui : l'hôte habille les atouts **pour son salon** (`TrumpArt` dans Paramètres → Partie, intentions
`tarot:art` / `tarot:art-reset`, table `trump_art`, usage d'image `trump` : 360 px, 80 Ko), et la table reçoit `art`
(« 0 » … « 21 » → adresse) dans `CardsView`. Le dos des cartes est un dessin fixe (`CardBack`). L'application
`decks` est inscrite en « Bientôt ». La maquette validée (`scratchpad/decks-mockup/`, `NOTES.md`) fixe l'apparence et
les gestes ; ce document fixe le reste.

## Decisions

### 1. Une création appartient au compte, pas au salon

`card_designs` (`id`, `owner_id` → `accounts` en cascade, `kind` `trumps` | `back`, `name` ≤ 32, `edge`, `mirror`,
`created_at`, `updated_at`) et `card_design_cards` (`design_id` → `card_designs` en cascade, `card` 0 … 21 — 0 :
l'Excuse ; un dos : 0 —, `media_id` → `media` en cascade, clé `(design_id, card)`). **10 créations au plus par
compte**, atouts et dos ensemble (`DECK_LIMIT`), vérifié dans la transaction qui crée (insérer, compter, refuser au-delà :
tient aussi pour deux créations simultanées). « Classique » n'est pas une ligne : c'est l'absence de choix (`null`),
toujours là. Rejeté : des créations par salon (l'hôte ne pourrait pas prendre celles d'un joueur qui joue ailleurs),
une limite par sorte (le pire cas doublerait).

### 2. Le protocole : `decks:*` hors salon, `decks:room` et `cards:look` dans le salon

L'application parle au compte : `decks:list`, `decks:create { kind, name }`, `decks:rename { id, name }`,
`decks:card { id, card, mediaId | null }`, `decks:swap { id, a, b }`, `decks:back { id, edge, mirror }`,
`decks:duplicate { id }`, `decks:delete { id }`, `decks:ticket { shape, crop }` (le ticket d'envoi d'une image de
carte). Chaque modification rend la création à jour (`DeckView` : ses cartes avec leurs adresses table, grande et
fixe, leur poids). Dans le salon : `decks:room` (les créations proposables des membres, `RoomDeckView`, **demandée**
quand la section s'affiche ou qu'une liste s'ouvre, jamais poussée à la table) et `cards:look { kind, id | null }`
(l'hôte). `CardsTableView.art` devient `look: { trumps: RoomDeckView | null, back: RoomDeckView | null }` (ce que la
table montre, adresses **table** et fixes seulement), et le choix de l'hôte est un réglage de la table
(`settings.look = { trumps, back }`, gardé dans `rooms.rules.cards` avec les autres). Permis par « pas de compatibilité
0.1.0 ». Rejeté : pousser les créations de tous à chaque changement (lourd, inutile hors de la liste ouverte).

### 3. Un instantané par donne

Le serveur garde ce que la table montre (`rt.slots.cards.look`) et le relit **au début de chaque distribution** (une
donne, la main suivante au Hold'em ; `CardsTable.dealing()`, appelé par chaque jeu), au chargement du salon, et
**aussitôt** tant qu'aucune donne n'est sur la table (`TableLook.refresh`, `CardsTable.dealt` : la table attend sa
première donne) : un choix de l'hôte, une création choisie modifiée (`DecksService.onChanged`) ou supprimée, son auteur
parti. Une fois une donne distribuée, rien ne change jusqu'à la distribution suivante, **ses résultats compris** (la
donne finie reste sur la table, `CardGame.dealt`, jusqu'à la suivante ou une table remise) : retouches du 2026-12-04,
les mots de l'utilisateur : « tant que l'on n'a pas distribué […] ça doit être directement mis à jour », puis « pas
pendant les résultats mais bien au moment avant la distribution pour la nouvelle donne ». Rejeté : relire à chaque vue
(une requête par événement).

À la relecture, une création qui n'existe plus, n'est plus de la bonne sorte, dont l'auteur n'est plus membre (§ 4), ou
un jeu d'atouts sans aucune image, valent **Classique**, et le choix de l'hôte est remis à `null` (gardé) : la liste
de l'hôte dit alors « Classique ». Pas de message dans le chat (question 9).

### 4. Les membres actuels : ceux qui n'ont pas retiré le salon

Un membre est **actuel** quand il a sa ligne `room_members` et que le salon est **encore dans sa liste**
(`accounts.rooms`, la clé du salon) : connecté ou non, présent ou absent depuis longtemps. Il **part** quand il retire
le salon de sa liste (« Retirer », `rooms:save`) ou que son compte est supprimé. À son départ, le serveur remet au
Classique le choix d'un salon chargé qui montre une de ses créations (la donne en cours la garde) ; un salon non chargé
le voit à sa prochaine donne (§ 3). Rejeté : « actif » (vu depuis moins de 7 jours, la règle des sondages) — une
création disparaîtrait d'elle-même après une semaine de vacances, ce que l'utilisateur n'a pas demandé.

### 5. Les images d'une carte : cadrées sur l'appareil, deux versions et une image fixe

- **Une image fixe** : lue (`sniffFile`, `refusal`), décodée (`createImageBitmap`, orientée par l'EXIF), cadrée à
  l'écran ; « Enregistrer » dessine **le cadre exact** sur un `OffscreenCanvas` à la taille grande (400 × 581 pour un
  atout — l'intérieur de la carte, 53 × 77 —, 400 × 560 pour un dos, 60 × 84), en WebP 0,92, et l'envoie. **Le
  fichier d'origine ne quitte jamais l'appareil.**
- **Une animation** (GIF, WebP ou PNG animé) : le navigateur ne sait pas en écrire une ; le fichier part **tel quel avec
  son cadre** (`decks:ticket { shape, crop: { x, y, w, h } }`, en fractions de l'image), et le serveur coupe chaque
  image (sharp `extract`), la réduit, et ne garde que le résultat : le fichier reçu vit en mémoire le temps de la
  conversion, comme toute image. Rejeté : encoder un GIF dans le panneau (une bibliothèque de plus, et une double perte
  GIF puis WebP).
- **Sur le serveur**, l'usage `card` (`formats.ts`, `CARD_FORMATS`) : la forme dit la taille exacte (`cover`) ;

  | version | atout | dos | qualité | fixe | animée |
  |---|---|---|---|---|---|
  | table (`/media/:id`) | 160 × 232 | 160 × 224 | 72 | 12 Ko | 80 Ko |
  | grande (`/media/:id/full`) | 400 × 581 | 400 × 560 | 78 | 40 Ko | 250 Ko |
  | fixe (`/media/:id/still`, animation seulement) | 160 × 232 | 160 × 224 | 72 | 12 Ko | — |

  Une animation garde **64 images** et **8 secondes** au plus (la suite est coupée : `pages`). La boucle qualité puis
  taille d'aujourd'hui (`convert.ts`) tient les poids. La colonne `media.still_key` (et `still_bytes`) garde l'image fixe.
  L'empreinte d'une animation est celle du fichier **et** de son cadre (un autre cadrage, une autre image).
- **Rejeté** : garder une source plus grande pour recadrer (question 8 : on recadre dans la grande version gardée, on
  peut zoomer, pas dézoomer au-delà ; « Changer l'image… » sinon) ; l'AVIF (20 % plus léger, mais lent à écrire, et le
  serveur n'écrit que du WebP).
- **Formats que le navigateur ne montre pas** (HEIC, TIFF) : refusés pour une carte, avec un message qui le dit (on ne
  peut pas cadrer à l'aveugle).

### 6. Où une carte animée bouge

Le dos animé bouge partout : toutes ses copies sont la même image, décodée une fois. Un atout animé dessine deux images
superposées (la fixe, puis l'animée, `TrumpCard`) : la feuille ne montre l'animée que là où l'œil la regarde — posée
sur le pli, survolée dans la main, dans l'application (survolée, cadrage, taille réelle). Partout ailleurs (main au
repos, plis ramassés ou revus, chien, listes de l'hôte), la fixe. Sous `prefers-reduced-motion: reduce`, jamais
l'animée (ni pour un dos). Rejeté : tout animer (22 animations différentes dans une liste de l'hôte, une main de
8 atouts qui bougent : bruit et décodage) ; ne rien animer (la demande de l'utilisateur).

### 7. Une image libérée reste 6 heures

Quand une image d'une création est remplacée, retirée, ou que la création est supprimée, ses images reçoivent
`expires_at = maintenant + 6 h` ; le ménage horaire ne supprime une image `card` que si aucune création ne la montre
**et** que son délai est passé (comme les images d'un sondage). Une donne en cours (§ 3) garde donc ses cartes. Le même
fichier renvoyé est la même image (empreinte) : `expires_at` est remis à `null` dès qu'une création la reprend.
« Dupliquer » copie les lignes de `card_design_cards` : aucun octet de plus.

### 8. L'application : `features/decks/`

Mémoire `device` (rien n'y est gardé : la position des cartes vit dans le composant et **repart à zéro au changement
d'onglet**, question 14), toute sa scène (`layout: 'fill'`), « Rien n'est perdu : tes créations sont gardées avec ton
compte. » à la fermeture. La table (`DeckTable`) : chaque carte un bouton (`Tilt` de la bibliothèque) dans un élément
placé par `transform` (rien que le compositeur) ; un glissé lève la carte, la penche selon sa vitesse ; lâchée en
mouvement, elle glisse, ralentit (×0,9 par image), rebondit sur le bord (×0,55) et se pose de travers ; un clic sans
bouger l'ouvre ; au clavier, Entrée ouvre, Espace prend et pose, les flèches déplacent (16 px, Maj : 48 px), Échap
remet en place, et une région `aria-live` le dit ; « Ranger la table » remet les rangs. Un jeu ouvert : ses 22 cartes à
leur place (mode « places ») ; une carte lâchée sur une autre échange leurs images (`decks:swap`), lâchée ailleurs
revient. Le cadrage garde le fichier choisi dans la session (pour recadrer sans perte) ; sinon il part de la grande
version gardée.

Le cadrage d'un atout (`FrameSheet`) et l'éditeur d'un dos (`BackEditor`) partagent leur image : l'état (`usePicture` :
la source, le cadre, ce qui a changé, l'image enregistrée rechargée), les contrôles (`PictureControls` : zoom,
« Recentrer », « Changer l'image… », le retour en arrière que chacun nomme) et la vue qui prend une image déposée ou
collée (`PictureDrop` : le `DropZone` de la bibliothèque, contenu ; le collage du chat — un presse-papiers avec du
texte colle le texte —, pris quand le focus est dans la vue ou nulle part, `<body>` : la carte qui l'a ouverte a
disparu, Ctrl+V marche sans clic). Retouche après le premier essai de l'utilisateur (2026-12-04) : le dos reprend les
contrôles de l'atout, jugés meilleurs.

### 9. Les listes de l'hôte et ce que voient les autres

Section « Apparence des cartes » en fin des paramètres des cartes (`DeckChoices`), réservée à l'hôte ; les autres voient
le choix en lecture seule dans « Partie » (`DeckInfo`, à la place de la grille d'atouts). Deux `RichSelect` : l'option
des atouts montre l'auteur au-dessus à gauche (sa couleur), le nom, `x/22` s'il est partiel, ✓ s'il est choisi, puis
ses 22 cartes dans un `Marquee` (défile au survol de l'option, une seule à la fois, ~38 px/s, bords fondus, arrêt sur
place) ; l'option d'un dos, une grille de 3 colonnes (nom du joueur au-dessus, nom du dos dessous). Les créations
listées : celles des membres actuels (§ 4) — un jeu d'atouts dès sa première image —, dans l'ordre du § « Choix par
défaut ».

### 10. À la table

`CardsStage` donne les atouts de `look.trumps` par `TrumpArtContext` (adresses table et fixes) ; `CardBack` lit
`look.back` dans le store (il est aussi dessiné hors de l'arbre de la table : les vols de cartes du Hold'em). L'option
de l'appareil `classicCards` et `prefers-reduced-motion` sont appliquées dans le panneau (`useTableLook`) : le serveur
envoie la même vue à tous.

### 11. La bibliothèque : quatre pièces

- `Felt` (`game/`) : le tapis vert des cartes (dégradé, rebord), ses couleurs devenues des jetons (`--felt`,
  `--felt-dark`, `--felt-line`, `--felt-text` ; `--cg-felt…` de la table en reprennent la valeur) ;
- `Tilt` et `useTilt` (`composites/`) : une boîte qui penche vers le pointeur (±max°, perspective 600 px), une lumière
  douce et une bande de reflet qui le suivent, l'ombre qui s'écarte ; seulement `transform` et `opacity`, une image par
  image d'écran tant qu'elle bouge ; seulement avec un vrai pointeur (`hover: hover` et `pointer: fine`), sans rotation
  sous « réduire les animations » ;
- `RichSelect` (`composites/`) : un bouton qui montre le choix, une `Floating` sous lui avec un `listbox` d'options
  libres (flèches, Début, Fin, Entrée, Espace, Échap ; l'option choisie marquée) ;
- `Marquee` (`composites/` : sa rangée sous « réduire les animations » est une `ScrollArea`) : une rangée doublée (la copie `aria-hidden`) animée par `translateX(-50%)`, en pause sauf
  au survol de la rangée ou de son parent, bords fondus ; sous « réduire les animations », une rangée qu'on fait défiler
  soi-même, sans copie.

Chacune a sa section `?kit`, ses tests, ses classes dans `LIBRARY_CLASSES`.

### 12. Ce qui disparaît

`TrumpArt.tsx`, `tarot:art`, `tarot:art-reset`, `CardsView.art`, l'usage `trump`, la table `trump_art` (migration
`0013` : `DROP TABLE` ; ses images, plus montrées par rien, partent au ménage horaire avec leurs fichiers). Les options
du Tarot (`TarotOptions`) ne gardent que les plis visibles.

### 13. La console

`decks <nom>` : les comptes dont le pseudo correspond, leurs créations (id, sorte, nom, cartes, poids) ;
`decks:delete <id>` (confirmé, sauf `--yes`) : la création et ses lignes ; ses images expirent (§ 7) ; les salons
chargés qui la montrent reviennent au Classique à leur prochaine donne. Une ligne au journal d'admin.

## Risks / Trade-offs

- Un GIF lourd (50 Mo) coûte une conversion longue au serveur : les limites d'aujourd'hui (100 mégapixels, envois par
  minute) la bornent ; la coupe à 64 images et 8 s la raccourcit.
- `rooms:save` est la seule trace d'un départ : un joueur qui ne retire jamais le salon y reste membre (voulu).
- Les captures de la maquette sont dessinées ; les vraies le seront avec des images générées par les tests.

### 14. Les jeux de noms de robots (APPS-009)

- **Une sorte de plus, pas une table de plus** : `card_designs.kind = 'bots'`, ses noms dans une colonne
  `names jsonb` (10 textes dans l'ordre ; `null` pour les autres sortes ; migration `0015`). Le compte des 10
  créations (`DECK_LIMIT`, dans la transaction) les inclut sans rien changer ; « Dupliquer » copie la colonne ; la
  suppression, les départs et la console marchent comme pour les autres. Rejeté : une table `bot_name_sets` (un
  deuxième compte à tenir pour la même limite, une deuxième suppression, une deuxième console).
- **La règle, une fois** : `packages/engines/src/bot-names.ts` (`BotNames`) : les 10 noms de Slopesque (déplacés de
  `table.ts`), `COUNT = 10`, `MAX = 12`, `clean` (espaces autour retirés, suites d'espaces réduites à une), `problems`
  (pour chaque nom : vide, trop long, doublon — sans tenir compte des majuscules —, ou rien). Le panneau la lit pour
  ses erreurs, le serveur pour refuser (`decks:create`, `decks:names` : « Dix noms remplis et tous différents (12
  caractères au plus) ») ; le schéma de l'intention ne vérifie que la forme (10 textes de 64 caractères au plus).
- **Le protocole** : `DeckKind` gagne `bots` ; `decks:create { kind, name, back, names }` (`names` : un jeu de noms,
  `null` sinon) ; `decks:names { id, names }` ; `DeckView.names` et `RoomDeckView.names` (`null` hors jeu de noms) ;
  `LookChoice.bots`, `CardsLook.bots` ; `cards:look { kind: 'bots', id }`. Une salle enregistrée avant n'a pas
  `look.bots` : lue comme `null` (Classique).
- **Le tirage** (moteur, `table.ts`) : `seatTable`, `leave` et `settle` prennent les noms du jeu (par défaut ceux de
  Slopesque) ; `renameBots(places, noms)` renomme tous les robots, sans doublon. Le serveur passe les noms de
  l'instantané (`CardsTable.botNames`). L'instantané (§ 3) relit le jeu de noms avec les cartes : à chaque
  distribution (la main suivante au Hold'em, la donne suivante à la Coinche) et aussitôt avant la première donne ; s'il a
  changé (un autre jeu, des noms modifiés, le Classique revenu), tous les robots sont renommés, sinon chacun garde le
  sien. Rejeté : renommer à chaque distribution même sans changement (des robots qui changent de nom sans raison),
  renommer pendant une donne (des noms qui changent sous les yeux).
- **L'éditeur** (`BotsEditor`) : 10 `SeatPill` de robot (celles de la table, l'icône du robot au coin) dont le nom est
  un champ (`SeatPill` reçoit le champ à la place du nom), en liste triable (`useSortable` du sondage : la poignée,
  ↑ ↓, la région annoncée) ; sous une pastille fautive, sa raison (`role="alert"` sur la première). « Enregistrer » ou
  « Créer le jeu » grisé tant qu'il y a une erreur ou (enregistré) rien de changé.
- **Le tapis** : `BotsPile`, trois `SeatPill` absolues, décalées vers le bas (30 px, 26 à 360 px), tournées (−5°, 3°, −2°), le
  premier nom devant ; les cartes du tapis gardent leur taille, un groupe a la sienne (150 × 108, 132 × 96 à 360 px).
- **Partie** : `RichSelect` « Noms des robots » pour tous les jeux, ses options comme celles des atouts : `OwnerLine`
  au-dessus, puis les 10 noms en pastilles dans un `Marquee` qui défile au survol ; le Classique montre les noms de
  Slopesque. Les autres le lisent dans `DeckInfo`.
