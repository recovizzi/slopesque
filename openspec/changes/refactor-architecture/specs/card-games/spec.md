## ADDED Requirements

### Requirement: Barre d'enchères de la Coinche
Quand c'est son tour d'enchérir à la Coinche, le joueur SHALL choisir son annonce avec des pièces de la table, chacune
un vrai bouton à bascule (`aria-pressed`), au moins 24 × 24 px, avec un nom accessible en français :
- les **valeurs** (80 à 160) sont des **jetons**, la valeur écrite au centre, une couleur pour deux valeurs, plus
  sombre à mesure qu'elles montent (80 et 90 blancs, 100 et 110 rouges, 120 et 130 bleus, 140 et 150 noirs, 160
  violet) ; leur nom est « 80 points »… « 160 points » ; une valeur qui n'est plus au-dessus de la dernière annonce
  est grisée et ne se choisit pas ;
- le **capot** est une **pile de jetons** dorés où « Capot » est écrit ; son nom est « Capot » ;
- les **atouts** sont des **cartes** : une couleur (son signe dans deux coins et au centre ; « Atout pique », « Atout
  cœur », « Atout carreau », « Atout trèfle »), le **sans atout** (« SA », ses quatre coins vides ; « Sans atout »)
  et le **tout atout** (« TA », une couleur dans chaque coin ; « Tout atout ») ;
- **Passer**, **Coincher** (quand c'est possible) et **Annoncer** restent des boutons ; Annoncer MUST montrer
  l'annonce exacte (« Annoncer 100 ♥ ») et n'est cliquable qu'avec une valeur et un atout choisis.

Le choix MUST se voir autrement que par la couleur : la pièce choisie se soulève, est cerclée et porte une coche ✓ ;
le focus du clavier MUST être visible, distinct du choix. La barre MUST tenir en deux rangées à la largeur habituelle
du panneau (les jetons ; les cartes, puis Passer, Coincher et Annoncer) et ne déborder à aucune largeur (au plus
étroit, les boutons passent sous les cartes) ; la ligne d'enchères sous le tapis MUST tenir sur une ligne.

#### Scenario: Choisir une annonce
- **WHEN** c'est mon tour, personne n'a annoncé, et je clique le jeton 100 puis la carte du cœur
- **THEN** le jeton et la carte se soulèvent, cerclés et cochés (`aria-pressed="true"`), et le bouton dit
  « Annoncer 100 ♥ »

#### Scenario: Sans atout et tout atout
- **WHEN** je regarde les cartes d'atout
- **THEN** le sans atout est une carte « SA » aux quatre coins vides, le tout atout une carte « TA » avec ♠ ♥ ♦ ♣, une
  par coin ; un lecteur d'écran les nomme « Sans atout » et « Tout atout »

#### Scenario: Valeurs sous la dernière annonce
- **WHEN** l'annonce précédente est 110
- **THEN** les jetons 80 à 110 sont grisés et désactivés ; 120 à 160 et la pile du capot restent cliquables

#### Scenario: Panneau le plus étroit
- **WHEN** le panneau a sa largeur minimale (360 px)
- **THEN** les jetons et la pile du capot tiennent sur une rangée, les cartes et Passer sur la suivante, Annoncer en
  dessous ; rien ne déborde et chaque cible mesure au moins 24 × 24 px
