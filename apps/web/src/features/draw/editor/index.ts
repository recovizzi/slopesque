// The drawing editor, a reusable component (openspec add-draw-app, design.md § 4): its host gives it a profile, a
// document and its blobs, and gets back the steps and a handle (types.ts).
export type * from './types';
export { DrawEditor } from './DrawEditor';
// what the host's own imports share with the editor's (the creation window: a picture, an SVG)
export { compressPicture, keptSide, type KeptPicture } from './import/picture';
export { addPicture } from './import/place';
export { addSvg } from './import/place-svg';
export { keepImages } from './import/svg-images';
export { layersNeeded, mixedSvg } from './import/svg-mix';
export { createFabric, type FabricKit } from './fabric';
export { measureText } from './fonts/measure';
export { ignoredLine, readSvg, type SvgDrawing } from './import/svg';
// an animated picture arriving (the creation window): read, admitted or reduced, placed (add-draw-app 4.5)
export { animatedSource, placeAnimation, readAnimation, type ReadAnimation } from './anim/animated';
export { admit, type Admitted, type ReductionAnswer, type Refused } from './anim/reduction';
export { ReduceWindow } from './anim/ReduceWindow';
