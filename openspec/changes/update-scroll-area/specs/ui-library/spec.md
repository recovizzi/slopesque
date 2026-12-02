## ADDED Requirements

### Requirement: Barre de défilement de l'application
Toute zone de l'interface qui défile SHALL être une `ScrollArea` de la bibliothèque : la barre du navigateur cachée,
une barre fine (le pouce, sa longueur et sa place comme parts de la zone, aucun pouce quand tout tient) dessinée
**par-dessus** le contenu, le long de son bord, sans prendre de place. Le défilement natif (molette, pavé tactile,
clavier, doigt, `scrollIntoView`, focus) MUST rester celui du navigateur, et la zone qui défile reste l'élément
accessible (la barre cachée aux lecteurs d'écran).

À la souris, le pouce MUST se saisir et se glisser : le défilement suit le pointeur tant que le bouton est tenu, même
hors de la zone, dans la proportion de la zone (le pouce est à la piste ce que la zone est au contenu), borné au début
et à la fin. Un appui sur la piste hors du pouce MUST faire défiler d'une page vers lui ; la molette au-dessus de la
piste fait défiler la zone.

Une bande le long du bord, un peu plus large que le pouce, MUST faire grossir le pouce quand la souris s'en approche
(de 3 à 8 px environ, en douceur) ; il reste gros pendant qu'on le glisse. Rien d'autre ne bouge ni ne change de
taille. Sous `prefers-reduced-motion`, le pouce change de taille sans transition. Au doigt (sans survol), ni bande ni
saisie : le doigt fait défiler la zone.

Un `overflow: auto | scroll` hors de la `ScrollArea` MUST faire échouer la vérification de l'interface, sauf une
exception nommée avec sa raison (le document d'une page dans son propre onglet).

#### Scenario: Saisir le pouce du chat
- **WHEN** Léa saisit le pouce de la barre du chat et le descend de 25 px, sur une piste de 250 px pour 1 000 px de
  messages, puis sort de la zone sans lâcher
- **THEN** le chat défile de 100 px et suit encore le pointeur ; lâché, le pointeur ne le fait plus défiler

#### Scenario: Le pouce grossit sans rien déplacer
- **WHEN** la souris arrive sur le bord droit du chat
- **THEN** le pouce s'élargit (environ 8 px) par-dessus les messages ; les messages, le champ et la zone gardent leur
  place et leur taille

#### Scenario: Une page d'un appui sur la piste
- **WHEN** Léa appuie sur la piste sous le pouce
- **THEN** la zone défile vers le bas d'environ une page

#### Scenario: Une zone qui défile seule
- **WHEN** une feuille de style d'une fonctionnalité écrit `overflow: auto` sur une liste
- **THEN** `pnpm --filter @slopesque/web lint` échoue et demande une `ScrollArea` (ou une exception nommée)
