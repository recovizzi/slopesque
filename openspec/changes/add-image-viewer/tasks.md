## 1. Spécification

- [x] 1.1 [spec] `chat-activity` (visionneuse, gestes, actions, encart, réponse, image retirée) et `ui-library`
      (`Lightbox`, `Toolbar`, bouton rond vitré) ; décisions dans `design.md`

## 2. Bibliothèque

- [x] 2.1 [web] `useFocusTrap` (extrait de `Modal`), `Lightbox` (calque, Échap, fond, fondus, animations réduites),
      `Toolbar` (← →), `IconButton` (`shape`, `tone`, `tip`), `glass.css`, `--z-viewer` ; sections `?kit` et tests

## 3. Visionneuse

- [x] 3.1 [web] `viewer/model.ts` (ajustement, zoom au point, déplacement borné, couvrir, rotation, plan du canevas,
      image animée, adresse de téléchargement) et ses tests ; `singleEmoji` (`lib/emoji.ts`) et ses tests
- [x] 3.2 [web] Le store (`viewer`, `toast`) ; l'ouverture depuis `MediaBox` (image, GIF ; pas les stickers) et
      `LinkPreview` (image d'une carte) ; la vue dans `App`
- [x] 3.3 [web] L'image : ajustement, molette non passive, `+ - 0`, glisser, double-clic, poignées de rotation,
      grandir depuis la vignette ; les contrôles (pastilles zoom et rotation, copier, télécharger, ouvrir)
- [x] 3.4 [web] L'encart (replié, survol, épinglé) ; la barre de réponse (champ, suggestions, emoji, réponse ou
      réaction, Toasts) ; l'image retirée
- [x] 3.5 [web] Tests de composant (ouverture, Échap, fond, réponse, réaction, image retirée)

## 4. Vérification

- [x] 4.1 [e2e] `run/image-viewer.mjs` : ouvrir, le fond sur le volet et l'activité, molette autour du pointeur sans
      zoom de page, glisser, double-clic, clic sur l'image agrandie, fond, Échap, ✕, rotation et remise droite, copie
      relue, téléchargements (png, webp), encart, réponse (B la voit citer l'image) et la visionneuse restée ouverte,
      un emoji en réaction, l'image retirée par son auteur ; captures clair et sombre, largeur habituelle et 360 px
- [x] 4.2 [check] `openspec validate add-image-viewer --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e

## 5. Retours de l'utilisateur (2026-11-30)

- [x] 5.1 [spec] Les exigences amendées (placement d'après la plus grande boîte, taille minimale, encart toujours
      ouvert, verre unique, poignées sombres, angle cumulé, coin qui zoome, copie à tout angle et des animations, nom du
      fichier, emoji déjà mis, GIF d'une longue animation, pincement plus tard) ; `design.md` (décisions 3, 6, 7, 9, 10,
      11) ; `media-storage` (le GIF d'une longue animation)
- [x] 5.2 [shared][server] `MediaView.frames`, `LIMITS.gifFrames`, `media.frames` (migration), le refus du GIF au-delà
      de 60 images ; `gifRefOf` (le GIF standard de GIPHY déduit) ; les réponses réalistes de KLIPY et GIPHY testées
- [x] 5.3 [web] `model.ts` : la plus grande boîte, les places des contrôles, la taille minimale, l'angle cumulé et la
      remise droite au plus court, le coin qui tourne et zoome, le canevas tourné de tout angle, le nom du fichier, les
      choix du téléchargement (frames) ; tests
- [x] 5.4 [web] `Glass` (bibliothèque : kit, tests) ; l'encart toujours ouvert et la barre de réponse dessus ; poignées
      sombres ; copie (angle, animation, lien d'un GIF) ; téléchargement nommé ; emoji déjà mis → réponse
- [x] 5.5 [captures] Placements A, B et C (petite et grande image), encart avec et sans texte, poignées, clair et sombre,
      360 px ; B et C retirés du code ensuite
- [x] 5.6 [e2e] Places identiques (petite, grande image), taille minimale, encart ouvert, un tour complet sans retour,
      coin tiré qui zoome, copie à angle libre (dimensions relues), nom du fichier, emoji déjà mis → réponse
- [x] 5.7 [check] `openspec validate add-image-viewer --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e

## 6. Second tour des retours (2026-11-30) : les contrôles aux coins de l'image

- [x] 6.1 [spec] Le placement aux coins de la taille maximale de l'image (E), la règle de l'image étroite, le ✕ hors
      de l'encart ; `design.md` (décision 3)
- [x] 6.2 [web] `model.ts` : `maxFit`, `places` d'après l'image (droite), `CONTROLS_MIN` déduit des contrôles ;
      l'encart mesuré ; tests (`places.test.ts`)
- [x] 6.3 [captures] E et D (grande photo, image en hauteur, petite image ; sombre), E à 360 px et en clair ; D gardé
      hors de la branche
- [x] 6.4 [e2e] `run/image-viewer-places.mjs` : les contrôles aux coins d'une photo et d'une image en hauteur (la
      rangée de sa largeur minimale, centrée), ceux d'une petite image à sa taille maximale
- [x] 6.5 [check] `openspec validate add-image-viewer --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e

## 7. Troisième tour (2026-11-30) : la variante D, la boîte de référence

- [x] 7.1 [spec] Placement D : la boîte de référence paysage 3:2 (indépendante de l'image), le ✕ et les boutons ronds à
      ses coins, les pastilles verticales au bord gauche ; `Toolbar orientation` (ui-library) ; `design.md` (décision 3) ;
      « Joueurs » au-dessus des nombres dans la fenêtre d'activité (`update-chat-commands`)
- [x] 7.2 [web] `Toolbar orientation="vertical"` (kit, test) ; `model.ts` : `reference`, `places(area, info)`, marges
      latérales de 56 px ; le code de E (`maxFit`, `CONTROLS_MIN`, la rangée centrée) retiré ; tests (`places.test.ts`)
- [x] 7.3 [web] La fenêtre d'activité : « Joueurs » au-dessus des nombres, à leur gauche sous 560 px
- [x] 7.4 [e2e] `image-viewer-places.mjs` : mêmes places pour une photo, une image en hauteur et une petite image, la
      colonne au bord gauche, tout dans la zone à 360 px ; `activity-window.mjs` : « Joueurs » au-dessus / à gauche
- [ ] 7.5 [check] `openspec validate add-image-viewer --strict`, `pnpm check`, `pnpm build`, la suite e2e `run`
