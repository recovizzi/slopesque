## Context

Une activité se choisit par plusieurs chemins, tous vers l'intention `activity:choose` (le serveur : l'hôte change tout
de suite, un autre joueur lance un vote) ou vers le commutateur du serveur (`ActivitySwitch`). Le choix est l'union
`ActivityChoice` (`update-protocol-v2`, décision 9) : une table de cartes joue toujours un jeu (`cardGame`
obligatoire), le Demi-disque peut garder son mode (`mode: null`), le Tarot son nombre de places (`tarotPlayers: null`).

Les commandes du chat sont lues seulement par le panneau : le serveur ne reçoit que les intentions qu'elles envoient
(`activity:choose`, `credit:give`, `effect:play`, `host:ask`, `kick:ask`) et ne lit aucun texte de commande.

## Goals / Non-Goals

**Goals:**
- « Cartes » choisi sans jeu : partout la même règle, écrite dans la spec, testée chemin par chemin.
- `/activity menu` : la fenêtre des activités sans taper la suite.
- Ajouter, retirer ou changer une commande en un seul endroit.

- Second tour (2026-11-30) : le nombre de joueurs choisi avec le jeu, par tout joueur ; le jeu en cours marqué ; une
  commande proposée et acceptée seulement là où elle sert.

**Non-Goals:**
- Changer les droits (le serveur décide toujours) ou le texte des commandes existantes. (Premier tour : ni protocole ni
  données ; le second tour change le choix de Cartes, décision 8.)
- Une commande `/aide` (refusée par l'utilisateur le 2026-11-30 : l'aide est la liste « / »).

## Decisions

### 1. L'audit des chemins du choix d'une activité

| Chemin | Avant | Après |
|---|---|---|
| Fenêtre `/activity` (`ActivityPicker`, tout joueur ; l'hôte : tout de suite, un autre : un vote) | Cartes → la liste des jeux, un jeu nommé | inchangé |
| `/activity <activité> [format]` (`/activity cartes tarot 5`, `/activity coinche`…) | le choix nommé | inchangé ; un jeu à plusieurs nombres écrit sans nombre (`/activity poker`) : la fenêtre sur ce jeu (décision 12) |
| `/activity cartes` (sans jeu), `/activity demi-disque` (sans mode) | la fenêtre ouverte sur les jeux / les modes | inchangé (décision 3) |
| `/activity` seule | la fenêtre | inchangé ; `/activity menu` aussi (décision 4) |
| Paramètres → Partie, liste « Activité » (l'hôte) | Demi-disque : `mode: null` (garde son mode) ; **Cartes : toujours le Trou du cul** | **Cartes : le jeu de la table** (décision 2) |
| Paramètres → Partie, liste « Jeu » (l'hôte, en Cartes) | le jeu nommé | inchangé |
| Vote d'un joueur (fenêtre ou commande) | le choix nommé, gardé en mémoire et appliqué tel quel | inchangé |
| « Distribuer » d'un jeu depuis une autre activité (`ActivitySwitch.enter`) | le jeu distribué | inchangé |
| Nouveau salon | le Chat (`activityOf` sans règle) | inchangé |
| Chargement d'un salon (redémarrage) : le jeu de la table | **toujours le Trou du cul**, même avec le Hold'em gardé dans `rules.activity` | **le jeu gardé** (`rules.cardGame`, sinon celui de l'activité gardée, sinon le Trou du cul) |
| `rules.activity` gardée | l'union, migrée par `0005` | inchangé |

### 2. « Cartes » sans jeu : le panneau envoie le jeu de la table

La liste « Activité » envoie `cardsChoice(room.cards.game)` : le jeu que la table joue ou a joué en dernier, que tout
joueur voit déjà (`CardsView.game`), le Tarot avec ses places (`tarotPlayers: null`). Le serveur reçoit un choix
complet, qu'il valide comme tout autre (règle « Le serveur fait foi » : rien de caché ici).

Rejeté : `cardGame: null` dans l'union (« le jeu de la table », comme `mode: null`). Le choix gardé et diffusé
(`RoomState.activity`, `rules.activity`) doit nommer un jeu (`cardGameOf`, `scoreKey`) : le serveur devrait le remplacer
avant de le garder, l'intention et l'activité jouée n'auraient plus le même type (décision 9 de `update-protocol-v2`),
et le protocole changerait (un `null` qu'un serveur du protocole 2 refuse).

### 3. `/activity cartes` ouvre toujours la fenêtre sur les jeux

La fenêtre et la commande **nomment** un format : sans lui, la commande ouvre la fenêtre sur la question (comme
`/activity demi-disque`). Seule la liste « Activité » de Partie choisit une activité sans format, suivie de la liste
du format (« Jeu », le mode du Demi-disque) : c'est là que le format de la table est gardé, pour le Demi-disque comme
pour les Cartes. Rejeté : reprendre le jeu de la table dès `/activity cartes` — une commande écrite qui change
l'activité sans dire laquelle, et un comportement spécifié changé sans demande (question ouverte).

### 4. Le jeu de la table, gardé avec le salon

`rules.cardGame` (jsonb) : écrit quand le jeu de la table change (`CardsActivity.choose`, une écriture seulement si le
jeu change), lu au chargement (`CardsTable.init`) : `rules.cardGame`, sinon le jeu de `rules.activity` quand c'est
Cartes, sinon le Trou du cul (le premier du catalogue). Une valeur inconnue (jsonb lu sans confiance) est ignorée.
Aucune migration : un salon existant n'a pas la clé et prend le jeu de son activité gardée, ce qui corrige aussi le
chargement d'une table de Hold'em qui montrait le Trou du cul. Rejeté : en mémoire seulement (perdu au redémarrage
pendant une autre activité) ; dans `rules.cards` (les réglages de la table, envoyés entiers dans la vue).

### 5. `/activity menu`

« menu » est la première suggestion de `/activity ` (avant les activités, filtrée comme elles par ce qui est tapé). La
prendre (clic, Entrée, Tab) **lance** la commande : la fenêtre s'ouvre, le champ se vide — c'est ce que la suggestion
promet, sans deuxième Entrée. Écrite en entier, `/activity menu` + Entrée fait de même. Mêmes droits que la fenêtre :
le serveur décide (l'hôte tout de suite, un autre joueur : un vote, verrouillée pendant un vote en cours). Le nom est
celui de l'utilisateur (« menu ») ; la commande garde son alias `/activité`. Rejeté : remplir `/activity menu` et
attendre Entrée (deux gestes pour une fenêtre).

### 6. Un registre déclaratif, une lecture par commande

`apps/web/src/features/chat/commands/` : `registry.ts` (le type `Command` et ce qui en dérive), un fichier par
commande ou famille (`activity.ts`, `credit.ts`, `effect.ts`, `room.ts` pour `/hote` et `/kick`), `index.ts` (la
liste, dans l'ordre de la liste « / »). Une commande déclare :

- `id` (le nom stable du code), `code` (le nom montré et écrit), `names` (tout ce qu'on peut taper, sans accents ni
  majuscules, `-` et `_` lus comme des espaces), `hint` (sa ligne dans la liste « / ») ;
- `when` (facultatif) : la raison, dite tout de suite, pour laquelle elle ne sert pas ici ; le serveur refuse de toute
  façon (aucune commande ne s'en sert aujourd'hui) ;
- `suggest(arg, ctx)` (facultatif) : ce qui peut suivre (le texte de l'argument, son aide ; `run` : la prendre lance
  la commande) ;
- `read(arg, ctx)` : **la seule lecture de sa suite**, `{ complete, outcome }` — `complete` dit qu'Entrée l'envoie même
  avec une suggestion affichée, `outcome` ce qu'elle fait : une note à moi seul, une fenêtre, une intention (typée par
  le protocole, avec ce que sa réponse dit), ou l'effet local du screamer.

En dérivent, sans liste parallèle : la liste « / » (code et aide), les suggestions de la suite (le nom tapé gardé
devant), la complétion (`isComplete`), la note « Commande inconnue » (les codes, dans l'ordre), et l'exécution
(`useSend`, un seul `switch` sur la forme de `outcome`). Le catalogue des activités et des jeux reste celui du
protocole (« Catalogue unique ») ; les alias tapés sont ceux de la commande, rangés par clé du catalogue
(`Record<CardGameKey, …>`) : un jeu ajouté sans ses alias ne compile pas.

Rejeté : une grammaire générique des arguments (des cases successives) — les suites diffèrent trop (un nom de
plusieurs mots, un format tapé sans son activité, un nom de joueur avec des espaces suivi de `+100`) et chaque
commande aurait besoin d'une échappatoire. Rejeté : le registre dans `lib/` — il ne sert qu'au chat et ses effets
nomment les fenêtres du chat.

### 7. Rien côté serveur ni dans `packages/shared`

Le serveur ne lit aucun texte de commande : il reçoit des intentions, déjà décrites une fois (le protocole). Les noms,
alias et aides sont du texte d'interface. Rejeté : le registre dans `packages/shared` — le serveur ne le lirait pas,
et le paquet porterait du texte d'interface et des choix de complétion.

### 8. Le nombre de joueurs dans le choix d'un jeu (second tour)

Décision de l'utilisateur : un joueur qui choisit ou propose un jeu choisit aussi ses réglages, sans l'onglet Partie de
l'hôte. Le réglage d'un jeu qui fait partie du choix d'une activité est son **nombre de joueurs** (la Coinche n'en a
qu'un) ; les autres (niveau des robots, distribution, règles du Hold'em, points de la Coinche) sont ceux de la table,
pour tous les jeux ou d'une partie à l'autre : ils restent dans Partie (question ouverte).

- **Protocole** : la variante Cartes de `ActivityChoice` porte, pour **chaque** jeu, `players` : un des nombres de
  places du jeu (son catalogue, `CARD_PLAYERS`), ou `null` (celui de la table, inchangé). Il remplace `tarotPlayers`,
  qui ne servait qu'au Tarot. Toujours envoyé (jamais facultatif) ; `cardsChoice(jeu)` donne `players: null`.
  `PROTOCOL_VERSION` reste 2 (rien de publié depuis 0.1.0) ; empreintes mises à jour exprès.
- **Données** : la migration `0008` réécrit `rooms.rules.activity` des salons aux Cartes (`tarotPlayers` → `players`,
  `null` pour les autres jeux), rejouable sans effet. Les votes gardés en base ne sont pas lus (décision 9 de
  `update-protocol-v2`).
- **Serveur** : `CardsActivity.choose` garde le nombre choisi comme le réglage « Joueurs » de Partie (`saveSettings`,
  la table préparée tout de suite hors d'une donne, à la donne suivante sinon) ; le libellé, pour la ligne du chat et
  la carte du vote, le dit pour un jeu qui a plusieurs nombres (« Trou du cul à 6 », « Tarot à 5 » ; « Coinche »).
  Le Tarot perd son `choose` et son `label` propres, devenus communs.
- **Fenêtre** : dans Cartes, chaque jeu est une ligne (`Choice`) suivie de ses nombres (`Segmented`, « 4 », « 5 »),
  le réglage de la table choisi d'abord ; un clic sur le jeu le lance (l'hôte) ou le propose (un autre), avec le
  nombre affiché — toujours un nombre, jamais `null`. Un seul clic, comme avant, et le nombre se voit avant.
- **Commande** : `/activity cartes holdem 4` (comme `/activity cartes tarot 5`) ; les suggestions proposent les
  nombres de tout jeu qui en a plusieurs ; sans nombre, la fenêtre sur ce jeu (troisième tour, décision 12).

Rejeté : une troisième étape (le jeu, puis le nombre) — un clic de plus à chaque choix, et le nombre ne se voit pas
avant ; tous les réglages de la table dans la fenêtre — ce ne sont pas ceux d'une activité ; garder `tarotPlayers` et
ajouter `players` à côté — deux champs pour la même chose.

### 9. Le jeu en cours marqué, le même choix grisé (second tour)

Dans la fenêtre, l'activité en cours (sa tuile) et, parmi ses formats, le format en cours — le jeu de la table, le mode
du Demi-disque, Low Tide — portent « en cours » (`Badge`, du texte lu par un lecteur d'écran) et `aria-current`
(`Choice.current`). Le jeu en cours **reste choisissable avec un autre nombre de joueurs** : le même jeu avec le même
nombre, ou une activité sans format déjà en cours, ne change rien — le choix est **grisé, sa raison dans son aide**
(« En cours à 5 joueurs : choisis un autre nombre pour changer. », « En cours : rien à changer. »). Grisé plutôt
qu'un clic sans effet (qui passe pour une panne) ou un vote pour rien.

Une seule règle, pure, dans `packages/shared` : `sameChoice(maintenant, choix, table)` — même activité ; pour les
Cartes, même jeu et même nombre (`players`, ou celui de la table s'il est `null`) ; pour le Demi-disque, même mode (ou
`null`). La fenêtre grise, la commande répond par une note (« Déjà en cours : Tarot à 5. »), et le serveur refuse le
même choix (`ActivitySwitch.choose`, pour l'hôte comme pour un vote) avec la même phrase : un ancien panneau ou une
commande écrite ne lancent pas un vote pour rien.

### 10. Une commande proposée et acceptée là où elle sert (second tour)

Chaque commande dont l'usage dépend du salon déclare `when(ctx)` : la raison, en français, pour laquelle elle ne sert
pas ici, ou `null`. Le registre en dérive tout : la liste « / » et la note « Commande inconnue » ne citent que les
commandes qui servent ; leur suite n'est pas proposée ; écrite en entier et envoyée, elle répond par la raison, à moi
seul, **sans rien envoyer** au serveur (qui garde ses refus : un panneau en retard, une autre version). Les règles
reprennent celles du serveur, lues dans l'état du salon que tout joueur reçoit (rien de caché) :

| Commande | Sert quand | Sinon, la note |
|---|---|---|
| `/activity` | toujours pour l'hôte ; un autre joueur : aucun vote en cours (`Votes.launch`) | « Un vote est déjà en cours dans le chat : attends sa fin. » |
| `/hote` | je ne suis pas l'hôte, et l'hôte est absent depuis 5 min ou plus, a quitté le salon, ou il n'y en a pas (`RoomHost.ask`) | « Tu es déjà l'hôte. » ; « L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min. » ; « L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min. » |
| `/credit-social` | un autre joueur est dans le salon (jamais à soi : `SocialCredit.give`) | « /credit-social sert avec un autre joueur : tu es seul dans le salon. » |
| `/kick` | Cartes, une donne en cours, un joueur dont le tour dure depuis 30 s, aucun vote en cours (`askKick`) | « /kick ne sert que pendant une partie de cartes. » ; « Personne ne fait attendre la table : /kick vise le joueur dont le tour dure depuis 30 s. » ; le vote en cours |
| `/effet` | toujours (le nombre d'effets à la fois est vérifié par le serveur, à l'envoi) | — |

Le contexte (`CommandContext`, construit par `contextOf(salon, moi, maintenant)`) : les joueurs, moi, l'hôte (le mien
ou non, son identifiant), l'activité jouée (le choix entier, son format), l'heure du serveur (mon horloge corrigée de
l'écart mesuré : l'absence de l'hôte), un vote en cours, la table de cartes (`round`, le joueur en retard `late`, le
nombre de places de chaque jeu) et le mode du Demi-disque. Ce qu'il lui faut et que la vue ne disait pas :
`CardsTableView.round` (une donne ou une partie se joue : `inRound` du serveur), ajouté au protocole. Le texte du refus
de `/hote` (`hostStays`) passe dans `packages/shared` : le panneau et le serveur disent la même phrase. Le refus de
`/kick` hors d'une partie devient celui de l'utilisateur (« /kick ne sert que pendant une partie de cartes. »).

Rejeté : la commande grisée dans la liste avec sa raison — l'utilisateur veut qu'elle ne soit pas proposée ; la raison
reste dite si on l'écrit. Rejeté : `/aide` (décision de l'utilisateur).

### 11. Un effet par activité, plus tard

`when`, `suggest` et `read` reçoivent le **même** contexte. Une commande qui devra agir autrement selon l'activité,
mon rôle ou l'état du jeu le lit dans `read` (et ses suggestions dans `suggest`) : par exemple une commande `/passe`
qui enverrait `cards:pass` au Tarot, une autre intention au Hold'em, et ne servirait pas ailleurs (`when` :
« /passe ne sert que pendant une partie de cartes. »). Un besoin nouveau du contexte s'ajoute à `CommandContext` et à
`contextOf`, lu dans l'état du salon reçu (jamais une information cachée), et les tests du registre donnent un
contexte par cas (`registry.test.ts`, `context.test.ts`).

### 12. Un jeu sans son nombre : la fenêtre sur ce jeu (troisième tour)

Retour de l'utilisateur (2026-11-30) : un jeu qui a plusieurs nombres de joueurs, écrit sans nombre
(`/activity cartes tarot`, `/activity poker`, `/activity trou du cul`), **ouvre la fenêtre sur ce jeu** au lieu de
garder en silence le nombre de la table. `parseActivity` rend alors `{ kind: 'cards', game }` ; la fenêtre
(`CommandWindow.game`) s'ouvre sur les jeux de cartes, la ligne du jeu marquée (l'anneau d'une ligne choisie,
`--ring-select`) et le bouton de son nombre choisi (le réglage de la table) en focus : les flèches changent le nombre,
un clic sur le jeu le lance ou le propose. Entrée ouvre la fenêtre même avec les suggestions des nombres affichées (la
commande est complète). Avec un nombre (`/activity cartes tarot 5`) ou pour un jeu à un seul nombre (la Coinche), la
commande agit tout de suite, comme avant. Le jeu en cours écrit sans nombre ouvre aussi la fenêtre (le même nombre y
est grisé, un autre se choisit) plutôt que la note « Déjà en cours ».

**Les jeux alignés** : dans la fenêtre, la liste des jeux est une grille de deux colonnes (`subgrid` par ligne) : les
jeux dans la première, tous de la même largeur ; leurs nombres de joueurs dans la seconde, de la largeur des plus
longs, alignés à gauche (la Coinche, sans choix, la laisse vide), le libellé « Joueurs » au-dessus d'eux (retour du
2026-11-30 : la description du jeu gagne en largeur). Sous 560 px de large (le panneau à 360 px), une
seule colonne : les nombres passent sous leur jeu, en retrait, le libellé à leur gauche (les nombres tiennent). Rejeté : une largeur fixe pour les nombres (fragile,
au gré des polices) ; les nombres toujours sous le jeu (une ligne de plus par jeu à la largeur habituelle).

## Risks / Trade-offs

- [Un `room.cards.game` en retard (un autre hôte vient de changer le jeu)] → l'hôte choisit ce qu'il voit ; le
  serveur applique un choix valide, et la ligne du chat dit lequel.
- [`rules.cardGame` écrit en plus de `rules.activity`] → une écriture seulement quand le jeu change.
- [Un raccourci « menu » pris par erreur] → il ouvre une fenêtre, qui se ferme (Échap, ×) sans rien changer.
- [L'heure du panneau pour `/hote`] → l'heure du serveur estimée (écart mesuré) : à quelques secondes près, la note
  peut dire « dans 1 min » quand le serveur accepterait déjà ; le serveur décide de toute façon.
- [Une commande masquée qu'un joueur cherche] → l'écrire en entier donne sa raison ; la liste « / » dit ce qui sert.
- [Le nombre de joueurs choisi pendant une donne du même jeu] → appliqué à la donne suivante, comme dans Partie ; la
  ligne du chat dit le jeu et son nombre.

## Migration Plan

Premier tour : aucune (la clé `rules.cardGame` est lue quand elle existe). Second tour : `0008_activity_choice_players`
réécrit `rules.activity` des salons aux Cartes (`tarotPlayers` → `players`, `null` ailleurs), rejouable ; le serveur
lit ensuite les règles telles quelles. Numérotée `0008` après `0007_media_frames` (`add-image-viewer`, arrivé en même temps) ;
une base de développement qui l'avait déjà appliquée sous le numéro `0007` la rejoue sans effet (requête
rejouable, testée deux fois de suite).
