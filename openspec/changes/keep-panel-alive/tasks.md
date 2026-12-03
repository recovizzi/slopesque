## 1. Spécification

- [x] 1.1 [spec] `panel-persistence`, `sound`, `extension-shell` ; décisions et preuves de l'essai dans `design.md`,
      choix par défaut dans `proposal.md` ; `openspec validate keep-panel-alive --strict`

## 2. La règle et l'extension

- [x] 2.1 [shared] `panel-wire.ts` (messages, `panelLife` aux minuteurs injectés, `KEEP_ALIVE_MS`) et ses tests
- [x] 2.2 [extension] `panel-core.js` : cacher au lieu de retirer, montrer à l'ouverture, le délai de développement
      (`__SLP_DEV__`, absent de la version publiée) ; `kept-icon.js` : la note et l'infobulle par onglet ; manifeste
      comparé avant/après (permissions inchangées)

## 3. L'app

- [x] 3.1 [web] `features/sound/keep-alive.ts` (ce que tient le lecteur, dit au panneau) ; `lib/panel-shown.ts` (caché
      = absent) ; `useIconSeen` et la règle des 30 s ; tests

## 4. Vérification

- [x] 4.1 [e2e] `run/keepalive.mjs` : caché en lecture, le média avance, clavier et clics à la page, la note, la bulle
      compte, absent pour A ; rouvert : même panneau, même média, note partie ; tout en pause : caché puis déchargé
      après le délai ; Navigateur fermé : déchargé aussitôt ; captures de l'icône (clair, sombre) et de la réouverture ;
      `run/sound-sources.mjs` suit la règle
- [x] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e
- [x] 4.3 [docs] ARCHITECTURE.md
- [ ] 4.4 [manuel] Un vrai Chrome (YouTube : fermer pendant la lecture, rouvrir ; la note sur l'icône), Firefox 148
