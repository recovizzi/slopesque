## Context

Le panneau est une page de l'extension (`app/index.html?embed`) dans un cadre posé par un script de contenu
(`panel-core.js`, monde isolé) dans un hôte `<slp-panel>` à racine fantôme fermée. Le fermer retirait l'hôte : tout ce
qu'il contient meurt, dont le cadre du Navigateur et son média. Le lecteur du son (`add-sound-player`) sait déjà, dans
l'app, quelles sources existent et si elles jouent (`features/sound/store.ts`) ; depuis SON-004, une source part dès
que sa page change ou qu'il n'y a plus rien à reprendre.

## Goals / Non-Goals

- Buts : fermer le panneau sans perdre un média en cours ni sa position ; réouverture instantanée et identique ; rien à
  l'écran ni au clavier pendant qu'il est caché ; caché = fermé pour le salon ; un signal sur l'icône ; aucune
  permission.
- Hors buts : survivre à un changement de page de l'onglet hôte (le monde du script de contenu meurt avec le
  document) ; une mini-barre (refusée par l'utilisateur) ; garder le panneau sans source.

## Decisions

### 1. Cacher l'hôte (`display: none`) au lieu de le retirer

Mesuré dans l'essai (`keepalive-spike/README.txt`, journaux `chromium-headless.log`, `chromium-headed.log`,
`firefox-proxy.log`) : l'hôte en `display: none !important` (et `frame.blur()`), l'audio et une vidéo non muette
avancent à ×1 sous Chrome et Firefox, les minuteurs tournent, `requestAnimationFrame` s'arrête (aucun rendu), rien ne se
recharge (même état JS, même saisie, même position) ; la réouverture est instantanée. Seul `display: none` rend le
clavier à la page : `visibility: hidden`, `inert`, hors écran, `clip`, `content-visibility` laissent les touches aller
au site caché. Les clics traversent. `visibilityState` reste `visible` dans les cadres : l'app ne peut pas le voir,
le panneau doit le lui dire (décision 4).

**Écartés** : un document hors écran ou une autre fenêtre (déplacer un `<iframe>` le recharge) ; garder l'hôte visible
mais minuscule (le clavier reste pris, Chrome met en pause une vidéo muette hors écran).

### 2. La règle, pure et partagée (`panelLife`, `@slopesque/shared/panel-wire`)

Trois vies : `open` (montré), `kept` (caché, gardé par le son), `closed` (déchargé : la fin, une ouverture suivante crée
un panneau neuf). Ce que tient le lecteur, dit par l'app : `playing` (une source joue et fait du son), `held` (seulement
des sources en pause, finies ou muettes), `none`.

| Événement | `none` | `held` | `playing` |
|---|---|---|---|
| fermer (`open`) | `closed` | `kept`, compte de 10 min | `kept`, sans limite |
| caché, le lecteur passe à… | `closed` aussitôt | compte de 10 min (neuf s'il n'y en avait pas) | compte arrêté |
| fin du compte | — | `closed` | — |
| ouvrir (`kept`) | `open`, compte arrêté | | |

Sans import (le script de contenu l'embarque seul, comme `media-wire.ts`), ses minuteurs injectés : les tests unitaires
avancent le temps à la main. Le délai est lu au début de chaque compte. **Écarté** : la règle dans l'app (le cadre
caché d'un onglet en arrière-plan voit ses minuteurs ralentis comme le script de contenu, et il faudrait qu'il
demande sa propre fin) ; la règle dans `panel-core.js` sans test.

### 3. L'app → le panneau : `postMessage` au parent, vérifié par sa source

`{ scd: 'media', media }` à chaque changement de ce que tient le lecteur (`features/sound/keep-alive.ts`), comme
`{ scd: 'close' }` : le panneau ne le prend que si `event.source` est son cadre (une page ne peut pas écrire en son nom),
et dans l'ordre avec la fermeture (une pause puis ✕ arrivent dans cet ordre). La page hôte peut lire ces trois mots (elle
voit déjà `close`) : elle apprend seulement que Slopesque joue quelque chose. **Écarté** : `tabs.sendMessage` (un autre
canal, sans ordre garanti avec `close`).

### 4. Le panneau → l'app et le service worker : la messagerie de l'extension

`runtime.sendMessage({ type: 'slp-panel', panel, kept })` à chaque passage caché ↔ montré (et au déchargement d'un
panneau caché). Aucune page ne peut l'écrire. L'app ne garde que le message de **son** panneau : l'identifiant aléatoire
que le panneau a mis dans l'adresse de son cadre (`&panel=`), venu d'un script de contenu de l'extension
(`sender.tab`). Le service worker prend l'onglet de l'expéditeur pour l'icône. **Écartés** : `postMessage` vers le
cadre (la page peut écrire au cadre : un faux « montré » marquerait des messages comme vus) ; `tabs.getCurrent` dans le
cadre (incertain sous Firefox dans un cadre).

### 5. Caché = fermé pour le salon

`lib/panel-shown.ts` : `away()` = onglet caché **ou** panneau caché. La bulle de l'icône : `useIconSeen` n'écrit plus le
dernier message vu (le service worker compte comme panneau fermé) ; la connexion suit la règle de l'onglet caché
(`main.tsx` : lâchée après 30 s, reprise avec l'état complet quand il revient) ; la présence suit le serveur (absent
15 s sans connexion). Les applications restent montées (la déconnexion garde le salon en mémoire : rien ne démonte le
Navigateur).

### 6. La note sur l'icône (`kept-icon.js`)

`action.setIcon({ tabId, imageData })`, l'icône du manifeste redessinée à 16 et 32 px dans une `OffscreenCanvas`
(service worker de Chrome, page d'arrière-plan de Firefox) : un disque d'encre en haut à gauche, une croche blanche,
détaché par un liseré transparent ; `setTitle` le dit. Remise : `setIcon({ tabId, path })` et `setTitle` avec les
valeurs du manifeste. Un onglet qui change de page perd son panneau et le navigateur remet de lui-même ses valeurs par
onglet. La bulle des non lus reste la bulle native (« Aucune icône dessinée » d'`add-unread-badge` vise la bulle, qui
ne change pas). Les demandes sont faites dans l'ordre (caché puis montré aussitôt finit montré). Aucune permission :
`action` et la messagerie n'en demandent pas.

### 7. Tester sans attendre 10 minutes, sans porte dérobée publiée

Tests unitaires : les minuteurs injectés (décision 2). e2e : une build de développement (`pnpm build`) lit
`slp-dev-keep-ms` dans `chrome.storage.local` à chaque ouverture ; le drapeau `__SLP_DEV__` (esbuild `define`, faux pour
`SLOPESQUE_RELEASE=1`) et `minifySyntax` retirent la branche et la clé de la version publiée (vérifié dans
`dist/extension/panel.js`). **Écartés** : l'horloge de Playwright (elle ne touche que le monde de la page, pas le monde
isolé du script de contenu) ; une vraie attente de 10 min.

### 8. Limites

- Changer de page dans l'onglet hôte décharge le panneau, caché ou non.
- Firefox met en pause une vidéo **muette en autoplay** sous `display: none` (elle reprend à la réouverture) ; Chrome
  pas. Une vidéo muette ne garde de toute façon le panneau que 10 min (décision 2).
- Un onglet en arrière-plan ralentit les minuteurs : le déchargement peut venir jusqu'à une minute plus tard.
- Un panneau caché garde sa mémoire et le travail du site (le choix de l'utilisateur : garder la progression).
- Une page qui retire elle-même l'hôte : le panneau l'oublie (comme avant), l'icône est remise.
- À vérifier à la main : un vrai Chrome (YouTube) et Firefox 148.
