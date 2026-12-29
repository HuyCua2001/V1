import * as THREE from 'three';
import type { RandomPlanetArchetype } from './types';

function createRng(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function hash3Fast(ix: number, iy: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function noise3Fast(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3Fast(ix, iy, iz, seed);
  const n100 = hash3Fast(ix + 1, iy, iz, seed);
  const n010 = hash3Fast(ix, iy + 1, iz, seed);
  const n110 = hash3Fast(ix + 1, iy + 1, iz, seed);
  const n001 = hash3Fast(ix, iy, iz + 1, seed);
  const n101 = hash3Fast(ix + 1, iy, iz + 1, seed);
  const n011 = hash3Fast(ix, iy + 1, iz + 1, seed);
  const n111 = hash3Fast(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3Fast(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.54;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3Fast(x * freq, y * freq, z * freq, seed + i * 97);
    norm += amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum / norm;
}

function ridged3Fast(x: number, y: number, z: number, seed: number): number {
  const n1 = 1.0 - Math.abs(noise3Fast(x, y, z, seed) * 2.0 - 1.0);
  const n2 = 1.0 - Math.abs(noise3Fast(x * 2.2, y * 2.2, z * 2.2, seed + 53) * 2.0 - 1.0);
  return Math.pow(n1 * 0.65 + n2 * 0.35, 2.2);
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Renders seamless 3D spherical FBM terrain/cloud/roughness fields onto 320x160 buffers
 * and blits bilinearly onto 1024x512 target canvases without seams or polar distortion.
 */
function paintSeamlessSphereFbm(
  cCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D | null,
  w: number,
  h: number,
  seed: number,
  sampler: (
    nx: number,
    ny: number,
    nz: number,
    lat: number,
    fbm: number,
    ridge: number,
    detail: number,
    outRgbaBumpRough: [number, number, number, number, number, number],
  ) => void,
) {
  const sw = 320;
  const sh = 160;
  const tmpC = document.createElement('canvas');
  tmpC.width = sw;
  tmpC.height = sh;
  const tcCtx = tmpC.getContext('2d')!;
  const cImg = tcCtx.createImageData(sw, sh);

  const tmpB = document.createElement('canvas');
  tmpB.width = sw;
  tmpB.height = sh;
  const tbCtx = tmpB.getContext('2d')!;
  const bImg = tbCtx.createImageData(sw, sh);

  let tmpR: HTMLCanvasElement | null = null;
  let trCtx: CanvasRenderingContext2D | null = null;
  let rImg: ImageData | null = null;
  if (rCtx) {
    tmpR = document.createElement('canvas');
    tmpR.width = sw;
    tmpR.height = sh;
    trCtx = tmpR.getContext('2d')!;
    rImg = trCtx.createImageData(sw, sh);
  }

  const out: [number, number, number, number, number, number] = [0, 0, 0, 255, 128, 180];
  const cData = cImg.data;
  const bData = bImg.data;
  const rData = rImg?.data ?? null;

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

      const fbm = fbm3Fast(nx * 2.8, ny * 2.8, nz * 2.8, seed, 3);
      const ridge = ridged3Fast(nx * 4.4, ny * 4.4, nz * 4.4, seed + 211);
      const detail = fbm3Fast(nx * 9.5 + 3.1, ny * 9.5 - 1.7, nz * 9.5 + 2.4, seed + 409, 2);

      sampler(nx, ny, nz, lat, fbm, ridge, detail, out);
      const idx = (py * sw + px) * 4;
      cData[idx] = clampByte(out[0]);
      cData[idx + 1] = clampByte(out[1]);
      cData[idx + 2] = clampByte(out[2]);
      cData[idx + 3] = clampByte(out[3]);

      const bv = clampByte(out[4]);
      bData[idx] = bv;
      bData[idx + 1] = bv;
      bData[idx + 2] = bv;
      bData[idx + 3] = 255;

      if (rData) {
        const rv = clampByte(out[5]);
        rData[idx] = rv;
        rData[idx + 1] = rv;
        rData[idx + 2] = rv;
        rData[idx + 3] = 255;
      }
    }
  }

  tcCtx.putImageData(cImg, 0, 0);
  tbCtx.putImageData(bImg, 0, 0);
  cCtx.drawImage(tmpC, 0, 0, w, h);
  bCtx.drawImage(tmpB, 0, 0, w, h);
  if (rCtx && trCtx && rImg && tmpR) {
    trCtx.putImageData(rImg, 0, 0);
    rCtx.drawImage(tmpR, 0, 0, w, h);
  }
}

/**
 * Generates a sharp luminous particle sprite texture for accretion disk sparks and stars.
 */
export function createParticleSpriteTexture(
  renderer: THREE.WebGLRenderer,
  softness: 'crisp' | 'soft' = 'crisp',
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const center = size / 2;
  const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);

  if (softness === 'crisp') {
    gradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    gradient.addColorStop(0.22, 'rgba(255, 255, 255, 0.94)');
    gradient.addColorStop(0.45, 'rgba(255, 240, 220, 0.40)');
    gradient.addColorStop(0.75, 'rgba(255, 210, 170, 0.08)');
    gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  } else {
    gradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    gradient.addColorStop(0.18, 'rgba(255, 248, 235, 0.72)');
    gradient.addColorStop(0.45, 'rgba(255, 200, 150, 0.24)');
    gradient.addColorStop(0.78, 'rgba(200, 100, 80, 0.05)');
    gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;
  return texture;
}

/**
 * High-resolution 1024x512 procedural albedo, bump, & roughness textures for the rust-crimson planetoid.
 */
export function createPlanetTextures(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;

  paintSeamlessSphereFbm(colorCtx, bumpCtx, roughCtx, width, height, 4219, (_nx, _ny, _nz, lat, fbm, ridge, detail, out) => {
    const highland = Math.max(0, (fbm - 0.35) * 1.45);
    const frost = Math.max(0, (lat - 0.78) * 3.8 + (detail - 0.55) * 0.45);
    const rust = 0.55 + 0.45 * detail;
    let r = 82 + highland * 92 + ridge * 38 + rust * 24;
    let g = 24 + highland * 36 + ridge * 18;
    let b = 12 + highland * 22 + ridge * 10;
    if (frost > 0.22) {
      const f = Math.min(0.65, (frost - 0.22) * 0.85);
      r = r * (1 - f) + 215 * f;
      g = g * (1 - f) + 172 * f;
      b = b * (1 - f) + 158 * f;
    }
    out[0] = r;
    out[1] = g;
    out[2] = b;
    out[3] = 255;
    out[4] = 88 + highland * 95 + ridge * 68;
    out[5] = 232 - ridge * 65 - Math.min(45, frost * 30);
  });

  const rand = createRng(4219);

  // Fine tectonic ridges and dust bands
  for (let i = 0; i < 85; i++) {
    const y = rand() * height;
    const h = 3 + rand() * 18;
    colorCtx.fillStyle = rand() > 0.5 ? 'rgba(218, 88, 44, 0.14)' : 'rgba(32, 6, 3, 0.18)';
    colorCtx.fillRect(0, y, width, h);
    bumpCtx.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.1)' : 'rgba(40,40,40,0.1)';
    bumpCtx.fillRect(0, y, width, h);
  }

  // Crisp multi-scale impact craters + ejecta rays & micro-pits
  for (let i = 0; i < 420; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 2 + Math.pow(rand(), 1.8) * 32;

    const craterGrad = colorCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    craterGrad.addColorStop(0, 'rgba(30, 6, 3, 0.52)');
    craterGrad.addColorStop(0.68, 'rgba(118, 34, 19, 0.22)');
    craterGrad.addColorStop(0.88, 'rgba(235, 118, 72, 0.38)');
    craterGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    colorCtx.fillStyle = craterGrad;
    colorCtx.beginPath();
    colorCtx.arc(x, y, r, 0, Math.PI * 2);
    colorCtx.fill();

    const bumpGrad = bumpCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    bumpGrad.addColorStop(0, 'rgba(16, 16, 16, 0.78)');
    bumpGrad.addColorStop(0.74, 'rgba(95, 95, 95, 0.3)');
    bumpGrad.addColorStop(0.9, 'rgba(250, 250, 250, 0.76)');
    bumpGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bumpCtx.fillStyle = bumpGrad;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r, 0, Math.PI * 2);
    bumpCtx.fill();

    roughCtx.fillStyle = rand() > 0.5 ? 'rgba(240,240,240,0.28)' : 'rgba(110,110,110,0.26)';
    roughCtx.beginPath();
    roughCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    roughCtx.fill();
  }

  // Deep canyon rifts & fine mineral grain stippling
  for (let i = 0; i < 80; i++) {
    let fx = rand() * width;
    let fy = rand() * height;
    colorCtx.strokeStyle = rand() > 0.5 ? 'rgba(28, 5, 2, 0.45)' : 'rgba(235, 128, 78, 0.28)';
    colorCtx.lineWidth = 1.0 + rand() * 1.8;
    bumpCtx.strokeStyle = rand() > 0.5 ? 'rgba(18, 18, 18, 0.65)' : 'rgba(230, 230, 230, 0.48)';
    bumpCtx.lineWidth = colorCtx.lineWidth + 0.5;
    colorCtx.beginPath();
    bumpCtx.beginPath();
    colorCtx.moveTo(fx, fy);
    bumpCtx.moveTo(fx, fy);
    for (let s = 0; s < 5; s++) {
      fx += (rand() - 0.5) * 58;
      fy += (rand() - 0.5) * 32;
      colorCtx.lineTo(fx, fy);
      bumpCtx.lineTo(fx, fy);
    }
    colorCtx.stroke();
    bumpCtx.stroke();
  }
  for (let i = 0; i < 1100; i++) {
    const gx = rand() * width;
    const gy = rand() * height;
    const gs = 1 + rand() * 3.2;
    colorCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 175, 120, 0.16)' : 'rgba(25, 6, 2, 0.18)';
    colorCtx.fillRect(gx, gy, gs, gs);
    bumpCtx.fillStyle = rand() > 0.5 ? 'rgba(235, 235, 235, 0.28)' : 'rgba(30, 30, 30, 0.28)';
    bumpCtx.fillRect(gx, gy, gs, gs);
  }

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.wrapS = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

/**
 * High-resolution 1024x512 banded gas giant texture + bump + 1024x1024 multi-groove concentric ring texture.
 */
export function createRingedPlanetTextures(
  renderer: THREE.WebGLRenderer,
  palette: 'amber' | 'ice' = 'amber',
): {
  planetMap: THREE.CanvasTexture;
  planetBumpMap: THREE.CanvasTexture;
  ringMap: THREE.CanvasTexture;
} {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const w = 1024;
  const h = 512;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = w;
  pCanvas.height = h;
  const pCtx = pCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  paintSeamlessSphereFbm(pCtx, bCtx, null, w, h, palette === 'amber' ? 7711 : 4455, (_nx, ny, _nz, _lat, fbm, ridge, detail, out) => {
    const bandCoord = ny * 7.5 + (fbm - 0.5) * 1.45 + (detail - 0.5) * 0.45;
    const band = 0.5 + 0.5 * Math.sin(bandCoord * Math.PI);
    const fineBand = 0.5 + 0.5 * Math.cos(ny * 18.0 + detail * 2.5);
    const mixT = band * 0.72 + fineBand * 0.28;
    if (palette === 'amber') {
      out[0] = 112 + mixT * 132 + ridge * 18;
      out[1] = 74 + mixT * 132 + ridge * 14;
      out[2] = 44 + mixT * 110 + ridge * 10;
    } else {
      out[0] = 42 + mixT * 148 + ridge * 24;
      out[1] = 88 + mixT * 138 + ridge * 22;
      out[2] = 132 + mixT * 116 + ridge * 18;
    }
    out[3] = 255;
    out[4] = 95 + mixT * 90 + ridge * 40;
  });

  const rand = createRng(palette === 'amber' ? 7711 : 4455);
  for (let i = 0; i < 180; i++) {
    const y = rand() * h;
    const bandH = 1.2 + rand() * 7;
    pCtx.fillStyle =
      palette === 'amber'
        ? rand() > 0.5
          ? 'rgba(255, 246, 224, 0.18)'
          : 'rgba(84, 54, 30, 0.18)'
        : rand() > 0.5
          ? 'rgba(225, 248, 255, 0.2)'
          : 'rgba(20, 48, 78, 0.18)';
    pCtx.fillRect(0, y, w, bandH);
  }

  // Zonal shear eddies & turbulent atmospheric cells
  for (let i = 0; i < 140; i++) {
    const ex = rand() * w;
    const ey = h * 0.1 + rand() * (h * 0.8);
    const rx = 12 + rand() * 38;
    const ry = 2.5 + rand() * 7;
    pCtx.fillStyle =
      palette === 'amber'
        ? rand() > 0.5
          ? 'rgba(255, 232, 188, 0.22)'
          : 'rgba(110, 62, 28, 0.2)'
        : rand() > 0.5
          ? 'rgba(215, 248, 255, 0.24)'
          : 'rgba(26, 68, 108, 0.22)';
    pCtx.beginPath();
    pCtx.ellipse(ex, ey, rx, ry, (rand() - 0.5) * 0.16, 0, Math.PI * 2);
    pCtx.fill();
  }

  // Great Storm oval with concentric swirl ring
  const sx = w * 0.62;
  const sy = h * 0.6;
  const stormGrad = pCtx.createRadialGradient(sx, sy, 4, sx, sy, 46);
  stormGrad.addColorStop(0, palette === 'amber' ? 'rgba(218, 108, 52, 0.78)' : 'rgba(232, 250, 255, 0.78)');
  stormGrad.addColorStop(0.55, palette === 'amber' ? 'rgba(244, 178, 114, 0.42)' : 'rgba(130, 205, 248, 0.38)');
  stormGrad.addColorStop(1, 'rgba(0,0,0,0)');
  pCtx.fillStyle = stormGrad;
  pCtx.beginPath();
  pCtx.ellipse(sx, sy, 46, 24, 0, 0, Math.PI * 2);
  pCtx.fill();

  const planetMap = new THREE.CanvasTexture(pCanvas);
  planetMap.colorSpace = THREE.SRGBColorSpace;
  planetMap.anisotropy = maxAniso;
  planetMap.wrapS = THREE.RepeatWrapping;

  const planetBumpMap = new THREE.CanvasTexture(bCanvas);
  planetBumpMap.colorSpace = THREE.NoColorSpace;
  planetBumpMap.anisotropy = maxAniso;
  planetBumpMap.wrapS = THREE.RepeatWrapping;

  // 1024x1024 Crisp concentric rings with fine grooves & Cassini + Encke divisions
  const rSize = 1024;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rSize;
  rCanvas.height = rSize;
  const rCtx = rCanvas.getContext('2d')!;
  const cx = rSize / 2;
  const cy = rSize / 2;

  const ringGrad = rCtx.createRadialGradient(cx, cy, rSize * 0.22, cx, cy, rSize * 0.495);
  if (palette === 'amber') {
    ringGrad.addColorStop(0.0, 'rgba(180, 145, 100, 0.0)');
    ringGrad.addColorStop(0.09, 'rgba(208, 176, 128, 0.36)');
    ringGrad.addColorStop(0.22, 'rgba(246, 224, 182, 0.92)');
    ringGrad.addColorStop(0.36, 'rgba(225, 188, 136, 0.85)');
    ringGrad.addColorStop(0.45, 'rgba(245, 222, 180, 0.78)');
    ringGrad.addColorStop(0.50, 'rgba(24, 16, 10, 0.05)');
    ringGrad.addColorStop(0.56, 'rgba(24, 16, 10, 0.06)');
    ringGrad.addColorStop(0.60, 'rgba(238, 210, 166, 0.78)');
    ringGrad.addColorStop(0.78, 'rgba(210, 174, 126, 0.56)');
    ringGrad.addColorStop(0.82, 'rgba(30, 20, 14, 0.14)');
    ringGrad.addColorStop(0.86, 'rgba(226, 192, 146, 0.52)');
    ringGrad.addColorStop(0.96, 'rgba(175, 140, 100, 0.15)');
    ringGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  } else {
    ringGrad.addColorStop(0.0, 'rgba(120, 200, 255, 0.0)');
    ringGrad.addColorStop(0.15, 'rgba(165, 224, 255, 0.58)');
    ringGrad.addColorStop(0.35, 'rgba(220, 246, 255, 0.92)');
    ringGrad.addColorStop(0.50, 'rgba(10, 24, 42, 0.06)');
    ringGrad.addColorStop(0.56, 'rgba(10, 24, 42, 0.06)');
    ringGrad.addColorStop(0.64, 'rgba(185, 232, 255, 0.76)');
    ringGrad.addColorStop(0.92, 'rgba(130, 200, 245, 0.35)');
    ringGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  }

  rCtx.fillStyle = ringGrad;
  rCtx.beginPath();
  rCtx.arc(cx, cy, rSize * 0.5, 0, Math.PI * 2);
  rCtx.fill();

  // Sharp fine ringlets etched over the ring disc
  for (let i = 0; i < 65; i++) {
    const rad = rSize * (0.24 + rand() * 0.24);
    rCtx.strokeStyle = rand() > 0.5 ? 'rgba(255, 250, 240, 0.16)' : 'rgba(15, 10, 8, 0.18)';
    rCtx.lineWidth = 0.8 + rand() * 1.4;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.stroke();
  }

  const ringMap = new THREE.CanvasTexture(rCanvas);
  ringMap.colorSpace = THREE.SRGBColorSpace;
  ringMap.anisotropy = maxAniso;

  return { planetMap, planetBumpMap, ringMap };
}

/**
 * High-resolution 1024x512 turbulent solar granulation texture for the Sun / Star body.
 */
export function createSolarTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ff9814';
  ctx.fillRect(0, 0, w, h);

  const rand = createRng(8821);

  for (let i = 0; i < 950; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 4 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (rand() > 0.25) {
      g.addColorStop(0, 'rgba(255, 248, 198, 0.62)');
      g.addColorStop(0.5, 'rgba(255, 170, 35, 0.28)');
      g.addColorStop(1, 'rgba(255, 120, 0, 0)');
    } else {
      g.addColorStop(0, 'rgba(165, 36, 0, 0.62)');
      g.addColorStop(0.6, 'rgba(235, 95, 10, 0.24)');
      g.addColorStop(1, 'rgba(255, 120, 0, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * High-resolution 512x256 icy-blue crystalline surface texture for the White Dwarf.
 */
export function createDwarfTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#b8e8ff');
  grad.addColorStop(0.5, '#f5fcff');
  grad.addColorStop(1, '#8fd6ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = createRng(3199);
  for (let i = 0; i < 320; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 3 + rand() * 18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    g.addColorStop(1, 'rgba(120, 210, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates crisp 1024x512 procedural albedo & bump maps for user-spawned random planets.
 */
export function createCustomPlanetTextures(
  renderer: THREE.WebGLRenderer,
  archetype: RandomPlanetArchetype,
  seedNum: number,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const rand = createRng(seedNum);

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, w, h);

  let emissiveMap: THREE.CanvasTexture | undefined;

  if (archetype === 'volcanic') {
    cCtx.fillStyle = '#261412';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Basalt craters
    for (let i = 0; i < 160; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 34;
      const cg = cCtx.createRadialGradient(x, y, 2, x, y, r);
      cg.addColorStop(0, '#160b0a');
      cg.addColorStop(0.75, '#47231d');
      cg.addColorStop(1, 'rgba(38,20,18,0)');
      cCtx.fillStyle = cg;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bg = bCtx.createRadialGradient(x, y, 2, x, y, r);
      bg.addColorStop(0, '#282828');
      bg.addColorStop(0.85, '#dcdcdc');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Glowing magma fractures
    for (let i = 0; i < 55; i++) {
      let x = rand() * w;
      let y = rand() * h;
      cCtx.strokeStyle = '#ff6a1a';
      cCtx.lineWidth = 1.5 + rand() * 2.5;
      eCtx.strokeStyle = rand() > 0.4 ? '#ff7b24' : '#ffb84d';
      eCtx.lineWidth = cCtx.lineWidth;

      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(x, y);
      eCtx.moveTo(x, y);
      const segs = 5 + Math.floor(rand() * 7);
      for (let s = 0; s < segs; s++) {
        x += (rand() - 0.5) * 65;
        y += (rand() - 0.5) * 45;
        cCtx.lineTo(x, y);
        eCtx.lineTo(x, y);
      }
      cCtx.stroke();
      eCtx.stroke();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'oceanic' || archetype === 'terrestrial') {
    const isOceanic = archetype === 'oceanic';
    const oceanGrad = cCtx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, '#e6f6ff');
    oceanGrad.addColorStop(0.12, isOceanic ? '#175482' : '#123e6b');
    oceanGrad.addColorStop(0.5, isOceanic ? '#1c72a6' : '#18548a');
    oceanGrad.addColorStop(0.88, isOceanic ? '#175482' : '#123e6b');
    oceanGrad.addColorStop(1, '#e6f6ff');
    cCtx.fillStyle = oceanGrad;
    cCtx.fillRect(0, 0, w, h);

    // Continents / Ice shelves
    const landCount = isOceanic ? 45 : 85;
    for (let i = 0; i < landCount; i++) {
      const x = rand() * w;
      const y = h * 0.14 + rand() * (h * 0.72);
      const rx = 18 + rand() * 68;
      const ry = 12 + rand() * 44;
      cCtx.fillStyle = isOceanic
        ? rand() > 0.4
          ? 'rgba(182, 232, 255, 0.72)'
          : 'rgba(110, 192, 224, 0.65)'
        : rand() > 0.35
          ? 'rgba(64, 134, 78, 0.84)'
          : 'rgba(154, 134, 88, 0.76)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgba(215, 215, 215, 0.55)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Swirling crisp white cloud streaks
    for (let i = 0; i < 65; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const cw = 35 + rand() * 140;
      const ch = 4 + rand() * 14;
      cCtx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, cw, ch, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else if (archetype === 'emerald_moon') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#d9f9f0');
    grad.addColorStop(0.14, '#0c4a3e');
    grad.addColorStop(0.5, '#0f6b58');
    grad.addColorStop(0.86, '#0c4a3e');
    grad.addColorStop(1.0, '#d9f9f0');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 95; i++) {
      const x = rand() * w;
      const y = h * 0.14 + rand() * (h * 0.72);
      const rx = 20 + rand() * 72;
      const ry = 10 + rand() * 38;
      cCtx.fillStyle =
        rand() > 0.35 ? 'rgba(52, 211, 153, 0.82)' : 'rgba(16, 185, 129, 0.72)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgba(220, 220, 220, 0.6)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
      bCtx.fill();

      if (rand() > 0.68) {
        eCtx.strokeStyle = 'rgba(110, 231, 183, 0.75)';
        eCtx.lineWidth = 2;
        eCtx.beginPath();
        eCtx.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
        eCtx.stroke();
      }
    }

    for (let i = 0; i < 55; i++) {
      const x = rand() * w;
      const y = rand() * h;
      cCtx.fillStyle = 'rgba(236, 253, 245, 0.34)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, 40 + rand() * 110, 5 + rand() * 12, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      cCtx.fill();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'crystal_icy') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#f0f9ff');
    grad.addColorStop(0.25, '#bae6fd');
    grad.addColorStop(0.5, '#7dd3fc');
    grad.addColorStop(0.75, '#38bdf8');
    grad.addColorStop(1.0, '#e0f2fe');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 180; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 10 + rand() * 44;
      const ry = 6 + rand() * 26;
      cCtx.fillStyle = rand() > 0.45 ? 'rgba(255, 255, 255, 0.52)' : 'rgba(14, 116, 144, 0.34)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? 'rgba(240, 240, 240, 0.7)' : 'rgba(60, 60, 60, 0.65)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.85, ry * 0.85, rand() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();
    }

    for (let i = 0; i < 65; i++) {
      cCtx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
      cCtx.lineWidth = 1.2 + rand() * 2.0;
      cCtx.beginPath();
      const x0 = rand() * w;
      const y0 = rand() * h;
      cCtx.moveTo(x0, y0);
      cCtx.lineTo(x0 + (rand() - 0.5) * 140, y0 + (rand() - 0.5) * 90);
      cCtx.stroke();
    }
  } else if (archetype === 'desert_dune') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#7c4a21');
    grad.addColorStop(0.24, '#c77d3b');
    grad.addColorStop(0.5, '#eab364');
    grad.addColorStop(0.76, '#b8682d');
    grad.addColorStop(1.0, '#6b3e1b');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 140; i++) {
      const y = rand() * h;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(254, 215, 170, 0.22)' : 'rgba(120, 53, 15, 0.24)';
      cCtx.fillRect(0, y, w, 2 + rand() * 14);
    }
    for (let i = 0; i < 130; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 30;
      const bg = bCtx.createRadialGradient(x, y, 2, x, y, r);
      bg.addColorStop(0, '#303030');
      bg.addColorStop(0.8, '#dadada');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (archetype === 'obsidian_core') {
    cCtx.fillStyle = '#14151c';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 180; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 28;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(30, 32, 46, 0.7)' : 'rgba(12, 14, 22, 0.8)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? 'rgba(210, 210, 210, 0.5)' : 'rgba(40, 40, 40, 0.5)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    for (let i = 0; i < 60; i++) {
      let x = rand() * w;
      let y = rand() * h;
      cCtx.strokeStyle = '#38bdf8';
      cCtx.lineWidth = 1.6 + rand() * 2.2;
      eCtx.strokeStyle = rand() > 0.45 ? '#22d3ee' : '#a855f7';
      eCtx.lineWidth = cCtx.lineWidth + 0.6;
      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(x, y);
      eCtx.moveTo(x, y);
      const segs = 5 + Math.floor(rand() * 6);
      for (let s = 0; s < segs; s++) {
        x += (rand() - 0.5) * 62;
        y += (rand() - 0.5) * 42;
        cCtx.lineTo(x, y);
        eCtx.lineTo(x, y);
      }
      cCtx.stroke();
      eCtx.stroke();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'cyber_aurora') {
    cCtx.fillStyle = '#071324';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Polar aurora ribbons + dark tectonic plates + neon teal/magenta veins
    for (let i = 0; i < 90; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 10 + rand() * 34;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(15, 38, 66, 0.65)' : 'rgba(9, 23, 44, 0.72)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? 'rgba(205,205,205,0.42)' : 'rgba(55,55,55,0.42)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    for (let band = 0; band < 18; band++) {
      const isNorth = band % 2 === 0;
      const baseY = isNorth ? h * (0.08 + rand() * 0.16) : h * (0.76 + rand() * 0.16);
      cCtx.strokeStyle = rand() > 0.4 ? '#2dd4bf' : '#e879f9';
      eCtx.strokeStyle = rand() > 0.4 ? '#14f1d9' : '#f472b6';
      cCtx.lineWidth = 3 + rand() * 5;
      eCtx.lineWidth = cCtx.lineWidth + 1.5;
      cCtx.beginPath();
      eCtx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = baseY + Math.sin(x * 0.025 + band) * 18 + (rand() - 0.5) * 6;
        if (x === 0) {
          cCtx.moveTo(x, y);
          eCtx.moveTo(x, y);
        } else {
          cCtx.lineTo(x, y);
          eCtx.lineTo(x, y);
        }
      }
      cCtx.stroke();
      eCtx.stroke();
    }

    for (let i = 0; i < 45; i++) {
      let x = rand() * w;
      let y = h * (0.25 + rand() * 0.5);
      cCtx.strokeStyle = '#38bdf8';
      eCtx.strokeStyle = rand() > 0.5 ? '#22d3ee' : '#c084fc';
      cCtx.lineWidth = 1.4;
      eCtx.lineWidth = 2.0;
      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(x, y);
      eCtx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 56;
        y += (rand() - 0.5) * 32;
        cCtx.lineTo(x, y);
        eCtx.lineTo(x, y);
      }
      cCtx.stroke();
      eCtx.stroke();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'ruby_crystalline') {
    cCtx.fillStyle = '#3b0714';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 240; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = 8 + rand() * 28;
      const angle = rand() * Math.PI;
      const shades = ['#9f1239', '#be123c', '#e11d48', '#fb7185', '#4c0519'];
      cCtx.fillStyle = shades[Math.floor(rand() * shades.length)];
      cCtx.beginPath();
      cCtx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      cCtx.lineTo(cx + Math.cos(angle + 1.8) * r * 0.9, cy + Math.sin(angle + 1.8) * r * 0.9);
      cCtx.lineTo(cx + Math.cos(angle + 3.4) * r, cy + Math.sin(angle + 3.4) * r);
      cCtx.lineTo(cx + Math.cos(angle + 5.1) * r * 0.85, cy + Math.sin(angle + 5.1) * r * 0.85);
      cCtx.closePath();
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#ebebeb' : '#404040';
      bCtx.beginPath();
      bCtx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      bCtx.lineTo(cx + Math.cos(angle + 2.1) * r, cy + Math.sin(angle + 2.1) * r);
      bCtx.lineTo(cx + Math.cos(angle + 4.2) * r, cy + Math.sin(angle + 4.2) * r);
      bCtx.closePath();
      bCtx.fill();

      if (rand() > 0.72) {
        eCtx.fillStyle = rand() > 0.4 ? 'rgba(244, 63, 94, 0.75)' : 'rgba(251, 146, 60, 0.65)';
        eCtx.fillRect(cx - r * 0.25, cy - 1.5, r * 0.5, 3);
      }
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'tidal_eyeball') {
    // Tidally locked planet: scorching magma pupil on day side, icy frost ring & night tundra
    const bgGrad = cCtx.createLinearGradient(0, 0, w, 0);
    bgGrad.addColorStop(0.0, '#0b1b36');
    bgGrad.addColorStop(0.26, '#1e3a5f');
    bgGrad.addColorStop(0.5, '#7c2d12');
    bgGrad.addColorStop(0.74, '#1e3a5f');
    bgGrad.addColorStop(1.0, '#0b1b36');
    cCtx.fillStyle = bgGrad;
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Hot molten pupil centered at (w*0.5, h*0.5)
    const eye = cCtx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, h * 0.48);
    eye.addColorStop(0.0, '#fff7ed');
    eye.addColorStop(0.24, '#fb923c');
    eye.addColorStop(0.52, '#dc2626');
    eye.addColorStop(0.76, '#38bdf8');
    eye.addColorStop(1.0, 'rgba(11, 27, 54, 0)');
    cCtx.fillStyle = eye;
    cCtx.beginPath();
    cCtx.arc(w * 0.5, h * 0.5, h * 0.48, 0, Math.PI * 2);
    cCtx.fill();

    const eyeGlow = eCtx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, h * 0.34);
    eyeGlow.addColorStop(0.0, '#ffedd5');
    eyeGlow.addColorStop(0.42, '#f97316');
    eyeGlow.addColorStop(0.78, '#991b1b');
    eyeGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
    eCtx.fillStyle = eyeGlow;
    eCtx.beginPath();
    eCtx.arc(w * 0.5, h * 0.5, h * 0.34, 0, Math.PI * 2);
    eCtx.fill();

    for (let i = 0; i < 140; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 4 + rand() * 20;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.2)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.4)' : 'rgba(45,45,45,0.4)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'toxic_sulfur') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#365314');
    grad.addColorStop(0.28, '#84cc16');
    grad.addColorStop(0.52, '#facc15');
    grad.addColorStop(0.75, '#65a30d');
    grad.addColorStop(1.0, '#1a2e05');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 160; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 24;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(234, 179, 8, 0.35)' : 'rgba(22, 101, 52, 0.4)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#cfcfcf' : '#4a4a4a';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      bCtx.fill();

      if (rand() > 0.74) {
        eCtx.fillStyle = 'rgba(163, 230, 53, 0.75)';
        eCtx.beginPath();
        eCtx.arc(x, y, r * 0.45, 0, Math.PI * 2);
        eCtx.fill();
      }
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'jade_archipelago') {
    cCtx.fillStyle = '#064e3b';
    cCtx.fillRect(0, 0, w, h);

    // Turquoise shallow coral lagoons & mossy jade archipelagos
    for (let i = 0; i < 200; i++) {
      const x = rand() * w;
      const y = h * (0.1 + rand() * 0.8);
      const rx = 12 + rand() * 44;
      const ry = 8 + rand() * 24;
      cCtx.fillStyle = rand() > 0.42 ? 'rgba(16, 185, 129, 0.6)' : 'rgba(45, 212, 191, 0.48)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgba(220, 220, 220, 0.5)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      bCtx.fill();
    }

    for (let i = 0; i < 60; i++) {
      cCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      cCtx.beginPath();
      cCtx.ellipse(rand() * w, rand() * h, 18 + rand() * 55, 4 + rand() * 10, 0, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else if (archetype === 'bismuth_prism') {
    const grad = cCtx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.0, '#1e293b');
    grad.addColorStop(0.25, '#06b6d4');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(0.75, '#a855f7');
    grad.addColorStop(1.0, '#0f172a');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    // Stepped iridescent bismuth terrace rectangles
    for (let i = 0; i < 180; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const bw = 12 + rand() * 48;
      const bh = 10 + rand() * 36;
      const palette = ['#22d3ee', '#fbbf24', '#c084fc', '#f472b6', '#34d399', '#334155'];
      cCtx.fillStyle = palette[Math.floor(rand() * palette.length)];
      cCtx.fillRect(x, y, bw, bh);
      cCtx.strokeStyle = 'rgba(255,255,255,0.45)';
      cCtx.lineWidth = 1.4;
      cCtx.strokeRect(x + 3, y + 3, Math.max(4, bw - 6), Math.max(4, bh - 6));

      bCtx.fillStyle = rand() > 0.5 ? '#e5e5e5' : '#4a4a4a';
      bCtx.fillRect(x, y, bw, bh);
    }
  } else if (archetype === 'crimson_basalt') {
    cCtx.fillStyle = '#2d0b0c';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 28;
      cCtx.fillStyle = rand() > 0.45 ? 'rgba(90, 20, 22, 0.72)' : 'rgba(28, 10, 12, 0.8)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#d8d8d8' : '#3a3a3a';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      bCtx.fill();
    }
    for (let i = 0; i < 42; i++) {
      let x = rand() * w;
      let y = rand() * h;
      cCtx.strokeStyle = '#fb7185';
      eCtx.strokeStyle = rand() > 0.4 ? '#f43f5e' : '#fb923c';
      cCtx.lineWidth = 1.6;
      eCtx.lineWidth = 2.4;
      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(x, y);
      eCtx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 60;
        y += (rand() - 0.5) * 36;
        cCtx.lineTo(x, y);
        eCtx.lineTo(x, y);
      }
      cCtx.stroke();
      eCtx.stroke();
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'golden_dune_ring') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#92400e');
    grad.addColorStop(0.3, '#f59e0b');
    grad.addColorStop(0.55, '#fde68a');
    grad.addColorStop(0.8, '#d97706');
    grad.addColorStop(1.0, '#78350f');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 160; i++) {
      const y = rand() * h;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(254, 243, 199, 0.28)' : 'rgba(146, 64, 14, 0.22)';
      cCtx.fillRect(0, y, w, 2 + rand() * 9);
      bCtx.fillStyle = rand() > 0.5 ? '#cfcfcf' : '#555555';
      bCtx.fillRect(0, y, w, 2 + rand() * 8);
    }
  } else if (archetype === 'arctic_glacier') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#f0f9ff');
    grad.addColorStop(0.32, '#bae6fd');
    grad.addColorStop(0.52, '#38bdf8');
    grad.addColorStop(0.74, '#e0f2fe');
    grad.addColorStop(1.0, '#f8fafc');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 95; i++) {
      cCtx.strokeStyle = 'rgba(255,255,255,0.75)';
      cCtx.lineWidth = 1.4 + rand() * 2.4;
      cCtx.beginPath();
      const x0 = rand() * w;
      const y0 = rand() * h;
      cCtx.moveTo(x0, y0);
      cCtx.lineTo(x0 + (rand() - 0.5) * 160, y0 + (rand() - 0.5) * 90);
      cCtx.stroke();

      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(x0, y0);
      bCtx.lineTo(x0 + (rand() - 0.5) * 140, y0 + (rand() - 0.5) * 80);
      bCtx.stroke();
    }
  } else if (archetype === 'iron_core_world') {
    cCtx.fillStyle = '#475569';
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 230; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 4 + rand() * 24;
      cCtx.fillStyle = rand() > 0.45 ? 'rgba(148, 163, 184, 0.46)' : 'rgba(30, 41, 59, 0.58)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#eaeaea' : '#2f2f2f';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.88, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (archetype === 'emerald_jungle') {
    cCtx.fillStyle = '#064e3b';
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 240; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 10 + rand() * 44;
      const ry = 8 + rand() * 26;
      cCtx.fillStyle = rand() > 0.35 ? 'rgba(16, 185, 129, 0.52)' : 'rgba(132, 204, 22, 0.42)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgba(215, 215, 215, 0.45)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.7, ry * 0.7, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
    for (let i = 0; i < 55; i++) {
      cCtx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      cCtx.beginPath();
      cCtx.ellipse(rand() * w, rand() * h, 24 + rand() * 52, 5 + rand() * 10, 0, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else if (archetype === 'amethyst_geode') {
    cCtx.fillStyle = '#2e1065';
    cCtx.fillRect(0, 0, w, h);

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 210; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = 7 + rand() * 26;
      const a = rand() * Math.PI;
      const shades = ['#6d28d9', '#9333ea', '#c084fc', '#e879f9', '#4c1d95'];
      cCtx.fillStyle = shades[Math.floor(rand() * shades.length)];
      cCtx.beginPath();
      cCtx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      cCtx.lineTo(cx + Math.cos(a + 2.1) * r, cy + Math.sin(a + 2.1) * r);
      cCtx.lineTo(cx + Math.cos(a + 4.2) * r, cy + Math.sin(a + 4.2) * r);
      cCtx.closePath();
      cCtx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#ececec' : '#3e3e3e';
      bCtx.fillRect(cx - r * 0.4, cy - r * 0.4, r * 0.8, r * 0.8);

      if (rand() > 0.68) {
        eCtx.fillStyle = 'rgba(217, 70, 239, 0.72)';
        eCtx.beginPath();
        eCtx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
        eCtx.fill();
      }
    }

    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'magenta_nebula_gas' || archetype === 'neon_storm_giant') {
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    if (archetype === 'magenta_nebula_gas') {
      grad.addColorStop(0.0, '#500724');
      grad.addColorStop(0.26, '#be185d');
      grad.addColorStop(0.52, '#f472b6');
      grad.addColorStop(0.78, '#9d174d');
      grad.addColorStop(1.0, '#3b0764');
    } else {
      grad.addColorStop(0.0, '#042f2e');
      grad.addColorStop(0.28, '#0d9488');
      grad.addColorStop(0.52, '#22d3ee');
      grad.addColorStop(0.76, '#0284c7');
      grad.addColorStop(1.0, '#0f172a');
    }
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 140; i++) {
      const y = rand() * h;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
      cCtx.fillRect(0, y, w, 2 + rand() * 11);
    }
  } else {
    // Gas Giant, Violet Storm, or Banded Ice Giant
    const grad = cCtx.createLinearGradient(0, 0, 0, h);
    if (archetype === 'gas_amber') {
      grad.addColorStop(0.0, '#78462c');
      grad.addColorStop(0.25, '#d48d56');
      grad.addColorStop(0.5, '#f2c185');
      grad.addColorStop(0.75, '#bf6e42');
      grad.addColorStop(1.0, '#5c3422');
    } else if (archetype === 'violet_storm') {
      grad.addColorStop(0.0, '#2e1065');
      grad.addColorStop(0.24, '#6d28d9');
      grad.addColorStop(0.5, '#c084fc');
      grad.addColorStop(0.76, '#7e22ce');
      grad.addColorStop(1.0, '#1e1b4b');
    } else {
      grad.addColorStop(0.0, '#2a4d6e');
      grad.addColorStop(0.25, '#62a4d4');
      grad.addColorStop(0.5, '#b6e6ff');
      grad.addColorStop(0.75, '#4b86b8');
      grad.addColorStop(1.0, '#203b54');
    }
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 120; i++) {
      const y = rand() * h;
      const bh = 2 + rand() * 10;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(20,15,28,0.16)';
      cCtx.fillRect(0, y, w, bh);
    }

    if (archetype === 'violet_storm') {
      const sx = w * 0.42;
      const sy = h * 0.45;
      const sg = cCtx.createRadialGradient(sx, sy, 4, sx, sy, 48);
      sg.addColorStop(0, 'rgba(244, 114, 182, 0.72)');
      sg.addColorStop(0.65, 'rgba(192, 132, 252, 0.35)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      cCtx.fillStyle = sg;
      cCtx.beginPath();
      cCtx.ellipse(sx, sy, 48, 24, 0, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  // Seamless 3D FBM surface enhancement for key spherical terrestrial/ocean/new skins + 6 new archetypes
  if (archetype === 'earth_prime' || archetype === 'terrestrial' || archetype === 'oceanic' || archetype === 'jade_archipelago') {
    const isEarth = archetype === 'earth_prime';
    const isOceanOnly = archetype === 'oceanic';
    const isJade = archetype === 'jade_archipelago';
    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 19, (_nx, _ny, _nz, lat, fbm, ridge, detail, out) => {
      const iceThreshold = isOceanOnly ? 0.68 : 0.82;
      const polar = Math.max(0, (lat - iceThreshold) * 5.2 + (fbm - 0.5) * 0.65);
      const seaLevel = isOceanOnly ? 0.68 : isJade ? 0.58 : 0.49;
      const elev = fbm * 0.72 + ridge * 0.28;
      if (polar > 0.35) {
        out[0] = 228 + detail * 24;
        out[1] = 242 + detail * 12;
        out[2] = 252;
        out[4] = 158 + ridge * 38;
        out[5] = 105;
      } else if (elev < seaLevel) {
        const depth = Math.max(0, Math.min(1, (seaLevel - elev) / 0.32));
        const coastal = Math.max(0, 1.0 - depth * 2.8);
        if (isJade) {
          out[0] = 10 + coastal * 38;
          out[1] = 88 + coastal * 112 - depth * 36;
          out[2] = 94 + coastal * 98 - depth * 26;
        } else {
          out[0] = (isEarth ? 14 : 18) + coastal * 38;
          out[1] = (isEarth ? 62 : 76) + coastal * 96 - depth * 28;
          out[2] = (isEarth ? 132 : 148) + coastal * 76 - depth * 36;
        }
        out[4] = 74;
        out[5] = 44 + coastal * 22; // Glossy reflective ocean water!
      } else {
        const landH = Math.min(1, (elev - seaLevel) / 0.42);
        const arid = Math.max(0, Math.min(1, detail * 1.4 - 0.35 - lat * 0.45));
        if (isOceanOnly) {
          // Icy island ridges
          out[0] = 165 + landH * 75;
          out[1] = 212 + landH * 38;
          out[2] = 242 + landH * 12;
        } else {
          // Lush forest -> ochre savannah -> alpine rock -> snow peaks
          let r = 34 + arid * 124 + landH * 56;
          let g = 106 + arid * 42 + landH * 38 - arid * 20;
          let b = 46 + arid * 18 + landH * 32;
          if (landH > 0.72) {
            const snow = (landH - 0.72) / 0.28;
            r = r * (1 - snow) + 235 * snow;
            g = g * (1 - snow) + 240 * snow;
            b = b * (1 - snow) + 246 * snow;
          }
          out[0] = r;
          out[1] = g;
          out[2] = b;
        }
        out[4] = 132 + landH * 88 + ridge * 34;
        out[5] = 205 + landH * 30;
      }
      out[3] = 255;
    });

    // Coastal reef & river highlights + micro terrain crispness
    if (archetype === 'earth_prime' || archetype === 'terrestrial') {
      for (let i = 0; i < 42; i++) {
        cCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        cCtx.beginPath();
        cCtx.ellipse(rand() * w, rand() * h, 28 + rand() * 90, 5 + rand() * 14, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
        cCtx.fill();
      }
    }
  } else if (archetype === 'ecumenopolis') {
    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 37, (_nx, _ny, _nz, _lat, fbm, ridge, detail, out) => {
      const basin = fbm < 0.44 ? 1 : 0;
      out[0] = basin ? 14 : 26 + ridge * 34 + detail * 16;
      out[1] = basin ? 20 : 32 + ridge * 38 + detail * 18;
      out[2] = basin ? 34 : 48 + ridge * 46 + detail * 22;
      out[3] = 255;
      out[4] = basin ? 88 : 138 + ridge * 85;
      out[5] = basin ? 68 : 132 - ridge * 40;
    });

    // Glowing orbital grid blocks, arterial highways, and megacity hub nodes
    for (let i = 0; i < 160; i++) {
      const cx = rand() * w;
      const cy = h * 0.1 + rand() * (h * 0.8);
      const gw = 16 + rand() * 64;
      const gh = 8 + rand() * 26;
      const isCyan = rand() > 0.62;
      cCtx.fillStyle = isCyan ? 'rgba(56, 189, 248, 0.22)' : 'rgba(251, 191, 36, 0.24)';
      cCtx.fillRect(cx, cy, gw, gh);
      eCtx.fillStyle = isCyan ? 'rgba(56, 189, 248, 0.78)' : 'rgba(251, 191, 36, 0.85)';
      for (let gx = cx + 2; gx < cx + gw - 2; gx += 5) {
        for (let gy = cy + 2; gy < cy + gh - 2; gy += 4) {
          if (rand() > 0.32) {
            eCtx.fillRect(gx, gy, 2.5, 2.0);
          }
        }
      }
      bCtx.fillStyle = 'rgba(235, 235, 235, 0.52)';
      bCtx.fillRect(cx, cy, gw, gh);
    }
    for (let i = 0; i < 48; i++) {
      let lx = rand() * w;
      let ly = h * 0.12 + rand() * (h * 0.76);
      eCtx.strokeStyle = rand() > 0.35 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(34, 211, 238, 0.85)';
      eCtx.lineWidth = 1.4;
      eCtx.beginPath();
      eCtx.moveTo(lx, ly);
      for (let s = 0; s < 5; s++) {
        if (s % 2 === 0) lx += (rand() - 0.5) * 95;
        else ly += (rand() - 0.5) * 42;
        eCtx.lineTo(lx, ly);
      }
      eCtx.stroke();
    }
    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'bioluminescent_abyss') {
    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 61, (_nx, _ny, _nz, _lat, fbm, ridge, detail, out) => {
      const shelf = Math.max(0, ridge - 0.42) * 1.8;
      const bloom = Math.max(0, Math.sin(fbm * 11.0 + detail * 6.0));
      out[0] = 8 + shelf * 55 + bloom * 28;
      out[1] = 28 + shelf * 145 + bloom * 96;
      out[2] = 68 + shelf * 155 + bloom * 110;
      out[3] = 255;
      out[4] = 92 + shelf * 98;
      out[5] = shelf > 0.25 ? 165 : 46;
    });

    for (let i = 0; i < 150; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rx = 14 + rand() * 48;
      const ry = 6 + rand() * 20;
      const isPink = rand() > 0.65;
      const g = eCtx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      g.addColorStop(0, isPink ? 'rgba(232, 121, 249, 0.86)' : 'rgba(34, 211, 238, 0.88)');
      g.addColorStop(0.55, isPink ? 'rgba(192, 38, 211, 0.35)' : 'rgba(16, 185, 129, 0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      eCtx.fillStyle = g;
      eCtx.beginPath();
      eCtx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      eCtx.fill();
    }
    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'molten_slag') {
    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 89, (_nx, _ny, _nz, _lat, fbm, ridge, detail, out) => {
      const rift = Math.max(0, 1.0 - Math.abs(fbm - 0.5) * 6.5);
      const slag = Math.min(1, ridge * 0.9 + detail * 0.4);
      out[0] = 28 + slag * 58 + rift * 225;
      out[1] = 22 + slag * 42 + rift * 155;
      out[2] = 20 + slag * 32 + rift * 38;
      out[3] = 255;
      out[4] = 148 + slag * 90 - rift * 85;
      out[5] = rift > 0.25 ? 42 : 110 + slag * 75;
    });

    for (let i = 0; i < 65; i++) {
      let fx = rand() * w;
      let fy = rand() * h;
      const hotCol = rand() > 0.4 ? '#fde047' : '#fb923c';
      cCtx.strokeStyle = hotCol;
      eCtx.strokeStyle = hotCol;
      cCtx.lineWidth = 1.6 + rand() * 2.4;
      eCtx.lineWidth = cCtx.lineWidth + 1.0;
      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(fx, fy);
      eCtx.moveTo(fx, fy);
      for (let s = 0; s < 6; s++) {
        fx += (rand() - 0.5) * 62;
        fy += (rand() - 0.5) * 38;
        cCtx.lineTo(fx, fy);
        eCtx.lineTo(fx, fy);
      }
      cCtx.stroke();
      eCtx.stroke();
    }
    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  } else if (archetype === 'storm_super_jupiter') {
    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 113, (_nx, ny, _nz, _lat, fbm, ridge, detail, out) => {
      const warp = (fbm - 0.5) * 1.65 + (detail - 0.5) * 0.55;
      const b1 = 0.5 + 0.5 * Math.sin((ny * 10.5 + warp) * Math.PI);
      const b2 = 0.5 + 0.5 * Math.cos((ny * 22.0 - warp * 0.6) * Math.PI);
      const t = b1 * 0.68 + b2 * 0.32;
      out[0] = 128 + t * 118 + ridge * 16;
      out[1] = 56 + t * 144 + ridge * 14;
      out[2] = 32 + t * 124 + ridge * 10;
      out[3] = 255;
      out[4] = 96 + t * 88;
      out[5] = 175 - t * 35;
    });
    const sx = w * 0.55;
    const sy = h * 0.58;
    const sg = cCtx.createRadialGradient(sx, sy, 5, sx, sy, 62);
    sg.addColorStop(0, 'rgba(220, 48, 28, 0.92)');
    sg.addColorStop(0.45, 'rgba(249, 115, 22, 0.78)');
    sg.addColorStop(0.78, 'rgba(254, 215, 170, 0.45)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = sg;
    cCtx.beginPath();
    cCtx.ellipse(sx, sy, 62, 32, -0.08, 0, Math.PI * 2);
    cCtx.fill();
  } else if (archetype === 'shattered_tectonic') {
    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    paintSeamlessSphereFbm(cCtx, bCtx, rCtx, w, h, seedNum + 137, (_nx, _ny, _nz, _lat, fbm, ridge, detail, out) => {
      const seam = Math.max(0, 1.0 - Math.abs(fbm - 0.52) * 7.5);
      const plate = ridge * 0.65 + detail * 0.35;
      out[0] = 68 + plate * 115 + seam * 140;
      out[1] = 64 + plate * 105 + seam * 62;
      out[2] = 76 + plate * 112 + seam * 185;
      out[3] = 255;
      out[4] = 128 + plate * 105 - seam * 96;
      out[5] = 195 - plate * 55;
    });

    for (let i = 0; i < 55; i++) {
      let fx = rand() * w;
      let fy = rand() * h;
      const riftCol = rand() > 0.45 ? '#c084fc' : '#f97316';
      cCtx.strokeStyle = riftCol;
      eCtx.strokeStyle = riftCol;
      cCtx.lineWidth = 1.6 + rand() * 2.2;
      eCtx.lineWidth = cCtx.lineWidth + 1.1;
      cCtx.beginPath();
      eCtx.beginPath();
      cCtx.moveTo(fx, fy);
      eCtx.moveTo(fx, fy);
      for (let s = 0; s < 5; s++) {
        fx += (rand() - 0.5) * 68;
        fy += (rand() - 0.5) * 42;
        cCtx.lineTo(fx, fy);
        eCtx.lineTo(fx, fy);
      }
      cCtx.stroke();
      eCtx.stroke();
    }
    emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAniso;
    emissiveMap.wrapS = THREE.RepeatWrapping;
  }

  // Universal Ultra-Detailed Geological Micro-Relief & Surface Grain Pass for all Planet Archetypes
  const isGasArchetype =
    archetype === 'gas_amber' ||
    archetype === 'violet_storm' ||
    archetype === 'magenta_nebula_gas' ||
    archetype === 'neon_storm_giant' ||
    archetype === 'ringed_ice' ||
    archetype === 'storm_super_jupiter';

  if (isGasArchetype) {
    // High-resolution zonal turbulence eddies & miniature storm ovals
    for (let i = 0; i < 160; i++) {
      const gx = rand() * w;
      const gy = h * 0.08 + rand() * (h * 0.84);
      const rx = 10 + rand() * 38;
      const ry = 2 + rand() * 7;
      cCtx.fillStyle =
        rand() > 0.48 ? 'rgba(255, 255, 255, 0.19)' : 'rgba(10, 12, 24, 0.20)';
      cCtx.beginPath();
      cCtx.ellipse(gx, gy, rx, ry, (rand() - 0.5) * 0.14, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle =
        rand() > 0.5 ? 'rgba(210, 210, 210, 0.24)' : 'rgba(55, 55, 55, 0.24)';
      bCtx.beginPath();
      bCtx.ellipse(gx, gy, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // Multi-scale crisp craters + rim highlights + tectonic fissure lines + fine regolith grain
    for (let i = 0; i < 240; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const cr = 2 + Math.pow(rand(), 1.7) * 20;

      cCtx.strokeStyle =
        rand() > 0.45 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.26)';
      cCtx.lineWidth = 1.0 + rand() * 1.2;
      cCtx.beginPath();
      cCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      cCtx.stroke();

      const bg = bCtx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
      bg.addColorStop(0, 'rgba(22, 22, 22, 0.62)');
      bg.addColorStop(0.76, 'rgba(110, 110, 110, 0.24)');
      bg.addColorStop(0.92, 'rgba(244, 244, 244, 0.62)');
      bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Crisp tectonic ridge fractures
    for (let i = 0; i < 42; i++) {
      let fx = rand() * w;
      let fy = rand() * h;
      cCtx.strokeStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.24)';
      cCtx.lineWidth = 0.9 + rand() * 1.4;
      bCtx.strokeStyle = rand() > 0.5 ? 'rgba(235, 235, 235, 0.46)' : 'rgba(24, 24, 24, 0.52)';
      bCtx.lineWidth = cCtx.lineWidth + 0.6;
      cCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(fx, fy);
      bCtx.moveTo(fx, fy);
      for (let s = 0; s < 4; s++) {
        fx += (rand() - 0.5) * 46;
        fy += (rand() - 0.5) * 28;
        cCtx.lineTo(fx, fy);
        bCtx.lineTo(fx, fy);
      }
      cCtx.stroke();
      bCtx.stroke();
    }

    // Fine surface regolith & mineral stippling
    for (let i = 0; i < 720; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gs = 1 + rand() * 2.8;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.15)';
      cCtx.fillRect(gx, gy, gs, gs);
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(232, 232, 232, 0.30)' : 'rgba(28, 28, 28, 0.30)';
      bCtx.fillRect(gx, gy, gs, gs);
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.wrapS = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap, emissiveMap };
}

/**
 * Generates crisp 512x512 mineral rock albedo, bump, and roughness textures for asteroids.
 */
export function createAsteroidTextures(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const rand = createRng(6161);

  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = '#8b837c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Fine mineral grain & iron ore veins
  for (let i = 0; i < 640; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 12;
    cCtx.fillStyle =
      rand() > 0.45 ? 'rgba(55, 48, 42, 0.34)' : 'rgba(195, 186, 178, 0.3)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = rand() > 0.5 ? 'rgba(235, 235, 235, 0.34)' : 'rgba(30, 30, 30, 0.34)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Sharp micro-craters and metallic specular flecks
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2.5 + rand() * 18;

    const cg = cCtx.createRadialGradient(x, y, 1, x, y, r);
    cg.addColorStop(0, 'rgba(30, 25, 22, 0.72)');
    cg.addColorStop(0.75, 'rgba(110, 102, 95, 0.28)');
    cg.addColorStop(0.9, 'rgba(225, 216, 208, 0.42)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = cg;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 1, x, y, r);
    bg.addColorStop(0, 'rgba(14, 14, 14, 0.86)');
    bg.addColorStop(0.84, 'rgba(245, 245, 245, 0.8)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    if (rand() > 0.6) {
      rCtx.fillStyle = 'rgba(65, 65, 65, 0.56)';
      rCtx.beginPath();
      rCtx.arc(x, y, r * 0.4, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates an organic multi-lobe volumetric nebula puff texture for the 360° Galactic Band.
 */
export function createNebulaCloudTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(9472);

  for (let i = 0; i < 22; i++) {
    const cx = size * (0.28 + rand() * 0.44);
    const cy = size * (0.28 + rand() * 0.44);
    const rad = size * (0.16 + rand() * 0.24);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
    g.addColorStop(0.45, 'rgba(255, 240, 235, 0.09)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless swirling 3D cloud-shell textures with alpha transparency.
 */
export function createPlanetCloudTextures(renderer: THREE.WebGLRenderer): {
  white: THREE.CanvasTexture;
  toxic: THREE.CanvasTexture;
  biolum: THREE.CanvasTexture;
} {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const makeCloud = (seed: number, rCol: number, gCol: number, bCol: number): THREE.CanvasTexture => {
    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const dummyB = document.createElement('canvas');
    dummyB.width = 4;
    dummyB.height = 4;
    const bCtx = dummyB.getContext('2d')!;
    paintSeamlessSphereFbm(ctx, bCtx, null, w, h, seed, (_nx, ny, _nz, _lat, fbm, ridge, detail, out) => {
      const swirl = fbm * 0.65 + detail * 0.35 + Math.sin(ny * 8.0 + fbm * 5.0) * 0.12;
      const density = Math.max(0, Math.min(1, (swirl - 0.48) * 3.1 + (ridge - 0.5) * 0.35));
      out[0] = rCol;
      out[1] = gCol;
      out[2] = bCol;
      out[3] = density * 215;
      out[4] = 128;
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  };
  return {
    white: makeCloud(9101, 248, 252, 255),
    toxic: makeCloud(9203, 212, 245, 118),
    biolum: makeCloud(9307, 178, 248, 255),
  };
}

export interface PrebakedPlanetTextureBank {
  archetypes: Record<
    RandomPlanetArchetype,
    {
      map: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
      emissiveMap?: THREE.CanvasTexture;
    }
  >;
  ringAmber: { planetMap: THREE.CanvasTexture; planetBumpMap: THREE.CanvasTexture; ringMap: THREE.CanvasTexture };
  ringIce: { planetMap: THREE.CanvasTexture; planetBumpMap: THREE.CanvasTexture; ringMap: THREE.CanvasTexture };
  clouds: { white: THREE.CanvasTexture; toxic: THREE.CanvasTexture; biolum: THREE.CanvasTexture };
  allTextures: THREE.Texture[];
}

/**
 * Pre-generates all archetype textures, ring textures & cloud shells once at startup so
 * runtime planet spawning and collision evolution never hitch the main thread.
 */
export function createPrebakedArchetypeBank(
  renderer: THREE.WebGLRenderer,
): PrebakedPlanetTextureBank {
  const allArchetypes: RandomPlanetArchetype[] = [
    'volcanic',
    'oceanic',
    'ringed_ice',
    'terrestrial',
    'gas_amber',
    'emerald_moon',
    'violet_storm',
    'crystal_icy',
    'desert_dune',
    'obsidian_core',
    'cyber_aurora',
    'ruby_crystalline',
    'tidal_eyeball',
    'toxic_sulfur',
    'jade_archipelago',
    'bismuth_prism',
    'crimson_basalt',
    'golden_dune_ring',
    'arctic_glacier',
    'magenta_nebula_gas',
    'iron_core_world',
    'emerald_jungle',
    'amethyst_geode',
    'neon_storm_giant',
    'earth_prime',
    'ecumenopolis',
    'bioluminescent_abyss',
    'molten_slag',
    'storm_super_jupiter',
    'shattered_tectonic',
  ];

  const allTextures: THREE.Texture[] = [];
  const archetypes = {} as PrebakedPlanetTextureBank['archetypes'];

  allArchetypes.forEach((arch, idx) => {
    const texSet = createCustomPlanetTextures(renderer, arch, 14000 + idx * 313);
    archetypes[arch] = texSet;
    allTextures.push(texSet.map, texSet.bumpMap, texSet.roughnessMap);
    if (texSet.emissiveMap) allTextures.push(texSet.emissiveMap);
  });

  const ringAmber = createRingedPlanetTextures(renderer, 'amber');
  const ringIce = createRingedPlanetTextures(renderer, 'ice');
  const clouds = createPlanetCloudTextures(renderer);
  allTextures.push(
    ringAmber.planetMap,
    ringAmber.planetBumpMap,
    ringAmber.ringMap,
    ringIce.planetMap,
    ringIce.planetBumpMap,
    ringIce.ringMap,
    clouds.white,
    clouds.toxic,
    clouds.biolum,
  );

  return {
    archetypes,
    ringAmber,
    ringIce,
    clouds,
    allTextures,
  };
}

