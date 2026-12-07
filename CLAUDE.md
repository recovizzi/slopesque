# Slopesque

Jeux entre amis dans un panneau flottant (extension MV3). V1 en développement : plan, specs et décisions dans
`openspec/changes/plan-slopesque-v1` (tâches en jalons, `tasks.md`) et `openspec/changes/define-game-concept` (le
concept, les règles des jeux). La maquette de référence (comportements, captures) est le dépôt voisin
`~/projects/semicirculardisk` (`apps/web/src/*.ts`, `extension/tools/shots.mjs`). Lire les specs avant de coder.

## Layout

| Dossier | Contenu |
|---|---|
| `apps/server` | NestJS 12 (ESM, TypeScript 6). `src/rooms` = le noyau des salons (`room-registry.ts` : salons en mémoire, présence, événements ; `room-hub.service.ts` : n'aiguille que l'entrée dans un salon, le reste étant des services : `room-loader`, `presence`, `room-host`, `social-credit`, `room-state`, `admin-notices`, `activity-switch`, `scores`, `votes` ; `activity.ts` : le contrat d'activité, `@RoomActivity()`, trouvé par la découverte de Nest ; les jeux de cartes : `@TableGame()`, `activities/cards/table.ts`), `src/activities/<activité>` = un module Nest par activité avec sa passerelle (`chat/`, Demi-disque, Roulette, `effects/`, `palmares/`, `poll/` — les sondages du chat, envoyés depuis l'application Sondage —, `richtext/` — les documents du chat ; `DocPrep`, la préparation d'un document, partagée — et `proposals/` — les Propositions : notes, ligne du chat, évènement `proposal` par joueur — : des modules sans activité, `cards/` : table commune + un module par jeu), `src/decks` (les paquets de cartes des joueurs : jeux d'atouts, dos et noms de robots ; l'apparence choisie par l'hôte : `activities/cards/look.service.ts`), `src/realtime` (connexion, `IntentRunner` commun aux passerelles), `src/chat` (messages, images, stickers, emoji, photos), `src/media` (images par usage, `/media/:id` ; un APNG composé image par image : `apng.ts`), `src/external` (GIF, aperçus de lien, la page du lecteur YouTube du chat `/embed/youtube/:id`, `safeFetch`), `src/accounts`, `src/admin.ts` (console), `src/db/schema.ts` (Drizzle, migrations dans `drizzle/` ; les tables des Propositions dans `proposals-schema.ts`, réexportées). Tests : `test/*.test.ts` lancent le vrai serveur (`dist/`) ; `test/core/` (le noyau) et `test/cards/` (la table et ses robots) montent les fournisseurs avec `@nestjs/testing`, sans base |
| `apps/web` | React + Vite, construit dans l'extension (couches et règles : `ARCHITECTURE.md`). `src/app/` (coque `App.tsx`, `store.ts` Zustand, `net.ts` Socket.IO, `styles.ts` = la liste ordonnée de toutes les feuilles de style), `src/design/` (la bibliothèque de composants — `Button`, `Field`, `Modal`, `Tabs`, `Icon`, `RichText`… —, en couches `tokens/` → `primitives/` → `composites/` → `game/`, sur les jetons de `tokens/tokens.css` ; `pnpm dev` puis `?kit` les montre en clair et en sombre, page rangée dans `src/app/kit/`, une section par fichier), `src/features/<fonctionnalité>/` (chat — ses commandes déclarées une fois dans `chat/commands/`, son lecteur YouTube gardé hors du message dans `chat/video/` —, apps — le mode applications : bandeau, sélecteur, registre chargé à la demande, mémoire sur l'appareil, `openApp(id, demande?)` / `useAppRequest` : la seule façon d'ouvrir une application avec une demande typée, sortie de retour `ReturnPath` —, poll, richtext — le Texte riche : `editor/` = l'éditeur réutilisable (Tiptap), `DocEditor` configuré par un profil (`DocEditorProfile`, `TEXT_PROFILE`), son brouillon gardé où l'hôte le dit (`DraftStore`), piloté par une poignée (`DocEditorHandle`), le salon lu par `editor/room.ts` seul ; `app/` = l'application Texte riche, son hôte (`doc:post` / `doc:edit`, `open.ts`) ; `view/` = le document rendu par React et la carte `DocCardView` ; `reader/` = le lecteur par sources (`registerReaderSource` / `openReader` ; `chat-reader.tsx` = la source du chat) et l'aperçu —, browser — le Navigateur —, proposals — Propositions : liste repliée et ordre, carte (`DocCardView`), couronnes (`CrownRating`), lecteur (source `proposal`), écriture par le profil `PROPOSAL_PROFILE` de l'éditeur du Texte riche, CSV (`csv.ts`), direct (`app/proposal-live.ts`), sa ligne de publication dans le chat (`chat/messages/ProposalLine.tsx`) —, decks — Paquets de cartes —, sound — le son : sources, lecteur de l'en-tête, réglages —, draw — le Dessin : `editor/` = l'éditeur réutilisable, un composant configuré par un profil (`EditorProfile`) dont l'hôte reçoit une poignée (`DrawEditorHandle`), ses outils au registre `tools/registry.ts` (un outil = un fichier + une ligne), ses niveaux de composition (`levels/`, `store/levels.ts`), l'évolution d'un calque (`motion/`), la frise et sa portée (`anim/`), Fabric seulement dans `editor/fabric/` derrière `DrawEngine` / `DrawRenderer`, paper.js seulement dans `editor/geometry/` ; `app/` = l'application, consommatrice de l'éditeur : accueil, projets, `storage/` (IndexedDB par portée), `export/` —, wheel, disk, cards + tdc/tarot/holdem/coinche, rooms, account, palmares, credit, vote, activity-picker : composants, styles, logique), `src/lib/*` (fonctions sans vue, `idb.ts` : l'enveloppe IndexedDB, sans DOM sauf la copie de secours, l'image allégée et le fichier enregistré `save-file.ts` : liens, texte en segments `rich-text.ts`, appareil, caches ; n'importe ni `features/` ni `app/`), `src/fx/` (effets canvas). `pnpm --filter @slopesque/web lint` vérifie aussi : pas de HTML texte, pas de couleur en dur, les contrôles de `design/`, pas d'élément construit à la main (`document.createElement`, `createRoot(`, `DOMParser`), le sens des imports de `lib/` et `design/` et ses couches, les frontières de l'éditeur du Dessin (`scripts/draw-boundaries.mjs` : il n'importe ni `app/`, ni une autre fonctionnalité ; `fabric` hors de `editor/fabric/`, paper.js hors de `editor/geometry/`), celle de l'éditeur du Texte riche (`scripts/richtext-boundaries.mjs` : `richtext/editor/` n'importe aucun hôte, ni `richtext/app/` ni `features/proposals/`) (`scripts/check-source.mjs` ; une vraie exception, justifiée, dans `scripts/source-allowlist.mjs` : `COLOURS_TS` — les couleurs des effets sur canvas, `fx/palette.ts` — et `DOM_BUILD` — racine de l'app, effets, vols de cartes et de jetons, canvas, copie de secours), et les garde-fous de la bibliothèque, stricts (`scripts/library-rules.mjs`, `scripts/library-check.mjs` : pas de re-style d'une classe de `design/`, pas de classe d'une autre fonctionnalité, jetons de mise en page, chaque export dans `?kit`, dans un test et utilisé ; une exception nommée avec sa raison d'une ligne dans `source-allowlist.mjs`, de `RESTYLE` à `DUPLICATE_BLOCKS`) |
| `apps/extension` | MV3 : `src/panel-core.js` (panneau), `panel.js` (icône, raccourci), `panel-auto.js` (« toutes les pages »), `background.js`, `media-scripts.js` (le son des sites : `media-hook.js`, `media-elements.js`, `media-web-audio.js` et `media-bridge.js`, enregistrés tant que l'accès à tous les sites est donné), `kept-icon.js` (la note sur l'icône d'un panneau gardé par le son), `unread.js` (la pastille de l'icône : alarme, `POST /api/unread`), `frame-rules.js` (les règles qui laissent le Navigateur afficher un site qui refuse les cadres), `sites.js` et `colors.js` (les sites et les couleurs que le service worker partage), `tools/build.mjs` (`tools/icons.mjs` : les PNG des icônes, `pnpm --filter @slopesque/extension icons`). `public-key.txt` et `extension-id.txt` fixent l'identifiant Chrome (la clé privée : `slopesque-crx.pem`, non versionnée) |
| `packages/shared` | constantes, schéma de l'environnement, protocole (zod + types) ; `media-wire.ts` (le son : port, évènements, réglage, sans zod, importé par les scripts de l'extension) |
| `packages/engines` | règles pures testées : code, clés, couleurs, liens, votes, crédit, Demi-disque, Sondage (celui du chat), Roulette, Trou du cul, places à table et noms des robots (`BotNames`), Tarot, Texas Hold'em et Coinche (vues par place, robots par niveau ; `pnpm tarot:duel`, `pnpm holdem:duel`, `pnpm coinche:duel` les mesurent) |
| `packages/draw` | le modèle pur du dessin (Dessin, add-draw-app, add-draw-motion) : document v2 (zod ; un v1 lu par `upgrade.ts`), formats, profil d'éditeur, opérations (`ops/`), `levels/` (l'arbre des calques — une composition contient ses calques et sa frise — et la lentille de niveau : une composition vue comme un document), historique (un pas = le document entier et son niveau ; ses pas gardés avec le projet : `kept-history.ts` sur `delta.ts`), géométrie (`geometry/` : boîtes, « Libre », forme → chemin, Bézier, aimantation), couleurs, `mix/` (le plan d'un mixage; ce qui varie dans le temps cuit en un calque animé, « Figer en images » : le modèle dit quoi rendre, le web rend, le modèle prend les images), `anim/` (frise, plages, tampons, admission, multiplexeurs WebP animé et APNG ; l'évolution calculée à chaque image — `layerAt`, amortis, OKLab, rotation à sens, appariement des tracés, texte — et la vue de l'image `frameView` / `settleFrameEdit` ; ses opérations dans `ops/motion.ts`), `svg/` (écrire et lire du SVG) ; sans DOM ni I/O ; dépend de `packages/shared` (`CARD_SHAPES`), zod, perfect-freehand |
| `tests/e2e` | Playwright : deux joueurs avec la vraie extension contre le serveur (`E2E_STACK=1` : contre la pile de production locale), huit suites (`run`, `polls`, `proposals`, `cards`, `holdem`, `coinche`, `decks`, `draw`, leurs étapes dans le dossier du même nom) ; `kit.mjs` (captures de la page `?kit`), `visual/` (preuve visuelle d'un changement, `README.md`) |
| `infra` | `docker-compose.yml` (dev, 127.0.0.1 : Postgres 23432, Redis 23379, RustFS 23900), `docker-compose.prod.yml` (un seul port public), `docker-compose.proxy.yml` (le réseau du proxy), `deploy.sh` et `caddy.sh` (copiés sur la machine par `pnpm deploy:prod` : démarrage, site ajouté à Caddy), `Caddyfile.template` |
| `tools` | `dev.mjs`, `doctor.mjs`, `stack.mjs`, `deploy.mjs`, `release.mjs`, `env.mjs` (la configuration lue par les outils), `release-guard.mjs` (le garde-fou du protocole de `pnpm release`), `workspace.mjs` (les paquets que la version change), `scan-secrets.mjs`, `check-size.mjs` (≤ 300 lignes par fichier, lancé par le `lint` de chaque paquet et par `pnpm lint:tools`, qui vérifie aussi les types des outils : `tools/tsconfig.json`) |

## Commandes

```sh
pnpm dev                 # services Docker, paquets, serveur :23100, web :23173 (surveillés)
pnpm doctor              # état des services et des clés
pnpm format              # Prettier sur tout le dépôt (`pnpm format:check` : la vérification, en tête de `pnpm check`)
pnpm check               # format + typecheck + lint + tests (turbo ; les tests serveur ont besoin de `pnpm services:up` ;
                         # TEST_PORT_OFFSET=1000 décale leurs ports, pour deux suites à la fois)
pnpm test:tools          # tests des outils de tools/ (node --test, dont le garde-fou de release), lancés par `pnpm check`
pnpm build && pnpm --filter @slopesque/e2e e2e   # bout en bout (deux navigateurs) ; build = « Slopesque (dev) », SLOPESQUE_RELEASE=1 = la publiée
pnpm stack:up / stack:admin <cmd> / stack:logs / stack:down   # la pile de production sur le Docker local (:23180)
pnpm e2e:stack           # les suites e2e contre cette pile (E2E_STACK=1)
pnpm services:down       # arrête les services Docker de développement
pnpm prod:admin <cmd>    # une commande d'admin sur la machine du projet (alias SSH et compte dans .env ; voir ADMIN.md)
pnpm release [patch|minor|major|X.Y.Z] [--only extension|server] [--min-extension] [--dry-run] [--yes]   # une version : tag → CI Release (voir RELEASE.md)
pnpm admin <cmd>         # console d'admin (dev)
pnpm db:generate         # nouvelle migration après un changement de src/db/schema.ts
pnpm db:check            # le schéma a sa migration : drizzle-kit génère dans une copie temporaire de drizzle/ et échoue
                         # si une migration en sortirait (lancé par le lint du serveur, donc par pnpm check et la CI) ;
                         # les migrations s'appliquent seules au démarrage du serveur (src/db/migrate.ts, sous verrou)
pnpm deploy:prod         # déploiement (--check, --init la 1re fois, --dry-run ; dans un terminal ; voir RELEASE.md)
```

## Règles

1. **Specs d'abord** : une règle ou une décision passe par `openspec/` ; ne pas trancher seul une question ouverte.
2. **Langues** : UI, specs et docs en français ; code, commentaires et noms en anglais.
3. **Dépôt public** : aucun secret, aucune adresse de serveur, aucun compte dans le dépôt. Secrets dans `.env` (ignoré)
   ou dans les environnements GitHub ; actions en attente de l'utilisateur dans `MANQUES.md` (ignoré, à tenir à jour).
4. **Le serveur fait foi** : le client envoie des intentions, le serveur valide avec `packages/engines` et ne diffuse
   jamais une information cachée (mains, rayon de l'hôte avant la révélation…).
5. **Repli** : tout service externe ou facultatif (GIF, Redis, RustFS) peut manquer sans tout casser ; message clair.
6. **ESM partout** : imports relatifs avec l'extension `.js` dans les paquets et le serveur.
7. **Jetable** : pas de sauvegarde, fichiers sans usage supprimés aussitôt, et c'est dit.
8. Conventional commits (`feat:`, `fix:`, `chore:`…), en anglais.
9. **Interface** : les pièces de `design/` (jamais une classe `btn`, `field`, `modal`… refaite à la main), le texte d'un
   joueur rendu par React (`RichText`), jamais de HTML texte. Une feuille de style vit à côté de sa fonctionnalité et
   s'ajoute à la liste de `app/styles.ts` (pas d'`import` CSS dans un composant) ; couleurs : un jeton, ou une propriété
   nommée en tête de la feuille de la fonctionnalité.
10. **Garde-fous** (le `lint` de chaque paquet, sur tout son dossier : sources, tests, scripts ; `pnpm lint:tools` pour
   `tools/` à la racine, lancé par `pnpm check` juste après `format:check`) : ESLint
   (`eslint.config.js` : pas d'`any`, pas de `as unknown as`, règles des hooks React et dépendances des effets
   complètes — une valeur laissée hors des dépendances exprès se lit par `useEffectEvent`, appelé depuis un `useEffect` ou
   un écouteur, jamais depuis un `useLayoutEffect` ; et toutes les règles du React Compiler de `recommended-latest` —
   `refs`, `purity`, `immutability`, `set-state-in-effect`… — en erreur : une règle ne se désactive que pour une ligne,
   `eslint-disable-next-line <règle> -- <raison>`, pour un vrai faux positif) ; formatage Prettier (`.prettierrc.json`, vérifié par
   `pnpm format:check` ; ni les docs Markdown ni les données générées) ; 300 lignes au plus par
   fichier (`tools/check-size.mjs`, sinon un commentaire `size-exception: <pourquoi>` en tête).

## Méthode de travail personnelle

Si présent, `CLAUDE.perso.md` (local, non versionné) définit la méthode de travail du poste (backlog local `.ai-docs/`) :

@CLAUDE.perso.md
