## ADDED Requirements

### Requirement: Visionneuse d'image
Un clic sur une **image du chat**, un **GIF** (envoyé ou d'un fournisseur) ou l'**image d'un aperçu de lien** MUST
ouvrir la visionneuse ; un **sticker** jamais. L'image du message MUST prendre le focus et s'ouvrir aussi par Entrée.
Une seule image à la fois : pas de galerie, ni ← →.

La visionneuse MUST assombrir **tout le panneau sous son en-tête** (un fond sombre translucide), par-dessus le volet de
gauche et l'activité en cours ; l'en-tête reste visible. À l'ouverture, l'image MUST grandir depuis sa vignette
jusqu'à sa place (ou apparaître en fondu) ; à la fermeture, tout MUST s'effacer en fondu ; avec « Animations réduites »
(`prefers-reduced-motion`), rien ne bouge. La **plus grande boîte** est la zone assombrie moins ses marges (en haut
l'encart et le ✕, en bas les contrôles et la barre de réponse, sur les côtés une petite marge). À l'ouverture, l'image
MUST tenir entière dans cette boîte, centrée, sans dépasser sa taille réelle ; une **petite image** MUST être agrandie
jusqu'à ce que son plus grand côté atteigne la **moitié du plus petit côté de la boîte** (jamais au-delà de la boîte),
pour ne pas paraître minuscule ; c'est l'**ajustement de base**. La grande version (`MediaView.full`) MUST être montrée
quand elle existe, sinon l'image du chat.

La visionneuse MUST se fermer par un clic sur le fond assombri, par le **✕** (rond, au-dessus du coin haut droit de la
plus grande boîte) et par **Échap** ; jamais par un clic sur l'image (même zoomée au-delà de sa place : c'est alors
l'image, pas le fond) ni sur un contrôle. Une fenêtre ouverte depuis elle (les emoji, le menu de téléchargement) se
ferme d'abord par Échap. Tant qu'elle est ouverte, le focus MUST rester en elle (Tab, Maj+Tab) ; à la fermeture il
MUST revenir à la vignette. Elle MUST être un dialogue modal nommé (`role="dialog"`, `aria-modal`, « Image de Léa »).

Elle MUST tenir dans le thème clair et le sombre, à la largeur habituelle et à 360 px, sans débordement horizontal.

#### Scenario: Ouvrir une image
- **WHEN** Hugo clique sur la photo que Léa a envoyée, dans le chat du volet pendant un Tarot
- **THEN** le panneau sous l'en-tête s'assombrit, volet et table compris, et la photo grandit depuis sa vignette
  jusqu'au milieu

#### Scenario: Une petite image
- **WHEN** Hugo ouvre une image de 120 × 80 px dans une plus grande boîte de 748 × 387 px
- **THEN** elle s'affiche agrandie à 194 × 129 px (son grand côté : la moitié de 387), centrée ; le zoom et le
  déplacement marchent comme pour une grande

#### Scenario: Pas les stickers
- **WHEN** Hugo clique sur un sticker
- **THEN** rien ne s'ouvre

#### Scenario: Fermer au clavier
- **WHEN** Hugo ouvre une image avec Entrée puis appuie sur Échap
- **THEN** la visionneuse s'efface et le focus revient à la vignette

#### Scenario: Un clic sur l'image agrandie
- **WHEN** Hugo a zoomé l'image au-delà de sa place et clique sur une partie de l'image hors de sa place d'origine
- **THEN** la visionneuse reste ouverte ; un clic sur le fond la ferme

### Requirement: Zoom, déplacement et rotation de la visionneuse
La **molette** et le **pincement du pavé tactile** (Ctrl + molette) sur l'image MUST zoomer **l'image** autour du
pointeur (le point sous le pointeur y reste), sans faire défiler ni zoomer la page ou le panneau. Au clavier, dans la
visionneuse hors du champ de réponse, `+` MUST zoomer, `-` dézoomer et `0` revenir à l'ajustement de base. Aucun
indicateur de zoom. Le zoom MUST ne jamais descendre sous l'ajustement de base. Le zoom du navigateur (Ctrl + /
Ctrl −) n'est pas intercepté (accepté par l'utilisateur). Le pincement à deux doigts d'un écran tactile viendra plus
tard, avec un format mobile du panneau.

Une fois zoomée, l'image MUST se **déplacer** en la glissant (souris, doigt), bornée : plus petite que la zone
assombrie, elle y reste entière ; plus grande, elle la couvre sans bord vide. Un **double-clic sur l'image** MUST
basculer entre l'ajustement de base et « couvrir » (l'image remplit toute la zone assombrie, centrée, et passe sous
l'interface) ; un double-clic sur un contrôle ne bascule rien.

Une **poignée à chaque coin** de l'image (un petit point sombre, la même surface que les boutons ronds, visible au
survol de l'image et à son focus) MUST, saisie et tirée, **tourner** l'image librement autour de son centre et la
**zoomer** selon sa distance au centre (vers l'extérieur : plus grande ; vers l'intérieur : plus petite, jamais sous
l'ajustement de base) : un seul geste pour les deux. La pastille de rotation MUST tourner d'un quart de tour (⟲ 90° à
gauche, ⟳ 90° à droite), toujours dans son sens et de 90° exactement, sans jamais revenir en arrière en passant un
tour complet (l'angle se cumule : 270° puis ⟳ va à 360°, pas à 0° par −270°) ; « Remettre droit » MUST ramener l'image
au multiple de 360° le plus proche, par le plus court chemin. Zoom et rotation servent à regarder : jamais enregistrés,
ni envoyés.

Les contrôles MUST être placés aux coins de la **taille maximale de l'image** : l'image droite, ses proportions
gardées, aussi grande que la plus grande boîte le permet (au-delà de sa taille réelle pour une petite image), centrée
dans la boîte — sa taille avant tout zoom. Sous son coin bas gauche la pastille de **zoom** (« Dézoomer », « Zoomer »,
« Recentrer » : ajustée et centrée) et à sa droite la pastille de **rotation** ; sous son coin bas droit des boutons
ronds : « Copier l'image », « Télécharger », « Ouvrir dans un nouvel onglet » ; le ✕ au-dessus de son coin haut droit,
décalé vers la droite au-delà de l'encart s'il le couvrirait. Une petite image, montrée à sa taille (avec la taille
minimale), garde ses contrôles aux coins de sa taille maximale : ils ne se resserrent jamais au milieu. Ils ne bougent
ni quand l'image est zoomée, ni quand elle est tournée (l'image passe dessous). Quand la taille maximale est plus
étroite que les contrôles (une image en hauteur, un panneau étroit), leur rangée MUST prendre sa **largeur minimale**
(les deux pastilles, les trois boutons ronds et l'écart entre les deux groupes : 338 px), centrée sous l'image,
gardée dans la zone assombrie : les deux groupes ne se chevauchent jamais. Les contrôles MUST être des boutons ronds sombres éclaircis
(lisibles sur le fond assombri), les groupes une pastille arrondie, sur la surface de **verre** (flou, translucide ;
opaque sans `backdrop-filter`). Chaque bouton d'icône MUST avoir un libellé accessible, l'infobulle de la
bibliothèque, un anneau de focus visible et une cible d'au moins 32 × 32 px.

#### Scenario: Zoomer sur un détail
- **WHEN** Hugo tourne la molette vers le haut, le pointeur sur le visage en bas à gauche de la photo
- **THEN** la photo grandit autour de ce visage, qui reste sous le pointeur ; le chat dessous ne défile pas et la page
  ne zoome pas

#### Scenario: Les contrôles aux coins de l'image
- **WHEN** Hugo ouvre une photo de 1200 × 800
- **THEN** le ✕ est au-dessus de son coin haut droit, les pastilles sous son coin bas gauche, les boutons ronds sous
  son coin bas droit ; zoomée ou tournée, rien ne bouge

#### Scenario: Une petite image, les contrôles de sa taille maximale
- **WHEN** Hugo ouvre une petite image de 120 × 80, puis une photo de 1200 × 800
- **THEN** la petite est plus petite que la photo, mais le ✕, les pastilles et les boutons ronds sont exactement à la
  même place dans les deux cas (les mêmes proportions : la même taille maximale)

#### Scenario: Une image en hauteur
- **WHEN** Hugo ouvre une image de 600 × 900, moins large que les contrôles
- **THEN** le ✕ est au-dessus de son coin haut droit ; les pastilles et les boutons ronds forment une rangée de 338 px
  centrée sous l'image, sans se chevaucher

#### Scenario: Couvrir et revenir
- **WHEN** Hugo double-clique sur la photo, puis double-clique encore
- **THEN** la photo couvre toute la zone assombrie, passant sous l'encart et les contrôles, puis revient ajustée

#### Scenario: Tourner une photo prise de travers
- **WHEN** Hugo clique deux fois « ⟳ 90° », puis « Remettre droit »
- **THEN** la photo est à l'envers, puis droite de nouveau

#### Scenario: Un tour complet sans retour en arrière
- **WHEN** Hugo clique quatre fois « ⟳ 90° »
- **THEN** la photo tourne chaque fois de 90° vers la droite, la quatrième aussi (de 270° à 360°), sans repartir en
  arrière

#### Scenario: Un coin tiré vers l'extérieur
- **WHEN** Hugo saisit le coin bas droit de la photo et le tire en l'éloignant du centre, en tournant un peu
- **THEN** la photo tourne et grandit avec le geste ; tirée vers le centre, elle rapetisse sans passer sous
  l'ajustement de base

### Requirement: Copier, télécharger, ouvrir une image de la visionneuse
« **Copier l'image** » MUST mettre l'image dans le presse-papiers en **PNG**, tournée de l'**angle en cours**, quel
qu'il soit (quarts de tour et rotation libre ; le zoom ignoré) : le PNG a la taille de la boîte de l'image tournée, ses
coins transparents. Une **image animée envoyée** est copiée par sa première image (le Toast le dit : « Image copiée
(première image de l'animation) ») ; le **GIF d'un fournisseur** est copié par son **lien** (le GIF standard, sinon le
fichier montré, en texte) et le Toast dit « Lien du GIF copié ». Sinon le Toast MUST dire « Image copiée » ou, si le
navigateur refuse, pourquoi.

« **Télécharger** » MUST ouvrir un petit menu : « WebP (tel quel) » et « PNG » pour une image fixe ; « WebP (tel quel) »
et « GIF » pour une image animée envoyée d'au plus 60 images (`MediaView.frames`) ; au-delà, « WebP (tel quel) » seul et
une courte note dans le menu : « GIF indisponible pour une longue animation : télécharge-la en WebP. » ; « GIF » seul
pour le GIF d'un fournisseur. Le fichier MUST être l'image d'origine, sans la rotation ni le zoom : demandé au serveur
(`GET /media/:id/download?as=webp|png|gif`), sauf le GIF d'un fournisseur, pris directement chez lui (son GIF standard,
`GifRef.original` ; pour un GIF gardé avant ce champ — un récent, un favori, un ancien message —, déduit de son lien
quand le fournisseur le permet : GIPHY). Le fichier MUST être nommé par le panneau, qui connaît le message :
`slopesque-<auteur>-<date>.<ext>` (le nom actuel de l'auteur en minuscules, sans accents, en `[a-z0-9-]` ; la date et
l'heure du message dans le fuseau du joueur : `slopesque-lea-2026-11-30-1317.webp` ; sans lettre utilisable dans le nom,
`slopesque-<date>.<ext>`). Le nom du serveur (`slopesque-<id>.<ext>`) reste celui d'un lien direct. Un refus du
serveur MUST être dit tel quel dans un Toast.

« **Ouvrir dans un nouvel onglet** » MUST ouvrir la grande version (ou le lien du GIF) dans un nouvel onglet.

#### Scenario: Copier une photo tournée à la main
- **WHEN** Hugo tourne une photo de 1200 × 800 d'un quart de tour à droite, la tourne encore un peu à la main par un
  coin (30° en tout de plus), puis clique « Copier l'image »
- **THEN** le presse-papiers contient la photo en PNG tournée de 120°, dans un PNG à la taille de sa boîte tournée, aux
  coins transparents, et un Toast dit « Image copiée »

#### Scenario: Copier un GIF d'un fournisseur
- **WHEN** Hugo clique « Copier l'image » sur un GIF de GIPHY
- **THEN** le presse-papiers contient le lien du GIF et un Toast dit « Lien du GIF copié »

#### Scenario: Télécharger en PNG
- **WHEN** Hugo ouvre « Télécharger » sur une photo que Léa a envoyée le 30 novembre 2026 à 13:17 et choisit « PNG »
- **THEN** le navigateur télécharge la photo d'origine sous le nom `slopesque-lea-2026-11-30-1317.png`

#### Scenario: Une longue animation
- **WHEN** Hugo ouvre « Télécharger » sur une animation envoyée de 150 images
- **THEN** le menu propose « WebP (tel quel) » seul et dit « GIF indisponible pour une longue animation : télécharge-la
  en WebP. »

### Requirement: Encart de l'auteur dans la visionneuse
Un encart MUST montrer, en haut à gauche de la zone assombrie (pas de l'image), **toujours ouvert** : sur une ligne
l'**auteur** (son nom à sa couleur, « Toi » pour moi, comme dans le chat) et l'**heure** du message (`Timestamp` : la
date complète dans l'infobulle), puis en dessous, s'il en a un, le **texte** du message (liens, emoji, mentions comme
dans le chat). Ni chevron, ni repli, ni épingle ; sans texte, une seule ligne aux marges égales. Il MUST être sur la
même surface de **verre sombre** que les boutons ronds (texte clair, lisible quand l'image zoomée passe dessous). À
360 px, le même, plus compact.

#### Scenario: Lire le texte de la photo
- **WHEN** Hugo ouvre la photo envoyée avec « la vue depuis le refuge »
- **THEN** l'encart montre « Léa · 14:32 » et en dessous « la vue depuis le refuge », sans rien à survoler ni cliquer

### Requirement: Répondre depuis la visionneuse
Une **barre de réponse** MUST être en bas au centre de la zone assombrie, sur la même surface de **verre sombre** que
les boutons ronds (son champ sombre, son texte clair, son texte indicatif lisible ; opaque sans `backdrop-filter`), de
la largeur du champ du chat ; elle offre un champ, à sa droite un « + » (les **emoji** seulement : la fenêtre d'emoji
du chat) et « Envoyer ». Entrée ou « Envoyer » MUST envoyer une **réponse au message de l'image** (comme « Répondre »
dans le chat : sa citation au-dessus), avec les suggestions et les mentions du champ du chat (`@`, `:code:`) ; aucune
commande (« / » est du texte), aucune pièce jointe. Si le texte est **un seul emoji** (et rien d'autre) que je n'ai pas
encore mis en réaction, il MUST être ajouté en **réaction** au message de l'image au lieu d'une réponse ; un emoji
**déjà mis** en réaction MUST partir en **réponse** ; plusieurs emoji ou du texte font une réponse. L'envoi MUST laisser
la visionneuse ouverte (zoom et rotation gardés), vider le champ et confirmer par un court Toast, « Réponse envoyée » ou
« Réaction ajoutée » ; un refus du serveur le dit en Toast et garde le texte. Le texte de ce champ n'est pas gardé sur
l'appareil.

#### Scenario: Répondre à une photo
- **WHEN** Hugo écrit « magnifique » dans la barre de la visionneuse et appuie sur Entrée
- **THEN** la visionneuse reste ouverte, le champ se vide, un Toast dit « Réponse envoyée », et Léa voit « magnifique »
  qui cite sa photo

#### Scenario: Un emoji seul
- **WHEN** Hugo envoie « 😍 » depuis la visionneuse
- **THEN** 😍 s'ajoute aux réactions de la photo, aucun message n'est envoyé, un Toast dit « Réaction ajoutée »

#### Scenario: Un emoji déjà mis
- **WHEN** Hugo envoie de nouveau « 😍 » depuis la visionneuse
- **THEN** sa réaction reste, et « 😍 » part en réponse qui cite la photo ; un Toast dit « Réponse envoyée »

### Requirement: Image retirée pendant la visionneuse
La visionneuse MUST se fermer si l'image regardée disparaît (son auteur la retire en modifiant son message, le
message n'est plus là, l'aperçu perd son image), et un Toast MUST dire « L'image que tu regardais vient d'être
retirée : elle n'est plus disponible. ». Changer de salon la ferme sans message.

#### Scenario: Léa retire sa photo
- **WHEN** Hugo regarde la photo de Léa et Léa la retire de son message
- **THEN** la visionneuse de Hugo se ferme et le Toast le lui dit
