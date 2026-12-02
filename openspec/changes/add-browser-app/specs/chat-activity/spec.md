## MODIFIED Requirements

### Requirement: Liens dans les messages
Dans un message, une adresse MUST devenir un **lien** cliquable, d'un style propre (couleur d'accent, souligné). Est
une adresse : un texte qui commence par `http://` ou `https://`, ou un texte suivi d'un point et d'une **extension de
domaine connue** (`exemple.fr`, `fr.wikipedia.org/wiki/Tarot` ; liste de l'IANA en V1), avec son chemin éventuel.
Sans `http`, le lien MUST pointer vers `https://`. La ponctuation qui suit (point, virgule, parenthèse fermante non
ouverte dans le lien…) MUST rester hors du lien. Un nom de fichier (`photo.png`), un nom (`M.Dupont`) ou une adresse
e-mail ne MUST pas devenir un lien.

Un clic sur un **lien web** du chat (le texte d'un message, celui d'un message vu dans la visionneuse, le titre d'une
carte d'aperçu, le lien « Ouvrir » de la visionneuse vers l'image) (ou Entrée quand il a le focus) MUST ouvrir, contre le lien, un petit menu
de deux choix : **« Ouvrir dans le navigateur intégré »** (l'application Navigateur s'ouvre, ou s'affiche, sur cette
adresse) et **« Ouvrir dans un nouvel onglet »** (`noopener`, `noreferrer`). Le menu MUST se manier au clavier (le
premier choix en focus, ↑ ↓, Entrée ; Échap le ferme et rend le focus au lien) et se fermer par un clic ailleurs. Un
clic avec Ctrl, Maj, Alt ou Méta, ou du bouton du milieu, MUST garder le comportement du navigateur (un onglet, sans
menu).

#### Scenario: Une adresse sans http
- **WHEN** un joueur écrit « va sur example.com/page, merci »
- **THEN** « example.com/page » est un lien vers `https://example.com/page`, la virgule reste du texte

#### Scenario: Pas un lien
- **WHEN** un joueur écrit « j'ai envoyé photo.png à M.Dupont »
- **THEN** le message n'a aucun lien

#### Scenario: Ouvrir un lien dans le navigateur intégré
- **WHEN** Léa clique sur le lien `https://example.com/page` d'un message et choisit « Ouvrir dans le navigateur
  intégré »
- **THEN** l'application Navigateur s'affiche sur `https://example.com/page`

#### Scenario: La carte d'aperçu
- **WHEN** Léa clique sur le titre d'une carte d'aperçu
- **THEN** le même menu de deux choix s'ouvre ; Ctrl ou le bouton du milieu gardent l'onglet natif

#### Scenario: Au clavier
- **WHEN** Léa atteint le lien par Tab, appuie sur Entrée, puis sur Échap
- **THEN** le menu s'ouvre le premier choix en focus, puis se ferme et le focus revient au lien
