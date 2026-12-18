/* ============================================================================
   Equine — a realistic interactive 3D horse (three.js r160)
   - Anatomically structured procedural rig (torso, neck chain, head, ears,
     2-bone legs with hooves, tail chain, mane)
   - Gait engine: walk / trot / canter / gallop with correct footfall offsets
     and 2-bone IK. Hooves are pinned in world space during stance so they
     never slide.
   - Behaviors: idle breathing/blinking/grazing, rearing, petting,
     click-to-navigate, autonomous paddock exercise
   - Environment: day-night cycle, paddock, worn track, trees, grass, clouds,
     butterflies, hoof dust
   ============================================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const { clamp, lerp, damp } = THREE.MathUtils;
const TAU = Math.PI * 2;

// ----------------------------------------------------------------------------
// Small helpers
// ----------------------------------------------------------------------------
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v1 = V3(), _v2 = V3(), _v3 = V3(), _v4 = V3();
const angNorm = (a) => { a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a; };
const rand = (a, b) => a + Math.random() * (b - a);
const smooth = (t) => t * t * (3 - 2 * t);

function ellipse(r, sx, sy, sz, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}

// ----------------------------------------------------------------------------
// Renderer / scene / camera
// ----------------------------------------------------------------------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa8c2cf, 28, 115);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(5.0, 2.1, 11.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.2, 5.0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.5;
controls.maxDistance = 38;
controls.maxPolarAngle = 1.53;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ----------------------------------------------------------------------------
// Lights
// ----------------------------------------------------------------------------
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -15; sun.shadow.camera.right = 15;
sun.shadow.camera.top = 15; sun.shadow.camera.bottom = -15;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0x9fc0dd, 0x5c5645, 0.6);
scene.add(hemi);
scene.add(new THREE.AmbientLight(0xffffff, 0.16));

const fill = new THREE.DirectionalLight(0x8fb0cc, 0.3);
fill.position.set(20, 12, -20);
scene.add(fill);

// ----------------------------------------------------------------------------
// Sky dome (gradient + sun disc + stars)
// ----------------------------------------------------------------------------
const skyUniforms = {
  uTop: { value: new THREE.Color(0x4a7bc4) },
  uHorizon: { value: new THREE.Color(0xbcd7e8) },
  uSunColor: { value: new THREE.Color(0xffe7c4) },
  uSunDir: { value: V3(0, 1, 0) },
  uNight: { value: 0 },
  uTime: { value: 0 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(120, 32, 20),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uHorizon, uSunColor, uSunDir;
      uniform float uNight, uTime;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        float t = pow(1.0 - h, 1.7);
        vec3 col = mix(uTop, uHorizon, t);
        float sd = clamp(dot(d, normalize(uSunDir)), 0.0, 1.0);
        col += uSunColor * (pow(sd, 950.0) * 1.7 + pow(sd, 22.0) * 0.32);
        vec3 cell = floor(d * 150.0);
        float st = hash(cell);
        float star = smoothstep(0.9955, 1.0, st) * uNight * step(0.02, d.y);
        star *= 0.55 + 0.45 * sin(uTime * 2.0 + st * 60.0);
        col += vec3(star);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
sky.renderOrder = -1;
scene.add(sky);

// ----------------------------------------------------------------------------
// Day / night keyframes
// ----------------------------------------------------------------------------
const DAY_KEYS = [
  { h: 0.0,  night: 1.0,  elev: 48, az: 3.55, sunC: '#a9b8e2', sunI: 0.55, exp: 0.66, top: '#070d22', hor: '#141c36', fog: '#0c1120', hSky: '#232c48', hGnd: '#10151e', fillC: '#2c3a60', fillI: 0.28 },
  { h: 4.6,  night: 1.0,  elev: 47, az: 3.55, sunC: '#a9b8e2', sunI: 0.55, exp: 0.66, top: '#070d22', hor: '#141c36', fog: '#0c1120', hSky: '#232c48', hGnd: '#10151e', fillC: '#2c3a60', fillI: 0.28 },
  { h: 6.2,  night: 0.22, elev: 7,  az: 1.95, sunC: '#ff9a52', sunI: 1.4,  exp: 0.86, top: '#2e3560', hor: '#e2906a', fog: '#77656f', hSky: '#565a82', hGnd: '#3a3428', fillC: '#4a3c56', fillI: 0.3 },
  { h: 9.5,  night: 0.0,  elev: 34, az: 2.15, sunC: '#ffe7c4', sunI: 2.7,  exp: 1.0,  top: '#4a7bc4', hor: '#bcd7e8', fog: '#a8c2cf', hSky: '#9fc0dd', hGnd: '#5c5645', fillC: '#8fb0cc', fillI: 0.32 },
  { h: 13.0, night: 0.0,  elev: 62, az: 2.6,  sunC: '#fff6e8', sunI: 3.1,  exp: 1.05, top: '#3f74c9', hor: '#c8dcea', fog: '#b4c9d6', hSky: '#a8c8e2', hGnd: '#605a48', fillC: '#9cc0da', fillI: 0.34 },
  { h: 17.3, night: 0.0,  elev: 27, az: 3.5,  sunC: '#ffd39a', sunI: 2.35, exp: 1.0,  top: '#4571b8', hor: '#e8caa0', fog: '#c4b49a', hSky: '#b8b2d0', hGnd: '#5e5340', fillC: '#a89bb8', fillI: 0.32 },
  { h: 19.1, night: 0.35, elev: 6,  az: 3.95, sunC: '#ff7440', sunI: 1.0,  exp: 0.82, top: '#31305e', hor: '#e07a50', fog: '#8a6a62', hSky: '#5a5478', hGnd: '#38311f', fillC: '#54446a', fillI: 0.3 },
  { h: 20.6, night: 0.95, elev: 32, az: 4.4,  sunC: '#a9b8e2', sunI: 0.55, exp: 0.68, top: '#0a1028', hor: '#182038', fog: '#0d1220', hSky: '#242e4a', hGnd: '#12161f', fillC: '#2e3c62', fillI: 0.28 },
  { h: 24.0, night: 1.0,  elev: 48, az: 3.55, sunC: '#a9b8e2', sunI: 0.55, exp: 0.66, top: '#070d22', hor: '#141c36', fog: '#0c1120', hSky: '#232c48', hGnd: '#10151e', fillC: '#2c3a60', fillI: 0.28 },
];
const _cA = new THREE.Color(), _cB = new THREE.Color();
function lerpColor(target, hexA, hexB, t) {
  _cA.set(hexA); _cB.set(hexB);
  target.lerpColors(_cA, _cB, t);
  return target;
}

function updateDayCycle(hour) {
  let i = 0;
  while (i < DAY_KEYS.length - 2 && hour > DAY_KEYS[i + 1].h) i++;
  const a = DAY_KEYS[i], b = DAY_KEYS[i + 1];
  const t = smooth(clamp((hour - a.h) / (b.h - a.h), 0, 1));
  const L = (ka, kb) => lerp(a[ka], b[ka], t);

  const elev = L('elev', 'elev') * Math.PI / 180;
  const az = L('az', 'az');
  const dir = V3(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev));
  sun.position.copy(dir).multiplyScalar(45);
  sun.intensity = L('sunI', 'sunI');
  lerpColor(sun.color, a.sunC, b.sunC, t);

  lerpColor(hemi.color, a.hSky, b.hSky, t);
  lerpColor(hemi.groundColor, a.hGnd, b.hGnd, t);
  hemi.intensity = 0.14 + L('sunI', 'sunI') * 0.19;

  lerpColor(scene.fog.color, a.fog, b.fog, t);
  scene.background = null;
  renderer.toneMappingExposure = L('exp', 'exp');

  lerpColor(skyUniforms.uTop.value, a.top, b.top, t);
  lerpColor(skyUniforms.uHorizon.value, a.hor, b.hor, t);
  lerpColor(skyUniforms.uSunColor.value, a.sunC, b.sunC, t);
  skyUniforms.uSunColor.value.multiplyScalar(0.35 + 0.3 * L('sunI', 'sunI'));
  skyUniforms.uSunDir.value.copy(dir);
  skyUniforms.uNight.value = L('night', 'night');

  lerpColor(fill.color, a.fillC, b.fillC, t);
  fill.intensity = L('fillI', 'fillI');
  fill.position.set(-dir.x, 0.35, -dir.z).multiplyScalar(30);
}

// ----------------------------------------------------------------------------
// Ground with worn hoof track
// ----------------------------------------------------------------------------
const TRACK_R = 6.2;
const GROUND_R = 34;

function makeGroundTexture() {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#63793c';
  g.fillRect(0, 0, S, S);
  // mottled grass
  const pal = ['#5d7a37', '#6f8c45', '#74924a', '#566f31', '#7a9a52', '#687f3d'];
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = pal[(Math.random() * pal.length) | 0];
    g.globalAlpha = rand(0.15, 0.5);
    const x = Math.random() * S, y = Math.random() * S, r = rand(0.6, 2.6);
    g.beginPath(); g.ellipse(x, y, r, r * rand(0.6, 1.4), Math.random() * 3, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  const pxPerM = S / (GROUND_R * 2);
  const cx = S / 2, ringPx = TRACK_R * pxPerM;
  // worn dirt track
  g.strokeStyle = '#8f7350';
  g.lineWidth = 30; g.globalAlpha = 0.5;
  g.beginPath(); g.arc(cx, cx, ringPx, 0, TAU); g.stroke();
  g.strokeStyle = '#a5875f'; g.lineWidth = 16; g.globalAlpha = 0.55;
  g.beginPath(); g.arc(cx, cx, ringPx, 0, TAU); g.stroke();
  // hoof scuffs along the track
  const browns = ['#93754e', '#7d6444', '#a58760', '#8a6f4d'];
  for (let i = 0; i < 1500; i++) {
    const a = Math.random() * TAU;
    const r = ringPx + rand(-16, 16);
    g.fillStyle = browns[(Math.random() * browns.length) | 0];
    g.globalAlpha = rand(0.1, 0.4);
    const x = cx + Math.cos(a) * r, y = cx + Math.sin(a) * r;
    g.beginPath(); g.ellipse(x, y, rand(0.5, 1.8), rand(0.5, 1.4), Math.random() * 3, 0, TAU); g.fill();
  }
  // central resting pad
  g.globalAlpha = 0.32; g.fillStyle = '#8f7350';
  g.beginPath(); g.ellipse(cx, cx, 13, 11, 0, 0, TAU); g.fill();
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(GROUND_R, 80),
  new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 0.95, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ----------------------------------------------------------------------------
// Paddock fence, trough, hay, trees, hills, grass, clouds
// ----------------------------------------------------------------------------
const world = new THREE.Group();
scene.add(world);

const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a7b52, roughness: 0.95 });
const postMat = new THREE.MeshStandardMaterial({ color: 0x82653f, roughness: 0.95 });

{
  const FENCE_R = 11, N = 24, dA = TAU / N;
  for (let i = 0; i < N; i++) {
    const a = i * dA;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.14), postMat);
    post.position.set(FENCE_R * Math.sin(a), 0.66, FENCE_R * Math.cos(a));
    post.rotation.y = a;
    post.castShadow = true;
    world.add(post);
    const mid = a + dA / 2;
    const chordR = FENCE_R * Math.cos(dA / 2);
    for (const h of [0.58, 1.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2 * FENCE_R * Math.sin(dA / 2) + 0.05, 0.085, 0.05), woodMat);
      rail.position.set(chordR * Math.sin(mid), h, chordR * Math.cos(mid));
      rail.rotation.y = mid;
      rail.castShadow = true;
      world.add(rail);
    }
  }
}

{
  // Water trough + hay
  const trough = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 0.62), new THREE.MeshStandardMaterial({ color: 0x4c3a26, roughness: 0.9 }));
  shell.position.y = 0.32;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.48), new THREE.MeshStandardMaterial({ color: 0x3d738f, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.475;
  trough.add(shell, water);
  trough.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  trough.position.set(-8.9, 0, 4.7);
  trough.rotation.y = 0.8;
  world.add(trough);

  const hayMat = new THREE.MeshStandardMaterial({ color: 0xc9a94f, roughness: 1 });
  const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.62, 14), hayMat);
  h1.rotation.z = Math.PI / 2;
  h1.position.set(-8.1, 0.33, 3.8);
  const h2 = h1.clone();
  h2.position.set(-8.25, 0.97, 3.95);
  h1.castShadow = h2.castShadow = true;
  h1.receiveShadow = h2.receiveShadow = true;
  world.add(h1, h2);
}

const treeSway = [];
{
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f34, roughness: 0.95 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x3f6b2f, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x48793a, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x345d28, roughness: 0.95 }),
  ];
  const spots = [
    [16.5, 0.6], [20, -3.5], [18.5, 8.5], [-15, 12], [-19.5, -7], [-9, -17], [4, -18.5], [13, 15.5], [-18, 5], [22, 5.5],
  ];
  for (const [x, z] of spots) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 1.9, 10), trunkMat);
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    tree.add(trunk);
    const crown = new THREE.Group();
    const n = 3;
    for (let j = 0; j < n; j++) {
      const r = rand(0.75, 1.25) * (1 - j * 0.15);
      const leaf = ellipse(r, 1.25, 0.85, 1.1, leafMats[(Math.random() * leafMats.length) | 0], rand(-0.4, 0.4), 1.9 + j * 0.75, rand(-0.4, 0.4));
      leaf.castShadow = true;
      crown.add(leaf);
    }
    tree.add(crown);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(rand(0.85, 1.35));
    treeSway.push({ crown, ph: Math.random() * TAU });
    world.add(tree);
  }
}

{
  // Distant hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3a4a2e, roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.4;
    const hill = ellipse(rand(16, 26), 1, 0.14, 0.8, hillMat, Math.sin(a) * rand(56, 72), -2, Math.cos(a) * rand(56, 72));
    world.add(hill);
  }
}

{
  // Grass tufts (two crossed instanced quads)
  const gMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
  const gGeo = new THREE.PlaneGeometry(0.16, 0.26);
  gGeo.translate(0, 0.13, 0);
  const per = 480;
  const zones = (x, z) => {
    const r = Math.hypot(x, z);
    return !(r > TRACK_R - 0.9 && r < TRACK_R + 1.1) && r < 30 && Math.abs(r - 11) > 0.55;
  };
  for (let k = 0; k < 2; k++) {
    const im = new THREE.InstancedMesh(gGeo, gMat, per);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V3();
    const col = new THREE.Color();
    let placed = 0, guard = 0;
    while (placed < per && guard++ < 4000) {
      const x = rand(-30, 30), z = rand(-30, 30);
      if (!zones(x, z)) continue;
      e.set(0, Math.random() * TAU, 0);
      q.setFromEuler(e);
      const sc = rand(0.5, 1.15);
      s.set(sc, sc * rand(0.8, 1.3), sc);
      m.compose(_v1.set(x, 0, z), q, s);
      im.setMatrixAt(placed, m);
      col.setHSL(0.24 + rand(-0.02, 0.02), rand(0.4, 0.55), rand(0.2, 0.34));
      im.setColorAt(placed, col);
      placed++;
    }
    im.count = placed;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.receiveShadow = true;
    world.add(im);
  }
}

const clouds = [];
{
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  for (const [ox, oy, r, a] of [[52, 66, 30, 0.5], [78, 58, 24, 0.42], [64, 48, 20, 0.36]]) {
    const gr = g.createRadialGradient(ox, oy, 0, ox, oy, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 9; i++) {
    const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: rand(0.35, 0.6), depthWrite: false });
    const sp = new THREE.Sprite(sm);
    const sc = rand(9, 18);
    sp.scale.set(sc, sc * rand(0.35, 0.5), 1);
    sp.userData = { a: Math.random() * TAU, r: rand(22, 55), h: rand(17, 27), w: rand(0.004, 0.011) * (Math.random() < 0.5 ? 1 : -1) };
    sp.renderOrder = 1;
    clouds.push(sp);
    world.add(sp);
  }
}

// ----------------------------------------------------------------------------
// Butterflies
// ----------------------------------------------------------------------------
const butterflies = [];
{
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xe8862f, side: THREE.DoubleSide });
  const wingMat2 = new THREE.MeshBasicMaterial({ color: 0xf5f0e6, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const wg1 = new THREE.PlaneGeometry(0.11, 0.065); wg1.translate(0.055, 0, 0);
    const wg2 = new THREE.PlaneGeometry(0.11, 0.065); wg2.translate(-0.055, 0, 0);
    const m = i === 1 ? wingMat2 : wingMat;
    const w1 = new THREE.Mesh(wg1, m), w2 = new THREE.Mesh(wg2, m);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.09, 3, 6), new THREE.MeshBasicMaterial({ color: 0x241a12 }));
    body.rotation.x = Math.PI / 2;
    b.add(w1, w2, body);
    b.userData = {
      w1, w2, p1: Math.random() * TAU, p2: Math.random() * TAU, p3: Math.random() * TAU,
      cx: rand(-5, 5), cz: rand(-2, 8), r1: rand(2.5, 5), r2: rand(2.5, 5), prev: V3(),
    };
    butterflies.push(b);
    world.add(b);
  }
}

// ----------------------------------------------------------------------------
// Horse materials
// ----------------------------------------------------------------------------
const coatMat = new THREE.MeshStandardMaterial({ color: 0x8a5230, roughness: 0.72, metalness: 0 });
const coatDarkMat = new THREE.MeshStandardMaterial({ color: 0x6e4226, roughness: 0.75, metalness: 0 });
const maneMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.85, metalness: 0 });
const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2b211c, roughness: 0.45, metalness: 0.05 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8, metalness: 0 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1d120b, roughness: 0.2, metalness: 0.05 });
const noseMat = new THREE.MeshStandardMaterial({ color: 0x40291d, roughness: 0.6, metalness: 0 });

// ----------------------------------------------------------------------------
// Horse rig
//   horseRoot (moves in world)
//     └ bodyGroup (pitch/roll/bob pivot at hips)
//         ├ torso, neck chain → head, tail chain, 4 legs, 4 IK target anchors
// ----------------------------------------------------------------------------
const horseRoot = new THREE.Group();
scene.add(horseRoot);
const bodyGroup = new THREE.Group();
horseRoot.add(bodyGroup);
const BODY_PIVOT = V3(0, 1.26, -0.6); // hips — pitch/roll pivot

// Torso -----------------------------------------------------------------------
const barrel = ellipse(1, 0.38, 0.37, 0.63, coatMat, 0, 1.2, -0.05);
const chest = ellipse(1, 0.33, 0.4, 0.42, coatMat, 0, 1.16, 0.45);
barrel.userData.s0 = barrel.scale.clone();
chest.userData.s0 = chest.scale.clone();
const rump = ellipse(1, 0.42, 0.42, 0.5, coatMat, 0, 1.22, -0.62);
const withers = ellipse(1, 0.16, 0.14, 0.3, coatDarkMat, 0, 1.55, 0.24);
const belly = ellipse(1, 0.3, 0.2, 0.5, coatMat, 0, 0.9, -0.02);
bodyGroup.add(barrel, chest, rump, withers, belly);

// Neck chain -------------------------------------------------------------------
const neck1 = new THREE.Group();
neck1.position.set(0, 1.4, 0.42);
bodyGroup.add(neck1);
const neck1Mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.24, 6, 14), coatMat);
neck1Mesh.position.set(0, 0.18, 0);
neck1.add(neck1Mesh);
neck1.add(ellipse(1, 0.13, 0.17, 0.2, coatDarkMat, 0, 0.03, 0.02)); // withers blend

const neck2 = new THREE.Group();
neck2.position.set(0, 0.36, 0);
neck1.add(neck2);
const neck2Mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.2, 6, 14), coatMat);
neck2Mesh.position.set(0, 0.15, 0);
neck2.add(neck2Mesh);

// Head -------------------------------------------------------------------------
const head = new THREE.Group();
head.position.set(0, 0.34, 0);
neck2.add(head);

const skull = ellipse(1, 0.78, 0.95, 1.1, coatMat, 0, 0.02, 0.02);
head.add(skull);
head.add(ellipse(1, 0.62, 0.62, 0.95, coatMat, 0, -0.05, 0.16)); // jaw/cheek mass
const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.13, 6, 12), coatMat);
muzzle.position.set(0, -0.05, 0.27);
muzzle.rotation.x = Math.PI / 2 + 0.3;
head.add(muzzle);
head.add(ellipse(0.055, 1, 0.9, 1, noseMat, 0, -0.105, 0.4));
for (const s of [1, -1]) {
  const nostril = ellipse(0.02, 1, 1.3, 1, noseMat, s * 0.058, -0.1, 0.385);
  head.add(nostril);
  // eyes
  const eyePivot = new THREE.Group();
  eyePivot.position.set(s * 0.105, 0.05, 0.1);
  const eye = ellipse(0.037, 1, 1, 1, eyeMat, 0, 0, 0);
  const glint = ellipse(0.011, 1, 1, 1, new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.1 }), s * 0.008, 0.012, 0.03);
  eyePivot.add(eye, glint);
  head.add(eyePivot);
  head.userData['eye' + (s > 0 ? 'L' : 'R')] = eyePivot;
}
// blaze
const blaze = ellipse(0.13, 0.2, 0.42, 1, whiteMat, 0, 0.075, 0.13);
blaze.rotation.x = 0.18;
head.add(blaze);
// forelock
const forelock = ellipse(0.07, 0.55, 1.05, 0.8, maneMat, 0, 0.13, 0.02);
forelock.rotation.x = 0.5;
head.add(forelock);

// Ears --------------------------------------------------------------------------
const ears = [];
for (const s of [1, -1]) {
  const ear = new THREE.Group();
  ear.position.set(s * 0.088, 0.12, -0.04);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 10), coatMat);
  outer.position.y = 0.085;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.13, 8), noseMat);
  inner.position.set(0, 0.08, 0.012);
  ear.add(outer, inner);
  ear.rotation.z = -s * 0.28;
  ear.rotation.x = -0.1;
  ear.userData = { side: s, baseZ: -s * 0.28, baseX: -0.1, twitchT: -1 };
  head.add(ear);
  ears.push(ear);
}

// Mane --------------------------------------------------------------------------
const maneStrands = [];
{
  const spots1 = [[0.05, -0.09], [0.19, -0.105], [0.31, -0.115]];
  for (const [y, z] of spots1) {
    const m = ellipse(1, 0.055, 0.16, 0.1, maneMat, 0, y, z);
    m.rotation.x = 0.25;
    neck1.add(m); maneStrands.push(m);
  }
  const spots2 = [[0.05, -0.08], [0.16, -0.09], [0.28, -0.09]];
  for (const [y, z] of spots2) {
    const m = ellipse(1, 0.05, 0.14, 0.09, maneMat, 0, y, z);
    m.rotation.x = 0.3;
    neck2.add(m); maneStrands.push(m);
  }
}

// Tail --------------------------------------------------------------------------
const tailSegs = [];
{
  let parent = bodyGroup;
  let py = 1.5, pz = -0.94;
  const radii = [0.075, 0.062, 0.05, 0.038, 0.024];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, py, pz);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radii[i], 0.12, 4, 10), maneMat);
    mesh.position.y = 0.095;
    seg.add(mesh);
    parent.add(seg);
    tailSegs.push(seg);
    parent = seg;
    py = 0.19; pz = 0;
  }
  const root = tailSegs[0];
  root.rotation.x = -0.32;
}

// Legs ---------------------------------------------------------------------------
const legs = []; // FL, FR, HL, HR
const FRONT_LA = 0.57, FRONT_LB = 0.66, FRONT_LBV = 0.5;
const HIND_LA = 0.6, HIND_LB = 0.68, HIND_LBV = 0.52;

function buildLeg(name, side, isFront, rootY, rootZ, sock) {
  const pivot = new THREE.Group();
  pivot.position.set(side * (isFront ? 0.28 : 0.3), rootY, rootZ);
  bodyGroup.add(pivot);

  const La = isFront ? FRONT_LA : HIND_LA;
  const Lbv = isFront ? FRONT_LBV : HIND_LBV;

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(isFront ? 0.1 : 0.125, 0.062, La * 0.96, 12),
    coatMat
  );
  upper.position.set(0, -La / 2, 0);
  pivot.add(upper);
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(isFront ? 0.1 : 0.13, 14, 12), coatMat);
  shoulder.position.y = -0.02;
  pivot.add(shoulder);

  const sub = new THREE.Group();
  sub.position.set(0, -La, 0);
  pivot.add(sub);

  const knee = new THREE.Mesh(new THREE.SphereGeometry(isFront ? 0.068 : 0.075, 12, 10), coatMat);
  sub.add(knee);
  if (!isFront) { // hock (point of hock bump)
    const hock = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), coatDarkMat);
    hock.position.set(0, 0.01, -0.045);
    sub.add(hock);
  }

  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, Lbv * 0.96, 10), coatMat);
  lower.position.set(0, -Lbv / 2, 0);
  sub.add(lower);
  const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), coatMat);
  fetlock.position.set(0, -Lbv, 0);
  sub.add(fetlock);

  const foot = new THREE.Group();
  foot.position.set(0, -Lbv, 0);
  sub.add(foot);
  const pastern = new THREE.Mesh(new THREE.CylinderGeometry(sock ? 0.058 : 0.047, sock ? 0.062 : 0.052, 0.1, 10), sock ? whiteMat : coatMat);
  pastern.position.set(0, -0.05, 0.008);
  pastern.rotation.x = -0.14;
  foot.add(pastern);
  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.085, 10), hoofMat);
  hoof.position.set(0, -0.128, 0.028);
  hoof.rotation.x = -0.14;
  foot.add(hoof);
  const hoofTip = new THREE.Object3D();
  hoofTip.position.set(0, -0.17, 0.04);
  foot.add(hoofTip);

  const target = new THREE.Object3D(); // IK target, bodyGroup space
  bodyGroup.add(target);
  const foldAnchor = new THREE.Object3D(); // rearing fold pose anchor
  bodyGroup.add(foldAnchor);

  const leg = {
    name, side, isFront, apex: isFront ? 1 : -1,
    pivot, sub, hoofTip, target, foldAnchor,
    La, Lb: (isFront ? FRONT_LB : HIND_LB),
    rootX: side * (isFront ? 0.28 : 0.3), rootY, rootZ,
    restZ: isFront ? -0.02 : 0.06,
    planted: V3(0, 0, 0),
    takeoff: V3(),
    state: 'stance',
    foldLocal: V3(side * 0.24, 0.68, rootZ + 0.16),
  };
  legs.push(leg);
  return leg;
}

buildLeg('FL', +1, true, 1.22, 0.46, true);
buildLeg('FR', -1, true, 1.22, 0.46, false);
buildLeg('HL', +1, false, 1.26, -0.6, true);
buildLeg('HR', -1, false, 1.26, -0.6, false);

// shadows for the whole horse
const horseMeshes = [];
horseRoot.traverse((o) => {
  if (o.isMesh) { o.castShadow = true; horseMeshes.push(o); }
});

// Rest pose: hooves under their roots, on the ground
function legRestWorld(leg, out) {
  const h = horseRoot.rotation.y;
  out.set(
    horseRoot.position.x + Math.cos(h) * leg.rootX + Math.sin(h) * (leg.rootZ + leg.restZ),
    0,
    horseRoot.position.z - Math.sin(h) * leg.rootX + Math.cos(h) * (leg.rootZ + leg.restZ)
  );
  return out;
}
legs.forEach((l) => { legRestWorld(l, l.planted); l.takeoff.copy(l.planted); });

// ----------------------------------------------------------------------------
// Gait engine
// ----------------------------------------------------------------------------
// Leg order everywhere: FL, FR, HL, HR. Offsets are per-leg phase shifts.
const GAITS = {
  walk:   { f0: 0.85, f1: 1.15, stance: 0.62, lift: 0.1,  bob: 0.012, bobM: 2, pitch: 0.0,  sway: 0.05,  nod: 0.05, nodM: 2, offsets: [0, 0.5, 0.75, 0.25] },
  trot:   { f0: 1.35, f1: 1.65, stance: 0.5,  lift: 0.17, bob: 0.042, bobM: 2, pitch: 0.02, sway: 0.02,  nod: 0.04, nodM: 2, offsets: [0, 0.5, 0.5, 0] },
  canter: { f0: 1.35, f1: 1.6,  stance: 0.38, lift: 0.24, bob: 0.05,  bobM: 1, pitch: 0.055, sway: 0.03, nod: 0.07, nodM: 1, offsets: [0.65, 0.3, 0, 0.65] },
  gallop: { f0: 1.75, f1: 2.15, stance: 0.26, lift: 0.32, bob: 0.07,  bobM: 1, pitch: 0.11, sway: 0.02,  nod: 0.11, nodM: 1, offsets: [0.5, 0.25, 0, 0.75] },
};
const GAIT_BANDS = [
  { name: 'Walk', lo: 0.05, hi: 1.4, key: 'walk' },
  { name: 'Trot', lo: 1.4, hi: 2.8, key: 'trot' },
  { name: 'Canter', lo: 2.8, hi: 4.2, key: 'canter' },
  { name: 'Gallop', lo: 4.2, hi: 99, key: 'gallop' },
];

const gait = {
  name: 'Walk', key: 'walk', phase: 0,
  freq: 1.0, stance: 0.62, lift: 0.1, bob: 0.012, bobM: 2, pitch: 0, sway: 0.05, nod: 0.05, nodM: 2,
  offsets: [0, 0.5, 0.75, 0.25],
  bandTimer: 0, desiredKey: 'walk',
};

let vTarget = 1.1;   // m/s
let vCur = 0;        // m/s actual

function bandOf(v) {
  for (const b of GAIT_BANDS) if (v < b.hi) return b;
  return GAIT_BANDS[GAIT_BANDS.length - 1];
}

function updateGaitParams(dt) {
  // debounced gait selection
  const want = bandOf(vTarget).key;
  if (want !== gait.desiredKey) {
    gait.desiredKey = want;
    gait.bandTimer = 0;
  } else if (want !== gait.key) {
    gait.bandTimer += dt;
    if (gait.bandTimer > 0.45) {
      gait.key = want;
      gait.name = bandOf(vTarget).name;
    }
  } else {
    gait.bandTimer = 0;
  }

  const T = GAITS[gait.key];
  const b = GAIT_BANDS.find((x) => x.key === gait.key);
  const span = Math.max(0.01, b.hi - b.lo);
  const k = clamp((vTarget - b.lo) / span, 0, 1);
  const freqT = lerp(T.f0, T.f1, k);

  const lam = 2.2;
  gait.freq = damp(gait.freq, freqT, lam, dt);
  gait.stance = damp(gait.stance, T.stance, lam, dt);
  gait.lift = damp(gait.lift, T.lift * clamp(vCur / Math.max(0.4, b.lo * 2.4), 0.25, 1.3), lam, dt);
  gait.bob = damp(gait.bob, T.bob, lam, dt);
  gait.bobM = damp(gait.bobM, T.bobM, lam, dt);
  gait.pitch = damp(gait.pitch, T.pitch, lam, dt);
  gait.sway = damp(gait.sway, T.sway, lam, dt);
  gait.nod = damp(gait.nod, T.nod, lam, dt);
  gait.nodM = damp(gait.nodM, T.nodM, lam, dt);
  for (let i = 0; i < 4; i++) {
    let d = T.offsets[i] - gait.offsets[i];
    d -= Math.round(d); // shortest path around the cycle
    gait.offsets[i] += d * Math.min(1, 2.0 * dt);
  }
}

// stride length consistent with speed so planted hooves never slide:
//   distance body travels while hoof is down = v * stance * T = S
function strideLen() { return clamp(vCur * gait.stance / Math.max(0.2, gait.freq), 0.1, 2.0); }

// ----------------------------------------------------------------------------
// IK — two-bone solver in the sagittal (y-z) plane of the leg's parent space
//   θ1 = φ + s·α   (s = +1 → joint apex forward, i.e. front knee)
//   θ2 = θ1 − s·(π − γ)
//   rotation.x = −θ (positive x rotation swings the bone backward)
// ----------------------------------------------------------------------------
function solveLeg(leg) {
  const tp = leg.target.position;
  const u = tp.z - leg.rootZ;                    // fore/aft offset from root
  const down = leg.rootY - tp.y;                 // downward distance
  let d = Math.hypot(u, Math.max(down, 0.02));
  const maxR = leg.La + leg.Lb - 0.004;
  const minR = Math.abs(leg.La - leg.Lb) + 0.05;
  d = clamp(d, minR, maxR);
  const phi = Math.atan2(u, Math.max(down, 0.02));
  const alpha = Math.acos(clamp((leg.La * leg.La + d * d - leg.Lb * leg.Lb) / (2 * leg.La * d), -1, 1));
  const gamma = Math.acos(clamp((leg.La * leg.La + leg.Lb * leg.Lb - d * d) / (2 * leg.La * leg.Lb), -1, 1));
  const s = leg.apex;
  const th1 = phi + s * alpha;
  leg.pivot.rotation.x = -th1;
  leg.sub.rotation.x = s * (Math.PI - gamma);
}

// ----------------------------------------------------------------------------
// Behaviors / interaction state
// ----------------------------------------------------------------------------
let rearState = null;       // { t, total, prevV }
let grazeState = null;      // { t, hold }
let idleTime = 0;
let petTimer = 0;
let blinkNext = rand(2, 5), blinkT = -1;
let tailSwishT = 0, tailSwishAmp = 0;
let navTarget = null;
let steerManual = 0, manualAge = 99;
let camMode = 'free';
const keys = {};

horseRoot.position.set(0, 0, TRACK_R);
horseRoot.rotation.y = Math.PI / 2; // tangent to the track

// dust ----------------------------------------------------------------------
const dustPool = [];
{
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(190,170,140,0.55)');
  gr.addColorStop(1, 'rgba(190,170,140,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  for (let i = 0; i < 70; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    dustPool.push({ sp, vel: V3(), life: 0, max: 1, grow: 1 });
    scene.add(sp);
  }
}
function spawnDust(pos, n, strength) {
  for (let i = 0; i < dustPool.length && n > 0; i++) {
    const d = dustPool[i];
    if (d.life > 0) continue;
    d.life = d.max = rand(0.5, 0.9);
    d.grow = rand(0.5, 1.1) * strength;
    d.sp.position.copy(pos).add(_v1.set(rand(-0.06, 0.06), 0.05, rand(-0.06, 0.06)));
    d.sp.scale.setScalar(rand(0.1, 0.2));
    d.vel.set(rand(-0.25, 0.25), rand(0.25, 0.7) * strength, rand(-0.25, 0.25));
    d.sp.visible = true;
    n--;
  }
}
function updateDust(dt) {
  for (const d of dustPool) {
    if (d.life <= 0) continue;
    d.life -= dt;
    if (d.life <= 0) { d.sp.visible = false; d.sp.material.opacity = 0; continue; }
    d.sp.position.addScaledVector(d.vel, dt);
    d.vel.multiplyScalar(Math.exp(-1.8 * dt));
    d.sp.scale.addScalar(d.grow * dt);
    d.sp.material.opacity = 0.42 * (d.life / d.max);
  }
}

// hearts -----------------------------------------------------------------------
const hearts = [];
{
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#ff5f8f';
  g.shadowColor = 'rgba(255,95,143,0.8)';
  g.shadowBlur = 8;
  g.beginPath();
  g.moveTo(32, 54);
  g.bezierCurveTo(6, 36, 10, 12, 32, 22);
  g.bezierCurveTo(54, 12, 58, 36, 32, 54);
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    sp.scale.setScalar(0.22);
    hearts.push({ sp, life: 0 });
    scene.add(sp);
  }
}
function spawnHearts(pos) {
  for (const h of hearts) {
    if (h.life > 0) continue;
    h.life = 1.3;
    h.sp.position.copy(pos).add(_v1.set(rand(-0.25, 0.25), rand(0, 0.2), rand(-0.25, 0.25)));
    h.sp.visible = true;
  }
}
function updateHearts(dt) {
  for (const h of hearts) {
    if (h.life <= 0) continue;
    h.life -= dt;
    if (h.life <= 0) { h.sp.visible = false; continue; }
    h.sp.position.y += dt * 0.55;
    h.sp.material.opacity = Math.min(1, h.life * 1.6);
  }
}

// nav marker -------------------------------------------------------------------
const navMarker = new THREE.Group();
{
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.34, 36),
    new THREE.MeshBasicMaterial({ color: 0xd9a253, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 16),
    new THREE.MeshBasicMaterial({ color: 0xd9a253, transparent: true, opacity: 0.9 })
  );
  dot.rotation.x = -Math.PI / 2;
  navMarker.add(ring, dot);
  navMarker.position.y = 0.03;
  navMarker.visible = false;
  scene.add(navMarker);
}

// ----------------------------------------------------------------------------
// UI wiring
// ----------------------------------------------------------------------------
const ui = {
  gaitLabel: document.getElementById('gaitLabel'),
  speedLabel: document.getElementById('speedLabel'),
  timeLabel: document.getElementById('timeLabel'),
  statusGait: document.getElementById('statusGait'),
  statusSpeed: document.getElementById('statusSpeed'),
  statusBeats: document.getElementById('statusBeats'),
  speedSlider: document.getElementById('speedSlider'),
  timeSlider: document.getElementById('timeSlider'),
};

function syncSlider() {
  ui.speedSlider.value = vTarget;
  ui.speedSlider.style.setProperty('--fill', (vTarget / 6 * 100) + '%');
  ui.speedLabel.textContent = vTarget.toFixed(1) + ' m/s';
  for (const b of document.querySelectorAll('.btn.gait')) {
    b.classList.toggle('active', bandOf(parseFloat(b.dataset.speed)).key === bandOf(vTarget).key);
  }
}
document.querySelectorAll('.btn.gait').forEach((b) => {
  b.addEventListener('click', () => {
    vTarget = parseFloat(b.dataset.speed);
    navTarget = null; navMarker.visible = false;
    syncSlider();
  });
});
ui.speedSlider.addEventListener('input', () => {
  vTarget = parseFloat(ui.speedSlider.value);
  navTarget = null; navMarker.visible = false;
  syncSlider();
});

function fmtTime(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
function syncTime() {
  ui.timeSlider.style.setProperty('--fill', (parseFloat(ui.timeSlider.value) / 24 * 100) + '%');
  ui.timeLabel.textContent = fmtTime(parseFloat(ui.timeSlider.value));
  updateDayCycle(parseFloat(ui.timeSlider.value));
}
ui.timeSlider.addEventListener('input', syncTime);

document.querySelectorAll('.btn.cam').forEach((b) => {
  b.addEventListener('click', () => setCamMode(b.dataset.cam));
});
function setCamMode(m) {
  camMode = m;
  controls.enabled = m === 'free';
  document.querySelectorAll('.btn.cam').forEach((x) => x.classList.toggle('active', x.dataset.cam === m));
  if (m === 'free') {
    controls.target.copy(_v1.copy(horseRoot.position).add(_v2.set(0, 1.1, 0)));
    controls.update();
  }
}
document.getElementById('rearBtn').addEventListener('click', startRear);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space') { vTarget = 0; navTarget = null; navMarker.visible = false; syncSlider(); e.preventDefault(); }
  if (e.code === 'KeyR') startRear();
  const digits = { Digit1: 0, Digit2: 1.1, Digit3: 2.3, Digit4: 3.5, Digit5: 5.2 };
  if (digits[e.code] !== undefined) { vTarget = digits[e.code]; navTarget = null; navMarker.visible = false; syncSlider(); }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// pointer: click = pet / navigate ----------------------------------------------
let pdown = null;
renderer.domElement.addEventListener('pointerdown', (e) => { pdown = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!pdown) return;
  const moved = Math.hypot(e.clientX - pdown.x, e.clientY - pdown.y);
  const quick = performance.now() - pdown.t < 450;
  if (pdown.b === 0 && moved < 7 && quick) handleClick(e.clientX, e.clientY);
  pdown = null;
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (pdown && Math.hypot(e.clientX - pdown.x, e.clientY - pdown.y) > 7) manualAge = 0;
});

const raycaster = new THREE.Raycaster();
function handleClick(px, py) {
  const r = renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera(
    new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -(((py - r.top) / r.height) * 2 - 1)),
    camera
  );
  const hits = raycaster.intersectObjects([horseRoot, ground], true);
  if (!hits.length) return;
  const hit = hits[0];
  if (hit.object === ground || !hit.object.userData.horse) {
    let p = hit.point.clone();
    if (p.length() > 10.4) p.setLength(10.4);
    if (rearState) return;
    navTarget = p;
    navMarker.position.copy(p).setY(0.03);
    navMarker.visible = true;
    if (vTarget < 1.1) { vTarget = 1.1; syncSlider(); }
    grazeState = null;
  } else {
    // pet the horse
    petTimer = 3.6;
    grazeState = null;
    head.getWorldPosition(_v1);
    spawnHearts(_v1.add(_v2.set(0, 0.35, 0)));
  }
}
// tag horse meshes so we can distinguish hits (ground is separate)
horseMeshes.forEach((m) => { m.userData.horse = true; });
ground.userData.ground = true;

// ----------------------------------------------------------------------------
// Rear behavior
// ----------------------------------------------------------------------------
function startRear() {
  if (rearState) return;
  rearState = { t: 0, up: 0.55, hold: 1.25, down: 0.7, prevV: vTarget };
  // pin hind hooves where they are
  for (const leg of legs) {
    leg.hoofTip.getWorldPosition(leg.planted);
  }
}
function rearW(st) {
  const { t, up, hold, down } = st;
  if (t < up) return smooth(t / up);
  if (t < up + hold) return 1;
  const d = t - up - hold;
  return d >= down ? 0 : smooth(1 - d / down);
}

// ----------------------------------------------------------------------------
// Main update
// ----------------------------------------------------------------------------
const clock = new THREE.Clock();
let t = 0;
syncSlider();
syncTime();

// body transform temps
const _eul = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _pivot = BODY_PIVOT;

function update(dt) {
  t += dt;
  manualAge += dt;

  // ---- speed & steering input ----------------------------------------------
  if (keys.KeyW || keys.ArrowUp) { vTarget = clamp(vTarget + dt * 2.2, 0, 6); navTarget = null; navMarker.visible = false; syncSlider(); }
  if (keys.KeyS || keys.ArrowDown) { vTarget = clamp(vTarget - dt * 2.2, 0, 6); navTarget = null; navMarker.visible = false; syncSlider(); }
  steerManual = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
  if (steerManual !== 0) manualAge = 0;

  if (rearState) {
    rearState.t += dt;
    if (rearState.t >= rearState.up + rearState.hold + rearState.down) {
      // finish: plant everything where it is
      for (const leg of legs) {
        leg.hoofTip.getWorldPosition(leg.planted);
        leg.state = 'stance';
      }
      vTarget = rearState.prevV;
      rearState = null;
      syncSlider();
    }
  }

  const rearActive = !!rearState;
  const rw = rearActive ? rearW(rearState) : 0;

  if (rearActive) vCur = damp(vCur, 0, 6, dt);
  else vCur = damp(vCur, vTarget, 1.3, dt);

  // ---- heading ---------------------------------------------------------------
  const pos = horseRoot.position;
  const h = horseRoot.rotation.y;
  let steer = steerManual;

  if (navTarget && !rearActive) {
    const dx = navTarget.x - pos.x, dz = navTarget.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    const err = angNorm(desired - h);
    steer = clamp(err * 2.6, -1, 1);
    if (dist < 0.55) {
      navTarget = null;
      navMarker.visible = false;
      vTarget = 0;
      syncSlider();
    }
    // slow for the turn if sharply off-course
    if (Math.abs(err) > 1.2 && vCur > 1.6) { vTarget = 1.6; syncSlider(); }
  } else if (!steerManual && vTarget > 0.05 && manualAge > 3 && !rearActive) {
    // autonomous paddock exercise: follow the worn circular track
    const a = Math.atan2(pos.x, pos.z);
    const r = Math.hypot(pos.x, pos.z);
    const tangent = a + Math.PI / 2; // CCW direction of travel (heading angle)
    const err = (r - TRACK_R) * 0.55;
    const desired = tangent + clamp(err, -0.5, 0.5);
    steer = clamp(angNorm(desired - h) * 2.2, -1, 1);
  }

  // keep inside the paddock
  const rr = Math.hypot(pos.x, pos.z);
  if (rr > 10.5) {
    pos.setLength(10.5);
    const inward = Math.atan2(-pos.x, -pos.z);
    steer = clamp(angNorm(inward - h) * 3, -1, 1);
  }

  const omega = steer * clamp(0.6 + vCur * 0.3, 0.6, 1.7);
  horseRoot.rotation.y = h + (rearActive ? steer * 0.15 * dt : omega * dt);

  // ---- advance ---------------------------------------------------------------
  const h2 = horseRoot.rotation.y;
  const fwdX = Math.sin(h2), fwdZ = Math.cos(h2);
  if (!rearActive) {
    pos.x += fwdX * vCur * dt;
    pos.z += fwdZ * vCur * dt;
  }

  // ---- gait ------------------------------------------------------------------
  updateGaitParams(dt);
  const moving = vCur > 0.05 && !rearActive;
  if (moving) gait.phase = (gait.phase + gait.freq * dt) % 1;
  const S = strideLen();

  // ---- body transform (bob / sway / pitch about hips) -------------------------
  const gaitF = clamp(vCur / 0.4, 0, 1);
  let bob = moving ? Math.sin(TAU * gait.phase * gait.bobM) * gait.bob * gaitF : 0;
  bob += Math.sin(t * TAU * 0.22) * 0.004; // breathing contribution to body
  let pitch = moving ? -Math.cos(TAU * gait.phase) * gait.pitch * gaitF : 0;
  let roll = moving ? Math.sin(TAU * gait.phase * gait.bobM) * gait.sway * gaitF : 0;
  roll += -omega * vCur * 0.05; // lean into turns

  // rear pose (about hips)
  pitch = lerp(pitch, -0.72, rw);
  bob = lerp(bob, 0, rw);
  roll = lerp(roll, 0, rw);

  _eul.set(pitch, 0, roll);
  _quat.setFromEuler(_eul);
  bodyGroup.quaternion.copy(_quat);
  // pivot math: position = pivot − Rot·pivot + (0, bob, 0)
  _v1.copy(_pivot).applyQuaternion(_quat);
  bodyGroup.position.set(_pivot.x - _v1.x, _pivot.y - _v1.y + bob, _pivot.z - _v1.z);

  // refresh the whole hierarchy top-down so worldToLocal/getWorldPosition
  // see this frame's transforms (updateMatrixWorld does NOT re-compose parents)
  horseRoot.updateMatrixWorld(true);

  // ---- legs --------------------------------------------------------------------
  const stanceF = gait.stance;
  for (let i = 0; i < 4; i++) {
    const leg = legs[i];

    if (rearActive) {
      if (leg.isFront) {
        // fold the forelegs up in front, with a gentle paddling motion
        leg.foldAnchor.position.set(
          lerp(leg.rootX, leg.foldLocal.x, rw),
          lerp(0, leg.foldLocal.y, rw),
          lerp(leg.rootZ + leg.restZ, leg.foldLocal.z + Math.sin(t * 7) * 0.07 * rw, rw)
        );
        leg.foldAnchor.getWorldPosition(leg.target.position);
        // convert world → bodyGroup local for the solver
        leg.target.position.copy(bodyGroup.worldToLocal(leg.target.position));
      } else {
        leg.target.position.copy(bodyGroup.worldToLocal(leg.planted));
      }
      solveLeg(leg);
      continue;
    }

    if (!moving) {
      // idle: hooves stay put, gently re-centered under the body
      legRestWorld(leg, _v2);
      leg.planted.lerp(_v2, 1 - Math.exp(-1.1 * dt));
      leg.target.position.copy(bodyGroup.worldToLocal(leg.planted));
      leg.state = 'stance';
      solveLeg(leg);
      continue;
    }

    const tau = (gait.phase + gait.offsets[i]) % 1;
    if (tau < stanceF) {
      // stance — hoof pinned to the world
      if (leg.state !== 'stance') {
        leg.hoofTip.getWorldPosition(leg.planted);
        leg.state = 'stance';
        // hoof-strike dust at speed
        if (vCur > 3.1) spawnDust(leg.planted, 4, clamp((vCur - 3) * 0.4, 0.15, 0.8));
      }
      leg.target.position.copy(bodyGroup.worldToLocal(leg.planted));
    } else {
      // swing — arc from takeoff to a predicted landing point
      if (leg.state !== 'swing') {
        leg.takeoff.copy(leg.planted);
        leg.state = 'swing';
      }
      const s = (tau - stanceF) / Math.max(0.08, 1 - stanceF);
      const remainT = (1 - s) * (1 - stanceF) / Math.max(0.2, gait.freq);
      // predicted landing point, in world space: under the leg root, S/2 ahead,
      // plus the distance the body will travel during the remaining swing
      const ahead = vCur * remainT + S * 0.5 + leg.rootZ + leg.restZ;
      _v3.set(
        pos.x + Math.cos(h2) * leg.rootX + fwdX * ahead,
        Math.max(0.012, Math.sin(Math.PI * s) * gait.lift * (0.4 + gaitF * 0.6)),
        pos.z - Math.sin(h2) * leg.rootX + fwdZ * ahead
      );
      const ss = smooth(s);
      _v3.x = lerp(leg.takeoff.x, _v3.x, ss);
      _v3.z = lerp(leg.takeoff.z, _v3.z, ss);
      leg.target.position.copy(bodyGroup.worldToLocal(_v3));
      leg.planted.copy(_v3).setY(0); // keep planted in sync for next takeoff
    }
    solveLeg(leg);
  }

  // sustained dust kick at gallop
  if (vCur > 4.3 && Math.random() < dt * 14) {
    const leg = legs[2 + ((Math.random() * 2) | 0)];
    leg.hoofTip.getWorldPosition(_v2);
    _v2.y = 0.05;
    spawnDust(_v2, 2, 0.35);
  }

  // ---- idle / graze / pet timers ------------------------------------------------
  if (!moving && !rearActive) {
    idleTime += dt;
    if (!grazeState && idleTime > 7 && petTimer <= 0 && Math.random() < dt * 0.15) {
      grazeState = { t: 0, hold: rand(5, 9) };
    }
  } else {
    idleTime = 0;
    grazeState = null;
  }
  let grazeW = 0;
  if (grazeState) {
    grazeState.t += dt;
    if (grazeState.t < 1.6) grazeW = smooth(grazeState.t / 1.6);
    else if (grazeState.t < 1.6 + grazeState.hold) grazeW = 1;
    else if (grazeState.t < 2.6 + grazeState.hold) grazeW = smooth(1 - (grazeState.t - 1.6 - grazeState.hold));
    else grazeState = null;
  }
  if (petTimer > 0) petTimer -= dt;
  const petF = clamp(petTimer / 3.6, 0, 1);

  // ---- neck & head ----------------------------------------------------------------
  // base pose
  let n1 = 0.55, n2 = 0.25, hd = -0.35;

  // gait nodding
  if (moving) {
    const nod = Math.sin(TAU * (gait.phase * gait.nodM + 0.3)) * gait.nod * gaitF;
    n1 += nod * 0.6;
    hd += nod;
    const gallopF = clamp((vCur - 4) / 1.5, 0, 1);
    const canterF = clamp((vCur - 2.6) / 1.4, 0, 1) - gallopF;
    n1 += 0.28 * gallopF + 0.06 * canterF;   // extend neck forward-down
    hd += 0.1 * gallopF;
  }
  // rear: raise the neck
  n1 = lerp(n1, 0.05, rw);
  hd = lerp(hd, -0.75, rw);
  n2 = lerp(n2, 0.05, rw);

  // grazing: lower the head to the grass
  n1 = lerp(n1, 1.9, grazeW);
  n2 = lerp(n2, -0.2, grazeW);
  hd = lerp(hd, -1.15, grazeW);
  if (grazeW > 0.6) hd += Math.sin(t * 3.1) * 0.05 * grazeW; // sniffing

  // head tracking toward camera when idle / being petted
  let yaw = 0;
  if (vCur < 0.3 && rw < 0.2) {
    _v1.copy(camera.position);
    horseRoot.worldToLocal(_v1);
    yaw = clamp(Math.atan2(_v1.x, Math.max(0.3, _v1.z)) * 0.55, -0.6, 0.6);
    const track = 0.25 + petF * 0.85;
    yaw *= track * (1 - grazeW);
    n1 = lerp(n1, n1 - 0.08 * petF, petF);
  }

  neck1.rotation.x = n1;
  neck2.rotation.x = n2;
  head.rotation.x = hd;
  neck1.rotation.y = damp(neck1.rotation.y, yaw * 0.6, 3, dt);
  head.rotation.y = damp(head.rotation.y, yaw * 0.4, 3, dt);

  // ---- breathing --------------------------------------------------------------------
  const breathRate = 0.22 + clamp(vCur * 0.09, 0, 0.35);
  const br = Math.sin(t * TAU * breathRate);
  const bs = barrel.userData.s0, cs = chest.userData.s0;
  barrel.scale.set(bs.x * (1 + br * 0.015), bs.y * (1 + br * 0.03), bs.z * (1 + br * 0.02));
  chest.scale.set(cs.x * (1 + br * 0.01), cs.y * (1 + br * 0.012), cs.z * (1 + br * 0.012));

  // ---- blink ------------------------------------------------------------------------
  blinkNext -= dt;
  if (blinkNext <= 0) { blinkT = 0.13; blinkNext = rand(2.2, 6) * (petF > 0 ? 0.4 : 1); }
  if (blinkT >= 0) blinkT -= dt;
  const blinkS = blinkT >= 0 ? 1 - Math.sin(Math.PI * (1 - blinkT / 0.13)) * 0.92 : 1;
  head.userData.eyeL.scale.y = head.userData.eyeR.scale.y = Math.max(0.08, blinkS);

  // ---- ears ---------------------------------------------------------------------------
  const earBack = clamp(vCur * 0.16, 0, 0.62) * (1 - rw) * (1 - grazeW) - petF * 0.25;
  for (const ear of ears) {
    const u = ear.userData;
    if (u.twitchT < 0 && Math.random() < dt * 0.35) u.twitchT = 0;
    if (u.twitchT >= 0) {
      u.twitchT += dt;
      if (u.twitchT > 0.5) u.twitchT = -1;
    }
    const tw = u.twitchT >= 0 ? Math.sin(u.twitchT * 13) * Math.exp(-u.twitchT * 3) * 0.4 : 0;
    ear.rotation.x = u.baseX + earBack + tw + Math.sin(t * 1.3 + u.side * 2) * 0.03;
    ear.rotation.z = u.baseZ + (petF > 0 ? Math.sin(t * 9 + u.side) * 0.06 * petF : 0);
  }

  // ---- tail ------------------------------------------------------------------------------
  tailSwishT -= dt;
  if (tailSwishT < 0) { tailSwishT = rand(4, 9); tailSwishAmp = rand(0.6, 1); }
  const swish = tailSwishAmp;
  const baseLift = 0.32 + clamp((vCur - 2.6) * 0.28, 0, 0.6) + rw * 0.5 + petF * 0.15;
  const canterF2 = clamp((vCur - 2.6) / 1.6, 0, 1);
  for (let i = 0; i < tailSegs.length; i++) {
    const seg = tailSegs[i];
    if (i === 0) {
      seg.rotation.x = damp(seg.rotation.x, -baseLift, 4, dt);
    } else {
      seg.rotation.x = -0.05 + Math.sin(t * TAU * (0.35 + canterF2 * 0.4) - i * 0.8) * (0.05 + 0.1 * swish) * (1 + petF);
    }
    seg.rotation.z = Math.sin(t * TAU * 0.5 - i * 0.7) * (0.06 + 0.12 * swish) * (1 + petF * 1.5);
  }

  // ---- mane -------------------------------------------------------------------------------
  for (let i = 0; i < maneStrands.length; i++) {
    maneStrands[i].rotation.z = Math.sin(t * 3 + i * 0.9) * (0.02 + clamp(vCur * 0.02, 0, 0.09));
  }

  // ---- environment -------------------------------------------------------------------------
  skyUniforms.uTime.value = t;
  for (const c of clouds) {
    const u = c.userData;
    u.a += u.w * dt;
    c.position.set(Math.sin(u.a) * u.r, u.h, Math.cos(u.a) * u.r);
  }
  for (const tr of treeSway) {
    tr.crown.rotation.z = Math.sin(t * 0.55 + tr.ph) * 0.016;
    tr.crown.rotation.x = Math.cos(t * 0.42 + tr.ph) * 0.012;
  }
  for (const b of butterflies) {
    const u = b.userData;
    _v1.set(
      u.cx + Math.sin(t * 0.31 + u.p1) * u.r1,
      1.5 + Math.sin(t * 0.53 + u.p2) * 0.55,
      u.cz + Math.sin(t * 0.23 + u.p3) * u.r2
    );
    b.position.copy(_v1);
    const flap = Math.sin(t * 16 + u.p1) * 0.85;
    u.w1.rotation.z = flap;
    u.w2.rotation.z = -flap;
    b.rotation.y = Math.atan2(_v1.x - u.prev.x, _v1.z - u.prev.z);
    u.prev.copy(_v1);
  }
  if (navMarker.visible) {
    const p = 1 + Math.sin(t * 6) * 0.12;
    navMarker.scale.setScalar(p);
    navMarker.children.forEach((c) => { c.material.opacity = 0.55 + Math.sin(t * 6) * 0.3; });
  }
  updateDust(dt);
  updateHearts(dt);

  // ---- camera -------------------------------------------------------------------------------
  if (camMode === 'free') {
    // drift the orbit target along if the horse wanders far from it
    const d = controls.target.distanceTo(pos);
    if (d > 9) {
      controls.target.lerp(_v1.copy(pos).add(_v2.set(0, 1.1, 0)), 1 - Math.exp(-0.6 * dt));
    }
    controls.update();
  } else if (camMode === 'follow') {
    _v1.set(pos.x - fwdX * 5.2, 2.55, pos.z - fwdZ * 5.2);
    camera.position.lerp(_v1, 1 - Math.exp(-3 * dt));
    camera.lookAt(pos.x + fwdX * 1.2, 1.35, pos.z + fwdZ * 1.2);
  } else {
    const ang = t * 0.075;
    const rad = 8.5 + Math.sin(t * 0.11) * 2.2;
    _v1.set(pos.x + Math.sin(ang) * rad, 1.9 + Math.sin(t * 0.09) * 1.1, pos.z + Math.cos(ang) * rad);
    camera.position.lerp(_v1, 1 - Math.exp(-2 * dt));
    camera.lookAt(pos.x, 1.25, pos.z);
  }

  // ---- HUD -----------------------------------------------------------------------------------
  ui.gaitLabel.textContent = vCur < 0.05 ? 'Resting' : gait.name;
  ui.statusGait.textContent = vCur < 0.05 ? (grazeW > 0.5 ? 'Grazing' : 'Resting') : gait.name;
  ui.statusSpeed.textContent = vCur.toFixed(1);
  ui.statusBeats.textContent = Math.round(gait.freq * 60) + ' spm';
}

// ----------------------------------------------------------------------------
// Animation loop
// ----------------------------------------------------------------------------
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  try {
    update(dt);
    renderer.render(scene, camera);
    if (!window.__appReady) {
      window.__appReady = true;
      document.getElementById('boot').classList.add('hidden');
    }
  } catch (err) {
    renderer.setAnimationLoop(null);
    console.error(err);
    const msg = document.getElementById('bootMsg');
    if (msg) msg.textContent = 'Runtime error: ' + err.message + ' (see console)';
    document.getElementById('boot')?.classList.remove('hidden');
  }
});
