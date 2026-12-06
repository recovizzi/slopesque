## ADDED Requirements

### Requirement: Couronnes d'envie
La bibliothèque SHALL offrir `CrownRating` : cinq couronnes (la forme de l'icône couronne, pleine), chacune vide, à
moitié ou pleine, une valeur de 0 à 10. Elle MUST être un `role="slider"` (`aria-valuemin` 0, `aria-valuemax` 10,
`aria-valuenow` absent sans valeur, `aria-valuetext` « 3,5 couronnes sur 5 (7 sur 10) ; moyenne des autres 6,4 sur
10 » ou « Pas encore d'avis »). Pointeur : la moitié gauche d'une couronne = sa demi-couronne, la droite = la pleine ;
appuyer-glisser suit par demi-couronnes avec une bulle « 7/10 » et rend la valeur au relâcher ; glisser à gauche au-delà
de la première = 0 ; un appui à côté des couronnes ne fait rien ; survol de la souris : ce qu'un clic donnerait, pâle ;
`touch-action: pan-y`. Clavier : ← ↓ −1, → ↑ +1, Page ±2, Début 0, Fin 10, les chiffres ; la valeur montrée tout de
suite et rendue 0,7 s après la dernière touche, à Entrée ou à la sortie ; Échap l'annule. `others` (facultatif) :
la moyenne des autres, dessinée en or fondu (continue) et par un trait fin. Couleur : le jeton `--crown`. Elle MUST
figurer dans `?kit` en clair et en sombre.

#### Scenario: Glisser puis relâcher
- **WHEN** on appuie sur la première couronne, glisse jusqu'à la moitié droite de la quatrième et relâche
- **THEN** la bulle a suivi de 2/10 à 8/10 et la valeur 8 est rendue une seule fois

#### Scenario: Au clavier
- **WHEN** la valeur est 6 et que l'on tape → puis Entrée
- **THEN** la valeur 7 est rendue

### Requirement: Bouton grisé par aria-disabled
Un `Button` avec `aria-disabled="true"` SHALL être grisé comme un bouton désactivé (opacité, curseur interdit, sans
effet de survol), tout en restant dans l'ordre du clavier et en gardant sa bulle.

#### Scenario: Raison dans la bulle
- **WHEN** un `Button` a `aria-disabled` et `data-tip`
- **THEN** il est grisé, reçoit le focus et montre sa bulle
