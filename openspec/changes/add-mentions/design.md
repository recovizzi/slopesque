## Context

Une mention doit viser un joueur précis, survivre à ses renommages, et ne rien révéler d'utilisable. L'utilisateur
propose (2026-11-28) un identifiant public dédié par compte, créé à l'inscription, qui ne sert qu'à cela, et demande
de « tester l'hypothèse et chercher mieux si cela est possible ». Avant de choisir, ce que le serveur envoie déjà.

### Ce qui est exposé aujourd'hui (lu dans le code le 2026-11-29)

- **Deux identifiants par compte** (`apps/server/src/db/schema.ts`, `accounts`) : le **code utilisateur** (16
  caractères, secret ; la base n'en garde que le HMAC, `code_hmac`) et l'**identifiant de compte** (`id`, UUID v4
  tiré par Postgres, `gen_random_uuid()`).
- **Le code** ne quitte jamais le serveur : la connexion le reçoit dans `auth` (Socket.IO), `POST /api/account/check`
  aussi ; aucune vue ne le porte (`AccountView`, `MemberView`, `MessageView` : vérifié par
  `apps/server/test/mentions.test.ts`, qui cherche le code et son HMAC dans tout ce que reçoivent deux joueurs).
- **L'identifiant de compte**, lui, est déjà envoyé à **chaque joueur du salon**, partout : `MemberView.id`,
  `MessageView.from`, les réactions (`reactions: { emoji: [id…] }`), `Quote.from`, `hostId`, `me`, les données d'un
  crédit social (`by`, `to`), d'un sondage continué dans le chat (`answered`, hors sondage secret), d'un vote, les
  places à une table de cartes. Il est stable d'un renommage à l'autre, et le même dans tous les salons du joueur.
- **Ce qu'un tiers peut en faire** :
  - **Connexion, reprise de compte** : rien. La seule entrée est le code (`AccountsService.authenticate` et `find`,
    par `code_hmac`) ; aucune route HTTP (`/api/account/check`, `/api/media`, `/media/:id`, `/api/health`) ni
    aucune intention ne prend un identifiant de compte pour identifier quelqu'un.
  - **Intentions qui visent un joueur** : `host:give` (l'hôte seulement), `credit:give`, `effect:play` (`target`). Toutes
    passent par `IntentRunner.inRoom` (le salon de la socket) et vérifient que la cible est membre de **ce** salon
    (`RoomMembers.list(rt, id)`) : elles ne permettent que ce que l'interface permet déjà à un membre, sur un
    membre qu'il voit déjà. `kick:ask` prend un pseudo, pas un identifiant.
  - **Console d'admin** (`accounts:show`, `accounts:reset-code`, `accounts:delete` prennent l'UUID) : seulement sur
    la machine du serveur (CLI, ou `pnpm prod:admin` par SSH) ; un joueur n'y a pas accès.
  - **Ce qu'il révèle** : seulement que deux apparitions sont le même compte — dans un salon (déjà visible : le nom
    et la couleur) et **d'un salon à l'autre** (deux joueurs qui partagent deux salons savent qu'il s'agit du même
    compte, même renommé).

Conclusion : l'identifiant de compte n'est pas un secret et ne donne aucun pouvoir ; il est déjà, de fait,
« l'identifiant public dédié » que propose l'utilisateur, sauf qu'il sert aussi de clé interne au serveur.

## Goals / Non-Goals

**Goals:**
- Une mention vise toujours la bonne personne, même renommée ; aucun secret ni rien d'utilisable dans le message.
- Le pseudo actuel et la couleur à l'affichage ; un joueur parti lisible (« @ancien pseudo », grisé).
- ~~Une extension 0.1.0 montre un texte lisible ; aucun changement de `PROTOCOL_VERSION`.~~ Levé le 2026-11-29
  (`update-protocol-v2`) : protocole 2, l'extension publiée doit être mise à jour.
- Une fonction pure `mentionsMe` pour les pastilles d'EXT-001.

**Non-Goals:**
- Empêcher la liaison d'un même compte d'un salon à l'autre (voir Risques).
- `@hôte`, notification du navigateur, son. (`@everyone` et `@activity` : décision 7.)
- Les mentions dans les aperçus de lien.

## Decisions

### 1. L'identifiant visé : l'identifiant de compte déjà envoyé (D)

| Critère | (A) identifiant public par compte | (B) numéro de membre du salon | (C) HMAC(id, secret), par salon ou global | (D) identifiant de compte |
|---|---|---|---|---|
| Fuite d'un élément utilisable | aucune | aucune | aucune | aucune (voir Context) |
| Ce qu'il apprend de plus | rien : `id` reste envoyé partout | rien : `id` reste envoyé partout | rien : `id` reste envoyé partout | rien |
| Stable au renommage | oui | oui | oui | oui |
| Résolu au pseudo et à la couleur actuels | table de correspondance à envoyer | idem, par salon | idem (ou HMAC recalculé) | direct : `members` par `id` |
| Compte supprimé, membre parti | colonne à garder | numéro à garder | idem | le texte écrit suffit ; un membre parti reste membre |
| Comptes existants | migration (colonne + remplissage) | migration (`room_members.number`) | aucune (calcul) ; un secret de plus à garder | aucune |
| Liaison d'un salon à l'autre | identique à aujourd'hui (global) | évitée pour la mention seule | évitée par salon pour la mention seule | identique à aujourd'hui |
| Coût | colonne, migration, nouveau champ dans `MemberView`, deux identifiants à tenir | colonne, migration, attribution | secret, calcul à chaque vue | aucun |

**Choix : (D).** Les trois autres n'ôtent rien : tant que `from`, les réactions, `MemberView.id`, `hostId`… portent
l'identifiant de compte, un identifiant de plus pour la mention ne cache rien de neuf. (A) ne fait que dupliquer
l'identifiant actuel avec un nom différent ; son seul avantage, que l'UUID interne ne serve plus qu'au serveur (la
console d'admin), ne pèse pas : la console n'est pas accessible aux joueurs. (B) et (C) par salon n'empêcheraient la
liaison d'un salon à l'autre que si **tout** le protocole passait à cet alias (`from`, réactions, `me`, places…) :
une nouvelle version du protocole (la compatibilité avec 0.1.0 n'étant plus demandée depuis le 2026-11-29), un
changement à part s'il est voulu (Risques). La mention vise donc `MemberView.id`,
« le même identifiant que le salon voit déjà » : pas de fuite, toujours la bonne personne.

### 2. Le format : texte lisible + `data.mentions` mesuré par le serveur

- Le texte garde « @Pseudo » tel qu'écrit (lisible tel quel partout, la citation aussi, l'aperçu d'une notification
  et la console d'admin). Rejeté : un jeton dans le texte (`<@n>`), illisible sans résolution, et pour la citation.
- Le message porte `data.mentions: { id, at, len }[]` (`messages.data`, jsonb déjà là : aucune migration). Rejeté : un
  champ `MessageView.mentions` de premier niveau, qui demande une colonne ou une recopie ; `data` porte déjà les données propres à un message (vote, crédit, sondage, aperçu).
- Le client envoie `mentions: { id, at }[]` (au plus 10, `id` en UUID). Le serveur ne fait pas confiance à `at` :
  il vérifie qu'à cette place se lisent « @ » et le pseudo **actuel** du membre, seul, et mesure `len` lui-même
  (`checkMentions`). Un identifiant qui n'est pas membre du salon refuse le message (« Ce joueur n'est pas dans le
  salon. ») ; une place qui ne lit pas le pseudo (renommé entre-temps, décalage) retire la mention sans perdre le
  message ; les mentions qui se chevauchent sont ramenées à une. Rejeté : que le serveur cherche lui-même les
  pseudos dans le texte, ambigu entre deux homonymes.
- « Membre » = une ligne de `room_members` : un joueur qui a quitté le salon reste membre (il est montré parti), et
  peut être mentionné ; un compte supprimé n'est plus membre.

### 3. La saisie : la liste de « @ », et les pseudos tapés

« @ » au début ou après un espace ou un signe ouvre la liste des membres (moi exclu, sans pseudo exclus), ceux dont
le pseudo commence par ce qui suit, puis ceux qui le contiennent, sans tenir compte des accents ni de la casse ; la
liste est celle des suggestions (`Suggestions.tsx`). À l'envoi, `findMentions` relève chaque « @Pseudo » d'un membre,
le plus long d'abord (« @Léandre » n'est pas « @Léa »), seul (pas dans `lea@exemple.fr`) ; un joueur choisi dans la
liste passe avant un homonyme. Un « @Pseudo » tapé sans la liste vaut donc mention : le brouillon gardé sur
l'appareil retrouve ses mentions, et taper le pseudo suffit. Rejeté : seulement les choix de la liste (perdus avec le
brouillon, surprenants pour qui tape le pseudo).

### 4. L'affichage : résolu à chaque rendu

`mentionMarks` (`features/chat/model.ts`) donne pour chaque mention le pseudo actuel et la teinte du membre (lus dans
`members` par `id`), ou, s'il n'est plus membre, le pseudo écrit (le texte, de `at + 1` à `at + len`) sans teinte.
`RichText` (bibliothèque) les découpe avant les liens et les emoji, et rend `<span class="msg-mention">@Pseudo</span>`
par React (jamais de HTML), la couleur par `--mention-color`. Un message qui me mentionne (`mentionsMe`) porte
`is-mention` : le bleu des mentions (l'accent, réservé à la mention par `add-unread-badge`) le long de son bord gauche
et en fond.

### 6. Les citations : les mentions jointes par le serveur, le pseudo actuel sans couleur

Décision de l'utilisateur (2026-11-29) : au renommage, la mention change directement dans le chat, citations
comprises ; dans une citation, le pseudo actuel, mais sans la couleur du joueur (c'est une citation : le texte comme le
reste de la citation). `quote()` (`apps/server/src/chat/message-views.ts`) joint à la citation (`Quote.mentions`, un
champ à part entière, vide quand il n'y en a pas) les mentions du message cité qui tiennent entières dans les 200
caractères gardés : les places restent justes dans le texte coupé, une mention coupée reste du texte. Le client les résout comme
celles d'un message (`quoteMarks`, `features/chat/model.ts`) et `RichText` les rend en texte (`plainMentions`). La barre
de la réponse en cours et la bulle d'une citation dont le message est chargé lisent le message lui-même. Rejeté :
retrouver le message cité dans l'historique du client par son identifiant — il n'y est pas toujours (une réponse à un
message plus ancien que la page chargée, ou que les 300 gardés sur l'appareil), la citation montrerait alors l'ancien
pseudo. Ce champ est obligatoire, sans repli pour un client ou un serveur qui ne le connaîtrait pas : l'utilisateur a
levé l'exigence de compatibilité avec l'extension 0.1.0 (2026-11-29, une version d'essai), la version du protocole
étant changée à part (`update-protocol-v2`, protocole 2). Le client lit `Quote.mentions` tel quel : le chat gardé sur
l'appareil est rangé sous la version du protocole (`update-protocol-v2`, décision 4), une citation gardée a donc
toujours ce champ. (D'abord, il la relisait par `mentionsOf`, parce qu'une citation gardée pouvait être d'avant.)

### 5. ~~Compatibilité avec l'extension 0.1.0~~ (levée le 2026-11-29)

Raisonnement d'origine, remplacé par `update-protocol-v2` (protocole 2 ; l'extension publiée doit être mise à jour,
le serveur refuse l'ancienne) : le panneau 0.1.0 ignorait `data.mentions` et montrait « @Pseudo » en texte ; le
serveur acceptait un message sans `mentions` ; `PROTOCOL_VERSION` ne changeait pas, les empreintes de
`protocol.test.ts` changeaient par ajout seulement. Désormais `mentions` est obligatoire dans les cinq intentions qui
envoient un texte (`chat:send`, `chat:media`, `chat:gif`, `sticker:send`, `chat:edit`), vide sans mention, et
l'exigence « Mentions et extension publiée » est retirée.

### 7. Les mentions spéciales `@everyone` et `@activity` (demande de l'utilisateur, 2026-11-29)

« il faut dans les mentions un @everyone qui vise tous les utilisateurs du salon et un @activity qui vise tous les
utilisateurs qui participent à l'activité : présence dans la partie, par exemple pour les cartes, ou présence avec
l'extension ouverte pour les activités communautaires comme le Demi-disque. »

- **Les mots** : ceux de l'utilisateur, `@everyone` et `@activity`, écrits tels quels ; le sens en français dans l'aide
  de la suggestion (« tout le salon », « les joueurs à la table » ou « les membres présents »). Rejeté : `@tous` /
  `@partie`, qui ne sont pas les mots demandés et qu'un pseudo courant (« Tous ») rendrait ambigus.
- **Les participants, d'après le serveur** : chaque activité dit qui y participe (`Activity.participants`, facultatif) ;
  la table de cartes répond ses places tenues par un joueur (`seats[].user`), connecté ou non — il garde sa place
  jusqu'au `/kick` et c'est à lui de jouer —, sans les robots ni les spectateurs. Sans réponse, les membres présents
  (`RoomRegistry.connected` : une connexion ouverte, ou la grâce de 15 s), exactement ceux que le salon montre présents
  (`MemberView.presence === 'here'`). L'auteur est retiré.
- **Le chat seul** : `@activity` y vaut les membres présents, comme une activité commune (l'équivalent de `@here`).
  Une seule règle sans cas à part (le chat est l'activité commune la plus simple : la présence suffit), et un usage
  réel : prévenir ceux qui sont là maintenant sans réveiller tout le salon. Rejeté : ne pas le proposer, un cas de plus
  dans le serveur et le client pour retirer une mention utile.
- **Figés à l'envoi** : le serveur résout les participants à l'envoi et les garde dans le message ; ni le chat ni les
  pastilles ne les recalculent. `@everyone`, lui, ne garde rien : « tous les membres » est vrai de quiconque lit le
  message dans le salon, et une liste de tout le salon ne serait pas bornée (aucune limite de membres).
- **Le format** (la compatibilité avec 0.1.0 levée par l'utilisateur le 2026-11-29) : une mention de membre reste
  `{ id, at, len }` ; une mention spéciale est `{ special: 'everyone' | 'activity', at, len }` ; le message porte, à
  côté de `data.mentions`, **une seule** liste `data.participants` (au plus 50 identifiants), présente seulement quand
  une mention `@activity` est gardée. Une liste par message plutôt que par mention : plusieurs « @activity » ne la
  répètent pas, la donnée reste petite et bornée (10 mentions de quelques champs, 50 identifiants). Rejeté : `ids`
  dans chaque mention (répété), `kind` ajouté à la mention de membre (change sans raison la forme que lisent déjà
  l'édition et les citations). La citation ne porte que les mentions (en texte : pas besoin des participants).
- **Une modification** (`add-message-edit`) : les mentions sont revérifiées, mais un message qui avait déjà figé ses
  participants les garde (figés à l'envoi) ; une modification qui ajoute le premier « @activity » les fige alors ; une
  modification qui retire tout « @activity » retire la liste.
- **L'intention** : `mentions` accepte `{ id, at }` ou `{ special, at }` ; le serveur vérifie la place (« @everyone »
  ou « @activity » seul) comme pour un pseudo, retire un `@activity` sans participant. `checkMentions` reçoit les
  participants en 4ᵉ argument facultatif (sans lui, aucun `@activity` n'est gardé) et rend `participants` avec les
  mentions quand il en faut.
- **Le prédicat unique** : `mentionsMe(message, moi)` (`packages/shared/src/mentions.ts`, celui des pastilles
  d'EXT-001 2.2) : faux pour mon propre message ; vrai pour une mention de moi, pour `@everyone`, et pour `@activity`
  si je suis dans les participants figés. Tout est dans le message : aucun contexte (liste des membres, activité)
  n'est nécessaire, ce que demandent le service worker de l'extension et `POST /api/unread` (`unreadTally`). La
  requête de `POST /api/unread`, qui range d'abord les messages qui me mentionnent avant de n'en garder que 10, lit
  les trois formes en SQL (`data.mentions[].id`, `special = 'everyone'`, `special = 'activity'` et
  `data.participants`).
- **L'affichage** : surligné comme une mention, dans l'accent (le bleu des mentions) plutôt qu'une couleur de joueur,
  plus appuyé quand il me vise ; en texte dans une citation.

### 8. Une réponse à mon message me mentionne (décision de l'utilisateur, 2026-11-29)

Quelqu'un me répond : les pastilles passent au bleu, et le message est marqué comme une mention. `mentionsMe` lit
l'auteur du message cité (`MessageView.reply.from`, la citation que le serveur joint déjà ; `null` quand il est
effacé) : vrai quand c'est moi, jamais pour mon propre message. Aucune donnée de plus dans le message. `POST
/api/unread` joint le message cité par `reply_to` (dans le même salon) pour lire son auteur, et range ces réponses
d'abord avec les mentions, avant la limite de 10 lignes. Rejeté : recopier l'auteur cité dans `data` à l'envoi (une
donnée en double, et rien pour les réponses déjà envoyées).

## Risks / Trade-offs

- **Liaison d'un salon à l'autre** : inchangée (déjà vraie aujourd'hui). Si l'utilisateur veut l'empêcher, il faut un
  alias propre à chaque salon pour **tous** les champs qui portent un identifiant (`from`, réactions, `me`, membres,
  places, votes, sondages), avec une version de protocole et une extension nouvelles : un changement à part.
- **Renommage entre la suggestion et l'envoi** : la mention est retirée par le serveur, le texte reste lisible.
- **Pseudo contenant un `:code:`** : le code devient un emoji à l'envoi (`expandCodes`) avant la recherche des
  mentions ; un tel pseudo ne se mentionne pas. Rare, accepté.
- **Citations** : faites (décision 6).
- **Plus de 50 présents** : `@activity` ne garde que les 50 premiers (dans l'ordre d'arrivée dans le salon) ; un
  salon d'amis n'en approche pas.
- **Un membre nommé « everyone » ou « activity »** : le mot réservé l'emporte, ce membre ne se mentionne pas par son
  pseudo. Rare, accepté.
