## MODIFIED Requirements

### Requirement: Les atouts du Tarot et leur habillage
Les atouts MUST se distinguer des cartes de couleur : une carte blanche bordée d'or, une **bordure blanche intérieure**,
une image dans le fond, et le numéro (★ pour l'Excuse) dans les coins haut-gauche et bas-droit (retourné), sur un
**cartouche blanc** dont l'angle libre est arrondi et dont les bords rejoignent la bordure par de petites courbes
creuses, pour un rendu propre et fluide. Par défaut (« Classique »), l'image est un fond coloré avec un **emoji** par
atout. Les images des atouts MUST venir d'un **jeu d'atouts** créé par un joueur dans l'application Paquets de cartes et
choisi par l'hôte (« Apparence des cartes ») ; un atout sans image dans ce jeu garde le Classique. Les numéros MUST
rester dessinés par Slopesque, dans leurs cartouches blancs, quelle que soit l'image. L'habillage par salon (une image
par atout posée par l'hôte dans Paramètres → Partie) n'existe plus.

#### Scenario: Un jeu d'atouts choisi
- **WHEN** l'hôte choisit « Jardin » de Léa, illustré de 14 atouts sur 22, puis distribue
- **THEN** ces 14 atouts montrent leur image, les 8 autres le Classique, et chaque numéro reste lisible dans ses
  cartouches blancs

## ADDED Requirements

### Requirement: Apparence des cartes dans Partie
Dans Paramètres → Partie, pendant un jeu de cartes, une section **« Apparence des cartes »** MUST permettre à l'hôte de
choisir, pour tout le salon, **les atouts** (au Tarot seulement) et **le dos des cartes** (tous les jeux : un seul dos
pour le salon), chacun dans une liste déroulante dont **« Classique » est toujours le premier choix**, toujours
re-sélectionnable. Les autres choix MUST être les créations des **membres actuels du salon**, connectés ou non — pas de
ceux qui l'ont quitté (retiré de leur liste) — : un jeu d'atouts dès sa première image, chaque dos. Une option d'atouts
MUST montrer le nom du joueur au-dessus à gauche (sa couleur), le nom du jeu, `x/22` s'il est partiel, ✓ s'il est
choisi, et ses 22 cartes sur une ligne qui **défile sans fin, seulement sous le pointeur** (une seule ligne à la fois ;
jamais au focus ; sous « réduire les animations », une rangée qu'on fait défiler soi-même). Les dos MUST être une
grille, sans défilement, le nom du joueur au-dessus de chacun. Un bouton « Créer les tiens : Paquets de cartes » MUST
ouvrir l'application. Les autres joueurs MUST voir le choix en lecture seule (son auteur, la ligne de cartes, le dos).
Aucun message n'est écrit dans le chat.

#### Scenario: L'hôte choisit les atouts de Léa
- **WHEN** Hugo, hôte, ouvre la liste « Atouts » et choisit « Jardin, de Léa »
- **THEN** la liste fermée montre « Léa » au-dessus à gauche, « Jardin » et ses cartes ; Tom voit le même choix en
  lecture seule

#### Scenario: Le défilement
- **WHEN** Hugo survole l'option « Néons » de la liste ouverte
- **THEN** seule sa ligne de cartes défile ; quand le pointeur part, elle s'arrête là où elle est

### Requirement: Apparence des cartes à la table
Les atouts choisis MUST servir partout où un atout est dessiné (main, pli, plis ramassés et revus, chien, annonces) et
le dos choisi partout où un dos l'est (piles de plis, cartes cachées et paquet du Hold'em, Roi appelé retourné, compte
des cartes des places), pour **toute la table**. Le choix de l'hôte, une modification ou la suppression d'une création
par son auteur MUST valoir **à partir de la donne suivante** (la main suivante au Hold'em) : le serveur prend un
instantané de l'apparence au début de chaque donne. Une création supprimée, ou dont l'auteur a quitté le salon, MUST
redevenir **Classique** à la donne suivante (le choix de l'hôte repasse à « Classique »). Sur son appareil, un joueur
MUST pouvoir cocher **« Toujours voir les cartes Classique »** (Paramètres → Extension) : il voit alors le Classique
partout, sans rien télécharger, quel que soit le choix de l'hôte.

#### Scenario: Un changement pendant une donne
- **WHEN** pendant une donne de Tarot, l'hôte passe le dos de « Classique » à « Nuit » d'Hugo
- **THEN** la donne en cours garde le dos Classique, et la donne suivante montre « Nuit » à toute la table

#### Scenario: L'auteur quitte le salon
- **WHEN** le salon joue avec le dos de Léa et Léa retire le salon de sa liste
- **THEN** la donne en cours le garde, la suivante montre le dos Classique, et la liste de l'hôte dit « Classique »

#### Scenario: Toujours le Classique
- **WHEN** Tom coche « Toujours voir les cartes Classique » et l'hôte a choisi « Jardin »
- **THEN** Tom voit les atouts Classique ; les autres joueurs voient « Jardin »

### Requirement: Les noms des robots
Dans Paramètres → Partie → « Apparence des cartes », pendant un jeu de cartes, l'hôte MUST pouvoir choisir pour tout le
salon **les noms des robots** (tous les jeux) dans une liste déroulante comme celle des atouts : **« Classique »** (les
noms de Slopesque) toujours le premier choix, puis les jeux de noms des **membres actuels du salon** ; chaque option
montre **le nom de son auteur au-dessus** (sa couleur), le nom du jeu, ✓ s'il est choisi, puis ses **10 noms en
pastilles de robot sur une ligne qui défile sans fin seulement sous le pointeur** (comme les atouts). Les autres
joueurs MUST voir le choix en lecture seule. À la table, chaque robot MUST porter un nom **tiré au hasard dans le jeu
choisi, sans doublon** à la table. Le jeu MUST être pris dans l'instantané de l'apparence : un choix de l'hôte, un jeu
modifié ou supprimé, ou son auteur parti (→ Classique) MUST valoir **à partir de la manche suivante** — une donne au
Tarot et au Trou du cul, une partie au Hold'em et à la Coinche — ; à ce moment-là, si les noms ont changé, tous les
robots MUST être renommés dans le nouveau jeu ; sinon un robot MUST garder son nom. Un robot qui s'assied entre-temps
(une place libérée) MUST prendre un nom libre du jeu de l'instantané. Les noms MUST être montrés comme du texte, jamais
comme du HTML.

#### Scenario: L'hôte choisit les noms de Léa
- **WHEN** Hugo, hôte, choisit « Pirates, de Léa » pendant une donne de Tarot à 4 où jouent deux robots
- **THEN** la donne en cours garde ses noms de robots ; à la donne suivante, les deux robots portent deux noms
  différents de « Pirates »

#### Scenario: Le défilement des noms
- **WHEN** Hugo survole l'option « Pirates » de la liste ouverte
- **THEN** seule sa ligne de pastilles défile, « Léa » écrit au-dessus ; quand le pointeur part, elle s'arrête

#### Scenario: L'auteur part
- **WHEN** le salon joue avec les noms de Léa et Léa retire le salon de sa liste
- **THEN** la manche en cours garde ses robots, la suivante leur donne des noms de Slopesque, et la liste de l'hôte dit
  « Classique »

#### Scenario: Une partie de Hold'em
- **WHEN** l'hôte change les noms des robots pendant une partie de Hold'em
- **THEN** les robots gardent leur nom jusqu'à la fin de la partie ; la partie suivante leur en donne de nouveaux
