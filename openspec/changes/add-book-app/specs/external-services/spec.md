## MODIFIED Requirements

### Requirement: Repli pour les services du projet
Les services internes MUST aussi échouer proprement : **Redis** absent → le serveur fonctionne sans cache (chaque
recherche va au fournisseur, les limites d'essais passent en mémoire) et le signale au démarrage ; **RustFS** absent →
l'envoi d'images, de stickers et de photos répond « Images indisponibles pour le moment » et les images déjà stockées
ne s'affichent pas, la publication d'un livre de Ma Petite Histoire est grisée avec « Publication indisponible pour le
moment. » et la page d'un livre publié répond 503 avec un message clair, le reste fonctionne (les téléchargements d'un
livre aussi, faits dans le panneau) ; **domaine des livres** non configuré (`BOOKS_PUBLIC_URL` vide) → le serveur
démarre, la publication est grisée avec « Ce serveur ne publie pas de livres. Tu peux toujours les télécharger. » ;
**Postgres** absent → le serveur refuse de démarrer avec la raison (la base est indispensable). `GET /api/health` MUST
dire l'état de chaque service, les livres compris (`services.books` : `ok`, `down` ou `off`), et `pnpm doctor` comme
`services:check` MUST en donner une ligne chacun.
Spec : F-145d, T-189, T-197, R-06.

#### Scenario: RustFS en panne
- **WHEN** RustFS ne répond plus et qu'un joueur envoie une image
- **THEN** l'aperçu de l'envoi affiche « Images indisponibles pour le moment » ; ses messages texte partent

#### Scenario: RustFS en panne pendant une publication
- **WHEN** RustFS ne répond plus et que Léa veut publier son livre
- **THEN** « Publier en ligne » dit « Publication indisponible pour le moment. », le téléchargement du livre en HTML marche, et `/api/health` donne `books: "down"`

#### Scenario: Pas de domaine des livres
- **WHEN** le serveur démarre sans `BOOKS_PUBLIC_URL`
- **THEN** il démarre, `/api/health` donne `books: "off"` et `pnpm doctor` dit « Livres publiés : non configuré : publication désactivée »
