## ADDED Requirements

### Requirement: Modifier son message
Un joueur SHALL pouvoir modifier le texte de son propre message **moins de 5 minutes après l'avoir envoyé**, autant de
fois qu'il le veut dans ce délai, compté depuis l'envoi (une modification ne le prolonge pas). Est modifiable : un
message de texte, ou le texte d'une image, d'un sticker ou d'un GIF qui en a un ; jamais l'image elle-même, ni un vote,
un sondage continué dans le chat, un crédit social ou une ligne du salon. La barre au survol d'un message MUST avoir, à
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
- ni le « + » ni une image en attente ne sont montrés : seul le texte change ; une image déjà en attente revient après
  la modification ; une image déposée sur le chat termine la modification ;
- aucune commande : le texte, même commençant par « / », est celui du message.

Une modification refusée MUST garder le mode et le texte, et dire pourquoi sous le chat.

#### Scenario: Corriger une faute
- **WHEN** Léa envoie « on jou ? », survole son message, clique « Modifier », corrige en « on joue ? » et appuie sur
  Entrée
- **THEN** son message devient « on joue ? » chez tous les joueurs, aucun nouveau message n'est envoyé, et le champ de
  Léa retrouve ce qu'il contenait avant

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

### Requirement: Modification vérifiée par le serveur
Le serveur MUST accepter une modification seulement de l'**auteur** du message, pour un message modifiable (texte, ou
texte d'une image), dans le salon du joueur, et **moins de 5 minutes** après l'heure d'envoi qu'il a posée, selon sa
propre horloge (4 min 59 s : acceptée ; 5 min tout juste : refusée). Il MUST refuser, en clair : « Ce message ne peut
plus être modifié. » (délai passé), « Tu ne peux modifier que tes messages. », « Le message ne peut pas être vide. »,
« Ce message ne peut pas être modifié. » (un vote, un sondage, une image sans texte…), « Ce message n'existe plus. ».
La modification MUST être limitée par le même débit que l'envoi. Le serveur MUST remplacer le texte et les mentions du
message (vérifiées de nouveau, comme à l'envoi), garder l'heure de la modification, et MUST NOT garder les versions
précédentes. Un texte et des mentions inchangés ne changent rien. L'aperçu de lien MUST suivre le premier lien du
nouveau texte (gardé s'il est le même, sinon cherché de nouveau).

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
