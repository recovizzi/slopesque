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
« Jouer », et la barre de l'écart tenir en une ligne (« Faire l'écart » ; le compte, « 2 / 6 », sur la pile de l'écart
sous la pastille ; la règle sous le tapis).

#### Scenario: Pendant l'écart
- **WHEN** je fais mon écart à 360 px
- **THEN** la pastille est en haut à gauche de ma main, la pile de l'écart (« 0 / 6 ») sous elle ; la barre montre
  « Faire l'écart » sur une ligne

### Requirement: Confirmer un chelem
Au Tarot, le preneur qui annonce un chelem (avant la première carte) SHALL d'abord le confirmer dans la fenêtre de
confirmation de la bibliothèque (`ConfirmDialog`) : son titre, « Annoncer un chelem ? » ; la conséquence en une ligne,
ses valeurs tirées du moteur (`packages/engines`, Tarot : `CHELEM`), jamais recopiées : « Tous les plis : +400 si tu
les fais, −200 sinon. Tu entames. » ; « Annuler », puis l'action « Annoncer le chelem » en rouge (`danger`).
L'annonce MUST ne partir qu'à la confirmation ; Échap, le fond ou « Annuler » referment la fenêtre sans rien envoyer.
Le focus s'ouvre sur « Annuler » et revient ensuite au bouton « Annoncer un chelem ». L'attribut lu par les tests de
bout en bout reste `data-action="tarot-chelem"` sur le bouton qui ouvre la fenêtre ; la fenêtre porte la classe
`tarot-chelem-confirm`.

#### Scenario: Annoncer puis confirmer
- **WHEN** je suis le preneur, avant la première carte, et je clique « Annoncer un chelem »
- **THEN** une fenêtre demande « Annoncer un chelem ? » et dit « Tous les plis : +400 si tu les fais, −200 sinon. Tu
  entames. » ; rien n'est encore envoyé ; « Annoncer le chelem » l'annonce

#### Scenario: Renoncer
- **WHEN** la fenêtre du chelem est ouverte et j'appuie sur Échap (ou « Annuler »)
- **THEN** elle se ferme, aucun chelem n'est annoncé, et le focus revient sur « Annoncer un chelem »

### Requirement: Montrer une poignée
Avant sa première carte, un joueur qui a assez d'atouts SHALL voir chaque poignée qu'il peut montrer comme une
**pièce de la table**, compacte, à côté des autres annonces (un vrai bouton, au moins 24 × 24 px, son focus visible) :
un petit éventail d'atouts dorés, son nom (« Simple poignée », « Double poignée », « Triple poignée »), son nombre
d'atouts (« 10 atouts ») et sa prime sur un jeton (« +20 »). Les atouts montrés ne se choisissent pas : le moteur les
prend (`handfulCards` : exactement leur nombre, les plus petits ; l'Excuse seulement si elle complète la poignée, aucun
autre atout ne restant caché), et la pièce montre **ceux-là** : au survol ou au focus du clavier, un éventail de ces
atouts (le numéro et l'image de chacun) sort au-dessus d'elle, comme les demi-cartes des contrats (environ 200 ms),
sans intercepter de clic, et rentre quand le survol ou le focus part. Son nom accessible MUST tout dire : « Montrer une
simple poignée : 20 points pour le camp qui gagne la donne ; 10 atouts montrés : 2, 5, 7, 9, 11, 12, 14, 16, 18 et
19 ». Rien ne bouge avec `prefers-reduced-motion` (l'éventail apparaît). À 360 px, les pièces et le chelem passent à la
ligne sans déborder, et l'éventail reste sur la scène. Les attributs lus par les tests de bout en bout restent
`data-action="tarot-handful"` et `data-v` (1, 2, 3). La page `?kit` montre une poignée au repos, survolée, et deux
poignées possibles.

#### Scenario: La poignée et ses atouts
- **WHEN** j'ai 12 atouts à 4, c'est ma première carte, et je survole la simple poignée
- **THEN** la pièce dit « Simple poignée », « 10 atouts », « +20 » ; un éventail de mes 10 plus petits atouts sort
  au-dessus d'elle ; au clic, ce sont eux que la table voit

#### Scenario: L'Excuse complète la poignée
- **WHEN** à 5, j'ai 7 atouts et l'Excuse
- **THEN** la simple poignée dit « 8 atouts », et son éventail montre mes 7 atouts et l'Excuse

### Requirement: Le Roi appelé dans ma main
À 5, la carte à appeler que le preneur a lui-même en main SHALL porter une marque lisible sur la carte, un badge
« seul » (pas une couleur seule) — un Roi, une Dame s'il a les 4 Rois, un Cavalier s'il a aussi les 4 Dames —, et son
nom accessible MUST le dire : « Appeler le Roi de cœur — il est dans ta main : tu joues seul contre 4 » (les autres :
« Appeler le Roi de pique »). Chaque carte reste un vrai bouton d'au moins 24 × 24 px au focus visible ; les attributs
lus par les tests de bout en bout restent `data-action="tarot-call"` et `data-v`.

#### Scenario: Mon propre Roi
- **WHEN** je prends à 5 avec le Roi de cœur en main
- **THEN** parmi les quatre Rois à appeler, celui de cœur porte « seul » ; un lecteur d'écran lit « Appeler le Roi de
  cœur — il est dans ta main : tu joues seul contre 4 »

### Requirement: L'écart sous le tapis
Pendant son écart, le preneur SHALL voir son écart se faire : une carte choisie quitte l'éventail de sa main pour une
**petite pile** à gauche, sous le tapis, sous la pastille des atouts, faite d'autant de places que l'écart (6 à 4, 3 à
5) — vides, en pointillé, puis remplies l'une après l'autre — avec son compte (« 2 / 6 »). Une carte de la pile, cliquée,
revient dans la main ; chacune est un vrai bouton d'au moins 24 × 24 px, nommé « Reprendre le 7 de pique », dans un
groupe nommé « Ton écart : 2 cartes sur 6 ». Ce que l'écart accepte reste la règle du moteur (`canDiscard` : ni Roi ni
bout ; un atout seulement sans autre choix) : ces cartes restent grisées dans la main, et la pile ne prend pas plus de
cartes que l'écart. Une carte qui va à la pile (ou en revient) glisse depuis sa place (environ 250 ms) ; avec
`prefers-reduced-motion`, elle y est aussitôt. L'éventail se resserre à droite de la pile ; rien ne déborde à 360 px.
La barre garde « Faire l'écart », possible quand la pile est pleine (`data-action="tarot-ecart"`).

#### Scenario: L'écart se fait
- **WHEN** à 4, après une Garde, je clique le 7 de pique puis le Valet de trèfle dans ma main
- **THEN** chacun glisse de l'éventail à la pile, sous la pastille ; la pile montre deux cartes, quatre places vides et
  « 2 / 6 » ; « Faire l'écart » reste désactivé

#### Scenario: Reprendre une carte
- **WHEN** je clique le 7 de pique dans la pile
- **THEN** il revient dans ma main, à sa place ; la pile dit « 1 / 6 »

#### Scenario: À 5
- **WHEN** je fais mon écart à 5, à 360 px
- **THEN** la pile a trois places, l'éventail se tient à sa droite, et rien ne déborde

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

### Requirement: Résultats d'une donne au premier plan
Les résultats d'une donne ou d'une partie de cartes SHALL s'afficher au premier plan, centrés sur toute la zone de
jeu sous l'en-tête de la table (le tapis et la zone du bas ; pour un spectateur, le tapis seul : « Prendre une place »
reste utilisable dessous), sur un fond qui assombrit la table : Trou du cul, Tarot, Texas Hold'em, Coinche, et la
donne où tout le monde a passé. Ils MUST passer devant les pastilles des joueurs, leurs
marques de coin, la pile du milieu, la pile de mes plis, le score de la Coinche, ma main, les plis revus, et les
cartes et jetons en vol (la dernière carte jouée qui arrive encore sur la pile quand les résultats s'affichent, le pli
ramassé, le pot payé) : une pièce en vol vole dans la table, jamais par-dessus la page (les annonces, brèves, flottent
au-dessus de toute la scène) ; l'ordre des couches de la table MUST être
écrit par des propriétés nommées en tête de la feuille de la table (`--cg-z-*` : marques, recouvrements, places,
vols, plis revus, résultats), chacune placée par rapport aux autres, jamais par un nombre écrit dans une règle. L'en-tête
de la table (ⓘ des règles, « Quitter la table ») MUST rester visible et utilisable pendant les résultats. Le panneau
MUST tenir dans la zone à toute largeur (360 px compris), sans déborder horizontalement ; trop haut, il défile en
lui-même. Il MUST apparaître par un fondu court (0,3 s au plus), et sans mouvement avec `prefers-reduced-motion`.

#### Scenario: Fin d'une donne de Tarot à 5
- **WHEN** une donne de Tarot à 5 se termine, au panneau le plus étroit (360 px)
- **THEN** les résultats sont centrés sur le tapis et la zone du bas, devant les deux rangées de pastilles, et
  `document.elementFromPoint` au centre du panneau donne un élément des résultats ; l'en-tête reste au-dessus du fond

#### Scenario: La dernière carte arrive sous les résultats
- **WHEN** la dernière carte d'une manche du Trou du cul (ou d'une donne de Tarot) vole encore vers la pile au moment
  où les résultats s'affichent
- **THEN** elle passe sous le fond des résultats, assombrie avec la table ; à chaque image, de l'apparition des
  résultats à la fin des vols, `document.elementFromPoint` en plusieurs points du panneau des résultats (ses coins,
  ses bords, son centre) donne un élément des résultats, chaque pièce de la table rendue touchable pour la mesure

#### Scenario: Le décompte de la Coinche
- **WHEN** le dernier pli d'une donne de Coinche est ramassé
- **THEN** le décompte s'affiche de la même façon que les résultats des autres jeux, au même niveau, avec
  « Continuer », qui est prêt et le temps restant

### Requirement: Résultats lisibles d'un coup d'œil
Les résultats d'un jeu de cartes SHALL se lire en trois temps, sans formule :
1. **L'issue d'abord** : un titre qui dit qui gagne (« Léa gagne sa Garde », « Nous chutons 100 ♥ », « Tu gagnes la
   partie », « Tu es Président ») et, dessous, une ligne qui dit de combien, colorée selon le sens (« Contrat rempli
   de 12 points », « Chute de 15 points », « Capot réussi », « Partie en 12 mains »), jamais par la couleur seule ;
2. **Les points de chaque joueur**, en grand, signés, alignés à droite, avec son rôle (preneur, partenaire, défense,
   équipe, place, rôle du Trou du cul) ;
3. **Un court détail en étapes nommées**, en français : une étiquette et une valeur par ligne (« À faire : 41 points
   (2 bouts) », « Faits : 53 points », « Barème : … »), jamais une chaîne de calcul comme « (25 + 7) × 2 ». Le calcul
   complet (prime, écart, Petit au bout, multiplicateur du contrat, poignée, chelem, partage entre les joueurs au
   Tarot ; points des plis arrondis, contrat, belote, 160 de la défense à la Coinche ; la feuille de marque de la
   Coinche) MAY s'ouvrir à la demande (« Le détail du calcul »), au clavier comme à la souris, fermé par défaut.

Chaque nombre MUST venir du moteur (`packages/engines` : le compte du Tarot et de la Coinche donnent leurs étapes, et
leur total est celui de la marque) ou de la vue reçue ; l'interface MUST NOT refaire une règle. Le protocole ne
change pas.

#### Scenario: Une Garde gagnée
- **WHEN** Léa, à 4, gagne une Garde avec 2 bouts et 53 points, le Petit au bout pour elle
- **THEN** le titre dit « Léa gagne sa Garde », la ligne dessous « Contrat rempli de 12 points » ; les lignes donnent
  Léa +282 (Preneur) et −94 à chaque défenseur ; le détail dit « Contrat : Garde (× 2) », « À faire : 41 points
  (2 bouts) », « Faits : 53 points » ; « Le détail du calcul » ouvert montre la prime 25, l'écart 12, le Petit au
  bout 10, « Garde × 2 », la valeur de la donne 94 et « Chaque défenseur paie 94 au preneur »

#### Scenario: Une chute à la Coinche
- **WHEN** nous chutons 100 ♥ avec 98 points
- **THEN** le titre dit « Nous chutons 100 ♥ », la ligne dessous « Chute de 2 points » ; chaque équipe montre ses
  joueurs et ses points (+0, +260) ; le détail donne « À faire : 100 points », « Faits : 98 points » ; le calcul
  ouvert dit « Défense : 160 », « Contrat 100 ♥ : 100 », sans signe « = »

### Requirement: Plis revus au premier plan
Les plis revus au survol SHALL s'afficher devant les pastilles des joueurs, la pile de mes plis et les cartes en vol
(le pli ramassé qui part vers son gagnant passe dessous), sur toute la table : tous les plis gagnés par un joueur (Tarot) et le dernier pli ramassé (Coinche, où seul le dernier pli se
revoit). La table s'assombrit derrière la vue, et ses plis reposent sur un panneau de la surface des résultats (le
même fond, le même arrondi, la même ombre, en clair comme en sombre) : aucune pastille assombrie ne se devine sous
les plis. La vue MUST laisser survoler les pastilles (le survol la traverse) ; elle reste sous les résultats.

#### Scenario: Revoir les plis d'un joueur
- **WHEN** je survole la pastille de Zoé au Tarot, à 360 px
- **THEN** ses plis s'affichent par-dessus les pastilles, sur leur panneau, la deuxième rangée de pastilles cachée
  dessous ; `document.elementFromPoint` en plusieurs points de la vue donne un élément de la vue, et la vue reste
  tant que le pointeur est sur la pastille

#### Scenario: Revoir le dernier pli de la Coinche
- **WHEN** je survole la pile du dernier pli à la Coinche, à 360 px, en clair ou en sombre
- **THEN** le dernier pli et le nom de chaque joueur sous sa carte s'affichent sur le panneau, lisibles, sans
  pastille visible au travers

### Requirement: Marque du robot dans les résultats
Dans les résultats de chaque jeu de cartes, chaque place jouée par un robot SHALL porter l'icône du robot de la
bibliothèque (`Icon name="bot"`, celle du coin des pastilles, dans la couleur du robot de la table) juste après son
nom, avec un nom accessible (« Robot ») et l'infobulle « Un robot joue cette place ». À la Coinche, chaque équipe
montre ses deux joueurs sous son nom, chacun avec sa marque s'il est joué par un robot. L'information MUST venir de
ce que le client reçoit déjà (les places de la table), sans changer le protocole.

#### Scenario: Une table avec des robots
- **WHEN** une donne de Tarot se termine avec trois robots à la table
- **THEN** leurs trois lignes portent l'icône du robot après le nom, la mienne non
