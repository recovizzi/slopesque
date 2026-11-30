## ADDED Requirements

### Requirement: Visionneuse d'image
Un clic sur une **image du chat**, un **GIF** (envoyé ou d'un fournisseur) ou l'**image d'un aperçu de lien** MUST
ouvrir la visionneuse ; un **sticker** jamais. L'image du message MUST prendre le focus et s'ouvrir aussi par Entrée.
Une seule image à la fois : pas de galerie, ni ← →.

La visionneuse MUST assombrir **tout le panneau sous son en-tête** (un fond sombre translucide), par-dessus le volet de
gauche et l'activité en cours ; l'en-tête reste visible. À l'ouverture, l'image MUST grandir depuis sa vignette
jusqu'à sa place (ou apparaître en fondu) ; à la fermeture, tout MUST s'effacer en fondu ; avec « Animations réduites »
(`prefers-reduced-motion`), rien ne bouge. À l'ouverture, l'image MUST tenir entière dans la zone laissée libre entre
l'encart (en haut) et les contrôles et la barre de réponse (en bas), centrée, sans dépasser sa taille réelle ; c'est
l'**ajustement de base**. La grande version (`MediaView.full`) MUST être montrée quand elle existe, sinon l'image du
chat.

La visionneuse MUST se fermer par un clic sur le fond assombri, par le **✕** (rond, au-dessus du coin haut droit de
l'image) et par **Échap** ; jamais par un clic sur l'image (même zoomée au-delà de sa place : c'est alors l'image, pas
le fond) ni sur un contrôle. Une fenêtre ouverte depuis elle (les emoji, le menu de téléchargement) se ferme d'abord
par Échap. Tant qu'elle est ouverte, le focus MUST rester en elle (Tab, Maj+Tab) ; à la fermeture il MUST revenir à la
vignette. Elle MUST être un dialogue modal nommé (`role="dialog"`, `aria-modal`, « Image de Léa »).

Elle MUST tenir dans le thème clair et le sombre, à la largeur habituelle et à 360 px, sans débordement horizontal.

#### Scenario: Ouvrir une image
- **WHEN** Hugo clique sur la photo que Léa a envoyée, dans le chat du volet pendant un Tarot
- **THEN** le panneau sous l'en-tête s'assombrit, volet et table compris, et la photo grandit depuis sa vignette
  jusqu'au milieu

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
Ctrl −) n'est pas intercepté (accepté par l'utilisateur).

Une fois zoomée, l'image MUST se **déplacer** en la glissant (souris, doigt), bornée : plus petite que la zone
assombrie, elle y reste entière ; plus grande, elle la couvre sans bord vide. Un **double-clic sur l'image** MUST
basculer entre l'ajustement de base et « couvrir » (l'image remplit toute la zone assombrie, centrée, et passe sous
l'interface) ; un double-clic sur un contrôle ne bascule rien.

Une **poignée à chaque coin** de l'image (visible au survol de l'image et à son focus) MUST la tourner librement quand
on la saisit. La pastille de rotation MUST tourner d'un quart de tour (⟲ 90° à gauche, ⟳ 90° à droite) et « Remettre
droit » MUST annuler toute rotation. Zoom et rotation servent à regarder : jamais enregistrés, ni envoyés.

Sous l'image, à gauche, la pastille de **zoom** (« Dézoomer », « Zoomer », « Recentrer » : ajustée et centrée) et à sa
droite la pastille de **rotation** ; à droite, des boutons ronds : « Copier l'image », « Télécharger », « Ouvrir dans un
nouvel onglet ». Les contrôles MUST être des boutons ronds sombres éclaircis (lisibles sur le fond assombri), les
groupes une pastille arrondie ; quand l'image zoomée ou tournée passe dessous, ils MUST prendre un effet de **verre**
(flou, translucide ; opaques sans `backdrop-filter`). Chaque bouton d'icône MUST avoir un libellé accessible,
l'infobulle de la bibliothèque, un anneau de focus visible et une cible d'au moins 32 × 32 px. Ils sont placés d'après
l'ajustement de base : ils ne bougent pas quand l'image grandit.

#### Scenario: Zoomer sur un détail
- **WHEN** Hugo tourne la molette vers le haut, le pointeur sur le visage en bas à gauche de la photo
- **THEN** la photo grandit autour de ce visage, qui reste sous le pointeur ; le chat dessous ne défile pas et la page
  ne zoome pas

#### Scenario: Couvrir et revenir
- **WHEN** Hugo double-clique sur la photo, puis double-clique encore
- **THEN** la photo couvre toute la zone assombrie, passant sous l'encart et les contrôles, puis revient ajustée

#### Scenario: Tourner une photo prise de travers
- **WHEN** Hugo clique deux fois « ⟳ 90° », puis « Remettre droit »
- **THEN** la photo est à l'envers, puis droite de nouveau

### Requirement: Copier, télécharger, ouvrir une image de la visionneuse
« **Copier l'image** » MUST mettre l'image dans le presse-papiers en **PNG**, tournée du quart de tour en cours (la
rotation libre et le zoom ignorés) ; un Toast MUST dire « Image copiée » ou, si le navigateur refuse, pourquoi.

« **Télécharger** » MUST ouvrir un petit menu : « WebP (tel quel) » et « PNG » pour une image fixe ; « WebP (tel quel) »
et « GIF » pour une image animée envoyée ; « GIF » seul pour le GIF d'un fournisseur. Le fichier MUST être l'image
d'origine, sans la rotation ni le zoom : demandé au serveur (`GET /media/:id/download?as=webp|png|gif`), sauf le GIF
d'un fournisseur, pris directement chez lui (son GIF standard). Le fichier MUST porter le nom donné par le serveur
(`slopesque-<id>.<ext>`) ; un refus du serveur MUST être dit tel quel dans un Toast. Le menu suit `MediaView.animated`.

« **Ouvrir dans un nouvel onglet** » MUST ouvrir la grande version (ou le lien du GIF) dans un nouvel onglet.

#### Scenario: Copier une photo tournée
- **WHEN** Hugo tourne la photo d'un quart de tour à droite, la tourne un peu à la main par un coin, puis clique
  « Copier l'image »
- **THEN** le presse-papiers contient la photo en PNG tournée d'un quart de tour, et un Toast dit « Image copiée »

#### Scenario: Télécharger en PNG
- **WHEN** Hugo ouvre « Télécharger » sur une photo et choisit « PNG »
- **THEN** le navigateur télécharge la photo d'origine en `.png`

### Requirement: Encart de l'auteur dans la visionneuse
Un encart MUST montrer, en haut à gauche de la zone assombrie (pas de l'image), vitré au fond assez plein pour rester
lisible quand l'image passe dessous, l'**auteur** (son nom à sa couleur, « Toi » pour moi, comme dans le chat), l'**heure**
du message (`Timestamp` : la date complète dans l'infobulle) et, s'il en a un, le **texte** du message (liens, emoji,
mentions comme dans le chat). Replié, il MUST tenir sur une ligne (auteur · heure) ; au survol (et au focus) il se
déplie et montre le texte ; un clic MUST l'**épingler** déplié, un autre le replier (un bouton le fait au clavier,
`aria-expanded`). À 360 px, le même, plus compact.

#### Scenario: Lire le texte de la photo
- **WHEN** Hugo survole l'encart « Léa · 14:32 » de la photo envoyée avec « la vue depuis le refuge »
- **THEN** l'encart se déplie et montre « la vue depuis le refuge » ; il se replie quand le pointeur s'en va, sauf
  après un clic

### Requirement: Répondre depuis la visionneuse
Une **barre de réponse** MUST être en bas au centre de la zone assombrie, vitrée au fond opaque, de la largeur du champ
du chat ; elle offre un champ, à sa droite un « + » (les **emoji** seulement : la fenêtre d'emoji du chat) et « Envoyer ».
Entrée ou « Envoyer » MUST envoyer une **réponse au message de l'image** (comme « Répondre » dans le chat : sa
citation au-dessus), avec les suggestions et les mentions du champ du chat (`@`, `:code:`) ; aucune commande (« / »
est du texte), aucune pièce jointe. Si le texte est **un seul emoji** (et rien d'autre), il MUST être ajouté en
**réaction** au message de l'image au lieu d'une réponse (déjà mise : elle reste, et le Toast le dit) ; plusieurs
emoji ou du texte font une réponse. L'envoi MUST laisser la visionneuse ouverte (zoom et rotation gardés), vider le
champ et confirmer par un court Toast, « Réponse envoyée » ou « Réaction ajoutée » ; un refus du serveur le dit en
Toast et garde le texte. Le texte de ce champ n'est pas gardé sur l'appareil.

#### Scenario: Répondre à une photo
- **WHEN** Hugo écrit « magnifique » dans la barre de la visionneuse et appuie sur Entrée
- **THEN** la visionneuse reste ouverte, le champ se vide, un Toast dit « Réponse envoyée », et Léa voit « magnifique »
  qui cite sa photo

#### Scenario: Un emoji seul
- **WHEN** Hugo envoie « 😍 » depuis la visionneuse
- **THEN** 😍 s'ajoute aux réactions de la photo, aucun message n'est envoyé, un Toast dit « Réaction ajoutée »

### Requirement: Image retirée pendant la visionneuse
La visionneuse MUST se fermer si l'image regardée disparaît (son auteur la retire en modifiant son message, le
message n'est plus là, l'aperçu perd son image), et un Toast MUST dire « L'image que tu regardais vient d'être
retirée : elle n'est plus disponible. ». Changer de salon la ferme sans message.

#### Scenario: Léa retire sa photo
- **WHEN** Hugo regarde la photo de Léa et Léa la retire de son message
- **THEN** la visionneuse de Hugo se ferme et le Toast le lui dit
