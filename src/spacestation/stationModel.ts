import * as THREE from 'three';
import { ARMOR_FINISH_MAP } from '../blackhole/shipDesignCatalog';
import type { ShipArmorFinishId } from '../blackhole/types';
import {
  createRadarSweepMaterial,
  createRcsPlumeMaterial,
  createShieldDroneBlockFlashMaterial,
  createShieldDroneCustomBarrierMaterial,
  createShieldDronePanelMaterial,
  createStationCoreMaterial,
  createStationShieldDomeMaterial,
  createStationThrusterMaterial,
} from './stationShaders';
import {
  attachShieldDroneSkins,
  buildStationAppearanceVariants,
} from './stationAppearanceVariants';
import {
  addConduitPipe,
  addDockingAirlockModule,
  addDockingCollarRing,
  addRadiatorFinBank,
  addSensorMastCluster,
  addStructuralStrut,
  addSurfaceGreebleCluster,
  addTrussRingBridge,
  buildGroundedDetailedTurret,
  createStationDetailTextures,
} from './stationDetailKit';
import {
  DEFAULT_STATION_PARTS,
  STATION_TURRET_META,
  type PersonalStationConfig,
  type StationArchitectureId,
  type StationEngineBurnStyleId,
  type StationEngineSkinId,
  type StationHangarCraftType,
  type StationPartStyleId,
  type StationPartsConfig,
  type StationShieldDroneSkinId,
  type StationShieldDroneTier,
  type StationTurretType,
  type StationUpgradeBranchId,
} from './stationTypes';

export interface StationTurretRig {
  index: number;
  type: StationTurretType;
  sector: 0 | 1 | 2 | 3;
  unlockOrder: number;
  isVentral: boolean;
  anchor: THREE.Group;
  yawPivot: THREE.Group;
  pitchPivot: THREE.Group;
  recoilGroup: THREE.Group;
  muzzleLocal: THREE.Vector3;
  statusMat: THREE.MeshBasicMaterial;
  accentHex: number;
  basePos: THREE.Vector3;
}

export interface StationMiniLaserRig {
  anchor: THREE.Group;
  yawPivot: THREE.Group;
  pitchPivot: THREE.Group;
  barrelGroup: THREE.Group;
  muzzleLocal: THREE.Vector3;
  statusMat: THREE.MeshBasicMaterial;
  accentHex: number;
}

export interface StationLaserSphereRig {
  anchor: THREE.Group;
  orbMesh: THREE.Mesh;
  orbMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  muzzleLocal: THREE.Vector3;
}

export interface StationShieldDroneRig {
  root: THREE.Group;
  panelMesh: THREE.Mesh;
  wingPanels: THREE.Group;
  haloRing: THREE.Mesh;
  outerCrown: THREE.Group;
  flashMesh: THREE.Mesh;
  flashMat: THREE.ShaderMaterial;
  thrusterMat: THREE.MeshBasicMaterial;
  defaultChassis: THREE.Group;
  skinGroups: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group>;
  customBarriers: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group>;
  activeSkin: StationShieldDroneSkinId;
  activeTier: StationShieldDroneTier;
}

export interface StationHangarCraftRig {
  root: THREE.Group;
  type: StationHangarCraftType;
}

export interface RotatingElement {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
  phase: number;
  wobble?: number;
}

export interface StationModelHandle {
  root: THREE.Group;
  structureRoot: THREE.Group;
  archGroups: Record<StationArchitectureId, THREE.Group>;
  turrets: StationTurretRig[];
  miniLasers: StationMiniLaserRig[];
  fiveLaserSpheres: StationLaserSphereRig[];
  hangarSpawns: THREE.Vector3[];
  hangarForwards: THREE.Vector3[];
  shieldDockLocals: THREE.Vector3[];
  shieldInnerMesh: THREE.Mesh;
  shieldOuterMesh: THREE.Mesh;
  shieldInnerMat: THREE.ShaderMaterial;
  shieldOuterMat: THREE.ShaderMaterial;
  dronePanelMat: THREE.ShaderMaterial;
  coreMat: THREE.ShaderMaterial;
  thrusterMat: THREE.ShaderMaterial;
  radarSweepMat: THREE.ShaderMaterial;
  radarSweepMesh: THREE.Mesh;
  radarDishPivot: THREE.Group;
  zoneRingMeshes: {
    safe: THREE.Mesh;
    warning: THREE.Mesh;
    defense: THREE.Mesh;
    maximum: THREE.Mesh;
  };
  zoneRingMats: {
    safe: THREE.MeshBasicMaterial;
    warning: THREE.MeshBasicMaterial;
    defense: THREE.MeshBasicMaterial;
    maximum: THREE.MeshBasicMaterial;
  };
  sectorMats: [
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
  ];
  beaconMat: THREE.MeshBasicMaterial;
  aiCoreMesh: THREE.Mesh;
  coreLight: THREE.PointLight | null;
  warpRingMesh: THREE.Mesh;
  warpRingMat: THREE.MeshBasicMaterial;
  rotating: RotatingElement[];
  thrusterPlumes: THREE.Mesh[];
  applyAppearance: (
    arch: StationArchitectureId,
    finishId: ShipArmorFinishId,
    accentHex: string,
    isSoftwareGl: boolean,
    parts?: StationPartsConfig,
    engineSkin?: StationEngineSkinId,
    engineBurnStyle?: StationEngineBurnStyleId,
    stationGlowBrightness?: number,
  ) => void;
  syncUpgradeVisuals: (upgrades: Record<StationUpgradeBranchId, number>) => void;
  setTurretIntact: (index: number, intact: boolean, enabled: boolean) => void;
  setRcsThrust: (
    px: number,
    nx: number,
    py: number,
    ny: number,
    pz: number,
    nz: number,
    elapsed: number,
    burnBrightness?: number,
  ) => void;
  setClipPlane: (plane: THREE.Plane | null) => void;
  createShieldDroneRig: () => StationShieldDroneRig;
  applyShieldDroneTier: (rig: StationShieldDroneRig, tier: StationShieldDroneTier) => void;
  applyShieldDroneSkin: (rig: StationShieldDroneRig, skin: StationShieldDroneSkinId) => void;
  updateDroneBarrierEffects: (elapsed: number, dt: number) => void;
  createHangarCraftRig: (type: StationHangarCraftType) => StationHangarCraftRig;
  dispose: () => void;
}

const TURRET_COLOR_BY_TYPE: Record<StationTurretType, number> = STATION_TURRET_META.reduce(
  (acc, item) => {
    acc[item.id] = new THREE.Color(item.colorHex).getHex();
    return acc;
  },
  {} as Record<StationTurretType, number>,
);

interface TurretSpec {
  type: StationTurretType;
  angleDeg: number;
  radius: number;
  y: number;
  isVentral?: boolean;
  unlockOrder: number;
}

// 22 strategic mounts: Lv1 unlocks 0..7 (all 5 types active immediately!),
// Lv2 -> 12, Lv3 -> 16, Lv4 -> 19, Lv5 -> 22.
const TURRET_SPECS: ReadonlyArray<TurretSpec> = [
  // Lv 1 (8)
  { type: 'energy_pulse', angleDeg: 25, radius: 9.6, y: 2.35, unlockOrder: 0 },
  { type: 'energy_pulse', angleDeg: 205, radius: 9.6, y: 2.35, unlockOrder: 1 },
  { type: 'heavy_plasma', angleDeg: 90, radius: 7.4, y: 3.7, unlockOrder: 2 },
  { type: 'beam_laser', angleDeg: 270, radius: 7.4, y: 3.7, unlockOrder: 3 },
  { type: 'anti_ship', angleDeg: 0, radius: 8.6, y: 2.9, unlockOrder: 4 },
  { type: 'anti_ship', angleDeg: 180, radius: 8.6, y: -2.9, isVentral: true, unlockOrder: 5 },
  { type: 'interceptor', angleDeg: 135, radius: 10.6, y: 1.6, unlockOrder: 6 },
  { type: 'interceptor', angleDeg: 315, radius: 10.6, y: -1.6, isVentral: true, unlockOrder: 7 },
  // Lv 2 (+4 -> 12)
  { type: 'energy_pulse', angleDeg: 115, radius: 9.6, y: -2.35, isVentral: true, unlockOrder: 8 },
  { type: 'heavy_plasma', angleDeg: 270, radius: 7.4, y: -3.7, isVentral: true, unlockOrder: 9 },
  { type: 'beam_laser', angleDeg: 90, radius: 7.4, y: -3.7, isVentral: true, unlockOrder: 10 },
  { type: 'anti_ship', angleDeg: 180, radius: 8.6, y: 2.9, unlockOrder: 11 },
  // Lv 3 (+4 -> 16)
  { type: 'energy_pulse', angleDeg: 295, radius: 9.6, y: 2.35, unlockOrder: 12 },
  { type: 'heavy_plasma', angleDeg: 0, radius: 11.4, y: 1.5, unlockOrder: 13 },
  { type: 'beam_laser', angleDeg: 180, radius: 11.4, y: 1.5, unlockOrder: 14 },
  { type: 'interceptor', angleDeg: 45, radius: 10.6, y: -1.6, isVentral: true, unlockOrder: 15 },
  // Lv 4 (+3 -> 19)
  { type: 'energy_pulse', angleDeg: 155, radius: 9.6, y: 2.35, unlockOrder: 16 },
  { type: 'anti_ship', angleDeg: 0, radius: 8.6, y: -2.9, isVentral: true, unlockOrder: 17 },
  { type: 'interceptor', angleDeg: 225, radius: 10.6, y: 1.6, unlockOrder: 18 },
  // Lv 5 (+3 -> 22)
  { type: 'heavy_plasma', angleDeg: 180, radius: 11.4, y: -1.5, isVentral: true, unlockOrder: 19 },
  { type: 'beam_laser', angleDeg: 0, radius: 11.4, y: -1.5, isVentral: true, unlockOrder: 20 },
  { type: 'anti_ship', angleDeg: 60, radius: 6.2, y: 4.5, unlockOrder: 21 },
];

function sectorFromAngleDeg(deg: number): 0 | 1 | 2 | 3 {
  const rad = THREE.MathUtils.degToRad(deg);
  const x = Math.sin(rad);
  const z = -Math.cos(rad);
  if (Math.abs(z) >= Math.abs(x)) {
    return z <= 0 ? 0 : 2; // north (-Z), south (+Z)
  }
  return x >= 0 ? 1 : 3; // east (+X), west (-X)
}

export function createSpaceStationModel(
  initialConfig: PersonalStationConfig,
  isSoftwareGl: boolean,
): StationModelHandle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared unit primitives
  const boxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const hexGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 6));
  const hexTaperGeo = trackGeo(new THREE.CylinderGeometry(0.78, 1.0, 1, 6));
  const octGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 8));
  const cyl12Geo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 12));
  const cyl16Geo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 16));
  const sphere12Geo = trackGeo(new THREE.SphereGeometry(1, 12, 10));
  const octaGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const torusThinGeo = trackGeo(new THREE.TorusGeometry(1, 0.045, 10, 48));
  const torusMedGeo = trackGeo(new THREE.TorusGeometry(1, 0.085, 10, 56));
  const torusHeavyGeo = trackGeo(new THREE.TorusGeometry(1, 0.14, 12, 56));

  // Thruster plume oriented so nozzle (r=0.48) = z=0 and tip (r=0.08) = z=-1 (matches vAlong = clamp(-position.z, 0, 1))
  const plumeGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.08, 1.0, 12, 1, true));
  plumeGeo.rotateX(Math.PI / 2);
  plumeGeo.translate(0, 0, -0.5);

  const finish0 = ARMOR_FINISH_MAP[initialConfig.armorFinishId] ?? ARMOR_FINISH_MAP.titan_silver;
  const accentColor0 = new THREE.Color(initialConfig.accentHex);

  const detailTex = createStationDetailTextures(isSoftwareGl);

  const hullMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: finish0.hullHex,
          map: detailTex.albedoMap,
          metalness: finish0.metalness,
          roughness: finish0.roughness,
          bumpMap: detailTex.bumpMap,
          bumpScale: 0.24,
          roughnessMap: detailTex.roughnessMap,
          envMapIntensity: finish0.envIntensity,
        })
      : new THREE.MeshPhysicalMaterial({
          color: finish0.hullHex,
          map: detailTex.albedoMap,
          metalness: finish0.metalness,
          roughness: finish0.roughness,
          clearcoat: finish0.clearcoat,
          clearcoatRoughness: 0.22,
          bumpMap: detailTex.bumpMap,
          bumpScale: 0.28,
          roughnessMap: detailTex.roughnessMap,
          envMapIntensity: finish0.envIntensity,
        }),
  );

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: finish0.armorHex,
      map: detailTex.albedoMap,
      metalness: Math.min(0.92, finish0.metalness + 0.08),
      roughness: finish0.armorRoughness,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.24,
      roughnessMap: detailTex.roughnessMap,
      envMapIntensity: finish0.envIntensity * 0.94,
    }),
  );

  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: finish0.trimHex,
      metalness: 0.88,
      roughness: 0.26,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.13,
      roughnessMap: detailTex.roughnessMap,
      envMapIntensity: finish0.envIntensity,
    }),
  );

  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2130,
      metalness: 0.86,
      roughness: 0.52,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.16,
      roughnessMap: detailTex.roughnessMap,
    }),
  );

  const darkBarrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111622,
      metalness: 0.92,
      roughness: 0.28,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.08,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1f33,
      emissive: accentColor0.clone().multiplyScalar(0.55),
      emissiveIntensity: 0.95,
      metalness: 0.92,
      roughness: 0.12,
    }),
  );

  const glowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor0.clone(),
      emissive: accentColor0.clone(),
      emissiveIntensity: 1.75,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );

  const hangarMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor0.clone().lerp(new THREE.Color(0xffffff), 0.35),
    }),
  );

  const repairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );

  const coreMat = trackMat(createStationCoreMaterial(initialConfig.accentHex));
  const thrusterMat = trackMat(createStationThrusterMaterial(initialConfig.accentHex));
  const shieldInnerMat = trackMat(createStationShieldDomeMaterial(initialConfig.accentHex, false));
  const shieldOuterMat = trackMat(createStationShieldDomeMaterial(initialConfig.accentHex, true));
  const dronePanelMat = trackMat(createShieldDronePanelMaterial(initialConfig.accentHex));
  const droneBarrierMats: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.ShaderMaterial> = {
    drone_1: trackMat(createShieldDroneCustomBarrierMaterial(initialConfig.accentHex, 1)),
    drone_2: trackMat(createShieldDroneCustomBarrierMaterial(initialConfig.accentHex, 2)),
    drone_3: trackMat(createShieldDroneCustomBarrierMaterial(initialConfig.accentHex, 3)),
    drone_4: trackMat(createShieldDroneCustomBarrierMaterial(initialConfig.accentHex, 4)),
    drone_5: trackMat(createShieldDroneCustomBarrierMaterial(initialConfig.accentHex, 5)),
  };
  const droneBarrierSpinners: THREE.Object3D[] = [];
  const droneFlashMats: THREE.ShaderMaterial[] = [];
  const radarSweepMat = trackMat(createRadarSweepMaterial(initialConfig.accentHex));

  const sectorMats: [
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
  ] = [
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
  ];

  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
    }),
  );

  const root = new THREE.Group();
  root.name = 'PersonalSpaceStationRoot';
  root.visible = false; // Hidden by default until player selects Trạm

  const structureRoot = new THREE.Group();
  root.add(structureRoot);

  const rotating: RotatingElement[] = [];
  const thrusterPlumes: THREE.Mesh[] = [];
  const upgradeTiers: Record<StationUpgradeBranchId, THREE.Object3D[][]> = {
    hull_armor: [[], [], [], []],
    turrets: [[], [], [], []],
    shield_drones: [[], [], [], []],
    station_shield: [[], [], [], []],
    radar: [[], [], [], []],
    reactor_core: [[], [], [], []],
    hangar: [[], [], [], []],
    repair_drones: [[], [], [], []],
    engines: [[], [], [], []],
    automation: [[], [], [], []],
  };

  const addBox = (
    parent: THREE.Object3D,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  const addCyl = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(r, h, r);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 1. CENTRAL REACTOR CORE (Section 1)
  // =========================================================================
  const coreGroup = new THREE.Group();
  structureRoot.add(coreGroup);

  const coreSphereGeo = trackGeo(new THREE.SphereGeometry(2.15, 28, 20));
  const coreSphere = new THREE.Mesh(coreSphereGeo, coreMat);
  coreGroup.add(coreSphere);

  // Containment cage ribs with flanged collars & radial structural trusses linking into outer deck
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Group();
    rib.rotation.y = a;
    addBox(rib, 0.28, 5.6, 0.42, 2.75, 0, 0, frameMat);
    addBox(rib, 0.46, 0.36, 0.62, 2.8, 2.25, 0, trimMat);
    addBox(rib, 0.46, 0.36, 0.62, 2.8, -2.25, 0, trimMat);
    addBox(rib, 0.12, 4.6, 0.14, 2.52, 0, 0, glowMat);
    addStructuralStrut(
      rib,
      new THREE.Vector3(2.8, 1.45, 0),
      new THREE.Vector3(6.4, 0.65, 0),
      0.42,
      frameMat,
      trimMat,
      boxGeo,
      glowMat,
    );
    addStructuralStrut(
      rib,
      new THREE.Vector3(2.8, -1.45, 0),
      new THREE.Vector3(6.4, -0.65, 0),
      0.42,
      frameMat,
      trimMat,
      boxGeo,
    );
    coreGroup.add(rib);
  }
  addCyl(coreGroup, octGeo, 3.05, 0.58, 0, 2.65, 0, armorMat);
  addCyl(coreGroup, cyl12Geo, 3.28, 0.18, 0, 2.9, 0, trimMat);
  addCyl(coreGroup, octGeo, 3.05, 0.58, 0, -2.65, 0, armorMat);
  addCyl(coreGroup, cyl12Geo, 3.28, 0.18, 0, -2.9, 0, trimMat);

  // Magnetic containment rings (evolve with reactor_core Lv 1..5)
  const coreRing1 = new THREE.Mesh(torusThinGeo, glowMat);
  coreRing1.scale.setScalar(3.35);
  coreRing1.rotation.x = Math.PI * 0.32;
  coreGroup.add(coreRing1);
  rotating.push({ obj: coreRing1, axis: 'z', speed: 0.72, phase: 0 });

  const coreRing2 = new THREE.Mesh(torusThinGeo, trimMat);
  coreRing2.scale.setScalar(3.75);
  coreRing2.rotation.set(-Math.PI * 0.28, 0.5, 0);
  coreGroup.add(coreRing2);
  rotating.push({ obj: coreRing2, axis: 'y', speed: -0.95, phase: 1.2 });
  upgradeTiers.reactor_core[0].push(coreRing2); // Lv 2

  const coreRing3 = new THREE.Mesh(torusMedGeo, glowMat);
  coreRing3.scale.setScalar(4.15);
  coreRing3.rotation.x = Math.PI * 0.5;
  coreGroup.add(coreRing3);
  rotating.push({ obj: coreRing3, axis: 'z', speed: 1.15, phase: 2.1 });
  upgradeTiers.reactor_core[1].push(coreRing3); // Lv 3

  const coreCrown = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addBox(coreCrown, 0.32, 0.32, 2.1, Math.cos(a) * 3.1, 1.9, Math.sin(a) * 3.1, glowMat, 0.35, -a, 0);
    addBox(coreCrown, 0.32, 0.32, 2.1, Math.cos(a) * 3.1, -1.9, Math.sin(a) * 3.1, glowMat, -0.35, -a, 0);
  }
  coreGroup.add(coreCrown);
  rotating.push({ obj: coreCrown, axis: 'y', speed: 0.45, phase: 0.5 });
  upgradeTiers.reactor_core[2].push(coreCrown); // Lv 4

  const coreRing4 = new THREE.Mesh(torusThinGeo, glowMat);
  coreRing4.scale.setScalar(4.55);
  coreRing4.rotation.set(0.65, 0, 0.45);
  coreGroup.add(coreRing4);
  rotating.push({ obj: coreRing4, axis: 'x', speed: -1.35, phase: 0 });
  upgradeTiers.reactor_core[3].push(coreRing4); // Lv 5

  let coreLight: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    coreLight = new THREE.PointLight(accentColor0.clone(), 42, 48, 1.6);
    coreGroup.add(coreLight);
  }

  // =========================================================================
  // 2. COMMAND BRIDGE & AI AUTOMATION SPIRE (Section 2)
  // =========================================================================
  const commandGroup = new THREE.Group();
  structureRoot.add(commandGroup);

  addCyl(commandGroup, hexTaperGeo, 3.9, 1.65, 0, 3.5, 0, armorMat);
  addCyl(commandGroup, cyl12Geo, 3.55, 0.24, 0, 4.22, 0, trimMat);
  addCyl(commandGroup, hexGeo, 3.15, 1.18, 0, 4.78, 0, hullMat);
  addCyl(commandGroup, hexGeo, 2.68, 0.58, 0, 5.48, 0, glassMat);
  addCyl(commandGroup, octGeo, 2.35, 0.94, 0, 6.12, 0, armorMat);
  addCyl(commandGroup, cyl12Geo, 2.86, 0.16, 0, 5.82, 0, trimMat);
  // Twin armored command fins + buttress braces anchoring bridge onto hull roof
  for (const sx of [-1, 1]) {
    addBox(commandGroup, 0.4, 2.9, 2.5, sx * 2.58, 5.1, 0, hullMat, 0, 0, -sx * 0.16);
    addBox(commandGroup, 0.22, 2.25, 0.55, sx * 2.82, 5.1, 0.65, trimMat, 0, 0, -sx * 0.16);
    addBox(commandGroup, 0.12, 2.25, 0.36, sx * 2.78, 5.1, -0.35, glowMat, 0, 0, -sx * 0.16);
    addStructuralStrut(
      commandGroup,
      new THREE.Vector3(sx * 2.65, 3.65, 0.8),
      new THREE.Vector3(sx * 4.55, 2.45, 0.8),
      0.34,
      frameMat,
      trimMat,
      boxGeo,
    );
    addStructuralStrut(
      commandGroup,
      new THREE.Vector3(sx * 2.65, 3.65, -0.8),
      new THREE.Vector3(sx * 4.55, 2.45, -0.8),
      0.34,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  // 4 radial conduit pipes running down command collar into core ring
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    addConduitPipe(
      commandGroup,
      new THREE.Vector3(Math.cos(ca) * 2.8, 5.2, Math.sin(ca) * 2.8),
      new THREE.Vector3(Math.cos(ca) * 4.9, 2.4, Math.sin(ca) * 4.9),
      0.16,
      trimMat,
      frameMat,
      cyl12Geo,
    );
  }
  // Bridge visor accent strip, vertical window mullions & bolted collar rings
  addDockingCollarRing(commandGroup, 3.85, 0.42, 6, 3.35, armorMat, trimMat, hexGeo, boxGeo, glowMat);
  addCyl(commandGroup, hexGeo, 2.74, 0.12, 0, 5.22, 0, glowMat);
  for (let m = 0; m < 6; m++) {
    const ma = (m / 6) * Math.PI * 2;
    addBox(commandGroup, 0.16, 0.68, 0.24, Math.cos(ma) * 2.62, 5.48, Math.sin(ma) * 2.62, trimMat, 0, -ma, 0);
  }
  addRadiatorFinBank(commandGroup, 1.9, 0.72, 0.28, 5, 0, 4.78, 2.98, frameMat, trimMat, boxGeo);
  addRadiatorFinBank(commandGroup, 1.9, 0.72, 0.28, 5, 0, 4.78, -2.98, frameMat, trimMat, boxGeo);
  addDockingAirlockModule(commandGroup, 0, 4.75, 3.05, 0.62, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo);
  addDockingAirlockModule(commandGroup, 0, 4.75, -3.05, 0.62, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI, 0);
  addSurfaceGreebleCluster(commandGroup, 0, 6.58, 1.35, 0.56, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
  addSurfaceGreebleCluster(commandGroup, 0, 6.58, -1.35, 0.56, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat, 0, Math.PI, 0);
  addSensorMastCluster(commandGroup, 1.65, 1.65, 6.4, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
  addSensorMastCluster(commandGroup, 1.65, -1.65, 6.4, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);

  // Automation AI processor crystal atop command tower
  const aiCoreMesh = new THREE.Mesh(octaGeo, glowMat);
  aiCoreMesh.position.set(0, 7.15, 0);
  aiCoreMesh.scale.set(0.42, 0.72, 0.42);
  commandGroup.add(aiCoreMesh);
  rotating.push({ obj: aiCoreMesh, axis: 'y', speed: 1.4, phase: 0 });

  const aiHalo1 = new THREE.Mesh(torusThinGeo, glowMat);
  aiHalo1.position.set(0, 7.15, 0);
  aiHalo1.scale.setScalar(1.05);
  aiHalo1.rotation.x = Math.PI * 0.42;
  commandGroup.add(aiHalo1);
  rotating.push({ obj: aiHalo1, axis: 'z', speed: -1.6, phase: 0 });
  upgradeTiers.automation[0].push(aiHalo1); // Lv 2

  const aiFins = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addBox(aiFins, 0.18, 1.5, 0.55, Math.cos(a) * 1.45, 7.1, Math.sin(a) * 1.45, trimMat, 0, -a, 0.28);
  }
  commandGroup.add(aiFins);
  upgradeTiers.automation[1].push(aiFins); // Lv 3

  const aiHalo2 = new THREE.Mesh(torusThinGeo, glowMat);
  aiHalo2.position.set(0, 7.15, 0);
  aiHalo2.scale.setScalar(1.55);
  aiHalo2.rotation.set(0.4, 0, Math.PI * 0.45);
  commandGroup.add(aiHalo2);
  rotating.push({ obj: aiHalo2, axis: 'x', speed: 1.85, phase: 1.0 });
  upgradeTiers.automation[2].push(aiHalo2); // Lv 4

  const aiCrown = new THREE.Mesh(octaGeo, hangarMat);
  aiCrown.position.set(0, 8.2, 0);
  aiCrown.scale.set(0.32, 0.55, 0.32);
  commandGroup.add(aiCrown);
  rotating.push({ obj: aiCrown, axis: 'y', speed: -2.2, phase: 0 });
  upgradeTiers.automation[3].push(aiCrown); // Lv 5

  // =========================================================================
  // 3. PROPULSION & ORBITAL RCS THRUSTERS (Section 3)
  // =========================================================================
  const engineGroup = new THREE.Group();
  structureRoot.add(engineGroup);

  const thrusterPushDirs: THREE.Vector3[] = [];
  const thrusterBaseScales: THREE.Vector3[] = [];

  const buildThrusterPod = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    scale: number,
  ) => {
    const pod = new THREE.Group();
    pod.position.set(x, y, z);
    pod.rotation.set(pitch, yaw, 0, 'YXZ');
    addCyl(pod, octGeo, 0.88 * scale, 2.2 * scale, 0, 0, 0, armorMat, Math.PI / 2);
    addCyl(pod, cyl12Geo, 0.98 * scale, 0.42 * scale, 0, 0, -0.95 * scale, trimMat, Math.PI / 2);
    addCyl(pod, cyl12Geo, 0.62 * scale, 0.16 * scale, 0, 0, -1.12 * scale, glowMat, Math.PI / 2);
    const plume = new THREE.Mesh(plumeGeo, thrusterMat);
    plume.position.set(0, 0, -1.15 * scale);
    plume.scale.set(1.25 * scale, 1.25 * scale, 2.9 * scale);
    pod.add(plume);
    thrusterPlumes.push(plume);
    thrusterBaseScales.push(new THREE.Vector3(1.25 * scale, 1.25 * scale, 2.9 * scale));
    thrusterPushDirs.push(new THREE.Vector3(0, 0, 1).applyEuler(pod.rotation).normalize());
    parent.add(pod);
    return pod;
  };

  // 4 primary ventral-angled orbital thruster nacelles (strut-mounted to core hull)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const px = Math.cos(a) * 6.8;
    const pz = Math.sin(a) * 6.8;
    buildThrusterPod(engineGroup, px, -3.5, pz, -a - Math.PI / 2, 0.42, 1.05);
    addStructuralStrut(
      engineGroup,
      new THREE.Vector3(Math.cos(a) * 4.2, -2.05, Math.sin(a) * 4.2),
      new THREE.Vector3(px, -3.2, pz),
      0.56,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  // 4 equatorial maneuver thrusters (Lv 2)
  const engLv2 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const px = Math.cos(a) * 10.4;
    const pz = Math.sin(a) * 10.4;
    buildThrusterPod(engLv2, px, -0.8, pz, -a - Math.PI / 2, 0.0, 0.85);
    addStructuralStrut(
      engLv2,
      new THREE.Vector3(Math.cos(a) * 7.4, -0.5, Math.sin(a) * 7.4),
      new THREE.Vector3(px, -0.8, pz),
      0.42,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  engineGroup.add(engLv2);
  upgradeTiers.engines[0].push(engLv2);

  // Heavy twin dorsal RCS pods (Lv 3)
  const engLv3 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const px = Math.cos(a) * 8.2;
    const pz = Math.sin(a) * 8.2;
    buildThrusterPod(engLv3, px, 2.8, pz, -a - Math.PI / 2, -0.38, 0.72);
    addStructuralStrut(
      engLv3,
      new THREE.Vector3(Math.cos(a) * 5.6, 1.85, Math.sin(a) * 5.6),
      new THREE.Vector3(px, 2.65, pz),
      0.38,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  engineGroup.add(engLv3);
  upgradeTiers.engines[1].push(engLv3);

  // Massive outboard heavy vector boosters (Lv 4 & 5)
  const engLv4 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const px = Math.cos(a) * 6.2;
    const pz = Math.sin(a) * 6.2;
    buildThrusterPod(engLv4, px, -4.6, pz, -a - Math.PI / 2, 0.82, 1.25);
    addStructuralStrut(
      engLv4,
      new THREE.Vector3(Math.cos(a) * 3.6, -2.9, Math.sin(a) * 3.6),
      new THREE.Vector3(px, -4.2, pz),
      0.56,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  engineGroup.add(engLv4);
  upgradeTiers.engines[2].push(engLv4);

  const engLv5 = buildThrusterPod(engineGroup, 0, -5.8, 0, 0, Math.PI / 2, 1.65);
  upgradeTiers.engines[3].push(engLv5);

  // 24 dedicated 6-axis directional RCS micro-thruster pods (4 per cardinal push axis: +X, -X, +Y, -Y, +Z, -Z)
  // Each pod's local +Z points along `pushDir`, so plumeGeo (z=0 -> z=-1) fires exhaust along `-pushDir`.
  const rcsPushAxes: ReadonlyArray<THREE.Vector3> = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, -1),
  ];
  const rcsMountsByAxis: ReadonlyArray<ReadonlyArray<[number, number, number]>> = [
    // +X push (mounted on -X flank, shoots toward -X)
    [[-11.35, 1.85, -4.15], [-11.35, 1.85, 4.15], [-11.35, -1.85, -4.15], [-11.35, -1.85, 4.15]],
    // -X push (mounted on +X flank, shoots toward +X)
    [[11.35, 1.85, -4.15], [11.35, 1.85, 4.15], [11.35, -1.85, -4.15], [11.35, -1.85, 4.15]],
    // +Y push (mounted on ventral -Y hull, shoots toward -Y)
    [[6.45, -4.15, 6.45], [-6.45, -4.15, 6.45], [6.45, -4.15, -6.45], [-6.45, -4.15, -6.45]],
    // -Y push (mounted on dorsal +Y deck, shoots toward +Y)
    [[6.45, 3.95, 6.45], [-6.45, 3.95, 6.45], [6.45, 3.95, -6.45], [-6.45, 3.95, -6.45]],
    // +Z push (mounted on -Z flank, shoots toward -Z)
    [[-4.15, 1.85, -11.35], [4.15, 1.85, -11.35], [-4.15, -1.85, -11.35], [4.15, -1.85, -11.35]],
    // -Z push (mounted on +Z flank, shoots toward +Z)
    [[-4.15, 1.85, 11.35], [4.15, 1.85, 11.35], [-4.15, -1.85, 11.35], [4.15, -1.85, 11.35]],
  ];

  const rcsMats: THREE.ShaderMaterial[] = [];
  const rcsNozzleMats: THREE.MeshBasicMaterial[] = [];
  const rcsPlumesByAxis: THREE.Mesh[][] = [[], [], [], [], [], []];
  const rcsUnitZ = new THREE.Vector3(0, 0, 1);
  const rcsNozzleOffColor = new THREE.Color(0x1e293b);
  const rcsNozzleOnColor = new THREE.Color(0xe0f2fe);
  const rcsGroup = new THREE.Group();
  structureRoot.add(rcsGroup);

  for (let axis = 0; axis < 6; axis++) {
    const pMat = trackMat(createRcsPlumeMaterial(initialConfig.accentHex));
    const nMat = trackMat(new THREE.MeshBasicMaterial({ color: rcsNozzleOffColor.clone() }));
    rcsMats.push(pMat);
    rcsNozzleMats.push(nMat);
    const pushDir = rcsPushAxes[axis];
    const mounts = rcsMountsByAxis[axis];
    for (let m = 0; m < mounts.length; m++) {
      const [mx, my, mz] = mounts[m];
      const pod = new THREE.Group();
      pod.position.set(mx, my, mz);
      pod.quaternion.setFromUnitVectors(rcsUnitZ, pushDir);
      // Compact armored housing + mounting strut toward inner hull (+Z) + twin micro-nozzles
      addBox(pod, 0.88, 0.62, 0.92, 0, 0, 0.34, frameMat);
      addBox(pod, 0.98, 0.7, 0.32, 0, 0, -0.04, armorMat);
      addCyl(pod, octGeo, 0.24, 0.44, -0.22, 0, -0.24, darkBarrelMat, Math.PI / 2);
      addCyl(pod, octGeo, 0.24, 0.44, 0.22, 0, -0.24, darkBarrelMat, Math.PI / 2);
      addCyl(pod, cyl12Geo, 0.27, 0.1, -0.22, 0, -0.44, trimMat, Math.PI / 2);
      addCyl(pod, cyl12Geo, 0.27, 0.1, 0.22, 0, -0.44, trimMat, Math.PI / 2);
      addCyl(pod, cyl12Geo, 0.17, 0.08, -0.22, 0, -0.48, nMat, Math.PI / 2);
      addCyl(pod, cyl12Geo, 0.17, 0.08, 0.22, 0, -0.48, nMat, Math.PI / 2);

      const plumeL = new THREE.Mesh(plumeGeo, pMat);
      plumeL.position.set(-0.22, 0, -0.5);
      plumeL.visible = false;
      plumeL.renderOrder = 6;
      pod.add(plumeL);
      rcsPlumesByAxis[axis].push(plumeL);

      const plumeR = new THREE.Mesh(plumeGeo, pMat);
      plumeR.position.set(0.22, 0, -0.5);
      plumeR.visible = false;
      plumeR.renderOrder = 6;
      pod.add(plumeR);
      rcsPlumesByAxis[axis].push(plumeR);

      rcsGroup.add(pod);
    }
  }

  // =========================================================================
  // 4. WARSHIP HANGAR BAYS (Section 4)
  // =========================================================================
  const hangarGroup = new THREE.Group();
  structureRoot.add(hangarGroup);
  const hangarSpawns: THREE.Vector3[] = [];
  const hangarForwards: THREE.Vector3[] = [];

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bay = new THREE.Group();
    bay.rotation.y = -a;
    // Armored bay housing protruding outward along +X with flanged root collar & gusset struts
    addBox(bay, 4.5, 2.15, 3.85, 7.6, 0.0, 0, armorMat);
    addBox(bay, 4.2, 0.38, 4.2, 7.8, 1.1, 0, hullMat);
    addBox(bay, 4.2, 0.38, 4.2, 7.8, -1.1, 0, hullMat);
    // Heavy root bulkhead collar welding hangar bay tightly into central station hull
    addBox(bay, 0.95, 2.85, 4.65, 5.45, 0.0, 0, trimMat);
    addBox(bay, 0.55, 2.55, 4.45, 9.65, 0.0, 0, frameMat);
    // Side armor ribs & pressurized fuel conduits
    for (const sz of [-1, 1]) {
      addBox(bay, 3.6, 0.48, 0.36, 7.6, 0.52, sz * 2.02, trimMat);
      addBox(bay, 3.6, 0.48, 0.36, 7.6, -0.52, sz * 2.02, trimMat);
      addConduitPipe(
        bay,
        new THREE.Vector3(5.4, 1.15, sz * 1.95),
        new THREE.Vector3(9.4, 1.15, sz * 1.95),
        0.13,
        trimMat,
        frameMat,
        cyl12Geo,
      );
      addStructuralStrut(
        bay,
        new THREE.Vector3(8.6, -1.2, sz * 1.45),
        new THREE.Vector3(5.2, -2.55, sz * 1.45),
        0.34,
        frameMat,
        trimMat,
        boxGeo,
      );
      addStructuralStrut(
        bay,
        new THREE.Vector3(8.4, 1.2, sz * 1.45),
        new THREE.Vector3(5.2, 2.45, sz * 1.45),
        0.32,
        frameMat,
        trimMat,
        boxGeo,
      );
    }
    // Glowing recessed flight aperture + blast door frames
    addBox(bay, 0.16, 1.22, 2.75, 9.78, 0.0, 0, hangarMat);
    addBox(bay, 0.42, 1.68, 0.32, 9.82, 0.0, 1.48, trimMat);
    addBox(bay, 0.42, 1.68, 0.32, 9.82, 0.0, -1.48, trimMat);
    // Extended guide rails with cross-ties
    addBox(bay, 2.3, 0.16, 0.18, 10.65, -0.55, 1.22, trimMat);
    addBox(bay, 2.3, 0.16, 0.18, 10.65, -0.55, -1.22, trimMat);
    addBox(bay, 1.85, 0.08, 0.09, 10.72, -0.45, 1.22, glowMat);
    addBox(bay, 1.85, 0.08, 0.09, 10.72, -0.45, -1.22, glowMat);
    for (const gx of [10.2, 10.9, 11.5]) {
      addBox(bay, 0.16, 0.12, 2.52, gx, -0.62, 0, frameMat);
    }
    // Dorsal coolant greeble pack + lateral docking airlock & armored blast deflector hood
    addSurfaceGreebleCluster(bay, 7.6, 1.28, 0, 0.85, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
    addDockingAirlockModule(bay, 7.6, 0, 2.08, 0.65, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, 0, 0);
    addDockingAirlockModule(bay, 7.6, 0, -2.08, 0.65, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI, 0);
    addBox(bay, 1.2, 0.16, 3.6, 10.35, 0.92, 0, armorMat, 0, 0, -0.22);
    hangarGroup.add(bay);

    const fx = Math.cos(a);
    const fz = Math.sin(a);
    hangarSpawns.push(new THREE.Vector3(fx * 11.4, 0, fz * 11.4));
    hangarForwards.push(new THREE.Vector3(fx, 0, fz));

    // Extended twin deck wings (Lv 2, 3, 4, 5)
    const ext2 = addBox(bay, 2.4, 0.42, 4.6, 9.2, 1.25, 0, trimMat);
    upgradeTiers.hangar[0].push(ext2);
    const ext3 = addBox(bay, 3.0, 1.15, 2.4, 8.8, -1.55, 0, hullMat);
    upgradeTiers.hangar[1].push(ext3);
    const ext4 = addBox(bay, 0.14, 0.72, 1.9, 10.3, -1.55, 0, hangarMat);
    upgradeTiers.hangar[2].push(ext4);
    const ext5 = addBox(bay, 2.6, 0.22, 0.22, 11.6, 0.55, 1.55, glowMat);
    upgradeTiers.hangar[3].push(ext5);
  }

  // =========================================================================
  // 5. SHIELD DRONE LAUNCH & MAINTENANCE DOCK (Section 6)
  // =========================================================================
  const shieldDockGroup = new THREE.Group();
  structureRoot.add(shieldDockGroup);
  const shieldDockLocals: THREE.Vector3[] = [];

  addCyl(shieldDockGroup, octGeo, 4.8, 0.9, 0, -3.55, 0, armorMat);
  const dockRing = new THREE.Mesh(torusMedGeo, glowMat);
  dockRing.position.set(0, -4.0, 0);
  dockRing.rotation.x = Math.PI / 2;
  dockRing.scale.setScalar(4.4);
  shieldDockGroup.add(dockRing);
  rotating.push({ obj: dockRing, axis: 'z', speed: -0.5, phase: 0 });

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const dx = Math.cos(a) * 5.2;
    const dz = Math.sin(a) * 5.2;
    addBox(shieldDockGroup, 1.72, 0.62, 1.72, dx, -4.15, dz, hullMat, 0, -a, 0);
    addCyl(shieldDockGroup, hexGeo, 0.62, 0.18, dx, -4.48, dz, glowMat);
    addStructuralStrut(
      shieldDockGroup,
      new THREE.Vector3(Math.cos(a) * 2.4, -2.75, Math.sin(a) * 2.4),
      new THREE.Vector3(dx, -3.95, dz),
      0.38,
      frameMat,
      trimMat,
      boxGeo,
      glowMat,
    );
    shieldDockLocals.push(new THREE.Vector3(dx, -6.2, dz));
  }
  const sdRingLv3 = new THREE.Mesh(torusThinGeo, glowMat);
  sdRingLv3.position.set(0, -4.65, 0);
  sdRingLv3.rotation.x = Math.PI / 2;
  sdRingLv3.scale.setScalar(6.1);
  shieldDockGroup.add(sdRingLv3);
  upgradeTiers.shield_drones[1].push(sdRingLv3);
  upgradeTiers.shield_drones[3].push(
    addCyl(shieldDockGroup, hexGeo, 3.2, 0.28, 0, -4.75, 0, trimMat),
  );

  // =========================================================================
  // 6. RADAR & SENSOR ARRAY (Section 7)
  // =========================================================================
  const radarGroup = new THREE.Group();
  structureRoot.add(radarGroup);

  // Triangulated lattice sensor mast anchored solidly onto the command roof
  addDockingCollarRing(radarGroup, 1.15, 0.34, 4, 6.52, armorMat, trimMat, octGeo, boxGeo, glowMat);
  addCyl(radarGroup, cyl12Geo, 0.32, 3.6, 0, 8.2, -1.85, frameMat);
  for (let i = 0; i < 4; i++) {
    const la = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addStructuralStrut(
      radarGroup,
      new THREE.Vector3(Math.cos(la) * 1.1, 6.45, -1.85 + Math.sin(la) * 1.1),
      new THREE.Vector3(Math.cos(la) * 0.32, 9.35, -1.85 + Math.sin(la) * 0.32),
      0.16,
      frameMat,
      trimMat,
      boxGeo,
    );
  }
  const radarDishPivot = new THREE.Group();
  radarDishPivot.position.set(0, 9.85, -1.85);
  radarGroup.add(radarDishPivot);
  addBox(radarDishPivot, 3.4, 0.55, 0.22, 0, 0, 0, hullMat);
  addBox(radarDishPivot, 3.1, 0.14, 0.3, 0, 0, 0.08, glowMat);
  addBox(radarDishPivot, 0.22, 1.35, 0.22, 1.65, 0, 0, trimMat);
  addBox(radarDishPivot, 0.22, 1.35, 0.22, -1.65, 0, 0, trimMat);
  addConduitPipe(radarDishPivot, new THREE.Vector3(-1.55, 0.45, -0.18), new THREE.Vector3(1.55, 0.45, -0.18), 0.08, trimMat, frameMat, cyl12Geo);
  rotating.push({ obj: radarDishPivot, axis: 'y', speed: 0.9, phase: 0 });

  const radarLv2 = new THREE.Mesh(torusThinGeo, trimMat);
  radarLv2.scale.setScalar(1.9);
  radarLv2.rotation.x = Math.PI / 2;
  radarDishPivot.add(radarLv2);
  upgradeTiers.radar[0].push(radarLv2);

  const radarLv3 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addBox(radarLv3, 0.16, 2.2, 0.16, Math.cos(a) * 1.95, 1.0, Math.sin(a) * 1.95, trimMat);
    addCyl(radarLv3, sphere12Geo, 0.18, 0.18, Math.cos(a) * 1.95, 2.15, Math.sin(a) * 1.95, glowMat);
  }
  radarDishPivot.add(radarLv3);
  upgradeTiers.radar[1].push(radarLv3);

  const radarLv4 = addBox(radarDishPivot, 5.2, 0.28, 0.18, 0, 0.85, 0, glowMat, 0, Math.PI / 2, 0);
  upgradeTiers.radar[2].push(radarLv4);

  const radarLv5 = new THREE.Mesh(torusThinGeo, glowMat);
  radarLv5.scale.setScalar(2.75);
  radarLv5.rotation.x = Math.PI * 0.38;
  radarDishPivot.add(radarLv5);
  upgradeTiers.radar[3].push(radarLv5);

  // Horizontal radar sweep disc (keep geometry in XY so shader reads vLocal = position.xy!)
  const radarDiscGeo = trackGeo(new THREE.PlaneGeometry(2, 2));
  const radarSweepMesh = new THREE.Mesh(radarDiscGeo, radarSweepMat);
  radarSweepMesh.rotation.x = -Math.PI / 2;
  radarSweepMesh.position.y = -0.35;
  radarSweepMesh.renderOrder = 1;
  root.add(radarSweepMesh);

  // =========================================================================
  // 7. MAINTENANCE & REPAIR BAYS (Section 8)
  // =========================================================================
  const repairBayGroup = new THREE.Group();
  structureRoot.add(repairBayGroup);
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + Math.PI * 0.25;
    const g = new THREE.Group();
    g.rotation.y = a;
    addBox(g, 2.9, 1.38, 2.28, 8.6, 1.55, 0, armorMat);
    addBox(g, 0.62, 1.78, 2.68, 7.1, 1.55, 0, trimMat);
    addBox(g, 2.2, 0.28, 0.48, 9.6, 2.26, 0.68, trimMat, 0, 0, -0.25);
    addBox(g, 2.2, 0.28, 0.48, 9.6, 2.26, -0.68, trimMat, 0, 0, -0.25);
    addBox(g, 0.18, 0.72, 1.35, 10.05, 1.55, 0, repairMat);
    addCyl(g, cyl12Geo, 0.42, 1.25, 7.6, 2.5, 0.65, trimMat);
    addStructuralStrut(
      g,
      new THREE.Vector3(7.1, 1.35, 0),
      new THREE.Vector3(4.2, 0.9, 0),
      0.46,
      frameMat,
      trimMat,
      boxGeo,
      repairMat,
    );
    addStructuralStrut(
      g,
      new THREE.Vector3(8.2, 0.85, 0.72),
      new THREE.Vector3(6.8, -0.25, 0.72),
      0.28,
      frameMat,
      trimMat,
      boxGeo,
    );
    addStructuralStrut(
      g,
      new THREE.Vector3(8.2, 0.85, -0.72),
      new THREE.Vector3(6.8, -0.25, -0.72),
      0.28,
      frameMat,
      trimMat,
      boxGeo,
    );
    repairBayGroup.add(g);

    const extra = addBox(g, 1.9, 1.0, 1.6, 8.6, -1.55, 0, armorMat);
    const extraGlow = addBox(g, 0.16, 0.52, 1.0, 9.56, -1.55, 0, repairMat);
    const extraStrut = addStructuralStrut(
      g,
      new THREE.Vector3(8.0, -1.25, 0),
      new THREE.Vector3(5.8, -0.6, 0),
      0.32,
      frameMat,
      trimMat,
      boxGeo,
    );
    upgradeTiers.repair_drones[0].push(extra, extraGlow, extraStrut);
    if (i === 0) {
      const silo = addCyl(g, cyl12Geo, 0.58, 1.6, 7.4, 2.65, -0.65, repairMat);
      upgradeTiers.repair_drones[2].push(silo);
    }
  }

  // =========================================================================
  // 8. 7 DISTINCT SELECTABLE ARCHITECTURES
  // =========================================================================
  const archGroups: Record<StationArchitectureId, THREE.Group> = {
    polygon_citadel: new THREE.Group(),
    orbital_ring: new THREE.Group(),
    cruciform_array: new THREE.Group(),
    bastion_dreadnought: new THREE.Group(),
    gyro_sanctuary: new THREE.Group(),
    aegis_winged: new THREE.Group(),
    modular_nexus: new THREE.Group(),
  };

  // (1) Polygon Citadel — 3-tiered stacked hexagonal fortress
  {
    const g = archGroups.polygon_citadel;
    addCyl(g, hexGeo, 9.8, 1.75, 0, 1.65, 0, hullMat);
    addCyl(g, hexGeo, 10.9, 1.3, 0, 0.0, 0, armorMat);
    addCyl(g, hexGeo, 9.8, 1.75, 0, -1.65, 0, hullMat);
    addCyl(g, hexTaperGeo, 6.9, 1.2, 0, 3.05, 0, armorMat);
    addCyl(g, hexGeo, 11.05, 0.22, 0, 0.0, 0, glowMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Group();
      p.rotation.y = a;
      addBox(p, 3.6, 3.6, 2.6, 10.2, 0, 0, armorMat);
      addBox(p, 4.1, 1.2, 3.1, 10.5, 0, 0, hullMat);
      addBox(p, 0.85, 4.2, 3.35, 8.55, 0, 0, trimMat);
      addBox(p, 0.35, 4.6, 0.9, 12.15, 0, 0, trimMat);
      addBox(p, 0.16, 3.6, 0.24, 12.35, 0, 0, glowMat);
      // Connecting gussets, louver radiator banks & perimeter conduits linking hex hull walls to outer bastions
      addRadiatorFinBank(p, 2.2, 1.0, 0.34, 5, 10.5, 1.4, 1.48, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(p, 2.2, 1.0, 0.34, 5, 10.5, -1.4, -1.48, frameMat, trimMat, boxGeo);
      addStructuralStrut(p, new THREE.Vector3(8.5, 1.8, 1.15), new THREE.Vector3(5.6, 2.65, 1.15), 0.32, frameMat, trimMat, boxGeo);
      addStructuralStrut(p, new THREE.Vector3(8.5, -1.8, -1.15), new THREE.Vector3(5.6, -2.65, -1.15), 0.32, frameMat, trimMat, boxGeo);
      addConduitPipe(p, new THREE.Vector3(9.4, 0.9, 1.45), new THREE.Vector3(4.8, 0.9, 8.2), 0.16, trimMat, frameMat, cyl12Geo);
      if (i % 2 === 0) {
        addSensorMastCluster(p, 1.8, 10.6, 1.9, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
      } else {
        addSurfaceGreebleCluster(p, 10.1, 1.9, 0, 0.68, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      }
      addDockingAirlockModule(p, 11.45, 0, 0, 0.72, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(p);
    }
    addTrussRingBridge(g, 9.55, 2.05, 6, 0.28, frameMat, trimMat, boxGeo, glowMat);
    addTrussRingBridge(g, 9.55, -2.05, 6, 0.28, frameMat, trimMat, boxGeo);
    addDockingCollarRing(g, 7.1, 0.44, 6, 3.35, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // (2) Orbital Ring — wide spoked torus with inner rotating ring
  {
    const g = archGroups.orbital_ring;
    const outerRing = new THREE.Mesh(torusHeavyGeo, hullMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.scale.set(10.8, 10.8, 7.2);
    g.add(outerRing);
    const outerTrim = new THREE.Mesh(torusThinGeo, trimMat);
    outerTrim.rotation.x = Math.PI / 2;
    outerTrim.scale.set(12.25, 12.25, 4.5);
    g.add(outerTrim);
    const outerGlow = new THREE.Mesh(torusThinGeo, glowMat);
    outerGlow.rotation.x = Math.PI / 2;
    outerGlow.scale.set(9.35, 9.35, 2.4);
    g.add(outerGlow);

    const innerSpin = new THREE.Group();
    const innerRing = new THREE.Mesh(torusMedGeo, armorMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.scale.set(6.5, 6.5, 5.4);
    innerSpin.add(innerRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(innerSpin, 1.2, 1.6, 0.9, Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5, hullMat, 0, -a, 0);
      addBox(innerSpin, 1.45, 0.28, 1.15, Math.cos(a) * 6.5, 0.82, Math.sin(a) * 6.5, trimMat, 0, -a, 0);
    }
    g.add(innerSpin);
    rotating.push({ obj: innerSpin, axis: 'y', speed: 0.16, phase: 0 });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Group();
      spoke.rotation.y = a;
      addStructuralStrut(spoke, new THREE.Vector3(2.8, 0, 0), new THREE.Vector3(11.4, 0, 0), 1.02, frameMat, trimMat, boxGeo, glowMat);
      addConduitPipe(spoke, new THREE.Vector3(3.2, 0.55, 0.65), new THREE.Vector3(10.8, 0.55, 0.65), 0.14, trimMat, armorMat, cyl12Geo);
      addConduitPipe(spoke, new THREE.Vector3(3.2, -0.55, -0.65), new THREE.Vector3(10.8, -0.55, -0.65), 0.14, trimMat, armorMat, cyl12Geo);
      addBox(spoke, 2.4, 2.8, 2.8, 12.4, 0, 0, armorMat);
      addBox(spoke, 2.85, 0.36, 3.15, 12.4, 1.38, 0, trimMat);
      addBox(spoke, 2.85, 0.36, 3.15, 12.4, -1.38, 0, trimMat);
      addRadiatorFinBank(spoke, 0.32, 1.35, 2.2, 5, 13.7, 0, 0, frameMat, trimMat, boxGeo);
      if (i % 2 === 0) {
        addSensorMastCluster(spoke, 1.65, 12.4, 1.55, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
      } else {
        addSurfaceGreebleCluster(spoke, 12.4, 1.56, 0, 0.72, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      }
      addDockingAirlockModule(spoke, 13.78, 0, 0, 0.68, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(spoke);
    }
    addTrussRingBridge(g, 10.8, 1.32, 12, 0.24, frameMat, trimMat, boxGeo, glowMat);
    addTrussRingBridge(g, 10.8, -1.32, 12, 0.24, frameMat, trimMat, boxGeo);
    addDockingCollarRing(g, 4.2, 0.56, 6, 1.45, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // (3) Cruciform Array — massive 4-arm tactical cross
  {
    const g = archGroups.cruciform_array;
    addCyl(g, octGeo, 5.4, 4.2, 0, 0, 0, armorMat);
    addCyl(g, octGeo, 6.0, 1.8, 0, 0, 0, hullMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Group();
      arm.rotation.y = a;
      addBox(arm, 8.8, 2.2, 3.2, 8.2, 0, 0, hullMat);
      addBox(arm, 7.8, 3.0, 1.6, 7.8, 0, 0, armorMat);
      addBox(arm, 0.9, 3.45, 3.85, 4.6, 0, 0, trimMat);
      addBox(arm, 0.9, 3.45, 3.85, 10.9, 0, 0, trimMat);
      addBox(arm, 8.2, 0.22, 0.28, 8.0, 1.55, 0, glowMat);
      // Hammerhead bastion tip
      addBox(arm, 2.8, 3.6, 6.4, 12.4, 0, 0, armorMat);
      addBox(arm, 2.2, 4.2, 3.6, 12.6, 0, 0, hullMat);
      addBox(arm, 0.22, 3.0, 5.8, 13.85, 0, 0, glowMat);
      // Diagonal bracing struts, radiator fins, conduit manifolds & tip sensors
      addStructuralStrut(arm, new THREE.Vector3(5.2, 0, 1.9), new THREE.Vector3(10.8, 0, 2.9), 0.34, frameMat, trimMat, boxGeo);
      addStructuralStrut(arm, new THREE.Vector3(5.2, 0, -1.9), new THREE.Vector3(10.8, 0, -2.9), 0.34, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(arm, 3.2, 0.85, 0.3, 6, 7.8, 1.25, 1.68, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(arm, 3.2, 0.85, 0.3, 6, 7.8, 1.25, -1.68, frameMat, trimMat, boxGeo);
      addConduitPipe(arm, new THREE.Vector3(4.8, 1.68, 0.72), new THREE.Vector3(12.2, 1.68, 0.72), 0.14, trimMat, frameMat, cyl12Geo);
      addConduitPipe(arm, new THREE.Vector3(4.8, 1.68, -0.72), new THREE.Vector3(12.2, 1.68, -0.72), 0.14, trimMat, frameMat, cyl12Geo);
      addSensorMastCluster(arm, 1.9, 12.6, 2.1, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
      addSurfaceGreebleCluster(arm, 7.8, 1.54, 0, 0.78, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      addDockingAirlockModule(arm, 13.65, 0, 1.95, 0.68, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      addDockingAirlockModule(arm, 13.65, 0, -1.95, 0.68, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      addBox(arm, 4.2, 0.26, 5.2, 7.8, 0, 0, trimMat);
      g.add(arm);
    }
    addTrussRingBridge(g, 8.9, -1.55, 8, 0.28, frameMat, trimMat, boxGeo, glowMat);
    addDockingCollarRing(g, 5.8, 0.48, 8, 2.05, armorMat, trimMat, octGeo, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // (4) Bastion Dreadnought — brutalist monolithic fortress with twin keels & turret keeps
  {
    const g = archGroups.bastion_dreadnought;
    addBox(g, 14.5, 4.4, 14.5, 0, 0, 0, armorMat);
    addBox(g, 17.6, 2.6, 11.2, 0, 0.4, 0, hullMat);
    addBox(g, 11.2, 2.6, 17.6, 0, 0.4, 0, hullMat);
    addBox(g, 15.4, 1.6, 15.4, 0, -2.4, 0, frameMat);
    // Sloped outer glacis plates + corner bastion collars
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const side = new THREE.Group();
      side.rotation.y = a;
      addBox(side, 1.8, 5.4, 10.6, 9.6, 0.2, 0, armorMat, 0, 0, -0.32);
      addBox(side, 0.4, 3.8, 9.2, 10.55, 0.3, 0, trimMat, 0, 0, -0.32);
      addBox(side, 0.18, 0.42, 10.2, 10.7, 0.2, 0, glowMat);
      // Corner keep tower + horizontal collar belt
      addBox(side, 3.6, 6.2, 3.6, 7.8, 1.4, 7.8, hullMat);
      addBox(side, 4.15, 0.48, 4.15, 7.8, 2.2, 7.8, trimMat);
      addBox(side, 4.0, 1.0, 4.0, 7.8, 4.3, 7.8, armorMat);
      addRadiatorFinBank(side, 2.6, 1.4, 0.34, 6, 7.8, 1.2, 9.72, frameMat, trimMat, boxGeo);
      addSensorMastCluster(side, 2.2, 7.8, 4.8, 7.8, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
      addStructuralStrut(side, new THREE.Vector3(7.8, 2.2, 6.0), new THREE.Vector3(7.8, 2.2, -2.0), 0.42, frameMat, trimMat, boxGeo);
      addConduitPipe(side, new THREE.Vector3(6.2, 2.35, 7.8), new THREE.Vector3(-2.0, 2.35, 7.8), 0.16, trimMat, frameMat, cyl12Geo);
      addSurfaceGreebleCluster(side, 7.8, 4.82, 7.8, 0.68, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      addDockingAirlockModule(side, 9.75, -0.35, 2.8, 0.72, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      addDockingAirlockModule(side, 9.75, -0.35, -2.8, 0.72, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(side);
    }
    addTrussRingBridge(g, 11.4, -2.1, 8, 0.3, frameMat, trimMat, boxGeo, glowMat);
    // Deep ventral keel with stabilizer ribs
    addBox(g, 2.4, 5.2, 13.8, 0, -4.6, 0, armorMat);
    addBox(g, 3.2, 0.48, 14.4, 0, -6.2, 0, trimMat);
    addRadiatorFinBank(g, 0.36, 2.4, 9.6, 8, 1.32, -4.8, 0, frameMat, trimMat, boxGeo);
    addRadiatorFinBank(g, 0.36, 2.4, 9.6, 8, -1.32, -4.8, 0, frameMat, trimMat, boxGeo);
    structureRoot.add(g);
  }

  // (5) Gyro Sanctuary — 3 concentric counter-rotating gimbal rings
  {
    const g = archGroups.gyro_sanctuary;
    addCyl(g, cyl16Geo, 4.2, 5.2, 0, 0, 0, frameMat);
    // Polar anchor pylons
    addCyl(g, octGeo, 1.4, 19.5, 0, 0, 0, armorMat);
    addCyl(g, hexGeo, 3.8, 1.2, 0, 9.2, 0, hullMat);
    addCyl(g, hexGeo, 3.8, 1.2, 0, -9.2, 0, hullMat);

    const makeGimbal = (r: number, tubeScale: number, mat: THREE.Material, tiltX: number, tiltZ: number, speed: number, axis: 'x' | 'y' | 'z') => {
      const holder = new THREE.Group();
      holder.rotation.set(tiltX, 0, tiltZ);
      const ring = new THREE.Mesh(torusMedGeo, mat);
      ring.scale.set(r, r, tubeScale);
      holder.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addBox(holder, 1.1, 1.1, 1.6, Math.cos(a) * r, Math.sin(a) * r, 0, trimMat, 0, 0, a);
      }
      g.add(holder);
      rotating.push({ obj: holder, axis, speed, phase: tiltX });
    };
    makeGimbal(6.8, 5.8, hullMat, Math.PI * 0.35, 0.2, 0.28, 'y');
    makeGimbal(9.4, 6.2, armorMat, -Math.PI * 0.28, -0.45, -0.2, 'x');
    makeGimbal(11.8, 5.4, hullMat, Math.PI * 0.48, 0.15, 0.13, 'z');
    // Outer horizontal stabilizer ring + structural spokes so turrets sit grounded
    const deck = new THREE.Mesh(torusMedGeo, trimMat);
    deck.rotation.x = Math.PI / 2;
    deck.scale.set(10.6, 10.6, 4.8);
    g.add(deck);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addStructuralStrut(
        g,
        new THREE.Vector3(Math.cos(a) * 3.8, 0, Math.sin(a) * 3.8),
        new THREE.Vector3(Math.cos(a) * 10.5, 0, Math.sin(a) * 10.5),
        0.52,
        frameMat,
        trimMat,
        boxGeo,
      );
      addBox(g, 1.05, 0.72, 1.15, Math.cos(a) * 10.6, 0, Math.sin(a) * 10.6, armorMat, 0, -a, 0);
      addSurfaceGreebleCluster(g, Math.cos(a) * 10.6, 0.38, Math.sin(a) * 10.6, 0.56, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat, 0, -a, 0);
    }
    addTrussRingBridge(g, 10.6, -0.52, 12, 0.22, frameMat, trimMat, boxGeo, glowMat);
    addDockingCollarRing(g, 3.95, 0.56, 6, 9.2, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    addDockingCollarRing(g, 3.95, 0.56, 6, -9.2, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // (6) Aegis Winged — 6 sweeping angled armored shield petals
  {
    const g = archGroups.aegis_winged;
    addCyl(g, hexGeo, 6.8, 3.2, 0, 0, 0, armorMat);
    addCyl(g, hexGeo, 7.5, 1.1, 0, 0.8, 0, hullMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const wing = new THREE.Group();
      wing.rotation.y = a;
      // Swept primary blade
      addBox(wing, 6.6, 0.72, 4.8, 9.6, 1.1, 0.6, hullMat, 0.36, 0.18, 0.26);
      addBox(wing, 5.8, 0.42, 3.6, 9.8, 1.55, 0.6, armorMat, 0.36, 0.18, 0.26);
      // Lower counter-blade
      addBox(wing, 5.8, 0.56, 3.8, 9.4, -1.35, -0.4, armorMat, -0.3, -0.14, -0.22);
      // Glowing wing leading edge
      addBox(wing, 6.4, 0.16, 0.24, 9.6, 1.35, 3.05, glowMat, 0.36, 0.18, 0.26);
      // Engineered double strut roots connecting blades to hex core + louver heat vents
      addStructuralStrut(wing, new THREE.Vector3(5.2, 0.2, 0.6), new THREE.Vector3(8.6, 1.0, 0.6), 0.58, frameMat, trimMat, boxGeo);
      addStructuralStrut(wing, new THREE.Vector3(5.2, -0.2, -0.4), new THREE.Vector3(8.6, -1.2, -0.4), 0.58, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(wing, 2.8, 0.36, 1.2, 6, 9.8, 1.82, 0.4, frameMat, trimMat, boxGeo, 0.36, 0.18, 0.26);
      if (i % 2 === 0) {
        addSensorMastCluster(wing, 1.5, 11.4, 1.9, 1.2, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphere12Geo);
      } else {
        addSurfaceGreebleCluster(wing, 9.8, 1.72, -0.4, 0.64, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat, 0.36, 0.18, 0.26);
      }
      addDockingAirlockModule(wing, 7.2, 0.1, 0, 0.58, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(wing);
    }
    addTrussRingBridge(g, 7.9, -0.55, 6, 0.26, frameMat, trimMat, boxGeo, glowMat);
    addDockingCollarRing(g, 7.65, 0.42, 6, 0.85, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // (7) Modular Nexus — interconnected multi-pod military complex
  {
    const g = archGroups.modular_nexus;
    addCyl(g, octGeo, 4.8, 5.0, 0, 0, 0, frameMat);
    addCyl(g, cyl12Geo, 5.2, 0.38, 0, 2.2, 0, trimMat);
    addCyl(g, cyl12Geo, 5.2, 0.38, 0, -2.2, 0, trimMat);
    const pods: Array<[number, number, number, number, number, 'hex' | 'box' | 'oct']> = [
      [8.6, 0.8, 3.2, 3.0, 3.2, 'hex'],
      [-8.6, -0.6, -3.2, 3.0, 3.4, 'hex'],
      [3.8, -1.2, -9.0, 2.8, 2.8, 'oct'],
      [-3.8, 1.4, 9.0, 2.8, 2.8, 'oct'],
      [9.2, -1.4, -5.8, 3.6, 2.4, 'box'],
      [-9.2, 1.2, 5.8, 3.6, 2.4, 'box'],
      [-2.2, 2.6, -6.2, 2.2, 2.6, 'box'],
      [2.2, -2.6, 6.2, 2.2, 2.6, 'box'],
    ];
    for (let i = 0; i < pods.length; i++) {
      const [px, py, pz, r, h, kind] = pods[i];
      if (kind === 'box') {
        addBox(g, r, h, r * 0.92, px, py, pz, i % 2 === 0 ? hullMat : armorMat, 0, i * 0.4, 0);
        addBox(g, r * 1.12, 0.32, r * 1.04, px, py + h * 0.46, pz, trimMat, 0, i * 0.4, 0);
        addBox(g, r * 1.12, 0.32, r * 1.04, px, py - h * 0.46, pz, trimMat, 0, i * 0.4, 0);
      } else {
        addCyl(g, kind === 'hex' ? hexGeo : octGeo, r * 0.72, h, px, py, pz, i % 2 === 0 ? hullMat : armorMat);
        addCyl(g, cyl12Geo, r * 0.8, 0.24, px, py + h * 0.45, pz, trimMat);
        addCyl(g, cyl12Geo, r * 0.8, 0.24, px, py - h * 0.45, pz, trimMat);
      }
      addCyl(g, octGeo, r * 0.76, 0.18, px, py + h * 0.35, pz, glowMat);
      // Heavy flanged connecting girder corridor + parallel conduit pipe from center
      addStructuralStrut(g, new THREE.Vector3(0, py * 0.2, 0), new THREE.Vector3(px, py, pz), 0.78, frameMat, trimMat, boxGeo, glowMat);
      addConduitPipe(g, new THREE.Vector3(0, py * 0.2 + 0.55, 0), new THREE.Vector3(px, py + 0.55, pz), 0.14, trimMat, armorMat, cyl12Geo);
      addSurfaceGreebleCluster(g, px, py + h * 0.52, pz, 0.56, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat, 0, i * 0.4, 0);
    }
    // Cross-link ring pipes & unified perimeter catwalk truss tying all modular pods into one citadel
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.55;
      const sx = Math.cos(a) * 11.4;
      const sz = Math.sin(a) * 11.4;
      addCyl(g, sphere12Geo, 1.35, 1.35, sx, 0, sz, trimMat);
      addDockingAirlockModule(g, Math.cos(a) * 12.6, 0, Math.sin(a) * 12.6, 0.58, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, -a + Math.PI / 2, 0);
      const pIdx = i % pods.length;
      addStructuralStrut(g, new THREE.Vector3(sx, 0, sz), new THREE.Vector3(pods[pIdx][0], pods[pIdx][1], pods[pIdx][2]), 0.42, frameMat, trimMat, boxGeo);
    }
    addTrussRingBridge(g, 9.2, 0, 8, 0.26, frameMat, trimMat, boxGeo, glowMat);
    structureRoot.add(g);
  }

  // =========================================================================
  // HULL ARMOR & STATION SHIELD EMITTER EVOLUTION MODULES (Lv 2..5) — anchored!
  // =========================================================================
  const armorLv2 = new THREE.Group();
  const armorLv2Ring = new THREE.Mesh(torusMedGeo, armorMat);
  armorLv2Ring.rotation.x = Math.PI / 2;
  armorLv2Ring.scale.set(12.3, 12.3, 5.2);
  armorLv2.add(armorLv2Ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addStructuralStrut(armorLv2, new THREE.Vector3(Math.cos(a) * 8.2, 0, Math.sin(a) * 8.2), new THREE.Vector3(Math.cos(a) * 12.1, 0, Math.sin(a) * 12.1), 0.48, frameMat, trimMat, boxGeo);
  }
  structureRoot.add(armorLv2);
  upgradeTiers.hull_armor[0].push(armorLv2);

  const armorLv3 = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBox(armorLv3, 0.72, 3.85, 2.85, Math.cos(a) * 12.6, 0, Math.sin(a) * 12.6, hullMat, 0, -a, 0.18);
    addStructuralStrut(armorLv3, new THREE.Vector3(Math.cos(a) * 9.8, 0, Math.sin(a) * 9.8), new THREE.Vector3(Math.cos(a) * 12.3, 0, Math.sin(a) * 12.3), 0.42, frameMat, trimMat, boxGeo);
  }
  structureRoot.add(armorLv3);
  upgradeTiers.hull_armor[1].push(armorLv3);

  const armorLv4 = new THREE.Group();
  const upperCollar = new THREE.Mesh(torusMedGeo, trimMat);
  upperCollar.rotation.x = Math.PI / 2;
  upperCollar.position.y = 3.2;
  upperCollar.scale.set(9.8, 9.8, 4.0);
  armorLv4.add(upperCollar);
  const lowerCollar = upperCollar.clone();
  lowerCollar.position.y = -3.2;
  armorLv4.add(lowerCollar);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addStructuralStrut(armorLv4, new THREE.Vector3(Math.cos(a) * 7.2, 1.8, Math.sin(a) * 7.2), new THREE.Vector3(Math.cos(a) * 9.6, 3.2, Math.sin(a) * 9.6), 0.36, frameMat, trimMat, boxGeo);
    addStructuralStrut(armorLv4, new THREE.Vector3(Math.cos(a) * 7.2, -1.8, Math.sin(a) * 7.2), new THREE.Vector3(Math.cos(a) * 9.6, -3.2, Math.sin(a) * 9.6), 0.36, frameMat, trimMat, boxGeo);
  }
  structureRoot.add(armorLv4);
  upgradeTiers.hull_armor[2].push(armorLv4);

  const armorLv5 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addBox(armorLv5, 1.45, 5.85, 4.25, Math.cos(a) * 13.0, 0.4, Math.sin(a) * 13.0, armorMat, 0, -a, -0.22);
    addBox(armorLv5, 0.22, 4.4, 3.6, Math.cos(a) * 13.78, 0.4, Math.sin(a) * 13.78, glowMat, 0, -a, -0.22);
    addStructuralStrut(armorLv5, new THREE.Vector3(Math.cos(a) * 9.6, 0.2, Math.sin(a) * 9.6), new THREE.Vector3(Math.cos(a) * 12.6, 0.4, Math.sin(a) * 12.6), 0.54, frameMat, trimMat, boxGeo);
  }
  structureRoot.add(armorLv5);
  upgradeTiers.hull_armor[3].push(armorLv5);

  // Shield emitter pylons on station hull (station_shield Lv 2..5) — braced flush into hull deck
  const shEmitLv2 = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ex = Math.cos(a) * 10.6;
    const ez = Math.sin(a) * 10.6;
    addCyl(shEmitLv2, hexGeo, 0.72, 2.45, ex, 3.6, ez, trimMat);
    addCyl(shEmitLv2, sphere12Geo, 0.48, 0.48, ex, 4.98, ez, glowMat);
    addStructuralStrut(shEmitLv2, new THREE.Vector3(ex, 2.55, ez), new THREE.Vector3(Math.cos(a) * 7.8, 1.45, Math.sin(a) * 7.8), 0.36, frameMat, trimMat, boxGeo);
  }
  structureRoot.add(shEmitLv2);
  upgradeTiers.station_shield[0].push(shEmitLv2);

  const shEmitLv3 = shEmitLv2.clone();
  shEmitLv3.scale.y = -1;
  structureRoot.add(shEmitLv3);
  upgradeTiers.station_shield[1].push(shEmitLv3);

  // =========================================================================
  // 9. 22 COMPOSITE 2-AXIS TURRET MOUNTS (5 CLASSES)
  // =========================================================================
  const turrets: StationTurretRig[] = [];

  for (let i = 0; i < TURRET_SPECS.length; i++) {
    const spec = TURRET_SPECS[i];
    const rad = THREE.MathUtils.degToRad(spec.angleDeg);
    const x = Math.sin(rad) * spec.radius;
    const z = -Math.cos(rad) * spec.radius;
    const isVentral = Boolean(spec.isVentral);

    const anchor = new THREE.Group();
    anchor.position.set(x, spec.y, z);
    if (isVentral) {
      anchor.rotation.z = Math.PI;
    }
    structureRoot.add(anchor);

    const accentHex = TURRET_COLOR_BY_TYPE[spec.type];
    const statusMat = trackMat(new THREE.MeshBasicMaterial({ color: accentHex }));

    const yawPivot = new THREE.Group();
    yawPivot.position.set(0, 0.62, 0);
    anchor.add(yawPivot);

    const pitchPivot = new THREE.Group();
    pitchPivot.position.set(0, 0.36, 0);
    yawPivot.add(pitchPivot);

    const recoilGroup = new THREE.Group();
    pitchPivot.add(recoilGroup);

    // Grounded mounting pylon, inward structural buttress arm, sway pipes, bolted collar & detailed weapon housing
    const muzzleZ = buildGroundedDetailedTurret({
      structureRoot,
      anchor,
      yawPivot,
      pitchPivot,
      recoilGroup,
      specType: spec.type,
      basePos: new THREE.Vector3(x, spec.y, z),
      isVentral,
      hullMat,
      armorMat,
      trimMat,
      frameMat,
      darkBarrelMat,
      statusMat,
      boxGeo,
      hexGeo,
      octGeo,
      cyl12Geo,
      sphere12Geo,
    });

    // Armored pedestal upgrade collar boost at turret Lv 3+
    if (i < 12) {
      const collar = addCyl(anchor, octGeo, 1.56, 0.22, 0, 0.04, 0, trimMat);
      upgradeTiers.turrets[1].push(collar);
    }

    turrets.push({
      index: i,
      type: spec.type,
      sector: sectorFromAngleDeg(spec.angleDeg),
      unlockOrder: spec.unlockOrder,
      isVentral,
      anchor,
      yawPivot,
      pitchPivot,
      recoilGroup,
      muzzleLocal: new THREE.Vector3(0, 0.06, muzzleZ),
      statusMat,
      accentHex,
      basePos: new THREE.Vector3(x, spec.y, z),
    });
  }

  // =========================================================================
  // 9B. 4 COMPACT HULL-MOUNTED MINI LASER GUNS (Independent single-target)
  // =========================================================================
  const miniLasers: StationMiniLaserRig[] = [];
  const miniAngles = [45, 135, 225, 315];
  const miniRadius = 6.2;
  const miniY = 2.65;
  const miniColors = [0x22d3ee, 0x38bdf8, 0x2dd4bf, 0x67e8f9];
  for (let i = 0; i < 4; i++) {
    const rad = THREE.MathUtils.degToRad(miniAngles[i]);
    const mx = Math.sin(rad) * miniRadius;
    const mz = -Math.cos(rad) * miniRadius;
    const anchor = new THREE.Group();
    anchor.position.set(mx, miniY, mz);
    structureRoot.add(anchor);

    // Compact grounded octagonal pedestal seated straight into the central upper deck
    addCyl(anchor, octGeo, 0.42, 0.24, 0, 0.08, 0, trimMat);
    addCyl(anchor, hexGeo, 0.3, 0.16, 0, 0.26, 0, armorMat);

    const yawPivot = new THREE.Group();
    yawPivot.position.set(0, 0.34, 0);
    anchor.add(yawPivot);

    // Small armored gimbal cradle
    addBox(yawPivot, 0.46, 0.16, 0.42, 0, 0.06, 0, hullMat);

    const pitchPivot = new THREE.Group();
    pitchPivot.position.set(0, 0.18, 0);
    yawPivot.add(pitchPivot);

    const barrelGroup = new THREE.Group();
    pitchPivot.add(barrelGroup);

    const accentHex = miniColors[i];
    const statusMat = trackMat(new THREE.MeshBasicMaterial({ color: accentHex }));

    // Sleek compact emitter housing + twin slender optical laser barrels
    addBox(barrelGroup, 0.34, 0.18, 0.36, 0, 0.02, 0.02, darkBarrelMat);
    for (const bx of [-0.09, 0.09]) {
      const barrel = new THREE.Mesh(cyl12Geo, trimMat);
      barrel.scale.set(0.036, 0.56, 0.036);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.02, 0.42);
      barrelGroup.add(barrel);

      const emitterTip = new THREE.Mesh(sphere12Geo, statusMat);
      emitterTip.scale.setScalar(0.045);
      emitterTip.position.set(bx, 0.02, 0.72);
      barrelGroup.add(emitterTip);
    }

    // Small optical visor dome on top of turret head
    const sensor = new THREE.Mesh(sphere12Geo, statusMat);
    sensor.scale.setScalar(0.065);
    sensor.position.set(0, 0.12, 0.06);
    barrelGroup.add(sensor);

    miniLasers.push({
      anchor,
      yawPivot,
      pitchPivot,
      barrelGroup,
      muzzleLocal: new THREE.Vector3(0, 0.02, 0.74),
      statusMat,
      accentHex,
    });
  }

  // =========================================================================
  // 9C. 5 SMALL SPHERICAL LASER EMITTERS (Pentagonal array for 5-Beam Tear)
  // =========================================================================
  const fiveLaserSpheres: StationLaserSphereRig[] = [];
  const sphereEmitterRadius = 7.45;
  const sphereEmitterY = 3.2;
  const sphereClampGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.048, 8, 20));
  const sphereOrbGeo = trackGeo(new THREE.SphereGeometry(0.32, 16, 12));
  const sphereHaloGeo = trackGeo(new THREE.SphereGeometry(0.48, 14, 10));
  for (let i = 0; i < 5; i++) {
    const rad = THREE.MathUtils.degToRad(i * 72);
    const sx = Math.sin(rad) * sphereEmitterRadius;
    const sz = -Math.cos(rad) * sphereEmitterRadius;
    const anchor = new THREE.Group();
    anchor.position.set(sx, sphereEmitterY, sz);
    structureRoot.add(anchor);

    // Compact seated mounting collar + triad strut cradle holding a small laser sphere
    addCyl(anchor, octGeo, 0.44, 0.22, 0, -0.34, 0, trimMat);
    addCyl(anchor, hexGeo, 0.34, 0.24, 0, -0.14, 0, armorMat);
    const clampRingA = new THREE.Mesh(sphereClampGeo, trimMat);
    clampRingA.rotation.x = Math.PI / 2;
    clampRingA.position.y = 0.24;
    anchor.add(clampRingA);
    const clampRingB = new THREE.Mesh(sphereClampGeo, darkBarrelMat);
    clampRingB.rotation.y = rad;
    clampRingB.scale.setScalar(0.92);
    clampRingB.position.y = 0.24;
    anchor.add(clampRingB);

    const orbMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentColor0.clone(),
        transparent: true,
        opacity: 0.94,
      }),
    );
    const orbMesh = new THREE.Mesh(sphereOrbGeo, orbMat);
    orbMesh.position.y = 0.24;
    anchor.add(orbMesh);

    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const haloMesh = new THREE.Mesh(sphereHaloGeo, haloMat);
    haloMesh.position.y = 0.24;
    anchor.add(haloMesh);

    fiveLaserSpheres.push({
      anchor,
      orbMesh,
      orbMat,
      haloMesh,
      haloMat,
      muzzleLocal: new THREE.Vector3(0, 0.24, 0),
    });
  }

  // =========================================================================
  // 10. BLINKING NAVIGATION BEACONS (InstancedMesh)
  // =========================================================================
  const beaconPositions: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    beaconPositions.push(new THREE.Vector3(Math.cos(a) * 12.6, i % 2 === 0 ? 1.8 : -1.8, Math.sin(a) * 12.6));
  }
  beaconPositions.push(new THREE.Vector3(0, 10.6, -1.85));
  const beaconInst = new THREE.InstancedMesh(sphere12Geo, beaconMat, beaconPositions.length);
  const _bm = new THREE.Matrix4();
  const _bq = new THREE.Quaternion();
  const _bs = new THREE.Vector3(0.18, 0.18, 0.18);
  for (let i = 0; i < beaconPositions.length; i++) {
    _bm.compose(beaconPositions[i], _bq, _bs);
    beaconInst.setMatrixAt(i, _bm);
  }
  beaconInst.instanceMatrix.needsUpdate = true;
  structureRoot.add(beaconInst);

  // =========================================================================
  // 11. 4 QUADRANT SECTOR INDICATOR ARCS
  // =========================================================================
  const arcAngles = [
    Math.PI * 0.28, // north (-Z after rotateX -PI/2 -> +Y maps to -Z)
    -Math.PI * 0.22, // east (+X)
    -Math.PI * 0.72, // south (+Z)
    Math.PI * 0.78, // west (-X)
  ];
  for (let s = 0; s < 4; s++) {
    const arcGeo = trackGeo(new THREE.RingGeometry(13.55, 13.88, 24, 1, arcAngles[s], Math.PI * 0.44));
    arcGeo.rotateX(-Math.PI / 2);
    const arcMesh = new THREE.Mesh(arcGeo, sectorMats[s]);
    arcMesh.position.y = -0.15;
    arcMesh.renderOrder = 2;
    root.add(arcMesh);
  }

  // =========================================================================
  // 12. DUAL FULL-STATION FRESNEL HEX SHIELD DOMES
  // =========================================================================
  const shieldInnerGeo = trackGeo(new THREE.SphereGeometry(15.4, 40, 26));
  const shieldInnerMesh = new THREE.Mesh(shieldInnerGeo, shieldInnerMat);
  shieldInnerMesh.renderOrder = 5;
  root.add(shieldInnerMesh);

  const shieldOuterGeo = trackGeo(new THREE.SphereGeometry(17.1, 40, 26));
  const shieldOuterMesh = new THREE.Mesh(shieldOuterGeo, shieldOuterMat);
  shieldOuterMesh.renderOrder = 6;
  shieldOuterMesh.visible = false;
  root.add(shieldOuterMesh);

  // =========================================================================
  // 13. 4 DEFENSE ZONE RINGS
  // =========================================================================
  const zoneRingGeo = trackGeo(new THREE.RingGeometry(0.994, 1.0, 96));
  zoneRingGeo.rotateX(-Math.PI / 2);
  const makeZoneRing = (hex: number) => {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(zoneRingGeo, mat);
    mesh.position.y = -0.45;
    mesh.renderOrder = 1;
    root.add(mesh);
    return { mesh, mat };
  };
  const zrSafe = makeZoneRing(0x34d399);
  const zrWarn = makeZoneRing(0xfbbf24);
  const zrDef = makeZoneRing(0x38bdf8);
  const zrMax = makeZoneRing(0xfb7185);

  const zoneRingMeshes = {
    safe: zrSafe.mesh,
    warning: zrWarn.mesh,
    defense: zrDef.mesh,
    maximum: zrMax.mesh,
  };
  const zoneRingMats = {
    safe: zrSafe.mat,
    warning: zrWarn.mat,
    defense: zrDef.mat,
    maximum: zrMax.mat,
  };

  // Warp-in / rebuild flash ring
  const warpRingGeo = trackGeo(new THREE.RingGeometry(0.75, 1.0, 48));
  warpRingGeo.rotateX(-Math.PI / 2);
  const warpRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor0.clone(),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const warpRingMesh = new THREE.Mesh(warpRingGeo, warpRingMat);
  warpRingMesh.visible = false;
  warpRingMesh.renderOrder = 8;
  root.add(warpRingMesh);

  // =========================================================================
  // COMPOSITE SHIELD DRONE FACTORY
  // =========================================================================
  const dronePanelGeo = trackGeo(new THREE.PlaneGeometry(3.0, 2.75));
  const droneWingPanelGeo = trackGeo(new THREE.PlaneGeometry(1.55, 2.2));
  const droneRingGeo = trackGeo(new THREE.TorusGeometry(0.95, 0.055, 8, 24));

  const appearanceVariants = buildStationAppearanceVariants(structureRoot, {
    hullMat,
    armorMat,
    trimMat,
    frameMat,
    glowMat,
    glassMat,
    hangarMat,
    thrusterMat,
    trackGeo,
  });
  for (let i = 0; i < appearanceVariants.rotating.length; i++) {
    rotating.push(appearanceVariants.rotating[i]);
  }
  let activeEngineSkin: StationEngineSkinId = initialConfig.engineSkin ?? 'default';

  const createShieldDroneRig = (): StationShieldDroneRig => {
    const dRoot = new THREE.Group();
    const skinAttach = attachShieldDroneSkins(dRoot, {
      hullMat,
      armorMat,
      trimMat,
      glowMat,
      barrierMats: droneBarrierMats,
      trackGeo,
    });
    for (let i = 0; i < skinAttach.barrierSpinners.length; i++) {
      droneBarrierSpinners.push(skinAttach.barrierSpinners[i]);
    }
    const chassis = skinAttach.defaultChassis;
    // Armored core chassis (faces +Z outward)
    addCyl(chassis, hexGeo, 0.56, 0.36, 0, 0, -0.35, armorMat, Math.PI / 2);
    addBox(chassis, 1.35, 0.16, 0.42, 0, 0, -0.45, hullMat);
    addBox(chassis, 0.16, 0.95, 0.38, 0, 0, -0.45, trimMat);
    // Forward projector emitter
    addCyl(chassis, octGeo, 0.24, 0.34, 0, 0, 0.05, glowMat, Math.PI / 2);
    // Rear ion thruster dot
    const tMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    addCyl(chassis, sphere12Geo, 0.18, 0.18, 0, 0, -0.68, tMat);

    // Main curved-feel hex energy shield panel floating in front at +Z = 0.58
    const panelMesh = new THREE.Mesh(dronePanelGeo, dronePanelMat);
    panelMesh.position.set(0, 0, 0.58);
    panelMesh.renderOrder = 7;
    dRoot.add(panelMesh);

    // Mk.II+ flanking wing shield panels angled slightly inward
    const wingPanels = new THREE.Group();
    const lp = new THREE.Mesh(droneWingPanelGeo, dronePanelMat);
    lp.position.set(-1.95, 0, 0.32);
    lp.rotation.y = 0.36;
    lp.renderOrder = 7;
    const rp = new THREE.Mesh(droneWingPanelGeo, dronePanelMat);
    rp.position.set(1.95, 0, 0.32);
    rp.rotation.y = -0.36;
    rp.renderOrder = 7;
    wingPanels.add(lp, rp);
    dRoot.add(wingPanels);

    // Mk.III+ emitter halo ring
    const haloRing = new THREE.Mesh(droneRingGeo, glowMat);
    haloRing.position.set(0, 0, 0.18);
    dRoot.add(haloRing);

    // Advanced outer crown projectors
    const outerCrown = new THREE.Group();
    addBox(outerCrown, 0.18, 0.55, 0.28, -1.05, 0.95, -0.1, trimMat);
    addBox(outerCrown, 0.18, 0.55, 0.28, 1.05, 0.95, -0.1, trimMat);
    addBox(outerCrown, 0.18, 0.55, 0.28, -1.05, -0.95, -0.1, trimMat);
    addBox(outerCrown, 0.18, 0.55, 0.28, 1.05, -0.95, -0.1, trimMat);
    dRoot.add(outerCrown);

    // Hexagonal honeycomb impact absorption shield ripple (matches ship shields)
    const flashMat = trackMat(createShieldDroneBlockFlashMaterial(initialConfig.accentHex));
    droneFlashMats.push(flashMat);
    const flashMesh = new THREE.Mesh(dronePanelGeo, flashMat);
    flashMesh.position.set(0, 0, 0.68);
    flashMesh.scale.setScalar(1.38);
    flashMesh.visible = false;
    flashMesh.renderOrder = 8;
    dRoot.add(flashMesh);

    return {
      root: dRoot,
      panelMesh,
      wingPanels,
      haloRing,
      outerCrown,
      flashMesh,
      flashMat,
      thrusterMat: tMat,
      defaultChassis: chassis,
      skinGroups: skinAttach.skins,
      customBarriers: skinAttach.barriers,
      activeSkin: 'default',
      activeTier: 'Mk.I',
    };
  };

  const DRONE_BARRIER_STYLE_INDEX: Record<StationShieldDroneSkinId, number> = {
    default: 0,
    drone_1: 1,
    drone_2: 2,
    drone_3: 3,
    drone_4: 4,
    drone_5: 5,
  };

  const syncShieldDroneVisualState = (rig: StationShieldDroneRig) => {
    const skin = rig.activeSkin;
    const tier = rig.activeTier;
    const isDefault = skin === 'default';
    const s = tier === 'Advanced' ? 1.24 : tier === 'Mk.III' ? 1.12 : tier === 'Mk.II' ? 1.04 : 0.92;

    rig.defaultChassis.visible = isDefault;
    rig.panelMesh.visible = isDefault;
    rig.panelMesh.scale.setScalar(s);
    rig.wingPanels.visible = isDefault && (tier === 'Mk.II' || tier === 'Mk.III' || tier === 'Advanced');
    rig.haloRing.visible = isDefault && (tier === 'Mk.III' || tier === 'Advanced');
    rig.outerCrown.visible = isDefault && tier === 'Advanced';

    (Object.keys(rig.skinGroups) as Array<Exclude<StationShieldDroneSkinId, 'default'>>).forEach((k) => {
      const active = k === skin;
      rig.skinGroups[k].visible = active;
      const b = rig.customBarriers[k];
      b.visible = active;
      if (active) b.scale.setScalar(s);
    });

    rig.flashMat.uniforms.uBarrierStyle.value = DRONE_BARRIER_STYLE_INDEX[skin] ?? 0;
  };

  const applyShieldDroneTier = (rig: StationShieldDroneRig, tier: StationShieldDroneTier) => {
    rig.activeTier = tier;
    syncShieldDroneVisualState(rig);
  };

  const applyShieldDroneSkin = (rig: StationShieldDroneRig, skin: StationShieldDroneSkinId) => {
    rig.activeSkin = skin;
    syncShieldDroneVisualState(rig);
  };

  const updateDroneBarrierEffects = (elapsed: number, dt: number) => {
    (Object.keys(droneBarrierMats) as Array<Exclude<StationShieldDroneSkinId, 'default'>>).forEach((k) => {
      droneBarrierMats[k].uniforms.uTime.value = elapsed;
    });
    if (dt > 0) {
      for (let i = 0; i < droneBarrierSpinners.length; i++) {
        droneBarrierSpinners[i].rotation.z += dt * 1.15;
      }
    }
  };

  // =========================================================================
  // COMPOSITE HANGAR CRAFT FACTORY (6 CLASSES)
  // =========================================================================
  const craftAccentByType: Record<StationHangarCraftType, THREE.MeshBasicMaterial> = {
    interceptor: trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
    patrol: trackMat(new THREE.MeshBasicMaterial({ color: 0x60a5fa })),
    escort: trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 })),
    combat_drone: trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 })),
    repair_drone: trackMat(new THREE.MeshBasicMaterial({ color: 0x10b981 })),
    recon: trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc })),
  };

  const craftNoseGeo = trackGeo(new THREE.ConeGeometry(0.45, 1.2, 4));
  craftNoseGeo.rotateX(Math.PI / 2);

  const createHangarCraftRig = (type: StationHangarCraftType): StationHangarCraftRig => {
    const g = new THREE.Group();
    const em = craftAccentByType[type];
    if (type === 'interceptor') {
      const nose = new THREE.Mesh(craftNoseGeo, hullMat);
      nose.scale.set(0.65, 0.4, 1.1);
      g.add(nose);
      addBox(g, 1.35, 0.08, 0.45, 0, 0, -0.25, armorMat);
      addBox(g, 0.22, 0.14, 0.18, 0, 0, -0.58, em);
    } else if (type === 'patrol') {
      addBox(g, 0.55, 0.24, 1.15, 0, 0, 0, hullMat);
      addBox(g, 1.25, 0.1, 0.52, 0, 0, -0.1, trimMat);
      addBox(g, 0.14, 0.18, 0.9, -0.55, 0, -0.05, armorMat);
      addBox(g, 0.14, 0.18, 0.9, 0.55, 0, -0.05, armorMat);
      addBox(g, 0.34, 0.12, 0.14, 0, 0, -0.62, em);
    } else if (type === 'escort') {
      addBox(g, 0.88, 0.42, 1.65, 0, 0, 0, armorMat);
      addBox(g, 1.45, 0.2, 0.85, 0, -0.02, -0.15, hullMat);
      addBox(g, 0.24, 0.18, 0.65, -0.62, 0.12, 0.35, darkBarrelMat);
      addBox(g, 0.24, 0.18, 0.65, 0.62, 0.12, 0.35, darkBarrelMat);
      addBox(g, 0.52, 0.2, 0.16, 0, 0, -0.88, em);
    } else if (type === 'combat_drone') {
      addBox(g, 0.72, 0.12, 0.72, 0, 0, 0, armorMat, 0, Math.PI / 4, 0);
      addBox(g, 0.26, 0.14, 0.18, 0, 0, -0.34, em);
    } else if (type === 'repair_drone') {
      addCyl(g, hexGeo, 0.34, 0.26, 0, 0, 0, trimMat, Math.PI / 2);
      addBox(g, 0.08, 0.08, 0.48, -0.22, 0.14, 0.28, hullMat);
      addBox(g, 0.08, 0.08, 0.48, 0.22, -0.14, 0.28, hullMat);
      addCyl(g, sphere12Geo, 0.16, 0.16, 0, 0, 0.34, em);
    } else {
      // recon wide swept wing
      addBox(g, 0.38, 0.16, 0.9, 0, 0, 0, hullMat);
      addBox(g, 1.9, 0.06, 0.28, 0, 0, -0.18, armorMat);
      addCyl(g, cyl12Geo, 0.26, 0.08, 0, 0.14, -0.08, em);
    }
    return { root: g, type };
  };

  // =========================================================================
  // APPEARANCE & UPGRADE VISUAL SYNC
  // =========================================================================
  const SHIELD_STYLE_INDEX: Record<StationPartStyleId, number> = {
    default: 0,
    style_1: 1,
    style_2: 2,
    style_3: 3,
    style_4: 4,
    style_5: 5,
  };

  const ENGINE_BURN_INDEX: Record<StationEngineBurnStyleId, number> = {
    default: 0,
    burn_1: 1,
    burn_2: 2,
    burn_3: 3,
    burn_4: 4,
    burn_5: 5,
  };

  const applyAppearance = (
    arch: StationArchitectureId,
    finishId: ShipArmorFinishId,
    accentHex: string,
    softGl: boolean,
    parts: StationPartsConfig = DEFAULT_STATION_PARTS,
    engineSkin: StationEngineSkinId = 'default',
    engineBurnStyle: StationEngineBurnStyleId = 'default',
    stationGlowBrightness = 1.0,
  ) => {
    const showDefaultHull = parts.hull === 'default';
    (Object.keys(archGroups) as StationArchitectureId[]).forEach((k) => {
      archGroups[k].visible = showDefaultHull && k === arch;
    });
    (Object.keys(appearanceVariants.hullVariants) as Array<Exclude<StationPartStyleId, 'default'>>).forEach((k) => {
      appearanceVariants.hullVariants[k].visible = parts.hull === k;
    });
    (Object.keys(appearanceVariants.wingVariants) as Array<Exclude<StationPartStyleId, 'default'>>).forEach((k) => {
      appearanceVariants.wingVariants[k].visible = parts.wings === k;
    });
    commandGroup.visible = parts.spire === 'default';
    (Object.keys(appearanceVariants.spireVariants) as Array<Exclude<StationPartStyleId, 'default'>>).forEach((k) => {
      appearanceVariants.spireVariants[k].visible = parts.spire === k;
    });
    activeEngineSkin = engineSkin;
    engineGroup.visible = engineSkin === 'default';
    (Object.keys(appearanceVariants.engineVariants) as Array<Exclude<StationEngineSkinId, 'default'>>).forEach((k) => {
      appearanceVariants.engineVariants[k].group.visible = engineSkin === k;
    });
    const shieldStyleVal = SHIELD_STYLE_INDEX[parts.shield] ?? 0;
    shieldInnerMat.uniforms.uStyle.value = shieldStyleVal;
    shieldOuterMat.uniforms.uStyle.value = shieldStyleVal;

    const burnStyleVal = ENGINE_BURN_INDEX[engineBurnStyle] ?? 0;
    thrusterMat.uniforms.uBurnStyle.value = burnStyleVal;
    for (let i = 0; i < rcsMats.length; i++) {
      rcsMats[i].uniforms.uBurnStyle.value = burnStyleVal;
    }

    const fin = ARMOR_FINISH_MAP[finishId] ?? ARMOR_FINISH_MAP.titan_silver;
    hullMat.color.setHex(fin.hullHex);
    hullMat.metalness = fin.metalness;
    hullMat.roughness = fin.roughness;
    hullMat.envMapIntensity = fin.envIntensity;
    if ('clearcoat' in hullMat && typeof hullMat.clearcoat === 'number') {
      hullMat.clearcoat = fin.clearcoat;
    }
    hullMat.needsUpdate = true;

    armorMat.color.setHex(fin.armorHex);
    armorMat.roughness = fin.armorRoughness;
    armorMat.needsUpdate = true;

    trimMat.color.setHex(fin.trimHex);

    const glowScale = Math.min(2.5, Math.max(0.15, stationGlowBrightness));
    const ac = new THREE.Color(accentHex);
    glowMat.color.copy(ac);
    glowMat.emissive.copy(ac);
    glowMat.emissiveIntensity = 1.75 * glowScale;
    glassMat.emissive.copy(ac).multiplyScalar(0.55);
    glassMat.emissiveIntensity = 0.95 * glowScale;
    repairMat.emissiveIntensity = 1.4 * glowScale;
    hangarMat.color.copy(ac).lerp(new THREE.Color(0xffffff), 0.35);
    (coreMat.uniforms.uColorAccent.value as THREE.Color).copy(ac);
    (thrusterMat.uniforms.uColorMid.value as THREE.Color).copy(ac);
    (shieldInnerMat.uniforms.uColor.value as THREE.Color).copy(ac);
    (shieldOuterMat.uniforms.uColor.value as THREE.Color).copy(ac).lerp(new THREE.Color(0xffffff), 0.25);
    shieldInnerMat.uniforms.uGlowScale.value = glowScale;
    shieldOuterMat.uniforms.uGlowScale.value = glowScale;
    (dronePanelMat.uniforms.uColor.value as THREE.Color).copy(ac);
    (Object.keys(droneBarrierMats) as Array<Exclude<StationShieldDroneSkinId, 'default'>>).forEach((k) => {
      (droneBarrierMats[k].uniforms.uColor.value as THREE.Color).copy(ac);
    });
    for (let i = 0; i < droneFlashMats.length; i++) {
      (droneFlashMats[i].uniforms.uColor.value as THREE.Color).copy(ac);
    }
    (radarSweepMat.uniforms.uColor.value as THREE.Color).copy(ac);
    const rcsTint = ac.clone().lerp(new THREE.Color(0xbae6fd), 0.55);
    for (let i = 0; i < rcsMats.length; i++) {
      (rcsMats[i].uniforms.uColor.value as THREE.Color).copy(rcsTint);
    }
    rcsNozzleOnColor.copy(ac).lerp(new THREE.Color(0xffffff), 0.72);
    warpRingMat.color.copy(ac);
    if (coreLight) {
      coreLight.color.copy(ac);
      coreLight.intensity = 42 * glowScale;
    }
  };

  const syncUpgradeVisuals = (upgrades: Record<StationUpgradeBranchId, number>) => {
    (Object.keys(upgradeTiers) as StationUpgradeBranchId[]).forEach((branch) => {
      const lv = upgrades[branch] ?? 1;
      const tiers = upgradeTiers[branch];
      for (let t = 0; t < tiers.length; t++) {
        const show = lv >= t + 2;
        const list = tiers[t];
        for (let j = 0; j < list.length; j++) {
          list[j].visible = show;
        }
      }
    });
    const coreScale = 0.92 + ((upgrades.reactor_core ?? 1) - 1) * 0.08;
    coreSphere.scale.setScalar(coreScale);
    const aiScale = 0.42 + ((upgrades.automation ?? 1) - 1) * 0.1;
    aiCoreMesh.scale.set(aiScale, aiScale * 1.68, aiScale);
    shieldInnerMat.uniforms.uHexScale.value = 9.0 + ((upgrades.station_shield ?? 1) - 1) * 1.8;
    shieldOuterMat.uniforms.uHexScale.value = 12.5 + ((upgrades.station_shield ?? 1) - 1) * 1.9;
    const droneBoost = 0.85 + ((upgrades.shield_drones ?? 1) - 1) * 0.12;
    dronePanelMat.uniforms.uTierBoost.value = droneBoost;
    (Object.keys(droneBarrierMats) as Array<Exclude<StationShieldDroneSkinId, 'default'>>).forEach((k) => {
      droneBarrierMats[k].uniforms.uTierBoost.value = droneBoost;
    });
  };

  const setTurretIntact = (index: number, intact: boolean, enabled: boolean) => {
    const rig = turrets[index];
    if (!rig) return;
    rig.yawPivot.visible = intact;
    if (!intact) {
      rig.statusMat.color.setHex(0xef4444);
    } else if (!enabled) {
      rig.statusMat.color.setHex(0x475569);
    } else {
      rig.statusMat.color.setHex(rig.accentHex);
    }
  };

  const rcsChannels = [0, 0, 0, 0, 0, 0];
  const setRcsThrust = (
    px: number,
    nx: number,
    py: number,
    ny: number,
    pz: number,
    nz: number,
    elapsed: number,
    burnBrightness = 1.35,
  ) => {
    const bScale = Math.min(3.0, Math.max(0.2, burnBrightness));
    const sizeBoost = 0.92 + Math.min(1.8, bScale) * 0.22;
    rcsChannels[0] = px;
    rcsChannels[1] = nx;
    rcsChannels[2] = py;
    rcsChannels[3] = ny;
    rcsChannels[4] = pz;
    rcsChannels[5] = nz;
    for (let axis = 0; axis < 6; axis++) {
      const t = Math.min(1.4, Math.max(0, rcsChannels[axis]));
      const mat = rcsMats[axis];
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uBrightness.value = bScale;
      mat.uniforms.uIntensity.value = t * 1.15;
      rcsNozzleMats[axis].color
        .copy(rcsNozzleOffColor)
        .lerp(rcsNozzleOnColor, Math.min(1, t * 1.2 * Math.min(1.5, bScale)));
      const active = t > 0.025;
      const plumes = rcsPlumesByAxis[axis];
      for (let j = 0; j < plumes.length; j++) {
        const pl = plumes[j];
        pl.visible = active;
        if (active) {
          const jitter = 0.88 + 0.14 * Math.sin(elapsed * 36 + axis * 2.1 + j * 1.7);
          const w = (0.48 + Math.min(1, t) * 0.36) * (0.9 + bScale * 0.12);
          const len = (1.35 + t * 3.45) * jitter * (0.85 + Math.min(2.0, bScale) * 0.2);
          pl.scale.set(w, w, len);
        }
      }
    }

    // Also bias primary orbital thruster nacelles along net push vector so main engines respond too
    const tx = px - nx;
    const ty = py - ny;
    const tz = pz - nz;
    if (activeEngineSkin === 'default') {
      for (let i = 0; i < thrusterPlumes.length; i++) {
        const dir = thrusterPushDirs[i];
        const base = thrusterBaseScales[i];
        const align = Math.max(0, dir.x * tx + dir.y * ty + dir.z * tz);
        const flare = (0.78 + Math.min(1.35, align) * 0.92) * sizeBoost;
        const width = (0.98 + align * 0.22) * (0.92 + Math.min(1.6, bScale) * 0.12);
        thrusterPlumes[i].scale.set(base.x * width, base.y * width, base.z * flare);
      }
    } else {
      const rig = appearanceVariants.engineVariants[activeEngineSkin];
      if (rig) {
        for (let i = 0; i < rig.plumes.length; i++) {
          const dir = rig.pushDirs[i];
          const base = rig.baseScales[i];
          const align = Math.max(0, dir.x * tx + dir.y * ty + dir.z * tz);
          const flare = (0.84 + Math.min(1.4, align) * 0.96) * sizeBoost;
          const width = (1.0 + align * 0.24) * (0.92 + Math.min(1.6, bScale) * 0.12);
          rig.plumes[i].scale.set(base.x * width, base.y * width, base.z * flare);
        }
      }
    }
  };

  const unclippedMats = new Set<THREE.Material>([
    zoneRingMats.safe,
    zoneRingMats.warning,
    zoneRingMats.defense,
    zoneRingMats.maximum,
    warpRingMat,
    radarSweepMat,
  ]);
  const clipPlaneArr: THREE.Plane[] = [];
  const setClipPlane = (plane: THREE.Plane | null) => {
    clipPlaneArr.length = 0;
    if (plane) clipPlaneArr.push(plane);
    const activePlanes = plane ? clipPlaneArr : null;
    for (let i = 0; i < materials.length; i++) {
      const m = materials[i];
      if (unclippedMats.has(m)) continue;
      if (m instanceof THREE.ShaderMaterial) {
        if (m.uniforms.uClipActive && m.uniforms.uClipPlane) {
          m.uniforms.uClipActive.value = plane ? 1.0 : 0.0;
          if (plane) {
            (m.uniforms.uClipPlane.value as THREE.Vector4).set(
              plane.normal.x,
              plane.normal.y,
              plane.normal.z,
              plane.constant,
            );
          }
        }
      } else {
        m.clippingPlanes = activePlanes;
      }
    }
    for (let i = 0; i < turrets.length; i++) {
      turrets[i].statusMat.clippingPlanes = activePlanes;
    }
  };

  applyAppearance(
    initialConfig.architecture,
    initialConfig.armorFinishId,
    initialConfig.accentHex,
    isSoftwareGl,
    initialConfig.stationParts ?? DEFAULT_STATION_PARTS,
    initialConfig.engineSkin ?? 'default',
    initialConfig.engineBurnStyle ?? 'default',
    initialConfig.stationGlowBrightness ?? 1.0,
  );
  syncUpgradeVisuals(initialConfig.upgrades);

  const dispose = () => {
    beaconInst.dispose();
    detailTex.dispose();
    for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
    for (let i = 0; i < materials.length; i++) materials[i].dispose();
  };

  return {
    root,
    structureRoot,
    archGroups,
    turrets,
    miniLasers,
    fiveLaserSpheres,
    hangarSpawns,
    hangarForwards,
    shieldDockLocals,
    shieldInnerMesh,
    shieldOuterMesh,
    shieldInnerMat,
    shieldOuterMat,
    dronePanelMat,
    coreMat,
    thrusterMat,
    radarSweepMat,
    radarSweepMesh,
    radarDishPivot,
    zoneRingMeshes,
    zoneRingMats,
    sectorMats,
    beaconMat,
    aiCoreMesh,
    coreLight,
    warpRingMesh,
    warpRingMat,
    rotating,
    thrusterPlumes,
    applyAppearance,
    syncUpgradeVisuals,
    setTurretIntact,
    setRcsThrust,
    setClipPlane,
    createShieldDroneRig,
    applyShieldDroneTier,
    applyShieldDroneSkin,
    updateDroneBarrierEffects,
    createHangarCraftRig,
    dispose,
  };
}
