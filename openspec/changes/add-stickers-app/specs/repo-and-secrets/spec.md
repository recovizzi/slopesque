## ADDED Requirements

### Requirement: Aucune migration oubliée
Le serveur MUST appliquer à son démarrage les migrations de `apps/server/drizzle/` qu'il n'a pas encore, sous un verrou
(deux démarrages simultanés n'en appliquent pas deux fois), en développement comme dans l'image de production (le
dossier `drizzle/` y est copié). `pnpm check`, et donc la CI, MUST échouer quand `apps/server/src/db/schema.ts` a
changé sans sa migration : drizzle-kit génère dans une **copie temporaire** du dossier `drizzle/` (le vrai dossier n'est
jamais touché), et le contrôle échoue si une migration en sortirait ou si drizzle-kit pose une question (une colonne
renommée ?), en disant de lancer `pnpm db:generate`.

#### Scenario: Une colonne ajoutée sans migration
- **WHEN** un développeur ajoute une colonne à `schema.ts` sans lancer `pnpm db:generate`
- **THEN** `pnpm check` échoue et dit de lancer `pnpm db:generate` ; le dossier `drizzle/` n'a pas changé

#### Scenario: Le schéma et ses migrations d'accord
- **WHEN** `schema.ts` n'a pas changé depuis la dernière migration
- **THEN** le contrôle passe
