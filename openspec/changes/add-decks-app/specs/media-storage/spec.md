## MODIFIED Requirements

### Requirement: Formats d'image
Les images envoyées au serveur MUST être acceptées **quelle que soit leur taille en pixels** (le serveur refuse
seulement ce qui n'est pas une image d'un format reçu, un fichier de plus de **50 Mo**, ou plus de 100 mégapixels,
toutes les images d'une animation comptées) et stockées (RustFS, compatible S3) en **WebP**, seul format de travail
(transparence et animation gardées), dans une taille choisie selon leur **usage**, avec un **poids visé** : le serveur
MUST recompresser l'image reçue (qualité d'abord, par paliers de 10 jusqu'à 40 — d'un coup à 40 quand un essai pèse
plus du double du poids visé —, puis la taille, par paliers de 80 % au moins, plus quand le dernier essai en est loin,
six tailles au plus, en partant de la taille de l'image si elle est plus petite) jusqu'à tenir dans ce poids, sans se
fier au client, et retirer les métadonnées (EXIF : lieu, appareil), l'image tournée selon son orientation. La boucle
MUST toujours rendre une image : au bout de ses paliers, la dernière est gardée même un peu plus lourde que visé (jamais
un envoi bloqué). La taille d'origine n'est jamais gardée, ni le fichier reçu : il MUST vivre en mémoire le temps de la
conversion seulement, jamais écrit sur le disque.

| Usage | Taille | Poids visé | Qualité de départ |
|---|---|---|---|
| Emoji personnalisé | 128 px au plus (côté le plus long) | 24 Ko | 80, animation gardée |
| Photo de profil | carré de 256 px, coupé au milieu | 32 Ko | 78 |
| Sticker | 320 px au plus | 90 Ko | 82, animation gardée |
| Choix de sondage | 480 px au plus | 100 Ko | 80 |
| Carte (atout, dos), table | 160 px de large, à la forme exacte de la carte | 12 Ko (animée : 80 Ko) | 72, animation gardée |
| Carte, grande version | 400 px de large, à la forme exacte de la carte | 40 Ko (animée : 250 Ko) | 78, animation gardée |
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

### Requirement: Image d'une carte
Une image d'atout ou de dos (usage `card`) MUST être gardée à la **forme exacte** de la carte — l'intérieur d'un atout
(53 × 77) ou toute la carte pour un dos (60 × 84) — en deux versions : **table** (160 px de large, `/media/<id>`) et
**grande** (400 px, `/media/<id>/full`), et, pour une animation, sa **première image fixe** (160 px,
`/media/<id>/still`). Une image fixe MUST arriver déjà cadrée par le panneau (le fichier d'origine ne quitte pas
l'appareil) ; une animation MUST arriver avec son **cadre** (en fractions de l'image, donné avec le ticket d'envoi) :
le serveur coupe chacune de ses images, la réduit, et garde au plus **64 images** et **8 secondes**. Une animation
envoyée deux fois avec le même cadre MUST être la même image ; avec un autre cadre, une autre. Une image de carte MUST
vivre tant qu'une création la montre, puis **6 heures** de plus (une donne en cours la garde), avant le ménage horaire.

#### Scenario: Une photo d'atout
- **WHEN** Léa cadre une photo de 4000 × 3000 pour l'atout 7 et l'enregistre
- **THEN** le panneau envoie le cadre en 400 × 581, et le serveur garde 160 × 232 (12 Ko au plus) et 400 × 581 (40 Ko
  au plus), rien d'autre

#### Scenario: Un GIF de dos
- **WHEN** Tom envoie un GIF de 600 × 400, 120 images en 12 s, cadré à gauche, pour un dos
- **THEN** le serveur garde un WebP animé de 160 × 224 et un de 400 × 560, coupés au cadre, de 64 images au plus et
  8 s au plus, et leur première image fixe de 160 × 224
