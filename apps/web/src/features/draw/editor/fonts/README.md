# Polices de Dessin

Les dix polices de l'outil Texte (openspec `add-draw-app`, design.md § 14), copiées telles quelles des paquets npm de
Fontsource (sous-ensemble `latin` : U+0000-00FF, Œ œ, €, ponctuation ; woff2), chacune dans son dossier avec sa
licence. Le build les range dans `fonts/<clé>/` (vite.config.ts). Déclarées par `families.ts`, chargées par `load.ts`.

| Dossier     | Famille          | Paquet                                        | Fichiers         | Licence    |
| ----------- | ---------------- | --------------------------------------------- | ---------------- | ---------- |
| `caveat/`   | Caveat           | `@fontsource-variable/caveat` 5.3.0           | variable 400–700 | OFL 1.1    |
| `patrick/`  | Patrick Hand     | `@fontsource/patrick-hand` 5.3.0              | 400              | OFL 1.1    |
| `pacifico/` | Pacifico         | `@fontsource/pacifico` 5.3.0                  | 400              | OFL 1.1    |
| `marker/`   | Permanent Marker | `@fontsource/permanent-marker` 5.3.0          | 400              | Apache 2.0 |
| `inter/`    | Inter            | `@fontsource/inter` 5.3.0                     | 400, 700         | OFL 1.1    |
| `lora/`     | Lora             | `@fontsource-variable/lora` 5.3.0             | variable 400–700 | OFL 1.1    |
| `playfair/` | Playfair Display | `@fontsource-variable/playfair-display` 5.3.0 | variable 400–900 | OFL 1.1    |
| `bebas/`    | Bebas Neue       | `@fontsource/bebas-neue` 5.3.0                | 400              | OFL 1.1    |
| `fredoka/`  | Fredoka          | `@fontsource-variable/fredoka` 5.3.0          | variable 300–700 | OFL 1.1    |
| `mono/`     | JetBrains Mono   | `@fontsource-variable/jetbrains-mono` 5.3.0   | variable 100–800 | OFL 1.1    |

Au total ≈ 369 Ko de woff2. Pour chaque famille, le plus léger entre les fichiers statiques 400 + 700 et le fichier
variable. Pas de fichier italique : le navigateur penche le texte lui-même.
