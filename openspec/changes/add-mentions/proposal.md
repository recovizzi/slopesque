## Why

L'utilisateur demande (tâche CHAT-001, 2026-11-24, reprise le 2026-11-29) de pouvoir mentionner un joueur par son
pseudo actuel : « pouvoir mentionner un utilisateur par son pseudo actuel ce qui crée un jeton de mention (méthode à
définir pour être sans leak) ». La mention doit viser toujours la bonne personne, même après un renommage, sans
révéler d'identifiant utilisable, montrer le pseudo dans la couleur du joueur, et marquer le message pour le joueur
mentionné. Piste de l'utilisateur (2026-11-28), à tester et à améliorer : un identifiant public dédié par compte,
qui ne sert à rien d'autre. La recherche (`design.md`, décision 1) montre que l'identifiant que reçoivent déjà les
joueurs du salon remplit ce rôle.

## What Changes

- **Saisie** : « @ » dans le champ du chat ouvre la liste des joueurs du salon (pseudo actuel, sa couleur, sa photo),
  sur le mécanisme de suggestions des `:emoji:` et des `/commandes` ; ↑ ↓, Entrée ou Tab écrit « @Pseudo ». Un
  « @Pseudo » tapé à la main vaut aussi mention ; un joueur choisi dans la liste l'emporte sur un homonyme.
- **Message** : le texte garde « @Pseudo » lisible tel qu'écrit à l'envoi ; le message porte en plus, dans
  `data.mentions`, la liste de qui est mentionné (`id` du membre, place `at` et longueur `len` dans le texte), au plus
  10. L'intention (`chat:send`, et le texte d'une image, d'un sticker ou d'un GIF) porte un champ `mentions` :
  `{ id, at }[]` (facultatif d'abord, pour l'extension 0.1.0 ; obligatoire depuis le 2026-11-29, vide sans mention :
  `update-protocol-v2`).
- **Serveur** : chaque mention est vérifiée (`checkMentions`, `packages/shared`) : un membre du salon, sinon le
  message est refusé (« Ce joueur n'est pas dans le salon. ») ; à sa place, « @ » et son pseudo actuel, sinon la
  mention est retirée (le message part) ; la longueur est mesurée par le serveur. Gardé en base dans `messages.data`
  (jsonb déjà là : aucune migration).
- **Affichage** : la mention montre le pseudo **actuel** du joueur dans sa couleur, sur une teinte de celle-ci ; après
  un renommage, le nouveau pseudo ; un compte supprimé (plus membre) : le pseudo écrit à l'envoi, grisé en italique.
  Un message qui me mentionne est marqué (le bleu des mentions, l'accent, le long de son bord gauche et en fond).
- **Citations** (décision de l'utilisateur, 2026-11-29) : une citation montre aussi le pseudo actuel de chaque joueur
  mentionné, sans sa couleur ; le serveur joint à la citation les mentions qui tiennent dans son texte
  (`Quote.mentions`).
- **Mentions spéciales** (demande de l'utilisateur, 2026-11-29) : « @everyone » vise tout le salon, « @activity » les
  participants de l'activité (les joueurs assis à une table de cartes ; sinon les membres présents), figés par le
  serveur à l'envoi ; proposés en tête de la liste de « @ », surlignés dans la couleur d'accent.
- **Bulle à venir** : `mentionsMe(message, moi)`, pure, pour la suite d'EXT-001 (les pastilles bleues) ; d'abord dans
  `apps/web/src/lib/mentions.ts`, passée dans `packages/shared/src/mentions.ts` par EXT-001 2.2 (le serveur la lit
  aussi pour la bulle de l'icône) ; elle sait aussi qu'« @everyone » et « @activity » me visent (décision 7).
- **Compatibilité** (levée le 2026-11-29 par l'utilisateur, `update-protocol-v2` : protocole 2, l'extension publiée
  doit être mise à jour ; ce qui suit était le raisonnement d'origine) : aucun changement de `PROTOCOL_VERSION` ; tout
  était additif. L'extension 0.1.0 ne lisait pas les événements par zod (des types seulement) : elle ignorait
  `data.mentions` et montrait « @Pseudo » tel qu'écrit ; le serveur acceptait un message sans `mentions`.

## Questions ouvertes

- **Liaison d'un salon à l'autre** : l'identifiant d'un joueur est le même dans tous ses salons (il l'est déjà
  aujourd'hui, dans chaque message, réaction et membre). Deux joueurs qui partagent deux salons peuvent donc savoir
  qu'il s'agit du même compte, même renommé. Ni l'identifiant public (A) ni l'identifiant actuel (D) n'y changent
  rien ; seul un alias propre à chaque salon, partout dans le protocole, l'empêcherait (une nouvelle version du
  protocole — la compatibilité avec 0.1.0 n'est plus demandée depuis le 2026-11-29 —, un
  changement à part). À trancher par l'utilisateur s'il le souhaite.
- `@hôte` : non demandé, non fait. `@everyone` et `@activity` : demandés le 2026-11-29 (`design.md`, décision 7).
- La notification hors du chat (pastilles bleues, bulle de l'icône) : suite d'EXT-001, qui lit `mentionsMe`.

## Décisions

- **Identifiant visé : l'identifiant de compte déjà reçu par le salon** (`MemberView.id`), plutôt qu'un nouvel
  identifiant public : il ne permet ni connexion ni reprise de compte ni aucune action hors de ce que l'interface
  permet déjà à un membre du salon ; un identifiant public en plus n'enlèverait rien de ce qui est déjà envoyé.
  Détail et comparaison : `design.md`, décision 1.

## Impact

- `packages/shared` : `mentions.ts` (`MAX_MENTIONS`, `findMentions`, `checkMentions`, `mentionsOf`) + tests ;
  `protocol/chat.ts` (`mentions` dans `chat:send`, `chat:media`, `chat:gif`, `sticker:send` : facultatif, puis
  obligatoire avec `update-protocol-v2`) ; empreintes de `protocol.test.ts` mises à jour.
- `apps/server` : `chat/chat-room.service.ts` (vérification), `chat/chat.service.ts` (`data` à l'insertion),
  `chat/chat.gateway.ts`, `chat/library.service.ts` ; `test/mentions.test.ts`.
- `apps/web` : `lib/mentions.ts` (`mentionsMe`), `lib/rich-text.ts` et `design/composites/RichText.tsx` (le segment
  mention, `.msg-mention`), `features/chat/model.ts` (marques, suggestions), `composer/` (« @ », envoi),
  `messages/Message.tsx` (`is-mention`), `features/chat/mentions.css`, `lib/emoji.ts` (`Suggestion.who`), section du
  kit `RichText` ; tests.
- `tests/e2e` : `run/mentions.mjs` dans la suite `run`.
- Mentions spéciales (décision 7) : `packages/shared` `mentions.ts` (`SPECIAL_MENTIONS`, `MAX_PARTICIPANTS`,
  `participantsOf`, `mentionTargets`, `mentionsMe` étendu) ; `apps/server` `rooms/activity.ts` (`participants`),
  `rooms/activities.service.ts`, `activities/cards/cards.activity.ts`, `chat/chat-room.service.ts`,
  `test/special-mentions.test.ts` ; `apps/web` `features/chat/model.ts` (`activityHint`, `specialSuggestions`),
  `composer/Suggestions.tsx`, `RichText` (`is-special`) ; `tests/e2e` `run/special-mentions.mjs`.
