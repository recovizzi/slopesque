## 1. Spécification

- [x] 1.1 [spec] `decks-app` (nouvelle) ; `card-games` (habillage remplacé, apparence dans Partie et à la table) ;
      `media-storage` (usage `card`) ; `personal-apps` ; `admin-console` ; `ui-library` ; décisions dans `design.md`,
      choix par défaut dans `proposal.md`

## 2. Protocole et serveur

- [x] 2.1 [shared] `protocol/decks.ts` : vues (`DeckView`, `RoomDeckView`, `CardPicture`), intentions `decks:*`,
      `cards:look`, `DECK_LIMIT`, formes des cartes ; `CardsTableView.look`, réglage `look` ; `tarot:art*`, `art`,
      l'usage `trump` retirés ; instantanés du protocole mis à jour exprès
- [x] 2.2 [server] Migration `0013` : `card_designs`, `card_design_cards`, `media.still_key` / `still_bytes`,
      `trump_art` supprimée ; `pnpm db:check`
- [x] 2.3 [server] `media/` : usage `card` (forme exacte, deux versions, image fixe d'une animation, cadre d'une
      animation, 64 images et 8 s), `/media/:id/still`, ménage (créations, 6 h)
- [x] 2.4 [server] `decks/` : service (créer, 10 au plus, renommer, image, échange, options d'un dos, dupliquer,
      supprimer), passerelle, membres actuels, `decks:room`
- [x] 2.5 [server] La table : `look.service.ts` (choix de l'hôte, instantané à chaque donne, départs, création
      supprimée) ; chaque jeu appelle `dealing()` ; `TarotOptions` sans habillage
- [x] 2.6 [server] Console : `decks <nom>`, `decks:delete <id>` ; modération sans `trump_art`
- [x] 2.7 [server] Tests contre le vrai serveur (`test/decks.test.ts`) et de la table (`test/cards/`)

## 3. Bibliothèque

- [x] 3.1 [web] Jetons du tapis ; `Felt`, `Tilt` / `useTilt`, `RichSelect`, `Marquee` ; `?kit`, tests,
      `LIBRARY_CLASSES`

## 4. L'application

- [x] 4.1 [web] `features/decks/` : accueil (onglets, compteur, tapis, paquets, gestes, clavier, ranger), registre
- [x] 4.2 [web] Un jeu d'atouts : places, échange, import multiple, dépôt, nom, dupliquer, supprimer, poids
- [x] 4.3 [web] Cadrage (atout, dos), dos (bord, miroir, aperçu), GIF ; cadrage sur l'appareil
- [x] 4.4 [web] Tests (modèle : noms de fichiers, cadre, positions ; composants)

## 5. Partie et table

- [x] 5.1 [web] « Apparence des cartes » (`DeckChoices`, `DeckInfo`) à la place de `TrumpArt`
- [x] 5.2 [web] La table : `TrumpArtContext` depuis `look`, `CardBack` du dos choisi, animations (pli, survol, réduire
      les animations), option « Toujours voir les cartes Classique »

## 6. Vérification

- [x] 6.1 [e2e] Suite `decks` : deux joueurs ; un jeu d'atouts (images et un GIF animé) et un dos ; le choix de l'hôte
      vu à la donne suivante ; un changement en pleine donne ; le départ de l'auteur ; la limite de 10 ; la
      suppression confirmée ; captures 780 et 360 px, clair et sombre ; `kit.mjs`
- [x] 6.2 [check] `openspec validate add-decks-app --strict`, `pnpm check`, `pnpm build`, les six suites e2e

## 7. Retouches après le premier essai

- [x] 7.1 [spec] « Cadrer une image de carte » : image déposée ou collée ; « Un dos de carte » : les contrôles de
      l'atout ; `design.md` § 8
- [x] 7.2 [web] `usePicture`, `PictureControls`, `PictureDrop` partagés par `FrameSheet` et `BackEditor` ; tests ;
      à 360 px, le cadrage tient sur son tapis (les lignes de la grille à leur contenu)
- [x] 7.3 [e2e] Suite `decks` : une image déposée sur un atout, déposée puis collée sur un dos ; captures

## 8. Les jeux de noms de robots (APPS-009)

- [x] 8.1 [spec] `decks-app` : trois onglets, la limite, « Un jeu de noms de robots », le tapis ; `card-games` : « Les
      noms des robots » ; `admin-console` ; `proposal.md` (retouche, choix par défaut), `design.md` § 14
- [x] 8.2 [engines] `BotNames` (noms de Slopesque, règle, nettoyage) ; le tirage dans un jeu de noms, `renameBots` ; tests
- [x] 8.3 [shared] `bots` : `decks:create.names`, `decks:names`, `names` des vues, `look.bots`
- [x] 8.4 [server] Migration `0015` (`card_designs.names`) ; service (créer, modifier, dupliquer) ; salon ; table
      (instantané, tirage, renommage) ; console ; tests
- [x] 8.5 [web] Onglet « Noms de robots », `BotsEditor`, `BotsPile`, liste « Noms des robots » de Partie, `DeckInfo` ;
      tests
- [x] 8.6 [e2e] Suite `decks` : un jeu créé, des doublons refusés, l'ordre changé, l'hôte le choisit, les robots en
      portent les noms, l'auteur part → noms de Slopesque ; captures

## 9. Avant la donne, tout de suite (APPS-009, 2026-12-04)

- [x] 9.1 [spec] `card-games` « Apparence des cartes à la table » et « Les noms des robots » : aussitôt hors d'une
      donne, à la distribution suivante pendant une donne (les noms comme les cartes) ; `proposal.md`, `design.md` § 3 et
      § 14
- [x] 9.2 [server] `TableLook.refresh` : l'instantané repris aussitôt hors d'une donne (choix de l'hôte, création
      modifiée — `DecksService.onChanged` —, supprimée, auteur parti) ; les noms relus à chaque distribution ; tests
- [x] 9.3 [web] Le texte de « Apparence des cartes » (Partie) ; tests
- [x] 9.4 [e2e] Suite `decks` : les noms choisis avant la donne aussitôt sur les robots assis ; pas pendant la donne

## 10. Figée jusqu'à la donne suivante, résultats compris (APPS-009, 2026-12-04)

- [x] 10.1 [spec] `card-games` « Apparence des cartes à la table » et « Les noms des robots » : aussitôt seulement
      avant la première donne ; une donne distribuée figée jusqu'à la distribution suivante, ses résultats compris ;
      `proposal.md`, `design.md` § 3 et § 14
- [x] 10.2 [server] `CardGame.dealt` (une donne sur la table : jouée ou ses résultats montrés), `TableLook.refresh`
      ne reprend l'instantané que sans donne sur la table ; tests
- [x] 10.3 [web] Le texte de « Apparence des cartes » (Partie) ; tests
- [x] 10.4 [e2e] Suite `decks` : les noms choisis pendant les résultats n'apparaissent qu'à la donne suivante
