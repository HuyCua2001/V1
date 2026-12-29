import * as THREE from 'three';

export interface CruiserClassicUpgradePalette {
  hullMat: THREE.Material;
  silverMat: THREE.Material;
  graphiteMat: THREE.Material;
  carbonMat: THREE.Material;
  glowMat: THREE.Material;
  cobaltMat: THREE.Material;
  warmMat: THREE.Material;
  nozzleMat: THREE.Material;
  plumeMat: THREE.Material;
  haloMat: THREE.Material;
  plumeGeo: THREE.BufferGeometry;
  navPortMat: THREE.Material;
  navStbdMat: THREE.Material;
}

export interface CruiserEngineMountSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** Positive-scale explicitly mirrored extruded slab in XZ plane (+Z forward, +Y up, ±X span). */
function createMirroredWingSlab(
  pts: ReadonlyArray<[number, number]>,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
  sx: 1 | -1,
): THREE.ExtrudeGeometry {
  const ordered =
    sx === 1
      ? pts.map(([x, z]) => [x, z] as [number, number])
      : pts
          .slice()
          .reverse()
          .map(([x, z]) => [-x, z] as [number, number]);

  const shape = new THREE.Shape();
  shape.moveTo(ordered[0][0], ordered[0][1]);
  for (let i = 1; i < ordered.length; i++) shape.lineTo(ordered[i][0], ordered[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, depth * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Upright swept vertical fin extruded in YZ plane (+Y up, +Z forward) with thickness centered on X=0. */
function createVerticalFinGeo(
  pts: ReadonlyArray<[number, number]>,
  thickness: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds rugged, multi-layered mechanical wings for Ship Model 1 (Mẫu 1),
 * inspired by the Fighter's assembled armor plate construction:
 * - Chamfered primary titanium wing slab
 * - Dark graphite under-layer sub-frame peeking below/aft
 * - Two stepped upper titanium/silver armor plates with crisp bevel seams
 * - Outer leading-edge composite armor cuff
 * - Chordwise structural ribs & clamp brackets for tactile mechanical relief
 * - Mechanical energy conduit pipe bridging hull root to mid-wing
 * - Recessed under-wing energy cannon with cyan muzzle ring
 * - Dual 4-dot glowing cyan LED vent clusters
 * - Wingtip stabilizer pod, swept canted winglet fin & nav beacon
 * - Segmented trailing-edge flaps with dark hinge brackets & louvers
 *
 * Keeps exact footprint compatible with base hull & Tier II-VI evolutions.
 */
export function buildDetailedCruiserWings(
  parent: THREE.Group,
  p: CruiserClassicUpgradePalette,
  geometries: THREE.BufferGeometry[],
): void {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Base footprint matches original wingShape translated by zOff = -0.08
  const baseWingPts: ReadonlyArray<[number, number]> = [
    [0.34, 0.4],
    [0.95, 0.0],
    [1.78, -0.52],
    [1.86, -0.86],
    [1.18, -1.04],
    [0.86, -0.92],
    [0.38, -0.96],
  ];

  // Dark graphite under-layer structural sub-frame (slightly aft/outboard for stepped edge contrast)
  const underWingPts: ReadonlyArray<[number, number]> = [
    [0.42, 0.24],
    [1.68, -0.5],
    [1.78, -0.89],
    [1.14, -1.07],
    [0.44, -0.98],
  ];

  // Inner root raised armor plate
  const rootPlatePts: ReadonlyArray<[number, number]> = [
    [0.42, 0.34],
    [1.04, -0.06],
    [0.96, -0.68],
    [0.44, -0.78],
  ];

  // Mid-wing raised armor fairing
  const midPlatePts: ReadonlyArray<[number, number]> = [
    [1.08, -0.14],
    [1.56, -0.44],
    [1.48, -0.78],
    [1.02, -0.72],
  ];

  // Outer swept leading-edge dark armor cuff
  const cuffPlatePts: ReadonlyArray<[number, number]> = [
    [1.24, -0.19],
    [1.78, -0.52],
    [1.72, -0.66],
    [1.18, -0.34],
  ];

  // Swept wingtip canted stabilizer fin (not a box!)
  const tipFinPts: ReadonlyArray<[number, number]> = [
    [0.18, 0.0],
    [-0.14, 0.24],
    [-0.32, 0.21],
    [-0.22, 0.0],
  ];

  const ribGeo = track(new THREE.BoxGeometry(0.055, 0.036, 0.62));
  const ribCapGeo = track(new THREE.BoxGeometry(0.082, 0.022, 0.1));
  const conduitGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.96, 8));
  conduitGeo.rotateZ(Math.PI * 0.5);
  const clampGeo = track(new THREE.BoxGeometry(0.038, 0.036, 0.048));
  const cannonHousingGeo = track(new THREE.BoxGeometry(0.11, 0.072, 0.44));
  const wingCannonGeo = track(new THREE.CylinderGeometry(0.02, 0.027, 0.72, 8));
  wingCannonGeo.rotateX(Math.PI * 0.5);
  const muzzleRingGeo = track(new THREE.TorusGeometry(0.026, 0.0065, 6, 12));
  const ledDotGeo = track(new THREE.BoxGeometry(0.032, 0.015, 0.052));
  const tipPodGeo = track(new THREE.CylinderGeometry(0.042, 0.052, 0.58, 10));
  tipPodGeo.rotateX(Math.PI * 0.5);
  const tipPodCollarGeo = track(new THREE.BoxGeometry(0.078, 0.088, 0.22));
  const navGeo = track(new THREE.SphereGeometry(0.028, 8, 8));
  const tipFinGeo = track(createVerticalFinGeo(tipFinPts, 0.024, 0.007, 0.007, 1));
  const flapGeo = track(new THREE.BoxGeometry(0.46, 0.024, 0.13));
  const hingeGeo = track(new THREE.BoxGeometry(0.034, 0.032, 0.095));
  const louverGeo = track(new THREE.BoxGeometry(0.18, 0.016, 0.028));
  const sparGeo = track(new THREE.BoxGeometry(0.54, 0.024, 0.046));
  const auxRootHousingGeo = track(new THREE.CylinderGeometry(0.058, 0.074, 0.24, 10));
  auxRootHousingGeo.rotateX(Math.PI * 0.5);
  const auxRootCollarGeo = track(new THREE.TorusGeometry(0.064, 0.01, 6, 14));
  const auxRootGlowGeo = track(new THREE.TorusGeometry(0.044, 0.0085, 6, 14));
  const auxRootPetalGeo = track(new THREE.BoxGeometry(0.022, 0.009, 0.075));

  for (const sx of [-1, 1] as const) {
    // 1. Primary sculpted titanium wing slab
    const baseWing = new THREE.Mesh(
      track(createMirroredWingSlab(baseWingPts, 0.05, 0.016, 0.018, 2, sx)),
      p.hullMat,
    );
    baseWing.position.y = -0.015;
    parent.add(baseWing);

    // 2. Dark graphite under-layer sub-frame
    const underWing = new THREE.Mesh(
      track(createMirroredWingSlab(underWingPts, 0.038, 0.01, 0.012, 1, sx)),
      p.graphiteMat,
    );
    underWing.position.y = -0.046;
    parent.add(underWing);

    // 3. Stepped upper titanium root armor plate
    const rootPlate = new THREE.Mesh(
      track(createMirroredWingSlab(rootPlatePts, 0.028, 0.01, 0.01, 1, sx)),
      p.silverMat,
    );
    rootPlate.position.y = 0.018;
    parent.add(rootPlate);

    // 4. Stepped mid-wing raised fairing plate
    const midPlate = new THREE.Mesh(
      track(createMirroredWingSlab(midPlatePts, 0.024, 0.008, 0.009, 1, sx)),
      p.hullMat,
    );
    midPlate.position.y = 0.016;
    parent.add(midPlate);

    // 5. Outer leading-edge dark armor cuff
    const cuffPlate = new THREE.Mesh(
      track(createMirroredWingSlab(cuffPlatePts, 0.026, 0.008, 0.008, 1, sx)),
      p.graphiteMat,
    );
    cuffPlate.position.y = 0.019;
    parent.add(cuffPlate);

    // 6. Chordwise structural reinforcement ribs + bolt clamps (rugged assembled feel)
    const ribSpecs: ReadonlyArray<{ x: number; z: number; lenScale: number; y: number }> = [
      { x: 0.72, z: -0.34, lenScale: 1.08, y: 0.038 },
      { x: 1.05, z: -0.48, lenScale: 0.86, y: 0.036 },
      { x: 1.38, z: -0.62, lenScale: 0.56, y: 0.034 },
    ];
    for (const rs of ribSpecs) {
      const rib = new THREE.Mesh(ribGeo, p.graphiteMat);
      rib.position.set(sx * rs.x, rs.y, rs.z);
      rib.scale.z = rs.lenScale;
      parent.add(rib);

      for (const czOff of [-0.22, 0.22]) {
        const cap = new THREE.Mesh(ribCapGeo, p.silverMat);
        cap.position.set(sx * rs.x, rs.y + 0.012, rs.z + czOff * rs.lenScale);
        parent.add(cap);
      }
    }

    // Spanwise diagonal armor spar tying root plate into outer wing
    const spar = new THREE.Mesh(sparGeo, p.carbonMat);
    spar.position.set(sx * 1.18, 0.035, -0.68);
    spar.rotation.y = sx * 0.14;
    parent.add(spar);

    // 7. Exposed mechanical hydraulic conduit pipe running from hull root into wing
    const conduit = new THREE.Mesh(conduitGeo, p.silverMat);
    conduit.position.set(sx * 0.96, 0.044, -0.34);
    conduit.rotation.y = sx * 0.44;
    parent.add(conduit);

    for (const ct of [-0.32, 0.0, 0.32]) {
      const clamp = new THREE.Mesh(clampGeo, p.graphiteMat);
      clamp.position.set(
        sx * (0.96 + ct * Math.cos(0.44)),
        0.046,
        -0.34 - ct * Math.sin(0.44),
      );
      clamp.rotation.y = sx * 0.44;
      parent.add(clamp);
    }

    // 8. Under-wing recessed energy cannon pod + silver barrel + cyan muzzle ring
    const cHousing = new THREE.Mesh(cannonHousingGeo, p.graphiteMat);
    cHousing.position.set(sx * 1.12, -0.056, -0.26);
    parent.add(cHousing);

    const cannon = new THREE.Mesh(wingCannonGeo, p.silverMat);
    cannon.position.set(sx * 1.12, -0.056, 0.02);
    parent.add(cannon);

    const muzzleRing = new THREE.Mesh(muzzleRingGeo, p.glowMat);
    muzzleRing.position.set(sx * 1.12, -0.056, 0.38);
    parent.add(muzzleRing);

    // 9. Dual 4-dot glowing cyan LED vent clusters (echoing Fighter Skin 2)
    for (let d = 0; d < 4; d++) {
      const ledIn = new THREE.Mesh(ledDotGeo, p.glowMat);
      ledIn.position.set(sx * (0.58 + d * 0.088), 0.054, 0.14 - d * 0.055);
      ledIn.rotation.y = sx * 0.52;
      parent.add(ledIn);

      const ledOut = new THREE.Mesh(ledDotGeo, p.glowMat);
      ledOut.position.set(sx * (1.22 + d * 0.088), 0.052, -0.24 - d * 0.056);
      ledOut.rotation.y = sx * 0.52;
      parent.add(ledOut);
    }

    // Cooling louver slats on aft root deck
    for (let lv = 0; lv < 4; lv++) {
      const slat = new THREE.Mesh(louverGeo, p.carbonMat);
      slat.position.set(sx * 0.68, 0.044, -0.62 - lv * 0.068);
      parent.add(slat);
    }

    // 10. Wingtip stabilizer pod, canted swept winglet fin & nav beacon
    const tipPod = new THREE.Mesh(tipPodGeo, p.graphiteMat);
    tipPod.position.set(sx * 1.84, -0.004, -0.68);
    parent.add(tipPod);

    const tipCollar = new THREE.Mesh(tipPodCollarGeo, p.silverMat);
    tipCollar.position.set(sx * 1.83, -0.004, -0.62);
    parent.add(tipCollar);

    const tipFin = new THREE.Mesh(tipFinGeo, p.hullMat);
    tipFin.position.set(sx * 1.85, 0.018, -0.68);
    tipFin.rotation.z = -sx * 0.24;
    parent.add(tipFin);

    const navBulb = new THREE.Mesh(navGeo, sx < 0 ? p.navPortMat : p.navStbdMat);
    navBulb.position.set(sx * 1.89, 0.008, -0.44);
    parent.add(navBulb);

    // 11. Segmented trailing-edge control flaps + hinge brackets
    const flap = new THREE.Mesh(flapGeo, p.silverMat);
    flap.position.set(sx * 1.48, -0.012, -0.94);
    flap.rotation.y = sx * 0.24;
    parent.add(flap);

    for (const hOff of [-0.15, 0.15]) {
      const hinge = new THREE.Mesh(hingeGeo, p.graphiteMat);
      hinge.position.set(
        sx * (1.48 + hOff * Math.cos(0.24)),
        0.002,
        -0.91 - hOff * Math.sin(0.24),
      );
      hinge.rotation.y = sx * 0.24;
      parent.add(hinge);
    }

    // 12. Auxiliary wing-root maneuvering thruster housing with micro vector petals
    const auxHouse = new THREE.Mesh(auxRootHousingGeo, p.graphiteMat);
    auxHouse.position.set(sx * 1.0, -0.018, -0.9);
    parent.add(auxHouse);

    const auxCollar = new THREE.Mesh(auxRootCollarGeo, p.silverMat);
    auxCollar.position.set(sx * 1.0, -0.018, -1.01);
    parent.add(auxCollar);

    for (let ap = 0; ap < 8; ap++) {
      const ang = (ap / 8) * Math.PI * 2;
      const apPivot = new THREE.Group();
      apPivot.position.set(
        sx * 1.0 + Math.cos(ang) * 0.056,
        -0.018 + Math.sin(ang) * 0.056,
        -1.035,
      );
      apPivot.rotation.z = ang + Math.PI * 0.5;
      const petal = new THREE.Mesh(auxRootPetalGeo, ap % 2 === 0 ? p.graphiteMat : p.silverMat);
      petal.rotation.x = 0.2;
      apPivot.add(petal);
      parent.add(apPivot);
    }

    const auxGlow = new THREE.Mesh(auxRootGlowGeo, p.glowMat);
    auxGlow.position.set(sx * 1.0, -0.018, -1.045);
    parent.add(auxGlow);
  }
}

/**
 * Replaces the rectangular box tail fins on Ship Model 1 (Mẫu 1) with sleek,
 * canted, angular swept vertical stabilizers modeled with sculpted root fairings,
 * layered armor cheek plates, aligned silver leading-edge blade trim, rudder seam,
 * dorsal cap, and recessed glowing accent strips.
 */
export function buildDetailedCruiserTailFins(
  parent: THREE.Group,
  p: CruiserClassicUpgradePalette,
  geometries: THREE.BufferGeometry[],
): void {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Main swept vertical stabilizer profile in (z, y) coordinates (+Z forward, +Y up)
  const mainFinPts: ReadonlyArray<[number, number]> = [
    [0.34, 0.0],
    [-0.24, 0.56],
    [-0.44, 0.5],
    [-0.36, 0.2],
    [-0.4, 0.0],
  ];

  // Layered stepped armor plate resting on the outer face of each fin
  const cheekPlatePts: ReadonlyArray<[number, number]> = [
    [0.14, 0.08],
    [-0.2, 0.42],
    [-0.34, 0.36],
    [-0.28, 0.08],
  ];

  // Sculpted trailing rudder flap panel
  const rudderPts: ReadonlyArray<[number, number]> = [
    [-0.27, 0.46],
    [-0.41, 0.42],
    [-0.34, 0.16],
    [-0.22, 0.2],
  ];

  const mainFinGeo = track(createVerticalFinGeo(mainFinPts, 0.042, 0.011, 0.01, 2));
  const cheekPlateGeo = track(createVerticalFinGeo(cheekPlatePts, 0.018, 0.005, 0.006, 1));
  const rudderGeo = track(createVerticalFinGeo(rudderPts, 0.024, 0.005, 0.005, 1));

  // Root mounting fairing collar blending fin solidly into rear deck
  const rootFairingGeo = track(new THREE.BoxGeometry(0.095, 0.075, 0.78));
  const rootTrimGeo = track(new THREE.BoxGeometry(0.112, 0.022, 0.62));
  const tipCapGeo = track(new THREE.BoxGeometry(0.046, 0.03, 0.24));
  const hingeGeo = track(new THREE.BoxGeometry(0.046, 0.024, 0.06));
  const edgeLedGeo = track(new THREE.BoxGeometry(0.018, 0.19, 0.022));

  // Compute EXACT swept leading-edge spar length & slope from mainFinPts[0] -> mainFinPts[1]
  const dz = -0.24 - 0.34;
  const dy = 0.56 - 0.0;
  const leadLen = Math.hypot(dz, dy);
  const leadTiltX = Math.atan2(dz, dy); // rotate +Y cylinder/box onto (0, dy, dz)
  const leadTrimGeo = track(new THREE.BoxGeometry(0.028, leadLen * 0.96, 0.056));
  const leadMidZ = (0.34 + -0.24) * 0.5;
  const leadMidY = (0.0 + 0.56) * 0.5;

  for (const sx of [-1, 1] as const) {
    const finGroup = new THREE.Group();
    finGroup.position.set(sx * 0.35, 0.135, -0.94);
    finGroup.rotation.z = -sx * 0.4;
    finGroup.rotation.y = sx * 0.06;

    // 1. Root fairing collar
    const rootFairing = new THREE.Mesh(rootFairingGeo, p.carbonMat);
    rootFairing.position.set(0, 0.012, -0.04);
    finGroup.add(rootFairing);

    const rootTrim = new THREE.Mesh(rootTrimGeo, p.silverMat);
    rootTrim.position.set(0, 0.034, -0.05);
    finGroup.add(rootTrim);

    // 2. Primary sculpted dark graphite fin blade
    const mainFin = new THREE.Mesh(mainFinGeo, p.graphiteMat);
    finGroup.add(mainFin);

    // 3. Outer face stepped titanium cheek armor plate
    const cheek = new THREE.Mesh(cheekPlateGeo, p.hullMat);
    cheek.position.set(sx * 0.026, 0.01, 0);
    finGroup.add(cheek);

    // 4. Precision-aligned silver leading-edge spar blade
    const leadTrim = new THREE.Mesh(leadTrimGeo, p.silverMat);
    leadTrim.position.set(0, leadMidY, leadMidZ + 0.012);
    leadTrim.rotation.x = leadTiltX;
    finGroup.add(leadTrim);

    // 5. Recessed rudder control surface + hinge brackets
    const rudder = new THREE.Mesh(rudderGeo, p.silverMat);
    rudder.position.set(0, 0.0, -0.015);
    finGroup.add(rudder);

    for (const hy of [0.24, 0.38]) {
      const hinge = new THREE.Mesh(hingeGeo, p.graphiteMat);
      hinge.position.set(0, hy, -0.25 - (hy - 0.24) * 0.35);
      finGroup.add(hinge);
    }

    // 6. Dorsal sensor cap & glowing trailing-edge accent LED
    const tipCap = new THREE.Mesh(tipCapGeo, p.hullMat);
    tipCap.position.set(0, 0.54, -0.34);
    tipCap.rotation.x = -0.28;
    finGroup.add(tipCap);

    const edgeLed = new THREE.Mesh(edgeLedGeo, p.warmMat);
    edgeLed.position.set(sx * 0.024, 0.31, -0.39);
    edgeLed.rotation.x = 0.24;
    finGroup.add(edgeLed);

    const cobaltStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.012, 0.24, 0.022)),
      p.glowMat,
    );
    cobaltStrip.position.set(sx * 0.036, 0.26, -0.06);
    cobaltStrip.rotation.x = leadTiltX * 0.85;
    finGroup.add(cobaltStrip);

    parent.add(finGroup);
  }
}

/**
 * Replaces Ship Model 1's plain Lathe bells with high-detail multi-tier vector nozzles
 * matching the Fighter Skin 2 propulsion cluster:
 * - Outer nacelle housing & optional dorsal/ventral cowling fairings
 * - 3 stepped corrugated heat-sink cooling ribs
 * - Heavy titanium actuator collar ring & inner dark shroud
 * - Radial articulated vectoring nozzle petals ("turkey feathers")
 * - 4 external hydraulic vectoring actuator rods with piston collars
 * - Recessed turbine stator hub & 3 radial diffuser vanes
 * - Metallic rear lip ring, cyan inner glow ring & nozzle core
 * - Existing animated plume & halo cones wired straight into caller arrays
 */
export function buildDetailedCruiserExhaustCluster(
  parent: THREE.Group,
  engineMounts: ReadonlyArray<CruiserEngineMountSpec>,
  p: CruiserClassicUpgradePalette,
  geometries: THREE.BufferGeometry[],
  outPlumes: THREE.Mesh[],
  outHalos: THREE.Mesh[],
  outWeights: number[],
  outNozzles: THREE.Vector3[],
): void {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Normalized unit-scale vector nozzle geometries (matches Fighter Skin 2 proportions at ~0.38x)
  const outerHousingGeo = track(new THREE.CylinderGeometry(0.128, 0.146, 0.24, 18));
  outerHousingGeo.rotateX(Math.PI * 0.5);
  const heatRibGeo = track(new THREE.TorusGeometry(0.142, 0.008, 7, 20));
  const collarGeo = track(new THREE.TorusGeometry(0.126, 0.014, 8, 20));
  const innerShroudGeo = track(new THREE.CylinderGeometry(0.098, 0.118, 0.19, 16, 1, true));
  innerShroudGeo.rotateX(Math.PI * 0.5);
  const rearLipGeo = track(new THREE.TorusGeometry(0.106, 0.009, 7, 20));
  const glowRingGeo = track(new THREE.TorusGeometry(0.09, 0.01, 7, 18));
  const innerGlowRingGeo = track(new THREE.TorusGeometry(0.058, 0.006, 6, 16));
  const reactorDiscGeo = track(new THREE.CircleGeometry(0.088, 18));
  reactorDiscGeo.rotateY(Math.PI);

  const petalOuterGeo = track(new THREE.BoxGeometry(0.044, 0.01, 0.132));
  const petalInnerGeo = track(new THREE.BoxGeometry(0.03, 0.0075, 0.118));
  const actuatorRodGeo = track(new THREE.CylinderGeometry(0.008, 0.0095, 0.185, 7));
  actuatorRodGeo.rotateX(Math.PI * 0.5);
  const actuatorCollarGeo = track(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 7));
  actuatorCollarGeo.rotateX(Math.PI * 0.5);
  const vaneGeo = track(new THREE.BoxGeometry(0.155, 0.0075, 0.016));
  const statorHubGeo = track(new THREE.CylinderGeometry(0.028, 0.02, 0.055, 10));
  statorHubGeo.rotateX(Math.PI * 0.5);
  const cowlFairingGeo = track(new THREE.BoxGeometry(0.175, 0.036, 0.17));

  for (const em of engineMounts) {
    const isPrimary = em.scale >= 1.2;
    const petalCount = em.scale >= 0.9 ? 12 : 8;

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(em.x, em.y, em.z);
    nozzleGroup.scale.setScalar(em.scale);

    // Outer nacelle barrel
    const outer = new THREE.Mesh(outerHousingGeo, p.graphiteMat);
    outer.position.set(0, 0, 0.02);
    nozzleGroup.add(outer);

    // Dorsal & ventral armor cowling fairings on main central thrusters
    if (isPrimary) {
      const topFairing = new THREE.Mesh(cowlFairingGeo, p.hullMat);
      topFairing.position.set(0, 0.125, 0.055);
      topFairing.rotation.x = -0.14;
      nozzleGroup.add(topFairing);

      const botFairing = new THREE.Mesh(cowlFairingGeo, p.carbonMat);
      botFairing.position.set(0, -0.122, 0.055);
      botFairing.rotation.x = 0.14;
      nozzleGroup.add(botFairing);
    }

    // 3 stepped corrugated heat-sink cooling ribs
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(heatRibGeo, r === 1 ? p.silverMat : p.carbonMat);
      const rScale = 1.04 - r * 0.045;
      rib.position.set(0, 0, 0.08 - r * 0.062);
      rib.scale.set(rScale, rScale, 1.0);
      nozzleGroup.add(rib);
    }

    // Heavy titanium actuator collar ring + inner dark shroud
    const collar = new THREE.Mesh(collarGeo, p.silverMat);
    collar.position.set(0, 0, -0.078);
    nozzleGroup.add(collar);

    const shroud = new THREE.Mesh(innerShroudGeo, p.carbonMat);
    shroud.position.set(0, 0, -0.085);
    nozzleGroup.add(shroud);

    // Radial articulated vectoring nozzle petals ("turkey feathers")
    for (let pIdx = 0; pIdx < petalCount; pIdx++) {
      const ang = (pIdx / petalCount) * Math.PI * 2;
      const isOuter = pIdx % 2 === 0;
      const rad = isOuter ? 0.118 : 0.107;
      const pPivot = new THREE.Group();
      pPivot.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, -0.122);
      pPivot.rotation.z = ang + Math.PI * 0.5;
      const petal = new THREE.Mesh(
        isOuter ? petalOuterGeo : petalInnerGeo,
        isOuter ? p.graphiteMat : p.silverMat,
      );
      petal.rotation.x = isOuter ? 0.2 : 0.25;
      pPivot.add(petal);
      nozzleGroup.add(pPivot);
    }

    // 4 external hydraulic vectoring actuator rods + piston collars
    if (em.scale >= 0.85) {
      for (let aIdx = 0; aIdx < 4; aIdx++) {
        const ang = (aIdx / 4) * Math.PI * 2 + Math.PI * 0.25;
        const ax = Math.cos(ang) * 0.14;
        const ay = Math.sin(ang) * 0.14;
        const rod = new THREE.Mesh(actuatorRodGeo, p.silverMat);
        rod.position.set(ax, ay, -0.038);
        nozzleGroup.add(rod);

        const piston = new THREE.Mesh(actuatorCollarGeo, p.graphiteMat);
        piston.position.set(ax, ay, 0.02);
        nozzleGroup.add(piston);
      }
    }

    // Recessed turbine stator hub & 3 radial diffuser vanes inside nozzle throat
    const statorHub = new THREE.Mesh(statorHubGeo, p.graphiteMat);
    statorHub.position.set(0, 0, -0.1);
    nozzleGroup.add(statorHub);
    for (let v = 0; v < 3; v++) {
      const vane = new THREE.Mesh(vaneGeo, p.carbonMat);
      vane.position.set(0, 0, -0.095);
      vane.rotation.z = (v / 3) * Math.PI;
      nozzleGroup.add(vane);
    }

    // Rear metallic lip & nested cyan inner glow rings + reactor core disc
    const rearLip = new THREE.Mesh(rearLipGeo, p.silverMat);
    rearLip.position.set(0, 0, -0.156);
    nozzleGroup.add(rearLip);

    const glowRing = new THREE.Mesh(glowRingGeo, p.glowMat);
    glowRing.position.set(0, 0, -0.13);
    nozzleGroup.add(glowRing);

    const innerGlowRing = new THREE.Mesh(innerGlowRingGeo, p.cobaltMat);
    innerGlowRing.position.set(0, 0, -0.124);
    nozzleGroup.add(innerGlowRing);

    const disc = new THREE.Mesh(reactorDiscGeo, p.nozzleMat);
    disc.position.set(0, 0, -0.095);
    nozzleGroup.add(disc);

    parent.add(nozzleGroup);

    // Wire existing animated thrust plume & halo cones directly to caller arrays
    const plumeZ = em.z - 0.145 * em.scale;
    const shaderPlume = new THREE.Mesh(p.plumeGeo, p.plumeMat);
    shaderPlume.position.set(em.x, em.y, plumeZ);
    shaderPlume.scale.setScalar(em.scale);
    parent.add(shaderPlume);
    outPlumes.push(shaderPlume);

    const haloPlume = new THREE.Mesh(p.plumeGeo, p.haloMat);
    haloPlume.position.set(em.x, em.y, plumeZ);
    haloPlume.scale.set(em.scale * 1.12, em.scale * 1.12, em.scale * 1.08);
    parent.add(haloPlume);
    outHalos.push(haloPlume);

    outWeights.push(em.scale);
    outNozzles.push(new THREE.Vector3(em.x, em.y, plumeZ - 0.06 * em.scale));
  }
}

/**
 * Upgrades the twin forward bow cannons of Ship Model 1 (Mẫu 1) from plain cylinders/boxes
 * into multi-stage electromagnetic rail-cannons with armored breech housings, recoil buffers,
 * ribbed cooling jackets, twin parallel silver accelerator rails, recessed plasma charge strips,
 * slotted muzzle brakes, under-barrel targeting pods, and root power conduits.
 *
 * Keeps exact muzzle firing coordinates at (±0.44, -0.02, 1.61).
 */
export function buildDetailedCruiserBowCannons(
  parent: THREE.Group,
  p: CruiserClassicUpgradePalette,
  geometries: THREE.BufferGeometry[],
  outMuzzles: THREE.Object3D[],
): void {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const breechBodyGeo = track(new THREE.BoxGeometry(0.132, 0.105, 0.56));
  const breechTopCapGeo = track(new THREE.BoxGeometry(0.108, 0.032, 0.44));
  const breechCheekGeo = track(new THREE.BoxGeometry(0.026, 0.072, 0.38));
  const recoilCylGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8));
  recoilCylGeo.rotateX(Math.PI * 0.5);
  const coreBarrelGeo = track(new THREE.CylinderGeometry(0.022, 0.028, 1.06, 10));
  coreBarrelGeo.rotateX(Math.PI * 0.5);
  const railBarGeo = track(new THREE.BoxGeometry(0.022, 0.026, 0.88));
  const coolCollarGeo = track(new THREE.BoxGeometry(0.094, 0.078, 0.034));
  const plasmaStripGeo = track(new THREE.BoxGeometry(0.014, 0.016, 0.72));
  const muzzleBodyGeo = track(new THREE.BoxGeometry(0.088, 0.074, 0.13));
  const muzzleRingGeo = track(new THREE.TorusGeometry(0.028, 0.0075, 7, 14));
  const sensorPodGeo = track(new THREE.BoxGeometry(0.052, 0.032, 0.28));
  const sensorLensGeo = track(new THREE.SphereGeometry(0.014, 8, 8));
  const conduitPipeGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8));
  conduitPipeGeo.rotateX(Math.PI * 0.5);

  for (const sx of [-1, 1] as const) {
    const gun = new THREE.Group();
    gun.position.set(sx * 0.44, -0.02, 0);

    // Armored breech housing + bright upper cap + sloped cheek armor
    const breech = new THREE.Mesh(breechBodyGeo, p.graphiteMat);
    breech.position.set(0, 0, 0.8);
    gun.add(breech);

    const topCap = new THREE.Mesh(breechTopCapGeo, p.silverMat);
    topCap.position.set(0, 0.064, 0.78);
    gun.add(topCap);

    for (const cs of [-1, 1]) {
      const cheek = new THREE.Mesh(breechCheekGeo, p.hullMat);
      cheek.position.set(cs * 0.068, 0.006, 0.84);
      cheek.rotation.z = cs * 0.16;
      gun.add(cheek);

      const recoil = new THREE.Mesh(recoilCylGeo, p.silverMat);
      recoil.position.set(cs * 0.044, -0.028, 0.96);
      gun.add(recoil);
    }

    // Root armored power conduit feeding gun breech from bow hull
    const conduit = new THREE.Mesh(conduitPipeGeo, p.silverMat);
    conduit.position.set(-sx * 0.032, 0.058, 0.46);
    conduit.rotation.y = sx * 0.18;
    gun.add(conduit);

    // Central rifled barrel core
    const core = new THREE.Mesh(coreBarrelGeo, p.carbonMat);
    core.position.set(0, 0, 1.08);
    gun.add(core);

    // Twin parallel silver electromagnetic accelerator rails (top & bottom)
    for (const ry of [-0.034, 0.034]) {
      const rail = new THREE.Mesh(railBarGeo, p.silverMat);
      rail.position.set(0, ry, 1.18);
      gun.add(rail);
    }

    // Lateral glowing plasma accelerator charging strips
    for (const lx of [-0.028, 0.028]) {
      const strip = new THREE.Mesh(plasmaStripGeo, p.glowMat);
      strip.position.set(lx, 0, 1.18);
      gun.add(strip);
    }

    // 4 stepped heat-sink cooling jacket collars along barrel
    for (let c = 0; c < 4; c++) {
      const collar = new THREE.Mesh(coolCollarGeo, c % 2 === 0 ? p.graphiteMat : p.silverMat);
      const scaleT = 1.02 - c * 0.05;
      collar.position.set(0, 0, 1.08 + c * 0.115);
      collar.scale.set(scaleT, scaleT, 1);
      gun.add(collar);
    }

    // Heavy slotted muzzle brake + cyan discharge ring at exact firing tip
    const muzzleBrake = new THREE.Mesh(muzzleBodyGeo, p.graphiteMat);
    muzzleBrake.position.set(0, 0, 1.54);
    gun.add(muzzleBrake);

    const muzzleRing = new THREE.Mesh(muzzleRingGeo, p.glowMat);
    muzzleRing.position.set(0, 0, 1.605);
    gun.add(muzzleRing);

    // Under-barrel rangefinder / targeting laser pod
    const sensorPod = new THREE.Mesh(sensorPodGeo, p.graphiteMat);
    sensorPod.position.set(sx * 0.015, -0.068, 1.04);
    gun.add(sensorPod);

    const sensorLens = new THREE.Mesh(sensorLensGeo, p.glowMat);
    sensorLens.position.set(sx * 0.015, -0.068, 1.185);
    gun.add(sensorLens);

    const fwdMuzzle = new THREE.Object3D();
    fwdMuzzle.position.set(0, 0, 1.61);
    gun.add(fwdMuzzle);
    outMuzzles.push(fwdMuzzle);

    parent.add(gun);
  }
}

/**
 * Adds crisp bright silver alloy surface plates (matching Fighter Skin 2 silverAlloyMat)
 * onto the paired upper dorsal blocks of Ship Model 1 (Mẫu 1):
 * - Left & right upper armored sponson blocks over the broadsides
 * - Left & right rear angled armored spine blocks flanking the command bridge
 * - Left & right lateral bridge sensor wing blocks
 */
export function buildCruiserUpperSilverAccents(
  parent: THREE.Group,
  p: CruiserClassicUpgradePalette,
  geometries: THREE.BufferGeometry[],
): void {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // 1. Twin upper shoulder sponson blocks (x = ±0.54, y = 0.165, z = 0.02)
  const shoulderCapPts: ReadonlyArray<[number, number]> = [
    [0.48, 0.34],
    [0.63, 0.14],
    [0.65, -0.34],
    [0.54, -0.52],
    [0.48, -0.44],
  ];
  const shoulderTrimGeo = track(new THREE.BoxGeometry(0.032, 0.024, 0.56));
  const shoulderHatchGeo = track(new THREE.BoxGeometry(0.11, 0.018, 0.14));
  const chevronGeo = track(new THREE.BoxGeometry(0.095, 0.014, 0.028));

  // 2. Twin rear angled dorsal spine blocks behind bridge (x = ±0.24, y = 0.30, z = -0.78)
  const spineCapGeo = track(new THREE.BoxGeometry(0.068, 0.24, 0.11));
  const spineBandGeo = track(new THREE.BoxGeometry(0.078, 0.028, 0.215));
  const spineSideGeo = track(new THREE.BoxGeometry(0.016, 0.19, 0.14));

  // 3. Lower bridge flank silver trim strip
  const bridgeFlankStripGeo = track(new THREE.BoxGeometry(0.022, 0.022, 0.26));

  for (const sx of [-1, 1] as const) {
    // Upper sponson beveled silver cap plate
    const sCap = new THREE.Mesh(
      track(createMirroredWingSlab(shoulderCapPts, 0.02, 0.008, 0.008, 1, sx)),
      p.silverMat,
    );
    sCap.position.y = 0.205;
    parent.add(sCap);

    // Outer silver flank bevel strip on sponson block
    const sTrim = new THREE.Mesh(shoulderTrimGeo, p.silverMat);
    sTrim.position.set(sx * 0.68, 0.172, -0.08);
    sTrim.rotation.z = -sx * 0.26;
    parent.add(sTrim);

    // Raised silver service hatch & angled louver chevrons
    const hatch = new THREE.Mesh(shoulderHatchGeo, p.silverMat);
    hatch.position.set(sx * 0.56, 0.228, -0.34);
    parent.add(hatch);

    for (let i = 0; i < 3; i++) {
      const ch = new THREE.Mesh(chevronGeo, p.silverMat);
      ch.position.set(sx * 0.58, 0.228, 0.18 - i * 0.09);
      ch.rotation.y = sx * 0.26;
      parent.add(ch);
    }

    // Rear angled dorsal spine blocks — bright silver sloped fascia, clamp bands & side plate
    const spineGroup = new THREE.Group();
    spineGroup.position.set(sx * 0.24, 0.3, -0.78);
    spineGroup.rotation.x = -0.24;

    const spineCap = new THREE.Mesh(spineCapGeo, p.silverMat);
    spineCap.position.set(0, 0.01, -0.055);
    spineGroup.add(spineCap);

    for (const by of [-0.07, 0.07]) {
      const band = new THREE.Mesh(spineBandGeo, p.silverMat);
      band.position.set(0, by, 0);
      spineGroup.add(band);
    }

    const sidePlate = new THREE.Mesh(spineSideGeo, p.silverMat);
    sidePlate.position.set(sx * 0.036, 0, -0.01);
    spineGroup.add(sidePlate);

    parent.add(spineGroup);

    // Lower bridge deck cheek trim
    const bfStrip = new THREE.Mesh(bridgeFlankStripGeo, p.silverMat);
    bfStrip.position.set(sx * 0.295, 0.345, -0.44);
    parent.add(bfStrip);
  }
}
