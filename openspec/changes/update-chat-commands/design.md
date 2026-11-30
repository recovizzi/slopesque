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

**Non-Goals:**
- Changer le protocole, les droits (le serveur décide toujours) ou le texte des commandes existantes.
- Une nouvelle commande (`/aide`) ou une commande masquée selon le contexte (questions ouvertes).

## Decisions

### 1. L'audit des chemins du choix d'une activité

| Chemin | Avant | Après |
|---|---|---|
| Fenêtre `/activity` (`ActivityPicker`, tout joueur ; l'hôte : tout de suite, un autre : un vote) | Cartes → la liste des jeux, un jeu nommé | inchangé |
| `/activity <activité> [format]` (`/activity cartes tarot 5`, `/activity poker`…) | le choix nommé | inchangé |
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

## Risks / Trade-offs

- [Un `room.cards.game` en retard (un autre hôte vient de changer le jeu)] → l'hôte choisit ce qu'il voit ; le
  serveur applique un choix valide, et la ligne du chat dit lequel.
- [`rules.cardGame` écrit en plus de `rules.activity`] → une écriture seulement quand le jeu change.
- [Un raccourci « menu » pris par erreur] → il ouvre une fenêtre, qui se ferme (Échap, ×) sans rien changer.

## Migration Plan

Aucune : la clé `rules.cardGame` est lue quand elle existe ; le protocole ne change pas.
