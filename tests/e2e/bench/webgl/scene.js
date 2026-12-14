// The scene of bench/book-webgl.mjs: what the book's reader would draw — a sheet curled by a vertex shader, four
// pictures of 2048 px (page faces and covers), and a bloom-like pass (the scene rendered to a target, blurred, added).
// It measures itself for `?ms=` milliseconds (frames per second, the frame times), then loses and restores its context
// (`WEBGL_lose_context`) and checks that it draws again; the result is `window.__result`, and posted to the parent
// when framed.
import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const MS = Number(params.get('ms') ?? 5000);
const BLOOM = params.get('bloom') !== '0';
const W = innerWidth;
const H = innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 20);
camera.position.set(0, 0, 3.2);

/** A 2048 px page face: a gradient, a title and lines of "text". */
function face(i) {
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d');
  g.fillStyle = `hsl(${i * 70} 40% 92%)`;
  g.fillRect(0, 0, 2048, 2048);
  g.fillStyle = `hsl(${i * 70} 50% 25%)`;
  g.font = '120px serif';
  g.fillText(`Page ${i + 1}`, 140, 220);
  for (let k = 0; k < 40; k++) g.fillRect(140, 320 + k * 42, 1000 + ((k * 137) % 800), 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const textures = [0, 1, 2, 3].map(face);

const curl = {
  uniforms: { t: { value: textures[0] }, turn: { value: 0 } },
  vertexShader: `
    uniform float turn; varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 p = position;
      float a = turn * 3.14159;
      float r = 0.35;
      float x = p.x + 0.7;
      float roll = max(0.0, x - (1.4 - turn * 1.4));
      float th = roll / r;
      p.x = (1.4 - turn * 1.4) - 0.7 + r * sin(th);
      p.z = r * (1.0 - cos(th));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D t; varying vec2 vUv;
    void main() { gl_FragColor = texture2D(t, vUv); }`,
};
const sheet = new THREE.Mesh(
  new THREE.PlaneGeometry(1.4, 1.4, 120, 4),
  new THREE.ShaderMaterial({ ...curl, side: THREE.DoubleSide }),
);
scene.add(sheet);
for (const [i, x] of [
  [1, -1.5],
  [2, 1.5],
  [3, 0],
]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: textures[i] }));
  m.position.set(x, 0, -0.3);
  scene.add(m);
}

// the bloom-like pass: the scene in a target, a 9-tap blur of it added over the scene
const target = new THREE.WebGLRenderTarget(W, H);
const quadScene = new THREE.Scene();
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
quadScene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: target.texture }, px: { value: new THREE.Vector2(2 / W, 2 / H) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main() {
          vec4 s = texture2D(t, vUv);
          vec4 b = vec4(0.0);
          for (int i = -4; i <= 4; i++) for (int j = -4; j <= 4; j++) b += texture2D(t, vUv + vec2(float(i), float(j)) * px);
          gl_FragColor = s + 0.25 * max(b / 81.0 - 0.5, 0.0);
        }`,
    }),
  ),
);

const draw = turn => {
  sheet.material.uniforms.turn.value = turn;
  if (!BLOOM) return renderer.render(scene, camera);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCam);
};

const frames = (ms, turn = t => (Math.sin(t / 700) + 1) / 2) =>
  new Promise(resolve => {
    const times = [];
    const t0 = performance.now();
    let last = t0;
    const tick = now => {
      times.push(now - last);
      last = now;
      draw(turn(now));
      if (now - t0 < ms) requestAnimationFrame(tick);
      else resolve(times.slice(1));
    };
    requestAnimationFrame(tick);
  });

const summary = times => {
  const v = [...times].sort((a, b) => a - b);
  return {
    fps: Math.round((times.length / times.reduce((a, b) => a + b, 0)) * 10000) / 10,
    medianMs: Math.round(v[Math.floor(v.length / 2)] * 10) / 10,
    p95Ms: Math.round(v[Math.floor(v.length * 0.95)] * 10) / 10,
  };
};

const gl = renderer.getContext();
const ext = gl.getExtension('WEBGL_debug_renderer_info');
const result = {
  version: gl.getParameter(gl.VERSION),
  renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
};
await frames(500);
result.run = summary(await frames(MS));
result.heapMB = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;

// context loss and restore
const lose = gl.getExtension('WEBGL_lose_context');
if (lose) {
  let lost = false;
  let restored = false;
  renderer.domElement.addEventListener('webglcontextlost', () => (lost = true));
  renderer.domElement.addEventListener('webglcontextrestored', () => (restored = true));
  const t0 = performance.now();
  lose.loseContext();
  await new Promise(r => setTimeout(r, 300));
  result.loss = { lost, contextLostFlag: renderer.getContext().isContextLost() };
  lose.restoreContext();
  for (let i = 0; i < 50 && !restored; i++) await new Promise(r => setTimeout(r, 100));
  result.loss.restored = restored;
  result.loss.restoreMs = Math.round(performance.now() - t0);
  if (restored) {
    result.afterRestore = summary(await frames(1500));
    const px = new Uint8Array(4);
    renderer.getContext().readPixels(W >> 1, H >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    result.loss.pixelAfter = [...px];
  }
} else result.loss = { error: 'no WEBGL_lose_context' };

window.__result = result;
if (parent !== window) parent.postMessage(result, '*');
