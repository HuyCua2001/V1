import * as THREE from 'three';
import type { ShipTextureKind } from './types';

export interface ShipPBRTexturePack {
  /** Neutral high-value albedo panel variation (SRGBColorSpace) to multiply with base finish tint. */
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, ShipPBRTexturePack>();

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  repeat: number,
  isColor: boolean,
  isSoftwareGl: boolean,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = isSoftwareGl ? 1 : 8;
  tex.needsUpdate = true;
  return tex;
}

interface CtxSet {
  a: CanvasRenderingContext2D; // albedo (high value neutral 190..255)
  b: CanvasRenderingContext2D; // bump / height
  r: CanvasRenderingContext2D; // roughness (lower = shinier)
  m: CanvasRenderingContext2D; // metalness (higher = metallic)
}

function fillAll(c: CtxSet, a: string, b: string, r: string, m: string, size: number) {
  c.a.fillStyle = a;
  c.a.fillRect(0, 0, size, size);
  c.b.fillStyle = b;
  c.b.fillRect(0, 0, size, size);
  c.r.fillStyle = r;
  c.r.fillRect(0, 0, size, size);
  c.m.fillStyle = m;
  c.m.fillRect(0, 0, size, size);
}

function paintBrushedGrain(c: CtxSet, size: number, rand: () => number, count: number, horiz: boolean) {
  for (let i = 0; i < count; i++) {
    const p = rand() * size;
    const len = size * (0.14 + rand() * 0.45);
    const start = rand() * size;
    const bright = rand() > 0.5;
    c.b.fillStyle = bright ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.055)';
    c.r.fillStyle = bright ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.045)';
    c.a.fillStyle = bright ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    if (horiz) {
      c.b.fillRect(start, p, len, 1);
      c.r.fillRect(start, p, len, 1);
      c.a.fillRect(start, p, len, 1);
    } else {
      c.b.fillRect(p, start, 1, len);
      c.r.fillRect(p, start, 1, len);
      c.a.fillRect(p, start, 1, len);
    }
  }
}

function paintBevelRect(
  c: CtxSet,
  x: number,
  y: number,
  w: number,
  h: number,
  seamW: number,
  shadeB: number,
  shadeR: number,
  shadeM: number,
  shadeA: number,
) {
  // Base panel plate
  c.a.fillStyle = `rgb(${shadeA},${shadeA},${shadeA})`;
  c.a.fillRect(x, y, w, h);
  c.b.fillStyle = `rgb(${shadeB},${shadeB},${shadeB})`;
  c.b.fillRect(x, y, w, h);
  c.r.fillStyle = `rgb(${shadeR},${shadeR},${shadeR})`;
  c.r.fillRect(x, y, w, h);
  c.m.fillStyle = `rgb(${shadeM},${shadeM},${shadeM})`;
  c.m.fillRect(x, y, w, h);

  // Subtle top-left specular bevel lip & bottom-right recessed lip
  const lip = Math.max(1, Math.round(seamW * 0.7));
  c.b.fillStyle = 'rgba(245,245,245,0.45)';
  c.b.fillRect(x, y, w, lip);
  c.b.fillRect(x, y, lip, h);
  c.b.fillStyle = 'rgba(22,22,22,0.52)';
  c.b.fillRect(x, y + h - lip, w, lip);
  c.b.fillRect(x + w - lip, y, lip, h);

  // Subtle edge wear in roughness/albedo for tactile machined look
  c.r.fillStyle = 'rgba(55,55,55,0.32)';
  c.r.fillRect(x, y, w, lip);
  c.r.fillRect(x, y, lip, h);
  c.a.fillStyle = 'rgba(255,255,255,0.12)';
  c.a.fillRect(x, y, w, lip);
  c.a.fillRect(x, y, lip, h);
}

function paintRivetsAlongRect(
  c: CtxSet,
  x: number,
  y: number,
  w: number,
  h: number,
  pad: number,
  rSize: number,
  density: number,
) {
  c.b.fillStyle = '#ececec';
  c.r.fillStyle = '#5a5a5a';
  c.m.fillStyle = '#f2f2f2';
  c.a.fillStyle = 'rgba(255,255,255,0.35)';
  const draw = (rx: number, ry: number) => {
    c.b.fillRect(rx - rSize * 0.5, ry - rSize * 0.5, rSize, rSize);
    c.r.fillRect(rx - rSize * 0.5, ry - rSize * 0.5, rSize, rSize);
    c.m.fillRect(rx - rSize * 0.5, ry - rSize * 0.5, rSize, rSize);
    c.a.fillRect(rx - rSize * 0.5, ry - rSize * 0.5, rSize, rSize);
  };
  for (let i = 0; i <= density; i++) {
    const t = i / density;
    draw(x + pad + t * (w - pad * 2), y + pad);
    draw(x + pad + t * (w - pad * 2), y + h - pad);
  }
  for (let i = 1; i < density; i++) {
    const t = i / density;
    draw(x + pad, y + pad + t * (h - pad * 2));
    draw(x + w - pad, y + pad + t * (h - pad * 2));
  }
}

function paintLouverGrate(
  c: CtxSet,
  x: number,
  y: number,
  w: number,
  h: number,
  slats: number,
) {
  c.a.fillStyle = 'rgb(168,168,168)';
  c.a.fillRect(x, y, w, h);
  c.b.fillStyle = '#202020';
  c.b.fillRect(x, y, w, h);
  c.r.fillStyle = '#e0e0e0';
  c.r.fillRect(x, y, w, h);
  c.m.fillStyle = '#505050';
  c.m.fillRect(x, y, w, h);

  const sh = h / slats;
  for (let s = 0; s < slats; s++) {
    const sy = y + s * sh + sh * 0.22;
    const barH = Math.max(1.2, sh * 0.44);
    c.a.fillStyle = 'rgb(228,228,228)';
    c.a.fillRect(x + 2, sy, w - 4, barH);
    c.b.fillStyle = '#c8c8c8';
    c.b.fillRect(x + 2, sy, w - 4, barH);
    c.r.fillStyle = '#6c6c6c';
    c.r.fillRect(x + 2, sy, w - 4, barH);
    c.m.fillStyle = '#e4e4e4';
    c.m.fillRect(x + 2, sy, w - 4, barH);
  }
}

function paintMilitary(c: CtxSet, size: number, rand: () => number) {
  fillAll(c, '#d8d8d8', '#787878', '#848484', '#d8d8d8', size);
  const cells = 4;
  const step = size / cells;
  const seam = Math.max(2, Math.round(size * 0.008));

  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const px = gx * step + seam;
      const py = gy * step + seam;
      const pw = step - seam * 2;
      const ph = step - seam * 2;
      const shadeB = 122 + Math.floor(rand() * 38);
      const shadeR = 80 + Math.floor(rand() * 54);
      const shadeM = 205 + Math.floor(rand() * 42);
      const shadeA = 216 + Math.floor(rand() * 34);
      paintBevelRect(c, px, py, pw, ph, seam, shadeB, shadeR, shadeM, shadeA);

      // Sub-panel split with nested maintenance hatch
      const horiz = rand() > 0.45;
      if (horiz) {
        const sy = py + Math.floor(ph * (0.34 + rand() * 0.3));
        c.b.fillStyle = '#262626';
        c.b.fillRect(px, sy, pw, 2);
        c.r.fillStyle = '#dcdcdc';
        c.r.fillRect(px, sy, pw, 2);
        c.a.fillStyle = 'rgb(180,180,180)';
        c.a.fillRect(px, sy, pw, 2);
        c.m.fillStyle = '#606060';
        c.m.fillRect(px, sy, pw, 2);
      } else {
        const sx = px + Math.floor(pw * (0.34 + rand() * 0.3));
        c.b.fillStyle = '#262626';
        c.b.fillRect(sx, py, 2, ph);
        c.r.fillStyle = '#dcdcdc';
        c.r.fillRect(sx, py, 2, ph);
        c.a.fillStyle = 'rgb(180,180,180)';
        c.a.fillRect(sx, py, 2, ph);
        c.m.fillStyle = '#606060';
        c.m.fillRect(sx, py, 2, ph);
      }

      // Recessed louver vent on select plates
      if ((gx * 3 + gy) % 5 === 0) {
        paintLouverGrate(
          c,
          px + pw * 0.56,
          py + ph * 0.14,
          pw * 0.32,
          ph * 0.24,
          5,
        );
      } else if (rand() > 0.42) {
        // Raised inset service hatch plate
        paintBevelRect(
          c,
          px + pw * 0.16,
          py + ph * 0.18,
          pw * 0.34,
          ph * 0.28,
          Math.max(1, seam - 1),
          shadeB + 18,
          Math.max(48, shadeR - 18),
          Math.min(250, shadeM + 14),
          Math.min(252, shadeA + 10),
        );
      }

      // Corner & seam micro-rivet strips
      paintRivetsAlongRect(
        c,
        px,
        py,
        pw,
        ph,
        Math.max(4, step * 0.065),
        Math.max(1.5, size * 0.0045),
        3,
      );
    }
  }

  // Deep bulkhead seam channels
  c.b.strokeStyle = '#181818';
  c.b.lineWidth = seam;
  c.r.strokeStyle = '#e6e6e6';
  c.r.lineWidth = seam;
  c.m.strokeStyle = '#383838';
  c.m.lineWidth = seam;
  c.a.strokeStyle = 'rgb(148,148,148)';
  c.a.lineWidth = seam;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    for (const ctx of [c.a, c.b, c.r, c.m]) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  paintBrushedGrain(c, size, rand, Math.floor(size * 0.65), true);
}

function paintStealth(c: CtxSet, size: number, rand: () => number) {
  fillAll(c, '#d0d0d0', '#6e6e6e', '#a8a8a8', '#c0c0c0', size);
  const step = size / 4;

  // Faceted RAM diamond armor tiles with subtle tonal contrast
  for (let gy = -1; gy < 5; gy++) {
    for (let gx = -1; gx < 5; gx++) {
      const x0 = gx * step + (gy % 2 === 0 ? 0 : step * 0.5);
      const y0 = gy * step;
      const bVal = 104 + Math.floor(rand() * 34);
      const rVal = 132 + Math.floor(rand() * 62);
      const mVal = 165 + Math.floor(rand() * 48);
      const aVal = 202 + Math.floor(rand() * 34);

      const drawDiamond = (ctx: CanvasRenderingContext2D, scale: number, fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - step * 0.48 * scale);
        ctx.lineTo(x0 + step * 0.48 * scale, y0);
        ctx.lineTo(x0, y0 + step * 0.48 * scale);
        ctx.lineTo(x0 - step * 0.48 * scale, y0);
        ctx.closePath();
        ctx.fill();
      };

      drawDiamond(c.a, 0.98, `rgb(${aVal},${aVal},${aVal})`);
      drawDiamond(c.b, 0.98, `rgb(${bVal},${bVal},${bVal})`);
      drawDiamond(c.r, 0.98, `rgb(${rVal},${rVal},${rVal})`);
      drawDiamond(c.m, 0.98, `rgb(${mVal},${mVal},${mVal})`);

      // Inner stealth absorbent facet
      if ((gx + gy) % 2 === 0) {
        drawDiamond(c.a, 0.46, `rgb(${Math.min(248, aVal + 18)},${Math.min(248, aVal + 18)},${Math.min(248, aVal + 18)})`);
        drawDiamond(c.b, 0.46, `rgb(${Math.min(220, bVal + 24)},${Math.min(220, bVal + 24)},${Math.min(220, bVal + 24)})`);
        drawDiamond(c.r, 0.46, `rgb(${Math.max(84, rVal - 36)},${Math.max(84, rVal - 36)},${Math.max(84, rVal - 36)})`);
        drawDiamond(c.m, 0.46, `rgb(${Math.min(245, mVal + 28)},${Math.min(245, mVal + 28)},${Math.min(245, mVal + 28)})`);
      }
    }
  }

  // Razor-sharp diagonal sawtooth panel grooves + bevel lip
  const lw = Math.max(1.6, size * 0.006);
  for (let i = -size; i < size * 2; i += step) {
    c.b.strokeStyle = '#181818';
    c.b.lineWidth = lw;
    c.r.strokeStyle = '#e8e8e8';
    c.r.lineWidth = lw;
    c.a.strokeStyle = 'rgb(142,142,142)';
    c.a.lineWidth = lw;
    c.m.strokeStyle = '#424242';
    c.m.lineWidth = lw;
    for (const ctx of [c.a, c.b, c.r, c.m]) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.moveTo(i + size, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  }

  // Micro fasteners at diamond intersections
  const dot = Math.max(2, size * 0.005);
  c.b.fillStyle = '#e0e0e0';
  c.m.fillStyle = '#eaeaea';
  for (let y = 0; y <= size; y += step * 0.5) {
    for (let x = 0; x <= size; x += step * 0.5) {
      c.b.fillRect(x - dot * 0.5, y - dot * 0.5, dot, dot);
      c.m.fillRect(x - dot * 0.5, y - dot * 0.5, dot, dot);
    }
  }
}

function paintImperial(c: CtxSet, size: number, rand: () => number) {
  fillAll(c, '#e4e4e4', '#8e8e8e', '#5c5c5c', '#e6e6e6', size);
  const bands = 6;
  const bh = size / bands;
  const seam = Math.max(2, Math.round(size * 0.007));

  for (let i = 0; i < bands; i++) {
    const shadeB = 132 + (i % 2 === 0 ? 18 : -10) + Math.floor(rand() * 14);
    const shadeR = i % 2 === 0 ? 64 : 108;
    const shadeM = i % 2 === 0 ? 244 : 210;
    const shadeA = i % 2 === 0 ? 244 : 220;
    paintBevelRect(c, seam * 0.5, i * bh + seam * 0.5, size - seam, bh - seam, seam, shadeB, shadeR, shadeM, shadeA);
  }

  // Recessed coffered armor frames & ceremonial polished trim inlays
  const drawFrame = (padFrac: number, lw: number, bCol: string, rCol: string, mCol: string, aCol: string) => {
    const p = size * padFrac;
    const w = size * (1 - padFrac * 2);
    c.b.strokeStyle = bCol;
    c.b.lineWidth = lw;
    c.b.strokeRect(p, p, w, w);
    c.r.strokeStyle = rCol;
    c.r.lineWidth = lw;
    c.r.strokeRect(p, p, w, w);
    c.m.strokeStyle = mCol;
    c.m.lineWidth = lw;
    c.m.strokeRect(p, p, w, w);
    c.a.strokeStyle = aCol;
    c.a.lineWidth = lw;
    c.a.strokeRect(p, p, w, w);
  };

  drawFrame(0.06, Math.max(2.5, size * 0.009), '#242424', '#dcdcdc', '#606060', 'rgb(164,164,164)');
  drawFrame(0.13, Math.max(2, size * 0.006), '#f0f0f0', '#2d2d2d', '#ffffff', 'rgb(252,252,252)');
  drawFrame(0.22, Math.max(2.2, size * 0.007), '#2a2a2a', '#c8c8c8', '#787878', 'rgb(176,176,176)');

  // Symmetrical corner gusset rivets
  paintRivetsAlongRect(c, size * 0.06, size * 0.06, size * 0.88, size * 0.88, size * 0.035, Math.max(1.8, size * 0.005), 5);
  paintBrushedGrain(c, size, rand, Math.floor(size * 0.45), true);
}

function paintIndustrial(c: CtxSet, size: number, rand: () => number) {
  fillAll(c, '#c8c8c8', '#6a6a6a', '#a8a8a8', '#b8b8b8', size);
  const step = size / 3;
  const seam = Math.max(3, Math.round(size * 0.011));

  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const px = gx * step + seam;
      const py = gy * step + seam;
      const pw = step - seam * 2;
      const ph = step - seam * 2;
      const shadeB = 104 + Math.floor(rand() * 44);
      const shadeR = 112 + Math.floor(rand() * 68);
      const shadeM = 175 + Math.floor(rand() * 60);
      const shadeA = 198 + Math.floor(rand() * 40);
      paintBevelRect(c, px, py, pw, ph, seam, shadeB, shadeR, shadeM, shadeA);

      if ((gx + gy) % 2 === 0) {
        paintLouverGrate(c, px + pw * 0.1, py + ph * 0.14, pw * 0.8, ph * 0.72, 7);
      } else {
        // Cross-braced structural inspection plate
        paintBevelRect(
          c,
          px + pw * 0.14,
          py + ph * 0.14,
          pw * 0.72,
          ph * 0.72,
          Math.max(1, seam - 2),
          shadeB + 20,
          Math.max(70, shadeR - 22),
          Math.min(242, shadeM + 22),
          Math.min(248, shadeA + 14),
        );
        c.b.strokeStyle = '#303030';
        c.b.lineWidth = Math.max(1.5, size * 0.005);
        c.b.beginPath();
        c.b.moveTo(px + pw * 0.2, py + ph * 0.5);
        c.b.lineTo(px + pw * 0.8, py + ph * 0.5);
        c.b.stroke();
      }
      paintRivetsAlongRect(c, px, py, pw, ph, Math.max(5, step * 0.05), Math.max(2, size * 0.006), 3);
    }
  }

  // Heavy girder seams
  for (let i = 0; i <= 3; i++) {
    const p = i * step;
    for (const [ctx, col] of [
      [c.a, 'rgb(138,138,138)'],
      [c.b, '#181818'],
      [c.r, '#efefef'],
      [c.m, '#383838'],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = seam;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }
  paintBrushedGrain(c, size, rand, Math.floor(size * 0.75), false);
}

function paintAstral(c: CtxSet, size: number, rand: () => number) {
  fillAll(c, '#e8e8e8', '#989898', '#525252', '#e8e8e8', size);
  const half = size * 0.5;
  const lw = Math.max(2, size * 0.007);

  // Concentric precision-milled hull rings
  for (const [rFrac, aVal, bVal, rVal] of [
    [0.44, 224, 144, 88],
    [0.31, 240, 162, 62],
    [0.18, 250, 178, 46],
  ] as const) {
    c.a.fillStyle = `rgb(${aVal},${aVal},${aVal})`;
    c.b.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    c.r.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    for (const ctx of [c.a, c.b, c.r]) {
      ctx.beginPath();
      ctx.arc(half, half, size * rFrac, 0, Math.PI * 2);
      ctx.fill();
    }
    c.b.strokeStyle = '#242424';
    c.b.lineWidth = lw;
    c.b.beginPath();
    c.b.arc(half, half, size * rFrac, 0, Math.PI * 2);
    c.b.stroke();

    c.r.strokeStyle = '#cccccc';
    c.r.lineWidth = lw;
    c.r.beginPath();
    c.r.arc(half, half, size * rFrac, 0, Math.PI * 2);
    c.r.stroke();
  }

  // Radial precision seams (8-way star inlay)
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const x1 = half + Math.cos(ang) * size * 0.08;
    const y1 = half + Math.sin(ang) * size * 0.08;
    const x2 = half + Math.cos(ang) * size * 0.5;
    const y2 = half + Math.sin(ang) * size * 0.5;
    for (const [ctx, col, w] of [
      [c.b, '#262626', i % 2 === 0 ? lw : lw * 0.65],
      [c.r, '#bdbdbd', i % 2 === 0 ? lw : lw * 0.65],
      [c.a, 'rgb(186,186,186)', i % 2 === 0 ? lw : lw * 0.65],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  // Bright micro-bevel ring inlay
  c.b.strokeStyle = '#f2f2f2';
  c.b.lineWidth = Math.max(1.4, size * 0.004);
  c.b.beginPath();
  c.b.arc(half, half, size * 0.245, 0, Math.PI * 2);
  c.b.stroke();
  c.m.strokeStyle = '#ffffff';
  c.m.lineWidth = Math.max(1.4, size * 0.004);
  c.m.beginPath();
  c.m.arc(half, half, size * 0.245, 0, Math.PI * 2);
  c.m.stroke();

  paintBrushedGrain(c, size, rand, Math.floor(size * 0.35), true);
}

/**
 * Lazily returns a cached seamless procedural PBR texture pack (albedo detail, bump,
 * roughness, metalness) for a ship finish kind.
 */
export function getShipTexturePack(
  kind: ShipTextureKind,
  isSoftwareGl = false,
): ShipPBRTexturePack {
  const size = isSoftwareGl ? 256 : 512;
  const cacheKey = `${kind}:${size}:v2`;
  const existing = textureCache.get(cacheKey);
  if (existing) return existing;

  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);
  const [metalCanvas, mCtx] = makeCanvas(size);
  const seedMap: Record<ShipTextureKind, number> = {
    military: 104729,
    stealth: 224737,
    imperial: 350377,
    industrial: 479909,
    astral: 611953,
  };
  const rand = seededRand(seedMap[kind]);

  if (aCtx && bCtx && rCtx && mCtx) {
    const ctxSet: CtxSet = { a: aCtx, b: bCtx, r: rCtx, m: mCtx };
    if (kind === 'stealth') paintStealth(ctxSet, size, rand);
    else if (kind === 'imperial') paintImperial(ctxSet, size, rand);
    else if (kind === 'industrial') paintIndustrial(ctxSet, size, rand);
    else if (kind === 'astral') paintAstral(ctxSet, size, rand);
    else paintMilitary(ctxSet, size, rand);
  }

  const repeat = kind === 'astral' ? 1.5 : 2.25;
  const pack: ShipPBRTexturePack = {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), repeat, true, isSoftwareGl),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), repeat, false, isSoftwareGl),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), repeat, false, isSoftwareGl),
    metalnessMap: configureTexture(new THREE.CanvasTexture(metalCanvas), repeat, false, isSoftwareGl),
  };
  textureCache.set(cacheKey, pack);
  return pack;
}

/**
 * Disposes all lazily generated procedural ship design textures.
 */
export function disposeShipDesignTextureCache(): void {
  textureCache.forEach((pack) => {
    pack.map.dispose();
    pack.bumpMap.dispose();
    pack.roughnessMap.dispose();
    pack.metalnessMap.dispose();
  });
  textureCache.clear();
}
