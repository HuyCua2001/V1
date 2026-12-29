import * as THREE from 'three';

export interface CruiserHullPalette {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  gunmetalMat: THREE.Material;
  carbonMat: THREE.Material;
  cobaltMat: THREE.Material;
  crimsonMat: THREE.Material;
  canopyMat: THREE.Material;
  glowMat: THREE.Material;
}

/**
 * Upgrades the default exterior model of Ship Model 1 (Dreadnought Capital Cruiser)
 * with sculpted beveled multi-deck architecture, swept armored bridge superstructure,
 * trapezoidal broadside sponsons, flying buttresses, ventral coolant keel, prow shroud,
 * rear thruster manifold, dorsal radiator vanes, comms masts, navigation beacons,
 * and lightweight instanced micro-greeble plating.
 *
 * Preserves exact footprint compatible with main wings, heavy forward barrels,
 * dorsal/ventral auto-turrets, central reactor rings, radar dish, 8 engine mounts,
 * shock rings, and Tier II-VI evolutions.
 */
export function buildModernCruiserBaseHull(
  parent: THREE.Group,
  p: CruiserHullPalette,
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

  const makeExtruded = (
    pts: Array<[number, number]>,
    depth: number,
    mat: THREE.Material,
    y: number,
    zOff: number,
    bevel = 0.025,
    xScale = 1,
    xOff = 0,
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
    m.position.set(xOff, y, zOff);
    m.scale.x = xScale;
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 1. Sculpted Stepped Ventral Keel Spine & Coolant Conduits
  // =========================================================================
  makeExtruded(
    [
      [0, 1.56],
      [0.2, 0.92],
      [0.34, -0.18],
      [0.28, -1.06],
      [0, -1.24],
      [-0.28, -1.06],
      [-0.34, -0.18],
      [-0.2, 0.92],
    ],
    0.16,
    p.carbonMat,
    -0.08,
    0,
    0.025,
  );

  makeExtruded(
    [
      [0, 1.44],
      [0.14, 0.65],
      [0.19, -0.78],
      [0.09, -1.18],
      [-0.09, -1.18],
      [-0.19, -0.78],
      [-0.14, 0.65],
    ],
    0.12,
    p.armorMat,
    -0.21,
    0.02,
    0.02,
  );

  // Ventral diagonal stabilizer fin
  const vFinShape = new THREE.Shape();
  vFinShape.moveTo(0, 0);
  vFinShape.lineTo(0.32, -0.06);
  vFinShape.lineTo(0.14, -0.58);
  vFinShape.lineTo(0, -0.66);
  vFinShape.closePath();
  const vFinGeo = track(
    new THREE.ExtrudeGeometry(vFinShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 1,
    }),
  );
  vFinGeo.rotateX(Math.PI * 0.5);

  const pipeGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 1.72, 8));
  pipeGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-1, 1]) {
    const vFin = new THREE.Mesh(vFinGeo, p.gunmetalMat);
    vFin.position.set(sx * 0.14, -0.22, -0.45);
    vFin.scale.x = sx;
    vFin.rotation.z = -sx * 0.58;
    parent.add(vFin);

    const pipe = new THREE.Mesh(pipeGeo, p.glowMat);
    pipe.position.set(sx * 0.24, -0.18, -0.12);
    parent.add(pipe);
  }

  // =========================================================================
  // 2. Sculpted Swept Dorsal Deck Armor & Prow Intake Cowls
  // =========================================================================
  makeExtruded(
    [
      [0, 1.56],
      [0.2, 0.85],
      [0.42, 0.18],
      [0.48, -0.78],
      [0.28, -1.08],
      [-0.28, -1.08],
      [-0.48, -0.78],
      [-0.42, 0.18],
      [-0.2, 0.85],
    ],
    0.065,
    p.armorMat,
    0.155,
    0,
    0.02,
  );

  // Dedicated crisp HDR LED materials matching Space Station emissive punch (no shadow dimming, no z-fighting)
  const dorsalLedMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    toneMapped: false,
  });
  const cockpitLedMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    toneMapped: false,
  });
  const cockpitWarmLedMat = new THREE.MeshBasicMaterial({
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
    cockpitWarmLedMat.color.copy(_ledBaseCol).lerp(_ledWhite, 0.48).multiplyScalar(1.68 * scale);
  };
  updateLedAppearance('#38bdf8', 1.25);
  const extraMaterials: THREE.Material[] = [dorsalLedMat, cockpitLedMat, cockpitWarmLedMat];

  // Twin raised dorsal plasma conduit rails & crisp LED strips (zero overlap with deck top y=0.175)
  const conduitHousingGeo = track(new THREE.BoxGeometry(0.056, 0.018, 1.52));
  const conduitGeo = track(new THREE.BoxGeometry(0.034, 0.014, 1.46));
  const conduitCapGeo = track(new THREE.BoxGeometry(0.044, 0.018, 0.055));
  for (const sx of [-1, 1]) {
    // Dark beveled channel housing sitting cleanly above deck (0.176..0.194)
    const housing = new THREE.Mesh(conduitHousingGeo, p.carbonMat);
    housing.position.set(sx * 0.13, 0.185, 0.62);
    parent.add(housing);

    // Bright LED light bar sitting cleanly above housing (0.196..0.210)
    const cond = new THREE.Mesh(conduitGeo, dorsalLedMat);
    cond.position.set(sx * 0.13, 0.203, 0.62);
    parent.add(cond);

    // Segmented end & mid retention clamps flanking cleanly without obscuring LED
    for (const cz of [-0.11, 1.35]) {
      const cap = new THREE.Mesh(conduitCapGeo, p.gunmetalMat);
      cap.position.set(sx * 0.13, 0.195, cz);
      parent.add(cap);
    }

    // Prow armored cheek strakes & stabilizer blades
    makeExtruded(
      [
        [0, 1.38],
        [0.14, 0.62],
        [0.22, -0.22],
        [0.1, -0.42],
        [0, -0.28],
      ],
      0.06,
      p.gunmetalMat,
      0.13,
      0.18,
      0.015,
      sx,
      sx * 0.26,
    );

    // Forward prow intake blades flanking lens
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.09, 0.68)), p.hullMat);
    blade.position.set(sx * 0.22, 0.06, 1.34);
    blade.rotation.y = -sx * 0.18;
    parent.add(blade);

    const bladeGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.02, 0.56)), dorsalLedMat);
    bladeGlow.position.set(sx * 0.22, 0.116, 1.35);
    bladeGlow.rotation.y = -sx * 0.18;
    parent.add(bladeGlow);
  }

  // Forward transverse rib arches kept cleanly below dorsal LED rail height (top y=0.190)
  const ribArchGeo = track(new THREE.BoxGeometry(0.68, 0.024, 0.075));
  for (const [rz, rsx] of [
    [0.82, 0.68],
    [0.34, 0.96],
    [-0.14, 1.12],
  ] as Array<[number, number]>) {
    const r = new THREE.Mesh(ribArchGeo, p.gunmetalMat);
    r.position.set(0, 0.178, rz);
    r.scale.x = rsx;
    parent.add(r);
  }

  // =========================================================================
  // 3. Sculpted Trapezoidal Broadside Armor Sponsons & Wing-Root Buttresses
  // =========================================================================
  const navPortMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const navStbdMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const navBulbGeo = track(new THREE.SphereGeometry(0.036, 10, 8));
  const louvreGeo = track(new THREE.BoxGeometry(0.14, 0.022, 0.045));
  const buttressGeo = track(new THREE.BoxGeometry(0.28, 0.075, 0.11));

  for (const sx of [-1, 1]) {
    makeExtruded(
      [
        [0, 0.68],
        [0.2, 0.44],
        [0.28, -0.06],
        [0.26, -0.68],
        [0.14, -0.94],
        [0, -0.98],
        [-0.1, -0.75],
        [-0.1, 0.48],
      ],
      0.16,
      p.armorMat,
      0.08,
      0.04,
      0.022,
      sx,
      sx * 0.56,
    );

    // Upper armored shoulder cap over sponson
    makeExtruded(
      [
        [0, 0.46],
        [0.15, 0.24],
        [0.18, -0.45],
        [0.08, -0.68],
        [-0.08, -0.58],
        [-0.08, 0.28],
      ],
      0.075,
      p.hullMat,
      0.165,
      0.02,
      0.015,
      sx,
      sx * 0.54,
    );

    // Broadside recessed luminous runway / coolant strip
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.024, 0.78)), p.glowMat);
    strip.position.set(sx * 0.85, 0.01, -0.14);
    parent.add(strip);

    const railTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.12, 0.94)), p.gunmetalMat);
    railTrim.position.set(sx * 0.83, -0.01, -0.16);
    railTrim.rotation.z = sx * 0.24;
    parent.add(railTrim);

    // Structural flying buttresses tying main hull to sponsons
    for (let bi = 0; bi < 3; bi++) {
      const bz = -0.58 + bi * 0.42;
      const bt = new THREE.Mesh(buttressGeo, bi === 1 ? p.cobaltMat : p.gunmetalMat);
      bt.position.set(sx * 0.46, 0.09, bz);
      bt.rotation.z = -sx * 0.22;
      parent.add(bt);
    }

    // Sponson cooling louvre vents
    for (let li = 0; li < 4; li++) {
      const lv = new THREE.Mesh(louvreGeo, p.carbonMat);
      lv.position.set(sx * 0.6, 0.185, -0.26 - li * 0.12);
      lv.rotation.x = 0.28;
      parent.add(lv);
    }

    // Wing-root navigation beacon
    const nav = new THREE.Mesh(navBulbGeo, sx < 0 ? navPortMat : navStbdMat);
    nav.position.set(sx * 0.94, 0.06, -0.52);
    parent.add(nav);
  }

  // =========================================================================
  // 4. Sculpted Multi-Deck Modern Command Bridge Superstructure
  // =========================================================================
  // Base deck
  makeExtruded(
    [
      [0, 0.62],
      [0.24, 0.36],
      [0.34, -0.14],
      [0.28, -0.58],
      [-0.28, -0.58],
      [-0.34, -0.14],
      [-0.24, 0.36],
    ],
    0.11,
    p.armorMat,
    0.26,
    -0.44,
    0.02,
  );

  // Mid operations deck
  makeExtruded(
    [
      [0, 0.46],
      [0.18, 0.24],
      [0.25, -0.16],
      [0.2, -0.44],
      [-0.2, -0.44],
      [-0.25, -0.16],
      [-0.18, 0.24],
    ],
    0.1,
    p.gunmetalMat,
    0.38,
    -0.48,
    0.018,
  );

  // Upper command crown
  makeExtruded(
    [
      [0, 0.32],
      [0.14, 0.14],
      [0.18, -0.16],
      [0.14, -0.34],
      [-0.14, -0.34],
      [-0.18, -0.16],
      [-0.14, 0.14],
    ],
    0.09,
    p.hullMat,
    0.48,
    -0.52,
    0.015,
  );

  // Sloped armored forward glacis ramp
  const glacis = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.06, 0.42)), p.hullMat);
  glacis.position.set(0, 0.23, -0.02);
  glacis.rotation.x = 0.38;
  parent.add(glacis);

  // Illuminated Panoramic LED Cockpit / Command Bridge Visor Assembly
  const visorFrontLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.036, 0.018)),
    cockpitLedMat,
  );
  visorFrontLed.position.set(0, 0.454, -0.224);
  parent.add(visorFrontLed);

  const visorCoreLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.26, 0.016, 0.012)),
    cockpitWarmLedMat,
  );
  visorCoreLed.position.set(0, 0.454, -0.214);
  parent.add(visorCoreLed);

  const visorBrowLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 0.014, 0.032)),
    dorsalLedMat,
  );
  visorBrowLed.position.set(0, 0.506, -0.285);
  parent.add(visorBrowLed);

  const visorSillLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.34, 0.012, 0.024)),
    cockpitLedMat,
  );
  visorSillLed.position.set(0, 0.415, -0.226);
  parent.add(visorSillLed);

  // Subtle armored window mullions + angled side cockpit wrap LEDs
  const mullionGeo = track(new THREE.BoxGeometry(0.012, 0.048, 0.026));
  for (const sx of [-1, 1]) {
    const mul = new THREE.Mesh(mullionGeo, p.carbonMat);
    mul.position.set(sx * 0.085, 0.454, -0.218);
    parent.add(mul);

    const sidePane = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, 0.028, 0.19)),
      cockpitLedMat,
    );
    sidePane.position.set(sx * 0.176, 0.454, -0.34);
    parent.add(sidePane);

    const sideCheekLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, 0.016, 0.24)),
      dorsalLedMat,
    );
    sideCheekLed.position.set(sx * 0.268, 0.37, -0.45);
    parent.add(sideCheekLed);
  }

  // Twin shortened dorsal comms masts on bridge tower (lateral bridge wings removed)
  for (const sx of [-1, 1]) {
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.015, 0.18, 6)), p.gunmetalMat);
    mast.position.set(sx * 0.17, 0.562, -0.581);
    mast.rotation.x = -0.16;
    parent.add(mast);

    const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 8, 6)), p.glowMat);
    tip.position.set(sx * 0.17, 0.65, -0.595);
    parent.add(tip);

    // Rear angled armored spine strut
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.26, 0.2)), p.carbonMat);
    spine.position.set(sx * 0.24, 0.3, -0.78);
    spine.rotation.x = -0.24;
    parent.add(spine);
  }

  // Rear armored thruster manifold uniting the 8 engine cowlings
  const manifold = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.22, 0.26)), p.armorMat);
  manifold.position.set(0, 0.01, -1.08);
  parent.add(manifold);

  const manifoldCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.06, 0.3)), p.gunmetalMat);
  manifoldCap.position.set(0, 0.135, -1.06);
  parent.add(manifoldCap);

  const manifoldGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.022, 0.032)), p.glowMat);
  manifoldGlow.position.set(0, 0.11, -1.21);
  parent.add(manifoldGlow);

  // Dorsal stern heat-dissipation vane bank
  const vaneGeo = track(new THREE.BoxGeometry(0.024, 0.14, 0.34));
  for (let vi = -2; vi <= 2; vi++) {
    const vane = new THREE.Mesh(vaneGeo, Math.abs(vi) === 1 ? p.crimsonMat : p.gunmetalMat);
    vane.position.set(vi * 0.11, 0.21, -0.94);
    parent.add(vane);
  }

  // =========================================================================
  // 5. Lightweight Instanced Micro-Greeble Armor Plating
  // =========================================================================
  const gGeo = track(new THREE.BoxGeometry(0.075, 0.022, 0.12));
  const gList: Array<{ x: number; y: number; z: number; sx: number; sz: number }> = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.78 + i * 0.34;
    const x = 0.32 - Math.max(0, i - 2) * 0.06;
    gList.push({ x: -x, y: 0.175, z, sx: 1.0, sz: 1.1 });
    gList.push({ x: x, y: 0.175, z, sx: 1.0, sz: 1.1 });
  }
  for (let i = 0; i < 3; i++) {
    const z = 0.65 + i * 0.22;
    gList.push({ x: -0.048, y: 0.184, z, sx: 0.48, sz: 0.85 });
    gList.push({ x: 0.048, y: 0.184, z, sx: 0.48, sz: 0.85 });
  }
  const gInst = new THREE.InstancedMesh(gGeo, p.carbonMat, gList.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < gList.length; i++) {
    const it = gList[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(it.sx, 1, it.sz);
    dummy.updateMatrix();
    gInst.setMatrixAt(i, dummy.matrix);
  }
  gInst.instanceMatrix.needsUpdate = true;
  parent.add(gInst);

  return { navPortMat, navStbdMat, extraMaterials, updateLedAppearance };
}
