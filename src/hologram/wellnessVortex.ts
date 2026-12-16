/**
 * Wellness Orb intro: a vast silver-white accretion vortex spirals into a dark heart, and the
 * Wellness Orb is born at its centre. Shown on first launch and from the ⓘ on the orb.
 * Original scene: the vortex is a full-screen shader (flowing, streaky gas in a tilted disc,
 * a blazing inner ring, gold sparks and dark debris); the orb is the app's dotted sphere.
 *
 *   RN → web:  window.__WS_INTRO_INIT__ = { colors?: string[]; pcts?: number[] }  (before load)
 *   web → RN:  { type: 'ready' } · { type: 'formed' } (orb in place) · { type: 'done' }
 *   Preview:   window.wsIntro.renderAt(seconds) draws one exact frame (no clock).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

declare global {
  interface Window {
    __WS_INTRO_INIT__?: { colors?: string[]; pcts?: number[]; preview?: boolean };
    ReactNativeWebView?: { postMessage: (s: string) => void };
    wsIntro?: { renderAt: (t: number) => void; play: () => void };
  }
}

const post = (msg: object) => {
  try {
    window.ReactNativeWebView?.postMessage(JSON.stringify(msg));
  } catch {
    /* ignore */
  }
};

const INIT = window.__WS_INTRO_INIT__ ?? {};
const COLORS = (INIT.colors?.length === 8
  ? INIT.colors
  : ['#FF4D8D', '#F0A04A', '#A78BFA', '#FF5C4A', '#3DCCF5', '#FFFFFF', '#5B8CFF', '#A78BFA']
).map((c) => new THREE.Color(c));
const PCTS = INIT.pcts?.length === 8 ? INIT.pcts : [0.75, 0.6, 0.7, 0.85, 0.55, 0.65, 0.8, 0.6];

const DURATION = 12.5;
/** Orb fully formed at 10/10 (the explosion). */
const BOOM = 6.3;
/** Slices finish draining to the user's real scores. */
const FORMED = 9.8;
const OVERALL = (PCTS.reduce((a, b) => a + b, 0) / PCTS.length) * 10;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ── Renderer ─────────────────────────────────────────────────────────────────
const canvas = document.getElementById('intro') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: !!INIT.preview,
});
// Super HD: render at the phone's native sharpness (iPhone Pro = 3x).
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#000000');
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0, 10);

// ── The vortex (full-screen shader behind everything) ────────────────────────
const vortexMat = new THREE.ShaderMaterial({
  depthWrite: false,
  depthTest: false,
  uniforms: {
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uZoom: { value: 1 },
    uHole: { value: 0.2 },
    uBirth: { value: 0 },
    uBeat: { value: 0 },
    uRainbow: { value: 0 },
    uShock: { value: -1 },
    uTint: { value: COLORS.map((c) => new THREE.Vector3(c.r, c.g, c.b)) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    precision highp float;
    uniform float uTime; uniform float uAspect; uniform float uZoom; uniform float uHole; uniform float uBirth; uniform float uBeat; uniform float uRainbow; uniform float uShock;
    uniform vec3 uTint[8];
    varying vec2 vUv;

    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < 6; i++){ s += a * noise(p); p = m * p; a *= 0.5; } return s; }
    float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++){ s += a * n3(p); p = p * 2.03 + vec3(3.1, 1.7, 5.3); a *= 0.5; } return s; }
    // The orb's 8 colours as one smooth loop around the disc.
    vec3 palette(float f){
      f = fract(f) * 8.0;
      float fi = floor(f); float fr = f - fi; fr = fr * fr * (3.0 - 2.0 * fr);
      vec3 a = uTint[0]; vec3 b = uTint[1];
      for (int i = 0; i < 8; i++) {
        if (float(i) == fi) { a = uTint[i]; b = uTint[i == 7 ? 0 : i + 1]; }
      }
      return mix(a, b, fr);
    }
    // Seamless swirl noise: the angle enters as a point on a circle (no wrap seam), stretched
    // so features run along the flow; radius is the fast axis.
    float swirl(float ang, float r, float aFreq, float rFreq, float seed){
      return fbm3(vec3(cos(ang) * aFreq, sin(ang) * aFreq, r * rFreq + seed)); }

    void main(){
      // Screen space, centred; portrait aware.
      vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0 * uZoom;
      uv.y -= 0.04;
      // The disc is tilted towards us: squash it vertically.
      vec2 d = vec2(uv.x, uv.y / 0.62);
      float r = length(d);
      float a = atan(d.y, d.x);

      float hole = uHole;
      // Keplerian swirl: inner gas races, outer gas drifts; log spiral gives the arms.
      float spin = (uTime + 4.0) * (0.32 / pow(max(r, 0.05), 0.9));
      float sa = a + spin + 1.6 * log(max(r, 0.01));
      // Streaky flow: noise stretched along the direction of motion, domain-warped.
      vec2 fp = vec2(cos(sa), sin(sa)) * r;
      // Turbulent warp of both angle and radius gives the wispy, chaotic flow.
      float wa = swirl(sa, r, 1.6, 3.0, 11.0) - 0.5;
      float wr = swirl(sa + 1.3, r, 2.2, 5.0, 23.0) - 0.5;
      float sa2 = sa + wa * 1.4;
      float r2 = r + wr * 0.12;
      float streak = swirl(sa2, r2, 2.4, 22.0, 0.0);
      float wisps = swirl(sa2 * 1.0 + wr, r2, 5.5, 55.0, 7.0);
      float gas = smoothstep(0.38, 0.78, streak) * 1.1 + smoothstep(0.5, 0.85, wisps) * 0.9;

      // Density: a blazing band just outside the hole, fading outwards into clouds.
      float inner = smoothstep(hole * 0.98, hole * 1.12, r);
      float band = exp(-pow((r - hole * 1.22) / (hole * 0.45), 2.0)) * (0.55 + 0.75 * gas);
      float outer = exp(-(r - hole) * 2.4) * 0.95;
      float clouds = smoothstep(1.75, 0.7, r) * smoothstep(hole * 1.2, hole * 3.0, r) * 0.45;
      float dens = inner * (band + outer * gas + clouds * gas * gas) * smoothstep(1.9, 0.9, r);

      // Silver-white gas with a faint warm cast; the core picks up the orb's colours.
      vec3 silver = mix(vec3(0.62, 0.64, 0.68), vec3(1.0, 0.98, 0.95), clamp(gas, 0.0, 1.0));
      float sector = mod(floor((a + 3.14159 + uTime * 0.22) / 6.28318 * 8.0), 8.0);
      vec3 tint = uTint[0];
      for (int i = 0; i < 8; i++) if (float(i) == sector) tint = uTint[i];
      float nearCore = exp(-pow((r - hole * 1.1) / (hole * 0.35), 2.0));
      vec3 col = silver * dens * 0.82;
      col = mix(col, col * mix(vec3(1.0), tint * 1.4 + 0.2, 0.55), nearCore * uBirth * (1.0 - uRainbow));
      // Rainbow: the gas takes on the orb's colours, flowing with the swirl. The brightest
      // streaks stay white-hot so it still reads as glowing gas.
      vec3 rb = palette((sa2 + wr * 0.6) / 6.28318 + uTime * 0.04);
      rb = mix(vec3(dot(rb, vec3(0.299, 0.587, 0.114))), rb, 1.35);
      float hot = smoothstep(0.75, 1.4, dens);
      vec3 rainbowCol = mix(rb * dens * 1.05, vec3(1.0, 0.97, 0.94) * dens * 0.9, hot * 0.6);
      col = mix(col, rainbowCol, uRainbow);

      // Photon ring: a thin circle (not squashed) hugging the hole, brightest of all.
      float rc = length(uv);
      float ring = exp(-pow((rc - hole * 1.06) / (hole * 0.045), 2.0)) * (1.3 + uBeat * 0.8);
      vec3 ringCol = mix(vec3(1.0, 0.97, 0.93), mix(vec3(1.0), palette(atan(uv.y, uv.x) / 6.28318 + uTime * 0.06), 0.55), uRainbow);
      col += ringCol * ring;

      // Explosion shockwave: a bright ring racing out through the gas, then fading.
      if (uShock >= 0.0) {
        float sr = hole * (1.05 + uShock * 3.2);
        float wave = exp(-pow((r - sr) / (0.05 + uShock * 0.12), 2.0)) * exp(-uShock * 1.6);
        col += mix(vec3(1.0), palette(a / 6.28318), 0.5) * wave * (1.2 + dens);
        col *= 1.0 + exp(-uShock * 4.0) * 0.6; // brief flash of the whole disc
      }
      // Gold sparks scattered through the outer clouds.
      vec2 g = fp * 38.0;
      float spark = step(0.9965, hash(floor(g))) * smoothstep(0.35, 0.0, length(fract(g) - 0.5));
      col += vec3(1.0, 0.72, 0.32) * spark * smoothstep(hole * 1.6, hole * 3.5, r) * smoothstep(3.0, 1.2, r) * 2.2;

      // Dark debris silhouettes drifting in the gas.
      float deb = smoothstep(0.74, 0.8, swirl(sa2, r2, 12.0, 40.0, 31.0)) * smoothstep(hole * 2.0, hole * 4.0, r);
      col *= 1.0 - deb * 0.85;

      // The event horizon: deep black.
      col *= smoothstep(hole * 0.96, hole * 1.02, rc);

      // Stars where there is no gas.
      vec2 sg = uv * 140.0;
      float star = step(0.995, hash(floor(sg))) * smoothstep(0.45, 0.0, length(fract(sg) - 0.5));
      col += vec3(0.85, 0.9, 1.0) * star * (1.0 - clamp(dens * 2.0, 0.0, 1.0)) * 0.9;

      // Fade in from darkness at the start.
      col *= smoothstep(0.0, 1.6, uTime);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const vortex = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vortexMat);
vortex.frustumCulled = false;
vortex.renderOrder = -10;
scene.add(vortex);

// ── The Wellness Orb, born in the dark centre ────────────────────────────────
// The orb has its own scene so it's drawn after the glow, crisp inside the black centre.
const orbScene = new THREE.Scene();
const orb = new THREE.Group();
orbScene.add(orb);
const orbMat = (() => {
  const n = 5200;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const lit = new Float32Array(n);
  const hgt = new Float32Array(n);
  const pct = new Float32Array(n);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = golden * i;
    const x = Math.cos(th) * rr;
    const z = Math.sin(th) * rr;
    pos.set([x, y, z], i * 3);
    let lon = Math.atan2(z, x);
    if (lon < 0) lon += Math.PI * 2;
    const s = Math.floor((lon / (Math.PI * 2)) * 8) % 8;
    lit[i] = (y + 1) / 2 <= PCTS[s] ? 1 : 0.2;
    hgt[i] = (y + 1) / 2;
    pct[i] = PCTS[s];
    const c = COLORS[s];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  geo.setAttribute('aH', new THREE.BufferAttribute(hgt, 1));
  geo.setAttribute('aPct', new THREE.BufferAttribute(pct, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: renderer.getPixelRatio() }, uBirth: { value: 0 }, uScale: { value: 1 }, uFill: { value: 1 }, uFlash: { value: 0 } },
    vertexShader: `
      uniform float uPx; uniform float uBirth; uniform float uScale; uniform float uFill; uniform float uFlash;
      attribute vec3 color; attribute float aLit; attribute float aH; attribute float aPct; varying vec3 vCol; varying float vA;
      void main(){
        // Dots stream out of the singularity to their place on the shell.
        // 10/10 first (every slice full), then each slice drains from the top to its score.
        float level = mix(aPct, 1.0, uFill);
        float on = smoothstep(level + 0.015, level - 0.015, aH);
        float litNow = mix(0.2, 1.0, on);
        float k = clamp(uBirth * 1.4 - fract(position.x * 7.0 + position.y * 3.0) * 0.4, 0.0, 1.0);
        k = k * k * (3.0 - 2.0 * k);
        vec3 p = position * uScale * k;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 n = normalize(normalMatrix * position);
        float facing = 0.3 + 0.7 * max(0.0, n.z);
        vCol = color * (0.2 + 0.8 * litNow) * facing * 1.35 * (1.0 + uFlash * 1.5);
        vA = (0.3 + 0.7 * litNow) * smoothstep(0.0, 0.2, k);
        gl_PointSize = (1.0 + 0.9 * litNow) * uPx * (20.0 / -mv.z) * (1.0 + uFlash * 0.6);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vCol; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r) * vA; gl_FragColor = vec4(vCol * a, a); }`,
  });
  orb.add(new THREE.Points(geo, mat));
  return mat;
})();
// A soft heart of light inside the orb.
function glowTexture(stops: [number, string][], size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, cl] of stops) grd.addColorStop(o, cl);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const core = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,225,250,0.7)'], [0.5, 'rgba(190,140,255,0.16)'], [1, 'rgba(0,0,0,0)']]),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  }),
);
orb.add(core);

// ── The 10/10 explosion: coloured sparks bursting out of the orb ──────────────
const SPARKS = 1800;
const sparkMat = (() => {
  const dir = new Float32Array(SPARKS * 3);
  const col = new Float32Array(SPARKS * 3);
  const spd = new Float32Array(SPARKS);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < SPARKS; i++) {
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const rr = Math.sqrt(1 - u * u);
    dir.set([Math.cos(th) * rr, u * 0.75, Math.sin(th) * rr], i * 3);
    const c = COLORS[Math.floor(rnd() * 8)].clone().lerp(new THREE.Color('#FFFFFF'), rnd() * 0.4);
    col.set([c.r, c.g, c.b], i * 3);
    spd[i] = 0.6 + rnd() * 1.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSpd', new THREE.BufferAttribute(spd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: -1 }, uR: { value: 1 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float uT; uniform float uR; uniform float uPx; attribute vec3 color; attribute float aSpd; varying vec3 vCol; varying float vA;
      void main(){ float t = max(uT, 0.0);
        float dist = uR * (0.9 + aSpd * (1.0 - exp(-t * 2.2)) * 3.2);
        vec4 mv = modelViewMatrix * vec4(position * dist, 1.0);
        vA = uT < 0.0 ? 0.0 : exp(-t * 1.5);
        vCol = color;
        gl_PointSize = uPx * (2.2 + aSpd) * (14.0 / -mv.z) * (1.0 + exp(-t * 3.0));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vCol; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r) * vA; gl_FragColor = vec4(vCol * a * 1.6, a); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  orbScene.add(pts);
  return mat;
})();

/** Big score label under the orb: "10/10" at the explosion, then the user's own score. */
function labelSprite(text: string, sub: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Soft dark backing so the score reads over bright gas.
  const bg = g.createRadialGradient(512, 200, 40, 512, 200, 470);
  bg.addColorStop(0, 'rgba(0,0,0,0.62)');
  bg.addColorStop(0.6, 'rgba(0,0,0,0.38)');
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg;
  g.beginPath();
  g.ellipse(512, 200, 470, 190, 0, 0, Math.PI * 2);
  g.fill();
  g.shadowColor = 'rgba(0,0,0,0.85)';
  g.shadowBlur = 28;
  g.fillStyle = '#FFFFFF';
  g.font = '800 190px -apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  g.fillText(text, 512, 160);
  g.shadowBlur = 14;
  g.font = '600 64px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText(sub, 512, 310);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
  sp.renderOrder = 20;
  orbScene.add(sp);
  return sp;
}
const labelFull = labelSprite('10/10', 'Your full potential');
const labelScore = labelSprite(`${OVERALL.toFixed(1)}/10`, 'Where you are today');

// ── Post ─────────────────────────────────────────────────────────────────────
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.18, 0.9);
composer.addPass(bloom);
// Re-black the event horizon after the glow (bloom would otherwise fog it grey).
const holeMask = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uAspect: { value: 1 }, uZoom: { value: 1 }, uHole: { value: 0.2 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAspect; uniform float uZoom; uniform float uHole; varying vec2 vUv;
    void main(){ vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0 * uZoom; uv.y -= 0.04;
      float rc = length(uv);
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb *= smoothstep(uHole * 0.9, uHole * 1.01, rc);
      gl_FragColor = c; }`,
});
composer.addPass(holeMask);
composer.addPass(new OutputPass());
const film = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime * 37.0) * 43758.5453); }
    void main(){ vec2 c = vUv - 0.5; float d = length(c);
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      col *= mix(1.0, 0.6, smoothstep(0.4, 0.9, d));
      col += (rnd(vUv * 900.0) - 0.5) * 0.03;
      gl_FragColor = vec4(col, 1.0); }`,
});
composer.addPass(film);

/** Hole radius in the shader's units (screen height = 2 at zoom 1). */
let holeR = 0.2;
function resize() {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  vortexMat.uniforms.uAspect.value = w / h;
  holeMask.uniforms.uAspect.value = w / h;
  // Hole about 62% of the screen width, like the reference framing.
  holeR = Math.min(0.46 * (w / h), 0.32);
}
window.addEventListener('resize', resize);
resize();

let boomSent = false;
let formedSent = false;
let doneSent = false;
function frame(t: number) {
  // Slow push-in throughout; the vortex keeps turning.
  const zoom = 1.55 - 0.55 * smooth(0, 8.5, t);
  const birth = smooth(2.6, BOOM, t);
  const beatPhase = (t * 1.05) % 1;
  const beat = Math.exp(-Math.pow((beatPhase - 0.1) / 0.06, 2)) * birth;
  vortexMat.uniforms.uTime.value = t;
  vortexMat.uniforms.uZoom.value = zoom;
  vortexMat.uniforms.uHole.value = holeR;
  vortexMat.uniforms.uBirth.value = birth;
  vortexMat.uniforms.uBeat.value = beat;
  vortexMat.uniforms.uRainbow.value = smooth(5.2, 9.0, t);
  const since = t - BOOM;
  vortexMat.uniforms.uShock.value = since >= 0 ? since : -1;
  // Full (10/10) until a moment after the explosion, then drain to real scores.
  const fill = 1 - smooth(BOOM + 1.6, FORMED, t);
  orbMat.uniforms.uFill.value = fill;
  const flash = since >= 0 ? Math.exp(-since * 3.5) : 0;
  orbMat.uniforms.uFlash.value = flash;
  sparkMat.uniforms.uT.value = since >= 0 ? since : -1;
  holeMask.uniforms.uZoom.value = zoom;
  holeMask.uniforms.uHole.value = holeR;

  // Size the orb to sit just inside the event horizon at the current zoom.
  const worldPerUnit = (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z) / 2; // world units per shader unit at zoom 1
  const orbR = (holeR * 0.9 * worldPerUnit) / zoom;
  orbMat.uniforms.uBirth.value = birth;
  orbMat.uniforms.uScale.value = orbR;
  orb.position.y = (0.04 * worldPerUnit) / zoom;
  orb.rotation.y = t * 0.25;
  orb.rotation.x = 0.28;
  core.scale.setScalar(orbR * 0.9 * (1 + beat * 0.12) * (1 + flash * 2.2));
  sparkMat.uniforms.uR.value = orbR;
  // Labels sit under the orb.
  const labelW = orbR * 2.6;
  for (const l of [labelFull, labelScore]) {
    l.scale.set(labelW, labelW * 0.375, 1);
    l.position.set(0, orb.position.y - orbR * 1.95, 0.5);
  }
  labelFull.material.opacity = smooth(BOOM, BOOM + 0.35, t) * (1 - smooth(BOOM + 1.8, BOOM + 2.4, t));
  labelScore.material.opacity = smooth(FORMED - 0.6, FORMED, t);
  (core.material as THREE.SpriteMaterial).opacity = Math.min(1, birth * 0.4 + flash * 0.8);

  bloom.strength = 0.45 + 0.1 * birth + flash * 0.9;
  film.uniforms.uTime.value = t;
  composer.render();
  // The orb goes on last, crisp inside the black centre.
  renderer.autoClear = false;
  renderer.setRenderTarget(null);
  renderer.clearDepth();
  renderer.render(orbScene, camera);
  renderer.autoClear = true;
  if (!boomSent && t >= BOOM) {
    boomSent = true;
    post({ type: 'boom' });
  }
  if (!formedSent && t >= FORMED) {
    formedSent = true;
    post({ type: 'formed' });
  }
  if (!doneSent && t >= DURATION) {
    doneSent = true;
    post({ type: 'done' });
  }
}

let start = 0;
let running = false;
const loop = (now: number) => {
  if (!running) return;
  frame((now - start) / 1000);
  requestAnimationFrame(loop); // keeps swirling until RN takes over
};
(window as any).wsIntroReady = Promise.resolve();
window.wsIntro = {
  renderAt: (t: number) => frame(t),
  play: () => {
    start = performance.now();
    running = true;
    requestAnimationFrame(loop);
  },
};
post({ type: 'ready' });
if (!INIT.preview) window.wsIntro.play();
