## Context

Le panneau est une page de l'extension (`app/index.html?embed`) posée dans un cadre de la page visitée
(`panel-core.js`) : elle a les API de l'extension. Le Navigateur y ajoute **un cadre de plus**, le site visité, enfant
de la page du panneau. Les applications ouvertes restent montées, masquées quand une autre est affichée
(`add-personal-apps`, décision 3) : le site garde son état tant que l'application est ouverte.

Mesures faites dans Chromium (Playwright, l'extension construite, une page de test servie par le harnais), avec la
permission `webNavigation` :

| Cadre | Événements (`frameId`, `parentFrameId` = le cadre du panneau) | `load` du cadre |
|---|---|---|
| site ordinaire | `onBeforeNavigate`, `onCommitted`, `onCompleted` | oui |
| `X-Frame-Options: DENY` | `onBeforeNavigate`, `onErrorOccurred` `net::ERR_BLOCKED_BY_RESPONSE` | **oui** |
| CSP `frame-ancestors 'self'` | `onBeforeNavigate`, `onErrorOccurred` `net::ERR_BLOCKED_BY_RESPONSE` | **oui** |
| `http://` sous une page `https://` | `onBeforeNavigate`, `onErrorOccurred` `net::ERR_ABORTED` | non |
| `http://` sous une page `http://` | `onBeforeNavigate`, `onCommitted`, `onCompleted` | oui |

`chrome.tabs.getCurrent()` donne l'onglet depuis le cadre du panneau ; `webNavigation.getAllFrames()` ne liste
**pas** le cadre de l'extension (seulement la page et le cadre du site).

## Decisions

### 1. Une application `features/browser/`, l'identifiant `web` gardé

L'application vit dans `features/browser/` (le dossier `features/web/` était Low Tide, supprimé). Son identifiant
dans le registre reste `web` : déjà gardé sur les appareils (applications ouvertes en développement) et repris par les
commandes `/apps` (`feat/apps-commands`). Rejeté : renommer en `browser` — un changement de clé sans gain, qui
toucherait les tests de la coque et la branche parallèle.

### 2. Le site dans un cadre restreint

`<iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox
allow-modals allow-downloads allow-pointer-lock" referrerpolicy="no-referrer">` : le site ne peut pas naviguer la
page du panneau ni la page visitée (pas de `allow-top-navigation`), ses liens « nouvel onglet » s'ouvrent normalement.
Recharger recrée le cadre (une `key`) sur l'adresse actuelle : un cadre d'un autre site ne se recharge pas depuis
le parent. Rejeté : ouvrir un onglet caché ou une fenêtre (hors du panneau, contraire au besoin).

### 3. Le suivi : `webNavigation`, permission facultative

Une page ne peut pas lire l'adresse d'un cadre d'un autre site (ni `contentWindow.location`, ni l'événement `load`,
qui ne dit pas où il est allé). Seule l'API `webNavigation` la donne : `onCommitted`, `onHistoryStateUpdated` et
`onReferenceFragmentUpdated` du cadre du site. Le manifeste la déclare dans **`optional_permissions`** (Chrome et
Firefox MV3 l'acceptent) : aucun avertissement à l'installation ; demandée par `permissions.request`, elle montre à ce
moment l'invite du navigateur (Chrome : « Lire votre historique de navigation » ; Firefox : « Accéder à l'activité du
navigateur pendant la navigation »).

- **Quand** : à la première ouverture d'une adresse de l'application (Entrée, une suggestion, un signet, « Ouvrir dans
  le navigateur intégré » d'un lien du chat), si elle n'est pas accordée et pas encore demandée (`asked` dans la
  mémoire de l'application). L'appel MUST être le **premier** du gestionnaire du geste, avant tout `await` : Firefox
  refuse `permissions.request` hors d'un geste de l'utilisateur, et l'état (accordée ou non) est donc lu d'avance
  (`permissions.contains` au montage, puis `permissions.onAdded` / `onRemoved`).
- **Refusée** : le site s'affiche quand même ; une vignette flottante posée sur le site (dans un coin du cadre, sans lui prendre de
  hauteur ; `Panel` élevé) dit que l'adresse n'est pas suivie et que le partage est bloqué, avec « Autoriser le suivi »
  (une nouvelle demande, depuis ce clic) et « Fermer » (gardé dans la mémoire de l'application ; Partager, bloqué, la
  rappelle). Partager est désactivé avec
  sa raison. Une permission retirée ensuite (Firefox : `about:addons`) est vue par `onRemoved`.
- **Quel cadre** : l'onglet par `tabs.getCurrent()` ; le cadre du site est le premier `onBeforeNavigate` de cet onglet
  dont l'adresse est celle que l'application vient de donner au cadre (normalisée par `new URL`) ; son `frameId`
  est ensuite suivi (une navigation dans le site garde son `frameId`), son `parentFrameId` est le cadre du panneau.
  Recharger recrée le cadre : le suivant se reconnaît de même. Chaque panneau (un par onglet) ne voit que son onglet.
  Hors d'un onglet (la fenêtre surgissante de secours) ou hors de l'extension (`pnpm dev`) : pas de suivi, comme refusé.

Rejeté : écouter dans le service worker et relayer au panneau (un aller-retour de plus, pour la même API) ;
`declarativeNetRequest` ou `webRequest` (permissions plus larges, des avertissements à l'installation).

### 4. Le refus du cadre détecté par `onErrorOccurred`

Avec le suivi, `onErrorOccurred` du cadre du site classe l'échec :
- `net::ERR_BLOCKED_BY_RESPONSE` (`X-Frame-Options`, CSP `frame-ancestors`, mesuré) → **« Ce site refuse d'être
  affiché ici »** ;
- `net::ERR_ABORTED` sur une adresse `http://` sans `onCommitted` → **contenu mixte** (une page `http` dans le panneau
  posé sur une page `https`, bloquée par le navigateur, mesuré) ; prévu aussi d'avance par `location.ancestorOrigins`
  (Chrome) : une page `https` au-dessus du panneau ;
- `net::ERR_ABORTED` sinon : une navigation remplacée par une autre, ignorée ;
- toute autre erreur → **« Ce site ne s'est pas chargé »** avec son code.

Une carte remplace alors le cadre (le nom du site, la raison, « Ouvrir dans un nouvel onglet », « Réessayer » pour un
site injoignable) ; l'utilisateur change l'adresse dans la barre.

Rejetés :
- l'événement `load` plus une vérification de même origine : `load` arrive aussi pour un cadre refusé (mesuré), et
  le cadre du site comme la page d'erreur sont d'une autre origine — rien ne les distingue ;
- un délai de chargement : un cadre refusé se charge vite (la page d'erreur) ;
- lire les en-têtes par une requête (`fetch` HEAD, du panneau ou du service worker) : une lecture d'un autre site
  demande la permission de ce site (une invite par site), les en-têtes peuvent changer selon les cookies, les
  redirections ou l'agent, HEAD est parfois refusé, et chaque ouverture coûterait une requête de plus ;
- retirer ces en-têtes (`declarativeNetRequest`) : contournerait la protection voulue par le site.

Sans le suivi, le refus n'est pas détecté : le navigateur montre sa propre page d'erreur dans le cadre (la note du
suivi refusé le dit).

Firefox : `optional_permissions: ['webNavigation']`, `permissions.request` depuis le cadre du panneau et
`tabs.getCurrent()` y sont documentés, mais les e2e ne tournent que sous Chromium ; les codes d'erreur de Firefox
diffèrent (`NS_ERROR_*`) : une erreur inconnue tombe dans « Ce site ne s'est pas chargé ». À vérifier à la main.

### 5. Une adresse ou rien (pas de recherche)

`lib/address.ts` (sans DOM, testé) lit le champ : vide → rien ; `http://` ou `https://` → l'adresse ; un autre
schéma (`javascript:`, `file:`, `chrome:`, `data:`…) → « Seules les adresses http:// et https:// s'ouvrent ici. » ;
sans schéma, un hôte (lettres, chiffres, tirets, points) suivi d'un point et d'une extension de lettres, `localhost`
ou une IPv4, avec un port et un chemin éventuels → `https://` devant ; sinon « « … » n'est pas une adresse
(ex. fr.wikipedia.org). La recherche n'est pas disponible pour l'instant. » Rejeté : la liste de l'IANA des liens du
chat (`lib/links.ts`) — une adresse saisie exprès peut avoir une extension récente ; un texte avec espace ou sans
point n'est jamais une adresse.

### 6. Les suggestions des signets

Un `combobox` (le champ) et sa `listbox` sous lui : au focus, tous les signets ; à la frappe, ceux dont l'adresse
contient le texte (sans casse). ↑ ↓ choisissent ; **Tab** applique la suggestion choisie (la première dès que le
texte filtre) : elle remplit le champ, la liste se ferme, le focus reste ; sans suggestion choisie, Tab passe au
contrôle suivant (jamais de piège au clavier). Un **clic** sur une suggestion l'ouvre. **Entrée** ouvre le texte du
champ, jamais la suggestion. La ✕ d'une ligne (et Maj+Suppr sur la ligne choisie : Suppr seul efface du texte) retire
le signet ; un clic dans le champ rouvre la liste ; Échap la ferme. Rejeté : appliquer au clic sans ouvrir (un clic
de plus pour l'usage le plus courant) ; Tab qui ouvre (Tab sert à se déplacer : il remplit seulement).

### 7. La mémoire de l'application

`useAppMemory('web', …)` (mémoire `device`) : `bookmarks` (les adresses, la plus récente en tête, 50 au plus), `url`
(la dernière ouverte, rouverte au rechargement du panneau), `asked` (la permission déjà demandée). Effacées à la
fermeture de l'application, ce que dit sa confirmation (question ouverte).

### 8. Partager

Partager envoie `chat:send` avec l'adresse suivie (`{ text: url, replyTo: null, mentions: [] }`) : un message
ordinaire du joueur, qui devient un lien et son aperçu. Une note éphémère le confirme (« Adresse partagée dans le
chat »). Désactivé, avec sa raison en infobulle : sans suivi, sans salon, sans site ouvert ou sur une erreur.
Rejeté : une intention dédiée (rien de plus à valider que le texte d'un message).

### 9. Les liens du chat : un menu

`RichText` reçoit `onLink(href, anchor)` : un clic simple (bouton gauche, sans Ctrl, Maj, Alt ni Méta) sur un lien
l'appelle au lieu d'ouvrir l'onglet ; Entrée sur le lien aussi. Le chat ouvre alors un **`FloatingMenu`** (nouveau,
`design/`) : un `Menu` dans un `Floating` posé contre le lien, rendu dans `<body>` (pas coupé par le défilement du
chat), son premier élément en focus ; ↑ ↓, Échap (le focus revient au lien) et un clic hors du menu comme tout menu.
`Floating` gagne `fit` : sa hauteur celle de son contenu (au plus `maxH`), pour un petit menu près du lien.
« Ouvrir dans le navigateur intégré » demande le suivi (décision 3) puis ouvre l'application (`launch('web')`, la
6e confirmée comme toute ouverture) sur l'adresse ; « Ouvrir dans un nouvel onglet » ouvre l'onglet (`noopener`,
`noreferrer`). Rejeté : un `Popover` autour de chaque lien (un bloc dans le texte, coupé par le défilement du chat).

### 10. Retrait de Low Tide et de l'activité « Jeux web »

L'activité n'existait que pour Low Tide (`INTEGRATIONS` n'avait que lui) : elle disparaît entière — module serveur
`activities/web/`, `WebStage`, `WebSettings`, `integrations.ts` (sa lecture de page par `DOMParser`, exception
`DOM_BUILD` retirée), le choix `lowtide` du protocole, `RoomState.web`, l'événement `web`, l'intention `web:set`.
Comme pour le Sondage (`remove-poll-activity`, décision 4), une migration plutôt qu'un repli au chargement :
`0010_remove_lowtide_activity.sql` remet au Chat un salon dont `rules.activity` est Low Tide et retire `rules.web`.
La permission facultative des sites (`optional_host_permissions`) reste : « Rester ouvert sur toutes les pages » s'en
sert. `PROTOCOL_VERSION` reste 2 (rien publié depuis ; prochaine version 0.2.0 avec `--min-extension`).

### 11. La pastille, préfixe soudé du champ

La pastille du protocole est le préfixe d'un champ, pas un élément à côté : `design/` gagne `InputGroup` (un préfixe
soudé à un `TextInput` : même hauteur, sans espace, bordure et coins extérieurs partagés ; le préfixe porte un ton
`neutral` ou `ok`), au lieu de restyler une classe de `design/` depuis la fonctionnalité.
