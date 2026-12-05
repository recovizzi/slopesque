## MODIFIED Requirements

### Requirement: Médias dans le document
« Insérer » MUST proposer Image (un fichier ; coller ou déposer une image fait de même), GIF (la fenêtre des GIF du
chat), Sticker (le panneau des stickers du salon), Emoji (la fenêtre d'emoji du chat) et Mentionner. Une image, un GIF
ou un sticker MUST s'insérer comme un **bloc** entre deux paragraphes, au curseur ; un document en compte **20 au
plus** (au-delà, l'insertion est refusée avec un message). Un média cliqué MUST être sélectionné (cadre d'accent) et
montrer une petite barre : les **tailles rapides** (image et GIF : « Petite » ⅓, « Moyenne » ⅔, « Pleine largeur » ;
sticker : « Petit » 96 px, « Grand » 160 px), l'**alignement** gauche, centre ou droite, « Légende » (image et GIF :
une ligne de texte sous l'image, 200 caractères au plus), « **Modifier dans Dessin** » (une image seulement : ni un GIF
d'un fournisseur, ni un sticker), « Remplacer » et « Retirer » (aussi Suppr. et Retour arrière). « Remplacer » MUST
ouvrir, sous le bouton, le choix des médias d'« Insérer » (Image, GIF, Sticker) ; le média choisi MUST prendre la place
du média sélectionné, au même endroit (dans le document ou dans sa cellule), en gardant son alignement, sa taille entre
une image et un GIF (un sticker prend la sienne) et sa légende entre une image et un GIF. Un média MUST se déplacer en
le glissant par sa poignée ou par Alt+↑ et Alt+↓. Une image MUST suivre les règles du chat (formats acceptés,
réduction sur l'appareil, poids ; SVG refusé). Une image n'est jamais agrandie au-delà de sa taille. Une image en cours
d'envoi MUST montrer « Envoi… » et empêcher l'envoi du document (« Une image est encore en cours d'envoi. ») ; son
envoi fini, où qu'elle soit (dans le document ou dans une cellule), elle MUST montrer l'image du serveur et ne plus
rien empêcher ; refusée, elle MUST disparaître (ou le média qu'elle remplaçait revenir) avec le message du refus.

#### Scenario: Une image et sa taille
- **WHEN** Léa colle une capture d'écran dans la feuille, la sélectionne et choisit « Petite » puis l'alignement au
  centre
- **THEN** l'image est un bloc d'un tiers de la largeur, centré, et l'aperçu la montre de même

#### Scenario: Remplacer une image
- **WHEN** Léa sélectionne une image centrée, en « Petite », avec une légende, clique « Remplacer », choisit « Image »
  puis un fichier
- **THEN** la nouvelle image prend sa place, centrée, en « Petite », avec la même légende ; choisir « GIF » puis un GIF
  y met le GIF de même

#### Scenario: La 21e image
- **WHEN** le document a déjà 20 médias et Léa en insère un autre
- **THEN** rien n'est inséré et un message dit « 20 images au plus dans un document. »

#### Scenario: Pas pour un sticker
- **WHEN** Léa sélectionne un sticker du document
- **THEN** sa barre n'a pas « Modifier dans Dessin »

## ADDED Requirements

### Requirement: Modifier une image dans Dessin
« Modifier dans Dessin » SHALL ouvrir Dessin (par l'API des applications) avec l'image sélectionnée (sa grande version
quand elle existe) ; le Texte riche reste ouvert, son brouillon gardé. La demande MUST porter la sortie de retour
« **Remplacer l'image du document** » : le dessin MUST prendre la place de **cette** image, où qu'elle soit alors
(déplacée, dans une cellule), en gardant sa taille rapide, son alignement et sa légende, puis s'envoyer comme une
image du document (« Envoi… », refus dit). Si l'image n'est plus dans le document (retirée, brouillon effacé, document
envoyé), la sortie MUST le dire (« L'image n'est plus dans le document. ») et le dessin reste dans Dessin.

#### Scenario: Remplacer par le dessin
- **WHEN** Léa clique « Modifier dans Dessin » sur une image centrée, en « Moyenne », avec une légende, l'annote dans
  Dessin, puis choisit « Remplacer l'image du document »
- **THEN** le Texte riche montre le dessin à la place de l'image, centré, en « Moyenne », avec la même légende

#### Scenario: L'image retirée entre-temps
- **WHEN** Léa retire l'image du document puis choisit « Remplacer l'image du document » dans Dessin
- **THEN** un message dit « L'image n'est plus dans le document. » et le projet reste ouvert dans Dessin
