## ADDED Requirements

### Requirement: Stockage illimité et téléchargements facultatifs
Le manifeste de l'extension SHALL demander `unlimitedStorage` (sans avertissement à l'installation ni à la mise à jour,
dans Chrome et Firefox) pour les livres de Ma Petite Histoire, et déclarer `downloads` comme permission **facultative**,
demandée seulement à l'activation de la sauvegarde automatique. Sous Firefox, le service d'arrière-plan MUST demander au
démarrage que le stockage soit persistant.
Spec : T-136, F-127, F-126.

#### Scenario: Mise à jour
- **WHEN** l'extension passe à la version qui porte Ma Petite Histoire
- **THEN** le navigateur ne demande aucune nouvelle permission ; « téléchargements » ne l'est qu'à la première sauvegarde
  automatique

### Requirement: WebAssembly permis pour l'encodeur des sons
La politique de sécurité des pages de l'extension SHALL devenir `script-src 'self' 'wasm-unsafe-eval'; object-src
'self'`, pour l'encodeur MP3 des sons des livres, et MUST NOT permettre `'unsafe-eval'`. L'encodeur MUST être un fichier
`.wasm` séparé et remplaçable, avec sa licence et ses sources citées pour la relecture des boutiques (la note pour la
relecture de Firefox : `apps/extension/AMO-REVIEW.md`, liée depuis `RELEASE.md`) ; il n'est chargé qu'à l'import d'un
son. Aucun worker `blob:` : un worker est un fichier de l'extension.
Spec : T-279, T-108, T-273, R-22.

#### Scenario: Un eval refusé
- **WHEN** un script de l'extension essaie `eval('1')`
- **THEN** la politique le refuse ; un module WebAssembly de l'extension, lui, se compile
