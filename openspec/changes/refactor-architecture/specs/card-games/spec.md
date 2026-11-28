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

### Requirement: Barre d'enchères du Tarot
Quand vient l'enchère au Tarot, le joueur SHALL voir les quatre contrats comme des **cartes de contrat** du jeu,
posées en petite main de la plus faible à la plus forte (Prise, Garde, Garde sans, Garde contre), chacune un vrai
bouton ; « Passe » reste un bouton simple. Ce que prendre un contrat implique vient des règles du moteur
(`packages/engines`, Tarot : multiplicateur, points à faire selon les bouts, sort du chien), jamais recopié :
- chaque carte porte seulement son **nom** dans le coin haut gauche et les **points à faire avec mes bouts du
  moment** dans le coin bas droit (« 51 pts »), comme les index d'une carte ;
- au **survol** ou au **focus du clavier**, des **demi-cartes** sortent de sous la carte (environ 200 ms) et donnent
  le détail, quelques mots ou une icône chacune : le **multiplicateur** (un jeton et « ×2 »), les **points avec mes
  bouts** (« 51 pts · 1 bout »), le **sort du chien** (une petite pile : face visible, « chien pris » ; face cachée,
  « chien pour toi » ; face cachée qui s'éloigne, « chien à la défense ») ; elles rentrent quand le survol ou le focus
  part, restent sur la scène à 360 px (celles de la première carte vers la droite, de la dernière vers la gauche) et
  n'interceptent aucun clic ;
- le **nom accessible** de chaque carte MUST porter tout le détail, visible ou non : « Garde : multiplie par 2,
  51 points avec 1 bout, tu prends le chien ».

Choisir un contrat le **joue** : la carte saute vers la table et reçoit un **tampon rond rouge « DEAL »**, puis
l'enchère part (environ 260 ms). Un contrat qui ne se prend plus (sous l'enchère la plus haute, ou celle-ci dite par
un autre) est **grisé**, se pose plus bas et porte un **tampon « CANCEL »** en travers ; s'il était le mien, dépassé,
il garde son DEAL et le CANCEL passe par-dessus. Une carte hors jeu n'a aucun effet au survol (ni levée ni
demi-cartes), est désactivée (hors de la tabulation) et dit son état dans son nom (« Prise — prise par toi, dépassée
par la Garde de Léa », « Prise — dépassée par la Garde de Léa, plus disponible »). Les tampons sont décoratifs
(`aria-hidden`), à l'encre d'une propriété nommée, lisibles en clair et en sombre, sans bloquer le pointeur.

Mouvements courts (150 à 300 ms) : les cartes arrivent l'une après l'autre quand vient mon tour, se lèvent au survol
ou au focus, sautent quand on les joue ; les tampons se pressent (plus grands, un petit tour, puis posés) ; une carte
hors jeu se pose. Avec `prefers-reduced-motion`, aucun mouvement : l'état se voit tout de suite et l'enchère part sans
attendre. Pas mon tour : les cartes attendent plus bas, désactivées, et l'on lit qui parle (« Malo parle… », « Tu as
passé · Malo parle… »). Chaque cible mesure au moins 24 × 24 px ; le focus se voit ; un état ne se dit jamais par la
seule couleur (tampon, texte, position, désactivation). La barre MUST tenir à 360 px sans déborder (« Passe » passe
sous les cartes) ; les attributs lus par les tests de bout en bout restent `data-action="tarot-bid"` et
`data-v` (`pass`, `prise`, `garde`, `sans`, `contre`). La page `?kit` montre ces états : au repos, survolée, au
clavier, DEAL, CANCEL sur DEAL, CANCEL jamais prise et survolée, pas mon tour, avec ma main à 4 et à 5.

#### Scenario: Mon tour, rien d'annoncé
- **WHEN** c'est à moi de parler, personne n'a pris, et j'ai 1 bout
- **THEN** les quatre cartes arrivent, chacune avec son nom et « 51 pts » ; un lecteur d'écran lit « Garde sans :
  multiplie par 4, 51 points avec 1 bout, le chien compte pour toi sans être vu »

#### Scenario: Le détail au survol et au clavier
- **WHEN** je survole la Garde, ou j'y arrive avec Tab
- **THEN** trois demi-cartes sortent au-dessus d'elle : « ×2 », « 51 pts · 1 bout », « chien pris » ; elles
  rentrent quand je la quitte

#### Scenario: Je prends
- **WHEN** je clique la Garde
- **THEN** elle saute vers la table et reçoit le tampon « DEAL », les autres cartes et « Passe » ne se cliquent plus,
  puis l'enchère part ; tant que les autres parlent, ma Garde garde son DEAL

#### Scenario: Dépassé
- **WHEN** j'ai dit Prise et que Léa dit Garde
- **THEN** ma Prise, grisée, posée plus bas, garde son DEAL et reçoit « CANCEL » par-dessus ; ma Garde reçoit aussi
  « CANCEL » ; un lecteur d'écran lit « Prise — prise par toi, dépassée par la Garde de Léa… »

#### Scenario: Après une Garde sans d'un autre
- **WHEN** Léa a dit Garde sans et c'est à moi
- **THEN** Prise, Garde et Garde sans portent « CANCEL », grisées et désactivées ; les survoler ne montre rien ; seules
  la Garde contre et « Passe » se cliquent

#### Scenario: Pas mon tour
- **WHEN** Malo parle et j'ai passé
- **THEN** les cartes attendent plus bas, désactivées, « Passe » aussi, et la barre dit « Tu as passé · Malo
  parle… » ; survoler une carte encore en jeu montre ses demi-cartes

#### Scenario: Mouvement réduit
- **WHEN** le système demande moins de mouvement (`prefers-reduced-motion`) et je clique la Garde contre
- **THEN** rien ne bouge : le DEAL est là tout de suite, l'enchère part aussitôt, et les demi-cartes apparaissent
  sans glisser au survol

#### Scenario: Panneau le plus étroit
- **WHEN** le panneau a sa largeur minimale (360 px), au Tarot à 4 ou à 5
- **THEN** les quatre cartes tiennent sur une rangée, « Passe » dessous ; les demi-cartes de la première et de la
  dernière carte restent sur la scène ; rien ne déborde

### Requirement: Atouts et bouts sous le tapis
Au Tarot, la pastille de mes atouts et de mes bouts (« Atouts 5 · 1 bout ») SHALL se tenir sous le tapis, au-dessus
de ma main, à gauche, pendant toute la donne (enchères, appel, écart, jeu) : elle dit d'où viennent les points à faire
des contrats et sert au jeu (poignée, coupe). Elle MUST rester hors des barres d'action (ni dans les enchères, ni à
l'écart, ni au jeu), ne couvrir aucune carte de la main au repos (une carte levée passe devant elle) et dire dans son
infobulle ce que sont les bouts. Les annonces du jeu (chelem, poignée) MUST avoir leur propre rangée au-dessus de
« Jouer », et l'aide de l'écart tenir en une ligne (« Écart : 2 / 6 », la règle dans l'infobulle et sous le tapis).

#### Scenario: Pendant l'écart
- **WHEN** je fais mon écart à 360 px
- **THEN** la pastille est en haut à gauche de ma main ; la barre montre « Écart : 0 / 6 » et « Faire l'écart » sur
  une ligne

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
