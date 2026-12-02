## ADDED Requirements

### Requirement: Bibliothèque en couches
L'interface SHALL construire ses vues sur une bibliothèque rangée en couches, dans `apps/web/src/design/` : jetons
(`tokens/`), primitives (`primitives/` : un élément sans logique d'application), composites (`composites/` :
plusieurs primitives et un comportement), pièces de jeu (`game/` : ce que partagent les activités et les
applications personnelles), puis les fonctionnalités (`features/`). Une couche MUST n'importer que les couches
au-dessus d'elle ; `design/` MUST NOT importer `features/`, `app/`, le store ni le réseau, et MAY importer
`@slopesque/engines` et les types de `@slopesque/shared`. `design/index.ts` MUST réexporter tous les composants.
La bibliothèque reste dans `apps/web` tant qu'elle n'a qu'un seul consommateur React.

#### Scenario: Une primitive importe un composite
- **WHEN** un fichier de `design/primitives/` importe un fichier de `design/composites/` ou de `design/game/`
- **THEN** `pnpm check` échoue en nommant le fichier et l'import

#### Scenario: Un composant lit le store
- **WHEN** un fichier de `design/` importe `app/store` ou `app/net`
- **THEN** `pnpm check` échoue ; la valeur est donnée au composant par une prop, calculée par un crochet de `app/`

### Requirement: Un élément récurrent est un composant de la bibliothèque
Un élément récurrent MUST être un composant de la bibliothèque. Un élément d'interface qui apparaît dans deux fonctionnalités ou plus (pastille, compteur, ligne de joueur, liste,
panneau, jauge, compte à rebours, vignette, zone de dépôt, en-tête de scène, panneau de résultats, annonce, fenêtre
de règles, état vide ou de chargement) SHALL être un composant de la bibliothèque, utilisé par chacune d'elles. Une
fonctionnalité MUST NOT recréer un tel élément avec ses propres classes. Un élément partagé par les seuls jeux de
cartes MAY rester dans `features/cards/` (la table commune) jusqu'à ce qu'une autre fonctionnalité en ait besoin.

#### Scenario: Une pastille dans un nouveau jeu
- **WHEN** un jeu montre un rôle, une mise ou une équipe sur la place d'un joueur
- **THEN** il utilise `Badge` (au besoin `tone="custom"` avec ses propres couleurs nommées), pas une classe
  `.xx-badge` écrite dans sa feuille

#### Scenario: Les résultats d'une manche
- **WHEN** une activité affiche les points de la manche et la suite (« Nouvelle manche » pour l'hôte, « L'hôte lance
  la manche suivante » pour les autres)
- **THEN** elle utilise `ResultsPanel`, `ScoreRow` et `HostNext`, et ses résultats ressemblent à ceux des autres jeux

### Requirement: L'apparence d'un composant appartient au composant
Une feuille de style hors de `design/` MUST NOT sélectionner une classe racine de la bibliothèque (`.btn`, `.tag`,
`.modal`, `.note`, `.avatar`, `.tab`, `.crown`, `.room-card`, `.seg`…). Une fonctionnalité SHALL adapter un
composant par ses props (`variant`, `tone`, `size`…) ou par les propriétés CSS qu'il documente en tête de sa feuille
(`--badge-bg`, `--btn-bg`, `--c`…), posées sur sa propre classe. Le `className` passé à un composant MUST servir
seulement à le placer (grille, alignement, marge) ou de repère aux tests de bout en bout. Un composant MUST NOT
porter de marge extérieure.

#### Scenario: Un bouton dans une rangée
- **WHEN** une fonctionnalité met un `Button size="sm"` dans une rangée d'éléments
- **THEN** il s'aligne sans qu'elle annule une marge ou un alignement du bouton dans sa feuille

#### Scenario: Re-style interdit
- **WHEN** une feuille de `features/` contient un sélecteur `.vote-actions .btn` ou `.modal.rules`
- **THEN** `pnpm check` échoue et indique la prop ou la propriété CSS du composant à utiliser

### Requirement: Pas de dépendance de style entre fonctionnalités
Une classe posée par un composant de `features/<x>/` SHALL être définie dans une feuille de `features/<x>/`, de
`design/` ou de `app/`. Une fonctionnalité MUST NOT dépendre d'une classe définie dans la feuille d'une autre
fonctionnalité ; ce qui sert à deux fonctionnalités monte dans la bibliothèque.

#### Scenario: Le Sondage et la zone de dépôt
- **WHEN** le Sondage accepte une image déposée sur un choix, comme le chat accepte une image déposée sur ses
  messages
- **THEN** les deux utilisent `DropZone` ; aucune ne lit `.drop-hint` dans la feuille de l'autre

### Requirement: Jetons de mise en page
Les jetons (`design/tokens/tokens.css`) SHALL nommer, en plus des couleurs, les espacements, les rayons, les tailles
de texte, les profondeurs (`--z-*`), les ombres et anneaux, les teintes d'accent et les durées. Les feuilles de
`design/` MUST n'écrire aucune valeur en dur pour `gap`, `padding`, `margin`, `border-radius`, `font-size`,
`z-index` et `box-shadow` (hors `0`, bordure d'`1px`, pourcentages et `em` relatifs). Hors de `design/`, une valeur
qui a un jeton exact MUST s'écrire avec ce jeton ; une géométrie propre à une fonctionnalité (carte, jeton, disque)
est une propriété nommée en tête de sa feuille.

#### Scenario: Un espacement écrit en dur
- **WHEN** une feuille de `design/` contient `gap: 6px`
- **THEN** `pnpm check` échoue et propose `var(--space-3)`

#### Scenario: Une fenêtre flottante au-dessus d'un menu
- **WHEN** une fenêtre flottante, un menu, l'infobulle et une fenêtre modale sont ouverts ensemble
- **THEN** leur ordre suit l'échelle `--z-*` (infobulle, fenêtres flottantes, fenêtre modale), sans `z-index` écrit à
  la main

### Requirement: Conventions des composants
Chaque composant SHALL suivre les mêmes conventions : un fichier PascalCase et sa feuille à côté ; `variant` pour la
forme, `tone` pour la couleur de sens, `size` parmi `xs`, `sm`, `md`, `lg` (le grand bouton d'action garde
sa classe historique, `big` ; une icône se mesure en pixels ; un texte qui suit son parent : `inherit`) ; des états booléens nommés comme l'ARIA
qu'ils rendent (`selected`, `pressed`, `current`, `busy`, `disabled`, `invalid`) ; des événements qui donnent une
valeur (`onChange(value)`) ; les autres attributs (`data-*`, `aria-*`, `ref`) passés à l'élément racine. Un composant
qui fait choisir (`Segmented`, `Tabs`, `Choice`, `ListRow`) MUST être contrôlé par son parent. Un état visible MUST
s'exprimer par l'attribut ARIA correspondant quand il existe, sinon par une classe `is-*`.

#### Scenario: Un bouton qui attend le serveur
- **WHEN** une fonctionnalité vérifie une adresse ou envoie une photo
- **THEN** elle passe `busy` au `Button`, qui se désactive, porte `aria-busy` et montre son texte d'attente

### Requirement: Accessibilité des composants
Les composants SHALL être utilisables au clavier et lisibles par un lecteur d'écran : un `IconButton` et un
`Counter` MUST avoir un libellé ; une `Modal` MUST donner le focus à son premier contrôle à l'ouverture, le garder
en elle et le rendre à son déclencheur à la fermeture ; `Segmented`, `Tabs` et `Menu` MUST se parcourir avec les
flèches ; un `Toast` MUST être annoncé (`role="status"`, ou `"alert"` pour une erreur) ; une cible cliquable MUST
mesurer au moins 24 × 24 px, sauf exception nommée avec sa raison dans `apps/web/scripts/source-allowlist.mjs`.

#### Scenario: Fermer une fenêtre au clavier
- **WHEN** un joueur ouvre les règles d'un jeu avec le bouton « Règles du jeu », puis appuie sur Échap
- **THEN** la fenêtre se ferme et le focus revient sur le bouton « Règles du jeu »

### Requirement: Pastille de compteur
La bibliothèque SHALL fournir `Counter`, une pastille chiffrée posée en coin d'un bouton, d'un onglet ou d'une tuile :
elle MUST n'afficher rien à 0, afficher « 9+ » au-delà de 9, prendre le ton `danger` (rouge) ou `accent` (bleu), et
porter un libellé accessible qui dit le nombre et ce qu'il compte. `IconButton` et `Tabs` SHALL l'accepter par une
prop.

#### Scenario: Le bouton du tiroir du chat
- **WHEN** le tiroir du chat est fermé et que son compte de messages non lus vaut 2 (le compte : changement
  `add-unread-badge`, « Pastille du tiroir du chat »)
- **THEN** le bouton qui le rouvre porte une pastille rouge « 2 », lue « 2 nouveaux messages »

#### Scenario: L'onglet Chat du tiroir
- **WHEN** le tiroir est ouvert sur un autre onglet que le Chat et que le compte de messages non lus vaut 2 (changement
  `add-unread-badge`, « Pastille de l'onglet Chat »)
- **THEN** l'onglet Chat porte une pastille rouge « 2 », et l'onglet se lit « Chat, 2 nouveaux messages » même quand
  son nom est caché (onglet `icons` non choisi)

#### Scenario: Rien à compter
- **WHEN** le compteur vaut 0
- **THEN** aucune pastille n'est rendue

### Requirement: Pièces partagées par les activités et les applications
La bibliothèque SHALL fournir les pièces communes aux activités : la mise en page d'une scène (`StageLayout`) et
son en-tête (`StageHead` : titre, sous-titre, minuteur, outils), le nom d'un joueur (`PlayerName` : « (toi) »,
hôte, absence, robot) et sa ligne (`PlayerRow`), les résultats (`ResultsPanel`, `ScoreRow`, `HostNext`), les
annonces sur la scène (`Announce`) et la fenêtre de règles (`RulesModal`). Une nouvelle activité ou une application
personnelle MUST se construire sur ces pièces plutôt que sur une mise en page à elle.

#### Scenario: Une application personnelle
- **WHEN** un développeur ajoute une application au mode applications
- **THEN** sa scène est un `StageLayout` avec un `StageHead`, et ses listes, panneaux et contrôles viennent de la
  bibliothèque, sans CSS de mise en page propre

### Requirement: Confirmation d'une action risquée
Une action risquée MUST être confirmée par la bibliothèque. Une action qui demande déjà une confirmation (terminer une partie de Hold'em, retirer des salons de sa liste),
« Réinitialiser la partie » (qui efface les scores), ou une action qui en demandera une, SHALL la demander par `ConfirmDialog` (titre, conséquence, bouton d'action en ton `danger`,
« Annuler »). L'interface MUST NOT utiliser `confirm()`, `alert()` ni `prompt()` du navigateur.

#### Scenario: Terminer la partie de Hold'em
- **WHEN** l'hôte clique « Terminer la partie » dans les réglages
- **THEN** une fenêtre de la bibliothèque, aux couleurs du thème, demande la confirmation et dit que les joueurs
  encore en jeu sont classés selon leurs jetons

### Requirement: Documentation par la page de démonstration
Chaque composant exporté par la bibliothèque SHALL avoir sa démonstration dans la page `?kit`, avec ses variantes,
ses tailles et ses états (désactivé, choisi, occupé, vide), en thème clair et sombre ; les pièces de la table de
cartes y ont leur section. Le commentaire en tête de chaque composant MUST dire à quoi il sert, ses props, ses
propriétés CSS et ses classes historiques. `pnpm check` MUST échouer si un export de `design/index.ts` manque à la
page `?kit`, sauf exception nommée avec sa raison (`NO_KIT`, `source-allowlist.mjs` : une infobulle et deux
hooks).

#### Scenario: Un nouveau composant sans démonstration
- **WHEN** un développeur exporte un composant de `design/index.ts` sans l'ajouter à la page `?kit`
- **THEN** `pnpm check` échoue en nommant le composant

#### Scenario: Captures de la bibliothèque
- **WHEN** les captures du kit sont prises (`?kit=light`, `?kit=dark`)
- **THEN** chaque section a sa capture dans `tests/e2e/shots/kit/`, comparable à la référence

### Requirement: Tests de la bibliothèque
Chaque composant SHALL avoir un test de balisage (les classes et attributs dont dépendent l'apparence et les tests
de bout en bout) ; chaque composant interactif (`Modal`, `ConfirmDialog`, `Popover`, `Menu`, `Floating`,
`Segmented`, `Tabs`, `Counter`, `Countdown`, `DropZone`, `Toast`) SHALL avoir un test de comportement (Échap, clic
dehors, focus, clavier, temps). La logique sans vue (formats de durée, règle du compteur, dépôt d'un fichier) MUST
être testée sans DOM.

#### Scenario: Un compte à rebours
- **WHEN** le test avance l'horloge simulée de 61 s sur un `Countdown` à 2 min de sa fin, au format court
- **THEN** il affiche « 0:59 »

### Requirement: Migration de la bibliothèque sans régression
La migration des fonctionnalités vers la bibliothèque SHALL se faire par vagues de tâches indépendantes, chacune un
commit vert : `pnpm check`, toute la suite e2e, et les captures de ses écrans comparées à la référence prise avant
la vague. Une classe lue par les tests de bout en bout MUST rester sur l'élément ou son sélecteur MUST passer à un
attribut `data-*` dans le même commit. Un écart visuel volontaire (deux éléments alignés) MUST être signalé avec sa
capture avant / après.

#### Scenario: Remplacement des valeurs par leurs jetons
- **WHEN** les valeurs en dur qui ont un jeton exact sont remplacées par ce jeton
- **THEN** les captures sont identiques au pixel près à la référence

#### Scenario: Une fonctionnalité migrée
- **WHEN** la liste des joueurs passe sur `PlayerRow`
- **THEN** les e2e qui lisent `.person` passent sans changement, et les captures 02, 03 et 04 sont identiques ou
  l'écart est signalé

### Requirement: Erreurs visibles là où l'on agit
Une erreur rendue par le serveur à une action faite hors du chat (réglages, actions des jeux, compte) SHALL s'afficher
dans un `Toast` de la bibliothèque, visible quel que soit l'endroit du panneau, au lieu de la seule ligne sous le chat.
Un `Toast` d'erreur MUST être annoncé (`role="alert"`) et disparaître de lui-même ou à la fermeture. Un coup refusé à
une table de cartes (« Ce n'est pas ton tour. ») est une telle erreur : un `Toast`, pas une note posée sur la table. La
même erreur répétée (un coup cliqué deux fois) MUST rester un seul `Toast`, dont les 3 s repartent.

#### Scenario: Une erreur dans les réglages
- **WHEN** le joueur change un réglage, le chat étant hors de vue, et que le serveur refuse
- **THEN** un `Toast` d'erreur apparaît dans le panneau avec le message du serveur

#### Scenario: Un coup joué hors de son tour
- **WHEN** le joueur joue une carte ou parle au Hold'em alors que ce n'est plus son tour
- **THEN** « Ce n'est pas ton tour. » s'affiche dans un `Toast` d'erreur, et disparaît au bout de 3 s

### Requirement: Un Toast lisible, jamais sur l'information d'une scène
Un `Toast` SHALL rester lisible sur n'importe quel fond : sa surface MUST être un verre sombre, le même en clair et en
sombre (l'encre à 66 % sur la page floutée — `backdrop-filter` — qui n'en laisse passer que la couleur, jamais un texte
ou une carte lisible), son texte blanc, d'un contraste d'au moins 4,5:1 sur le pire fond ; le ton (erreur, succès) MUST
être une barre de sa couleur à gauche, jamais un fond teinté. Sans `backdrop-filter`, la surface MUST être opaque. Il MUST disparaître de lui-même
au bout de 3 s au plus (3 s par défaut ; une durée plus longue est ramenée à 3 s ; seule une démonstration de la page
`?kit` le garde jusqu'à sa fermeture), ou à sa fermeture par son ✕.
Il MUST NOT couvrir la bande du bas d'une scène, celle qui porte ses actions et sa ligne d'information : chaque scène
la déclare (`data-toast-floor` sur l'élément : les actions de `StageLayout`, mon côté d'une table de cartes — ma main et
sa ligne du bas —, le champ du chat quand il est la scène, avec la note ou le panneau posés au-dessus), et le `Toaster`
se place juste au-dessus d'elle, centré sur elle et gardé dans le panneau (positionnement par ancre CSS, dans
`toast.css`). Sans bande déclarée (une page à la place du salon), il reste en bas du panneau. Aucune fonctionnalité ne
place ni ne re-style le `Toast` elle-même : la règle est celle de la bibliothèque.

#### Scenario: Un coup refusé au Texas Hold'em
- **WHEN** « Ce n'est pas ton tour. » s'affiche pendant que la ligne du bas dit « Tu as : Double paire, As et 6 · Main
  suivante dans un instant »
- **THEN** la boîte du `Toast` ne croise ni cette ligne ni ma main : elle est au-dessus de mon côté de la table, et
  son fond est un verre sombre qui ne laisse passer que la couleur du tapis

#### Scenario: Le panneau à 360 px, le tiroir ouvert
- **WHEN** un `Toast` s'affiche dans un panneau de 360 px dont le tiroir des joueurs est ouvert
- **THEN** il est entier dans le panneau, à 16 px de ses bords, au-dessus de la bande du bas de la scène

#### Scenario: Une durée trop longue
- **WHEN** un `Toast` est donné au `Toaster` avec une durée de 8 s
- **THEN** il disparaît au bout de 3 s

### Requirement: Une seule façon de retirer une image
Une image qu'on peut retirer (photo de profil, image d'un choix du Sondage, image jointe d'un message du chat) SHALL
porter la même commande de retrait : le bouton rond en coin de la vignette (`Thumb`), avec un libellé accessible.

#### Scenario: Retirer l'image d'un choix
- **WHEN** le joueur veut retirer l'image d'un choix du Sondage
- **THEN** il clique le bouton rond en coin de la vignette, comme pour sa photo de profil ou une image jointe du chat

### Requirement: Résultats des manches identiques d'une activité à l'autre
Les résultats d'une manche (jeux de cartes, Demi-disque) SHALL utiliser le même `ResultsPanel`, avec l'apparence
actuelle des jeux de cartes ; le Demi-disque abandonne ses lignes teintées en grille. La Roulette, sans points, montre
seulement le mot tiré.

#### Scenario: Fin d'une manche de Demi-disque
- **WHEN** une manche de Demi-disque se termine
- **THEN** ses résultats ont la même apparence que ceux d'une donne de Tarot

### Requirement: Valeurs alignées sur les jetons
Les tailles MUST suivre l'échelle des jetons. Les valeurs écrites à la main sans jeton exact (espacements de 3, 5, 7 ou 9 px ; textes de 10,5, 11,5 ou 12,5 px)
SHALL être arrondies au jeton voisin (écart d'au plus 1 px) ; chaque écart visible MUST être listé avec ses captures
avant et après.

#### Scenario: Un espacement de 5 px
- **WHEN** une feuille contient `gap: 5px`
- **THEN** il devient le jeton voisin, et la capture de l'écran touché est jointe à la tâche

### Requirement: Résultats en trois temps
`ResultsPanel` SHALL porter, en plus de son titre, de sa note, de ses lignes et de son pied : `outcome` (la ligne de
l'issue sous le titre, en gras, avec `tone` `ok` ou `danger` : une pastille teintée, le sens dit aussi par les mots),
`breakdown` (le court détail, après les lignes) et `details` (ce qui s'ouvre à la demande : un `<details>` natif,
fermé par défaut, dont le libellé est `detailsLabel`, « Le détail du calcul » par défaut). `ResultSteps` SHALL
montrer des étapes nommées (une étiquette, une valeur ; `total` : une ligne de total séparée), dans une liste de
définitions. Le titre MUST être plus grand que le texte des lignes, et les points d'un `ScoreRow` plus grands que son
nom, en chiffres de largeur fixe. Leur section du kit MUST montrer chaque partie, et leurs tests le balisage et
l'ouverture du détail au clavier.

#### Scenario: Le détail à la demande
- **WHEN** un joueur tabule jusqu'à « Le détail du calcul » et appuie sur Entrée
- **THEN** les étapes du calcul s'affichent sous le libellé ; Entrée de nouveau les referme

### Requirement: Aucun débordement horizontal à 360 px
Un panneau de 360 px de large, le plus étroit, SHALL tout tenir dans sa largeur : ni la page ni une scène d'activité
ne défilent de côté. L'application MUST garder la largeur du panneau quel que soit le contenu de son
en-tête ; dans l'en-tête, hors ligne compris, la clé du salon, l'avatar et le bouton de fermeture SHALL rester entiers
et atteignables : le badge « Reconnexion… » prend la place du logo et se coupe d'un « … » s'il manque encore de place.
Une rangée de boutons sous une scène (Roulette) ou dans un sondage du chat SHALL passer à la ligne (`Stack` `wrap`),
plutôt que de déborder.

#### Scenario: En-tête hors ligne à 360 px
- **WHEN** la connexion tombe dans un panneau de 360 px, puis que le joueur ouvre ses réglages
- **THEN** « Reconnexion… » s'affiche dans l'en-tête, la page n'est pas plus large que le panneau, la clé, l'avatar et
  le bouton de fermeture sont dans le panneau, et rien ne défile de côté

#### Scenario: Les boutons d'un sondage du chat à 360 px
- **WHEN** l'auteur d'un sondage ouvert le voit dans le chat d'un panneau de 360 px, « Valider ma réponse » et
  « Terminer le sondage » à montrer
- **THEN** les deux boutons restent dans le panneau, passant à la ligne s'il le faut, et aucun élément n'est plus large
  que la scène
