# Note pour la relecture de l'extension (AMO, Chrome Web Store)

Ce que la relecture d'une boutique peut demander, et la réponse. Les sources sont envoyées avec chaque `.xpi` (job
Release : `git archive` de l'étiquette, `web-ext sign --upload-source-code`).

## `'wasm-unsafe-eval'` dans la CSP des pages de l'extension

```
script-src 'self' 'wasm-unsafe-eval'; object-src 'self'
```

(`tools/manifest.mjs`, `EXTENSION_CSP` ; la même en développement et en publication, vérifiée par
`test/manifest.test.js`.)

- **Pourquoi** : Ma Petite Histoire (l'application des livres illustrés) compresse en MP3, dans le panneau, les sons
  qu'un joueur importe dans son livre. L'encodeur est LAME compilé en WebAssembly ; compiler un module WebAssembly
  demande `'wasm-unsafe-eval'` sous Manifest V3.
- **Jamais `'unsafe-eval'`** : aucun `eval`, aucun `new Function` n'est permis ; `'wasm-unsafe-eval'` ne permet que
  `WebAssembly.compile` / `instantiate`.
- **Un seul module** : `lame/mp3.wasm`, chargé seulement par le worker de l'encodeur, quand un son est importé. Le
  build de l'extension (`tools/build.mjs`) échoue si un autre `.wasm` apparaît, ou si `lame/COPYING.txt` manque à
  côté.
- **Provenance** : LAME 3.100 (LGPL 2 ou suivante), non modifié, compilé par Emscripten ; fichier copié tel quel du
  paquet npm `wasm-media-encoders` 0.7.0 (`wasm/mp3.wasm`, enveloppe JavaScript sous licence MIT). Empreinte, sources
  et reconstruction : `apps/web/src/features/book/sound/lame/README.md` ; le test `sound/mp3.test.ts`, à côté de
  `lame/`, vérifie que le fichier copié est celui du paquet.
- **Licence** : le `.wasm` est un fichier séparé et remplaçable, sa licence (`lame/COPYING.txt`) livrée à côté.

## Texte pour « Notes to reviewer »

> The extension pages' CSP adds `'wasm-unsafe-eval'` (never `'unsafe-eval'`) for one WebAssembly module,
> `lame/mp3.wasm`: the LAME 3.100 MP3 encoder (LGPL-2.0-or-later, unmodified), used to compress the sounds a user
> imports into a picture book, locally, in a worker. The file is copied unchanged from the npm package
> `wasm-media-encoders` 0.7.0 (`wasm/mp3.wasm`; build sources: https://github.com/arseneyr/wasm-media-encoders, tag
> v0.7.0; LAME sources: https://lame.sourceforge.io/). Its licence ships beside it (`lame/COPYING.txt`). Provenance
> and SHA-256: `apps/web/src/features/book/sound/lame/README.md` in the uploaded sources.
