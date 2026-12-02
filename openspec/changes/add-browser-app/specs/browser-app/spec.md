## ADDED Requirements

### Requirement: Application Navigateur
L'application personnelle **Navigateur** SHALL ouvrir un site par son adresse dans la scène, sous le seul contrôle de
son joueur (rien n'est montré aux autres), et on MUST pouvoir y naviguer normalement (liens, formulaires). Le site
MUST être affiché dans un cadre restreint : il ne peut naviguer ni le panneau ni la page visitée. En haut, une barre
SHALL montrer, de gauche à droite : **Précédent** et **Suivant** (voir « Précédent et Suivant »), le **champ d'adresse**, dont la **pastille** du protocole de l'adresse actuelle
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

### Requirement: Précédent et Suivant
À gauche du champ d'adresse, deux boutons à icône (des chevrons) SHALL reculer et avancer dans **la pile du
Navigateur** : **« Précédent »** et **« Suivant »** (leurs noms accessibles ; infobulles « Page précédente (Alt+←) » et
« Page suivante (Alt+→) »). Chacun MUST être **grisé** (`aria-disabled`, toujours atteignable au clavier, sans effet)
quand il n'y a rien avant, ou rien après.

La pile MUST recevoir :
- chaque adresse que l'application ouvre (Entrée dans le champ, une suggestion, un signet, la recherche Google, un lien
  du chat ouvert dans le Navigateur) ; la même adresse que la page actuelle n'ajoute rien ;
- avec le suivi de navigation, chaque page où le site va de lui-même **et que le navigateur ajoute à son historique** :
  un lien cliqué, un formulaire envoyé, une page d'une application web (`pushState`), une ancre.

Une page qui **remplace** la page actuelle sans entrée nouvelle — une redirection du serveur (seule l'adresse d'arrivée
compte), `location.replace`, `replaceState`, le repli `http` d'une adresse `https` qui échoue, la réouverture d'une page
refusée — MUST remplacer l'entrée actuelle, jamais en ajouter une. Ouvrir une page nouvelle après être revenu en arrière
MUST effacer les pages suivantes, comme un navigateur ; une page qui est exactement l'entrée suivante y avance (les
suivantes gardées). Une page qui échoue (sa carte d'erreur) est une entrée comme une autre.

Précédent et Suivant MUST rouvrir l'adresse de l'entrée (la page est rechargée : son état et sa position de défilement
sont perdus) **sans toucher à l'historique de l'onglet** : la page visitée ne bouge pas et son propre bouton Précédent
n'a pas d'entrée de plus. Sans le suivi (refusé, impossible), les pages atteintes par un lien du site ne sont pas
connues : la pile ne garde que les adresses ouvertes par l'application ; Précédent revient à l'adresse ouverte avant,
pas à la page d'avant le lien.

La pile (50 pages au plus, les plus anciennes oubliées) est gardée avec la dernière adresse dans la mémoire de
l'application (voir « Mémoire du Navigateur ») : retrouvée quand le panneau se rouvre, effacée quand l'application se
ferme, à la main ou d'elle-même après une semaine (**par défaut, à valider**). **Alt+←** et **Alt+→** MUST faire de
même quand le focus est dans le Navigateur hors du champ d'adresse — le champ garde ces touches (macOS : mot par mot),
le site les siennes ; elles ne font alors jamais reculer l'onglet (**par défaut, à valider**).

#### Scenario: Grisés aux extrémités
- **WHEN** Léa ouvre le Navigateur, puis une première adresse
- **THEN** Précédent et Suivant sont grisés

#### Scenario: Revenir et avancer
- **WHEN** Léa ouvre `a.example`, puis `b.example`, puis clique sur Précédent
- **THEN** `https://a.example/` est rouvert, le champ le montre, Précédent est grisé, Suivant ne l'est pas
- **WHEN** elle clique sur Suivant
- **THEN** `https://b.example/` est rouvert, Suivant est grisé

#### Scenario: Une nouvelle adresse efface les suivantes
- **WHEN** Léa a ouvert A, B puis C, revient deux fois en arrière (A) et ouvre D
- **THEN** Suivant est grisé ; Précédent ramène à A ; B et C ne sont plus dans la pile

#### Scenario: Redirection non empilée
- **WHEN** Léa ouvre une adresse que le site redirige vers une autre, puis clique sur Précédent
- **THEN** une seule entrée a été ajoutée (l'adresse d'arrivée, montrée dans le champ) ; Précédent ramène à la page
  d'avant

#### Scenario: Un lien du site, avec le suivi
- **WHEN** Léa, le suivi accordé, ouvre A puis clique sur un lien du site vers A/2
- **THEN** Précédent est actif ; il rouvre A

#### Scenario: Un lien du site, sans le suivi
- **WHEN** Léa, sans le suivi, ouvre A, y suit deux liens, puis ouvre B et clique sur Précédent
- **THEN** A est rouvert (l'adresse ouverte, pas la page atteinte par les liens) ; avant B, Précédent était grisé

#### Scenario: L'onglet n'est pas touché
- **WHEN** Léa ouvre A, puis B, clique sur Précédent puis sur Suivant
- **THEN** la page visitée est toujours là et l'historique de l'onglet n'a pas d'entrée de plus

#### Scenario: Application fermée
- **WHEN** Léa ferme l'application Navigateur puis la rouvre
- **THEN** le fond par défaut s'affiche, Précédent et Suivant sont grisés

### Requirement: Plein écran
Un site affiché dans le Navigateur SHALL pouvoir passer en **plein écran** (par exemple le bouton plein écran d'une
vidéo YouTube) : le cadre du site l'autorise (`allow="fullscreen"`) et le cadre du panneau MUST déléguer le plein écran
aux cadres qu'il contient (`allow="… fullscreen"` dans `panel-core.js`). Échap MUST en sortir (le navigateur). Une page
visitée dont la `Permissions-Policy` interdit le plein écran à ses cadres le garde interdit : hors de notre portée.

#### Scenario: Une vidéo en plein écran
- **WHEN** Léa clique sur le bouton plein écran d'une vidéo YouTube affichée dans le Navigateur
- **THEN** la vidéo prend tout l'écran ; Échap la ramène dans le Navigateur

#### Scenario: Page visitée qui l'interdit
- **WHEN** la page visitée interdit le plein écran à ses cadres (`Permissions-Policy: fullscreen=(self)`)
- **THEN** le bouton plein écran du site n'a pas d'effet ; le reste du Navigateur marche

### Requirement: Adresse saisie ou recherche Google
Entrée dans le champ SHALL ouvrir ce qui est écrit. Une adresse `https://` MUST s'ouvrir telle quelle ; une adresse
`http://`, et sans schéma un nom de domaine (un point suivi d'une extension de lettres), `localhost` ou une adresse
IPv4, avec un port et un chemin éventuels, MUST s'ouvrir en `https://` d'abord (voir « Adresses http : https
d'abord »). Un autre schéma MUST être refusé (« Seules les adresses http:// et https:// s'ouvrent ici. »), rien ne
change alors dans le cadre. Tout autre texte (un espace, aucun point…) MUST lancer une **recherche Google** de ce texte
dans le Navigateur : `https://www.google.com/search?q=<texte>&igu=1` (`igu=1` : Google accepte alors d'être affiché
dans un cadre, sans l'affichage forcé).

#### Scenario: Un mot
- **WHEN** Léa écrit « tarot règles » et appuie sur Entrée
- **THEN** le Navigateur affiche la recherche Google de « tarot règles » ; le champ montre son adresse

#### Scenario: Un autre schéma
- **WHEN** Léa écrit « javascript:alert(1) » et appuie sur Entrée
- **THEN** un message dit que seules les adresses http:// et https:// s'ouvrent ici ; le site affiché ne change pas

### Requirement: Signets et suggestions
Le bouton Signet SHALL ajouter l'adresse actuelle aux signets, ou l'en retirer si elle y est (bouton enfoncé, marque-page plein). Au
focus du champ, les signets MUST s'afficher en suggestions sous lui, filtrés à la frappe (l'adresse contient le texte,
sans tenir compte de la casse), chacun avec une ✕ qui le retire. ↑ et ↓ MUST choisir une suggestion ; **Tab** MUST
appliquer la suggestion choisie (la première dès que le texte filtre) en remplissant le champ, sans l'ouvrir ; sans
suggestion choisie, Tab passe au contrôle suivant. Un **clic** sur une suggestion MUST l'ouvrir. **Entrée** MUST
ouvrir le texte du champ (une adresse, ou sa recherche Google), jamais une suggestion. Échap MUST fermer la liste.

#### Scenario: Tab applique, Entrée non
- **WHEN** Léa a le signet `https://jeux.example/regles`, écrit « jeux » puis appuie sur Entrée
- **THEN** « jeux » est cherché sur Google (pas une adresse) : la suggestion n'a pas été prise
- **WHEN** elle écrit « jeux » puis appuie sur Tab, puis Entrée
- **THEN** Tab remplit le champ de `https://jeux.example/regles`, Entrée l'ouvre

#### Scenario: Retirer un signet depuis les suggestions
- **WHEN** Léa clique sur la ✕ d'une suggestion
- **THEN** le signet est retiré, la liste reste ouverte sans lui

### Requirement: Mémoire du Navigateur
La dernière adresse ouverte, avec la pile de Précédent et Suivant (et l'état des vignettes du suivi et de l'accès à tous les sites), SHALL être gardée dans la mémoire de l'application sur
l'appareil, partagée entre les salons : le panneau rouvert retrouve le site, et Précédent y ramène encore. Fermer l'application (à la main, ou
d'elle-même après une semaine sans premier plan) MUST effacer cette mémoire, le site ouvert et sa pile ; sa confirmation le dit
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
Le Navigateur SHALL remplacer par une **erreur de compatibilité** un site qui refuse d'être affiché dans un cadre
(`X-Frame-Options`, CSP `frame-ancestors`) et que l'affichage forcé ne montre pas, quand le suivi de navigation est
accordé : « Ce site refuse d'être affiché ici », son adresse, l'invitation à changer d'adresse, **« Afficher quand même »** et « Ouvrir
dans un nouvel onglet ». « Afficher quand même » MUST demander l'accès à tous les sites (depuis ce clic) puis, accordé,
rouvrir la page ; l'accès déjà accordé (la page refusée malgré lui), il MUST ne pas être montré, la carte le disant
(« même avec l'accès à tous les sites »). Une page `http://` bloquée parce que la page visitée est en `https://` MUST
le dire de même (« Une page http ne s'affiche pas ici quand la page ouverte est en https »), avec « Ouvrir dans un
nouvel onglet ». Un site qui ne se charge pas pour une autre raison MUST montrer « Ce site ne s'est pas chargé », la
raison du navigateur, « Réessayer » et « Ouvrir dans un nouvel onglet ». Sans suivi, le navigateur montre sa propre
page d'erreur dans le cadre.

#### Scenario: Un site qui refuse le cadre
- **WHEN** Léa, sans l'accès à tous les sites, ouvre l'adresse d'un site qui envoie `X-Frame-Options: DENY`
- **THEN** une carte « Ce site refuse d'être affiché ici » remplace le cadre, avec « Afficher quand même » ; elle écrit
  une autre adresse et ce site s'affiche

#### Scenario: Afficher quand même
- **WHEN** Léa clique sur « Afficher quand même » et accepte l'accès à tous les sites
- **THEN** la page s'ouvre de nouveau, affichée cette fois

#### Scenario: Refusé malgré l'accès
- **WHEN** l'accès à tous les sites est accordé et une page est encore refusée après sa réouverture
- **THEN** la carte de refus n'a pas « Afficher quand même » ; « Ouvrir dans un nouvel onglet » est son action

### Requirement: Affichage forcé des sites qui refusent le cadre
Avec l'accès à tous les sites accordé, tant que l'application est ouverte, le Navigateur SHALL afficher un site qui
refuse d'être affiché dans un cadre, en retirant `X-Frame-Options` et `Content-Security-Policy` des réponses des seuls
cadres que le panneau ouvre lui-même dans son onglet (une règle de session `declarativeNetRequest`, retirée à la
fermeture de l'application ou de l'onglet). Les cadres de la page visitée et ceux qu'un site s'imbrique MUST ne pas être
touchés. Une page refusée après un lien suivi dans le site (que la règle ne prend pas) MUST être rouverte une fois par
l'application. Une page `http` sous une page `https` reste bloquée (contenu mixte). Le site y est un tiers : ses
cookies sont ceux d'un tiers (observé par l'utilisateur dans Chrome : les connexions de sa navigation habituelle y sont
gardées ; Firefox, qui cloisonne les cookies tiers, à vérifier).

L'accès à tous les sites MUST être demandé **à part** du suivi de navigation, par une **vignette flottante** du même
format que celle du suivi (posée sur le site, dans un coin du cadre, sans lui prendre de hauteur), qui dit ce qu'il
permet et ce que le navigateur va demander, avec **« Fermer »** et **« Autoriser tous les sites »** (la demande, depuis
ce clic). Elle MUST apparaître d'elle-même, sans prendre le focus, au premier des deux moments : le premier refus du
cadre détecté, ou juste après la réponse à la demande du suivi (accordé ou refusé) ; jamais quand l'accès est déjà
accordé ou impossible ici (hors d'un onglet, hors de l'extension). « Fermer » (ou Échap) MUST la masquer et ce choix
MUST être gardé dans la mémoire de l'application : elle ne revient plus d'elle-même. Refuser l'accès MUST garder le
suivi, et refuser le suivi MUST garder la possibilité de l'accès. Accordé, une carte de refus affichée MUST rouvrir sa
page. Désactiver « Rester ouvert sur toutes les pages » MUST garder l'accès quand il a été accordé depuis le Navigateur.

#### Scenario: Après la réponse au suivi
- **WHEN** Léa ouvre sa première adresse et répond à la demande du suivi (qu'elle l'accepte ou non)
- **THEN** la vignette de l'accès à tous les sites apparaît sur le site, avec « Fermer » et « Autoriser tous les sites »

#### Scenario: Au premier refus
- **WHEN** Léa, le suivi déjà accordé, ouvre un site qui refuse le cadre
- **THEN** la carte de refus s'affiche et la vignette de l'accès apparaît

#### Scenario: Accès accordé
- **WHEN** Léa clique sur « Autoriser tous les sites » et accepte
- **THEN** la vignette disparaît et un site qui refusait le cadre s'affiche dans le Navigateur

#### Scenario: Fermer la vignette de l'accès
- **WHEN** Léa clique sur « Fermer » dans la vignette de l'accès
- **THEN** elle disparaît et ne revient pas d'elle-même, au refus suivant non plus ; « Afficher quand même » reste

### Requirement: Adresses http, https d'abord
Le Navigateur SHALL ouvrir d'abord en `https://` une adresse `http://` (saisie, signet, suggestion ou lien du chat
ouvert dans le Navigateur) et une adresse sans schéma. Si cette ouverture échoue (refusée, réseau, certificat, nom inconnu…),
l'adresse `http://` MUST être essayée ; si elle échoue aussi, la carte d'erreur MUST s'afficher avec « Ouvrir dans un
nouvel onglet » (sur l'adresse `http`), en disant que la version `https` n'a pas répondu. Une version `https` refusée
par le site garde sa carte de refus (« Afficher quand même »). Sans le suivi de navigation (aucun signal d'erreur),
l'adresse MUST s'ouvrir en `https://` seulement. Une adresse `https://` n'a pas de repli.

#### Scenario: Une version https
- **WHEN** Léa ouvre `http://www.humanite.fr/`
- **THEN** le Navigateur ouvre `https://www.humanite.fr/`, la pastille est verte

#### Scenario: Un site seulement en http
- **WHEN** Léa, le suivi accordé et le panneau sur une page `https`, ouvre `http://neverssl.com/` dont la version
  `https` ne répond pas
- **THEN** la carte « Une page http ne s'affiche pas ici… » s'affiche, avec « Ouvrir dans un nouvel onglet » sur
  `http://neverssl.com/`

### Requirement: Suivi de navigation
Le Navigateur SHALL suivre l'adresse du site pendant la navigation (le champ et la pastille suivent les liens
cliqués) grâce à la permission **facultative** `webNavigation` du navigateur, absente à l'installation (aucun
avertissement). Elle MUST être demandée seule (sans l'accès à tous les sites) à la première ouverture d'une adresse,
depuis ce geste. Refusée (ou retirée,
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
