## Context

Le panneau est une page de l'extension (`chrome-extension://…/app/index.html`) posée dans un cadre de la page visitée
(`panel-core.js`) ; le Navigateur y pose le site dans un cadre restreint (`sandbox`, `referrerpolicy="no-referrer"`,
`allow="fullscreen; autoplay; clipboard-write; encrypted-media"`). Le panneau ne peut ni lire ni commander ce cadre
d'une autre origine. `chrome.tabs.update({ muted })` coupe tout l'onglet, page visitée comprise. L'accès à tous les
sites (`optional_host_permissions`) est déjà demandé par le Navigateur (son affichage forcé) et par « Rester ouvert sur
toutes les pages ». Recherche et essai : `sound-mockup/NOTES.md` (du 2026-12-03), essai sur une vraie extension MV3 sous
Chromium (`sound-spike/`).

## Goals / Non-Goals

- Buts : voir, mettre en pause, reprendre et régler le volume du son des sites du Navigateur sans toucher à la page
  visitée ; un lecteur dans l'en-tête et ses réglages ; un contrat de source réutilisable par les applications et les
  activités ; aucun nouvel avertissement des boutiques.
- Hors buts : le lecteur YouTube du chat (CHAT-005), les effets sonores des jeux et leur volume à part (SON-002), un
  volume par source, les fenêtres ouvertes par un site hors du panneau.

## Decisions

### 1. Verdict de la recherche : deux scripts enregistrés à l'exécution

`chrome.scripting.registerContentScripts` (déjà permis par `scripting`) enregistre deux scripts dans **toutes les
frames** (`allFrames`, `matchOriginAsFallback` pour `about:blank` / `srcdoc` / `blob:`, `runAt: document_start`,
`persistAcrossSessions`) sur `https://*/*` et `http://*/*` :

- **`media-hook.js`, monde de la page (`world: 'MAIN'`)** : posé avant tout script du site, il remplace
  `HTMLMediaElement.prototype.play` (il voit un `new Audio()` jamais inséré, un média dans un shadow DOM fermé),
  écoute `play` en capture sur le document (l'`autoplay` d'un média de la page), et sur le média lui-même dès que le
  site lui met `autoplay` (propriété, `setAttribute`, `toggleAttribute` : remplacés sur `HTMLMediaElement.prototype`
  seulement, rien pour les autres éléments) — un `new Audio()` jamais inséré, `autoplay` puis `src`, sans `play()`
  (le lecteur de Deezer, SON-005), dont l'évènement `play` ne passe jamais par le document. Un média **hors de la
  page** (jamais inséré) que le site met en pause reste suivi, en pause, que le lecteur peut reprendre ; il part
  vidé (`emptied`), fini sans boucle, ou au-delà de 4 en pause (le plus ancien d'abord : le site peut en jeter sans
  les vider). Un média **retiré** de la page reste oublié (SON-004). Il est fait de trois fichiers, regroupés par
  esbuild : `media-hook.js` (la porte, l'état du cadre, les commandes), `media-elements.js` (les médias, le volume
  virtuel), `media-web-audio.js` (Web Audio). Et pour Web Audio, détourne `AudioNode.prototype.connect`
  (et `disconnect`) vers la destination à travers un `GainNode` (le volume général) puis un `AnalyserNode` (le niveau
  réel, ce qui dit si un contexte « en marche » fait vraiment du son). Il redéfinit `volume` sur
  `HTMLMediaElement.prototype` (décision 4). Il calcule l'état de son cadre et le dit au pont.
- **`media-bridge.js`, monde isolé** : il ouvre le port vers le panneau, y ajoute le titre (Media Session, sinon
  titre de la page) et le site, transmet les commandes au crochet.

Mesuré dans l'essai (Chromium, vraie extension, la même pile que le panneau, y compris un cadre imbriqué) :
injection dans le site et dans son cadre imbriqué ; `ancestorOrigins` non masqué par `no-referrer` ; rien dans la page
hôte ; `play`/`pause`/`ended`/`volumechange` vus ; pause, reprise, volume ; média hors page et shadow DOM fermé vus par
le crochet ; Web Audio réglé par le gain et mesuré par l'analyseur ; volume virtuel (la page relit 0,8, le son sort à
0,4 sous un général à 50 %).

**Écartés** : `tabCapture` et un document hors écran (tout l'onglet, Chrome seul, avertissement « Lire et modifier
toutes vos données sur tous les sites » : l'extension serait désactivée à la mise à jour) ; `tabs.update({ muted })`
(page hôte coupée, coupure de l'utilisateur écrasée) ; `window.postMessage` comme canal de confiance (falsifiable).

### 2. La porte : seulement sous une page de l'extension

Les deux scripts tournent dans chaque frame de chaque site (l'accès donné), mais ne font **rien** hors du panneau : le
crochet sort si aucune origine `chrome-extension://` ou `moz-extension://` n'est dans `location.ancestorOrigins` ; le
pont, si **notre** origine (`chrome.runtime.getURL('')`) n'y est pas. Firefox n'a `ancestorOrigins` qu'à partir de
**148** : le minimum du manifeste y monte (`strict_min_version: '148.0'`, l'ESR 140 en fin de vie est seule exclue).
Le crochet ne connaît pas notre identifiant (le monde de la page n'a pas `chrome.runtime`) : sous la page d'une autre
extension, il remplace les prototypes sans effet (général à 1, aucun pont).

### 3. Le canal : un port `runtime.connect`, validé par zod

Le pont ouvre `chrome.runtime.connect({ name: 'slp-media' })`. Chaque panneau ouvert (un par onglet) reçoit
`onConnect` et ne garde que `port.sender.tab.id === son onglet` (`tabs.getCurrent`) ; il **ignore** les autres, sans
jamais `port.disconnect()` : dans Chrome, le `disconnect()` d'un des panneaux receveurs ferme le canal pour tous et ne
prévient que le cadre (SON-004) — le panneau de son onglet n'avait plus de `onDisconnect`, sa source restait (« en
lecture ») après la page partie ou le Navigateur fermé, dès qu'un second panneau était ouvert (« Rester ouvert sur
toutes les pages »). Le dernier port d'un même document (le pont en rouvre un si le sien se ferme) prend sa source et
ses commandes. **Départ d'une source** : son port fermé (le document parti ; le pont le ferme aussi lui-même au
`pagehide`, cache arrière/avant compris, et le rouvre au `pageshow`), ou l'état `null` du crochet — plus rien à jouer
ni à reprendre : ses médias retirés, vidés (`emptied` en pause : un site d'une seule page qui change de page, comme
YouTube) ou en échec (`error`) ne comptent plus jusqu'à leur prochaine lecture. Le site ne peut ni ouvrir ce port
ni y écrire (monde isolé). Le panneau valide chaque message par `mediaFrameMessage` (`packages/shared/src/media.ts` :
chaînes bornées, état fermé) et n'envoie que `mediaCommand` (`play`, `pause`, `gain` de 0 à 1). Le pont, qui tourne
dans chaque frame, n'embarque pas zod (100 Ko analysés à chaque page) : il vérifie les commandes à la main contre les
constantes de `media-wire.ts` (sans dépendance). Entre crochet et pont : des `CustomEvent` sur `window` portant du JSON
texte (un objet ne passe pas d'un monde à l'autre) ; le site peut les voir et en forger : au pire un faux « ça joue »,
ou ses propres médias mis en pause — jamais plus. Débit : un état n'est envoyé que s'il change.

Le pont d'un cadre direct nommé `slp:<app>` se connecte dès son chargement (son « bonjour ») ; les autres cadres au
premier son. **Rattacher un cadre à son application** : un cadre direct lit `window.name` (`<iframe name="slp:web">`,
gardé à travers ses navigations) ; un cadre imbriqué remonte l'arbre des frames (`webNavigation.getFrame`, si le suivi
du Navigateur est donné) jusqu'à un cadre direct connu, sinon la chaîne `ancestorOrigins` (l'origine juste avant celle
de l'extension = celle du cadre direct). Un cadre qu'on ne rattache à rien (le lecteur YouTube du chat, sans nom) est
ignoré.

### 4. Volume virtuel : page × général

Le crochet garde la valeur que le site écrit (`el.volume = 0.8` : il relira 0,8) et règle le vrai volume à
`page × général`. Le général est un gain perçu : `gain = muted ? 0 : (v / 100)²` (`lib/sound-output.ts`,
`masterGain`). Web Audio : le gain inséré vaut le général. On ne touche jamais `muted` du site (son bouton « muet »
reste juste). Couper = gain 0 ; rétablir = le volume d'avant (la coupure ne change pas `volume`).

### 5. Le contrat d'une source

```ts
interface MediaSource {
  id: string; // unique : 'frame:<documentId>', plus tard 'chat:<message>', 'activity:<clé>'
  owner: { kind: 'app' | 'activity'; id: string }; // son icône, sa couleur, son nom : ceux du registre
  title: string; // ce qui joue, texte brut (rendu par React)
  detail: string; // « Navigateur · youtube.com »
  state: 'playing' | 'paused' | 'ended';
  audible: boolean; // du son sort maintenant (au niveau de la page : un général coupé ne change rien)
  startedAt: number | null; // tenu par la mémoire : le dernier passage en lecture
  play(): void;
  pause(): void;
}
registerSource(source) → unregister ; updateSource(id, patch) ; unregister(id)
```

Une application ou une activité qui joue dans le panneau s'enregistre directement (`registerSource` au montage ;
la fonction rendue, appelée au démontage, la retire) et sort son son par `lib/sound-output.ts` (le gain général s'y applique). Le Navigateur s'enregistre par le
pont (`features/sound/bridge.ts`). Le lecteur YouTube du chat (CHAT-005) n'aura qu'à nommer son cadre `slp:chat:<id>`
et donner son propriétaire.

### 6. Les règles du lecteur, dans la mémoire (pas dans le composant)

`features/sound/store.ts` (Zustand) : les sources, `shown`, `leavingAt`, les réglages. **Apparaître** : une source
`audible` **3 s sans interruption** (un minuteur par source, annulé dès qu'elle se tait). **Rester** : tant qu'une
source est `playing`. **Partir** : plus aucune en lecture (pause, fin, retirée) → 20 s (`leavingAt` dit le délai au
trait), annulé dès qu'une reprend. Lecture, tout en pause : la source au `startedAt` le plus récent. Pause du lecteur :
toutes celles qui jouent.

### 7. Le lecteur dans l'en-tête

`SoundSlot` met le titre et le lecteur dans une seule case (une grille, les deux superposés) ; ses phases
`title → title-out → player-in → player` (et l'inverse), 180 ms chacune : celui qui est montré sort vers la gauche,
**puis** l'autre sort du bord gauche ; la largeur de la case suit (mesurée par un `ResizeObserver`, posée en propriété
CSS, sans état React). `prefers-reduced-motion` : un fondu. Le lecteur caché est `inert`. « Ce qui joue » et la jauge
sont des panneaux posés sous la pastille (dans l'ordre du clavier : Tab va du haut-parleur à la jauge), fermés par
Échap ou un clic ailleurs (`useDismiss`).

### 8. Les réglages

`slp-sound` dans `chrome.storage.local` (`localStorage` hors de l'extension) : `{ volume, muted, player }`. Le
service worker l'écrit pour la commande `mute-sound` (il alterne `muted`) ; chaque panneau suit `storage.onChanged` :
tous les onglets ont le même volume.

### 9. Permissions et avertissements

- `permissions`, `optional_permissions`, `host_permissions`, `optional_host_permissions` : **inchangés**
  (`scripting` y était ; l'enregistrement se fait à l'exécution et n'injecte que là où l'accès facultatif est donné).
- **Aucun `content_scripts` statique** sur `<all_urls>` : il rendrait l'accès à tous les sites requis
  (avertissement à l'installation, extension désactivée à la mise à jour).
- Ajouts sans avertissement : la commande `mute-sound` (sans touche), `autoplay` et `encrypted-media` sur le cadre du
  panneau (le script de contenu `panel-core.js`) et `encrypted-media` sur celui du site (le Navigateur),
  `strict_min_version` de Firefox ; `data_collection_permissions` reste `none`. Une politique de cadre (`allow`)
  n'est pas une permission : les clés de permission du manifeste construit sont comparées avant/après (identiques).
- `encrypted-media` (SON-005) : sans lui, `requestMediaKeySystemAccess` échoue dans le cadre (`SecurityError`,
  mesuré) : aucun contenu DRM (Widevine : Spotify, Deezer connecté, Netflix) ne jouerait dans le Navigateur. Essai
  sans compte : la page Widevine de dash.js (`reference.dashif.org/dash.js/latest/samples/drm/widevine.html`, sans
  `X-Frame-Options` ni CSP) ; dans le Chromium de Playwright (sans Widevine) la demande échoue désormais en
  `NotSupportedError`, plus en `SecurityError` ; la lecture réelle se vérifie dans un vrai Chrome.

### 10. Limites

- Sans l'accès à tous les sites : le son du Navigateur n'est ni vu ni réglé.
- Un cadre ouvert avant que l'accès soit donné : à sa prochaine page.
- Vidéo d'une autre origine : son niveau réel ne se mesure pas (une piste muette compte comme du son) ; Web Audio :
  « pause » suspend le contexte, qu'un jeu peut relancer lui-même.
- Le site voit le crochet (prototypes remplacés) et peut forger ses évènements (décision 3).
- Un média hors de la page qui démarre seul sans qu'on le voie : `autoplay` posé par le HTML d'un fragment jamais
  inséré (`innerHTML`, `cloneNode`, `DOMParser`) ; il est vu dès que le site appelle `play()` ou le met dans la
  page.
- Apple Music sans compte (SON-005, essai sur `music.apple.com/ca/album/inshallah-single/6825902346`) : l'extrait
  (un `<audio>` AAC ordinaire, sans DRM) joue et le lecteur le suit ; à sa fin (≈ 30 s), Apple ouvre son offre
  d'abonnement dans un **cadre imbriqué** (`music.apple.com/includes/commerce/…`) qui refuse d'être dans un cadre
  dont un ancêtre n'est pas Apple (`frame-ancestors 'self' https://*.apple.com`) : Chrome le bloque
  (`ERR_BLOCKED_BY_RESPONSE`), la fenêtre de l'offre tourne sans fin et couvre la page (son bouton de fermeture est
  dans le cadre bloqué). Identique sans nos scripts et avec `encrypted-media` : ni le crochet (un `play()`, aucun
  Web Audio, deux états envoyés, ni erreur ni boucle) ni l'EME. La règle « Afficher quand même » du Navigateur
  (add-browser-app, décision 4) ne vise que les cadres ouverts par l'extension, pas ceux qu'un site ouvre lui-même :
  l'étendre est une décision à part, hors de ce changement.
- Fenêtres ouvertes par le site : hors du panneau, hors du lecteur.
- Reprendre une vidéo partie seule demande `autoplay` sur chaque cadre de la chaîne (le panneau l'a désormais) ; la
  politique d'un vrai Chrome est plus stricte qu'en headless : **à vérifier à la main** (YouTube surtout), comme
  **Firefox 148** (non automatisable ici).
