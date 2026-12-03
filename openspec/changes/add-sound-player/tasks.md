## 1. Spécification

- [x] 1.1 [spec] `sound` (nouvelle) ; `browser-app`, `personal-apps`, `extension-shell`, `ui-library` ; décisions dans
      `design.md` (verdict de la recherche, permissions, limites), choix par défaut dans `proposal.md`

## 2. Protocole et extension

- [x] 2.1 [shared] `media-wire.ts` (constantes sans zod : port, évènements, clé des réglages, bornes) ; `media.ts`
      (`mediaFrameMessage`, `mediaCommand`) et leurs tests
- [x] 2.2 [extension] `media-hook.js` (monde de la page) et `media-bridge.js` (monde isolé) ; `media-scripts.js` :
      enregistrés quand l'accès à tous les sites est donné, retirés quand il est repris ; la commande `mute-sound`
- [x] 2.3 [extension] `autoplay` sur le cadre du panneau ; Firefox 148 ; le build des deux scripts ; manifeste
      comparé avant/après (permissions inchangées)

## 3. Bibliothèque

- [x] 3.1 [web] `VolumeGauge`, `Equalizer` ; icônes `pause`, `playSm`, `volume`, `volumeLow`, `volumeOff` ; `?kit`
      et tests (molette, clavier, glissé, valeur rouge)

## 4. Le son dans le panneau

- [x] 4.1 [web] `lib/sound-output.ts` (gain perçu, `AudioContext` partagé) ; `media-wire.ts` (volume,
      coupure : `masterGain`, `toggleMute`, `withVolume`) ; `store.ts` (sources, 3 s, 20 s, la plus récente) et ses tests en temps simulé
- [x] 4.2 [web] `bridge.ts` (ports de l'onglet, validation, rattachement d'un cadre, gain poussé) ; le cadre du
      Navigateur nommé `slp:web` ; les réglages gardés (`slp-sound`) et suivis
- [x] 4.3 [web] `SoundSlot` (transition séquentielle), la pastille, « Ce qui joue », la jauge, le trait des 20 s, la
      touche M ; le haut-parleur de la bulle ; la section « Son de Slopesque » des paramètres

## 5. Vérification

- [x] 5.1 [e2e] `run/sound.mjs` : une page de test avec un son (aucun site extérieur) dans le Navigateur, l'accès
      accordé : apparition après 3 s (le titre d'abord), pause et lecture (lecteur, menu), volume par la jauge et la
      molette (le vrai volume du média), coupure (valeur rouge) et rétablissement, départ 20 s après la pause (le
      trait), haut-parleur de la bulle, paramètres, 360 px ; sans l'accès : aucun lecteur ; captures clair et sombre
- [x] 5.2 [check] `openspec validate add-sound-player --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e,
      `kit.mjs`
- [x] 5.3 [docs] ARCHITECTURE.md, CLAUDE.md
- [ ] 5.4 [manuel] Un vrai Chrome avec YouTube (reprise d'une vidéo partie seule), Firefox 148

## 6. Correctifs

- [x] 6.1 [extension, web, e2e] SON-004, sources fantômes : le panneau d'un autre onglet ne ferme plus le port d'un
      cadre (il fermait le canal pour tous) ; le dernier port d'un document prend sa source ; le crochet dit `null` quand
      plus rien ne peut jouer ni reprendre (média retiré, vidé, en échec) et la source part aussitôt ; `pagehide` ferme le
      port ; `run/sound-sources.mjs` (deux panneaux : autre page sans rechargement, média retiré, lien, Navigateur
      fermé, panneau fermé puis rouvert)
- [ ] 6.2 [manuel] SON-004 dans un vrai Chrome : YouTube dans le Navigateur, le panneau ouvert dans deux onglets ;
      changer de vidéo, aller à l'accueil, fermer le Navigateur, fermer et rouvrir le panneau
- [x] 6.3 [extension, web, e2e] SON-005, un son hors de la page qui démarre seul (Deezer : `new Audio()`, `autoplay`
      puis `src`, sans `play()`) : suivi dès `autoplay` (propriété, `setAttribute`, `toggleAttribute`) par son propre
      évènement `play` ; mis en pause par le site, il reste une source qu'on reprend (oublié vidé, fini sans boucle,
      au-delà de 4) ; le crochet en trois fichiers (`media-hook.js`, `media-elements.js`, `media-web-audio.js`) ;
      `encrypted-media` délégué par le cadre du panneau et celui du Navigateur (manifeste inchangé) ;
      `run/sound-off-page.mjs`
- [ ] 6.4 [manuel] SON-005 dans un vrai Chrome : Deezer sans compte (extrait de 30 s : lecteur, pause du site puis
      reprise) ; la page Widevine de dash.js (`reference.dashif.org/dash.js/latest/samples/drm/widevine.html`) joue
