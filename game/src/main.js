// Five Stones in 3D — David vs Goliath. A three-night survival game:
// gather by day, craft before dark, chip the giant's brow by night.
import { buildWorld, groundHeight } from './world.js';
import { buildPlayer } from './player.js';
import { buildGiant } from './giant.js';
import { buildWolves } from './wolves.js';
import { buildResources, NODE_YIELD } from './resources.js';
import { buildCombat } from './combat.js';
import { buildCycle } from './daynight.js';
import { buildAudio } from './audio.js';
import { buildHud } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x87c5e8, 60, 210);
const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 600);

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a5a35, 0.9);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff2d0, 1.1);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -45; sunLight.shadow.camera.right = 45;
sunLight.shadow.camera.top = 45; sunLight.shadow.camera.bottom = -45;
sunLight.shadow.camera.far = 260;
scene.add(sunLight);
scene.add(sunLight.target);

const world = buildWorld(scene);
const player = buildPlayer(scene);
const giant = buildGiant(scene);
const wolvesApi = buildWolves(scene);
const resources = buildResources(scene, world.treeSpots);
const combat = buildCombat(scene, giant, wolvesApi);
const cycle = buildCycle(scene, world, { hemi, sun: sunLight });
const audio = buildAudio();

const CRAFTS = [
  { id: 'sling', name: 'Sling', costText: '2 Wood + 1 Vine', cost: { wood: 2, vine: 1 } },
  { id: 'torch', name: 'Torch', costText: '1 Wood + 1 Herb', cost: { wood: 1, herb: 1 } },
  { id: 'campfire', name: 'Campfire', costText: '3 Wood + 2 Stone', cost: { wood: 3, stone: 2 } },
  { id: 'meal', name: 'Cooked Meal', costText: '1 Herb + 2 Berries or 1 Meat, at fire', cost: null },
  { id: 'shelter', name: 'Shelter', costText: '4 Wood + 2 Vine', cost: { wood: 4, vine: 2 } },
  { id: 'snare', name: 'Snare Trap', costText: '1 Wood + 1 Vine', cost: { wood: 1, vine: 1 } },
];

const builtGroup = new THREE.Group();
scene.add(builtGroup);

// ---- dust burst particles ----
const DUST_N = 90;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_N * 3);
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({ color: 0xcbb490, size: 0.55, transparent: true, opacity: 0.85 });
const dust = new THREE.Points(dustGeo, dustMat);
dust.visible = false;
scene.add(dust);
const dustVel = new Float32Array(DUST_N * 3);
let dustT = 0;
function burstDust(x, y, z, spread) {
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] = x; dustPos[i * 3 + 1] = y; dustPos[i * 3 + 2] = z;
    const a = Math.random() * Math.PI * 2, r = (0.4 + Math.random()) * (spread || 3);
    dustVel[i * 3] = Math.cos(a) * r;
    dustVel[i * 3 + 1] = 1 + Math.random() * 2.6;
    dustVel[i * 3 + 2] = Math.sin(a) * r;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dust.visible = true;
  dustT = 1.1;
}
function updateDust(dt) {
  if (!dust.visible) return;
  dustT -= dt;
  if (dustT <= 0) { dust.visible = false; return; }
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] += dustVel[i * 3] * dt;
    dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt;
    dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
    dustVel[i * 3 + 1] -= 2.2 * dt;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustMat.opacity = Math.min(0.85, dustT);
}

// ---- built objects (campfire, shelter, snare) ----
function buildCampfireMesh() {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9a958c });
  const logMat = new THREE.MeshLambertMaterial({ color: 0x6e4a2a });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat);
    s.position.set(Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85);
    g.add(s);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), logMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = i * 1.05;
    log.position.y = 0.14;
    g.add(log);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 8),
    new THREE.MeshBasicMaterial({ color: 0xff8a26 }));
  flame.position.y = 0.75;
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd75e }));
  core.position.y = 0.65;
  const light = new THREE.PointLight(0xff9a3c, 1.8, 20, 1.5);
  light.position.y = 1.1;
  g.add(flame, core, light);
  return { group: g, flame, core, light };
}
function buildShelterMesh() {
  const g = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x6e4a2a });
  const thatch = new THREE.MeshLambertMaterial({ color: 0xb08d4a });
  [-1.3, 1.3].forEach(x => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.0, 6), postMat);
    p.position.set(x, 1.0, 0.9); p.castShadow = true;
    g.add(p);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.6), thatch);
  roof.position.set(0, 1.55, -0.2);
  roof.rotation.x = 0.62;
  roof.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.12), thatch);
  back.position.set(0, 0.65, -1.25);
  g.add(roof, back);
  return g;
}
function buildSnareMesh() {
  const g = new THREE.Group();
  const rope = new THREE.MeshLambertMaterial({ color: 0xc9a86a });
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 14), rope);
  loop.rotation.x = Math.PI / 2;
  loop.position.y = 0.06;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 5),
    new THREE.MeshLambertMaterial({ color: 0x6e4a2a }));
  stick.position.set(0.7, 0.4, 0);
  stick.rotation.z = 0.4;
  g.add(loop, stick);
  return g;
}

// ---- game state ----
const S = {};
let hud;
function resetState() {
  S.mode = 'title';
  S.hp = 100; S.hunger = 100; S.warmth = 100;
  S.inv = { stone: 0, wood: 0, berries: 0, vine: 0, herb: 0, meat: 0, meal: 0 };
  S.score = 0; S.chain = 1; S.chainT = 0;
  S.hasSling = false; S.torchT = 0; S.throwCd = 0;
  S.px = 0; S.pz = 6; S.face = Math.PI; S.kx = 0; S.kz = 0;
  S.gx = world.ridgePos.x; S.gz = world.ridgePos.z; S.gface = 0;
  S.giantHP = 100; S.giantState = 'ridge';
  S.retreatedTonight = false; S.stompCd = 0; S.boulderCd = 2; S.stompPending = -1;
  S.gather = null; S.objectiveOverride = null;
  S.campfires = []; S.shelter = null; S.snares = [];
  S.winT = -1; S.roarT = 6; S.freeze = false;
  S.stats = { gathered: 0, crafted: 0, wolves: 0, browHits: 0 };
  builtGroup.children.slice().forEach(c => builtGroup.remove(c));
  wolvesApi.clear();
  combat.clear();
  resources.nodes.forEach(n => { n.available = true; if (n.mesh) n.mesh.visible = true; });
  giant.group.rotation.x = 0;
  player.setVictory(false);
  player.sling.visible = false;
  player.torch.visible = false;
  cycle.forceDay(1, 0);
  if (hud) {
    hud.showEnd(false); hud.showDawnBanner(false); hud.showPause(false);
    hud.showCover(false); hud.setHudVisible(true);
    hud.showTitle(true);
  }
  syncActors(0);
}
function syncActors(elapsed) {
  player.setPos(S.px, groundHeight(S.px, S.pz), S.pz, S.face);
  giant.setPos(S.gx, groundHeight(S.gx, S.gz), S.gz, S.gface);
}

// ---- scoring helpers ----
function addScore(n) { S.score += n; }
function grade() {
  if (S.score >= 2800) return 'S';
  if (S.score >= 2100) return 'A';
  if (S.score >= 1400) return 'B';
  return 'C';
}
function hpFloor() {
  // The giant cannot be felled before the third night: his armor and pride
  // hold him at the retreat threshold of the current phase.
  if (cycle.day >= 3) return 0;
  return cycle.day === 1 ? 70 : 40;
}
function retreatThreshold() {
  if (cycle.day >= 3) return 0;
  return cycle.day === 1 ? 70 : 40;
}

function damagePlayer(amount, fromX, fromZ, knock) {
  if (S.mode !== 'playing') return;
  S.hp -= amount;
  audio.hurt();
  hud.damageNumber(new THREE.Vector3(S.px, groundHeight(S.px, S.pz) + 2.1, S.pz), '-' + amount, 'hurt');
  if (knock && fromX !== undefined) {
    const dx = S.px - fromX, dz = S.pz - fromZ;
    const l = Math.hypot(dx, dz) || 1;
    S.kx += (dx / l) * knock; S.kz += (dz / l) * knock;
  }
  if (S.hp <= 0) {
    S.hp = 0;
    S.mode = 'lost';
    hud.showEnd(true, 'THE GIANT PREVAILS',
      'David fell on ' + (cycle.isNight() ? 'night ' : 'day ') + cycle.day + '. The valley keeps its stones.',
      'Score ' + S.score + ' · Grade ' + grade());
  }
}

function damageGiant(brow, pos) {
  if (S.giantState === 'dead' || S.giantState === 'dying') return;
  const raw = brow ? 12 : 4;
  const floor = hpFloor();
  const before = S.giantHP;
  S.giantHP = Math.max(floor, S.giantHP - raw);
  const dealt = before - S.giantHP;
  giant.flash();
  audio.hit(brow);
  if (S.chainT > 0) S.chain = Math.min(5, S.chain + 1); else S.chain = 1;
  S.chainT = 4;
  if (dealt <= 0) {
    hud.damageNumber(pos, 'ARMOR', '');
    hud.toast('His armor turns the stone — drive him to his threshold');
    return;
  }
  addScore((brow ? 60 : 20) * S.chain);
  if (brow) S.stats.browHits++;
  hud.damageNumber(pos, '-' + dealt, brow ? 'brow' : '');
  if (S.giantHP <= 0) {
    S.giantState = 'dying';
    giant.startFall();
    audio.roar();
    burstDust(S.gx, groundHeight(S.gx, S.gz) + 0.6, S.gz - 6, 5);
    S.winT = 0;
    hud.toast('GOLIATH FALLS!', 3200);
    return;
  }
  if (cycle.isNight() && !S.retreatedTonight && S.giantHP <= retreatThreshold() && cycle.day < 3) {
    S.retreatedTonight = true;
    S.giantState = 'retreat';
    audio.roar();
    hud.toast('Wounded, Goliath retreats to the ridge!', 3000);
  }
}

combat.onGiantHit = (brow, pos) => damageGiant(brow, pos);
combat.onWolfHit = (wolf, pos) => {
  const died = wolvesApi.hurt(wolf);
  audio.hit(false);
  hud.damageNumber(pos, died ? 'DOWN' : 'HIT', '');
  if (died) { addScore(50); S.stats.wolves++; hud.toast('Wolf down +50'); }
};
combat.onBoulderLand = pos => {
  burstDust(pos.x, pos.y + 0.3, pos.z, 2.2);
  audio.stomp();
  const d = Math.hypot(S.px - pos.x, S.pz - pos.z);
  if (d < 2.3) damagePlayer(15, pos.x, pos.z, 5);
};
combat.onStoneLand = pos => burstDust(pos.x, pos.y + 0.2, pos.z, 0.8);

// ---- crafting ----
function canAfford(cost) {
  return Object.keys(cost).every(k => S.inv[k] >= cost[k]);
}
function payCost(cost) {
  Object.keys(cost).forEach(k => { S.inv[k] -= cost[k]; });
}
function nearCampfire(maxDist) {
  return S.campfires.some(f => f.burn > 0 && Math.hypot(f.x - S.px, f.z - S.pz) < maxDist);
}
function craftReady(i) {
  const def = CRAFTS[i];
  if (def.id === 'sling') return !S.hasSling && canAfford(def.cost);
  if (def.id === 'meal') {
    return nearCampfire(4.5) && ((S.inv.herb >= 1 && S.inv.berries >= 2) || S.inv.meat >= 1);
  }
  return canAfford(def.cost);
}
function doCraft(i) {
  if (S.mode !== 'playing') return false;
  const def = CRAFTS[i];
  if (def.id === 'sling' && S.hasSling) { hud.toast('Sling already crafted'); return false; }
  if (def.id === 'meal') {
    if (!nearCampfire(4.5)) { hud.toast('Cook at a campfire'); return false; }
    if (S.inv.meat >= 1) S.inv.meat -= 1;
    else if (S.inv.herb >= 1 && S.inv.berries >= 2) { S.inv.herb -= 1; S.inv.berries -= 2; }
    else { hud.toast('Need 1 Herb + 2 Berries, or 1 Meat'); return false; }
    S.inv.meal += 1;
    addScore(25); S.stats.crafted++;
    audio.craft();
    hud.toast('Cooked Meal ready — press Q to eat');
    return true;
  }
  if (!canAfford(def.cost)) {
    hud.toast('Not enough for ' + def.name + ' (' + def.costText + ')');
    return false;
  }
  payCost(def.cost);
  addScore(25); S.stats.crafted++;
  audio.craft();
  if (def.id === 'sling') {
    S.hasSling = true;
    player.sling.visible = true;
    hud.toast('Sling crafted — CLICK to throw stones!');
  } else if (def.id === 'torch') {
    S.torchT = 60;
    player.torch.visible = true;
    hud.toast('Torch lit — wolves keep their distance');
  } else if (def.id === 'campfire') {
    const mesh = buildCampfireMesh();
    const x = S.px + Math.sin(S.face) * 1.6, z = S.pz + Math.cos(S.face) * 1.6;
    mesh.group.position.set(x, groundHeight(x, z), z);
    builtGroup.add(mesh.group);
    S.campfires.push({ x, z, burn: 120, mesh });
    hud.toast('Campfire built — F feeds it wood');
  } else if (def.id === 'shelter') {
    if (S.shelter) builtGroup.remove(S.shelter.mesh);
    const mesh = buildShelterMesh();
    const x = S.px + Math.sin(S.face) * 2.2, z = S.pz + Math.cos(S.face) * 2.2;
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = S.face;
    builtGroup.add(mesh);
    S.shelter = { x, z, mesh };
    hud.toast('Shelter raised — warmth returns here');
  } else if (def.id === 'snare') {
    const mesh = buildSnareMesh();
    const x = S.px + Math.sin(S.face) * 1.4, z = S.pz + Math.cos(S.face) * 1.4;
    mesh.position.set(x, groundHeight(x, z), z);
    builtGroup.add(mesh);
    S.snares.push({ x, z, mesh, used: false });
    hud.toast('Snare set — check it at dawn');
  }
  return true;
}

function eatMeal() {
  if (S.mode !== 'playing') return;
  if (S.inv.meal <= 0) { hud.toast('No cooked meal — craft one at a campfire [4]'); return; }
  S.inv.meal -= 1;
  S.hunger = Math.min(100, S.hunger + 60);
  S.hp = Math.min(100, S.hp + 30);
  audio.eat();
  hud.toast('Meal eaten +60 hunger, +30 health');
}
function feedFire() {
  if (S.mode !== 'playing') return;
  let best = null, bd = 4.5;
  S.campfires.forEach(f => {
    const d = Math.hypot(f.x - S.px, f.z - S.pz);
    if (d < bd) { bd = d; best = f; }
  });
  if (!best) { hud.toast('No campfire near'); return; }
  if (S.inv.wood <= 0) { hud.toast('No wood to feed the fire'); return; }
  S.inv.wood -= 1;
  best.burn += 60;
  if (best.burn > 0) best.mesh.flame.visible = best.mesh.core.visible = true;
  hud.toast('Fire fed +60s');
}

// ---- gathering & throwing ----
function startGather() {
  if (S.mode !== 'playing' || S.gather) return;
  const node = resources.nearest(S.px, S.pz, 3.4);
  if (!node) { hud.toast('Nothing to gather here — stand by a node'); return; }
  S.gather = { node, t: 0, need: 0.8 };
  player.setGathering(true);
  resources.showSparks(node.x, groundHeight(node.x, node.z), node.z);
}
function finishGather() {
  const node = S.gather.node;
  S.gather = null;
  player.setGathering(false);
  const amount = resources.harvest(node, cycle.day);
  const y = NODE_YIELD[node.kind];
  S.inv[y.item] += amount;
  addScore(10);
  S.stats.gathered++;
  audio.pickup();
  resources.showSparks(node.x, groundHeight(node.x, node.z), node.z);
  hud.toast('+' + amount + ' ' + y.label);
}
function doThrow(target) {
  if (S.mode !== 'playing') return false;
  if (!S.hasSling) { hud.toast('Craft a Sling first [1]'); return false; }
  if (S.throwCd > 0) return false;
  if (S.inv.stone <= 0) { hud.toast('No stones — gather from a stone pile'); return false; }
  S.inv.stone -= 1;
  S.throwCd = 0.4;
  player.startThrow();
  audio.throwStone();
  const from = new THREE.Vector3(S.px, groundHeight(S.px, S.pz) + 1.5, S.pz);
  const t = target.clone();
  const dx = t.x - S.px, dz = t.z - S.pz;
  const dist = Math.hypot(dx, dz);
  if (dist > 36) { t.x = S.px + dx / dist * 36; t.z = S.pz + dz / dist * 36; }
  S.face = Math.atan2(t.x - S.px, t.z - S.pz);
  combat.throwStone(from, t);
  return true;
}

// ---- day / night events ----
cycle.onNightfall = day => {
  S.retreatedTonight = false;
  if (S.giantState !== 'dead' && S.giantState !== 'dying') S.giantState = 'hunt';
  const count = Math.min(4, 1 + day);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 24 + Math.random() * 10;
    wolvesApi.spawn(S.px + Math.cos(a) * r, S.pz + Math.sin(a) * r);
  }
  audio.roar();
  audio.setAmbience(true);
  hud.toast('Night ' + day + ' falls — Goliath hunts!', 3200);
};
cycle.onDawn = day => {
  addScore(200);
  resources.respawnForDay(day);
  // Snares pay out, then the wolves melt away.
  S.snares.forEach(sn => {
    if (sn.used) return;
    const w = wolvesApi.wolves.find(w => w.alive && !w.trapped);
    if (w) {
      sn.used = true;
      w.trapped = true;
      w.x = sn.x; w.z = sn.z;
      w.group.position.set(sn.x, groundHeight(sn.x, sn.z), sn.z);
      S.inv.meat += 1;
      hud.toast('Snare caught a wolf +1 Meat', 3000);
    }
  });
  wolvesApi.wolves.forEach(w => { if (!w.trapped) w.alive = false; });
  setTimeout(() => { if (S.mode === 'playing') wolvesApi.clear(); }, 4000);
  if (S.giantState !== 'dead' && S.giantState !== 'dying') S.giantState = 'return';
  audio.setAmbience(false);
  audio.dawnChord();
  hud.toast('Dawn of day ' + day + ' — survived +200', 3200);
};

function winGame() {
  S.mode = 'won';
  addScore(1000 + Math.round(S.hp) * 5);
  player.setVictory(true);
  hud.showDawnBanner(true, 'Grade ' + grade() + ' · Score ' + S.score);
  hud.showEnd(true, 'DAWN BREAKS',
    'The giant lies still. Five stones were enough — three nights, ' + S.stats.browHits + ' brow hits, ' + S.stats.wolves + ' wolves down.',
    'Final score ' + S.score + ' · Grade ' + grade() + ' · Health bonus +' + Math.round(S.hp) * 5);
}

// ---- giant AI ----
const PLAYER_SPEED = 6;
function moveGiantToward(tx, tz, speed, dt) {
  const dx = tx - S.gx, dz = tz - S.gz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.4) return dist;
  let vx = dx / dist * speed * dt, vz = dz / dist * speed * dt;
  S.gx += vx; S.gz += vz;
  // Slide around trees and stay on the island.
  world.treeSpots.forEach(t => {
    const ddx = S.gx - t.x, ddz = S.gz - t.z;
    const d = Math.hypot(ddx, ddz);
    if (d > 0.01 && d < 2.2) { S.gx = t.x + ddx / d * 2.2; S.gz = t.z + ddz / d * 2.2; }
  });
  const rr = Math.hypot(S.gx, S.gz);
  if (rr > 52) { S.gx *= 52 / rr; S.gz *= 52 / rr; }
  S.gface = Math.atan2(dx, dz);
  return dist;
}
function updateGiant(dt) {
  S.stompCd -= dt; S.boulderCd -= dt;
  let moving = false;
  const distP = Math.hypot(S.px - S.gx, S.pz - S.gz);
  if (S.giantState === 'hunt') {
    if (S.stompPending >= 0) {
      S.stompPending -= dt;
      if (S.stompPending < 0) {
        giant.startStomp();
        audio.stomp();
        burstDust(S.gx, groundHeight(S.gx, S.gz) + 0.4, S.gz, 4);
        if (distP < 5.6) damagePlayer(25, S.gx, S.gz, 9);
      }
    } else if (distP < 6.5 && S.stompCd <= 0) {
      S.stompPending = 0.8;
      S.stompCd = 3;
      combat.showTelegraph(S.gx, S.gz, 0.8);
      S.gface = Math.atan2(S.px - S.gx, S.pz - S.gz);
    } else if (distP > 3.4) {
      moveGiantToward(S.px, S.pz, PLAYER_SPEED * 0.85, dt);
      moving = true;
    } else {
      S.gface = Math.atan2(S.px - S.gx, S.pz - S.gz);
    }
    if (distP > 13 && S.boulderCd <= 0 && S.stompPending < 0) {
      S.boulderCd = 4.5;
      giant.startThrow();
      audio.roar();
      const from = new THREE.Vector3(S.gx, groundHeight(S.gx, S.gz) + 10.5, S.gz);
      const lead = 0.35;
      const target = new THREE.Vector3(
        S.px + Math.sin(S.face) * lead * 2,
        groundHeight(S.px, S.pz),
        S.pz + Math.cos(S.face) * lead * 2);
      combat.throwBoulder(from, target);
    }
    S.roarT -= dt;
    if (S.roarT <= 0) { audio.roar(); S.roarT = 9 + Math.random() * 6; }
  } else if (S.giantState === 'retreat' || S.giantState === 'return') {
    const d = moveGiantToward(world.ridgePos.x, world.ridgePos.z, PLAYER_SPEED * 0.8, dt);
    moving = d > 0.5;
    if (d <= 0.5) { S.giantState = 'ridge'; S.gface = 0; }
  } else if (S.giantState === 'ridge') {
    S.gface = 0;
  }
  giant.update(dt, moving, elapsed);
  syncActors(elapsed);
}

// ---- input ----
const keys = {};
let camYaw = 0, camPitch = 0.42, camDist = 11;
let shotCam = null;
let dragging = false, dragMoved = 0, downX = 0, downY = 0, downT = 0, lastX = 0, lastY = 0;

function startGame() {
  if (S.mode === 'title') {
    S.mode = 'playing';
    hud.showTitle(false);
    audio.unlock();
    audio.setAmbience(false);
    hud.toast('Gather 2 Wood + 1 Vine, then craft the Sling');
  }
}
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  audio.unlock();
  if (S.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { startGame(); return; }
  if ((S.mode === 'won' || S.mode === 'lost') && e.code === 'KeyR') { resetState(); startGame(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (S.mode === 'playing') { S.mode = 'paused'; hud.showPause(true); }
    else if (S.mode === 'paused') { S.mode = 'playing'; hud.showPause(false); }
    return;
  }
  if (S.mode !== 'playing') return;
  if (e.code === 'Space') { startGather(); e.preventDefault(); }
  else if (e.code === 'KeyQ') eatMeal();
  else if (e.code === 'KeyF') feedFire();
  else if (e.code === 'KeyM') hud.setMuteLabel(audio.toggleMute());
  else if (e.code === 'KeyR') { resetState(); startGame(); }
  else if (/^Digit[1-6]$/.test(e.code)) doCraft(Number(e.code.slice(5)) - 1);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

canvas.addEventListener('pointerdown', e => {
  audio.unlock();
  if (S.mode === 'title') { startGame(); return; }
  dragging = true; dragMoved = 0;
  downX = lastX = e.clientX; downY = lastY = e.clientY; downT = performance.now();
});
window.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  camYaw -= dx * 0.005;
  camPitch = Math.max(0.1, Math.min(1.15, camPitch + dy * 0.004));
});
window.addEventListener('pointerup', e => {
  if (!dragging) return;
  dragging = false;
  if (S.mode === 'playing' && dragMoved < 7 && performance.now() - downT < 350) {
    throwAtScreen(e.clientX, e.clientY);
  }
});
canvas.addEventListener('wheel', e => {
  camDist = Math.max(6, Math.min(22, camDist + Math.sign(e.deltaY) * 1.6));
  e.preventDefault();
}, { passive: false });

const raycaster = new THREE.Raycaster();
function throwAtScreen(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObject(giant.group, true);
  if (hits.length) { doThrow(hits[0].point); return; }
  const planeY = groundHeight(S.px, S.pz) + 1.1;
  const t = (planeY - raycaster.ray.origin.y) / raycaster.ray.direction.y;
  if (t > 0) {
    const p = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, t);
    p.y = groundHeight(p.x, p.z) + 1.2;
    doThrow(p);
  }
}

document.getElementById('muteBtn').addEventListener('click', () => {
  audio.unlock();
  hud.setMuteLabel(audio.toggleMute());
});

// ---- objectives ----
function currentObjective() {
  if (S.objectiveOverride) return S.objectiveOverride;
  if (S.mode === 'won') return 'Dawn breaks';
  if (cycle.isNight()) {
    if (cycle.day >= 3) return 'Fell Goliath tonight';
    if (S.retreatedTonight) return 'Survive the night';
    return 'Chip his hide — aim for the brow';
  }
  if (!S.hasSling) {
    return (S.inv.wood >= 2 && S.inv.vine >= 1) ? 'Craft the Sling [1]' : 'Gather 2 Wood + 1 Vine';
  }
  if (S.inv.stone < 3) return 'Gather stones';
  if (!S.campfires.length) return 'Build a campfire before dark';
  return 'Stock up — night is coming';
}
function giantPhaseText() {
  if (S.giantState === 'dead' || S.giantState === 'dying') return 'fallen';
  if (S.giantState === 'hunt') return cycle.day >= 3 ? 'final hunt — fell him!' : 'hunting you';
  if (S.giantState === 'retreat') return 'retreating, wounded';
  if (S.giantState === 'return') return 'returning to the ridge';
  return 'on the ridge';
}

// ---- main update ----
let elapsed = 0;
function updatePlaying(dt) {
  elapsed += dt;
  S.throwCd = Math.max(0, S.throwCd - dt);
  if (S.chainT > 0) { S.chainT -= dt; if (S.chainT <= 0) S.chain = 1; }

  // movement relative to camera yaw
  let mx = 0, mz = 0;
  const fwd = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
  const right = { x: Math.cos(camYaw), z: -Math.sin(camYaw) };
  if (keys.KeyW || keys.ArrowUp) { mx += fwd.x; mz += fwd.z; }
  if (keys.KeyS || keys.ArrowDown) { mx -= fwd.x; mz -= fwd.z; }
  if (keys.KeyD || keys.ArrowRight) { mx += right.x; mz += right.z; }
  if (keys.KeyA || keys.ArrowLeft) { mx -= right.x; mz -= right.z; }
  const ml = Math.hypot(mx, mz);
  const moving = ml > 0.01;
  if (moving) {
    if (S.gather) { S.gather = null; player.setGathering(false); }
    mx /= ml; mz /= ml;
    S.px += mx * PLAYER_SPEED * dt;
    S.pz += mz * PLAYER_SPEED * dt;
    S.face = Math.atan2(mx, mz);
  }
  S.px += S.kx * dt; S.pz += S.kz * dt;
  S.kx *= Math.pow(0.0015, dt); S.kz *= Math.pow(0.0015, dt);
  // collisions: trees, giant, island edge
  world.treeSpots.forEach(t => {
    const dx = S.px - t.x, dz = S.pz - t.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < 0.75) { S.px = t.x + dx / d * 0.75; S.pz = t.z + dz / d * 0.75; }
  });
  if (S.giantState !== 'dead') {
    const dx = S.px - S.gx, dz = S.pz - S.gz;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < 2.7) { S.px = S.gx + dx / d * 2.7; S.pz = S.gz + dz / d * 2.7; }
  }
  const rr = Math.hypot(S.px, S.pz);
  if (rr > 54) { S.px *= 54 / rr; S.pz *= 54 / rr; }

  // gather channel
  if (S.gather) {
    S.gather.t += dt;
    S.face = Math.atan2(S.gather.node.x - S.px, S.gather.node.z - S.pz);
    if (S.gather.t >= S.gather.need) finishGather();
  }

  // torch + campfires burn down
  if (S.torchT > 0) {
    S.torchT -= dt;
    if (S.torchT <= 0) { player.torch.visible = false; hud.toast('Your torch burned out'); }
  }
  S.campfires.forEach(f => {
    if (f.burn > 0) {
      f.burn -= dt;
      const fl = 1 + Math.sin(elapsed * 11 + f.x) * 0.15;
      f.mesh.flame.scale.set(fl, 1 + Math.sin(elapsed * 9) * 0.18, fl);
      f.mesh.light.intensity = 1.7 + Math.sin(elapsed * 13) * 0.3;
      if (f.burn <= 0) { f.mesh.flame.visible = f.mesh.core.visible = false; f.mesh.light.intensity = 0; }
    }
  });

  // stats
  S.hunger = Math.max(0, S.hunger - dt * 0.42);
  const nearFire = nearCampfire(6.5);
  const nearShelter = S.shelter && Math.hypot(S.shelter.x - S.px, S.shelter.z - S.pz) < 4.5;
  if (cycle.isNight()) {
    if (nearFire || S.torchT > 0 || nearShelter) S.warmth = Math.min(100, S.warmth + dt * 3.2);
    else S.warmth = Math.max(0, S.warmth - dt * 1.7);
  } else {
    S.warmth = Math.min(100, S.warmth + dt * 2.4);
  }
  if (S.hunger <= 0) S.hp -= dt * 1.2;
  if (S.warmth <= 0) S.hp -= dt * 1.5;
  if (S.hunger > 70 && S.warmth > 50 && S.hp > 0) S.hp = Math.min(100, S.hp + dt * 0.8);
  if (S.hp <= 0 && S.mode === 'playing') damagePlayer(0.001);

  // world systems
  const holdFinal = cycle.day >= 3 && cycle.isNight() && S.giantState !== 'dead' && S.giantState !== 'dying';
  cycle.update(dt, holdFinal);
  updateGiant(dt);
  const wolfDmg = wolvesApi.update(dt, { x: S.px, z: S.pz }, { torch: S.torchT > 0, shelter: !!nearShelter });
  if (wolfDmg > 0) damagePlayer(wolfDmg, S.px + 1, S.pz, 2.5);
  combat.update(dt, S.giantState !== 'dead');
  resources.updateSparks(dt, elapsed);
  updateDust(dt);
  player.update(dt, moving, elapsed);

  if (S.giantState === 'dying') {
    S.winT += dt;
    // The moment the fall lands (1.2s of game time; 2.2s hard cap as a
    // backstop), dawn breaks and the win lands in the same frame — the
    // dying state can never linger.
    if (giant.fallen || S.winT > 2.2) {
      if (cycle.dawnT < 0) { cycle.forceDawn(); audio.dawnChord(); }
      S.giantState = 'dead';
      winGame();
    }
  }
  syncActors(elapsed);
}

function updateHud() {
  hud.setStats(S.hp, S.hunger, S.warmth);
  hud.setInventory(S.inv);
  hud.setScore(S.score, S.chain);
  hud.setGiant(S.giantHP, giantPhaseText());
  hud.setPhase(cycle.phaseLabel());
  hud.setObjective(currentObjective());
  hud.setCraftStates(CRAFTS.map((def, i) => ({
    ready: craftReady(i),
    owned: def.id === 'sling' && S.hasSling,
  })));
  if (S.gather) {
    const n = S.gather.node;
    hud.setGatherRing(new THREE.Vector3(n.x, groundHeight(n.x, n.z) + 1.6, n.z),
      S.gather.t / S.gather.need, camera, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
  } else {
    hud.setGatherRing(null, null, camera, 0, 0);
  }
}

function updateCamera(dt) {
  if (shotCam) {
    camera.position.copy(shotCam.pos);
    camera.lookAt(shotCam.look);
    return;
  }
  if (S.mode === 'title') {
    const a = elapsed * 0.07;
    camera.position.set(Math.sin(a) * 17, 5.5, 6 + Math.cos(a) * 17);
    camera.lookAt(0, 4.5, -12);
    return;
  }
  const py = groundHeight(S.px, S.pz);
  const cx = S.px + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const cz = S.pz + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  let cy = py + 1.6 + Math.sin(camPitch) * camDist;
  cy = Math.max(cy, groundHeight(cx, cz) + 0.7);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 7));
  camera.lookAt(S.px, py + 1.7, S.pz);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

hud = buildHud(CRAFTS, i => { audio.unlock(); doCraft(i); });
resetState();

// ---- screenshot setups + debug hooks ----
const ctx = {
  S, scene, camera, renderer, world, player, giant, wolvesApi, resources,
  combat, cycle, audio, hud, CRAFTS, builtGroup,
  groundHeight, startGame, doCraft, doThrow, damageGiant, burstDust,
  buildCampfireMesh, buildShelterMesh, buildSnareMesh,
  setShotCamera(pos, look) { shotCam = { pos: pos.clone(), look: look.clone() }; },
  syncActors, addScore,
};
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) applyShot(ctx, shotName);

window.__game = {
  getState() {
    return {
      mode: S.mode, day: cycle.day, phase: cycle.phase, phaseLabel: cycle.phaseLabel(),
      hp: Math.round(S.hp * 10) / 10, hunger: Math.round(S.hunger), warmth: Math.round(S.warmth),
      inv: Object.assign({}, S.inv), score: S.score, chain: S.chain,
      giantHP: S.giantHP, giantState: S.giantState,
      player: { x: Math.round(S.px * 100) / 100, z: Math.round(S.pz * 100) / 100 },
      giant: { x: Math.round(S.gx * 100) / 100, z: Math.round(S.gz * 100) / 100 },
      hasSling: S.hasSling, torch: S.torchT > 0,
      wolvesAlive: wolvesApi.wolves.filter(w => w.alive).length,
      campfires: S.campfires.length, objective: currentObjective(),
      grade: grade(),
    };
  },
  debug: {
    start: startGame,
    give(item, n) { S.inv[item] = (S.inv[item] || 0) + n; },
    teleport(x, z) { S.px = x; S.pz = z; syncActors(elapsed); },
    setStats(hp, hunger, warmth) { S.hp = hp; S.hunger = hunger; S.warmth = warmth; },
    setGiantHP(n) { S.giantHP = n; },
    forceNight(day) { cycle.forceNight(day || cycle.day); },
    forceDay(day, t) { cycle.forceDay(day || cycle.day, t || 0); },
    forceDawn() { cycle.forceDawn(); },
    craft(i) { return doCraft(i); },
    gather() { startGather(); },
    throwAtGiant(brow) {
      const p = new THREE.Vector3();
      if (brow) giant.browWorldPos(p); else giant.torsoCenter(p);
      return doThrow(p);
    },
    setCamera(yaw, pitch, dist) { camYaw = yaw; camPitch = pitch; camDist = dist; },
    reset() { resetState(); },
  },
};

// ---- frame loop ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (S.freeze) {
    // Screenshot mode: AI and timers hold still, only flames and sparkles move.
    elapsed += dt;
    player.update(dt, false, elapsed);
    giant.update(dt, false, elapsed);
    resources.updateSparks(dt, elapsed);
    S.campfires.forEach(f => {
      if (f.burn > 0) {
        const fl = 1 + Math.sin(elapsed * 11 + f.x) * 0.15;
        f.mesh.flame.scale.set(fl, 1 + Math.sin(elapsed * 9) * 0.18, fl);
        f.mesh.light.intensity = 1.7 + Math.sin(elapsed * 13) * 0.3;
      }
    });
    syncActors(elapsed);
  } else if (S.mode === 'playing') {
    updatePlaying(dt);
  } else if (S.mode === 'title') {
    elapsed += dt;
    giant.update(dt, false, elapsed);
    player.update(dt, false, elapsed);
    syncActors(elapsed);
  } else if (S.mode === 'won' || S.mode === 'lost') {
    elapsed += dt;
    player.update(dt, false, elapsed);
    giant.update(dt, false, elapsed);
    cycle.update(dt, false);
    updateDust(dt);
    syncActors(elapsed);
  }
  updateCamera(dt);
  updateHud();
  hud.updateDamage(dt, camera, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
  sunLight.target.position.set(S.px, 0, S.pz);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
