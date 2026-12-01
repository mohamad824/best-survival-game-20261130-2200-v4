// Goliath: a roughly eight-times-David giant built from boxes and capsules,
// with plate armor, a crested helmet, and a glowing brow gem that marks his
// weak point. The group pivot sits at his feet so the fall animation can tip
// him backward around his heels.
export function buildGiant(scene) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // yaw first, so the fall tips him backward from his facing
  const skin = new THREE.MeshLambertMaterial({ color: 0xc98d5f });
  const armor = new THREE.MeshLambertMaterial({ color: 0x5d6470 });
  const armorDark = new THREE.MeshLambertMaterial({ color: 0x3e434c });
  const bronze = new THREE.MeshLambertMaterial({ color: 0xa8792e });
  const cloth = new THREE.MeshLambertMaterial({ color: 0x6e2f2a });

  function box(mat, w, h, d, x, y, z, parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    (parent || group).add(mesh);
    return mesh;
  }
  function limb(mat, w, len) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, w * 1.05), mat);
    mesh.position.y = -len / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const legL = limb(skin, 1.05, 4.6); legL.position.set(-0.85, 4.7, 0);
  const legR = limb(skin, 1.05, 4.6); legR.position.set(0.85, 4.7, 0);
  box(armorDark, 1.2, 0.5, 1.6, -0.85, 0.25, 0.25); // feet
  box(armorDark, 1.2, 0.5, 1.6, 0.85, 0.25, 0.25);
  box(cloth, 3.3, 1.5, 2.0, 0, 5.1, 0); // skirt of the tunic
  box(armor, 3.6, 3.4, 2.2, 0, 7.3, 0); // cuirass
  box(armorDark, 3.9, 0.55, 2.4, 0, 8.95, 0); // chest rim
  box(bronze, 1.1, 1.1, 0.25, 0, 7.5, 1.2); // chest boss
  box(bronze, 3.7, 0.4, 2.3, 0, 5.95, 0); // belt

  const armL = limb(skin, 0.95, 4.4); armL.position.set(-2.35, 8.7, 0);
  const armR = limb(skin, 0.95, 4.4); armR.position.set(2.35, 8.7, 0);
  box(armor, 1.5, 1.0, 1.5, 0, -0.3, 0, armL); // pauldrons
  box(armor, 1.5, 1.0, 1.5, 0, -0.3, 0, armR);
  box(armorDark, 1.15, 1.5, 1.15, 0, -2.6, 0, armL); // vambraces
  box(armorDark, 1.15, 1.5, 1.15, 0, -2.6, 0, armR);
  const fistL = box(skin, 1.05, 1.0, 1.05, 0, -4.5, 0, armL);
  const fistR = box(skin, 1.05, 1.0, 1.05, 0, -4.5, 0, armR);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 9.5, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), skin);
  head.position.y = 0.9; head.castShadow = true;
  headGroup.add(head);
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.2, 0.85, 10, 1, false), bronze);
  helm.position.y = 1.55; helm.castShadow = true;
  headGroup.add(helm);
  box(cloth, 0.28, 0.85, 2.0, 0, 2.2, -0.1, headGroup); // crest
  box(bronze, 2.3, 0.28, 0.3, 0, 1.12, 1.0, headGroup); // brow band
  box(armorDark, 0.22, 0.5, 0.2, -0.42, 0.78, 1.0, headGroup); // eyes shadow
  box(armorDark, 0.22, 0.5, 0.2, 0.42, 0.78, 1.0, headGroup);

  // The brow gem: bright emissive stone set in the helmet band.
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34),
    new THREE.MeshBasicMaterial({ color: 0x7df9ff }));
  gem.position.set(0, 1.18, 1.22);
  headGroup.add(gem);
  const gemLight = new THREE.PointLight(0x66d9ff, 0.7, 9, 1.8);
  gemLight.position.set(0, 1.2, 1.6);
  headGroup.add(gemLight);
  group.add(legL, legR, armL, armR, headGroup);
  scene.add(group);

  let walkPhase = 0, stompT = 0, throwT = 0, fallT = -1, flashT = 0;
  const browLocal = new THREE.Vector3(0, 1.18, 1.22);
  const tmpV = new THREE.Vector3();

  return {
    group, gem, headGroup,
    height: 12.6,
    setPos(x, y, z, faceAngle) {
      group.position.set(x, y, z);
      if (faceAngle !== undefined && fallT < 0) group.rotation.y = faceAngle;
    },
    browWorldPos(out) {
      return headGroup.localToWorld(out.copy(browLocal));
    },
    torsoCenter(out) {
      return group.localToWorld(out.set(0, 7.3, 0));
    },
    startStomp() { stompT = 0.55; },
    startThrow() { throwT = 0.5; },
    startFall() { if (fallT < 0) fallT = 0; },
    get fallen() { return fallT >= 1; },
    get falling() { return fallT >= 0 && fallT < 1; },
    setFallenInstant() {
      fallT = 1;
      group.rotation.x = -Math.PI / 2 * 0.985;
    },
    flash() { flashT = 0.16; },
    update(dt, moving, elapsed) {
      gem.rotation.y += dt * 2.2;
      gemLight.intensity = 0.55 + Math.sin(elapsed * 4) * 0.2;
      if (flashT > 0) {
        flashT -= dt;
        skin.emissive = skin.emissive || new THREE.Color(0);
        skin.emissive.setHex(flashT > 0 ? 0x772211 : 0x000000);
      }
      if (fallT >= 0) {
        if (fallT < 1) {
          fallT = Math.min(1, fallT + dt / 1.2);
          const k = fallT * fallT * (3 - 2 * fallT);
          group.rotation.x = -Math.PI / 2 * 0.985 * k;
          armL.rotation.x = -0.6 * k; armR.rotation.x = -1.1 * k;
        }
        return;
      }
      if (moving) walkPhase += dt * 3.4;
      const swing = moving ? Math.sin(walkPhase) * 0.5 : Math.sin(elapsed * 0.8) * 0.04;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      if (stompT > 0) {
        stompT -= dt;
        const k = 1 - stompT / 0.55;
        legR.rotation.x = k < 0.45 ? -1.15 * (k / 0.45) : -1.15 * (1 - (k - 0.45) / 0.55);
        armL.rotation.x = -0.7; armR.rotation.x = -0.7;
        group.position.y += 0; // impact handled by the caller
      } else if (throwT > 0) {
        throwT -= dt;
        const k = 1 - throwT / 0.5;
        armR.rotation.x = k < 0.5 ? -2.5 * (k / 0.5) : -2.5 + (k - 0.5) * 4.4;
        armL.rotation.x = -swing * 0.6;
      } else {
        armL.rotation.x = -swing * 0.65 + Math.sin(elapsed * 1.1) * 0.05;
        armR.rotation.x = swing * 0.65 - Math.sin(elapsed * 1.1) * 0.05;
      }
      headGroup.rotation.y = Math.sin(elapsed * 0.6) * 0.08;
      // breathing bob
      const bob = moving ? Math.abs(Math.sin(walkPhase)) * 0.14 : Math.sin(elapsed * 1.4) * 0.05;
      group.children.forEach(() => {});
      torsoBob(group, bob);
    },
  };
  function torsoBob(g, bob) {
    // gentle whole-body rise without moving the feet pivot noticeably
    g.position.y = g.userData.baseY !== undefined ? g.userData.baseY + bob * 0.35 : g.position.y;
  }
}
