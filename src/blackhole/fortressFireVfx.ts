import * as THREE from 'three';
import type {
  PlayerExhaustStyleId,
  PlayerShipDesignConfig,
  ShipEngineModuleId,
  ShipHullModuleId,
} from './types';

export interface FortressFireProfile {
  id: string;
  coreHex: number;
  midHex: number;
  outerHex: number;
  emberHex: number;
  damageMidHex: number;
  damageOuterHex: number;
  /** How much of the global speed-tier palette blends into mid/outer (classic = 0.68, themed = 0.14). */
  tierTintBlend: number;
  /** Axial turbulence amplitude & noise warp. */
  turbulence: number;
  /** Helical swirl rate along the exhaust axis. */
  swirl: number;
  /** Number of Mach shock diamond cells along the plume. */
  diamondFreq: number;
  /** Sharpness exponent of Mach shock diamonds. */
  diamondSharp: number;
  /** Base flame flow speed multiplier. */
  flowSpeed: number;
  /** Flicker/pulse cadence multiplier. */
  flickerSpeed: number;
  /** Pulse surge strength. */
  pulseAmp: number;
  /** Width multiplier on plume + halo. */
  widthScale: number;
  /** Length multiplier on plume + halo. */
  lengthScale: number;
  /** Halo sheath expansion multiplier. */
  haloScale: number;
  /** Overall emissive brightness multiplier. */
  intensityScale: number;
  /** Relative local ember spawn rate. */
  emberRate: number;
  /** Tail flame-tongue erosion sharpness (higher = more jagged licking tips). */
  lickSharpness: number;
}

export interface FortressNozzleSpec {
  x: number;
  y: number;
  z: number;
  radiusX: number;
  radiusY: number;
  length: number;
  weight: number;
  kind?: 'bell' | 'ribbon' | 'ring';
  /** Optional minimum visual evolution tierIndex (0..5) required before this nozzle ignites. */
  minTier?: number;
}

export interface FortressDamageVentSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** Slight directional tilt (radians) so breaches flare outward/upward realistically. */
  tiltX?: number;
  tiltZ?: number;
  /** Normalized damage threshold (0..1) where this vent begins burning. */
  threshold: number;
}

export interface FortressShockStreamSpec {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  travelLen: number;
  ringCount: number;
}

export interface FortressFireUpdateParams {
  time: number;
  dt: number;
  isIdleHover: boolean;
  speedFrac: number;
  tierIdx: number;
  boosting: boolean;
  rainbowMix: number;
  tierOuterColor: THREE.Color;
  tierCoreColor: THREE.Color;
  /** Normalized hull damage 0 (healthy, >= 78% HP) -> 1 (critical, <= 12% HP). */
  damage01: number;
  /** Brief impact flash flare 0..1 right after taking enemy fire. */
  hitFlash: number;
  /** Current visual evolution tierIndex (0..5) for unlocking bonus tier nozzles. */
  visualTierIndex: number;
  /** Whether the fortress is currently active/visible (skip GPU buffer uploads when hidden). */
  visible: boolean;
  /** Toggle stern dynamic PointLight (off during software GL to save fragment cost). */
  allowDynamicLight: boolean;
  /** User-configurable exhaust tail brightness multiplier (default 1.0, range 0.25..2.0). */
  exhaustBrightness?: number;
  /** Selected exhaust visual style ('classic' or 5 custom distinct styles). */
  exhaustStyle?: PlayerExhaustStyleId;
}

export interface FortressFireRig {
  group: THREE.Group;
  nozzles: ReadonlyArray<FortressNozzleSpec>;
  activeEmberColor: THREE.Color;
  activeMidColor: THREE.Color;
  applyProfile: (design?: PlayerShipDesignConfig | null) => void;
  update: (params: FortressFireUpdateParams) => void;
  dispose: () => void;
}

const FORTRESS_FIRE_PROFILES: Record<string, FortressFireProfile> = {
  classic: {
    id: 'classic',
    coreHex: 0xf0f9ff,
    midHex: 0x38bdf8,
    outerHex: 0x1d4ed8,
    emberHex: 0x7dd3fc,
    damageMidHex: 0xf97316,
    damageOuterHex: 0xb91c1c,
    tierTintBlend: 0.68,
    turbulence: 1.0,
    swirl: 1.05,
    diamondFreq: 4.6,
    diamondSharp: 3.0,
    flowSpeed: 1.05,
    flickerSpeed: 1.0,
    pulseAmp: 1.0,
    widthScale: 1.08,
    lengthScale: 1.12,
    haloScale: 1.12,
    intensityScale: 1.06,
    emberRate: 1.15,
    lickSharpness: 1.0,
  },
  fortress_kronos_twin: {
    id: 'fortress_kronos_twin',
    coreHex: 0xfff7ed,
    midHex: 0xfb923c,
    outerHex: 0xb91c1c,
    emberHex: 0xfdba74,
    damageMidHex: 0xfb923c,
    damageOuterHex: 0x991b1b,
    tierTintBlend: 0.1,
    turbulence: 1.62,
    swirl: 0.72,
    diamondFreq: 3.0,
    diamondSharp: 2.05,
    flowSpeed: 0.92,
    flickerSpeed: 0.88,
    pulseAmp: 1.48,
    widthScale: 1.24,
    lengthScale: 1.1,
    haloScale: 1.22,
    intensityScale: 1.14,
    emberRate: 1.7,
    lickSharpness: 1.48,
  },
  fortress_titan_carrier: {
    id: 'fortress_titan_carrier',
    coreHex: 0xfef9c3,
    midHex: 0xf97316,
    outerHex: 0xe11d48,
    emberHex: 0xfda4af,
    damageMidHex: 0xf97316,
    damageOuterHex: 0xbe123c,
    tierTintBlend: 0.12,
    turbulence: 1.22,
    swirl: 0.84,
    diamondFreq: 5.5,
    diamondSharp: 3.85,
    flowSpeed: 1.2,
    flickerSpeed: 1.18,
    pulseAmp: 1.22,
    widthScale: 1.12,
    lengthScale: 1.18,
    haloScale: 1.14,
    intensityScale: 1.12,
    emberRate: 1.4,
    lickSharpness: 1.26,
  },
  fortress_helios_bastion: {
    id: 'fortress_helios_bastion',
    coreHex: 0xffffff,
    midHex: 0xfde047,
    outerHex: 0xea580c,
    emberHex: 0xfef08a,
    damageMidHex: 0xfacc15,
    damageOuterHex: 0xc2410c,
    tierTintBlend: 0.08,
    turbulence: 1.32,
    swirl: 1.88,
    diamondFreq: 4.1,
    diamondSharp: 2.75,
    flowSpeed: 1.08,
    flickerSpeed: 0.96,
    pulseAmp: 1.18,
    widthScale: 1.16,
    lengthScale: 1.2,
    haloScale: 1.28,
    intensityScale: 1.16,
    emberRate: 1.45,
    lickSharpness: 1.32,
  },
  fortress_cryo_rig: {
    id: 'fortress_cryo_rig',
    coreHex: 0xecfeff,
    midHex: 0x22d3ee,
    outerHex: 0x0369a1,
    emberHex: 0xa5f3fc,
    damageMidHex: 0x38bdf8,
    damageOuterHex: 0x0c4a6e,
    tierTintBlend: 0.1,
    turbulence: 0.66,
    swirl: 0.92,
    diamondFreq: 6.4,
    diamondSharp: 4.2,
    flowSpeed: 1.36,
    flickerSpeed: 1.12,
    pulseAmp: 0.88,
    widthScale: 1.02,
    lengthScale: 1.24,
    haloScale: 1.08,
    intensityScale: 1.08,
    emberRate: 1.05,
    lickSharpness: 0.82,
  },
  fortress_eclipse_stealth: {
    id: 'fortress_eclipse_stealth',
    coreHex: 0xf3e8ff,
    midHex: 0xa78bfa,
    outerHex: 0x4c1d95,
    emberHex: 0xc4b5fd,
    damageMidHex: 0xa855f7,
    damageOuterHex: 0x3b0764,
    tierTintBlend: 0.08,
    turbulence: 0.48,
    swirl: 0.45,
    diamondFreq: 5.2,
    diamondSharp: 3.7,
    flowSpeed: 1.28,
    flickerSpeed: 0.9,
    pulseAmp: 0.72,
    widthScale: 1.04,
    lengthScale: 0.98,
    haloScale: 0.86,
    intensityScale: 0.92,
    emberRate: 0.58,
    lickSharpness: 0.72,
  },
  fortress_astral_sanctum: {
    id: 'fortress_astral_sanctum',
    coreHex: 0xffffff,
    midHex: 0x60a5fa,
    outerHex: 0x6366f1,
    emberHex: 0xbfdbfe,
    damageMidHex: 0x818cf8,
    damageOuterHex: 0x312e81,
    tierTintBlend: 0.1,
    turbulence: 0.94,
    swirl: 2.4,
    diamondFreq: 3.6,
    diamondSharp: 2.6,
    flowSpeed: 1.15,
    flickerSpeed: 0.86,
    pulseAmp: 1.08,
    widthScale: 1.14,
    lengthScale: 1.22,
    haloScale: 1.26,
    intensityScale: 1.12,
    emberRate: 1.3,
    lickSharpness: 0.95,
  },
  fortress_vanguard_leviathan: {
    id: 'fortress_vanguard_leviathan',
    coreHex: 0xecfdf5,
    midHex: 0x34d399,
    outerHex: 0x047857,
    emberHex: 0x6ee7b7,
    damageMidHex: 0x10b981,
    damageOuterHex: 0x064e3b,
    tierTintBlend: 0.1,
    turbulence: 1.46,
    swirl: 1.38,
    diamondFreq: 4.9,
    diamondSharp: 3.45,
    flowSpeed: 1.32,
    flickerSpeed: 1.62,
    pulseAmp: 1.34,
    widthScale: 1.12,
    lengthScale: 1.18,
    haloScale: 1.16,
    intensityScale: 1.12,
    emberRate: 1.48,
    lickSharpness: 1.42,
  },
};

const _hsl = { h: 0, s: 0, l: 0 };
const _tmpAccent = new THREE.Color();
const _tmpCore = new THREE.Color();
const _tmpOuter = new THREE.Color();
const _tmpEmber = new THREE.Color();
const _tmpDmgOuter = new THREE.Color();
const _white = new THREE.Color(0xffffff);
const _warmOrange = new THREE.Color(0xf97316);

function buildCustomProfile(
  accentHex: string,
  engineId: ShipEngineModuleId,
): FortressFireProfile {
  _tmpAccent.set(accentHex || '#38bdf8');
  _tmpAccent.getHSL(_hsl);
  _tmpCore.copy(_tmpAccent).lerp(_white, 0.78);
  _tmpOuter.setHSL((_hsl.h - 0.045 + 1) % 1, Math.min(1, _hsl.s * 1.08), Math.max(0.24, _hsl.l * 0.56));
  _tmpEmber.copy(_tmpAccent).lerp(_white, 0.42);
  _tmpDmgOuter.copy(_tmpOuter).lerp(_warmOrange, 0.35);

  const isStealth = engineId === 'stealth_slot';
  const isRing = engineId === 'ring_drive';
  const isHeavy = engineId === 'twin_heavy';
  const isPods = engineId === 'outrigger_pods';
  const isQuad = engineId === 'quad_inline';

  return {
    id: 'custom',
    coreHex: _tmpCore.getHex(),
    midHex: _tmpAccent.getHex(),
    outerHex: _tmpOuter.getHex(),
    emberHex: _tmpEmber.getHex(),
    damageMidHex: _tmpAccent.clone().lerp(_warmOrange, 0.45).getHex(),
    damageOuterHex: _tmpDmgOuter.getHex(),
    tierTintBlend: 0.14,
    turbulence: isStealth ? 0.54 : isHeavy ? 1.48 : isRing ? 0.96 : isPods ? 0.85 : 1.18,
    swirl: isRing ? 2.25 : isStealth ? 0.48 : isHeavy ? 0.8 : 1.15,
    diamondFreq: isPods ? 5.8 : isQuad ? 5.2 : isHeavy ? 3.4 : isRing ? 3.8 : 4.6,
    diamondSharp: isPods || isStealth ? 3.8 : isQuad ? 3.5 : isHeavy ? 2.3 : 2.9,
    flowSpeed: isPods || isStealth ? 1.28 : isHeavy ? 0.96 : 1.14,
    flickerSpeed: isHeavy ? 0.94 : isStealth ? 0.88 : 1.18,
    pulseAmp: isHeavy ? 1.38 : isStealth ? 0.78 : 1.12,
    widthScale: isHeavy ? 1.2 : 1.1,
    lengthScale: isStealth ? 1.02 : isRing || isPods ? 1.2 : 1.14,
    haloScale: isStealth ? 0.88 : isRing || isHeavy ? 1.22 : 1.12,
    intensityScale: isStealth ? 0.94 : 1.1,
    emberRate: isStealth ? 0.65 : isHeavy ? 1.55 : 1.2,
    lickSharpness: isHeavy ? 1.38 : isStealth ? 0.76 : 1.15,
  };
}

export function resolveFortressFireProfile(
  design?: PlayerShipDesignConfig | null,
): FortressFireProfile {
  if (!design || design.presetId === 'classic') {
    return FORTRESS_FIRE_PROFILES.classic;
  }
  const direct = FORTRESS_FIRE_PROFILES[design.presetId];
  if (direct) return direct;
  return buildCustomProfile(design.accentHex, design.engineId);
}

/**
 * Returns realistic hull breach / vent fire anchors (in unscaled hull units, +Z forward, +Y up)
 * tailored to each modular fortress hull geometry.
 */
export function getHullDamageVents(hullId: ShipHullModuleId, scale = 1): FortressDamageVentSpec[] {
  const s = (list: FortressDamageVentSpec[]) =>
    list.map((v) => ({
      ...v,
      x: v.x * scale,
      y: v.y * scale,
      z: v.z * scale,
      scale: v.scale * scale,
    }));

  if (hullId === 'catamaran') {
    return s([
      { x: -0.68, y: 0.24, z: 0.15, scale: 0.58, tiltZ: 0.22, threshold: 0.08 },
      { x: 0.68, y: 0.24, z: -0.62, scale: 0.66, tiltZ: -0.25, threshold: 0.24 },
      { x: 0.0, y: 0.38, z: -0.22, scale: 0.62, threshold: 0.42 },
      { x: -0.68, y: 0.22, z: -1.12, scale: 0.72, tiltZ: 0.18, threshold: 0.58 },
      { x: 0.68, y: 0.26, z: 0.92, scale: 0.5, tiltZ: -0.18, threshold: 0.72 },
    ]);
  }
  if (hullId === 'monolith') {
    return s([
      { x: 0.58, y: 0.42, z: 0.35, scale: 0.62, tiltZ: -0.18, threshold: 0.08 },
      { x: -0.62, y: 0.38, z: -0.45, scale: 0.68, tiltZ: 0.2, threshold: 0.22 },
      { x: 0.0, y: 0.56, z: -0.18, scale: 0.72, threshold: 0.38 },
      { x: 0.82, y: 0.12, z: 0.12, scale: 0.58, tiltZ: -0.62, threshold: 0.56 },
      { x: -0.82, y: 0.12, z: 0.24, scale: 0.58, tiltZ: 0.62, threshold: 0.7 },
    ]);
  }
  if (hullId === 'wedge') {
    return s([
      { x: -0.48, y: 0.24, z: -0.58, scale: 0.62, tiltZ: 0.22, threshold: 0.08 },
      { x: 0.46, y: 0.26, z: -0.28, scale: 0.64, tiltZ: -0.22, threshold: 0.24 },
      { x: 0.0, y: 0.44, z: -0.52, scale: 0.7, threshold: 0.4 },
      { x: 0.0, y: 0.32, z: 0.62, scale: 0.5, threshold: 0.58 },
      { x: 0.68, y: 0.18, z: -1.08, scale: 0.68, tiltZ: -0.28, threshold: 0.72 },
    ]);
  }
  if (hullId === 'modular') {
    return s([
      { x: 0.36, y: 0.26, z: 0.48, scale: 0.56, tiltZ: -0.25, threshold: 0.08 },
      { x: -0.38, y: 0.24, z: -0.15, scale: 0.64, tiltZ: 0.25, threshold: 0.24 },
      { x: 0.0, y: 0.38, z: 0.62, scale: 0.58, threshold: 0.42 },
      { x: 0.4, y: 0.22, z: -0.85, scale: 0.68, tiltZ: -0.22, threshold: 0.58 },
      { x: -0.34, y: 0.22, z: -1.08, scale: 0.62, tiltZ: 0.22, threshold: 0.72 },
    ]);
  }
  if (hullId === 'stealth') {
    return s([
      { x: 0.48, y: 0.18, z: -0.25, scale: 0.52, tiltZ: -0.26, threshold: 0.1 },
      { x: -0.48, y: 0.18, z: -0.32, scale: 0.56, tiltZ: 0.26, threshold: 0.28 },
      { x: 0.0, y: 0.26, z: 0.2, scale: 0.54, threshold: 0.48 },
      { x: 0.22, y: 0.2, z: -0.68, scale: 0.6, threshold: 0.68 },
    ]);
  }
  if (hullId === 'crescent') {
    return s([
      { x: -0.88, y: 0.18, z: 0.08, scale: 0.58, tiltZ: 0.28, threshold: 0.08 },
      { x: 0.88, y: 0.18, z: 0.08, scale: 0.58, tiltZ: -0.28, threshold: 0.26 },
      { x: 0.0, y: 0.3, z: 0.1, scale: 0.66, threshold: 0.44 },
      { x: -0.42, y: 0.2, z: -0.78, scale: 0.62, tiltZ: 0.18, threshold: 0.62 },
      { x: 0.42, y: 0.2, z: -0.78, scale: 0.62, tiltZ: -0.18, threshold: 0.74 },
    ]);
  }
  if (hullId === 'asymmetric') {
    return s([
      { x: 1.04, y: 0.2, z: 0.28, scale: 0.62, tiltZ: -0.22, threshold: 0.08 },
      { x: -0.18, y: 0.28, z: -0.35, scale: 0.64, tiltZ: 0.18, threshold: 0.24 },
      { x: 0.68, y: 0.14, z: 0.12, scale: 0.54, threshold: 0.42 },
      { x: 1.02, y: 0.2, z: -0.52, scale: 0.66, tiltZ: -0.24, threshold: 0.58 },
      { x: -0.32, y: 0.24, z: 0.62, scale: 0.5, tiltZ: 0.22, threshold: 0.72 },
    ]);
  }
  // spear
  return s([
    { x: -0.32, y: 0.22, z: -0.25, scale: 0.54, tiltZ: 0.22, threshold: 0.1 },
    { x: 0.32, y: 0.22, z: -0.42, scale: 0.58, tiltZ: -0.22, threshold: 0.28 },
    { x: 0.0, y: 0.32, z: 0.24, scale: 0.56, threshold: 0.48 },
    { x: 0.0, y: 0.26, z: -0.92, scale: 0.62, threshold: 0.68 },
  ]);
}

// ---------------------------------------------------------------------------
// Shared procedural geometry cache (lazy-init, disposed on scene cleanup)
// ---------------------------------------------------------------------------

interface FortressFireGeoCache {
  all: THREE.BufferGeometry[];
  plumeLathe: THREE.BufferGeometry;
  ringSkirt: THREE.BufferGeometry;
  flareQuad: THREE.BufferGeometry;
  shockRingQuad: THREE.BufferGeometry;
  damageFlameCross: THREE.BufferGeometry;
}

let geoCache: FortressFireGeoCache | null = null;

function createUnitPlumeLathe(): THREE.BufferGeometry {
  const segY = 18;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segY; i++) {
    const t = i / segY; // 0 = nozzle throat (z=0), 1 = exhaust tip (z=-1)
    const machSwell = 1.0 + 0.15 * Math.sin(t * Math.PI * 1.1) * (1.0 - t * 0.45);
    const taper = Math.pow(Math.max(1.0 - t, 0), 0.62);
    const r = 0.03 + 0.97 * machSwell * taper;
    pts.push(new THREE.Vector2(r, t));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  // Rotate +Y -> -Z so throat sits flush at z = 0 and jet flows backward along -Z
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createUnitRingSkirt(): THREE.BufferGeometry {
  // Open tapered annulus cylinder from z = 0 (r = 1.0) to z = -1.0 (r = 0.72)
  const geo = new THREE.CylinderGeometry(0.72, 1.0, 1.0, 28, 12, true);
  geo.translate(0, 0.5, 0);
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createCrossedFlameQuad(): THREE.BufferGeometry {
  // Two intersecting vertical planes (pivoted at bottom y = 0, extending to y = 1.0)
  // Built cleanly with BufferGeometry so it takes 1 draw call per damage fire vent.
  const positions = new Float32Array([
    // Plane A (XY)
    -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0,
    -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0,
    // Plane B (ZY)
    0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5,
    0, 0, -0.5, 0, 1, 0.5, 0, 1, -0.5,
    // Plane C (diagonal 45 deg for richer silhouette from top-down camera)
    -0.354, 0, -0.354, 0.354, 0, 0.354, 0.354, 1, 0.354,
    -0.354, 0, -0.354, 0.354, 1, 0.354, -0.354, 1, -0.354,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function getFireGeos(): FortressFireGeoCache {
  if (geoCache) return geoCache;
  const all: THREE.BufferGeometry[] = [];
  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    all.push(g);
    return g;
  };
  const plumeLathe = reg(createUnitPlumeLathe());
  const ringSkirt = reg(createUnitRingSkirt());
  const flareQuad = reg(new THREE.PlaneGeometry(2.0, 2.0));
  const shockRingQuad = reg(new THREE.PlaneGeometry(2.0, 2.0));
  const damageFlameCross = reg(createCrossedFlameQuad());
  geoCache = { all, plumeLathe, ringSkirt, flareQuad, shockRingQuad, damageFlameCross };
  return geoCache;
}

export function disposeFortressFireGeoCache(): void {
  if (!geoCache) return;
  geoCache.all.forEach((g) => g.dispose());
  geoCache = null;
}

// ---------------------------------------------------------------------------
// Shared GLSL helpers
// ---------------------------------------------------------------------------

const GLSL_NOISE_LIB = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec3 prismaticSpectrum(float t) {
    return clamp(0.54 + 0.46 * cos(6.2831853 * (t + vec3(0.0, 0.333, 0.667))), 0.0, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Cinematic Multi-Layer Shaders
// ---------------------------------------------------------------------------

function createPlumeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xf0f9ff) },
      uColorMid: { value: new THREE.Color(0x38bdf8) },
      uColorOuter: { value: new THREE.Color(0x1d4ed8) },
      uIntensity: { value: 0.9 },
      uThrottle: { value: 0.5 },
      uTurbulence: { value: 1.0 },
      uSwirl: { value: 1.0 },
      uDiamondFreq: { value: 4.5 },
      uDiamondSharp: { value: 3.0 },
      uFlowSpeed: { value: 1.0 },
      uFlickerSpeed: { value: 1.0 },
      uPulseAmp: { value: 1.0 },
      uLickSharpness: { value: 1.0 },
      uRainbowMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uTurbulence;
      uniform float uSwirl;
      uniform float uDiamondFreq;
      uniform float uFlowSpeed;

      varying float vAlong;
      varying vec2 vDirXY;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        // Exact axis coordinate independent of UV orientation: 0 at nozzle exit (z=0), 1 at tail tip (z=-1)
        float along = clamp(-position.z, 0.0, 1.0);
        float ang = atan(position.y, position.x);
        vAlong = along;
        vDirXY = position.xy;

        // Subtle Mach barrel-shock pinch/swell cells + organic helical combustion wave
        float flowT = uTime * (10.5 + uThrottle * 9.0) * uFlowSpeed;
        float machBulge = sin(along * 6.2831853 * uDiamondFreq - flowT * 0.65) * 0.036 * along * (1.0 - along * 0.45);
        float swirlWave = sin(ang * 3.0 + along * (5.5 * uSwirl) - flowT * 0.55)
                        * cos(ang * 2.0 - along * 8.0 + flowT * 0.35);
        float turbExpand = swirlWave * (0.045 + 0.055 * uThrottle) * uTurbulence * along * along;
        float flare = 1.0 + along * (0.08 + 0.14 * uThrottle) + machBulge + turbExpand;

        vec3 pos = vec3(position.x * flare, position.y * flare, position.z);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform vec3 uColorOuter;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform float uTurbulence;
      uniform float uSwirl;
      uniform float uDiamondFreq;
      uniform float uDiamondSharp;
      uniform float uFlowSpeed;
      uniform float uFlickerSpeed;
      uniform float uPulseAmp;
      uniform float uLickSharpness;
      uniform float uRainbowMix;

      varying float vAlong;
      varying vec2 vDirXY;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      ${GLSL_NOISE_LIB}

      void main() {
        float along = vAlong;
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);

        // Seamless cylindrical coordinates with helical twist (atan evaluated per-fragment to avoid -PI/+PI seam)
        float flowT = uTime * (9.5 + uThrottle * 11.5) * uFlowSpeed;
        float fragAng = atan(vDirXY.y, vDirXY.x);
        float swirlAng = fragAng + along * (2.8 * uSwirl + uThrottle * 0.8) - uTime * (2.4 * uSwirl);
        vec2 ring = vec2(cos(swirlAng), sin(swirlAng));

        // 3-layer domain-warped turbulent advection flowing nozzle -> tail
        float nA = noise2(vec2(ring.x * 2.2 + 3.1, along * 4.4 - flowT));
        float nB = noise2(vec2(ring.y * 3.1 - 1.7 + nA * 0.55 * uTurbulence, along * 9.2 - flowT * 1.38));
        float nC = noise2(vec2((ring.x - ring.y) * 2.4, along * 16.5 - flowT * 1.75));
        float fbm = nA * 0.5 + nB * 0.32 + nC * 0.18;

        // Traveling high-energy combustion surge waves
        float surgePhase = along * 10.5 - uTime * (12.0 * uFlickerSpeed + uThrottle * 7.5) + nA * 2.2;
        float surge = pow(max(0.5 + 0.5 * sin(surgePhase), 1e-4), 2.8) * uPulseAmp;
        float flicker = 0.91 + 0.09 * sin(uTime * 31.0 * uFlickerSpeed + nB * 3.0);

        // Sharp standing/pulsing Mach shock diamonds centered on axis
        float dWave = 0.5 + 0.5 * cos(along * 6.2831853 * uDiamondFreq - uTime * (6.8 * uFlickerSpeed + uThrottle * 4.0) - 0.5);
        float mach = pow(max(dWave, 1e-4), uDiamondSharp) * smoothstep(0.88, 0.04, along) * pow(max(ndotv, 1e-4), 1.35);

        // Incandescent combustion chamber throat at z = 0
        float throat = exp(-along * (4.8 - uThrottle * 1.2)) * smoothstep(0.05, 0.72, ndotv);

        // Radial thickness profile
        float radialEdge = smoothstep(0.04, 0.78, ndotv);
        float radialCore = pow(max(ndotv, 1e-4), 1.55);
        float innerPin = pow(max(ndotv, 1e-4), 2.7);

        // Living eroded licking flame tongues toward the tail
        float tailMask = smoothstep(1.0, 0.16, along);
        float erosion = smoothstep(
          along * (0.62 + 0.18 * uLickSharpness) - 0.18,
          along * (0.98 + 0.12 * uLickSharpness) + 0.12,
          fbm * (0.78 + 0.28 * uTurbulence) + 0.34
        );
        float rootIn = smoothstep(0.0, 0.035, along);
        float axialEnv = rootIn * pow(max(tailMask, 1e-4), 1.05) * mix(1.0, erosion, smoothstep(0.28, 0.92, along));

        // 3-stop temperature gradient: outer rim -> rich mid flame -> white-hot core
        float heat = clamp(
          innerPin * 0.62
          + radialCore * 0.28 * smoothstep(0.82, 0.0, along)
          + throat * 0.72
          + mach * 0.58 * (0.55 + 0.45 * uThrottle)
          + surge * 0.16 * radialCore
          + (fbm - 0.42) * 0.26 * uTurbulence,
          0.0,
          1.0
        ) * smoothstep(0.96, 0.0, along);

        vec3 fireCol = mix(uColorOuter, uColorMid, smoothstep(0.12, 0.54, heat));
        fireCol = mix(fireCol, uColorCore, smoothstep(0.58, 0.92, heat));

        // Optional 8x prismatic rainbow spectrum blend
        if (uRainbowMix > 0.005) {
          float hp = fract(along * 1.15 - uTime * 2.25 + sin(swirlAng * 2.0) * 0.06 + nA * 0.14);
          vec3 rb = prismaticSpectrum(hp);
          rb = mix(rb, vec3(1.0, 0.98, 0.94), smoothstep(0.62, 0.95, heat) * 0.75);
          fireCol = mix(fireCol, rb * 1.24, uRainbowMix);
        }

        float radiance = (0.98 + fbm * 0.38 * uTurbulence + mach * 0.52 + throat * 0.55 + surge * 0.24)
                       * (0.78 + uIntensity * 0.44)
                       * flicker;
        vec3 col = fireCol * radiance;
        // Soft shoulder compression prevents harsh bloom blowout while keeping fire vivid
        col = col / (1.0 + col * 0.24);
        col = min(col, vec3(1.26));

        float alpha = clamp(
          axialEnv * (radialEdge * 0.58 + radialCore * 0.42) * (0.55 + 0.45 * fbm) * (0.68 + uIntensity * 0.38)
          + throat * 0.38
          + mach * 0.34 * (0.45 + 0.55 * uThrottle),
          0.0,
          0.96
        );
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

function createInnerCoreShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorMid: { value: new THREE.Color(0x38bdf8) },
      uIntensity: { value: 1.0 },
      uThrottle: { value: 0.5 },
      uDiamondFreq: { value: 4.5 },
      uDiamondSharp: { value: 3.2 },
      uFlickerSpeed: { value: 1.0 },
      uRainbowMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vAlong = clamp(-position.z, 0.0, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform float uDiamondFreq;
      uniform float uDiamondSharp;
      uniform float uFlickerSpeed;
      uniform float uRainbowMix;

      varying float vAlong;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      ${GLSL_NOISE_LIB}

      void main() {
        float along = vAlong;
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float radial = pow(max(smoothstep(0.08, 0.92, ndotv), 1e-4), 1.65);
        float dWave = 0.5 + 0.5 * cos(along * 6.2831853 * uDiamondFreq - uTime * (8.5 * uFlickerSpeed + uThrottle * 5.0));
        float mach = 0.45 + 0.85 * pow(max(dWave, 1e-4), uDiamondSharp * 0.85);
        float env = smoothstep(0.0, 0.04, along) * pow(max(smoothstep(1.0, 0.04, along), 1e-4), 1.35);
        float throat = exp(-along * 4.2);

        vec3 col = mix(uColorMid, uColorCore, clamp(0.45 + throat * 0.55 + (mach - 0.45) * 0.35, 0.0, 1.0));
        if (uRainbowMix > 0.005) {
          vec3 rb = mix(prismaticSpectrum(fract(along - uTime * 2.4 + 0.15)), vec3(1.0), 0.58);
          col = mix(col, rb, uRainbowMix);
        }
        float alpha = clamp((env * radial * mach + throat * 0.45 * radial) * (0.36 + uIntensity * 0.34), 0.0, 0.86);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * 1.15, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createHaloShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorOuter: { value: new THREE.Color(0x1d4ed8) },
      uColorMid: { value: new THREE.Color(0x38bdf8) },
      uIntensity: { value: 0.8 },
      uThrottle: { value: 0.5 },
      uSwirl: { value: 1.0 },
      uFlowSpeed: { value: 1.0 },
      uRainbowMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uFlowSpeed;

      varying float vAlong;
      varying vec2 vDirXY;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float along = clamp(-position.z, 0.0, 1.0);
        vAlong = along;
        vDirXY = position.xy;
        float expand = 1.0 + along * (0.32 + uThrottle * 0.24)
                     + sin(along * 7.5 - uTime * 11.0 * uFlowSpeed) * 0.05 * along;
        vec3 pos = vec3(position.x * expand, position.y * expand, position.z);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorOuter;
      uniform vec3 uColorMid;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform float uSwirl;
      uniform float uFlowSpeed;
      uniform float uRainbowMix;

      varying float vAlong;
      varying vec2 vDirXY;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      ${GLSL_NOISE_LIB}

      void main() {
        float along = vAlong;
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float softLimb = pow(max(smoothstep(0.05, 0.88, ndotv), 1e-4), 1.85);
        float fade = smoothstep(0.0, 0.1, along) * pow(max(smoothstep(1.0, 0.04, along), 1e-4), 1.5);
        float fragAng = atan(vDirXY.y, vDirXY.x);
        float wisp = 0.68 + 0.32 * sin(along * 10.0 - uTime * 12.0 * uFlowSpeed + sin(fragAng * 2.0 + along * 2.5 * uSwirl - uTime * 3.5));

        vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.65, 0.05, along) * 0.45);
        if (uRainbowMix > 0.005) {
          vec3 rb = prismaticSpectrum(fract(along * 1.2 - uTime * 2.1 + 0.22));
          col = mix(col, rb, uRainbowMix);
        }
        float alpha = clamp(softLimb * fade * wisp * (0.12 + uIntensity * 0.14 + uThrottle * 0.08 + uRainbowMix * 0.08), 0.0, 0.38);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col * 0.96, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createNozzleGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorMid: { value: new THREE.Color(0x38bdf8) },
      uColorOuter: { value: new THREE.Color(0x1d4ed8) },
      uIntensity: { value: 1.0 },
      uFlickerSpeed: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform vec3 uColorOuter;
      uniform float uIntensity;
      uniform float uFlickerSpeed;
      varying vec2 vLocal;

      void main() {
        float r = length(vLocal);
        if (r > 1.0) discard;
        float ang = atan(vLocal.y, vLocal.x);
        float pulse = 0.88 + 0.12 * sin(uTime * 26.0 * uFlickerSpeed + sin(ang * 3.0) * 1.4);
        float core = exp(-r * r * 12.0);
        float ring = exp(-pow((r - 0.36) / 0.11, 2.0)) * (0.78 + 0.22 * sin(ang * 6.0 - uTime * 8.0));
        float halo = pow(max(1.0 - r, 0.0), 2.6) * 0.42;
        // Subtle horizontal anamorphic engine glare streak
        float streak = exp(-abs(vLocal.y) * 16.0) * exp(-abs(vLocal.x) * 2.8) * 0.32;

        float lum = (core * 1.15 + ring * 0.55 + halo + streak) * pulse * uIntensity;
        vec3 col = mix(uColorOuter, uColorMid, clamp(halo * 2.2 + ring + streak * 2.0, 0.0, 1.0));
        col = mix(col, uColorCore, clamp(core * 1.1 + ring * 0.35, 0.0, 1.0));
        float alpha = clamp(lum * 0.68, 0.0, 0.92);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * 1.08, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createRingSkirtMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorMid: { value: new THREE.Color(0x60a5fa) },
      uColorOuter: { value: new THREE.Color(0x6366f1) },
      uIntensity: { value: 0.9 },
      uSwirl: { value: 2.2 },
      uRainbowMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying vec2 vDirXY;
      void main() {
        vAlong = clamp(-position.z, 0.0, 1.0);
        vDirXY = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform vec3 uColorOuter;
      uniform float uIntensity;
      uniform float uSwirl;
      uniform float uRainbowMix;
      varying float vAlong;
      varying vec2 vDirXY;

      ${GLSL_NOISE_LIB}

      void main() {
        float along = vAlong;
        float fragAng = atan(vDirXY.y, vDirXY.x);
        float helixA = 0.5 + 0.5 * sin(fragAng * 4.0 + along * (9.5 * uSwirl) - uTime * 9.5);
        float helixB = 0.5 + 0.5 * sin(fragAng * 7.0 - along * (6.2 * uSwirl) - uTime * 13.0);
        float ribbon = pow(helixA, 2.2) * 0.72 + pow(helixB, 2.8) * 0.45;
        float env = smoothstep(0.0, 0.08, along) * pow(max(1.0 - along, 0.0), 1.55);
        float rim = exp(-along * 7.0) * 0.75;

        vec3 col = mix(uColorOuter, uColorMid, clamp(ribbon, 0.0, 1.0));
        col = mix(col, uColorCore, clamp(rim * 0.9 + pow(ribbon, 2.0) * 0.4, 0.0, 1.0));
        if (uRainbowMix > 0.005) {
          col = mix(col, prismaticSpectrum(fract(along + fragAng * 0.1591549 - uTime * 2.0)), uRainbowMix);
        }
        float alpha = clamp((env * (0.28 + ribbon * 0.65) + rim * 0.5) * uIntensity * 0.58, 0.0, 0.82);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * 1.05, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createShockRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorMid: { value: new THREE.Color(0x38bdf8) },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 0 },
      uRainbowMix: { value: 0 },
      uHueShift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorMid;
      uniform vec3 uColorCore;
      uniform float uOpacity;
      uniform float uRainbowMix;
      uniform float uHueShift;
      varying vec2 vLocal;

      ${GLSL_NOISE_LIB}

      void main() {
        float r = length(vLocal);
        if (r > 1.0 || r < 0.22) discard;
        float ang = atan(vLocal.y, vLocal.x);
        float ripple = 0.82 + 0.18 * sin(ang * 10.0 - uTime * 11.0 + uHueShift * 6.283);
        float primary = exp(-pow((r - 0.68) / 0.10, 2.0));
        float innerEcho = exp(-pow((r - 0.44) / 0.06, 2.0)) * 0.45;
        float env = smoothstep(0.22, 0.42, r) * smoothstep(1.0, 0.8, r);
        float alpha = clamp((primary + innerEcho) * env * ripple * uOpacity, 0.0, 0.78);
        if (alpha < 0.008) discard;

        vec3 col = mix(uColorMid, uColorCore, clamp(primary * 0.52 + innerEcho * 0.6, 0.0, 1.0));
        if (uRainbowMix > 0.005) {
          vec3 rb = prismaticSpectrum(fract(uHueShift - uTime * 0.95 + sin(ang) * 0.06));
          col = mix(col, mix(rb, vec3(1.0), primary * 0.36), uRainbowMix);
        }
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createDamageFireMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xfff7ed) },
      uColorMid: { value: new THREE.Color(0xf97316) },
      uColorOuter: { value: new THREE.Color(0x991b1b) },
      uStrength: { value: 0 },
      uWindBend: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindBend;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = uv.y; // 0 at hull breach, 1 at flame tip
        // Stream hull fire backward along -Z as the fortress accelerates
        pos.z -= h * h * uWindBend;
        pos.x += sin(uTime * 11.0 + h * 6.0) * 0.08 * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorMid;
      uniform vec3 uColorOuter;
      uniform float uStrength;
      varying vec2 vUv;

      ${GLSL_NOISE_LIB}

      void main() {
        float h = vUv.y;
        float cx = (vUv.x - 0.5) * 2.0;
        // Taper upward into a sharp flickering flame tongue
        float width = mix(0.88, 0.06, pow(h, 0.78));
        float radial = 1.0 - smoothstep(0.0, width, abs(cx));
        if (radial < 0.01) discard;

        float n1 = noise2(vec2(vUv.x * 3.8 + 1.4, h * 4.2 - uTime * 6.4));
        float n2 = noise2(vec2(vUv.x * 7.6 - 2.1 + n1 * 0.7, h * 9.5 - uTime * 10.2));
        float fireNoise = n1 * 0.62 + n2 * 0.38;

        float shape = radial * (1.0 - h * 0.92) + (fireNoise - 0.45) * 0.58 * (1.0 - h * 0.45);
        float mask = smoothstep(0.18, 0.62, shape) * smoothstep(1.0, 0.72, h);
        if (mask < 0.01) discard;

        // Sooty dark outer tip -> deep crimson/accent -> bright mid flame -> white-hot base core
        vec3 soot = vec3(0.09, 0.06, 0.06);
        vec3 col = mix(soot, uColorOuter, smoothstep(0.88, 0.48, h));
        col = mix(col, uColorMid, smoothstep(0.68, 0.24, h) * smoothstep(0.22, 0.65, shape));
        col = mix(col, uColorCore, smoothstep(0.42, 0.04, h) * smoothstep(0.42, 0.78, radial));

        float alpha = clamp(mask * uStrength * (0.85 - h * 0.25), 0.0, 0.9);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.18, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

function createEmberPointsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / dist), 0.0, 28.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        if (vAlpha < 0.01) discard;
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        float glow = exp(-r * r * 5.2);
        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.92), glow * 0.55);
        gl_FragColor = vec4(col * 1.18, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// ---------------------------------------------------------------------------
// Factory: Builds a complete multi-layer FortressFireRig
// ---------------------------------------------------------------------------

interface NozzleRigItem {
  spec: FortressNozzleSpec;
  container: THREE.Group;
  plume: THREE.Mesh;
  core: THREE.Mesh;
  halo: THREE.Mesh;
  flare: THREE.Mesh;
  phase: number;
  baseRadiusX: number;
  baseRadiusY: number;
  baseLength: number;
}

interface ShockRingItem {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  stream: FortressShockStreamSpec;
  indexInStream: number;
}

interface EmberSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
}

const EMBER_COUNT = 56;

const _profCore = new THREE.Color();
const _profMid = new THREE.Color();
const _profOuter = new THREE.Color();
const _profEmber = new THREE.Color();
const _blendMid = new THREE.Color();
const _blendOuter = new THREE.Color();
const _blendCore = new THREE.Color();
const _emberCol = new THREE.Color();

export function createFortressFireRig(
  nozzles: ReadonlyArray<FortressNozzleSpec>,
  damageVents: ReadonlyArray<FortressDamageVentSpec>,
  shockStreams: ReadonlyArray<FortressShockStreamSpec>,
  initialDesign?: PlayerShipDesignConfig | null,
): FortressFireRig {
  const geos = getFireGeos();
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];

  const plumeMat = createPlumeShaderMaterial();
  const coreMat = createInnerCoreShaderMaterial();
  const haloMat = createHaloShaderMaterial();
  const nozzleGlowMat = createNozzleGlowMaterial();
  const damageFireMat = createDamageFireMaterial();
  const emberMat = createEmberPointsMaterial();
  materials.push(plumeMat, coreMat, haloMat, nozzleGlowMat, damageFireMat, emberMat);

  let ringSkirtMat: THREE.ShaderMaterial | null = null;
  const nozzleItems: NozzleRigItem[] = [];
  const ringSkirtMeshes: Array<{ mesh: THREE.Mesh; spec: FortressNozzleSpec }> = [];

  let sumZ = 0;
  let countZ = 0;

  for (let i = 0; i < nozzles.length; i++) {
    const spec = nozzles[i];
    if (!spec.minTier) {
      sumZ += spec.z;
      countZ += 1;
    }

    if (spec.kind === 'ring') {
      if (!ringSkirtMat) {
        ringSkirtMat = createRingSkirtMaterial();
        materials.push(ringSkirtMat);
      }
      const skirt = new THREE.Mesh(geos.ringSkirt, ringSkirtMat);
      skirt.position.set(spec.x, spec.y, spec.z);
      skirt.scale.set(spec.radiusX, spec.radiusY, spec.length);
      skirt.renderOrder = 8;
      group.add(skirt);
      ringSkirtMeshes.push({ mesh: skirt, spec });
      continue;
    }

    const container = new THREE.Group();
    container.position.set(spec.x, spec.y, spec.z);

    const halo = new THREE.Mesh(geos.plumeLathe, haloMat);
    halo.renderOrder = 6;
    const plume = new THREE.Mesh(geos.plumeLathe, plumeMat);
    plume.renderOrder = 7;
    const core = new THREE.Mesh(geos.plumeLathe, coreMat);
    core.renderOrder = 8;
    const flare = new THREE.Mesh(geos.flareQuad, nozzleGlowMat);
    flare.position.set(0, 0, -0.02);
    flare.renderOrder = 9;

    container.add(halo, plume, core, flare);
    if (spec.minTier && spec.minTier > 0) {
      container.visible = false;
    }
    group.add(container);

    nozzleItems.push({
      spec,
      container,
      plume,
      core,
      halo,
      flare,
      phase: i * 1.73,
      baseRadiusX: spec.radiusX,
      baseRadiusY: spec.radiusY,
      baseLength: spec.length,
    });
  }

  // Traveling Mach shockwave rings behind engine clusters
  const shockRings: ShockRingItem[] = [];
  for (let s = 0; s < shockStreams.length; s++) {
    const stream = shockStreams[s];
    for (let r = 0; r < stream.ringCount; r++) {
      const mat = createShockRingMaterial();
      materials.push(mat);
      const mesh = new THREE.Mesh(geos.shockRingQuad, mat);
      mesh.visible = false;
      mesh.renderOrder = 9;
      group.add(mesh);
      shockRings.push({ mesh, mat, stream, indexInStream: r });
    }
  }

  // Crossed-quad hull damage fire vents (hidden at 0 cost until damaged or struck)
  const damageMeshes: Array<{ mesh: THREE.Mesh; spec: FortressDamageVentSpec; phase: number }> = [];
  for (let i = 0; i < damageVents.length; i++) {
    const spec = damageVents[i];
    const mesh = new THREE.Mesh(geos.damageFlameCross, damageFireMat);
    mesh.position.set(spec.x, spec.y, spec.z);
    mesh.rotation.set(spec.tiltX ?? 0, 0, spec.tiltZ ?? 0);
    mesh.scale.setScalar(spec.scale);
    mesh.visible = false;
    mesh.renderOrder = 8;
    group.add(mesh);
    damageMeshes.push({ mesh, spec, phase: i * 2.13 });
  }

  // Local-space blazing ember/cinder particle trail (shared geometry, zero per-frame allocations)
  const emberPositions = new Float32Array(EMBER_COUNT * 3);
  const emberColors = new Float32Array(EMBER_COUNT * 3);
  const emberSizes = new Float32Array(EMBER_COUNT);
  const emberAlphas = new Float32Array(EMBER_COUNT);
  const emberGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(emberPositions, 3);
  const colAttr = new THREE.BufferAttribute(emberColors, 3);
  const sizeAttr = new THREE.BufferAttribute(emberSizes, 1);
  const alphaAttr = new THREE.BufferAttribute(emberAlphas, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  emberGeo.setAttribute('position', posAttr);
  emberGeo.setAttribute('aColor', colAttr);
  emberGeo.setAttribute('aSize', sizeAttr);
  emberGeo.setAttribute('aAlpha', alphaAttr);

  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.renderOrder = 10;
  group.add(emberPoints);

  const embers: EmberSlot[] = Array.from({ length: EMBER_COUNT }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 99,
    life: 1,
    size: 0,
    r0: 1,
    g0: 1,
    b0: 1,
    r1: 1,
    g1: 0.4,
    b1: 0.1,
  }));
  let emberCursor = 0;
  let emberSpawnAccum = 0;

  // Dynamic flickering stern afterburner bounce light (illuminates metallic rear armor bells & fins)
  const avgAftZ = countZ > 0 ? sumZ / countZ : -2.8;
  const sternLight = new THREE.PointLight(0x38bdf8, 1.4, 15, 1.6);
  sternLight.position.set(0, 0.25, avgAftZ - 0.85);
  group.add(sternLight);

  let profile = resolveFortressFireProfile(initialDesign);
  const activeEmberColor = new THREE.Color(profile.emberHex);
  const activeMidColor = new THREE.Color(profile.midHex);

  const applyProfile = (design?: PlayerShipDesignConfig | null) => {
    profile = resolveFortressFireProfile(design);
    plumeMat.uniforms.uTurbulence.value = profile.turbulence;
    plumeMat.uniforms.uSwirl.value = profile.swirl;
    plumeMat.uniforms.uDiamondFreq.value = profile.diamondFreq;
    plumeMat.uniforms.uDiamondSharp.value = profile.diamondSharp;
    plumeMat.uniforms.uFlowSpeed.value = profile.flowSpeed;
    plumeMat.uniforms.uFlickerSpeed.value = profile.flickerSpeed;
    plumeMat.uniforms.uPulseAmp.value = profile.pulseAmp;
    plumeMat.uniforms.uLickSharpness.value = profile.lickSharpness;

    coreMat.uniforms.uDiamondFreq.value = profile.diamondFreq;
    coreMat.uniforms.uDiamondSharp.value = profile.diamondSharp;
    coreMat.uniforms.uFlickerSpeed.value = profile.flickerSpeed;

    haloMat.uniforms.uSwirl.value = profile.swirl;
    haloMat.uniforms.uFlowSpeed.value = profile.flowSpeed;
    nozzleGlowMat.uniforms.uFlickerSpeed.value = profile.flickerSpeed;

    if (ringSkirtMat) {
      ringSkirtMat.uniforms.uSwirl.value = profile.swirl;
    }

    damageFireMat.uniforms.uColorCore.value.setHex(profile.coreHex).lerp(_white, 0.35);
    damageFireMat.uniforms.uColorMid.value.setHex(profile.damageMidHex);
    damageFireMat.uniforms.uColorOuter.value.setHex(profile.damageOuterHex);
    activeEmberColor.setHex(profile.emberHex);
    activeMidColor.setHex(profile.midHex);
  };

  applyProfile(initialDesign);

  const spawnEmber = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    c0: THREE.Color,
    c1: THREE.Color,
  ) => {
    const e = embers[emberCursor];
    emberCursor = (emberCursor + 1) % EMBER_COUNT;
    e.x = x;
    e.y = y;
    e.z = z;
    e.vx = vx;
    e.vy = vy;
    e.vz = vz;
    e.age = 0;
    e.life = life;
    e.size = size;
    e.r0 = c0.r;
    e.g0 = c0.g;
    e.b0 = c0.b;
    e.r1 = c1.r;
    e.g1 = c1.g;
    e.b1 = c1.b;
  };

  const update = (p: FortressFireUpdateParams) => {
    group.visible = p.visible;
    if (!p.visible) {
      sternLight.intensity = 0;
      return;
    }
    const safeDt = Math.min(Math.max(p.dt, 0), 0.05);
    const throttle = p.isIdleHover
      ? 0.24
      : THREE.MathUtils.clamp(0.42 + p.speedFrac * 0.58 + (p.boosting ? 0.22 : 0), 0.24, 1.25);

    const tierLenTable = [0.88, 1.28, 1.68, 2.08, 2.52, 3.05];
    const tierLen = tierLenTable[Math.min(5, Math.max(0, p.tierIdx))];
    const flicker =
      Math.sin(p.time * 27.0 * profile.flickerSpeed) * 0.065 +
      Math.cos(p.time * 41.0 * profile.flickerSpeed) * 0.035;
    const styleKey = p.exhaustStyle ?? 'classic';
    const styleScaleLen =
      styleKey === 'crimson_neon_slit' ? 1.28
        : styleKey === 'ion_ribbon' ? 1.36
        : styleKey === 'solar_plasma' ? 1.16
        : styleKey === 'void_quantum' ? 1.24
        : styleKey === 'emerald_grid' ? 1.22
        : 1.0;
    const styleScaleWid =
      styleKey === 'crimson_neon_slit' ? 0.72
        : styleKey === 'ion_ribbon' ? 0.68
        : styleKey === 'solar_plasma' ? 1.12
        : styleKey === 'void_quantum' ? 0.96
        : styleKey === 'emerald_grid' ? 0.84
        : 1.0;

    const lenFactor =
      (p.isIdleHover
        ? 0.48 + Math.sin(p.time * 8.2 * profile.flickerSpeed) * 0.045
        : Math.max(0.45, tierLen * (0.48 + p.speedFrac * 0.68) + (p.boosting ? 0.28 : 0) + flicker)) *
      profile.lengthScale *
      styleScaleLen;
    const widthFactor =
      (p.isIdleHover
        ? 0.84
        : 0.96 + p.tierIdx * 0.045 + (p.boosting ? 0.12 : 0) + p.rainbowMix * 0.08) *
      profile.widthScale *
      styleScaleWid;
    const exhaustBri = THREE.MathUtils.clamp(p.exhaustBrightness ?? 1.0, 0.25, 2.0);
    const intensity =
      (p.isIdleHover
        ? 0.88
        : THREE.MathUtils.clamp(1.04 + p.speedFrac * 0.42 + p.tierIdx * 0.06 + (p.boosting ? 0.18 : 0), 0.88, 1.56)) *
      profile.intensityScale *
      exhaustBri;

    // Blend signature model palette with speed-tier tint (preserves themed identity while honoring tier ramp & 8x rainbow)
    _profCore.setHex(profile.coreHex);
    _profMid.setHex(profile.midHex);
    _profOuter.setHex(profile.outerHex);
    _profEmber.setHex(profile.emberHex);

    if (styleKey === 'crimson_neon_slit') {
      _profOuter.setHex(0xd90429);
      _profMid.setHex(0xff1e42);
      _profCore.setHex(0xff8fa3);
      _profEmber.setHex(0xff2b52);
    } else if (styleKey === 'ion_ribbon') {
      _profOuter.setHex(0x0284c7);
      _profMid.setHex(0x22d3ee);
      _profCore.setHex(0xecfeff);
      _profEmber.setHex(0x67e8f9);
    } else if (styleKey === 'solar_plasma') {
      _profOuter.setHex(0xc2410c);
      _profMid.setHex(0xf59e0b);
      _profCore.setHex(0xfef3c7);
      _profEmber.setHex(0xfb923c);
    } else if (styleKey === 'void_quantum') {
      _profOuter.setHex(0x6d28d9);
      _profMid.setHex(0xa855f7);
      _profCore.setHex(0xf3e8ff);
      _profEmber.setHex(0xc084fc);
    } else if (styleKey === 'emerald_grid') {
      _profOuter.setHex(0x047857);
      _profMid.setHex(0x10b981);
      _profCore.setHex(0xd1fae5);
      _profEmber.setHex(0x34d399);
    }

    const tintMix =
      styleKey !== 'classic' ? 0.12
      : p.isIdleHover ? profile.tierTintBlend * 0.35 : profile.tierTintBlend;
    _blendMid.copy(_profMid).lerp(p.tierOuterColor, tintMix);
    _blendOuter.copy(_profOuter).lerp(p.tierOuterColor, tintMix * 0.72);
    _blendCore.copy(_profCore).lerp(p.tierCoreColor, tintMix * 0.6);

    if (p.rainbowMix > 0.2) {
      activeMidColor.setHSL((p.time * 0.42) % 1.0, 0.94, 0.62);
      activeEmberColor.copy(activeMidColor).lerp(_white, 0.28);
    } else {
      activeMidColor.copy(_blendMid);
      activeEmberColor.copy(_profEmber).lerp(_blendMid, 0.35);
    }

    // Update shader uniforms
    plumeMat.uniforms.uTime.value = p.time;
    plumeMat.uniforms.uColorCore.value.copy(_blendCore);
    plumeMat.uniforms.uColorMid.value.copy(_blendMid);
    plumeMat.uniforms.uColorOuter.value.copy(_blendOuter);
    plumeMat.uniforms.uIntensity.value = intensity;
    plumeMat.uniforms.uThrottle.value = throttle;
    plumeMat.uniforms.uRainbowMix.value = p.rainbowMix;

    coreMat.uniforms.uTime.value = p.time;
    coreMat.uniforms.uColorCore.value.copy(_blendCore);
    coreMat.uniforms.uColorMid.value.copy(_blendMid);
    coreMat.uniforms.uIntensity.value = intensity;
    coreMat.uniforms.uThrottle.value = throttle;
    coreMat.uniforms.uRainbowMix.value = p.rainbowMix;

    haloMat.uniforms.uTime.value = p.time;
    haloMat.uniforms.uColorOuter.value.copy(_blendOuter);
    haloMat.uniforms.uColorMid.value.copy(_blendMid);
    haloMat.uniforms.uIntensity.value = intensity;
    haloMat.uniforms.uThrottle.value = throttle;
    haloMat.uniforms.uRainbowMix.value = p.rainbowMix;

    nozzleGlowMat.uniforms.uTime.value = p.time;
    nozzleGlowMat.uniforms.uColorCore.value.copy(_blendCore);
    nozzleGlowMat.uniforms.uColorMid.value.copy(activeMidColor);
    nozzleGlowMat.uniforms.uColorOuter.value.copy(p.rainbowMix > 0.2 ? activeMidColor : _blendOuter);
    nozzleGlowMat.uniforms.uIntensity.value = intensity * (p.isIdleHover ? 0.85 : 1.15);

    if (ringSkirtMat) {
      ringSkirtMat.uniforms.uTime.value = p.time;
      ringSkirtMat.uniforms.uColorCore.value.copy(_blendCore);
      ringSkirtMat.uniforms.uColorMid.value.copy(_blendMid);
      ringSkirtMat.uniforms.uColorOuter.value.copy(_blendOuter);
      ringSkirtMat.uniforms.uIntensity.value = intensity;
      ringSkirtMat.uniforms.uRainbowMix.value = p.rainbowMix;
      for (let i = 0; i < ringSkirtMeshes.length; i++) {
        const rm = ringSkirtMeshes[i];
        rm.mesh.scale.set(
          rm.spec.radiusX * (1.0 + throttle * 0.08),
          rm.spec.radiusY * (1.0 + throttle * 0.08),
          rm.spec.length * (0.65 + lenFactor * 0.58),
        );
      }
    }

    // Animate every multi-layer nozzle jet
    for (let i = 0; i < nozzleItems.length; i++) {
      const item = nozzleItems[i];
      const unlocked = !item.spec.minTier || p.visualTierIndex >= item.spec.minTier;
      item.container.visible = unlocked;
      if (!unlocked) continue;

      const jitter = 1.0 + Math.sin(p.time * 34.0 * profile.flickerSpeed + item.phase) * 0.045;
      const isRibbon = item.spec.kind === 'ribbon';
      const rx = item.baseRadiusX * (isRibbon ? 0.96 + throttle * 0.08 : widthFactor);
      const ry = item.baseRadiusY * (isRibbon ? 0.82 + throttle * 0.42 : widthFactor);
      const lz = item.baseLength * lenFactor * jitter;

      item.plume.scale.set(rx, ry, lz);
      item.core.scale.set(rx * 0.54, ry * 0.54, lz * 0.72);
      const hMul = profile.haloScale + p.rainbowMix * 0.14;
      item.halo.scale.set(rx * 1.38 * hMul, ry * 1.38 * hMul, lz * 1.18);

      const flarePulse = 0.92 + 0.12 * Math.sin(p.time * 29.0 * profile.flickerSpeed + item.phase);
      const flareScaleX = item.baseRadiusX * (isRibbon ? 1.55 : 2.35) * flarePulse;
      const flareScaleY = item.baseRadiusY * (isRibbon ? 2.4 : 2.35) * flarePulse;
      item.flare.scale.set(flareScaleX, flareScaleY, 1);
    }

    // Animate traveling Mach shockwave rings
    const travelRate = (1.55 + p.tierIdx * 0.48 + (p.boosting ? 0.65 : 0)) * profile.flowSpeed;
    const ringsActive = !p.isIdleHover && (p.speedFrac > 0.14 || p.boosting || p.tierIdx >= 1);
    for (let i = 0; i < shockRings.length; i++) {
      const sr = shockRings[i];
      if (!ringsActive) {
        sr.mesh.visible = false;
        continue;
      }
      sr.mesh.visible = true;
      const phase = (sr.indexInStream / Math.max(sr.stream.ringCount, 1) + p.time * travelRate) % 1.0;
      const fadeBell = Math.sin(phase * Math.PI);
      const dist = phase * sr.stream.travelLen * Math.max(0.75, lenFactor * 0.82);
      sr.mesh.position.set(sr.stream.x, sr.stream.y, sr.stream.z - dist);
      const grow = (0.85 + phase * (0.55 + p.rainbowMix * 0.25)) * (0.94 + 0.06 * Math.sin(p.time * 18.0 - i));
      sr.mesh.scale.set(sr.stream.scaleX * grow, sr.stream.scaleY * grow, 1);
      sr.mat.uniforms.uTime.value = p.time;
      sr.mat.uniforms.uColorMid.value.copy(_blendMid);
      sr.mat.uniforms.uColorCore.value.copy(_blendCore);
      sr.mat.uniforms.uOpacity.value = fadeBell * (0.34 + p.speedFrac * 0.36 + (p.boosting ? 0.16 : 0)) * profile.intensityScale;
      sr.mat.uniforms.uRainbowMix.value = p.rainbowMix;
      sr.mat.uniforms.uHueShift.value = (phase * 0.85 + i * 0.23) % 1.0;
    }

    // Animate hull-damage combustion fires (and brief flare burst on incoming hits)
    const dmgStrength = THREE.MathUtils.clamp(p.damage01 * 1.15 + p.hitFlash * 0.85, 0, 1);
    if (dmgStrength > 0.015) {
      damageFireMat.uniforms.uTime.value = p.time * profile.flickerSpeed;
      damageFireMat.uniforms.uStrength.value = dmgStrength;
      damageFireMat.uniforms.uWindBend.value = 0.2 + p.speedFrac * 0.85 + (p.boosting ? 0.35 : 0);
      for (let i = 0; i < damageMeshes.length; i++) {
        const dm = damageMeshes[i];
        const lit = p.damage01 >= dm.spec.threshold || (p.hitFlash > 0.25 && i < 2);
        dm.mesh.visible = lit;
        if (!lit) continue;
        const localFrac = THREE.MathUtils.clamp(
          (p.damage01 - dm.spec.threshold) / Math.max(0.25, 1.0 - dm.spec.threshold),
          0,
          1,
        );
        const sz = dm.spec.scale * (0.55 + localFrac * 0.65 + p.hitFlash * 0.38) *
          (0.9 + 0.12 * Math.sin(p.time * 17.0 + dm.phase));
        dm.mesh.scale.set(sz * 0.88, sz * 1.25, sz * 0.88);
      }
    } else {
      for (let i = 0; i < damageMeshes.length; i++) {
        damageMeshes[i].mesh.visible = false;
      }
    }

    // Spawn & advance local-space blazing embers/cinders
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    emberMat.uniforms.uPixelRatio.value = dpr;

    if (safeDt > 0 && nozzleItems.length > 0) {
      const rate = (p.isIdleHover ? 12 : 34 + p.speedFrac * 42 + (p.boosting ? 24 : 0)) * profile.emberRate;
      emberSpawnAccum += rate * safeDt;
      while (emberSpawnAccum >= 1) {
        emberSpawnAccum -= 1;
        // Pick an unlocked nozzle
        const pick = nozzleItems[Math.floor(Math.random() * nozzleItems.length)];
        if (!pick.container.visible) continue;
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * 0.65;
        const sx = pick.spec.x + Math.cos(ang) * pick.baseRadiusX * rad;
        const sy = pick.spec.y + Math.sin(ang) * pick.baseRadiusY * rad;
        const sz = pick.spec.z - Math.random() * 0.15;
        const jetSpeed = (p.isIdleHover ? 2.2 : 5.5 + p.speedFrac * 9.5 + p.tierIdx * 1.6) * profile.flowSpeed;
        const spread = (p.isIdleHover ? 0.45 : 0.95) * profile.turbulence;
        if (p.rainbowMix > 0.25) {
          _emberCol.setHSL((p.time * 0.85 + Math.random()) % 1.0, 0.96, 0.64);
        } else {
          _emberCol.copy(_blendOuter);
        }
        spawnEmber(
          sx,
          sy,
          sz,
          (Math.random() - 0.5) * spread + Math.cos(ang) * 0.35 * profile.swirl,
          (Math.random() - 0.5) * spread + Math.sin(ang) * 0.35 * profile.swirl,
          -jetSpeed * (0.75 + Math.random() * 0.5),
          (p.isIdleHover ? 0.34 : 0.42 + Math.random() * 0.34),
          (0.18 + Math.random() * 0.24) * pick.spec.weight * (p.boosting ? 1.25 : 1.0),
          activeEmberColor,
          _emberCol,
        );
      }

      // Bonus rising embers from burning hull damage vents
      if (dmgStrength > 0.12 && damageMeshes.length > 0 && Math.random() < dmgStrength * 0.85) {
        const dm = damageMeshes[Math.floor(Math.random() * damageMeshes.length)];
        if (dm.mesh.visible) {
          spawnEmber(
            dm.spec.x + (Math.random() - 0.5) * 0.18,
            dm.spec.y + 0.08,
            dm.spec.z + (Math.random() - 0.5) * 0.18,
            (Math.random() - 0.5) * 0.9,
            0.9 + Math.random() * 1.2,
            -(0.8 + p.speedFrac * 4.5),
            0.48 + Math.random() * 0.32,
            0.22 + Math.random() * 0.22,
            damageFireMat.uniforms.uColorCore.value as THREE.Color,
            damageFireMat.uniforms.uColorMid.value as THREE.Color,
          );
        }
      }
    }

    for (let i = 0; i < EMBER_COUNT; i++) {
      const e = embers[i];
      if (e.age >= e.life) {
        emberAlphas[i] = 0;
        continue;
      }
      e.age += safeDt;
      const t = e.age / e.life;
      if (t >= 1) {
        emberAlphas[i] = 0;
        continue;
      }
      e.x += e.vx * safeDt;
      e.y += e.vy * safeDt;
      e.z += e.vz * safeDt;
      emberPositions[i * 3] = e.x;
      emberPositions[i * 3 + 1] = e.y;
      emberPositions[i * 3 + 2] = e.z;
      emberColors[i * 3] = e.r0 + (e.r1 - e.r0) * t;
      emberColors[i * 3 + 1] = e.g0 + (e.g1 - e.g0) * t;
      emberColors[i * 3 + 2] = e.b0 + (e.b1 - e.b0) * t;
      emberSizes[i] = e.size * (1.0 - t * 0.65);
      emberAlphas[i] = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * (1.0 - t) * (1.0 - t);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;

    // Flickering dynamic stern bounce light on metallic rear armor
    if (p.allowDynamicLight) {
      const lightPulse = 0.88 + 0.12 * Math.sin(p.time * 24.0 * profile.flickerSpeed);
      sternLight.color.copy(activeMidColor);
      sternLight.intensity = (p.isIdleHover ? 1.15 : 1.95 + p.speedFrac * 1.65 + (p.boosting ? 0.9 : 0)) * lightPulse * profile.intensityScale;
      sternLight.position.set(0, 0.25, avgAftZ - (0.65 + lenFactor * 0.35));
    } else {
      sternLight.intensity = 0;
    }
  };

  const dispose = () => {
    emberGeo.dispose();
    materials.forEach((m) => m.dispose());
  };

  return {
    group,
    nozzles,
    activeEmberColor,
    activeMidColor,
    applyProfile,
    update,
    dispose,
  };
}
