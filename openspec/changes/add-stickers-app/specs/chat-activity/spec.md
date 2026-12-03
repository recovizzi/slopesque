## MODIFIED Requirements

### Requirement: Fenêtre d'emoji
« Emoji » MUST ouvrir une fenêtre avec la liste complète des emoji Unicode, classés par catégorie comme dans les
sélecteurs des systèmes (Émoticônes, Corps et métiers, Animaux et nature, Nourriture et boissons, Voyages et lieux,
Activités, Objets, Symboles, Drapeaux), avec une recherche par mot en français, les emoji fréquemment utilisés, les
couleurs de peau, et une catégorie « Personnalisé » pour les emoji ajoutés à la partie, en dernier après les
Drapeaux. La fenêtre MUST s'ouvrir sur les Émoticônes, et le survol d'un emoji MUST montrer son nom et son code
(« visage riant aux larmes :rire: »). Choisir un emoji MUST l'écrire
là où est le curseur dans le message, la fenêtre restant ouverte ; un clic ailleurs ou Échap MUST la fermer. Les
données des emoji MUST être livrées avec l'extension (aucun appel à un CDN). Une ligne sous la liste MUST dire combien
le salon a d'emoji personnalisés (« 17 emoji du salon ») avec un bouton « Gérer », qui ferme la fenêtre et ouvre
l'application Stickers et emoji sur l'onglet Emoji.

#### Scenario: Chercher un emoji
- **WHEN** un joueur ouvre « + » → « Emoji » et tape « chat »
- **THEN** les emoji de chat s'affichent, et un clic en écrit un dans son message

#### Scenario: Ordre des onglets
- **WHEN** la partie a un emoji personnalisé et un joueur ouvre la fenêtre d'emoji
- **THEN** elle s'ouvre sur les Émoticônes, et « Personnalisé » est le dernier onglet, après les Drapeaux

#### Scenario: Gérer les emoji du salon
- **WHEN** un joueur clique « Gérer » sous la fenêtre d'emoji
- **THEN** la fenêtre se ferme et l'application Stickers et emoji s'ouvre sur l'onglet Emoji

### Requirement: Emoji personnalisés
Un fichier choisi ou glissé MUST pouvoir devenir un emoji de la partie (« Emoji » à côté de « Sticker » et « Image ») :
le joueur lui donne un nom (2 à 24 minuscules sans accent, chiffres ou `_`, proposé à partir du nom du fichier,
unique dans la partie). L'emoji MUST alors être disponible pour tous les joueurs de la partie, dans la catégorie
« Personnalisé » de la fenêtre d'emoji et en réaction ; `:nom:` dans un message MUST s'afficher comme son image. Son
ajout MUST être annoncé dans le chat. Il appartient au salon (commun à ses joueurs, gardé avec lui), **100 au plus** (un
ajout de plus est refusé, rien n'est retiré).

Tout joueur du salon MUST pouvoir **renommer** un emoji (application Stickers et emoji) : le serveur MUST réécrire ses
usages, `:ancien:` devenant `:nouveau:` dans les messages du salon (leur texte, sans marque « modifié ») et dans les
réactions, si bien que les anciens messages gardent l'image sous le nouveau nom, et MUST l'annoncer : « Léa a renommé
:ouf: en :pfiou: ». Tout joueur MUST pouvoir le **supprimer** : ses usages redeviennent le texte `:nom:` (messages et
réactions), qui se rebranche sur un emoji créé plus tard sous ce nom ; le serveur MUST l'annoncer : « Léa a supprimé
l'emoji :ouf: ». Dans ces deux annonces, les noms MUST être du **texte littéral** : jamais l'image, jamais réécrits par
un renommage suivant ; les autres emoji d'un message système restent des images.

#### Scenario: Ajouter un emoji
- **WHEN** un joueur glisse « Étoile filante.png », choisit « Emoji » et garde le nom proposé
- **THEN** `:etoile_filante:` est ajouté pour tous, annoncé dans le chat, et visible dans « Personnalisé »

#### Scenario: Renommer un emoji
- **WHEN** Léa renomme `:ouf:` en `:pfiou:` alors qu'un ancien message dit « enfin :ouf: » et porte la réaction `:ouf:`
- **THEN** le message dit « enfin :pfiou: » avec l'image, sa réaction est `:pfiou:`, et le chat annonce « Léa a renommé
  :ouf: en :pfiou: », les deux noms en texte

#### Scenario: Supprimer un emoji puis le recréer
- **WHEN** Léa supprime `:ouf:`, puis Tom ajoute un autre emoji nommé `ouf`
- **THEN** après la suppression, les anciens messages montrent le texte `:ouf:` ; après l'ajout, ils montrent la nouvelle
  image ; l'annonce « Léa a supprimé l'emoji :ouf: » garde le texte `:ouf:`

### Requirement: Envoyer une image ou un sticker
Une image, un sticker ou un GIF choisi (menu +, glisser-déposer, fenêtre des stickers ou des GIF) MUST d'abord
**attendre au-dessus du champ** (aperçu, type, ✕ pour le retirer) sans partir : Entrée l'envoie **avec le texte écrit**
(dans le même message, le texte sous l'image) ou seul ; une image de l'appareil n'est envoyée au serveur qu'à ce
moment.

#### Scenario: Une image et son texte
- **WHEN** je choisis une image, écris « la vue depuis le refuge » puis Entrée
- **THEN** un seul message part : l'image, et ce texte dessous

Un fichier choisi dans l'explorateur ou glissé sur le chat MUST afficher un aperçu de son contenu, avec en dessous le
choix « Sticker », « Image » ou « Emoji » (voir Emoji personnalisés). Pendant le glisser, le chat MUST indiquer où déposer le fichier. « Sticker » MUST
ajouter l'image à la bibliothèque de stickers du salon et l'envoyer en petit format (128 px au plus), ses proportions
gardées ; une bibliothèque pleine MUST le refuser avec son message dans l'aperçu. « Image » MUST l'envoyer tout de suite en grand format, ses proportions gardées, dans une taille maximale qui
ne déforme pas le chat. Un fichier qui n'est pas une image MUST afficher une erreur dans l'aperçu.

#### Scenario: Image glissée
- **WHEN** un joueur glisse une photo de 1400 × 900 sur le chat et choisit « Image »
- **THEN** la photo apparaît dans le chat, réduite à la taille maximale avec ses proportions

#### Scenario: Réutiliser un sticker
- **WHEN** un joueur a ajouté un sticker puis ouvre « + » → « Sticker » et clique dessus
- **THEN** le sticker est envoyé de nouveau, en petit format

#### Scenario: Bibliothèque de stickers pleine
- **WHEN** le salon a 60 stickers et un joueur choisit « Sticker » pour un fichier
- **THEN** l'aperçu dit que la bibliothèque est pleine, et aucun sticker n'est retiré

### Requirement: Bibliothèque de stickers
La bibliothèque de stickers MUST appartenir au salon et être commune à ses joueurs (gardée par le serveur avec le
salon), du plus récent au plus ancien, sans doublon, **60 au plus** : un ajout de plus est refusé, rien n'est retiré.
Le panneau des stickers du chat MUST seulement servir à en choisir un (aucune croix de suppression) et MUST avoir un
bouton « Gérer » qui ouvre l'application Stickers et emoji sur l'onglet Stickers, où tout joueur MUST pouvoir en
supprimer un (après confirmation). Un sticker supprimé MUST disparaître aussi des anciens messages du salon, remplacé
par « Sticker plus disponible » ; aucune annonce. Dans un autre salon, le joueur voit la bibliothèque de cet autre
salon.

#### Scenario: Supprimer un sticker
- **WHEN** un joueur supprime un sticker dans l'application Stickers et emoji et confirme
- **THEN** le sticker disparaît de la bibliothèque, et les messages qui l'avaient envoyé disent « Sticker plus
  disponible »

#### Scenario: Gérer depuis le chat
- **WHEN** un joueur ouvre « + » → « Sticker » puis clique « Gérer »
- **THEN** le panneau se ferme et l'application Stickers et emoji s'ouvre sur l'onglet Stickers

### Requirement: Réactions aux messages
Au survol du texte d'un message (pas des messages système), une barre de réaction MUST apparaître juste en dessous,
avec les 4 dernières réactions utilisées par le joueur (par défaut 👍 😂 😢 😡) puis un « + » qui ouvre la fenêtre
d'emoji. Une réaction utilisée MUST passer en première position de ces 4, la plus ancienne sortant de la liste. La
barre MUST apparaître en surimpression, collée sous le texte, centrée à l'endroit où le pointeur est entré dans le
message, sans déplacer le message, ses réactions ni les messages suivants (pas de saut de texte). Elle ne fait partie
ni de la zone de survol ni du fond assombri, qui ne couvrent que le texte ; elle MUST rester affichée quand le
pointeur passe du texte à la barre, et tant que la fenêtre d'emoji est ouverte pour ce message. Le chat MUST garder
assez de marge en bas pour la barre du dernier message. Sous le message, chaque réaction MUST
s'afficher avec son nombre à partir de 2 (seule, juste son emoji, plus étroit et plus lisible) ; celle du joueur MUST être mise en évidence et un clic MUST l'ajouter ou la retirer ; le
survol MUST montrer qui a réagi. Une réaction avec un emoji personnalisé MUST suivre son renommage (elle prend le
nouveau nom) ; celle d'un emoji supprimé s'affiche en texte `:nom:`.

#### Scenario: Réagir avec un autre emoji
- **WHEN** un joueur survole un message, clique « + » et choisit 🚀
- **THEN** 🚀 apparaît sous le message (sans nombre : seule réaction) et ses réactions récentes deviennent 🚀 👍 😂 😢

#### Scenario: Pas de saut
- **WHEN** le pointeur entre dans un message à 160 px de son bord gauche
- **THEN** la barre apparaît sous le texte, centrée à 160 px, et le message suivant ne bouge pas

#### Scenario: Aller du message à la barre
- **WHEN** le pointeur descend du texte du message jusqu'à la barre de réaction
- **THEN** la barre reste affichée et ses boutons sont cliquables

## ADDED Requirements

### Requirement: Grands emoji
Le chat MUST montrer en plus grand les emoji d'un message de joueur fait **seulement d'emoji** (standard, ou
personnalisés du salon ; les espaces ne comptent pas), au plus `BIG_EMOJI_MAX` d'entre eux (2 : « moins de trois »). Un texte avec un mot, un
code inconnu (`:inconnu:`), une image ou plus d'emoji que le seuil s'affiche à la taille normale. Le seuil MUST être une
seule constante nommée.

#### Scenario: Deux emoji
- **WHEN** Léa envoie « 😂 :bisou: »
- **THEN** les deux emoji s'affichent en grand dans le chat

#### Scenario: Trois emoji
- **WHEN** Léa envoie « 😂😂😂 »
- **THEN** ils s'affichent à la taille normale
