# Polices fournies

Les seize polices de l'outil Texte du Dessin, du menu « Police » du Texte riche et des livres (openspec
`add-draw-app` ; les six dernières, lisibles pour les enfants : `add-book-app`), copiées telles quelles des paquets npm de
Fontsource (sous-ensemble `latin` : U+0000-00FF, Œ œ, €, ponctuation ; woff2), chacune dans son dossier avec sa
licence. Le build les range dans `fonts/<clé>/` (vite.config.ts). Déclarées par `families.ts`, chargées par `load.ts`,
importées par leur entrée `index.ts` seulement (`scripts/draw-boundaries.mjs`).

| Dossier     | Famille               | Paquet                                        | Fichiers         | Licence    |
| ----------- | --------------------- | --------------------------------------------- | ---------------- | ---------- |
| `caveat/`   | Caveat                | `@fontsource-variable/caveat` 5.3.0           | variable 400–700 | OFL 1.1    |
| `patrick/`  | Patrick Hand          | `@fontsource/patrick-hand` 5.3.0              | 400              | OFL 1.1    |
| `pacifico/` | Pacifico              | `@fontsource/pacifico` 5.3.0                  | 400              | OFL 1.1    |
| `marker/`   | Permanent Marker      | `@fontsource/permanent-marker` 5.3.0          | 400              | Apache 2.0 |
| `inter/`    | Inter                 | `@fontsource/inter` 5.3.0                     | 400, 700         | OFL 1.1    |
| `lora/`     | Lora                  | `@fontsource-variable/lora` 5.3.0             | variable 400–700 | OFL 1.1    |
| `playfair/` | Playfair Display      | `@fontsource-variable/playfair-display` 5.3.0 | variable 400–900 | OFL 1.1    |
| `bebas/`    | Bebas Neue            | `@fontsource/bebas-neue` 5.3.0                | 400              | OFL 1.1    |
| `fredoka/`  | Fredoka               | `@fontsource-variable/fredoka` 5.3.0          | variable 300–700 | OFL 1.1    |
| `mono/`     | JetBrains Mono        | `@fontsource-variable/jetbrains-mono` 5.3.0   | variable 100–800 | OFL 1.1    |
| `andika/`   | Andika                | `@fontsource/andika` 5.3.1                    | 400, 700         | OFL 1.1    |
| `atkinson/` | Atkinson Hyperlegible | `@fontsource/atkinson-hyperlegible` 5.3.1     | 400, 700         | OFL 1.1    |
| `lexend/`   | Lexend                | `@fontsource/lexend` 5.3.1                    | 400, 700         | OFL 1.1    |
| `nunito/`   | Nunito                | `@fontsource/nunito` 5.3.1                    | 400, 700         | OFL 1.1    |
| `baloo/`    | Baloo 2               | `@fontsource-variable/baloo-2` 5.3.1          | variable 400–800 | OFL 1.1    |
| `playpen/`  | Playpen Sans          | `@fontsource/playpen-sans` 5.3.1              | 400, 700         | OFL 1.1    |

Au total ≈ 683 Ko de woff2 (Playpen Sans, riche en variantes de glyphes, en pèse 159). Pour chaque famille, le
plus léger entre les fichiers statiques 400 + 700 et le fichier
variable. Pas de fichier italique : le navigateur penche le texte lui-même.
