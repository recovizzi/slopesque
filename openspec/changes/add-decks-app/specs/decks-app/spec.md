## ADDED Requirements

### Requirement: L'application Paquets de cartes
Le panneau MUST offrir l'application personnelle **« Paquets de cartes »**, où chaque joueur crée, pour son compte, des
**jeux d'atouts du Tarot** (l'Excuse et les 21 atouts), des **dos de cartes** et des **jeux de noms de robots**, que
l'hôte d'un salon où il joue peut ensuite choisir. Elle MUST avoir trois onglets, « Atouts du Tarot », « Dos de
cartes » et « Noms de robots » (« Atouts », « Dos », « Robots » à 360 px), chacun avec son nombre, un compteur unique
`x/10` (une infobulle : atouts, dos et noms ensemble) et un bouton « Nouveau jeu » ou « Nouveau dos » (« Créer » à
360 px). Un joueur MUST avoir **10 créations au plus, atouts, dos et noms de robots ensemble** : à 10, le compteur est
en rouge, le bouton grisé, et une ligne d'alerte dit de supprimer pour recréer ; le serveur MUST refuser la onzième.
**« Classique »** (l'habillage et les noms de robots de Slopesque) MUST être toujours le premier paquet de chaque
onglet, marqué « par défaut », ni modifiable ni supprimable.

#### Scenario: La limite
- **WHEN** Léa a 5 jeux d'atouts, 4 dos et 1 jeu de noms de robots
- **THEN** l'application montre `10/10` en rouge, « Nouveau jeu » est grisé, et une création envoyée quand même est
  refusée par le serveur : « Dix créations au plus (atouts, dos et noms de robots ensemble) : supprimes-en une pour en
  créer une autre. »

#### Scenario: Aucune création
- **WHEN** Hugo ouvre l'application pour la première fois
- **THEN** l'onglet « Atouts du Tarot » montre le Classique, une carte en pointillés « Nouveau jeu » et une phrase qui
  dit quoi faire

### Requirement: Le tapis de l'application
Les créations MUST être posées sur **le tapis vert des jeux de cartes**, chacune en petit paquet (un jeu d'atouts : le
1 sur le 2 et le 3 ; un dos : trois dos empilés) avec son étiquette (son nom, et `x/22` pour un jeu partiel). Avec un
vrai pointeur, un paquet MUST **s'incliner vers le pointeur** (±14°), une lumière douce et une bande de reflet le
suivant, son ombre s'écartant ; on MUST pouvoir le **prendre** (il se soulève), le **déplacer** et le **lancer** (il
glisse, ralentit, rebondit sur le bord du tapis et se pose de travers) ; un **clic sans bouger** l'ouvre. Au clavier,
chaque paquet MUST être un bouton : Entrée l'ouvre, Espace le prend et le pose, les flèches le déplacent (Maj : plus
loin), Échap le remet en place, et chaque geste est annoncé. « Ranger la table » MUST remettre les paquets en rangs.
Les positions ne sont **jamais gardées** : elles repartent à zéro dès qu'on change d'onglet. Sous « réduire les
animations », rien ne penche (la lumière seule) ; au toucher, rien ne penche et le glissé marche.

#### Scenario: Lancer un paquet
- **WHEN** Hugo prend son jeu « Néons » et le lâche en plein mouvement vers la droite
- **THEN** le paquet continue, ralentit, rebondit sur le bord droit du tapis et s'arrête de travers

#### Scenario: Changer d'onglet
- **WHEN** Hugo a déplacé ses paquets, passe à « Dos de cartes » puis revient
- **THEN** les jeux d'atouts sont de nouveau en rangs

### Requirement: Un jeu d'atouts
Un jeu d'atouts ouvert MUST montrer, sur le tapis, ses **22 cartes à leur place** (l'Excuse, puis 1 à 21), dessinées
comme le jeu les dessine ; une carte sans image garde le **Classique** (le jeu est vu tel qu'il sera joué). Son
en-tête MUST offrir : retour, le **nom modifiable sur place** (32 caractères), `x/22` (vert à 22), « Importer des
images… », « Dupliquer » et « Supprimer ». Plusieurs fichiers importés ou **déposés sur la table** MUST aller chacun à
l'atout dont le numéro est dans leur nom (`atout-7.png` → 7, « excuse » → l'Excuse), sinon aux atouts sans image, dans
l'ordre ; une image déjà là est remplacée ; chacune est **cadrée au centre**. Une carte **glissée sur une autre**
MUST échanger leurs images (« Échanger » sur la carte visée) ; lâchée ailleurs, elle revient à sa place. Le poids du
jeu sur le serveur MUST être affiché. Un jeu est **partiel** quand certains atouts n'ont pas d'image : ils gardent le
Classique.

#### Scenario: Importer neuf images
- **WHEN** Léa dépose `atout-7.png`, `excuse.jpg` et sept photos sans numéro sur un jeu vide
- **THEN** le 7 et l'Excuse reçoivent leur image, les sept photos vont au 1, 2, 3, 4, 5, 6 et 8, et le jeu montre
  `9/22`

#### Scenario: Échanger deux images
- **WHEN** Léa glisse la carte 7 sur la carte 12
- **THEN** le 7 montre l'image du 12 et le 12 celle du 7, sans rien réimporter

### Requirement: Cadrer une image de carte
Un clic sur une carte MUST ouvrir son **cadrage** : la carte dessinée comme le jeu la dessine (cadre blanc, bordure
dorée, et pour un atout **les numéros dans leurs coins blancs, toujours dessinés par Slopesque**, jamais couverts par
l'image), l'image qu'on **glisse** et qu'on **zoome** (molette ou curseur, ×1 à ×3), ce que le cadre coupe montré en
transparence autour, des repères dorés pendant le geste. Le côté MUST offrir **les contrôles de l'image** — le
zoom, « Recentrer », « Changer l'image… » (« Choisir une image… » sans image) et, sous eux, le retour en arrière, ici
« Remettre le Classique » (cet atout seulement) —, la **taille réelle** (en main, au choix de l'hôte), l'atout voisin
(‹ ›) et « Enregistrer ». Une image **déposée** sur la vue (un fichier glissé depuis l'ordinateur ; la vue montre où le
déposer pendant le glissé, comme le chat et les stickers) ou **collée** (Ctrl+V ; un presse-papiers qui contient aussi
du texte colle le texte, comme dans le chat) MUST remplacer l'image comme le bouton : mêmes formats refusés, cadrée au
centre, envoyée à « Enregistrer ». Le cadrage d'une image fixe MUST se faire sur l'appareil : seul le cadre exact part
au serveur, **jamais le fichier d'origine**. Recadrer plus tard part de la grande version gardée (on peut zoomer, pas
dézoomer au-delà). Un format que le navigateur ne peut pas montrer (HEIC, TIFF) MUST être refusé avec un message clair.

#### Scenario: Recadrer un atout
- **WHEN** Hugo ouvre l'atout 7 de « Ciel du jour », glisse l'image vers le haut, zoome et enregistre
- **THEN** la carte 7 montre le nouveau cadre, ses numéros lisibles dans leurs coins blancs

#### Scenario: Déposer une image sur un atout
- **WHEN** Hugo, sur le cadrage de l'atout 7, glisse une photo depuis son bureau sur la vue et la lâche
- **THEN** la vue montre « Dépose une image : elle remplace celle de l'atout » pendant le glissé, puis la photo, cadrée au
  centre, remplace l'ancienne ; « Enregistrer » l'envoie

### Requirement: Un dos de carte
Un dos MUST être une image cadrée au **format d'une carte**, avec **les mêmes contrôles de l'image qu'un atout** (le
même geste, le zoom, « Recentrer », « Changer l'image… », le dépôt et le collage d'une image, à la même place), le retour
en arrière étant « Remettre l'image » pour un dos enregistré (l'image enregistrée et son cadre remis, sans rien
envoyer) et « Retirer l'image » pour un nouveau dos ; puis ses deux options : **Bord blanc** (cochée par défaut) et
**Miroir** (la moitié haute retournée en bas : le même dans les deux sens), son nom, et un **aperçu « à table »** (une
main face cachée et une carte qui s'incline). « Nouveau dos » MUST demander d'abord une image ; le dos n'est créé qu'à
« Créer le dos ».

#### Scenario: Un dos en miroir
- **WHEN** Tom crée un dos d'une photo de montagne, coche « Miroir » et enregistre
- **THEN** le dos montre la moitié haute de son cadre en haut, et la même retournée en bas

#### Scenario: Coller une image sur un dos
- **WHEN** Tom copie une capture d'écran, ouvre son dos « Lac » et fait Ctrl+V
- **THEN** la capture, cadrée au centre, remplace l'image du dos ; « Remettre l'image » remet celle d'avant,
  et « Enregistrer » envoie la nouvelle

### Requirement: Dupliquer et supprimer une création
« Dupliquer » MUST créer une copie (« <nom> (copie) ») qui compte dans les 10 mais **partage ses images** (aucun
stockage en plus). « Supprimer » MUST demander une confirmation qui dit que les images sont effacées sans retour ; une
création choisie par un salon y reste jusqu'à la fin de la donne en cours, la suivante repasse au **Classique**.

#### Scenario: Supprimer un jeu choisi
- **WHEN** Léa supprime « Jardin » pendant une donne de Tarot qui le montre
- **THEN** la donne se termine avec « Jardin », et la donne suivante montre les atouts Classique

### Requirement: Images animées d'une carte
Une image animée (GIF, WebP ou PNG animé) MUST pouvoir habiller un atout ou un dos, importée comme une image (sélecteur
de fichiers, dépôt ; pas l'outil de recherche de GIF) et cadrée comme elle, et MUST **rester animée**. Le serveur MUST
la couper au cadre et la réduire aux tailles de la carte, en gardant au plus **64 images** et **8 secondes**, une
version table de **80 Ko** au plus, une grande de **250 Ko** au plus, et sa **première image fixe**. À la table, un dos
animé MUST bouger partout ; un atout animé MUST bouger posé sur le pli et survolé dans la main, et montrer sa première
image fixe ailleurs (main au repos, plis ramassés ou revus, chien, listes de l'hôte). Sous « réduire les animations »,
**aucune** carte ne MUST bouger.

#### Scenario: Un GIF pour l'atout 21
- **WHEN** Léa importe un GIF de 12 s pour le 21 et le choisit en Partie
- **THEN** le 21 bouge quand il est joué sur le pli, pendant 8 s au plus avant de reboucler, et reste fixe dans la main
  tant qu'on ne le survole pas

#### Scenario: Réduire les animations
- **WHEN** Tom a « réduire les animations » dans son système
- **THEN** le 21 et le dos animés montrent leur première image, sans bouger

### Requirement: Un jeu de noms de robots
Un jeu de noms de robots MUST tenir **10 noms**, dans un ordre. « Nouveau jeu » (onglet « Noms de robots ») MUST ouvrir
ses 10 places **pré-remplies des noms de Slopesque** (Boulon, Biscotte, Pixel, Nougat, Gaston, Clafoutis, Pépin,
Tic-Tac, Zinzin, Grelot) ; le jeu n'est créé qu'à « Créer le jeu ». Chaque nom MUST être montré comme **une pastille
de robot de la table** (l'avatar gris du robot, l'icône du robot au coin), les dix l'une au-dessus de l'autre, le nom
**modifiable directement sur sa pastille**. Les lignes MUST pouvoir être **réordonnées comme les choix d'un sondage** :
une poignée à gauche de chaque pastille qu'on glisse, ou ↑ ↓ sur la poignée (le nouveau rang annoncé). Un jeu MUST avoir
**10 noms remplis** (pas vides une fois les espaces autour retirés), de **12 caractères au plus**, **tous différents**
(sans tenir compte des majuscules ni des espaces autour) : une pastille fautive MUST être marquée en rouge, sa raison
écrite sous elle (« Un nom, s'il te plaît », « Déjà pris plus haut », « 12 caractères au plus »), et « Créer le jeu » ou
« Enregistrer » MUST rester grisé tant qu'il en reste une ; le serveur MUST refuser de même un jeu qui ne suit pas la
règle. Les espaces en trop d'un nom MUST être retirés à l'enregistrement. L'en-tête MUST offrir : retour, le nom du jeu
(modifiable, 32 caractères), « Dupliquer » et « Supprimer » (un jeu enregistré). Les noms sont le texte d'un joueur :
jamais du HTML.

#### Scenario: Créer un jeu de noms
- **WHEN** Hugo ouvre « Noms de robots », clique « Nouveau jeu », remplace « Boulon » par « Capitaine » et crée le jeu
- **THEN** le jeu « Robots de Hugo » existe avec Capitaine, Biscotte, Pixel … Grelot, et compte dans les 10 créations

#### Scenario: Un doublon refusé
- **WHEN** Hugo écrit « pixel » sur la première pastille alors que « Pixel » est la troisième
- **THEN** la troisième pastille est en rouge, « Déjà pris plus haut » sous elle, et « Créer le jeu » est grisé jusqu'à
  ce qu'il change l'un des deux

#### Scenario: Réordonner
- **WHEN** Hugo glisse la poignée de « Grelot » tout en haut et enregistre
- **THEN** « Grelot » est le premier nom du jeu, et son groupe sur le tapis montre Grelot devant

### Requirement: Les noms de robots sur le tapis
Sur le tapis de l'onglet « Noms de robots », chaque jeu (et le Classique, d'abord) MUST être **un groupe de trois
pastilles de robot** — ses trois premiers noms, l'icône du robot sur chacune —, **décalées l'une au-dessus de l'autre**
avec **une petite rotation**, avec son étiquette ; le groupe se prend, se déplace, se lance et s'ouvre comme un paquet
de cartes. Les paquets des onglets « Atouts du Tarot » et « Dos de cartes » MUST rester dessinés comme avant.

#### Scenario: Le groupe d'un jeu
- **WHEN** Léa a créé « Pirates » (Barbe-Noire, Jack, Morgan, …)
- **THEN** le tapis montre le groupe du Classique (Boulon, Biscotte, Pixel) puis celui de « Pirates » : Barbe-Noire
  devant, Jack et Morgan décalés derrière, chacun avec l'icône du robot
