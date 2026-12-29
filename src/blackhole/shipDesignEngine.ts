import * as THREE from 'three';
import {
  buildLightsaberRingGroup,
  createLightsaberRingAuraMaterial,
  createLightsaberRingCoreMaterial,
} from '../spacefighter/fighterShaders';
import { ARCHITECTURE_STYLE_MAP, ARMOR_FINISH_MAP } from './shipDesignCatalog';
import { getShipTexturePack } from './shipDesignTextures';
import {
  createFortressFireRig,
  getHullDamageVents,
  type FortressFireRig,
  type FortressNozzleSpec,
  type FortressShockStreamSpec,
} from './fortressFireVfx';
import { attachModularCapitalShipDetails } from './modularShipDetailUpgrade';
import { createThrusterPlumeShaderMaterial } from './shaders';
import type {
  PlayerShipDesignConfig,
  PlayerShipDesignSlot,
  ShipArchitectureStyle,
  ShipArmorFinishId,
  ShipEngineModuleId,
  ShipHullModuleId,
  ShipTailModuleId,
  ShipTurretModuleId,
  ShipWingModuleId,
} from './types';

export interface DeployableLimb {
  object: THREE.Object3D;
  restPos: THREE.Vector3;
  openPos: THREE.Vector3;
  restRot: THREE.Euler;
  openRot: THREE.Euler;
}

export interface PlayerCustomUpgradeRing {
  object: THREE.Object3D;
  unlockTier: number; // 0..5 (from getVisualTierForLevel)
  unlockOverlord: number; // 0..2
}

export interface PlayerCustomShipHandle {
  root: THREE.Group;
  tierGroups: THREE.Group[]; // 5 groups for tierIndex 1..5 (Lv 6, 11, 16, 21, 26)
  overlordGroups: THREE.Group[]; // 2 groups for overlordExtraRank 1..2 (Lv 31, 36+)
  upgradeRings: PlayerCustomUpgradeRing[];
  deployables: DeployableLimb[];
  thrusterCones: THREE.Mesh[];
  turretHeads: THREE.Object3D[];
  muzzleMarkers: THREE.Object3D[];
  saberMaterials: THREE.ShaderMaterial[];
  materials: THREE.Material[];
  structuralKey: string;
  deployProgress: number;
  fireRig?: FortressFireRig;
  plumeMaterial?: THREE.ShaderMaterial;
  applyAppearance: (
    armorFinishId: ShipArmorFinishId,
    accentHex: string,
    design?: PlayerShipDesignConfig,
  ) => void;
  syncTierVisibility: (tierIndex: number, overlordRank: number) => void;
  updateDeployAnimation: (targetDeployed: boolean, dt: number) => void;
  dispose: () => void;
}

export interface FleetDesignMaterialBundle {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  stripeMat: THREE.Material;
  canopyMat: THREE.Material;
  reactorMat: THREE.Material;
  thrusterMat: THREE.Material;
}

export type FleetDesignShipClass =
  | 'interceptor'
  | 'frigate'
  | 'cruiser'
  | 'carrier'
  | 'saucer'
  | 'corvette'
  | 'destroyer'
  | 'dreadnought'
  | 'stealth_wing'
  | 'ring_ark'
  | 'support'
  | 'transport'
  | 'recon';

export interface HullSockets {
  wing: { x: number; y: number; z: number; scale: number };
  tail: { y: number; z: number; scale: number };
  engine: { y: number; z: number; spreadX: number; scale: number };
  bridge: { y: number; z: number; scale: number };
  turrets: ReadonlyArray<{ x: number; y: number; z: number; scale: number }>;
  shoulder: { x: number; y: number; z: number; scale: number };
  prow: { y: number; z: number; scale: number };
  hasHangar: boolean;
  hangarPos?: { x: number; y: number; z: number; w: number; h: number; d: number; mirrored?: boolean };
}

interface ShipDesignGeometryCache {
  all: THREE.BufferGeometry[];
  // Hulls (normalized ~2.6–3.4 long, centered at 0,0,0, +Z forward)
  hullSpear: THREE.BufferGeometry;
  hullSpearDeck: THREE.BufferGeometry;
  hullWedge: THREE.BufferGeometry;
  hullWedgeDeck: THREE.BufferGeometry;
  hullCatPontoon: THREE.BufferGeometry;
  hullCatBridge: THREE.BufferGeometry;
  hullModularCore: THREE.BufferGeometry;
  hullModularHex: THREE.BufferGeometry;
  hullStealth: THREE.BufferGeometry;
  hullStealthDeck: THREE.BufferGeometry;
  hullCrescentArc: THREE.BufferGeometry;
  hullCrescentSpine: THREE.BufferGeometry;
  hullMonolith: THREE.BufferGeometry;
  hullMonolithDeck: THREE.BufferGeometry;
  hullAsymMain: THREE.BufferGeometry;
  hullAsymPod: THREE.BufferGeometry;
  // Wings (right-side +X base, mirrored with scale.x = -1 for left)
  wingSwept: THREE.BufferGeometry;
  wingXBlade: THREE.BufferGeometry;
  wingVBlade: THREE.BufferGeometry;
  wingBat: THREE.BufferGeometry;
  wingArc: THREE.BufferGeometry;
  wingBlock: THREE.BufferGeometry;
  wingAsymBoom: THREE.BufferGeometry;
  wingAsymStub: THREE.BufferGeometry;
  // Tails
  tailFin: THREE.BufferGeometry;
  tailArch: THREE.BufferGeometry;
  tailRing: THREE.BufferGeometry;
  // Engines
  engineBell: THREE.BufferGeometry;
  engineCore: THREE.BufferGeometry;
  enginePlume: THREE.BufferGeometry;
  engineRing: THREE.BufferGeometry;
  engineNacelle: THREE.BufferGeometry;
  // Shared details
  boxUnit: THREE.BufferGeometry;
  canopyDome: THREE.BufferGeometry;
  turretBase: THREE.BufferGeometry;
  turretHead: THREE.BufferGeometry;
  barrelSlim: THREE.BufferGeometry;
  barrelHeavy: THREE.BufferGeometry;
  radarDish: THREE.BufferGeometry;
  cargoPod: THREE.BufferGeometry;
  hexCoil: THREE.BufferGeometry;
  spikeLance: THREE.BufferGeometry;
  // Low-LOD silhouettes
  lodDiamond: THREE.BufferGeometry;
  lodWedge: THREE.BufferGeometry;
  // Unit-radius lightsaber upgrade rings for player custom ships
  saberCoreUnit: THREE.BufferGeometry;
  saberAuraUnit: THREE.BufferGeometry;
}

let cachedGeos: ShipDesignGeometryCache | null = null;

function extrudePlan(
  pts: ReadonlyArray<readonly [number, number]>,
  depth: number,
  bevelSize = 0.04,
  bevelThickness = 0.03,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  // Map shape (x, y) -> world (x, +z forward), extrusion z -> world y (thickness)
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function extrudeSideFin(
  pts: ReadonlyArray<readonly [number, number]>,
  thickness: number,
  bevelSize = 0.015,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness: bevelSize * 0.8,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  // Map shape (+x forward, +y up) -> world (+z forward, +y up), extrusion -> x thickness
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function getShipDesignGeos(): ShipDesignGeometryCache {
  if (cachedGeos) return cachedGeos;
  const all: THREE.BufferGeometry[] = [];
  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    all.push(g);
    return g;
  };

  // --- Hulls (+Z forward) ---
  const hullSpear = reg(
    extrudePlan(
      [
        [0, 1.95],
        [0.24, 1.25],
        [0.52, 0.35],
        [0.58, -0.75],
        [0.42, -1.55],
        [-0.42, -1.55],
        [-0.58, -0.75],
        [-0.52, 0.35],
        [-0.24, 1.25],
      ],
      0.34,
      0.06,
      0.05,
    ),
  );
  const hullSpearDeck = reg(
    extrudePlan(
      [
        [0, 1.32],
        [0.28, 0.45],
        [0.36, -0.85],
        [0.26, -1.32],
        [-0.26, -1.32],
        [-0.36, -0.85],
        [-0.28, 0.45],
      ],
      0.16,
      0.04,
      0.03,
    ),
  );

  const hullWedge = reg(
    extrudePlan(
      [
        [0, 1.92],
        [0.48, 0.85],
        [1.08, -0.65],
        [1.02, -1.48],
        [0.42, -1.62],
        [-0.42, -1.62],
        [-1.02, -1.48],
        [-1.08, -0.65],
        [-0.48, 0.85],
      ],
      0.36,
      0.06,
      0.05,
    ),
  );
  const hullWedgeDeck = reg(
    extrudePlan(
      [
        [0, 1.22],
        [0.38, 0.35],
        [0.74, -0.68],
        [0.64, -1.28],
        [-0.64, -1.28],
        [-0.74, -0.68],
        [-0.38, 0.35],
      ],
      0.22,
      0.04,
      0.04,
    ),
  );

  const hullCatPontoon = reg(
    extrudePlan(
      [
        [0, 1.88],
        [0.26, 1.35],
        [0.34, 0.25],
        [0.36, -1.42],
        [0.22, -1.68],
        [-0.22, -1.68],
        [-0.36, -1.42],
        [-0.34, 0.25],
        [-0.26, 1.35],
      ],
      0.42,
      0.05,
      0.04,
    ),
  );
  const hullCatBridge = reg(
    extrudePlan(
      [
        [-0.72, 0.45],
        [0.72, 0.45],
        [0.78, -0.65],
        [-0.78, -0.65],
      ],
      0.28,
      0.04,
      0.03,
    ),
  );

  const hullModularCore = reg(new THREE.BoxGeometry(0.68, 0.4, 3.1));
  const hullModularHex = reg(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 6));
  hullModularHex.rotateX(Math.PI * 0.5);

  const hullStealth = reg(
    extrudePlan(
      [
        [0, 1.82],
        [0.68, 0.42],
        [1.18, -0.38],
        [0.64, -1.22],
        [0, -0.88],
        [-0.64, -1.22],
        [-1.18, -0.38],
        [-0.68, 0.42],
      ],
      0.22,
      0.05,
      0.04,
    ),
  );
  const hullStealthDeck = reg(
    extrudePlan(
      [
        [0, 1.24],
        [0.44, 0.12],
        [0.36, -0.68],
        [0, -0.46],
        [-0.36, -0.68],
        [-0.44, 0.12],
      ],
      0.16,
      0.04,
      0.03,
    ),
  );

  const hullCrescentArc = reg(new THREE.TorusGeometry(1.18, 0.24, 10, 28, Math.PI * 1.28));
  hullCrescentArc.rotateX(Math.PI * 0.5);
  // Center the open gap facing forward (+Z) or curved brow facing forward (+Z)
  hullCrescentArc.rotateY(-Math.PI * 0.14);
  hullCrescentArc.scale(1.12, 0.56, 1.0);

  const hullCrescentSpine = reg(
    extrudePlan(
      [
        [0, 1.72],
        [0.3, 0.88],
        [0.38, -0.65],
        [0.24, -1.48],
        [-0.24, -1.48],
        [-0.38, -0.65],
        [-0.3, 0.88],
      ],
      0.28,
      0.04,
      0.03,
    ),
  );

  const hullMonolith = reg(
    extrudePlan(
      [
        [0.54, 1.65],
        [0.86, 1.18],
        [0.94, -1.18],
        [0.68, -1.62],
        [-0.68, -1.62],
        [-0.94, -1.18],
        [-0.86, 1.18],
        [-0.54, 1.65],
      ],
      0.56,
      0.06,
      0.05,
    ),
  );
  const hullMonolithDeck = reg(
    extrudePlan(
      [
        [0.42, 1.22],
        [0.66, 0.82],
        [0.68, -1.15],
        [0.48, -1.42],
        [-0.48, -1.42],
        [-0.68, -1.15],
        [-0.66, 0.82],
        [-0.42, 1.22],
      ],
      0.26,
      0.04,
      0.04,
    ),
  );

  const hullAsymMain = reg(
    extrudePlan(
      [
        [0.12, 1.88],
        [0.42, 1.15],
        [0.56, -0.35],
        [0.48, -1.52],
        [-0.38, -1.52],
        [-0.58, -0.45],
        [-0.46, 0.78],
        [-0.18, 1.48],
      ],
      0.4,
      0.05,
      0.04,
    ),
  );
  const hullAsymPod = reg(
    extrudePlan(
      [
        [0, 1.38],
        [0.24, 0.92],
        [0.26, -1.18],
        [0.12, -1.46],
        [-0.12, -1.46],
        [-0.26, -1.18],
        [-0.24, 0.92],
      ],
      0.28,
      0.04,
      0.03,
    ),
  );

  // --- Wings (rooted at x=0, extending to +X) ---
  const wingSwept = reg(
    extrudePlan(
      [
        [0, 0.56],
        [1.48, -0.22],
        [1.56, -0.58],
        [0.28, -0.78],
        [0, -0.58],
      ],
      0.08,
      0.02,
      0.015,
    ),
  );
  const wingXBlade = reg(
    extrudePlan(
      [
        [0, 0.42],
        [1.52, -0.04],
        [1.48, -0.34],
        [0.18, -0.52],
        [0, -0.38],
      ],
      0.06,
      0.016,
      0.012,
    ),
  );
  const wingVBlade = reg(
    extrudePlan(
      [
        [0, 0.25],
        [1.46, 0.72],
        [1.56, 0.34],
        [0.34, -0.56],
        [0, -0.46],
      ],
      0.08,
      0.02,
      0.015,
    ),
  );
  const wingBat = reg(
    extrudePlan(
      [
        [0, 0.62],
        [0.86, 0.14],
        [1.58, -0.34],
        [1.12, -0.82],
        [0.58, -0.46],
        [0.18, -0.74],
        [0, -0.52],
      ],
      0.065,
      0.018,
      0.012,
    ),
  );
  const wingArc = reg(new THREE.TorusGeometry(1.16, 0.1, 8, 22, Math.PI * 0.68));
  wingArc.rotateX(Math.PI * 0.5);
  wingArc.rotateY(-Math.PI * 0.34);
  wingArc.scale(1.0, 0.45, 1.15);

  const wingBlock = reg(
    extrudePlan(
      [
        [0, 0.64],
        [1.12, 0.44],
        [1.18, -0.38],
        [0.62, -0.68],
        [0, -0.62],
      ],
      0.16,
      0.025,
      0.02,
    ),
  );
  const wingAsymBoom = reg(
    extrudePlan(
      [
        [0, 0.28],
        [1.22, 0.18],
        [1.28, -0.22],
        [0, -0.28],
      ],
      0.14,
      0.02,
      0.015,
    ),
  );
  const wingAsymStub = reg(
    extrudePlan(
      [
        [0, 0.36],
        [0.72, 0.04],
        [0.68, -0.36],
        [0, -0.42],
      ],
      0.09,
      0.018,
      0.014,
    ),
  );

  // --- Tails ---
  const tailFin = reg(
    extrudeSideFin(
      [
        [0.36, 0],
        [-0.38, 0.72],
        [-0.64, 0.68],
        [-0.44, 0],
      ],
      0.06,
      0.012,
    ),
  );
  const tailArch = reg(new THREE.TorusGeometry(0.68, 0.08, 8, 18, Math.PI));
  const tailRing = reg(new THREE.TorusGeometry(0.62, 0.065, 8, 22));

  // --- Engines ---
  const engineBell = reg(new THREE.CylinderGeometry(0.14, 0.19, 0.34, 10));
  engineBell.rotateX(Math.PI * 0.5);
  const engineCore = reg(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10));
  engineCore.rotateX(Math.PI * 0.5);
  const enginePlume = reg(new THREE.ConeGeometry(0.114, 1.56, 22, 14, true));
  enginePlume.rotateX(-Math.PI * 0.5);
  enginePlume.translate(0, 0, -0.78);
  const engineRing = reg(new THREE.TorusGeometry(0.46, 0.075, 10, 24));
  const engineNacelle = reg(new THREE.CylinderGeometry(0.18, 0.21, 1.18, 8));
  engineNacelle.rotateX(Math.PI * 0.5);

  // --- Details ---
  const boxUnit = reg(new THREE.BoxGeometry(1, 1, 1));
  const canopyDome = reg(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
  canopyDome.scale(0.92, 0.68, 1.85);
  const turretBase = reg(new THREE.CylinderGeometry(0.16, 0.2, 0.09, 8));
  const turretHead = reg(new THREE.BoxGeometry(0.2, 0.11, 0.24));
  const barrelSlim = reg(new THREE.CylinderGeometry(0.02, 0.024, 0.44, 6));
  barrelSlim.rotateX(Math.PI * 0.5);
  barrelSlim.translate(0, 0, 0.22);
  const barrelHeavy = reg(new THREE.CylinderGeometry(0.036, 0.044, 0.62, 6));
  barrelHeavy.rotateX(Math.PI * 0.5);
  barrelHeavy.translate(0, 0, 0.31);
  const radarDish = reg(new THREE.CylinderGeometry(0.42, 0.08, 0.1, 14));
  radarDish.rotateX(Math.PI * 0.38);
  const cargoPod = reg(new THREE.BoxGeometry(0.36, 0.3, 0.58));
  const hexCoil = reg(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 6));
  const spikeLance = reg(new THREE.ConeGeometry(0.07, 0.78, 5));
  spikeLance.rotateX(Math.PI * 0.5);
  spikeLance.translate(0, 0, 0.39);

  // --- Low-LOD silhouettes ---
  const lodDiamond = reg(new THREE.ConeGeometry(0.34, 1.15, 4));
  lodDiamond.rotateX(Math.PI * 0.5);
  lodDiamond.scale(1.25, 0.38, 1.0);
  const lodWedge = reg(new THREE.ConeGeometry(0.55, 1.25, 3));
  lodWedge.rotateX(Math.PI * 0.5);
  lodWedge.scale(1.25, 0.24, 1.0);

  // --- Unit-radius lightsaber upgrade rings ---
  const saberCoreUnit = reg(new THREE.TorusGeometry(1.0, 0.01, 10, 64));
  const saberAuraUnit = reg(new THREE.TorusGeometry(1.0, 0.036, 10, 64));

  cachedGeos = {
    all,
    hullSpear,
    hullSpearDeck,
    hullWedge,
    hullWedgeDeck,
    hullCatPontoon,
    hullCatBridge,
    hullModularCore,
    hullModularHex,
    hullStealth,
    hullStealthDeck,
    hullCrescentArc,
    hullCrescentSpine,
    hullMonolith,
    hullMonolithDeck,
    hullAsymMain,
    hullAsymPod,
    wingSwept,
    wingXBlade,
    wingVBlade,
    wingBat,
    wingArc,
    wingBlock,
    wingAsymBoom,
    wingAsymStub,
    tailFin,
    tailArch,
    tailRing,
    engineBell,
    engineCore,
    enginePlume,
    engineRing,
    engineNacelle,
    boxUnit,
    canopyDome,
    turretBase,
    turretHead,
    barrelSlim,
    barrelHeavy,
    radarDish,
    cargoPod,
    hexCoil,
    spikeLance,
    lodDiamond,
    lodWedge,
    saberCoreUnit,
    saberAuraUnit,
  };
  return cachedGeos;
}

export function disposeShipDesignGeoCache(): void {
  if (!cachedGeos) return;
  cachedGeos.all.forEach((g) => g.dispose());
  cachedGeos = null;
}

interface BuildMatSet {
  hull: THREE.Material;
  armor: THREE.Material;
  trim: THREE.Material;
  glow: THREE.Material;
  canopy: THREE.Material;
  thruster: THREE.Material;
  hangar: THREE.Material;
}

export function getHullSockets(hullId: ShipHullModuleId): HullSockets {
  switch (hullId) {
    case 'wedge':
      return {
        wing: { x: 0.72, y: -0.02, z: -0.78, scale: 0.84 },
        tail: { y: 0.36, z: -1.18, scale: 0.96 },
        engine: { y: 0.0, z: -1.56, spreadX: 0.44, scale: 1.04 },
        bridge: { y: 0.44, z: -0.52, scale: 1.08 },
        turrets: [
          { x: 0, y: 0.36, z: 0.42, scale: 0.95 },
          { x: 0.56, y: 0.24, z: -0.52, scale: 0.82 },
          { x: -0.56, y: 0.24, z: -0.52, scale: 0.82 },
        ],
        shoulder: { x: 0.62, y: 0.2, z: -0.18, scale: 1.0 },
        prow: { y: 0.0, z: 1.72, scale: 0.95 },
        hasHangar: true,
        hangarPos: { x: 0.64, y: -0.12, z: -0.85, w: 0.42, h: 0.14, d: 0.52, mirrored: true },
      };
    case 'catamaran':
      return {
        wing: { x: 0.96, y: 0.0, z: -0.35, scale: 0.78 },
        tail: { y: 0.34, z: -1.15, scale: 1.0 },
        engine: { y: 0.0, z: -1.62, spreadX: 0.68, scale: 1.08 },
        bridge: { y: 0.42, z: -0.18, scale: 1.12 },
        turrets: [
          { x: 0.68, y: 0.29, z: 0.55, scale: 0.88 },
          { x: -0.68, y: 0.29, z: 0.55, scale: 0.88 },
          { x: 0, y: 0.24, z: -0.55, scale: 0.95 },
        ],
        shoulder: { x: 0.72, y: 0.24, z: -0.42, scale: 1.05 },
        prow: { y: 0.0, z: 1.78, scale: 1.0 },
        hasHangar: true,
        hangarPos: { x: 0, y: -0.04, z: 0.38, w: 0.62, h: 0.22, d: 0.44, mirrored: false },
      };
    case 'modular':
      return {
        wing: { x: 0.42, y: 0.0, z: -0.25, scale: 0.96 },
        tail: { y: 0.32, z: -1.18, scale: 0.94 },
        engine: { y: 0.0, z: -1.52, spreadX: 0.32, scale: 1.0 },
        bridge: { y: 0.4, z: 0.68, scale: 0.98 },
        turrets: [
          { x: 0, y: 0.34, z: -0.05, scale: 0.92 },
          { x: 0.44, y: 0.16, z: 0.58, scale: 0.78 },
          { x: -0.44, y: 0.16, z: 0.58, scale: 0.78 },
        ],
        shoulder: { x: 0.48, y: 0.18, z: -0.65, scale: 0.95 },
        prow: { y: 0.0, z: 1.56, scale: 0.95 },
        hasHangar: true,
        hangarPos: { x: 0, y: -0.22, z: 0.15, w: 0.48, h: 0.12, d: 0.92, mirrored: false },
      };
    case 'stealth':
      return {
        wing: { x: 0.76, y: -0.02, z: -0.32, scale: 0.88 },
        tail: { y: 0.2, z: -0.78, scale: 0.84 },
        engine: { y: -0.01, z: -0.92, spreadX: 0.36, scale: 0.86 },
        bridge: { y: 0.26, z: 0.24, scale: 0.88 },
        turrets: [
          { x: 0, y: 0.24, z: -0.26, scale: 0.78 },
          { x: 0.52, y: 0.14, z: -0.42, scale: 0.68 },
          { x: -0.52, y: 0.14, z: -0.42, scale: 0.68 },
        ],
        shoulder: { x: 0.54, y: 0.14, z: -0.08, scale: 0.84 },
        prow: { y: 0.0, z: 1.72, scale: 0.85 },
        hasHangar: false,
      };
    case 'crescent':
      return {
        wing: { x: 1.05, y: 0.0, z: -0.24, scale: 0.82 },
        tail: { y: 0.24, z: -1.24, scale: 0.92 },
        engine: { y: 0.0, z: -1.44, spreadX: 0.36, scale: 0.92 },
        bridge: { y: 0.3, z: 0.12, scale: 0.96 },
        turrets: [
          { x: 0, y: 0.26, z: 0.92, scale: 0.84 },
          { x: 0.92, y: 0.16, z: 0.18, scale: 0.76 },
          { x: -0.92, y: 0.16, z: 0.18, scale: 0.76 },
        ],
        shoulder: { x: 0.86, y: 0.18, z: -0.25, scale: 0.88 },
        prow: { y: 0.0, z: 1.62, scale: 0.9 },
        hasHangar: true,
        hangarPos: { x: 0, y: -0.14, z: -0.35, w: 0.54, h: 0.14, d: 0.42, mirrored: false },
      };
    case 'monolith':
      return {
        wing: { x: 0.82, y: 0.02, z: -0.28, scale: 0.86 },
        tail: { y: 0.48, z: -1.16, scale: 1.04 },
        engine: { y: 0.0, z: -1.56, spreadX: 0.48, scale: 1.12 },
        bridge: { y: 0.56, z: -0.38, scale: 1.15 },
        turrets: [
          { x: 0, y: 0.5, z: 0.68, scale: 1.0 },
          { x: 0.52, y: 0.44, z: 0.02, scale: 0.88 },
          { x: -0.52, y: 0.44, z: 0.02, scale: 0.88 },
        ],
        shoulder: { x: 0.78, y: 0.34, z: -0.18, scale: 1.08 },
        prow: { y: 0.04, z: 1.58, scale: 1.05 },
        hasHangar: true,
        hangarPos: { x: 0.86, y: 0.02, z: 0.12, w: 0.16, h: 0.24, d: 1.48, mirrored: true },
      };
    case 'asymmetric':
      return {
        wing: { x: 0.46, y: 0.0, z: -0.26, scale: 0.94 },
        tail: { y: 0.32, z: -1.18, scale: 0.94 },
        engine: { y: 0.0, z: -1.48, spreadX: 0.32, scale: 0.96 },
        bridge: { y: 0.36, z: 0.36, scale: 0.92 },
        turrets: [
          { x: 0.1, y: 0.34, z: -0.45, scale: 0.92 },
          { x: 1.05, y: 0.22, z: 0.45, scale: 0.88 },
          { x: -0.26, y: 0.28, z: 0.88, scale: 0.74 },
        ],
        shoulder: { x: 0.48, y: 0.22, z: -0.12, scale: 0.92 },
        prow: { y: 0.0, z: 1.76, scale: 0.92 },
        hasHangar: true,
        hangarPos: { x: -0.5, y: 0.0, z: -0.35, w: 0.14, h: 0.2, d: 0.88, mirrored: false },
      };
    case 'spear':
    default:
      return {
        wing: { x: 0.44, y: 0.0, z: -0.34, scale: 0.98 },
        tail: { y: 0.28, z: -1.18, scale: 0.92 },
        engine: { y: 0.0, z: -1.48, spreadX: 0.28, scale: 0.92 },
        bridge: { y: 0.32, z: 0.34, scale: 0.9 },
        turrets: [
          { x: 0, y: 0.3, z: -0.32, scale: 0.88 },
          { x: 0.34, y: 0.2, z: 0.56, scale: 0.74 },
          { x: -0.34, y: 0.2, z: 0.56, scale: 0.74 },
        ],
        shoulder: { x: 0.44, y: 0.18, z: -0.22, scale: 0.9 },
        prow: { y: 0.0, z: 1.82, scale: 0.9 },
        hasHangar: false,
      };
  }
}

function addHullGeometry(
  parent: THREE.Group,
  hullId: ShipHullModuleId,
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
  isFighter: boolean,
  isCapital: boolean,
  deployables?: DeployableLimb[],
): void {
  if (hullId === 'wedge') {
    const main = new THREE.Mesh(geos.hullWedge, mats.hull);
    const deck = new THREE.Mesh(geos.hullWedgeDeck, mats.armor);
    deck.position.set(0, 0.24, -0.06);
    const trim = new THREE.Mesh(geos.boxUnit, mats.trim);
    trim.scale.set(0.18, 0.14, 2.35);
    trim.position.set(0, 0.32, 0.12);
    const glowStrip = new THREE.Mesh(geos.boxUnit, mats.glow);
    glowStrip.scale.set(0.06, 0.05, 1.85);
    glowStrip.position.set(0, 0.39, 0.34);
    const keel = new THREE.Mesh(geos.boxUnit, mats.armor);
    keel.scale.set(0.42, 0.22, 2.25);
    keel.position.set(0, -0.24, -0.18);
    parent.add(main, deck, trim, glowStrip, keel);
    // Tiered dorsal armor ribs, flank heat louvers, twin prow splitter blades & ventral sensor bay
    for (let ri = 0; ri < 4; ri++) {
      const rib = new THREE.Mesh(geos.boxUnit, mats.trim);
      const t = ri / 3;
      rib.scale.set(0.92 - t * 0.44, 0.055, 0.085);
      rib.position.set(0, 0.31, -0.78 + ri * 0.56);
      parent.add(rib);
    }
    for (const sx of [-1, 1]) {
      const blade = new THREE.Mesh(geos.boxUnit, mats.trim);
      blade.scale.set(0.08, 0.12, 0.62);
      blade.position.set(sx * 0.24, 0.08, 1.24);
      blade.rotation.y = -sx * 0.24;
      const flankVent = new THREE.Mesh(geos.boxUnit, mats.armor);
      flankVent.scale.set(0.12, 0.18, 0.92);
      flankVent.position.set(sx * 0.64, 0.02, -0.58);
      flankVent.rotation.y = -sx * 0.26;
      const ventGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
      ventGlow.scale.set(0.03, 0.045, 0.68);
      ventGlow.position.set(sx * 0.71, 0.03, -0.58);
      ventGlow.rotation.y = -sx * 0.26;
      parent.add(blade, flankVent, ventGlow);
    }
    const chinPod = new THREE.Mesh(geos.boxUnit, mats.trim);
    chinPod.scale.set(0.28, 0.12, 0.56);
    chinPod.position.set(0, -0.22, 0.92);
    parent.add(chinPod);
  } else if (hullId === 'catamaran') {
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(geos.hullCatPontoon, mats.hull);
      p.position.set(sx * 0.68, 0, 0);
      const cap = new THREE.Mesh(geos.boxUnit, mats.armor);
      cap.scale.set(0.46, 0.14, 2.25);
      cap.position.set(sx * 0.68, 0.24, -0.12);
      const strip = new THREE.Mesh(geos.boxUnit, mats.glow);
      strip.scale.set(0.07, 0.06, 1.75);
      strip.position.set(sx * 0.68, 0.31, 0.24);
      parent.add(p, cap, strip);
      // Pontoon deck armor ribs, side intake shrouds & inner channel conduits
      for (const rz of [-0.95, -0.35, 0.25, 0.82]) {
        const rib = new THREE.Mesh(geos.boxUnit, mats.trim);
        rib.scale.set(0.54, 0.055, 0.09);
        rib.position.set(sx * 0.68, 0.315, rz);
        parent.add(rib);
      }
      const intake = new THREE.Mesh(geos.boxUnit, mats.trim);
      intake.scale.set(0.14, 0.22, 0.44);
      intake.position.set(sx * 0.92, 0.04, 0.72);
      const innerPipe = new THREE.Mesh(geos.barrelSlim, mats.trim);
      innerPipe.scale.set(1.1, 1.1, 3.2);
      innerPipe.position.set(sx * 0.36, 0.02, 0.2);
      parent.add(intake, innerPipe);
    }
    const bridge = new THREE.Mesh(geos.hullCatBridge, mats.armor);
    bridge.position.set(0, 0.06, -0.12);
    const strutFwd = new THREE.Mesh(geos.boxUnit, mats.trim);
    strutFwd.scale.set(1.16, 0.12, 0.24);
    strutFwd.position.set(0, 0.0, 0.92);
    const strutMid = new THREE.Mesh(geos.boxUnit, mats.trim);
    strutMid.scale.set(1.18, 0.09, 0.18);
    strutMid.position.set(0, 0.16, 0.36);
    const channelGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
    channelGlow.scale.set(0.46, 0.035, 0.08);
    channelGlow.position.set(0, 0.07, 0.92);
    parent.add(bridge, strutFwd, strutMid, channelGlow);
  } else if (hullId === 'modular') {
    const core = new THREE.Mesh(geos.hullModularCore, mats.armor);
    parent.add(core);
    for (const hz of [-0.92, -0.16, 0.62]) {
      const hex = new THREE.Mesh(geos.hullModularHex, mats.hull);
      hex.position.set(0, 0.02, hz);
      parent.add(hex);
      for (const sx of [-1, 1]) {
        const panel = new THREE.Mesh(geos.boxUnit, mats.trim);
        panel.scale.set(0.12, 0.32, 0.48);
        panel.position.set(sx * 0.4, 0.0, hz);
        const clamp = new THREE.Mesh(geos.boxUnit, mats.armor);
        clamp.scale.set(0.16, 0.07, 0.14);
        clamp.position.set(sx * 0.42, 0.19, hz);
        const pip = new THREE.Mesh(geos.boxUnit, mats.glow);
        pip.scale.set(0.035, 0.055, 0.22);
        pip.position.set(sx * 0.47, 0.02, hz);
        parent.add(panel, clamp, pip);
      }
      // Upper collar rib spanning each hex module
      const collar = new THREE.Mesh(geos.boxUnit, mats.trim);
      collar.scale.set(0.68, 0.045, 0.09);
      collar.position.set(0, 0.31, hz);
      parent.add(collar);
    }
    const prow = new THREE.Mesh(geos.hullSpearDeck, mats.hull);
    prow.scale.set(1.12, 1.25, 0.42);
    prow.position.set(0, 0.0, 1.38);
    for (const sx of [-1, 1]) {
      const sens = new THREE.Mesh(geos.cargoPod, mats.trim);
      sens.scale.set(0.55, 0.55, 0.72);
      sens.position.set(sx * 0.26, 0.06, 1.22);
      parent.add(sens);
    }
    const glow = new THREE.Mesh(geos.boxUnit, mats.glow);
    glow.scale.set(0.08, 0.06, 2.3);
    glow.position.set(0, 0.36, -0.05);
    parent.add(prow, glow);
  } else if (hullId === 'stealth') {
    const main = new THREE.Mesh(geos.hullStealth, mats.hull);
    const deck = new THREE.Mesh(geos.hullStealthDeck, mats.armor);
    deck.position.set(0, 0.16, 0.02);
    const slit = new THREE.Mesh(geos.boxUnit, mats.glow);
    slit.scale.set(0.05, 0.035, 1.35);
    slit.position.set(0, 0.25, 0.28);
    parent.add(main, deck, slit);
    // Faceted stealth chine blisters, recessed intake shutters & sawtooth collar
    for (const sx of [-1, 1]) {
      const chine = new THREE.Mesh(geos.boxUnit, mats.trim);
      chine.scale.set(0.28, 0.055, 0.88);
      chine.position.set(sx * 0.48, 0.09, -0.08);
      chine.rotation.y = -sx * 0.36;
      chine.rotation.z = -sx * 0.18;
      const shutter = new THREE.Mesh(geos.boxUnit, mats.armor);
      shutter.scale.set(0.22, 0.045, 0.34);
      shutter.position.set(sx * 0.24, 0.19, 0.42);
      shutter.rotation.y = -sx * 0.22;
      const edgeLed = new THREE.Mesh(geos.boxUnit, mats.glow);
      edgeLed.scale.set(0.03, 0.028, 0.62);
      edgeLed.position.set(sx * 0.38, 0.15, -0.22);
      edgeLed.rotation.y = -sx * 0.34;
      parent.add(chine, shutter, edgeLed);
    }
    const diamond = new THREE.Mesh(geos.boxUnit, mats.trim);
    diamond.scale.set(0.24, 0.04, 0.24);
    diamond.position.set(0, 0.25, -0.45);
    diamond.rotation.y = Math.PI * 0.25;
    parent.add(diamond);
  } else if (hullId === 'crescent') {
    const arc = new THREE.Mesh(geos.hullCrescentArc, mats.hull);
    arc.position.set(0, 0, -0.18);
    const spine = new THREE.Mesh(geos.hullCrescentSpine, mats.armor);
    const coreRing = new THREE.Mesh(geos.hexCoil, mats.trim);
    coreRing.scale.set(1.25, 0.9, 1.25);
    coreRing.position.set(0, 0.06, -0.12);
    const coreGlow = new THREE.Mesh(geos.engineCore, mats.glow);
    coreGlow.rotation.x = Math.PI * 0.5;
    coreGlow.scale.set(1.6, 1.6, 1.4);
    coreGlow.position.set(0, 0.16, -0.12);
    const innerArcGlow = new THREE.Mesh(geos.wingArc, mats.glow);
    innerArcGlow.scale.set(0.88, 0.4, 0.88);
    innerArcGlow.position.set(0, 0.06, -0.16);
    parent.add(arc, spine, coreRing, coreGlow, innerArcGlow);
    // Radial stabilizer spokes & crescent fang prow armor tips
    for (let si = 0; si < 4; si++) {
      const ang = (si * Math.PI) / 2 + Math.PI / 4;
      const spoke = new THREE.Mesh(geos.boxUnit, mats.trim);
      spoke.scale.set(0.08, 0.08, 0.82);
      spoke.position.set(Math.sin(ang) * 0.38, 0.15, -0.12 + Math.cos(ang) * 0.38);
      spoke.rotation.y = ang;
      parent.add(spoke);
    }
    for (const sx of [-1, 1]) {
      const fang = new THREE.Mesh(geos.spikeLance, mats.trim);
      fang.scale.set(0.75, 0.65, 0.85);
      fang.position.set(sx * 0.96, 0.04, 0.72);
      fang.rotation.y = -sx * 0.28;
      parent.add(fang);
    }
  } else if (hullId === 'monolith') {
    const main = new THREE.Mesh(geos.hullMonolith, mats.hull);
    const deck = new THREE.Mesh(geos.hullMonolithDeck, mats.armor);
    deck.position.set(0, 0.36, -0.06);
    const prowRam = new THREE.Mesh(geos.boxUnit, mats.trim);
    prowRam.scale.set(1.06, 0.32, 0.34);
    prowRam.position.set(0, 0.02, 1.62);
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(geos.boxUnit, mats.glow);
      strip.scale.set(0.06, 0.06, 2.25);
      strip.position.set(sx * 0.46, 0.49, 0.0);
      parent.add(strip);
      // Citadel broadside buttresses & ram teeth
      for (const bz of [-0.9, -0.25, 0.4, 1.05]) {
        const buttress = new THREE.Mesh(geos.boxUnit, mats.trim);
        buttress.scale.set(0.14, 0.46, 0.16);
        buttress.position.set(sx * 0.62, 0.08, bz);
        parent.add(buttress);
      }
      const ramTooth = new THREE.Mesh(geos.boxUnit, mats.armor);
      ramTooth.scale.set(0.18, 0.42, 0.22);
      ramTooth.position.set(sx * 0.34, 0.02, 1.72);
      parent.add(ramTooth);
    }
    for (const rz of [-0.72, 0.0, 0.72]) {
      const collar = new THREE.Mesh(geos.boxUnit, mats.trim);
      collar.scale.set(1.08, 0.065, 0.14);
      collar.position.set(0, 0.47, rz);
      parent.add(collar);
    }
    const keel = new THREE.Mesh(geos.boxUnit, mats.armor);
    keel.scale.set(0.92, 0.24, 2.45);
    keel.position.set(0, -0.34, -0.1);
    parent.add(main, deck, prowRam, keel);
  } else if (hullId === 'asymmetric') {
    const main = new THREE.Mesh(geos.hullAsymMain, mats.hull);
    const deck = new THREE.Mesh(geos.hullSpearDeck, mats.armor);
    deck.scale.set(1.1, 1.0, 0.88);
    deck.position.set(-0.04, 0.24, -0.1);
    // Offset starboard heavy pod & reinforced twin conduit trusses
    const strut = new THREE.Mesh(geos.boxUnit, mats.trim);
    strut.scale.set(0.76, 0.16, 0.72);
    strut.position.set(0.68, 0.0, 0.12);
    const truss = new THREE.Mesh(geos.barrelSlim, mats.trim);
    truss.scale.set(1.4, 1.4, 1.5);
    truss.rotation.y = Math.PI * 0.5;
    truss.position.set(0.62, 0.14, -0.12);
    const pod = new THREE.Mesh(geos.hullAsymPod, mats.armor);
    pod.position.set(1.04, 0.02, 0.18);
    const podGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
    podGlow.scale.set(0.07, 0.06, 1.82);
    podGlow.position.set(1.04, 0.19, 0.22);
    const podOptic = new THREE.Mesh(geos.radarDish, mats.trim);
    podOptic.scale.setScalar(0.55);
    podOptic.position.set(1.04, 0.24, -0.46);
    for (const vz of [-0.28, 0.0, 0.28, 0.56]) {
      const fin = new THREE.Mesh(geos.boxUnit, mats.trim);
      fin.scale.set(0.36, 0.055, 0.09);
      fin.position.set(1.04, 0.18, vz);
      parent.add(fin);
    }
    const portCounterFin = new THREE.Mesh(geos.tailFin, mats.armor);
    portCounterFin.scale.set(0.45, 0.65, 0.68);
    portCounterFin.position.set(-0.56, 0.06, -0.46);
    portCounterFin.rotation.z = 0.85;
    parent.add(main, deck, strut, truss, pod, podGlow, podOptic, portCounterFin);
  } else {
    // spear (aerodynamic)
    const main = new THREE.Mesh(geos.hullSpear, mats.hull);
    const deck = new THREE.Mesh(geos.hullSpearDeck, mats.armor);
    deck.position.set(0, 0.22, -0.08);
    const keel = new THREE.Mesh(geos.boxUnit, mats.armor);
    keel.scale.set(0.28, 0.18, 2.25);
    keel.position.set(0, -0.22, -0.14);
    const strip = new THREE.Mesh(geos.boxUnit, mats.glow);
    strip.scale.set(0.055, 0.045, 2.05);
    strip.position.set(0, 0.31, 0.18);
    parent.add(main, deck, keel, strip);
    // Side aerodynamic intake shrouds, dorsal louvers & forward chin canard vanes
    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(geos.boxUnit, mats.trim);
      intake.scale.set(0.14, 0.13, 0.78);
      intake.position.set(sx * 0.44, 0.02, -0.08);
      intake.rotation.y = -sx * 0.12;
      const chinVane = new THREE.Mesh(geos.boxUnit, mats.armor);
      chinVane.scale.set(0.24, 0.035, 0.32);
      chinVane.position.set(sx * 0.24, -0.08, 0.96);
      chinVane.rotation.y = -sx * 0.32;
      const intakeGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
      intakeGlow.scale.set(0.03, 0.04, 0.56);
      intakeGlow.position.set(sx * 0.51, 0.02, -0.08);
      intakeGlow.rotation.y = -sx * 0.12;
      parent.add(intake, chinVane, intakeGlow);
    }
    for (const lz of [-0.52, -0.22, 0.08]) {
      const louver = new THREE.Mesh(geos.boxUnit, mats.trim);
      louver.scale.set(0.46, 0.04, 0.08);
      louver.position.set(0, 0.29, lz);
      parent.add(louver);
    }
  }

  // Bridge / Cockpit & Recessed Hangar
  const sockets = getHullSockets(hullId);
  if (isFighter) {
    const canopy = new THREE.Mesh(geos.canopyDome, mats.canopy);
    canopy.position.set(hullId === 'asymmetric' ? -0.04 : 0, sockets.bridge.y + 0.02, sockets.bridge.z + 0.22);
    canopy.scale.setScalar(0.95);
    const frame = new THREE.Mesh(geos.boxUnit, mats.trim);
    frame.scale.set(0.32, 0.035, 0.56);
    frame.position.set(hullId === 'asymmetric' ? -0.04 : 0, sockets.bridge.y + 0.01, sockets.bridge.z + 0.18);
    parent.add(canopy, frame);
  } else {
    const bx = hullId === 'asymmetric' ? -0.06 : 0;
    const bs = sockets.bridge.scale * (isCapital ? 1.12 : 0.92);
    const towerBase = new THREE.Mesh(geos.boxUnit, mats.armor);
    towerBase.scale.set(0.56 * bs, 0.24 * bs, 0.72 * bs);
    towerBase.position.set(bx, sockets.bridge.y + 0.08 * bs, sockets.bridge.z);
    const towerMid = new THREE.Mesh(geos.boxUnit, mats.trim);
    towerMid.scale.set(0.5 * bs, 0.07 * bs, 0.58 * bs);
    towerMid.position.set(bx, sockets.bridge.y + 0.21 * bs, sockets.bridge.z - 0.04 * bs);
    const towerTop = new THREE.Mesh(geos.boxUnit, mats.hull);
    towerTop.scale.set(0.42 * bs, 0.18 * bs, 0.48 * bs);
    towerTop.position.set(bx, sockets.bridge.y + 0.27 * bs, sockets.bridge.z - 0.06 * bs);
    const visor = new THREE.Mesh(geos.boxUnit, mats.canopy);
    visor.scale.set(0.38 * bs, 0.08 * bs, 0.08 * bs);
    visor.position.set(bx, sockets.bridge.y + 0.28 * bs, sockets.bridge.z + 0.18 * bs);
    // Side bridge observation blisters & aft reactor stack
    for (const sx of [-1, 1]) {
      const blister = new THREE.Mesh(geos.boxUnit, mats.armor);
      blister.scale.set(0.14 * bs, 0.11 * bs, 0.28 * bs);
      blister.position.set(bx + sx * 0.3 * bs, sockets.bridge.y + 0.14 * bs, sockets.bridge.z + 0.08 * bs);
      const slit = new THREE.Mesh(geos.boxUnit, mats.canopy);
      slit.scale.set(0.03 * bs, 0.045 * bs, 0.18 * bs);
      slit.position.set(bx + sx * 0.365 * bs, sockets.bridge.y + 0.14 * bs, sockets.bridge.z + 0.08 * bs);
      parent.add(blister, slit);
    }
    const aftStack = new THREE.Mesh(geos.boxUnit, mats.trim);
    aftStack.scale.set(0.28 * bs, 0.16 * bs, 0.18 * bs);
    aftStack.position.set(bx, sockets.bridge.y + 0.22 * bs, sockets.bridge.z - 0.34 * bs);
    parent.add(towerBase, towerMid, towerTop, visor, aftStack);
    if (isCapital) {
      const upperDeck = new THREE.Mesh(geos.boxUnit, mats.trim);
      upperDeck.scale.set(0.76 * bs, 0.09 * bs, 0.26 * bs);
      upperDeck.position.set(bx, sockets.bridge.y + 0.38 * bs, sockets.bridge.z - 0.1 * bs);
      const browGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
      browGlow.scale.set(0.58 * bs, 0.025 * bs, 0.035 * bs);
      browGlow.position.set(bx, sockets.bridge.y + 0.38 * bs, sockets.bridge.z + 0.03 * bs);
      parent.add(upperDeck, browGlow);
    }
  }

  // Recessed illuminated hangar launch bays with frame dividers for capital/carrier-capable hulls
  if (!isFighter && sockets.hasHangar && sockets.hangarPos) {
    const hp = sockets.hangarPos;
    const sides = hp.mirrored ? [-1, 1] : [1];
    for (const sx of sides) {
      const frame = new THREE.Mesh(geos.boxUnit, mats.trim);
      frame.scale.set(hp.w + 0.055, hp.h + 0.055, hp.d + 0.055);
      frame.position.set(hp.x * sx, hp.y, hp.z);
      const bay = new THREE.Mesh(geos.boxUnit, mats.hangar);
      bay.scale.set(hp.w, hp.h, hp.d);
      bay.position.set(hp.x * sx + (hp.mirrored ? sx * 0.015 : 0), hp.y, hp.z + (hp.mirrored ? 0 : 0.02));
      const rib = new THREE.Mesh(geos.boxUnit, mats.armor);
      rib.scale.set(hp.mirrored ? hp.w + 0.06 : 0.04, hp.h + 0.05, hp.mirrored ? 0.05 : hp.d + 0.04);
      rib.position.set(hp.x * sx + (hp.mirrored ? sx * 0.018 : 0), hp.y, hp.z + (hp.mirrored ? 0 : 0.025));
      parent.add(frame, bay, rib);
    }
  }

  // Articulated shoulder radiator plates (open/close smoothly on deployed toggle)
  if (deployables) {
    const sh = sockets.shoulder;
    for (const sx of [-1, 1]) {
      const plate = new THREE.Mesh(geos.boxUnit, mats.trim);
      plate.scale.set(0.26 * sh.scale, 0.05, 0.72 * sh.scale);
      const restPos = new THREE.Vector3(sx * sh.x * 0.9, sh.y, sh.z);
      const openPos = new THREE.Vector3(sx * (sh.x + 0.16), sh.y + 0.12, sh.z);
      const restRot = new THREE.Euler(0, 0, sx * 0.08);
      const openRot = new THREE.Euler(0, 0, -sx * 0.42);
      plate.position.copy(openPos);
      plate.rotation.copy(openRot);
      parent.add(plate);
      deployables.push({ object: plate, restPos, openPos, restRot, openRot });
    }
  }
}

function addWingModule(
  parent: THREE.Group,
  wingId: ShipWingModuleId,
  socket: HullSockets['wing'],
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
  deployables?: DeployableLimb[],
  simplified = false,
): void {
  const s = socket.scale;

  if (wingId === 'x_wing') {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const pivot = new THREE.Group();
        const blade = new THREE.Mesh(geos.wingXBlade, mats.hull);
        blade.scale.set(sx * s, s, s);
        pivot.add(blade);
        if (!simplified) {
          const rootCollar = new THREE.Mesh(geos.boxUnit, mats.trim);
          rootCollar.scale.set(0.24 * s, 0.095 * s, 0.48 * s);
          rootCollar.position.set(sx * 0.18 * s, 0, -0.04 * s);
          const midRib = new THREE.Mesh(geos.boxUnit, mats.armor);
          midRib.scale.set(0.95 * s, 0.055 * s, 0.08 * s);
          midRib.position.set(sx * 0.72 * s, 0.03 * s, -0.02 * s);
          const tip = new THREE.Mesh(geos.barrelSlim, mats.trim);
          tip.scale.setScalar(s * 1.15);
          tip.position.set(sx * 1.44 * s, 0, -0.06 * s);
          const tipGlow = new THREE.Mesh(geos.boxUnit, mats.glow);
          tipGlow.scale.set(0.06 * s, 0.045 * s, 0.34 * s);
          tipGlow.position.set(sx * 1.44 * s, 0, -0.18 * s);
          const winglet = new THREE.Mesh(geos.boxUnit, mats.armor);
          winglet.scale.set(0.045 * s, 0.18 * s, 0.34 * s);
          winglet.position.set(sx * 1.42 * s, 0, -0.22 * s);
          pivot.add(rootCollar, midRib, tip, tipGlow, winglet);
        }
        const restPos = new THREE.Vector3(sx * socket.x * 0.92, socket.y + sy * 0.04, socket.z);
        const openPos = new THREE.Vector3(sx * socket.x, socket.y + sy * 0.08, socket.z);
        const restRot = new THREE.Euler(0, 0, sx * sy * 0.05);
        const openRot = new THREE.Euler(0, 0, sx * sy * 0.44);
        pivot.position.copy(openPos);
        pivot.rotation.copy(openRot);
        parent.add(pivot);
        if (deployables) {
          deployables.push({ object: pivot, restPos, openPos, restRot, openRot });
        }
      }
    }
    return;
  }

  if (wingId === 'asymmetric_boom') {
    // Starboard long reinforced sensor/railgun boom
    const stbdPivot = new THREE.Group();
    const boom = new THREE.Mesh(geos.wingAsymBoom, mats.armor);
    boom.scale.setScalar(s);
    stbdPivot.add(boom);
    if (!simplified) {
      const pod = new THREE.Mesh(geos.hullAsymPod, mats.hull);
      pod.scale.set(0.68 * s, 0.72 * s, 0.62 * s);
      pod.position.set(1.28 * s, 0, 0.16 * s);
      const lance = new THREE.Mesh(geos.barrelHeavy, mats.trim);
      lance.scale.set(1.0 * s, 1.0 * s, 1.45 * s);
      lance.position.set(1.28 * s, 0, 0.95 * s);
      const dish = new THREE.Mesh(geos.radarDish, mats.glow);
      dish.scale.setScalar(0.55 * s);
      dish.position.set(1.28 * s, 0.24 * s, -0.34 * s);
      stbdPivot.add(pod, lance, dish);
    }
    const sRestPos = new THREE.Vector3(socket.x * 0.78, socket.y, socket.z);
    const sOpenPos = new THREE.Vector3(socket.x * 1.04, socket.y, socket.z);
    const sRestRot = new THREE.Euler(0, 0, 0.04);
    const sOpenRot = new THREE.Euler(0, 0, -0.06);
    stbdPivot.position.copy(sOpenPos);
    stbdPivot.rotation.copy(sOpenRot);
    parent.add(stbdPivot);
    if (deployables) {
      deployables.push({ object: stbdPivot, restPos: sRestPos, openPos: sOpenPos, restRot: sRestRot, openRot: sOpenRot });
    }

    // Port compact stabilizer stub
    const portStub = new THREE.Mesh(geos.wingAsymStub, mats.hull);
    portStub.scale.set(-s, s, s);
    portStub.position.set(-socket.x * 0.92, socket.y, socket.z - 0.1);
    parent.add(portStub);
    return;
  }

  if (wingId === 'arc_blade') {
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      const arc = new THREE.Mesh(geos.wingArc, mats.hull);
      arc.scale.set(sx * 0.92 * s, s, 0.92 * s);
      arc.position.set(sx * 0.22 * s, 0, 0);
      pivot.add(arc);
      if (!simplified) {
        const strut = new THREE.Mesh(geos.boxUnit, mats.trim);
        strut.scale.set(0.95 * s, 0.06 * s, 0.16 * s);
        strut.position.set(sx * 0.45 * s, 0, 0);
        const strip = new THREE.Mesh(geos.boxUnit, mats.glow);
        strip.scale.set(0.08 * s, 0.05 * s, 0.65 * s);
        strip.position.set(sx * 1.12 * s, 0.04 * s, 0);
        pivot.add(strut, strip);
      }
      const restPos = new THREE.Vector3(sx * socket.x * 0.72, socket.y, socket.z);
      const openPos = new THREE.Vector3(sx * (socket.x + 0.16), socket.y, socket.z);
      const restRot = new THREE.Euler(0, 0, sx * 0.12);
      const openRot = new THREE.Euler(0, 0, -sx * 0.06);
      pivot.position.copy(openPos);
      pivot.rotation.copy(openRot);
      parent.add(pivot);
      if (deployables) {
        deployables.push({ object: pivot, restPos, openPos, restRot, openRot });
      }
    }
    return;
  }

  const geo =
    wingId === 'v_wing'
      ? geos.wingVBlade
      : wingId === 'bat_stealth'
        ? geos.wingBat
        : wingId === 'broad_block'
          ? geos.wingBlock
          : geos.wingSwept;

  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(geo, wingId === 'broad_block' ? mats.armor : mats.hull);
    mesh.scale.set(sx * s, s, s);
    pivot.add(mesh);
    if (!simplified) {
      const accent = new THREE.Mesh(geos.boxUnit, mats.glow);
      accent.scale.set(0.84 * s, 0.04 * s, 0.07 * s);
      accent.position.set(sx * 0.58 * s, 0.06 * s, wingId === 'v_wing' ? 0.12 * s : -0.18 * s);
      accent.rotation.y = sx * (wingId === 'v_wing' ? 0.36 : -0.28);
      pivot.add(accent);

      const pylon = new THREE.Mesh(geos.boxUnit, mats.trim);
      pylon.scale.set(0.2 * s, 0.125 * s, 0.58 * s);
      pylon.position.set(sx * 0.42 * s, 0.02 * s, -0.12 * s);
      pivot.add(pylon);

      // Wing-root armor collar, chordwise structural ribs & tip stabilizer probe
      const collar = new THREE.Mesh(geos.boxUnit, mats.armor);
      collar.scale.set(0.24 * s, 0.11 * s, 0.72 * s);
      collar.position.set(sx * 0.16 * s, 0.02 * s, -0.06 * s);
      const outerRib = new THREE.Mesh(geos.boxUnit, mats.trim);
      outerRib.scale.set(0.085 * s, 0.08 * s, 0.54 * s);
      outerRib.position.set(sx * 0.86 * s, 0.015 * s, wingId === 'v_wing' ? 0.08 * s : -0.18 * s);
      outerRib.rotation.y = sx * (wingId === 'v_wing' ? 0.18 : -0.14);
      const probe = new THREE.Mesh(geos.barrelSlim, mats.trim);
      probe.scale.set(0.8 * s, 0.8 * s, 1.35 * s);
      probe.position.set(sx * 1.16 * s, 0.02 * s, wingId === 'v_wing' ? 0.34 * s : -0.08 * s);
      const tipFin = new THREE.Mesh(geos.boxUnit, mats.armor);
      tipFin.scale.set(0.04 * s, 0.19 * s, 0.34 * s);
      tipFin.position.set(sx * 1.14 * s, 0.06 * s, wingId === 'v_wing' ? 0.18 * s : -0.26 * s);
      pivot.add(collar, outerRib, probe, tipFin);
    }
    const restPos = new THREE.Vector3(sx * socket.x * 0.78, socket.y, socket.z);
    const openPos = new THREE.Vector3(sx * socket.x, socket.y, socket.z);
    const foldZ = wingId === 'broad_block' ? 0.04 : 0.22;
    const sweepY = wingId === 'swept' || wingId === 'bat_stealth' ? -0.28 : 0.08;
    const restRot = new THREE.Euler(0, sx * sweepY, sx * foldZ);
    const openRot = new THREE.Euler(0, 0, -sx * 0.06);
    pivot.position.copy(openPos);
    pivot.rotation.copy(openRot);
    parent.add(pivot);
    if (deployables) {
      deployables.push({ object: pivot, restPos, openPos, restRot, openRot });
    }
  }
}

function addTailModule(
  parent: THREE.Group,
  tailId: ShipTailModuleId,
  socket: HullSockets['tail'],
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
): void {
  const s = socket.scale;
  if (tailId === 'flat_thruster') return;
  if (tailId === 'single_fin') {
    const fin = new THREE.Mesh(geos.tailFin, mats.armor);
    fin.scale.set(s, s * 1.12, s);
    fin.position.set(0, socket.y, socket.z);
    const fillet = new THREE.Mesh(geos.boxUnit, mats.trim);
    fillet.scale.set(0.14 * s, 0.1 * s, 0.52 * s);
    fillet.position.set(0, socket.y - 0.18 * s, socket.z + 0.06 * s);
    const edge = new THREE.Mesh(geos.boxUnit, mats.glow);
    edge.scale.set(0.03 * s, 0.42 * s, 0.04 * s);
    edge.position.set(0, socket.y + 0.12 * s, socket.z - 0.24 * s);
    parent.add(fin, fillet, edge);
  } else if (tailId === 'twin_cant') {
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(geos.tailFin, mats.armor);
      fin.scale.set(s * 0.85, s * 0.92, s * 0.9);
      fin.position.set(sx * 0.34 * s, socket.y, socket.z);
      fin.rotation.z = -sx * 0.36;
      const brace = new THREE.Mesh(geos.boxUnit, mats.trim);
      brace.scale.set(0.12 * s, 0.08 * s, 0.44 * s);
      brace.position.set(sx * 0.28 * s, socket.y - 0.16 * s, socket.z + 0.04 * s);
      const tip = new THREE.Mesh(geos.boxUnit, mats.glow);
      tip.scale.set(0.035 * s, 0.26 * s, 0.045 * s);
      tip.position.set(sx * 0.44 * s, socket.y + 0.16 * s, socket.z - 0.18 * s);
      tip.rotation.z = -sx * 0.36;
      parent.add(fin, brace, tip);
    }
  } else if (tailId === 'bridge_arch') {
    const arch = new THREE.Mesh(geos.tailArch, mats.trim);
    arch.scale.set(s * 1.05, s * 0.72, s);
    arch.position.set(0, socket.y - 0.14 * s, socket.z - 0.08 * s);
    const bar = new THREE.Mesh(geos.boxUnit, mats.armor);
    bar.scale.set(0.92 * s, 0.065 * s, 0.18 * s);
    bar.position.set(0, socket.y + 0.22 * s, socket.z - 0.08 * s);
    const light = new THREE.Mesh(geos.boxUnit, mats.glow);
    light.scale.set(0.68 * s, 0.025 * s, 0.035 * s);
    light.position.set(0, socket.y + 0.24 * s, socket.z - 0.17 * s);
    parent.add(arch, bar, light);
  } else if (tailId === 'split_boom') {
    for (const sx of [-1, 1]) {
      const boom = new THREE.Mesh(geos.boxUnit, mats.trim);
      boom.scale.set(0.14 * s, 0.18 * s, 0.88 * s);
      boom.position.set(sx * 0.44 * s, socket.y - 0.06 * s, socket.z - 0.28 * s);
      const collar = new THREE.Mesh(geos.boxUnit, mats.armor);
      collar.scale.set(0.19 * s, 0.22 * s, 0.16 * s);
      collar.position.set(sx * 0.44 * s, socket.y - 0.06 * s, socket.z - 0.12 * s);
      const fin = new THREE.Mesh(geos.tailFin, mats.hull);
      fin.scale.set(s * 0.7, s * 0.65, s * 0.72);
      fin.position.set(sx * 0.44 * s, socket.y + 0.02 * s, socket.z - 0.38 * s);
      const led = new THREE.Mesh(geos.boxUnit, mats.glow);
      led.scale.set(0.035 * s, 0.04 * s, 0.64 * s);
      led.position.set(sx * 0.44 * s, socket.y + 0.04 * s, socket.z - 0.32 * s);
      parent.add(boom, collar, fin, led);
    }
  } else if (tailId === 'ring_stabilizer') {
    const ring = new THREE.Mesh(geos.tailRing, mats.trim);
    ring.scale.set(s * 0.92, s * 0.62, s);
    ring.position.set(0, socket.y - 0.1 * s, socket.z - 0.18 * s);
    for (const sx of [-1, 1]) {
      const tab = new THREE.Mesh(geos.boxUnit, mats.armor);
      tab.scale.set(0.12 * s, 0.08 * s, 0.24 * s);
      tab.position.set(sx * 0.72 * s, socket.y - 0.1 * s, socket.z - 0.18 * s);
      const pip = new THREE.Mesh(geos.boxUnit, mats.glow);
      pip.scale.set(0.035 * s, 0.045 * s, 0.18 * s);
      pip.position.set(sx * 0.78 * s, socket.y - 0.1 * s, socket.z - 0.18 * s);
      parent.add(tab, pip);
    }
    parent.add(ring);
  }
}

function addEngineModule(
  parent: THREE.Group,
  engineId: ShipEngineModuleId,
  socket: HullSockets['engine'],
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
  thrusterCones?: THREE.Mesh[],
  withPlumes = true,
  recordNozzle?: (spec: FortressNozzleSpec) => void,
  nozzleScale = 1,
): void {
  const s = socket.scale;
  const k = nozzleScale;
  const addNozzle = (x: number, y: number, z: number, ns: number) => {
    const nScale = ns * s;
    const bell = new THREE.Mesh(geos.engineBell, mats.armor);
    bell.scale.setScalar(nScale);
    bell.position.set(x, y, z);
    const shroud = new THREE.Mesh(geos.engineRing, mats.trim);
    shroud.scale.set(nScale * 0.56, nScale * 0.56, nScale * 0.45);
    shroud.position.set(x, y, z - 0.06 * nScale);
    const glowRim = new THREE.Mesh(geos.engineRing, mats.glow);
    glowRim.scale.set(nScale * 0.51, nScale * 0.51, nScale * 0.12);
    glowRim.position.set(x, y, z - 0.15 * nScale);
    const core = new THREE.Mesh(geos.engineCore, mats.thruster);
    core.scale.setScalar(nScale);
    core.position.set(x, y, z - 0.16 * nScale);
    parent.add(bell, shroud, glowRim, core);
    // 4 radial exhaust vectoring diffuser fins around each nozzle bell
    for (let fi = 0; fi < 4; fi++) {
      const ang = (fi * Math.PI) / 2 + Math.PI / 4;
      const fin = new THREE.Mesh(geos.boxUnit, mats.trim);
      fin.scale.set(0.032 * nScale, 0.085 * nScale, 0.24 * nScale);
      fin.position.set(
        x + Math.cos(ang) * 0.23 * nScale,
        y + Math.sin(ang) * 0.23 * nScale,
        z - 0.05 * nScale,
      );
      fin.rotation.z = ang + Math.PI * 0.5;
      parent.add(fin);
    }
    if (recordNozzle) {
      recordNozzle({
        x: x * k,
        y: y * k,
        z: (z - 0.14 * ns * s) * k,
        radiusX: 0.21 * ns * s * k,
        radiusY: 0.21 * ns * s * k,
        length: 1.28 * ns * s * k,
        weight: ns,
        kind: 'bell',
      });
    }
    if (withPlumes) {
      const plume = new THREE.Mesh(geos.enginePlume, mats.thruster);
      plume.scale.setScalar(ns * s);
      plume.position.set(x, y, z - 0.18 * ns * s);
      parent.add(plume);
      if (thrusterCones) thrusterCones.push(plume);
    }
  };

  if (engineId === 'twin_heavy') {
    addNozzle(-socket.spreadX * 0.95, socket.y, socket.z, 1.24);
    addNozzle(socket.spreadX * 0.95, socket.y, socket.z, 1.24);
  } else if (engineId === 'tri_cluster') {
    addNozzle(0, socket.y + 0.14 * s, socket.z, 1.12);
    addNozzle(-socket.spreadX * 0.88, socket.y - 0.08 * s, socket.z, 0.9);
    addNozzle(socket.spreadX * 0.88, socket.y - 0.08 * s, socket.z, 0.9);
  } else if (engineId === 'stealth_slot') {
    const bar = new THREE.Mesh(geos.boxUnit, mats.armor);
    bar.scale.set(socket.spreadX * 2.2, 0.14 * s, 0.24 * s);
    bar.position.set(0, socket.y, socket.z);
    const slit = new THREE.Mesh(geos.boxUnit, mats.thruster);
    slit.scale.set(socket.spreadX * 1.9, 0.06 * s, 0.08 * s);
    slit.position.set(0, socket.y, socket.z - 0.12 * s);
    parent.add(bar, slit);
    if (recordNozzle) {
      recordNozzle({
        x: 0,
        y: socket.y * k,
        z: (socket.z - 0.12 * s) * k,
        radiusX: socket.spreadX * 1.18 * k,
        radiusY: 0.11 * s * k,
        length: 1.16 * s * k,
        weight: 1.1,
        kind: 'ribbon',
      });
    }
    if (withPlumes) {
      const plume = new THREE.Mesh(geos.enginePlume, mats.thruster);
      plume.scale.set(socket.spreadX * 4.2, 0.35 * s, 0.85 * s);
      plume.position.set(0, socket.y, socket.z - 0.14 * s);
      parent.add(plume);
      if (thrusterCones) thrusterCones.push(plume);
    }
  } else if (engineId === 'ring_drive') {
    const ring = new THREE.Mesh(geos.engineRing, mats.armor);
    ring.scale.setScalar(s * 0.92);
    ring.position.set(0, socket.y, socket.z - 0.1 * s);
    const glowRing = new THREE.Mesh(geos.engineRing, mats.thruster);
    glowRing.scale.set(s * 0.84, s * 0.84, s * 0.45);
    glowRing.position.set(0, socket.y, socket.z - 0.16 * s);
    parent.add(ring, glowRing);
    if (recordNozzle) {
      recordNozzle({
        x: 0,
        y: socket.y * k,
        z: (socket.z - 0.15 * s) * k,
        radiusX: 0.46 * s * k,
        radiusY: 0.46 * s * k,
        length: 0.96 * s * k,
        weight: 1.2,
        kind: 'ring',
      });
    }
    addNozzle(0, socket.y, socket.z, 0.95);
  } else if (engineId === 'outrigger_pods') {
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(geos.boxUnit, mats.trim);
      strut.scale.set(0.62 * s, 0.08 * s, 0.22 * s);
      strut.position.set(sx * (socket.spreadX + 0.34 * s), socket.y + 0.02, socket.z + 0.34 * s);
      const nac = new THREE.Mesh(geos.engineNacelle, mats.armor);
      nac.scale.setScalar(s);
      nac.position.set(sx * (socket.spreadX + 0.68 * s), socket.y + 0.02, socket.z + 0.42 * s);
      parent.add(strut, nac);
      addNozzle(sx * (socket.spreadX + 0.68 * s), socket.y + 0.02, socket.z - 0.18 * s, 1.02);
    }
  } else {
    // quad_inline
    const dx = Math.max(0.2, socket.spreadX * 0.56);
    addNozzle(-dx * 1.5, socket.y, socket.z, 0.78);
    addNozzle(-dx * 0.5, socket.y, socket.z, 0.86);
    addNozzle(dx * 0.5, socket.y, socket.z, 0.86);
    addNozzle(dx * 1.5, socket.y, socket.z, 0.78);
  }
}

function addTurretModule(
  parent: THREE.Group,
  turretId: ShipTurretModuleId,
  sockets: HullSockets['turrets'],
  prow: HullSockets['prow'],
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
  turretHeads?: THREE.Object3D[],
  muzzleMarkers?: THREE.Object3D[],
): void {
  const addMuzzle = (host: THREE.Object3D, x: number, y: number, z: number) => {
    if (!muzzleMarkers) return;
    const m = new THREE.Object3D();
    m.position.set(x, y, z);
    host.add(m);
    muzzleMarkers.push(m);
  };

  if (turretId === 'recessed_stealth') {
    for (const sx of [-0.18, 0.18]) {
      const port = new THREE.Mesh(geos.barrelSlim, mats.trim);
      port.scale.set(0.85, 0.85, 0.68);
      port.position.set(sx, prow.y - 0.04, prow.z - 0.25);
      parent.add(port);
      // barrelSlim length 0.44 * 0.68 = 0.299 -> tip at z = prow.z + 0.049
      addMuzzle(parent, sx, prow.y - 0.04, prow.z + 0.049);
    }
    return;
  }

  if (turretId === 'spine_railgun') {
    const rail = new THREE.Mesh(geos.barrelHeavy, mats.armor);
    rail.scale.set(1.25, 1.25, 2.35);
    rail.position.set(0, prow.y + 0.22, prow.z - 1.12);
    const coil = new THREE.Mesh(geos.boxUnit, mats.glow);
    coil.scale.set(0.05, 0.08, 1.32);
    coil.position.set(0, prow.y + 0.22, prow.z - 0.42);
    parent.add(rail, coil);
    // barrelHeavy length 0.62 * 2.35 = 1.457 -> tip at z = prow.z + 0.337
    addMuzzle(parent, 0, prow.y + 0.22, prow.z + 0.337);
  }

  const maxCount = turretId === 'broadside_pods' ? sockets.length : Math.min(sockets.length, 3);
  for (let i = 0; i < maxCount; i++) {
    const t = sockets[i];
    const base = new THREE.Mesh(geos.turretBase, mats.trim);
    base.scale.setScalar(t.scale);
    base.position.set(t.x, t.y, t.z);
    const collar = new THREE.Mesh(geos.hexCoil, mats.armor);
    collar.scale.set(0.32 * t.scale, 0.18 * t.scale, 0.32 * t.scale);
    collar.position.set(t.x, t.y + 0.015 * t.scale, t.z);
    parent.add(collar);
    const head = new THREE.Group();
    head.position.set(0, 0.07 * t.scale, 0);
    const housingScale = turretId === 'citadel_super' ? 1.28 : 1.0;
    const housing = new THREE.Mesh(geos.turretHead, mats.armor);
    housing.scale.setScalar(housingScale);
    head.add(housing);
    // Side cheek armor plates & dorsal targeting optic pip
    for (const cx of [-1, 1]) {
      const cheek = new THREE.Mesh(geos.boxUnit, mats.hull);
      cheek.scale.set(0.055 * housingScale, 0.075 * housingScale, 0.16 * housingScale);
      cheek.position.set(cx * 0.115 * housingScale, 0.005, -0.01);
      head.add(cheek);
    }
    const optic = new THREE.Mesh(geos.boxUnit, mats.glow);
    optic.scale.set(0.045 * housingScale, 0.025 * housingScale, 0.05 * housingScale);
    optic.position.set(0, 0.068 * housingScale, 0.055 * housingScale);
    head.add(optic);

    if (turretId === 'hex_lance') {
      const lance = new THREE.Mesh(geos.spikeLance, mats.glow);
      lance.scale.setScalar(0.85);
      lance.position.set(0, 0, 0.08);
      const shroud = new THREE.Mesh(geos.boxUnit, mats.trim);
      shroud.scale.set(0.09, 0.065, 0.18);
      shroud.position.set(0, 0, 0.1);
      head.add(lance, shroud);
      // spikeLance length 0.78 * 0.85 = 0.663 -> tip at z = 0.743
      addMuzzle(head, 0, 0, 0.743);
    } else if (turretId === 'citadel_super') {
      for (const bx of [-0.07, 0, 0.07]) {
        const b = new THREE.Mesh(geos.barrelSlim, mats.trim);
        b.scale.set(1.1, 1.1, 1.25);
        b.position.set(bx, 0, 0.06);
        const muzzle = new THREE.Mesh(geos.boxUnit, mats.armor);
        muzzle.scale.set(0.036, 0.036, 0.055);
        muzzle.position.set(bx, 0, 0.24);
        head.add(b, muzzle);
        // barrelSlim length 0.44 * 1.25 = 0.55 -> tip at z = 0.61
        addMuzzle(head, bx, 0, 0.61);
      }
    } else {
      for (const bx of [-0.055, 0.055]) {
        const b = new THREE.Mesh(geos.barrelSlim, mats.trim);
        b.position.set(bx, 0, 0.06);
        const jacket = new THREE.Mesh(geos.boxUnit, mats.armor);
        jacket.scale.set(0.032, 0.032, 0.085);
        jacket.position.set(bx, 0, 0.12);
        head.add(b, jacket);
        // barrelSlim length 0.44 -> tip at z = 0.50
        addMuzzle(head, bx, 0, 0.5);
      }
    }
    base.add(head);
    parent.add(base);
    if (turretHeads) turretHeads.push(head);
  }
}

export function getStructuralDesignKey(config: PlayerShipDesignConfig): string {
  return `${config.hullId}|${config.wingId}|${config.tailId}|${config.engineId}|${config.turretId}`;
}

/**
 * Builds a complete, socket-assembled modular 3D player ship matching the requested slot scale,
 * including articulated deployable parts, 5+2 level evolution groups, and centered 360-degree lightsaber rings.
 */
export function buildPlayerCustomShip(
  slot: PlayerShipDesignSlot,
  config: PlayerShipDesignConfig,
  isSoftwareGl: boolean,
): PlayerCustomShipHandle {
  const geos = getShipDesignGeos();
  const root = new THREE.Group();
  const isFighter = slot === 'fighter';
  const isFortress = slot === 'fortress';
  const scaleFactor = isFortress ? 2.02 : isFighter ? 0.94 : 1.02;

  const hullContainer = new THREE.Group();
  hullContainer.scale.setScalar(scaleFactor);
  root.add(hullContainer);

  // Per-ship dedicated PBR materials (live-updated on finish/accent change without rebuilding geometry)
  const hullMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.34 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x263142, metalness: 0.78, roughness: 0.44 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.75,
    metalness: 0.15,
    roughness: 0.2,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    metalness: 0.92,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.66,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const plumeShaderMat = !isFortress ? createThrusterPlumeShaderMaterial() : undefined;
  const hangarMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const saberPrimaryCore = createLightsaberRingCoreMaterial(0x38bdf8, 1.12);
  const saberPrimaryAura = createLightsaberRingAuraMaterial(0x0ea5e9, 0.44);
  const saberSecondaryCore = createLightsaberRingCoreMaterial(0x60a5fa, 1.12);
  const saberSecondaryAura = createLightsaberRingAuraMaterial(0x3b82f6, 0.44);
  const saberMaterials: THREE.ShaderMaterial[] = [
    saberPrimaryCore,
    saberPrimaryAura,
    saberSecondaryCore,
    saberSecondaryAura,
  ];
  const localGeos: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [
    hullMat,
    armorMat,
    trimMat,
    glowMat,
    canopyMat,
    thrusterMat,
    hangarMat,
    ...saberMaterials,
  ];
  if (plumeShaderMat) materials.push(plumeShaderMat);

  const mats: BuildMatSet = {
    hull: hullMat,
    armor: armorMat,
    trim: trimMat,
    glow: glowMat,
    canopy: canopyMat,
    thruster: thrusterMat,
    hangar: hangarMat,
  };

  const deployables: DeployableLimb[] = [];
  const thrusterCones: THREE.Mesh[] = [];
  const turretHeads: THREE.Object3D[] = [];
  const muzzleMarkers: THREE.Object3D[] = [];
  const sockets = getHullSockets(config.hullId);

  const fortressNozzles: FortressNozzleSpec[] = [];
  addHullGeometry(hullContainer, config.hullId, mats, geos, isFighter, isFortress, deployables);
  addWingModule(hullContainer, config.wingId, sockets.wing, mats, geos, deployables, false);
  addTailModule(hullContainer, config.tailId, sockets.tail, mats, geos);
  addEngineModule(
    hullContainer,
    config.engineId,
    sockets.engine,
    mats,
    geos,
    thrusterCones,
    !isFortress,
    isFortress ? (spec) => fortressNozzles.push(spec) : undefined,
    scaleFactor,
  );
  addTurretModule(
    hullContainer,
    config.turretId,
    sockets.turrets,
    sockets.prow,
    mats,
    geos,
    turretHeads,
    muzzleMarkers,
  );
  let detailLedHandle: { updateLedAppearance: (hex: string, brightness?: number) => void } | null = null;
  if (!isFighter) {
    detailLedHandle = attachModularCapitalShipDetails(
      hullContainer,
      sockets,
      {
        hull: hullMat,
        armor: armorMat,
        trim: trimMat,
        glow: glowMat,
        canopy: canopyMat,
      },
      isFortress,
      (g) => {
        localGeos.push(g);
        return g;
      },
      (m) => {
        materials.push(m);
        return m;
      },
    );
  }
  if (plumeShaderMat) {
    for (let i = 0; i < thrusterCones.length; i++) {
      thrusterCones[i].material = plumeShaderMat;
    }
  }

  // --- Tier Evolution Groups (stack progressively on top of ANY custom modular design!) ---
  const tierGroups: THREE.Group[] = [];
  const overlordGroups: THREE.Group[] = [];

  // Tier II (Lv 6+): Forward armored canards with collar brackets, glow strips & prow lance
  const t2 = new THREE.Group();
  t2.visible = false;
  for (const sx of [-1, 1]) {
    const canard = new THREE.Mesh(geos.wingAsymStub, trimMat);
    canard.scale.set(sx * 0.56, 0.72, 0.62);
    canard.position.set(sx * 0.36, 0.02, 0.96);
    const cLed = new THREE.Mesh(geos.boxUnit, glowMat);
    cLed.scale.set(0.32, 0.028, 0.045);
    cLed.position.set(sx * 0.42, 0.05, 1.02);
    cLed.rotation.y = -sx * 0.25;
    t2.add(canard, cLed);
  }
  const prowSpike = new THREE.Mesh(geos.spikeLance, glowMat);
  prowSpike.scale.setScalar(0.75);
  prowSpike.position.set(0, sockets.prow.y, sockets.prow.z);
  const prowCollar = new THREE.Mesh(geos.hexCoil, trimMat);
  prowCollar.scale.set(0.32, 0.35, 0.32);
  prowCollar.rotation.x = Math.PI * 0.5;
  prowCollar.position.set(0, sockets.prow.y, sockets.prow.z - 0.14);
  t2.add(prowSpike, prowCollar);
  hullContainer.add(t2);
  tierGroups.push(t2);

  // Tier III (Lv 11+): Heavy flank reactive armor sponsons with louver ribs & mounting brackets
  const t3 = new THREE.Group();
  t3.visible = false;
  for (const sx of [-1, 1]) {
    const sponson = new THREE.Mesh(geos.hullAsymPod, armorMat);
    sponson.scale.set(0.62, 0.75, 0.54);
    sponson.position.set(sx * (sockets.shoulder.x + 0.24), sockets.shoulder.y - 0.1, sockets.shoulder.z + 0.18);
    const rib = new THREE.Mesh(geos.boxUnit, glowMat);
    rib.scale.set(0.06, 0.05, 0.95);
    rib.position.set(sx * (sockets.shoulder.x + 0.24), sockets.shoulder.y + 0.04, sockets.shoulder.z + 0.18);
    for (const bz of [-0.22, 0.18, 0.56]) {
      const bracket = new THREE.Mesh(geos.boxUnit, trimMat);
      bracket.scale.set(0.32, 0.08, 0.09);
      bracket.position.set(sx * (sockets.shoulder.x + 0.12), sockets.shoulder.y - 0.06, sockets.shoulder.z + bz);
      t3.add(bracket);
    }
    t3.add(sponson, rib);
  }
  hullContainer.add(t3);
  tierGroups.push(t3);

  // Tier IV (Lv 16+): Auxiliary twin plasma nacelles with pylon struts & nozzle shrouds
  const t4 = new THREE.Group();
  t4.visible = false;
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(geos.boxUnit, trimMat);
    strut.scale.set(0.55, 0.08, 0.24);
    strut.position.set(sx * (sockets.wing.x + 0.32), 0.14, sockets.wing.z - 0.12);
    const nac = new THREE.Mesh(geos.engineNacelle, trimMat);
    nac.scale.setScalar(0.78);
    nac.position.set(sx * (sockets.wing.x + 0.62), 0.18, sockets.wing.z - 0.12);
    const shroud = new THREE.Mesh(geos.engineRing, armorMat);
    shroud.scale.set(0.46, 0.46, 0.36);
    shroud.position.set(sx * (sockets.wing.x + 0.62), 0.18, sockets.wing.z - 0.54);
    const core = new THREE.Mesh(geos.engineCore, thrusterMat);
    core.scale.setScalar(0.78);
    core.position.set(sx * (sockets.wing.x + 0.62), 0.18, sockets.wing.z - 0.58);
    t4.add(strut, nac, shroud, core);
    if (isFortress) {
      fortressNozzles.push({
        x: sx * (sockets.wing.x + 0.62) * scaleFactor,
        y: 0.18 * scaleFactor,
        z: (sockets.wing.z - 0.56) * scaleFactor,
        radiusX: 0.15 * scaleFactor,
        radiusY: 0.15 * scaleFactor,
        length: 0.98 * scaleFactor,
        weight: 0.78,
        kind: 'bell',
        minTier: 3,
      });
    }
  }
  hullContainer.add(t4);
  tierGroups.push(t4);

  // Tier V (Lv 21+): Twin upper hyper-stabilizer blades & broadside heavy guns with glow veins
  const t5 = new THREE.Group();
  t5.visible = false;
  for (const sx of [-1, 1]) {
    const blade = new THREE.Mesh(geos.wingXBlade, hullMat);
    blade.scale.set(sx * 0.76, 0.85, 0.82);
    blade.position.set(sx * sockets.wing.x * 0.92, 0.28, sockets.wing.z - 0.26);
    blade.rotation.z = sx * 0.58;
    const bladeLed = new THREE.Mesh(geos.boxUnit, glowMat);
    bladeLed.scale.set(0.62, 0.03, 0.045);
    bladeLed.position.set(sx * (sockets.wing.x * 0.92 + 0.42), 0.48, sockets.wing.z - 0.26);
    bladeLed.rotation.z = sx * 0.58;
    const lance = new THREE.Mesh(geos.barrelHeavy, trimMat);
    lance.scale.setScalar(1.05);
    lance.position.set(sx * (sockets.wing.x + 0.82), -0.08, sockets.wing.z + 0.24);
    const mount = new THREE.Mesh(geos.boxUnit, armorMat);
    mount.scale.set(0.18, 0.14, 0.34);
    mount.position.set(sx * (sockets.wing.x + 0.82), -0.08, sockets.wing.z + 0.06);
    t5.add(blade, bladeLed, lance, mount);
  }
  hullContainer.add(t5);
  tierGroups.push(t5);

  // Tier VI (Lv 26+): Sovereign dorsal crown crest & twin bow spears with collars
  const t6 = new THREE.Group();
  t6.visible = false;
  for (const sx of [-1, 1]) {
    const spear = new THREE.Mesh(geos.spikeLance, hullMat);
    spear.scale.set(1.05, 1.05, 1.15);
    spear.position.set(sx * 0.48, 0.08, sockets.prow.z - 0.34);
    const sRing = new THREE.Mesh(geos.hexCoil, glowMat);
    sRing.scale.set(0.22, 0.2, 0.22);
    sRing.rotation.x = Math.PI * 0.5;
    sRing.position.set(sx * 0.48, 0.08, sockets.prow.z - 0.56);
    const fin = new THREE.Mesh(geos.tailFin, trimMat);
    fin.scale.set(0.85, 1.05, 0.9);
    fin.position.set(sx * 0.72, sockets.tail.y + 0.14, sockets.tail.z - 0.08);
    fin.rotation.z = -sx * 0.48;
    t6.add(spear, sRing, fin);
  }
  hullContainer.add(t6);
  tierGroups.push(t6);

  // Overlord MK.2 (Lv 31+) & MK.3 (Lv 36+)
  const ov1 = new THREE.Group();
  ov1.visible = false;
  for (const sx of [-1, 1]) {
    const wingExt = new THREE.Mesh(geos.wingVBlade, trimMat);
    wingExt.scale.set(sx * 0.58, 0.8, 0.62);
    wingExt.position.set(sx * (sockets.wing.x + 0.45), -0.24, sockets.wing.z - 0.18);
    wingExt.rotation.z = -sx * 0.42;
    const extLed = new THREE.Mesh(geos.boxUnit, glowMat);
    extLed.scale.set(0.42, 0.032, 0.045);
    extLed.position.set(sx * (sockets.wing.x + 0.64), -0.32, sockets.wing.z - 0.18);
    extLed.rotation.z = -sx * 0.42;
    ov1.add(wingExt, extLed);
  }
  hullContainer.add(ov1);
  overlordGroups.push(ov1);

  const ov2 = new THREE.Group();
  ov2.visible = false;
  for (const sx of [-1, 1]) {
    const spire = new THREE.Mesh(geos.spikeLance, glowMat);
    spire.scale.set(0.9, 0.9, 1.05);
    spire.position.set(sx * 0.92, 0.36, sockets.prow.z - 0.72);
    const base = new THREE.Mesh(geos.hexCoil, trimMat);
    base.scale.set(0.24, 0.22, 0.24);
    base.rotation.x = Math.PI * 0.5;
    base.position.set(sx * 0.92, 0.36, sockets.prow.z - 0.88);
    ov2.add(spire, base);
  }
  hullContainer.add(ov2);
  overlordGroups.push(ov2);

  // --- Aft-Tail Circular Spinning Lightsaber Upgrade Rings (behind local -Z exhaust, max 3) ---
  const upgradeRings: PlayerCustomUpgradeRing[] = [];
  const kRing = scaleFactor;
  const ringSpecs = isFortress
    ? [
        { radius: 1.42, zOff: (sockets.engine.z - 2.0) * kRing, unlockTier: 3, unlockOverlord: 0, secondary: false },
        { radius: 1.12, zOff: (sockets.engine.z - 2.75) * kRing, unlockTier: 5, unlockOverlord: 0, secondary: true },
        { radius: 0.86, zOff: (sockets.engine.z - 3.45) * kRing, unlockTier: 5, unlockOverlord: 1, secondary: false },
      ]
    : isFighter
      ? [
          { radius: 0.72, zOff: (sockets.engine.z - 1.15) * kRing, unlockTier: 3, unlockOverlord: 0, secondary: false },
          { radius: 0.56, zOff: (sockets.engine.z - 1.65) * kRing, unlockTier: 5, unlockOverlord: 0, secondary: true },
          { radius: 0.42, zOff: (sockets.engine.z - 2.1) * kRing, unlockTier: 5, unlockOverlord: 1, secondary: false },
        ]
      : [
          { radius: 0.76, zOff: (sockets.engine.z - 1.45) * kRing, unlockTier: 2, unlockOverlord: 0, secondary: false },
          { radius: 0.6, zOff: (sockets.engine.z - 1.98) * kRing, unlockTier: 4, unlockOverlord: 0, secondary: true },
          { radius: 0.46, zOff: (sockets.engine.z - 2.48) * kRing, unlockTier: 5, unlockOverlord: 0, secondary: false },
        ];

  for (let rsi = 0; rsi < Math.min(3, ringSpecs.length); rsi++) {
    const rs = ringSpecs[rsi];
    const ring = buildLightsaberRingGroup(
      geos.saberCoreUnit,
      geos.saberAuraUnit,
      rs.secondary ? saberSecondaryCore : saberPrimaryCore,
      rs.secondary ? saberSecondaryAura : saberPrimaryAura,
    );
    ring.position.set(0, 0, rs.zOff);
    ring.rotation.set(0, 0, 0);
    ring.scale.setScalar(rs.radius);
    ring.visible = false;
    root.add(ring);
    upgradeRings.push({
      object: ring,
      unlockTier: rs.unlockTier,
      unlockOverlord: rs.unlockOverlord,
    });
  }

  let fireRig: FortressFireRig | undefined;
  if (isFortress && fortressNozzles.length > 0) {
    const k = scaleFactor;
    const es = sockets.engine.scale;
    const shockStreams: FortressShockStreamSpec[] = [];
    if (config.engineId === 'twin_heavy') {
      for (const sx of [-1, 1]) {
        shockStreams.push({
          x: sx * sockets.engine.spreadX * 0.95 * k,
          y: sockets.engine.y * k,
          z: (sockets.engine.z - 0.2 * es) * k,
          scaleX: 0.52 * es * k,
          scaleY: 0.52 * es * k,
          travelLen: 2.4 * k,
          ringCount: 2,
        });
      }
    } else if (config.engineId === 'outrigger_pods') {
      for (const sx of [-1, 1]) {
        shockStreams.push({
          x: sx * (sockets.engine.spreadX + 0.68 * es) * k,
          y: (sockets.engine.y + 0.02) * k,
          z: (sockets.engine.z - 0.34 * es) * k,
          scaleX: 0.46 * es * k,
          scaleY: 0.46 * es * k,
          travelLen: 2.25 * k,
          ringCount: 2,
        });
      }
    } else if (config.engineId === 'stealth_slot') {
      shockStreams.push({
        x: 0,
        y: sockets.engine.y * k,
        z: (sockets.engine.z - 0.18 * es) * k,
        scaleX: sockets.engine.spreadX * 1.15 * k,
        scaleY: 0.24 * es * k,
        travelLen: 2.0 * k,
        ringCount: 3,
      });
    } else if (config.engineId === 'ring_drive') {
      shockStreams.push({
        x: 0,
        y: sockets.engine.y * k,
        z: (sockets.engine.z - 0.22 * es) * k,
        scaleX: 0.62 * es * k,
        scaleY: 0.62 * es * k,
        travelLen: 2.55 * k,
        ringCount: 3,
      });
    } else {
      shockStreams.push({
        x: 0,
        y: sockets.engine.y * k,
        z: (sockets.engine.z - 0.2 * es) * k,
        scaleX: Math.max(0.46, sockets.engine.spreadX * 0.92) * k,
        scaleY: 0.42 * es * k,
        travelLen: 2.35 * k,
        ringCount: 3,
      });
    }
    fireRig = createFortressFireRig(
      fortressNozzles,
      getHullDamageVents(config.hullId, k),
      shockStreams,
      config,
    );
    root.add(fireRig.group);
  }

  const _tmpCol = new THREE.Color();
  const _secCol = new THREE.Color();
  const _white = new THREE.Color(0xffffff);
  let latestDesign: PlayerShipDesignConfig = { ...config };

  const applyAppearance = (
    armorFinishId: ShipArmorFinishId,
    accentHex: string,
    design?: PlayerShipDesignConfig,
  ) => {
    const finish = ARMOR_FINISH_MAP[armorFinishId] ?? ARMOR_FINISH_MAP.titan_silver;
    const texPack = getShipTexturePack(finish.textureKind, isSoftwareGl);

    hullMat.color.setHex(finish.hullHex);
    hullMat.map = texPack.map;
    hullMat.metalness = finish.metalness;
    hullMat.metalnessMap = texPack.metalnessMap;
    hullMat.roughness = finish.roughness;
    hullMat.clearcoat = isSoftwareGl ? 0 : finish.clearcoat;
    hullMat.bumpMap = texPack.bumpMap;
    hullMat.bumpScale = 0.045;
    hullMat.roughnessMap = texPack.roughnessMap;
    hullMat.envMapIntensity = finish.envIntensity;
    hullMat.needsUpdate = true;

    armorMat.color.setHex(finish.armorHex);
    armorMat.map = texPack.map;
    armorMat.metalness = Math.min(0.92, finish.metalness + 0.06);
    armorMat.metalnessMap = texPack.metalnessMap;
    armorMat.roughness = finish.armorRoughness;
    armorMat.bumpMap = texPack.bumpMap;
    armorMat.bumpScale = 0.036;
    armorMat.roughnessMap = texPack.roughnessMap;
    armorMat.envMapIntensity = finish.envIntensity * 0.85;
    armorMat.needsUpdate = true;

    trimMat.color.setHex(finish.trimHex);
    trimMat.metalness = Math.min(0.95, finish.metalness + 0.1);
    trimMat.roughness = Math.max(0.2, finish.roughness - 0.08);
    trimMat.bumpMap = texPack.bumpMap;
    trimMat.bumpScale = 0.018;
    trimMat.roughnessMap = texPack.roughnessMap;
    trimMat.envMapIntensity = finish.envIntensity;
    trimMat.needsUpdate = true;

    latestDesign = design
      ? { ...design, armorFinishId, accentHex }
      : { ...latestDesign, armorFinishId, accentHex };
    const ledBri = THREE.MathUtils.clamp(latestDesign.accentBrightness ?? 1.25, 0.35, 2.5);

    _tmpCol.set(accentHex || '#38bdf8');
    _secCol.copy(_tmpCol).lerp(_white, 0.24);
    glowMat.color.copy(_tmpCol);
    glowMat.emissive.copy(_tmpCol);
    glowMat.emissiveIntensity = 1.75 * ledBri;

    canopyMat.emissive.copy(_tmpCol);
    canopyMat.emissiveIntensity = 0.85 * ledBri;
    canopyMat.envMapIntensity = Math.min(1.4, finish.envIntensity * 1.65);

    detailLedHandle?.updateLedAppearance(accentHex || '#38bdf8', ledBri);

    const exhaustBri = THREE.MathUtils.clamp(latestDesign.exhaustBrightness ?? 1.0, 0.25, 2.0);
    thrusterMat.color.copy(_secCol);
    thrusterMat.opacity = THREE.MathUtils.clamp(0.62 * exhaustBri, 0.22, 0.95);
    hangarMat.color.copy(_tmpCol).lerp(_white, 0.45);
    if (plumeShaderMat) {
      plumeShaderMat.uniforms.uColorOuter.value.copy(_tmpCol);
      plumeShaderMat.uniforms.uColorCore.value.copy(_secCol);
      plumeShaderMat.uniforms.uBrightness.value = exhaustBri;
    }

    saberPrimaryCore.uniforms.uColor.value.copy(_tmpCol);
    saberPrimaryAura.uniforms.uColor.value.copy(_tmpCol);
    saberSecondaryCore.uniforms.uColor.value.copy(_secCol);
    saberSecondaryAura.uniforms.uColor.value.copy(_secCol);

    fireRig?.applyProfile(latestDesign);
  };

  applyAppearance(config.armorFinishId, config.accentHex, config);

  const syncTierVisibility = (tierIndex: number, overlordRank: number) => {
    for (let i = 0; i < tierGroups.length; i++) {
      tierGroups[i].visible = tierIndex >= i + 1;
    }
    for (let i = 0; i < overlordGroups.length; i++) {
      overlordGroups[i].visible = overlordRank >= i + 1;
    }
    for (let i = 0; i < upgradeRings.length; i++) {
      const r = upgradeRings[i];
      r.object.visible = tierIndex >= r.unlockTier && overlordRank >= r.unlockOverlord;
    }
  };

  let deployProgress = config.deployed ? 1 : 0;
  const applyDeployLerp = (p: number) => {
    for (let i = 0; i < deployables.length; i++) {
      const d = deployables[i];
      d.object.position.lerpVectors(d.restPos, d.openPos, p);
      d.object.rotation.set(
        THREE.MathUtils.lerp(d.restRot.x, d.openRot.x, p),
        THREE.MathUtils.lerp(d.restRot.y, d.openRot.y, p),
        THREE.MathUtils.lerp(d.restRot.z, d.openRot.z, p),
      );
    }
  };
  applyDeployLerp(deployProgress);

  const handle: PlayerCustomShipHandle = {
    root,
    tierGroups,
    overlordGroups,
    upgradeRings,
    deployables,
    thrusterCones,
    turretHeads,
    muzzleMarkers,
    saberMaterials,
    materials,
    structuralKey: getStructuralDesignKey(config),
    deployProgress,
    fireRig,
    plumeMaterial: plumeShaderMat,
    applyAppearance,
    syncTierVisibility,
    updateDeployAnimation: (targetDeployed: boolean, dt: number) => {
      const goal = targetDeployed ? 1 : 0;
      if (Math.abs(deployProgress - goal) < 0.001) return;
      deployProgress = THREE.MathUtils.damp(deployProgress, goal, 7.5, Math.max(dt, 0.001));
      handle.deployProgress = deployProgress;
      applyDeployLerp(deployProgress);
    },
    dispose: () => {
      fireRig?.dispose();
      localGeos.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };

  return handle;
}

function pickFleetHullForClass(
  shipClass: FleetDesignShipClass,
  style: ShipArchitectureStyle,
  isMothership: boolean,
  variantSeed: number,
): ShipHullModuleId {
  const v = Math.abs(variantSeed) % 3;
  if (isMothership) {
    if (style === 'imperial') return v === 2 ? 'monolith' : 'wedge';
    if (style === 'bastion') return v === 2 ? 'monolith' : 'catamaran';
    if (style === 'brutalist') return v === 2 ? 'catamaran' : 'monolith';
    if (style === 'crescent' || style === 'orbital') return 'crescent';
    if (style === 'stealth') return v === 2 ? 'wedge' : 'stealth';
    if (style === 'modular') return v === 2 ? 'catamaran' : 'modular';
    if (style === 'valkyrie') return v === 1 ? 'asymmetric' : 'wedge';
    if (style === 'chevron') return 'wedge';
    return v === 1 ? 'wedge' : 'spear';
  }
  if (shipClass === 'carrier' || shipClass === 'dreadnought') {
    return style === 'bastion' || v === 1 ? 'catamaran' : style === 'imperial' ? 'wedge' : 'monolith';
  }
  if (shipClass === 'stealth_wing') return 'stealth';
  if (shipClass === 'saucer' || shipClass === 'ring_ark') return 'crescent';
  if (shipClass === 'cruiser' || shipClass === 'destroyer') {
    if (style === 'modular') return 'modular';
    if (style === 'valkyrie' && v === 2) return 'asymmetric';
    if (style === 'crescent' || style === 'orbital') return 'crescent';
    return v === 0 ? 'wedge' : v === 1 ? 'spear' : 'catamaran';
  }
  // interceptor / corvette / frigate
  if (style === 'stealth') return 'stealth';
  if (style === 'valkyrie' && v === 2) return 'asymmetric';
  if (style === 'modular' && v === 1) return 'modular';
  if (style === 'crescent' || style === 'orbital') return v === 0 ? 'crescent' : 'spear';
  return v === 1 ? 'wedge' : 'spear';
}

function buildAuxiliaryRoleShip(
  role: 'support' | 'transport' | 'recon',
  mats: BuildMatSet,
  geos: ShipDesignGeometryCache,
  high: THREE.Group,
  med: THREE.Group,
  low: THREE.Group,
  variantSeed: number,
): void {
  const v = Math.abs(variantSeed) % 2;
  if (role === 'transport') {
    // Long industrial truss + modular cargo pods + heavy bow + pusher engines
    const spine = new THREE.Mesh(geos.boxUnit, mats.armor);
    spine.scale.set(0.18, 0.16, 1.48);
    high.add(spine);
    const bow = new THREE.Mesh(geos.boxUnit, mats.hull);
    bow.scale.set(0.46, 0.28, 0.36);
    bow.position.set(0, 0.02, 0.68);
    const visor = new THREE.Mesh(geos.boxUnit, mats.canopy);
    visor.scale.set(0.32, 0.09, 0.06);
    visor.position.set(0, 0.08, 0.86);
    high.add(bow, visor);

    const rows = v === 0 ? [-0.28, 0.18] : [-0.42, -0.02, 0.36];
    for (const rz of rows) {
      for (const sx of [-0.24, 0.24]) {
        const pod = new THREE.Mesh(geos.cargoPod, (sx > 0) === (rz > 0) ? mats.hull : mats.trim);
        pod.scale.setScalar(0.56);
        pod.position.set(sx, 0, rz);
        high.add(pod);
      }
    }
    const stern = new THREE.Mesh(geos.boxUnit, mats.armor);
    stern.scale.set(0.52, 0.28, 0.24);
    stern.position.set(0, 0, -0.72);
    high.add(stern);
    for (const sx of [-0.16, 0.16]) {
      const glow = new THREE.Mesh(geos.engineCore, mats.thruster);
      glow.scale.setScalar(0.68);
      glow.position.set(sx, 0, -0.85);
      high.add(glow);
    }

    const medBody = new THREE.Mesh(geos.boxUnit, mats.hull);
    medBody.scale.set(0.54, 0.24, 1.46);
    med.add(medBody);
    const lowBody = new THREE.Mesh(geos.boxUnit, mats.hull);
    lowBody.scale.set(0.48, 0.2, 1.38);
    low.add(lowBody);
    return;
  }

  if (role === 'support') {
    // Twin U-shaped emitter arms framing glowing central repair/shield core
    const hub = new THREE.Mesh(geos.hexCoil, mats.hull);
    hub.scale.set(1.25, 0.9, 1.25);
    const core = new THREE.Mesh(geos.engineCore, mats.glow);
    core.rotation.x = Math.PI * 0.5;
    core.scale.set(1.65, 1.65, 2.2);
    const emitterRing = new THREE.Mesh(geos.tailRing, mats.glow);
    emitterRing.rotation.x = Math.PI * 0.5;
    emitterRing.scale.setScalar(0.56);
    high.add(hub, core, emitterRing);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(geos.boxUnit, mats.armor);
      arm.scale.set(0.14, 0.16, 1.12);
      arm.position.set(sx * 0.42, 0, 0.12);
      const dish = new THREE.Mesh(geos.radarDish, mats.trim);
      dish.scale.setScalar(0.46);
      dish.position.set(sx * 0.42, 0.16, 0.36);
      high.add(arm, dish);
    }
    const medHub = new THREE.Mesh(geos.hexCoil, mats.hull);
    medHub.scale.set(1.3, 0.85, 1.3);
    const medRing = new THREE.Mesh(geos.tailRing, mats.glow);
    medRing.rotation.x = Math.PI * 0.5;
    medRing.scale.setScalar(0.58);
    med.add(medHub, medRing);
    const lowHub = new THREE.Mesh(geos.hexCoil, mats.hull);
    lowHub.scale.set(1.2, 0.7, 1.2);
    low.add(lowHub);
    return;
  }

  // recon: ultra-sleek needle + asymmetric radar dish boom + twin winglets
  const body = new THREE.Mesh(geos.hullSpear, mats.hull);
  body.scale.set(0.28, 0.34, 0.46);
  const boom = new THREE.Mesh(geos.boxUnit, mats.trim);
  boom.scale.set(0.54, 0.05, 0.14);
  boom.position.set(0.28, 0.02, 0.02);
  const dish = new THREE.Mesh(geos.radarDish, mats.glow);
  dish.scale.setScalar(0.68);
  dish.position.set(0.54, 0.06, 0.08);
  const portWing = new THREE.Mesh(geos.wingSwept, mats.armor);
  portWing.scale.set(-0.36, 0.42, 0.36);
  portWing.position.set(-0.14, 0, -0.14);
  const canopy = new THREE.Mesh(geos.canopyDome, mats.canopy);
  canopy.scale.setScalar(0.46);
  canopy.position.set(0, 0.1, 0.22);
  high.add(body, boom, dish, portWing, canopy);

  const medBody = new THREE.Mesh(geos.lodDiamond, mats.hull);
  medBody.scale.set(0.95, 0.85, 1.15);
  med.add(medBody);
  const lowBody = new THREE.Mesh(geos.lodDiamond, mats.hull);
  lowBody.scale.set(0.85, 0.75, 1.05);
  low.add(lowBody);
}

/**
 * Builds a 3-tier LOD diverse AI fleet ship reflecting its faction's architectural language,
 * class/role (including support/transport/recon), variant seed, and upgrade tier.
 */
export function buildDiverseFleetShipLod(
  shipClass: FleetDesignShipClass,
  isMothership: boolean,
  bundle: FleetDesignMaterialBundle,
  upgradeTier: number,
  style: ShipArchitectureStyle,
  variantSeed: number,
  addThrusterUnit: (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    nozzleScale: number,
    plumeR: number,
    plumeL: number,
    withHalo?: boolean,
  ) => void,
  addUpgradeSaberRing: (parent: THREE.Group, radius: number, useAlt?: boolean) => void,
): { lod: THREE.LOD; normScale: number } {
  const geos = getShipDesignGeos();
  const profile = ARCHITECTURE_STYLE_MAP[style];
  const lod = new THREE.LOD();
  const high = new THREE.Group();
  const med = new THREE.Group();
  const low = new THREE.Group();

  const mats: BuildMatSet = {
    hull: bundle.hullMat,
    armor: bundle.armorMat,
    trim: bundle.stripeMat,
    glow: bundle.reactorMat,
    canopy: bundle.canopyMat,
    thruster: bundle.thrusterMat,
    hangar: bundle.reactorMat,
  };

  if (!isMothership && (shipClass === 'support' || shipClass === 'transport' || shipClass === 'recon')) {
    buildAuxiliaryRoleShip(shipClass, mats, geos, high, med, low, variantSeed);
    addThrusterUnit(high, 0, 0, -0.78, 0.95, 0.85, 0.55, true);
    if (upgradeTier >= 4) addUpgradeSaberRing(high, 0.72, false);
    if (upgradeTier >= 8) addUpgradeSaberRing(high, 0.86, true);
    lod.addLevel(high, 0);
    lod.addLevel(med, 30);
    lod.addLevel(low, 68);
    return {
      lod,
      normScale: shipClass === 'transport' ? 0.72 : shipClass === 'recon' ? 0.68 : 0.74,
    };
  }

  const hullId = pickFleetHullForClass(shipClass, style, isMothership, variantSeed);
  const wingId: ShipWingModuleId = Math.abs(variantSeed) % 3 === 1 ? profile.altWing : profile.wing;
  const sockets = getHullSockets(hullId);
  const isSmallFighter = !isMothership && (shipClass === 'interceptor' || shipClass === 'stealth_wing');

  // Scale normalized procedural module (~3.4 long) down to match classic fleet ship size (~1.5 mothership, ~0.95 escort)
  const innerScale = isMothership ? 0.34 : 0.22;
  const highBody = new THREE.Group();
  highBody.scale.setScalar(innerScale);
  high.add(highBody);

  addHullGeometry(highBody, hullId, mats, geos, isSmallFighter, isMothership);
  addWingModule(highBody, wingId, sockets.wing, mats, geos, undefined, false);
  addTailModule(highBody, profile.tail, sockets.tail, mats, geos);
  addEngineModule(highBody, profile.engine, sockets.engine, mats, geos, undefined, false);
  if (isMothership || upgradeTier >= 2) {
    addTurretModule(highBody, profile.turret, sockets.turrets, sockets.prow, mats, geos);
  }

  // Tiered evolution hardware for upgraded fleets
  if (upgradeTier >= 2) {
    for (const sx of [-1, 1]) {
      const sponson = new THREE.Mesh(geos.boxUnit, mats.trim);
      sponson.scale.set(0.24, 0.16, 0.92);
      sponson.position.set(sx * (sockets.shoulder.x + 0.18), sockets.shoulder.y, sockets.shoulder.z);
      highBody.add(sponson);
    }
  }
  if (upgradeTier >= 5 && isMothership) {
    const lance = new THREE.Mesh(geos.spikeLance, mats.glow);
    lance.scale.setScalar(1.05);
    lance.position.set(0, sockets.prow.y, sockets.prow.z);
    highBody.add(lance);
  }
  if (upgradeTier >= 6) {
    for (const sx of [-1, 1]) {
      const nac = new THREE.Mesh(geos.engineNacelle, mats.armor);
      nac.scale.setScalar(0.82);
      nac.position.set(sx * (sockets.wing.x + 0.56), 0.14, sockets.wing.z - 0.16);
      highBody.add(nac);
    }
  }

  // Dynamic shader exhaust plumes anchored at aft engine plane
  const aftZ = sockets.engine.z * innerScale - 0.04;
  if (isMothership) {
    const spread = Math.max(0.14, sockets.engine.spreadX * innerScale);
    addThrusterUnit(high, -spread, 0, aftZ, 1.35, 1.35, 0.92, true);
    addThrusterUnit(high, spread, 0, aftZ, 1.35, 1.35, 0.92, true);
    addThrusterUnit(high, 0, 0.03, aftZ - 0.02, 1.55, 1.5, 1.05, true);
    if (upgradeTier >= 4) addUpgradeSaberRing(high, 1.08, false);
    if (upgradeTier >= 5) addUpgradeSaberRing(high, 1.22, true);
    if (upgradeTier >= 8) addUpgradeSaberRing(high, 1.36, false);
    if (upgradeTier >= 9) addUpgradeSaberRing(high, 1.5, true);
  } else {
    const spread = Math.max(0.06, sockets.engine.spreadX * innerScale * 0.75);
    addThrusterUnit(high, -spread, 0, aftZ, 0.85, 0.82, 0.56, true);
    addThrusterUnit(high, spread, 0, aftZ, 0.85, 0.82, 0.56, true);
    if (upgradeTier >= 4) addUpgradeSaberRing(high, 0.7, false);
    if (upgradeTier >= 8) addUpgradeSaberRing(high, 0.84, true);
  }

  // LOD 1 (Medium distance > 30 units): simplified hull + wing pair + glowing tail
  const medScale = innerScale * 1.0;
  const medHull = new THREE.Mesh(
    hullId === 'wedge' || hullId === 'stealth' ? geos.lodWedge : geos.lodDiamond,
    mats.hull,
  );
  medHull.scale.setScalar(medScale * 3.1);
  const medWing = new THREE.Mesh(geos.boxUnit, mats.armor);
  medWing.scale.set(medScale * 3.4, medScale * 0.14, medScale * 0.68);
  medWing.position.set(0, 0, -medScale * 0.28);
  const medGlow = new THREE.Mesh(geos.engineCore, mats.thruster);
  medGlow.scale.setScalar(medScale * 2.1);
  medGlow.position.set(0, 0, aftZ);
  med.add(medHull, medWing, medGlow);

  // LOD 2 (Far distance > 68 units): ultra-light 2-mesh silhouette
  const lowHull = new THREE.Mesh(
    hullId === 'wedge' || hullId === 'stealth' ? geos.lodWedge : geos.lodDiamond,
    mats.hull,
  );
  lowHull.scale.setScalar(medScale * 2.9);
  const lowGlow = new THREE.Mesh(geos.engineCore, mats.thruster);
  lowGlow.scale.setScalar(medScale * 2.4);
  lowGlow.position.set(0, 0, aftZ);
  low.add(lowHull, lowGlow);

  lod.addLevel(high, 0);
  lod.addLevel(med, 30);
  lod.addLevel(low, 68);

  const normScale = isMothership
    ? shipClass === 'dreadnought' || shipClass === 'carrier'
      ? 0.92
      : 0.86
    : shipClass === 'interceptor' || shipClass === 'stealth_wing'
      ? 0.82
      : shipClass === 'cruiser' || shipClass === 'destroyer'
        ? 0.88
        : 0.84;

  return { lod, normScale };
}
