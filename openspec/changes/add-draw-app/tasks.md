## 0. Spécification

- [x] 0.1 [docs] `add-draw-app` : proposal (décisions, choix par défaut), design, specs `draw-app`, `personal-apps`,
      `chat-activity`, `richtext-app`, `ui-library`, `media-storage` ; `openspec validate add-draw-app --strict`

## 1. M1 — Fondations

Le modèle

- [x] 1.1 [draw] Paquet `packages/draw` (`@slopesque/draw`) : package.json, tsconfig, build tsc, Vitest, lint et
      taille ; turbo ; zod, perfect-freehand ; `@slopesque/shared` en dépendance ; ARCHITECTURE.md (sens des dépendances)
- [x] 1.2 [draw] Schéma v1 (zod) et types : document, calques (sept genres), masque, effets, frise, tampons, assets ;
      `parseDocument`, `emptyDocument(format, background, animated)` ; tests (refus, champs requis)
- [x] 1.3 [draw] Formats (`FORMATS`, Atout et Dos depuis `CARD_SHAPES`), limites, `EditorProfile`, `FULL_PROFILE` ;
      tests
- [x] 1.4 [draw] Géométrie : transformations, boîtes, `contentBounds`, image contenue avec rotation, croissance de
      « Libre » (≤ 2048), forme → chemin, nœuds de Bézier ; tests
- [x] 1.5 [draw] Opérations de base (ajouter, déplacer, transformer, réordonner, renommer, masquer, verrouiller,
      supprimer, dupliquer ; limite de calques du profil) ; tests
- [x] 1.6 [draw] Historique : 50 instantanés, partage structurel, borne en octets de blobs ; tests
- [x] 1.7 [draw] Couleurs : principale / secondaire par genre, X, D en bascule (`palette.before`), récentes, nuancier
      et fonds par défaut ; tests

Le panneau

- [x] 1.8 [web] `features/apps/open.ts` : `AppRequests`, `openApp`, `useAppRequest`, `ReturnPath` ; abandon à
      l'annulation de la 6e et à la fermeture ; tests
- [x] 1.9 [web] Migrations : Navigateur (`openInBrowser`), Stickers et emoji (`openLibrary`), Texte riche
      (`openDocEdit`), Paquets de cartes, `/apps` ; leurs tests gardés verts
- [x] 1.10 [web] Registre : `housekeep` (chargé à part, lancé au chargement des applications), `foldChatBelow` (volet
      replié, pas de nouveau repli une fois rouvert) dans `App.tsx` ; tests ; `draw` remplacé par `esn` dans les tests
      « Bientôt »
- [x] 1.11 [web] `lib/idb.ts` (ouvrir, monter de version, transaction, requête → promesse, lister les bases) ; tests
      (fake-indexeddb, Apache-2.0, en dépendance de dev)
- [x] 1.12 [web] Bibliothèque : `icons-draw.tsx` (les ≈ 54 icônes), `Switch`, jeton `--control-overlay`,
      `IconButton size="lg"`, `Toolbar size="lg"`, `Button tone="glass"` ; `?kit`, tests, `LIBRARY_CLASSES`
- [x] 1.13 [web] Bibliothèque : l'indicateur qui glisse (`useGlide`, `Toolbar`, `Segmented` en verre, réduire les
      animations) ; `?kit`, tests
- [x] 1.14 [web] Bibliothèque : `ColorPicker` (carré, teinte, opacité, hexa, clavier, sans couleur en dur) ; `?kit`,
      tests
- [x] 1.15 [web] Dépendances : `fabric` 7.4 épinglé, `perfect-freehand` ; `pnpm-workspace.yaml` (`canvas`, `jsdom`
      ignorés) ; lockfile ; garde-fou des frontières de `features/draw/editor/` dans `check-source.mjs` ; tests du
      garde-fou

L'éditeur et l'application

- [x] 1.16 [web] `editor/engine/` (interfaces `DrawEngine`, `DrawRenderer`) ; `editor/fabric/` : montage, dispose,
      thème lu dans les jetons, réconciliation `show` par id et révision, vue (zoom au pointeur, Espace, ajuster, 100 %)
- [x] 1.17 [web] Store par instance (contexte), registre des outils (`ToolDef`), `DrawEditor` et sa poignée, profil
      filtré ; tests de composant
- [x] 1.18 [web] Habillage : en-tête (nom, état, Annuler, Rétablir, Enregistrer, Aide, Fermer), colonne d'outils et
      « ⋯ », barre des couleurs fine, barre d'options, ronds (zoom, grille, envoyer), planche centrée et voile
- [x] 1.19 [web] Sélection (V) : choisir, déplacer, tourner (Maj 15°), redimensionner, proportions bloquées, flèches ;
      opérations au relâcher
- [x] 1.20 [web] Formes (U, R, O, L) : six formes, principale / secondaire, Maj, Alt, options
- [x] 1.21 [web] `draw/app/storage/` : base par portée, projets et blobs, une transaction par enregistrement, 10
      projets, 40 Mo, `persist`, le poids des projets sur l'accueil, quota, mémoire seule ; l'entretien des 30 jours (toutes les bases) ; tests
- [x] 1.22 [web] Accueil (deux départs, « Mes projets », cartes, « ⋯ », 11e projet) ; enregistrement (1 s, `pagehide`,
      Enregistrer, Fermer) ; registre : Dessin prête, `layout: 'fill'`, texte de fermeture
- [x] 1.23 [web] Fenêtre de création : format, « Animation », fond (et « Autre… »), aperçu ; image contenue ;
      précompression des imports
- [x] 1.24 [web] `DrawRenderer` (StaticCanvas depuis le document ; fait, avec `still` et « Libre » rogné), export de
      base : télécharger PNG et WebP
- [x] 1.25 [e2e] Premières étapes `draw/` : ouvrir Dessin, créer, une forme, enregistrer, rouvrir, télécharger ;
      vérification manuelle Firefox du partitionnement (un projet retrouvé d'un site à l'autre), notée « À confirmer »
- [x] 1.26 [check] Vérifié : `pnpm check`, `pnpm build`, e2e `run` et `draw`

## 2. M2 — Les outils

- [x] 2.1 [draw] Encre : contour perfect-freehand, calque d'encre (le choisi, Maj : un nouveau), 500 traits ; tests
- [x] 2.2 [web] Pinceau (B) : prévisualisation, options (taille, lissage, opacité), traits objets dans le calque
- [x] 2.3 [draw] Plume et points : nœuds, types, ajout et retrait, fermeture, forme → vecteur à la retouche ; tests
- [x] 2.4 [web] Plume (P) : clic, glisser, fermer, Entrée, double-clic, Retour arrière, Échap
- [x] 2.5 [web] Points (A) : points et poignées peints par le moteur (mode `points`, pas `createPathControls`), trois
      types, double-clic, Suppr, options
- [x] 2.6 [web] Polices : dix woff2 latin et leurs licences (OFL, Apache 2.0) dans `editor/fonts/`, chargement
      `FontFace` attendu
- [x] 2.7 [web] Texte (T) : poser, écrire sur place, rouvrir, options (police dans sa police, taille, gras, italique,
      alignement), secondaire
- [x] 2.8 [draw] Masque : traits `erase` / `restore` ; tests
- [x] 2.9 [web] Gomme (E) : calque choisi sinon sous le pointeur, Effacer / Restaurer, taille, dureté ; rendu du masque
- [x] 2.10 [web] Pot (G), Pipette (I, Alt), Main (H), Loupe (Z)
- [x] 2.11 [web] Toile et format (C) ; « Libre » qui grandit ; recadrage à l'export
- [x] 2.12 [web] Flouter une zone (K) : calque `zone`, flou et pixels de ce qui est dessous
- [x] 2.13 [draw] Aimantation : grille (16 px), repères (bords, centres, planche), Ctrl ; tests
- [x] 2.14 [web] Grille (aucune, invisible, visible), repères intelligents, Ctrl+'
- [x] 2.15 [web] Couleurs : barre fine, nuancier (16 rapides, 8 récentes, pipette, code), X, D en bascule, recolorer
      la sélection, croisement animé
- [x] 2.16 [web] Couleur avancée : `ColorPicker`, opacité, effets Ombre, Dégradé, Flou (Vitré, Grain « Bientôt »),
      aperçu sur damier, réglables sur le calque
- [x] 2.17 [web] Panneau des calques : lignes, glisser (`Sortable`), Alt+↑ / ↓, œil, verrou, renommer (double-clic,
      F2), « ⋯ », message du 11e calque
- [x] 2.18 [draw] `planMix` : vecteur composé (transformations dans les points), booléen, image ; tests
- [x] 2.19 [web] Mixer en vecteur, Combiner (paper-core à la demande), Mixer en image et Pixelliser sans saut (pixels
      entiers, angle rendu autour du centre) ; vérification au pixel en e2e
- [x] 2.20 [web] Aide : `RulesModal`, une section par outil (depuis le registre), exemples dessinés, raccourcis ; ?, F1
- [x] 2.21 [web] Raccourcis seulement avec le focus (ignorés dans un champ et pendant l'écriture d'un texte)
- [x] 2.22 [web] 360 px (options au-dessus des couleurs, « ⋯ », pastille et tiroir des calques) et panneau bas ;
      `prefers-reduced-motion`
- [x] 2.23 [e2e] Étapes `draw/` : encre (Encre 1, Maj → Encre 2), points + Ctrl+Z, texte, gomme, mixer sans saut, D,
      X, glissement du rond, focus du chat, 360 px et 420 px de haut ; captures
- [x] 2.24 [check] Vérifié : `pnpm check`, `pnpm build`, e2e `run` et `draw`

## 3. M3 — Sorties et intégrations

- [x] 3.1 [draw] Sérialiseur SVG (vecteurs, formes, textes avec police embarquée, encre, masques, ombre, flou,
      dégradé) et `svgBlockers` ; tests
- [x] 3.2 [web] Fenêtre d'export (`draw/app/export/`) : aperçu, cartes par sortie, tailles mesurées, limites ;
      télécharger PNG, WebP, SVG (grisé avec raison)
- [x] 3.3 [web] Envoyer dans le chat (`upload('chat')`, `chat:media`), stickers et emoji (`addPending`, comptes, nom
      proposé) ; Toasts, refus
- [x] 3.4 [web] Sortie mise en avant : la `ReturnPath` de la demande, en tête ; échec dit, autres sorties gardées
- [x] 3.5 [web] Visionneuse : le crayon (quatrième rond, `places`), grande version, angle ; demande à Dessin avec
      « Répondre à … avec ce dessin » ; arrivée tournée dans la fenêtre de création ; tests
- [x] 3.6 [web] Texte riche : « Modifier dans Dessin » (images seulement), sortie « Remplacer l'image du document »
      (retrouver le nœud, garder taille, alignement, légende ; image partie dite) ; tests
- [x] 3.7 [web] Coller, déposer, fichier ; SVG assaini (DOMPurify à la demande) → vecteurs
- [x] 3.8 [e2e] Étapes `draw/` : envoi au chat lu par l'autre joueur, sticker, emoji, crayon → réponse, Texte riche →
      remplacer, import SVG ; captures
- [x] 3.9 [check] Vérifié : `pnpm check`, `pnpm build`, e2e `run`, `polls` et `draw`

## 4. M4 — Animation

- [x] 4.1 [draw] Frise (modèle) : images à id stables, durées (20 ms–10 s, pas de 10), plages, visibilité, bornes qui
      glissent, actions (ajouter, dupliquer, supprimer, durée, vitesse, garder, inverser, aller-retour, une sur deux) ;
      tests
- [x] 4.2 [draw] Cellules et tampons (modèle) : mixer dans des images, gommer et peindre sur la sélection, aplatir à
      32 ; admission (800 px, 150, 20 s, 40 / 20 Mpx) et plans de réduction ; tests
- [x] 4.3 [draw] Multiplexeur WebP animé (VP8X, ANIM, ANMF, bourrage) ; tests d'octets
- [x] 4.4 [server] Test : sharp relit un WebP animé du multiplexeur (images, durées, boucle)
- [x] 4.5 [web] Décodage : `ImageDecoder` dans un worker du paquet, durées, recalage d'un second GIF ; fenêtre de
      réduction
- [x] 4.6 [web] Mémoire : bitmaps des sources, LRU des images composées, miniatures, fermeture à la sortie du projet
- [x] 4.7 [web] Frise : `ScrollArea` horizontale, lecture (Entrée), compteur, tête, sélection (Maj + clic), « , » et
      « . », pelure d'oignon, « ⋯ » ; réglette dans un panneau bas
- [x] 4.8 [web] Créer depuis zéro (choix « Animation ») ; ajouter, dupliquer ; pinceau et gomme sur la sélection
- [x] 4.9 [web] Calques : « Visible sur la sélection » (barre de plage réglable), « Mixer dans l'animation »
- [x] 4.10 [web] Sorties animées : WebP animé (envois, téléchargement), GIF (gifenc dans un worker, palette commune,
      progression), PNG de l'image courante ; tailles estimées
- [x] 4.11 [e2e] Étapes `draw/` : importer un GIF, plage 8 → 20, texte visible sur la plage, mixer dans l'animation,
      animation depuis zéro (dupliquer, pelure), envoi animé lu animé par l'autre joueur ; captures
- [x] 4.12 [check] Vérifié : `pnpm check`, `pnpm build`, e2e `run` et `draw`

## 5. M5 — Finitions et vérification

- [x] 5.1 [e2e] Suite `draw` complète (septième suite) : `tests/e2e` (script, étapes, README) ; Chrome (Firefox à la
      main : Playwright ne charge pas d'extension dans Firefox)
- [x] 5.2 [docs] CLAUDE.md (le paquet `draw`, `features/draw/`, la suite), ARCHITECTURE.md (paquet, éditeur et
      application, `openApp`, entretien, `lib/idb.ts`), notes de version
- [x] 5.3 [web] Captures du kit (`kit.mjs`) des nouvelles pièces, clair et sombre
- [x] 5.4 [check] `openspec validate add-draw-app --strict`, `pnpm check`, `pnpm build`, les sept suites e2e,
      captures ; tâches cochées

## 6. M6 — Retours du 2026-12-05

- [x] 6.1 [spec] Décisions 26 à 36 et choix 21 à 28 (`proposal.md`) ; `draw-app` (enregistrement, habillage lisible
      sur le verre, formes, « Aucune », Vitré et Grain, historique gardé, pelure, téléchargements, import SVG, 40 Mo à
      l'import, « Restaurer ») ; `ui-library` (contrôles sur le verre, curseur à valeur saisissable) ; change
      `fix-apng` (MEDIA-002)
- [x] 6.2 [web] Contraste : la cause dans `design/` (un menu, un popover, un bouton enfoncé posés sur le verre), une
      règle générale ; audit de chaque sous-option, menu, popover, panneau et fenêtre de l'éditeur ; captures clair et
      sombre ; `?kit`
- [x] 6.3 [web] Enregistrement : plus de bouton « Enregistrer » ; l'état (« Enregistré », « Enregistrement… », échec
      et « Réessayer ») ; Ctrl+S et son Toast ; tests
- [x] 6.4 [draw] [web] Historique gardé : les 10 derniers pas d'annulation avec le projet (IndexedDB), compacts, dans
      les 40 Mo ; relus à l'ouverture ; tests
- [x] 6.5 [draw] [web] Formes : triangle, cœur, bulle (modèle, chemin, SVG, icônes, options, aide) ; tests
- [x] 6.6 [web] `Slider` de `design/` (valeur saisissable, bornée, Entrée / perte du focus / Échap), partout où un
      curseur montre sa valeur ; `?kit` ; tests
- [x] 6.7 [web] Pelure d'oignon : libellé et infobulle en français, bouton à l'accent
- [x] 6.8 [draw] [web] Couleur « Aucune » : modèle, nuancier (à gauche de la pipette), barre, pot, pinceau et texte,
      recoloration, rendus et SVG ; tests
- [x] 6.9 [draw] [web] Téléchargements : WebP animé vraiment animé (octets vérifiés), image courante en WebP, APNG
      (notre multiplexeur dans `packages/draw`), GIF tramé (interrupteur « Tramage ») ; tests
- [x] 6.10 [draw] [web] Effets Vitré et Grain (modèle, rendu, aperçu, Mixer, SVG grisé) ; tests
- [x] 6.11 [web] Gomme : « Restaurer » sans liseré ; test au pixel
- [x] 6.12 [web] 40 Mo vérifiés à l'import ; SVG importé avec ses textes et ses images `data:` ; tests
- [x] 6.13 [e2e] Étapes `draw/` : état de l'enregistrement et Ctrl+S, « Aucune », téléchargements animés (octets),
      historique gardé après réouverture, Maj+clic sur une ligne de calque ; captures du kit
- [x] 6.14 [check] `openspec validate --strict` (`add-draw-app`, `fix-apng`), `pnpm check`, `pnpm build`, e2e `draw`,
      `run`, `polls`, `cards`, `decks` ; captures du contraste dans `.ai-docs/apps-004/round2/`

## 7. M7 — Retours du 2026-12-05 (2)

- [x] 7.1 [spec] Décisions 37 à 41 (`proposal.md`) ; `draw-app` (ronds centrés, menus au-dessus de l'habillage,
      défilement de la fenêtre d'export, APNG bloqué au-delà de la limite, SVG mixé au-delà de 10 calques)
- [x] 7.2 [web] Icône du bouton lecture (et de tous les ronds) centrée : la cause dans `design/`
- [x] 7.3 [web] Menus et popovers de l'habillage au-dessus de la frise, à 360 px et en panneau bas
- [x] 7.4 [web] Fenêtre d'export : les deux colonnes défilent ensemble
- [x] 7.5 [web] SVG de plus de 10 calques : mixé en un seul à l'import, la note ; tests
- [x] 7.6 [shared] [web] [server] APNG : `APNG_MAX_FRAMES` partagée (`packages/shared`), l'APNG grisé avec sa raison ;
      tests
- [x] 7.7 [e2e] Étapes `draw/` pour 2, 3 et 4 ; `openspec validate --strict`, `pnpm check`, `pnpm build`, e2e `draw` et
      `run`
