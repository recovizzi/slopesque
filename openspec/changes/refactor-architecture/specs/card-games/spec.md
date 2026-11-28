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

### Requirement: Quitter la table depuis l'en-tête
Pendant une partie de cartes (après la première donne), un joueur assis à la table SHALL la quitter avec un bouton
icône (une porte de sortie) à une place fixe de l'en-tête de la table : juste après le bouton des règles (ⓘ), dans
les outils de l'en-tête, pour les quatre jeux (Trou du cul, Tarot, Texas Hold'em, Coinche). Le bouton MUST avoir le
nom accessible « Quitter la table » et une infobulle qui dit ce qui se passe : « Quitter la table — un robot joue ta
main à ta place » (Trou du cul, Tarot, Coinche) ; au Hold'em, « Quitter la table — un robot joue à ta place avec tes
jetons ; ta place à la fin reste la tienne ». Il MUST mesurer au moins 24 × 24 px et n'apparaître que pour un joueur
assis : un spectateur ne le voit pas. Aucun autre bouton « Quitter la table » ne s'affiche dans la zone du bas
pendant la partie : la main, les annonces et les actions y gardent toute la place. Le comportement reste celui de
« Regarder, rejoindre ou quitter une table » : un robot joue la place.

Avant la première donne, la zone du bas d'un joueur assis garde un bouton pleine taille « Quitter la table », à la
place de « Prendre une place » qu'il remplace : à ce moment, prendre ou libérer sa place est l'action principale de
la table (l'hôte distribue quand les joueurs sont assis), le bouton en est le pendant, au même endroit ; et il n'y a
encore ni main à confier à un robot ni bouton des règles dans l'en-tête. L'en-tête n'a donc pas de bouton de sortie
avant la donne.

#### Scenario: Quitter en pleine manche
- **WHEN** je suis assis au Tarot, la donne en cours, et je survole l'icône de sortie à droite du ⓘ de l'en-tête
- **THEN** l'infobulle dit « Quitter la table — un robot joue ta main à ta place » ; au clic, je regarde la partie et
  un robot joue ma place, mon nom gardé avec l'icône robot jusqu'à la fin de la manche

#### Scenario: Un spectateur
- **WHEN** je regarde une partie sans place
- **THEN** l'en-tête montre le ⓘ des règles sans bouton de sortie, et la zone du bas propose de prendre une place

#### Scenario: Avant la donne
- **WHEN** j'ai pris une place et l'hôte n'a pas encore distribué
- **THEN** la zone du bas montre le bouton « Quitter la table » à la place de « Prendre une place », et l'en-tête n'a
  ni ⓘ ni bouton de sortie

### Requirement: Places autour de la table à toute largeur
Les pastilles des autres joueurs autour de la table (avatar, nom, ligne d'état) SHALL garder une largeur lisible à
toute largeur du panneau, dans les quatre jeux : quand la rangée n'a plus assez de place pour une pastille d'au moins
la largeur de l'avatar et d'un nom court lisible, les pastilles MUST passer à la ligne suivante plutôt que de
rétrécir ; l'avatar MUST n'être jamais écrasé ni rogné. Au Hold'em, où les pastilles perdent leur avatar quand les
places sont nombreuses ou le panneau étroit, le minimum est celui d'un nom court et du tapis (quatre pastilles par
ligne au plus étroit, pour laisser au tapis sa place). La rangée des places MUST ne pas chevaucher le tapis ni la
pile, et la table MUST ne pas déborder horizontalement du panneau.

#### Scenario: Panneau le plus étroit
- **WHEN** le panneau a sa largeur minimale (360 px) et que je joue au Tarot à 5 ou à la Coinche
- **THEN** les pastilles se répartissent sur deux lignes (2 + 2, 2 + 1), chacune assez large pour son avatar et le
  début du nom, et la page ne défile pas horizontalement
