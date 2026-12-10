## Why

La passe qualité ARCH-004 (audit, entrées A4-173 et A4-174) relève deux défauts de frontière que le `lint` du web ne
mesure pas. D'abord, 132 imports relient des fonctionnalités entre elles, dont 21 vont chercher un fichier dans un
sous-dossier d'une autre (les fenêtres du champ du chat, le registre des lignes du chat, la demande du Dessin) : rien
n'empêche d'en ajouter. Ensuite, une feuille de style d'une fonctionnalité peut re-styler une classe qu'une autre
fonctionnalité pose et style.

## What Changes

- **Contrôle 18** (`apps/web/scripts/feature-imports.mjs`, testé) : une fonctionnalité n'importe une autre que par ses
  fichiers de premier niveau, jamais un fichier d'un sous-dossier. Les cibles qu'un contrôle plus précis gouverne déjà
  (le mode applications 13, le Texte riche 12, la table de cartes 15, l'éditeur du Dessin et les dossiers de son
  application 11) et les tests lui restent étrangers. Les 13 paires qui subsistent aujourd'hui sont des exceptions
  nommées (`CROSS_IMPORTS`, `source-allowlist.mjs`), une raison d'une ligne chacune ; une exception qu'aucun import
  n'utilise plus échoue.
- **Style d'une classe d'une autre fonctionnalité** : la mesure `CROSS_FEATURE` du contrôle 10 (`library-rules.mjs`) lit
  déjà les feuilles — une feuille d'une fonctionnalité qui style une classe posée par une autre partie de l'application
  est refusée, que celle-ci la style aussi ou non. Un test épingle ce cas ; aucune mesure n'est ajoutée.
- **Contrôle 19** (`apps/web/scripts/orphan-classes.mjs`, testé) : chaque classe qu'une feuille sélectionne est écrite
  par une source ; les exceptions (classe posée par une bibliothèque, gabarit sans tiret) sont nommées
  (`ORPHAN_CLASSES`). Il aurait refusé le sélecteur oublié du Demi-disque (`.disk-seat.col-band`).
- [docs] `ARCHITECTURE.md` et `CLAUDE.md`.

Rien ne change à l'écran, sur le fil ni dans les formats gardés.

## Capabilities

### Modified Capabilities
- `platform-architecture` : deux exigences ajoutées, « Les fonctionnalités de l'interface ne s'importent que par leur
  surface » et « Aucune règle de style pour une classe que personne ne pose ».

## Impact

- Code : `apps/web/scripts/` (`feature-imports.mjs`, son test, `check-source.mjs`, `source-allowlist.mjs`,
  `library-rules.test.mjs`).
- Docs : `ARCHITECTURE.md`, `CLAUDE.md`.
