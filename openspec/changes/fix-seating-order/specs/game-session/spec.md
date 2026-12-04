## ADDED Requirements

### Requirement: Reprendre part après un changement d'activité
Chaque membre MUST redevenir spectateur (plus compté **joueur**) quand le salon change d'activité (une autre
activité, un autre jeu de cartes, ou une autre activité puis la même de nouveau), et reprendre part de lui-même —
« Participer » au Demi-disque, « Prendre une place » à une table de cartes —, pour qu'un joueur parti entre-temps ne
soit jamais compté dans la partie. Changer seulement le format de l'activité en cours (le mode du Demi-disque, le
nombre de places du jeu de cartes) MUST ne rien changer. Une manche lancée depuis une autre activité (« Distribuer »,
un tour du Demi-disque lancé du chat) MUST garder ses joueurs : le salon passe à son activité avec elle.

#### Scenario: Le Demi-disque après le Chat
- **WHEN** Léa et Malo ont cliqué « Participer » au Demi-disque ; l'hôte passe au Chat, puis de nouveau au Demi-disque
- **THEN** Léa et Malo sont spectateurs (la liste des joueurs le montre) ; le bouton « Participer » est de nouveau
  là, et seul celui qui le clique est candidat au tour suivant

#### Scenario: Un autre mode
- **WHEN** Léa a cliqué « Participer » au Demi-disque ; l'hôte passe du mode « Rayon » à « Amphithéâtre »
- **THEN** Léa reste candidate

### Requirement: Jamais un joueur exclu par un réglage
Un réglage de l'hôte MUST ne jamais retirer un joueur humain d'une partie : seuls des robots peuvent perdre leur place.
À une table de cartes, l'hôte ne peut pas mettre moins de places que de joueurs assis (voir `card-games`, « Prendre
une place »). Le Demi-disque, la Roulette et les sondages du chat n'ont pas de nombre de joueurs à régler : tout
membre qui le veut prend part.

#### Scenario: Une table pleine de joueurs
- **WHEN** cinq joueurs sont assis au Tarot à 5 et l'hôte choisit « Tarot à 4 »
- **THEN** le choix est grisé avec sa raison ; envoyé quand même, le serveur le refuse
