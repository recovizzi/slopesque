## Why

Le chat n'envoie que du texte brut de 500 caractères au plus (liens, mentions, emoji). L'utilisateur veut une
application personnelle **Texte riche** (tâche APPS-003) : « des messages plus complexes envoyés dans le chat sans
alourdir le chat ». Un vrai éditeur (texte long, styles, retours à la ligne maîtrisés) dont le document arrive dans le
chat comme une **carte repliée**, lue en entier dans une fenêtre dédiée. La maquette (`richtext-mockup/`, 24 scènes,
variante B) est validée avec ses retours.

## Décisions de l'utilisateur (2026-12-03)

- **Un vrai éditeur** : texte long, styles, retours à la ligne maîtrisés. Styles de paragraphe : Texte, Titre 1,
  Titre 2 ; marques : gras, italique, souligné, barré, code, lien ; listes : puces, numérotée, cases à cocher ; blocs :
  citation, bloc de code, séparateur ; annuler / rétablir. Raccourcis Markdown à la frappe (`# `, `**…**`, `- `,
  `[] `, `> `, ```` ``` ````…), suggestions `@` (mentions) et `:` (emoji) comme dans le chat.
- **Barre d'outils B** : verticale, **à gauche** de la feuille, des icônes seules, chaque bouton avec sa bulle (nom et
  raccourci) ; les listes et les blocs regroupés derrière deux boutons qui ouvrent un menu **à droite** ; utilisable à
  360 px de large et dans un panneau bas (« ⋯ » quand la hauteur manque) ; états actifs (`aria-pressed`) des marques au
  curseur.
- **Disposition** : application « pleine » ; la barre à gauche, la feuille qui défile au centre (une ligne « Titre
  (facultatif) » en tête), les actions en bas : compteur, « Brouillon gardé sur cet appareil », Effacer le brouillon
  (confirmé), Aperçu, Envoyer dans le chat.
- **Titre facultatif** : sans titre, la carte prend la première ligne du texte.
- **Médias dans le texte** : image (fichier, collage, dépôt), GIF, sticker, en **blocs** entre les paragraphes,
  plusieurs par document, **20 au plus** ; les emoji du salon dans la ligne. Les fenêtres du chat (GIF, stickers,
  emoji) servent ici. Un média sélectionné montre une petite barre : **tailles rapides** (image et GIF : Petite ⅓,
  Moyenne ⅔, Pleine largeur ; sticker : Petit, Grand = 96 / 160 px du chat), **alignement gauche / centre / droite**
  (tous les médias), Légende (images), Remplacer, Retirer ; déplacer en glissant ou par Alt+↑ / ↓. Les images suivent
  les règles du chat (formats, poids ; SVG refusé partout).
- **10 000 caractères** (le texte seul ; les médias ont leur propre limite). Compteur gris, orange dès 9 000 avec une
  jauge, rouge au-delà de 10 000 avec la partie en trop surlignée et l'envoi grisé, expliqué. Rien n'est coupé.
- **Aperçu** : une grande fenêtre par-dessus tout le panneau (comme la visionneuse), en lecture seule, qui défile,
  rendue exactement comme les lecteurs la verront ; en bas « Continuer à écrire » / « Envoyer dans le chat ». Le même
  lecteur sert à « Lire en entier » depuis le chat (auteur, heure, « modifié à », réactions du message, Réagir,
  Répondre).
- **Carte dans le chat** : le document est **un message** du joueur (nom, réactions, réponses, heure) qui contient une
  carte repliée : l'icône de l'application dans sa couleur, le titre, « Texte riche · N caractères · N images », les ~4
  premières lignes qui s'effacent, la première image en vignette de 76 px (un GIF **fixe** dans la vignette, animé dans
  le lecteur), « Lire en entier ». Une mention de moi n'importe où dans le document marque le message comme une
  mention.
- **Modifier après l'envoi : 15 minutes** pour ce format (au lieu des 5 du chat). « Modifier » est proposé 15 minutes
  après l'envoi ; une fois la modification ouverte par l'auteur, l'enregistrement est accepté **15 minutes après
  l'ouverture** (le serveur note l'ouverture) — interprétation à confirmer au test. La modification rouvre le document
  dans l'application avec tous ses outils, un bandeau « Modifier le document envoyé · … · modifiable encore N min »,
  Annuler / Enregistrer ; le brouillon en cours est mis de côté et revient après. Après l'enregistrement : « (modifié à
  HH:MM) ». Les lecteurs qui l'ont ouvert le voient changer en direct. Seules les mentions ajoutées marquent les
  nouveaux mentionnés.
- **Cases à cocher en lecture seule** pour les lecteurs (fixées par l'auteur).
- **Mentions** comme dans un message ordinaire. **Brouillon** : un seul, sur l'appareil, vidé après l'envoi ;
  « Effacer » demande une confirmation. **Collage** : les styles connus gardés (titres, gras, listes, liens…), le reste
  jeté ; les images collées deviennent des blocs. **Liens** : bouton, Ctrl+K, ou une adresse collée sur une sélection ;
  dans le lecteur, un clic ouvre le menu du chat (Navigateur intégré / nouvel onglet). **Réponse** à un document : la
  citation montre son titre. **Hors ligne** : Envoyer et Enregistrer grisés, le brouillon gardé.
- **Tableaux** (seconde phase du même changement, décidée le 2026-12-03, maquette 07a–07l) : un bouton « Tableau »
  dans la barre B (grille 8 × 8 à survoler, ou Colonnes / Lignes avec − / +, « Première ligne d'en-tête » cochée, 3 × 3
  par défaut) ; 8 colonnes × 40 lignes et 5 tableaux au plus ; le texte des cellules compte dans les 10 000 caractères ;
  une cellule tient du texte (marques, liens, mentions, emoji du salon, plusieurs lignes) **ou** un média (en petit,
  compté dans les 20), jamais de liste, de titre ni de tableau ; ajouter une ligne au-dessus / en dessous, une colonne à
  gauche / à droite, supprimer une ligne, une colonne (sans confirmation, Ctrl+Z), le tableau (avec confirmation) ;
  ligne et colonne d'en-tête ; alignement d'une colonne ; **fusionner / scinder** des cellules ; **pas** de largeur à la
  main (largeurs automatiques, bornées) ; un tableau trop large défile de côté dans son cadre (la ScrollArea de la
  bibliothèque), la page jamais ; les bandes « + » en fin de tableau ; un tableau collé trop grand est coupé aux limites
  avec un message ; la carte montre le vrai début du tableau et compte les tableaux (« · 2 tableaux »).
- **Hors périmètre** : la mise en forme dans le champ du chat (plus tard), l'écriture à plusieurs (plus tard), le SVG
  (application Dessin).

## What Changes

- **Protocole** (`packages/shared`) : le format du document (`rich-doc.ts` : schéma zod v1, blocs et marques
  autorisés, limites `RICH_DOC_LIMITS`, texte, compte, résumé, médias) ; un type de message `doc` ; intentions
  `doc:post`, `doc:edit-open`, `doc:edit` ; `DOC_EDIT_WINDOW` (15 min) dans `message-edit.ts` ; `COUNTED_KINDS` avec
  `doc`. `PROTOCOL_VERSION` reste 2 (rien publié depuis ; la prochaine version exige l'extension à jour).
- **Serveur** : un module `activities/richtext/` (passerelle, service) ; le document validé (structure, liens http(s)
  seulement, 10 000 caractères, 20 médias, images et stickers existants, profondeur), ses mentions vérifiées ; vue du
  message avec ses images résolues ; modification à 15 min + 15 min après l'ouverture (`messages.edit_opened_at`,
  migration) ; renommage d'un emoji et suppression d'un sticker suivis dans les documents ; non-lus comptés.
- **Interface** : `features/richtext/` (l'éditeur Tiptap, la barre B, les médias, le compteur, le brouillon, l'aperçu,
  l'envoi, la modification ; le rendu React du document, la carte, le lecteur) ; le chat montre la carte et ouvre la
  modification ; le registre passe Texte riche en « prête ». Bibliothèque : icônes de mise en forme, `IconButton`
  à bascule (`pressed`), `Menu` à droite (`side="right"`) avec raccourcis (`MenuItem` `keys`), `Reader` (la grande
  fenêtre de lecture).

## Impact

- Specs : `richtext-app` (nouvelle) ; `chat-activity` (deux exigences ajoutées) ; `personal-apps` (registre) ;
  `ui-library` (trois exigences ajoutées).
- Code : `packages/shared/src/rich-doc*.ts`, `protocol/doc.ts`, `message-edit.ts`, `unread.ts` ; `apps/server/src/
  activities/richtext/`, `src/chat/` (vues, citation, réécritures), `src/db/schema.ts` et `drizzle/0012_*` ;
  `apps/web/src/features/richtext/`, `features/chat/`, `features/apps/registry.ts`, `design/` ; dépendances Tiptap 3
  (MIT) dans `apps/web` ; e2e : une étape de la suite `run`.

## Choix par défaut (à confirmer)

- **Images du document** : envoyées comme celles du chat (mêmes formats, même réduction, usage `chat`) et gardées comme
  elles une semaine ; l'envoi et l'enregistrement renouvellent leur semaine ; passé ce délai, le lecteur dit « Image
  plus disponible ». Une image du brouillon plus vieille qu'une semaine est refusée à l'envoi (« remplace-la »).
- **Compte des caractères** : les caractères du texte (points de code), mentions (`@Nom`), emoji du salon (`:nom:`) et
  légendes compris ; ni le titre (120 caractères au plus, à part), ni les sauts de ligne, ni les médias.
- **Légende** : du texte simple, 200 caractères au plus, sous l'image ; pas de légende pour un sticker.
- **Tailles par défaut** : image et GIF « Moyenne », sticker « Petit », alignés à gauche ; une image n'est jamais
  agrandie au-delà de sa taille.
- **Mentions** : 30 au plus par document (10 dans un message du chat).
- **Profondeur** : listes et citations imbriquées sur 6 niveaux au plus ; 5 000 nœuds au plus.
- **Emoji du salon** : gardés dans le document comme le texte `:nom:` (comme un message) : un renommage les suit, une
  suppression laisse le texte, qui se rebranche sur un emoji recréé sous ce nom.
- **Vignette** : le premier média du document (image, GIF ou sticker) ; une image animée est figée sur sa première
  image dans la vignette.
- **Après l'envoi** : une bulle « Document envoyé dans le chat. Modifiable pendant 15 minutes. » ; la feuille vide.
- **Répondre** depuis le lecteur : le lecteur se ferme, le tiroir du chat s'ouvre, la réponse attend dans son champ.
  **Réagir** : la fenêtre d'emoji du chat.
- **Modifier** : depuis la carte (« Modifier · encore N min ») et le crayon de la barre de réactions, comme un message ;
  l'application s'ouvre (le tiroir des applications) sur le document ; « Annuler » demande une confirmation quand
  quelque chose a changé.
- **Liens** : http et https seulement ; une adresse tapée devient un lien (comme dans le chat) ; Ctrl+K ouvre une petite
  fenêtre « Adresse du lien » (vide : le lien est retiré).
- **Collage** : une image collée avec du texte depuis une page (une adresse distante) n'est pas importée ; seules les
  images en fichiers (copie d'une image, capture) le sont.
- **« ⋯ »** : sous 420 px de haut pour la barre, l'historique et le séparateur passent dans « ⋯ », puis les blocs.
