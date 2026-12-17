## MODIFIED Requirements

### Requirement: Éditeur réutilisable par profil
L'éditeur du Texte riche SHALL être un composant que plusieurs applications montent, configuré par un profil : le titre
facultatif ou obligatoire, l'usage des images envoyées, les mentions spéciales (`@everyone`, `@activity`) permises ou
non, les mots de l'action principale et de l'aperçu, le **dialecte** du document (`chat` ou `book`) et les **parties**
offertes (mentions, emoji du salon, GIF, stickers, tableaux, cases à cocher, code, liens, styles du livre, polices,
modification d'une image dans le Dessin, Annuler / Rétablir) ; un profil peut n'avoir aucun usage d'images envoyées
(`upload: null` : celui du livre, dont les images restent sur l'appareil). Son hôte MUST dire où il garde son brouillon,
fournir son action (l'envoi est le sien) et peut poser un bandeau. L'application Texte riche MUST le monter avec un
profil qui garde son comportement (titre facultatif, images du chat, mentions spéciales, « Envoyer dans le chat », plus
le choix de la police) ; l'application Propositions avec le sien (titre obligatoire, images des propositions, sans
mentions spéciales, « Publier »), inchangé hormis le bouton de ton (« Ton de l'éditeur ») ; Ma Petite Histoire avec le profil « livre » (dialecte `book`, sans titre,
sans action, sans mentions, emoji du salon, GIF, stickers, tableaux, cases, code, liens, ni Annuler / Rétablir, avec les
styles du livre). L'éditeur MUST NOT importer un de ses hôtes.
Spec : T-158b, T-158c, F-071, F-072b.

#### Scenario: Texte riche inchangé
- **WHEN** Léa écrit, envoie et modifie un document dans Texte riche après ce changement
- **THEN** tout se passe comme avant : titre facultatif, « Envoyer dans le chat », brouillon gardé, modification 15 min ;
  seuls s'ajoutent le choix de la police et le bouton de ton

#### Scenario: Même éditeur dans Propositions
- **WHEN** Léa écrit une proposition
- **THEN** elle a les mêmes outils (styles, listes, tableaux, médias, mentions des membres, « Modifier dans Dessin ») et
  aucun choix de police

#### Scenario: Le profil livre
- **WHEN** Ma Petite Histoire monte l'éditeur avec le profil livre
- **THEN** la barre n'a ni Annuler, ni Rétablir, ni tableau, ni lien, ni mention, ni GIF ; elle a la couleur, le
  surlignage, la police, la taille, l'interligne et le justifié

## ADDED Requirements

### Requirement: Polices dans le Texte riche
L'application Texte riche SHALL offrir un menu **« Police »** dans sa barre : les seize polices fournies (les dix du
Dessin et Andika, Atkinson Hyperlegible, Lexend, Nunito, Baloo 2, Playpen Sans), chaque nom dans sa police, la police
par défaut en tête. Le document du chat gagne une marque `font` dont la clé MUST être une des polices fournies (jamais une
police importée, propre à un livre) ; le serveur MUST refuser une autre clé. La police MUST se voir pareil dans
l'éditeur, l'aperçu, le lecteur et la carte, chargée à la demande. Propositions n'a pas ce menu. Un document gardé sans
police se lit dans la police par défaut.
Spec : T-161b, T-161.

#### Scenario: Un titre en Fredoka
- **WHEN** Léa met son titre en Fredoka dans Texte riche et l'envoie
- **THEN** Hugo voit le titre en Fredoka dans la carte du chat et dans le lecteur

#### Scenario: Une police inconnue
- **WHEN** un client envoie un document dont une marque `font` vaut `Comic Sans`
- **THEN** le serveur refuse le document

### Requirement: Dialecte « livre » du document
Le document SHALL avoir un dialecte **« livre »** (`BookDoc`) : le document du Texte riche plus une marque de style
(couleur, police — fournie ou du livre —, taille en points ; une marque à nous, avec ses propres attributs `data-`, et
non le jeu de styles de Tiptap : aucun style CSS collé n'y entre), le surlignage, l'interligne et l'alignement justifié
sur les blocs, et des images désignées par l'empreinte d'un fichier du livre ; sans mentions, emoji du salon, GIF,
stickers, tableaux, cases, code ni liens ; dans ces bornes : 20 images au plus, tailles de 4 à 400 pt, interligne de 0,8
à 3. Le serveur et le chat MUST NOT recevoir ce dialecte. Le texte brut d'un document du dialecte (pour l'accessibilité
et la recherche) MUST se tirer par la même fonction que celui du chat, étendue.
Spec : T-158b, F-072, F-183.

#### Scenario: Le texte d'une page
- **WHEN** une page a un titre surligné et deux paragraphes justifiés
- **THEN** son texte brut donne le titre puis les deux paragraphes, sans aucun style

### Requirement: Boîte d'écriture
L'éditeur SHALL pouvoir être monté **dans une boîte** (`DocBox`) : sans titre, sans pied ni action, ses outils rendus
dans un conteneur donné par l'hôte, le salon fourni par l'hôte (pour le livre : des images gardées sur l'appareil, rien
d'envoyé au serveur), et une poignée qui expose annuler, rétablir et ce qui est possible. Dans une boîte, la barre MUST
offrir l'**alignement vertical** du texte dans la boîte (haut, milieu, bas) **à côté de l'alignement horizontal**, de
la même famille de contrôle (round r3, R3-02) ; hors d'une boîte (l'application Texte riche, Propositions), rien ne
change. Les tailles du texte sont des **points**, la taille standard partagée avec le Dessin (draw-app, « Taille de
police standard ») ; la boîte reçoit de son hôte combien de ses pixels font un point. Le rendu en lecture seule d'un
document du dialecte livre (`BookDocView`) et la mesure de l'ajustement (`fitScale` : la plus grande échelle à laquelle
le texte tient dans une hauteur) MUST être offerts par l'entrée légère du Texte riche, et donner le même rendu que la
boîte d'écriture.
Spec : T-158b, T-158c, T-157, F-071, F-077, F-071f, F-072c.

#### Scenario: Les outils ailleurs
- **WHEN** un hôte monte la boîte et lui donne un conteneur à gauche de la page
- **THEN** la barre du Texte riche s'y range, dans l'ordre de l'application Texte riche, et le texte s'écrit dans la
  boîte

#### Scenario: Les alignements d'une boîte
- **WHEN** un hôte monte la boîte et Léa ouvre l'alignement de la barre
- **THEN** l'alignement vertical est à côté de l'horizontal, de la même forme ; dans l'application Texte riche, seul
  l'horizontal existe, comme avant

#### Scenario: Mesurer l'ajustement
- **WHEN** un texte de 300 px de haut doit tenir dans 240 px
- **THEN** `fitScale` rend une échelle sous 1 à laquelle le texte tient dans 240 px, et 1 % de plus le ferait déborder

### Requirement: Le menu Plus d'outils et ses réglages
Le menu « ⋯ » de la barre du Texte riche (« Plus d'outils », les actions qui n'ont pas la place dans la barre) SHALL
défiler jusqu'à sa **dernière entrée** à toute hauteur de son conteneur (420 px de haut compris), dans chaque hôte. Un
**réglage** MUST NOT y être une liste de valeurs entassée : **« Taille »** ouvre un **sous-menu** dont la première ligne
est la **valeur actuelle**, affichée et modifiable directement (une valeur précise, dans les bornes du dialecte : de 4 à
400 pt pour un livre), au-dessus des **tailles recommandées** (la liste d'aujourd'hui), qui défilent ; choisir ou saisir
une valeur l'applique à la sélection. Les autres réglages du menu MUST prendre la même forme : « Interligne »
(Q7-08 A, confirmé par Rémi) ; ses actions restent des entrées simples. Le Texte riche et Propositions, qui n'ont pas ces
réglages, ne changent pas, sauf le défilement du menu.
Spec : F-072, T-158b.

#### Scenario: Une taille précise
- **WHEN** dans un livre, Léa ouvre « ⋯ » › « Taille », tape 21 dans la première ligne et valide
- **THEN** le texte choisi passe à 21 pt ; la ligne montre 21 et les tailles recommandées restent dessous

#### Scenario: Le menu jusqu'au bout
- **WHEN** le panneau fait 420 px de haut et Léa ouvre « ⋯ » de la barre du Texte riche
- **THEN** le menu défile jusqu'à sa dernière entrée, qui se choisit

### Requirement: Ton de l'éditeur
L'éditeur du Texte riche SHALL porter le **ton de verre** que son hôte lui donne (sombre ou givré, la même pièce que le
Dessin : `GlassToneProvider` et ses jetons) sur sa barre, son « ⋯ », ses sous-menus et les sélecteurs qu'il ouvre ; le
document écrit reste sur son vrai fond. L'application **Texte riche** MUST donner ce ton avec le **bouton de ton** du
Dessin, et **Propositions** aussi (Q7-05 A, confirmé par Rémi — la même pièce dans les deux) : la préférence
est celle de l'appareil, **la même** que celle du Dessin et de Ma Petite Histoire (sombre par défaut) ; un changement
fait dans l'une vaut pour les autres. Rien n'est copié : le bouton, le ton et la préférence sont ceux que le Dessin et
Ma Petite Histoire utilisent déjà. Dans le ton givré, le texte et les icônes de ces surfaces MUST être sombres, dans le
ton sombre clairs, quel que soit le thème de Slopesque (ui-library, « Le contenu du verre suit son ton »).
Spec : T-158d, F-059f, F-059i.

#### Scenario: Le ton dans Texte riche
- **WHEN** Léa ouvre l'application Texte riche, passe au ton givré par le bouton de ton, puis ouvre l'application Dessin
- **THEN** la barre du Texte riche, son « ⋯ » et ses sous-menus sont givrés, leurs libellés et icônes sombres ; le Dessin
  s'ouvre givré aussi

#### Scenario: Le même ton dans Propositions
- **WHEN** l'appareil est au ton sombre et Léa écrit une proposition
- **THEN** la barre de l'éditeur est sombre, avec le même bouton de ton ; le changer change aussi le ton du Texte riche

### Requirement: Le curseur et les couleurs de la barre
Le curseur clignotant de l'éditeur du Texte riche SHALL prendre, dans **tous ses hôtes** (Ma Petite Histoire,
l'application Texte riche, Propositions), la **couleur du texte là où il se trouve** : la couleur du passage
(la marque de style d'un livre) ou, sans couleur posée, celle du texte du document (la couleur par défaut du livre,
l'encre du thème ailleurs), jamais une couleur fixe ni l'encre du verre (round r4, R4-04 ; Rémi : « dans un gris très
clair, ce qui le rend difficilement lisible »). Le bouton **« Couleur du texte »** de la barre MUST montrer la couleur
courante dans son icône (une barre de cette couleur sous la lettre de l'outil, avec un liseré lisible sur une couleur
proche du fond ; « Par défaut » montre la couleur du texte du document), et **« Surligner »** de même avec le
surlignage (valeurs par défaut, à confirmer par le développement) ; leur nom accessible dit la couleur (round r4,
R4-05). La **fenêtre des couleurs** qu'ils ouvrent MUST avoir la surface des menus de la barre — le ton de verre que
l'hôte donne, sinon la surface du thème de Slopesque — par les pièces de `design/`, sans re-style d'une de leurs
classes, son texte et ses contrôles au contraste de « Le contenu du verre suit son ton » (ui-library) (round r4,
R4-06 ; Rémi : « son panneau n'a pas de couleur de fond basée sur le thème »).
Spec : F-072d, F-072e, F-059i, T-158d.

#### Scenario: Le curseur dans un passage coloré
- **WHEN** dans un livre, Léa place le curseur dans un mot écrit en bleu, puis dans un paragraphe sans couleur
- **THEN** le curseur est bleu dans le mot, de la couleur du texte du livre dans le paragraphe

#### Scenario: Le curseur dans Texte riche
- **WHEN** Léa écrit dans l'application Texte riche en thème sombre
- **THEN** le curseur a la couleur du texte du thème sombre, lisible comme le texte

#### Scenario: Le bouton montre la couleur
- **WHEN** Léa choisit un rouge dans « Couleur du texte » pour le mot choisi
- **THEN** l'icône du bouton montre une barre rouge tant que le curseur est dans ce mot, la couleur du texte du livre
  ailleurs

#### Scenario: La fenêtre lisible dans les deux tons
- **WHEN** Léa ouvre la fenêtre des couleurs avec le ton givré, puis avec le ton sombre, Slopesque en thème clair puis
  sombre
- **THEN** la fenêtre a la surface des menus de la barre dans chaque cas, ses libellés au contraste d'au moins 4,5:1
