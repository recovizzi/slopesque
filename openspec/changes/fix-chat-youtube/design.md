## Contexte

Voir `proposal.md` (cause prouvée). Le panneau : un cadre `chrome-extension://…/app/index.html?embed` (ou
`moz-extension://`) mis dans la page par `panel-core.js`, qui lui délègue `autoplay` et `encrypted-media`. Les sources
de son (`features/sound/store.ts`, add-sound-player décision 5) ; les sites du Navigateur y entrent par le crochet et le
pont (`media-hook.js`, `media-bridge.js`), enregistrés seulement quand l'accès facultatif à tous les sites est donné.

Mesures (`tests/e2e/spike/youtube-embed.mjs`, `youtube-wrapper.mjs`, au commit `0508ae0`) : Chromium 131 (celui des e2e) et Chrome for
Testing 151, profil neuf, jamais connecté.

## Décisions

### 1. Le lecteur dans une page de notre serveur

`GET /embed/youtube/<id>` (l'identifiant : 11 caractères `[A-Za-z0-9_-]`, sinon 404) rend une petite page fixe : le
lecteur YouTube y est créé par l'API IFrame officielle (`https://www.youtube.com/iframe_api`, `host` :
`https://www.youtube-nocookie.com`). Le cadre YouTube a alors pour parent une page web à notre origine : le navigateur
envoie `Referer: <origine du serveur>/` (`Referrer-Policy: strict-origin-when-cross-origin`, posée par la page), et le
lecteur joue, sans compte, dans Chrome comme dans Firefox, sans aucune permission.

En-têtes de la page : `Content-Security-Policy` stricte (`default-src 'none'`, scripts : le nôtre et
`https://www.youtube.com`, cadres : `https://www.youtube-nocookie.com`). Son script est servi à part
(`/embed/youtube.js`, chemin relatif : le serveur peut vivre sous un chemin ; aucun script en ligne). Le serveur n'a ni
cookie ni session : un script de YouTube sur cette page n'a rien à lire. **Pas de `frame-ancestors`** : un lecteur
vidéo n'a rien à protéger d'un cadre étranger, et les origines des extensions Firefox sont tirées au hasard à chaque
installation (`moz-extension://<uuid>`), mal reconnues par cette directive.

**Rejeté — une règle `declarativeNetRequest` qui pose le `Referer`** sur la requête du lecteur (mesurée : elle marche
dans Chrome) : il faut l'accès aux sites `youtube.com` et `youtube-nocookie.com` (obligatoire : un avertissement à
l'installation et l'extension désactivée à la mise à jour jusqu'à l'accord ; facultatif : une demande au premier clic),
un `Referer` inventé, et le DNR de Firefox sur les requêtes des pages de l'extension n'est pas sûr.
**Rejeté — `origin` / `widget_referrer`** (paramètres de l'API IFrame) : mesuré, l'erreur reste ; YouTube ne les prend
qu'en plus du `Referer` (sauf `SFSafariViewController`). **Rejeté — `referrerPolicy`** du cadre : déjà
`strict-origin-when-cross-origin`, sans effet depuis une page d'extension. **Rejeté — remplacer `youtube-nocookie.com`**
par `youtube.com` : échoue de même sans `Referer`, et marche de même avec ; le mode sans cookie est gardé.
**Rejeté — ouvrir la vidéo dans le Navigateur** : l'utilisateur la veut dans la bulle.

### 2. Le protocole : l'identifiant, pas une adresse

L'aperçu porte `youtube: string | null` (l'identifiant vérifié par le serveur) au lieu de `embed`. Le panneau compose
l'adresse du lecteur avec **son** serveur (`device.server`, l'adresse qu'il joint déjà). Les aperçus gardés (données
du message, cache Redis d'une semaine) gardent leur ancien `embed`, ignoré : `previewView` relit l'identifiant depuis
le lien (`youtubeId`), les anciens messages jouent aussi. **Rejeté — une adresse complète du serveur
(`PUBLIC_URL`)** : les aperçus gardés porteraient l'ancienne, et l'adresse jointe par le panneau est la bonne par
construction.

### 3. Le dialogue avec la page du lecteur

`postMessage` entre le panneau et la page du lecteur, constantes et schéma dans `packages/shared` (`youtube-player.ts`) :

- page → panneau : `{ slp: 'yt', type: 'ready', title }`, puis `{ slp: 'yt', type: 'state', state, muted, volume }` à
  chaque changement (état : les codes de l'API, -1 à 5 ; relevé chaque seconde pour le volume et la coupure, que l'API
  ne signale pas). Envoyé à `location.ancestorOrigins[0]` (le panneau) ;
- panneau → page : `{ slp: 'yt', command: 'play' | 'pause' }`, `{ slp: 'yt', volume: 0…100 }`. La page n'écoute que
  son parent (`event.source === parent`) ; le panneau valide chaque message (zod) et n'écoute que son cadre et l'origine
  du serveur. Le volume de départ passe dans l'adresse (`?volume=`) : la page le pose avant de lancer la lecture
  (`playVideo` à `onReady`, pas d'`autoplay` : aucun instant au mauvais volume).

Lecture au premier clic : le clic sur la vignette donne l'activation au panneau, et `autoplay` est délégué de la page
au panneau, du panneau à la page du lecteur, et de celle-ci au cadre YouTube : mesuré, la vidéo démarre avec le son.

**Rejeté — dialoguer directement avec le cadre YouTube** (protocole `postMessage` non documenté du lecteur) : ses
réponses vont à son parent, la page du lecteur ; l'API officielle y suffit.

### 4. Le lecteur survit au message (`moveBefore`)

Un seul lecteur du chat à la fois (comme avant). Il est tenu par `ChatVideoHost` (monté une fois dans `App`, comme la
visionneuse) et une petite mémoire (`features/chat/video/`) : la vidéo lancée (salon, message, identifiant, titre). La
bulle de son message rend une **place** vide (16:9) ; tant qu'elle est là, le bloc du lecteur y est **déplacé** par
`Element.moveBefore` (Chrome 133, Firefox 144 : le cadre n'est pas rechargé, la vidéo continue) ; quand elle part
(tiroir fermé ou sur un autre onglet, chat déplacé entre la scène et le tiroir, messages rechargés), il revient dans un
**parking** hors de la vue (taille réelle, transparent, sans pointeur, jamais `display: none`), avant que React
retire la place (nettoyage de la référence, synchrone). Navigateur sans `moveBefore` (Chrome 120 à 132) :
`insertBefore`, le cadre se recharge (la vidéo reprend du début) — limite acceptée.

Le bloc déplacé est un élément créé hors de React (exception `DOM_BUILD` nommée) dans lequel React rend le cadre par
un portail : React ne le retire jamais lui-même de la place. **Rejeté — un cadre posé au-dessus de la bulle et suivant
sa position** (défilement, rognage par la liste, ordre d'empilement avec les tiroirs et les fenêtres) : fragile.
**Rejeté — garder le chat monté partout** : il change de place (scène ou tiroir) et d'onglet.

Le lecteur se **ferme** (cadre retiré, source retirée) : « Fermer la vidéo », une autre vidéo du chat lancée, un autre
salon (ou plus de salon), son message disparu de la liste.

### 5. La source de son « Chat · YouTube »

`registerSource` au premier état reçu : identifiant `chat:<salon>:<message>`, propriétaire l'activité Chat (son icône,
son nom), titre : celui de la vidéo (l'aperçu, puis celui du lecteur), détail « Chat · YouTube » ; états : 1 (lecture)
et 3 (chargement après une lecture) → `playing`, 0 → `ended`, les autres → `paused` ; `audible` : en lecture et pas
coupé dans le lecteur. Lecture et pause : les commandes de la page.

**Volume général.** Avec l'accès à tous les sites, le crochet du son (`media-hook.js`) tourne aussi dans le cadre
YouTube (il est sous notre panneau) et y applique déjà `page × général` (le pont l'ignore comme source : il n'est
rattaché à aucune application) ; sans l'accès, rien ne le fait. Le panneau note donc, au lancement, si l'accès est
donné : oui → il ne touche pas au volume ; non → il règle le volume du lecteur au général (`round(100 × gain)`, 0 pour
la coupure) au départ et à chaque changement. **Rejeté — régler toujours par l'API** : avec le crochet, le général
s'appliquerait deux fois (`général²`). **Rejeté — passer seulement par le crochet** (le cadre nommé `slp:chat:<id>`,
prévu par add-sound-player) : sans l'accès facultatif, aucune source ni aucun volume.

**Fermé seul après 10 minutes sans lecture** (retour de l'utilisateur, 2026-12-04). Le compte part à l'ouverture et à
chaque passage de « en lecture » à un autre état (pause, finie) ; il s'arrête dès que la page dit qu'elle joue. Un
état « pause » répété ne le relance pas. Affiché dans sa bulle ou caché, c'est pareil : un lecteur oublié ne garde ni
son cadre ni sa source.

## Risques

- YouTube change son exigence (une page d'intégration connue ?) : la page du lecteur est le seul endroit à changer.
- Un serveur sans TLS : la page du lecteur est en `http`, comme le reste du panneau ; YouTube reçoit le `Referer`
  (de `http` vers `https`, pas de rétrogradation).
- Les e2e tournent sur Chromium 131 (sans `moveBefore`) : l'étape vérifie la lecture, la source, la pause et la
  reprise depuis l'en-tête et le son gardé tiroir fermé (le tiroir caché ne retire pas le chat) ; le retour sans
  rechargement est mesuré par la maquette sur Chrome 151 et **à vérifier à la main** (Chrome, Firefox).
