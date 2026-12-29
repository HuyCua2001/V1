import * as THREE from 'three';
import type { FighterPBRTextures } from './fighterTextures';
import {
  createFighterExhaustCoreMaterial,
  createFighterExhaustOuterMaterial,
  createFighterNozzleCoreMaterial,
  createFighterPlumeGeometry,
} from './fighterExhaustShader';

export interface FighterSkin2Handle {
  root: THREE.Group;
  mainPlumes: THREE.Mesh[];
  corePlumes: THREE.Mesh[];
  auxPlumes: THREE.Mesh[];
  afterburnerMat: THREE.ShaderMaterial;
  plumeCoreMat: THREE.ShaderMaterial;
  nozzleCoreMat: THREE.ShaderMaterial;
  cyanVentMat: THREE.MeshBasicMaterial;
  cyanStripMat: THREE.MeshBasicMaterial;
  blueCoreMat: THREE.MeshBasicMaterial;
  titaniumWhiteMat: THREE.MeshStandardMaterial;
  silverAlloyMat: THREE.MeshStandardMaterial;
  graphiteMat: THREE.MeshStandardMaterial;
  strobeMat: THREE.MeshBasicMaterial;
  leftFlap: THREE.Object3D;
  rightFlap: THREE.Object3D;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

/**
 * Builds Appearance 2 (Skin 2) — Military Delta-Needle Space Fighter
 * inspired by layered white-silver titanium armor, graphite steel sub-frames,
 * twin elongated nose lances, faceted dark canopy, circular dorsal hatch,
 * multi-layered swept wings with cyan LED vents, and a massive multi-tier rear thruster core.
 *
 * Orientation matches classic rig: +Z forward, +Y up, ±X wingspan.
 */
export function buildFighterSkin2(
  textures: FighterPBRTextures,
  isSoftwareGl: boolean,
): FighterSkin2Handle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  root.name = 'fighter_skin2_root';

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // PBR Material Palette tuned for crisp contrast against space
  const titaniumWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9e1ec,
      map: textures.hullAlbedoMap,
      roughnessMap: textures.hullRoughnessMap,
      normalMap: textures.hullNormalMap,
      normalScale: new THREE.Vector2(isSoftwareGl ? 0.35 : 0.65, isSoftwareGl ? 0.35 : 0.65),
      metalnessMap: textures.hullMetalnessMap,
      metalness: 0.72,
      roughness: 0.34,
      envMapIntensity: isSoftwareGl ? 0.45 : 0.85,
    }),
  );

  const silverAlloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa6b5,
      roughnessMap: textures.hullRoughnessMap,
      normalMap: textures.hullNormalMap,
      normalScale: new THREE.Vector2(isSoftwareGl ? 0.28 : 0.52, isSoftwareGl ? 0.28 : 0.52),
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: isSoftwareGl ? 0.5 : 0.92,
    }),
  );

  const graphiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c232d,
      roughnessMap: textures.hullRoughnessMap,
      normalMap: textures.hullNormalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      metalness: 0.78,
      roughness: 0.4,
      envMapIntensity: isSoftwareGl ? 0.4 : 0.75,
    }),
  );

  const darkCompositeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x11161f,
      metalness: 0.55,
      roughness: 0.52,
      envMapIntensity: isSoftwareGl ? 0.28 : 0.55,
    }),
  );

  const canopyGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x050b14,
      metalness: 0.35,
      roughness: 0.06,
      transmission: 0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      emissive: 0x041a2b,
      emissiveIntensity: 0.35,
      envMapIntensity: isSoftwareGl ? 0.9 : 1.45,
    }),
  );

  const cyanVentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
    }),
  );

  const cyanStripMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    }),
  );

  const blueCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
    }),
  );

  const navPortMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const navStbdMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const strobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));

  const afterburnerMat = trackMat(createFighterExhaustOuterMaterial());
  const plumeCoreMat = trackMat(createFighterExhaustCoreMaterial());
  const nozzleCoreMat = trackMat(createFighterNozzleCoreMaterial());

  // =========================================================================
  // 1. PRIMARY DELTA-NEEDLE FUSELAGE (layered titanium white + graphite belly)
  // =========================================================================
  const mainHullShape = new THREE.Shape();
  mainHullShape.moveTo(0, 2.75);
  mainHullShape.lineTo(0.18, 2.02);
  mainHullShape.lineTo(0.42, 0.95);
  mainHullShape.lineTo(0.68, -0.35);
  mainHullShape.lineTo(0.74, -1.32);
  mainHullShape.lineTo(0.52, -1.82);
  mainHullShape.lineTo(-0.52, -1.82);
  mainHullShape.lineTo(-0.74, -1.32);
  mainHullShape.lineTo(-0.68, -0.35);
  mainHullShape.lineTo(-0.42, 0.95);
  mainHullShape.lineTo(-0.18, 2.02);
  mainHullShape.closePath();

  const mainHullGeo = trackGeo(
    new THREE.ExtrudeGeometry(mainHullShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  mainHullGeo.rotateX(Math.PI * 0.5);
  mainHullGeo.translate(0, 0.14, 0);
  mainHullGeo.computeVertexNormals();

  const mainHull = new THREE.Mesh(mainHullGeo, titaniumWhiteMat);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  root.add(mainHull);

  // Underbelly graphite structural keel (layered depth under white hull)
  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(0, 2.42);
  bellyShape.lineTo(0.28, 1.05);
  bellyShape.lineTo(0.54, -0.5);
  bellyShape.lineTo(0.48, -1.68);
  bellyShape.lineTo(-0.48, -1.68);
  bellyShape.lineTo(-0.54, -0.5);
  bellyShape.lineTo(-0.28, 1.05);
  bellyShape.closePath();

  const bellyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bellyShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
    }),
  );
  bellyGeo.rotateX(Math.PI * 0.5);
  bellyGeo.translate(0, -0.05, 0);
  bellyGeo.computeVertexNormals();
  root.add(new THREE.Mesh(bellyGeo, graphiteMat));

  // Stepped dorsal armor carapace behind cockpit (gives strong military facet profile)
  const carapaceShape = new THREE.Shape();
  carapaceShape.moveTo(0.26, 0.48);
  carapaceShape.lineTo(0.54, -0.45);
  carapaceShape.lineTo(0.46, -1.62);
  carapaceShape.lineTo(-0.46, -1.62);
  carapaceShape.lineTo(-0.54, -0.45);
  carapaceShape.lineTo(-0.26, 0.48);
  carapaceShape.closePath();

  const carapaceGeo = trackGeo(
    new THREE.ExtrudeGeometry(carapaceShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  carapaceGeo.rotateX(Math.PI * 0.5);
  carapaceGeo.translate(0, 0.34, 0);
  carapaceGeo.computeVertexNormals();
  root.add(new THREE.Mesh(carapaceGeo, silverAlloyMat));

  // Upper spine central titanium ridge
  const ridgeGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.09, 1.65));
  const ridgeMesh = new THREE.Mesh(ridgeGeo, titaniumWhiteMat);
  ridgeMesh.position.set(0, 0.39, -0.78);
  root.add(ridgeMesh);

  // Signature Circular Dorsal Hatch Ring (matches reference image top-mid fuselage)
  const hatchRingGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.032, 10, 24));
  hatchRingGeo.rotateX(Math.PI * 0.5);
  const hatchRing = new THREE.Mesh(hatchRingGeo, silverAlloyMat);
  hatchRing.position.set(0, 0.435, -0.32);
  root.add(hatchRing);

  const hatchCapGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.135, 0.035, 20));
  const hatchCap = new THREE.Mesh(hatchCapGeo, graphiteMat);
  hatchCap.position.set(0, 0.43, -0.32);
  root.add(hatchCap);

  const hatchGlowGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.008, 6, 20));
  hatchGlowGeo.rotateX(Math.PI * 0.5);
  const hatchGlow = new THREE.Mesh(hatchGlowGeo, cyanVentMat);
  hatchGlow.position.set(0, 0.448, -0.32);
  root.add(hatchGlow);

  // Dorsal aft cooling grates (slotted dark radiator vents)
  const grateGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.025, 0.06));
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const g = new THREE.Mesh(grateGeo, darkCompositeMat);
      g.position.set(side * 0.25, 0.39, -0.82 - i * 0.16);
      root.add(g);
    }
  }

  // =========================================================================
  // 2. NOSE CONE, TWIN ELONGATED LANCE CANNONS & CHIN SENSOR DISH
  // =========================================================================
  const noseTipGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.62, 6));
  noseTipGeo.rotateX(Math.PI * 0.5);
  noseTipGeo.scale(1.15, 0.55, 1);
  const noseTip = new THREE.Mesh(noseTipGeo, graphiteMat);
  noseTip.position.set(0, 0.08, 2.84);
  root.add(noseTip);

  // Twin parallel nose sensor / cannon lances (iconic feature in reference image)
  const lanceBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.026, 0.92, 8));
  lanceBarrelGeo.rotateX(Math.PI * 0.5);
  const lanceSleeveGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 8));
  lanceSleeveGeo.rotateX(Math.PI * 0.5);
  const lanceTipGeo = trackGeo(new THREE.SphereGeometry(0.02, 8, 8));
  for (const side of [-1, 1]) {
    const barrel = new THREE.Mesh(lanceBarrelGeo, silverAlloyMat);
    barrel.position.set(side * 0.078, 0.07, 3.05);
    root.add(barrel);

    const sleeve = new THREE.Mesh(lanceSleeveGeo, graphiteMat);
    sleeve.position.set(side * 0.078, 0.07, 2.74);
    root.add(sleeve);

    const tip = new THREE.Mesh(lanceTipGeo, cyanVentMat);
    tip.position.set(side * 0.078, 0.07, 3.52);
    root.add(tip);
  }

  // Forward chin micro-sensor dome + strut
  const sensorStrutGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.14, 0.08));
  const sensorStrut = new THREE.Mesh(sensorStrutGeo, silverAlloyMat);
  sensorStrut.position.set(0, -0.06, 2.66);
  root.add(sensorStrut);

  const sensorDishGeo = trackGeo(new THREE.SphereGeometry(0.08, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  sensorDishGeo.rotateX(Math.PI * 0.5);
  const sensorDish = new THREE.Mesh(sensorDishGeo, titaniumWhiteMat);
  sensorDish.position.set(0, -0.14, 2.68);
  root.add(sensorDish);

  const sensorLensGeo = trackGeo(new THREE.SphereGeometry(0.03, 10, 10));
  const sensorLens = new THREE.Mesh(sensorLensGeo, cyanVentMat);
  sensorLens.position.set(0, -0.14, 2.72);
  root.add(sensorLens);

  // =========================================================================
  // 3. FACETED DARK MILITARY COCKPIT CANOPY & MULLION FRAME
  // =========================================================================
  const canopyBaseShape = new THREE.Shape();
  canopyBaseShape.moveTo(0, 2.02);
  canopyBaseShape.lineTo(0.24, 1.32);
  canopyBaseShape.lineTo(0.32, 0.52);
  canopyBaseShape.lineTo(-0.32, 0.52);
  canopyBaseShape.lineTo(-0.24, 1.32);
  canopyBaseShape.closePath();

  const canopyFrameGeo = trackGeo(
    new THREE.ExtrudeGeometry(canopyBaseShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  canopyFrameGeo.rotateX(Math.PI * 0.5);
  canopyFrameGeo.translate(0, 0.34, 0);
  canopyFrameGeo.computeVertexNormals();
  root.add(new THREE.Mesh(canopyFrameGeo, titaniumWhiteMat));

  // Center front dark windshield glass
  const glassFrontGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.78));
  const glassFront = new THREE.Mesh(glassFrontGeo, canopyGlassMat);
  glassFront.position.set(0, 0.355, 1.48);
  glassFront.rotation.x = 0.2;
  glassFront.renderOrder = 6;
  root.add(glassFront);

  // Rear upper glass deck
  const glassRearGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.56));
  const glassRear = new THREE.Mesh(glassRearGeo, canopyGlassMat);
  glassRear.position.set(0, 0.4, 0.88);
  glassRear.rotation.x = 0.06;
  glassRear.renderOrder = 6;
  root.add(glassRear);

  // Side observation windows
  const sideGlassGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.095, 0.72));
  for (const side of [-1, 1]) {
    const sg = new THREE.Mesh(sideGlassGeo, canopyGlassMat);
    sg.position.set(side * 0.265, 0.33, 1.05);
    sg.rotation.z = -side * 0.42;
    sg.rotation.y = side * 0.11;
    sg.renderOrder = 6;
    root.add(sg);
  }

  // Structural canopy mullion struts (white/titanium bars across dark glass)
  const mullionBarGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.03, 0.9));
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(mullionBarGeo, titaniumWhiteMat);
    m.position.set(side * 0.14, 0.39, 1.32);
    m.rotation.x = 0.14;
    m.rotation.y = side * 0.06;
    root.add(m);
  }
  const crossMullionGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.028, 0.035));
  const crossMullion = new THREE.Mesh(crossMullionGeo, titaniumWhiteMat);
  crossMullion.position.set(0, 0.415, 1.13);
  root.add(crossMullion);

  // Subtle glowing cyan instrument console strip inside cockpit
  const dashGlowGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.08));
  const dashGlow = new THREE.Mesh(dashGlowGeo, cyanStripMat);
  dashGlow.position.set(0, 0.32, 1.28);
  root.add(dashGlow);

  // =========================================================================
  // 4. MULTI-LAYERED LONG SWEPT MILITARY WINGS + CYAN LED VENTS
  // =========================================================================
  const mainWingShape = new THREE.Shape();
  mainWingShape.moveTo(0.46, 0.72);
  mainWingShape.lineTo(1.56, 0.04);
  mainWingShape.lineTo(2.98, -0.78);
  mainWingShape.lineTo(3.16, -1.12);
  mainWingShape.lineTo(2.42, -1.32);
  mainWingShape.lineTo(1.42, -1.12);
  mainWingShape.lineTo(0.58, -1.36);
  mainWingShape.closePath();

  const mainWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(mainWingShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.022,
      bevelSegments: 2,
    }),
  );
  mainWingGeo.rotateX(Math.PI * 0.5);
  mainWingGeo.computeVertexNormals();

  // Secondary dark graphite under-layer panel for layered armor contrast
  const underWingShape = new THREE.Shape();
  underWingShape.moveTo(0.62, 0.36);
  underWingShape.lineTo(2.68, -0.82);
  underWingShape.lineTo(2.26, -1.18);
  underWingShape.lineTo(0.68, -1.04);
  underWingShape.closePath();

  const underWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(underWingShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.015,
      bevelSegments: 1,
    }),
  );
  underWingGeo.rotateX(Math.PI * 0.5);
  underWingGeo.computeVertexNormals();

  // Upper titanium armor plate overlay near wing root
  const wingPlateShape = new THREE.Shape();
  wingPlateShape.moveTo(0.56, 0.5);
  wingPlateShape.lineTo(1.74, -0.22);
  wingPlateShape.lineTo(1.46, -0.86);
  wingPlateShape.lineTo(0.6, -0.78);
  wingPlateShape.closePath();

  const wingPlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingPlateShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 1,
    }),
  );
  wingPlateGeo.rotateX(Math.PI * 0.5);
  wingPlateGeo.computeVertexNormals();

  // Wingtip stabilizer blade, energy cannon, LED vent clusters
  const tipPodGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.14, 0.72));
  const wingCannonGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.034, 1.05, 8));
  wingCannonGeo.rotateX(Math.PI * 0.5);
  const cannonHousingGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.62));
  const ledDotGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.016, 0.055));
  const stripGlowGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.016, 0.68));
  const flapGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.032, 0.22));
  const navGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));
  const conduitGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.35, 8));
  conduitGeo.rotateZ(Math.PI * 0.5);

  const buildFlapPivot = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.48, 0.01, -1.14);
    const flap = new THREE.Mesh(flapGeo, silverAlloyMat);
    flap.rotation.y = side * 0.16;
    pivot.add(flap);
    root.add(pivot);
    return pivot;
  };

  const auxPlumes: THREE.Mesh[] = [];
  const auxNozzleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.125, 0.52, 12));
  auxNozzleGeo.rotateX(Math.PI * 0.5);
  const auxPlumeGeo = trackGeo(createFighterPlumeGeometry(0.095, 0.015, 1.32, 16, 10));

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(mainWingGeo, titaniumWhiteMat);
    wing.scale.x = side;
    wing.position.y = 0.04;
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    const underWing = new THREE.Mesh(underWingGeo, graphiteMat);
    underWing.scale.x = side;
    underWing.position.y = -0.025;
    root.add(underWing);

    const wingPlate = new THREE.Mesh(wingPlateGeo, silverAlloyMat);
    wingPlate.scale.x = side;
    wingPlate.position.y = 0.085;
    root.add(wingPlate);

    // Compact wing-mounted energy cannon recessed under leading edge
    const cHousing = new THREE.Mesh(cannonHousingGeo, graphiteMat);
    cHousing.position.set(side * 1.18, -0.01, 0.2);
    root.add(cHousing);

    const cannon = new THREE.Mesh(wingCannonGeo, silverAlloyMat);
    cannon.position.set(side * 1.18, -0.01, 0.66);
    root.add(cannon);

    const muzzleRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.032, 0.008, 6, 12)),
      cyanVentMat,
    );
    muzzleRing.position.set(side * 1.18, -0.01, 1.17);
    root.add(muzzleRing);

    // Mechanical energy conduit running from hull into wing
    const conduit = new THREE.Mesh(conduitGeo, silverAlloyMat);
    conduit.position.set(side * 1.18, 0.06, -0.35);
    conduit.rotation.y = side * 0.42;
    root.add(conduit);

    // 4-dot glowing cyan LED vent cluster (signature reference image motif!)
    for (let d = 0; d < 4; d++) {
      const led = new THREE.Mesh(ledDotGeo, cyanVentMat);
      led.position.set(side * (0.94 + d * 0.085), 0.115, 0.18 - d * 0.055);
      led.rotation.y = side * 0.48;
      root.add(led);

      const ledOuter = new THREE.Mesh(ledDotGeo, cyanStripMat);
      ledOuter.position.set(side * (1.72 + d * 0.095), 0.078, -0.34 - d * 0.06);
      ledOuter.rotation.y = side * 0.48;
      root.add(ledOuter);
    }

    // Glowing cyan energy line running along hull shoulder
    const shoulderStrip = new THREE.Mesh(stripGlowGeo, cyanStripMat);
    shoulderStrip.position.set(side * 0.48, 0.26, -0.15);
    shoulderStrip.rotation.y = side * 0.11;
    root.add(shoulderStrip);

    // Wingtip stabilizer blade & navigation beacon
    const tipPod = new THREE.Mesh(tipPodGeo, graphiteMat);
    tipPod.position.set(side * 3.04, 0.03, -0.96);
    root.add(tipPod);

    const tipFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.28, 0.56)), titaniumWhiteMat);
    tipFin.position.set(side * 3.06, 0.16, -1.04);
    tipFin.rotation.z = -side * 0.22;
    root.add(tipFin);

    const navBulb = new THREE.Mesh(navGeo, side === -1 ? navPortMat : navStbdMat);
    navBulb.position.set(side * 3.12, 0.05, -0.78);
    root.add(navBulb);

    // Auxiliary wing-root maneuvering thrusters with ribbed nozzle collars & micro petals
    const auxPod = new THREE.Mesh(auxNozzleGeo, graphiteMat);
    auxPod.position.set(side * 1.06, 0.01, -1.28);
    root.add(auxPod);

    const auxCollar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.105, 0.016, 8, 16)),
      silverAlloyMat,
    );
    auxCollar.position.set(side * 1.06, 0.01, -1.46);
    root.add(auxCollar);

    const auxPetalGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.014, 0.14));
    for (let ap = 0; ap < 8; ap++) {
      const ang = (ap / 8) * Math.PI * 2;
      const apPivot = new THREE.Group();
      apPivot.position.set(
        side * 1.06 + Math.cos(ang) * 0.095,
        0.01 + Math.sin(ang) * 0.095,
        -1.52,
      );
      apPivot.rotation.z = ang + Math.PI * 0.5;
      const petal = new THREE.Mesh(auxPetalGeo, ap % 2 === 0 ? graphiteMat : silverAlloyMat);
      petal.rotation.x = 0.18;
      apPivot.add(petal);
      root.add(apPivot);
    }

    const auxGlow = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.072, 0.014, 8, 16)),
      cyanVentMat,
    );
    auxGlow.position.set(side * 1.06, 0.01, -1.55);
    root.add(auxGlow);

    const auxPlume = new THREE.Mesh(auxPlumeGeo, afterburnerMat);
    auxPlume.position.set(side * 1.06, 0.01, -1.56);
    root.add(auxPlume);
    auxPlumes.push(auxPlume);
  }

  // Twin canted swept-BACK vertical stabilizers — compact, sculpted proportions matching fighter scale
  // Note: ExtrudeGeometry rotated by +Math.PI/2 around Y maps local +X -> -Z (backward/aft) and local +Z -> +X.
  const makeCenteredFinGeo = (
    pts: ReadonlyArray<[number, number]>,
    depth: number,
    bevelThickness: number,
    bevelSize: number,
    bevelSegments: number,
  ) => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments,
    });
    g.translate(0, 0, -depth * 0.5);
    g.rotateY(Math.PI * 0.5);
    g.computeVertexNormals();
    return trackGeo(g);
  };

  // Main swept-back blade: root front (-0.34, 0) -> swept back peak (+0.16, 0.48) -> trailing tip (+0.38, 0.44)
  const mainFinPts: ReadonlyArray<[number, number]> = [
    [-0.34, 0.0],
    [0.16, 0.48],
    [0.38, 0.44],
    [0.32, 0.16],
    [0.28, 0.0],
  ];
  const cheekPts: ReadonlyArray<[number, number]> = [
    [-0.16, 0.06],
    [0.14, 0.36],
    [0.28, 0.32],
    [0.22, 0.06],
  ];
  const rudderPts: ReadonlyArray<[number, number]> = [
    [0.21, 0.39],
    [0.36, 0.37],
    [0.3, 0.13],
    [0.18, 0.16],
  ];

  const finGeo = makeCenteredFinGeo(mainFinPts, 0.028, 0.008, 0.007, 2);
  const finCheekGeo = makeCenteredFinGeo(cheekPts, 0.012, 0.004, 0.004, 1);
  const finRudderGeo = makeCenteredFinGeo(rudderPts, 0.016, 0.004, 0.004, 1);

  const finRootFairingGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.056, 0.68));
  const finRootTrimGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.018, 0.54));
  const finTipCapGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.024, 0.24));
  const finHingeGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.018, 0.05));
  const finGlowStripGeo = trackGeo(new THREE.BoxGeometry(0.01, 0.21, 0.016));
  const finTrailBeaconGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.13, 0.018));

  // Exact swept leading-edge spar angle derived from (-0.34, 0) -> (+0.16, 0.48) in world (z, y) = (+0.34, 0) -> (-0.16, 0.48)
  const leadDz = -0.16 - 0.34;
  const leadDy = 0.48 - 0.0;
  const leadLen = Math.hypot(leadDz, leadDy);
  const leadTiltX = Math.atan2(leadDz, leadDy);
  const finLeadTrimGeo = trackGeo(new THREE.BoxGeometry(0.02, leadLen * 0.96, 0.038));
  const finLeadMidZ = (0.34 - 0.16) * 0.5;
  const finLeadMidY = 0.48 * 0.5;

  for (const side of [-1, 1]) {
    const finGroup = new THREE.Group();
    finGroup.position.set(side * 0.48, 0.27, -1.16);
    finGroup.rotation.z = -side * 0.36;
    finGroup.rotation.y = side * 0.05;

    // 1. Sculpted root fairing collar blending smoothly into aft carapace
    const rootFairing = new THREE.Mesh(finRootFairingGeo, darkCompositeMat);
    rootFairing.position.set(0, 0.012, 0.02);
    finGroup.add(rootFairing);

    const rootTrim = new THREE.Mesh(finRootTrimGeo, silverAlloyMat);
    rootTrim.position.set(0, 0.032, 0.01);
    finGroup.add(rootTrim);

    // 2. Primary compact swept-back graphite stabilizer blade
    const fin = new THREE.Mesh(finGeo, graphiteMat);
    fin.castShadow = true;
    finGroup.add(fin);

    // 3. Outer stepped titanium-white armor cheek plate
    const cheek = new THREE.Mesh(finCheekGeo, titaniumWhiteMat);
    cheek.position.set(side * 0.019, 0.006, 0);
    finGroup.add(cheek);

    // 4. Precision-aligned silver leading-edge blade trim
    const finTrim = new THREE.Mesh(finLeadTrimGeo, silverAlloyMat);
    finTrim.position.set(0, finLeadMidY, finLeadMidZ + 0.008);
    finTrim.rotation.x = leadTiltX;
    finGroup.add(finTrim);

    // 5. Articulated recessed silver rudder control flap + dark hinge brackets
    const rudder = new THREE.Mesh(finRudderGeo, silverAlloyMat);
    rudder.position.set(0, 0, -0.012);
    finGroup.add(rudder);

    for (const hy of [0.21, 0.32]) {
      const hinge = new THREE.Mesh(finHingeGeo, graphiteMat);
      hinge.position.set(0, hy, -0.2 - (hy - 0.21) * 0.32);
      finGroup.add(hinge);
    }

    // 6. Compact dorsal tip sensor cap + slim cyan flank strip + trailing amber strobe
    const tipCap = new THREE.Mesh(finTipCapGeo, titaniumWhiteMat);
    tipCap.position.set(0, 0.468, -0.27);
    tipCap.rotation.x = -0.18;
    finGroup.add(tipCap);

    const glowStrip = new THREE.Mesh(finGlowStripGeo, cyanVentMat);
    glowStrip.position.set(side * 0.025, 0.23, 0.06);
    glowStrip.rotation.x = leadTiltX * 0.9;
    finGroup.add(glowStrip);

    const trailBeacon = new THREE.Mesh(finTrailBeaconGeo, strobeMat);
    trailBeacon.position.set(side * 0.016, 0.27, -0.34);
    trailBeacon.rotation.x = 0.22;
    finGroup.add(trailBeacon);

    root.add(finGroup);
  }

  // Dorsal anti-collision beacon
  const strobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 8, 8)), strobeMat);
  strobe.position.set(0, 0.46, -1.48);
  root.add(strobe);

  // Articulated rear wing flaps
  const leftFlap = buildFlapPivot(-1);
  const rightFlap = buildFlapPivot(1);

  // =========================================================================
  // 5. MASSIVE MULTI-TIER REAR PROPULSION CLUSTER (HIGH-DETAIL VECTOR NOZZLES)
  // =========================================================================
  const outerRingGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.37, 0.52, 20));
  outerRingGeo.rotateX(Math.PI * 0.5);
  const heatRibGeo = trackGeo(new THREE.TorusGeometry(0.355, 0.018, 8, 24));
  const innerShroudGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.295, 0.44, 18, 1, true));
  innerShroudGeo.rotateX(Math.PI * 0.5);
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.305, 0.032, 10, 24));
  const rearLipGeo = trackGeo(new THREE.TorusGeometry(0.258, 0.02, 8, 24));
  const glowRingGeo = trackGeo(new THREE.TorusGeometry(0.222, 0.022, 8, 22));
  const innerGlowRingGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.012, 8, 18));
  const reactorDiscGeo = trackGeo(new THREE.CircleGeometry(0.21, 20));
  reactorDiscGeo.rotateY(Math.PI);
  const nozzlePetalOuterGeo = trackGeo(new THREE.BoxGeometry(0.105, 0.022, 0.31));
  const nozzlePetalInnerGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.016, 0.27));
  const actuatorRodGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.44, 8));
  actuatorRodGeo.rotateX(Math.PI * 0.5);
  const actuatorCollarGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8));
  actuatorCollarGeo.rotateX(Math.PI * 0.5);
  const vaneGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.016, 0.036));
  const statorHubGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.048, 0.12, 12));
  statorHubGeo.rotateX(Math.PI * 0.5);
  const cowlFairingGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.085, 0.38));

  const mainPlumeGeo = trackGeo(createFighterPlumeGeometry(0.245, 0.04, 2.65, 24, 16));
  const mainCoreGeo = trackGeo(createFighterPlumeGeometry(0.132, 0.018, 1.78, 18, 12));

  const mainPlumes: THREE.Mesh[] = [];
  const corePlumes: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const x = side * 0.42;
    const ny = 0.06;

    // Main engine nacelle housing + aft dorsal/ventral armor fairings
    const outer = new THREE.Mesh(outerRingGeo, graphiteMat);
    outer.position.set(x, ny, -1.72);
    root.add(outer);

    const topFairing = new THREE.Mesh(cowlFairingGeo, titaniumWhiteMat);
    topFairing.position.set(x, ny + 0.305, -1.62);
    topFairing.rotation.x = -0.14;
    root.add(topFairing);

    const botFairing = new THREE.Mesh(cowlFairingGeo, darkCompositeMat);
    botFairing.position.set(x, ny - 0.295, -1.62);
    botFairing.rotation.x = 0.14;
    root.add(botFairing);

    // 3 stepped corrugated heat-sink cooling ribs along outer barrel
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(heatRibGeo, r === 1 ? silverAlloyMat : darkCompositeMat);
      const rScale = 1.03 - r * 0.045;
      rib.position.set(x, ny, -1.56 - r * 0.15);
      rib.scale.set(rScale, rScale, 1.0);
      root.add(rib);
    }

    // Heavy titanium actuator collar ring
    const collar = new THREE.Mesh(collarGeo, silverAlloyMat);
    collar.position.set(x, ny, -1.96);
    root.add(collar);

    const shroud = new THREE.Mesh(innerShroudGeo, darkCompositeMat);
    shroud.position.set(x, ny, -1.96);
    root.add(shroud);

    // 12 radial articulated vectoring nozzle petals ("turkey feathers")
    for (let pIdx = 0; pIdx < 12; pIdx++) {
      const ang = (pIdx / 12) * Math.PI * 2;
      const isOuter = pIdx % 2 === 0;
      const rad = isOuter ? 0.292 : 0.268;
      const pPivot = new THREE.Group();
      pPivot.position.set(
        x + Math.cos(ang) * rad,
        ny + Math.sin(ang) * rad,
        -2.06,
      );
      pPivot.rotation.z = ang + Math.PI * 0.5;
      const petal = new THREE.Mesh(
        isOuter ? nozzlePetalOuterGeo : nozzlePetalInnerGeo,
        isOuter ? graphiteMat : silverAlloyMat,
      );
      petal.rotation.x = isOuter ? 0.2 : 0.25;
      pPivot.add(petal);
      root.add(pPivot);
    }

    // 4 external hydraulic vectoring actuator struts bridging nacelle ribs to petals
    for (let aIdx = 0; aIdx < 4; aIdx++) {
      const ang = (aIdx / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ax = x + Math.cos(ang) * 0.345;
      const ay = ny + Math.sin(ang) * 0.345;
      const rod = new THREE.Mesh(actuatorRodGeo, silverAlloyMat);
      rod.position.set(ax, ay, -1.86);
      root.add(rod);

      const piston = new THREE.Mesh(actuatorCollarGeo, graphiteMat);
      piston.position.set(ax, ay, -1.72);
      root.add(piston);
    }

    // Recessed turbine stator hub & 6 radial diffuser vanes inside nozzle throat
    const statorHub = new THREE.Mesh(statorHubGeo, graphiteMat);
    statorHub.position.set(x, ny, -2.01);
    root.add(statorHub);
    for (let v = 0; v < 3; v++) {
      const vane = new THREE.Mesh(vaneGeo, darkCompositeMat);
      vane.position.set(x, ny, -1.99);
      vane.rotation.z = (v / 3) * Math.PI;
      root.add(vane);
    }

    const rearLip = new THREE.Mesh(rearLipGeo, silverAlloyMat);
    rearLip.position.set(x, ny, -2.14);
    root.add(rearLip);

    const glowRing = new THREE.Mesh(glowRingGeo, cyanVentMat);
    glowRing.position.set(x, ny, -2.07);
    root.add(glowRing);

    const innerGlowRing = new THREE.Mesh(innerGlowRingGeo, blueCoreMat);
    innerGlowRing.position.set(x, ny, -2.06);
    root.add(innerGlowRing);

    const disc = new THREE.Mesh(reactorDiscGeo, nozzleCoreMat);
    disc.position.set(x, ny, -2.0);
    root.add(disc);

    const plume = new THREE.Mesh(mainPlumeGeo, afterburnerMat);
    plume.position.set(x, ny, -2.08);
    root.add(plume);
    mainPlumes.push(plume);

    const core = new THREE.Mesh(mainCoreGeo, plumeCoreMat);
    core.position.set(x, ny, -2.06);
    root.add(core);
    corePlumes.push(core);
  }

  // Central micro-stabilizer booster core with 8 micro vector petals & cooling ribs
  const centerPod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 16)).rotateX(Math.PI * 0.5),
    silverAlloyMat,
  );
  centerPod.position.set(0, 0.07, -1.86);
  root.add(centerPod);

  const centerCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.165, 0.022, 8, 18)),
    graphiteMat,
  );
  centerCollar.position.set(0, 0.07, -2.02);
  root.add(centerCollar);

  const centerPetalGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.014, 0.18));
  for (let cp = 0; cp < 8; cp++) {
    const ang = (cp / 8) * Math.PI * 2;
    const cpPivot = new THREE.Group();
    cpPivot.position.set(Math.cos(ang) * 0.145, 0.07 + Math.sin(ang) * 0.145, -2.1);
    cpPivot.rotation.z = ang + Math.PI * 0.5;
    const cPetal = new THREE.Mesh(centerPetalGeo, cp % 2 === 0 ? graphiteMat : silverAlloyMat);
    cPetal.rotation.x = 0.22;
    cpPivot.add(cPetal);
    root.add(cpPivot);
  }

  const centerDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.115, 16)).rotateY(Math.PI),
    nozzleCoreMat,
  );
  centerDisc.position.set(0, 0.07, -2.08);
  root.add(centerDisc);

  const centerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.125, 0.02, 8, 18)),
    cyanVentMat,
  );
  centerRing.position.set(0, 0.07, -2.11);
  root.add(centerRing);

  return {
    root,
    mainPlumes,
    corePlumes,
    auxPlumes,
    afterburnerMat,
    plumeCoreMat,
    nozzleCoreMat,
    cyanVentMat,
    cyanStripMat,
    blueCoreMat,
    titaniumWhiteMat,
    silverAlloyMat,
    graphiteMat,
    strobeMat,
    leftFlap,
    rightFlap,
    geometries,
    materials,
  };
}
