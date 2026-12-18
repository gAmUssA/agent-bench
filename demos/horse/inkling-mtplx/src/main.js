import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createHorse } from './horse.js';

// ---------------------------------------------------------------- setup ---
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Gradient sky background (canvas texture)
function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#3d6ea8');
  g.addColorStop(0.42, '#7db3dd');
  g.addColorStop(0.72, '#cfe6f2');
  g.addColorStop(1.0, '#e8eed9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
scene.background = skyTexture();
scene.fog = new THREE.Fog(0xd7e4ee, 26, 64);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(4.1, 2.35, 5.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.38, 0.2);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.2;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.7;

// ---------------------------------------------------------------- lights ---
const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x5c7a4a, 0.85);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(7, 11, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -9;
sun.shadow.camera.right = 9;
sun.shadow.camera.top = 9;
sun.shadow.camera.bottom = -9;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0004;
scene.add(sun);

const fill = new THREE.DirectionalLight(0xaac4e8, 0.5);
fill.position.set(-6, 4, -6);
scene.add(fill);

// ------------------------------------------------------------- environment ---
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(30, 64),
  new THREE.MeshStandardMaterial({ color: 0x74a24e, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Dirt arena ring under the horse
const arena = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 48),
  new THREE.MeshStandardMaterial({ color: 0x9b7c56, roughness: 0.95 })
);
arena.rotation.x = -Math.PI / 2;
arena.position.y = 0.012;
arena.receiveShadow = true;
scene.add(arena);

// Scattered tufts of grass
const tuftGeo = new THREE.ConeGeometry(0.09, 0.3, 6);
const tuftMat = new THREE.MeshStandardMaterial({ color: 0x5d8c3a, roughness: 1 });
for (let i = 0; i < 60; i++) {
  const t = new THREE.Mesh(tuftGeo, tuftMat);
  const a = Math.random() * Math.PI * 2;
  const r = 4.2 + Math.random() * 22;
  t.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
  t.rotation.y = Math.random() * Math.PI;
  t.scale.setScalar(0.7 + Math.random() * 1.3);
  t.castShadow = false;
  scene.add(t);
}

// Trees
function tree(x, z, s) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.6 * s, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.95 })
  );
  trunk.position.y = 0.8 * s;
  trunk.castShadow = true;
  tree.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3f7031).offsetHSL(0, 0, Math.random() * 0.08), roughness: 1 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry((1.5 - i * 0.32) * s, 1.35 * s, 8), leafMat);
    cone.position.y = (1.7 + i * 0.75) * s;
    cone.castShadow = true;
    tree.add(cone);
  }
  tree.position.set(x, 0, z);
  scene.add(tree);
}
tree(-8.5, -6.5, 1.35); tree(7.8, -5.5, 1.1); tree(-6.2, 5.8, 1.05);
tree(9.2, 4.2, 1.45); tree(1.5, -9.5, 1.2); tree(-12, 0.5, 1.5); tree(12.5, 0.8, 1.0);

// Rocks
const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.95 });
[[4.8, 3.6, 0.5], [-4.4, 2.8, 0.35], [3.2, -4.6, 0.42]].forEach(([x, z, s]) => {
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat);
  rock.position.set(x, s * 0.4, z);
  rock.scale.y = 0.65;
  rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  rock.castShadow = true;
  scene.add(rock);
});

// Clouds: soft flattened sphere clusters
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: false });
function cloud(x, y, z, s) {
  const g = new THREE.Group();
  [[0, 0, 0, 1], [0.9, 0.1, 0.2, 0.7], [-0.9, 0.05, -0.1, 0.75], [0.3, 0.35, 0, 0.55]].forEach(([dx, dy, dz, k]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), cloudMat);
    m.position.set(dx, dy, dz);
    m.scale.set(k * 1.15, k * 0.5, k * 0.8);
    g.add(m);
  });
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
const clouds = [cloud(-11, 11, -14, 2.4), cloud(10, 13, -18, 3.0), cloud(2, 12, 16, 2.0), cloud(-14, 10, 8, 2.2)];

// Soft radial contact shadow beneath the horse (grounding cue)
function contactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  g.addColorStop(0.0, 'rgba(20,14,8,0.42)');
  g.addColorStop(0.55, 'rgba(20,14,8,0.20)');
  g.addColorStop(1.0, 'rgba(20,14,8,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}
const contactShadow = new THREE.Mesh(
  new THREE.CircleGeometry(2.6, 40),
  new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.y = 0.02;
scene.add(contactShadow);

// ---------------------------------------------------------------- horse ---
const horse = createHorse();
scene.add(horse.group);

// -------------------------------------------------------------- state ---
// rad/s stride rate, leg swing amplitude (rad), body bob height, neck tilt, neck motion amplitude
const gaits = {
  stand:  { rate: 0.0, amp: 0.0,  bob: 0.014, neck: 0.82, neckAmp: 0.035 },
  walk:   { rate: 7.0, amp: 0.36, bob: 0.030, neck: 0.86, neckAmp: 0.075 },
  gallop: { rate: 11.5, amp: 0.60, bob: 0.085, neck: 0.78, neckAmp: 0.125 },
};
let gait = 'stand';
let stride = 0;          // stride phase (rad)
let headToss = 0;        // ear-flick head toss timer
let earTwitch = 0;
let nextEarTwitch = 2.5;

const order = ['stand', 'walk', 'gallop'];

function setGait(name) {
  gait = name;
  document.querySelectorAll('.btn').forEach((b) => b.classList.toggle('active', b.dataset.gait === name));
}
document.querySelectorAll('.btn').forEach((b) => b.addEventListener('click', () => setGait(b.dataset.gait)));

// ------------------------------------------------------------- pointer ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;
let downTime = 0;
let lastInteract = 0;

function hitTest(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(horse.group, true);
  if (hits.length === 0) return null;
  let o = hits[0].object;
  while (o) {
    if (o === horse.head || o === horse.neck) return 'head';
    if (o === horse.group) return 'body';
    o = o.parent;
  }
  return 'body';
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
  downTime = performance.now();
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  const quick = performance.now() - downTime < 400;
  downPos = null;
  lastInteract = performance.now();
  controls.autoRotate = false;
  if (moved > 6 || !quick) return; // it was a drag
  const hit = hitTest(e);
  if (hit === 'head') {
    earTwitch = 1.0;
    headToss = 1.0;
  } else if (hit === 'body') {
    const i = order.indexOf(gait);
    setGait(order[(i + 1) % order.length]);
  }
});
controls.addEventListener('start', () => { controls.autoRotate = false; lastInteract = performance.now(); });
controls.addEventListener('end', () => { lastInteract = performance.now(); });

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    const i = order.indexOf(gait);
    setGait(order[(i + 1) % order.length]);
  }
  if (e.code === 'KeyE') { earTwitch = 1.0; headToss = 1.0; }
});

// -------------------------------------------------------------- animate ---
const clock = new THREE.Clock();
const walkPhase = { FL: 0, FR: Math.PI, BL: Math.PI, BR: 0 };        // diagonal pairs
const gallopPhase = { FL: Math.PI * 0.85, FR: Math.PI * 0.85 + 0.45, BL: 0, BR: 0.45 };

function lerpAngle(a, b, k) { return a + (b - a) * k; }

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const g = gaits[gait];
  if (gait !== 'stand') stride += dt * g.rate;

  // Breathing / idle cycle always runs on its own clock
  const idle = clock.elapsedTime;

  // --- Body height & pitch
  let bodyY = 0, bodyPitch = 0, neckRot = g.neck;
  if (gait === 'walk') {
    bodyY = Math.sin(stride * 2) * 0.030;
    bodyPitch = Math.sin(stride * 2 + 0.4) * 0.012;
    neckRot = g.neck + Math.sin(stride + 1.1) * g.neckAmp;
  } else if (gait === 'gallop') {
    bodyY = Math.sin(stride + 0.5) * 0.085;
    bodyPitch = Math.sin(stride + 0.5) * 0.022;
    neckRot = g.neck + Math.sin(stride + 1.35) * g.neckAmp;
    // gentle buck
    neckRot += Math.sin(stride - 0.6) * 0.025;
  } else {
    bodyY = Math.sin(idle * 1.35) * 0.014;                      // breathing
    bodyPitch = Math.sin(idle * 0.9) * 0.008;
    neckRot = g.neck + Math.sin(idle * 0.75) * g.neckAmp;
  }
  horse.group.position.y = bodyY;
  horse.group.rotation.x = bodyPitch;

  // --- Legs
  const phases = gait === 'gallop' ? gallopPhase : walkPhase;
  for (const key of ['FL', 'FR', 'BL', 'BR']) {
    const leg = horse.legs[key];
    const phase = phases[key];
    if (gait === 'stand') {
      leg.pivot.rotation.x = lerpAngle(leg.pivot.rotation.x, 0, 0.08);
      leg.lowerGroup.rotation.x = lerpAngle(leg.lowerGroup.rotation.x, 0, 0.08);
    } else {
      leg.pivot.rotation.x = Math.sin(stride + phase) * g.amp;
      // knee folds most during the forward swing
      const fold = Math.max(0, -Math.sin(stride + phase - 0.9));
      leg.lowerGroup.rotation.x = fold * (gait === 'gallop' ? 1.05 : 0.72) + 0.05;
    }
  }

  // --- Neck / head / mane / tail
  horse.neck.rotation.x = neckRot;
  horse.neck.rotation.z = Math.sin(idle * 0.55) * (gait === 'stand' ? 0.014 : 0.02);

  // head nod + toss
  if (headToss > 0) {
    headToss = Math.max(0, headToss - dt * 1.6);
    horse.head.rotation.x = -0.58 + Math.sin((1 - headToss) * Math.PI * 2) * 0.22 * headToss;
    horse.head.rotation.z = Math.sin((1 - headToss) * Math.PI) * 0.28 * headToss;
  } else {
    horse.head.rotation.x = -0.58 + (gait === 'stand' ? Math.sin(idle * 0.8) * 0.045 : Math.sin(stride + 1.5) * 0.07);
    horse.head.rotation.z = Math.sin(idle * 0.6 + 0.4) * (gait === 'stand' ? 0.05 : 0.02);
  }
  for (const seg of horse.maneSegs) {
    seg.rotation.x = -0.10 + Math.sin(idle * 3 + seg.position.y * 14) * (gait === 'gallop' ? 0.30 : 0.07) * (gait === 'stand' ? 0.4 : 1.0);
  }

  // tail sway
  horse.tail.rotation.x = 0.42 + Math.sin(idle * 1.25) * (gait === 'stand' ? 0.16 : 0.22) + (gait === 'gallop' ? 0.18 : 0);
  horse.tail.rotation.z = Math.sin(idle * 0.85 + 0.7) * 0.15;

  // Ears: idle twitching + flick
  nextEarTwitch -= dt;
  if (nextEarTwitch <= 0) {
    nextEarTwitch = 1.6 + Math.random() * 3.2;
    earTwitch = 1.0;
  }
  if (earTwitch > 0) {
    earTwitch = Math.max(0, earTwitch - dt * 5.5);
    const k = earTwitch;
    const flick = Math.sin((1 - k) * Math.PI * 2.5) * k;
    horse.ears[0].group.rotation.z = horse.ears[0].base.z + flick * 0.5;
    horse.ears[1].group.rotation.z = horse.ears[1].base.z - flick * 0.5;
    horse.ears[0].group.rotation.x = horse.ears[0].base.x + flick * 0.8;
    horse.ears[1].group.rotation.x = horse.ears[1].base.x + flick * 0.8;
  } else {
    for (const e of horse.ears) {
      e.group.rotation.z = e.base.z;
      e.group.rotation.x = e.base.x;
    }
  }

  // Idle breathing torso swell
  const breathe = 1 + Math.sin(idle * 1.35) * 0.018;
  horse.torso.scale.y = 0.68 * breathe;
  horse.belly.scale.y = 0.34 * (1 + Math.sin(idle * 1.35) * 0.03);

  // autoRotate resume after 5s idle
  if (!controls.autoRotate && performance.now() - lastInteract > 5000 && gait === 'stand') {
    controls.autoRotate = true;
  }

  // drift clouds gently
  for (const c of clouds) {
    c.position.x += dt * 0.22;
    if (c.position.x > 34) c.position.x = -34;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();

// Debug/testing handle (harmless, used for visual checks)
window.__horse = { horse, camera, controls, renderer, scene, ground, arena };

// -------------------------------------------------------------- resize ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
