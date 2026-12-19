## ADDED Requirements

### Requirement: Carte d'un livre dans le chat
Un livre publié de Ma Petite Histoire SHALL pouvoir s'envoyer dans le chat comme une **carte** : un message de la sorte
`book`, envoyé par « Envoyer le lien dans le chat » de la publication (intention `book:send { bookId }`, avec les
gardes de tout message du chat), dont le serveur écrit les données (règle 4) : l'adresse, le titre, l'auteur, le
nombre de pages intérieures (comme l'atelier les compte), une couverture réduite servie par l'hôte des livres et la fin
de sa mise en ligne ; l'identifiant interne du livre MUST NOT être envoyé aux panneaux. Le texte du message MUST être le
titre ; cité, il se lit « Livre · *titre* ». La carte MUST montrer la couverture, le titre, « *auteur* · *N* pages »,
« En ligne jusqu'au *18 janv.* », puis, à trois jours ou moins, « Encore *N* jours en ligne » et « Dernier jour en
ligne » (le panneau compte lui-même avec l'horloge du serveur), **« Lire »** (le menu des liens du chat : navigateur
intégré ou nouvel onglet) et **« Copier le lien »**. Le serveur MUST tenir la carte juste : « Prolonger » change sa fin,
une republication sous le même nom change titre, auteur, pages, couverture et fin ; quand l'adresse ne mène plus au
livre (retrait, ménage d'un livre fini, `books:delete`, republication sous un autre nom), la carte MUST passer **hors
ligne** chez tous les joueurs des salons ouverts sans recharger (`message-updated`) : sans couverture, le titre grisé,
« Ce livre n'est plus en ligne. », ni « Lire » ni copie. Le panneau MUST aussi la montrer hors ligne de lui-même une
fois la fin passée. Une carte supprimée avec le compte de son auteur part avec ses messages. Cette sorte de message
porte le protocole 3 : une extension du protocole 2 est refusée (« Mets l'extension à jour »).
Spec : F-145g, F-007 ; round r8, décisions 110, 112 et 122.

#### Scenario: Hugo reçoit la carte
- **WHEN** Léa envoie la carte de « Pipo le petit nuage » dans le salon
- **THEN** Hugo voit la couverture, « Pipo le petit nuage », « Tata Léa · 24 pages », « En ligne jusqu'au … », et
  « Lire » lui propose le navigateur intégré ou un nouvel onglet

#### Scenario: Bientôt hors ligne
- **WHEN** il reste deux jours au livre
- **THEN** la carte dit « Encore 2 jours en ligne », couleur d'attente

#### Scenario: Retiré
- **WHEN** Léa retire le livre pendant que le salon de Hugo est ouvert
- **THEN** la carte de Hugo perd sa couverture et ses boutons et dit « Ce livre n'est plus en ligne. », sans recharger

#### Scenario: Prolongé
- **WHEN** Léa prolonge son livre
- **THEN** la carte de Hugo dit la nouvelle date de fin

#### Scenario: Citée
- **WHEN** Hugo répond à la carte
- **THEN** sa réponse cite « Livre · Pipo le petit nuage »

#### Scenario: Non lue
- **WHEN** Léa envoie la carte de son livre pendant que Hugo n'a pas le chat sous les yeux
- **THEN** la carte compte dans les non lus de Hugo et dans la pastille de l'icône, comme un document ; la carte de
  Hugo lui-même ne compte pas
