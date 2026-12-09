## ADDED Requirements

### Requirement: Des commentaires sans histoire
Un commentaire du code SHALL décrire le code tel qu'il est, jamais comment il l'est devenu : l'histoire vit dans git,
dans `openspec/` et dans le backlog. Aucun commentaire d'un fichier source (`ts`, `tsx`, `js`, `mjs`, `css`…) MUST
contenir un identifiant de tâche (`APPS-004`, `SON-003`…) ou de la passe qualité (`A4-n`), « round N » ou « wave N »
(hors des jeux de cartes, où une manche est une règle), « jalon », le nom du dépôt de la maquette
(`semicirculardisk`, `@scd/`), un en-tête « Moved from <fichier> », ni une date `AAAA-MM-JJ` (hors des mesures de duel
des robots, `packages/engines/tools/`). `tools/check-comments.mjs`, lancé par le `lint` de chaque paquet et par
`pnpm lint:tools`, le vérifie ; il ne lit que les commentaires, jamais une chaîne ni du code. Un nom de changement
`openspec` cité comme source d'une règle n'est pas de l'histoire. Une vraie exception se nomme dans le script, avec son
fichier et sa raison.

#### Scenario: Un identifiant de tâche dans un commentaire
- **WHEN** un commentaire écrit `// see APPS-004` ou `// fixed in A4-236`
- **THEN** `pnpm lint` du paquet échoue en nommant le fichier, la ligne et la règle

#### Scenario: Un identifiant dans une chaîne
- **WHEN** une chaîne ou une ligne de code contient `APPS-001`
- **THEN** le garde-fou ne dit rien : il ne lit que les commentaires

#### Scenario: Une source de règle citée
- **WHEN** un commentaire écrit `(openspec add-personal-apps, « API des applications »)`
- **THEN** le garde-fou l'accepte
