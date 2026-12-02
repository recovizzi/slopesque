## ADDED Requirements

### Requirement: Application Navigateur
L'application personnelle **Navigateur** SHALL ouvrir un site par son adresse dans la scène, sous le seul contrôle de
son joueur (rien n'est montré aux autres), et on MUST pouvoir y naviguer normalement (liens, formulaires). Le site
MUST être affiché dans un cadre restreint : il ne peut naviguer ni le panneau ni la page visitée. En haut, une barre
SHALL montrer, de gauche à droite : le **champ d'adresse**, dont la **pastille** du protocole de l'adresse actuelle
(un **cadenas seul, sans texte** : fermé sur fond vert pour « https », **ouvert sur fond rouge** pour « http », une page à risque ; aucune sans site ; nom accessible « Connexion sécurisée (https) » ou « Connexion non sécurisée (http) », repris en infobulle) est le **préfixe soudé** — de la même hauteur, sans
espace, sa bordure et ses coins extérieurs partagés avec ceux du champ, comme un seul contrôle —, puis **Recharger**,
**Partager** et **Signet** (une icône de **marque-page**, pleine quand l'adresse actuelle est un signet, en contour sinon) (des boutons à icône nommés). Masquée derrière une autre application ou le salon, l'application MUST garder le site dans
son état.

#### Scenario: Ouvrir un site
- **WHEN** Léa écrit « fr.wikipedia.org » dans le champ et appuie sur Entrée
- **THEN** le site s'affiche sous la barre, la pastille est un cadenas fermé sur fond vert, le champ montre
  `https://fr.wikipedia.org/`

#### Scenario: Pastille soudée au champ
- **WHEN** un site est ouvert
- **THEN** la pastille touche le champ (aucun espace entre eux) et a la même hauteur que lui

#### Scenario: Recharger
- **WHEN** Léa clique sur Recharger
- **THEN** le site se recharge à son adresse actuelle

#### Scenario: Recharger rétablit l'adresse
- **WHEN** Léa a écrit autre chose dans le champ sans l'ouvrir, puis clique sur Recharger
- **THEN** le champ montre de nouveau l'adresse de la page actuelle (ce qu'elle écrivait est écarté)

#### Scenario: Page http
- **WHEN** la page actuelle est en `http://`
- **THEN** la pastille est un cadenas ouvert sur fond rouge, nommé « Connexion non sécurisée (http) »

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
Le bouton Signet SHALL ajouter l'adresse actuelle aux signets, ou l'en retirer si elle y est (bouton enfoncé, marque-page plein). Au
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
La dernière adresse ouverte (et l'état de la vignette du suivi) SHALL être gardée dans la mémoire de l'application sur
l'appareil, partagée entre les salons : le panneau rouvert retrouve le site. Fermer l'application (à la main, ou
d'elle-même après une semaine sans premier plan) MUST effacer cette mémoire et le site ouvert ; sa confirmation le dit
(« La dernière adresse sera perdue ; tes signets sont gardés. »).

Les **signets** (le plus récent en tête, 50 au plus) MUST au contraire être gardés sur l'appareil **indépendamment de la
mémoire de l'application**, par serveur et par compte : ni la fermeture manuelle ni la fermeture automatique ne les
efface. Les signets déjà présents dans la mémoire de l'application MUST être repris une fois dans cette conservation.

#### Scenario: Panneau rouvert
- **WHEN** Léa ferme le panneau pendant qu'un site est ouvert dans le Navigateur, puis le rouvre
- **THEN** le Navigateur rouvre ce site, ses signets sont là

#### Scenario: Application fermée, signets gardés
- **WHEN** Léa a des signets, ferme l'application Navigateur (ou la laisse se fermer d'elle-même après sept jours),
  puis la rouvre
- **THEN** la dernière adresse est oubliée (fond par défaut) mais ses signets sont là

#### Scenario: Signets d'avant
- **WHEN** des signets sont dans la mémoire de l'application d'une version précédente
- **THEN** ils sont repris dans la conservation des signets, une seule fois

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
ou hors d'un onglet), le site s'affiche quand même mais une **vignette flottante** MUST se poser sur le site, dans un
coin de la zone du cadre (elle ne décale pas le cadre et ne lui prend aucune hauteur), pour dire que l'adresse n'est pas
suivie et que le partage est bloqué ; elle porte deux boutons, **« Autoriser le suivi »** qui redemande la permission
(depuis ce geste ; absent quand le suivi est impossible ici) et **« Fermer »**. « Fermer » MUST seulement masquer la
vignette : le cadre garde alors toute la hauteur. Ce choix MUST être gardé dans la mémoire de l'application, pour que
la vignette ne revienne pas à chaque adresse. Partager reste bloqué (`aria-disabled`, sa raison dite) ; l'appuyer
pendant ce blocage MUST faire réapparaître la vignette, le focus sur « Autoriser le suivi », pour qu'on puisse
encore autoriser. Échap dans la vignette la ferme et rend le focus à Partager. La vignette s'ouvre d'elle-même sans
prendre le focus. La permission redemandée n'est plus demandée d'elle-même tant que l'application reste ouverte.

#### Scenario: Suivi accordé
- **WHEN** Léa accepte la permission puis clique sur un lien du site
- **THEN** le champ montre l'adresse de la nouvelle page

#### Scenario: Suivi refusé
- **WHEN** Léa refuse la permission
- **THEN** le site s'affiche, la vignette flottante dit que le partage est bloqué ; « Autoriser le suivi » redemande
  la permission

#### Scenario: Fermer la vignette
- **WHEN** Léa, le suivi refusé, clique sur « Fermer »
- **THEN** la vignette disparaît et le cadre reprend toute la hauteur ; elle ne revient pas à l'adresse suivante

#### Scenario: Partager pendant le blocage
- **WHEN** Léa, la vignette fermée et le suivi toujours refusé, appuie sur Partager
- **THEN** rien n'est partagé, la vignette réapparaît, le focus sur « Autoriser le suivi"

### Requirement: Partager l'adresse dans le chat
Partager SHALL envoyer l'adresse actuelle (suivie) dans le chat du salon, comme un message de son joueur (un lien,
avec son aperçu), et le confirmer (« Adresse partagée dans le chat »). Partager MUST être désactivé, sa raison dans
son infobulle, sans suivi (« Autorise le suivi de navigation pour partager : sans lui, l'adresse affichée peut ne
plus être celle de la page. »), hors d'un salon, sans site ou sur une erreur.

#### Scenario: Partager
- **WHEN** Léa, le suivi accordé, a navigué jusqu'à une page et clique sur Partager
- **THEN** l'adresse de cette page apparaît dans le chat, envoyée par Léa
