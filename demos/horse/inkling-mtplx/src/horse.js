import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Builds a stylized-but-realistic horse from primitives + deformed geometries.
// Horse faces +Z. All measurements in meters. Ground plane is y = 0.
// ---------------------------------------------------------------------------
export function createHorse({
  coat = 0x6e4423,        // bay
  mane = 0x241305,
  muzzle = 0x3a2b1d,
} = {}) {
  const group = new THREE.Group();
  group.name = 'horse';

  const coatColor = new THREE.Color(coat);
  const mat = {
    coat: new THREE.MeshPhysicalMaterial({ color: coatColor, roughness: 0.68, metalness: 0.0, sheen: 0.85, sheenColor: coatColor.clone().multiplyScalar(1.35), sheenRoughness: 0.55 }),
    coatDark: new THREE.MeshPhysicalMaterial({ color: coatColor.clone().multiplyScalar(0.82), roughness: 0.72, metalness: 0.0, sheen: 0.6, sheenColor: coatColor.clone().multiplyScalar(1.2), sheenRoughness: 0.6 }),
    mane: new THREE.MeshStandardMaterial({ color: mane, roughness: 0.95 }),
    hoof: new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.45, metalness: 0.05 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x16100b, roughness: 0.4 }),
    muzzle: new THREE.MeshStandardMaterial({ color: muzzle, roughness: 0.6 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x120b06, roughness: 0.12, metalness: 0.35 }),
    shine: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }),
    hoofRim: new THREE.MeshStandardMaterial({ color: 0x4d3a26, roughness: 0.6 }),
  };

  const add = (parent, mesh, x = 0, y = 0, z = 0) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // ------------------------------ Torso -----------------------------------
  const torso = add(group, new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat.coat), 0, 1.62, 0);
  torso.scale.set(0.53, 0.68, 1.04);

  // Rump (rear haunch) and chest — overlapping spheres for a natural silhouette
  const rump = add(group, new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat.coatDark), 0, 1.64, -0.72);
  rump.scale.set(0.51, 0.60, 0.62);
  const chest = add(group, new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat.coat), 0, 1.56, 0.74);
  chest.scale.set(0.46, 0.56, 0.52);
  // Belly shading (slightly darker, subtle)
  const belly = add(group, new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat.coatDark), 0, 1.24, 0.05);
  belly.scale.set(0.40, 0.34, 0.78);

  // ------------------------------ Neck ------------------------------------
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.74, 0.80);
  neckPivot.rotation.x = 0.86; // tilt forward
  group.add(neckPivot);

  const neckMesh = add(neckPivot, new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.46, 1.18, 28), mat.coat), 0, 0.59, 0);
  const neckBase = add(neckPivot, new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat.coat), 0, 0.06, 0);
  neckBase.scale.set(0.47, 0.55, 0.44);

  // Mane along the back of the neck (local -Z side)
  const maneSegs = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const y = 0.14 + i * 0.095;
    const neckR = 0.46 + (0.235 - 0.46) * (y / 1.18);   // matches cylinder taper
    const seg = add(neckPivot, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mat.mane), 0, y, -(neckR + 0.015));
    seg.scale.set(0.10, 0.15 - t * 0.03, 0.065);
    seg.rotation.x = -0.10;
    maneSegs.push(seg);
  }

  // ------------------------------ Head ------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 1.13, 0.02);
  head.rotation.x = -0.58; // fold downward
  neckPivot.add(head);

  const skull = add(head, new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat.coat), 0, 0.00, 0.10);
  skull.scale.set(0.235, 0.275, 0.40);

  // Muzzle: tapered cylinder along +Z, tilted slightly down
  const muzzleGroup = new THREE.Group();
  muzzleGroup.position.set(0, -0.07, 0.28);
  muzzleGroup.rotation.x = 0.30;
  head.add(muzzleGroup);
  const muzzleMesh = add(muzzleGroup, new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.205, 0.62, 20), mat.muzzle), 0, 0, 0.31);
  muzzleMesh.rotation.x = Math.PI / 2;
  const noseBand = add(muzzleGroup, new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.10, 20), mat.hoof), 0, 0, 0.56);
  noseBand.rotation.x = Math.PI / 2;
  // Nostrils
  for (const s of [-1, 1]) {
    add(muzzleGroup, new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mat.dark), s * 0.05, 0.02, 0.615);
  }
  // Jaw
  const jaw = add(head, new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat.coatDark), 0, -0.185, 0.28);
  jaw.scale.set(0.150, 0.11, 0.30);

  // Ears
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.105, 0.245, -0.02);
    ear.rotation.z = -s * 0.14;
    ear.rotation.x = -0.28;
    head.add(ear);
    const cone = add(ear, new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 12), mat.coat), 0, 0.11, 0);
    const inner = add(ear, new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 10), mat.muzzle), 0, 0.085, 0.018);
    inner.rotation.x = 0.25;
    ears.push({ group: ear, base: { x: -0.28, z: -s * 0.14 } });
  }
  // Forelock tuft on top of skull
  const forelock = add(head, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mat.mane), 0, 0.245, 0.02);
  forelock.scale.set(0.11, 0.075, 0.16);

  // Eyes with highlight
  for (const s of [-1, 1]) {
    add(head, new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mat.eye), s * 0.205, 0.045, 0.235);
    add(head, new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), mat.shine), s * 0.215, 0.075, 0.258);
  }

  // ------------------------------ Legs ------------------------------------
  function makeLeg(x, z) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.18, z);
    group.add(pivot);

    const upper = add(pivot, new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.104, 0.55, 18), mat.coat), 0, -0.275, 0);
    upper.castShadow = true;
    const knee = add(pivot, new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), mat.coatDark), 0, -0.55, 0);

    const lowerGroup = new THREE.Group();
    lowerGroup.position.y = -0.55;
    pivot.add(lowerGroup);

    add(lowerGroup, new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.055, 0.50, 14), mat.coatDark), 0, -0.26, 0);
    const fetlock = add(lowerGroup, new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mat.coatDark), 0, -0.505, 0);
    fetlock.scale.set(1, 0.8, 1);
    const hoof = add(lowerGroup, new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.108, 0.13, 16), mat.hoof), 0, -0.585, 0);
    const rim = add(lowerGroup, new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.100, 0.035, 16), mat.hoofRim), 0, -0.515, 0);

    return { pivot, lowerGroup, knee, fetlock };
  }

  const legs = {
    FL: makeLeg(0.26, 0.60),
    FR: makeLeg(-0.26, 0.60),
    BL: makeLeg(0.28, -0.68),
    BR: makeLeg(-0.28, -0.68),
  };

  // ------------------------------ Tail ------------------------------------
  const tail = new THREE.Group();
  tail.position.set(0, 1.72, -1.02);
  tail.rotation.x = 0.42;
  group.add(tail);

  const tailSeg1 = add(tail, new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.42, 14), mat.coatDark), 0, -0.20, 0);
  const tailSeg2 = add(tail, new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.40, 14), mat.mane), 0, -0.56, 0);
  const tailTip = add(tail, new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.55, 14), mat.mane), 0, -0.95, 0);
  tailTip.rotation.x = Math.PI; // point down
  tailTip.scale.set(1, 1, 0.72);

  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return {
    group, torso, neck: neckPivot, head, ears, tail, legs, belly,
    maneSegs, forelock, skull,
  };
}
