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
Le domaine des livres SHALL se mettre en ligne par l'outil de déploiement, **toujours avec un seul port public** :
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
- **THEN** aucun port ni conteneur de plus n'est ouvert : les livres passent par le même proxy et le même port du serveur
