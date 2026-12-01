## ADDED Requirements

### Requirement: Calque de visionneuse
La bibliothèque SHALL fournir `Lightbox` : un calque qui couvre la zone de son parent positionné (dans le panneau :
tout sous l'en-tête), au-dessus des volets, des effets et des résultats d'une table, sous les fenêtres flottantes,
l'infobulle et les Toasts (`--z-viewer`). Son fond MUST être sombre et translucide. Il MUST être un dialogue modal nommé
(`role="dialog"`, `aria-modal`, `label`), prendre le focus à l'ouverture, le garder (Tab et Maj+Tab tournent en lui,
le même piège que `Modal`) et le rendre à son déclencheur à la fermeture. Échap et un clic sur le fond (commencé et
fini sur lui) MUST appeler `onDismiss` ; Échap déjà traité par un autre (infobulle, fenêtre flottante) ou coupé par
`escape={false}` ne fait rien. `leaving` MUST l'effacer en fondu puis appeler `onClosed` ; sous
`prefers-reduced-motion`, tout de suite, sans animation.

#### Scenario: Fermer par le fond
- **WHEN** un joueur clique sur le fond d'un `Lightbox`, hors de ce qu'il montre
- **THEN** `onDismiss` est appelé ; un clic commencé sur l'image et relâché sur le fond ne l'appelle pas

### Requirement: Pastille d'outils et bouton rond vitré
La bibliothèque SHALL fournir `Toolbar` : une pastille arrondie de boutons (`role="toolbar"`, nommée), parcourue avec
← → (Début, Fin), en ton `plain` (surface du thème) ou `glass`, en rangée ou — `orientation="vertical"` — en colonne
(`aria-orientation`, ↑ ↓ au lieu de ← →). `IconButton` SHALL prendre `shape="round"`,
`tone="glass"` (la surface de verre : encre sombre translucide sur la page floutée, texte clair, la même dans les deux
thèmes, opaque sans `backdrop-filter`) et `tip` (son libellé dans l'infobulle de la bibliothèque, au survol et au
focus, au lieu de l'infobulle du navigateur). Une cible de 32 × 32 px au moins ; un anneau de focus visible sur le
verre. La bibliothèque SHALL fournir aussi `Glass` : la même surface de verre pour un bloc (`as` : `div`, `form`…), sans
second style — un encart ou une barre posés sur une image ; dedans, le texte et les icônes sont clairs, un champ
(`TextInput`) est sombre, son texte clair et son texte indicatif lisible.

#### Scenario: Parcourir la pastille au clavier
- **WHEN** le focus est sur « Dézoomer » et le joueur appuie sur →
- **THEN** le focus passe à « Zoomer »

#### Scenario: Une barre de verre sur une image
- **WHEN** une `Glass` en `form` porte un `TextInput` et deux `IconButton`, posée sur une photo claire
- **THEN** la barre est sombre et floutée comme les boutons ronds, le champ sombre, son texte et son texte indicatif
  clairs
