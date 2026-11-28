## 1. Fondations

- [x] 1.1 [e2e] Port réglable (`E2E_PORT`) ; captures de référence prises sur `main` avant la refonte
- [x] 1.2 [web] `design/tokens.css` et `design/base.css` tirés de `style.css` (valeurs actuelles, nommées)
- [x] 1.3 [web] Composants de base dans `design/` (Button, IconButton, Field, TextInput, Select, Checkbox, Segmented, Tabs, Modal, Drawer, Menu/Popover, Chip, Badge, Card, Timer, Avatar, Who, Icon, EmptyState, Note), mêmes classes CSS, page `?kit`
- [x] 1.4 [web] `Icon` sur un registre de tracés SVG (fin des icônes en chaînes)
- [x] 1.5 [web] Texte des messages en segments (liens, emoji, codes, emoji personnalisés) rendu par un composant, testé
- [x] 1.6 [web] Squelette `app/` et `features/`, `style.css` découpé par fonctionnalité ; contrôles de lint « zéro HTML texte » (liste d'exceptions provisoire) et « 300 lignes »

## 2. Serveur : modules d'activité

- [x] 2.1 [server] Noyau `RoomRegistry` (salons en mémoire, présence, émission, `say`, `saveRules`) et contrat `Activity` (jeton `ACTIVITIES`), `IntentRunner` commun
- [x] 2.2 [server] Modules Demi-disque, Sondage (+ sondages du chat), Roulette, intégrations, effets, Palmarès, avec leurs passerelles
- [x] 2.3 [server] Module Cartes : table commune (places, robots, rythme, exclusion, habillage des atouts) et modules Trou du cul, Tarot, Texas Hold'em, Coinche
- [x] 2.4 [server] Chat (messages, images, stickers, emoji, photo) et `RoomHub` réduit à l'aiguillage (rejoindre, état, activité, votes, hôte, crédit, avis de la console)

## 3. Interface : fonctionnalités en React

- [x] 3.1 [web] Sondage (composition, réponse, gradient SVG, résultats, carte du chat) et Roulette (roue, éditeur, tirage)
- [x] 3.2 [web] Cartes : carte SVG, main en éventail, places, table commune, règles ; Trou du cul et Tarot (habillage des atouts)
- [x] 3.3 [web] Cartes : Texas Hold'em (jetons, mises, annonce de la main) et Coinche (enchères, plis, décompte)
- [x] 3.4 [web] Chat (liste, message, réponse, réactions, pièces jointes, aperçus de liens, menu +), fenêtre GIF en composant, emoji, votes, crédit social
- [x] 3.5 [web] Demi-disque et Amphithéâtre, Palmarès, salons, compte et code, choix d'activité, intégrations
- [x] 3.6 [web] `App` découpé (`app/` : coquille, réglages par onglet, pages d'état)

## 4. Nettoyage et documentation

- [x] 4.1 [web] Retrait de `LiveHtml`, `Html`, `lib/html.ts`, des `*-view.ts` ; exceptions du lint vidées
- [x] 4.2 [all] `ARCHITECTURE.md` (couches, contrat d'activité, bibliothèque de composants, où ranger quoi), CLAUDE.md et README à jour
- [x] 4.3 [all] Revue finale : e2e complets, captures comparées à la référence, tailles de fichiers → repris par 5.1 et 5.8

## 5. Révision complète (élargissement du 2026-11-26)

- [x] 5.1 [all] Vérification de la refonte de l'interface : e2e complets (dev puis pile locale), `security.test.ts`, captures comparées
- [x] 5.2 [shared] Protocole découpé par domaine (`protocol/`), réexporté ; test d'égalité du registre des intentions
- [x] 5.3 [shared] Vues des jeux tirées des types des moteurs ; plus aucun `as unknown as` entre protocole et moteurs
- [x] 5.4 [engines] `tarot.ts`, `tarot-ai.ts`, `holdem.ts` découpés (≤ 300 lignes), mêmes tests et mêmes duels
- [x] 5.5 [all] Garde-fous : taille des fichiers sur tout le monorepo, `react-hooks`, `no-explicit-any`, extension en `// @ts-check` (extension en `@ts-check` : fait)
- [x] 5.6 [all] Prettier appliqué (commit à part) et `prettier --check` dans `pnpm check`
- [x] 5.7 [web] Tests de la logique pure du Hold'em et de la Coinche (`holdem/model.ts`, `coinche/model.ts`)
- [x] 5.8 [all] Revue finale : e2e complets contre la pile locale, captures, tailles, docs (ARCHITECTURE.md, CLAUDE.md)

## 6. Reprise du 2026-11-26 (audit : décisions 12 à 15)

- [x] 6.1 [server] Le noyau ne nomme aucune activité : contrat `Activity` et contrat de jeu (libellé, prête, clé de points, même session, places et réglages par défaut, libellé de manche), catalogue par domaine du protocole
- [x] 6.2 [server] `ACTIVITIES` et jeux de la table inscrits par Nest (découverte ou fournisseur multiple), inscriptions en `onModuleInit` ; plus de câblage mutable caché (`io`, aiguillage, GIF, version)
- [x] 6.3 [server] `RoomHub` réduit à l'aiguillage (présence, hôte, crédit, avis de la console en services) ; `RoomRegistry` allégé ; `CoreModule` découpé en modules par domaine
- [x] 6.4 [server] Aucun `any`, `jsonb` typé, tests serveur vérifiés par `tsc` et le lint, tests du noyau avec `@nestjs/testing` (fait sauf les tests du noyau, repris en 6.3)
- [x] 6.5 [web] Contrôles de la bibliothèque partout (plus d'élément de formulaire ni de classe `btn` à la main hors `design/`), onglets en `Tabs` ; `check-source` le vérifie
- [x] 6.6 [web] Couleurs des `.ts` / `.tsx` en jetons ou propriétés nommées (palette des effets) ; `check-source` le vérifie ; code mort retiré ; feuille du `?kit` rangée
- [x] 6.7 [all] `packages/engines` sans dépendance interne (`KEY_ALPHABET` déménagé), préalable à 5.3
- [x] 6.8 [all] Restes de 6.1 : ce qui n'est qu'au Tarot quitte la table commune (`tarot:tricks`, `tarot:art`, habillage des atouts) ; l'interface lit les noms des jeux et des activités dans le catalogue du protocole (fin des copies dans `app/settings/texts.ts`, `activity-picker/kinds.ts`, `lib/commands.ts`…) ; `COINCHE_TARGETS`, `HOLDEM_STACKS`, `HOLDEM_EVERY` tirés des moteurs
- [x] 6.9 [server] Les jeux de cartes injectent `RoomVoice`, `RoomMembers`, `Scores` (fin des raccourcis du registre) ; `Votes.launch` et `ChatPolls` écrivent leurs lignes par `ChatService` ; bug : `last_seen_at` jamais écrit à la fin du délai de grâce (requête Drizzle non attendue), corrigé et testé
- [x] 6.10 [e2e] `holdem.mjs` robuste : la mise de l'essai lit la relance minimale au lieu de supposer +100 ; « Terminer la partie » introuvable (à comprendre)
- [x] 6.11 [all] Restes des garde-fous : `tests/e2e/run.mjs` (439 lignes) découpé par jalon ; les scripts racine `tools/*.mjs` lintés (et corrigés : `doctor.mjs`) ; règles du React Compiler (`eslint-plugin-react-hooks` v7 : 26 signalements) étudiées et décidées

## 7. Revue finale : écarts trouvés par les audits indépendants (2026-11-26)

- [x] 7.1 [web] Fin des restes de transition : `GifPop`, `EmojiPop` et la prop `pop` remplacés par des composants (`GifPicker`, une fenêtre emoji en React) ; l'infobulle (`hover.ts`) et la fenêtre emoji (`picker.ts`) en React ; `check-source` refuse `document.createElement` / `createRoot` hors des exceptions nommées (effets, vols de cartes, canvas) ; feuille du `?kit` rangée
- [x] 7.2 [web] Nettoyage : noms des jeux et des activités tirés du catalogue (titres des tables, des règles, `preDealTitle`, commandes) ; états remis à zéro par une `key` ou dérivés, plus par un effet ; pas de `Date.now()` dans un rendu ; sélecteurs CSS et exports morts retirés ; tests des aides de `lib/`
- [x] 7.3 [server, shared] Les réglages propres à un jeu (règles du Hold'em, objectif de la Coinche, donne, décompte de la Coinche, joueurs du Tarot) déclarés par le jeu (augmentation de types, même fil) ; listes du protocole tirées d'une seule source (activités, modes, `holdem:act`, `coinche:say`) ; raccourcis restants du registre retirés ; snapshot étendu aux constantes
- [x] 7.4 [server] Chaque table écrite par son service (messages par `ChatService`, salons par `RoomsService`, membres par `RoomMembers`) ; code mort ; minuteurs arrêtés à l'arrêt du serveur ; tests du noyau (votes, aiguillage d'activité, points, chargement)
- [x] 7.5 [engines, outillage, docs] Utilitaires communs des moteurs (paquet de cartes, libellés, niveaux des robots) ; `holdem-ai.ts` découpé ; lint de l'extension sans build préalable ; docs exactes (CLAUDE.md, ARCHITECTURE.md, décisions 8, 9, 14)
- [x] 7.6 [all] Vérification finale : `pnpm check`, e2e (dev et pile locale), captures
- [x] 7.7 [server] Bug : un coup impossible d'un robot (Coinche, repli `legal[0]`) levait une erreur dans un minuteur et arrêtait tout le serveur — cause corrigée, et aucun minuteur de jeu ne peut plus faire tomber le serveur
- [x] 7.8 [server] Les trois derniers raccourcis du registre (`emit`, `activity`, `scope`) retirés de leurs appelants (chat, votes, aiguillage, sondage du chat) ; niveaux des robots tirés des moteurs
- [x] 7.9 [server] Aucun minuteur du serveur ne peut faire tomber le processus (Roulette, Sondage, sondage du chat, Demi-disque, votes, présence, avis de la console, aperçus de liens) ; journalisation de dernier recours des rejets non gérés

## 8. Reprise : vérification complète, bibliothèque de composants, écarts de la spec (2026-11-27)

- [x] 8.1 [web] Le brouillon du chat gardé par salon : tiroir ↔ page du chat, fermeture et réouverture du panneau ; stockage local qui expire 24 h après la dernière modification (spec `panel-persistence`)
- [x] 8.2 [all] Campagne de non-régression contre `origin/main` : inventaire de toutes les fonctionnalités et de tous les jeux, couverture par test, trous couverts par des e2e (tous les usages d'envoi d'image), comparaison des captures
- [x] 8.3 [server, outillage] Écarts entre le code et `code-architecture` : `room_members.hue` écrit par `RoomMembers` seulement ; `admin_log` écrit par un seul service ; minuteurs du Demi-disque, du Sondage, du sondage du chat et de la Roulette arrêtés à l'arrêt ; une vérification refuse l'appel d'une fonction `useEffectEvent` depuis un `useLayoutEffect`
- [x] 8.4 [web, outillage] Bugs antérieurs trouvés par la campagne (présents sur `origin/main`) : barre de défilement horizontale sous les messages du chat (la barre de réactions cachée garde sa position) ; l'autocomplétion d'un code d'emoji écrit l'emoji (spec « Codes d'emoji », scénario Autocomplétion), pas `:rire:` ; avertissement quand `PUBLIC_URL` du développement n'est pas local (`pnpm doctor`, démarrage du serveur hors production) ; le hook anti-secrets scanne aussi un `git commit -a` (aujourd'hui « 0 bytes » : `GIT_INDEX_FILE` non transmis au conteneur)

## 9. Bibliothèque de composants pour toutes les activités et les applications (demande du 2026-11-27)

Spec : `specs/ui-library/spec.md`. Vagues : 0 (9.1 → 9.4, l'une après l'autre), 1 (9.5 → 9.9 en parallèle), 2 (9.10,
9.11 en parallèle), 3 (9.12 → 9.16 en parallèle), 4 (9.17 → 9.19). Chaque tâche : une branche, `pnpm check`, e2e
complets, captures comparées à la référence prise avant la vague ; une classe lue par les e2e reste sur l'élément.
Décisions de l'utilisateur (2026-11-27) : dépendances de test acceptées (Testing Library, happy-dom, pixelmatch,
pngjs) ; valeurs impaires arrondies au jeton voisin ; erreurs hors du chat en `Toast` ; « Réinitialiser la partie »
confirmé ; une seule façon de retirer une image ; résultats unifiés sur l'apparence des jeux de cartes ; règles du
React Compiler incluses (19 signalements corrigés avec la migration de leurs fichiers, puis règles en erreur).

- [x] 9.1 [web] `design/` rangé en couches (`tokens/`, `primitives/`, `composites/`, `game/`), `index.ts` inchangé pour les fonctionnalités ; `cssVars()` ; jetons de profondeur (`--z-*`), de teinte (`--accent-soft`, `--accent-tint`, `--accent-line`, `--ok-tint`, `--danger-tint`) et `--ring-select` ; `check-source` vérifie le sens des couches et que `design/` ne lit ni le store ni le réseau
- [x] 9.2 [web] Jetons exacts partout : chaque valeur en dur qui a un jeton exact (espacements, rayons, textes, `z-index`) remplacée par ce jeton dans toutes les feuilles, par un script relu, en un commit à part ; captures identiques au pixel
- [x] 9.3 [web] Garde-fous en cliquet (`check-source`, listes générées qui ne peuvent que baisser) : pas de re-style d'une classe de la bibliothèque hors de `design/`, pas de classe d'une autre fonctionnalité, jetons de mise en page, chaque export dans `?kit` et dans un test, ni `confirm(` ni `alert(`, `as CSSProperties` seulement dans `design/`, blocs dupliqués signalés
- [x] 9.4 [web, e2e] Page `?kit` déplacée dans `app/kit/` (sections par couche, section « Table de cartes ») ; `tests/e2e/kit.mjs` (une capture par section, clair et sombre) ; tests de comportement (happy-dom, Testing Library) et comparaison des captures au pixel
- [x] 9.5 [web] `Button` (`xs`, `pressed`, `busy`, `--btn-bg` / `--btn-ink`, `sm` sans marge extérieure : les 7 annulations retirées), `IconButton count`, `Segmented` (`size`, `wrap`, options désactivées et `data-*`, flèches), `Tabs` (`pills`, `counter`) ; `.btn.xs` quitte `holdem/controls.css`
- [x] 9.6 [web] `Badge` (tons `soft`, `neutral`, `ok`, `danger`, `custom` ; tailles ; `round` ; `mono`), `Counter` (rien à 0, « 9+ », rouge ou bleu, libellé ; prêt pour EXT-001), `Crown`, `Avatar` (`xs`, `robot`, `className`, fin de `size=''`), `Dot`, `Stack`
- [x] 9.7 [web] `Meter` (valeur, segments empilés, paliers), `Timer` sur `Meter`, `Countdown` et `Elapsed` ; `lib/time.ts` (un seul jeu de formateurs de durée, testé, à la place des 5 actuels) ; `useServerNow()` dans `app/hooks.ts` ; React Compiler : `Timer` (`Date.now` au rendu)
- [x] 9.8 [web] Fenêtres : `Modal` (`size` sm / md / lg à la place des 4 largeurs surchargées, focus initial, piège et retour du focus), `ConfirmDialog`, apparence de `Menu` dans `design/` (`.plus-menu` quitte le chat), surface `.pop` de `Floating`, `Toast` + `Toaster`
- [x] 9.9 [web] Surfaces et listes : `Panel` + `PanelHead`, `PageCard` (alias `Card`), `List` + `ListRow`, `Choice` (`selected`, `media`, `layout="tile"`), `Thumb`, `DropZone` + `useFileDrop`, `EmptyState` réel, `LoadingState`, `Note align="center"`
- [x] 9.10 [web] Pièces de jeu (1) : `StageLayout` et `StageHead` (`app/stage.css` → `design/game/`), `PlayerName`, `Presence` (déménagé du chat), `PlayerRow` ; `usePlayers()` dans `app/` (nom ou « Toi », couleur, une seule teinte de secours)
- [x] 9.11 [web] Pièces de jeu (2) : `ResultsPanel`, `ScoreRow`, `HostNext`, `Announce`, `RulesModal` + `RulesSection` ; dans `features/cards/` : `LeaveTableButton`, `WatchBar`, `TableCard`, et leur section du kit
- [x] 9.12 [web] Migration du chat, du vote et du crédit : joueurs et fenêtre du crédit en `PlayerRow` / `ListRow`, `Badge` du crédit, vote en `Panel`, `DropZone`, `Menu`, `Countdown`, Oui / Non par `--btn-bg`, `IconButton count` sur le bouton du tiroir du chat (à 0), la `note` du store en `Toast` pour les erreurs hors du chat ; React Compiler : `GifPicker`, `useGifFeed` ; captures 02, 03, 04, 05a, 06, 07, 16b
- [x] 9.13 [web] Migration du Sondage et de la Roulette : `StageLayout`, `Meter` (les lignes `.bar-*` quittent `app/shell.css`), `Thumb`, `DropZone`, `Menu`, `Segmented`, `Note align` (fin de `.hint` et de `.poll-wait`), `Crown`, `Badge`, `Counter` (`.mult`), sondage du chat en `Panel` ; captures 11, 12, 18a, 18b, 40a à 44 ; React Compiler : `ChoiceRow`, `PollCompose`, `WheelStage`
- [x] 9.14 [web] Migration du Demi-disque, du Palmarès, des salons, du compte, du choix d'activité, des intégrations et des réglages : `StageLayout`, `PlayerRow`, `ListRow`, `ResultsPanel` + `HostNext`, `Choice layout="tile"`, `Badge` (`ro-value`, `version-bubble`, `key-badge`, `act-now`), `Modal size`, `ConfirmDialog` à la place de `confirm()`, `Thumb`, `LoadingState`, `Meter` ; captures 01, 08, 09, 10, 10b, 14a, 15, 16, 17 ; React Compiler : `AmphiBoard`, `DiskBoard`, `DiskStage`, `Profile`
- [x] 9.15 [web] Migration de la table commune, du Trou du cul et du Tarot : `ResultsPanel` / `ScoreRow`, `HostNext`, `Announce`, `RulesModal`, `LeaveTableButton`, `WatchBar`, `TableCard`, `Badge custom` (`RoleBadge`, plis), `Counter` (`.won-n`), `Avatar xs` / `robot`, `TableHead` sur `StageHead compact` ; captures 13, 14, 14b, 14c, 21, 22 ; React Compiler : `useCardsQueue`
- [x] 9.16 [web] Migration du Texas Hold'em et de la Coinche : `Button xs pressed`, `Segmented` (valeurs et couleurs d'enchère), `Badge` (`hd-act`, `hd-won`, `hd-pos`, `co-team`, `co-ready`), `ResultsPanel`, `Countdown`, `Announce`, `RulesModal`, décompte en `Panel` ; `data-seat` / `data-bet` des vols gardés ; captures 30 à 35, 39 à 43
- [x] 9.17 [web] Valeurs impaires (1, 3, 5, 7, 9 px ; textes 10.5, 11.5, 12.5 px) arrondies au jeton voisin ; écarts listés avec leurs captures (fin : la Coinche — tableau des scores `--z-raised` et `--text-sm`, onglet et feuille `--text-2xs` / `--text-xs`, pastille d'équipe en `Badge size="xs"`, atout `--space-1` et `--co-trump-ring`, bande d'équipe `--co-team-band` sous `--cg-ring-turn` / `--cg-ring-viewed`, meilleure enchère `--co-best-text` ; le Hold'em : `.hd-pile small` `--text-2xs`, pas de la pile `--hd-pile-step` ; plus aucune valeur de mise en page écrite à la main)
- [x] 9.18 [web] Garde-fous de 9.3 stricts : listes d'exceptions vides ou justifiées une à une ; plus aucun composant de la bibliothèque inutilisé ; règles du React Compiler (`eslint-plugin-react-hooks` : `refs`, `purity`, `immutability`, `set-state-in-effect`… de `recommended-latest`) en erreur, zéro signalement (le cliquet retiré : `library-check.mjs` juge chaque écart, une exception nommée avec sa raison dans `source-allowlist.mjs` ; `LIBRARY_CLASSES` étendu aux pièces des vagues 1 à 3 ; nouvelle liste `UNUSED` ; `Button` `done` et `--btn-pad` / `--btn-text` / `--btn-weight` / `--btn-gap`, cadre de `pressed` au-dessus de `xs` ; `Tabs variant="icons"` ; `PageCard tone="accent"`, `--page-card-width` / `--page-card-gap`, fin de l'alias `Card` ; `ImageGrid` (les stickers du chat et d'un choix du Sondage) ; listes en `Stack` ; `.tricks-view` dans la table commune ; exceptions restantes : la barre d'enchères du Tarot (refonte en cours), le ✕ de 22 px de la Roulette, l'indice de dépôt du kit, trois pièces sans démonstration ou sans import direct, l'image qui couvre son cadre)
- [x] 9.19 [all] Vérification finale et docs : `ARCHITECTURE.md` (couches, conventions d'API et de styles, préfixes des fonctionnalités, ajouter un composant), CLAUDE.md, page `?kit` complète ; e2e complets (dev et pile locale), captures et captures du kit sans régression (fin : e2e du Tarot où je prends — sceau DEAL, chien, pile de l'écart, chelem confirmé, Roi appelé à 5 et « seul » — et du capot et de la coinche, sur des tables neuves, sans porte dérobée, `tests/e2e/cards/`, `tests/e2e/coinche/` ; la poignée, au hasard d'une main, couverte par les tests unitaires ; `pnpm check` et les cinq suites deux fois sur dev et deux fois sur la pile locale (`run.mjs` finit sur un bon code : deux passes à moins de 5 min ne se gênent plus) ; captures comparées à `origin/main`, chaque écart classé ; docs relues contre le code ; code mort retiré)
- [x] 9.20 [web] Barre d'enchères de la Coinche en jetons, pile et cartes (spec `card-games`, « Barre d'enchères de la Coinche ») : `ChipFace` (le jeton du Hold'em, déplacé dans la table commune), `ChipToggle`, `ChipStackToggle`, `TrumpToggle` (`features/cards/TableToggles.tsx`), `BidForm` ; deux rangées à la largeur habituelle (76 px contre 99 pour les boutons ; 106 contre 115 au plus étroit), ligne d'enchères courte ; l'ancienne barre retirée ; captures 40
- [x] 9.21 [web] Quitter la table depuis l'en-tête et places à toute largeur (spec `card-games`, « Quitter la table depuis l'en-tête », « Places autour de la table à toute largeur ») : `LeaveTableButton` en `IconButton` (icône `leave`, infobulle « Quitter la table — … », celle du Hold'em à part) juste après le ⓘ de `TableHead`, pour un joueur assis ; le gros bouton retiré du bas des quatre jeux, gardé avant la donne (à la place de « Prendre une place ») ; la rangée des places en `flex-wrap`, `--seat-min` 124 px (72 px au Hold'em sans avatar : quatre par ligne au plus étroit), l'avatar jamais écrasé ; `.cards-game` isolé (les places ne passent plus au-dessus du tiroir des joueurs sur un panneau étroit) ; pas de régression : `origin/main` (avant le refactor) rétrécissait les pastilles pareil
- [x] 9.22 [web] Barre d'enchères du Tarot en cartes de contrat (spec `card-games`, « Barre d'enchères du Tarot », « Atouts et bouts sous le tapis ») : `ChoiceCard` et `ChoiceHand` (une carte-bouton, nom et chiffre en deux coins, demi-cartes de détail au survol et au focus) et `Stamp` (DEAL rond, CANCEL en travers) dans la table commune ; `BidCards` / `TarotBidBar` (`features/cards/tarot/TarotBid.tsx`) et `contracts.ts` (termes, état, nom accessible complet) ; le moteur porte le sort du chien de chaque contrat (`BIDS[…].dog`, lu par la donne et le compte) ; arrivée, levée, jeu et tampons courts, rien avec `prefers-reduced-motion` ; la pastille « Atouts N · M bouts » en haut à gauche de la main, toute la donne ; l'écart sur une ligne, chelem et poignée sur leur rangée ; `.btn.sm-bid` et son exception retirés ; sections `?kit` « Enchères du Tarot » et « Tarot : appel, écart, jeu »
- [x] 9.23 [web, engines] Le reste de l'écran du Tarot (spec `card-games`, « Confirmer un chelem », « Montrer une poignée », « Le Roi appelé dans ma main », « L'écart sous le tapis » ; accord de l'utilisateur du 2026-11-28) : le chelem confirmé par `ConfirmDialog` (valeurs du moteur : `CHELEM`) ; la poignée en pièce de la table (éventail doré, nom, nombre d'atouts, prime sur un jeton) avec l'éventail des atouts que le moteur montre (`handfulCards`, sorti de `declareHandful`) au survol et au focus ; le badge « seul » sur le Roi à appeler qui est dans ma main ; la pile de l'écart sous la pastille (places, compte, une carte reprise d'un clic, glissement court, rien avec `prefers-reduced-motion`) ; sections `?kit`
