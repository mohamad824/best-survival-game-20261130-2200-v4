// Grey wolves that circle David at night and lunge. Torchlight keeps them
// at bay; two stone hits put one down.
import { groundHeight } from './world.js';

function buildWolfMesh() {
  const g = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0x6b6f78 });
  const furDark = new THREE.MeshLambertMaterial({ color: 0x4a4e57 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 1.25), fur);
  body.position.y = 0.62; body.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.5), fur);
  head.position.set(0, 0.82, 0.78);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.34), furDark);
  snout.position.set(0, 0.74, 1.12);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), furDark);
  earL.position.set(-0.14, 1.1, 0.68);
  const earR = earL.clone(); earR.position.x = 0.14;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), furDark);
  tail.position.set(0, 0.78, -0.8); tail.rotation.x = -0.5;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd75e });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), eyeMat);
  eyeL.position.set(-0.12, 0.88, 1.02);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.12;
  g.add(body, head, snout, earL, earR, tail, eyeL, eyeR);
  const legs = [];
  [[-0.18, 0.45], [0.18, 0.45], [-0.18, -0.45], [0.18, -0.45]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), furDark);
    leg.position.set(x, 0.25, z);
    g.add(leg); legs.push(leg);
  });
  return { group: g, legs, tail };
}

export function buildWolves(scene) {
  const wolves = [];
  function spawn(x, z) {
    const { group, legs, tail } = buildWolfMesh();
    group.position.set(x, groundHeight(x, z), z);
    scene.add(group);
    const w = {
      group, legs, tail, hp: 2, alive: true,
      x, z, angle: Math.random() * Math.PI * 2,
      state: 'circle', t: 0, lungeCd: 1 + Math.random() * 2,
      phase: Math.random() * 10, trapped: false,
    };
    wolves.push(w);
    return w;
  }
  function clear() {
    wolves.forEach(w => scene.remove(w.group));
    wolves.length = 0;
  }
  function hurt(w) {
    w.hp -= 1;
    if (w.hp <= 0 && w.alive) {
      w.alive = false;
      w.group.rotation.z = Math.PI / 2;
      w.group.position.y = groundHeight(w.x, w.z) + 0.28;
      return true;
    }
    return false;
  }
  // Returns damage dealt to the player this frame (sum of lunges that landed).
  function update(dt, player, opts) {
    let dmg = 0;
    const keepDist = opts.torch ? 7.5 : 3.2;
    wolves.forEach(w => {
      if (!w.alive || w.trapped) return;
      w.t += dt; w.lungeCd -= dt; w.phase += dt * 8;
      const dx = player.x - w.x, dz = player.z - w.z;
      const dist = Math.hypot(dx, dz);
      const toPlayer = Math.atan2(dx, dz);
      let vx = 0, vz = 0, speed = 0;
      if (w.state === 'circle') {
        w.angle += dt * 0.55;
        const tx = player.x + Math.cos(w.angle) * (keepDist + 2.5);
        const tz = player.z + Math.sin(w.angle) * (keepDist + 2.5);
        vx = tx - w.x; vz = tz - w.z; speed = 3.4;
        if (w.lungeCd <= 0 && dist < 11 && !opts.torch && !opts.shelter) {
          w.state = 'lunge'; w.t = 0;
        }
      } else if (w.state === 'lunge') {
        vx = dx; vz = dz; speed = 8.5;
        if (dist < 1.5) {
          dmg += 6;
          w.state = 'retreat'; w.t = 0; w.lungeCd = 2.4 + Math.random() * 1.6;
        } else if (w.t > 1.1) {
          w.state = 'circle'; w.lungeCd = 1.6 + Math.random();
        }
      } else { // retreat
        vx = -dx; vz = -dz; speed = 5;
        if (w.t > 0.7) w.state = 'circle';
      }
      const vl = Math.hypot(vx, vz) || 1;
      w.x += (vx / vl) * speed * dt;
      w.z += (vz / vl) * speed * dt;
      const rr = Math.hypot(w.x, w.z);
      if (rr > 54) { w.x *= 54 / rr; w.z *= 54 / rr; }
      w.group.position.set(w.x, groundHeight(w.x, w.z), w.z);
      w.group.rotation.y = Math.atan2(vx, vz);
      const sw = Math.sin(w.phase) * 0.5;
      w.legs[0].rotation.x = sw; w.legs[3].rotation.x = sw;
      w.legs[1].rotation.x = -sw; w.legs[2].rotation.x = -sw;
      w.tail.rotation.y = Math.sin(w.phase * 0.7) * 0.3;
    });
    return dmg;
  }
  return { wolves, spawn, clear, hurt, update };
}
