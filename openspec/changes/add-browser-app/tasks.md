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

- [x] 3.1 [extension] `optional_permissions: ['webNavigation']` (Chrome, Firefox)
- [x] 3.2 [web] `lib/address.ts` (adresse ou non, schéma, hôte) et ses tests
- [x] 3.3 [web] Le suivi (`features/browser/tracking.ts` : permission, onglet, cadre suivi, erreurs) et ses tests
- [x] 3.4 [web] L'application : barre, pastille, champ et suggestions, signets, Recharger, Partager, fond par défaut,
      erreurs, note du suivi refusé ; registre : prête ; tests de composant
- [x] 3.5 [web] `design/` : `RichText` `onLink`, `FloatingMenu`, `Floating` `fit` (kit, tests) ; le menu des liens du
      chat et l'ouverture dans le Navigateur

## 4. Vérification

- [x] 4.1 [e2e] `run/browser.mjs` : ouvrir, pastilles, signets (Tab remplit, Entrée non), partage, refus du cadre,
      texte qui n'est pas une adresse, le menu d'un lien du chat ; captures
- [x] 4.2 [check] `openspec validate add-browser-app --strict`, `pnpm check`, `pnpm build`, les suites `run`,
      `polls`, `cards`

## 5. Finitions de la barre et de la vignette

- [x] 5.1 [spec] Pastille soudée au champ ; vignette flottante du suivi refusé (`browser-app`)
- [x] 5.2 [web] `design/` : `InputGroup` (préfixe soudé à un champ ; kit, test)
- [x] 5.3 [web] Navigateur : pastille en préfixe du champ ; vignette flottante, « Fermer » gardé en mémoire, Partager la rappelle
- [x] 5.4 [e2e] `run/browser.mjs` : pastille soudée, vignette, « Fermer », Partager ; captures
- [x] 5.5 [check] `openspec validate add-browser-app --strict`, `pnpm check`, `pnpm build`, la suite `run`

## 6. Retours d'usage (2026-12-02)

- [x] 6.1 [spec] Pastille cadenas seul (rouge ouvert pour http) ; signets gardés hors de la mémoire de l'application ;
      marque-page ; Recharger rétablit l'adresse ; le choix sur tous les liens web du chat
- [x] 6.2 [web] `design/` : icônes `unlock` et `bookmark` ; `InputGroup` ton `danger`
- [x] 6.3 [web] Signets : clé d'appareil propre (`slp-bookmarks:`), reprise unique ; Recharger ; marque-page ; pastille
- [x] 6.4 [web] Menu des liens sur la carte d'aperçu, la visionneuse
- [x] 6.5 [e2e] `run/browser.mjs` ; captures
- [x] 6.6 [check] `openspec validate --all --strict`, `pnpm check`, `pnpm build`, la suite `run`

## 7. Affichage forcé, recherche, http (2026-12-02)

- [x] 7.1 [spec] Affichage forcé adopté (décision 4 réécrite avec les mesures) ; l'accès à tous les sites à part du
      suivi, sa vignette (décision 12) ; « Afficher quand même » ; `http` → `https` d'abord (décision 13) ; recherche
      Google `igu=1` (décision 5)
- [x] 7.2 [extension] `declarativeNetRequestWithHostAccess` (sans avertissement), la règle d'un onglet fermé retirée
- [x] 7.3 [web] `bypass.ts` (la règle de session, l'accès demandé seul), `attempt.ts` (réouverture, repli `http`),
      `lib/address.ts` (recherche), la vignette de l'accès, « Afficher quand même » ; « Rester ouvert sur toutes les
      pages » désactivé garde l'accès ; tests
- [x] 7.4 [e2e] `run/browser.mjs` : recherche, `http` → `https`, repli et contenu mixte, vignette de l'accès, règle de
      session ; scripts `spike/` sur le réseau réel (hors des suites, au commit `0508ae0`), captures
- [x] 7.5 [check] `openspec validate add-browser-app --strict`, `pnpm check`, `pnpm build`, la suite `run`

## 8. Précédent et Suivant (2026-12-02)

- [x] 8.1 [spec] « Précédent et Suivant » (`browser-app`) ; la pile et le piège de l'historique de l'onglet, mesurés
      (décision 14) ; la mémoire `history` (décision 7) ; les connexions gardées dans Chrome (décision 4, observé par
      l'utilisateur)
- [x] 8.2 [web] `design/` : icônes `chevronLeft` et `chevronRight` ; `IconButton` grisé quand il est désactivé
      (`disabled`, `aria-disabled`) ; kit
- [x] 8.3 [web] `features/browser/history.ts` (la pile, pure) et ses tests ; le suivi transmet la transition
      (`manual_subframe` ajoute) ; les boutons, Alt+← / Alt+→ ; tests de composant
- [x] 8.4 [e2e] `run/browser.mjs` : A puis B, Précédent, Suivant, une nouvelle adresse efface Suivant, un lien du site
      empilé ; l'historique de l'onglet inchangé ; captures (clair, sombre, panneau étroit)
- [x] 8.5 [check] `openspec validate add-browser-app --strict`, `pnpm check`, `pnpm build`, la suite `run`

## 9. Plein écran (2026-12-02)

- [x] 9.1 [spec] « Plein écran » (`browser-app`) ; [extension] le cadre du panneau délègue le plein écran
      (`allow="clipboard-write; fullscreen"`, `panel-core.js`) ; [e2e] `run/chat-extras.mjs` (fait sur `main`)
