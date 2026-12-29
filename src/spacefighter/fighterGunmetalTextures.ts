import * as THREE from 'three';

export interface GunmetalSkinAtlas {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  allTextures: THREE.Texture[];
}

// ── Deterministic noise helpers for organic weathered gunmetal PBR maps ──────
export function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fbm2d(x: number, y: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let o = 0; o < 4; o++) {
    const px = x * freq;
    const py = y * freq;
    const xi = Math.floor(px);
    const yi = Math.floor(py);
    const xf = px - xi;
    const yf = py - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2d(xi, yi);
    const b = hash2d(xi + 1, yi);
    const c = hash2d(xi, yi + 1);
    const d = hash2d(xi + 1, yi + 1);
    sum += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function setupTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  isColor: boolean,
  clamp = false,
): void {
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
}

/**
 * Generates an independent soft radial feathered glow texture whose alpha reaches exact 0.0
 * well inside the quad borders — completely eliminates visible rectangular glow planes.
 */
export function createSoftGlowTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 0, s * 0.5, s * 0.5, s * 0.48);
  grad.addColorStop(0.0, 'rgba(255, 110, 32, 0.95)');
  grad.addColorStop(0.32, 'rgba(240, 58, 12, 0.55)');
  grad.addColorStop(0.68, 'rgba(170, 22, 4, 0.16)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  setupTexture(tex, maxAniso, true, true);
  return tex;
}

/**
 * Generates an independent high-resolution (1024x1024) rugged weathered gunmetal PBR atlas
 * exclusively for Chiến cơ LE — deep panel reliefs, embossed hull plates, louvers, micro-rivets,
 * brushed streaks, and contrasting satin/matte roughness.
 */
export function createLegendaryGunmetalPBR(renderer: THREE.WebGLRenderer): GunmetalSkinAtlas {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const size = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const mCtx = metalCanvas.getContext('2d')!;

  // Base deep titanium-gunmetal
  aCtx.fillStyle = '#737c89';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, size, size);
  mCtx.fillStyle = '#e8e8e8';
  mCtx.fillRect(0, 0, size, size);

  // Richer multi-octave mottled weathering + pitted tactile micro-grain
  const wSize = 256;
  const wCanvas = document.createElement('canvas');
  wCanvas.width = wSize;
  wCanvas.height = wSize;
  const wCtx = wCanvas.getContext('2d')!;
  const wImg = wCtx.createImageData(wSize, wSize);
  const hWImg = wCtx.createImageData(wSize, wSize);
  const rWImg = wCtx.createImageData(wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const n = fbm2d(x * 0.045, y * 0.045);
      const fine = fbm2d(x * 0.22 + 13.7, y * 0.22 + 5.3);
      const streak = fbm2d(x * 0.025, y * 0.19);
      const mix = n * 0.52 + streak * 0.26 + fine * 0.22;
      const tone = Math.round(78 + mix * 88);
      const idx = (y * wSize + x) * 4;
      wImg.data[idx] = tone - 3;
      wImg.data[idx + 1] = tone + 1;
      wImg.data[idx + 2] = Math.min(255, tone + 8);
      wImg.data[idx + 3] = 135;

      const hv = Math.round(108 + fine * 44);
      hWImg.data[idx] = hv;
      hWImg.data[idx + 1] = hv;
      hWImg.data[idx + 2] = hv;
      hWImg.data[idx + 3] = 95;

      const rv = Math.round(52 + (1 - mix) * 86);
      rWImg.data[idx] = rv;
      rWImg.data[idx + 1] = rv;
      rWImg.data[idx + 2] = rv;
      rWImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  aCtx.drawImage(wCanvas, 0, 0, size, size);
  wCtx.putImageData(hWImg, 0, 0);
  hCtx.drawImage(wCanvas, 0, 0, size, size);
  wCtx.putImageData(rWImg, 0, 0);
  rCtx.globalAlpha = 0.62;
  rCtx.drawImage(wCanvas, 0, 0, size, size);
  rCtx.globalAlpha = 1.0;

  // Brushed directional aerospace metal streaks
  for (let y = 0; y < size; y += 2) {
    const shade = 110 + ((y * 37) % 34);
    aCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.13)`;
    aCtx.fillRect(0, y, size, 1);
  }

  // Embossed interlocking armor sub-plates (creates tangible rugged multi-depth armor relief)
  const tileGrid = 4;
  const tileSize = size / tileGrid;
  for (let ty = 0; ty < tileGrid; ty++) {
    for (let tx = 0; tx < tileGrid; tx++) {
      const seed = hash2d(tx + 3.1, ty + 7.7);
      const px = tx * tileSize;
      const py = ty * tileSize;
      const delta = Math.round((seed - 0.5) * 48);
      const alpha = 0.18 + seed * 0.20;
      aCtx.fillStyle =
        delta >= 0
          ? `rgba(${174 + delta}, ${182 + delta}, ${194 + delta}, ${alpha})`
          : `rgba(${36 - delta}, ${42 - delta}, ${52 - delta}, ${alpha})`;
      aCtx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);

      const hVal = Math.round(128 + (seed - 0.5) * 64);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);

      const rVal = Math.round(80 + (0.5 - seed) * 68);
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.48)`;
      rCtx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);

      // Raised inner embossed armored patch
      if (seed > 0.34) {
        const iw = tileSize * 0.46;
        const ih = tileSize * 0.38;
        const ix = px + 24 + seed * 48;
        const iy = py + 28 + (1 - seed) * 48;
        aCtx.fillStyle = 'rgba(196, 204, 216, 0.14)';
        aCtx.fillRect(ix, iy, iw, ih);
        aCtx.strokeStyle = 'rgba(12, 16, 22, 0.88)';
        aCtx.lineWidth = 3;
        aCtx.strokeRect(ix, iy, iw, ih);
        hCtx.fillStyle = 'rgba(205, 205, 205, 0.72)';
        hCtx.fillRect(ix, iy, iw, ih);
        hCtx.strokeStyle = '#181818';
        hCtx.lineWidth = 3.5;
        hCtx.strokeRect(ix, iy, iw, ih);
      }

      // Diagonal stealth chamfer seam
      if (seed > 0.40) {
        const x1 = px + 28;
        const y1 = py + 4;
        const x2 = px + tileSize - 4;
        const y2 = py + tileSize - 62;
        for (const [ctx, col, w] of [
          [aCtx, 'rgba(10, 14, 22, 0.94)', 4.5],
          [hCtx, '#121212', 4.5],
          [mCtx, '#383838', 4.5],
        ] as const) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        aCtx.strokeStyle = 'rgba(232, 240, 250, 0.44)';
        aCtx.lineWidth = 1.8;
        aCtx.beginPath();
        aCtx.moveTo(x1 - 2.5, y1 + 3.5);
        aCtx.lineTo(x2 - 2.5, y2 + 3.5);
        aCtx.stroke();
      }
    }
  }

  // Deep recessed primary + secondary panel seams with metallic silver edge wear
  const drawGridLine = (pos: number, width: number, darkAlpha: number, hColor: string) => {
    aCtx.strokeStyle = `rgba(10, 14, 22, ${darkAlpha})`;
    aCtx.lineWidth = width;
    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();

    aCtx.strokeStyle = `rgba(228, 236, 246, ${darkAlpha * 0.40})`;
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.moveTo(pos + width * 0.72, 0);
    aCtx.lineTo(pos + width * 0.72, size);
    aCtx.moveTo(0, pos + width * 0.72);
    aCtx.lineTo(size, pos + width * 0.72);
    aCtx.stroke();

    hCtx.strokeStyle = hColor;
    hCtx.lineWidth = width + 1;
    hCtx.beginPath();
    hCtx.moveTo(pos, 0);
    hCtx.lineTo(pos, size);
    hCtx.moveTo(0, pos);
    hCtx.lineTo(size, pos);
    hCtx.stroke();

    rCtx.strokeStyle = `rgba(224, 224, 224, ${darkAlpha * 0.88})`;
    rCtx.lineWidth = width + 1;
    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();

    mCtx.strokeStyle = `rgba(48, 48, 48, ${darkAlpha})`;
    mCtx.lineWidth = width;
    mCtx.beginPath();
    mCtx.moveTo(pos, 0);
    mCtx.lineTo(pos, size);
    mCtx.moveTo(0, pos);
    mCtx.lineTo(size, pos);
    mCtx.stroke();
  };

  for (let p = 0; p <= size; p += 256) drawGridLine(p, 6.5, 0.96, '#0d0d0d');
  for (let s = 128; s < size; s += 256) drawGridLine(s, 3.0, 0.76, '#2a2a2a');

  // Deep embossed rivets, inspection bolts, and louvered cooling grates
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      const bx = i * 128;
      const by = j * 128;
      for (let rv = 14; rv <= 114; rv += 20) {
        for (const [rx, ry] of [
          [bx + rv, by + 9],
          [bx + rv, by + 117],
          [bx + 9, by + rv],
          [bx + 117, by + rv],
        ]) {
          aCtx.fillStyle = 'rgba(16, 20, 28, 0.72)';
          aCtx.fillRect(rx - 1, ry - 1, 4, 4);
          aCtx.fillStyle = 'rgba(226, 234, 246, 0.56)';
          aCtx.fillRect(rx, ry, 2, 2);
          hCtx.fillStyle = '#242424';
          hCtx.fillRect(rx - 1, ry - 1, 4, 4);
        }
      }

      if ((i * 5 + j * 3) % 6 === 0) {
        for (let lv = 0; lv < 8; lv++) {
          const lx = bx + 20 + lv * 11;
          aCtx.fillStyle = 'rgba(10, 14, 20, 0.92)';
          aCtx.fillRect(lx, by + 40, 6, 48);
          hCtx.fillStyle = '#0e0e0e';
          hCtx.fillRect(lx, by + 40, 6, 48);
        }
      }
    }
  }

  // Fine scuff & airflow micro-scratches
  aCtx.strokeStyle = 'rgba(232, 238, 246, 0.24)';
  aCtx.lineWidth = 1.1;
  for (let k = 0; k < 84; k++) {
    const sx = hash2d(k, 1.7) * size;
    const sy = hash2d(k, 9.3) * size;
    const len = 18 + hash2d(k, 4.4) * 76;
    const ang = (hash2d(k, 12.2) - 0.5) * 0.22;
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    aCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    aCtx.stroke();
  }

  // Strong tactile tangent-space normal map from height buffer
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const strength = 4.2;
  const sampleH = (x: number, y: number) =>
    hData[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * strength;
      const dy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const metalnessMap = new THREE.CanvasTexture(metalCanvas);

  setupTexture(albedoMap, maxAniso, true);
  setupTexture(normalMap, maxAniso, false);
  setupTexture(roughnessMap, maxAniso, false);
  setupTexture(metalnessMap, maxAniso, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    metalnessMap,
    allTextures: [albedoMap, normalMap, roughnessMap, metalnessMap],
  };
}

/**
 * Extracts the exact surface material characteristics from reference photo image_4a8b1db9.png:
 *  - Cool desaturated storm-slate gunmetal base (#5f6874) with soft smoky cloudy mottling (#414953)
 *  - Subtle warm thermal exhaust soot undertone (#4e4542) near seams & panels
 *  - Ultra-fine hairline recessed graphite seams with feathered dual-sided AO
 *  - Asymmetric elongated aerospace stringer plates & flush micro-fastener clusters
 *  - Satin-matte stealth paint roughness contrasting with worn silver bare-metal bevels
 */
export function createPhotoExtractedGunmetalPBR(renderer: THREE.WebGLRenderer): GunmetalSkinAtlas {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const size = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const mCtx = metalCanvas.getContext('2d')!;

  // Extracted mid-tone storm-slate gunmetal
  aCtx.fillStyle = '#5f6874';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, size, size);
  mCtx.fillStyle = '#cacaca';
  mCtx.fillRect(0, 0, size, size);

  // Soft cloudy mottled stealth camouflage patina + subtle warm soot patches (exact photo texture feel)
  const wSize = 256;
  const wCanvas = document.createElement('canvas');
  wCanvas.width = wSize;
  wCanvas.height = wSize;
  const wCtx = wCanvas.getContext('2d')!;
  const wImg = wCtx.createImageData(wSize, wSize);
  const rImg = wCtx.createImageData(wSize, wSize);
  const mImg = wCtx.createImageData(wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const cloud = fbm2d(x * 0.032 + 4.1, y * 0.032 + 8.7);
      const mid = fbm2d(x * 0.095 + 19.3, y * 0.095 + 2.5);
      const soot = fbm2d(x * 0.055 + 31.4, y * 0.055 + 17.8);
      const micro = fbm2d(x * 0.34, y * 0.34);
      const pat = cloud * 0.56 + mid * 0.28 + micro * 0.16;

      // Cool slate base with subtle warm smoky soot bias when soot > 0.56
      const sootMix = Math.max(0, (soot - 0.54) * 1.45);
      const rVal = Math.round(66 + pat * 68 + sootMix * 16);
      const gVal = Math.round(74 + pat * 70 + sootMix * 4);
      const bVal = Math.round(86 + pat * 74 - sootMix * 8);
      const idx = (y * wSize + x) * 4;
      wImg.data[idx] = Math.min(255, rVal);
      wImg.data[idx + 1] = Math.min(255, gVal);
      wImg.data[idx + 2] = Math.min(255, bVal);
      wImg.data[idx + 3] = 215;

      // Satin-matte painted regions vs smoother worn bare metal
      const rough = Math.round(110 + (1 - pat) * 64 + sootMix * 32);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(235, rough);
      rImg.data[idx + 3] = 255;

      // Slight drop in metalness inside smoky soot patches
      const metal = Math.round(192 + pat * 42 - sootMix * 48);
      mImg.data[idx] = mImg.data[idx + 1] = mImg.data[idx + 2] = Math.max(110, Math.min(248, metal));
      mImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  aCtx.drawImage(wCanvas, 0, 0, size, size);
  wCtx.putImageData(rImg, 0, 0);
  rCtx.drawImage(wCanvas, 0, 0, size, size);
  wCtx.putImageData(mImg, 0, 0);
  mCtx.drawImage(wCanvas, 0, 0, size, size);

  // Subtle airflow-brushed directional streaks (very light, organic)
  for (let i = 0; i < 240; i++) {
    const x = hash2d(i, 2.3) * size;
    const y = hash2d(i, 6.7) * size;
    const len = 32 + hash2d(i, 9.1) * 120;
    const bright = hash2d(i, 14.5) > 0.45;
    aCtx.strokeStyle = bright ? 'rgba(176, 186, 198, 0.14)' : 'rgba(28, 34, 42, 0.16)';
    aCtx.lineWidth = 1.0 + hash2d(i, 18.2) * 1.4;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len * 0.16, y + len);
    aCtx.stroke();
  }

  // Asymmetric elongated aerospace stringer panels
  const drawHairlineSeam = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    wear = true,
  ) => {
    aCtx.strokeStyle = 'rgba(20, 24, 30, 0.24)';
    aCtx.lineWidth = width + 7;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(22, 26, 33, 0.90)';
    aCtx.lineWidth = width;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    if (wear) {
      aCtx.strokeStyle = 'rgba(182, 192, 206, 0.34)';
      aCtx.lineWidth = 1.2;
      aCtx.beginPath();
      aCtx.moveTo(x1 + width * 0.8, y1 + 0.5);
      aCtx.lineTo(x2 + width * 0.8, y2 + 0.5);
      aCtx.stroke();

      rCtx.strokeStyle = 'rgba(52, 52, 52, 0.72)';
      rCtx.lineWidth = 2.5;
      rCtx.beginPath();
      rCtx.moveTo(x1 + width, y1);
      rCtx.lineTo(x2 + width, y2);
      rCtx.stroke();

      mCtx.strokeStyle = 'rgba(242, 242, 242, 0.82)';
      mCtx.lineWidth = 2.5;
      mCtx.beginPath();
      mCtx.moveTo(x1 + width, y1);
      mCtx.lineTo(x2 + width, y2);
      mCtx.stroke();
    }

    hCtx.strokeStyle = '#1c1c1c';
    hCtx.lineWidth = width + 0.8;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();
  };

  for (let p = 0; p <= size; p += 256) {
    drawHairlineSeam(p, 0, p, size, 2.2);
    drawHairlineSeam(0, p, size, p, 2.2);
  }
  for (let s = 128; s < size; s += 256) {
    drawHairlineSeam(s, 0, s, size, 1.4, false);
  }
  const hatchRows = [
    [0, 168, 256, 168],
    [256, 92, 512, 92],
    [256, 360, 512, 360],
    [512, 212, 768, 212],
    [768, 128, 1024, 128],
    [0, 598, 256, 598],
    [512, 680, 768, 680],
    [768, 540, 1024, 540],
    [256, 840, 512, 840],
    [512, 900, 768, 900],
  ];
  for (const [x1, y1, x2, y2] of hatchRows) {
    drawHairlineSeam(x1, y1, x2, y2, 1.6);
  }
  drawHairlineSeam(48, 256, 224, 416, 1.5);
  drawHairlineSeam(560, 512, 740, 650, 1.5);
  drawHairlineSeam(800, 768, 990, 910, 1.5);

  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const seed = hash2d(i * 1.9 + 5.1, j * 2.7 + 1.3);
      const bx = i * 256;
      const by = j * 256;
      aCtx.fillStyle =
        seed > 0.5
          ? `rgba(148, 158, 172, ${(seed - 0.5) * 0.16})`
          : `rgba(38, 44, 52, ${(0.5 - seed) * 0.22})`;
      aCtx.fillRect(bx + 2, by + 2, 252, 252);

      for (let r = 18; r <= 238; r += 36) {
        for (const [rx, ry] of [
          [bx + r, by + 8],
          [bx + r, by + 248],
          [bx + 8, by + r],
          [bx + 248, by + r],
        ]) {
          aCtx.fillStyle = 'rgba(24, 28, 34, 0.58)';
          aCtx.beginPath();
          aCtx.arc(rx, ry, 1.6, 0, Math.PI * 2);
          aCtx.fill();
          hCtx.fillStyle = '#404040';
          hCtx.beginPath();
          hCtx.arc(rx, ry, 1.8, 0, Math.PI * 2);
          hCtx.fill();
        }
      }
    }
  }

  const hData = hCtx.getImageData(0, 0, size, size).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.6;
  const sampleH = (x: number, y: number) =>
    hData[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * strength;
      const dy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const metalnessMap = new THREE.CanvasTexture(metalCanvas);

  setupTexture(albedoMap, maxAniso, true);
  setupTexture(normalMap, maxAniso, false);
  setupTexture(roughnessMap, maxAniso, false);
  setupTexture(metalnessMap, maxAniso, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    metalnessMap,
    allTextures: [albedoMap, normalMap, roughnessMap, metalnessMap],
  };
}
