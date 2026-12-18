## MODIFIED Requirements

### Requirement: Éditeur réutilisable
L'éditeur SHALL être un composant configuré par un **profil** (ses outils, ses limites — calques par niveau et en tout,
côté, historique —, ses formats, l'animation et l'**évolution**, la **composition** et sa profondeur, le mixage et les
booléens, les effets, les imports, la grille, l'aide, le **pas des flèches** et le **calque texte riche**), qui ne
montre que ce que son profil permet ; ses sorties sont celles de son hôte, qui lui donne aussi le **ton de son
interface** (sombre ou givrée) et, s'il le permet, le moyen de le changer, et l'état **replié** du panneau des calques
(gardé s'il le veut). Dessin l'utilise avec le profil complet (l'outil **Insérer** compris, round r2b), le ton et le
panneau replié gardés sur l'appareil ; dans ce profil, le calque texte riche est coupé. Ma Petite Histoire le monte comme **second hôte**, avec le profil « page de
livre » (format fixe donné par l'hôte, sans animation ni composition, sans « Toile et format », flèches au millimètre,
calque texte riche permis, outil **Insérer**), le ton avec son bouton (le ton partagé avec le mode texte riche de
l'hôte), et les props facultatives que seul un hôte qui les donne reçoit (repères, menu de calque, niveau texte,
historique de remplacement, fermeture facultative, sélecteurs de sticker et d'émoji). Une activité pourra le monter avec
un profil réduit, un ton imposé et son propre bouton d'envoi, sans copier son code. Un document qui contient des
évolutions ou des compositions se montre et se joue avec tout profil ; seuls les gestes sont éteints. Un hôte qui ne
donne aucune des nouvelles props MUST obtenir exactement le comportement d'avant, à une exception près : dans un
panneau trop bas pour toute la colonne d'outils, ses derniers outils SHALL se replier dans « ⋯ » (au lieu de passer
sous les couleurs), dans le Dessin comme dans l'atelier du livre.
Spec : T-158, F-080, F-084, F-071d.

#### Scenario: Un profil réduit
- **WHEN** l'éditeur est monté avec un profil de trois outils (Pinceau, Gomme, Formes), sans animation ni mixage
- **THEN** la colonne montre ces trois outils, le « ⋯ » d'un calque n'offre ni « Mixer » ni « Combiner », et aucune
  frise n'apparaît

#### Scenario: Sans évolution ni composition
- **WHEN** l'éditeur est monté avec un profil animé sans évolution ni composition, et un ton imposé
- **THEN** le menu d'un calque n'offre ni « Faire évoluer » ni « Animer ce calque », et il n'y a pas de bouton de thème

#### Scenario: Colonne d'outils dans un panneau bas
- **WHEN** Léa ouvre un projet dans l'application Dessin dans un panneau de 420 px de haut
- **THEN** les outils qui ne tiennent pas se replient dans « ⋯ » en bas de la colonne, aucun ne passe sous les couleurs

#### Scenario: Dessin inchangé
- **WHEN** Léa ouvre un projet dans l'application Dessin après ce changement
- **THEN** elle a les mêmes outils, le même ✕, les mêmes flèches au pixel et aucun mode texte riche ; la suite e2e
  `draw` passe sans changement

### Requirement: Texte et polices
L'outil **Texte** (T) SHALL poser, d'un clic, un texte écrit sur place, à la **couleur secondaire** ; d'un
**cliquer-glisser**, une **zone de texte** (« Zone de texte de l'outil Texte ») ; double-clic sur un texte le rouvre.
Ses options : la police, la **taille en points** (« Taille de police standard »), gras, italique, l'alignement (et,
pour une zone, l'alignement vertical à côté). **Seize polices** embarquées
(libres : OFL, Apache 2.0 pour Permanent Marker), **les manuscrites en tête** : Caveat, Patrick Hand, Pacifico,
Permanent Marker, puis Inter, Lora, Playfair Display, Bebas Neue, Fredoka, JetBrains Mono, et les six polices lisibles
pour les enfants : Andika, Atkinson Hyperlegible, Lexend, Nunito, Baloo 2, Playpen Sans ; la liste MUST montrer chaque
nom dans sa police. Les polices MUST être chargées à la demande, avant de peindre, jamais toutes au démarrage ; chacune
vit avec sa licence. La police d'un texte est gardée comme une chaîne : la clé d'une police fournie, ou `book:<famille>`
pour une police importée par un hôte (un livre), convertie par l'hôte vers la police du texte riche.
Spec : T-160, T-161, R-25, F-072c, F-082b.

#### Scenario: Écrire à la main
- **WHEN** Léa choisit Caveat et écrit « Bonne nuit »
- **THEN** le texte s'écrit en Caveat, à la couleur secondaire, et reste un texte modifiable

#### Scenario: Une police pour enfants
- **WHEN** Léa choisit Andika pour un texte dans Dessin
- **THEN** le texte s'écrit en Andika ; la police n'est chargée qu'à ce moment

## ADDED Requirements

### Requirement: Taille de police standard
La taille d'un texte SHALL se dire en **points**, la même unité et la même échelle dans l'outil Texte du Dessin, le Texte
riche et les pages de Ma Petite Histoire : une taille N donne la même hauteur de lettre dans un texte simple et dans un
texte riche du même canevas (round r3, R3-03 ; Rémi : « une taille de police standard partagée entre richtext et
dessin »). Chaque canevas dit combien de ses pixels font un point (`pxPerPt`, par le profil ou l'hôte) : une page de
livre 300 / 72, le Dessin 4 / 3 (valeurs par défaut, à confirmer par le développement). L'outil Texte MUST montrer et
prendre des points (les tailles proposées du Texte riche, la saisie dans ses bornes) ; un texte enregistré avant MUST
se relire sans changer d'aspect. La conversion d'un texte simple en riche et inversement MUST garder la taille, au
demi-point près.
Spec : F-072c, F-072, T-158.

#### Scenario: La même taille dans les deux éditeurs
- **WHEN** sur une page de livre, Léa écrit « Hg » à 24 pt avec l'outil Texte, puis « Hg » à 24 pt dans une zone de texte
  riche
- **THEN** les deux capitales ont la même hauteur sur la page, à 3 % près

#### Scenario: Un ancien dessin
- **WHEN** Léa rouvre dans Dessin un projet avec un texte écrit avant ce changement
- **THEN** le texte a le même aspect ; l'outil Texte dit sa taille en points

### Requirement: Zone de texte de l'outil Texte
L'outil Texte SHALL, au **cliquer-glisser** (au-delà du seuil d'un glisser), tracer un rectangle qui devient une **zone
de texte**, ouverte aussitôt en écriture ; un clic pose toujours un texte ponctuel. Un texte à zone (`box` du calque
texte, en pixels du document ; `null` pour un texte ponctuel ; un texte d'un document v1 ou v2 monté en v3 a `null` ;
un document v3 se lit tel qu'il est écrit, sans réparation d'une forme de développement : book-storage, « Les formes
lues des fichiers ») MUST se **replier** à la largeur de la zone ; ses poignées MUST changer la zone et **jamais la taille** du texte ;
quand la zone est pleine à la taille demandée, le texte MUST **rétrécir** pour tenir, avec la note de l'ajustement et
« Accepter la taille réduite » (book-app, « Ajustement automatique du texte »), et remonter quand on en retire. Un seul
outil dans les deux applications (round r3, R3-04 ; Rémi : « comme le fait l'outil lors de la conversion en rich
text ») ; créer la zone et écrire font un pas d'annulation ; convertir un texte à zone en riche garde la zone pour
boîte, et inversement.
Spec : F-082b, F-082, F-077, T-158.

#### Scenario: Tracer une zone
- **WHEN** dans Dessin, Léa choisit l'outil Texte, glisse de (100, 100) à (400, 220) puis écrit une longue phrase
- **THEN** le texte va à la ligne à la largeur de la zone, à la taille choisie

#### Scenario: Agrandir la zone
- **WHEN** Léa élargit la zone par sa poignée
- **THEN** le texte se replie sur la nouvelle largeur ; sa taille ne change pas

#### Scenario: La zone pleine
- **WHEN** Léa continue d'écrire jusqu'à remplir la zone
- **THEN** le texte rétrécit pour tenir et la note dit « Taille réduite à … % pour tenir », avec « Accepter la taille
  réduite » ; Annuler retire le texte écrit

#### Scenario: Un clic reste un texte ponctuel
- **WHEN** Léa clique sans glisser avec l'outil Texte
- **THEN** un texte ponctuel se pose comme avant, sans zone

### Requirement: Document v3 : calque de fond et format fixe
Le document du Dessin SHALL passer en **v3** : chaque calque a un champ `pin` (`'bottom'` ou `null`) — un calque épinglé
en bas reste en position 0, rien ne passe dessous, au plus un par niveau — et la liste des formats gagne **`fixed`**, une
taille donnée par l'hôte à la création et jamais changée par l'éditeur. Un document v1 ou v2 MUST être monté en v3 à la
lecture par une fonction pure (`pin: null` partout), sans rien changer à ce qu'il montre ; les historiques gardés se
relisent de même.
Spec : T-158, F-081, F-091, R-21.

#### Scenario: Un ancien projet
- **WHEN** Léa ouvre dans Dessin un projet enregistré avant ce changement
- **THEN** il s'ouvre et se joue à l'identique ; enregistré, il est en v3 avec `pin: null` partout

#### Scenario: Rien sous le calque de fond
- **WHEN** un calque est épinglé en bas et une opération essaie d'en placer un autre dessous
- **THEN** l'opération le place juste au-dessus

### Requirement: Calque texte riche dans le document
Le document SHALL connaître un genre de calque **`rich`** : une boîte (largeur, hauteur) qui porte un document de texte
du dialecte « livre », son alignement vertical, son ajustement (actif, échelle) et l'image qui le montre au repos
(calculée par l'hôte, avec la clé de son contenu). Ses opérations pures MUST être : écrire (aussi dans un calque
verrouillé : le verrou fige la place, pas le texte), convertir un texte simple en texte riche et inversement (avec
perte, dite ; la couleur passe **avec sa transparence** dans les deux sens, `#rrggbbaa`, et une couleur que le texte
simple ne sait pas lire compte comme une perte), redimensionner la boîte (le texte se replie, la taille demandée reste) et poser l'image. Un calque `rich`
ne peut évoluer que par sa transformation et son opacité. Le moteur MUST dessiner un calque `rich` par son image, sans
rien savoir du texte riche ; l'éditeur du Dessin MUST NOT importer l'éditeur du Texte riche (seul l'hôte relie les
deux). Un profil sans calque texte riche (celui du Dessin) n'offre ni conversion ni écriture riche, mais montre un
calque `rich` reçu par son image.
Spec : T-158, F-071c, D-13, F-071d.

#### Scenario: Convertir un texte simple
- **WHEN** l'hôte convertit en riche un texte de deux lignes en Lora rouge 48 px
- **THEN** le calque `rich` a deux paragraphes en Lora rouge à la même taille, à la même place

#### Scenario: La transparence d'une couleur gardée dans les deux sens
- **WHEN** l'hôte convertit en riche un texte simple d'un rouge à moitié transparent (`#ff000080`), puis le repasse en
  texte simple
- **THEN** le texte riche porte la couleur `#ff000080` et le texte simple revenu la même, sans avertissement de perte

#### Scenario: Un calque riche dans Dessin
- **WHEN** Dessin reçoit, par un collage, un calque `rich`
- **THEN** il le montre par son image et le déplace comme un autre calque, sans l'ouvrir en écriture

### Requirement: Remettre en proportion et couvrir
Le modèle SHALL offrir deux opérations pures : **remettre un document en proportion** dans un nouveau format (centres
des calques en proportion, tailles gardées) et **couvrir une boîte** avec un calque (le plus petit agrandissement qui
couvre la boîte, centré). Le changement de format du Dessin (contenu ancré au centre) MUST rester inchangé.
Spec : T-158, F-044, F-091.

#### Scenario: Couvrir la page
- **WHEN** l'hôte demande qu'une image 4:3 couvre une page carrée plus son fond perdu
- **THEN** l'image est agrandie juste assez pour couvrir la boîte, centrée, ses proportions gardées

### Requirement: Ce que l'hôte ajoute à l'éditeur
L'éditeur SHALL accepter des props **facultatives**, sans effet quand l'hôte ne les donne pas : des **repères** (traits
et zones peints sur le canevas interactif seulement, aux couleurs des jetons du thème, aimantés, jamais rendus), une
section de l'hôte dans le **menu d'un calque**, un écouteur de la **sélection**, une **fermeture** facultative (sans
elle, pas de ✕), un **titre** qui peut porter un menu — un titre à menu MUST rester montré sous 480 px de large, sans
cadre ni fond de groupe autour, son menu défilant jusqu'à sa dernière entrée à toute hauteur (le Dessin, sans menu de
titre, garde son titre caché en étroit) ; il MUST se placer au-dessus de la colonne d'outils, comme en grand format,
sauf quand l'éditeur est à la fois étroit (moins de 480 px de large) et bas (moins de 460 px de haut), où il passe à
droite du haut de la colonne : la hauteur décide (round r2) —, un **bouton d'envoi** facultatif (sans lui, pas de bouton rond : l'atelier
n'en donne pas), et une **poignée** qui lit la sélection et applique une opération du modèle comme un geste (un pas
d'annulation). Le profil MUST pouvoir régler le **pas des flèches** (Dessin : 1 et 10
px ; page de livre : 1 et 10 mm), et l'aide des raccourcis MUST dire le pas du profil (« Flèches (Maj : 10 mm) » pour
une page de livre).
Spec : T-158, F-057, F-085, F-086, F-054, F-059g.

#### Scenario: Un repère aimanté
- **WHEN** l'hôte donne la ligne de la zone de sécurité et Léa approche un calque de cette ligne
- **THEN** le calque s'y aimante ; le rendu de la page ne montre pas la ligne

#### Scenario: Un titre à menu en étroit
- **WHEN** l'hôte donne un titre à menu et l'éditeur fait 360 px de large
- **THEN** le titre et son « ▾ » restent visibles ; dans l'application Dessin à 360 px, le titre reste caché comme avant

#### Scenario: Le titre à menu selon la hauteur
- **WHEN** l'hôte donne un titre à menu et l'éditeur fait 360 px de large, d'abord 620 px de haut puis 420
- **THEN** à 620 px le titre est au-dessus de la colonne d'outils ; à 420 px il passe à droite de son haut ; aucun des
  deux ne recouvre un outil

#### Scenario: Appliquer depuis l'hôte
- **WHEN** l'hôte applique par la poignée une rotation de 15° au calque choisi
- **THEN** le calque tourne et Annuler revient à l'état d'avant

### Requirement: Niveau texte confié à l'hôte
Un hôte SHALL pouvoir brancher sur l'éditeur un **greffon texte riche** : à l'entrée dans un calque `rich` (« Écrire »,
double clic, Entrée), l'éditeur descend d'un niveau comme dans une composition (fil, « Terminé ») et laisse l'hôte
remplir **tout l'habillage** : il ne garde que la vue (zoom, déplacement), le fil, « Terminé » et ses boutons Annuler /
Rétablir. Tant que l'hôte donne un **historique de remplacement** (annuler, rétablir, ce qui est possible), ces boutons
et `Ctrl+Z` / `Ctrl+Maj+Z` MUST agir sur lui ; à la sortie du niveau, toute la séance MUST compter pour un seul pas de
l'historique du Dessin, image du calque comprise. Échap ou un clic hors de la boîte remontent au niveau au-dessus.
Spec : T-158, T-158c, F-071b, F-071e.

#### Scenario: Annuler pendant l'écriture
- **WHEN** l'hôte a branché son greffon et son historique, et Léa clique Annuler en écrivant
- **THEN** l'historique de l'hôte recule d'un pas ; celui du Dessin ne bouge pas

#### Scenario: Sortir du niveau
- **WHEN** Léa clique « Terminé »
- **THEN** l'habillage du Dessin revient et un seul pas du Dessin couvre toute la séance

#### Scenario: La boîte sous les commandes du niveau
- **WHEN** la vue agrandit le texte jusqu'à couvrir l'éditeur, dans un panneau de 360 × 420
- **THEN** le fil, « Terminé », Annuler / Rétablir, le bouton de ton, « Aide » et les outils restent au-dessus de la
  boîte et cliquables ; en étroit, le fil se place à droite des outils, même sur deux colonnes

### Requirement: Rendu d'une boîte hors de l'éditeur
Le rendu hors écran d'un document SHALL pouvoir viser une **boîte** (format fini, format fini plus fond perdu d'un côté
choisi, toute la planche) à une taille donnée ou à 1:1, sans monter d'éditeur ; le moteur de rendu MUST être exporté par
l'entrée de l'éditeur, gardé entre plusieurs rendus et libéré après. Les repères, sélections et poignées MUST NOT y
paraître.
Spec : T-158, T-152, T-153, T-156, F-087.

#### Scenario: Le fond perdu d'une page de gauche
- **WHEN** l'hôte rend une page de gauche pour l'impression
- **THEN** l'image couvre le format fini et le fond perdu en haut, en bas et à l'extérieur, à 1:1, sans repère

### Requirement: Coller dans un profil sans animation
Dans un profil sans animation, coller un calque animé, une évolution ou une composition SHALL donner un calque **fixe**,
à la pose de la première image ; un GIF ou un WebP animé importé entre comme sa première image.
Spec : F-083.

#### Scenario: Une composition collée
- **WHEN** Léa colle dans une page de livre une composition copiée dans Dessin
- **THEN** la page reçoit un calque fixe qui montre la première image de la composition

### Requirement: Outil Insérer
Un profil SHALL pouvoir offrir un outil **Insérer** : le profil « page de livre » et le **profil du Dessin** l'offrent
(round r2b, Q7-09 A + « l'ajouter aussi à dessin […] avec le même fonctionnement » ; au round r1, l'application Dessin
ne l'avait pas). C'est **un seul outil** de l'éditeur, au registre des outils, jamais une copie par hôte. Il ouvre les
choix **Image** (l'import d'image de l'éditeur), **Sticker** et **Émoji** ; les sélecteurs de sticker et d'émoji sont
donnés par l'hôte, par des props de l'éditeur (l'éditeur n'importe ni `app/` ni une autre fonctionnalité :
`draw-boundaries`, `feature-imports`) et, sans eux, ces choix n'apparaissent pas ; l'application Dessin donne les mêmes
sélecteurs que MPH. Un sticker ou un émoji MUST devenir un calque au centre, redimensionnable comme tout calque, son
grand côté au tiers du petit côté du canevas (un émoji en calque image, net à sa taille) ; une image MUST arriver au
centre, ses proportions gardées, couvrant la zone disponible du canevas (l'opération « couvrir une boîte » sur la boîte
que donne l'hôte : dans MPH, la page et son fond perdu ; dans le Dessin, la toile du projet). Ce qui est inséré MUST
être gardé dans le projet (aucune référence à un média du serveur). Une insertion MUST compter dans la limite de calques
du profil et faire un pas d'annulation. Le Dessin garde son import d'image tel quel.
Spec : T-158, F-084, F-084b, F-091.

#### Scenario: Un émoji inséré
- **WHEN** dans une page de livre, Léa choisit Insérer › Émoji puis 🐸
- **THEN** un calque de la grenouille est posé au centre de la page ; ses poignées le redimensionnent ; Annuler le retire

#### Scenario: Insérer dans Dessin
- **WHEN** Léa ouvre un projet dans l'application Dessin et choisit Insérer › Sticker puis un sticker du salon
- **THEN** le sticker est posé au centre de la toile en un calque, ses poignées le redimensionnent, Annuler le retire ;
  l'import d'image du Dessin reste le sien

#### Scenario: Une image qui couvre la toile du Dessin
- **WHEN** dans l'application Dessin, sur une toile de 1080 × 1350, Léa choisit Insérer › Image et une photo 4:3
- **THEN** la photo est centrée, ses proportions gardées, et couvre toute la toile
