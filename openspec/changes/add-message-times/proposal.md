## Why

Le chat n'affiche aucune heure : impossible de savoir quand un message a été écrit, ni de suivre une conversation
reprise le lendemain. La donnée existe déjà : chaque message arrive avec son heure d'envoi (`MessageView.at`, en
millisecondes, posée par le serveur) : rien à ajouter au protocole. (La raison donnée d'abord, « l'extension 0.1.0 est
publiée », ne tient plus : la compatibilité avec elle est levée depuis le 2026-11-29, `update-protocol-v2`.) Demande de
l'utilisateur (2026-11-24, tâche CHAT-002), décisions du 2026-11-28.

## What Changes

- **Heure des messages** : sous le dernier message d'un **groupe** (messages consécutifs d'un même joueur, chacun à
  moins de 5 minutes du précédent), son heure « 14:32 » ; la date et l'heure complètes au survol (infobulle), dans un
  élément `<time datetime>`.
- **Séparateurs de période** : une ligne horizontale avant la première ligne de chaque période, avec un de ces
  libellés seulement : « Aujourd'hui », « Hier », « La semaine dernière », « Le mois dernier ». Rien de plus ancien :
  le serveur supprime les messages de plus de 30 jours (purge chaque heure, `RETENTION.messages`). Avec les
  séparateurs, l'heure sous un message ne porte jamais la date.
- Règles pures et testées (`apps/web/src/lib/`) : groupes et périodes, avec leurs bornes (5 minutes tout juste,
  minuit, la limite de la semaine).
- Deux pièces génériques de la bibliothèque (`design/`) : `Timestamp` (un instant, sa date complète au survol) et
  `Divider` (une ligne de séparation avec son libellé).
- Rien d'autre ne bouge dans le chat : réponses, réactions, images, sondages et votes du chat, lignes du salon,
  brouillon, retour en bas et compte des nouveaux messages, chat du tiroir et chat plein écran.

## Impact

- Spec : `chat-activity` (deux exigences ajoutées).
- Code : `apps/web` seulement (`lib/`, `design/`, `features/chat/messages/`) ; ni le serveur, ni le protocole.

## Questions ouvertes

- Les votes, sondages continués dans le chat, changements de crédit social et lignes du salon n'ont pas d'heure (ils
  coupent seulement un groupe) : à confirmer.
- La citation d'une réponse ne montre pas l'heure du message cité (le survol de la citation le montre entier) : à
  confirmer.
