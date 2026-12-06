## ADDED Requirements

### Requirement: Application Propositions
Le panneau SHALL offrir l'application personnelle **Propositions** : le petit forum du salon où chacun publie une
proposition écrite avec le Texte riche et où tous disent leur envie en couronnes. Elle MUST montrer les propositions
du salon où je suis, et elles seules ; changer de salon MUST montrer celles du nouveau salon. Sans salon, elle MUST
dire « Rejoins un salon pour voir ses propositions. ». Hors ligne, ce qui est affiché MUST rester lisible, et les
couronnes, la publication, la modification, la suppression et le CSV MUST être grisés avec « Pas de connexion au
serveur. ».

#### Scenario: Les propositions du salon
- **WHEN** Léa ouvre Propositions dans « Les amis du jeudi », puis passe dans un autre salon
- **THEN** elle voit d'abord les propositions du premier salon, puis celles du second, jamais les deux mêlées

#### Scenario: Sans salon
- **WHEN** Léa ouvre Propositions sans être dans un salon
- **THEN** l'application dit « Rejoins un salon pour voir ses propositions. »

### Requirement: Liste des propositions
L'application SHALL remplir son volet : en tête, **sur une seule ligne**, son icône et « Propositions » (pas le nom du salon), et **à
droite** « CSV » (icône et bouton petits) ; dessous, le choix « Par date | Par couronnes » (« Par date » à chaque ouverture) et le nombre de
propositions ; puis les cartes repliées, 20 par page, « Afficher les plus anciennes » au bout (« C'est tout pour ce
salon. » quand il n'en reste plus) ; en bas, fixes, « Une idée à proposer ? » (masqué à 360 px) et « Nouvelle
proposition ». Sans proposition, un état vide MUST dire « Aucune proposition dans ce salon pour l'instant. Un jeu, un
film, une sortie, une idée ? Propose-la : chacun dira son envie avec des couronnes. » avec « Nouvelle proposition »,
et « CSV » MUST être grisé (« Rien à télécharger pour l'instant. »). L'état vide ajoute, discrète, « Les
propositions restent 30 jours. ».

#### Scenario: Une page de plus
- **WHEN** le salon a 27 propositions et Léa arrive au bout de la liste
- **THEN** « Afficher les plus anciennes » ajoute les 7 dernières, sans doublon

#### Scenario: Salon sans proposition
- **WHEN** Léa ouvre Propositions dans un salon qui n'en a aucune
- **THEN** l'état vide propose « Nouvelle proposition » et « CSV » est grisé avec sa raison

### Requirement: Carte d'une proposition
Chaque proposition SHALL être une carte repliée, celle d'un document du chat en plus court : l'avatar et le nom de
l'auteur (« Toi » pour moi, « un ancien joueur » pour un compte supprimé), « il y a 26 min » (la date complète en
bulle), « · modifiée » s'il y a lieu ; le titre ; ses deux premières lignes de texte qui s'effacent ; la vignette fixe
de sa première image ; en pied, les couronnes, leurs mots et « Lire ». Un clic sur le titre ou le texte (ou Entrée,
Espace) MUST ouvrir le lecteur. **Pour l'auteur seulement**, pendant les 15 minutes qui suivent la publication
(horloge du serveur), la carte MUST montrer « encore N min », « Modifier » et « Supprimer » ; après, aucun des deux.

#### Scenario: Les boutons de l'auteur
- **WHEN** Léa a publié une proposition il y a 4 minutes
- **THEN** sa carte montre « encore 11 min », « Modifier » et « Supprimer » pour elle, et ni l'un ni l'autre pour Max

#### Scenario: Après 15 minutes
- **WHEN** 15 minutes ont passé depuis la publication
- **THEN** « Modifier » et « Supprimer » disparaissent de la carte de Léa

### Requirement: Envie en couronnes
Chaque joueur SHALL pouvoir donner son envie à chaque proposition du salon, **la sienne comprise**, de 0 à 10 par
demi-couronnes (cinq couronnes vides, à moitié ou pleines), et la **changer à tout moment**, sans limite de temps. Un
clic sur la moitié gauche d'une couronne MUST donner sa demi-couronne, sur la moitié droite la couronne pleine ;
appuyer et glisser MUST faire suivre la valeur et l'envoyer une seule fois, au relâcher ; **0 MUST se donner en
glissant à gauche au-delà de la première couronne**, sans bouton dédié ; un appui à côté des couronnes ne MUST rien
faire. Le serveur MUST refuser une valeur qui n'est pas un entier de 0 à 10. Avant mon avis, les mots MUST dire
« Ton envie ? » et le nombre d'avis (« 4 avis », « sois le premier ») ; après, « Toi : 7/10 » et « les autres : 6,4/10
· 5 avis » (« premier avis » si personne d'autre).

#### Scenario: Une demi-couronne
- **WHEN** Max clique la moitié gauche de la troisième couronne d'une proposition
- **THEN** son envie est 5/10 (deux couronnes et demie)

#### Scenario: Zéro par le glissé
- **WHEN** Max appuie sur la deuxième couronne et glisse à gauche au-delà de la première avant de relâcher
- **THEN** son envie est 0/10

#### Scenario: L'auteur note
- **WHEN** Léa note sa propre proposition 9/10
- **THEN** son avis compte comme celui des autres, et elle voit alors la moyenne des autres

#### Scenario: Changer d'avis plus tard
- **WHEN** Max change son avis d'une proposition publiée il y a trois semaines
- **THEN** le serveur l'accepte et la moyenne suit

### Requirement: Moyenne cachée jusqu'à mon avis
Le serveur SHALL n'envoyer la moyenne des autres d'une proposition (et leur nombre) qu'à un joueur qui l'a notée
(règle 4) : ni la liste, ni la lecture, ni la réponse d'une note, ni le direct ne MUST la porter avant ; le nombre
d'avis de tous, lui, MUST être envoyé à tous. L'interface MUST la montrer en **or fondu dans les mêmes couronnes**
jusqu'à la moyenne (continue) et par **un trait fin** à la moyenne, visible aussi dans mes couronnes pleines. Le CSV
est l'exception (voir « Export CSV »).

#### Scenario: Avant de noter
- **WHEN** Max lit une proposition qu'il n'a pas notée et que 4 autres ont notée
- **THEN** il voit « Ton envie ? · 4 avis » et aucune réponse du serveur ne contient leur moyenne

#### Scenario: Après avoir noté
- **WHEN** Max la note 3/10 et que les autres ont 8,4 de moyenne
- **THEN** la réponse du serveur porte 8,4 et l'or fondu va au-delà de ses couronnes jusqu'à 4,2 couronnes, le trait
  à cet endroit

### Requirement: Ordre des propositions
« Par date » SHALL montrer les plus récentes d'abord. « Par couronnes » SHALL montrer d'abord les propositions que
**j'ai notées**, par moyenne de tous les avis décroissante (à égalité : plus d'avis, puis plus récente), puis, sous
« Pas encore notées par toi — leur moyenne reste cachée jusqu'à ton avis », celles que je n'ai pas notées, par date :
l'ordre ne MUST jamais trahir une moyenne cachée. Une note ne MUST pas déplacer une carte déjà affichée ; l'ordre se
recalcule au changement d'ordre ou à la réouverture.

#### Scenario: Par couronnes
- **WHEN** Max a noté A (moyenne 8) et B (moyenne 6), pas C (moyenne 9), et choisit « Par couronnes »
- **THEN** l'ordre est A, B, puis l'intertitre, puis C

### Requirement: Lire une proposition
« Lire » SHALL ouvrir la proposition entière dans le lecteur du Texte riche (sur toute la zone sous l'en-tête,
le même rendu, les liens par le menu du chat, une image dans la visionneuse) : en tête, l'auteur, « Proposition »,
l'heure et « (modifiée à …) » ; en pied, les couronnes en grand et leurs mots, et pour l'auteur pendant les
15 minutes, « Modifier · encore N min » et « Supprimer ». Le lecteur MUST suivre la proposition en direct, se fermer
avec « Cette proposition n'est plus disponible. » si elle est supprimée, et se fermer au changement de salon.

#### Scenario: Noter depuis le lecteur
- **WHEN** Max lit une proposition et lui donne 4 couronnes dans le pied du lecteur
- **THEN** son avis est enregistré et sa carte dans la liste le montre aussi

### Requirement: Écrire une proposition
« Nouvelle proposition » SHALL ouvrir, à la place de la liste, **l'éditeur du Texte riche** avec toutes ses fonctions
d'écriture, en mode proposition : en tête « ‹ Propositions » et « Nouvelle proposition » ; le titre **obligatoire**
(« Titre (obligatoire) ») ; « Publier » grisé avec sa raison — d'abord « Donne un titre à ta proposition. », puis
celles du Texte riche ; l'aperçu « Telle que le salon la lira » et son action « Publier la proposition ». Les
mentions MUST être celles des membres du salon, sans `@everyone` ni `@activity`. Le brouillon MUST être gardé sur
l'appareil, un par salon. Publiée, la proposition MUST arriver en haut de la liste, avec « Proposition publiée.
Modifiable ou supprimable pendant 15 minutes. », et le brouillon MUST être vidé. Le serveur MUST refuser une
proposition sans titre et appliquer le format et les limites d'un document du Texte riche.

#### Scenario: Titre vide
- **WHEN** Léa écrit un texte sans titre
- **THEN** « Publier » est grisé, sa bulle dit « Donne un titre à ta proposition. »

#### Scenario: Publiée
- **WHEN** Léa publie « Des tapis de table au choix »
- **THEN** tout le salon la voit en haut de sa liste et une ligne de publication arrive dans le chat

### Requirement: Modifier une proposition
L'auteur SHALL pouvoir modifier sa proposition selon la règle d'un document du chat : « Modifier » pendant les
15 minutes qui suivent la publication ; le serveur note l'ouverture et accepte l'enregistrement 15 minutes après
elle (`docSaveCheck`). L'éditeur MUST s'ouvrir sur elle avec le bandeau « Modifier ta proposition · publiée à HH:MM ·
modifiable encore N min · tout le monde verra « modifiée » », « Annuler » (qui demande si quelque chose a changé) et
« Enregistrer » ; le brouillon en cours MUST être mis de côté et revenir après. Tous MUST voir « modifiée » ; les avis
MUST rester.

#### Scenario: Ouverte à la 14ᵉ minute
- **WHEN** Léa ouvre la modification à la 14ᵉ minute et enregistre à la 20ᵉ
- **THEN** le serveur accepte

#### Scenario: Trop tard
- **WHEN** Léa tente d'ouvrir la modification à la 16ᵉ minute
- **THEN** le serveur refuse : « Cette proposition ne peut plus être modifiée. »

### Requirement: Supprimer une proposition
L'auteur SHALL pouvoir supprimer sa proposition pendant les 15 minutes qui suivent sa publication, après la
confirmation « Supprimer ta proposition ? » (« « titre » disparaît pour tout le monde, avec ses N avis. Possible encore
N min. »). La suppression MUST retirer ses avis, sa ligne de publication du chat et libérer ses images. Après les
15 minutes, seule la console d'admin MUST pouvoir la supprimer.

#### Scenario: Supprimée à temps
- **WHEN** Léa supprime sa proposition à la 10ᵉ minute
- **THEN** elle disparaît pour tous, sa ligne aussi, avec « Proposition supprimée. »

#### Scenario: Refusée après
- **WHEN** Léa demande la suppression à la 16ᵉ minute
- **THEN** le serveur refuse : « Cette proposition ne peut plus être supprimée. »

### Requirement: Export CSV
« CSV » SHALL télécharger, pour tout joueur du salon, toutes les propositions du salon dans un fichier
`slopesque-propositions-<salon>-<AAAA-MM-JJ>.csv` : UTF-8 avec BOM, « ; » entre les champs, lignes CRLF, **une
ligne par proposition** : le texte tient sur une ligne (chaque saut de ligne ou suite de lignes vides devient « / »,
chaque ligne rognée, les lignes vides retirées, les tabulations en espaces), **tout champ texte toujours entre
guillemets** (guillemets doublés : titre, auteur, dates, texte, liens ; vide quand il n'y a rien), les nombres (id,
images, avis, moyenne à virgule, mon avis) sans ; tout champ texte qui commence par `=`, `+`, `-` ou `@` préfixé de `'`
avant les guillemets (jamais une formule). Colonnes :
`id ; titre ; auteur ; publiée le ; modifiée le ; texte ; images ; liens ; avis ; moyenne /10 ; mon avis /10` (dates
ISO 8601, le texte brut sans le titre, le nombre de médias, les adresses des liens). **Exception volontaire à la règle
4** (décision de l'utilisateur) : la moyenne et le nombre d'avis MUST y être pour chaque proposition, que je l'aie
notée ou non. Un Toast MUST dire « N propositions exportées (CSV) ».

#### Scenario: Les moyennes de toutes
- **WHEN** Max télécharge le CSV d'un salon de 9 propositions dont il en a noté 4
- **THEN** le fichier a 9 lignes, chacune avec sa moyenne et son nombre d'avis, et « mon avis » rempli sur 4

### Requirement: Propositions en direct
Le serveur SHALL envoyer au salon chaque proposition publiée, modifiée ou supprimée et chaque changement d'avis,
sans numéro d'évènement ; le changement d'avis MUST être envoyé à chacun tel qu'il peut le voir (la moyenne des autres
seulement à qui a noté). Une proposition publiée MUST arriver en haut de la liste ; une reconnexion ou un changement
de salon MUST recharger la première page. Quand l'application est ouverte sans être montrée, une nouvelle proposition
MUST mettre le point rouge sur sa bulle.

#### Scenario: Le nombre d'avis bouge
- **WHEN** Inès note une proposition que Max n'a pas notée
- **THEN** Max voit « 5 avis » au lieu de « 4 avis », sans moyenne

### Requirement: Limites des propositions
Le serveur SHALL limiter la publication et la modification à 6 par 10 minutes et par joueur (« Doucement : trop de
propositions. »), les notes au débit des réactions, et un salon à 200 propositions (« Ce salon a atteint 200 propositions. »).

#### Scenario: Le salon est plein
- **WHEN** un salon a 200 propositions et Léa en publie une autre
- **THEN** le serveur refuse avec ce message et son brouillon reste
