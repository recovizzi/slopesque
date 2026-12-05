// DOMPurify for an SVG file (openspec add-draw-app, « Importer, coller, déposer »; design.md § 14), loaded on demand,
// the first time an SVG comes: the file sanitised for SVG, parsed by the browser into an inert document (never shown):
// scripts, event handlers and references outside the file dropped. A URI attribute (`href`, `xlink:href`) keeps only
// what is no address elsewhere (`#gradient`) or an image of the file itself: `data:` in PNG, JPEG, WebP or GIF, in
// base64 — never `http:`, `javascript:` nor another `data:` (an SVG within an SVG, HTML). Nothing is ever fetched.

/** The root element of the sanitised file (null: no SVG in it). */
export type Sanitise = (text: string) => Element | null;

/** The images an SVG may carry in itself: the walk reads no other (svg-image.ts). */
export const DATA_IMAGE = /^data:image\/(?:png|jpeg|webp|gif);base64,/i;

/** The attributes DOMPurify lets through: no scheme (geometry included: it tests every attribute it doesn't know as
 *  safe against this), or an embedded picture's `data:`. */
export const SVG_URI = new RegExp(`^(?:(?!//)(?![a-z][a-z\\d+.-]*:)|${DATA_IMAGE.source.slice(1)})`, 'i');

/** A value as the browser reads a URL: its whitespace and control characters taken off (DOMPurify does the same). */
const stripped = (v: string) => [...v].filter(c => c.charCodeAt(0) > 32).join('');

/** The links of the file, by their attribute. */
const LINKS = new Set(['href', 'xlink:href']);

/** DOMPurify, loaded the first time. DOMPurify lets any `data:` through on an `<image>` whatever the pattern says (its
 *  own rule for the tags that show a picture): a hook holds every link to the pattern, so that an `image/svg+xml` or
 *  `text/html` `data:` goes too. */
export async function purify(): Promise<Sanitise> {
  const { default: DOMPurify } = await import('dompurify');
  const links = (_node: Element, data: { attrName: string; attrValue: string; keepAttr: boolean }) => {
    if (LINKS.has(data.attrName) && !SVG_URI.test(stripped(data.attrValue))) data.keepAttr = false;
  };
  return text => {
    DOMPurify.addHook('uponSanitizeAttribute', links);
    try {
      return (
        DOMPurify.sanitize(text, {
          USE_PROFILES: { svg: true, svgFilters: true },
          ALLOWED_URI_REGEXP: SVG_URI,
          RETURN_DOM: true,
        })?.querySelector('svg') ?? null
      );
    } finally {
      DOMPurify.removeHook('uponSanitizeAttribute', links);
    }
  };
}
