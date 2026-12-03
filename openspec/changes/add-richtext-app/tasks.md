## 1. Spécification

- [x] 1.1 [spec] `richtext-app` ; `chat-activity` (« Document dans le chat », « Lire un document en entier ») ;
      `personal-apps` (registre) ; `ui-library` (bascule, menu à droite, fenêtre de lecture) ; décisions dans
      `design.md`, choix par défaut dans `proposal.md`

## 2. Protocole

- [x] 2.1 [shared] `rich-doc.ts` : schéma zod v1, `RICH_DOC_LIMITS`, `checkDoc`, `docText` (texte et mentions),
      `docChars`, `docTitle`, `docMedia`, `renameEmojiInDoc` ; tests
- [x] 2.2 [shared] Message `doc` ; `doc:post`, `doc:edit-open`, `doc:edit` ; `DOC_EDIT_WINDOW`, `editCheck` du
      document, `docSaveCheck` ; `COUNTED_KINDS` ; empreintes de `protocol.test.ts` mises à jour exprès

## 3. Serveur

- [x] 3.1 [server] Migration `0012` (`messages.edit_opened_at`)
- [x] 3.2 [server] `activities/richtext/` : envoyer (validation, médias, mentions), ouvrir la modification,
      enregistrer ; images gardées une semaine de plus
- [x] 3.3 [server] Vue d'un document (`pictures`, titre affiché), citation, reprise du chat (30 min), `chat:edit`
      refusé ; renommage d'emoji et suppression de sticker suivis ; non-lus
- [x] 3.4 [server] Tests contre le vrai serveur (`test/richtext.test.ts`)

## 4. Bibliothèque

- [x] 4.1 [web] Icônes de mise en forme ; `IconButton` `pressed` ; `Menu` `side="right"`, `MenuItem` `keys` ;
      `Reader` ; `?kit` et tests

## 5. Rendu et chat

- [x] 5.1 [web] `features/richtext/view/` : le document rendu par React (blocs, passages, médias, mentions, liens) ;
      `model.ts` (compte, résumé, médias) ; tests
- [x] 5.2 [web] La carte dans le chat (`DocCard`), le lecteur (`DocReader` : réactions, Réagir, Répondre, liens,
      visionneuse, en direct) ; citation ; tests

## 6. L'application

- [x] 6.1 [web] Dépendances Tiptap 3 (MIT) ; l'éditeur, conversions (`convert.ts`) et tests ; aucune exception `DOM_BUILD` (Tiptap construit son DOM lui-même)
- [x] 6.2 [web] La barre B (styles, marques, listes, blocs, insérer, historique, « ⋯ »), lien (Ctrl+K)
- [x] 6.3 [web] Médias : image (fichier, collage, dépôt), GIF, sticker, emoji, mention ; barre du média (tailles,
      alignement, légende, remplacer, retirer, déplacer)
- [x] 6.4 [web] Compteur et limite, brouillon, Effacer, Aperçu, Envoyer, hors ligne
- [x] 6.5 [web] Modifier : bandeau, mise de côté du brouillon, Annuler / Enregistrer ; depuis la carte et le crayon
- [x] 6.6 [web] Registre : prête ; tests de composant

## 7. Vérification

- [x] 7.1 [e2e] `run/richtext-app.mjs` : écrire (titre, gras, liste, mention, image), aperçu, envoi, carte chez
      l'autre, lecture, mention, case en lecture seule, modification, 360 px ; captures
- [x] 7.2 [check] `openspec validate add-richtext-app --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e,
      captures du kit

## 8. Tableaux (seconde phase)

- [x] 8.1 [spec] Exigence « Tableaux » et ses scénarios ; décision 11 ; maquette 07a–07l
- [x] 8.2 [shared] Blocs `table` / `tableRow` / `tableHeader` / `tableCell` (colspan, rowspan, align ; paragraphes ou
      un média) ; grille vérifiée (chevauchement, dépassement, largeurs), 8 × 40, 5 tableaux ; texte, caractères, médias,
      résumé ; tests
- [x] 8.3 [server] Mentions renommées dans les cellules ; tests contre le vrai serveur (accepté, fusion, refus)
- [x] 8.4 [web] `@tiptap/extension-table` (MIT) ; conversions ; rendu React (ScrollArea horizontale) dans l'aperçu, le
      lecteur et la carte ; tests
- [x] 8.5 [web] Bouton « Tableau » (grille 8 × 8, Colonnes / Lignes, en-tête) ; vue du tableau dans l'éditeur (cadre
      ScrollArea, barre, « ⋯ », bandes « + », teinte avant suppression, confirmation du tableau) ; fusion / scission ;
      média dans une cellule ; collage coupé aux limites ; tests
- [x] 8.6 [e2e] Créer 3 × 3, ajouter une ligne et une colonne, fusionner deux cellules, lu par l'autre joueur, 360 px ;
      captures

## 9. Retour de test : liens de l'aperçu, alignements

- [x] 9.1 [spec] Aperçu : liens par le menu du chat ; alignement du texte (barre B, Ctrl+Maj+L / E / R) ; alignement
      horizontal et vertical par cellule (cellule fusionnée comprise) ; format validé ; décision 12
- [x] 9.2 [shared] `align` des paragraphes et des titres, `valign` des cellules (valeurs connues, `null` par défaut pour
      les documents gardés) ; tests
- [x] 9.3 [server] Le document gardé relu par le schéma avant d'être montré ; tests contre le vrai serveur
- [x] 9.4 [web] L'aperçu passe ses liens au menu du chat ; l'extension d'alignement et le bouton Alignement ; les
      attributs `align` et `valign` des cellules dans l'éditeur, « ⋯ » du tableau ; rendu dans l'aperçu, le lecteur et la
      carte ; conversions et tests ; un menu sur une ligne par entrée, Échap ferme le menu d'un lien avant le lecteur
- [x] 9.5 [e2e] Une cellule alignée à droite, une cellule fusionnée au milieu, lues par l'autre joueur ; un paragraphe
      centré ; le lien de l'aperçu ouvre le menu du chat ; captures `50*`
- [x] 9.6 [check] `pnpm check`, `pnpm build`, les suites e2e
- [x] 9.7 [web] Le menu d'un lien juste sous le lien (dessus s'il n'y a pas la place), son bord gauche sur celui du
      lien, partout (chat, carte, lecteur, aperçu) ; `menuBox` testé ; e2e : la boîte du menu contre celle du lien

## 10. Retour de test : images dans les cellules, « Remplacer »

- [ ] 10.1 [spec] « Remplacer » ouvre le choix des médias et garde alignement, taille, légende ; une image envoyée dans
      une cellule ; scénarios
- [ ] 10.2 [web] La fin d'un envoi retrouve l'image où qu'elle soit (cellules comprises), « Envoi… » compté partout ;
      une image déposée dans une cellule y va ; « Remplacer » : le menu Image / GIF / Sticker ; tests
- [ ] 10.3 [e2e] Une image envoyée dans une cellule (Insérer, coller), le document lu par l'autre joueur ; « Remplacer »
      sur une image du document et sur une image d'une cellule ; captures `51*`
- [ ] 10.4 [check] `pnpm check`, `pnpm build`, les suites e2e
