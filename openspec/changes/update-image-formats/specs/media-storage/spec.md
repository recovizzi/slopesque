## MODIFIED Requirements

### Requirement: Formats d'image
Les images envoyées au serveur MUST être acceptées **quelle que soit leur taille en pixels** (le serveur refuse
seulement ce qui n'est pas une image d'un format reçu, un fichier de plus de **50 Mo**, ou plus de 100 mégapixels,
toutes les images d'une animation comptées) et stockées (RustFS, compatible S3) en **WebP**, seul format de travail
(transparence et animation gardées), dans une taille choisie selon leur **usage**, avec un **poids visé** : le serveur
MUST recompresser l'image reçue (qualité d'abord, par paliers de 10 jusqu'à 40 — d'un coup à 40 quand un essai pèse
plus du double du poids visé —, puis la taille, par paliers de 80 % au moins, plus quand le dernier essai en est loin,
six tailles au plus, en partant de la taille de l'image si elle est plus petite) jusqu'à tenir dans ce poids, sans se fier au client, et retirer les métadonnées (EXIF : lieu,
appareil), l'image tournée selon son orientation. La boucle MUST toujours rendre une image : au bout de ses paliers,
la dernière est gardée même un peu plus lourde que visé (jamais un envoi bloqué). La taille d'origine n'est jamais
gardée, ni le fichier reçu : il MUST vivre en mémoire le temps de la conversion seulement, jamais écrit sur le disque.

| Usage | Taille | Poids visé | Qualité de départ |
|---|---|---|---|
| Emoji personnalisé | 128 px au plus (côté le plus long) | 24 Ko | 80, animation gardée |
| Photo de profil | carré de 256 px, coupé au milieu | 32 Ko | 78 |
| Sticker | 320 px au plus | 90 Ko | 82, animation gardée |
| Choix de sondage | 480 px au plus | 100 Ko | 80 |
| Atout du Tarot | 360 px au plus | 80 Ko | 80 |
| Aperçu de lien | 480 px au plus | 60 Ko | 72 |
| Image du chat, affichage | 800 px au plus | 150 Ko | 80, animation gardée |
| Image du chat, grande version | 2048 px au plus | 700 Ko | 82, animation gardée |

#### Scenario: Une photo de profil
- **WHEN** un joueur choisit une photo de 4000 × 3000 (12 Mo)
- **THEN** le serveur garde un carré WebP de 256 px de moins de 32 Ko, sans ses métadonnées

#### Scenario: Une photo de 48 mégapixels dans le chat
- **WHEN** un joueur envoie en « Image » une photo de 8000 × 6000
- **THEN** le serveur garde une version d'affichage de 800 × 600 (150 Ko au plus) et une grande version de
  2048 × 1536 (700 Ko au plus), et rien d'autre

## ADDED Requirements

### Requirement: Formats reçus
Le serveur MUST reconnaître le format d'un fichier **à ses octets** (signature du fichier, jamais son nom ni le type
annoncé) et accepter : **JPEG, PNG, WebP, GIF** (animé ou non), **AVIF, TIFF, BMP** et **HEIC/HEIF** (photos
d'iPhone, décodées par le serveur). Il MUST refuser le **SVG** (pour tous les usages, emoji du salon compris : il
viendra plus tard avec le texte riche), le JPEG XL, l'ICO, le PSD, le PDF et les vidéos, en nommant le format :
« Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC. » (HEIC omis de la liste
quand il est désactivé). Un fichier d'un format accepté mais abîmé, ou d'un format inconnu, MUST garder « Ce fichier
n'est pas une image lisible. ». Le panneau MUST lire les mêmes signatures (une seule règle, partagée) et montrer le
même refus dans l'aperçu du fichier, avant tout envoi.

Le décodage du HEIC MUST pouvoir être coupé par la configuration du serveur (`IMAGES_HEIC=false`, prudence sur les
brevets HEVC ; activé par défaut) : un HEIC est alors refusé par « Les images HEIC sont désactivées sur ce serveur. ».

#### Scenario: Une photo d'iPhone
- **WHEN** un joueur envoie en « Image » une photo HEIC prise par son iPhone
- **THEN** le serveur la décode et la garde en WebP, comme une photo JPEG

#### Scenario: Un SVG
- **WHEN** un joueur dépose un fichier SVG sur le chat
- **THEN** l'aperçu dit « Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC. »
  et rien n'est envoyé

#### Scenario: HEIC désactivé
- **WHEN** le serveur tourne avec `IMAGES_HEIC=false` et un joueur envoie une photo HEIC
- **THEN** il reçoit « Les images HEIC sont désactivées sur ce serveur. »

#### Scenario: Un fichier renommé
- **WHEN** un joueur envoie un PNG renommé `photo.jpg`
- **THEN** le serveur le lit comme un PNG et l'accepte

### Requirement: Deux tailles pour l'image du chat
Une image du chat MUST être gardée en **deux versions** : la version d'**affichage** (celle du message, `src`) et une
**grande version** pour la visionneuse (`MediaView.full`, servie par `/media/<id>/full`). Une image déjà montrée à sa
taille d'origine et à sa qualité de départ par la version d'affichage (une petite image, la plupart des GIF animés)
n'a pas de grande version : `full` est alors `null`, comme pour un sticker, un emoji, une image d'aperçu de lien ou
un GIF d'un fournisseur (la visionneuse montre `src`). Les deux fichiers MUST suivre la même vie : la même empreinte
(une image envoyée deux fois réutilise les deux), la même semaine de conservation, et le même retrait (une image
retirée par son auteur, effacée par la console ou par le ménage horaire supprime ses deux fichiers).

#### Scenario: Une image retirée
- **WHEN** l'auteur retire l'image de son message, qu'aucun autre message ne montre
- **THEN** la version d'affichage et la grande version sont supprimées du stockage

#### Scenario: Une petite image
- **WHEN** un joueur envoie une image de 600 × 400
- **THEN** le serveur garde une seule version, de 600 × 400, et le message a `full: null`

### Requirement: Télécharger une image
`GET /media/<id>/download?as=webp|png|gif` MUST rendre l'image en **pièce jointe**
(`Content-Disposition: attachment; filename="slopesque-<id>.<ext>"`), dans son orientation d'origine (telle que
gardée) : `webp` la grande version telle quelle (sinon la seule version) ; `png` convertie par le serveur, pour une
image fixe ; `gif` convertie en GIF animé standard, pour une image animée. Le serveur MUST refuser (400, en clair) un
PNG d'une image animée (« Cette image est animée : télécharge-la en GIF ou en WebP. »), un GIF d'une image fixe
(« Cette image n'est pas animée : télécharge-la en PNG ou en WebP. ») et un autre format (« Format de téléchargement
inconnu : webp, png ou gif. »). Les téléchargements MUST être limités par adresse (30 par minute : « Doucement : trop
de téléchargements, attends une minute. », 429). Un GIF d'un fournisseur se télécharge chez lui :
`GifRef.original`, son lien GIF standard (`null` s'il n'en donne pas). Le nom du fichier MUST être lisible par le
panneau (`Access-Control-Expose-Headers: Content-Disposition`). Une conversion MUST être gardée quelques minutes en
mémoire (64 Mo au plus) : la même image demandée de nouveau n'est pas reconvertie. Chaque image d'un message MUST dire
si elle est animée (`MediaView.animated`, posé à la conversion ; un GIF d'un fournisseur l'est toujours) : la
visionneuse propose « GIF » ou « PNG » sans lire le fichier.

#### Scenario: Une photo en PNG
- **WHEN** la visionneuse demande `/media/<id>/download?as=png` pour une photo du chat
- **THEN** le navigateur reçoit `slopesque-<id>.png`, la grande version convertie en PNG

#### Scenario: Un GIF animé demandé en PNG
- **WHEN** on demande `?as=png` pour une image animée
- **THEN** le serveur répond 400 « Cette image est animée : télécharge-la en GIF ou en WebP. »

### Requirement: Réduction par le navigateur
Avant l'envoi, le panneau MUST réduire une **image fixe** dont le côté le plus long dépasse **4096 px** à 4096 px
(proportions et orientation gardées) et la réencoder en WebP de haute qualité (0,92 ; si le navigateur n'encode pas le
WebP : JPEG pour une photo JPEG, PNG sinon, pour garder la transparence). Il MUST envoyer tels quels une animation (GIF,
WebP animé, PNG animé : jamais réencodée), un HEIC (que Chrome et Firefox ne lisent pas : le serveur le décode), une
image de 4096 px ou moins, et toute image qu'il n'arrive pas à lire. Le serveur ne se fie pas à cette réduction : il
convertit tout ce qu'il reçoit.

Une image qui dépasse **50 Mo** (ou les dépasserait après cette réduction) MUST d'abord être **compressée sur
l'appareil** quand le navigateur la lit et qu'elle est fixe : qualité puis dimensions abaissées pas à pas jusqu'à
tenir sous 50 Mo. Seulement si c'est impossible — une animation, un HEIC ou une image que le navigateur ne lit pas, ou
encore trop lourde après le dernier pas — elle MUST être refusée pour son poids, sans rien envoyer : « Image trop
lourde (73 Mo) : elle n'a pas pu être allégée sous 50 Mo. » (le poids du fichier choisi, en Mo arrondis au-dessus) ;
dès l'aperçu quand rien ne peut l'alléger (une animation, un HEIC…), à l'envoi sinon.

#### Scenario: Une photo de 8000 px
- **WHEN** un joueur envoie une photo de 8000 × 6000
- **THEN** le panneau envoie une image WebP de 4096 × 3072, que le serveur convertit comme les autres

#### Scenario: Une image fixe de plus de 50 Mo
- **WHEN** un joueur envoie une image BMP de 3800 × 3800 (55 Mo, sans compression)
- **THEN** le panneau l'envoie en WebP de quelques Mo, à ses dimensions, et elle s'affiche chez tous

#### Scenario: Une animation trop lourde
- **WHEN** un joueur choisit un GIF animé de 73 Mo
- **THEN** l'aperçu dit « Image trop lourde (73 Mo) : elle n'a pas pu être allégée sous 50 Mo. » et rien ne part

#### Scenario: Un GIF animé géant
- **WHEN** un joueur envoie un GIF animé de 5000 px
- **THEN** le panneau l'envoie tel quel, animation intacte, et le serveur le réduit
