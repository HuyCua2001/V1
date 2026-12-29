import * as THREE from 'three';

export interface FortressEnginePalette {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  gunmetalMat: THREE.Material;
  carbonMat: THREE.Material;
  cobaltMat: THREE.Material;
  glowMat: THREE.Material;
  nozzleCoreMat: THREE.Material;
}

export interface FortressEngineMountSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** Length of the forward structural housing extending toward +Z into the hull/manifold */
  housingDepth: number;
  /** Slight vertical housing collar scale */
  hasSideStruts?: boolean;
  /** Optional lateral support arm linking outboard pod solidly inward toward sponson */
  bridgeInwardToX?: number;
}

export interface FortressEngineAssembly {
  /** Exact exit position inside each nozzle throat for fire plume alignment */
  exitPosition: THREE.Vector3;
  group: THREE.Group;
}

/**
 * Shared reusable geometry cache for high-detail capital-ship articulated thrusters
 * (converging-diverging bell, internal liner, mounting shroud, actuator struts,
 * vectoring petals, cooling rings, recessed injector core, and glowing throat).
 */
export function createFortressEngineDetailKit(
  p: FortressEnginePalette,
  geometries: THREE.BufferGeometry[],
) {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Multi-stage converging-diverging nozzle bell (high segment smoothness)
  const outerBellPts = [
    new THREE.Vector2(0.118, 0.24),
    new THREE.Vector2(0.132, 0.2),
    new THREE.Vector2(0.112, 0.08),
    new THREE.Vector2(0.128, -0.02),
    new THREE.Vector2(0.158, -0.15),
    new THREE.Vector2(0.172, -0.24),
    new THREE.Vector2(0.146, -0.25),
    new THREE.Vector2(0.126, -0.13),
    new THREE.Vector2(0.088, 0.05),
    new THREE.Vector2(0.086, 0.19),
  ];
  const outerBellGeo = track(new THREE.LatheGeometry(outerBellPts, 20));
  outerBellGeo.rotateX(Math.PI * 0.5);

  // Dark recessed combustion chamber liner inside the nozzle bore
  const innerLinerGeo = track(new THREE.CylinderGeometry(0.126, 0.084, 0.34, 18, 1, true));
  innerLinerGeo.rotateX(Math.PI * 0.5);

  // Outer armored mount shroud collar wrapping the turbine root cleanly
  const shroudRingGeo = track(new THREE.CylinderGeometry(0.168, 0.184, 0.28, 16));
  shroudRingGeo.rotateX(Math.PI * 0.5);

  // Flanged bulkhead mounting plate uniting thruster cleanly to the manifold/wing
  const flangePlateGeo = track(new THREE.CylinderGeometry(0.196, 0.214, 0.11, 8));
  flangePlateGeo.rotateX(Math.PI * 0.5);
  flangePlateGeo.rotateZ(Math.PI / 8);

  // Forward rectangular-beveled structural nacelle sleeve linking solidly into hull/wing
  const housingBoxGeo = track(new THREE.BoxGeometry(0.32, 0.3, 1.0));
  const housingTopCapGeo = track(new THREE.BoxGeometry(0.24, 0.075, 0.92));

  // Machined thermal cooling expansion rings encircling the nozzle exterior
  const coolingRingA = track(new THREE.TorusGeometry(0.136, 0.015, 8, 22));
  const coolingRingB = track(new THREE.TorusGeometry(0.162, 0.013, 8, 22));

  // Recessed glowing containment ring + deep injector plasma core (inside the bore!)
  const throatGlowRingGeo = track(new THREE.TorusGeometry(0.095, 0.016, 8, 20));
  const injectorCoreGeo = track(new THREE.CylinderGeometry(0.078, 0.064, 0.06, 16));
  injectorCoreGeo.rotateX(Math.PI * 0.5);
  const innerSpikeGeo = track(new THREE.ConeGeometry(0.032, 0.14, 10));
  innerSpikeGeo.rotateX(-Math.PI * 0.5);

  // Individual articulated thrust-vectoring nozzle petals (10 overlapping armored vanes)
  const petalGeo = track(new THREE.BoxGeometry(0.066, 0.022, 0.185));

  // Radial hydraulic actuator / gimbal clamp strut connecting shroud to nozzle ring
  const actuatorGeo = track(new THREE.CylinderGeometry(0.015, 0.019, 0.24, 6));
  actuatorGeo.rotateX(Math.PI * 0.5);

  // External armored coolant bypass pipe flanking top/sides of the housing
  const pipeGeo = track(new THREE.CylinderGeometry(0.017, 0.017, 0.62, 8));
  pipeGeo.rotateX(Math.PI * 0.5);

  // Lateral bridge truss bar tying outboard engine pods cleanly into the main sponson
  const bridgeBarGeo = track(new THREE.BoxGeometry(1.0, 0.14, 0.42));
  const bridgeTrimGeo = track(new THREE.BoxGeometry(1.0, 0.036, 0.06));

  /**
   * Builds a full multi-part articulated capital-ship thruster assembly anchored at (x, y, z)
   * where z is the flange seat position against the hull/manifold, and the nozzle exits aft (-Z).
   */
  const buildThrusterUnit = (
    parent: THREE.Group,
    spec: FortressEngineMountSpec,
  ): FortressEngineAssembly => {
    const s = spec.scale;
    const grp = new THREE.Group();
    grp.position.set(spec.x, spec.y, spec.z);

    // 1. Structural forward nacelle sleeve embedded deeply into the hull/manifold/wing root
    const hLen = Math.max(0.28, spec.housingDepth);
    const housing = new THREE.Mesh(housingBoxGeo, p.armorMat);
    housing.position.set(0, 0, hLen * 0.42);
    housing.scale.set(s * 0.96, s * 0.92, hLen);
    grp.add(housing);

    const hCap = new THREE.Mesh(housingTopCapGeo, p.hullMat);
    hCap.position.set(0, s * 0.145, hLen * 0.4);
    hCap.scale.set(s * 0.92, s * 0.8, hLen * 0.92);
    grp.add(hCap);

    // 2. Octagonal bolted mounting flange seating against the rear bulkhead face
    const flange = new THREE.Mesh(flangePlateGeo, p.gunmetalMat);
    flange.position.set(0, 0, 0.02 * s);
    flange.scale.setScalar(s);
    grp.add(flange);

    // 3. Armored turbine shroud collar
    const shroud = new THREE.Mesh(shroudRingGeo, p.armorMat);
    shroud.position.set(0, 0, -0.09 * s);
    shroud.scale.setScalar(s);
    grp.add(shroud);

    // 4. Outer converging-diverging nozzle bell
    const bell = new THREE.Mesh(outerBellGeo, p.gunmetalMat);
    bell.position.set(0, 0, -0.22 * s);
    bell.scale.setScalar(s);
    grp.add(bell);

    // 5. Deep recessed carbon combustion liner inside the nozzle bore (real hollow depth!)
    const liner = new THREE.Mesh(innerLinerGeo, p.carbonMat);
    liner.position.set(0, 0, -0.23 * s);
    liner.scale.setScalar(s);
    grp.add(liner);

    // 6. Machined thermal cooling expansion rings
    const ringA = new THREE.Mesh(coolingRingA, p.cobaltMat);
    ringA.position.set(0, 0, -0.21 * s);
    ringA.scale.setScalar(s);
    grp.add(ringA);

    const ringB = new THREE.Mesh(coolingRingB, p.gunmetalMat);
    ringB.position.set(0, 0, -0.36 * s);
    ringB.scale.setScalar(s);
    grp.add(ringB);

    // 7. 10 overlapping articulated thrust-vectoring petals around the nozzle exit
    const petalCount = 10;
    for (let i = 0; i < petalCount; i++) {
      const ang = (i / petalCount) * Math.PI * 2;
      const pPivot = new THREE.Group();
      pPivot.rotation.z = ang;
      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? p.armorMat : p.gunmetalMat);
      petal.position.set(0, 0.16 * s, -0.37 * s);
      petal.rotation.x = -0.16;
      petal.scale.setScalar(s);
      pPivot.add(petal);
      grp.add(pPivot);
    }

    // 8. 4 radial hydraulic gimbal actuator struts linking shroud collar to cooling ring
    if (spec.hasSideStruts !== false) {
      for (let st = 0; st < 4; st++) {
        const ang = (st * Math.PI) / 2 + Math.PI / 4;
        const act = new THREE.Mesh(actuatorGeo, p.hullMat);
        act.position.set(
          Math.cos(ang) * 0.165 * s,
          Math.sin(ang) * 0.165 * s,
          -0.21 * s,
        );
        act.scale.setScalar(s);
        grp.add(act);
      }

      // Twin dorsal/side coolant bypass pipes linking forward housing to shroud collar
      for (const px of [-1, 1]) {
        const pipe = new THREE.Mesh(pipeGeo, p.cobaltMat);
        pipe.position.set(px * 0.135 * s, 0.105 * s, 0.08 * s);
        pipe.scale.set(s, s, Math.max(0.6, hLen * 0.85));
        grp.add(pipe);
      }
    }

    // 9. Recessed glowing plasma injector disc, center aerospike cone & containment ring inside the bell
    const core = new THREE.Mesh(injectorCoreGeo, p.nozzleCoreMat);
    core.position.set(0, 0, -0.12 * s);
    core.scale.setScalar(s);
    grp.add(core);

    const spike = new THREE.Mesh(innerSpikeGeo, p.gunmetalMat);
    spike.position.set(0, 0, -0.2 * s);
    spike.scale.setScalar(s);
    grp.add(spike);

    const throatRing = new THREE.Mesh(throatGlowRingGeo, p.glowMat);
    throatRing.position.set(0, 0, -0.25 * s);
    throatRing.scale.setScalar(s);
    grp.add(throatRing);

    // 10. Optional structural lateral bridge strut connecting outboard nacelles solidly inward
    if (spec.bridgeInwardToX !== undefined) {
      const span = Math.abs(spec.bridgeInwardToX - spec.x);
      const midLocalX = (spec.bridgeInwardToX - spec.x) * 0.5;
      const bridge = new THREE.Mesh(bridgeBarGeo, p.armorMat);
      bridge.position.set(midLocalX, 0, 0.16 * s);
      bridge.scale.set(span + 0.18, s * 0.92, s * 0.95);
      grp.add(bridge);

      const trim = new THREE.Mesh(bridgeTrimGeo, p.glowMat);
      trim.position.set(midLocalX, 0.068 * s, 0.34 * s);
      trim.scale.set(span + 0.06, 1, 1);
      grp.add(trim);
    }

    parent.add(grp);

    return {
      exitPosition: new THREE.Vector3(spec.x, spec.y, spec.z - 0.39 * s),
      group: grp,
    };
  };

  /**
   * Builds the sculpted Tier 6 twin heavy outboard booster pod mounted seamlessly across the
   * Fortress wing trailing deck at x = ±2.66 (aligned cleanly with Tier 6 exhaust plume!).
   */
  const buildTier6BoosterPod = (
    parent: THREE.Group,
    sx: 1 | -1,
  ): FortressEngineAssembly => {
    const x = sx * 2.66;
    const y = 0.06;
    const z = -2.62;

    const podGrp = new THREE.Group();
    podGrp.position.set(x, y, 0);

    // Contoured beveled wing-straddling main booster nacelle (runs from z = -1.36 to z = -2.62)
    const nacelleMain = new THREE.Mesh(housingBoxGeo, p.armorMat);
    nacelleMain.position.set(0, 0, -1.96);
    nacelleMain.scale.set(1.42, 1.38, 1.32);
    podGrp.add(nacelleMain);

    const dorsalCap = new THREE.Mesh(housingTopCapGeo, p.hullMat);
    dorsalCap.position.set(0, 0.24, -1.94);
    dorsalCap.scale.set(1.26, 1.0, 1.24);
    podGrp.add(dorsalCap);

    const ventralCap = new THREE.Mesh(housingTopCapGeo, p.carbonMat);
    ventralCap.position.set(0, -0.23, -1.96);
    ventralCap.scale.set(1.24, 0.9, 1.18);
    podGrp.add(ventralCap);

    // Forward armored ram-air intake collar gripping cleanly into the wing leading-mid deck
    const intakeCowl = new THREE.Mesh(flangePlateGeo, p.gunmetalMat);
    intakeCowl.position.set(0, 0, -1.3);
    intakeCowl.scale.set(1.16, 1.05, 1.1);
    podGrp.add(intakeCowl);

    const intakeGlow = new THREE.Mesh(throatGlowRingGeo, p.glowMat);
    intakeGlow.position.set(0, 0, -1.26);
    intakeGlow.scale.setScalar(1.38);
    podGrp.add(intakeGlow);

    // Glowing dorsal power busbar conduit feeding the booster from the wing root
    const sideStrip = new THREE.Mesh(pipeGeo, p.glowMat);
    sideStrip.position.set(sx * 0.235, 0.04, -1.98);
    sideStrip.scale.set(0.75, 0.75, 1.85);
    podGrp.add(sideStrip);

    // Diagonal inboard structural pylon bridging the booster pod firmly to the inner drive bay
    const brace = new THREE.Mesh(bridgeBarGeo, p.gunmetalMat);
    brace.position.set(-sx * 0.34, -0.02, -2.38);
    brace.scale.set(0.56, 1.05, 1.15);
    podGrp.add(brace);

    parent.add(podGrp);

    return buildThrusterUnit(parent, {
      x,
      y,
      z,
      scale: 1.28,
      housingDepth: 0.42,
      hasSideStruts: true,
    });
  };

  return {
    buildThrusterUnit,
    buildTier6BoosterPod,
  };
}
