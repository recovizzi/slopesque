## ADDED Requirements

### Requirement: Application Texte riche
L'application personnelle **Texte riche** SHALL permettre d'écrire un document mis en forme et de l'envoyer dans le
chat du salon. Elle MUST prendre toute sa scène en trois bandes : la **barre d'outils verticale** à gauche, la
**feuille** au centre (qui défile seule, une ligne « Titre (facultatif) » en tête, puis le texte), et les **actions**
en bas (le compteur, « Brouillon gardé sur cet appareil », « Effacer le brouillon », « Aperçu », « Envoyer dans le
chat »). Une feuille vide MUST montrer un texte indicatif et rappeler les raccourcis ; « Aperçu » et « Envoyer » y sont
grisés et « Effacer » absent. Sans salon, elle MUST dire de rejoindre un salon.

#### Scenario: Ouvrir l'application
- **WHEN** Léa ouvre Texte riche dans un salon
- **THEN** elle voit la barre d'outils à gauche, la ligne « Titre (facultatif) », la feuille vide avec son texte
  indicatif, et en bas « Aperçu » et « Envoyer dans le chat » grisés

#### Scenario: À 360 px
- **WHEN** le panneau fait 360 px de large
- **THEN** la barre, la feuille et les actions tiennent sans défilement horizontal ; « Envoyer dans le chat » devient
  « Envoyer »

### Requirement: Barre d'outils verticale
La barre d'outils MUST être une colonne d'icônes à gauche de la feuille, chaque bouton avec sa **bulle** (son nom et
son raccourci). Elle MUST offrir : le style du paragraphe (un menu : Texte, Titre 1, Titre 2, chacun à sa taille, le
style au curseur coché), l'**alignement** (un menu : à gauche, centré, à droite, avec leurs raccourcis ; son icône
celle de l'alignement au curseur), gras, italique, souligné, barré, code, lien, un bouton **Listes** (puces, numérotée, cases à
cocher) et un bouton **Blocs** (citation, bloc de code, séparateur) qui ouvrent leur menu **à droite**, « Insérer »
(image, GIF, sticker, emoji, mentionner), annuler et rétablir. Le bouton d'une marque présente au curseur MUST être
marqué actif (`aria-pressed`). Quand la hauteur manque, les derniers outils MUST passer dans « ⋯ » (un menu avec leur
nom et leur raccourci). Les flèches haut et bas MUST aller d'un bouton à l'autre.

#### Scenario: Une marque active
- **WHEN** le curseur de Léa est dans un mot en gras
- **THEN** le bouton Gras est marqué actif et sa bulle dit « Gras · Ctrl+B »

#### Scenario: Centrer par le menu
- **WHEN** Léa clique Alignement puis « Centrer »
- **THEN** le menu s'ouvre à droite du bouton, le paragraphe du curseur est centré et l'icône du bouton devient celle
  du centrage

#### Scenario: Une liste par le menu
- **WHEN** Léa clique Listes puis « Liste numérotée »
- **THEN** le menu s'ouvre à droite du bouton, et le paragraphe devient le premier élément d'une liste numérotée

#### Scenario: Un panneau bas
- **WHEN** la scène de l'application fait moins de 420 px de haut
- **THEN** annuler, rétablir et les blocs passent dans « ⋯ », et chaque outil reste accessible

### Requirement: Mise en forme et raccourcis
L'éditeur MUST offrir les styles de paragraphe Texte, Titre 1 et Titre 2 ; les marques gras, italique, souligné, barré,
code et lien ; les listes à puces, numérotées et à cases à cocher (imbriquées par Tab, sorties par Maj+Tab) ; la
citation, le bloc de code et le séparateur ; l'**alignement** d'un paragraphe ou d'un titre (à gauche, centré, à droite :
les paragraphes sélectionnés, sinon celui du curseur ; « à gauche » est celui par défaut) ; annuler et rétablir (Ctrl+Z, Ctrl+Maj+Z ou Ctrl+Y). Entrée MUST faire un
nouveau paragraphe et Maj+Entrée un saut de ligne dans le même. Les raccourcis Markdown MUST s'appliquer à la frappe :
`# ` et `## ` (titres), `**…**`, `*…*`, `~~…~~`, `` `…` `` (marques), `- ` ou `* ` (puces), `1. ` (numérotée),
`[] ` ou `[ ] ` (case), `> ` (citation), ```` ``` ```` (bloc de code), `---` (séparateur). Les raccourcis clavier :
Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Maj+S (barré), Ctrl+E (code), Ctrl+K (lien), Ctrl+Alt+1 / 2 / 0 (styles), Ctrl+Maj+L /
E / R (aligner à gauche, centrer, aligner à droite). Dans un tableau, l'alignement MUST s'appliquer aux cellules
sélectionnées (voir « Tableaux »), pas aux lignes de texte d'une cellule. L'alignement MUST se voir pareil dans
l'éditeur, l'aperçu, le lecteur et la carte.

#### Scenario: Un titre tapé
- **WHEN** Léa tape « ## Le chien » en début de ligne
- **THEN** la ligne devient un Titre 2 « Le chien »

#### Scenario: Un titre centré au clavier
- **WHEN** le curseur de Léa est dans un Titre 1 et elle tape Ctrl+Maj+E
- **THEN** le titre est centré, et Hugo le lit centré dans le lecteur et dans la carte

#### Scenario: Une case tapée
- **WHEN** Léa tape « [] Réserver la salle »
- **THEN** une liste de cases commence, sa première case non cochée

### Requirement: Mentions et emoji dans le document
Taper `@` MUST proposer les joueurs du salon comme dans le chat (et `@everyone`, `@activity`) ; une mention choisie est
un bloc insécable dans la ligne, au nom du joueur dans sa couleur. Taper `:` suivi de deux lettres MUST proposer les
emoji comme dans le chat ; un emoji du salon s'affiche en image dans la ligne et vaut le texte `:nom:`. Les mentions
MUST notifier comme celles d'un message (le message marqué comme une mention chez le joueur, ses pastilles en bleu).

#### Scenario: Mentionner un joueur
- **WHEN** Léa tape « @Hu » et choisit Hugo
- **THEN** « @Hugo » s'insère comme une mention, et le document envoyé est marqué comme une mention chez Hugo

### Requirement: Médias dans le document
« Insérer » MUST proposer Image (un fichier ; coller ou déposer une image fait de même), GIF (la fenêtre des GIF du
chat), Sticker (le panneau des stickers du salon), Emoji (la fenêtre d'emoji du chat) et Mentionner. Une image, un GIF
ou un sticker MUST s'insérer comme un **bloc** entre deux paragraphes, au curseur ; un document en compte **20 au
plus** (au-delà, l'insertion est refusée avec un message). Un média cliqué MUST être sélectionné (cadre d'accent) et
montrer une petite barre : les **tailles rapides** (image et GIF : « Petite » ⅓, « Moyenne » ⅔, « Pleine largeur » ;
sticker : « Petit » 96 px, « Grand » 160 px), l'**alignement** gauche, centre ou droite, « Légende » (image et GIF :
une ligne de texte sous l'image, 200 caractères au plus), « Remplacer » et « Retirer » (aussi Suppr. et Retour
arrière). « Remplacer » MUST ouvrir, sous le bouton, le choix des médias d'« Insérer » (Image, GIF, Sticker) ; le
média choisi MUST prendre la place du média sélectionné, au même endroit (dans le document ou dans sa cellule), en
gardant son alignement, sa taille entre une image et un GIF (un sticker prend la sienne) et sa légende entre une image
et un GIF. Un média MUST se déplacer en le glissant par sa poignée ou par Alt+↑ et Alt+↓. Une image MUST suivre les
règles du chat (formats acceptés, réduction sur l'appareil, poids ; SVG refusé). Une image n'est jamais agrandie
au-delà de sa taille. Une image en cours d'envoi MUST montrer « Envoi… » et empêcher l'envoi du document (« Une image
est encore en cours d'envoi. ») ; son envoi fini, où qu'elle soit (dans le document ou dans une cellule), elle MUST
montrer l'image du serveur et ne plus rien empêcher ; refusée, elle MUST disparaître (ou le média qu'elle remplaçait
revenir) avec le message du refus.

#### Scenario: Une image et sa taille
- **WHEN** Léa colle une capture d'écran dans la feuille, la sélectionne et choisit « Petite » puis l'alignement au
  centre
- **THEN** l'image est un bloc d'un tiers de la largeur, centré, et l'aperçu la montre de même

#### Scenario: Remplacer une image
- **WHEN** Léa sélectionne une image centrée, en « Petite », avec une légende, clique « Remplacer », choisit « Image »
  puis un fichier
- **THEN** la nouvelle image prend sa place, centrée, en « Petite », avec la même légende ; choisir « GIF » puis un GIF
  y met le GIF de même

#### Scenario: La 21e image
- **WHEN** le document a déjà 20 médias et Léa en insère un autre
- **THEN** rien n'est inséré et un message dit « 20 images au plus dans un document. »

### Requirement: Limite de 10 000 caractères
Le compteur, en bas à gauche, MUST dire le nombre de caractères du texte (« 1 724 caractères ») en gris ; dès 9 000,
« 9 640 / 10 000 » en orange avec une jauge ; au-delà de 10 000, en rouge, la **partie en trop surlignée** dans la
feuille, une note au-dessus des actions et « Envoyer » grisé, sa bulle disant pourquoi. Rien ne MUST être coupé d'office.
Comptent : le texte, les mentions (`@Nom`), les emoji du salon (`:nom:`) et les légendes ; ne comptent pas : le titre
(120 caractères au plus), les sauts de ligne, les médias.

#### Scenario: Au-delà de la limite
- **WHEN** le texte de Léa fait 10 212 caractères
- **THEN** le compteur dit « 10 212 / 10 000 » en rouge, les 212 derniers caractères sont surlignés, et « Envoyer » est
  grisé avec « Le texte dépasse 10 000 caractères : raccourcis-le pour l'envoyer. »

### Requirement: Brouillon sur l'appareil
Le document en cours MUST être gardé sur l'appareil (la mémoire de l'application) à chaque changement, retrouvé à la
réouverture du panneau, et perdu à la fermeture de l'application (sa confirmation le dit). Il y a **un seul**
brouillon. « Effacer le brouillon » MUST demander une confirmation. Après l'envoi, le brouillon MUST être vidé.

#### Scenario: Effacer le brouillon
- **WHEN** Léa clique « Effacer le brouillon » puis confirme
- **THEN** la feuille est vide ; sans confirmation, rien n'est effacé

### Requirement: Aperçu
« Aperçu » MUST ouvrir une grande fenêtre par-dessus tout le panneau sous son en-tête (fond assombri, Échap, clic à
côté, ✕), en lecture seule, qui défile, montrant le document **exactement comme les lecteurs le verront** (le même
composant que « Lire en entier »), avec « Aperçu · tel que le salon le lira ». Son pied MUST dire le résumé (« 1 724
caractères · 2 images ») et offrir « Continuer à écrire » (ferme) et « Envoyer dans le chat ». Un clic sur un lien de
l'aperçu MUST ouvrir le menu du chat (Navigateur intégré ou nouvel onglet), comme dans le lecteur et la carte ; jamais
un onglet directement. Partout (chat, carte, lecteur, aperçu), ce menu MUST s'ouvrir contre le lien cliqué : juste
dessous (dessus s'il n'y a pas la place), son bord gauche sur celui du lien, dans le panneau.

#### Scenario: Un lien dans l'aperçu
- **WHEN** Léa ouvre l'aperçu et clique un lien du document
- **THEN** le menu du chat s'ouvre juste sous le lien (« Ouvrir dans le navigateur intégré », « Ouvrir dans un nouvel
  onglet »), aucun onglet ne s'ouvre seul

#### Scenario: Envoyer depuis l'aperçu
- **WHEN** Léa ouvre l'aperçu et clique « Envoyer dans le chat »
- **THEN** le document part, l'aperçu se ferme et la feuille est vide

### Requirement: Envoi d'un document
« Envoyer dans le chat » MUST envoyer le document au serveur, qui le valide et l'écrit comme un message de son auteur
(voir chat-activity, « Document dans le chat »). Hors ligne, « Envoyer » est grisé (« Pas de connexion au serveur. »)
et le brouillon gardé. Un refus du serveur MUST être dit (une bulle) et le brouillon gardé. Après l'envoi, une bulle
MUST dire « Document envoyé dans le chat. Modifiable pendant 15 minutes. »

#### Scenario: Un envoi refusé
- **WHEN** une image du brouillon a expiré et Léa envoie
- **THEN** une bulle dit qu'une image n'est plus disponible et qu'il faut la remplacer ; le brouillon reste

### Requirement: Modifier un document envoyé
L'auteur MUST pouvoir modifier son document **15 minutes après l'envoi** : « Modifier » (avec « encore N min ») sur sa
carte et le crayon de la barre de réactions. Ils ouvrent l'application sur le document, avec tous ses outils, un
bandeau « Modifier le document envoyé · envoyé à HH:MM · modifiable encore N min · tout le salon verra « modifié » »,
et en bas « Annuler » et « Enregistrer ». Le serveur MUST noter l'ouverture : l'enregistrement est accepté **15
minutes après l'ouverture** (même si l'envoi a plus de 15 minutes), plus après. Le brouillon en cours MUST être mis de
côté et revenir après l'enregistrement ou l'annulation (« Annuler » demande une confirmation quand quelque chose a
changé). Après l'enregistrement, le message MUST dire « (modifié à HH:MM) », et chacun le voir changer en direct (la
carte, le lecteur ouvert). Seules les mentions **ajoutées** marquent de nouveaux joueurs ; une mention retirée ne marque
plus.

#### Scenario: Modifier dans le délai
- **WHEN** Léa clique « Modifier » 10 minutes après l'envoi, ajoute une ligne et enregistre 12 minutes plus tard
- **THEN** le serveur accepte (moins de 15 minutes après l'ouverture), Hugo voit la ligne ajoutée dans le lecteur
  ouvert, et la carte dit « (modifié à … ) »

#### Scenario: Trop tard
- **WHEN** 16 minutes après l'envoi, Léa n'a jamais ouvert la modification
- **THEN** ni « Modifier » ni le crayon ne sont proposés, et le serveur refuse une modification

#### Scenario: Le brouillon mis de côté
- **WHEN** Léa a un brouillon en cours et ouvre la modification d'un document envoyé, puis enregistre
- **THEN** la feuille montre le document envoyé pendant la modification, puis son brouillon revient

### Requirement: Format du document validé par le serveur
Le document MUST être un JSON structuré (blocs et passages avec leurs marques, version 1), jamais du HTML ; le serveur
MUST le refuser s'il contient un nœud, une marque ou un attribut inconnu, un lien autre que `http:` ou `https:`, plus de
10 000 caractères, plus de 20 médias, plus de 30 mentions, plus de 6 niveaux d'imbrication, une image qui n'est pas une
image du chat existante, un sticker qui n'est pas du salon, ou la mention d'un joueur qui n'est pas du salon. Un
alignement MUST valoir une des valeurs connues (paragraphe, titre et cellule : `left`, `center`, `right` ; cellule,
verticalement : `top`, `middle`, `bottom`), sinon le document est refusé. Le format MUST pouvoir recevoir de nouveaux
blocs et de nouveaux attributs sans rendre invalides les documents déjà gardés : un document gardé sans alignement se
lit aligné à gauche et en haut. Le lecteur et la
carte MUST le rendre par des composants React.

#### Scenario: Un alignement inconnu
- **WHEN** un client envoie un paragraphe dont l'alignement vaut `justify`, ou une cellule alignée verticalement `baseline`
- **THEN** le serveur refuse le document

#### Scenario: Un lien dangereux
- **WHEN** un client envoie un document dont un lien vaut `javascript:alert(1)`
- **THEN** le serveur refuse le document (« Lien refusé : seules les adresses http et https sont permises. »)

### Requirement: Collage et liens
Coller un texte mis en forme MUST garder ce que le document sait représenter (titres, gras, italique, souligné, barré,
code, listes, citations, liens, tableaux) et jeter le reste (couleurs, polices) ; une image collée en fichier
devient un bloc image. Un lien MUST se créer par le bouton Lien ou Ctrl+K (une petite fenêtre « Adresse du lien »),
en collant une adresse sur un texte sélectionné, ou en tapant une adresse. Seuls `http:` et `https:` sont permis.

#### Scenario: Coller une page
- **WHEN** Léa colle un passage d'une page web avec un titre, du gras rouge et une liste
- **THEN** le titre, le gras et la liste sont gardés, la couleur rouge non

### Requirement: Tableaux
La barre MUST offrir un bouton « Tableau » qui ouvre, à sa droite, un panneau « Nouveau tableau » : une grille 8 × 8 à
survoler (la taille suit le pointeur, un clic crée), les champs Colonnes et Lignes avec − / + (jusqu'à 8 colonnes et 40
lignes), « Première ligne d'en-tête » cochée par défaut et « Créer le tableau » (3 × 3 par défaut). Un document MUST
tenir 5 tableaux au plus, chacun 8 colonnes et 40 lignes au plus. Une cellule MUST tenir du texte (marques, liens,
mentions, emoji du salon, plusieurs lignes) ou un seul média (image, GIF, sticker, montré en petit dans la cellule),
jamais une liste, un titre ni un tableau ; le texte des cellules MUST compter dans les 10 000 caractères et leurs médias
dans les 20.

Le curseur dans un tableau, une barre MUST offrir : une ligne au-dessus, une ligne en dessous, supprimer la ligne, une
colonne à gauche, une colonne à droite, supprimer la colonne, « ⋯ » (ligne d'en-tête, colonne d'en-tête, l'alignement
**horizontal** — à gauche, centré, à droite — et **vertical** — en haut, au milieu, en bas — des cellules
sélectionnées, l'actuel coché, fusionner les cellules sélectionnées, scinder une cellule fusionnée) et supprimer le
tableau ; sous 420 px de large, « Ligne ▾ » et « Colonne ▾ ». Deux bandes « + » (une colonne à droite, une
ligne dessous, du même style : pointillés, coins arrondis, détachées du tableau) MUST ajouter en fin de tableau.
Supprimer une ligne ou une colonne MUST se faire sans confirmation (Ctrl+Z la rend), viser le bouton teintant ce qui
partira ; supprimer le tableau MUST demander confirmation. Les colonnes MUST prendre leur largeur seules, bornée, le
texte revenant à la ligne ; aucune largeur ne se règle à la main. L'alignement MUST appartenir à chaque cellule : il
s'applique à la cellule du curseur, ou à toutes celles d'une sélection de cellules (glisser, Maj+clic), jamais à la
colonne ni au tableau entier, et une cellule fusionnée s'aligne comme les autres (au milieu : au milieu de toute sa
hauteur). Par défaut une cellule est alignée à gauche et en haut. Le bouton Alignement de la barre et Ctrl+Maj+L / E /
R alignent de même les cellules sélectionnées quand le curseur est dans un tableau.

Un tableau plus large que la page MUST défiler de côté dans son cadre, avec la barre de défilement de l'application,
dans l'éditeur, l'aperçu, le lecteur et la carte ; la page MUST ne jamais défiler de côté et rien ne MUST être caché.
Un tableau collé plus grand que les limites MUST être coupé à 8 colonnes et 40 lignes, avec un message qui le dit.
Le serveur MUST refuser un tableau mal formé (cellules qui se chevauchent ou dépassent, lignes de largeurs
différentes, fusion hors bornes, alignement inconnu, contenu de cellule interdit) ou hors limites. La carte du chat
MUST montrer le vrai début d'un tableau dans ses premières lignes et compter les tableaux dans son résumé.

#### Scenario: Créer un tableau
- **WHEN** Léa clique « Tableau » et survole la grille jusqu'à 4 × 5
- **THEN** le panneau dit « 4 × 5 · 4 colonnes, 5 lignes », les champs valent 4 et 5, et un clic crée le tableau avec sa
  ligne d'en-tête, le curseur dans sa première cellule

#### Scenario: Ajouter et supprimer
- **WHEN** le curseur est dans une cellule et Léa clique la bande « + » de droite puis « Supprimer la ligne »
- **THEN** une colonne s'ajoute à la fin, la ligne du curseur part sans confirmation, et Ctrl+Z la rend

#### Scenario: Supprimer le tableau
- **WHEN** Léa clique « Supprimer le tableau »
- **THEN** une confirmation le demande ; « Supprimer » retire le tableau

#### Scenario: Fusionner
- **WHEN** Léa sélectionne deux cellules voisines puis « ⋯ » → « Fusionner les cellules »
- **THEN** elles ne font plus qu'une (son `colspan` vaut 2), que le serveur accepte, et Hugo la lit fusionnée

#### Scenario: Aligner une cellule
- **WHEN** le curseur de Léa est dans la cellule « 12 » et elle choisit « ⋯ » → « Aligner à droite »
- **THEN** seule cette cellule est alignée à droite, les autres de sa colonne restent à gauche, et Hugo la lit ainsi

#### Scenario: Une cellule fusionnée centrée verticalement
- **WHEN** Léa fusionne deux cellules l'une sous l'autre, y laisse le curseur et choisit « ⋯ » → « Au milieu »
- **THEN** son texte se tient au milieu de la hauteur des deux lignes, dans l'éditeur, l'aperçu et le lecteur de Hugo

#### Scenario: Trop large à 360 px
- **WHEN** Hugo lit à 360 px un document dont le tableau a 6 colonnes
- **THEN** le tableau défile de côté dans son cadre avec la barre de l'application, la page ne défile pas de côté

#### Scenario: Coller un tableau trop grand
- **WHEN** Léa colle depuis un tableur un tableau de 12 colonnes et 50 lignes
- **THEN** le document reçoit les 8 premières colonnes et les 40 premières lignes, et un message dit « Tableau coupé à 8
  colonnes et 40 lignes. »

#### Scenario: Tableau mal formé
- **WHEN** un client envoie un tableau dont deux cellules se chevauchent par leur `rowspan`
- **THEN** le serveur refuse le document (« Ce tableau est mal formé. »)

#### Scenario: Média dans une cellule
- **WHEN** le curseur est dans une cellule vide et Léa insère une image
- **THEN** l'image occupe la cellule en petit et compte dans les 20 médias ; dans une cellule qui a du texte, un message
  demande une cellule vide

#### Scenario: Image envoyée dans une cellule
- **WHEN** Léa met une image dans une cellule vide (Insérer → Image, ou en la collant ou la déposant dans la cellule)
- **THEN** « Envoi… » s'efface quand l'image est envoyée, le document peut partir et Hugo voit l'image dans la cellule ;
  « Remplacer » sur une image d'une cellule y met le média choisi, dans la même cellule
