// HUD: stat bars, inventory tiles, craft panel, banners, toasts, floating
// damage numbers and the gather ring. Everything is sized to stay readable
// when a screenshot is shrunk to a thumbnail.
export const ITEMS = [
  { id: 'stone', icon: '\u{1FAA8}', name: 'STONE' },
  { id: 'wood', icon: '\u{1FAB5}', name: 'WOOD' },
  { id: 'berries', icon: '\u{1FAD0}', name: 'BERRY' },
  { id: 'vine', icon: '\u{1F33F}', name: 'VINE' },
  { id: 'herb', icon: '\u{1F33E}', name: 'HERB' },
  { id: 'meat', icon: '\u{1F356}', name: 'MEAT' },
  { id: 'meal', icon: '\u{1F372}', name: 'MEAL' },
];

const $ = id => document.getElementById(id);

export function buildHud(craftDefs, onCraftClick) {
  const invEl = $('inventory');
  const tiles = {};
  ITEMS.forEach(it => {
    const tile = document.createElement('div');
    tile.className = 'inv-tile';
    tile.innerHTML = '<div class="inv-icon">' + it.icon + '</div><div class="inv-count">0</div><div class="inv-name">' + it.name + '</div>';
    invEl.appendChild(tile);
    tiles[it.id] = tile.querySelector('.inv-count');
  });

  const rowsEl = $('craftRows');
  const rows = craftDefs.map((def, i) => {
    const row = document.createElement('div');
    row.className = 'craft-row';
    row.innerHTML = '<div class="craft-key">' + (i + 1) + '</div><div><div class="craft-name">' + def.name + '</div><div class="craft-cost">' + def.costText + '</div></div>';
    row.addEventListener('click', () => onCraftClick(i));
    rowsEl.appendChild(row);
    return row;
  });

  let toastTimer = null;
  const dmgPool = [];
  const dmgLayer = $('dmgLayer');
  const projV = new THREE.Vector3();

  const hud = {
    setStats(hp, hunger, warmth) {
      $('barHealth').style.width = Math.max(0, hp) + '%';
      $('barHunger').style.width = Math.max(0, hunger) + '%';
      $('barWarmth').style.width = Math.max(0, warmth) + '%';
      $('numHealth').textContent = Math.round(Math.max(0, hp));
      $('numHunger').textContent = Math.round(Math.max(0, hunger));
      $('numWarmth').textContent = Math.round(Math.max(0, warmth));
      $('vignette').style.opacity = hp < 32 ? String(0.35 + (32 - hp) / 60) : '0';
    },
    setInventory(inv) {
      ITEMS.forEach(it => { tiles[it.id].textContent = inv[it.id] || 0; });
    },
    setScore(score, chainMult) {
      $('score').textContent = score;
      $('chainLine').textContent = chainMult > 1 ? 'CHAIN x' + chainMult : '';
    },
    setGiant(hp, phaseText) {
      $('barGiant').style.width = Math.max(0, hp) + '%';
      $('giantPhase').textContent = phaseText;
    },
    setPhase(text) { $('phaseBanner').textContent = text; },
    setObjective(text) { $('objective').textContent = text; },
    setCraftStates(states) {
      states.forEach((s, i) => {
        rows[i].classList.toggle('ready', !!s.ready);
        rows[i].classList.toggle('owned', !!s.owned);
      });
    },
    toast(text, ms) {
      const el = $('toast');
      el.textContent = text;
      el.style.opacity = '1';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { el.style.opacity = '0'; }, ms || 1800);
    },
    damageNumber(worldPos, text, kind) {
      const el = document.createElement('div');
      el.className = 'dmg-num' + (kind ? ' ' + kind : '');
      el.textContent = text;
      dmgLayer.appendChild(el);
      dmgPool.push({ el, pos: worldPos.clone(), t: 0 });
    },
    updateDamage(dt, camera, w, h) {
      for (let i = dmgPool.length - 1; i >= 0; i--) {
        const d = dmgPool[i];
        d.t += dt;
        d.pos.y += dt * 1.6;
        projV.copy(d.pos).project(camera);
        const x = (projV.x * 0.5 + 0.5) * w, y = (-projV.y * 0.5 + 0.5) * h;
        d.el.style.left = x + 'px';
        d.el.style.top = y + 'px';
        d.el.style.opacity = String(Math.max(0, 1 - d.t / 1.1));
        if (d.t > 1.1) { d.el.remove(); dmgPool.splice(i, 1); }
      }
    },
    setGatherRing(worldPos, frac, camera, w, h) {
      const ring = $('gatherRing');
      if (frac === null || frac === undefined) { ring.style.display = 'none'; return; }
      projV.copy(worldPos).project(camera);
      ring.style.left = ((projV.x * 0.5 + 0.5) * w) + 'px';
      ring.style.top = ((-projV.y * 0.5 + 0.5) * h) + 'px';
      ring.style.display = 'block';
      $('gatherRingFill').style.height = Math.round(frac * 100) + '%';
    },
    showTitle(on) { $('titleScreen').style.display = on ? 'flex' : 'none'; },
    showCover(on) { $('coverTitle').style.display = on ? 'block' : 'none'; },
    showDawnBanner(on, sub) {
      $('dawnBanner').style.display = on ? 'block' : 'none';
      if (sub) $('dawnSub').textContent = sub;
    },
    showEnd(on, title, text, scoreLine) {
      $('endPanel').style.display = on ? 'block' : 'none';
      if (on) {
        $('endTitle').textContent = title;
        $('endText').textContent = text;
        $('endScore').textContent = scoreLine;
      }
    },
    showPause(on) { $('pausePanel').style.display = on ? 'block' : 'none'; },
    setHudVisible(on) {
      ['bars', 'topCenter', 'scoreBox', 'inventory', 'craftPanel', 'controlsBar', 'muteBtn'].forEach(id => {
        $(id).style.display = on ? '' : 'none';
      });
    },
    setMuteLabel(muted) { $('muteBtn').textContent = muted ? 'SOUND OFF' : 'SOUND ON'; },
  };
  return hud;
}
