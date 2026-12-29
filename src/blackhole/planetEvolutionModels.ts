import * as THREE from 'three';
import {
  createEnergyFilamentShaderMaterial,
  createEventHorizonMaterial,
  createHighDefStarMaterial,
  createPlanetAtmosphereMaterial,
  createPolarJetMaterial,
  createVolumetricNebulaShellMaterial,
} from './shaders';
import type { EvolutionBranch } from './types';

export type ConcreteEvolutionBranch = Exclude<EvolutionBranch, 'auto'>;

export interface BranchPbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  displacementMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface BranchPaletteTheme {
  lowCore: number;
  lowMid: number;
  lowRim: number;
  midCore: number;
  midMid: number;
  midRim: number;
  highCore: number;
  highMid: number;
  highRim: number;
  jetA: number;
  jetB: number;
}

export interface EvolutionBuildContext {
  renderer: THREE.WebGLRenderer;
  radius: number;
  stage: number;
  bodyIdSeed: number;
  theme: BranchPaletteTheme;
  colCore: THREE.Color;
  colMid: THREE.Color;
  colRim: THREE.Color;
  evGroup: THREE.Group;
  evGeos: THREE.BufferGeometry[];
  evMats: THREE.Material[];
  evTexs: THREE.Texture[];
  timeMats: THREE.ShaderMaterial[];
  pixelMats: THREE.ShaderMaterial[];
  orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>;
  stageTechTex: THREE.CanvasTexture;
  createSculptedAsteroidGeometry: (
    seedVal: number,
    elongX: number,
    elongY: number,
    elongZ: number,
  ) => THREE.BufferGeometry;
  buildVolumetricPlasmaBelt: (
    parent: THREE.Object3D,
    innerR: number,
    outerR: number,
    halfThick: number,
    innerHex: number,
    outerHex: number,
    arms: number,
    opacity: number,
    swirlSpeed: number,
    tiltX: number,
    tiltZ: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) => THREE.Group;
  buildEdgeCageTubes: (
    parent: THREE.Object3D,
    sourceGeo: THREE.BufferGeometry,
    tubeRadius: number,
    arcOut: number,
    colorA: number,
    colorB: number,
    speed: number,
    opacity: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
  ) => THREE.Group;
  buildDualPoleJetPlume: (
    spinTarget: THREE.Object3D,
    r: number,
    jetLen: number,
    primaryHex: number,
    secondaryHex: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    pixelMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) => void;
  buildStageParticleRing: (
    parent: THREE.Object3D,
    count: number,
    innerR: number,
    outerR: number,
    thickness: number,
    hexA: number,
    hexB: number,
    shape: 'flat_disk' | 'spiral_arms' | 'spiral_3arm' | 'spiral_4arm' | 'figure_eight',
    sizeBase: number,
    spinSpeed: number,
    tiltX: number,
    tiltZ: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    pixelMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) => void;
  softSprite: THREE.Texture;
}

const _unitY = new THREE.Vector3(0, 1, 0);
const _tmpVecB = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Deterministic 3D Procedural Math for Sculpted Geometry & PBR Textures
// ---------------------------------------------------------------------------

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise3(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.54;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq, seed + i * 97);
    norm += amp;
    freq *= 2.08;
    amp *= 0.49;
  }
  return sum / norm;
}

function ridged3(x: number, y: number, z: number, seed: number): number {
  const n1 = 1.0 - Math.abs(noise3(x, y, z, seed) * 2.0 - 1.0);
  const n2 = 1.0 - Math.abs(noise3(x * 2.25, y * 2.25, z * 2.25, seed + 61) * 2.0 - 1.0);
  return Math.pow(n1 * 0.62 + n2 * 0.38, 2.1);
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Lazy Per-Branch PBR Texture Pack Cache (Map, Normal, Displacement, Roughness, Emissive)
// ---------------------------------------------------------------------------

const branchPbrCache = new Map<ConcreteEvolutionBranch, BranchPbrTextureSet>();

export function disposeEvolutionBranchPbrCache(): void {
  branchPbrCache.forEach((set) => {
    set.map.dispose();
    set.normalMap.dispose();
    set.displacementMap.dispose();
    set.roughnessMap.dispose();
    set.emissiveMap.dispose();
  });
  branchPbrCache.clear();
}

interface BranchTexSampleOut {
  r: number;
  g: number;
  b: number;
  height: number; // 0..1
  rough: number; // 0..1
  emissiveR: number;
  emissiveG: number;
  emissiveB: number;
}

function getOrCreateBranchPbrSet(
  branch: ConcreteEvolutionBranch,
  renderer: THREE.WebGLRenderer,
): BranchPbrTextureSet {
  const existing = branchPbrCache.get(branch);
  if (existing) return existing;

  const sw = 256;
  const sh = 128;
  const w = 512;
  const h = 256;

  const cBuf = document.createElement('canvas');
  cBuf.width = sw;
  cBuf.height = sh;
  const cCtx = cBuf.getContext('2d')!;
  const cImg = cCtx.createImageData(sw, sh);

  const dBuf = document.createElement('canvas');
  dBuf.width = sw;
  dBuf.height = sh;
  const dCtx = dBuf.getContext('2d')!;
  const dImg = dCtx.createImageData(sw, sh);

  const rBuf = document.createElement('canvas');
  rBuf.width = sw;
  rBuf.height = sh;
  const rCtx = rBuf.getContext('2d')!;
  const rImg = rCtx.createImageData(sw, sh);

  const eBuf = document.createElement('canvas');
  eBuf.width = sw;
  eBuf.height = sh;
  const eCtx = eBuf.getContext('2d')!;
  const eImg = eCtx.createImageData(sw, sh);

  const nBuf = document.createElement('canvas');
  nBuf.width = sw;
  nBuf.height = sh;
  const nCtx = nBuf.getContext('2d')!;
  const nImg = nCtx.createImageData(sw, sh);

  const heights = new Float32Array(sw * sh);
  const out: BranchTexSampleOut = {
    r: 128,
    g: 128,
    b: 128,
    height: 0.5,
    rough: 0.5,
    emissiveR: 0,
    emissiveG: 0,
    emissiveB: 0,
  };

  const seedMap: Record<ConcreteEvolutionBranch, number> = {
    star: 1013,
    crystal: 2029,
    void: 3049,
    nebula: 4073,
    chronos: 5099,
    solar_forge: 6121,
    pulsar_forge: 7159,
    bio_gaia: 8191,
    prism_matrix: 9221,
    crimson_titan: 10247,
  };
  const seed = seedMap[branch];

  for (let py = 0; py < sh; py++) {
    const v = (py + 0.5) / sh;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const lat = Math.abs(cosPhi);

    for (let px = 0; px < sw; px++) {
      const u = (px + 0.5) / sw;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const f1 = fbm3(nx * 3.1, ny * 3.1, nz * 3.1, seed, 3);
      const r1 = ridged3(nx * 4.6, ny * 4.6, nz * 4.6, seed + 137);
      const f2 = fbm3(nx * 9.2 + 2.1, ny * 9.2 - 1.4, nz * 9.2 + 3.7, seed + 293, 2);

      sampleBranchSurfacePbr(branch, nx, ny, nz, lat, theta, f1, r1, f2, out);

      const pIdx = py * sw + px;
      heights[pIdx] = out.height;
      const i4 = pIdx * 4;

      cImg.data[i4] = clampByte(out.r);
      cImg.data[i4 + 1] = clampByte(out.g);
      cImg.data[i4 + 2] = clampByte(out.b);
      cImg.data[i4 + 3] = 255;

      const dv = clampByte(out.height * 255);
      dImg.data[i4] = dv;
      dImg.data[i4 + 1] = dv;
      dImg.data[i4 + 2] = dv;
      dImg.data[i4 + 3] = 255;

      const rv = clampByte(out.rough * 255);
      rImg.data[i4] = rv;
      rImg.data[i4 + 1] = rv;
      rImg.data[i4 + 2] = rv;
      rImg.data[i4 + 3] = 255;

      eImg.data[i4] = clampByte(out.emissiveR);
      eImg.data[i4 + 1] = clampByte(out.emissiveG);
      eImg.data[i4 + 2] = clampByte(out.emissiveB);
      eImg.data[i4 + 3] = 255;
    }
  }

  // Subtle tangent-space normalMap so spheres stay sleek and smooth without bumpy crinkling
  const normStrength = 0.65;
  for (let py = 0; py < sh; py++) {
    const ym = Math.max(0, py - 1);
    const yp = Math.min(sh - 1, py + 1);
    for (let px = 0; px < sw; px++) {
      const xm = (px - 1 + sw) % sw;
      const xp = (px + 1) % sw;
      const dx = (heights[py * sw + xp] - heights[py * sw + xm]) * normStrength;
      const dy = (heights[yp * sw + px] - heights[ym * sw + px]) * normStrength;
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;
      const i4 = (py * sw + px) * 4;
      nImg.data[i4] = clampByte((nx * 0.5 + 0.5) * 255);
      nImg.data[i4 + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      nImg.data[i4 + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      nImg.data[i4 + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  dCtx.putImageData(dImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const upscale = (src: HTMLCanvasElement, colorSpace: THREE.ColorSpace): THREE.CanvasTexture => {
    const fc = document.createElement('canvas');
    fc.width = w;
    fc.height = h;
    const fCtx = fc.getContext('2d')!;
    fCtx.imageSmoothingEnabled = true;
    fCtx.imageSmoothingQuality = 'high';
    fCtx.drawImage(src, 0, 0, w, h);
    const tex = new THREE.CanvasTexture(fc);
    tex.colorSpace = colorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  const set: BranchPbrTextureSet = {
    map: upscale(cBuf, THREE.SRGBColorSpace),
    normalMap: upscale(nBuf, THREE.NoColorSpace),
    displacementMap: upscale(dBuf, THREE.NoColorSpace),
    roughnessMap: upscale(rBuf, THREE.NoColorSpace),
    emissiveMap: upscale(eBuf, THREE.SRGBColorSpace),
  };
  branchPbrCache.set(branch, set);
  return set;
}

function sampleBranchSurfacePbr(
  branch: ConcreteEvolutionBranch,
  nx: number,
  ny: number,
  nz: number,
  lat: number,
  theta: number,
  f1: number,
  r1: number,
  f2: number,
  out: BranchTexSampleOut,
): void {
  if (branch === 'star') {
    // Volcanic caldera crust + glowing tectonic magma fissures
    const fissure = smoothstep(0.62, 0.92, r1) * (1.0 - Math.abs(ny) * 0.45);
    const ash = f1 * 0.65 + f2 * 0.35;
    out.r = 48 + ash * 68 + fissure * 180;
    out.g = 26 + ash * 32 + fissure * 75;
    out.b = 20 + ash * 22 + fissure * 15;
    out.height = Math.max(0.05, Math.min(0.98, 0.35 + f1 * 0.48 - fissure * 0.28 + f2 * 0.14));
    out.rough = 0.88 - fissure * 0.55;
    out.emissiveR = fissure * 255;
    out.emissiveG = fissure * 108;
    out.emissiveB = fissure * 22;
  } else if (branch === 'crystal') {
    // Stepped glacial mineral shelves + translucent quartz ice veins
    const terrace = Math.floor(f1 * 6.0) / 6.0;
    const facet = smoothstep(0.55, 0.88, r1);
    out.r = 148 + terrace * 72 + facet * 32;
    out.g = 210 + terrace * 38 + facet * 16;
    out.b = 238 + terrace * 17;
    out.height = Math.max(0.05, Math.min(0.98, 0.22 + terrace * 0.62 + facet * 0.16));
    out.rough = 0.14 + (1.0 - terrace) * 0.24;
    out.emissiveR = facet * 64;
    out.emissiveG = facet * 215;
    out.emissiveB = facet * 255;
  } else if (branch === 'void') {
    // Fractured pitch-obsidian plates + violet abyssal energy cracks
    const crack = smoothstep(0.66, 0.94, r1);
    const pit = smoothstep(0.32, 0.68, f1);
    out.r = 16 + pit * 28 + crack * 115;
    out.g = 12 + pit * 22 + crack * 40;
    out.b = 28 + pit * 46 + crack * 175;
    out.height = Math.max(0.02, Math.min(0.96, 0.18 + pit * 0.68 - crack * 0.34));
    out.rough = 0.18 + pit * 0.32;
    out.emissiveR = crack * 178;
    out.emissiveG = crack * 64;
    out.emissiveB = crack * 255;
  } else if (branch === 'nebula') {
    // Swirling ionized gas bands & luminous condensations
    const swirl = 0.5 + 0.5 * Math.sin(theta * 3.0 + ny * 6.0 + f1 * 5.2);
    const knot = smoothstep(0.56, 0.86, f2 * 0.6 + r1 * 0.4);
    out.r = 120 + swirl * 115 + knot * 40;
    out.g = 48 + (1.0 - swirl) * 95 + knot * 75;
    out.b = 155 + swirl * 90 + knot * 35;
    out.height = Math.max(0.1, Math.min(0.95, 0.35 + swirl * 0.38 + knot * 0.22));
    out.rough = 0.62 - knot * 0.25;
    out.emissiveR = (swirl * 0.45 + knot * 0.55) * 235;
    out.emissiveG = knot * 118;
    out.emissiveB = (0.4 + knot * 0.6) * 245;
  } else if (branch === 'chronos') {
    // Precision concentric stepped gold-bronze strata + carved astrolabe channels
    const step = Math.floor((f1 * 0.65 + (1.0 - lat) * 0.35) * 8.0) / 8.0;
    const groove = smoothstep(0.84, 0.98, Math.abs(Math.sin(ny * 18.0))) * 0.5 +
      smoothstep(0.88, 0.99, Math.abs(Math.cos(theta * 8.0))) * 0.5;
    out.r = 165 + step * 75 - groove * 45;
    out.g = 122 + step * 68 + groove * 45;
    out.b = 46 + step * 35 + groove * 135;
    out.height = Math.max(0.05, Math.min(0.98, 0.28 + step * 0.58 - groove * 0.32));
    out.rough = 0.24 + (1.0 - step) * 0.28;
    out.emissiveR = groove * 245;
    out.emissiveG = groove * 205;
    out.emissiveB = groove * 96;
  } else if (branch === 'solar_forge') {
    // Forged dark ribbed iron slag + superheated smelting trenches
    const rib = Math.pow(0.5 + 0.5 * Math.cos(theta * 8.0 + f1 * 2.2), 1.4);
    const molten = smoothstep(0.58, 0.9, r1 + (1.0 - rib) * 0.28);
    out.r = 62 + rib * 48 + molten * 190;
    out.g = 36 + rib * 28 + molten * 105;
    out.b = 32 + rib * 22 + molten * 28;
    out.height = Math.max(0.04, Math.min(0.98, 0.3 + rib * 0.52 - molten * 0.24));
    out.rough = 0.52 - molten * 0.24;
    out.emissiveR = molten * 255;
    out.emissiveG = molten * 125;
    out.emissiveB = molten * 24;
  } else if (branch === 'pulsar_forge') {
    // Meridian magnetic steel channels + intense cyan induction seams
    const meridian = smoothstep(0.76, 0.97, Math.abs(Math.cos(theta * 6.0 + ny * 1.4)));
    const poleCap = smoothstep(0.74, 0.94, lat);
    const alloy = f1 * 0.55 + f2 * 0.45;
    out.r = 44 + alloy * 58 + (meridian + poleCap) * 70;
    out.g = 78 + alloy * 82 + (meridian + poleCap) * 145;
    out.b = 126 + alloy * 88 + (meridian + poleCap) * 120;
    out.height = Math.max(0.05, Math.min(0.98, 0.32 + alloy * 0.34 - meridian * 0.28 + poleCap * 0.26));
    out.rough = 0.22 + (1.0 - meridian) * 0.28;
    out.emissiveR = (meridian * 0.4 + poleCap * 0.6) * 85;
    out.emissiveG = (meridian * 0.6 + poleCap * 0.7) * 235;
    out.emissiveB = Math.min(255, (meridian + poleCap) * 255);
  } else if (branch === 'bio_gaia') {
    // Raised emerald continents + sapphire oceans + glowing root vein networks
    const land = smoothstep(0.46, 0.62, f1);
    const veins = smoothstep(0.68, 0.92, r1) * land;
    out.r = (1.0 - land) * 18 + land * (34 + f2 * 48) + veins * 115;
    out.g = (1.0 - land) * 78 + land * (135 + f2 * 64) + veins * 110;
    out.b = (1.0 - land) * 148 + land * (54 + f2 * 32) + veins * 38;
    out.height = Math.max(0.06, Math.min(0.98, 0.16 + land * 0.58 + f2 * land * 0.16 + veins * 0.12));
    out.rough = (1.0 - land) * 0.14 + land * 0.72;
    out.emissiveR = veins * 125;
    out.emissiveG = veins * 250;
    out.emissiveB = veins * 105;
  } else if (branch === 'prism_matrix') {
    // Sharp crystalline mirror tiles + iridescent holographic circuit seams
    const tileU = Math.abs(((nx * 4.5 + nz * 4.5) % 1 + 1) % 1 - 0.5) * 2.0;
    const tileV = Math.abs(((ny * 4.5 + nx * 2.2) % 1 + 1) % 1 - 0.5) * 2.0;
    const seam = smoothstep(0.82, 0.97, Math.max(tileU, tileV));
    const facet = Math.floor(f1 * 4.0) / 4.0;
    out.r = 152 + facet * 76 + seam * 85;
    out.g = 112 + facet * 92 + seam * 115;
    out.b = 205 + facet * 48 + seam * 50;
    out.height = Math.max(0.08, Math.min(0.98, 0.32 + facet * 0.52 - seam * 0.32));
    out.rough = 0.08 + seam * 0.25;
    out.emissiveR = seam * 238;
    out.emissiveG = seam * 120;
    out.emissiveB = seam * 255;
  } else {
    // crimson_titan: Dark forged armor steel + jagged blood-red antimatter scars
    const scar = smoothstep(0.64, 0.92, r1);
    const plate = Math.floor(f1 * 5.0) / 5.0;
    out.r = 46 + plate * 38 + scar * 195;
    out.g = 22 + plate * 18 + scar * 36;
    out.b = 28 + plate * 22 + scar * 52;
    out.height = Math.max(0.04, Math.min(0.98, 0.28 + plate * 0.54 - scar * 0.34));
    out.rough = 0.34 + (1.0 - plate) * 0.26;
    out.emissiveR = scar * 255;
    out.emissiveG = scar * 44;
    out.emissiveB = scar * 74;
  }
}

// Smooth spherical core geometry helper (no vertex displacement or faceted sculpting)
function createSmoothCoreGeo(r: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(r, 48, 48);
}

// ---------------------------------------------------------------------------
// Shared Rock / Moon Helper for Branch Builders
// ---------------------------------------------------------------------------

function addSculptedAsteroidBelt(
  ctx: EvolutionBuildContext,
  count: number,
  minDist: number,
  maxDist: number,
  scaleBase: number,
  tiltX: number,
  tiltZ: number,
  speed: number,
  colorHex: number,
  emissiveHex: number,
  pbr: BranchPbrTextureSet,
  seedOffset: number,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.rotation.set(tiltX, 0, tiltZ);
  const rockGeo = ctx.createSculptedAsteroidGeometry(ctx.stage + ctx.bodyIdSeed + seedOffset, 1.25, 0.72, 1.08);
  const rockMat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: pbr.roughnessMap,
    color: colorHex,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity: 0.48,
    roughness: 0.56,
    metalness: 0.28,
  });
  ctx.evGeos.push(rockGeo);
  ctx.evMats.push(rockMat);

  for (let k = 0; k < count; k++) {
    const ang = (k / count) * Math.PI * 2;
    const t = (k % 5) / 4;
    const dist = THREE.MathUtils.lerp(minDist, maxDist, t);
    const m = new THREE.Mesh(rockGeo, rockMat);
    m.scale.setScalar(ctx.radius * scaleBase * (0.78 + (k % 3) * 0.22));
    m.position.set(Math.cos(ang) * dist, ((k % 3) - 1) * ctx.radius * 0.14, Math.sin(ang) * dist);
    m.rotation.set(k * 0.85, k * 1.15, 0.35);
    pivot.add(m);
  }
  ctx.evGroup.add(pivot);
  ctx.orbiters.push({ obj: pivot, speed, axis: 'y' });
  return pivot;
}

// ---------------------------------------------------------------------------
// Master Dispatcher: 10 Completely Independent Branch Builders (Stage 1..20)
// ---------------------------------------------------------------------------

export function buildBranchEvolutionModel(
  branch: ConcreteEvolutionBranch,
  ctx: EvolutionBuildContext,
): THREE.Object3D {
  const pbr = getOrCreateBranchPbrSet(branch, ctx.renderer);

  switch (branch) {
    case 'star':
      return buildStarBranch(ctx, pbr);
    case 'crystal':
      return buildCrystalBranch(ctx, pbr);
    case 'void':
      return buildVoidBranch(ctx, pbr);
    case 'nebula':
      return buildNebulaBranch(ctx, pbr);
    case 'chronos':
      return buildChronosBranch(ctx, pbr);
    case 'solar_forge':
      return buildSolarForgeBranch(ctx, pbr);
    case 'pulsar_forge':
      return buildPulsarForgeBranch(ctx, pbr);
    case 'bio_gaia':
      return buildBioGaiaBranch(ctx, pbr);
    case 'prism_matrix':
      return buildPrismMatrixBranch(ctx, pbr);
    case 'crimson_titan':
      return buildCrimsonTitanBranch(ctx, pbr);
  }
}

// ---------------------------------------------------------------------------
// 1. STAR — Sao Nhiệt Hạch: Smooth Volcanic/Magma Sphere -> Convective Star + Prominence Arches
// ---------------------------------------------------------------------------
function buildStarBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  if (stage <= 6) {
    // Smooth magma-veined sphere + clean atmosphere + sculpted asteroid belt
    const geo = createSmoothCoreGeo(r * (0.98 + stageNorm * 0.14));
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: pbr.roughnessMap,
      emissiveMap: pbr.emissiveMap,
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 1.15 + stage * 0.25,
      roughness: 0.62,
      metalness: 0.18,
    });
    spinGroup.add(new THREE.Mesh(geo, mat));
    evGeos.push(geo);
    evMats.push(mat);

    const atGeo = new THREE.SphereGeometry(r * 1.14, 36, 36);
    const atMat = createPlanetAtmosphereMaterial(glowHex, 1.05 + stageNorm * 0.35, 2.7);
    evGroup.add(new THREE.Mesh(atGeo, atMat));
    evGeos.push(atGeo);
    evMats.push(atMat);

    addSculptedAsteroidBelt(ctx, 12 + stage * 2, r * 1.45, r * 2.25, 0.11, 0.24, -0.18, 1.35, 0xc8a48c, glowHex, pbr, 11);
  } else {
    // Stages 7..20: Smooth convective photosphere + 3D solar prominence loop arches
    const coreRad = r * (0.78 + stageNorm * 0.34);
    const coreGeo = createSmoothCoreGeo(coreRad);
    const coreMat = createHighDefStarMaterial({
      coreColor: colCore.getHex(),
      midColor: colMid.getHex(),
      rimColor: glowHex,
      spotDarkness: 0.36,
      flareStrength: 1.35 + stageNorm * 0.65,
      granuleScale: 8.5 + stageNorm * 5.0,
    });
    spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
    evGeos.push(coreGeo);
    evMats.push(coreMat);
    timeMats.push(coreMat);

    const corGeo = new THREE.SphereGeometry(coreRad * 1.18, 40, 40);
    const corMat = createPlanetAtmosphereMaterial(glowHex, 1.2 + stageNorm * 0.35, 2.45);
    evGroup.add(new THREE.Mesh(corGeo, corMat));
    evGeos.push(corGeo);
    evMats.push(corMat);

    // 3D Magnetic Solar Prominence Loops arching cleanly above the smooth stellar surface
    const archCount = Math.min(12, 4 + Math.floor((stage - 5) * 0.65));
    const archMat = createEnergyFilamentShaderMaterial(th.jetB, glowHex, 3.2 + stageNorm * 1.1, 0.92);
    evMats.push(archMat);
    timeMats.push(archMat);
    for (let k = 0; k < archCount; k++) {
      const a = (k / archCount) * Math.PI * 2;
      const lat = ((k % 3) - 1) * 0.45;
      const archSpan = r * (0.58 + stageNorm * 0.55);
      const p0 = new THREE.Vector3(Math.cos(a - 0.26) * coreRad * 0.95, Math.sin(lat) * coreRad * 0.85, Math.sin(a - 0.26) * coreRad * 0.95);
      const p2 = new THREE.Vector3(Math.cos(a + 0.26) * coreRad * 0.95, Math.sin(lat + 0.2) * coreRad * 0.85, Math.sin(a + 0.26) * coreRad * 0.95);
      const pMid = new THREE.Vector3(Math.cos(a) * (coreRad + archSpan), Math.sin(lat + 0.1) * (coreRad + archSpan * 0.5), Math.sin(a) * (coreRad + archSpan));
      const tGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, pMid, p2]), 20, r * (0.042 + stageNorm * 0.025), 8, false);
      evGeos.push(tGeo);
      spinGroup.add(new THREE.Mesh(tGeo, archMat));
    }

    if (stage >= 10) {
      ctx.buildVolumetricPlasmaBelt(
        evGroup,
        coreRad * 1.38,
        r * (2.6 + stageNorm * 1.1),
        r * 0.16,
        colCore.getHex(),
        glowHex,
        stage >= 16 ? 4 : 2,
        0.72,
        1.75,
        0.22,
        -0.16,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
    }
    if (stage >= 15) {
      ctx.buildDualPoleJetPlume(spinGroup, coreRad, r * (5.2 + stageNorm * 2.2), th.jetB, glowHex, evGeos, evMats, timeMats, pixelMats, orbiters);
    }
  }

  ctx.buildStageParticleRing(
    evGroup,
    380 + stage * 44,
    r * 1.25,
    r * (2.3 + stageNorm * 1.4),
    r * 0.36,
    glowHex,
    th.jetB,
    stage >= 14 ? 'spiral_3arm' : 'spiral_arms',
    0.45,
    1.55,
    0.2,
    -0.15,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 2. CRYSTAL — Tinh Thể Băng: Smooth Iridescent Ice Globe + Hexagonal Diffraction Rings
// ---------------------------------------------------------------------------
function buildCrystalBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth glossy crystal globe (no jagged surface or crust-piercing spikes)
  const coreGeo = createSmoothCoreGeo(r * (0.95 + stageNorm * 0.16));
  const coreMat = new THREE.MeshPhysicalMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.1, 0.1),
    roughnessMap: pbr.roughnessMap,
    emissiveMap: pbr.emissiveMap,
    color: colCore.getHex(),
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.45 + stageNorm * 0.72,
    roughness: 0.12,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.9,
  });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);

  // Clean frosty atmosphere halo
  const auraGeo = new THREE.SphereGeometry(r * (1.16 + stageNorm * 0.18), 36, 36);
  const auraMat = createPlanetAtmosphereMaterial(th.jetA, 0.85 + stageNorm * 0.35, 2.6);
  evGroup.add(new THREE.Mesh(auraGeo, auraMat));
  evGeos.push(auraGeo);
  evMats.push(auraMat);

  // Faceted Ice-Ring Crown orbiting outside the smooth crystal planet (stages 3+)
  if (stage >= 3) {
    const ringCount = stage >= 12 ? 2 : 1;
    const ringMat = createEnergyFilamentShaderMaterial(th.jetA, 0xffffff, 2.2, 0.86);
    evMats.push(ringMat);
    timeMats.push(ringMat);
    for (let c = 0; c < ringCount; c++) {
      const fGeo = new THREE.TorusGeometry(r * (1.58 + c * 0.48), r * 0.055, 5, 6);
      const fMesh = new THREE.Mesh(fGeo, ringMat);
      const fPivot = new THREE.Group();
      fPivot.rotation.set(c === 0 ? 0.35 : -0.58, c * 0.5, c === 0 ? -0.25 : 0.42);
      fPivot.add(fMesh);
      evGroup.add(fPivot);
      evGeos.push(fGeo);
      orbiters.push({ obj: fPivot, speed: (c % 2 === 0 ? 1 : -1) * (0.75 + c * 0.3), axis: 'y' });
    }
  }

  // Orbiting ice-shard belt
  addSculptedAsteroidBelt(ctx, 10 + stage, r * 1.65, r * (2.5 + stageNorm * 0.9), 0.12, -0.32, 0.24, -1.1, 0xbae6fd, th.jetA, pbr, 29);

  if (stage >= 15) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.78, r * 5.8, th.jetA, 0xffffff, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  ctx.buildStageParticleRing(
    evGroup,
    420 + stage * 42,
    r * 1.4,
    r * (2.6 + stageNorm * 1.1),
    r * 0.28,
    0xffffff,
    th.jetA,
    stage >= 15 ? 'spiral_4arm' : 'flat_disk',
    0.42,
    1.35,
    -0.28,
    0.2,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 3. VOID — Hư Không & Kỳ Dị: Smooth Obsidian Sphere -> Event Horizon Singularity + Warp Halo
// ---------------------------------------------------------------------------
function buildVoidBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  if (stage <= 4) {
    // Smooth dark obsidian sphere with glowing abyssal veins
    const geo = createSmoothCoreGeo(r);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: pbr.roughnessMap,
      emissiveMap: pbr.emissiveMap,
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 1.45 + stage * 0.25,
      roughness: 0.24,
      metalness: 0.62,
    });
    spinGroup.add(new THREE.Mesh(geo, mat));
    evGeos.push(geo);
    evMats.push(mat);

    const atGeo = new THREE.SphereGeometry(r * 1.16, 36, 36);
    const atMat = createPlanetAtmosphereMaterial(glowHex, 1.1, 2.75);
    evGroup.add(new THREE.Mesh(atGeo, atMat));
    evGeos.push(atGeo);
    evMats.push(atMat);
  } else {
    // Stages 5..20: Smooth gravitational Void Core + violet rim glow
    const voidGeo = new THREE.SphereGeometry(r * (0.68 + stageNorm * 0.2), 48, 48);
    const voidMat = createEventHorizonMaterial();
    voidMat.uniforms.uRimColor.value.setHex(glowHex);
    spinGroup.add(new THREE.Mesh(voidGeo, voidMat));
    evGeos.push(voidGeo);
    evMats.push(voidMat);

    const atGeo = new THREE.SphereGeometry(r * (0.86 + stageNorm * 0.24), 36, 36);
    const atMat = createPlanetAtmosphereMaterial(glowHex, 1.25, 2.5);
    evGroup.add(new THREE.Mesh(atGeo, atMat));
    evGeos.push(atGeo);
    evMats.push(atMat);
  }

  // Sleek tilted Void Warp Ring (stages 2..7) -> Twisted Dark-Matter TorusKnot Warp Halo (stages 8+)
  if (stage >= 2 && stage < 8) {
    const warpGeo = new THREE.TorusGeometry(r * (1.42 + stageNorm * 0.25), r * 0.042, 12, 72);
    const warpMat = createEnergyFilamentShaderMaterial(glowHex, th.jetB, 2.6, 0.85);
    const warpPivot = new THREE.Group();
    warpPivot.rotation.set(0.55, 0.2, -0.35);
    warpPivot.add(new THREE.Mesh(warpGeo, warpMat));
    evGroup.add(warpPivot);
    evGeos.push(warpGeo);
    evMats.push(warpMat);
    timeMats.push(warpMat);
    orbiters.push({ obj: warpPivot, speed: -0.78, axis: 'y' });
  } else if (stage >= 8) {
    const knotGeo = new THREE.TorusKnotGeometry(r * (1.42 + stageNorm * 0.48), r * 0.048, 96, 10, 2, 3);
    const knotMat = createEnergyFilamentShaderMaterial(glowHex, th.jetA, 2.4, 0.84);
    const knotPivot = new THREE.Group();
    knotPivot.add(new THREE.Mesh(knotGeo, knotMat));
    evGroup.add(knotPivot);
    evGeos.push(knotGeo);
    evMats.push(knotMat);
    timeMats.push(knotMat);
    orbiters.push({ obj: knotPivot, speed: 1.1, axis: 'x' });
  }

  if (stage >= 12) {
    ctx.buildVolumetricPlasmaBelt(evGroup, r * 1.32, r * 3.1, r * 0.18, glowHex, 0x312e81, 3, 0.72, -1.6, 0.34, -0.22, evGeos, evMats, timeMats, orbiters);
  }
  if (stage >= 15) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.68, r * 6.5, glowHex, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  ctx.buildStageParticleRing(
    evGroup,
    460 + stage * 42,
    r * 1.1,
    r * (2.8 + stageNorm * 1.1),
    r * 0.44,
    glowHex,
    th.jetB,
    'spiral_arms',
    0.4,
    -1.65,
    0.34,
    -0.22,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 4. NEBULA — Tinh Vân Hỗn Mang: Smooth Luminous Core + Nested Volumetric Gas Shells
// ---------------------------------------------------------------------------
function buildNebulaBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth spherical nebula core
  const coreGeo = createSmoothCoreGeo(r * (0.88 + stageNorm * 0.18));
  const coreMat =
    stage <= 4
      ? new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.12, 0.12),
          emissiveMap: pbr.emissiveMap,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 0.95 + stage * 0.22,
          roughness: 0.52,
          metalness: 0.08,
        })
      : createHighDefStarMaterial({
          coreColor: colCore.getHex(),
          midColor: colMid.getHex(),
          rimColor: glowHex,
          spotDarkness: 0.1,
          flareStrength: 1.4,
          granuleScale: 6.2,
        });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);
  if (stage > 4) timeMats.push(coreMat as THREE.ShaderMaterial);

  // Nested counter-rotating smooth volumetric FBM gas cocoon shells
  const shellLayers = stage >= 11 ? 3 : 2;
  for (let s = 0; s < shellLayers; s++) {
    const shGeo = new THREE.SphereGeometry(r * (1.16 + s * 0.28 + stageNorm * 0.2), 40, 40);
    const shMat = createVolumetricNebulaShellMaterial(s % 2 === 0 ? th.jetA : th.jetB, glowHex, 0.44 - s * 0.08);
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.rotation.set(s * 0.48, s * 0.9, -s * 0.35);
    evGroup.add(shMesh);
    evGeos.push(shGeo);
    evMats.push(shMat);
    timeMats.push(shMat);
    orbiters.push({ obj: shMesh, speed: (s % 2 === 0 ? 1 : -1) * (0.42 + s * 0.16), axis: 'y' });
  }

  // Twin bipolar hourglass butterfly nebula lobes (stages 5+)
  if (stage >= 5) {
    const pts: THREE.Vector2[] = [];
    const lobeH = r * (1.65 + stageNorm * 1.45);
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const rad = r * (0.2 + Math.sin(t * Math.PI * 0.9) * (0.85 + stageNorm * 0.65));
      pts.push(new THREE.Vector2(rad, t * lobeH));
    }
    const bGeo = new THREE.LatheGeometry(pts, 36);
    const bMat = createVolumetricNebulaShellMaterial(th.jetA, th.jetB, 0.52);
    const bPivot = new THREE.Group();
    bPivot.rotation.set(0.32, 0, -0.24);
    const northB = new THREE.Mesh(bGeo, bMat);
    const southB = new THREE.Mesh(bGeo, bMat);
    southB.rotation.x = Math.PI;
    bPivot.add(northB, southB);
    evGroup.add(bPivot);
    evGeos.push(bGeo);
    evMats.push(bMat);
    timeMats.push(bMat);
    orbiters.push({ obj: bPivot, speed: 0.38, axis: 'y' });
  }

  // Orbiting glowing smooth gas-globule nurseries (stages 3+)
  if (stage >= 3) {
    const podCount = Math.min(12, 4 + Math.floor(stage * 0.45));
    const podGeo = new THREE.SphereGeometry(r * 0.18, 20, 20);
    const podMat = createVolumetricNebulaShellMaterial(th.jetB, th.jetA, 0.78);
    const podPivot = new THREE.Group();
    evGeos.push(podGeo);
    evMats.push(podMat);
    timeMats.push(podMat);
    for (let k = 0; k < podCount; k++) {
      const a = (k / podCount) * Math.PI * 2;
      const dist = r * (1.75 + (k % 3) * 0.38);
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(Math.cos(a) * dist, Math.sin(a * 2.5) * r * 0.58, Math.sin(a) * dist);
      podPivot.add(pod);
    }
    evGroup.add(podPivot);
    orbiters.push({ obj: podPivot, speed: -0.52, axis: 'y' });
  }

  ctx.buildStageParticleRing(
    evGroup,
    520 + stage * 48,
    r * 0.95,
    r * (2.8 + stageNorm * 1.4),
    r * 1.15,
    th.jetA,
    th.jetB,
    stage >= 14 ? 'spiral_4arm' : 'spiral_arms',
    0.55,
    1.15,
    0.25,
    -0.18,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 5. CHRONOS — Thời Không Hoàng Kim: Smooth Golden Sphere + Astrolabe Armillary Gimbal Rings
// ---------------------------------------------------------------------------
function buildChronosBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters, stageTechTex } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth machined gold-bronze sphere
  const coreGeo = createSmoothCoreGeo(r * (0.94 + stageNorm * 0.14));
  const coreMat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughnessMap: pbr.roughnessMap,
    emissiveMap: pbr.emissiveMap,
    color: colCore.getHex(),
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.65 + stageNorm * 0.55,
    metalness: 0.78,
    roughness: 0.22,
  });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);

  const atGeo = new THREE.SphereGeometry(r * (1.12 + stageNorm * 0.12), 36, 36);
  const atMat = createPlanetAtmosphereMaterial(glowHex, 0.88 + stageNorm * 0.25, 2.7);
  evGroup.add(new THREE.Mesh(atGeo, atMat));
  evGeos.push(atGeo);
  evMats.push(atMat);

  // Nested Armillary / Astrolabe Precision Gimbal Rings
  const gimbalCount = Math.min(4, 1 + Math.floor((stage + 2) / 5));
  const brassMat = new THREE.MeshStandardMaterial({
    map: stageTechTex,
    emissiveMap: stageTechTex,
    color: colCore.getHex(),
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.85,
    metalness: 0.9,
    roughness: 0.18,
  });
  const tickGeo = new THREE.BoxGeometry(r * 0.08, r * 0.22, r * 0.08);
  evGeos.push(tickGeo);
  evMats.push(brassMat);

  for (let g = 0; g < gimbalCount; g++) {
    const gRad = r * (1.36 + g * 0.38);
    const ringGeo = new THREE.TorusGeometry(gRad, r * 0.048, 4, 72);
    const pivot = new THREE.Group();
    pivot.rotation.set(g * 0.68, g * 0.42, (g % 2 === 0 ? 1 : -1) * 0.34);
    const ringMesh = new THREE.Mesh(ringGeo, brassMat);
    if (g === 0) ringMesh.rotation.x = Math.PI * 0.5;
    pivot.add(ringMesh);
    evGeos.push(ringGeo);

    const tickCount = 6 + g * 2;
    for (let t = 0; t < tickCount; t++) {
      const a = (t / tickCount) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, brassMat);
      if (g === 0) {
        tick.position.set(Math.cos(a) * gRad, 0, Math.sin(a) * gRad);
      } else {
        tick.position.set(Math.cos(a) * gRad, Math.sin(a) * gRad, 0);
      }
      tick.rotation.z = a;
      pivot.add(tick);
    }
    evGroup.add(pivot);
    orbiters.push({
      obj: pivot,
      speed: (g % 2 === 0 ? 1 : -1) * (0.52 + g * 0.22),
      axis: g === 1 ? 'x' : g === 2 ? 'z' : 'y',
    });
  }

  if (stage >= 12) {
    ctx.buildVolumetricPlasmaBelt(evGroup, r * 1.5, r * 3.1, r * 0.12, glowHex, th.jetB, 0, 0.66, 1.45, 0.14, -0.1, evGeos, evMats, timeMats, orbiters);
  }
  if (stage >= 16) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.72, r * 6.2, th.jetA, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  ctx.buildStageParticleRing(
    evGroup,
    460 + stage * 42,
    r * 1.35,
    r * (2.8 + stageNorm * 1.1),
    r * 0.24,
    th.jetA,
    th.jetB,
    stage >= 14 ? 'spiral_4arm' : 'flat_disk',
    0.42,
    1.25,
    0.16,
    -0.12,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 6. SOLAR_FORGE — Lò Rèn Siêu Tân Tinh: Smooth Superheated Core + Foundry Ring & Plasma Smelter
// ---------------------------------------------------------------------------
function buildSolarForgeBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters, stageTechTex } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();
  spinGroup.rotation.set(0.24, 0, -0.16);

  // Smooth core sphere (molten iron slag planetoid -> roaring nuclear star)
  const coreGeo = createSmoothCoreGeo(r * (0.94 + stageNorm * 0.16));
  const coreMat =
    stage <= 3
      ? new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.14, 0.14),
          roughnessMap: pbr.roughnessMap,
          emissiveMap: pbr.emissiveMap,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 1.25 + stageNorm * 0.65,
          metalness: 0.68,
          roughness: 0.32,
        })
      : createHighDefStarMaterial({
          coreColor: colCore.getHex(),
          midColor: colMid.getHex(),
          rimColor: glowHex,
          spotDarkness: 0.18,
          flareStrength: 1.55 + stageNorm * 0.45,
          granuleScale: 10.5,
        });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);
  if (stage > 3) timeMats.push(coreMat as THREE.ShaderMaterial);

  const atGeo = new THREE.SphereGeometry(r * (1.16 + stageNorm * 0.16), 36, 36);
  const atMat = createPlanetAtmosphereMaterial(glowHex, 1.15 + stageNorm * 0.3, 2.5);
  evGroup.add(new THREE.Mesh(atGeo, atMat));
  evGeos.push(atGeo);
  evMats.push(atMat);

  // Orbiting Dyson Foundry Ring cleanly circling the smooth sphere (stage 4+)
  if (stage >= 4) {
    const forgeRingMat = new THREE.MeshStandardMaterial({
      map: stageTechTex,
      emissiveMap: stageTechTex,
      color: 0x3b1d1a,
      emissive: new THREE.Color(th.jetA),
      emissiveIntensity: 0.92,
      metalness: 0.88,
      roughness: 0.22,
    });
    const forgeRingGeo = new THREE.TorusGeometry(r * (1.42 + stageNorm * 0.24), r * (0.065 + stageNorm * 0.025), 14, 64);
    const forgeRingMesh = new THREE.Mesh(forgeRingGeo, forgeRingMat);
    forgeRingMesh.rotation.x = Math.PI * 0.5;
    const ringPivot = new THREE.Group();
    ringPivot.rotation.set(0.24, 0, -0.16);
    ringPivot.add(forgeRingMesh);
    evGroup.add(ringPivot);
    evGeos.push(forgeRingGeo);
    evMats.push(forgeRingMat);
    orbiters.push({ obj: ringPivot, speed: 0.65, axis: 'y' });
  }

  // Heavy molten slag asteroid ring + volumetric smelting disc
  addSculptedAsteroidBelt(ctx, 10 + stage, r * 1.65, r * 2.7, 0.11, 0.24, -0.16, 1.55, 0x993322, glowHex, pbr, 47);

  if (stage >= 8) {
    ctx.buildVolumetricPlasmaBelt(evGroup, r * 1.38, r * (2.8 + stageNorm * 0.9), r * 0.17, colCore.getHex(), glowHex, 2, 0.78, 2.0, 0.24, -0.16, evGeos, evMats, timeMats, orbiters);
  }
  if (stage >= 15) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.68, r * 6.4, th.jetA, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  ctx.buildStageParticleRing(
    evGroup,
    480 + stage * 44,
    r * 1.25,
    r * (2.75 + stageNorm * 1.25),
    r * 0.34,
    glowHex,
    th.jetB,
    'spiral_arms',
    0.46,
    1.85,
    0.24,
    -0.16,
    evGeos,
    evMats,
    timeMats,
    pixelMats,
    orbiters,
  );

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 7. PULSAR_FORGE — Sao Neutron Từ Trường: Smooth Magnetized Sphere + Dipole Flux + Helmholtz Coils + Lighthouse Cones
// ---------------------------------------------------------------------------
function buildPulsarForgeBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters, stageTechTex } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth neutron/metallic sphere
  const coreRad = r * (0.9 + stageNorm * 0.14);
  const coreGeo = createSmoothCoreGeo(coreRad);
  const coreMat =
    stage <= 3
      ? new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.14, 0.14),
          roughnessMap: pbr.roughnessMap,
          emissiveMap: pbr.emissiveMap,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 0.95 + stage * 0.25,
          metalness: 0.78,
          roughness: 0.22,
        })
      : createHighDefStarMaterial({
          coreColor: colCore.getHex(),
          midColor: colMid.getHex(),
          rimColor: glowHex,
          spotDarkness: 0.12,
          flareStrength: 1.45 + stageNorm * 0.45,
          granuleScale: 9.2,
        });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);
  if (stage > 3) timeMats.push(coreMat as THREE.ShaderMaterial);

  // Magnetic dipole meridian flux arches sweeping around the smooth sphere
  const arcCount = Math.min(12, 4 + Math.floor(stage * 0.5));
  const arcMat = createEnergyFilamentShaderMaterial(th.jetA, colCore.getHex(), 2.4 + stageNorm * 1.4, 0.88);
  evMats.push(arcMat);
  timeMats.push(arcMat);
  const arcPivot = new THREE.Group();
  const arcR = r * (1.28 + stageNorm * 0.58);
  for (let k = 0; k < arcCount; k++) {
    const ang = (k / arcCount) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 16; j++) {
      const t = (j / 16) * Math.PI;
      const sinT = Math.sin(t);
      const rDip = r * 0.72 + arcR * sinT * sinT;
      pts.push(new THREE.Vector3(Math.cos(ang) * rDip * sinT, rDip * Math.cos(t) * 0.9, Math.sin(ang) * rDip * sinT));
    }
    const tGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, r * (0.024 + stageNorm * 0.015), 7, false);
    evGeos.push(tGeo);
    arcPivot.add(new THREE.Mesh(tGeo, arcMat));
  }
  evGroup.add(arcPivot);
  orbiters.push({ obj: arcPivot, speed: 0.65 + stageNorm * 0.35, axis: 'y' });

  // Multi-axis Helmholtz Dynamo Rings (stages 2+)
  if (stage >= 2) {
    const coilCount = stage >= 14 ? 3 : stage >= 7 ? 2 : 1;
    const coilMat = new THREE.MeshStandardMaterial({
      map: stageTechTex,
      color: th.jetB,
      emissive: new THREE.Color(th.jetA),
      emissiveIntensity: 0.78,
      metalness: 0.88,
      roughness: 0.2,
    });
    evMats.push(coilMat);
    for (let c = 0; c < coilCount; c++) {
      const cGeo = new THREE.TorusGeometry(r * (1.42 + c * 0.36), r * 0.048, 10, 56);
      const cMesh = new THREE.Mesh(cGeo, coilMat);
      const cPivot = new THREE.Group();
      cPivot.rotation.set(c === 0 ? Math.PI * 0.5 : c * 0.78, c * 0.62, 0.35 * c);
      cPivot.add(cMesh);
      evGroup.add(cPivot);
      evGeos.push(cGeo);
      orbiters.push({ obj: cPivot, speed: (c % 2 === 0 ? 1 : -1) * (0.7 + c * 0.28), axis: c === 1 ? 'x' : 'z' });
    }
  }

  // Tilted Relativistic Pulsar Lighthouse Cones (stages 4+)
  if (stage >= 4) {
    const beamLen = r * (2.5 + stageNorm * 3.1);
    const coneGeo = new THREE.ConeGeometry(r * (0.26 + stageNorm * 0.24), beamLen, 24, 1, true);
    const coneMat = createPolarJetMaterial(th.jetA);
    evGeos.push(coneGeo);
    evMats.push(coneMat);
    timeMats.push(coneMat);

    const beamPivot = new THREE.Group();
    beamPivot.rotation.z = 0.68;
    const northCone = new THREE.Mesh(coneGeo, coneMat);
    northCone.rotation.x = Math.PI;
    northCone.position.y = r * 0.75 + beamLen * 0.5;
    const southCone = new THREE.Mesh(coneGeo, coneMat);
    southCone.position.y = -(r * 0.75 + beamLen * 0.5);
    beamPivot.add(northCone, southCone);
    evGroup.add(beamPivot);
    orbiters.push({ obj: beamPivot, speed: 1.5, axis: 'y' });
  }

  if (stage >= 8) {
    const satPivot = new THREE.Group();
    const satCount = Math.min(8, 2 + Math.floor((stage - 6) / 2));
    const satGeo = new THREE.OctahedronGeometry(r * 0.16, 0);
    const satMat = new THREE.MeshStandardMaterial({
      color: colCore.getHex(),
      emissive: new THREE.Color(th.jetA),
      emissiveIntensity: 1.15,
      metalness: 0.75,
      roughness: 0.2,
    });
    evGeos.push(satGeo);
    evMats.push(satMat);
    for (let i = 0; i < satCount; i++) {
      const a = (i / satCount) * Math.PI * 2;
      const m = new THREE.Mesh(satGeo, satMat);
      m.position.set(Math.cos(a) * r * 1.95, Math.sin(a * 2) * r * 0.22, Math.sin(a) * r * 1.95);
      satPivot.add(m);
    }
    evGroup.add(satPivot);
    orbiters.push({ obj: satPivot, speed: -0.85, axis: 'y' });
  }

  if (stage >= 10) {
    ctx.buildStageParticleRing(evGroup, 460 + stage * 42, r * 1.35, r * (2.6 + stageNorm * 1.3), r * 0.26, th.jetA, glowHex, stage >= 15 ? 'spiral_3arm' : 'spiral_arms', 0.52, 1.6, 0.22, -0.18, evGeos, evMats, timeMats, pixelMats, orbiters);
  }
  if (stage >= 16) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.68, r * 5.6, th.jetA, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 8. BIO_GAIA — Cổ Thụ Sinh Quyển: Smooth Biosphere Globe + Orbital Vine Trellis + Lotus Crown + DNA Helix
// ---------------------------------------------------------------------------
function buildBioGaiaBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth ocean & emerald continent sphere (no stepped surface ridges or blocky tree protrusions)
  const coreGeo = createSmoothCoreGeo(r * (0.94 + stageNorm * 0.14));
  const coreMat =
    stage <= 5
      ? new THREE.MeshPhysicalMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.12, 0.12),
          roughnessMap: pbr.roughnessMap,
          emissiveMap: pbr.emissiveMap,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 0.8 + stage * 0.18,
          roughness: 0.36,
          metalness: 0.12,
          clearcoat: 0.65,
        })
      : createHighDefStarMaterial({
          coreColor: colCore.getHex(),
          midColor: colMid.getHex(),
          rimColor: glowHex,
          spotDarkness: 0.12,
          flareStrength: 1.15 + stageNorm * 0.4,
          granuleScale: 6.4,
        });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);
  if (stage > 5) timeMats.push(coreMat as THREE.ShaderMaterial);

  const atGeo = new THREE.SphereGeometry(r * (1.14 + stageNorm * 0.14), 36, 36);
  const atMat = createPlanetAtmosphereMaterial(th.jetA, 0.92 + stageNorm * 0.3, 2.65);
  evGroup.add(new THREE.Mesh(atGeo, atMat));
  evGeos.push(atGeo);
  evMats.push(atMat);

  // Woven 3D bioluminescent orbital vine trellises orbiting smoothly outside the sphere
  const vineCount = Math.min(8, 3 + Math.floor(stage / 3));
  const vineMat = createEnergyFilamentShaderMaterial(th.jetA, th.jetB, 1.35, 0.88);
  evMats.push(vineMat);
  timeMats.push(vineMat);
  const vinePivot = new THREE.Group();
  for (let v = 0; v < vineCount; v++) {
    const basePhase = (v / vineCount) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 24; j++) {
      const t = (j / 24) * Math.PI;
      const twist = basePhase + t * 2.4;
      const rad = r * (1.18 + Math.sin(t * 3) * 0.14 + stageNorm * 0.22);
      pts.push(new THREE.Vector3(Math.cos(twist) * Math.sin(t) * rad, Math.cos(t) * rad * 1.14, Math.sin(twist) * Math.sin(t) * rad));
    }
    const tGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, r * 0.032, 7, false);
    evGeos.push(tGeo);
    vinePivot.add(new THREE.Mesh(tGeo, vineMat));
  }
  evGroup.add(vinePivot);
  orbiters.push({ obj: vinePivot, speed: 0.34, axis: 'y' });

  // Blooming Lotus Petal Crown Arcs (stages 2+)
  if (stage >= 2) {
    const petalCount = Math.min(12, 4 + Math.floor(stage * 0.45));
    const petalMat = new THREE.MeshStandardMaterial({
      color: colMid.getHex(),
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    evMats.push(petalMat);
    const lotusCrown = new THREE.Group();
    const petalGeo = new THREE.SphereGeometry(r * 0.46, 16, 12);
    petalGeo.scale(0.45, 1.65, 0.14);
    evGeos.push(petalGeo);
    for (let p = 0; p < petalCount; p++) {
      const a = (p / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      const distP = r * (1.28 + stageNorm * 0.44);
      petal.position.set(Math.cos(a) * distP, 0, Math.sin(a) * distP);
      petal.rotation.y = -a + Math.PI * 0.5;
      petal.rotation.x = 0.58;
      lotusCrown.add(petal);
    }
    evGroup.add(lotusCrown);
    orbiters.push({ obj: lotusCrown, speed: -0.42, axis: 'y' });
  }

  // Giant Double-Helix Botanical Orbital Rings (stages 7+)
  if (stage >= 7) {
    const helixPivot = new THREE.Group();
    helixPivot.rotation.set(0.32, 0, -0.24);
    const helixMat = new THREE.MeshStandardMaterial({
      color: th.jetB,
      emissive: new THREE.Color(th.jetA),
      emissiveIntensity: 0.82,
      roughness: 0.28,
      metalness: 0.3,
    });
    evMats.push(helixMat);
    const helixR = r * (1.85 + stageNorm * 0.55);
    for (let strand = 0; strand < 2; strand++) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 48; j++) {
        const a = (j / 48) * Math.PI * 2;
        const wave = Math.sin(a * 6 + strand * Math.PI) * r * 0.22;
        const rad = helixR + Math.cos(a * 6 + strand * Math.PI) * r * 0.16;
        pts.push(new THREE.Vector3(Math.cos(a) * rad, wave, Math.sin(a) * rad));
      }
      const hGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, r * 0.036, 8, true);
      evGeos.push(hGeo);
      helixPivot.add(new THREE.Mesh(hGeo, helixMat));
    }
    evGroup.add(helixPivot);
    orbiters.push({ obj: helixPivot, speed: 0.48, axis: 'y' });
  }

  if (stage >= 11) {
    ctx.buildStageParticleRing(evGroup, 520 + stage * 45, r * 1.4, r * (2.8 + stageNorm * 1.2), r * 0.45, glowHex, th.jetB, stage >= 16 ? 'spiral_4arm' : 'spiral_arms', 0.56, 1.05, 0.28, 0.2, evGeos, evMats, timeMats, pixelMats, orbiters);
  }
  if (stage >= 15) {
    const cageGeo = new THREE.IcosahedronGeometry(r * 1.65, 1);
    ctx.buildEdgeCageTubes(evGroup, cageGeo, r * 0.025, 1.12, th.jetA, th.jetB, 1.4, 0.72, evGeos, evMats, timeMats);
    cageGeo.dispose();
  }

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 9. PRISM_MATRIX — Ma Trận Lăng Kính: Smooth Iridescent Glass Sphere + Mirror Shards + Laser Lattice
// ---------------------------------------------------------------------------
function buildPrismMatrixBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth glossy iridescent crystal sphere (no jagged angular polyhedron core)
  const coreGeo = createSmoothCoreGeo(r * (0.96 + stageNorm * 0.14));
  const coreMat = new THREE.MeshPhysicalMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.08, 0.08),
    roughnessMap: pbr.roughnessMap,
    emissiveMap: pbr.emissiveMap,
    color: colCore.getHex(),
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.62 + stageNorm * 0.58,
    metalness: 0.42,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 1.0,
    transparent: stage >= 4,
    opacity: stage >= 4 ? 0.74 : 1.0,
  });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);

  if (stage >= 4) {
    // Glowing inner smooth optical star core inside the translucent sphere
    const innerGeo = new THREE.SphereGeometry(r * 0.62, 32, 32);
    const innerMat = createHighDefStarMaterial({
      coreColor: 0xffffff,
      midColor: colMid.getHex(),
      rimColor: glowHex,
      spotDarkness: 0.06,
      flareStrength: 1.5,
      granuleScale: 7.0,
    });
    spinGroup.add(new THREE.Mesh(innerGeo, innerMat));
    evGeos.push(innerGeo);
    evMats.push(innerMat);
    timeMats.push(innerMat);
  }

  // Counter-rotating Triangular & Hexagonal Diffraction Frame Rings
  const frameCount = Math.min(4, 1 + Math.floor(stage / 5));
  const frameMat = createEnergyFilamentShaderMaterial(th.jetA, th.jetB, 2.4, 0.88);
  evMats.push(frameMat);
  timeMats.push(frameMat);
  for (let f = 0; f < frameCount; f++) {
    const segs = f % 2 === 0 ? 3 : 6;
    const fGeo = new THREE.TorusGeometry(r * (1.44 + f * 0.36), r * 0.036, 4, segs);
    const fMesh = new THREE.Mesh(fGeo, frameMat);
    const fPivot = new THREE.Group();
    fPivot.rotation.set(f * 0.65, f * 0.45, f * 0.72);
    fPivot.add(fMesh);
    evGroup.add(fPivot);
    evGeos.push(fGeo);
    orbiters.push({ obj: fPivot, speed: (f % 2 === 0 ? 1 : -1) * (0.7 + f * 0.2), axis: f % 2 === 0 ? 'y' : 'x' });
  }

  // Floating Mirror-Shard Pyramids & Refraction Laser Spokes (stages 3+)
  if (stage >= 3) {
    const shardCount = Math.min(10, 3 + Math.floor(stage * 0.38));
    const shardGeo = new THREE.TetrahedronGeometry(r * 0.24, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: colCore.getHex(),
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 0.92,
      metalness: 0.92,
      roughness: 0.08,
      flatShading: true,
    });
    const laserGeo = new THREE.CylinderGeometry(r * 0.014, r * 0.014, r * 1.65, 6);
    const laserMat = new THREE.MeshBasicMaterial({
      color: th.jetB,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    evGeos.push(shardGeo, laserGeo);
    evMats.push(shardMat, laserMat);

    const shardPivot = new THREE.Group();
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const yOff = ((i % 3) - 1) * r * 0.48;
      const distS = r * (1.72 + stageNorm * 0.45);
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(Math.cos(a) * distS, yOff, Math.sin(a) * distS);
      shard.lookAt(0, 0, 0);
      shardPivot.add(shard);

      const beam = new THREE.Mesh(laserGeo, laserMat);
      beam.position.copy(shard.position).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(_unitY, _tmpVecB.copy(shard.position).normalize());
      shardPivot.add(beam);
    }
    evGroup.add(shardPivot);
    orbiters.push({ obj: shardPivot, speed: -0.58, axis: 'y' });
  }

  // Nested Tesseract Cage & Diffraction Halo (stages 10+)
  if (stage >= 10) {
    const cubeGeo = new THREE.BoxGeometry(r * 2.12, r * 2.12, r * 2.12);
    const cageA = ctx.buildEdgeCageTubes(evGroup, cubeGeo, r * 0.024, 1.06, th.jetA, colCore.getHex(), 1.8, 0.82, evGeos, evMats, timeMats);
    cubeGeo.dispose();
    orbiters.push({ obj: cageA, speed: 0.44, axis: 'x' });

    ctx.buildStageParticleRing(evGroup, 500 + stage * 42, r * 1.3, r * (2.9 + stageNorm * 1.1), r * 0.35, th.jetA, th.jetB, stage >= 15 ? 'figure_eight' : 'spiral_3arm', 0.52, 1.4, 0.32, -0.24, evGeos, evMats, timeMats, pixelMats, orbiters);
  }
  if (stage >= 16) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.62, r * 5.8, th.jetA, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  evGroup.add(spinGroup);
  return spinGroup;
}

// ---------------------------------------------------------------------------
// 10. CRIMSON_TITAN — Huyết Tinh Phản Vật Chất: Smooth Crimson Sphere + Serrated Saw Belts + Siege Monoliths
// ---------------------------------------------------------------------------
function buildCrimsonTitanBranch(ctx: EvolutionBuildContext, pbr: BranchPbrTextureSet): THREE.Object3D {
  const { radius: r, stage, colCore, colMid, colRim, theme: th, evGroup, evGeos, evMats, timeMats, pixelMats, orbiters, stageTechTex } = ctx;
  const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
  const glowHex = colRim.getHex();
  const spinGroup = new THREE.Group();

  // Smooth crimson metallic / stellar sphere
  const coreGeo = createSmoothCoreGeo(r * (0.96 + stageNorm * 0.14));
  const coreMat =
    stage <= 3
      ? new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.14, 0.14),
          roughnessMap: pbr.roughnessMap,
          emissiveMap: pbr.emissiveMap,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 1.05 + stage * 0.25,
          metalness: 0.68,
          roughness: 0.28,
        })
      : createHighDefStarMaterial({
          coreColor: colCore.getHex(),
          midColor: colMid.getHex(),
          rimColor: glowHex,
          spotDarkness: 0.24,
          flareStrength: 1.65 + stageNorm * 0.55,
          granuleScale: 8.2,
        });
  spinGroup.add(new THREE.Mesh(coreGeo, coreMat));
  evGeos.push(coreGeo);
  evMats.push(coreMat);
  if (stage > 3) timeMats.push(coreMat as THREE.ShaderMaterial);

  const atGeo = new THREE.SphereGeometry(r * (1.14 + stageNorm * 0.14), 36, 36);
  const atMat = createPlanetAtmosphereMaterial(glowHex, 1.05 + stageNorm * 0.3, 2.55);
  evGroup.add(new THREE.Mesh(atGeo, atMat));
  evGeos.push(atGeo);
  evMats.push(atMat);

  // Heavy Serrated Iron/Obsidian Saw-Blade Armor Rings
  const ringTiers = stage >= 11 ? 2 : 1;
  const armorSteelMat = new THREE.MeshStandardMaterial({
    map: stageTechTex,
    color: 0x1e1b2e,
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.48 + stageNorm * 0.45,
    metalness: 0.88,
    roughness: 0.26,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: th.jetB,
    emissive: new THREE.Color(th.jetA),
    emissiveIntensity: 0.95,
    metalness: 0.74,
    roughness: 0.22,
  });
  evMats.push(armorSteelMat, spikeMat);

  const spikeCount = Math.min(18, 6 + stage);
  const spikeGeo = new THREE.ConeGeometry(r * 0.13, r * (0.48 + stageNorm * 0.35), 4);
  evGeos.push(spikeGeo);

  for (let rt = 0; rt < ringTiers; rt++) {
    const sawR = r * (1.42 + rt * 0.54);
    const sawBeltGeo = new THREE.TorusGeometry(sawR, r * 0.08, 8, 42);
    evGeos.push(sawBeltGeo);
    const sawPivot = new THREE.Group();
    sawPivot.rotation.set(rt === 0 ? 0.22 : -0.45, 0, rt === 0 ? -0.18 : 0.38);
    const beltMesh = new THREE.Mesh(sawBeltGeo, armorSteelMat);
    beltMesh.rotation.x = Math.PI * 0.5;
    sawPivot.add(beltMesh);

    for (let sp = 0; sp < spikeCount; sp++) {
      const a = (sp / spikeCount) * Math.PI * 2;
      const tooth = new THREE.Mesh(spikeGeo, spikeMat);
      tooth.position.set(Math.cos(a) * (sawR + r * 0.18), 0, Math.sin(a) * (sawR + r * 0.18));
      tooth.rotation.z = -Math.PI * 0.5;
      tooth.rotation.y = -a;
      sawPivot.add(tooth);
    }
    evGroup.add(sawPivot);
    orbiters.push({ obj: sawPivot, speed: (rt % 2 === 0 ? 1 : -1) * (0.68 + rt * 0.25), axis: 'y' });
  }

  // Orbiting Siege Bastion Monolith Towers (stages 5+)
  if (stage >= 5) {
    const pylonCount = Math.min(8, 3 + Math.floor((stage - 4) / 2));
    const pylonGeo = new THREE.BoxGeometry(r * 0.22, r * (0.95 + stageNorm * 0.55), r * 0.22);
    evGeos.push(pylonGeo);
    const bastionPivot = new THREE.Group();
    for (let p = 0; p < pylonCount; p++) {
      const a = (p / pylonCount) * Math.PI * 2;
      const pylon = new THREE.Mesh(pylonGeo, armorSteelMat);
      pylon.position.set(Math.cos(a) * r * 1.95, 0, Math.sin(a) * r * 1.95);
      pylon.rotation.y = -a;
      pylon.rotation.z = 0.28;
      bastionPivot.add(pylon);
    }
    evGroup.add(bastionPivot);
    orbiters.push({ obj: bastionPivot, speed: -0.46, axis: 'y' });
  }

  if (stage >= 10) {
    ctx.buildVolumetricPlasmaBelt(evGroup, r * 1.15, r * (3.1 + stageNorm * 0.9), r * 0.22, th.jetA, colMid.getHex(), 4, 0.78, 1.7, 0.18, 0.14, evGeos, evMats, timeMats, orbiters);
    ctx.buildStageParticleRing(evGroup, 560 + stage * 45, r * 1.25, r * (3.2 + stageNorm * 1.1), r * 0.36, glowHex, th.jetB, stage >= 15 ? 'spiral_4arm' : 'spiral_arms', 0.56, 1.5, 0.18, 0.14, evGeos, evMats, timeMats, pixelMats, orbiters);
  }
  if (stage >= 15) {
    ctx.buildDualPoleJetPlume(spinGroup, r * 0.72, r * 6.4, th.jetA, th.jetB, evGeos, evMats, timeMats, pixelMats, orbiters);
  }

  evGroup.add(spinGroup);
  return spinGroup;
}
