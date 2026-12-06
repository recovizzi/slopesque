# Tests de bout en bout et preuves visuelles

Deux joueurs (deux navigateurs avec la vraie extension) contre le vrai serveur (`apps/server/dist`) et les services de
développement (`pnpm services:up`). Tout se lance depuis la racine ou depuis ce dossier ; un chemin donné à
`pnpm --filter @slopesque/e2e …` se lit depuis `tests/e2e/` (un chemin absolu évite le doute).

| Commande | Ce qu'elle fait |
|---|---|
| `pnpm build && pnpm --filter @slopesque/e2e e2e` | les huit suites (`run.mjs`, `polls.mjs`, `proposals.mjs`, `cards.mjs`, `holdem.mjs`, `coinche.mjs`, `decks.mjs`, `draw.mjs`) ; captures dans `shots/` |
| `pnpm --filter @slopesque/e2e kit` | une capture par section de la page `?kit`, en clair et en sombre : `shots/kit/<section>-<light\|dark>.png` (aucun serveur) |
| `node compare-shots.mjs <avant> <après>` | deux dossiers de captures comparés au pixel ; `--ignore <bruit>` |
| `pnpm --filter @slopesque/e2e visual …` | la preuve visuelle d'un changement (plus bas) |

Chaque suite range ses étapes dans le dossier de son nom : `run/` (celles de `run.mjs`, une par jalon, et
`helpers.mjs`), `polls/` (celles de `polls.mjs`), `proposals/` (celles de `proposals.mjs` — add-proposals-app : Léa écrit et publie une proposition qui cite Hugo, la carte en direct, le point rouge, la ligne du chat et sa mention, le lecteur ouvert par la ligne ; les couronnes — la moyenne cachée jusqu'à son propre avis, vérifiée aussi sur `proposal:list` et `proposal:get` —, « Par couronnes », modifier et supprimer dans les 15 minutes ; puis les 15 minutes passées sans attendre : `created_at` reculé de 20 minutes dans la base de la suite (`proposals/sql.mjs`, par le conteneur Postgres de développement ; sautée sur la pile de production), ni « Modifier » ni « Supprimer », le serveur refuse l'intention forcée ; le CSV analysé, la moyenne et le nombre d'avis de chaque ligne), `run/away.mjs` (l'icône d'absence : durée arrondie dans l'infobulle de la bibliothèque, pseudo de 20 lettres à 360 px), `run/chat-times.mjs` (l'heure des messages, sa date complète dans l'infobulle), `run/chat-bottom.mjs` (le chat reste en bas quand une réaction s'ajoute au dernier message), `run/icon-badge.mjs` (la bulle de l'icône de l'extension : panneau fermé, deux messages de B, l'alarme du service worker déclenchée tout de suite — une extension non empaquetée n'a pas le plancher de 30 s — et `chrome.action.getBadgeText` lit « 2 », rouge ; rouvrir le panneau la vide ; « Désactivées » la cache ; une mention : « 1 » rouge puis « 2 » bleu, lu par `getBadgeBackgroundColor` ; « Uniquement les mentions » : « 1 » bleu ; « Hors jeux » : tout pendant le Chat, la mention seule pendant la Roulette), `run/unread.mjs` (la pastille du tiroir : son bouton, puis son onglet Chat ; une mention de A la passe du rouge « 1 » au bleu « 2 », à la largeur habituelle et à 360 px, clair et sombre ; « Uniquement les mentions » et « Hors jeux » en jeu ne comptent que les mentions ; `run/unread-reply.mjs` : une réponse de B au message de A, tiroir fermé, passe la pastille au bleu « 2 », la réponse marquée chez A), `run/mentions.mjs` (« @ » propose les joueurs, Tab ou Entrée en prend un ; la mention marquée chez le joueur mentionné, son nouveau pseudo après un renommage, aussi dans la citation d'une réponse — sans couleur, comme dans la barre de la réponse et la bulle de la citation —, aucun identifiant dans le texte ; 360 px, clair et sombre), `run/special-mentions.mjs` (à sa suite : « @ » propose d'abord « @everyone » — « tout le salon » — puis « @activity » — « les membres présents » ; « @everyone » de A marqué chez B, dans l'accent ; pendant un Trou du cul où B est assis et A regarde, « @activity » n'est pas proposé à B, seul assis, et son « @activity » tapé ne vise personne ; celui de A — « les joueurs à la table » — marque B ; 360 px, clair et sombre), `run/message-edit.mjs` (modifier son message : le crayon « Modifier » à droite de « Répondre », seulement sur les miens, la barre de modification et le champ prérempli, le brouillon rendu ; chez l'autre le nouveau texte et « (modifié à …) », la date dans l'infobulle ; la citation d'une réponse et une mention ajoutée qui suivent ; Maj+Tab atteint le crayon ; l'horloge avancée de 5 minutes, le crayon disparaît ; 360 px, clair et sombre ; `run/message-edit-picture.mjs` : une image envoyée seule, retirée dans les 5 minutes — sa vignette dans la barre, « Retirer l'image », puis l'image vide et la flèche « Remettre l'image » au même coin, le ✕ de la barre toujours visible à 360 px —, le « + » où seul « Emoji » reste actif, la raison des autres dans l'infobulle ; chez l'autre « Image retirée (modifié à …) » et la citation qui suit), `run/narrow.mjs` (un panneau ouvert à 360 px hors ligne : rien de plus large que lui, l'en-tête et les réglages compris), `run/gifs.mjs` (la fenêtre GIF selon `services.gifs` de `/api/health` : sans clé, le message « aucune clé » et le chat qui continue ; avec les clés de la pile, n'importe quels résultats du fournisseur — les tendances qui se chargent, « chat » trouvé, une recherche absurde, un GIF envoyé vu par l'autre — et la même recherche refaite servie par le cache, vue dans Redis par `redis.mjs`), `polls/narrow.mjs` (la réponse au Sondage à 360 px : les boutons passent à la ligne, rien de plus large que la scène), `run/apps-poll.mjs` (add-poll-app : un sondage écrit dans l'application Sondage et envoyé dans le chat, le formulaire remis à zéro, durée et secret gardés), `polls/app.mjs` (add-poll-app : Léa, qui n'est pas l'hôte, envoie ses sondages par l'intention `poll:post` sur une connexion Socket.IO de son propre compte — son code lu dans le stockage de son appareil —, pour un auteur qui n'est pas l'hôte sans repasser par le formulaire ; puis tout dans les panneaux : pastilles, auteur, minimum, ma réponse gardée, qui a répondu, « Terminer » pour l'auteur seul, clavier, non validé / validé, 8 longues propositions à 360 px), `cards/` (`hand.mjs` : la carte de ma main à cliquer ;
`toast.mjs` : le coup refusé du Hold'em et de la Coinche — « Ce n'est pas ton tour. » dans un `Toast` en verre sombre qui ne
croise ni mon côté de la table ni sa ligne du bas, parti en 3 s ; `tarot-take.mjs` : le Tarot où je prends — sceau DEAL, chien, pile de l'écart, chelem confirmé, Roi appelé à 5 et
« seul », poignée quand une main en a une), `coinche/` (`bids.mjs` : le capot et la coinche), `draw/` (`draw.mjs`, l'application Dessin — add-draw-app : `setup.mjs` ouvre Léa seule dans un salon, `project.mjs` l'accueil, la fenêtre de création — Carré, « Animation », fond —, un rectangle tiré avec Formes, annuler / rétablir, « Enregistrer », fermer : la carte du projet ; `reopen.mjs` le panneau rouvert, le projet retrouvé dans IndexedDB et rouvert avec son calque, le PNG puis le WebP téléchargés par la ronde d'export ; `narrow.mjs` le chat replié quand Dessin s'ouvre dans un panneau de moins de 900 px ; `tools.mjs` l'encre (Encre 1, Maj : Encre 2), Points puis Ctrl+Z, un texte écrit en Pacifico ; `erase.mjs` une image prise depuis l'accueil, la gomme puis « Restaurer » (le rendu exact : moins de 10 px d'écart) ; `round2.mjs` (les retours du 2026-12-05) l'état d'enregistrement sous le nom (« Enregistrement… » puis « Enregistré », Ctrl+S juste après un trait : le Toast, aucun bouton « Enregistrer »), « Aucune » (sa pastille à gauche de la pipette, une ellipse sans remplissage au contour rouge, le SVG en `fill="none"`), Triangle / Cœur / Bulle, Maj + clic sur une ligne de calque (il en ajoute : pas une plage) et « Mixer », puis douze traits, la page du panneau rechargée, le projet rouvert : dix annulations, la onzième est sans effet, les deux premiers traits restent ; `mix.mjs` « Mixer en une image » et « Pixelliser » sans saut (les pixels du tableau comparés avant / après) ; `colours.mjs` D, X, le rond d'accent de l'outil (qui saute en mouvement réduit) et les touches du champ du chat ; `small.mjs` 360 px et 420 px de haut (et, à 360 px, un échec d'enregistrement — IndexedDB qui refuse l'écriture — dit par une pastille de verre avec « Réessayer », le nom caché, qui part quand l'essai réussit) ; `outputs.mjs` la fenêtre d'export : envoi au chat lu par Hugo, sticker, emoji ; `integrations.mjs` le crayon de la visionneuse (« Répondre à Léa avec ce dessin » en premier, la réponse chez Léa), Texte riche « Remplacer l'image du document », un SVG de l'accueil ; `animation.mjs` (+ `files.mjs`, un GIF fait ici avec gifenc et les images comptées dans les fichiers produits) l'animation : depuis zéro (l'interrupteur « Animation », « Dupliquer », la pelure, Entrée, « , » et « . »), un GIF de 14 images pris sur l'accueil, une plage à la Maj, un texte « Visible sur la sélection » et sa barre, « Mixer dans l'animation », l'envoi au chat lu animé par Hugo, les téléchargements GIF (tramé par défaut), WebP animé et APNG — leurs octets lus (14 images de 100 ms, en boucle ; numéros et CRC de l'APNG) et chacun décodé image par image par le navigateur (`decodeFrames`, `ImageDecoder`) —, et l'image courante en WebP et en PNG fixes ; la règle des 30 jours n'est pas jouée ici : ses tests unitaires la couvrent). Les panneaux de plus de 620 px de haut ne reçoivent plus la souris dans la fenêtre sans tête : 620 au plus. Aucune donne n'est
forcée : une table neuve (un autre jeu choisi entre deux annule la manche) me place à la première place, qui parle et
entame la première ; les tables se suivent jusqu'à l'état voulu (une Garde que les robots ne dépassent pas, un Roi
dans ma main, une enchère adverse à coincher).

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
`coinche.mjs`).

`run.mjs` vide `shots/` en commençant, captures du kit comprises : lancer `kit` après les suites, pas pendant.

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
| `record <passe> [--suites run,polls,cards,holdem,coinche]` | lance les suites (après `pnpm build`) avec `E2E_DOM` et range la passe : `<passe>/shots/*.png`, `<passe>/dom/*.json`, `<passe>/style.css` (la CSS de l'extension construite), `<passe>/ref.txt` (le commit, les fichiers modifiés), `<passe>/log.txt` |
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
