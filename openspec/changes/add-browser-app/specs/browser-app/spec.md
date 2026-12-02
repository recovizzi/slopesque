## ADDED Requirements

### Requirement: Application Navigateur
L'application personnelle **Navigateur** SHALL ouvrir un site par son adresse dans la scène, sous le seul contrôle de
son joueur (rien n'est montré aux autres), et on MUST pouvoir y naviguer normalement (liens, formulaires). Le site
MUST être affiché dans un cadre restreint : il ne peut naviguer ni le panneau ni la page visitée. En haut, une barre
SHALL montrer, de gauche à droite : une **pastille** du protocole de l'adresse actuelle (« https » verte avec un
cadenas, « http » grise ; aucune sans site), le **champ d'adresse**, **Recharger**, **Partager** et **Signet** (des
boutons à icône nommés). Masquée derrière une autre application ou le salon, l'application MUST garder le site dans
son état.

#### Scenario: Ouvrir un site
- **WHEN** Léa écrit « fr.wikipedia.org » dans le champ et appuie sur Entrée
- **THEN** le site s'affiche sous la barre, la pastille dit « https » en vert, le champ montre
  `https://fr.wikipedia.org/`

#### Scenario: Recharger
- **WHEN** Léa clique sur Recharger
- **THEN** le site se recharge à son adresse actuelle

### Requirement: Adresse saisie, sans recherche
Entrée dans le champ SHALL ouvrir ce qui est écrit. Une adresse `http://` ou `https://` MUST s'ouvrir telle quelle ;
sans schéma, un nom de domaine (un point suivi d'une extension de lettres), `localhost` ou une adresse IPv4, avec un
port et un chemin éventuels, MUST s'ouvrir en `https://`. Un autre schéma MUST être refusé (« Seules les adresses
http:// et https:// s'ouvrent ici. »). Un texte qui n'est pas une adresse (un espace, aucun point…) MUST être refusé
avec un message clair sous la barre, sans recherche : « « … » n'est pas une adresse (ex. fr.wikipedia.org). La
recherche n'est pas disponible pour l'instant. » Rien ne change alors dans le cadre.

#### Scenario: Un mot
- **WHEN** Léa écrit « tarot règles » et appuie sur Entrée
- **THEN** un message dit que ce n'est pas une adresse et que la recherche n'est pas disponible ; le site affiché ne
  change pas

### Requirement: Signets et suggestions
Le bouton Signet SHALL ajouter l'adresse actuelle aux signets, ou l'en retirer si elle y est (bouton enfoncé). Au
focus du champ, les signets MUST s'afficher en suggestions sous lui, filtrés à la frappe (l'adresse contient le texte,
sans tenir compte de la casse), chacun avec une ✕ qui le retire. ↑ et ↓ MUST choisir une suggestion ; **Tab** MUST
appliquer la suggestion choisie (la première dès que le texte filtre) en remplissant le champ, sans l'ouvrir ; sans
suggestion choisie, Tab passe au contrôle suivant. Un **clic** sur une suggestion MUST l'ouvrir. **Entrée** MUST
ouvrir le texte du champ, jamais une suggestion. Échap MUST fermer la liste.

#### Scenario: Tab applique, Entrée non
- **WHEN** Léa a le signet `https://jeux.example/regles`, écrit « jeux » puis appuie sur Entrée
- **THEN** « jeux » est refusé (pas une adresse) : la suggestion n'a pas été prise
- **WHEN** elle écrit « jeux » puis appuie sur Tab, puis Entrée
- **THEN** Tab remplit le champ de `https://jeux.example/regles`, Entrée l'ouvre

#### Scenario: Retirer un signet depuis les suggestions
- **WHEN** Léa clique sur la ✕ d'une suggestion
- **THEN** le signet est retiré, la liste reste ouverte sans lui

### Requirement: Mémoire du Navigateur
Les signets (la plus récente en tête, 50 au plus) et la dernière adresse ouverte SHALL être gardés dans la mémoire de
l'application sur l'appareil, partagée entre les salons : le panneau rouvert retrouve le site et les signets. Fermer
l'application MUST les effacer ; sa confirmation le dit (« Tes signets et la dernière adresse seront perdus. »).

#### Scenario: Panneau rouvert
- **WHEN** Léa ferme le panneau pendant qu'un site est ouvert dans le Navigateur, puis le rouvre
- **THEN** le Navigateur rouvre ce site, ses signets sont là

### Requirement: Fond par défaut
Sans site ouvert, la scène du Navigateur SHALL montrer un fond par défaut : l'icône de l'application sur un halo
doux de sa couleur, « Ouvre un site », une ligne d'aide (« Écris son adresse ci-dessus, par exemple
fr.wikipedia.org. ») et, s'il y en a, les signets à ouvrir d'un clic.

#### Scenario: Première ouverture
- **WHEN** Léa ouvre le Navigateur pour la première fois
- **THEN** la scène montre le fond par défaut, le champ est vide

### Requirement: Site incompatible ou injoignable
Un site qui refuse d'être affiché dans un cadre (`X-Frame-Options`, CSP `frame-ancestors`) SHALL être remplacé,
quand le suivi de navigation est accordé, par une **erreur de compatibilité** : « Ce site refuse d'être affiché ici »,
son adresse, l'invitation à changer d'adresse et « Ouvrir dans un nouvel onglet ». Une page `http://` bloquée parce
que la page visitée est en `https://` MUST le dire de même (« Une page http ne s'affiche pas ici quand la page ouverte
est en https »). Un site qui ne se charge pas pour une autre raison MUST montrer « Ce site ne s'est pas chargé », la
raison du navigateur, « Réessayer » et « Ouvrir dans un nouvel onglet ». Sans suivi, le navigateur montre sa propre
page d'erreur dans le cadre.

#### Scenario: Un site qui refuse le cadre
- **WHEN** Léa ouvre l'adresse d'un site qui envoie `X-Frame-Options: DENY`
- **THEN** une carte « Ce site refuse d'être affiché ici » remplace le cadre ; elle écrit une autre adresse et ce site
  s'affiche

### Requirement: Suivi de navigation
Le Navigateur SHALL suivre l'adresse du site pendant la navigation (le champ et la pastille suivent les liens
cliqués) grâce à la permission **facultative** `webNavigation` du navigateur, absente à l'installation (aucun
avertissement). Elle MUST être demandée à la première ouverture d'une adresse, depuis ce geste. Refusée (ou retirée,
ou hors d'un onglet), le site s'affiche quand même mais une note sous la barre MUST dire que l'adresse n'est pas
suivie et que le partage est bloqué, avec un bouton **« Autoriser le suivi »** qui la redemande ; elle n'est plus
demandée d'elle-même tant que l'application reste ouverte.

#### Scenario: Suivi accordé
- **WHEN** Léa accepte la permission puis clique sur un lien du site
- **THEN** le champ montre l'adresse de la nouvelle page

#### Scenario: Suivi refusé
- **WHEN** Léa refuse la permission
- **THEN** le site s'affiche, la note dit que le partage est bloqué ; « Autoriser le suivi » redemande la permission

### Requirement: Partager l'adresse dans le chat
Partager SHALL envoyer l'adresse actuelle (suivie) dans le chat du salon, comme un message de son joueur (un lien,
avec son aperçu), et le confirmer (« Adresse partagée dans le chat »). Partager MUST être désactivé, sa raison dans
son infobulle, sans suivi (« Autorise le suivi de navigation pour partager : sans lui, l'adresse affichée peut ne
plus être celle de la page. »), hors d'un salon, sans site ou sur une erreur.

#### Scenario: Partager
- **WHEN** Léa, le suivi accordé, a navigué jusqu'à une page et clique sur Partager
- **THEN** l'adresse de cette page apparaît dans le chat, envoyée par Léa
