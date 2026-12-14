# LAME, l'encodeur MP3 des sons des livres

Ma Petite Histoire compresse chaque son importé en MP3 **dans le panneau** (openspec `add-book-app`, design.md § 11 ;
spec T-270, T-279). L'encodeur est **LAME 3.100**, compilé en WebAssembly. C'est la seule exception LGPL du panneau :
un fichier `.wasm` **séparé et remplaçable**, chargé seulement par le worker de l'encodeur (`../encode.worker.ts`), à
l'import d'un son.

| Fichier       | Ce que c'est                                                                         | Licence            |
| ------------- | ------------------------------------------------------------------------------------ | ------------------ |
| `mp3.wasm`    | LAME 3.100 compilé par Emscripten, copié tel quel du paquet npm `wasm-media-encoders` 0.7.0 (`wasm/mp3.wasm`) | LGPL 2 ou suivante |
| `COPYING.txt` | le texte de la licence de LAME (GNU Library General Public License, version 2)       | —                  |

- Empreinte SHA-256 de `mp3.wasm` : `85e81719250b9a667b1258143f689dda70e3e57a7e7c29ab0b4cef65c8f6eb9a` (le test
  `../mp3.test.ts` vérifie qu'elle reste celle du paquet installé : l'enveloppe JavaScript, MIT, refuse un `.wasm`
  d'une autre version).
- Sources de LAME : <https://lame.sourceforge.io/> (`lame-3.100.tar.gz`), non modifiées.
- Sources de la compilation (Makefile, pont C, options Emscripten) : <https://github.com/arseneyr/wasm-media-encoders>,
  étiquette `v0.7.0` ; `make` y reconstruit `wasm/mp3.wasm`.
- Le build range ces fichiers dans `lame/` (vite.config.ts) : `lame/mp3.wasm` et `lame/COPYING.txt` dans l'extension.
- Remplacer l'encodeur : mettre à jour `wasm-media-encoders`, recopier son `wasm/mp3.wasm` ici et l'empreinte
  ci-dessus. La note pour la relecture des boutiques : `apps/extension/AMO-REVIEW.md`.
