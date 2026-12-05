## ADDED Requirements

### Requirement: Modifier une image dans Dessin depuis la visionneuse
La visionneuse SHALL porter un **quatrième bouton rond**, le **crayon** « Modifier dans Dessin », le premier de la
rangée (avant Copier, Télécharger, Ouvrir), de la même taille et sur le même verre ; la rangée reste placée comme
aujourd'hui, élargie d'un bouton. Il MUST se montrer pour toute image de la visionneuse (image envoyée, fixe ou animée,
GIF d'un fournisseur, image d'un aperçu de lien). Un clic MUST fermer la visionneuse et ouvrir Dessin (par l'API des
applications) avec la **grande version** de l'image et l'**angle en cours** de la visionneuse (quarts de tour et
rotation libre) ; Dessin ouvre la fenêtre de création, l'image en premier calque, **tournée comme dans la
visionneuse**, centrée, la plus grande possible sans déformation ; une image animée y arrive animée. La demande MUST
porter la sortie de retour « **Répondre à <auteur> avec ce dessin** » (« Répondre avec ce dessin » pour une image à
moi) : elle envoie le dessin dans le chat du salon **en réponse au message de l'image**, comme une image du chat. Si
le message n'est plus là, son refus MUST être dit et le dessin reste dans Dessin.

#### Scenario: Le crayon sur une photo tournée
- **WHEN** Hugo tourne d'un quart de tour à droite la photo de Léa dans la visionneuse puis clique sur le crayon
- **THEN** la visionneuse se ferme, Dessin s'ouvre sur la fenêtre de création avec la photo tournée d'un quart de tour,
  et l'export de ce projet propose en tête « Répondre à Léa avec ce dessin »

#### Scenario: Répondre avec le dessin
- **WHEN** Hugo choisit « Répondre à Léa avec ce dessin »
- **THEN** son dessin apparaît dans le chat comme une image qui cite la photo de Léa

#### Scenario: À 360 px
- **WHEN** Hugo ouvre une image dans la visionneuse d'un panneau de 360 px
- **THEN** les quatre boutons ronds tiennent dans la rangée, sans débordement horizontal
