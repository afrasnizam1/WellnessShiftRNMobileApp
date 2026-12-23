/// <reference lib="dom" />
/**
 * Wellness sphere — the particle globe from wellnesshift.co.uk (public/health-3d.html),
 * ported for the in-app Body HUD WebView.
 *
 * Eight longitude segments — the same wellness categories as the home score
 * (physical, nutrition, mental, social, environment, fitness, sleep, mindfulness) —
 * fill bottom-to-top to that category's score, around a pulsing core with neural
 * sparks, two wireframe icosahedra, data arcs and dust.
 *
 * Bundled by `npm run bundle:sphere` into src/components/home/bodyHud/wellnessSphereHtml.ts.
 *
 * Bridge
 *   RN → web:  window.wsSphere.update({ pcts?, colors?, sel?, paused?, active? })
 *              window.wsSphere.fill(index, label?) — that segment fills to 100%, its dots lift off and
 *              spell the score (label, e.g. "4.0"), then fly back as the segment settles to its score
 *              update({ scoreLabel }) — a tap in the middle spells the overall score from every segment
 *   web → RN:  { type: 'ready' } | { type: 'pick', index } | { type: 'error', message }
 */
import * as THREE from 'three';

/** Visual style. 'aura' is the shipped look; the others are kept for comparison builds. */
declare const __LOOK__: string;
const LOOKS: Record<string, { dim: number; cage: number; aura: number; ring: number; size: number; dust: number }> = {
  current: { dim: 0, cage: 1, aura: 0, ring: 0, size: 1, dust: 1 },
  glow: { dim: 0.7, cage: 0.2, aura: 0.8, ring: 0, size: 1.3, dust: 0.6 },
  aura: { dim: 0.8, cage: 0, aura: 2.6, ring: 0, size: 1.6, dust: 0.3 },
  ring: { dim: 0.6, cage: 0, aura: 0.6, ring: 1, size: 1.3, dust: 0.5 },
};
const LOOK = LOOKS[typeof __LOOK__ === 'string' ? __LOOK__ : 'aura'] ?? LOOKS.aura;

/** One idle-loop fact: e.g. { icon: 'heart', label: '88', color: '#FF4D8D' }. */
export type SphereFact = { label: string; icon?: SphereIcon; color?: string; /** Live heart rate: the core beats at this pace. */ bpm?: number };
export type SphereIcon = 'heart' | 'steps' | 'moon' | 'flame' | 'drop' | 'bolt' | 'star' | 'target' | 'pin';

type SphereState = {
  pcts: number[];
  colors: string[];
  sel: number;
  paused: boolean;
  active: boolean;
  /** The Pulse: today's progress 0–1. Drives the core's glow and beat. */
  pulse: number;
  /** Overall wellness score as shown in the app (e.g. "5.3"). A tap in the middle spells it in dots. */
  scoreLabel?: string;
  /** Facts from the person's data the idle loop shows in dots: an icon + a short value. */
  facts?: SphereFact[];
  /** Live reading (e.g. heart rate during exercise). While set, the dots show only this, refreshed each cycle. */
  live?: SphereFact | null;
};

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (msg: string) => void };
    __WS_SPHERE_INIT__?: Partial<SphereState>;
    wsSphere?: { update: (patch: Partial<SphereState>) => void; replay: () => void; fill: (index: number, label?: string) => void; burst: () => void; explode: () => void };
  }
}

const post = (msg: Record<string, unknown>) => {
  try {
    window.ReactNativeWebView?.postMessage(JSON.stringify(msg));
  } catch {
    /* not inside RN (e.g. preview in a browser) */
  }
};

/* ---------- Shaders (verbatim from the website) ---------- */
const ORB_VS = [
  'attribute float aSector; attribute float aLat; attribute float aPhase;',
  'uniform float uPct[8]; uniform vec3 uCol[8]; uniform float uSel; uniform float uTime; uniform float uFill; uniform float uPR; uniform float uDim; uniform float uSize; uniform float uGlobe; uniform float uClear; uniform vec2 uClearR;',
  'varying vec3 vC; varying float vA;',
  'void main(){',
  ' float pct = 0.0; vec3 col = vec3(1.0);',
  ' for (int i = 0; i < 8; i++) { if (abs(float(i) - aSector) < 0.5) { pct = uPct[i]; col = uCol[i]; } }',
  ' pct *= uFill;',
  ' float isSel = 1.0 - step(0.5, abs(aSector - uSel));',
  ' float filled = step(aLat, pct);',
  ' float edge = (1.0 - smoothstep(0.0, 0.02, abs(aLat - pct))) * step(0.02, pct);',
  ' vec3 p = position;',
  ' float wave = sin(uTime * 1.6 + aPhase * 6.283 + p.y * 7.0) * 0.014 + sin(uTime * 0.9 + p.x * 5.0 + p.z * 3.0) * 0.01;',
  ' p *= 1.0 + wave * filled + isSel * 0.04 * filled + edge * 0.02;',
  ' vec4 mv = modelViewMatrix * vec4(p, 1.0);',
  ' gl_Position = projectionMatrix * mv;',
  ' float sz = mix(0.85, 1.2 + isSel * 0.28, filled) * (1.0 + edge * 0.4);',
  ' gl_PointSize = uPR * sz * uSize * (4.6 / -mv.z);',
  ' vec3 lit = clamp(col * mix(1.0, 1.12, isSel), 0.0, 1.0);',
  ' vec3 base = mix(mix(vec3(0.05, 0.06, 0.09), lit, uDim), lit, filled);',
  ' base = mix(base, vec3(1.0), edge * 0.28);',
  ' vC = base;',
  ' vec3 nv = normalize(normalMatrix * position);',
  ' float facing = 0.48 + 0.52 * smoothstep(-0.2, 0.6, nv.z);',
  ' vA = mix(0.4 + uDim * 0.3, 0.88, filled) * (0.94 + 0.06 * sin(uTime * 3.0 + aPhase * 40.0)) * facing * uGlobe;',
  // A soft clear area around a number or fact: dots near the text on screen fade right out.
  ' vec2 q = (gl_Position.xy / gl_Position.w) / max(uClearR, vec2(0.001));',
  ' vA *= mix(1.0, smoothstep(0.8, 1.3, length(q)), uClear);',
  '}',
].join('\n');
const ORB_FS = [
  'varying vec3 vC; varying float vA;',
  'void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;',
  ' float core = 1.0 - smoothstep(0.0, 0.5, d); gl_FragColor = vec4(vC * (0.82 + core * 0.4), vA * core); }',
].join('\n');
const CORE_VS = [
  'varying vec3 vN; varying vec3 vV;',
  'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
].join('\n');
const CORE_FS = [
  'uniform vec3 uCol; uniform float uTime; uniform float uPow; uniform float uGain;',
  'varying vec3 vN; varying vec3 vV;',
  'void main(){ float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), uPow);',
  ' float pulse = 0.85 + 0.15 * sin(uTime * 2.2);',
  ' gl_FragColor = vec4(mix(uCol, vec3(1.0), f * 0.18) * uGain * pulse, f * pulse * 0.95); }',
].join('\n');
const ARC_VS = [
  'attribute float aT; attribute float aOff; attribute vec3 aCol; uniform float uTime; varying float vA; varying vec3 vC;',
  'void main(){ vC = aCol; float h = fract(uTime * 0.22 + aOff);',
  ' float d = aT - h; float head = smoothstep(-0.18, 0.0, d) * (1.0 - smoothstep(0.0, 0.016, d));',
  ' vA = 0.035 + head * 0.96; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
].join('\n');
const ARC_FS = 'varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * 1.35, vA); }';
const NEU_LVS = [
  'attribute float aT; attribute float aOff; attribute float aSpd; attribute vec3 aCol; uniform float uTime;',
  'varying float vT; varying float vOff; varying float vSpd; varying vec3 vC;',
  'void main(){ vT = aT; vOff = aOff; vSpd = aSpd; vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
].join('\n');
const NEU_LFS = [
  'uniform float uTime; varying float vT; varying float vOff; varying float vSpd; varying vec3 vC;',
  'void main(){ float cyc = uTime * vSpd + vOff; float head = fract(cyc);',
  ' float on = step(0.18, fract(cyc * 0.37 + vOff * 3.1));',
  ' float d = vT - head;',
  ' float spark = (1.0 - smoothstep(0.0, 0.04, abs(d))) + smoothstep(-0.2, 0.0, d) * (1.0 - step(0.0, d)) * 0.4;',
  ' vec3 shot = mix(vC, vec3(1.0), 0.55 + 0.45 * spark);',
  ' gl_FragColor = vec4(shot * (0.8 + spark * 0.55), 0.18 + spark * on * 0.9); }',
].join('\n');
const NEU_PVS = [
  'attribute float aPhase; attribute float aRate; attribute vec3 aCol; uniform float uTime; uniform float uPR;',
  'varying float vF; varying vec3 vC;',
  'void main(){ float f = pow(0.5 + 0.5 * sin(uTime * aRate + aPhase), 16.0); vF = f; vC = aCol;',
  ' vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;',
  ' gl_PointSize = uPR * (2.1 + f * 6.2) * (4.6 / -mv.z); }',
].join('\n');
const NEU_PFS = [
  'varying float vF; varying vec3 vC;',
  'void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;',
  ' float core = 1.0 - smoothstep(0.0, 0.5, d);',
  ' vec3 shot = mix(vC, vec3(1.0), 0.78 + vF * 0.22);',
  ' gl_FragColor = vec4(shot * (1.2 + vF * 0.35), core * (0.72 + vF * 0.45)); }',
].join('\n');

/* Score dots: lift off the tapped segment (aStart) and form the number (position). */
const NUM_VS = [
  'attribute vec3 aStart; attribute float aDelay; attribute vec3 aCol; uniform float uP; uniform float uPR;',
  'varying float vK; varying vec3 vCol;',
  'void main(){ float k = smoothstep(aDelay, aDelay + 0.62, uP); vK = k; vCol = aCol;',
  ' vec3 p = mix(aStart, position, k); p.z += sin(k * 3.14159) * 0.45;',
  ' vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;',
  ' gl_PointSize = uPR * mix(1.6, 2.7, k) * (4.6 / -mv.z); }',
].join('\n');
const NUM_FS = [
  'uniform float uA; varying float vK; varying vec3 vCol;',
  'void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;',
  ' float core = 1.0 - smoothstep(0.0, 0.5, d);',
  ' gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.25 + vK * 0.2) * (0.9 + core * 0.5), core * uA * (0.55 + vK * 0.45)); }',
].join('\n');

/** Same seeded RNG as the website so the globe looks identical. */
function rngOf(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** One segment per home wellness category (the first eight), in WELLNESS_CATEGORIES order. */
const SECTORS = 8;
/** Core glow: faint before anything is logged today, full once today's plan is done. */
const pulseGain = (p: number) => 0.18 + 1.25 * p;
/** Fallback only. The app sends the daily-ring colours. */
const SPHERE_COLORS = [
  '#FF4D8D',
  '#F0A04A',
  '#A78BFA',
  '#FF5C4A',
  '#3DCCF5',
  '#FFFFFF',
  '#5B8CFF',
  '#A78BFA',
];

function clamp01(v: number) {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

function sectorPcts(src?: number[]) {
  const out = new Array<number>(SECTORS).fill(0);
  for (let i = 0; i < SECTORS; i++) out[i] = clamp01(src?.[i] ?? 0);
  return out;
}

const init = window.__WS_SPHERE_INIT__ ?? {};
const state: SphereState = {
  pcts: sectorPcts(init.pcts),
  colors: init.colors?.length === SECTORS ? init.colors : SPHERE_COLORS,
  sel: init.sel ?? 0,
  paused: !!init.paused,
  active: init.active !== false,
  pulse: clamp01(init.pulse ?? 0),
  scoreLabel: typeof init.scoreLabel === 'string' ? init.scoreLabel : '',
  facts: Array.isArray(init.facts) ? init.facts : [],
  live: init.live ?? null,
};

function start() {
  const canvas = document.getElementById('orb') as HTMLCanvasElement;
  // Phones: cap DPR at 2 (the site does too); keeps 14k points smooth on older devices.
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pr);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  // A little closer than before so the globe fills its (shorter) slot on Home.
  camera.position.set(0, 0.12, 3.85);
  camera.lookAt(0, 0, 0);
  const time = { value: 0 };
  const root = new THREE.Group();
  root.rotation.x = 0.08;
  scene.add(root);
  const spin = new THREE.Group();
  root.add(spin);

  const cols = state.colors.map((hex) => new THREE.Color(hex));
  const cur = state.pcts.slice();

  // Fibonacci globe split into one longitude segment per wellness category.
  const N = 14000;
  const gold = Math.PI * (3 - Math.sqrt(5));
  const seg = (Math.PI * 2) / SECTORS;
  const pos: number[] = [];
  const sec: number[] = [];
  const lat: number[] = [];
  const ph: number[] = [];
  const rng = rngOf(2026);
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const th = i * gold;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    let lon = Math.atan2(z, x);
    if (lon < 0) lon += Math.PI * 2;
    const within = lon % seg;
    if (within < 0.045 || within > seg - 0.045) continue;
    pos.push(x, y, z);
    sec.push(Math.floor(lon / seg));
    lat.push((y + 1) / 2);
    ph.push(rng());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSector', new THREE.Float32BufferAttribute(sec, 1));
  g.setAttribute('aLat', new THREE.Float32BufferAttribute(lat, 1));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
  const pm = new THREE.ShaderMaterial({
    uniforms: {
      uPct: { value: cur },
      uCol: { value: cols },
      uSel: { value: state.sel },
      uTime: time,
      uFill: { value: 0 },
      uPR: { value: pr },
      uDim: { value: LOOK.dim },
      uSize: { value: LOOK.size },
      uGlobe: { value: 1 },
      uClear: { value: 0 },
      uClearR: { value: new THREE.Vector2(0.3, 0.15) },
    },
    vertexShader: ORB_VS,
    fragmentShader: ORB_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  spin.add(new THREE.Points(g, pm));

  // Core: fresnel shell + inner glow, tinted by the focused ring.
  const coreCol = cols[Math.max(0, state.sel)].clone();
  const coreMat = (pow: number, gain: number) =>
    new THREE.ShaderMaterial({
      uniforms: { uCol: { value: coreCol }, uTime: time, uPow: { value: pow }, uGain: { value: gain * pulseGain(state.pulse) } },
      vertexShader: CORE_VS,
      fragmentShader: CORE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  const coreGroup = new THREE.Group();
  const coreMats = [
    { mat: coreMat(2.4, 1.15), gain: 1.15 },
    { mat: coreMat(0.7, 1.4), gain: 1.4 },
  ];
  coreGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 48), coreMats[0].mat));
  coreGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 32), coreMats[1].mat));

  // Neural sparks inside the core.
  const nrng = rngOf(4711);
  const nodes: THREE.Vector3[] = [];
  while (nodes.length < 90) {
    const nx = nrng() * 2 - 1;
    const ny = nrng() * 2 - 1;
    const nz = nrng() * 2 - 1;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (nl > 1 || nl < 0.25) continue;
    nodes.push(new THREE.Vector3(nx, ny, nz).multiplyScalar(0.41));
  }
  const npos: number[] = [];
  const nph: number[] = [];
  const nrate: number[] = [];
  const ncol: number[] = [];
  nodes.forEach((v) => {
    const c = cols[Math.floor(nrng() * SECTORS)];
    npos.push(v.x, v.y, v.z);
    nph.push(nrng() * 6.283);
    nrate.push(1.1 + nrng() * 2.8);
    ncol.push(c.r, c.g, c.b);
  });
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(npos, 3));
  ng.setAttribute('aPhase', new THREE.Float32BufferAttribute(nph, 1));
  ng.setAttribute('aRate', new THREE.Float32BufferAttribute(nrate, 1));
  ng.setAttribute('aCol', new THREE.Float32BufferAttribute(ncol, 3));
  const neuNodeMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: coreCol }, uTime: time, uPR: { value: pr } },
    vertexShader: NEU_PVS,
    fragmentShader: NEU_PFS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lpos: number[] = [];
  const lt: number[] = [];
  const loff: number[] = [];
  const lspd: number[] = [];
  const lcol: number[] = [];
  const seen: Record<string, 1> = {};
  nodes.forEach((v, i) => {
    const near = nodes
      .map((w, j) => ({ j, d: v.distanceTo(w) }))
      .filter((x) => x.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    near.forEach((x) => {
      const key = Math.min(i, x.j) + '-' + Math.max(i, x.j);
      if (seen[key]) return;
      seen[key] = 1;
      const w = nodes[x.j];
      const fwd = nrng() > 0.5;
      const A = fwd ? v : w;
      const B = fwd ? w : v;
      const off = nrng();
      const spd = 0.85 + nrng() * 1.5;
      const c = cols[Math.floor(nrng() * SECTORS)];
      lpos.push(A.x, A.y, A.z, B.x, B.y, B.z);
      lt.push(0, 1);
      loff.push(off, off);
      lspd.push(spd, spd);
      lcol.push(c.r, c.g, c.b, c.r, c.g, c.b);
    });
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lpos, 3));
  lg.setAttribute('aT', new THREE.Float32BufferAttribute(lt, 1));
  lg.setAttribute('aOff', new THREE.Float32BufferAttribute(loff, 1));
  lg.setAttribute('aSpd', new THREE.Float32BufferAttribute(lspd, 1));
  lg.setAttribute('aCol', new THREE.Float32BufferAttribute(lcol, 3));
  const neuLineMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: coreCol }, uTime: time },
    vertexShader: NEU_LVS,
    fragmentShader: NEU_LFS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const heart = new THREE.Group();
  heart.add(new THREE.LineSegments(lg, neuLineMat));
  heart.add(new THREE.Points(ng, neuNodeMat));
  coreGroup.add(heart);

  const wireMat = new THREE.LineBasicMaterial({
    color: 0xc5d2ff,
    transparent: true,
    opacity: 0.78 * LOOK.cage,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ico = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.72, 1)), wireMat);
  const wireMat2 = new THREE.LineBasicMaterial({
    color: 0x9aafef,
    transparent: true,
    opacity: 0.42 * LOOK.cage,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ico2 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.9, 2)), wireMat2);
  if (LOOK.cage > 0) {
    coreGroup.add(ico);
    coreGroup.add(ico2);
  }
  // Aura: a soft rim of light just outside the globe, tinted by the focused category.
  if (LOOK.aura > 0) {
    const auraMat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: coreCol }, uTime: time, uPow: { value: LOOK.aura > 2 ? 2.2 : 4.5 }, uGain: { value: 0.45 * LOOK.aura } },
      vertexShader: CORE_VS,
      fragmentShader: CORE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    root.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 64, 48), auraMat));
  }
  root.add(coreGroup);

  // Data arcs travelling between segments.
  const apos: number[] = [];
  const at: number[] = [];
  const aoff: number[] = [];
  const acol: number[] = [];
  const aidx: number[] = [];
  let base = 0;
  for (let a = 0; a < 22; a++) {
    const s1 = Math.floor(rng() * SECTORS);
    const s2 = (s1 + 1 + Math.floor(rng() * (SECTORS - 2))) % SECTORS;
    const pick = (s: number) => {
      const lo = s * seg + 0.12;
      const l = lo + rng() * (seg - 0.24);
      const yy = -0.85 + rng() * 1.7 * Math.min(1, state.pcts[s] + 0.05);
      const rr = Math.sqrt(1 - yy * yy);
      return new THREE.Vector3(Math.cos(l) * rr, yy, Math.sin(l) * rr);
    };
    const p1 = pick(s1);
    const p2 = pick(s2);
    const mid = p1.clone().add(p2);
    const lift = 1.18 + p1.distanceTo(p2) * 0.22;
    mid.normalize().multiplyScalar(lift);
    const cv = new THREE.QuadraticBezierCurve3(p1.multiplyScalar(1.01), mid, p2.multiplyScalar(1.01));
    const S = 64;
    const off = rng();
    const c1 = cols[Math.floor(rng() * SECTORS)];
    for (let k = 0; k <= S; k++) {
      const q = cv.getPoint(k / S);
      apos.push(q.x, q.y, q.z);
      at.push(k / S);
      aoff.push(off);
      acol.push(c1.r, c1.g, c1.b);
      if (k > 0) aidx.push(base + k - 1, base + k);
    }
    base += S + 1;
  }
  const ag = new THREE.BufferGeometry();
  ag.setAttribute('position', new THREE.Float32BufferAttribute(apos, 3));
  ag.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1));
  ag.setAttribute('aOff', new THREE.Float32BufferAttribute(aoff, 1));
  ag.setAttribute('aCol', new THREE.Float32BufferAttribute(acol, 3));
  ag.setIndex(aidx);
  const am = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: ARC_VS,
    fragmentShader: ARC_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  spin.add(new THREE.LineSegments(ag, am));

  // Dust halo.
  const dpos: number[] = [];
  for (let d = 0; d < Math.round(900 * LOOK.dust); d++) {
    const u = rng() * 2 - 1;
    const t2 = rng() * Math.PI * 2;
    const rad = d < 420 ? 1.55 + rng() * 0.55 : 2.6 + rng() * 3.4;
    const rq = Math.sqrt(1 - u * u);
    dpos.push(Math.cos(t2) * rq * rad, u * rad, Math.sin(t2) * rq * rad);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
  const dust = new THREE.Points(
    dg,
    new THREE.PointsMaterial({
      color: 0x8fa7c0,
      size: 1.15 * pr,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(dust);

  // Wellness ring: eight coloured arcs orbiting the globe, each lit to its category's score.
  let refreshRing = () => {};
  let ringSpin: THREE.Object3D | null = null;
  if (LOOK.ring > 0) {
    const RS = 90;
    const rp: number[] = [];
    const rc = new Float32Array(SECTORS * RS * 2 * 3);
    for (let s = 0; s < SECTORS; s++) {
      for (let k = 0; k < RS; k++) {
        const a0 = s * seg + 0.06 + ((seg - 0.12) * k) / RS;
        const a1 = s * seg + 0.06 + ((seg - 0.12) * (k + 1)) / RS;
        rp.push(Math.cos(a0) * 1.16, 0, Math.sin(a0) * 1.16, Math.cos(a1) * 1.16, 0, Math.sin(a1) * 1.16);
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    const rcol = new THREE.BufferAttribute(rc, 3);
    rg.setAttribute('color', rcol);
    refreshRing = () => {
      for (let s = 0; s < SECTORS; s++) {
        for (let k = 0; k < RS; k++) {
          const lit = k / RS < cur[s] ? 1 : 0.16;
          for (let v = 0; v < 2; v++) {
            const o = ((s * RS + k) * 2 + v) * 3;
            rc[o] = cols[s].r * lit;
            rc[o + 1] = cols[s].g * lit;
            rc[o + 2] = cols[s].b * lit;
          }
        }
      }
      rcol.needsUpdate = true;
    };
    refreshRing();
    const ringObj = new THREE.Points(
      rg,
      new THREE.PointsMaterial({ vertexColors: true, size: 2.2 * pr, sizeAttenuation: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.3;
    tilt.rotation.z = -0.12;
    tilt.add(ringObj);
    root.add(tilt);
    ringSpin = ringObj;
  }

  // Score dots: built per tap from the label's glyphs, drawn in world space facing the camera.
  const NUM_MAX = 1100;
  const numStart = new Float32Array(NUM_MAX * 3);
  const numEnd = new Float32Array(NUM_MAX * 3);
  const numDelay = new Float32Array(NUM_MAX);
  const numCol = new Float32Array(NUM_MAX * 3);
  const numGeo = new THREE.BufferGeometry();
  numGeo.setAttribute('position', new THREE.BufferAttribute(numEnd, 3));
  numGeo.setAttribute('aStart', new THREE.BufferAttribute(numStart, 3));
  numGeo.setAttribute('aDelay', new THREE.BufferAttribute(numDelay, 1));
  numGeo.setAttribute('aCol', new THREE.BufferAttribute(numCol, 3));
  numGeo.setDrawRange(0, 0);
  const numMat = new THREE.ShaderMaterial({
    uniforms: { uP: { value: 0 }, uPR: { value: pr }, uA: { value: 0 } },
    vertexShader: NUM_VS,
    fragmentShader: NUM_FS,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const numPts = new THREE.Points(numGeo, numMat);
  numPts.frustumCulled = false;
  numPts.renderOrder = 10;
  scene.add(numPts);

  // Shooting stars: every so often a burst of streaks flies out from the middle of the globe.
  const STAR_MAX = 26;
  const starPos = new Float32Array(STAR_MAX * 2 * 3);
  const starCol = new Float32Array(STAR_MAX * 2 * 3);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const starLines = new THREE.LineSegments(starGeo, starMat);
  starLines.frustumCulled = false;
  starLines.renderOrder = 9;
  // Not added: on the app's see-through canvas, faded line ends render as black streaks.
  // The dotted trails below carry real transparency instead.
  // Each star is a trail of TRAIL glowing dots, brightest at the head.
  const TRAIL = 9;
  const headPos = new Float32Array(STAR_MAX * TRAIL * 3);
  // RGBA per dot: the alpha fades the trail out (black would show on the see-through canvas).
  const headCol = new Float32Array(STAR_MAX * TRAIL * 4);
  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3));
  headGeo.setAttribute('color', new THREE.BufferAttribute(headCol, 4));
  const headPts = new THREE.Points(
    headGeo,
    new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  headPts.frustumCulled = false;
  headPts.renderOrder = 9;
  scene.add(headPts);
  const STAR_COLORS = ['#FFFFFF', '#FFE7A3', '#F78AA6', '#A78BFA', '#7FD8FF'].map((c) => new THREE.Color(c));
  type Star = { dir: THREE.Vector3; born: number; life: number; reach: number; col: THREE.Color };
  const stars: (Star | null)[] = new Array(STAR_MAX).fill(null);
  let nextBurstAt = 6 + Math.random() * 6;
  const burstStars = (t: number, big = false) => {
    const count = big ? STAR_MAX : 10 + Math.floor(Math.random() * 10);
    for (let k = 0, i = 0; k < count && i < STAR_MAX; i++) {
      if (stars[i] && t - stars[i]!.born < stars[i]!.life) continue;
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(1 - u * u);
      stars[i] = {
        dir: new THREE.Vector3(Math.cos(th) * rr, u * 0.8, Math.sin(th) * rr * 0.6 + 0.4).normalize(),
        born: t + Math.random() * (big ? 0.15 : 0.35),
        life: big ? 1.1 + Math.random() * 0.7 : 0.7 + Math.random() * 0.6,
        // Normal bursts stay inside the globe (radius 1); a celebration flies out past it.
        reach: big ? 1.05 + Math.random() * 0.75 : 0.55 + Math.random() * 0.35,
        col: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
      };
      k++;
    }
  };
  const updateStars = (t: number) => {
    if (t > nextBurstAt) {
      burstStars(t);
      nextBurstAt = t + 8 + Math.random() * 10;
    }
    for (let i = 0; i < STAR_MAX; i++) {
      const st = stars[i];
      const a = st ? (t - st.born) / st.life : 2;
      const o = i * 6;
      if (!st || a < 0 || a > 1) {
        starPos.fill(0, o, o + 6);
        starCol.fill(0, o, o + 6);
        headCol.fill(0, i * TRAIL * 4, (i + 1) * TRAIL * 4);
        continue;
      }
      const ease = 1 - Math.pow(1 - a, 3);
      const head = 0.04 + ease * st.reach;
      const tail = Math.max(0.02, head - 0.28 * (1 - a * 0.5));
      const fade = a < 0.15 ? a / 0.15 : 1 - (a - 0.15) / 0.85;
      starPos[o] = st.dir.x * tail;
      starPos[o + 1] = st.dir.y * tail;
      starPos[o + 2] = st.dir.z * tail;
      starPos[o + 3] = st.dir.x * head;
      starPos[o + 4] = st.dir.y * head;
      starPos[o + 5] = st.dir.z * head;
      // Tail end black (invisible with additive blending), head bright.
      starCol[o] = 0; starCol[o + 1] = 0; starCol[o + 2] = 0;
      starCol[o + 3] = st.col.r * fade; starCol[o + 4] = st.col.g * fade; starCol[o + 5] = st.col.b * fade;
      for (let k = 0; k < TRAIL; k++) {
        const f = k / (TRAIL - 1); // 0 = tail, 1 = head
        const r = tail + (head - tail) * f;
        const b = fade * (0.15 + 0.85 * f * f) * 1.6;
        const q = (i * TRAIL + k) * 3;
        headPos[q] = st.dir.x * r;
        headPos[q + 1] = st.dir.y * r;
        headPos[q + 2] = st.dir.z * r;
        const c4 = (i * TRAIL + k) * 4;
        headCol[c4] = st.col.r;
        headCol[c4 + 1] = st.col.g;
        headCol[c4 + 2] = st.col.b;
        headCol[c4 + 3] = Math.min(1, b);
      }
    }
    (starGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (starGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (headGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (headGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  };
  /** Simple filled icons drawn with canvas paths (the dots then trace them). Centre (x, y), size s. */
  const drawIcon = (cx: CanvasRenderingContext2D, icon: SphereIcon, x: number, y: number, s: number) => {
    cx.save();
    cx.beginPath();
    switch (icon) {
      case 'heart': {
        const top = y - s * 0.38;
        cx.moveTo(x, top + s * 0.25);
        cx.bezierCurveTo(x, top, x - s * 0.5, top, x - s * 0.5, top + s * 0.27);
        cx.bezierCurveTo(x - s * 0.5, top + s * 0.55, x, top + s * 0.68, x, top + s * 0.86);
        cx.bezierCurveTo(x, top + s * 0.68, x + s * 0.5, top + s * 0.55, x + s * 0.5, top + s * 0.27);
        cx.bezierCurveTo(x + s * 0.5, top, x, top, x, top + s * 0.25);
        cx.fill();
        break;
      }
      case 'moon':
        cx.arc(x, y, s * 0.42, 0, Math.PI * 2);
        cx.fill();
        cx.globalCompositeOperation = 'destination-out';
        cx.beginPath();
        cx.arc(x + s * 0.2, y - s * 0.12, s * 0.36, 0, Math.PI * 2);
        cx.fill();
        break;
      case 'flame':
        // Outer flame with a side flick, and a cut-out inner flame so it doesn't read as a drop.
        cx.moveTo(x - s * 0.05, y - s * 0.5);
        cx.bezierCurveTo(x + s * 0.05, y - s * 0.28, x + s * 0.2, y - s * 0.3, x + s * 0.18, y - s * 0.42);
        cx.bezierCurveTo(x + s * 0.4, y - s * 0.2, x + s * 0.42, y + s * 0.1, x + s * 0.36, y + s * 0.24);
        cx.bezierCurveTo(x + s * 0.28, y + s * 0.44, x + s * 0.12, y + s * 0.5, x, y + s * 0.5);
        cx.bezierCurveTo(x - s * 0.14, y + s * 0.5, x - s * 0.34, y + s * 0.42, x - s * 0.37, y + s * 0.2);
        cx.bezierCurveTo(x - s * 0.4, y - s * 0.05, x - s * 0.18, y - s * 0.2, x - s * 0.05, y - s * 0.5);
        cx.fill();
        cx.globalCompositeOperation = 'destination-out';
        cx.beginPath();
        cx.moveTo(x, y);
        cx.bezierCurveTo(x + s * 0.18, y + s * 0.12, x + s * 0.18, y + s * 0.38, x, y + s * 0.4);
        cx.bezierCurveTo(x - s * 0.18, y + s * 0.38, x - s * 0.18, y + s * 0.12, x, y);
        cx.fill();
        break;
      case 'drop':
        cx.moveTo(x, y - s * 0.48);
        cx.bezierCurveTo(x + s * 0.18, y - s * 0.22, x + s * 0.34, y - s * 0.02, x + s * 0.34, y + s * 0.16);
        cx.arc(x, y + s * 0.16, s * 0.34, 0, Math.PI, false);
        cx.bezierCurveTo(x - s * 0.34, y - s * 0.02, x - s * 0.18, y - s * 0.22, x, y - s * 0.48);
        cx.fill();
        break;
      case 'bolt':
        cx.moveTo(x + s * 0.08, y - s * 0.48);
        cx.lineTo(x - s * 0.3, y + s * 0.06);
        cx.lineTo(x - s * 0.02, y + s * 0.06);
        cx.lineTo(x - s * 0.1, y + s * 0.48);
        cx.lineTo(x + s * 0.3, y - s * 0.08);
        cx.lineTo(x + s * 0.02, y - s * 0.08);
        cx.closePath();
        cx.fill();
        break;
      case 'star':
        for (let k = 0; k < 10; k++) {
          const ang = -Math.PI / 2 + (k * Math.PI) / 5;
          const rad = k % 2 === 0 ? s * 0.48 : s * 0.2;
          const px = x + Math.cos(ang) * rad;
          const py = y + Math.sin(ang) * rad;
          if (k === 0) cx.moveTo(px, py);
          else cx.lineTo(px, py);
        }
        cx.closePath();
        cx.fill();
        break;
      case 'target':
        cx.lineWidth = s * 0.1;
        cx.strokeStyle = '#fff';
        cx.arc(x, y, s * 0.4, 0, Math.PI * 2);
        cx.stroke();
        cx.beginPath();
        cx.arc(x, y, s * 0.22, 0, Math.PI * 2);
        cx.stroke();
        cx.beginPath();
        cx.arc(x, y, s * 0.07, 0, Math.PI * 2);
        cx.fill();
        break;
      case 'pin':
        cx.arc(x, y - s * 0.12, s * 0.3, Math.PI * 0.85, Math.PI * 0.15);
        cx.lineTo(x, y + s * 0.48);
        cx.closePath();
        cx.fill();
        cx.globalCompositeOperation = 'destination-out';
        cx.beginPath();
        cx.arc(x, y - s * 0.12, s * 0.11, 0, Math.PI * 2);
        cx.fill();
        break;
      case 'steps':
        // Two footprints: a sole and a heel each, one higher than the other.
        for (const [fx, fy] of [
          [x - s * 0.2, y + s * 0.1],
          [x + s * 0.2, y - s * 0.12],
        ]) {
          cx.beginPath();
          cx.ellipse(fx, fy - s * 0.12, s * 0.16, s * 0.25, 0, 0, Math.PI * 2);
          cx.fill();
          cx.beginPath();
          cx.ellipse(fx, fy + s * 0.26, s * 0.12, s * 0.11, 0, 0, Math.PI * 2);
          cx.fill();
        }
        break;
    }
    cx.restore();
  };

  /** Dot targets for an (optional icon +) label, drawn on a small canvas. Plane in front of the globe. */
  /** Half width / height of the current number or fact, in world units (for the clear area). */
  const glyphHalf = new THREE.Vector2(0.3, 0.15);
  const clearPt = new THREE.Vector3();
  const glyphTargets = (label: string, icon?: SphereIcon) => {
    const cw = 440;
    const chh = 150;
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = chh;
    const cx = cv.getContext('2d');
    if (!cx) return [] as number[][];
    cx.fillStyle = '#fff';
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    // Rounded numerals: SF Pro Rounded on iPhone (ui-rounded), rounded fallbacks elsewhere.
    const size = label.length > 4 ? 96 : 118;
    cx.font = `700 ${size}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Varela Round", "Nunito", system-ui, sans-serif`;
    const tw = label ? cx.measureText(label).width : 0;
    const iconSize = icon ? 118 : 0;
    const gap = icon && label ? 18 : 0;
    const startX = (cw - (iconSize + gap + tw)) / 2;
    if (icon) drawIcon(cx, icon, startX + iconSize / 2, chh / 2, iconSize);
    if (label) cx.fillText(label, startX + iconSize + gap, chh / 2 + 6);
    const img = cx.getImageData(0, 0, cw, chh).data;
    const pts: number[][] = [];
    glyphHalf.set(((iconSize + gap + tw) / 2) / GLYPH_SCALE, (size * 0.42) / GLYPH_SCALE);
    // Smaller scale: the shape stays well inside the globe's outline
    // (the dots sit in front of it, so perspective makes them look bigger).
    const step = 4;
    for (let y = 0; y < chh; y += step) {
      for (let x = 0; x < cw; x += step) {
        if (img[(y * cw + x) * 4 + 3] > 140) pts.push([(x - cw / 2) / GLYPH_SCALE, -(y - chh / 2) / GLYPH_SCALE]);
      }
    }
    return pts;
  };
  /** Glyph canvas px per world unit, plane depth and dot scatter (see glyphTargets). */
  const GLYPH_SCALE = 380;
  const GLYPH_Z = 0.92;
  const GLYPH_JITTER = 0.008;
  /** index ≥ 0: dots come from that segment, in its colour. -1: from every segment, each in its own colour. */
  const buildScoreDots = (index: number, label: string, icon?: SphereIcon, color?: string) => {
    const pts = glyphTargets(label, icon);
    const tint = color ? new THREE.Color(color) : null;
    if (!pts.length) return false;
    const n = Math.min(NUM_MAX, Math.max(pts.length, 480));
    const r = rngOf(97 + (index + 1) * 13 + label.length * 7);
    spin.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const tp = pts[pts.length > n ? Math.floor((i * pts.length) / n) : i % pts.length];
      numEnd[i * 3] = tp[0] + (r() - 0.5) * GLYPH_JITTER;
      numEnd[i * 3 + 1] = tp[1] + 0.015 + (r() - 0.5) * GLYPH_JITTER;
      numEnd[i * 3 + 2] = GLYPH_Z;
      // Start on the tapped segment of the globe.
      const from = index >= 0 ? index : i % SECTORS;
      const lon = from * seg + 0.08 + r() * (seg - 0.16);
      const c = tint ?? cols[from];
      numCol[i * 3] = c.r;
      numCol[i * 3 + 1] = c.g;
      numCol[i * 3 + 2] = c.b;
      const yy = -0.95 + r() * 1.9;
      const rr = Math.sqrt(1 - yy * yy);
      v.set(Math.cos(lon) * rr, yy, Math.sin(lon) * rr);
      spin.localToWorld(v);
      numStart[i * 3] = v.x;
      numStart[i * 3 + 1] = v.y;
      numStart[i * 3 + 2] = v.z;
      numDelay[i] = r() * 0.38;
    }
    (numGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (numGeo.attributes.aStart as THREE.BufferAttribute).needsUpdate = true;
    (numGeo.attributes.aDelay as THREE.BufferAttribute).needsUpdate = true;
    (numGeo.attributes.aCol as THREE.BufferAttribute).needsUpdate = true;
    numGeo.setDrawRange(0, n);
    return true;
  };

  /* ---------- Touch: horizontal drag spins; vertical swipes stay with the app's scroll ---------- */
  let rotY = 0;
  const rotX = 0.08;
  let velY = 0;
  // After a tap (or a category pick from the app), ease that wedge to the front and hold it there.
  let aim: number | null = null;
  let pinned = false;
  const TAU = Math.PI * 2;
  const wrapPi = (d: number) => {
    let x = (d + Math.PI) % TAU;
    if (x < 0) x += TAU;
    return x - Math.PI;
  };
  const faceSector = (index: number) => {
    const center = (index + 0.5) * seg;
    const target = center - Math.PI / 2;
    aim = rotY + wrapPi(target - rotY);
    pinned = true;
    velY = 0;
  };
  let drag: { x: number; y: number; moved: number; horiz: boolean | null } | null = null;

  // Replay the opening move as if seen for the first time: segments refill from empty,
  // the globe pops back in, the arcs whip round and settle, and the core pulses.
  const replayIntro = () => {
    born = null;
    zoomTarget = 1; // back to the full view, as on first sight
    aim = null;
    pinned = false;
    velY = 0;
  };
  /** Taps within this fraction of the globe's radius count as "the middle". */
  const CENTRE_TAP = 0.34;

  /* ---------- Pinch to zoom: the camera moves in; spin, arcs and core keep going ---------- */
  const CAM_Y = camera.position.y;
  const CAM_Z = camera.position.z;
  const ZOOM_MIN = 1;
  const ZOOM_MAX = 2.4; // camera stays outside the particle shell
  let zoom = 1;
  let zoomTarget = 1;
  let pinch: { dist: number; start: number } | null = null;
  const touchDist = (e: TouchEvent) =>
    Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        e.preventDefault(); // keep the page and the app's scroll from taking the pinch
        pinch = { dist: touchDist(e), start: zoomTarget };
        drag = null; // a pinch is never a tap or a spin-drag
      }
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const next = pinch.start * (touchDist(e) / Math.max(1, pinch.dist));
      zoomTarget = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
    },
    { passive: false },
  );
  const endPinch = (e: TouchEvent) => {
    if (e.touches.length < 2) pinch = null;
  };
  canvas.addEventListener('touchend', endPinch);
  canvas.addEventListener('touchcancel', endPinch);
  // Trackpad / mouse wheel (simulator, web preview).
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomTarget = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomTarget * Math.exp(-e.deltaY * 0.002)));
    },
    { passive: false },
  );

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0, horiz: null };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || pinch) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.horiz === null && drag.moved > 6) drag.horiz = Math.abs(dx) >= Math.abs(dy);
    if (drag.horiz) {
      aim = null;
      pinned = false;
      rotY += dx * 0.009;
      velY = dx * 0.009;
    }
  });
  const up = (e: PointerEvent) => {
    if (drag && drag.moved < 6 && !pinch) {
      const b = canvas.getBoundingClientRect();
      // Tap in the middle → replay the intro instead of picking a segment.
      const half = Math.min(b.width, b.height) / 2;
      const dxc = e.clientX - (b.left + b.width / 2);
      const dyc = e.clientY - (b.top + b.height / 2);
      if (Math.hypot(dxc, dyc) < half * CENTRE_TAP) {
        replayIntro();
        showOverall();
        post({ type: 'replay' });
        drag = null;
        return;
      }
      // Tap → which segment? Ray-cast onto the globe and read its longitude.
      const ndc = new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (rc.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1.05), hit)) {
        spin.updateMatrixWorld(true);
        spin.worldToLocal(hit);
        let lon = Math.atan2(hit.z, hit.x);
        if (lon < 0) lon += Math.PI * 2;
        const index = Math.min(SECTORS - 1, Math.floor(lon / seg));
        state.sel = index;
        faceSector(index);
        post({ type: 'pick', index });
      }
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => {
    drag = null;
  });

  /* ---------- Render loop ---------- */
  let w = 0;
  let h = 0;
  let born: number | null = null;
  // The Pulse, eased toward state.pulse; a ripple fires when today's progress goes up.
  let pulseVis = state.pulse;
  let beatPhase = 0;
  let rippleAt = -10;
  /** Celebration (score up, check-in done): flash + shockwave + star explosion. */
  let celebrateAt = -10;
  let last: number | null = null;
  const t0 = performance.now();
  let raf = 0;
  let fillIdx = -1;
  let fillAt = -100;
  let showNum = false;
  /** True while the dots are spelling the score on their own (idle loop), not after a tap. */
  let autoNum = false;
  let numEndedAt = 0;
  /** Gap between the idle score appearances, seconds. */
  const AUTO_GAP = 1;
  let lastFact = -2;
  // Idle loop timeline (seconds): slow enough to watch the dots gather into the number.
  const AUTO_IN = 0.15;
  const AUTO_FORM = 2.2;
  const AUTO_OUT = 3.9;
  const AUTO_BACK = 1.5;
  /** Middle tap: every segment's dots spell the overall wellness score. */
  const showOverall = () => {
    const label = state.scoreLabel ?? '';
    if (!label || label.length > 4) return;
    if (autoNum) post({ type: 'factEnd' });
    fillIdx = -1;
    fillAt = (performance.now() - t0) / 1000;
    showNum = buildScoreDots(-1, label);
    autoNum = false;
  };
  // Timeline after a tap (seconds): fill to 100% → dots spell the score → dots return, segment settles.
  const FILL_UP = 0.55;
  const FILL_HOLD = 1.75;
  const NUM_IN = 0.45; // dots start lifting
  const NUM_FORM = 0.85; // time to form the number
  const NUM_OUT = 2.25; // dots start flying back
  const NUM_BACK = 0.7;


  /* ---------- Training mode FX: only while a live workout reading is shown ---------- */
  // 1) heartbeat shockwaves on the equator, 2) orbiting comets with trails,
  // 3) everything tinted by the heart-rate zone colour, 4) embers rising off the globe.
  const fx = new THREE.Group();
  fx.visible = false;
  scene.add(fx);
  const fxCol = new THREE.Color('#FF4D6D');
  const fxTarget = new THREE.Color('#FF4D6D');
  let fxAmt = 0; // 0..1 fade in/out
  let fxBeatInt = 0;
  let fxPhase = 0;
  let fxOrbit = 0;

  // Soft round dot texture for comets + embers.
  const dotTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    return t;
  })();

  // 1) Shockwave rings: a small pool, laid flat around the globe's equator.
  const WAVES = 5;
  const waves: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; born: number }[] = [];
  const waveGeo = new THREE.RingGeometry(0.972, 1.0, 128);
  for (let i = 0; i < WAVES; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.x = -Math.PI / 2 + 0.62; // tilted toward the camera so it reads as a halo
    mesh.visible = false;
    fx.add(mesh);
    waves.push({ mesh, mat, born: -10 });
  }
  let waveNext = 0;
  const spawnWave = (t: number) => {
    const w = waves[waveNext];
    waveNext = (waveNext + 1) % WAVES;
    w.born = t;
    w.mesh.visible = true;
  };

  // 2) Comets: three orbits, each a head + fading tail drawn as points.
  const COMETS = 3;
  const TAIL = 28;
  const cometGeo = new THREE.BufferGeometry();
  const cometPos = new Float32Array(COMETS * TAIL * 3);
  const cometCol = new Float32Array(COMETS * TAIL * 3);
  cometGeo.setAttribute('position', new THREE.BufferAttribute(cometPos, 3));
  cometGeo.setAttribute('color', new THREE.BufferAttribute(cometCol, 3));
  const cometMat = new THREE.PointsMaterial({ size: 0.15, map: dotTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  fx.add(new THREE.Points(cometGeo, cometMat));
  const orbits = [
    { r: 1.22, tilt: 0.42, yaw: 0.0, speed: 1.0, off: 0 },
    { r: 1.3, tilt: -0.55, yaw: 1.1, speed: 0.82, off: 2.1 },
    { r: 1.16, tilt: 0.18, yaw: 2.3, speed: 1.18, off: 4.2 },
  ];
  const orbitPoint = (o: (typeof orbits)[number], a: number, out: THREE.Vector3) => {
    const x = Math.cos(a) * o.r, z = Math.sin(a) * o.r;
    const y1 = -z * Math.sin(o.tilt), z1 = z * Math.cos(o.tilt);
    out.set(x * Math.cos(o.yaw) + z1 * Math.sin(o.yaw), y1, -x * Math.sin(o.yaw) + z1 * Math.cos(o.yaw));
    return out;
  };

  // 4) Embers: sparks that rise off the globe and fade.
  const EMBERS = 70;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(EMBERS * 3);
  const emberCol = new Float32Array(EMBERS * 3);
  const emberLife = new Float32Array(EMBERS);
  const emberVel = new Float32Array(EMBERS * 3);
  const emberRng = rngOf(97);
  const resetEmber = (i: number, randomAge: boolean) => {
    const th = emberRng() * Math.PI * 2, ph = Math.acos(2 * emberRng() - 1);
    const r = 0.95 + emberRng() * 0.1;
    emberPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    emberPos[i * 3 + 1] = Math.cos(ph) * r * 0.8;
    emberPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    emberVel[i * 3] = emberPos[i * 3] * 0.12;
    emberVel[i * 3 + 1] = 0.25 + emberRng() * 0.35;
    emberVel[i * 3 + 2] = emberPos[i * 3 + 2] * 0.12;
    emberLife[i] = randomAge ? emberRng() : 0;
  };
  for (let i = 0; i < EMBERS; i++) resetEmber(i, true);
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
  const emberMat = new THREE.PointsMaterial({ size: 0.07, map: dotTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  fx.add(new THREE.Points(emberGeo, emberMat));

  const tmpV = new THREE.Vector3();
  const updateFx = (t: number, dt: number) => {
    const key = state.live && (state.live as { key?: string }).key;
    const label = state.live?.label ?? '';
    // Training FX (shockwaves, comets, embers) are switched off: the Live island on Home now
    // carries training mode, and the orb just beats at your heart rate.
    void key;
    void label;
    const on = false;
    fxAmt += ((on ? 1 : 0) - fxAmt) * Math.min(1, dt * 2.2);
    fx.visible = fxAmt > 0.01;
    if (!fx.visible) return;
    if (state.live?.color) fxTarget.set(state.live.color);
    fxCol.lerp(fxTarget, Math.min(1, dt * 3));
    const bpm = state.live && typeof state.live.bpm === 'number' && state.live.bpm > 30 ? Math.min(state.live.bpm, 220) : 150;
    const intensity = Math.min(1, Math.max(0, (bpm - 90) / 100)); // 0 at 90 bpm, 1 at 190

    // Shockwave on every beat.
    fxPhase += dt * (bpm / 60);
    const bi = Math.floor(fxPhase);
    if (bi !== fxBeatInt) {
      fxBeatInt = bi;
      if (on) spawnWave(t);
    }
    for (const w of waves) {
      const age = t - w.born;
      if (age > 1.6) { w.mesh.visible = false; continue; }
      const k = age / 1.6;
      w.mesh.scale.setScalar(1.02 + k * (0.42 + intensity * 0.28));
      w.mat.color.copy(fxCol);
      w.mat.opacity = (1 - k) * (1 - k) * 0.85 * fxAmt;
    }

    // Comets: faster with heart rate.
    fxOrbit += dt * (1.1 + intensity * 1.6);
    for (let c = 0; c < COMETS; c++) {
      const o = orbits[c];
      for (let j = 0; j < TAIL; j++) {
        const a = fxOrbit * o.speed + o.off - j * 0.045;
        orbitPoint(o, a, tmpV);
        const idx = (c * TAIL + j) * 3;
        cometPos[idx] = tmpV.x; cometPos[idx + 1] = tmpV.y; cometPos[idx + 2] = tmpV.z;
        const fade = Math.pow(1 - j / TAIL, 1.5) * fxAmt * (j === 0 ? 1.8 : 1.15);
        cometCol[idx] = Math.min(1, fxCol.r * fade + (j < 2 ? 0.5 * fxAmt : 0));
        cometCol[idx + 1] = Math.min(1, fxCol.g * fade + (j < 2 ? 0.5 * fxAmt : 0));
        cometCol[idx + 2] = Math.min(1, fxCol.b * fade + (j < 2 ? 0.5 * fxAmt : 0));
      }
    }
    cometGeo.attributes.position.needsUpdate = true;
    cometGeo.attributes.color.needsUpdate = true;

    // Embers rise and fade; more of them, faster, at higher intensity.
    const emberSpeed = 0.5 + intensity * 0.9;
    for (let i = 0; i < EMBERS; i++) {
      emberLife[i] += dt * 0.45 * emberSpeed;
      if (emberLife[i] >= 1) resetEmber(i, false);
      const l = emberLife[i];
      emberPos[i * 3] += emberVel[i * 3] * dt * emberSpeed;
      emberPos[i * 3 + 1] += emberVel[i * 3 + 1] * dt * emberSpeed;
      emberPos[i * 3 + 2] += emberVel[i * 3 + 2] * dt * emberSpeed;
      const a = Math.sin(l * Math.PI) * fxAmt * (0.55 + intensity * 0.45);
      emberCol[i * 3] = fxCol.r * a; emberCol[i * 3 + 1] = fxCol.g * a; emberCol[i * 3 + 2] = fxCol.b * a;
    }
    emberGeo.attributes.position.needsUpdate = true;
    emberGeo.attributes.color.needsUpdate = true;
    fx.rotation.y = spin.rotation.y * 0.15;
  };

  const frame = () => {
    raf = 0;
    if (!state.active) return; // Home not visible — stop burning GPU until resumed.
    raf = requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    updateStars(t);
    // A tapped category runs up to 100%, holds a moment, then settles back to its score.
    const sinceFill = t - fillAt;
    // Score dots and the globe dimming behind them while the number shows.
    let globe = 1;
    let numShown = 0;
    let clearAmt = 0;
    if (showNum) {
      const sN = sinceFill;
      const tIn = autoNum ? AUTO_IN : NUM_IN;
      const tForm = autoNum ? AUTO_FORM : NUM_FORM;
      const tOut = autoNum ? AUTO_OUT : NUM_OUT;
      const tBack = autoNum ? AUTO_BACK : NUM_BACK;
      let p = 0;
      let a = 1;
      if (sN < tIn) p = 0;
      else if (sN < tOut) p = Math.min(1, (sN - tIn) / tForm);
      else p = Math.max(0, 1 - (sN - tOut) / tBack);
      if (sN > tOut) a = Math.max(0, 1 - (sN - tOut) / tBack);
      if (sN < tIn) a = 0;
      else if (sN < tIn + 0.35) a = (sN - tIn) / 0.35;
      numMat.uniforms.uP.value = p;
      numMat.uniforms.uA.value = a;
      const shown = Math.min(1, p * 1.4) * a;
      numShown = shown;
      // The categories ease out while the dots gather into the number, then ease back in.
      const eased = shown * shown * (3 - 2 * shown);
      globe = 1 - 0.72 * eased;
      clearAmt = eased;
      // Gentle float while the number is up.
      numPts.position.y = Math.sin(t * 1.3) * 0.035;
      numPts.rotation.y = Math.sin(t * 0.7) * 0.12;
      if (sN > tOut + tBack) {
        if (autoNum) post({ type: 'factEnd' });
        showNum = false;
        autoNum = false;
        numEndedAt = t;
        numGeo.setDrawRange(0, 0);
      }
    } else if (
      state.scoreLabel &&
      state.scoreLabel.length <= 4 &&
      born !== null && t - born > 2.2 &&
      t - numEndedAt > AUTO_GAP &&
      t - fillAt > NUM_OUT + NUM_BACK + AUTO_GAP
    ) {
      // Idle: every few seconds the dots show the overall score or a fact from the person's data.
      fillIdx = -1;
      fillAt = t;
      const facts = state.facts ?? [];
      // -1 = overall score. Pick at random, never the same twice in a row; the score comes up often.
      // -2 = the live reading: while there is one, it's all the dots show.
      let pick = -1;
      if (state.live) {
        lastFact = -2;
        showNum = buildScoreDots(-1, state.live.label, state.live.icon, state.live.color);
        autoNum = showNum;
        if (showNum) post({ type: 'fact', index: -2 });
        else numEndedAt = t;
      } else if (facts.length) {
        const options = [-1, ...facts.map((_, i) => i)].filter((i) => i !== lastFact);
        pick = Math.random() < 0.25 && lastFact !== -1 ? -1 : options[Math.floor(Math.random() * options.length)];
      }
      if (!state.live) {
        lastFact = pick;
        const fact = pick >= 0 ? facts[pick] : null;
        showNum = fact
          ? buildScoreDots(-1, fact.label, fact.icon, fact.color)
          : buildScoreDots(-1, state.scoreLabel ?? '');
        autoNum = showNum;
        if (showNum) post({ type: 'fact', index: pick });
        else numEndedAt = t;
      }
    }
    pm.uniforms.uGlobe.value = globe;
    pm.uniforms.uClear.value = clearAmt;
    if (clearAmt > 0) {
      // Project the text's box (plus breathing room) to the screen for the clear area.
      clearPt.set(glyphHalf.x + 0.12, glyphHalf.y + 0.1, GLYPH_Z).project(camera);
      pm.uniforms.uClearR.value.set(Math.abs(clearPt.x), Math.abs(clearPt.y));
    }
    // Cage, dust and shooting stars fade with the categories so the number sits on a calm background.
    wireMat.opacity = 0.78 * LOOK.cage * globe;
    wireMat2.opacity = 0.42 * LOOK.cage * globe;
    (dust.material as THREE.PointsMaterial).opacity = 0.5 * globe;
    (headPts.material as THREE.PointsMaterial).opacity = 1 - clearAmt * 0.85;
    for (let i = 0; i < SECTORS; i++) {
      const boosting = i === fillIdx && sinceFill < FILL_UP + FILL_HOLD;
      const target = boosting ? 1 : state.pcts[i];
      const rate = boosting ? 0.16 : i === fillIdx && sinceFill < FILL_UP + FILL_HOLD + 1.2 ? 0.07 : 0.12;
      cur[i] += (target - cur[i]) * rate;
    }
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return;
    if (cw !== w || ch !== h) {
      w = cw;
      h = ch;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (born === null) born = t;
    const dt = last === null ? 0 : Math.min(0.05, t - last);
    last = t;
    const age = Math.max(0, t - born);
    // Opening sweep: segments rise, the globe pops in, then a fast spin settles.
    const intro = Math.min(1, age / 1.7);
    const ease = 1 - Math.pow(1 - intro, 3);
    let fill = Math.min(1, age / 1.25);
    fill = 1 - Math.pow(1 - fill, 2.4);
    pm.uniforms.uFill.value = fill;
    time.value = t;
    pm.uniforms.uSel.value = state.sel;
    coreCol.lerp(cols[Math.max(0, state.sel)], 0.08);
    if (!drag) {
      if (aim !== null) {
        const delta = aim - rotY;
        rotY += delta * Math.min(1, dt * 6);
        velY = 0;
        if (Math.abs(delta) < 0.012) {
          rotY = aim;
          aim = null;
        }
      } else if (!pinned && !state.paused) {
        const flourish = (1 - intro) * (1 - intro) * 3.4;
        rotY += (0.22 + flourish + fxAmt * 0.28) * dt + velY;
        velY *= 0.94;
      } else {
        velY *= 0.94;
        rotY += velY;
      }
      const pop = state.paused ? 0.94 + 0.06 * ease : 0.46 + 0.6 * ease + Math.sin(intro * Math.PI) * 0.08;
      spin.scale.setScalar(pop);
    }
    // Ease the camera toward the pinch zoom; everything else keeps animating as normal.
    zoom += (zoomTarget - zoom) * Math.min(1, dt * 10 || 1);
    camera.position.set(0, CAM_Y / zoom, CAM_Z / zoom);
    camera.lookAt(0, 0, 0);
    spin.rotation.y = rotY;
    root.rotation.x = rotX;
    ico.rotation.y = -t * 0.25;
    ico.rotation.x = t * 0.12;
    ico2.rotation.y = t * 0.08;
    dust.rotation.y = t * 0.03;
    // The Pulse: stronger, slightly quicker beat and brighter glow as today fills up.
    pulseVis += (state.pulse - pulseVis) * Math.min(1, dt * 2.5);
    // Live heart rate (training): the core beats at your real pace, and harder.
    const liveBpm = state.live && typeof state.live.bpm === 'number' && state.live.bpm > 30 ? Math.min(state.live.bpm, 220) : 0;
    beatPhase += dt * (liveBpm ? liveBpm / 60 : 0.8 + 0.4 * pulseVis);
    const beat = beatPhase % 1;
    const beatAmp = liveBpm ? 0.07 : 0.02 + 0.07 * pulseVis;
    const sinceCele = t - celebrateAt;
    const flash = sinceCele >= 0 && sinceCele < 2 ? Math.exp(-sinceCele * 2.4) : 0;
    const sinceRipple = t - rippleAt;
    const ripple = sinceRipple < 2 ? Math.sin(sinceRipple * 11) * Math.exp(-sinceRipple * 2.6) : 0;
    const allDone = state.pulse >= 0.999;
    const glow = pulseGain(pulseVis) * (allDone ? 1 + 0.12 * Math.sin(t * 1.6) : 1) * (1 + Math.max(0, ripple) * 0.6) * (1 + flash * 1.8);
    for (const c of coreMats) c.mat.uniforms.uGain.value = c.gain * glow * globe;
    // Hide the core's sparks while the dots spell a number, so it reads cleanly.
    heart.visible = globe > 0.55 && numShown < 0.2;
    const arrival = Math.sin(Math.min(age, 1.1) * 9.5) * Math.exp(-age * 1.7) * (state.paused ? 0.04 : 0.16);
    coreGroup.scale.setScalar(1 + Math.exp(-Math.pow((beat - 0.1) / 0.06, 2)) * beatAmp + arrival + ripple * 0.09 + flash * 0.35);
    // Each new action sends a ripple out to the shell: today feeding into overall wellness.
    if (!drag && sinceRipple < 2) spin.scale.multiplyScalar(1 + Math.max(0, Math.sin((sinceRipple - 0.15) * 9)) * Math.exp(-sinceRipple * 3) * 0.035);
    // Celebration shockwave: the shell swells and rings out.
    if (!drag && flash > 0) spin.scale.multiplyScalar(1 + Math.sin(sinceCele * 10) * flash * 0.09 + flash * 0.06);
    refreshRing();
    if (ringSpin) ringSpin.rotation.y = rotY;
    heart.rotation.y = t * 0.12;
    heart.rotation.x = Math.sin(t * 0.2) * 0.2;
    updateFx(t, dt);
    renderer.render(scene, camera);
  };

  window.wsSphere = {
    replay() {
      replayIntro();
    },
    fill(index, label) {
      if (typeof index !== 'number' || index < 0 || index >= SECTORS) return;
      if (autoNum) post({ type: 'factEnd' });
      fillIdx = Math.round(index);
      fillAt = (performance.now() - t0) / 1000;
      showNum = typeof label === 'string' && label.length > 0 && label.length <= 4 && buildScoreDots(fillIdx, label);
      if (!showNum) numGeo.setDrawRange(0, 0);
    },
    burst() {
      burstStars((performance.now() - t0) / 1000);
    },
    explode() {
      const now = (performance.now() - t0) / 1000;
      celebrateAt = now;
      rippleAt = now;
      burstStars(now, true);
      setTimeout(() => burstStars((performance.now() - t0) / 1000, true), 450);
      setTimeout(() => burstStars((performance.now() - t0) / 1000, true), 950);
    },
    update(patch) {
      if (patch.pcts) state.pcts = sectorPcts(patch.pcts);
      if (typeof patch.scoreLabel === 'string') state.scoreLabel = patch.scoreLabel;
      if (Array.isArray(patch.facts)) state.facts = patch.facts;
      if (patch.live !== undefined) state.live = patch.live;
      if (typeof patch.sel === 'number') {
        const next = Math.max(0, Math.min(SECTORS - 1, Math.round(patch.sel)));
        if (next !== state.sel) {
          state.sel = next;
          faceSector(next);
        }
      }
      if (typeof patch.paused === 'boolean') {
        if (state.paused && !patch.paused) pinned = false;
        state.paused = patch.paused;
      }
      if (typeof patch.pulse === 'number') {
        const next = clamp01(patch.pulse);
        if (next > state.pulse + 0.001) rippleAt = (performance.now() - t0) / 1000;
        state.pulse = next;
      }
      if (patch.colors && patch.colors.length === SECTORS) {
        patch.colors.forEach((c, i) => cols[i].set(c));
      }
      if (typeof patch.active === 'boolean') {
        const wasActive = state.active;
        state.active = patch.active;
        if (state.active && !wasActive) born = null; // replay the opening move on every visit
        if (state.active && !raf) {
          last = null; // no jump after resume
          raf = requestAnimationFrame(frame);
        }
      }
    },
  };

  raf = requestAnimationFrame(frame);
  post({ type: 'ready' });
}

try {
  start();
} catch (e) {
  const fb = document.getElementById('fallback');
  if (fb) fb.style.display = 'flex';
  post({ type: 'error', message: String((e as Error)?.message ?? e) });
}
