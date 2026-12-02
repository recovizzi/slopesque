## 1. Spécification

- [x] 1.1 [spec] `browser-app` ; retrait de `web-integration` ; `personal-apps`, `chat-activity`, `game-panels`,
      `external-services` ; mentions corrigées sur place ; décisions dans `design.md`

## 2. Retrait de Low Tide

- [x] 2.1 [shared] Retirer le choix `lowtide`, `ACTIVITY_NAMES.lowtide`, `RoomState.web`, l'événement `web`,
      `protocol/web.ts` (`web:set`) ; instantanés mis à jour exprès
- [x] 2.2 [server] `activities/web/` supprimé ; migration `0010_remove_lowtide_activity` (salon sur Low Tide → Chat,
      `rules.web` retiré) et son test ; tests du cœur sans Low Tide
- [x] 2.3 [web] `features/web/` supprimé ; la scène, l'onglet Partie, la tuile « Jeux web », `/activity`, le store,
      le kit ; l'exception `DOM_BUILD` de la page lue par `DOMParser`
- [x] 2.4 [e2e] `run` sans Low Tide (`lowtide-effects` → `effects`, `web-down` supprimé)
- [x] 2.5 [docs] `CLAUDE.md`, `README.md`, `ARCHITECTURE.md`, `openspec/config.yaml`

## 3. Le Navigateur

- [ ] 3.1 [extension] `optional_permissions: ['webNavigation']` (Chrome, Firefox)
- [ ] 3.2 [web] `lib/address.ts` (adresse ou non, schéma, hôte) et ses tests
- [ ] 3.3 [web] Le suivi (`features/browser/tracking.ts` : permission, onglet, cadre suivi, erreurs) et ses tests
- [ ] 3.4 [web] L'application : barre, pastille, champ et suggestions, signets, Recharger, Partager, fond par défaut,
      erreurs, note du suivi refusé ; registre : prête ; tests de composant
- [ ] 3.5 [web] `design/` : `RichText` `onLink`, `FloatingMenu`, `Floating` `fit` (kit, tests) ; le menu des liens du
      chat et l'ouverture dans le Navigateur

## 4. Vérification

- [ ] 4.1 [e2e] `run/browser.mjs` : ouvrir, pastilles, signets (Tab remplit, Entrée non), partage, refus du cadre,
      texte qui n'est pas une adresse, le menu d'un lien du chat ; captures
- [ ] 4.2 [check] `openspec validate add-browser-app --strict`, `pnpm check`, `pnpm build`, les suites `run`,
      `polls`, `cards`
