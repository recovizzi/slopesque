## Why

Une image envoyée dans le chat a été refusée (« Ce fichier n'est pas une image lisible. ») : très probablement une
photo d'iPhone en HEIC, que sharp précompilé ne décode pas. L'utilisateur demande (2026-11-30, tâche MEDIA-001) plus
de formats acceptés, un message qui dit le format en cause, une compression adaptée à une visionneuse (deux tailles),
le téléchargement d'une image (WebP, PNG, GIF), une réduction faite par le navigateur avant l'envoi, et le collage
d'une image dans le champ du chat. La visionneuse elle-même est un changement à part (`add-image-viewer`) ; celui-ci
fait l'entrée des images : réception, conversion, stockage, téléchargement.

## What Changes

- **Formats reçus** (lus dans les octets, jamais le nom) : JPEG, PNG, WebP, GIF (animé), AVIF, TIFF comme avant ;
  **HEIC/HEIF** ajouté (décodé par le serveur avec `libheif-js`, libheif en WebAssembly, LGPL-3.0, sans construction
  native) derrière un **interrupteur** `IMAGES_HEIC` (vrai par défaut ; faux : « Les images HEIC sont désactivées sur
  ce serveur. ») ; **BMP** ajouté (`bmp-ts`, MIT, en JavaScript) ; **SVG refusé** partout (aussi pour les emoji du
  salon), comme JPEG XL, ICO, PSD, PDF et les vidéos : « Format non pris en charge (SVG) : envoie une image JPEG, PNG,
  WebP, GIF, AVIF ou HEIC. » ; un fichier abîmé garde « Ce fichier n'est pas une image lisible. ».
- **Un seul format de travail : WebP** (transparence, animation, une seule chaîne pour les images et les GIF animés) ;
  ni AVIF ni PNG stockés.
- **Deux tailles pour l'image du chat** : une version d'affichage (800 px au plus, 150 Ko visés) et une grande
  version pour la visionneuse (2048 px au plus, 700 Ko visés) ; jamais la taille d'origine ; une petite image (déjà à
  sa taille d'origine dans la version d'affichage, sans perte de qualité) n'a pas de grande version. Les autres usages
  gardent une seule taille. La boucle qualité puis taille ne bloque jamais un envoi. Dédoublonnage, rétention de
  7 jours, retrait (`discard`) et ménage horaire suppriment les deux fichiers ensemble.
- **L'original n'est jamais écrit** sur le disque : il vit en mémoire le temps de la conversion. `maxUploadBytes`
  passe de 200 Mo à **50 Mo** (le navigateur réduit d'abord).
- **Le navigateur réduit avant l'envoi** : une image fixe de plus de 4096 px (côté le plus long) est réduite à
  4096 px dans le panneau et réencodée en WebP (repli JPEG ou PNG) de haute qualité ; une animation (GIF, WebP animé,
  PNG animé) et un HEIC (que Chrome et Firefox ne lisent pas) partent tels quels.
- **Télécharger** : `GET /media/:id/download?as=webp|png|gif`, en pièce jointe (`slopesque-<id>.<ext>`) : WebP tel
  que gardé (la grande version, sinon la seule), PNG converti par le serveur (image fixe), GIF converti (image
  animée) ; les refus en clair ; débit limité par adresse.
- **Coller une image** dans le champ du chat = la même suite qu'un fichier déposé (aperçu, choix Sticker / Image /
  Emoji) ; le texte collé ne change pas ; pendant une modification, refusée comme une image déposée.
- **Protocole** (version 2, rien n'a été publié depuis 0.1.0 : elle ne change pas) : `MediaView.full` (l'adresse de
  la grande version, `null` sans elle : sticker, GIF, image sans grande version), `MediaView.animated` (posé à la
  conversion : la visionneuse choisit GIF ou PNG sans lire le fichier) et `GifRef.original` (le lien GIF standard du
  fournisseur, pour le téléchargement, `null` s'il n'en donne pas) ; empreintes mises à jour exprès. La visionneuse
  (`add-image-viewer`) suit : plus de lecture d'en-tête ni de repli sur l'appareil pour le téléchargement.

## Impact

- Specs : `media-storage` (« Formats d'image » modifiée ; formats reçus, deux tailles, téléchargement, réduction par
  le navigateur ajoutés) ; `chat-activity` (coller une image ; le GIF et son lien d'origine).
- `packages/shared` : `images.ts` (formats lus dans les octets, messages), `constants.ts` (`maxUploadBytes`,
  `LIMITS.downloads`), `env.ts` (`IMAGES_HEIC`), `protocol/chat.ts` et `common.ts` (`MediaView.full`,
  `GifRef.original`) ; empreintes.
- `apps/server` : `media/` (décodage, conversion, téléchargement), migration `media.full_key` / `full_bytes` /
  `animated`, GIF des
  fournisseurs (`original`), `scripts/bench-images.mjs` (banc d'essai, non livré) ; dépendances `libheif-js`, `bmp-ts`.
- `apps/web` : `lib/image-file.ts` (format lu dans les octets, réduction, collage), `app/net.ts` (envoi), le champ du
  chat (collage), l'aperçu d'un HEIC, `features/chat/viewer/` (le contrat suivi) ; tests.
- `tests/e2e` : `run/image-formats.mjs` (HEIC, SVG refusé, image collée, grande image réduite, GIF téléchargé) ;
  `run/image-viewer-actions.mjs` (le téléchargement passe par la route, nom du serveur).
- `.env.example` : `IMAGES_HEIC`.
