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
navigateur pendant la navigation »). Elle est demandée **seule** : l'accès à tous les sites de l'affichage forcé
(décision 4) a sa propre demande (décision 12) ; refuser l'une ne fait pas perdre l'autre.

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
`webRequest` pour le suivi (une permission plus large, un avertissement à l'installation, pour ce que
`webNavigation` donne déjà).

### 4. Le refus du cadre : détecté par `onErrorOccurred`, contourné par `declarativeNetRequest`

**Détection.** Avec le suivi, `onErrorOccurred` du cadre du site classe l'échec :
- `net::ERR_BLOCKED_BY_RESPONSE` (`X-Frame-Options`, CSP `frame-ancestors`, mesuré) → **« Ce site refuse d'être
  affiché ici »** ;
- `net::ERR_ABORTED` sur une adresse `http://` sans `onCommitted` → **contenu mixte** (une page `http` dans le panneau
  posé sur une page `https`, bloquée par le navigateur, mesuré) ; prévu aussi d'avance par `location.ancestorOrigins`
  (Chrome) : une page `https` au-dessus du panneau ;
- `net::ERR_ABORTED` sinon : une navigation remplacée par une autre, ignorée ;
- toute autre erreur → **« Ce site ne s'est pas chargé »** avec son code (une adresse `http` saisie essaie d'abord
  `https`, décision 13).

Une carte remplace alors le cadre (le nom du site, la raison, « Ouvrir dans un nouvel onglet », « Réessayer » pour un
site injoignable, « Afficher quand même » pour un refus) ; l'utilisateur change l'adresse dans la barre. Sans le suivi,
le refus n'est pas détecté : le navigateur montre sa propre page d'erreur dans le cadre (la vignette du suivi refusé
le dit) — l'affichage forcé, lui, marche sans le suivi.

**Affichage forcé (adopté le 2026-12-02, mesuré dans Chromium sur le réseau réel, `tests/e2e/spike/frame-*.mjs`, au commit `0508ae0`).**
Tant que l'application est ouverte (montée) et que l'accès à tous les sites est accordé, une **règle de session**
`declarativeNetRequest` (`features/browser/bypass.ts`) retire `X-Frame-Options` et `Content-Security-Policy` des
réponses des cadres :
- `condition` : `resourceTypes: ['sub_frame']`, **`tabIds`** : le seul onglet du panneau, **`initiatorDomains`** : la
  seule extension (le cadre dont le panneau donne l'adresse) ; son identifiant est celui de l'onglet ; retirée à la
  fermeture de l'application, et par le service worker quand l'onglet se ferme (`frame-rules.js`) ;
- portée mesurée : la première ouverture (l'adresse donnée par le panneau) est prise ; les cadres de la page visitée
  elle-même (leur initiateur : la page) et ceux qu'un site s'imbrique ne sont **pas** touchés ; un lien suivi dans le
  site a le site pour initiateur (pas pris) : refusé, l'application rouvre elle-même cette adresse, une fois par
  adresse (vu par le suivi) ;
- le site affiché **perd toute sa CSP** (l'en-tête ne se retire qu'entier : `frame-ancestors` et le reste, ses
  protections contre l'injection de script comprises), pour cette page, dans ce cadre seulement ;
- `declarativeNetRequestWithHostAccess` est dans `permissions` : **aucun avertissement à l'installation** (Chrome et
  Firefox, où elle ne peut pas être facultative) ; elle n'agit que sur les sites accordés : l'accès à tous les sites
  (`optional_host_permissions`, celui de « Rester ouvert sur toutes les pages »), dont l'invite de Chrome dit « Lire et
  modifier toutes vos données sur tous les sites » (Firefox : « Accéder à vos données pour tous les sites web ») ;
- le site est un tiers dans le cadre : ses cookies sont ceux d'un tiers. **Observé par l'utilisateur dans son Chrome
  (2026-12-02)** : les sites affichés dans le Navigateur **gardent les connexions** de sa navigation habituelle. L'essai
  (`spike/frame-cookies.mjs`, même commit), dans le Chromium de Playwright (un profil neuf, sans aucune connexion), y voyait au
  contraire un site déconnecté et un choix de cookies non repris de l'onglet : une mesure de ce profil, pas de Chrome.
  Firefox (cookies tiers cloisonnés par défaut) : à vérifier à la main ;
- une page `http` sous une page `https` reste **impossible** (le contenu mixte est bloqué avant toute requête, même avec
  une règle `upgradeScheme`) : accepté par l'utilisateur ;
- une réponse servie par le harnais e2e (`route.fulfill`) n'est pas touchée par les règles : les e2e vérifient la
  règle elle-même, l'effet sur de vrais sites est mesuré par les scripts `spike/` (hors des suites, au commit `0508ae0`).

Rejetés :
- l'événement `load` plus une vérification de même origine : `load` arrive aussi pour un cadre refusé (mesuré), et
  le cadre du site comme la page d'erreur sont d'une autre origine — rien ne les distingue ;
- un délai de chargement : un cadre refusé se charge vite (la page d'erreur) ;
- lire les en-têtes par une requête (`fetch` HEAD, du panneau ou du service worker) : une lecture d'un autre site
  demande la permission de ce site (une invite par site), les en-têtes peuvent changer selon les cookies, les
  redirections ou l'agent, HEAD est parfois refusé, et chaque ouverture coûterait une requête de plus ;
- une règle sur tout l'onglet sans `initiatorDomains` (mesuré : elle exposait aussi les cadres de la page visitée) ;
- `webRequest` bloquant (absent de Chrome MV3) ; une règle statique ou dynamique (gardée hors de l'application ouverte).

Firefox : `optional_permissions: ['webNavigation']`, `permissions.request` depuis le cadre du panneau,
`tabs.getCurrent()` et les règles de session (`modifyHeaders`, `initiatorDomains`, `tabIds`) y sont documentés, mais
les e2e ne tournent que sous Chromium ; les codes d'erreur de Firefox diffèrent (`NS_ERROR_*`) : une erreur inconnue
tombe dans « Ce site ne s'est pas chargé ». À vérifier à la main.

### 5. Une adresse, sinon une recherche Google

`lib/address.ts` (sans DOM, testé) lit le champ : vide → rien ; un autre schéma que `http`/`https` sans espace
(`javascript:`, `file:`, `chrome:`, `data:`…) → « Seules les adresses http:// et https:// s'ouvrent ici. » ;
`https://…` → l'adresse ; `http://…` → l'adresse en `https`, l'adresse `http` en repli (décision 13) ; sans schéma, un
hôte (lettres, chiffres, tirets, points) suivi d'un point et d'une extension de lettres, `localhost` ou une IPv4, avec
un port et un chemin éventuels → `https://` devant, `http://` en repli ; **tout autre texte** (un espace, aucun
point…) → une **recherche Google** de ce texte dans le Navigateur :
`https://www.google.com/search?q=<texte>&igu=1`. Google refuse d'être affiché dans un cadre (`X-Frame-Options:
SAMEORIGIN`), sauf avec `igu=1` (le paramètre des navigateurs intégrés) : mesuré le 2026-12-02 : avec lui, ni
l'accueil ni la recherche n'envoient `X-Frame-Options`, et l'accueil s'affiche dans le cadre sans l'affichage forcé. Le mur de consentement européen ne s'est pas montré dans
le cadre ; un navigateur piloté par les tests reçoit la page « trafic exceptionnel » de Google (un captcha, affiché
lui aussi dans le cadre) : les résultats se vérifient à la main. Rejeté : la liste de l'IANA des liens du chat
(`lib/links.ts`) — une adresse saisie exprès peut avoir une extension récente ; un texte avec espace ou sans point
n'est jamais une adresse ; un autre moteur (Google est celui que l'utilisateur a demandé) ; une recherche sans
`igu=1` (refusée sans l'affichage forcé).

### 6. Les suggestions des signets

Un `combobox` (le champ) et sa `listbox` sous lui : au focus, tous les signets ; à la frappe, ceux dont l'adresse
contient le texte (sans casse). ↑ ↓ choisissent ; **Tab** applique la suggestion choisie (la première dès que le
texte filtre) : elle remplit le champ, la liste se ferme, le focus reste ; sans suggestion choisie, Tab passe au
contrôle suivant (jamais de piège au clavier). Un **clic** sur une suggestion l'ouvre. **Entrée** ouvre le texte du
champ, jamais la suggestion. La ✕ d'une ligne (et Maj+Suppr sur la ligne choisie : Suppr seul efface du texte) retire
le signet ; un clic dans le champ rouvre la liste ; Échap la ferme. Rejeté : appliquer au clic sans ouvrir (un clic
de plus pour l'usage le plus courant) ; Tab qui ouvre (Tab sert à se déplacer : il remplit seulement).

### 7. La mémoire de l'application

`useAppMemory('web', …)` (mémoire `device`) : `bookmarks` (les adresses, la plus récente en tête, 50 au plus),
`history` (la pile de Précédent et Suivant, décision 14 : son entrée actuelle est la dernière adresse ouverte, rouverte
au rechargement du panneau ; elle remplace la clé `url`, jamais publiée), `asked` (la permission déjà demandée), `trackingCardHidden` (la vignette du suivi fermée), `bypassOffered` et
`bypassCardHidden` (la vignette de l'affichage forcé : due, fermée ; décision 12). Effacées à la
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

### 12. L'accès à tous les sites : sa propre vignette

L'affichage forcé (décision 4) demande l'accès à tous les sites, une invite lourde (« Lire et modifier toutes vos
données ») : il est demandé **à part** du suivi, par une **vignette flottante** du même format que celle du suivi
(posée sur le site, dans le coin du cadre ; « Fermer » et « Autoriser tous les sites » ; elle s'ouvre sans prendre le
focus, Échap la ferme), qui dit ce que l'accès permet et ce que le navigateur va demander. `permissions.request` doit
venir d'un geste : le bouton de la vignette le donne (premier appel du clic).

- **Quand** : au premier des deux moments — (a) le premier refus du cadre détecté (la carte « Ce site refuse d'être
  affiché ici ») ; (b) juste après la réponse à la demande du suivi (accordé ou refusé, depuis l'ouverture d'une
  adresse, un lien du chat ou « Autoriser le suivi ») —, si l'accès n'est pas accordé et que la règle est possible ici
  (dans un onglet, dans l'extension). `bypassOffered` (mémoire de l'application) le retient.
- **« Fermer »** masque la vignette et c'est gardé (`bypassCardHidden`, comme `trackingCardHidden`) : elle ne revient
  plus d'elle-même tant que l'application reste ouverte ; « Afficher quand même » reste le moyen de demander.
- **Les deux vignettes** à la fois (le suivi refusé puis l'accès proposé) : l'une au-dessus de l'autre, dans le même
  coin.
- **Accordé** : la règle se pose aussitôt ; une carte de refus affichée à ce moment rouvre la page.
- **« Afficher quand même »** (carte de refus) : l'accès pas accordé, il le redemande (premier appel du clic) puis,
  accordé, rouvre la page. Déjà accordé et la page toujours refusée (après la réouverture automatique) : le bouton
  n'est **pas montré** — un refus que la règle n'enlève pas (un autre en-tête, `Cross-Origin-*`…) —, la carte le dit
  (« même avec l'accès à tous les sites ») et « Ouvrir dans un nouvel onglet » devient l'action principale.
- **« Rester ouvert sur toutes les pages »** donne le même accès (l'affichage forcé en profite). La désactiver retirait
  l'accès : il est désormais **gardé** quand il a été accordé depuis le Navigateur (`slp-frame-sites` dans le stockage
  de l'extension, posé à l'accord, effacé quand l'accès est retiré).

Rejeté : une seule invite pour le suivi et l'accès (l'essai) — refuser l'accès, trop large pour certains, faisait
perdre le suivi ; demander l'accès à l'installation (avertissement à l'installation, contraire à
`panel-persistence`).

### 13. Une adresse `http` : `https` d'abord

Une adresse saisie en `http://` (ou sans schéma) s'ouvre d'abord en **`https`** ; si cette ouverture échoue
(`onErrorOccurred` : refusée, réseau, certificat, nom inconnu…), l'adresse **`http`** est essayée ; si elle échoue aussi
— sous une page `https`, toujours : contenu mixte, vu d'avance par `ancestorOrigins` sans même l'ouvrir —, la carte
d'erreur la montre avec « Ouvrir dans un nouvel onglet » (sur l'adresse `http`), en disant que la version `https` n'a
pas répondu. Exception : une version `https` **refusée** (le site existe en `https` mais refuse le cadre) garde sa
carte de refus, avec « Afficher quand même » et la vignette de l'accès, plus utiles qu'un contenu mixte. Avec
l'affichage forcé, la réouverture automatique d'une page refusée vient avant le repli. Une adresse `https://` saisie
n'a pas de repli. Pareil pour un lien du chat ouvert dans le Navigateur, un signet, une suggestion. La logique
(`features/browser/attempt.ts`) est pure et testée.

**Sans le suivi** (refusé, impossible) : aucun signal d'erreur. L'adresse est ouverte en `https` seulement, sans
repli : la page d'erreur du navigateur s'affiche dans le cadre si cette version n'existe pas (la vignette du suivi
refusé dit que les erreurs ne sont pas vues). Rejeté : ouvrir l'adresse `http` telle quelle sans le suivi (sous une
page `https`, bloquée à tout coup) ; un délai pour deviner l'échec (une page lente passerait pour absente).

### 14. Précédent et Suivant : la pile du Navigateur, jamais l'historique de l'onglet

**Le piège.** Le panneau est lui-même un cadre de la page visitée : l'onglet n'a qu'**un** historique, commun à la page,
au panneau et au site (l'historique de session conjoint). `history.back()` / `forward()` depuis le panneau marchent dans
cet historique-là : sans page du site avant, ils feraient reculer **la page visitée elle-même**. Ils ne sont jamais
appelés. Le site est d'une autre origine : son historique ne se lit pas. Le Navigateur tient donc **sa propre pile**
(`features/browser/history.ts`, sans React, testé) : `{ entries, at }`, 50 entrées au plus (les plus anciennes
oubliées).

**Mesuré** (Chromium de Playwright, l'extension construite, le suivi accordé ; une page de test, le panneau dessus, le
cadre du site enfant du panneau ; `history.length` lu sur la page visitée) :

| Navigation du cadre du site | `onCommitted` / `onHistoryStateUpdated` : `transitionType` | `history.length` de l'onglet |
|---|---|---|
| cadre créé par le panneau (une adresse ouverte, `key` changée) | `auto_subframe` | inchangé |
| un lien cliqué dans le site | `manual_subframe` | +1 |
| `location.href = …` (clic ou minuteur) | `manual_subframe` | +1 |
| page qui se redirige par script au chargement | deux `manual_subframe`, sans `client_redirect` | +2 |
| une ancre (`#…`), `pushState` | `manual_subframe` | +1 |
| `replaceState`, `location.replace` | `auto_subframe` | inchangé |
| Précédent / Suivant **de l'onglet** (le site recule) | `auto_subframe`, sans `forward_back` | inchangé |
| `iframe.src` changé par le panneau | `manual_subframe` | +1 |
| `contentWindow.location.replace` par le panneau | `auto_subframe` | inchangé |

`transitionType` dit donc exactement si le navigateur a ajouté une entrée (`manual_subframe`) ou remplacé l'actuelle :
la pile fait de même.

**Ouvrir une adresse n'ajoute rien à l'historique de l'onglet** (mesuré) : chaque adresse ouverte crée un cadre neuf
(sa `key`, décision 2), dont le premier chargement remplace le document vide initial. Précédent et Suivant rouvrent
l'entrée de la même façon : la page est **rechargée** (état et défilement perdus, accepté), l'onglet ne bouge pas.
Rejetés : changer `src` (une entrée de plus dans l'onglet, mesuré) ; `contentWindow.location.replace` (sans entrée,
mesuré, et le cadre gardé) : un chemin de plus à côté de celui de toute ouverture (le cadre neuf, reconnu par le suivi
à son premier événement, la règle de l'affichage forcé) pour un gain mince.

**Les règles** :
- une adresse ouverte par l'application (champ, suggestion, signet, recherche, lien du chat) : **ajoutée** (rien si
  c'est la page actuelle ; les entrées suivantes effacées) ;
- le cadre que l'application vient de donner (une ouverture, Précédent, Suivant, Recharger, le repli `http`, la
  réouverture d'une page refusée) : son premier `onCommitted`, ou son échec, **remplace** l'entrée actuelle — une
  redirection du serveur n'a qu'un `onCommitted`, à l'adresse d'arrivée ;
- ensuite, avec le suivi : `manual_subframe` (ou `link` / `form_submit`, Firefox) **ajoute**, toute autre transition
  **remplace** ; `client_redirect` remplace, `forward_back` est un déplacement ; un échec d'une page atteinte dans le
  site (un lien) ajoute sa carte ;
- un remplacement dont l'adresse est celle de l'entrée d'avant (ou d'après) est **un déplacement** : le Précédent de
  l'onglet a fait reculer le site (mesuré : `auto_subframe`, sans `forward_back`) ; la pile le suit ;
- une page ajoutée qui est exactement l'entrée suivante y **avance** (les suivantes gardées) : revenir sur une page qui
  se redirige par script (Chrome l'empile, mesuré) ne fait pas perdre la page d'après.

**Sans le suivi**, aucun événement : la pile ne garde que les adresses ouvertes par l'application ; un lien suivi dans le
site n'y est pas, Précédent revient à l'adresse ouverte avant (dit par la spécification).

**Un défaut d'avant, inchangé** (mesuré) : un lien suivi dans le site ajoute une entrée à l'historique **de l'onglet**
(on n'y peut rien : c'est la navigation du site). Le Précédent de l'onglet fait alors reculer le site (la pile suit) ;
et quand le cadre est recréé (une autre adresse), ces entrées restent dans l'onglet sans plus mener nulle part : son
Précédent semble ne rien faire autant de fois.

**Raccourcis** : Alt+← et Alt+→ dans le Navigateur (`keydown` sur sa racine, `preventDefault`), hors du champ
d'adresse (macOS y déplace le curseur mot par mot) ; le site, d'une autre origine, garde ses touches. Sans eux,
Alt+← dans le panneau fait reculer l'onglet entier (le raccourci du navigateur). Les boutons grisés le sont par
`aria-disabled` (gardés dans l'ordre du clavier) : arrivé au bout, le focus reste sur le bouton, et le raccourci suivant
n'échappe pas au Navigateur.

**Validé par l'utilisateur (2026-12-02)** : la pile vit avec l'application (gardée dans sa mémoire comme la dernière
adresse, retrouvée au panneau rouvert, effacée à la fermeture manuelle ou automatique) ; les raccourcis Alt+← / Alt+→.
