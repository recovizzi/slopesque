// Whether this browser can show the book in 3D (WebGL 2): otherwise the host shows the 2D reader (spec « Lecteur de
// secours sans WebGL »). Asked on an offscreen canvas: nothing is added to the page.
export function webgl2Available(): boolean {
  try {
    if (typeof OffscreenCanvas !== 'undefined') return !!new OffscreenCanvas(1, 1).getContext('webgl2');
    return false;
  } catch {
    return false;
  }
}
