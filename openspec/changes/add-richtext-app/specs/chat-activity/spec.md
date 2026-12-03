## ADDED Requirements

### Requirement: Document dans le chat
Un document envoyé depuis l'application Texte riche MUST être **un message** de son auteur (son nom, ses réactions, ses
réponses, son heure, comme les autres) qui contient une **carte repliée** : l'icône de l'application dans sa couleur,
le titre (sinon la première ligne du texte), « Texte riche · N caractères · N images » (les médias comptés : « 1 GIF »,
« 2 stickers » selon le cas), les quatre premières lignes du texte qui s'effacent, le premier média en vignette de
76 px (une image animée figée sur sa première image), et « Lire en entier ». Pour son auteur, 15 minutes après l'envoi,
la carte MUST offrir « Modifier » et le temps restant. Modifié, il MUST dire « (modifié à HH:MM) ». Une mention de moi
n'importe où dans le document MUST marquer le message comme une mention (bord et fond du chat, pastilles en bleu). Un
document MUST compter comme un message dans les non-lus. Une réponse à un document MUST citer son titre. Un sticker
supprimé de la bibliothèque devient « Sticker plus disponible » dans les documents ; un emoji renommé y est réécrit
comme dans les messages.

#### Scenario: La carte chez un autre joueur
- **WHEN** Léa envoie « Règles maison du Tarot » (1 724 caractères, 4 images, une mention de Hugo)
- **THEN** Hugo voit un message de Léa avec la carte « Règles maison du Tarot · Texte riche · 1 724 caractères ·
  4 images », le début du texte, la vignette de la première image et « Lire en entier », marqué comme une mention

#### Scenario: Sans titre
- **WHEN** Léa envoie un document sans titre qui commence par « Pour qu'on arrête de se disputer »
- **THEN** la carte et la citation d'une réponse disent « Pour qu'on arrête de se disputer »

### Requirement: Lire un document en entier
« Lire en entier » MUST ouvrir le document dans la grande fenêtre de lecture (par-dessus le panneau sous son en-tête),
en lecture seule, qui défile : en tête l'auteur, « Texte riche », l'heure et « (modifié à …) » s'il l'a été, ✕ ; le
document entier (les GIF animés, les cases à cocher **en lecture seule**) ; en pied les réactions du message,
« Réagir » (la fenêtre d'emoji) et « Répondre » (le lecteur se ferme, la réponse attend dans le champ du chat). Un clic
sur un lien MUST ouvrir le menu du chat (Navigateur intégré ou nouvel onglet) ; un clic sur une image, la visionneuse.
Le lecteur MUST suivre en direct une modification de son auteur, et se fermer si le message disparaît.

#### Scenario: Lire et répondre
- **WHEN** Hugo clique « Lire en entier », lit jusqu'au bout et clique « Répondre »
- **THEN** le lecteur se ferme et le champ du chat attend sa réponse, citant « Règles maison du Tarot »

#### Scenario: Une case dans le lecteur
- **WHEN** Hugo clique une case à cocher du document
- **THEN** rien ne change : les cases sont celles fixées par Léa
