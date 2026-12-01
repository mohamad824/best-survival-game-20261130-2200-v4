// Gather nodes: stone piles, berry bushes, vine tangles and herb patches,
// plus the world's trees as the wood source. Each node respawns the next day.
import { groundHeight, mulberry } from './world.js';

export const NODE_YIELD = {
  stone: { item: 'stone', min: 2, max: 3, label: 'Stone' },
  wood: { item: 'wood', min: 2, max: 2, label: 'Wood' },
  berries: { item: 'berries', min: 2, max: 2, label: 'Berries' },
  vine: { item: 'vine', min: 2, max: 2, label: 'Vine' },
  herb: { item: 'herb', min: 1, max: 1, label: 'Herb' },
};

function stonePile() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xa8a294 });
  [[0, 0.35, 0, 0.75], [0.7, 0.25, 0.3, 0.5], [-0.6, 0.28, 0.35, 0.55], [0.15, 0.8, -0.1, 0.45], [-0.3, 0.22, -0.55, 0.42]].forEach(([x, y, z, s]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat);
    m.position.set(x, y, z); m.castShadow = true;
    g.add(m);
  });
  return g;
}
function berryBush() {
  const g = new THREE.Group();
  const leaf = new THREE.MeshLambertMaterial({ color: 0x2e7a35 });
  const berry = new THREE.MeshLambertMaterial({ color: 0xc22e4a });
  [[0, 0.55, 0, 0.8], [0.6, 0.4, 0.2, 0.55], [-0.55, 0.42, -0.15, 0.5]].forEach(([x, y, z, s]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), leaf);
    m.position.set(x, y, z); m.castShadow = true;
    g.add(m);
  });
  const rng = mulberry(77);
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, b = rng() * 1.1;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), berry);
    m.position.set(Math.cos(a) * Math.cos(b) * 0.8, 0.55 + Math.sin(b) * 0.6, Math.sin(a) * Math.cos(b) * 0.8);
    g.add(m);
  }
  return g;
}
function vineTangle() {
  const g = new THREE.Group();
  const post = new THREE.MeshLambertMaterial({ color: 0x6e4a2a });
  const vine = new THREE.MeshLambertMaterial({ color: 0x3f9e3a });
  [-0.7, 0.7].forEach(x => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6), post);
    p.position.set(x, 0.85, 0); p.castShadow = true;
    g.add(p);
  });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), post);
  bar.rotation.z = Math.PI / 2; bar.position.y = 1.62;
  g.add(bar);
  for (let i = 0; i < 5; i++) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 1.3, 5), vine);
    strand.position.set(-0.55 + i * 0.28, 0.95, (i % 2 ? 0.12 : -0.1));
    strand.rotation.z = (i - 2) * 0.12;
    g.add(strand);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), vine);
    leaf.position.set(-0.55 + i * 0.28, 0.45, 0.1);
    g.add(leaf);
  }
  return g;
}
function herbPatch() {
  const g = new THREE.Group();
  const leaf = new THREE.MeshLambertMaterial({ color: 0x57b84a });
  const flower = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const rng = mulberry(31);
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * 1.6, z = (rng() - 0.5) * 1.6;
    const stem = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 5), leaf);
    stem.position.set(x, 0.28, z);
    g.add(stem);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), flower);
    f.position.set(x, 0.6, z);
    g.add(f);
  }
  return g;
}

export function buildResources(scene, treeSpots) {
  const nodes = [];
  function addNode(kind, x, z, mesh) {
    mesh.position.set(x, groundHeight(x, z), z);
    scene.add(mesh);
    const node = { kind, x, z, mesh, available: true, respawnDay: 0 };
    nodes.push(node);
    return node;
  }
  // Hand-placed nodes near spawn so day 1 teaches the loop quickly.
  addNode('stone', 3.2, 1.5, stonePile());
  addNode('stone', -6, 9, stonePile());
  addNode('stone', 14, -8, stonePile());
  addNode('stone', -16, -14, stonePile());
  addNode('stone', 22, 14, stonePile());
  addNode('berries', -4.5, 3.5, berryBush());
  addNode('berries', 10, 8, berryBush());
  addNode('berries', -13, -6, berryBush());
  addNode('berries', 18, -16, berryBush());
  addNode('vine', 5.5, -3.5, vineTangle());
  addNode('vine', -9, 13, vineTangle());
  addNode('vine', 16, 4, vineTangle());
  addNode('vine', -20, 2, vineTangle());
  addNode('herb', 1.5, 9.5, herbPatch());
  addNode('herb', -8, -9, herbPatch());
  addNode('herb', 12, 16, herbPatch());
  addNode('herb', -17, 10, herbPatch());
  // Trees double as wood nodes (no extra mesh needed).
  treeSpots.forEach(t => {
    nodes.push({ kind: 'wood', x: t.x, z: t.z, mesh: null, available: true, respawnDay: 0 });
  });

  // Sparkle burst shown while gathering.
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(26 * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd75e, size: 0.3, transparent: true, opacity: 0.95 }));
  sparks.visible = false;
  scene.add(sparks);
  let sparkT = 0, sparkBase = new THREE.Vector3();
  const rngS = mulberry(9);
  const sparkSeeds = Array.from({ length: 26 }, () => ({ a: rngS() * 6.28, r: 0.3 + rngS() * 0.9, h: rngS() * 1.4 }));

  return {
    nodes,
    nearest(x, z, maxDist) {
      let best = null, bd = maxDist;
      nodes.forEach(n => {
        if (!n.available) return;
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bd) { bd = d; best = n; }
      });
      return best;
    },
    harvest(node, day) {
      node.available = false;
      node.respawnDay = day + 1;
      if (node.mesh) node.mesh.visible = false;
      const y = NODE_YIELD[node.kind];
      return y.min + Math.floor(Math.random() * (y.max - y.min + 1));
    },
    respawnForDay(day) {
      nodes.forEach(n => {
        if (!n.available && day >= n.respawnDay) {
          n.available = true;
          if (n.mesh) n.mesh.visible = true;
        }
      });
    },
    showSparks(x, y, z) {
      sparkBase.set(x, y, z);
      sparkT = 1.2;
      sparks.visible = true;
    },
    updateSparks(dt, elapsed) {
      if (!sparks.visible) return;
      sparkT -= dt;
      if (sparkT <= 0) { sparks.visible = false; return; }
      const p = sparkGeo.attributes.position;
      sparkSeeds.forEach((s, i) => {
        const rise = ((elapsed * 1.4 + s.h) % 1.4);
        p.setXYZ(i, sparkBase.x + Math.cos(s.a + elapsed * 2) * s.r, sparkBase.y + 0.3 + rise, sparkBase.z + Math.sin(s.a + elapsed * 2) * s.r);
      });
      p.needsUpdate = true;
    },
  };
}
