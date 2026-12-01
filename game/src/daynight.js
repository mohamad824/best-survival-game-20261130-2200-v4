// Day/night cycle: three days of gathering, three nights of survival.
// Drives sky color, fog, sun and moon, star and firefly visibility, and the
// phase banner text.
export const DAY_LEN = 100;
export const NIGHT_LEN = 70;

const SKY = {
  dawn: new THREE.Color(0xf2a65e),
  day: new THREE.Color(0x87c5e8),
  dusk: new THREE.Color(0xe07a3f),
  night: new THREE.Color(0x0e1630),
};

export function buildCycle(scene, world, lights) {
  const cycle = {
    day: 1, phase: 'day', t: 0, // t = seconds inside the current phase
    dawnT: -1, // >=0 while the victory sunrise plays
    onNightfall: null, onDawn: null,
  };
  const sky = new THREE.Color();

  function phaseLabel() {
    if (cycle.dawnT >= 0) return 'DAY 4 — DAWN';
    if (cycle.phase === 'day') {
      const p = cycle.t / DAY_LEN;
      const part = p < 0.3 ? 'MORNING' : p < 0.65 ? 'MIDDAY' : p < 0.88 ? 'AFTERNOON' : 'DUSK';
      return 'DAY ' + cycle.day + ' — ' + part;
    }
    const p = cycle.t / NIGHT_LEN;
    return 'NIGHT ' + cycle.day + ' — ' + (p < 0.5 ? 'DARKNESS' : 'DEEP NIGHT');
  }

  function sunAmount() {
    // 1 = full day, 0 = full night, smooth at the edges.
    if (cycle.dawnT >= 0) return Math.min(1, cycle.dawnT / 3);
    if (cycle.phase === 'day') {
      const p = cycle.t / DAY_LEN;
      return Math.min(1, Math.min(p / 0.08, (1 - p) / 0.1) + 0.15);
    }
    return 0;
  }

  function applyVisuals() {
    const s = Math.max(0, Math.min(1, sunAmount()));
    if (cycle.phase === 'day' || cycle.dawnT >= 0) {
      const p = cycle.dawnT >= 0 ? 0.04 : cycle.t / DAY_LEN;
      if (p < 0.12) sky.copy(SKY.dawn).lerp(SKY.day, p / 0.12);
      else if (p > 0.85) sky.copy(SKY.day).lerp(SKY.dusk, (p - 0.85) / 0.15);
      else sky.copy(SKY.day);
      if (cycle.dawnT >= 0) sky.copy(SKY.dawn).lerp(SKY.day, Math.min(1, cycle.dawnT / 4));
    } else {
      const p = cycle.t / NIGHT_LEN;
      sky.copy(SKY.dusk).lerp(SKY.night, Math.min(1, p / 0.14));
      if (p > 0.9) sky.lerp(SKY.dawn, (p - 0.9) / 0.1 * 0.5);
    }
    scene.background = sky;
    if (scene.fog) scene.fog.color.copy(sky);
    lights.hemi.intensity = 0.22 + s * 0.75;
    lights.sun.intensity = 0.12 + s * 1.05;
    lights.sun.color.setHex(s > 0.4 ? 0xfff2d0 : 0xffb066);
    // Sun crosses the sky east to west during the day; the moon mirrors it.
    let ang;
    if (cycle.dawnT >= 0) ang = 0.06 * Math.PI;
    else if (cycle.phase === 'day') ang = (cycle.t / DAY_LEN) * Math.PI;
    else ang = Math.PI + (cycle.t / NIGHT_LEN) * Math.PI;
    const R = 170;
    const sx = Math.cos(ang) * R, sy = Math.sin(ang) * R * 0.62 + 6;
    world.sun.position.set(sx, Math.max(sy, -30), -60);
    world.sun.visible = sy > -12;
    lights.sun.position.set(sx * 0.4, Math.max(24, sy * 0.4), -24);
    const mang = ang - Math.PI;
    world.moon.position.set(Math.cos(mang) * R * 0.8, Math.sin(mang) * R * 0.55 + 20, -120);
    world.moon.visible = s < 0.55;
    world.starMat.opacity = Math.max(0, 0.95 - s * 1.6);
    world.flyMat.opacity = Math.max(0, 0.9 - s * 1.8);
  }

  function startNight() {
    cycle.phase = 'night'; cycle.t = 0;
    if (cycle.onNightfall) cycle.onNightfall(cycle.day);
  }
  function startDay() {
    cycle.day += 1; cycle.phase = 'day'; cycle.t = 0;
    if (cycle.onDawn) cycle.onDawn(cycle.day);
  }

  cycle.update = function (dt, holdFinalNight) {
    if (cycle.dawnT >= 0) {
      cycle.dawnT += dt;
    } else if (cycle.phase === 'day') {
      cycle.t += dt;
      if (cycle.t >= DAY_LEN) startNight();
    } else {
      cycle.t += dt;
      if (cycle.t >= NIGHT_LEN && !holdFinalNight) {
        if (cycle.day >= 3) cycle.dawnT = 0;
        else startDay();
      }
    }
    applyVisuals();
  };
  cycle.forceNight = function (day) {
    if (day) cycle.day = day;
    cycle.dawnT = -1;
    startNight();
    applyVisuals();
  };
  cycle.forceDay = function (day, t) {
    if (day) cycle.day = day;
    cycle.phase = 'day'; cycle.t = t || 0; cycle.dawnT = -1;
    applyVisuals();
  };
  cycle.forceDawn = function () { cycle.dawnT = 0; applyVisuals(); };
  cycle.setTimeOfDay = function (phase, t) {
    cycle.phase = phase; cycle.t = t; cycle.dawnT = -1;
    applyVisuals();
  };
  cycle.phaseLabel = phaseLabel;
  cycle.sunAmount = sunAmount;
  cycle.isNight = () => cycle.phase === 'night' && cycle.dawnT < 0;
  applyVisuals();
  return cycle;
}
