# Slopesque

Des jeux entre amis dans un panneau flottant du navigateur. Un salon s'ouvre sur le **Chat** ; on y lance le
**Demi-disque** (placer un mot entre deux extrémités), une **Roulette**, des **Cartes** (Trou du cul, Tarot, Texas
Hold'em, Coinche) ou une page web intégrée ; chacun a aussi ses **applications** : envoyer un **Sondage** ou un
**Texte riche** dans le chat, des **Propositions** notées par le salon, **Dessin** (dessins et animations), **Paquets de
cartes**, et **Ma Petite Histoire** (des livres illustrés, à télécharger ou à publier en ligne). Pas de compte ni de mot
de passe : un **code utilisateur** relie la sauvegarde d'un joueur sur ses appareils.

> Statut : **V1 jouable en local** (chat, Demi-disque, Roulette, Trou du cul, Tarot à 4 et 5, Texas Hold'em de 2 à 8,
> Coinche, palmarès ; les applications Sondage, Navigateur, Texte riche, Stickers et emoji, Propositions, Dessin,
> Paquets de cartes et Ma Petite Histoire). Le concept et ses décisions sont dans [`openspec/`](openspec/) ; la
> maquette de référence vit dans le dépôt `semicirculardisk`.

## Monorepo

| Dossier | Contenu | Stack |
|---|---|---|
| [`apps/server`](apps/server) | API, temps réel, tâches planifiées, commandes d'admin | NestJS, Socket.IO, Drizzle |
| [`apps/web`](apps/web) | L'app du panneau, construite dans l'extension | React, Vite, Zustand |
| [`apps/extension`](apps/extension) | Extension MV3 Chrome / Edge / Firefox | esbuild, web-ext |
| [`packages/shared`](packages/shared) | Types, constantes, schémas du protocole et de la configuration | zod |
| [`packages/engines`](packages/engines) | Règles des jeux et robots, sans entrée-sortie | TypeScript |
| [`packages/draw`](packages/draw) | Le modèle du Dessin, pur : document, opérations, animation | zod, perfect-freehand |
| [`packages/book`](packages/book) | Le modèle de Ma Petite Histoire, pur : livre, pages, sons, EPUB, PDF | zod |
| [`packages/book-reader`](packages/book-reader) | Le lecteur 3D d'un livre, et le lecteur autonome d'un livre téléchargé ou publié | three.js |
| [`infra`](infra) | Docker Compose (développement, production) | Postgres, Redis, RustFS |

## Développer

Prérequis : Node 22+, pnpm 10, Docker.

```sh
pnpm install
pnpm dev        # services Docker + serveur (http://localhost:23100) + app (http://localhost:23173)
pnpm doctor     # ce qui marche, ce qui est en mode dégradé, ce qu'il faut faire
pnpm check      # types, lint, tests (les tests du serveur utilisent les services Docker)
pnpm db:check   # le schéma a sa migration (sinon : pnpm db:generate) ; lancé aussi par pnpm check
pnpm build
pnpm --filter @slopesque/e2e e2e   # bout en bout : deux joueurs avec la vraie extension
```

Sans `.env`, tout tourne avec les valeurs de développement de [`.env.example`](.env.example). Les clés externes
(GIF) sont facultatives : sans elles, la fenêtre GIF dit pourquoi elle est vide.

## Deux façons de lancer Slopesque en local

| | `pnpm dev` (développement) | `pnpm stack:up` (la version de production, sur Docker) |
|---|---|---|
| Serveur | sur ta machine, **http://localhost:23100**, relancé à chaque modification | dans Docker, **http://localhost:23180** |
| Données | conteneurs `slopesque-dev-*` (Postgres, Redis, RustFS) | conteneurs `slopesque-*`, base et images à part |
| Console d'admin | `pnpm admin <commande>` | `pnpm stack:admin <commande>` |

Ce sont **deux serveurs différents, avec deux bases** : un salon créé avec `pnpm stack:admin` n'existe que sur
`:23180`, un salon créé avec `pnpm admin` que sur `:23100`. Dans l'extension, l'adresse du serveur (premier lancement,
ou onglet Extension) doit être celle du serveur où le salon a été créé.

Valider un salon qu'un joueur a « créé » (il attend, avec sa clé) : `pnpm admin rooms:validate ABCD-EFGH --name "Son nom"`
(ou `pnpm stack:admin rooms:validate …`). Le joueur clique ensuite « Réessayer ».

## Deux extensions côte à côte : la publiée et « Slopesque (dev) »

Deux extensions distinctes, installées ensemble : chacune a son identifiant, donc **son propre stockage, son propre
compte (code utilisateur) et son serveur**. Rien à basculer : on ouvre l'une ou l'autre.

| | **Slopesque** (la publiée) | **Slopesque (dev)** |
|---|---|---|
| Construite par | la CI de release seulement (`SLOPESQUE_RELEASE=1`) | `pnpm build` |
| Repère | icône bleue | icône orange marquée « DEV », « Slopesque (dev) » dans le panneau |
| Identifiant | Chrome : fixé par la clé (`flplhoclphjglaebgoabfijfbffbcmbj`) ; Firefox : `slopesque@recovizzi` | Chrome : tiré du dossier chargé ; Firefox : `slopesque-dev@recovizzi` |
| Serveur proposé au premier lancement | le serveur public | `http://localhost:23100` (`pnpm dev`) |
| S'installe depuis | les fichiers de la [release GitHub](https://github.com/recovizzi/slopesque/releases), **dans un dossier à part** | `apps/extension/dist/extension` (Chrome), `apps/extension/dist/extension-firefox` (Firefox) |

> **Ne charge jamais la publiée depuis `apps/extension/dist/`** : chaque `pnpm build` réécrit ce dossier, et
> l'extension qui le lit devient « Slopesque (dev) » (icône et contenu). Pour la publiée : dézippe
> `slopesque-chrome-X.Y.Z.zip` dans un dossier hors du dépôt (par exemple `~/slopesque-release`), puis « Charger
> l'extension non empaquetée » sur ce dossier ; sous Firefox, le `.xpi` signé. Une nouvelle version : remplacer le
> contenu de ce dossier, puis « Recharger ».

Charger « Slopesque (dev) » :

1. `pnpm dev` (serveur sur :23100), puis `pnpm build` dans un autre terminal ;
2. Chrome / Edge : `chrome://extensions` → mode développeur → « Charger l'extension non empaquetée » →
   `apps/extension/dist/extension` (garde ce dossier au même endroit : l'identifiant en dépend). Firefox :
   `about:debugging` → « Ce Firefox » → « Charger un module complémentaire temporaire » →
   `apps/extension/dist/extension-firefox/manifest.json` (retiré à la fermeture de Firefox : le recharger à chaque
   démarrage). En dev, Firefox bloque la connexion du panneau au serveur local (accès au réseau local depuis un site
   public) : `about:config` → `network.lna.enabled` à `false` sur le Firefox de test (la production, sur une adresse
   publique, n'est pas concernée) ;
3. un salon de test : `pnpm admin rooms:create --name "Salon dev"` donne sa clé, à ajouter dans le panneau ;
4. après une modification : `pnpm build`, puis « Recharger » sur la carte de l'extension.

Les deux raccourcis valent Alt+Maj+S : Chrome n'en garde qu'un, change l'autre dans `chrome://extensions/shortcuts`.
`SLOPESQUE_RELEASE=1 pnpm build` reproduit la publiée en local (pour la vérifier), dans le même dossier
`dist/` : refaire `pnpm build` ensuite.
Retirer une extension efface son stockage : note d'abord ton code utilisateur (Profil → Compte) pour retrouver ton
compte ensuite.

## La version de production sur ta machine

```sh
pnpm stack:up                                   # construit et lance la pile (port 23180), écrit infra/.env avec des secrets tirés au hasard
pnpm stack:admin rooms:create --name "Mon salon"   # crée un salon, affiche sa clé
pnpm stack:logs                                 # journaux du serveur
pnpm stack:down
```

Dans « Slopesque (dev) » (chargée depuis `apps/extension/dist/extension`) : onglet **Extension** → **Serveur** →
`http://localhost:23180`, puis « + Ajouter » avec la clé du salon. Seul le port du serveur est exposé ; Postgres, Redis
et RustFS restent sur le réseau interne de Docker. Les livres publiés de cette pile se lisent sur le même port, par
`http://127.0.0.1:23180` (un autre hôte, le même serveur : `BOOKS_PUBLIC_URL` dans `infra/.env`).

## Exploitation

- **Aucune sauvegarde.** Une base, un disque ou un salon supprimés ne se récupèrent pas : le projet est volontairement
  jetable. Une sauvegarde éventuelle se fait à la main, hors du projet.
- Conservation : messages du chat et propositions 30 jours, images du chat 7 jours, stickers, emoji et photos tant qu'ils
  servent, livres publiés en ligne 30 jours (prolongeables). Les livres de Ma Petite Histoire restent sur l'appareil du
  joueur (le fichier `.mph` pour les sauvegarder).
- Administration : seulement en console sur le serveur (`pnpm admin <commande>`), pas de panneau d'admin.

## Licence

[MIT](LICENSE).

## Administrer le serveur

Voir [ADMIN.md](ADMIN.md) : les commandes d'admin (salons, comptes, modération, place), et `pnpm prod:admin <commande>`
pour les lancer sur la machine du projet depuis ton ordinateur.

## Publier une version

Voir [RELEASE.md](RELEASE.md) : `pnpm release` (patch, minor, major ; tout, l'extension ou le serveur) crée le tag,
GitHub publie l'extension, l'image du serveur, et déploie après ton approbation.
