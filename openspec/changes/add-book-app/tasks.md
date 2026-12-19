Tout se fait sur la branche **`feat/book-app`**, dans le worktree `../slopesque-book` ; rien n'entre dans `main` avant la validation de
Rémi (7.14). Ordre (SPEC §12.4) : M0 → M1 → (M2 ∥ M4 ∥ M7-serveur) → M3 → G1 → M5 → M6 → M7. Chaque tâche dit son
**modèle** (Opus : complexe ou créatif ; Sonnet : direct) et sa **vérification** : les scénarios de
`.ai-docs/apps-011/TESTS.md` (`TS-<zone>-*`) et, pour finir chaque jalon, la **porte** (TESTS.md §4) : `pnpm check`,
`pnpm build`, **toutes** les suites e2e (`run`, `polls`, `proposals`, `cards`, `holdem`, `coinche`, `decks`, `draw`,
`book`), `kit.mjs`, une preuve visuelle quand `design/` ou un éditeur partagé change. Une tâche coche sa case ; elle
liste dans son compte rendu les exigences (`F-`/`T-`) qu'elle couvre et joint ses captures (clair, sombre ; 360, 780,
1280 px ; 420 px de haut pour l'atelier). Un agent qui lance le serveur prend sa base et ses compartiments.

## 0. M0 — Spécification et bancs

- [x] 0.1 [docs] Créer la branche `feat/book-app` depuis `main` dans le worktree `../slopesque-book` ; copier ce
      brouillon en `openspec/changes/add-book-app/` ; `openspec validate add-book-app --strict` et
      `openspec validate --all --strict` sans erreur ; premier commit de la branche (`docs(openspec): add-book-app`) —
      Opus (orchestrateur)
- [x] 0.2 [docs] Questions ouvertes tranchées (2026-12-14) : Q5-24 A et Q5-25 C confirmés par Rémi ; Firefox dans la
      CI (TESTS.md §8, B) ; teinte 258 ; reprise de l'ambiance au retour dans l'onglet ; GO de Rémi pour le développement
- [x] 0.3 [e2e] Banc `tests/e2e/bench/book-raster.mjs` : image d'un calque `rich` (DOM → SVG `data:` → PNG à 2 600 px)
      dans Chrome et Firefox, canevas non teinté, temps ; snapDOM contre modern-screenshot contre code à nous ; choix écrit
      dans `design.md` — Sonnet · R-17, T-159
- [x] 0.4 [e2e] Banc du rendu d'une page : `still` à 300 dpi et à 2048 px, encodage WebP, mémoire, dans le panneau —
      Sonnet · R-16, T-156, T-264
- [x] 0.5 [e2e] Banc WebGL2 dans le panneau : une scène three minimale (une feuille courbée, 4 textures 2048), images/s,
      mémoire, perte de contexte, Chrome et Firefox ≥ 148 — Sonnet · T-105, R-16, R-23
- [x] 0.6 [e2e] Banc Tiptap dans un conteneur mis à l'échelle (sélection, curseur, menus) — Sonnet · R-20
- [x] 0.7 [docs] Seuils de la spec ajustés aux bancs (F-103b, T-221, T-264) et replis décidés ; rapport joint à la fiche —
      Opus

## 1. M1 — Fondations (et pièces de `design/`)

- [x] 1.1 [book] Paquet `packages/book` (`@slopesque/book`) : `package.json`, tsconfig sans `dom`, Vitest, lint, turbo ;
      `pnpm install` — Sonnet · porte
- [x] 1.2 [book] Schémas zod stricts : livre, page, `PageRef`, sons et `SoundPlan`, présentation, réglages, `ProjectMeta`,
      manifeste (`manifestVersion` 1) ; ids ULID ; `PX_PER_MM`, `mm()` / `px()` ; tests de refus et de champs requis —
      Sonnet · §5, TS-NEW-*
- [x] 1.3 [book] Invariants (§5.4 : rôles et parité des pages, `mainText`, `important`, `pin`, sons, slug, couleurs) et
      réparation au chargement ; fixtures carré, portrait, paysage — Sonnet · §5.4
- [x] 1.4 [book] Formats et géométrie : trois formats, profils de marges, couverture (débord, rabats, charnière),
      largeur de tranche ; `publish-name.ts` (pliage, forme, 4–60, `RESERVED_BOOK_NAMES`) avec sa table de cas — Sonnet ·
      F-041, F-042b, F-068, T-195b, TS-PUB-*
- [x] 1.5 [web] `BookStore` : interface, `OpfsBooks` (arborescence T-134, `createWritable`, `book.json` en dernier,
      blobs par SHA-256), `IdbBooks`, `MemoryBooks` ; même jeu de tests (`fake-indexeddb`, OPFS simulé) — **Opus** ·
      T-134, T-135, T-138, TS-STO-*
- [x] 1.6 [web] Index IndexedDB `slp-book:<portée>` (reconstruction depuis les `book.json`), verrou par livre
      (`navigator.locks`, lecture seule « Ce livre est ouvert ailleurs »), nettoyage des orphelins, poids — **Opus** ·
      T-132, T-137, F-019, TS-STO-*
- [x] 1.7 [web] `.mph` : export (zip `fflate`, sans versions), import validé (nouvel id, publication remise à zéro),
      aller-retour identique — Sonnet · F-144b, TS-STO-*
- [x] 1.8 [extension] Manifeste : `unlimitedStorage`, `downloads` facultative ; `persist()` sous Firefox dans
      `background.js` ; essais OPFS sur Firefox ≥ 148 : un test manuel de Rémi (TESTS.md §6, recette 7.14), aucun
      Firefox ≥ 148 ne tournant ici — Sonnet · T-136, R-23
- [x] 1.9 [web] `design/` : sélecteur de nombre (`role="spinbutton"`, pas, bornes) — `?kit`, test, baril — Sonnet ·
      F-009b, TS-ACC-*
- [x] 1.10 [web] `design/` : menu contextuel (clic droit, appui long, `Maj+F10`, gardé dans le panneau, Échap) — `?kit`,
      test — Sonnet · F-009b
- [x] 1.11 [web] `design/` : cadre d'application plein panneau (barre qui replie dans « ⋯ », gabarits) et champ de
      recherche (Effacer, Échap, raccourci ; recherche sans casse ni accents dans `lib/`) — `?kit`, tests — Sonnet ·
      F-009b
- [x] 1.12 [web] `design/` : icônes du livre (`icons-book.tsx`) et `QrCode` — `?kit`, tests — Sonnet · F-059, F-145i
- [x] 1.13 [web] Catalogue et registre : `book`, « Bientôt », mémoire `device`, `layout: 'fill'`, `foldChatBelow: 1400`,
      `lost`, entretien (point rouge) ; `BookApp.tsx` au premier niveau ; teinte 258 — Sonnet · F-005…F-005c,
      TS-APP-*
- [x] 1.14 [web] Réglages par portée (`slp-book-settings:<portée>`) et fenêtre Paramètres (Auteur, Stockage, Général) —
      Sonnet · F-020…F-024, TS-ACC-*
- [x] 1.15 [web] Accueil : cartes, recherche, filtres, tri, état vide, menu d'une carte, dépôt d'un `.mph`, pied du
      poids, renommer, dupliquer, supprimer définitivement — Sonnet · F-010…F-019, TS-ACC-*
- [x] 1.16 [web] Nouveau livre (formats, titre, auteur, pages paires, marges, langue, note au-delà de 48 pages, slug) —
      Sonnet · F-040…F-045, TS-NEW-*
- [x] 1.17 [web] Sauvegarde `.mph` à la main et automatique (`chrome.downloads`, permission au premier usage), rappel
      après 30 jours ; repli mémoire dit clairement — Sonnet · F-127, T-135, TS-STO-*
- [x] 1.18 [web] `scripts/book-boundaries.mjs` et son test ; `richtext-boundaries` (`HOSTS`) et `feature-imports`
      (`GOVERNED`) étendus — Sonnet · §6.2, TS-FRT-*
- [x] 1.19 [e2e] Suite `book` créée (`tests/e2e/book.mjs`, `book/`, dans `suites.mjs`) : ouvrir en développement, créer,
      chercher, Paramètres, `.mph` aller-retour, 360 px et panneau bas ; **porte M1** — Sonnet · TS-APP-*, TS-ACC-*,
      TS-NEW-*, TS-STO-*

## 2. M2 — Extensions des éditeurs (sans changement pour leurs hôtes)

- [x] 2.1 [shared] `rich-doc-book.ts` (`BookDoc`), `docText` et `syntax.ts` étendus au dialecte ; marque `font` du chat
      (clés fournies) validée par le serveur ; tests — Sonnet · T-158b, T-161b, TS-RIC-*
- [x] 2.2 [draw] Document v3 : `pin`, format `fixed`, genre `rich` ; montée v1/v2 → v3 (projets et historiques gardés) sur
      les fixtures de Dessin ; tests — **Opus** · T-158, R-21, TS-DES-*
- [x] 2.3 [draw] `ops/rich.ts` (`editRich`, `toRich`, `toPlain`, `resizeRich`, `setRichPicture`), `reframe`, `coverBox`,
      profil `nudge` et `rich` (`null` dans `FULL_PROFILE`), collage figé sans animation, 10 calques ; tests — Sonnet ·
      T-158, F-044, F-083, F-085c
- [x] 2.4 [draw] Seize polices (`FONT_KEYS`, chargeur, mesure, SVG ; licences OFL) et polices du livre (`FontRef`) ;
      tests des trois hôtes — Sonnet · T-160, T-161, R-25
- [x] 2.5 [web] `DrawEditor` : props `marks`, `layerMenu`, `onSelection`, `onClose` facultatif, titre à menu ; poignée
      `selection()`, `apply(op)` ; `still({ box })` ; `createFabric()` exporté, `kit` gardé — **Opus** · T-158, TS-DES-*
- [x] 2.6 [web] `DrawEditor` : greffon `rich` (niveau « Texte » comme une composition, tout l'habillage remplacé) et prop
      `history` (boutons et `Ctrl+Z` contextuels, une séance = un pas) — **Opus** · T-158c, F-071b, F-071e, TS-RIC-*
- [x] 2.7 [web] Texte riche : `DocEditorProfile` (`dialect`, `parts` dont `history: false`), `DocBox` (outils dans un
      conteneur de l'hôte, poignée `undo`/`redo`/`can`), `convert.ts` par dialecte, styles du livre (une marque `textStyle`
      à nous, attributs `data-`, plutôt que `TextStyleKit` : design.md §17) —
      **Opus** · T-158b, T-158c, F-072, F-072b
- [x] 2.8 [web] `BookDocView` et `fitScale` dans l'entrée légère ; menu « Police » de l'application Texte riche et rendu
      dans `DocView` (Propositions inchangé) — Sonnet · T-157, T-161b
- [x] 2.9 [web] `lib/keep-picture.ts` (le pipeline d'image du Dessin sorti de l'éditeur) ; `audioContext()` exporté à
      côté de `soundOutput()` — Sonnet · T-131, F-178c
- [x] 2.10 [e2e] Non-régression : suites `draw` (dont `v1Project`, `small`, `narrow`, exports), `proposals`, `run`
      (`richtext-*`), tests serveur `richtext*` et `proposals*`, preuve visuelle **css** des DOM de `draw`, `proposals`,
      `run` (identiques, sauf le menu « Police ») ; **porte M2** — Sonnet · R-05

## 3. M3 — Atelier

- [x] 3.1 [web] Cadre de l'atelier et gabarits (large, normal, étroit, bas) par `ResizeObserver` ; barre du livre (état
      d'enregistrement, « ‹ 3 / 14 › », « Versions ▾ », « Voir le livre », « Plein écran », « Terminer », « ⋯ ») ;
      plein écran ; note du panneau bas — Sonnet · F-059b, F-059c, F-059e, F-059h, TS-ATL-*
- [x] 3.2 [web] Hôte des éditeurs (`page/`) : `BOOK_PAGE_PROFILE`, repères (`marks`) par page et couverture, section
      « Livre » du menu de calque, ✕ caché, titre = nom de la page ; un éditeur monté à la fois — **Opus** · F-080…F-089,
      F-057, F-095, TS-DES-*
- [x] 3.3 [web] Pages : liste par planche, bande, grille, glisser-déposer, menu contextuel, page blanche automatique,
      historique de la structure, `PageUp`/`PageDown` — Sonnet · F-052, F-053, F-055, TS-ATL-*
- [x] 3.4 [web] Propriétés Page · Livre · Sons (colonne ou tiroir) ; l'élément choisi appliqué par la poignée — Sonnet ·
      F-054, F-067
- [x] 3.5 [web] Fond de page (couleur, calque de fond épinglé, « Remplir la page », appliquer à la planche / au livre) —
      Sonnet · F-060, F-090…F-093
- [x] 3.6 [web] Mode texte riche : calque `rich`, conversion simple ↔ riche, modèle « Page texte », marges, alignement
      vertical, images dans le texte (blobs du livre), dépôt d'image selon le niveau, collage — **Opus** · F-070…F-079,
      F-071b, F-071e, TS-RIC-*
- [x] 3.7 [web] `raster/` : image d'un calque `rich` (portail caché, polices et images en `data:`, attente des polices),
      ajustement automatique et alerte sous 10 pt ; une file de rendu ; preuve visuelle édition / repos — **Opus** · D-13,
      T-151, T-155, T-157, T-159, TS-RIC-*
- [x] 3.8 [web] Couvertures : surface carton + rabats, tranche (auto, texte, alerte < 6 mm), gardes — Sonnet ·
      F-061…F-069b, TS-COU-*
- [x] 3.9 [book] `print-check/` (les cinq règles, cas limites 9,9 / 10 mm et 299 / 300 dpi) ; [web] pastilles, onglet Page,
      corrections proposées, choix de l'élément — Sonnet · F-097, F-098, TS-IMP-*
- [x] 3.10 [web] Enregistrement automatique (1 s, `onAway()`), versions (enregistrer, restaurer, ouvrir en lecture,
      supprimer ; pages inchangées non recopiées) — Sonnet · F-120…F-124, TS-VER-*
- [x] 3.11 [web] Gros livres : squelette et miniatures d'abord, chargement à la demande et en fond, déchargement,
      historique borné en octets ; fixture de 120 pages — **Opus** · F-046…F-049b, TS-GROS-*
- [x] 3.12 [web] Dupliquer vers un autre format (`reframe`, fond recouvert, zone principale réajustée, alertes) — Sonnet ·
      F-044
- [x] 3.13 [e2e] Suite `book` : atelier aux quatre gabarits, pages, mode texte riche (entrer, écrire, Annuler contextuel,
      « Terminé », un trait par-dessus), couvertures, contrôle d'impression, versions ; chasse aux trous de l'atelier
      (TESTS.md §5) ; **porte M3** — Sonnet · TS-ATL-*, TS-RIC-*, T-216

## 4. M4 — Moteur 3D et porte G1

- [x] 4.1 [book-reader] Paquet `packages/book-reader` : Vite en bibliothèque (ESM + IIFE + `reader.json`), three épinglé,
      tsconfig, Vitest ; `server#build` dépend de `book-reader#build` — Sonnet · D-02, T-192
- [x] 4.2 [book-reader] Scène (T-005 dimensions, T-006 objets, T-007 empilement) : plats, tranche, feuilles, blocs de
      pages, ombre au sol ; matériaux et lumière ;
      préréglage `presets/default.json` — **Opus** · §4.2, §4.3, TS-LEC-*
- [x] 4.3 [book-reader] Courbure : `curl.ts` (contraintes de reliure, conservation des longueurs) et copie GLSL ; test
      d'équivalence (1e-3 cm) ; couvertures rigides — **Opus** · D-04, T-020…T-035, TS-LEC-*
- [x] 4.4 [book-reader] Machine à états de l'interaction (Pointer Events, proxys, seuils), tournage automatique (T-036),
      relâcher et ressort (T-037), 3 feuilles au plus (T-038), survol d'un coin (T-039),
      zoom et panoramique, rotation du livre fermé — **Opus** (tests par Sonnet) · T-040…T-056, F-153…F-159
- [x] 4.5 [book-reader] Caméra et cadrage paysage / portrait, arrivée, fonds (Uni, Étoilé, Neige), post-process three.js
      — **Opus** · T-050…T-083, F-151
- [x] 4.6 [book-reader] Textures et LOD, qualité adaptative, rendu à la demande, perte de contexte, mode test
      (`?test=1`, horloge, graine, `window.__MPH_TEST__`), accessibilité, lecteur de secours 2D, ancre `#page-7`,
      dictionnaire fr / en — Sonnet · T-090…T-112, F-161…F-163, F-009
- [x] 4.7 [web] `preview/` : hôte React du canvas, import dynamique, « Voir le livre » (`Ctrl+Entrée`, `Tab` sur la page,
      Échap), « Éditer cette page », mise à jour d'une page modifiée, moteur gardé en pause, contexte libéré — **Opus** ·
      F-101…F-103b, T-104, T-106, T-109
- [x] 4.8 [web] Animation d'accueil (une fois par vie du panneau, passable, réglage) — Sonnet · F-001…F-004
- [x] 4.9 [web] `?book-lab` (développement seulement) : Tweakpane, fixtures, `.mph`, préréglages, aides de débogage,
      scénarios — Sonnet · F-104…F-108 (un `.mph` déposé : message d'attente, branché avec 1.7 et le rendu des pages)
- [x] 4.10 [web] Budget de poids du moteur vérifié par le lint ; rien de MPH dans le morceau d'entrée — Sonnet · T-107,
      T-103, TS-FRT-*
- [x] 4.11 [e2e] Scènes du moteur en mode test (couverture fermée, planche 2, page à 50 % depuis le coin haut, zoom ×2,
      tranche, trois fonds ; aperçu du panneau) ; **porte M4** — Sonnet · TS-LEC-*, T-112
- [x] 4.12 [docs] **G1** : Rémi essaie `?book-lab` et l'aperçu dans le panneau (tournage, brillance, arrivée, fonds) ;
      ajustements ; préréglage figé ; seuil de fidélité des couleurs (T-133) ; décision sur une bibliothèque de tournage
      (critères de Rémi) ; ses points ouverts sont les questions Q6-06 à Q6-12 de `.ai-docs/apps-011/QUESTIONS-6.md`
      (sens de rotation du livre fermé, tournage, brillance, arrivée, fonds, bibliothèque, seuil ΔE) ; répondues le
      2026-12-16 (proposal 39–51 ; round r1, §8) ; restent les préréglages, réglés avec Rémi après le round r1 — Opus ; **fermée au round r9** : le rendu
      actuel et le préréglage par défaut sont ceux de la V1 (décision 120, 17.0)

## 5. M5 — Sons

- [x] 5.1 [book] `sound/` : `ambianceAt`, `soundsForSpread`, `enqueueEffect` (frise, « Silence », page de droite en
      paysage, file de 3, refus des doublons) ; tests — Sonnet · F-173…F-173e, T-274, TS-SON-*
- [x] 5.2 [web] Encodeur : `encode.worker.ts` (fichier), LAME en WebAssembly (`.wasm` séparé, licence, sources) chargé à
      l'import ; décodage, rééchantillonnage, MP3 96 / 64 kb/s ; refus d'un format illisible — Sonnet · T-270, T-273,
      F-170, F-171
- [x] 5.3 [extension] CSP `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'` (`tools/build.mjs`) ; note pour la
      revue AMO — Sonnet · T-279, R-22
- [x] 5.4 [book-reader] Moteur audio : contexte et sortie reçus, ambiances en boucle, fondus, atténuation, file, bruit de
      page, premier geste, livre fermé, pause quand on ne regarde plus ; horloge audio virtuelle en mode test — **Opus** ·
      T-272, T-275, F-174…F-177, TS-SON-*
- [x] 5.5 [book-reader] Commande du son : premier clic qui lance le son, puis jauge au survol, coupure au clic, `M`,
      toucher, volume retenu — Sonnet · F-176, F-176c
- [x] 5.6 [web] Onglet Sons : liste, import (fenêtre, type deviné, qualité, progression), frise par planche (dépôt,
      déplacement, « Tout voir »), emplacements de l'onglet Page, ♪ des pages, « Écouter depuis cette page » — **Opus**
      (frise) + Sonnet (liste) · F-175, TS-SON-*
- [x] 5.7 [web] Source du lecteur de l'en-tête, sortie unique, un seul son du livre à la fois, `onAway()` — Sonnet ·
      F-178b, F-178c, T-276
- [x] 5.8 [e2e] Suite `book` (sons) et `run` (étapes `sound*`) ; **porte M5** — Sonnet · TS-SON-*

## 6. M6 — Téléchargements

- [x] 6.1 [web] Pipeline d'export : les cibles par page (écran 2048 ou 3072 en HD, WebP 0,90 ; EPUB 1600 / 2048 ;
      PDF écran ~200 dpi ; impression 1:1 ; couverture ; miniature), cache par empreinte (mémoire et `render-cache/`), tranche et
      gardes rendues — Sonnet (revue Opus) · T-150, T-154, T-156
- [x] 6.2 [book] `bookPage` (modes `inline` et `files`, échappement testé), hash de construction déterministe (manifeste sans son
      bloc `build`, date hors du hash ; deux exports identiques testés), en-tête
      et Open Graph — Sonnet · T-170, T-174, D-11
- [x] 6.3 [web] HTML unique (`?raw` du lecteur IIFE, `data:`, `Blob` par morceaux, `save-file.ts`, taille et alerte
      > 30 Mo) et archive site — Sonnet · F-140…F-144, T-170…T-176
- [x] 6.4 [book] EPUB : OPF, XHTML (viewport, texte masqué, bouton du son), `nav.xhtml`, épine gauche / droite ; [web]
      zip `fflate` ; note Kindle — Sonnet · F-180…F-185, T-250…T-255
- [x] 6.5 [ci] EPUBCheck dans la CI (`.jar` figé, empreinte) sur les fixtures ; `pnpm check` le saute sans Java — Sonnet ·
      T-253
- [x] 6.6 [ci] Le job `e2e` installe aussi Firefox (`playwright install firefox`) ; la suite `book` rejoue X-H2, X-H3 et
      X-H5 sur le HTML téléchargé dans Firefox (`file://`, réseau coupé) ; Safari (iPhone) et Edge restent à la main (TESTS.md §6) —
      Sonnet · T-175, T-171, TS-TEL-04
- [x] 6.7 [book] Écrivain PDF en flux dans `packages/book/src/pdf/` (`@slopesque/book/pdf`, sans DOM ; boîtes, JPEG,
      ICC sRGB) ; relecture par `pdf-lib` en test — Sonnet (revue Opus) · D-14, T-260, T-261, T-263
- [x] 6.8 [web] PDF écran (pages ou planches), imprimeur (fond perdu, traits de coupe), couverture d'un seul tenant
      (géométrie : **Opus**), rapport d'impression avant, avertissements RVB et texte rasterisé, progression annulable —
      Sonnet + Opus · F-190…F-194, T-262, T-264
- [x] 6.9 [web] Terminer : Présentation (fond et options avec aperçu vivant) et Sorties (cinq, taille estimée, à 360 px en
      plein) ; une version par sortie — Sonnet · F-130…F-137
- [x] 6.10 [e2e] Suite `book` (sorties) : HTML en `file://` réseau coupé (couverture rendue, une page tourne, sons en
      `data:`), EPUB et PDF relus par leur structure, `.mph` ; `draw` (exports inchangés) ; **porte M6** — Sonnet ·
      TS-TEL-*, TESTS.md §3

## 7. M7 — Publication et recette

- [x] 7.1 [shared] Environnement `BOOKS_PUBLIC_URL`, `S3_BUCKET_BOOKS`, `BOOKS_TTL_DAYS`, `BOOKS_MAX_MB`,
      `BOOKS_PER_ACCOUNT` (refus au démarrage) ; `.env.example` ; protocole `book:*`, `hello.books` ; limites — Sonnet ·
      T-188, T-184, T-196
- [x] 7.2 [server] Tables `books` (nom unique) et `book_files`, migration ; compartiment des livres dans
      `StorageService` et son usage — Sonnet · T-185
- [x] 7.3 [server] `book:check-name`, tickets (droits, quotas, place, nom), envoi du manifeste et des fichiers (zod,
      octets, empreintes), `commit` atomique (nom pris, `og.jpg`), `book:list`, `book:extend`, `book:unpublish` — **Opus**
      · T-184, T-185, T-193, T-195…T-195c, TS-PUB-*
- [x] 7.4 [server] Service par `Host` : middleware d'aiguillage, chemins du domaine des livres, page assemblée avec le
      lecteur du serveur (`Dockerfile`), 404 « Ce livre n'est plus en ligne », en-têtes, aucun cookie, versions du
      manifeste — **Opus** · T-187, T-191, T-192, T-199, D-11, TS-PUB-*
- [x] 7.5 [server] Rétention (étape `books`, orphelins), console `books:list|show|delete|stats`, santé `services.books`,
      `services:check`, `pnpm doctor` — Sonnet · T-186, T-189
- [x] 7.6 [server] Tests `books.test.ts`, `books-serve.test.ts`, `books-retention.test.ts` (T-197), dont les balises
      Open Graph et `og.jpg` de la page servie — Sonnet · TS-PUB-*
- [x] 7.7 [infra] Bloc Caddy des livres, `pnpm deploy:prod --books` (`--check`, `--dry-run`), test sur faux docker ;
      `ADMIN.md`, `RELEASE.md` ; actions de Rémi dans `MANQUES.md` — Sonnet · T-194
- [x] 7.8 [web] `publish/` : sortie « Publier en ligne » (champ du nom et sa vérification, raisons d'indisponibilité,
      progression, annulation, reprise), « Mes livres en ligne », Prolonger, Retirer, états sur l'accueil et l'entretien
      — Sonnet · F-145…F-149b, F-145j, TS-PUB-*
- [x] 7.9 [web] Partage : Copier, Ouvrir, QR, « Envoyer le lien dans le chat » (`insertInChat`) ; l'aperçu de lien vérifié à la main en
      production à la recette (7.14) —
      Sonnet · F-145g, F-145i, F-007
- [x] 7.10 [e2e] Suite `book` à deux joueurs : publier sous un nom, le second l'ouvre sans extension, nom pris par un
      autre compte, Retirer → 404 ; aussi `E2E_STACK=1` — Sonnet · T-198, TS-PUB-*
- [x] 7.11 [e2e] Recette : parcours O1 (un livre de 12 pages), chasse aux trous complète (TESTS.md §5 : états
      intermédiaires, 360 à 1280 px, 420 px de haut, plein écran, clair et sombre), mesures de performance — **Opus** ·
      T-216, O1…O6
- [x] 7.12 [docs] `CLAUDE.md` (layout), `ARCHITECTURE.md` (section Ma Petite Histoire), `?kit` ; MPH en « prête » ;
      `--min-extension` décidé — Sonnet · SPEC §13
- [x] 7.13 [e2e] **Porte M7** : `pnpm check`, `pnpm build`, toutes les suites, tous les tests serveur, `E2E_STACK=1` —
      Sonnet
- [ ] 7.14 [docs] **Validation de Rémi** : tests manuels (TESTS.md §6), revue complète de l'interface et réponses au
      lot 6 (`.ai-docs/apps-011/QUESTIONS-6.md`, les choix par défaut du développement, reportés ensuite dans ce
      changement) ; puis fusion de `feat/book-app` dans `main` ; ARCH-005 peut commencer — Opus (orchestrateur)

## 8. Round r1 (retours de Rémi, 2026-12-16)

Rémi a essayé `ba7e6ce9` et répondu au lot 6 (proposal, décisions 39 à 51 ; design §18 ; ses mots :
`.ai-docs/apps-011/QUESTIONS-6.md`, « Réponses »). Intégré sur `feat/book-app` ; chaque correction a son test
de non-régression (unitaire, composant, e2e `book` à 780 × 620, 360 px et 420 px de haut, ou preuve visuelle) et ses
captures « après » (« avant » pour un bogue) dans `.ai-docs/apps-011/work/round-r1/`. Les choix « à confirmer » du
round : design « Open Questions ».

- [x] 8.0 [docs] Le round r1 écrit dans ce changement (proposal, design §18, exigences, ces tâches) et `SPEC.md` v0.9 —
      Opus · règle 1
- [x] 8.1 [web] R1-01 — le bouton de la page (« Page 3 ▾ ») sans cadre ni fond de groupe ; l'éditeur le garde sous
      480 px quand l'hôte donne un menu de titre (Q6-01 B) ; le menu de la page défile jusqu'au bout, 420 px de haut
      compris — Opus · F-059g, T-158
- [x] 8.2 [web] R1-02 — un seul « Voir le livre », celui de la barre du livre (plus de bouton rond dans l'éditeur) —
      Opus · F-059g, F-059h, F-101
- [x] 8.3 [web] R1-03 — le bouton de ton du Dessin dans l'atelier ; le mode texte riche toujours au même ton, synchronisé
      dans les deux sens ; l'interface du canevas, pas la barre du livre — Opus · F-059f, T-158, T-158c
- [x] 8.4 [web] R1-04 — bogue : changer de page (‹ ›, bande, clavier, frise) décale l'interface vers la gauche dans le
      panneau ; cause trouvée et corrigée ; e2e à 780 et 360 px (aucun défilement horizontal du document ni du volet,
      bord gauche de l'atelier à sa place après N changements par chaque moyen) — Opus · F-059b, T-216
- [x] 8.5 [book] [web] R1-05 — « Faire de cette page une page texte » dans le menu et les réglages de la page : la zone
      principale ajoutée aux marges sans retirer ni changer un calque ; une opération pure de `packages/book` et ses
      tests — Opus · F-070, F-075, F-089
- [x] 8.6 [web] R1-06 — « ‹ » « › » de la barre : le fond au survol épouse la pastille ronde, corrigé à la source
      (`design/`, son `?kit` et son test, si la pièce est partagée) — Opus · F-059h
- [x] 8.7 [web] R1-07 — Texte riche : « Plus d'outils » défile jusqu'au bout ; « Taille » ouvre un sous-menu (valeur
      actuelle modifiable, puis les tailles recommandées qui défilent) ; les autres réglages du menu revus de même ;
      suites `run` et `proposals` inchangées — Opus · F-072, T-158b
- [x] 8.8 [draw] [web] R1-08 — outil Insérer du profil « page de livre » : image (au centre, proportions gardées,
      couvre la zone disponible), sticker et émoji (au centre, en calque redimensionnable) par les sélecteurs de
      l'application donnés par l'hôte ; Dessin inchangé (suite `draw`) — Opus · F-084, F-084b, T-158
- [x] 8.9 [web] R1-09 — l'image de fond reçoit la correction en un bouton des calques image, par le même code — Opus ·
      F-091, F-097
- [x] 8.10 [web] R1-10 — une icône des Paramètres qui ne ressemble pas à un bouton de thème — Opus · F-010
- [x] 8.11 [web] R1-11 — au doigt, appui long puis glisser déplace une page dans la bande ; le menu de la page par son
      « ⋯ » seulement (Q6-03 B) — Opus · F-052, F-053
- [x] 8.12 [web] R1-12 — les changements de l'onglet Sons dans l'historique de la structure (importer, renommer, poser,
      retirer, fondu, supprimer…) : `Ctrl+Z` les défait, `Ctrl+Maj+Z` / `Ctrl+Y` les refont (Q6-04 B) — Opus · F-172,
      F-175
- [x] 8.13 [web] R1-13 — l'accueil attend le moteur 2 s au plus (Q6-05 C) ; un test prouve les deux cas (moteur prêt à
      temps, moteur trop lent) — Opus · F-002, F-003
- [x] 8.14 [book-reader] R1-14 — post-process simplifié : aucun halo sur les pages, couleurs claires fidèles, ombres
      naturelles sans artefact, pages nettes sans grain ; preuves visuelles avant / après dans `?book-lab` — Opus ·
      T-010…T-017, T-081
- [x] 8.15 [book-reader] R1-15 — tournage : prise dans la moitié extérieure, zone morte vers le côté qui tourne, lissage
      sans saut ni pli anguleux ; valeurs au préréglage, tests de la machine à états et de la courbure — Opus · F-153,
      T-022, T-037, T-042, T-044, T-045, T-046
- [x] 8.16 [book-reader] R1-16 — les faces intérieures des couvertures jamais cachées pendant un tournage, leurs
      textures jamais rechargées tant que le livre est ouvert — Opus · T-024, T-025, T-026, T-092
- [x] 8.17 [book-reader] R1-17 — livre fermé : recentrage exact sur la couverture, la tranche ou la quatrième près d'un
      axe (seuil choisi et dit) ; tourner ou ouvrir ensuite sans clic de plus (Q6-06 A) — Opus · F-158, F-159, T-053
- [x] 8.18 [book-reader] R1-18 — test de fidélité des couleurs : ΔE2000 moyen ≤ 6 sur la page aux couleurs connues
      (Q6-12 C) — Opus · T-133, T-018
- [x] 8.20 [draw] R1-19 — niveau texte : la boîte sous toutes les commandes du niveau (Terminé, Annuler / Rétablir, ton,
      Aide, outils, zoom), le fil à droite des outils en étroit même sur deux colonnes ; e2e en 4 tailles, clair et
      sombre (trouvé par la recette du round) — Opus · T-158
- [x] 8.19 [e2e] Porte du round r1 : `pnpm check`, `pnpm build`, toutes les suites e2e, `kit.mjs`, preuves visuelles
      (Dessin, Texte riche, Propositions inchangés hors du round) ; captures du round montrées à Rémi — Opus
      (orchestrateur)

## 9. Round r2 (second retour de Rémi, 2026-12-16)

Rémi a regardé les captures du round r1 et ajouté la reliure (proposal, décisions 52 à 55 ; design §19 ; ses mots :
`.ai-docs/apps-011/work/round-r2/remi-2026-12-16.txt` ; l'inventaire de la reliure :
`.ai-docs/apps-011/work/round-r2/binding-inventory.md`). Chaque point a son test (unitaire, composant, e2e `book` à
780 × 620, 360 px et 420 px de haut, ou preuve visuelle) et ses captures « après » (« avant » pour un défaut) dans
`.ai-docs/apps-011/work/round-r2/`. Les vrais choix : lot 7 (`.ai-docs/apps-011/QUESTIONS-7.md`, l'option ⭐ appliquée).

- [x] 9.0 [docs] Le round r2 écrit dans ce changement (proposal, design §19, exigences, ces tâches), `SPEC.md` v1.0,
      l'inventaire de la reliure et le lot 7 (`QUESTIONS-7.md`) — Opus · règle 1
- [x] 9.1 [draw] [web] R2-01 — le bouton de la page au-dessus de la barre d'outils, comme en grand format ; à droite de
      son haut seulement quand l'éditeur est à la fois étroit et bas ; test du placement et étape e2e à 360 × 620 et
      360 × 420 — Opus · F-059g, T-158
- [x] 9.2 [web] R2-02 — le contenu du verre suit son ton (texte et icônes sombres en givré, clairs en sombre, quel que
      soit le thème) par les jetons du ton et sa racine, sans couleur en dur ; contraste mesuré (4,5:1 texte, 3:1 icône)
      pour les deux tons × l'application claire et sombre sur la barre et les panneaux du Dessin, sa frise et ses menus,
      la barre du Texte riche et son « ⋯ », l'éditeur de page et son menu de titre, les sélecteurs d'Insérer ; `?kit` ;
      captures du round r1 reprises ; suites `draw` et `proposals` — Opus · F-059f, F-059i, T-158d
- [x] 9.3 [web] R2-03 — le bouton de ton dans l'application Texte riche et dans Propositions : la même pièce, la même
      préférence de l'appareil que le Dessin et MPH ; suites `run` et `proposals` — Opus · T-158d, F-059f (Q7-05)
- [x] 9.4 [book] R2-04 · modèle et montée — `Book.binding` (relié, ou non relié et sa finition), livre v2 et sa montée
      (relié), `.mph` v2 (un v1 s'importe relié), manifeste v2 (`binding` requis ; `cover` et `textures.spine` `null`
      d'un livre non relié ; v1 lu relié), l'opération pure qui change la reliure sans toucher à un calque (aller-retour
      exact), la correspondance vers l'entrée du moteur, les fixtures non reliées — Opus · D-17, F-069c, §5.2, §5.3
- [x] 9.5 [web] R2-04 · réglages — maquette d'abord (`R2-04-mockup-*.png`) ; « Reliure » et sa finition dans « Nouveau
      livre » (sélecteur de pages par 4 en non relié, aperçu sans débord) et dans Propriétés › Livre ; un changement de
      reliure est un pas de l'historique de la structure, avec sa note, les couvertures « à vérifier » ; miniatures de la
      couverture — Opus · F-040b, F-054, F-067, F-016
- [x] 9.6 [web] R2-04 · éditeur de couverture — en non relié, les couvertures éditées comme une page (repères de page,
      ni bord du carton, ni rabats, ni charnière, ni débord) ; pas d'encart « Tranche » ; « Intérieur de la couverture »
      généré comme les gardes (Q7-01) — Opus · F-057, F-061, F-062b, F-068, F-095
- [x] 9.7 [book] [web] R2-04 · contrôle d'impression — la charnière en relié seulement ; les couvertures non reliées
      contrôlées comme des pages ; les lignes du livre agrafé : multiple de 4 avec « Ajouter 2 pages » (Q7-04), plus de 64
      pages (Q7-02) ; dans Propriétés › Livre et le rapport du PDF imprimeur — Opus · F-097, F-097b, F-065b, F-098
- [x] 9.8 [book] [web] R2-04 · PDF imprimeur et PDF couverture — le PDF couverture d'un livre non relié : deux pages
      (extérieur, intérieur), sans dos, fond perdu sur les bords extérieurs, repère du pli en option, sans saisie
      d'épaisseur ; le PDF imprimeur et le PDF écran inchangés, la couverture y étant sa page — Opus · F-193b, T-262,
      F-191, F-192
- [x] 9.9 [book] [web] R2-04 · EPUB et HTML — l'image de couverture de l'EPUB et la couverture du PDF écran = la page de
      couverture d'un livre non relié ; ni l'OPF ni l'en-tête du HTML ne changent ; la reliure dans le manifeste et
      l'empreinte de construction ; aucune tranche rendue — Opus · F-181, T-174, T-156
- [x] 9.10 [server] [book] R2-04 · publication — manifeste v2 validé (reliure et `null` cohérents), v1 accepté et lu
      relié, `og.jpg` tiré de la couverture ; tests du serveur pour les deux reliures — Opus · T-192, T-193, F-136
- [x] 9.11 [book-reader] R2-04 · lecteur 3D — `EngineBook.binding` ; en non relié : ni plats, ni débord, ni charnière, ni
      tranche ; couverture et quatrième en feuilles qui se courbent comme les pages, un peu plus lourdes ; finitions
      « Impression » et « Papier » ; livre fermé sans vue de tranche, recentrage sur la couverture ou la quatrième
      seulement ; arrivée et ombre ; textures des feuilles de couverture gardées ; lecteur autonome, livre publié et
      aperçu du panneau lisent la reliure (un manifeste v1 est relié) — Opus · T-005b, T-024b, T-011b, F-157b, T-061b,
      T-092
- [x] 9.12 [book-reader] R2-04 · préréglages et Lab — le groupe `softCover` du préréglage (poids, « Impression »,
      « Papier ») avec ses valeurs par défaut pour les préréglages d'avant ; bascule de la reliure et de la finition dans
      `?book-lab`, variante non reliée de chaque livre d'exemple ; valeurs réglées avec Rémi à G1 — Opus · F-104, F-105,
      F-106, T-011b
- [x] 9.13 [e2e] R2-04 · tests — unitaires (montée, aller-retour de la reliure, repères, contrôle d'impression, PDF
      couverture, manifeste, `.mph` v1 ; moteur sans tranche, machine à états, recentrage) ; composants (« Nouveau livre
      », Propriétés › Livre) ; serveur ; e2e : faire un livre non relié, l'exporter (PDF imprimeur et couverture, HTML),
      le voir ; étape du Lab pour les deux reliures ; ΔE2000 ≤ 6 pour les deux ; contrôles structurels des sorties (nombre
      et tailles des pages du PDF, PDF couverture sans dos) ; captures `R2-04-*` — Opus · T-133, T-197, T-198
- [x] 9.14 [e2e] Porte du round r2 : `pnpm check`, `pnpm build`, toutes les suites e2e, `kit.mjs`, preuves visuelles
      (Dessin, Texte riche, Propositions hors du round inchangés) ; captures du round montrées à Rémi — Opus
      (orchestrateur)

## 10. Round r2b (réponses de Rémi au lot 7, 2026-12-16)

Rémi a répondu au lot 7 (proposal, décisions 56 à 62 ; design §19b ; ses mots : `.ai-docs/apps-011/QUESTIONS-7.md`,
« Réponses » ; la liste et le partage : `.ai-docs/apps-011/work/BASE-R2B.md`). Les valeurs du dos carré collé et leurs
sources : `.ai-docs/apps-011/work/round-r2/dos-carre-colle.md`. Chaque point a son test (unitaire, composant, e2e `book`
ou `draw` à 780 × 620, 360 px de large et 420 px de haut, ou preuve visuelle) et ses captures « après »
`R2B-0x-<quoi>-<light|dark>-<largeur>.png` dans `.ai-docs/apps-011/work/round-r2/`. La porte 9.14 du round r2 se coche
avec celle-ci (10.9).

- [x] 10.0 [docs] Le round r2b écrit dans ce changement (proposal, design §19b, exigences, ces tâches), la recherche du
      dos carré collé (`work/round-r2/dos-carre-colle.md`), `SPEC.md` v1.1, l'inventaire de la reliure, `TESTS.md` et
      `work/CONFIRM.md` — Opus (R2B-SPEC) · règle 1
- [x] 10.1 [book] R2B-02 · contrat — `Binding` à trois membres dans la version 2 (`perfectbound` et sa finition) ;
      `isSoft` élargi, `isStapled`, `hasSpine`, chaque comparaison de `kind` revue vers le bon prédicat ;
      `perfectSpineMm`, `PERFECT_PAGE_MM`, `PERFECT_COVER_MM`, `PERFECT_MIN_PAGES`, `SPINE_TEXT_MIN_MM`,
      `SPINE_TEXT_MARGIN_MM`, `PERFECT_HINGE_MM`, `PERFECT_GLUE_MM` en un bloc (`binding.ts`), aux valeurs de la recherche ;
      tests des prédicats et du dos (24, 32, 64, 74, 80, 100, 200 pages) — Opus (R2B-BIND) · D-17, F-069e
- [x] 10.2 [book] [web] R2B-02 · modèle et réglages — l'opération de reliure entre les trois (souple ↔ souple : aucun
      calque ne bouge, la finition gardée, pas de « à vérifier » ; aller-retour exact avec le relié) ; « Nouveau livre »
      et Propriétés › Livre à trois reliures (maquette `R2B-02-mockup-*` d'abord si la disposition change), finition des
      deux souples, pas de 2 pour toute reliure ; `.mph` et manifeste (trois valeurs, `cover` et `textures.spine`
      cohérents), la correspondance vers le moteur (`preview/source.ts`) — Opus (R2B-BIND) · F-040b, F-069c, F-069d,
      F-054, F-067
- [x] 10.3 [web] [book] R2B-02 · éditeur de couverture — l'encart Tranche du dos carré collé (« 5,4 mm pour 80 pages »),
      le texte à partir de 5 mm entre ses marges de 1,5 mm, le dos uni et « Dos trop fin pour du texte : N mm, il faut au
      moins 5 mm (≈ 74 pages) » en dessous ; repères des couvertures (page + charnière de 6 mm) ; contrôle (d) de la
      charnière en dos carré collé — Opus (R2B-BIND) · F-063, F-064, F-069e, F-057, F-097
- [x] 10.4 [book] [web] [server] R2B-02 · sorties — PDF couverture du dos carré collé (deux pages avec le dos, boîtes,
      repères de pli, bande de colle blanche, largeur du dos dite) ; PDF imprimeur, PDF écran, EPUB et HTML (la
      couverture en page, la tranche rendue) ; publication : manifeste v2 à trois reliures validé par le serveur (carton
      `null`, texture du dos requise) ; tests du PDF (boîtes au 1/100 mm, dos, bande) et du serveur — Opus (R2B-BIND) ·
      F-193c, F-191, F-181, T-192, T-193, T-262, T-261
- [x] 10.5 [book] [web] R2B-01 · la garde des couvertures souples — l'encart « Gardes » (auto, couleur, image) pour les
      trois reliures, sa ligne d'aide en souple ; garde bord à bord, fond perdu compris, au dos de la feuille dans le PDF
      couverture (agrafé et dos carré collé) ; le manifeste la porte comme celle du relié (champs dits dans le
      constructeur du manifeste) ; tests — Opus (R2B-BIND) · F-062b, F-062c, F-193b
- [x] 10.6 [book] [web] R2B-04 · les conseils d'impression dans le chemin d'impression — multiple de 4 avec « Ajouter N
      pages », plus de 64 pages avec « Passer en dos carré collé », moins de 32 pages en dos carré collé : dans le seul
      rapport d'impression (avant le PDF imprimeur et avant le PDF couverture), ignorables ; retirés de Propriétés ›
      Livre, sans pastille ni bandeau ; le sélecteur de « Nouveau livre » par 2 ; tests composant et e2e — Opus
      (R2B-BIND) · F-065b, F-097b, F-097c, F-098
- [x] 10.7 [book-reader] R2B-03, R2B-01, R2B-02 · moteur — deux agrafes au pli du livre agrafé (planche centrale, dos du
      livre fermé ; groupe `staples` du préréglage) ; la garde sur toute la face intérieure des couvertures souples, sans
      liseré ; le dos carré collé : couvertures souples autour d'un dos plat de `perfectSpineMm`, bloc collé, texture du
      dos (unie sous 5 mm), vue du dos et recentrage sur lui, arrivée ; `EngineBinding` à trois valeurs ; Lab (trois
      reliures, un exemple en dos carré collé, agrafes), lecteur autonome et livre publié ; ΔE2000 ≤ 6 pour les trois ;
      étapes e2e du Lab et du livre hors ligne ; captures `R2B-02-3d-*`, `R2B-03-3d-*`, `R2B-01-3d-*` — Opus
      (R2B-ENGINE) · T-005c, T-005d, T-024c, F-157b, T-061b, T-092, T-133, F-104
- [x] 10.8 [web] [draw] R2B-05, R2B-06 · éditeurs — « En faire une page de texte » pose la zone principale juste
      au-dessus du fond, sous les autres calques (un pas d'annulation ; la zone atteinte par le panneau des calques),
      tests et captures `R2B-05-*` ; l'outil Insérer offert par le profil du Dessin, un seul outil au registre, les
      sélecteurs donnés par l'hôte (frontières respectées, `CROSS_IMPORTS` sans ajout), étape e2e de la suite `draw`,
      captures `R2B-06-draw-insert-*` — Opus (R2B-EDIT) · F-070, F-084, F-084b, T-158
- [x] 10.9 [e2e] Porte du round r2b (avec la 9.14) : `pnpm check`, `pnpm build`, toutes les suites e2e, `kit.mjs`, la
      fumée du développement (`dev-smoke`), preuves visuelles (Dessin, Texte riche, Propositions hors du round
      inchangés) ; captures des rounds r2 et r2b montrées à Rémi — Opus (orchestrateur)

## 11. Round r3 (essai de Rémi sur `94d94716`, 2026-12-17)

Rémi a essayé `feat/book-app` à `94d94716` et répondu aux « à confirmer » du round r2b (proposal, décisions 63 à 76 ;
design §19c ; ses mots : `.ai-docs/apps-011/work/round-r3/remi-2026-12-17.txt` ; ses réponses : fin de
`.ai-docs/apps-011/work/CONFIRM.md` ; la liste et le partage : `.ai-docs/apps-011/work/BASE-R3.md`). Chaque point a son
test (unitaire, composant, e2e `book` ou `draw` à 780 × 620, 360 px de large et 420 px de haut, ou preuve visuelle) et
ses captures « après » (« avant » pour un défaut) `R3-xx-<quoi>-<light|dark>-<largeur>.png` dans
`.ai-docs/apps-011/work/round-r3/`. Les valeurs que le développement choisit sont écrites dans le design comme « valeur
par défaut, à confirmer par le développement » ; l'orchestrateur les aligne à la fusion.

- [x] 11.0 [docs] Le round r3 écrit dans ce changement (proposal, design §19c, exigences, ces tâches), `SPEC.md` v1.2,
      `TESTS.md` (§2.18) et le texte du livre de présentation (`work/round-r3/livre-presentation.md`) — Opus (R3-SPEC) ·
      règle 1
- [x] 11.1 [draw] [web] R3-01 — en panneau étroit et bas, quand « Page N ▾ » est à droite du haut de la barre d'outils,
      la barre prend la hauteur libérée (elle commence en haut de l'éditeur) ; si ce n'est pas faisable proprement sans
      casser la mise en page du canevas, le bouton reste au-dessus de la barre ; dans les deux cas **aucune bande vide** ;
      test du placement (aucun espace vide mesuré au-dessus de la barre) et étape e2e à 360 × 620 et 360 × 420, captures
      avant / après — Opus (R3-STUDIO) · F-059g, T-158
- [x] 11.2 [web] R3-06 — « Vérifier » dans le « ⋯ » d'une page qui a des alertes non contrôlées : il ouvre les
      propriétés sur l'onglet **« Impression »**, filtré sur **« Cette page »** ; l'onglet liste les alertes en cours,
      filtrables « Cette page » / « Tout le livre » (les lignes du livre en tête de « Tout le livre »), choisir une alerte
      d'une autre page y va ; maquette `R3-06-mockup-*` d'abord ; tests composant et étape e2e — Opus (R3-STUDIO) ·
      F-097d, F-054, F-097
- [x] 11.3 [book] [web] R3-07 — « Contrôler » / « Contrôlé » sur chaque alerte (des pages et du livre) : l'alerte
      contrôlée reste listée (libellé « Contrôlé », teinte légère), ne compte plus dans la pastille de sa page ni dans
      « N pages à vérifier », ni dans « Vérifier » ; un second clic la rend ; gardée avec le livre (`.mph`), par la clé
      de l'alerte qui comprend ce qu'elle mesure (un défaut qui change revient) ; un pas de l'historique de la structure ;
      l'alerte « Dos carré collé sous 32 pages » vérifiée présente dans le rapport ; tests du modèle (clés, aller-retour
      `.mph`, défaut changé), composant et e2e — Opus (R3-STUDIO) · F-097e, F-097, F-097c, F-098
- [x] 11.4 [e2e] R3-13 — le clic vers y ≈ 680 dans un panneau de 780 × 720 rejoué au vrai pointeur près du bord bas
      (poignée de redimensionnement du panneau, cadre de l'extension), dans les cas de l'e2e de R2B-BIND (ses reliures),
      clair et sombre ; conclusion écrite (défaut réel ou non) et correction s'il est réel, avec son test — Opus
      (R3-STUDIO) · F-059b
- [x] 11.5 [draw] [web] R3-02 — l'alignement vertical d'un texte riche rejoint l'alignement horizontal dans les outils
      d'écriture (mode texte riche), même famille de contrôle, côte à côte ; la barre du calque `rich` choisi ne porte
      plus le seul alignement vertical (un accès rapide aux deux alignements seulement s'il reste propre : choix dit dans
      le compte rendu) ; Dessin, Texte riche et Propositions inchangés hors du livre ; tests et captures — Opus (R3-TEXT)
      · F-071b, F-071f
- [x] 11.6 [draw] [web] [book] R3-03 — une **taille de police standard** : l'unité (le point, comme « Taille du texte »
      du Texte riche ; valeur par défaut, à confirmer par le développement) et son passage au canevas (`pxPerPt` du profil
      ou de l'hôte : page de livre 300 / 72, Dessin 4 / 3), la même dans l'outil Texte, le Texte riche et les pages de
      MPH ; un texte simple d'avant relu sans changer d'aspect ; tests qui mesurent la hauteur rendue d'un texte de taille
      N dans les deux éditeurs — Opus (R3-TEXT) · F-072c, F-072, T-158
- [x] 11.7 [draw] [book] [web] R3-04 — l'outil Texte (un seul, Dessin et MPH) : un clic pose un texte ponctuel comme
      aujourd'hui ; un **cliquer-glisser** trace une **zone de texte** (le texte se replie, redimensionner la zone ne
      change pas sa taille, la zone pleine fait rétrécir le texte avec l'alerte de R3-05) ; le modèle dans
      `packages/draw` (opérations pures, montée de version si le document change), annuler, conversion en texte riche
      sans perte de la zone ; tests du modèle, étapes e2e `draw` et `book` — Opus (R3-TEXT) · F-082b, F-082, F-077
- [x] 11.8 [draw] [web] R3-05 — la note de l'ajustement d'une boîte de texte : plus large que le calque si besoin
      (lisible, attachée au calque, dans la vue du canevas) ; un bouton **« Accepter la taille réduite »** qui fixe la
      taille demandée à la taille ajustée (un pas d'annulation) et fait disparaître la note ; tests composant et e2e à
      360 et 780 px, captures — Opus (R3-TEXT) · F-077c, F-077
- [x] 11.9 [book-reader] R3-08 — livre agrafé fermé : le pli **suit la couverture** (la feuille de couverture s'enroule
      autour du pli, sa couleur et sa finition), les agrafes posées dessus, **sans halo gris** (ni dans la lumière, ni
      dans l'ombre, ni sur le papier) ; aussi avec l'exemple du Lab ; test d'image (le pli autour des agrafes à ΔE2000 ≤ 6
      de la couverture sous la même lumière), étape e2e du Lab, captures avant / après — Opus (R3-ENGINE) · T-005e,
      T-005d, F-157b
- [x] 11.10 [book-reader] R3-09 — dos carré collé : après un tournage complet, la gouttière entre les deux pages est là à
      **chaque image** (le fond ne se voit jamais au pli), l'effet de tournage gardé, les pages tenues au centre ; test
      des images d'un tournage scripté — Opus (R3-ENGINE) · T-047
- [x] 11.11 [book-reader] R3-10 — la fin du tournage, toutes reliures : une **pose amortie** sans saut, qui finit nette
      et sans lenteur ; jamais la partie intérieure de la page qui tourne sous la page du dessous ; **contrôles
      mesurables** sur des images échantillonnées d'un tournage scripté (aucune image avec un trou à la gouttière, aucune
      interpénétration, vitesse continue jusqu'au repos), en tests de la géométrie et dans l'e2e du Lab — Opus
      (R3-ENGINE) · T-048, T-047, F-153, F-154
- [x] 11.12 [server] [web] [infra] R3-11 — tout lien public d'un livre (partage, « Copier », « Ouvrir », QR code, le lien
      envoyé dans le chat, les liens du lecteur, `og:url`, `og:image`, les réponses du serveur) bâti sur
      `BOOKS_PUBLIC_URL`, jamais sur `PUBLIC_URL` ; l'audit et ses tests ; le chemin de déploiement (`pnpm deploy:prod
      --books`, bloc Caddy de l'hôte des livres) prêt, **pas lancé** (un `--dry-run` qui ne touche rien au loin est
      permis) — Opus (R3-PUBLISH) · T-188b, T-188, T-194, F-145g
- [x] 11.13 [server] [book] R3-12 — `GET /` sur l'hôte des livres : le **livre de présentation** de Ma Petite Histoire
      (texte : `work/round-r3/livre-presentation.md`), lu dans le lecteur 3D des livres publiés, servi avec le serveur
      (sans fin, sans compte), régénéré par un script, sous un budget de poids ; aucune trace de Slopesque sur l'hôte des
      livres (404, 503, chrome du lecteur, titres, méta, image d'aperçu, en-têtes) : l'audit, ses corrections et un test
      qui parcourt les réponses ; texte et captures dans le compte rendu — Opus (R3-PUBLISH) · F-164e, F-164f, T-187
- [x] 11.15 [infra] R3-14 — le serveur derrière Caddy sans port sur la machine : `docker-compose.prod.yml` sans port,
      `docker-compose.proxy.yml` (le réseau du proxy) **ou** `docker-compose.port.yml` (le port, sans `PROXY_NETWORK` ;
      `pnpm stack:up` et les e2e contre la pile gardent `:23180`), `infra/compose.sh` qui choisit et dit l'exposition ;
      santé vérifiée dans le conteneur (`deploy.sh`, `healthcheck` du compose), `pnpm prod:admin` par le conteneur ;
      `caddy.sh install` sur l'amont que dit `PROXY_NETWORK` (les deux blocs sur le conteneur) ; `--check` en lecture
      seule avec l'exposition ; le workflow Release envoie les nouveaux fichiers ; la migration de la machine (ordre de la
      recréation et du rechargement de Caddy) dans `RELEASE.md`, `ADMIN.md` et les étapes de `MANQUES.md` ; tests sur le
      faux docker (`deploy.sh`, `compose.sh`, `caddy.sh`, le `run.sh` de `--dry-run` joué) — Opus (R3-INFRA) · règle 1
- [x] 11.14 [e2e] Porte du round r3 : `pnpm check`, `pnpm build`, toutes les suites e2e, `kit.mjs`, la fumée du
      développement (`dev-smoke`), preuves visuelles (Dessin, Texte riche, Propositions hors du round inchangés) ;
      captures du round r3 montrées à Rémi — Opus (orchestrateur)

## 12. Round r4 (essai de Rémi sur `307056c6`, 2026-12-17 au soir)

Rémi a essayé `feat/book-app` à `307056c6` : « on devrait être proche d'un rendu validable pour la V1 » (proposal,
décisions 77 à 85 ; design §19d ; ses mots : `.ai-docs/apps-011/work/round-r4/remi-2026-12-17.txt` ; la liste et le
partage : `.ai-docs/apps-011/work/BASE-R4.md` ; le lot 8, ses vrais choix : `.ai-docs/apps-011/QUESTIONS-8.md`, l'option
⭐ appliquée). Chaque point a son test (unitaire, composant, e2e `book` ou `draw` à 780 × 620, 360 px de large et 420 px
de haut, ou preuve visuelle) et ses captures « après » (« avant » pour un défaut) `R4-xx-<quoi>-<light|dark>-<largeur>.png`
dans `.ai-docs/apps-011/work/round-r4/`. Les valeurs que le développement choisit sont écrites dans le design comme
« valeur par défaut, à confirmer par le développement » ; l'orchestrateur les aligne à la fusion.

- [x] 12.0 [docs] Le round r4 écrit dans ce changement (proposal, design §19d, exigences, ces tâches), `SPEC.md` v1.3,
      `TESTS.md` (§2.19 et les essais de Rémi du §6, le son compris) et le lot 8 (`QUESTIONS-8.md`) — Opus (R4-SPEC) ·
      règle 1
- [x] 12.1 [book-reader] R4-01 — les agrafes du livre agrafé **posées d'avance** : dans la scène pendant toute la
      lecture, aucune bascule de visibilité selon la planche, la prise ou le tournage, cachées seulement par ce qui les
      couvre (profondeur, ou progressivement avec la feuille) ; test en mode test de l'aire visible des agrafes à chaque
      image (tournages qui arrivent à la planche du milieu et qui en partent, prise tenue et relâchée : aucun saut) ;
      la planche du milieu au repos et le dos du livre fermé inchangés ; étape e2e du Lab, captures avant / après —
      Opus (R4-ENGINE) · T-005f, T-005d
- [x] 12.2 [book-reader] R4-02 — l'**habillage** (les deux faces de la couverture et de la quatrième, les deux gardes,
      la tranche ou le dos) envoyé au GPU une fois et gardé en pleine définition tant que le livre est ouvert, à toute
      position, toutes reliures, tout niveau ; une définition moindre (1024 px) plutôt qu'une libération quand le budget
      manque ; la planche d'où l'on vient sans chargement visible ; le coût réel par reliure et par format dans le
      compte rendu ; test du compteur d'envois de textures du mode test (couverture → planche 1 → page 1 tournée
      par-dessus la garde → retour ; la quatrième ; un pas en arrière au milieu) et « aller-retour de 100 pages » vert ;
      aperçu, Lab, HTML hors ligne et livre publié — Opus (R4-ENGINE) · T-092b, T-092, T-026, T-024b
- [x] 12.3 [book-reader] R4-03 — **aucune bande claire à la gouttière** à aucun niveau de qualité : captures de chaque
      niveau (haute, moyenne, basse) × trois reliures × planches ouvertes (début, milieu, fin) et tournage (tiers,
      moitié, deux tiers) à 780 × 620 et 360 px, **avant** la correction ; le niveau qui montrait les bandes et celui
      qui était propre dits dans le compte rendu ; la correction indépendante de la densité de la grille ; test d'image
      de la colonne de la gouttière à chaque niveau ; le niveau propre identique à ses captures d'avant (au bruit
      près) ; l'explication en français du réglage de qualité (chaque niveau, son choix automatique, le Lab, l'aperçu,
      le HTML hors ligne, le livre publié) dans le compte rendu — Opus (R4-ENGINE) · T-100b, T-100, T-101
- [x] 12.4 [web] R4-04 — le curseur du texte riche dans la **couleur du texte** là où il se trouve (passage coloré,
      couleur par défaut du livre, encre du thème hors du livre), dans Ma Petite Histoire, l'application Texte riche et
      Propositions ; test de la couleur calculée du curseur, preuve visuelle des trois hôtes (clair, sombre, deux tons)
      — Opus (R4-RICH) · F-072d
- [x] 12.5 [web] [design] R4-05 — le bouton « Couleur du texte » **montre la couleur courante** (barre sous la lettre,
      liseré lisible ; « Surligner » de même), son nom accessible dit la couleur ; icône de `design/` (dans `?kit`, son
      test), couleur par une propriété nommée ; tests composant, captures — Opus (R4-RICH) · F-072e, F-072
- [x] 12.6 [web] [design] R4-06 — la **fenêtre des couleurs** sur la surface des menus de la barre (ton de verre de
      l'hôte, sinon le thème) par les pièces de `design/` (aucun re-style ; une variante de pièce, si elle manque, dans
      `design/` avec `?kit` et test) ; le test de contraste de « Le contenu du verre suit son ton » étendu à elle (deux
      tons × deux thèmes) ; captures — Opus (R4-RICH) · F-072e, F-059i
- [x] 12.7 [web] R4-07 — un **petit lecteur** dans la fenêtre « Importer un son » / « Remplacer un son », sous le nom
      du fichier, au-dessus de « Nom » : lecture / pause, progression déplaçable, temps et durée ; le fichier décodé (le
      MP3 gardé pour « Changer la qualité »), la sortie unique de Slopesque, un seul son du livre à la fois, arrêt à la
      fermeture, à la compression et au panneau caché ; pièces de `design/` d'abord ; tests composant et étape e2e
      `book` — Opus (R4-SOUND) · F-175b, F-175, F-178b
- [x] 12.8 [book] [web] [book-reader] [server] R4-08 — le **bruit de page du livre** : `pageTurnSoundId` du plan des
      sons (`null` : le froissement ; l'identifiant d'un son du livre ; l'invariant), dans la version 2 du livre, du
      `.mph` et du manifeste (lu `null` quand il manque) ; le choix « Bruit de page » de l'onglet Sons (« Aucun »,
      « Froissement (intégré) », les bruitages, « Importer un son… » en un pas, écoute) et de Terminer › Présentation ;
      la marque « Bruit de page » de la liste, la suppression qui rend le froissement (un pas, la confirmation le dit) ;
      le lecteur (décodé d'avance, au plus 3 s avec fondu, au plus 3 à la fois, repli sur le froissement) dans
      l'aperçu, le HTML hors ligne et le livre publié ; la validation du serveur (identifiant inconnu refusé) ; EPUB et
      PDF sans effet ; tests du modèle, du manifeste, du lecteur audio, du serveur (par iso), composant et étape e2e
      `book` (le son choisi entendu au tournage de l'aperçu et dans le HTML téléchargé) — Opus (R4-SOUND) · F-174b,
      F-174, F-175, T-193
- [x] 12.9 [e2e] Porte du round r4, selon la règle des séries intermédiaires : `pnpm check`, `pnpm build`,
      `db:check`, les suites `book` (587) et `draw` (411), `run` (813) et `proposals` (145), parce que `design/` et
      l'éditeur du Texte riche ont changé, `kit.mjs` et la fumée du développement, toutes vertes sur `88115287` ;
      les autres suites (`polls`, `cards`, `holdem`, `coinche`, `decks`) passent à la porte complète de 7.14 ;
      captures du round r4 montrées à Rémi, avec le lot 8 — Opus (orchestrateur)

## 13. Round r5 (essai de Rémi sur `7eefb9b7`, 2026-12-18)

Rémi a essayé `feat/book-app` à `7eefb9b7` : « on est très proche d'un résultat qui pourrait être validé pour une
première version en release » (proposal, décisions 86 à 89 ; design §19e ; ses mots :
`.ai-docs/apps-011/work/round-r5/remi-2026-12-18.txt`). Le round corrige le dernier défaut du lecteur, inscrit ses
réponses au lot 8, puis fait **la passe de qualité** de tout ce que la fonctionnalité ajoute (`git diff
main...feat/book-app`), sur la méthode d'ARCH-004, avant **la porte complète** de 7.14. Chaque correction a son test
de régression ; les règles de test de `CLAUDE.perso.md` (« Tests et travail en agents ») s'appliquent.

- [x] 13.0 [docs] Le round r5 écrit dans ce changement (proposal, design §19e, ces tâches) ; le lot 8 inscrit
      (`QUESTIONS-8.md` « Réponses », ses mots) ; les confirmations de Rémi inscrites (`CONFIRM.md`, la fiche de la
      tâche) — Opus (orchestrateur)
- [x] 13.1 [book-reader] R5-01 — **la garde traitée comme une page** : la garde (devant et derrière) passe par le même
      chemin de texture que les pages (préchargement, conservation, budget), sans cas particulier ; aucune apparition en
      tournant une page par-dessus la garde puis en revenant, pour chaque reliure (relié, agrafé, dos carré collé),
      dans le Lab, l'aperçu, le HTML hors ligne et le livre publié ; la **vraie cause** trouvée (au besoin sous un
      vrai chemin GPU, si SwiftShader la cache) et dite dans le compte rendu ; test de régression (compteur d'envois de
      textures ou test d'image, aller-retour sur la garde) ; captures avant / après — Opus · T-092b, T-092
- [x] 13.2 [docs] Lot 8 inscrit : Q8-01 A, Q8-02 A, Q8-03 A, Q8-04 A (« 1, A. 2, A. 3, A. 4, A. »), les options ⭐
      que le code fait déjà ; design §19d : ses « valeurs par défaut » de R4-08 et du réglage de qualité deviennent des
      décisions — Opus (orchestrateur)
- [x] 13.3 [all] Passe de qualité, **mesures** : graphe d'imports du code ajouté (fan-in, fan-out, cycles), code mort
      et exports inutilisés, doublons et copies au lieu de `design/` ou des éditeurs, nouvelles exceptions
      (`source-allowlist.mjs`, `CROSS_IMPORTS`, `size-exception`) encore justifiées, fichiers proches de 300 lignes,
      dépendances npm (utiles, à jour, sans doublon), code de test ou du Lab qui fuit dans l'extension, histoire dans
      les commentaires, contournements laissés par les rounds (délais relevés, relances), cohérence des noms entre
      `packages/book`, `packages/book-reader`, `features/book` et `apps/server/src/books` — Opus
- [x] 13.4 [all] Passe de qualité, **revues par zone** en parallèle : `packages/book`, `packages/book-reader`,
      `features/book` (web), `apps/server/src/books`, les éditeurs partagés et les pièces de `design/` changées, e2e et
      outils, infra et déploiement ; constats classés dans `.ai-docs/apps-011/work/AUDIT-MPH.md`, chacun « À faire »
      (aucun changement de comportement, de protocole, de schéma ni de format) ou « À décider » — Opus
- [x] 13.5 [all] Toutes les corrections « À faire », par lots aux fichiers disjoints, chacune vérifiée selon les règles
      de test (lint, types, tests des paquets touchés, étapes `--only`, celles des autres utilisateurs d'une pièce
      partagée) ; aucune « À décider » appliquée — Opus / Sonnet
- [x] 13.6 [docs] Les « À décider » dans `.ai-docs/apps-011/QUESTIONS-9.md` (format du lot 8, une ⭐ chacune, celles
      qui bloquent la release signalées) — Opus (orchestrateur)
- [x] 13.7 [docs] Les docs justes après la passe : `CLAUDE.md` (table du rangement : nouveaux paquets, fonctionnalité,
      module serveur ; commandes), `apps/web/ARCHITECTURE.md`, `RELEASE.md`, `ADMIN.md`, `tests/e2e/README.md`, ce
      changement — Sonnet
- [x] 13.8 [all] Relecture à neuf de tout le diff de la passe par un relecteur qui n'a écrit aucune correction ; ses
      constats corrigés ou portés au lot 9 — Opus
- [x] 13.9 [e2e] **Porte complète** (celle que 7.14 demande avant la validation de Rémi) : `pnpm check`, `pnpm build`,
      `db:check`, **toutes** les suites e2e (`run`, `polls`, `proposals`, `cards`, `holdem`, `coinche`, `decks`,
      `draw`, `book`), une à la fois, `kit.mjs` et la fumée du développement ; un échec de timing relancé deux fois,
      un vrai échec corrigé à sa cause — Opus (orchestrateur) ; faite sur 8265f5c9 : tout au vert (`run` 813,
      `polls` 69, `proposals` 145, `holdem` 28, `coinche` 30, `decks` 48, `draw` 411, `book` 609 avec le Lab) ; `cards`
      rouge une fois (Tarot à 5 : aucune main tirée ne permettait l'appel au Roi en 10 tables), relancée : un échec de
      timing connu (le vol de ma carte au Trou du cul), puis deux fois au vert (41/41) ; plus l'image et la pile de
      production construites sur Docker à part (son propre projet et son port) : `book` `--only publish,homeBook` (21) et
      `run` (813) contre elle, au vert
- [x] 13.10 [all] **Lot 9 appliqué** (décisions 90 à 101 ; chaque réponse dans la spec de sa capacité avant ou avec son
      code ; tests de régression) : L10-FORMAT (Q9-01 B : les compatibilités de développement retirées du livre, du
      `.mph`, du manifeste, du préréglage, du serveur, du lecteur et du Dessin ; Q9-12 b : les noms des reliures
      renommés partout, sans alias) ; L10-SERVER (Q9-02 B : le poids compté à la réception) ; L7 (Q9-09 C, Q9-10 :
      ensemble `smoke`, workflows, `timeout-minutes`, EPUBCheck à part, la suite complète à la demande et dans la porte
      locale de release ; Q9-11 A) ; L9b (Q9-03 A, Q9-12 a et c) ; L9a (Q9-12 f et i) ; L6 (Q9-12 h) ; L9c (Q9-05 A,
      Q9-06 B, Q9-12 g) ; L9d (Q9-08 A) ; orchestrateur (Q9-07 A dans la spec du Dessin ; Q9-04 A et Q9-12 d, e : rien
      à changer) — Opus / Sonnet
- [x] 13.11 [book-reader] Essai de three.js 0.187 sur une branche jetable (jamais fusionnée) : construction, types, tests
      du lecteur, étapes `--only` du Lab ; ruptures d'API, écarts visuels (captures du Lab, seuil ΔE), poids, vitesse ;
      une recommandation (monter maintenant ou garder 0.170) dans `.ai-docs/apps-011/work/round-r5/three-0187.md` — Opus

## 14. Round r6 (essai de Rémi sur `68184c87`, 2026-12-19)

Rémi a essayé `feat/book-app` à `68184c87` (proposal, décisions 102 à 104 ; design §19g ; ses mots :
`.ai-docs/apps-011/work/round-r6/remi-2026-12-19.txt`). Tests limités à chaque correction (ses mots) : unitaires et
de composants des paquets touchés, les étapes `--only` concernées ; la porte du round : `pnpm check`, build,
`db:check`, `?kit`, les étapes du livre des boutons du lecteur, de la publication, du hors-ligne et des sorties.

- [x] 14.0 [docs] Le round r6 écrit dans ce changement (proposal 102 à 104, design §19g, specs `book-publish` et
      `book-export`, ces tâches) — Opus (orchestrateur)
- [x] 14.1 [book-reader] R6-01 — ◀ ▶ − + du livre publié et du HTML téléchargé : la vraie cause, la correction, un test
      qui clique chaque bouton, les étapes e2e du livre publié et du hors-ligne qui cliquent ▶ ◀ — Opus ; fait : les
      méthodes du moteur passées détachées à `addEventListener` (« this.send is not a function » à chaque clic),
      `controls.ts` les appelle par leur objet ; `controls.test.ts` (3 tests, échouent sans la correction) ;
      `book/click-turns.mjs` dans `offline` (Chromium, Firefox) et `publish`, en échec sans la correction
- [x] 14.2 [book] R6-02 — les gardes dans l'EPUB, à leur place pour chaque reliure ; tests de l'écrivain EPUB,
      EPUBCheck, étape e2e des sorties — Opus ; fait : l'épine suit les planches (`spreadFaces`, partagé avec les
      planches du PDF écran), n + 4 pages, côtés alternés ; une image JPEG pour les deux gardes, leur face au format
      fini (celle d'un livre relié centrée, aussi pour le PDF écran) ; « Garde de devant » / « Garde de fin » ; poids
      estimé ; tests `packages/book` et web, EPUBCheck, étapes `outputs` (relié) et `binding` (agrafé)
- [x] 14.3 [web] R6-03 — « Envoyer le lien dans le chat » envoie le message ; le diagnostic du lien cliquable prouvé
      par un test (`findLinks`) ; étape e2e de la publication — Opus — fait : `Share.tsx` envoie le lien seul par
      `chat:send` (occupé pendant l'envoi, « Lien envoyé dans le chat » ou le refus dit, grisé hors d'un salon avec sa
      raison), le champ du chat n'est plus touché ; `findLinks` : `https://<domaine>/<nom>/` un lien, `127.0.0.1` jamais
      (ni en `http`, ni en `https`), `http://livres.localhost:…` un lien ; 4 tests de composants, 4 de `findLinks` ;
      étape `publish` : le message de Léa chez Hugo, du texte en développement, le champ de Léa vide (17 ✓)
- [x] 14.4 [docs] R6-04 — étude du partage du lien (`.ai-docs/apps-011/R6-PARTAGE.md`) et lot 10
      (`QUESTIONS-10.md`) — Opus ; fait : 7 questions (Q10-01 à Q10-07), Q10-04 (un livre retiré : les aperçus gardés par
      Slopesque) bloque la release ; aucun code
- [x] 14.5 [e2e] Porte du round (limitée, à la demande de Rémi) — Opus (orchestrateur) ; faite sur `2840288e` : `pnpm
      check`, `pnpm build`, `db:check`, `kit.mjs` (80 sections) au vert ; `book --only offline, offlineTurn,
      offlineFixture, offlineSoft, offlinePerfect, flatReader, outputs, binding, publish, homeBook` : 126 ✓, 0 ✗ ; pas
      de suite `run` (aucun code du chat changé) ; la porte de release refera toutes les suites

## 15. Round r7 (réponses de Rémi au lot 10, 2026-12-19)

Rémi a répondu au lot 10 (proposal, décisions 105 à 111 ; design §19h ; ses mots :
`.ai-docs/apps-011/work/round-r7/remi-q10-2026-12-19.txt`). Trois changements codés, deux maquettés avant sa décision.
Tests limités à chaque changement ; la porte du round : `pnpm check`, build, `db:check`, `?kit`, les étapes du livre
de la publication et du retrait.

- [x] 15.0 [docs] Le lot 10 écrit dans ce changement (proposal 105 à 111, design §19h, spec `book-publish`, ces tâches) et
      ses réponses dans `QUESTIONS-10.md` — Opus (orchestrateur)
- [x] 15.1 [server] R7-01 — `robots.txt` : les robots d'aperçu seuls (jetons vérifiés sur leurs documentations), les
      autres refusés, `noindex` partout ; test du serveur — Opus ; fait : un groupe `Allow: /` par robot
      (`Twitterbot`, `facebookexternalhit`, `LinkedInBot`, `Discordbot`, `TelegramBot`, `Slackbot-LinkExpanding`) puis
      `User-agent: *` / `Disallow: /` ; Googlebot, Bingbot, GPTBot, les autres agents de Meta et Slackbot simple refusés
      (test d'un appariement RFC 9309) ; `noindex` vérifié sur `robots.txt`, la page, `og.jpg` et `/`
- [x] 15.2 [book, server] R7-02 — balises (`og:site_name`, `og:locale`, type et texte de l'image, `theme-color`,
      `twitter:label/data`), icône neutre (`favicon`, `apple-touch-icon`, `/favicon.ico`), `og:image` versionnée,
      `og.jpg` ≤ ~550 Ko ; tests du gabarit et du serveur, « aucune marque » étendu — Opus ; fait : `packages/book`
      `html/site.ts` (nom du site, bleu nuit, `stageColour`, l'icône SVG), balises dans `bookPage()` (celles sans adresse
      aussi dans le fichier téléchargé, qui garde sa couverture pour icône) ; `/_/book-icon-<empreinte>.svg` et `-180.png`
      (sharp), `/favicon.ico` ; `og.jpg?v=<16 premiers caractères du build>` (livre et présentation) ; qualité 85 → 35
      puis un léger flou jusqu'à ≤ 550 000 octets ; « Pages » = les pages intérieures, comme l'atelier ; tests : 7 du
      gabarit, 3 `og-image`, 3 `book-site`, 4 `books-share`, `books-serve` étendu ; étapes `publish`, `homeBook` 25 ✓
- [x] 15.3 [server, web] R7-03 — la purge des aperçus de Slopesque au retrait, au ménage, par `books:delete`,
      `accounts:delete` et au changement de nom ; `message-updated` aux salons ouverts ; la phrase de « Retirer… » ;
      tests du serveur (dont la console) et du panneau ; étapes e2e du retrait — Opus ; fait : `BookPreviews.forget`
      (`books/book-previews.ts`) : les clés Redis par SCAN (`CacheService.drop`, jamais KEYS) et un filtre exact
      (`bookNameIn` : l'hôte des livres, le premier segment du chemin, `pipo` n'est pas `pipo-2`), les messages par
      `messages/preview-drops.ts` (par lots, marqués réécrits), un avis `book-previews-gone` entendu par
      `BookPreviewsLive` (`message-updated` aux salons ouverts, la console comme le serveur) ; appelé au retrait, au
      ménage, au `commit` (nom expiré repris, ancien nom quitté ; même nom : la clé Redis seule), par `books:delete` et
      `accounts:delete` ; ne fait jamais échouer l'appelant ; la phrase dans « Retirer… » et dans la suppression d'un
      projet en ligne de l'accueil ; tests : 8 du serveur réel (Redis, console, salon ouvert ; en échec sans la purge), 4
      de `bookNameIn`, 1 du réducteur ; étape `publish` 19 ✓ (en e2e l'adresse est une IP : aucun aperçu n'y existe)
- [x] 15.4 [docs] R7-04 — maquettes : Q10-05 A / B / C côte à côte (clair, sombre ; en ligne, hors ligne ; « Lire » par le
      menu des liens) et Q10-07 a (« Partager » dans le lecteur publié, repli « Copier le lien ») ;
      `.ai-docs/apps-011/MAQUETTES-R7.md` et ses captures ; aucun code de produit — Opus ; fait : 60 captures
      (`.ai-docs/apps-011/work/round-r7/mockups/shots/`), le harnais relançable (`…/mockups/harness/run.sh`, port
      24110) ; constat : A ne marche pas en développement tant que l'adresse y est une IP (décision 105 : pas de lien,
      donc pas d'aperçu) ; l'état hors ligne de A avec sa phrase demande un petit champ du protocole ; sur un téléphone,
      « Partager » va seul dans le coin haut droit (la barre est pleine)
- [x] 15.5 [e2e] Porte du round (limitée) — Opus (orchestrateur) ; faite sur `ea98c9b2` : `pnpm check`, `pnpm build`,
      `db:check`, `kit.mjs` (80 sections) au vert ; `book --only publish,homeBook` : 26 ✓, 0 ✗ ; pas de suite `run` :
      le chemin d'envoi et d'aperçu du chat n'a pas changé (une constante exportée, une méthode ajoutée au cache, un
      service ajouté au module des messages, tous couverts par les tests du serveur de `pnpm check`) ; la porte de
      release refera toutes les suites

## 16. Round r8 (choix de Rémi sur les maquettes R7, 2026-12-19)

Rémi a choisi sur `MAQUETTES-R7.md` (proposal, décisions 112 à 117 ; design §19i ; ses mots :
`.ai-docs/apps-011/work/round-r8/remi-2026-12-19.txt`). Tests limités à chaque changement ; la porte du round : `pnpm
check`, build, `db:check`, `?kit`, les étapes du livre de la publication, de l'accueil publié, du hors-ligne et du
lecteur 2D, et la suite `run` entière (le chat change : une sorte de message, le registre des lignes, la mémoire du
chat).

- [x] 16.0 [docs] Le round r8 écrit dans ce changement (proposal 112 à 117, design §19i, specs `book-publish`,
      `book-reader`, `chat-activity`, `admin-console`, ces tâches ; 15.2 à 15.4 cochées, faites au round r7) et les
      réponses dans `QUESTIONS-10.md` et `MAQUETTES-R7.md` — Opus (orchestrateur)
- [x] 16.1 [shared, server, web] La carte du livre dans le chat (Q10-05 B) : sorte `book`, intention `book:send`,
      couverture réduite `/<nom>/cover.webp`, `BookFollow` (cartes et aperçus suivent le livre), la ligne
      `features/book/chat-line.tsx` ; tests du protocole, du serveur (10, `books-card.test.ts`), du panneau (6 + réducteur
      + publication) ; étape `publish` (Hugo voit la carte, « Lire », hors ligne au retrait) — Opus
- [x] 16.2 [book-reader] « Partager » et son menu (Q10-07 a, décision 113) : l'étude `R8-PARTAGE-MENU.md`, le bouton à
      sa place, le menu (« Copier le lien », un trait, la rangée d'icônes rondes, « Plus… »), Simple Icons CC0 et son
      avis, la construction qui refuse l'avis manquant ou une marque de Slopesque ; tests du lecteur (27), étapes
      `publish`, `offline` (Chromium, Firefox), `flatReader` ; captures clair et sombre, ordinateur et téléphone — Opus
- [x] 16.3 [shared] Le protocole 3 (`PROTOCOL_VERSION`), le refus de l'extension 0.2.x testé, la clé de la mémoire du
      chat ; `RELEASE.md` : la prochaine release est `pnpm release 0.3.0 --min-extension` (portée « tout ») — Opus
- [x] 16.4 [server] La console : `books:list` et `books:show` disent les pages intérieures et les images de page
      (colonnes `author`, `interior_pages`, migration `0019`) ; `books:delete` dit les cartes passées hors ligne ;
      `ADMIN.md` — Opus
- [x] 16.5 [docs] Ce qui reste avant la release : `.ai-docs/apps-011/AVANT-RELEASE.md` (Essentiel, Recommandé, Peut
      attendre), sans développement — Opus
- [x] 16.6 [e2e] Porte du round (limitée) — Opus (orchestrateur) ; faite sur `ddbef149` : `pnpm check` (dont
      `db:check`), `pnpm build`, `kit.mjs` (80 sections) au vert ; `book --only publish, homeBook, offline, offlineTurn,
      flatReader` : 71 ✓, 0 ✗ ; la suite `run` entière : 813 ✓, 0 ✗ (le chat a changé : une sorte de message, le
      contexte des lignes, la clé de la mémoire du chat ; `run.mjs` n'a pas de filtre d'étapes) ; la porte de release
      refera toutes les suites

## 17. Round r9 (le QR code, G1 fermé, le Lab au développement, 2026-12-19)

Rémi valide le partage et le menu du round r8, ferme G1 et demande le téléchargement et la copie du QR code (proposal,
décisions 118 à 121 ; design §19j ; ses mots : `.ai-docs/apps-011/work/round-r9/remi-2026-12-19.txt`). Tests limités à
chaque changement ; la porte du round : `pnpm check`, build (développement et `SLOPESQUE_RELEASE=1`), `?kit`, les
étapes du livre touchées. La vérification complète vient après la validation de Rémi (décision 121).

- [x] 17.0 [docs] Le round r9 écrit dans ce changement (proposal 118 à 121, design §19j, specs `book-publish` et
      `book-app`, 4.12 fermée) et les réponses dans `AVANT-RELEASE.md` — Opus (orchestrateur)
- [x] 17.1 [web] « Télécharger le QR code » (PNG, JPG, SVG) et le menu du clic droit sur le code (« Copier l'image »,
      les téléchargements), au clavier aussi ; tests du composant (formats, modules, presse-papiers, menu), étape
      `publish` ; captures clair et sombre à 780 et 360 px — Opus
- [x] 17.2 [book-reader, tools] Le Lab hors de toute construction publiée : la construction du lecteur échoue si un
      module du Lab entre dans `reader.iife.js` ; la sonde de l'extension publiée et l'image du serveur vérifiées — Opus
      (`tools/built.mjs` : `labOnlyModules`, `labProblems`, sur les identifiants de modules ; la sonde : `tp-rotv` au lieu
      de `tweakpane`, que Tweakpane minifié n'écrit pas, et `GTAOShader` ; `@slopesque/book-reader/lab` réservé à
      `features/book/lab/` par `book-boundaries`. L'entrée `lab` reste construite hors de `pnpm dev` : le kit, les tests
      du web et l'e2e du Lab la lisent dans `dist/`, et rien de publié ne la copie)
- [x] 17.3 [tools] Le coût du Lab dans `pnpm dev`, mesuré (démarrage, mémoire, processeur au repos, sans l'ouvrir puis
      ouvert) ; l'option de lancement seulement si la mesure la justifie — Opus. Mesuré le 2026-12-19 (médianes de 3
      démarrages à froid par variante, alternés, cache de Vite vidé ; la machine portait le `pnpm dev` de Rémi au
      repos), avec le Lab contre sans lui (la branche `?book-lab` de `main.tsx` et l'entrée `lab` retirées) : Vite prêt
      en 196 contre 183 ms, dépendances pré-groupées en 1,41 contre 1,45 s (Tweakpane en plus : 227 Ko, une fois, dans
      le cache), panneau chargé en 3,1 contre 3,2 s, mémoire au repos 517 contre 503 Mo (écart de ±30 Mo d'un essai à
      l'autre), processeur au repos 0,23 % contre 0,23 %, 2 238 surveillances de fichiers des deux côtés ; la
      reconstruction ESM du moteur, chaude comme dans la surveillance, 189 contre 197 ms (12 essais ; `lab.js` :
      63 Ko, 16 Ko gzip). Seuil fixé : 10 % sur le démarrage, le premier chargement ou la mémoire, 0,5 point de
      processeur au repos, ou une reconstruction mesurablement plus longue. Aucun n'est atteint : **pas d'option**, la
      méthode actuelle reste (décision 120). Ouvert : 5,2 s jusqu'au Lab prêt (SwiftShader), +55 Mo pour Vite, aucune
      nouvelle optimisation de dépendances ni rechargement
- [x] 17.4 [e2e] Porte du round (limitée) — Opus (orchestrateur) ; faite sur `d06aaa49` : `pnpm check` (dont
      `db:check` ; schéma inchangé), `pnpm build` et `SLOPESQUE_RELEASE=1 pnpm build` (la sonde de la release au vert),
      `kit.mjs` (80 sections) au vert ; `book --only publish, studio, titleMenu, outputs, homeBook` : 113 ✓, 0 ✗ ;
      `draw --only playAndMenus, escapeMenu, evolutionMenu, layerSections, insert` : 51 ✓, 0 ✗ (`design/` change : un
      menu flottant ouvert depuis une fenêtre passe au-dessus d'elle, ses autres utilisateurs essayés) ; la
      vérification complète viendra après la validation de Rémi (décision 121)
