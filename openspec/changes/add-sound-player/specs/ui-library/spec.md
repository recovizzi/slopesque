## ADDED Requirements

### Requirement: Jauge de volume
La bibliothèque SHALL avoir une **jauge de volume** (`VolumeGauge`), verticale ou couchée : une seule ligne, le
niveau depuis le début dans la couleur du texte, le reste gris, **sans poignée**, qui **s'épaissit** à l'approche du
pointeur (comme la barre de défilement) ; sa valeur affichée (en rouge quand le son est coupé) ; un `role="slider"`
réglé par un clic, un glissé, **la molette** au survol et le clavier (flèches, Début, Fin, Page). Elle MUST être
montrée dans `?kit` (verticale, couchée, coupée) et testée.

#### Scenario: La molette
- **WHEN** le pointeur est sur la jauge et la molette tourne d'un cran vers le haut
- **THEN** la valeur monte d'un pas, la page ne défile pas

#### Scenario: Coupée
- **WHEN** la jauge est coupée
- **THEN** sa valeur est en rouge et son niveau atténué

### Requirement: Barres du son
La bibliothèque SHALL avoir les **barres du son** (`Equalizer`) : trois traits qui bougent tant qu'un son joue,
immobiles et plats sinon, gris quand le son est coupé ; immobiles sous `prefers-reduced-motion`. Elles MUST être
montrées dans `?kit` et testées.

#### Scenario: En pause
- **WHEN** le son est en pause
- **THEN** les barres sont trois points immobiles
