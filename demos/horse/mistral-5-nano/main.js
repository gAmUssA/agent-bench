import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const sceneContainer = document.querySelector('#scene');
const speedInput = document.querySelector('#speed');
const speedValue = document.querySelector('#speed-value');
const playToggle = document.querySelector('#play-toggle');
const motionStatus = document.querySelector('#motion-status');
const resetView = document.querySelector('#reset-view');
const fullscreenButton = document.querySelector('#fullscreen-button');
const swatches = document.querySelectorAll('.swatch');

// ---------------------------------------------------------------------------
// Scene, camera, and soft studio lighting
// ---------------------------------------------------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e5dc');
scene.fog = new THREE.Fog('#e9e5dc', 12, 24);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
const initialCameraPosition = new THREE.Vector3(5.2, 3.5, 6.4);
const initialTarget = new THREE.Vector3(0, 1.45, 0);
camera.position.copy(initialCameraPosition);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
sceneContainer.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(initialTarget);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 4;
controls.maxDistance = 13;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI / 2;
controls.update();

const hemisphere = new THREE.HemisphereLight(0xfff4e8, 0x8b7c68, 1.5);
scene.add(hemisphere);

const keyLight = new THREE.DirectionalLight(0xfff0dc, 3.1);
keyLight.position.set(-3, 7, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -5;
keyLight.shadow.camera.right = 5;
keyLight.shadow.camera.top = 5;
keyLight.shadow.camera.bottom = -5;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 18;
keyLight.shadow.radius = 4;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdde8f0, 1.25);
fillLight.position.set(4, 3, -4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffe5c8, 0.8);
rimLight.position.set(-4, 2, -3);
scene.add(rimLight);

// A quiet circular stage keeps the focus on the animal.
const platform = new THREE.Mesh(
  new THREE.CylinderGeometry(4.15, 4.15, 0.12, 64),
  new THREE.MeshStandardMaterial({ color: '#d8d0c5', roughness: 0.96 }),
);
platform.position.y = -0.06;
platform.receiveShadow = true;
scene.add(platform);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(4.15, 64),
  new THREE.MeshStandardMaterial({ color: '#d9d2c8', roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0.002;
ground.receiveShadow = true;
scene.add(ground);

const stageRing = new THREE.Mesh(
  new THREE.TorusGeometry(4.15, 0.012, 8, 64),
  new THREE.MeshStandardMaterial({ color: '#b9ab99', roughness: 0.8 }),
);
stageRing.rotation.x = -Math.PI / 2;
stageRing.position.y = 0.012;
scene.add(stageRing);

// ---------------------------------------------------------------------------
// Materials and small procedural texture
// ---------------------------------------------------------------------------

function createCoatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e9e9e9';
  context.fillRect(0, 0, 256, 256);

  // Fine, deterministic grain gives the coat a subtle natural texture.
  for (let i = 0; i < 1800; i += 1) {
    const x = (i * 73 + 19) % 256;
    const y = (i * 137 + 41) % 256;
    const value = 210 + (i % 37);
    context.fillStyle = `rgb(${value}, ${value}, ${value})`;
    context.fillRect(x, y, 1, 2 + (i % 3));
  }
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 31 + 7) % 256;
    context.strokeStyle = 'rgba(180, 180, 180, 0.16)';
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + 3, 256);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const coatTexture = createCoatTexture();
const coatMaterial = new THREE.MeshStandardMaterial({
  color: '#8a4b2a',
  map: coatTexture,
  bumpMap: coatTexture,
  bumpScale: 0.018,
  roughness: 0.72,
  metalness: 0,
});
const maneMaterial = new THREE.MeshStandardMaterial({
  color: '#2c1d17',
  roughness: 0.86,
});
const hoofMaterial = new THREE.MeshStandardMaterial({
  color: '#24211e',
  roughness: 0.62,
});
const eyeMaterial = new THREE.MeshStandardMaterial({
  color: '#111411',
  roughness: 0.18,
  metalness: 0.08,
});
const eyeHighlightMaterial = new THREE.MeshStandardMaterial({
  color: '#fff4df',
  roughness: 0.2,
});

// ---------------------------------------------------------------------------
// Geometry helpers: lofted anatomy, tapered limbs, and flowing strands
// ---------------------------------------------------------------------------

function createLoft(sections, material, radialSegments = 32) {
  const vertices = [];
  const indices = [];
  const uvs = [];
  const ringSize = radialSegments + 1;

  sections.forEach((section, sectionIndex) => {
    for (let j = 0; j <= radialSegments; j += 1) {
      const theta = (j / radialSegments) * Math.PI * 2;
      vertices.push(
        section.rx * Math.cos(theta),
        (section.y || 0) + section.ry * Math.sin(theta),
        section.z,
      );
      uvs.push(j / radialSegments, sectionIndex / (sections.length - 1));
    }
  });

  for (let i = 0; i < sections.length - 1; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * ringSize + j;
      const b = a + 1;
      const c = (i + 1) * ringSize + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Close the loft with cap vertices so the silhouette stays solid.
  const firstCenter = vertices.length / 3;
  vertices.push(0, sections[0].y || 0, sections[0].z);
  uvs.push(0.5, 0);
  const lastCenter = vertices.length / 3;
  vertices.push(0, sections[sections.length - 1].y || 0, sections[sections.length - 1].z);
  uvs.push(0.5, 1);

  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(firstCenter, j + 1, j);
    const lastRing = (sections.length - 1) * ringSize;
    indices.push(lastCenter, lastRing + j, lastRing + j + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSegment(start, end, startRadius, endRadius, material, radialSegments = 24) {
  const direction = end.clone().sub(start);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(endRadius, startRadius, length, radialSegments, 1, false);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSphere(position, scale, material, radius = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), material);
  mesh.position.copy(position);
  mesh.scale.copy(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createStrand(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 8, false), material);
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// The horse: a lofted barrel, arched neck, long head, articulated legs
// ---------------------------------------------------------------------------

const horse = new THREE.Group();
horse.rotation.y = 0.35;
scene.add(horse);

const body = new THREE.Group();
horse.add(body);

const barrel = createLoft(
  [
    { z: -1.25, rx: 0.16, ry: 0.28, y: 1.55 },
    { z: -1.12, rx: 0.48, ry: 0.52, y: 1.55 },
    { z: -0.85, rx: 0.67, ry: 0.65, y: 1.55 },
    { z: -0.45, rx: 0.72, ry: 0.68, y: 1.57 },
    { z: 0, rx: 0.68, ry: 0.62, y: 1.55 },
    { z: 0.45, rx: 0.72, ry: 0.67, y: 1.57 },
    { z: 0.85, rx: 0.62, ry: 0.65, y: 1.58 },
    { z: 1.12, rx: 0.43, ry: 0.52, y: 1.62 },
    { z: 1.25, rx: 0.20, ry: 0.32, y: 1.62 },
  ],
  coatMaterial,
  40,
);
body.add(barrel);

// The neck rises from the shoulder to the head, with a thick, natural taper.
const neck = createSegment(
  new THREE.Vector3(0, 1.72, 0.85),
  new THREE.Vector3(0, 2.35, 1.18),
  0.46,
  0.27,
  coatMaterial,
  32,
);
neck.scale.x = 1.12;
body.add(neck);

const head = new THREE.Group();
head.position.set(0, 2.42, 1.22);
head.rotation.x = 0.16;
body.add(head);

const headLoft = createLoft(
  [
    { z: -0.25, rx: 0.25, ry: 0.30, y: 0 },
    { z: 0, rx: 0.32, ry: 0.38, y: 0 },
    { z: 0.25, rx: 0.30, ry: 0.36, y: 0 },
    { z: 0.55, rx: 0.24, ry: 0.29, y: -0.02 },
    { z: 0.8, rx: 0.19, ry: 0.23, y: -0.04 },
    { z: 0.95, rx: 0.16, ry: 0.18, y: -0.05 },
  ],
  coatMaterial,
  32,
);
head.add(headLoft);

// Ears, with a darker inner plane to give them depth.
[-1, 1].forEach((side) => {
  const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 16), coatMaterial);
  ear.position.set(side * 0.16, 0.43, 0.02);
  ear.rotation.z = side * -0.18;
  ear.castShadow = true;
  head.add(ear);

  const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.25, 12), maneMaterial);
  innerEar.position.set(side * 0.16, 0.43, 0.055);
  innerEar.rotation.z = side * -0.18;
  head.add(innerEar);
});

// Eyes and tiny highlights make the face read clearly at any orbit angle.
[-1, 1].forEach((side) => {
  const eye = createSphere(
    new THREE.Vector3(side * 0.29, 0.12, 0.35),
    new THREE.Vector3(0.65, 1, 0.72),
    eyeMaterial,
    0.065,
  );
  head.add(eye);
  const highlight = createSphere(
    new THREE.Vector3(side * 0.31, 0.15, 0.38),
    new THREE.Vector3(1, 1, 1),
    eyeHighlightMaterial,
    0.018,
  );
  head.add(highlight);

  const nostril = createSphere(
    new THREE.Vector3(side * 0.11, -0.1, 0.91),
    new THREE.Vector3(0.7, 1, 0.5),
    maneMaterial,
    0.045,
  );
  head.add(nostril);
});

const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.02), maneMaterial);
mouth.position.set(0, -0.16, 0.94);
head.add(mouth);

// Mane strands follow the back of the neck rather than floating above it.
for (let i = 0; i < 7; i += 1) {
  const offset = (i % 2 === 0 ? -1 : 1) * (0.04 + i * 0.012);
  const strand = createStrand(
    [
      new THREE.Vector3(offset, 1.82, 0.55),
      new THREE.Vector3(offset * 0.8, 2.08, 0.61),
      new THREE.Vector3(offset * 0.55, 2.35, 0.76),
      new THREE.Vector3(offset * 0.25, 2.58, 0.91),
    ],
    0.035 + (i % 3) * 0.009,
    maneMaterial,
  );
  body.add(strand);
}

// A small forelock adds character to the head.
for (let i = 0; i < 3; i += 1) {
  const forelock = createStrand(
    [
      new THREE.Vector3((i - 1) * 0.07, 0.37, -0.02),
      new THREE.Vector3((i - 1) * 0.06, 0.22, 0.18),
      new THREE.Vector3((i - 1) * 0.05, 0.12, 0.38),
    ],
    0.035,
    maneMaterial,
  );
  head.add(forelock);
}

// The tail is a group of curved strands, animated independently.
const tail = new THREE.Group();
tail.position.set(0, 1.65, -1.1);
body.add(tail);
for (let i = 0; i < 6; i += 1) {
  const offset = (i - 2.5) * 0.045;
  const strand = createStrand(
    [
      new THREE.Vector3(offset, 0, 0),
      new THREE.Vector3(offset * 0.8, -0.22, -0.35),
      new THREE.Vector3(offset * 0.5, -0.62, -0.55),
      new THREE.Vector3(offset * 0.2, -1.0, -0.45),
    ],
    0.045 + (i % 2) * 0.012,
    maneMaterial,
  );
  tail.add(strand);
}

// Four two-joint legs. Each lower leg is a child of its upper leg, so the
// gait remains anatomically connected while the hooves move naturally.
const legs = [];
const legConfigs = [
  { x: -0.43, z: 0.82, phase: 0, front: true },
  { x: 0.43, z: 0.82, phase: Math.PI, front: true },
  { x: -0.43, z: -0.82, phase: Math.PI, front: false },
  { x: 0.43, z: -0.82, phase: 0, front: false },
];

const upperLength = 0.58;
const lowerLength = 0.72;

legConfigs.forEach((config) => {
  const leg = new THREE.Group();
  leg.position.set(config.x, 1.32, config.z);
  horse.add(leg);

  const upper = new THREE.Group();
  leg.add(upper);
  const upperEnd = new THREE.Vector3(0, -upperLength, config.front ? 0.08 : -0.08);
  upper.add(
    createSegment(
      new THREE.Vector3(0, 0, 0),
      upperEnd,
      config.front ? 0.18 : 0.20,
      0.12,
      coatMaterial,
    ),
  );

  const hip = createSphere(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1, 1.15, 1),
    coatMaterial,
    0.18,
  );
  leg.add(hip);

  const lower = new THREE.Group();
  lower.position.copy(upperEnd);
  upper.add(lower);
  lower.add(
    createSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -lowerLength, -0.04),
      0.11,
      0.075,
      coatMaterial,
    ),
  );

  const knee = createSphere(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1, 1, 1),
    coatMaterial,
    0.115,
  );
  lower.add(knee);

  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.13, 16), hoofMaterial);
  hoof.position.set(0, -lowerLength + 0.065, -0.04);
  hoof.scale.z = 1.35;
  hoof.castShadow = true;
  lower.add(hoof);

  legs.push({ leg, upper, lower, config });
});

// ---------------------------------------------------------------------------
// Interaction and animation
// ---------------------------------------------------------------------------

let playing = true;
let motionTime = 0;
let speed = Number(speedInput.value);

const clock = new THREE.Clock();

function updateMotionStatus() {
  if (!playing) {
    motionStatus.textContent = 'Still';
    playToggle.querySelector('.play-icon').textContent = '▶';
    playToggle.setAttribute('aria-label', 'Start horse motion');
  } else if (speed === 0) {
    motionStatus.textContent = 'Still';
    playToggle.querySelector('.play-icon').textContent = '▶';
    playToggle.setAttribute('aria-label', 'Start horse motion');
  } else {
    motionStatus.textContent = 'Walking';
    playToggle.querySelector('.play-icon').textContent = 'Ⅱ';
    playToggle.setAttribute('aria-label', 'Pause horse motion');
  }
}

function animateHorse(time) {
  const isMoving = playing && speed > 0;
  legs.forEach(({ upper, lower, config }) => {
    if (isMoving) {
      const phase = time * 2.4 + config.phase;
      upper.rotation.x = Math.sin(phase) * 0.22;
      lower.rotation.x = Math.sin(phase + 0.8) * 0.14;
    } else {
      upper.rotation.x = 0;
      lower.rotation.x = 0;
    }
  });

  body.position.y = isMoving ? Math.sin(time * 2.4) * 0.035 : 0;
  head.rotation.x = 0.16 + (isMoving ? Math.sin(time * 1.7) * 0.025 : 0);
  tail.rotation.y = isMoving ? Math.sin(time * 0.8) * 0.12 : 0;
  tail.rotation.x = isMoving ? Math.sin(time * 1.1) * 0.04 : 0;
}

speedInput.addEventListener('input', (event) => {
  speed = Number(event.target.value);
  speedValue.textContent = `${speed.toFixed(1)}×`;
  updateMotionStatus();
});

function togglePlayback() {
  if (playing && speed > 0) {
    playing = false;
  } else {
    if (speed === 0) {
      speed = 1;
      speedInput.value = '1';
      speedValue.textContent = '1.0×';
    }
    playing = true;
  }
  updateMotionStatus();
}

playToggle.addEventListener('click', togglePlayback);

swatches.forEach((swatch) => {
  swatch.addEventListener('click', () => {
    swatches.forEach((item) => item.classList.remove('active'));
    swatch.classList.add('active');
    const color = swatch.dataset.color;
    coatMaterial.color.set(color);
    maneMaterial.color.set(color === '#d8c7b2' ? '#8a6f4e' : '#2c1d17');
  });
});

resetView.addEventListener('click', () => {
  camera.position.copy(initialCameraPosition);
  controls.target.copy(initialTarget);
  controls.update();
});

fullscreenButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen can be unavailable in embedded previews; the scene remains usable.
  }
});

window.addEventListener('keydown', (event) => {
  const target = event.target;
  const isControl = target instanceof Element && target.closest('input, button');
  if (event.code === 'Space' && !isControl) {
    event.preventDefault();
    togglePlayback();
  }
});

function resize() {
  const width = sceneContainer.clientWidth;
  const height = sceneContainer.clientHeight;
  if (width === 0 || height === 0) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(sceneContainer);
resize();
updateMotionStatus();

function render() {
  const delta = Math.min(clock.getDelta(), 0.05);
  if (playing) motionTime += delta * speed;
  animateHorse(motionTime);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

render();
