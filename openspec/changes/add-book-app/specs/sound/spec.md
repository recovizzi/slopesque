## ADDED Requirements

### Requirement: Le son des livres dans le lecteur de l'en-tête
Quand l'aperçu d'un livre ou l'écoute d'un son de la liste joue, Ma Petite Histoire SHALL inscrire **une** source :
propriétaire l'application `book` (son icône, sa couleur, son nom), titre « Ma Petite Histoire · <titre du livre> »,
détail ce qui joue (« Aperçu · ambiance Forêt »), lecture et pause passant par le moteur audio du livre (fondu de 300
ms), `audible` vrai quand une ambiance ou un bruitage sort. Le lecteur de l'en-tête MUST apparaître après 3 s de son (un
bruitage seul ne le fait pas surgir) et partir 20 s après la fin, selon sa règle. Aperçu fermé : fondu, pause, source
retirée. Un son du livre qui perd son tour (une écoute de la liste pendant l'aperçu, ou l'inverse) reste en pause dans
le lecteur de l'en-tête. Le panneau caché ou une autre application ouverte : fondu, pause, file des bruitages vidée, la
source en pause (le livre ne joue pas panneau fermé et n'est pas une musique qui garde le panneau). Un son du livre et
une vidéo du Navigateur MUST pouvoir jouer ensemble, comme deux sites.
Spec : F-178b, F-177, T-276.

#### Scenario: L'aperçu dans l'en-tête
- **WHEN** Léa ouvre l'aperçu d'un livre dont la page porte « Forêt » et l'écoute 5 s
- **THEN** le lecteur de l'en-tête montre « Ma Petite Histoire · Pipo le petit nuage », « Aperçu · ambiance Forêt »,
  et sa pause arrête le son en fondu

#### Scenario: Le panneau se cache
- **WHEN** l'aperçu joue et Léa ferme le panneau
- **THEN** le son s'éteint en fondu et la source passe en pause ; le livre ne garde pas le panneau en vie

### Requirement: Une seule sortie pour le son des livres
Le moteur audio d'un livre SHALL **recevoir** son contexte audio et son nœud de sortie : dans le panneau, ceux de la
sortie unique de Slopesque, si bien que le volume général et « Couper le son de Slopesque » s'appliquent au livre sans
code de plus ; dans un livre publié ou téléchargé, les siens. Le volume du livre MUST se multiplier par le volume
général dans l'aperçu, son gain suivant la courbe de Slopesque (volume au carré). Le volume des effets des jeux MUST NOT
s'y appliquer.
Spec : F-178c, F-176.

#### Scenario: Couper Slopesque
- **WHEN** l'aperçu joue et Léa utilise « Couper le son de Slopesque »
- **THEN** le livre se tait aussi ; rétabli, il reprend au volume général
