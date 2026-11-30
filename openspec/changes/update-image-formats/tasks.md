## 1. Spécification

- [x] 1.1 [spec] `media-storage` : « Formats d'image » modifiée (WebP seul, 50 Mo, deux tailles du chat, l'original
      jamais écrit) ; « Formats reçus », « Deux tailles pour l'image du chat », « Télécharger une image »,
      « Réduction par le navigateur » ; `chat-activity` : « Coller une image dans le champ » ; `design.md`

## 2. Partagé et serveur

- [x] 2.1 [shared] `images.ts` : le format lu dans les octets (`sniffImage`), accepté ou refusé, les messages ;
      `maxUploadBytes` à 50 Mo, `LIMITS.downloads` ; `IMAGES_HEIC` ; `MediaView.full`, `GifRef.original` (et
      `gifRefOf` pour les GIF gardés avant) ; empreintes du protocole ; tests
- [x] 2.2 [server] `media/decode.ts` (sharp, HEIC par `libheif-js`, BMP par `bmp-ts`, refus nommés),
      `media/convert.ts` (la boucle qualité puis taille, une image fixe décodée une seule fois), `media/formats.ts`
      (les usages, les deux tailles du chat)
- [x] 2.3 [server] `media.full_key`, `media.full_bytes`, `media.animated` (migration) ; `store` (deux fichiers), `sweep` / `discard`
      (les deux), `/media/:id/full`, `MediaView.full` ; `media:stats` compte les deux
- [x] 2.4 [server] `GET /media/:id/download?as=webp|png|gif` (pièce jointe, refus, débit par adresse)
- [x] 2.5 [server] GIF des fournisseurs : `original` (GIPHY `original`, KLIPY `hd` → `md` → `sm` en GIF)
- [x] 2.6 [server] `test/image-formats.test.ts` : formats (HEIC, BMP, TIFF, AVIF, SVG refusé, fichier renommé,
      abîmé), interrupteur coupé, deux tailles et leurs poids, téléchargement (webp, png, gif, refus), retrait des
      deux fichiers
- [x] 2.7 [server] `scripts/bench-images.mjs` : le banc d'essai (photo de 48 Mpx, capture d'écran, panorama, long GIF
      animé) ; ses mesures dans `design.md`

## 3. Interface

- [x] 3.1 [web] `lib/image-file.ts` : réduction à 4096 px (animation et HEIC tels quels), tests (canvas simulé)
- [x] 3.2 [web] `upload()` : le format lu dans les octets (plus le type annoncé), la réduction ; l'aperçu d'un
      fichier refusé nomme son format ; un HEIC sans aperçu dans le navigateur reste envoyable
- [x] 3.3 [web] coller une image dans le champ (même suite que le dépôt ; texte inchangé ; refusée pendant une
      modification) ; tests

- [x] 3.4 [web] La visionneuse (`add-image-viewer`) suit le contrat : `MediaView.full` et `MediaView.animated` lus
      directement (plus de lecture d'en-tête), le téléchargement par la route seule (plus de repli sur l'appareil), le
      nom du serveur (`Access-Control-Expose-Headers`), le GIF d'un fournisseur par `GifRef.original`

## 4. Vérification

- [x] 4.1 [e2e] `run/image-formats.mjs` : un HEIC envoyé et vu par B ; un SVG refusé, son format nommé ; une image
      collée ; une grande image réduite avant l'envoi ; un GIF animé téléchargé en GIF depuis la visionneuse ;
      `run/image-viewer-actions.mjs` : PNG et WebP par la route, nom du serveur ; captures
- [x] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e ; `openspec validate update-image-formats --strict`

## 5. Alléger avant de refuser (2026-11-30)

- [x] 5.1 [spec] « Réduction par le navigateur » : la compression sur l'appareil au-delà de 50 Mo, le refus pour le
      poids ; le texte et l'image collés ensemble (confirmé) ; décision 12 de `design.md`
- [x] 5.2 [web] `lib/image-file.ts` : les pas de compression, `heavyRefusal` (le message avec le poids) ; l'aperçu
      refuse une animation ou un HEIC trop lourd ; `upload()` ; tests (canvas simulé), mesures dans `design.md`
- [x] 5.3 [e2e] `run/image-formats.mjs` : un BMP de plus de 50 Mo allégé et envoyé ; un HEIC de plus de 50 Mo refusé
      dès l'aperçu
