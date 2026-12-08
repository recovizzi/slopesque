# Slopesque

Jeux entre amis dans un panneau flottant (extension MV3). V1 en développement : plan, specs et décisions dans
`openspec/changes/plan-slopesque-v1` (tâches en jalons, `tasks.md`) et `openspec/changes/define-game-concept` (le
concept, les règles des jeux). La maquette de référence (comportements, captures) est le dépôt voisin
`~/projects/semicirculardisk` (`apps/web/src/*.ts`, `extension/tools/shots.mjs`). Lire les specs avant de coder.

## Layout

| Dossier | Contenu |
|---|---|
| `apps/web` | React + Vite, construit dans l'extension (couches et règles : `ARCHITECTURE.md`). `src/app/` (coque `App.tsx`, `store.ts` Zustand, `room-events.ts` le réducteur des évènements, `session.ts` les sélecteurs du salon, `net.ts` Socket.IO en morceaux — `socket.ts`, `request.ts`, `room-session.ts`, `upload.ts` —, `styles.ts` = la liste ordonnée de toutes les feuilles de style), `src/design/` (la bibliothèque de composants — `Button`, `Field`, `Modal`, `Tabs`, `Icon`, `RichText`… —, en couches `tokens/` → `primitives/` → `composites/` → `game/`, sur les jetons de `tokens/tokens.css` ; `pnpm dev` puis `?kit` les montre en clair et en sombre, page rangée dans `src/app/kit/`, une section par fichier), `src/features/<fonctionnalité>/` (chat — ses commandes déclarées une fois dans `chat/commands/`, son lecteur YouTube gardé hors du message dans `chat/video/`, la ligne d'un message `messages/Line.tsx`, la carte d'un document `docs/`, la source de la visionneuse `pictures/` —, pickers — les fenêtres du champ de saisie : `emoji/`, `gifs/`, liens, suggestions sur le composite `SuggestList` —, viewer — la visionneuse d'image par sources (`registerViewerSource` / `openViewer`) —, apps — le mode applications : bandeau, sélecteur, registre chargé à la demande, mémoire sur l'appareil (`appSlot`, validée à la lecture), surface publique `api`/`open`/`catalog`/`guards`/`testing` (contrôle 13 de `check-source`), `openApp(id, demande?)` / `useAppRequest` : la seule façon d'ouvrir une application avec une demande typée, sortie de retour `ReturnPath` —, poll, richtext — le Texte riche, deux entrées : `index.ts` (légère : modèle, carte, lecteur, `sendDoc`) et `editor/index.ts` (lourde : Tiptap), personne d'autre n'entre plus avant ; `editor/` = l'éditeur réutilisable (Tiptap), `DocEditor` configuré par un profil (`DocEditorProfile`, `TEXT_PROFILE`), son brouillon gardé où l'hôte le dit (`DraftStore`), piloté par une poignée (`DocEditorHandle`), le salon reçu de l'hôte par la prop `room` (`editor/room.ts`, construit par `useRoomForEditor`), ses choix (`picks.tsx`) propres à chaque éditeur ; `app/` = l'application Texte riche, son hôte (`doc:post` / `doc:edit`, `open.ts`) ; `view/` = le document rendu par React et la carte `DocCardView` ; `reader/` = le lecteur par sources (`registerReaderSource` / `openReader` ; `chat-reader.tsx` = la source du chat) et l'aperçu —, browser — le Navigateur —, proposals — Propositions : liste repliée et ordre, carte (`DocCardView`), couronnes (`CrownRating`), lecteur (source `proposal`), écriture par le profil `PROPOSAL_PROFILE` de l'éditeur du Texte riche, CSV (`csv.ts`), direct (`app/proposal-live.ts`), sa ligne de publication dans le chat (`chat/messages/ProposalLine.tsx`) —, decks — Paquets de cartes —, sound — le son : sources, lecteur de l'en-tête, réglages —, draw — le Dessin : `editor/` = l'éditeur réutilisable, un composant configuré par un profil (`EditorProfile`) dont l'hôte reçoit une poignée (`DrawEditorHandle`), ses outils au registre `tools/registry.ts` (un outil = un fichier + une ligne), ses niveaux de composition (`levels/`, `store/levels.ts`), l'évolution d'un calque (`motion/`), la frise et sa portée (`anim/`), Fabric seulement dans `editor/fabric/` derrière `DrawEngine` / `DrawRenderer`, paper.js seulement dans `editor/geometry/` ; `app/` = l'application, consommatrice de l'éditeur : accueil, projets, `storage/` (IndexedDB par portée), `export/` —, wheel, disk, cards + tdc/tarot/holdem/coinche, rooms, account, palmares, credit, vote, activity-picker : composants, styles, logique), `src/lib/*` (fonctions sans vue, sans DOM sauf la copie de secours et le fichier enregistré `save-file.ts` ; `idb.ts` : l'enveloppe IndexedDB ; liens, texte en segments `rich-text.ts`, `mentions.ts`, `text.ts`, `media-url.ts`, `bytes.ts` (la taille d'un fichier), `message-data.ts` (les messages lus par leur donnée : vote, sondage, crédit, document), appareil, caches, `ext.ts` et `site-access.ts` : l'extension ; n'importe ni `features/` ni `app/`), `src/fx/` (effets canvas). `pnpm --filter @slopesque/web lint` vérifie aussi : pas de HTML texte, pas de couleur en dur, les contrôles de `design/`, pas d'élément construit à la main (`document.createElement`, `createRoot(`, `DOMParser`), le sens des imports de `lib/` et `design/` et ses couches, les frontières de l'éditeur du Dessin (`scripts/draw-boundaries.mjs` : il n'importe ni `app/`, ni une autre fonctionnalité ; `fabric` hors de `editor/fabric/`, paper.js hors de `editor/geometry/` ; l'application n'entre dans `app/export/` et `app/storage/` que par leur `index.ts`), celle de l'éditeur du Texte riche (`scripts/richtext-boundaries.mjs` : `richtext/editor/` n'importe aucun hôte, ni `richtext/app/` ni `features/proposals/`, ne lit que ce que `EDITOR_MAY` liste et pas la coque `app/` (hors le type d'usage d'envoi) ; hors du dossier, seulement les deux entrées ou `app/RichTextApp` chargé à la demande) (`scripts/check-source.mjs` ; une vraie exception, justifiée, dans `scripts/source-allowlist.mjs` : `COLOURS_TS` — les couleurs des effets sur canvas, `fx/palette.ts` — et `DOM_BUILD` — racine de l'app, effets, vols de cartes et de jetons, canvas, copie de secours), et les garde-fous de la bibliothèque, stricts (`scripts/library-rules.mjs`, `scripts/library-check.mjs` : pas de re-style d'une classe de `design/` (ses racines sont lues dans ses feuilles) ni d'un contrôle par un sélecteur d'élément, pas de `!important`, pas de classe d'une autre fonctionnalité, pas de fichier déposé lu à la main (`useFileDrop`), « réduire les animations » lu par `lib/motion.ts` seul, jetons de mise en page, chaque export dans `?kit`, dans un test et utilisé, pas d'import d'un fichier de `design/` hors du baril `design/index.ts` ; une exception nommée avec sa raison d'une ligne dans `source-allowlist.mjs`, de `RESTYLE` à `DUPLICATE_BLOCKS` ; les scripts lisent le source par `scripts/source-scan.mjs` et ont chacun leur test `scripts/*.test.mjs`), la liste unique des feuilles (`app/styles.ts` ; `app/dev-styles.ts` pour `?kit` et le labo du Dessin, hors de l'extension), et que `src/testing/` (`roomState()`, `account()`, `member()`, `fakeNet`) remplace tout `as RoomState` des tests (ESLint ; `src/test-setup.ts` démonte ce qu'un test rend) |
| `packages/shared` | constantes, schéma de l'environnement, protocole (zod + types) ; `pacing.ts` (sous-chemin `@slopesque/shared/pacing` : les durées des animations des tables, que les robots du serveur attendent) ; `media-wire.ts` (le son : port, évènements, réglage, sans zod, importé par les scripts de l'extension) ; `syntax.ts` (sous-chemin `@slopesque/shared/syntax` : émoji, mentions, parcours des documents) |
| `packages/engines` | règles pures testées : code, clés, couleurs, liens, votes, crédit, Demi-disque, Sondage (celui du chat), Roulette, Propositions (la note), Trou du cul, places à table et noms des robots (`BotNames`), Tarot, Texas Hold'em et Coinche (vues par place, robots par niveau ; `pnpm tarot:duel`, `pnpm holdem:duel`, `pnpm coinche:duel` les mesurent) |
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
                         # chaque suite prend un port libre : deux worktrees à la fois sans conflit ; ils n'écrivent
                         # jamais dans la base ni le Redis du développement : leur base est celle de DATABASE_URL
                         # suffixée de `_test` (créée et migrée au lancement), leur Redis la base TEST_REDIS_DB, sinon
                         # celle de REDIS_URL si elle n'est pas 0, sinon 1)
pnpm test:tools          # tests des outils de tools/ (node --test, dont le garde-fou de release et les scripts de infra/ sur un faux
                         # docker), lancés par `pnpm check`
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
pnpm deploy:prod         # déploiement (--check, --init la 1re fois, --dry-run, --image X.Y.Z|local — par défaut la dernière
                         # version publiée du serveur ; dans un terminal ; voir RELEASE.md)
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
