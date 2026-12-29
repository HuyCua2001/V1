import * as THREE from 'three';
import type { GraphicsQualityTier } from './types';

export interface CosmicBackgroundInitParams {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  initialQuality: GraphicsQualityTier;
  initialPixelRatio: number;
}

export interface CosmicBackgroundSyncState {
  quality: GraphicsQualityTier;
  showMilkyWay: boolean;
  backgroundEnabled: boolean;
  glowingStarsEnabled: boolean;
  starBrightness?: number;
  volumetricEnabled: boolean;
  particleDensity: number;
}

export interface CosmicBackgroundRuntimeInfo {
  adaptiveScale: number;
  emaFps: number;
  activeMilkyWayStars: number;
  activeStarfieldStars: number;
  activeNebulaCount: number;
  activeGalaxyCount: number;
}

export interface CosmicBackgroundSystem {
  syncState: (state: CosmicBackgroundSyncState) => void;
  setPixelRatio: (pixelRatio: number) => void;
  update: (
    rawDt: number,
    simElapsed: number,
    cameraPosition: THREE.Vector3,
  ) => void;
  getRuntimeInfo: () => CosmicBackgroundRuntimeInfo;
  dispose: () => void;
}

interface HardwareBackgroundProfile {
  maxMilkyWayStars: number;
  maxNebulaPuffs: number;
  maxDustRiftPuffs: number;
  maxNearStars: number;
  maxMidStars: number;
  maxFarStars: number;
  maxHeroStars: number;
  maxMidGalaxies: number;
  maxFarGalaxies: number;
  nebulaTexSize: number;
  starSpriteSize: number;
  domeSegmentsW: number;
  domeSegmentsH: number;
}

interface TierPreset {
  qualityFactor: number;
  mwStarRatio: number;
  nebulaRatio: number;
  dustRatio: number;
  starRatio: number;
  galaxyRatio: number;
  volumetricLevel: number;
  parallaxWeight: number;
  aaSharpen: number;
  ditherStrength: number;
  domeOpacity: number;
  nebulaShellStrength: number;
}

const TIER_PRESETS: Record<GraphicsQualityTier, TierPreset> = {
  low: {
    qualityFactor: 0.22,
    mwStarRatio: 0.08,
    nebulaRatio: 0.16,
    dustRatio: 0.14,
    starRatio: 0.12,
    galaxyRatio: 0.2,
    volumetricLevel: 0.16,
    parallaxWeight: 0.25,
    aaSharpen: 0.0,
    ditherStrength: 0.0,
    domeOpacity: 0.88,
    nebulaShellStrength: 0.18,
  },
  medium_high: {
    qualityFactor: 0.54,
    mwStarRatio: 0.32,
    nebulaRatio: 0.44,
    dustRatio: 0.45,
    starRatio: 0.36,
    galaxyRatio: 0.5,
    volumetricLevel: 0.54,
    parallaxWeight: 0.62,
    aaSharpen: 0.45,
    ditherStrength: 0.45,
    domeOpacity: 0.96,
    nebulaShellStrength: 0.52,
  },
  high: {
    qualityFactor: 0.82,
    mwStarRatio: 0.68,
    nebulaRatio: 0.78,
    dustRatio: 0.78,
    starRatio: 0.72,
    galaxyRatio: 0.82,
    volumetricLevel: 0.84,
    parallaxWeight: 0.88,
    aaSharpen: 0.82,
    ditherStrength: 0.85,
    domeOpacity: 1.0,
    nebulaShellStrength: 0.82,
  },
  ultra: {
    qualityFactor: 1.0,
    mwStarRatio: 1.0,
    nebulaRatio: 1.0,
    dustRatio: 1.0,
    starRatio: 1.0,
    galaxyRatio: 1.0,
    volumetricLevel: 1.0,
    parallaxWeight: 1.0,
    aaSharpen: 1.0,
    ditherStrength: 1.0,
    domeOpacity: 1.0,
    nebulaShellStrength: 1.0,
  },
};

function createSeededRng(seedInit: number): () => number {
  let state = seedInit >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2d(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const n00 = hash2d(ix, iy, seed);
  const n10 = hash2d(ix + 1, iy, seed);
  const n01 = hash2d(ix, iy + 1, seed);
  const n11 = hash2d(ix + 1, iy + 1, seed);
  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return nx0 + (nx1 - nx0) * uy;
}

function fbm2d(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2d(x * freq, y * freq, seed + i * 73);
    norm += amp;
    freq *= 2.07;
    amp *= 0.49;
  }
  return sum / norm;
}

function detectHardwareProfile(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): HardwareBackgroundProfile {
  const maxTex = renderer.capabilities.maxTextureSize || 2048;
  const cores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;

  if (isSoftwareGl) {
    return {
      maxMilkyWayStars: 48000,
      maxNebulaPuffs: 160,
      maxDustRiftPuffs: 72,
      maxNearStars: 3200,
      maxMidStars: 5200,
      maxFarStars: 5600,
      maxHeroStars: 72,
      maxMidGalaxies: 12,
      maxFarGalaxies: 14,
      nebulaTexSize: 256,
      starSpriteSize: 64,
      domeSegmentsW: 40,
      domeSegmentsH: 28,
    };
  }

  const highCap = maxTex >= 8192 && cores >= 4;
  return {
    maxMilkyWayStars: highCap ? 185000 : 125000,
    maxNebulaPuffs: highCap ? 520 : 380,
    maxDustRiftPuffs: highCap ? 180 : 130,
    maxNearStars: highCap ? 7200 : 5200,
    maxMidStars: highCap ? 12000 : 8800,
    maxFarStars: highCap ? 12800 : 9600,
    maxHeroStars: highCap ? 180 : 120,
    maxMidGalaxies: 18,
    maxFarGalaxies: 24,
    nebulaTexSize: maxTex >= 4096 ? 512 : 384,
    starSpriteSize: 128,
    domeSegmentsW: 64,
    domeSegmentsH: 40,
  };
}

function createOpticalStarSpriteTexture(
  renderer: THREE.WebGLRenderer,
  size: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = (size - 1) * 0.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const edgeMask = r >= 0.98 ? 0 : Math.pow(Math.max(0, 1 - r / 0.98), 1.45);
      const airyCore = Math.exp(-r * r * 36.0);
      const halo = Math.exp(-r * 6.2) * 0.34;
      const intensity = Math.min(1, (airyCore + halo) * edgeMask);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(intensity * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createFilamentNebulaTexture(
  renderer: THREE.WebGLRenderer,
  targetSize: number,
): THREE.CanvasTexture {
  const workSize = Math.min(224, targetSize);
  const workCanvas = document.createElement('canvas');
  workCanvas.width = workSize;
  workCanvas.height = workSize;
  const wCtx = workCanvas.getContext('2d')!;
  const img = wCtx.createImageData(workSize, workSize);
  const data = img.data;
  const half = (workSize - 1) * 0.5;

  for (let y = 0; y < workSize; y++) {
    for (let x = 0; x < workSize; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const r = Math.sqrt(nx * nx + ny * ny);
      if (r >= 0.98) {
        const i4 = (y * workSize + x) * 4;
        data[i4] = 0;
        data[i4 + 1] = 0;
        data[i4 + 2] = 0;
        data[i4 + 3] = 0;
        continue;
      }

      const wx = fbm2d(nx * 2.4 + 4.1, ny * 2.4 - 1.7, 307, 3);
      const wy = fbm2d(nx * 2.4 - 2.3, ny * 2.4 + 5.8, 619, 3);
      const base = fbm2d((nx + (wx - 0.5) * 0.85) * 3.1, (ny + (wy - 0.5) * 0.85) * 3.1, 911, 4);
      const rVal = fbm2d(nx * 4.5 + wx * 1.4, ny * 4.5 + wy * 1.4, 1423, 3) * 2.0 - 1.0;
      const ridge = 1.0 - Math.sqrt(rVal * rVal + 0.04);
      const radialEnv =
        r >= 0.88 ? 0 : Math.exp(-r * r * 4.2) * Math.pow(Math.max(0, 1 - r / 0.88), 1.85);
      const cloud = Math.max(0, base * 0.62 + Math.pow(Math.max(0, ridge), 1.6) * 0.38 - 0.14) * radialEnv;
      const alpha = Math.min(1, cloud * 1.15);

      const idx = (y * workSize + x) * 4;
      const lum = Math.round(220 + Math.min(35, Math.max(0, ridge) * 35));
      data[idx] = lum;
      data[idx + 1] = lum;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  wCtx.putImageData(img, 0, 0);

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetSize;
  finalCanvas.height = targetSize;
  const fCtx = finalCanvas.getContext('2d')!;
  fCtx.imageSmoothingEnabled = true;
  fCtx.imageSmoothingQuality = 'high';
  fCtx.drawImage(workCanvas, 0, 0, targetSize, targetSize);

  const tex = new THREE.CanvasTexture(finalCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createDarkDustPuffTexture(
  renderer: THREE.WebGLRenderer,
  size: number,
): THREE.CanvasTexture {
  const work = 128;
  const wc = document.createElement('canvas');
  wc.width = work;
  wc.height = work;
  const wCtx = wc.getContext('2d')!;
  const img = wCtx.createImageData(work, work);
  const data = img.data;
  const half = (work - 1) * 0.5;

  for (let y = 0; y < work; y++) {
    for (let x = 0; x < work; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const r = Math.sqrt(nx * nx + ny * ny);
      const env =
        r >= 0.86 ? 0 : Math.exp(-r * r * 4.4) * Math.pow(Math.max(0, 1 - r / 0.86), 1.85);
      const w = fbm2d(nx * 2.8 + 1.9, ny * 2.8 - 3.2, 4817, 3);
      const a = Math.min(1, Math.max(0, (w - 0.16) * 1.1) * env);
      const idx = (y * work + x) * 4;
      data[idx] = 8;
      data[idx + 1] = 10;
      data[idx + 2] = 20;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  wCtx.putImageData(img, 0, 0);

  const fc = document.createElement('canvas');
  fc.width = size;
  fc.height = size;
  const fCtx = fc.getContext('2d')!;
  fCtx.imageSmoothingEnabled = true;
  fCtx.drawImage(wc, 0, 0, size, size);

  const tex = new THREE.CanvasTexture(fc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/**
 * Astronomical Blackbody-style stellar color distribution (natural balanced tone).
 */
function sampleStellarColor(rand: () => number, out: THREE.Color, coreBias = 0): void {
  const pick = rand();
  if (coreBias > 0.35 && pick < 0.42) {
    // Warm galactic bulge / K-giant gold-cream
    out.setRGB(1.0, 0.89 - rand() * 0.12, 0.72 - rand() * 0.15);
    return;
  }
  if (pick < 0.24) {
    // Hot O/B blue-white
    out.setRGB(0.72 + rand() * 0.18, 0.86 + rand() * 0.12, 1.0);
  } else if (pick < 0.62) {
    // A/F crisp pure starlight white-ice
    out.setRGB(0.93 + rand() * 0.07, 0.95 + rand() * 0.05, 1.0);
  } else if (pick < 0.84) {
    // G/K warm pale gold-white
    out.setRGB(1.0, 0.91 + rand() * 0.07, 0.76 + rand() * 0.14);
  } else if (pick < 0.94) {
    // K/M amber-orange giant
    out.setRGB(1.0, 0.76 + rand() * 0.12, 0.56 + rand() * 0.14);
  } else {
    // Subtle H-II / rose-lavender star cluster tint
    out.setRGB(0.96, 0.78 + rand() * 0.12, 0.92 + rand() * 0.08);
  }
}

/**
 * Natural Glowing Stars color distribution:
 * Pure white, pale blue, blue-white, and pale warm yellow.
 */
function sampleGlowingStarColor(rand: () => number, out: THREE.Color): void {
  const pick = rand();
  if (pick < 0.34) {
    // Pure crisp white
    const t = 0.95 + rand() * 0.05;
    out.setRGB(t, t + (1 - t) * 0.35, 1.0);
  } else if (pick < 0.60) {
    // Blue-white starlight
    out.setRGB(0.84 + rand() * 0.10, 0.92 + rand() * 0.07, 1.0);
  } else if (pick < 0.82) {
    // Pale ice-blue
    out.setRGB(0.68 + rand() * 0.15, 0.84 + rand() * 0.11, 1.0);
  } else {
    // Pale warm yellow
    out.setRGB(1.0, 0.93 + rand() * 0.05, 0.76 + rand() * 0.14);
  }
}

function createMilkyWayDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uQualityFactor: { value: 0.54 },
      uVolumetricLevel: { value: 0.54 },
      uOpacity: { value: 1.0 },
      uDitherStrength: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uQualityFactor;
      uniform float uVolumetricLevel;
      uniform float uOpacity;
      uniform float uDitherStrength;
      varying vec3 vLocalPos;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, u.x);
        float nx10 = mix(n010, n110, u.x);
        float nx01 = mix(n001, n101, u.x);
        float nx11 = mix(n011, n111, u.x);
        return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
      }

      mat3 makeOctRot() {
        return mat3(
           0.80, -0.48,  0.36,
           0.52,  0.84, -0.14,
          -0.30,  0.26,  0.92
        );
      }

      float fbm5(vec3 p, float octaveBudget) {
        mat3 rot = makeOctRot();
        float sum = 0.0;
        float norm = 0.0;
        float amp = 0.52;
        vec3 q = p;
        for (int i = 0; i < 5; i++) {
          float activeW = step(float(i), octaveBudget);
          sum += activeW * amp * noise3(q);
          norm += activeW * amp;
          q = (rot * q) * 2.06 + vec3(13.7, -7.3, 19.1);
          amp *= 0.49;
        }
        return sum / max(norm, 0.001);
      }

      float microStarLayer(vec3 p, float threshold) {
        vec3 cell = floor(p);
        vec3 f = fract(p);
        float rnd = hash31(cell);
        if (rnd < threshold) return 0.0;
        vec3 center = vec3(
          0.25 + 0.50 * fract(rnd * 17.31),
          0.25 + 0.50 * fract(rnd * 43.17),
          0.25 + 0.50 * fract(rnd * 91.73)
        );
        float d = length(f - center);
        float disk = exp(-d * d * 115.0) * smoothstep(0.22, 0.04, d);
        return disk * smoothstep(threshold, 0.996, rnd);
      }

      void main() {
        mat3 rot = makeOctRot();
        vec3 dir = normalize(vLocalPos);
        float lat = dir.y;
        float lon = atan(dir.z, dir.x);
        float octaveBudget = 1.4 + uVolumetricLevel * 3.5;

        // Large-scale warped galactic structure
        vec3 warpSample = dir * 3.1 + vec3(uTime * 0.0008, -uTime * 0.0005, 0.0);
        float warpN = fbm5(warpSample, octaveBudget);
        float detailN = fbm5(dir * 7.6 + vec3(warpN * 1.4), octaveBudget);
        float fineN = mix(detailN, noise3((rot * dir) * 15.8 + vec3(detailN * 1.1)), clamp(uVolumetricLevel, 0.0, 1.0));

        // Galactic core direction & elliptical bulge
        vec3 coreDir = normalize(vec3(0.92, 0.0, 0.39));
        float coreDot = max(dot(dir, coreDir), 0.0);
        float coreBulge = pow(coreDot, 3.6) * exp(-lat * lat * 16.5);
        float coreHalo = pow(coreDot, 1.8) * exp(-lat * lat * 5.2);

        // Spiral arms along galactic band (major + secondary arms + Cygnus/Sagittarius clouds)
        float armWave = 0.56 + 0.44 * cos(lon * 2.0 - 0.65 + warpN * 1.9);
        float spurWave = 0.70 + 0.30 * sin(lon * 3.0 + 1.8 - detailN * 2.4);
        float bandWidth = 11.5 + 8.5 * (1.0 - coreBulge * 0.55);
        float bandMask = exp(-lat * lat * bandWidth);
        float wideHaloMask = exp(-lat * lat * 2.6);

        float starCloud = bandMask * armWave * spurWave * (0.45 + 0.85 * warpN) * (0.62 + 0.52 * detailN);
        float unresolvedShimmer = 0.0;
        if (uQualityFactor > 0.35) {
          float microA = microStarLayer(dir * 95.0, 0.74);
          float microB = microStarLayer((rot * dir) * 165.0, 0.80);
          unresolvedShimmer = (microA * 0.55 + microB * 0.75) * (bandMask * 0.88 + wideHaloMask * 0.12) * smoothstep(0.35, 1.0, uQualityFactor);
        }

        // Dark interstellar dust lanes (smooth organic filaments carving through core & inner band)
        float riftFbm = fbm5(dir * 9.5 + vec3(warpN * 2.2, 0.4, -0.7), octaveBudget) * 2.0 - 1.0;
        float riftNoise = 1.0 - sqrt(riftFbm * riftFbm + 0.035);
        float fineRiftV = fineN * 2.0 - 1.0;
        float riftFine = 1.0 - sqrt(fineRiftV * fineRiftV + 0.04);
        float riftBand = exp(-lat * lat * (95.0 - 30.0 * warpN));
        float dustMask = clamp(riftBand * (0.55 * pow(max(0.0, riftNoise), 1.45) + 0.45 * pow(max(0.0, riftFine), 1.7)) * (0.75 + 0.5 * coreDot), 0.0, 0.92);
        float dustAtten = mix(1.0, 1.0 - dustMask * 0.82, 0.42 + 0.58 * uVolumetricLevel);

        // Astronomical Balanced Palette
        vec3 deepSpace = vec3(0.005, 0.009, 0.022) + vec3(0.011, 0.020, 0.044) * wideHaloMask * warpN;
        vec3 coreGold = vec3(1.00, 0.86, 0.64);
        vec3 armBlueWhite = vec3(0.74, 0.85, 1.00);
        vec3 armCerulean = vec3(0.34, 0.56, 0.92);
        vec3 nebulaRose = vec3(0.68, 0.38, 0.62);
        vec3 warmDustTint = vec3(0.38, 0.24, 0.16);

        vec3 bandColor = mix(armCerulean, armBlueWhite, clamp(detailN * 1.15, 0.0, 1.0));
        bandColor = mix(bandColor, coreGold, clamp(coreBulge * 1.35 + coreHalo * 0.35, 0.0, 0.92));
        float h2Knots = smoothstep(0.58, 0.85, detailN) * bandMask;
        bandColor = mix(bandColor, nebulaRose, h2Knots * 0.32 * uVolumetricLevel);

        vec3 galacticEmission = bandColor * (starCloud * 0.56 + coreBulge * 0.44 + coreHalo * 0.12);
        galacticEmission += mix(armBlueWhite, coreGold, coreBulge) * unresolvedShimmer * 0.28;
        galacticEmission += warmDustTint * dustMask * bandMask * 0.14 * uVolumetricLevel;

        vec3 finalRgb = deepSpace + galacticEmission * dustAtten;
        finalRgb *= (0.78 + 0.24 * uVolumetricLevel);

        // Screen-space dither to eliminate dark-sky gradient banding in High/Ultra
        if (uDitherStrength > 0.01) {
          float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          finalRgb = max(vec3(0.0), finalRgb + dither * (1.25 * uDitherStrength));
        }

        gl_FragColor = vec4(finalRgb, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    blending: THREE.NormalBlending,
  });
}

function createNebulaDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVolumetricLevel: { value: 0.54 },
      uOpacity: { value: 0.52 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVolumetricLevel;
      uniform float uOpacity;
      varying vec3 vLocalPos;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
          mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
          u.z
        );
      }

      float fbm4(vec3 p, float octaveBudget) {
        mat3 rot = mat3(
           0.80, -0.48,  0.36,
           0.52,  0.84, -0.14,
          -0.30,  0.26,  0.92
        );
        float sum = 0.0;
        float norm = 0.0;
        float amp = 0.54;
        vec3 q = p;
        for (int i = 0; i < 4; i++) {
          float w = step(float(i), octaveBudget);
          sum += w * amp * noise3(q);
          norm += w * amp;
          q = (rot * q) * 2.12 + vec3(-9.4, 11.2, 5.7);
          amp *= 0.48;
        }
        return sum / max(norm, 0.001);
      }

      void main() {
        vec3 dir = normalize(vLocalPos);
        float budget = 1.2 + uVolumetricLevel * 2.6;
        vec3 drift = vec3(uTime * 0.0045, -uTime * 0.003, uTime * 0.0038);

        float f1 = fbm4(dir * 2.3 + drift, budget);
        float f2 = fbm4(dir * 4.4 - drift * 0.7 + vec3(f1 * 1.3), budget);
        float filBase = f2 * 2.0 - 1.0;
        float filament = max(0.0, 1.0 - sqrt(filBase * filBase + 0.04));

        float cloudA = smoothstep(0.47, 0.82, f1) * (0.45 + 0.55 * filament);
        float cloudB = smoothstep(0.54, 0.86, f2) * smoothstep(0.32, 0.75, f1);

        // Balanced astronomical emission & reflection nebula hues
        vec3 cosmicBlue = vec3(0.18, 0.38, 0.78);
        vec3 cosmicViolet = vec3(0.44, 0.25, 0.62);
        vec3 hydrogenRose = vec3(0.76, 0.30, 0.44);
        vec3 amberScatter = vec3(0.74, 0.48, 0.26);

        float hueMix = fbm4(dir * 1.9 + vec3(5.2, -3.4, 2.1), budget);
        vec3 colA = mix(cosmicBlue, cosmicViolet, smoothstep(0.35, 0.68, hueMix));
        vec3 colB = mix(hydrogenRose, amberScatter, smoothstep(0.42, 0.78, f1));

        vec3 emission = colA * cloudA * 0.24 + colB * cloudB * 0.22;
        // Subtle indirect optical glow around dense nebula cores
        emission += mix(colA, colB, 0.5) * pow(cloudA * cloudB, 0.85) * 0.28 * uVolumetricLevel;

        float alpha = clamp((cloudA * 0.55 + cloudB * 0.65) * uOpacity * (0.35 + 0.65 * uVolumetricLevel), 0.0, 0.55);
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(emission * uOpacity, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
}

function createCosmicPointMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
  options: {
    baseOpacity: number;
    blending: THREE.Blending;
    twinkleGain: number;
    diffractionEnabled: boolean;
    pointMinPx: number;
    pointMaxPx: number;
    distanceScale: number;
  },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: options.baseOpacity },
      uAaSharpen: { value: 0.5 },
      uSizeScale: { value: 1.0 },
      uTwinkleGain: { value: options.twinkleGain },
      uDiffractionGain: { value: options.diffractionEnabled ? 1.0 : 0.0 },
      uDistanceScale: { value: options.distanceScale },
      uPointMinPx: { value: options.pointMinPx },
      uPointMaxPx: { value: options.pointMaxPx },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aTwinklePhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSizeScale;
      uniform float uTwinkleGain;
      uniform float uDistanceScale;
      uniform float uPointMinPx;
      uniform float uPointMaxPx;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vFlareWeight;

      void main() {
        vColor = aColor;
        float tw = 1.0 - uTwinkleGain * (0.5 - 0.5 * sin(uTime * 1.15 + aTwinklePhase));
        vTwinkle = tw;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        float rawSize = aSize * uSizeScale * uPixelRatio * (uDistanceScale / dist);
        vFlareWeight = smoothstep(5.4, 9.8, aSize);
        gl_PointSize = clamp(rawSize, uPointMinPx, uPointMaxPx);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uOpacity;
      uniform float uAaSharpen;
      uniform float uDiffractionGain;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vFlareWeight;

      void main() {
        vec2 uv = gl_PointCoord;
        float rUv = length(uv - 0.5) * 2.0;
        float circleMask = smoothstep(0.96, 0.62, rUv);
        if (circleMask <= 0.002) discard;

        vec4 tex = texture2D(uTexture, uv);
        float alpha = tex.a * vTwinkle * uOpacity * circleMask;

        if (uDiffractionGain > 0.05 && vFlareWeight > 0.01) {
          vec2 p = abs(uv - 0.5) * 2.0;
          float spikeH = exp(-p.y * 24.0) * exp(-p.x * 4.2);
          float spikeV = exp(-p.x * 24.0) * exp(-p.y * 4.2);
          float spikes = (spikeH + spikeV) * vFlareWeight * uDiffractionGain * 0.32 * smoothstep(0.92, 0.35, rUv);
          alpha += spikes * uOpacity * vTwinkle;
        }

        // Sub-pixel edge smoothing for Ultra/High anti-aliasing
        float aaBoost = mix(1.0, smoothstep(0.01, 0.16, tex.a) * 0.12 + 0.94, uAaSharpen);
        alpha *= aaBoost;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(vColor * tex.rgb, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: options.blending,
  });
}

function createGlowingStarMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
  options: {
    baseOpacity: number;
    twinkleGain: number;
    glowGain: number;
    starburstAllowed: boolean;
    pointMinPx: number;
    pointMaxPx: number;
    distanceScale: number;
  },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: options.baseOpacity },
      uAaSharpen: { value: 0.5 },
      uTwinkleGain: { value: options.twinkleGain },
      uGlowGain: { value: options.glowGain },
      uStarburstGain: { value: options.starburstAllowed ? 0.42 : 0.0 },
      uBrightness: { value: 3.5 },
      uDistanceScale: { value: options.distanceScale },
      uPointMinPx: { value: options.pointMinPx },
      uPointMaxPx: { value: options.pointMaxPx },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aTwinklePhase;
      attribute vec3 aColor;
      attribute vec4 aStarFx; // x: freq1, y: freq2, z: irregularMix, w: starburstWeight

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uTwinkleGain;
      uniform float uDistanceScale;
      uniform float uPointMinPx;
      uniform float uPointMaxPx;

      varying vec3 vColor;
      varying float vTwinkle;
      varying float vGlowWeight;
      varying float vStarburst;

      void main() {
        vColor = aColor;

        float waveA = 0.5 + 0.5 * sin(uTime * aStarFx.x + aTwinklePhase);
        float waveB = 0.5 + 0.5 * sin(uTime * aStarFx.y + aTwinklePhase * 1.73 + 1.17);
        float slowMod = 0.5 + 0.5 * cos(uTime * (aStarFx.x * 0.41) - aTwinklePhase * 0.83);

        float steadyTwinkle = waveA * 0.72 + waveB * 0.28;
        float irregularTwinkle = (waveA * slowMod) * 0.58 + waveB * 0.42;
        float organicWave = mix(steadyTwinkle, irregularTwinkle, aStarFx.z);

        float twinkleDepth = uTwinkleGain * (0.48 + 0.58 * aStarFx.z);
        vTwinkle = 1.0 - twinkleDepth * (1.0 - organicWave);

        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        float sizeBreath = 1.0 + 0.09 * aStarFx.z * (organicWave - 0.5);
        float rawSize = aSize * sizeBreath * uPixelRatio * (uDistanceScale / dist);

        vGlowWeight = smoothstep(2.0, 10.5, aSize);
        vStarburst = aStarFx.w;
        gl_PointSize = clamp(rawSize, uPointMinPx, uPointMaxPx);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uOpacity;
      uniform float uAaSharpen;
      uniform float uGlowGain;
      uniform float uStarburstGain;
      uniform float uBrightness;

      varying vec3 vColor;
      varying float vTwinkle;
      varying float vGlowWeight;
      varying float vStarburst;

      void main() {
        vec2 uv = gl_PointCoord;
        vec2 centered = (uv - 0.5) * 2.0;
        float r = length(centered);
        float circleMask = smoothstep(0.98, 0.52, r);
        if (circleMask <= 0.002) discard;

        vec4 tex = texture2D(uTexture, uv);
        float brightBoost = max(uBrightness, 0.05);

        // Soft balanced radial glow halo around pinpoint stellar core
        float softHalo = exp(-r * r * 5.0) * (0.28 + 0.40 * vGlowWeight) * uGlowGain * (0.72 + 0.28 * brightBoost);
        float baseStar = tex.a + softHalo * circleMask;
        float alpha = baseStar * vTwinkle * uOpacity * circleMask;

        // Crisp 4-point optical diffraction starburst rays on select bright stars
        if (uStarburstGain > 0.02 && vStarburst > 0.01) {
          vec2 p = abs(centered);
          float spikeH = exp(-p.y * 28.0) * exp(-p.x * 3.4);
          float spikeV = exp(-p.x * 28.0) * exp(-p.y * 3.4);
          float coreReinforce = exp(-r * r * 12.0) * 0.20;
          float starburst = ((spikeH + spikeV) * 0.42 + coreReinforce) * vStarburst * uStarburstGain * smoothstep(0.96, 0.20, r);
          alpha += starburst * (0.72 + 0.28 * vTwinkle) * uOpacity;
        }

        // Crisp luminous core tint transitioning smoothly into natural starlight halo
        float coreWhiteMix = smoothstep(0.48, 0.92, tex.a) * (0.30 + 0.38 * vGlowWeight);
        vec3 starRgb = mix(vColor, vec3(1.0), coreWhiteMix);

        float aaBoost = mix(1.0, smoothstep(0.01, 0.16, tex.a) * 0.10 + 0.95, uAaSharpen);
        alpha *= aaBoost;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(starRgb * tex.rgb * brightBoost, clamp(alpha * (0.85 + 0.15 * brightBoost), 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
}

function createDistantGalaxyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uQualityFactor: { value: 0.54 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalParams;     // x: morphology (0..3), y: inclinationCos, z: distAtten, w: seed
      attribute vec3 aGalCoreColor;
      attribute vec3 aGalArmColor;
      attribute vec3 aGalMeta;       // x: spinSign, y: positionAngle, z: armTightness

      varying vec2 vUv;
      varying vec4 vGalParams;
      varying vec3 vCoreColor;
      varying vec3 vArmColor;
      varying vec3 vMeta;

      void main() {
        vUv = uv;
        vGalParams = aGalParams;
        vCoreColor = aGalCoreColor;
        vArmColor = aGalArmColor;
        vMeta = aGalMeta;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uQualityFactor;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec4 vGalParams;
      varying vec3 vCoreColor;
      varying vec3 vArmColor;
      varying vec3 vMeta;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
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

      float fbm3(vec2 p) {
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        float s = 0.0;
        vec2 q = p;
        s += 0.55 * noise2(q);
        q = (rot * q) * 2.13 + vec2(7.1, -4.3);
        s += 0.30 * noise2(q);
        q = (rot * q) * 2.05 - vec2(3.2, 9.8);
        s += 0.15 * noise2(q);
        return s;
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float quadEdge = smoothstep(0.98, 0.70, length(centered));
        if (quadEdge <= 0.002) discard;

        float pa = vMeta.y;
        float ca = cos(pa);
        float sa = sin(pa);
        vec2 rot = vec2(centered.x * ca - centered.y * sa, centered.x * sa + centered.y * ca);
        float inc = max(vGalParams.y, 0.24);
        vec2 disk = vec2(rot.x, rot.y / inc);

        float r = length(disk);
        float diskClip = smoothstep(1.04, 0.58, r);
        if (diskClip <= 0.002) discard;

        float morph = vGalParams.x;
        float seed = vGalParams.w;
        float distAtten = vGalParams.z;
        float spin = vMeta.x;
        float tightness = vMeta.z;
        float angle = atan(disk.y, disk.x);

        float nClump = fbm3(disk * 5.6 + vec2(seed, -seed * 0.6));
        float nFine = noise2(disk * 13.5 + vec2(seed * 1.9, seed * 0.4));

        // Central nucleus & soft halo
        float coreGlow = exp(-r * 6.8) * 1.15 + exp(-r * 2.9) * 0.26;
        float structureGlow = 0.0;
        float dustCut = 1.0;

        if (morph < 0.5) {
          // 0: Grand-design spiral galaxy
          float logR = log(max(r, 0.045));
          float phase = 2.0 * (angle * spin + tightness * logR) + seed * 0.5;
          float mainArms = pow(0.5 + 0.5 * cos(phase + (nClump - 0.5) * 1.35), 2.1);
          float secondaryArms = pow(0.5 + 0.5 * cos(phase * 2.0 + 1.2 + nFine * 0.9), 2.5) * 0.42;
          float radialDisk = exp(-r * 2.55) * smoothstep(0.03, 0.16, r);
          structureGlow = radialDisk * (0.28 + 0.95 * (mainArms + secondaryArms) * (0.65 + 0.55 * nClump));

          float dustPhase = 0.5 + 0.5 * cos(phase - 0.65 + nClump * 1.1);
          dustCut = mix(1.0, 0.42 + 0.58 * (1.0 - dustPhase), smoothstep(0.35, 1.0, uQualityFactor) * smoothstep(0.10, 0.62, r) * (1.0 - inc * 0.45));
        } else if (morph < 1.5) {
          // 1: Barred spiral galaxy
          float barDist = abs(disk.y) * 5.2 + abs(disk.x) * 1.15;
          float bar = exp(-barDist * 2.4) * smoothstep(0.48, 0.12, r);
          float logR = log(max(r, 0.07));
          float phase = 2.0 * (angle * spin + (tightness * 0.85) * logR) + seed;
          float arms = pow(0.5 + 0.5 * cos(phase + (nClump - 0.5) * 1.2), 2.2) * smoothstep(0.22, 0.42, r) * exp(-r * 2.35);
          structureGlow = bar * 0.72 + arms * (0.7 + 0.55 * nClump);
          dustCut = mix(1.0, 0.58 + 0.42 * nClump, smoothstep(0.4, 1.0, uQualityFactor) * 0.55);
        } else if (morph < 2.5) {
          // 2: Elliptical galaxy
          float profile = exp(-pow(r * 3.1, 0.78));
          coreGlow *= 1.18;
          structureGlow = profile * (0.58 + 0.18 * nClump);
        } else {
          // 3: Irregular starburst galaxy
          coreGlow *= 0.35;
          vec2 warp = disk + vec2(nClump - 0.5, nFine - 0.5) * 0.28;
          float blobs = fbm3(warp * 4.2 + vec2(seed * 2.3, seed * 0.8));
          float knots = smoothstep(0.44, 0.84, blobs) * exp(-length(warp) * 2.2);
          structureGlow = knots * (0.85 + 0.55 * nFine);
        }

        // Detail scaling with graphics tier (farther galaxies naturally lower contrast & detail)
        float detailScale = mix(0.62, 1.15, uQualityFactor) * mix(0.62, 1.0, distAtten);
        vec3 col = vCoreColor * coreGlow * mix(0.85, 1.12, distAtten)
                 + vArmColor * structureGlow * detailScale * dustCut;

        // Subtle star-forming knots on spiral & irregular galaxies in High/Ultra
        if (abs(morph - 2.0) > 0.25 && uQualityFactor > 0.52) {
          float knots = smoothstep(0.76, 0.96, nFine) * structureGlow * smoothstep(0.52, 1.0, uQualityFactor);
          col += mix(vArmColor, vec3(0.92, 0.96, 1.0), 0.55) * knots * 0.75;
        }

        float totalLum = (coreGlow + structureGlow) * quadEdge * diskClip * distAtten * uOpacity;
        float alpha = clamp(totalLum * mix(0.46, 0.78, uQualityFactor), 0.0, 0.92);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * quadEdge * diskClip * distAtten * uOpacity, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createCosmicBackgroundSystem(
  params: CosmicBackgroundInitParams,
): CosmicBackgroundSystem {
  const { scene, renderer, isSoftwareGl, initialQuality, initialPixelRatio } = params;
  const hw = detectHardwareProfile(renderer, isSoftwareGl);

  const bgRoot = new THREE.Group();
  bgRoot.name = 'CosmicBackgroundRoot';
  scene.add(bgRoot);

  // Shared procedural textures (allocated once, disposed cleanly)
  const starSpriteTex = createOpticalStarSpriteTexture(renderer, hw.starSpriteSize);
  const nebulaTex = createFilamentNebulaTexture(renderer, hw.nebulaTexSize);
  const dustTex = createDarkDustPuffTexture(renderer, 192);
  const textures: THREE.Texture[] = [starSpriteTex, nebulaTex, dustTex];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // -------------------------------------------------------------------------
  // 1. Milky Way Parallax Anchor & Tilted Galactic Group
  // -------------------------------------------------------------------------
  const mwParallaxAnchor = new THREE.Group();
  bgRoot.add(mwParallaxAnchor);

  const galacticTiltGroup = new THREE.Group();
  galacticTiltGroup.rotation.set(0.54, 0.22, -0.44);
  mwParallaxAnchor.add(galacticTiltGroup);

  // Layer A1: Continuous Volumetric 3D Milky Way Dome
  const mwDomeGeo = new THREE.SphereGeometry(4600, hw.domeSegmentsW, hw.domeSegmentsH);
  const mwDomeMat = createMilkyWayDomeMaterial();
  const mwDomeMesh = new THREE.Mesh(mwDomeGeo, mwDomeMat);
  mwDomeMesh.frustumCulled = false;
  mwDomeMesh.renderOrder = -10;
  galacticTiltGroup.add(mwDomeMesh);
  geometries.push(mwDomeGeo);
  materials.push(mwDomeMat);

  // Layer C1: Volumetric Multi-Layer Nebula Dome Shell
  const nebParallaxAnchor = new THREE.Group();
  bgRoot.add(nebParallaxAnchor);
  const nebDomeGeo = new THREE.SphereGeometry(4150, hw.domeSegmentsW, hw.domeSegmentsH);
  const nebDomeMat = createNebulaDomeMaterial();
  const nebDomeMesh = new THREE.Mesh(nebDomeGeo, nebDomeMat);
  nebDomeMesh.frustumCulled = false;
  nebDomeMesh.renderOrder = -9;
  nebParallaxAnchor.add(nebDomeMesh);
  geometries.push(nebDomeGeo);
  materials.push(nebDomeMat);

  // Layer A2: 3D Logarithmic Spiral Milky Way Star Clusters (Pre-allocated GPU buffer)
  const randMW = createSeededRng(90017);
  const mwPos = new Float32Array(hw.maxMilkyWayStars * 3);
  const mwCol = new Float32Array(hw.maxMilkyWayStars * 3);
  const mwSize = new Float32Array(hw.maxMilkyWayStars);
  const mwPhase = new Float32Array(hw.maxMilkyWayStars);

  const tmpColor = new THREE.Color();
  const coreCenterAz = 0.4;

  for (let i = 0; i < hw.maxMilkyWayStars; i++) {
    // 4-arm logarithmic spiral + central bulge + background disk scatter
    const armRoll = randMW();
    let az: number;
    let radialNorm: number;
    let latSpread: number;

    if (armRoll < 0.22) {
      // Galactic core bulge concentrate
      const u = (randMW() + randMW() + randMW()) / 3;
      az = coreCenterAz + (u - 0.5) * 1.45;
      latSpread = ((randMW() + randMW() + randMW() + randMW()) / 4 - 0.5) * 0.56;
      radialNorm = randMW() * 0.45;
    } else {
      // 4 spiral arms (2 primary, 2 secondary spurs) around the full 360 deg sky
      const armIdx = Math.floor(randMW() * 4);
      const isPrimary = armIdx < 2;
      const baseArmAngle = (armIdx * Math.PI) * 0.5 + coreCenterAz;
      radialNorm = randMW();
      const spiralTwist = Math.log(0.28 + radialNorm * 1.65) * 1.45;
      const armJitter = ((randMW() + randMW()) * 0.5 - 0.5) * (isPrimary ? 0.58 : 0.92);
      az = baseArmAngle + spiralTwist + armJitter;
      latSpread = ((randMW() + randMW() + randMW() + randMW()) / 4 - 0.5) * (0.28 + 0.55 * (1.0 - Math.abs(Math.cos(az - coreCenterAz)) * 0.35));
    }

    const radius = 2450 + radialNorm * 1250;
    const cosLat = Math.cos(latSpread);
    mwPos[i * 3] = Math.cos(az) * cosLat * radius;
    mwPos[i * 3 + 1] = Math.sin(latSpread) * radius;
    mwPos[i * 3 + 2] = Math.sin(az) * cosLat * radius;

    // Core alignment & Great Rift dark lane attenuation
    const coreProx = Math.max(0, Math.cos(az - coreCenterAz));
    const dustRiftWave = Math.sin(az * 3.0 + 1.1) * 0.5 + Math.cos(az * 7.0 - 0.8) * 0.3;
    const inDarkRift = Math.abs(latSpread) < 0.048 && dustRiftWave > 0.05;
    const dustMul = inDarkRift ? 0.34 + randMW() * 0.25 : 1.0;

    sampleStellarColor(randMW, tmpColor, coreProx * (1.0 - Math.min(1.0, Math.abs(latSpread) * 4.0)));
    const eqBoost = 1.0 - Math.min(Math.abs(latSpread) / 0.44, 0.72);
    const bright = (0.34 + Math.pow(randMW(), 1.45) * 0.96) * eqBoost * dustMul * (0.85 + 0.35 * coreProx);

    mwCol[i * 3] = tmpColor.r * bright;
    mwCol[i * 3 + 1] = tmpColor.g * bright;
    mwCol[i * 3 + 2] = tmpColor.b * bright;

    // Varied magnitudes: mostly fine dust-stars, occasional bright supergiants
    const mag = Math.pow(randMW(), 2.6);
    mwSize[i] = 1.55 + mag * 6.2;
    mwPhase[i] = randMW() * Math.PI * 2;
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
  mwGeo.setAttribute('aColor', new THREE.BufferAttribute(mwCol, 3));
  mwGeo.setAttribute('aSize', new THREE.BufferAttribute(mwSize, 1));
  mwGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(mwPhase, 1));
  const mwMat = createCosmicPointMaterial(starSpriteTex, initialPixelRatio, {
    baseOpacity: 0.95,
    blending: THREE.AdditiveBlending,
    twinkleGain: 0.14,
    diffractionEnabled: true,
    pointMinPx: 1.05,
    pointMaxPx: 18.0,
    distanceScale: 680.0,
  });
  const mwStarPoints = new THREE.Points(mwGeo, mwMat);
  mwStarPoints.frustumCulled = false;
  mwStarPoints.renderOrder = -7;
  galacticTiltGroup.add(mwStarPoints);
  geometries.push(mwGeo);
  materials.push(mwMat);

  // Layer A3: Great Rift Dark Interstellar Dust Puffs (NormalBlending behind foreground)
  const dustPos = new Float32Array(hw.maxDustRiftPuffs * 3);
  const dustCol = new Float32Array(hw.maxDustRiftPuffs * 3);
  const dustSize = new Float32Array(hw.maxDustRiftPuffs);
  const dustPhase = new Float32Array(hw.maxDustRiftPuffs);

  for (let i = 0; i < hw.maxDustRiftPuffs; i++) {
    const az = (i / hw.maxDustRiftPuffs) * Math.PI * 2 + (randMW() - 0.5) * 0.25;
    const lat = ((randMW() + randMW()) * 0.5 - 0.5) * 0.14;
    const rad = 2520 + randMW() * 480;
    const cosL = Math.cos(lat);
    dustPos[i * 3] = Math.cos(az) * cosL * rad;
    dustPos[i * 3 + 1] = Math.sin(lat) * rad;
    dustPos[i * 3 + 2] = Math.sin(az) * cosL * rad;

    dustCol[i * 3] = 0.04;
    dustCol[i * 3 + 1] = 0.03;
    dustCol[i * 3 + 2] = 0.06;
    dustSize[i] = 68.0 + randMW() * 76.0;
    dustPhase[i] = randMW() * Math.PI * 2;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(dustPhase, 1));
  const dustMat = createCosmicPointMaterial(dustTex, initialPixelRatio, {
    baseOpacity: 0.32,
    blending: THREE.NormalBlending,
    twinkleGain: 0.0,
    diffractionEnabled: false,
    pointMinPx: 10.0,
    pointMaxPx: 58.0,
    distanceScale: 680.0,
  });
  const dustRiftPoints = new THREE.Points(dustGeo, dustMat);
  dustRiftPoints.frustumCulled = false;
  dustRiftPoints.renderOrder = -6;
  galacticTiltGroup.add(dustRiftPoints);
  geometries.push(dustGeo);
  materials.push(dustMat);

  // Layer C2: Volumetric Nebula Cloud Puffs (galactic + off-plane emission nebulae)
  const nebPos = new Float32Array(hw.maxNebulaPuffs * 3);
  const nebCol = new Float32Array(hw.maxNebulaPuffs * 3);
  const nebSize = new Float32Array(hw.maxNebulaPuffs);
  const nebPhase = new Float32Array(hw.maxNebulaPuffs);

  for (let i = 0; i < hw.maxNebulaPuffs; i++) {
    const offPlane = i % 5 === 0;
    const az = (i / hw.maxNebulaPuffs) * Math.PI * 2 + (randMW() - 0.5) * 0.35;
    const lat = offPlane
      ? (randMW() - 0.5) * 1.35
      : ((randMW() + randMW()) * 0.5 - 0.5) * 0.36;
    const rad = 2600 + randMW() * 880;
    const cosL = Math.cos(lat);
    nebPos[i * 3] = Math.cos(az) * cosL * rad;
    nebPos[i * 3 + 1] = Math.sin(lat) * rad;
    nebPos[i * 3 + 2] = Math.sin(az) * cosL * rad;

    const paletteRoll = randMW();
    if (paletteRoll < 0.30) {
      tmpColor.setRGB(0.28, 0.50, 0.94); // Deep cosmic blue
    } else if (paletteRoll < 0.56) {
      tmpColor.setRGB(0.58, 0.34, 0.78); // Violet emission
    } else if (paletteRoll < 0.78) {
      tmpColor.setRGB(0.86, 0.38, 0.52); // H-alpha rose-pink
    } else if (paletteRoll < 0.92) {
      tmpColor.setRGB(0.92, 0.60, 0.34); // Pale golden-amber dust
    } else {
      tmpColor.setRGB(0.32, 0.72, 0.84); // Ionized oxygen teal
    }

    const b = 0.22 + randMW() * 0.28;
    nebCol[i * 3] = tmpColor.r * b;
    nebCol[i * 3 + 1] = tmpColor.g * b;
    nebCol[i * 3 + 2] = tmpColor.b * b;
    nebSize[i] = 66.0 + randMW() * 78.0;
    nebPhase[i] = randMW() * Math.PI * 2;
  }

  const nebGeo = new THREE.BufferGeometry();
  nebGeo.setAttribute('position', new THREE.BufferAttribute(nebPos, 3));
  nebGeo.setAttribute('aColor', new THREE.BufferAttribute(nebCol, 3));
  nebGeo.setAttribute('aSize', new THREE.BufferAttribute(nebSize, 1));
  nebGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(nebPhase, 1));
  const nebMat = createCosmicPointMaterial(nebulaTex, initialPixelRatio, {
    baseOpacity: 0.38,
    blending: THREE.AdditiveBlending,
    twinkleGain: 0.08,
    diffractionEnabled: false,
    pointMinPx: 10.0,
    pointMaxPx: 58.0,
    distanceScale: 680.0,
  });
  const nebulaPoints = new THREE.Points(nebGeo, nebMat);
  nebulaPoints.frustumCulled = false;
  nebulaPoints.renderOrder = -5;
  galacticTiltGroup.add(nebulaPoints);
  geometries.push(nebGeo);
  materials.push(nebMat);

  // -------------------------------------------------------------------------
  // 2. Layer B: Diverse Distant Galaxies (2 Depth Parallax Rings, Instanced)
  // -------------------------------------------------------------------------
  const randGal = createSeededRng(73109);
  const galPlaneGeo = new THREE.PlaneGeometry(1, 1);
  geometries.push(galPlaneGeo);
  const galaxyMat = createDistantGalaxyMaterial();
  materials.push(galaxyMat);

  const midGalParallaxAnchor = new THREE.Group();
  const farGalParallaxAnchor = new THREE.Group();
  bgRoot.add(midGalParallaxAnchor);
  bgRoot.add(farGalParallaxAnchor);

  const buildGalaxyRing = (
    count: number,
    minRadius: number,
    maxRadius: number,
    minScale: number,
    maxScale: number,
    attenRange: [number, number],
    parent: THREE.Group,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(galPlaneGeo, galaxyMat, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = -8;

    const paramsArr = new Float32Array(count * 4);
    const coreColArr = new Float32Array(count * 3);
    const armColArr = new Float32Array(count * 3);
    const metaArr = new Float32Array(count * 3);

    const dummyMat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const targetOrigin = new THREE.Vector3(0, 0, 0);
    const upVec = new THREE.Vector3(0, 1, 0);
    const rotQuat = new THREE.Quaternion();
    const scaleVec = new THREE.Vector3();

    // Stratified spherical placement (Fibonacci-perturbed) to avoid symmetrical clustering or clones
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const fy = 1 - ((i + 0.5) / count) * 2;
      const yPerturbed = THREE.MathUtils.clamp(fy + (randGal() - 0.5) * 0.28, -0.96, 0.96);
      const rPlane = Math.sqrt(Math.max(0, 1 - yPerturbed * yPerturbed));
      const theta = i * goldenAngle + (randGal() - 0.5) * 0.72;
      const rNorm = randGal();
      const rad = THREE.MathUtils.lerp(minRadius, maxRadius, rNorm);

      pos.set(
        Math.cos(theta) * rPlane * rad,
        yPerturbed * rad,
        Math.sin(theta) * rPlane * rad,
      );

      dummyMat.lookAt(pos, targetOrigin, upVec);
      rotQuat.setFromRotationMatrix(dummyMat);
      const scale = THREE.MathUtils.lerp(minScale, maxScale, 0.25 + randGal() * 0.75);
      scaleVec.set(scale, scale, 1);
      dummyMat.compose(pos, rotQuat, scaleVec);
      mesh.setMatrixAt(i, dummyMat);

      // Morphology distribution: spiral (42%), barred spiral (24%), elliptical (20%), irregular (14%)
      const mRoll = randGal();
      const morph = mRoll < 0.42 ? 0 : mRoll < 0.66 ? 1 : mRoll < 0.86 ? 2 : 3;
      const incCos = morph === 2 ? 0.58 + randGal() * 0.36 : 0.26 + randGal() * 0.68;
      const atten = THREE.MathUtils.lerp(attenRange[1], attenRange[0], rNorm);
      const seed = randGal() * 97.0;

      paramsArr[i * 4] = morph;
      paramsArr[i * 4 + 1] = incCos;
      paramsArr[i * 4 + 2] = atten;
      paramsArr[i * 4 + 3] = seed;

      // Astronomical galaxy color profiles
      if (morph === 2) {
        // Warm golden-ivory ellipticals
        coreColArr[i * 3] = 1.0;
        coreColArr[i * 3 + 1] = 0.88 + randGal() * 0.08;
        coreColArr[i * 3 + 2] = 0.68 + randGal() * 0.14;
        armColArr[i * 3] = 0.92;
        armColArr[i * 3 + 1] = 0.78;
        armColArr[i * 3 + 2] = 0.62;
      } else if (morph === 3) {
        // Starburst irregular (blue-cyan + subtle rose)
        coreColArr[i * 3] = 0.84;
        coreColArr[i * 3 + 1] = 0.92;
        coreColArr[i * 3 + 2] = 1.0;
        if (randGal() < 0.55) {
          armColArr[i * 3] = 0.54;
          armColArr[i * 3 + 1] = 0.78;
          armColArr[i * 3 + 2] = 1.0;
        } else {
          armColArr[i * 3] = 0.86;
          armColArr[i * 3 + 1] = 0.56;
          armColArr[i * 3 + 2] = 0.84;
        }
      } else {
        // Spiral & barred spiral
        coreColArr[i * 3] = 1.0;
        coreColArr[i * 3 + 1] = 0.88 + randGal() * 0.09;
        coreColArr[i * 3 + 2] = 0.70 + randGal() * 0.18;
        const armTint = randGal();
        if (armTint < 0.55) {
          armColArr[i * 3] = 0.56;
          armColArr[i * 3 + 1] = 0.77;
          armColArr[i * 3 + 2] = 1.0;
        } else if (armTint < 0.82) {
          armColArr[i * 3] = 0.76;
          armColArr[i * 3 + 1] = 0.88;
          armColArr[i * 3 + 2] = 1.0;
        } else {
          armColArr[i * 3] = 0.84;
          armColArr[i * 3 + 1] = 0.64;
          armColArr[i * 3 + 2] = 0.92;
        }
      }

      metaArr[i * 3] = randGal() < 0.5 ? 1.0 : -1.0;
      metaArr[i * 3 + 1] = randGal() * Math.PI * 2;
      metaArr[i * 3 + 2] = 2.2 + randGal() * 2.1;
    }

    mesh.instanceMatrix.needsUpdate = true;
    const instGeo = mesh.geometry.clone();
    geometries.push(instGeo);
    mesh.geometry = instGeo;
    instGeo.setAttribute('aGalParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    instGeo.setAttribute('aGalCoreColor', new THREE.InstancedBufferAttribute(coreColArr, 3));
    instGeo.setAttribute('aGalArmColor', new THREE.InstancedBufferAttribute(armColArr, 3));
    instGeo.setAttribute('aGalMeta', new THREE.InstancedBufferAttribute(metaArr, 3));

    parent.add(mesh);
    return mesh;
  };

  const midGalaxiesMesh = buildGalaxyRing(
    hw.maxMidGalaxies,
    3450,
    4650,
    180,
    360,
    [0.64, 1.0],
    midGalParallaxAnchor,
  );
  const farGalaxiesMesh = buildGalaxyRing(
    hw.maxFarGalaxies,
    4850,
    6550,
    140,
    280,
    [0.34, 0.66],
    farGalParallaxAnchor,
  );

  // -------------------------------------------------------------------------
  // 3. Layer D: Glowing Stars System (Multi-Depth Parallax Shells + Hero Stars)
  // -------------------------------------------------------------------------
  const glowingStarsGroup = new THREE.Group();
  glowingStarsGroup.name = 'GlowingStarsGroup';
  bgRoot.add(glowingStarsGroup);

  const randStars = createSeededRng(55129);
  interface StarShellSpec {
    anchor: THREE.Group;
    points: THREE.Points;
    geo: THREE.BufferGeometry;
    mat: THREE.ShaderMaterial;
    maxCount: number;
    parallaxGain: number;
    rotSpeed: number;
    isHeroLayer: boolean;
    starburstAllowed: boolean;
  }

  const buildStarShell = (
    count: number,
    minRad: number,
    maxRad: number,
    parallaxGain: number,
    rotSpeed: number,
    sizeMul: number,
    starburstAllowed: boolean,
    renderOrder: number,
    isHeroLayer = false,
  ): StarShellSpec => {
    const anchor = new THREE.Group();
    glowingStarsGroup.add(anchor);

    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const starFx = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      // Natural clustered placement using paired random draws along local star pockets
      let theta = randStars() * Math.PI * 2;
      let phi = Math.acos(2 * randStars() - 1);
      if (!isHeroLayer && i % 3 === 0) {
        // Gentle organic star association clustering without regular grid patterns
        const clus = Math.sin(theta * 3.0) * Math.cos(phi * 2.0);
        theta += clus * 0.24;
        phi = THREE.MathUtils.clamp(phi + clus * 0.14, 0.04, Math.PI - 0.04);
      }
      const radius = minRad + randStars() * (maxRad - minRad);
      const sinP = Math.sin(phi);
      pos[i * 3] = radius * sinP * Math.cos(theta);
      pos[i * 3 + 1] = radius * sinP * Math.sin(theta);
      pos[i * 3 + 2] = radius * Math.cos(phi);

      sampleGlowingStarColor(randStars, tmpColor);
      const bright = isHeroLayer
        ? 0.72 + Math.pow(randStars(), 1.2) * 0.34
        : 0.36 + Math.pow(randStars(), 1.75) * 0.76;
      col[i * 3] = tmpColor.r * bright;
      col[i * 3 + 1] = tmpColor.g * bright;
      col[i * 3 + 2] = tmpColor.b * bright;

      const starSize = isHeroLayer
        ? (6.4 + Math.pow(randStars(), 1.65) * 6.2) * sizeMul
        : (1.75 + Math.pow(randStars(), 2.35) * 7.2) * sizeMul;
      sizes[i] = starSize;
      phases[i] = randStars() * Math.PI * 2;

      // Multi-harmonic twinkle + irregular pulsing + low-frequency subtle starburst
      const freq1 = 0.55 + randStars() * 1.35;
      const freq2 = freq1 * (1.618 + randStars() * 0.68);
      const isIrregular = randStars() < (isHeroLayer ? 0.38 : 0.24);
      const irregularMix = isIrregular ? 0.45 + randStars() * 0.55 : 0.06 + randStars() * 0.14;

      let starburstWeight = 0.0;
      if (starburstAllowed) {
        if (isHeroLayer && randStars() < 0.24) {
          starburstWeight = 0.45 + randStars() * 0.55;
        } else if (!isHeroLayer && starSize > 7.2 && randStars() < 0.07) {
          starburstWeight = 0.28 + randStars() * 0.34;
        }
      }

      starFx[i * 4] = freq1;
      starFx[i * 4 + 1] = freq2;
      starFx[i * 4 + 2] = irregularMix;
      starFx[i * 4 + 3] = starburstWeight;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aStarFx', new THREE.BufferAttribute(starFx, 4));

    const mat = createGlowingStarMaterial(starSpriteTex, initialPixelRatio, {
      baseOpacity: isHeroLayer ? 0.98 : 0.94,
      twinkleGain: isHeroLayer ? 0.24 : 0.28,
      glowGain: isHeroLayer ? 0.72 : 0.48,
      starburstAllowed,
      pointMinPx: isHeroLayer ? 2.4 : 1.05,
      pointMaxPx: isHeroLayer ? 30.0 : starburstAllowed ? 22.0 : 14.5,
      distanceScale: 680.0,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = renderOrder;
    anchor.add(points);
    geometries.push(geo);
    materials.push(mat);

    return {
      anchor,
      points,
      geo,
      mat,
      maxCount: count,
      parallaxGain,
      rotSpeed,
      isHeroLayer,
      starburstAllowed,
    };
  };

  const starShells: StarShellSpec[] = [
    buildStarShell(hw.maxNearStars, 2400, 3050, 0.22, 0.0008, 1.15, true, -3, false),
    buildStarShell(hw.maxMidStars, 3150, 4200, 0.12, 0.0005, 0.96, true, -4, false),
    buildStarShell(hw.maxFarStars, 4350, 5650, 0.045, 0.0003, 0.78, false, -4, false),
    buildStarShell(hw.maxHeroStars, 2320, 4150, 0.17, 0.00055, 1.0, true, -2, true),
  ];

  // -------------------------------------------------------------------------
  // 4. Graphics Tier State & Smooth FPS-Adaptive Governor
  // -------------------------------------------------------------------------
  let targetState: CosmicBackgroundSyncState = {
    quality: initialQuality,
    showMilkyWay: true,
    backgroundEnabled: true,
    glowingStarsEnabled: true,
    starBrightness: 3.5,
    volumetricEnabled: true,
    particleDensity: 1.0,
  };

  // Smoothly damped runtime parameters (zero flicker on tier change)
  const initialPreset = TIER_PRESETS[initialQuality];
  let curQualityFactor = initialPreset.qualityFactor;
  let curVolumetricLevel = initialPreset.volumetricLevel;
  let curMwRatio = initialPreset.mwStarRatio;
  let curNebRatio = initialPreset.nebulaRatio;
  let curDustRatio = initialPreset.dustRatio;
  let curStarRatio = initialPreset.starRatio;
  let curGalaxyRatio = initialPreset.galaxyRatio;
  let curParallaxWeight = initialPreset.parallaxWeight;
  let curAaSharpen = initialPreset.aaSharpen;
  let curDither = initialPreset.ditherStrength;
  let curDomeOpacity = initialPreset.domeOpacity;
  let curNebulaShellStrength = initialPreset.nebulaShellStrength;
  let curGlowingStarFade = 1.0;
  let prevGlowingStarsEnabled = true;

  // FPS Governor state
  let emaFps = 60.0;
  let lowFpsAccum = 0.0;
  let recoveryFpsAccum = 0.0;
  let adaptiveTarget = 1.0;
  let adaptiveScale = 1.0;

  let lastAppliedMwCount = -1;
  let lastAppliedNebCount = -1;
  let lastAppliedDustCount = -1;
  let lastAppliedStarCounts = [-1, -1, -1, -1];
  let lastAppliedMidGalCount = -1;
  let lastAppliedFarGalCount = -1;

  const applyDrawCounts = () => {
    const densityBoost = THREE.MathUtils.clamp(0.6 + targetState.particleDensity * 0.4, 0.45, 1.2);
    const effAdaptive = adaptiveScale;

    const nextMw = Math.max(
      400,
      Math.min(hw.maxMilkyWayStars, Math.round(hw.maxMilkyWayStars * curMwRatio * effAdaptive * densityBoost)),
    );
    if (Math.abs(nextMw - lastAppliedMwCount) >= 96 || lastAppliedMwCount < 0) {
      mwGeo.setDrawRange(0, nextMw);
      lastAppliedMwCount = nextMw;
    }

    const volMul = targetState.volumetricEnabled ? 1.0 : 0.35;
    const nextNeb = Math.max(
      12,
      Math.min(hw.maxNebulaPuffs, Math.round(hw.maxNebulaPuffs * curNebRatio * effAdaptive * volMul)),
    );
    if (Math.abs(nextNeb - lastAppliedNebCount) >= 2 || lastAppliedNebCount < 0) {
      nebGeo.setDrawRange(0, nextNeb);
      lastAppliedNebCount = nextNeb;
    }

    const nextDust = Math.max(
      8,
      Math.min(hw.maxDustRiftPuffs, Math.round(hw.maxDustRiftPuffs * curDustRatio * effAdaptive)),
    );
    if (Math.abs(nextDust - lastAppliedDustCount) >= 2 || lastAppliedDustCount < 0) {
      dustGeo.setDrawRange(0, nextDust);
      lastAppliedDustCount = nextDust;
    }

    if (targetState.glowingStarsEnabled) {
      for (let s = 0; s < starShells.length; s++) {
        const sh = starShells[s];
        const nextSt = sh.isHeroLayer
          ? Math.max(
              18,
              Math.min(sh.maxCount, Math.round(sh.maxCount * (0.45 + 0.55 * curStarRatio) * effAdaptive)),
            )
          : Math.max(
              180,
              Math.min(sh.maxCount, Math.round(sh.maxCount * curStarRatio * effAdaptive * densityBoost)),
            );
        const minDelta = sh.isHeroLayer ? 4 : 48;
        if (Math.abs(nextSt - lastAppliedStarCounts[s]) >= minDelta || lastAppliedStarCounts[s] < 0) {
          sh.geo.setDrawRange(0, nextSt);
          lastAppliedStarCounts[s] = nextSt;
        }
      }
    }

    const galScale = curGalaxyRatio * (0.65 + 0.35 * effAdaptive);
    const nextMidGal = Math.max(3, Math.min(hw.maxMidGalaxies, Math.round(hw.maxMidGalaxies * galScale)));
    const nextFarGal = Math.max(2, Math.min(hw.maxFarGalaxies, Math.round(hw.maxFarGalaxies * galScale)));
    if (nextMidGal !== lastAppliedMidGalCount) {
      midGalaxiesMesh.count = nextMidGal;
      lastAppliedMidGalCount = nextMidGal;
    }
    if (nextFarGal !== lastAppliedFarGalCount) {
      farGalaxiesMesh.count = nextFarGal;
      lastAppliedFarGalCount = nextFarGal;
    }
  };

  applyDrawCounts();

  const updateFpsGovernor = (rawDt: number) => {
    if (rawDt <= 0.0005 || rawDt > 0.25) return;
    const instFps = Math.min(144, 1 / rawDt);
    const alpha = 1 - Math.exp(-rawDt * 2.2);
    emaFps = emaFps + (instFps - emaFps) * alpha;

    // Auto-adapt softly on High/Ultra (and heavy scenes) without altering user tier selection
    const thresholdDrop = isSoftwareGl ? 22 : targetState.quality === 'ultra' ? 40 : 34;
    const thresholdRecover = isSoftwareGl ? 30 : 50;

    if (emaFps < thresholdDrop) {
      lowFpsAccum += rawDt;
      recoveryFpsAccum = Math.max(0, recoveryFpsAccum - rawDt * 0.5);
      if (lowFpsAccum > 1.15) {
        adaptiveTarget = Math.max(0.5, adaptiveTarget - 0.12);
        lowFpsAccum = 0.25;
      }
    } else if (emaFps > thresholdRecover) {
      recoveryFpsAccum += rawDt;
      lowFpsAccum = Math.max(0, lowFpsAccum - rawDt * 0.8);
      if (recoveryFpsAccum > 2.2) {
        adaptiveTarget = Math.min(1.0, adaptiveTarget + 0.1);
        recoveryFpsAccum = 0.5;
      }
    }

    adaptiveScale = THREE.MathUtils.damp(adaptiveScale, adaptiveTarget, 2.0, rawDt);
  };

  return {
    syncState: (next) => {
      if (next.glowingStarsEnabled && !prevGlowingStarsEnabled) {
        curGlowingStarFade = 0.02;
      } else if (!next.glowingStarsEnabled) {
        curGlowingStarFade = 0.0;
      }
      prevGlowingStarsEnabled = next.glowingStarsEnabled;

      targetState = { ...next };
      bgRoot.visible = targetState.backgroundEnabled;
      galacticTiltGroup.visible = targetState.backgroundEnabled && targetState.showMilkyWay;
      nebParallaxAnchor.visible = targetState.backgroundEnabled && targetState.volumetricEnabled;
      glowingStarsGroup.visible = targetState.backgroundEnabled && targetState.glowingStarsEnabled;
      applyDrawCounts();
    },

    setPixelRatio: (pr) => {
      mwMat.uniforms.uPixelRatio.value = pr;
      nebMat.uniforms.uPixelRatio.value = pr;
      dustMat.uniforms.uPixelRatio.value = pr;
      for (let i = 0; i < starShells.length; i++) {
        starShells[i].mat.uniforms.uPixelRatio.value = pr;
      }
    },

    update: (rawDt, simElapsed, cameraPosition) => {
      bgRoot.visible = targetState.backgroundEnabled;
      if (!targetState.backgroundEnabled) {
        glowingStarsGroup.visible = false;
        return;
      }

      const dt = Math.min(Math.max(rawDt, 0.001), 0.08);
      updateFpsGovernor(rawDt);

      const preset = TIER_PRESETS[targetState.quality];
      const dampRate = 6.2;

      curQualityFactor = THREE.MathUtils.damp(curQualityFactor, preset.qualityFactor, dampRate, dt);
      curVolumetricLevel = THREE.MathUtils.damp(
        curVolumetricLevel,
        preset.volumetricLevel * (0.55 + 0.45 * adaptiveScale),
        dampRate,
        dt,
      );
      curMwRatio = THREE.MathUtils.damp(curMwRatio, preset.mwStarRatio, dampRate, dt);
      curNebRatio = THREE.MathUtils.damp(curNebRatio, preset.nebulaRatio, dampRate, dt);
      curDustRatio = THREE.MathUtils.damp(curDustRatio, preset.dustRatio, dampRate, dt);
      curStarRatio = THREE.MathUtils.damp(curStarRatio, preset.starRatio, dampRate, dt);
      curGalaxyRatio = THREE.MathUtils.damp(curGalaxyRatio, preset.galaxyRatio, dampRate, dt);
      curParallaxWeight = THREE.MathUtils.damp(curParallaxWeight, preset.parallaxWeight, dampRate, dt);
      curAaSharpen = THREE.MathUtils.damp(curAaSharpen, preset.aaSharpen, dampRate, dt);
      curDither = THREE.MathUtils.damp(curDither, preset.ditherStrength, dampRate, dt);
      curDomeOpacity = THREE.MathUtils.damp(curDomeOpacity, preset.domeOpacity, dampRate, dt);
      curNebulaShellStrength = THREE.MathUtils.damp(
        curNebulaShellStrength,
        preset.nebulaShellStrength * (targetState.volumetricEnabled ? 1.0 : 0.25),
        dampRate,
        dt,
      );

      applyDrawCounts();

      // Visibility
      galacticTiltGroup.visible = targetState.showMilkyWay;
      nebParallaxAnchor.visible = targetState.volumetricEnabled;
      const starsActive = targetState.glowingStarsEnabled;
      glowingStarsGroup.visible = starsActive;

      // Smooth 3D differential parallax anchored cleanly inside camera far plane
      const mwAnchorFactor = 1.0 - 0.065 * curParallaxWeight;
      mwParallaxAnchor.position.copy(cameraPosition).multiplyScalar(mwAnchorFactor);

      const nebAnchorFactor = 1.0 - 0.095 * curParallaxWeight;
      nebParallaxAnchor.position.copy(cameraPosition).multiplyScalar(nebAnchorFactor);

      const midGalFactor = 1.0 - 0.11 * curParallaxWeight;
      midGalParallaxAnchor.position.copy(cameraPosition).multiplyScalar(midGalFactor);

      const farGalFactor = 1.0 - 0.048 * curParallaxWeight;
      farGalParallaxAnchor.position.copy(cameraPosition).multiplyScalar(farGalFactor);

      // Gentle astronomical drift
      galacticTiltGroup.rotation.y = 0.22 + simElapsed * 0.00065;

      // Update Milky Way & Nebula domes
      mwDomeMat.uniforms.uTime.value = simElapsed;
      mwDomeMat.uniforms.uQualityFactor.value = curQualityFactor * (0.7 + 0.3 * adaptiveScale);
      mwDomeMat.uniforms.uVolumetricLevel.value = curVolumetricLevel;
      mwDomeMat.uniforms.uOpacity.value = curDomeOpacity;
      mwDomeMat.uniforms.uDitherStrength.value = curDither;

      nebDomeMat.uniforms.uTime.value = simElapsed;
      nebDomeMat.uniforms.uVolumetricLevel.value = curVolumetricLevel;
      nebDomeMat.uniforms.uOpacity.value = curNebulaShellStrength * 0.56;

      // Update Milky Way clusters, dust rift & nebula puffs
      mwMat.uniforms.uTime.value = simElapsed;
      mwMat.uniforms.uAaSharpen.value = curAaSharpen;
      mwMat.uniforms.uOpacity.value = 0.78 + 0.22 * curQualityFactor;

      nebMat.uniforms.uTime.value = simElapsed;
      nebMat.uniforms.uOpacity.value = 0.26 + 0.28 * curVolumetricLevel;

      dustMat.uniforms.uOpacity.value = 0.24 + 0.26 * curVolumetricLevel;

      // Update distant galaxies
      galaxyMat.uniforms.uTime.value = simElapsed;
      galaxyMat.uniforms.uQualityFactor.value = curQualityFactor * (0.7 + 0.3 * adaptiveScale);
      galaxyMat.uniforms.uOpacity.value = 0.62 + 0.38 * curQualityFactor;

      // Update Glowing Stars System only when active (skips all CPU/GPU updates when OFF)
      if (!starsActive) return;

      curGlowingStarFade = THREE.MathUtils.damp(curGlowingStarFade, 1.0, 8.5, dt);
      const starOpacity = (0.88 + 0.18 * curQualityFactor) * curGlowingStarFade;
      const glowGain = 0.52 + 0.38 * curQualityFactor;
      const starburstGain = THREE.MathUtils.smoothstep(curQualityFactor, 0.16, 0.85) * 0.64;
      const starBrightness = THREE.MathUtils.clamp(targetState.starBrightness ?? 3.5, 0.2, 10.0);

      for (let i = 0; i < starShells.length; i++) {
        const sh = starShells[i];
        const pFactor = 1.0 - sh.parallaxGain * curParallaxWeight;
        sh.anchor.position.copy(cameraPosition).multiplyScalar(pFactor);
        sh.points.rotation.y = simElapsed * sh.rotSpeed;
        sh.mat.uniforms.uTime.value = simElapsed;
        sh.mat.uniforms.uAaSharpen.value = curAaSharpen;
        sh.mat.uniforms.uOpacity.value = starOpacity;
        sh.mat.uniforms.uGlowGain.value = sh.isHeroLayer ? glowGain * 1.38 : glowGain;
        sh.mat.uniforms.uStarburstGain.value = sh.starburstAllowed ? starburstGain : 0.0;
        sh.mat.uniforms.uBrightness.value = starBrightness;
      }
    },

    getRuntimeInfo: () => ({
      adaptiveScale,
      emaFps,
      activeMilkyWayStars: Math.max(0, lastAppliedMwCount),
      activeStarfieldStars: targetState.glowingStarsEnabled
        ? Math.max(0, lastAppliedStarCounts[0]) +
          Math.max(0, lastAppliedStarCounts[1]) +
          Math.max(0, lastAppliedStarCounts[2]) +
          Math.max(0, lastAppliedStarCounts[3])
        : 0,
      activeNebulaCount: Math.max(0, lastAppliedNebCount),
      activeGalaxyCount: Math.max(0, lastAppliedMidGalCount) + Math.max(0, lastAppliedFarGalCount),
    }),

    dispose: () => {
      scene.remove(bgRoot);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
