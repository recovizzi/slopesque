## Why

Une faute de frappe, une mention oubliée, un mot de trop : aujourd'hui un message envoyé ne se corrige pas, il faut en
écrire un autre. L'utilisateur demande (2026-11-29) de pouvoir modifier son message : seul son auteur, dans les
**5 minutes** qui suivent l'envoi, autant de fois qu'il le veut dans ce délai ; un crayon dans la barre du message, le
champ du chat qui passe en mode modification, et la nouvelle version vue de tous, en direct, jusque dans les
citations et les mentions. L'exigence de compatibilité avec l'extension publiée 0.1.0 est levée (2026-11-29) : le
protocole prend la forme la plus nette, sans repli (la version du protocole change à part : `update-protocol-v2`,
protocole 2).

## What Changes

- **Qui et quand** : l'auteur seul, moins de 5 minutes après l'envoi (l'horloge du serveur et l'heure d'envoi qu'il a
  posée), autant de fois que voulu dans ce délai ; ensuite plus jamais. Le texte change (celui d'un message, ou d'une
  image, d'un sticker ou d'un GIF, avec ou sans texte) ; l'image peut être **retirée**, jamais remplacée (demande du
  2026-11-29 : retirer une image envoyée par erreur, faute de suppression des messages) ; jamais un vote, un sondage,
  un crédit social ou une ligne du salon. Une seule règle pure, partagée par le serveur et l'interface
  (`packages/shared`, `editCheck`).
- **Le crayon** : dans la barre du message au survol, à droite de « Répondre », un bouton « Modifier » (icône crayon),
  sur mes messages encore modifiables seulement ; il disparaît en direct quand le délai passe. Un seul minuteur pour
  toute la liste.
- **Le mode modification** : au-dessus du champ, une barre (comme celle de la réponse) montre le message tel qu'il est,
  avec ✕ (et Échap) pour annuler ; le champ prend son texte ; Entrée ou « Envoyer » remplace le message au lieu d'en
  envoyer un nouveau. Le brouillon gardé sur l'appareil est mis de côté puis rendu ; réponse et modification
  s'excluent ; pendant la modification, le « + » n'ajoute que des emoji (« Fichier », « Sticker », « GIF » grisés, la
  raison dans l'infobulle), une image déposée est refusée par une note.
- **Retirer l'image** : la barre de modification montre l'image, le sticker ou le GIF du message avec ✕ (« Retirer
  l'image »…) ; le retrait attend l'envoi (la flèche « Remettre l'image », au même coin, l'annule). Après : avec un texte, un message de texte ; sans
  texte, une ligne grise « Image retirée » (« Sticker retiré », « GIF retiré ») avec la marque, qui ne compte plus
  parmi les non-lus, ses citations disant les mêmes mots. Une image du chat retirée est supprimée (base et stockage)
  sauf si un autre message la montre ; un sticker reste dans la bibliothèque ; un GIF est seulement détaché.
- **Protocole** : l'intention `chat:edit { id, text, mentions, removeMedia? }` (limitée comme l'envoi) et l'événement
  `message-edited { message, quote }` : le message remplacé à sa place (même identifiant), et la citation nouvelle des
  réponses qui le citent. `MessageView.editedAt` (l'heure de la dernière modification). Refus en clair : « Ce message
  ne peut plus être modifié. », « Tu ne peux modifier que tes messages. », « Le message ne peut pas être vide. »,
  « Ce message ne peut pas être modifié. », « Ce message n'existe plus. », « Ce message n'a pas d'image à retirer. ».
  Une sorte de message `removed` (l'image retirée sans texte), `MediaView.removed` et `Quote.removed`.
- **La cascade** : les citations du message (lues à chaque chargement depuis le message cité, et mises à jour en direct
  par l'événement) montrent le nouveau texte, mentions résolues comme aujourd'hui ; les mentions sont vérifiées de
  nouveau (`checkMentions`), un joueur ajouté est mentionné, un joueur retiré ne l'est plus ; l'aperçu de lien suit le
  premier lien ; l'historique et le chat gardé sur l'appareil ont la version modifiée.
- **La flèche du haut** (2026-11-30, comme Slack ou Discord) : ↑ dans le champ vide (sans suggestions, ni
  modification ni réponse en cours) ouvre la modification de mon dernier message encore modifiable ; sinon rien.
- **La marque** : à la fin du message modifié, petit et gris, « (modifié à 14:35) », l'heure écrite comme celle des
  messages, la date complète dans l'infobulle de la bibliothèque.
- **Données** : `messages.edited_at` (migration) ; aucun historique des versions, seul le dernier texte est gardé.

## Impact

- Specs : `chat-activity` (trois exigences ajoutées ici) ; `add-mentions` (« Mentions vérifiées par le serveur » :
  une modification revérifie) ; `add-message-times` (« Heure des messages » : la marque de modification).
- `packages/shared` : `message-edit.ts` (`EDIT_WINDOW`, `editCheck`), `protocol/chat.ts` (`chat:edit`,
  `MessageView.editedAt`), `protocol/room.ts` (`message-edited`) ; empreintes de `protocol.test.ts`.
- `apps/server` : `db/schema.ts` + `drizzle/0004_*.sql`, `chat/chat.service.ts` (`edit`, `editedAt`, la reprise
  `since`), `chat/chat-room.service.ts` (`edit`), `chat/chat.gateway.ts` ; `test/message-edit.test.ts`.
- `apps/web` : `app/store.ts`, `features/chat/` (le crayon, `useEditable`, la barre de modification, le mode du champ,
  la marque), l'icône `pencil` ; tests.
- `tests/e2e` : `run/message-edit.mjs` dans la suite `run`.
- La bulle de l'icône et les pastilles bleues (`add-unread-badge`) : rien à changer ici ; une modification garde
  l'identifiant du message (rien n'est compté deux fois) et remplace ses mentions dans le store et en base, que les
  comptes relisent (`design.md`, décision 7).

## Questions ouvertes

- **Une mention ajoutée à un message déjà vu** : le message est marqué dans le chat pour le joueur nouvellement
  mentionné, mais aucune pastille ne se rallume (le compte suit les identifiants vus). À confirmer : faut-il qu'une
  mention ajoutée par une modification compte comme une mention non lue ?
- **Une réponse citant un ancien texte** : la citation suit toujours la dernière version du message cité (la réponse
  peut sembler répondre à autre chose). C'est la règle demandée ; à confirmer à l'usage.
