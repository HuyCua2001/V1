import * as THREE from 'three';
import { createGasTidalSiphonMaterial } from './shaders';
import {
  DEFAULT_PLANET_EXPLOSION_CONFIG,
  type PlanetExplosionConfig,
  type PlanetExplosionRuntimeStatus,
} from './types';

const MAX_FRAGMENTS = 2200;
const MAX_PLASMA_PARTICLES = 4200;
const MAX_VOLUMETRIC_CLOUDS = 1800;
const MAX_GAS_SIPHONS = 8;

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _tanDir = new THREE.Vector3();
const _unitY = new THREE.Vector3(0, 1, 0);
const _unitZ = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _colHot = new THREE.Color('#fff7d6');
const _colPlasma = new THREE.Color('#ff7a29');
const _colBlue = new THREE.Color('#38bdf8');
const _colRed = new THREE.Color('#8c1d0a');
const _colCool = new THREE.Color('#272220');
const _colCustom = new THREE.Color();

export interface ExplosionTargetRef {
  id: string;
  label: string;
  radius: number;
  mass: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  group: THREE.Group;
  visible: boolean;
  baseScale?: number;
  isGasGiant?: boolean;
  gasColorHex?: number;
  baseVisualGroup?: THREE.Object3D;
}

export interface ExtraBlackHoleGravityRef {
  pos: THREE.Vector3;
  gravityMass: number;
  horizonR: number;
}

interface FragmentParticle {
  active: boolean;
  tier: 0 | 1 | 2; // 0 = giant crust slab, 1 = medium boulder, 2 = fine shrapnel
  age: number;
  maxAge: number;
  baseScale: number;
  temp: number; // 1 = white-hot, 0 = cooled rock
  metalnessTint: number;
  hasCustomColor: boolean;
  customColor: THREE.Color;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  accreted: boolean;
}

interface PlasmaParticle {
  active: boolean;
  age: number;
  maxAge: number;
  baseSize: number;
  swirlSign: number;
  kind: 0 | 1 | 2; // 0 = explosion plasma/fire, 1 = tidal spaghettification stream, 2 = volumetric dust
  hasCustomColor: boolean;
  customColor: THREE.Color;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  seed: number;
}

function createSculptedFragmentGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const n =
      0.78 +
      0.22 * Math.sin(x * 4.3 + y * 2.9) +
      0.16 * Math.cos(z * 5.1 - x * 3.7);
    posAttr.setXYZ(i, x * n * 1.12, y * n * 0.72, z * n * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFractureShellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 1.3 },
      uTempNorm: { value: 0.45 },
      uPlasmaColor: { value: new THREE.Color('#ff7a29') },
      uGlow: { value: 1.25 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;
      varying vec3 vObjPos;
      varying vec3 vNormalDir;
      varying float vCrackVal;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vNormalDir = normalize(normalMatrix * normal);
        vec3 nPos = normalize(position);
        float tectonic = abs(noise3(nPos * 5.4) - 0.5) * 2.0;
        float fineCrack = abs(noise3(nPos * 12.5 + 1.7) - 0.5) * 2.0;
        float ridge = 1.0 - smoothstep(0.0, 0.24 + uProgress * 0.22, min(tectonic, fineCrack * 1.25));
        vCrackVal = ridge;

        // Crust plate uplifting & seismic vibration during Stage 1
        float plateLift = (1.0 - ridge) * uProgress * 0.16 * uIntensity;
        float tremor = sin(uTime * 34.0 + nPos.x * 18.0 + nPos.y * 14.0) * 0.028 * uProgress * uIntensity;
        vec3 displaced = position + normal * (plateLift + tremor);
        vObjPos = nPos;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;
      uniform float uTempNorm;
      uniform vec3 uPlasmaColor;
      uniform float uGlow;

      varying vec3 vObjPos;
      varying vec3 vNormalDir;
      varying float vCrackVal;

      void main() {
        float pulse = 0.78 + 0.22 * sin(uTime * 7.5 + vObjPos.x * 11.0 - vObjPos.y * 9.0);
        float crackMask = smoothstep(0.18 - uProgress * 0.15, 0.85, vCrackVal) * smoothstep(0.02, 0.25, uProgress);
        float limb = pow(max(0.0, 1.0 - abs(vNormalDir.z)), 2.2);

        vec3 deepMagma = mix(vec3(0.58, 0.06, 0.02), uPlasmaColor, 0.45);
        vec3 hotCore = mix(vec3(1.0, 0.88, 0.56), vec3(0.45, 0.86, 1.0), clamp(uTempNorm * 0.65, 0.0, 1.0));
        vec3 crackColor = mix(deepMagma, hotCore, clamp(crackMask * (0.45 + uProgress * 0.75) * pulse, 0.0, 1.0));

        // Subtle atmospheric plasma swirl along the horizon rim
        vec3 atmoColor = mix(uPlasmaColor, vec3(0.4, 0.75, 1.0), uTempNorm * 0.5);
        vec3 finalRgb = crackColor * (1.4 + uGlow * 1.15) * crackMask + atmoColor * limb * uProgress * 0.85;
        float alpha = clamp(crackMask * (0.65 + uProgress * 0.35) + limb * uProgress * 0.48, 0.0, 0.96);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

function createAtmoSwirlMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPlasmaColor: { value: new THREE.Color('#ff7a29') },
      uGlow: { value: 1.2 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      varying vec3 vLocal;
      varying vec3 vViewNorm;
      void main() {
        vLocal = normalize(position);
        vViewNorm = normalize(normalMatrix * normal);
        float swirl = sin(vLocal.y * 9.0 + uTime * 3.8 + atan(vLocal.z, vLocal.x) * 3.0) * 0.045 * uProgress;
        vec3 displaced = position * (1.0 + 0.08 * uProgress + swirl);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uPlasmaColor;
      uniform float uGlow;
      varying vec3 vLocal;
      varying vec3 vViewNorm;
      void main() {
        float ang = atan(vLocal.z, vLocal.x);
        float band = 0.5 + 0.5 * sin(ang * 4.0 - uTime * 3.2 + vLocal.y * 7.5);
        float band2 = 0.5 + 0.5 * cos(ang * 7.0 + uTime * 2.4 - vLocal.y * 11.0);
        float rim = pow(max(0.0, 1.0 - abs(vViewNorm.z)), 1.9);
        float alpha = rim * (0.28 + 0.72 * band * band2) * smoothstep(0.04, 0.45, uProgress) * 0.72;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(0.95, 0.42, 0.14), uPlasmaColor, 0.55) * (0.8 + uGlow * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createCoreBlastMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uCoreColor: { value: new THREE.Color('#fff6d6') },
      uPlasmaColor: { value: new THREE.Color('#ff7a29') },
      uTempColor: { value: new THREE.Color('#38bdf8') },
      uGlow: { value: 1.25 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      varying vec3 vObjPos;
      varying vec3 vNorm;
      varying float vDisp;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.07 + vec3(1.7, -2.3, 1.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 nPos = normalize(position);
        float flow = fbm3(nPos * 2.6 - vec3(0.0, uTime * 0.95, 0.0) + nPos * (uProgress * 1.4));
        float billow = fbm3(nPos * 5.2 + vec3(uTime * 0.65, -uTime * 0.55, uTime * 0.4));
        float disp = (flow * 0.65 + billow * 0.35 - 0.48) * (0.22 + uProgress * 0.38);
        vDisp = clamp(flow * 0.65 + billow * 0.35, 0.0, 1.0);
        vObjPos = nPos;
        vNorm = normalize(normalMatrix * normal);
        vec3 p = position * (1.0 + disp);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uCoreColor;
      uniform vec3 uPlasmaColor;
      uniform vec3 uTempColor;
      uniform float uGlow;
      varying vec3 vObjPos;
      varying vec3 vNorm;
      varying float vDisp;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm4(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.04 + vec3(-1.3, 2.1, 0.9);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float ndotv = max(0.0, abs(vNorm.z));
        // Domain-warped convective plasma cells with swirling filaments
        vec3 p = vObjPos * (2.6 + uProgress * 1.4) + vec3(0.0, -uTime * 0.65, uTime * 0.35);
        float q = fbm4(p);
        vec3 warp = p + vec3(q * 1.75 - 0.85, -q * 1.35 + 0.45, q * 1.15);
        float cells = fbm4(warp + vec3(uTime * 0.42, uTime * 0.38, -uTime * 0.3));
        float veins = smoothstep(0.28, 0.78, cells * 0.78 + vDisp * 0.38);

        // Seamless edge feathering & organic break-up as the fireball expands and cools
        float softEdge = smoothstep(0.0, 0.58, ndotv);
        float dissolveEdge = smoothstep(uProgress * 1.08 - 0.14, uProgress * 1.08 + 0.24, cells * 0.82 + ndotv * 0.42);
        float lifeFade = pow(max(0.0, 1.0 - uProgress), 1.08);

        // Thermal gradient: incandescent white-hot interior -> plasma tint -> cooling deep ember veins
        float heat = clamp(veins * (1.18 - uProgress * 0.78) * (0.48 + ndotv * 0.72), 0.0, 1.0);
        vec3 deepEmber = vec3(0.22, 0.035, 0.01);
        vec3 midPlasma = mix(uPlasmaColor, uTempColor, (1.0 - veins) * 0.22);
        vec3 col = mix(deepEmber, midPlasma, smoothstep(0.06, 0.52, heat));
        col = mix(col, uCoreColor, smoothstep(0.58, 0.96, heat));

        // Hot filament crest highlight for crisp energy continuity with shockwave
        float crest = pow(max(0.0, veins), 3.0) * (1.0 - uProgress * 0.65);
        col += mix(uPlasmaColor, uCoreColor, 0.55) * crest * 0.65;

        float alpha = clamp(softEdge * dissolveEdge * lifeFade * (0.55 + veins * 0.58), 0.0, 0.95);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (0.95 + uGlow * 0.72), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

function createVolumetricHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPlasmaColor: { value: new THREE.Color('#ff8a36') },
      uGlow: { value: 1.2 },
      uOpacityScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObjPos;
      varying vec3 vViewNorm;
      void main() {
        vObjPos = normalize(position);
        vViewNorm = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uPlasmaColor;
      uniform float uGlow;
      uniform float uOpacityScale;
      varying vec3 vObjPos;
      varying vec3 vViewNorm;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.12 + vec3(1.9, -1.4, 2.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Pure zero-alpha at the outer silhouette so no round sphere edge is ever visible
        float facing = max(0.0, abs(vViewNorm.z));
        float softRadial = pow(facing, 2.35);

        // Domain-warped volumetric billows expanding and dispersing outward
        vec3 p = vObjPos * (3.1 + uProgress * 1.9) + vec3(uTime * 0.32, -uTime * 0.48, uTime * 0.24);
        float w = fbm3(p);
        float wisps = fbm3(p * 1.65 + vec3(w * 1.6 - 0.8, -w * 1.2 + 0.5, w * 0.9));

        // Subtle radial light-ray scattering breaking up the outer orange mist
        float rayMod = 0.62 + 0.38 * smoothstep(0.28, 0.78, wisps);
        // Trailing orange rim erosion: edge opens progressively into feathery wisps as uProgress grows
        float rimBreakup = smoothstep(0.18 + uProgress * 0.52, 0.88 + uProgress * 0.22, wisps + facing * 0.58);
        float innerCoreBoost = pow(facing, 4.2) * (1.0 - uProgress * 0.85);
        float lifeFade = pow(max(0.0, 1.0 - uProgress), 1.35);

        vec3 emberOuter = mix(vec3(0.42, 0.075, 0.015), uPlasmaColor, 0.55);
        vec3 warmScatter = mix(uPlasmaColor, vec3(1.0, 0.86, 0.58), smoothstep(0.35, 0.92, wisps * facing));
        vec3 col = mix(emberOuter, warmScatter, clamp(facing * 0.85 + wisps * 0.45, 0.0, 1.0));
        col += vec3(1.0, 0.92, 0.72) * innerCoreBoost * 0.55;

        float alpha = softRadial * rimBreakup * rayMod * lifeFade * (0.48 * uOpacityScale);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col * (0.85 + uGlow * 0.48), clamp(alpha, 0.0, 0.78));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

function createPlasmaPointMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: 1.0 },
      uGlow: { value: 1.2 },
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
        gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(-mvPos.z, 0.8)), 1.5, 96.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float r2 = dot(uv, uv) * 4.0;
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 2.6) * (1.0 - smoothstep(0.55, 1.0, r2));
        gl_FragColor = vec4(vColor * (0.85 + uGlow * 0.48), soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function createVolumetricDustMaterial(): THREE.ShaderMaterial {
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
        gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPos.z, 1.0)), 2.0, 180.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float n = noise2(uv * 5.6 + vColor.rg * 7.3) * 0.65 + noise2(uv * 11.2 - vColor.bg * 5.1) * 0.35;
        float soft = pow(max(0.0, 1.0 - d), 2.15);
        float wisp = smoothstep(0.18, 0.92, n + soft * 0.62);
        gl_FragColor = vec4(vColor * (0.85 + 0.3 * n), soft * wisp * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export interface PlanetExplosionSystem {
  syncConfig: (
    cfg: PlanetExplosionConfig,
    postFx?: { particleDensity: number; debrisDetail: number; volumetricLightingEnabled: boolean; particleLodEnabled: boolean },
  ) => void;
  triggerExplosionSequence: (
    target: ExplosionTargetRef,
    cfg: PlanetExplosionConfig,
    startStage?: 1 | 2 | 3 | 4,
  ) => void;
  jumpToStage: (target: ExplosionTargetRef, cfg: PlanetExplosionConfig, stage: 1 | 2 | 3 | 4) => void;
  restoreExplosionTarget: () => string | null;
  emitPlanetDestructionExplosion: (
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    radius: number,
    colorHex?: number,
    intensityScale?: number,
    debrisSizeScale?: number,
  ) => void;
  emitPlanetImpactSpall: (
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    radius: number,
    colorHex?: number,
    powerScale?: number,
  ) => void;
  update: (
    dt: number,
    simElapsed: number,
    cfg: PlanetExplosionConfig,
    postFx: { particleDensity: number; debrisDetail: number; volumetricLightingEnabled: boolean; particleLodEnabled: boolean },
    bh1Pos: THREE.Vector3,
    bh1GravityMass: number,
    bh1HorizonR: number,
    bh2Active: boolean,
    bh2Pos: THREE.Vector3,
    bh2GravityMass: number,
    bh2HorizonR: number,
    camera: THREE.PerspectiveCamera,
    targetBodyLookup: (id: string) => ExplosionTargetRef | null,
    onHidePlanetBody: (id: string) => void,
    onRestorePlanetBody: (id: string) => void,
    allBodies?: ExplosionTargetRef[],
    extraBhs?: ExtraBlackHoleGravityRef[],
  ) => {
    status: PlanetExplosionRuntimeStatus;
    blastWorldPos: THREE.Vector3 | null;
    blastPulseStrength: number;
    shockwaveProgress: number;
    shockwaveWorldRadius: number;
  };
  getTrackedDebrisWorldPos: (out: THREE.Vector3) => boolean;
  setPixelRatio: (pr: number) => void;
  prewarm: (
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    targetScene: THREE.Scene,
  ) => void;
  dispose: () => void;
}

export function createPlanetExplosionSystem(scene: THREE.Scene): PlanetExplosionSystem {
  const rootGroup = new THREE.Group();
  rootGroup.renderOrder = 8;
  scene.add(rootGroup);

  // Stage 1 Overlay Shells (attached dynamically around target world pos)
  const fractureGeo = new THREE.SphereGeometry(1.022, 44, 44);
  const fractureMat = createFractureShellMaterial();
  const fractureMesh = new THREE.Mesh(fractureGeo, fractureMat);
  fractureMesh.visible = false;
  fractureMesh.renderOrder = 7;
  rootGroup.add(fractureMesh);

  const atmoSwirlGeo = new THREE.SphereGeometry(1.075, 36, 36);
  const atmoSwirlMat = createAtmoSwirlMaterial();
  const atmoSwirlMesh = new THREE.Mesh(atmoSwirlGeo, atmoSwirlMat);
  atmoSwirlMesh.visible = false;
  atmoSwirlMesh.renderOrder = 8;
  rootGroup.add(atmoSwirlMesh);

  // Stage 2 Core Blast + Volumetric Light Halo + Dual Shockwave Rings
  const coreBlastGeo = new THREE.SphereGeometry(1.0, 40, 40);
  const coreBlastMat = createCoreBlastMaterial();
  const coreBlastMesh = new THREE.Mesh(coreBlastGeo, coreBlastMat);
  coreBlastMesh.visible = false;
  coreBlastMesh.renderOrder = 9;
  rootGroup.add(coreBlastMesh);

  const volumetricHaloGeo = new THREE.SphereGeometry(1.0, 38, 38);
  const volumetricHaloMat = createVolumetricHaloMaterial();
  const volumetricHaloMesh = new THREE.Mesh(volumetricHaloGeo, volumetricHaloMat);
  volumetricHaloMesh.visible = false;
  volumetricHaloMesh.renderOrder = 7;
  rootGroup.add(volumetricHaloMesh);

  const shockRingGeo = new THREE.RingGeometry(0.76, 1.0, 72);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffcf7d,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRingMesh.visible = false;
  shockRingMesh.renderOrder = 9;
  rootGroup.add(shockRingMesh);

  const shockRing2Mesh = new THREE.Mesh(shockRingGeo, shockRingMat.clone());
  shockRing2Mesh.visible = false;
  shockRing2Mesh.renderOrder = 9;
  rootGroup.add(shockRing2Mesh);

  // Dynamic Explosion Point Light for realistic lighting on surrounding planets & metallic fragments
  const blastLight = new THREE.PointLight(0xff8c3b, 0, 145, 1.6);
  rootGroup.add(blastLight);

  // GPU Instanced 3-tier geological/molten fragments
  const fragGeo = createSculptedFragmentGeometry();
  const fragMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.56,
    emissive: new THREE.Color('#ff4d12'),
    emissiveIntensity: 0.9,
  });
  const fragMesh = new THREE.InstancedMesh(fragGeo, fragMat, MAX_FRAGMENTS);
  fragMesh.frustumCulled = false;
  fragMesh.castShadow = false;
  fragMesh.receiveShadow = false;
  fragMesh.renderOrder = 7;
  fragMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FRAGMENTS * 3), 3);
  rootGroup.add(fragMesh);

  const fragments: FragmentParticle[] = [];
  for (let i = 0; i < MAX_FRAGMENTS; i++) {
    fragments.push({
      active: false,
      tier: 1,
      age: 0,
      maxAge: 16,
      baseScale: 0.1,
      temp: 1,
      metalnessTint: Math.random(),
      hasCustomColor: false,
      customColor: new THREE.Color('#ff7a29'),
      pos: new THREE.Vector3(0, 9999, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
      accreted: false,
    });
    _scale.setScalar(0.0001);
    _mat4.compose(fragments[i].pos, _quat, _scale);
    fragMesh.setMatrixAt(i, _mat4);
    fragMesh.setColorAt(i, _colCool);
  }
  fragMesh.instanceMatrix.needsUpdate = true;
  if (fragMesh.instanceColor) fragMesh.instanceColor.needsUpdate = true;

  // Swirling Plasma & Tidal Stream Particle System
  const plasmaPositions = new Float32Array(MAX_PLASMA_PARTICLES * 3);
  const plasmaColors = new Float32Array(MAX_PLASMA_PARTICLES * 3);
  const plasmaSizes = new Float32Array(MAX_PLASMA_PARTICLES);
  const plasmaAlphas = new Float32Array(MAX_PLASMA_PARTICLES);
  const plasmaGeo = new THREE.BufferGeometry();
  plasmaGeo.setAttribute('position', new THREE.BufferAttribute(plasmaPositions, 3));
  plasmaGeo.setAttribute('aColor', new THREE.BufferAttribute(plasmaColors, 3));
  plasmaGeo.setAttribute('aSize', new THREE.BufferAttribute(plasmaSizes, 1));
  plasmaGeo.setAttribute('aAlpha', new THREE.BufferAttribute(plasmaAlphas, 1));
  const plasmaMat = createPlasmaPointMaterial();
  const plasmaPoints = new THREE.Points(plasmaGeo, plasmaMat);
  plasmaPoints.frustumCulled = false;
  plasmaPoints.renderOrder = 8;
  rootGroup.add(plasmaPoints);

  const plasmaPool: PlasmaParticle[] = [];
  for (let i = 0; i < MAX_PLASMA_PARTICLES; i++) {
    plasmaPool.push({
      active: false,
      age: 0,
      maxAge: 6,
      baseSize: 0.4,
      swirlSign: Math.random() > 0.5 ? 1 : -1,
      kind: 0,
      hasCustomColor: false,
      customColor: new THREE.Color('#ff7a29'),
      pos: new THREE.Vector3(0, 9999, 0),
      vel: new THREE.Vector3(),
      seed: Math.random() * 6.283,
    });
  }

  // Stage 4 Volumetric 3D Cosmic Dust Clouds
  const dustPositions = new Float32Array(MAX_VOLUMETRIC_CLOUDS * 3);
  const dustColors = new Float32Array(MAX_VOLUMETRIC_CLOUDS * 3);
  const dustSizes = new Float32Array(MAX_VOLUMETRIC_CLOUDS);
  const dustAlphas = new Float32Array(MAX_VOLUMETRIC_CLOUDS);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlphas, 1));
  const dustMat = createVolumetricDustMaterial();
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 6;
  rootGroup.add(dustPoints);

  const dustPool: PlasmaParticle[] = [];
  for (let i = 0; i < MAX_VOLUMETRIC_CLOUDS; i++) {
    dustPool.push({
      active: false,
      age: 0,
      maxAge: 22,
      baseSize: 2.2,
      swirlSign: 1,
      kind: 2,
      hasCustomColor: false,
      customColor: new THREE.Color('#ff7a29'),
      pos: new THREE.Vector3(0, 9999, 0),
      vel: new THREE.Vector3(),
      seed: Math.random() * 6.283,
    });
  }

  // Pooled Curved Spacetime-Bent Tidal Gas Siphon Funnels for Gas Giants near Black Holes
  const gasSiphonGeo = new THREE.CylinderGeometry(0.14, 0.92, 1.0, 20, 14, true);
  gasSiphonGeo.translate(0, 0.5, 0);
  const gasSiphonPool: Array<{
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    used: boolean;
  }> = [];
  for (let i = 0; i < MAX_GAS_SIPHONS; i++) {
    const sMat = createGasTidalSiphonMaterial();
    const sMesh = new THREE.Mesh(gasSiphonGeo, sMat);
    sMesh.visible = false;
    sMesh.renderOrder = 8;
    sMesh.frustumCulled = false;
    rootGroup.add(sMesh);
    gasSiphonPool.push({ mesh: sMesh, mat: sMat, used: false });
  }

  const tidalStates = new Map<
    string,
    { stress: number; dir: THREE.Vector3; gasAccum: number; fragAccum: number; lastSeenFrame: number }
  >();
  let tidalFrameCounter = 0;

  // Transient Volumetric Blasts for normal planet collisions, attacks, and absorptions
  interface TransientBlastSlot {
    active: boolean;
    age: number;
    maxAge: number;
    radius: number;
    intensity: number;
    pos: THREE.Vector3;
    color: THREE.Color;
    coreMesh: THREE.Mesh;
    coreMat: THREE.ShaderMaterial;
    haloMesh: THREE.Mesh;
    haloMat: THREE.ShaderMaterial;
    ringMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
  }

  const transientBlasts: TransientBlastSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const tCoreMat = createCoreBlastMaterial();
    const tCoreMesh = new THREE.Mesh(coreBlastGeo, tCoreMat);
    tCoreMesh.visible = false;
    tCoreMesh.renderOrder = 8;

    const tHaloMat = createVolumetricHaloMaterial();
    const tHaloMesh = new THREE.Mesh(volumetricHaloGeo, tHaloMat);
    tHaloMesh.visible = false;
    tHaloMesh.renderOrder = 7;

    const tRingMat = shockRingMat.clone();
    const tRingMesh = new THREE.Mesh(shockRingGeo, tRingMat);
    tRingMesh.visible = false;
    tRingMesh.renderOrder = 9;

    rootGroup.add(tCoreMesh, tHaloMesh, tRingMesh);
    transientBlasts.push({
      active: false,
      age: 0,
      maxAge: 2.2,
      radius: 0.6,
      intensity: 1.0,
      pos: new THREE.Vector3(),
      color: new THREE.Color('#ff7a29'),
      coreMesh: tCoreMesh,
      coreMat: tCoreMat,
      haloMesh: tHaloMesh,
      haloMat: tHaloMat,
      ringMesh: tRingMesh,
      ringMat: tRingMat,
    });
  }
  let transientBlastCursor = 0;

  let activeCfg: PlanetExplosionConfig = { ...DEFAULT_PLANET_EXPLOSION_CONFIG };
  let activePostFx = {
    particleDensity: 1.0,
    debrisDetail: 1.0,
    volumetricLightingEnabled: true,
    particleLodEnabled: true,
  };

  function syncConfig(
    cfg: PlanetExplosionConfig,
    postFx?: { particleDensity: number; debrisDetail: number; volumetricLightingEnabled: boolean; particleLodEnabled: boolean },
  ) {
    activeCfg = cfg;
    if (postFx) activePostFx = postFx;
  }

  // Active Sequence State
  let seqActive = false;
  let seqTargetId = 'planet';
  let seqTargetLabel = 'Hành tinh Quỹ đạo Đỏ';
  let seqTargetRadius = 0.45;
  let seqHiddenBody = false;
  let seqElapsed = 0;
  let currentStage: 0 | 1 | 2 | 3 | 4 = 0;
  let stage2BurstFired = false;
  let stage4CloudFired = false;
  let accretedCount = 0;
  let tidalStressVal = 0;
  let fragCursor = 0;
  let plasmaCursor = 0;
  let dustCursor = 0;
  const epicenterPos = new THREE.Vector3();
  const epicenterVel = new THREE.Vector3();
  const trackedFragPos = new THREE.Vector3();
  let hasTrackedFrag = false;

  const STAGE1_DUR = 3.2;
  const STAGE2_DUR = 3.8;
  const STAGE3_DUR = 7.5;

  function emitPlasmaBurst(
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    count: number,
    speedScale: number,
    sizeScale: number,
    lifetimeScale: number,
    kind: 0 | 1,
    dirHint?: THREE.Vector3,
    originRadius = seqTargetRadius,
    colorHex?: number,
  ) {
    const hasCustomTint = colorHex !== undefined;
    if (hasCustomTint) _colCustom.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const p = plasmaPool[plasmaCursor];
      plasmaCursor = (plasmaCursor + 1) % MAX_PLASMA_PARTICLES;
      p.active = true;
      p.age = 0;
      p.kind = kind;
      p.maxAge = (kind === 1 ? 3.4 + Math.random() * 2.8 : 2.6 + Math.random() * 4.2) * lifetimeScale;
      p.baseSize = (kind === 1 ? 0.34 + Math.random() * 0.48 : 0.35 + Math.random() * 0.95) * sizeScale;
      p.swirlSign = Math.random() > 0.5 ? 1 : -1;
      p.hasCustomColor = hasCustomTint;
      if (hasCustomTint) p.customColor.copy(_colCustom);

      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.sin(ph) * Math.sin(th);
      const nz = Math.cos(ph);

      if (kind === 1 && dirHint) {
        // Launch cleanly from the L1 Roche nozzle tip with smooth orbital shear
        p.pos
          .copy(origin)
          .addScaledVector(dirHint, originRadius * (0.38 + Math.random() * 0.48))
          .addScaledVector(_vA.set(nx, ny, nz), originRadius * 0.24);
        _tanDir.crossVectors(_unitY, dirHint);
        if (_tanDir.lengthSq() > 0.0001) _tanDir.normalize();
        p.vel
          .copy(baseVel)
          .multiplyScalar(0.85)
          .addScaledVector(dirHint, speedScale * (0.68 + Math.random() * 0.55))
          .addScaledVector(_tanDir, speedScale * (0.28 + Math.random() * 0.24))
          .addScaledVector(_vA.set(nx, ny, nz), speedScale * 0.14);
      } else {
        p.pos.copy(origin).addScaledVector(_vA.set(nx, ny, nz), originRadius * (0.2 + Math.random() * 0.7));
        const sp = (0.4 + Math.random() * 1.15) * speedScale;
        p.vel.copy(baseVel).addScaledVector(_vA.set(nx, ny, nz), sp);
      }
    }
  }

  function emitVolumetricDustBurst(
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    count: number,
    spreadRadius: number,
    speedScale: number,
    lifetimeScale: number,
    particleScaleRef = seqTargetRadius,
  ) {
    for (let i = 0; i < count; i++) {
      const d = dustPool[dustCursor];
      dustCursor = (dustCursor + 1) % MAX_VOLUMETRIC_CLOUDS;
      d.active = true;
      d.age = 0;
      d.maxAge = (10.0 + Math.random() * 12.0) * lifetimeScale;
      d.baseSize = (1.6 + Math.random() * 3.4) * Math.max(0.7, particleScaleRef * 1.6);

      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.sin(ph) * Math.sin(th) * 0.65;
      const nz = Math.cos(ph);

      d.pos.copy(origin).addScaledVector(_vA.set(nx, ny, nz), spreadRadius * Math.random());
      d.vel.copy(baseVel).addScaledVector(_vA.set(nx, ny, nz), speedScale * (0.22 + Math.random() * 0.72));
    }
  }

  function emitFragmentsFromCursor(
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    radius: number,
    count: number,
    speedBase: number,
    sizeScale: number,
    lifeBase: number,
    initialTemp = 0.92,
    colorHex?: number,
    dirHint?: THREE.Vector3,
  ) {
    const clamped = THREE.MathUtils.clamp(count, 1, MAX_FRAGMENTS);
    const sizeBase = Math.max(0.01, radius * 0.085 * sizeScale);
    const hasCustomTint = colorHex !== undefined;
    if (hasCustomTint) _colCustom.setHex(colorHex);
    for (let i = 0; i < clamped; i++) {
      const f = fragments[fragCursor];
      fragCursor = (fragCursor + 1) % MAX_FRAGMENTS;
      const roll = Math.random();
      const tier: 0 | 1 | 2 = dirHint ? (roll < 0.35 ? 1 : 2) : roll < 0.14 ? 0 : roll < 0.52 ? 1 : 2;
      f.active = true;
      f.tier = tier;
      f.age = 0;
      f.accreted = false;
      f.maxAge = lifeBase * (tier === 0 ? 1.35 : tier === 1 ? 1.05 : 0.78) * (0.75 + Math.random() * 0.5);

      const tierScale = tier === 0 ? 1.15 + Math.random() * 0.72 : tier === 1 ? 0.48 + Math.random() * 0.42 : 0.16 + Math.random() * 0.24;
      f.baseScale = sizeBase * tierScale;
      f.temp = tier === 0 ? initialTemp : Math.min(1, initialTemp * 0.9 + Math.random() * 0.15);
      f.hasCustomColor = hasCustomTint;
      if (hasCustomTint) f.customColor.copy(_colCustom);

      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.sin(ph) * Math.sin(th);
      const nz = Math.cos(ph);

      if (dirHint) {
        f.pos
          .copy(origin)
          .addScaledVector(dirHint, radius * (0.45 + Math.random() * 0.55))
          .addScaledVector(_vA.set(nx, ny, nz), radius * 0.22);
        _tanDir.crossVectors(_unitY, dirHint);
        if (_tanDir.lengthSq() > 0.0001) _tanDir.normalize();
        f.vel
          .copy(baseVel)
          .multiplyScalar(0.88)
          .addScaledVector(dirHint, speedBase * (0.65 + Math.random() * 0.55))
          .addScaledVector(_tanDir, speedBase * 0.26)
          .addScaledVector(_vA.set(nx, ny, nz), speedBase * 0.18);
      } else {
        f.pos.copy(origin).addScaledVector(_vA.set(nx, ny, nz), radius * (0.15 + Math.random() * 0.85));
        const tierSpd = tier === 0 ? 0.52 + Math.random() * 0.45 : tier === 1 ? 0.85 + Math.random() * 0.75 : 1.15 + Math.random() * 1.05;
        f.vel.copy(baseVel).addScaledVector(_vA.set(nx, ny, nz), speedBase * tierSpd);
        f.vel.x += -nz * speedBase * 0.26;
        f.vel.z += nx * speedBase * 0.26;
      }

      f.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      const spinMult = tier === 0 ? 2.4 : tier === 1 ? 6.5 : 11.5;
      f.rotVel.set((Math.random() - 0.5) * spinMult, (Math.random() - 0.5) * spinMult, (Math.random() - 0.5) * spinMult);
    }
  }

  function emitPlanetDestructionExplosion(
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    radius: number,
    colorHex = 0xff7a29,
    intensityScale = 1.0,
    debrisSizeScale = 1.0,
  ) {
    const cfg = activeCfg;
    const postFx = activePostFx;
    const rad = Math.max(0.24, radius);
    const inten = THREE.MathUtils.clamp(intensityScale, 0.5, 2.2);
    const expMul = THREE.MathUtils.clamp(cfg.explosionIntensity / 1.35, 0.3, 2.2);
    const velMul = THREE.MathUtils.clamp(cfg.debrisVelocity, 0.25, 3.0);
    const lifeMul = THREE.MathUtils.clamp(cfg.debrisLifetime, 0.35, 3.5);
    const sizeMul = THREE.MathUtils.clamp(
      cfg.debrisSize * postFx.debrisDetail * THREE.MathUtils.clamp(debrisSizeScale, 0.12, 2.0),
      0.08,
      3.5,
    );
    const countScale =
      THREE.MathUtils.clamp(cfg.debrisCount / 1100, 0.18, 2.2) *
      THREE.MathUtils.clamp(postFx.particleDensity, 0.25, 1.5);

    const slot = transientBlasts[transientBlastCursor];
    transientBlastCursor = (transientBlastCursor + 1) % transientBlasts.length;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 2.0 * THREE.MathUtils.clamp(0.75 + lifeMul * 0.2, 0.7, 1.5);
    slot.radius = rad;
    slot.intensity = inten * expMul;
    slot.pos.copy(origin);
    slot.color.set(cfg.plasmaColor || '#ff7a29');
    if (colorHex !== 0xff7a29 && (cfg.plasmaColor || '#ff7a29').toLowerCase() === '#ff7a29') {
      _col.setHex(colorHex);
      slot.color.lerp(_col, 0.45);
    }

    const usePlanetTint = colorHex !== 0xff7a29 && (cfg.plasmaColor || '#ff7a29').toLowerCase() === '#ff7a29';
    const fragCount = THREE.MathUtils.clamp(Math.round(160 * countScale * inten), 28, 650);
    const speedBase = (2.1 + inten * 1.45) * (0.45 + cfg.explosionIntensity * 0.45) * velMul;
    emitFragmentsFromCursor(
      origin,
      baseVel,
      rad,
      fragCount,
      speedBase,
      sizeMul,
      13.5 * lifeMul,
      0.94,
      usePlanetTint ? colorHex : undefined,
    );

    const plasmaCount = THREE.MathUtils.clamp(Math.round(220 * countScale * inten), 36, 850);
    emitPlasmaBurst(
      origin,
      baseVel,
      plasmaCount,
      speedBase * 1.12,
      Math.max(0.45, rad * 1.35),
      lifeMul,
      0,
      undefined,
      rad,
      usePlanetTint ? colorHex : undefined,
    );
    const dustCount = THREE.MathUtils.clamp(Math.round(95 * countScale * inten), 16, 360);
    emitVolumetricDustBurst(
      origin,
      baseVel,
      dustCount,
      rad * 1.45,
      speedBase * 0.48,
      lifeMul,
      rad,
    );
  }

  function emitPlanetImpactSpall(
    origin: THREE.Vector3,
    baseVel: THREE.Vector3,
    radius: number,
    colorHex = 0xff8c24,
    powerScale = 1.0,
  ) {
    const cfg = activeCfg;
    const postFx = activePostFx;
    const rad = Math.max(0.2, radius);
    const pwr = THREE.MathUtils.clamp(powerScale, 0.4, 2.0);
    const countScale =
      THREE.MathUtils.clamp(cfg.debrisCount / 1100, 0.25, 2.0) *
      THREE.MathUtils.clamp(postFx.particleDensity, 0.25, 1.5);
    const velMul = THREE.MathUtils.clamp(cfg.debrisVelocity * (0.6 + cfg.explosionIntensity * 0.3), 0.3, 3.0);
    const sizeMul = THREE.MathUtils.clamp(0.65 * cfg.debrisSize * postFx.debrisDetail, 0.25, 2.8);
    const lifeMul = THREE.MathUtils.clamp(cfg.debrisLifetime, 0.35, 3.5);

    _col.setHex(colorHex);
    emitFragmentsFromCursor(
      origin,
      baseVel,
      rad,
      THREE.MathUtils.clamp(Math.round(18 * pwr * countScale), 4, 48),
      2.4 * pwr * velMul,
      sizeMul,
      5.5 * lifeMul,
      0.88,
      colorHex,
    );
    emitPlasmaBurst(
      origin,
      baseVel,
      THREE.MathUtils.clamp(Math.round(28 * pwr * countScale), 6, 72),
      2.6 * pwr * velMul,
      Math.max(0.32, rad * 0.9),
      0.52 * lifeMul,
      0,
      undefined,
      rad,
      colorHex,
    );
  }

  function spawnFragmentBurst(cfg: PlanetExplosionConfig, postFx: { particleDensity: number; debrisDetail: number }) {
    const requested = Math.round(cfg.debrisCount * THREE.MathUtils.clamp(postFx.particleDensity, 0.25, 1.5));
    const count = THREE.MathUtils.clamp(requested, 60, MAX_FRAGMENTS);
    const speedBase = (3.4 + cfg.explosionIntensity * 2.2) * cfg.debrisVelocity;
    const lifeBase = 15.0 * cfg.debrisLifetime;
    const sizeScale = cfg.debrisSize * THREE.MathUtils.clamp(postFx.debrisDetail, 0.5, 1.5);

    fragCursor = 0;
    emitFragmentsFromCursor(epicenterPos, epicenterVel, seqTargetRadius, count, speedBase, sizeScale, lifeBase, 0.95);

    // Immediate Stage 2 swirling plasma plumes + volumetric dust initiation
    const plasmaCount = Math.min(2600, Math.round(count * 1.45));
    emitPlasmaBurst(
      epicenterPos,
      epicenterVel,
      plasmaCount,
      speedBase * 1.15,
      Math.max(0.55, seqTargetRadius * 1.45),
      cfg.debrisLifetime,
      0,
    );
    emitVolumetricDustBurst(
      epicenterPos,
      epicenterVel,
      Math.min(720, Math.round(count * 0.45)),
      seqTargetRadius * 1.5,
      speedBase * 0.55,
      cfg.debrisLifetime,
    );
  }

  function clearActiveParticles() {
    for (let i = 0; i < MAX_FRAGMENTS; i++) {
      fragments[i].active = false;
      _scale.setScalar(0.0001);
      fragments[i].pos.set(0, 9999, 0);
      _mat4.compose(fragments[i].pos, _quat, _scale);
      fragMesh.setMatrixAt(i, _mat4);
    }
    fragMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_PLASMA_PARTICLES; i++) {
      plasmaPool[i].active = false;
      plasmaAlphas[i] = 0;
    }
    plasmaGeo.attributes.aAlpha.needsUpdate = true;

    for (let i = 0; i < MAX_VOLUMETRIC_CLOUDS; i++) {
      dustPool[i].active = false;
      dustAlphas[i] = 0;
    }
    dustGeo.attributes.aAlpha.needsUpdate = true;
  }

  function triggerExplosionSequence(
    target: ExplosionTargetRef,
    cfg: PlanetExplosionConfig,
    startStage: 1 | 2 | 3 | 4 = 1,
  ) {
    seqActive = true;
    seqTargetId = target.id;
    seqTargetLabel = target.label;
    seqTargetRadius = Math.max(0.28, target.radius);
    seqHiddenBody = false;
    stage2BurstFired = false;
    stage4CloudFired = false;
    accretedCount = 0;
    hasTrackedFrag = false;
    epicenterPos.copy(target.pos);
    epicenterVel.copy(target.vel);

    if (startStage === 1) seqElapsed = 0;
    else if (startStage === 2) seqElapsed = STAGE1_DUR + 0.05;
    else if (startStage === 3) seqElapsed = STAGE1_DUR + STAGE2_DUR + 0.25;
    else seqElapsed = STAGE1_DUR + STAGE2_DUR + STAGE3_DUR + 0.25;

    currentStage = startStage;
    clearActiveParticles();
  }

  function jumpToStage(target: ExplosionTargetRef, cfg: PlanetExplosionConfig, stage: 1 | 2 | 3 | 4) {
    triggerExplosionSequence(target, cfg, stage);
  }

  function restoreExplosionTarget(): string | null {
    const prevId = seqTargetId;
    seqActive = false;
    currentStage = 0;
    seqElapsed = 0;
    stage2BurstFired = false;
    stage4CloudFired = false;
    fractureMesh.visible = false;
    atmoSwirlMesh.visible = false;
    coreBlastMesh.visible = false;
    volumetricHaloMesh.visible = false;
    shockRingMesh.visible = false;
    shockRing2Mesh.visible = false;
    blastLight.intensity = 0;
    clearActiveParticles();
    if (seqHiddenBody) {
      seqHiddenBody = false;
      return prevId;
    }
    return null;
  }

  function update(
    dt: number,
    simElapsed: number,
    cfg: PlanetExplosionConfig,
    postFx: { particleDensity: number; debrisDetail: number; volumetricLightingEnabled: boolean; particleLodEnabled: boolean },
    bh1Pos: THREE.Vector3,
    bh1GravityMass: number,
    bh1HorizonR: number,
    bh2Active: boolean,
    bh2Pos: THREE.Vector3,
    bh2GravityMass: number,
    bh2HorizonR: number,
    camera: THREE.PerspectiveCamera,
    targetBodyLookup: (id: string) => ExplosionTargetRef | null,
    onHidePlanetBody: (id: string) => void,
    onRestorePlanetBody: (id: string) => void,
    allBodies?: ExplosionTargetRef[],
    extraBhs?: ExtraBlackHoleGravityRef[],
  ) {
    activeCfg = cfg;
    activePostFx = postFx;
    const activeDt = seqActive && !cfg.paused ? dt : 0;
    const targetRef = targetBodyLookup(seqActive ? seqTargetId : cfg.targetBodyId);

    // Smooth 360-degree Directional Tidal Deformation, Gas Giant Siphoning & Fragment Stripping
    tidalStressVal = 0;
    tidalFrameCounter += 1;
    for (let si = 0; si < gasSiphonPool.length; si++) {
      gasSiphonPool[si].used = false;
      gasSiphonPool[si].mesh.visible = false;
    }
    let siphonAssignIdx = 0;

    const tidalList = allBodies && allBodies.length > 0 ? allBodies : targetRef ? [targetRef] : [];
    const smoothStressK = 1 - Math.exp(-Math.max(dt, 0.001) * 5.2);
    const smoothDirK = 1 - Math.exp(-Math.max(dt, 0.001) * 7.5);
    const activeExtraBhs = extraBhs ?? [];

    for (let bi = 0; bi < tidalList.length; bi++) {
      const b = tidalList[bi];
      const baseS = b.baseScale ?? 1.0;
      if (!b.visible) continue;
      if (seqActive && b.id === seqTargetId && currentStage >= 2) {
        if (b.baseVisualGroup) b.baseVisualGroup.quaternion.identity();
        b.group.quaternion.identity();
        b.group.scale.setScalar(baseS);
        continue;
      }

      let nearestBhPos = bh1Pos;
      let nearestHorR = bh1HorizonR;
      let distBh = _vA.copy(b.pos).distanceTo(bh1Pos);
      if (bh2Active) {
        const d2 = _vB.copy(b.pos).distanceTo(bh2Pos);
        if (d2 < distBh) {
          distBh = d2;
          nearestBhPos = bh2Pos;
          nearestHorR = bh2HorizonR;
        }
      }
      for (let eIdx = 0; eIdx < activeExtraBhs.length; eIdx++) {
        const eb = activeExtraBhs[eIdx];
        const de = _vB.copy(b.pos).distanceTo(eb.pos);
        if (de < distBh) {
          distBh = de;
          nearestBhPos = eb.pos;
          nearestHorR = eb.horizonR;
        }
      }

      const rocheZone = Math.max(nearestHorR * (b.isGasGiant ? 8.2 : 6.5), b.isGasGiant ? 18.0 : 13.5);
      const rawStress =
        cfg.tidalStretchEnabled && distBh < rocheZone
          ? THREE.MathUtils.clamp(
              1.0 - (distBh - nearestHorR * 1.35) / Math.max(rocheZone - nearestHorR * 1.35, 0.5),
              0,
              1,
            )
          : 0;

      let state = tidalStates.get(b.id);
      if (!state) {
        _vC.copy(nearestBhPos).sub(b.pos);
        if (_vC.lengthSq() < 0.0001) _vC.set(0, 0, 1);
        else _vC.normalize();
        state = {
          stress: rawStress,
          dir: _vC.clone(),
          gasAccum: 0,
          fragAccum: 0,
          lastSeenFrame: tidalFrameCounter,
        };
        tidalStates.set(b.id, state);
      } else {
        state.lastSeenFrame = tidalFrameCounter;
        state.stress += (rawStress - state.stress) * smoothStressK;
        _vC.copy(nearestBhPos).sub(b.pos);
        if (_vC.lengthSq() > 0.0001) {
          _vC.normalize();
          if (state.dir.dot(_vC) < -0.92) state.dir.copy(_vC);
          else state.dir.lerp(_vC, smoothDirK).normalize();
        }
      }

      if (b.id === (seqActive ? seqTargetId : cfg.targetBodyId) || tidalStressVal === 0) {
        tidalStressVal = Math.max(tidalStressVal, state.stress);
      }

      if (cfg.tidalStretchEnabled && state.stress > 0.003) {
        // Exact 3D spectral elongation R * S * R^-1: stretches cleanly at any 360-degree angle without rotating rings/spin
        const stretchAmt = 1.0 + state.stress * (b.isGasGiant ? 0.92 : 0.62);
        const squashAmt = 1.0 / Math.sqrt(stretchAmt);
        _quatB.setFromUnitVectors(_unitZ, state.dir);
        b.group.quaternion.copy(_quatB);
        b.group.scale.set(baseS * squashAmt, baseS * squashAmt, baseS * stretchAmt);
        if (b.baseVisualGroup) {
          _invQuat.copy(_quatB).invert();
          b.baseVisualGroup.quaternion.copy(_invQuat);
        }

        // Smooth curved spacetime-bent siphon funnel + continuous gas & fragment stripping for Gas Giants
        if (b.isGasGiant && state.stress > 0.04) {
          const gasHex = b.gasColorHex ?? 0xf59e0b;
          if (siphonAssignIdx < MAX_GAS_SIPHONS) {
            const slot = gasSiphonPool[siphonAssignIdx++];
            slot.used = true;
            slot.mesh.visible = true;
            const siphonLen = Math.max(
              1.1,
              (distBh - nearestHorR * 0.92) * THREE.MathUtils.clamp(0.32 + state.stress * 0.72, 0.25, 0.96),
            );
            slot.mesh.position.copy(b.pos).addScaledVector(state.dir, b.radius * 0.52);
            slot.mesh.quaternion.setFromUnitVectors(_unitY, state.dir);
            const widthBase = b.radius * (0.68 + state.stress * 0.44);
            slot.mesh.scale.set(widthBase, siphonLen, widthBase);

            // Compute orbital tangent around BH in siphon local XZ space for curved spacetime spiral bend
            _tanDir.crossVectors(_unitY, state.dir);
            if (_tanDir.lengthSq() < 0.0001) _tanDir.set(1, 0, 0);
            else _tanDir.normalize();
            _invQuat.copy(slot.mesh.quaternion).invert();
            _vD.copy(_tanDir).applyQuaternion(_invQuat);
            slot.mat.uniforms.uTime.value = simElapsed;
            slot.mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(state.stress * 0.88, 0.0, 0.86);
            slot.mat.uniforms.uLength.value = siphonLen;
            slot.mat.uniforms.uBendDir.value.copy(_vD);
            slot.mat.uniforms.uBendAmount.value = 1.45 + state.stress * 1.65;
            slot.mat.uniforms.uGasColor.value.setHex(gasHex);
          }

          if (!cfg.paused && dt > 0) {
            const lifeMul = THREE.MathUtils.clamp(cfg.debrisLifetime, 0.4, 2.5);
            const densityMul = THREE.MathUtils.clamp(postFx.particleDensity, 0.35, 1.5);
            state.gasAccum += dt * (18 + state.stress * 44) * densityMul;
            const emitGasN = Math.min(10, Math.floor(state.gasAccum));
            if (emitGasN > 0) {
              state.gasAccum -= emitGasN;
              emitPlasmaBurst(
                b.pos,
                b.vel,
                emitGasN,
                3.0 + state.stress * 4.6,
                Math.max(0.34, b.radius * 0.82),
                0.95 * lifeMul,
                1,
                state.dir,
                b.radius,
                gasHex,
              );
            }

            if (state.stress > 0.22) {
              state.fragAccum += dt * (3.5 + state.stress * 11.5) * densityMul;
              const emitFragN = Math.min(4, Math.floor(state.fragAccum));
              if (emitFragN > 0) {
                state.fragAccum -= emitFragN;
                emitFragmentsFromCursor(
                  b.pos,
                  b.vel,
                  b.radius * 0.72,
                  emitFragN,
                  2.4 + state.stress * 3.4,
                  0.48 * THREE.MathUtils.clamp(cfg.debrisSize * postFx.debrisDetail, 0.4, 1.8),
                  4.5 * lifeMul,
                  0.78,
                  gasHex,
                  state.dir,
                );
              }
            }
          }
        } else if (state.stress > 0.08 && !cfg.paused && dt > 0) {
          state.gasAccum += dt * state.stress * 22 * THREE.MathUtils.clamp(postFx.particleDensity, 0.35, 1.5);
          const emitN = Math.min(6, Math.floor(state.gasAccum));
          if (emitN > 0) {
            state.gasAccum -= emitN;
            emitPlasmaBurst(
              b.pos,
              b.vel,
              emitN,
              3.2 + state.stress * 4.0,
              Math.max(0.32, b.radius * 0.78),
              0.85 * THREE.MathUtils.clamp(cfg.debrisLifetime, 0.4, 2.5),
              1,
              state.dir,
              b.radius,
              b.gasColorHex,
            );
          }
        }
      } else {
        b.group.quaternion.identity();
        b.group.scale.setScalar(baseS);
        if (b.baseVisualGroup) b.baseVisualGroup.quaternion.identity();
      }
    }
    if (tidalFrameCounter % 60 === 0 && tidalStates.size > 0) {
      for (const [key, st] of tidalStates) {
        if (tidalFrameCounter - st.lastSeenFrame > 30) tidalStates.delete(key);
      }
    }

    const tempNorm = THREE.MathUtils.clamp((cfg.plasmaTemperature - 3500) / (45000 - 3500), 0, 1);
    _colPlasma.set(cfg.plasmaColor || '#ff7a29');

    let stageProgress = 0;
    let blastPulseStrength = 0;
    let shockwaveProgress = 0;
    let shockwaveWorldRadius = 0;

    if (seqActive) {
      if (cfg.stageMode !== 'auto') {
        const lockedStage = cfg.stageMode as 1 | 2 | 3 | 4;
        if (currentStage !== lockedStage) {
          currentStage = lockedStage;
          if (lockedStage === 1) {
            seqElapsed = STAGE1_DUR * 0.55;
            if (seqHiddenBody) {
              onRestorePlanetBody(seqTargetId);
              seqHiddenBody = false;
            }
          } else if (lockedStage === 2) {
            seqElapsed = STAGE1_DUR + 0.15;
            stage2BurstFired = false;
          } else if (lockedStage === 3) {
            seqElapsed = STAGE1_DUR + STAGE2_DUR + 0.5;
            if (!stage2BurstFired) {
              spawnFragmentBurst(cfg, postFx);
              stage2BurstFired = true;
            }
          } else if (lockedStage === 4) {
            seqElapsed = STAGE1_DUR + STAGE2_DUR + STAGE3_DUR + 0.5;
            if (!stage2BurstFired) {
              spawnFragmentBurst(cfg, postFx);
              stage2BurstFired = true;
            }
            stage4CloudFired = false;
          }
        } else {
          seqElapsed += activeDt;
        }
      } else {
        seqElapsed += activeDt;
        if (seqElapsed < STAGE1_DUR) currentStage = 1;
        else if (seqElapsed < STAGE1_DUR + STAGE2_DUR) currentStage = 2;
        else if (seqElapsed < STAGE1_DUR + STAGE2_DUR + STAGE3_DUR) currentStage = 3;
        else currentStage = 4;
      }

      if (currentStage === 1) {
        if (seqHiddenBody) {
          onRestorePlanetBody(seqTargetId);
          seqHiddenBody = false;
        }
        if (targetRef && targetRef.visible) {
          epicenterPos.copy(targetRef.pos);
          epicenterVel.copy(targetRef.vel);
          seqTargetRadius = Math.max(0.28, targetRef.radius);
        }
        stageProgress =
          cfg.stageMode === 1
            ? Math.min(1, 0.35 + 0.65 * Math.min(1, seqElapsed / STAGE1_DUR))
            : THREE.MathUtils.clamp(seqElapsed / STAGE1_DUR, 0, 1);

        fractureMesh.visible = true;
        fractureMesh.position.copy(epicenterPos);
        fractureMesh.scale.setScalar(seqTargetRadius);
        fractureMat.uniforms.uTime.value = simElapsed;
        fractureMat.uniforms.uProgress.value = stageProgress;
        fractureMat.uniforms.uIntensity.value = cfg.explosionIntensity;
        fractureMat.uniforms.uTempNorm.value = tempNorm;
        fractureMat.uniforms.uPlasmaColor.value.copy(_colPlasma);
        fractureMat.uniforms.uGlow.value = cfg.plasmaGlow;

        atmoSwirlMesh.visible = true;
        atmoSwirlMesh.position.copy(epicenterPos);
        atmoSwirlMesh.scale.setScalar(seqTargetRadius * (1.02 + stageProgress * 0.25));
        atmoSwirlMat.uniforms.uTime.value = simElapsed;
        atmoSwirlMat.uniforms.uProgress.value = stageProgress;
        atmoSwirlMat.uniforms.uPlasmaColor.value.copy(_colPlasma);
        atmoSwirlMat.uniforms.uGlow.value = cfg.plasmaGlow;

        coreBlastMesh.visible = false;
        volumetricHaloMesh.visible = false;
        shockRingMesh.visible = false;
        shockRing2Mesh.visible = false;

        blastLight.position.copy(epicenterPos);
        blastLight.color.copy(_colPlasma);
        blastLight.intensity = stageProgress * 38 * cfg.plasmaGlow;

        if (activeDt > 0 && Math.random() < 0.55) {
          emitPlasmaBurst(
            epicenterPos,
            epicenterVel,
            6,
            1.4 + stageProgress * 2.4,
            seqTargetRadius * 0.75,
            0.55,
            0,
          );
        }
      } else {
        // Stages 2, 3, 4: Planet shattered!
        if (!seqHiddenBody) {
          onHidePlanetBody(seqTargetId);
          seqHiddenBody = true;
        }
        fractureMesh.visible = false;
        atmoSwirlMesh.visible = false;

        if (!stage2BurstFired) {
          stage2BurstFired = true;
          spawnFragmentBurst(cfg, postFx);
        }

        if (currentStage === 2) {
          const s2Age = Math.max(0, seqElapsed - STAGE1_DUR);
          stageProgress = THREE.MathUtils.clamp(s2Age / STAGE2_DUR, 0, 1);

          // Core fireball + volumetric light halo + dual shockwave rings
          coreBlastMesh.visible = stageProgress < 0.92;
          coreBlastMesh.position.copy(epicenterPos);
          const blastScale = seqTargetRadius * (0.9 + Math.pow(stageProgress, 0.55) * 4.8 * cfg.explosionIntensity);
          coreBlastMesh.scale.setScalar(blastScale);
          coreBlastMat.uniforms.uTime.value = simElapsed;
          coreBlastMat.uniforms.uProgress.value = stageProgress;
          coreBlastMat.uniforms.uPlasmaColor.value.copy(_colPlasma);
          coreBlastMat.uniforms.uTempColor.value.copy(_colBlue).lerp(_colHot, 1.0 - tempNorm);
          coreBlastMat.uniforms.uGlow.value = cfg.plasmaGlow;

          volumetricHaloMesh.visible = postFx.volumetricLightingEnabled && stageProgress < 0.96;
          volumetricHaloMesh.position.copy(epicenterPos);
          volumetricHaloMesh.scale.setScalar(blastScale * 1.66);
          volumetricHaloMat.uniforms.uTime.value = simElapsed;
          volumetricHaloMat.uniforms.uProgress.value = stageProgress;
          volumetricHaloMat.uniforms.uPlasmaColor.value.copy(_colPlasma);
          volumetricHaloMat.uniforms.uGlow.value = cfg.plasmaGlow;
          volumetricHaloMat.uniforms.uOpacityScale.value = 1.05;

          // Shockwave expansion controlled by shockwaveSpeed
          const swT = THREE.MathUtils.clamp(s2Age * cfg.shockwaveSpeed * 0.45, 0, 1);
          shockwaveProgress = swT;
          const clampedInten = Math.min(cfg.explosionIntensity, 1.8);
          shockwaveWorldRadius = Math.max(
            blastScale * 1.04,
            Math.min(
              seqTargetRadius * (0.95 + swT * 6.2 * clampedInten),
              12.5,
            ),
          );
          shockRingMesh.visible = swT < 0.98;
          shockRingMesh.position.copy(epicenterPos);
          shockRingMesh.quaternion.copy(camera.quaternion);
          shockRingMesh.scale.setScalar(shockwaveWorldRadius);
          shockRingMat.color.copy(_colHot).lerp(_colPlasma, swT);
          shockRingMat.opacity = Math.pow(1 - swT, 1.35) * 0.85 * cfg.plasmaGlow;

          const swT2 = THREE.MathUtils.clamp((s2Age - 0.25) * cfg.shockwaveSpeed * 0.36, 0, 1);
          shockRing2Mesh.visible = swT2 > 0 && swT2 < 0.98;
          shockRing2Mesh.position.copy(epicenterPos);
          shockRing2Mesh.rotation.set(Math.PI * 0.44, 0.3, simElapsed * 0.35);
          shockRing2Mesh.scale.setScalar(
            Math.min(seqTargetRadius * (0.85 + swT2 * 4.8 * clampedInten), 10.0),
          );
          (shockRing2Mesh.material as THREE.MeshBasicMaterial).color.copy(_colPlasma);
          (shockRing2Mesh.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - swT2, 1.5) * 0.65;

          blastPulseStrength = Math.pow(Math.max(0, 1 - stageProgress), 1.4) * cfg.explosionIntensity;
          blastLight.position.copy(epicenterPos);
          blastLight.color.copy(_colHot).lerp(_colPlasma, stageProgress * 0.8);
          blastLight.intensity = (1.0 - stageProgress * 0.68) * 195 * cfg.explosionIntensity * cfg.plasmaGlow;
        } else if (currentStage === 3) {
          const s3Age = Math.max(0, seqElapsed - STAGE1_DUR - STAGE2_DUR);
          stageProgress = THREE.MathUtils.clamp(s3Age / STAGE3_DUR, 0, 1);
          coreBlastMesh.visible = false;
          shockRingMesh.visible = false;
          shockRing2Mesh.visible = false;
          volumetricHaloMesh.visible = false;

          blastLight.position.copy(epicenterPos);
          blastLight.color.copy(_colPlasma).lerp(_colRed, stageProgress);
          blastLight.intensity = Math.max(8, (1 - stageProgress) * 58 * cfg.plasmaGlow);
        } else {
          // Stage 4: Post-Explosion Volumetric Nebula & Cooling Dust
          const s4Age = Math.max(0, seqElapsed - STAGE1_DUR - STAGE2_DUR - STAGE3_DUR);
          stageProgress = THREE.MathUtils.clamp(s4Age / (10.0 * cfg.debrisLifetime), 0, 1);
          coreBlastMesh.visible = false;
          shockRingMesh.visible = false;
          shockRing2Mesh.visible = false;
          volumetricHaloMesh.visible = false;
          blastLight.intensity = Math.max(0, (1 - stageProgress) * 16);

          if (!stage4CloudFired) {
            stage4CloudFired = true;
            emitVolumetricDustBurst(
              epicenterPos,
              epicenterVel,
              Math.min(900, Math.round(620 * postFx.particleDensity)),
              seqTargetRadius * 7.5,
              1.6 * cfg.debrisVelocity,
              cfg.debrisLifetime,
            );
          }
        }
      }
    }

    // Advance Transient Planet Destruction Blasts (from attacks, collisions & planet absorptions)
    let activeTransientBlastPos: THREE.Vector3 | null = null;
    let maxTransientLight = 0;
    const glowFactor = THREE.MathUtils.clamp(cfg.plasmaGlow, 0.25, 2.8);
    const customTintActive = (cfg.plasmaColor || '#ff7a29').toLowerCase() !== '#ff7a29';

    for (let i = 0; i < transientBlasts.length; i++) {
      const tb = transientBlasts[i];
      if (!tb.active) continue;
      if (!cfg.paused) tb.age += dt;
      if (tb.age >= tb.maxAge) {
        tb.active = false;
        tb.coreMesh.visible = false;
        tb.haloMesh.visible = false;
        tb.ringMesh.visible = false;
        continue;
      }
      const p = tb.age / tb.maxAge;
      const blastTint = customTintActive ? _colPlasma : tb.color;
      const coreScale = tb.radius * (0.9 + Math.pow(p, 0.52) * 4.4 * tb.intensity);
      tb.coreMesh.visible = p < 0.85;
      tb.coreMesh.position.copy(tb.pos);
      tb.coreMesh.scale.setScalar(coreScale);
      tb.coreMat.uniforms.uTime.value = simElapsed;
      tb.coreMat.uniforms.uProgress.value = Math.min(1, p * 1.15);
      tb.coreMat.uniforms.uPlasmaColor.value.copy(blastTint);
      tb.coreMat.uniforms.uTempColor.value.copy(_colBlue).lerp(_colHot, 1.0 - tempNorm);
      tb.coreMat.uniforms.uGlow.value = glowFactor;

      tb.haloMesh.visible = postFx.volumetricLightingEnabled && p < 0.96;
      tb.haloMesh.position.copy(tb.pos);
      tb.haloMesh.scale.setScalar(coreScale * 1.62);
      tb.haloMat.uniforms.uTime.value = simElapsed;
      tb.haloMat.uniforms.uProgress.value = p;
      tb.haloMat.uniforms.uPlasmaColor.value.copy(blastTint);
      tb.haloMat.uniforms.uGlow.value = glowFactor;
      tb.haloMat.uniforms.uOpacityScale.value = Math.min(1.25, 0.85 * tb.intensity);

      const swT = THREE.MathUtils.clamp(p * 1.15 * cfg.shockwaveSpeed, 0, 1);
      const swR = Math.max(
        coreScale * 1.02,
        Math.min(
          tb.radius * (0.9 + swT * 4.8 * Math.min(tb.intensity, 1.75)),
          10.5,
        ),
      );
      tb.ringMesh.visible = swT < 0.98;
      tb.ringMesh.position.copy(tb.pos);
      tb.ringMesh.quaternion.copy(camera.quaternion);
      tb.ringMesh.scale.setScalar(swR);
      tb.ringMat.color.copy(_colHot).lerp(blastTint, swT);
      tb.ringMat.opacity = Math.pow(1 - swT, 1.4) * 0.78 * glowFactor;

      if (!seqActive && p < 0.75) {
        activeTransientBlastPos = tb.pos;
        blastPulseStrength = Math.max(blastPulseStrength, (1 - p / 0.75) * 0.85 * tb.intensity);
        shockwaveProgress = Math.max(shockwaveProgress, swT);
        shockwaveWorldRadius = Math.max(shockwaveWorldRadius, swR);
        const lightPower = (1 - p / 0.75) * 145 * tb.intensity * glowFactor;
        if (lightPower > maxTransientLight) {
          maxTransientLight = lightPower;
          blastLight.position.copy(tb.pos);
          blastLight.color.copy(_colHot).lerp(blastTint, p * 0.8);
          blastLight.intensity = lightPower;
        }
      }
    }
    if (!seqActive && maxTransientLight <= 0) {
      blastLight.intensity = 0;
    }

    // Advance & Render GPU-Instanced Geological Fragments in Multi-BH Gravitational Field
    const simStep = !cfg.paused ? dt : 0;
    let activeDebrisCount = 0;
    let dirtyFrags = false;
    hasTrackedFrag = false;

    const G_EFF = 56.0;
    const captureZone1 = Math.max(bh1HorizonR * 12.0, 26.0);
    const captureZone2 = Math.max(bh2HorizonR * 12.0, 26.0);
    for (let i = 0; i < MAX_FRAGMENTS; i++) {
      const f = fragments[i];
      if (!f.active) continue;
      dirtyFrags = true;

      if (simStep > 0) {
        f.age += simStep;
        if (f.age >= f.maxAge) {
          f.active = false;
          _scale.setScalar(0.0001);
          f.pos.set(0, 9999, 0);
          _mat4.compose(f.pos, _quat, _scale);
          fragMesh.setMatrixAt(i, _mat4);
          continue;
        }

        // Combined gravitational pull + tidal infall capture from Central BH, BH2, and Extra BHs
        _vA.copy(bh1Pos).sub(f.pos);
        const r1Sq = Math.max(_vA.lengthSq(), bh1HorizonR * bh1HorizonR * 1.4);
        const r1 = Math.sqrt(r1Sq);
        let nearestCapDist = r1;
        let nearestCapHor = bh1HorizonR;
        _vD.copy(_vA).divideScalar(r1);
        const prox1 = r1 < captureZone1 ? 1.0 - r1 / captureZone1 : 0;
        const a1 = ((G_EFF * bh1GravityMass) / r1Sq) * (1.0 + prox1 * 1.75);
        f.vel.addScaledVector(_vD, a1 * simStep);

        if (bh2Active) {
          _vB.copy(bh2Pos).sub(f.pos);
          const r2Sq = Math.max(_vB.lengthSq(), bh2HorizonR * bh2HorizonR * 1.4);
          const r2 = Math.sqrt(r2Sq);
          const prox2 = r2 < captureZone2 ? 1.0 - r2 / captureZone2 : 0;
          const a2 = ((G_EFF * bh2GravityMass) / r2Sq) * (1.0 + prox2 * 1.75);
          _vC.copy(_vB).divideScalar(r2);
          f.vel.addScaledVector(_vC, a2 * simStep);
          if (r2 < nearestCapDist) {
            nearestCapDist = r2;
            nearestCapHor = bh2HorizonR;
            _vD.copy(_vC);
          }

          if (r2 < bh2HorizonR * 1.15) {
            f.active = false;
            accretedCount += 1;
            _scale.setScalar(0.0001);
            f.pos.set(0, 9999, 0);
            _mat4.compose(f.pos, _quat, _scale);
            fragMesh.setMatrixAt(i, _mat4);
            continue;
          }
          if (r2 < bh2HorizonR * 4.5 && Math.abs(f.pos.y - bh2Pos.y) < 2.1) {
            f.vel.multiplyScalar(1 - Math.min(0.46 * simStep, 0.12));
            f.temp = Math.min(1, f.temp + simStep * 0.45);
          }
        }

        let absorbedExtra = false;
        for (let eIdx = 0; eIdx < activeExtraBhs.length; eIdx++) {
          const eb = activeExtraBhs[eIdx];
          _vB.copy(eb.pos).sub(f.pos);
          const reSq = Math.max(_vB.lengthSq(), eb.horizonR * eb.horizonR * 1.4);
          const re = Math.sqrt(reSq);
          if (re < eb.horizonR * 1.15) {
            absorbedExtra = true;
            break;
          }
          const eZone = Math.max(eb.horizonR * 12.0, 26.0);
          const proxE = re < eZone ? 1.0 - re / eZone : 0;
          const ae = ((G_EFF * eb.gravityMass) / reSq) * (1.0 + proxE * 1.75);
          _vC.copy(_vB).divideScalar(re);
          f.vel.addScaledVector(_vC, ae * simStep);
          if (re < nearestCapDist) {
            nearestCapDist = re;
            nearestCapHor = eb.horizonR;
            _vD.copy(_vC);
          }
        }
        if (absorbedExtra) {
          f.active = false;
          accretedCount += 1;
          _scale.setScalar(0.0001);
          f.pos.set(0, 9999, 0);
          _mat4.compose(f.pos, _quat, _scale);
          fragMesh.setMatrixAt(i, _mat4);
          continue;
        }

        if (r1 < bh1HorizonR * 1.15) {
          f.active = false;
          accretedCount += 1;
          _scale.setScalar(0.0001);
          f.pos.set(0, 9999, 0);
          _mat4.compose(f.pos, _quat, _scale);
          fragMesh.setMatrixAt(i, _mat4);
          continue;
        }

        // Smooth gravitational capture inside BH zone: brake outward explosion momentum & curl into spiral infall
        const domCapZone = Math.max(nearestCapHor * 12.0, 26.0);
        if (nearestCapDist < domCapZone) {
          const capT = 1.0 - nearestCapDist / domCapZone;
          const outwardRad = -f.vel.dot(_vD);
          if (outwardRad > 0) {
            const brake = Math.min(outwardRad, outwardRad * (1.4 + capT * 3.8) * simStep);
            f.vel.addScaledVector(_vD, brake);
          }
          _tanDir.crossVectors(_unitY, _vD);
          if (_tanDir.lengthSq() > 0.0001) {
            _tanDir.normalize();
            f.vel.addScaledVector(_tanDir, (0.85 + capT * 2.4) * simStep);
          }
        }

        // Accretion capture drag & frictional heating near central BH disk
        if (r1 < bh1HorizonR * 4.5 && Math.abs(f.pos.y - bh1Pos.y) < 2.1) {
          f.vel.multiplyScalar(1 - Math.min(0.42 * simStep, 0.12));
          f.temp = Math.min(1, f.temp + simStep * 0.42);
        } else {
          f.temp = Math.max(0, f.temp - simStep * (f.tier === 0 ? 0.065 : 0.12) / Math.max(cfg.debrisLifetime, 0.4));
        }

        f.pos.addScaledVector(f.vel, simStep);
        f.rot.addScaledVector(f.rotVel, simStep);
      }

      activeDebrisCount += 1;
      if (!hasTrackedFrag && f.tier === 0) {
        trackedFragPos.copy(f.pos);
        hasTrackedFrag = true;
      }

      // Distance-based LOD thinning for tiny shrapnel far from camera
      const camDist = f.pos.distanceTo(camera.position);
      const lodScale =
        postFx.particleLodEnabled && f.tier === 2 && camDist > 95
          ? Math.max(0, 1.0 - (camDist - 95) / 80)
          : 1.0;

      const lifeT = f.age / f.maxAge;
      const shrink = lifeT > 0.78 ? 1.0 - (lifeT - 0.78) / 0.22 : 1.0;
      _euler.set(f.rot.x, f.rot.y, f.rot.z);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.001, f.baseScale * shrink * lodScale));
      _mat4.compose(f.pos, _quat, _scale);
      fragMesh.setMatrixAt(i, _mat4);

      // Multi-band thermal gradient: white-hot -> plasma/planet tint -> crimson -> dark metallic basalt
      if (f.temp > 0.65) {
        _col.copy(f.hasCustomColor ? f.customColor : _colPlasma).lerp(_colHot, (f.temp - 0.65) / 0.35);
      } else if (f.temp > 0.25) {
        _col.copy(_colRed).lerp(f.hasCustomColor ? f.customColor : _colPlasma, (f.temp - 0.25) / 0.4);
      } else {
        _col.copy(_colCool).lerp(f.hasCustomColor ? f.customColor : _colRed, f.temp / 0.25);
        _col.offsetHSL(0, 0, f.metalnessTint * 0.08);
      }
      fragMesh.setColorAt(i, _col);
    }
    if (dirtyFrags) {
      fragMesh.instanceMatrix.needsUpdate = true;
      if (fragMesh.instanceColor) fragMesh.instanceColor.needsUpdate = true;
    }

    // Advance Plasma & Smooth Keplerian Tidal Accretion Stream Particles
    let dirtyPlasma = false;
    plasmaMat.uniforms.uGlow.value = cfg.plasmaGlow;
    for (let i = 0; i < MAX_PLASMA_PARTICLES; i++) {
      const p = plasmaPool[i];
      if (!p.active) continue;
      dirtyPlasma = true;

      if (simStep > 0) {
        p.age += simStep;
        if (p.age >= p.maxAge) {
          p.active = false;
          plasmaAlphas[i] = 0;
          continue;
        }
        // Combined multi-BH attraction + smooth curved Keplerian spiral shear
        _vA.copy(bh1Pos).sub(p.pos);
        const r1Sq = Math.max(_vA.lengthSq(), 3.2);
        const r1 = Math.sqrt(r1Sq);
        let domDist = r1;
        let domHor = bh1HorizonR;
        _vD.copy(_vA).divideScalar(r1);
        const streamBoost1 = p.kind === 1 ? 1.38 : 0.95;
        p.vel.addScaledVector(_vD, ((G_EFF * streamBoost1 * bh1GravityMass) / r1Sq) * simStep);

        if (bh2Active) {
          _vB.copy(bh2Pos).sub(p.pos);
          const r2Sq = Math.max(_vB.lengthSq(), 3.2);
          const r2 = Math.sqrt(r2Sq);
          _vC.copy(_vB).divideScalar(r2);
          p.vel.addScaledVector(_vC, ((G_EFF * streamBoost1 * bh2GravityMass) / r2Sq) * simStep);
          if (r2 < domDist) {
            domDist = r2;
            domHor = bh2HorizonR;
            _vD.copy(_vC);
          }
          if (r2 < bh2HorizonR * 1.05) {
            p.active = false;
            plasmaAlphas[i] = 0;
            continue;
          }
        }
        let hitExtraBh = false;
        for (let eIdx = 0; eIdx < activeExtraBhs.length; eIdx++) {
          const eb = activeExtraBhs[eIdx];
          _vB.copy(eb.pos).sub(p.pos);
          const reSq = Math.max(_vB.lengthSq(), 3.2);
          const re = Math.sqrt(reSq);
          if (re < eb.horizonR * 1.05) {
            hitExtraBh = true;
            break;
          }
          _vC.copy(_vB).divideScalar(re);
          p.vel.addScaledVector(_vC, ((G_EFF * streamBoost1 * eb.gravityMass) / reSq) * simStep);
          if (re < domDist) {
            domDist = re;
            domHor = eb.horizonR;
            _vD.copy(_vC);
          }
        }
        if (hitExtraBh || r1 < bh1HorizonR * 1.05) {
          p.active = false;
          plasmaAlphas[i] = 0;
          continue;
        }

        // Smooth curved Keplerian accretion spiral (zero sinusoidal jitter)
        _tanDir.crossVectors(_unitY, _vD);
        if (_tanDir.lengthSq() > 0.0001) {
          _tanDir.normalize();
          if (p.kind === 1) {
            const desiredOrb = Math.sqrt((G_EFF * Math.max(bh1GravityMass, 0.8)) / Math.max(domDist, domHor * 1.25));
            const infallSpd = desiredOrb * (0.48 + 0.35 * THREE.MathUtils.clamp(1.0 - domDist / Math.max(domHor * 10.0, 22.0), 0, 1));
            _vE.copy(_tanDir).multiplyScalar(desiredOrb * 0.72).addScaledVector(_vD, infallSpd);
            const blend = 1 - Math.exp(-simStep * 2.8);
            p.vel.lerp(_vE, blend);
          } else {
            p.vel.addScaledVector(_tanDir, 1.35 * p.swirlSign * simStep);
            if (domDist < Math.max(domHor * 11.0, 24.0)) {
              const outRad = -p.vel.dot(_vD);
              if (outRad > 0) p.vel.addScaledVector(_vD, Math.min(outRad, outRad * 2.4 * simStep));
            }
          }
        }
        p.pos.addScaledVector(p.vel, simStep);
      }

      const lifeT = p.age / p.maxAge;
      const camD = p.pos.distanceTo(camera.position);
      const lodF = postFx.particleLodEnabled && camD > 110 ? Math.max(0.25, 1.0 - (camD - 110) / 140) : 1.0;

      plasmaPositions[i * 3] = p.pos.x;
      plasmaPositions[i * 3 + 1] = p.pos.y;
      plasmaPositions[i * 3 + 2] = p.pos.z;
      plasmaSizes[i] = p.baseSize * (1.0 + lifeT * 0.65) * lodF;
      plasmaAlphas[i] = (1.0 - Math.pow(lifeT, 1.5)) * (p.kind === 1 ? 0.76 : 0.62) * lodF;

      if (p.hasCustomColor && p.kind === 1) {
        if (lifeT < 0.35) {
          _col.copy(p.customColor).lerp(_colHot, lifeT * 0.8);
        } else {
          _col.copy(_colHot).lerp(_colPlasma, (lifeT - 0.35) / 0.65);
        }
      } else if (lifeT < 0.28) {
        _col.copy(_colHot).lerp(p.hasCustomColor ? p.customColor : _colPlasma, lifeT / 0.28);
        if (tempNorm > 0.55) _col.lerp(_colBlue, (tempNorm - 0.55) * 0.65);
      } else {
        _col.copy(p.hasCustomColor ? p.customColor : _colPlasma).lerp(_colRed, (lifeT - 0.28) / 0.72);
      }
      plasmaColors[i * 3] = _col.r;
      plasmaColors[i * 3 + 1] = _col.g;
      plasmaColors[i * 3 + 2] = _col.b;
    }
    if (dirtyPlasma) {
      plasmaGeo.attributes.position.needsUpdate = true;
      plasmaGeo.attributes.aColor.needsUpdate = true;
      plasmaGeo.attributes.aSize.needsUpdate = true;
      plasmaGeo.attributes.aAlpha.needsUpdate = true;
    }

    // Advance Volumetric 3D Dust Nebula Clouds
    let dirtyDust = false;
    for (let i = 0; i < MAX_VOLUMETRIC_CLOUDS; i++) {
      const d = dustPool[i];
      if (!d.active) continue;
      dirtyDust = true;

      if (simStep > 0) {
        d.age += simStep;
        if (d.age >= d.maxAge) {
          d.active = false;
          dustAlphas[i] = 0;
          continue;
        }
        _vA.copy(bh1Pos).sub(d.pos);
        const r1Sq = Math.max(_vA.lengthSq(), 6.0);
        const r1 = Math.sqrt(r1Sq);
        if (r1 < bh1HorizonR * 1.1) {
          d.active = false;
          dustAlphas[i] = 0;
          continue;
        }
        d.vel.addScaledVector(_vA, ((G_EFF * 0.55 * bh1GravityMass) / (r1Sq * r1)) * simStep);
        if (bh2Active) {
          _vB.copy(bh2Pos).sub(d.pos);
          const r2Sq = Math.max(_vB.lengthSq(), 6.0);
          const r2 = Math.sqrt(r2Sq);
          if (r2 < bh2HorizonR * 1.1) {
            d.active = false;
            dustAlphas[i] = 0;
            continue;
          }
          d.vel.addScaledVector(_vB, ((G_EFF * 0.55 * bh2GravityMass) / (r2Sq * r2)) * simStep);
        }
        for (let eIdx = 0; eIdx < activeExtraBhs.length; eIdx++) {
          const eb = activeExtraBhs[eIdx];
          _vB.copy(eb.pos).sub(d.pos);
          const reSq = Math.max(_vB.lengthSq(), 6.0);
          const re = Math.sqrt(reSq);
          if (re < eb.horizonR * 1.1) {
            d.active = false;
            dustAlphas[i] = 0;
            break;
          }
          d.vel.addScaledVector(_vB, ((G_EFF * 0.55 * eb.gravityMass) / (reSq * re)) * simStep);
        }
        if (!d.active) continue;
        d.vel.multiplyScalar(1 - Math.min(0.18 * simStep, 0.08));
        d.pos.addScaledVector(d.vel, simStep);
      }

      const lifeT = d.age / d.maxAge;
      const camD = d.pos.distanceTo(camera.position);
      const lodF = postFx.particleLodEnabled && camD > 135 ? Math.max(0.25, 1.0 - (camD - 135) / 180) : 1.0;

      dustPositions[i * 3] = d.pos.x;
      dustPositions[i * 3 + 1] = d.pos.y;
      dustPositions[i * 3 + 2] = d.pos.z;
      dustSizes[i] = d.baseSize * (0.9 + lifeT * 1.45);
      dustAlphas[i] = Math.sin(Math.min(1, lifeT * 4.0) * Math.PI * 0.5) * (1.0 - Math.pow(lifeT, 1.6)) * 0.24 * lodF;

      _col.copy(_colPlasma).lerp(_colRed, Math.min(1, lifeT * 1.4)).lerp(_colCool, Math.max(0, (lifeT - 0.35) / 0.65));
      dustColors[i * 3] = _col.r;
      dustColors[i * 3 + 1] = _col.g;
      dustColors[i * 3 + 2] = _col.b;
    }
    if (dirtyDust) {
      dustGeo.attributes.position.needsUpdate = true;
      dustGeo.attributes.aColor.needsUpdate = true;
      dustGeo.attributes.aSize.needsUpdate = true;
      dustGeo.attributes.aAlpha.needsUpdate = true;
    }

    return {
      status: {
        active: seqActive,
        paused: cfg.paused,
        targetBodyId: seqTargetId,
        targetLabel: seqTargetLabel,
        currentStage,
        stageProgress,
        elapsed: seqElapsed,
        debrisActiveCount: activeDebrisCount,
        accretedCount,
        tidalStress: tidalStressVal,
      },
      blastWorldPos: seqActive && currentStage === 2 ? epicenterPos : activeTransientBlastPos,
      blastPulseStrength,
      shockwaveProgress,
      shockwaveWorldRadius,
    };
  }

  function getTrackedDebrisWorldPos(out: THREE.Vector3): boolean {
    if (hasTrackedFrag) {
      out.copy(trackedFragPos);
      return true;
    }
    if (seqActive) {
      out.copy(epicenterPos);
      return true;
    }
    return false;
  }

  function setPixelRatio(pr: number) {
    plasmaMat.uniforms.uPixelRatio.value = pr;
    dustMat.uniforms.uPixelRatio.value = pr;
  }

  function dispose() {
    fractureGeo.dispose();
    fractureMat.dispose();
    atmoSwirlGeo.dispose();
    atmoSwirlMat.dispose();
    coreBlastGeo.dispose();
    coreBlastMat.dispose();
    volumetricHaloGeo.dispose();
    volumetricHaloMat.dispose();
    shockRingGeo.dispose();
    shockRingMat.dispose();
    (shockRing2Mesh.material as THREE.Material).dispose();
    fragGeo.dispose();
    fragMat.dispose();
    fragMesh.dispose();
    plasmaGeo.dispose();
    plasmaMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    gasSiphonGeo.dispose();
    for (let i = 0; i < gasSiphonPool.length; i++) {
      gasSiphonPool[i].mat.dispose();
    }
    for (let i = 0; i < transientBlasts.length; i++) {
      transientBlasts[i].coreMat.dispose();
      transientBlasts[i].haloMat.dispose();
      transientBlasts[i].ringMat.dispose();
    }
    scene.remove(rootGroup);
  }

  function prewarm(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    targetScene: THREE.Scene,
  ) {
    const prevVis = rootGroup.visible;
    rootGroup.visible = true;
    renderer.compile(rootGroup, camera, targetScene);
    rootGroup.visible = prevVis;
  }

  return {
    syncConfig,
    triggerExplosionSequence,
    jumpToStage,
    restoreExplosionTarget,
    emitPlanetDestructionExplosion,
    emitPlanetImpactSpall,
    update,
    getTrackedDebrisWorldPos,
    setPixelRatio,
    prewarm,
    dispose,
  };
}
