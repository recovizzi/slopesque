## Why

L'utilisateur veut une dernière application avant la release 0.2.0 (tâche APPS-010) : un **petit forum du salon** où
chacun publie une **proposition** écrite avec le Texte riche et où tous disent leur **envie en couronnes** (0 à 10),
« pour retirer des avis sur des sujets variés ». La phase 1 (design et maquette vivante, `.ai-docs/apps-010/`) est
validée : « ça me semble entièrement répondre à mon besoin ».

## Décisions de l'utilisateur

2026-12-06, avant la maquette :

1. **Portée : un salon.** Les propositions appartiennent au salon (« partager avec un avis à la manière d'un petit
   forum intégré ») ; les données suivent le changement de salon ; le CSV exporte celles du salon courant.
2. **Modifier et supprimer : exactement comme un Texte riche du chat** — la règle partagée (`message-edit.ts` :
   `DOC_EDIT_WINDOW` = 15 min, `editCheck` / `docSaveCheck`), aucune constante dupliquée ; supprimer : les mêmes
   15 min après la publication ; les deux boutons sur la carte, pour l'auteur seulement.
3. **Zéro : aucun contrôle dédié.** 0 se donne en glissant à gauche au-delà de la première couronne ; un clic sur la
   moitié gauche de la première donne une demi-couronne (1/10). Clavier et lecteur d'écran l'atteignent par le curseur.
4. **L'auteur peut noter** sa propre proposition.
5. **Chacun change son avis à tout moment**, sur toutes les propositions.
6. **CSV** : tout joueur peut le télécharger (bouton à droite de l'en-tête).
7. **Ordre** : les plus récentes d'abord, avec un choix « Par date » / « Par couronnes ».
8. **Modération** : une commande de la console d'admin supprime une proposition après les 15 min (une commande CLI ;
   une interface viendra après la release).

2026-12-06, après la maquette :

9. **Le nom : « proposition »**, jamais « recommandation » (« plus cohérent avec le fait de rechercher un avis ») ;
   l'application s'appelle **Propositions** ; dans le code : `proposal` / `proposals`.
10. **Le texte gris du bas : « Une idée à proposer ? »** — l'outil sert à des sujets variés, pas seulement au
    « ticketing » de Slopesque (mots, exemples, état vide et CSV dans cet esprit).
11. **Le CSV porte la moyenne et le nombre d'avis de chaque proposition, notée ou non** : « ce n'est pas un leak
    important d'avoir la moyenne sans voter, le but est d'inciter les utilisateurs à voter en la masquant par défaut
    […] l'information n'est pas secrète ». **Exception volontaire à la règle 4**, limitée au CSV ; dans l'application,
    le serveur n'envoie la moyenne qu'après mon avis.
12. **Tri « Par couronnes »** : mes propositions notées d'abord par moyenne, puis « Pas encore notées par toi » par
    date — validé.
13. **Le nombre d'avis est visible avant de noter** — validé (« inciter l'utilisateur à participer »).
14. **Une ligne dans le chat** à la publication : « <pseudo> a publié une proposition » ; si des joueurs y sont
    mentionnés, la ligne ajoute « dans laquelle vous êtes cité @pseudo » (chacun) et crée une vraie notification de
    mention (la pastille et la bulle bleue du chat), par la mécanique existante des mentions. `@everyone` / `@activity`
    restent désactivés dans une proposition.
15. **La moyenne** : or fondu dans les mêmes couronnes + un trait fin — validée (« clair et propre »).

2026-12-06, après essai de l'application :

16. **CSV sur une ligne par proposition** : « que le contenu text soit inline afin d'éviter le format bizarre dans le
    csv tout en le formatant pour les strings afin d'éviter les bugs liés au ';' et ',' » — le texte aplati (« / » à
    chaque saut de ligne) et tout champ texte toujours entre guillemets ; les nombres restent nus.
17. **L'en-tête sans le nom du salon** : une seule ligne (icône, « Propositions », « CSV » à droite), icône et bouton
    plus petits ; le salon reste dans le nom du fichier CSV.
18. **Propositions gardées 30 jours** : « elles peuvent contenir des images, doivent avoir une durée de vie de 30j avant
    d'être supprimées pour rester dans la logique éphémère des données en base » — supprimées 30 jours après leur
    publication (avis, ligne du chat, images avec elles), comme les messages ; remplace « Pas de purge à 30 jours ».
19. **La ligne de l'état vide « Les propositions restent 30 jours. »** — validée par l'utilisateur.

## What Changes

- **Nouvelle application « Propositions »** (`features/proposals/`, mémoire `room`) : la liste repliée, l'ordre, les
  couronnes, le lecteur, l'éditeur en mode proposition, la suppression, le CSV.
- **L'éditeur du Texte riche devient un composant réutilisable** (`features/richtext/editor/DocEditor`, profil
  `DocEditorProfile`, poignée `DocEditorHandle`) ; Texte riche et Propositions le montent ; une carte de document
  présentationnelle (`DocCardView`) et des sources du lecteur partagé. Aucun changement visible pour Texte riche, sauf
  « Envoyer » vraiment grisé avec sa raison (sa spec le voulait).
- **Bibliothèque** : `CrownRating` (les couronnes d'envie, un curseur 0–10 par demi-couronnes) ; l'icône `bulb` ;
  `.btn[aria-disabled='true']` grisé.
- **Protocole** (`protocol/proposals.ts`) : `proposal:list`, `proposal:get`, `proposal:post`, `proposal:edit-open`,
  `proposal:edit`, `proposal:delete`, `proposal:rate`, `proposal:export` ; l'évènement non numéroté `proposal` ; le
  message de chat `proposal` (la ligne de publication). Moteurs : `proposals.ts` (la note, la moyenne des autres, le
  tri).
- **Serveur** : `activities/proposals/` (module sans activité) ; tables `proposals`, `proposal_ratings`,
  `proposal_media` (migration) ; usage de média `proposal` (durable, gardé tant qu'une proposition le référence) ; la
  préparation d'un document du chat partagée (`DocPrep`) ; débit `proposals` ; commandes `proposals:list` et
  `proposals:delete`.

## Choix par défaut (à confirmer au test)

- Un clic sur la ligne de publication ouvre la proposition dans l'application.
- Une mention ajoutée par une modification ne publie pas de nouvelle ligne ; la ligne garde le titre publié.
- La ligne porte le titre : « Léa a publié une proposition : « Des tapis de table au choix » ».
- Supprimer une proposition (auteur ou admin) retire aussi sa ligne du chat.
- 200 propositions au plus par salon ; débit de publication et de modification : 6 par 10 min.
- La ligne de publication ne se cite pas (« Cette ligne ne peut pas être citée. ») ; les réactions y restent permises.
- L'auteur qui se mentionne lui-même n'est pas repris dans « dans laquelle vous êtes cité ».
- Une proposition demande un titre **et** un corps (la règle du Texte riche : « Le document est vide. »).
- Le CSV : les plus récentes d'abord ; l'auteur par son nom actuel dans le salon (« un ancien joueur » sinon) ; la
  moyenne arrondie au dixième, virgule décimale.
- La ligne du chat est un bouton discret (fond gris, italique), atteignable au clavier ; le look est à valider.
- Une image d'une proposition dans la visionneuse : son titre dans l'encart d'information, sans réponse ; « Modifier
  dans Dessin » sans retour vers la proposition.
- Renommer un emoji du salon ne réécrit pas les propositions (les documents du chat, si).
- Les images libérées partent au balayage horaire suivant.

## Impact

- Specs : `proposals-app` (nouvelle) ; `richtext-app`, `chat-activity`, `personal-apps`, `ui-library`,
  `media-storage`, `admin-console` (ajouts), `data-retention` (la purge des propositions).
- Code : `packages/shared`, `packages/engines`, `apps/server` (module, migration, médias, console),
  `apps/web` (`design/`, `features/richtext/` réorganisé, `features/proposals/`, `features/chat/` : la ligne),
  `tests/e2e` (suite `proposals`).
