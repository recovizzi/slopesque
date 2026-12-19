# Administrer Slopesque

Tout se fait en console, dans le conteneur du serveur (pas de page d'admin). Chaque commande qui change quelque chose
est notée dans le journal d'admin (`admin_log` : la commande, sa cible, jamais un code ni un message). Aucune
sauvegarde n'existe : ce qui est effacé l'est pour de bon.

## Lancer une commande

| Où tourne le serveur | Commande |
|---|---|
| **La machine du projet** (depuis ton ordinateur) | `pnpm prod:admin <commande> [options]` |
| La pile Docker locale (`pnpm stack:up`) | `pnpm stack:admin <commande> [options]` |
| Le serveur de dev (`pnpm dev`) | `pnpm admin <commande> [options]` |

`pnpm prod:admin` lit dans ton `.env` (non versionné) l'alias SSH de la machine (`DEPLOY_SSH_HOST`, défini dans ton
`~/.ssh/config`), le compte de déploiement (`DEPLOY_USER`) et son dossier (`DEPLOY_DIR`, `slopesque` par défaut). Il se
connecte en SSH, passe sur le compte de déploiement (`sudo` : tu tapes son mot de passe) et lance la commande dans le
conteneur du serveur (trouvé par ses étiquettes Compose : aucun port de la machine n'est nécessaire, le serveur n'en
publie aucun derrière Caddy). `pnpm prod:admin help` liste les commandes.

**À la main**, si besoin (même chose, en trois étapes) :

```sh
ssh <ton alias>                                    # la machine
sudo -iu <compte de déploiement>                   # le compte qui fait tourner la pile
sh ~/slopesque/infra/compose.sh exec server admin <commande>
```

Sur la machine, toute commande `docker compose` de la pile passe par `infra/compose.sh`, qui prend les fichiers que le
`infra/.env` demande (le réseau du proxy, ou le port sur la machine ; voir RELEASE.md, « L'exposition du serveur ») :
`sh ~/slopesque/infra/compose.sh ps`, `… logs -f server`, `… exposure` (ce que la pile expose).

Les commandes qui effacent demandent de taper « oui » ; `--yes` le saute (scripts). Une option avec des espaces se met
entre guillemets : `pnpm prod:admin rooms:create --name "Le salon du jeudi"`.

## Les commandes

| Commande | Ce qu'elle fait |
|---|---|
| `rooms:create [--key XXXX-XXXX] [--name …]` | Crée un salon (clé tirée au hasard sans `--key`) et affiche sa clé, à donner aux joueurs |
| `rooms:validate <clé> [--name …]` | Valide un salon qu'un joueur a « créé » depuis l'extension (il est en attente) |
| `rooms:list [--search …]` | Les salons : joueurs, dernière activité |
| `rooms:delete <clé>` | Supprime un salon et tout ce qu'il contient |
| `accounts:find [--name …] [--room XXXX-XXXX] [--seen-after AAAA-MM-JJ]` | Retrouve des comptes (uuid, pseudos, salons, dates) ; jamais de code |
| `accounts:show <uuid>` | Le détail d'un compte |
| `accounts:reset-code <uuid>` | Donne au compte un nouveau code, affiché une seule fois ; l'ancien ne marche plus |
| `accounts:delete <uuid>` ou `accounts:delete --code XXXX-XXXX-XXXX-XXXX` | Efface un joueur et tout ce qui le concerne : compte, places dans les salons, messages, palmarès, livres publiés (et leurs aperçus dans le chat) |
| `credit:reset <clé> [--account <uuid>]` | Remet à zéro le crédit social d'un joueur, ou de tout le salon |
| `messages:delete <id>` | Retire un message (modération) : « Message retiré par un admin » |
| `media:delete <id>` | Retire une image, un sticker ou un emoji, partout où il sert |
| `decks <nom>` | Les créations de Paquets de cartes (jeux d'atouts, dos, noms de robots) des comptes de ce pseudo : id, nom, images, poids (un jeu de noms : ses noms) |
| `decks:delete <id>` | Supprime une création (modération) : ses images effacées, les salons qui la montraient reprennent le Classique à la donne suivante |
| `books:list [--account <uuid>] [--expiring]` | Les livres publiés en ligne (Ma Petite Histoire) : nom, titre, auteur, pages, poids, fin, adresse ; `--expiring` : ceux qui finissent dans les 7 jours |
| `books:show <nom\|id>` | Un livre, par le nom de son adresse ou son identifiant interne : adresse, auteur, dates, pages, fichiers |
| `books:delete <nom\|id>` | Retire un livre tout de suite (sur demande, après un abus) : il n'est plus en ligne, son nom est libre, ses fichiers effacés, ses aperçus retirés du chat de Slopesque et ses cartes passées hors ligne (les salons ouverts le voient aussitôt) |
| `books:stats` | Les livres en ligne, leur place, ceux qui finissent dans les 7 jours, les réglages |
| `media:stats` | La place prise par usage, les images du chat qui expirent dans les 24 h |
| `purge:run` | La purge planifiée tout de suite (messages et propositions de plus de 30 jours, images expirées, livres publiés arrivés à leur fin et fichiers de livres sans livre) |
| `services:check` | L'état de Postgres, Redis, RustFS, des clés externes, des livres publiés, et la place (alerte dès 90 %) |

## Les cas courants

**Un joueur a perdu son code.** Il te dit son pseudo et un salon où il joue :

```sh
pnpm prod:admin accounts:find --name Léa --room 4S3W-F2W2   # son uuid
pnpm prod:admin accounts:reset-code <uuid>                 # son nouveau code, à lui transmettre
```

**Faire disparaître un joueur** (il le demande, ou après un abus). Avec son code si tu l'as, sinon son uuid :

```sh
pnpm prod:admin accounts:delete --code XXXX-XXXX-XXXX-XXXX
```

Son compte, ses places dans les salons, ses messages, ses résultats du palmarès et ses livres publiés sont effacés ; ses panneaux ouverts
sont déconnectés. Les stickers et emoji qu'il a ajoutés restent au salon.

**Un salon « créé » depuis l'extension attend.** Le joueur te donne sa clé : `pnpm prod:admin rooms:validate <clé>`.

**La place se remplit.** Le serveur l'écrit dans son journal dès 90 % (`docker compose … logs server`), et refuse les
nouvelles images à 98 %. Voir ce qui prend la place, puis faire du ménage :

```sh
pnpm prod:admin media:stats
pnpm prod:admin purge:run           # ce qui a expiré, tout de suite
pnpm prod:admin media:delete <id>   # une image précise
```

**Un livre publié pose problème** (on te le signale : contenu illicite, hameçonnage). Son adresse donne son nom :
`<domaine des livres>/<nom>/`. L'adresse du domaine seule (`<domaine des livres>/`) est le livre de présentation,
livré avec le serveur (voir RELEASE.md) : aucune commande ne le retire.

```sh
pnpm prod:admin books:show <nom>          # son auteur, ses dates
pnpm prod:admin books:delete <nom>        # retiré tout de suite : « Ce livre n'est plus en ligne »
pnpm prod:admin accounts:delete <uuid>    # si besoin, son auteur (et tous ses livres)
```

`books:list` et `books:show` comptent les pages de deux façons : « 24 pages, 28 images de page » — les pages
intérieures, comme le studio les compte, puis les images de page du livre publié (couvertures comprises).

Un livre publié reste en ligne 30 jours (`BOOKS_TTL_DAYS`), puis la purge horaire l'efface, fichiers compris. Les livres
comptent dans la place du serveur : à 98 %, une nouvelle publication est refusée, les livres en ligne se lisent toujours.
**Un compartiment des livres par base** : la purge efface du compartiment des livres (`S3_BUCKET_BOOKS`) tout fichier
qu'aucun livre de sa base ne nomme (passé une heure : un envoi en cours garde les siens) ; deux serveurs sur deux bases
ne partagent jamais ce compartiment (les tests du serveur prennent le leur, son nom suivi de `-test`).

**Vérifier que tout va bien** : `pnpm prod:admin services:check`, ou `curl https://<ton domaine>/api/health`.

## Le journal d'admin

Il garde ce qu'un admin a fait (création et suppression de salon, nouveau code, effacement d'un joueur, modération) et
les changements de code faits par les joueurs eux-mêmes, pour suivre un problème. Il ne garde ni les parties, ni les
messages, ni aucun code.
