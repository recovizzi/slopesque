## 1. Spécification

- [x] 1.1 [spec] Exigence « Barre de défilement de l'application » (`ui-library`)

## 2. Interface

- [x] 2.1 [web] `ScrollArea` : pouce saisi (capture du pointeur), page d'un appui sur la piste, molette sur la piste,
      bande du bord qui fait grossir le pouce (`data-grip`), sans transition sous `prefers-reduced-motion` ; `as`
      (`ul`, `ol`, `main`) ; tests (calcul du glissé, page, état) ; section du kit
- [x] 2.2 [web] Chaque zone qui défile en `ScrollArea` : chat, panneaux du chat, GIF, volets (`DrawerBody`), fenêtres
      (`Modal`), scène, page d'un salon fermé, volets des applications, lanceur, palmarès, joueurs, classement,
      crédit social, résultats d'une table, Roulette, intégration web, visionneuse, kit
- [x] 2.3 [web] Garde-fou `RAW_SCROLL` (`scripts/raw-scrolls.mjs`), exceptions nommées ; `ARCHITECTURE.md`

## 3. Vérification

- [x] 3.1 [e2e] `run` : saisir et glisser le pouce du chat, survol (le pouce grossit, rien ne bouge) ; captures
- [x] 3.2 [e2e] Suites `run`, `polls`, `cards`, `holdem`, `coinche` vertes
