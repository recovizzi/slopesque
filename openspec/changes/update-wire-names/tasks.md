## 1. Phase A : la convention et la table

- [x] 1.1 [spec] Ce changement : la convention (`design.md`, décision 2), la table complète des renommages (décision
  3), A4-81 (décision 4), A4-102 et la migration (décision 5), les noms gelés (décision 6), `PROTOCOL_VERSION`
  (décision 7), les specs à mettre à jour (décision 8), le garde-fou (décision 9)
- [x] 1.2 [spec] Exigences : « Noms sur le fil », « Noms gardés en base, renommés avec le fil » (ADDED,
  `code-architecture`) ; « Protocole sur le fil figé », « Catalogue unique des activités et des jeux » (MODIFIED,
  `code-architecture`) ; « Compte de la bulle par le serveur » (MODIFIED, `chat-notifications`) ; « Données d'un
  document envoyé » (ADDED, `richtext-app`) ; `openspec validate --strict`

## 2. Phase B : avant de commencer

- [ ] 2.1 [check] Partir du `refactor/arch-004` où les autres lots web sont fusionnés ; relire la table 3 contre le
  code d'alors (`protocol.test.ts.snap`, `protocol-views.test.ts.snap`) : une intention ou un champ ajouté depuis suit
  la convention ou entre dans la table ; un nom retiré en sort. Si une exigence MODIFIED ici a changé depuis dans son
  changement d'origine, la recopier telle qu'elle est devenue, avec les noms de la table
- [ ] 2.2 [check] Base de référence : `pnpm check` vert, comptes des tests par paquet, comptes des huit suites e2e

## 3. Phase B : le garde-fou d'abord

- [ ] 3.1 [shared] `src/protocol-names.test.ts` : les listes des domaines et des verbes (2.2, 2.3), la forme des
  intentions, le camelCase et les abréviations des propriétés des schémas d'intention et des vues émises, les noms des
  canaux et des types d'évènements, la liste nommée des noms gelés ; vérifié rouge sur le code d'avant (il nomme chaque
  écart de la table 3), vert après la section 4

## 4. Phase B : le renommage (un commit par domaine, vert à chaque commit)

- [ ] 4.1 [shared, engines] Les intentions de la table 3.1 dans `src/protocol/**` (les schémas, `<Domaine>Results`) ;
  l'instantané des intentions ; chaque `@SubscribeMessage` et `intents.inRoom(…, '<nom>')` du serveur ; chaque
  `request('<nom>')` du web ; les tests serveur et web qui envoient une intention par son nom
- [ ] 4.2 [shared, server, web] Les évènements de la table 3.2 : `ServerEvents.effect` (`fx`), `message-added`
  (`RoomEvent`, `room-events.ts`, le réducteur du web)
- [ ] 4.3 [shared, engines, server, web] Les champs de la table 3.3, domaine par domaine : salon et poignée de main ;
  chat et non-lus (`unread.js` de l'extension : `after`, `mentionCount`) ; Propositions (`Proposals.Rating` :
  `othersAverage`) ; Sondage (`Poll` : `authorEdge`, `pictures` ; le brouillon gardé sur l'appareil garde `pics`,
  converti à l'envoi) ; votes (`Vote` : `yesVoters`, `noVoters`, `deadline`) ; effets ; palmarès (`id` retiré,
  `player`…) ; Roulette (`Wheel.Spin` : `startAngle`) ; table de cartes ; Paquets. Les propriétés TypeScript des
  tables (`quickReaction: text('quick')`, `bordered: boolean('edge')`, `mirrored: boolean('mirror')`) ; l'instantané
  des vues
- [ ] 4.4 [shared, extension, web, server] Les messages de la table 3.4 : `panel-wire.ts` (`slp-panel-close`,
  `slp-panel-media`, `slp-panel-state`), `panel-core.js`, `kept-icon.js`, `features/sound/keep-alive.ts` ;
  `youtube-player.ts` (`slp-youtube-*`, `YOUTUBE_MARK` retiré), la page `/embed/youtube.js` du serveur et le lecteur du
  chat ; `FRAME_NAME_PREFIX` (`slp-`), `media-bridge.js` et les cadres nommés par le panneau ; leurs tests
- [ ] 4.5 [server] La migration de données (`drizzle-kit generate --custom --name wire_names`, le SQL de la décision
  5) ; `poll-view.ts` sans lecture de `host` ; `palmares.service.ts` sur `data->>'player'` ; la clé du cache Redis des
  aperçus de liens ; `test/migrations.test.ts` : chaque requête sur des lignes de chaque forme (avec, sans le champ,
  `null`, un autre type de message), rejouée deux fois, et l'aller-retour (la réécriture inverse) ; `pnpm db:check`
  sans nouvelle migration générée
- [ ] 4.6 [web] La clé du chat gardé sur l'appareil : `slp-chat:v2-names:` (l'ancienne effacée par `dropOthers`) ;
  son test

## 5. Phase B : A4-81

- [ ] 5.1 [shared] `DocMessageData.mentions: Mention[]` et `participants: string[]` obligatoires ; l'instantané des
  vues (les deux champs sans `?`)
- [ ] 5.2 [server] La vue d'un document (`message-views.ts`) : `mentions` (`[]` sans mention), `participants`
  (l'auteur d'abord, puis les participants figés, sans doublon ; sans l'auteur dont le compte est supprimé) ; la
  donnée gardée et `checkMentions` inchangés. Tests : un document sans mention (`[]`, `[auteur]`) ; avec « @activity »
  (`[auteur, …figés]`, l'auteur une fois) ; une ligne gardée sans les deux champs ; un auteur supprimé (`from: null`,
  `participants: []`) ; une modification qui garde les participants figés
- [ ] 5.3 [web] `docDataOf` lit les deux champs tels quels (un document du chat gardé d'une autre forme : `[]`) ;
  `DocCard`, `chat-reader.tsx`, `useDocContext` sans `?? []` ; tests : l'auteur nommé dans `participants` n'est jamais
  marqué par son propre document (`mentionsMe`, `DocInline`), un participant figé l'est

## 6. Phase B : les specs et les docs

- [ ] 6.1 [docs] `ARCHITECTURE.md` (`doc:start-edit`, `cards:set-player-count`, `coinche:bid`, `effect`,
  `slp-panel-media`…), `CLAUDE.md` si un nom cité change, `tests/e2e/README.md` si un nom y est cité ; les commentaires
  du code qui citent un ancien nom (une recherche de chaque ancien nom de la table dans tout le dépôt, hors
  `openspec/changes/*/design.md|proposal.md|tasks.md`, ne trouve plus rien)
- [ ] 6.2 [spec] Les exigences listées en décision 8 relues contre le code final ; `openspec validate --all --strict`

## 7. Phase B : la vérification

- [ ] 7.1 [check] `pnpm check` (les tests de chaque paquet en nombre égal ou plus grand), `pnpm build`
- [ ] 7.2 [check] Les huit suites e2e (`run`, `polls`, `proposals`, `cards`, `holdem`, `coinche`, `decks`, `draw`),
  les mêmes vérifications qu'à la référence (comparer les libellés `✓`, pas seulement leur nombre)
- [ ] 7.3 [check] La migration sur une copie d'une base de développement remplie (sondages fermés, votes, palmarès,
  aperçus YouTube, salon aux Cartes) : le panneau montre les mêmes résultats avant et après
