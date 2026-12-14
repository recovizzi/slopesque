// The picture of a rich layer (openspec add-book-app design.md § 5): the job queued and made on the studio's stage by
// our own serializer. Its entry: the studio mounts the stage, the page's host asks for pictures.
export { rasterQueue, type RasterJob, type RasterResult } from './queue';
export { RasterStage } from './RasterStage';
export type { FontSource } from './serialize';
