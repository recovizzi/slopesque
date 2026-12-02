## Why

Le Sondage n'existe aujourd'hui que comme **activité de groupe** : seul l'hôte le prépare, il occupe la scène de tout
le salon, et un sondage n'arrive dans le chat que si l'activité change pendant qu'il est ouvert. L'utilisateur veut
en faire la **première application personnelle** (tâche APPS-001.1, décisions du 2026-12-01, maquettes validées
`03`, `03b`, `04a`, `04b`, `04c`) : chacun prépare un sondage dans son coin, sans déranger le salon, et l'envoie
**dans le chat**, où tous y répondent. Ce changement fait le serveur, la carte du chat et un compositeur autonome ; la
coque des applications (en-tête, lanceur, rail) est le changement `add-personal-apps`, qui monte ce compositeur. Le
Sondage reste une activité de groupe tant que l'application n'est pas entièrement fonctionnelle (retrait : plus tard,
un changement à part).

## What Changes

- **Intention `poll:post`** : **n'importe quel joueur** du salon envoie un sondage directement dans le chat — question,
  type (choix définis avec image, sticker, GIF ou emoji ; choix libre ; gradient 1D ; gradient 2D de 3 à 8 coins),
  **durée** et **résultats secrets** propres à ce sondage (les durées de `POLL_DURATIONS`), **minimum de votes**
  (`null` : celui par défaut). La même validation et les mêmes images que `poll:publish` (extraites de l'activité dans
  un service partagé, `PollDrafts`). Limite de débit `LIMITS.polls` (5 par minute et par joueur). Autant de sondages
  ouverts en même temps que voulu, plusieurs par auteur. Le serveur écrit lui-même le message, au nom de son auteur.
- **Minimum de votes** : par défaut la **moitié des joueurs en ligne arrondie au-dessus**, au plus le nombre de
  membres du salon, au moins 1, **fixé à l'envoi** ; le vote de l'auteur compte. À l'échéance sous le minimum : fermé,
  résultats visibles, **non validé** (« Il a manqué des votes : 2 sur 4 ») ; minimum atteint : **validé**.
- **Règles du sondage du chat** : seul son **auteur** le termine avant l'heure (plus l'hôte) ; il se ferme aussi à la
  fin de son temps, ou quand tous les membres connectés ont répondu (spectateurs compris, l'auteur aussi) ; **l'auteur
  départage** une égalité ; pas de changement de réponse.
- **Carte du chat à parité** : tous les réglages en pastilles dès l'ouverture (durée ou temps restant, « Nominatif »
  ou « Résultats secrets », « Minimum N votes »), l'auteur et le type ; une jauge vers le minimum (« 2 / 4 votes pour
  valider · 5 en ligne ») ; **ma réponse reste visible** après l'envoi ; qui a répondu (pastilles, sauf en secret) ;
  « Terminer le sondage » pour l'auteur seul ; fermé : « validé » ou « il a manqué des votes ». Au clavier, un point
  du gradient se place avec les flèches (dans la forme), Entrée valide ; rôles et `aria` (radio des choix, valeur du
  point). À 360 px, un gradient 2D à 8 longues propositions reste lisible, sans débordement.
- **Vues par joueur** : la vue d'un sondage du chat porte `mine` (ma réponse) : le serveur envoie à chacun sa propre
  vue du message (`emitEach`) et l'historique du chat est construit pour celui qui le demande.
- **Compositeur autonome** (`features/poll/compose/PollComposer.tsx`) : la composition actuelle, sans la scène ni
  l'hôte, plus un bloc « Envoi dans le chat » (durée, secret, minimum −/champ/+ « sur N joueurs ») et « Envoyer dans
  le chat » avec son résumé. Après l'envoi, le formulaire repart à zéro mais **durée et secret restent** tant que le
  compositeur est monté ; leurs valeurs de départ : les réglages actuels du Sondage de l'hôte (Profil → Partie).
- **Le sondage continué depuis l'activité** (jusqu'au retrait de l'activité) : il devient un sondage du chat comme un
  autre (son hôte pour auteur, minimum 1), avec un texte neutre.
- **Indépendance** : les sondages du chat ne dépendent plus de l'activité Sondage (minuteurs réarmés au démarrage du
  serveur, même pour un salon où personne n'est encore revenu).

## Impact

- Spec : `poll-activity` (une exigence modifiée, cinq ajoutées).
- Protocole (`packages/shared`) : `poll:post` ; `ChatPollView` refait (`author`, `min`, `count`, `mine`,
  `validated`… ; `host` et `round` retirés), toutes ses valeurs toujours envoyées ; `LIMITS.polls`. Rien n'est publié
  depuis le protocole 2 : `PROTOCOL_VERSION` reste 2 ; les empreintes de `protocol.test.ts` mises à jour exprès.
- Serveur : `activities/poll/` (`poll-drafts.service.ts`, `chat-poll.service.ts`, `chat-poll-rules.ts`), `chat/`
  (vues par joueur), passerelle.
- Interface : `features/poll/` (carte, compositeur, clavier du gradient), sans toucher la coque (`app/Header.tsx`,
  `app/Stage.tsx`, le registre des applications).
- e2e : la suite `polls` adaptée (auteur qui termine, minimum, ma réponse, clavier) et une étape `poll:post`.

## Questions ouvertes

- « Tous ont répondu » compte l'auteur parmi les membres connectés (son vote compte pour le minimum) : un auteur qui ne
  répond pas laisse son sondage ouvert jusqu'à son heure ou jusqu'à « Terminer ». À confirmer.
- En résultats secrets, personne ne voit **qui** a déjà répondu pendant le sondage (le nombre seulement) : l'ordre
  des réponses dévoilerait sinon qui a répondu quoi. À confirmer.
- Le « nombre de joueurs du salon » qui borne le minimum : tous ses membres, absents compris. À confirmer.
- Aucune ligne du salon à l'envoi (« Léa envoie un sondage… » de la maquette `04a`) : la carte nomme déjà son auteur
  (« Sondage de Léa »). À confirmer.
