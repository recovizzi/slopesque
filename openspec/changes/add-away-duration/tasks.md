## 1. Règle

- [x] 1.1 `formatAway` (`lib/away.ts`) et ses tests, bornes comprises
- [x] 1.2 `Presence` s'en sert pour l'infobulle

## 2. Pseudo long

- [x] 2.1 `PlayerName` : le nom seul est coupé, les marques restent visibles
- [x] 2.2 Test e2e : pseudo de 20 « W », icône et infobulle visibles à 360 px et à la largeur habituelle

## 3. Vérification

- [x] 3.1 `pnpm check` et la suite e2e `run`

## 4. Retouches (2026-11-28)

- [x] 4.1 [spec] L'infobulle de la bibliothèque, au survol et au clavier, le même texte pour le lecteur d'écran
- [x] 4.2 [web] `Presence` : `HoverTip` (`data-tip`), une image nommée par sa durée, atteinte avec Tab ; kit, tests
- [x] 4.3 [e2e] `run/away.mjs` : la durée lue dans l'infobulle affichée, à 360 px et à la largeur habituelle
