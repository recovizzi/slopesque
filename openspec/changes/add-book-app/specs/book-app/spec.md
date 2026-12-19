## ADDED Requirements

### Requirement: Application Ma Petite Histoire
« Ma Petite Histoire » SHALL être une application **personnelle** du mode applications (id `book`) qui crée de petits
livres illustrés, les montre en 3D, les télécharge et les publie. Comme toute application, elle MUST ne s'ouvrir qu'avec
un compte et un salon chargés ; rien de ce qu'on y fait n'est partagé au salon, sauf le lien qu'on choisit d'envoyer.
Elle MUST monter les éditeurs du Dessin et du Texte riche (jamais une copie) et n'ouvrir ni l'application Dessin ni
l'application Texte riche. Pendant une reconnexion au serveur, le travail MUST continuer ; seule la publication attend le
serveur (« Pas de connexion au serveur »). On l'ouvre par le lanceur, `/apps ma-petite-histoire` ou `/apps book`.
Spec : F-005, F-006, F-007, F-008.

#### Scenario: Ouvrir depuis le chat
- **WHEN** Léa tape `/apps book` dans le chat d'un salon
- **THEN** Ma Petite Histoire s'ouvre ; son code n'est chargé qu'à cette première ouverture

#### Scenario: Le serveur se reconnecte
- **WHEN** la connexion au serveur tombe pendant que Léa dessine une page
- **THEN** elle continue d'éditer et ses pages s'enregistrent ; seule la sortie « Publier en ligne » dit « Pas de
  connexion au serveur »

### Requirement: Atelier en français, livre dans sa langue
L'interface de l'application MUST être en français, comme tout Slopesque. Chaque livre SHALL avoir une **langue**
(`fr` par défaut, ou `en`), choisie à la création et modifiable dans les propriétés du livre : elle règle les
métadonnées des fichiers et les mots du lecteur (publié, téléchargé, EPUB). Le nom d'auteur par défaut MUST être
« gente personne ».
Spec : F-009, F-045, F-020, F-022.

#### Scenario: Un livre en anglais
- **WHEN** Léa crée un livre en anglais puis le télécharge
- **THEN** l'atelier reste en français ; le lecteur du fichier dit « Next page » et le HTML porte `lang="en"`

### Requirement: Animation d'accueil
À l'ouverture de l'application, une animation du moteur 3D SHALL montrer un livre de démonstration qui s'ouvre et tourne
une page, puis un fondu vers l'accueil, en 2,5 s au plus. Elle MUST être jouée au plus une fois par vie du panneau, se
passer par un clic, Échap ou Entrée, ne jamais bloquer l'accueil (prêt dessous) et attendre le moteur **2 s au plus**
avant d'y renoncer (alors l'accueil s'affiche sans animation ; Q6-05 C, réponse de Rémi du 2026-12-16), devenir un fondu
de 300 ms sans moteur sous « réduire les animations », et se couper par le réglage « Animation d'accueil ». Un test MUST
prouver les deux cas : un moteur prêt en moins de 2 s joue l'animation, un moteur plus lent laisse l'accueil s'afficher à
2 s.
Spec : F-001, F-002, F-003, F-004, F-022.

#### Scenario: Passer l'animation
- **WHEN** Léa ouvre l'application et appuie sur Échap pendant l'animation
- **THEN** l'accueil s'affiche aussitôt ; rouverte dans le même panneau, l'application ne rejoue pas l'animation

#### Scenario: Réglage coupé
- **WHEN** Léa a décoché « Animation d'accueil » dans les Paramètres
- **THEN** l'accueil s'affiche directement et le moteur 3D n'est pas chargé pour l'animation

#### Scenario: Un moteur lent au premier chargement
- **WHEN** Léa ouvre l'application pour la première fois et le moteur 3D est prêt au bout de 1,5 s
- **THEN** l'animation se joue ; si le moteur n'est pas prêt à 2 s, l'accueil s'affiche sans animation

### Requirement: Accueil et liste des livres
L'accueil SHALL montrer « Ma Petite Histoire », le bouton des Paramètres (une icône de réglages qui MUST NOT se
confondre avec un bouton de thème) et la liste des livres de l'appareil, triée par dernière édition. Chaque carte MUST
montrer la miniature de la couverture au ratio du format, le titre, l'auteur, la page en cours, le format, la date
relative et l'état de publication (rien pour un brouillon, « En ligne · encore 12 j », « En ligne · modifié depuis », «
Expire dans 2 j », « Hors ligne depuis le 3 déc. »). Au-dessus de la liste : le champ de recherche (titre et auteur,
sans casse ni accents, instantané ; `/` ou `Ctrl+F` y met le curseur), les filtres (format ; état : brouillon, en ligne,
en ligne puis modifié, expiré ; tri : dernière édition, titre, création), chaque filtre actif visible et retirable, et «
Nouveau livre ▾ » (« Nouveau livre » · « Importer un projet .mph »). Sans livre, un état vide MUST inviter à « Créer mon
premier livre » ou importer un `.mph`. Le pied MUST dire où sont les livres et leur poids (« Dans ce navigateur · 412 Mo
»), calculé par l'application. L'accueil liste sans ouvrir les livres.
Spec : F-010, F-011, F-012, F-013, F-014, F-015, F-016, F-019, F-018.

#### Scenario: Chercher sans accent
- **WHEN** Léa tape « ecole » dans la recherche
- **THEN** seul « L'École des nuages » reste dans la liste, sans attendre

#### Scenario: Premier lancement
- **WHEN** Léa ouvre l'application sans aucun livre
- **THEN** l'état vide montre « Créer mon premier livre » et « Importer un projet .mph »

#### Scenario: Filtre visible
- **WHEN** Léa filtre sur le format carré
- **THEN** une puce « Carré ✕ » le montre ; un clic sur ✕ rend toute la liste

### Requirement: Actions sur un livre
Le menu d'une carte (« ⋯ », clic droit, appui long, `Maj+F10`) SHALL offrir : Ouvrir, Renommer, Dupliquer, Dupliquer
vers un autre format, Télécharger le projet `.mph`, son poids, et Supprimer. Supprimer MUST demander une confirmation
explicite et être **définitif** (aucune corbeille) ; un livre en ligne MUST être aussi retiré du domaine des livres
(« Il sera aussi retiré de `<domaine des livres>`. »). Déposer un `.mph` sur l'accueil MUST l'importer.
Spec : F-017, T-133b.

#### Scenario: Supprimer un livre en ligne
- **WHEN** Léa supprime « Pipo le petit nuage », publié, et confirme
- **THEN** le livre disparaît de l'appareil et son adresse répond « Ce livre n'est plus en ligne »

#### Scenario: Menu au clavier
- **WHEN** le focus est sur une carte et Léa tape `Maj+F10`
- **THEN** le menu de la carte s'ouvre et se parcourt aux flèches

### Requirement: Paramètres de l'application
Le bouton des Paramètres de l'accueil et le « ⋯ » de l'atelier SHALL ouvrir une fenêtre « Paramètres » propre à
l'application, en rubriques **Auteur** (le nom d'auteur, « gente personne » par défaut, copié dans chaque **nouveau**
livre : « Copié dans chaque nouveau livre ; les livres existants gardent le leur. »), **Stockage** (le poids des livres,
l'avertissement sur la désinstallation, la sauvegarde automatique, la date de la dernière sauvegarde de chaque livre) et
**Général** (« Animation d'accueil »). Le nom d'auteur MUST NOT être celui du compte. Les paramètres MUST être gardés
sur l'appareil, par serveur et par compte, hors de la mémoire des applications (qui s'efface à la fermeture) ; le thème
et le volume restent ceux de Slopesque (l'éditeur de page a son propre ton, « Ton de l'éditeur de page »). Rien n'est
ajouté au tiroir des réglages de Slopesque.
Spec : F-020, F-021, F-022, F-023, F-024.

#### Scenario: Le nom d'auteur survit à la fermeture
- **WHEN** Léa remplace « gente personne » par « Léa B. », ferme l'application puis la rouvre
- **THEN** les Paramètres montrent « Léa B. » et le prochain nouveau livre est signé « Léa B. »

#### Scenario: Les livres existants gardent leur auteur
- **WHEN** Léa change son nom d'auteur
- **THEN** ses livres existants gardent l'auteur qu'ils avaient

### Requirement: Nouveau livre
« Nouveau livre » SHALL ouvrir une fenêtre avec l'aperçu de la couverture vide au format et sa zone de sécurité, et les
champs : format (trois tuiles au bon ratio : carré 21,6 × 21,6 cm, portrait 20,3 × 25,4 cm, paysage 25,4 × 20,3 cm),
titre (obligatoire), auteur (pré-rempli par les Paramètres), nombre de pages intérieures (12 par défaut, pair, 4 au
moins, sans maximum, par le sélecteur de nombre de la bibliothèque), profil de marges (« Écran » par défaut : 5 mm à
l'extérieur, 8 mm côté reliure ; « Impression » : 10 / 13 mm), langue du livre et **reliure** (« Relié » par défaut ;
« Non relié (agrafé) » ou « Dos carré collé », avec la finition de leur couverture : « Reliure d'un livre »). Le
sélecteur de pages MUST avancer par **2** pour toute reliure (round r2b, Q7-04 A : le pas de 4 du round r2 en non
relié est retiré ; le multiple de 4 n'est conseillé que dans le chemin d'impression), sans ligne d'aide sur les feuilles
ni alerte d'impression ; l'aperçu de la couverture d'une reliure souple n'a pas de débord. Au-delà de 48 pages, une note MUST
prévenir que l'export et le premier chargement du livre publié seront plus longs. Le format d'un livre MUST être figé ;
le profil de marges et la langue restent modifiables. Le titre donne le **slug** (minuscules, sans accents, tirets), qui
nomme les fichiers téléchargés et propose le nom de l'adresse en ligne ; le champ « Nom des fichiers » de la fenêtre
suit le titre tant qu'on ne l'a pas changé.
Spec : F-040, F-040b, F-041, F-042, F-042b, F-043, F-045, F-049b, F-065b.

#### Scenario: Créer un livre
- **WHEN** Léa choisit le format portrait, tape « Pipo le petit nuage », garde 12 pages et clique « Créer »
- **THEN** l'atelier s'ouvre sur la couverture d'un livre de 12 pages intérieures, slug `pipo-le-petit-nuage`

#### Scenario: Un nombre impair
- **WHEN** Léa saisit 13 pages
- **THEN** le sélecteur ramène à un nombre pair (14) et le dit

#### Scenario: Un livre non relié
- **WHEN** Léa choisit « Non relié (agrafé) », garde la finition « Impression » et saisit 14 pages
- **THEN** le livre est créé avec 14 pages, sans remarque sur les pages par 4 ; l'aperçu montre une couverture de la
  taille d'une page, sans débord

#### Scenario: Un livre en dos carré collé
- **WHEN** Léa choisit « Dos carré collé », la finition « Papier », et saisit 80 pages
- **THEN** le livre est créé en dos carré collé, finition « Papier », avec 80 pages intérieures et un dos de 5,4 mm

### Requirement: Dupliquer vers un autre format
« Dupliquer vers un autre format » SHALL créer un nouveau livre au format choisi : chaque page est remise en proportion
(centres des calques en proportion, tailles gardées), le calque de fond recouvre la nouvelle page, la zone principale de
texte est replacée aux marges et réajustée, et chaque page MUST porter une alerte « à vérifier ». Le nouveau livre ne
garde pas l'historique d'annulation des pages. Le livre d'origine reste intact.
Spec : F-044.

#### Scenario: Du carré au paysage
- **WHEN** Léa duplique un livre carré vers le paysage
- **THEN** un nouveau livre paysage apparaît, ses pages marquées « à vérifier », le livre carré inchangé

### Requirement: Atelier adaptatif
L'atelier SHALL tenir dans le volet de l'application, du panneau le plus petit (360 × 420 px) au plein écran, par des
gabarits choisis sur la place réelle : **large** (≥ 900 px : pages à gauche, éditeur, propriétés à droite), **normal**
(600–900 px : éditeur et bande des pages en bas, propriétés en tiroir à droite ouvert par « ☰ »), **étroit** (< 600 px :
comme normal, barre du livre resserrée, actions rares dans « ⋯ ») et **bas** (< 460 px de haut : bande des pages repliée
dans « ‹ 3 / 12 › »). Un panneau bas MUST proposer **une fois** de l'agrandir (fermée par « Compris », la note revient à
la prochaine ouverture du panneau). Un bouton « Plein écran » MUST mettre l'atelier sur tout l'écran (Échap en sort
d'abord) ; le panneau reste redimensionnable. Il n'y a **pas** d'ouverture dans un onglet. À 360 px, chaque élément MUST
rester dans l'atelier. Changer de page, par n'importe quel moyen (« ‹ » « › », la bande ou la grille des pages, le
clavier, la frise des sons), MUST NOT décaler l'interface : ni le document ni le volet de l'application ne défilent en
largeur, et l'atelier reste à sa place dans le panneau comme en plein écran (un e2e le vérifie à 780 et 360 px après
plusieurs changements de page par chaque moyen).
Spec : F-059b, F-059c, F-059e, F-059d, F-054, R-18.

#### Scenario: Le panneau par défaut
- **WHEN** Léa ouvre un livre dans un panneau de 780 px de large
- **THEN** l'éditeur prend la largeur, la bande des pages est en bas, « ☰ » ouvre les propriétés en tiroir

#### Scenario: Panneau bas
- **WHEN** le panneau fait 420 px de haut
- **THEN** la bande des pages est repliée dans « ‹ 3 / 12 › » et une note propose une fois d'agrandir le panneau

#### Scenario: Avancer dans les pages sans décalage
- **WHEN** dans un panneau de 780 px (pas en plein écran), Léa avance de cinq pages par « › », puis par la bande, le
  clavier et la frise des sons
- **THEN** l'atelier ne bouge pas : son bord gauche reste au bord gauche du panneau et rien ne défile en largeur ; de
  même à 360 px

#### Scenario: Redimensionner en éditant
- **WHEN** Léa élargit le panneau de 600 à 1000 px pendant qu'elle écrit
- **THEN** le gabarit large s'installe sans perdre la page, la sélection ni le texte en cours

### Requirement: Barre du livre
La barre du livre SHALL porter : « ‹ » (retour à l'accueil), le titre (un clic le renomme) avec l'état d'enregistrement
(« Enregistré », « Enregistrement… », « Échec — Réessayer »), « ‹ 3 / 12 › » (la page parmi les pages intérieures ;
« C1 », « C4 » pour les couvertures), « Versions ▾ », « Voir le livre », « Plein écran » et « Terminer » (bouton
principal) ; en étroit, les actions rares passent dans « ⋯ ». Elle MUST être aux couleurs du panneau, hors du verre de
l'éditeur. « Voir le livre » MUST n'être que dans la barre du livre : l'éditeur ne montre pas de second bouton qui ouvre
l'aperçu. Au survol, le fond de « ‹ » et « › » MUST épouser la forme ronde de leur pastille (corrigé à la source, dans
`design/` si la pièce est partagée). Le ✕ de l'éditeur du Dessin MUST être caché dans l'atelier ; le titre de l'éditeur
MUST devenir le **bouton de la page** (« Page 3 ▾ », sans cadre ni fond autour), qui ouvre le menu de la page et ses
réglages ; il MUST rester montré sous 480 px de large (Q6-01 B, réponse de Rémi du 2026-12-16), et son menu MUST défiler
jusqu'à sa dernière entrée à toute hauteur du panneau, 420 px compris. Il MUST se placer **au-dessus de la barre
d'outils**, comme en grand format, sauf quand l'éditeur est à la fois étroit (moins de 480 px de large) et **bas**
(moins de 460 px de haut) : alors seulement il passe à droite du haut de la barre d'outils (round r2, R2-01 ; Rémi : «
uniquement lorsqu'il n'y a pas la hauteur disponible »). Ce placement MUST NOT laisser de **bande vide** : quand le
bouton est à droite, la barre d'outils prend la hauteur qu'il libère et commence en haut de l'éditeur ; si cela ne se
peut pas sans casser la mise en page du canevas, le bouton reste au-dessus de la barre (round r3, R3-01). Sur un livre
en lecture seule, « Terminer » MUST être bloqué avec sa raison.
Spec : F-059h, F-058, F-059g, F-059.

#### Scenario: Échec d'enregistrement
- **WHEN** l'écriture d'une page échoue
- **THEN** l'état dit « Échec — Réessayer » en rouge ; un clic réessaie

#### Scenario: Le bouton de la page en étroit
- **WHEN** Léa édite la page 3 dans un panneau de 360 × 420 px et ouvre « Page 3 ▾ »
- **THEN** le bouton est là, sans cadre autour, à droite du haut de la barre d'outils ; son menu s'ouvre et défile
  jusqu'à sa dernière entrée

#### Scenario: Le bouton de la page en étroit, avec de la hauteur
- **WHEN** Léa édite la page 3 dans un panneau de 360 × 620 px
- **THEN** « Page 3 ▾ » est au-dessus de la barre d'outils, comme à 780 px ; à 360 × 420, il passe à droite de son haut

#### Scenario: Aucune bande vide au-dessus de la barre d'outils
- **WHEN** Léa édite la page 3 dans un panneau de 360 × 420 px, puis de 360 × 620 px
- **THEN** dans les deux cas, aucun espace vide ne reste au-dessus de la barre d'outils : à 420 px de haut, la barre
  commence en haut de l'éditeur, « Page 3 ▾ » à sa droite (ou, si l'application l'a gardé au-dessus, la barre le suit
  sans vide)

#### Scenario: Un seul « Voir le livre »
- **WHEN** Léa ouvre une page dans l'atelier, à n'importe quelle largeur
- **THEN** « Voir le livre » n'est que dans la barre du livre (ou son « ⋯ » en étroit) ; l'éditeur n'a pas de bouton rond
  qui ouvre l'aperçu

### Requirement: Liste des pages
L'atelier SHALL montrer les pages en miniatures **groupées par planche** (la couverture seule à droite, puis 2|3, 4|5…,
la quatrième seule à gauche), le numéro sous chaque page, la page ouverte cerclée, les pastilles ♪ (un son posé) et du
contrôle d'impression (orange, rouge), la page blanche ajoutée en pointillés. Les pages MUST se réordonner une par une,
par glisser-déposer à la souris ou au stylet et au clavier par `Alt+←` / `Alt+→` ; au doigt, glisser fait défiler la
bande, et **appui long puis glisser** MUST déplacer la page (Q6-03 B, réponse de Rémi du 2026-12-16). **Échap** pendant
un glisser MUST l'annuler : la page reste à sa place et le geste ne fait rien d'autre (décision 101 f). En large, la liste
est une colonne ; en normal et étroit, une bande qui défile avec la page ouverte au centre, et « ⊞ » ouvre la grille des
pages sur tout le volet. Le menu d'une page (clic droit, `Maj+F10`, « ⋯ » ; au doigt, **seulement** « ⋯ » : l'appui long
ne l'ouvre plus) MUST offrir : Ouvrir, Dupliquer, Insérer une page avant / après (vierge ou page texte), « Faire de cette
page une page texte », Supprimer, Appliquer le fond à la planche / au livre. Supprimer une page MUST
se faire sans confirmation (elle s'annule). `PageUp` / `PageDown` changent de page.
Spec : F-052, F-053, F-055, F-065, F-066.

#### Scenario: Réordonner
- **WHEN** Léa glisse la page 5 avant la page 3 dans la grille des pages
- **THEN** l'ordre change, les numéros suivent, et la structure peut s'annuler

#### Scenario: Annuler un glisser par Échap
- **WHEN** Léa glisse la page 5 au-dessus de la page 3 puis tape Échap avant de lâcher
- **THEN** la page 5 reste à sa place, rien n'entre dans l'historique, et lâcher ensuite ne la déplace pas ; Entrée sur
  une miniature l'ouvre comme d'habitude

#### Scenario: Déplacer une page au doigt
- **WHEN** sur un écran tactile, Léa appuie longuement sur la page 5 de la bande puis la glisse avant la page 3
- **THEN** la page 5 passe avant la page 3 et la structure peut s'annuler ; aucun menu ne s'est ouvert ; le menu de la
  page s'ouvre par son « ⋯ »

#### Scenario: Le nombre de pages redevient impair
- **WHEN** Léa supprime une page d'un livre de 12 pages intérieures
- **THEN** une page blanche est ajoutée en fin de livre, signalée dans la liste ; elle part si Léa ajoute une page

### Requirement: Structure du livre
Le livre SHALL commencer par la **couverture** et finir par la **quatrième de couverture**, avec un nombre pair de pages
intérieures (impaires à droite, paires à gauche ; la page 1 face à la garde avant). Chaque page MUST avoir un nom (par
défaut « Page 3 », « Couverture »). Le livre MUST avoir ses propriétés : titre, auteur, langue, profil de marges, slug,
police et couleur de texte par défaut (un nouveau livre : Patrick Hand, 18 pt, `#222222`, 10 pt au moins), reliure,
gardes, tranche. La structure (ajout, suppression, ordre des pages, et les sons : « Poser les sons sur les pages ») MUST avoir
son propre historique d'annulation, en mémoire ; annuler un changement de structure MUST rouvrir la page qui était
ouverte avant lui.
Spec : F-061, F-065, F-066, F-067, F-053, F-088.

#### Scenario: Annuler une suppression de page
- **WHEN** Léa supprime la page 6 puis annule
- **THEN** la page 6 revient à sa place avec son contenu

### Requirement: Couvertures, tranche et gardes
D'un livre **relié**, la couverture et la quatrième SHALL habiller un **carton** plus grand que les pages : leur surface de travail MUST
couvrir la face du carton (page + 3,5 mm de débord) et les **rabats** de 15 mm, avec les repères du bord du carton, du
pli des rabats, de la **charnière** de 8 mm (« charnière : rien d'important ici ») et de la zone de sécurité. Les
propriétés de la couverture MUST régler la **tranche** (automatique : titre et auteur en texte vertical, de bas en haut
pour un livre en français, de haut en bas pour un livre en anglais, couleur du carton, largeur calculée « 7 mm pour 14
pages » = 2 × carton de 2,5 mm + max(1,5 mm, feuilles × 0,12 mm) + 0,5 mm de jeu ; ou texte et couleur choisis ; titre
réduit puis tronqué avec une alerte sous 6 mm — la géométrie par défaut ne descend jamais sous 7 mm : la règle ne joue
que pour une géométrie de couverture plus fine) et les **gardes** (auto : couleur éclaircie du fond de couverture ;
couleur ; image). L'image de fond de couverture MUST NOT se prolonger sur la tranche. D'une reliure **souple** (« Non
relié (agrafé) » et « Dos carré collé »), la couverture et la quatrième SHALL être des **pages souples** (« Reliure d'un
livre ») : leur surface de travail MUST être celle d'une page (format fini et 3 mm de fond perdu sur les quatre bords),
avec les repères d'une page (format fini, fond perdu, zone de sécurité du profil de marges, côté du pli) et sans bord du
carton, rabats ni débord ; en dos carré collé, une **charnière** de 6 mm le long du dos s'y ajoute (« charnière : rien
d'important ici », le rainage des imprimeurs). L'encart **Tranche** MUST se montrer pour un livre relié ou en dos carré
collé, jamais pour un livre agrafé (ses réglages restent dans le livre). Les faces intérieures d'une couverture souple
(2ᵉ et 3ᵉ de couverture) MUST être une **garde** (round r2b, Q7-01 A : « c'est bien une garde ») réglée comme celles du
relié (auto, couleur, image), dans le même encart **« Gardes »** (sa ligne d'aide en souple : « Imprimées au dos de la
feuille de couverture, bord à bord » ; le round r2 l'appelait « Intérieur de la couverture ») ; elle MUST couvrir
**tout le dos de la feuille de couverture, bord à bord**, fond perdu compris, sans rabat ni liseré de l'extérieur (une
image la couvre, proportions gardées).
Spec : F-061, F-062, F-062b, F-062c, F-063, F-064, F-068, F-069, F-069b, F-069c, F-069e.

#### Scenario: Une tranche trop fine
- **WHEN** la tranche d'un livre est plus fine que 6 mm (une géométrie de couverture plus fine que celle par défaut)
- **THEN** le titre de la tranche est réduit puis tronqué, et une alerte le dit

#### Scenario: La plus fine des tranches par défaut
- **WHEN** Léa crée un livre de 4 pages intérieures
- **THEN** sa tranche fait 7 mm et aucune alerte n'apparaît

#### Scenario: La couverture d'un livre non relié
- **WHEN** Léa ouvre la couverture d'un livre agrafé
- **THEN** la planche a la taille d'une page avec son fond perdu, les repères d'une page et aucun rabat ni charnière ;
  les propriétés n'ont pas d'encart « Tranche » et proposent « Gardes », imprimées au dos de la feuille, bord à bord

#### Scenario: Une garde en image sur une couverture souple
- **WHEN** Léa choisit une image pour les gardes d'un livre en dos carré collé
- **THEN** l'image couvre toute la face intérieure de la couverture et de la quatrième, jusqu'au bout du fond perdu,
  sans bande de la couleur de l'extérieur

### Requirement: Le dos d'un livre en dos carré collé
Le dos d'un livre en **dos carré collé** SHALL avoir la largeur que les imprimeurs calculent : **0,06 mm par page
intérieure + 0,6 mm** de couverture (`perfectSpineMm`, un seul bloc de constantes de `@slopesque/book` ; sources et
raisons : `.ai-docs/apps-011/work/round-r2/dos-carre-colle.md`), sans arrondi, sur la hauteur du format fini ;
l'encart Tranche MUST la dire (« 5,4 mm pour 80 pages »). Du contenu (« Titre · Auteur » en auto, ou le texte choisi)
MUST ne s'y écrire qu'**à partir de 5 mm** de dos, son corps tenu à 1,5 mm au moins de chaque bord ; **en dessous**, le
dos MUST rester **uni** (sa couleur seule : celle du fond de la couverture en auto, ou la couleur choisie), partout où il
est rendu (éditeur, PDF, textures du livre 3D), et l'encart MUST dire pourquoi : « Dos trop fin pour du texte : 4,4 mm,
il faut au moins 5 mm (≈ 74 pages). » ; les réglages du texte restent, grisés, et reprennent dès que le dos atteint
5 mm. Ce message MUST être le seul : ni pastille, ni bandeau. Le relié garde sa règle (tranche fine sous 6 mm).
Spec : F-069e, F-063, F-064, D-17.

#### Scenario: Un dos trop fin pour du texte
- **WHEN** Léa ouvre l'encart Tranche d'un livre de 64 pages en dos carré collé
- **THEN** l'encart dit « Dos trop fin pour du texte : 4,4 mm, il faut au moins 5 mm (≈ 74 pages). » et le dos est uni,
  de la couleur de la couverture

#### Scenario: Le texte revient
- **WHEN** Léa ajoute 12 pages à ce livre (76 pages, dos de 5,16 mm)
- **THEN** le titre et l'auteur s'écrivent sur le dos, sans message

### Requirement: Reliure d'un livre
Chaque livre SHALL avoir une **reliure** parmi trois : **« Relié »** (la couverture cartonnée, avec débord, rabats,
charnière et tranche : le livre d'avant, et le choix par défaut), **« Non relié (agrafé) »** (souple, comme un magazine
ou un journal, agrafé au pli : ni carton, ni débord, ni effet rigide, ni tranche ; la couverture et la quatrième se
plient comme les pages) ou **« Dos carré collé »** (round r2b, Q7-02 B : la même couverture souple, **avec un dos plat
collé** dont la largeur suit le nombre de pages : « Le dos d'un livre en dos carré collé »), avec, pour les deux
reliures souples, la **finition** de leur couverture et de leur quatrième : **« Impression »** (un léger brillant
d'impression, par défaut) ou **« Papier »** (mat, le grain du papier des pages). Le code MUST demander à
`@slopesque/book` ce qu'une reliure implique, par trois prédicats, et ne jamais comparer son genre ailleurs : `isSoft`
(couvertures souples : agrafé et dos carré collé), `isStapled` (agrafé seulement) et `hasSpine` (relié et dos carré
collé). Les noms enregistrés (livre, `.mph`, manifeste, préréglage) MUST être un seul vocabulaire, le même dans le
modèle, le serveur, le lecteur, l'application, les tests et cette spec, sans alias (décision 101 b) — le genre de la
reliure : `hardcover` (« Relié »), `stapled` (« Non relié (agrafé) »), `perfectBound` (« Dos carré collé ») ; la
famille **souple** (`isSoft` : `stapled` et `perfectBound`) n'est pas un genre ; les groupes du préréglage :
`softCover` (la couverture des deux reliures souples), `staples` (les agrafes de `stapled`), `perfectBound` (le bloc de
`perfectBound`) ; les mots de l'interface ne changent pas. La reliure MUST se choisir dans « Nouveau livre » et se changer dans Propriétés › Livre. Changer la reliure
d'un livre MUST être **un pas de l'historique de la structure** (il s'annule, sans confirmation) ; une note MUST dire ce
qui change (les repères des couvertures, la tranche ou le dos) ; les deux couvertures prennent la marque « à
vérifier » quand leur surface change (pas entre les deux reliures souples, qui ont la même ; la finition y est
gardée). Le changement MUST NOT
perdre de contenu : les documents des deux couvertures changent de taille (le carton et ses rabats ↔ une page et son
fond perdu) sans qu'aucun calque ne bouge par rapport au format fini (ce qui sort de la planche est voilé, gardé), et les
réglages de la tranche et de la géométrie du carton restent dans le livre : revenir à l'autre reliure rend exactement
le livre d'avant. La reliure suit le livre partout : une
version garde la sienne, « Dupliquer » et « Dupliquer vers un autre format » la gardent, un `.mph` la porte. La
miniature de la couverture (accueil, liste des pages, versions) MUST montrer sa face visible : pour une reliure souple,
la page de couverture au ratio du format. Un livre agrafé se plie par feuilles de 4 pages : son nombre de pages
intérieures est un **multiple de 4** pour l'imprimeur, un conseil du seul chemin d'impression (« Rapport d'impression
avant le PDF imprimeur » ; round r2b, Q7-04 A), jamais une gêne dans l'atelier.
Spec : F-040b, F-069c, F-069d, F-069e, F-065b, D-17, F-016, F-123.

#### Scenario: Passer en non relié puis annuler
- **WHEN** Léa passe un livre relié de 12 pages en « Non relié (agrafé) » dans Propriétés › Livre, puis tape `Ctrl+Z` dans la
  liste des pages
- **THEN** la couverture devient une page souple avec ses repères de page et une note dit ce qui a changé ; `Ctrl+Z` rend
  le livre relié, sa couverture, ses rabats et sa tranche tels qu'avant

#### Scenario: Un aller-retour sans perte
- **WHEN** la couverture d'un livre relié porte un titre près du bord du carton et Léa passe en non relié puis revient
  en relié
- **THEN** chaque calque de la couverture est exactement à sa place d'avant ; en non relié, ce qui dépassait la page
  était voilé, pas effacé

#### Scenario: D'agrafé à dos carré collé
- **WHEN** Léa passe un livre agrafé de 80 pages, finition « Papier », en « Dos carré collé »
- **THEN** aucun calque des couvertures ne bouge et elles ne prennent pas la marque « à vérifier » ; la finition reste
  « Papier » ; l'encart Tranche apparaît avec un dos de 5,4 mm ; `Ctrl+Z` rend le livre agrafé

#### Scenario: Les noms enregistrés
- **WHEN** Léa crée un livre « Non relié (agrafé) », finition « Papier », puis le passe en « Dos carré collé »
- **THEN** son `book.json` porte `{ "kind": "stapled", "finish": "paper" }`, puis `{ "kind": "perfectBound", "finish":
  "paper" }` ; un `book.json` qui porte un autre genre (`softcover`, `perfectbound`) ne s'ouvre pas

### Requirement: L'éditeur de page est le Dessin au profil livre
Chaque page SHALL être un document du Dessin, édité par le vrai éditeur du Dessin monté avec le profil « page de
livre » : un éditeur monté à la fois, la page au format exact du livre (format fixe donné par l'hôte, à 300 dpi, plus
3 mm de fond perdu sur les quatre bords) ; tous les outils du Dessin (Sélection, Points, Plume, Pinceau, Gomme, Formes,
Texte, Pot, Pipette, Zone floue, Main, Loupe ; effets, mixage et combinaisons) **sauf** « Toile et format », plus l'outil
**Insérer** (« Insérer une image, un sticker ou un émoji ») ; son panneau
des calques avec, dans le « ⋯ » d'un calque, une section « Livre » (« Important pour l'impression », « Mettre en fond »,
« Remplir la page ») ; l'aide adaptée au profil. Les flèches MUST déplacer de 1 mm (10 mm avec `Maj`). Ce qui dépasse la
planche MUST être voilé en édition ; tout ce qui sort du format fini est coupé au rendu écran. Les repères (format
fini, fond perdu, zone de sécurité, côté reliure ; charnière et rabats pour la couverture d'un livre relié ; charnière
de 6 mm pour celle d'un dos carré collé) MUST être peints en
édition seulement, aimantés, et jamais rendus ; « Repères d'impression » dans le menu de la grille les masque.
Spec : F-050, F-080, F-081, F-082, F-084, F-085, F-086, F-087, F-057, F-095, F-096, F-089.

#### Scenario: Pas de Toile et format
- **WHEN** Léa ouvre une page
- **THEN** la colonne d'outils n'a pas « Toile et format » ; la planche a la taille de la page plus le fond perdu

#### Scenario: Déplacer au millimètre
- **WHEN** un calque est choisi et Léa tape `Maj+→`
- **THEN** le calque se déplace de 10 mm vers la droite

#### Scenario: Repères jamais rendus
- **WHEN** Léa ouvre l'aperçu 3D d'une page dont les repères sont visibles dans l'éditeur
- **THEN** la texture de la page ne montre aucun repère, aucune poignée, aucune sélection

### Requirement: Insérer une image, un sticker ou un émoji
L'éditeur de page SHALL avoir un outil **Insérer** qui offre trois choix : **Image** (l'import d'image du Dessin),
**Sticker** et **Émoji** (les sélecteurs de stickers et d'émoji de l'application, les mêmes que dans le chat, par leurs
surfaces publiques). Un sticker ou un émoji MUST arriver **au centre de la page** en un calque, redimensionnable et
tournable comme tout calque. Une image MUST arriver au centre, **ses proportions gardées**, agrandie ou réduite pour
**couvrir la zone disponible du canevas** (la page et son fond perdu, comme « Remplir la page » ; Q7-09 A, confirmé par
Rémi), en calque ordinaire (pas en fond). Ce qui est inséré MUST être gardé dans les fichiers du livre (aucune référence
à un média du serveur) et compter dans la limite des 10 calques. Une insertion est un pas d'annulation. C'est l'outil
**partagé** de l'éditeur du Dessin (round r2b, R2B-06) : l'application Dessin a le même (« Outil Insérer », `draw-app`).
Spec : F-084, F-084b, F-085c, T-158.

#### Scenario: Un sticker au centre
- **WHEN** Léa choisit Insérer › Sticker puis un sticker du salon
- **THEN** le sticker est posé au centre de la page en un calque, et ses poignées le redimensionnent

#### Scenario: Une image qui couvre
- **WHEN** Léa insère une photo 4:3 sur une page carrée
- **THEN** la photo est centrée, ses proportions gardées, et couvre la page et son fond perdu

### Requirement: Dix calques par page
Une page SHALL compter **10 calques** au plus, comme un niveau du Dessin ; au-delà, l'ajout MUST être refusé avec le
message du Dessin. Le panneau des calques MUST compter sur 10 (« 3/10 »). Le « Mixer » du Dessin, qui fond plusieurs
calques en un seul, reste offert.
Spec : F-085c.

#### Scenario: Le onzième calque
- **WHEN** une page a 10 calques et Léa importe une image
- **THEN** rien n'est ajouté et le message du Dessin le dit

### Requirement: Aucune animation dans un livre
Un livre MUST NOT contenir d'animation, ni maintenant ni plus tard : rien n'est préparé pour. Le profil de page MUST
couper l'animation du Dessin (ni frise, ni « Faire évoluer », ni composition animée) ; un GIF ou un WebP animé importé
MUST entrer comme sa première image ; un calque animé ou une composition **collés** depuis le Dessin MUST être figés à
leur première image.
Spec : F-083.

#### Scenario: Coller un calque animé
- **WHEN** Léa copie dans Dessin un calque qui évolue et le colle sur une page
- **THEN** la page reçoit un calque fixe, à la pose de la première image ; aucune frise n'apparaît

#### Scenario: Importer un GIF
- **WHEN** Léa dépose un GIF animé sur une page
- **THEN** il devient un calque image de sa première image

### Requirement: Fond de page
Chaque page SHALL avoir un fond de **couleur** (le sélecteur de couleur de la bibliothèque, avec la palette du livre,
une palette par défaut pour enfants et la saisie hexadécimale) ou une **image de fond** : un calque image **épinglé en
bas** (rien ne passe dessous, verrouillable, déplacé, tourné et redimensionné comme les autres). « Remplir la page » MUST
couvrir le format fini et le fond perdu. « Appliquer à la planche » et « Appliquer à tout le livre » MUST copier le fond.
Le fond de la couverture et de la quatrième règle celui du carton. L'image de fond MUST offrir la même **correction en un
bouton** qu'un calque image, par le même code (les corrections du contrôle d'impression, comme « Étendre jusqu'au fond
perdu » ou « Réduire l'image » ; Q7-10 A, confirmé par Rémi).
Spec : F-060, F-090, F-091, F-092, F-093, F-097.

#### Scenario: Un fond pour tout le livre
- **WHEN** Léa choisit un bleu ciel pour la page 2 puis « Appliquer à tout le livre »
- **THEN** toutes les pages intérieures prennent ce fond

#### Scenario: Corriger l'image de fond
- **WHEN** l'image de fond de la page 4 n'atteint pas le fond perdu du bord extérieur
- **THEN** l'onglet Page propose la même correction en un bouton que pour un calque image ; un clic l'applique, et
  l'image reste le fond, en bas de la pile

#### Scenario: Rien sous le fond
- **WHEN** Léa essaie de glisser un calque sous l'image de fond
- **THEN** il reste juste au-dessus ; l'image de fond reste en bas

### Requirement: Calque texte riche et modèle « page texte »
Un calque texte du Dessin SHALL avoir deux modes : **simple** (le texte du Dessin) et **riche** (un calque `rich` : une
boîte de texte mis en forme). Passer en riche MUST convertir sans perte (un paragraphe par ligne, police, taille et
couleur gardées, sa transparence comprise, comme au retour en simple) ; revenir en simple MUST demander confirmation si le texte a plusieurs styles. Le modèle **« Page texte
»** (à l'ajout d'une page, ou « Faire de cette page une page texte » dans le menu et les réglages d'une page) MUST poser
un calque `rich` « zone principale » aux marges (étroite, normale, large, selon le profil ; plus de marge côté reliure,
qui change de côté entre gauche et droite), important pour l'impression, verrouillé en place, et ouvrir directement le
mode texte riche ; « Ajuster la zone aux marges », dans le menu d'une page texte (« ⋯ », clic droit, `Maj+F10`) et
ses réglages (onglet Page), MUST la replacer aux marges du livre, à sa taille (étroite, normale, large) gardée, en un pas
de l'historique de la page (décision 94, Q9-05 A). Sur une page qui a déjà des calques, « Faire de cette page
une page texte » MUST **ajouter** la zone principale **sans retirer ni changer** aucun calque : la zone se pose aux
marges, **sous les calques existants**, juste au-dessus du fond (le calque épinglé en bas ; tout en bas s'il n'y en a
pas) : le dessin reste par-dessus le texte (round r2b, Q7-07 B ; au round r1, elle se posait au-dessus), dans la limite
des 10 calques (au-delà, le message du Dessin) ; un seul pas d'annulation. Une zone recouverte par un dessin MUST rester
atteignable par le panneau des calques (la choisir, puis l'ouvrir en mode texte riche) ; le clic sur le canevas prend
toujours le calque du dessus. La boîte d'un calque `rich` MUST se manipuler comme une **zone** : ses
poignées changent la boîte, le texte se replie, sa taille reste celle choisie. Changer le profil de marges MUST proposer
d'ajuster les zones principales (page par page ou tout le livre) sans les déplacer d'office.
Spec : F-070, F-071, F-071c, F-075, F-077b, F-042b, F-089.

#### Scenario: Ajuster la zone d'une page
- **WHEN** la zone principale de la page texte 4 a été déplacée hors des marges et Léa choisit « Ajuster la zone aux
  marges » dans le « ⋯ » de la page (ou dans l'onglet Page de ses réglages)
- **THEN** la zone revient aux marges du livre ; Ctrl+Z dans la page la remet où elle était ; une page qui n'est pas une
  page texte n'offre pas l'action

#### Scenario: Ajouter une page texte
- **WHEN** Léa insère une « page texte » après la page 4
- **THEN** la nouvelle page a une zone de texte aux marges et le mode texte riche s'ouvre, le curseur dans la zone

#### Scenario: Une page dessinée devient une page texte
- **WHEN** la page 6 porte un fond et trois calques dessinés, et Léa choisit « Faire de cette page une page texte »
- **THEN** la zone de texte s'ajoute aux marges, juste au-dessus du fond et sous les trois calques, qui restent tels
  quels et par-dessus le texte ; le mode texte riche s'ouvre ; un Annuler retire la zone seule

#### Scenario: Reprendre un texte sous un dessin
- **WHEN** Léa a fermé le mode texte riche de cette page et veut corriger le texte, recouvert en partie par un dessin
- **THEN** elle choisit la zone principale dans le panneau des calques et l'ouvre en mode texte riche ; un clic sur le
  dessin, lui, choisit le dessin

#### Scenario: Agrandir la boîte
- **WHEN** Léa élargit la boîte d'un calque `rich` par sa poignée
- **THEN** le texte se replie sur la nouvelle largeur, sans changer de taille

### Requirement: Mode texte riche, un niveau comme une composition
Écrire dans un calque `rich` SHALL se faire en **descendant d'un niveau**, comme dans une composition du Dessin : le
calque choisi montre « Écrire » dans la barre d'options (un double clic ou Entrée font de même) ; le fil **« ‹ Page 3 ›
Texte »** et **« ✓ Terminé »** apparaissent en haut à gauche. Dans ce niveau, l'interface du **Texte riche** MUST
remplacer celle du Dessin : la colonne d'outils, la barre d'options, les couleurs et le panneau des calques du Dessin
s'effacent ; la barre du Texte riche est rangée **comme dans l'application Texte riche** (barre verticale à gauche de la
page, mêmes groupes dans le même ordre), les styles du livre rangés dans ces groupes et l'**alignement vertical** de la
boîte (haut, milieu, bas) **à côté de l'alignement horizontal**, présenté de la même façon (round r3, R3-02 : la barre
d'options du calque choisi, au niveau de la page, ne porte plus le seul alignement vertical ; un accès rapide aux deux
alignements n'y vient que s'il reste propre). Le texte
MUST s'écrire sur la page, dans la boîte du calque, au zoom de l'éditeur ; le reste de la page reste visible mais ne se
choisit plus. Du Dessin ne restent que la vue (zoom, déplacement), le bouton de ton (« Ton de l'éditeur de page ») et
les boutons Annuler / Rétablir de la page. Échap, « Terminé » ou un clic hors de la boîte MUST remonter au niveau de la
page, où toute la séance compte pour **un** pas d'annulation. Revenue au niveau de la page, Léa MUST pouvoir poser les
éléments du Dessin **par-dessus** le calque `rich`. À 360 px et en panneau bas, la barre MUST replier ses groupes dans «
⋯ », comme dans l'application Texte riche ; ce menu MUST défiler jusqu'à sa dernière entrée, et « Taille » (comme les
autres réglages qui y passent) y ouvre un sous-menu (richtext-app, « Le menu Plus d'outils et ses réglages »).
Spec : F-071b, F-051, F-074, T-158c.

#### Scenario: Entrer et sortir
- **WHEN** Léa double-clique la zone de texte de la page 3, écrit deux phrases puis clique « Terminé »
- **THEN** pendant l'écriture le fil dit « ‹ Page 3 › Texte » et seule la barre du Texte riche est visible ; après
  « Terminé », les outils du Dessin reviennent et un seul Annuler retire les deux phrases

#### Scenario: Un sticker par-dessus le texte
- **WHEN** au niveau de la page, Léa pose une image sur la zone de texte
- **THEN** l'image est au-dessus du texte, qui ne l'évite pas ; l'ordre se change dans le panneau des calques

#### Scenario: Étroit
- **WHEN** Léa écrit dans un panneau de 360 px
- **THEN** la barre du Texte riche replie ses groupes dans « ⋯ » et la boîte reste entière à l'écran

#### Scenario: Les deux alignements ensemble
- **WHEN** Léa ouvre la zone de texte de la page 3 en écriture et veut centrer son texte dans la hauteur de la boîte
- **THEN** l'alignement vertical est à côté de l'alignement horizontal, dans les outils d'écriture, de la même forme ;
  revenue au niveau de la page, la barre du calque choisi ne montre plus un alignement vertical seul

### Requirement: Ton de l'éditeur de page
L'éditeur de page SHALL avoir un **ton** (sombre ou givré, ceux du Dessin) que Léa change par le **bouton de ton** du
Dessin, montré dans l'atelier comme dans l'application Dessin. Le mode texte riche (la boîte et la barre du Texte riche)
MUST toujours montrer le **même ton** que le Dessin, et un changement fait depuis l'un MUST valoir pour l'autre, dans les
deux sens ; l'hôte tient ce ton et le donne aux deux éditeurs. Le ton vaut pour l'interface du canevas (l'éditeur :
dessin et texte riche), pas pour la barre du livre, qui garde le thème de Slopesque (Q7-06 A, confirmé par Rémi) ; la
page reste sur son vrai fond. Le ton est une préférence de l'appareil, **la même** que celle de l'application Dessin et
de l'application Texte riche (sombre par défaut) : un changement fait dans l'une vaut pour les autres (round r2). Dans le
ton **givré**, le texte et les icônes de toutes les surfaces de l'éditeur (outils, barres, panneaux, menu de titre,
barre du Texte riche, son « ⋯ » et ses sous-menus, sélecteurs de l'outil Insérer) MUST être **sombres** ; dans le ton
**sombre**, **clairs** — quel que soit le thème de Slopesque, avec un contraste d'au moins 4,5:1 pour un texte et 3:1
pour une icône (« Le contenu du verre suit son ton », ui-library ; R2-02).
Spec : F-059f, F-059i, F-051, T-158, T-158c.

#### Scenario: Le même ton en écrivant
- **WHEN** l'éditeur de la page 3 est givré et Léa entre dans sa zone de texte
- **THEN** la barre du Texte riche et la boîte sont givrées aussi ; jamais une barre claire sur un Dessin sombre

#### Scenario: Le givré dans une application sombre
- **WHEN** Slopesque est en thème sombre et l'éditeur de la page 3 est givré ; Léa ouvre « Page 3 ▾ », puis Insérer ›
  Émoji, puis écrit dans la zone de texte et ouvre « ⋯ » › « Taille »
- **THEN** partout le verre est clair et le texte et les icônes sont sombres ; en ton sombre et Slopesque en thème
  clair, l'inverse

#### Scenario: Changer de ton depuis le texte
- **WHEN** en mode texte riche, Léa passe au ton sombre puis clique « Terminé »
- **THEN** les outils du Dessin reviennent dans le ton sombre ; la barre du livre n'a pas changé

### Requirement: Annuler et rétablir contextuels, aucun outil en double
Le mode texte riche MUST NOT montrer d'outil en double : la barre du Texte riche de l'atelier n'a **ni Annuler ni
Rétablir** (ni dans « Plus d'outils »). Les boutons Annuler / Rétablir de la page et `Ctrl+Z` / `Ctrl+Maj+Z` SHALL agir
sur le **texte** en mode texte riche et sur les **calques** au niveau de la page. De même, pour tout outil que les deux
éditeurs ont en double, seul celui du niveau ouvert est montré : en mode texte riche, « Insérer › Image » met l'image
dans le texte et l'import d'image du Dessin n'y est pas. Chaque page a son historique (50 pas) ; MPH garde celui des 10
dernières pages visitées et les 10 derniers pas de chaque page avec elle.
Spec : F-071e, F-088, F-055, T-158c.

#### Scenario: Annuler une frappe
- **WHEN** en mode texte riche, Léa met un mot en gras puis tape `Ctrl+Z`
- **THEN** le gras est retiré ; les calques de la page ne changent pas

#### Scenario: Annuler au niveau de la page
- **WHEN** après « Terminé », Léa clique Annuler
- **THEN** toute la séance d'écriture est annulée d'un coup

#### Scenario: Revenir sur une page
- **WHEN** Léa modifie la page 2, va à la page 9, puis revient à la page 2 et clique Annuler
- **THEN** la dernière modification de la page 2 est annulée

### Requirement: Texte d'un livre
Le texte d'un calque `rich` SHALL offrir : paragraphes, deux niveaux de titre, gras, italique, souligné, barré,
**couleur du texte** (palette du livre et libre), **surlignage**, alignement à gauche, centré, à droite et **justifié**,
**taille** (échelle en points), **police**, **interligne**, listes, citation, séparateur, saut de ligne, images dans le
texte et **alignement vertical** de la boîte (haut, centre, bas), dans ces bornes : 20 images au plus, tailles de 4 à
400 pt, interligne de 0,8 à 3. « Police » vient juste après « Style du paragraphe » ; dans un volet bas, « Taille » et
« Interligne » passent dans « Plus d'outils ». Il MUST NOT offrir : mentions, emoji du salon (l'emoji Unicode tapé
reste ; aucune suggestion ne s'ouvre après `:`), GIF, stickers du salon, cases à cocher, code, tableaux, liens, titre de
document, « Envoyer », ni la limite de 10 000 caractères du chat. Le collage MUST garder la structure (paragraphes,
gras, italique) et retirer ce que le livre n'a pas ; une image collée entre dans le texte.
Spec : F-072, F-072b, F-076, F-078.

#### Scenario: Coller depuis un site
- **WHEN** Léa colle un passage qui contient un tableau, un lien et du gras
- **THEN** le texte et le gras entrent ; le tableau devient du texte et le lien du texte simple

#### Scenario: Pas de mention
- **WHEN** Léa tape « @Hugo » dans une page
- **THEN** aucune suggestion de mention ne s'ouvre ; « @Hugo » reste du texte

### Requirement: Images dans le texte et images calques
Une image SHALL pouvoir entrer **dans le texte** (un bloc du Texte riche, tailles ⅓, ⅔ ou pleine largeur, aligné ; le
texte s'adapte) ou **en calque** par-dessus (« sticker » : placé librement, le texte ne l'évite pas). Une image du texte
MUST être une image du livre, gardée sur l'appareil par son empreinte (compressée comme dans le Dessin), jamais envoyée
au serveur par l'écriture. Déposer une image sur une boîte en mode texte riche MUST la mettre dans le texte ; ailleurs
sur la page, en calque.
Spec : F-073, F-074, F-079, T-131.

#### Scenario: Déposer sur la page
- **WHEN** au niveau de la page, Léa dépose une photo hors de la zone de texte
- **THEN** la photo devient un calque image ; aucun envoi au serveur n'a lieu

### Requirement: Ajustement automatique du texte
Quand le texte dépasse sa boîte, sa taille SHALL être réduite (toutes les tailles du bloc dans la même proportion)
jusqu'à ce qu'il tienne ; la taille choisie reste la taille demandée et MUST remonter quand on retire du texte. Les
images placées dans le texte gardent leur taille : une grande image peut pousser le texte jusqu'à sa taille minimale
(Q6-02 A, confirmé par Rémi le 2026-12-16). Pendant l'écriture, une note MUST dire « Taille réduite à 82 % pour
tenir ». Cette note MUST être lisible quelle que soit la boîte : sous la boîte, centrée sur elle, plus large que le
calque quand il est étroit, tenue dans la vue du canevas et reliée au calque ; elle MUST porter **« Accepter la taille
réduite »**, qui fixe les tailles demandées aux tailles ajustées (arrondies au demi-point inférieur, l'ajustement remis
à 100 %), en un pas d'annulation, et la note disparaît (round r3, R3-05). La même règle et la même note valent pour une
zone de texte simple (draw-app, « Zone de texte de l'outil Texte »). Sous **10 pt**, le texte continue de rétrécir mais
une alerte MUST dire « Texte trop petit pour un jeune lecteur » et la page prend une pastille orange ; accepter la taille
réduite ne retire pas cette alerte. Le résultat MUST être le même dans l'éditeur et dans tous les rendus.
Spec : F-077, F-077c, T-157.

#### Scenario: Trop de texte
- **WHEN** Léa colle un long paragraphe dans une petite zone
- **THEN** le texte rétrécit pour tenir, la note dit le pourcentage ; sous 10 pt, l'alerte apparaît

#### Scenario: La taille remonte
- **WHEN** Léa retire la moitié du texte
- **THEN** la taille remonte jusqu'à celle qu'elle avait choisie

#### Scenario: Une note lisible sous une boîte étroite
- **WHEN** une boîte de 3 cm de large, à l'écran 90 px, rétrécit son texte à 82 %
- **THEN** la note « Taille réduite à 82 % pour tenir » se lit entière sous la boîte, plus large qu'elle, sans sortir de
  la vue du canevas

#### Scenario: Accepter la taille réduite
- **WHEN** un texte demandé à 24 pt est ajusté à 82 % et Léa clique « Accepter la taille réduite »
- **THEN** le texte est à 19,5 pt, l'ajustement à 100 %, la note a disparu ; Annuler rend 24 pt et la note

### Requirement: Image d'un calque texte riche
Au repos (hors du mode texte riche), un calque `rich` SHALL être montré par une **image calculée par l'hôte** à la taille
de la boîte et à 300 dpi, refaite à chaque fin d'écriture, conversion ou redimensionnement, à partir du même rendu que
l'écriture (mêmes styles, polices et images prêtes avant la capture) : ce que l'on voit en écrivant MUST être ce que
l'on obtient dans le livre. Le calcul de l'image et l'écriture MUST compter pour le même pas d'annulation. Une image
calculée MUST NOT teinter le canevas (Chrome et Firefox).
Spec : D-13, T-151, T-159, F-071.

#### Scenario: Même rendu
- **WHEN** Léa écrit un titre en Fredoka bleu, centré, puis clique « Terminé »
- **THEN** la page au repos et sa texture dans l'aperçu 3D montrent le même titre, à la même place, de la même taille

### Requirement: Polices du livre
Le texte d'un livre SHALL pouvoir employer les polices fournies (les 10 du Dessin et Andika, Atkinson Hyperlegible,
Lexend, Nunito, Baloo 2, Playpen Sans, chargées à la demande) et des **polices importées** (`.woff2`, `.ttf`, `.otf`),
gardées avec le livre et voyageant dans le `.mph`, nommées par le nom de leur fichier, en graisse 400 ; à l'import, une
note MUST dire que la licence de la police est à la charge de l'auteur. Aucune police système ni distante.
Spec : T-160, T-161, F-072.

#### Scenario: Importer une police
- **WHEN** Léa importe un fichier `.woff2` puis le choisit pour un titre
- **THEN** le titre s'affiche dans cette police ; un ami qui importe le `.mph` la retrouve

### Requirement: Contrôle d'impression
Chaque page SHALL être contrôlée pour l'impression, sans jamais bloquer l'écran, l'EPUB ni la publication : (a) un texte
(toujours important) ou un calque marqué « important » (pas par défaut pour les images) qui entre dans la zone de
sécurité, une alerte rouge ; (b) un élément qui touche le bord haut, bas ou extérieur sans aller jusqu'au bout du fond
perdu (jamais le côté reliure, qui n'a pas de fond perdu à l'impression) ; (c) une image sous 300 dpi à sa taille
d'impression (forte sous 200 dpi) ; (d) un élément dans la charnière d'une couverture d'un livre **relié** (8 mm) ou
en **dos carré collé** (6 mm), que la correction rentre dans la zone de sécurité ; (e) un trait de moins de 0,25 pt.
D'une reliure **souple**, la couverture et la quatrième MUST être contrôlées comme des pages ((a), (b), (c), (e), et
(d) en dos carré collé seulement). Le livre MUST avoir des **lignes à lui**, des conseils pour l'imprimeur : agrafé, un
nombre de pages intérieures qui n'est pas un **multiple de 4** (« Un livre agrafé se plie par feuilles de 4 pages : il
en manque 2. », avec la correction **« Ajouter 2 pages »**, deux pages blanches ajoutées à la fin, un pas de
l'historique de la structure ; Q7-04 A) et, au-delà de **64** pages intérieures, un livre trop épais pour être agrafé
(« Un imprimeur proposera plutôt un dos carré collé. », avec **« Passer en dos carré collé »**, la finition gardée, un
pas de l'historique de la structure ; Q7-02 B) ; en dos carré collé, moins de **32** pages intérieures (« Trop peu de
pages pour un dos carré collé : 24 pages, il en faut au moins 32. », sans correction). Ces lignes MUST ne se voir que
dans le **chemin d'impression** — le rapport avant le PDF imprimeur et avant le PDF couverture —, ignorables, jamais
bloquantes, et MUST NOT déranger l'édition : ni pastille, ni bandeau, ni ligne dans Propriétés › Livre (round r2b,
Q7-04 A : « ce warning n'est cohérent que si on souhaite imprimer ce livre » ; le round r2 les montrait aussi sous la
reliure). La liste des pages MUST montrer une pastille (orange, rouge) pour les contrôles des pages ;
l'onglet Impression (round r3 ; l'onglet Page jusque-là) MUST dire chaque risque en une phrase avec sa correction (« Étendre jusqu'au fond perdu », « Rentrer dans
la zone de sécurité », « Réduire l'image ») ; choisir une alerte choisit l'élément. Les alertes **contrôlées** (« Alertes
contrôlées ») restent listées mais MUST NOT compter dans la pastille de leur page ni dans « N pages à vérifier ». Un
livre en profil Écran MUST
rappeler, avant le PDF imprimeur, que ses marges sont réduites.
Spec : F-097, F-097b, F-097e, F-098, F-095, F-065b.

#### Scenario: Une image trop petite
- **WHEN** Léa agrandit une image de 800 px sur toute une page de 21,6 cm
- **THEN** la page prend une pastille rouge ; l'alerte dit la résolution et propose « Réduire l'image »

#### Scenario: Un livre agrafé de 14 pages
- **WHEN** un livre agrafé a 14 pages intérieures et Léa l'édite
- **THEN** ni la liste des pages, ni Propriétés › Livre, ni l'atelier ne parlent des pages par 4
- **WHEN** Léa choisit le PDF imprimeur
- **THEN** le rapport dit qu'il manque 2 pages pour un livre agrafé ; « Ajouter 2 pages » en ajoute deux blanches à la
  fin et la ligne disparaît ; Annuler les retire ; Léa peut aussi fabriquer le PDF sans rien changer

#### Scenario: Un livre agrafé trop épais
- **WHEN** le rapport d'impression d'un livre agrafé de 80 pages dit qu'il est trop épais et Léa clique « Passer en dos
  carré collé »
- **THEN** le livre passe en dos carré collé, la finition gardée, la ligne disparaît ; Annuler rend le livre agrafé

#### Scenario: Un dos carré collé trop mince
- **WHEN** Léa choisit le PDF couverture d'un livre de 24 pages en dos carré collé
- **THEN** le rapport dit qu'il faut au moins 32 pages pour un dos carré collé ; rien n'est bloqué

#### Scenario: Pas de charnière sans carton
- **WHEN** un calque de la couverture d'un livre agrafé est à 4 mm du côté du pli
- **THEN** aucune alerte de charnière ; l'alerte de zone de sécurité du côté reliure s'applique, comme sur une page

#### Scenario: La charnière d'un dos carré collé
- **WHEN** un titre de la couverture d'un livre en dos carré collé est à 4 mm du dos
- **THEN** l'alerte de charnière le dit (6 mm), avec la correction qui le rentre dans la zone de sécurité

#### Scenario: Une limite exacte
- **WHEN** un texte important est à 10 mm du bord en profil Impression
- **THEN** aucune alerte ; à 9,9 mm, l'alerte de zone de sécurité apparaît

### Requirement: Vérifier une page et l'onglet Impression
L'onglet **Impression** des propriétés SHALL lister les alertes d'impression en cours, avec leurs corrections et
« Repères d'impression », filtrées par **« Cette page »** (par défaut) ou **« Tout le livre »** ; « Tout le livre » MUST
montrer d'abord les lignes du livre (multiple de 4, trop épais, trop mince), puis les alertes de chaque page sous son
nom, calculées depuis les pages enregistrées (un état « Vérification des pages… » tant que le calcul d'un gros livre
dure) ; une page qui ne se relit pas MUST NOT compter comme sans alerte : « Tout le livre » le dit (« 1 page n'a pas pu
être contrôlée. ») et ne dit pas « Rien à signaler » ; choisir une alerte d'une autre page MUST aller sur cette page et choisir son élément. Le « ⋯ » d'une page (bande,
grille, bouton de la page) MUST offrir **« Vérifier »** quand la page a au moins une alerte non contrôlée : il ouvre les
propriétés (colonne ou tiroir) sur l'onglet Impression filtré sur la page. Les lignes du livre MUST rester hors de
l'édition (ni pastille, ni bandeau : Q7-04) : elles ne se voient que dans « Tout le livre » de l'onglet Impression et dans
le rapport avant les PDF (round r3, R3-06 ; Rémi : « un onglet dédié qui peut rester impression »).
Spec : F-097d, F-097, F-054.

#### Scenario: Vérifier depuis le menu de la page
- **WHEN** la page 5 a une alerte rouge et Léa choisit « Vérifier » dans son « ⋯ »
- **THEN** les propriétés s'ouvrent sur l'onglet Impression, filtré sur « Cette page », l'alerte de la page 5 listée avec
  sa correction

#### Scenario: Tout le livre
- **WHEN** dans l'onglet Impression, Léa passe à « Tout le livre » sur un livre agrafé de 14 pages dont les pages 2 et 7
  ont des alertes, puis choisit l'alerte de la page 7
- **THEN** la ligne « il en manque 2 » du livre est en tête, puis les alertes des pages 2 et 7 sous leur nom ; le choix
  ouvre la page 7 et choisit l'élément en faute

#### Scenario: Une page qui ne se relit pas
- **WHEN** dans « Tout le livre », la page 6 ne peut pas être relue (lecture vide ou en erreur)
- **THEN** une note dit « 1 page n'a pas pu être contrôlée. » ; « Rien à signaler pour l'impression. » n'apparaît pas ;
  les autres pages sont contrôlées et listées ; si le rapport entier échoue, toutes les pages sont dites non contrôlées

#### Scenario: Pas de « Vérifier » sans alerte à vérifier
- **WHEN** une page n'a aucune alerte, ou seulement des alertes contrôlées
- **THEN** son « ⋯ » n'offre pas « Vérifier »

### Requirement: Alertes contrôlées
Chaque alerte listée (onglet Impression, rapport avant les PDF), d'une page ou du livre, SHALL avoir, à côté de sa
correction, une bascule **« Contrôler » / « Contrôlé »** : contrôlée, l'alerte reste listée, marquée « Contrôlé » avec une
teinte légère, mais MUST NOT compter dans la pastille de sa page, dans « N pages à vérifier » ni pour « Vérifier » ; un
nouveau clic la rend. C'est **l'alerte** qui est contrôlée, pas sa règle : sa clé dit sa règle, son calque et ce qu'elle
mesure (arrondi), si bien qu'une alerte dont le défaut **change** MUST revenir non contrôlée, et qu'une alerte corrigée
disparaît. Les alertes contrôlées MUST être gardées avec le livre (`.mph` compris : celles d'une page dans la page,
celles du livre dans le livre), oubliées avec leur calque ; contrôler et rendre sont un pas de l'historique de la
structure (round r3, R3-07 ; Rémi : « afin qu'un warning non contournable par choix ne bloque pas le livre avec un
message constant de warning »).
Spec : F-097e, F-097, F-098.

#### Scenario: Contrôler une alerte
- **WHEN** la page 4 a une image à 240 ppp et Léa clique « Contrôler » sur son alerte
- **THEN** le bouton dit « Contrôlé », la ligne prend une teinte légère et reste listée ; la page 4 perd sa pastille et
  son « ⋯ » n'offre plus « Vérifier »

#### Scenario: Rendre une alerte
- **WHEN** Léa clique « Contrôlé » sur cette alerte
- **THEN** elle redevient « Contrôler » et la pastille revient sur la page 4

#### Scenario: Le défaut change
- **WHEN** l'alerte de l'image à 240 ppp est contrôlée, puis Léa agrandit l'image jusqu'à 180 ppp
- **THEN** une alerte non contrôlée (rouge) revient pour cette image

#### Scenario: Gardé avec le livre
- **WHEN** Léa contrôle deux alertes, exporte le `.mph` et l'importe sur un autre appareil
- **THEN** les deux alertes y sont contrôlées

#### Scenario: Une ligne du livre
- **WHEN** Léa contrôle la ligne « Trop peu de pages pour un dos carré collé » d'un livre de 24 pages, puis ajoute deux
  pages
- **THEN** à 24 pages la ligne était « Contrôlé » ; à 26 pages, elle revient non contrôlée

### Requirement: Propriétés de la page, du livre et des sons
Les propriétés SHALL avoir quatre onglets **Page · Livre · Sons · Impression** (round r3, R3-06 ; trois avant). *Page* :
nom, fond, sons de la page, une ligne « Impression : N alertes à vérifier » qui ouvre l'onglet Impression (rien quand
il n'y en a pas), puis l'élément choisi (position et taille en mm, rotation, opacité, verrouillage, ordre, « Important pour
l'impression »), appliqués par la poignée de l'éditeur. *Livre* : titre, auteur, langue, marges, **reliure** (une des
trois, et la finition des deux souples ; sans ligne d'impression sous elle : « Contrôle d'impression »), police et
couleur par défaut, gardes (au dos de la feuille de couverture, bord à bord, en souple), tranche (relié et dos carré
collé). *Sons* : la liste et la frise des sons. *Impression* : le contrôle d'impression (« Vérifier une page et
l'onglet Impression »). En large, une colonne à droite ; en normal et étroit, un tiroir à droite fermé par Échap ou ✕.
Spec : F-054, F-067, F-097d.

#### Scenario: Placer au millimètre
- **WHEN** Léa saisit 20 mm dans la position X de l'élément choisi
- **THEN** l'élément se place à 20 mm du bord gauche de la page, et ce pas s'annule comme un geste de l'éditeur

### Requirement: Enregistrement et versions
L'atelier SHALL enregistrer automatiquement 1 s après la dernière modification et quand le panneau se cache ou se
décharge, une page à la fois. « Versions ▾ » MUST offrir « Enregistrer une version… » (nom facultatif, aussi `Ctrl+S`),
les 5 dernières et « Toutes les versions… » ; une version est aussi créée à chaque export et à chaque publication
(« Publié le 14 déc. »). La fenêtre des versions MUST montrer pour chacune sa miniature, son nom, sa date et son
origine, et offrir « Restaurer » (qui enregistre d'abord l'état courant), « Ouvrir en lecture » (dans l'aperçu 3D, sans
restaurer ; l'aperçu fermé, la fenêtre des versions se rouvre) et « Supprimer ». Une version ne recopie ni les images ni
les pages inchangées. Une version garde la reliure du livre : la restaurer rend aussi sa reliure.
Spec : F-120, F-121, F-122, F-123, F-124.

#### Scenario: Restaurer une version
- **WHEN** Léa restaure la version « Avant les couleurs »
- **THEN** une version de l'état courant est d'abord créée, puis le livre redevient celui de la version

#### Scenario: Le panneau se cache
- **WHEN** Léa ferme le panneau une demi-seconde après un trait de pinceau
- **THEN** le trait est enregistré

### Requirement: Gros livres
Un livre SHALL pouvoir avoir autant de pages qu'on veut sans ralentir l'atelier : ouvrir un livre MUST montrer l'atelier
**aussitôt** (squelette et miniatures d'abord, la page ouverte et sa voisine de planche ensuite) ; les autres pages se
chargent à la demande et en tâche de fond (les planches voisines d'abord) ; aucun geste n'est bloqué par un chargement
(une page pas encore chargée montre sa miniature et un indicateur discret) ; les pages éloignées et non modifiées sont
déchargées, leurs miniatures restent ; l'historique gardé en mémoire est borné en octets (avec la page : 10 pas dans 16
Mo). Au-delà de 48 pages, un bandeau informe que l'export et le premier chargement du livre publié seront plus longs
(fermé par « Compris », il revient à la prochaine ouverture du panneau).
Spec : F-046, F-047, F-048, F-049b.

#### Scenario: Un livre de 120 pages
- **WHEN** Léa ouvre un livre de 120 pages
- **THEN** l'atelier répond en moins d'une seconde et la navigation de page ne gèle jamais plus de 100 ms

### Requirement: Voir le livre
« Voir le livre » SHALL montrer le livre en 3D avec le vrai moteur sur **tout le volet** de l'application (tout l'écran
en plein écran), ouvert sur la planche de la page éditée. Il s'ouvre et se ferme par `Ctrl+Entrée` partout, par `Tab`
**seulement** quand le focus est sur la page (jamais dans un champ, sur un bouton ou dans un texte) et par le bouton. Le
passage MUST être instantané (le moteur reste chargé, rendu en pause, textures calculées en fond pendant l'édition et
gardées ; livre visible en moins de 300 ms pour 24 pages, une page dont la texture n'est pas prête montrée d'abord par
sa miniature, la planche visible d'abord) ; Échap ferme l'aperçu avant le panneau, aussi pendant qu'il se charge ou
après un échec de chargement. Toutes les interactions du lecteur y
marchent, plus « Éditer cette page » qui revient à l'atelier sur la page visée ; fermer l'aperçu revient sur la page
affichée. Une page modifiée MUST être re-rendue seule, en tâche de fond, au plus toutes les 500 ms, en basse définition
d'abord. Sans WebGL : « La 3D n'est pas disponible ici : lecture en pages simples. », sans son. Un moteur 3D qui ne se
charge pas MUST mettre une erreur **à la place de l'aperçu seulement** (l'atelier, « Terminer » et l'accueil restent),
avec « Réessayer », qui le charge de nouveau (décision 95, Q9-06 B).
Spec : F-101, F-102, F-103, F-103b, F-162, F-178.

#### Scenario: Aller-retour
- **WHEN** Léa édite la page 7, tape `Ctrl+Entrée`, tourne deux pages et clique « Éditer cette page »
- **THEN** l'aperçu s'ouvre sur la planche 6-7, puis l'atelier rouvre la page 9

#### Scenario: Tab dans un champ
- **WHEN** le focus est dans le champ du nom de la page et Léa tape `Tab`
- **THEN** le focus passe au champ suivant ; l'aperçu ne s'ouvre pas

#### Scenario: Le moteur ne se charge pas
- **WHEN** Léa ouvre « Voir le livre » et que le moteur 3D ne se charge pas
- **THEN** l'aperçu dit qu'il n'a pas pu se charger, avec « Réessayer » ; l'atelier reste ouvert derrière ; Échap ferme
  l'aperçu, pas le panneau ; « Réessayer » le charge de nouveau et le livre s'affiche

### Requirement: Page de réglage du rendu
Le développement SHALL avoir une page `?book-lab` (dans `pnpm dev` et le kit seulement, **absente de l'extension**) :
réglages en direct de tout le rendu 3D (lumières, matériaux, post-process, courbure, caméra, arrivée, fonds), un livre
d'exemple (carré, portrait, paysage, chacun dans les trois reliures) ou un `.mph` choisi par fichier, une bascule de la
**reliure** (relié, agrafé, dos carré collé ; les agrafes visibles en agrafé) et de la **finition** de la couverture
souple, des **préréglages** JSON (le préréglage par
défaut versionné dans le dépôt, une surcharge par livre gardée dans le projet, « Copier le JSON »), des aides de débogage
(images/s, mémoire GPU estimée, fil de fer, axe du pli, point d'accroche) et des scénarios rejouables pour les preuves et
l'e2e. Elle a servi à la porte de validation du rendu (G1, fermée au round r9 : le préréglage par défaut est celui de
la V1, décision 120) et reste pour affiner le rendu plus tard. Le Lab MUST rester au développement : ni dans
l'extension publiée, ni dans l'image du serveur ni sur l'hôte des livres, ni dans le lecteur d'un livre publié ou
téléchargé ; une vérification des constructions MUST échouer si son code ou son entrée s'y trouve.
Spec : F-100, F-104, F-105, F-106, F-107, F-108.

#### Scenario: Absente de l'extension
- **WHEN** on cherche `book-lab` dans la construction de l'extension
- **THEN** elle n'y est pas ; `pnpm dev` puis `?book-lab` l'ouvre

#### Scenario: Absente du livre publié et du livre téléchargé
- **WHEN** la construction du lecteur (le fichier que servent l'hôte des livres et que porte un livre téléchargé)
  contiendrait un module du Lab
- **THEN** la construction échoue en le nommant

### Requirement: Terminer
« Terminer » SHALL ouvrir une fenêtre en deux étapes « 1 Présentation · 2 Sorties » (sur tout le volet sous 600 px).
**Présentation** : le fond derrière le livre (Uni avec sa couleur, Étoilé, Neige ; intensité discrète ou normale ;
densité), avec un aperçu vivant ; les options de lecture (livre fermé ou ouvert au départ, boutons ◀ ▶, indicateur de
page) ; le choix du bruit de page (le même que dans l'onglet Sons, « Le bruit de page du livre ») et le rappel du
volume de départ ; les métadonnées de partage (titre, description, image tirée
de la couverture). **Sorties** : une liste de cinq (icône, nom, une ligne d'aide, taille estimée) — Publier en ligne,
Télécharger le livre (HTML), Livre numérique (EPUB), PDF (écran ou imprimeur), Projet à partager (.mph) — la choisie
s'ouvrant dessous (à 360 px, elle remplace la liste, « ‹ Sorties »). Chaque sortie MUST créer une version ; une
version qui ne s'enregistre pas MUST le dire d'un message bref (« La version « EPUB du 14 déc. » n'a pas pu être
gardée. »), le fichier restant fait (décision 95, Q9-06 B). Une publication ou une sauvegarde `.mph` MUST NOT marquer le
livre modifié.
Spec : F-130, F-131, F-132, F-133, F-134, F-135, F-136, F-137.

#### Scenario: Choisir la neige
- **WHEN** Léa choisit « Neige » et la densité forte
- **THEN** l'aperçu de la fenêtre montre le livre devant des flocons ; le livre téléchargé ensuite aussi

#### Scenario: À 360 px
- **WHEN** Léa ouvre la sortie EPUB dans un panneau de 360 px
- **THEN** la sortie prend toute la fenêtre avec « ‹ Sorties » pour revenir

#### Scenario: Une version qui ne s'enregistre pas
- **WHEN** Léa télécharge l'EPUB et que l'appareil refuse d'écrire la version « EPUB du 14 déc. »
- **THEN** le fichier est enregistré par le navigateur et un message bref dit que la version n'a pas pu être gardée

### Requirement: Sons d'un livre
Un livre SHALL pouvoir avoir plusieurs sons, importés depuis un fichier (MP3, M4A/AAC, OGG, WAV, FLAC) ou glissés sur
l'atelier, chacun de type **ambiance** (en boucle) ou **bruitage** (une fois), deviné par la durée (plus de 20 s :
ambiance) et modifiable. Chaque son MUST être compressé **dans le panneau** en **MP3** (normale 96 kb/s stéréo ou légère
64 kb/s mono), sans envoi réseau, avec une barre de progression ; l'encodeur n'est chargé qu'à l'import d'un son. Un
fichier que le navigateur ne sait pas décoder, ou un son de plus de **15 minutes** (« Ce son dure plus de 15 minutes :
coupe-le avant de l'importer. »), MUST être refusé avec un message clair. Réglages par son : nom, qualité (« Qualité… »
recompresse depuis le MP3 gardé, une note le dit), volume relatif ; taille de chaque son et total affichés ; au-delà de
15 Mo (15 × 1 024 × 1 024 octets) de sons, une alerte (sans blocage) ; durée conseillée : ambiance 5 min, bruitage 15 s.
La fenêtre d'import (et celle de « Remplacer ») MUST offrir un **petit lecteur** sous le nom du fichier et au-dessus du
champ « Nom » (round r4, R4-07 ; Rémi : « pour être sûr que c'est le bon ») : lecture / pause, une progression qui se
déplace (clic, flèches), le temps écoulé et la durée ; il joue le fichier choisi tel que le navigateur le décode (pour
« Changer la qualité », le MP3 gardé), par la sortie unique de Slopesque, sous la règle « Un seul son du livre à la
fois » ; inactif tant que le fichier n'est pas décodé, absent pour un fichier refusé ; il s'arrête à la fermeture de la
fenêtre, au début de la compression et quand le panneau se cache. Il est fait des pièces de `design/` (une pièce qui
manque y entre, avec son `?kit` et son test).
Spec : F-170, F-171, F-175b, T-270, T-271, T-273.

#### Scenario: Importer une ambiance
- **WHEN** Léa importe un WAV de 2 min « Forêt »
- **THEN** il est proposé en ambiance, compressé en MP3 avec sa progression, et la liste montre sa durée et ≈ 1,4 Mo

#### Scenario: Écouter avant d'importer
- **WHEN** Léa choisit le fichier `mouette.wav` dans « Importer un son » et appuie sur lecture dans la fenêtre
- **THEN** le son joue sous le nom du fichier, la progression avance ; elle le reconnaît, change le nom et importe :
  l'écoute s'arrête quand la compression commence

#### Scenario: Un format illisible
- **WHEN** Léa importe un AAC que ce navigateur ne décode pas
- **THEN** le son est refusé avec un message qui dit pourquoi ; le livre ne change pas

### Requirement: Poser les sons sur les pages
Les sons SHALL être attachés aux pages (couverture et quatrième comprises) : sur une page, **au plus une ambiance** (ou
un repère **« Silence »**) et **au plus un bruitage**. L'onglet **Sons** MUST montrer la liste des sons (type, nom,
durée, taille, écoute, « ⋯ » : Renommer, Qualité, Volume relatif, Remplacer, Supprimer — la confirmation dit combien de
pages le portent) et la **frise des pages** groupées par planche, avec une piste d'ambiance (la portion couverte par
chaque ambiance, un drapeau à son début, les silences hachurés ; en paysage, la portion gauche d'une planche à deux
ambiances en pointillés, « En paysage, la page de droite l'emporte ») et une piste de bruitages. On dépose un son ou «
Silence » en le glissant, ou en le choisissant puis en touchant une page (une pose par choix) ; un repère se déplace en
glissant et se retire par ✕ ou Suppr ; **Échap** pendant un glisser MUST l'annuler (rien n'est posé ni déplacé, décision
101 f). Un gros livre MUST faire défiler la frise, la planche ouverte au centre, avec «
Tout voir ». L'onglet Page MUST montrer les deux emplacements et « On entend : Forêt (depuis la page 2) » ; les pages
qui portent un son ont ♪ dans la liste ; « Écouter depuis cette page » ouvre l'aperçu sur la planche. Supprimer une page
retire son repère ; supprimer un son retire ses repères. Le fondu enchaîné entre deux ambiances se règle de 0 à 5 s par
pas de 0,5 s. Les changements de sons MUST entrer dans l'**historique de la structure** (Q6-04 B, réponse de Rémi du
2026-12-16) : importer, renommer, poser un son sur une page, le déplacer, le retirer, régler le fondu, supprimer un son
et aussi régler la qualité ou le volume relatif, « Remplacer » (Q7-12 A, confirmé par Rémi ; il n'a pas encore essayé
le son) — chacun un pas que `Ctrl+Z` (ou
Annuler de la structure) défait et que `Ctrl+Maj+Z` ou `Ctrl+Y` refait ; la confirmation de la suppression d'un son
reste.
Spec : F-172, F-173, F-175, F-178.

#### Scenario: Une ambiance jusqu'au prochain repère
- **WHEN** Léa pose « Forêt » sur la page 2 et « Mer » sur la page 8
- **THEN** la frise colore « Forêt » de la page 2 à la page 7, « Mer » de la page 8 à la quatrième

#### Scenario: Annuler la pose d'un son
- **WHEN** Léa pose « Mer » sur la page 8 puis tape `Ctrl+Z`
- **THEN** le repère de la page 8 disparaît et la frise redevient celle d'avant ; `Ctrl+Y` le remet

#### Scenario: Annuler le glisser d'un son par Échap
- **WHEN** Léa glisse « Mer » au-dessus de la page 8 puis tape Échap avant de lâcher
- **THEN** rien n'est posé, la frise reste celle d'avant, et lâcher ensuite ne pose rien

#### Scenario: Silence
- **WHEN** Léa pose « Silence » sur la page 5
- **THEN** la piste est hachurée de la page 5 au prochain son d'ambiance, et l'onglet Page de la page 6 dit qu'on
  n'entend rien

### Requirement: Le bruit de page du livre
Le bruit de page d'un livre SHALL être **un choix** (round r4, R4-08 ; Rémi : « changer le bruitage de changement de
page tout en gardant le choix du par défaut qui est intégré ») : « Aucun » (le défaut d'un nouveau livre),
« Froissement (intégré) » (le son du lecteur), ou **un son de la liste du livre** (Q8-01 ⭐), un seul pour tout le livre
(Q8-02 ⭐). L'onglet **Sons** MUST offrir ce choix (« Bruit de page » : « Aucun », « Froissement (intégré) », les
bruitages du livre, puis « Importer un son… », qui ouvre la fenêtre d'import au type « bruitage » et, l'import fini,
choisit le son), avec un bouton pour l'écouter ; Terminer › Présentation MUST montrer le même choix, et y dire comme
dans l'onglet Sons un son qui ne se joue pas (« Ce son ne se lit pas. », décision 95, Q9-06 B). Un son plus long
que 3 s MUST le dire (« Comme bruit de page, seules ses 3 premières secondes s'entendront. »), sans être refusé
(Q8-03 ⭐). Le son choisi reste un son de la liste (posable sur une page, son type gardé), marqué « Bruit de page » ;
le supprimer MUST rendre le froissement, et la confirmation le dit ; « Remplacer » et « Qualité… » le gardent. Choisir
le bruit de page MUST être un pas de l'historique de la structure ; « Importer un son… » depuis le choix, et supprimer
le son choisi, un seul pas chacun. Le modèle : `pageTurnSound` (joue ou non) et `pageTurnSoundId` (`null` : le
froissement) du plan des sons, dans la version 2 du livre ; un identifiant qui ne nomme aucun son du livre est une
erreur de l'invariant.
Spec : F-174, F-174b, F-175.

#### Scenario: Remplacer le froissement
- **WHEN** Léa choisit « Importer un son… » dans « Bruit de page », importe `porte.mp3` (1,2 s) et ouvre l'aperçu
- **THEN** chaque tournage de l'aperçu joue la porte ; `Ctrl+Z` retire le son et rend le choix d'avant en un pas

#### Scenario: Revenir au froissement
- **WHEN** le bruit de page de Léa est son son « Porte », et elle supprime « Porte » de la liste
- **THEN** la confirmation dit qu'il sert de bruit de page ; supprimé, le bruit de page redevient le froissement intégré

### Requirement: Un seul son du livre à la fois
Le panneau SHALL ne jouer qu'**un** son du livre à la fois : écouter un son de la liste MUST couper l'aperçu, et ouvrir
l'aperçu MUST couper l'écoute ; le son qui perd son tour reste en pause dans le lecteur de l'en-tête. Quand le panneau
se cache ou que Léa passe à une autre application, le son du livre s'éteint en fondu et se met en pause ; il reprend par
le bouton lecture.
Spec : F-178b, F-177, T-276.

#### Scenario: Écouter pendant l'aperçu
- **WHEN** l'aperçu joue « Forêt » et Léa écoute « Mouette » dans la liste
- **THEN** « Forêt » s'arrête en fondu et seule « Mouette » joue
