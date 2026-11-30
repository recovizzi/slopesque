## 1. Spécification

- [x] 1.1 [spec] `chat-activity` (visionneuse, gestes, actions, encart, réponse, image retirée) et `ui-library`
      (`Lightbox`, `Toolbar`, bouton rond vitré) ; décisions dans `design.md`

## 2. Bibliothèque

- [ ] 2.1 [web] `useFocusTrap` (extrait de `Modal`), `Lightbox` (calque, Échap, fond, fondus, animations réduites),
      `Toolbar` (← →), `IconButton` (`shape`, `tone`, `tip`), `glass.css`, `--z-viewer` ; sections `?kit` et tests

## 3. Visionneuse

- [ ] 3.1 [web] `viewer/model.ts` (ajustement, zoom au point, déplacement borné, couvrir, rotation, plan du canevas,
      image animée, adresse de téléchargement) et ses tests ; `singleEmoji` (`lib/emoji.ts`) et ses tests
- [ ] 3.2 [web] Le store (`viewer`, `toast`) ; l'ouverture depuis `MediaBox` (image, GIF ; pas les stickers) et
      `LinkPreview` (image d'une carte) ; la vue dans `App`
- [ ] 3.3 [web] L'image : ajustement, molette non passive, `+ - 0`, glisser, double-clic, poignées de rotation,
      grandir depuis la vignette ; les contrôles (pastilles zoom et rotation, copier, télécharger, ouvrir)
- [ ] 3.4 [web] L'encart (replié, survol, épinglé) ; la barre de réponse (champ, suggestions, emoji, réponse ou
      réaction, Toasts) ; l'image retirée
- [ ] 3.5 [web] Tests de composant (ouverture, Échap, fond, réponse, réaction, image retirée)

## 4. Vérification

- [ ] 4.1 [e2e] `run/image-viewer.mjs` : ouvrir, le fond sur le volet et l'activité, molette autour du pointeur sans
      zoom de page, glisser, double-clic, clic sur l'image agrandie, fond, Échap, ✕, rotation et remise droite, copie
      relue, téléchargements (png, webp), encart, réponse (B la voit citer l'image) et la visionneuse restée ouverte,
      un emoji en réaction, l'image retirée par son auteur ; captures clair et sombre, largeur habituelle et 360 px
- [ ] 4.2 [check] `openspec validate add-image-viewer --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e
