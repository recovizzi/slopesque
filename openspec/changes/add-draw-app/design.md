## Context

`draw` est au registre en « Bientôt » (`features/apps/registry.ts`). Rien n'existe pour dessiner : ni moteur, ni
IndexedDB (la mémoire des applications est le localStorage, ≈ 5 Mo, effacée à la fermeture), ni police embarquée, ni
sélecteur de couleur. Ouvrir une application avec une charge se fait de trois façons : une file en module (le
Navigateur, `browser/open.ts`), la mémoire de l'application (Stickers et emoji, le Texte riche), un simple `launch`
(Paquets de cartes, `/apps`). La CSP de l'extension est `script-src 'self'` : ni `eval`, ni WASM, ni worker `blob:`.
La maquette validée (Fabric.js 7.4 sur le vrai panneau) et quatre recherches (`.ai-docs/apps-004/research/` :
engine.md, animation.md, tools-ux.md, integration.md) fixent le comportement ; ce document fixe l'architecture.

## Goals / Non-Goals

- **Buts** : un modèle de dessin pur et testé, utilisable par le serveur un jour ; un éditeur **réutilisable**,
  configuré par un profil, dont l'application n'est qu'un consommateur ; un seul mécanisme pour ouvrir une
  application avec une demande ; des pièces de bibliothèque partagées ; aucune déclaration sur mesure là où un
  mécanisme général est plus propre.
- **Hors buts** : dessin à plusieurs, stylet et pression, activité de dessin (seulement rendue possible), changement
  du protocole.

## Decisions

### 1. Le modèle dans un paquet : `packages/draw` (`@slopesque/draw`)

Le modèle pur, sans DOM : le schéma du document v1 (zod) et ses types ; les formats et les limites ; les
**opérations** (fonctions pures document → document) ; l'**historique** ; la **géométrie** (transformations, boîtes,
forme → chemin, nœuds de Bézier, aimantation à la grille et aux repères, croissance de « Libre » ≤ 2048, image
« contenue » avec sa rotation) ; les **couleurs** (principale et secondaire selon le genre, échange, bascule noir et
blanc qui rend les couleurs d'avant, nuancier et fonds par défaut) ; le **contour d'un trait** (perfect-freehand) et
des traits de masque ; le **plan d'un mixage** ; la **frise** (images, plages, visibilité, tampons, limites
d'admission) ; les **multiplexeurs WebP animé et APNG** (octets en entrée, octets en sortie) ; le **sérialiseur SVG** d'un
document vectoriel ; le **profil d'éditeur** (§ 5). Dépendances : `@slopesque/shared` (formes des cartes), zod,
perfect-freehand. Construit et testé comme `engines` (tsc, Vitest).

Raison : un futur jeu de dessin validera une création **sur le serveur** ; les tests du modèle tournent sans
navigateur ; les couleurs par défaut sont des données d'un paquet, hors de la règle `COLOURS_TS` du web. Rejeté :
`packages/engines` (des règles de jeu sans dépendance, que zod et perfect-freehand alourdiraient pour le serveur) ;
`features/draw/model/` dans le web (inaccessible au serveur). Sens des dépendances : `engines` ← `shared` ← `draw` ←
`apps/*`.

### 2. Le document v1 : notre JSON fait foi

Fabric n'en est qu'une vue ; son JSON n'est jamais gardé (il change d'une version majeure à l'autre et ne connaît ni
masques en traits, ni frise, ni tampons). Un champ toujours écrit est requis (nullable), jamais facultatif. Les octets
lourds sont à part, adressés par leur contenu. Coordonnées en pixels de la planche, transformations autour du centre.

```ts
type Id = string; // court, aléatoire, stable
type BlobId = string; // SHA-256 des octets, propre au projet
type Rgba = string; // '#rrggbbaa'
interface DrawDocument {
  v: 1;
  canvas: { format: FormatKey; width: number; height: number; background: Rgba | null }; // null : vide
  layers: Layer[]; // du bas vers le haut, ≤ profile.limits.layers
  timeline: { frames: { id: Id; ms: number }[] } | null; // null : fixe ; boucle sans fin
  stamps: Record<Id, { element: Layer; mode: 'over' | 'under' | 'erase' }>; // mixés dans des images, gardés une fois
  assets: Record<BlobId, { mime: string; w: number; h: number; bytes: number }>;
  palette: { primary: Rgba; secondary: Rgba; before: { primary: Rgba; secondary: Rgba } | null; recent: Rgba[] };
  view: { grid: 'off' | 'hidden' | 'visible'; step: number; guides: boolean };
}
type FormatKey = 'free' | 'square' | 'wide' | 'sticker' | 'emoji' | 'trump' | 'back';
interface LayerBase {
  id: Id; name: string; hidden: boolean; locked: boolean; opacity: number;
  t: { x: number; y: number; rotation: number; scaleX: number; scaleY: number; flipX: boolean; flipY: boolean; lockRatio: boolean };
  mask: { op: 'erase' | 'restore'; pts: number[]; size: number; hardness: number }[]; // coordonnées locales
  effects: ({ kind: 'shadow'; dx: number; dy: number; blur: number; colour: Rgba } | { kind: 'blur'; radius: number }
    | { kind: 'gradient'; from: Rgba; to: Rgba; angle: number; radial: boolean })[];
  span: { from: Id; to: Id } | { empty: true } | null; // visible sur ces images (null : toutes ; vide : aucune)
}
type Node = { p: Pt; in: Pt | null; out: Pt | null; kind: 'corner' | 'smooth' | 'symmetric' };
type Stroke = { paint: Rgba; width: number; join: 'round' | 'miter' | 'bevel'; cap: 'round' | 'butt' | 'square' };
type Path = { id: Id; subpaths: { nodes: Node[]; closed: boolean }[]; fill: Rgba | null; stroke: Stroke | null; rule: 'nonzero' | 'evenodd' };
type Layer = LayerBase & (
  | { kind: 'vector'; items: Path[] } // plume, SVG importé, mixage de vecteurs
  | { kind: 'shape'; shape: 'rect' | 'ellipse' | 'polygon' | 'star' | 'line' | 'arrow'; w: number; h: number;
      corner: number; sides: number; inner: number; fill: Rgba | null; stroke: Stroke | null }
  | { kind: 'text'; text: string; font: FontKey; size: number; weight: number; italic: boolean;
      align: 'left' | 'center' | 'right'; lineHeight: number; boxWidth: number | null; fill: Rgba; stroke: Stroke | null }
  | { kind: 'ink'; strokes: { id: Id; pts: number[]; size: number; colour: Rgba; smoothing: number; thinning: number }[] }
  | { kind: 'image'; asset: BlobId; w: number; h: number; crop: Rect | null }
  | { kind: 'frames'; w: number; h: number; source: { asset: BlobId; count: number } | null;
      cells: Record<Id, { base: { from: 'source'; index: number } | { from: 'flat'; asset: BlobId } | { from: 'blank' }; stamps: Id[] }> }
  | { kind: 'zone'; shape: 'rect' | 'ellipse'; w: number; h: number; mode: 'blur' | 'pixelate'; amount: number });
```

Précisions du paquet (`@slopesque/draw`) : les poignées d'un nœud (`in`, `out`) sont **relatives** à son point
(déplacer un point emporte ses poignées) ; le contenu d'un calque est centré sur son origine locale, que `t` place sur
la planche (translation, rotation autour d'elle, échelle, retournements : l'ordre de Fabric) ; une **ligne** et une
**flèche** sont sur l'axe x local, `w` leur longueur (la direction est la rotation ; Maj : la rotation par 15°), le `h`
d'une flèche la largeur de sa pointe (celui d'une ligne : 0) ; `corner` arrondit un rectangle seulement ; un polygone
ou une étoile remplit exactement sa boîte `w × h`. `FontKey` : `caveat`, `patrick`, `pacifico`, `marker`, `inter`,
`lora`, `playfair`, `bebas`, `fredoka`, `mono` (les manuscrites en tête). `parseDocument` rend
`{ ok: true, doc } | { ok: false, issues }` et vérifie aussi les renvois (identifiants uniques, plages et cellules sur
des images de la frise, tampons et blobs existants). Le premier calque animé s'appelle « Animation », les autres sont
numérotés (« Rectangle 1 », « Encre 2 »). La grille d'un nouveau document est « aucune » (repères intelligents
actifs).

Ajouts au document de la recherche : `zone` (l'outil « Flouter une zone », non destructif : il floute ce qui est
peint sous lui) et `palette.before` (la bascule D). Le nom, les dates et la vignette d'un projet ne sont **pas** dans
le document : ce sont les données de l'application (§ 11) ; l'éditeur ne connaît que le document. `parseDocument`
valide à l'ouverture (zod) ; un document refusé ne s'ouvre pas, il est signalé et gardé.

### 3. Opérations et historique : des instantanés à partage structurel

Chaque geste fini (relâcher, quitter l'écriture d'un texte, valider la plume) produit **une** opération pure ; le
nouveau document ne copie que la racine et le calque touché. L'historique garde **50 instantanés** (le profil),
bornés aussi en **octets de blobs** retenus (≈ 150 Mo : au-delà, les plus vieux tombent). Rejeté : des commandes
inversibles (Mixer, les booléens et la cuisson n'ont pas d'inverse simple) ; immer (dix calques, des mises à jour à la
main suffisent). Mesuré dans la maquette : 13 à 26 Ko par pas, < 1,5 Mo pour 50.

**Les pas gardés avec le projet** (retours du 2026-12-05, décision 34) : les `limits.keptHistory` derniers pas
d'annulation (10 ; 0 pour une activité qui n'en garde pas), jamais les rétablissements. Ils sont gardés en **chaîne de
différences** qui remonte depuis le présent : chaque pas ne garde que ce qui diffère du pas suivant
(`packages/draw` `delta.ts`), trouvé **par référence** grâce au partage structurel — ce qui est le même objet n'est
jamais écrit, la comparaison s'arrête là. Quatre formes : la valeur entière, un objet par clé, une **liste d'objets à
`id`** par id (calques, traits, chemins, images de la frise : l'ordre des ids et les seuls éléments changés), et des
paires x,y **toutes décalées** (un calque d'encre se recentre sur ses traits à chaque trait : tous ses points bougent
d'autant) gardées comme ce décalage et les quelques valeurs que l'arrondi met à part — exact, jamais approché. Les
blobs restent ceux du projet, nommés par id : une image présente dans dix pas est gardée **une fois** ; un blob que
seuls des pas gardés nomment est gardé (et compté), supprimé quand ils tombent. Le poids — le JSON des pas et ces blobs
— compte dans les 40 Mo : au-delà, les plus vieux pas tombent, jamais un enregistrement n'est refusé pour eux.
Incrémental : chaque pas a une clé stable tant que ses deux instantanés vivent (mémoïsé par instantané), d'où un
enregistrement par pas sur l'appareil (`history`, clé `[projet, clé]`, leur ordre dans le projet) : un enregistrement
1 s après un geste n'encode et n'écrit **que le nouveau pas**, une annulation n'en écrit aucun. À l'ouverture, chaque
document reconstruit est vérifié par le modèle ; le premier pas qui ne se relit pas arrête la chaîne, sans rien
bloquer. Mesuré : 10 traits de pinceau (100 points) dans un calque d'encre ≈ 10 Ko (contre 215 Ko pour dix documents
entiers) ; 10 traits de plus sur un calque de 50 traits ≈ 110 Ko ; 10 gestes sur un projet avec une photo de 2 Mo
≈ 2 Ko (la photo est celle du projet) — ≈ 2 Mo de plus seulement si la photo a été supprimée depuis. Rejeté : 10
documents entiers (10 × le projet, et réécrits à chaque enregistrement) ; une différence par calque seulement (un trait
de pinceau aurait coûté tout le calque d'encre, recentré).

### 4. L'éditeur est un composant réutilisable, l'application un consommateur

```
features/draw/
  editor/         l'éditeur : index.ts (DrawEditor, DrawEditorHandle, profils), store (zustand par instance, dans un
                  contexte : deux éditeurs coexistent), habillage, calques, couleurs, frise, aide, raccourcis,
                  tools/ (un fichier par outil), render/ (rendus hors écran), anim/ (décodage, workers), fonts/,
                  engine/ (l'interface du moteur), fabric/ (le seul dossier qui importe `fabric`)
  app/            l'application : DrawApp (registre), accueil, nouveau projet, storage/, export/ (la fenêtre
                  d'export et les sorties), intégrations (open.ts : la demande du crayon et du Texte riche)
```

L'éditeur n'importe **ni** `draw/app/`, **ni** `app/` (magasin, réseau), **ni** une autre fonctionnalité : tout passe
par ses props — le profil, le document de départ et ses blobs, `onChange(doc, blobs)` (l'enregistrement), `onClose`,
et des emplacements (`title` : nom et état ; `send` : le rond « envoyer » de l'hôte). Il expose une poignée :

```ts
interface DrawEditorHandle {
  document(): DrawDocument;
  info(): { vectorOnly: boolean; svgBlockers: string[]; frames: number; width: number; height: number; layers: number }; // la taille de l'image (« Libre » : recadrée)
  still(o: { maxSide: number; type: 'image/png' | 'image/webp'; quality: number; frame: Id | null }): Promise<Blob>;
  animation(o: { maxSide: number; as: 'webp' | 'gif'; onProgress(p: number): void }): Promise<Blob>;
  svg(): Promise<string | null>; // null : pas tout vectoriel
}
```

Les sorties (chat, sticker, emoji, téléchargement, sortie mise en avant) sont dans `draw/app/export/`. Une activité
montera le même éditeur avec son profil et son bouton « Rendre ». Un contrôle de `scripts/check-source.mjs` garde les
frontières (imports de `editor/`, `fabric` hors de `editor/fabric/`, `paper` hors de `editor/geometry/`). Rejeté :
l'éditeur mêlé à l'application (une activité devrait le copier) ; Fabric dans les composants (une version majeure
toucherait tout).

### 5. Le profil (dans `@slopesque/draw`)

```ts
interface EditorProfile {
  tools: readonly ToolId[]; // 'select' | 'points' | 'pen' | 'brush' | 'eraser' | 'shapes' | 'text' | 'bucket' | …
  limits: { layers: number; side: number; history: number; historyBytes: number; inkStrokes: number };
  formats: readonly FormatKey[]; animation: AnimLimits | null; // null : pas de frise
  mix: { vector: boolean; booleans: boolean; raster: boolean }; effects: readonly EffectKind[];
  imports: { paste: boolean; drop: boolean; svg: boolean; animated: boolean };
  grid: boolean; help: boolean;
}
export const FULL_PROFILE: EditorProfile; // celui de l'application
```

L'éditeur ne montre que ce que le profil permet (outils, entrées des menus, effets, frise) ; les opérations du modèle
prennent leurs limites du profil, jamais d'une constante. Rejeté : des drapeaux épars en props (rien ne dirait ce qu'un
profil complet contient).

### 6. Le moteur derrière une interface

```ts
interface DrawEngine {
  mount(host: HTMLElement, theme: EngineTheme): void; // Fabric crée ses canevas dans `host` ; couleurs lues dans les jetons
  dispose(): Promise<void>; // les canevas quittent `host` aussitôt (un remontage de StrictMode ne les croise pas)
  theme(theme: EngineTheme): void; // clair ↔ sombre
  show(doc: DrawDocument, blobs: DrawBlobs, frame: Id | null): void; // réconciliation par id et révision de calque
  mode(m: { kind: 'select' | 'points' | 'text' } | { kind: 'pointer'; cursor: string }): void;
  select(ids: readonly Id[]): void;
  chooseNode(n: ChosenNode | null): void; // mode points : le point choisi (calque, chemin, sous-chemin, rang)
  preview(p: Preview | null): void; // calques en cours de tracé, repères, points de la plume
  space(held: boolean): void; // Espace : glisser déplace la vue
  snapper(s: Snapper | null): void; // l'aimantation d'une boîte déplacée (snapBox du modèle)
  view: ViewControl; // get, zoomTo, zoomBy (au point), panBy, fit, actual, setFrame (la zone libre)
  hit(p: Pt): Id | null;
  sample(p: Pt): Rgba | null; // la pipette
  editing(): boolean; // un texte en cours d'écriture : les raccourcis s'effacent
  on(e: EngineEvents): () => void; // transformed(changes), selection(ids), pointer(e en coordonnées du document), view,
  // nodeChosen(n), nodeEdited(edit : un point, une poignée déplacés, un point ajouté, dans le plan du calque)
}
interface DrawRenderer {
  still(doc, blobs, o): Promise<Blob>; // frame(…) : avec l'animation (M4)
  layers(layers, blobs, box, o: { maxSide; type: 'image/png' | 'image/webp' | 'auto' }): Promise<{ blob; w; h }>;
  dispose(): void;
}
```

Un seul sens d'écriture : Fabric → opération → document → `show` → Fabric. Les couleurs des poignées et des repères
sont lues dans les jetons (`getComputedStyle`), jamais en dur. Le rendu hors écran (`DrawRenderer`) construit un
`StaticCanvas` depuis le document, jamais depuis le canevas interactif (avec Fabric 7.4, `AligningGuidelines` y fait
échouer `toDataURL`). Fabric crée lui-même ses canevas et sa `textarea` : aucune exception `DOM_BUILD` attendue.

Le mode **points** (l'outil Points) peint ses propres repères par-dessus les calques — chaque point (un rond), ses
poignées (des pastilles sur leurs traits), le contour des chemins — plutôt que les `createPathControls` de Fabric : les
points sont ceux du document (angle, lisse, symétrique ; tous les chemins d'un vecteur mixé ; le chemin propre d'une
forme), leur géométrie est pure (`editor/engine/nodes.ts` : repères à travers la transformation du calque, prise,
glisser → opération du modèle), et un glisser montre le calque modifié en direct puis rapporte **une** opération au
relâcher (une forme devient un vecteur dans le même pas). La plume montre ses points de la même façon (`Preview.nodes`).

### 7. Les outils : un registre

Un fichier par outil exporte un `ToolDef` : `id`, touche, icône, libellé, groupe (`main` : la colonne ; `rare` : le
« ⋯ »), son composant de barre d'options, sa section d'aide, son comportement — `select`, `points` et `text`
utilisent un mode du moteur ; les autres reçoivent les événements du pointeur en coordonnées du document, dessinent
par `preview` et rendent des opérations. La colonne, le « ⋯ », les raccourcis et l'aide se construisent depuis le
registre filtré par le profil. L'aide reprend `RulesModal` et `RulesSection` de `design/game/` tels quels. Rejeté :
un `switch` par outil dans l'éditeur.

### 8. Le rendu : masques, effets, export, mixage

- **Affichage** : un canevas à la taille de la zone visible × `devicePixelRatio`, le zoom par `viewportTransform` ;
  autour de la planche, un voile sur ce qui dépasse.
- **Masque** (la gomme) : le calque est peint dans un canevas en mémoire (par révision) ; le masque part opaque, un
  trait `erase` y peint son contour en `destination-out`, `restore` en `source-over` ; le calque est composé en
  `destination-in`. Un trait `restore` découpe d'abord, net et élargi d'un pixel, les traits `erase` d'avant lui, avant
  leur flou (`maskSteps`, le moteur et le SVG) : « Restaurer » sur tout un gommage le rend exactement (deux bords doux
  superposés laissaient un liseré, 1 − e(1 − r)). Dans Fabric, le masque est le `clipPath` de l'objet du calque : Fabric peint l'objet dans un
  canevas en mémoire (à la résolution de la vue, à nouveau quand le zoom change) et y compose ce `clipPath` en
  `destination-in` ; le `clipPath` peint le masque lui-même (opaque, puis ses traits, un bord flou par `ctx.filter`).
  Un seul objet pour tous les genres, le même dans le `DrawRenderer` (exports et mixages montrent le masque). Une zone
  floue ne se gomme pas (on la redimensionne). Pixelliser ou mixer en image **cuit** le masque.
- **Effets V1** : ombre et dégradé par Fabric, flou par `ctx.filter` ; la **zone** copie ce qui est déjà peint sous
  elle, floute ou pixellise, découpe à sa forme : un objet Fabric jamais mis en cache qui lit le canevas en cours de
  rendu (écran ou `DrawRenderer`), à sa résolution. Le **Vitré** (`fabric/glass.ts`) fait de même au moment où l'image
  en cache du calque est posée : ce qui est sous elle, flouté (sur une copie réduite quand le flou est large), gardé à
  sa forme — l'alpha de l'image divisé par sa peinture la plus pâle (`faintestPaint`), gardé par rendu du cache —,
  puis le calque par-dessus (sa teinte). Le **Grain** (`fabric/grain.ts`) : une tuile de bruit fixe du paquet
  (`grainNoise`), répétée dans le plan du calque, posée `source-atop` dans son cache. Mixer les cuit (le fond du Vitré
  est ce que le mixage contient sous lui).
- **Encre** : chaque trait est le chemin de son contour (`inkStrokePath`), gardé par trait ; un trait choisi
  (« Traits ») est dans l'état de l'éditeur (`stroke`), son contour montré par `preview({ marks })`.
- **Export** : le `DrawRenderer` à la taille visée (≤ 2048), « Libre » recadré sur le contenu
  (`contentBounds`, coupé à la planche, en pixels entiers), encodé par `convertToBlob` (WebP 0,92 ou PNG). Le SVG vient du sérialiseur du paquet.
- **Mixage** : `planMix(layers, profile)` (paquet) dit `vector` (un `vector` composé, transformations appliquées aux
  points, chaque morceau garde ses couleurs), `boolean` (paper-core chargé à la demande, un seul chemin aux couleurs du
  calque du dessus) ou `raster` (rendu dans la boîte des calques, **pixels entiers**). Un seul calque pixellisé est
  rendu droit puis reçoit son angle autour de son centre : position, angle et taille gardés (la correction de la
  maquette, vérifiée au pixel). Mixer dans un projet animé ajoute un **tampon** aux images choisies (§ 9).

Précisions du paquet (encre, gomme, mixage, SVG) :
- **Encre** (`ops/ink.ts`, `geometry/outline.ts`) : le contour perfect-freehand (pression simulée, `streamline`
  0,35 + 0,45 × lissage, extrémités effilées sur 1,2 et 1,6 taille, moins sur un trait court : un clic fait un point
  rond) est dessiné en courbe lisse fermée (une quadratique par les milieux des côtés du polygone, écrite en nœuds
  cubiques symétriques) : le moteur dessine son `d`, les boîtes le mesurent, Mixer le garde, le SVG l'écrit. Les
  points arrivent en pixels de la planche et sont gardés dans le plan du calque (matrice inverse ; la taille divisée
  par l'échelle moyenne du calque) ; le calque reste centré sur ses traits (son origine bouge, rien ne bouge à
  l'écran). Un calque d'encre choisi mais verrouillé reçoit le trait dans un nouveau calque au-dessus ; le dernier
  trait supprimé emporte son calque. Refus : `{ kind: 'layers' }` ou `{ kind: 'inkStrokes', limit, count }`.
- **Effets** (`ops/effects.ts`, `editor/fabric/effects.ts`) : un effet de chaque sorte au plus par calque, dans
  l'ordre où on les peint — vitré (sous le calque), dégradé, grain, flou, ombre (un canevas filtre puis ombre ce qu'il
  a filtré ; le SVG enchaîne ses filtres dans l'ordre des effets) ; `setEffect`, `removeEffect`, `applyEffects`
  (« Appliquer » de la couleur avancée : chaque sorte posée ou retirée, un seul pas), `takesEffect` (un dégradé et un
  vitré vont sur ce qui a des peintures : formes, vecteurs, textes et encres ; grain, flou et ombre partout sauf sur une
  zone floue), `defaultEffect`. Dans Fabric : le
  dégradé est un `Gradient` en pixels à la place de chaque peinture, sur la boîte locale du calque (`localBounds`,
  `gradientGeometry`), depuis le coin de chaque objet peint ; l'ombre un `Shadow` de l'objet entier et le flou
  `ctx.filter` pendant le dessin de son image en cache (rayon × zoom × densité d'écran) : un calque à ombre ou à flou
  garde un cache à lui (`effectCaching`), ombré et flouté en entier, masque compris, comme le groupe du SVG.
- **Gomme** (`ops/mask.ts`) : même conversion ; le contour d'un trait de masque est rond et régulier, sa dureté donne
  un bord flou (`feather`, écart type d'un flou : (1 − dureté) × taille / 2).
- **Pot** (`ops/bucket.ts`) : `bucketTarget` / `bucketFill` touchent exactement (un point dans un chemin fermé selon
  sa règle, près d'une ligne ouverte, dans la boîte d'un texte, près du contour d'un trait) ; une image ou un calque
  verrouillé arrête le pot, une zone floue ou un calque caché le laisse passer, rien touché : le fond. **Zone**
  (`ops/zone.ts`) : `setZone` (forme, effet, intensité de 2 à 64 px). « Libre » grandit après chaque pas
  (`growCanvas` dans l'`apply` du store de l'éditeur).
- **Mixer** (`mix/`) : `planMix(doc, ids, profile, { op?, measure?, textPaths? })` (le document pour l'ordre et le nom
  du résultat). Les calques cachés restent à part. Vecteur : vecteurs, formes, encre (contours) et textes dont
  l'éditeur donne le contour des glyphes (`textPaths`, opentype à la demande ; sans lui, un texte demande des pixels),
  à la même opacité et aux mêmes effets (des ombres seulement, gardées sur le résultat), sans gommage ; le résultat
  est centré sur son contenu, sans rotation ni échelle (épaisseurs des contours × la plus grande échelle). Sinon une
  image dans la boîte entière (effets compris) ; `applyRasterMix` et `applyPixelise` reçoivent le blob rendu (à toute
  résolution : mis à l'échelle de la boîte), cuisent masque, effets et opacité. Combiner : vecteurs non gommés ;
  `applyBoolean` reçoit le chemin de paper.js (sur la planche) et prend les couleurs, l'opacité et les effets du
  calque du dessus. Refus : moins de deux calques montrés, un calque verrouillé, un calque animé (« Mixer dans
  l'animation »), des plages différentes, ce que le profil ne permet pas ; Pixelliser refuse aussi une zone floue.
- **Le mixage dans l'éditeur** (`editor/layers/mix.ts`, `editor/geometry/boolean.ts`) : une image de mixage est rendue
  par `DrawRenderer.layers` dans la boîte entière du plan, un pixel par pixel de la planche (côté ≤ celui du profil),
  en WebP 0,92 si tout est opaque, sinon en PNG (bords et transparence sans perte) ; son id est le SHA-256 de ses
  octets (`lib/blob-id.ts`, comme les imports de l'application), son blob entre dans le magasin avant l'opération. Un
  calque pixellisé est rendu avec le `t` du plan (droit). Si le document a changé pendant le rendu ou le chargement de
  paper.js, le résultat est abandonné ; un mixage à la fois. Combiner : chaque source est l'union de ses chemins (un
  chemin composé par chemin, sa règle de remplissage gardée) ; un sous-chemin ouvert compte s'il est rempli (le
  remplissage le ferme), pas s'il n'est que tracé (une ligne n'a pas d'aire) ; au retour, le genre d'un nœud se lit
  sur ses poignées (alignées : lisse ; de même longueur aussi : symétrique ; sinon angle). Vérifié dans Chromium
  (avant / après au pixel, 100 % et ajusté) : < 0,22 % de pixels différents, bords lissés seulement.
- **SVG** (`svg/`) : `toSvg(doc, fonts, { measure })` — « Libre » recadré sur son contenu ; un calque = un groupe
  sur la planche (opacité, filtre : ombre `feDropShadow`, flou `feGaussianBlur`, dans l'ordre des effets) autour d'un
  groupe à sa matrice (masque SVG en coordonnées locales : opaque, `erase` en noir, `restore` en blanc, bords flous
  par un flou ; dégradé en coordonnées locales à la place des remplissages) ; textes en `<text>` (une ligne par
  `<tspan>`, sans retour automatique), polices en `@font-face` (une par fichier woff2, en base64, avec ses graisses :
  ceux des graisses utilisées, donnés par l'éditeur, `fontBytes`) ; textes mesurés dans leur police ; couleurs en
  hexa opaque + opacité ; identifiants propres au fichier ; tout texte et attribut échappé, caractères interdits en
  XML retirés. `svgBlockers(doc)` : les raisons en français (image, animation, zone floue, effet sans équivalent),
  calques cachés exclus. À la lecture (`svg/read-*`) : les données de chemin (toutes les commandes, arcs et
  quadratiques en cubiques), les formes de base, les listes de transformations, les couleurs CSS (noms, hexa, `rgb`,
  `hsl`) ; l'éditeur (`editor/import/svg*.ts`) y ajoute la cascade (feuille simple, attributs, `style`), l'opacité
  fondue dans l'alpha, un dégradé réduit à son premier arrêt, une référence externe ignorée ; le dessin est mis à
  l'échelle (côté le plus long entre 1024 et 2048) et centré ; refus au-delà de 2 Mo, 2000 chemins, 20 000 nœuds.

### 9. L'animation

- **Le modèle** : une **frise unique par projet** (images à `id` stables et durées) ; un calque `frames` dont chaque
  image (cellule) est « une image source | une image aplatie | vide » plus des tampons ; un autre calque visible sur
  une plage (`span`, par `id` d'image : insérer ou supprimer ne décale rien ; une borne supprimée glisse vers
  l'intérieur). Visible sur l'image *i* : `!hidden && (span === null || from ≤ i ≤ to)`. Mixer un calque dans des
  images : un tampon gardé une fois, ajouté aux cellules : aucune copie de pixels, annulable. Une cellule à 32
  tampons ou plus est aplatie en PNG.
- **Précisions du paquet** (`packages/draw/src/anim/`) : une sélection d'images est une liste d'`id` prise dans
  l'ordre de la frise (`frameRange(a, b)` : d'une clé à l'autre) ; chaque action de la frise l'applique et rend le
  même document quand rien ne change. Une plage dont toutes les images sont supprimées devient `{ empty: true }`
  (le calque n'est visible sur aucune image, signalé, pas supprimé) ; une plage dont l'ordre s'inverse (Inverser)
  garde ses bornes dans l'ordre. Un **tampon** est dans le plan local du calque animé (il le suit quand on le
  déplace) ; ses modes se posent dans l'ordre de la cellule (`over` : par-dessus, `under` : en dessous de ce qui y
  est, `erase` : l'efface). `frameRecipe(doc, frameId)` dit, du bas vers le haut, ce qu'une image montre : c'est ce
  que le web rend (éditeur, lecture, miniatures, exports). **Aplatir** et **redevenir fixe** se font en deux temps :
  le modèle dit quoi rendre (`cellsToFlatten`, `stillNeeds`), le web le rend en PNG, le modèle le prend
  (`applyFlatten`, `toStill` : chaque calque animé devient une image de sa dernière cellule, un calque qui n'était pas
  sur cette image est masqué). « Aller-retour » ajoute la sélection à l'envers sans l'image du retournement (et sans
  la première quand la sélection est toute la frise : la boucle y revient). Les refus (`OpResult`) : `frames`,
  `duration`, `side` (une toile fixe plus grande que 800 px qu'on anime : l'éditeur propose de la réduire d'abord),
  `animation` (un profil sans animation). L'admission prend les durées (`{ w, h, delays }`) pour chiffrer la coupe ;
  elle propose les quatre combinaisons de « réduire la taille » (jusqu'à `AnimLimits.reducedSide` = 320 px) et
  « une image sur deux », la coupe complétant toujours ce qui ne tient pas encore.
- **Créer depuis zéro** : le choix « Animation » à la création pose la frise (une image de 100 ms) et un calque animé
  vide, choisi à l'ouverture ; dans un projet fixe, le rond **« Animer »** (en bas à droite, avec le zoom et la grille)
  fait de même (`makeAnimated`) — une toile de plus de 800 px est refusée et la note des limites propose « Réduire à
  800 px » (la toile ramenée à ce côté, son format gardé, puis animée, en un seul pas) ; « Ajouter une image » (vide),
  « Dupliquer » (reprend l'image courante : la cellule copiée par référence) ; la pelure d'oignon montre l'image
  d'avant à 30 %. Le pinceau et la gomme (Effacer) sur le calque animé tamponnent la sélection de la frise
  (`stampFrames`, un pas), par un crochet commun des deux outils (`anim/paint.ts`) ; « Restaurer » reste le masque.
- **La frise dans l'éditeur** (`editor/anim/`) : l'état de la frise est dans le magasin de l'éditeur — l'image
  courante (`frame`), la sélection par ses deux clés (`frameKeys` : d'une clé à l'autre, une image : les deux
  égales), la lecture (`playing`), la pelure (`onion`) — et suit le document (après une action, Annuler : une image
  partie est remplacée par celle à sa place, des clés parties par ce qui reste de la plage). La frise est une bande
  sous la zone de dépôt (le canevas et tout l'habillage finissent au-dessus d'elle) ; ses miniatures défilent dans la
  `ScrollArea` horizontale ; repliée (panneau bas, < 460 px) en lecture + réglette ; étroite (< 480 px), sans les mots
  de la sélection. Les touches (avec le focus) : Entrée (lecture ; sur un bouton, Entrée reste au bouton), « , »,
  « . », Début, Fin.
- **Décoder** : `ImageDecoder` (WebCodecs ; Chrome 94, Firefox 133, l'extension exige 148) dans un worker du paquet
  de l'extension (`new Worker(new URL(…), { type: 'module' })`), images déjà composées, durées (≤ 10 ms → 100 ms).
  Le fichier importé est gardé tel quel et redécodé à l'ouverture. Admission (paquet) : 800 px, 150 images, 20 s,
  40 Mpx (20 avec `deviceMemory` ≤ 4) ; au-delà, la fenêtre de réduction (« Animation trop grande » : « Réduire la
  taille » coché, « Garder une image sur deux », la coupe dite, « Image fixe (la première) », « Importer »). Le web
  (`editor/anim/`) : `decode.worker.ts` (un worker par décodage, terminé ensuite ; `tracks.ready` attendu avant de
  compter les images), `import.ts` (coller, déposer : la fenêtre posée dans le store de l'éditeur), `animated.ts`
  (lire, la source gardée telle quelle, `addAnimatedLayer` puis `retime`). Depuis l'accueil (« Partir d'une image »,
  le crayon de la visionneuse), la fenêtre de création s'ouvre avec « Animation » et la taille du fichier (une toile
  de 800 px au plus). Sans `ImageDecoder` (Firefox avant 133) : la première image, en image fixe.
- **En mémoire** : les images sources en `ImageBitmap` (fermées à la fermeture du projet), un cache LRU d'environ 16
  images composées, les miniatures de la frise (48 px) une fois ; à la lecture, les calques sous et sur le calque
  animé sont deux images en cache. Le web : `FrameSources` (les bitmaps d'un fichier, seulement les images que
  les cellules montrent), `CellCache` (le LRU de 16 cellules composées : la source puis ses tampons sur un
  `OffscreenCanvas`), partagés par le moteur et le rendu ; `FrameThumbs` (`useFrameThumb(frameId)`, 48 px de haut,
  refaite quand la recette de l'image change, une à la fois) ; tout est fermé avec l'éditeur. L'aplatissement
  (32 tampons) et le retour au fixe (une seule image) sont faits seuls par `upkeep.ts` dans le pas qui les cause
  (rien à refaire) : chaque cellule rendue seule (un `RenderJob` du modèle, comme une cuisson) par `DrawRenderer.job`.
  La vignette d'un calque animé dans la liste : sa première image.
- **Encoder** : chaque image en WebP fixe (`convertToBlob`, 0,92), assemblées par le multiplexeur du paquet
  (`VP8X` + `ANIM` + un `ANMF` par image, sans mélange ni disposition, octet de bourrage) ; le GIF par **gifenc** dans
  un worker du paquet (palette commune sur une image sur huit, transparence d'un bit, `dispose: 2`), avec une barre
  de progression. Le rendu donne chaque image (`DrawRenderer.still({ frame })`, `pixels` pour le GIF) ; la poignée
  `animation({ maxSide, as: 'webp' | 'gif', onProgress })` (0 → 1) et `animationWeight({ maxSide })` : la taille
  **estimée** des cartes (≈ : six images réparties, leur moyenne fois le nombre d'images, plus l'enveloppe),
  l'animation n'étant rendue qu'à l'envoi ou au téléchargement. Rejeté : un encodeur WASM (la CSP), un APNG envoyé (sharp n'en garde qu'une image), un GIF envoyé (double
  perte).
- **Télécharger (retours du 2026-12-05)** : `as: 'webp' | 'apng' | 'gif'` (le GIF avec `dither`). Le WebP animé
  téléchargé est le même assemblage que l'envoi : ses octets (`VP8X` animé, `ANIM` en boucle, un `ANMF` par image et
  sa durée) et son décodage par le navigateur (`ImageDecoder` : les 14 images, leurs 100 ms, des images qui changent)
  sont vérifiés par l'e2e. Le « WebP animé resté fixe » des premiers essais n'a pas été reproduit dans Chromium ni
  Firefox (le fichier y joue) : une visionneuse d'images du système qui n'en montre que la première image est la cause
  la plus probable ; la carte le dit.
- **APNG : notre multiplexeur** (`packages/draw/src/anim/apng-mux.ts`), comme pour le WebP : chaque image est un PNG
  fixe du navigateur (`toBlob('image/png')`, déjà compressé) ; on n'en garde que l'`IHDR` (de la première, les autres
  doivent l'avoir pareil), ses morceaux de couleur (`sRGB`…) et ses `IDAT`, recopiés tels quels (`IDAT` pour la
  première, `fdAT` numérotés pour les suivantes), avec `acTL` (boucle sans fin) et un `fcTL` par image (sa durée en
  ms / 1000, `dispose NONE`, `blend SOURCE` : chaque image remplace tout, transparence comprise) et le CRC-32 de chaque
  morceau. ≈ 180 lignes, aucune dépendance, aucun pixel recompressé. Écartés : **UPNG.js** (MIT, ≈ 10 Ko + pako
  ≈ 45 Ko : il redécode et recompresse chaque image, et quantifie par défaut), **apng-js** (lecture seulement), un
  encodeur WASM (la CSP). Testé octet par octet (ordre, numéros, CRC contre `zlib.crc32` de Node) et décodé par
  Chromium (`ImageDecoder`, e2e).
- **GIF tramé** (`editor/anim/dither.ts`, dans le worker) : Floyd–Steinberg en serpentin contre la palette commune ;
  un pixel déjà d'une couleur de la palette (à 3 près par canal : la quantification fait la moyenne d'un aplat et de
  ses quelques pixels lissés) la prend sans transmettre d'erreur, un pixel transparent prend l'indice transparent :
  les aplats restent nets, les dégradés perdent leurs bandes. La couleur la plus proche passe par un cache de
  32 × 64 × 32 cases gardé d'image en image. « Tramage » l'enlève (gifenc seul, au plus proche).

### 10. Ouvrir une application avec une demande (`features/apps/open.ts`)

```ts
export interface AppRequests {} // chaque application l'augmente dans son module :
// declare module '../apps/open' { interface AppRequests { draw: DrawRequest } }
export interface ReturnPath { label: string; icon: IconName; done?: string; deliver(file: Blob): Promise<string | null> }
// deliver : l'erreur à dire, ou null ; la réussite, la fenêtre d'export la dit (Toast) avec `done` (« Dessin envoyé »
// sinon) — deliver ne dit rien lui-même
export type AppWithRequests = keyof AppRequests & string;
export function openApp<K extends AppWithRequests>(id: K, request: AppRequests[K]): void;
export function openApp(id: string): void; // sans demande
export function useAppRequest<K extends AppWithRequests>(id: K, take: (request: AppRequests[K]) => void): void;
```

`openApp` lance l'application (`launch`, la confirmation de la 6e comprise) ; la demande attend **en mémoire** (un
`Blob` y tient ; jamais le localStorage) jusqu'à ce que l'application la prenne : à son montage, ou aussitôt si elle
est montée (montée mais masquée comprise ; une seule prise par demande, même sous le double montage de StrictMode).
Une demande par application (la dernière gagne) ; elle vit tant que son application est ouverte ou demandée (la
confirmation de la 6e en cours) : abandonnée si la confirmation est annulée ou l'application fermée (à la main, après
une semaine, autre compte). La réponse « Fermer et ouvrir » efface la question en même temps qu'elle ouvre
l'application, jamais avant (sinon la demande serait abandonnée entre les deux). `prendre` est lu par
`useEffectEvent` ; un seul preneur par application (le dernier monté). Une demande peut porter une **sortie de
retour** (`ReturnPath`) : la « sortie mise en avant » de Dessin. Migrés : le Navigateur (`openInBrowser` → `{ url, fallback }`, sa file en module retirée), Stickers et emoji
(`openLibrary` → `{ tab }` ; l'application pose elle-même son onglet et ferme sa fiche), le Texte riche (`openDocEdit`
demande d'abord `doc:edit-open` au serveur, puis ouvre avec `{ editing, draft }` ; l'application la prend par
`takeDocEdit` — son brouillon gardé puis mis de côté, le document à sa place, la modification notée —, après les
effets de l'éditeur), Paquets de cartes et `/apps` (sans demande). Le modèle est celui de `CardGameViews` côté
serveur (fusion de déclarations). Rejeté : un bus d'événements non typé ; la mémoire des applications (JSON, pas de `Blob`, effacée à la fermeture).

### 11. Le stockage sur l'appareil

- `lib/idb.ts` : notre petite enveloppe à promesses d'IndexedDB (ouvrir avec montée de version, transaction, requête
  → promesse, lister les bases), sans dépendance : `idb` est ISC, hors des licences admises.
- `draw/app/storage/` : une base par portée (`slp-draw:<serveur+compte>`, comme la mémoire des applications) ;
  `projects` (clé `id` : ce que l'accueil liste, et rien d'autre — méta : nom, créé, **ouvert**, enregistré, poids,
  calques, animé —, l'**aperçu** — un WebP de 256 px, la première image d'une animation — et l'enregistrement qu'il
  montre, ordre des pas gardés ; index `openedAt`), `docs` (clé `id` : le document, lu seulement pour ouvrir le
  projet ; depuis la version 3 de la base, qui l'y a déplacé dans sa montée de version), `blobs` (clé `[projet,
  BlobId]`, index `projet`) et, depuis la version 2, `history` (clé `[projet, clé du pas]`, index `projet` : les pas
  gardés, § 3 ; une base de version 1 s'ouvre, ses projets sans pas). Lister les projets lit donc au plus dix petits
  enregistrements, jamais un document. Un enregistrement est **une** transaction : nouveaux blobs, document, projet,
  nouveaux pas, blobs et pas devenus inutiles supprimés — le document enregistré sans les ressources (`assets`) que
  plus rien ne référence, et seuls les blobs que lui ou ses pas gardés référencent restent. Un blob est propre à son
  projet (supprimer un projet = supprimer ses blobs, son document et son aperçu).
- L'aperçu est fait **quand on quitte le travail** (Fermer, l'application quittée, le panneau caché ou fermé), une
  fois l'enregistrement écrit, jamais à chaque enregistrement : il remplace l'ancien. Un projet sans aperçu à jour (un
  projet neuf, un enregistrement fait sans lui, l'aperçu d'une animation d'avant la version 3) en reçoit un la
  prochaine fois qu'on le quitte, même sans changement.
- Règles : 10 projets (le 11e demande d'en supprimer un, le plus anciennement ouvert proposé) ; 30 jours après la
  dernière **ouverture** ; 40 Mo par projet ; `navigator.storage.persist()` au premier projet ; sur l'accueil, la
  place prise par **les projets eux-mêmes** (leurs poids et leurs vignettes, pas `estimate()` : celui-ci compte toute
  l'origine de l'extension — caches du chat, mémoire des applications — et dirait « 18 Mo » pour 2 Mo de projets) ;
  enregistrement automatique (décision 27, sans bouton) 1 s après le dernier changement, à `pagehide` (et la page
  cachée), à la fermeture de l'éditeur ou de l'application, et tout de suite à Ctrl+S (un Toast le confirme) ou à
  « Réessayer » ; son état sous le nom du projet ; images importées en WebP 0,90, côté ≤ 2048 et ≤ 2 × le plus grand côté
  de la planche. `QuotaExceededError` → message, le travail reste en mémoire et part au prochain essai ; IndexedDB
  absente ou refusée (fenêtre privée de Firefox) → projets en mémoire seulement (le même contrat, `MemoryProjects`),
  dit clairement.
- Le code : `storage/db.ts` (la base et son entretien, sans le modèle : le morceau de `housekeep` reste petit),
  `device.ts` / `memory.ts` (un `ProjectStore` chacun), `projectsOf(scope)` (ouvert une fois pour la vie du panneau,
  lu par `use` sous le `Suspense` de la scène des applications) ; l'application garde la sortie de retour d'une
  demande avec le projet qu'elle a créé (en mémoire, pour la fenêtre d'export du M3).

### 12. Le registre : entretien et chat replié, deux champs génériques

- `AppDef.housekeep?: () => Promise<void>` : chargé à la demande (un petit morceau, pas celui de l'application),
  lancé quand les applications se chargent (ouverture du panneau, changement de compte ou de serveur), l'application
  ouverte ou non (`load` du store des applications, un compte connu ; jamais attendu ; un échec écrit une fois par
  application dans la console, réessayé au chargement suivant : `features/apps/housekeep.ts`). Celui de Dessin
  supprime les projets de plus de 30 jours de **toutes** les bases `slp-draw:*`.
  Rejeté : un appel écrit pour Dessin dans `App.tsx` ; une alarme du service de l'extension (le schéma du projet dans
  les scripts de l'extension, pour rien : personne ne voit un projet entre deux ouvertures du panneau).
- `AppDef.foldChatBelow?: number` : la largeur de panneau sous laquelle afficher l'application replie le volet de
  gauche (Dessin : 900). Rouvert à la main pendant qu'elle est affichée, il ne se replie plus pour elle jusqu'à sa
  fermeture (une « ouverture » : l'application et son heure d'ouverture ; rouverte, elle replie de nouveau). La largeur
  est celle de la fenêtre du panneau au moment où l'application s'affiche ; un rouvert par le chat lui-même (un vote,
  un texte inséré) compte comme à la main. L'état du volet reste celui de la coque (`App.tsx`), par un crochet
  `useLeftDrawer(appAffichée)` de `features/apps/fold.ts` (le repli décidé pendant le rendu, sans effet). Rejeté :
  Dessin qui replie lui-même le volet.

### 13. La bibliothèque

`icons-draw.tsx` (≈ 54 icônes, depuis `mockup/harness/icons-draw.txt`) ; `ColorPicker` (composite : carré
saturation / valeur, curseurs de teinte et d'opacité, champ hexa, clavier ; les nuanciers et la pipette restent à
Dessin) ; `Switch` (primitive, `role="switch"`) ; un **indicateur qui glisse** (un crochet interne `useGlide` : le rond
d'accent de `Toolbar` avec `glide` — un seul choix, à part des bascules de la barre du Texte riche — et de `Segmented`
en ton `glass` ; il n'anime que `transform` — deux bouts ronds et la bande entre eux, images clés de la Web Animations
API — ; sous « réduire les animations », il saute) ; une **hauteur de contrôle d'habillage** (jeton `--control-overlay`, 36 px : `IconButton size="lg"`,
`Toolbar size="lg"`, `Button tone="glass"`). La visionneuse garde `IconButton shape="round" tone="glass"`. Rejeté :
react-colorful (sa feuille injectée échappe aux jetons et aux règles de la bibliothèque) ; des classes refaites dans
`features/draw/`.

### 14. Les polices et les bibliothèques

Dix polices libres (woff2, sous-ensemble latin, ≈ 369 Ko ; OFL, Apache 2.0 pour Permanent Marker), une par dossier
`editor/fonts/<clé>/` avec sa licence (`OFL.txt`, `LICENSE.txt`), copiées telles quelles dans `fonts/<clé>/` du
build : Caveat, Patrick Hand, Pacifico, Permanent Marker, puis Inter, Lora, Playfair Display, Bebas Neue, Fredoka,
JetBrains Mono ; chargées seulement par l'éditeur (`FontFace`, attendues avant de peindre). Fabric 7.4 épinglé,
perfect-freehand, `paper-core` et DOMPurify à la demande (`RETURN_DOM` : l'arbre assaini est lu tel quel, aucun
`DOMParser` ni exception `DOM_BUILD` ; seule une adresse ailleurs — `http:`, `data:`… — est refusée), gifenc dans son
worker ; `pnpm-workspace.yaml` ignore `canvas` et `jsdom`. Rejeté : Konva (ni SVG ni texte éditable), tldraw et
Polotno (licences), Excalidraw (produit fini, WASM).

### 15. Le serveur

Aucun changement : `sniffImage` reconnaît le WebP animé, la conversion le garde animé pour `chat`, `sticker`,
`emoji`. Un test du serveur fabrique un WebP animé avec le multiplexeur du paquet et vérifie que sharp en relit les
images et les durées. Les envois passent par `upload(usage)` et, pour les stickers et les emoji, par `addPending` de
la Bibliothèque.

## Risks / Trade-offs

1. **Le pont document ↔ Fabric** (désynchronisation, écriture d'un texte en cours) : un seul sens d'écriture,
   réconciliation par `id` et révision, opérations testées sans navigateur, e2e sur les gestes.
2. **Firefox** : une iframe `moz-extension://` dans un site pourrait être **partitionnée** (projets différents d'un
   site à l'autre). Repli : un document d'extension de premier niveau qui tient la base, interrogé par
   `runtime.connect`. **À confirmer** par une vérification manuelle (un projet créé sur un site, retrouvé sur un
   autre) au premier jalon. En fenêtre privée, IndexedDB peut manquer : projets en mémoire.
3. **La mémoire** (bitmaps, blobs retenus par l'historique, animations) : budgets explicites (admission, LRU, pile
   bornée en octets), bitmaps fermés.
4. **Fabric** change d'API entre versions majeures : épinglé, isolé dans `editor/fabric/`.
5. **Notre multiplexeur** sur un format binaire : testé par sharp (serveur) et `ImageDecoder` (e2e).
6. **Les GIF téléchargés** sans tramage font des bandes ; transparence d'un bit : le WebP animé est mis en avant.
7. **Éviction** : le stockage reste « best effort » si `persist()` est refusé ; l'accueil dit « sur cet appareil ».
8. **Taille** : ≈ 369 Ko de polices et ≈ 130 Ko gz chargés à la première ouverture de Dessin seulement.

## Migration Plan

- Les trois mécanismes d'ouverture passent à `openApp` / `useAppRequest` (comportements inchangés, leurs tests
  gardés) ; `browser/open.ts` perd sa file, `stickers/open.ts` et `richtext/open.ts` leur écriture en mémoire avant
  le lancement.
- Les tests qui prennent `draw` comme application « Bientôt » (`apps.test.tsx`, `app-memory.test.ts`) prennent `esn`.
- Aucune donnée à migrer : rien de Dessin n'existe encore.
