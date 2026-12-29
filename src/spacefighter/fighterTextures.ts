import * as THREE from 'three';

export interface FighterPBRTextures {
  hullAlbedoMap: THREE.CanvasTexture;
  hullNormalMap: THREE.CanvasTexture;
  hullRoughnessMap: THREE.CanvasTexture;
  hullMetalnessMap: THREE.CanvasTexture;
  carbonAlbedoMap: THREE.CanvasTexture;
  carbonRoughnessMap: THREE.CanvasTexture;
  flareStarTex: THREE.CanvasTexture;
  flareRingTex: THREE.CanvasTexture;
  allTextures: THREE.Texture[];
}

export function createFighterPBRTextures(renderer: THREE.WebGLRenderer): FighterPBRTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. Ultra-Crisp Brushed Titanium Armor Atlas (1024x1024 SRGB): Sub-panels, AO seams, micro-rivets, cooling slats & hatches
  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  // Base mid-dark titanium tone (balanced so ACES + Bloom never washes out hull geometry)
  aCtx.fillStyle = '#475569';
  aCtx.fillRect(0, 0, size, size);

  // Micro brushed alloy directional grain (horizontal + subtle cross-brushed micro streaks)
  for (let y = 0; y < size; y += 2) {
    const shade = 60 + ((y * 23) % 24);
    aCtx.fillStyle = `rgba(${shade + 10}, ${shade + 16}, ${shade + 26}, 0.30)`;
    aCtx.fillRect(0, y, size, 1);
  }

  // Alternating titanium alloy plate variations (adds clear 3D mechanical paneling at close-up zoom)
  const panelCoords: Array<[number, number, number, number, string]> = [
    [10, 10, 236, 236, 'rgba(148, 163, 184, 0.24)'],
    [266, 10, 236, 492, 'rgba(30, 41, 59, 0.36)'],
    [522, 10, 492, 236, 'rgba(100, 116, 139, 0.26)'],
    [10, 266, 236, 236, 'rgba(15, 23, 42, 0.38)'],
    [522, 266, 236, 236, 'rgba(148, 163, 184, 0.22)'],
    [778, 266, 236, 236, 'rgba(30, 41, 59, 0.34)'],
    [10, 522, 492, 236, 'rgba(100, 116, 139, 0.22)'],
    [522, 522, 236, 492, 'rgba(15, 23, 42, 0.36)'],
    [778, 522, 236, 236, 'rgba(148, 163, 184, 0.24)'],
    [10, 778, 236, 236, 'rgba(30, 41, 59, 0.32)'],
    [266, 778, 236, 236, 'rgba(148, 163, 184, 0.24)'],
    [778, 778, 236, 236, 'rgba(51, 65, 85, 0.30)'],
  ];
  for (const [px, py, pw, ph, fill] of panelCoords) {
    aCtx.fillStyle = fill;
    aCtx.fillRect(px, py, pw, ph);
  }

  // Deep AO recessed primary panel seams
  const panels = [0, 256, 512, 768, 1024];
  const subPanels = [128, 384, 640, 896];
  aCtx.strokeStyle = 'rgba(6, 10, 18, 0.94)';
  aCtx.lineWidth = 6;
  for (const p of panels) {
    aCtx.beginPath();
    aCtx.moveTo(p, 0);
    aCtx.lineTo(p, size);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, p);
    aCtx.lineTo(size, p);
    aCtx.stroke();
  }

  // Fine secondary sub-panel seams
  aCtx.strokeStyle = 'rgba(10, 16, 28, 0.72)';
  aCtx.lineWidth = 2.5;
  for (const sp of subPanels) {
    aCtx.beginPath();
    aCtx.moveTo(sp, 0);
    aCtx.lineTo(sp, size);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, sp);
    aCtx.lineTo(size, sp);
    aCtx.stroke();
  }

  // Sub-panel chamfer highlights, perimeter micro-rivets, and maintenance access hatches
  aCtx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
  aCtx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const bx = i * 128;
      const by = j * 128;
      aCtx.strokeRect(bx + 6, by + 6, 116, 116);

      // Corner & mid-edge micro-rivets
      aCtx.fillStyle = 'rgba(226, 232, 240, 0.44)';
      aCtx.fillRect(bx + 11, by + 11, 3, 3);
      aCtx.fillRect(bx + 114, by + 11, 3, 3);
      aCtx.fillRect(bx + 11, by + 114, 3, 3);
      aCtx.fillRect(bx + 114, by + 114, 3, 3);
      aCtx.fillRect(bx + 62, by + 11, 2, 2);
      aCtx.fillRect(bx + 62, by + 115, 2, 2);

      // Recessed maintenance hatches on alternating plates
      if ((i + j) % 3 === 1) {
        aCtx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        aCtx.fillRect(bx + 32, by + 34, 64, 58);
        aCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        aCtx.strokeRect(bx + 32, by + 34, 64, 58);
        aCtx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
      }
    }
  }

  // Dense twin heat-sink radiator louver strips + cyan & amber technical stencils
  aCtx.fillStyle = 'rgba(8, 13, 22, 0.94)';
  for (let s = 0; s < 14; s++) {
    aCtx.fillRect(538 + s * 15, 36, 8, 72);
    aCtx.fillRect(36 + s * 15, 816, 8, 66);
    aCtx.fillRect(548 + s * 14, 560, 7, 54);
  }
  aCtx.fillStyle = 'rgba(14, 165, 233, 0.52)';
  aCtx.fillRect(288, 484, 152, 6);
  aCtx.fillRect(560, 742, 162, 6);
  aCtx.fillStyle = 'rgba(249, 115, 22, 0.62)';
  aCtx.fillRect(42, 484, 48, 6);
  aCtx.fillRect(816, 742, 42, 6);

  const hullAlbedoMap = new THREE.CanvasTexture(albedoCanvas);
  hullAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  hullAlbedoMap.wrapS = THREE.RepeatWrapping;
  hullAlbedoMap.wrapT = THREE.RepeatWrapping;
  hullAlbedoMap.generateMipmaps = true;
  hullAlbedoMap.minFilter = THREE.LinearMipmapLinearFilter;
  hullAlbedoMap.magFilter = THREE.LinearFilter;
  hullAlbedoMap.anisotropy = maxAniso;

  // 2. Linear Roughness & Metalness Maps (high contrast between brushed titanium plates & matte seams)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(82, 82, 82)'; // ~0.32 crisp satin alloy
  rCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const v = 68 + ((y * 19) % 40);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(0, y, size, 1);
  }
  for (const [px, py, pw, ph] of panelCoords) {
    rCtx.fillStyle = (px + py) % 512 === 20 ? 'rgb(62, 62, 62)' : 'rgb(118, 118, 118)';
    rCtx.fillRect(px, py, pw, ph);
  }
  rCtx.strokeStyle = 'rgb(218, 218, 218)'; // Matte recessed seams
  rCtx.lineWidth = 6;
  for (const p of panels) {
    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }
  rCtx.strokeStyle = 'rgb(176, 176, 176)';
  rCtx.lineWidth = 2.5;
  for (const sp of subPanels) {
    rCtx.beginPath();
    rCtx.moveTo(sp, 0);
    rCtx.lineTo(sp, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, sp);
    rCtx.lineTo(size, sp);
    rCtx.stroke();
  }
  const hullRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  hullRoughnessMap.wrapS = THREE.RepeatWrapping;
  hullRoughnessMap.wrapT = THREE.RepeatWrapping;
  hullRoughnessMap.generateMipmaps = true;
  hullRoughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  hullRoughnessMap.magFilter = THREE.LinearFilter;
  hullRoughnessMap.anisotropy = maxAniso;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle = 'rgb(232, 232, 232)'; // ~0.91 metallic alloy
  mCtx.fillRect(0, 0, size, size);
  mCtx.strokeStyle = 'rgb(65, 65, 65)'; // Non-metallic grime/gasket seams
  mCtx.lineWidth = 7;
  for (const p of panels) {
    mCtx.beginPath();
    mCtx.moveTo(p, 0);
    mCtx.lineTo(p, size);
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(0, p);
    mCtx.lineTo(size, p);
    mCtx.stroke();
  }
  mCtx.strokeStyle = 'rgb(115, 115, 115)';
  mCtx.lineWidth = 3;
  for (const sp of subPanels) {
    mCtx.beginPath();
    mCtx.moveTo(sp, 0);
    mCtx.lineTo(sp, size);
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(0, sp);
    mCtx.lineTo(size, sp);
    mCtx.stroke();
  }
  const hullMetalnessMap = new THREE.CanvasTexture(metalCanvas);
  hullMetalnessMap.wrapS = THREE.RepeatWrapping;
  hullMetalnessMap.wrapT = THREE.RepeatWrapping;
  hullMetalnessMap.generateMipmaps = true;
  hullMetalnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  hullMetalnessMap.magFilter = THREE.LinearFilter;
  hullMetalnessMap.anisotropy = maxAniso;

  // 3. Linear Tangent-Space Normal Map for sharp beveled armor grooves, hatches, rivets + radiator louvers
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, size, size);
  for (const p of panels) {
    nCtx.fillStyle = 'rgb(52, 128, 234)';
    nCtx.fillRect(Math.max(0, p - 4), 0, 4, size);
    nCtx.fillStyle = 'rgb(204, 128, 234)';
    nCtx.fillRect(Math.min(size - 4, p), 0, 4, size);
    nCtx.fillStyle = 'rgb(128, 52, 234)';
    nCtx.fillRect(0, Math.max(0, p - 4), size, 4);
    nCtx.fillStyle = 'rgb(128, 204, 234)';
    nCtx.fillRect(0, Math.min(size - 4, p), size, 4);
  }
  for (const sp of subPanels) {
    nCtx.fillStyle = 'rgb(76, 128, 240)';
    nCtx.fillRect(sp - 2, 0, 2, size);
    nCtx.fillStyle = 'rgb(180, 128, 240)';
    nCtx.fillRect(sp, 0, 2, size);
    nCtx.fillStyle = 'rgb(128, 76, 240)';
    nCtx.fillRect(0, sp - 2, size, 2);
    nCtx.fillStyle = 'rgb(128, 180, 240)';
    nCtx.fillRect(0, sp, size, 2);
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const bx = i * 128;
      const by = j * 128;
      // Micro-rivet relief dots
      nCtx.fillStyle = 'rgb(128, 168, 242)';
      nCtx.fillRect(bx + 11, by + 11, 3, 2);
      nCtx.fillRect(bx + 114, by + 11, 3, 2);
      nCtx.fillRect(bx + 11, by + 114, 3, 2);
      nCtx.fillRect(bx + 114, by + 114, 3, 2);
      if ((i + j) % 3 === 1) {
        nCtx.strokeStyle = 'rgb(182, 128, 238)';
        nCtx.lineWidth = 2;
        nCtx.strokeRect(bx + 32, by + 34, 64, 58);
      }
    }
  }
  // Louver bevels in normal map
  for (let s = 0; s < 14; s++) {
    nCtx.fillStyle = 'rgb(64, 128, 234)';
    nCtx.fillRect(538 + s * 15, 36, 3, 72);
    nCtx.fillStyle = 'rgb(192, 128, 234)';
    nCtx.fillRect(543 + s * 15, 36, 3, 72);
    nCtx.fillStyle = 'rgb(64, 128, 234)';
    nCtx.fillRect(36 + s * 15, 816, 3, 66);
    nCtx.fillStyle = 'rgb(192, 128, 234)';
    nCtx.fillRect(41 + s * 15, 816, 3, 66);
  }
  const hullNormalMap = new THREE.CanvasTexture(normCanvas);
  hullNormalMap.wrapS = THREE.RepeatWrapping;
  hullNormalMap.wrapT = THREE.RepeatWrapping;
  hullNormalMap.generateMipmaps = true;
  hullNormalMap.minFilter = THREE.LinearMipmapLinearFilter;
  hullNormalMap.magFilter = THREE.LinearFilter;
  hullNormalMap.anisotropy = maxAniso;

  // 4. High-Density Woven Carbon Composite Texture (512x512 Albedo + Roughness)
  const cSize = 512;
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = cSize;
  carbonCanvas.height = cSize;
  const cCtx = carbonCanvas.getContext('2d')!;
  cCtx.fillStyle = '#090d14';
  cCtx.fillRect(0, 0, cSize, cSize);
  const cell = 8;
  for (let y = 0; y < cSize; y += cell) {
    for (let x = 0; x < cSize; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      cCtx.fillStyle = diag ? '#1d2638' : '#0c111b';
      cCtx.fillRect(x, y, cell - 1, cell - 1);
      cCtx.fillStyle = diag ? 'rgba(148,163,184,0.22)' : 'rgba(56,189,248,0.08)';
      cCtx.fillRect(x + 1, y + 1, cell - 4, 2);
    }
  }
  const carbonAlbedoMap = new THREE.CanvasTexture(carbonCanvas);
  carbonAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  carbonAlbedoMap.wrapS = THREE.RepeatWrapping;
  carbonAlbedoMap.wrapT = THREE.RepeatWrapping;
  carbonAlbedoMap.repeat.set(5, 5);
  carbonAlbedoMap.generateMipmaps = true;
  carbonAlbedoMap.minFilter = THREE.LinearMipmapLinearFilter;
  carbonAlbedoMap.magFilter = THREE.LinearFilter;
  carbonAlbedoMap.anisotropy = maxAniso;

  const carbonRoughCanvas = document.createElement('canvas');
  carbonRoughCanvas.width = cSize;
  carbonRoughCanvas.height = cSize;
  const crCtx = carbonRoughCanvas.getContext('2d')!;
  crCtx.fillStyle = 'rgb(122, 122, 122)';
  crCtx.fillRect(0, 0, cSize, cSize);
  for (let y = 0; y < cSize; y += cell) {
    for (let x = 0; x < cSize; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      crCtx.fillStyle = diag ? 'rgb(74, 74, 74)' : 'rgb(154, 154, 154)';
      crCtx.fillRect(x, y, cell - 1, cell - 1);
    }
  }
  const carbonRoughnessMap = new THREE.CanvasTexture(carbonRoughCanvas);
  carbonRoughnessMap.wrapS = THREE.RepeatWrapping;
  carbonRoughnessMap.wrapT = THREE.RepeatWrapping;
  carbonRoughnessMap.repeat.set(5, 5);
  carbonRoughnessMap.generateMipmaps = true;
  carbonRoughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  carbonRoughnessMap.magFilter = THREE.LinearFilter;
  carbonRoughnessMap.anisotropy = maxAniso;

  // 5. Procedural Ultra-Smooth Optical Corona + Feathered Anamorphic Flare Textures
  const fSize = 256;
  const starCanvas = document.createElement('canvas');
  starCanvas.width = fSize;
  starCanvas.height = fSize;
  const sCtx = starCanvas.getContext('2d')!;
  const half = fSize / 2;

  const radial = sCtx.createRadialGradient(half, half, 0, half, half, half * 0.96);
  radial.addColorStop(0.0, 'rgba(255, 252, 245, 0.72)');
  radial.addColorStop(0.12, 'rgba(254, 240, 200, 0.44)');
  radial.addColorStop(0.28, 'rgba(253, 214, 150, 0.21)');
  radial.addColorStop(0.48, 'rgba(224, 196, 168, 0.085)');
  radial.addColorStop(0.7, 'rgba(186, 212, 244, 0.025)');
  radial.addColorStop(0.88, 'rgba(148, 196, 240, 0.006)');
  radial.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = radial;
  sCtx.fillRect(0, 0, fSize, fSize);

  // Soft feathered horizontal anamorphic optical streak (zero rectangular edges)
  sCtx.save();
  sCtx.translate(half, half);
  sCtx.scale(1.0, 0.085);
  const anamorphicGrad = sCtx.createRadialGradient(0, 0, 0, 0, 0, half * 0.94);
  anamorphicGrad.addColorStop(0.0, 'rgba(255, 248, 232, 0.34)');
  anamorphicGrad.addColorStop(0.25, 'rgba(224, 238, 255, 0.16)');
  anamorphicGrad.addColorStop(0.6, 'rgba(186, 224, 252, 0.045)');
  anamorphicGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = anamorphicGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.restore();

  const flareStarTex = new THREE.CanvasTexture(starCanvas);
  flareStarTex.colorSpace = THREE.SRGBColorSpace;

  // Seamless Gaussian atmospheric corona (replaces hard circular blue edge ring)
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = fSize;
  ringCanvas.height = fSize;
  const rgCtx = ringCanvas.getContext('2d')!;
  const ringGrad = rgCtx.createRadialGradient(half, half, 0, half, half, half * 0.96);
  ringGrad.addColorStop(0.0, 'rgba(230, 245, 255, 0.18)');
  ringGrad.addColorStop(0.18, 'rgba(196, 230, 255, 0.15)');
  ringGrad.addColorStop(0.36, 'rgba(147, 210, 254, 0.105)');
  ringGrad.addColorStop(0.54, 'rgba(125, 198, 248, 0.058)');
  ringGrad.addColorStop(0.72, 'rgba(125, 180, 242, 0.022)');
  ringGrad.addColorStop(0.86, 'rgba(108, 158, 228, 0.006)');
  ringGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  rgCtx.fillStyle = ringGrad;
  rgCtx.fillRect(0, 0, fSize, fSize);
  const flareRingTex = new THREE.CanvasTexture(ringCanvas);
  flareRingTex.colorSpace = THREE.SRGBColorSpace;

  return {
    hullAlbedoMap,
    hullNormalMap,
    hullRoughnessMap,
    hullMetalnessMap,
    carbonAlbedoMap,
    carbonRoughnessMap,
    flareStarTex,
    flareRingTex,
    allTextures: [
      hullAlbedoMap,
      hullNormalMap,
      hullRoughnessMap,
      hullMetalnessMap,
      carbonAlbedoMap,
      carbonRoughnessMap,
      flareStarTex,
      flareRingTex,
    ],
  };
}
