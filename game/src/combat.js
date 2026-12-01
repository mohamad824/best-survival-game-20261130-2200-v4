// Projectiles: David's sling stones and Goliath's boulders, both flying true
// parabolas, plus the stomp telegraph ring and landing shadows.
import { groundHeight } from './world.js';

export function buildCombat(scene, giant, wolvesApi) {
  const stones = [];
  const boulders = [];
  const stoneGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xcac2b0 });
  const boulderGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const boulderMat = new THREE.MeshLambertMaterial({ color: 0x8f8a80 });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

  const telegraph = new THREE.Mesh(new THREE.RingGeometry(3.4, 5.0, 28), ringMat);
  telegraph.rotation.x = -Math.PI / 2;
  telegraph.visible = false;
  scene.add(telegraph);
  let telegraphT = 0, telegraphPos = null;

  const browPos = new THREE.Vector3(), torsoPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  const prevBrow = new THREE.Vector3(), prevTorso = new THREE.Vector3();
  const browVel = new THREE.Vector3(), torsoVel = new THREE.Vector3();
  const segFrom = new THREE.Vector3(), bodyLow = new THREE.Vector3(), bodyHigh = new THREE.Vector3();
  let velReady = false;

  // Hit volumes. The brow sphere is generous (radius 1.6) and is tested
  // first with a swept segment test, so a stone aimed at the brow can
  // never be stolen by the wider body volume on an earlier frame.
  const BROW_R = 1.6, TORSO_R = 3.0, BODY_R = 2.3, WOLF_R = 1.15;

  // Swept segment-vs-sphere: returns the earliest t in [0,1] where the
  // segment p0->p1 enters the sphere (c, r), or -1 when it misses.
  function segSphereT(p0, p1, c, r) {
    const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
    const fx = p0.x - c.x, fy = p0.y - c.y, fz = p0.z - c.z;
    const cc = fx * fx + fy * fy + fz * fz - r * r;
    if (cc <= 0) return 0; // segment starts inside the sphere
    const a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-9) return -1;
    const b = 2 * (fx * dx + fy * dy + fz * dz);
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return -1;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 && t <= 1 ? t : -1;
  }

  // Squared closest distance between segments p0->p1 and q0->q1
  // (Ericson's segment-segment routine). Used for the body capsule.
  function segSegDist2(p0, p1, q0, q1) {
    const d1x = p1.x - p0.x, d1y = p1.y - p0.y, d1z = p1.z - p0.z;
    const d2x = q1.x - q0.x, d2y = q1.y - q0.y, d2z = q1.z - q0.z;
    const rx = p0.x - q0.x, ry = p0.y - q0.y, rz = p0.z - q0.z;
    const a = d1x * d1x + d1y * d1y + d1z * d1z;
    const e = d2x * d2x + d2y * d2y + d2z * d2z;
    const f = d2x * rx + d2y * ry + d2z * rz;
    let s, t;
    if (a <= 1e-9 && e <= 1e-9) return rx * rx + ry * ry + rz * rz;
    if (a <= 1e-9) {
      s = 0; t = Math.max(0, Math.min(1, f / e));
    } else {
      const c = d1x * rx + d1y * ry + d1z * rz;
      if (e <= 1e-9) {
        t = 0; s = Math.max(0, Math.min(1, -c / a));
      } else {
        const b = d1x * d2x + d1y * d2y + d1z * d2z;
        const den = a * e - b * b;
        s = den > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
        else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
      }
    }
    const cx = rx + d1x * s - d2x * t, cy = ry + d1y * s - d2y * t, cz = rz + d1z * s - d2z * t;
    return cx * cx + cy * cy + cz * cz;
  }

  // Launch a stone from `from` toward point `target` with a chosen arc.
  // When the aim point sits on the giant, the target is led by his tracked
  // velocity over the flight time, so a brow aim meets the brow where it
  // will be — not where it was when the stone left the sling.
  function throwStone(from, target) {
    const mesh = new THREE.Mesh(stoneGeo, stoneMat);
    mesh.castShadow = true;
    mesh.position.copy(from);
    scene.add(mesh);
    giant.browWorldPos(browPos);
    giant.torsoCenter(torsoPos);
    const aim = target.clone();
    // Brow magnet: an aim point anywhere on the head (within 2.3 units of
    // the brow gem) snaps to the gem itself, so a mouse click on the head
    // is a brow shot, not a coin flip against the helmet's edge.
    if (aim.distanceTo(browPos) < 2.3) aim.copy(browPos);
    const dist = Math.hypot(aim.x - from.x, aim.z - from.z);
    const T = Math.max(0.35, dist / 26);
    if (velReady) {
      if (aim.distanceTo(browPos) < 3.2) aim.addScaledVector(browVel, T * 0.92);
      else if (aim.distanceTo(torsoPos) < 4.4) aim.addScaledVector(torsoVel, T * 0.92);
    }
    const vel = new THREE.Vector3(
      (aim.x - from.x) / T,
      (aim.y - from.y) / T + 0.5 * 22 * T,
      (aim.z - from.z) / T
    );
    stones.push({ mesh, vel, life: 3 });
  }

  function throwBoulder(from, target) {
    const mesh = new THREE.Mesh(boulderGeo, boulderMat);
    mesh.castShadow = true;
    mesh.position.copy(from);
    scene.add(mesh);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 14), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(target.x, groundHeight(target.x, target.z) + 0.08, target.z);
    scene.add(shadow);
    const dist = Math.hypot(target.x - from.x, target.z - from.z);
    const T = Math.max(0.6, dist / 17);
    const vel = new THREE.Vector3(
      (target.x - from.x) / T,
      (target.y - from.y) / T + 0.5 * 22 * T,
      (target.z - from.z) / T
    );
    boulders.push({ mesh, shadow, vel, target: target.clone(), life: 4 });
  }

  function showTelegraph(x, z, seconds) {
    telegraphPos = { x, z };
    telegraph.position.set(x, groundHeight(x, z) + 0.09, z);
    telegraph.visible = true;
    telegraphT = seconds;
  }
  function hideTelegraph() { telegraph.visible = false; telegraphPos = null; }

  // callbacks: onGiantHit(brow, pos), onWolfHit(wolf, pos), onBoulderLand(pos), onStoneLand(pos)
  const api = { throwStone, throwBoulder, showTelegraph, hideTelegraph,
    onGiantHit: null, onWolfHit: null, onBoulderLand: null, onStoneLand: null };

  api.update = function (dt, giantActive) {
    if (telegraph.visible) {
      telegraphT -= dt;
      const pulse = 1 + Math.sin(telegraphT * 18) * 0.05;
      telegraph.scale.set(pulse, pulse, 1);
      if (telegraphT <= 0) hideTelegraph();
    }
    giant.browWorldPos(browPos);
    giant.torsoCenter(torsoPos);
    // Track the giant's velocity so throwStone can lead its aim.
    if (dt > 0) {
      if (velReady) {
        tmp.copy(browPos).sub(prevBrow).divideScalar(dt);
        if (tmp.length() > 9) tmp.setLength(9);
        browVel.lerp(tmp, 0.55);
        tmp.copy(torsoPos).sub(prevTorso).divideScalar(dt);
        if (tmp.length() > 9) tmp.setLength(9);
        torsoVel.lerp(tmp, 0.55);
      }
      prevBrow.copy(browPos);
      prevTorso.copy(torsoPos);
      velReady = true;
    }
    // Body capsule axis, relative to the giant's feet.
    const feetY = torsoPos.y - 7.3;
    bodyLow.set(torsoPos.x, feetY + 0.7, torsoPos.z);
    bodyHigh.set(torsoPos.x, feetY + 11.7, torsoPos.z);
    // Substep the stones at ~240 Hz: at large frame times a single step
    // would tunnel through the brow, and the coarse Euler arc would sag
    // below the analytic aim point.
    const steps = Math.min(24, Math.max(1, Math.ceil(dt / (1 / 240))));
    const h = dt / steps;
    for (let i = stones.length - 1; i >= 0; i--) {
      const s = stones[i];
      s.life -= dt;
      const p = s.mesh.position;
      let dead = s.life <= 0;
      for (let k = 0; k < steps && !dead; k++) {
        segFrom.copy(p);
        s.vel.y -= 22 * h;
        p.addScaledVector(s.vel, h);
        if (giantActive) {
          // Brow first: the swept test finds the brow entry even when the
          // same substep also crosses the body capsule.
          if (segSphereT(segFrom, p, browPos, BROW_R) >= 0) {
            if (api.onGiantHit) api.onGiantHit(true, p.clone());
            dead = true;
            break;
          }
          if (segSphereT(segFrom, p, torsoPos, TORSO_R) >= 0 ||
              segSegDist2(segFrom, p, bodyLow, bodyHigh) < BODY_R * BODY_R) {
            if (api.onGiantHit) api.onGiantHit(false, p.clone());
            dead = true;
            break;
          }
        }
        for (const w of wolvesApi.wolves) {
          if (!w.alive) continue;
          tmp.set(w.x, groundHeight(w.x, w.z) + 0.7, w.z);
          if (segSphereT(segFrom, p, tmp, WOLF_R) >= 0) {
            if (api.onWolfHit) api.onWolfHit(w, p.clone());
            dead = true;
            break;
          }
        }
        if (!dead && p.y <= groundHeight(p.x, p.z) + 0.12) {
          if (api.onStoneLand) api.onStoneLand(p.clone());
          dead = true;
        }
      }
      if (dead) { scene.remove(s.mesh); stones.splice(i, 1); }
    }
    for (let i = boulders.length - 1; i >= 0; i--) {
      const b = boulders[i];
      b.life -= dt;
      b.vel.y -= 22 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 3; b.mesh.rotation.z += dt * 2;
      const p = b.mesh.position;
      if (p.y <= groundHeight(p.x, p.z) + 0.5 || b.life <= 0) {
        if (api.onBoulderLand) api.onBoulderLand(p.clone());
        scene.remove(b.mesh); scene.remove(b.shadow);
        boulders.splice(i, 1);
      }
    }
  };
  api.clear = function () {
    stones.forEach(s => scene.remove(s.mesh)); stones.length = 0;
    boulders.forEach(b => { scene.remove(b.mesh); scene.remove(b.shadow); }); boulders.length = 0;
    browVel.set(0, 0, 0); torsoVel.set(0, 0, 0); velReady = false;
    hideTelegraph();
  };
  return api;
}
