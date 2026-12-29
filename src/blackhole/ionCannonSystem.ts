import * as THREE from 'three';

export type IonCannonGraphicsTier =
  | 'basic'
  | 'enhanced'
  | 'high'
  | 'ultra'
  | 'cinematic_realistic';

export interface IonCannonTierMeta {
  id: IonCannonGraphicsTier;
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  shortLabel: string;
  summary: string;
}

export const ION_CANNON_TIER_OPTIONS: readonly IonCannonTierMeta[] = [
  {
    id: 'basic',
    level: 1,
    label: 'BASIC',
    shortLabel: 'BASIC',
    summary: 'Lõi sáng xanh cyan gọn nhẹ, tối ưu FPS cho máy cấu hình yếu',
  },
  {
    id: 'enhanced',
    level: 2,
    label: 'ENHANCED',
    shortLabel: 'ENHANCED',
    summary: 'Tăng cường tụ nòng, vòng xoay, tia điện mảnh & sóng va chạm',
  },
  {
    id: 'high',
    level: 3,
    label: 'HIGH',
    shortLabel: 'HIGH',
    summary: 'Mặc định cân bằng: đa lớp 3D, ánh sáng hắt giáp tàu & dư âm',
  },
  {
    id: 'ultra',
    level: 4,
    label: 'ULTRA',
    shortLabel: 'ULTRA',
    summary: 'Xoắn ốc 3D, tia điện phân nhánh, méo không gian & tách hạt liên tục',
  },
  {
    id: 'cinematic_realistic',
    level: 5,
    label: 'CINEMATIC REALISTIC',
    shortLabel: 'CINEMATIC',
    summary: 'Điện ảnh siêu thực đa tầng, phản chiếu giáp tàu & dư âm kéo dài',
  },
] as const;

export const DEFAULT_ION_CANNON_GRAPHICS_TIER: IonCannonGraphicsTier = 'high';
const ION_STORAGE_KEY = 'cosmic_ion_cannon_graphics_tier_v1';

export function isValidIonCannonTier(val: unknown): val is IonCannonGraphicsTier {
  return (
    val === 'basic' ||
    val === 'enhanced' ||
    val === 'high' ||
    val === 'ultra' ||
    val === 'cinematic_realistic'
  );
}

export function loadIonCannonGraphicsTier(): IonCannonGraphicsTier {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(ION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  return DEFAULT_ION_CANNON_GRAPHICS_TIER;
}

export function saveIonCannonGraphicsTier(_tier: IonCannonGraphicsTier): void {
  // Unified clean-start policy: do not persist ion cannon graphics tier to localStorage.
}

export interface IonCannonPreset {
  tier: IonCannonGraphicsTier;
  level: 1 | 2 | 3 | 4 | 5;
  barrelGlowOpacity: number;
  barrelHaloOpacity: number;
  barrelRingCount: number;
  barrelArcCount: number;
  hullLightIntensity: number;
  hullLightDistance: number;
  coreThicknessScale: number;
  coreOpacity: number;
  innerMantleOpacity: number;
  outerSwirlOpacity: number;
  distortionOpacity: number;
  distortionStrength: number;
  helixCount: number;
  beamRingCount: number;
  beamArcCount: number;
  trailParticlesPerFrame: number;
  impactRings: number;
  impactArcCount: number;
  impactBloomScale: number;
  impactLightIntensity: number;
  afterglowDuration: number;
  fighterBoltScale: number;
  fighterMantleOpacity: number;
  fighterDistortionOpacity: number;
  fighterShowHelix: boolean;
  fighterTrailInterval: number;
  fighterTrailSparks: number;
}

export const ION_CANNON_PRESETS: Record<IonCannonGraphicsTier, IonCannonPreset> = {
  basic: {
    tier: 'basic',
    level: 1,
    barrelGlowOpacity: 0.42,
    barrelHaloOpacity: 0.22,
    barrelRingCount: 0,
    barrelArcCount: 0,
    hullLightIntensity: 0,
    hullLightDistance: 0,
    coreThicknessScale: 0.78,
    coreOpacity: 0.76,
    innerMantleOpacity: 0.36,
    outerSwirlOpacity: 0.0,
    distortionOpacity: 0.0,
    distortionStrength: 0.0,
    helixCount: 0,
    beamRingCount: 0,
    beamArcCount: 0,
    trailParticlesPerFrame: 3,
    impactRings: 0,
    impactArcCount: 0,
    impactBloomScale: 0.65,
    impactLightIntensity: 0,
    afterglowDuration: 0.0,
    fighterBoltScale: 0.84,
    fighterMantleOpacity: 0.0,
    fighterDistortionOpacity: 0.0,
    fighterShowHelix: false,
    fighterTrailInterval: 0.06,
    fighterTrailSparks: 1,
  },
  enhanced: {
    tier: 'enhanced',
    level: 2,
    barrelGlowOpacity: 0.62,
    barrelHaloOpacity: 0.36,
    barrelRingCount: 1,
    barrelArcCount: 4,
    hullLightIntensity: 0,
    hullLightDistance: 0,
    coreThicknessScale: 0.92,
    coreOpacity: 0.84,
    innerMantleOpacity: 0.64,
    outerSwirlOpacity: 0.36,
    distortionOpacity: 0.0,
    distortionStrength: 0.0,
    helixCount: 1,
    beamRingCount: 3,
    beamArcCount: 10,
    trailParticlesPerFrame: 7,
    impactRings: 1,
    impactArcCount: 6,
    impactBloomScale: 0.9,
    impactLightIntensity: 0,
    afterglowDuration: 0.3,
    fighterBoltScale: 0.96,
    fighterMantleOpacity: 0.52,
    fighterDistortionOpacity: 0.0,
    fighterShowHelix: false,
    fighterTrailInterval: 0.032,
    fighterTrailSparks: 1,
  },
  high: {
    tier: 'high',
    level: 3,
    barrelGlowOpacity: 0.78,
    barrelHaloOpacity: 0.52,
    barrelRingCount: 2,
    barrelArcCount: 8,
    hullLightIntensity: 1.55,
    hullLightDistance: 6.5,
    coreThicknessScale: 1.05,
    coreOpacity: 0.9,
    innerMantleOpacity: 0.86,
    outerSwirlOpacity: 0.68,
    distortionOpacity: 0.24,
    distortionStrength: 0.5,
    helixCount: 2,
    beamRingCount: 6,
    beamArcCount: 24,
    trailParticlesPerFrame: 13,
    impactRings: 1,
    impactArcCount: 12,
    impactBloomScale: 1.12,
    impactLightIntensity: 1.8,
    afterglowDuration: 0.5,
    fighterBoltScale: 1.08,
    fighterMantleOpacity: 0.78,
    fighterDistortionOpacity: 0.26,
    fighterShowHelix: false,
    fighterTrailInterval: 0.018,
    fighterTrailSparks: 2,
  },
  ultra: {
    tier: 'ultra',
    level: 4,
    barrelGlowOpacity: 0.92,
    barrelHaloOpacity: 0.68,
    barrelRingCount: 2,
    barrelArcCount: 12,
    hullLightIntensity: 2.6,
    hullLightDistance: 9.5,
    coreThicknessScale: 1.18,
    coreOpacity: 0.94,
    innerMantleOpacity: 0.94,
    outerSwirlOpacity: 0.84,
    distortionOpacity: 0.44,
    distortionStrength: 0.9,
    helixCount: 3,
    beamRingCount: 8,
    beamArcCount: 44,
    trailParticlesPerFrame: 20,
    impactRings: 2,
    impactArcCount: 18,
    impactBloomScale: 1.32,
    impactLightIntensity: 2.8,
    afterglowDuration: 0.74,
    fighterBoltScale: 1.24,
    fighterMantleOpacity: 0.9,
    fighterDistortionOpacity: 0.46,
    fighterShowHelix: true,
    fighterTrailInterval: 0.01,
    fighterTrailSparks: 3,
  },
  cinematic_realistic: {
    tier: 'cinematic_realistic',
    level: 5,
    barrelGlowOpacity: 1.0,
    barrelHaloOpacity: 0.86,
    barrelRingCount: 3,
    barrelArcCount: 16,
    hullLightIntensity: 3.6,
    hullLightDistance: 13.5,
    coreThicknessScale: 1.32,
    coreOpacity: 0.98,
    innerMantleOpacity: 1.0,
    outerSwirlOpacity: 0.96,
    distortionOpacity: 0.64,
    distortionStrength: 1.35,
    helixCount: 3,
    beamRingCount: 8,
    beamArcCount: 64,
    trailParticlesPerFrame: 28,
    impactRings: 2,
    impactArcCount: 24,
    impactBloomScale: 1.56,
    impactLightIntensity: 4.0,
    afterglowDuration: 0.96,
    fighterBoltScale: 1.4,
    fighterMantleOpacity: 1.0,
    fighterDistortionOpacity: 0.66,
    fighterShowHelix: true,
    fighterTrailInterval: 0.006,
    fighterTrailSparks: 4,
  },
};

/**
 * Runtime performance governor & camera-distance LOD scaler.
 * Never mutates the user's selected tier; only trims secondary particle/arc density during FPS dips or long distance.
 */
export class IonCannonPerfGovernor {
  private emaDt = 1 / 60;
  private fpsScale = 1.0;

  update(rawDt: number): void {
    const dt = THREE.MathUtils.clamp(rawDt, 0.001, 0.1);
    this.emaDt = this.emaDt * 0.9 + dt * 0.1;
    // Scale down smoothly if FPS drops below ~42 fps (emaDt > 0.024)
    const targetFpsScale =
      this.emaDt <= 0.022
        ? 1.0
        : THREE.MathUtils.clamp(1.0 - (this.emaDt - 0.022) / 0.028, 0.36, 1.0);
    this.fpsScale = THREE.MathUtils.damp(this.fpsScale, targetFpsScale, 4.0, dt);
  }

  getDetailScale(distanceToCam: number): number {
    const distScale =
      distanceToCam <= 60
        ? 1.0
        : THREE.MathUtils.clamp(1.0 - (distanceToCam - 60) / 240, 0.3, 1.0);
    return THREE.MathUtils.clamp(this.fpsScale * distScale, 0.28, 1.0);
  }
}

/**
 * Volumetric space-heat distortion & outer corona sheath shader.
 * Delivers authentic refractive ripple feel and atmospheric bloom natively without requiring screen-space post-processing.
 */
export function createIonDistortionSheathMaterial(
  tintHex = 0x38bdf8,
  edgeHex = 0xa855f7,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.45 },
      uDistortion: { value: 0.85 },
      uColorInner: { value: new THREE.Color(tintHex) },
      uColorEdge: { value: new THREE.Color(edgeHex) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uDistortion;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec3 p = position;
        float axialWave = sin(uv.y * 26.0 - uTime * 22.0) * cos(uv.x * 18.8495 + uTime * 11.0);
        p += normal * (axialWave * 0.045 * uDistortion);
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDistortion;
      uniform vec3 uColorInner;
      uniform vec3 uColorEdge;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 39.7);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float limb = smoothstep(0.02, 0.65, ndotv) * (1.0 - pow(clamp(ndotv, 0.0, 1.0), 2.4) * 0.45);
        float along = clamp(vUv.y, 0.0, 1.0);
        float axialFade = smoothstep(0.0, 0.06, along) * smoothstep(1.0, 0.62, along);

        float ang = vUv.x * 6.2831853;
        float n1 = noise2(vec2(cos(ang) * 2.2 + 2.0, along * 14.0 - uTime * 20.0));
        float n2 = noise2(vec2(sin(ang) * 3.1 - 1.5, along * 24.0 - uTime * 31.0));
        float shimmer = pow(clamp(n1 * 0.6 + n2 * 0.4, 0.0, 1.0), 1.6);
        float ripple = 0.55 + 0.45 * sin(along * 32.0 - uTime * 28.0 + n1 * 3.0 * uDistortion);

        vec3 col = mix(uColorInner, uColorEdge, clamp((1.0 - ndotv) * 0.72 + n2 * 0.35, 0.0, 1.0));
        col *= (0.78 + shimmer * 0.65 + ripple * 0.25);
        col = col / (1.0 + col * 0.42);

        float alpha = limb * axialFade * (0.28 + shimmer * 0.52 + ripple * 0.2) * uOpacity;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.75));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Lightweight swirling 3D plasma mantle shader shared across SpaceFighter wing ion bolts.
 */
export function createFighterIonMantleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.85 },
      uCoreColor: { value: new THREE.Color(0xe0fcff) },
      uPlasmaColor: { value: new THREE.Color(0x22d3ee) },
      uArcColor: { value: new THREE.Color(0x818cf8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uCoreColor;
      uniform vec3 uPlasmaColor;
      uniform vec3 uArcColor;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float along = clamp(vUv.y, 0.0, 1.0);
        float ang = vUv.x * 6.2831853;

        float spiralA = pow(0.5 + 0.5 * sin(ang * 2.0 + along * 14.0 - uTime * 28.0), 3.0);
        float spiralB = pow(0.5 + 0.5 * sin(ang * 3.0 - along * 10.0 - uTime * 22.0), 4.0);
        float tipLead = smoothstep(0.0, 0.25, along) * smoothstep(1.0, 0.78, along);
        float core = pow(clamp(ndotv, 0.0, 1.0), 1.85);

        vec3 col = mix(uPlasmaColor, uArcColor, spiralB * 0.65);
        col = mix(col, uCoreColor, clamp(core * 0.7 + spiralA * 0.4 + along * 0.35, 0.0, 1.0));
        col *= 0.92 + spiralA * 0.45 + spiralB * 0.3;
        col = col / (1.0 + col * 0.36);

        float alpha = tipLead * (core * 0.68 + (spiralA + spiralB) * 0.34) * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function pseudoHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Updates pre-allocated LineSegments around a barrel nozzle to create crackling plasma arcs (Zero GC).
 */
export function updateMuzzleArcGeometry(
  attr: THREE.BufferAttribute,
  maxSegments: number,
  activeSegments: number,
  radius: number,
  forwardLen: number,
  simTime: number,
  surge01: number,
): void {
  const arr = attr.array as Float32Array;
  const count = Math.min(maxSegments, activeSegments);
  const stepTick = Math.floor(simTime * (26.0 + surge01 * 28.0));

  for (let i = 0; i < maxSegments; i++) {
    const base = i * 6;
    if (i >= count) {
      arr[base] = 0;
      arr[base + 1] = 0;
      arr[base + 2] = 0;
      arr[base + 3] = 0;
      arr[base + 4] = 0;
      arr[base + 5] = 0;
      continue;
    }
    const seed = stepTick * 19.3 + i * 7.13;
    const a1 = pseudoHash(seed) * Math.PI * 2;
    const a2 = a1 + (pseudoHash(seed + 1.7) - 0.5) * 1.45;
    const r1 = radius * (0.45 + pseudoHash(seed + 2.3) * 0.72 * (1.0 + surge01 * 0.4));
    const r2 = radius * (0.2 + pseudoHash(seed + 3.9) * 0.65);
    const z1 = (pseudoHash(seed + 4.1) - 0.15) * forwardLen;
    const z2 = z1 + pseudoHash(seed + 5.7) * forwardLen * 0.95;

    arr[base] = Math.cos(a1) * r1;
    arr[base + 1] = Math.sin(a1) * r1;
    arr[base + 2] = z1;
    arr[base + 3] = Math.cos(a2) * r2;
    arr[base + 4] = Math.sin(a2) * r2;
    arr[base + 5] = z2;
  }
  attr.needsUpdate = true;
}

/**
 * Updates pre-allocated LineSegments along the Pilot Ion Beam (unit length z: 0..1)
 * with twisting electric filaments and branching offshoots in higher tiers (Zero GC).
 */
export function updateBeamArcGeometry(
  attr: THREE.BufferAttribute,
  maxSegments: number,
  activeSegments: number,
  simTime: number,
  enableBranches: boolean,
): void {
  const arr = attr.array as Float32Array;
  const count = Math.min(maxSegments, activeSegments);
  const stepTick = Math.floor(simTime * 28.0);

  for (let i = 0; i < maxSegments; i++) {
    const base = i * 6;
    if (i >= count) {
      arr[base] = 0;
      arr[base + 1] = 0;
      arr[base + 2] = 0;
      arr[base + 3] = 0;
      arr[base + 4] = 0;
      arr[base + 5] = 0;
      continue;
    }
    const isBranch = enableBranches && i % 3 === 2;
    const seed = stepTick * 31.7 + i * 11.41;
    const z0 = 0.015 + ((i * 0.6180339 + pseudoHash(seed) * 0.28) % 0.92);
    const segSpan = isBranch ? 0.025 + pseudoHash(seed + 1.2) * 0.04 : 0.045 + pseudoHash(seed + 1.2) * 0.075;
    const z1 = Math.min(0.985, z0 + segSpan);

    const ang0 = pseudoHash(seed + 2.4) * Math.PI * 2 + z0 * 14.0 - simTime * 9.0;
    const ang1 = ang0 + (pseudoHash(seed + 3.5) - 0.5) * (isBranch ? 1.8 : 0.95);
    const rad0 = 0.14 + pseudoHash(seed + 4.8) * 0.19;
    const rad1 = isBranch
      ? rad0 + 0.14 + pseudoHash(seed + 5.9) * 0.22
      : 0.14 + pseudoHash(seed + 5.9) * 0.21;

    arr[base] = Math.cos(ang0) * rad0;
    arr[base + 1] = Math.sin(ang0) * rad0;
    arr[base + 2] = z0;
    arr[base + 3] = Math.cos(ang1) * rad1;
    arr[base + 4] = Math.sin(ang1) * rad1;
    arr[base + 5] = z1;
  }
  attr.needsUpdate = true;
}

/**
 * Updates radial branching lightning arcs at an impact corona sphere (Zero GC).
 */
export function updateImpactArcGeometry(
  attr: THREE.BufferAttribute,
  maxSegments: number,
  activeSegments: number,
  simTime: number,
  radiusScale: number,
): void {
  const arr = attr.array as Float32Array;
  const count = Math.min(maxSegments, activeSegments);
  const stepTick = Math.floor(simTime * 24.0);

  for (let i = 0; i < maxSegments; i++) {
    const base = i * 6;
    if (i >= count) {
      arr[base] = 0;
      arr[base + 1] = 0;
      arr[base + 2] = 0;
      arr[base + 3] = 0;
      arr[base + 4] = 0;
      arr[base + 5] = 0;
      continue;
    }
    const seed = stepTick * 23.9 + i * 9.31;
    const theta = pseudoHash(seed) * Math.PI * 2;
    const phi = Math.acos(2 * pseudoHash(seed + 1.1) - 1);
    const dirX = Math.sin(phi) * Math.cos(theta);
    const dirY = Math.sin(phi) * Math.sin(theta);
    const dirZ = Math.cos(phi);

    const rStart = (0.18 + pseudoHash(seed + 2.2) * 0.35) * radiusScale;
    const rEnd = (0.68 + pseudoHash(seed + 3.3) * 0.72) * radiusScale;
    const jx = (pseudoHash(seed + 4.4) - 0.5) * 0.38 * radiusScale;
    const jy = (pseudoHash(seed + 5.5) - 0.5) * 0.38 * radiusScale;
    const jz = (pseudoHash(seed + 6.6) - 0.5) * 0.38 * radiusScale;

    arr[base] = dirX * rStart;
    arr[base + 1] = dirY * rStart;
    arr[base + 2] = dirZ * rStart;
    arr[base + 3] = dirX * rEnd + jx;
    arr[base + 4] = dirY * rEnd + jy;
    arr[base + 5] = dirZ * rEnd + jz;
  }
  attr.needsUpdate = true;
}

export interface PilotIonMuzzleRig {
  group: THREE.Group;
  coreOrb: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  haloRing: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  innerRing: THREE.Mesh;
  outerRing: THREE.Mesh;
  surgeRing: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  surgeMat: THREE.MeshBasicMaterial;
  arcLines: THREE.LineSegments;
  arcAttr: THREE.BufferAttribute;
  arcMat: THREE.LineBasicMaterial;
  hullLight: THREE.PointLight;
  dispose: () => void;
}

/**
 * Creates the pre-fire & discharge muzzle capacitor rig attached directly to the player ship node.
 */
export function createPilotIonMuzzleRig(
  parent: THREE.Object3D,
  lightHost?: THREE.Object3D,
): PilotIonMuzzleRig {
  const group = new THREE.Group();
  group.visible = false;
  group.renderOrder = 9;
  parent.add(group);
  const hullLightParent = lightHost ?? parent;

  const orbGeo = new THREE.SphereGeometry(0.22, 20, 16);
  const haloGeo = new THREE.RingGeometry(0.14, 0.62, 32);
  const innerRingGeo = new THREE.TorusGeometry(0.32, 0.022, 8, 32);
  const outerRingGeo = new THREE.TorusGeometry(0.46, 0.018, 8, 36);
  const surgeRingGeo = new THREE.TorusGeometry(0.56, 0.026, 8, 36);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe0fcff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const surgeMat = new THREE.MeshBasicMaterial({
    color: 0xc4b5fd,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coreOrb = new THREE.Mesh(orbGeo, coreMat);
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  const innerRing = new THREE.Mesh(innerRingGeo, ringMat);
  const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
  const surgeRing = new THREE.Mesh(surgeRingGeo, surgeMat);

  const MAX_MUZZLE_ARCS = 16;
  const arcBuf = new Float32Array(MAX_MUZZLE_ARCS * 6);
  const arcGeo = new THREE.BufferGeometry();
  const arcAttr = new THREE.BufferAttribute(arcBuf, 3);
  arcGeo.setAttribute('position', arcAttr);
  const arcMat = new THREE.LineBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcLines = new THREE.LineSegments(arcGeo, arcMat);
  arcLines.frustumCulled = false;

  const hullLight = new THREE.PointLight(0x38bdf8, 0, 8.0, 2.0);
  hullLight.castShadow = false;
  hullLight.position.set(0, 0.14, 0.08);
  hullLightParent.add(hullLight);

  group.add(coreOrb, haloRing, innerRing, outerRing, surgeRing, arcLines);

  return {
    group,
    coreOrb,
    coreMat,
    haloRing,
    haloMat,
    innerRing,
    outerRing,
    surgeRing,
    ringMat,
    surgeMat,
    arcLines,
    arcAttr,
    arcMat,
    hullLight,
    dispose: () => {
      parent.remove(group);
      hullLightParent.remove(hullLight);
      orbGeo.dispose();
      haloGeo.dispose();
      innerRingGeo.dispose();
      outerRingGeo.dispose();
      surgeRingGeo.dispose();
      arcGeo.dispose();
      coreMat.dispose();
      haloMat.dispose();
      ringMat.dispose();
      surgeMat.dispose();
      arcMat.dispose();
    },
  };
}

export interface IonAfterglowBurst {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  ringMeshA: THREE.Mesh;
  ringMeshB: THREE.Mesh;
  ringMatA: THREE.MeshBasicMaterial;
  ringMatB: THREE.MeshBasicMaterial;
  arcLines: THREE.LineSegments;
  arcAttr: THREE.BufferAttribute;
  arcMat: THREE.LineBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  ringCount: number;
  arcCount: number;
}

export interface IonAfterglowPool {
  spawn: (
    pos: THREE.Vector3,
    scale: number,
    preset: IonCannonPreset,
    detailScale: number,
  ) => void;
  update: (dt: number, simTime: number) => void;
  clear: () => void;
  dispose: () => void;
}

/**
 * Pre-allocated pool for post-impact residual ionization afterglow, expanding shockwaves & radial arcs.
 * Guaranteed cleanup when age >= maxAge (Zero GC, zero memory leaks).
 */
export function createIonAfterglowPool(
  scene: THREE.Scene,
  poolSize = 10,
): IonAfterglowPool {
  const sharedSphereGeo = new THREE.SphereGeometry(0.45, 16, 14);
  const sharedRingGeo = new THREE.RingGeometry(0.55, 0.96, 32);
  const MAX_ARCS = 24;

  const items: IonAfterglowBurst[] = [];
  for (let i = 0; i < poolSize; i++) {
    const group = new THREE.Group();
    group.visible = false;
    group.renderOrder = 9;
    scene.add(group);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMatA = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const coreMesh = new THREE.Mesh(sharedSphereGeo, coreMat);
    const ringMeshA = new THREE.Mesh(sharedRingGeo, ringMatA);
    const ringMeshB = new THREE.Mesh(sharedRingGeo, ringMatB);
    ringMeshB.rotation.x = Math.PI * 0.5;

    const arcGeo = new THREE.BufferGeometry();
    const arcAttr = new THREE.BufferAttribute(new Float32Array(MAX_ARCS * 6), 3);
    arcGeo.setAttribute('position', arcAttr);
    const arcMat = new THREE.LineBasicMaterial({
      color: 0xe0fcff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arcLines = new THREE.LineSegments(arcGeo, arcMat);
    arcLines.frustumCulled = false;

    group.add(coreMesh, ringMeshA, ringMeshB, arcLines);

    items.push({
      group,
      coreMesh,
      coreMat,
      ringMeshA,
      ringMeshB,
      ringMatA,
      ringMatB,
      arcLines,
      arcAttr,
      arcMat,
      active: false,
      age: 0,
      maxAge: 0.6,
      baseScale: 1.0,
      ringCount: 1,
      arcCount: 0,
    });
  }

  let cursor = 0;

  function spawn(
    pos: THREE.Vector3,
    scale: number,
    preset: IonCannonPreset,
    detailScale: number,
  ): void {
    if (preset.afterglowDuration <= 0.02 && preset.impactRings === 0) return;

    const slot = items[cursor];
    cursor = (cursor + 1) % poolSize;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = Math.max(0.24, preset.afterglowDuration * (0.75 + detailScale * 0.25));
    slot.baseScale = Math.max(0.35, scale * preset.impactBloomScale);
    slot.ringCount = preset.impactRings;
    slot.arcCount = Math.round(preset.impactArcCount * detailScale);

    slot.group.position.copy(pos);
    slot.group.rotation.set(Math.random() * 1.2, Math.random() * 1.2, Math.random() * 1.2);
    slot.group.scale.setScalar(slot.baseScale);
    slot.group.visible = true;

    slot.ringMeshA.visible = slot.ringCount >= 1;
    slot.ringMeshB.visible = slot.ringCount >= 2;
    slot.arcLines.visible = slot.arcCount > 0;
  }

  function update(dt: number, simTime: number): void {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.active) continue;
      it.age += dt;
      if (it.age >= it.maxAge) {
        it.active = false;
        it.group.visible = false;
        continue;
      }
      const t = it.age / it.maxAge;
      const easeOut = 1.0 - Math.pow(1.0 - t, 2.6);
      const fade = Math.pow(Math.max(0, 1.0 - t), 1.45);

      it.coreMesh.scale.setScalar(0.55 + easeOut * 1.15);
      it.coreMat.opacity = fade * 0.56;

      if (it.ringMeshA.visible) {
        it.ringMeshA.scale.setScalar(0.5 + easeOut * 2.15);
        it.ringMeshA.rotation.z += dt * 3.8;
        it.ringMatA.opacity = fade * 0.72;
      }
      if (it.ringMeshB.visible) {
        it.ringMeshB.scale.setScalar(0.4 + easeOut * 2.85);
        it.ringMeshB.rotation.z -= dt * 4.4;
        it.ringMatB.opacity = fade * 0.54;
      }
      if (it.arcLines.visible) {
        updateImpactArcGeometry(it.arcAttr, MAX_ARCS, it.arcCount, simTime + i * 0.37, 0.8 + easeOut * 0.8);
        it.arcMat.opacity = fade * 0.82;
      }
    }
  }

  function clear(): void {
    for (let i = 0; i < items.length; i++) {
      items[i].active = false;
      items[i].group.visible = false;
    }
  }

  function dispose(): void {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      scene.remove(it.group);
      it.coreMat.dispose();
      it.ringMatA.dispose();
      it.ringMatB.dispose();
      it.arcLines.geometry.dispose();
      it.arcMat.dispose();
    }
    sharedSphereGeo.dispose();
    sharedRingGeo.dispose();
  }

  return { spawn, update, clear, dispose };
}
