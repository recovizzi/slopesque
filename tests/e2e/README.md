# Tests de bout en bout et preuves visuelles

Deux joueurs (deux navigateurs avec la vraie extension) contre le vrai serveur (`apps/server/dist`) et les services de
développement (`pnpm services:up`). Tout se lance depuis la racine ou depuis ce dossier ; un chemin donné à
`pnpm --filter @slopesque/e2e …` se lit depuis `tests/e2e/` (un chemin absolu évite le doute).

| Commande | Ce qu'elle fait |
|---|---|
| `pnpm build && pnpm --filter @slopesque/e2e e2e` | les neuf suites (`run.mjs`, `polls.mjs`, `proposals.mjs`, `cards.mjs`, `holdem.mjs`, `coinche.mjs`, `decks.mjs`, `draw.mjs`, `book.mjs`) par `all.mjs` : l'une après l'autre, la suivante lancée même après un échec, puis le bilan (vérifications réussies et en échec de chaque suite, le total) ; le journal de chaque suite dans `.cache/e2e/<suite>.log`, les captures dans `shots/` ; `node all.mjs --suites run,polls` pour quelques-unes, `--set smoke` pour le court passage du livre de la CI (les autres suites entières ; l'ensemble `STEP_SETS` de `suites.mjs`), `--bail` pour s'arrêter au premier échec |
| `pnpm --filter @slopesque/e2e kit` | une capture par section de la page `?kit`, en clair et en sombre : `shots/kit/<section>-<light\|dark>.png` (aucun serveur) |
| `node compare-shots.mjs <avant> <après>` | deux dossiers de captures comparés au pixel ; `--ignore <bruit>` |
| `pnpm --filter @slopesque/e2e visual …` | la preuve visuelle d'un changement (plus bas) |

## Les suites

Chaque suite est un fichier à la racine (`run.mjs`, `polls.mjs`…) qui démarre son propre serveur et son propre salon :
elle ne dépend d'aucune autre (`pnpm e2e` les lance l'une après l'autre). Ses étapes sont dans le dossier du même nom,
un fichier par sujet.

| Suite | Dossier | Ce qu'elle joue |
|---|---|---|
| `run.mjs` | `run/` | deux joueurs et le tour de l'extension : premier lancement, chat (messages, mentions, modification, images, GIF, YouTube), commandes, jeux, pastille et icône, applications (Sondage, Navigateur, Stickers et emoji, Texte riche), son, panneau gardé ouvert, redémarrage du serveur, comptes et salons |
| `polls.mjs` | `polls/` | les sondages du chat, de chaque sorte (choix et images, réponses libres, dégradés 1D et 2D), envoyés par Hugo ou par Léa (l'intention `poll:post` sur une connexion Socket.IO de son compte), à 360 px |
| `proposals.mjs` | `proposals/` | l'application Propositions : écrire et publier, les couronnes (la moyenne cachée jusqu'à son propre avis), « Par couronnes », modifier et supprimer dans les 15 minutes, puis après (`created_at` reculé de 20 minutes dans la base de la suite, `sql.mjs` ; sautée sur la pile de production), le CSV |
| `cards.mjs` | `cards/` | les animations de la table de cartes (robots à 400 ms) : carte envoyée à la pile, pli du Tarot, le Tarot où je prends, une table pleine et l'attente d'une place |
| `holdem.mjs` | `cards/` | le Texas Hold'em (robots à 900 ms) : mes deux cartes, blindes, barre de mise, abattage, fin de partie |
| `coinche.mjs` | `coinche/` | la Coinche (robots à 300 ms) : ma main, les enchères, le capot et la coinche, le décompte |
| `decks.mjs` | `decks/` | l'application Paquets de cartes : jeux d'atouts et dos créés par Léa, choisis par l'hôte à la table, noms de robots, dix créations au plus |
| `draw.mjs` | `draw/` | l'application Dessin : accueil et projets, outils, gomme, couleurs, mixage, composition, calques, frise et animation, évolution, exports (PNG, SVG, GIF, WebP animé, APNG), panneaux étroits et bas, un projet de première version |
| `book.mjs` | `book/` | Ma Petite Histoire : l'accueil (premier livre, recherche et filtres, Paramètres, `.mph` téléchargé puis importé, livres gardés après réouverture du panneau, sauvegarde automatique), l'atelier (pages, menu du titre, éditeur de page, tailles de panneau sans débordement, outils et boîte du texte, sons et bruit de page, reliures — relié, agrafé, dos carré collé —, contrôle d'impression), l'aperçu 3D et l'animation d'accueil, le Lab du moteur (couleurs, main, habillage, rotation, agrafes, tours de page, bandes, gardes, rechargement), les sorties de « Terminer » (EPUB, PDF, HTML unique ouvert hors ligne dans Chromium et Firefox, archive du site), la publication en ligne (Hugo lit le livre), le livre d'accueil et le lecteur 2D de l'hôte des livres, le contraste sur le verre ; écrans en clair et en sombre à 360, 780 et 1280 px et dans un panneau bas |

Les aides communes sont à la racine, pas dans le dossier d'une suite :

| Fichier | Contenu |
|---|---|
| `suites.mjs` | `SUITES` (la liste des suites, dans l'ordre), `STEP_SETS` (des ensembles d'étapes nommés : `smoke`, le court passage du livre de la CI) et `setArgs`, `runSuite`, `tally` : lancer une suite (ses arguments passés par `args`, `--only` compris) et compter ses vérifications (`all.mjs`, `visual record`) |
| `steps.mjs` | le filtre d'étapes de `book.mjs` et `draw.mjs` : `parseOnly`, `runSteps` (plus bas, « Une étape seule ») |
| `lib.mjs` | le seul import des suites : réexporte `wait.mjs`, `server.mjs`, `player.mjs` |
| `wait.mjs` | `check`, `failures`, `until` (le temps réellement couru : un gel de l'hôte n'use pas l'attente) |
| `server.mjs` | `startServer({ robotDelay })`, `stopServer`, `admin` (le serveur construit, ou la pile avec `E2E_STACK=1`) |
| `player.mjs` | `player()` : un navigateur avec l'extension, son profil, les sites de test, `clickIcon` ; `shot` |
| `room.mjs` | `createRoom`, `joinRoom`, `enter`, `openPair` (Hugo et Léa), `openSolo`, `finish` |
| `socket.mjs` | `socketAs`, `connectAs` : une connexion Socket.IO de test (la version du manifeste construit) |
| `apps.mjs` | `launch` (ouvrir une application depuis le lanceur ou le rail), `toRoom` |
| `page.mjs` | la page : image générée, message envoyé, fichier choisi, bulle d'aide, débordement, thème, mention |
| `field.mjs`, `layers.mjs`, `redis.mjs` | le champ du chat (un contenteditable), la mesure des couches de la table, le moniteur Redis (pile seulement) |
| `glass.mjs`, `contrast.mjs` | le ton du verre des éditeurs (sombre ou givré) et sa bascule ; le contraste mesuré (WCAG) de chaque texte et icône sur le verre, pour les étapes `glassContrast` du Dessin et du livre |
| `home-book.mjs` | le livre d'accueil de l'hôte des livres refait par l'application depuis `home-book-source/` (`pnpm --filter @slopesque/e2e home-book`, après `pnpm build` ; écrit dans `apps/server/home-book/`, à versionner) |

`bench/` mesure la lecture d'une animation du Dessin, hors des suites : `pnpm --filter @slopesque/e2e bench` (sur la
construction du kit ; ses options en tête de `bench/motion.mjs`). Le budget du cache des compositions
(`COMP_BUDGET`, `apps/web/src/features/draw/editor/fabric/comps.ts`) se règle avec lui.

Aucune donne n'est forcée : une table neuve (un autre jeu choisi entre deux annule la manche) me place à la première
place, qui parle et entame la première ; les tables se suivent jusqu'à l'état voulu (une Garde que les robots ne
dépassent pas, un Roi dans ma main, une enchère adverse à coincher). Les panneaux de plus de 620 px de haut ne reçoivent
pas la souris dans la fenêtre sans tête : 620 au plus.

Les résultats des quatre jeux et les plis revus sont vérifiés au premier plan par `onTop(frame, sélecteur)`
(`layers.mjs` : en une grille de points sur tout l'élément — près de ses coins, sur ses bords, en son centre —,
`document.elementFromPoint` ne trouve aucune pièce de la table par-dessus, chaque pièce rendue touchable pour la mesure,
cartes et jetons en vol compris, les annonces mises à part) ; pour les résultats, `{ watch, wait }` mesure à chaque
image dès leur apparition, lancé avant la fin de la donne : la dernière carte qui arrive encore sur la pile passe
dessous.

Variables d'environnement des suites : `E2E_PORT` (un autre port pour le serveur construit, pour lancer deux suites à
la fois depuis deux worktrees), `E2E_DOM=<dossier>` (chaque capture garde aussi le DOM du panneau, sa taille et son
thème : `<écran>.json`), `E2E_STACK=1` (contre la pile de production locale, `infra/.env` tel quel, clés GIF comprises ; seul `ROBOT_DELAY_MS` change, par `stack.override.yml`, le serveur recréé quand la valeur change), `E2E_REDIS_URL` (le Redis des suites,
`redis://localhost:23379` par défaut) et `E2E_REDIS_DB` (sa base, une par port par défaut : deux suites à la fois ne se
bloquent pas), `ROBOT_DELAY_MS` (60 ms par défaut ; 400 pour `cards.mjs`, 900 pour `holdem.mjs`, 300 pour
`coinche.mjs`, par `startServer({ robotDelay })` ; la variable, si elle est donnée, l'emporte).

`run.mjs` vide `shots/` en commençant (captures du kit comprises) ; les autres suites y ajoutent les leurs, `draw.mjs` comprise. `visual record` le vide lui-même. Lancer `kit` après les suites, pas pendant.

## Une étape seule (`--only`)

`book.mjs` et `draw.mjs` sont des tables d'étapes : `node book.mjs --only <étape>[,<étape>]` (de même `draw.mjs`, ou
`--only=<étape>`) ne lance que ces étapes, dans l'ordre de la suite, chacune après **la mise en place qu'elle déclare**
et rien d'autre ; sans l'option, toute la suite, comme avant (les mêmes étapes, le même ordre, les mêmes vérifications).
Une étape inconnue est refusée aussitôt (code 2), la liste des étapes valides affichée. Toujours après `pnpm build`.
Chaque étape affiche sa durée (`(step <nom>: <s> s)`, ligne en retrait : pas une
vérification).

Le nom d'une étape est **le nom de sa fonction** (`book/sizes.mjs` exporte `kept` et `sizes` : deux étapes) ; une
fonction lancée plusieurs fois prend un suffixe (`offline` sur les trois livres témoins : `offlineFixture`,
`offlineSoft`, `offlinePerfect`). Chaque étape déclare ce qu'il lui faut (`needs`) ; une mise en place se construit une
fois, au premier besoin. Quand une étape a besoin du produit d'une étape précédente (les trois livres de l'accueil, le
fichier HTML téléchargé…), l'étape qui le fabrique le déclare (`makes`) : dans la suite entière c'est elle qui le
fabrique, comme toujours ; lancée sans elle, une **graine** (une petite aide rangée à côté de l'étape) le fabrique, sans
vérification.

### `book.mjs`

| Mise en place | Ce qu'elle construit |
|---|---|
| `server`, `room` | le serveur construit ; le salon « Ma Petite Histoire (e2e) » |
| `lea` | Léa (navigateur avec la permission `downloads`) entrée dans le salon, son premier panneau `l` gardé |
| `hugo` | Hugo, un autre compte, entré après Léa (elle reste l'hôte) |
| `bookHome` | Ma Petite Histoire ouverte sur son accueil dans `l` (fabriqué par `firstBooks`) |
| `books` | les trois livres de l'accueil (`BOOKS` : Carré, Paysage, Portrait) dans `l` (`firstBooks` ; graine `threeBooks`) |
| `soundBook` | « Pipo en forêt », l'exemple avec une ambiance et son propre bruit de page (`outputs` ; graine `soundBookSeed`) |
| `single` | son HTML en un seul fichier, téléchargé (`outputs` ; graine `singleFile`) |
| `stapled`, `thick` | « Le petit journal », non relié de 14 pages (`binding` ; graine `stapledBook`) ; « Le grand recueil », dos carré collé de 80 pages (`perfect` ; graine `thickBook`) |
| `labPage` | le Lab du moteur 3D (`?book-lab&test=1`, le kit construit une fois) dans son propre navigateur, sans serveur ; fermé à la fin, aucune erreur dans la page |

| Étape | Il lui faut |
|---|---|
| `manifest`, `offlineFixture`, `offlineSoft`, `offlinePerfect` | rien (ni serveur ni joueur) |
| `labColours`, `labHand`, `labDressing`, `labRotation`, `labStaples`, `labTurns`, `labBands`, `labEndpapers`, `labReload` | `labPage` (chacune sur les trois reliures) |
| `firstBooks` | `lea` (un accueil vide) ; fabrique `bookHome`, `books` |
| `settings` | `lea`, `bookHome` |
| `mphRoundTrip`, `kept`, `studio`, `noShift`, `titleMenu`, `edges`, `sizes`, `autoBackup` | `lea`, `books` |
| `welcome`, `preview`, `sounds`, `pageTurnSound`, `recette`, `textTools`, `textBox`, `textColours`, `pageEditor`, `printTab`, `glassContrast` | `lea` (le livre d'exemple ou leur livre fait par l'étape elle-même) |
| `outputs` | `lea` ; fabrique `soundBook`, `single` |
| `offline`, `offlineTurn` | `single` |
| `outputScreens` | `lea`, `soundBook` |
| `binding` | `lea` ; fabrique `stapled` |
| `perfect` | `lea`, `stapled` ; fabrique `thick` |
| `bottomClicks` | `lea`, `stapled`, `thick` |
| `publish` | `lea`, `hugo`, `soundBook` |
| `homeBook`, `flatReader` | `server` |

### `draw.mjs`

| Mise en place | Ce qu'elle construit |
|---|---|
| `room` | le serveur construit et le salon « Dessin (e2e) » |
| `lea` | Léa entrée dans le salon, son premier panneau `l` gardé ; Hugo entré avant elle (l'hôte) seulement si une étape lancée a besoin de lui |
| `hugo` | Hugo et son panneau `h`, qui lit le chat |
| `m` | le panneau large de Léa (1000 × 620), Dessin ouvert |
| `project` | un projet sur l'accueil de Dessin dans `l` : un rectangle, enregistré, fermé (`firstProject` ; graine `aProject`) |
| `dessin` | un panneau de Léa, Dessin ouvert (`reopen`) |
| `sentDrawing` | un dessin de Léa envoyé dans le chat, lu par Hugo (`outputs` ; graine `sentDrawing`) |
| `gifProject` | le GIF de 14 images de 100 ms ouvert dans `m` (`gifRange` ; graine `gifProject`) |

| Étape | Il lui faut |
|---|---|
| `firstProject` | `lea` (un accueil vide) ; fabrique `project` |
| `reopen` | `lea`, `project` ; fabrique `dessin` |
| `narrowPanel` | `lea`, `dessin` |
| `keptUndo`, `textBoxShots`, `small`, `bannerPanels` | `lea` (leurs propres panneaux) |
| `insert`, `playAndMenus`, `exportScroll`, `layersFold`, `v1Project` | `m`, `lea` (le panneau large et d'autres panneaux) |
| `outputs` | `m`, `hugo` ; fabrique `sentDrawing` |
| `pencil` | `m`, `hugo`, `sentDrawing` |
| `gifRange` | `m` ; fabrique `gifProject` |
| `animatedOutputs` | `m`, `hugo`, `gifProject` |
| toutes les autres (`saving`, `frost`, `glassContrast`, `none`, `ink`, `points`, `text`, `textBox`, `eraser`, `mix`, `compose`, `colours`, `chatFocus`, `richtextReplace`, `svg`, `bigSvg`, `fromScratch`, `evolution`, `evolveEach`, `evolveGroup`, `evolutionGesture`, `evolutionDebut`, `evolutionMenu`, `evolutionEase`, `evolutionMix`, `evolutionMore`, `spanHandle`, `nested`, `scopeAndKeys`, `copyPaste`, `chain`, `escapeMenu`, `scopeChoice`, `layerSections`, `grabChosen`, `lengthUnits`, `evolveVisible`, `manyCells`, `bannerRow`) | `m` (chacune part de l'accueil et y revient) |

Plusieurs étapes à la fois suivent l'ordre de la suite ; une étape ajoutée prend sa ligne dans la table de sa suite,
avec ce qu'il lui faut, et sa graine si elle reprend le produit d'une autre. `pnpm --filter @slopesque/e2e test`
vérifie la lecture de l'option et l'ordre des mises en place (`suites.test.mjs`).

## Captures du kit

`kit.mjs` construit l'application web dans son mode kit (`vite build --mode kit`, dans `.cache/kit/`), la sert à un
navigateur sans tête et prend chaque `[data-kit]` de `?kit=light` et `?kit=dark`. `--no-build` reprend la dernière
construction ; `--width <px>` change la largeur (820 par défaut). Pour comparer avant / après un composant : copier
`shots/kit/` de côté, refaire les captures, puis `node compare-shots.mjs <copie> shots/kit`. Le kit n'a ni clé de
salon ni donne au hasard : deux passes du même code donnent les mêmes pixels, sans masque de bruit.

## Preuve visuelle d'un changement (`visual/`)

Deux passes du même code ne donnent pas les mêmes captures : clé de salon tirée au hasard, robots, donnes, heure,
animations prises à un instant différent. Comparer les captures brutes ne prouve donc pas qu'un changement n'a bougé
aucun pixel. Ce qui le prouve : rendre **les mêmes DOM enregistrés** avec l'ancienne et la nouvelle CSS (le même
balisage, scripts retirés, animations figées, rien de chargé) et comparer les deux images ; et, quand le balisage
change aussi, comparer la nouvelle passe à la référence **hors du bruit** mesuré entre deux passes de référence.

`node visual/visual.mjs <commande>` (ou `pnpm --filter @slopesque/e2e visual <commande>`) :

| Commande | Rôle |
|---|---|
| `record <passe> [--suites run,polls,…]` | lance toutes les suites (par défaut, `SUITES`), vide `shots/` d'abord (après `pnpm build`), avec `E2E_DOM` et range la passe : `<passe>/shots/*.png`, `<passe>/dom/*.json`, `<passe>/style.css` (la CSS de l'extension construite), `<passe>/ref.txt` (le commit, les fichiers modifiés), `<passe>/log.txt` |
| `css <avant> <après> --dom <dossier>` | rend chaque DOM du dossier (ou d'une passe) avec les deux CSS et compare ; `<avant>` / `<après>` : une réf git (construite une fois dans un worktree temporaire, CSS gardée dans `.cache/visual/css/`) ou un dossier construit (`apps/web/dist`, `apps/extension/dist/extension/app`, une passe) |
| `runs <référence> [<référence>…] --new <passe>` | compare la nouvelle passe à la première référence : ses captures, puis ses propres DOM rendus avec sa propre CSS contre ceux de la référence rendus avec la leur ; le bruit est l'union des écarts entre la première référence et les autres (`--grow <px>` autour de chaque pixel bruité, 12 par défaut) |

Options : `--out <dossier>` (par défaut `.cache/visual/<commande>/`, non versionné). Sortie : la liste des écrans qui
diffèrent avec leur nombre de pixels, et une image de chaque différence (les pixels changés en rouge sur l'écran
estompé) dans `<out>/diff/` (`css`) ou `<out>/shots/diff/` et `<out>/dom/diff/` (`runs`). Code de sortie 1 si un écran
diffère.
Sous `<out>`, chaque passe de `runs` a son dossier (`render/<passe>`, `noise-<passe>`) nommé par sa place sur la ligne de
commande, son nom et une empreinte de son chemin (`1-final-3fa2c1`) : deux passes du même nom ne s'écrasent plus
(`visual/names.mjs`, testé par `pnpm --filter @slopesque/e2e test`).

### La procédure d'une tâche (vagues 1 à 3)

1. **La référence, une fois avant la vague**, depuis un worktree de `main` construit (`pnpm build`), trois passes ou
   plus (deux passes partagent souvent une partie de leur hasard : un caractère de la clé, une carte ; chaque passe de
   plus élargit le masque) :

   ```sh
   cd tests/e2e
   E2E_PORT=<port> node visual/visual.mjs record .baseline/main-1
   E2E_PORT=<port> node visual/visual.mjs record .baseline/main-2
   E2E_PORT=<port> node visual/visual.mjs record .baseline/main-3
   ```

   `.baseline/` n'est pas versionné ; les agents de la vague lisent ces passes par leur chemin absolu. Une suite qui
   échoue (`log.txt`) se relance avant de s'en servir.

2. **Sur la branche de la tâche**, après `pnpm build` : `E2E_PORT=<port> node visual/visual.mjs record .cache/visual/ma-tache`.

3. **Si seule la CSS a changé** (aucun composant n'a changé de balisage), la preuve est exacte, sans bruit :

   ```sh
   node visual/visual.mjs css main HEAD --dom <worktree de main>/tests/e2e/.baseline/main-1
   ```

   Le résultat attendu est « N identical, 0 different ». Une tâche qui ne commite pas encore se compare à sa
   construction : `css main ../../apps/web/dist --dom …` (après `pnpm build`).

4. **Si le balisage a changé** (un composant migré) :

   ```sh
   node visual/visual.mjs runs <…>/.baseline/main-1 <…>/.baseline/main-2 <…>/.baseline/main-3 --new .cache/visual/ma-tache
   ```

   puis, pour la part de CSS du changement, la preuve exacte sur les DOM de la nouvelle passe :
   `css main HEAD --dom .cache/visual/ma-tache`.

   Les écrans listés diffèrent hors du bruit : ouvrir leur image de différence (`<out>/dom/diff/<écran>.png` est la plus
   lisible, sans animation) et les deux captures. Un écart voulu (deux éléments alignés, une valeur arrondie au jeton
   voisin) est signalé avec ses captures avant / après ; tout autre écart est un défaut. Un écart qui tombe dans le
   bruit (le texte de la clé du salon, un compte à rebours) n'est pas vu : le dire si la tâche touche ces endroits.
   Les tables de cartes (donnes, robots et jetons au hasard) dépassent presque toujours le bruit : leurs écrans
   (13, 14 à 14c, 20 à 27, 30 à 35, 39 à 43 de la Coinche) se regardent à l'œil, côte à côte, et la part de CSS se
   prouve par `css`.

5. **Le kit** : `pnpm --filter @slopesque/e2e kit` sur `main` puis sur la branche, `compare-shots.mjs` entre les
   deux dossiers `shots/kit/` ; une nouvelle section apparaît comme « only in ».

### Exemple

```text
$ node visual/visual.mjs css main feat/ui-kit --dom …/wave0/t91-dom
building the web app at 0f696bb22b (a temporary worktree)…
building the web app at ffe4700d0c (a temporary worktree)…
before: main (0f696bb22b)
after : feat/ui-kit (ffe4700d0c)
51 screens rendered with the CSS before
51 screens rendered with the CSS after

51 identical, 0 different

✓ identical
```

La même commande avec une CSS qui décale de 7 px l'intérieur des places d'une table de cartes :

```text
✗ 13-cards.png: 1421 pixel(s) differ (0.294 %)
✗ 33-holdem-pot.png: 3435 pixel(s) differ (0.710 %)
1 identical, 2 different (differences: …/out/diff)
```

`runs` : deux passes de la vague 0 (9.1, 9.2) en référence, contre une passe de cette branche (le code de
l'application identique) — avec deux références seulement, le hasard dépasse le masque :

```text
$ node visual/visual.mjs runs …/t91 …/t92 --new …/branch-1
== shots: t91 → branch-1
…
✗ 01-welcome.png: 47 pixel(s) differ (0.005 %), and 1763 in the noise
✗ 31-holdem-my-turn.png: 79307 pixel(s) differ (8.152 %), and 30929 in the noise
19 identical (outside the noise), 32 different (differences: …/shots/diff)
== dom: t91 → branch-1
…
26 identical (outside the noise), 25 different (differences: …/dom/diff)
```

Les petits écarts hors des tables (47 pixels sur l'accueil : un texte tiré au hasard) disparaissent avec plus de passes de
référence ; ceux des tables de cartes restent (donnes différentes) : c'est la limite de `runs`, d'où l'étape 3.
