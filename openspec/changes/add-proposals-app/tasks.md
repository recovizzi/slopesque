## 1. Spécification

- [x] 1.1 [spec] Changement `add-proposals-app` : proposition (décisions de l'utilisateur), design, exigences
      (`proposals-app` ; ajouts à `richtext-app`, `chat-activity`, `personal-apps`, `ui-library`, `media-storage`,
      `admin-console`) ; `openspec validate --strict`

## 2. L'éditeur du Texte riche, réutilisable (sans changement visible)

- [x] 2.1 [web] `richtext/editor/DocEditor.tsx` monté par un `DocEditorProfile` (`TEXT_PROFILE`) ; poignée
      `DocEditorHandle` (`final`, `reason`, `clear`, `flush`, `isBlank`) ; `DraftStore` donné par l'hôte ; l'usage des
      images envoyées et les mentions spéciales lus du profil ; le salon lu par `editor/room.ts`
- [x] 2.2 [web] `RichTextApp` et `open.ts` dans `richtext/app/` ; bandeau et pied génériques ; Texte riche inchangé
- [x] 2.3 [web] `view/DocCardView.tsx` (carte présentationnelle) ; lecteur partagé par sources
      (`registerReaderSource`), `DocReaderHost` sans fonctionnalité nommée
- [x] 2.4 [web] `.btn[aria-disabled='true']` grisé ; « Envoyer » grisé avec sa raison
- [x] 2.5 [web] Garde-fou : `richtext/editor/` n'importe ni `richtext/app/` ni `features/proposals/` ; tests ; e2e `run`

## 3. Protocole et règles

- [x] 3.1 [shared] `protocol/proposals.ts` : intentions `proposal:*`, vues (`ProposalRating`, carte, proposition),
      évènement `proposal`, lignes de l'export ; débit `proposals` ; message de genre `proposal` et `COUNTED_KINDS` ;
      `cardBlocks` partagé ; usage de média `proposal`
- [x] 3.2 [engines] `proposals.ts` : `ratingOf(values, me)` (compte, mon avis, moyenne des autres `null` avant mon
      avis), valeur valide (entier 0–10), clé du tri « Par couronnes » ; tests

## 4. Serveur

- [x] 4.1 [server] Tables `proposals`, `proposal_ratings`, `proposal_media` ; migration
- [x] 4.2 [server] `DocPrep` extrait de `ChatDocs.prepare` (usage d'image et mentions spéciales en paramètres) ; le chat
      inchangé
- [x] 4.3 [server] Usage `proposal` : format du chat, seau durable, 7 jours en brouillon, gardé tant que
      `proposal_media` le référence (clause du balayage)
- [x] 4.4 [server] `activities/proposals/` : service et passerelle des huit intentions ; la règle 4 par `ratingOf` sur
      chaque chemin (sauf l'export, décision 11) ; fenêtre de `message-edit.ts` ; 200 par salon ; débits
- [x] 4.5 [server] La ligne du chat (message `proposal` de l'auteur, mentions) ; retirée à la suppression ; évènement
      non numéroté (`added`, `edited`, `removed`, `rated` par joueur)
- [x] 4.6 [server] Console : `proposals:list <salon>`, `proposals:delete <id> [--yes]` ; aide
- [x] 4.7 [server] Tests : chaque chemin sans moyenne avant mon avis, fenêtre, droits, limites, ligne et mentions,
      balayage, console

## 5. Interface

- [x] 5.1 [web] `design/primitives/CrownRating.tsx` : curseur 0–10 par demi-couronnes, glisser, clavier, moyenne
      fondue et trait ; section du kit ; tests ; icône `bulb`
- [x] 5.2 [web] `features/proposals/` : liste repliée, ordre « Par date » / « Par couronnes », carte, couronnes,
      lecteur (source `proposal`), écriture (profil proposition), modifier / supprimer, état vide, direct, pastille
- [x] 5.3 [web] Export CSV (`slopesque-propositions-<salon>-<AAAA-MM-JJ>.csv`, formules neutralisées) ; registre
      (`proposals`, `bulb`, teinte 48, mémoire `room`)
- [x] 5.4 [web] La ligne de publication dans le chat (cliquable : ouvre la proposition)

## 6. Vérification et docs

- [x] 6.1 [e2e] Suite `proposals` (deux joueurs : publier, ligne et mention, noter, moyenne après mon avis, modifier et
      supprimer dans les 15 min, refus après, CSV) ; suites touchées vertes
- [x] 6.2 [docs] `CLAUDE.md` (layout), `ARCHITECTURE.md`, kit ; `pnpm check`, `pnpm build`

## 7. Retours après essai (décisions 16 à 19)

- [x] 7.1 [web] CSV : une ligne par proposition (texte aplati, « / »), champs texte toujours entre guillemets
- [x] 7.2 [web] En-tête sur une ligne, sans le nom du salon, icône et bouton plus petits ; ligne « Les propositions
      restent 30 jours. » dans l'état vide
- [x] 7.3 [server] `RETENTION.proposals` (30 jours) ; `ProposalsPurge` toutes les heures (et `purge:run`) ; test ;
      docs (ADMIN.md, README)
