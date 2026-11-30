## ADDED Requirements

### Requirement: Modifier son message
Un joueur SHALL pouvoir modifier le texte de son propre message **moins de 5 minutes après l'avoir envoyé**, autant de
fois qu'il le veut dans ce délai, compté depuis l'envoi (une modification ne le prolonge pas). Est modifiable : un
message de texte, ou une image, un sticker ou un GIF, avec ou sans texte (son texte s'ajoute, change ou s'efface ; son
image peut être **retirée**, jamais remplacée : exigence « Retirer l'image de son message ») ; jamais un vote, un
sondage continué dans le chat, un crédit social, une ligne du salon, ni un message dont l'image a été retirée sans
qu'il reste de texte. La barre au survol d'un message MUST avoir, à
droite de « Répondre », un bouton **Modifier** (icône crayon, libellé « Modifier »), sur mes messages encore
modifiables seulement ; il MUST disparaître en direct quand le délai passe, sans recharger. La barre MUST aussi
s'afficher quand le focus est dans le message ou dans la barre, pour que le crayon s'atteigne au clavier.

Un clic sur le crayon MUST passer le champ du chat en **mode modification** : au-dessus du champ, une barre montre le
message tel qu'il est (son texte, ou ce qu'était son image, avec ses mentions au pseudo actuel), avec un ✕ (« Annuler
la modification ») et Échap pour annuler ; le champ prend le texte du message, prêt à être modifié. Entrée ou
« Envoyer » MUST remplacer le message au lieu d'en envoyer un nouveau. Pendant la modification :
- le **brouillon** gardé sur l'appareil MUST rester tel quel (ni remplacé dans le champ après coup, ni effacé, ni
  réécrit) et revenir dans le champ à la fin de la modification, envoyée ou annulée ; le texte modifié n'est pas gardé
  sur l'appareil (fermer le panneau annule la modification) ;
- la **réponse** et la modification MUST s'exclure : le crayon ferme la réponse en cours, « Répondre » ferme la
  modification ;
- le **« + »** reste, mais seuls les **emoji** s'y ajoutent au texte (« Emoji » : les emoji et ceux du salon, écrits
  au curseur comme d'habitude) ; « Fichier », « Sticker » et « GIF » MUST être grisés, et leur infobulle (celle de la
  bibliothèque, au survol et au focus) MUST dire pourquoi : « Pendant une modification, seuls les emoji s'ajoutent :
  une image, un sticker ou un GIF part dans un nouveau message. » ; une image ne s'ajoute ni ne remplace jamais celle
  du message ;
- une image déjà en attente au-dessus du champ n'est pas montrée et revient après la modification ; une image
  **déposée** sur le chat MUST être refusée sans rien remplacer ni terminer la modification, et une note sous le chat
  dit : « Pendant une modification, seuls les emoji s'ajoutent : envoie l'image dans un nouveau message. » ;
- aucune commande : le texte, même commençant par « / », est celui du message.

Une modification refusée MUST garder le mode et le texte, et dire pourquoi sous le chat.

**La flèche du haut** (comme Slack ou Discord, décision de l'utilisateur du 2026-11-30) : la touche ↑ dans le champ du
chat **vide**, quand aucune liste de suggestions n'est ouverte et que je ne suis ni en train de modifier un message ni
de répondre, MUST ouvrir la modification de **mon message le plus récent encore modifiable** (la même règle que le
crayon : `editCheck`, moins de 5 minutes, à l'heure du serveur), exactement comme son crayon (la barre, le texte dans
le champ, le curseur à la fin) ; sans message modifiable, ↑ ne fait rien. Un champ qui contient du texte garde la
flèche pour le curseur ; une liste de suggestions ouverte la garde pour se déplacer.

#### Scenario: Corriger une faute
- **WHEN** Léa envoie « on jou ? », survole son message, clique « Modifier », corrige en « on joue ? » et appuie sur
  Entrée
- **THEN** son message devient « on joue ? » chez tous les joueurs, aucun nouveau message n'est envoyé, et le champ de
  Léa retrouve ce qu'il contenait avant

#### Scenario: La flèche du haut
- **WHEN** Léa a envoyé « on jou ? » il y a 1 min, puis appuie sur ↑ dans le champ vide
- **THEN** la barre de modification s'ouvre sur « on jou ? », le champ le contient, le curseur à la fin ; Entrée
  enregistre la correction

#### Scenario: La flèche du haut sans message modifiable
- **WHEN** le dernier message de Léa a 6 minutes (ou le champ contient déjà du texte) et elle appuie sur ↑
- **THEN** rien ne s'ouvre

#### Scenario: Le crayon disparaît
- **WHEN** Léa a envoyé un message il y a 4 min 58 s et laisse le chat ouvert
- **THEN** le crayon de ce message est là, puis disparaît 2 secondes plus tard

#### Scenario: Pas sur le message d'un autre
- **WHEN** Léa survole un message de Hugo
- **THEN** la barre n'a pas de crayon

#### Scenario: Le brouillon mis de côté
- **WHEN** Léa a écrit « à plus » sans l'envoyer, clique le crayon d'un de ses messages, puis appuie sur Échap
- **THEN** le champ montre le texte du message pendant la modification, puis de nouveau « à plus »

#### Scenario: Réponse ou modification
- **WHEN** Léa répond à Hugo puis clique le crayon de son propre message
- **THEN** la barre de réponse disparaît, la barre de modification la remplace

#### Scenario: Des emoji, pas d'image
- **WHEN** Léa modifie son message et ouvre le « + »
- **THEN** « Emoji » ajoute un emoji au texte ; « Fichier », « Sticker » et « GIF » sont grisés, leur infobulle dit
  qu'une image, un sticker ou un GIF part dans un nouveau message

#### Scenario: Une image déposée pendant la modification
- **WHEN** Léa modifie son message et dépose une image sur le chat
- **THEN** l'image n'est pas prise, la modification continue avec son texte, et la note dit d'envoyer l'image dans un
  nouveau message

### Requirement: Retirer l'image de son message
Pendant les 5 minutes où son message est modifiable, son auteur SHALL pouvoir en **retirer** l'image, le sticker ou le
GIF (une image envoyée par erreur ne reste pas, faute de pouvoir supprimer un message), mais jamais le **remplacer** :
une autre image part dans un nouveau message. Quand le message modifié a une image, un sticker ou un GIF, la barre de
modification MUST le montrer (une vignette ; une image déjà partie : son icône) avec un ✕ nommé « Retirer l'image »,
« Retirer le sticker » ou « Retirer le GIF », dans son coin. Le ✕ ne retire rien tout de suite : la vignette MUST
devenir une image vide (l'icône d'image barrée, cadre en pointillés) et, au même coin, une flèche de retour nommée
« Remettre l'image » (« Remettre le sticker », « Remettre le GIF »), son nom dans l'infobulle de la bibliothèque au
survol et au focus, l'annule : retirer et remettre se font au même endroit, sans texte qui élargisse la barre, dont le
✕ « Annuler la modification » MUST rester visible, panneau à 360 px compris. Le retrait part avec le texte, à Entrée ou
« Envoyer », et Échap ou ✕ « Annuler la modification » abandonnent les deux.

Le message ainsi modifié garde son identifiant, sa place, ses réactions et la marque « (modifié à …) » :
- **avec un texte** : il devient un message de texte (son texte, ses mentions, son aperçu de lien), toujours
  modifiable jusqu'à la fin des 5 minutes ;
- **sans texte** : il n'est pas supprimé (il n'y a pas de suppression des messages) ; il reste une ligne discrète,
  grise, « Image retirée » (« Sticker retiré », « GIF retiré »), suivie de la marque, qui ne se modifie plus et ne
  compte plus parmi les messages non lus (pastilles, bulle de l'icône) ; une citation de ce message dit les mêmes mots.

Un message d'image sans texte MUST être modifiable : y ajouter un texte (et des emoji), ou en retirer l'image ; effacer
le texte d'une image le laisse avec son image seule.

#### Scenario: Une image envoyée par erreur
- **WHEN** Léa envoie une image sans texte, clique « Modifier » moins de 5 minutes après, clique « Retirer l'image »
  puis appuie sur Entrée
- **THEN** chez tous, le message devient « Image retirée (modifié à 14:35) », et la citation d'une réponse à ce message
  dit « Image retirée »

#### Scenario: Remettre avant d'envoyer
- **WHEN** Léa clique « Retirer le sticker » dans la barre de modification, puis la flèche « Remettre le sticker », puis
  Entrée
- **THEN** le sticker reste dans le message

#### Scenario: Dans le volet, à 360 px
- **WHEN** Léa retire l'image de son message dans le panneau large de 360 px
- **THEN** la barre de modification montre l'image vide et sa flèche « Remettre l'image », et son ✕ « Annuler la
  modification » reste visible

#### Scenario: Retirer l'image, garder le texte
- **WHEN** Léa a envoyé une image avec « la vue », la modifie et retire l'image
- **THEN** le message devient le texte « la vue », marqué « (modifié à …) »

### Requirement: Modification vérifiée par le serveur
Le serveur MUST accepter une modification seulement de l'**auteur** du message, pour un message modifiable (texte, ou
image, sticker, GIF), dans le salon du joueur, et **moins de 5 minutes** après l'heure d'envoi qu'il a posée, selon sa
propre horloge (4 min 59 s : acceptée ; 5 min tout juste : refusée). Il MUST refuser, en clair : « Ce message ne peut
plus être modifié. » (délai passé), « Tu ne peux modifier que tes messages. », « Le message ne peut pas être vide. »
(un texte vide sur un message sans image), « Ce message n'a pas d'image à retirer. », « Ce message ne peut pas être
modifié. » (un vote, un sondage, une image déjà retirée sans texte…), « Ce message n'existe plus. ». La modification
MUST être limitée par le même débit que l'envoi. Le serveur MUST remplacer le texte et les mentions du message
(vérifiées de nouveau, comme à l'envoi), garder l'heure de la modification, et MUST NOT garder les versions
précédentes. Un texte et des mentions inchangés, sans retrait, ne changent rien. L'aperçu de lien MUST suivre le
premier lien du nouveau texte (gardé s'il est le même, sinon cherché de nouveau).

Le **retrait** d'une image MUST la détacher du message, et rien d'autre : il ne remplace jamais l'image. Une **image du
chat** retirée MUST être supprimée pour de bon, sa ligne en base et son fichier stocké, sauf si un autre message la
montre encore (le même fichier envoyé deux fois est la même image) ; un **sticker** n'est que détaché (il reste dans
la bibliothèque du salon et dans les autres messages) ; un **GIF** est un lien chez son fournisseur, détaché.

La modification MUST être envoyée à tout le salon, en direct : le message garde son identifiant et sa place, et
chaque **citation** de ce message au-dessus d'une réponse MUST montrer le nouveau texte (ses mentions résolues au
pseudo actuel, sans couleur) ; l'historique, l'entrée dans le salon et le chat gardé sur l'appareil MUST montrer la
version modifiée, y compris pour un joueur qui était hors ligne pendant la modification.

#### Scenario: Après 5 minutes
- **WHEN** Léa demande à modifier un message envoyé il y a 5 minutes tout juste
- **THEN** le serveur refuse : « Ce message ne peut plus être modifié. »

#### Scenario: Le message d'un autre
- **WHEN** un client demande à modifier un message de Hugo au nom de Léa
- **THEN** le serveur refuse : « Tu ne peux modifier que tes messages. »

#### Scenario: Une réponse citée
- **WHEN** Hugo a répondu à « on jou ? » de Léa, puis Léa le modifie en « on joue ? »
- **THEN** chez Léa et chez Hugo, la citation au-dessus de la réponse montre « on joue ? »

#### Scenario: Une mention ajoutée, une mention retirée
- **WHEN** Léa modifie « salut @Hugo » en « salut @Zoé »
- **THEN** le message mentionne Zoé (marqué chez elle) et ne mentionne plus Hugo (plus marqué chez lui)

#### Scenario: Une image retirée est supprimée
- **WHEN** Léa retire de son message une image que personne d'autre n'a envoyée
- **THEN** l'image n'existe plus sur le serveur (ni en base ni dans le stockage) ; envoyée aussi dans un autre
  message, elle y reste

#### Scenario: Un sticker retiré reste dans la bibliothèque
- **WHEN** Léa retire un sticker de son message
- **THEN** le sticker reste dans la bibliothèque du salon et dans les autres messages qui l'ont envoyé

#### Scenario: Hors ligne pendant la modification
- **WHEN** Hugo ferme le panneau, Léa modifie un message, puis Hugo rouvre le panneau
- **THEN** Hugo voit la version modifiée, sa marque, et les citations qui la suivent

### Requirement: Marque d'un message modifié
Un message modifié MUST montrer à sa fin, petit et gris, « (modifié à 14:35) » : l'heure de la dernière modification,
écrite comme l'heure des messages (heures et minutes, au fuseau du joueur), dans un élément `<time>` qui porte
l'instant exact ; au survol, et au clavier quand l'heure a le focus, l'infobulle de la bibliothèque MUST donner la
date et l'heure complètes, comme l'heure d'envoi. La marque suit chaque nouvelle modification. La citation d'un message
modifié ne porte pas de marque.

#### Scenario: La marque
- **WHEN** Léa modifie à 14:35 un message envoyé à 14:33
- **THEN** chez tous, le message finit par « (modifié à 14:35) », et le survol de l'heure dit « samedi 28 novembre 2026
  à 14:35 »
