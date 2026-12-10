## ADDED Requirements

### Requirement: Les fonctionnalités de l'interface ne s'importent que par leur surface
Côté interface, une fonctionnalité (`apps/web/src/features/<f>/`) SHALL n'importer une autre fonctionnalité que par ses
fichiers de premier niveau (`features/<f>/open.ts`, `api.ts`, `store.ts`…), qui forment sa surface publique, et MUST
n'importer aucun fichier d'un de ses sous-dossiers. Les cibles qu'un contrôle plus précis gouverne déjà — le mode
applications, le Texte riche, la table de cartes, l'éditeur du Dessin et les dossiers de son application importés par
leur entrée — restent à ce contrôle, et un test peut atteindre l'intérieur. Une paire qui déroge SHALL être une exception
nommée (`CROSS_IMPORTS` de `apps/web/scripts/source-allowlist.mjs`) avec sa raison en une ligne ; la liste ne fait que
rétrécir : une exception qu'aucun import n'utilise plus MUST faire échouer le contrôle. Le contrôle 18 de
`apps/web/scripts/check-source.mjs` (`feature-imports.mjs`) le vérifie.

De même, une feuille de style d'une fonctionnalité MUST ne styler aucune classe qu'une autre partie de l'application
pose (une autre fonctionnalité, la coque), hors les modificateurs d'état `is-*` et les exceptions nommées de
`CROSS_FEATURE` : le contrôle 10 (`library-rules.mjs`) le vérifie.

#### Scenario: Un import dans le sous-dossier d'une autre fonctionnalité
- **WHEN** un fichier de `features/a/` importe `features/b/inner/thing`, hors exception nommée
- **THEN** `pnpm --filter @slopesque/web lint` échoue en nommant le fichier, la ligne et le sous-dossier

#### Scenario: Un import de la surface d'une autre fonctionnalité
- **WHEN** un fichier de `features/a/` importe `features/b/api`
- **THEN** le contrôle l'accepte

#### Scenario: Une exception devenue inutile
- **WHEN** plus aucun import n'utilise la paire `features/a` → `features/b/inner` de `CROSS_IMPORTS`
- **THEN** le lint échoue et demande de la retirer

#### Scenario: Une feuille re-style la classe d'une autre fonctionnalité
- **WHEN** la feuille de `features/b/` style `.a-face`, classe que `features/a/` pose et style
- **THEN** le lint échoue en nommant la feuille, la ligne et la fonctionnalité qui pose la classe

### Requirement: Aucune règle de style pour une classe que personne ne pose
Côté interface, chaque classe qu'une feuille de style (`apps/web/src/**/*.css`) sélectionne SHALL être écrite par une
source de l'application (un mot d'une chaîne ou d'un gabarit d'un fichier `.ts`/`.tsx` hors test ; un préfixe de gabarit
terminé par « - », comme `is-${x}`, écrit toutes les classes de ce préfixe). Une classe qu'une bibliothèque pose dans le
DOM ou qu'un gabarit construit sans tiret SHALL être une exception nommée (`ORPHAN_CLASSES` de
`apps/web/scripts/source-allowlist.mjs`) avec sa raison en une ligne. Le contrôle 19 de `check-source.mjs`
(`orphan-classes.mjs`) le vérifie : un renommage de classe qui oublie un sélecteur fait échouer le lint.

#### Scenario: Un renommage oublie un sélecteur
- **WHEN** une feuille sélectionne `.disk-seat.col-band` alors que le code ne pose plus que `disk-col-band`
- **THEN** `pnpm --filter @slopesque/web lint` échoue en nommant la feuille, la ligne et la classe `col-band`
