# Publier une version de Slopesque

Une seule commande, depuis ton ordinateur, dépôt propre :

```sh
pnpm release              # demande tout : la version, ce qu'il faut publier
pnpm release minor        # une nouveauté (patch : un correctif, major : un changement incompatible, ou X.Y.Z)
pnpm release patch --only extension   # un petit changement de l'extension seulement (visuel…) : le serveur ne bouge pas
pnpm release patch --only server      # le serveur seulement : son image et son déploiement
pnpm release 0.2.0 --min-extension    # le serveur refusera les extensions plus anciennes (« Mets l'extension à jour »)
pnpm release minor --dry-run          # les vérifications et le plan, sans rien changer
```

## Avant la release : la porte complète, obligatoire

La CI des demandes de fusion et de `main` ne lance que le **court passage** de la suite du livre (l'ensemble d'étapes
`smoke` de `tests/e2e/suites.mjs`) ; la suite du livre **entière, Lab compris** (≈ 70 min), n'y tourne jamais. Elle est
donc **obligatoire avant chaque release**, sur le commit à publier, avec tout le reste :

```sh
pnpm check                                   # format, types, lint, tests (services lancés : pnpm services:up)
pnpm build && pnpm --filter @slopesque/e2e e2e   # toutes les suites, celle du livre entière, Lab compris
```

Toutes les suites doivent être vertes (le bilan de `all.mjs` : « 0 suite(s) en échec »). À défaut d'une machine
locale, le workflow **E2E livre complet** (Actions → E2E livre complet → Run workflow, sur `main`) lance la suite du
livre entière ; les autres suites sont celles de la CI. Une suite qui échoue arrête la release : on corrige d'abord.

## Ce que fait la commande

1. **Vérifie.**
   - Aucun fichier modifié non commité.
   - Bascule sur `main` et le met à jour depuis GitHub.
   - La **CI est verte** sur son dernier commit ; sinon elle s'arrête et dit pourquoi.
2. **Montre** la version actuelle et les commits depuis la dernière version, pour choisir en connaissance de cause.
3. **Demande** ce qui manque :
   - le type de version : patch, minor, major, ou une version précise ;
   - ce qu'il faut publier : tout, l'extension, ou le serveur ;
   - pour une majeure, ou quand le protocole a changé, qui touche le serveur : s'il doit refuser les anciennes
     extensions.
   - **Garde-fou du protocole** : si `PROTOCOL_VERSION` a changé depuis la dernière version (son tag), elle refuse
     de continuer, avec la raison et la commande à relancer, sauf si tout est réuni : portée « tout »,
     `--min-extension`, et une version incompatible (avant 1.0 la mineure suivante : 0.1.x → 0.2.0 ; ensuite la
     majeure). `--dry-run` fait la même vérification et montre la ligne « protocole » du plan.
4. **Affiche le plan** et attend **une** confirmation.
5. **Publie** :
   - une seule version pour tout le projet : tous les `package.json` à `X.Y.Z` ;
   - le commit `chore(release): vX.Y.Z` ;
   - le tag annoté `vX.Y.Z`, dont le message porte la portée (`portée : tout | extension | serveur`) ;
   - le tout poussé sur GitHub.

## Ce que le tag déclenche sur GitHub (Actions → Release)

```
vX.Y.Z ──▶ plan ──┬─▶ extension   zip Chrome, .crx Linux, .xpi signé par Mozilla       (portée tout / extension)
                  ├─▶ serveur     image ghcr.io/recovizzi/slopesque-server:X.Y.Z        (portée tout / serveur)
                  │      └─▶ déploiement   attend TON approbation, puis la machine passe à cette image
                  └─▶ page de release      avec ce qui a été fait
```

- **extension** construit la version publiée (`SLOPESQUE_RELEASE=1` : « Slopesque », sa clé, son id Firefox, ses
  icônes) ; `pnpm build` en local donne « Slopesque (dev) », installable à côté.
  Une sonde (`tools/release-probe.mjs`) refuse ensuite un paquet qui garde une trace du développement : l'interrupteur
  du mode test du livre, le livre d'exemple, les labos.
  La relecture de Mozilla (et du Chrome Web Store) peut demander pourquoi la CSP permet `'wasm-unsafe-eval'` : la
  réponse, et le texte à coller dans « Notes to reviewer », sont dans `apps/extension/AMO-REVIEW.md`.
- Chaque job a sa limite de temps (`timeout-minutes`), comme ceux de la CI.
- **plan** vérifie que le tag et les versions des `package.json` concordent, puis lit la portée.
- **Le déploiement attend ton feu vert** (environnement `production`, toi comme relecteur obligatoire). Dans la
  page de l'exécution, **Review deployments → production → Approve**. Il :
  1. copie les fichiers de la machine (`infra/` : les compose, `compose.sh`, `deploy.sh`, `caddy.sh`) ;
  2. tire **l'image exacte de cette version** (jamais reconstruite), redémarre la pile et vérifie la santé **dans le
     conteneur du serveur** (aucun port de la machine n'est nécessaire), puis affiche son exposition ;
  3. ne garde que les 3 dernières images créées : celle-ci et les deux d'avant (le retour arrière).
- Sans les secrets de déploiement, le job est sauté avec la raison ; `pnpm deploy:prod` reste possible à la main.
- Les secrets ne servent qu'aux tags `v*` (et à `main` pour relancer à la main) : une pull request n'y a jamais accès.

## Choisir la version

- **patch** : un correctif, rien ne change pour les joueurs.
- **minor** : une nouveauté, compatible avec les extensions déjà installées.
- **major** : un changement incompatible. Avec `--min-extension`, le serveur refuse les extensions plus anciennes
  (page bloquante avec le lien de la dernière release) : à faire quand le protocole change. **Avant 1.0**, un
  changement incompatible est la mineure suivante (0.1.x → 0.2.0, la règle de semver pour 0.x) : `major` donnerait
  1.0.0, réservé à une décision à part.

Le protocole a une version (`PROTOCOL_VERSION`, `packages/shared/src/constants.ts`) : un changement qu'une extension
installée ne peut pas suivre l'augmente, et rien n'est gardé pour l'ancienne. Le serveur refuse alors toute extension
d'une autre version du protocole, même sans `--min-extension`. Donc : **protocole changé → une version incompatible
avec `--min-extension`**, portée « tout » (le garde-fou de `pnpm release` refuse le reste).

### Quand augmenter `PROTOCOL_VERSION`

La question : **une extension déjà installée fonctionne-t-elle encore correctement avec le nouveau serveur ?**

- **Non → on l'augmente** : un champ retiré, renommé ou devenu obligatoire dans ce que le serveur lit (le corps d'une
  intention, la connexion) ; un sens ou un type changé ; une intention ou une valeur que le serveur refuse désormais ;
  un événement ou un champ que l'extension lit, retiré ou changé ; une nouvelle valeur qu'elle ne saurait pas afficher
  (une activité, un type d'événement à appliquer). **Un champ ajouté à une intention et toujours envoyé en est un** :
  il est obligatoire (jamais facultatif « pour ne rien casser »), donc le protocole augmente — ou le changement attend
  le prochain qui l'augmente.
- **Oui → on n'y touche pas** : un nouvel événement, un nouveau champ ou une nouvelle intention qu'elle ignore ou
  n'utilise pas ; une capacité facultative du serveur ; un correctif du serveur seul. Pas de nouvelle version minimale :
  une release patch ou minor ordinaire, `--min-extension` reste un choix.

Ce que le serveur envoie (les vues, évènements et résultats de `packages/shared/src/protocol/`) est épinglé par
`packages/shared/src/__snapshots__/protocol-views.test.ts.snap` : **un diff de cet instantané est une question de
`PROTOCOL_VERSION`**, relue comme un changement de protocole. `pnpm release` signale un tel diff depuis le dernier tag
(sans bloquer).

Le garde-fou ne regarde que la **valeur** de `PROTOCOL_VERSION` (celle du dernier tag contre celle d'aujourd'hui) :
tant qu'elle ne change pas, il ne bloque rien. Dans l'autre sens, une extension d'un protocole plus récent que le
serveur affiche « Le serveur n'est pas encore à jour » (sans lien) : c'est le serveur qu'il faut déployer — par exemple
l'extension 0.2.0 publiée avant que tu approuves le déploiement de son serveur.

### La version minimale de l'extension

La page « Mets l'extension à jour » dit « il demande la X ou plus récente ». X vient, dans cet ordre :

1. de `MIN_EXTENSION_VERSION` dans la configuration du serveur (`.env`, ou `infra/.env` sur la machine ; vide : pas de
   forçage) — pour corriger à la main sans nouvelle version ;
2. sinon de la version **gravée à la release** : `--min-extension` écrit `slopesque.minExtension` dans
   `apps/server/package.json`, commité et étiqueté avec la version ; l'image du serveur construite depuis le tag le
   garde (`/app/package.json`), le serveur le lit au démarrage ;
3. sinon 0.1.0 (la première version publiée).

Une extension plus ancienne que X est refusée (`outdated`) et la page nomme X. Une extension refusée pour son
**protocole** n'est jamais renvoyée vers une version qu'elle a déjà : quand X ne la dépasse pas (avant la release qui le
relève), la page nomme la première version incompatible après la sienne (0.1.0 → 0.2.0), la plus ancienne qui puisse
parler un autre protocole.

> La 0.2.0 a porté le protocole 2 (openspec `update-protocol-v2`), publiée avec `--min-extension` (portée « tout ») :
> le serveur refuse l'extension 0.1.0, et sa page dit « il demande la 0.2.0 ou plus récente » (`slopesque.minExtension`
> de `apps/server/package.json`).
>
> **La prochaine release porte le protocole 3** (openspec `add-book-app` : la carte d'un livre dans le chat, une sorte
> de message que la 0.2.x ne sait pas afficher). Elle se fait donc avec `pnpm release 0.3.0 --min-extension` (portée
> « tout ») : le serveur refuse alors les extensions 0.2.x, et leur page dit « il demande la 0.3.0 ou plus récente ». Le
> garde-fou refuse toute autre forme (une patch 0.2.1, une seule partie, sans `--min-extension`).

## Déployer à la main : `pnpm deploy:prod`

Depuis ton poste, **dans un terminal**. La machine n'est nommée que dans ton `.env` (non versionné) :
`DEPLOY_SSH_HOST` (un alias de `~/.ssh/config`), `DEPLOY_USER`, `DEPLOY_DIR`, `PROD_PUBLIC_URL`, `PROD_BOOKS_URL` (le
domaine des livres publiés, voir plus bas), `DEPLOY_CADDY_DIR`.
Le compte de déploiement est joint directement si ta clé y est autorisée (comme la CI), sinon par
`sudo -iu <compte>` depuis ton compte (ton mot de passe sudo, une fois). Les fichiers passent par un dossier
temporaire privé sur la machine (les secrets jamais en ligne de commande), supprimé à la fin.

```sh
pnpm deploy:prod --dry-run --init  # ce qui tournerait sur la machine, affiché : rien n'est envoyé
pnpm deploy:prod --check         # lecture seule, rien n'est écrit sur la machine : Caddy (son conteneur, son réseau,
                                 # chaque site et le conteneur qu'il joint), l'exposition de la pile (les ports publiés
                                 # et les réseaux de chaque conteneur), le PUBLIC_URL de la machine, les conteneurs ;
                                 # en échec si un site ne joint aucun conteneur ou si un service de données a un port
pnpm deploy:prod --init          # la première fois : le infra/.env de la machine (secrets tirés au hasard, https,
                                 # TRUST_PROXY, réseau du proxy), l'image, puis le site Caddy
pnpm deploy:prod                 # la dernière version publiée du serveur : son image tirée de GHCR, santé vérifiée
pnpm deploy:prod --image 0.2.0   # une version publiée : son image tirée de GHCR (ce que fait le workflow Release)
pnpm deploy:prod --image local   # l'image du serveur construite ici, envoyée, démarrée, santé vérifiée
pnpm deploy:prod --books         # les livres publiés : BOOKS_PUBLIC_URL sur la machine, le serveur relancé, le site
                                 # Caddy récrit avec le bloc des livres (--dry-run --books : le site affiché)
```

L'image publiée se nomme comme le workflow Release la nomme, `ghcr.io/<propriétaire>/<dépôt>-server:X.Y.Z` en
minuscules, d'après le remote `origin` de ton clone (`tools/published.mjs`) : rien n'est écrit en dur. Sans `--image`,
c'est la dernière version dont la release a construit l'image du serveur, d'après les tags de ton clone (`git fetch
--tags` s'il est en retard) : un tag de portée « extension » n'en a pas (c'est le cas de `v0.1.0`). Sans une telle
version, la commande le dit et demande `--image local` ou `--image X.Y.Z`.

Le reverse proxy (Caddy, en conteneur) sert le domaine en https et joint le serveur **par son nom de conteneur**,
`slopesque-server:23100`, sur son réseau Docker (`PROXY_NETWORK` dans le `infra/.env` de la machine,
`infra/docker-compose.proxy.yml`) ; le site est `slopesque.caddyfile` dans le dossier des sites de Caddy, ses deux
blocs (Slopesque et les livres publiés) sur ce même conteneur. L'extension propose ce domaine au premier lancement : la
variable `PUBLIC_URL` du dépôt, lue au build de la release.

### L'exposition du serveur

Avec `PROXY_NETWORK`, le serveur **ne publie aucun port sur la machine** : seul Caddy le joint, sur le réseau du
proxy, et Postgres, Redis et RustFS restent sur le réseau interne de la pile. Ce qui passerait par un port de la
machine passe par le conteneur : le contrôle de santé (`wget` dans le conteneur du serveur, et le `healthcheck` du compose
qu'attend `up --wait`), l'admin (`pnpm prod:admin`, le conteneur trouvé par ses étiquettes). Sans `PROXY_NETWORK`
(Caddy sur le réseau de la machine, ou une machine sans domaine), le serveur garde son port, `PUBLIC_BIND:PUBLIC_PORT`
(`127.0.0.1` pour un Caddy sur la machine ; `0.0.0.0`, le défaut, pour une machine servie en `IP:port`) ; la pile
locale (`pnpm stack:up`) aussi, sur `:23180`.

Les fichiers de la machine (`infra/`) : `docker-compose.prod.yml` (la pile, sans port), puis **l'un des deux**
`docker-compose.proxy.yml` (le réseau du proxy, aucun port) ou `docker-compose.port.yml` (le port sur la machine).
`infra/compose.sh` choisit d'après le `infra/.env` : sur la machine, toute commande compose passe par lui
(`sh ~/slopesque/infra/compose.sh ps`, `… logs -f server`) ; un `docker compose -f docker-compose.prod.yml` seul
relancerait le serveur hors du réseau du proxy. `sh compose.sh exposure` dit ce que la pile expose ; `pnpm deploy:prod
--check` l'affiche aussi.

**Une machine déployée avant le serveur sans port (le premier déploiement)** — une machine qui a `PROXY_NETWORK`, son
site Caddy sur `slopesque-server:23100` et encore le port `PUBLIC_BIND:PUBLIC_PORT` publié :

1. `pnpm deploy:prod --check` (lecture seule) : chaque bloc du site en ✓ sur `slopesque-server:23100`, et
   l'exposition « ⚠ slopesque-server : port publié <PUBLIC_BIND>:<PUBLIC_PORT>->23100/tcp : aucun attendu avec
   PROXY_NETWORK ».
   Un bloc en ✖ sur une adresse (`127.0.0.1:…`) : s'arrêter là, le site ne joint pas le conteneur. Le site d'un autre
   projet sur le même Caddy qui ne joint aucun conteneur est montré en ⚠ : sans effet sur Slopesque ni sur la
   vérification.
2. Si un de tes scripts ou une supervision appelle ce port **sur la machine**, le passer par le conteneur
   (`sh ~/slopesque/infra/compose.sh exec -T server wget -qO- http://127.0.0.1:23100/api/health`) ou par l'adresse
   publique : ce port va disparaître.
3. Le premier déploiement d'une version au serveur sans port (la release, ou `pnpm deploy:prod`) recrée le
   conteneur du serveur sans le port. **Caddy n'est pas rechargé** et n'a pas à l'être : il joint déjà le serveur par
   son nom, que le nouveau conteneur garde, sur le même réseau ; la coupure est celle de tout déploiement (le temps
   du redémarrage). Le journal du déploiement finit par « ✓ slopesque-server : aucun port publié ».
4. `pnpm deploy:prod --check` : l'exposition en ✓ ; `https://<ton domaine>/api/health` répond ; sur la machine,
   `ss -ltn | grep <PUBLIC_PORT>` ne montre plus rien. `PUBLIC_PORT` et `PUBLIC_BIND` restent dans le `infra/.env` de la
   machine, sans effet tant que `PROXY_NETWORK` y est.
5. Ensuite seulement, `pnpm deploy:prod --books` (plus bas) : le serveur est recréé avec `BOOKS_PUBLIC_URL`, **puis**
   le site récrit avec ses deux blocs sur le conteneur et Caddy rechargé (le bloc de Slopesque ne change pas d'amont :
   rien ne casse entre les deux).

Revenir à une version d'avant le serveur sans port (relancer la release d'un ancien tag) recopie ses propres fichiers :
le port `PUBLIC_BIND:PUBLIC_PORT` revient avec elle, et son `deploy.sh` vérifie la santé par lui.

### Les livres publiés (Ma Petite Histoire)

Les livres publiés ont **leur propre domaine** (un autre que celui de Slopesque, par exemple un sous-domaine voisin),
servi par le même serveur, sur le même port : il les reconnaît à l'en-tête `Host`. Ce domaine n'est jamais dans le
dépôt : `PROD_BOOKS_URL=https://<domaine des livres>` dans ton `.env`, devenu `BOOKS_PUBLIC_URL` dans le `infra/.env`
de la machine. Sans lui, la publication est désactivée (l'extension le dit, les livres se téléchargent toujours).
L'image du serveur porte le lecteur des livres, ses seuls fichiers construits (`/app/book-reader`, que nomme
`BOOKS_READER_DIR`) : ni le moteur de l'atelier ni three.js, que le serveur ne charge jamais.

1. Le DNS du domaine des livres pointe sur la machine (comme celui de Slopesque).
2. `pnpm deploy:prod --dry-run --books` : relire le site Caddy (deux blocs : Slopesque, puis les livres en lecture
   seule, toute autre méthode que `GET` et `HEAD` refusée, aucun corps de requête).
3. `pnpm deploy:prod --books` : `BOOKS_PUBLIC_URL` écrit dans le `infra/.env` de la machine, le serveur redémarré avec
   (la dernière version publiée, ou `--image …`), puis le site Caddy récrit avec les deux blocs et Caddy rechargé ;
   Caddy obtient le certificat du nouveau domaine.
4. `pnpm deploy:prod --check` : chaque bloc et le conteneur qu'il joint, et le `BOOKS_PUBLIC_URL` de la machine ;
   `pnpm prod:admin services:check` dit « Livres publiés : configuré ».

Sur une nouvelle machine, `pnpm deploy:prod --init --books` fait les deux d'un coup. `--init` seul écrit le site sans
le bloc des livres.

Toute adresse publique d'un livre (le lien du dialogue « Publier en ligne », sa copie, son code QR, le lien envoyé
dans le chat, « Mes livres en ligne », la console d'admin, l'aperçu Open Graph de sa page) se construit sur
`BOOKS_PUBLIC_URL`, jamais sur `PUBLIC_URL` : seul l'envoi du livre (`/api/books/upload`) passe par l'adresse du
serveur.

**L'accueil du domaine des livres** : son adresse seule (`/`) ouvre le livre de présentation « Ma Petite Histoire »
dans le même lecteur 3D que les livres publiés, sans compte ni fin, et sans rien qui nomme Slopesque (ni la page, ni
ses en-têtes, ni la page d'un livre retiré). Il est livré avec le serveur (`apps/server/home-book/` : son manifeste et
ses textures, 2 Mo au plus, dans l'image) ; il se refait avec l'application elle-même :
`pnpm build && pnpm --filter @slopesque/e2e home-book` (ses mots et ses dessins : `tests/e2e/home-book-source/`), puis on
versionne ce qui a changé. Sans lui (dossier absent ou refusé, le journal du serveur dit pourquoi), `/` montre
quelques mots.

## Relancer, vérifier, revenir en arrière

- **Relancer** un tag déjà poussé (un job échoué) : Actions → Release → Run workflow, avec le tag. Mozilla n'accepte
  chaque version qu'une fois : un `.xpi` déjà signé ne se re-signe pas, il faut une nouvelle version.
- **Vérifier** la production : `pnpm prod:admin services:check`, ou `curl https://<ton domaine>/api/health`.
- **Revenir à la version précédente** : relancer le workflow Release sur l'ancien tag et approuver son déploiement
  (l'image de chaque version reste sur GHCR).
