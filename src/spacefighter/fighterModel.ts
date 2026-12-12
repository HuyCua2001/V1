import * as THREE from 'three';
import type { FighterPBRTextures } from './fighterTextures';
import { createEnergyShieldShaderMaterial } from './fighterShaders';
import { createWarshipPBRPalette, type WarshipPBRPalette } from './shipVisualTiers';

export interface SpaceFighterRig {
  root: THREE.Group;
  exteriorGroup: THREE.Group;
  cockpitGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.ShaderMaterial;
  leftAileron: THREE.Mesh;
  rightAileron: THREE.Mesh;
  leftRudder: THREE.Mesh;
  rightRudder: THREE.Mesh;
  leftNozzle: THREE.Group;
  rightNozzle: THREE.Group;
  mainPlumeL: THREE.Mesh;
  mainPlumeR: THREE.Mesh;
  mainCoreL: THREE.Mesh;
  mainCoreR: THREE.Mesh;
  rcsLeft: THREE.Mesh;
  rcsRight: THREE.Mesh;
  rcsUp: THREE.Mesh;
  rcsDown: THREE.Mesh;
  rcsBrakeL: THREE.Mesh;
  rcsBrakeR: THREE.Mesh;
  navPortMat: THREE.MeshBasicMaterial;
  navStbdMat: THREE.MeshBasicMaterial;
  strobeMat: THREE.MeshBasicMaterial;
  afterburnerMat: THREE.MeshBasicMaterial;
  cockpitHoloMat: THREE.MeshBasicMaterial;
  tierGroups: THREE.Group[]; // [0..4] unlock at Lv 6, 11, 16, 21, 26
  overlordExtraGroups: THREE.Group[]; // progressive sub-modules for Lv 31, 36+
  spinHalos: THREE.Object3D[];
  palette: WarshipPBRPalette;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

/**
 * Builds the Ultra-Realistic Next-Gen Space Fighter (inspired by stealth swept-wing aerospace combat craft)
 * with 6 full 5-level visual evolution generations (Lv 1-5 Basic -> Lv 26-30+ Cosmic Overlord).
 */
export function buildSpaceFighterRig(
  textures: FighterPBRTextures,
  isSoftwareGl: boolean,
): SpaceFighterRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  const exteriorGroup = new THREE.Group();
  const cockpitGroup = new THREE.Group();
  cockpitGroup.visible = false;
  root.add(exteriorGroup);
  root.add(cockpitGroup);

  const palette = createWarshipPBRPalette(textures, isSoftwareGl);
  const {
    titaniumSilverMat,
    obsidianArmorMat,
    gunmetalMat,
    carbonCompositeMat,
    electricBlueMat,
    plasmaCyanMat,
    warningOrangeMat,
    canopyGlassMat,
    thrusterCoreMat,
  } = palette;

  const afterburnerMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plumeCoreMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const rcsMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const navPortMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const navStbdMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const cockpitHoloMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  materials.push(
    ...palette.allMaterials,
    afterburnerMat,
    plumeCoreMat,
    rcsMat,
    navPortMat,
    navStbdMat,
    strobeMat,
    cockpitHoloMat,
  );

  // =========================================================================
  // GENERATION 1 (Lv 1–5): BASIC CLASS — Sleek Aerodynamic Stealth Hull
  // =========================================================================
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 2.48);
  hullShape.lineTo(0.22, 1.48);
  hullShape.lineTo(0.46, 0.25);
  hullShape.lineTo(0.62, -1.12);
  hullShape.lineTo(0.42, -1.72);
  hullShape.lineTo(-0.42, -1.72);
  hullShape.lineTo(-0.62, -1.12);
  hullShape.lineTo(-0.46, 0.25);
  hullShape.lineTo(-0.22, 1.48);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI * 0.5);
  hullGeo.translate(0, 0.15, 0);
  hullGeo.computeVertexNormals();
  geometries.push(hullGeo);

  const hullMesh = new THREE.Mesh(hullGeo, titaniumSilverMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  exteriorGroup.add(hullMesh);

  // Obsidian Dorsal Armor Spine & Nose Probe
  const spineShape = new THREE.Shape();
  spineShape.moveTo(0, 1.72);
  spineShape.lineTo(0.18, 0.65);
  spineShape.lineTo(0.24, -1.45);
  spineShape.lineTo(-0.24, -1.45);
  spineShape.lineTo(-0.18, 0.65);
  spineShape.closePath();
  const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  spineGeo.rotateX(Math.PI * 0.5);
  spineGeo.translate(0, 0.28, 0);
  spineGeo.computeVertexNormals();
  geometries.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, obsidianArmorMat);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  exteriorGroup.add(spineMesh);

  const noseGeo = new THREE.ConeGeometry(0.14, 0.88, 6);
  noseGeo.rotateX(Math.PI * 0.5);
  geometries.push(noseGeo);
  const noseMesh = new THREE.Mesh(noseGeo, gunmetalMat);
  noseMesh.position.set(0, 0.02, 2.58);
  exteriorGroup.add(noseMesh);

  // Twin Forward Split Air Intakes (signature stealth fighter silhouette)
  const intakeGeo = new THREE.BoxGeometry(0.16, 0.15, 1.08);
  geometries.push(intakeGeo);
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(intakeGeo, obsidianArmorMat);
    intake.position.set(side * 0.34, -0.02, 0.32);
    intake.rotation.y = -side * 0.09;
    exteriorGroup.add(intake);
  }

  // Cockpit Tub + Reflective Canopy Glass
  const tubGeo = new THREE.BoxGeometry(0.42, 0.15, 0.94);
  geometries.push(tubGeo);
  const tubMesh = new THREE.Mesh(tubGeo, carbonCompositeMat);
  tubMesh.position.set(0, 0.26, 0.58);
  exteriorGroup.add(tubMesh);

  const seatGeo = new THREE.BoxGeometry(0.22, 0.26, 0.22);
  geometries.push(seatGeo);
  const seatMesh = new THREE.Mesh(seatGeo, carbonCompositeMat);
  seatMesh.position.set(0, 0.36, 0.36);
  seatMesh.rotation.x = -0.22;
  exteriorGroup.add(seatMesh);

  const dashGlowGeo = new THREE.PlaneGeometry(0.3, 0.11);
  geometries.push(dashGlowGeo);
  const dashGlow = new THREE.Mesh(dashGlowGeo, cockpitHoloMat);
  dashGlow.position.set(0, 0.4, 0.9);
  dashGlow.rotation.x = -0.35;
  exteriorGroup.add(dashGlow);

  const canopyGeo = new THREE.SphereGeometry(0.32, 24, 16);
  canopyGeo.scale(0.82, 0.65, 2.28);
  geometries.push(canopyGeo);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
  canopyMesh.position.set(0, 0.36, 0.64);
  canopyMesh.renderOrder = 6;
  exteriorGroup.add(canopyMesh);

  const archGeo = new THREE.TorusGeometry(0.27, 0.024, 8, 24, Math.PI);
  geometries.push(archGeo);
  const archFront = new THREE.Mesh(archGeo, obsidianArmorMat);
  archFront.position.set(0, 0.34, 0.94);
  archFront.rotation.x = 0.28;
  exteriorGroup.add(archFront);

  // Swept Angular Delta Main Wings + Carbon Inlays
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.44, 0.28);
  wingShape.lineTo(2.42, -1.02);
  wingShape.lineTo(2.62, -1.48);
  wingShape.lineTo(1.52, -1.52);
  wingShape.lineTo(0.46, -1.24);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.026,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI * 0.5);
  wingGeo.computeVertexNormals();
  geometries.push(wingGeo);

  const carbonInlayShape = new THREE.Shape();
  carbonInlayShape.moveTo(0.68, -0.14);
  carbonInlayShape.lineTo(2.02, -1.06);
  carbonInlayShape.lineTo(1.46, -1.34);
  carbonInlayShape.lineTo(0.64, -1.08);
  carbonInlayShape.closePath();
  const inlayGeo = new THREE.ExtrudeGeometry(carbonInlayShape, {
    depth: 0.088,
    bevelEnabled: false,
  });
  inlayGeo.rotateX(Math.PI * 0.5);
  geometries.push(inlayGeo);

  const wingtipFinGeo = new THREE.BoxGeometry(0.055, 0.38, 0.54);
  geometries.push(wingtipFinGeo);
  const navBulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  geometries.push(navBulbGeo);
  const laserBarrelGeo = new THREE.CylinderGeometry(0.032, 0.044, 0.92, 10);
  laserBarrelGeo.rotateX(Math.PI * 0.5);
  geometries.push(laserBarrelGeo);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, titaniumSilverMat);
    if (side < 0) wing.scale.x = -1;
    wing.position.set(0, 0.03, 0);
    wing.castShadow = true;
    wing.receiveShadow = true;
    exteriorGroup.add(wing);

    const inlay = new THREE.Mesh(inlayGeo, carbonCompositeMat);
    if (side < 0) inlay.scale.x = -1;
    inlay.position.set(0, 0.042, 0);
    exteriorGroup.add(inlay);

    const tipFin = new THREE.Mesh(wingtipFinGeo, gunmetalMat);
    tipFin.position.set(side * 2.48, 0.14, -1.24);
    tipFin.rotation.z = -side * 0.34;
    exteriorGroup.add(tipFin);

    const navBulb = new THREE.Mesh(navBulbGeo, side < 0 ? navPortMat : navStbdMat);
    navBulb.position.set(side * 2.54, 0.3, -1.24);
    exteriorGroup.add(navBulb);

    const barrel = new THREE.Mesh(laserBarrelGeo, gunmetalMat);
    barrel.position.set(side * 1.15, -0.065, 0.32);
    exteriorGroup.add(barrel);

    const muzzle = new THREE.Mesh(navBulbGeo, electricBlueMat);
    muzzle.scale.setScalar(0.76);
    muzzle.position.set(side * 1.15, -0.065, 0.78);
    exteriorGroup.add(muzzle);
  }

  // Dorsal Warning Strobe Beacon
  const strobe = new THREE.Mesh(navBulbGeo, strobeMat);
  strobe.position.set(0, 0.4, -1.06);
  exteriorGroup.add(strobe);

  // Articulated Control Surfaces
  const aileronGeo = new THREE.BoxGeometry(0.88, 0.036, 0.22);
  geometries.push(aileronGeo);
  const leftAileron = new THREE.Mesh(aileronGeo, gunmetalMat);
  leftAileron.position.set(-1.32, 0.0, -1.52);
  exteriorGroup.add(leftAileron);
  const rightAileron = new THREE.Mesh(aileronGeo, gunmetalMat);
  rightAileron.position.set(1.32, 0.0, -1.52);
  exteriorGroup.add(rightAileron);

  const rudderGeo = new THREE.BoxGeometry(0.048, 0.58, 0.54);
  geometries.push(rudderGeo);
  const leftRudder = new THREE.Mesh(rudderGeo, obsidianArmorMat);
  leftRudder.position.set(-0.54, 0.34, -1.36);
  leftRudder.rotation.z = 0.44;
  exteriorGroup.add(leftRudder);

  const rightRudder = new THREE.Mesh(rudderGeo, obsidianArmorMat);
  rightRudder.position.set(0.54, 0.34, -1.36);
  rightRudder.rotation.z = -0.44;
  exteriorGroup.add(rightRudder);

  // Dual Main Rear Engines + Vectoring Nozzles + Plasma Blue Plumes
  const podGeo = new THREE.CylinderGeometry(0.22, 0.27, 1.36, 14);
  podGeo.rotateX(Math.PI * 0.5);
  geometries.push(podGeo);

  const nozzleRingGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.34, 14, 1, true);
  nozzleRingGeo.rotateX(Math.PI * 0.5);
  geometries.push(nozzleRingGeo);

  const plumeGeo = new THREE.ConeGeometry(0.21, 1.82, 16, 1, true);
  plumeGeo.rotateX(-Math.PI * 0.5);
  plumeGeo.translate(0, 0, -0.91);
  geometries.push(plumeGeo);

  const corePlumeGeo = new THREE.ConeGeometry(0.1, 1.12, 12);
  corePlumeGeo.rotateX(-Math.PI * 0.5);
  corePlumeGeo.translate(0, 0, -0.56);
  geometries.push(corePlumeGeo);

  const ringGlowGeo = new THREE.TorusGeometry(0.19, 0.026, 8, 20);
  geometries.push(ringGlowGeo);

  const buildEngineSide = (side: number) => {
    const pod = new THREE.Mesh(podGeo, carbonCompositeMat);
    pod.position.set(side * 0.42, 0.02, -1.12);
    pod.castShadow = true;
    exteriorGroup.add(pod);

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(side * 0.42, 0.02, -1.84);
    const nozzleMesh = new THREE.Mesh(nozzleRingGeo, gunmetalMat);
    nozzleGroup.add(nozzleMesh);

    const ringGlow = new THREE.Mesh(ringGlowGeo, thrusterCoreMat);
    ringGlow.position.z = -0.14;
    nozzleGroup.add(ringGlow);

    const plume = new THREE.Mesh(plumeGeo, afterburnerMat);
    plume.position.z = -0.12;
    nozzleGroup.add(plume);

    const core = new THREE.Mesh(corePlumeGeo, plumeCoreMat);
    core.position.z = -0.1;
    nozzleGroup.add(core);

    exteriorGroup.add(nozzleGroup);
    return { nozzleGroup, plume, core };
  };

  const engL = buildEngineSide(-1);
  const engR = buildEngineSide(1);

  // Multi-Directional Auxiliary RCS Thrusters
  const rcsGeo = new THREE.ConeGeometry(0.075, 0.45, 8);
  geometries.push(rcsGeo);
  const makeRcs = (pos: [number, number, number], rot: [number, number, number]) => {
    const m = new THREE.Mesh(rcsGeo, rcsMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    exteriorGroup.add(m);
    return m;
  };
  const rcsLeft = makeRcs([-0.72, 0.04, 0.2], [0, 0, Math.PI * 0.5]);
  const rcsRight = makeRcs([0.72, 0.04, 0.2], [0, 0, -Math.PI * 0.5]);
  const rcsUp = makeRcs([0, 0.34, 0.15], [0, 0, 0]);
  const rcsDown = makeRcs([0, -0.22, 0.15], [Math.PI, 0, 0]);
  const rcsBrakeL = makeRcs([-0.52, 0.02, 0.92], [Math.PI * 0.5, 0, 0]);
  const rcsBrakeR = makeRcs([0.52, 0.02, 0.92], [Math.PI * 0.5, 0, 0]);

  // =========================================================================
  // PROGRESSIVE VISUAL GENERATIONS 2..6+ (Unlock every 5 levels: Lv 6, 11, 16, 21, 26, 31+)
  // =========================================================================
  const tierGroups: THREE.Group[] = [];
  const overlordExtraGroups: THREE.Group[] = [];
  const spinHalos: THREE.Object3D[] = [];

  const canardShape = new THREE.Shape();
  canardShape.moveTo(0.28, 1.38);
  canardShape.lineTo(1.06, 0.8);
  canardShape.lineTo(1.02, 0.54);
  canardShape.lineTo(0.32, 0.86);
  canardShape.closePath();
  const canardGeo = new THREE.ExtrudeGeometry(canardShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  canardGeo.rotateX(Math.PI * 0.5);

  const shoulderPlateGeo = new THREE.BoxGeometry(0.42, 0.09, 1.18);
  const energyRailGeo = new THREE.BoxGeometry(0.045, 0.036, 1.56);
  const ventGeo = new THREE.BoxGeometry(0.09, 0.032, 0.15);
  const auxPodGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.12, 10);
  auxPodGeo.rotateX(Math.PI * 0.5);
  const auxGlowGeo = new THREE.TorusGeometry(0.125, 0.02, 8, 16);
  const wingExtGeo = new THREE.BoxGeometry(0.92, 0.052, 0.58);
  const wingTipSpearGeo = new THREE.CylinderGeometry(0.025, 0.055, 1.15, 8);
  wingTipSpearGeo.rotateX(Math.PI * 0.5);
  const dorsalSensorGeo = new THREE.BoxGeometry(0.24, 0.14, 0.72);
  const heavyFlankPodGeo = new THREE.BoxGeometry(0.26, 0.18, 1.48);
  const armorArcGeo = new THREE.TorusGeometry(0.95, 0.042, 10, 28, Math.PI * 0.78);
  const haloInnerGeo = new THREE.TorusGeometry(1.18, 0.032, 10, 36);
  const prowLanceGeo = new THREE.ConeGeometry(0.085, 1.05, 5);
  prowLanceGeo.rotateX(Math.PI * 0.5);
  const crownSpireGeo = new THREE.BoxGeometry(0.14, 0.36, 0.62);

  geometries.push(
    canardGeo,
    shoulderPlateGeo,
    energyRailGeo,
    ventGeo,
    auxPodGeo,
    auxGlowGeo,
    wingExtGeo,
    wingTipSpearGeo,
    dorsalSensorGeo,
    heavyFlankPodGeo,
    armorArcGeo,
    haloInnerGeo,
    prowLanceGeo,
    crownSpireGeo,
  );

  // TIER 1 (Lv 6–10): ADVANCED CLASS — Forward Canards, Shoulder Armor, Energy Strips & Radiator Vents
  const tier1Group = new THREE.Group();
  tier1Group.visible = false;
  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(canardGeo, titaniumSilverMat);
    if (side < 0) canard.scale.x = -1;
    canard.position.set(0, 0.04, 0);
    tier1Group.add(canard);

    const shoulder = new THREE.Mesh(shoulderPlateGeo, obsidianArmorMat);
    shoulder.position.set(side * 0.56, 0.14, -0.32);
    shoulder.rotation.z = side * 0.14;
    tier1Group.add(shoulder);

    const rail = new THREE.Mesh(energyRailGeo, electricBlueMat);
    rail.position.set(side * 0.34, 0.16, 0.45);
    rail.rotation.y = -side * 0.14;
    tier1Group.add(rail);

    for (let v = 0; v < 5; v++) {
      const vent = new THREE.Mesh(ventGeo, plasmaCyanMat);
      vent.position.set(side * 0.62, 0.11, -0.22 - v * 0.17);
      vent.rotation.z = side * 0.22;
      tier1Group.add(vent);
    }
  }
  exteriorGroup.add(tier1Group);
  tierGroups.push(tier1Group);

  // TIER 2 (Lv 11–15): ELITE CLASS — Stepped Dorsal Armor, Auxiliary Twin Thruster Pods & Canopy Roll Cage
  const tier2Group = new THREE.Group();
  tier2Group.visible = false;
  for (const side of [-1, 1]) {
    const auxPod = new THREE.Mesh(auxPodGeo, gunmetalMat);
    auxPod.position.set(side * 0.94, 0.04, -1.08);
    tier2Group.add(auxPod);

    const auxGlow = new THREE.Mesh(auxGlowGeo, thrusterCoreMat);
    auxGlow.position.set(side * 0.94, 0.04, -1.64);
    tier2Group.add(auxGlow);

    const dorsalPlate = new THREE.Mesh(shoulderPlateGeo, titaniumSilverMat);
    dorsalPlate.position.set(side * 0.3, 0.24, -0.45);
    dorsalPlate.scale.set(0.65, 0.8, 0.85);
    tier2Group.add(dorsalPlate);

    const turretStub = new THREE.Mesh(wingTipSpearGeo, warningOrangeMat);
    turretStub.position.set(side * 1.48, 0.05, 0.1);
    turretStub.scale.set(0.7, 0.7, 0.55);
    tier2Group.add(turretStub);
  }
  const canopyCage = new THREE.Mesh(archGeo, gunmetalMat);
  canopyCage.position.set(0, 0.38, 0.34);
  canopyCage.scale.set(1.18, 1.18, 1.15);
  tier2Group.add(canopyCage);
  exteriorGroup.add(tier2Group);
  tierGroups.push(tier2Group);

  // TIER 3 (Lv 16–20): LEGENDARY CLASS — Extended Swept Wing Blades, Dorsal Sensor Array & Plasma Wing Conduits
  const tier3Group = new THREE.Group();
  tier3Group.visible = false;
  for (const side of [-1, 1]) {
    const ext = new THREE.Mesh(wingExtGeo, titaniumSilverMat);
    ext.position.set(side * 2.86, 0.02, -1.32);
    ext.rotation.y = side > 0 ? -0.36 : 0.36;
    tier3Group.add(ext);

    const spear = new THREE.Mesh(wingTipSpearGeo, gunmetalMat);
    spear.position.set(side * 3.22, 0.03, -1.02);
    tier3Group.add(spear);

    const wConduit = new THREE.Mesh(energyRailGeo, plasmaCyanMat);
    wConduit.position.set(side * 1.65, 0.075, -0.78);
    wConduit.rotation.y = side > 0 ? -0.78 : 0.78;
    wConduit.scale.set(1, 0.7, 0.92);
    tier3Group.add(wConduit);
  }
  const sensorPod = new THREE.Mesh(dorsalSensorGeo, obsidianArmorMat);
  sensorPod.position.set(0, 0.38, -0.58);
  tier3Group.add(sensorPod);
  const sensorBeacon = new THREE.Mesh(ventGeo, plasmaCyanMat);
  sensorBeacon.position.set(0, 0.46, -0.35);
  sensorBeacon.scale.set(1.6, 1.0, 2.2);
  tier3Group.add(sensorBeacon);
  exteriorGroup.add(tier3Group);
  tierGroups.push(tier3Group);

  // TIER 4 (Lv 21–25): TITAN CLASS — Broadside Weapon Sponsons, Quad Aft Thrusters & Conformal Shield Projectors
  const tier4Group = new THREE.Group();
  tier4Group.visible = false;
  for (const side of [-1, 1]) {
    const flankPod = new THREE.Mesh(heavyFlankPodGeo, obsidianArmorMat);
    flankPod.position.set(side * 1.44, -0.04, -0.45);
    tier4Group.add(flankPod);

    const outEng = new THREE.Mesh(auxPodGeo, titaniumSilverMat);
    outEng.position.set(side * 1.44, -0.02, -1.18);
    outEng.scale.set(1.15, 1.15, 1.05);
    tier4Group.add(outEng);

    const outGlow = new THREE.Mesh(auxGlowGeo, thrusterCoreMat);
    outGlow.position.set(side * 1.44, -0.02, -1.75);
    outGlow.scale.setScalar(1.15);
    tier4Group.add(outGlow);

    const fwdRailCannon = new THREE.Mesh(wingTipSpearGeo, electricBlueMat);
    fwdRailCannon.position.set(side * 1.44, -0.04, 0.65);
    fwdRailCannon.scale.set(1.1, 1.1, 1.15);
    tier4Group.add(fwdRailCannon);

    const tailFinUpper = new THREE.Mesh(rudderGeo, gunmetalMat);
    tailFinUpper.position.set(side * 1.04, 0.42, -1.38);
    tailFinUpper.rotation.z = -side * 0.42;
    tailFinUpper.scale.set(1.1, 1.18, 1.15);
    tier4Group.add(tailFinUpper);
  }
  const shieldArcTop = new THREE.Mesh(armorArcGeo, electricBlueMat);
  shieldArcTop.position.set(0, 0.16, -0.82);
  shieldArcTop.rotation.z = Math.PI * 0.11;
  tier4Group.add(shieldArcTop);
  exteriorGroup.add(tier4Group);
  tierGroups.push(tier4Group);

  // TIER 5 (Lv 26–30+): COSMIC OVERLORD CLASS — Prow Energy Lances, Harmonic Containment Halo & Overlord Crown
  const tier5Group = new THREE.Group();
  tier5Group.visible = false;
  for (const side of [-1, 1]) {
    const prowLance = new THREE.Mesh(prowLanceGeo, plasmaCyanMat);
    prowLance.position.set(side * 0.24, 0.03, 2.52);
    tier5Group.add(prowLance);

    const flankSpire = new THREE.Mesh(crownSpireGeo, obsidianArmorMat);
    flankSpire.position.set(side * 2.15, 0.24, -1.25);
    flankSpire.rotation.z = -side * 0.32;
    tier5Group.add(flankSpire);

    const edgeGlow = new THREE.Mesh(energyRailGeo, plasmaCyanMat);
    edgeGlow.position.set(side * 2.86, 0.08, -1.32);
    edgeGlow.scale.set(0.85, 0.85, 0.55);
    tier5Group.add(edgeGlow);
  }
  const overlordHalo = new THREE.Mesh(haloInnerGeo, electricBlueMat);
  overlordHalo.position.set(0, 0.1, -0.96);
  tier5Group.add(overlordHalo);
  spinHalos.push(overlordHalo);

  const dorsalCrown = new THREE.Mesh(crownSpireGeo, titaniumSilverMat);
  dorsalCrown.position.set(0, 0.52, -0.68);
  tier5Group.add(dorsalCrown);
  exteriorGroup.add(tier5Group);
  tierGroups.push(tier5Group);

  // Post-Lv30 Progressive Sub-Modules (Lv 31–35, Lv 36+) — Never repeats old prototypes
  const mk2Group = new THREE.Group();
  mk2Group.visible = false;
  for (const side of [-1, 1]) {
    const wingBladeExtra = new THREE.Mesh(wingExtGeo, electricBlueMat);
    wingBladeExtra.position.set(side * 2.35, -0.22, -1.12);
    wingBladeExtra.rotation.z = side * 0.42;
    wingBladeExtra.rotation.y = side > 0 ? -0.35 : 0.35;
    wingBladeExtra.scale.set(0.85, 0.9, 0.85);
    mk2Group.add(wingBladeExtra);
  }
  const outerHaloMk2 = new THREE.Mesh(haloInnerGeo, plasmaCyanMat);
  outerHaloMk2.position.set(0, 0.1, -1.16);
  outerHaloMk2.scale.setScalar(1.22);
  mk2Group.add(outerHaloMk2);
  spinHalos.push(outerHaloMk2);
  exteriorGroup.add(mk2Group);
  overlordExtraGroups.push(mk2Group);

  // =========================================================================
  // Energy Shield Dome & First-Person Cockpit Interior
  // =========================================================================
  const shieldGeo = new THREE.IcosahedronGeometry(3.25, 3);
  shieldGeo.scale(0.96, 0.54, 1.08);
  geometries.push(shieldGeo);
  const shieldMat = createEnergyShieldShaderMaterial();
  materials.push(shieldMat);
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.renderOrder = 9;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const strutGeo = new THREE.BoxGeometry(0.045, 0.045, 1.85);
  geometries.push(strutGeo);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, titaniumSilverMat);
    strut.position.set(side * 0.52, 0.18, 0.95);
    strut.rotation.y = side * 0.22;
    strut.rotation.x = 0.24;
    cockpitGroup.add(strut);

    const consoleBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.42),
      carbonCompositeMat,
    );
    geometries.push(consoleBox.geometry);
    consoleBox.position.set(side * 0.42, -0.32, 0.55);
    consoleBox.rotation.z = -side * 0.25;
    cockpitGroup.add(consoleBox);

    const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), cockpitHoloMat);
    geometries.push(holoScreen.geometry);
    holoScreen.position.set(side * 0.36, -0.22, 0.72);
    holoScreen.rotation.y = -side * 0.35;
    holoScreen.rotation.x = -0.38;
    cockpitGroup.add(holoScreen);
  }
  const topArch = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.026, 8, 24, Math.PI), titaniumSilverMat);
  geometries.push(topArch.geometry);
  topArch.position.set(0, 0.16, 0.85);
  topArch.rotation.x = 0.32;
  cockpitGroup.add(topArch);

  const noseTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.15), titaniumSilverMat);
  geometries.push(noseTip.geometry);
  noseTip.position.set(0, -0.38, 1.25);
  noseTip.rotation.x = 0.12;
  cockpitGroup.add(noseTip);

  return {
    root,
    exteriorGroup,
    cockpitGroup,
    shieldMesh,
    shieldMat,
    leftAileron,
    rightAileron,
    leftRudder,
    rightRudder,
    leftNozzle: engL.nozzleGroup,
    rightNozzle: engR.nozzleGroup,
    mainPlumeL: engL.plume,
    mainPlumeR: engR.plume,
    mainCoreL: engL.core,
    mainCoreR: engR.core,
    rcsLeft,
    rcsRight,
    rcsUp,
    rcsDown,
    rcsBrakeL,
    rcsBrakeR,
    navPortMat,
    navStbdMat,
    strobeMat,
    afterburnerMat,
    cockpitHoloMat,
    tierGroups,
    overlordExtraGroups,
    spinHalos,
    palette,
    geometries,
    materials,
  };
}

/**
 * Builds an Ultra-Realistic 3D Enemy AI Fighter using THREE.LOD (high detail up close, lightweight distant silhouette)
 * with variant classes ('recon', 'assault', 'gunship', 'interceptor') and faction-matched PBR alloys.
 */
export function buildEnemyAIFighterMesh(
  hullHex: number,
  armorHex: number,
  accentHex: number,
  scale = 0.62,
  variantIndex = 0,
  civLevel = 1,
): { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const root = new THREE.Group();
  const lod = new THREE.LOD();
  root.add(lod);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.34,
    clearcoat: 0.25,
    envMapIntensity: 0.55,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: armorHex,
    metalness: 0.78,
    roughness: 0.46,
    envMapIntensity: 0.42,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: hullHex,
    metalness: 0.6,
    roughness: 0.38,
    emissive: accentHex,
    emissiveIntensity: 0.38,
    envMapIntensity: 0.45,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: accentHex,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.22,
    roughness: 0.08,
    emissive: accentHex,
    emissiveIntensity: 0.28,
    clearcoat: 1.0,
    envMapIntensity: 0.9,
  });
  materials.push(hullMat, armorMat, trimMat, glowMat, canopyMat);

  // Shared core shapes
  const highGroup = new THREE.Group();
  const lowGroup = new THREE.Group();

  const vType = variantIndex % 4;
  const tierIdx = Math.min(5, Math.floor((Math.max(1, civLevel) - 1) / 3));

  const bodyGeo = new THREE.ConeGeometry(vType === 2 ? 0.36 : 0.28, vType === 1 ? 2.45 : 2.15, 6);
  bodyGeo.rotateX(Math.PI * 0.5);
  geometries.push(bodyGeo);

  const wingShape = new THREE.Shape();
  if (vType === 0) {
    // Forward-swept Recon Interceptor
    wingShape.moveTo(0.18, 0.22);
    wingShape.lineTo(1.42, 0.68);
    wingShape.lineTo(1.52, 0.24);
    wingShape.lineTo(0.24, -0.58);
  } else if (vType === 1) {
    // Swept Assault Delta Fighter
    wingShape.moveTo(0.22, 0.34);
    wingShape.lineTo(1.58, -0.62);
    wingShape.lineTo(1.42, -0.94);
    wingShape.lineTo(0.26, -0.66);
  } else if (vType === 2) {
    // Heavy Twin-Pod Gunship
    wingShape.moveTo(0.26, 0.18);
    wingShape.lineTo(1.26, 0.04);
    wingShape.lineTo(1.32, -0.56);
    wingShape.lineTo(0.32, -0.72);
  } else {
    // Angular Twin-Fang Elite Interceptor
    wingShape.moveTo(0.16, 0.45);
    wingShape.lineTo(1.36, -0.18);
    wingShape.lineTo(1.62, 0.36);
    wingShape.lineTo(1.18, -0.78);
    wingShape.lineTo(0.22, -0.62);
  }
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 1,
  });
  wingGeo.rotateX(Math.PI * 0.5);
  geometries.push(wingGeo);

  const podGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.96, 8);
  podGeo.rotateX(Math.PI * 0.5);
  const engGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const canopyGeo = new THREE.SphereGeometry(0.17, 10, 8);
  canopyGeo.scale(0.85, 0.64, 1.85);
  const railGeo = new THREE.BoxGeometry(0.05, 0.04, 0.92);
  const lowWingGeo = new THREE.BoxGeometry(2.6, 0.06, 0.72);
  geometries.push(podGeo, engGeo, canopyGeo, railGeo, lowWingGeo);

  // High-detail LOD 0
  const bodyHi = new THREE.Mesh(bodyGeo, hullMat);
  bodyHi.castShadow = true;
  highGroup.add(bodyHi);

  const canopyHi = new THREE.Mesh(canopyGeo, canopyMat);
  canopyHi.position.set(0, 0.19, 0.24);
  highGroup.add(canopyHi);

  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, armorMat);
    if (side < 0) w.scale.x = -1;
    w.castShadow = true;
    highGroup.add(w);

    const pod = new THREE.Mesh(podGeo, hullMat);
    pod.position.set(side * 0.44, 0.02, -0.35);
    highGroup.add(pod);

    const eng = new THREE.Mesh(engGeo, glowMat);
    eng.position.set(side * 0.44, 0.02, -0.84);
    highGroup.add(eng);

    if (tierIdx >= 1) {
      const shoulder = new THREE.Mesh(railGeo, trimMat);
      shoulder.position.set(side * 0.62, 0.08, -0.15);
      highGroup.add(shoulder);
    }
    if (tierIdx >= 2) {
      const outerGun = new THREE.Mesh(railGeo, glowMat);
      outerGun.position.set(side * 1.18, -0.02, 0.12);
      outerGun.scale.set(0.8, 0.8, 0.72);
      highGroup.add(outerGun);
    }
    if (tierIdx >= 3) {
      const fin = new THREE.Mesh(railGeo, armorMat);
      fin.position.set(side * 0.52, 0.24, -0.58);
      fin.rotation.x = Math.PI * 0.25;
      fin.rotation.z = -side * 0.35;
      fin.scale.set(0.9, 2.2, 0.55);
      highGroup.add(fin);
    }
  }

  if (tierIdx >= 4) {
    const haloGeo = new THREE.TorusGeometry(0.68, 0.028, 6, 20);
    geometries.push(haloGeo);
    const halo = new THREE.Mesh(haloGeo, trimMat);
    halo.position.set(0, 0.04, -0.52);
    highGroup.add(halo);
  }

  // Low-detail LOD 1 (distant AI fighters > 42 units: only 3 lightweight meshes)
  const bodyLo = new THREE.Mesh(bodyGeo, hullMat);
  const wingLo = new THREE.Mesh(lowWingGeo, armorMat);
  wingLo.position.set(0, 0, -0.15);
  const engLo = new THREE.Mesh(engGeo, glowMat);
  engLo.position.set(0, 0, -0.85);
  engLo.scale.setScalar(1.35);
  lowGroup.add(bodyLo, wingLo, engLo);

  lod.addLevel(highGroup, 0);
  lod.addLevel(lowGroup, 42);

  root.scale.setScalar(scale);
  return { group: root, geometries, materials };
}
