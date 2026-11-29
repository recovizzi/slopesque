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

**Non-Goals :** supprimer son message ; modifier l'image d'un message ; garder ou montrer les versions précédentes ;
modifier un vote, un sondage, un crédit social, une ligne du salon.

## Decisions

### 1. Une règle pure, partagée : `editCheck`

`packages/shared/src/message-edit.ts` : `EDIT_WINDOW` (5 minutes) et `editCheck(message, moi, maintenant)` qui
répond `ok`, `not-mine`, `kind` ou `late`. Modifiable : un message de joueur (`text`), ou une image, un sticker, un GIF
(`media`) **qui a un texte** ; son auteur ; `maintenant - at < EDIT_WINDOW` (4 min 59 s : oui ; 5 min tout juste :
non, comme la limite des groupes d'`add-message-times`). Le délai part de l'envoi, pas de la dernière modification :
une suite de modifications ne prolonge rien. Le serveur l'applique avec son horloge et `created_at` ; l'interface,
avec mon horloge corrigée du décalage mesuré (`clockSkew`), seulement pour montrer ou cacher le crayon. Rejeté : deux
règles écrites à part (serveur, interface), qui finiraient par différer d'une seconde ou d'une sorte de message.

### 2. Protocole : `chat:edit` et `message-edited`

- `chat:edit { id, text, mentions? }` → `null`. `text` : 1 à 500 caractères après `trim` (« Le message ne peut pas
  être vide. », le message d'erreur du schéma) ; `mentions` comme `chat:send`. Limité par le même débit que l'envoi
  (`LIMITS.messages`) : modifier en boucle coûte comme écrire.
- Refus, dans cet ordre : message absent du salon (« Ce message n'existe plus. ») ; pas l'auteur (« Tu ne peux modifier
  que tes messages. ») ; sorte non modifiable (« Ce message ne peut pas être modifié. ») ; délai passé (« Ce message
  ne peut plus être modifié. ») ; une mention d'un inconnu (« Ce joueur n'est pas dans le salon. »).
- Texte et mentions inchangés : rien n'est écrit ni envoyé (`editedAt` ne bouge pas).
- `{ type: 'message-edited', message, quote }` à tout le salon : `message`, la vue complète du message (même
  `id`, réactions, citation, image), que chacun remplace à sa place ; `quote`, la citation nouvelle de ce message
  (`quote()`, la même fonction que la lecture), que chacun pose sur chaque réponse qui le cite (`reply.id`).
- `MessageView.editedAt?: number | null` : l'heure de la dernière modification (ms, serveur), absente ou nulle pour un
  message jamais modifié.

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
la barre ; le crayon a son libellé et le focus visible des autres boutons de la barre.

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
- **Images** : seul le texte change. Pendant la modification, ni « + » ni image en attente au-dessus du champ ; une
  image déjà en attente reste de côté et revient après ; une image déposée sur le chat termine la modification (elle
  attend alors, comme d'habitude). Pas de commande non plus : un texte qui commence par « / » est le texte du message.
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

## Risks / Trade-offs

- **La réponse décalée** : une réponse écrite avant la modification cite le nouveau texte. Accepté (la règle
  demandée), et la marque « (modifié à …) » le signale sur le message cité.
- **Une page de plus à la reprise** : au pire, la fenêtre de 5 minutes rafraîchit jusqu'à une page de messages ;
  au-delà, la dernière page. Négligeable.
- **Le crayon d'une horloge fausse** : le décalage est mesuré à la connexion ; un crayon montré quelques secondes de
  trop mène au refus du serveur, en clair.
