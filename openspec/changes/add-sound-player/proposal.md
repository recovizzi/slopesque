## Why

Le Navigateur (APPS-002) affiche des sites dans le panneau ; une vidéo qui y joue n'a aujourd'hui aucun réglage à
l'extension : pas de pause depuis le panneau, pas de volume à elle (couper l'onglet couperait aussi la page visitée).
L'utilisateur veut (tâche SON-001) que **le son de l'extension se règle depuis son en-tête** : « à la place du titre de
l'extension […] en sorte des boutons de player de son avec play/pause qui s'alterne, le volume master du son pour
l'extension afin soit de cliquer dessus pour mute l'extension soit de baisser son volume », d'abord pour le
Navigateur, puis pour d'autres applications et activités. La recherche technique et la maquette
(`sound-mockup/`, `sound-spike/`) sont validées avec ses retours.

## Décisions de l'utilisateur (2026-12-03)

- **En-tête** : tant que du son joue, le titre « Slopesque » / « Slopesque (dev) » sort par la gauche, **puis** le
  lecteur entre à sa place (transition **séquentielle**, les animations de la maquette ; l'inverse au départ).
- **Apparition** : seulement après **plus de 3 s de son continu** d'une source (un bruitage ne montre jamais le
  lecteur). **Départ** : **20 s** après qu'aucune source ne joue (en pause ou finie : ne joue pas ; coupée mais en
  lecture : joue). Fermer l'unique source garde les 20 s (pas de saut d'interface si une source revient). Pendant ces
  20 s, un **trait fin** sous le lecteur représente le délai.
- **Le lecteur** : la pastille de la maquette, les barres du son animées, Lecture/Pause qui alternent, le haut-parleur
  (≈ 95 px). Tout en pause, Lecture relance **seulement la source démarrée le plus récemment** ; le menu permet d'en
  choisir une autre.
- **« Ce qui joue »**, dès cette version, même avec une seule source : au survol de Lecture/Pause, chaque source avec
  l'icône de son application, son titre (celui de la page, ou le site) et son détail, sa lecture/pause, ses barres ;
  « Tout mettre en pause ». Une source en pause reste listée tant que sa page ou son application est ouverte.
- **Volume général**, un seul pour toute l'extension (couper coupe aussi les activités), gardé **sur l'appareil**. Le
  clic sur le haut-parleur coupe le son et **garde le volume d'avant** pour le rétablir. Au survol du haut-parleur, une
  **jauge verticale** se déroule : une seule ligne, le niveau depuis le bas (`--text` : blanc en sombre, encre en
  clair), le reste gris, **sans poignée** ; elle **grossit à l'approche du pointeur** comme notre barre de défilement.
  La valeur au-dessus ; son coupé : **la valeur en rouge**, jamais le mot « coupé ». **Changer le volume rétablit le
  son** avec la nouvelle valeur. Clic, glissé **et molette**.
- **La bulle** d'une application qui joue porte un petit haut-parleur.
- **Clavier** : Espace/Entrée sur les boutons, ↑/↓ sur la jauge, M (le focus dans le lecteur) coupe ; une commande
  du navigateur « Couper le son de Slopesque » sans touche par défaut.
- **Paramètres → Extension → « Son de Slopesque »**, toujours là : la jauge couchée avec la coupure et sa valeur (même
  règle du rouge) ; « Afficher le lecteur dans l'en-tête » (coché par défaut) ; l'état de l'accès aux sites ;
  « Effets sonores des jeux (bientôt) » grisé (SON-002, plus tard).
- **Passer au Salon** ne met pas en pause ; **fermer le Navigateur** arrête son contenu.
- **Sans l'accès facultatif aux sites**, rien ne démarre pour le Navigateur (aucun script, aucune proposition depuis
  le lecteur) ; la ligne des paramètres dit l'état.
- Le lecteur YouTube du chat n'est pas encore une source (son « Erreur 153 » : CHAT-005) ; le contrat le rend trivial
  à ajouter.
- **Firefox** : minimum **148** (`location.ancestorOrigins`) ; **`autoplay`** délégué par le cadre du panneau.

## What Changes

- **Extension** : deux scripts enregistrés à l'exécution (`chrome.scripting.registerContentScripts`, toutes les
  frames, `document_start`, `matchOriginAsFallback`) quand l'accès à tous les sites est donné, retirés quand il est
  repris : `media-hook.js` (monde de la page : `play()`, médias hors page et en shadow DOM fermé, Web Audio par un gain
  et un analyseur, volume virtuel) et `media-bridge.js` (monde isolé : un port `runtime.connect` vers le panneau de
  l'onglet). Actifs seulement sous une page de l'extension (`location.ancestorOrigins`). `autoplay` sur le cadre du
  panneau ; la commande `mute-sound` ; Firefox 148 au minimum. **Aucune permission ajoutée**, aucun `content_scripts`
  statique.
- **Protocole partagé** (`packages/shared`) : le schéma zod des messages du pont (`media.ts`) et ses constantes sans
  zod (`media-wire.ts`, lues par l'extension).
- **Interface** : `features/sound/` (la mémoire des sources et ses minuteurs, le pont, le lecteur dans l'en-tête, « Ce
  qui joue », la section des paramètres) ; `lib/sound-output.ts` (un `AudioContext` partagé et le gain général) ; le
  haut-parleur sur la bulle (`features/apps/Rail.tsx`) ; le cadre du Navigateur nommé `slp:web`.
- **Bibliothèque** : `VolumeGauge` (jauge sans poignée, verticale ou couchée, molette, épaississement, valeur rouge
  coupée) et `Equalizer` (les barres) ; icônes `pause`, `playSm`, `volume`, `volumeLow`, `volumeOff`.

## Impact

- Specs : `sound` (nouvelle) ; `browser-app` (le son des sites, le nom du cadre) ; `personal-apps` (le haut-parleur de
  la bulle) ; `extension-shell` (scripts du son, permissions, commande, Firefox 148, `autoplay`) ; `ui-library`
  (`VolumeGauge`, `Equalizer`).
- Code : `apps/extension/src/` (`background.js`, `media-scripts.js`, `media-hook.js`, `media-bridge.js`,
  `panel-core.js`), `apps/extension/tools/build.mjs` ; `packages/shared/src/media*.ts` ;
  `apps/web/src/features/sound/`, `lib/sound-output.ts`, `design/primitives/` ; e2e : une étape de la suite `run`.
- Permissions et avertissements des boutiques : **inchangés** (voir `design.md`, décision 9).

## Choix par défaut (à confirmer)

- **Volume au premier lancement : 100 %** (rien ne baisse tant qu'on ne touche à rien) ; la courbe : gain = (v/100)²
  (50 % sonne à peu près moitié moins fort).
- Pas de la jauge : **5** par flèche, par cran de molette (un geste fin du pavé tactile s'accumule jusqu'à un cran) ;
  Début/Fin : 0/100 ; Page ↑/↓ : 10.
- Le haut-parleur à **0 %** (son non coupé) : le clic rétablit **50 %**.
- La commande du navigateur **alterne** (coupe, puis rétablit).
- Une source = **un cadre** qui a joué (le site du Navigateur, ou un cadre qu'il contient) : titre = titre de la Media
  Session, sinon celui de la page, sinon le site ; détail = « Navigateur · site ».
- Dans un cadre, Lecture relance ce que la pause du lecteur a arrêté, sinon le dernier média joué.
- Le menu « Ce qui joue » s'ouvre après **250 ms** de survol (et par ↓ sur Lecture/Pause au clavier), se ferme
  250 ms après que le pointeur l'a quitté, ou par Échap ; la jauge s'ouvre au survol du haut-parleur et à son focus au
  clavier.
- Le haut-parleur de la bulle : tant qu'une source de l'application **est en lecture** (même coupée).
- Les deux temps de la transition : **180 ms** chacun (`prefers-reduced-motion` : un fondu, sans glissement ; les
  barres immobiles).
- Un panneau étroit (≤ 560 px) : la pastille sans ses barres (≈ 62 px), pour laisser leur place aux bulles des
  applications ouvertes (le haut-parleur de la bulle dit laquelle joue) ; pas d'infobulle sur Lecture/Pause (« Ce qui
  joue » s'ouvre au survol et la couvrirait).
- Les paramètres, sans l'accès aux sites, montrent « Autoriser l'accès aux sites » (la même demande que le
  Navigateur), jamais le lecteur.
- Un cadre déjà ouvert quand l'accès est donné n'a le son réglé qu'à sa prochaine page (les scripts entrent au
  chargement).
