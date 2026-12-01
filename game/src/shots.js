// Deterministic screenshot setups, reached with ?shot=cover|day|night|dawn.
// Each one drives the real game state through the same code paths as play
// (crafted items, built campfires, spawned wolves), then freezes the AI so
// the frame holds still for the camera.
export function applyShot(ctx, name) {
  const { S, hud, cycle, player, giant, wolvesApi, resources, world, groundHeight } = ctx;
  ctx.startGame();
  S.freeze = true;
  document.getElementById('toast').style.display = 'none'; // no stray toasts in stills

  function placePlayer(x, z, face) {
    S.px = x; S.pz = z; S.face = face;
    ctx.syncActors(0);
  }
  function placeGiant(x, z, face) {
    S.gx = x; S.gz = z; S.gface = face;
    ctx.syncActors(0);
  }
  function giveSling() {
    S.hasSling = true;
    player.sling.visible = true;
  }
  function buildFire(x, z) {
    const mesh = ctx.buildCampfireMesh();
    mesh.group.position.set(x, groundHeight(x, z), z);
    ctx.builtGroup.add(mesh.group);
    S.campfires.push({ x, z, burn: 110, mesh });
  }

  if (name === 'cover') {
    cycle.setTimeOfDay('day', 96); // dusk
    giveSling();
    player.setVictory(true); // sling arm raised, stone ready
    placePlayer(-1.2, -1.0, 2.97);
    placeGiant(0, -8, 0);
    S.giantState = 'ridge';
    hud.setHudVisible(false);
    hud.showCover(true);
    ctx.setShotCamera(new THREE.Vector3(-0.3, 2.2, 12), new THREE.Vector3(0, 7.8, -8));
  } else if (name === 'day') {
    cycle.forceDay(1, 12);
    S.inv.stone = 3; S.inv.wood = 2; S.inv.vine = 1; S.inv.berries = 1;
    S.score = 60;
    placePlayer(3.0, 0.2, 0.15); // facing the stone pile at (3.2, 1.5)
    player.setGathering(true);
    resources.showSparks(3.2, groundHeight(3.2, 1.5), 1.5);
    // Keep the sparkle burst alive for the still frame.
    setInterval(() => resources.showSparks(3.2, groundHeight(3.2, 1.5), 1.5), 900);
    placeGiant(world.ridgePos.x, world.ridgePos.z, 0);
    S.giantState = 'ridge';
    document.getElementById('toast').style.display = '';
    hud.toast('+2 Stone', 600000);
    ctx.setShotCamera(new THREE.Vector3(3.2, 5.0, 15.5), new THREE.Vector3(0, 7.2, -30));
  } else if (name === 'night') {
    cycle.setTimeOfDay('night', 30);
    giveSling();
    S.torchT = 45;
    player.torch.visible = true;
    S.inv.stone = 6; S.inv.wood = 2; S.inv.vine = 1; S.inv.herb = 1; S.inv.berries = 2;
    S.hp = 88; S.hunger = 70; S.warmth = 45;
    S.score = 640; S.giantHP = 82;
    S.objectiveOverride = 'Survive — chip his hide';
    buildFire(2.2, 3.0);
    placePlayer(0.2, 4.8, Math.PI);
    placeGiant(0, -15, 0);
    S.giantState = 'hunt';
    // Wolves ring the firelight, eyes glowing, facing David.
    [[-4.6, 1.8], [5.2, -0.5], [-3.0, -5.5], [4.0, 4.6]].forEach(([x, z]) => {
      const w = wolvesApi.spawn(x, z);
      w.group.rotation.y = Math.atan2(0.2 - x, 4.8 - z);
    });
    // Park the moon right behind the giant's head.
    world.moon.position.set(0.5, 44, -120);
    world.moon.scale.setScalar(2.2);
    world.moon.visible = true;
    ctx.setShotCamera(new THREE.Vector3(1.2, 3.0, 13.6), new THREE.Vector3(0, 5.6, -15));
  } else if (name === 'dawn') {
    cycle.forceDawn();
    cycle.dawnT = 0.7;
    cycle.update(0, false); // re-apply sky/lighting for the held sunrise moment
    giveSling();
    S.inv.stone = 2; S.inv.wood = 3; S.inv.meal = 1; S.inv.meat = 1; S.inv.berries = 2;
    S.hp = 76; S.hunger = 64; S.warmth = 100;
    S.score = 3240;
    S.giantHP = 0;
    S.giantState = 'dead';
    placeGiant(0, -4, 2.4); // fell backward toward the southwest
    giant.setFallenInstant();
    placePlayer(4.5, 2.5, -2.2); // foreground, facing the fallen giant
    player.setVictory(true);
    S.mode = 'won';
    hud.showEnd(false);
    document.getElementById('topCenter').style.display = 'none';
    hud.showDawnBanner(true, 'Grade S · Score 3240 · Three nights survived');
    ctx.setShotCamera(new THREE.Vector3(11.5, 5.5, 8.0), new THREE.Vector3(-2.5, 0.8, -1.0));
  }
  ctx.syncActors(0);
}
