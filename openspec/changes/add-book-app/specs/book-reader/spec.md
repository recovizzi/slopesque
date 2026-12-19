## ADDED Requirements

### Requirement: Un seul moteur pour le lecteur et l'aperçu
Le livre en 3D SHALL être affiché par **un seul moteur**, le paquet `@slopesque/book-reader` : du TypeScript sans React,
sur three.js (WebGL 2), qui importe de `@slopesque/book` des fonctions pures (préréglage validé, frise et file des sons,
géométrie, identifiants de la page) ; Zod, qui valide le préréglage, n'entre que dans la sortie ESM, jamais dans le
lecteur autonome. Il MUST avoir deux sorties construites depuis le même code : une sortie **ESM** pour l'application
(aperçu, animation d'accueil, `?book-lab`) et une sortie **IIFE** pour le livre téléchargé et le livre publié. Dans
l'application, le canvas MUST être rendu par React (`features/book/preview/`) et donné au moteur, qui ne construit aucun
élément de la page de Slopesque. Tout ce que le lecteur sait faire (tourner, zoomer, faire pivoter le livre fermé, son
et volume) MUST marcher de la même façon dans l'aperçu de l'application. Le moteur MUST n'utiliser ni `eval`, ni
WebAssembly, ni worker `blob:` ; un worker éventuel est un fichier du paquet.
Spec : D-01, D-02, F-103, F-150, F-178, T-108, T-109.

#### Scenario: Le même livre dans l'aperçu et dans le fichier
- **WHEN** Léa ouvre l'aperçu de « Pipo le petit nuage » dans l'application, puis le fichier `pipo-le-petit-nuage.html`
  téléchargé
- **THEN** les deux montrent le même livre, avec les mêmes gestes, le même cadrage et le même fond

#### Scenario: La politique de sécurité du panneau
- **WHEN** l'aperçu s'ouvre dans le panneau, dont la politique n'admet que `script-src 'self' 'wasm-unsafe-eval'`
- **THEN** le moteur démarre sans aucune erreur de politique dans la console, dans Chrome comme dans Firefox

### Requirement: Chargement du moteur en trois niveaux
Le moteur SHALL se charger en trois niveaux : (1) le morceau de l'application, à son ouverture, **sans** three.js ; (2)
le moteur, importé à la **première** animation d'accueil ou au premier aperçu, puis gardé (rendu en pause pendant
l'édition) ; (3) ce qui ne sert qu'à l'export, chargé à la demande. Le démarrage du panneau MUST ne charger rien de
l'application. L'entrée du moteur (avec ce qu'elle importe : three.js par morceaux choisis et `@slopesque/book`) et le
lecteur autonome MUST tenir chacun dans un **budget de poids** de 250 000 octets gzip, vérifié par la construction du
moteur (`packages/book-reader`), qui échoue au-delà, et le morceau d'entrée du panneau MUST rester inchangé (vérifié par
le `lint` du web). Le lecteur autonome et le morceau du moteur qui porte three.js MUST garder la **mention de licence
MIT de three.js** (ses commentaires de licence, et aucun autre commentaire), vérifiée par la même construction.
Spec : T-103, T-104, T-107, F-103b.

#### Scenario: Ouvrir l'atelier ne charge pas la 3D
- **WHEN** Léa ouvre « Ma Petite Histoire », animation d'accueil coupée, et choisit un livre
- **THEN** l'atelier s'affiche et aucun code de three.js n'a été chargé

#### Scenario: Le moteur gardé pour l'aller-retour
- **WHEN** Léa ouvre l'aperçu par `Ctrl+Entrée`, revient à l'atelier, puis rouvre l'aperçu
- **THEN** le moteur n'est pas rechargé : le livre réapparaît sur la planche quittée, ses textures déjà là

#### Scenario: Un moteur trop lourd
- **WHEN** un changement fait passer le morceau du moteur au-delà de son budget
- **THEN** la construction du moteur échoue en nommant le morceau, sa taille et le budget

#### Scenario: La licence de three.js gardée
- **WHEN** le moteur est construit
- **THEN** `reader.iife.js` et le morceau du moteur contiennent la mention « Copyright … Three.js Authors » et
  « SPDX-License-Identifier: MIT », sinon la construction échoue

### Requirement: WebGL 2 dans le panneau et budget de mémoire
Le moteur SHALL rendre en **WebGL 2** dans le cadre du panneau de l'extension (Chrome et Firefox), avec le budget de
textures d'un appareil mobile (**128 Mo**), parce que le processeur graphique est partagé avec la page du site. Ailleurs
(livre téléchargé ou publié), il MUST garder 256 Mo au plus en qualité haute et 128 Mo sur un mobile.
Spec : T-105, T-092.

#### Scenario: Un livre de 48 pages dans le panneau
- **WHEN** Hugo feuillette de bout en bout l'aperçu d'un livre de 48 pages dans le panneau
- **THEN** la mémoire de textures estimée par le moteur ne dépasse jamais 128 Mo

### Requirement: Contexte graphique libéré et perte de contexte
Le moteur SHALL libérer son contexte WebGL (`WEBGL_lose_context` et `dispose` de ses textures) quand on quitte
l'application ou que le panneau se décharge. Pendant l'édition, il MUST rester chargé, rendu en pause. Une perte de
contexte MUST être rattrapée : le livre est reconstruit depuis les textures gardées en mémoire, ou un message le dit ;
jamais un écran figé sans explication.
Spec : T-106, F-103b.

#### Scenario: Quitter l'application
- **WHEN** Léa passe de « Ma Petite Histoire » à Dessin
- **THEN** le contexte WebGL du livre est libéré et ses textures avec

#### Scenario: Contexte perdu pendant la lecture
- **WHEN** le navigateur retire le contexte WebGL pendant que Max lit la planche 4–5
- **THEN** le livre se reconstruit sur la planche 4–5 dès que le contexte revient

### Requirement: Lecture du manifeste
Le lecteur SHALL lire le livre dans son **manifeste** (titre, auteur, langue, format, **reliure**, textures, texte,
présentation, sons, préréglage résolu, empreinte de construction). Le manifeste est en version 2 et porte la reliure
(`binding` : `hardcover`, ou `stapled` et `perfectBound` avec leur finition). Le lecteur MUST lire les versions de sa
plage `[min, max]`, aujourd'hui `[2, 2]`, dans leur forme actuelle seulement (book-storage, « Les formes lues des
fichiers ») : une version hors de la plage, une reliure d'un autre nom, un préréglage sans l'un de ses groupes
MUST être refusés (« Manifeste incomplet : … »), sans valeur inventée. Il MUST reconnaître seul son mode : textures en `data:` (fichier unique) ou
chemins de fichiers (archive site, livre publié). Le contrat de la page est fixe : le manifeste dans `<script
type="application/json" id="mph-manifest">`, les identifiants des éléments de la page partagés par le gabarit et le
lecteur (`@slopesque/book/page-ids`). Tout texte du livre (titre, auteur, texte d'accessibilité) MUST être posé par
`textContent`, jamais interprété comme du HTML.
Spec : T-172, T-192, T-193, D-17.

#### Scenario: Un manifeste d'une forme de développement
- **WHEN** Hugo ouvre un livre téléchargé dont le manifeste est en version 1, ou dont la reliure dit `softcover`
- **THEN** le lecteur ne montre pas le livre et dit pourquoi ; il ne le lit pas relié par défaut

#### Scenario: Un titre piégé
- **WHEN** le titre d'un livre est `<img src=x onerror=alert(1)>`
- **THEN** le lecteur affiche ces caractères tels quels et aucun script ne s'exécute

#### Scenario: Les deux modes
- **WHEN** le même livre est ouvert en fichier unique puis depuis son archive site
- **THEN** le premier décode ses textures depuis les `data:`, le second les charge depuis `textures/`, sans réglage

### Requirement: Géométrie du livre
Le moteur SHALL construire un livre à l'échelle (1 unité = 1 cm), au format du livre (carré, portrait, paysage). Un
livre **relié** a deux plats rigides aux coins arrondis, **plus grands que les pages** (débord en haut, en bas et côté gouttière), une
charnière creusée le long du dos, une tranche qui relie les plats et porte le titre, des feuilles subdivisées à deux
faces, deux **blocs de pages** dont l'épaisseur suit le nombre de feuilles de chaque côté, et une ombre de contact
au sol. La largeur de la tranche MUST croître avec le nombre de feuilles. Une feuille au repos MUST être posée sur
son bloc ; pendant un tournage, sa base MUST passer de la hauteur du bloc droit à celle du bloc gauche, les blocs
changeant d'épaisseur à la fin du tournage (150 ms) — sauf un bloc sur lequel plus aucune feuille ne repose : il MUST
NOT être dessiné dès le début du tournage, pour que la **garde** se montre sous la page qui la quitte comme une page
sous une page, sans apparition (round r5, R5-01) ; les pages sont centrées verticalement sur le carton. La scène MUST
compter ces objets et eux seuls (pas d'ombre portée plein écran par défaut). Un livre **agrafé** MUST n'avoir ni
plats, ni débord, ni charnière, ni tranche : sa couverture et sa quatrième sont des **feuilles** de la taille d'une page
(« Couvertures souples »), les blocs de pages sont posés au sol, et le côté du dos est le pli des feuilles, tenu par
**deux agrafes** (« Les agrafes du livre agrafé » ; round r2b, Q7-03 B) ; la feuille de couverture **s'enroule autour
de ce pli** : vu de dos, le pli porte la matière et la couleur de la couverture, pas le blanc du papier (round r3,
R3-08). Un livre en **dos carré collé** MUST avoir les
mêmes feuilles de couverture souples, sans plats ni débord, autour d'un **dos plat collé** de la largeur de
`perfectSpineMm` (`@slopesque/book`) qui porte la texture de sa tranche ; son bloc est collé au dos : ses pages
s'ouvrent un peu moins à plat près de la gouttière qu'en agrafé, sans agrafes. Chaque face de page est une **image
fixe** : un livre n'a pas d'animation dans ses pages.
Spec : F-157, T-005, T-005b, T-005c, T-006, T-007.

#### Scenario: Un livre plus épais
- **WHEN** Léa passe son livre de 12 à 48 pages intérieures et rouvre l'aperçu
- **THEN** la tranche est plus large et les blocs de pages plus épais, le carton dépasse toujours des pages

#### Scenario: Un livre non relié
- **WHEN** Max ouvre l'aperçu d'un livre non relié de 12 pages
- **THEN** aucune feuille ne dépasse des autres, il n'y a ni carton ni tranche, et le livre est plus mince qu'en relié

#### Scenario: Le pli d'un livre agrafé à couverture rouge
- **WHEN** Max fait pivoter jusqu'au dos un livre agrafé dont la couverture est rouge
- **THEN** le pli est rouge comme la couverture, de sa finition, et les agrafes y sont posées

#### Scenario: Un dos carré collé
- **WHEN** Max ouvre l'aperçu d'un livre de 80 pages en dos carré collé, puis le fait pivoter jusqu'au dos
- **THEN** aucune feuille ne dépasse, il n'y a pas de carton, et le dos plat de 5,4 mm montre le titre ; à 64 pages, le
  dos est uni

#### Scenario: Ouvert au milieu
- **WHEN** le livre de 24 pages est ouvert sur la planche du milieu
- **THEN** les blocs gauche et droit ont la même épaisseur

#### Scenario: Retour sur la garde
- **WHEN** Léa, sur la planche 2 d'un livre relié, agrafé ou en dos carré collé, revient sur la garde et la page 1, ou
  tourne la dernière page vers la garde de fin puis revient
- **THEN** la garde se montre sous la page à mesure que celle-ci se soulève, avec son ombre, et ne change pas quand la
  page se pose : rien ne la couvre que la page qui tourne, et sa texture reste la même, en pleine définition

### Requirement: Les agrafes du livre agrafé
Un livre **agrafé** SHALL avoir **deux agrafes métalliques** au pli, à environ ¼ et ¾ de sa hauteur (round r2b, Q7-03
B, « pour ajouter simplement un côté réaliste ») : leur dos visible au milieu du livre ouvert (sur la planche centrale,
le long du pli) et leurs pattes visibles sur le dos du livre fermé. Une géométrie fine et légère (un fil plié), un métal
au léger reflet, ombrée ; leurs valeurs (nombre, positions, longueur, section, couleur, brillance) dans un groupe
`staples` du préréglage, réglées dans `?book-lab`. Le relié et
le dos carré collé MUST NOT en avoir. Les agrafes MUST NOT changer la couleur de ce qui les entoure (round r3, R3-08 ;
Rémi : une couleur grise autour d'elles « comme si la couleur de l'agrafe se répercutait sur la lumière et les
ombres ») : leur ombre de contact est un assombrissement étroit de la surface, jamais une couleur, et ni leur matière
ni leur reflet ne passent dans la lumière, l'occlusion ou la texture de la feuille. Un test d'image en mode test MUST le
vérifier sur le dos du livre fermé (les couvertures de test et l'exemple du Lab) : hors de l'empreinte des agrafes et
d'une marge d'un fil, l'image avec agrafes et l'image sans agrafes diffèrent d'un ΔE2000 moyen d'au plus 1, et le pli
reste à un ΔE2000 moyen d'au plus 6 de la couleur du bord de la couverture (valeurs par défaut, à confirmer par le
développement). Les agrafes MUST être **dans la scène pendant toute la lecture**, posées d'avance (round r4, R4-01 ;
Rémi : elles « produisent un effet d'apparition » une fois la page passée et disparaissent « dès qu'on tient une
page ») : aucune bascule de leur visibilité selon la planche, la prise ou le tournage ; seul ce qui les couvre
vraiment les cache (par la profondeur, ou progressivement avec la feuille qui les couvre), jamais d'une image à
l'autre. Un test en mode test MUST mesurer l'aire visible des agrafes à chaque image de tournages scriptés qui
arrivent à la planche du milieu et qui en partent (et d'une prise tenue puis relâchée) : elle ne saute jamais (valeur
par défaut, à confirmer par le développement).
Spec : T-005d, T-005e, T-005f, F-104.

#### Scenario: La planche du milieu
- **WHEN** Max ouvre un livre agrafé de 16 pages sur la planche 8–9
- **THEN** deux agrafes se voient le long du pli, à un quart et aux trois quarts de la hauteur

#### Scenario: Le dos du livre fermé
- **WHEN** Max fait pivoter le livre agrafé fermé jusqu'à voir son pli
- **THEN** les deux agrafes y sont visibles ; un livre relié ou en dos carré collé n'en montre aucune

#### Scenario: Tourner vers la planche du milieu
- **WHEN** Max tourne lentement la page qui découvre la planche du milieu d'un livre agrafé, puis reprend cette page
  et la ramène
- **THEN** les agrafes se découvrent peu à peu sous la feuille qui se lève et se recouvrent de même : elles ne
  surgissent ni ne disparaissent d'un coup, ni quand la page se pose, ni quand il la prend

#### Scenario: Aucun halo autour des agrafes
- **WHEN** le test rend en mode test le dos fermé du livre agrafé de l'exemple du Lab, avec puis sans agrafes
- **THEN** hors des agrafes et d'une marge d'un fil, les deux images ne diffèrent pas (ΔE2000 moyen ≤ 1) : aucun gris
  autour des agrafes

### Requirement: Matériaux et lumière
Le moteur SHALL rendre la couverture d'un livre relié **plus brillante** que les pages (effet pelliculé, léger grain de
carton généré, reflet qui se déplace quand le livre pivote) ; celle d'une reliure souple selon sa **finition** : «
Impression », un léger brillant d'impression (un vernis faible, un reflet discret) ; « Papier », mate, du grain du papier
des pages, sans reflet (valeurs du préréglage) ; des pages mates, des gardes et des chants mats, sous une lumière générée
par le code (aucun fichier d'environnement embarqué). Il MUST dessiner dans le shader : l'ombre de la page qui tourne
sur la page du dessous, l'ombre du côté creux de la courbure, et une ombre de gouttière près de la reliure — des ombres
**douces et naturelles**, celles d'un vrai livre, sans artefact (round r1). Les pages MUST rester **nettes et sans
grain**, ouvertes comme fermées. Les couleurs MUST rester fidèles à celles de l'atelier (textures et sortie en sRGB, tone
mapping réglable, `Neutral` par défaut) : une page de couleurs connues, rendue en mode test, MUST rester à un écart
**ΔE2000 moyen ≤ 6** des couleurs du document (Q6-12 C, réponse de Rémi du 2026-12-16), vérifié par un test, pour les
trois reliures.
Spec : T-010, T-011, T-011b, T-012, T-013, T-014, T-015, T-016, T-017, T-018, T-133.

#### Scenario: Le reflet de la couverture
- **WHEN** Max fait pivoter le livre fermé de 40°
- **THEN** un reflet glisse sur la couverture et jamais sur les pages

#### Scenario: Fidélité des couleurs
- **WHEN** la page de fixture aux couleurs connues est rendue en mode test, éclairage neutre
- **THEN** l'écart ΔE2000 moyen entre les couleurs lues et celles du document est d'au plus 6 ; au-delà, le test échoue

### Requirement: Page courbée là où on la prend
Une page SHALL se courber de façon réaliste et suivre le doigt, la souris ou le stylet **là où on l'a prise** : prise
au coin haut, le pli part en diagonale ; au milieu du bord, il est vertical ; au coin bas, en diagonale inverse. La
colonne de la reliure MUST ne jamais bouger, et la feuille MUST ne jamais s'étirer : chaque ligne de sa grille garde sa
longueur à 1 % près. La page MUST se soulever en arche pendant le tournage, et se poser à plat net à la fin. Une feuille
qui revient de gauche à droite MUST suivre le même calcul, par symétrie. Le geste MUST être **lisse** (round r1, retours
de Rémi du 2026-12-16) :
- une page ne se **prend** que dans sa **moitié extérieure** (de la moitié de sa largeur au bord libre) ; appuyer puis
  glisser plus près de la reliure ne plie rien (un clic court y reste un clic) ; prise, la page est tenue par son bord
  libre à la hauteur de la main, l'écart entre la main et le bord gardé (aucun saut au départ) ;
- une **zone morte** autour du point de prise : la page ne bouge qu'au-delà d'une distance de ce point, et seulement
  **vers le côté où elle tourne** — tirer vers l'extérieur ne plie rien ; le mouvement part du bord de la zone morte,
  sans saut ;
- aucun **saut** : un petit mouvement du pointeur autour du point de prise ne fait jamais bondir la page, qui suit le
  pointeur en douceur, et le pli reste **courbe**, jamais anguleux, jusqu'à l'atterrissage.
Les valeurs viennent du préréglage, réglables dans `?book-lab` et réglées ensuite avec Rémi : zone morte 4 % de la
largeur (`curl.deadZone`), suivi amorti de 70 ms (`curl.followMs`), prise à partir de la moitié (`curl.grabZone`
0,5) ; le pli garde son rayon entier dès le premier millimètre (la feuille s'enroule sur le cylindre).
Spec : F-153, T-020, T-021, T-022, T-032, T-034, T-045, T-046.

#### Scenario: Prise au coin haut
- **WHEN** Max attrape la page de droite par son coin haut et glisse vers la gauche jusqu'au milieu
- **THEN** le pli est en diagonale, la page se soulève, son bord de reliure ne bouge pas

#### Scenario: Prise près de la reliure
- **WHEN** Max appuie sur la page de droite au quart de sa largeur depuis la reliure et glisse vers la gauche
- **THEN** la page ne se plie pas

#### Scenario: Trembler autour du point de prise
- **WHEN** Max prend la page par son coin haut et bouge le pointeur de quelques pixels dans tous les sens autour du point
- **THEN** la page ne bouge pas ; tirée ensuite vers la gauche, elle se plie en douceur, sans saut ni angle

#### Scenario: Tirer vers l'extérieur
- **WHEN** Max prend la page de droite par son bord et tire vers la droite, hors du livre
- **THEN** aucun pli n'apparaît

#### Scenario: Pas d'étirement
- **WHEN** le test pousse le pointeur bien au-delà du bord de la page, dans toutes les directions
- **THEN** aucune ligne de la grille de la feuille ne change de longueur de plus de 1 %

### Requirement: Deux copies équivalentes de la courbure
La déformation d'une page SHALL exister en **deux copies équivalentes** : une dans le shader de sommets (gardant
l'éclairage physique du matériau) et une en TypeScript pur, qui sert à placer l'ombre portée, à trouver le point de la
page sous le pointeur et aux tests. Un test MUST comparer les deux copies sur une grille de points et de paramètres, à
1e-3 cm près. Une feuille au repos MUST court-circuiter la déformation. Le recto et le verso MUST être deux textures du
même matériau, le verso en miroir.
Spec : D-04, T-030, T-031, T-033, T-035.

#### Scenario: Les deux copies d'accord
- **WHEN** le test calcule la même prise et le même pointeur sur le GPU et en TypeScript
- **THEN** chaque sommet diffère de moins de 1e-3 cm

#### Scenario: Recto et verso
- **WHEN** la page 3 tourne à moitié
- **THEN** on voit la page 3 sur sa face avant et la page 4 au dos, chacune dans le bon sens

### Requirement: Couvertures rigides
Les couvertures d'un livre **relié** SHALL ne **jamais se courber** : elles pivotent d'un bloc autour de la charnière. L'image de la surface
de couverture MUST être plaquée sur la face du carton et **se replier** sur ses trois chants et sur la bande de rabat
visible à l'intérieur, la charnière marquée d'une légère rainure. Les **faces intérieures** des plats (gardes et
rabats) MUST NOT être cachées pendant un tournage, et les textures des plats MUST NOT être libérées ni rechargées tant
que le livre est ouvert dans le lecteur : ni saut de couleur sur la partie visible, ni image qui réapparaît au retour sur
la couverture (round r1).
Spec : T-024, T-025, T-026.

#### Scenario: Tourner la première page
- **WHEN** Max tourne la page 1, puis revient sur la couverture
- **THEN** l'intérieur de la couverture reste visible et de la même couleur pendant tout le tournage, et l'image de la
  couverture est là aussitôt, sans rechargement

#### Scenario: Ouvrir la couverture par son coin
- **WHEN** Max tire le coin haut de la couverture vers la gauche
- **THEN** la couverture pivote à plat autour de la charnière, sans pli, et son rabat se voit à l'intérieur

### Requirement: Couvertures souples
La couverture et la quatrième d'une reliure **souple** (agrafé ou dos carré collé) SHALL être des feuilles qui **se
courbent comme les pages**, par
le même modèle de pli et les mêmes gestes (prise dans la moitié extérieure, zone morte, lissage, clic, clavier, survol
d'un coin), un peu plus lourdes qu'une page (l'épaisseur et la raideur de la feuille de couverture dans le préréglage),
sans pivot rigide, sans carton ni rabat. Leurs quatre faces (couverture, intérieur de la couverture, intérieur de la
quatrième, quatrième) MUST rester affichées pendant un tournage et leurs textures gardées en pleine définition tant que
le livre est ouvert (comme les plats d'un livre relié). Leurs faces intérieures MUST montrer la **garde** sur **toute**
la face, bord à bord, sans bande ni liseré de l'extérieur rabattu (round r2b, Q7-01 A). En dos carré collé, la
couverture tourne autour du bord du dos, la feuille pliée à la charnière. La tourner MUST faire le bruit de page comme une
page.
Spec : T-024b, T-024c, T-026, T-092, F-174, F-062c.

#### Scenario: Ouvrir une couverture souple par son coin
- **WHEN** Max tire le coin haut de la couverture d'un livre non relié vers la gauche
- **THEN** la couverture se plie là où il la tient, comme une page, et l'intérieur de la couverture apparaît, la garde
  jusqu'à ses bords

#### Scenario: Une prise près du pli
- **WHEN** Max appuie sur la moitié intérieure de la couverture souple et glisse
- **THEN** rien ne se plie ; un clic court l'ouvre

### Requirement: Tourner au clic, au clavier, au relâcher et au survol
Un clic ou un tap court sur la moitié droite du livre SHALL tourner la page suivante, sur la moitié gauche la page
précédente ; les flèches du clavier MUST faire de même. Un tournage automatique MUST simuler une prise au bord (ou au
coin haut, selon le préréglage) et durer 900 ms. Au relâcher d'un glisser, la page MUST finir de tourner si elle a passé
la moitié ou si le geste allait assez vite vers la gauche, sinon revenir, en gardant l'élan du geste. Feuilleter vite
MUST mettre au plus 3 feuilles en mouvement à la fois, les tournages suivants accélérés. Sur un ordinateur, survoler un
coin libre MUST soulever légèrement la page, et la quitter la reposer.
Spec : F-154, T-023, T-036, T-037, T-038, T-039.

#### Scenario: Relâcher avant la moitié
- **WHEN** Max tire la page de droite jusqu'au tiers, lentement, puis relâche
- **THEN** la page revient se poser à droite

#### Scenario: Un geste vif
- **WHEN** Max lance la page vers la gauche d'un geste rapide et relâche au quart
- **THEN** la page finit de tourner

#### Scenario: Feuilleter au clavier
- **WHEN** Hugo appuie cinq fois de suite très vite sur la flèche droite
- **THEN** jamais plus de 3 feuilles ne bougent ensemble, et le livre finit cinq planches plus loin

### Requirement: Fin du tournage et gouttière tenue
La fin d'un tournage SHALL être **continue** et **propre**, pour les trois reliures (round r3, R3-09 et R3-10 ; Rémi :
« la fin de la rotation de la page est appliquée brutalement », « le centre entre deux pages après la rotation a pendant
quelques instants pas de centre ») : la pose de repos d'une feuille MUST être la dernière image de son tournage (le
passage au repos et le changement d'épaisseur des blocs ne déplacent aucun sommet de plus que le pas d'une image ; la
levée près de la gouttière du dos carré collé vaut pour la feuille qui tourne comme pour celles au repos) ; la fin MUST
être une **pose amortie**, qui arrive au repos à vitesse nulle, sans saut, et finit au plus 200 ms après la durée du
tournage (valeur par défaut, à confirmer par le développement) ; la feuille qui tourne MUST rester **au-dessus** de la
pile qu'elle quitte et de celle où elle arrive, jamais sa partie intérieure sous la page du dessous ; la **gouttière**
MUST être là à chaque image, le fond jamais visible au pli. Ces règles MUST être **mesurées** sur des tournages scriptés
(clic, glisser relâché avant et après la moitié, geste vif, feuilletage rapide ; les trois reliures), échantillonnés à
chaque image du mode test : dans les tests de la géométrie, aucun sommet de la feuille qui tourne sous la surface de la
pile (distance signée ≥ −0,005 cm), le bord de reliure de chaque feuille sur la ligne du dos (≤ 0,01 cm), et à la fin
du tournage aucun déplacement d'un sommet entre deux images au-delà de deux fois la médiane des cinq images d'avant ;
dans l'e2e du Lab, aucun pixel de la colonne de la gouttière à moins d'un ΔE2000 de 3 de la couleur du fond, dans
chaque image capturée d'un tournage (seuils par défaut, à confirmer par le développement). L'effet de tournage (le pli
là où on prend la page, la levée, le suivi) ne change pas.
Spec : T-047, T-048, F-153, F-154.

#### Scenario: Après un tournage en dos carré collé
- **WHEN** Max tourne une page d'un livre en dos carré collé de 48 pages, jusqu'au bout
- **THEN** à aucune image le fond ne se voit entre les deux pages : la gouttière est là pendant le tournage, à sa fin et
  après

#### Scenario: Une fin sans saut
- **WHEN** le test échantillonne chaque image d'un tournage automatique de 900 ms, puis de la pose
- **THEN** aucune image ne déplace un sommet de la feuille de plus de deux fois la médiane des cinq images d'avant, et la
  feuille est au repos au plus 200 ms après la fin du tournage

#### Scenario: Jamais sous la page du dessous
- **WHEN** le test fait tourner une feuille prise au coin bas, relâchée au tiers puis au deux tiers, dans les trois
  reliures
- **THEN** à chaque image, chaque sommet de la feuille qui tourne est au-dessus de la pile qui la porte (distance signée
  ≥ −0,005 cm)

### Requirement: Machine à états de l'interaction
L'interaction SHALL être une **machine à états explicite** (un fichier, transitions typées, testées une à une) :
arrivée, repos, glisser, relâche, soulèvement, rotation du livre fermé, retour face, zoom, panoramique. La saisie MUST
passer par les Pointer Events seuls (souris, tactile, stylet), avec capture du pointeur pendant un glisser. La feuille
prise MUST être trouvée sur deux rectangles plats (page gauche, page droite), calculés et jamais dessinés, pas sur le
maillage déformé. Sous 6 px (souris) ou 10 px (tactile) de déplacement, un geste MUST compter comme un clic. Pendant
l'arrivée, la saisie MUST être bloquée, sauf le clic qui l'accélère.
Spec : T-040, T-041, T-042, T-044.

#### Scenario: Un petit tremblement
- **WHEN** Hugo appuie sur la page de droite, bouge de 4 px à la souris et relâche
- **THEN** c'est un clic : la page suivante tourne entière

#### Scenario: Glisser pendant l'arrivée
- **WHEN** Max essaie de tirer une page pendant que le livre arrive
- **THEN** aucune page ne bouge

### Requirement: Zoom et panoramique
On SHALL zoomer à la molette et au pincement à deux doigts, de **×1 à ×3**, centré sur le pointeur (ou le milieu du
pincement), la caméra s'approchant en douceur. Zoomé, glisser MUST déplacer la vue au lieu de tourner la page, le livre
gardant toujours au moins 40 % de l'écran. Un double-clic ou un double-tap MUST basculer entre ×1 et ×2 au point visé ;
pour le reconnaître, un clic simple attend 260 ms avant de tourner la page. Un deuxième doigt posé pendant un tournage
MUST annuler le tournage (la page revient) et passer au zoom.
Spec : F-155, F-156, T-043, T-051, T-052.

#### Scenario: Zoom à la molette
- **WHEN** Max tourne la molette vers l'avant au-dessus du nuage de la page 6
- **THEN** la vue s'approche du nuage, jamais au-delà de ×3

#### Scenario: Déplacer la vue zoomée
- **WHEN** Max, zoomé à ×2, glisse vers la gauche
- **THEN** la vue se déplace, aucune page ne tourne, et le livre reste visible

#### Scenario: Un deuxième doigt
- **WHEN** Hugo tourne une page au doigt et pose un deuxième doigt
- **THEN** la page revient se poser et le pincement zoome

### Requirement: Livre fermé : rotation et tranche
Livre fermé, sur sa couverture ou sur sa quatrième, glisser horizontalement SHALL faire **pivoter le livre** (pas la
caméra) autour de son axe vertical, sur 360°, avec inertie, dans le sens du doigt (glisser vers la droite fait venir le
dos face à soi ; Q6-06 A, confirmé par Rémi le 2026-12-16) ; glisser verticalement MUST l'incliner de ±25° au plus. On
MUST pouvoir voir la **tranche** et son titre. Relâché (inertie finie) près d'une vue sur un axe — la **couverture**, la
**tranche** ou la **quatrième** —, à **25°** au plus de cette vue (préréglage `rotation.faceSnapDeg` ; Q7-15 A, confirmé par Rémi),
le livre MUST **finir son mouvement exactement sur cette face**, en 300 ms adoucies (aussitôt sous « réduire les
animations ») ; le côté des pages, opposé à la tranche, compte aussi (Q7-15 A, confirmé par Rémi) ; recentré sur la
couverture ou la quatrième, le premier geste suivant MUST tourner ou ouvrir sans clic de
plus. Ouvrir le livre (tirer le bord droit de la couverture, ou un clic) MUST d'abord le remettre face à la caméra. Un
livre **agrafé** n'a pas de tranche : la rotation montre la couverture, le bord mince des feuilles (et ses deux
agrafes), la quatrième ; il n'y a pas de titre sur le bord, et le recentrage MUST ne se poser que sur la **couverture**
ou la **quatrième** (même seuil) ; près d'un bord, le livre reste comme il est. Un livre en **dos carré collé** a son
dos : la rotation le montre (son titre à partir de 5 mm de dos, uni en dessous) et le recentrage MUST s'y poser comme sur
la tranche d'un livre relié (round r2b).
Spec : F-157, F-157b, F-158, F-159, T-053.

#### Scenario: Voir la tranche
- **WHEN** Max glisse vers la droite sur le livre fermé jusqu'à un quart de tour et relâche
- **THEN** la tranche finit de pivoter jusqu'à faire face exactement, titre lisible, et le livre y reste

#### Scenario: Ouvrir après un tour
- **WHEN** Max fait faire au livre fermé presque un tour complet et relâche près de la couverture
- **THEN** le livre se recentre exactement sur la couverture ; tirer aussitôt le bord droit de la couverture l'ouvre, sans
  clic de plus

#### Scenario: Un livre non relié tourné
- **WHEN** Max fait pivoter un livre non relié fermé d'un quart de tour et relâche
- **THEN** il voit le bord mince des feuilles, sans titre, et le livre ne se recentre pas dessus ; relâché à 20° de la
  quatrième, il se pose exactement sur elle

#### Scenario: Le dos d'un dos carré collé
- **WHEN** Max fait pivoter d'un quart de tour un livre de 100 pages en dos carré collé fermé et relâche à 15° du dos
- **THEN** le livre se pose exactement sur son dos de 6,6 mm, titre lisible

#### Scenario: Retour face
- **WHEN** Max fait pivoter le livre fermé de 20° et relâche
- **THEN** le livre revient doucement face à la caméra

### Requirement: Cadrage en paysage et en portrait
En **paysage** (écran plus large que haut), le lecteur SHALL montrer la planche complète ; en **portrait**, une page à
la fois, la page non visée assombrie, la caméra suivant la feuille tournée vers la page de gauche, et passant de la
gauche à la droite d'une planche par un court panoramique. Le cadrage MUST faire occuper au livre ouvert (paysage) ou à
la page visée (portrait) 86 % de la dimension qui limite. Livre fermé, le cadrage MUST centrer la couverture (ou la quatrième).
Un redimensionnement ou un changement d'orientation MUST recadrer sans saut. La même règle MUST valoir dans l'aperçu du
panneau (à 360 px de large : portrait).
Spec : F-150, T-050, T-054, T-055, T-056.

#### Scenario: Un téléphone en portrait
- **WHEN** Hugo lit sur un téléphone tenu droit et tourne la page 3
- **THEN** la caméra suit la feuille et se pose sur la page 4, à gauche ; la page 5 reste assombrie jusqu'à ce qu'il
  passe à droite

#### Scenario: Le panneau étroit
- **WHEN** Léa ouvre l'aperçu dans un panneau de 360 px de large
- **THEN** l'aperçu est en portrait, une page à la fois

#### Scenario: Tourner le téléphone
- **WHEN** Hugo passe son téléphone de portrait à paysage pendant la lecture de la page 6
- **THEN** le cadrage glisse vers la planche 6–7 sans saut

### Requirement: Animation d'arrivée
À l'ouverture, le fond SHALL s'afficher tout de suite, avec une barre de progression discrète tant que les textures de
la couverture et de la première planche ne sont pas prêtes ; puis le livre MUST **arriver du haut en faisant un tour
complet** autour de son axe vertical, incliné au départ et à plat à la fin, en **3 s**, son ombre grandissant au sol et
le reflet balayant la couverture. Un clic pendant l'arrivée MUST la mener à son état final en 300 ms. Sous « réduire
les animations », le livre MUST apparaître en fondu de 400 ms. Les paramètres de l'arrivée font partie du préréglage. Un
livre à reliure souple fait la même arrivée : son tour montre la couverture, le bord des feuilles (agrafé) ou le dos
(dos carré collé) et la quatrième, son ombre au sol est plus fine, et le reflet ne balaie la couverture qu'avec la
finition « Impression ».
Spec : F-151, F-152, T-060, T-061, T-061b, T-062, T-063, T-064.

#### Scenario: Arrivée complète
- **WHEN** Hugo ouvre un livre publié dont les textures sont prêtes
- **THEN** le livre descend en faisant un tour complet et se pose à plat, fermé sur sa couverture, en 3 s

#### Scenario: Passer l'arrivée
- **WHEN** Hugo clique pendant l'arrivée
- **THEN** le livre est posé 300 ms plus tard

#### Scenario: Réduire les animations
- **WHEN** le système de Hugo demande de réduire les animations
- **THEN** le livre apparaît en fondu, sans chute ni rotation

### Requirement: Trois fonds
Le lecteur SHALL dessiner derrière le livre, dans la même scène, le fond choisi parmi trois : **Uni** (la couleur
choisie, avec sur les côtés quelques halos de lumière très doux qui dérivent lentement), **Étoilé** (bleu nuit, étoiles
qui scintillent lentement, aucune dans l'ovale derrière le livre, plus nombreuses sur les bords) et **Neige** (fond
givré, flocons brillants blancs et bleutés qui tombent **derrière** le livre à plusieurs profondeurs). Chaque fond MUST
suivre ses réglages : couleur (Uni), intensité discrète ou normale, densité (Étoilé, Neige). Sous « réduire les
animations », les fonds MUST être figés. Un fond MUST coûter 1 ms de GPU par image au plus sur un portable moyen.
Spec : F-130, F-131, F-132, F-133, F-134, T-070, T-071, T-072, T-073, T-074, T-075.

#### Scenario: Pas d'étoile derrière les pages
- **WHEN** Hugo lit un livre au fond étoilé
- **THEN** aucune étoile ne passe derrière le livre ouvert, les bords en ont davantage

#### Scenario: La neige derrière le livre
- **WHEN** le fond est Neige
- **THEN** les flocons passent derrière le livre, jamais devant les pages

#### Scenario: Fond figé
- **WHEN** le système demande de réduire les animations
- **THEN** halos, étoiles et flocons ne bougent plus

### Requirement: Options de présentation dans le lecteur
Le lecteur SHALL appliquer les options de présentation du livre : livre **fermé** (par défaut) ou **ouvert** au départ,
boutons ◀ ▶ affichés ou non, indicateur de page affiché ou non, définition des textures (standard ou HD). Les mêmes
réglages MUST produire le même lecteur dans l'aperçu de l'application, dans le fichier téléchargé et dans le livre
publié.
Spec : F-135, T-075.

#### Scenario: Ouvert au départ
- **WHEN** Léa a choisi « ouvert au départ » et Hugo ouvre le livre publié
- **THEN** après l'arrivée, le livre est ouvert sur sa première planche

#### Scenario: Sans indicateur de page
- **WHEN** l'indicateur de page est désactivé
- **THEN** le lecteur ne montre pas « 6–7 / 14 », les boutons ◀ ▶ restent s'ils sont activés

### Requirement: Commandes du lecteur
Le lecteur SHALL montrer des commandes discrètes : ◀, l'indicateur « 6–7 / 14 », ▶, plein écran, zoom − et +, son.
Sur un ordinateur, elles MUST se masquer après 3 s sans mouvement du pointeur et revenir au premier mouvement ; au
clavier, elles MUST rester visibles. Le plein écran MUST mettre le lecteur seul en plein écran (`Échap` en sort). Le
lecteur MUST n'offrir **aucune fonction d'édition** et **aucun lien « Signaler »**.
Spec : F-160, F-103, F-164.

#### Scenario: Commandes masquées
- **WHEN** Hugo lit sur un ordinateur et ne bouge plus la souris pendant 3 s
- **THEN** les commandes disparaissent ; un mouvement les fait revenir

#### Scenario: Rien d'autre
- **WHEN** Hugo ouvre un livre publié
- **THEN** il n'y voit ni outil d'édition ni lien « Signaler »

### Requirement: Post-process
Le moteur SHALL ajouter ses effets de lumière par les modules de post-process de three.js (licence MIT), dans une chaîne
par défaut **simple** (round r1, retours de Rémi du 2026-12-16) : du vivant sans détail qui détourne l'œil, sans lisser
au point de perdre le réalisme du livre. Le **bloom** MUST NOT toucher une page : une page claire, même blanche et vue
de face, n'a **aucun halo** et ses couleurs claires restent fidèles ; seuls les reflets de la couverture, les étoiles et
les flocons peuvent briller. L'anticrénelage **SMAA** et le tone mapping restent ; ce qui ne sert pas cette lecture
(vignette, grain…) quitte la chaîne par défaut ou s'adoucit, et reste réglable dans `?book-lab` (la chaîne exacte :
choisie au développement, gardée par Rémi — Q7-13 A —, affinée ensuite avec lui dans le Lab et ses préréglages). La profondeur de champ et l'occlusion ambiante MUST
rester désactivées par défaut (réglables dans `?book-lab` seulement). Le moteur MUST n'ajouter aucune bibliothèque de
post-process hors de three.js.
Spec : D-15, T-080, T-081, T-082, T-083.

#### Scenario: Le bloom sélectif
- **WHEN** le livre est fermé sur un fond étoilé, qualité haute
- **THEN** les étoiles et le reflet de la couverture brillent, le texte des pages reste net

#### Scenario: Une page blanche de face
- **WHEN** le livre est ouvert sur une planche aux pages blanches, vue de face, qualité haute
- **THEN** aucun halo ne déborde des pages, et le blanc reste blanc sans voile autour du livre

### Requirement: Textures et niveaux de détail
Les pages SHALL être des textures WebP (qualité 0,90) du format fini, sans fond perdu (une couverture : sa surface
entière), côté long **2048 px** (3072 en HD), filtrées avec mipmaps et filtrage anisotrope (4 au moins quand l'appareil
le permet). Toutes les pages MUST exister en **512 px**, chargées au démarrage ; seules la planche visible et ses
voisines (±1) MUST être en pleine définition, les autres libérées — sauf l'**habillage** du livre, gardé : les deux
faces de la couverture et de la quatrième (les plats d'un livre relié, « Couvertures rigides » ; les feuilles de
couverture d'une reliure souple, « Couvertures souples »), les **deux gardes** et la tranche ou le dos. L'habillage
MUST être envoyé au GPU **une fois** et y rester tant que le livre est ouvert dans le lecteur, à toute position, dans
toutes les reliures et à tout niveau de qualité : jamais rétrogradé en 512 px, jamais rechargé (round r4, R4-02 ; Rémi :
la garde derrière la couverture « déchargée » quand une page passe par-dessus, avec « cet effet d'apparition » au
retour). Quand le budget de mémoire ne le permet pas, une pièce de l'habillage MUST être gardée à une définition
moindre (1024 px, valeur par défaut, à confirmer par le développement) plutôt que libérée. La planche d'où l'on vient,
voisine, MUST revenir sans chargement visible. Un livre agrafé n'a pas de texture de tranche ; un livre en dos carré collé a la sienne, comme un relié. Chaque image MUST être décodée hors du fil principal
(`createImageBitmap`) et envoyée au GPU une à la fois, sans saccade. Une planche qui arrive de loin (une ancre, un
saut) MUST s'afficher d'abord en 512 px, puis en pleine définition.
Spec : T-090, T-091, T-092, T-092b, T-093.

#### Scenario: Aller loin dans le livre
- **WHEN** Hugo saute de la planche 1 à la planche 10 par l'ancre `#page-20`
- **THEN** la planche 10 s'affiche aussitôt en 512 px puis se précise ; la planche 1 n'est plus en pleine définition

#### Scenario: Revenir sur la garde
- **WHEN** Max ouvre la couverture d'un livre relié, tourne la page 1 par-dessus la garde, puis revient en arrière
- **THEN** la garde est là pendant tout le retour, en pleine définition, sans chargement ni apparition ; le compteur
  d'envois de textures du mode test n'a pas bougé ; de même pour la garde de la quatrième, en agrafé et en dos carré
  collé

#### Scenario: Aller-retour de 100 pages
- **WHEN** le test feuillette un livre de 120 pages jusqu'à la page 100 et revient
- **THEN** la mémoire de textures revient à son niveau de départ

### Requirement: Qualité adaptative et rendu à la demande
Le moteur SHALL avoir trois niveaux de qualité (haute, moyenne, basse : post-process, densité de pixels, subdivision des
feuilles, fonds simplifiés), choisis **seuls** au départ selon l'endroit et l'appareil (le panneau : moyenne ; un livre
téléchargé ou publié : haute sur un ordinateur, moyenne sur un téléphone ; les valeurs `quality` du préréglage), jamais
par l'auteur ni le lecteur (Q8-04 ⭐), seul `?book-lab` le forçant ; si le temps d'image moyen dépasse
20 ms pendant 2 s, il MUST descendre d'un niveau, sans jamais remonter seul dans la session. À **aucun** niveau, ni
planche ouverte ni pendant un tournage, le bord d'une feuille du dessous MUST NOT se voir à la gouttière au-dessus de
la page visible (round r4, R4-03 ; Rémi : des « bandes blanches sur la partie intérieure des pages, comme si celle
inférieure dépassait ») ; la correction MUST NOT changer le rendu du niveau qui était propre (comparaison avec des
captures prises avant, au bruit près). Sur un GPU très lent, le
pas d'une image MUST être plafonné à 50 ms : le mouvement ralentit au lieu de sauter. Quand rien ne bouge (fond figé,
aucune page en mouvement), la boucle de rendu MUST s'arrêter ; avec un fond animé, 30 images par seconde MUST suffire au
repos. Le rendu MUST être en pause pendant l'édition dans l'atelier. Le but : 60 images/s sur un portable moyen avec 2
feuilles en mouvement, 30 au moins sur un téléphone moyen. Dans la CI (rendu logiciel), la qualité basse MUST tenir 30
images par seconde pendant un tournage scripté dans le panneau.
Spec : T-023, T-100, T-100b, T-101, T-102, T-221, F-103b.

#### Scenario: Un appareil lent
- **WHEN** le temps d'image moyen dépasse 20 ms pendant 2 s en qualité haute
- **THEN** le moteur passe en qualité moyenne et y reste jusqu'à la fin de la session

#### Scenario: La gouttière à chaque niveau
- **WHEN** le test rend en mode test, aux niveaux haut, moyen et bas, une planche ouverte et un tournage à mi-course,
  dans les trois reliures
- **THEN** la colonne de la gouttière ne montre aucune bande plus claire que la page voisine ; les images du niveau
  qui était propre sont celles d'avant la correction

#### Scenario: Le repos sans fond animé
- **WHEN** le fond est figé et personne ne touche au livre
- **THEN** le moteur ne rend plus aucune image jusqu'au prochain geste

### Requirement: Préréglages de rendu
Tous les paramètres du moteur SHALL venir d'un **préréglage** (lumières, matériaux, post-process, courbure, caméra,
arrivée, fonds, l'aspect de la couverture souple : son poids, ses finitions « Impression » et « Papier », et les agrafes
du livre agrafé, groupe `staples`) : un préréglage global versionné dans le paquet du moteur, et une surcharge par livre gardée dans le
projet. Le manifeste d'un livre exporté ou publié MUST porter le préréglage **résolu**, pour que le lecteur montre
exactement ce que l'aperçu montrait. `?book-lab` règle ces paramètres en direct à travers la même interface. Un
préréglage ne se lit que complet, dans sa forme actuelle (aucune valeur par défaut pour une forme de développement) ;
une surcharge porte des groupes entiers, un groupe absent reste celui du préréglage global.
Spec : F-106, T-061, T-011b.

#### Scenario: Une surcharge du livre
- **WHEN** Léa a mis une couverture « mat » dans la surcharge de son livre et le télécharge
- **THEN** le lecteur du fichier montre la couverture mate, comme l'aperçu

### Requirement: Mode test déterministe et API de test
Le moteur SHALL avoir un **mode test** (`?test=1` dans le lecteur, une option du constructeur dans l'application et
`?book-lab`) : horloge virtuelle avancée par le test (`advance(ms)`), y compris celle de l'audio, graine fixe pour les
particules, densité de pixels 1, grain désactivé, tampon de dessin conservé. En mode test seulement, `window.__MPH_TEST__`
MUST exposer `goToSpread(i)`, `simulateDrag(from, to, steps)`, `setZoom(z, point)`, `getState()` et `whenIdle()` ;
hors mode test, rien n'est exposé. Les captures du moteur MUST être des **preuves visuelles** prises en mode test par la
suite e2e, comparées entre deux passes pour mesurer leur bruit, jamais des références versionnées. Le contrôle du Lab
(`?book-lab` en mode test, étapes `lab*` de la suite `book`) MUST vérifier la garde image par image, à l'aller et au
retour, devant et derrière : **par les pixels** dans une reliure (le relié : la garde lue telle qu'elle est dessinée,
puis seule) et **par la géométrie** dans les deux autres (le bloc de son côté et les feuilles au repos, tels que le
moteur les pose, sans dessin), avec un **témoin** : les blocs posés par leur ancienne règle (la feuille qui quitte la
garde encore comptée jusqu'au tassement), que le contrôle MUST voir sur la garde — par les pixels en relié, par la
géométrie en agrafé (en dos carré collé, le bloc d'une feuille de l'exemple est trop mince pour être dessiné). Les très
grandes pages (3072 px : aucune image rechargée en vue) MUST être vérifiées sur le seul livre relié, le budget des
textures ne dépendant pas de la reliure (décision 98).
Spec : T-110, T-111, T-112, T-275.

#### Scenario: Une page à moitié
- **WHEN** le test ouvre la planche 2, simule un glisser depuis le coin haut jusqu'à la moitié et avance l'horloge
- **THEN** deux captures successives de cette scène sont identiques au bruit mesuré près

#### Scenario: Le témoin de la garde
- **WHEN** le contrôle du Lab pose les blocs par leur ancienne règle, puis revient sur la garde d'un livre relié et
  d'un livre agrafé
- **THEN** il voit un bloc sur la garde (des pixels couverts en relié, le bloc dessiné en agrafé), et sans le témoin,
  rien que la page qui tourne

#### Scenario: Rien hors du mode test
- **WHEN** Hugo ouvre un livre publié sans `?test=1`
- **THEN** `window.__MPH_TEST__` n'existe pas

### Requirement: Accessibilité du lecteur
Le texte de chaque page visible SHALL être disponible aux lecteurs d'écran, dans un bloc caché mis à jour à chaque
planche (posé par `textContent`). Tout le lecteur MUST se piloter au clavier : flèches pour tourner, `+` et `−` pour
zoomer, plein écran, son (`M`), focus visible sur chaque commande. Les libellés MUST être dans la langue du livre. Sous
« réduire les animations » : pas d'arrivée animée, un tournage court, des fonds figés.
Spec : F-161, T-073.

#### Scenario: Un lecteur d'écran
- **WHEN** un lecteur d'écran lit la planche 6–7
- **THEN** il dit le texte des pages 6 et 7, puis celui des pages 8 et 9 quand la page tourne

#### Scenario: Tourner court
- **WHEN** le système demande de réduire les animations et Hugo appuie sur la flèche droite
- **THEN** la page tourne en un mouvement bref, sans arche ni rebond

### Requirement: Partager le livre publié
Le livre publié (la page qui porte sa propre adresse, `og:url`) SHALL offrir **« Partager »** : sur ordinateur dans la
barre, après le plein écran, séparé d'un trait fin, l'icône et le mot ; sous 560 px de large, un bouton rond seul
(44 px) en haut à droite, caché avec la barre. Le fichier unique téléchargé et l'archive MUST NOT l'avoir. Un appui
MUST ouvrir un menu (une feuille du bas sur téléphone, une bulle au-dessus du bouton sur ordinateur) : « Partager ce
livre », le titre et l'adresse, puis une rangée d'**icônes rondes** nommées qui **défile à l'horizontale**, avec
**d'abord « Copier le lien »**, séparé des autres par un trait (« Lien copié » ; refusé : l'adresse sélectionnée et la
phrase qui le dit), puis, dans cet ordre, WhatsApp, SMS (téléphone seulement), E-mail, Facebook, Pinterest (quand le
livre a son image d'aperçu), Telegram, X, Bluesky, Threads, et « Plus… » (le partage du système, seulement là où le
navigateur l'a). Chaque partage MUST ouvrir l'adresse de partage documentée du service (nouvel onglet sans lien de
retour, ou `mailto:` / `sms:`) avec le titre et l'adresse du livre ; rien n'est chargé d'ailleurs (ni script, ni
icône, ni police) et rien n'est envoyé avant le choix. Les icônes des marques MUST venir d'une source sous licence
claire, copiées dans le lecteur avec leur avis ; aucune marque de Slopesque. Le menu MUST se piloter au clavier (focus
dedans à l'ouverture et rendu au bouton, Échap, Tab sur chaque partage, la rangée suit le focus), se fermer d'un clic
dehors, avoir un nom pour les lecteurs d'écran (« Partager sur WhatsApp »…), suivre le thème clair ou sombre du
système, ne pas s'animer sous « réduire les animations », et tenir à 360 px. Les mots suivent la langue du livre.
Spec : round r8, décisions 111 et 113 ; l'étude `.ai-docs/apps-011/R8-PARTAGE-MENU.md`.

#### Scenario: Sur un téléphone
- **WHEN** Hugo, sur son téléphone, appuie sur le bouton rond en haut à droite
- **THEN** une feuille monte du bas avec « Copier le lien », un trait, puis WhatsApp, SMS, E-mail… qu'il fait défiler
  du doigt

#### Scenario: Copier
- **WHEN** Hugo appuie sur « Copier le lien »
- **THEN** l'adresse du livre est copiée et l'icône dit « Lien copié » un instant

#### Scenario: Le fichier téléchargé
- **WHEN** Hugo ouvre le fichier HTML unique du livre
- **THEN** il n'y a pas de bouton « Partager »

#### Scenario: Au clavier
- **WHEN** Hugo ouvre le menu au clavier puis appuie sur Échap
- **THEN** le menu se ferme et le focus revient sur « Partager »

### Requirement: Lecteur de secours sans WebGL
Sans WebGL, le lecteur SHALL passer à un **lecteur 2D** : les pages en images, un tournage simple en CSS, les mêmes
commandes, le même son, la même ancre. Ses boutons − et + (et les touches `−` et `+`) MUST faire un **zoom simple de la
double page**, de ×1 au zoom maximal du préréglage, par les mêmes pas que le lecteur 3D ; zoomée, la double page MUST se
déplacer en la faisant glisser, sans qu'aucun de ses bords ne dépasse le milieu de la vue ; revenue à ×1, elle reprend
sa place. Dans l'aperçu de l'application, MUST s'afficher « La 3D n'est pas disponible
ici : lecture en pages simples. ».
Spec : F-162.

#### Scenario: Un navigateur sans WebGL
- **WHEN** Hugo ouvre le livre dans un navigateur où WebGL est désactivé
- **THEN** il lit les pages en 2D et les tourne avec les flèches ou les boutons ◀ ▶

#### Scenario: Zoomer en 2D
- **WHEN** Hugo, dans le lecteur 2D, appuie deux fois sur + puis fait glisser la double page
- **THEN** elle grandit (×1,5625) puis suit son geste ; − deux fois la remet à sa place

### Requirement: Ancre d'une page
L'adresse du lecteur SHALL accepter une ancre `#page-N` qui ouvre le livre sur la page N (sa planche en paysage), et la
garder à jour pendant la lecture, dans le livre publié comme dans le fichier ouvert en `file://`. Une ancre hors du
livre MUST ouvrir le livre normalement.
Spec : F-163.

#### Scenario: Partager la page 7
- **WHEN** Léa envoie l'adresse du livre suivie de `#page-7` et Max l'ouvre en paysage
- **THEN** le livre arrive puis s'ouvre sur la planche 6–7

#### Scenario: Une ancre de trop
- **WHEN** Max ouvre `#page-99` sur un livre de 24 pages
- **THEN** le livre s'ouvre comme sans ancre

### Requirement: Langue du lecteur
Les mots du lecteur (une vingtaine : « Page suivante », « Son », « Plein écran », le chargement…) SHALL être dans la
**langue du livre**, français ou anglais, par un petit dictionnaire typé du paquet du moteur ; la langue de la page
(`lang`) MUST être celle du livre. L'atelier, lui, reste en français.
Spec : F-009, F-161.

#### Scenario: Un livre en anglais
- **WHEN** Léa a créé son livre en anglais et Max l'ouvre
- **THEN** la commande du son s'appelle « Sound », celle du plein écran « Full screen »

### Requirement: Le moteur audio reçoit sa sortie
Le moteur audio du lecteur SHALL **recevoir** son `AudioContext` et son nœud de sortie de son hôte : dans Slopesque,
ceux de la sortie unique du panneau (`lib/sound-output.ts`), de sorte que le volume général et « Couper le son de
Slopesque » s'appliquent au livre sans code de plus ; dans le livre publié ou téléchargé, son propre contexte et sa
`destination`. Il MUST avoir un gain général (le volume du livre) et un gain par ambiance active ; les ambiances MUST
boucler sans blanc ; les bruitages des pages proches (±2 planches) MUST être décodés à l'avance. Le volume des effets
des jeux ne s'applique pas au livre.
Spec : F-178c, T-272.

#### Scenario: Le volume général de Slopesque
- **WHEN** Léa baisse le volume général de Slopesque à 50 % pendant l'aperçu, le livre à 80 %
- **THEN** l'ambiance du livre sort à 40 %, sans réglage dans l'application

#### Scenario: Couper Slopesque
- **WHEN** Léa coupe le son de Slopesque
- **THEN** l'aperçu du livre se tait aussi

### Requirement: Le son après un premier geste
Le son du livre SHALL attendre le **premier geste** du lecteur (règle des navigateurs) : à l'ouverture,
l'icône du son MUST clignoter doucement ; le premier geste (un clic, une touche, un tournage) MUST démarrer le son de
l'endroit où l'on est. L'animation d'arrivée MUST rester silencieuse.
Spec : F-176, T-272, F-176b.

#### Scenario: Le premier clic
- **WHEN** Hugo ouvre un livre dont la couverture porte l'ambiance « Forêt », puis clique sur le livre
- **THEN** rien ne joue avant son clic ; « Forêt » monte en fondu après

### Requirement: Frise des ambiances
Une ambiance posée sur une page SHALL jouer **en boucle** de cette page jusqu'à la page qui **précède** le prochain
repère d'ambiance, ou jusqu'à la quatrième de couverture. Avant la première page qui porte une ambiance, le livre MUST rester
**silencieux**. Le passage d'une ambiance à une autre MUST se faire en **fondu enchaîné** (2 s par défaut, réglable par
livre) ; le même son sur deux portions qui se suivent MUST continuer sans redémarrer. Un repère **« Silence »** MUST
éteindre l'ambiance en cours en fondu à sa page, jusqu'au prochain repère d'ambiance.
Spec : F-173, T-274.

#### Scenario: La forêt puis la mer
- **WHEN** « Forêt » est posée page 2 et « Vagues » page 8, et Hugo lit de la page 2 à la page 9
- **THEN** « Forêt » joue en boucle des pages 2 à 7, puis passe en fondu de 2 s à « Vagues »

#### Scenario: Le silence avant
- **WHEN** la première ambiance est posée page 4 et Hugo lit la planche 2–3
- **THEN** aucune ambiance ne joue

#### Scenario: Le repère Silence
- **WHEN** « Silence » est posé page 10 sous « Forêt »
- **THEN** « Forêt » s'éteint en fondu en arrivant page 10, et rien ne joue jusqu'au prochain repère d'ambiance

### Requirement: Bruitages et atténuation
Un bruitage SHALL être joué **une seule fois**, **par-dessus** l'ambiance, sans fondu ; pendant qu'il joue, l'ambiance
MUST être atténuée de 40 % avec des rampes courtes (150 ms), puis remonter.
Spec : F-173b, T-272.

#### Scenario: La mouette sur la mer
- **WHEN** la page 6 porte le bruitage « Mouette » et l'ambiance « Vagues » joue
- **THEN** « Vagues » baisse à 60 % pendant « Mouette » puis remonte

### Requirement: File des bruitages
Les bruitages SHALL passer par une **file** : joués l'un après l'autre, le suivant au bout du précédent, **au plus 3**
en attente ; quand un quatrième arrive, le **plus ancien en attente** MUST être retiré. Un bruitage **en cours de
lecture** ou **déjà en attente** MUST être refusé (pas de répétition sur un aller-retour). La file MUST être une fonction
pure testée (`enqueueEffect`).
Spec : F-173b, T-274.

#### Scenario: Feuilleter vite
- **WHEN** Hugo feuillette vite cinq planches qui portent chacune un bruitage, A à E, pendant que A joue
- **THEN** après A, on entend C, D et E ; B a été retiré

#### Scenario: Un aller-retour
- **WHEN** le bruitage « Mouette » joue et Hugo tourne la page puis revient aussitôt à la page de la mouette
- **THEN** « Mouette » n'est pas remis dans la file

### Requirement: Sons d'une planche en paysage
En **paysage**, les sons d'une planche SHALL se déclencher quand elle devient visible, à **50 % du tournage** : le fondu
vers son ambiance MUST commencer à ce moment et, au même moment, les bruitages de ses pages MUST entrer dans la file
(page de gauche, puis de droite). Si les deux pages portent des ambiances différentes, celle de la page de **droite**
MUST jouer. Un tournage interrompu qui revient avant 50 % MUST ne rien changer. **En revenant en arrière** sur une
planche, l'ambiance MUST repasser en fondu à la sienne et ses bruitages MUST être **rejoués** (selon la file).
Spec : F-173c, F-173d, T-274.

#### Scenario: À la moitié du tournage
- **WHEN** Hugo tire la page 5 lentement vers la gauche, la planche 6–7 portant « Vagues » et « Mouette » page 6
- **THEN** au passage de la moitié, « Vagues » commence son fondu et « Mouette » entre dans la file

#### Scenario: Un tournage abandonné
- **WHEN** Hugo tire la page jusqu'à 40 % et la laisse revenir
- **THEN** l'ambiance et la file ne changent pas

#### Scenario: Deux ambiances sur une planche
- **WHEN** la page 6 porte « Forêt » et la page 7 « Pluie »
- **THEN** en paysage, la planche 6–7 joue « Pluie »

### Requirement: Sons d'une page en portrait
En **portrait**, les sons SHALL se déclencher quand la **page précise** qui les porte prend le focus (fin du tournage,
ou fin du panoramique de gauche à droite) : l'ambiance de la frise pour cette page, puis son bruitage. En revenant en
arrière, la même règle MUST s'appliquer.
Spec : F-173e, T-274.

#### Scenario: La page de gauche en portrait
- **WHEN** la page 6 porte « Forêt » et la page 7 « Pluie », et Hugo, en portrait, arrive sur la page 6
- **THEN** « Forêt » joue ; « Pluie » monte en fondu quand il passe à la page 7

### Requirement: Bruit de page
Le lecteur SHALL embarquer un **bruit de page** (un froissement de papier synthétisé, un MP3 de 3,7 Ko) que l'auteur
active par livre (désactivé par défaut). Activé, il MUST jouer à **chaque tournage**, hors de la file des bruitages et
sans l'atténuer. Le livre peut **remplacer** le froissement par un de ses sons (round r4, R4-08) : le manifeste nomme
ce son (`sound.pageTurnSoundId`, toujours écrit : l'identifiant d'un son de `sound.sounds`, ou `null` : le
froissement) ; le
lecteur MUST le décoder dès le départ, le jouer à chaque tournage à son volume relatif, **au plus ses 3 premières
secondes** (un fondu de 150 ms s'il est coupé ; Q8-03 ⭐), au plus 3 bruits de page à la fois (un 4ᵉ arrête le plus
ancien en fondu court) (valeurs par défaut, à confirmer par le développement) ; un son absent ou illisible MUST laisser
place au froissement.
Spec : F-174, F-174b.

#### Scenario: Le froissement
- **WHEN** le bruit de page est activé et Hugo tourne trois pages vite pendant qu'un bruitage joue
- **THEN** trois froissements se font entendre, et le bruitage continue

#### Scenario: Le bruit de page du livre
- **WHEN** l'auteur a choisi son son « Grincement » (5 s) comme bruit de page et Hugo tourne une page du livre téléchargé
- **THEN** les 3 premières secondes du grincement jouent, puis s'éteignent en fondu ; le froissement intégré ne joue pas

#### Scenario: Le froissement par défaut
- **WHEN** Hugo ouvre un livre dont le manifeste a `pageTurnSoundId: null` et dont le bruit de page est activé
- **THEN** le froissement intégré joue à chaque tournage

### Requirement: Sons du livre fermé
Une ambiance ou un bruitage posé sur la **couverture** (ou la **quatrième**) SHALL jouer quand le livre est fermé sur
cette face, à partir du premier geste, jamais pendant l'animation d'arrivée.
Spec : F-176b.

#### Scenario: Refermer le livre
- **WHEN** la quatrième porte le bruitage « Bonne nuit » et Hugo referme le livre sur la quatrième
- **THEN** « Bonne nuit » joue une fois

### Requirement: Commande du son
Le lecteur SHALL avoir **une** commande du son, comme le haut-parleur du lecteur de l'en-tête de Slopesque :
**survoler** l'icône du son (ou lui donner le focus au clavier) MUST dérouler la **jauge verticale du volume** du
livre ; un **clic** sur l'icône MUST **couper ou rétablir** le son ; l'icône MUST suivre l'état (barrée si coupé ou à 0,
une onde sous 50 %, deux au-dessus) ; `M` MUST couper quand le lecteur a le focus. Au toucher : un premier appui ouvre
la jauge, un appui sur l'icône jauge ouverte coupe. Il n'y a **qu'un seul réglage de volume** du livre ; son volume de
départ est celui choisi par l'auteur, et le volume choisi par le lecteur MUST être retenu par livre (`localStorage`, clé
`mph-sound:<titre>|<auteur>`, sans erreur s'il manque). Le gain suit la courbe de Slopesque : volume au carré. Tant que
le son n'a pas encore démarré (premier geste, voir « Le son après un premier geste »), le premier clic sur l'icône MUST
**lancer** le son au lieu de le couper ; ensuite, l'icône suit la règle ci-dessus. Cette commande est en DOM simple,
sans React.
Spec : F-176, F-176c.

#### Scenario: Le premier clic lance le son
- **WHEN** Hugo ouvre le livre téléchargé, voit l'icône du son clignoter et clique dessus
- **THEN** l'ambiance de la planche démarre ; un second clic la coupe

#### Scenario: Survoler puis cliquer
- **WHEN** Hugo survole l'icône du son, puis clique dessus
- **THEN** la jauge du volume s'est déroulée au survol ; le clic coupe le son et barre l'icône

#### Scenario: Au doigt
- **WHEN** Max, sur un téléphone, touche l'icône du son, puis la touche encore
- **THEN** le premier appui ouvre la jauge, le second coupe le son

#### Scenario: Le volume retenu
- **WHEN** Hugo met le volume à 30 %, ferme le livre téléchargé et le rouvre
- **THEN** le volume est à 30 %

### Requirement: Pause quand on ne regarde plus
Quand le lecteur n'est plus regardé, le son SHALL baisser en fondu puis se mettre en pause, la file des bruitages
vidée : dans le livre publié ou téléchargé, quand l'onglet passe en arrière-plan ; dans l'atelier, quand l'hôte le
demande (panneau caché, autre application). Le moteur MUST offrir à son hôte une pause et une reprise en fondu (300 ms).
Au retour dans l'onglet du livre publié ou téléchargé, le son MUST reprendre en fondu ; dans l'atelier, la reprise MUST
attendre le bouton lecture.
Spec : F-177, T-276.

#### Scenario: Un autre onglet
- **WHEN** Hugo passe à un autre onglet pendant que « Forêt » joue et qu'un bruitage attend
- **THEN** « Forêt » s'éteint en fondu, le bruitage en attente est oublié ; au retour, « Forêt » reprend en fondu

#### Scenario: Le panneau caché
- **WHEN** Léa cache le panneau pendant que l'aperçu joue
- **THEN** le son du livre s'éteint en fondu et reste en pause quand le panneau revient
