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
- [ ] 4.12 [docs] **G1** : Rémi essaie `?book-lab` et l'aperçu dans le panneau (tournage, brillance, arrivée, fonds) ;
      ajustements ; préréglage figé ; seuil de fidélité des couleurs (T-133) ; décision sur une bibliothèque de tournage
      (critères de Rémi) ; ses points ouverts sont les questions Q6-06 à Q6-12 de `.ai-docs/apps-011/QUESTIONS-6.md`
      (sens de rotation du livre fermé, tournage, brillance, arrivée, fonds, bibliothèque, seuil ΔE) — Opus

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
