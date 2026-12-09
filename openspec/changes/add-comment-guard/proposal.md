## Why

La passe qualité ARCH-004 (audit, entrée A4-186) a mesuré l'histoire dans les commentaires du code : identifiants de
tâches (`SON-00x`, `EXT-001`…), « jalon N », « round 2 », « Moved from », le nom du dépôt de la maquette, des dates de
revue. Un commentaire décrit le code tel qu'il est ; l'histoire vit dans git, dans `openspec/` et dans le backlog, et
elle périme (un identifiant de tâche ne dit plus rien une fois la tâche classée). Les zones de la passe ont nettoyé
leurs commentaires ; sans garde-fou, l'histoire y revient. L'exigence est posée en dernier, après ce nettoyage, comme
le garde-fou de taille des fichiers.

## What Changes

- **Un garde-fou étroit** : `tools/check-comments.mjs` (avec `tools/comments.mjs`, testé par `comments.test.mjs`),
  lancé comme `check-size.mjs` par le `lint` de chaque paquet et par `pnpm lint:tools`, lit les commentaires seuls
  (jamais une chaîne ni du code) et refuse : un identifiant de tâche (préfixes du backlog : `ADMIN`, `APPS`, `ARCH`,
  `CARTES`, `CHAT`, `DESIGN`, `DEV`, `EXT`, `JOUEURS`, `MEDIA`, `SON`, `TEST` suivis de trois chiffres) ou de la passe
  qualité (`A4-n`), « round N » / « wave N » hors des jeux de cartes (une manche y est une règle), « jalon »,
  `semicirculardisk` / `@scd/`, un en-tête « Moved from <fichier> », une date `AAAA-MM-JJ` hors des mesures de duel des
  robots (`packages/engines/tools/`). Une vraie exception se nomme dans le script, avec son fichier et sa raison.
- **Les commentaires fautifs réécrits** pour décrire le code (ou supprimés) ; aucun changement de comportement.
- [docs] `CLAUDE.md` (règle 10) et `ARCHITECTURE.md`.

Un nom de changement `openspec` cité comme source d'une règle (`openspec add-personal-apps, « API des applications »`)
n'est pas de l'histoire : il reste permis.

## Capabilities

### Modified Capabilities
- `code-architecture` : une exigence ajoutée, « Des commentaires sans histoire ».

## Impact

- Outils : `tools/check-comments.mjs`, `tools/comments.mjs`, `tools/comments.test.mjs` ; les scripts `lint` des
  paquets (`apps/*`, `packages/*`, `tests/e2e`) et `lint:tools` du `package.json` racine.
- Code : une poignée de commentaires reformulés (web, serveur, `shared`, e2e).
