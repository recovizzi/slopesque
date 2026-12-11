## Context

Le Dessin (`add-draw-app`, construit) a un document v1 (`packages/draw/src/schema.ts`) : une frise unique par projet,
des calques plats (dont `frames`, le calque animé, et ses tampons), une recette d'image (`anim/recipe.ts`) que le web
rend partout (éditeur, lecture, miniatures, exports), des opérations pures à partage de structure, un historique de 50
instantanés dont les 10 derniers sont gardés avec le projet en différences (`kept-history.ts`, `delta.ts`). L'éditeur
(`apps/web/src/features/draw/editor/`) est un composant réutilisable configuré par un profil ; son magasin tient
l'image courante, la sélection de la frise (`frameKeys`), la sélection des calques ; Fabric est derrière `DrawEngine` /
`DrawRenderer`. Le verre (`design/primitives/glass.css`) est construit depuis `--on-color` et `--glass-tint`, à 72 %.

Ce tour ajoute le temps **dans** un calque (Évolution), le temps **imbriqué** (Composition), une frise plus simple et
un second ton de verre. Sources : `.ai-docs/apps-004/round3/DESIGN.md` (la proposition validée), ses recherches
`research/{composition,evolution,strip,frost}.md`, ses captures `shots/`, et les décisions de l'utilisateur du
2026-12-05 (`proposal.md`), qui l'emportent sur `DESIGN.md`. Ce document fixe l'architecture pour les agents qui la
construisent ; chaque décision donne sa raison et l'alternative écartée.

## Goals / Non-Goals

- **Buts** : un modèle v2 pur et testé où le mouvement est **calculé** (jamais stocké image par image) et où une
  composition est un **niveau** comme le projet ; **aucune opération existante réécrite** pour les compositions (une
  lentille) ni pour l'évolution (une matérialisation) ; une seule recette d'image pour tout rendu ; les anciens projets
  ouverts et joués à l'identique ; chaque nouveauté derrière un drapeau du profil ; un ton de verre général dans la
  bibliothèque.
- **Hors buts** : symboles partagés, trajectoires courbes, étapes ajoutées à la main au-delà de Début et Fin, évolution
  du masque et des effets, « Caler la frise principale », un réglage général du verre (visionneuse comprise), le
  serveur et le protocole (inchangés).

## Decisions

### 1. Le document v2

```ts
// packages/draw/src/schema.ts — v2 (sketch: the real schema is zod, every field required, nullable when absent)
export const EASES = ['smooth', 'linear', 'in', 'out', 'back', 'hold'] as const; // Douce, Régulière, Accélère, Ralentit, Rebond, D'un coup
export const SPINS = ['cw', 'ccw'] as const;                                      // horaire, antihoraire
export const TEXT_MODES = ['auto', 'count', 'type', 'fade', 'scramble'] as const; // Automatique, Compteur, Machine à écrire, Fondu, Brouillage
export const MAX_TURNS = 20;

const poseBase = { t: TransformSchema, opacity: unit };
/** A layer's state at a step: the fields of its kind that evolve (section 5), nothing else. */
export const PoseSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('vector'), ...poseBase, items: z.array(PathSchema) }),
  z.strictObject({ kind: z.literal('shape'), ...poseBase, shape: ShapeKindSchema, w, h, corner, sides, inner,
                   fill: PaintSchema, stroke: StrokeSchema.nullable() }),
  z.strictObject({ kind: z.literal('text'), ...poseBase, text, font, size, weight, italic, align, lineHeight, boxWidth,
                   fill: RgbaSchema, stroke: StrokeSchema.nullable(), mode: z.enum(TEXT_MODES) }),
  z.strictObject({ kind: z.literal('ink'), ...poseBase }),
  z.strictObject({ kind: z.literal('image'), ...poseBase }),
  z.strictObject({ kind: z.literal('frames'), ...poseBase }),
  z.strictObject({ kind: z.literal('zone'), ...poseBase, amount: positive }),
  z.strictObject({ kind: z.literal('comp'), ...poseBase }),
]);
/** A step: its frame (of its layer's level), its pose, and the passage that STARTS at it (the last step's are kept,
 *  unused): its ease, its rotation direction and its whole turns. */
export const KeySchema = z.strictObject({
  frame: IdSchema, pose: PoseSchema, ease: z.enum(EASES), spin: z.enum(SPINS),
  turns: z.number().int().min(0).max(MAX_TURNS),
});
export const MotionSchema = z.strictObject({ keys: z.array(KeySchema).min(2).max(8) });

const base = { ...v1Base, motion: MotionSchema.nullable() };           // every layer, a comp included
export const LayerSchema = z.discriminatedUnion('kind', [
  /* the seven v1 kinds, with `base` */,
  z.strictObject({ ...base, kind: z.literal('comp'),
    layers: z.array(LayerSchema) /* recursive: zod 4 getter or z.lazy */, timeline: TimelineSchema,
    playback: z.enum(['loop', 'once']) }),
]);
export const DocumentSchema = z.strictObject({ v: z.literal(2), /* canvas, layers, timeline, stamps, assets, palette,
                                                                    view: as v1 */ });
```

- **`motion` toujours écrit** (requis, `null` sans évolution) : la règle du dépôt, d'où une version 2. Une étape porte
  son état **entier** (`pose`), discriminé par le genre du calque comme `LayerSchema` (jamais de champ facultatif).
- **Le texte** : son mode est celui du passage qui part de l'étape (`pose.mode`), comme `spin` et `turns`.
- **L'amorti** (décision 37) : un seul pour toute l'évolution, celui de la **première** étape (`evolutionEase`) ;
  chaque étape porte le même (`ease`, écrit partout par `setPassage`, pris par chaque étape ajoutée), sans changer le
  format : un dessin enregistré dont les étapes en ont plusieurs se lit avec celui de la première, les autres ignorés.
- **Une composition** (`kind: 'comp'`) **contient** ses calques (du bas vers le haut) et **sa frise** (jamais `null`,
  une image au moins), et sa lecture dans son parent (`playback`). Son plan local est **la toile** : ses calques sont
  en pixels de la planche, comme ceux du projet, et sa transformation `t` les place, l'origine au centre de la toile —
  `t` neutre (`x = largeur / 2`, `y = hauteur / 2`, sans rotation, échelle 1) : la matrice identité, **rien ne bouge**
  à sa création. La toile (format, taille, fond) reste celle du document ; une composition n'a pas de fond.
- **Rejeté** : des étapes à champs facultatifs (l'esquisse de `research/evolution.md` § 4 : un champ toujours écrit
  est requis) ; des compositions dans `doc.comps` référencées par les calques (symboles : instances et cycles, hors de
  portée, et le contenu contenu suffit ; le schéma pourra y migrer) ; des images d'évolution générées (perte du
  vectoriel et de l'édition, poids).

**Invariants** (vérifiés par `parseDocument`, qui ne lève jamais) :

1. Les `id` d'image sont **uniques dans tout le document** (toutes les frises) ; les `id` de calque, **uniques dans
   tout l'arbre**. Une composition créée ou dupliquée reçoit de nouveaux `id` (§ 7). (`research/composition.md` § 3.2
   proposait des `id` uniques par niveau seulement ; `DESIGN.md` § 6 et ce change retiennent l'unicité globale : un
   pas d'historique, une image courante, une cellule se désignent sans leur chemin.)
2. La plage (`span`), les étapes (`motion.keys[].frame`) et les cellules d'un calque désignent des images de **la
   frise de son niveau** (celle du projet, ou celle de la composition qui le contient).
3. Les étapes sont sur des images **distinctes**, rangées dans l'ordre de leur frise ; `pose.kind` est le genre du
   calque ; un niveau **fixe** (le projet sans frise) n'a ni étape ni calque animé.
4. **Le calque reflète son Début** : ses champs évolutifs valent `motion.keys[0].pose`. Tout code qui lit un calque
   sans connaître le mouvement (un nom, une liste, une ancienne aide) voit un état cohérent ; une seule fonction
   (`withMotion`) écrit les étapes et le reflet. Rejeté : des champs morts sur le calque (un piège pour qui les lit).
5. L'élément d'un **tampon** n'est jamais une composition et n'a pas de mouvement (`motion: null`).
6. Les tampons (`doc.stamps`), les blobs (`doc.assets`), la palette et la vue restent **au niveau du document** et sont
   partagés par tous les niveaux.

### 2. La migration v1 → v2

- `upgradeDocument(json)` : pure, **idempotente** et **à partage de structure** (mémoïsée par objet : un calque v1
  déjà relu donne le même calque v2) : `v: 2`, `motion: null` sur chaque calque et chaque élément de tampon qui n'en a
  pas ; rien d'autre ne change. `parseDocument` la passe avant de valider (un document v1 abîmé reste refusé, ses
  problèmes dits) et rend **toujours** un v2.
- **L'historique gardé** : un pas gardé est une différence appliquée au document plus récent (`delta.ts`) ;
  `restoreHistory` applique chaque pas puis passe `upgradeDocument` sur le résultat (un pas v1 n'apporte que des
  calques sans `motion`, que la migration complète) avant de le vérifier. Le format d'un pas gagne le niveau
  (`KeptStep { key; v: 2; level: Id[]; delta }`) ; un pas `v: 1` se lit au niveau du projet (`level: []`). Les listes
  d'objets à `id` imbriquées (`comp.layers`, `comp.timeline.frames`) sont comparées par `id` comme celles du document.
- **IndexedDB** reste en version 2 (les magasins ne changent pas) : un projet v1 s'ouvre migré, et s'enregistre v2 à la
  sauvegarde suivante.
- **Prouvé** : les documents et les historiques gardés des projets v1 de l'e2e (fixtures) s'ouvrent ; leur recette de
  chaque image est la même avant et après (aux `motion: null` près) ; leurs pas gardés s'annulent.
- Rejeté : un schéma v1 gardé à côté (une migration d'une ligne suffit) ; réécrire la base à l'ouverture (une
  écriture inutile pour un projet qu'on ne modifie pas).
- **Le reflet réparé à la lecture** (décision 40, `anim/repair.ts` `repairDocument`) : après le schéma, avant les
  renvois, `parseDocument` répare un calque qui évolue sans refléter son Début (invariant 4 ; des projets enregistrés
  par une version précédente : une modification sur l'image du Début écrite sur le calque seul, un calque qui évolue
  collé là où rien d'autre n'évoluait). L'étape « Début » prend `poseOf(calque)` (le mode du texte de l'étape gardé) ;
  une rotation passe par `turnStep` avec le plus court écart (le passage suivant garde sa Fin), l'angle exact du calque
  écrit ensuite ; un vecteur aux étapes de forme (l'outil Points) a ses étapes en vecteurs (`vectorPose`). C'est ce
  qu'écrit `settleFrameEdit` pour la même modification sur l'étape (prouvé sur les documents de la version
  précédente : `fixtures/reflect-*.json`). Le calque ne change pas : les images jusqu'au Début restent ce qu'elles
  montraient. À chaque niveau ; partage de structure (un document sain est rendu tel quel). Irréparable, laissé tel
  quel puis refusé : étapes hors de la frise ou dans le désordre, de deux genres, d'un genre étranger au calque.
  `parseDocument` rend aussi `read`, le document tel qu'enregistré : `restoreHistory(present, pas, read)` applique
  chaque différence au document enregistré dont elle vient, puis répare le document obtenu ; un pas voisin d'un
  document réparé est réencodé (nouvelle clé) pour la sauvegarde suivante. Rien n'est réécrit à l'ouverture : le
  projet réparé s'enregistre à la modification suivante. Rejeté : refaire le reflet depuis l'étape (`withMotion`),
  qui perdrait la modification de l'utilisateur ; deviner la cause (un état collé peut égaler exactement ce qu'une
  modification du Début aurait laissé).

### 3. La lentille de niveau

Un **chemin de niveau** (`LevelPath = readonly Id[]`) est la liste des `id` des compositions depuis le projet (`[]` :
le projet). Une composition **vue comme un document** :

```ts
// packages/draw/src/levels/lens.ts
levelView(doc: DrawDocument, path: LevelPath): DrawDocument | null;   // null: the path is gone
// [] → doc itself; else { ...doc, layers: comp.layers, timeline: comp.timeline } (canvas, stamps, assets, palette,
// view: the document's). Memoised per (doc, path): the same document gives the same view (React selectors, Fabric).
writeLevel(doc: DrawDocument, path: LevelPath, view: DrawDocument): DrawDocument;
// the comp's layers and timeline from the view, the chain of parents rebuilt up to the root (structural sharing:
// nothing else copied); canvas, palette, view, assets and stamps from the view into the document; stamps the view
// dropped but another level uses are kept (pruneStamps runs over the tree); a comp level keeps its timeline (a view
// whose timeline became null leaves it as it was: only the project becomes still). The same document when nothing
// changed.
withinLevel(doc, path, op: (view) => DrawDocument | OpResult, profile): OpResult;
// writeLevel(doc, path, op(levelView(doc, path))), then the limits only the tree can say (§ 9: allLayers): refused
// there, nothing changes.
deepestLevel(doc, path): LevelPath;      // the longest prefix of `path` that still exists
levelOfLayer(doc, id): LevelPath | null; // where a layer lives
```

Toute opération existante (ajouter, transformer, mixer, la frise, les tampons, les plages, la toile…) s'applique **telle
quelle** dans une composition : la limite de 10 calques de `addLayer` y est celle du niveau, les limites de la frise
(150 images, 20 s) celles de sa frise. Ce qui parcourt le document parcourt l'**arbre** : `pruneStamps`, les renvois de
`parseDocument`, `projectBytes`, les blobs d'un document (`blobsOf`), `growCanvas` (« Libre » : les boîtes de tout
l'arbre), `svgBlockers` (une composition n'est pas vectorielle : « Une composition ne passe pas en SVG »), le compte des
calques. Rejeté : réécrire chaque opération avec un chemin (des dizaines de fonctions, autant de bugs) ; un document
séparé par composition (deux histoires, des tampons et des blobs dédoublés).

### 4. La recette d'une image : récursive et interpolée

```ts
// packages/draw/src/anim/recipe.ts (v2)
export type RecipeStep =
  | { kind: 'layer'; layer: Layer; reveal: Reveal | null }   // the layer at its state on that frame (a Fondu: two steps)
  | ({ kind: 'cell' } & CellRecipe)                          // an animated layer's cell, `layer` at its state
  | { kind: 'comp'; layer: CompLayer; inner: FrameRecipe };  // a composition at its state, and ITS recipe at the
                                                             // inner frame it shows (recursive)
export interface Reveal { graphemes: number }               // Machine à écrire: the first n graphemes painted
export interface FrameRecipe { frame: Frame | null; index: number; steps: RecipeStep[] } // frame null: a still level
levelRecipe(view: DrawDocument, index: number | null, o?: { measure?: TextMeasure }): FrameRecipe;
frameRecipe(doc, id): FrameRecipe | null;   // the project's frame (as v1)
stillRecipe(doc): FrameRecipe;              // a still project: the same path (its comps at their first frame)
```

- **`layerAt(view, layer, index, o)`** (`anim/motion.ts`) : le calque à l'image `index` de son niveau — lui-même s'il
  n'évolue pas ; sinon ses champs évolutifs remplacés par l'état interpolé (§ 5), ses autres champs (masque, effets,
  traits, cellules, nom) gardés. Mémoïsé par (frise, calque, image) : sur une même image le même objet, et sur toutes
  les images tenues (avant le Début, après la Fin) le **même** objet que l'étape (le cache des miniatures et le
  regroupement du mixage s'en servent).
- **Le temps d'une composition** dans son parent, par les millisecondes (comme un second GIF importé) : à l'image *i*
  du parent, qui commence à `T_i`, la composition visible depuis le début de sa plage (`T_s` ; plage `null` : 0) montre
  l'image de **sa** frise au temps `t = T_i − T_s` ; **En boucle** : `t` modulo sa durée ; **Une fois** : au-delà de
  sa fin, sa dernière image. Dans un niveau fixe, sa première image. `compFrameAt(parent, comp, index)` ;
  `compCoverage(parent, comp)` dit, pour la barre de plage, les images du parent où un tour recommence, celle où « Une
  fois » s'arrête, si elle est **coupée** (plus longue que sa place) et combien de ses images ne sont **jamais
  montrées** (« 3 images sautées » : elle change plus vite que le parent).
- Éditeur, lecture, miniatures, `still`, `pixels`, WebP, APNG, GIF : tous rendent la recette ; deux ajouts seulement au
  rendu d'un calque (la révélation et le fondu, § 5.4) et l'étape `comp` (§ 13). La palette commune du GIF
  échantillonne aussi le milieu de chaque évolution (une transition de couleur sinon perdue).
- Rejeté : générer les images (stockées, lourdes, plus modifiables) ; une recette à part pour l'éditeur.

### 5. L'interpolation (`anim/motion.ts`, `anim/ease.ts`, `anim/match.ts`, `anim/text-motion.ts`, `colour-mix.ts`)

**La progression** se lit **au temps** (débuts des images en ms), avec **un seul amorti pour toute l'évolution**
(décision 37, `ease.ts` : `passageEase`) : à l'image *i*, `x_i = (T_i − T_Début) / (T_Fin − T_Début)` et son avancée
`ease(x_i)` ; chaque étape a l'avancée de son image ; entre les étapes *a* et *b* (consécutives), `e = (ease(x_i) −
ease(x_a)) / (ease(x_b) − ease(x_a))`, l'état entre elles ; avant la première étape, son état ; après la dernière, son
état. Avec deux étapes, `e = ease(p)` comme avant. Poser une étape sur l'état qu'une image montre ne change donc
aucune autre image (les champs linéaires — position, échelle en logarithme, rotation par le trajet, couleurs OKLab —
exactement). Deux étapes à la même avancée (le Rebond qui revient) : `e` au temps entre elles, jamais NaN. **Aux
étapes, l'état exact** (aucun arrondi : `e = 0` rend le Début, `e = 1` la Fin, « Aucune » comprise). Insérer des
images entre deux étapes les interpole seules ; Durée…, Une image sur deux gardent la vitesse. Allonger ou raccourcir
l'évolution (Enchaîner, une étape posée avant le Début ou après la Fin, un ◆ du bout glissé, Aller-retour) répartit
l'amorti sur la nouvelle durée.

**Les amortis** (le dernier choisi devient celui de la prochaine évolution, une mémoire de l'éditeur) : Douce
`cubic-bezier(.42, 0, .58, 1)` (défaut), Régulière linéaire, Accélère `(.42, 0, 1, 1)`, Ralentit `(0, 0, .58, 1)`,
Rebond `(.34, 1.56, .64, 1)` (dépasse la Fin d'environ 10 % du chemin entier : le dernier passage prolongé), D'un coup
(palier : `e = 0` jusqu'à l'image de l'étape suivante, `1` sur elle — chaque étape tenue jusqu'à la suivante). Une courbe se résout comme en CSS (Newton, repli par dichotomie). Le
dépassement du Rebond est **borné par champ** : opacité dans [0, 1], tailles ≥ 0 (échelle > 0), couleurs dans la gamme,
`inner` dans [0,05, 1].

| Calque | Interpolé | Bascule (à `e ≥ 0,5` ; D'un coup : à l'étape) | N'évolue pas |
|---|---|---|---|
| tous | position, rotation (§ 5.1), échelle (logarithme), opacité | verrou du ratio | masque, effets, plage |
| forme | `w`, `h`, `corner`, `inner`, fond, contour (couleur, épaisseur) | `sides`, jointure, extrémité ; une autre sorte de forme : appariement de tracés (§ 5.3) | — |
| vecteur | les nœuds appariés (§ 5.3), fond et contour par chemin | genre des nœuds, règle de remplissage | — |
| texte | taille, couleurs, interligne, largeur de boîte ; le texte par son mode (§ 5.4) | police, graisse, italique, alignement | — |
| zone | intensité (`amount`) | — | sa forme, son effet |
| encre, image, animé, composition | — (la base) | — | traits, recadrage, cellules, contenu |

- **Échelle** : `exp(lerp(ln a, ln b, e))` (jamais par zéro, zoom régulier). Un **retournement** différent d'une étape
  à l'autre : l'échelle signée (`flip ? −s : s`) en linéaire, « retourné de carte » assumé, bornée à 0,001.
- **Couleur** : **OKLab**, alpha linéaire à part, **prémultipliée** pendant le mélange (une couleur transparente ne
  tire pas sa teinte cachée) ; « Aucune » (`null`) ↔ une couleur = cette couleur à alpha 0 (apparition en fondu) ;
  `null` des deux côtés : `null`. Un contour `null` ↔ un contour : sa couleur à alpha 0 et son épaisseur depuis 0.
  Résultat ramené à `#rrggbbaa`. Rejeté : sRGB (milieu boueux), OKLCH (traverse l'arc-en-ciel).
- **Position** en ligne droite (une courbe : une étape du milieu, plus tard).

#### 5.1 La rotation : un sens explicite, aucun plus court chemin

Le passage d'une étape d'angle `a` à la suivante d'angle `b` (degrés, rangés tels quels : Fabric rend des angles dans
[0, 360[, comparés modulo 360) a un **trajet** :

```ts
const mod = (x: number) => ((x % 360) + 360) % 360;
travel(a, b, spin, turns) = spin === 'cw' ? mod(b - a) + 360 * turns : -(mod(a - b) + 360 * turns);
angleAt(e) = a + travel * e;   // never a shortest path
```

« Horaire » (`cw`) est le sens des aiguilles d'une montre **à l'écran** (l'angle de Fabric croît dans ce sens, l'axe y
vers le bas). `a ≡ b` et `turns = 0` : aucune rotation, quel que soit le sens. Exemples (les tests) : 0 → 180 : horaire
+ 180, antihoraire − 180 ; 0 → − 180 (rangé − 180 ou 180) : les mêmes ; 350 → 10 : horaire + 20, antihoraire − 340 ;
10 → 350 : horaire + 340, antihoraire − 20 ; 0 → 360 : 0, et avec un tour horaire + 360 ; 30 → 30 avec deux tours
horaires : + 720 (antihoraires : − 720) ; une étape sur 0 et l'autre sur 360 ne tourne pas.

- **À la création** d'une évolution : « horaire », 0 tour (le choix par défaut 3).
- **Un geste de rotation sur une étape** (§ 6.2) : l'angle de l'étape bouge de `δ`, l'angle **signé et cumulé** du
  geste (Fabric donne un angle ramené à chaque mouvement : le moteur cumule les écarts de chaque mouvement, ramenés dans
  ] − 180, 180], et le rapporte avec la transformation : `turned`). Le trajet qui **arrive** à l'étape devient `T + δ`,
  celui qui **en part** `T − δ` (les autres étapes ne bougent pas) ; le sens et les tours de chaque passage sont
  **relus** de son nouveau trajet : `T > 0` → horaire, `T < 0` → antihoraire, `T = 0` → le sens gardé ; tours
  = `(|T| − mod(±(b − a))) / 360` (un entier, exact). Au-delà de 20 tours, le geste s'arrête à 20. Le sens n'est
  jamais changé par autre chose qu'un geste de rotation sur une étape ou le choix « Sens » de l'étape.
- **Montré** : sur la toile, quand on est sur une étape, un **arc** autour du centre du calque, partant de l'angle du
  début du passage, du trajet de ce passage (plus d'un tour : un cercle et « 1 tour + 90° »), une **flèche** à son
  bout ; dans les options de l'étape, « **Sens** : horaire | antihoraire » et « **Tours** » (0 à 20).

#### 5.2 Une étape posée par un geste, le mouvement entier (décisions 31, 32)

Sur une image qui n'est **pas une étape** (entre deux, avant le Début, après la Fin), un geste qui change un champ
évolutif **pose une étape sur cette image** (`anim/frame-step.ts`, `putStep`), qui tient l'état que l'image montrait
(l'état figé, `poseAt`, celui d'« Aller-retour ») ; le geste la modifie ensuite comme une étape (§ 6.2). Les étapes déjà
placées ne changent pas.

- **Entre deux étapes**, le passage coupé (trajet `T`, progression amortie `e` sur l'image) devient deux passages
  (l'amorti reste celui de toute l'évolution, § 5) ; l'angle de l'étape posée `a + T·e` (ramené dans [0, 360[) ; les
  trajets `T·e` et `T − T·e`, dont le sens et les tours sont relus (§ 5.1) — les tours partagés selon l'angle parcouru
  (2 tours + 90° coupés au milieu : 1 tour + 45° de chaque côté). L'image courante montre exactement ce que le geste a
  laissé ; une étape posée sans rien changer laisse **toutes** les images où elles étaient, quel que soit l'amorti
  (position linéaire, échelle en logarithme, rotation par le trajet ; une valeur bornée — l'opacité — dans le
  dépassement du Rebond excepté). Un texte garde le mode du passage coupé.
- **Avant le Début** : l'étape devient le nouveau Début (le passage vers l'ancien : son sens, 0 tour) ; **après la
  Fin** : la nouvelle Fin (le passage de l'ancienne Fin : le sens du passage d'avant, 0 tour) ; la plage du calque
  couvre l'évolution (`coverSpan`) ; l'amorti court alors sur la nouvelle durée.
- **8 étapes** déjà : le refus `steps` (« 8 étapes au plus »), le moteur remontre l'état ; plusieurs calques : un refus
  refuse tout le geste.
- **Une forme entre deux sortes** (un vecteur sur ces images) : l'étape posée est ce vecteur, et toutes les étapes
  deviennent des vecteurs (la règle de l'outil Points, § 5.3) ; les deux étapes autour sont prises point pour point
  telles que le passage les appariait (`vectorSteps`), si bien que les images autour ne bougent pas.

Le **mouvement entier** — la portée **Toutes**, sur une étape comme entre deux, et « **Déplacer toute l'évolution** »
pour un geste (menu du calque : l'éditeur passe alors la portée Toutes) — change chaque étape du même geste :
`x += P'.x − P.x`, `y += P'.y − P.y` ; `scaleX ×= P'.scaleX / P.scaleX` (de même `scaleY`) ; un retournement du geste
retourne chaque étape ; `rotation += δ` (l'angle cumulé du geste ; trajets, sens et tours inchangés) ; toute autre
propriété changée prend la nouvelle valeur à chaque étape. Sur une image qui n'est pas une étape, elle montre
**exactement** ce que le geste a laissé, aucune image ne saute : la position est linéaire, l'échelle interpolée en
logarithme (un même facteur partout se retrouve tel quel à toute image), la rotation un décalage commun (un texte
ancré sur son alignement est remis où le geste l'a laissé).

#### 5.3 Les vecteurs et les formes : appariement (`anim/match.ts`)

Le cas courant est direct : la Fin est une copie du Début, mêmes chemins, mêmes nœuds. Sinon (la recherche, § c) :
chemins appariés **par rang** (un chemin sans partenaire se réduit vers son centre, alpha → 0) ; sous-chemins par
**aire puis proximité** des centres (glouton, le plus grand d'abord ; sans partenaire, réduit en un point) ; **sens**
aligné (aire signée ; ouverts : la plus petite somme des distances) ; nœuds **ajoutés sans changer la courbe**
(`insertNode` au prorata des longueurs, méthode des plus forts restes ; les nœuds d'origine restent) ; **point de
départ** par moindres carrés, centres retirés (O(n²)) ; ouvert ↔ fermé : **fondu** de ce sous-chemin (les deux, opacités
croisées) et une note dans le bandeau (« Formes trop différentes : fondu »). Chaque paire : `p` linéaire, une poignée
`null` vaut le vecteur nul (`null` si les deux le sont), le genre du nœud du départ jusqu'à la Fin. Préparé **une fois**
par couple d'états (mis en cache par l'identité des deux listes de chemins). Une **forme** d'une autre sorte que
l'étape suivante (rectangle → étoile) : les deux converties en chemins (`shapeSubpaths`) et appariées ; les images entre
deux sont un **vecteur** de même `id` (le moteur, qui réconcilie par `id` et révision, reconstruit l'objet quand le
genre change), les étapes restent des formes. Un **changement de genre** fait sur une étape (une forme retouchée par
l'outil Points devient un vecteur) convertit **toutes** les étapes (l'invariant `pose.kind`).

#### 5.4 Le texte (`anim/text-motion.ts`)

Mode **Automatique** (le défaut), résolu d'après les deux textes : **Compteur** si les deux textes sont égaux une fois
leurs nombres retirés (`/-?\d+(?:[.,]\d+)?/g`, autant de nombres) ; sinon **Machine à écrire** s'ils ont un préfixe
commun non vide ou si l'un est vide ; sinon **Fondu**. Choisi à la main : Compteur (grisé s'il ne s'applique pas),
Machine à écrire, Fondu, **Brouillage**.

- **Compteur** : chaque nombre va de sa valeur de départ à celle d'arrivée, arrondi au plus grand nombre de décimales
  des deux, avec le séparateur décimal de la Fin ; la boîte **ancrée sur son alignement** (`anchoredTransform`, mesurée
  par la fonction de mesure de l'éditeur : le texte ne tremble pas).
- **Machine à écrire** : par **graphème** (`Intl.Segmenter` : un émoji entier) ; efface la fin du texte de départ
  jusqu'au préfixe commun, puis écrit la fin du texte d'arrivée, à vitesse constante ; la **mise en page est celle du
  texte complet** de la phase (départ pendant l'effacement, arrivée pendant l'écriture) et les graphèmes à venir sont
  **transparents** (`reveal`, des styles par caractère dans Fabric) : rien ne saute de ligne.
- **Fondu** : deux étapes de recette, le texte de départ à `opacité × (1 − e)` et celui d'arrivée à `opacité × e`,
  chacun son style, la transformation interpolée pour les deux.
- **Brouillage** : de gauche à droite, chaque graphème de la Fin se fixe à `e ≥ (k + 1) / n` ; avant, un caractère
  tiré au **hasard déterministe** (graine : l'`id` du calque et l'`id` de l'image), les espaces gardés : la lecture et
  l'export montrent la même chose.
- Rejeté : le morphing lettre à lettre (imprévisible même dans Keynote), le morphing des glyphes.

### 6. Les opérations du mouvement (`ops/motion.ts`, `anim/motion-frames.ts`)

#### 6.1 Créer, régler, arrêter

- `startMotion(view, id, from, to, ease, profile)` : refusé sans `animation.evolution` au profil, sur un calque
  verrouillé ou qui évolue déjà, si `from` n'est pas avant `to` ; deux étapes à l'état actuel (`ease` : le dernier
  choisi, Douce sinon ; horaire, 0 tour ; texte Automatique) ; la plage du calque couvre Début → Fin.
  `startMotions(view, ids, from, to, …)` : la même évolution pour chaque calque d'un groupe, un seul résultat (rien si
  l'un ne peut pas ; `evolveBlock` nomme le premier qui bloque : verrouillé ou en évolution — décision 29).
- `ops/evolve.ts` (décision 28) : **sur une sélection de plusieurs images** de la frise, le Début est la première, la
  Fin la dernière (`startMotions`, sans fenêtre). **Sinon**, la fenêtre « Ajouter des images » (`AddFramesWindow`, la
  même que pour une courte sélection) demande chaque fois la durée et les images par seconde (10, 15 ou 25 : `ms` 100,
  70, 40) : `evolveStart(view, current, profile)` — le Début sur l'image courante (un projet fixe : la première), les
  images qui le suivent —, `evolveRoom(view, start, ms, profile)` — au plus `1 + après + framesThatFit` images au
  rythme choisi, le Début compté (un projet fixe : ce qu'une animation tient) —, puis `evolveFor(view, ids, current,
  count, ms, ease, profile)` : les images après le Début réutilisées avec leur durée, celles qui dépassent la fin de la
  frise ajoutées à la fin (`appendFrames`, de `ms`, les cellules des calques animés tenant leur dernière, comme
  `chainMotion`), un projet fixe animé de `count` images de `ms` (`makeAnimated(…, { frames: count, layer: false })`),
  puis `startMotions` du Début à l'image `Début + count − 1`. Côté web, `evolvePlan` / `evolveWords` (`motion/start.ts`)
  disent les images couvertes, ajoutées, et si les images existantes gardent une autre durée ; la fenêtre garde la
  durée, l'unité et le rythme écrits la fois d'avant (son état, la fenêtre restant montée ; 1 s à 10 images/s la
  première fois) ; l'éditeur saute à la Fin, les calques choisis.
- `addMotionFrames(view, after, count, ms, profile)` : « Ajouter des images », proposé quand une sélection de la frise
  couvre **moins de 3 images** : la durée et les images par seconde de la même fenêtre, insérées après le Début (les
  cellules des calques animés liées à celle du Début), la Fin sur la dernière ; refusé au-delà des limites de la frise
  (la fenêtre dit combien tiennent) ; « Garder ces images » passe outre.
- `setPassage(view, id, k, { ease?, spin?, turns?, mode? })` : les options d'un passage (le bandeau, le menu d'un ◆) —
  le sens, les tours et le mode du texte de ce passage ; l'amorti, celui de **toute l'évolution**, écrit sur chaque
  étape (décision 37). Les étapes ajoutées (`putStep`, `chainMotion`, Aller-retour) prennent l'amorti de l'évolution ;
  `chainMotion(view, id, count, profile)` n'en reçoit plus.
- `moveStep(view, id, k, frame)` : glisser un ◆ ; l'état suit ; borné strictement entre les étapes voisines.
- `removeStep(view, id, k)` : « Supprimer l'étape » : l'étape k disparaît, le passage d'avant va jusqu'à l'étape
  suivante en gardant son sens et ses tours (ceux du passage supprimé s'en vont), l'évolution son amorti ; supprimer le Début ou la
  Fin fait de la voisine le Début ou la Fin (le reflet du Début est réécrit par `withMotion`) ; la plage du calque ne
  change pas (il reste visible comme avant, décision 27) ; 2 étapes au moins, calque verrouillé : rien.
- `stopMotion(view, id, index)` : « Retirer l'évolution (garder l'état de cette image) » : le calque prend
  `layerAt(index)`, `motion: null` ; sa plage reste (visible sur toutes les images que l'évolution couvrait).

#### 6.2 Modifier une étape : la matérialisation (aucune opération réécrite)

L'éditeur montre et modifie une **vue de l'image** : `frameView(view, index)` = la vue du niveau où chaque calque qui
évolue est **matérialisé** à cette image (ses champs évolutifs = `layerAt`, son `motion` gardé, même objet). Les outils
travaillent dessus comme aujourd'hui (le calque qu'ils voient est celui que Fabric montre) ; le résultat repasse par
`settleFrameEdit(view, result, ctx)` (pur, testé) avant d'entrer dans le document, à **toute** image d'un niveau où
un calque évolue. Le modèle y retrouve lui-même la vue de l'image (`frameView(view, ctx.index)`, même mesure) :
l'identité de cette vue est un mémo — sur le Début et avant lui, le calque est lui-même, et la vue peut être le niveau
lui-même —, jamais le signe que rien n'évolue ; un appelant ne compare donc jamais la vue de l'image au niveau pour
décider de régler ou non (le Début est une étape : une modification y va à cette étape ; avant lui, elle pose un
nouveau Début, décision 31). Un niveau où rien n'évolue prend le résultat tel quel :

- un calque matérialisé **inchangé** redevient le calque du document ;
- un calque dont le **`motion` a changé** (une opération du mouvement, un remodelage de la frise) est pris tel quel,
  son reflet du Début refait (`withMotion`) ;
- sinon, ses **champs non évolutifs** changés (masque, effets, traits, cellules, nom, verrou…) vont au calque, à toute
  image ; ses **champs évolutifs** changés vont : sur une **étape**, à cette étape (portée Image ou Sélection) ou à
  **toutes** (portée Toutes : position, échelle et rotation comme le mouvement entier, toute autre propriété prend la
  nouvelle valeur à chaque étape — choix par défaut 15 ; sur une autre image aussi : § 5.2) ; sur une **autre
  image**, à une **étape posée** sur cette image (§ 5.2 ; 8 étapes déjà : le refus `steps`). `ctx` : l'image, la
  portée (« Déplacer toute l'évolution » : Toutes), l'angle cumulé du geste (`turned`, § 5.1). Avec **plusieurs
  calques choisis**, chacun est réglé ainsi, indépendamment : un geste sur leur groupe pose ou modifie l'étape de
  chacun, un seul pas d'annulation.

Rejeté : une version « à étape » de chaque opération ; un mode d'édition d'étape séparé (le piège du « quelle étape je
modifie ? »).

#### 6.3 Quand la frise change (`reshape`)

`reshape` (toutes les actions de la frise passent par lui) suit aussi les étapes : une étape dont l'image part
**glisse vers l'intérieur** de l'évolution (la règle des bornes de plage), sur l'image restante la plus proche du côté
de sa voisine — la première après elle pour le Début et une étape du milieu, la dernière avant elle pour la Fin —, sans
atteindre l'image de cette voisine ; aucune : elle part (avec son état) ; une évolution réduite à une étape s'arrête (le
calque garde cet état). Quand l'ordre de deux étapes consécutives s'inverse (**Inverser**), elles sont rangées de nouveau
et le passage garde ses options, son sens **retourné** ; une évolution dont le Début vient alors après la Fin a son
amorti **en miroir** (Accélère ↔ Ralentit ; les autres inchangés) : l'évolution entière inversée se joue exactement à
l'envers ; deux étapes devenues voisines sans l'avoir été gardent les options de la première. **Dupliquer**
et **Ajouter une image** : les copies entre deux étapes s'interpolent, après la Fin elles tiennent la Fin.
**Aller-retour** : les copies reçoivent l'état qu'avait leur original — une étape à la copie de chaque image d'étape de
la sélection et à la dernière copie (son état calculé), passages au sens retourné — quand la sélection contient une
étape ; l'évolution garde son amorti, sur sa nouvelle durée (entre les étapes, les copies suivent cette courbe) ;
au-delà de 8 étapes, l'action est refusée (`steps`, « 8 étapes au plus »).

### 7. Les opérations de la composition (`ops/comp.ts`)

- `compose(view, ids, level, profile)` — « Animer ce calque » (un calque), « Animer ensemble » (plusieurs, **mêmes
  plages exigées** comme Mixer) : refusé sans `comp` au profil, sur un calque verrouillé, au-delà de la profondeur (le
  niveau plus la profondeur des compositions choisies, plus un, au-delà de `comp.depth`), au-delà des 40 calques, et
  sur une toile plus grande que le côté d'une animation (l'éditeur propose « Réduire à 800 px », comme « Animer »).
  La composition naît à la place du plus haut des calques choisis, ceux-ci dedans dans leur ordre, **entiers**
  (transformation, opacité, masque, effets, évolution) ; elle-même **neutre** (`t` neutre, opacité 1, ni masque ni
  effet, sans évolution), avec **leur plage**, « En boucle », le nom du calque (plusieurs : « Composition 1 »…). **Sa
  frise** : une copie des images de cette plage (toute la frise sans plage ; mêmes durées, **nouveaux `id`**) ; dans un
  niveau fixe, une image de 100 ms. Les calques dedans sont **recalés** sur les nouveaux `id` (cellules, étapes ; leur
  plage devient `null`, celle de la composition la remplace ; une étape hors de la plage est remplacée par une étape à
  la borne, à l'état calculé là). Rien ne bouge à l'écran (testé au pixel), sauf pour un calque dont la plage coupe
  l'évolution avec un amorti non linéaire (Douce, le défaut) : « un amorti sur la partie gardée » (un seul amorti pour
  toute l'évolution, décision 37) fait bouger légèrement les images du milieu ; c'est exact aux bornes et avec
  « Régulière » (décision 44).
- `rekeyLevel` : une copie indépendante d'une composition (**Dupliquer**) : nouveaux `id` de calques et d'images dans
  tout son sous-arbre, cellules, plages et étapes recalées ; les tampons restent partagés (gardés une fois).
- `setPlayback(view, id, 'loop' | 'once')`.
- `fitParentTimeline(doc, path)` — en **remontant** d'une composition (« ✓ Appliquer », Échap, un maillon du fil) :
  si son parent est fixe ou n'a qu'une image et que sa frise en a plusieurs, la frise du parent devient une copie de
  ses durées (nouveaux `id` ; un projet fixe devient animé ; les cellules du parent liées à toutes les nouvelles
  images, les plages sur l'unique image étendues à toute la frise), **un pas** fait au niveau du parent ; sinon rien.
  (Choix par défaut 6 ; `DESIGN.md` § 2.3 le faisait au « Rendre ».)
- Supprimer une composition supprime son sous-arbre ; ses tampons partent s'ils ne servent plus (sur l'arbre).
- Rejeté : une composition qui garde des `id` d'image du parent (invariant 1) ; un choix « laisser les attributs
  dehors » (le piège n° 1 d'After Effects) ; « Défaire la composition » (plus tard).

### 8. Mixer ce qui varie dans le temps (décision 2)

`planMix` rend un nouveau plan, **`bake`**, quand un calque choisi **varie dans le temps** à ce niveau (une composition
dans un niveau animé, un calque qui évolue, un calque animé) — là où il refusait (`frames`). En deux temps, comme
`cellsToFlatten` / `applyFlatten` : le modèle dit quoi rendre, le web le rend, le modèle le prend.

```ts
// packages/draw/src/mix/bake.ts
interface BakePlan {
  box: Rect;                                       // integer pixels of the level's plane: the union, over its frames,
                                                   // of the sources' boxes (a comp: its content through its matrix)
  groups: { frames: Id[]; recipe: FrameRecipe }[]; // the level's frames whose sources render the same picture (their
                                                   // recipes made of the same objects: layerAt and compFrameAt memos),
                                                   // the sources' steps only; a frame where none shows: no group
  span: FrameSpan | null;                          // the hull of the sources' spans (null if one is null)
  name: string; index: number;                     // the result's name and place (the top source's)
}
planBake(view, ids, profile, o): BakePlan | { kind: 'refused'; reason: MixReason };
applyBake(view, plan, pictures: RenderedAsset[] /* one per group, same order */): DrawDocument;
// a `frames` layer w × h = box, centred on it, unrotated, source null, one `flat` cell per group shared by its
// frames, its span the hull; the sources removed (the count goes down); nothing moves (tested at the pixel)
planFreeze(view, compId, profile, o): BakePlan;   // « Figer en images »: the same, one input, in the comp's plane
applyFreeze(view, plan, pictures): DrawDocument;  // the comp becomes a `frames` layer that KEEPS its t, opacity, mask,
// effects, span and evolution — its local origin moved to the box centre (`shiftOrigin`: t and every step's t moved
// through the layer's matrix, the mask moved back) — its cells keyed by the PARENT's frames (one per distinct inner
// frame shown); in a still level, an `image` layer of its first frame
```

- **Les plages** peuvent différer (le résultat cuit les montre image par image) ; les sources cachées restent à part ;
  un calque verrouillé est refusé.
- **Le poids** : la confirmation dit une **estimation** (deux ou trois images rendues, leur moyenne fois le nombre
  d'images distinctes) et le refus « Ce projet dépasse 40 Mo. » d'avance ; le poids exact est revérifié une fois tout
  rendu, avant d'entrer dans le projet. La confirmation : « Mixer en une animation ? Les compositions mixées ne pourront
  plus être rouvertes : leurs images seront figées (24 images, ≈ 6,2 Mo). » (« Mixer » / « Annuler » ; un Annuler
  ensuite reste possible).
- **Dans un niveau fixe**, une composition est une image (sa première) : le mixage d'aujourd'hui, en image.
- **« Mixer dans l'animation »** : d'un calque qui évolue, un tampon de son état calculé dans chaque image visée (un
  tampon par état distinct, `motion: null`, aucun pixel) ; d'une composition, les cellules visées **aplaties** avec
  son image (deux temps, comme l'aplatissement). Les images visées : celles de la portée ; pour un calque qui évolue,
  **toutes celles où il se montre** (sa plage), quelle que soit la portée (décision 38, validée : une seule règle,
  `mixFrames` et `EVOLUTION_WHOLE` dans `anim/layer-frames.ts` côté web ; « Aussi sur » n'est alors pas proposé).
- **« Mixer » d'un calque qui évolue** (décision 38) : `planBake` sur la vue du niveau (jamais la vue de l'image, qui
  montre le calque figé dans son état courant) ; chaque image rend l'état du calque sur cette image, le résultat est un
  calque animé sans évolution. La confirmation le dit (« L'évolution sera gardée, figée image par image : elle ne se
  modifiera plus comme une évolution. », `bakeText`).
- Rejeté : refuser le mixage d'une composition (« Figez d'abord ») — l'utilisateur le veut pour dépasser les limites.

### 9. Les limites et le poids sur l'arbre

| Limite | Où | Refus |
|---|---|---|
| 10 calques **par niveau** (`limits.layers`) | `addLayer` et ses pareils, dans la vue du niveau | `layers` (« 10 calques au plus (10/10) ») |
| 40 calques **dans le projet** (`limits.allLayers`) : chaque calque de l'arbre, une composition comprise ; pas les tampons | `withinLevel`, après chaque opération ; `compose` | `allLayers` (« 40 calques au plus dans le projet (40/40) ») |
| Profondeur 3 (`comp.depth`) | `compose` | `depth` (« 3 niveaux de composition au plus ») |
| 150 images, 20 s, 800 px | chaque frise (projet, chaque composition) ; la toile est commune | `frames`, `duration`, `side` |
| 2 à 8 étapes | `startMotion`, Aller-retour | `steps` |
| 40 Mo | `projectBytes` : le JSON de l'arbre et ses blobs | `bytes` |
| 40 Mpx décodés | l'admission d'un import d'animation, inchangée, où qu'il entre | la fenêtre de réduction |

Mixer **réduit** le compte (plusieurs calques, compositions comprises, deviennent un). Le message des limites propose
« Mixer… » comme aujourd'hui. `Refusal` gagne `allLayers`, `depth`, `steps` et `comp` (un profil sans
composition).

### 10. Une seule histoire, des pas qui savent leur niveau

```ts
// packages/draw/src/history.ts (v2)
interface Snapshot { doc: DrawDocument; level: LevelPath } // `level`: where the step that made `doc` was done
interface DrawHistory { past: Snapshot[]; present: Snapshot; future: Snapshot[]; gesture: string | null; limits }
push(h, doc, level, gesture?);  undo(h);  redo(h);
```

Un instantané est le document entier (partage de structure : une modification dans une composition ne copie que le
chemin jusqu'à elle). **Entrer et sortir ne sont pas des pas** (`fitParentTimeline` en est un, quand il change
quelque chose). **Annuler** défait le pas du présent et emmène l'éditeur à **son niveau** (`deepestLevel` dans le
document rendu : une composition qui n'existe plus → le niveau au-dessus) ; **Rétablir** emmène au niveau du pas
rétabli. « Annuler annule la dernière chose, où qu'elle soit ». Les 10 pas gardés gardent leur niveau (§ 2). Les
props de l'éditeur suivent : `past?: readonly Snapshot[]`, `onChange(doc, blobs, past: readonly Snapshot[])`. Rejeté :
une histoire par niveau (Annuler qui ne fait rien de visible, des pas perdus en sortant).

### 11. L'éditeur

**Le magasin** (`store/store.ts`) gagne :

```ts
level: LevelPath;                              // the open composition ([]: the project)
levels: ReadonlyMap<string, LevelMemory>;      // per path: its current frame, frameKeys, selection, scope — restored
                                               // when coming back; `frame`, `frameKeys`, `selection`, `scope` at the
                                               // top of the store are the open level's
scope: 'frame' | 'selection' | 'all';          // the strip's scope (§ 12), 'selection' at each opening and per level
reapply: Reapply | null;                       // « Aussi sur » (§ 12)
rest: 'dim' | 'hidden';                        // « Voir le reste » (choix par défaut 9)
lastEase: Ease;                                // the next evolution's ease
wholeMotion: boolean;                          // « Déplacer toute l'évolution » on, for the next gesture
```

- `useDoc()` rend la **vue du niveau** ouvert (mémoïsée) ; `useFrameDoc()` sa vue de l'image courante (§ 6.2) : ce
  que les outils, la liste des calques et le moteur lisent ; `useRootDoc()` le document entier (le fil, l'export).
  Toute lecture de `history.present` dans l'éditeur passe par ces trois-là. `apply(next, o)` reçoit un résultat bâti
  sur la vue de l'image (ou du niveau), le passe par `settleFrameEdit` puis `withinLevel`, et pousse **un** pas avec le
  niveau ; un refus (`OpResult`) s'affiche comme aujourd'hui.
- **« Déplacer toute l'évolution »** (`motion/whole.ts`, l'entrée du « ⋯ » d'un calque qui évolue — ou de plusieurs
  choisis dont l'un évolue —, section Animation, grisée « Calque verrouillé ») : prend Sélection, choisit les calques
  et met `wholeMotion` ; tant qu'il est là, `frameEditOf` donne la portée **Toutes** au réglage de l'image (§ 5.2,
  § 6.2) et la barre d'options de Sélection dit « Toute l'évolution » avec un ✕. Il prend fin avec le **geste** (un
  `apply` hors d'un geste de plusieurs pas ; les flèches : au relâché de la touche, `endGesture`), à **Échap** (avant
  ses autres rôles), au ✕, et quand le choix des calques, l'image, le niveau ou l'outil changent.
- **Entrer** (`levels/enter.ts`) : « Ouvrir la composition », double-clic sur elle (toile ou ligne), « Animer ce
  calque » (qui crée puis entre) ; l'image courante de la composition est celle qu'elle montre à l'image courante du
  parent ; aucun calque choisi. **Sortir** : « ✓ Appliquer », Échap (quand il n'a rien d'autre à faire), un maillon du
  fil ; `fitParentTimeline` à chaque niveau quitté. Annuler et Rétablir changent de niveau seuls (§ 10).
- **Le moteur** monte les calques **du niveau** (la vue de l'image) comme aujourd'hui ceux du document, et le **reste**
  (`engine.rest({ under, over, hidden })`) : deux images rendues (le reste de l'arbre sous et sur la composition
  ouverte, à l'image du parent où l'on était en entrant — qui suit la première image du parent montrant l'image
  courante de la composition), dans le plan du niveau (par l'inverse des matrices des compositions), **à 30 %**, non
  choisissables ; un **liseré d'accent** autour de la planche. « Voir le reste » : estompé ou caché. Le niveau est
  modifié dans **son** plan (la toile, droite) ; une composition qu'on a tournée dans son parent montre le reste tourné
  autour.
- **Dans un niveau, une composition** est **un objet image** de Fabric (comme une cellule) : son image à l'image
  interne qu'elle montre, rendue à l'échelle de la vue (le cache, § 13), choisissable, transformable, son évolution
  comprise.
- **Le fil d'Ariane** (`levels/LevelBar.tsx`, la pièce `Breadcrumb` de `design/`) prend la place du titre, en haut à
  gauche : « ‹ Projet › Personnage › Bouche » et le bouton principal **« ✓ Appliquer »** (infobulle « Appliquer à
  <parent> (Échap) », `<parent>` étant « Projet » ou le nom de la composition parente) ; à 360 px : « ‹ Bouche » et des
  points de niveau (●●○), « ✓ Appliquer » gardé. Un échec d'enregistrement de l'hôte (son état urgent) reste montré.
- **La ligne d'une composition** : l'icône composition, son détail (« 12 images · ↻ » ou « · 1× »), le badge ↻ / 1×
  qui bascule la lecture (un pas), sa barre de plage avec les **crans** de chaque tour, une zone hachurée après sa fin
  (« Une fois »), « coupée », « 3 images sautées ». **Son menu** : Ouvrir la composition, « En boucle » / « Une fois
  (puis la dernière image) », Figer en images, Faire évoluer, puis les entrées de tout calque (Mixer, Dupliquer,
  Monter, Descendre, Renommer, Supprimer). En tête du menu d'un autre calque : « **Animer ce calque** » (plusieurs
  choisis : « Animer ensemble »), grisé avec sa raison au dernier niveau ; puis « **Faire évoluer** » (un calque ou un
  groupe : décision 29) ; « **Supprimer l'étape** » et « **Retirer l'évolution** » quand un des calques choisis
  évolue (`motion/MotionMenuItems.tsx`, `motion/menu.ts` : l'étape que chaque calque a sur l'image courante, l'état
  de l'image courante, un seul pas pour tous les calques ; grisées avec leur raison : « Aucune étape sur cette
  image », « Une évolution garde 2 étapes — Retirer l'évolution », « Calque verrouillé » ; le menu du ◆ les propose
  aussi, le ✕ du bandeau fait « Retirer l'évolution »).
- **L'évolution** (`editor/motion/`) : quand le calque choisi évolue, un **bandeau** de verre au-dessus de la planche,
  « ◆ Début | Fin ◆ · Douce ▾ · ✕ » : Début et Fin amènent la tête de lecture sur l'étape et sont enfoncés quand on y
  est. Plus de deux étapes (décision 36) : **deux boutons**, et entre eux le **nom de l'étape** (« 2 » jusqu'à quatre
  étapes, rien sur un bout, « Étape 2/5 » au-delà, « Étapes 2–3/5 » entre deux) **seulement quand le bandeau a la
  place de le tenir sur une ligne** ; rien n'y passe jamais à la ligne. Le bandeau renonce dans cet ordre : d'abord au
  nom, puis à ses mots (compact, comme à 360 px et dans un panneau bas, où le nom n'est jamais). La règle est une mesure
  (`motion/oneRow.ts`) et non une requête de conteneur : la largeur du bandeau dépend de son contenu (cinq étapes,
  le mode d'un texte, « Formes trop différentes : fondu »), qu'une largeur fixe de conteneur ne peut pas garantir ; le
  nom reste dans le bandeau plein, hors du flux et invisible quand il n'a pas la place (`motion.css`), si bien que les
  deux largeurs — avec et sans lui — se lisent sur le bandeau tel qu'il est, et les observateurs posent `data-name`
  avant qu'il soit peint, sans rendu ; le compact est rendu aussitôt (`flushSync`). Le nom est aussi la description du
  groupe « Étapes » (`aria-description`), lu par un lecteur d'écran même caché. À gauche « ◆ Début » quand l'étape
  d'avant est le Début (enfoncé sur lui), sinon « ‹ Précédent » ; à droite « Fin ◆ » ou « Suivant › » ; entre deux
  étapes, rien d'enfoncé ; un
  appui de plus de 2 s (`useLongPress` de `design/`) ou Maj + Entrée / Maj + Espace va au bout ; le libellé vient d'une
  fonction pure (`motion/model.ts`, `stepNav`). « ▾ » ouvre l'**amorti de toute l'évolution** (six, chacun sa petite
  courbe dessinée, `EaseCurve`), puis les options du **passage où l'on est** (sur une étape : celui qui en part, sur
  la dernière : celui qui y arrive) : « **Sens** : horaire | antihoraire », « **Tours** », et pour un texte
  « **Texte** : Automatique (Compteur) ▾ » ; le ✕ retire l'évolution en gardant l'état
  de l'image (infobulle). À 360 px et dans un panneau bas, le bandeau se centre et l'amorti n'y montre que sa courbe.
  Compact, le mode d'un texte n'est plus sur la ligne (décision 41) : `Banner.tsx` donne le mode à `PassageMenu`, dont
  le menu le montre en dernière section « Texte » (`TextItems`, les mêmes entrées que « Texte ▾ » en grand), coché,
  joignable aux flèches ; l'infobulle du « ▾ » compact dit « Amorti : Douce · Texte : Fondu ». Le bandeau plein
  le porte sur sa ligne, et sa mesure (`oneRow.ts`) le compte : trop large avec lui, il passe compact. Ainsi le bandeau
  compact le plus large (trois étapes, sur celle du milieu : « ◆ Début | Fin ◆ », la courbe, « + », ✕, environ
  275 px) tient dans la place qu'un panneau de 360 px, le plus étroit, lui laisse (300 px) : `flex-wrap` n'y sert
  jamais. Le menu « ▾ » est borné à la hauteur de l'éditeur sous le bandeau (`100cqh`, `ScrollArea`). Sur
  une étape : un liseré d'accent, l'**autre étape en fantôme** à 30 % (la pelure réutilisée), la **trajectoire** du
  centre (un point par image : l'espacement montre l'amorti) et l'**arc de rotation** (§ 5.1) — par `Preview.motion`,
  ses couleurs lues dans les jetons. Sur une autre image, rien de cela ; une modification y pose une étape (§ 5.2),
  que le bandeau montre aussitôt. « Faire évoluer » est aussi un bouton de la
  barre d'options de Sélection quand la frise est là. « Ajouter des images » : une petite fenêtre (durée, « 10 / 15 /
  25 images par seconde », « Ajouter », « Garder ces images »).
- **Les ◆** sur la barre de plage d'un calque qui évolue : un clic va à l'étape, un clic sur l'étape où l'on est ouvre
  ses options, glisser la déplace (`moveStep`, un pas) ; une ligne pleine entre eux.
- **Échap** : comme aujourd'hui (fermer un menu, quitter un geste, désélectionner) ; sans rien de cela, il remonte d'un
  niveau. Double-clic sur une composition : l'ouvrir.

### 12. La frise simplifiée

- **La portée** (`scope`) : `scopeFrames(view, scope, frame, frameKeys)` — Image : l'image courante ; Sélection : la
  sélection (une seule image : la courante) ; Toutes : toute la frise. Tout ce qui agissait sur la sélection agit sur la
  portée : le pinceau et la gomme sur le calque animé (tampons), « Mixer dans l'animation », Durée…, Supprimer,
  Dupliquer, Garder seulement, Inverser, Aller-retour, Une image sur deux ; et une modification d'un calque qui évolue
  (§ 6.2). Une propriété d'un calque **fixe** n'a pas de portée. Un `Segmented` de verre « Image | Sélection | Toutes »
  à droite des miniatures ; **étroit** (< 480 px) ou **replié**, en tête du « ⋯ » (« Appliquer à : Image | Sélection |
  Toutes ») et un petit badge dans la frise quand elle n'est pas Sélection. Elle revient à Sélection à chaque ouverture
  du projet ; chaque niveau a la sienne. « Tout » quitte le menu.
- **« Aussi sur »** (`reapply`) : après une action à portée (un tampon de pinceau ou de gomme, « Mixer dans
  l'animation », Durée…) faite sur **moins** d'images que la sélection ou que toute la frise, une pastille dans la
  frise : « Aussi sur : la sélection (8 → 20) · toutes · ✕ » (à 360 px : « 8 → 20 · toutes · ✕ ») ; chaque bouton refait
  **la même action** sur les images qui manquent (le même tampon ajouté aux autres cellules, aucune copie ; la même
  durée), **un pas** chacun ; les images touchées sont cerclées un instant et « 13 images » est dit. Elle reste jusqu'à
  l'action suivante (ou un changement de niveau). `Reapply = { kind: 'stamp'; layer; stamps: Id[]; frames } | { kind:
  'delay'; ms; frames }`.
- **Le « ⋯ » raccourci** : Ajouter une image, Dupliquer…, Supprimer…, Durée…, puis un groupe titré « **Ordre** »
  (Inverser, Aller-retour, Une image sur deux) dans le même menu (pas de sous-menu latéral à 360 px), puis Garder
  seulement… ; ses libellés disent la portée (« Supprimer les images 8 → 20 »).
- **La plage d'un calque** : ses deux poignées (glisser, ← → au clavier), et dans son menu une ligne « **Visible** :
  sur la sélection | sur toutes » (deux boutons : la plage de la sélection, ou toute la frise) à la place de « Visible
  sur la sélection ». Pas de sélection discontinue.

### 13. La lecture et les caches

- **Les images de composition** (`fabric/comps.ts`, `CompCache`) : une image par (composition — l'objet, donc sa
  version —, image interne, échelle par puissance de 2), rendue **à l'échelle finale** (matrice concaténée, jamais une
  image de la toile agrandie : pas de flou), non coupée à la toile ; un masque, un effet ou une opacité < 1 sur la
  composition imposent une image intermédiaire (couvrant son contenu, pas la toile), comme pour une cellule. **LRU
  borné en pixels** (≈ 32 Mpx au départ, réglé par le banc), partagé par le moteur, le rendu et les miniatures, fermé
  avec l'éditeur ; à la lecture, chaque image distincte d'une composition n'est rendue qu'une fois par tour tant qu'elle
  tient dans le budget. Une composition plus longue que le budget n'y garde que ce qui tient, sans chasser à chaque
  image (pas de balayage cyclique qui vide le cache).
- **Les bandes statiques** : la lecture garde aujourd'hui les calques sous et sur le calque animé en deux images ; la
  recette est maintenant coupée en **bandes** de calques qui ne changent pas d'une image à l'autre (en cache) et en
  étapes qui varient (un calque qui évolue, une composition, une cellule), redessinées à chaque image.
- **Le banc** (`tests/e2e/bench/motion.mjs`, hors des suites, Chromium) : 800 × 800, 150 images de 100 ms, trois
  calques qui évoluent (une forme, un texte Compteur, un vecteur qui se déforme) et une composition vivante à la
  profondeur 3 (à chaque niveau un calque qui évolue et une encre) ; mesure le temps de rendu de chaque image pendant
  deux tours de lecture (médiane, p95), le WebP animé exporté, la mémoire du cache. Objectif : la lecture **tient le
  rythme de la frise** (p95 ≤ 100 ms) ; sinon les images suivantes sont rendues d'avance pendant la lecture. Les
  chiffres sont rapportés dans le journal de la tâche.

### 14. L'interface givrée et le ton du verre

**Les jetons** (`design/tokens/tokens.css`, `design/primitives/glass.css`) :

```css
:root {
  --glass-ink: var(--on-color);          /* the ink on the glass: text, icons, lines (dark tone) */
  --glass-opacity: 82%;                  /* hardened: was 72% (passes 4.5:1 on a white drawing) */
  --glass-opacity-strong: 88%;           /* the strip */
  --glass-muted: color-mix(in srgb, var(--glass-ink) 90%, transparent); /* --muted on the glass: was 86% */
  --glass-hover-share: 22%;
  --glass-blur: 12px;
  --glass-edge: color-mix(in srgb, var(--glass-ink) 16%, transparent);
  --glass-highlight: transparent;
  --frost-tint: #f7f7f9; --frost-ink: #16161a; --frost-muted: #3c3c46;          /* DESIGN.md § 5.2 */
  --frost-edge: rgb(0 0 0 / 0.14); --frost-highlight: rgb(255 255 255 / 0.6);
}
[data-glass='frost'] {
  --glass-tint: var(--frost-tint); --glass-ink: var(--frost-ink); --glass-muted: var(--frost-muted);
  --glass-opacity: 78%; --glass-opacity-strong: 90%; --glass-hover-share: 10%; --glass-blur: 16px;
  --glass-edge: var(--frost-edge); --glass-highlight: var(--frost-highlight);
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  :root, [data-glass] { --glass-opacity: 100%; --glass-opacity-strong: 100%; --glass-blur: 0px; }
}
```

- **Le ton se pose sur un ancêtre** (`[data-glass='frost']` sur la racine de l'éditeur, et sur la racine de ce qui en
  sort dans `<body>`) ; `.glass` et `.glass-tone` **lisent** ces jetons sans jamais les reposer (sinon ils écraseraient
  le ton hérité ; une propriété qui en mélange une autre se résout là où elle est posée : le ton givré redéfinit donc
  chacune) : `--text: var(--glass-ink)`, `--muted: var(--glass-muted)`,
  survol `color-mix(--glass-tint, --glass-ink var(--glass-hover-share))`, bordure intérieure `--glass-edge` et liseré
  haut `--glass-highlight`, `--shadow-pop`, `backdrop-filter: blur(var(--glass-blur)) saturate(1.4)` (aucun flou à
  0), `color-scheme` sombre ou clair selon le ton. L'outil actif reste l'accent plein et `--accent-text`.
- **`--glass-ink`** remplace `--on-color` partout où il veut dire « l'encre du verre » : `glass.css`, `button.css`
  (`.btn.ghost.glass`), et les feuilles du Dessin (`strip.css`, `layers.css`, `editor.css`, `draw-home.css` : le titre)
  — un audit de chaque lecture de `--on-color` sous le verre ; `--on-color` reste l'encre sur un fond coloré. Les deux
  règles relevées par la maquette lisent `--accent-text` sur un fond d'accent : `.btn.xs[aria-pressed='true']` et le
  bouton principal posé sur le verre.
- **Le ton suit ce qui sort de l'éditeur** : un contexte de la bibliothèque, `GlassTone` (`'dark' | 'frost'`), posé par
  l'éditeur à sa racine ; `Floating` (déjà au ton de son ancre), `Menu` et `Modal` en ton `glass` le lisent et posent
  `data-glass` sur leur racine. Les fenêtres et menus de l'éditeur (Aide, Durée…, les menus des calques, de la frise,
  du nuancier) prennent ainsi son ton ; la visionneuse, sans contexte, reste sombre.
- **Le bouton de thème** (`overlay/TopBar.tsx`), **à gauche d'Aide** : `IconButton` rond de verre, l'icône `glassTone`,
  une bascule d'un clic, l'infobulle « Interface sombre — passer à la givrée » (ou l'inverse). Les props de l'éditeur :
  `glass?: GlassTone` (absent : sombre) et `onGlassChange?(tone)` ; **sans rappel, pas de bouton** (l'hôte impose le
  ton). Le moteur relit ses couleurs dans les jetons au changement de ton (comme au changement de thème).
- **La préférence de l'appareil** : `Device.glass: 'dark' | 'frost'` (`lib/device.ts`, `'dark'` par défaut, une valeur
  inconnue ramenée au défaut) ; l'hôte Dessin (`draw/app/ProjectEditor.tsx`) la lit dans le magasin de l'application et
  la passe à l'éditeur avec `setDevice({ glass })`. Rejeté : la garder dans le projet (c'est l'appareil, pas le
  dessin) ; la mémoire de l'application (le `Device` est déjà la mémoire persistante d'un appareil et pourra servir à
  un réglage général) ; un réglage dans « ⋯ Plus d'outils » (la maquette ; l'utilisateur l'a voulu près d'Aide).
- **`?kit`** : une section « Verre : sombre et givré » — barre d'outils, bouton enfoncé, `Segmented`, menu ouvert,
  fenêtre, `Breadcrumb` — sur un fond clair, sombre et une photo, dans les deux tons.

### 15. Les barres d'options à 360 px (décision 6)

La cause : la valeur d'un `Slider` dans une barre d'options n'a pas de largeur réservée et la barre ne rétrécit pas
ses curseurs. La règle : la valeur d'un `Slider` réserve la largeur de sa **plus longue** valeur (bornes et unité) et
ne se coupe jamais ; dans une barre d'options, ce sont les **curseurs** qui rétrécissent (jusqu'à une largeur
minimale), puis les réglages secondaires passent derrière le « ⋯ » de la barre. Vérifié pour **chaque** outil à 360 px
et dans un panneau bas (une étape e2e mesure qu'aucun élément ne sort de sa barre).

### 16. Le profil

```ts
interface EditorLimits { /* … */ layers: number /* per level: 10 */; allLayers: number /* 40 */ }
interface AnimLimits { /* … */ evolution: boolean }       // « Faire évoluer » and its banner
interface EditorProfile { /* … */ comp: { depth: number } | null }   // null: no composition
// FULL_PROFILE: allLayers 40, animation.evolution true, comp { depth: 3 }
```

Le modèle lit et rend toujours `motion` et `comp` (un document ne dépend pas du profil) ; le profil n'éteint que les
**gestes** : sans `evolution`, ni « Faire évoluer » ni bandeau ni ◆ (un calque qui évolue joue, ses étapes ne se
modifient pas) ; sans `comp`, ni « Animer ce calque » ni ouverture (une composition joue comme un calque) ; l'Aide ne
montre que ce que le profil permet.

### 17. L'Aide

Deux sections nouvelles, avec des **exemples dessinés** comme les autres : « **Évolution** » (Faire évoluer, Début et
Fin, le bandeau, les six amortis et leurs courbes, le sens et les tours, ce qu'on peut faire entre deux étapes, les
modes du texte, la portée « Toutes ») et « **Composition** » (Animer ce calque, entrer, le reste estompé, « ✓
Appliquer », En boucle / Une fois, trois niveaux, 10 calques par niveau et 40 en tout, **Mixer des compositions : le
résultat ne se rouvre plus**, Figer en images, Annuler qui emmène au bon niveau) ; une ligne pour le bouton de thème ;
la frise (portée, « Aussi sur ») ; les raccourcis (Échap remonte, double-clic ouvre).

## Risks / Trade-offs

1. **La lecture** (calques qui évoluent hors des caches, compositions vivantes, 150 images) : bandes statiques, cache
   des images de composition, profondeur 3 et 40 calques ; le banc dès le jalon de la composition dans l'éditeur.
2. **Le magasin à plusieurs niveaux** (sélection, image, Annuler qui change de niveau) : la lentille côté modèle, un
   seul `level` côté web, l'histoire par niveau testée dans le modèle, des étapes e2e dédiées.
3. **La matérialisation** (`settleFrameEdit`) au cœur de toute modification : pure, testée pour chaque genre et chaque
   cas (étape, entre deux, hors étapes, portée Toutes, mouvement changé).
4. **Le morphing laid** : cas courant direct ; appariement testé sur les formes de base ; repli en fondu et une note.
5. **La migration** v1 → v2 et l'historique gardé : pure, idempotente, prouvée sur les fixtures de l'e2e.
6. **Le givré moins détaché d'un papier blanc** : bordure et ombre ; il reste un choix, sombre par défaut.
7. **360 px et panneau bas** (bandeau, portée, pastille, fil d'Ariane) : portée dans le « ⋯ », bandeau réduit, fil
   abrégé ; captures `-360` et `-low`.

## Migration Plan

- Documents : `upgradeDocument` à l'ouverture ; réécrits v2 à la sauvegarde suivante. Historique gardé : relu et migré
  pas à pas. IndexedDB inchangée.
- Code : `frameRecipe` garde sa signature (v1 → v2 sans changement pour les appelants) ; `RecipeStep` gagne `reveal`
  et l'étape `comp` (le rendu les traite) ; `DrawHistory` passe aux `Snapshot` (le magasin de l'éditeur, l'hôte et son
  stockage suivent) ; `planMix` gagne `bake` (le refus `frames` de Mixer disparaît) ; les lectures de `--on-color` sous
  le verre passent à `--glass-ink`.
- Aucune donnée serveur, aucun protocole.
