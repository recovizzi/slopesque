## ADDED Requirements

### Requirement: Repli pour chaque service externe
Chaque service hors du projet MUST avoir un **repli** (fournisseurs de GIF, sites lus pour les aperçus, pages des
intégrations comme Low Tide) : un service absent, sans clé, refusé ou trop lent (5 s) MUST donner un message clair
à l'endroit où il sert, et le reste de l'app MUST continuer de fonctionner. Le serveur MUST démarrer sans aucune clé
externe. Chaque échec MUST être écrit dans le journal du serveur avec le service et la raison (clé absente, clé
refusée, quota, délai, réponse invalide), sans la clé.

| Service | Sans lui |
|---|---|
| GIF (KLIPY, GIPHY) | la fenêtre GIF dit « GIF indisponibles : aucune clé configurée sur le serveur » ou « Le service de GIF ne répond pas » ; images, stickers et emoji marchent |
| Aperçus de lien | le lien reste un lien, sans carte |
| Intégration (Low Tide) | la page « ne répond pas » de la maquette, avec Réessayer |

#### Scenario: Pas de clé de GIF
- **WHEN** le serveur tourne sans clé KLIPY ni GIPHY et qu'un joueur ouvre « + » → GIF
- **THEN** la fenêtre explique que les GIF ne sont pas configurés ; le chat fonctionne

#### Scenario: Clé révoquée
- **WHEN** KLIPY répond 401 à toutes les recherches
- **THEN** le serveur passe à GIPHY s'il a sa clé, sinon dit « Le service de GIF refuse la clé du serveur »

### Requirement: Les GIF vérifiés de bout en bout selon les clés du serveur
Les tests de bout en bout MUST lire une fois `services.gifs` de `GET /api/health` et vérifier le mode du serveur
qu'ils trouvent. Ils MUST accepter n'importe quel résultat valide d'un fournisseur (jamais un GIF précis : les
tendances et les recherches changent) et MUST attendre une réponse au plus le temps de la chaîne des fournisseurs
(5 s chacun), jamais une durée fixe ; aucun nouvel essai ne MUST cacher un échec.

| `services.gifs` | Ce que vérifient les tests |
|---|---|
| `off` (le développement : le serveur des tests n'a aucune clé) | la fenêtre GIF dit « aucune clé », une recherche aussi ; le chat fonctionne (un message part) |
| `configured` (la pile de production locale, avec les clés de `infra/.env`) | les Tendances montrent au moins un GIF dont l'image se charge ; une recherche courante donne des résultats ; la même recherche refaite est servie par la réserve ; un GIF envoyé s'affiche chez l'autre joueur ; une recherche absurde dit « Aucun GIF pour … » si le fournisseur ne renvoie rien, et ses résultats sont acceptés s'il en renvoie |

La réserve MUST se prouver sans rien changer au serveur ni au protocole : le test observe les commandes que le serveur
envoie à Redis (lecture seule) ; une page servie par la réserve est lue, ni réécrite ni suivie d'un fournisseur
marqué en panne.

#### Scenario: Serveur sans clé
- **WHEN** les tests tournent contre un serveur sans clé de GIF
- **THEN** ils vérifient le message « aucune clé » et le chat, sans aucune requête vers un fournisseur

#### Scenario: Recherche refaite avec de vraies clés
- **WHEN** les tests cherchent « chat », puis le cherchent de nouveau, contre la pile qui a de vraies clés
- **THEN** Redis voit le serveur lire la page de « chat » la seconde fois sans la réécrire : aucune nouvelle requête
  vers le fournisseur

### Requirement: Repli pour les services du projet
Les services internes MUST aussi échouer proprement : **Redis** absent → le serveur fonctionne sans cache (chaque
recherche va au fournisseur, les limites d'essais passent en mémoire) et le signale au démarrage ; **RustFS** absent →
l'envoi d'images, de stickers et de photos répond « Images indisponibles pour le moment » et les images déjà stockées
ne s'affichent pas, le reste fonctionne ; **Postgres** absent → le serveur refuse de démarrer avec la raison (la base
est indispensable). `GET /api/health` MUST dire l'état de chaque service.

#### Scenario: RustFS en panne
- **WHEN** RustFS ne répond plus et qu'un joueur envoie une image
- **THEN** l'aperçu de l'envoi affiche « Images indisponibles pour le moment » ; ses messages texte partent

### Requirement: Cache des requêtes
Les réponses des services externes MUST être gardées dans Redis pour décharger le serveur et les quotas : recherche
de GIF par (fournisseur, texte, page) 1 h, GIF tendance 15 min, aperçu d'un lien 7 jours (une seule lecture du site à
la fois par lien, les autres demandes attendent son résultat). Une réponse en erreur MUST être gardée 5 minutes pour ne
pas marteler un service en panne.

#### Scenario: Le même GIF cherché par dix joueurs
- **WHEN** dix joueurs cherchent « bravo » dans la même heure
- **THEN** le fournisseur ne reçoit qu'une requête
