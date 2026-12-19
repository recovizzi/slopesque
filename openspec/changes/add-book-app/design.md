## Context

Le mode applications de Slopesque (`features/apps/` : catalogue, registre chargé à la demande, `openApp`, `appSlot`)
accueille déjà Dessin, Texte riche, Propositions… Dessin a un éditeur réutilisable par profil (`features/draw/editor/`,
`EditorProfile`, `DrawEditorHandle`, niveaux et compositions) et un modèle pur (`packages/draw`) ; le Texte riche a un
éditeur par profil (`features/richtext/editor/`, `DocEditorProfile`, `DocEditorHandle`). Le panneau fait 780 × 620 px
par défaut, 360 × 420 au plus petit ; la CSP de l'extension est `script-src 'self'` ; le son passe par une sortie unique
(`lib/sound-output.ts`) et un lecteur dans l'en-tête (`features/sound/`). Le serveur sait recevoir des images par ticket
(`src/media/`), servir une page stricte (`/embed/youtube/:id`), purger chaque heure (`upkeep/retention`).

La spec `.ai-docs/apps-011/SPEC.md` v0.7 (hors du dépôt) détaille tout ; ce document en garde les décisions
d'architecture, avec leur raison et l'alternative rejetée (§ cités : ceux de la spec). Les études qui les justifient :
`.ai-docs/apps-011/research/{editors,platform,extension,publish}.md` (essais dans Chrome 151 et Firefox 132).

## Goals / Non-Goals

- **Buts** : une application complète (créer, voir en 3D, télécharger, publier) qui **réutilise** les éditeurs et la
  bibliothèque sans les copier ni changer leur comportement pour leurs hôtes ; un modèle pur et un moteur portables (une
  version indépendante plus tard) ; un atelier utilisable de 360 px au plein écran ; un serveur qui fait foi et
  n'exécute jamais rien d'un joueur ; des garde-fous automatiques pour chaque frontière.
- **Hors buts** : application autonome, onglet, Tauri, animation dans les livres, signalement, collaboration, stockage
  par appareil, atelier en anglais.

## Decisions

### 1. Une application, deux paquets, un dossier, un module (D-08, D-12, §6)

`packages/book` (`@slopesque/book`) : le modèle pur — schémas zod du livre, de la page, des sons, du manifeste et des
réglages, invariants (§5.4), conversions mm ↔ px (`PX_PER_MM = 300 / 25,4`), repères, contrôle d'impression, frise et
file des sons, règles du nom d'adresse, gabarit `bookPage`, EPUB, écrivain PDF, arbre du `.mph`. Sans DOM ni React ni
three ; dépend de `draw`, `shared`, zod. `packages/book-reader` (`@slopesque/book-reader`) : le moteur three.js **et** le
lecteur autonome (entrée IIFE), sans React ni `draw` ; de `book`, il importe des fonctions pures (préréglage validé,
frise et file des sons, géométrie, identifiants de la page : §17) ; sorties ESM (l'atelier) et IIFE (fichiers et
serveur, sans Zod). `apps/web/src/features/book/` : `BookApp.tsx` (entrée de premier niveau), `home/`,
`studio/`, `page/` (hôte des éditeurs), `raster/`, `preview/`, `sound/`, `storage/`, `export/`, `publish/`, `lab/`.
`apps/server/src/books/`. Sens : `engines` ← `shared` ← `draw` ← `book` ← `apps/*` ; `book-reader` → `three`.

Raison : le moteur et le modèle restent utilisables hors de Slopesque ; le serveur valide les manifestes et sert le
lecteur avec les mêmes paquets. Rejeté : un projet séparé du monorepo (décision du 2026-12-14) ; un troisième paquet
`book-runtime` (le lecteur n'est que le moteur avec une entrée : une seule frontière à three suffit) ; le modèle dans
`features/book/` (inaccessible au serveur).

### 2. Toute page est un document du Dessin (D-09, §3.7, §3.8)

Une page de MPH = `{ id, name, role, draw: DrawDocument, mainText, important, history, … }` : le document du Dessin est
inchangé, ce qui est propre au livre vit à côté. L'éditeur est **le vrai** `DrawEditor`, monté avec `BOOK_PAGE_PROFILE`
(format `fixed`, 300 dpi, fond perdu de 3 mm sur les quatre bords, tous les outils sauf « Toile et format », pas
d'animation ni de composition, 10 calques par niveau, flèches au mm) ; un éditeur monté à la fois (`key = pageId`) ; les
autres pages rendues sans montage (`DrawRenderer`). « Page texte » est un modèle (un calque `rich` « zone principale »).

Rejeté : deux sortes de pages (deux éditeurs à faire tenir dans 360 px, Q5-08 A) ; copier les éditeurs dans des paquets
de MPH (la règle de reprise de la v0.5, caduque).

### 3. Le Dessin étendu par profil et props facultatives (T-158, T-158c, §11.4)

`packages/draw` passe en **document v3** : `pin: 'bottom' | null` sur chaque calque (le calque de fond), format
`fixed`, genre `rich` (`w`, `h`, `doc: BookDoc`, `valign`, `fit`, `picture`, `pictureKey`), opérations pures
`ops/rich.ts`, `reframe`, `coverBox` ; montée v1/v2 → v3 dans `upgrade.ts` (`pin: null`), historiques gardés compris.
Le profil gagne `nudge` et `rich` (`null` dans `FULL_PROFILE` : Dessin n'a pas le mode texte riche, Q5-14 B). L'éditeur
gagne des props **facultatives** : `marks` (repères peints et aimantés, couleurs des jetons), `layerMenu`,
`onSelection`, `onClose` facultatif, un titre à menu, le greffon `rich` (`{ Box, picture(layer, blobs) }`) qui, dans le
niveau texte, remplace **tout l'habillage** (ne restent que la vue, le fil, « Terminé », Annuler / Rétablir) et la prop
`history` (`undo`, `redo`, `can`) qui remplace l'historique du Dessin dans ces boutons et `Ctrl+Z` tant que l'hôte la
donne ; la poignée gagne `selection()` et `apply(op)` ; `still({ box, maxSide })` rend une boîte ; `createFabric()` est
exporté par l'entrée ; un `kit` est gardé entre montages. FONT_KEYS passe à seize polices (R-25), chargées à la demande.

Raison : la méthode des compositions existe déjà (niveaux, fil, « Terminé ») ; une prop absente = l'ancien comportement,
donc Dessin et Propositions ne changent pas et leurs suites e2e en sont la preuve. Rejeté : un éditeur de page propre à
MPH ; un mode texte riche dans Dessin dès maintenant (Q5-14 B).

### 4. Le Texte riche dans une boîte, dialecte « livre » (T-158b, T-161b)

`packages/shared/src/rich-doc-book.ts` : `BookDoc` = `RichDoc` + marque `textStyle { color, font, size }`, `highlight`,
`lineHeight` et `justify` sur les blocs, `media.ref` = empreinte d'un blob du livre ; moins mentions, emoji du salon,
GIF, stickers, tableaux, cases, code, liens. Le serveur et le chat ne le voient jamais. `DocEditorProfile` gagne
`dialect: 'chat' | 'book'` et `parts` (dont `history: false`, qui retire Annuler / Rétablir de `Tools.tsx` et de « Plus
d'outils ») ; `DocBox` monte le même `useDocEditor` sans titre ni pied ni action, outils rendus dans un conteneur de
l'hôte, salon donné par l'hôte (images locales), poignée `undo` / `redo` / `can`. L'entrée légère exporte `BookDocView`
et `fitScale`. Le chat gagne la marque `font` (seize clés fournies, validées par le serveur) et un menu « Police » dans
l'application Texte riche (Q5-13) ; `PROPOSAL_PROFILE` inchangé.

Rejeté : une barre du texte riche « à la place des outils du Dessin » avec ses propres Annuler / Rétablir (maquette v1) :
remplacé par l'interface du Texte riche rangée comme dans son application, sans outil en double (Q5-12) ; une copie de
Tiptap dans MPH.

### 5. L'hôte relie les deux éditeurs ; le calque `rich` en image (D-13, T-151, T-157, T-159)

Les éditeurs ne s'importent pas l'un l'autre (`draw-boundaries`, `richtext-boundaries`) : `features/book/page/` monte
`DrawEditor` avec le greffon `rich` dont la `Box` est un `DocBox`. Au repos, un calque `rich` est une **image PNG**
calculée par l'hôte à la taille de la boîte, 300 dpi, depuis `BookDocView` dans un portail React caché : polices et
images inlinées en `data:`, `document.fonts.ready` attendu, SVG `foreignObject` passé en URL `data:` (jamais `blob:`,
qui teinte le canevas dans Chrome). L'ajustement est une recherche dichotomique sur `--book-scale` (`fitScale`), gardée
dans `fit.scale`. L'image et l'écriture forment un pas d'annulation. La capture DOM est **notre propre sérialiseur**
(≈ 1 Ko : clone aux styles calculés, seules les polices employées inlinées), choisi au banc de M0 (§15) ; snapDOM (MIT)
reste le repli, chargé à la demande, si un cas du dialecte (émoji, image, liste) échoue aux tests de M3. Elle ne vit que
dans `raster/`.

Raison : le moteur, les miniatures, la 3D et les exports n'ont rien à savoir du texte riche ; ce qu'on voit en écrivant
est ce qu'on obtient. Rejeté : mettre le texte riche en page dans Fabric (`Textbox` par bloc), moins fidèle — gardé comme
**repli** si le banc montre une capture trop lente ou infidèle (R-17).

### 6. Stockage : OPFS + index, illimité, sauvegardes `.mph` (D-10, §7b)

Dans le panneau, le sélecteur de dossier et la demande de droit sont refusés, l'accès se perd au redémarrage, Firefox
n'a pas l'API (essayé) : pas de dossier vivant. À la place : OPFS sous `book/<portée>/projects/<id>/` (une page par
fichier, `book.json` écrit en dernier, `createWritable()` atomique par fichier, blobs par SHA-256), un index IndexedDB
`slp-book:<portée>` (l'accueil liste sans ouvrir OPFS, reconstructible), `unlimitedStorage` (quota levé, pas
d'éviction, sans avertissement), `persist()` sous Firefox depuis le service d'arrière-plan, un verrou par livre
(`navigator.locks`). Interface `BookStore` (modèle : `ProjectStore` du Dessin), trois implémentations (`OpfsBooks`,
`IdbBooks`, `MemoryBooks`) testées par le même jeu. Le `.mph` (zip `fflate`, sans les versions) sert au partage et aux
sauvegardes ; les automatiques passent par `chrome.downloads` (permission facultative, `conflictAction: 'overwrite'`).
Paramètres : `localStorage` `slp-book-settings:<portée>`, jamais `appSlot` (effacé à la fermeture).

Rejeté : les règles du Dessin (IndexedDB seule, 10 projets, 30 jours : Q5-15 A) ; « Copier dans un dossier »
(Chrome seul, depuis un onglet qui n'existe plus : Q5-16 A, Q5-02 B) ; le stockage sur le serveur (les projets restent
à l'auteur).

### 7. Rendu des pages (§8)

Une page n'existe qu'une fois, son document. `DrawRenderer.still({ box, maxSide })` fait trois cibles : écran (format
fini, 2048 px + 512 px), impression (format fini + fond perdu du bon côté, 1:1), couverture (surface entière) ; les
miniatures (256 px) en quittant une page. Empreinte d'une page = SHA-256 du JSON canonique + blobs + version du rendu +
taille ; cache en mémoire et `render-cache/` d'OPFS ; une seule file de rendu (priorité à la page visible, annulation).
Tranche et gardes = petits documents du Dessin faits par `packages/book`. Plus tard, si besoin : `OffscreenCanvas` dans
un worker (possible dans les deux navigateurs).

### 8. Le moteur 3D dans le panneau (D-01, D-02, D-04, D-15, §4)

three.js (WebGL 2, MIT), cœur TypeScript sans React, un petit hôte React dans `preview/` qui donne son canvas (aucun
élément construit à la main). Courbure maison : pli sur un cylindre avec les contraintes de la reliure, une référence
`curl.ts` et une copie GLSL injectée dans `MeshStandardMaterial`, testées équivalentes (1e-3 cm). Post-process par les
modules de three.js (bloom, SMAA, sortie ; vignette et grain dans une passe à nous). Chargement en trois niveaux : MPH
sans three ; le moteur à la première animation ou au premier aperçu, gardé (rendu en pause) ; le reste (capture,
zip, encodeur, PDF, lecteur IIFE en texte) à la demande. Budgets : l'entrée du moteur et le lecteur autonome ≤ 250 000 octets gzip chacun,
three.js et ce qu'ils importent de `book` compris (vérifié par la construction du moteur, qui garde aussi la mention de licence MIT de three.js), textures ≤ 128 Mo dans le panneau (GPU partagé avec la page), contexte libéré en quittant. Mode test
déterministe (`?test=1`, horloge virtuelle, graine fixe, `window.__MPH_TEST__`). Préréglage par défaut versionné
(`presets/default.json`), figé après la porte **G1**.

Rejeté : WebGPU (le livre téléchargé doit s'ouvrir partout) ; `postprocessing` (Zlib, 113 Ko) ; une bibliothèque de
tournage de pages (seulement si libre, légère, simple et vraiment utile ; Rémi garde notre moteur, Q6-11 A, 2026-12-16) ;
React Three Fiber (le lecteur exporté n'embarque pas React). Le post-process et le geste du tournage sont repris au round
r1 (§18).

### 9. Le lecteur construit une fois, puis assemblé (D-07, §9.1–9.3)

`book-reader` construit une IIFE classique (`reader.iife.js`, `reader.css`, `reader.json { hash, manifestVersions }`).
Le web l'embarque en texte (`?raw`, morceau chargé à l'export) ; l'image du serveur le construit aussi et le sert sous
`/_/reader-<hash>.js`. Le fichier unique : `bookPage` en mode `inline` (manifeste en `<script type="application/json">`,
textures et sons en `data:`, décodés par base64 → `Blob` → `createImageBitmap`), assemblé en `Blob` par morceaux et
enregistré par `lib/save-file.ts`. Raisons : un module est bloqué en `file://`, WebGL refuse les images `file://`,
`showSaveFilePicker` est refusé dans le panneau ; l'export prend quelques secondes, sans outil de construction chez le
joueur. Le manifeste porte `manifestVersion` ; le lecteur lit une plage `[min, max]`. Le job `e2e` de la CI installe
aussi Firefox et y rejoue l'ouverture hors ligne, la couverture, une page qui tourne et les sons décodés (TESTS.md X-H2,
X-H3, X-H5) : c'est le fichier que la famille ouvrira, souvent dans Firefox, où WebGL et le décodage des `data:`
diffèrent. Rejeté : Firefox à la main seulement (un écart se verrait tard) ; WebKit sous Linux (n'est pas Safari ; le
téléphone de Rémi le couvre mieux).

### 10. EPUB et PDF maison (D-14, §9.8, §9.9)

EPUB 3.3 à mise en page fixe : XHTML et OPF par des fonctions pures de `packages/book` (échappement testé), pages en
JPEG avec le texte masqué pour l'accessibilité, sons MP3 avec un bouton lecture, zip `fflate` (`mimetype` d'abord, non
compressé) ; EPUBCheck (Java, `.jar` figé) dans la CI seulement. PDF : un écrivain à nous, pur, dans
`packages/book/src/pdf/` (`@slopesque/book/pdf`, importé à la demande par `features/book/export/`, qui lui passe les
pages en JPEG une à une) (≈ 200 lignes : une image JPEG
par page, `MediaBox ⊇ BleedBox ⊇ TrimBox`, le fond perdu en haut, en bas et au bord extérieur seulement — côté reliure,
`BleedBox` = `TrimBox` —, profil ICC sRGB), qui **écrit en flux** vers des `Blob` (une page à 300 dpi
encodée puis libérée) ; `pdf-lib` reste une dépendance de test (relecture des boîtes). Rejeté : `pdf-lib` à l'exécution
(plus publié depuis 2021, tout en mémoire) ; PDF/X-4 et texte vectoriel (pistes futures).

### 11. Sons : MP3 dans le panneau, une sortie (§3.13, §9.10)

Import : `decodeAudioData`, rééchantillonnage 44,1 kHz, MP3 par **LAME en WebAssembly** dans un worker **fichier** (un
worker `blob:` est refusé par Firefox), chargé à l'import d'un son ; CSP `script-src 'self' 'wasm-unsafe-eval'` (sans
avertissement, essayé) ; le `.wasm` séparé avec sa licence LGPL (la seule exception admise, Q5-18). Lecture : le moteur
audio de `book-reader` **reçoit** son `AudioContext` et son nœud de sortie (dans le panneau : `soundOutput()` et
`audioContext()` de `lib/sound-output.ts`), joue les ambiances en boucle (`AudioBufferSourceNode`), les fondus et
l'atténuation par rampes, la file des bruitages ; les règles (frise, file) sont des fonctions pures de `packages/book`.
L'aperçu inscrit **une** source dans le lecteur de l'en-tête ; `onAway()` coupe en fondu et l'aperçu attend le bouton
lecture ; un livre publié ou téléchargé reprend son ambiance en fondu au retour dans son onglet. Commande du son du lecteur :
jauge au survol, coupure au clic, refaite en DOM simple dans `book-reader` (pas de React). Rejeté : Opus par WebCodecs
(lecture incertaine sur Apple Books et les vieux Safari) ; un contexte audio à part dans le panneau (le volume général ne
s'appliquerait pas).

### 12. Publication : le serveur assemble, sert par `Host`, garde 30 jours (D-11, D-16, §7c)

Le panneau envoie un manifeste JSON (zod) et des fichiers WebP et MP3 (validés par leurs octets) ; le serveur écrit la
page avec `bookPage` (mode `files`) et **son** lecteur : aucun HTML ni script d'un joueur. Flux : `book:check-name`
(pendant la saisie) → `book:get-ticket` (WebSocket : droits, quotas, place, nom) → `PUT /api/books/upload/manifest`
(HTTP, `X-Ticket`, rend les empreintes manquantes) → `PUT …/files/:sha256` (un fichier par requête : Caddy coupe à
40 Mo, le WebSocket à 64 Ko) → `POST …/commit` (une transaction : nom pris, manifeste, `og.jpg`, bascule ; les anciens
fichiers supprimés après). **Deux clés** : un `id` interne (UUID, préfixe des fichiers dans RustFS, jamais montré) et le
**nom** choisi (index unique, une ligne n'existe que tant que le livre est en ligne ; prendre un nom supprime d'abord
une ligne expirée qui le porte). Service : le même Nest, le même port ; un middleware aiguille par l'en-tête `Host`
(hôte des livres : seulement les routes des livres ; hôte de l'API : jamais elles) ; CSP stricte sans `unsafe-inline`,
`noindex`, `nosniff`, aucun cookie. Rétention : une étape `books` dans `Retention.pass()` (heure, démarrage,
`purge:run`). Configuration : `BOOKS_PUBLIC_URL` (vide = publication désactivée), `S3_BUCKET_BOOKS`, `BOOKS_TTL_DAYS`,
`BOOKS_MAX_MB`, `BOOKS_PER_ACCOUNT` ; `hello.books = { origin, lifetimeDays, maxBytes, bookLimit }`, requis et
nullable. Déploiement : un 2ᵉ bloc Caddy, `pnpm deploy:prod --books` (avec `--init` sur une machine neuve : `--init`
seul n'écrit pas le bloc des livres), toujours un seul port public. Les noms du fil : §17.

Raison : un seul conteneur, aucun DNS ni Caddy en développement (`http://127.0.0.1:<port>` contre
`http://localhost:<port>`), le domaine jamais dans le dépôt. Rejeté : le nom comme clé des fichiers (renommer = recopier)
; un identifiant au hasard (Q5-23 C) ; un HTML construit par le panneau (le serveur ne servirait plus son propre code) ;
`sandbox` dans la CSP (casse `localStorage` et `fetch` sans gain) ; un serveur ou un conteneur à part pour les livres.

### 13. L'atelier dans le panneau (§3.5)

Un `ResizeObserver` choisit le gabarit (large ≥ 900, normal 600–900, étroit < 600, bas < 460 px de haut) ; la barre du
livre est aux couleurs du panneau, l'éditeur garde son verre ; propriétés en colonne ou en tiroir ; plein écran par
`requestFullscreen()` (le cadre porte `allow="fullscreen"`) ; le chat se replie par `foldChatBelow`. Tout est fait de
pièces de `design/` ; les pièces qui manquent (sélecteur de nombre, menu contextuel, cadre plein panneau, champ de
recherche) sont construites **dans `design/`** en M1 (Q5-27 B). Thème de Slopesque pour l'atelier ; l'éditeur de page
a son ton, réglable et partagé par le Dessin et le texte riche (§18) ; la page sur son vrai fond. Pas d'onglet
(Q5-02 B).

### 14. Frontières et garde-fous (§6.2)

`apps/web/scripts/book-boundaries.mjs` (+ test), lancé par `check-source.mjs` : three seulement dans `book-reader` ; le
moteur importé seulement par `preview/` (dynamique), `export/` (`?raw`) et `lab/` ; la capture DOM seulement dans
`raster/` ; `page/` n'importe ni `preview/`, ni `export/`, ni `publish/`, ni `storage/` ; `storage/`, `export/`,
`publish/` par leur `index.ts` ; `fflate` seulement dans `storage/`, `export/` et `lib/zip.ts` (l'écrivain partagé) ; l'encodeur seulement dans `sound/`.
`richtext-boundaries` : `HOSTS += features/book` ; `feature-imports` : `GOVERNED += features/book`. Les polices fournies
ont leur dossier, `apps/web/src/fonts/` (décision 101 i : elles servent le Dessin, le Texte riche et le livre ;
l'exception `FONTS_ENTRY` de l'éditeur du Dessin disparaît) : leur entrée `fonts/index.ts` seulement, et elles n'importent ni une
fonctionnalité ni la coque (`draw-boundaries`). Aucune exception
attendue dans `source-allowlist.mjs` (canvas de l'aperçu et scène de capture rendus par React) ; si une devient
nécessaire, nommée avec sa raison. Les gabarits HTML/XHTML de `packages/book` sont des formats de fichier hors de la
règle « pas de HTML texte ».

### 15. Bancs du jalon M0 (R-16, R-17, R-20)

Avant M3 et M4, dans `tests/e2e/bench/` (modèle : le banc de lecture du Dessin animé), dans le vrai panneau : image d'un
calque `rich` (DOM → SVG → image à 2 600 px, Chrome et Firefox, canevas non teinté, choix snapDOM / modern-screenshot) ;
rendu d'une page à 300 dpi et à 2048 px, encodage WebP ; WebGL2 et un moteur minimal dans le panneau (images/s, mémoire,
perte de contexte) ; Tiptap dans un conteneur mis à l'échelle (sélection, curseur, menus). Les seuils de la spec
(aperçu < 300 ms pour 24 pages, PDF de 48 pages, images/s) sont ajustés au résultat ; un banc qui échoue active le repli
prévu (qualité par défaut plus basse, mise en page Fabric du texte riche, édition à l'échelle 1 dans un calque
superposé).

Les choix faits, ces bancs ont été **supprimés** (décision 100, Q9-11 A ; la règle « Jetable ») avec leurs trois
dépendances du paquet e2e (`@zumer/snapdom`, `modern-screenshot`, `three`) : ils importaient l'application par des
chemins relatifs, hors de ses gardes, et n'étaient lancés par rien. Leurs résultats et les décisions restent ci-dessous ;
`tests/e2e/bench/` ne garde que le banc de lecture du Dessin animé.

**Résultats (2026-12-14, WSL sans GPU : SwiftShader dans Chromium, llvmpipe dans Firefox ; les chiffres d'un vrai GPU
seront meilleurs)** et décisions :

- **Image d'un calque `rich`** (2 600 px, titre, listes, citation, image, police Caveat) : notre sérialiseur 191 ms
  (Chromium) / 273 ms (Firefox) en médiane, 0 à 0,1 % de pixels différents d'une capture du même DOM ; snapDOM
  140 / 158 ms mais 125 Ko gzip ; modern-screenshot 245 / 488 ms. Canevas jamais teinté. **Décision** : notre
  sérialiseur ; snapDOM en repli à la demande ; le repli Fabric (D-13) n'est pas activé. Compter ≈ 0,3 s par calque.
- **Rendu d'une page** (`still`, page chargée : 5 calques d'encre, 40 formes, 12 textes) : ≈ 0,9 s à 300 dpi
  (2 622 px), ≈ 0,65 s à 2048 px ; WebP 0,90 ≈ 460 Ko et ≈ 350 Ko ; la mémoire du panneau plafonne (≈ 880 Mo dans
  Chromium après la 3ᵉ page, aucune fuite qui grandit dans Firefox). **Décision** : exports et textures toujours page par
  page, la référence d'une image lâchée avant la suivante, barre de progression ; un PDF de 48 pages ≈ 1 min sans GPU ;
  pas de seuil de mémoire chiffré (aucune mesure fiable dans les deux navigateurs), le rendu séquentiel suffit.
- **Aperçu < 300 ms pour 24 pages** (F-103b) : tenable seulement avec des textures déjà calculées (≈ 0,65 s pour une
  texture 2048). **Décision** : les textures sont calculées en fond pendant l'édition et gardées ; une page sans texture
  s'affiche d'abord par sa miniature agrandie, la planche visible d'abord, et sa texture la remplace dès qu'elle est
  prête. Les 300 ms valent pour l'ouverture de l'aperçu, pas pour la netteté de toutes les pages.
- **WebGL2 dans le panneau** (feuille courbée, 4 textures 2048) : 36 à 60 images/s sans halo, 5 à 17 avec un halo
  volontairement brutal (flou de 81 points) ; aussi bien dans un cadre d'une autre origine ; contexte perdu puis rendu
  en 0,4 à 1,2 s (Chromium : 1 à 2 s de saccade le temps de renvoyer les textures). **Décision** : T-100/T-101 tels
  quels (le halo, coût principal, part le premier quand la qualité descend) ; textures renvoyées à la demande après une
  restauration ; contexte non rendu en 5 s → message et lecture en pages simples (le repli « sans WebGL »). Le seuil de
  T-221 dans la CI (rendu logiciel) : la qualité basse tient 30 images/s pendant un tournage scripté ; les 16,7 ms en
  qualité haute se vérifient sur un vrai GPU, à la main.
- **Tiptap mis à l'échelle** (0,33 / 1 / 1,5) : clics, curseur, sélection et frappe justes (erreur ≤ 0,02 px) ; seuls
  les flottants (suggestions, fenêtre du lien) sont faussés, car `position: fixed` sous un `transform` se place dans le
  conteneur. **Décision** : le `DocBox` du livre ouvre tous ses flottants par le portail de `Floating` ; le repli
  « édition à l'échelle 1 dans un calque superposé » n'est pas nécessaire.

### 16. Développement sur `feat/book-app` (T-248, T-244)

Toute la tâche vit sur la branche `feat/book-app`, créée depuis `main` dans le worktree `../slopesque-book`, dont le
premier commit est ce changement validé ; les worktrees des agents en partent et y
reviennent ; `main` y est fusionnée régulièrement, jamais l'inverse avant la validation de Rémi. Un dossier n'est modifié
que par un agent à la fois ; chaque agent qui lance le serveur prend sa base et ses buckets (dont `S3_BUCKET_BOOKS`).
Chaque jalon se termine vert (`pnpm check`, `pnpm build`, toutes les suites e2e) et commité ; `tasks.md` est coché par
la tâche qui fait.

### 17. Choix du développement (2026-12-15)

Des choix conventionnels pris pendant le développement, décidés ici (SPEC v0.8 : exigences marquées « (développement,
2026-12-15) ») ; ceux que seul Rémi peut trancher sont dans « Open Questions ».

- **Modèle** (`packages/book`) : tranche de l'atelier et de la 3D = 2 × carton (2,5 mm) + max(1,5 mm, feuilles ×
  0,12 mm) + 0,5 mm de jeu, soit 7 mm au moins (14 pages → 7 mm) ; face du carton (W + 3,5) × (H + 7) mm et rabats de
  15 mm (carré : surface de 234,5 × 253 mm). Le dos du PDF couverture est celui de l'imprimeur : feuilles × papier
  (0,1 mm, de 0,05 à 0,5) + 2 × carton (2,5 mm, de 0,5 à 5). Une page vierge porte l'empreinte « 64 zéros » jusqu'à
  son premier enregistrement. Un nouveau livre : Patrick Hand 18 pt, `#222222`, 10 pt au moins, 12 pages intérieures,
  profil Écran, langue `fr`, fond de présentation étoilé (densité 0,5, discret). Manifeste : pages = 2 × feuillets + 2.
- **Bibliothèque** : `SearchField` — le premier Échap efface (consommé), le second, champ vide, rend le focus à ce qui
  l'avait avant le raccourci et passe à la pièce dessous ; `NumberStepper` ramène au pas et aux bornes quand le champ
  perd le focus ou sur Entrée ; `AppFrame` — chaque action dit la largeur d'où son libellé paraît (`labelFrom`) et celle
  où elle passe dans « ⋯ » (`fold`) ; son corps défile de lui-même, sauf `scroll={false}` (l'atelier pose ses volets).
- **Dessin** : la police d'un texte est une chaîne `TextFont` (une clé de `FONT_KEYS`, ou `book:<famille>` pour une
  police importée du livre), convertie en `FontRef` de `@slopesque/shared` vers le texte riche ; un calque `rich` peut
  évoluer par sa transformation et son opacité seulement ; `editRich` écrit aussi dans un calque verrouillé (le verrou
  fige la place, pas le texte).
- **Texte riche** : la marque `textStyle` est à nous, avec ses propres attributs `data-` (pas le `TextStyleKit` de
  Tiptap : aucun style CSS collé n'entre, F-078) ; `DocParts` gagne `fonts` et `drawEdit` ; `DocProfile.upload` peut
  être `null`. `BookDoc` : 20 images au plus, tailles de 4 à 400 pt, interligne de 0,8 à 3 ; pas de suggestion d'émoji
  par `:` dans un livre ; « Police » juste après « Style du paragraphe » ; « Taille » et « Interligne » passent dans
  « Plus d'outils » quand le volet est bas.
- **Moteur** : tone mapping `Neutral` par défaut (AgX, ACES et les autres au choix dans le Lab) ; la feuille prise
  trouvée sur des rectangles calculés, sans maillage invisible ; le double clic retarde le clic simple de 260 ms ;
  textures sans fond perdu (format fini ; couverture : sa surface entière) ; contrat du lecteur autonome : le manifeste
  dans `<script type="application/json" id="mph-manifest">`, les identifiants de la page dans
  `@slopesque/book/page-ids` ; budget de 250 000 octets gzip pour l'entrée du moteur (three.js et ce qu'elle importe de
  `@slopesque/book` compris, Zod du préréglage aussi) et pour le lecteur autonome ; un GPU très lent ralentit le
  mouvement (pas d'une image plafonné à 50 ms) au lieu de sauter.
- **Atelier** : supprimer une page ne demande rien (elle s'annule) ; la note du panneau bas et le bandeau des gros livres
  se ferment par « Compris » pour la vie du panneau et reviennent à sa prochaine ouverture ; une police importée prend
  le nom de son fichier, graisse 400 ; la zone principale d'une page texte est verrouillée par défaut ; l'historique
  gardé avec une page : 10 pas dans 16 Mo ; le compteur compte les pages intérieures (« Page 1 / 12 ») ; annuler un
  changement de structure rouvre la page ouverte avant lui. Contrôle d'impression : les textes toujours « importants » ;
  l'alerte de zone de sécurité en ton `danger` ; la règle du fond perdu sur les bords haut, bas et extérieur seulement ;
  la correction de la charnière rentre l'élément dans la zone de sécurité ; les pages d'un livre enregistré avant la
  marque « à vérifier » sont lues comme vérifiées ; « Dupliquer vers un autre format » ne garde pas l'historique des
  pages.
- **Rendu** : le texte de la tranche se lit de bas en haut en français, de haut en bas en anglais (usage des éditeurs) ;
  JPEG 0,90 (imprimeur 0,95), miniatures WebP 0,80 ; le cache des rendus sur l'appareil n'est écrit que par le panneau
  qui tient le verrou du livre.
- **Aperçu et versions** : pas de son dans l'aperçu à plat (sans WebGL) ; après « Ouvrir en lecture » d'une version, la
  fenêtre des versions se rouvre ; « Livre d'exemple » reste sur l'accueil, en développement seulement.
- **Sons** : gain = volume² (la courbe de Slopesque) ; un son de plus de 15 min est refusé à l'import ; le volume du
  lecteur est gardé par livre sous `mph-sound:<titre>|<auteur>` ; un son du livre qui perd son tour reste en pause dans
  le lecteur de l'en-tête ; le bruit de page est un MP3 synthétisé de 3,7 Ko ; la note AMO est
  `apps/extension/AMO-REVIEW.md`, liée depuis `RELEASE.md` ; « Qualité… » recompresse depuis le MP3 gardé (une note le
  dit) ; « choisir puis toucher une page » pose une fois ; le fondu enchaîné se règle de 0 à 5 s par pas de 0,5 s.
- **Sorties** : la quatrième à gauche ; « Fin » de la table de l'EPUB mène à la quatrième ; le bouton son de l'EPUB dans
  le coin bas extérieur, à la marge × 0,85 (12 mm au plus), seulement avec JavaScript ; `dc:identifier` =
  `urn:x-mph:<ulid>` ; l'intention de sortie `/GTS_PDFX` sans se dire PDF/X ; l'image de couverture de l'EPUB = la face
  du carton ; PDF imprimeur : fond perdu en haut, en bas et au bord extérieur, `BleedBox` = `TrimBox` côté reliure ; PDF
  écran en planches : n/2 + 3 pages pour n pages intérieures ; l'archive site doit être hébergée (elle lit
  `manifest.json` par `fetch`, refusé en `file://` par Chrome), l'interface le dit. « Terminer » est bloqué sur un livre
  en lecture seule ; une publication ou une sauvegarde `.mph` ne marque pas le livre modifié ; après « Retirer », la
  fiche dit « Hors ligne depuis… » avec « Publier de nouveau » ; le quota et le poids bloquent dans la sortie, certains
  refus ne se savent qu'au ticket ; « Vérifier avec le profil Impression » montre le rapport sans changer le livre.
- **Serveur** : `hello.books = { origin, lifetimeDays, maxBytes, bookLimit }` ; `book:get-ticket { bookId, name, bytes,
  fileCount }` rend `{ ok: true, ticket, bookId, name, url }` ; un refus de nom est une valeur `{ ok: false, name,
  reason }` (`book:check-name`, ticket) ; le `commit` rend le livre en ligne (`BookOnline`), `{ reason: 'taken' }` ou
  `{ reason: 'missing', missing }` ; les instants en millisecondes ; le manifeste envoyé nomme ses fichiers par leur
  SHA-256 nu, réécrits `f/<sha256>.webp|mp3` par le serveur ; les fichiers d'un envoi abandonné attendent
  `BOOKS_UPLOAD_KEEP_MS` (1 h ; changé par les tests seulement) ; tout chemin inconnu de l'hôte des livres répond la même
  page 404 ; l'intention reste `book:unpublish`.
- **Application** : « Tout sauvegarder maintenant (.mph) » dans les Paramètres (la maquette le montrait) ; « Nom des
  fichiers » de « Nouveau livre » suit le titre tant qu'on ne l'a pas changé ; les versions sous `versions/<id>/` ;
  avec la sauvegarde automatique, « Tout sauvegarder » écrase les fichiers du dossier.

### 18. Round r1 : les retours de Rémi (2026-12-16)

Rémi a essayé `feat/book-app` à `ba7e6ce9` (le Lab et l'extension marchent) et répondu au lot 6 (proposal, décisions
39 à 51 ; ses mots : `.ai-docs/apps-011/QUESTIONS-6.md`, « Réponses »). La liste des corrections est le round r1 de
`tasks.md` (§8, `R1-01` à `R1-18`). Les choix de conception du round, avec ce qui reste à confirmer :

- **Le ton de l'éditeur de page, synchronisé (R1-03).** Aujourd'hui l'atelier impose au Dessin son ton sombre (pas de
  bouton) et le texte riche s'ouvre au thème de l'application (clair) : deux interfaces qui ne se ressemblent pas.
  L'hôte (`features/book/page/`) tient **un seul ton** (sombre ou givré) et le donne aux deux éditeurs : au Dessin avec le
  moyen de le changer (le bouton de ton à gauche de « Aide » revient, comme dans l'application Dessin), au mode texte
  riche (la boîte et sa barre) qui le suit ; un changement fait depuis l'un vaut pour l'autre, dans les deux sens. Les
  éditeurs ne s'importent toujours pas (§5) : seul l'hôte relie les deux. Le ton est celui de l'**interface du
  canevas** (l'éditeur : ses outils, sa frise quand un profil en a une, la barre et les menus du texte riche) ; la barre
  du livre, la bande des pages et Propriétés gardent le thème de Slopesque. (La phrase de Rémi « on parle de l'interface
  canva partie dessin et frise et non le header » porte sur le décalage de R1-04, a-t-il précisé le 2026-12-16 : c'est
  la zone du canevas qui se décalait, pas l'en-tête.) Le ton est une préférence de l'appareil, partagée avec
  l'application Dessin (sombre par défaut) : à confirmer.
  Rejeté : un ton imposé (l'écart que Rémi a vu).
- **L'outil Insérer (R1-08).** Un outil du **profil** de l'éditeur, offert par `BOOK_PAGE_PROFILE` seulement (le profil
  du Dessin ne l'a pas : l'application Dessin ne change pas ; **round r2b** : le Dessin l'offre aussi, §19b). Il ouvre trois choix : **Image** (l'import d'image du
  Dessin), **Sticker** et **Émoji** (les sélecteurs existants de l'application, par leurs surfaces publiques). L'éditeur
  n'importe aucune autre fonctionnalité (`draw-boundaries`) : les sélecteurs de sticker et d'émoji lui sont donnés par
  l'hôte (prop facultative ; sans elle, ces choix n'apparaissent pas). Un sticker ou un émoji devient un **calque au
  centre de la page**, redimensionnable comme tout calque (sa taille de départ : choix du développement) ; une image
  arrive au centre, ses proportions gardées, **couvrant la zone disponible du canevas** (l'opération « couvrir une
  boîte » sur la page et son fond perdu, comme « Remplir la page » — lecture de « la zone disponible du canevas », à
  confirmer). L'image d'un sticker ou d'un émoji est copiée dans les fichiers du livre (un livre ne pointe jamais vers
  le serveur, §12) ; un émoji en calque image ou en texte du Dessin : choix du développement, à confirmer. La limite de
  10 calques vaut (refus avec le message du Dessin).
- **Le geste du tournage (R1-15).** Près du point de prise `G`, la direction du pli `n = normalize(G − T)` n'est pas
  définie : un petit mouvement autour de `G` la fait sauter (la page « se téléporte ») et un pli serré devient anguleux.
  Le modèle du geste devient : (1) une page ne se **prend** que dans sa **moitié extérieure** (en coordonnées de feuille,
  de la moitié de la largeur au bord libre) ; ailleurs, appuyer-glisser ne plie rien, et un clic court reste un clic
  (F-154) ; (2) une **zone morte** : tant que le pointeur reste à moins d'une distance `d` de `G`, ou s'en éloigne vers
  l'extérieur (à l'opposé du côté où la page tourne), `T` reste en `G` et rien ne se plie ; au-delà, le déplacement
  compte depuis le bord de la zone morte (aucun saut en la franchissant) ; (3) un **lissage** : `T` suit le pointeur
  par le même ressort amorti que le relâcher (T-037) ou un filtre équivalent, et le rayon du pli ne descend jamais sous
  un minimum pendant le glisser (il ne tend vers 0 qu'à l'atterrissage, §4.4.2 de la spec). Les valeurs (`d`, rayon
  minimum, lissage) vivent dans le préréglage, réglables dans `?book-lab` ; choisies au développement, elles se règlent
  avec Rémi après ce round (à confirmer). Les seuils du clic (6 px, 10 px) restent.
- **Un éclairage plus simple (R1-14).** Rémi voit un halo de lumière sur les pages vues de face, trop fort sur les
  couleurs claires, et des ombres peu naturelles ; il veut « quelque chose de plus simple » qui donne du vivant sans
  détail qui distrait, sans lisser au point de perdre le réalisme, et garde le livre ouvert net, sans grain. Le sens :
  **moins d'effets, chacun plus juste** — le halo (bloom) ne touche jamais une page, même blanche et de face ; les ombres
  du shader (page qui tourne, creux de la courbure, gouttière) restent celles d'un vrai livre, plus douces, sans
  artefact ; ce qui ne sert pas cette lecture part de la chaîne par défaut (le Lab garde ses réglages). La chaîne exacte
  est choisie au développement dans ce sens et montrée à Rémi, avec qui les préréglages se règlent ensuite (à
  confirmer). Le contrôle : une page claire vue de face sans halo, et la fidélité des couleurs (ΔE2000 ≤ 6) avec la
  chaîne par défaut.
- **Les faces intérieures des couvertures restent (R1-16).** Les cacher pendant un tournage fait un saut de couleur sur
  la partie basse visible et, au retour sur la couverture, un rechargement visible de son image. Les plats, leurs
  gardes et leurs rabats ne sont **jamais cachés** pendant un tournage, et leurs textures ne sont **jamais libérées**
  tant que le livre est ouvert dans le lecteur (une exception bornée à la règle des planches ±1 : deux plats).
- **Le recentrage du livre fermé (R1-17).** Le livre suit le doigt (Q6-06 A). Relâché, quand son angle est assez proche
  d'une vue sur un axe — la **couverture**, la **tranche** ou la **quatrième** —, il **finit son mouvement exactement
  sur cette face** (le même ressort doux que le retour face d'aujourd'hui, qui en devient un cas) ; sur la couverture
  ou la quatrième, le premier geste suivant tourne (ou ouvre) sans clic de plus. Le seuil de proximité est choisi au
  développement et écrit dans la spec à la fusion (à confirmer ; le retour face d'aujourd'hui vaut 30°). Le côté des
  pages (la gouttière, opposée à la tranche), que Rémi ne nomme pas : à confirmer.
- **La fidélité des couleurs chiffrée (R1-18, Q6-12 C).** Le test de T-133 mesure l'écart **ΔE2000 moyen** entre les
  couleurs connues de la page de fixture et celles rendues en mode test, et **échoue au-delà de 6**.
- **Le reste du round**, sans choix de conception : le bouton de la page sans cadre, gardé en étroit, son menu qui
  défile (R1-01, Q6-01 B : l'éditeur montre son titre sous 480 px quand l'hôte lui donne un menu de titre ; le Dessin, sans
  menu de titre, ne change pas) ; un seul « Voir le livre », dans la barre du livre (R1-02 : l'hôte ne donne plus de
  bouton d'envoi à l'éditeur) ; le décalage de l'interface au changement de page, un bogue dont la cause est cherchée et
  prouvée par un e2e (R1-04) ; « Faire de cette page une page texte », une opération pure de `packages/book` qui ajoute
  la zone principale aux marges, au-dessus des calques existants, sans en retirer (R1-05 ; la place dans la pile : à
  confirmer — **round r2b**, Q7-07 B : sous les calques, juste au-dessus du fond, §19b) ; le fond au survol de « ‹ » « › » corrigé à sa source (R1-06) ; « Plus d'outils » qui défile et ses
  sous-menus de réglage (R1-07) ; la correction de l'image de fond par le code des calques image (R1-09 : lecture de « la
  correction en un bouton » — celles du contrôle d'impression, F-097 — à confirmer) ; l'icône des Paramètres (R1-10) ;
  le glisser des pages au doigt (R1-11) ; les sons dans l'historique de la structure (R1-12 : un changement de sons est
  un pas de cet historique, comme un changement de pages) ; l'accueil qui attend le moteur 2 s (R1-13).

### 19. Round r2 : le second retour de Rémi et la reliure (2026-12-16)

Rémi a regardé les captures du round r1 et ajouté une idée (proposal, décisions 52 à 55 ; ses mots :
`.ai-docs/apps-011/work/round-r2/remi-2026-12-16.txt`). La liste est le round r2 de `tasks.md` (§9, `R2-01` à `R2-04`) ;
les vrais choix sont le lot 7 (`.ai-docs/apps-011/QUESTIONS-7.md`, l'option ⭐ appliquée en attendant).

- **Le bouton de la page selon la hauteur (R2-01).** L'éditeur mesure déjà sa place : **étroit** sous 480 px de large,
  **bas** sous 460 px de haut. Le titre à menu (« Page 3 ▾ ») se place **au-dessus** de la colonne d'outils, comme en
  grand format, sauf quand l'éditeur est **à la fois étroit et bas** : alors seulement il passe à droite du haut de la
  colonne (la place du round r1). La règle vit dans l'éditeur (le placement de son titre), pas chez l'hôte. Le Dessin,
  qui cache son titre en étroit, ne change pas. Preuves : 360 × 620 (au-dessus) et 360 × 420 (à côté), un test unitaire
  du placement et une étape e2e.
- **Le contraste des tons (R2-02).** Le ton de verre (sombre ou givré, `GlassToneProvider`, `data-glass`) choisit le
  fond des surfaces de l'éditeur, mais une partie de leur contenu suivait le **thème de Slopesque** : des jetons de
  texte et d'icône pris au thème de l'application, une icône qui hérite de `currentColor`, un menu ou un `Floating` ouvert
  dans `<body>` sans le ton — d'où un texte clair sur le verre givré quand l'application est sombre, et l'inverse. Le
  ton porte désormais **ses propres jetons de premier plan** (texte, texte atténué, icône, bord d'un contrôle, état
  désactivé), posés par `data-glass` sur la racine du ton et sur tout ce qu'elle ouvre, jamais dérivés du thème de
  l'application, jamais une couleur en dur. Mesure, pas seulement à l'œil : un test calcule le contraste WCAG du texte
  et des icônes sur leur fond calculé, pour les deux tons × l'application claire et sombre, et exige **4,5** pour un
  texte et **3** pour une icône ou le bord d'un contrôle. Surfaces : la barre d'outils du Dessin, ses panneaux, sa
  frise et ses menus ; la barre du Texte riche, son « ⋯ » et ses sous-menus ; l'éditeur de page de MPH et son menu de
  titre ; les sélecteurs de l'outil Insérer. Dessin et Texte riche y gagnent aussi (suites `draw` et `proposals`,
  `?kit`). Les captures du round r1 sont reprises.
- **Le ton dans le Texte riche (R2-03).** Une seule pièce, partagée, pas copiée : la racine du ton
  (`GlassToneProvider`), le bouton de ton du Dessin et la préférence de l'appareil `device.glass` (sombre par défaut),
  la même pour le Dessin, MPH et le Texte riche — un changement fait dans l'un vaut pour les autres. L'application Texte
  riche met sa barre, ses menus et ses sélecteurs sur ce verre ; le document qu'on écrit reste sur son vrai fond, comme
  la page d'un livre. **Propositions**, qui monte le même éditeur, reçoit le même bouton (choix par défaut, Q7-05 : la
  même pièce dans les deux hôtes d'écriture du chat ; sinon une proposition s'écrirait dans un autre ton qu'un
  document). Le profil du livre ne change pas (MPH donnait déjà le ton à sa boîte).
- **La reliure dans le modèle (R2-04, D-17).** `Book.binding` est une union discriminée, requise :
  `{ kind: 'hardcover' }` (le livre d'aujourd'hui, « Relié ») ou `{ kind: 'stapled'; finish: 'print' | 'paper' }`
  (« Non relié », finition « Impression » ou « Papier » ; nommé `softcover` jusqu'au lot 9, décision 101 b).
  `BOOK_VERSION` passe à 2 ; la montée v1 → v2 donnait `{ kind: 'hardcover' }` (retirée au lot 9, décision 90 : §19f). Pour un livre non relié, `cover` (la géométrie du carton) et `spine`
  restent dans `book.json`, **ignorés** : revenir à « Relié » retrouve les réglages. `.mph` en version 2 (il porte un
  `book.json` v2 ; un `.mph` v1 s'importait relié jusqu'au lot 9 ; une extension plus ancienne refuse un v2 avec son message « plus
  récent »). Le **manifeste** passe en version 2 : `binding` requis, `cover` et `textures.spine` requis mais `null` pour
  un livre non relié ; le lecteur et le serveur lisaient [1, 2], un manifeste v1 comme un livre relié (depuis le lot 9 :
  [2, 2], §19f). Le moteur reçoit `binding` dans son entrée (`EngineBook`), le web et les
  sorties le tirent de `Book.binding`. Rejeté : un booléen `hardcover` (la finition n'a de sens que pour le souple) ;
  effacer `cover` et `spine` d'un livre souple (un aller-retour perdrait les réglages).
- **Changer de reliure sans rien perdre.** La couverture souple a la surface **d'une page** (format fini et 3 mm de
  fond perdu sur les quatre bords), plus de carton ni de rabats. Changer de reliure redimensionne les documents des deux
  couvertures par une opération pure de `packages/book`, **sans toucher à un calque** : chacun garde sa place par
  rapport au format fini (le bord du dos et le haut de la page) ; ce qui sort de la nouvelle planche est voilé, pas
  perdu ; revenir à l'autre reliure remet tout exactement (test d'aller-retour). C'est un pas de l'**historique de la
  structure** (il s'annule, sans confirmation, comme la suppression d'une page) ; une `Note` dit ce qui change (les
  repères des couvertures, plus de tranche, la règle des pages par 4) ; les deux couvertures prennent la marque « à
  vérifier ». Rejeté : remettre en proportion la couverture (`reframe`), qui déplace les calques et ne revient pas
  exactement.
- **Ce que « non relié » veut dire partout** (l'inventaire complet, section par section de `SPEC.md`, avec ce qui est
  tranché ici et ce qui va au lot 7 : `.ai-docs/apps-011/work/round-r2/binding-inventory.md`) :
  - *Atelier* : « Reliure » dans « Nouveau livre » (« Relié » par défaut ; « Non relié » avec sa finition, « Impression »
    par défaut ; le sélecteur de pages avance par 4 — **round r2b** : par 2, §19b) et dans Propriétés › Livre ; les couvertures s'éditent **comme
    une page** (repères de page : format fini, fond perdu, zone de sécurité, côté du pli ; ni bord du carton, ni rabats,
    ni charnière) ; l'encart « Tranche » disparaît (ses valeurs restent) ; l'intérieur de la couverture souple est généré
    comme les gardes, sous le nom « Intérieur de la couverture » (Q7-01 ; **round r2b** : une garde bord à bord, encart
    « Gardes », §19b) ; les miniatures de la couverture sont sa page.
  - *Impression* : un livre souple est **agrafé** (piqûre à cheval) : la règle de la charnière ne vaut que relié ; les
    couvertures sont contrôlées comme des pages ; une ligne du livre demande un nombre de pages intérieures **multiple de
    4** (informative, avec la correction « Ajouter 2 pages », Q7-04) et prévient au-delà de **64** pages intérieures
    (Q7-02) ; **round r2b** : ces lignes ne se montrent que dans le rapport d'impression, et la seconde propose le dos
    carré collé (§19b). Le **PDF couverture** d'un livre souple a deux pages sans dos : l'extérieur [quatrième | couverture] et
    l'intérieur [2ᵉ | 3ᵉ de couverture], chacune de 2 W × H plus 3 mm de fond perdu sur ses quatre bords extérieurs
    (aucun au pli), repère du pli en option ; ni épaisseur de papier ni carton à saisir. Le PDF imprimeur (pages
    intérieures) et le PDF écran ne changent pas, sinon que la couverture y est sa page.
  - *Sorties et publication* : l'image de couverture de l'EPUB est la page de couverture ; ni l'OPF ni l'en-tête du
    HTML ne disent la reliure (le manifeste la porte, et l'empreinte de construction avec lui) ; le serveur valide le
    manifeste v2 (la reliure et ses `null` cohérents), accepte un v1, et tire `og.jpg` de la couverture.
  - *Moteur* : ni plats, ni débord, ni charnière, ni tranche ; la couverture et la quatrième sont des **feuilles** de la
    taille d'une page, un peu plus lourdes (préréglage), qui se **courbent avec le même modèle** que les pages (prise
    dans la moitié extérieure, zone morte, lissage) ; les blocs de pages posés au sol ; le côté du dos est le pli des
    feuilles, sans agrafes (Q7-03 ; **round r2b** : deux agrafes, §19b). Finition « Impression » : un léger brillant d'impression (vernis faible) ; « Papier »
    : mat, le grain du papier des pages ; valeurs dans un groupe `softCover` du préréglage, réglées avec Rémi à G1. Livre fermé : aucune vue de tranche ni titre sur le bord ;
    la rotation montre la couverture, le bord des feuilles, la quatrième ; le recentrage de R1-17 ne se pose que sur la
    **couverture ou la quatrième** (même seuil, 25°). L'arrivée fait le même tour, son ombre plus fine. Les quatre faces
    des feuilles de couverture restent affichées et en pleine définition pendant toute la lecture (R1-16). Le Lab
    bascule la reliure et la finition ; chaque livre d'exemple a sa variante souple ; ΔE2000 ≤ 6 pour les deux. Les sons
    ne changent pas (la couverture reste une page pour le son ; la tourner fait le bruit de page).
  - *Inchangé* : les trois formats, le sens de lecture, la quatrième seule à gauche, les sons, la langue, l'animation
    d'accueil (son livre de démonstration reste relié), les versions (une version garde sa reliure ; une version
    d'avant est reliée), « Dupliquer » et « Dupliquer vers un autre format » (la reliure suit).
- **Qui fait quoi.** R2-BIND-MODEL : `packages/book` (schéma, montée, `.mph`, manifeste, contrôle d'impression, PDF,
  EPUB, opération de reliure, fixtures), `features/book` (réglages, éditeur de couverture, sorties, publication, la
  correspondance vers le moteur), le serveur si la publication le demande. R2-BIND-ENGINE : `packages/book-reader`
  (moteur, Lab, lecteur autonome, valeurs du préréglage) et ses tests. R2-THEME : R2-01 à R2-03.

### 19b. Round r2b : les réponses de Rémi au lot 7 (2026-12-16)

Rémi a répondu au lot 7 (proposal, décisions 56 à 62 ; ses mots : `.ai-docs/apps-011/QUESTIONS-7.md`, « Réponses »).
Quatre réponses changent ce que le round r2 a fait ; la liste est le round r2b de `tasks.md` (§10, `R2B-01` à
`R2B-06`). Les valeurs d'impression et leurs sources : `.ai-docs/apps-011/work/round-r2/dos-carre-colle.md`.

- **Trois reliures, trois prédicats (R2B-02).** `Binding` gagne un troisième membre, **dans la version 2** du livre, du
  `.mph` et du manifeste (aucune n'a été publiée : ni `BOOK_VERSION` ni version de manifeste nouvelle) :
  `{ kind: 'hardcover' } | { kind: 'stapled'; finish: 'print' | 'paper' } | { kind: 'perfectBound'; finish: 'print' |
  'paper' }` (les noms du lot 9, décision 101 b). Libellés : « Relié », « Non relié (agrafé) », « Dos carré collé ». Personne ne compare `kind` hors de
  `packages/book` : trois prédicats exportés par `@slopesque/book` le disent — `isSoft(b)` (ni carton ni débord, les
  couvertures se plient : agrafé **et** dos carré collé ; le sens d'avant, élargi), `isStapled(b)` (agrafé seulement :
  multiple de 4, agrafes, plus de 64 pages) et `hasSpine(b)` (relié et dos carré collé : un dos, une tranche décorée).
  Les deux reliures souples ont la même couverture : passer de l'une à l'autre ne touche aucun dessin (même surface de
  page) et garde la finition ; vers ou depuis le relié, l'opération de reliure du round r2 (aller-retour exact). `cover`
  (la géométrie du carton) est ignorée des deux souples ; `spine` (texte et couleur de la tranche) sert au relié et au
  dos carré collé. Le manifeste porte la reliure à trois valeurs : `cover` non `null` seulement en relié,
  `textures.spine` non `null` si et seulement si `hasSpine` ; `EngineBinding` (`packages/book-reader`) reprend l'union ;
  Rejeté : une quatrième clé « dos » sur `stapled` (le dos carré collé n'est
  pas une option de l'agrafé : il n'a ni ses pages par 4 ni ses agrafes).
- **Le dos du dos carré collé.** Un seul bloc de constantes de `packages/book` (`binding.ts`), lu par l'éditeur, le
  contrôle d'impression, les PDF et le moteur : `PERFECT_PAGE_MM` = 0,06 mm par page (la feuille de 0,12 mm du relié,
  `SHEET_MM` / 2 : un livre a le même papier quelle que soit sa reliure), `PERFECT_COVER_MM` = 0,6 mm (les deux côtés de
  la feuille de couverture), `perfectSpineMm(n)` = n × 0,06 + 0,6 mm, non arrondi (80 pages → 5,4 mm), `PERFECT_MIN_PAGES`
  = 32, `SPINE_TEXT_MIN_MM` = 5, `SPINE_TEXT_MARGIN_MM` = 1,5, `PERFECT_HINGE_MM` = 6, `PERFECT_GLUE_MM` = 4,5 (sources
  et raisons : la note de recherche). Le dos mesure `perfectSpineMm` × la hauteur du format fini (pas de débord). Il se
  règle dans l'encart **Tranche** des propriétés de la couverture, comme en relié (« 5,4 mm pour 80 pages » ; auto :
  « Titre · Auteur » sur la couleur de fond de la couverture ; ou texte et couleur choisis). **À partir de 5 mm**, le
  texte s'écrit, son corps tenu entre deux marges de 1,5 mm (`min(SPINE_EM × largeur, largeur − 3 mm)`) ; **en dessous**,
  le dos est **uni** (sa couleur seule, rendue ainsi partout : éditeur, PDF, textures du moteur) et l'encart le dit :
  « Dos trop fin pour du texte : 4,4 mm, il faut au moins 5 mm (≈ 74 pages). » ; les réglages du texte restent (grisés)
  et reviennent quand le livre grossit. L'alerte de la tranche fine du relié (sous 6 mm) ne change pas. Les repères des
  couvertures d'un dos carré collé sont ceux d'une page, plus une **charnière** de 6 mm le long du dos (le rainage de
  confort des imprimeurs : rien d'important), que le contrôle d'impression vérifie comme celle du relié.
- **La garde des couvertures souples (R2B-01).** L'intérieur d'une couverture souple (2ᵉ et 3ᵉ de couverture) est une
  **garde**, réglée comme celles du relié (auto : la couleur éclaircie du fond de couverture ; une couleur ; une image),
  dans l'encart **« Gardes »** des propriétés (le même nom pour les trois reliures ; en souple, sa ligne d'aide :
  « Imprimées au dos de la feuille de couverture, bord à bord ») ; le round r2 l'appelait « Intérieur de la couverture ».
  Elle couvre **tout le dos de la feuille, bord à bord** : ni rabat, ni liseré de l'extérieur rabattu, une image
  couvrant (proportions gardées) la face entière et son fond perdu. Le PDF couverture l'imprime au dos de la feuille ; en
  dos carré collé, la **bande de colle** (le dos + 4,5 mm de chaque côté) y reste blanche (la colle tient mal sur
  l'encre). Le moteur la plaque sur toute la face intérieure des feuilles de couverture, sans bord de l'extérieur ; la
  bande de colle n'y est pas dessinée (le bloc la cache).
- **Le PDF couverture du dos carré collé.** Deux pages, comme l'agrafé, mais **avec le dos** : page 1, l'extérieur
  [quatrième | dos | couverture] ; page 2, l'intérieur [garde de la couverture | bande de colle | garde de la quatrième].
  Chaque page : `TrimBox` = (2 × largeur + dos) × hauteur, `BleedBox` plus grande de 3 mm sur les quatre bords ; repères
  de pli aux deux bords du dos et traits de coupe en option, hors du fond perdu. Le dos est `perfectSpineMm` : aucune
  épaisseur ne se saisit (le dessin du dos tomberait à côté) ; l'interface dit la largeur prise (« Dos : 5,4 mm pour 80
  pages, papier de 0,06 mm par page ») et que le gabarit est générique, à vérifier avec celui de son imprimeur. Exemple :
  carré de 21,6 cm, 80 pages → `TrimBox` 437,4 × 216 mm, `BleedBox` 443,4 × 222 mm.
- **Les conseils d'impression dans le seul chemin d'impression (R2B-04).** Les lignes du **livre** (pas celles des
  pages) ne se montrent que dans le **rapport du contrôle d'impression**, avant le PDF imprimeur et avant le PDF
  couverture : agrafé, un nombre de pages intérieures qui n'est pas un multiple de 4 (« Ajouter N pages ») et plus de 64
  pages (« Un imprimeur proposera plutôt un dos carré collé. », avec **« Passer en dos carré collé »**, la finition
  gardée, un pas de l'historique de la structure) ; dos carré collé, moins de 32 pages (« Trop peu de pages pour un dos
  carré collé : 24 pages, il en faut au moins 32. », sans correction). Toutes s'ignorent ; aucune ne bloque. Le round r2
  les montrait aussi dans Propriétés › Livre, sous la reliure, et faisait avancer « Nouveau livre » par 4 en non relié :
  **retiré** (aucune pastille, aucun bandeau, aucune ligne dans l'atelier ; le sélecteur de pages avance par 2 pour toute
  reliure). Les contrôles des pages (zone de sécurité, fond perdu, résolution, charnière, trait fin) et leurs pastilles
  ne changent pas.
- **Les agrafes (R2B-03).** Le livre agrafé (`isStapled`) a deux agrafes métalliques au pli, à ¼ et ¾ de la hauteur :
  à l'intérieur, leur dos visible au milieu du livre ouvert (la planche centrale), à l'extérieur, leurs pattes le long du
  pli du livre fermé. Une géométrie fine et bon marché (fil plié), un métal au léger reflet, ombrée ; valeurs dans un
  groupe `staples` du préréglage (nombre, positions, longueur, section, couleur, brillance), réglées avec Rémi dans
  `?book-lab`. Ni le relié ni le dos carré collé n'en ont. Le ΔE2000 des pages n'en dépend pas.
- **Le livre 3D en dos carré collé.** Les feuilles de couverture souples du round r2 (mêmes finitions, même pli) autour
  d'un **dos plat collé** de `perfectSpineMm` : le bloc est collé au dos, les pages s'ouvrent un peu moins à plat près de
  la gouttière qu'en agrafé (une petite différence crédible) ; la tranche porte sa texture (unie sous 5 mm) ; livre
  fermé, la vue du dos revient, et le recentrage de R1-17 se pose sur la couverture, le dos ou la quatrième (25°) ;
  l'arrivée montre le dos. Le Lab bascule entre les trois reliures et a un exemple en dos carré collé ; ΔE2000 ≤ 6 pour
  les trois.
- **La zone principale sous les calques (R2B-05).** « En faire une page de texte » pose la zone principale **juste
  au-dessus du fond** (le calque épinglé en bas ; tout en bas s'il n'y en a pas), **sous** tous les autres calques : le
  dessin reste par-dessus le texte. Un seul pas d'annulation, rien d'autre ne bouge. Le clic sur le canevas prend le
  calque du dessus, comme toujours ; la zone recouverte s'atteint par le **panneau des calques** (la choisir, puis
  l'ouvrir en mode texte riche) — le mode texte riche, lui, l'ouvre directement après la conversion. Une page texte
  nouvelle (ajoutée par « Insérer une page texte ») ne change pas : elle n'a que son fond et sa zone.
- **L'outil Insérer partagé (R2B-06).** L'outil du round r1 devient un outil de l'éditeur que **tout profil peut
  offrir** : le profil du Dessin l'offre aussi. Un seul outil, au registre des outils ; ce que l'hôte fournit (les
  sélecteurs de sticker et d'émoji, par leurs surfaces publiques) entre par des props de l'éditeur, comme dans MPH ;
  l'éditeur n'importe ni `app/` ni une autre fonctionnalité (`draw-boundaries`, `feature-imports` : `CROSS_IMPORTS` ne
  grandit pas). Même comportement : un sticker ou un émoji au centre, en calque redimensionnable, son grand côté au tiers
  du petit côté du canevas ; une image au centre, ses proportions gardées, couvrant la toile du projet (dans MPH, la page
  et son fond perdu). Ce qui est inséré est gardé dans le projet (aucune référence à un média du serveur), compte dans la
  limite de calques et fait un pas d'annulation. Le Dessin garde aussi son import d'image.
- **Confirmé sans changement** : Q7-05 (le bouton de ton dans Propositions), Q7-06 (le ton partagé), Q7-08 (les
  sous-menus), Q7-10 (la correction du fond), Q7-11 (le « ⋯ » d'une page), Q7-12 (tout s'annule dans les sons ; le son
  reste dans les essais de Rémi), Q7-13 (la lumière ; l'affinage plus tard dans le Lab), Q7-14 (la prise de la page),
  Q7-15 (le recentrage à 25°, les deux tranches).
- **Qui fait quoi.** R2B-SPEC : la recherche, ce changement, `SPEC.md` v1.1. R2B-BIND : R2B-01 (modèle, éditeur de
  couverture, PDF, EPUB et HTML), R2B-02 sauf le moteur, R2B-04 (`packages/book`, `features/book`,
  `apps/server/src/books`). R2B-ENGINE : le moteur de R2B-01 et R2B-02, R2B-03 (`packages/book-reader`). R2B-EDIT :
  R2B-05 et R2B-06 (`features/book`, `features/draw`).

### 19c. Round r3 : l'essai de Rémi sur `94d94716` (2026-12-17)

Rémi a essayé `feat/book-app` à `94d94716` et répondu aux « à confirmer » du round r2b (proposal, décisions 63 à 76 ;
ses mots : `.ai-docs/apps-011/work/round-r3/remi-2026-12-17.txt`). La liste est le round r3 de `tasks.md` (§11, `R3-01`
à `R3-13`). Ce que le développement choisit est écrit ici comme **valeur par défaut, à confirmer par le
développement** : l'orchestrateur aligne ce texte sur le code à la fusion.

- **Pas de bande vide en panneau étroit et bas (R3-01).** Au round r2, en éditeur étroit (moins de 480 px) et bas
  (moins de 460 px), « Page N ▾ » passe à droite du haut de la barre d'outils, mais la ligne du titre garde sa hauteur
  au-dessus de la barre : une bande vide. La barre d'outils MUST commencer en haut de l'éditeur quand le bouton est à sa
  droite (la ligne du titre ne couvre que la colonne du canevas) ; si cela casse la mise en page du canevas (sa taille,
  son centrage, la vue mesurée), le bouton **reste au-dessus** de la barre à toute hauteur, comme en grand format. Dans
  les deux cas, le test mesure qu'aucun espace vide de plus de 4 px ne reste au-dessus de la barre d'outils, à 360 × 620
  et 360 × 420 (valeur par défaut, à confirmer par le développement). Le Dessin, sans titre à menu, ne change pas.
- **Les deux alignements côte à côte (R3-02).** Le choix de l'alignement **vertical** d'un calque `rich` (haut, milieu,
  bas) quitte la barre d'options du calque choisi au niveau de la page et entre dans les **outils d'écriture** (le mode
  texte riche), **à côté de l'alignement horizontal**, de la même famille de contrôle (un menu d'outil à icônes, comme
  l'horizontal) : la barre du Texte riche le reçoit par la partie « boîte » de son profil (richtext-app, « Boîte
  d'écriture ») ; l'application Texte riche, sans boîte, n'en a pas. Au niveau de la page, le calque choisi garde
  « Écrire » ; un **accès rapide** aux deux alignements n'y vient que s'il reste propre (choix du développement, dit dans
  son compte rendu). Une zone de texte simple (R3-04) offre de même l'alignement vertical à côté de l'horizontal dans
  les options de l'outil Texte (valeur par défaut, à confirmer par le développement).
- **Une taille de police standard (R3-03).** L'unité est le **point** (pt), celle de « Taille du texte » du Texte riche
  (les tailles proposées : 8 à 80 pt, saisie de 4 à 400 pt, les bornes du dialecte). Chaque canevas dit combien de ses
  pixels font un point, `pxPerPt`, donné par le **profil** de l'éditeur (le plug-in riche de l'hôte le porte déjà) :
  page de livre **300 / 72** (≈ 4,17 px par point : 300 px par pouce, « Choix par défaut » 2) ; Dessin **4 / 3** (un
  pixel du canevas à 100 % est un pixel CSS, et le point CSS en vaut 4 / 3, comme dans l'application Texte riche à
  100 %) (valeurs par défaut, à confirmer par le développement). L'outil Texte **montre et prend des points** ; le
  calque texte simple garde sa taille en pixels du document (aucune migration : `px = pt × pxPerPt`, la taille montrée
  arrondie à 0,5 pt), si bien qu'un texte d'avant se relit sans changer d'aspect. La conversion simple ↔ riche
  (`ops/rich.ts`) passe déjà par `pxPerPt` : une taille N dans l'outil Texte et la taille N dans le Texte riche donnent
  la **même hauteur de lettre** sur la page. La cause de l'écart vu par Rémi : l'outil Texte montrait des pixels du
  document là où le Texte riche montre des points (sur une page de livre, 48 « px » font 11,5 pt). Un test rend « Hg »
  à 24 pt dans les deux éditeurs sur une page de livre et compare la hauteur des capitales (à 3 % près).
- **La zone de texte de l'outil Texte (R3-04).** Un seul outil, offert par les deux profils. Un **clic** pose un texte
  ponctuel (aujourd'hui). Un **cliquer-glisser** au-delà du seuil de glisser trace un rectangle : à la fin, un texte
  simple **à zone** s'ouvre en écriture dedans. Modèle (`packages/draw`) : le calque `text` gagne `box: { w, h } | null`
  (en pixels du document ; `null` : un texte ponctuel, comme avant), **dans la version 3** du document (jamais publiée :
  un v1 ou v2 monte avec `box: null`, un v3 écrit avant ce round se lit de même) ; avec une zone, le texte se **replie**
  à sa largeur, les poignées changent la zone et **jamais la taille** (comme la boîte d'un `rich`), et la zone pleine à
  la taille demandée fait **rétrécir** le texte (`fit` : la même règle et la même note que l'ajustement d'un `rich`, la
  taille demandée gardée, qui remonte quand on retire du texte). Créer la zone et écrire font un pas d'annulation (comme
  un texte ponctuel aujourd'hui). Convertir un texte à zone en riche garde la zone pour boîte ; revenir en simple garde
  la boîte pour zone. La couleur passe dans les deux sens avec sa transparence (`#rrggbbaa`, que le dialecte et le
  calque texte savent tous deux porter ; décision 101 h). Le contrôle d'impression traite un texte à zone comme un `rich` (règle « texte trop petit » sous la
  taille minimale du livre). Une zone de texte simple reste un texte simple : en MPH, l'écriture mise en forme passe
  toujours par « En faire un texte riche » (valeur par défaut, à confirmer par le développement).
- **La note de l'ajustement (R3-05).** La note « Taille réduite à 82 % pour tenir » d'une boîte (`rich` ou texte à zone)
  se pose sous la boîte, centrée sur elle, d'une largeur **au moins lisible** (la plus grande de la largeur du calque à
  l'écran et d'un minimum de 240 px, valeur par défaut, à confirmer par le développement), tenue **dans la vue du
  canevas** (décalée pour ne pas en sortir) et reliée au calque (un trait ou une pointe vers la boîte). Elle porte un
  bouton **« Accepter la taille réduite »** : toutes les tailles du texte multipliées par l'échelle d'ajustement,
  arrondies au demi-point **inférieur** (le texte tient donc toujours), l'échelle remise à 1 ; un pas d'annulation ; la
  note disparaît. L'alerte « Texte trop petit pour un jeune lecteur » (sous la taille minimale) reste indépendante :
  accepter ne la retire pas.
- **« Vérifier » et l'onglet Impression (R3-06).** Les propriétés passent à **quatre onglets : Page · Livre · Sons ·
  Impression**. L'onglet **Impression** reçoit ce que la section « Impression » de l'onglet Page montrait (les alertes,
  leurs corrections, « Repères d'impression ») et un filtre **« Cette page » / « Tout le livre »** (un contrôle segmenté
  de `design/`) ; « Tout le livre » liste les **lignes du livre** en tête (« Livre » : multiple de 4, trop épais, trop
  mince) puis les alertes de chaque page sous le nom de la page, calculées page par page depuis les pages enregistrées
  (le calcul du rapport d'impression, avec un état « Vérification des pages… » pour un gros livre) ; choisir une alerte
  d'une autre page **va sur cette page** et choisit son élément. L'onglet Page garde une ligne « Impression : 2 alertes
  à vérifier » qui ouvre l'onglet (rien quand il n'y en a pas). Le « ⋯ » d'une page (bande, grille, bouton de la page)
  offre **« Vérifier »** quand la page a au moins une alerte **non contrôlée** : il ouvre les propriétés (la colonne en
  large, le tiroir sinon) sur l'onglet Impression filtré sur « Cette page ». Les lignes du livre ne font toujours ni
  pastille ni bandeau (Q7-04) : elles ne se voient que dans l'onglet Impression (« Tout le livre ») et dans le rapport
  avant les PDF, qui sont le chemin d'impression (valeurs par défaut, à confirmer par le développement).
- **« Contrôler » / « Contrôlé » (R3-07).** Chaque alerte listée (onglet Impression, rapport avant les PDF) a, à côté de
  sa correction, un bouton bascule **« Contrôler »** ; pressé, il dit **« Contrôlé »**, la ligne prend une **teinte
  légère** (un jeton de `design/`, la même dans les deux tons) et l'alerte reste listée. Une alerte contrôlée **ne
  compte plus** : ni dans la pastille de sa page (les comptes gardés dans la référence de la page excluent les
  contrôlées), ni dans « N pages à vérifier » du rapport, ni pour « Vérifier ». Un second clic la rend. C'est **cette
  alerte** qui est contrôlée, jamais sa règle. La **clé** d'une alerte dit sa règle, son calque et **ce qu'elle mesure**,
  arrondi : zone de sécurité, les côtés dépassés ; fond perdu, les côtés courts ; résolution, les ppp à la dizaine ;
  charnière, le côté ; trait, l'épaisseur au 0,05 pt ; texte trop petit, la taille au demi-point ; lignes du livre, le
  nombre de pages intérieures (valeurs par défaut, à confirmer par le développement). Une alerte dont le défaut **change**
  a donc une autre clé et **revient** non contrôlée ; une alerte corrigée disparaît. Les clés contrôlées sont gardées
  **avec le livre** : celles d'une page dans la page (`checked: string[]`), celles du livre dans le livre
  (`checked: string[]`), **dans la version 2** du livre et du `.mph` (jamais publiée : un fichier qui ne les a pas se lit
  avec `[]`) ; une clé part avec son calque (supprimé), jamais autrement. Contrôler ou rendre une alerte est un pas de
  l'**historique de la structure** (comme les sons). La ligne « Dos carré collé sous 32 pages » est au rapport depuis le
  round r2b (avec « Passer en non relié (agrafé) ») : elle est contrôlable comme les autres. Une maquette
  (`R3-06-mockup-*`) précède le code.
- **Le clic près du bas du panneau (R3-13).** Un clic vers y ≈ 680 dans un panneau de 780 × 720 n'atteignait pas
  l'application dans l'e2e de R2B-BIND ; Rémi ne l'a pas reproduit. Il est rejoué au **vrai pointeur** (pas un évènement
  envoyé au DOM) près du bord bas, où se trouvent la poignée de redimensionnement du panneau et le bord du cadre de
  l'extension ; un défaut réel est corrigé avec son test, sinon l'étape e2e prend le geste juste et la conclusion est
  écrite dans le compte rendu.
- **Le pli du livre agrafé suit la couverture (R3-08).** Au round r2b, le pli du livre agrafé fermé restait le bord du
  papier (blanc) ; avec les agrafes, un **halo gris** les entoure, quelle que soit la couverture. Désormais la feuille de
  couverture **s'enroule autour du pli** : sa face extérieure continue de la couverture à la quatrième par le pli, qui
  prend la matière de la couverture (sa finition « Impression » ou « Papier ») et sa couleur (chaque moitié du pli
  prolonge le bord côté dos de sa face, couverture ou quatrième), les agrafes posées dessus. Les agrafes n'ont aucune
  influence sur la couleur hors de leur fil : leur ombre de contact est un **assombrissement** de la surface (jamais une
  couleur grise), étroite (au plus la largeur du fil) et réglée par `staples.shadow` ; ni leur matière, ni leur reflet ne
  passent dans la lumière, l'occlusion ou la texture du papier (une cause probable : l'ombre ou l'occlusion des agrafes
  peinte sur un pli sans texture de couverture). **Contrôles** (mode test, vue du dos, les trois couvertures de test et
  l'exemple du Lab) : hors de l'empreinte des agrafes et d'une marge d'un fil, l'image avec agrafes et l'image sans
  agrafes diffèrent d'un ΔE2000 moyen ≤ 1 ; le pli est à un ΔE2000 moyen ≤ 6 de la couleur du bord de la couverture
  sous la même lumière (valeurs par défaut, à confirmer par le développement). Les agrafes du livre ouvert ne changent
  pas.
- **La gouttière tenue (R3-09) et la fin du tournage (R3-10).** Deux défauts vus par Rémi : en dos carré collé, après un
  tournage complet, pendant moins d'une seconde le centre entre les deux pages manque et le fond se voit (comme si la
  feuille tenue au centre était prise à plat, sans sa levée près de la gouttière) ; toutes reliures, la fin du tournage
  **saute** pendant que le centre de la page revient, et le pli fait parfois passer la partie intérieure de la page
  **sous la page du dessous**. Règles : (1) la pose de repos d'une feuille est **la dernière image de son tournage** :
  le passage du pli au repos (et le changement d'épaisseur des blocs) ne déplace aucun sommet de plus que le pas d'une
  image ; la levée près de la gouttière du dos carré collé s'applique à la feuille qui tourne comme aux feuilles au
  repos ; (2) la fin du tournage est une **pose amortie** : la progression et le rayon du pli arrivent au repos à vitesse
  nulle, sans à-coup, le tournage automatique gardant sa durée (900 ms) et la pose finissant au plus 200 ms après
  (valeur par défaut, à confirmer par le développement) ; (3) la feuille qui tourne reste **au-dessus** de la pile
  qu'elle quitte et de celle où elle arrive (une marge d'une demi-épaisseur de papier). **Contrôles mesurables** sur des
  tournages scriptés (clic, glisser relâché avant et après la moitié, geste vif, feuilletage rapide ; les trois
  reliures), échantillonnés à chaque image du mode test : en test de la géométrie (la copie TypeScript de la courbure),
  aucun sommet de la feuille qui tourne sous la surface de la pile (distance signée ≥ −0,005 cm), le bord de reliure de
  chaque feuille sur la ligne du dos (≤ 0,01 cm), et aucun déplacement d'un sommet entre deux images au-delà de deux
  fois la médiane des cinq images d'avant à la fin du tournage ; dans l'e2e du Lab, la colonne de la gouttière ne montre
  **jamais** le fond (aucun pixel à moins d'un ΔE2000 de 3 de la couleur du fond, dans chaque image capturée d'un
  tournage). L'effet de tournage que Rémi aime (le pli, la levée, le suivi) ne change pas.
- **Tout lien public sur `BOOKS_PUBLIC_URL` (R3-11).** Le DNS du domaine des livres est créé et pointe sur la même
  machine. Ce que Rémi voit en tapant l'adresse seule (la page de téléchargement de Slopesque) vient de ce que le serveur
  de la machine n'a pas encore `BOOKS_PUBLIC_URL` : il ne reconnaît pas l'hôte des livres et répond comme pour
  Slopesque ; `pnpm deploy:prod --books` (après la fusion, pas avant) l'ajoute et écrit le bloc Caddy. Règle : **toute**
  adresse publique d'un livre (le lien rendu par le serveur après la publication et par `book:list`, « Copier »,
  « Ouvrir », le QR code, le lien envoyé dans le chat, `og:url`, `og:image`, les liens du lecteur publié) est bâtie sur
  l'origine de `BOOKS_PUBLIC_URL`, **par le serveur**, qui la donne au panneau (`hello.books`, les réponses `book:*`) ;
  le panneau ne la bâtit jamais depuis `PUBLIC_URL` ni l'origine du socket ; le lecteur publié n'a que des liens relatifs
  (`#page-7`). Seules les routes de publication (ticket, envoi, liste, retrait) restent sur l'origine de l'API. Un test
  du serveur (deux origines, comme aujourd'hui) vérifie qu'aucune réponse qui parle d'un livre ne contient l'origine de
  `PUBLIC_URL`, et un test du panneau que ses liens viennent du serveur. Le domaine réel n'est écrit nulle part dans le
  dépôt (`PROD_BOOKS_URL` dans le `.env` local, `BOOKS_PUBLIC_URL` dans celui de la machine).
- **Le livre de présentation (R3-12).** `GET /` sur l'hôte des livres sert le **livre de présentation** de Ma Petite
  Histoire, lu dans le **même lecteur 3D** que les livres publiés (la page assemblée par le serveur, son lecteur `/_/`,
  le même manifeste). Son texte (français, un petit album pour enfants : couverture, 10 pages, quatrième) est
  `.ai-docs/apps-011/work/round-r3/livre-presentation.md` ; il est fait **avec les outils de l'application** (Dessin,
  Texte riche, Insérer, fonds), sans photo ni son importé (le bruit de page intégré seul). Il est **livré avec le
  serveur** : sa source est un script (`tests/e2e/home-book-source/` : les pages dessinées par les modèles du Dessin et
  du livre, le projet `.mph` écrit par eux), ses fichiers servis vivent dans `apps/server/home-book/` (livrés dans
  l'image) ; le **script** `pnpm --filter @slopesque/e2e home-book` les régénère par le même chemin que la publication
  (l'application elle-même : chaque page ouverte dans l'atelier, puis « Terminer › Archive site web ») ; un test
  vérifie que les fichiers servis répondent à leur manifeste (empreintes). Il
  n'expire jamais, n'est dans aucune table, n'appartient à aucun compte, et son nom n'est pas un nom d'adresse (`/` seul ;
  ses fichiers sous un chemin réservé, que les règles du nom refusent). Il tient un **budget de poids** : 2 Mo au plus
  pour tous ses fichiers (≈ 1,2 Mo aujourd'hui), vérifié par un test. Les mêmes en-têtes
  que les livres publiés (CSP stricte, `noindex`, aucun cookie). Sans lui (dossier absent ou abîmé), `/` répond une
  petite page sans le nom du jeu (« Les livres se partagent par lien… ») et le serveur l'écrit dans son journal.
- **Aucune marque de Slopesque sur l'hôte des livres (R3-12).** Rien de ce que sert l'hôte des livres ne nomme
  Slopesque ni n'y renvoie : l'accueil (le livre de présentation remplace la petite page « Livres créés par des joueurs
  de Slopesque… »), les pages 404 et 503, le chrome du lecteur (titres, aides, liens, icône), le `<title>` et les
  balises méta, l'image d'aperçu, `robots.txt`, les fichiers du lecteur (`/_/`, commentaires et bannières de licence
  compris : les licences restent servies par le dépôt et l'extension ; seule la mention de licence MIT de three.js,
  qui ne nomme que three.js, reste dans le lecteur, décision 92) et les **en-têtes** (ni `Server`, ni
  `X-Powered-By`, ni rien qui dise le nom). Un test du serveur parcourt toutes les routes de l'hôte des livres (accueil
  et ses fichiers, un livre publié, son manifeste, `og.jpg`, une adresse inconnue, le 503, `robots.txt`, `/_/`) et
  vérifie qu'aucun corps texte ni aucun en-tête ne contient « slopesque » (sans casse). Le domaine des livres est
  désormais un **domaine à lui**, plus un sous-domaine voisin : la règle « aucun cookie » ne change pas.
- **Le serveur derrière Caddy sans port sur la machine (R3-14).** En ajoutant le domaine des livres, Rémi a reçu la
  demande d'exposer moins la machine : le conteneur du serveur ne doit être joint que sur le réseau du reverse proxy.
  Livré avec Ma Petite Histoire (les mêmes fichiers que le domaine des livres : site Caddy, outil de déploiement), dans
  ce changement plutôt qu'un changement à part, pour partir avec la release de l'application. `docker-compose.prod.yml`
  ne publie plus de port ; s'y ajoute **l'un des deux** : `docker-compose.proxy.yml` (le réseau `PROXY_NETWORK`, le nom
  `slopesque-server`, aucun port) quand le `infra/.env` de la machine nomme ce réseau, sinon `docker-compose.port.yml`
  (le port `PUBLIC_BIND:PUBLIC_PORT` : Caddy sur le réseau de la machine, une machine en `IP:port`, `pnpm stack:up` et
  les e2e contre la pile, toujours `:23180`). Un override ne peut pas retirer un port (Compose fusionne les listes de
  `ports`, et `!reset` demande un Compose récent) : d'où le port dans son propre fichier plutôt qu'un `ports: !reset`.
  `infra/compose.sh` choisit sur la machine (`deploy.sh` et toute commande à la main passent par lui) ; `pnpm
  prod:admin` entre dans le conteneur trouvé par ses étiquettes Compose (indépendant des fichiers, donc aussi avant le
  premier déploiement). La santé se vérifie **dans le conteneur** (`wget` de l'image Alpine ; un `healthcheck` dans le
  compose, le même que celui de l'image, qu'attend `up --wait`), plus jamais par `127.0.0.1:<port>`. `caddy.sh install`
  choisit l'amont d'après `PROXY_NETWORK` (le conteneur), refuse un `PROXY_NETWORK` qui n'est pas un réseau de Caddy, ou
  un Caddy sur un réseau Docker sans `PROXY_NETWORK` (127.0.0.1 y serait Caddy lui-même) ; `127.0.0.1:PUBLIC_PORT`
  seulement pour un Caddy sur le réseau de la machine. `pnpm deploy:prod --check` devient **en lecture seule** (les
  scripts lus depuis le dossier temporaire, `sh -s`, rien d'écrit dans `infra/`) et dit l'exposition (`compose.sh
  exposure`) : ✓ le serveur sur le réseau du proxy sans port ; ⚠ un port encore publié avec `PROXY_NETWORK` (la machine
  avant son premier déploiement) ; ✖ un service de données avec un port, le serveur hors du réseau du proxy, ou
  injoignable. **Migration de la machine** : elle a déjà `PROXY_NETWORK` et le site sur `slopesque-server:23100` ; le
  premier déploiement (la release) recrée le serveur sans port, sous le même nom sur le même réseau : Caddy n'est pas
  rechargé et n'a pas à l'être (la coupure est celle de tout déploiement). `--books` ensuite recrée le serveur **puis**
  récrit le site (ses deux blocs sur le conteneur) et recharge Caddy : le bloc de Slopesque ne change pas d'amont entre
  les deux. Le pas à pas est dans `RELEASE.md` (« L'exposition du serveur ») ; les actions de Rémi dans `MANQUES.md`.
  Revenir à une version d'avant recopie ses fichiers : le port revient avec elle.
- **Réponses aux « à confirmer » du round r2b** (fin de `work/CONFIRM.md`) : validés tels quels — les libellés des
  reliures, le champ « Papier (mm par page) » du PDF couverture (défaut 0,06), « Insérer » avec « Image » seule dans
  `?draw-lab`. Changés par ce round — l'alerte du dos carré collé sous 32 pages (au rapport, contrôlable : R3-07), les
  agrafes (R3-08, l'entrée « le pli reste le bord du papier » revue), le clic en bas du panneau (R3-13). Les autres
  choix du round r2b sans réponse restent ceux du code.
- **Qui fait quoi.** R3-SPEC : ce changement, `SPEC.md` v1.2, `TESTS.md` §2.18, le texte du livre de présentation.
  R3-STUDIO : R3-01, R3-06, R3-07, R3-13 (`features/book`, `packages/book`, la mise en page étroite du Dessin).
  R3-TEXT : R3-02 à R3-05 (`features/draw/editor`, `features/richtext/editor`, `packages/draw`, le texte des pages de
  `features/book`) ; la note de l'ajustement et son bouton sont à R3-TEXT, la liste, la pastille et « Contrôler » à
  R3-STUDIO (une alerte d'ajustement trop petit est une alerte comme les autres). R3-ENGINE : R3-08 à R3-10
  (`packages/book-reader`). R3-PUBLISH : R3-11, R3-12 (`apps/server/src/books`, `infra/`, `tools/deploy*`, les liens de
  `features/book/publish`). R3-INFRA : R3-14 (`infra/`, `tools/deploy.mjs`, `tools/stack.mjs`, le workflow Release,
  `RELEASE.md`, `ADMIN.md`).

### 19d. Round r4 : l'essai de Rémi sur `307056c6` (2026-12-17, au soir)

Rémi a essayé `feat/book-app` à `307056c6` : « on devrait être proche d'un rendu validable pour la V1 » (proposal,
décisions 77 à 85 ; ses mots : `.ai-docs/apps-011/work/round-r4/remi-2026-12-17.txt`). La liste est le round r4 de
`tasks.md` (§12, `R4-01` à `R4-08`). Ses vrais choix sont le **lot 8** (`.ai-docs/apps-011/QUESTIONS-8.md`, Q8-01 à
Q8-04) : l'option ⭐ est ce que le round fait. Ce que le développement choisit est écrit ici comme **valeur par défaut,
à confirmer par le développement** ; l'orchestrateur aligne ce texte sur le code à la fusion.

- **Les agrafes posées d'avance (R4-01).** Au centre du livre agrafé ouvert, les agrafes n'apparaissent qu'une fois la
  page posée et disparaissent dès qu'une page est prise : leur visibilité suit la planche et l'état du tournage (cause
  probable : `poseStaples` cache le groupe de l'intérieur dès qu'une feuille tourne et ne le montre qu'au repos sur la
  planche du milieu). Règle : les agrafes d'un livre agrafé sont **dans la scène pendant toute la lecture** (au milieu
  du livre ouvert comme sur le pli du livre fermé), posées sur le pli de la feuille du milieu ; **aucune bascule** de
  leur visibilité selon la planche, la prise ou le tournage. Seul ce qui les couvre vraiment les cache, par la
  profondeur (les feuilles posées dessus, la feuille qui tourne) ; si un masquage reste nécessaire (une agrafe vue à
  travers une feuille, un conflit de profondeur au pli), il se fait **progressivement** avec la feuille qui la couvre,
  jamais d'une image à l'autre. **Contrôles** (mode test, livre agrafé de 16 pages, planche du milieu ; un tournage
  scripté qui y arrive, un qui en part, une prise tenue à mi-chemin et relâchée, des deux côtés) : l'aire visible des
  agrafes, mesurée à chaque image, ne saute jamais (d'une image à la suivante, au plus la part que la feuille qui
  tourne couvre ou découvre dans cet intervalle ; valeur par défaut, à confirmer par le développement) ; au repos sur la
  planche du milieu, la même image qu'avant (comparaison au bruit près) ; le dos du livre fermé ne change pas (R3-08).
- **Les textures qu'on revoit, gardées (R4-02).** La garde derrière la couverture se voit quand la couverture tourne,
  puis est libérée quand une page la recouvre et se recharge au retour (une apparition). Le principe du round r1
  (« Couvertures rigides », T-026 : les plats jamais libérés) s'étend : l'**habillage** du livre — les deux faces de la
  couverture et de la quatrième, les **deux gardes**, la tranche ou le dos — est envoyé au GPU **une fois** et y reste
  en pleine définition tant que le livre est ouvert dans le lecteur (l'aperçu, le Lab, le HTML hors ligne, le livre
  publié), à toute position et dans toutes les reliures ; il n'est jamais rétrogradé en 512 px ni rechargé. La
  **planche d'où l'on vient** reste en pleine définition tant qu'elle est voisine (±1, la règle des niveaux de
  détail) : revenir d'une page ne montre aucun chargement ; une planche lointaine (une ancre, un saut) peut toujours
  arriver en 512 px puis se préciser. **Le budget** : chaque pièce de l'habillage coûte ses pixels × 4 octets × 4/3
  (mipmaps) — environ 22 Mo pour une face de 2048 px de côté, un peu plus pour une couverture reliée avec ses rabats, et
  ≈ 50 Mo en HD (3072 px) ; l'habillage d'un livre relié (cinq pièces) tient autour de 100 Mo en définition standard,
  celui d'un livre agrafé (quatre faces, sans tranche) un peu moins ; à côté de la plus grande planche (deux pages) il
  entre dans les 256 Mo du budget de qualité haute, pas toujours dans les 128 Mo du mobile. Quand le budget ne suffit
  pas, une pièce de l'habillage est gardée à une **définition moindre** (1024 px, ≈ 5,6 Mo), mais elle reste chargée :
  jamais libérée, jamais une apparition (valeurs par défaut, à confirmer par le développement, qui donne dans son
  compte rendu le coût réel par reliure et par format). **Contrôles** : dans le mode test, un compteur des envois de
  textures au GPU ; aller de la couverture à la planche 1, tourner la page 1 par-dessus la garde, revenir, puis la même
  chose à la fin du livre (quatrième et sa garde) et en arrière d'une page au milieu : aucun envoi pour une texture
  déjà en pleine définition, aucune image où elle s'affiche en 512 px ; les trois reliures ; le test « aller-retour de
  100 pages » (la mémoire revient à son niveau de départ) reste vrai.
- **Ce que fait le réglage de qualité (R4-03).** Rémi demande comment marche « la qualité » qu'il a vue dans le Lab.
  C'est le **niveau de rendu 3D** du moteur, distinct de la **définition des textures** (« Standard » 2048 px ou « HD »
  3072 px, choisie à Terminer, qui ne change que la netteté des pages). Trois niveaux :
  **haute** — densité de pixels jusqu'à 2, bloom (les reflets de la couverture, les étoiles), anticrénelage SMAA,
  finition (vignette légère et grain), feuilles en 48 × 12 segments, toutes les particules des fonds ;
  **moyenne** — densité jusqu'à 1,5, bloom et SMAA, sans finition, feuilles en 32 × 8, 70 % des particules ;
  **basse** — densité 1, ni bloom ni SMAA ni finition, feuilles en 24 × 6, 40 % des particules.
  Il se **choisit seul**, jamais par le lecteur ni par l'auteur : dans le panneau (l'aperçu de l'atelier, l'accueil
  animé) **moyenne** ; dans le livre téléchargé ou publié, **haute** sur un ordinateur, **moyenne** sur un téléphone
  (les valeurs `quality` du préréglage) ; puis, si l'image moyenne dépasse 20 ms pendant 2 s, il descend d'un niveau et
  n'en remonte pas de la session. Seul `?book-lab` le force (le sélecteur « Qualité », pour comparer). Rien ne change à
  ce choix dans ce round ; offrir un réglage à l'auteur ou au lecteur est Q8-04 (⭐ : automatique, comme aujourd'hui).
- **Aucune bande claire à la gouttière (R4-03).** Rémi voit des bandes blanches sur le bord intérieur des pages,
  « comme si celle inférieure dépassait », en basse et en moyenne, et trouve la moyenne « très propre » : les deux se
  contredisent, la mesure tranche. Le développement **capture chaque niveau** (haute, moyenne, basse), dans les trois
  reliures, planche ouverte (une du début, celle du milieu, une de la fin) et pendant un tournage (au tiers, à la
  moitié, aux deux tiers), à 780 × 620 et à 360 px, et dit dans son compte rendu quel niveau montre les bandes et quel
  niveau était propre. Cause probable, à vérifier : la grille plus grossière des niveaux bas (moins de segments en
  largeur) coupe la levée de la feuille près de la gouttière par des segments droits, si bien que le bord d'une feuille
  du dessous passe devant ; ou un conflit de profondeur des tranches des blocs, que le SMAA cache en moyenne. Règle :
  **à aucun niveau**, ni au repos ni pendant un tournage, le bord d'une feuille du dessous ne se voit à la gouttière
  au-dessus de la page visible ; la correction ne dépend pas de la densité de la grille (par exemple une grille plus
  serrée près du dos à tout niveau, ou des décalages de pile qui tiennent compte de l'écart de la corde), et **le rendu
  du niveau propre ne change pas**. **Contrôles** (mode test) : dans chaque capture ci-dessus, la colonne de la
  gouttière (quelques pixels de part et d'autre du pli) ne contient aucune bande plus claire que la page voisine
  (aucune bande de plus de 1 px de large, plus claire que la page à côté et à plus d'un ΔE2000 de 3 d'elle ; valeurs
  par défaut, à confirmer par le développement) ; les captures du niveau propre, prises **avant** la correction, et
  celles d'après sont identiques au bruit mesuré près. Les captures `R4-03-*` de chaque niveau, avant et après, vont à
  Rémi.
- **Le curseur dans la couleur du texte (R4-04).** Le curseur clignotant du texte riche est d'un gris très clair. Règle
  pour l'éditeur du Texte riche, dans **tous ses hôtes** (Ma Petite Histoire, l'application Texte riche, Propositions) :
  le curseur prend la **couleur du texte là où il se trouve** — la couleur du passage (la marque de style d'un livre)
  ou, sans couleur posée, la couleur du texte du document (celle du livre par défaut, ou l'encre du thème dans le
  chat) — par `caret-color` qui suit la couleur calculée du texte, jamais une couleur fixe ni l'encre du verre (le
  document reste sur son vrai fond). Dans l'application Texte riche et Propositions, où le texte a la couleur du
  thème, le curseur prend donc celle du thème : lisible en clair et en sombre, avec les deux tons de verre. **Test** :
  la couleur calculée du curseur égale celle du texte au point d'insertion, dans un passage coloré et hors de lui,
  dans les deux thèmes ; une preuve visuelle des trois hôtes.
- **Le bouton de couleur montre la couleur (R4-05).** L'icône de « Couleur du texte » est une palette indistincte. Elle
  devient la lettre de l'outil **soulignée d'une barre de la couleur courante** (celle du texte choisi ; « Par défaut »
  montre la couleur du texte du document), la forme des traitements de texte connus ; une icône de `design/` et une
  couleur passée par une propriété nommée, sans couleur en dur ; une barre d'une couleur proche du fond de la barre
  garde un liseré lisible (un bord du jeton du ton). « Surligner » suit la même forme avec la couleur du surlignage
  (barre vide et barrée pour « Aucun ») (valeurs par défaut, à confirmer par le développement). Le libellé et
  l'infobulle ne changent pas ; le nom accessible dit aussi la couleur (« Couleur du texte : #1f4e8c »).
- **La fenêtre des couleurs sur la surface du thème (R4-06).** La fenêtre qu'ouvrent ces deux boutons (« Par défaut »
  ou « Aucun », la palette du livre, le sélecteur libre) n'a pas de fond : elle se lit mal. Elle prend la **surface des
  menus de la barre** — la même que « ⋯ » et ses sous-menus : le ton de verre que l'hôte donne (givré ou sombre), ou à
  défaut la surface du thème de Slopesque (clair ou sombre) — par les pièces de `design/` (le `Floating` dans la
  racine du ton, ou une variante de surface de la pièce si elle manque, ajoutée à `design/` avec son `?kit` et son
  test) ; aucune règle de `design/` n'est re-stylée depuis la fonctionnalité (règles de la bibliothèque). Ses textes et
  ses contrôles suivent « Le contenu du verre suit son ton » : le test de contraste mesuré (4,5:1 pour un texte, 3:1
  pour une icône ou un bord) l'ajoute à ses surfaces, dans les deux tons et les deux thèmes.
- **Écouter avant d'importer (R4-07).** La fenêtre « Importer un son » (et « Remplacer un son ») gagne un **petit
  lecteur** sous le nom du fichier et au-dessus du champ « Nom » : lecture / pause, une barre de progression qui se
  déplace au clic ou aux flèches, le temps écoulé et la durée. Il joue **le fichier choisi**, tel que le navigateur le
  décode (avant la compression ; pour « Changer la qualité », le MP3 gardé), par la sortie unique de Slopesque (le
  volume général et « Couper le son de Slopesque » s'y appliquent) ; il respecte « Un seul son du livre à la fois »
  (lancer l'écoute coupe l'aperçu ou l'écoute de la liste ; l'inverse aussi) ; il s'arrête quand la fenêtre se ferme,
  quand l'import commence ou que le panneau se cache. Il se construit avec les pièces de `design/` (bouton à icône,
  `Slider` ou `Meter`) et ce que la fonctionnalité du son du livre a déjà (le décodage de l'import, l'écoute de la liste
  `use-listen`) ; s'il manque une pièce réutilisable (un petit lecteur), elle entre dans `design/` avec son `?kit` et
  son test. Le lecteur est **inactif** tant que le fichier n'est pas décodé, et absent si le fichier est refusé.
- **Le bruit de page du livre (R4-08).** Aujourd'hui, le bruit de page est le froissement intégré au lecteur, activé
  par livre (`pageTurnSound`). Il devient **un choix** : le froissement intégré (le défaut) ou **un son du livre**.
  - **Modèle** (Q8-01 ⭐ : un son de la liste du livre) : le plan des sons garde `pageTurnSound: boolean` (le bruit de
    page joue ou non ; faux par défaut, comme avant) et gagne `pageTurnSoundId: Ulid | null` — `null` : le froissement
    intégré ; sinon l'identifiant d'un son de la liste du livre. Un invariant de `bookIssues` exige que l'identifiant
    nomme un son du livre. Supprimer ce son remet `null` (le froissement) dans **le même pas**, et la confirmation de
    la suppression le dit (« Il sert aussi de bruit de page : le froissement le remplacera. ») ; « Remplacer » et
    « Qualité… » le gardent ; renommer ne change rien. Le son reste un son de la liste comme les autres (il peut aussi
    être posé sur une page ; il garde son type) ; sa ligne porte une marque « Bruit de page ». Un seul bruit de page
    par livre (Q8-02 ⭐).
  - **Où il se choisit** : l'onglet **Sons**, à la place de l'interrupteur « Bruit de page à chaque tournage » : un
    choix **« Bruit de page »** — « Aucun », « Froissement (intégré) », puis les bruitages du livre, et **« Importer un
    son… »** (la fenêtre d'import, son type proposé « bruitage », et l'import fini, le son est choisi) —, avec un bouton
    pour l'écouter. Un son choisi dont on change le type en ambiance reste choisi et se montre dans le choix. Terminer ›
    Présentation montre le même choix (le même composant) à la place de son interrupteur « Bruit de page ».
  - **Annuler** (Q6-04 B, Q7-12 A) : choisir le bruit de page est un pas de l'historique de la structure ;
    « Importer un son… » depuis ce choix fait **un seul pas** (l'import et le choix) ; supprimer le son choisi, un seul
    pas (la suppression et le retour au froissement).
  - **Durée** (Q8-03 ⭐) : un bruit de page importé joue **au plus ses 3 premières secondes**, coupé par un fondu de
    150 ms ; le choix et la fenêtre d'import le disent pour un son plus long (« Comme bruit de page, seules ses 3
    premières secondes s'entendront. ») ; rien n'est refusé. Chaque tournage le relance, hors de la file des bruitages
    et sans atténuer l'ambiance, comme le froissement ; au plus **3** à la fois, un 4ᵉ arrête le plus ancien en fondu
    court (valeurs par défaut, à confirmer par le développement). Son volume est le volume relatif du son, sous le
    volume du livre.
  - **Taille** : le son est dans la liste : il compte dans le total des sons (l'alerte de 15 Mo), dans la taille
    annoncée du HTML et dans le poids d'une publication (60 Mo), **une fois**, même s'il est aussi posé sur des pages.
  - **`.mph` et livre** : `pageTurnSoundId` est dans `book.json` (le squelette, avec le plan des sons), dans la
    **version 2** du livre et du `.mph` (jamais publiée : pas de nouvelle version) ; un fichier écrit avant ce round se
    lit avec `null` (le froissement), rien n'est réécrit avant le prochain enregistrement ; un `.mph` dont
    l'identifiant ne nomme aucun son du livre est refusé (l'invariant) ; l'aller-retour `.mph` garde le choix.
  - **Manifeste** : `sound.pageTurnSoundId: string | null`, l'identifiant d'un son de `sound.sounds` (dans la **version
    2** du manifeste, jamais publiée) ; `null` : le froissement du lecteur. Le lecteur lit un manifeste sans ce champ
    (le livre de présentation, un HTML d'un round d'avant) avec `null`. Le lecteur décode le son du bruit de page **dès
    le départ** (il sert à chaque tournage) ; un son absent ou illisible joue le froissement à sa place (règle 5).
  - **HTML hors ligne et archive** : le son est déjà dans les sons du livre (`data:` ou `audio/`) : rien de plus, pas de
    copie. **Livre publié** : ses octets sont vérifiés comme tout son (MP3) ; le serveur **refuse le manifeste entier**
    si `pageTurnSoundId` ne nomme aucun son de `sound.sounds` (son schéma Zod) ; aucune autre route. **EPUB, PDF** : sans
    effet (l'EPUB n'a pas de bruit de page ; un son posé sur une page garde son bouton). **Le livre de présentation**
    garde le froissement intégré.
  - **Tests** : modèle (invariant, suppression qui revient au froissement, aller-retour `.mph`, un `book.json` sans le
    champ), manifeste (`manifestSound`, la lecture sans le champ), lecteur (le son choisi joue à chaque tournage,
    coupé à 3 s, au plus 3 à la fois ; repli sur le froissement), serveur (un identifiant inconnu refusé, un connu
    accepté), composant (le choix, « Importer un son… » en un pas, Annuler / Rétablir) et une étape e2e `book` (importer
    un son court, le choisir, l'entendre au tournage de l'aperçu — par l'horloge et l'état audio du mode test — puis
    dans le HTML téléchargé).
- **Qui fait quoi.** R4-SPEC : ce changement, `SPEC.md` v1.3, `TESTS.md` (§2.19, §6) et `QUESTIONS-8.md`. R4-ENGINE :
  R4-01 à R4-03 (`packages/book-reader` hors de `src/audio`, le Lab, les étapes e2e du Lab et du livre hors ligne).
  R4-RICH : R4-04 à R4-06 (`features/richtext/editor`, `design/` si une pièce manque). R4-SOUND : R4-07, R4-08
  (`features/book` : la fenêtre d'import, l'onglet Sons, Terminer ; `features/book/sound` ; `packages/book` : le plan
  des sons, le manifeste, l'invariant ; `packages/book-reader/src/audio` : le bruit de page seulement ;
  `apps/server/src/books` : la validation).

### 19e. Round r5 : l'essai de Rémi sur `7eefb9b7` (2026-12-18)

Rémi a essayé `feat/book-app` à `7eefb9b7` (proposal, décisions 86 à 89 ; ses mots :
`.ai-docs/apps-011/work/round-r5/remi-2026-12-18.txt` ; la liste : `tasks.md` §13).

- **Le lot 8 tranché** (Q8-01 A, Q8-02 A, Q8-03 A, Q8-04 A) : les « valeurs par défaut » du §19d pour le bruit de page
  (R4-08) et le réglage de qualité (R4-03) sont des **décisions** : un son de la liste du livre, un seul par livre,
  au plus 3 s avec fondu et au plus 3 à la fois ; la qualité choisie seule par le moteur, forcée seulement dans le Lab.
- **Confirmations** : aucune bande claire sous « haute » ; aucune apparition des agrafes. L'agrafe parfois visible à
  travers la page pendant un tournage lent est acceptée pour la V1 et ne change pas.
- **La garde comme une page (R5-01).** La correction du round r4 (l'habillage gardé sur le GPU, §19d) ne suffit pas
  dans le navigateur de Rémi : la garde réapparaît encore après un tournage par-dessus. Règle : la garde n'a **pas de
  chemin à elle** ; elle est une face de feuille comme les autres, avec le même préchargement, la même conservation et
  le même budget que les pages. **La cause réelle n'était pas une texture.** Relevée image par image dans le Lab, sous
  le vrai GPU de la machine (Chromium, ANGLE sur D3D12, Intel Iris Xe) comme sous SwiftShader : la texture de la garde
  reste la même, en pleine définition, sans aucun envoi au GPU de tout l'aller-retour — elle suit déjà le chemin des
  pages (la même réserve de textures, le même plan : un tournage d'avance, le même budget). Ce qui « se charge », c'est
  le **bloc de pages** : son épaisseur suit les feuilles de son côté une fois le tournage fini, puis se tasse en
  150 ms ; en revenant sur la garde, la page qui la quitte était encore comptée dans le bloc gauche, dont le dessus —
  un papier uni, sans l'ombre de la page qui tourne — couvrait la garde pendant tout le tournage et jusqu'à ce qu'il
  se soit tassé : la garde « apparaissait » alors d'un coup (écart de 14 à 44 sur 255 au point mesuré). Une page ne le
  montre jamais : elle est posée **sur** son bloc, la garde **dessous** (le carton d'un relié, le sol d'une couverture
  souple). Les tests du round r4 comparaient les textures (identité, définition), jamais l'image : ils ne pouvaient pas
  le voir. Un livre en dos carré collé de l'échantillon (48 pages) ne le montrait pas : le bloc d'une seule feuille y
  est trop mince pour être dessiné. **Règle** : un bloc sur lequel plus aucune feuille ne repose (toutes celles de son
  côté tournent ou sont soulevées par un coin) n'est plus dessiné, dès la première image du tournage — la garde se
  montre sous la page qui la quitte, avec l'ombre de celle-ci, comme une page sous une page ; tout autre bloc garde
  son épaisseur et son tassement (`blockSheets`, `turns/leaf-pose.ts`). Aucune mémoire de plus ; le plan des textures
  ne change pas (l'habillage reste gardé en pleine définition pour la vie du livre où il tient, §19d). Tests : le
  livre posé image par image dans chaque reliure (`scene/endpaper.test.ts`), et dans le Lab, chaque image de la
  couverture ouverte, d'une page tournée sur la garde puis du retour, devant et derrière, lue telle quelle et garde
  seule (`bookLab.endpaperCheck`, `tests/e2e/book/lab-endpaper.mjs`) ; l'aperçu du panneau, le HTML hors ligne (Chromium)
  et le livre publié reviennent sur la garde d'une planche 2 : une fois la page posée, la garde ne change plus
  (`endpaper-return.mjs`).
- **La passe de qualité.** Sur la méthode d'ARCH-004 : mesures du code ajouté, revues par zone, constats dans
  `.ai-docs/apps-011/work/AUDIT-MPH.md`, « À faire » corrigés sans changement de comportement, de protocole, de schéma
  ni de format, « À décider » au lot 9 (`.ai-docs/apps-011/QUESTIONS-9.md`), docs remises à jour, relecture à neuf ;
  puis la porte complète (§13.9), celle que 7.14 attend.
- **Le contrôle du Lab et la CI (décisions 98 à 100).** Le Lab de la suite `book` est découpé en neuf étapes
  (`labColours`, `labHand`, `labDressing`, `labRotation`, `labStaples`, `labTurns`, `labBands`, `labEndpapers`,
  `labReload`), chacune sur les trois reliures, sur une page construite une fois (`labPage`) : `--only labEndpapers` ne
  paie plus que la garde, et chaque partie a son temps. La garde et le retour sans rechargement se lisent sur une page de
  280 × 200 (sous SwiftShader, chaque image dessinée coûte ses pixels ; les textures n'en dépendent pas). La garde est
  lue **par les pixels** sur le relié et **par la pose** du livre sur les deux autres
  (`endpaperPose` : le bloc de son côté ou une feuille au repos dessinés sur elle, sans dessin), avec le **témoin**
  `endpaperWitness` (les blocs posés par leur ancienne règle) que le contrôle doit voir — sur le relié par les pixels, en
  agrafé par la pose ; en dos carré collé, le bloc d'une feuille de l'exemple est trop mince pour être dessiné, le
  défaut n'y apparaissait pas (`lab/garde-pose.test.ts` le dit aussi). Les très grandes pages (3072 px) sur le seul
  relié ; les deux autres font le même parcours dans les images du Lab (2048 px). Mesuré sous SwiftShader : la garde de 502 s à 57–85 s, le
  retour de 889 s à 86 s, le Lab entier d'environ 2 670 s à 1 270 s, les mêmes 70 vérifications. La CI : à chaque demande de fusion et poussée, les
  autres suites et l'ensemble `smoke` du livre (`firstBooks`, `studio`, `preview`, `outputs`, `publish` ;
  `node all.mjs --set smoke`) ; la suite du livre entière dans le workflow « E2E livre complet » (à la demande) et dans
  la porte locale avant chaque release (`RELEASE.md`, rappelée par le plan de `pnpm release`) ; `timeout-minutes` sur
  chaque job (`tools/workflows.test.mjs`) ; EPUBCheck dans son job, son dossier en cache par version
  (`EPUBCHECK=run` ; `pnpm check` de la CI : `EPUBCHECK=skip`).

### 19f. Lot 9 : les formes de développement retirées, les noms des reliures (décisions 90, 101 b)

- **Les formes lues (décision 90).** Rien de Ma Petite Histoire n'a été publié (`main` et les tags n'ont pas
  `packages/book`) : le livre, le `.mph`, le manifeste, le préréglage et le document v3 du Dessin ne lisent que leur
  **forme actuelle**. Partent : les cinq montées de `load.ts` (v1 → v2 relié, `review`, `description`, `checked` du
  livre et des pages, `pageTurnSoundId`), les sept `.default()` du préréglage (`book.gutterCm`, `softCover`,
  `staples`, `perfectBound`, `curl.followMs`, `curl.deadZone`, `curl.grabZone`) et les constantes qui les
  nourrissaient, `upgradeManifest` (modèle et serveur), la montée v1 et les groupes complétés du lecteur
  (`MANIFEST_VERSIONS` = `[2, 2]`, `book.gutterCm` et `pageTurnSoundId` non complétés), et la réparation d'une « v3
  précoce » du Dessin (`upgrade.ts` ne touche plus un document v3 ; v1 et v2, publiés, montent toujours, et
  `upgradeLayers` des pas d'historique gardés reste). Les numéros de version ne bougent pas (livre 2, `.mph` 2, page 1,
  manifeste 2, préréglage 1, Dessin 3). Un fichier d'une forme intermédiaire suit le chemin « invalide » de son lecteur :
  le livre ne s'ouvre pas, le `.mph` est refusé (« Ce projet est abîmé »), un `.mph` de version 1 aussi
  (`mphVersion` < `MPH_VERSION` : invalide), le serveur répond « Mets l'extension à jour. » à un manifeste de version 1
  (sa plage `min` est ramenée au moins à `MANIFEST_VERSION`) et « Manifeste invalide (…) » à une forme ancienne de la
  version 2, le lecteur autonome « Manifeste incomplet : … ». **Dès la première release**, la compatibilité entre
  versions publiées est exigée ; sa politique sera discutée en temps voulu (Rémi).
- **Le vocabulaire des reliures (décision 101 b).** Un nom par chose, le même dans le livre, le `.mph`, le manifeste,
  la validation du serveur, le lecteur, l'application, les tests, les fixtures, le livre d'accueil et la spec ; aucun
  alias. Le tableau vit en tête de `packages/book/src/index.ts`.

  | Interface | Genre (`binding.kind`) | Prédicats | Préréglage |
  |---|---|---|---|
  | « Relié » | `hardcover` | `hasSpine` | `book`, `materials.cover` |
  | « Non relié (agrafé) » | `stapled` (était `softcover`) | `isSoft`, `isStapled` | `softCover`, `staples` |
  | « Dos carré collé » | `perfectBound` (était `perfectbound`) | `isSoft`, `hasSpine` | `softCover`, `perfectBound` |
  | « souple » (les deux) | — (une famille, pas un genre) | `isSoft` | `softCover` |

  Les genres sont l'adjectif du livre en camelCase anglais (*a hardcover, stapled, perfect-bound book*) ; le groupe
  `perfectBound` du préréglage porte le nom du genre qu'il règle, `staples` l'objet que pose `stapled`, `softCover` la
  couverture de la famille souple. Les mots de l'interface ne changent pas.

### 19g. Round r6 : l'essai de Rémi sur `68184c87` (2026-12-19)

Rémi a essayé `feat/book-app` à `68184c87` (proposal, décisions 102 à 104 ; ses mots :
`.ai-docs/apps-011/work/round-r6/remi-2026-12-19.txt` ; la liste : `tasks.md` §14). Il demande des tests limités à
chaque correction, pour aller vite : les étapes `--only` concernées, pas de porte complète de toutes les suites dans
ce round (celle de 13.9 est verte sur `8265f5c9` ; la porte de release la refera).

- **Les boutons du lecteur (R6-01).** Les commandes du lecteur autonome (`standalone/controls.ts`) reçoivent leurs
  actions d'un objet : le lecteur 2D donne des fonctions, le moteur 3D **ses méthodes**. Une méthode passée telle
  quelle à `addEventListener` perd son objet (`this` y est le bouton) : ◀, ▶, − et + ne faisaient rien dans le livre
  publié et le HTML téléchargé dès que WebGL 2 était là, et marchaient dans le lecteur 2D de secours. Les tests
  passaient par le clavier ou l'API de test, jamais par un clic. Règle : une commande appelle son action par l'objet
  qui la porte ; un test clique chaque bouton sur un objet à méthodes, et les étapes e2e du livre publié et du fichier
  hors ligne cliquent ▶ et ◀ et voient la page changer.
- **Les gardes dans l'EPUB (R6-02).** L'épine de l'EPUB suit les planches du livre (`spreads.ts`) : une page EPUB par
  garde, à sa place, rendue comme la garde des planches du PDF écran ; sans texte ni son ; l'alternance gauche /
  droite devient régulière de la couverture à la quatrième.
- **Le lien dans le chat (R6-03).** « Envoyer le lien dans le chat » envoie le message par le chemin d'envoi du chat
  (`chat:send`, validé et diffusé par le serveur), comme les Stickers et le Navigateur. **Cliquable** : `findLinks`
  (`packages/engines/src/links.ts`) fait un lien d'un nom d'hôte dont le dernier nom est en lettres (avec `http(s)://`)
  ou d'une extension connue (sans) ; `http://127.0.0.1:23100`, l'adresse du développement, n'en est pas un, et la
  récupération sûre (`safeFetch`) refuse le bouclage, donc aucun aperçu ; en production, `https://<domaine des
  livres>/<nom>/` est un lien et a son aperçu (Open Graph). Rien ne change aux règles des liens dans ce round.
- **Le partage du lien perfectionné (R6-04)** : une étude (`.ai-docs/apps-011/R6-PARTAGE.md`) et des choix pour Rémi
  (`QUESTIONS-10.md`), sans code ; toute nouvelle interface passe par une maquette validée d'abord.

### 19h. Round r7 : le lot 10, le partage du lien (2026-12-19)

Rémi a répondu au lot 10 (`QUESTIONS-10.md` ; ses mots : `.ai-docs/apps-011/work/round-r7/remi-q10-2026-12-19.txt` ;
décisions 105 à 111 ; l'étude : `.ai-docs/apps-011/R6-PARTAGE.md` ; la liste : `tasks.md` §15). Trois changements sont
codés (robots, balises, purge) ; deux attendent son choix sur maquettes (l'aperçu des livres dans le chat, « Partager »).

- **`robots.txt` (décision 106).** Un groupe par robot d'aperçu, avec ses jetons documentés (`Twitterbot`,
  `facebookexternalhit`, `LinkedInBot`, `Discordbot`, `TelegramBot`, `Slackbot-LinkExpanding`, vérifiés sur leurs
  documentations à jour), qui lui permet tout (`Allow: /`), puis `User-agent: *` / `Disallow: /` pour tous les autres.
  Un robot suit le groupe le plus précis qui le nomme : les moteurs de recherche restent dehors. `X-Robots-Tag: noindex,
  nofollow` reste sur chaque réponse : un robot d'aperçu n'indexe pas, et s'il le faisait, l'en-tête le lui interdit.
  Ces robots ne lisent que les liens qu'un joueur partage.
- **Les balises (décision 107).** Le gabarit pur `bookPage()` (`packages/book/src/html/book-page.ts`) les écrit, toutes
  échappées : `og:site_name` « Ma Petite Histoire » (en anglais aussi : c'est le nom de l'outil), `og:locale` selon la
  langue du livre, `og:image:type` `image/jpeg`, `og:image:alt` et `twitter:image:alt` (« Couverture de « *titre* » »,
  « Cover of “*title*” »), `theme-color` (le fond uni du livre, sinon le bleu nuit, la règle de `og.jpg`), et
  `twitter:label1/data1` (« Auteur » / l'auteur), `twitter:label2/data2` (« Pages » / le nombre de pages du livre).
  Les balises qui ne dépendent pas d'une adresse (nom du site, langue, couleur) valent pour toutes les pages ; celles de
  l'image, seulement pour le livre publié et le livre de présentation.
- **L'icône (décision 107 e).** Un petit livre neutre en SVG, une seule source dans le modèle pur, sans marque ni texte ;
  le serveur la sert sous `/_/` par son empreinte (SVG, et un PNG 180 × 180 pour `apple-touch-icon`) et répond
  `/favicon.ico` avec elle ; les pages de l'hôte des livres (livres, présentation, 404, 503) la nomment. Le test « aucune
  marque » parcourt aussi ces routes.
- **L'image versionnée et légère (décision 107 f).** `og:image` porte `?v=` + un jeton qui change avec chaque version
  publiée (la route ignore la requête) : les caches par adresse (Facebook, Discord, le chat de Slopesque) prennent la
  nouvelle couverture. L'image dépassant ~550 Ko est réencodée plus bas (qualité décroissante) jusqu'à passer, à la
  publication.
- **La purge des aperçus de Slopesque (décision 108).** Un aperçu du chat vit à deux endroits : la clé Redis
  `link-preview:<adresse>` (7 jours) et `data.preview` du message (en base). Quand une adresse de livre cesse de mener
  à ce livre (retrait, ménage d'un livre expiré, `books:delete`, `accounts:delete` avant l'effacement en cascade, un
  livre republié sous un autre nom pour son ancien nom), le serveur : efface les clés Redis de cette adresse (toutes
  ses formes : avec ou sans barre finale, ancre, requête, sous-chemin) ; retire `preview` des messages dont l'aperçu
  mène à l'hôte des livres et à ce nom (même hôte, premier segment du chemin égal au nom), et les diffuse par
  `message-updated` aux salons ouverts. Une republication sous le même nom oublie seulement la clé Redis (le prochain
  message lit la nouvelle page) ; les messages déjà envoyés gardent leur aperçu, le livre étant toujours là. La console
  agit sur la base et Redis elle-même, puis prévient le serveur en marche par un avis du module des livres
  (`AdminNoticeBus`) pour les salons ouverts. Sans Redis, rien à oublier ; une purge qui échoue est dite au journal et
  ne bloque jamais le retrait. En développement, aucun aperçu n'existe (adresse IP, récupération sûre) : la purge est
  prouvée par les tests du serveur, qui posent eux-mêmes un message avec l'aperçu d'un livre.
- **Le texte de « Retirer… ».** « Le lien ne marchera plus. Les aperçus déjà envoyés dans d'autres applications
  peuvent y rester. » (la seule chose possible ailleurs : le dire.)
- **Ce que le développement a établi.** Les jetons des robots : `facebookexternalhit` (Facebook, Instagram,
  Messenger ; les autres agents de Meta — `meta-externalagent`, `meta-webindexer`… — restent refusés), `Discordbot` et
  `Slackbot-LinkExpanding` lus sur leurs documentations (Slack dit ne pas suivre `robots.txt`) ; `Twitterbot`,
  `LinkedInBot` et `TelegramBot` sont les jetons d'usage (X et LinkedIn n'ont pas de page lisible qui les nomme,
  Telegram ne documente rien). L'icône et le bleu nuit ont leur source dans `packages/book/src/html/site.ts`. Le jeton
  `v` de `og.jpg` est le début du `buildHash` de la version. « Pages » (`twitter:data2`) compte les pages intérieures,
  comme l'atelier (la console `books:list` compte encore les textures, couvertures comprises). La purge vit dans
  `books/book-previews.ts` (Redis, avis), `messages/preview-drops.ts` (les messages, marqués réécrits pour les
  appareils qui les gardent) et `books/book-previews-live.ts` (les salons ouverts) ; une nouvelle publication oublie
  aussi la clé Redis de son nom, même neuf (une lecture faite pendant que le nom était libre ne masque pas le livre).
  L'image d'aperçu recopiée par le chat (usage `preview`) n'est pas effacée : plus rien ne la montre, son adresse ne
  se devine pas, elle part à ses 7 jours.
- **Les maquettes (décisions 109 à 111).** `.ai-docs/apps-011/MAQUETTES-R7.md` : A (aperçu natif), B (carte de livre)
  et C (l'aperçu Open Graph d'aujourd'hui) côte à côte, clair et sombre, en ligne et hors ligne, avec le menu
  « Navigateur · Nouvel onglet » de « Lire » ; le bouton « Partager » du lecteur publié et son repli « Copier le lien ».
  Aucun code de ces options avant le choix de Rémi.

### 19i. Round r8 : la carte du livre dans le chat, « Partager » et son menu (2026-12-19)

Rémi a choisi sur les maquettes de `MAQUETTES-R7.md` (ses mots : `.ai-docs/apps-011/work/round-r8/remi-2026-12-19.txt` ;
décisions 112 à 117 ; la liste : `tasks.md` §16).

- **La carte (décision 112).** Une sorte de message `book` : `data.book` est une `BookCardView` (`url`, `title`,
  `author`, `pageCount` — les pages intérieures, `interiorPageCount` —, `cover` — `null` hors ligne —, `until` en ms,
  `offline`), tous les champs toujours envoyés (obligatoires). Le `text` du message est le titre : la citation dit
  « Livre · *titre* ». En base, la carte garde aussi l'identifiant interne et le nom du livre (`StoredBookCard`) ; la vue
  les retire (l'identifiant interne n'est jamais montré). L'intention `book:send { bookId }` passe par les gardes du chat
  (dans un salon, limite des messages) ; refus : « Ce livre n'est pas le tien. », le livre hors ligne, hors d'un salon.
- **La couverture réduite.** À la publication, à côté de `og.jpg`, le serveur fait une vignette carrée de 160 px (WebP)
  de la couverture sur le fond du livre (la règle de `og.jpg`), rangée avec les fichiers du livre (sorte `cover`,
  effacée avec eux) et servie par l'hôte des livres à `/<nom>/cover.webp` (1 jour, `Cross-Origin-Resource-Policy:
  cross-origin`), 404 hors ligne ; la carte l'écrit `…/cover.webp?v=<build>` : une republication change l'adresse. La
  CSP de l'extension ne limite pas les images.
- **Suivre le livre.** Un seul mécanisme, `BookFollow` (`apps/server/src/books/book-follow.ts`) : `gone([{id, name}])`
  oublie les aperçus (décision 108) et met les cartes hors ligne ; `published` / `updated` rafraîchissent les cartes
  (titre, auteur, pages, couverture, fin) ; il regroupe les messages changés par salon, les marque réécrits, prévient le
  serveur en marche depuis la console (avis `book-messages-changed`) et ne fait jamais échouer l'appelant ;
  `BookFollowLive` envoie `message-updated` aux salons ouverts. Appelé au retrait, à « Prolonger », à la publication (nom
  d'un livre fini repris, ancien nom quitté, même nom), au ménage, par `books:delete` et `accounts:delete` (avant la
  cascade : les cartes, messages de l'auteur, partent avec ses messages). Une carte suit l'identifiant **et** le nom : un
  livre republié sous un autre nom laisse ses anciennes cartes hors ligne. Le panneau compte lui-même la fin avec
  l'horloge du serveur (« Encore 2 jours en ligne » à trois jours ou moins, « Dernier jour en ligne », hors ligne à la
  date passée).
- **La ligne.** `features/book/chat-line.tsx`, déclarée par `registerChatLine('book', …)` et chargée par
  `app/chat-lines.ts` : légère (ni publication, ni QR, ni moteur ; `CopyLink` dans `features/book/CopyLink.tsx`), sa
  feuille `book-chat.css` ne touche que `.bk-chat-*`.
- **Le protocole 3.** Une sorte de message qu'une extension installée ne sait pas afficher : `PROTOCOL_VERSION` 2 → 3
  (`RELEASE.md` « Quand augmenter `PROTOCOL_VERSION` »). Le serveur refuse l'extension 0.2.x (test
  `realtime.test.ts`) ; la mémoire du chat de l'appareil change de clé (`v3:`). La prochaine release : `pnpm release
  0.3.0 --min-extension`, portée « tout » (le garde-fou de `tools/release-guard.mjs` refuse le reste ; vérifié contre
  les constantes de `v0.2.0`).
- **La console (décision 115).** Deux colonnes écrites à la publication, `author` et `interior_pages` (migration
  `0019`) ; `books:list` / `books:show` : « 24 pages, 28 images de page » ; `books:delete` dit combien de cartes passent
  hors ligne.
- **« Partager » (décision 113).** Dans le lecteur publié seulement (la page porte son `og:url` ; aussi le livre de
  présentation de `/`) : `standalone/share.ts` (bouton et menu, un `<dialog>` modal), `share-targets.ts` (les adresses
  de partage, fonctions pures), `share-row.ts` (la rangée qui défile, ses bords estompés et ses flèches à la souris),
  `share-icons.ts` (les tracés de Simple Icons 16.41.0, CC0-1.0, et l'avis en commentaire légal gardé dans le fichier
  du lecteur, comme celui de three.js), `share.css` / `share-tiles.css` (les couleurs des marques nommées en tête). Sur
  téléphone, une feuille du bas avec sa poignée ; sur ordinateur, une bulle au-dessus du bouton, sans voile. En tête :
  « Partager ce livre », le titre, l'adresse en lecture seule, « Fermer » ; puis « Copier le lien », un trait, et dans
  l'ordre WhatsApp, SMS (téléphone), E-mail, Facebook, Pinterest (s'il y a une image), Telegram, X, Bluesky, Threads,
  « Plus… » (`navigator.share`, si le navigateur l'a). Le menu suit `prefers-color-scheme` (papier clair, verre
  sombre) ; la barre garde son verre sombre. Écartés (l'étude) : Messenger (identifiant d'application, pas sur
  téléphone : par « Plus… »), LinkedIn, Signal, Snapchat, Instagram, Discord, Mastodon, Reddit, le QR code. La
  construction du lecteur échoue si l'avis manque ou si « slopesque » apparaît dans son JS ou sa CSS.

### 19j. Round r9 : le QR code téléchargé et copié, G1 fermé, le Lab au développement (2026-12-19)

Les mots de Rémi : `.ai-docs/apps-011/work/round-r9/remi-2026-12-19.txt` ; décisions 118 à 121 ; la liste :
`tasks.md` §17.

- **Le QR code (décision 118).** Une seule source : les modules que `lib/qr.ts` calcule pour le code affiché (même
  texte, même niveau). Le SVG reprend la géométrie de `QrCode` (le fond blanc, le tracé noir, la marge de quatre
  modules ; les couleurs écrites dans le fichier, qui doit se lire hors du panneau) ; le PNG et le JPG sont dessinés
  sur un `OffscreenCanvas` à une échelle entière choisie pour atteindre 1024 px au moins, sans lissage ; le JPG part
  d'un fond blanc. Le fichier s'enregistre par `lib/save-file.ts` (le lien caché d'un composant), nommé d'après le
  livre. « Télécharger le QR code » est un `MenuButton` de `design/` (trois entrées) ; le code est entouré d'un
  `ContextMenu` (« Copier l'image », un trait, les trois téléchargements) et prend le focus pour la touche Menu et
  Maj+F10. La copie demande le presse-papiers dans le geste même (`ClipboardItem` avec la promesse du PNG, comme la
  visionneuse), la dit, ou dit le refus et propose le téléchargement.
- **Le Lab (décision 120).** Le Lab vit dans `features/book/lab/` (`?book-lab`, chargé par `main.tsx` seulement quand
  `import.meta.env.DEV` ou le mode `kit`) et dans l'entrée `lab` de `@slopesque/book-reader` (outils de mesure). La
  construction de l'extension le laisse de côté (la sonde `tools/release-probe.mjs` cherche dans l'extension publiée
  `book-lab`, `tp-rotv` — la classe de la vue racine de Tweakpane, qui n'écrit pas son nom une fois minifié — et
  `GTAOShader`, l'occlusion ambiante des outils de `@slopesque/book-reader/lab`, que seul `features/book/lab/`
  importe : `scripts/book-boundaries.mjs`) ; l'image du serveur ne copie du lecteur que `reader.iife.js`,
  `reader.css`, `reader.json` et les polices ; la construction du lecteur échoue en le nommant si un module du Lab
  entre dans `reader.iife.js` (le fichier que servent l'hôte des livres et que porte un livre téléchargé) : un module
  de `src/lab/`, Tweakpane, ou un module que seule l'entrée `lab` charge dans la construction ESM, lus dans les
  identifiants de modules du bundler (`tools/built.mjs`). Le coût du Lab dans `pnpm dev`, mesuré au round r9 sans
  l'ouvrir, est nul à la précision de la mesure (démarrage, mémoire, processeur au repos, reconstruction du moteur :
  `tasks.md` 17.3) : pas d'option de lancement, `?book-lab` reste ouvert dans `pnpm dev` comme avant.

## Risks / Trade-offs

- **Les extensions cassent Dessin, Texte riche ou Propositions** (R-05) → tout derrière un champ de profil ou une prop
  facultative ; M2 isolé ; suites `draw`, `proposals`, `run` et preuve visuelle avant / après.
- **Montée v2 → v3 du Dessin** (R-21) → fonction pure, fixtures v1 et v2 (projets et historiques), valeur neutre.
- **Fidélité de l'image du texte riche** (R-17, R-02) → banc M0, polices en `data:`, preuve édition / repos, repli
  Fabric.
- **Courbure peu naturelle** (R-01) → prototype précoce dans `?book-lab`, porte G1, test de conservation des longueurs.
- **GPU et mémoire du panneau** (R-04, R-16, R-24) → budgets « mobile », LOD, qualité adaptative, contexte libéré,
  historique borné en octets, rendu d'export page par page.
- **Taille de l'extension** (R-19) → trois niveaux de chargement, budget vérifié par la construction du moteur, encodeur et polices à la
  demande.
- **Tiptap dans une page zoomée** (R-20) → banc M0 passé (§15) : flottants par portail ; repli (édition à l'échelle 1
  dans un calque superposé) gardé en réserve.
- **Firefox ≥ 148 pas essayé** (R-23) → essais rejoués en M1 (stockage) et M4 (WebGL).
- **CSP `'wasm-unsafe-eval'` et revue des boutiques** (R-22, R-12) → jamais `'unsafe-eval'`, `.wasm` séparé avec sa
  licence et ses sources, note AMO ; repli : garder un MP3 d'origine ≤ 128 kb/s.
- **Abus de l'hébergement, noms devinables ou repris** (R-14, R-26) → comptes membres d'un salon, CSP stricte, aucun
  lien cliquable, `noindex`, 30 jours, 5 livres par compte, 4 caractères au moins, noms réservés, `books:delete` ;
  l'auteur est prévenu que qui connaît l'adresse peut lire le livre.
- **Bande passante et place du serveur** (R-15) → limites par livre, compte, heure et IP ; cache immuable ; refus à
  98 % ; balayage des orphelins.
- **Domaine des livres mal posé** (R-06) → `--books --check`, santé `books`, raison dite au bouton Publier, e2e contre la
  pile locale ; actions de Rémi dans `MANQUES.md`.
- **EPUB et PDF selon les lecteurs et imprimeurs** (R-09, R-10) → EPUBCheck, pages en images, avertissements RVB, boîtes
  relues en test ; voie Kindle Create documentée.
- **Gros livres** (R-11, R-13) → une page par fichier, un éditeur monté, déchargement, test sur 120 pages ; sons
  compressés, alerte à 15 Mo.
- **Périmètre** → un seul changement en jalons livrables, chaque jalon essayé par Rémi ; rien dans `main` avant sa
  validation.

## Migration Plan

- Le document du Dessin monte en v3 à la lecture ; aucun projet n'est réécrit tant qu'il n'est pas enregistré.
- Lot 9 (décision 90) : le livre, le `.mph`, le manifeste et le préréglage ne lisent que leur forme actuelle, sans
  montée depuis les formes du développement (§19f) ; un livre de test d'une forme plus ancienne ne s'ouvre plus et un
  livre publié sur un serveur de développement dans une forme plus ancienne est refusé par son lecteur : les rouvrir
  et les enregistrer (ou republier) avec la version d'avant le lot 9, ou les refaire. Les noms des reliures changent
  sans alias (`softcover` → `stapled`, `perfectbound` → `perfectBound`) : un livre agrafé ou en dos carré collé de
  test, ou son `.mph`, ne s'ouvre plus.
- Round r3 : le domaine des livres se met en service par `pnpm deploy:prod --books` après la fusion ; tant qu'il n'est
  pas lancé, le serveur de la machine répond sur cet hôte comme pour Slopesque.
- Round r3 : le premier déploiement de la version qui porte R3-14 recrée le serveur sans port sur la machine (Caddy le
  joint déjà par son nom : pas de rechargement) ; `pnpm deploy:prod --check` avant et après (RELEASE.md, « L'exposition
  du serveur ») ; `--books` après ce déploiement.
- Le protocole change (`hello.books`, `book:*`, marque `font` du chat) : selon la règle du dépôt, `--min-extension` au
  besoin, décidé à la release qui fait passer MPH en « prête ».
- Migration de base : tables `books` et `book_files` (Drizzle), appliquée au démarrage.
- Déploiement : `BOOKS_PUBLIC_URL` absent = publication désactivée avec son message ; le domaine des livres se met en
  place par `pnpm deploy:prod --books` quand Rémi a créé son DNS.
- MPH en « Bientôt » jusqu'à M7 ; fusion dans `main` après la validation de Rémi ; ARCH-005 ensuite.

## Open Questions

Round r4 : le **lot 8** (`.ai-docs/apps-011/QUESTIONS-8.md`) demande à Rémi où se choisit le son importé du bruit de
page (Q8-01), s'il existe aussi par page (Q8-02), ce qu'il advient d'un son long (Q8-03) et si le niveau de qualité 3D
reste automatique (Q8-04) ; l'option ⭐ de chacune est ce que fait le round r4 (§19d). Les valeurs que le round r4
laisse au développement (les seuils des contrôles des agrafes et de la gouttière, la définition réduite de l'habillage
quand le budget manque, la forme du bouton de couleur, la limite de lecture du bruit de page) sont marquées « valeur par
défaut, à confirmer par le développement » au §19d, puis notées « à confirmer » dans `work/CONFIRM.md` (« Round r4 »).

Round r3 : les « à confirmer » du round r2b ont leurs réponses (fin de `work/CONFIRM.md`, §19c) ; les valeurs que le
round r3 laisse au développement (l'unité et l'échelle de la taille, la clé d'une alerte contrôlée, la largeur de la
note, le budget du livre de présentation, les seuils des contrôles du tournage et du pli) sont marquées « valeur par
défaut, à confirmer par le développement » au §19c, puis notées « à confirmer » avec Rémi dans `work/CONFIRM.md`
(« Round r3 »).

Le lot 6 (`.ai-docs/apps-011/QUESTIONS-6.md`) est **tranché** le 2026-12-16 (proposal, décisions 39 à 51) ; le round r1
(`tasks.md` §8) l'applique. Le **lot 7** (`.ai-docs/apps-011/QUESTIONS-7.md`) est **tranché** le 2026-12-16 au soir
(proposal, décisions 56 à 62) ; le round r2b (`tasks.md` §10, design §19b) l'applique. Restent ouverts : les valeurs du
rendu et des agrafes, réglées avec Rémi dans `?book-lab` (G1) ; les choix que le round r2b prend sans question (le nom
« Gardes » pour l'intérieur d'une couverture souple, la bande de colle blanche, la charnière de 6 mm du dos carré
collé, l'alerte sans correction sous 32 pages : `work/CONFIRM.md`).

Le lot 7 demandait (réponses de Rémi entre parenthèses) :

- **La reliure** (§19) : l'intérieur de la couverture souple généré ou en vraies pages (Q7-01 : A, une garde bord à
  bord) ; un gros livre non relié, une alerte ou une troisième reliure « dos carré collé » (Q7-02 : B) ; des agrafes
  dans le livre 3D (Q7-03 : B) ; le multiple de 4, conseillé ou imposé (Q7-04 : A, dans le chemin d'impression
  seulement) ; le bouton de ton aussi dans Propositions (Q7-05 : A).
- **Les confirmations du round r1** (Q7-06 à Q7-15, toutes **A** sauf Q7-07 **B** et Q7-09 **A** + l'outil dans le
  Dessin), chacune avec la valeur que le code a prise : le ton du canevas et
  la barre du livre au thème de Slopesque (R1-03) ; la zone principale au-dessus des calques (R1-05 ; Q7-07 B : en
  dessous, round r2b) ; « Taille » et
  « Interligne » en sous-menus (R1-07) ; ce que couvre une image insérée, la taille d'un sticker ou d'un émoji, l'émoji
  en image (R1-08) ; la correction en un bouton du fond (R1-09) ; le « ⋯ » d'une page au doigt (R1-11) ; ce qui entre
  dans l'historique des sons (R1-12) ; la lumière simplifiée (R1-14) ; la zone morte, le suivi et la prise (R1-15) ; le
  seuil du recentrage et le côté des pages (R1-17).

Avant le round r2, restaient (la question du round r1 « à confirmer » ci-dessous est tranchée par le lot 7) :

- **G1** (tâche 4.12) : les préréglages du rendu (tournage, brillance, lumière) se règlent avec Rémi dans `?book-lab`
  après le round r1, puis `presets/default.json` est figé.
- **À confirmer** (les choix du round r1 que le développement prend, §18) : où le ton de l'éditeur est gardé (R1-03) ; la zone que couvre une image insérée, la taille de
  départ d'un sticker ou d'un émoji, un émoji en image ou en texte (R1-08) ; ce qu'est « la correction en un bouton »
  de l'image de fond (R1-09) ; la place de la zone principale ajoutée dans la pile (R1-05) ; comment « ⋯ » d'une page
  s'atteint au doigt, et si le clic droit et `Maj+F10` l'ouvrent toujours (R1-11) ; quels réglages du menu « ⋯ » du
  Texte riche prennent la forme d'un sous-menu (R1-07) ; les valeurs de la zone morte, du rayon minimum et du lissage
  (R1-15) ; la chaîne de post-process simplifiée (R1-14) ; le seuil du recentrage et le côté des pages (R1-17).
