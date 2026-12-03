## Why

Fermer le panneau (✕, Échap, icône, raccourci, ou la fermeture venue d'un autre onglet en mode « toutes les pages »)
retire tout son hôte de la page (`panel-core.js`, `host.remove()`) : l'app, ses applications et le cadre du Navigateur
sont détruits, une vidéo s'arrête et perd sa progression. L'utilisateur (tâche SON-003, 2026-12-03) : « la page de
navigation est déchargée et coupée lorsqu'on masque l'extension […] cela décharge la page et la coupe ce qui fait
perdre la progression ». La recherche (essai `keepalive-spike/`, Chrome for Testing 151 avec une vraie extension MV3,
Firefox en substitut) dit que c'est possible pour la fermeture du panneau, pas pour un changement de page de l'onglet.

## Décisions de l'utilisateur (2026-12-03)

- **Toute source** du lecteur du son garde le panneau (pas seulement le Navigateur).
- Caché = **invisible** (pas de mini-barre). Il ne reste caché que tant qu'une source est dans le lecteur ; sinon il
  est déchargé.
- **La règle des 10 minutes** : « tant qu'un média existe et est dans le lecteur, la règle des 10 min compte ». Une
  source en lecture garde le panneau caché sans limite ; plus rien en lecture mais une source encore dans le lecteur
  (en pause) : gardé **10 min**, puis vraiment fermé ; le compte repart si une source rejoue. Plus aucune source
  (Navigateur fermé, page changée et sa source partie) : une fermeture comme aujourd'hui, déchargé. Fermer quand tout
  est en pause cache donc le panneau 10 min pour garder la progression ; fermer sans source le ferme aussitôt.
- **Icône** : tant que le panneau est gardé par le son, une **note de musique dans le coin haut gauche de l'icône** de
  l'extension (la bulle des non lus garde son coin, en bas à droite) ; l'infobulle le dit aussi.
- **Présence** : comme à la normale (comme un panneau fermé : absent).
- Pour vraiment couper : **fermer la source** (fermer le Navigateur), puis le panneau ; la pause seule le garde 10 min.
  La commande « Couper le son de Slopesque » coupe toujours sans rouvrir.
- Mode « toutes les pages » : une fermeture venue d'un autre onglet suit la même règle dans chaque onglet.

## What Changes

- **Extension** (`panel-core.js`) : fermer cache l'hôte (`display: none !important`, le focus rendu à la page) au lieu
  de le retirer tant que l'app dit que son lecteur tient une source ; la règle (`panelLife`) décide quand le décharger ;
  ouvrir un panneau caché (icône, raccourci, ouverture d'un autre onglet) le montre tel qu'il était. Le panneau dit
  « caché » ou « montré » à l'app et au service worker par la messagerie de l'extension.
- **Service worker** (`kept-icon.js`) : la note dessinée sur l'icône de l'onglet (`action.setIcon` en `imageData`, 16
  et 32 px) et l'infobulle, remises à l'origine quand le panneau est montré ou déchargé.
- **Partagé** (`@slopesque/shared/panel-wire`, sans dépendance) : les messages et la règle, pure, ses minuteurs
  injectés (testée sans attendre 10 min).
- **Interface** : l'app dit au panneau ce que tient son lecteur (`features/sound/keep-alive.ts`) ; caché, elle vaut
  fermée (`lib/panel-shown.ts`) : plus de « vu » pour la bulle de l'icône, la connexion lâchée après 30 s comme dans un
  onglet caché, la présence suit.
- **Build** : un drapeau de développement (`__SLP_DEV__`) pour le délai raccourci des e2e, absent de la version publiée.

## Impact

- Specs : `panel-persistence` (le panneau gardé par le son, caché = fermé, toutes les pages) ; `sound` (ce que le
  lecteur tient) ; `extension-shell` (la note sur l'icône, aucune permission).
- Code : `apps/extension/src/` (`panel-core.js`, `kept-icon.js`, `background.js`, `globals.d.ts`),
  `apps/extension/tools/build.mjs` ; `packages/shared/src/panel-wire.ts` ; `apps/web/src/lib/panel-shown.ts`,
  `features/sound/keep-alive.ts`, `features/sound/setup.ts`, `app/hooks.ts`, `main.tsx` ; e2e `run/keepalive.mjs`,
  `run/sound-sources.mjs` (le panneau fermé pendant la lecture est désormais caché).
- Permissions et avertissements : **inchangés** (`action.setIcon`, `setTitle` et `runtime.sendMessage` n'en demandent
  aucune).

## Choix par défaut (à confirmer)

- « En lecture » (gardé sans limite) = une source **qui joue et fait du son** au niveau de la page ; une vidéo muette
  par son site, en pause ou finie compte comme « dans le lecteur » (10 min). Couper le son de Slopesque ne change rien
  (la source joue toujours).
- Les 10 min comptent **depuis la fermeture** (ou la dernière pause pendant que le panneau est caché) ; rien ne les
  montre ; un onglet en arrière-plan peut retarder le déchargement d'une minute au plus (minuteurs ralentis).
- La connexion du panneau caché suit la règle de l'onglet caché : lâchée après **30 s**, donc absent pour les autres
  **45 s** après la fermeture (30 s + la grâce de 15 s), au lieu de 15 s pour un panneau déchargé ; elle revient avec
  l'état complet à la réouverture.
- La note : un **disque d'encre** (`--ink`, #1c1b19) portant une croche blanche, ≈ 9 px sur 16, détaché de l'icône par
  un liseré transparent d'1 px ; l'infobulle « Slopesque — le son continue, panneau caché ».
- Mode « toutes les pages » : ouvrir dans un onglet montre aussi, tels qu'ils étaient, les panneaux cachés des autres
  onglets (ils suivent `slp-open` comme les autres).
