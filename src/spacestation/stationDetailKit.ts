import * as THREE from 'three';
import type { StationTurretType } from './stationTypes';

export interface StationDetailTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates crisp procedural aerospace plating textures (albedo detail overlay,
 * panel-seam bump map, and roughness contrast map) so Space Station blocks
 * read like richly fabricated orbital megastructures instead of smooth primitives.
 */
export function createStationDetailTextures(isSoftwareGl: boolean): StationDetailTextures {
  const size = isSoftwareGl ? 256 : 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // Base neutral light-gray albedo (multiplies cleanly with finish hullHex/armorHex)
  actx.fillStyle = '#d7dfe9';
  actx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#8d8d8d';
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#6c6c6c';
  rctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random helper
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const pxScale = size / 512;

  // Multi-scale armor plate grid with varied tonal shade, bevels, welded edge AO & surface roughness
  const majorCells = 4;
  const cell = size / majorCells;
  for (let gx = 0; gx < majorCells; gx++) {
    for (let gy = 0; gy < majorCells; gy++) {
      const px = gx * cell;
      const py = gy * cell;
      const shade = 198 + Math.floor(rand() * 44);
      const rVal = 74 + Math.floor(rand() * 88);
      const bVal = 128 + Math.floor(rand() * 46);

      actx.fillStyle = `rgb(${shade},${shade + 3},${Math.min(255, shade + 9)})`;
      actx.fillRect(px + 2, py + 2, cell - 4, cell - 4);

      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);

      rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);

      // Subtle inner ambient-occlusion grime frame inside major plate seam
      actx.strokeStyle = 'rgba(28, 36, 48, 0.24)';
      actx.lineWidth = Math.max(3, 6 * pxScale);
      actx.strokeRect(px + 4, py + 4, cell - 8, cell - 8);

      // Sub-panels (2-level subdivision for crisp megastructure scale)
      const splitH = rand() > 0.45;
      const splitFrac = 0.34 + rand() * 0.32;
      const sx = splitH ? px + 2 : px + Math.floor(cell * splitFrac);
      const sy = splitH ? py + Math.floor(cell * splitFrac) : py + 2;
      const sw = splitH ? cell - 4 : Math.max(8, cell - Math.floor(cell * splitFrac) - 2);
      const sh = splitH ? Math.max(8, cell - Math.floor(cell * splitFrac) - 2) : cell - 4;
      const subShade = Math.max(148, Math.min(246, shade + (rand() > 0.5 ? -20 : 16)));
      const subR = Math.max(52, Math.min(206, rVal + (rand() > 0.5 ? 32 : -26)));
      const subB = Math.max(96, Math.min(208, bVal + (rand() > 0.5 ? 18 : -16)));

      actx.fillStyle = `rgb(${subShade},${subShade + 2},${Math.min(255, subShade + 7)})`;
      actx.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);
      bctx.fillStyle = `rgb(${subB},${subB},${subB})`;
      bctx.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);
      rctx.fillStyle = `rgb(${subR},${subR},${subR})`;
      rctx.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);

      // Micro tertiary plate seam inside the opposite quadrant
      if (rand() > 0.25) {
        const mx0 = splitH ? px + Math.floor(cell * (0.28 + rand() * 0.44)) : px + 3;
        const my0 = splitH ? py + 3 : py + Math.floor(cell * (0.28 + rand() * 0.44));
        const mw0 = splitH ? 1 : Math.max(8, Math.floor(cell * splitFrac) - 4);
        const mh0 = splitH ? Math.max(8, Math.floor(cell * splitFrac) - 4) : 1;
        actx.fillStyle = 'rgba(42, 52, 68, 0.48)';
        actx.fillRect(mx0, my0, mw0, mh0);
        bctx.fillStyle = '#363636';
        bctx.fillRect(mx0, my0, mw0 + 1, mh0 + 1);
      }

      // Corner chamfered gusset notches
      const gSize = Math.max(4, Math.floor(cell * 0.085));
      actx.fillStyle = 'rgba(44, 54, 70, 0.42)';
      bctx.fillStyle = '#2d2d2d';
      for (const [cx, cy, dx, dy] of [
        [px + 2, py + 2, 1, 1],
        [px + cell - 2, py + 2, -1, 1],
        [px + 2, py + cell - 2, 1, -1],
        [px + cell - 2, py + cell - 2, -1, -1],
      ]) {
        actx.beginPath();
        actx.moveTo(cx, cy);
        actx.lineTo(cx + dx * gSize, cy);
        actx.lineTo(cx, cy + dy * gSize);
        actx.closePath();
        actx.fill();
        bctx.beginPath();
        bctx.moveTo(cx, cy);
        bctx.lineTo(cx + dx * gSize, cy);
        bctx.lineTo(cx, cy + dy * gSize);
        bctx.closePath();
        bctx.fill();
      }

      // Dark recessed major seam grooves
      actx.strokeStyle = 'rgba(34, 44, 58, 0.8)';
      actx.lineWidth = Math.max(1.6, 2.2 * pxScale);
      actx.strokeRect(px + 1, py + 1, cell - 2, cell - 2);

      bctx.strokeStyle = '#141414';
      bctx.lineWidth = Math.max(2, 3.0 * pxScale);
      bctx.strokeRect(px + 1, py + 1, cell - 2, cell - 2);

      rctx.strokeStyle = '#d4d4d4';
      rctx.lineWidth = Math.max(2, 2.8 * pxScale);
      rctx.strokeRect(px + 1, py + 1, cell - 2, cell - 2);

      // Specular bevel highlight along top/left edges & shadow bottom/right
      actx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      actx.lineWidth = Math.max(1, 1.3 * pxScale);
      actx.beginPath();
      actx.moveTo(px + 3, py + cell - 4);
      actx.lineTo(px + 3, py + 3);
      actx.lineTo(px + cell - 4, py + 3);
      actx.stroke();

      actx.strokeStyle = 'rgba(20, 26, 36, 0.28)';
      actx.beginPath();
      actx.moveTo(px + cell - 3, py + 4);
      actx.lineTo(px + cell - 3, py + cell - 3);
      actx.lineTo(px + 4, py + cell - 3);
      actx.stroke();

      // Perimeter rivet bolt rows along horizontal edges + corners
      const inset = Math.max(7, Math.floor(cell * 0.1));
      const dotR = Math.max(1.1, 1.8 * pxScale);
      const rivetCount = 5;
      for (let ri = 0; ri < rivetCount; ri++) {
        const f = ri / (rivetCount - 1);
        const rx = px + inset + f * (cell - inset * 2);
        for (const ry of [py + inset, py + cell - inset]) {
          actx.fillStyle = 'rgba(46, 56, 72, 0.65)';
          actx.beginPath();
          actx.arc(rx, ry, dotR, 0, Math.PI * 2);
          actx.fill();

          bctx.fillStyle = '#efefef';
          bctx.beginPath();
          bctx.arc(rx, ry, dotR, 0, Math.PI * 2);
          bctx.fill();
        }
      }

      // Armored inspection hatch with recessed border & double hinges
      if (rand() > 0.5) {
        const hx = px + Math.floor(cell * (0.14 + rand() * 0.12));
        const hy = py + Math.floor(cell * 0.18);
        const hw = Math.floor(cell * 0.26);
        const hh = Math.floor(cell * 0.22);
        actx.fillStyle = 'rgba(130, 144, 164, 0.52)';
        actx.fillRect(hx, hy, hw, hh);
        actx.strokeStyle = 'rgba(32, 42, 56, 0.72)';
        actx.lineWidth = Math.max(1, 1.4 * pxScale);
        actx.strokeRect(hx, hy, hw, hh);
        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(hx + 2, hy + 2, hw - 4, hh - 4);
        bctx.strokeStyle = '#181818';
        bctx.lineWidth = Math.max(1.5, 2.0 * pxScale);
        bctx.strokeRect(hx, hy, hw, hh);
        rctx.fillStyle = '#525252';
        rctx.fillRect(hx, hy, hw, hh);
        // Tiny hinges
        actx.fillStyle = '#334155';
        actx.fillRect(hx - 1, hy + hh * 0.22, Math.max(3, 5 * pxScale), Math.max(2, 4 * pxScale));
        actx.fillRect(hx - 1, hy + hh * 0.68, Math.max(3, 5 * pxScale), Math.max(2, 4 * pxScale));
      }

      // Louvered heat-sink cooling vents
      if (rand() > 0.42) {
        const vx = px + Math.floor(cell * 0.16);
        const vy = py + Math.floor(cell * 0.62);
        const vw = Math.floor(cell * 0.36);
        const vh = Math.floor(cell * 0.21);
        actx.fillStyle = '#3f4a5c';
        actx.fillRect(vx, vy, vw, vh);
        bctx.fillStyle = '#1b1b1b';
        bctx.fillRect(vx, vy, vw, vh);
        rctx.fillStyle = '#dcdcdc';
        rctx.fillRect(vx, vy, vw, vh);
        const slots = 5;
        for (let s = 0; s < slots; s++) {
          const sy2 = vy + ((s + 0.5) * vh) / slots;
          actx.fillStyle = '#9aa6b8';
          actx.fillRect(vx + 2, sy2 - 1, vw - 4, Math.max(1.2, vh / 13));
          bctx.fillStyle = '#d4d4d4';
          bctx.fillRect(vx + 2, sy2 - 1, vw - 4, Math.max(1.2, vh / 13));
        }
        actx.strokeStyle = 'rgba(20, 26, 36, 0.72)';
        actx.lineWidth = Math.max(1, 1.3 * pxScale);
        actx.strokeRect(vx, vy, vw, vh);
      }

      // Industrial service markings, micro-barcode & warm safety caution stripe
      if (rand() > 0.55) {
        const mx = px + Math.floor(cell * 0.56);
        const my = py + Math.floor(cell * 0.22);
        actx.fillStyle = 'rgba(218, 158, 56, 0.62)';
        actx.fillRect(mx, my, Math.floor(cell * 0.26), Math.max(2, 4.2 * pxScale));
        actx.fillStyle = 'rgba(28, 36, 48, 0.5)';
        for (let k = 0; k < 4; k++) {
          actx.fillRect(
            mx + k * Math.max(4, 7 * pxScale),
            my + Math.max(4, 7 * pxScale),
            Math.max(2, (2 + (k % 2) * 2) * pxScale),
            Math.max(1.5, 2.8 * pxScale),
          );
        }
      }

      // Occasional micro structural conduit ridge across sub-panel
      if (rand() > 0.5) {
        const ry0 = py + Math.floor(cell * (0.48 + rand() * 0.08));
        actx.fillStyle = 'rgba(100, 114, 134, 0.35)';
        actx.fillRect(px + Math.floor(cell * 0.55), ry0, Math.floor(cell * 0.38), Math.max(2, 4 * pxScale));
        bctx.fillStyle = '#cfcfcf';
        bctx.fillRect(px + Math.floor(cell * 0.55), ry0, Math.floor(cell * 0.38), Math.max(2, 4 * pxScale));
        rctx.fillStyle = '#4a4a4a';
        rctx.fillRect(px + Math.floor(cell * 0.55), ry0, Math.floor(cell * 0.38), Math.max(2, 4 * pxScale));
      }

      // Bolted flange mounting strip along vertical seam for heavy bulkhead logic
      if (rand() > 0.38) {
        const fx = px + Math.floor(cell * 0.035);
        const fw = Math.max(4, Math.floor(cell * 0.048));
        actx.fillStyle = 'rgba(92, 106, 126, 0.44)';
        actx.fillRect(fx, py + inset, fw, cell - inset * 2);
        bctx.fillStyle = '#c4c4c4';
        bctx.fillRect(fx, py + inset, fw, cell - inset * 2);
        const bRows = 4;
        for (let bi = 0; bi < bRows; bi++) {
          const by = py + inset + ((bi + 0.5) * (cell - inset * 2)) / bRows;
          actx.fillStyle = 'rgba(28, 36, 48, 0.72)';
          actx.fillRect(fx + 1, by - 1, Math.max(1.5, fw - 2), Math.max(1.5, 2.2 * pxScale));
          bctx.fillStyle = '#f5f5f5';
          bctx.fillRect(fx + 1, by - 1, Math.max(1.5, fw - 2), Math.max(1.5, 2.2 * pxScale));
        }
      }

      // Diagonal armor reinforcement stiffening rib pad on alternate cells
      if ((gx + gy) % 2 === 0 && rand() > 0.32) {
        const rx0 = px + Math.floor(cell * 0.58);
        const ry0 = py + Math.floor(cell * 0.62);
        const rw = Math.floor(cell * 0.28);
        const rh = Math.floor(cell * 0.22);
        actx.fillStyle = 'rgba(54, 66, 84, 0.32)';
        actx.fillRect(rx0, ry0, rw, rh);
        rctx.fillStyle = '#a8a8a8';
        rctx.fillRect(rx0, ry0, rw, rh);
        actx.strokeStyle = 'rgba(220, 232, 248, 0.25)';
        actx.lineWidth = Math.max(1, 1.2 * pxScale);
        bctx.strokeStyle = '#bcbcbc';
        bctx.lineWidth = Math.max(1, 1.4 * pxScale);
        for (let d = 0; d < 4; d++) {
          const ox = rx0 + (d / 3) * (rw * 0.62);
          actx.beginPath();
          actx.moveTo(ox, ry0 + rh - 2);
          actx.lineTo(ox + rw * 0.35, ry0 + 2);
          actx.stroke();
          bctx.beginPath();
          bctx.moveTo(ox, ry0 + rh - 2);
          bctx.lineTo(ox + rw * 0.35, ry0 + 2);
          bctx.stroke();
        }
        actx.strokeStyle = 'rgba(22, 30, 42, 0.68)';
        actx.strokeRect(rx0, ry0, rw, rh);
      }

      // Recessed coolant manifold junction socket (twin micro-ports)
      if (rand() > 0.58) {
        const cx0 = px + Math.floor(cell * 0.44);
        const cy0 = py + Math.floor(cell * 0.86);
        const pr = Math.max(2, 3.2 * pxScale);
        for (const dx of [-pr * 1.45, pr * 1.45]) {
          actx.fillStyle = '#283244';
          actx.beginPath();
          actx.arc(cx0 + dx, cy0, pr, 0, Math.PI * 2);
          actx.fill();
          actx.strokeStyle = 'rgba(175, 192, 214, 0.55)';
          actx.lineWidth = Math.max(1, 1.1 * pxScale);
          actx.stroke();
          bctx.fillStyle = '#202020';
          bctx.beginPath();
          bctx.arc(cx0 + dx, cy0, pr, 0, Math.PI * 2);
          bctx.fill();
        }
      }

      // Sub-panel seam line
      actx.strokeStyle = 'rgba(42, 54, 72, 0.52)';
      actx.lineWidth = Math.max(1, 1.3 * pxScale);
      actx.strokeRect(sx, sy, sw, sh);
      bctx.strokeStyle = '#323232';
      bctx.lineWidth = Math.max(1.2, 1.8 * pxScale);
      bctx.strokeRect(sx, sy, sw, sh);
    }
  }

  // Fine brushed-metal directional streaks & faint micro-speckle wear
  actx.strokeStyle = 'rgba(255,255,255,0.065)';
  actx.lineWidth = 1;
  for (let i = 0; i < 96; i++) {
    const yy = rand() * size;
    actx.beginPath();
    actx.moveTo(0, yy);
    actx.lineTo(size, yy);
    actx.stroke();
  }
  actx.strokeStyle = 'rgba(25,32,44,0.05)';
  for (let i = 0; i < 48; i++) {
    const xx = rand() * size;
    actx.beginPath();
    actx.moveTo(xx, 0);
    actx.lineTo(xx, size);
    actx.stroke();
  }

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = isSoftwareGl ? 2 : 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const albedoMap = configureTex(albedoCanvas, true);
  const bumpMap = configureTex(bumpCanvas, false);
  const roughnessMap = configureTex(roughCanvas, false);

  return {
    albedoMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      albedoMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

const _dirTmp = new THREE.Vector3();
const _midTmp = new THREE.Vector3();
const _upTmp = new THREE.Vector3(0, 1, 0);
const _unitZ = new THREE.Vector3(0, 0, 1);
const _quatTmp = new THREE.Quaternion();

/**
 * Adds a heavy multi-part structural girder strut connecting `from` to `to`
 * with flanged socket collars at both endpoints, side stiffening rails, and an
 * optional recessed energy conduit line.
 */
export function addStructuralStrut(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  thickness: number,
  frameMat: THREE.Material,
  trimMat: THREE.Material,
  boxGeo: THREE.BufferGeometry,
  glowMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  _dirTmp.copy(to).sub(from);
  const len = _dirTmp.length();
  if (len < 0.05) return grp;
  _midTmp.copy(from).add(to).multiplyScalar(0.5);
  grp.position.copy(_midTmp);
  _dirTmp.divideScalar(len);
  _quatTmp.setFromUnitVectors(_unitZ, _dirTmp);
  grp.quaternion.copy(_quatTmp);

  // Primary structural spine
  const spine = new THREE.Mesh(boxGeo, frameMat);
  spine.scale.set(thickness * 0.72, thickness * 0.72, len);
  grp.add(spine);

  // Dual lateral stiffening flanges (creates an engineered I-beam silhouette)
  for (const sy of [-1, 1]) {
    const flange = new THREE.Mesh(boxGeo, trimMat);
    flange.scale.set(thickness * 1.18, thickness * 0.16, len * 0.94);
    flange.position.set(0, sy * thickness * 0.42, 0);
    grp.add(flange);
  }

  // End mounting collar sockets bolted flush at both endpoints
  for (const ez of [-1, 1]) {
    const socket = new THREE.Mesh(boxGeo, trimMat);
    socket.scale.set(thickness * 1.48, thickness * 1.48, Math.min(0.42, len * 0.18));
    socket.position.set(0, 0, ez * (len * 0.5 - Math.min(0.21, len * 0.09)));
    grp.add(socket);
  }

  // Mid-span gusset collar ribs
  const ribCount = len > 4.2 ? 3 : len > 2.2 ? 2 : 1;
  for (let i = 0; i < ribCount; i++) {
    const frac = (i + 1) / (ribCount + 1) - 0.5;
    const rib = new THREE.Mesh(boxGeo, frameMat);
    rib.scale.set(thickness * 1.32, thickness * 1.32, Math.min(0.26, len * 0.08));
    rib.position.set(0, 0, frac * len);
    grp.add(rib);
  }

  if (glowMat) {
    const conduit = new THREE.Mesh(boxGeo, glowMat);
    conduit.scale.set(thickness * 0.16, thickness * 0.16, len * 0.88);
    conduit.position.set(0, thickness * 0.54, 0);
    grp.add(conduit);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a rounded cylindrical pressurized conduit pipe between two points with
 * clamped ring collars.
 */
export function addConduitPipe(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  pipeMat: THREE.Material,
  clampMat: THREE.Material,
  cylGeo: THREE.BufferGeometry,
): THREE.Group {
  const grp = new THREE.Group();
  _dirTmp.copy(to).sub(from);
  const len = _dirTmp.length();
  if (len < 0.05) return grp;
  _midTmp.copy(from).add(to).multiplyScalar(0.5);
  grp.position.copy(_midTmp);
  _dirTmp.divideScalar(len);
  _quatTmp.setFromUnitVectors(_upTmp, _dirTmp);
  grp.quaternion.copy(_quatTmp);

  const pipe = new THREE.Mesh(cylGeo, pipeMat);
  pipe.scale.set(radius, len, radius);
  grp.add(pipe);

  const clampOffsets = len > 3.2 ? [-0.36, 0, 0.36] : [-0.32, 0.32];
  for (const frac of clampOffsets) {
    const clamp = new THREE.Mesh(cylGeo, clampMat);
    clamp.scale.set(radius * 1.48, 0.16, radius * 1.48);
    clamp.position.y = frac * len;
    grp.add(clamp);
  }

  parent.add(grp);
  return grp;
}

export interface GroundedTurretMountOptions {
  structureRoot: THREE.Group;
  anchor: THREE.Group;
  yawPivot: THREE.Group;
  pitchPivot: THREE.Group;
  recoilGroup: THREE.Group;
  specType: StationTurretType;
  basePos: THREE.Vector3;
  isVentral: boolean;
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  trimMat: THREE.Material;
  frameMat: THREE.Material;
  darkBarrelMat: THREE.Material;
  statusMat: THREE.Material;
  boxGeo: THREE.BufferGeometry;
  hexGeo: THREE.BufferGeometry;
  octGeo: THREE.BufferGeometry;
  cyl12Geo: THREE.BufferGeometry;
  sphere12Geo: THREE.BufferGeometry;
}

/**
 * Grounds a Space Station turret solidly onto the hull with an engineered mounting
 * pylon, twin angled truss buttresses reaching inward to the core/ring structure,
 * bolted foundation collar, and multi-part armored turret housing + weapon details.
 * Returns the local muzzleZ distance.
 */
export function buildGroundedDetailedTurret(opts: GroundedTurretMountOptions): number {
  const {
    structureRoot,
    anchor,
    yawPivot,
    recoilGroup,
    specType,
    basePos,
    isVentral,
    hullMat,
    armorMat,
    trimMat,
    frameMat,
    darkBarrelMat,
    statusMat,
    boxGeo,
    hexGeo,
    octGeo,
    cyl12Geo,
    sphere12Geo,
  } = opts;

  const addB = (
    p: THREE.Object3D,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(boxGeo, m);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    p.add(mesh);
    return mesh;
  };
  const addC = (
    p: THREE.Object3D,
    geo: THREE.BufferGeometry,
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.set(r, h, r);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    p.add(mesh);
    return mesh;
  };

  // 1. Structural mounting pylon & twin diagonal truss struts anchoring turret straight into station hull!
  const ySign = isVentral ? -1 : 1;
  const rHoriz = Math.hypot(basePos.x, basePos.z);
  const radX = rHoriz > 0.01 ? basePos.x / rHoriz : 1;
  const radZ = rHoriz > 0.01 ? basePos.z / rHoriz : 0;

  // Vertical armored deck column going straight down/up into the equatorial hull slab
  const deckTargetY = isVentral ? Math.min(basePos.y + 2.8, -0.2) : Math.max(basePos.y - 2.8, 0.2);
  const pylonStart = new THREE.Vector3(basePos.x, basePos.y + ySign * 0.08, basePos.z);
  const pylonEnd = new THREE.Vector3(basePos.x, deckTargetY, basePos.z);
  addStructuralStrut(structureRoot, pylonStart, pylonEnd, 0.72, frameMat, armorMat, boxGeo, undefined);

  // Inward radial buttress arm linking pedestal directly into the inner core/ring body
  const inwardR = Math.max(2.9, rHoriz - 4.4);
  const innerTarget = new THREE.Vector3(
    radX * inwardR,
    THREE.MathUtils.clamp(basePos.y * 0.25, -1.2, 1.2),
    radZ * inwardR,
  );
  const pedestalMid = new THREE.Vector3(basePos.x, basePos.y - ySign * 0.35, basePos.z);
  addStructuralStrut(structureRoot, pedestalMid, innerTarget, 0.56, frameMat, trimMat, boxGeo, statusMat);

  // Side diagonal sway braces anchored tangentially for a rock-solid bunker silhouette
  const tanX = -radZ;
  const tanZ = radX;
  for (const side of [-1, 1]) {
    const foot = new THREE.Vector3(
      basePos.x - radX * 1.15 + tanX * side * 1.35,
      basePos.y - ySign * 1.45,
      basePos.z - radZ * 1.15 + tanZ * side * 1.35,
    );
    const hip = new THREE.Vector3(
      basePos.x + tanX * side * 0.58,
      basePos.y - ySign * 0.05,
      basePos.z + tanZ * side * 0.58,
    );
    addConduitPipe(structureRoot, hip, foot, 0.14, trimMat, armorMat, cyl12Geo);
  }

  // 2. Stepped Armored Turret Pedestal Foundation + Bolted Collar + Swivel Ring
  addC(anchor, octGeo, 1.42, 0.42, 0, -0.08, 0, frameMat);
  addC(anchor, octGeo, 1.24, 0.46, 0, 0.2, 0, armorMat);
  addC(anchor, cyl12Geo, 1.06, 0.22, 0, 0.46, 0, trimMat);
  addC(anchor, cyl12Geo, 1.09, 0.08, 0, 0.56, 0, statusMat);

  // 6 armored base lug bolts wrapping around the pedestal skirt
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    addB(
      anchor,
      0.24,
      0.42,
      0.34,
      Math.cos(ba) * 1.28,
      0.08,
      Math.sin(ba) * 1.28,
      trimMat,
      0,
      -ba,
      0.22,
    );
  }

  // Low-profile armored trunnion cradle cheeks linking swivel deck into pitch pivot
  addB(yawPivot, 0.24, 0.56, 0.88, -0.68, 0.28, 0.02, armorMat);
  addB(yawPivot, 0.24, 0.56, 0.88, 0.68, 0.28, 0.02, armorMat);

  let muzzleZ = 2.0;

  if (specType === 'energy_pulse') {
    // Sleek twin-rail pulse turret with angled cheek armor, rear capacitor cell & targeting pod
    addB(yawPivot, 1.22, 0.52, 1.42, 0, 0.24, -0.06, hullMat);
    addB(yawPivot, 1.08, 0.24, 1.15, 0, 0.54, -0.18, armorMat);
    addB(yawPivot, 0.28, 0.38, 1.1, -0.72, 0.24, -0.05, trimMat, 0, 0, 0.25);
    addB(yawPivot, 0.28, 0.38, 1.1, 0.72, 0.24, -0.05, trimMat, 0, 0, -0.25);
    // Rear energy drum + side sensor mast
    addC(yawPivot, cyl12Geo, 0.28, 0.92, 0, 0.28, -0.82, frameMat, 0, 0, Math.PI / 2);
    addB(yawPivot, 0.22, 0.28, 0.42, 0.46, 0.64, -0.12, trimMat);
    addC(yawPivot, sphere12Geo, 0.1, 0.1, 0.46, 0.64, 0.1, statusMat);
    // Twin shrouded pulse barrels with cooling rings & muzzle brakes
    for (const ox of [-0.3, 0.3]) {
      addB(recoilGroup, 0.26, 0.26, 0.72, ox, 0.06, 0.48, armorMat);
      addB(recoilGroup, 0.17, 0.17, 1.68, ox, 0.06, 1.1, darkBarrelMat);
      addB(recoilGroup, 0.21, 0.08, 1.12, ox, 0.18, 0.98, statusMat);
      addC(recoilGroup, octGeo, 0.15, 0.16, ox, 0.06, 1.48, trimMat, Math.PI / 2);
      addC(recoilGroup, octGeo, 0.17, 0.22, ox, 0.06, 1.9, trimMat, Math.PI / 2);
    }
    muzzleZ = 2.04;
  } else if (specType === 'heavy_plasma') {
    // Dreadnought siege plasma battery with heavy sloped sponsons, recoil cylinders & halo emitter rings
    addB(yawPivot, 1.78, 0.84, 2.06, 0, 0.36, -0.14, armorMat);
    addB(yawPivot, 1.42, 0.34, 1.62, 0, 0.82, -0.24, hullMat);
    addB(yawPivot, 0.34, 0.74, 1.65, -0.96, 0.38, -0.04, trimMat, 0, 0, 0.18);
    addB(yawPivot, 0.34, 0.74, 1.65, 0.96, 0.38, -0.04, trimMat, 0, 0, -0.18);
    // Rear cooling fins & plasma manifold tank
    for (const rx of [-0.52, 0, 0.52]) {
      addC(yawPivot, cyl12Geo, 0.18, 0.58, rx, 0.42, -1.24, darkBarrelMat, Math.PI / 2);
    }
    addB(yawPivot, 0.92, 0.12, 0.46, 0, 0.84, -0.98, statusMat);
    // Massive ribbed plasma barrel with 3 containment coils & hydraulic recoil rams
    addC(recoilGroup, octGeo, 0.46, 0.95, 0, 0.08, 0.58, armorMat, Math.PI / 2);
    addC(recoilGroup, octGeo, 0.34, 2.55, 0, 0.08, 1.42, darkBarrelMat, Math.PI / 2);
    for (const ox of [-0.46, 0.46]) {
      addC(recoilGroup, cyl12Geo, 0.09, 1.25, ox, -0.12, 0.86, trimMat, Math.PI / 2);
    }
    for (const rz of [1.08, 1.56, 2.02]) {
      addC(recoilGroup, octGeo, 0.46, 0.18, 0, 0.08, rz, statusMat, Math.PI / 2);
      addC(recoilGroup, hexGeo, 0.52, 0.1, 0, 0.08, rz - 0.16, trimMat, Math.PI / 2);
    }
    addC(recoilGroup, octGeo, 0.48, 0.34, 0, 0.08, 2.66, trimMat, Math.PI / 2);
    muzzleZ = 2.86;
  } else if (specType === 'beam_laser') {
    // Precision focusing crystal lance turret with dual collimator rails & capacitor wings
    addC(yawPivot, hexGeo, 0.96, 0.68, 0, 0.28, 0, hullMat);
    addC(yawPivot, octGeo, 0.72, 0.28, 0, 0.68, -0.12, armorMat);
    addB(yawPivot, 0.26, 0.46, 1.18, -0.84, 0.36, -0.22, trimMat, 0, 0.14, 0.22);
    addB(yawPivot, 0.26, 0.46, 1.18, 0.84, 0.36, -0.22, trimMat, 0, -0.14, -0.22);
    // Open collimator twin rail frames surrounding glowing crystal focusing core
    addB(recoilGroup, 0.16, 0.26, 2.32, -0.34, 0.06, 1.16, trimMat);
    addB(recoilGroup, 0.16, 0.26, 2.32, 0.34, 0.06, 1.16, trimMat);
    addB(recoilGroup, 0.12, 0.14, 2.1, -0.34, 0.24, 1.1, armorMat);
    addB(recoilGroup, 0.12, 0.14, 2.1, 0.34, 0.24, 1.1, armorMat);
    addC(recoilGroup, sphere12Geo, 0.28, 0.28, 0, 0.06, 0.95, statusMat);
    addC(recoilGroup, octGeo, 0.2, 0.12, 0, 0.06, 1.62, statusMat, Math.PI / 2);
    addC(recoilGroup, octGeo, 0.26, 0.18, 0, 0.06, 2.26, trimMat, Math.PI / 2);
    addB(recoilGroup, 0.08, 0.54, 1.48, 0, 0.14, 0.85, frameMat);
    muzzleZ = 2.34;
  } else if (specType === 'anti_ship') {
    // Triple-barrel naval dreadnought turret with chamfered glacis roof & ammo bustle
    addB(yawPivot, 1.68, 0.72, 1.88, 0, 0.32, -0.1, hullMat);
    addB(yawPivot, 1.48, 0.26, 1.48, 0, 0.72, -0.14, armorMat);
    addB(yawPivot, 1.32, 0.42, 0.72, 0, 0.32, -1.16, frameMat);
    addB(yawPivot, 0.32, 0.28, 0.42, -0.62, 0.72, 0.26, trimMat);
    addC(yawPivot, sphere12Geo, 0.1, 0.1, -0.62, 0.72, 0.48, statusMat);
    // Triple long anti-ship kinetic/rail cannons with blast sleeves & stabilizer brace
    for (const ox of [-0.42, 0, 0.42]) {
      addC(recoilGroup, cyl12Geo, 0.15, 0.68, ox, 0.06, 0.58, armorMat, Math.PI / 2);
      addC(recoilGroup, cyl12Geo, 0.105, 2.48, ox, 0.06, 1.34, darkBarrelMat, Math.PI / 2);
      addC(recoilGroup, octGeo, 0.145, 0.24, ox, 0.06, 2.52, trimMat, Math.PI / 2);
    }
    addB(recoilGroup, 1.12, 0.18, 0.22, 0, 0.18, 1.68, statusMat);
    addB(recoilGroup, 1.08, 0.14, 0.18, 0, -0.06, 1.08, trimMat);
    muzzleZ = 2.66;
  } else {
    // High-speed quad CIWS interceptor dome with optical tracking radar & rotary shrouds
    addC(yawPivot, sphere12Geo, 0.68, 0.66, 0, 0.3, 0, armorMat);
    addC(yawPivot, cyl12Geo, 0.72, 0.16, 0, 0.08, 0, trimMat);
    addC(yawPivot, cyl12Geo, 0.24, 0.38, 0, 0.76, -0.14, frameMat);
    addC(yawPivot, sphere12Geo, 0.18, 0.18, 0, 0.92, -0.14, statusMat);
    // Side ammo feed cassettes
    addB(yawPivot, 0.22, 0.34, 0.48, -0.68, 0.28, -0.1, trimMat);
    addB(yawPivot, 0.22, 0.34, 0.48, 0.68, 0.28, -0.1, trimMat);
    for (const [ox, oy] of [
      [-0.16, 0.12],
      [0.16, 0.12],
      [-0.16, -0.12],
      [0.16, -0.12],
    ]) {
      addC(recoilGroup, cyl12Geo, 0.055, 1.48, ox, oy, 0.84, darkBarrelMat, Math.PI / 2);
      addC(recoilGroup, cyl12Geo, 0.075, 0.14, ox, oy, 1.54, trimMat, Math.PI / 2);
    }
    addC(recoilGroup, hexGeo, 0.32, 0.1, 0, 0, 1.02, statusMat, Math.PI / 2);
    muzzleZ = 1.62;
  }

  return muzzleZ;
}

/**
 * Adds a framed bank of armored thermal radiator louver fins welded onto a hull surface.
 */
export function addRadiatorFinBank(
  parent: THREE.Object3D,
  width: number,
  height: number,
  depth: number,
  finCount: number,
  x: number,
  y: number,
  z: number,
  frameMat: THREE.Material,
  finMat: THREE.Material,
  boxGeo: THREE.BufferGeometry,
  rx = 0,
  ry = 0,
  rz = 0,
  glowMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  if (rx || ry || rz) grp.rotation.set(rx, ry, rz);

  // Outer mounting frame rails
  for (const sy of [-0.5, 0.5]) {
    const rail = new THREE.Mesh(boxGeo, frameMat);
    rail.scale.set(width, height * 0.14, depth * 1.12);
    rail.position.set(0, sy * height, 0);
    grp.add(rail);
  }
  for (const sx of [-0.5, 0.5]) {
    const side = new THREE.Mesh(boxGeo, frameMat);
    side.scale.set(Math.max(0.12, width * 0.08), height * 1.1, depth * 1.1);
    side.position.set(sx * width, 0, 0);
    grp.add(side);
  }

  // Individual recessed louver blades
  const count = Math.max(2, finCount);
  const finThick = Math.max(0.06, (width * 0.52) / count);
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
    const fin = new THREE.Mesh(boxGeo, finMat);
    fin.scale.set(finThick, height * 0.86, depth * 0.92);
    fin.position.set(frac * (width * 0.82), 0, 0);
    grp.add(fin);
  }

  if (glowMat) {
    const core = new THREE.Mesh(boxGeo, glowMat);
    core.scale.set(width * 0.88, height * 0.22, depth * 0.35);
    core.position.set(0, 0, -depth * 0.22);
    grp.add(core);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a heavy bolted collar ring with perimeter lug brackets wrapping flush around a hull or cylinder joint.
 */
export function addDockingCollarRing(
  parent: THREE.Object3D,
  radius: number,
  height: number,
  lugCount: number,
  y: number,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  cylGeo: THREE.BufferGeometry,
  boxGeo: THREE.BufferGeometry,
  glowMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(0, y, 0);

  const ring = new THREE.Mesh(cylGeo, armorMat);
  ring.scale.set(radius, height, radius);
  grp.add(ring);

  const capTop = new THREE.Mesh(cylGeo, trimMat);
  capTop.scale.set(radius * 1.035, height * 0.24, radius * 1.035);
  capTop.position.y = height * 0.42;
  grp.add(capTop);

  const capBot = new THREE.Mesh(cylGeo, trimMat);
  capBot.scale.set(radius * 1.035, height * 0.24, radius * 1.035);
  capBot.position.y = -height * 0.42;
  grp.add(capBot);

  if (glowMat) {
    const band = new THREE.Mesh(cylGeo, glowMat);
    band.scale.set(radius * 1.045, Math.max(0.08, height * 0.16), radius * 1.045);
    grp.add(band);
  }

  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(boxGeo, trimMat);
    lug.scale.set(Math.max(0.24, radius * 0.085), height * 1.18, Math.max(0.32, radius * 0.12));
    lug.position.set(Math.cos(a) * radius * 0.99, 0, Math.sin(a) * radius * 0.99);
    lug.rotation.y = -a;
    grp.add(lug);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a grounded tactical sensor/antenna mast cluster with base socket collar, cross-arms, and beacon tips.
 */
export function addSensorMastCluster(
  parent: THREE.Object3D,
  height: number,
  x: number,
  y: number,
  z: number,
  frameMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material,
  cylGeo: THREE.BufferGeometry,
  boxGeo: THREE.BufferGeometry,
  sphereGeo: THREE.BufferGeometry,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const base = new THREE.Mesh(cylGeo, trimMat);
  base.scale.set(0.36, 0.28, 0.36);
  base.position.y = 0.14;
  grp.add(base);

  const mast = new THREE.Mesh(cylGeo, frameMat);
  mast.scale.set(0.11, height, 0.11);
  mast.position.y = height * 0.5;
  grp.add(mast);

  const cross1 = new THREE.Mesh(boxGeo, trimMat);
  cross1.scale.set(1.1, 0.1, 0.14);
  cross1.position.y = height * 0.62;
  grp.add(cross1);

  const cross2 = new THREE.Mesh(boxGeo, trimMat);
  cross2.scale.set(0.14, 0.1, 0.85);
  cross2.position.y = height * 0.8;
  grp.add(cross2);

  const tip = new THREE.Mesh(sphereGeo, glowMat);
  tip.scale.setScalar(0.14);
  tip.position.y = height + 0.08;
  grp.add(tip);

  for (const sx of [-0.54, 0.54]) {
    const node = new THREE.Mesh(sphereGeo, glowMat);
    node.scale.setScalar(0.085);
    node.position.set(sx, height * 0.62, 0);
    grp.add(node);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a segmented octagonal/polygonal perimeter truss ring bridge linking radial
 * station wings, bastions, or arms into one unified megastructure skeleton.
 */
export function addTrussRingBridge(
  parent: THREE.Object3D,
  radius: number,
  y: number,
  segments: number,
  thickness: number,
  frameMat: THREE.Material,
  trimMat: THREE.Material,
  boxGeo: THREE.BufferGeometry,
  glowMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const count = Math.max(4, segments);
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const pD = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * Math.PI * 2;
    const a1 = ((i + 1) / count) * Math.PI * 2;
    const x0 = Math.cos(a0) * radius;
    const z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius;
    const z1 = Math.sin(a1) * radius;

    // Upper & lower catwalk truss rails
    pA.set(x0, y + thickness * 0.9, z0);
    pB.set(x1, y + thickness * 0.9, z1);
    addStructuralStrut(grp, pA, pB, thickness, frameMat, trimMat, boxGeo, i % 2 === 0 ? glowMat : undefined);

    pC.set(x0, y - thickness * 0.9, z0);
    pD.set(x1, y - thickness * 0.9, z1);
    addStructuralStrut(grp, pC, pD, thickness, frameMat, trimMat, boxGeo);

    // Mid-segment diagonal stiffening cross-tie & corner bulkhead node
    const xm = (x0 + x1) * 0.5;
    const zm = (z0 + z1) * 0.5;
    const node = new THREE.Mesh(boxGeo, trimMat);
    node.scale.set(thickness * 1.45, thickness * 2.55, thickness * 1.45);
    node.position.set(x0, y, z0);
    node.rotation.y = -a0;
    grp.add(node);

    const midPost = new THREE.Mesh(boxGeo, frameMat);
    midPost.scale.set(thickness * 0.72, thickness * 2.05, thickness * 0.72);
    midPost.position.set(xm, y, zm);
    midPost.rotation.y = -(a0 + a1) * 0.5;
    grp.add(midPost);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a grounded mechanical equipment / coolant greeble cluster seated on a bolted
 * baseplate so large flat hull surfaces read with realistic engineering scale.
 */
export function addSurfaceGreebleCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  hullMat: THREE.Material,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  frameMat: THREE.Material,
  boxGeo: THREE.BufferGeometry,
  cylGeo: THREE.BufferGeometry,
  glowMat?: THREE.Material,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  if (rx || ry || rz) grp.rotation.set(rx, ry, rz);
  grp.scale.setScalar(scale);

  // Heavy welded mounting plinth seated flush at y=0
  const base = new THREE.Mesh(boxGeo, frameMat);
  base.scale.set(2.4, 0.22, 1.55);
  base.position.set(0, 0.11, 0);
  grp.add(base);

  // Stepped armored junction housing
  const mainBox = new THREE.Mesh(boxGeo, armorMat);
  mainBox.scale.set(1.12, 0.62, 1.15);
  mainBox.position.set(-0.48, 0.5, 0);
  grp.add(mainBox);

  const cap = new THREE.Mesh(boxGeo, trimMat);
  cap.scale.set(1.22, 0.14, 1.24);
  cap.position.set(-0.48, 0.84, 0);
  grp.add(cap);

  // Twin horizontal pressurized coolant tanks clamped to plinth
  for (const tz of [-0.34, 0.34]) {
    const tank = new THREE.Mesh(cylGeo, hullMat);
    tank.scale.set(0.24, 1.08, 0.24);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0.56, 0.42, tz);
    grp.add(tank);

    for (const cx of [0.22, 0.9]) {
      const clamp = new THREE.Mesh(cylGeo, trimMat);
      clamp.scale.set(0.29, 0.12, 0.29);
      clamp.rotation.z = Math.PI / 2;
      clamp.position.set(cx, 0.42, tz);
      grp.add(clamp);
    }
  }

  // Connecting manifold bridge pipe running cleanly from housing into twin tanks
  const bridge = new THREE.Mesh(boxGeo, trimMat);
  bridge.scale.set(0.45, 0.28, 0.88);
  bridge.position.set(0.08, 0.42, 0);
  grp.add(bridge);

  if (glowMat) {
    const strip = new THREE.Mesh(boxGeo, glowMat);
    strip.scale.set(0.84, 0.08, 0.14);
    strip.position.set(-0.48, 0.64, 0.59);
    grp.add(strip);
  }

  parent.add(grp);
  return grp;
}

/**
 * Adds a pressurized armored docking airlock hatch with octagonal collar ring,
 * perimeter locking clamps, flanking conduits, and guide beacon strip.
 */
export function addDockingAirlockModule(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  frameMat: THREE.Material,
  glowMat: THREE.Material,
  octGeo: THREE.BufferGeometry,
  boxGeo: THREE.BufferGeometry,
  cylGeo: THREE.BufferGeometry,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  if (rx || ry || rz) grp.rotation.set(rx, ry, rz);
  grp.scale.setScalar(scale);

  // Outer flanged frame collar (faces +Z outward)
  const collar = new THREE.Mesh(octGeo, armorMat);
  collar.scale.set(1.12, 0.55, 1.12);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0, 0.22);
  grp.add(collar);

  const ring = new THREE.Mesh(octGeo, trimMat);
  ring.scale.set(0.95, 0.28, 0.95);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0, 0.52);
  grp.add(ring);

  // Recessed armored pressure door with cross-bars
  const door = new THREE.Mesh(octGeo, frameMat);
  door.scale.set(0.76, 0.16, 0.76);
  door.rotation.x = Math.PI / 2;
  door.position.set(0, 0, 0.48);
  grp.add(door);

  const hBar = new THREE.Mesh(boxGeo, trimMat);
  hBar.scale.set(1.18, 0.14, 0.16);
  hBar.position.set(0, 0, 0.58);
  grp.add(hBar);

  // 4 locking claw lugs biting onto the collar perimeter
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const lug = new THREE.Mesh(boxGeo, trimMat);
    lug.scale.set(0.28, 0.24, 0.36);
    lug.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.46);
    lug.rotation.z = a;
    grp.add(lug);
  }

  // Twin side hydraulic guide pipes + status beacon bar
  for (const sx of [-1.05, 1.05]) {
    const pipe = new THREE.Mesh(cylGeo, trimMat);
    pipe.scale.set(0.1, 0.9, 0.1);
    pipe.position.set(sx, 0, 0.16);
    grp.add(pipe);
  }
  const beacon = new THREE.Mesh(boxGeo, glowMat);
  beacon.scale.set(0.72, 0.12, 0.12);
  beacon.position.set(0, 0.94, 0.56);
  grp.add(beacon);

  parent.add(grp);
  return grp;
}


