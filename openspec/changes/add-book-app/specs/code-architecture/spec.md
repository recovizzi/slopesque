## ADDED Requirements

### Requirement: Paquets et frontières de Ma Petite Histoire
Ma Petite Histoire SHALL ajouter deux paquets : `packages/book` (le modèle pur du livre : schémas zod, invariants,
millimètres et pixels, repères, contrôle d'impression, frise et file des sons, règles du nom d'adresse, gabarit de la page
du livre, EPUB, écrivain PDF, `.mph` ; ni DOM, ni React, ni three ; il dépend de `packages/draw`, `packages/shared` et
zod) et `packages/book-reader` (le moteur 3D et le lecteur, sorties ESM et IIFE ; three seulement, ni React, ni zod, ni
`packages/draw`, des types de `packages/book` seulement). Un script `apps/web/scripts/book-boundaries.mjs`, lancé par le
`lint` et testé, MUST vérifier : three et ses modules seulement dans `packages/book-reader` ; le moteur importé
seulement par `features/book/preview/` (à la demande), `features/book/export/` (le lecteur en texte) et
`features/book/lab/` ; la capture d'un rendu DOM seulement dans `features/book/raster/` ; l'hôte des éditeurs
(`features/book/page/`) n'importe ni l'aperçu, ni les exports, ni la publication, ni le stockage ; `storage/`, `export/`
et `publish/` importés seulement par leur `index.ts` ; le zip seulement dans `storage/`, `export/` et l'écrivain de zip partagé `lib/zip.ts` ; l'encodeur audio
seulement dans `features/book/sound/`. Les scripts existants MUST s'étendre : l'éditeur du Texte riche n'importe jamais
`features/book` ; `features/book` est gouverné par la règle des surfaces des fonctionnalités et n'entre dans les éditeurs
que par leurs entrées. Le morceau du moteur MUST rester sous un budget de poids vérifié par le `lint` (≈ 250 Ko gzip) et
le morceau d'entrée du panneau inchangé. Les gabarits HTML et XHTML produits par `packages/book` sont des formats de
fichier, échappés et testés, hors de la règle « pas de HTML texte » de l'interface. Les **polices fournies** (les seize
du Dessin, du Texte riche et du livre : fichiers, licences, familles, chargement) MUST vivre dans **leur propre dossier
partagé** `apps/web/src/fonts/`, hors de l'éditeur du Dessin (décision 101 i) : on n'y entre que par son entrée
(`fonts/index.ts`), et il n'importe ni une fonctionnalité ni la coque ; `draw-boundaries` le vérifie.
Spec : D-12, T-104, T-107, T-123, T-127, §6.2.

#### Scenario: three dans l'atelier
- **WHEN** un fichier de `features/book/studio/` importe `three`
- **THEN** `pnpm --filter @slopesque/web lint` échoue et nomme le fichier et la règle

#### Scenario: Une police prise hors de son entrée
- **WHEN** un fichier de `features/book/` importe `fonts/load` au lieu de `fonts`
- **THEN** `pnpm --filter @slopesque/web lint` échoue et nomme le fichier et l'entrée des polices

#### Scenario: Le moteur au démarrage
- **WHEN** on construit l'extension
- **THEN** le morceau d'entrée du panneau ne contient rien de Ma Petite Histoire, et le morceau du moteur tient dans
  son budget
