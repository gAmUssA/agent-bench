/*
 * horse.js — procedural 3D horse rig (pure Three.js, no DOM).
 * The horse stands at the origin facing +Z, hooves on y=0, ~1.6m at the withers.
 * Exposes the rig graph plus gait data and pose functions so the animation
 * logic can be unit-tested headlessly.
 */
import * as THREE from 'three';

/* ================= materials ================= */

export function createMaterials() {
  return {
    coatVC: new THREE.MeshStandardMaterial({
      color: 0x6b4226, roughness: 0.7, metalness: 0, envMapIntensity: 0.4, vertexColors: true
    }),
    coatMat: new THREE.MeshStandardMaterial({
      color: 0x6b4226, roughness: 0.7, metalness: 0, envMapIntensity: 0.4
    }),
    pointsMat: new THREE.MeshStandardMaterial({
      color: 0x211712, roughness: 0.85, metalness: 0, envMapIntensity: 0.3
    }),
    hoofMat: new THREE.MeshStandardMaterial({
      color: 0x2e2a26, roughness: 0.35, metalness: 0.05, envMapIntensity: 0.5
    }),
    eyeMat: new THREE.MeshStandardMaterial({
      color: 0x14100c, roughness: 0.12, metalness: 0, envMapIntensity: 0.9
    }),
    nostrilMat: new THREE.MeshStandardMaterial({
      color: 0x1a130e, roughness: 0.6, metalness: 0
    })
  };
}

/* ================= lofted geometry helper ================= */
// Builds a smooth tube through elliptical cross-sections along a Catmull-Rom axis.
function loftGeometry(sections, tubularSegments = 64, radialSegments = 24) {
  const curve = new THREE.CatmullRomCurve3(
    sections.map(s => new THREE.Vector3(s.p[0], s.p[1], s.p[2])), false, 'catmullrom', 0.5);
  const radii = new THREE.CatmullRomCurve3(
    sections.map(s => new THREE.Vector3(s.w, s.d, 0)), false, 'catmullrom', 0.5);

  const rows = tubularSegments + 1;
  const cols = radialSegments + 1;
  const positions = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(1, 0, 0);
  const c = new THREE.Vector3(), T = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3();

  for (let i = 0; i < rows; i++) {
    const t = i / tubularSegments;
    curve.getPoint(t, c);
    curve.getTangent(t, T).normalize();
    R.crossVectors(T, up);
    if (R.lengthSq() < 1e-8) R.crossVectors(T, altUp);
    R.normalize();
    U.crossVectors(R, T).normalize();
    const rd = radii.getPoint(t);
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j % radialSegments) / radialSegments * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(
        c.x + R.x * ca * rd.x + U.x * sa * rd.y,
        c.y + R.y * ca * rd.x + U.y * sa * rd.y,
        c.z + R.z * ca * rd.x + U.z * sa * rd.y
      );
    }
  }
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j, b = a + 1, d = a + cols, e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  // end caps (fan to center vertices)
  const centerStart = new THREE.Vector3(); curve.getPoint(0, centerStart);
  const centerEnd = new THREE.Vector3(); curve.getPoint(1, centerEnd);
  positions.push(centerStart.x, centerStart.y, centerStart.z);
  positions.push(centerEnd.x, centerEnd.y, centerEnd.z);
  const iStart = rows * cols, iEnd = iStart + 1;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(iStart, j, j + 1);                                              // start cap
    indices.push(iEnd, tubularSegments * cols + j + 1, tubularSegments * cols + j); // end cap
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // weld seam normals (column 0 and `radialSegments` share positions)
  const nrm = geo.attributes.normal;
  for (let i = 0; i < rows; i++) {
    const a = i * cols, b = i * cols + radialSegments;
    const nx = (nrm.getX(a) + nrm.getX(b)) * 0.5;
    const ny = (nrm.getY(a) + nrm.getY(b)) * 0.5;
    const nz = (nrm.getZ(a) + nrm.getZ(b)) * 0.5;
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(a, nx / l, ny / l, nz / l);
    nrm.setXYZ(b, nx / l, ny / l, nz / l);
  }
  return geo;
}

// subtle deterministic coat shading: darker toward the belly, faint mottling
function addCoatShading(geo) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const f = 0.80 + 0.20 * THREE.MathUtils.smoothstep(y, 0.75, 1.45);
    const mottle = 1 + 0.045 * Math.sin(y * 37.0 + x * 23.0 + z * 19.0);
    const v = f * mottle;
    colors[i * 3] = v; colors[i * 3 + 1] = v; colors[i * 3 + 2] = v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/* ================= section definitions ================= */

const BODY_SECTIONS = [
  { p: [0, 1.10,  0.86], w: 0.160, d: 0.200 },  // chest front
  { p: [0, 1.14,  0.62], w: 0.300, d: 0.360 },  // shoulder / chest
  { p: [0, 1.17,  0.15], w: 0.315, d: 0.385 },  // barrel / girth
  { p: [0, 1.15, -0.35], w: 0.290, d: 0.360 },  // loin
  { p: [0, 1.19, -0.75], w: 0.270, d: 0.335 },  // croup
  { p: [0, 1.12, -1.02], w: 0.150, d: 0.200 }   // rear
];

const NECK_SECTIONS = [
  { p: [0, 1.30, 0.55], w: 0.260, d: 0.340 },   // base (blends into chest, forms withers)
  { p: [0, 1.48, 0.70], w: 0.190, d: 0.260 },
  { p: [0, 1.66, 0.84], w: 0.145, d: 0.200 },
  { p: [0, 1.84, 0.97], w: 0.120, d: 0.155 },
  { p: [0, 1.98, 1.06], w: 0.105, d: 0.125 }    // poll
];

const HEAD_SECTIONS = [
  { p: [0, 2.02, 1.06], w: 0.095, d: 0.115 },   // behind the ears
  { p: [0, 2.00, 1.15], w: 0.115, d: 0.140 },   // forehead
  { p: [0, 1.94, 1.26], w: 0.125, d: 0.150 },   // cheeks
  { p: [0, 1.86, 1.38], w: 0.090, d: 0.105 },   // transition to muzzle
  { p: [0, 1.79, 1.49], w: 0.072, d: 0.088 },
  { p: [0, 1.74, 1.57], w: 0.062, d: 0.075 }    // muzzle / nose
];

const CREST = [
  [0, 1.62, 0.52], [0, 1.74, 0.66], [0, 1.86, 0.79],
  [0, 1.97, 0.90], [0, 2.06, 1.00], [0, 2.08, 1.03]
];

/* ================= rig construction ================= */

export function buildHorse() {
  const M = createMaterials();
  const horse = new THREE.Group();
  const bodyGroup = new THREE.Group();
  horse.add(bodyGroup);

  /* --- torso --- */
  const torsoGeo = loftGeometry(BODY_SECTIONS, 72, 28);
  addCoatShading(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, M.coatVC);
  bodyGroup.add(torsoMesh);

  /* --- neck --- */
  const neckGeo = loftGeometry(NECK_SECTIONS, 40, 24);
  addCoatShading(neckGeo);
  const neckMesh = new THREE.Mesh(neckGeo, M.coatVC);
  bodyGroup.add(neckMesh);

  /* --- head (pivots at the poll) --- */
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.00, 1.08);
  bodyGroup.add(headPivot);

  function atPivot(mesh) {
    mesh.position.sub(headPivot.position);
    headPivot.add(mesh);
    return mesh;
  }

  const headGeo = loftGeometry(HEAD_SECTIONS, 40, 24);
  addCoatShading(headGeo);
  const headMesh = atPivot(new THREE.Mesh(headGeo, M.coatVC));

  // jaw / throatlatch
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), M.coatMat);
  jaw.scale.set(0.100, 0.075, 0.150);
  jaw.position.set(0, 1.86, 1.24);
  atPivot(jaw);

  // eyes
  const eyes = [];
  for (const s of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.030, 16, 12), M.eyeMat);
    eye.position.set(s * 0.098, 1.975, 1.19);
    atPivot(eye);
    eyes.push(eye);
  }

  // nostrils
  for (const s of [1, -1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), M.nostrilMat);
    nostril.scale.set(0.016, 0.024, 0.018);
    nostril.position.set(s * 0.030, 1.755, 1.575);
    atPivot(nostril);
  }

  // ears (pivot groups at the base so they can twitch)
  const ears = [];
  for (const s of [1, -1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(s * 0.055, 0.09, -0.04);   // headPivot-relative (poll area)
    const baseZ = -s * 0.28;               // tilt outward
    earGroup.rotation.set(-0.15, 0, baseZ);
    earGroup.userData.baseZ = baseZ;
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 10), M.coatMat);
    ear.position.y = 0.07;
    ear.scale.x = 0.75;
    earGroup.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.11, 8), M.nostrilMat);
    inner.position.set(0, 0.065, 0.012);
    inner.scale.x = 0.7;
    earGroup.add(inner);
    headPivot.add(earGroup);
    ears.push(earGroup);
  }

  // forelock
  for (const [fx, fy, fz] of [[-0.015, 2.10, 1.10], [0.015, 2.11, 1.11], [0, 2.09, 1.12]]) {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.11, 6), M.pointsMat);
    lock.position.set(fx, fy, fz);
    lock.position.sub(headPivot.position);
    lock.rotation.x = 2.55 + Math.random() * 0.3;
    lock.scale.x = 0.55;
    headPivot.add(lock);
  }

  /* --- mane along the crest --- */
  const maneTufts = [];
  for (const [mx, my, mz] of CREST) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.11, 6), M.pointsMat);
    tuft.position.set(mx, my + 0.03, mz);
    tuft.rotation.x = -0.5 + (Math.random() - 0.5) * 0.2;
    tuft.rotation.z = (Math.random() - 0.5) * 0.3;
    tuft.scale.x = 0.55;
    tuft.userData.crest = [mx, my, mz];
    bodyGroup.add(tuft);
    maneTufts.push(tuft);
  }

  /* --- legs: 4-joint chain (shoulder/hip → elbow/stifle → knee/hock → fetlock) + hoof --- */
  const legs = [];
  function buildLeg(front, side) {
    const key = (front ? 'F' : 'H') + (side > 0 ? 'L' : 'R');
    const root = new THREE.Group();
    root.position.set(side * (front ? 0.20 : 0.21), front ? 1.28 : 1.316, front ? 0.50 : -0.70);

    const L = front ? [0.34, 0.40, 0.36] : [0.42, 0.40, 0.36];
    const Rr = front ? [0.075, 0.055, 0.032] : [0.095, 0.055, 0.032];
    const rest = front ? [0.02, -0.02, -0.02, 0.05] : [-0.45, 0.55, -0.10, -0.02];
    const j1 = new THREE.Group();
    const j2 = new THREE.Group(); j2.position.y = -L[0];
    const j3 = new THREE.Group(); j3.position.y = -L[1];
    const j4 = new THREE.Group(); j4.position.y = -L[2];
    root.add(j1); j1.add(j2); j2.add(j3); j3.add(j4);

    const seg = (radius, length) => {
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, Math.max(0.01, length - radius * 1.4), 6, 12),
        M.coatMat);
      m.position.y = -length / 2;
      return m;
    };
    j1.add(seg(Rr[0], L[0]));
    j2.add(seg(Rr[1], L[1]));
    j3.add(seg(Rr[2], L[2]));

    // pastern + hoof
    const pastern = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.05, 4, 10), M.coatMat);
    pastern.position.y = -0.045;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.11, 18), M.hoofMat);
    hoof.position.y = -0.135;
    j4.add(pastern, hoof);

    j1.rotation.x = rest[0];
    j2.rotation.x = rest[1];
    j3.rotation.x = rest[2];
    j4.rotation.x = rest[3];

    bodyGroup.add(root);
    // rest-pose foot z-offset (local), used as the stride centre
    const rz0 = -(L[0] * Math.sin(rest[0]) + L[1] * Math.sin(rest[0] + rest[1]) +
                  L[2] * Math.sin(rest[0] + rest[1] + rest[2]));
    // adopt the IK solution at the rest target as the canonical rest pose,
    // so rest and gaits live on the same manifold
    const leg = { key, front, root, j1, j2, j3, j4, rest, L, z0: rz0 };
    const sol = solveLeg(leg, rest[0], 0, rz0, root.position.y, 0);
    leg.rest = sol;
    j1.rotation.x = sol[0]; j2.rotation.x = sol[1];
    j3.rotation.x = sol[2]; j4.rotation.x = sol[3];
    legs.push(leg);

    // muscular hind thigh
    if (!front) {
      const muscle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), M.coatMat);
      muscle.scale.set(0.10, 0.21, 0.16);
      muscle.position.set(side * 0.20, 1.12, -0.61);
      muscle.rotation.x = -0.45;
      bodyGroup.add(muscle);
    }
  }
  buildLeg(true, 1); buildLeg(true, -1);
  buildLeg(false, 1); buildLeg(false, -1);

  /* --- tail: chained segments --- */
  const TAIL_ABS = [0.95, 0.80, 0.66, 0.56, 0.50, 0.46];       // absolute rest angles (down-back)
  const TAIL = [
    { l: 0.14, r: 0.055 }, { l: 0.16, r: 0.050 }, { l: 0.17, r: 0.045 },
    { l: 0.16, r: 0.038 }, { l: 0.15, r: 0.030 }, { l: 0.16, r: 0.022 }
  ];
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 1.40, -0.96);
  bodyGroup.add(tailRoot);
  const tailSegs = [];
  const tailRel = [];
  {
    let parent = tailRoot;
    for (let i = 0; i < TAIL.length; i++) {
      const rel = TAIL_ABS[i] - (i > 0 ? TAIL_ABS[i - 1] : 0);
      tailRel.push(rel);
      const g = new THREE.Group();
      if (i > 0) g.position.y = -TAIL[i - 1].l;
      g.rotation.x = rel;
      const mesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(TAIL[i].r, Math.max(0.01, TAIL[i].l - TAIL[i].r), 4, 10),
        M.pointsMat);
      mesh.position.y = -TAIL[i].l / 2;
      g.add(mesh);
      parent.add(g);
      parent = g;
      tailSegs.push(g);
    }
  }

  horse.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return {
    horse, bodyGroup, headPivot, ears, tailSegs, tailRel, legs, maneTufts,
    torsoMesh, neckMesh, headMesh, materials: M,
    parts: { eyes, CREST, BODY_SECTIONS, NECK_SECTIONS, HEAD_SECTIONS }
  };
}

/* ================= gaits ================= */
// p: phase (0..1 of stride), ss: swing scale, ks: knee-bend scale, b: constant stance bias
export const GAITS = {
  idle: {
    freq: 0.00, swing: 0.00, knee: 0.00, bob: 0.000, pitch: 0.000, roll: 0.000, headBob: 0.000, clear: 0.00, stride: 0.00,
    legs: {
      FL: { p: 0.00, ss: 0, ks: 0, b: 0 }, FR: { p: 0.50, ss: 0, ks: 0, b: 0 },
      HL: { p: 0.25, ss: 0, ks: 0, b: 0 }, HR: { p: 0.75, ss: 0, ks: 0, b: 0 }
    }
  },
  walk: {   // four-beat: hind-left, fore-left, hind-right, fore-right
    freq: 0.60, swing: 0.34, knee: 0.55, bob: 0.016, pitch: 0.010, roll: 0.014, headBob: 0.030, clear: 0.13, stride: 0.26,
    legs: {
      HL: { p: 0.00, ss: 1.00, ks: 1.00, b: 0 }, FL: { p: 0.25, ss: 1.00, ks: 1.00, b: 0 },
      HR: { p: 0.50, ss: 1.00, ks: 1.00, b: 0 }, FR: { p: 0.75, ss: 1.00, ks: 1.00, b: 0 }
    }
  },
  trot: {   // two-beat diagonal pairs
    freq: 1.50, swing: 0.52, knee: 0.72, bob: 0.038, pitch: 0.022, roll: 0.018, headBob: 0.050, clear: 0.24, stride: 0.42,
    legs: {
      HL: { p: 0.00, ss: 1.05, ks: 1.00, b: 0 }, FR: { p: 0.00, ss: 1.05, ks: 1.00, b: 0 },
      HR: { p: 0.50, ss: 1.05, ks: 1.00, b: 0 }, FL: { p: 0.50, ss: 1.05, ks: 1.00, b: 0 }
    }
  },
  gallop: { // hind pair then fore pair, with body pitch and reach
    freq: 1.05, swing: 0.42, knee: 0.75, bob: 0.045, pitch: 0.055, roll: 0.014, headBob: 0.060, clear: 0.32, stride: 0.60,
    legs: {
      HL: { p: 0.00, ss: 0.90, ks: 0.90, b:  0.10 }, HR: { p: 0.10, ss: 0.90, ks: 0.90, b:  0.10 },
      FL: { p: 0.52, ss: 1.00, ks: 0.90, b: -0.08 }, FR: { p: 0.62, ss: 1.00, ks: 0.90, b: -0.08 }
    }
  }
};

const PARAM_KEYS = ['freq', 'swing', 'knee', 'bob', 'pitch', 'roll', 'headBob', 'clear', 'stride'];
const LEG_KEYS = ['FL', 'FR', 'HL', 'HR'];
const LEG_PARAM_KEYS = ['p', 'ss', 'ks', 'b'];

export function approachParams(cur, gaitName, k) {
  const g = GAITS[gaitName];
  for (const key of PARAM_KEYS) cur[key] += (g[key] - cur[key]) * k;
  for (const lk of LEG_KEYS) {
    const c = cur.legs[lk], t = g.legs[lk];
    for (const pk of LEG_PARAM_KEYS) c[pk] += (t[pk] - c[pk]) * k;
  }
}

/* ================= posing ================= */
// Stance-foot IK: the hoof is driven to an exact target (grounded during stance,
// lifted and swept during swing) by a closed-form two-bone solve, so body bob
// reads as suspension and hooves never sink through the ground.
const FOOT_OFF = 0.19;                                  // j4 origin → hoof sole
const _rootPos = new THREE.Vector3();
const wrapPI = (x) => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

function solveLeg(leg, a1, worldFootY, targetZ, rootY, rx) {
  const L1 = leg.L[0], L2 = leg.L[1], L3 = leg.L[2];   // sole hangs FOOT_OFF below j4
  // body-local plane coords of the j4-origin target, compensating body pitch
  const py = (worldFootY - rootY + targetZ * Math.sin(rx)) / Math.cos(rx) + FOOT_OFF;
  const ky = -L1 * Math.cos(a1), kz = -L1 * Math.sin(a1);
  let uy = py - ky, uz = targetZ - kz;
  let d = Math.hypot(uy, uz);
  const dMax = L2 + L3 - 0.002, dMin = Math.abs(L2 - L3) + 0.02;
  const dc = THREE.MathUtils.clamp(d, dMin, dMax);
  if (d > 1e-6) { uy *= dc / d; uz *= dc / d; }
  const thU = Math.atan2(uz, uy);
  const alpha = Math.acos(THREE.MathUtils.clamp((L2 * L2 + dc * dc - L3 * L3) / (2 * L2 * dc), -1, 1));
  const elb = Math.acos(THREE.MathUtils.clamp((L2 * L2 + L3 * L3 - dc * dc) / (2 * L2 * L3), -1, 1));
  const sg = leg.front ? 1 : -1;                 // elbow direction: fore knee fwd, hock back
  const th2 = thU - sg * alpha;
  const th3 = th2 + sg * (Math.PI - elb);
  const a2 = wrapPI(th2 - Math.PI - a1);
  const a3 = wrapPI(th3 - th2);
  const a = [a1, a2, a3, wrapPI(-(a1 + a2 + a3))];
  a[1] = THREE.MathUtils.clamp(a[1], -0.6, 1.35);
  a[2] = THREE.MathUtils.clamp(a[2], -1.6, 1.6);
  a[3] = THREE.MathUtils.clamp(a[3], -0.7, 0.7);
  return a;
}

// Body bob/pitch/roll, leg kinematics and head nod for a given stride phase.
export function poseLocomotion(rig, cur, w0, t, idleMix) {
  rig.bodyGroup.position.y =
    cur.bob * Math.sin(2 * w0 + 0.6) +
    idleMix * 0.004 * Math.sin(t * 0.9);
  rig.bodyGroup.rotation.x =
    cur.pitch * Math.sin(2 * w0 + 1.9) +
    idleMix * 0.006 * Math.sin(t * 0.7);
  rig.bodyGroup.rotation.z =
    cur.roll * Math.sin(w0 + 0.3) +
    idleMix * 0.012 * Math.sin(t * 0.45);

  // breathing (torso only, so feet stay planted)
  const br = 0.5 + 0.5 * Math.sin(t * 1.5);
  rig.torsoMesh.scale.set(1 + 0.005 * br, 1 + 0.010 * br, 1 + 0.004 * br);

  for (const leg of rig.legs) {
    const cfg = cur.legs[leg.key];
    const w = w0 + cfg.p * Math.PI * 2;
    const s = Math.sin(w);
    let lift = -Math.sin(w + 0.9);
    lift = lift > 0 ? lift * lift * (3 - 2 * lift) : 0;
    const a1 = leg.rest[0] - cur.swing * cfg.ss * s * 0.25 + cfg.b;

    leg.root.getWorldPosition(_rootPos);
    const targetY = lift * (cur.clear * (0.6 + 0.4 * cfg.ss));
    const targetZ = leg.z0 - cur.stride * cfg.ss * s * 0.5;
    const a = solveLeg(leg, a1, targetY, targetZ, _rootPos.y, rig.bodyGroup.rotation.x);
    leg.j1.rotation.x = a[0];
    leg.j2.rotation.x = a[1];
    leg.j3.rotation.x = a[2];
    leg.j4.rotation.x = a[3];
  }

  rig.headPivot.rotation.x =
    cur.headBob * Math.sin(2 * w0 + 2.6) +
    idleMix * (0.05 * Math.sin(t * 0.8) + 0.02 * Math.sin(t * 1.7 + 1));
  rig.headPivot.rotation.y =
    idleMix * (0.22 * Math.sin(t * 0.33) + 0.07 * Math.sin(t * 0.9 + 2));
  rig.headPivot.rotation.z = idleMix * 0.03 * Math.sin(t * 0.5 + 1);
}