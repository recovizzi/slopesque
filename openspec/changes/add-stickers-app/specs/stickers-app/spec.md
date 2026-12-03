## ADDED Requirements

### Requirement: Application Stickers et emoji
L'application personnelle **Stickers et emoji** SHALL montrer la bibliothèque du salon : ses stickers et ses emoji
personnalisés, communs à tous ses joueurs (gardés par le serveur avec le salon). Elle MUST avoir deux onglets,
« Stickers n/60 » et « Emoji n/100 », dont le compte et la limite sont **toujours affichés** (le compte en rouge à la
limite), et un bouton « Ajouter » à droite des onglets. Elle MUST prendre toute sa scène : l'en-tête (onglets, puis la
recherche ou la ligne d'aide) reste en haut, la grille défile dessous. Sa mémoire, propre à chaque salon, MUST garder
l'onglet ouvert, le tri de chaque onglet et la fiche ouverte ; sans salon, elle dit de rejoindre un salon.

#### Scenario: Les deux onglets et leurs limites
- **WHEN** Léa ouvre l'application dans un salon de 42 stickers et 17 emoji
- **THEN** elle voit les onglets « Stickers 42/60 » et « Emoji 17/100 », la grille des stickers, et « Ajouter »

#### Scenario: Bibliothèque vide
- **WHEN** le salon n'a encore aucun sticker
- **THEN** l'onglet Stickers dit qu'il n'y en a aucun et comment en ajouter (Ajouter, glisser, coller), avec un bouton
  « Ajouter des stickers »

### Requirement: Grille, recherche et tri
Chaque onglet SHALL montrer ses éléments en **grille de tuiles** carrées (un emoji a son nom en dessous, un GIF le badge
« GIF »). L'onglet Emoji MUST avoir une **recherche** par nom (filtrée à la frappe, la partie trouvée surlignée,
« N emoji sur M », et sans résultat un message avec « Effacer la recherche ») ; l'onglet Stickers n'en a pas (les
stickers n'ont pas de nom) : une ligne d'aide prend sa place. Un **bouton de tri** MUST se trouver à côté de la
recherche (sur l'onglet Stickers, au bout de la ligne d'aide) et ouvrir un menu : pour les emoji, « Plus récents
d'abord », « Plus anciens d'abord », « Nom, de A à Z », « Nom, de Z à A », « GIF d'abord », « Images fixes d'abord » ;
pour les stickers, les mêmes sans le nom. « Format » groupe les GIF et les images fixes, le plus récent d'abord dans
chaque groupe ; la date est celle de l'ajout. Par défaut : le plus récent d'abord.

#### Scenario: Chercher un emoji
- **WHEN** Léa tape « ch » dans la recherche de l'onglet Emoji
- **THEN** seuls les emoji dont le nom contient « ch » restent, « ch » surligné, et « 2 emoji sur 17 » le dit

#### Scenario: Trier par format
- **WHEN** Léa choisit « GIF d'abord » dans le menu du tri des stickers
- **THEN** les stickers animés viennent d'abord, puis les images fixes, chacun du plus récent au plus ancien, et le
  menu coche « GIF d'abord »

### Requirement: Fiche d'un sticker ou d'un emoji
Un clic sur une tuile SHALL ouvrir sa **fiche à la place de la grille**, à toutes les largeurs du panneau, avec
« Tous les stickers » (ou « Tous les emoji ») pour revenir. La fiche MUST montrer l'image à la taille gardée (sticker
320 px au plus, emoji 128 px), sa taille, son poids, « animé » pour un GIF, « Ajouté par Léa le 2 déc. » et, s'il a été
modifié, « Modifié par Tom le 3 déc. » (« toi » quand c'est moi). Un sticker MUST proposer **Envoyer** (envoyé tout de
suite dans le chat, seul) et **Supprimer**. Un emoji MUST montrer son nom `:nom:` (avec un crayon) et proposer
**Envoyer** (le message `:nom:` envoyé tout de suite), **Insérer** (`:nom: ` écrit au curseur du champ du chat, le
tiroir du chat ouvert sur l'onglet Chat s'il est fermé), **Renommer** (le nom devient un champ sur place, « Annuler » et
« Renommer », l'erreur dessous : format ou nom pris, « Renommer » grisé tant qu'elle est là) et **Supprimer**. Une fiche
dont l'élément disparaît (supprimé par un autre) se referme sur la grille.

#### Scenario: Envoyer un sticker
- **WHEN** Léa ouvre la fiche d'un sticker et clique « Envoyer »
- **THEN** le sticker part aussitôt dans le chat, sans attendre au-dessus du champ

#### Scenario: Insérer un emoji
- **WHEN** Léa, le tiroir du chat fermé, clique « Insérer » sur la fiche de `:bisou:`
- **THEN** le tiroir s'ouvre sur le Chat et le champ contient `:bisou: ` au curseur

### Requirement: Ajouter des images
« Ajouter » SHALL ouvrir le sélecteur de fichiers de l'appareil (plusieurs à la fois) ; **glisser** des images sur
l'application ou les **coller** (Ctrl+V, l'application ayant le focus) MUST faire pareil. Les fichiers arrivent dans une
**liste de revue** à la place de la grille : par fichier, un choix **Sticker / Emoji** (par défaut l'onglet ouvert), le
nom et le poids du fichier, ✕ pour l'écarter, l'aperçu à la taille finale (« Gardé en 320 × 220 · animé ») ; pour un
emoji, un **nom proposé d'après le fichier**, vérifié (2 à 24 minuscules, chiffres ou `_`, libre dans le salon et dans
la liste) ; pour un sticker, « Envoyer aussi dans le chat » (un message par sticker, dans l'ordre). En bas, le résumé
(« 1 sticker, 2 emoji · pour tout le salon »), « Annuler » et « Ajouter les 3 », grisé tant qu'un nom est à corriger ou
que la liste dépasse les places libres. Les formats et les poids sont ceux des images du chat ; un GIF garde son
animation, en sticker comme en emoji ; un fichier refusé garde son erreur sur sa carte.

#### Scenario: Plusieurs fichiers
- **WHEN** Léa, sur l'onglet Stickers, choisit trois images
- **THEN** la liste de revue montre trois cartes en « Sticker », et « Ajouter les 3 » les ajoute à la bibliothèque

#### Scenario: Un nom pris
- **WHEN** une carte en « Emoji » propose `gg`, déjà le nom d'un emoji du salon
- **THEN** la carte le dit sous le nom, et « Ajouter » reste grisé jusqu'à ce qu'il change

#### Scenario: Trop de fichiers pour la place libre
- **WHEN** le salon a 59 stickers et Léa en met trois dans la liste
- **THEN** la liste dit « 1 place libre : retire 2 stickers de la liste » et « Ajouter » reste grisé

### Requirement: Bibliothèque pleine
Une bibliothèque pleine (60 stickers, 100 emoji) MUST **refuser** un ajout, sans retirer un autre élément : dans
l'application, le compte est en rouge, « Ajouter » est grisé (sa bulle d'aide le dit) et une note en tête de grille dit
de supprimer un élément ; le serveur refuse aussi tout ajout de plus (depuis le chat compris) avec ce message : « La
bibliothèque est pleine : 60 stickers sur 60. Supprime un sticker pour en ajouter un autre. » (pour les emoji :
« 100 emoji sur 100 », « un emoji »).

#### Scenario: Soixante stickers
- **WHEN** le salon a 60 stickers et Tom ajoute une image en « Sticker » depuis le chat
- **THEN** l'ajout est refusé avec le message de la bibliothèque pleine, et aucun sticker n'est retiré

### Requirement: Droits et confirmations
Tous les joueurs du salon SHALL avoir tous les droits sur tout son contenu personnalisé. **Supprimer** MUST toujours
demander une confirmation (l'image, l'auteur et le modificateur, la conséquence) ; renommer un emoji ou supprimer un
élément **que je n'ai pas ajouté** MUST le dire (« Cet emoji a été ajouté par Léa (et modifié par Tom), pas par toi. Le
renommer pour tout le salon ? ») et son bouton dit la portée (« Renommer pour tout le salon », « Supprimer pour tout le
salon ») ; un élément d'un compte disparu compte comme celui d'un autre (« un ancien joueur »). Renommer **mon propre**
emoji ne demande rien.

#### Scenario: Renommer l'emoji d'un autre
- **WHEN** Tom renomme `:bisou:`, ajouté par Léa
- **THEN** une confirmation dit qu'il a été ajouté par Léa, pas par lui, avec « Renommer pour tout le salon »

#### Scenario: Supprimer son propre sticker
- **WHEN** Léa clique « Supprimer » sur un sticker qu'elle a ajouté
- **THEN** une confirmation « Supprimer ce sticker ? » dit qu'il disparaîtra aussi des anciens messages, et rien n'est
  supprimé avant « Supprimer »

### Requirement: Application hors ligne
Sans connexion au serveur, les actions de l'application (Ajouter, Envoyer, Insérer, Renommer, Supprimer) MUST être
grisées (« Pas de connexion au serveur. ») et la liste de revue MUST être abandonnée ; la grille et les fiches restent
visibles.

#### Scenario: Connexion perdue pendant une revue
- **WHEN** la connexion tombe pendant que Léa a deux fichiers dans la liste de revue
- **THEN** la liste est abandonnée et « Ajouter » est grisé jusqu'au retour de la connexion
