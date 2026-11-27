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
- [ ] 8.2 [all] Campagne de non-régression contre `origin/main` : inventaire de toutes les fonctionnalités et de tous les jeux, couverture par test, trous couverts par des e2e (tous les usages d'envoi d'image), comparaison des captures
- [ ] 8.3 [server, outillage] Écarts entre le code et `code-architecture` : `room_members.hue` écrit par `RoomMembers` seulement ; `admin_log` écrit par un seul service ; minuteurs du Demi-disque, du Sondage, du sondage du chat et de la Roulette arrêtés à l'arrêt ; une vérification refuse l'appel d'une fonction `useEffectEvent` depuis un `useLayoutEffect`
