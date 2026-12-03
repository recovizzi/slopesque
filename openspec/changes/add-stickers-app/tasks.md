## 1. Spécification

- [x] 1.1 [spec] `stickers-app` ; `chat-activity` (cinq exigences modifiées, « Grands emoji ») ; `personal-apps` ;
      `ui-library` ; décisions dans `design.md`, choix par défaut dans `proposal.md`

## 2. Serveur et protocole

- [x] 2.1 [shared] `StickerView`, `EmojiView` complets ; `emoji:rename`, `emoji:remove` ; `LIBRARY_LIMITS` ;
      `renameEmojiIn` (texte, mentions, noms littéraux) et ses tests ; instantanés mis à jour exprès
- [x] 2.2 [server] Migration `0011` (`stickers.created_at`, `updated_*` ; `custom_emoji.id`, `updated_*` ;
      `messages.rewritten_at`) et son test
- [x] 2.3 [server] Limites refusées (stickers, emoji) ; renommer et supprimer un emoji (messages, réactions, annonces à
      noms littéraux) ; supprimer un sticker (messages détachés)
- [x] 2.4 [server] La reprise du chat rafraîchit les messages réécrits ; tests contre le vrai serveur

## 3. Bibliothèque

- [x] 3.1 [web] `ModalButtons` empilés à l'étroit ; `ImageGrid` (`caption`, badge GIF, `--grid-min`) ; `MenuItem`
      `checked` ; icônes `sort`, `check` ; `?kit` et tests

## 4. Chat

- [x] 4.1 [web] `RichText` `literal` ; noms littéraux des annonces ; grands emoji (`BIG_EMOJI_MAX`) ; `mergeChat` par
      identifiant
- [x] 4.2 [web] Panneau des stickers sans ✕, « Gérer » ; ligne « Gérer » sous la fenêtre d'emoji ; `insertInChat` et
      le tiroir ouvert

## 5. L'application

- [x] 5.1 [web] `features/stickers/` : onglets, limites, grilles, recherche, tri, fiche, Envoyer, Insérer, Renommer,
      Supprimer, confirmations, hors ligne ; registre : prête
- [x] 5.2 [web] Ajouter : sélecteur, glisser, coller ; liste de revue (type, aperçu, nom, envoi, places libres)
- [x] 5.3 [web] Tests de composant : l'application, le tri, les confirmations, les boutons empilés, les grands emoji,
      l'annonce littérale

## 6. Vérification

- [x] 6.1 [e2e] `run/stickers-app.mjs` : un emoji et un sticker ajoutés depuis des fichiers, renommage (l'avertissement,
      l'ancien message, l'annonce littérale), suppressions, grands emoji ; captures 780 et 360 px, clair et sombre (la
      limite : par les tests du vrai serveur, `test/library.test.ts`, soixante envois étant trop longs ici)
- [x] 6.2 [check] `openspec validate add-stickers-app --strict`, `pnpm check`, `pnpm build`, la suite `run`
