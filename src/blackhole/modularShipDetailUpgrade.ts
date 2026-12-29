import * as THREE from 'three';

export interface ModularShipDetailSockets {
  wing: { x: number; y: number; z: number; scale: number };
  tail: { y: number; z: number; scale: number };
  engine: { y: number; z: number; spreadX: number; scale: number };
  bridge: { y: number; z: number; scale: number };
  prow: { y: number; z: number };
  shoulder: { x: number; y: number; z: number; scale: number };
  hasHangar: boolean;
}

export interface ModularShipDetailMats {
  hull: THREE.Material;
  armor: THREE.Material;
  trim: THREE.Material;
  glow: THREE.Material;
  canopy: THREE.Material;
}

/**
 * Adds high-detail modern sci-fi capital-ship structural greebles and architectural
 * refinements onto every modular Cruiser & Fortress preset and custom assembly:
 * beveled dorsal armor spine, glowing axial energy conduits, prow intake shrouds,
 * bridge sensor wings, dual comms masts, armored docking cleats, rear heat-sink
 * radiator banks, conduit pipes, flying buttresses, thruster manifold housing,
 * navigation beacons, and expanded instanced micro-plating.
 */
export function attachModularCapitalShipDetails(
  parent: THREE.Group,
  sockets: ModularShipDetailSockets,
  mats: ModularShipDetailMats,
  isFortress: boolean,
  registerGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  registerMat: <T extends THREE.Material>(m: T) => T,
): { updateLedAppearance: (hex: string, brightness?: number) => void } {
  const b = sockets.bridge;
  const e = sockets.engine;
  const s = sockets.shoulder;
  const p = sockets.prow;
  const w = sockets.wing;
  const dScale = isFortress ? 1.12 : 1.0;

  // 1. Sculpted beveled dorsal spine plate running between bridge and prow
  const spineLen = Math.max(0.55, p.z - b.z - 0.18);
  const spineZ = (p.z + b.z) * 0.5;
  const spineShape = new THREE.Shape();
  const sw = (isFortress ? 0.24 : 0.18) * dScale;
  spineShape.moveTo(0, spineLen * 0.52);
  spineShape.lineTo(sw * 0.65, spineLen * 0.26);
  spineShape.lineTo(sw, -spineLen * 0.18);
  spineShape.lineTo(sw * 0.85, -spineLen * 0.52);
  spineShape.lineTo(-sw * 0.85, -spineLen * 0.52);
  spineShape.lineTo(-sw, -spineLen * 0.18);
  spineShape.lineTo(-sw * 0.65, spineLen * 0.26);
  spineShape.closePath();

  const spineGeo = registerGeo(
    new THREE.ExtrudeGeometry(spineShape, {
      depth: 0.045 * dScale,
      bevelEnabled: true,
      bevelThickness: 0.015 * dScale,
      bevelSize: 0.015 * dScale,
      bevelSegments: 1,
    }),
  );
  spineGeo.rotateX(Math.PI * 0.5);
  const spineBaseY = Math.max(b.y - 0.04, 0.14);
  const spineTopY = spineBaseY + 0.015 * dScale;
  const spineMesh = new THREE.Mesh(spineGeo, mats.armor);
  spineMesh.position.set(0, spineBaseY, spineZ);
  parent.add(spineMesh);

  const modLedMat = registerMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      toneMapped: false,
    }),
  );
  const _modLedBase = new THREE.Color();
  const _modLedWhite = new THREE.Color(0xffffff);
  const updateLedAppearance = (hex: string, brightness = 1.25) => {
    const scale = THREE.MathUtils.clamp(brightness, 0.35, 2.5);
    _modLedBase.set(hex || '#38bdf8');
    modLedMat.color.copy(_modLedBase).lerp(_modLedWhite, 0.1).multiplyScalar(1.48 * scale);
  };
  updateLedAppearance('#38bdf8', 1.25);

  // Twin raised axial LED power conduits on dark housing rails (zero z-fighting)
  const housingGeo = registerGeo(new THREE.BoxGeometry(0.046 * dScale, 0.018 * dScale, spineLen * 0.88));
  const condGeo = registerGeo(new THREE.BoxGeometry(0.022 * dScale, 0.014 * dScale, spineLen * 0.84));
  const ribGeo = registerGeo(new THREE.BoxGeometry(sw * 2.18, 0.022 * dScale, 0.065 * dScale));
  const boltGeo = registerGeo(new THREE.BoxGeometry(0.028 * dScale, 0.028 * dScale, 0.028 * dScale));
  for (const sx of [-1, 1]) {
    const housing = new THREE.Mesh(housingGeo, mats.trim);
    housing.position.set(sx * sw * 0.42, spineTopY + 0.009 * dScale, spineZ);
    parent.add(housing);

    const cond = new THREE.Mesh(condGeo, modLedMat);
    cond.position.set(sx * sw * 0.42, spineTopY + 0.025 * dScale, spineZ);
    parent.add(cond);
  }
  for (let ri = 0; ri < 4; ri++) {
    const rz = spineZ - spineLen * 0.33 + ri * (spineLen * 0.22);
    const rib = new THREE.Mesh(ribGeo, mats.trim);
    rib.position.set(0, spineTopY + 0.005 * dScale, rz);
    rib.scale.x = 1.0 - ri * 0.12;
    parent.add(rib);

    for (const sx of [-1, 1]) {
      const bolt = new THREE.Mesh(boltGeo, mats.hull);
      bolt.position.set(sx * sw * 0.92 * rib.scale.x, spineTopY + 0.012 * dScale, rz);
      parent.add(bolt);
    }
  }

  // Forward panoramic cockpit/bridge LED strip & brow accent
  const bLedFront = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.32 * b.scale, 0.026 * b.scale, 0.022 * b.scale)),
    modLedMat,
  );
  bLedFront.position.set(0, b.y + 0.2 * b.scale, b.z + 0.21 * b.scale);
  parent.add(bLedFront);

  const bLedBrow = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.36 * b.scale, 0.014 * b.scale, 0.028 * b.scale)),
    modLedMat,
  );
  bLedBrow.position.set(0, b.y + 0.255 * b.scale, b.z + 0.19 * b.scale);
  parent.add(bLedBrow);

  // 2. Forward prow armor splitter shroud blades, bow sensor fangs & glowing intake rails
  const prowBladeGeo = registerGeo(new THREE.BoxGeometry(0.058 * dScale, 0.088 * dScale, 0.62 * dScale));
  const prowGlowGeo = registerGeo(new THREE.BoxGeometry(0.02 * dScale, 0.022 * dScale, 0.48 * dScale));
  const prowClampGeo = registerGeo(new THREE.BoxGeometry(0.09 * dScale, 0.036 * dScale, 0.085 * dScale));
  const sensorNeedleGeo = registerGeo(new THREE.CylinderGeometry(0.006 * dScale, 0.012 * dScale, 0.28 * dScale, 6));
  sensorNeedleGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-1, 1]) {
    const pb = new THREE.Mesh(prowBladeGeo, mats.hull);
    pb.position.set(sx * 0.22 * dScale, p.y + 0.02, p.z - 0.26);
    pb.rotation.y = -sx * 0.16;
    parent.add(pb);

    const pg = new THREE.Mesh(prowGlowGeo, modLedMat);
    pg.position.set(sx * 0.23 * dScale, p.y + 0.072, p.z - 0.26);
    pg.rotation.y = -sx * 0.16;
    parent.add(pg);

    for (const cz of [-0.46, -0.14]) {
      const clamp = new THREE.Mesh(prowClampGeo, mats.trim);
      clamp.position.set(sx * 0.22 * dScale, p.y + 0.016, p.z + cz);
      clamp.rotation.y = -sx * 0.16;
      parent.add(clamp);
    }

    const needle = new THREE.Mesh(sensorNeedleGeo, mats.trim);
    needle.position.set(sx * 0.11 * dScale, p.y + 0.04, p.z + 0.06);
    parent.add(needle);
  }

  // 3. Bridge lateral sensor wings, dual dorsal comms masts, armored radar dish & sloped glacis
  const bs = b.scale;
  const sWingGeo = registerGeo(new THREE.BoxGeometry(0.32 * bs, 0.038 * bs, 0.18 * bs));
  const sWingCapGeo = registerGeo(new THREE.BoxGeometry(0.09 * bs, 0.062 * bs, 0.22 * bs));
  const sWingGlowGeo = registerGeo(new THREE.BoxGeometry(0.24 * bs, 0.016 * bs, 0.028 * bs));
  const mastGeo = registerGeo(new THREE.CylinderGeometry(0.008 * bs, 0.016 * bs, 0.4 * bs, 6));
  const mastCrossGeo = registerGeo(new THREE.BoxGeometry(0.09 * bs, 0.012 * bs, 0.016 * bs));
  const tipGeo = registerGeo(new THREE.SphereGeometry(0.017 * bs, 8, 6));
  for (const sx of [-1, 1]) {
    const sWing = new THREE.Mesh(sWingGeo, mats.hull);
    sWing.position.set(sx * 0.27 * bs, b.y + 0.26 * bs, b.z - 0.04 * bs);
    sWing.rotation.y = -sx * 0.22;
    sWing.rotation.z = sx * 0.06;
    parent.add(sWing);

    const sCap = new THREE.Mesh(sWingCapGeo, mats.trim);
    sCap.position.set(sx * 0.42 * bs, b.y + 0.255 * bs, b.z - 0.08 * bs);
    sCap.rotation.y = -sx * 0.22;
    parent.add(sCap);

    const sg = new THREE.Mesh(sWingGlowGeo, mats.glow);
    sg.position.set(sx * 0.27 * bs, b.y + 0.274 * bs, b.z + 0.04 * bs);
    sg.rotation.y = -sx * 0.22;
    parent.add(sg);

    const mast = new THREE.Mesh(mastGeo, mats.trim);
    mast.position.set(sx * 0.135 * bs, b.y + 0.46 * bs, b.z - 0.16 * bs);
    mast.rotation.x = -0.15;
    parent.add(mast);

    const cross = new THREE.Mesh(mastCrossGeo, mats.trim);
    cross.position.set(sx * 0.135 * bs, b.y + 0.54 * bs, b.z - 0.175 * bs);
    parent.add(cross);

    const tip = new THREE.Mesh(tipGeo, mats.glow);
    tip.position.set(sx * 0.135 * bs, b.y + 0.66 * bs, b.z - 0.195 * bs);
    parent.add(tip);
  }

  // Dorsal armored radar bar atop bridge
  const radarBar = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.28 * bs, 0.032 * bs, 0.055 * bs)),
    mats.trim,
  );
  radarBar.position.set(0, b.y + 0.42 * bs, b.z - 0.08 * bs);
  const radarCore = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(0.035 * bs, 0.05 * bs, 0.07 * bs, 8)),
    mats.armor,
  );
  radarCore.position.set(0, b.y + 0.375 * bs, b.z - 0.08 * bs);
  parent.add(radarCore, radarBar);

  // Forward sloped armored bridge glacis plate with recessed ribs
  const glacis = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(0.36 * bs, 0.048 * bs, 0.32 * bs)),
    mats.hull,
  );
  glacis.position.set(0, b.y + 0.06 * bs, b.z + 0.28 * bs);
  glacis.rotation.x = 0.42;
  parent.add(glacis);

  // 4. Dorsal heat-sink radiator bay behind bridge linking to rear engine manifold
  const sinkLen = Math.max(0.28, Math.abs(b.z - e.z) - 0.38);
  const sinkZ = (b.z + e.z) * 0.5;
  const sinkPipeGeo = registerGeo(new THREE.CylinderGeometry(0.018 * dScale, 0.018 * dScale, sinkLen, 8));
  sinkPipeGeo.rotateX(Math.PI * 0.5);
  const sinkFinGeo = registerGeo(new THREE.BoxGeometry(0.09 * dScale, 0.052 * dScale, 0.022 * dScale));
  for (const sx of [-1, 1]) {
    const pipe = new THREE.Mesh(sinkPipeGeo, mats.trim);
    pipe.position.set(sx * 0.14 * dScale, Math.max(e.y + 0.11, b.y * 0.56), sinkZ);
    parent.add(pipe);

    const pipeCollarCount = 4;
    for (let ci = 0; ci < pipeCollarCount; ci++) {
      const cz = sinkZ - sinkLen * 0.36 + ci * (sinkLen * 0.24);
      const fin = new THREE.Mesh(sinkFinGeo, mats.armor);
      fin.position.set(sx * 0.14 * dScale, Math.max(e.y + 0.11, b.y * 0.56), cz);
      parent.add(fin);
    }
  }

  // 5. Diagonal structural flying buttresses, broadside radiator louvres & docking cleats
  const buttressGeo = registerGeo(new THREE.BoxGeometry(0.26 * dScale, 0.058 * dScale, 0.088 * dScale));
  const louvreGeo = registerGeo(new THREE.BoxGeometry(0.18 * dScale, 0.024 * dScale, 0.044 * dScale));
  const cleatGeo = registerGeo(new THREE.BoxGeometry(0.11 * dScale, 0.09 * dScale, 0.14 * dScale));
  const navPortMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const navStbdMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const navBulbGeo = registerGeo(new THREE.SphereGeometry(0.032 * dScale, 8, 6));

  for (const sx of [-1, 1]) {
    for (let bi = 0; bi < 4; bi++) {
      const bz = s.z - 0.44 + bi * 0.3;
      const bt = new THREE.Mesh(buttressGeo, bi % 2 === 1 ? mats.armor : mats.trim);
      bt.position.set(sx * Math.max(0.34, s.x * 0.92), s.y - 0.02, bz);
      bt.rotation.z = -sx * 0.2;
      parent.add(bt);
    }

    for (let li = 0; li < 5; li++) {
      const lv = new THREE.Mesh(louvreGeo, mats.armor);
      lv.position.set(sx * Math.max(0.36, s.x * 1.02), s.y + 0.06, e.z + 0.62 - li * 0.1);
      lv.rotation.x = 0.28;
      parent.add(lv);
    }

    // Armored flank docking/anchor cleats
    for (const cz of [s.z + 0.46, s.z - 0.46]) {
      const cleat = new THREE.Mesh(cleatGeo, mats.trim);
      cleat.position.set(sx * Math.max(0.4, s.x * 1.05), s.y + 0.02, cz);
      parent.add(cleat);
    }

    // Lateral navigation strobe bulb
    const nav = new THREE.Mesh(navBulbGeo, sx < 0 ? navPortMat : navStbdMat);
    nav.position.set(sx * (w.x + 0.18 * dScale), w.y + 0.06, w.z - 0.22);
    parent.add(nav);

    // Side armored deflection skirt rail with glow inset strip
    const rail = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.052 * dScale, 0.092 * dScale, 0.82 * dScale)),
      mats.trim,
    );
    rail.position.set(sx * Math.max(0.42, s.x * 1.08), s.y - 0.06, s.z);
    rail.rotation.z = sx * 0.22;
    parent.add(rail);

    const railLed = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.018 * dScale, 0.02 * dScale, 0.66 * dScale)),
      modLedMat,
    );
    railLed.position.set(sx * (Math.max(0.42, s.x * 1.08) + 0.028 * dScale), s.y - 0.04, s.z);
    railLed.rotation.z = sx * 0.22;
    parent.add(railLed);
  }

  // 6. Rear armored thruster manifold bridge & stern heat-dissipation vane bank
  const manW = Math.max(0.92, e.spreadX * 2.3);
  const man = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(manW, 0.17 * dScale, 0.24 * dScale)),
    mats.armor,
  );
  man.position.set(0, e.y + 0.01, e.z + 0.14);
  parent.add(man);

  const manTrim = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(manW * 0.76, 0.052 * dScale, 0.28 * dScale)),
    mats.trim,
  );
  manTrim.position.set(0, e.y + 0.105 * dScale, e.z + 0.12);
  parent.add(manTrim);

  const manGlow = new THREE.Mesh(
    registerGeo(new THREE.BoxGeometry(manW * 0.66, 0.02 * dScale, 0.028 * dScale)),
    mats.glow,
  );
  manGlow.position.set(0, e.y + 0.08 * dScale, e.z + 0.01);
  parent.add(manGlow);

  const vaneGeo = registerGeo(new THREE.BoxGeometry(0.024 * dScale, 0.125 * dScale, 0.32 * dScale));
  const vaneCapGeo = registerGeo(new THREE.BoxGeometry(0.036 * dScale, 0.024 * dScale, 0.22 * dScale));
  const vaneCount = isFortress ? 7 : 5;
  for (let vi = 0; vi < vaneCount; vi++) {
    const off = (vi - (vaneCount - 1) * 0.5) * 0.095 * dScale;
    const vane = new THREE.Mesh(vaneGeo, mats.trim);
    vane.position.set(off, e.y + 0.16 * dScale, e.z + 0.24);
    parent.add(vane);

    const vCap = new THREE.Mesh(vaneCapGeo, mats.armor);
    vCap.position.set(off, e.y + 0.228 * dScale, e.z + 0.22);
    parent.add(vCap);
  }

  // 7. Expanded instanced micro-greeble armor plating cluster (dorsal, flank, foredeck, stern)
  const gGeo = registerGeo(new THREE.BoxGeometry(0.072 * dScale, 0.022 * dScale, 0.115 * dScale));
  const pts: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 6; i++) {
    const gz = e.z + 0.28 + i * 0.3;
    const gx = Math.max(0.22, s.x * 0.8 - i * 0.035);
    const sc = i % 2 === 0 ? 1.1 : 0.82;
    pts.push({ x: -gx, y: Math.max(s.y + 0.055, 0.135), z: gz, sx: sc, sy: 1 + (i % 3) * 0.3, sz: sc * 1.15 });
    pts.push({ x: gx, y: Math.max(s.y + 0.055, 0.135), z: gz, sx: sc, sy: 1 + (i % 3) * 0.3, sz: sc * 1.15 });
  }
  for (let i = 0; i < 5; i++) {
    const gz = b.z + 0.3 + i * 0.22;
    const gx = 0.09 * dScale + (i % 2) * 0.045 * dScale;
    pts.push({ x: -gx, y: Math.max(b.y - 0.01, 0.17), z: gz, sx: 0.78, sy: 1.0, sz: 0.92 });
    pts.push({ x: gx, y: Math.max(b.y - 0.01, 0.17), z: gz, sx: 0.78, sy: 1.0, sz: 0.92 });
  }
  // Rear shoulder armor hatches
  for (let i = 0; i < 3; i++) {
    const gz = e.z + 0.26 + i * 0.16;
    pts.push({ x: -Math.max(0.28, e.spreadX * 0.7), y: e.y + 0.125 * dScale, z: gz, sx: 1.25, sy: 1.15, sz: 0.72 });
    pts.push({ x: Math.max(0.28, e.spreadX * 0.7), y: e.y + 0.125 * dScale, z: gz, sx: 1.25, sy: 1.15, sz: 0.72 });
  }
  const inst = new THREE.InstancedMesh(gGeo, mats.armor, pts.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pts.length; i++) {
    dummy.position.set(pts[i].x, pts[i].y, pts[i].z);
    dummy.scale.set(pts[i].sx, pts[i].sy, pts[i].sz);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);

  return { updateLedAppearance };
}
