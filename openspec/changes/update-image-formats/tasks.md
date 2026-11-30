## 1. Spécification

- [x] 1.1 [spec] `media-storage` : « Formats d'image » modifiée (WebP seul, 50 Mo, deux tailles du chat, l'original
      jamais écrit) ; « Formats reçus », « Deux tailles pour l'image du chat », « Télécharger une image »,
      « Réduction par le navigateur » ; `chat-activity` : « Coller une image dans le champ » ; `design.md`

## 2. Partagé et serveur

- [ ] 2.1 [shared] `images.ts` : le format lu dans les octets (`sniffImage`), accepté ou refusé, les messages ;
      `maxUploadBytes` à 50 Mo, `LIMITS.downloads` ; `IMAGES_HEIC` ; `MediaView.full`, `GifRef.original` (et
      `gifRefOf` pour les GIF gardés avant) ; empreintes du protocole ; tests
- [ ] 2.2 [server] `media/decode.ts` (sharp, HEIC par `libheif-js`, BMP par `bmp-ts`, refus nommés),
      `media/convert.ts` (la boucle qualité puis taille, une image fixe décodée une seule fois), `media/formats.ts`
      (les usages, les deux tailles du chat)
- [ ] 2.3 [server] `media.full_key`, `media.full_bytes` (migration) ; `store` (deux fichiers), `sweep` / `discard`
      (les deux), `/media/:id/full`, `MediaView.full` ; `media:stats` compte les deux
- [ ] 2.4 [server] `GET /media/:id/download?as=webp|png|gif` (pièce jointe, refus, débit par adresse)
- [ ] 2.5 [server] GIF des fournisseurs : `original` (GIPHY `original`, KLIPY `hd` → `md` → `sm` en GIF)
- [ ] 2.6 [server] `test/image-formats.test.ts` : formats (HEIC, BMP, TIFF, AVIF, SVG refusé, fichier renommé,
      abîmé), interrupteur coupé, deux tailles et leurs poids, téléchargement (webp, png, gif, refus), retrait des
      deux fichiers
- [ ] 2.7 [server] `scripts/bench-images.mjs` : le banc d'essai (photo de 48 Mpx, capture d'écran, panorama, long GIF
      animé) ; ses mesures dans `design.md`

## 3. Interface

- [ ] 3.1 [web] `lib/reduce-image.ts` : réduction à 4096 px (animation et HEIC tels quels), tests (canvas simulé)
- [ ] 3.2 [web] `upload()` : le format lu dans les octets (plus le type annoncé), la réduction ; l'aperçu d'un
      fichier refusé nomme son format ; un HEIC sans aperçu dans le navigateur reste envoyable
- [ ] 3.3 [web] coller une image dans le champ (même suite que le dépôt ; texte inchangé ; refusée pendant une
      modification) ; tests

## 4. Vérification

- [ ] 4.1 [e2e] `run/image-formats.mjs` : un HEIC envoyé et vu par B ; un SVG refusé, son format nommé ; une image
      collée ; une grande image réduite avant l'envoi ; captures
- [ ] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e ; `openspec validate update-image-formats --strict`
