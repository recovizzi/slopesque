## MODIFIED Requirements

### Requirement: Repli pour chaque service externe
Chaque service hors du projet MUST avoir un **repli** (fournisseurs de GIF, sites lus pour les aperçus, sites ouverts
dans le Navigateur) : un service absent, sans clé, refusé ou trop lent (5 s) MUST donner un message clair
à l'endroit où il sert, et le reste de l'app MUST continuer de fonctionner. Le serveur MUST démarrer sans aucune clé
externe. Chaque échec MUST être écrit dans le journal du serveur avec le service et la raison (clé absente, clé
refusée, quota, délai, réponse invalide), sans la clé.

| Service | Sans lui |
|---|---|
| GIF (KLIPY, GIPHY) | la fenêtre GIF dit « GIF indisponibles : aucune clé configurée sur le serveur » ou « Le service de GIF ne répond pas » ; images, stickers et emoji marchent |
| Aperçus de lien | le lien reste un lien, sans carte |
| Site ouvert dans le Navigateur | la carte « Ce site refuse d'être affiché ici » ou « Ce site ne s'est pas chargé » (browser-app), avec « Ouvrir dans un nouvel onglet » ; le salon continue |

#### Scenario: Pas de clé de GIF
- **WHEN** le serveur tourne sans clé KLIPY ni GIPHY et qu'un joueur ouvre « + » → GIF
- **THEN** la fenêtre explique que les GIF ne sont pas configurés ; le chat fonctionne

#### Scenario: Clé révoquée
- **WHEN** KLIPY répond 401 à toutes les recherches
- **THEN** le serveur passe à GIPHY s'il a sa clé, sinon dit « Le service de GIF refuse la clé du serveur »
