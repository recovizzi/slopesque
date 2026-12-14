## ADDED Requirements

### Requirement: Document v2 et anciens projets
Le document d'un projet SHALL être en **version 2** : chaque calque porte son évolution (`motion`, `null` sans elle) et
un calque peut être une **composition** (`comp` : ses calques, sa frise, sa lecture). Un projet enregistré en version 1
MUST s'ouvrir **migré**, sans perte : il se montre et se joue **à l'identique** (chaque image), ses **10 pas gardés**
s'annulent, et il s'enregistre en version 2 à la sauvegarde suivante ; la base de l'appareil ne change pas. Les
identifiants d'image MUST être uniques dans tout le document (toutes les frises), ceux des calques dans tout l'arbre ;
la plage, les étapes et les cellules d'un calque désignent des images de la frise de **son** niveau ; un document qui ne
le respecte pas est refusé à l'ouverture, signalé et gardé, comme aujourd'hui. Un calque qui évolue MUST refléter son
étape « Début » ; un projet enregistré sans ce reflet (décision 40) MUST s'ouvrir **réparé** : l'étape « Début » prend
l'état du calque, comme une modification faite sur cette étape, le calque et les autres étapes inchangés, à chaque
niveau et dans chaque pas gardé ; seule une évolution irréparable (étapes hors de la frise, dans le désordre, de deux
genres ou d'un genre que le calque ne peut pas prendre) reste refusée.

#### Scenario: Un ancien projet
- **WHEN** Léa ouvre une animation enregistrée avant cette version, puis annule trois fois
- **THEN** elle joue exactement comme avant, et les trois derniers pas gardés s'annulent

#### Scenario: Un projet dont le Début ne suit plus le calque
- **WHEN** Léa ouvre un projet enregistré par une version précédente après avoir déplacé un calque sur l'image du Début
  de son évolution (son étape « Début » restée l'ancienne)
- **THEN** il s'ouvre ; l'image du Début montre le calque là où elle l'avait mis, l'évolution part de là jusqu'à la
  Fin, et Annuler retrouve ses états d'avant, eux aussi réparés

### Requirement: Évolution : faire évoluer un calque
« **Faire évoluer** » SHALL donner aux calques choisis — un seul, ou un **groupe** de plusieurs — deux **étapes**, dans
un projet animé (ou fixe : il devient animé), depuis le menu d'un calque ou un bouton de la barre d'options de Sélection
quand la frise est là : le **Début** avec leur état actuel et la **Fin** avec une **copie** de cet état ; l'éditeur MUST
sauter à la Fin, les calques choisis. Sur une **sélection de plusieurs images** de la frise, le Début est sa première
image et la Fin sa dernière, sans fenêtre. Sinon, la fenêtre « **Ajouter des images** » MUST s'ouvrir **chaque fois**
(rien n'est appliqué d'office ; son titre MUST devenir « Faire évoluer » quand aucune image n'est ajoutée) : elle demande la **durée** de l'évolution et le nombre d'**images par seconde**, 10, 15
ou 25 ; le Début est l'**image courante** (un projet fixe : la première), la durée compte le Début, et la Fin est
l'image où elle se termine. Les images qui suivent le Début sont **réutilisées** et gardent leur durée ; seules celles
qui manquent au-delà de la fin de la frise MUST être **ajoutées** à la fin, de la durée du rythme choisi (100, 70 ou
40 ms), dans les limites de la frise. La fenêtre dit les images couvertes, combien sont ajoutées à la fin, que les
images existantes gardent leur durée quand elle n'est pas celle du rythme choisi, ou qu'aucune ne tient ; son bouton dit
« Ajouter » quand des images sont ajoutées, « Faire évoluer » sinon ; « Garder ces images » fait évoluer jusqu'à la
dernière image de la frise sans en ajouter (grisé sur la dernière image, ou sur un projet fixe). Un projet fixe devient
une animation de la durée et du rythme choisis, sans calque animé ajouté. La fenêtre s'ouvre sur la dernière durée et le
dernier rythme écrits (1 s à 10 images/s la première fois) ; la fermer ne change rien. Quand une **sélection** de la
frise couvre **moins de 3 images**, la même fenêtre MUST proposer ses images, insérées après le Début, dans les limites
de la frise, ou « Garder ces images ». Les calques MUST devenir **visibles sur toute la durée de l'évolution** : la
plage de chacun s'étend pour couvrir du Début à la Fin (une plage vide devient Début → Fin ; un calque sur toutes les
images ne change pas) ; on peut la réduire ensuite. Les images entre deux MUST être **calculées** à chaque image (rien
n'est stocké). La longueur MUST se dire en **secondes ou en images** : un clic sur l'unité du champ passe de « s » à
« images » et inversement, la valeur convertie au rythme choisi (2 s à 10 images/s = 20 images ; les images entières,
les secondes à deux décimales au plus, rangées dans les limites) ; à côté du champ, l'unité et le rythme (« 10
images/s »). Un **groupe** évolue quand **chacun** de ses calques le pourrait seul : il reçoit la **même** évolution
(même Début, même Fin, une seule fenêtre, les images ajoutées une fois, un seul pas d'annulation) ; sur la Fin,
déplacer, agrandir, tourner ou recolorer les calques choisis change la Fin de chacun. « Faire évoluer » MUST être grisé,
avec sa raison, quand un calque choisi est verrouillé ou évolue déjà ; pour un groupe, la raison nomme ce calque
(« Calque verrouillé : Ballon », « Évolue déjà : Ballon »). Une composition est un seul calque : elle évolue comme
telle. Le mot « clé » n'est jamais employé pour une étape.

#### Scenario: Un ballon qui traverse
- **WHEN** Léa choisit les images 1 → 20, choisit le calque « Ballon », « Faire évoluer », puis, sur la Fin, le déplace
  à droite, l'agrandit et le recolore en bleu
- **THEN** l'image 1 montre le ballon d'avant, l'image 20 celui de la Fin, et les images entre deux le montrent en
  chemin, de plus en plus grand et bleu

#### Scenario: Trop peu d'images
- **WHEN** Léa choisit les images 4 → 5 sur la frise et fait évoluer un calque
- **THEN** la fenêtre « Ajouter des images » propose 1 s à 10 images par seconde ; acceptée, l'évolution couvre 10
  images

#### Scenario: Plusieurs calques, une durée chacun
- **WHEN** Léa, sur un dessin fixe de trois calques, fait évoluer le premier (la fenêtre « Ajouter des images » propose
  1 s à 10 images par seconde ; acceptée, le dessin devient une animation de 10 images, l'éditeur sur la Fin), puis le
  deuxième depuis la Fin avec 0,5 s à 25 images par seconde, puis revient à l'image 1 et fait évoluer le troisième
  avec 0,5 s
- **THEN** la fenêtre s'ouvre à chaque fois, sur la durée et le rythme d'avant ; le deuxième évolue des images 10 à 22
  (12 images de 40 ms ajoutées à la fin de la frise, les 10 premières gardant leurs 100 ms), le troisième des images 1
  à 13 sans image ajoutée ; la frise compte 22 images

#### Scenario: Un groupe de calques
- **WHEN** Léa choisit les calques « Soleil » et « Nuage », sur l'image 3 d'une frise de 10 images, « Faire évoluer »,
  0,5 s, puis, sur la Fin, les déplace à droite
- **THEN** les deux évoluent des images 3 à 7 et vont ensemble vers la droite ; un seul Annuler
  retire les deux évolutions
- **WHEN** l'un des deux évolue déjà
- **THEN** « Faire évoluer » est grisé : « Évolue déjà : Nuage »

#### Scenario: Un calque visible seulement sur une image
- **WHEN** le calque « Étoile » n'est visible que sur l'image 1 d'une frise de 10 images, et Léa le fait évoluer de
  l'image 1 à l'image 10
- **THEN** l'étoile est visible sur les images 1 à 10, en chemin entre le Début et la Fin

#### Scenario: Image par image
- **WHEN** Léa, dans « Ajouter des images » à 10 images/s, clique l'unité « s » d'une longueur de 2 s, puis écrit 4
- **THEN** le champ dit « 20 images », puis l'évolution couvre 4 images ; un clic sur « images » le remet à « 0,4 s »

### Requirement: Évolution : le bandeau et les étapes
Quand le calque choisi évolue, un **bandeau** de verre au-dessus de la planche SHALL montrer « ◆ Début | Fin ◆ · Douce ▾
· ✕ » : Début et Fin amènent la tête de lecture sur l'étape et sont enfoncés quand on y est. Avec plus de deux
étapes, le bandeau MUST montrer deux boutons, avec entre eux le nom de l'étape où l'on est (« 2 », « Étape 2/5 »)
**seulement quand il a la place** de le tenir sur une ligne (jamais dans un panneau étroit ; rien ne passe à la
ligne) : celui de gauche dit « ◆ Début » quand l'étape d'avant est le Début, sinon « ‹ Précédent » et amène à l'étape d'avant ;
celui de droite « Fin ◆ » ou « Suivant › » de même ; un **appui de plus de 2 secondes** sur « Précédent » ou
« Suivant » (au clavier : **Maj + Entrée** ou Maj + Espace sur le bouton) MUST amener directement au Début ou à la Fin,
et son infobulle le dit (« Étape d'avant — appui long ou Maj : le Début »). « ▾ » ouvre l'**amorti** de toute
l'évolution parmi six, chacun avec sa petite courbe — **Douce** (le défaut), **Régulière**, **Accélère**, **Ralentit**,
**Rebond**, **D'un coup** — (exigence « Évolution : un amorti pour toute l'évolution »), et les options du **passage où
l'on est** (sur une étape : celui qui en part ; sur la dernière : celui qui y arrive) : « **Sens** : horaire |
antihoraire », « **Tours** », et pour un texte « **Texte** » ; « **Enchaîner** » ajoute un
passage après la Fin (exigence « Évolution : enchaîner ») ; le ✕ retire l'évolution (« Retirer l'évolution ») en gardant l'état de l'image
courante (un Annuler la rend). Le dernier amorti choisi MUST être celui de la prochaine
évolution. Sur une étape, la planche MUST porter un **liseré d'accent**, l'autre étape **en fantôme** à 30 %, la
**trajectoire** du centre (un point par image, leur espacement montre l'amorti) et l'**arc** de la rotation. Dans la
frise, la barre de plage du calque MUST porter un **◆** à chaque étape : un clic y va, un clic sur l'étape où l'on est
ouvre ses options, glisser la déplace (entre ses voisines, son état avec elle). Les miniatures montrent les images
calculées. Le bandeau MUST prendre la **largeur de son contenu**, sur une ligne : centré sur la place libre tant
qu'il y tient, il s'étend sinon sur la place du panneau des calques, jusqu'au bord de l'éditeur, toujours en haut ; si
ses mots n'y tiennent pas encore sur une ligne, il passe **compact**. Compact (à 360 px, dans un panneau bas, ou faute de
place), l'amorti n'y montre que sa courbe, « Enchaîner » son « + », et le mode d'un texte MUST quitter la ligne pour une
section « **Texte** » du menu « ▾ » (le mode choisi coché, joignable au clavier ; l'infobulle du « ▾ » le dit) ; la
largeur du bandeau plein compte ce mode. Le bandeau MUST rester sur **une ligne** à toute largeur, quel que soit son
contenu (cinq étapes, le mode d'un texte, « Formes trop différentes : fondu »), et dans le panneau. Le menu « ▾ » ne
dépasse jamais la hauteur de l'éditeur : ses sections défilent. « D'un coup »
MUST garder l'état de départ jusqu'à l'image de l'étape suivante ; « Rebond » dépasse d'environ 10 % sans jamais sortir
des valeurs permises (une opacité reste entre 0 et 100 %, une taille positive). Le bandeau MUST se rapporter à **un
seul** calque choisi : un groupe de calques qui évoluent ensemble n'a **pas de bandeau**, chaque ligne de calque gardant
son ◆.

#### Scenario: Précédent et Suivant
- **WHEN** l'évolution du ballon a quatre étapes (images 1, 6, 12, 20) et Léa est sur l'image 6
- **THEN** le bandeau dit « ◆ Début », « 2 », « Suivant › » dans un grand panneau, « ◆ Début », « › » à 360 px ;
  « Suivant › » amène à l'image 12, où le bandeau dit « ‹ Précédent », « 3 », « Fin ◆ » (à 360 px : « ‹ », « Fin ◆ »),
  toujours sur une ligne

#### Scenario: Un appui long
- **WHEN** Léa, sur l'image 6, garde « Suivant › » enfoncé plus de 2 secondes (ou y appuie sur Maj + Entrée)
- **THEN** la tête de lecture va à l'image 20, la Fin

#### Scenario: Changer d'amorti
- **WHEN** Léa, sur la Fin du ballon, ouvre « Douce ▾ » et choisit « Ralentit »
- **THEN** les points de la trajectoire se resserrent vers la Fin, et sa prochaine évolution commencera en « Ralentit »

#### Scenario: Un bandeau plus large que la place libre
- **WHEN** l'évolution d'un texte a trois étapes dans un panneau moyen, où la place libre est plus étroite que le
  bandeau
- **THEN** le bandeau reste sur une ligne, en haut, plus large que la place libre, sans sortir de l'éditeur ; si même
  le bord de l'éditeur ne lui laisse pas assez de place (le chat ouvert à côté), il passe compact, toujours sur une ligne

#### Scenario: Le mode d'un texte à 360 px
- **WHEN** Léa, dans un panneau de 360 px, choisit un texte qui évolue (trois étapes, sur celle du milieu)
- **THEN** le bandeau compact tient sur une ligne, sans « Texte ▾ » ; son « ▾ » ouvre l'amorti, la rotation et une
  section « Texte » où « Automatique (Compteur) » est coché ; elle y choisit « Machine à écrire » au clavier (↓ puis
  Entrée) : un pas, et le menu se ferme
- **AND** dans un panneau de 1000 px, le même bandeau dit « Texte : Machine à écrire ▾ » sur sa ligne

#### Scenario: Déplacer une étape
- **WHEN** Léa glisse le ◆ de la Fin de l'image 20 à l'image 15
- **THEN** le ballon arrive à son état de Fin à l'image 15 et y reste jusqu'à l'image 20

### Requirement: Évolution : enchaîner
Le bandeau d'une évolution SHALL offrir « **Enchaîner** » (infobulle « Enchaîner une évolution depuis la Fin ») : une
fenêtre « Enchaîner une évolution » demande la **longueur** du nouveau passage, en images (par défaut celle du passage
d'avant) ou, d'un clic sur l'unité, en secondes (la valeur convertie), et dit combien en tiennent ; à côté du champ, le
**taux** de l'évolution, rappelé et non modifiable : celui de la durée de l'image de la Fin (100 ms : « 10 images/s »). Le passage prend les images qui **suivent la Fin**, puis **ajoute à la fin de la
frise** celles qui manquent (de la durée de l'image de la Fin ; les calques animés y tiennent leur dernière image), dans
les limites de la frise. Une **nouvelle étape**, copie de l'état de la Fin, MUST être posée sur la dernière de ces
images : l'ancienne Fin devient une étape du milieu, rien ne saute ; le passage, sens horaire, aucun tour, suit
l'amorti de l'évolution, qui court désormais jusqu'à la nouvelle Fin ; la plage du calque MUST couvrir le nouveau passage (elle s'étend comme pour « Faire évoluer ») ; l'éditeur va sur la nouvelle
Fin, le calque choisi. Un seul pas d'annulation. « Enchaîner » est grisé avec sa raison à **8 étapes** (« 8 étapes au
plus ») et sur un calque verrouillé.

#### Scenario: Le ballon repart
- **WHEN** le ballon traverse des images 1 à 10 d'une frise de 10 images, et Léa clique « Enchaîner », choisit 10 images
  et, sur la nouvelle Fin, fait monter le ballon
- **THEN** la frise a 20 images ; le ballon traverse jusqu'à l'image 10, puis monte jusqu'à l'image 20, sans saut ; sur
  la nouvelle Fin, le bandeau montre « ‹ Précédent », « Fin ◆ » (Précédent amène à l'étape 2, l'image 10)

#### Scenario: Des images déjà là
- **WHEN** l'évolution va de l'image 1 à l'image 10 d'une frise de 24 images et Léa enchaîne 6 images
- **THEN** le nouveau passage va de l'image 10 à l'image 16 et la frise garde ses 24 images

### Requirement: Évolution : ce qui évolue
Entre deux étapes, l'état SHALL se calculer **au temps** (la progression en millisecondes depuis l'étape d'avant :
ajouter des images entre deux les interpole seules ; Durée… et Une image sur deux gardent la vitesse), selon l'amorti
de toute l'évolution (exigence « Évolution : un amorti pour toute l'évolution ») ; avant le Début, l'état du Début ; après la Fin, celui de la Fin ; sur une étape, son état **exact**. Pour
tout calque : la **position** (en ligne droite), la **rotation** (son sens et ses tours), l'**échelle** (régulière : en
logarithme, jamais par zéro ; un retournement différent fait un « retourné de carte ») et l'**opacité** ; une **forme**
aussi sa taille, ses coins, le creux de l'étoile, son fond et son contour (couleur, épaisseur) ; un **vecteur** ses
points et ses couleurs ; un **texte** sa taille, ses couleurs, son interligne, sa largeur et son texte ; une **zone
floue** son intensité. Les couleurs MUST passer par **OKLab** (pas de milieu grisé), « Aucune » ↔ une couleur étant
cette couleur transparente (un fondu). Ce qui ne se calcule pas **bascule à mi-chemin** (la police, la graisse,
l'italique, l'alignement, le nombre de côtés, les jointures, le verrou du ratio). **N'évoluent pas** : le masque, les
effets, la plage, les traits d'une encre, le recadrage d'une image, les cellules d'un calque animé, le contenu d'une
composition (ils sont ceux du calque, à toute image).

#### Scenario: Rouge vers vert
- **WHEN** un rectangle évolue d'un fond rouge à un fond vert
- **THEN** l'image du milieu est un jaune-orangé franc, jamais un brun gris

#### Scenario: Une forme qui apparaît
- **WHEN** un cercle évolue d'un fond « Aucune » à un fond bleu
- **THEN** son fond apparaît en fondu ; au Début il n'a pas de fond du tout

### Requirement: Évolution : un amorti pour toute l'évolution
Une évolution SHALL avoir **un seul amorti**, du Début à la Fin, partagé par toutes ses étapes : l'**avancée** d'une
image est l'amorti appliqué au temps écoulé depuis le Début, rapporté à la durée du Début à la Fin ; chaque étape a
l'avancée de son image ; une image entre deux étapes MUST prendre l'état entre elles selon son avancée (à mi-chemin des
avancées des deux étapes : à mi-chemin de leurs états). Avec deux étapes, c'est l'amorti d'avant. Poser une étape sur
l'état qu'une image montre MUST ne changer aucune autre image. « D'un coup » garde l'état de chaque étape jusqu'à
l'image de la suivante ; « Rebond » dépasse la Fin d'environ 10 % sans sortir des valeurs permises. Le **sens** et les
**tours** de la rotation restent propres à chaque passage. Un dessin enregistré dont les passages ont des amortis
différents MUST s'ouvrir avec l'amorti du **premier passage** (celui qui part du Début), sans rien perdre d'autre ;
choisir un amorti le donne à toute l'évolution.

#### Scenario: Une étape au milieu, une seule courbe
- **WHEN** le ballon va de l'image 1 à 21 en « Douce » et Léa pose une étape sur l'image 11 sans rien changer d'autre
- **THEN** aucune image ne change ; le ballon accélère depuis le Début et ralentit jusqu'à la Fin, sans s'arrêter à
  l'image 11

#### Scenario: Un ancien dessin
- **WHEN** Léa ouvre un dessin dont l'évolution allait en « Ralentit » puis en « Rebond »
- **THEN** son bandeau dit « Ralentit » pour toute l'évolution ; ses étapes, son sens et ses tours sont gardés

### Requirement: Évolution : le texte
Un texte qui évolue SHALL choisir seul son mode d'après ses deux textes (« **Texte : Automatique (Compteur) ▾** »,
modifiable ; dans le bandeau compact, la section « Texte » de son « ▾ ») : **Compteur** quand seuls des nombres changent (« Score : 0 » → « Score : 100 » ; les décimales et le
séparateur de la Fin ; le texte **ancré sur son alignement**, il ne tremble pas) ; **Machine à écrire** quand les deux
textes ont un début commun ou que l'un est vide (efface puis écrit, **par graphème** : un émoji entier ; la mise en page
est celle du texte complet, les lettres à venir transparentes : **aucun mot ne saute de ligne**) ; **Fondu** sinon (les
deux textes superposés, l'un s'efface quand l'autre apparaît). **Brouillage** (au choix) fait passer chaque lettre par
des caractères au hasard avant de se fixer, de gauche à droite, un hasard **déterministe** : la lecture et chaque export
montrent les mêmes images.

#### Scenario: Un score qui compte
- **WHEN** « Score : 0 » évolue en « Score : 100 » sur 20 images en « Régulière »
- **THEN** l'image 11 montre « Score : 53 » (arrondi), aligné comme le texte, et la liste dit « Texte : Automatique
  (Compteur) »

#### Scenario: Écrire sans saut de ligne
- **WHEN** « Bonjour » évolue en « Bonjour Léa ! » dans une boîte où le texte complet tient sur deux lignes
- **THEN** les lettres apparaissent une à une à leur place définitive ; aucun mot ne change de ligne

### Requirement: Évolution : les vecteurs et les formes
Les points d'un vecteur SHALL s'apparier seuls : quand la Fin est une copie du Début (le cas courant), chaque point va
vers son correspondant ; sinon les chemins s'apparient par rang, les sous-chemins par taille et proximité, dans le même
sens, des points ajoutés **sans changer le dessin** au plus pauvre, le point de départ le plus proche ; un chemin sans
partenaire se réduit vers son centre ; un sous-chemin ouvert d'un côté et fermé de l'autre passe en **fondu**, et le
bandeau le dit (« Formes trop différentes : fondu »). Une forme qui évolue vers une autre sorte de forme (un rectangle
vers une étoile) MUST passer par ses tracés de la même façon ; ses étapes restent des formes. Une forme retouchée par
l'outil Points sur une étape devient un vecteur **à toutes ses étapes**.

#### Scenario: Tirer un point
- **WHEN** Léa, sur la Fin d'un vecteur à six points, tire le point du haut avec l'outil Points
- **THEN** sur les images entre deux, ce point monte peu à peu, les cinq autres ne bougent pas

### Requirement: Évolution : le sens de la rotation
Chaque passage d'une étape à la suivante SHALL avoir un **sens** — « **horaire** » (le sens des aiguilles d'une montre à
l'écran) ou « **antihoraire** » — et un nombre de **tours** (0 à 20) ; le trajet d'un angle *a* à un angle *b* est, en
horaire, l'écart de *a* à *b* compté dans ce sens (entre 0 et 360°) plus 360° par tour, en antihoraire le même dans
l'autre sens ; deux angles égaux (à 360° près) et aucun tour : **aucune rotation**. Il n'y a **aucun plus court chemin
caché** : le sens dit est celui qu'on voit. Une évolution naît « horaire », 0 tour. Un geste de rotation sur une étape
MUST ajouter son angle signé, mesuré pendant le geste (plusieurs tours compris), au trajet du passage qui arrive à cette
étape (et le retirer de celui qui en part) ; le sens et les tours MUST être relus du trajet obtenu ; rien d'autre ne
change le sens. Le sens MUST être **montré** : sur la toile, sur une étape, un arc autour du centre du calque, du début
du passage, avec une flèche à son bout (plus d'un tour : un cercle et « 1 tour + 90° ») ; dans les options de l'étape,
« Sens : horaire | antihoraire » et « Tours ».

#### Scenario: Un demi-tour
- **WHEN** le Début est à 0° et la Fin à 180°, en horaire, puis Léa choisit « antihoraire »
- **THEN** le calque tourne d'un demi-tour vers la droite, puis, avec « antihoraire », d'un demi-tour vers la gauche

#### Scenario: De 350° à 10°
- **WHEN** le Début est à 350° et la Fin à 10°, 0 tour
- **THEN** en horaire le calque tourne de 20° ; en antihoraire de 340° dans l'autre sens ; jamais autre chose

#### Scenario: De 10° à 350°
- **WHEN** le Début est à 10° et la Fin à 350°, 0 tour
- **THEN** en horaire le calque tourne de 340° ; en antihoraire de 20°

#### Scenario: Une étape sur 0° et l'autre sur 360°
- **WHEN** le Début est à 0° et la Fin à 360° (rangée 0°), 0 tour, puis Léa met 1 tour en horaire
- **THEN** le calque ne tourne pas, puis fait exactement un tour vers la droite

#### Scenario: Deux tours
- **WHEN** le Début et la Fin sont à 30°, avec 2 tours en antihoraire
- **THEN** le calque fait deux tours complets vers la gauche et finit à 30°

#### Scenario: Tourner la Fin vers la gauche
- **WHEN** une évolution vient de naître (aucune rotation) et Léa, sur la Fin, tourne le calque de 45° vers la gauche
- **THEN** le passage devient « antihoraire », 0 tour, et l'arc le montre

#### Scenario: Plus d'un tour d'un geste
- **WHEN** Léa, sur la Fin, tourne le calque d'un tour et quart vers la droite sans lâcher
- **THEN** le passage est « horaire », 1 tour, et la Fin à 90° de plus que le Début

### Requirement: Évolution : modifier entre deux étapes
Un geste qui change ce qui évolue SHALL **poser une étape sur cette image** quand l'image n'est pas une étape du
calque (déplacer, redimensionner, tourner, et toute autre propriété qui évolue : la couleur, l'opacité, le texte…),
avec l'état que le geste a laissé ; les étapes déjà placées MUST rester inchangées. Entre deux
étapes, le passage coupé devient deux passages, qui gardent son sens, ses tours partagés selon l'angle parcouru ;
l'amorti, lui, est celui de toute l'évolution (exigence « Évolution : un amorti pour toute l'évolution ») ; l'image
courante montre exactement ce que le geste a laissé. Avant le Début ou après la Fin, l'étape
posée devient le nouveau **Début** ou la nouvelle **Fin** et l'évolution s'étend jusqu'à elle (la plage du calque
aussi). Une évolution qui a déjà **8 étapes** MUST refuser le geste : l'état revient et le message dit « 8 étapes au
plus ». Ce qui n'évolue pas (le masque, les effets, les traits, le nom…) se modifie à toute image. Sur une étape, une
modification va à cette étape (portée Image ou Sélection). Avec la portée **Toutes**, sur une étape comme entre deux,
elle va à **toute l'évolution** : chaque étape décalée de la même position, son échelle multipliée du même facteur,
tournée du même angle (sens et tours inchangés), sans qu'aucune image ne saute ; toute autre propriété prend la
nouvelle valeur à chaque étape. Avec **plusieurs calques choisis**, un geste agit ainsi sur l'évolution de **chacun**,
comme sur un calque seul ; un calque choisi qui n'évolue pas bouge comme avant ; un seul pas d'annulation.

#### Scenario: Une étape posée entre deux
- **WHEN** Léa, sur l'image 8 d'un ballon qui traverse de l'image 1 (Début) à 20 (Fin), le déplace de 50 px vers le
  bas
- **THEN** une étape apparaît sur l'image 8 (le bandeau dit « Début », « 2 », « Fin ») avec le ballon où elle l'a
  laissé ; le Début et la Fin n'ont pas bougé ; un Annuler retire l'étape

#### Scenario: Recolorer entre deux
- **WHEN** Léa, sur l'image 8, change la couleur du ballon
- **THEN** une étape est posée sur l'image 8 avec la nouvelle couleur ; le Début et la Fin gardent la leur

#### Scenario: Après la Fin
- **WHEN** le ballon est visible jusqu'à l'image 24 et Léa le déplace sur l'image 24
- **THEN** l'image 24 devient la Fin, l'ancienne Fin (image 20) une étape du milieu

#### Scenario: Huit étapes au plus
- **WHEN** l'évolution du ballon a 8 étapes et Léa le déplace sur une image entre deux
- **THEN** le ballon revient où il était et le message dit « 8 étapes au plus »

#### Scenario: Deux calques choisis
- **WHEN** Léa a fait évoluer un ballon et une étoile ensemble des images 1 à 20 et, les deux choisis, les déplace sur
  l'image 8
- **THEN** chacun a une étape posée sur l'image 8, là où le geste l'a laissé ; ni leurs Débuts ni leurs Fins ne
  bougent ; un seul Annuler les rend

#### Scenario: Recolorer toute l'évolution
- **WHEN** Léa, sur la Fin avec la portée « Toutes », recolore le ballon en vert
- **THEN** le Début et la Fin sont verts ; sa position, elle, garde son trajet

### Requirement: Évolution : le menu du calque
Le « ⋯ » d'un calque qui évolue (ou de plusieurs calques choisis dont au moins un évolue) SHALL offrir, dans sa section
**Animation** : « **Déplacer toute l'évolution** », « **Supprimer l'étape** » et « **Retirer l'évolution** ».
« Déplacer toute l'évolution » MUST valoir pour le **prochain geste** seulement : déplacer, agrandir ou tourner décale
alors toutes les étapes ensemble (position décalée d'autant, échelle multipliée, rotation tournée), sans changer la forme
du mouvement ni faire sauter une image ; la barre d'options le montre (« Toute l'évolution » et un ✕) ; il prend fin à
la fin du geste, à Échap, au ✕, quand le choix des calques change ou qu'on change d'image. « Supprimer l'étape »
MUST supprimer l'étape de l'image courante (le passage d'avant va jusqu'à l'étape suivante ; supprimer le Début ou la
Fin fait de l'étape voisine le Début ou la Fin), un pas d'annulation ; grisée avec sa raison : « Aucune étape sur cette
image », ou « Une évolution garde 2 étapes — Retirer l'évolution » ; le menu du ◆ la propose aussi.
« Retirer l'évolution » MUST retirer l'évolution de chaque calque choisi qui évolue : il garde sur toutes les images
que l'évolution couvrait l'**état de l'image courante**, un seul pas d'annulation ; le ✕ du bandeau fait la même chose.
Un calque verrouillé grise ces entrées (« Calque verrouillé »).

#### Scenario: Déplacer toute l'évolution
- **WHEN** Léa ouvre le « ⋯ » du ballon, choisit « Déplacer toute l'évolution » puis, sur l'image 8, le déplace de 50 px
  vers le bas
- **THEN** le Début et la Fin sont 50 px plus bas, aucune étape n'est ajoutée ; la barre d'options ne dit plus « Toute
  l'évolution » et le geste suivant pose une étape

#### Scenario: Supprimer une étape
- **WHEN** Léa, sur l'étape « 2 » de l'image 8, choisit « Supprimer l'étape »
- **THEN** le ballon va de nouveau du Début à la Fin sans passer par l'image 8

#### Scenario: Retirer l'évolution
- **WHEN** Léa, sur l'image 8, choisit « Retirer l'évolution »
- **THEN** le ballon n'évolue plus : il est sur les images 1 à 20 à la place qu'il avait sur l'image 8

### Requirement: Évolution : la frise change
Les étapes SHALL suivre leur image comme les bornes d'une plage : supprimer l'image d'une étape la fait **glisser vers
l'intérieur** de l'évolution, son état gardé ; une évolution réduite à une seule étape s'arrête (le calque garde cet
état). **Inverser** des images qui contiennent l'évolution la fait jouer **à l'envers** (le sens de la
rotation retourné, Accélère et Ralentit échangés ; « Rebond » et « D'un coup » sont gardés tels quels, leurs courbes
n'étant pas symétriques : pour eux, le retournement n'est pas exact). **Aller-retour** sur une sélection qui contient une étape ajoute
l'étape du retour : les images ajoutées montrent les mêmes états que leurs originales ; au-delà de 8 étapes, il est
refusé (« 8 étapes au plus »). Dupliquer ou ajouter des images entre deux étapes les interpole ; après la Fin, elles
tiennent la Fin.

#### Scenario: Aller-retour d'un ballon
- **WHEN** le ballon traverse des images 1 à 10 et Léa choisit toutes les images puis « Aller-retour »
- **THEN** la frise a 18 images et le ballon revient à son point de départ sur les dernières

#### Scenario: Supprimer l'image de la Fin
- **WHEN** la Fin est sur l'image 20 et Léa supprime l'image 20
- **THEN** la Fin est sur l'image 19 avec son état ; rien n'est perdu

### Requirement: Composition : animer un calque
Le menu d'un calque SHALL offrir, en tête, « **Animer ce calque** » (plusieurs calques choisis : « **Animer ensemble** »,
qui exige les mêmes plages, comme Mixer) : les calques partent **entiers** (transformation, opacité, masque, effets,
évolution) dans une **composition** — un calque qui **contient** ses calques et **sa frise** —, née à leur place,
**neutre**, avec leur plage : **rien ne bouge à l'écran**. Sa frise est une copie des images de cette plage (mêmes
durées) ; dans un projet fixe, une image de 100 ms. L'éditeur MUST l'ouvrir aussitôt. Elle est « En boucle » à sa
naissance, et porte le nom du calque (plusieurs : « Composition 1 »). Elle reste **vivante** : modifiable à tout moment.
Le refus d'un calque verrouillé, de plages différentes, d'un niveau trop profond ou d'un projet plein est dit avec sa
raison ; sur une toile de plus de 800 px, « Réduire à 800 px » est proposé d'abord, comme pour « Animer ».

#### Scenario: Animer une étoile
- **WHEN** Léa ouvre le menu du calque « Étoile » et choisit « Animer ce calque »
- **THEN** l'éditeur entre dans la composition « Étoile », sa frise copiée, l'étoile seule modifiable, au même endroit

### Requirement: Composition : entrer et appliquer
Dans une composition, la frise SHALL montrer **sa** frise, la liste **ses** calques (« Calques 2/10 »), et le reste du
projet MUST être **estompé à 30 %** (non choisissable ; « Voir le reste » dans « ⋯ Plus d'outils » le cache ou le
remontre), à l'image du parent qui montre l'image courante, avec un **liseré d'accent** autour de la planche. En haut à
gauche, à la place du titre, un **fil d'Ariane** « ‹ Projet › Personnage › Bouche » et le bouton principal
« **✓ Appliquer** » (infobulle « Appliquer à Projet (Échap) », ou au nom de la composition parente) ; à 360 px :
« ‹ Bouche », des points de niveau (●●○) et « ✓ Appliquer ». « ✓ Appliquer », **Échap** (quand il n'y a rien d'autre à
fermer ou à désélectionner) et un **maillon** du fil MUST remonter : la composition joue dans son parent, **rien n'est
figé** ; elle se rouvre par « Ouvrir la composition » ou un double-clic (sur la toile ou sur sa ligne). Tous les outils
marchent dedans comme dans le projet, Évolution comprise. Entrer et sortir ne sont pas des pas d'annulation ; un échec
d'enregistrement reste dit.

#### Scenario: Revenir au projet
- **WHEN** Léa, dans « Étoile », fait tourner l'étoile puis clique « ✓ Appliquer »
- **THEN** l'éditeur revient au projet, où l'étoile tourne en boucle, et sa ligne montre l'icône composition

#### Scenario: Échap
- **WHEN** Léa est dans « Bouche », dans « Personnage », sans calque choisi, et appuie deux fois sur Échap
- **THEN** elle est dans « Personnage », puis dans le projet

### Requirement: Composition : le temps
Une composition SHALL jouer dans son parent **par le temps** : à une image du parent, elle montre l'image de sa frise au
temps écoulé depuis le début de sa plage ; **En boucle** : elle recommence ; **Une fois (puis la dernière image)** : sa
dernière image reste ensuite. Le choix se fait **dans son menu seulement**, sous le titre « Lecture », un seul choix « En boucle | Une fois »
(l'infobulle de « Une fois » : « puis la dernière image »), un pas d'annulation ; sa ligne ne porte aucun badge.
Elle n'a ni vitesse ni décalage à part : son début est sa plage, sa vitesse se règle dedans (Durée…, Une image sur
deux). Sa barre de plage MUST montrer un **cran** à chaque tour, une zone hachurée après sa fin en « Une fois »,
« coupée » si elle est plus longue que sa place, et « 3 images sautées » quand elle change plus vite que son parent. Dans
un projet fixe, elle montre sa première image ; en remontant, un parent fixe ou d'une seule image MUST prendre les durées
de la composition (le projet devient animé), en un pas annulable. La frise principale reste la seule horloge des
exports.

#### Scenario: Une boucle plus courte
- **WHEN** une composition de 4 images de 100 ms est visible sur les 12 images de 100 ms du projet, « En boucle »
- **THEN** elle joue trois fois, et sa barre porte deux crans

#### Scenario: Une fois
- **WHEN** Léa la passe en « Une fois »
- **THEN** ses 4 images jouent une fois, puis sa dernière image reste jusqu'à l'image 12

#### Scenario: Depuis un projet fixe
- **WHEN** Léa, sur une image fixe, anime un calque, ajoute 9 images dans la composition puis clique « ✓ Appliquer »
- **THEN** le projet devient une animation de 10 images ; un Annuler le rend fixe

### Requirement: Composition : imbrication et limites
Une composition SHALL pouvoir en contenir d'autres, sur **trois niveaux** au plus sous le projet ; au dernier niveau,
« Animer ce calque » MUST être grisé avec sa raison (« 3 niveaux de composition au plus »). Chaque niveau (le projet,
chaque composition) a **10 calques** au plus ; le projet entier **40 calques** au plus, chaque calque de l'arbre
compté, une composition comprise (les tampons mixés dans des images ne comptent pas). Au-delà, rien n'est ajouté et le
message dit la limite atteinte (« 10 calques au plus (10/10) », « 40 calques au plus dans le projet (40/40) ») avec
« Mixer… ». Chaque frise (le projet, chaque composition) a ses limites : 150 images, 20 s ; la toile est commune.

#### Scenario: Le 41e calque
- **WHEN** un projet compte 40 calques en tout et Léa trace un rectangle dans une composition qui en a 6
- **THEN** aucun rectangle n'est ajouté et le message « 40 calques au plus dans le projet (40/40) » propose « Mixer… »

#### Scenario: Le quatrième niveau
- **WHEN** Léa est dans « Projet › Personnage › Tête › Bouche » et ouvre le menu d'un calque
- **THEN** « Animer ce calque » est grisé, avec « 3 niveaux de composition au plus »

### Requirement: Composition : mixer et figer
Mixer des calques dont l'un **varie dans le temps** — une composition, un calque qui évolue, un calque animé — SHALL
donner **un seul calque animé**, cuit image par image sur la frise du niveau selon les règles du mixage (une image
aplatie par image rendue distincte : les images où rien ne change la partagent), exactement à sa place, ses plages
couvertes (des plages différentes sont permises). Une confirmation MUST le dire avant : « Mixer en une animation ? Les
compositions mixées ne pourront plus être rouvertes : leurs images seront figées. » avec le nombre d'images et le poids
estimé (avec un calque qui évolue : « L'évolution sera gardée, figée image par image : elle ne se modifiera plus comme
une évolution. ») ; au-delà de 40 Mo, refusé d'avance (« Ce projet dépasse 40 Mo. »), et revérifié une fois tout rendu.
L'entrée du menu dit « Mixer en une animation… » et son infobulle « Fait un seul calque animé des calques choisis :
l'évolution y est gardée, figée image par image » (sans calque qui évolue : « …, figé image par image »). Le résultat
**ne se rouvre plus comme composition** ; il libère des places (le compte des calques baisse) ; un Annuler rend les
calques. « **Figer en images** » (le menu d'une composition) est le même mécanisme pour une composition seule : elle
devient un calque animé qui garde sa transformation, son opacité, son masque, ses effets, sa plage et son évolution, pour
peindre dessus image par image. « Mixer dans l'animation » d'un calque qui évolue pose dans chaque image visée son état
de cette image ; d'une composition, il aplatit les cellules visées avec son image. Mixer un calque qui évolue avec un
autre calque MUST garder **toute son évolution**, cuite image par image (jamais l'image courante seule) ; le résultat est
un calque animé, qui n'évolue plus.

#### Scenario: Mixer un calque qui évolue
- **WHEN** Léa choisit un ballon qui traverse de l'image 1 à 20 et un texte, « Mixer » (Ctrl+E), et confirme
- **THEN** un calque animé les remplace, où le ballon traverse toujours de l'image 1 à 20 ; il n'a plus de bandeau
  d'évolution

#### Scenario: Mixer deux compositions
- **WHEN** Léa choisit deux compositions et un texte, « Mixer », et confirme
- **THEN** un calque animé les remplace, qui montre sur chaque image ce qu'ils montraient ; le compte des calques baisse
  de deux ; son menu n'offre pas « Ouvrir la composition »

#### Scenario: Figer pour peindre
- **WHEN** Léa fige une composition puis peint au pinceau sur sa 3e image
- **THEN** la composition est devenue un calque animé ; le trait n'est que sur cette image

### Requirement: Composition : dupliquer et supprimer
« Dupliquer » une composition SHALL en faire une **copie indépendante** (ses calques, sa frise, ses évolutions ;
modifier l'une ne change pas l'autre) ; « Supprimer » MUST retirer la composition et tout ce qu'elle contient, en un pas
d'annulation.

#### Scenario: Deux étoiles indépendantes
- **WHEN** Léa duplique la composition « Étoile », ouvre la copie et recolore l'étoile
- **THEN** seule l'étoile de la copie change

### Requirement: Frise : portée des actions
La frise SHALL avoir une **portée** « **Image | Sélection | Toutes** », choisie **en tête de son « ⋯ »** (« Appliquer
à : Image | Sélection | Toutes », un groupe titré, à toute largeur, un **sélecteur segmenté** où le choix glisse de
l'un à l'autre : un seul choix parmi trois, le pris à l'accent ; la frise garde sa place pour les images ; hors du
menu, un petit badge « Image » ou « Toutes » à côté du « ⋯ » et son infobulle la disent quand elle n'est pas
« Sélection ») qui dit à quelles images va la prochaine action : **Image**, l'image courante ;
**Sélection**, la sélection de la frise (« 8 → 20 » ; une seule image choisie : la courante) ; **Toutes**, toute la
frise. Elle MUST commander le pinceau et la gomme sur un calque animé, « Mixer dans l'animation », Durée…, Supprimer,
Dupliquer, Garder seulement, Inverser, Aller-retour, Une image sur deux, et la modification d'un calque qui évolue (une
étape, ou toutes). Elle MUST aussi donner la **présence d'un nouveau calque** : un calque dessiné (formes, plume, texte,
le calque d'encre d'un trait, zone floue), collé ou importé (une image, un SVG) est visible sur l'image courante, la
sélection ou toutes les images (un calque collé qui **évolue** est visible sur la portée **et** sur toute son évolution :
sa plage est la portée étendue jusqu'à ses étapes) ; un calque dupliqué garde la présence de l'original, et une animation importée,
« Animer », une composition créée ou un mixage gardent leur propre temps. Le pinceau ne trace jamais dans un calque
d'encre invisible sur l'image courante (un nouveau calque est fait, sur la portée). Une propriété d'un calque fixe n'a
pas de portée. La portée MUST revenir à **Sélection** à chaque ouverture du projet ; chaque composition a la sienne.

#### Scenario: Un trait sur toutes les images
- **WHEN** Léa choisit la portée « Toutes » et trace un trait sur le calque animé
- **THEN** le trait est sur chaque image, en un seul pas d'annulation, sans que la sélection de la frise change

#### Scenario: Un rectangle sur la sélection
- **WHEN** Léa choisit les images 8 → 20 (portée « Sélection ») et dessine un rectangle
- **THEN** le rectangle se voit sur les images 8 à 20 seulement ; sa barre de plage va de 8 à 20

#### Scenario: Une portée oubliée
- **WHEN** Léa choisit « Toutes » dans le « ⋯ » de la frise puis ferme le menu
- **THEN** un badge « Toutes » reste à côté du « ⋯ », et l'infobulle du « ⋯ » dit « portée : Toutes »

### Requirement: Frise : « Aussi sur »
Une pastille « Aussi sur » SHALL apparaître dans la frise après une action à portée (un trait de pinceau ou de gomme
sur le calque animé, « Mixer dans l'animation », Durée…) faite sur **moins** d'images que la sélection ou que toute la
frise : « **Aussi sur : la sélection (8 → 20) · toutes · ✕** » (à 360 px : « 8 → 20 · toutes · ✕ ») ; chaque bouton
MUST refaire **la même action** sur les images qui manquent (le même trait, sans copie ; la même durée), en **un pas**
d'annulation, les images touchées cerclées un instant et leur nombre dit (« 13 images »). Elle reste jusqu'à l'action
suivante.

#### Scenario: Réappliquer un trait
- **WHEN** Léa, portée « Image », trace un trait sur l'image 5 d'une sélection 8 → 20, puis clique « la sélection
  (8 → 20) »
- **THEN** le même trait est aussi sur les images 8 à 20 ; un Annuler le retire de ces images seulement

### Requirement: Interface sombre ou givrée
Un **bouton de thème**, juste **à gauche d'Aide** dans la barre du haut de l'éditeur, SHALL basculer l'interface de
Dessin entre « **Sombre** » (par défaut) et « **Givrée** » (un verre clair : teinte claire, encre sombre, bordure et
ombre), d'un clic, son infobulle disant l'interface en cours et la suivante (« Interface sombre — passer à la
givrée »). Le choix MUST être **gardé sur l'appareil** (pas dans le projet), le même à la prochaine ouverture. Toute
l'interface de l'éditeur prend ce ton : barres, frise, panneaux, menus, nuancier, fenêtres (l'Aide, Durée…) ; l'outil
actif et un choix enfoncé restent à l'accent. La visionneuse d'images garde son verre sombre. L'hôte de l'éditeur PEUT
imposer le ton : il n'y a alors pas de bouton. Le texte de l'interface reste lisible sur tout dessin, dans les deux
tons.

#### Scenario: Passer en givrée
- **WHEN** Léa clique le bouton de thème, ferme Dessin puis le rouvre
- **THEN** l'interface est givrée, ses menus et ses fenêtres aussi ; elle l'est encore à la réouverture

#### Scenario: Sur un dessin blanc
- **WHEN** Léa dessine sur un papier blanc, interface sombre
- **THEN** le nom des calques et les valeurs des options se lisent (au moins 4,5:1)

### Requirement: Lecture des mouvements et des compositions
Les évolutions et les compositions SHALL être rendues par **la même recette** d'image partout : la planche, la lecture,
les miniatures de la frise, la vignette d'un calque, l'image courante téléchargée, le WebP animé, l'APNG et le GIF (sa
palette prend aussi le milieu des évolutions) ; un export MUST montrer exactement ce que la lecture montre. Une
composition MUST être rendue nette à toute taille (jamais une image de la toile agrandie). La lecture MUST tenir le
rythme de la frise dans le cas mesuré (800 px, 150 images, trois calques qui évoluent et une composition vivante à trois
niveaux).

#### Scenario: Exporter une composition
- **WHEN** Léa télécharge en WebP animé un projet dont une composition, agrandie trois fois, fait tourner une étoile
- **THEN** le fichier montre l'étoile nette qui tourne, image pour image comme la lecture

### Requirement: Calques : replier le panneau
Le panneau des calques SHALL avoir un bouton (un chevron, à droite de son titre ; infobulle « Replier les calques » /
« Déplier les calques ») qui le **replie sur son titre** : son icône, « Calques », le nombre (« 7/10 ») et ce bouton ;
un second clic le déplie. L'état MUST être **gardé sur l'appareil** par l'hôte, comme le ton du verre (l'éditeur le
reçoit de son hôte et lui dit chaque changement ; un hôte qui ne le garde pas : le temps de l'ouverture). Le temps de
renommer un calque (F2) ou d'ouvrir son menu depuis le message d'une limite (« Mixer… »), le panneau se déplie, sans
changer l'état gardé. À 360 px et dans un panneau bas, les calques sont déjà la pastille « Calques 7/10 » (leur forme
repliée) qui ouvre le tiroir : rien n'y change.

#### Scenario: Replier et rouvrir
- **WHEN** Léa replie le panneau des calques, ferme Dessin, puis rouvre un projet
- **THEN** le panneau est replié sur « Calques 3/10 » ; un clic sur le chevron le déplie

### Requirement: Calques : copier et coller
**Ctrl+C** (ou « Copier » dans le menu d'un calque) SHALL copier les calques choisis du niveau ouvert, tels que l'image
courante les montre, et **Ctrl+V** (ou « Coller ») MUST en coller des **copies** : de nouveaux identifiants (une
composition : tout son contenu), le même nom, **à la même place** sur la toile, en haut de la liste, choisies, en **un
seul pas** d'annulation ; leur présence suit la **portée** (exigence « Frise : portée des actions »), un calque qui évolue restant visible sur
toute son évolution. Cela MUST marcher
dans une composition et **d'un niveau à l'autre** : les images d'une évolution ou d'un calque animé suivent leur rang
dans le niveau d'arrivée ; dans un niveau fixe, une évolution garde l'état de l'image copiée et un calque animé est
refusé (« Un calque animé se colle dans une animation ») ; les limites (10 par niveau, 40 en tout, trois niveaux de
composition) refusent comme toute addition. Copier MUST écrire dans le presse-papiers du système une **marque** propre
à cette copie (un type `application/x-slopesque-layers`, sans texte) : Ctrl+V colle les calques **seulement** quand le
presse-papiers porte encore la marque de la dernière copie ; sinon (une image copiée ailleurs depuis, qui l'a
remplacée) c'est le **collage d'une image**, inchangé. « Coller » du menu colle la copie de l'éditeur ; grisé sans
copie. Ctrl+D (Dupliquer) ne change pas. La copie vit le temps de l'ouverture du projet ; Ctrl+C et Ctrl+V dans un
champ restent ceux du champ.

#### Scenario: Recréer un calque sur d'autres images
- **WHEN** Léa choisit le calque « Étoile » sur l'image 3, appuie sur Ctrl+C, choisit les images 10 → 14 et appuie sur
  Ctrl+V
- **THEN** une seconde « Étoile », à la même place, se voit sur les images 10 à 14 ; un Annuler la retire

#### Scenario: Coller un calque qui évolue sur une seule image
- **WHEN** Léa copie un calque qui évolue de l'image 1 à l'image 10, choisit la portée « Image » sur l'image 5 et colle
- **THEN** la copie est visible sur les images 1 à 10 : son évolution se voit en entier

#### Scenario: Une image copiée ailleurs ensuite
- **WHEN** Léa copie un calque, puis copie une image dans une autre application et appuie sur Ctrl+V dans Dessin
- **THEN** l'image est ajoutée en calque ; aucun calque copié n'est collé

#### Scenario: D'une composition au projet
- **WHEN** Léa copie un calque dans la composition « Personnage », clique « ✓ Appliquer » et colle dans le projet
- **THEN** la copie est un calque du projet, à la même place

### Requirement: Frise : au clavier
Quand la frise a le **focus** (un clic sur une image ou Tab), SHALL : **←** et **→** aller une image en arrière ou en
avant, **Début** et **Fin** à la première et à la dernière, **Maj + ←** / **→** étendre la sélection d'une image ; le
focus suit l'image courante, montré par un anneau d'accent. Ces flèches MUST alors ne pas déplacer le calque choisi ;
une clé de la sélection qui a le focus garde ses propres flèches ; hors de la frise, les flèches déplacent le calque
comme avant.

#### Scenario: Parcourir au clavier
- **WHEN** Léa clique l'image 5 de la frise puis appuie trois fois sur →, puis sur Début
- **THEN** l'image courante est la 8, puis la 1 ; le calque choisi n'a pas bougé

### Requirement: Sélection : le calque choisi garde la prise
Le calque choisi SHALL garder la prise : avec l'outil **Sélection** (et tout outil qui prend un calque : Points), un
appui **dans son cadre ou sur ses poignées** (le corps, les poignées de taille, la poignée de rotation) agit sur
**lui**, même si un calque plus grand est au-dessus de lui ; un appui **hors** de son cadre et de ses poignées MUST revenir à l'ordre des
calques (le calque du dessus, qui peut alors être choisi). Plusieurs calques choisis : leur cadre commun. De même dans
une composition ouverte.

#### Scenario: Un petit calque sous un grand
- **WHEN** Léa choisit, dans la liste, un petit rectangle couvert par un grand, et le glisse sur la planche
- **THEN** le petit rectangle se déplace et le grand ne bouge pas ; un clic hors du petit choisit ensuite le grand

## MODIFIED Requirements

### Requirement: Habillage de l'éditeur
L'éditeur SHALL poser son interface **par-dessus le canevas, fixée au panneau** (jamais à l'image) :
- **en haut à gauche** : le nom du projet et son état (dans une composition : le fil d'Ariane et « ✓ Appliquer ») ;
- **en haut à droite** : Annuler, Rétablir, le **bouton de thème** (quand l'hôte le permet), **Aide** (i), **Fermer**,
  à la **même hauteur** (36 px) ;
- **contre le bord gauche** : la colonne des outils principaux, puis « ⋯ » (les outils rares, ouvert vers la droite) ;
  l'outil actif est un **rond d'accent qui glisse** de l'ancien outil au nouveau (son bord avant d'abord, l'arrière
  suit avec un léger rebond) ;
- **en bas à gauche** : la barre des couleurs, **fine, à la largeur de ses boutons** (principale, secondaire, échanger,
  noir et blanc), puis, après un écart, la **barre d'options** de l'outil, qui change en fondu ; le même rond glisse
  entre ses choix ;
- **au-dessus de la planche**, quand le calque choisi évolue : le bandeau de l'évolution ;
- **contre le bord droit** : le panneau des calques, puis les ronds : zoom (− / % / +), grille, **envoyer**.

Toutes ses commandes MUST avoir la même hauteur (36 px), les icônes des ronds **exactement centrées** (le bouton lecture
de la frise comme les autres). Aucune phrase d'explication : des libellés et des infobulles seulement. Sur le verre,
**tout MUST rester lisible**, dans les deux thèmes de la page et les deux tons de l'interface (sombre, givrée), sur
tout dessin (au moins 4,5:1 pour le texte, 3:1 pour une icône) : un menu, un popover, un nuancier, un panneau ou une
fenêtre ouverts depuis l'habillage portent le même verre que ses barres, dans le ton de l'éditeur, et un choix actif ou
un bouton enfoncé (un outil, une option, la pelure d'oignon) est toujours à l'**accent**, jamais un fond blanc (le ton
« verre » de la bibliothèque, une seule règle). La planche MUST se centrer dans la place libre entre les outils et les
calques, ce qui la dépasse sous un voile. Les menus et le nuancier s'ouvrent depuis leur bouton, le tiroir des calques
monte, les deux couleurs se croisent à l'échange ; sous « réduire les animations », rien ne bouge et le rond saute.
Un menu ou un popover de l'habillage MUST flotter **au-dessus de toute l'habillage** (la frise et les barres comprises),
jamais caché dessous ni rogné, à toute taille de panneau (360 px, panneau bas), la frise ouverte ou non.

#### Scenario: Le menu « Plus d'outils » en thème clair
- **WHEN** Léa, en thème clair et interface sombre, ouvre « ⋯ » dans la colonne des outils
- **THEN** le menu a le fond sombre des barres, ses libellés, icônes et raccourcis clairs ; l'outil actif y est coché
  à l'accent

#### Scenario: Le menu « Plus d'outils » avec la frise
- **WHEN** Léa, sur une animation (la frise ouverte), ouvre « ⋯ » dans la colonne des outils, y compris à 360 px ou
  dans un panneau bas
- **THEN** le menu est entièrement visible au-dessus de la frise et chaque entrée se choisit

#### Scenario: Changer d'outil
- **WHEN** Léa est sur Sélection et appuie sur B
- **THEN** le rond d'accent glisse de Sélection à Pinceau et la barre d'options montre celles du pinceau

### Requirement: Éditeur dans un panneau étroit ou bas
À **360 px** de large, tout SHALL rester, en plus serré : la barre d'options passe au-dessus des couleurs sur une seule
ligne, les réglages secondaires d'un outil vont derrière un « ⋯ » ; les calques deviennent une pastille « Calques 7/10 »
qui ouvre un tiroir ; le fil d'Ariane s'abrège (« ‹ Bouche » et ses
points de niveau) ; le bandeau d'une évolution se centre. Dans un **panneau bas** (moins de 460 px de haut), les calques
MUST être aussi une pastille, la colonne d'outils se resserrer, et la frise d'une animation devenir une réglette. Rien ne
MUST déborder horizontalement : **chaque barre d'options** (de chaque outil) MUST tenir dans sa barre à 360 px et dans un
panneau bas — la valeur d'un curseur réserve la place de sa plus longue valeur et n'est jamais coupée ni sortie (le
lissage « 60 » du pinceau compris), les curseurs rétrécissent, puis les réglages secondaires passent derrière le « ⋯ ».

#### Scenario: À 360 px
- **WHEN** Léa ouvre un projet dans un panneau de 360 px
- **THEN** les outils, les couleurs, la pastille « Calques » et les ronds sont visibles, sans débordement horizontal

#### Scenario: Le lissage à 360 px
- **WHEN** Léa, à 360 px, choisit le Pinceau et règle le lissage à 60, puis à 100
- **THEN** la valeur « 60 », puis « 100 », est entière et dans la barre d'options ; la barre ne déborde pas

### Requirement: Calques
Chaque élément SHALL être un calque : image, forme, vecteur, texte, **encre** (les traits), **animation**, **zone
floue**, **composition** ; **10 calques au plus par niveau** (le projet, chaque composition) et **40 dans tout le
projet**. Le panneau des calques MUST montrer une ligne par calque du niveau ouvert : une poignée pour réordonner
(glisser, ou Alt+↑ / ↓), l'aperçu avec l'icône de son genre, le nom, un détail (« 4 traits », « Vecteur », « gommé »,
« 24 images », « 12 images », la plage où il est visible), l'œil, le verrou, « ⋯ » ; son titre a le bouton qui le
replie (exigence « Calques : replier le panneau »). Un clic (ou un clic sur la
planche) choisit un calque, dans la liste des calques, Ctrl + clic en ajoute ou en retire un, Maj + clic choisit tous les calques de la liste entre le dernier choisi et celui-là (Ctrl + Maj : ils s'ajoutent aux calques déjà choisis) ; sur la planche, Maj + clic en ajoute toujours un ; double-clic ou F2 renomme (sur une composition, double-clic l'ouvre).
Le « ⋯ » d'un calque MUST ranger ses entrées en **sections titrées** (comme le « ⋯ » de la frise), après le nom du
calque : **Édition** — Copier (Ctrl+C), Coller (Ctrl+V), Dupliquer (Ctrl+D), Renommer ; **Animation** — « Animer ce
calque » (plusieurs : « Animer ensemble » ; une composition : « Ouvrir la composition »), « Faire évoluer »,
« Déplacer toute l'évolution », « Supprimer l'étape », « Retirer l'évolution » (un calque qui évolue), « Figer en
images » (une composition), et dans une animation « Visible sur … » (les images de la portée : « Visible sur les images
8 → 20 ») et « Mixer dans l'animation (images 8 → 20) » ; **Lecture** (une composition) — « En boucle | Une fois »,
un seul choix ; **Calque** — « Mixer » (plusieurs calques choisis, Ctrl+E : « Mixer en un vecteur », « Mixer en une
image » ou « Mixer en une animation… » selon le résultat ; « Mixer les calques choisis », grisé, avec moins de deux
calques), la rangée **Combiner** (vecteurs seulement),
« Pixelliser », « Débloquer les proportions » / « Bloquer les proportions » (une image), Monter, Descendre, Supprimer
(Suppr). Le même rangement vaut pour chaque genre de calque et pour plusieurs calques choisis ; une section sans entrée
(un profil sans animation) ne se montre pas. Une entrée impossible MUST être grisée avec sa raison. Au **11e calque** d'un niveau (ou au **41e**
du projet), aucun calque ne MUST être ajouté et un court message, près des outils, dit « 10 calques au plus (10/10) »
(ou « 40 calques au plus dans le projet (40/40) ») avec « Mixer… » (les calques du genre de celui qu'on voulait ajouter,
choisis) et « Fermer ».

#### Scenario: Le 11e calque
- **WHEN** un projet a 10 calques et Léa dessine un rectangle
- **THEN** aucun rectangle n'est ajouté, le message « 10 calques au plus (10/10) » apparaît avec « Mixer… »

#### Scenario: Une composition dans la liste
- **WHEN** Léa revient au projet après avoir animé « Étoile »
- **THEN** sa ligne montre l'icône composition, « 12 images », sans badge, et son menu offre « Ouvrir la
  composition » sous « Animation » et, sous « Lecture », le choix « En boucle | Une fois », « En boucle » pris

### Requirement: Mixer, combiner, pixelliser
« **Mixer** » SHALL figer les calques choisis en un seul, **exactement à sa place** (position, angle, taille ; pixels
entiers pour une image) : des vecteurs, formes, textes et traits sans pixels donnent **un vecteur composé** dont chaque
morceau garde ses points et ses couleurs ; dès qu'il y a une image, une zone floue, un gommage, un effet de pixels (flou,
dégradé, vitré, grain) ou des opacités ou des effets différents, **une image** (masques, effets et opacité cuits) ; dès
qu'un calque **varie dans le temps** (une composition dans un projet animé, un calque qui évolue, un calque animé),
**un calque animé cuit** image par image (exigence « Composition : mixer et figer »). Les calques cachés ne sont pas
mixés ; des plages différentes ne sont permises que pour un résultat animé. **Combiner** (union, soustraction,
intersection, exclusion) MUST faire, de vecteurs non gommés, un seul chemin aux couleurs du calque du dessus.
« **Pixelliser** » MUST faire d'un calque une image à sa place, son angle gardé et ses poignées dans son sens.

#### Scenario: Mixer sans saut
- **WHEN** Léa mixe en image une lune tournée de 30° et réduite, et une étoile
- **THEN** le calque obtenu montre les mêmes pixels au même endroit, à moins de 0,3 % près

#### Scenario: Mixer un calque animé et un texte
- **WHEN** Léa mixe le calque « Animation » et un texte « LOL » visible sur les images 8 à 20
- **THEN** un calque animé montre l'animation avec « LOL » sur les images 8 à 20 seulement

### Requirement: Annuler et rétablir
Annuler (Ctrl+Z) et Rétablir (Ctrl+Maj+Z, Ctrl+Y) SHALL couvrir **50 pas** : chaque geste fini (relâcher, valider la
plume, quitter un texte, une option réglée, un mixage) en est un. Il y a **une seule histoire** pour tout le projet,
compositions comprises : entrer dans une composition ou en sortir n'est pas un pas ; annuler ou rétablir un pas fait
dans une autre composition **y emmène** (une composition qui n'existe plus : le niveau au-dessus). L'historique MUST être
borné en mémoire (les plus vieux pas tombent au-delà). Les **10 derniers pas d'annulation** au moins MUST être **gardés
avec le projet** (sur l'appareil, à chaque enregistrement), avec leur niveau : rouvrir le projet, même après avoir
fermé Dessin, l'extension ou le navigateur, permet d'annuler ces 10 pas ; Rétablir repart vide. Ces pas MUST être gardés
de façon compacte (ce qui change d'un pas à l'autre ; une image partagée par plusieurs pas n'est gardée qu'une fois,
jamais copiée) et comptent dans les 40 Mo du projet : au-delà, les plus vieux tombent. Un pas qui ne se relit pas est
oublié sans rien bloquer.

#### Scenario: Le 51e pas
- **WHEN** Léa fait 51 gestes puis annule 51 fois
- **THEN** les 50 derniers sont annulés ; le premier reste

#### Scenario: Annuler après avoir fermé
- **WHEN** Léa trace 12 traits, ferme Dessin et le panneau, rouvre le projet le lendemain et annule 12 fois
- **THEN** les 10 derniers traits sont annulés, un à un ; les deux premiers restent

#### Scenario: Annuler depuis le projet un pas fait dans une composition
- **WHEN** Léa recolore l'étoile dans la composition « Étoile », clique « ✓ Appliquer », puis appuie sur Ctrl+Z
- **THEN** l'éditeur rentre dans « Étoile » et la couleur d'avant revient

### Requirement: Raccourcis seulement avec le focus
Les raccourcis de Dessin SHALL agir **seulement quand Dessin a le focus**, jamais pendant qu'on écrit dans un champ
(le chat, le nom d'un calque, un texte en cours) : les outils V A P B E U T G I C K H Z ; X, D ; Espace + glisser ;
Ctrl+0, Ctrl+1, Ctrl+' ; Ctrl+Z, Ctrl+Maj+Z, Ctrl+C, Ctrl+V, Ctrl+D, Suppr, Ctrl+E, F2 ; Échap (ferme un menu, quitte l'outil en cours,
désélectionne, puis, dans une composition, remonte d'un niveau) ; ? et F1 (l'aide) ; dans une animation, Entrée (lire),
« , » et « . » (image d'avant, d'après).

#### Scenario: Écrire « bonne » dans le chat
- **WHEN** Léa a Dessin ouvert et écrit « bonne » dans le champ du chat du volet
- **THEN** aucun outil de Dessin ne change

### Requirement: Aide
Le rond **Aide** (i), juste à gauche de Fermer, ainsi que ? , F1 et « ⋯ » → « Aide et raccourcis », SHALL ouvrir la
documentation dans **la fenêtre des règles des jeux de cartes** (`RulesModal`, `RulesSection`) : le principe, chaque
outil (ses gestes avancés), des **exemples dessinés** (les trois types de point, Mixer avant et après, les quatre
façons de combiner, la gomme et son masque, la plage d'une animation, la trajectoire d'une évolution et ses amortis, le
sens de la rotation, une composition et son fil d'Ariane), les couleurs, les calques (replier le panneau, copier et
coller) et la grille, l'animation et sa **portée** (dans le « ⋯ » de la frise ; la présence d'un nouveau calque ;
« Aussi sur » ; la frise au clavier), l'**Évolution** (Faire évoluer, Début et Fin, les six amortis, le sens et les
tours, une étape posée en modifiant entre deux étapes, « Déplacer toute l'évolution », « Supprimer l'étape », « Retirer
l'évolution », le texte, Enchaîner), la **Composition** (Animer ce calque, entrer, « ✓ Appliquer », En boucle
/ Une fois, trois niveaux, 10 calques par niveau et 40 en tout, **mixer des compositions : le résultat ne se rouvre
plus comme composition**, Figer en images, Annuler qui emmène au bon niveau), l'interface sombre ou givrée, l'export,
puis les raccourcis (la liste vient du registre des outils et des commandes de l'éditeur). Elle MUST ne montrer que les
outils et les parties du profil, et l'ouverture par « ⋯ » MUST se placer sur les raccourcis.

#### Scenario: Les raccourcis
- **WHEN** Léa appuie sur F1
- **THEN** l'aide s'ouvre ; « ⋯ » → « Aide et raccourcis » l'ouvre sur les raccourcis

#### Scenario: La section Composition
- **WHEN** Léa ouvre l'aide à la section « Composition »
- **THEN** elle lit qu'une composition mixée avec d'autres calques ne se rouvre plus comme composition

### Requirement: Animation : la frise
Un projet animé SHALL montrer la **frise** au bas du canevas, sur toute la largeur, les calques et les ronds au-dessus
d'elle : lecture et pause (Entrée), le compteur « 13 / 24 », les miniatures (numéro, durée) qui défilent dans **notre
ascenseur** (`ScrollArea`), la tête de lecture, la durée totale, la **pelure d'oignon** (un bouton à bascule nommé
« Pelure d'oignon », son infobulle « Pelure d'oignon : voir l'image d'avant en transparence », enfoncé à l'accent ;
l'image d'avant à 30 %) et un « ⋯ » des actions, qui commence par la **portée** « Image | Sélection | Toutes ». Dans une composition,
la frise est **la sienne**. Un clic choisit l'image courante, **Maj + clic** une plage de la courante à celle-là
(« 8 → 20 »), sous un crochet dont les deux clés se tirent par leurs bouts ; glisser sur la frise la parcourt, la
molette va d'image en image, « , » et « . » changent d'image, Début et Fin vont aux bouts, et ← → quand elle a le
focus (exigence « Frise : au clavier ») ; pendant la lecture, la
sélection ne bouge pas. Dans un panneau bas, la frise se replie en lecture et réglette. Un projet fixe MUST offrir le
rond **« Animer »** (la frise et un calque animé vide ; une toile de plus de 800 px : « Réduire à 800 px » d'abord). Les
actions MUST s'appliquer **à la portée** ; le « ⋯ » MUST être court : « Ajouter une image » (vide, après la courante),
« Dupliquer… » (reprend l'image : elle part de son contenu), « Durée… » (20 ms à 10 s, par pas de 10 ms ; vitesse
×0,5 / ×2), « Garder seulement… », « Supprimer… » (une image reste toujours), puis un groupe titré « **Ordre** » dans
le même menu (Inverser, « Aller-retour », « Une image sur deux » — les durées additionnées) ; ses libellés disent
les images visées (« Supprimer les images 8 → 20 »). Le pinceau et la gomme sur le calque animé MUST agir sur les images
de la portée (tamponnés, annulables). Une animation réduite à une image redevient un projet fixe.

#### Scenario: Dupliquer pour animer
- **WHEN** Léa dessine un bonhomme sur l'image 1, choisit « Dupliquer », puis dessine un bras levé sur l'image 2
- **THEN** l'image 2 montre le bonhomme et le bras ; l'image 1 est inchangée ; la pelure montre l'image 1 sous l'image 2

#### Scenario: Le « ⋯ » de la frise
- **WHEN** Léa, dans un panneau large ou à 360 px, ouvre le « ⋯ » de la frise
- **THEN** il commence par « Appliquer à : Image | Sélection | Toutes » en sélecteur segmenté, puis les actions, le
  groupe « Ordre » sans sous-menu ; la frise elle-même ne montre pas la portée

### Requirement: Animation : plages et mixage dans les images
Dans un projet animé (ou une composition), la plage d'un calque SHALL se régler par ses **deux poignées** sur la barre
sous son nom (glisser, ou ← → au clavier ; un pas par geste) et, dans son menu, par l'entrée « **Visible sur …** » qui
lui donne les images de la **portée** (« Visible sur l'image 5 », « Visible sur les images 8 → 20 », « Visible sur
toutes les images » ; cochée quand c'est déjà sa plage) ; il reste un calque modifiable. Un calque nouveau naît sur la
portée (exigence « Frise : portée des actions »).
« **Mixer dans l'animation** » (un calque et le calque animé ; à ne pas confondre avec « Mixer », Ctrl+E, qui fait un
seul calque des calques choisis : leurs libellés, leurs infobulles et l'Aide le disent) MUST dessiner le calque dans
les images de la portée, à sa place, sous ou sur le calque animé selon l'ordre des calques ; un calque qui **évolue**
y est mixé sur **toutes les images de son évolution** (sa plage), quelle que soit la portée, son libellé disant lesquelles (« Mixer dans l'animation (images 3 → 8) », « (toutes les images) » ;
avec un calque qui n'évolue pas, choisi aussi : « (image 5 ; évolutions entières) »), sans « Aussi sur » ensuite ;
son infobulle dit ce qu'il fait (« Dessine le calque dans le calque animé, sur ces images, puis le retire de la liste » ;
un calque qui évolue : « …, son état sur chaque image de son évolution, … ») ; puis le calque est retiré de la liste
(une place de libre) ; un calque qui évolue y pose son état
de chaque image, une composition y est aplatie avec son image ; Annuler le rend. Supprimer une image qui borne une plage
MUST faire glisser la borne vers l'intérieur.

#### Scenario: « LOL » sur une plage
- **WHEN** Léa choisit les images 8 → 20 et pose un texte « LOL »
- **THEN** « LOL » se voit sur les images 8 à 20 seulement et reste modifiable

#### Scenario: Un calque existant sur toutes les images
- **WHEN** Léa choisit la portée « Toutes », ouvre le menu de « LOL » et choisit « Visible sur toutes les images »
- **THEN** « LOL » se voit sur toutes les images

#### Scenario: Tirer une poignée
- **WHEN** Léa tire la poignée droite de la barre de « LOL » de l'image 20 à l'image 24
- **THEN** « LOL » se voit sur les images 8 à 24

### Requirement: Éditeur réutilisable
L'éditeur SHALL être un composant configuré par un **profil** (ses outils, ses limites — calques par niveau et en tout,
côté, historique —, ses formats, l'animation et l'**évolution**, la **composition** et sa profondeur, le mixage et les
booléens, les effets, les imports, la grille, l'aide), qui ne montre que ce que son profil permet ; ses sorties sont
celles de son hôte, qui lui donne aussi le **ton de son interface** (sombre ou givrée) et, s'il le permet, le moyen de le
changer, et l'état **replié** du panneau des calques (gardé s'il le veut). Dessin l'utilise avec le profil complet, le
ton et le panneau replié gardés sur l'appareil. Une activité pourra le monter avec un
profil réduit, un ton imposé et son propre bouton d'envoi, sans copier son code. Un document qui contient des
évolutions ou des compositions se montre et se joue avec tout profil ; seuls les gestes sont éteints.

#### Scenario: Un profil réduit
- **WHEN** l'éditeur est monté avec un profil de trois outils (Pinceau, Gomme, Formes), sans animation ni mixage
- **THEN** la colonne montre ces trois outils, le « ⋯ » d'un calque n'offre ni « Mixer » ni « Combiner », et aucune
  frise n'apparaît

#### Scenario: Sans évolution ni composition
- **WHEN** l'éditeur est monté avec un profil animé sans évolution ni composition, et un ton imposé
- **THEN** le menu d'un calque n'offre ni « Faire évoluer » ni « Animer ce calque », et il n'y a pas de bouton de thème
