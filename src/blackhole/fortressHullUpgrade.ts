import * as THREE from 'three';

export interface FortressHullPalette {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  gunmetalMat: THREE.Material;
  carbonMat: THREE.Material;
  cobaltMat: THREE.Material;
  crimsonMat: THREE.Material;
  canopyMat: THREE.Material;
  glowMat: THREE.Material;
  windowMat: THREE.Material;
}

/**
 * Builds the upgraded modern capital-ship hull, sculpted terraced command citadel,
 * armored trapezoidal broadside sponsons, launch bays, flying buttresses, prow shroud,
 * rear thruster manifold, dorsal radiator fins, sensor wings, and instanced greebles
 * for the player-controlled Fortress Battleship.
 *
 * Keeps exact footprint compatible with existing turrets, circular prow reactor aperture,
 * shield domes, 10 engine mounts, windows, radar dish, and Tier II-VI evolutions.
 */
export function buildModernFortressBaseHull(
  parent: THREE.Group,
  p: FortressHullPalette,
  geometries: THREE.BufferGeometry[],
): {
  navPortMat: THREE.MeshBasicMaterial;
  navStbdMat: THREE.MeshBasicMaterial;
  extraMaterials: THREE.Material[];
  updateLedAppearance: (hex: string, brightness?: number) => void;
} {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // =========================================================================
  // 1. Sculpted Stepped Lower Deck & Beveled Ventral Keel Spine
  // =========================================================================
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0, 3.25);
  lowerShape.lineTo(0.55, 2.25);
  lowerShape.lineTo(0.96, 1.05);
  lowerShape.lineTo(1.06, -1.65);
  lowerShape.lineTo(0.72, -2.42);
  lowerShape.lineTo(0, -2.55);
  lowerShape.lineTo(-0.72, -2.42);
  lowerShape.lineTo(-1.06, -1.65);
  lowerShape.lineTo(-0.96, 1.05);
  lowerShape.lineTo(-0.55, 2.25);
  lowerShape.closePath();

  const lowerDeckGeo = track(
    new THREE.ExtrudeGeometry(lowerShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  lowerDeckGeo.rotateX(Math.PI * 0.5);
  const lowerDeck = new THREE.Mesh(lowerDeckGeo, p.carbonMat);
  lowerDeck.position.set(0, -0.18, -0.05);
  parent.add(lowerDeck);

  // Beveled central keel ridge with angled bow/stern tapers
  const keelShape = new THREE.Shape();
  keelShape.moveTo(0, 3.65);
  keelShape.lineTo(0.32, 2.3);
  keelShape.lineTo(0.42, -1.85);
  keelShape.lineTo(0.24, -2.52);
  keelShape.lineTo(-0.24, -2.52);
  keelShape.lineTo(-0.42, -1.85);
  keelShape.lineTo(-0.32, 2.3);
  keelShape.closePath();
  const keelGeo = track(
    new THREE.ExtrudeGeometry(keelShape, {
      depth: 0.3,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 2,
    }),
  );
  keelGeo.rotateX(Math.PI * 0.5);
  const keel = new THREE.Mesh(keelGeo, p.armorMat);
  keel.position.set(0, -0.44, 0.25);
  parent.add(keel);

  // Ventral coolant conduit channels
  const vPipeGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 4.4, 8));
  vPipeGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-1, 1]) {
    const vp = new THREE.Mesh(vPipeGeo, p.glowMat);
    vp.position.set(sx * 0.5, -0.52, 0.05);
    parent.add(vp);

    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.14, 4.85)), p.gunmetalMat);
    rail.position.set(sx * 0.62, -0.5, 0.05);
    parent.add(rail);
  }

  // Ventral diagonal stabilizer fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.62, -0.15);
  finShape.lineTo(0.32, -1.45);
  finShape.lineTo(0, -1.65);
  finShape.closePath();
  const vFinGeo = track(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    }),
  );
  vFinGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-1, 1]) {
    const vf = new THREE.Mesh(vFinGeo, p.gunmetalMat);
    vf.position.set(sx * 0.36, -0.52, -0.55);
    vf.scale.x = sx;
    vf.rotation.z = -sx * 0.52;
    parent.add(vf);
  }

  // =========================================================================
  // 2. Sculpted Swept Dorsal Deck Armor Plating & Prow Reactor Shroud
  // =========================================================================
  const dorsalPlateShape = new THREE.Shape();
  dorsalPlateShape.moveTo(0, 3.92);
  dorsalPlateShape.lineTo(0.34, 2.75);
  dorsalPlateShape.lineTo(0.76, 1.32);
  dorsalPlateShape.lineTo(0.96, -0.15);
  dorsalPlateShape.lineTo(0.94, -1.82);
  dorsalPlateShape.lineTo(0.55, -2.35);
  dorsalPlateShape.lineTo(-0.55, -2.35);
  dorsalPlateShape.lineTo(-0.94, -1.82);
  dorsalPlateShape.lineTo(-0.96, -0.15);
  dorsalPlateShape.lineTo(-0.76, 1.32);
  dorsalPlateShape.lineTo(-0.34, 2.75);
  dorsalPlateShape.closePath();

  const dorsalPlateGeo = track(
    new THREE.ExtrudeGeometry(dorsalPlateShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    }),
  );
  dorsalPlateGeo.rotateX(Math.PI * 0.5);
  const dorsalPlate = new THREE.Mesh(dorsalPlateGeo, p.armorMat);
  dorsalPlate.position.set(0, 0.36, 0);
  parent.add(dorsalPlate);

  // Dedicated crisp HDR LED materials matching Space Station emissive punch for dorsal conduits & multi-deck bridge
  const dorsalLedMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    toneMapped: false,
  });
  const cockpitLedMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    toneMapped: false,
  });
  const cockpitCoreLedMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    toneMapped: false,
  });
  const _ledBaseCol = new THREE.Color();
  const _ledWhite = new THREE.Color(0xffffff);
  const updateLedAppearance = (hex: string, brightness = 1.25) => {
    const scale = THREE.MathUtils.clamp(brightness, 0.35, 2.5);
    _ledBaseCol.set(hex || '#38bdf8');
    dorsalLedMat.color.copy(_ledBaseCol).multiplyScalar(1.42 * scale);
    cockpitLedMat.color.copy(_ledBaseCol).lerp(_ledWhite, 0.16).multiplyScalar(1.52 * scale);
    cockpitCoreLedMat.color.copy(_ledBaseCol).lerp(_ledWhite, 0.48).multiplyScalar(1.68 * scale);
  };
  updateLedAppearance('#38bdf8', 1.25);
  const extraMaterials: THREE.Material[] = [dorsalLedMat, cockpitLedMat, cockpitCoreLedMat];

  // Twin raised axial LED energy rails cleanly above dorsal plate top (y=0.42) — zero z-fighting!
  const conduitHousingGeo = track(new THREE.BoxGeometry(0.115, 0.036, 3.66));
  const conduitGeo = track(new THREE.BoxGeometry(0.068, 0.026, 3.56));
  const conduitCapGeo = track(new THREE.BoxGeometry(0.09, 0.036, 0.12));
  for (const sx of [-1, 1]) {
    const housing = new THREE.Mesh(conduitHousingGeo, p.carbonMat);
    housing.position.set(sx * 0.28, 0.438, 1.98);
    parent.add(housing);

    const cond = new THREE.Mesh(conduitGeo, dorsalLedMat);
    cond.position.set(sx * 0.28, 0.469, 1.98);
    parent.add(cond);

    for (const cz of [0.22, 3.74]) {
      const cap = new THREE.Mesh(conduitCapGeo, p.gunmetalMat);
      cap.position.set(sx * 0.28, 0.456, cz);
      parent.add(cap);
    }

    // Armored cheek strakes flanking dorsal armor
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(0, 2.95);
    cheekShape.lineTo(0.28, 1.65);
    cheekShape.lineTo(0.46, -0.2);
    cheekShape.lineTo(0.32, -1.45);
    cheekShape.lineTo(0, -1.2);
    cheekShape.closePath();
    const cheekGeo = track(
      new THREE.ExtrudeGeometry(cheekShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 1,
      }),
    );
    cheekGeo.rotateX(Math.PI * 0.5);
    const cheek = new THREE.Mesh(cheekGeo, p.gunmetalMat);
    cheek.position.set(sx * 0.72, 0.32, 0.35);
    cheek.scale.x = sx;
    cheek.rotation.z = -sx * 0.16;
    parent.add(cheek);

    // Forward prow intake blades framing the circular plasma reactor aperture
    const prowBladeShape = new THREE.Shape();
    prowBladeShape.moveTo(0, 0);
    prowBladeShape.lineTo(0.42, 0.28);
    prowBladeShape.lineTo(0.16, 1.95);
    prowBladeShape.lineTo(-0.08, 1.75);
    prowBladeShape.lineTo(-0.06, 0);
    prowBladeShape.closePath();
    const pbGeo = track(
      new THREE.ExtrudeGeometry(prowBladeShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 1,
      }),
    );
    pbGeo.rotateX(Math.PI * 0.5);
    const pb = new THREE.Mesh(pbGeo, p.hullMat);
    pb.position.set(sx * 0.56, 0.14, 2.55);
    pb.scale.x = sx;
    pb.rotation.z = -sx * 0.22;
    parent.add(pb);

    // Prow energy stabilizer prong (upgraded layered armor frame + clamps + tapered tip)
    const prong = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.12, 1.45)), p.cobaltMat);
    prong.position.set(sx * 0.62, 0.02, 4.02);
    prong.rotation.y = -sx * 0.14;
    parent.add(prong);

    const prongSidePlateGeo = track(new THREE.BoxGeometry(0.024, 0.086, 1.18));
    const prongSidePlate = new THREE.Mesh(prongSidePlateGeo, p.gunmetalMat);
    prongSidePlate.position.set(sx * 0.62 + sx * 0.044, 0.02, 4.0);
    prongSidePlate.rotation.y = -sx * 0.14;
    parent.add(prongSidePlate);

    const prongCapGeo = track(new THREE.BoxGeometry(0.115, 0.145, 0.12));
    for (const pzOff of [-0.46, 0.02, 0.44]) {
      const collar = new THREE.Mesh(prongCapGeo, p.armorMat);
      collar.position.set(
        sx * (0.62 - Math.sin(0.14) * pzOff),
        0.02,
        4.02 + Math.cos(0.14) * pzOff,
      );
      collar.rotation.y = -sx * 0.14;
      parent.add(collar);
    }

    const prongTipGeo = track(new THREE.ConeGeometry(0.058, 0.28, 4));
    prongTipGeo.rotateX(Math.PI * 0.5);
    const prongTip = new THREE.Mesh(prongTipGeo, p.gunmetalMat);
    prongTip.position.set(
      sx * (0.62 - Math.sin(0.14) * 0.84),
      0.02,
      4.02 + Math.cos(0.14) * 0.84,
    );
    prongTip.rotation.y = -sx * 0.14;
    parent.add(prongTip);

    const prongGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.035, 1.18)), p.glowMat);
    prongGlow.position.set(sx * 0.62, 0.06, 4.05);
    prongGlow.rotation.y = -sx * 0.14;
    parent.add(prongGlow);

    // Glowing muzzle accelerator details at each forward prow cannon/prong tip
    const tipZBase = 4.02 + Math.cos(0.14) * 0.68;
    const tipXBase = sx * (0.62 - Math.sin(0.14) * 0.68);
    const prongMuzzleRingGeo = track(new THREE.TorusGeometry(0.066, 0.013, 8, 16));
    const prongMuzzleRing = new THREE.Mesh(prongMuzzleRingGeo, p.glowMat);
    prongMuzzleRing.position.set(tipXBase, 0.02, tipZBase);
    prongMuzzleRing.rotation.y = -sx * 0.14;
    parent.add(prongMuzzleRing);

    const prongInnerRingGeo = track(new THREE.TorusGeometry(0.046, 0.01, 7, 14));
    const prongInnerRing = new THREE.Mesh(prongInnerRingGeo, p.glowMat);
    prongInnerRing.position.set(
      sx * (0.62 - Math.sin(0.14) * 0.84),
      0.02,
      4.02 + Math.cos(0.14) * 0.84,
    );
    prongInnerRing.rotation.y = -sx * 0.14;
    parent.add(prongInnerRing);

    const prongSideRailGeo = track(new THREE.BoxGeometry(0.02, 0.026, 0.56));
    for (const ls of [-1, 1]) {
      const sideRail = new THREE.Mesh(prongSideRailGeo, p.glowMat);
      sideRail.position.set(
        sx * (0.62 - Math.sin(0.14) * 0.34) + Math.cos(0.14) * ls * 0.056,
        0.02,
        4.02 + Math.cos(0.14) * 0.34 + Math.sin(0.14) * sx * ls * 0.056,
      );
      sideRail.rotation.y = -sx * 0.14;
      parent.add(sideRail);
    }

    const prongTipCoreGeo = track(new THREE.SphereGeometry(0.036, 10, 10));
    const prongTipCore = new THREE.Mesh(prongTipCoreGeo, p.glowMat);
    prongTipCore.position.set(
      sx * (0.62 - Math.sin(0.14) * 0.99),
      0.02,
      4.02 + Math.cos(0.14) * 0.99,
    );
    parent.add(prongTipCore);
  }

  // Forward dorsal transverse rib arches seated cleanly beneath the raised LED rails
  const archGeo = track(new THREE.BoxGeometry(1.56, 0.052, 0.16));
  const archPositions: Array<[number, number, number]> = [
    [0.422, 1.65, 0.72],
    [0.422, 0.62, 0.96],
    [0.422, -1.68, 1.05],
  ];
  for (const [ay, az, asx] of archPositions) {
    const a = new THREE.Mesh(archGeo, p.gunmetalMat);
    a.position.set(0, ay, az);
    a.scale.x = asx;
    parent.add(a);
  }

  // =========================================================================
  // 3. Sculpted Armored Trapezoidal Broadside Bastion Sponsons & Hangars
  // =========================================================================
  const sponsonShape = new THREE.Shape();
  sponsonShape.moveTo(0, 1.55);
  sponsonShape.lineTo(0.42, 1.12);
  sponsonShape.lineTo(0.68, 0.18);
  sponsonShape.lineTo(0.72, -1.35);
  sponsonShape.lineTo(0.48, -1.98);
  sponsonShape.lineTo(0, -2.18);
  sponsonShape.lineTo(-0.22, -1.85);
  sponsonShape.lineTo(-0.26, 0.92);
  sponsonShape.closePath();

  const sponsonGeo = track(
    new THREE.ExtrudeGeometry(sponsonShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 2,
    }),
  );
  sponsonGeo.rotateX(Math.PI * 0.5);

  const upperPodShape = new THREE.Shape();
  upperPodShape.moveTo(0, 1.05);
  upperPodShape.lineTo(0.32, 0.65);
  upperPodShape.lineTo(0.44, -0.95);
  upperPodShape.lineTo(0.24, -1.55);
  upperPodShape.lineTo(-0.18, -1.35);
  upperPodShape.lineTo(-0.18, 0.65);
  upperPodShape.closePath();
  const upperPodGeo = track(
    new THREE.ExtrudeGeometry(upperPodShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  upperPodGeo.rotateX(Math.PI * 0.5);

  const strutGeo = track(new THREE.BoxGeometry(0.68, 0.16, 0.24));
  const bayRimGeo = track(new THREE.BoxGeometry(0.14, 0.055, 1.62));
  const bayStripGeo = track(new THREE.BoxGeometry(0.04, 0.04, 1.48));
  const louvreGeo = track(new THREE.BoxGeometry(0.28, 0.045, 0.08));
  const navBulbGeo = track(new THREE.SphereGeometry(0.068, 10, 8));
  const navPortMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const navStbdMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

  for (const sx of [-1, 1]) {
    // Primary sculpted sponson body
    const sp = new THREE.Mesh(sponsonGeo, p.gunmetalMat);
    sp.position.set(sx * 1.44, 0.24, -0.52);
    sp.scale.x = sx;
    parent.add(sp);

    // Armored stepped dorsal shoulder carapace on each sponson
    const uPod = new THREE.Mesh(upperPodGeo, p.hullMat);
    uPod.position.set(sx * 1.42, 0.41, -0.45);
    uPod.scale.x = sx;
    parent.add(uPod);

    // Angled side armor skirts / deflection shields
    const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.32, 2.25)), p.armorMat);
    skirt.position.set(sx * 2.15, -0.02, -0.78);
    skirt.rotation.z = sx * 0.28;
    parent.add(skirt);

    // Recessed hangar bay top & bottom blast rims + illuminated runway strip
    const rimTop = new THREE.Mesh(bayRimGeo, p.armorMat);
    rimTop.position.set(sx * 2.08, 0.2, -0.48);
    parent.add(rimTop);

    const rimBot = new THREE.Mesh(bayRimGeo, p.armorMat);
    rimBot.position.set(sx * 2.08, -0.18, -0.48);
    parent.add(rimBot);

    const bayGlow = new THREE.Mesh(bayStripGeo, p.glowMat);
    bayGlow.position.set(sx * 2.1, 0.01, -0.48);
    parent.add(bayGlow);

    // Diagonal structural flying buttresses linking hull & broadside bastions (with armored truss detail)
    const stCapGeo = track(new THREE.BoxGeometry(0.62, 0.045, 0.16));
    const stRibGeo = track(new THREE.BoxGeometry(0.11, 0.19, 0.28));
    const stGlowGeo = track(new THREE.BoxGeometry(0.46, 0.028, 0.032));
    for (let bi = 0; bi < 4; bi++) {
      const bz = -1.78 + bi * 0.88;
      const isCobalt = bi % 2 === 1;
      const stGroup = new THREE.Group();
      stGroup.position.set(sx * 1.18, 0.14, bz);
      stGroup.rotation.z = -sx * 0.24;
      stGroup.rotation.y = sx * 0.12;

      const st = new THREE.Mesh(strutGeo, isCobalt ? p.cobaltMat : p.armorMat);
      stGroup.add(st);

      if (isCobalt) {
        const cap = new THREE.Mesh(stCapGeo, p.gunmetalMat);
        cap.position.set(0, 0.088, 0);
        stGroup.add(cap);

        for (const rx of [-0.18, 0.18]) {
          const rib = new THREE.Mesh(stRibGeo, p.armorMat);
          rib.position.set(rx, 0, 0);
          stGroup.add(rib);
        }

        const stGlow = new THREE.Mesh(stGlowGeo, p.glowMat);
        stGlow.position.set(0, 0.02, 0.126);
        stGroup.add(stGlow);
      }

      parent.add(stGroup);
    }

    // Rear dorsal radiator cooling louvres
    for (let li = 0; li < 5; li++) {
      const lv = new THREE.Mesh(louvreGeo, p.carbonMat);
      lv.position.set(sx * 1.56, 0.44, -1.08 - li * 0.22);
      lv.rotation.x = 0.28;
      parent.add(lv);
    }

    // Angled dorsal stabilizer winglet on rear outer corner of each sponson
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.88, -0.28);
    wingShape.lineTo(0.62, -1.05);
    wingShape.lineTo(0, -0.82);
    wingShape.closePath();
    const wingGeo = track(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 1,
      }),
    );
    wingGeo.rotateX(Math.PI * 0.5);
    const wMesh = new THREE.Mesh(wingGeo, p.hullMat);
    wMesh.position.set(sx * 2.04, 0.22, -1.12);
    wMesh.scale.x = sx;
    wMesh.rotation.z = sx * 0.18;
    parent.add(wMesh);

    const wTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.04, 0.06)), p.glowMat);
    wTrim.position.set(sx * 2.48, 0.26, -1.62);
    wTrim.rotation.y = sx * 0.3;
    wTrim.rotation.z = sx * 0.18;
    parent.add(wTrim);

    // Port (amber-orange) & Starboard (cyan) navigation beacon bulbs
    const nav = new THREE.Mesh(navBulbGeo, sx < 0 ? navPortMat : navStbdMat);
    nav.position.set(sx * 2.86, 0.34, -1.64);
    parent.add(nav);

    // Twin broadside armored torpedo/point-defense casemates (detailed housings, louvers, skirts & muzzle collars)
    const casemateGeo = track(new THREE.BoxGeometry(0.24, 0.16, 0.58));
    const casemateTopGeo = track(new THREE.BoxGeometry(0.2, 0.042, 0.46));
    const casemateSkirtGeo = track(new THREE.BoxGeometry(0.28, 0.045, 0.64));
    const casemateLouvreGeo = track(new THREE.BoxGeometry(0.025, 0.032, 0.14));
    const casemateGlowGeo = track(new THREE.BoxGeometry(0.018, 0.022, 0.34));
    const barrelGeo = track(new THREE.CylinderGeometry(0.026, 0.032, 0.42, 8));
    barrelGeo.rotateZ(Math.PI * 0.5);
    const barrelCollarGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.075, 8));
    barrelCollarGeo.rotateZ(Math.PI * 0.5);
    for (const cz of [0.55, -1.35]) {
      const cm = new THREE.Mesh(casemateGeo, p.cobaltMat);
      cm.position.set(sx * 2.06, 0.22, cz);
      parent.add(cm);

      const cmTop = new THREE.Mesh(casemateTopGeo, p.gunmetalMat);
      cmTop.position.set(sx * 2.05, 0.312, cz);
      parent.add(cmTop);

      const cmSkirt = new THREE.Mesh(casemateSkirtGeo, p.armorMat);
      cmSkirt.position.set(sx * 2.06, 0.142, cz);
      parent.add(cmSkirt);

      for (const lz of [-0.14, 0.14]) {
        const lv = new THREE.Mesh(casemateLouvreGeo, p.carbonMat);
        lv.position.set(sx * 2.18, 0.255, cz + lz);
        parent.add(lv);
      }

      const cmGlow = new THREE.Mesh(casemateGlowGeo, p.glowMat);
      cmGlow.position.set(sx * 2.184, 0.195, cz);
      parent.add(cmGlow);

      for (const bzOff of [-0.08, 0.08]) {
        const br = new THREE.Mesh(barrelGeo, p.gunmetalMat);
        br.position.set(sx * 2.24, 0.25, cz + bzOff);
        parent.add(br);

        const collar = new THREE.Mesh(barrelCollarGeo, p.armorMat);
        collar.position.set(sx * 2.38, 0.25, cz + bzOff);
        parent.add(collar);
      }
    }
  }

  // =========================================================================
  // 4. Sculpted Terraced Modern Command Superstructure (Replaces Plain Boxes)
  // =========================================================================
  const makeTier = (
    pts: Array<[number, number]>,
    depth: number,
    mat: THREE.Material,
    y: number,
    zOff: number,
    bevel = 0.05,
  ) => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const g = track(
      new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      }),
    );
    g.rotateX(Math.PI * 0.5);
    const m = new THREE.Mesh(g, mat);
    m.position.set(0, y, zOff);
    parent.add(m);
    return m;
  };

  // Tier A: Swept trapezoidal citadel base deck
  makeTier(
    [
      [0, 1.32],
      [0.48, 0.85],
      [0.72, -0.15],
      [0.64, -1.18],
      [0.38, -1.48],
      [-0.38, -1.48],
      [-0.64, -1.18],
      [-0.72, -0.15],
      [-0.48, 0.85],
    ],
    0.26,
    p.armorMat,
    0.66,
    -0.82,
    0.045,
  );

  // Tier B: Sloped armored operations deck
  makeTier(
    [
      [0, 0.96],
      [0.38, 0.62],
      [0.54, -0.25],
      [0.46, -0.96],
      [-0.46, -0.96],
      [-0.54, -0.25],
      [-0.38, 0.62],
    ],
    0.24,
    p.gunmetalMat,
    0.92,
    -0.92,
    0.04,
  );

  // Tier C: Command bridge citadel crown
  makeTier(
    [
      [0, 0.68],
      [0.28, 0.38],
      [0.39, -0.28],
      [0.3, -0.68],
      [-0.3, -0.68],
      [-0.39, -0.28],
      [-0.28, 0.38],
    ],
    0.22,
    p.hullMat,
    1.15,
    -1.02,
    0.035,
  );

  // Tier D: Top command cap + sensor cupola + layered roof detail
  makeTier(
    [
      [0, 0.42],
      [0.22, 0.16],
      [0.26, -0.28],
      [-0.26, -0.28],
      [-0.22, 0.16],
    ],
    0.16,
    p.cobaltMat,
    1.34,
    -1.08,
    0.03,
  );
  const capFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.038, 0.34)), p.gunmetalMat);
  capFrame.position.set(0, 1.385, -1.16);
  parent.add(capFrame);
  for (const sx of [-1, 1]) {
    const capVent = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.024, 0.16)), p.carbonMat);
    capVent.position.set(sx * 0.14, 1.405, -1.16);
    parent.add(capVent);
    const capRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.042, 0.28)), p.armorMat);
    capRail.position.set(sx * 0.24, 1.365, -1.18);
    parent.add(capRail);
  }
  const capRearLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.022, 0.026)), p.glowMat);
  capRearLed.position.set(0, 1.32, -1.39);
  parent.add(capRearLed);

  // Sloped armored glacis ramp leading from main deck up to Tier A
  const glacis = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.14, 0.95)), p.hullMat);
  glacis.position.set(0, 0.56, 0.25);
  glacis.rotation.x = 0.36;
  parent.add(glacis);

  // Multi-deck panoramic LED cockpit / command bridge visor lighting (zero z-fighting)
  const upperVisorLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.058, 0.032)),
    cockpitLedMat,
  );
  upperVisorLed.position.set(0, 1.022, -0.302);
  parent.add(upperVisorLed);

  const upperVisorCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.56, 0.024, 0.018)),
    cockpitCoreLedMat,
  );
  upperVisorCore.position.set(0, 1.022, -0.285);
  parent.add(upperVisorCore);

  const visorGlowUpper = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.78, 0.026, 0.06)),
    dorsalLedMat,
  );
  visorGlowUpper.position.set(0, 1.095, -0.34);
  parent.add(visorGlowUpper);

  const lowerVisorLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.052, 0.032)),
    cockpitLedMat,
  );
  lowerVisorLed.position.set(0, 0.762, 0.076);
  parent.add(lowerVisorLed);

  const lowerVisorCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.022, 0.018)),
    cockpitCoreLedMat,
  );
  lowerVisorCore.position.set(0, 0.762, 0.092);
  parent.add(lowerVisorCore);

  const visorGlowLower = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.94, 0.024, 0.06)),
    dorsalLedMat,
  );
  visorGlowLower.position.set(0, 0.835, 0.035);
  parent.add(visorGlowLower);

  const fMulGeo = track(new THREE.BoxGeometry(0.024, 0.088, 0.044));
  for (const sx of [-1, 1]) {
    const mu = new THREE.Mesh(fMulGeo, p.carbonMat);
    mu.position.set(sx * 0.18, 1.022, -0.292);
    parent.add(mu);

    const ml = new THREE.Mesh(fMulGeo, p.carbonMat);
    ml.position.set(sx * 0.24, 0.762, 0.086);
    parent.add(ml);

    const upperSideLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.026, 0.042, 0.34)),
      cockpitLedMat,
    );
    upperSideLed.position.set(sx * 0.382, 1.022, -0.49);
    parent.add(upperSideLed);

    const lowerSideLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.026, 0.038, 0.44)),
      cockpitLedMat,
    );
    lowerSideLed.position.set(sx * 0.468, 0.762, -0.14);
    parent.add(lowerSideLed);
  }

  // Twin shortened dorsal comms antenna masts flanking bridge tower (lateral bridge wings removed)
  for (const sx of [-1, 1]) {
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.03, 0.42, 6)), p.gunmetalMat);
    mast.position.set(sx * 0.34, 1.292, -1.205);
    mast.rotation.x = -0.14;
    parent.add(mast);

    const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 8, 6)), p.glowMat);
    tip.position.set(sx * 0.34, 1.5, -1.234);
    parent.add(tip);

    // Lateral armored elevator spines hugging bridge flanks
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.56, 0.38)), p.carbonMat);
    spine.position.set(sx * 0.62, 0.72, -1.48);
    spine.rotation.x = -0.22;
    parent.add(spine);
  }

  // Rear sculpted armored thruster manifold bulkhead uniting the drive bays cleanly out to x = ±2.36
  const manifoldShape = new THREE.Shape();
  manifoldShape.moveTo(-2.38, -0.18);
  manifoldShape.lineTo(-2.12, -0.34);
  manifoldShape.lineTo(-1.12, -0.38);
  manifoldShape.lineTo(-0.78, -0.46);
  manifoldShape.lineTo(0.78, -0.46);
  manifoldShape.lineTo(1.12, -0.38);
  manifoldShape.lineTo(2.12, -0.34);
  manifoldShape.lineTo(2.38, -0.18);
  manifoldShape.lineTo(2.32, 0.22);
  manifoldShape.lineTo(1.92, 0.34);
  manifoldShape.lineTo(0.95, 0.38);
  manifoldShape.lineTo(-0.95, 0.38);
  manifoldShape.lineTo(-1.92, 0.34);
  manifoldShape.lineTo(-2.32, 0.22);
  manifoldShape.closePath();

  const manifoldGeo = track(
    new THREE.ExtrudeGeometry(manifoldShape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    }),
  );
  manifoldGeo.translate(0, 0, -0.31);
  const manifold = new THREE.Mesh(manifoldGeo, p.armorMat);
  manifold.position.set(0, -0.02, -2.26);
  parent.add(manifold);

  // Upper beveled manifold brow collar & recessed dark cooling channel
  const manifoldBrowGeo = track(new THREE.BoxGeometry(3.48, 0.12, 0.72));
  const manifoldRim = new THREE.Mesh(manifoldBrowGeo, p.gunmetalMat);
  manifoldRim.position.set(0, 0.32, -2.28);
  parent.add(manifoldRim);

  const manifoldCap = new THREE.Mesh(track(new THREE.BoxGeometry(2.42, 0.065, 0.54)), p.hullMat);
  manifoldCap.position.set(0, 0.39, -2.24);
  parent.add(manifoldCap);

  const manifoldGlow = new THREE.Mesh(track(new THREE.BoxGeometry(2.18, 0.036, 0.045)), p.glowMat);
  manifoldGlow.position.set(0, 0.28, -2.62);
  parent.add(manifoldGlow);

  // Vertical armored bulkhead divider ribs separating main, flank, and sponson engine bays
  const dividerGeo = track(new THREE.BoxGeometry(0.11, 0.66, 0.42));
  const divFasciaGeo = track(new THREE.BoxGeometry(0.135, 0.11, 0.16));
  const divLedGeo = track(new THREE.BoxGeometry(0.032, 0.42, 0.024));
  for (const dx of [-1.94, -1.36, -0.78, 0, 0.78, 1.36, 1.94]) {
    const div = new THREE.Mesh(dividerGeo, dx === 0 ? p.cobaltMat : p.gunmetalMat);
    div.position.set(dx, -0.02, -2.42);
    parent.add(div);

    if (dx === 0) {
      for (const fy of [-0.2, 0, 0.2]) {
        const fascia = new THREE.Mesh(divFasciaGeo, p.gunmetalMat);
        fascia.position.set(0, fy, -2.56);
        parent.add(fascia);
      }
      const divLed = new THREE.Mesh(divLedGeo, p.glowMat);
      divLed.position.set(0, -0.02, -2.638);
      parent.add(divLed);
    }
  }

  // Lateral power conduit rails feeding the outboard sponson drives
  for (const sx of [-1, 1]) {
    const sideCowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.26, 0.76)), p.gunmetalMat);
    sideCowl.position.set(sx * 2.12, -0.04, -2.02);
    parent.add(sideCowl);

    const sideBus = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.038, 0.055)), p.glowMat);
    sideBus.position.set(sx * 1.54, 0.26, -2.6);
    parent.add(sideBus);
  }

  // Dorsal stern heat-dissipation vane bank (detailed leading-edge trims, clamps & cooling crossbars)
  const vaneGeo = track(new THREE.BoxGeometry(0.052, 0.24, 0.64));
  const vaneTrimGeo = track(new THREE.BoxGeometry(0.064, 0.036, 0.56));
  const vaneClampGeo = track(new THREE.BoxGeometry(0.088, 0.085, 0.14));
  for (let vi = -3; vi <= 3; vi++) {
    const isCobalt = Math.abs(vi) === 2;
    const vx = vi * 0.22;
    const vane = new THREE.Mesh(vaneGeo, isCobalt ? p.cobaltMat : p.gunmetalMat);
    vane.position.set(vx, 0.47, -2.14);
    parent.add(vane);

    if (isCobalt) {
      const trim = new THREE.Mesh(vaneTrimGeo, p.gunmetalMat);
      trim.position.set(vx, 0.59, -2.14);
      parent.add(trim);

      for (const czOff of [-0.18, 0.18]) {
        const clamp = new THREE.Mesh(vaneClampGeo, p.armorMat);
        clamp.position.set(vx, 0.4, -2.14 + czOff);
        parent.add(clamp);
      }
    }
  }

  // =========================================================================
  // 5. Lightweight Instanced Micro-Greeble Panels & Dorsal Vent Clusters
  // =========================================================================
  const greebleGeo = track(new THREE.BoxGeometry(0.16, 0.05, 0.26));
  const greebleTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 6; i++) {
    const z = -1.6 + i * 0.72;
    const w = 0.68 - Math.max(0, i - 2) * 0.12;
    greebleTransforms.push({ x: -w, y: 0.41, z, sx: 1.1, sy: 0.9, sz: 1.2 + (i % 2) * 0.4 });
    greebleTransforms.push({ x: w, y: 0.41, z, sx: 1.1, sy: 0.9, sz: 1.2 + (i % 2) * 0.4 });
  }
  for (let i = 0; i < 5; i++) {
    const z = -1.1 + i * 0.45;
    greebleTransforms.push({ x: -1.48, y: 0.48, z, sx: 0.9, sy: 0.85, sz: 0.9 });
    greebleTransforms.push({ x: 1.48, y: 0.48, z, sx: 0.9, sy: 0.85, sz: 0.9 });
  }
  for (let i = 0; i < 4; i++) {
    const z = 1.65 + i * 0.46;
    greebleTransforms.push({ x: -0.14, y: 0.41, z, sx: 0.65, sy: 0.75, sz: 0.85 });
    greebleTransforms.push({ x: 0.14, y: 0.41, z, sx: 0.65, sy: 0.75, sz: 0.85 });
  }
  const greebleInst = new THREE.InstancedMesh(greebleGeo, p.carbonMat, greebleTransforms.length);
  const dummy = new THREE.Object3D();
  for (let gi = 0; gi < greebleTransforms.length; gi++) {
    const gt = greebleTransforms[gi];
    dummy.position.set(gt.x, gt.y, gt.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(gt.sx, gt.sy, gt.sz);
    dummy.updateMatrix();
    greebleInst.setMatrixAt(gi, dummy.matrix);
  }
  greebleInst.instanceMatrix.needsUpdate = true;
  parent.add(greebleInst);

  return { navPortMat, navStbdMat, extraMaterials, updateLedAppearance };
}
