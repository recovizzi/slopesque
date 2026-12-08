## Context

Le serveur convertit toute image reçue en WebP avec sharp 0.35 (libvips 8.18) : `media/decode.ts` lit le fichier,
`media/convert.ts` l'écrit à la taille, à la qualité et au poids de son usage, une animation (GIF, WebP animé) gardée
pour les usages qui la gardent (image du chat et sa grande version, sticker, emoji, choix de sondage, aperçu, carte).
`sniffImage` (`packages/shared`) dit déjà « animé » pour un PNG dont le bloc `acTL` précède le premier `IDAT`, et le
panneau envoie donc un APNG tel quel, sans le redessiner. Mais le lecteur PNG de libvips (libspng) ne lit que
l'**image par défaut** d'un PNG : `sharp(apng, { animated: true }).metadata()` n'a pas de `pages` (mesuré), et l'APNG
devient un WebP fixe.

Deuxième constat du même jour : « télécharger un WebP animé depuis la visionneuse ne donne pas une animation ».

## Goals / Non-Goals

**Goals :** un APNG reçu garde son animation, composée comme dans un navigateur, ses durées et sa boucle, dans les
limites de chaque usage ; un APNG abîmé ou démesuré refusé proprement ; « WebP (tel quel) » d'une animation donne le
fichier animé gardé.

**Non-Goals :** garder l'APNG en APNG (le serveur ne garde que du WebP) ; une conversion dans le panneau (le serveur
fait foi) ; l'export APNG du Dessin (change `add-draw-app`, son multiplexeur dans `packages/draw`).

## Decisions

### 1. Notre propre lecteur des blocs, le décodage des pixels laissé à sharp

`apps/server/src/media/apng.ts` parcourt les blocs (`IHDR`, `acTL`, puis pour chaque image son `fcTL` et ses données :
les `IDAT` de l'image par défaut quand son `fcTL` les précède, sinon des `fdAT`), vérifie tout ce qui est lu, puis
**reconstruit chaque image en un PNG à part** : la signature, l'`IHDR` du fichier à la taille de l'image, les blocs de
couleur du fichier (`PLTE`, `tRNS`, `gAMA`, `cHRM`, `sRGB`, `iCCP`, `sBIT`), ses données en `IDAT` (le numéro de
séquence d'un `fdAT` retiré), `IEND`. sharp décode ce PNG en RGBA 8 bits ; le lecteur compose ensuite les images sur
le canevas comme le dit la spécification APNG : canevas noir transparent au départ, `blend_op` *source* (remplace) ou
*over* (composition alpha non prémultipliée, arrondie en entiers), puis `dispose_op` *none*, *background* (le
rectangle de l'image effacé) ou *previous* (le rectangle remis comme avant l'image ; sur la première image : comme
*background*). Les durées : `delay_num / delay_den` secondes (un dénominateur nul vaut 100), **10 ms ou moins → 100
ms** comme pour un GIF ; la boucle : `num_plays` (0 = sans fin, comme la boucle d'un WebP).

Pourquoi :
- **Toutes les variantes de PNG** (1 à 16 bits, palette, niveaux de gris, entrelacement Adam7, profil ICC) restent
  lues par le décodeur natif déjà en place, testé et rapide ; le code à nous ne fait que la partie propre à l'APNG
  (environ 200 lignes, sans dépendance).
- **Écarté : UPNG.js** (MIT, ≈ 10 Ko + pako) : dernière version 2.1.0 ancienne et sans suivi, en CommonJS, tout le
  décodage (inflate, filtres) en JavaScript ; une dépendance de plus pour un format rare, et un décodeur PNG parallèle
  à celui de sharp, aux comportements différents.
- **Écarté : convertir dans le panneau** (ImageDecoder, puis notre multiplexeur WebP) : le serveur fait foi, un autre
  client (ou un envoi direct à `POST /api/media`) enverrait toujours l'APNG, et chaque panneau devrait savoir le
  décoder.

Vérifié une fois contre le décodeur de Chromium (`ImageDecoder`) : la scène des tests (un fond, un rectangle
semi-transparent *over* puis *previous*, un coin *background*, une image transparente *over*), en 8 bits, en 16 bits
et avec une image par défaut hors de l'animation, donne les mêmes pixels à ±1 près (un arrondi de mélange).

### 2. Les images composées données à sharp en pages brutes

Les `n` images composées, l'une sous l'autre, forment une entrée brute de sharp :
`sharp(pixels, { raw: { width, height: height × n, channels: 4, pageHeight: height }, animated: true })`. Le reste du
chemin ne change pas : `convert.ts` redimensionne, recadre (`extract` d'une carte) et encode chaque page comme celles
d'un GIF. Les durées et la boucle, qu'une entrée brute ne porte pas, suivent dans `Decoded.timing` et sont données à
l'encodeur (`webp({ delay, loop })`).

Mesuré sur sharp 0.35 : sans `animated: true`, une entrée brute à `pageHeight` est vue comme une seule page dès qu'on
la redimensionne ou la recadre (seule la première image reste) ; avec, chaque page est traitée. **Écarté : `join: {
animated: true }`** : il n'accepte que des fichiers encodés (`sharp([...])` refuse des tampons bruts : « unsupported
image format »), il faudrait réencoder chaque image en PNG pour la relire aussitôt.

### 3. Les limites, vérifiées avant toute allocation

- La structure d'abord (`readApng`, sans rien décoder) : signature, `IHDR` en tête, blocs entiers (une longueur qui
  dépasse le fichier : refusé), `acTL` avant le premier `IDAT`, un nombre d'images de 1 à **1000**
  (`APNG_MAX_FRAMES`), numéros de séquence de `fcTL` et `fdAT` consécutifs depuis 0, chaque image dans le canevas
  (`x + largeur ≤ largeur du canevas`, idem en hauteur ; la première : le canevas entier), `dispose_op ≤ 2`,
  `blend_op ≤ 1`, autant de `fcTL` que l'annonce `acTL`, chacun avec ses données, des `IDAT` d'un seul tenant.
- Puis les pixels (`composeApng`) : **largeur × hauteur × images gardées ≤ `MAX_PIXELS`** (100 Mpx, la même borne que
  pour un GIF : toutes les images ensemble) avant d'allouer le moindre tampon ; une bombe de décompression (un `IHDR`
  de 20 000 × 20 000 et quatre images de quelques octets) est refusée en quelques millisecondes. Chaque image est
  décodée par sharp avec `limitInputPixels` et `failOn: 'error'` (des données illisibles : refusé, jamais une image à
  moitié lue) ; sa taille décodée doit être celle de son `fcTL`.
- Une carte garde ses premières images (64 images, 8 s : `framesWithin`, comme un GIF) : seules celles-là sont
  décodées et composées.
- Toute erreur de lecture devient « Ce fichier n'est pas une image lisible. » (`decode.ts`), jamais une panne.

Le plafond de 1000 images répond aux quelques millisecondes que coûte chaque image : sans lui, un APNG de 50 Mo d'images d'un pixel
occuperait le serveur des minutes. Il est large (40 s à 25 images par seconde) ; un GIF n'en a pas, son décodage étant
fait d'un bloc par libvips. **À confirmer** : 1000 images.

### 4. Ce qui n'est pas un APNG animé reste un PNG

- Un PNG sans `acTL`, ou dont l'`acTL` vient après le premier `IDAT` (ignoré par les navigateurs) : inchangé, lu par
  sharp comme avant.
- Un usage qui ne garde pas l'animation (la photo de profil ; la première image d'une carte animée) prend
  l'**image par défaut** du PNG, lue par sharp comme avant, sans lire les blocs d'animation : c'est l'image que montre
  un lecteur sans APNG, et un APNG à l'animation abîmée mais à l'image par défaut saine reste une photo possible.
- Un APNG dont il ne reste qu'une image (une seule annoncée, ou une carte coupée à la première) : cette image
  composée, en image fixe.

### 5. Le téléchargement « WebP (tel quel) » d'une animation

Recherche de la cause :
- Le panneau (`chat/viewer/actions.ts`) ne réencode rien : « WebP (tel quel) » demande
  `GET /media/:id/download?as=webp` et enregistre la réponse telle quelle (un `Blob` derrière un lien).
- Le serveur (`media.controller.ts`) envoie pour `webp` le fichier gardé — la grande version quand il y en a une,
  sinon la seule —, en flux, sans sharp. Une animation GIF ou WebP envoyée au chat y est gardée animée dans les deux
  versions.
- Mesuré : le fichier téléchargé est identique octet pour octet au fichier gardé, ses blocs sont `VP8X` (drapeau
  d'animation), `ANIM` et un `ANMF` par image, sharp y lit toutes les pages et leurs durées, et `ImageDecoder` de
  Chromium y lit toutes les images.

La seule cause dans le code est donc l'**APNG** (gardé en une seule image, il se téléchargeait en une seule image),
corrigée par le § 1. Un test serveur garde désormais la preuve : « WebP (tel quel) » d'une animation, avec et sans
grande version, est le fichier gardé, octet pour octet, animé. **À confirmer** avec l'utilisateur : le fichier du
constat a-t-il été ouvert dans une visionneuse du système (celles de Windows, Photos ou l'aperçu de l'Explorateur,
peuvent ne montrer que la première image d'un WebP animé) ? Ouvert dans le navigateur, il s'anime.

## Risks / Trade-offs

- **Mémoire** : les images composées sont gardées brutes le temps de la conversion, 4 octets par pixel, soit 400 Mo
  au pire pour un APNG à la limite des 100 Mpx (un GIF de la même taille est lu par libvips au fil de la conversion). Le cas
  courant (un sticker de 320 × 320 et 60 images : 6 Mpx, 25 Mo) reste modeste ; le nombre d'envois par minute est
  déjà limité par joueur. Une borne propre à l'APNG s'y ajoute (`APNG_MAX_PIXELS`, 25 Mpx : 100 Mo bruts), et les
  conversions passent deux à la fois (`media/semaphore.ts`) : quelques envois simultanés ne bloquent plus la boucle
  d'évènements ni la mémoire ensemble.
- **Temps** : décodage et composition de quelques millisecondes à une quinzaine par image de 320 × 320 (mesuré) ; la conversion WebP qui suit,
  la même que pour un GIF, domine.
- **Profils de couleur** : les blocs de couleur sont recopiés dans chaque PNG reconstruit, sharp les applique comme à
  un PNG fixe ; l'orientation d'un bloc `eXIf` n'est pas appliquée à une animation.
- **Lecture stricte** : un APNG que certains navigateurs montrent malgré une incohérence (un `acTL` qui annonce une
  image de trop, un numéro de séquence sauté) est refusé ; c'est le comportement demandé par la spécification
  (« APNG abîmé »), et le message dit pourquoi l'envoi n'a pas pris.

## Verification

- `apps/server/test/apng.test.ts` (sans serveur) : la scène composée (8 et 16 bits, image par défaut cachée) ; le WebP
  animé du chat (4 pages, durées `[100, 100, 300, 200]`, boucle) ; la boucle « deux fois » gardée ; l'image par
  défaut pour un usage fixe ; une carte coupée ; un PNG ordinaire ; onze APNG abîmés refusés et la bombe refusée
  avant allocation.
- `apps/server/test/image-formats.test.ts` (vrai serveur) : un APNG dans le chat, en sticker, en emoji (animé, ses
  durées, son téléchargement WebP animé), en photo de profil (fixe, sa première image), un APNG abîmé refusé ; le
  téléchargement « WebP (tel quel) » d'une animation avec et sans grande version (octet pour octet, `ANIM` / `ANMF`).
- `apps/server/test/apng-writer.ts` : l'écrivain APNG des tests, écrit d'après la spécification et indépendant du
  lecteur, ses fichiers vérifiés une fois avec `ImageDecoder` de Chromium.
- Panneau : `lib/image-file.test.ts` (un APNG compté comme une animation : envoyé tel quel, jamais redessiné, refusé
  au-delà de 50 Mo).
