// Island world: terrain, water, trees, rocks, sky props. All geometry is
// generated here from a seeded RNG so every load (and every screenshot
// setup) sees the same island.
const RIDGE = { x: 0, z: -30, h: 6.5, sigma: 11 };

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Analytic ground height shared by the mesh and by every entity that stands
// on it, so feet never float or sink.
export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const calm = Math.min(1, Math.max(0, (r - 7) / 14)); // flat clearing at spawn
  let h = calm * (Math.sin(x * 0.16) * Math.cos(z * 0.13) * 0.7 + Math.sin(x * 0.05 + z * 0.07) * 0.9);
  const dx = x - RIDGE.x, dz = z - RIDGE.z;
  h += RIDGE.h * Math.exp(-(dx * dx + dz * dz) / (2 * RIDGE.sigma * RIDGE.sigma));
  if (r > 52) h -= (r - 52) * 0.35; // beach slopes into the sea
  return h;
}

function inViewCorridor(x, z) {
  // Keep the sight line from the spawn clearing to the ridge free of trees so
  // the giant is always readable from where the player starts.
  return Math.abs(x) < 10 && z > -34 && z < 14;
}

export function buildWorld(scene) {
  const rng = mulberry(20261130);
  const group = new THREE.Group();
  scene.add(group);

  // ---- terrain with vertex colors ----
  const SIZE = 150, SEG = 72;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrassA = new THREE.Color(0x5da244), cGrassB = new THREE.Color(0x7dbb52);
  const cSand = new THREE.Color(0xe6cf96), cRock = new THREE.Color(0x8a7a63);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    const r = Math.hypot(x, z);
    const n = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.7) * Math.cos(z * 0.6 - x * 0.4);
    tmp.copy(cGrassA).lerp(cGrassB, n);
    if (r > 47) tmp.lerp(cSand, Math.min(1, (r - 47) / 6));
    const rd = Math.hypot(x - RIDGE.x, z - RIDGE.z);
    if (rd < 15) tmp.lerp(cRock, Math.min(0.85, (15 - rd) / 12));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.receiveShadow = true;
  group.add(terrain);

  // ---- sea ----
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(220, 40),
    new THREE.MeshLambertMaterial({ color: 0x2e7fb8, transparent: true, opacity: 0.9 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.55;
  group.add(sea);

  // ---- trees (instanced trunks + cone canopies) ----
  const treeSpots = [];
  let guard = 0;
  while (treeSpots.length < 42 && guard++ < 4000) {
    const a = rng() * Math.PI * 2, r = 12 + rng() * 36;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inViewCorridor(x, z)) continue;
    if (Math.hypot(x - RIDGE.x, z - RIDGE.z) < 13) continue;
    if (treeSpots.some(t => Math.hypot(t.x - x, t.z - z) < 4.5)) continue;
    treeSpots.push({ x, z, s: 0.85 + rng() * 0.6, rot: rng() * Math.PI * 2 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6);
  const canopyGeo = new THREE.ConeGeometry(1.9, 4.6, 7);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x6e4a2a }), treeSpots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshLambertMaterial({ color: 0x2f7a33 }), treeSpots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  treeSpots.forEach((t, i) => {
    const y = groundHeight(t.x, t.z);
    e.set(0, t.rot, 0); q.setFromEuler(e);
    sc.set(t.s, t.s, t.s);
    v.set(t.x, y + 1.1 * t.s, t.z); m4.compose(v, q, sc); trunks.setMatrixAt(i, m4);
    v.set(t.x, y + (2.2 + 2.3) * t.s, t.z); m4.compose(v, q, sc); canopies.setMatrixAt(i, m4);
  });
  canopies.castShadow = true;
  group.add(trunks, canopies);

  // ---- decorative rocks + grass tufts (instanced) ----
  const rockSpots = [];
  guard = 0;
  while (rockSpots.length < 26 && guard++ < 2000) {
    const a = rng() * Math.PI * 2, r = 6 + rng() * 44;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inViewCorridor(x, z) && z < 0) continue;
    rockSpots.push({ x, z, s: 0.4 + rng() * 1.1, rot: rng() * Math.PI * 2 });
  }
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.7, 0),
    new THREE.MeshLambertMaterial({ color: 0x9a958c }), rockSpots.length);
  rockSpots.forEach((t, i) => {
    e.set(t.rot, t.rot * 2, 0); q.setFromEuler(e);
    sc.set(t.s, t.s * 0.7, t.s);
    v.set(t.x, groundHeight(t.x, t.z) + 0.2, t.z); m4.compose(v, q, sc); rocks.setMatrixAt(i, m4);
  });
  group.add(rocks);

  const TUFTS = 260;
  const tufts = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.32, 0.8, 5),
    new THREE.MeshLambertMaterial({ color: 0x6fb84a }), TUFTS);
  for (let i = 0; i < TUFTS; i++) {
    const a = rng() * Math.PI * 2, r = 3 + rng() * 46;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    e.set((rng() - 0.5) * 0.3, rng() * 3, (rng() - 0.5) * 0.3); q.setFromEuler(e);
    const s = 0.7 + rng() * 0.9; sc.set(s, s, s);
    v.set(x, groundHeight(x, z) + 0.3, z); m4.compose(v, q, sc); tufts.setMatrixAt(i, m4);
  }
  group.add(tufts);

  // ---- sky props: sun, moon, stars, fireflies ----
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffdf8a, fog: false }));
  group.add(sun);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xe8eefc, fog: false }));
  group.add(moon);

  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2, el = 0.12 + rng() * 1.3, R = 260;
    starPos[i * 3] = Math.cos(a) * Math.cos(el) * R;
    starPos[i * 3 + 1] = Math.sin(el) * R;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * R;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  const flyGeo = new THREE.BufferGeometry();
  const flyPos = new Float32Array(70 * 3);
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2, r = 4 + rng() * 34;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    flyPos[i * 3] = x; flyPos[i * 3 + 1] = groundHeight(x, z) + 0.8 + rng() * 1.6; flyPos[i * 3 + 2] = z;
  }
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flyMat = new THREE.PointsMaterial({ color: 0xffe98a, size: 0.28, transparent: true, opacity: 0 });
  const fireflies = new THREE.Points(flyGeo, flyMat);
  group.add(fireflies);

  return {
    group, treeSpots, sun, moon, stars, starMat, flyMat, fireflies, sea,
    ridgePos: new THREE.Vector3(RIDGE.x, groundHeight(RIDGE.x, RIDGE.z), RIDGE.z),
    groundHeight,
  };
}
