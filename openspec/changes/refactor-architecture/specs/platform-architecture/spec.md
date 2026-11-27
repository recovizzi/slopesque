## MODIFIED Requirements

### Requirement: Un monorepo
Le projet MUST tenir dans un seul dépôt `slopesque` (pnpm workspaces + Turborepo), avec :

| Dossier | Contenu |
|---|---|
| `apps/server` | NestJS : API HTTP, une passerelle WebSocket par module (connexion, salons, chat, chaque activité et chaque jeu de cartes), un noyau des salons qui ne nomme aucune activité, tâches planifiées, commandes d'admin |
| `apps/web` | React + Vite : l'app du panneau, construite dans l'extension, rangée en couches (`app/`, `design/`, `features/`, `lib/`, `fx/`) |
| `apps/extension` | MV3 Chrome / Edge / Firefox : panneau flottant, popup de secours, raccourci |
| `packages/shared` | Le protocole rangé par domaine (types, constantes, catalogue des activités et des jeux, schémas zod des messages WebSocket et des routes HTTP), le schéma du `.env` |
| `packages/engines` | Règles des jeux et robots en TypeScript pur, sans entrée-sortie, sans dépendance vers un autre paquet du dépôt (Demi-disque, Amphithéâtre, Sondage, Roulette, Trou du cul, Tarot, Texas Hold'em, Coinche, votes, crédit social, solidité d'un code), avec la vue de chaque jeu par place |
| `tests/e2e` | Tests de bout en bout : deux navigateurs avec la vraie extension contre le serveur |
| `tools` | Scripts de la racine : développement, diagnostic, pile locale, déploiement, release, contrôle des secrets, taille des fichiers |
| `infra` | Docker Compose (dev, prod, proxy), Caddy |
| `openspec` | Specs et changes (repris de la maquette) |

Les dépendances entre paquets MUST aller dans un seul sens : `packages/engines` ne dépend d'aucun paquet du dépôt,
`packages/shared` dépend de `packages/engines`, les applications dépendent des deux (voir `code-architecture`).
Une seule commande à la racine MUST installer (`pnpm install`), lancer (`pnpm dev`), vérifier (`pnpm check` :
formatage, types, lint, taille des fichiers, contrôles de source de l'interface, tests) et construire (`pnpm build`)
l'ensemble. Le serveur et le front MUST importer les mêmes types et schémas depuis `packages/shared` : un changement
du protocole qui casse l'un casse la compilation de l'autre, et un changement des intentions, de leurs schémas ou des
constantes partagées fait échouer le test d'instantané du protocole tant qu'il n'est pas voulu.

#### Scenario: Changer un message du protocole
- **WHEN** un champ d'un message WebSocket change dans `packages/shared`
- **THEN** `pnpm check` signale chaque endroit du serveur et du front à corriger ; si le champ appartient à une
  intention, il signale aussi l'instantané du protocole qui a changé
