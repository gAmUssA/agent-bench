import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { Sky } from 'three/addons/Sky.js';

/* ------------------------------------------------------------------
   Aurelia — an interactive, procedurally sculpted horse.
   Everything in this scene is generated at runtime: the horse, her coat,
   the meadow, the light. No external assets are required.
------------------------------------------------------------------- */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => t * t * (3 - 2 * t);
const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(0xA0BEA7);

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const ui = {
  canvas: $('#scene'),
  loader: $('#loader'),
  loaderBar: $('#loaderBar'),
  loaderStatus: $('#loaderStatus'),
  errorBox: $('#errorBox'),
  errorMessage: $('#errorMessage'),
  soundButton: $('#soundButton'),
  resetButton: $('#resetButton'),
  fullscreenButton: $('#fullscreenButton'),
  gaitButtons: $$('.gait-button'),
  swatches: $$('.swatch'),
  markingsToggle: $('#markingsToggle'),
  followToggle: $('#followToggle'),
  orbitToggle: $('#orbitToggle'),
  sunRange: $('#sunRange'),
  sunValue: $('#sunValue'),
  toast: $('#toast'),
  hint: $('#hint')
};

function setLoader(progress, status) {
  if (ui.loaderBar) ui.loaderBar.style.width = `${progress}%`;
  if (status && ui.loaderStatus) ui.loaderStatus.textContent = status;
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function showError(error) {
  console.error(error);
  if (ui.loader) ui.loader.classList.add('is-hidden');
  if (ui.errorBox) ui.errorBox.hidden = false;
  if (ui.errorMessage && error) {
    ui.errorMessage.textContent = error.message || 'Please try a modern browser with hardware acceleration enabled.';
  }
}

/* ------------------------------------------------------------------
   Canvas textures
------------------------------------------------------------------- */

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function makeTexture(canvas, { repeat = [1, 1], srgb = true, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

function createCoatTextures() {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ece8e1';
  ctx.fillRect(0, 0, size, size);

  // Broad, soft shifts in tone beneath the individual hairs.
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 130;
    const value = 168 + Math.floor(rand() * 76);
    const alpha = 0.018 + rand() * 0.065;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${value},${value - 4},${value - 9},${alpha})`);
    g.addColorStop(1, `rgba(${value},${value - 4},${value - 9},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine hair. Mostly vertical, with a gentle directional bias.
  ctx.lineCap = 'round';
  for (let i = 0; i < 16500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 17;
    const lean = (rand() - 0.5) * 2.2;
    const value = 118 + Math.floor(rand() * 110);
    const alpha = 0.025 + rand() * 0.12;
    ctx.strokeStyle = `rgba(${value},${value - 5},${value - 10},${alpha})`;
    ctx.lineWidth = 0.35 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.5, y + len * 0.5, x + lean, y + len);
    ctx.stroke();
  }

  // A light dusting of lighter guard hairs.
  for (let i = 0; i < 5500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 11;
    const value = 226 + Math.floor(rand() * 26);
    ctx.strokeStyle = `rgba(${value},${value},${value - 4},${0.045 + rand() * 0.08})`;
    ctx.lineWidth = 0.35 + rand() * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 1.4, y + len);
    ctx.stroke();
  }

  const map = makeTexture(canvas, { repeat: [2.1, 2.6], srgb: true, anisotropy: 8 });
  const bump = makeTexture(canvas, { repeat: [2.1, 2.6], srgb: false, anisotropy: 8 });
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  bump.wrapS = bump.wrapT = THREE.MirroredRepeatWrapping;
  return { map, bump };
}

function createHairTextures() {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8e3da';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 16 + rand() * 95;
    const value = 90 + Math.floor(rand() * 90);
    const alpha = 0.05 + rand() * 0.14;
    ctx.strokeStyle = `rgba(${value},${value - 3},${value - 6},${alpha})`;
    ctx.lineWidth = 0.5 + rand() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 8, y + len * 0.5, x + (rand() - 0.5) * 14, y + len);
    ctx.stroke();
  }
  const map = makeTexture(canvas, { repeat: [1.2, 4.5], srgb: true, anisotropy: 8 });
  const bump = makeTexture(canvas, { repeat: [1.2, 4.5], srgb: false, anisotropy: 8 });
  return { map, bump };
}

function createHairAlphaTexture() {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const x = rand() * size;
    const width = 0.40 + rand() * 1.05;
    const value = 90 + Math.floor(rand() * 165);
    const alpha = 0.45 + rand() * 0.55;
    const wave = (rand() - 0.5) * 22;
    ctx.strokeStyle = `rgba(${value},${value},${value},${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + wave * 0.4, size * 0.33, x + wave, size * 0.66, x + wave * 0.6, size);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

function createHoofTextures() {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a5a19b';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const w = 0.5 + rand() * 2.2;
    const value = 80 + Math.floor(rand() * 95);
    const alpha = 0.04 + rand() * 0.12;
    ctx.strokeStyle = `rgba(${value},${value},${value},${alpha})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 12, size * 0.34, x + (rand() - 0.5) * 9, size * 0.7, x + (rand() - 0.5) * 5, size);
    ctx.stroke();
  }
  return {
    map: makeTexture(canvas, { repeat: [2, 1], srgb: true, anisotropy: 8 }),
    bump: makeTexture(canvas, { repeat: [2, 1], srgb: false, anisotropy: 8 })
  };
}

function createGrassTextures() {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#617043';
  ctx.fillRect(0, 0, size, size);

  // Fine mottling only. Large, high-contrast patches read as tiles.
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 48;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.46;
    g.addColorStop(0, dark ? 'rgba(45,57,31,0.10)' : 'rgba(151,158,98,0.07)');
    g.addColorStop(1, 'rgba(45,57,31,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 46000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 2 + rand() * 9;
    const lean = (rand() - 0.5) * 5;
    const light = rand() > 0.48;
    const red = light ? 103 + Math.floor(rand() * 45) : 62 + Math.floor(rand() * 28);
    const green = light ? 125 + Math.floor(rand() * 44) : 80 + Math.floor(rand() * 32);
    const blue = light ? 64 + Math.floor(rand() * 26) : 45 + Math.floor(rand() * 16);
    ctx.strokeStyle = `rgba(${red},${green},${blue},${0.08 + rand() * 0.15})`;
    ctx.lineWidth = 0.4 + rand() * 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.25, y + len * 0.55, x + lean, y + len);
    ctx.stroke();
  }

  // Scattered tiny pale seed heads.
  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(199,193,145,${0.08 + rand() * 0.15})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + rand() * 1.4, 0, TAU);
    ctx.fill();
  }

  const map = makeTexture(canvas, { repeat: [78, 78], srgb: true, anisotropy: 8 });
  const bump = makeTexture(canvas, { repeat: [78, 78], srgb: false, anisotropy: 8 });
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  bump.wrapS = bump.wrapT = THREE.MirroredRepeatWrapping;
  return { map, bump };
}

function createEnvironmentTexture(sunDirection) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#6f9fc9');
  skyGrad.addColorStop(0.36, '#b7d2e4');
  skyGrad.addColorStop(0.53, '#e9e1ce');
  skyGrad.addColorStop(0.56, '#d6c7a9');
  skyGrad.addColorStop(0.7, '#6f7a52');
  skyGrad.addColorStop(1, '#2f3a23');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Sun glow, mapped roughly into the equirectangular space.
  const sunX = 512 + Math.atan2(sunDirection.x, sunDirection.z) * (512 / Math.PI);
  const sunY = 256 - Math.asin(sunDirection.y) * (256 / Math.PI);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,245,214,0.95)');
  glow.addColorStop(0.12, 'rgba(255,224,166,0.55)');
  glow.addColorStop(0.5, 'rgba(255,205,140,0.13)');
  glow.addColorStop(1, 'rgba(255,205,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ------------------------------------------------------------------
   Geometry helpers
------------------------------------------------------------------- */

/**
 * Loft a tube-like form through a centreline. The ring plane is built from
 * world X and the tangent cross X, which keeps elliptical cross-sections
 * stable for this vertical / sagittal anatomy.
 */
function buildLoft({ points, radiusX, radiusUp, radiusDown, radialSegments = 30, uvRepeat = [1, 1] }) {
  const count = points.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  const axisA = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const axisB = new THREE.Vector3();
  const ringPoints = [];
  const worldUp = new THREE.Vector3(0, 1, 0);
  const worldZ = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < count; i++) {
    const p = points[i];
    if (i === 0) tangent.subVectors(points[1], p);
    else if (i === count - 1) tangent.subVectors(p, points[i - 1]);
    else tangent.subVectors(points[i + 1], points[i - 1]);
    tangent.normalize();

    // Build the second ring axis by projecting a sensible reference direction
    // onto the plane perpendicular to the path. This keeps the "up" side of
    // the barrel / neck stable regardless of which way the centreline runs.
    axisB.copy(worldUp).addScaledVector(tangent, -tangent.dot(worldUp));
    if (axisB.lengthSq() < 0.0001) {
      axisB.copy(worldZ).addScaledVector(tangent, -tangent.dot(worldZ));
    }
    axisB.normalize();

    const a = radiusX[i] ?? radiusX[radiusX.length - 1];
    const up = radiusUp ? radiusUp[i] : (radiusX[i] ?? radiusX[radiusX.length - 1]);
    const down = radiusDown ? radiusDown[i] : up;
    const ring = [];

    for (let j = 0; j < radialSegments; j++) {
      const angle = (j / radialSegments) * TAU;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const rB = sin >= 0 ? up : down;
      const v = p.clone()
        .addScaledVector(axisA, cos * a)
        .addScaledVector(axisB, sin * rB);
      positions.push(v.x, v.y, v.z);
      uvs.push((j / radialSegments) * uvRepeat[0], (i / (count - 1)) * uvRepeat[1]);
      ring.push(v);
    }
    ringPoints.push(ring);
  }

  for (let i = 0; i < count - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const j1 = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + j1;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + j1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Small caps at the ends so the form never reveals an open seam.
  const addCap = (ringIndex, outward) => {
    const centreIndex = positions.length / 3;
    const centre = ringPoints[ringIndex].reduce((acc, v) => acc.add(v), new THREE.Vector3()).multiplyScalar(1 / radialSegments);
    positions.push(centre.x, centre.y, centre.z);
    uvs.push(0.5, outward > 0 ? uvRepeat[1] : 0);
    for (let j = 0; j < radialSegments; j++) {
      const j1 = (j + 1) % radialSegments;
      const a = ringIndex * radialSegments + j;
      const b = ringIndex * radialSegments + j1;
      if (outward > 0) indices.push(centreIndex, a, b);
      else indices.push(centreIndex, b, a);
    }
  };
  addCap(0, -1);
  addCap(count - 1, 1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function sculptBody(geometry) {
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (Math.abs(x) < 0.012) continue;
    const side = Math.sign(x);
    const shoulder = Math.exp(-(((z - 0.64) ** 2) / 0.060 + ((y - 1.60) ** 2) / 0.10)) * 0.034;
    const haunch = Math.exp(-(((z + 0.82) ** 2) / 0.085 + ((y - 1.61) ** 2) / 0.12)) * 0.034;
    const flank = Math.exp(-(((z + 0.16) ** 2) / 0.13 + ((y - 1.23) ** 2) / 0.075)) * -0.014;
    position.setX(i, x + side * (shoulder + haunch + flank));

    const topMask = clamp((y - 1.62) / 0.38, 0, 1);
    const withers = Math.exp(-(((z - 0.60) ** 2) / 0.022 + (x * x) / 0.020)) * 0.042;
    const croup = Math.exp(-(((z + 0.85) ** 2) / 0.042 + (x * x) / 0.030)) * 0.032;
    position.setY(i, y + (withers + croup) * topMask);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

function buildBodyGeometry() {
  const profiles = [
    [1.11, 1.54, 0.045, 0.075, 0.070],
    [1.05, 1.51, 0.195, 0.305, 0.300],
    [0.94, 1.51, 0.305, 0.435, 0.430],
    [0.79, 1.52, 0.390, 0.505, 0.490],
    [0.58, 1.515, 0.435, 0.525, 0.520],
    [0.32, 1.505, 0.458, 0.500, 0.545],
    [0.04, 1.495, 0.470, 0.482, 0.560],
    [-0.26, 1.500, 0.480, 0.486, 0.565],
    [-0.55, 1.510, 0.496, 0.498, 0.555],
    [-0.84, 1.520, 0.516, 0.512, 0.525],
    [-1.08, 1.535, 0.490, 0.495, 0.450],
    [-1.27, 1.545, 0.420, 0.450, 0.365],
    [-1.41, 1.555, 0.330, 0.365, 0.280],
    [-1.51, 1.560, 0.200, 0.235, 0.170],
    [-1.57, 1.560, 0.050, 0.060, 0.050]
  ];
  for (const profile of profiles) profile[0] *= 0.91;
  // Tail to chest. The tangent then points toward +Z, matching the
  // outward winding convention used by the loft builder.
  const ordered = profiles.slice().reverse();
  const points = ordered.map((p) => new THREE.Vector3(0, p[1], p[0]));
  const geometry = buildLoft({
    points,
    radiusX: ordered.map((p) => p[2]),
    radiusUp: ordered.map((p) => p[3]),
    radiusDown: ordered.map((p) => p[4]),
    radialSegments: 40,
    uvRepeat: [2.2, 2.6]
  });
  sculptBody(geometry);
  return geometry;
}

function createTaperedTube(curve, startRadius, endRadius, tubularSegments = 8, radialSegments = 4) {
  const points = curve.getPoints(tubularSegments);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const p = points[i];
    const radius = lerp(startRadius, endRadius, i / tubularSegments);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    for (let j = 0; j < radialSegments; j++) {
      const angle = (j / radialSegments) * TAU;
      const x = p.x + normal.x * Math.cos(angle) * radius + binormal.x * Math.sin(angle) * radius;
      const y = p.y + normal.y * Math.cos(angle) * radius + binormal.y * Math.sin(angle) * radius;
      const z = p.z + normal.z * Math.cos(angle) * radius + binormal.z * Math.sin(angle) * radius;
      positions.push(x, y, z);
      uvs.push(j / radialSegments, i / tubularSegments);
    }
  }
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const j1 = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + j1;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + j1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildRibbon(points, width) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const t = i === 0 ? points[1].clone().sub(p) : i === n - 1 ? p.clone().sub(points[i - 1]) : points[i + 1].clone().sub(points[i - 1]);
    t.normalize();
    const side = new THREE.Vector3(1, 0, 0);
    const w = width * (0.65 + 0.35 * Math.sin((i / (n - 1)) * Math.PI));
    positions.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
    positions.push(p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
    uvs.push(0, i / (n - 1), 1, i / (n - 1));
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createEllipsoid(scale, material, position = [0, 0, 0], rotation = [0, 0, 0], segments = 40) {
  const geometry = new THREE.SphereGeometry(1, segments, Math.max(16, Math.floor(segments * 0.66)));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  return mesh;
}

/* ------------------------------------------------------------------
   Scene bootstrap
------------------------------------------------------------------- */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: ui.canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false
  });
} catch (error) {
  showError(error);
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(39, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(5.4, 3.25, 8.3);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.32, 0.5);
controls.enableDamping = true;
controls.dampingFactor = 0.052;
controls.enablePan = false;
controls.minDistance = 3.2;
controls.maxDistance = 20;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI * 0.5 - 0.025;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.8;
controls.autoRotateSpeed = 0.32;
controls.update();

/* ------------------------------- sky ------------------------------- */

const sky = new Sky();
sky.scale.setScalar(1000);
scene.add(sky);
const skyUniforms = sky.material.uniforms;
skyUniforms.turbidity.value = 2.2;
skyUniforms.rayleigh.value = 3.2;
skyUniforms.mieCoefficient.value = 0.0030;
skyUniforms.mieDirectionalG.value = 0.82;

const sunDirection = new THREE.Vector3();
const sunState = { elevation: 18, azimuth: -42 };
const sunTarget = new THREE.Vector3(0, 1.15, 0);
const sunLight = new THREE.DirectionalLight(0xffd6a0, 3.15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 60;
sunLight.shadow.camera.left = -7.5;
sunLight.shadow.camera.right = 7.5;
sunLight.shadow.camera.top = 7.5;
sunLight.shadow.camera.bottom = -7.5;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.045;
sunLight.shadow.radius = 2.4;
sunLight.target = new THREE.Object3D();
scene.add(sunLight, sunLight.target);

const fillLight = new THREE.DirectionalLight(0x9fb8d0, 0.62);
fillLight.position.set(-8, 8, -6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffc78c, 0.72);
rimLight.position.set(-5, 5.5, -9);
scene.add(rimLight);

const hemi = new THREE.HemisphereLight(0xd9e8f4, 0x504426, 1.15);
scene.add(hemi);

const ambient = new THREE.AmbientLight(0xffeedd, 0.1);
scene.add(ambient);

const envTexture = createEnvironmentTexture(new THREE.Vector3(-0.57, 0.31, 0.76).normalize());
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
const envRenderTarget = pmrem.fromEquirectangular(envTexture);
scene.environment = envRenderTarget.texture;
if ('environmentIntensity' in scene) scene.environmentIntensity = 0.48;
envTexture.dispose();
pmrem.dispose();

function setSun(elevation, azimuth = sunState.azimuth) {
  sunState.elevation = elevation;
  sunState.azimuth = azimuth;
  const phi = THREE.MathUtils.degToRad(90 - elevation);
  const theta = THREE.MathUtils.degToRad(azimuth);
  sunDirection.setFromSphericalCoords(1, phi, theta);
  skyUniforms.sunPosition.value.copy(sunDirection);

  const warm = clamp(1 - (elevation - 4) / 40, 0, 1);
  sunLight.color.setRGB(
    lerp(0.86, 1.0, 1 - warm),
    lerp(0.64, 0.91, 1 - warm),
    lerp(0.40, 0.76, 1 - warm)
  );
  sunLight.intensity = lerp(3.35, 2.75, 1 - warm);
  fillLight.intensity = lerp(0.76, 0.5, 1 - warm);
  hemi.intensity = lerp(1.25, 0.95, 1 - warm);
  if ('environmentIntensity' in scene) scene.environmentIntensity = lerp(0.58, 0.4, 1 - warm);

  const skyHorizon = new THREE.Color().setHSL(0.10, lerp(0.26, 0.16, 1 - warm), lerp(0.58, 0.64, 1 - warm));
  scene.fog = new THREE.Fog(skyHorizon.getHex(), 40, 150);
  renderer.toneMappingExposure = lerp(1.07, 1.0, 1 - warm);

  if (ui.sunValue) ui.sunValue.textContent = `${elevation}°`;
}

setSun(sunState.elevation);

/* ----------------------------- environment ----------------------------- */

const grassTextures = createGrassTextures();
const groundGeometry = new THREE.PlaneGeometry(240, 240, 1, 1);
groundGeometry.rotateX(-Math.PI / 2);
const groundMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: grassTextures.map,
  bumpMap: grassTextures.bump,
  bumpScale: 0.012,
  roughness: 0.97,
  metalness: 0
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.receiveShadow = true;
scene.add(ground);

// Instanced grass blades. A tiny wind shader gives the meadow a pulse.
function createGrassTuftGeometry() {
  const positions = [];
  const uvs = [];
  const indices = [];
  let vertex = 0;
  for (let b = 0; b < 6; b++) {
    const angle = rand() * TAU;
    const radius = 0.02 + rand() * 0.055;
    const height = 0.11 + rand() * 0.20;
    const width = 0.004 + rand() * 0.008;
    const leanX = (rand() - 0.5) * 0.075;
    const leanZ = (rand() - 0.5) * 0.075;
    const baseX = Math.cos(angle) * radius;
    const baseZ = Math.sin(angle) * radius;
    const sideX = -Math.sin(angle) * width;
    const sideZ = Math.cos(angle) * width;
    positions.push(baseX - sideX, 0, baseZ - sideZ);
    positions.push(baseX + sideX, 0, baseZ + sideZ);
    positions.push(baseX + leanX, height, baseZ + leanZ);
    uvs.push(0, 0, 1, 0, 0.5, 1);
    indices.push(vertex, vertex + 1, vertex + 2);
    vertex += 3;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const grassMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.95,
  metalness: 0,
  side: THREE.DoubleSide
});
grassMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = { value: 0 };
  shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`;
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    `
    vec3 transformed = vec3(position);
    #ifdef USE_INSTANCING
      vec4 grassWorldPosition = instanceMatrix * vec4(position, 1.0);
      float sway = sin(uTime * 1.35 + grassWorldPosition.x * 0.38 + grassWorldPosition.z * 0.31);
      float gust = sin(uTime * 0.42 + grassWorldPosition.x * 0.045 + grassWorldPosition.z * 0.07) * 0.35;
      transformed.x += (sway * 0.055 + gust) * pow(max(position.y, 0.0), 1.5);
      transformed.z += (sway * 0.035) * pow(max(position.y, 0.0), 1.5);
    #endif
    `
  );
  grassMaterial.userData.shader = shader;
};
grassMaterial.customProgramCacheKey = () => 'meadow-grass-wind-v1';

const grass = new THREE.InstancedMesh(createGrassTuftGeometry(), grassMaterial, 28000);
grass.frustumCulled = false;
grass.receiveShadow = true;
grass.castShadow = false;
{
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < grass.count; i++) {
    const radius = Math.sqrt(rand()) * 31;
    const angle = rand() * TAU;
    position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * TAU);
    const s = 0.55 + rand() * 0.75;
    scale.set(s, 0.6 + rand() * 0.85, s);
    matrix.compose(position, quaternion, scale);
    grass.setMatrixAt(i, matrix);
    const hue = 0.205 + rand() * 0.030;
    color.setHSL(hue, 0.38 + rand() * 0.18, 0.13 + rand() * 0.10);
    grass.setColorAt(i, color);
  }
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}
scene.add(grass);

// A few low wildflowers for scale and delight.
function createFlowerGeometry() {
  const positions = [];
  const colors = [];
  const petal = new THREE.Color(0xf3edcd);
  const center = new THREE.Color(0xd8ad4a);
  const stem = new THREE.Color(0x617a3f);
  const height = 0.28;
  // Stem
  const stemBase = 0;
  positions.push(-0.006, 0, 0, 0.006, 0, 0, 0.003, height * 0.72, 0);
  colors.push(stem.r, stem.g, stem.b, stem.r, stem.g, stem.b, stem.r, stem.g, stem.b);
  // Petals
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const x = Math.cos(a) * 0.035;
    const z = Math.sin(a) * 0.035;
    const px = -Math.sin(a) * 0.018;
    const pz = Math.cos(a) * 0.018;
    const base = positions.length / 3;
    positions.push(x - px, height, z - pz, x + px, height, z + pz, Math.cos(a) * 0.085, height + 0.005, Math.sin(a) * 0.085);
    for (let k = 0; k < 3; k++) colors.push(petal.r, petal.g, petal.b);
    // fan indices need to be appended after positions; use a temporary array below
    positions.__fan = positions.__fan || [];
    positions.__fan.push(base, base + 1, base + 2);
  }
  // Center
  const centerBase = positions.length / 3;
  positions.push(0, height + 0.004, 0);
  colors.push(center.r, center.g, center.b);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.slice(0, positions.length), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const indices = [0, 1, 2];
  for (let i = 0; i < 5; i++) {
    const base = 3 + i * 3;
    indices.push(base, base + 1, base + 2);
    indices.push(centerBase, base + 1, base);
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const flowerMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.8,
  metalness: 0,
  side: THREE.DoubleSide
});
const flowers = new THREE.InstancedMesh(createFlowerGeometry(), flowerMaterial, 240);
flowers.frustumCulled = false;
{
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  for (let i = 0; i < flowers.count; i++) {
    const radius = 2.2 + Math.sqrt(rand()) * 30;
    const angle = rand() * TAU;
    position.set(Math.cos(angle) * radius, 0.002, Math.sin(angle) * radius);
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * TAU);
    const s = 0.6 + rand() * 1.25;
    scale.set(s, s, s);
    matrix.compose(position, quaternion, scale);
    flowers.setMatrixAt(i, matrix);
  }
  flowers.instanceMatrix.needsUpdate = true;
}
scene.add(flowers);

// Weathered post-and-rail fence at the edge of the meadow.
function createFence() {
  const radius = 26;
  const count = 40;
  const spacing = (TAU * radius) / count;
  const postGeometry = new THREE.BoxGeometry(0.14, 1.5, 0.14);
  const railGeometry = new THREE.BoxGeometry(1, 0.085, 0.06);
  const material = new THREE.MeshStandardMaterial({ color: 0x9c8d76, roughness: 0.95, metalness: 0 });
  const posts = new THREE.InstancedMesh(postGeometry, material, count);
  const rails = new THREE.InstancedMesh(railGeometry, material, count * 2);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU;
    const tangentAngle = angle + Math.PI / 2;
    position.set(Math.cos(angle) * radius, 0.75, Math.sin(angle) * radius);
    quaternion.setFromAxisAngle(up, -angle + rand() * 0.05);
    matrix.compose(position, quaternion, scale);
    posts.setMatrixAt(i, matrix);

    const nextAngle = ((i + 0.5) / count) * TAU;
    const midRadius = radius + 0.01;
    for (let level = 0; level < 2; level++) {
      position.set(Math.cos(nextAngle) * midRadius, level === 0 ? 0.67 : 1.18, Math.sin(nextAngle) * midRadius);
      quaternion.setFromAxisAngle(up, -tangentAngle);
      matrix.compose(position, quaternion, new THREE.Vector3(spacing * 1.02, 1, 1));
      rails.setMatrixAt(i * 2 + level, matrix);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  rails.instanceMatrix.needsUpdate = true;
  posts.castShadow = false;
  posts.receiveShadow = true;
  rails.castShadow = false;
  rails.receiveShadow = true;
  scene.add(posts, rails);
}
createFence();

// Soft broadleaf trees in the distance.
function createTrees() {
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.95 });
  const leafMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x3f5d34, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x506a38, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x354d2d, roughness: 0.94 })
  ];
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.28, 1, 7);
  const leafGeometry = new THREE.IcosahedronGeometry(1, 1);
  const treePositions = [
    [-36, 35, 1.55],
    [-48, 24, 1.25],
    [44, 38, 1.65],
    [55, 16, 1.35],
    [35, -44, 1.5],
    [-28, -46, 1.2],
    [24, 53, 1.45],
    [-58, 4, 1.7],
    [61, -12, 1.5],
    [-18, 60, 1.3]
  ];
  for (const [x, z, s] of treePositions) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.scale.set(s * 0.9, s * 4.5, s * 0.9);
    trunk.position.y = s * 2.25;
    tree.add(trunk);
    const clusterCount = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < clusterCount; i++) {
      const leaf = new THREE.Mesh(leafGeometry, leafMaterials[i % leafMaterials.length]);
      const lx = (rand() - 0.5) * s * 2.4;
      const ly = s * (4.2 + rand() * 1.8);
      const lz = (rand() - 0.5) * s * 2.2;
      leaf.position.set(lx, ly, lz);
      leaf.scale.set(s * (1.0 + rand() * 0.65), s * (0.85 + rand() * 0.55), s * (1.0 + rand() * 0.65));
      leaf.rotation.set(rand() * TAU, rand() * TAU, rand() * TAU);
      leaf.castShadow = false;
      leaf.receiveShadow = false;
      tree.add(leaf);
    }
    tree.position.set(x, 0, z);
    scene.add(tree);
  }
}
createTrees();

/* ------------------------------------------------------------------
   Horse materials
------------------------------------------------------------------- */

const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
const coatTextures = createCoatTextures();
coatTextures.map.anisotropy = Math.min(8, maxAnisotropy);
coatTextures.bump.anisotropy = Math.min(8, maxAnisotropy);
const hairTextures = createHairTextures();
hairTextures.map.anisotropy = Math.min(8, maxAnisotropy);
const hairAlphaTexture = createHairAlphaTexture();
const hoofTextures = createHoofTextures();
hoofTextures.map.anisotropy = Math.min(8, maxAnisotropy);

const COATS = {
  bay: {
    body: 0x7b4324,
    points: 0x24170f,
    mane: 0x21150d,
    hoof: 0x2b2723,
    sheen: 0xc38f61,
    label: 'Bay'
  },
  chestnut: {
    body: 0xa04b28,
    points: 0x8b4023,
    mane: 0x6a3217,
    hoof: 0x382d25,
    sheen: 0xd49265,
    label: 'Chestnut'
  },
  black: {
    body: 0x2c2522,
    points: 0x1b1614,
    mane: 0x0b0908,
    hoof: 0x24201d,
    sheen: 0x7e7164,
    label: 'Black'
  },
  grey: {
    body: 0xb5afa4,
    points: 0x999389,
    mane: 0xd4d0c7,
    hoof: 0x3e3a36,
    sheen: 0xe6dfd2,
    label: 'Grey'
  },
  palomino: {
    body: 0xd2a45b,
    points: 0xc5964e,
    mane: 0xe9e0c8,
    hoof: 0x443a2c,
    sheen: 0xf2d79e,
    label: 'Palomino'
  }
};

const bodyMaterial = new THREE.MeshPhysicalMaterial({
  color: COATS.bay.body,
  map: coatTextures.map,
  bumpMap: coatTextures.bump,
  bumpScale: 0.026,
  roughness: 0.79,
  metalness: 0,
  sheen: 0.28,
  sheenRoughness: 0.68,
  sheenColor: new THREE.Color(COATS.bay.sheen),
  envMapIntensity: 0.62
});

const pointsMaterial = new THREE.MeshPhysicalMaterial({
  color: COATS.bay.points,
  map: coatTextures.map,
  bumpMap: coatTextures.bump,
  bumpScale: 0.012,
  roughness: 0.62,
  metalness: 0,
  sheen: 0.2,
  sheenRoughness: 0.7,
  envMapIntensity: 0.44
});

const sockMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xd2c7b4,
  map: coatTextures.map,
  bumpMap: coatTextures.bump,
  bumpScale: 0.014,
  roughness: 0.9,
  metalness: 0,
  sheen: 0.24,
  sheenRoughness: 0.7,
  sheenColor: new THREE.Color(0xf4eee4),
  envMapIntensity: 0.4
});

const maneMaterial = new THREE.MeshPhysicalMaterial({
  color: COATS.bay.mane,
  map: hairTextures.map,
  bumpMap: hairTextures.bump,
  bumpScale: 0.01,
  roughness: 0.44,
  metalness: 0,
  sheen: 0.8,
  sheenRoughness: 0.4,
  sheenColor: new THREE.Color(0x8d765e),
  envMapIntensity: 0.52,
  side: THREE.DoubleSide
});

const maneSheetMaterial = new THREE.MeshPhysicalMaterial({
  color: COATS.bay.mane,
  map: hairTextures.map,
  alphaMap: hairAlphaTexture,
  bumpMap: hairTextures.bump,
  bumpScale: 0.008,
  roughness: 0.5,
  metalness: 0,
  sheen: 0.75,
  sheenRoughness: 0.42,
  sheenColor: new THREE.Color(0x8d765e),
  envMapIntensity: 0.45,
  transparent: false,
  alphaTest: 0.26,
  depthWrite: true,
  side: THREE.DoubleSide
});

const hoofMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x3a3028,
  map: hoofTextures.map,
  bumpMap: hoofTextures.bump,
  bumpScale: 0.02,
  roughness: 0.53,
  metalness: 0.02,
  clearcoat: 0.3,
  clearcoatRoughness: 0.58,
  envMapIntensity: 0.55
});

const socketMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x2a1b14,
  roughness: 0.82,
  metalness: 0
});
const eyeMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x080605,
  roughness: 0.08,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.4
});
const irisMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x7a4a22,
  roughness: 0.16,
  metalness: 0,
  clearcoat: 0.9,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.0
});
const innerEarMaterial = new THREE.MeshStandardMaterial({ color: 0x9c6d65, roughness: 0.88 });
const noseMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x6b5548,
  map: coatTextures.map,
  roughness: 0.58,
  metalness: 0,
  sheen: 0.2,
  envMapIntensity: 0.5
});
const mouthMaterial = new THREE.MeshStandardMaterial({ color: 0x1d120e, roughness: 0.72 });
const highlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff8ea });
const blazeMaterial = new THREE.MeshStandardMaterial({
  color: 0xeee8dd,
  map: coatTextures.map,
  roughness: 0.8,
  metalness: 0,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  side: THREE.DoubleSide
});
const whiskerMaterial = new THREE.LineBasicMaterial({
  color: 0xd8d1c6,
  transparent: true,
  opacity: 0.34
});

const horseMeshes = [];
const hairMeshes = [];

/* ------------------------------------------------------------------
   Horse rig
------------------------------------------------------------------- */

const horseRoot = new THREE.Group();
const bodyGroup = new THREE.Group();
horseRoot.add(bodyGroup);
scene.add(horseRoot);

const coatState = {
  current: 'bay',
  colors: {
    body: new THREE.Color(COATS.bay.body),
    points: new THREE.Color(COATS.bay.points),
    mane: new THREE.Color(COATS.bay.mane),
    sheen: new THREE.Color(COATS.bay.sheen)
  },
  targets: {
    body: new THREE.Color(COATS.bay.body),
    points: new THREE.Color(COATS.bay.points),
    mane: new THREE.Color(COATS.bay.mane),
    sheen: new THREE.Color(COATS.bay.sheen)
  }
};

function register(mesh, { shadow = true, pick = true } = {}) {
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  if (pick) horseMeshes.push(mesh);
  return mesh;
}

/* ---- torso ---- */
const bodyMesh = new THREE.Mesh(buildBodyGeometry(), bodyMaterial);
bodyMesh.castShadow = true;
bodyMesh.receiveShadow = true;
bodyGroup.add(bodyMesh);
horseMeshes.push(bodyMesh);

// The barrel is a single lofted form, so its silhouette stays smooth.
// Subtle musculature is carried by the profile rather than separate lumps.

/* ---- neck and head ---- */
const neckGroup = new THREE.Group();
neckGroup.position.set(0, 1.68, 0.70);
bodyGroup.add(neckGroup);

const neckPoints = [
  new THREE.Vector3(0, 0.00, 0.00),
  new THREE.Vector3(0, 0.145, 0.095),
  new THREE.Vector3(0, 0.295, 0.205),
  new THREE.Vector3(0, 0.445, 0.330),
  new THREE.Vector3(0, 0.595, 0.450),
  new THREE.Vector3(0, 0.730, 0.550),
  new THREE.Vector3(0, 0.850, 0.605)
];
const neckRadiiX = [0.190, 0.214, 0.208, 0.188, 0.165, 0.144, 0.123];
const neckRadiiB = [0.292, 0.322, 0.310, 0.282, 0.244, 0.204, 0.168];
const neckRadiiDown = [0.292, 0.300, 0.272, 0.238, 0.203, 0.170, 0.142];
const neckGeometry = buildLoft({
  points: neckPoints,
  radiusX: neckRadiiX,
  radiusUp: neckRadiiB,
  radiusDown: neckRadiiDown,
  radialSegments: 30,
  uvRepeat: [1.7, 1.5]
});
const neckMesh = new THREE.Mesh(neckGeometry, bodyMaterial);
neckMesh.castShadow = true;
neckMesh.receiveShadow = true;
neckGroup.add(neckMesh);
horseMeshes.push(neckMesh);

const neckBase = createEllipsoid([0.188, 0.235, 0.205], bodyMaterial, [0, 0.005, 0.018], [0.05, 0, 0], 44);
neckBase.castShadow = true;
neckBase.receiveShadow = true;
neckGroup.add(neckBase);
horseMeshes.push(neckBase);

const headGroup = new THREE.Group();
headGroup.position.copy(neckPoints[neckPoints.length - 1]);
neckGroup.add(headGroup);

const shoulderBlend = createEllipsoid([0.235, 0.190, 0.225], bodyMaterial, [0, 1.790, 0.665], [0.10, 0, 0], 30);
shoulderBlend.castShadow = true;
shoulderBlend.receiveShadow = true;
bodyGroup.add(shoulderBlend);
horseMeshes.push(shoulderBlend);


// The head is one continuous loft, so the forehead, cheek and muzzle
// flow into one another instead of reading as separate spheres.
const headPoints = [
  new THREE.Vector3(0, 0.105, 0.020),
  new THREE.Vector3(0, 0.092, 0.075),
  new THREE.Vector3(0, 0.060, 0.165),
  new THREE.Vector3(0, 0.010, 0.250),
  new THREE.Vector3(0, -0.045, 0.330),
  new THREE.Vector3(0, -0.100, 0.410),
  new THREE.Vector3(0, -0.160, 0.500),
  new THREE.Vector3(0, -0.220, 0.590),
  new THREE.Vector3(0, -0.280, 0.680),
  new THREE.Vector3(0, -0.325, 0.745),
  new THREE.Vector3(0, -0.350, 0.800)
];
const headGeometry = buildLoft({
  points: headPoints,
  radiusX: [0.105, 0.125, 0.148, 0.160, 0.158, 0.150, 0.138, 0.124, 0.108, 0.090, 0.052],
  radiusUp: [0.120, 0.145, 0.170, 0.190, 0.188, 0.175, 0.158, 0.140, 0.122, 0.104, 0.058],
  radiusDown: [0.108, 0.125, 0.148, 0.170, 0.172, 0.165, 0.152, 0.138, 0.120, 0.100, 0.045],
  radialSegments: 40,
  uvRepeat: [1.4, 1.6]
});

// Soft cheeks, jaw and brow are displaced into the loft, so the head
// keeps one continuous surface instead of a cluster of spheres.
function sculptHead(geometry) {
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const side = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const lateral = clamp(ax / 0.060, 0, 1);
    const cheek = Math.exp(-(((z - 0.285) ** 2) / 0.020 + ((y + 0.090) ** 2) / 0.022)) * 0.052;
    const jaw = Math.exp(-(((z - 0.365) ** 2) / 0.024 + ((y + 0.205) ** 2) / 0.016)) * 0.034;
    const jowl = Math.exp(-(((z - 0.180) ** 2) / 0.014 + ((y + 0.085) ** 2) / 0.018)) * 0.026;
    const brow = Math.exp(-(((z - 0.268) ** 2) / 0.006 + ((y - 0.055) ** 2) / 0.008)) * 0.010;
    position.setX(i, x + side * (cheek + jaw + jowl + brow) * lateral);
  }
  geometry.computeVertexNormals();
}
sculptHead(headGeometry);

const headMesh = new THREE.Mesh(headGeometry, bodyMaterial);
headMesh.castShadow = true;
headMesh.receiveShadow = true;
headGroup.add(headMesh);
horseMeshes.push(headMesh);

const nose = createEllipsoid([0.082, 0.046, 0.012], noseMaterial, [0, -0.355, 0.806], [0.18, 0, 0], 40);
nose.castShadow = true;
nose.receiveShadow = true;
headGroup.add(nose);
horseMeshes.push(nose);

const lowerLip = createEllipsoid([0.060, 0.026, 0.020], bodyMaterial, [0, -0.400, 0.806], [0.20, 0, 0], 32);
lowerLip.castShadow = true;
lowerLip.receiveShadow = true;
headGroup.add(lowerLip);
horseMeshes.push(lowerLip);

// Eyes: dark, liquid, and set into a soft lid.
const eyeGroups = [];
for (const side of [-1, 1]) {
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(side * 0.153, 0.015, 0.305);
  headGroup.add(eyeGroup);

  const socket = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), socketMaterial);
  socket.scale.set(0.016, 0.044, 0.052);
  socket.position.x = side * 0.005;
  socket.castShadow = false;
  eyeGroup.add(socket);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), eyeMaterial);
  eye.scale.set(0.015, 0.032, 0.038);
  eye.position.x = side * 0.012;
  eyeGroup.add(eye);

  const iris = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), irisMaterial);
  iris.scale.set(0.0075, 0.021, 0.026);
  iris.position.x = side * 0.030;
  eyeGroup.add(iris);

  const pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), eyeMaterial);
  pupil.scale.set(0.0036, 0.011, 0.015);
  pupil.position.x = side * 0.037;
  eyeGroup.add(pupil);

  const glint = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), highlightMaterial);
  glint.scale.set(0.0035, 0.0075, 0.0075);
  glint.position.set(side * 0.036, 0.015, 0.015);
  eyeGroup.add(glint);

  const eyelid = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0085, 8, 26), bodyMaterial);
  eyelid.rotation.y = Math.PI / 2;
  eyelid.position.x = side * 0.003;
  eyelid.scale.z = 1.12;
  eyeGroup.add(eyelid);

  eyeGroups.push({ group: eyeGroup, side, eye, iris, pupil, glint });
  horseMeshes.push(socket, eye, eyelid);
}

// Ears, with their own pivots for small flicks.
const earMaterial = bodyMaterial;
const ears = [];
for (const side of [-1, 1]) {
  const earGroup = new THREE.Group();
  earGroup.position.set(side * 0.068, 0.214, 0.034);
  earGroup.rotation.z = side * -0.09;
  earGroup.rotation.x = -0.08;
  headGroup.add(earGroup);

  const earProfile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(0.050, 0.006),
    new THREE.Vector2(0.059, 0.036),
    new THREE.Vector2(0.056, 0.082),
    new THREE.Vector2(0.043, 0.130),
    new THREE.Vector2(0.024, 0.168),
    new THREE.Vector2(0.000, 0.185)
  ];
  const outer = new THREE.Mesh(new THREE.LatheGeometry(earProfile, 18), earMaterial);
  outer.scale.z = 0.46;
  outer.castShadow = true;
  outer.receiveShadow = true;
  earGroup.add(outer);

  const innerProfile = [
    new THREE.Vector2(0.000, 0.006),
    new THREE.Vector2(0.030, 0.012),
    new THREE.Vector2(0.037, 0.038),
    new THREE.Vector2(0.033, 0.078),
    new THREE.Vector2(0.022, 0.115),
    new THREE.Vector2(0.000, 0.140)
  ];
  const inner = new THREE.Mesh(new THREE.LatheGeometry(innerProfile, 16), innerEarMaterial);
  inner.position.set(0, 0.004, 0.019);
  inner.scale.z = 0.32;
  inner.castShadow = false;
  earGroup.add(inner);

  ears.push({ group: earGroup, side, phase: rand() * 10 });
  horseMeshes.push(outer);
}

// Nostrils and the soft line of the mouth.
for (const side of [-1, 1]) {
  const nostril = createEllipsoid([0.027, 0.016, 0.013], mouthMaterial, [side * 0.046, -0.327, 0.812], [0.2, side * 0.24, 0.1], 20);
  nostril.castShadow = false;
  headGroup.add(nostril);
}
const mouthCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.062, -0.372, 0.790),
  new THREE.Vector3(-0.036, -0.382, 0.816),
  new THREE.Vector3(0, -0.384, 0.820),
  new THREE.Vector3(0.036, -0.382, 0.816),
  new THREE.Vector3(0.062, -0.372, 0.790)
]);
const mouth = new THREE.Mesh(new THREE.TubeGeometry(mouthCurve, 16, 0.0045, 4, false), mouthMaterial);
headGroup.add(mouth);

// Whiskers, a quiet sign of life.
const whiskerPositions = [];
for (const side of [-1, 1]) {
  for (let i = 0; i < 5; i++) {
    const x = side * (0.075 + rand() * 0.024);
    const y = -0.318 - rand() * 0.045;
    const z = 0.765 + rand() * 0.045;
    whiskerPositions.push(x, y, z, x + side * (0.08 + rand() * 0.06), y - 0.03 - rand() * 0.04, z + 0.04 + rand() * 0.05);
  }
}
const whiskerGeometry = new THREE.BufferGeometry();
whiskerGeometry.setAttribute('position', new THREE.Float32BufferAttribute(whiskerPositions, 3));
headGroup.add(new THREE.LineSegments(whiskerGeometry, whiskerMaterial));

// A white blaze laid along the front of the face.
const blazePoints = [
  new THREE.Vector3(0, 0.238, 0.035),
  new THREE.Vector3(0, 0.238, 0.130),
  new THREE.Vector3(0, 0.205, 0.255),
  new THREE.Vector3(0, 0.130, 0.390),
  new THREE.Vector3(0, 0.030, 0.520),
  new THREE.Vector3(0, -0.085, 0.645),
  new THREE.Vector3(0, -0.195, 0.745),
  new THREE.Vector3(0, -0.282, 0.810)
];
const blaze = new THREE.Mesh(buildRibbon(blazePoints, 0.038), blazeMaterial);
blaze.castShadow = false;
blaze.receiveShadow = false;
blaze.visible = true;
headGroup.add(blaze);

// Forelock.
const forelockGroup = new THREE.Group();
forelockGroup.position.set(0, 0.245, 0.120);
headGroup.add(forelockGroup);
for (let i = 0; i < 36; i++) {
  const side = (rand() - 0.5) * 0.20;
  const length = 0.16 + rand() * 0.08;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.30, -0.010, 0.080),
    new THREE.Vector3(side * 0.65, -0.070, 0.200),
    new THREE.Vector3(side * 0.95, -0.135, 0.350)
  ]);
  const strand = new THREE.Mesh(createTaperedTube(curve, 0.022, 0.0040, 6, 4), maneMaterial);
  strand.castShadow = false;
  strand.userData.phase = rand() * TAU;
  forelockGroup.add(strand);
  hairMeshes.push(strand);
}

/* ---- mane ---- */
const maneGroup = new THREE.Group();
neckGroup.add(maneGroup);
const maneStrands = [];
const maneCount = 90;
const neckCurve = new THREE.CatmullRomCurve3(neckPoints);
for (let i = 0; i < maneCount; i++) {
  const t = i / (maneCount - 1);
  const point = neckCurve.getPointAt(t);
  const tangent = neckCurve.getTangentAt(t).normalize();
  const axisB = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(1, 0, 0)).normalize();
  const rB = lerp(neckRadiiB[0], neckRadiiB[neckRadiiB.length - 1], t);
  const root = point.clone().addScaledVector(axisB, rB * 0.98);

  const side = i % 9 === 0 ? -1 : 1;
  const lateral = side * (0.175 + rand() * 0.095);
  const length = 0.25 + rand() * 0.27 + (1 - t) * 0.06;
  const curl = (rand() - 0.5) * 0.10;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lateral * 0.38, -length * 0.14, curl * 0.18),
    new THREE.Vector3(lateral * 0.88, -length * 0.54, curl * 0.45 - 0.03),
    new THREE.Vector3(lateral * 1.05 + (rand() - 0.5) * 0.04, -length, curl * 0.6 - 0.06)
  ]);
  const strand = new THREE.Mesh(createTaperedTube(curve, 0.016, 0.0030, 7, 4), maneMaterial);
  strand.position.copy(root);
  strand.rotation.z = side * (0.04 + rand() * 0.09);
  strand.rotation.x = -0.08 + rand() * 0.16;
  strand.castShadow = false;
  strand.receiveShadow = false;
  strand.userData.phase = rand() * TAU;
  strand.userData.baseRotZ = strand.rotation.z;
  strand.userData.baseRotX = strand.rotation.x;
  maneGroup.add(strand);
  maneStrands.push(strand);
  hairMeshes.push(strand);
}

// A short fringe along the crest covers the roots of the mane.
for (let i = 0; i < 40; i++) {
  const t = i / 31;
  const point = neckCurve.getPointAt(t);
  const tangent = neckCurve.getTangentAt(t).normalize();
  const axisB = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(1, 0, 0)).normalize();
  const rB = lerp(neckRadiiB[0], neckRadiiB[neckRadiiB.length - 1], t);
  const root = point.clone().addScaledVector(axisB, rB * 0.995);
  const side = i % 2 === 0 ? 1 : -1;
  const length = 0.075 + rand() * 0.095;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.012, 0.028, 0.006),
    new THREE.Vector3(side * 0.050, 0.018, -0.012),
    new THREE.Vector3(side * 0.088, -length, -0.020)
  ]);
  const strand = new THREE.Mesh(createTaperedTube(curve, 0.012, 0.0024, 6, 3), maneMaterial);
  strand.position.copy(root);
  strand.castShadow = false;
  maneGroup.add(strand);
  hairMeshes.push(strand);
}

// A draped, semi-transparent curtain of hair gives the mane real mass.
function createManeSheetGeometry(side, lengthScale) {
  const rows = 40;
  const cols = 9;
  const positions = [];
  const uvs = [];
  const indices = [];
  const axisA = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const axisB = new THREE.Vector3();

  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const centre = neckCurve.getPointAt(t);
    neckCurve.getTangentAt(t, tangent).normalize();
    axisB.crossVectors(tangent, axisA).normalize();
    const rx = lerp(neckRadiiX[0], neckRadiiX[neckRadiiX.length - 1], t);
    const rb = lerp(neckRadiiB[0], neckRadiiB[neckRadiiB.length - 1], t);
    const length = (0.34 + 0.065 * Math.sin(t * 19 + 1.4) + (1 - t) * 0.10) * lengthScale;

    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      let offsetX;
      let offsetY;
      let worldDrop = 0;
      if (u < 0.55) {
        const theta = (Math.PI / 2) * (1 - u / 0.55);
        offsetX = side * rx * Math.cos(theta) + side * 0.010;
        offsetY = rb * Math.sin(theta);
      } else {
        const q = (u - 0.55) / 0.45;
        offsetX = side * rx * 1.05 + side * 0.010;
        offsetY = 0;
        worldDrop = -length * q;
      }
      const wave = Math.sin(t * 23 + u * 2.1) * 0.009 * u;
      const point = centre.clone()
        .addScaledVector(axisA, offsetX)
        .addScaledVector(axisB, offsetY)
        .add(new THREE.Vector3(0, worldDrop, wave));
      positions.push(point.x, point.y, point.z);
      uvs.push(t, u);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

for (const [side, lengthScale] of [[1, 1.0], [-1, 0.72]]) {
  const sheet = new THREE.Mesh(createManeSheetGeometry(side, lengthScale), maneSheetMaterial);
  sheet.castShadow = false;
  sheet.receiveShadow = false;
  maneGroup.add(sheet);
  horseMeshes.push(sheet);
}

/* ---- tail ---- */
const tailGroup = new THREE.Group();
tailGroup.position.set(0, 1.92, -1.18);
bodyGroup.add(tailGroup);

const dockCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, -0.09, -0.12),
  new THREE.Vector3(0, -0.16, -0.25),
  new THREE.Vector3(0, -0.20, -0.36)
]);
const dock = new THREE.Mesh(createTaperedTube(dockCurve, 0.070, 0.040, 10, 8), maneMaterial);
dock.castShadow = true;
dock.receiveShadow = true;
tailGroup.add(dock);
horseMeshes.push(dock);

const tailBase = createEllipsoid([0.065, 0.082, 0.065], bodyMaterial, [0, 0.000, -0.010], [0.10, 0, 0], 28);
tailBase.castShadow = true;
tailBase.receiveShadow = true;
tailGroup.add(tailBase);
horseMeshes.push(tailBase);

for (let i = 0; i < 44; i++) {
  const t = i / 25;
  const point = dockCurve.getPointAt(t * 0.92);
  const spread = (rand() - 0.5) * 0.11;
  const coverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(spread * 0.4, -0.18 - rand() * 0.10, -0.10),
    new THREE.Vector3(spread, -0.55 - rand() * 0.25, -0.22)
  ]);
  const cover = new THREE.Mesh(createTaperedTube(coverCurve, 0.013, 0.0028, 7, 3), maneMaterial);
  cover.position.copy(point);
  cover.castShadow = false;
  tailGroup.add(cover);
  hairMeshes.push(cover);
}

const tailStrands = [];

// A soft central bundle prevents the tail from reading as loose wires.
const tailCoreCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, -0.19, -0.35),
  new THREE.Vector3(0, -0.42, -0.62),
  new THREE.Vector3(0, -0.78, -0.86),
  new THREE.Vector3(0, -1.13, -0.98)
]);
const tailCore = new THREE.Mesh(createTaperedTube(tailCoreCurve, 0.070, 0.012, 18, 6), maneMaterial);
tailCore.castShadow = false;
tailGroup.add(tailCore);

const tailCount = 130;
for (let i = 0; i < tailCount; i++) {
  const spread = (rand() - 0.5) * 0.19;
  const length = 0.88 + rand() * 0.52;
  const drift = (rand() - 0.5) * 0.26;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(spread * 0.35, -0.17, -0.20),
    new THREE.Vector3(spread * 0.7 + drift * 0.4, -0.48, -0.36),
    new THREE.Vector3(spread + drift, -length, -0.42 + rand() * 0.10)
  ]);
  const strand = new THREE.Mesh(createTaperedTube(curve, 0.0195, 0.0040, 11, 4), maneMaterial);
  strand.position.set(0, -0.19, -0.35);
  strand.castShadow = false;
  strand.userData.phase = rand() * TAU;
  tailGroup.add(strand);
  tailStrands.push(strand);
  hairMeshes.push(strand);
}

const tailSheetPoints = tailCoreCurve.getPoints(10);
const tailSheetA = new THREE.Mesh(buildRibbon(tailSheetPoints, 0.105), maneSheetMaterial);
tailSheetA.castShadow = false;
tailGroup.add(tailSheetA);
const tailSheetB = tailSheetA.clone();
tailSheetB.rotation.y = Math.PI / 2;
tailGroup.add(tailSheetB);

/* ---- legs ---- */
const legDefinitions = [
  {
    id: 'frontLeft', type: 'front', x: -0.275, hipY: 1.50, hipZ: 0.68,
    L1: 0.80, L2: 0.40, baseZ: 0.085, phase: { walk: 0.00, trot: 0.00, gallop: 0.45 }
  },
  {
    id: 'frontRight', type: 'front', x: 0.275, hipY: 1.50, hipZ: 0.68,
    L1: 0.80, L2: 0.40, baseZ: 0.085, phase: { walk: 0.50, trot: 0.50, gallop: 0.57 }
  },
  {
    id: 'hindLeft', type: 'hind', x: -0.325, hipY: 1.52, hipZ: -0.78,
    L1: 0.86, L2: 0.44, baseZ: 0.105, phase: { walk: 0.75, trot: 0.50, gallop: 0.00 }
  },
  {
    id: 'hindRight', type: 'hind', x: 0.325, hipY: 1.52, hipZ: -0.78,
    L1: 0.86, L2: 0.44, baseZ: 0.105, phase: { walk: 0.25, trot: 0.00, gallop: 0.12 }
  }
];

const legs = [];

function makeLeg(def) {
  const isFront = def.type === 'front';
  const root = new THREE.Group();
  root.position.set(def.x, def.hipY, def.hipZ);
  bodyGroup.add(root);

  const upper = new THREE.Group();
  root.add(upper);

  const upperPoints = isFront
    ? [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.14, 0.02),
        new THREE.Vector3(0, -0.34, -0.025),
        new THREE.Vector3(0, -0.55, 0.004),
        new THREE.Vector3(0, -0.70, 0.005),
        new THREE.Vector3(0, -def.L1, 0)
      ]
    : [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.14, 0.035),
        new THREE.Vector3(0, -0.31, 0.105),
        new THREE.Vector3(0, -0.49, 0.055),
        new THREE.Vector3(0, -0.66, -0.020),
        new THREE.Vector3(0, -0.79, -0.012),
        new THREE.Vector3(0, -def.L1, 0)
      ];
  const upperRadiiX = isFront
    ? [0.142, 0.135, 0.115, 0.094, 0.080, 0.067]
    : [0.182, 0.188, 0.162, 0.130, 0.102, 0.082, 0.069];
  const upperRadiiZ = isFront
    ? [0.172, 0.162, 0.130, 0.102, 0.086, 0.072]
    : [0.214, 0.210, 0.180, 0.144, 0.114, 0.092, 0.079];

  const upperGeometry = buildLoft({
    points: upperPoints,
    radiusX: upperRadiiX,
    radiusUp: upperRadiiZ,
    radiusDown: upperRadiiZ,
    radialSegments: 22,
    uvRepeat: [1.2, 1]
  });
  const upperMesh = new THREE.Mesh(upperGeometry, bodyMaterial);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upper.add(upperMesh);
  horseMeshes.push(upperMesh);

  const lower = new THREE.Group();
  lower.position.set(0, -def.L1, 0);
  upper.add(lower);

  const joint = createEllipsoid(
    isFront ? [0.060, 0.055, 0.070] : [0.070, 0.065, 0.082],
    bodyMaterial,
    [0, 0, isFront ? 0.002 : -0.006],
    [0.04, 0, 0],
    24
  );
  joint.castShadow = true;
  joint.receiveShadow = true;
  lower.add(joint);
  horseMeshes.push(joint);

  const lowerPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -def.L2 * 0.22, 0),
    new THREE.Vector3(0, -def.L2 * 0.52, 0),
    new THREE.Vector3(0, -def.L2 * 0.82, 0),
    new THREE.Vector3(0, -def.L2, 0)
  ];
  const lowerRadiiX = [0.069, 0.064, 0.058, 0.052, 0.049];
  const lowerRadiiZ = [0.079, 0.071, 0.063, 0.056, 0.054];
  const lowerGeometry = buildLoft({
    points: lowerPoints,
    radiusX: lowerRadiiX,
    radiusUp: lowerRadiiZ,
    radiusDown: lowerRadiiZ,
    radialSegments: 18,
    uvRepeat: [1, 1]
  });
  const lowerMesh = new THREE.Mesh(lowerGeometry, pointsMaterial);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  lower.add(lowerMesh);
  horseMeshes.push(lowerMesh);

  const fetlock = createEllipsoid([0.048, 0.048, 0.060], pointsMaterial, [0, -def.L2, 0.008], [0.05, 0, 0], 24);
  fetlock.castShadow = true;
  fetlock.receiveShadow = true;
  lower.add(fetlock);
  horseMeshes.push(fetlock);

  const pastern = new THREE.Group();
  pastern.position.set(0, -def.L2, 0);
  lower.add(pastern);

  const pasternPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.07, 0.005),
    new THREE.Vector3(0, -0.13, 0.012),
    new THREE.Vector3(0, -0.17, 0.016)
  ];
  const pasternGeometry = buildLoft({
    points: pasternPoints,
    radiusX: [0.050, 0.048, 0.047, 0.049],
    radiusUp: [0.057, 0.054, 0.052, 0.055],
    radiusDown: [0.057, 0.054, 0.052, 0.055],
    radialSegments: 16,
    uvRepeat: [1, 1]
  });
  const pasternMesh = new THREE.Mesh(pasternGeometry, pointsMaterial);
  pasternMesh.castShadow = true;
  pasternMesh.receiveShadow = true;
  pastern.add(pasternMesh);
  horseMeshes.push(pasternMesh);

  const hoofProfile = [
    new THREE.Vector2(0.064, 0.000),
    new THREE.Vector2(0.077, 0.014),
    new THREE.Vector2(0.079, 0.040),
    new THREE.Vector2(0.071, 0.074),
    new THREE.Vector2(0.058, 0.102),
    new THREE.Vector2(0.053, 0.112)
  ];
  const hoof = new THREE.Mesh(new THREE.LatheGeometry(hoofProfile, 24), hoofMaterial);
  hoof.position.y = -0.282;
  hoof.scale.z = 1.22;
  hoof.castShadow = true;
  hoof.receiveShadow = true;
  pastern.add(hoof);
  horseMeshes.push(hoof);

  const coronet = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.005, 6, 22), hoofMaterial);
  coronet.rotation.x = Math.PI / 2;
  coronet.position.y = -0.173;
  coronet.scale.z = 1.22;
  pastern.add(coronet);

  const sockLowerPoints = [
    new THREE.Vector3(0, -0.18, 0),
    new THREE.Vector3(0, -def.L2 * 0.48, 0),
    new THREE.Vector3(0, -def.L2 * 0.78, 0),
    new THREE.Vector3(0, -def.L2, 0)
  ];
  const sockLower = new THREE.Mesh(buildLoft({
    points: sockLowerPoints,
    radiusX: [0.066, 0.062, 0.056, 0.052],
    radiusUp: [0.073, 0.069, 0.061, 0.058],
    radiusDown: [0.073, 0.069, 0.061, 0.058],
    radialSegments: 16,
    uvRepeat: [1, 1]
  }), sockMaterial);
  sockLower.castShadow = true;
  sockLower.receiveShadow = true;
  sockLower.visible = false;
  lower.add(sockLower);

  const sockPastern = new THREE.Mesh(buildLoft({
    points: pasternPoints,
    radiusX: [0.053, 0.051, 0.050, 0.052],
    radiusUp: [0.061, 0.058, 0.056, 0.059],
    radiusDown: [0.061, 0.058, 0.056, 0.059],
    radialSegments: 14,
    uvRepeat: [1, 1]
  }), sockMaterial);
  sockPastern.castShadow = true;
  sockPastern.receiveShadow = true;
  sockPastern.visible = false;
  pastern.add(sockPastern);

  const leg = {
    ...def,
    root,
    upper,
    lower,
    pastern,
    baseY: 0.32 - def.hipY,
    upperAngle: 0,
    lowerAngle: 0,
    pasternAngle: 0,
    sockMeshes: [sockLower, sockPastern, fetlock],
    markable: []
  };
  legs.push(leg);
  return leg;
}

for (const def of legDefinitions) makeLeg(def);

/* ---- grounding shadow ---- */
const contactCanvas = makeCanvas(256);
{
  const ctx = contactCanvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.38, 'rgba(0,0,0,0.36)');
  g.addColorStop(0.72, 'rgba(0,0,0,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
}
const contactTexture = new THREE.CanvasTexture(contactCanvas);
const contactGroup = new THREE.Group();
contactGroup.position.y = 0.012;
const contactShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.8, 4.7),
  new THREE.MeshBasicMaterial({
    map: contactTexture,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    color: 0x0a100b
  })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.renderOrder = 1;
contactGroup.add(contactShadow);
scene.add(contactGroup);

/* ------------------------------------------------------------------
   State and animation
------------------------------------------------------------------- */

const GAITS = {
  idle: {
    label: 'idle',
    cadence: 0.0,
    stride: 0.0,
    lift: 0.0,
    stance: 0.65,
    bob: 0.0,
    speed: 0.0,
    message: 'She settles into stillness.'
  },
  walk: {
    label: 'walk',
    cadence: 1.18,
    stride: 0.24,
    lift: 0.12,
    stance: 0.62,
    bob: 0.018,
    bobFreq: 2,
    speed: 0.82,
    message: 'A four-beat walk. The meadow slows.'
  },
  trot: {
    label: 'trot',
    cadence: 1.72,
    stride: 0.34,
    lift: 0.19,
    stance: 0.46,
    bob: 0.042,
    bobFreq: 2,
    speed: 2.35,
    message: 'A bright, diagonal trot.'
  },
  gallop: {
    label: 'gallop',
    cadence: 2.55,
    stride: 0.48,
    lift: 0.28,
    stance: 0.34,
    bob: 0.065,
    bobFreq: 1,
    speed: 5.2,
    message: 'Hoofbeats, and then the wind.'
  }
};

const state = {
  gait: 'idle',
  clock: 0,
  gaitPhase: 0,
  motionBlend: 0,
  bodyBob: 0,
  markings: true,
  follow: true,
  sound: false,
  reaction: 0,
  reactionCooldown: 0,
  hover: false,
  lastPointer: { x: 0, y: 0 },
  toastTimer: null,
  moving: false,
  path: {
    active: false,
    angle: 0,
    radius: 8.0,
    origin: new THREE.Vector3(),
    centre: new THREE.Vector3(),
    right: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    baseYaw: 0
  }
};

function showToast(message, duration = 2600) {
  if (!ui.toast) return;
  ui.toast.textContent = message;
  ui.toast.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), duration);
}

function setGait(gaitName, { silent = false } = {}) {
  if (!GAITS[gaitName]) return;
  const wasIdle = state.gait === 'idle';
  state.gait = gaitName;
  ui.gaitButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.gait === gaitName));

  if (gaitName !== 'idle') {
    state.moving = true;
    if (!state.path.active) {
      const heading = new THREE.Vector3(Math.sin(horseRoot.rotation.y), 0, Math.cos(horseRoot.rotation.y));
      const right = new THREE.Vector3(heading.z, 0, -heading.x);
      state.path.active = true;
      state.path.angle = 0;
      state.path.origin.copy(horseRoot.position);
      state.path.baseYaw = horseRoot.rotation.y;
      state.path.forward.copy(heading);
      state.path.right.copy(right);
      state.path.centre.copy(horseRoot.position).addScaledVector(right, state.path.radius);
    }
  } else {
    state.moving = false;
    state.path.active = false;
  }

  if (!silent && gaitName !== 'idle') showToast(GAITS[gaitName].message);
  if (wasIdle && gaitName !== 'idle' && state.reaction <= 0) {
    state.reaction = Math.max(state.reaction, 0.01);
  }
}

function setCoat(coatName, { silent = false } = {}) {
  const coat = COATS[coatName];
  if (!coat) return;
  coatState.current = coatName;
  coatState.targets.body.set(coat.body);
  coatState.targets.points.set(coat.points);
  coatState.targets.mane.set(coat.mane);
  coatState.targets.sheen.set(coat.sheen);
  ui.swatches.forEach((b) => {
    const active = b.dataset.coat === coatName;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  if (!silent) showToast(`${coat.label}. A different light.`);
}

function applyMarkings() {
  for (const leg of legs) {
    for (const mesh of leg.sockMeshes) {
      if (mesh === leg.sockMeshes[leg.sockMeshes.length - 1]) {
        // The fetlock remains a physical part of the leg; only its coat
        // changes to white when socks are shown.
        mesh.material = state.markings ? sockMaterial : pointsMaterial;
      } else {
        mesh.visible = state.markings;
      }
    }
  }
  blaze.visible = state.markings;
}

function solveLeg(leg, targetY, targetZ, dt) {
  const dx = 0;
  const dy = targetY;
  const dz = targetZ;
  let distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  distance = clamp(distance, Math.abs(leg.L1 - leg.L2) + 0.001, leg.L1 + leg.L2 - 0.001);
  const phi = Math.atan2(dz, -dy);
  const cosBeta = clamp((distance * distance - leg.L1 * leg.L1 - leg.L2 * leg.L2) / (2 * leg.L1 * leg.L2), -1, 1);
  const betaMagnitude = Math.acos(cosBeta);
  const beta = leg.type === 'front' ? -betaMagnitude : betaMagnitude;
  const alpha1 = phi - Math.atan2(leg.L2 * Math.sin(beta), leg.L1 + leg.L2 * Math.cos(beta));

  leg.upperAngle = damp(leg.upperAngle, -alpha1, 24, dt);
  leg.lowerAngle = damp(leg.lowerAngle, -beta, 24, dt);
  leg.pasternAngle = damp(leg.pasternAngle, alpha1 + beta + 0.035, 18, dt);
  leg.upper.rotation.x = leg.upperAngle;
  leg.lower.rotation.x = leg.lowerAngle;
  leg.pastern.rotation.x = leg.pasternAngle;
}

function updateLegs(dt, time) {
  const gait = GAITS[state.gait];
  const blendTarget = state.gait === 'idle' ? 0 : 1;
  state.motionBlend = damp(state.motionBlend, blendTarget, state.gait === 'idle' ? 4.2 : 6.5, dt);
  const blend = state.motionBlend;

  if (state.gait !== 'idle' && blend > 0.001) {
    state.gaitPhase = (state.gaitPhase + dt * gait.cadence) % 1;
  }
  const bodyBob = state.bodyBob;

  for (const leg of legs) {
    let targetZ = leg.baseZ;
    let targetY = leg.baseY - bodyBob;

    if (state.gait !== 'idle' && blend > 0.001) {
      const phase = (state.gaitPhase + leg.phase[state.gait]) % 1;
      let lateral;
      let lift = 0;
      if (phase < gait.stance) {
        const p = phase / gait.stance;
        lateral = 1 - 2 * p;
      } else {
        const p = (phase - gait.stance) / (1 - gait.stance);
        lateral = -1 + 2 * smoothstep(p);
        lift = Math.sin(Math.PI * p) * gait.lift;
      }
      targetZ += lateral * gait.stride * blend;
      targetY += lift * blend;
    }

    // A whisper of idle weight-shift keeps her from feeling frozen.
    if (blend < 0.98) {
      const idleWeight = (1 - blend) * 0.006 * Math.sin(time * 0.72 + leg.phase.walk * TAU);
      targetY += idleWeight;
    }
    solveLeg(leg, targetY, targetZ, dt);
  }
}

function updatePath(dt) {
  const gait = GAITS[state.gait];
  if (!state.path.active || state.gait === 'idle') {
    state.moving = false;
    return;
  }
  const speed = gait.speed;
  const radius = state.path.radius;
  state.path.angle += (speed / radius) * dt;
  const a = state.path.angle;
  const pos = state.path.centre.clone()
    .addScaledVector(state.path.right, -radius * Math.cos(a))
    .addScaledVector(state.path.forward, radius * Math.sin(a));
  horseRoot.position.x = pos.x;
  horseRoot.position.z = pos.z;
  horseRoot.rotation.y = state.path.baseYaw + a;

  // A little lean into the turn.
  const lean = clamp((speed / radius) * 0.06, 0, 0.08);
  bodyGroup.rotation.z = damp(bodyGroup.rotation.z, -lean, 3.5, dt);
}

function updateAnimation(dt, time) {
  state.clock += dt;
  state.reactionCooldown = Math.max(0, state.reactionCooldown - dt);
  state.reaction = Math.max(0, state.reaction - dt);
  const gait = GAITS[state.gait];

  updatePath(dt);

  const movingBob = state.gait === 'idle' ? 0 : (gait.bob || 0) * Math.sin(state.gaitPhase * TAU * (gait.bobFreq || 1));
  const idleBreath = state.gait === 'idle' ? Math.sin(time * 1.25) * 0.005 : 0;
  state.bodyBob = damp(state.bodyBob, movingBob + idleBreath, 12, dt);
  bodyGroup.position.y = state.bodyBob;

  const reactionTarget = state.reaction > 0 ? Math.sin(clamp(state.reaction / 1.8, 0, 1) * Math.PI) : 0;
  const headToss = reactionTarget * smoothstep(clamp(state.reaction / 0.35, 0, 1));
  const idleNod = Math.sin(time * 0.52) * 0.018 + Math.sin(time * 0.21 + 1.7) * 0.011;
  const gaitNod = state.gait === 'idle' ? 0 : Math.sin(state.gaitPhase * TAU) * (state.gait === 'gallop' ? 0.085 : 0.026);
  const reactionNeck = headToss * -0.12;

  neckGroup.rotation.x = damp(neckGroup.rotation.x, idleNod * 0.55 + gaitNod * 0.4 + reactionNeck, 5, dt);
  neckGroup.rotation.y = damp(neckGroup.rotation.y, Math.sin(time * 0.33) * 0.012 + headToss * 0.16, 4, dt);
  headGroup.rotation.x = damp(headGroup.rotation.x, idleNod * 1.1 + gaitNod - headToss * 0.34, 6, dt);
  headGroup.rotation.y = damp(headGroup.rotation.y, Math.sin(time * 0.42 + 0.8) * 0.025 - headToss * 0.10, 5, dt);
  headGroup.rotation.z = damp(headGroup.rotation.z, Math.sin(time * 0.27) * 0.007, 4, dt);

  // Ear flick: independent, quick, alive.
  for (const ear of ears) {
    const flick = Math.sin(time * 2.6 + ear.phase) * 0.05 + Math.sin(time * 11.3 + ear.phase * 3) * 0.013;
    ear.group.rotation.z = ear.side * -0.21 + ear.side * flick;
    ear.group.rotation.x = -0.18 + Math.sin(time * 1.7 + ear.phase) * 0.015;
  }

  // Eyes blink rarely and softly.
  const blinkWave = Math.max(0, Math.sin(time * 0.47 + 0.3));
  const blink = blinkWave > 0.985 ? 0.18 : 1;
  for (const eye of eyeGroups) {
    eye.eye.scale.y = damp(eye.eye.scale.y, 0.053 * blink, 26, dt);
    eye.iris.scale.y = damp(eye.iris.scale.y, 0.032 * blink, 26, dt);
    eye.pupil.scale.y = damp(eye.pupil.scale.y, 0.018 * blink, 26, dt);
  }

  // Mane and forelock movement.
  const maneSway = Math.sin(time * 1.15) * 0.028 + Math.sin(time * 0.51 + 1.1) * 0.018;
  maneGroup.rotation.x = maneSway * 0.7;
  maneGroup.rotation.z = maneSway * 0.55;
  for (const strand of maneStrands) {
    const sway = Math.sin(time * 1.5 + strand.userData.phase) * 0.018;
    strand.rotation.z = strand.userData.baseRotZ + sway;
    strand.rotation.x = strand.userData.baseRotX + Math.sin(time * 1.08 + strand.userData.phase * 1.7) * 0.012;
  }
  forelockGroup.rotation.x = Math.sin(time * 1.55 + 0.4) * 0.035;
  forelockGroup.rotation.z = Math.sin(time * 1.1 + 0.8) * 0.025;

  // Tail: a slow pendulum, then a livelier swish when she moves.
  const tailEnergy = state.gait === 'idle' ? 1 : state.gait === 'walk' ? 1.5 : state.gait === 'trot' ? 2.1 : 3.0;
  const swish = Math.sin(time * 0.57 * tailEnergy) * 0.10 + Math.sin(time * 1.38 * tailEnergy + 1.2) * 0.035;
  tailGroup.rotation.y = swish;
  tailGroup.rotation.x = damp(tailGroup.rotation.x, (state.gait === 'gallop' ? 0.14 : 0.03) + Math.sin(time * 1.1) * 0.025, 4, dt);
  for (const strand of tailStrands) {
    strand.rotation.z = Math.sin(time * 1.34 * tailEnergy + strand.userData.phase) * 0.025;
    strand.rotation.x = Math.sin(time * 0.98 * tailEnergy + strand.userData.phase * 1.4) * 0.018;
  }

  // Body mood: tiny pitch / roll, strongest at a gallop.
  const bodyPitch = state.gait === 'idle' ? 0 : Math.sin(state.gaitPhase * TAU) * (state.gait === 'gallop' ? 0.018 : 0.006);
  bodyGroup.rotation.x = damp(bodyGroup.rotation.x, bodyPitch, 7, dt);

  updateLegs(dt, time);

  // Coat colours settle rather than snap.
  const colorLambda = 5.5;
  coatState.colors.body.lerp(coatState.targets.body, 1 - Math.exp(-colorLambda * dt));
  coatState.colors.points.lerp(coatState.targets.points, 1 - Math.exp(-colorLambda * dt));
  coatState.colors.mane.lerp(coatState.targets.mane, 1 - Math.exp(-colorLambda * dt));
  coatState.colors.sheen.lerp(coatState.targets.sheen, 1 - Math.exp(-colorLambda * dt));
  bodyMaterial.color.copy(coatState.colors.body);
  pointsMaterial.color.copy(coatState.colors.points);
  maneMaterial.color.copy(coatState.colors.mane);
  maneSheetMaterial.color.copy(coatState.colors.mane);
  bodyMaterial.sheenColor.copy(coatState.colors.sheen);
  maneMaterial.sheenColor.copy(coatState.colors.sheen).multiplyScalar(0.42);
  maneSheetMaterial.sheenColor.copy(coatState.colors.sheen).multiplyScalar(0.32);

  // Contact shadow and directional light follow the mare.
  contactGroup.position.x = horseRoot.position.x;
  contactGroup.position.z = horseRoot.position.z;
  contactGroup.rotation.y = horseRoot.rotation.y;
  const shadowScale = state.gait === 'gallop' ? 1.08 : 1;
  contactShadow.scale.set(shadowScale, shadowScale, 1);

  sunTarget.set(horseRoot.position.x, 1.15, horseRoot.position.z);
  sunLight.target.position.copy(sunTarget);
  sunLight.position.copy(sunTarget).addScaledVector(sunDirection, 26);
  sunLight.target.updateMatrixWorld();

  // Camera follows the mare's travel if requested.
  if (state.follow) {
    const desired = new THREE.Vector3(horseRoot.position.x, 1.30, horseRoot.position.z + 0.20);
    const delta = desired.sub(controls.target).multiplyScalar(1 - Math.exp(-5.2 * dt));
    controls.target.add(delta);
    camera.position.add(delta);
  }
}

/* ------------------------------------------------------------------
   Sound
------------------------------------------------------------------- */

let audioContext = null;

function ensureAudio() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

function playWhinny() {
  if (!state.sound) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.18, now + 0.035);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.28);
  master.connect(ctx.destination);

  // The voiced part of a whinny: a descending, vibrato-rich call.
  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(610, now);
  voice.frequency.linearRampToValueAtTime(540, now + 0.22);
  voice.frequency.linearRampToValueAtTime(305, now + 0.95);
  voice.frequency.linearRampToValueAtTime(240, now + 1.22);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 22;
  const vibratoGain = ctx.createGain();
  vibratoGain.gain.value = 26;
  vibrato.connect(vibratoGain).connect(voice.frequency);
  const formant = ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.frequency.setValueAtTime(920, now);
  formant.frequency.linearRampToValueAtTime(720, now + 1.0);
  formant.Q.value = 1.8;
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 0.9;
  voice.connect(formant).connect(voiceGain).connect(master);

  // A breathy edge.
  const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.35), ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 1450;
  noiseFilter.Q.value = 1.1;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.035, now + 0.05);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
  noise.connect(noiseFilter).connect(noiseGain).connect(master);

  voice.start(now);
  vibrato.start(now);
  noise.start(now);
  voice.stop(now + 1.3);
  vibrato.stop(now + 1.3);
  noise.stop(now + 1.35);
}

/* ------------------------------------------------------------------
   Interaction
------------------------------------------------------------------- */

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let pointerDown = { x: 0, y: 0, time: 0, active: false };
let hoverCheckAt = 0;

function pointFromEvent(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function horseHitFromEvent(event) {
  pointFromEvent(event);
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(horseMeshes, false);
  return hits.length > 0;
}

function greetHorse() {
  if (state.reactionCooldown > 0) return;
  state.reaction = 1.8;
  state.reactionCooldown = 4.0;
  playWhinny();
  showToast(state.sound ? 'A soft whinny. She turns toward you.' : 'She turns toward you.', 3000);
}

renderer.domElement.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (now < hoverCheckAt) return;
  hoverCheckAt = now + 90;
  const hit = horseHitFromEvent(event);
  if (hit !== state.hover) {
    state.hover = hit;
    renderer.domElement.classList.toggle('is-hovering', hit);
  }
});

renderer.domElement.addEventListener('pointerleave', () => {
  state.hover = false;
  renderer.domElement.classList.remove('is-hovering');
});

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerDown = { x: event.clientX, y: event.clientY, time: performance.now(), active: true };
});

renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pointerDown.active) return;
  const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  const elapsed = performance.now() - pointerDown.time;
  pointerDown.active = false;
  if (moved < 5 && elapsed < 700 && horseHitFromEvent(event)) {
    greetHorse();
  }
});

renderer.domElement.addEventListener('dblclick', () => {
  setGait('gallop');
});

for (const button of ui.gaitButtons) {
  button.addEventListener('click', () => setGait(button.dataset.gait));
}

for (const button of ui.swatches) {
  button.addEventListener('click', () => setCoat(button.dataset.coat));
}

ui.markingsToggle.addEventListener('change', () => {
  state.markings = ui.markingsToggle.checked;
  applyMarkings();
});

ui.followToggle.addEventListener('change', () => {
  state.follow = ui.followToggle.checked;
});

ui.orbitToggle.addEventListener('change', () => {
  controls.autoRotate = ui.orbitToggle.checked;
  if (ui.orbitToggle.checked) showToast('A slow, private study.', 2200);
});

ui.soundButton.addEventListener('click', () => {
  state.sound = !state.sound;
  ui.soundButton.setAttribute('aria-pressed', String(state.sound));
  if (state.sound) {
    ensureAudio();
    showToast('Sound is on. Click her to listen.', 2400);
  } else {
    showToast('Sound is off.', 1800);
  }
});

function resetView() {
  const center = new THREE.Vector3(horseRoot.position.x, 1.30, horseRoot.position.z + 0.20);
  const offset = new THREE.Vector3(5.4, 1.95, 8.15);
  const goal = center.clone().add(offset);
  // Keep the reset gesture gentle but immediate enough to feel responsive.
  controls.target.copy(center);
  camera.position.copy(goal);
  camera.lookAt(center);
  controls.update();
  showToast('A fresh perspective.', 1900);
}

ui.resetButton.addEventListener('click', resetView);

ui.fullscreenButton.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    console.warn('Fullscreen is unavailable in this browser.', error);
  }
});

ui.sunRange.addEventListener('input', () => {
  setSun(parseFloat(ui.sunRange.value));
});

window.addEventListener('keydown', (event) => {
  if (event.target.closest('input, button, textarea, select')) return;
  const key = event.key.toLowerCase();
  if (key === '1') setGait('idle');
  else if (key === '2') setGait('walk');
  else if (key === '3') setGait('trot');
  else if (key === '4') setGait('gallop');
  else if (key === ' ') {
    event.preventDefault();
    greetHorse();
  }
});

/* ------------------------------------------------------------------
   Resize, visibility, and the render loop
------------------------------------------------------------------- */

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
}

window.addEventListener('resize', resize, { passive: true });

let paused = false;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
});

renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  paused = true;
  showError(new Error('The WebGL context was lost. Reloading the page usually restores the meadow.'));
});

let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - last) / 1000;
  last = now;
  if (paused) return;
  const dt = Math.min(0.05, Math.max(0.0001, rawDt));
  const time = now / 1000;

  updateAnimation(dt, time);
  controls.update();

  if (grassMaterial.userData.shader) {
    grassMaterial.userData.shader.uniforms.uTime.value = time;
  }

  renderer.render(scene, camera);
}

/* ------------------------------------------------------------------
   Begin
------------------------------------------------------------------- */

async function begin() {
  setLoader(12, 'Waking the meadow');
  await nextFrame();
  setLoader(34, 'Raising the light');
  await nextFrame();
  setLoader(58, 'Sculpting Aurelia');
  await nextFrame();
  // A small pause lets the type and atmosphere land before the reveal.
  await new Promise((resolve) => setTimeout(resolve, 340));
  setLoader(84, 'Teaching her to breathe');
  await nextFrame();
  applyMarkings();
  setCoat('bay', { silent: true });
  setGait('idle', { silent: true });
  setSun(parseFloat(ui.sunRange.value));
  setLoader(100, 'Aurelia');
  await new Promise((resolve) => setTimeout(resolve, 420));
  ui.loader.classList.add('is-hidden');
  requestAnimationFrame(animate);
}

window.__aurelia = { scene, camera, controls, horseRoot, setGait, setCoat, ground, sunLight, renderer, sky, bodyMaterial, groundMaterial };

begin().catch(showError);
