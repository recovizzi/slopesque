## ADDED Requirements

### Requirement: Ligne de publication d'une proposition
Quand un joueur publie une proposition, le chat du salon SHALL recevoir une ligne de ce joueur, dessinée comme une
ligne du salon : « Léa a publié une proposition : « titre » » ; si des membres y sont mentionnés, la ligne MUST ajouter
« dans laquelle vous êtes cité @Max @Inès » (chaque membre mentionné, une fois). La ligne MUST être un message compté
comme un message de joueur, et chaque mentionné MUST la recevoir comme une **mention** par le mécanisme du chat
(pastille et bulle bleues, bulle de l'icône). Un clic sur la ligne MUST ouvrir la proposition dans l'application
Propositions. La ligne MUST garder le titre publié ; une modification de la proposition, même avec de nouvelles
mentions, ne MUST pas publier de nouvelle ligne ; la suppression de la proposition MUST retirer sa ligne. La ligne ne
se modifie pas et ne se cite pas comme un message.

#### Scenario: Une mention
- **WHEN** Léa publie une proposition qui mentionne Max
- **THEN** le chat montre « Léa a publié une proposition : « … » dans laquelle vous êtes cité @Max » et Max reçoit une
  mention (bulle bleue)

#### Scenario: Sans mention
- **WHEN** Léa publie une proposition sans mention
- **THEN** la ligne est « Léa a publié une proposition : « … » », comptée comme un message, sans mention

#### Scenario: Ouvrir depuis le chat
- **WHEN** Inès clique la ligne
- **THEN** Propositions s'ouvre sur cette proposition, dans le lecteur
