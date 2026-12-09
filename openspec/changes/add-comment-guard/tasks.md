## 1. Spec

- [x] 1.1 [spec] `code-architecture` : « Des commentaires sans histoire »

## 2. Garde-fou

- [x] 2.1 [tools] `tools/check-comments.mjs` et `tools/comments.mjs` (lecture des commentaires, règles), son test
  `tools/comments.test.mjs`, branchés sur le `lint` de chaque paquet et sur `lint:tools`
- [x] 2.2 Les commentaires fautifs réécrits pour décrire le code, sans changer son comportement

## 3. Docs et vérification

- [x] 3.1 [docs] `CLAUDE.md` (règle 10), `ARCHITECTURE.md`
- [x] 3.2 `lint` de chaque paquet, `pnpm lint:tools`, `pnpm test:tools`
