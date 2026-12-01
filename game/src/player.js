// David: a low-poly shepherd boy with swinging limbs, a visible sling once
// crafted, and a torch with a real point light while it burns.
export function buildPlayer(scene) {
  const group = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: 0xe8b07d });
  const tunic = new THREE.MeshLambertMaterial({ color: 0xb8542e });
  const cloth = new THREE.MeshLambertMaterial({ color: 0x7a4a28 });
  const hair = new THREE.MeshLambertMaterial({ color: 0x3a2412 });

  function limb(mat, w, len) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), mat);
    mesh.position.y = -len / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const legL = limb(cloth, 0.17, 0.72); legL.position.set(-0.13, 0.74, 0);
  const legR = limb(cloth, 0.17, 0.72); legR.position.set(0.13, 0.74, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.42, 3, 8), tunic);
  torso.position.y = 1.06; torso.castShadow = true;
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.4), cloth);
  sash.position.y = 0.86;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skin);
  head.position.y = 1.62; head.castShadow = true;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 10, 6, 0, Math.PI * 2, 0, 1.5), hair);
  hairCap.position.y = 1.65;
  const armL = limb(skin, 0.13, 0.62); armL.position.set(-0.36, 1.34, 0);
  const armR = limb(skin, 0.13, 0.62); armR.position.set(0.36, 1.34, 0);

  // Sling: a short strap + pouch hanging from the right hand.
  const sling = new THREE.Group();
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.5, 0.045), cloth);
  strap.position.y = -0.25;
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), cloth);
  pouch.position.y = -0.52; pouch.scale.y = 0.6;
  const heldStone = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xb8b2a6 }));
  heldStone.position.y = -0.5;
  sling.add(strap, pouch, heldStone);
  sling.position.set(0, -0.62, 0.05);
  sling.visible = false;
  armR.add(sling);

  // Torch in the left hand.
  const torch = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.55, 6), cloth);
  stick.position.y = 0.1;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 7),
    new THREE.MeshBasicMaterial({ color: 0xffa22e }));
  flame.position.y = 0.55;
  const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 7),
    new THREE.MeshBasicMaterial({ color: 0xffe98a }));
  flameCore.position.y = 0.5;
  const light = new THREE.PointLight(0xff9a3c, 0, 16, 1.6);
  light.position.y = 0.6;
  torch.add(stick, flame, flameCore, light);
  torch.position.set(0, -0.6, 0.06);
  torch.visible = false;
  armL.add(torch);

  group.add(legL, legR, torso, sash, head, hairCap, armL, armR);
  scene.add(group);

  let walkPhase = 0, throwT = 0, gatherT = 0, victory = false;
  return {
    group, sling, torch, torchLight: light, flame, flameCore,
    setPos(x, y, z, faceAngle) {
      group.position.set(x, y, z);
      if (faceAngle !== undefined) group.rotation.y = faceAngle;
    },
    startThrow() { throwT = 0.32; },
    setGathering(on) { gatherT = on ? 1 : 0; },
    setVictory(on) { victory = on; },
    update(dt, moving, elapsed) {
      if (moving) walkPhase += dt * 9;
      const swing = moving ? Math.sin(walkPhase) * 0.65 : 0;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      if (victory) {
        armR.rotation.x = -2.7; armL.rotation.x = -0.4;
        group.position.y += Math.abs(Math.sin(elapsed * 3)) * 0.002;
      } else if (throwT > 0) {
        throwT -= dt;
        armR.rotation.x = -2.4 + (0.32 - throwT) * 7;
        armL.rotation.x = -swing * 0.7;
      } else if (gatherT > 0) {
        armR.rotation.x = -1.1 + Math.sin(elapsed * 10) * 0.35;
        armL.rotation.x = -0.7 + Math.cos(elapsed * 10) * 0.2;
      } else {
        armL.rotation.x = torch.visible ? -0.55 : -swing * 0.8;
        armR.rotation.x = swing * 0.8;
      }
      if (torch.visible) {
        const f = 1 + Math.sin(elapsed * 17) * 0.16 + Math.sin(elapsed * 29) * 0.08;
        flame.scale.set(f, 1 + Math.sin(elapsed * 13) * 0.2, f);
        flameCore.scale.set(f, 1, f);
        light.intensity = 1.5 + Math.sin(elapsed * 15) * 0.25;
      }
    },
  };
}
