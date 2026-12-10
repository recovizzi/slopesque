## 1. Spec

- [x] 1.1 [spec] `platform-architecture` : « Les fonctionnalités de l'interface ne s'importent que par leur surface »

## 2. Garde-fous

- [x] 2.1 [web] Contrôle 18 : `scripts/feature-imports.mjs` et son test ; les paires qui subsistent en `CROSS_IMPORTS`
- [x] 2.2 [web] Une feuille qui re-style la classe d'une autre fonctionnalité : déjà refusée par `CROSS_FEATURE`
  (`library-rules.mjs`) ; un test l'épingle
- [x] 2.3 [spec] `platform-architecture` : « Aucune règle de style pour une classe que personne ne pose »
- [x] 2.4 [web] Contrôle 19 : `scripts/orphan-classes.mjs` et son test ; les exceptions en `ORPHAN_CLASSES`

## 3. Docs

- [x] 3.1 [docs] `ARCHITECTURE.md` (les règles de l'interface) et `CLAUDE.md` (la ligne `apps/web`)
