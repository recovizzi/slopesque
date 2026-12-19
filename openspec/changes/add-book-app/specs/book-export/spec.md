## ADDED Requirements

### Requirement: Tout se fabrique dans le panneau
Tout ce qui se télécharge (le livre en HTML, l'archive site, l'EPUB, les PDF) SHALL être fabriqué **dans le panneau**,
sans rien envoyer au serveur : contrôle du livre, rendu des pages qui manquent, manifeste (fonctions pures de
`packages/book`), assemblage, enregistrement. Ce qui ne sert qu'à l'export (le lecteur en texte, le zip, l'écrivain PDF,
l'encodage des images) MUST être chargé à la demande, au premier export. Chaque fabrication MUST montrer sa progression
(« Préparation des pages (6/14)… ») et pouvoir être **annulée** ; une annulation MUST ne laisser aucun fichier
enregistré. Chaque fichier MUST être nommé par le slug du livre (`<slug>.html`, `<slug>.epub`, `<slug>-ecran.pdf`).
Spec : F-140, D-06, T-104, F-043.

#### Scenario: Télécharger hors connexion
- **WHEN** Léa a perdu la connexion au serveur et choisit « Télécharger le livre (HTML) »
- **THEN** le fichier `pipo-le-petit-nuage.html` est fabriqué et enregistré quand même

#### Scenario: Annuler
- **WHEN** Léa annule la fabrication d'un PDF à la page 20 sur 48
- **THEN** la fabrication s'arrête et aucun fichier n'est enregistré

### Requirement: Cibles de rendu par page
Chaque page SHALL être rendue par le moteur du Dessin, sans monter d'éditeur, vers l'une de ses **cibles** : **écran**
(format fini, côté long 2048 px — 3072 en HD — en WebP qualité 0,90, plus une copie de 512 px), **EPUB** (format fini ;
une couverture : la face du carton ; côté long 1600 px, ou 2048 en option, en JPEG qualité 0,90), **PDF écran** (format
fini, environ 200 dpi, en JPEG qualité 0,90), **impression** (format fini plus le fond perdu de 3 mm sur les bords haut,
bas et extérieur, à l'échelle 1:1 du document, soit 300 dpi, en JPEG qualité 0,95), **couverture** (d'un livre relié :
la surface entière, rabats compris ; d'une reliure souple — agrafé ou dos carré collé —, la couverture et la quatrième
sont rendues comme des pages, vers les mêmes cibles qu'une page) et **miniature** (256 px, en WebP qualité 0,80). Les textures de l'écran n'ont pas de fond perdu. Le
bord extérieur du fond perdu MUST dépendre de la place de la page (gauche ou droite). La tranche et les gardes MUST être
rendues de la même façon, depuis de petits documents construits par des fonctions pures. Les repères d'édition,
sélections et poignées MUST ne jamais apparaître dans un rendu. Chaque page est une image fixe : un livre n'a pas
d'animation. Un livre agrafé n'a pas de tranche : aucun document ni aucune image de tranche n'est fait ; un livre en
dos carré collé a la sienne, de la largeur de son dos (« Le dos d'un livre en dos carré collé », `book-app`), unie sous
5 mm. Les gardes d'une reliure souple MUST être rendues bord à bord, fond perdu compris.
Spec : T-090, T-091, T-152, T-153, T-154, T-156, T-252, F-191, F-069c, F-069e, F-062c.

#### Scenario: Une page de gauche pour l'imprimeur
- **WHEN** la page 6 (à gauche) d'un livre carré de 21,6 cm est rendue pour l'impression
- **THEN** l'image fait le format fini plus 3 mm en haut, en bas et à gauche, à 300 dpi

#### Scenario: Pas de repères
- **WHEN** Léa a la zone de sécurité et une sélection visibles à l'écran et télécharge le livre
- **THEN** aucune page du livre ne montre ni repère, ni cadre de sélection, ni poignée

#### Scenario: Une cible par sortie
- **WHEN** Léa télécharge le livre en HTML HD, en EPUB puis en PDF écran
- **THEN** le HTML porte des pages WebP de 3072 px, l'EPUB des JPEG de 1600 px, le PDF écran des JPEG d'environ 200 dpi

### Requirement: Miniatures sans gêner l'édition
Les miniatures SHALL être faites **quand on quitte une page**, en basse priorité, jamais à chaque pas d'édition.
Spec : T-156.

#### Scenario: Dessiner sans miniature
- **WHEN** Léa trace vingt traits sur la page 3 sans la quitter
- **THEN** aucune miniature n'est refaite ; elle l'est une fois quand Léa passe à la page 4

### Requirement: Cache des rendus par empreinte
L'empreinte d'un rendu SHALL être le SHA-256 du document canonique de la page, des fichiers qu'elle emploie, de la
version du moteur de rendu et de la cible. Une page dont l'empreinte n'a pas changé MUST ne jamais être rendue de
nouveau : le rendu est repris du cache en mémoire ou du cache sur l'appareil. Seul le panneau qui tient le verrou du
livre MUST écrire dans le cache sur l'appareil (un panneau en lecture seule le lit sans l'écrire).
Spec : T-150, T-137.

#### Scenario: Un seul changement
- **WHEN** Léa change la page 5 d'un livre de 24 pages déjà téléchargé, puis le télécharge de nouveau
- **THEN** seule la page 5 est rendue de nouveau

#### Scenario: Après un redémarrage
- **WHEN** Léa ferme le navigateur, le rouvre et télécharge le même livre sans changement
- **THEN** aucune page n'est rendue de nouveau

### Requirement: Une seule file de rendu
Les rendus SHALL passer par **une seule file** : un seul rendu à la fois, la page visible dans l'aperçu en premier ; un
rendu dont la page change avant la fin MUST être abandonné et refait sur la nouvelle version.
Spec : T-155.

#### Scenario: Priorité à la page visible
- **WHEN** l'export d'un PDF rend les pages dans l'ordre et Léa ouvre l'aperçu sur la planche 10–11 encore périmée
- **THEN** les pages 10 et 11 passent avant la suite de l'export

#### Scenario: Une page changée en cours de rendu
- **WHEN** Léa change la page 7 pendant qu'elle est rendue
- **THEN** ce rendu est abandonné et la page 7 est rendue dans sa nouvelle version

### Requirement: Le lecteur construit une fois, puis assemblé
Le lecteur SHALL être construit **une seule fois**, au build de son paquet, en un script **IIFE classique** (pas de
`type="module"`) ; un export MUST seulement **assembler** ce script, le manifeste et les fichiers du livre dans un
gabarit pur (`bookPage`, mode `inline` pour le fichier unique, mode `files` pour l'archive site), sans aucun outil de
construction à l'exécution. Le livre téléchargé MUST emporter le lecteur de la version de l'extension qui l'a
fabriqué, figé.
Spec : D-07, T-170, F-141.

#### Scenario: Assembler en quelques secondes
- **WHEN** Léa télécharge un livre de 24 pages dont les rendus sont déjà en cache
- **THEN** le fichier est prêt en quelques secondes, sans rien construire d'autre que la page

### Requirement: Le livre en un seul fichier HTML
« Télécharger le livre (HTML) » SHALL donner **un seul fichier** `<slug>.html` qui contient tout : le lecteur, le
manifeste, les textures et les sons en `data:`, la police de l'interface du lecteur (une seule, latine, 30 Ko au plus).
Il MUST s'ouvrir par double-clic, **hors ligne**, en `file://`, dans un navigateur récent, sans Slopesque ni extension,
et MUST ne faire **aucune requête réseau** (ni CDN, ni police distante). Les textures en `data:` MUST être décodées sans
`fetch` (base64 → octets → `Blob` → image). Les polices des pages MUST ne pas être embarquées (leur texte est déjà dans
les images). Un son du livre choisi comme bruit de page (round r4) y est **une fois**, parmi les sons ; le froissement
intégré vient du lecteur. La suite e2e `book` complète (lancée à la demande dans la CI et dans la porte locale avant
chaque release, « Les tests de bout en bout dans la CI ») MUST vérifier ce fichier dans **Chromium et Firefox** :
ouverture hors ligne sans aucune requête, couverture rendue, une page qui tourne, sons décodés.
Spec : F-140, F-141, F-144, F-179, T-162, T-170, T-171, T-175.

#### Scenario: Réseau coupé
- **WHEN** le test e2e ouvre le fichier unique en `file://` dans Chromium, réseau coupé
- **THEN** le canvas rend la couverture, une page tourne, et aucune requête n'est partie

#### Scenario: Le même fichier dans Firefox
- **WHEN** la suite `book` complète ouvre le fichier qu'elle a téléchargé en `file://` dans Firefox, réseau coupé
- **THEN** aucune requête n'est partie, la couverture est rendue, une page tourne et les sons sont décodés

#### Scenario: Chez la grand-mère
- **WHEN** Hugo reçoit le fichier par courriel et l'ouvre par double-clic sur un ordinateur sans extension
- **THEN** le livre arrive, se lit, et ses sons jouent après son premier clic

### Requirement: Taille annoncée et alerte
La sortie HTML SHALL annoncer la **taille estimée** du fichier avant de le fabriquer, sons et encodage base64 compris.
Au-delà de **30 Mo**, une note MUST prévenir (« 42 Mo : lourd à envoyer par courriel. ») et proposer « Réduire la
définition des textures ».
Spec : F-143, T-173.

#### Scenario: Un livre lourd
- **WHEN** Léa ouvre la sortie HTML d'un livre estimé à 42 Mo
- **THEN** la note « 42 Mo : lourd à envoyer par courriel. » s'affiche avec « Réduire la définition des textures »

#### Scenario: Un livre léger
- **WHEN** le livre est estimé à 9,5 Mo
- **THEN** la taille est montrée sans alerte

### Requirement: Fabriqué par morceaux et enregistré
Un fichier téléchargé SHALL être assemblé en un `Blob` **fait de morceaux**, jamais en une chaîne géante, et enregistré
par `lib/save-file.ts` (un lien de téléchargement), sans sélecteur de fichier.
Spec : T-176.

#### Scenario: Un fichier de 30 Mo
- **WHEN** Léa télécharge un livre de 30 Mo depuis le panneau
- **THEN** le navigateur enregistre le fichier entier, et le panneau reste utilisable pendant la fabrication

### Requirement: Archive site
L'option « Archive site web » SHALL donner `<slug>-site.zip` : le même livre en dossier statique (le lecteur, un
`index.html` du même gabarit en mode `files`, le manifeste, `textures/` et les sons en fichiers séparés), à héberger
soi-même. Tous ses chemins MUST être relatifs, pour marcher à la racine d'un domaine ou dans un sous-dossier. Elle MUST
être servie par un serveur web : la page lit son manifeste par `fetch`, que Chrome refuse depuis le disque (`file://`) ;
la sortie MUST le dire (pour ouvrir le livre depuis le disque, le HTML en un fichier).
Spec : F-142, F-179, T-172, T-191.

#### Scenario: Héberger dans un sous-dossier
- **WHEN** Léa dépose le contenu de l'archive dans un sous-dossier de son propre site
- **THEN** le livre s'y lit, ses textures chargées depuis `textures/`

#### Scenario: L'archive dit qu'elle s'héberge
- **WHEN** Léa ouvre l'option « Archive site web »
- **THEN** la sortie dit que l'archive se dépose sur un site, et que le HTML en un fichier s'ouvre depuis le disque

### Requirement: En-tête de la page et empreinte de construction
La page d'un livre téléchargé SHALL porter dans son en-tête le titre, la description, les balises Open Graph et une
icône tirée de la couverture, l'icône et l'image d'aperçu en `data:`. Le livre MUST porter une **empreinte de
construction** déterministe : l'empreinte MUST être le SHA-256 du manifeste canonique **sans** son bloc `build` (ni
date, ni empreinte, ni version de l'extension) et de la version du lecteur — la reliure, dans le manifeste, en fait
partie : changer de reliure change l'empreinte ; la date de construction MUST être écrite à
côté, hors de l'empreinte. Le même livre avec la même version du lecteur MUST donc donner la même empreinte.
Spec : T-174, F-136.

#### Scenario: Deux exports le même livre, deux jours de suite
- **WHEN** Léa télécharge le même livre lundi puis mardi, sans rien changer, avec la même version
- **THEN** les deux fichiers portent la même empreinte et des dates de construction différentes ; une page changée
  change l'empreinte

#### Scenario: Deux fois le même livre
- **WHEN** Léa télécharge deux fois le même livre sans rien changer
- **THEN** les deux fichiers portent la même empreinte de construction

### Requirement: EPUB à mise en page fixe
« Livre numérique (EPUB) » SHALL donner un **EPUB 3 à mise en page fixe** (`<slug>.epub`) : une page EPUB par page du
livre, couverture et quatrième comprises, **et une par garde** (round r6, décision 103), chacune déclarée à gauche ou à
droite selon sa vraie place, pour que les applications montrent les planches comme le livre : la couverture seule à
droite, la garde de devant à gauche face à la page 1, 2 | 3, …, la dernière page à gauche face à la garde de fin, la
quatrième seule à gauche. Une garde est rendue comme dans les planches du PDF écran (sa face visible, au format fini,
posée sur son papier) ; une table des matières minimale
(couverture, début, « Fin » qui mène à la quatrième) ; les métadonnées (titre, auteur, **langue du livre**, date,
identifiant `urn:x-mph:<identifiant du livre>`) ; l'image de couverture déclarée, la face du carton de la couverture
(d'une reliure souple : sa page de couverture, au format fini). L'EPUB ne dit pas la reliure : seule l'image de
couverture change. Le
fichier `mimetype` MUST être le premier, non compressé. Chaque page MUST être son image en pleine taille, **toujours en
JPEG qualité 90** (chaque page est rendue posée sur son papier : jamais de transparence, jamais de PNG), **1600 px** de
côté long par défaut (2048 en option).
Spec : F-180, F-181, T-250, T-251, T-252.

#### Scenario: Les planches sur une tablette
- **WHEN** Max ouvre l'EPUB d'un livre de 24 pages dans Apple Books, tablette en paysage
- **THEN** il voit les planches telles que dans le livre, chaque page à sa place, la page 1 face à la garde de devant
  et la dernière page face à la garde de fin

#### Scenario: Les gardes dans l'EPUB
- **WHEN** le test lit l'épine de l'EPUB d'un livre de n pages intérieures, relié, agrafé ou en dos carré collé
- **THEN** elle compte n + 4 pages : couverture (droite), garde de devant (gauche), pages 1 à n en alternance à
  partir de la droite, garde de fin (droite), quatrième (gauche) ; chaque garde est une image JPEG avec son texte
  vide

#### Scenario: La structure
- **WHEN** le test ouvre le zip de l'EPUB
- **THEN** la première entrée est `mimetype`, non compressée, et chaque page de l'épine porte `page-spread-left` ou
  `page-spread-right` selon sa place

#### Scenario: Des images JPEG
- **WHEN** le test lit le document du paquet de l'EPUB
- **THEN** chaque image de page est un `.jpg` déclaré `image/jpeg`, celle de la couverture `cover-image`, aucune
  `image/png`

### Requirement: Texte de l'EPUB pour l'accessibilité
Le texte de chaque page SHALL être présent dans sa page EPUB, **invisible à l'écran**, échappé, pour les lecteurs
d'écran et la recherche. Il MUST venir des calques texte et texte riche de la page.
Spec : F-183, T-251, T-158b.

#### Scenario: Rechercher un mot
- **WHEN** Max cherche « nuage » dans l'EPUB de « Pipo le petit nuage »
- **THEN** l'application trouve les pages où le mot est écrit, sans que le texte se voie en double

### Requirement: Sons dans l'EPUB
Les sons du livre SHALL être **inclus dans l'EPUB** en MP3 déclarés dans le manifeste du paquet. Sur chaque page qui
porte une ambiance ou un bruitage, un **petit bouton lecture** discret, dans le coin bas extérieur, hors de la zone de
sécurité (à 0,85 × la marge du bord, 12 mm au plus), MUST jouer le son de cette page (en boucle pour une ambiance), sans
lecture automatique ; la frise des ambiances n'est pas reproduite. Le bouton MUST n'apparaître que si l'application de
lecture exécute JavaScript (sans script, rien ne s'affiche). Ce bouton MUST n'exister que dans l'EPUB. L'EPUB n'a pas de bruit de page, intégré ou choisi (round r4) ; un son
choisi comme bruit de page et posé aussi sur une page y garde le bouton de cette page.
Spec : F-185, F-179, T-255.

#### Scenario: La forêt dans Apple Books
- **WHEN** Max touche le petit bouton lecture de la page 2, qui porte « Forêt »
- **THEN** « Forêt » joue en boucle ; rien ne jouait avant son geste

#### Scenario: Une page sans son
- **WHEN** la page 3 ne porte aucun son
- **THEN** elle n'a pas de bouton lecture

### Requirement: Liseuses annoncées et note Kindle
La sortie EPUB SHALL annoncer les applications qui lisent la mise en page fixe : **Apple Books, Kobo, Google Play
Livres**. Pour Kindle, aucun fichier propre n'est fabriqué : une note MUST dire « Kindle ne lit pas ce format : utilise
le PDF écran. » et l'aide MUST montrer la voie de Kindle Create (import du PDF écran).
Spec : F-182, T-254.

#### Scenario: La note Kindle
- **WHEN** Léa ouvre la sortie EPUB
- **THEN** elle voit les trois applications annoncées et la note « Kindle ne lit pas ce format : utilise le PDF écran. »

### Requirement: EPUB validé dans la CI
Les EPUB des livres de fixture SHALL passer **EPUBCheck sans erreur** dans la CI, dans son propre job, l'outil
téléchargé en une version et une empreinte figées (et gardé en cache par sa version). En local, `pnpm check` MUST
sauter ce pas avec un message clair quand Java manque.
Spec : T-253.

#### Scenario: Sans Java en local
- **WHEN** un développeur lance `pnpm check` sur une machine sans Java
- **THEN** la validation EPUB est sautée avec un message qui le dit, et le reste passe

#### Scenario: Un EPUB invalide
- **WHEN** un changement casse la déclaration de l'image de couverture
- **THEN** la CI échoue sur l'erreur d'EPUBCheck

### Requirement: Écrivain PDF en flux
Les PDF SHALL être écrits par un **écrivain PDF à nous**, pur et sans DOM, dans `packages/book/src/pdf/` (sous-chemin
`@slopesque/book/pdf`, importé à la demande par `features/book/export/`, qui rend les pages, les encode en JPEG et les
lui passe une à une) : une image par page,
posée à pleine page, la page à sa taille exacte en points. Il MUST écrire **en flux** vers des morceaux de `Blob` : une
page rendue, encodée en JPEG, écrite puis libérée avant la suivante, pour tenir dans la mémoire du panneau. La
fabrication MUST montrer sa progression et rester annulable. Les PDF ne contiennent aucun son.
Spec : F-190, D-14, T-260, T-264, F-179.

#### Scenario: Un livre de 48 pages
- **WHEN** Léa fabrique le PDF imprimeur d'un livre de 48 pages
- **THEN** la progression avance page par page et la mémoire du panneau ne garde jamais plus d'une page en grand

### Requirement: PDF écran
Le **PDF écran** SHALL avoir une page PDF par page du livre, couverture et quatrième comprises, au format fini, images
autour de 200 dpi, léger, pour lire ou partager (une couverture : la face de son carton ; d'une reliure souple, sa
page). L'option « planches » MUST mettre les planches du livre ouvert sur des pages PDF : la couverture seule, la page 1 face à la garde, 2 | 3, …, la
dernière page face à la garde, la quatrième seule, soit **n/2 + 3** pages PDF pour n pages intérieures.
Spec : F-191.

#### Scenario: En planches
- **WHEN** Léa choisit le PDF écran avec « planches » pour un livre de 24 pages
- **THEN** le PDF a 15 pages : les planches comme le livre ouvert, la couverture seule au début et la quatrième seule à
  la fin

### Requirement: PDF imprimeur et ses boîtes
Le **PDF imprimeur** (pages intérieures) SHALL avoir une page PDF par page, à 300 dpi à la taille d'impression, avec le
**fond perdu de 3 mm** en haut, en bas et au bord extérieur (côté reliure, la page s'arrête au format fini : le relieur
n'y coupe pas), en JPEG qualité 95. Ses boîtes MUST être justes : `TrimBox` = format fini, `BleedBox` = format fini et
fond perdu (égale à la `TrimBox` côté reliure), `MediaBox` = le tout plus la marge des traits de coupe ; les traits de
coupe, en option, MUST être dessinés hors du fond perdu. Un test MUST relire le PDF (par `pdf-lib`, dépendance de test)
et vérifier `MediaBox ⊇ BleedBox ⊇ TrimBox` et leurs dimensions au 1/100 mm.
Spec : F-192, T-261.

#### Scenario: Les boîtes d'un livre carré
- **WHEN** le test relit le PDF imprimeur d'un livre carré de 21,6 cm
- **THEN** chaque page a une `TrimBox` de 21,6 × 21,6 cm et une `BleedBox` plus grande de 3 mm en haut, en bas et au
  bord extérieur, confondue avec la `TrimBox` côté reliure (à gauche pour une page de droite)

### Requirement: Rapport d'impression avant le PDF imprimeur
Avant de fabriquer le PDF imprimeur, la sortie SHALL montrer le **rapport complet du contrôle d'impression** (« 2 pages
à vérifier ») ; un clic sur une alerte MUST ouvrir la page et choisir l'élément en cause. Le rapport MUST ne rien
bloquer. Si le livre est en profil de marges **Écran**, il MUST rappeler que les marges sont réduites et proposer de
vérifier avec le profil Impression : « Vérifier avec le profil Impression » montre le rapport calculé avec ses marges,
sans rien changer au livre. Une page qui ne se relit pas MUST être dite (« 1 page n'a pas pu être contrôlée. »), jamais
comptée sans alerte. Le rapport MUST commencer par les **lignes du livre** (« Contrôle d'impression »,
`book-app`) : agrafé, des pages intérieures qui ne sont pas un multiple de 4 (avec « Ajouter 2 pages ») et un livre
trop épais pour être agrafé (avec « Passer en dos carré collé ») ; dos carré collé, moins de 32 pages. C'est le seul
endroit, avec le rapport du PDF couverture (le même, montré avant de le fabriquer), où ces conseils se montrent ; ils
s'ignorent (round r2b, Q7-04 A).
Spec : F-192, F-097, F-097b, F-097c, F-098, F-065b.

#### Scenario: Deux pages à vérifier
- **WHEN** Léa choisit le PDF imprimeur et que les pages 4 et 9 ont du texte dans la zone de sécurité
- **THEN** le rapport dit « 2 pages à vérifier » ; un clic sur la page 9 ouvre la page 9, l'élément choisi

#### Scenario: Fabriquer malgré tout
- **WHEN** Léa garde les alertes et confirme
- **THEN** le PDF imprimeur est fabriqué

### Requirement: PDF couverture imprimeur
Le **PDF couverture** d'un livre **relié** SHALL être un fichier à part d'une seule page : rabat, quatrième, charnière, dos, charnière,
couverture, rabat, avec des rabats de 15 mm. La largeur du dos MUST être le nombre de feuilles × l'épaisseur du papier
(0,1 mm par défaut) + 2 × l'épaisseur du carton, ces valeurs modifiables : chacune MUST se ramener dans sa plage
(papier de 0,05 à 0,5 mm par feuille, au centième ; carton de 0,5 à 5 mm, au dixième) comme les autres nombres de
l'atelier, une phrase disant ce qui a changé (décision 101 g, Q9-12 g) ; les repères de pli sont en option. Il MUST
être fabriqué depuis les deux pages de couverture et la tranche. L'interface MUST dire que le gabarit est générique et
qu'il faut le vérifier avec celui de son imprimeur.
Spec : F-193, T-262.

#### Scenario: Un livre plus épais
- **WHEN** Léa passe son livre de 24 à 48 pages intérieures et refait le PDF couverture
- **THEN** le dos est plus large de 12 × l'épaisseur d'une feuille, le reste du gabarit inchangé

#### Scenario: Une épaisseur hors de sa plage
- **WHEN** Léa écrit « 0,9 » dans « Papier (mm par feuille) » et quitte le champ
- **THEN** le champ montre « 0,5 », la phrase dit « Ramené au maximum : 0,5. » et le dos se calcule avec 0,5 mm

### Requirement: PDF couverture d'un livre non relié
Le **PDF couverture** d'un livre **agrafé** SHALL être un fichier à part de **deux pages**, sans dos : la
page 1 est l'**extérieur** à plat [quatrième | couverture], la page 2 l'**intérieur** [garde de la couverture | garde
de la quatrième] (2ᵉ et 3ᵉ de couverture), la garde imprimée **bord à bord**, fond perdu compris (round r2b, Q7-01 A).
Chaque page MUST avoir une `TrimBox` de 2 × la largeur de page sur
sa hauteur et une `BleedBox` plus grande de 3 mm en haut, en bas et aux deux bords extérieurs, sans fond perdu au pli du
milieu ; un repère du pli et les traits de coupe sont en option, hors du fond perdu. Ni épaisseur de papier, ni carton,
ni largeur de dos ne se saisissent. L'interface MUST dire que le gabarit est générique (l'imprimeur gère le décalage
des feuilles d'un livre agrafé) et qu'il faut le vérifier avec celui de son imprimeur. Un test MUST relire le PDF et
vérifier ses deux pages, leurs boîtes et l'absence de dos.
Spec : F-193b, T-262, T-261.

#### Scenario: La couverture d'un livre agrafé carré
- **WHEN** le test relit le PDF couverture d'un livre carré de 21,6 cm, non relié
- **THEN** il a deux pages, chacune d'une `TrimBox` de 43,2 × 21,6 cm et d'une `BleedBox` de 43,8 × 22,2 cm ; aucune
  bande de dos au milieu

#### Scenario: Plus de pages, la même couverture
- **WHEN** Léa passe son livre non relié de 12 à 24 pages et refait le PDF couverture
- **THEN** les deux pages du PDF couverture gardent leurs dimensions : aucun dos ne s'élargit

#### Scenario: La garde bord à bord
- **WHEN** les gardes d'un livre agrafé sont une image et Léa fait le PDF couverture
- **THEN** la page 2 est couverte par l'image jusqu'au bord de sa `BleedBox`, sans bande de la couleur de l'extérieur

### Requirement: PDF couverture d'un livre en dos carré collé
Le **PDF couverture** d'un livre en **dos carré collé** SHALL être un fichier à part de **deux pages**, **avec le dos** :
la page 1 est l'**extérieur** [quatrième | dos | couverture], la page 2 l'**intérieur** [garde de la couverture | bande
de colle | garde de la quatrième]. Chaque page MUST avoir une `TrimBox` de (2 × la largeur de page + la largeur du dos)
sur la hauteur de page et une `BleedBox` plus grande de 3 mm sur les quatre bords ; des repères de pli aux deux bords du
dos et les traits de coupe sont en option, hors du fond perdu. Le dos MUST avoir la largeur de `perfectSpineMm` au papier
du champ « Papier (mm par page) » (0,06 mm par défaut, celui de l'éditeur ; de 0,03 à 0,25 mm, au centième, ramené dans
sa plage comme les autres nombres de l'atelier ; décision 76) et porter le rendu de la tranche (son texte, ou uni sous
5 mm), dessiné à la largeur de l'éditeur et centré sur le dos. La garde MUST
être imprimée bord à bord, sauf la **bande de colle** — le dos et 4,5 mm de chaque côté —, laissée **blanche** (la
colle tient mal sur l'encre). L'interface MUST dire la largeur du dos prise (« Dos : 5,4 mm pour 80 pages, papier de
0,06 mm par page ») et que le gabarit est générique, à vérifier avec celui de son imprimeur. Un test MUST relire le PDF
et vérifier ses deux pages, leurs boîtes, la largeur du dos et la bande de colle.
Spec : F-193c, F-069e, F-062c, T-262, T-261.

#### Scenario: La couverture d'un dos carré collé carré
- **WHEN** le test relit le PDF couverture d'un livre carré de 21,6 cm de 80 pages en dos carré collé
- **THEN** il a deux pages, chacune d'une `TrimBox` de 437,4 × 216 mm et d'une `BleedBox` de 443,4 × 222 mm ; le dos
  fait 5,4 mm au milieu de la page 1 ; au milieu de la page 2, une bande blanche de 14,4 mm

#### Scenario: Un livre plus épais, un dos plus large
- **WHEN** Léa passe ce livre de 80 à 100 pages et refait le PDF couverture
- **THEN** le dos fait 6,6 mm et la `TrimBox` 438,6 mm de large ; la couverture et la quatrième ne changent pas

### Requirement: Couleurs et avertissements des PDF
Les PDF SHALL être en **sRGB**, avec un profil ICC sRGB libre de diffusion déclaré comme intention de sortie
(`/GTS_PDFX`), sans se déclarer conformes à PDF/X. La sortie PDF MUST afficher, sur une ligne dépliable, que le PDF est
en couleurs RVB (l'imprimeur convertit en CMJN, les couleurs très vives peuvent ternir) et que le texte est en image à
300 dpi (net, mais ni sélectionnable ni vectoriel).
Spec : F-194, T-263.

#### Scenario: Les avertissements
- **WHEN** Léa choisit le PDF imprimeur
- **THEN** une ligne dépliable dit que le PDF est en RVB et que le texte y est en image
