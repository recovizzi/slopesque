## Context

Un message (`messages`) a son texte, ses données (`data` : `mentions`, `preview`), son auteur et son heure d'envoi
(`created_at`, posée par le serveur). Une réponse ne garde que l'identifiant du message cité (`reply_to`) : sa citation
(`Quote`, 200 caractères et les mentions qui y tiennent, `quote()` de `chat/message-views.ts`) est construite à
chaque lecture depuis le message cité. Le client garde la liste des messages dans son store (Zustand), la réécrit sur
l'appareil (300 derniers, `lib/chat-cache.ts`) et, en rentrant dans le salon, ne demande que ce qui suit son dernier
message, avec les 30 derniers rafraîchis (`ChatService.since`). Les pastilles (`add-unread-badge`) comptent les
messages d'identifiant plus grand que le dernier vu, à partir du store (panneau) ou de la base (`POST /api/unread`).

## Goals / Non-Goals

**Goals :** modifier le texte de son message pendant 5 minutes, autant de fois que voulu ; la version nouvelle partout
(chez tous, en direct ; citations, mentions, aperçu, historique, appareil) ; le serveur seul juge (auteur, délai,
mentions) ; une marque discrète « (modifié à 14:35) ».

**Non-Goals :** supprimer son message ; remplacer l'image d'un message (la retirer, oui : décision 8) ; garder ou
montrer les versions précédentes ; modifier un vote, un sondage, un crédit social, une ligne du salon.

## Decisions

### 1. Une règle pure, partagée : `editCheck`

`packages/shared/src/message-edit.ts` : `EDIT_WINDOW` (5 minutes) et `editCheck(message, moi, maintenant)` qui
répond `ok`, `not-mine`, `kind` ou `late`. Modifiable : un message de joueur (`text`), ou une image, un sticker, un GIF
(`media`), avec ou sans texte (décision 8 ; pas `removed`, la ligne d'une image retirée) ; son auteur ; `maintenant - at < EDIT_WINDOW` (4 min 59 s : oui ; 5 min tout juste :
non, comme la limite des groupes d'`add-message-times`). Le délai part de l'envoi, pas de la dernière modification :
une suite de modifications ne prolonge rien. Le serveur l'applique avec son horloge et `created_at` ; l'interface,
avec mon horloge corrigée du décalage mesuré (`clockSkew`), seulement pour montrer ou cacher le crayon. Rejeté : deux
règles écrites à part (serveur, interface), qui finiraient par différer d'une seconde ou d'une sorte de message.

### 2. Protocole : `chat:edit` et `message-edited`

- `chat:edit { id, text, mentions, removeMedia? }` → `null`. `text` : 0 à 500 caractères après `trim` ; vide, il est
  refusé en clair (« Le message ne peut pas être vide. ») sur un message sans image (décision 8) ; `removeMedia: true`
  retire l'image du message (décision 8) ; `mentions` comme `chat:send` (obligatoire, vide sans mention, depuis
  `update-protocol-v2`). Limité par le même débit que l'envoi
  (`LIMITS.messages`) : modifier en boucle coûte comme écrire.
- Refus, dans cet ordre : message absent du salon (« Ce message n'existe plus. ») ; pas l'auteur (« Tu ne peux modifier
  que tes messages. ») ; sorte non modifiable (« Ce message ne peut pas être modifié. ») ; délai passé (« Ce message
  ne peut plus être modifié. ») ; un retrait sans image (« Ce message n'a pas d'image à retirer. ») ; un texte vide
  sans image (« Le message ne peut pas être vide. ») ; une mention d'un inconnu (« Ce joueur n'est pas dans le
  salon. »).
- Texte et mentions inchangés, sans retrait : rien n'est écrit ni envoyé (`editedAt` ne bouge pas).
- `{ type: 'message-edited', message, quote }` à tout le salon : `message`, la vue complète du message (même
  `id`, réactions, citation, image), que chacun remplace à sa place ; `quote`, la citation nouvelle de ce message
  (`quote()`, la même fonction que la lecture), que chacun pose sur chaque réponse qui le cite (`reply.id`).
- `MessageView.editedAt: number | null` : l'heure de la dernière modification (ms, serveur), nulle pour un message
  jamais modifié (d'abord facultatif, toujours présent depuis `update-protocol-v2`).

Rejeté : réutiliser `message-updated` (l'aperçu, les votes) — il ne dit pas que c'est une modification et ne porte pas
les citations ; envoyer à part chaque réponse réécrite — autant d'événements que de réponses, et les réponses non
chargées par le client n'en ont pas besoin (elles arrivent avec la bonne citation, lue à la demande).

### 3. Données : `edited_at`, aucun historique

Une colonne `messages.edited_at` (`timestamptz`, nulle), migration `0004`. Le texte et `data.mentions` sont remplacés
sur la ligne ; **aucune version précédente n'est gardée** (recommandation de l'utilisateur, retenue) : plus simple, et
ce que le joueur a corrigé ne reste lisible par personne, ni par l'interface, ni par l'historique, ni par la console.
Rejeté : une table des versions (montrer « voir les versions », modérer après coup) — rien ne le demande, et c'est
garder ce que le joueur a voulu retirer.

### 4. La cascade

- **Citations** : à la lecture (historique, entrée dans le salon), la citation est construite depuis le message cité :
  elle a déjà le nouveau texte. En direct, l'événement porte la citation : chaque client la pose sur ses réponses à ce
  message, la bulle de la citation lisant le message lui-même quand il est chargé. Les mentions de la citation sont
  celles du nouveau texte qui tiennent dans ses 200 caractères, résolues au pseudo actuel sans couleur
  (`add-mentions`, décision 6).
- **Mentions** : le client relève les mentions du nouveau texte (`findMentions`, comme à l'envoi : le membre choisi
  dans les suggestions d'abord) ; le serveur les vérifie de nouveau (`checkMentions`, membres actuels) et **remplace**
  la liste : un joueur ajouté est mentionné (son message marqué, `mentionsMe`), un joueur retiré ne l'est plus.
- **Aperçu de lien** : gardé si le premier lien du texte est le même ; sinon retiré avec la modification et cherché de
  nouveau, comme à l'envoi (`message-updated` quand il arrive).
- **Appareil** : le store remplace le message à sa place, et le chat gardé sur l'appareil est réécrit depuis le store.
  À la reprise, `since` rafraîchit, en plus des 30 derniers messages gardés, **tous ceux écrits dans les 5 minutes
  avant le dernier message de l'appareil** : un message modifiable ne l'est que 5 minutes après son envoi, donc toute
  modification manquée hors ligne (et toute réponse qui le cite, écrite avant elle) tombe dans cette fenêtre. Trop de
  messages dans la fenêtre (plus d'une page) : la dernière page, comme quand trop de messages sont arrivés.

### 5. L'interface : le crayon et un seul minuteur

Le crayon (`Pressable` + `Icon name="pencil"`, « Modifier », à droite de « Répondre » dans la barre au survol) est
rendu pour les messages que `editCheck` accepte maintenant. `useEditable` (un seul par liste) calcule l'ensemble des
identifiants modifiables à l'instant gardé en état ; tant qu'un de mes messages l'est, un seul intervalle d'une seconde
recalcule l'ensemble et ne change l'état **que si l'ensemble change** : la liste ne se redessine qu'à l'apparition ou à
la disparition d'un crayon. Rejeté : un minuteur par message (autant de minuteurs que de messages), ou l'heure du
serveur à la seconde pour toute la liste (`useServerNow`, un rendu de la liste par seconde).

Accessibilité : la barre s'affiche aussi quand le focus est dans le message (son heure, une réaction, un lien) ou dans
la barre ; le crayon a son libellé et le focus visible des autres boutons de la barre. La barre peut prendre le focus dès que le focus est n'importe où dans le
message (`:focus-within`, invisible et sans clic tant qu'elle n'est pas montrée) : montrée seulement par
`:has(:focus-visible)`, elle était cachée l'instant du passage du focus vers elle, et Chrome lâchait le focus du bouton
(Maj+Tab depuis l'heure d'un message tombait sur la page ; corrigé le 2026-11-29).

### 6. Le mode modification du champ

- **État** : `Chat` garde `edit = { id, text } | null` à côté de `replyTo`. Le champ montre `edit.text` pendant la
  modification, le brouillon sinon : le brouillon n'est **jamais** touché pendant la modification (ni dans le champ,
  ni sur l'appareil), il revient tel quel à la fin (envoyée ou annulée). Le texte en cours de modification n'est pas
  gardé sur l'appareil : fermer le panneau annule la modification, le brouillon reste. Rejeté : écrire le texte modifié
  dans le brouillon (un message déjà envoyé se retrouverait renvoyé comme nouveau).
- **La barre** au-dessus du champ (`EditBar`, la forme de la barre de réponse) : crayon, « Modifier ton message », le
  message tel qu'il est maintenant (lu dans le store : une réaction, un aperçu, une autre modification la suivent),
  ✕ « Annuler la modification » ; Échap annule aussi (après les suggestions ouvertes).
- **Réponse et modification s'excluent** : le crayon ferme la réponse en cours ; « Répondre » ferme la modification.
- **Images** : jamais ajoutées ni remplacées ; l'image du message peut être retirée (décision 8). Pendant la
  modification, le « + » garde « Emoji » (emoji et emoji du salon, écrits au curseur) ; « Fichier », « Sticker » et
  « GIF » sont grisés, leur raison dans l'infobulle de la bibliothèque (`MenuItem` gagne `tip` : un élément grisé avec
  une raison reste atteignable au survol et au clavier, `aria-disabled`, sans action). Une image en attente au-dessus
  du champ reste de côté et revient après. Une image **déposée** sur le chat est refusée par une note, et la
  modification continue : la terminer en silence perdrait le texte modifié et le retrait en attente, et ferait croire
  que l'image remplace celle du message (choix de 2026-11-29, au lieu de « une image déposée termine la
  modification »). Pas de commande non plus : un texte qui commence par « / » est le texte du message.
- **Envoi** : Entrée ou « Envoyer » envoie `chat:edit` (codes `:emoji:` écrits en emoji, mentions relevées) ; réussi,
  le mode se termine et le brouillon revient ; refusé, l'erreur s'affiche sous le chat (`note`) et le mode reste
  (le texte n'est pas perdu ; ✕ pour abandonner).

### 7. Les pastilles et la bulle de l'icône

Une modification **garde l'identifiant** du message et n'en crée aucun : le compte des non-lus (identifiants plus
grands que le dernier vu) ne bouge pas, rien n'est compté deux fois. Les pastilles bleues (`add-unread-badge`,
`unreadTally` et `mentionsMe` de `packages/shared`) comptent depuis les messages du store, que l'événement remplace à
leur place, et la route `POST /api/unread` lit les `data` actuelles de chaque message en base : sans rien changer de
leur côté, une mention **ajoutée** à un message encore non lu le fait compter comme mention (la pastille passe au
bleu), une mention **retirée** ne compte plus. Une mention ajoutée à un message **déjà vu** ne rallume aucune pastille
(question ouverte du `proposal.md`) ; elle marque le message dans le chat. La route `POST /api/unread` ne change pas.

### 8. Retirer l'image (2026-11-29)

Demande de l'utilisateur : pendant les 5 minutes, pouvoir retirer une image envoyée par erreur (faute de suppression
des messages, à revoir selon les retours), sans jamais la remplacer (la citation et l'usage restent simples).

- **L'interface** : `Editing` gagne `removeMedia`. La barre de modification montre l'image du message (`Thumb`, son
  bouton du coin : « Retirer l'image », « Retirer le sticker », « Retirer le GIF » ; une image déjà partie : l'icône
  `imageOff`) ; le clic ne fait que marquer le retrait en attente : la vignette devient une image vide, et le même bouton de coin
  devient une flèche de retour « Remettre l'image » (infobulle de la bibliothèque) — retirer et remettre au même endroit,
  sans texte qui pousse le ✕ de la barre hors du panneau étroit (retour de l'utilisateur, 2026-11-29).
  Entrée envoie le texte et le retrait ensemble ; Échap / ✕ abandonnent tout. Un message d'image sans texte se
  modifie comme un autre (le champ vide, prêt pour un texte).
- **Le protocole** : `chat:edit { …, removeMedia: true }` (un seul envoi : texte et retrait sont une même
  modification, un seul `message-edited`, une seule marque). Rejeté : une intention à part (`chat:unattach`) — deux
  envois, deux événements, et l'état intermédiaire (texte nouveau, image encore là) visible des autres.
- **Le message après** : retirée, l'image est détachée (`media_id`, `gif` effacés). Avec un texte, le message devient
  `text` (`media_kind` effacé) : un message comme un autre, modifiable jusqu'à la fin de sa fenêtre. Sans texte, il
  devient `removed` (`media_kind` gardé : ce qu'était l'image), une sorte de message nouvelle : la vue a
  `media: { kind, src: null, removed: true }`, la citation `removed: true` et la sorte de l'image ; l'interface dit
  « Image retirée » (« Sticker retiré », « GIF retiré »), gris, avec la marque. Rejeté : supprimer la ligne (pas de
  suppression des messages, et les réponses perdraient leur citation) ; un drapeau dans `data` sur un message `media`
  (chaque lecteur — pastilles, crayon, route `/api/unread` — devrait le connaître, alors qu'une sorte à part sort
  d'elle-même de `COUNTED_KINDS` et d'`editCheck`).
- **Les pastilles** : `removed` n'est pas dans `COUNTED_KINDS` : la ligne ne compte plus parmi les non-lus. Le compte
  du panneau se refait depuis le store (le message remplacé à sa place), celui de la route `POST /api/unread` depuis la
  base : un non-lu de moins, des deux côtés, sans rien changer ailleurs.
- **La base et le stockage** : une image du chat (`usage = 'chat'`) retirée est supprimée tout de suite, ligne `media`
  et fichier, par le chemin de la console (`media:delete`), extrait en `MediaService.discard` — sauf si un autre
  message la montre encore (une image est unique par fichier et usage : le même fichier envoyé deux fois est la même
  ligne). Un sticker (`usage = 'sticker'`, à la bibliothèque du salon) n'est jamais supprimé par un retrait : détaché
  seulement. Un GIF n'est pas stocké : détaché. L'aperçu de lien suit la règle de toujours (le premier lien du texte).

## Risks / Trade-offs

- **La réponse décalée** : une réponse écrite avant la modification cite le nouveau texte. Accepté (la règle
  demandée), et la marque « (modifié à …) » le signale sur le message cité.
- **Une page de plus à la reprise** : au pire, la fenêtre de 5 minutes rafraîchit jusqu'à une page de messages ;
  au-delà, la dernière page. Négligeable.
- **Une image retirée pendant qu'un autre l'envoie** : le même fichier envoyé au même moment par un autre joueur
  peut trouver l'image supprimée entre son envoi et son message (« Image introuvable : envoie-la de nouveau. »).
  Rare, et dit en clair.
- **Le crayon d'une horloge fausse** : le décalage est mesuré à la connexion ; un crayon montré quelques secondes de
  trop mène au refus du serveur, en clair.
