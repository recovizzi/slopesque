## Context

La coque du panneau (`apps/web/src/app/`) montre une seule scène selon `room.activity` (`Stage.tsx`) ; le volet de
gauche (`LeftDrawer.tsx`) porte le chat dès que l'activité n'est pas le Chat ; `useUnreadChat`, `useVoteOpensChat` et
les classes de `<body>` (`useBodyClasses`) suivent la même règle. Le brouillon du chat est gardé sur l'appareil par
`lib/chat-draft.ts` (`localStorage` de la page de l'extension). La maquette validée (APPS-001, 2026-12-01) dessine
les bulles, le lanceur « frost » et les confirmations.

## Goals / Non-Goals

**Goals :** un mode applications à côté du salon, sans rien changer pour les autres joueurs ; un registre où ajouter
une application tient en une entrée ; une API minimale pour qu'une application garde sa mémoire et signale quelque
chose ; le chargement à la demande ; 360 px ; clair et sombre.

**Non-Goals :** le contenu du Sondage et `poll:post` (changement `add-poll-app`) ; les autres applications ; un
compteur sur une bulle (plus tard) ; des données d'application côté serveur ; le retrait du Sondage des activités de
groupe.

## Decisions

### 1. Où vit le mode : une fonctionnalité `features/apps/`

Le mode est une fonctionnalité comme les autres : `features/apps/` porte le registre (`registry.ts`), la logique pure
(`model.ts` : ouvrir, afficher, fermer, la règle des 5, la plus ancienne, la lecture de ce qui est gardé — testée),
l'état (`store.ts`, un petit store zustand à part : l'état du salon n'en dépend pas), les bulles (`Rail.tsx`), le
lanceur (`Launcher.tsx`), la scène des applications (`AppsStage.tsx`), les confirmations (`AppDialogs.tsx`), ce que le
Salon dit et signale (`room-info.ts`, pur et testé) et l'API des applications (`api.ts`). La coque (`app/`) les pose
comme elle pose les activités. Le stockage sur l'appareil est dans `lib/app-memory.ts` (sans vue, comme
`chat-draft.ts`). Rejeté : un dossier `src/apps/` à la racine (une nouvelle couche, hors des règles de dépendances de
`ARCHITECTURE.md`) ; le registre dans `app/` (il dépend des types et du chargement du mode, pas de la coque).

Le registre nomme le point d'entrée de chaque application par un `import()` dynamique : une application est un dossier
de fonctionnalité (le Sondage : `features/poll/PollApp.tsx`), comme le chat importe la carte du sondage. Vite en fait
un morceau séparé, chargé à la première ouverture (`React.lazy` + `Suspense`, gardé une fois chargé).

### 2. Ordre des bulles et « la plus ancienne »

La liste des ouvertes est rangée de la plus récemment **affichée** à la moins récente (ouvrir ou afficher une
application la remonte à gauche, décision du 2026-12-01). Chaque entrée garde aussi sa **date d'ouverture** : la 6e
ouverture ferme la plus anciennement ouverte, pas la moins récemment affichée (« la plus ancienne (date
d'ouverture) »). Rejeté : un seul ordre pour les deux (ou la bulle ne remonte pas, ou on ferme la moins utilisée).

### 3. Les deux modes : la scène et le volet

`App` calcule `app` (l'application affichée, nulle quand la salle est bloquée) et la donne à la scène, au volet et
aux hooks : le volet de gauche montre le chat dès que l'activité n'est pas le Chat **ou** qu'une application est
affichée (la même branche, les mêmes onglets) ; `useUnreadChat`, `useVoteOpensChat` et `chatSeen` reçoivent la même
valeur. Sur la scène, l'activité du salon reste **montée** dans un conteneur `room-stage` (`display: contents`,
`display: none` en mode applications : une table, un sondage en cours de réponse, Low Tide gardent leur état) ; seule
l'activité Chat est démontée de la scène (le chat est alors dans le volet, jamais deux fois). Rejeté : démonter
l'activité du salon (Low Tide rechargé, un brouillon de l'hôte perdu au retour).

Les applications ouvertes sont montées dans `apps-stage`, chacune dans sa section, `hidden` sauf l'affichée ; le
lanceur se pose par-dessus la scène, la scène floutée (`filter: blur` sur ce qu'elle montre, plus fiable qu'un
`backdrop-filter` seul dans Chrome, cf. maquette) sous un voile clair translucide.

### 4. La mémoire des applications

`appSlot(appId, key, initial, isValid)` déclare une valeur, que `useAppSlot(slot)` renvoie en `[valeur, changer]` comme `useState` (`slot.get()` / `slot.set(v)` hors d'un composant) ; une valeur relue que `isValid` refuse vaut la valeur initiale ; la valeur (JSON) est gardée dans
`localStorage` sous `slp-app:<serveur>|<compte>|<application>|<salon ou *>|<clé>` : partagée entre les salons par
défaut, propre au salon quand l'application déclare `memory: 'room'` (elle suit le changement de salon). Fermer une
application efface toutes ses clés (tous salons). Les ouvertes et l'affichée : `slp-apps:<serveur>|<compte>`. Un cache
en mémoire et `useSyncExternalStore` : deux composants d'une application lisent la même valeur. Rejeté :
`chrome.storage` (asynchrone : un brouillon vide au premier rendu) ; l'état React seul (perdu au rechargement du
panneau).

### 5. Les points rouges

`useAppDot(appId)` renvoie `(on) => void` : un point sur la bulle de l'application, ignoré quand elle est affichée,
effacé quand elle s'affiche ; en mémoire seulement (un rechargement l'efface). Le point du Salon est calculé (pur,
`room-info.ts`) de l'état du salon : mon tour à une table (la place dont c'est le tour est la mienne), un vote ouvert
où je peux voter et n'ai pas voté, une mention non lue (le badge du chat bleu, donc selon le réglage des
notifications) ; seulement en mode applications. Son infobulle dit l'activité et la raison (« Salon · Tarot : à toi
de jouer »). Une bulle à point cachée par le défilement reporte son point sur Applis.

### 6. Tester la règle des 5 avec une seule application prête

Une seule application est prête : la 6e ouverture ne peut pas se tester avec de vraies applications. La version de
**développement** (`__RELEASE__` faux, celle des tests de bout en bout) lit une clé de l'appareil,
`slp-apps-try-soon`, qui rend les « Bientôt » ouvrables en coquille vide (« Bientôt ici. ») ; la version publiée ne
contient pas ce code (éliminé à la construction). Rejeté : des applications de test inscrites dans le registre (vues
de tous dans le lanceur) ; une injection par `window` (une porte ouverte dans la version publiée).

### 7. Animations

Technique FLIP sur la rangée des ouvertes : avant chaque rendu qui change l'ordre, la position de chaque bulle est
lue ; après, chaque bulle déplacée part de son ancienne place (`transform`) et glisse à la nouvelle ; une nouvelle
monte du bas en fondu ; une fermée reste un instant (gardée par l'état), descend et s'efface, puis disparaît. Sous
`prefers-reduced-motion`, rien ne bouge. Rejeté : une bibliothèque d'animation (une dépendance pour 5 bulles).

### 8. Largeur étroite

Aucune bulle n'écrit son nom (décision du 2026-12-02 : lourd, l'icône parle, l'infobulle le dit ; il n'y a plus de nom court au registre). Sous 560 px de panneau : bulles de 34 px au lieu de 40 (le nom reste le nom accessible et l'infobulle), la marque sans son
nom, la clé réduite à son icône (copie au clic, la clé dans son nom accessible). La ✕ reste visible sur chaque bulle
(décision « ✕ toujours visible »). Rejeté : deux rangées (maquette B, ~50 px de hauteur en moins pour la scène).
