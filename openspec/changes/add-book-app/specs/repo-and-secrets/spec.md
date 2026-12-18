## ADDED Requirements

### Requirement: Configuration des livres publiés
Le schéma de l'environnement (`packages/shared`) SHALL accepter `BOOKS_PUBLIC_URL` (l'origine des livres ; vide :
publication désactivée), `S3_BUCKET_BOOKS` (défaut `slopesque-books`), `BOOKS_TTL_DAYS` (30), `BOOKS_MAX_MB` (60) et
`BOOKS_PER_ACCOUNT` (5), chacune documentée dans `.env.example`, et `BOOKS_UPLOAD_KEEP_MS` (une heure : l'attente des
fichiers d'un envoi abandonné), que seuls les tests changent. Au démarrage, le serveur MUST refuser de démarrer, avec un
message par variable fautive : une `BOOKS_PUBLIC_URL` qui porte un chemin ; un hôte égal à celui de `PUBLIC_URL`
(« BOOKS_PUBLIC_URL doit être un autre domaine que PUBLIC_URL ») ; une adresse `http` en production sans
`ALLOW_INSECURE`. `.env.example` MUST donner des valeurs de développement seulement : `BOOKS_PUBLIC_URL` sur
`http://127.0.0.1:<port du serveur>` quand `PUBLIC_URL` est sur `http://localhost:<port du serveur>`, deux origines sur
le même serveur, sans DNS ni Caddy. Le **domaine réel des livres MUST NOT être écrit dans le dépôt** (ni code, ni
document, ni test, ni exemple) : il vit dans le `.env` de la machine et, pour l'outil de déploiement, dans le `.env`
local (`PROD_BOOKS_URL`).
Spec : T-188, T-194.

#### Scenario: Le même hôte que l'API
- **WHEN** le serveur démarre avec `BOOKS_PUBLIC_URL` sur le même hôte que `PUBLIC_URL`
- **THEN** il s'arrête : « BOOKS_PUBLIC_URL doit être un autre domaine que PUBLIC_URL »

#### Scenario: Premier clone
- **WHEN** quelqu'un lance `pnpm dev` avec les valeurs de `.env.example`
- **THEN** la publication marche en local, les livres servis sur `http://127.0.0.1:<port>`

#### Scenario: Sans domaine des livres
- **WHEN** le serveur de production démarre sans `BOOKS_PUBLIC_URL`
- **THEN** il démarre, la publication est désactivée et le dit ; le reste de Slopesque fonctionne

### Requirement: Domaine des livres au déploiement
Le domaine des livres SHALL se mettre en ligne par l'outil de déploiement, **sans aucun port de plus** (le serveur
joint par Caddy comme pour Slopesque : « Déploiement sur le serveur du projet ») :
`infra/Caddyfile.template` MUST gagner un second bloc de site, écrit seulement quand le domaine des livres est donné,
qui renvoie vers le même serveur et refuse tout sauf `GET` et `HEAD` (405), avec un corps limité ; Caddy obtient seul
son certificat. `pnpm deploy:prod --books` (avec `--init` sur une machine neuve ; `--init` seul n'écrit pas le bloc des
livres) MUST ajouter `BOOKS_PUBLIC_URL` au `.env` de la machine s'il manque (pris de `PROD_BOOKS_URL` dans le `.env`
local), réécrire le site Caddy avec les deux blocs (validé, et remis comme avant en cas d'échec) et redémarrer le
serveur (tant que ce n'est pas fait, le serveur de la machine ne reconnaît pas l'hôte des livres et y répond comme pour
Slopesque : round r3, R3-11) ; `--check` MUST montrer aussi le bloc des livres ; `--dry-run` MUST montrer ce qui serait fait. Les tests des
outils (faux docker) MUST couvrir l'option. Les actions de l'utilisateur (entrée DNS du domaine des livres vers la
machine, `PROD_BOOKS_URL` dans son `.env`, `pnpm deploy:prod --books` la première fois) MUST être dans `MANQUES.md` ;
`ADMIN.md` et `RELEASE.md` MUST avoir une section « Livres publiés ».
Spec : T-194, R-06.

#### Scenario: Ajouter le domaine des livres
- **WHEN** le développeur a mis `PROD_BOOKS_URL` dans son `.env` et lance `pnpm deploy:prod --books`
- **THEN** le `.env` de la machine reçoit `BOOKS_PUBLIC_URL`, le site Caddy a ses deux blocs, le serveur redémarre et `/api/health` donne `books: "ok"`

#### Scenario: L'adresse seule après le déploiement
- **WHEN** `pnpm deploy:prod --books` a été lancé et quelqu'un ouvre l'adresse du domaine des livres, sans nom
- **THEN** le livre de présentation de Ma Petite Histoire s'ouvre (book-publish), pas la page de téléchargement de
  Slopesque

#### Scenario: Écrire sur le domaine des livres
- **WHEN** quelqu'un envoie un `POST` à `<domaine des livres>/pipo-le-petit-nuage/`
- **THEN** Caddy répond 405 sans rien transmettre au serveur

#### Scenario: Aucun port de plus
- **WHEN** le domaine des livres est ajouté sur une machine où Slopesque tourne derrière Caddy
- **THEN** aucun port ni conteneur de plus n'est ouvert : les livres passent par le même proxy et le même conteneur du
  serveur, joint sur le réseau du proxy (les deux blocs du site sur `slopesque-server:23100`)

### Requirement: Les tests de bout en bout dans la CI
La CI de chaque demande de fusion et de chaque poussée sur `main` SHALL lancer toutes les suites e2e sauf celle du
livre, et du livre un **court passage** : l'ensemble d'étapes nommé `smoke`, défini une fois dans
`tests/e2e/suites.mjs` (un livre créé, écrit dans l'atelier, son aperçu, ses sorties, publié ; quelques minutes) et
lancé par `node all.mjs --set smoke`. La suite du livre **complète, Lab compris**, MUST NOT tourner sur une demande de
fusion ni sur une poussée : elle tourne **à la demande** (`workflow_dispatch`, workflow « E2E livre complet ») et
MUST passer dans la **porte locale avant chaque release** (`RELEASE.md`). Chaque job de chaque workflow MUST avoir une
limite de temps (`timeout-minutes`). La validation des EPUB par EPUBCheck (Java) MUST tourner dans **son propre job**
(l'outil gardé en cache par sa version) ; `pnpm check` la laisse à ce job dans la CI (`EPUBCHECK=skip`). Un test des
outils (`tools/workflows.test.mjs`) MUST le vérifier (décision 99).
Spec : T-253.

#### Scenario: Une demande de fusion
- **WHEN** un développeur ouvre une demande de fusion
- **THEN** la CI lance les suites e2e et le court passage du livre, sans le Lab, chaque job borné dans le temps, et
  EPUBCheck dans son propre job

#### Scenario: Avant une release
- **WHEN** le développeur prépare une release
- **THEN** la porte locale lance toutes les suites, celle du livre entière, Lab compris (ou le workflow « E2E livre
  complet »), avant `pnpm release`

## MODIFIED Requirements

### Requirement: Déploiement sur le serveur du projet
Le serveur, sa base, son stockage et son cache MUST tourner ensemble sur **une seule machine** (Docker Compose).
Postgres, Redis et RustFS MUST rester sur le réseau interne de Compose, jamais exposés. Le serveur (l'API, le
WebSocket, les images `/media/…`, la page « Installer l'extension » et les livres publiés, par leur hôte) MUST être
joint d'**une seule façon**, d'après le `infra/.env` de la machine :
- **derrière un reverse proxy en conteneur** (Caddy ; son réseau Docker nommé par `PROXY_NETWORK`) : le serveur joint
  ce réseau sous un nom fixe (`slopesque-server`) et MUST NOT publier **aucun port sur la machine** ; seul le proxy le
  joint, et chaque bloc de son site (Slopesque, les livres publiés) a pour amont ce conteneur
  (`slopesque-server:23100`), jamais une adresse ;
- **sinon** (Caddy sur le réseau de la machine, une machine sans domaine servie en `IP:port`, la pile locale) : un seul
  port publié, celui du serveur, sur `PUBLIC_BIND:PUBLIC_PORT` (`127.0.0.1` derrière un Caddy de la machine).
Les fichiers MUST le dire sans ambiguïté : `docker-compose.prod.yml` sans port, plus `docker-compose.proxy.yml` (le
réseau du proxy) **ou** `docker-compose.port.yml` (le port), jamais les deux ; un seul script de la machine
(`infra/compose.sh`) choisit d'après `PROXY_NETWORK`, et tout ce qui lance Compose sur la machine passe par lui.
Rien sur la machine MUST NOT dépendre d'un port publié : le contrôle de santé du déploiement se fait **dans le
conteneur du serveur** (et par le `healthcheck` du compose qu'attend `up --wait`), l'admin (`pnpm prod:admin`) entre
dans le conteneur. `pnpm deploy:prod --check` MUST rester en lecture seule (rien d'écrit sur la machine) et dire
**l'exposition** : pour chaque conteneur de la pile, ses ports publiés et ses réseaux — en échec si un service de
données publie un port, si le serveur n'est pas sur le réseau du proxy nommé, ou s'il n'est joignable d'aucune façon ;
un port encore publié avec `PROXY_NETWORK` (avant le premier déploiement qui le retire) est un avertissement. Le
passage d'une machine existante (le premier déploiement après ce changement : l'ordre entre la recréation du serveur
et le rechargement de Caddy, rien de cassé entre les deux) MUST être décrit dans `RELEASE.md` et, pour les actions de
l'utilisateur, dans `MANQUES.md`. Les tests des outils (faux docker) MUST couvrir les deux façons, le contrôle de santé
par le conteneur, l'exposition et `--check`.
Sans nom de domaine, l'adresse du serveur MUST être `IP:port`, réglée dans l'onglet Extension. L'image du serveur MUST
être publiée sur GHCR (publique, sans secret) ; la machine reçoit ses secrets par son propre `.env`, jamais par le
dépôt. L'adresse de la machine, son port SSH, ses comptes, son alias SSH et ses domaines ne MUST jamais apparaître dans
le dépôt : ils vivent dans la configuration SSH locale et dans `.env`. Le déploiement MUST se faire par une commande
locale (`pnpm deploy:prod`) qui se connecte en SSH, passe sur le compte de déploiement et lance `infra/deploy.sh` (la
pile avec l'image de la version, sa santé vérifiée) ; un déploiement par la CI (environnement `production`) lance le
même script, avec une clé SSH dédiée au compte de déploiement. Le même `docker-compose.prod.yml` MUST pouvoir tourner
sur le Docker local (`pnpm stack:up`, avec `docker-compose.port.yml` : `http://localhost:23180`) pour tester la
version de production avant de la déployer.
Spec : R3-14 (round r3 : demandé en ajoutant le domaine des livres, livré avec Ma Petite Histoire).

#### Scenario: Tester la production en local
- **WHEN** le développeur lance `pnpm stack:up`
- **THEN** la pile de production tourne sur sa machine, et l'extension réglée sur `http://localhost:23180` y joue

#### Scenario: Ports du serveur derrière Caddy en conteneur
- **WHEN** quelqu'un scanne les ports de la machine de production, où `PROXY_NETWORK` est réglé
- **THEN** il ne trouve aucun port de Slopesque (seulement ceux de la machine et de Caddy) ; ni le serveur, ni
  Postgres, ni Redis, ni RustFS ; `https://<domaine>/api/health` répond par Caddy

#### Scenario: Ports du serveur sans proxy en conteneur
- **WHEN** la machine n'a pas `PROXY_NETWORK`
- **THEN** seul le port du serveur est publié, sur `PUBLIC_BIND` ; ni Postgres, ni Redis, ni RustFS

#### Scenario: Le premier déploiement sans port
- **WHEN** la machine du projet (Caddy sur `slopesque-server:23100`, le port `127.0.0.1:23180` encore publié) reçoit la
  première version qui porte ce changement
- **THEN** le serveur est recréé sans port, sa santé vérifiée dans son conteneur ; Caddy, qui le joint par son nom, n'a
  pas à être rechargé ; `pnpm deploy:prod --check` passe de « ⚠ port publié » à « ✓ aucun port publié »

#### Scenario: Vérifier l'exposition
- **WHEN** le développeur lance `pnpm deploy:prod --check`
- **THEN** il lit, pour chaque conteneur de la pile, ses ports publiés et ses réseaux, et rien n'a été écrit sur la
  machine
