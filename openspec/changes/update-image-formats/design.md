## Context

Avant ce changement, le serveur convertissait toute image avec sharp 0.35 précompilé (libvips 8.18) : JPEG, PNG,
WebP, GIF, TIFF, AVIF et SVG décodés ; HEIC non (le libheif de sharp ne lit que l'AV1, pas le HEVC), BMP non. Une
seule sortie WebP par usage (chat : 1600 px, 450 Ko), le fichier reçu jusqu'à 200 Mo, le format jugé par sharp seul
(un SVG passait, rastérisé). Le champ du chat acceptait `image/*` et refusait au choix un fichier que Chrome ne sait
pas montrer (un HEIC, un TIFF), alors que le serveur en lisait une partie.

## Goals / Non-Goals

**Goals :** les photos d'iPhone (HEIC) ; un refus qui nomme le format ; une version d'affichage légère et une grande
version pour la visionneuse ; le téléchargement en WebP, PNG ou GIF ; moins d'octets envoyés (réduction dans le
panneau) ; coller une image.

**Non-Goals :** JPEG XL (décision du 2026-11-30 : pas maintenant) ; le SVG (plus tard, avec le texte riche) ; garder
l'original ; une sortie AVIF.

## Decisions

### 1. Le format lu dans les octets, une règle partagée

`packages/shared/src/images.ts` : `sniffImage(octets)` (signatures : JPEG, PNG et `acTL` d'un PNG animé, GIF, WebP et
le drapeau d'animation de `VP8X`, TIFF, BMP et la taille de son second en-tête, les marques ISO `ftyp` — AVIF, HEIC,
`mif1` / `msf1` —, puis les refus nommés : SVG, JPEG XL, ICO, PSD, PDF, MP4, MOV, 3GP, WebM, AVI) ; les messages
(`IMAGE_ERRORS`, `unsupportedFormat`). Le serveur décide (`media/decode.ts`, `formatOf`, appelé avant même la
recherche d'une copie : un HEIC déjà stocké est refusé quand l'interrupteur est coupé) ; le panneau montre le même
refus dans l'aperçu, avant tout envoi. Un format inconnu, ou un fichier d'un format accepté que le décodeur ne lit pas,
garde « Ce fichier n'est pas une image lisible. ». Rejeté : se fier au type annoncé (un HEIC n'a souvent aucun type
sous Windows et Linux) ou à `sharp.metadata()` seul (il faudrait décoder pour refuser).

### 2. HEIC : `libheif-js`, derrière `IMAGES_HEIC`

`libheif-js` 1.23 (libheif et libde265 compilés en WebAssembly, **LGPL-3.0**, publié en octobre 2026, sans
construction native : il tourne aussi sur l'image Alpine du serveur) ; le module est chargé au premier HEIC (≈ 80 ms).
Seule l'image principale est décodée (`is_primary`), orientation appliquée par libheif (`irot`/`imir`), en RGBA, puis
passée à sharp en pixels bruts. Rejeté : `heic-decode` (ISC) — une enveloppe de 80 lignes sur la même bibliothèque,
qui ne reconnaît pas toutes les marques et choisit la première image plutôt que la principale ; un sharp construit
avec libde265 (construction native, à refaire à chaque version). La licence LGPL s'applique à la bibliothèque, utilisée
telle quelle depuis `node_modules` : aucune contrainte sur le code du dépôt. **Brevets** : HEVC est breveté ; le
risque pour un serveur entre amis, non commercial, est jugé faible par l'utilisateur, non nul : `IMAGES_HEIC=false`
(schéma de l'environnement, `.env.example`) coupe le décodage, avec « Les images HEIC sont désactivées sur ce
serveur. » et la liste des formats du message d'erreur sans HEIC. Par défaut : activé.

### 3. BMP : `bmp-ts`

`bmp-ts` 1.2 (MIT, JavaScript pur, sans dépendance, publié en novembre 2026) : 1 à 32 bits, RLE, champs de bits.
Un BMP de 24 bits rend un alpha nul : il est lu en RGB ; un BMP de 32 bits dont tout l'alpha est nul aussi (le
quatrième octet inutilisé des BMP courants). Bon marché : ajouté.

### 4. SVG refusé partout, emoji compris

Le SVG était rastérisé pour tous les usages. Les emoji du salon n'en ont pas besoin (un PNG de 128 px suffit, et un
SVG y serait figé en 128 px de toute façon) : refusé partout, y compris pour les aperçus de lien (leur image est
alors absente, comme une image illisible).

### 5. Un seul format de travail : WebP ; deux tailles pour le chat

Les usages gardent leur table ; l'image du chat a deux versions : **affichage** 800 px, 150 Ko, qualité 80 ;
**grande** 2048 px, 700 Ko, qualité 82. Une image que la version d'affichage montre déjà entière (sa taille d'origine,
à la qualité de départ) n'a pas de grande version : un seul fichier, `MediaView.full` à `null` (la plupart des GIF, les
petites images). Clés : `chat/<sha256>.webp` et `chat/<sha256>.full.webp` ; colonnes `media.full_key`,
`media.full_bytes` et `media.animated` (migration `0006`, écrite `ADD COLUMN IF NOT EXISTS` : la base de
développement l'avait reçue en deux colonnes pendant le travail) ; le ménage (`sweep`, donc `discard` et
`media:delete`) supprime les deux clés ; `media:stats` et la place occupée comptent les deux poids.

**La boucle** (`media/convert.ts`) : la qualité baisse de 10 jusqu'à 40 (d'un coup à 40 quand un essai pèse plus du
double du poids visé), puis la taille baisse d'au moins 20 %, plus quand le dernier essai en est loin
(`√(visé / obtenu) × 0,9`, entre 50 et 80 %), six tailles au plus ; les tailles partent de celle de l'image (une
image de 480 px ne « réduit » pas de 2048 à 1638 px pour rien) ; au bout, le dernier essai est gardé. Une image fixe
est décodée **une fois** (orientée, réduite à la plus grande taille gardée, en pixels bruts) ; une animation est relue
par sharp à chaque essai, encodée avec un effort plus léger (2 au lieu de 4). Rejeté : l'ancienne boucle (qualité
recommencée à chaque taille, jusqu'à 30 encodages) — 38 s pour un GIF animé chargé.

### 6. Banc d'essai (`apps/server/scripts/bench-images.mjs`, non livré)

Images générées passées par le vrai `decode` puis `convert` ; WSL2, sharp avec un seul fil (glibc sans jemalloc :
`sharp.concurrency()` vaut 1 ; l'image Alpine du serveur en a autant que de cœurs) :

| Image reçue | Affichage | Grande version | Téléchargement |
|---|---|---|---|
| photo 48 Mpx, 8000 × 6000, JPEG 10,6 Mo | 800 × 600, q80, 83 Ko, 93 ms | 2048 × 1536, q82, 572 Ko, 413 ms | PNG 8,5 Mo, 296 ms |
| la même réduite par le panneau, 4096 × 3072, WebP 3,4 Mo | 800 × 600, 85 Ko, 68 ms | 2048 × 1536, 412 Ko, 398 ms | PNG 8,4 Mo, 269 ms |
| photo 12 Mpx, JPEG 2,7 Mo | 800 × 600, 86 Ko, 75 ms | 2048 × 1536, 405 Ko, 386 ms | PNG 8,4 Mo, 263 ms |
| capture d'écran 2560 × 1440, PNG 537 Ko | 800 × 450, 55 Ko, 65 ms | 2048 × 1152, 224 Ko, 242 ms | PNG 1 Mo, 82 ms |
| panorama 12000 × 2000, JPEG 5,3 Mo | 800 × 133, 22 Ko, 19 ms | 2048 × 341, 131 Ko, 94 ms | PNG 1,9 Mo, 55 ms |
| petite image 600 × 400 | 600 × 400, 26 Ko | aucune | PNG 629 Ko |
| bruit pur 4096 × 3072, PNG 39 Mo (le pire cas) | 800 × 600, q80, 120 Ko, 98 ms | 1622 × 1217, q40, 430 Ko, 3 essais, 1,4 s | PNG 4,6 Mo |
| GIF mème 480 × 270, 40 images | 480 × 270, q80, 45 Ko, 94 ms | aucune | GIF 166 Ko, 3,4 s |
| long GIF mème 640 × 360, 150 images | 640 × 360, q70, 125 Ko, 2 essais, 1,7 s | 640 × 360, q82, 177 Ko, 0,7 s | GIF 522 Ko, 23 s |
| GIF où tout bouge, 480 × 270, 40 images | 266 × 150, q40, 126 Ko, 4 essais, 1,3 s | 480 × 270, q82, 442 Ko, 0,5 s | GIF 1 Mo, 1,7 s |

Les « photos » sont générées plus difficiles à compresser que la plupart des vraies (trois échelles de texture et du
bruit). Lecture : 150 Ko laissent de la marge à une photo en 800 px (≈ 85 Ko) et au pire cas (120 Ko au premier
essai) ; 700 Ko gardent une photo de 48 Mpx en 2048 px à la qualité 82 du premier coup (572 Ko), le bruit pur
seul descend en taille. Un envoi de photo coûte moins d'une seconde de conversion. Le GIF téléchargé est lent
(≈ 60 à 150 ms par image sur un cœur, palette la plus rapide, sans tramage) : un long GIF prend une vingtaine de
secondes, d'où le cache.

### 7. L'original jamais écrit ; 50 Mo

Le corps de `POST /api/media` est lu en mémoire (`express.raw`, `LIMITS.maxUploadBytes` = 50 Mo), passé au décodeur
et oublié ; rien n'est écrit sur le disque (sharp lit les tampons en mémoire, en lecture séquentielle par défaut ;
libheif-js et bmp-ts travaillent en mémoire). Le panneau refuse avant l'envoi un fichier encore trop lourd après sa
réduction ~~(« Fichier trop lourd : 50 Mo au plus. »)~~ et sa compression (décision 12 : « Image trop lourde (73 Mo) :
elle n'a pas pu être allégée sous 50 Mo. ») ; le serveur garde « Fichier trop lourd : 50 Mo au plus. » pour ce qui lui
arrive quand même. La garde des 100 mégapixels décodés reste (une animation compte
toutes ses images) : « toute taille acceptée » vaut pour les photos (48 Mpx), pas pour une image piège.

### 8. Le téléchargement

`GET /media/:id/download?as=webp|png|gif` (`media/download.ts`, `MediaController`) : l'identifiant est celui de
`src` (la route rend la grande version, sinon la seule) ; `webp` la sert telle quelle (en flux), `png` et `gif` la
convertissent ; `Content-Disposition: attachment; filename="slopesque-<id>.<ext>"`, lisible depuis le panneau
(`Access-Control-Expose-Headers`) ; refus 400 en texte clair (le panneau le montre tel quel) ; 30 par minute et par
adresse (`LIMITS.downloads`, l'adresse de `X-Forwarded-For` derrière le proxy), 429 au-delà. Les conversions sont
gardées 10 minutes en mémoire (64 Mo au plus, les plus anciennes d'abord ; deux demandes simultanées partagent la
même) : un GIF de 23 s demandé deux fois n'est converti qu'une fois. Rejeté : le cache Redis (il range du JSON : un
PNG de 8 Mo en base64 dans Redis coûterait plus qu'il ne rend).

### 9. Le navigateur réduit avant l'envoi

`apps/web/src/lib/image-file.ts` : `sniffFile` (les 64 premiers Ko), `refusal`, `reduceImage` : une image fixe de
plus de 4096 px → `createImageBitmap` (orientée par son EXIF), redimensionnée (`resizeQuality: 'high'`), dessinée sur
un `OffscreenCanvas`, `convertToBlob` en WebP 0,92 (repli JPEG pour une photo JPEG, PNG sinon). Une animation, un
HEIC, une image de 4096 px ou moins, ou ce que le navigateur ne lit pas (TIFF) partent tels quels. `upload()` l'applique
à tous les usages. Un HEIC ou un TIFF choisi n'a pas d'aperçu : le panneau le dit et l'image attend avec une icône de
fichier.

### 10. Coller

`onPaste` du champ : un fichier sans texte dans le presse-papiers → la même suite qu'un dépôt (`files.choose`) ; avec
du texte (une cellule de tableur copiée porte aussi son image), le texte est collé comme avant ; pendant une
modification, la note du dépôt refusé.

### 11. Protocole

`MediaView.full: string | null`, `MediaView.animated: boolean`, `GifRef.original: string | null` (GIPHY :
`images.original.url` ; KLIPY : le GIF `hd`, sinon `md`, sinon `sm` ; seulement un lien que le schéma accepte). Les
données gardées avant (messages, favoris, pages de GIF en cache, GIF récents de l'appareil, chat gardé sur l'appareil)
sont complétées à la lecture (`gifRefOf`, `null` ; `animated` vrai pour un GIF). Protocole 2 inchangé : rien n'a été
publié depuis 0.1.0 (décision de l'utilisateur).

### 12. Alléger sur l'appareil ce qui dépasse 50 Mo (2026-11-30)

Décision de l'utilisateur : une image trop lourde est d'abord compressée par l'extension, sur l'appareil ; refusée
pour son poids seulement si c'est impossible. `reduceImage` (`lib/image-file.ts`) :

1. ce qui ne se réencode pas part tel quel, comme avant : une animation (jamais réencodée : elle perdrait ses images),
   un HEIC, ce que le navigateur ne décode pas (TIFF) ;
2. une image fixe décodée de plus de 4096 px est réduite à 4096 px en WebP 0,92, comme avant ; une image de 4096 px
   ou moins qui tient sous 50 Mo part telle quelle, comme avant ;
3. **nouveau** : si le fichier à envoyer (l'original, ou sa réduction) dépasse 50 Mo, le panneau le réencode par pas,
   la qualité puis les dimensions abaissées (WebP 0,92 à la taille de l'étape 2, puis 0,8 ; puis 0,75 à 75 %, 0,7 à
   50 %, 0,7 à 35 %, 0,65 à 25 % du côté), et garde le premier qui tient ; le même repli qu'avant quand le navigateur
   n'écrit pas le WebP (JPEG pour une photo JPEG, PNG sinon) ;
4. ce qui dépasse encore 50 Mo n'est pas envoyé : « Image trop lourde (73 Mo) : elle n'a pas pu être allégée sous
   50 Mo. » (le poids de l'original, en Mo arrondis au-dessus : jamais « 50 Mo » pour un fichier qui les dépasse).

Une animation, un HEIC ou une image que le navigateur ne lit pas, de plus de 50 Mo, est refusée **dès l'aperçu**
(rien à alléger : le joueur le sait avant de choisir Image ou Sticker) ; une image fixe lisible l'est à l'envoi,
seulement si la compression échoue. La règle vaut pour tous les usages de `upload()` (chat, sticker, emoji, photo).

Mesures (`reduceImage` dans le Chromium de Playwright, sur ce poste, images générées) :

| Image choisie | Poids | Envoyée | Poids envoyé | Temps |
|---|---|---|---|---|
| BMP 3800 × 3800, dégradé lisse | 55,1 Mo | WebP 3800 × 3800 (1er pas) | 0,11 Mo | 2,2 s |
| BMP 3800 × 3800, dégradé avec grain (une photo) | 55,1 Mo | WebP 3800 × 3800 (1er pas) | 8,0 Mo | 4,7 s |
| PNG 4300 × 4300, bruit pur (le pire cas) | 55,9 Mo | WebP 4096 × 4096 (1er pas) | 12,3 Mo | 6,5 s |
| PNG 8000 × 6000, bruit pur | 145 Mo | WebP 4096 × 3072 (1er pas) | 8,1 Mo | 5,1 s |
| GIF animé ou HEIC de plus de 50 Mo | — | refusé dès l'aperçu | — | — |

Le premier pas suffit toujours quand le navigateur écrit le WebP (Chrome, Firefox) : même du bruit pur à 4096 px tient
sous 13 Mo. Les pas suivants servent au repli PNG (un navigateur sans encodeur WebP) et à un éventuel cas extrême ;
les tests (`lib/image-file.test.ts`, canvas simulé) les parcourent tous.

Rejeté : compresser sur le serveur au-delà de 50 Mo — le fichier devrait d'abord y arriver (la limite protège la
mémoire du serveur, `express.raw`) ; relever la limite — même raison.

## Risks / Trade-offs

- Une image animée du chat stockée avant la migration est dite fixe (`animated` à faux) : elle expire en 7 jours ; un
  PNG demandé est refusé en clair.
- Le GIF d'un long mème prend une vingtaine de secondes à la première demande (le Toast attend) ; voir les questions.
- `libheif-js` charge 1,5 Mo de WebAssembly au premier HEIC ; un HEIC de 48 Mpx décodé tient ≈ 200 Mo en mémoire le
  temps de la conversion.

## Open Questions

- Le téléchargement en GIF d'une longue animation (20 s et plus) : garder, limiter (une durée, un nombre d'images),
  ou ne proposer que le WebP pour les animations au-delà d'une taille ?
- ~~Coller du texte et une image ensemble : le texte gagne (règle choisie ici) ; à confirmer à l'usage.~~ Confirmé par
  l'utilisateur le 2026-11-30 : le texte seul.
- La garde des 100 mégapixels décodés (un panorama de 200 Mpx en HEIC serait refusé) : à relever ?
