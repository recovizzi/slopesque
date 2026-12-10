## ADDED Requirements

### Requirement: Application Dessin
L'application **Dessin** (`draw`) SHALL être une application personnelle prête qui prend toute sa scène, sa mémoire
`device`. Elle MUST s'ouvrir sur son **accueil** ; un projet ouvert montre l'**éditeur**. Son code, Fabric et ses
polices MUST être un morceau chargé à sa première ouverture ; les booléens (paper.js), l'import SVG (DOMPurify) et le
GIF (gifenc) MUST se charger seulement quand on s'en sert. Rien de ce qu'on dessine n'est montré aux autres joueurs
avant un envoi.

#### Scenario: Ouvrir Dessin
- **WHEN** Léa ouvre « Dessin » depuis le lanceur
- **THEN** la scène dit « Chargement… » puis montre l'accueil ; aucun code de Dessin n'était chargé avant

### Requirement: Accueil et projets
L'accueil SHALL montrer deux départs, **« Page vide »** et **« Partir d'une image »** (choisir un fichier, coller par
Ctrl+V ou déposer : photo, GIF, WebP animé, SVG), puis **« Mes projets »** avec leur compte (« 4/10 ») et la place prise
sur l'appareil (« 18 Mo »), et une ligne courte : « Sur cet appareil seulement · 30 jours après la dernière
ouverture ». Chaque projet MUST être une carte : son aperçu (une petite image faite quand on quitte le projet, la
première image d'une animation ; l'accueil ne lit jamais le document d'un projet pour la liste), son nom, « ouvert il y a 3 j », son nombre de calques,
« supprimé dans 27 j » (**en orange sous 7 jours**), un badge « Animation » s'il est animé, et un « ⋯ » (Renommer,
Dupliquer, Supprimer — confirmé). Les projets MUST être rangés du plus récemment ouvert au plus ancien. Un clic MUST
ouvrir le projet et noter son ouverture. Aucune phrase d'explication de plus : des libellés seulement.

#### Scenario: Reprendre un projet
- **WHEN** Léa clique sur « Bonne nuit Inès », ouvert il y a 3 jours
- **THEN** l'éditeur montre le projet tel qu'il a été enregistré, et sa carte dira « supprimé dans 30 j »

#### Scenario: Un projet bientôt supprimé
- **WHEN** un projet a été ouvert pour la dernière fois il y a 25 jours
- **THEN** sa carte dit « supprimé dans 5 j » en orange

### Requirement: Nouveau projet : format, animation et fond
« Page vide », « Partir d'une image » et l'arrivée depuis une autre application SHALL ouvrir la même fenêtre de
création (titrée, pour une arrivée, « Ouvrir « Image de Léa » dans Dessin »), en trois parties **bien séparées**, dans
l'ordre :
1. **Le format** : **Libre** (le défaut), Carré (1024 × 1024), 16:9 (1280 × 720), Sticker (320 × 320), Emoji
   (128 × 128), Atout (424 × 616) et Dos de carte (480 × 672), chacun dessiné à son ratio ;
2. **« Animation »** (un interrupteur) : la frise d'images est active dès le départ (une image vide de 100 ms) ;
   « Libre », Carré et 16:9 sont alors limités à 800 px de côté, et la fenêtre le montre dans la taille du format ;
   avec une image animée choisie, l'interrupteur est mis et peut être retiré (« image fixe : la première ») ;
3. **Le fond** : blanc, noir, crème, bleu clair, **transparent** (damier) ou « Autre… » (le sélecteur de couleur).

Un aperçu MUST suivre le choix, l'image dedans le cas échéant, avec le format et sa taille (« Libre · 1024 × 768 ·
s'agrandit jusqu'à 2048 »). Une image MUST être **centrée et la plus grande possible sans déformation** ; « Libre »
prend la taille de l'image (2048 au plus de côté, le ratio gardé). Créer le 11e projet MUST d'abord demander d'en
supprimer un (la liste triée par dernière ouverture, le plus ancien proposé) ; rien n'est supprimé sans ce choix.

#### Scenario: Une animation depuis zéro
- **WHEN** Léa choisit « Page vide », Carré, met « Animation », choisit le fond crème et crée
- **THEN** l'éditeur s'ouvre sur une planche crème de 800 × 800, la frise en bas avec une image, et un calque
  « Animation » vide choisi

#### Scenario: Le 11e projet
- **WHEN** Léa a 10 projets et choisit « Page vide »
- **THEN** une fenêtre demande d'en supprimer un, le plus anciennement ouvert proposé ; annulée, rien n'est créé ni
  supprimé

### Requirement: Projets sur l'appareil
Les projets SHALL être gardés sur l'appareil (IndexedDB), par serveur et par compte, **10 au plus**, chacun **40 Mo**
au plus ; un projet MUST être supprimé **30 jours après sa dernière ouverture**, Dessin ouverte ou non (l'entretien
des applications). Fermer Dessin MUST garder les projets. Le panneau MUST demander un stockage persistant au premier
projet. Les images importées MUST être recompressées sur l'appareil (WebP 0,90, côté ≤ 2048 et ≤ 2 × le plus grand
côté de la planche). Un import ou un mixage qui ferait dépasser 40 Mo MUST être refusé **au moment de l'import** (ou du
mixage), avant d'entrer dans le projet, avec un message (« Ce projet dépasse 40 Mo. ») ; l'historique gardé avec le
projet compte dans ces 40 Mo, mais ne fait jamais refuser un enregistrement : ses plus vieux pas tombent d'abord. Plus de place sur l'appareil MUST être dit (« Plus de place sur cet appareil : supprime un
projet. ») sans perdre le travail, gardé en mémoire ; sans IndexedDB (une fenêtre privée), Dessin MUST travailler en
mémoire seulement et le dire sur l'accueil et dans l'éditeur (« Pas de stockage sur cet appareil : télécharge ton
dessin pour le garder. »). Seul ce qui est envoyé part au serveur.

#### Scenario: Gardé application fermée
- **WHEN** Léa ferme Dessin, puis la rouvre le lendemain
- **THEN** ses projets sont là, inchangés

#### Scenario: Une image de trop
- **WHEN** Léa, dont le projet pèse 38 Mo, dépose une photo qui pèserait 3 Mo une fois recompressée
- **THEN** la photo n'entre pas dans le projet, et le message « Ce projet dépasse 40 Mo. » le dit ; rien d'autre ne
  change

#### Scenario: Le ménage des 30 jours
- **WHEN** Léa ouvre le panneau 31 jours après avoir ouvert un projet pour la dernière fois, sans ouvrir Dessin
- **THEN** ce projet et ses images sont supprimés de l'appareil

### Requirement: Enregistrement
Un projet SHALL s'enregistrer **seul** : **1 s après le dernier changement**, quand le panneau se cache ou se ferme, et
quand on ferme l'éditeur. Il n'y a **pas de bouton « Enregistrer »**. L'état de l'enregistrement MUST être montré sous
le nom du projet, en haut à gauche, lisible sur le verre : « Enregistré », « Enregistrement… », ou l'échec avec sa
raison (appareil plein, 40 Mo) et un bouton « **Réessayer** » ; sans stockage, que rien n'est gardé. Ctrl+S (Cmd+S),
l'éditeur ayant le focus, MUST enregistrer tout de suite et le confirmer par un Toast (« Projet enregistré ») ou dire
l'échec ; le navigateur ne propose pas d'enregistrer la page. Un clic sur le nom MUST le renommer (un renommage qui
échoue rend l'ancien nom et le dit). Fermer l'éditeur ne demande rien : rien n'est perdu. Si l'enregistrement échoue à
la fermeture, l'éditeur MUST rester ouvert et le dire (sa raison, puis « Fermer encore quitte sans ces changements. »),
« Réessayer » sous le nom ; fermer encore quitte et MUST le dire (« Les derniers changements ne sont pas
enregistrés. », et la raison), comme un échec quand l'éditeur s'en va seul (l'application quittée).

#### Scenario: Fermer aussitôt
- **WHEN** Léa trace un trait puis clique tout de suite sur Fermer
- **THEN** l'accueil montre le projet avec ce trait dans son aperçu

#### Scenario: Ctrl+S
- **WHEN** Léa trace un trait puis appuie aussitôt sur Ctrl+S
- **THEN** l'état passe à « Enregistré » sans attendre, et un Toast dit « Projet enregistré »

#### Scenario: Fermer sur un échec
- **WHEN** l'appareil est plein et Léa clique sur Fermer
- **THEN** l'éditeur reste ouvert ; un Toast dit « Plus de place sur cet appareil : supprime un projet. Fermer encore
  quitte sans ces changements. » ; un second Fermer revient à l'accueil et dit que les derniers changements ne sont
  pas enregistrés

#### Scenario: Un échec, puis Réessayer
- **WHEN** l'appareil est plein au moment d'enregistrer, puis Léa libère de la place et clique « Réessayer »
- **THEN** l'état disait l'échec avec sa raison ; il passe à « Enregistré »

### Requirement: Habillage de l'éditeur
L'éditeur SHALL poser son interface **par-dessus le canevas, fixée au panneau** (jamais à l'image) :
- **en haut à gauche** : le nom du projet et son état ;
- **en haut à droite** : Annuler, Rétablir, **Aide** (i), **Fermer**, à la **même hauteur** (36 px) ;
- **contre le bord gauche** : la colonne des outils principaux, puis « ⋯ » (les outils rares, ouvert vers la droite) ;
  l'outil actif est un **rond d'accent qui glisse** de l'ancien outil au nouveau (son bord avant d'abord, l'arrière
  suit avec un léger rebond) ;
- **en bas à gauche** : la barre des couleurs, **fine, à la largeur de ses boutons** (principale, secondaire, échanger,
  noir et blanc), puis, après un écart, la **barre d'options** de l'outil, qui change en fondu ; le même rond glisse
  entre ses choix ;
- **contre le bord droit** : le panneau des calques, puis les ronds : zoom (− / % / +), grille, **envoyer**.

Toutes ses commandes MUST avoir la même hauteur (36 px), les icônes des ronds **exactement centrées** (le bouton lecture
de la frise comme les autres). Aucune phrase d'explication :
des libellés et des infobulles seulement. Sur le verre, **tout MUST rester lisible**, dans les deux thèmes : un menu, un
popover, un nuancier, un panneau ou une fenêtre ouverts depuis l'habillage portent le même fond sombre que ses barres
(texte et icônes clairs), et un choix actif ou un bouton enfoncé (un outil, une option, la pelure d'oignon) est
toujours à l'**accent**, jamais un fond blanc (le ton « verre » de la bibliothèque, une seule règle). La planche MUST se centrer dans la place libre entre les outils et les
calques, ce qui la dépasse sous un voile. Les menus et le nuancier s'ouvrent depuis leur bouton, le tiroir des calques
monte, les deux couleurs se croisent à l'échange ; sous « réduire les animations », rien ne bouge et le rond saute.
Un menu ou un popover de l'habillage MUST flotter **au-dessus de toute l'habillage** (la frise et les barres comprises),
jamais caché dessous ni rogné, à toute taille de panneau (360 px, panneau bas), la frise ouverte ou non.

#### Scenario: Le menu « Plus d'outils » en thème clair
- **WHEN** Léa, en thème clair, ouvre « ⋯ » dans la colonne des outils
- **THEN** le menu a le fond sombre des barres, ses libellés, icônes et raccourcis clairs ; l'outil actif y est coché
  à l'accent

#### Scenario: Le menu « Plus d'outils » avec la frise
- **WHEN** Léa, sur une animation (la frise ouverte), ouvre « ⋯ » dans la colonne des outils, y compris à 360 px ou
  dans un panneau bas
- **THEN** le menu est entièrement visible au-dessus de la frise et chaque entrée se choisit

#### Scenario: Changer d'outil
- **WHEN** Léa est sur Sélection et appuie sur B
- **THEN** le rond d'accent glisse de Sélection à Pinceau et la barre d'options montre celles du pinceau

### Requirement: Éditeur dans un panneau étroit ou bas
À **360 px** de large, tout SHALL rester, en plus serré : la barre d'options passe au-dessus des couleurs sur une seule
ligne, les réglages secondaires d'un outil vont derrière un « ⋯ » ; les calques deviennent une pastille « Calques 7/10 » qui ouvre un tiroir. Dans un **panneau bas**
(moins de 460 px de haut), les calques MUST être aussi une pastille, la colonne d'outils se resserrer, et la frise
d'une animation devenir une réglette. Rien ne MUST déborder horizontalement.

#### Scenario: À 360 px
- **WHEN** Léa ouvre un projet dans un panneau de 360 px
- **THEN** les outils, les couleurs, la pastille « Calques » et les ronds sont visibles, sans débordement horizontal

### Requirement: Vue : zoom et déplacement
La **molette** et le **pincement** SHALL zoomer la planche autour du pointeur ; **Espace** maintenu + glisser (ou
l'outil Main, H) MUST déplacer la vue sans rien bouger ; la Loupe (Z : clic zoome, Alt + clic dézoome), le rond du zoom
(−, %, +), Ctrl+0 (ajuster) et Ctrl+1 (100 %) MUST aussi la régler.

#### Scenario: Espace + glisser
- **WHEN** Léa, sur l'outil Sélection, maintient Espace et glisse sur une forme
- **THEN** la vue se déplace, la forme reste où elle est

### Requirement: Calques
Chaque élément SHALL être un calque : image, forme, vecteur, texte, **encre** (les traits), **animation**, **zone
floue** ; **10 calques au plus**. Le panneau des calques MUST montrer une ligne par calque : une poignée pour
réordonner (glisser, ou Alt+↑ / ↓), l'aperçu avec l'icône de son genre, le nom, un détail (« 4 traits »,
« Vecteur », « gommé », « 24 images », la plage où il est visible), l'œil, le verrou, « ⋯ ». Un clic (ou un clic sur la
planche) choisit un calque, dans la liste des calques, Ctrl + clic en ajoute ou en retire un, Maj + clic choisit tous les calques de la liste entre le dernier choisi et celui-là (Ctrl + Maj : ils s'ajoutent aux calques déjà choisis) ; sur la planche, Maj + clic en ajoute toujours un ; double-clic ou F2 renomme. Le « ⋯ » d'un calque MUST offrir
« Mixer » (plusieurs calques choisis, Ctrl+E), la rangée **Combiner** (vecteurs seulement), « Pixelliser »,
« Débloquer les proportions » / « Bloquer les proportions » (une image), Dupliquer (Ctrl+D), Monter, Descendre,
Renommer, Supprimer (Suppr) ; dans une animation, « Visible sur la sélection » et « Mixer dans l'animation ». Au
**11e calque**, aucun calque ne MUST être ajouté et un court message, près des outils, dit « 10 calques au plus (10/10) » avec
« Mixer… » (les calques du genre de celui qu'on voulait ajouter, choisis) et « Fermer ».

#### Scenario: Le 11e calque
- **WHEN** un projet a 10 calques et Léa dessine un rectangle
- **THEN** aucun rectangle n'est ajouté, le message « 10 calques au plus (10/10) » apparaît avec « Mixer… »

### Requirement: Sélection et transformation
L'outil **Sélection** (V) SHALL choisir, déplacer, tourner (la poignée au-dessus ; Maj : par pas de 15°) et
redimensionner un ou plusieurs calques ; une image garde ses proportions tant qu'elles sont bloquées (le défaut), un
vecteur non. Les flèches déplacent d'1 px, Maj + flèche de 10 px. Un calque verrouillé ne MUST pas bouger.

#### Scenario: Tourner par pas
- **WHEN** Léa tourne une forme par sa poignée en maintenant Maj
- **THEN** l'angle avance par pas de 15°

### Requirement: Formes
L'outil **Formes** (U ; R, O, L, Maj+L) SHALL dessiner, dans cet ordre, un rectangle, une ellipse, un **triangle**, un
polygone (de 3 à 12 côtés), une étoile, un **cœur**, une **bulle** (de bande dessinée, sa pointe en bas à gauche), une
ligne ou une flèche, un calque par forme, l'intérieur à la **couleur principale**, le contour à la **secondaire** ;
Maj : proportions gardées (carré, cercle, cœur…), angle par 15° ; Alt : depuis le centre. Le triangle et la bulle
remplissent leur boîte (le polygone est régulier). Ses options : le genre, l'épaisseur du contour, les coins (rectangle,
bulle), le nombre de côtés ou de branches. Une forme reste paramétrique jusqu'à la première retouche de ses points
(elle devient alors un vecteur dont l'outil Points montre et déplace chaque point, courbes comprises) ; elle se mixe,
se combine et s'écrit en SVG comme les autres. Pas d'autres formes : celles-ci couvrent les besoins courants d'un
dessin, d'un sticker et d'une bande dessinée.

#### Scenario: Un rectangle
- **WHEN** la principale est jaune, la secondaire bleue, et Léa trace un rectangle
- **THEN** un calque « Rectangle 1 » apparaît, rempli de jaune, bordé de bleu

#### Scenario: Un cœur qu'on retouche
- **WHEN** Léa choisit le cœur, le trace avec Maj, puis prend l'outil Points et tire le creux du haut
- **THEN** un calque « Cœur 1 » aux proportions gardées apparaît ; avec Points, il devient un vecteur dont le creux
  suit le pointeur, ses courbes gardées

### Requirement: Plume et points
La **Plume** (P) SHALL tracer un vecteur point par point : un clic fait un angle, glisser tire une courbe ; cliquer le
premier point ferme la forme ; Entrée ou double-clic la laisse ouverte ; Retour arrière retire le dernier point ;
Échap annule ; fermée, la forme est remplie de la principale (option « Remplir »), son contour à la secondaire
(épaisseur dans la barre d'options). L'outil **Points** (A) MUST déplacer chaque point d'un vecteur et ses deux poignées, avec trois types de
point (angle, lisse, symétrique) choisis dans la barre d'options ; double-clic sur un segment ajoute un point, Suppr
l'enlève. Un vecteur mixé MUST montrer tous ses points.

#### Scenario: Retoucher un point
- **WHEN** Léa, avec Points, glisse un point d'un nuage puis fait Ctrl+Z
- **THEN** le chemin suit le point, puis revient tel qu'il était

### Requirement: Pinceau et calque d'encre
Le **Pinceau** (B) SHALL tracer des traits lissés (taille 1 à 120 px, lissage, opacité), à la **couleur principale**,
dans le **calque d'encre choisi** ; sans calque d'encre choisi, le premier trait en crée un au-dessus du calque choisi.
Maj + trait MUST commencer un nouveau calque d'encre. Chaque trait MUST rester un objet dans son calque (le choisir, le
déplacer, le recolorer, le supprimer) : avec « Traits » (la barre d'options du pinceau, ou un double-clic sur un calque
d'encre avec la Sélection), un clic choisit un trait (son contour à la couleur d'accent), glisser le déplace, la couleur
principale le recolore, Suppr le supprime. Un calque d'encre compte pour un calque, quel que soit le nombre de ses
traits (500 au plus ; au-delà, un message le dit : « 500 traits au plus (500/500) »). Alt + clic prend la couleur sous
le pointeur (Maj + Alt : la secondaire).

#### Scenario: Déplacer un trait
- **WHEN** Léa double-clique un trait de « Encre 1 » avec la Sélection, le glisse, puis appuie sur Suppr
- **THEN** le trait se déplace seul, puis il est supprimé ; les autres traits restent dans « Encre 1 »

#### Scenario: Dix traits
- **WHEN** Léa trace dix traits de suite
- **THEN** ils sont tous dans « Encre 1 », qui compte pour un seul calque ; avec Maj, le onzième fait « Encre 2 »

### Requirement: Texte et polices
L'outil **Texte** (T) SHALL poser, d'un clic, un texte écrit sur place, à la **couleur secondaire** ; double-clic sur
un texte le rouvre. Ses options : la police, la taille, gras, italique, l'alignement. **Dix polices** embarquées
(libres : OFL, Apache 2.0 pour Permanent Marker), **les manuscrites en tête** : Caveat, Patrick Hand, Pacifico,
Permanent Marker, puis Inter, Lora, Playfair Display, Bebas Neue, Fredoka, JetBrains Mono ; la liste MUST montrer chaque
nom dans sa police. Les polices MUST être chargées avant de peindre.

#### Scenario: Écrire à la main
- **WHEN** Léa choisit Caveat et écrit « Bonne nuit »
- **THEN** le texte s'écrit en Caveat, à la couleur secondaire, et reste un texte modifiable

### Requirement: Gomme en masque
La **Gomme** (E) SHALL gommer sans rien perdre : elle dessine un **masque** sur le calque choisi, sinon sur celui sous
le pointeur, quel que soit son genre (image, encre, forme, vecteur, texte, animation). « Effacer » et « Restaurer »
(qui repeint ce qui était gommé) se choisissent dans la barre d'options, avec la taille et la dureté ; « Restaurer »
passé sur toute une zone gommée MUST la rendre **exactement** (aucun liseré ni voile au bord de l'ancien gommage). Le texte reste un
texte, le vecteur garde ses points. Le fond de la planche (ou le damier) apparaît là où l'on gomme. « Pixelliser »
puis « Mixer » en image cuisent le masque.

#### Scenario: Gommer un texte
- **WHEN** Léa gomme la moitié d'un texte puis le double-clique et change un mot
- **THEN** le mot change ; la partie gommée reste cachée

### Requirement: Pot, pipette, toile, zone floue
Derrière « ⋯ » de la colonne : le **Pot** (G) SHALL mettre la **couleur principale** à l'intérieur de ce qu'il
touche (forme, le morceau d'un vecteur, texte, trait ; une ligne : son trait) ou au fond de la planche quand il ne
touche rien (pas de remplissage par zone dans une image : une image ou un calque verrouillé ne prend rien ; une zone
floue laisse passer) ; la **Pipette** (I) MUST prendre la couleur affichée sous le pointeur pour la principale (Alt ou
Maj : la secondaire ; prise depuis le nuancier d'une couleur : cette couleur-là), et Alt + clic avec le Pinceau ou le
Pot fait de même ; **Toile et
format** (C) MUST changer le format et le fond (le contenu ancré au centre) ; **Flouter une zone** (K) MUST poser une
zone (rectangle ou ellipse) qui floute ou pixellise **ce qui est sous elle**, un calque réglable, non destructif ;
puis la Main (H), la Loupe (Z), « Aide et raccourcis » et « Masquer l'interface ».

#### Scenario: Flouter un visage
- **WHEN** Léa pose une zone floue sur un visage d'une photo puis déplace la photo
- **THEN** la zone floute ce qui passe sous elle ; la photo reste intacte

### Requirement: Format Libre
Le format **Libre** SHALL partir de 1024 × 768 (ou de la taille de l'image de départ) et **s'agrandir** quand le
contenu dépasse (après chaque pas, dans le même pas), jusqu'à **2048 px** de côté ; à l'export, l'image MUST être
recadrée sur le contenu (dans la planche : ce qui la dépasse reste coupé) et, au-delà de 2048, réduite en gardant le
ratio. Un format forcé ne change pas de taille.

#### Scenario: La planche grandit
- **WHEN** Léa déplace une forme au-delà du bord droit d'une planche Libre de 1024 × 768
- **THEN** la planche s'élargit pour la contenir, sans dépasser 2048

### Requirement: Grille, aimantation et repères
Le rond de la grille SHALL ouvrir un petit menu : **aucune grille**, **grille invisible** (aimantée, pas de 16 px) ou
**grille visible**, et les **repères intelligents** en marche ou à l'arrêt ; Ctrl+' MUST faire le tour des trois
réglages de la grille. Les repères MUST apparaître (en magenta) quand un calque s'aligne sur un autre ou sur la planche
(bord, centre), au déplacement comme à l'agrandissement (le bord tiré, le côté opposé reste) ; les formes et les points
dessinés s'aimantent de même. Ctrl maintenu pendant un geste MUST l'en dispenser. Le choix est gardé avec le projet.

#### Scenario: Sans aimantation
- **WHEN** la grille invisible est choisie et Léa déplace une forme en maintenant Ctrl
- **THEN** la forme suit le pointeur au pixel, sans s'aimanter

#### Scenario: Le menu de la grille
- **WHEN** Léa clique le rond de la grille et choisit « Grille visible »
- **THEN** la grille s'affiche, le rond change d'icône, et le menu se ferme

#### Scenario: Agrandir contre la grille
- **WHEN** la grille invisible est choisie et Léa tire la poignée droite d'une forme
- **THEN** le bord droit s'arrête sur un carreau, le bord gauche ne bouge pas

### Requirement: Couleurs principale et secondaire
L'éditeur SHALL tenir une couleur **principale** et une **secondaire** : la principale pour l'intérieur des formes,
le pinceau et le pot ; la secondaire pour les contours et le texte. Un clic sur l'une MUST ouvrir un nuancier (le
sélecteur 2D, 16 couleurs rapides, les 8 dernières, la pipette, le code) ; avec des calques choisis, changer la
couleur MUST les recolorer selon la même règle. Le nuancier MUST offrir « **Aucune** » (transparente), une pastille en
damier barrée d'un trait rouge, **juste à gauche de la pipette**, en haut à droite, bien visible ; elle vaut pour la
principale comme pour la secondaire, et la couleur montrée dans la barre est alors ce damier barré. Une forme ou un
vecteur tracé avec « Aucune » en principale n'a **pas d'intérieur** ; avec « Aucune » en secondaire, **pas de contour**
(les deux à la fois sont permis : la forme ne se voit plus que choisie, par son cadre) ; le pot avec « Aucune »
**vide l'intérieur** de ce qu'il touche. Le pinceau et le texte, qui ont besoin d'une encre, prennent alors l'autre
couleur (le noir si les deux sont « Aucune »). Les rendus, les envois et le SVG MUST respecter « Aucune » (pas de
`fill` ou de `stroke` peint : `none`). **X** (ou son bouton) MUST les échanger ; **D** (ou son bouton) MUST
mettre noir et blanc en gardant les couleurs d'avant, et **D encore** les rendre ; le bouton reste enfoncé tant que le
noir et blanc vient de D (infobulle « Reprendre les couleurs d'avant »). Les couleurs sont gardées avec le projet.

#### Scenario: Une forme sans intérieur
- **WHEN** Léa choisit « Aucune » en principale, garde le rouge en secondaire, et trace une ellipse
- **THEN** l'ellipse n'est qu'un contour rouge ; ce qui est dessous se voit au travers, à l'écran, en PNG et en SVG

#### Scenario: D, puis D
- **WHEN** la principale est rose, la secondaire verte, et Léa appuie sur D, puis encore sur D
- **THEN** elles passent à noir et blanc, puis reviennent à rose et vert

### Requirement: Couleur avancée et effets
Un **double-clic** sur une couleur (ou le bouton « Couleur avancée » de son nuancier) SHALL ouvrir la couleur
avancée : le code hexa avec l'opacité, et des **effets** cochés et réglés, appliqués aux calques choisis : **Ombre**
(décalage, flou, couleur), **Dégradé** (de la principale à la secondaire, angle, linéaire ou radial), **Flou**,
**Vitré** (un verre dépoli : ce qui est sous le calque, dans sa forme, est flouté et teinté de sa couleur, à l'opacité
réglée ; force du flou réglable) et **Grain** (un bruit fixe, d'intensité et de taille réglables, posé sur le calque
dans sa forme, le même à chaque rendu). Un aperçu sur damier suit le réglage ; « Appliquer » pose la couleur
et les effets en un seul pas. Un effet reste réglable sur son calque.

#### Scenario: Une ombre
- **WHEN** Léa choisit un texte, double-clique la secondaire, coche « Ombre » et règle son flou
- **THEN** le texte porte l'ombre, toujours modifiable

#### Scenario: Un rectangle vitré
- **WHEN** Léa pose un rectangle blanc à 40 % sur une photo, coche « Vitré » et règle sa force
- **THEN** la photo est floutée sous le rectangle seulement, éclaircie de blanc ; le rectangle reste une forme
  modifiable ; Mixer ou exporter cuit cet effet en pixels, et le SVG est grisé (« L'effet Vitré ne passe pas en SVG »)

### Requirement: Mixer, combiner, pixelliser
« **Mixer** » SHALL figer les calques choisis en un seul, **exactement à sa place** (position, angle, taille ; pixels
entiers pour une image) : des vecteurs, formes, textes et traits sans pixels donnent **un vecteur composé** dont chaque
morceau garde ses points et ses couleurs ; dès qu'il y a une image, une zone floue, un gommage, un effet de pixels (flou,
dégradé, vitré, grain) ou des opacités ou des effets différents, **une image** (masques, effets et opacité cuits). Les calques cachés
ne sont pas mixés ; un calque animé se mixe par « Mixer dans l'animation ». **Combiner** (union, soustraction,
intersection, exclusion) MUST faire, de vecteurs non gommés, un seul chemin aux couleurs du calque du dessus.
« **Pixelliser** » MUST faire d'un calque une image à sa place, son angle gardé et ses poignées dans son sens.

#### Scenario: Mixer sans saut
- **WHEN** Léa mixe en image une lune tournée de 30° et réduite, et une étoile
- **THEN** le calque obtenu montre les mêmes pixels au même endroit, à moins de 0,3 % près

### Requirement: Annuler et rétablir
Annuler (Ctrl+Z) et Rétablir (Ctrl+Maj+Z, Ctrl+Y) SHALL couvrir **50 pas** : chaque geste fini (relâcher, valider la
plume, quitter un texte, une option réglée, un mixage) en est un. L'historique MUST être borné en mémoire (les plus
vieux pas tombent au-delà). Les **10 derniers pas d'annulation** au moins MUST être **gardés avec le projet** (sur
l'appareil, à chaque enregistrement) : rouvrir le projet, même après avoir fermé Dessin, l'extension ou le navigateur,
permet d'annuler ces 10 pas ; Rétablir repart vide. Ces pas MUST être gardés de façon compacte (ce qui change d'un pas
à l'autre ; une image partagée par plusieurs pas n'est gardée qu'une fois, jamais copiée) et comptent dans les 40 Mo
du projet : au-delà, les plus vieux tombent. Un pas qui ne se relit pas est oublié sans rien bloquer.

#### Scenario: Le 51e pas
- **WHEN** Léa fait 51 gestes puis annule 51 fois
- **THEN** les 50 derniers sont annulés ; le premier reste

#### Scenario: Annuler après avoir fermé
- **WHEN** Léa trace 12 traits, ferme Dessin et le panneau, rouvre le projet le lendemain et annule 12 fois
- **THEN** les 10 derniers traits sont annulés, un à un ; les deux premiers restent

### Requirement: Raccourcis seulement avec le focus
Les raccourcis de Dessin SHALL agir **seulement quand Dessin a le focus**, jamais pendant qu'on écrit dans un champ
(le chat, le nom d'un calque, un texte en cours) : les outils V A P B E U T G I C K H Z ; X, D ; Espace + glisser ;
Ctrl+0, Ctrl+1, Ctrl+' ; Ctrl+Z, Ctrl+Maj+Z, Ctrl+D, Suppr, Ctrl+E, F2 ; Échap (désélectionne, quitte l'outil en
cours) ; ? et F1 (l'aide) ; dans une animation, Entrée (lire), « , » et « . » (image d'avant, d'après).

#### Scenario: Écrire « bonne » dans le chat
- **WHEN** Léa a Dessin ouvert et écrit « bonne » dans le champ du chat du volet
- **THEN** aucun outil de Dessin ne change

### Requirement: Aide
Le rond **Aide** (i), juste à gauche de Fermer, ainsi que ? , F1 et « ⋯ » → « Aide et raccourcis », SHALL ouvrir la
documentation dans **la fenêtre des règles des jeux de cartes** (`RulesModal`, `RulesSection`) : le principe, chaque
outil (ses gestes avancés), des **exemples dessinés** (les trois types de point, Mixer avant et après, les quatre
façons de combiner, la gomme et son masque, la plage d'une animation), les couleurs, les calques et la grille,
l'animation, l'export, puis les raccourcis (la liste vient du registre des outils et des commandes de l'éditeur). Elle
MUST ne montrer que les outils et les parties du profil, et l'ouverture par « ⋯ » MUST se placer sur les raccourcis.

#### Scenario: Les raccourcis
- **WHEN** Léa appuie sur F1
- **THEN** l'aide s'ouvre ; « ⋯ » → « Aide et raccourcis » l'ouvre sur les raccourcis

### Requirement: Animation : la frise
Un projet animé SHALL montrer la **frise** au bas du canevas, sur toute la largeur, les calques et les ronds au-dessus
d'elle : lecture et pause (Entrée), le compteur « 13 / 24 », les miniatures (numéro, durée) qui défilent dans **notre
ascenseur** (`ScrollArea`), la tête de lecture, la durée totale, la **pelure d'oignon** (un bouton à bascule nommé « Pelure d'oignon », son
infobulle « Pelure d'oignon : voir l'image d'avant en transparence », enfoncé à l'accent ; l'image d'avant à 30 %), et un
« ⋯ » des actions de la sélection. Un clic choisit l'image courante, **Maj + clic** une plage de la courante à
celle-là (« 8 → 20 »), sous un crochet dont les deux clés se tirent par leurs bouts, « Tout » toutes les images ;
glisser sur la frise la parcourt, la molette va d'image en image, « , » et « . » changent d'image, Début et Fin vont
aux bouts ; pendant la lecture, la sélection ne bouge pas. Dans un panneau bas, la frise se replie en lecture et
réglette. Un projet fixe MUST offrir le rond **« Animer »** (la frise et un calque animé vide ; une toile de plus de
800 px : « Réduire à 800 px » d'abord). Les actions MUST s'appliquer **à la sélection de la frise** :
« Ajouter une image » (vide, après la courante), « Dupliquer » (reprend l'image : elle part de son contenu), Supprimer
(une image reste toujours), « Durée… » (20 ms à 10 s, par pas de 10 ms) et vitesse ×0,5 / ×2, « Garder seulement la
sélection », Inverser, « Aller-retour », « Une image sur deux » (les durées additionnées). Le pinceau et la gomme sur
le calque animé MUST agir sur les images de la sélection (tamponnés, annulables). Une animation réduite à une image
redevient un projet fixe.

#### Scenario: Dupliquer pour animer
- **WHEN** Léa dessine un bonhomme sur l'image 1, choisit « Dupliquer », puis dessine un bras levé sur l'image 2
- **THEN** l'image 2 montre le bonhomme et le bras ; l'image 1 est inchangée ; la pelure montre l'image 1 sous l'image 2

### Requirement: Animation : importer un GIF
Un GIF ou un WebP animé (fichier, coller, déposer, la visionneuse) SHALL devenir un **calque animé** dont la frise
prend les images et les durées (une durée de 10 ms ou moins devient 100 ms). Les limites : **800 px** de côté,
**150 images**, **20 s**, **40 mégapixels** décodés en tout (20 sur un appareil modeste). Au-delà, une fenêtre MUST
proposer, chiffré (« 212 images, 640 × 360 → 150 images, 640 × 360 »), de réduire la taille (coché), de garder une image
sur deux, ou de couper après N images, ou de n'en garder qu'une « Image fixe (la première) ». Un navigateur qui ne
décode pas les animations (sans `ImageDecoder`) MUST en importer la première image, comme une image fixe. Un second GIF importé dans un projet animé MUST être recalé sur la frise par le
temps (il boucle s'il est plus court).

#### Scenario: Un GIF trop long
- **WHEN** Léa importe un GIF de 212 images de 480 × 270
- **THEN** la fenêtre de réduction s'ouvre, chiffrée ; acceptée, le calque animé a 150 images au plus

### Requirement: Animation : plages et mixage dans les images
Dans un projet animé, « **Visible sur la sélection** » SHALL rendre un calque visible seulement sur la plage choisie
(il reste un calque modifiable ; une barre sous son nom montre sa plage, réglable par ses bouts) ; « **Mixer dans
l'animation** » MUST dessiner le calque dans les images choisies (l'image courante, la plage ou toutes), à sa place,
sous ou sur le calque animé selon l'ordre des calques, puis le retirer de la liste (une place de libre) ; Annuler le
rend. Supprimer une image qui borne une plage MUST faire glisser la borne vers l'intérieur.

#### Scenario: « LOL » sur une plage
- **WHEN** Léa choisit les images 8 → 20, pose un texte « LOL » et choisit « Visible sur la sélection »
- **THEN** « LOL » se voit sur les images 8 à 20 seulement et reste modifiable

### Requirement: Exporter et envoyer
Le rond **envoyer** SHALL ouvrir la fenêtre d'export : l'aperçu, le format, le nombre de calques, puis une carte par
sortie avec **la taille mesurée** sur le vrai rendu et la limite du serveur :
- **Envoyer dans le chat** : 800 px (150 Ko) ;
- **Ajouter aux stickers du salon** : 320 px (90 Ko), le compte (« 12/60 »), « et l'envoyer dans le chat » ;
- **Ajouter aux emoji du salon** : 128 px (24 Ko), le compte (« 41/100 »), un **nom** proposé d'après le projet
  (`[a-z0-9_]`, 2 à 24, libre dans le salon), modifiable ;
- **Télécharger** (exigence suivante).

Dans la fenêtre, **seule la colonne des sorties MUST défiler**, dans son propre ascenseur : l'aperçu ne bouge jamais
quand elle défile. Quand les colonnes s'empilent (panneau étroit), l'aperçu se réduit et reste en haut, les sorties
défilent dessous. Une animation MUST partir en **WebP animé** ; sa taille est estimée et la carte dit quand le serveur l'allégera. Un
envoi MUST utiliser les tuyaux du chat et de la Bibliothèque (leurs limites, leurs refus dits tels quels) et confirmer
par un Toast. Une sortie impossible (salon plein, pas de salon) MUST être grisée avec sa raison.

#### Scenario: Défiler la fenêtre d'export
- **WHEN** Léa, dans un panneau bas, fait défiler les sorties de la fenêtre d'export
- **THEN** seules les cartes des sorties défilent ; l'aperçu reste à sa place

#### Scenario: Ajouter un emoji
- **WHEN** Léa exporte « Bonne nuit Inès » et choisit « Ajouter aux emoji du salon »
- **THEN** le nom proposé est `bonne_nuit_ines` ; validé, l'emoji est au salon et un Toast le dit

### Requirement: Télécharger
« Télécharger » SHALL proposer **PNG** et **WebP** (la taille du format, « Libre » recadré) et **SVG seulement si tout
est vectoriel** (pas d'image, d'animation, de zone floue, ni d'effet sans équivalent SVG) ; sinon SVG est grisé avec
sa raison. Le SVG MUST garder les textes en texte, avec leur police embarquée. Pour une animation : **WebP animé**,
**APNG** (PNG animé : transparence entière, plus lourd), **GIF** (avec une barre de progression ; transparence d'un
bit, ce que le menu dit ; tramé par défaut, Floyd–Steinberg, un interrupteur « Tramage » l'enlève), et l'image
courante en « PNG (image 12) » ou « WebP (image 12) » ; jamais de SVG. Un fichier animé MUST être **vraiment animé** :
toutes ses images et leurs durées, en boucle sans fin (WebP : les blocs `ANIM` et `ANMF` ; APNG : `acTL` et `fcTL`).
Le fichier MUST porter le nom du projet. L'APNG ne part pas au serveur : c'est un téléchargement seulement (les envois
restent en WebP animé). Le choix APNG MUST être **grisé avec sa raison** (« Plus de 1000 images : l'APNG n'est pas
possible ») quand l'animation dépasse la limite des images d'un APNG, la même que celle du serveur à la lecture (une
seule constante partagée).

#### Scenario: Une animation téléchargée
- **WHEN** Léa télécharge en « WebP animé », puis en « APNG », une animation de 12 images de 100 ms
- **THEN** les deux fichiers s'animent dans le navigateur, 12 images de 100 ms en boucle

#### Scenario: Une animation trop longue pour l'APNG
- **WHEN** Léa ouvre « Télécharger » sur une animation de 1001 images
- **THEN** « APNG » est grisé avec sa raison ; WebP animé et GIF restent proposés

#### Scenario: Une photo dedans
- **WHEN** Léa ouvre « Télécharger » sur un projet avec une photo et un texte
- **THEN** PNG et WebP sont proposés ; SVG est grisé, avec « Une image ne passe pas en SVG »

### Requirement: Sortie mise en avant
Ouverte depuis une autre application avec une **sortie de retour**, Dessin SHALL mettre cette sortie **en tête** de
la fenêtre d'export, en couleur, avec son libellé (« Répondre à Léa avec ce dessin », « Remplacer l'image du
document »). La sortie MUST rester attachée au projet ouvert ainsi tant que Dessin est ouverte ; si elle échoue (le
message ou l'image n'est plus là), son message MUST être dit et les autres sorties restent.

#### Scenario: Répondre depuis la visionneuse
- **WHEN** Hugo modifie la photo de Léa ouverte par le crayon, puis choisit « Répondre à Léa avec ce dessin »
- **THEN** son dessin part dans le chat en réponse à la photo de Léa, et un Toast le dit

### Requirement: Importer, coller, déposer
Coller (Ctrl+V) ou déposer une image dans l'éditeur SHALL l'ajouter en calque, centrée, la plus grande possible dans la
planche sans déformation ; une image animée devient un calque animé (le projet devient animé). Un **SVG** MUST être
assaini puis importé en **vecteurs** (des formes et des chemins, leurs transformations, remplissages et contours),
jamais en image ; ses **textes** MUST devenir des calques de texte modifiables (leur police si elle est l'une des
polices du Dessin, sinon la plus proche par sa famille : sans empattement, avec empattement, à chasse fixe, manuscrite),
et ses **images intégrées** (`data:` en PNG, JPEG, WebP ou GIF seulement, relues et recompressées comme une image
importée) des calques d'image à leur place ; ce qui ne passe pas (une image par un lien extérieur, des motifs, des
filtres) MUST être laissé et compté (« 2 éléments ignorés »). Un fichier refusé (format inconnu, trop lourd, un projet
qui dépasserait 40 Mo) MUST être dit. Un SVG qui ferait **plus de calques que la place libre** (la limite est de 10)
n'est **pas refusé** : il est **mixé à l'import en un seul calque** — un vecteur composé quand tout est vectoriel, sinon
une image, selon les règles du mixage —, en un seul pas d'annulation, et une courte note le dit (« Ce SVG dépassait
les 10 calques : il est mixé en un seul »). Seul un projet déjà plein est refusé, comme pour toute image.

#### Scenario: Un SVG
- **WHEN** Léa dépose un logo en SVG
- **THEN** il devient un calque vecteur dont l'outil Points montre les points

#### Scenario: Un SVG de plus de 10 calques
- **WHEN** Léa dépose un SVG qui donnerait 12 calques (des images et des textes)
- **THEN** il entre en un seul calque (une image du tout), la note le dit, et un seul Annuler le retire

#### Scenario: Un SVG avec un texte et une image
- **WHEN** Léa dépose un SVG qui porte un texte en Lora et une image PNG intégrée en `data:`
- **THEN** le texte devient un calque de texte en Lora, modifiable, et l'image un calque d'image à sa place

### Requirement: Éditeur réutilisable
L'éditeur SHALL être un composant configuré par un **profil** (ses outils, ses limites — calques, côté, historique —,
ses formats, l'animation, le mixage et les booléens, les effets, les imports, la grille, l'aide), qui ne montre que
ce que son profil permet ; ses sorties sont celles de son hôte. Dessin l'utilise avec le profil complet. Une activité
pourra le monter avec un profil réduit et son propre bouton d'envoi, sans copier son code.

#### Scenario: Un profil réduit
- **WHEN** l'éditeur est monté avec un profil de trois outils (Pinceau, Gomme, Formes), sans animation ni mixage
- **THEN** la colonne montre ces trois outils, le « ⋯ » d'un calque n'offre ni « Mixer » ni « Combiner », et aucune
  frise n'apparaît
