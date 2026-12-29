import * as THREE from 'three';
import {
  DEFAULT_GUNMETAL_LE_CONFIG,
  normalizeGunmetalLEConfig,
  type GunmetalArmorId,
  type GunmetalEngineId,
  type GunmetalGlowId,
  type GunmetalHullId,
  type GunmetalLEConfig,
  type GunmetalPlumeStyle,
  type GunmetalTailId,
  type GunmetalWingId,
} from './fighterGunmetalCatalog';
import { buildFighterGunmetalEvolution } from './fighterGunmetalEvolution';
import { ARMOR_SPECS, GLOW_PALETTES } from './fighterGunmetalPalettes';
import {
  createLegendaryGunmetalPBR,
  createPhotoExtractedGunmetalPBR,
  createSoftGlowTexture,
  hash2d,
  type GunmetalSkinAtlas,
} from './fighterGunmetalTextures';

export interface GunmetalSpecialUpdateParams {
  time: number;
  dt?: number;
  throttle: number;
  boost: number;
  pitchVel: number;
  bank: number;
  exhaustBrightness: number;
  flicker: number;
}

export type GunmetalLESkinId = 'legendary' | 'photo_extracted';

export interface FighterGunmetalSpecialHandle {
  root: THREE.Group;
  muzzleLocalPositions: ReadonlyArray<[number, number, number]>;
  setSkin: (skinId: GunmetalLESkinId) => void;
  setLEConfig: (cfg: Partial<GunmetalLEConfig>) => void;
  setLevel: (level: number, snapImmediate?: boolean) => void;
  update: (params: GunmetalSpecialUpdateParams) => void;
  dispose: () => void;
}



// ── Geometry Math Engine: Lofting, Hollow Polygonal Ducts, Crease Normals & Box UVs ──
type Vec3Tuple = [number, number, number];

function applyBoxProjectedUVs(geo: THREE.BufferGeometry, uvScale = 0.45): void {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 1;
    const nz = norm ? Math.abs(norm.getZ(i)) : 0;
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    } else if (nx >= nz) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function computeCreasedNormals(
  indexedOrRaw: THREE.BufferGeometry,
  creaseAngleDeg = 36,
  uvScale = 0.45,
): THREE.BufferGeometry {
  const geo = indexedOrRaw.index ? indexedOrRaw.toNonIndexed() : indexedOrRaw;
  const pos = geo.getAttribute('position');
  const vertCount = pos.count;
  const triCount = Math.floor(vertCount / 3);
  const faceNormals = new Float32Array(triCount * 3);

  const ax = new THREE.Vector3();
  const bx = new THREE.Vector3();
  const cx = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();

  const buckets = new Map<string, number[]>();
  const q = (v: number) => Math.round(v * 2000);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    ax.fromBufferAttribute(pos, i0);
    bx.fromBufferAttribute(pos, i0 + 1);
    cx.fromBufferAttribute(pos, i0 + 2);
    ab.subVectors(bx, ax);
    ac.subVectors(cx, ax).cross(ab).negate();
    const len = ac.length();
    if (len > 1e-9) {
      ac.divideScalar(len);
    } else {
      ac.set(0, 1, 0);
    }
    faceNormals[t * 3] = ac.x;
    faceNormals[t * 3 + 1] = ac.y;
    faceNormals[t * 3 + 2] = ac.z;

    for (let k = 0; k < 3; k++) {
      const vi = i0 + k;
      const key = `${q(pos.getX(vi))},${q(pos.getY(vi))},${q(pos.getZ(vi))}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(t);
    }
  }

  const cosThreshold = Math.cos((creaseAngleDeg * Math.PI) / 180);
  const normals = new Float32Array(vertCount * 3);

  for (let t = 0; t < triCount; t++) {
    const fnx = faceNormals[t * 3];
    const fny = faceNormals[t * 3 + 1];
    const fnz = faceNormals[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      const key = `${q(pos.getX(vi))},${q(pos.getY(vi))},${q(pos.getZ(vi))}`;
      const neighbors = buckets.get(key)!;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let ni = 0; ni < neighbors.length; ni++) {
        const nt = neighbors[ni];
        const nnx = faceNormals[nt * 3];
        const nny = faceNormals[nt * 3 + 1];
        const nnz = faceNormals[nt * 3 + 2];
        if (fnx * nnx + fny * nny + fnz * nnz >= cosThreshold) {
          sx += nnx;
          sy += nny;
          sz += nnz;
        }
      }
      const slen = Math.hypot(sx, sy, sz) || 1;
      normals[vi * 3] = sx / slen;
      normals[vi * 3 + 1] = sy / slen;
      normals[vi * 3 + 2] = sz / slen;
    }
  }

  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  applyBoxProjectedUVs(geo, uvScale);
  return geo;
}

function pushQuad(
  verts: number[],
  a: Vec3Tuple,
  b: Vec3Tuple,
  c: Vec3Tuple,
  d: Vec3Tuple,
  reverse = false,
): void {
  if (!reverse) {
    verts.push(...a, ...d, ...b, ...d, ...c, ...b);
  } else {
    verts.push(...a, ...b, ...d, ...d, ...b, ...c);
  }
}

function buildLoftedClosedMesh(
  stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
  capFront = true,
  capBack = true,
  creaseAngleDeg = 36,
  uvScale = 0.45,
): THREE.BufferGeometry {
  const verts: number[] = [];
  const ringLen = stations[0].length;

  for (let s = 0; s < stations.length - 1; s++) {
    const r0 = stations[s];
    const r1 = stations[s + 1];
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      pushQuad(verts, r0[j], r0[jn], r1[jn], r1[j], false);
    }
  }

  if (capFront) {
    const r0 = stations[0];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of r0) {
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    const center: Vec3Tuple = [cx / ringLen, cy / ringLen, cz / ringLen];
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      verts.push(...center, ...r0[j], ...r0[jn]);
    }
  }

  if (capBack) {
    const rLast = stations[stations.length - 1];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of rLast) {
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    const center: Vec3Tuple = [cx / ringLen, cy / ringLen, cz / ringLen];
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      verts.push(...center, ...rLast[jn], ...rLast[j]);
    }
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return computeCreasedNormals(raw, creaseAngleDeg, uvScale);
}

/**
 * Smoothly interpolates intermediate Catmull-like blended stations between keyframe rings
 * for silky curved lofted fuselage transitions while keeping faceted armor creases crisp.
 */
function subdivideStationsSmooth(
  stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
  stepsPerSeg = 2,
): Vec3Tuple[][] {
  if (stepsPerSeg <= 1 || stations.length < 3) return stations.map((r) => r.map((p) => [...p] as Vec3Tuple));
  const out: Vec3Tuple[][] = [];
  const ringLen = stations[0].length;
  const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  };
  for (let i = 0; i < stations.length - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)];
    const s1 = stations[i];
    const s2 = stations[i + 1];
    const s3 = stations[Math.min(stations.length - 1, i + 2)];
    for (let k = 0; k < stepsPerSeg; k++) {
      const t = k / stepsPerSeg;
      const ring: Vec3Tuple[] = [];
      for (let j = 0; j < ringLen; j++) {
        ring.push([
          catmull(s0[j][0], s1[j][0], s2[j][0], s3[j][0], t),
          catmull(s0[j][1], s1[j][1], s2[j][1], s3[j][1], t),
          catmull(s0[j][2], s1[j][2], s2[j][2], s3[j][2], t),
        ]);
      }
      out.push(ring);
    }
  }
  out.push(stations[stations.length - 1].map((p) => [...p] as Vec3Tuple));
  return out;
}

/**
 * Rounds/bevels sharp 2D polygon corners using Chaikin corner-cutting so hollow duct
 * rims and profile junctions have machined rounded fillets instead of harsh bent edges.
 */
function filletClosedRing2D(
  pts: ReadonlyArray<[number, number]>,
  cornerCut = 0.22,
  passes = 1,
): [number, number][] {
  let curr: [number, number][] = pts.map((p) => [p[0], p[1]]);
  const t = Math.max(0.05, Math.min(0.42, cornerCut));
  for (let pass = 0; pass < passes; pass++) {
    const next: [number, number][] = [];
    const n = curr.length;
    for (let i = 0; i < n; i++) {
      const a = curr[i];
      const b = curr[(i + 1) % n];
      next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      next.push([b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]);
    }
    curr = next;
  }
  return curr;
}

/**
 * Rounds/bevels sharp 3D closed-ring corners across every loft station while keeping
 * cross-station vertex counts identical for smooth specular-catching chamfered edges.
 */
function filletStationsRings3D(
  stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
  cornerCut = 0.20,
  passes = 1,
): Vec3Tuple[][] {
  const t = Math.max(0.05, Math.min(0.42, cornerCut));
  let curr: Vec3Tuple[][] = stations.map((r) => r.map((p) => [...p] as Vec3Tuple));
  for (let pass = 0; pass < passes; pass++) {
    curr = curr.map((ring) => {
      const next: Vec3Tuple[] = [];
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % n];
        next.push([
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        ]);
        next.push([
          b[0] + (a[0] - b[0]) * t,
          b[1] + (a[1] - b[1]) * t,
          b[2] + (a[2] - b[2]) * t,
        ]);
      }
      return next;
    });
  }
  return curr;
}

/**
 * Builds a hollow sculpted duct with thick MULTI-STEP ROLLED/BEVELED end lips so
 * viewing intakes and cowls at grazing angles shows real solid curved wall thickness
 * instead of paper-thin glued sheets.
 */
function buildHollowSculptedDuct(
  stations: ReadonlyArray<{ outer: ReadonlyArray<Vec3Tuple>; inner: ReadonlyArray<Vec3Tuple> }>,
  bevelFront = true,
  bevelBack = true,
  creaseAngleDeg = 36,
  uvScale = 0.50,
  lipProtrude = 0.032,
): THREE.BufferGeometry {
  const verts: number[] = [];
  const ringLen = stations[0].outer.length;

  for (let s = 0; s < stations.length - 1; s++) {
    const o0 = stations[s].outer;
    const o1 = stations[s + 1].outer;
    const i0 = stations[s].inner;
    const i1 = stations[s + 1].inner;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      pushQuad(verts, o0[j], o0[jn], o1[jn], o1[j], false);
      pushQuad(verts, i0[j], i0[jn], i1[jn], i1[j], true);
    }
  }

  // Build rounded 3-segment rolled lip between outer and inner ring at a duct end
  const addRolledLip = (
    outerRing: ReadonlyArray<Vec3Tuple>,
    innerRing: ReadonlyArray<Vec3Tuple>,
    dirSign: 1 | -1, // +1 = front lip (+Z outward), -1 = back lip (-Z outward)
    reverseWinding: boolean,
  ) => {
    const lerpRing = (t: number, bulge: number): Vec3Tuple[] =>
      outerRing.map((o, j) => {
        const inn = innerRing[j];
        return [
          o[0] + (inn[0] - o[0]) * t,
          o[1] + (inn[1] - o[1]) * t,
          o[2] + (inn[2] - o[2]) * t + dirSign * bulge,
        ];
      });

    const ring0 = outerRing;
    const ring1 = lerpRing(0.18, lipProtrude * 0.72);
    const ring2 = lerpRing(0.50, lipProtrude);
    const ring3 = lerpRing(0.82, lipProtrude * 0.72);
    const ring4 = innerRing;
    const seq = [ring0, ring1, ring2, ring3, ring4];
    for (let k = 0; k < seq.length - 1; k++) {
      const a = seq[k];
      const b = seq[k + 1];
      for (let j = 0; j < ringLen; j++) {
        const jn = (j + 1) % ringLen;
        pushQuad(verts, a[j], a[jn], b[jn], b[j], reverseWinding);
      }
    }
  };

  if (bevelFront) {
    addRolledLip(stations[0].outer, stations[0].inner, 1, true);
  }
  if (bevelBack) {
    const last = stations[stations.length - 1];
    addRolledLip(last.outer, last.inner, -1, false);
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return computeCreasedNormals(raw, creaseAngleDeg, uvScale);
}

/**
 * Builds a watertight manifold arched shell (e.g. armored cockpit brow hood) from paired
 * outer-arch and inner-arch vertex rows — completely avoids concave polygon cap folds!
 */
function buildThickArchedShell(
  stations: ReadonlyArray<{ outer: ReadonlyArray<Vec3Tuple>; inner: ReadonlyArray<Vec3Tuple> }>,
  creaseAngleDeg = 34,
  uvScale = 0.55,
): THREE.BufferGeometry {
  const verts: number[] = [];
  const n = stations[0].outer.length;
  const sCount = stations.length;

  for (let s = 0; s < sCount - 1; s++) {
    const o0 = stations[s].outer;
    const o1 = stations[s + 1].outer;
    const i0 = stations[s].inner;
    const i1 = stations[s + 1].inner;

    // Outer top arch surface (j goes +X -> -X, stations go +Z -> -Z => outward +Y)
    for (let j = 0; j < n - 1; j++) {
      pushQuad(verts, o0[j], o0[j + 1], o1[j + 1], o1[j], false);
      pushQuad(verts, i0[j], i0[j + 1], i1[j + 1], i1[j], true);
    }
    // Left/Right side cheek walls sealing outer to inner arch
    pushQuad(verts, o0[0], i0[0], i1[0], o1[0], true);
    pushQuad(verts, o0[n - 1], i0[n - 1], i1[n - 1], o1[n - 1], false);
  }

  // Front rolled quad strip cap (faces +Z, zero concave fan folding!)
  const fO = stations[0].outer;
  const fI = stations[0].inner;
  for (let j = 0; j < n - 1; j++) {
    const fM: Vec3Tuple = [
      (fO[j][0] + fI[j][0]) * 0.5,
      (fO[j][1] + fI[j][1]) * 0.5,
      (fO[j][2] + fI[j][2]) * 0.5 + 0.022,
    ];
    const fMn: Vec3Tuple = [
      (fO[j + 1][0] + fI[j + 1][0]) * 0.5,
      (fO[j + 1][1] + fI[j + 1][1]) * 0.5,
      (fO[j + 1][2] + fI[j + 1][2]) * 0.5 + 0.022,
    ];
    pushQuad(verts, fO[j], fO[j + 1], fMn, fM, true);
    pushQuad(verts, fM, fMn, fI[j + 1], fI[j], true);
  }

  // Back quad strip cap (faces -Z)
  const bO = stations[sCount - 1].outer;
  const bI = stations[sCount - 1].inner;
  for (let j = 0; j < n - 1; j++) {
    pushQuad(verts, bO[j], bO[j + 1], bI[j + 1], bI[j], false);
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return computeCreasedNormals(raw, creaseAngleDeg, uvScale);
}

function makeChamferedHexRing(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  cornerPts: ReadonlyArray<[number, number]>,
  shearY = 0,
): Vec3Tuple[] {
  return cornerPts.map(([px, py]) => [cx + px * rx, cy + py * ry, cz + px * rx * shearY]);
}

/**
 * Generates an asymmetrical wedge-tapered duct ring whose vertical height tapers
 * smoothly downward from the tall inboard fuselage edge (px = -1) out toward the
 * sleek low outboard wing edge (px = +1) — never a uniform rounded ellipse/pipe.
 */
function makeTaperedWedgeDuctRing(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ryInboard: number,
  ryOutboard: number,
  cornerPts: ReadonlyArray<[number, number]>,
  shearZ = 0,
  yOutboardDrop = 0,
): Vec3Tuple[] {
  return cornerPts.map(([px, py]) => {
    const tOut = (px + 1) * 0.5; // 0 = inboard (tall, near centerline), 1 = outboard (low, toward wingtip)
    const localRy = ryInboard + (ryOutboard - ryInboard) * tOut;
    const localCy = cy - yOutboardDrop * tOut;
    return [cx + px * rx, localCy + py * localRy, cz + px * rx * shearZ];
  });
}

function buildAirfoilWingLoft(
  stations: ReadonlyArray<{
    x: number;
    zLead: number;
    zTrail: number;
    yCenter: number;
    thickness: number;
    camber?: number;
  }>,
  creaseAngleDeg = 36,
  uvScale = 0.45,
): THREE.BufferGeometry {
  const profileU = [0.0, 0.04, 0.14, 0.30, 0.54, 0.78, 0.94, 1.0, 0.92, 0.74, 0.48, 0.24, 0.09, 0.03];
  const profileT = [0.0, 0.24, 0.42, 0.52, 0.45, 0.26, 0.09, 0.0, -0.07, -0.22, -0.35, -0.36, -0.24, -0.13];
  const ringLen = profileU.length;

  const rings: Vec3Tuple[][] = stations.map((st) => {
    const chord = st.zLead - st.zTrail;
    const cam = st.camber ?? 0.025;
    return profileU.map((u, idx) => {
      const z = st.zLead - u * chord;
      const camberLift = Math.sin(u * Math.PI) * cam * chord;
      const y = st.yCenter + profileT[idx] * st.thickness + camberLift;
      return [st.x, y, z];
    });
  });

  const verts: number[] = [];
  for (let s = 0; s < rings.length - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      pushQuad(verts, r0[j], r1[j], r1[jn], r0[jn], true);
    }
  }

  const capRing = (ring: ReadonlyArray<Vec3Tuple>, outwardPosX: boolean) => {
    let cy = 0;
    let cz = 0;
    const x = ring[0][0];
    for (const p of ring) {
      cy += p[1];
      cz += p[2];
    }
    const c: Vec3Tuple = [x, cy / ringLen, cz / ringLen];
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      if (outwardPosX) {
        verts.push(...c, ...ring[jn], ...ring[j]);
      } else {
        verts.push(...c, ...ring[j], ...ring[jn]);
      }
    }
  };
  capRing(rings[0], false);
  capRing(rings[rings.length - 1], true);

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return computeCreasedNormals(raw, creaseAngleDeg, uvScale);
}

function createMirroredGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = source.clone();
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  for (let i = 0; i < pos.count; i += 3) {
    pos.setX(i, -pos.getX(i));
    pos.setX(i + 1, -pos.getX(i + 1));
    pos.setX(i + 2, -pos.getX(i + 2));
    const x1 = pos.getX(i + 1);
    const y1 = pos.getY(i + 1);
    const z1 = pos.getZ(i + 1);
    pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    pos.setXYZ(i + 2, x1, y1, z1);

    if (norm) {
      norm.setX(i, -norm.getX(i));
      norm.setX(i + 1, -norm.getX(i + 1));
      norm.setX(i + 2, -norm.getX(i + 2));
      const nx1 = norm.getX(i + 1);
      const ny1 = norm.getY(i + 1);
      const nz1 = norm.getZ(i + 1);
      norm.setXYZ(i + 1, norm.getX(i + 2), norm.getY(i + 2), norm.getZ(i + 2));
      norm.setXYZ(i + 2, nx1, ny1, nz1);
    }
  }
  const uv = geo.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i += 3) {
      const u1 = uv.getX(i + 1);
      const v1 = uv.getY(i + 1);
      uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2));
      uv.setXY(i + 2, u1, v1);
    }
  }
  pos.needsUpdate = true;
  if (norm) norm.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  return geo;
}

// ── Steady Concentric Thermal Glow Shader (NO wavy ripple fighting real spinning blades!) ──
function createRadialTurbineGlowShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0.72 },
      uColDeep: { value: new THREE.Color(0.72, 0.06, 0.02) },
      uColMid: { value: new THREE.Color(1.0, 0.35, 0.04) },
      uColHot: { value: new THREE.Color(1.0, 0.86, 0.56) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uColDeep;
      uniform vec3 uColMid;
      uniform vec3 uColHot;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        // Clean steady radial thermal gradient — zero wavy angular distortion!
        float pulse = 0.96 + 0.04 * sin(uTime * 8.0);
        float ringGlow = smoothstep(1.0, 0.35, r) * smoothstep(0.06, 0.24, r);
        float hotCore = smoothstep(0.45, 0.05, r) * 0.95;
        float heat = (ringGlow * 1.08 + hotCore) * pulse * (0.72 + uPower * 0.56);

        vec3 col = mix(uColDeep, uColMid, smoothstep(0.95, 0.34, r));
        col = mix(col, uColHot, smoothstep(0.42, 0.08, r) * (0.55 + uPower * 0.45));
        gl_FragColor = vec4(col * heat * 1.48, smoothstep(1.0, 0.52, r));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Shared GLSL noise helpers for hyper-realistic turbulent FBM afterburner exhaust.
 */
const EXHAUST_NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = rot * p * 2.06 + vec2(7.3, 3.1);
      a *= 0.48;
    }
    return s;
  }
`;

/**
 * Hyper-realistic volumetric afterburner plume shader (fixed UV orientation:
 * vAxial = 0.0 AT THE NOZZLE EXIT, vAxial = 1.0 AT THE FEATHERED TIP!).
 * Includes standing Mach shock diamonds, helical FBM combustion turbulence,
 * vertex shear flutter, and blackbody color ramp (white-blue/gold -> orange -> crimson).
 */
function createRealisticPlumeShader(layer: 'core' | 'mid' | 'outer'): THREE.ShaderMaterial {
  const isCore = layer === 'core';
  const isMid = layer === 'mid';
  const wobbleAmp = isCore ? 0.010 : isMid ? 0.024 : 0.038;
  const fresnelPow = isCore ? 0.82 : isMid ? 1.38 : 1.95;
  const tailPow = isCore ? 1.55 : isMid ? 1.85 : 2.15;
  const gain = isCore ? 2.15 : isMid ? 1.48 : 0.92;
  const alphaGain = isCore ? 1.05 : isMid ? 0.78 : 0.46;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.45 },
      uBoost: { value: 0.0 },
      uOpacity: { value: 0.88 },
      uStyle: { value: 0.0 },
      uColDeep: { value: new THREE.Color(0.72, 0.06, 0.015) },
      uColMid: { value: new THREE.Color(1.00, 0.36, 0.045) },
      uColHot: { value: new THREE.Color(1.00, 0.72, 0.22) },
      uColWhite: { value: new THREE.Color(1.00, 0.94, 0.76) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uBoost;
      varying vec2 vUv;
      varying float vAxial;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vAxial = uv.y;
        vec3 pos = position;
        float speed = 22.0 + uThrottle * 18.0 + uBoost * 24.0;
        float flutter = sin(vAxial * 26.0 - uTime * speed + uv.x * 18.85) * 0.5
                      + cos(vAxial * 17.0 - uTime * (speed * 0.72) - uv.x * 12.56) * 0.5;
        float env = smoothstep(0.0, 0.25, vAxial) * (0.45 + vAxial * 0.55);
        pos.xy += normalize(pos.xy + vec2(1e-5)) * flutter * ${wobbleAmp.toFixed(4)} * (0.55 + uThrottle * 0.45 + uBoost * 0.75) * env;

        vec3 mvPos = (modelViewMatrix * vec4(pos, 1.0)).xyz;
        vec3 nrm = normalize(normalMatrix * normal);
        vFresnel = abs(dot(nrm, normalize(-mvPos)));
        gl_Position = projectionMatrix * vec4(mvPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uBoost;
      uniform float uOpacity;
      uniform float uStyle;
      uniform vec3 uColDeep;
      uniform vec3 uColMid;
      uniform vec3 uColHot;
      uniform vec3 uColWhite;
      varying vec2 vUv;
      varying float vAxial;
      varying float vFresnel;
      ${EXHAUST_NOISE_GLSL}

      void main() {
        float ax = clamp(vAxial, 0.0, 1.0);
        float isLance = smoothstep(0.5, 1.0, uStyle) * (1.0 - smoothstep(1.5, 2.0, uStyle));
        float isWide  = smoothstep(1.5, 2.0, uStyle);
        float speed = (15.0 + uThrottle * 16.0 + uBoost * 22.0) * mix(1.0, 1.35, isLance);

        float ang = vUv.x * 6.2831853;
        vec2 nUv1 = vec2(cos(ang) * 1.4 + sin(ang) * 0.6, ax * mix(5.2, 3.6, isLance) - uTime * speed * 0.22);
        vec2 nUv2 = vec2(sin(ang) * 2.2 - ax * 1.1, ax * 9.5 - uTime * speed * 0.36);
        float n1 = fbm4(nUv1);
        float n2 = fbm4(nUv2);
        float turb = n1 * 0.62 + n2 * 0.38;

        float diamondFreq = mix(25.0, 34.0, isLance) * mix(1.0, 0.52, isWide) - uBoost * 4.0;
        float diamondPhase = ax * diamondFreq - uTime * (4.5 + uBoost * 5.0);
        float diamond = pow(max(0.0, sin(diamondPhase)), ${isCore ? '5.0' : '3.5'});
        float diamondEnv = smoothstep(0.02, 0.14, ax) * smoothstep(0.88, 0.12, ax);
        float machBoost = diamond * diamondEnv * mix(1.0, 1.45, isLance) * mix(1.0, 0.35, isWide);

        float rootIn = smoothstep(0.0, 0.065, ax);
        float tailFade = pow(max(0.0, 1.0 - ax * (0.98 - turb * 0.18)), ${tailPow.toFixed(2)} * mix(1.0, 0.85, isWide));
        float edge = pow(max(0.0, vFresnel), ${fresnelPow.toFixed(2)} * mix(1.0, 0.72, isWide));

        float flicker = 0.90 + 0.10 * sin(uTime * 42.0 + ax * 19.0);
        vec3 whiteHot = mix(uColWhite, vec3(0.92, 0.98, 1.00), uBoost * 0.45);

        float temp = clamp(tailFade * (0.68 + turb * 0.32) + machBoost * ${isCore ? '0.68' : '0.32'} + uBoost * 0.16, 0.0, 1.25);
        vec3 col = mix(uColDeep, uColMid, smoothstep(0.06, 0.42, temp));
        col = mix(col, uColHot, smoothstep(0.36, 0.78, temp));
        col = mix(col, whiteHot, smoothstep(${isCore ? '0.58' : '0.84'}, 1.12, temp));

        float energy = (tailFade * (0.66 + turb * mix(0.48, 0.78, isWide)) + machBoost * ${isCore ? '0.95' : '0.45'}) * flicker * (0.76 + uThrottle * 0.28 + uBoost * 0.55);
        float alpha = rootIn * tailFade * edge * uOpacity * (${alphaGain.toFixed(2)} + machBoost * 0.28 + uBoost * 0.22);
        alpha *= smoothstep(0.08, 0.65, tailFade + turb * 0.42);
        gl_FragColor = vec4(col * energy * ${gain.toFixed(2)}, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createExhaustCoreFinShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.45 },
      uBoost: { value: 0.0 },
      uOpacity: { value: 0.82 },
      uStyle: { value: 0.0 },
      uColMid: { value: new THREE.Color(1.0, 0.34, 0.04) },
      uColHot: { value: new THREE.Color(1.0, 0.76, 0.32) },
      uColWhite: { value: new THREE.Color(1.0, 0.96, 0.86) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uBoost;
      uniform float uOpacity;
      uniform float uStyle;
      uniform vec3 uColMid;
      uniform vec3 uColHot;
      uniform vec3 uColWhite;
      varying vec2 vUv;
      ${EXHAUST_NOISE_GLSL}

      void main() {
        float ax = vUv.y;
        float rad = abs(vUv.x * 2.0 - 1.0);
        float isLance = smoothstep(0.5, 1.0, uStyle) * (1.0 - smoothstep(1.5, 2.0, uStyle));
        float isWide  = smoothstep(1.5, 2.0, uStyle);
        float speed = 18.0 + uThrottle * 16.0 + uBoost * 24.0;
        float n = fbm4(vec2(rad * 2.8, ax * 7.5 - uTime * speed * 0.28));

        float diamondWave = pow(max(0.0, sin(ax * mix(26.0, 36.0, isLance) - uTime * (4.0 + uBoost * 4.5))), 6.0);
        float pearl = diamondWave * smoothstep(0.55 - ax * 0.30, 0.0, rad) * smoothstep(0.03, 0.14, ax) * smoothstep(0.86, 0.10, ax) * mix(1.0, 0.30, isWide);

        float taperW = mix(0.92, 0.16, pow(ax, 0.72)) * mix(1.0, 0.68, isLance) * mix(1.0, 1.24, isWide);
        float radialMask = smoothstep(taperW, 0.0, rad + (n - 0.5) * 0.16);
        float axialMask = smoothstep(0.0, 0.05, ax) * pow(max(0.0, 1.0 - ax), 1.65);

        vec3 white = mix(uColWhite, vec3(0.92, 0.98, 1.0), uBoost * 0.45);
        vec3 col = mix(uColMid, uColHot, smoothstep(0.18, 0.82, radialMask * axialMask + pearl * 0.8));
        col = mix(col, white, smoothstep(0.62, 1.0, radialMask * smoothstep(0.55, 0.0, ax) + pearl * 1.1));

        float energy = (radialMask * axialMask * (0.72 + n * 0.38) + pearl * 1.55) * (0.8 + uBoost * 0.55);
        float alpha = clamp((radialMask * axialMask + pearl * 0.85) * uOpacity * 0.72, 0.0, 1.0);
        gl_FragColor = vec4(col * energy * 1.65, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createExhaustSparksShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.45 },
      uBoost: { value: 0.0 },
      uColMid: { value: new THREE.Color(1.0, 0.30, 0.04) },
      uColHot: { value: new THREE.Color(1.0, 0.88, 0.55) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aAngle;
      attribute float aRadius;
      uniform float uTime;
      uniform float uThrottle;
      uniform float uBoost;
      varying float vLife;
      void main() {
        float speed = 2.6 + uThrottle * 3.0 + uBoost * 4.4;
        float life = fract(aSeed + uTime * speed * (0.65 + 0.55 * fract(aSeed * 17.3)));
        vLife = life;
        float z = -life * (1.15 + uThrottle * 0.95 + uBoost * 1.25);
        float r = aRadius * mix(0.95, 0.25, life) + sin(life * 14.0 + aSeed * 31.0) * 0.03 * life;
        vec3 pos = vec3(cos(aAngle) * r, sin(aAngle) * r, z);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((16.0 + uBoost * 8.0) * (1.0 - life * 0.72) / max(1.0, -mvPos.z), 1.5, 10.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColMid;
      uniform vec3 uColHot;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = pow(1.0 - d, 2.2);
        float fade = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.20, vLife);
        vec3 col = mix(uColHot, uColMid, vLife);
        gl_FragColor = vec4(col * core * fade * 2.2, core * fade * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Helper to create a curved aerodynamic Mach bell-shaped plume LatheGeometry
 * with uv.y = 0.0 AT THE NOZZLE EXIT (z=0) and uv.y = 1.0 AT THE FEATHERED TIP (z=-len).
 */
function buildBellPlumeGeo(radiusRoot: number, length: number, radialSegs = 28): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = root (nozzle exit), 1 = tip
    const swell = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * 0.14 * (1 - t);
    const pinch = Math.sin(t * Math.PI * 4.5) * 0.055 * (1 - t * 0.65);
    const taper = Math.pow(1 - t, 0.68);
    const r = Math.max(0.006, radiusRoot * (taper + swell - pinch));
    pts.push(new THREE.Vector2(r, t * length));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  // rotateX(-PI/2) maps +Y (t=1, tip) -> -Z! Root (t=0) stays at z=0!
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

// ── Main Builder: Complete Upgraded Multi-Dimensional Gunmetal Fighter ───────
export function buildFighterGunmetalSpecial(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): FighterGunmetalSpecialHandle {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const softGlowMap = createSoftGlowTexture(maxAniso);
  let pbrAtlas: GunmetalSkinAtlas | null = null;
  let photoPbrAtlas: GunmetalSkinAtlas | null = null;
  const getPbrAtlas = (): GunmetalSkinAtlas => {
    if (!pbrAtlas) pbrAtlas = createLegendaryGunmetalPBR(renderer);
    return pbrAtlas;
  };
  const getPhotoPbrAtlas = (): GunmetalSkinAtlas => {
    if (!photoPbrAtlas) photoPbrAtlas = createPhotoExtractedGunmetalPBR(renderer);
    return photoPbrAtlas;
  };
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const addSymmetricLoft = (
    rightGeo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D = root,
    castShadow = true,
  ): void => {
    const gR = trackGeo(rightGeo);
    const gL = trackGeo(createMirroredGeometry(rightGeo));
    const mR = new THREE.Mesh(gR, mat);
    const mL = new THREE.Mesh(gL, mat);
    mR.castShadow = mL.castShadow = castShadow;
    mR.receiveShadow = mL.receiveShadow = true;
    parent.add(mR, mL);
  };

  const root = new THREE.Group();
  root.name = 'fighter_gunmetal_legendary_v3';

  // ── Rugged Tactile Gunmetal PBR Palette (maps bound lazily in applyArmorFinish) ──
  const gunmetalMainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbac3d0,
      normalScale: new THREE.Vector2(isSoftwareGl ? 0.55 : 1.05, isSoftwareGl ? 0.55 : 1.05),
      metalness: 0.90,
      roughness: 0.34,
      clearcoat: 0.34,
      clearcoatRoughness: 0.24,
      envMapIntensity: isSoftwareGl ? 0.76 : 1.34,
    }),
  );

  const gunmetalDarkMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x525a68,
      normalScale: new THREE.Vector2(isSoftwareGl ? 0.50 : 0.92, isSoftwareGl ? 0.50 : 0.92),
      metalness: 0.85,
      roughness: 0.44,
      clearcoat: 0.16,
      clearcoatRoughness: 0.36,
      envMapIntensity: isSoftwareGl ? 0.58 : 1.08,
    }),
  );

  const titaniumBevelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6ecf4,
      normalScale: new THREE.Vector2(0.28, 0.28),
      metalness: 0.96,
      roughness: 0.19,
      clearcoat: 0.56,
      clearcoatRoughness: 0.14,
      envMapIntensity: isSoftwareGl ? 0.88 : 1.50,
    }),
  );

  const scorchedMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a3233,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.90,
      roughness: 0.34,
      envMapIntensity: isSoftwareGl ? 0.52 : 0.96,
    }),
  );

  const darkCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090c11,
      metalness: 0.28,
      roughness: 0.82,
      envMapIntensity: isSoftwareGl ? 0.14 : 0.24,
      side: THREE.DoubleSide,
    }),
  );

  // Subtle heat-blued / tempered titanium-bronze ring for exhaust rims & nozzle actuators
  const heatBluedMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b3f52,
      normalScale: new THREE.Vector2(0.32, 0.32),
      metalness: 0.96,
      roughness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: isSoftwareGl ? 0.72 : 1.38,
    }),
  );

  // Glowing molten flame-holder ring tucked deep inside the engine throat
  const flameHolderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c1108,
      metalness: 0.80,
      roughness: 0.34,
      emissive: 0xff4c12,
      emissiveIntensity: 1.65,
    }),
  );

  const visorGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x060b14,
      metalness: 0.45,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      emissive: 0x0b1522,
      emissiveIntensity: 0.24,
      envMapIntensity: isSoftwareGl ? 0.88 : 1.48,
    }),
  );

  // Thin crisp crimson lip rim glow (used ONLY on the sharp beveled inner edge of the tail duct!)
  const crimsonRimMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xc81c0a,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
  );

  // Soft feathered radial glow material (NEVER produces sharp square/rectangular pale orange edges!)
  const softGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: softGlowMap,
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Soft feathered silver-white inner glow exclusively for the 2 outer hollow intake scoops
  const outerSilverGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: softGlowMap,
      color: 0xdce6f7,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Subtle hazy backlight halo immediately behind the 4 horizontal airfoil vanes
  const outerHazeGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: softGlowMap,
      color: 0xc8d8f0,
      transparent: true,
      opacity: 0.09,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Dedicated brighter blade material for the 2 FRONT spinning intake fans
  const frontBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      metalness: 0.88,
      roughness: 0.20,
      emissive: 0xe2e8f0,
      emissiveIntensity: 2.35,
    }),
  );

  const frontIntakeGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: softGlowMap,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const turbineBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x483230,
      metalness: 0.88,
      roughness: 0.22,
      emissive: 0xe63c0d,
      emissiveIntensity: 1.65,
    }),
  );

  // Aux micro-turbine metallic blade material (brighter titanium contrast so spinning blades pop!)
  const auxBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x826c68,
      metalness: 0.94,
      roughness: 0.19,
      emissive: 0xff5a1a,
      emissiveIntensity: 1.15,
    }),
  );

  const turbineGlowShader = trackMat(createRadialTurbineGlowShader());
  const plumeCoreShader = trackMat(createRealisticPlumeShader('core'));
  const plumeMidShader = trackMat(createRealisticPlumeShader('mid'));
  const plumeOuterShader = trackMat(createRealisticPlumeShader('outer'));
  const plumeFinShader = trackMat(createExhaustCoreFinShader());
  const plumeSparksShader = trackMat(createExhaustSparksShader());

  const turbineRotors: THREE.Object3D[] = [];
  const auxFanRotors: THREE.Object3D[] = [];
  const mainPlumeGroups: THREE.Group[] = [];
  const auxPlumeGroups: THREE.Group[] = [];

  // ── Modular LE Variant Groups (instant 0ms switching, zero leaks!) ──────────
  const hullGroups: Record<GunmetalHullId, THREE.Group> = {
    valkyrie: new THREE.Group(),
    razor: new THREE.Group(),
    aegis: new THREE.Group(),
    phantom: new THREE.Group(),
  };
  const wingGroups: Record<GunmetalWingId, THREE.Group> = {
    swept_le: new THREE.Group(),
    gull_crank: new THREE.Group(),
    forward_canard: new THREE.Group(),
    split_delta: new THREE.Group(),
  };
  const tailGroups: Record<GunmetalTailId, THREE.Group> = {
    serrated_le: new THREE.Group(),
    twin_scimitar: new THREE.Group(),
    v_cant_low: new THREE.Group(),
    quad_x_vane: new THREE.Group(),
  };
  const engineGroups: Record<GunmetalEngineId, THREE.Group> = {
    twin_vector_le: new THREE.Group(),
    chevron_stealth: new THREE.Group(),
    hex_diamond: new THREE.Group(),
    halo_ring: new THREE.Group(),
  };
  (Object.keys(hullGroups) as GunmetalHullId[]).forEach((k) => {
    hullGroups[k].name = `le_hull_${k}`;
    hullGroups[k].visible = k === 'valkyrie';
    root.add(hullGroups[k]);
  });
  (Object.keys(wingGroups) as GunmetalWingId[]).forEach((k) => {
    wingGroups[k].name = `le_wing_${k}`;
    wingGroups[k].visible = k === 'swept_le';
    root.add(wingGroups[k]);
  });
  (Object.keys(tailGroups) as GunmetalTailId[]).forEach((k) => {
    tailGroups[k].name = `le_tail_${k}`;
    tailGroups[k].visible = k === 'serrated_le';
    root.add(tailGroups[k]);
  });
  (Object.keys(engineGroups) as GunmetalEngineId[]).forEach((k) => {
    engineGroups[k].name = `le_engine_${k}`;
    engineGroups[k].visible = k === 'twin_vector_le';
    root.add(engineGroups[k]);
  });
  const wingFlapPairs: Array<{ left: THREE.Object3D; right: THREE.Object3D }> = [];
  const hullV = hullGroups.valkyrie;
  const wingSw = wingGroups.swept_le;
  const engTv = engineGroups.twin_vector_le;
  const tailSr = tailGroups.serrated_le;

  const makeFuselageRing = (
    z: number,
    wDeck: number,
    wChine: number,
    wBelly: number,
    yCrown: number,
    yShoulder: number,
    yChine: number,
    yBelly: number,
    yKeel: number,
  ): Vec3Tuple[] => [
    [wChine, yChine, z],
    [wDeck * 1.08, yShoulder * 0.45 + yChine * 0.55, z],
    [wDeck, yShoulder, z],
    [wDeck * 0.52, yCrown * 0.90 + yShoulder * 0.10, z],
    [0.0, yCrown, z],
    [-wDeck * 0.52, yCrown * 0.90 + yShoulder * 0.10, z],
    [-wDeck, yShoulder, z],
    [-wDeck * 1.08, yShoulder * 0.45 + yChine * 0.55, z],
    [-wChine, yChine, z],
    [-wBelly, yBelly, z],
    [-wBelly * 0.44, yKeel * 0.88 + yBelly * 0.12, z],
    [0.0, yKeel, z],
    [wBelly * 0.44, yKeel * 0.88 + yBelly * 0.12, z],
    [wBelly, yBelly, z],
  ];

  // ── 1. Silky-Smooth Beveled Multi-Station Lofted Main Fuselage & Belly Keel ─
  const fuselageKeyStations: Vec3Tuple[][] = [
    makeFuselageRing(1.90, 0.23, 0.34, 0.25, 0.16, 0.10, -0.02, -0.14, -0.18),
    makeFuselageRing(1.66, 0.31, 0.46, 0.33, 0.26, 0.18, -0.01, -0.19, -0.25),
    makeFuselageRing(1.36, 0.38, 0.61, 0.44, 0.37, 0.27, 0.01, -0.25, -0.33),
    makeFuselageRing(0.92, 0.44, 0.78, 0.56, 0.43, 0.32, 0.02, -0.30, -0.40),
    makeFuselageRing(0.38, 0.48, 0.96, 0.68, 0.44, 0.32, 0.02, -0.33, -0.43),
    makeFuselageRing(-0.22, 0.52, 1.08, 0.74, 0.42, 0.29, 0.01, -0.32, -0.41),
    makeFuselageRing(-0.84, 0.50, 1.04, 0.68, 0.38, 0.26, 0.01, -0.28, -0.36),
    makeFuselageRing(-1.40, 0.48, 0.94, 0.62, 0.33, 0.23, 0.00, -0.23, -0.28),
    makeFuselageRing(-1.80, 0.40, 0.78, 0.50, 0.26, 0.18, -0.01, -0.18, -0.22),
  ];
  const fuselageSmooth = filletStationsRings3D(subdivideStationsSmooth(fuselageKeyStations, 2), 0.18, 1);
  const fuselageMesh = new THREE.Mesh(
    trackGeo(buildLoftedClosedMesh(fuselageSmooth, true, true, 42, 0.44)),
    gunmetalMainMat,
  );
  fuselageMesh.castShadow = true;
  fuselageMesh.receiveShadow = true;
  root.add(fuselageMesh);

  // Smooth sculpted dark armored belly keel + ventral strake ribs
  const keelKeyStations: Vec3Tuple[][] = [
    makeFuselageRing(1.48, 0.15, 0.19, 0.13, -0.20, -0.22, -0.24, -0.29, -0.31),
    makeFuselageRing(0.84, 0.28, 0.36, 0.24, -0.27, -0.29, -0.34, -0.42, -0.49),
    makeFuselageRing(0.06, 0.34, 0.43, 0.28, -0.28, -0.30, -0.36, -0.45, -0.52),
    makeFuselageRing(-0.80, 0.26, 0.35, 0.22, -0.25, -0.27, -0.32, -0.39, -0.44),
    makeFuselageRing(-1.46, 0.18, 0.24, 0.16, -0.19, -0.21, -0.24, -0.27, -0.29),
  ];
  const keelMesh = new THREE.Mesh(
    trackGeo(
      buildLoftedClosedMesh(
        filletStationsRings3D(subdivideStationsSmooth(keelKeyStations, 2), 0.18, 1),
        true,
        true,
        38,
        0.50,
      ),
    ),
    gunmetalDarkMat,
  );
  keelMesh.castShadow = true;
  keelMesh.receiveShadow = true;
  root.add(keelMesh);

  // Raised longitudinal belly rib strakes (extra tactile underside detail)
  const ribStrakeGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.045, 1.56));
  for (const s of [-1, 1] as const) {
    const strake = new THREE.Mesh(ribStrakeGeo, titaniumBevelMat);
    strake.position.set(s * 0.22, -0.44, -0.02);
    strake.rotation.x = 0.02;
    hullV.add(strake);
  }

  // ── 2. Refined Shorter Ogive Nose Cone, Compact Pitot, Sleek Spikes & Slim Side Fins ──
  const nosePts = [
    new THREE.Vector2(0.004, 0.0),
    new THREE.Vector2(0.042, 0.09),
    new THREE.Vector2(0.115, 0.22),
    new THREE.Vector2(0.198, 0.38),
    new THREE.Vector2(0.272, 0.54),
    new THREE.Vector2(0.324, 0.68),
    new THREE.Vector2(0.344, 0.74),
    new THREE.Vector2(0.0, 0.74), // sealed base cap
  ];
  const noseConeGeo = trackGeo(new THREE.LatheGeometry(nosePts, 48));
  noseConeGeo.rotateX(-Math.PI * 0.5);
  noseConeGeo.scale(1.04, 0.64, 1.0);
  const noseCone = new THREE.Mesh(noseConeGeo, titaniumBevelMat);
  noseCone.position.set(0, -0.01, 2.62);
  noseCone.castShadow = true;
  noseCone.receiveShadow = true;
  hullV.add(noseCone);

  // Crisp compact pitot needle (proportioned tightly to the refined nose)
  const pitotPts = [
    new THREE.Vector2(0.003, 0.0),
    new THREE.Vector2(0.009, 0.14),
    new THREE.Vector2(0.018, 0.25),
    new THREE.Vector2(0.032, 0.29),
    new THREE.Vector2(0.0, 0.29),
  ];
  const pitotGeo = trackGeo(new THREE.LatheGeometry(pitotPts, 24));
  pitotGeo.rotateX(-Math.PI * 0.5);
  const pitot = new THREE.Mesh(pitotGeo, titaniumBevelMat);
  pitot.position.set(0, -0.01, 2.89);
  hullV.add(pitot);

  // Sleek beveled collar ring merging nose cone seamlessly into forward hull (zero gap!)
  const collarPts = [
    new THREE.Vector2(0.335, 0.0),
    new THREE.Vector2(0.362, 0.05),
    new THREE.Vector2(0.388, 0.12),
    new THREE.Vector2(0.395, 0.20),
    new THREE.Vector2(0.0, 0.20),
  ];
  const noseCollarGeo = trackGeo(new THREE.LatheGeometry(collarPts, 44));
  noseCollarGeo.rotateX(-Math.PI * 0.5);
  noseCollarGeo.scale(1.04, 0.64, 1.0);
  const noseCollar = new THREE.Mesh(noseCollarGeo, gunmetalDarkMat);
  noseCollar.position.set(0, -0.01, 1.98);
  hullV.add(noseCollar);

  // Machined trim ring fillet hugging the nose seam
  const noseBevelRingGeo = trackGeo(new THREE.TorusGeometry(0.348, 0.018, 10, 44));
  noseBevelRingGeo.scale(1.04, 0.64, 1.0);
  const noseBevelRing = new THREE.Mesh(noseBevelRingGeo, titaniumBevelMat);
  noseBevelRing.position.set(0, -0.01, 1.90);
  hullV.add(noseBevelRing);

  // Twin sleek tucked diamond-section nose sensor spikes
  const noseSpikeStations: Vec3Tuple[][] = [
    [
      [0.34, -0.01, 2.26],
      [0.332, -0.002, 2.26],
      [0.324, -0.01, 2.26],
      [0.332, -0.018, 2.26],
    ],
    [
      [0.36, -0.018, 1.94],
      [0.332, 0.014, 1.94],
      [0.304, -0.018, 1.94],
      [0.332, -0.048, 1.94],
    ],
  ];
  addSymmetricLoft(buildLoftedClosedMesh(noseSpikeStations, true, true, 28, 0.8), titaniumBevelMat, hullV);

  // Slim lateral side sensor blades flanking the collar
  const sideAntennaGeo = buildAirfoilWingLoft(
    [
      { x: 0.34, zLead: 1.88, zTrail: 1.76, yCenter: -0.02, thickness: 0.028, camber: 0.0 },
      { x: 0.49, zLead: 1.84, zTrail: 1.76, yCenter: -0.01, thickness: 0.014, camber: 0.0 },
    ],
    30,
    0.8,
  );
  addSymmetricLoft(sideAntennaGeo, gunmetalMainMat, hullV);

  const antCapGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.036, 0.09));
  for (const s of [-1, 1] as const) {
    const cap = new THREE.Mesh(antCapGeo, titaniumBevelMat);
    cap.position.set(s * 0.495, -0.01, 1.80);
    hullV.add(cap);
  }

  // ── 3. Recessed Curved Visor, Watertight Arched Brow, Spine & Beveled Cheek Bolsters ──
  const visorStations: Vec3Tuple[][] = [
    [
      [0.22, 0.14, 1.82],
      [0.13, 0.23, 1.84],
      [0.0, 0.25, 1.85],
      [-0.13, 0.23, 1.84],
      [-0.22, 0.14, 1.82],
      [-0.18, 0.10, 1.80],
      [0.18, 0.10, 1.80],
    ],
    [
      [0.27, 0.20, 1.56],
      [0.15, 0.29, 1.58],
      [0.0, 0.31, 1.59],
      [-0.15, 0.29, 1.58],
      [-0.27, 0.20, 1.56],
      [-0.21, 0.15, 1.55],
      [0.21, 0.15, 1.55],
    ],
  ];
  root.add(
    new THREE.Mesh(
      trackGeo(buildLoftedClosedMesh(filletStationsRings3D(visorStations, 0.16, 1), true, true, 44, 0.6)),
      visorGlassMat,
    ),
  );

  // FIXED: Watertight manifold thick arched armored brow hood (ZERO concave cap folding/transparency!)
  const browArchStations = [
    {
      outer: [
        [0.30, 0.16, 1.79],
        [0.24, 0.24, 1.76],
        [0.14, 0.30, 1.73],
        [0.0, 0.33, 1.72],
        [-0.14, 0.30, 1.73],
        [-0.24, 0.24, 1.76],
        [-0.30, 0.16, 1.79],
      ] as Vec3Tuple[],
      inner: [
        [0.22, 0.14, 1.75],
        [0.18, 0.20, 1.73],
        [0.10, 0.25, 1.70],
        [0.0, 0.27, 1.69],
        [-0.10, 0.25, 1.70],
        [-0.18, 0.20, 1.73],
        [-0.22, 0.14, 1.75],
      ] as Vec3Tuple[],
    },
    {
      outer: [
        [0.35, 0.21, 1.56],
        [0.28, 0.30, 1.54],
        [0.16, 0.37, 1.52],
        [0.0, 0.39, 1.51],
        [-0.16, 0.37, 1.52],
        [-0.28, 0.30, 1.54],
        [-0.35, 0.21, 1.56],
      ] as Vec3Tuple[],
      inner: [
        [0.25, 0.16, 1.54],
        [0.20, 0.23, 1.53],
        [0.11, 0.28, 1.51],
        [0.0, 0.30, 1.50],
        [-0.11, 0.28, 1.51],
        [-0.20, 0.23, 1.53],
        [-0.25, 0.16, 1.54],
      ] as Vec3Tuple[],
    },
    {
      outer: [
        [0.40, 0.24, 1.32],
        [0.31, 0.34, 1.31],
        [0.18, 0.41, 1.30],
        [0.0, 0.44, 1.29],
        [-0.18, 0.41, 1.30],
        [-0.31, 0.34, 1.31],
        [-0.40, 0.24, 1.32],
      ] as Vec3Tuple[],
      inner: [
        [0.28, 0.18, 1.31],
        [0.22, 0.25, 1.31],
        [0.12, 0.31, 1.30],
        [0.0, 0.33, 1.29],
        [-0.12, 0.31, 1.30],
        [-0.22, 0.25, 1.31],
        [-0.28, 0.18, 1.31],
      ] as Vec3Tuple[],
    },
  ];
  const browMesh = new THREE.Mesh(
    trackGeo(buildThickArchedShell(browArchStations, 38, 0.55)),
    gunmetalMainMat,
  );
  browMesh.castShadow = true;
  browMesh.receiveShadow = true;
  hullV.add(browMesh);

  // Beveled canopy frame rails bridging visor edges cleanly into the forward hull deck
  const browBolsterStations: Vec3Tuple[][] = [
    [
      [0.31, 0.16, 1.80],
      [0.28, 0.22, 1.78],
      [0.21, 0.19, 1.76],
      [0.24, 0.11, 1.78],
    ],
    [
      [0.40, 0.22, 1.48],
      [0.35, 0.29, 1.46],
      [0.26, 0.26, 1.45],
      [0.30, 0.16, 1.48],
    ],
    [
      [0.44, 0.24, 1.24],
      [0.38, 0.32, 1.22],
      [0.28, 0.29, 1.22],
      [0.32, 0.18, 1.24],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(filletStationsRings3D(browBolsterStations, 0.22, 1), true, true, 36, 0.6),
    titaniumBevelMat,
    hullV,
  );

  // Smooth beveled lofted hexagonal stepped dorsal spine sweeping cleanly aft
  const spineKeyStations: Vec3Tuple[][] = [
    makeFuselageRing(1.34, 0.25, 0.30, 0.26, 0.45, 0.42, 0.35, 0.30, 0.28),
    makeFuselageRing(0.84, 0.29, 0.36, 0.30, 0.50, 0.46, 0.38, 0.32, 0.30),
    makeFuselageRing(0.20, 0.27, 0.34, 0.27, 0.49, 0.45, 0.36, 0.30, 0.28),
    makeFuselageRing(-0.56, 0.21, 0.27, 0.22, 0.44, 0.40, 0.32, 0.26, 0.24),
    makeFuselageRing(-1.42, 0.15, 0.22, 0.16, 0.36, 0.32, 0.25, 0.20, 0.18),
  ];
  const spineMesh = new THREE.Mesh(
    trackGeo(
      buildLoftedClosedMesh(
        filletStationsRings3D(subdivideStationsSmooth(spineKeyStations, 2), 0.18, 1),
        true,
        true,
        36,
        0.52,
      ),
    ),
    gunmetalMainMat,
  );
  spineMesh.castShadow = true;
  hullV.add(spineMesh);

  // Central spine armored hatch cap + raised locking ribs (corner-beveled)
  const hatchStations: Vec3Tuple[][] = [
    makeFuselageRing(0.56, 0.12, 0.16, 0.15, 0.53, 0.51, 0.47, 0.44, 0.43),
    makeFuselageRing(0.08, 0.14, 0.18, 0.17, 0.54, 0.52, 0.47, 0.44, 0.43),
    makeFuselageRing(-0.20, 0.10, 0.14, 0.13, 0.49, 0.47, 0.43, 0.40, 0.39),
  ];
  hullV.add(
    new THREE.Mesh(
      trackGeo(buildLoftedClosedMesh(filletStationsRings3D(hatchStations, 0.20, 1), true, true, 32, 0.65)),
      titaniumBevelMat,
    ),
  );

  // Sculpted dorsal coolant pipes & clamp straps flanking the mid-spine
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 1.38, 12));
  pipeGeo.rotateX(Math.PI * 0.5);
  const strapGeo = trackGeo(new THREE.TorusGeometry(0.028, 0.008, 6, 12));
  for (const s of [-1, 1] as const) {
    const pipe = new THREE.Mesh(pipeGeo, gunmetalDarkMat);
    pipe.position.set(s * 0.31, 0.42, 0.08);
    pipe.rotation.y = s * -0.04;
    pipe.rotation.x = 0.03;
    hullV.add(pipe);
    for (const sz of [-0.42, -0.06, 0.30, 0.58]) {
      const strap = new THREE.Mesh(strapGeo, titaniumBevelMat);
      strap.position.set(s * 0.31, 0.42 - sz * 0.03, sz);
      hullV.add(strap);
    }
  }

  // Forward flank louver gill vents + spine inspection grates
  const gillGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.056, 0.022));
  for (const s of [-1, 1] as const) {
    for (let gi = 0; gi < 6; gi++) {
      const gill = new THREE.Mesh(gillGeo, darkCavityMat);
      gill.position.set(s * (0.37 + gi * 0.015), 0.25 - gi * 0.005, 1.28 - gi * 0.048);
      gill.rotation.z = s * 0.42;
      gill.rotation.y = s * -0.22;
      hullV.add(gill);
    }
  }

  // Dramatic Interlocking Swept Chevron / Gull Shoulder Armor Strakes (chamfer-beveled rings!)
  const chevronStations: Vec3Tuple[][] = [
    [
      [0.36, 0.29, 1.04],
      [0.44, 0.38, 1.00],
      [0.34, 0.41, 0.92],
      [0.24, 0.32, 0.94],
      [0.28, 0.19, 1.02],
    ],
    [
      [0.74, 0.25, 0.42],
      [0.86, 0.37, 0.36],
      [0.64, 0.42, 0.24],
      [0.39, 0.34, 0.28],
      [0.44, 0.14, 0.40],
    ],
    [
      [1.28, 0.14, -0.36],
      [1.36, 0.27, -0.44],
      [0.98, 0.34, -0.58],
      [0.50, 0.28, -0.52],
      [0.56, 0.08, -0.36],
    ],
    [
      [1.06, 0.12, -0.84],
      [1.12, 0.22, -0.88],
      [0.76, 0.27, -0.96],
      [0.40, 0.22, -0.90],
      [0.46, 0.05, -0.84],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(
      filletStationsRings3D(subdivideStationsSmooth(chevronStations, 2), 0.22, 1),
      true,
      true,
      36,
      0.48,
    ),
    gunmetalMainMat,
    hullV,
  );

  // Sharp beveled titanium edge ridge along each chevron strake bevel
  const chevRimStations: Vec3Tuple[][] = [
    [
      [0.45, 0.38, 1.00],
      [0.38, 0.39, 0.98],
      [0.36, 0.35, 0.94],
      [0.42, 0.34, 0.96],
    ],
    [
      [0.87, 0.37, 0.36],
      [0.74, 0.40, 0.34],
      [0.70, 0.35, 0.30],
      [0.82, 0.32, 0.32],
    ],
    [
      [1.36, 0.27, -0.44],
      [1.18, 0.29, -0.44],
      [1.14, 0.24, -0.48],
      [1.30, 0.22, -0.48],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(filletStationsRings3D(chevRimStations, 0.22, 1), true, true, 32, 0.65),
    titaniumBevelMat,
    hullV,
  );

  // Twin ribbed cylindrical dorsal actuator pods flanking the aft spine + recessed mechanical bays
  const dPodProfile = [
    new THREE.Vector2(0.0, -0.28),
    new THREE.Vector2(0.068, -0.26),
    new THREE.Vector2(0.072, -0.18),
    new THREE.Vector2(0.088, -0.17),
    new THREE.Vector2(0.088, -0.12),
    new THREE.Vector2(0.072, -0.11),
    new THREE.Vector2(0.074, 0.08),
    new THREE.Vector2(0.090, 0.09),
    new THREE.Vector2(0.090, 0.14),
    new THREE.Vector2(0.072, 0.15),
    new THREE.Vector2(0.070, 0.24),
    new THREE.Vector2(0.042, 0.28),
    new THREE.Vector2(0.0, 0.28),
  ];
  const dPodGeo = trackGeo(new THREE.LatheGeometry(dPodProfile, 28));
  dPodGeo.rotateX(Math.PI * 0.5);
  for (const s of [-1, 1] as const) {
    const pod = new THREE.Mesh(dPodGeo, gunmetalDarkMat);
    pod.position.set(s * 0.40, 0.26, -0.96);
    pod.castShadow = true;
    hullV.add(pod);
    const tipPort = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.042, 16)), darkCavityMat);
    tipPort.position.set(s * 0.40, 0.26, -1.245);
    tipPort.rotation.y = Math.PI;
    hullV.add(tipPort);

    const saddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.44)), scorchedMetalMat);
    saddle.position.set(s * 0.40, 0.20, -0.96);
    hullV.add(saddle);
  }

  // Sleek beveled centerline dorsal aft spine needle sticking straight rearward between engines
  const aftSpineStations: Vec3Tuple[][] = [
    [
      [0.055, 0.16, -0.94],
      [0.0, 0.42, -1.04],
      [-0.055, 0.16, -0.94],
      [0.0, 0.06, -0.92],
    ],
    [
      [0.028, 0.15, -1.52],
      [0.0, 0.34, -1.60],
      [-0.028, 0.15, -1.52],
      [0.0, 0.08, -1.50],
    ],
    [
      [0.008, 0.15, -2.08],
      [0.0, 0.19, -2.10],
      [-0.008, 0.15, -2.08],
      [0.0, 0.13, -2.06],
    ],
  ];
  hullV.add(
    new THREE.Mesh(
      trackGeo(buildLoftedClosedMesh(filletStationsRings3D(aftSpineStations, 0.18, 1), true, true, 32, 0.7)),
      titaniumBevelMat,
    ),
  );

  // ── 4. TRUE Flat Circular-Spinning Radial Turbine Builder (ZERO wobble!) ───
  const buildRadialTurbine = (
    radius: number,
    bladeCount: number,
    isFront: boolean,
    isAux = false,
  ): THREE.Group => {
    const grp = new THREE.Group();
    const glowDisc = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(radius * 0.96, 40)),
      turbineGlowShader,
    );
    glowDisc.position.z = isFront ? -0.04 : 0.04;
    grp.add(glowDisc);

    const shroud = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(radius * 0.95, radius * 0.06, 12, 40)),
      isAux ? heatBluedMat : scorchedMetalMat,
    );
    grp.add(shroud);

    const rotor = new THREE.Group();
    const hubPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(radius * 0.19, radius * 0.20),
      new THREE.Vector2(radius * 0.26, radius * 0.34),
      new THREE.Vector2(0.0, radius * 0.34),
    ];
    const hubGeo = trackGeo(new THREE.LatheGeometry(hubPts, 24));
    hubGeo.rotateX(isFront ? Math.PI * 0.5 : -Math.PI * 0.5);
    const hub = new THREE.Mesh(hubGeo, isAux ? titaniumBevelMat : scorchedMetalMat);
    hub.position.z = isFront ? 0.05 : -0.05;
    rotor.add(hub);

    const bladeGeo = trackGeo(
      new THREE.BoxGeometry(radius * 0.72, radius * (isAux ? 0.058 : 0.040), radius * 0.075),
    );
    const bMat = isAux ? auxBladeMat : isFront ? frontBladeMat : turbineBladeMat;
    for (let bi = 0; bi < bladeCount; bi++) {
      const ang = (bi / bladeCount) * Math.PI * 2;
      const spoke = new THREE.Group();
      spoke.rotation.z = ang;
      const blade = new THREE.Mesh(bladeGeo, bMat);
      blade.position.set(radius * 0.54, 0, 0);
      blade.rotation.x = isFront ? 0.40 : -0.42;
      spoke.add(blade);
      rotor.add(spoke);
    }
    grp.add(rotor);
    if (isAux) auxFanRotors.push(rotor);
    else turbineRotors.push(rotor);
    return grp;
  };

  // ── 5. FOUR Beveled, Thick-Walled, Wedge-Tapered Hollow Wing-Root Air Intakes ─
  const rawWedgeDuctUnit: ReadonlyArray<[number, number]> = [
    [1.0, -0.15],
    [0.92, 0.50],
    [0.42, 0.90],
    [-0.25, 1.0],
    [-0.86, 0.88],
    [-1.0, 0.42],
    [-1.0, -0.45],
    [-0.82, -0.94],
    [-0.22, -1.0],
    [0.46, -0.92],
    [0.92, -0.58],
  ];
  // Chaikin-beveled corners turn sharp duct folds into smooth machined aerospace fillets!
  const wedgeDuctUnit = filletClosedRing2D(rawWedgeDuctUnit, 0.22, 1);

  // 5a. INNER WIDE TURBINE INTAKE — tall inboard blending into dorsal spine, tapering down outboard
  const innerDuctStations = [
    {
      outer: makeTaperedWedgeDuctRing(0.84, 0.05, 1.18, 0.42, 0.36, 0.22, wedgeDuctUnit, -0.22, 0.03),
      inner: makeTaperedWedgeDuctRing(0.84, 0.05, 1.16, 0.33, 0.27, 0.15, wedgeDuctUnit, -0.22, 0.03),
    },
    {
      outer: makeTaperedWedgeDuctRing(0.86, 0.06, 0.94, 0.47, 0.40, 0.24, wedgeDuctUnit, -0.15, 0.03),
      inner: makeTaperedWedgeDuctRing(0.86, 0.06, 0.94, 0.35, 0.29, 0.16, wedgeDuctUnit, -0.15, 0.03),
    },
    {
      outer: makeTaperedWedgeDuctRing(0.90, 0.06, 0.42, 0.49, 0.39, 0.23, wedgeDuctUnit, -0.06, 0.03),
      inner: makeTaperedWedgeDuctRing(0.90, 0.06, 0.42, 0.34, 0.28, 0.15, wedgeDuctUnit, -0.06, 0.03),
    },
    {
      outer: makeTaperedWedgeDuctRing(0.92, 0.05, -0.16, 0.43, 0.31, 0.18, wedgeDuctUnit, 0.0, 0.02),
      inner: makeTaperedWedgeDuctRing(0.92, 0.05, -0.16, 0.29, 0.21, 0.11, wedgeDuctUnit, 0.0, 0.02),
    },
  ];
  addSymmetricLoft(
    buildHollowSculptedDuct(innerDuctStations, true, true, 40, 0.50, 0.030),
    gunmetalMainMat,
  );

  // Rolled titanium leading-edge bezel lip hugging the inner intake mouth
  const innerLipStations = [
    {
      outer: makeTaperedWedgeDuctRing(0.84, 0.05, 1.205, 0.426, 0.366, 0.226, wedgeDuctUnit, -0.22, 0.03),
      inner: makeTaperedWedgeDuctRing(0.84, 0.05, 1.205, 0.336, 0.276, 0.156, wedgeDuctUnit, -0.22, 0.03),
    },
    {
      outer: makeTaperedWedgeDuctRing(0.845, 0.052, 1.11, 0.452, 0.386, 0.238, wedgeDuctUnit, -0.19, 0.03),
      inner: makeTaperedWedgeDuctRing(0.845, 0.052, 1.11, 0.332, 0.272, 0.154, wedgeDuctUnit, -0.19, 0.03),
    },
  ];
  addSymmetricLoft(
    buildHollowSculptedDuct(innerLipStations, true, true, 44, 0.65, 0.024),
    titaniumBevelMat,
  );

  // Root-blending shoulder gusset fairing closing seam between inner intake and central fuselage
  const intakeRootGusset: Vec3Tuple[][] = [
    [
      [0.64, 0.18, 1.08],
      [0.52, 0.32, 1.00],
      [0.36, 0.26, 1.02],
      [0.42, -0.14, 1.04],
      [0.64, -0.16, 1.06],
    ],
    [
      [0.74, 0.24, 0.36],
      [0.56, 0.36, 0.32],
      [0.40, 0.28, 0.34],
      [0.46, -0.20, 0.36],
      [0.74, -0.20, 0.38],
    ],
    [
      [0.72, 0.20, -0.34],
      [0.54, 0.30, -0.38],
      [0.38, 0.22, -0.36],
      [0.42, -0.18, -0.34],
      [0.72, -0.18, -0.32],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(filletStationsRings3D(intakeRootGusset, 0.22, 1), true, true, 38, 0.5),
    gunmetalDarkMat,
  );

  for (const s of [-1, 1] as const) {
    const tWrap = new THREE.Group();
    tWrap.position.set(s * 0.85, 0.045, 0.90);
    tWrap.rotation.y = s * -0.12;
    const backDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.205, 28)), darkCavityMat);
    backDisc.position.z = -0.09;
    tWrap.add(backDisc);
    tWrap.add(buildRadialTurbine(0.245, 22, true, false));

    const softIntakeGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.52, 0.40)),
      frontIntakeGlowMat,
    );
    softIntakeGlow.position.set(0, -0.01, 0.14);
    tWrap.add(softIntakeGlow);

    root.add(tWrap);
  }

  // 5b. OUTER DARK SCOOP — tall inboard wall mating inner intake, sloping sharply down into thin wing root!
  const outerDuctStations = [
    {
      outer: makeTaperedWedgeDuctRing(1.42, 0.03, 0.84, 0.36, 0.28, 0.12, wedgeDuctUnit, -0.30, 0.04),
      inner: makeTaperedWedgeDuctRing(1.42, 0.03, 0.82, 0.27, 0.20, 0.075, wedgeDuctUnit, -0.30, 0.04),
    },
    {
      outer: makeTaperedWedgeDuctRing(1.46, 0.03, 0.54, 0.43, 0.31, 0.13, wedgeDuctUnit, -0.22, 0.04),
      inner: makeTaperedWedgeDuctRing(1.46, 0.03, 0.54, 0.30, 0.21, 0.08, wedgeDuctUnit, -0.22, 0.04),
    },
    {
      outer: makeTaperedWedgeDuctRing(1.50, 0.02, -0.06, 0.44, 0.28, 0.11, wedgeDuctUnit, -0.12, 0.03),
      inner: makeTaperedWedgeDuctRing(1.50, 0.02, -0.06, 0.28, 0.18, 0.065, wedgeDuctUnit, -0.12, 0.03),
    },
    {
      outer: makeTaperedWedgeDuctRing(1.44, 0.01, -0.68, 0.32, 0.20, 0.08, wedgeDuctUnit, 0.0, 0.02),
      inner: makeTaperedWedgeDuctRing(1.44, 0.01, -0.68, 0.18, 0.11, 0.045, wedgeDuctUnit, 0.0, 0.02),
    },
  ];
  addSymmetricLoft(
    buildHollowSculptedDuct(outerDuctStations, true, true, 40, 0.48, 0.028),
    gunmetalDarkMat,
  );

  // Recessed contoured wedge baffle tucked strictly inside the outer duct bore (eliminates the 2 protruding flat black disks!)
  const outerBaffleStations: Vec3Tuple[][] = [
    makeTaperedWedgeDuctRing(1.48, 0.025, 0.08, 0.23, 0.14, 0.050, wedgeDuctUnit, -0.13, 0.03),
    makeTaperedWedgeDuctRing(1.48, 0.022, -0.10, 0.21, 0.125, 0.044, wedgeDuctUnit, -0.10, 0.03),
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(outerBaffleStations, true, true, 32, 0.5),
    darkCavityMat,
    root,
    false,
  );

  // Smooth horizontal airfoil-profiled intake guide vanes tucked cleanly inside both outer hollow ducts (NO boxes!)
  const outerVaneFracs = [-0.52, -0.17, 0.17, 0.52] as const;
  for (const vf of outerVaneFracs) {
    const xSpan = Math.sqrt(Math.max(0.28, 1.0 - vf * vf * 0.88)) * 0.89;
    const vaneStations = [-xSpan, -xSpan * 0.35, xSpan * 0.35, xSpan].map((px) => {
      const tOut = (px + 1.0) * 0.5;
      const localRy = 0.205 + (0.078 - 0.205) * tOut;
      const localCy = 0.03 - 0.04 * tOut;
      const x = 1.46 + px * 0.286;
      const zLead = 0.55 + px * 0.286 * -0.22;
      return {
        x,
        zLead,
        zTrail: zLead - 0.30,
        yCenter: localCy + vf * localRy * 0.90,
        thickness: 0.025 + (0.013 - 0.025) * tOut,
        camber: 0.055,
      };
    });
    addSymmetricLoft(buildAirfoilWingLoft(vaneStations, 38, 0.65), titaniumBevelMat, root, true);
  }

  // Soft misty silver-white inner glow & faint local backlight recessed behind the 4 horizontal airfoil vanes
  const outerDuctLights: THREE.PointLight[] = [];
  for (const s of [-1, 1] as const) {
    const silverHazeGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.50, 0.29)),
      outerHazeGlowMat,
    );
    silverHazeGlow.position.set(s * 1.46, 0.018, 0.21);
    silverHazeGlow.rotation.y = s * -0.18;
    silverHazeGlow.rotation.z = s * -0.08;
    root.add(silverHazeGlow);

    const silverBackGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.46, 0.25)),
      outerSilverGlowMat,
    );
    silverBackGlow.position.set(s * 1.455, 0.016, 0.15);
    silverBackGlow.rotation.y = s * -0.18;
    silverBackGlow.rotation.z = s * -0.08;
    root.add(silverBackGlow);

    const silverCoreGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.32, 0.16)),
      outerSilverGlowMat,
    );
    silverCoreGlow.position.set(s * 1.44, 0.02, 0.11);
    silverCoreGlow.rotation.y = s * -0.18;
    silverCoreGlow.rotation.z = s * -0.08;
    root.add(silverCoreGlow);

    if (!isSoftwareGl) {
      const innerLight = new THREE.PointLight(0xd4e2f8, 0.24, 0.90, 2.0);
      innerLight.position.set(s * 1.46, 0.02, 0.17);
      root.add(innerLight);
      outerDuctLights.push(innerLight);
    }
  }

  for (const s of [-1, 1] as const) {
    const creaseGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 0.42)), softGlowMat);
    creaseGlow.position.set(s * 1.15, -0.09, 0.46);
    creaseGlow.rotation.x = Math.PI * 0.5;
    root.add(creaseGlow);
  }

  // ── 6. Organic Curved LERX + True Airfoil Swept Wings + Blended Root Fillets ─
  const mainWingRightGeo = buildAirfoilWingLoft(
    [
      { x: 0.96, zLead: 0.34, zTrail: -1.24, yCenter: 0.03, thickness: 0.28, camber: 0.032 },
      { x: 1.48, zLead: 0.12, zTrail: -1.16, yCenter: 0.02, thickness: 0.21, camber: 0.026 },
      { x: 1.88, zLead: -0.22, zTrail: -1.32, yCenter: 0.01, thickness: 0.14, camber: 0.020 },
      { x: 2.34, zLead: -0.66, zTrail: -1.56, yCenter: 0.0, thickness: 0.098, camber: 0.016 },
      { x: 2.98, zLead: -1.16, zTrail: -1.80, yCenter: 0.0, thickness: 0.068, camber: 0.012 },
      { x: 3.66, zLead: -1.68, zTrail: -2.02, yCenter: 0.0, thickness: 0.044, camber: 0.008 },
    ],
    40,
    0.45,
  );
  addSymmetricLoft(mainWingRightGeo, gunmetalMainMat, wingSw);

  // Sculpted upper/lower wing-root blend fairing curving organically from wing root onto outer duct & hull
  const wingFilletGeo = buildAirfoilWingLoft(
    [
      { x: 0.86, zLead: 0.44, zTrail: -1.26, yCenter: 0.04, thickness: 0.36, camber: 0.015 },
      { x: 1.24, zLead: 0.28, zTrail: -1.18, yCenter: 0.03, thickness: 0.28, camber: 0.018 },
      { x: 1.62, zLead: -0.02, zTrail: -1.16, yCenter: 0.015, thickness: 0.19, camber: 0.015 },
    ],
    44,
    0.48,
  );
  addSymmetricLoft(wingFilletGeo, gunmetalMainMat, wingSw);

  const leCuffRightGeo = buildAirfoilWingLoft(
    [
      { x: 1.46, zLead: 0.16, zTrail: 0.02, yCenter: 0.03, thickness: 0.16, camber: 0.01 },
      { x: 1.88, zLead: -0.19, zTrail: -0.32, yCenter: 0.02, thickness: 0.12, camber: 0.01 },
      { x: 2.34, zLead: -0.64, zTrail: -0.76, yCenter: 0.01, thickness: 0.095, camber: 0.01 },
      { x: 3.66, zLead: -1.66, zTrail: -1.75, yCenter: 0.005, thickness: 0.052, camber: 0.008 },
    ],
    44,
    0.65,
  );
  addSymmetricLoft(leCuffRightGeo, titaniumBevelMat, wingSw);

  const wingArmorStepGeo = buildAirfoilWingLoft(
    [
      { x: 1.56, zLead: -0.52, zTrail: -1.06, yCenter: 0.09, thickness: 0.065, camber: 0.01 },
      { x: 2.26, zLead: -0.92, zTrail: -1.44, yCenter: 0.062, thickness: 0.052, camber: 0.01 },
      { x: 3.12, zLead: -1.52, zTrail: -1.78, yCenter: 0.044, thickness: 0.032, camber: 0.008 },
    ],
    32,
    0.55,
  );
  addSymmetricLoft(wingArmorStepGeo, gunmetalDarkMat, wingSw);

  // Heavy machined cylindrical hydraulic/actuator pods tucked inside the wing-root trailing bay
  const hydroPts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.072, -0.32),
    new THREE.Vector2(0.072, -0.22),
    new THREE.Vector2(0.094, -0.20),
    new THREE.Vector2(0.094, -0.14),
    new THREE.Vector2(0.078, -0.12),
    new THREE.Vector2(0.078, 0.08),
    new THREE.Vector2(0.098, 0.10),
    new THREE.Vector2(0.098, 0.16),
    new THREE.Vector2(0.080, 0.18),
    new THREE.Vector2(0.080, 0.30),
    new THREE.Vector2(0.055, 0.34),
    new THREE.Vector2(0.0, 0.34),
  ];
  const hydroBodyGeo = trackGeo(new THREE.LatheGeometry(hydroPts, 28));
  hydroBodyGeo.rotateX(Math.PI * 0.5);
  const pistonGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.52, 16));
  pistonGeo.rotateX(Math.PI * 0.5);
  const bellowsRingGeo = trackGeo(new THREE.TorusGeometry(0.042, 0.009, 8, 16));

  for (const s of [-1, 1] as const) {
    const hGrp = new THREE.Group();
    hGrp.position.set(s * 1.54, 0.11, -0.82);
    hGrp.rotation.y = s * -0.12;
    const cyl = new THREE.Mesh(hydroBodyGeo, gunmetalMainMat);
    cyl.castShadow = true;
    hGrp.add(cyl);
    const rod = new THREE.Mesh(pistonGeo, titaniumBevelMat);
    rod.position.set(s * 0.115, -0.025, 0.02);
    hGrp.add(rod);
    for (let bi = -2; bi <= 2; bi++) {
      const bRing = new THREE.Mesh(bellowsRingGeo, gunmetalDarkMat);
      bRing.position.set(s * 0.115, -0.025, bi * 0.055);
      hGrp.add(bRing);
    }
    wingSw.add(hGrp);
  }

  // Ultra-fine trailing-edge static-discharge wicks
  const wickGeo = trackGeo(new THREE.CylinderGeometry(0.003, 0.009, 0.22, 8));
  wickGeo.rotateX(Math.PI * 0.5);
  for (const s of [-1, 1] as const) {
    const wickCoords: Array<[number, number]> = [
      [2.54, -1.66],
      [2.80, -1.75],
      [3.06, -1.84],
      [3.32, -1.92],
      [3.56, -1.99],
    ];
    for (const [wx, wz] of wickCoords) {
      const wick = new THREE.Mesh(wickGeo, titaniumBevelMat);
      wick.position.set(s * wx, 0.0, wz - 0.10);
      wingSw.add(wick);
    }
  }

  // FIXED: Sleek dual-ended sharp conical wingtip pods — ASCENDING Y for outward solid normals!
  const tipPodPts = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.006, -0.57),
    new THREE.Vector2(0.066, -0.26),
    new THREE.Vector2(0.072, -0.24),
    new THREE.Vector2(0.072, 0.16),
    new THREE.Vector2(0.068, 0.18),
    new THREE.Vector2(0.006, 0.61),
    new THREE.Vector2(0.0, 0.62),
  ];
  const tipPodGeo = trackGeo(new THREE.LatheGeometry(tipPodPts, 36));
  tipPodGeo.rotateX(Math.PI * 0.5);
  const tipCollarGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.009, 8, 28));
  for (const s of [-1, 1] as const) {
    const tp = new THREE.Mesh(tipPodGeo, gunmetalMainMat);
    tp.position.set(s * 3.70, 0.0, -1.86);
    tp.castShadow = true;
    wingSw.add(tp);
    for (const cz of [0.16, -0.24]) {
      const tc = new THREE.Mesh(tipCollarGeo, titaniumBevelMat);
      tc.position.set(s * 3.70, 0.0, -1.86 + cz);
      wingSw.add(tc);
    }
  }

  // Articulated Trailing-Edge Flaps / Ailerons
  const createFlapPivot = (
    side: -1 | 1,
    parent: THREE.Object3D = wingSw,
    px = 2.52,
    py = 0.0,
    pz = -1.56,
    ry = -0.28,
    halfSpan = 0.62,
    trail = -0.22,
  ): THREE.Object3D => {
    const pivot = new THREE.Object3D();
    pivot.position.set(side * px, py, pz);
    pivot.rotation.y = side * ry;
    const fGeo = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: -halfSpan, zLead: 0.0, zTrail: trail, yCenter: 0, thickness: 0.056, camber: 0.0 },
          { x: halfSpan, zLead: 0.0, zTrail: trail * 0.82, yCenter: 0, thickness: 0.042, camber: 0.0 },
        ],
        28,
        0.55,
      ),
    );
    pivot.add(new THREE.Mesh(fGeo, gunmetalDarkMat));
    parent.add(pivot);
    return pivot;
  };
  wingFlapPairs.push({ left: createFlapPivot(-1), right: createFlapPivot(1) });

  // ── 7. Solid Watertight Twin Tail Engine Nozzles, Realistic Mach Exhausts & Flanking Micro-Turbines ─
  // Solid aft engine-bay bulkhead bridging fuselage tail seamlessly into both engine barrels (ZERO gap!)
  const engineBayBulkhead: Vec3Tuple[][] = [
    makeFuselageRing(-1.16, 0.68, 1.06, 0.72, 0.34, 0.24, 0.0, -0.24, -0.30),
    makeFuselageRing(-1.46, 0.80, 1.18, 0.82, 0.30, 0.20, -0.02, -0.24, -0.28),
    makeFuselageRing(-1.74, 0.74, 1.10, 0.76, 0.25, 0.16, -0.02, -0.22, -0.24),
  ];
  const bulkheadMesh = new THREE.Mesh(
    trackGeo(
      buildLoftedClosedMesh(
        filletStationsRings3D(subdivideStationsSmooth(engineBayBulkhead, 2), 0.18, 1),
        true,
        true,
        38,
        0.50,
      ),
    ),
    gunmetalDarkMat,
  );
  bulkheadMesh.castShadow = true;
  bulkheadMesh.receiveShadow = true;
  root.add(bulkheadMesh);

  // Solid centerline twin-engine splitter wedge closing the narrow valley between left & right nozzles
  const splitterStations: Vec3Tuple[][] = [
    [
      [0.18, 0.16, -1.24],
      [0.0, 0.26, -1.28],
      [-0.18, 0.16, -1.24],
      [-0.18, -0.20, -1.24],
      [0.0, -0.24, -1.24],
      [0.18, -0.20, -1.24],
    ],
    [
      [0.14, 0.12, -1.84],
      [0.0, 0.20, -1.88],
      [-0.14, 0.12, -1.84],
      [-0.12, -0.16, -1.84],
      [0.0, -0.19, -1.84],
      [0.12, -0.16, -1.84],
    ],
    [
      [0.05, 0.04, -2.14],
      [0.0, 0.08, -2.16],
      [-0.05, 0.04, -2.14],
      [-0.04, -0.08, -2.14],
      [0.0, -0.10, -2.14],
      [0.04, -0.08, -2.14],
    ],
  ];
  root.add(
    new THREE.Mesh(
      trackGeo(buildLoftedClosedMesh(filletStationsRings3D(splitterStations, 0.22, 1), true, true, 34, 0.60)),
      scorchedMetalMat,
    ),
  );

  // FIXED: Main Engine Outer Barrel — STRICTLY ASCENDING Y on outer wall + sealed front bulkhead!
  const barrelOuterPts = [
    new THREE.Vector2(0.34, -0.35),
    new THREE.Vector2(0.365, -0.39),
    new THREE.Vector2(0.398, -0.386),
    new THREE.Vector2(0.422, -0.33),
    new THREE.Vector2(0.436, -0.20),
    new THREE.Vector2(0.428, -0.10),
    new THREE.Vector2(0.450, 0.02),
    new THREE.Vector2(0.458, 0.16),
    new THREE.Vector2(0.452, 0.30),
    new THREE.Vector2(0.438, 0.44),
    new THREE.Vector2(0.418, 0.54),
    new THREE.Vector2(0.0, 0.54), // sealed front cap inside hull!
  ];
  const barrelOuterGeo = trackGeo(new THREE.LatheGeometry(barrelOuterPts, 48));
  barrelOuterGeo.rotateX(Math.PI * 0.5);

  // Separate solid inner combustion chamber liner — DESCENDING Y => exact INWARD normals facing bore!
  const barrelInnerPts = [
    new THREE.Vector2(0.0, 0.16), // rear-facing chamber backwall
    new THREE.Vector2(0.348, 0.16),
    new THREE.Vector2(0.356, 0.02),
    new THREE.Vector2(0.360, -0.14),
    new THREE.Vector2(0.348, -0.29),
    new THREE.Vector2(0.342, -0.352),
  ];
  const barrelInnerGeo = trackGeo(new THREE.LatheGeometry(barrelInnerPts, 40));
  barrelInnerGeo.rotateX(Math.PI * 0.5);

  const nozzleExitRingGeo = trackGeo(new THREE.TorusGeometry(0.376, 0.026, 12, 44));
  const nozzleClampBandGeo = trackGeo(new THREE.TorusGeometry(0.452, 0.016, 10, 44));
  const outerPetalGeo = trackGeo(new THREE.BoxGeometry(0.078, 0.026, 0.34));
  const innerSealPetalGeo = trackGeo(new THREE.BoxGeometry(0.064, 0.018, 0.30));
  const actuatorRodGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.38, 10));
  actuatorRodGeo.rotateX(Math.PI * 0.5);
  const actuatorBracketGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.044, 0.08));
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.024, 0.28));
  const flameHolderOuterGeo = trackGeo(new THREE.TorusGeometry(0.245, 0.012, 8, 32));
  const flameHolderInnerGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.010, 8, 24));

  // Realistic curved bell-shaped volumetric exhaust plume geometries (uv.y = 0 at nozzle -> 1 at tip!)
  const plumeOuterBellGeo = trackGeo(buildBellPlumeGeo(0.355, 2.05, 32));
  const plumeMidBellGeo = trackGeo(buildBellPlumeGeo(0.285, 1.68, 28));
  const plumeCoreBellGeo = trackGeo(buildBellPlumeGeo(0.185, 1.28, 24));
  const plumeFinGeo = trackGeo(new THREE.PlaneGeometry(0.56, 1.62));
  plumeFinGeo.translate(0, 0.81, 0);
  plumeFinGeo.rotateX(-Math.PI * 0.5);

  const buildSparkStream = (count: number, maxR: number): THREE.Points => {
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const angles = new Float32Array(count);
    const radii = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      seeds[i] = hash2d(i * 1.37, 4.91);
      angles[i] = hash2d(i * 2.13, 8.77) * Math.PI * 2;
      radii[i] = 0.03 + hash2d(i * 3.19, 1.23) * maxR;
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    const pts = new THREE.Points(geo, plumeSparksShader);
    pts.frustumCulled = false;
    return pts;
  };

  for (const s of [-1, 1] as const) {
    const eGrp = new THREE.Group();
    eGrp.position.set(s * 0.54, -0.02, -1.78);

    // Watertight thick outer casing + dark recessed inner chamber liner
    const barrelOuter = new THREE.Mesh(barrelOuterGeo, scorchedMetalMat);
    barrelOuter.castShadow = true;
    barrelOuter.receiveShadow = true;
    const barrelInner = new THREE.Mesh(barrelInnerGeo, darkCavityMat);
    eGrp.add(barrelOuter, barrelInner);

    // Machined heat-blued exit rim lip + two heavy reinforcement clamp bands
    const exitLip = new THREE.Mesh(nozzleExitRingGeo, heatBluedMat);
    exitLip.position.z = -0.372;
    eGrp.add(exitLip);
    for (const bz of [0.06, 0.28]) {
      const band = new THREE.Mesh(nozzleClampBandGeo, titaniumBevelMat);
      band.position.z = bz;
      eGrp.add(band);
    }

    // Double-layered overlapping variable-geometry turkey-feather petals (ZERO gap between petals!)
    for (let pi = 0; pi < 18; pi++) {
      const ang = (pi / 18) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      const outerPetal = new THREE.Mesh(outerPetalGeo, pi % 2 === 0 ? gunmetalDarkMat : scorchedMetalMat);
      outerPetal.position.set(ca * 0.402, sa * 0.402, -0.23);
      outerPetal.rotation.z = ang + Math.PI * 0.5;
      outerPetal.rotation.x = 0.095;
      outerPetal.castShadow = true;
      eGrp.add(outerPetal);

      // Interleaved inner seal flap rotated half a step
      const angMid = ((pi + 0.5) / 18) * Math.PI * 2;
      const innerPetal = new THREE.Mesh(innerSealPetalGeo, heatBluedMat);
      innerPetal.position.set(Math.cos(angMid) * 0.366, Math.sin(angMid) * 0.366, -0.21);
      innerPetal.rotation.z = angMid + Math.PI * 0.5;
      innerPetal.rotation.x = 0.085;
      eGrp.add(innerPetal);

      const rib = new THREE.Mesh(ribGeo, titaniumBevelMat);
      rib.position.set(ca * 0.452, sa * 0.452, 0.14);
      rib.rotation.z = ang + Math.PI * 0.5;
      eGrp.add(rib);
    }

    // 12 radial hydraulic nozzle-actuator pushrods & mounting brackets
    for (let ai = 0; ai < 12; ai++) {
      const ang = (ai / 12) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rod = new THREE.Mesh(actuatorRodGeo, titaniumBevelMat);
      rod.position.set(ca * 0.458, sa * 0.458, -0.02);
      rod.rotation.z = ang;
      rod.rotation.x = 0.06;
      eGrp.add(rod);

      const br = new THREE.Mesh(actuatorBracketGeo, gunmetalDarkMat);
      br.position.set(ca * 0.462, sa * 0.462, 0.16);
      br.rotation.z = ang + Math.PI * 0.5;
      eGrp.add(br);
    }

    // Glowing concentric afterburner flame-holder rings inside the deep nozzle throat
    const fh1 = new THREE.Mesh(flameHolderOuterGeo, flameHolderMat);
    fh1.position.z = -0.22;
    const fh2 = new THREE.Mesh(flameHolderInnerGeo, flameHolderMat);
    fh2.position.z = -0.20;
    eGrp.add(fh1, fh2);

    // 24-blade crisp flat-spinning radial turbine facing straight aft (-Z)
    const aftTurb = buildRadialTurbine(0.338, 24, false, false);
    aftTurb.position.z = -0.10;
    eGrp.add(aftTurb);

    // Hyper-realistic 4-layer volumetric afterburner exhaust group
    const plumeGrp = new THREE.Group();
    plumeGrp.position.z = -0.35;

    const pOuter = new THREE.Mesh(plumeOuterBellGeo, plumeOuterShader);
    const pMid = new THREE.Mesh(plumeMidBellGeo, plumeMidShader);
    const pCore = new THREE.Mesh(plumeCoreBellGeo, plumeCoreShader);
    const finA = new THREE.Mesh(plumeFinGeo, plumeFinShader);
    const finB = new THREE.Mesh(plumeFinGeo, plumeFinShader);
    finB.rotation.z = Math.PI * 0.5;
    const throatDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.33, 32)), turbineGlowShader);
    throatDisc.position.z = -0.01;
    throatDisc.rotation.y = Math.PI;
    const sparks = buildSparkStream(28, 0.24);

    plumeGrp.add(pOuter, pMid, pCore, finA, finB, throatDisc, sparks);
    eGrp.add(plumeGrp);
    mainPlumeGroups.push(plumeGrp);

    engTv.add(eGrp);
  }

  // ── 7b. Flanking Auxiliary Micro-Turbine Thruster Pods (1 beside EACH main exhaust!) ─
  const auxOuterPts = [
    new THREE.Vector2(0.132, -0.21),
    new THREE.Vector2(0.148, -0.235),
    new THREE.Vector2(0.168, -0.232),
    new THREE.Vector2(0.184, -0.19),
    new THREE.Vector2(0.192, -0.08),
    new THREE.Vector2(0.198, 0.06),
    new THREE.Vector2(0.194, 0.20),
    new THREE.Vector2(0.180, 0.30),
    new THREE.Vector2(0.0, 0.30), // sealed front cap inside nacelle!
  ];
  const auxOuterGeo = trackGeo(new THREE.LatheGeometry(auxOuterPts, 36));
  auxOuterGeo.rotateX(Math.PI * 0.5);

  const auxInnerPts = [
    new THREE.Vector2(0.0, 0.12),
    new THREE.Vector2(0.136, 0.12),
    new THREE.Vector2(0.140, -0.04),
    new THREE.Vector2(0.136, -0.16),
    new THREE.Vector2(0.132, -0.212),
  ];
  const auxInnerGeo = trackGeo(new THREE.LatheGeometry(auxInnerPts, 28));
  auxInnerGeo.rotateX(Math.PI * 0.5);

  const auxLipGeo = trackGeo(new THREE.TorusGeometry(0.156, 0.014, 10, 32));
  const auxPetalGeo = trackGeo(new THREE.BoxGeometry(0.040, 0.016, 0.18));
  const auxPylonGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.42));
  const auxPlumeOuterGeo = trackGeo(buildBellPlumeGeo(0.135, 0.92, 22));
  const auxPlumeCoreGeo = trackGeo(buildBellPlumeGeo(0.078, 0.62, 18));
  const auxFinGeo = trackGeo(new THREE.PlaneGeometry(0.24, 0.72));
  auxFinGeo.translate(0, 0.36, 0);
  auxFinGeo.rotateX(-Math.PI * 0.5);

  for (const s of [-1, 1] as const) {
    const aGrp = new THREE.Group();
    aGrp.position.set(s * 1.15, -0.03, -1.96);

    // Solid machined mounting pylon tying micro-turbine solidly to main engine & nacelle shroud
    const pylon = new THREE.Mesh(auxPylonGeo, gunmetalDarkMat);
    pylon.position.set(s * -0.12, 0.08, 0.18);
    aGrp.add(pylon);

    const aOuter = new THREE.Mesh(auxOuterGeo, gunmetalMainMat);
    aOuter.castShadow = true;
    aOuter.receiveShadow = true;
    const aInner = new THREE.Mesh(auxInnerGeo, darkCavityMat);
    const aLip = new THREE.Mesh(auxLipGeo, heatBluedMat);
    aLip.position.z = -0.222;
    aGrp.add(aOuter, aInner, aLip);

    // 12 crisp mini turkey-feather petals framing the micro-exhaust lip
    for (let pi = 0; pi < 12; pi++) {
      const ang = (pi / 12) * Math.PI * 2;
      const p = new THREE.Mesh(auxPetalGeo, pi % 2 === 0 ? titaniumBevelMat : scorchedMetalMat);
      p.position.set(Math.cos(ang) * 0.168, Math.sin(ang) * 0.168, -0.14);
      p.rotation.z = ang + Math.PI * 0.5;
      p.rotation.x = 0.08;
      aGrp.add(p);
    }

    // VISIBLE fast flat-spinning 14-blade micro-turbine fan rotor facing straight aft (-Z)
    const auxTurb = buildRadialTurbine(0.132, 14, false, true);
    auxTurb.position.z = -0.14;
    aGrp.add(auxTurb);

    // Matching scaled-down hyper-realistic volumetric exhaust flame
    const aPlumeGrp = new THREE.Group();
    aPlumeGrp.position.z = -0.22;
    const apOuter = new THREE.Mesh(auxPlumeOuterGeo, plumeMidShader);
    const apCore = new THREE.Mesh(auxPlumeCoreGeo, plumeCoreShader);
    const afA = new THREE.Mesh(auxFinGeo, plumeFinShader);
    const afB = new THREE.Mesh(auxFinGeo, plumeFinShader);
    afB.rotation.z = Math.PI * 0.5;
    aPlumeGrp.add(apOuter, apCore, afA, afB);
    aGrp.add(aPlumeGrp);
    auxPlumeGroups.push(aPlumeGrp);

    engTv.add(aGrp);
  }

  // EXACT Reference Outboard Stealth Nacelle Hood (upper half lifted slightly underneath both tail fins)
  const nacelleCrestStations: Vec3Tuple[][] = [
    [
      [1.46, 0.08, -1.04],
      [1.30, 0.30, -1.16],
      [1.12, 0.35, -1.20],
      [0.98, 0.22, -1.12],
      [0.98, -0.10, -1.06],
      [1.26, -0.14, -1.02],
    ],
    [
      [1.52, 0.11, -1.38],
      [1.34, 0.37, -1.42],
      [1.12, 0.42, -1.42],
      [0.96, 0.25, -1.36],
      [0.96, -0.14, -1.34],
      [1.30, -0.14, -1.34],
    ],
    [
      [1.44, 0.13, -1.86],
      [1.28, 0.35, -1.86],
      [1.14, 0.37, -1.84],
      [1.00, 0.24, -1.82],
      [1.04, 0.04, -1.82],
      [1.30, 0.04, -1.84],
    ],
    [
      [1.34, 0.14, -2.14],
      [1.24, 0.25, -2.14],
      [1.14, 0.26, -2.12],
      [1.06, 0.16, -2.10],
      [1.08, 0.06, -2.10],
      [1.26, 0.06, -2.12],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(
      filletStationsRings3D(subdivideStationsSmooth(nacelleCrestStations, 2), 0.20, 1),
      true,
      true,
      36,
      0.50,
    ),
    gunmetalMainMat,
  );

  // Forward-inboard sharp pentagonal hollow hood cavity (beveled corners + rolled thick lip!)
  const rawTrapCowlUnit: ReadonlyArray<[number, number]> = [
    [0.96, -0.94],
    [1.00, 0.10],
    [0.12, 1.00],
    [-0.90, 0.26],
    [-0.92, -0.92],
    [0.0, -0.96],
  ];
  const trapCowlUnit = filletClosedRing2D(rawTrapCowlUnit, 0.18, 1);

  const hoodOuterStations = [
    {
      outer: makeChamferedHexRing(1.13, 0.06, -1.04, 0.23, 0.21, trapCowlUnit, -0.14),
      inner: makeChamferedHexRing(1.13, 0.06, -1.04, 0.168, 0.152, trapCowlUnit, -0.14),
    },
    {
      outer: makeChamferedHexRing(1.14, 0.06, -1.36, 0.22, 0.20, trapCowlUnit, -0.10),
      inner: makeChamferedHexRing(1.14, 0.06, -1.36, 0.162, 0.145, trapCowlUnit, -0.10),
    },
  ];
  addSymmetricLoft(
    buildHollowSculptedDuct(hoodOuterStations, true, true, 36, 0.55, 0.022),
    gunmetalDarkMat,
  );

  // Thin crisp crimson emissive rim tracing strictly INSIDE the beveled mouth lip
  const crimsonLipStations = [
    {
      outer: makeChamferedHexRing(1.132, 0.06, -1.07, 0.166, 0.150, trapCowlUnit, -0.14),
      inner: makeChamferedHexRing(1.132, 0.06, -1.07, 0.144, 0.128, trapCowlUnit, -0.14),
    },
    {
      outer: makeChamferedHexRing(1.136, 0.06, -1.24, 0.162, 0.146, trapCowlUnit, -0.12),
      inner: makeChamferedHexRing(1.136, 0.06, -1.24, 0.140, 0.124, trapCowlUnit, -0.12),
    },
  ];
  addSymmetricLoft(
    buildHollowSculptedDuct(crimsonLipStations, true, false, 36, 0.6, 0.008),
    crimsonRimMat,
    root,
    false,
  );

  for (const s of [-1, 1] as const) {
    const plug = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.125, 20)), darkCavityMat);
    plug.position.set(s * 1.135, 0.06, -1.28);
    root.add(plug);

    const hoodGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.26, 0.22)), softGlowMat);
    hoodGlow.position.set(s * 1.135, 0.05, -1.16);
    root.add(hoodGlow);
  }

  // Sculpted dorsal fin root fillet boot cradling the swept vertical stabilizer base onto the raised nacelle crest
  const finBootStations: Vec3Tuple[][] = [
    [
      [1.20, 0.31, -0.96],
      [1.14, 0.41, -0.98],
      [1.06, 0.33, -0.96],
      [1.08, 0.27, -0.96],
    ],
    [
      [1.24, 0.31, -1.46],
      [1.16, 0.45, -1.46],
      [1.04, 0.35, -1.46],
      [1.08, 0.27, -1.46],
    ],
    [
      [1.20, 0.27, -1.86],
      [1.14, 0.37, -1.86],
      [1.06, 0.29, -1.86],
      [1.08, 0.23, -1.86],
    ],
  ];
  addSymmetricLoft(
    buildLoftedClosedMesh(filletStationsRings3D(finBootStations, 0.22, 1), true, true, 36, 0.55),
    gunmetalDarkMat,
    tailSr,
  );

  // EXACT Reference Tail Fin Blade (tall-tapered, serrated leading-edge actuator teeth, trailing needles!)
  const finBladeGeo = trackGeo(
    buildAirfoilWingLoft(
      [
        { x: 0.0, zLead: 0.42, zTrail: -0.26, yCenter: 0.0, thickness: 0.052, camber: 0.0 },
        { x: 0.44, zLead: -0.18, zTrail: -0.64, yCenter: 0.0, thickness: 0.030, camber: 0.0 },
        { x: 0.84, zLead: -0.72, zTrail: -0.90, yCenter: 0.0, thickness: 0.015, camber: 0.0 },
      ],
      34,
      0.58,
    ),
  );
  const finCrestGeo = trackGeo(
    buildAirfoilWingLoft(
      [
        { x: 0.0, zLead: 0.44, zTrail: 0.34, yCenter: 0.0, thickness: 0.042, camber: 0.0 },
        { x: 0.84, zLead: -0.70, zTrail: -0.76, yCenter: 0.0, thickness: 0.016, camber: 0.0 },
      ],
      38,
      0.7,
    ),
  );
  const finToothGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.024));
  const finWickGeo = trackGeo(new THREE.CylinderGeometry(0.002, 0.005, 0.14, 6));
  finWickGeo.rotateX(Math.PI * 0.5);

  for (const s of [-1, 1] as const) {
    const finGrp = new THREE.Group();
    finGrp.position.set(s * 1.13, 0.375, -1.36);
    finGrp.rotation.z = s === 1 ? 0.68 : Math.PI - 0.68;

    const blade = new THREE.Mesh(finBladeGeo, gunmetalMainMat);
    blade.castShadow = true;
    const edge = new THREE.Mesh(finCrestGeo, titaniumBevelMat);
    finGrp.add(blade, edge);

    const toothCount = 12;
    for (let ti = 0; ti < toothCount; ti++) {
      const f = (ti + 0.5) / toothCount;
      const tx = f * 0.78;
      const tz = THREE.MathUtils.lerp(0.41, -0.68, f);
      const tooth = new THREE.Mesh(finToothGeo, ti % 2 === 0 ? titaniumBevelMat : gunmetalDarkMat);
      tooth.position.set(tx, 0, tz);
      tooth.rotation.y = 0.72;
      finGrp.add(tooth);
    }

    for (const f of [0.35, 0.72]) {
      const wx = f * 0.84;
      const wz = THREE.MathUtils.lerp(-0.26, -0.90, f) - 0.07;
      const wMesh = new THREE.Mesh(finWickGeo, titaniumBevelMat);
      wMesh.position.set(wx, 0, wz);
      finGrp.add(wMesh);
    }

    tailSr.add(finGrp);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── 8. BESPOKE LE CUSTOM HULL VARIANTS (razor, aegis, phantom — zero boxes!) ─
  // ══════════════════════════════════════════════════════════════════════════
  // Helper: slim faceted spine/brow ridge builder reusing existing materials
  const buildFacetedNoseCone = (sides: number, scaleY = 0.60, len = 0.72): THREE.BufferGeometry => {
    const pts = [
      new THREE.Vector2(0.004, 0.0),
      new THREE.Vector2(0.068, len * 0.18),
      new THREE.Vector2(0.165, len * 0.44),
      new THREE.Vector2(0.268, len * 0.72),
      new THREE.Vector2(0.342, len),
      new THREE.Vector2(0.0, len),
    ];
    const g = trackGeo(new THREE.LatheGeometry(pts, sides));
    g.rotateX(-Math.PI * 0.5);
    g.scale(1.04, scaleY, 1.0);
    return g;
  };

  // Shared subtle underside twin ventral strake airfoils for alt hulls (sleek, NOT boxes!)
  const ventralStrakeGeo = buildAirfoilWingLoft(
    [
      { x: 0.21, zLead: 0.78, zTrail: -0.76, yCenter: -0.43, thickness: 0.030, camber: 0.0 },
      { x: 0.24, zLead: 0.56, zTrail: -0.62, yCenter: -0.48, thickness: 0.016, camber: 0.0 },
    ],
    24,
    0.7,
  );

  // ── 8a. HULL: RAZOR (Mũi Kiếm Dao — faceted chisel nose, twin dorsal splitters) ─
  {
    const h = hullGroups.razor;
    const rNose = new THREE.Mesh(buildFacetedNoseCone(6, 0.56, 0.74), titaniumBevelMat);
    rNose.position.set(0, -0.015, 2.62);
    rNose.castShadow = true;
    h.add(rNose);

    const rCollar = new THREE.Mesh(buildFacetedNoseCone(6, 0.58, 0.24), gunmetalDarkMat);
    rCollar.scale.set(1.16, 1.06, 1.0);
    rCollar.position.set(0, -0.015, 2.04);
    h.add(rCollar);

    // Twin razor forward whiskers flanking nose chisel
    const whiskerGeo = buildAirfoilWingLoft(
      [
        { x: 0.31, zLead: 2.18, zTrail: 1.84, yCenter: -0.015, thickness: 0.022, camber: 0.0 },
        { x: 0.50, zLead: 1.98, zTrail: 1.82, yCenter: -0.005, thickness: 0.010, camber: 0.0 },
      ],
      28,
      0.8,
    );
    addSymmetricLoft(whiskerGeo, titaniumBevelMat, h);

    // Razor V-faceted canopy brow arch
    const rBrowArch = [
      {
        outer: [
          [0.31, 0.15, 1.80],
          [0.21, 0.25, 1.78],
          [0.08, 0.31, 1.75],
          [0.0, 0.34, 1.74],
          [-0.08, 0.31, 1.75],
          [-0.21, 0.25, 1.78],
          [-0.31, 0.15, 1.80],
        ] as Vec3Tuple[],
        inner: [
          [0.22, 0.13, 1.76],
          [0.16, 0.21, 1.74],
          [0.06, 0.26, 1.72],
          [0.0, 0.28, 1.71],
          [-0.06, 0.26, 1.72],
          [-0.16, 0.21, 1.74],
          [-0.22, 0.13, 1.76],
        ] as Vec3Tuple[],
      },
      {
        outer: [
          [0.37, 0.20, 1.50],
          [0.25, 0.32, 1.48],
          [0.10, 0.39, 1.46],
          [0.0, 0.41, 1.45],
          [-0.10, 0.39, 1.46],
          [-0.25, 0.32, 1.48],
          [-0.37, 0.20, 1.50],
        ] as Vec3Tuple[],
        inner: [
          [0.26, 0.16, 1.48],
          [0.19, 0.25, 1.47],
          [0.07, 0.30, 1.45],
          [0.0, 0.32, 1.44],
          [-0.07, 0.30, 1.45],
          [-0.19, 0.25, 1.47],
          [-0.26, 0.16, 1.48],
        ] as Vec3Tuple[],
      },
      {
        outer: [
          [0.42, 0.23, 1.24],
          [0.29, 0.35, 1.23],
          [0.13, 0.42, 1.22],
          [0.0, 0.45, 1.21],
          [-0.13, 0.42, 1.22],
          [-0.29, 0.35, 1.23],
          [-0.42, 0.23, 1.24],
        ] as Vec3Tuple[],
        inner: [
          [0.30, 0.18, 1.23],
          [0.21, 0.26, 1.22],
          [0.09, 0.32, 1.21],
          [0.0, 0.34, 1.20],
          [-0.09, 0.32, 1.21],
          [-0.21, 0.26, 1.22],
          [-0.30, 0.18, 1.23],
        ] as Vec3Tuple[],
      },
    ];
    h.add(new THREE.Mesh(trackGeo(buildThickArchedShell(rBrowArch, 36, 0.68)), gunmetalMainMat));

    // Twin sleek parallel dorsal splitter blades (recessed central channel between!)
    const splitRib: Vec3Tuple[][] = [
      [
        [0.19, 0.34, 1.28],
        [0.22, 0.46, 1.24],
        [0.13, 0.47, 1.22],
        [0.10, 0.34, 1.26],
      ],
      [
        [0.24, 0.37, 0.42],
        [0.28, 0.51, 0.38],
        [0.17, 0.53, 0.36],
        [0.12, 0.36, 0.40],
      ],
      [
        [0.20, 0.32, -0.68],
        [0.23, 0.44, -0.72],
        [0.13, 0.46, -0.74],
        [0.08, 0.30, -0.70],
      ],
      [
        [0.11, 0.19, -1.68],
        [0.14, 0.26, -1.72],
        [0.08, 0.27, -1.74],
        [0.05, 0.18, -1.70],
      ],
    ];
    addSymmetricLoft(
      buildLoftedClosedMesh(filletStationsRings3D(splitRib, 0.20, 1), true, true, 32, 0.62),
      gunmetalMainMat,
      h,
    );

    // Titanium razor spine edge strips crowning each splitter
    const splitTrim: Vec3Tuple[][] = [
      [
        [0.20, 0.47, 1.18],
        [0.16, 0.49, 1.18],
        [0.14, 0.46, 1.16],
        [0.18, 0.45, 1.16],
      ],
      [
        [0.25, 0.52, 0.36],
        [0.20, 0.55, 0.36],
        [0.18, 0.51, 0.34],
        [0.23, 0.50, 0.34],
      ],
      [
        [0.20, 0.45, -0.72],
        [0.15, 0.48, -0.72],
        [0.13, 0.44, -0.74],
        [0.18, 0.43, -0.74],
      ],
    ];
    addSymmetricLoft(buildLoftedClosedMesh(splitTrim, true, true, 24, 0.72), titaniumBevelMat, h);

    // Glowing recessed thin optical channel tucked inside the twin dorsal splitters
    const coreLineGeo = trackGeo(new THREE.PlaneGeometry(0.055, 1.48));
    coreLineGeo.rotateX(-Math.PI * 0.5);
    const coreLine = new THREE.Mesh(coreLineGeo, crimsonRimMat);
    coreLine.position.set(0, 0.435, 0.18);
    h.add(coreLine);

    // Twin swept shoulder razor blades
    const rCheek: Vec3Tuple[][] = [
      [
        [0.34, 0.24, 1.24],
        [0.44, 0.33, 1.16],
        [0.32, 0.38, 1.10],
        [0.22, 0.28, 1.14],
      ],
      [
        [0.72, 0.22, 0.48],
        [0.86, 0.35, 0.42],
        [0.64, 0.40, 0.32],
        [0.40, 0.31, 0.36],
      ],
      [
        [1.18, 0.14, -0.44],
        [1.26, 0.25, -0.50],
        [0.92, 0.31, -0.58],
        [0.48, 0.24, -0.52],
      ],
    ];
    addSymmetricLoft(
      buildLoftedClosedMesh(filletStationsRings3D(rCheek, 0.22, 1), true, true, 32, 0.62),
      gunmetalDarkMat,
      h,
    );

    // Twin sleek aft sting tails flanking centerline
    const stingGeo = buildAirfoilWingLoft(
      [
        { x: 0.16, zLead: -1.16, zTrail: -2.06, yCenter: 0.22, thickness: 0.036, camber: 0.0 },
        { x: 0.18, zLead: -1.52, zTrail: -2.14, yCenter: 0.20, thickness: 0.016, camber: 0.0 },
      ],
      26,
      0.72,
    );
    addSymmetricLoft(stingGeo, titaniumBevelMat, h);
    addSymmetricLoft(ventralStrakeGeo, titaniumBevelMat, h);
  }

  // ── 8b. HULL: AEGIS (Vỏ Giáp Rãnh — flush reactive chevron dorsal armor scales) ─
  {
    const h = hullGroups.aegis;
    const aNose = new THREE.Mesh(buildFacetedNoseCone(10, 0.62, 0.72), gunmetalDarkMat);
    aNose.position.set(0, -0.01, 2.60);
    h.add(aNose);

    // Recessed bright sensor bezel collar around the nose seam
    const sensorRingGeo = trackGeo(new THREE.TorusGeometry(0.352, 0.016, 10, 40));
    sensorRingGeo.scale(1.04, 0.62, 1.0);
    const sensorRing = new THREE.Mesh(sensorRingGeo, titaniumBevelMat);
    sensorRing.position.set(0, -0.01, 1.92);
    h.add(sensorRing);

    const noseTipGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 1));
    noseTipGeo.scale(0.95, 0.64, 1.9);
    const noseTip = new THREE.Mesh(noseTipGeo, titaniumBevelMat);
    noseTip.position.set(0, -0.01, 2.58);
    h.add(noseTip);

    // Heavy contoured armored canopy cowl
    const aBrowStations = [
      {
        outer: [
          [0.32, 0.17, 1.82],
          [0.24, 0.26, 1.80],
          [0.12, 0.31, 1.76],
          [0.0, 0.33, 1.75],
          [-0.12, 0.31, 1.76],
          [-0.24, 0.26, 1.80],
          [-0.32, 0.17, 1.82],
        ] as Vec3Tuple[],
        inner: [
          [0.23, 0.15, 1.78],
          [0.17, 0.22, 1.76],
          [0.09, 0.26, 1.73],
          [0.0, 0.28, 1.72],
          [-0.09, 0.26, 1.73],
          [-0.17, 0.22, 1.76],
          [-0.23, 0.15, 1.78],
        ] as Vec3Tuple[],
      },
      {
        outer: [
          [0.41, 0.23, 1.38],
          [0.31, 0.34, 1.36],
          [0.16, 0.42, 1.34],
          [0.0, 0.44, 1.33],
          [-0.16, 0.42, 1.34],
          [-0.31, 0.34, 1.36],
          [-0.41, 0.23, 1.38],
        ] as Vec3Tuple[],
        inner: [
          [0.29, 0.18, 1.36],
          [0.22, 0.26, 1.35],
          [0.11, 0.31, 1.33],
          [0.0, 0.33, 1.32],
          [-0.11, 0.31, 1.33],
          [-0.22, 0.26, 1.35],
          [-0.29, 0.18, 1.36],
        ] as Vec3Tuple[],
      },
    ];
    h.add(new THREE.Mesh(trackGeo(buildThickArchedShell(aBrowStations, 34, 0.56)), gunmetalDarkMat));

    // 5 interlocking flush scalloped reactive dorsal chevron armor plates (ZERO boxes, pure sculpted scales!)
    for (let i = 0; i < 5; i++) {
      const zF = 1.24 - i * 0.52;
      const wScale = 1.0 - Math.abs(i - 1.6) * 0.12;
      const yBase = 0.41 - Math.abs(i - 1.2) * 0.032;
      const scalePlate: Vec3Tuple[][] = [
        [
          [0.0, yBase + 0.085, zF + 0.10],
          [0.24 * wScale, yBase + 0.04, zF - 0.02],
          [0.38 * wScale, yBase - 0.02, zF - 0.14],
          [0.30 * wScale, yBase - 0.06, zF - 0.16],
          [0.0, yBase - 0.01, zF - 0.02],
          [-0.30 * wScale, yBase - 0.06, zF - 0.16],
          [-0.38 * wScale, yBase - 0.02, zF - 0.14],
          [-0.24 * wScale, yBase + 0.04, zF - 0.02],
        ],
        [
          [0.0, yBase + 0.072, zF - 0.24],
          [0.26 * wScale, yBase + 0.02, zF - 0.36],
          [0.41 * wScale, yBase - 0.04, zF - 0.48],
          [0.32 * wScale, yBase - 0.08, zF - 0.48],
          [0.0, yBase - 0.03, zF - 0.34],
          [-0.32 * wScale, yBase - 0.08, zF - 0.48],
          [-0.41 * wScale, yBase - 0.04, zF - 0.48],
          [-0.26 * wScale, yBase + 0.02, zF - 0.36],
        ],
      ];
      h.add(
        new THREE.Mesh(
          trackGeo(buildLoftedClosedMesh(filletStationsRings3D(scalePlate, 0.20, 1), true, true, 30, 0.6)),
          i % 2 === 0 ? gunmetalMainMat : titaniumBevelMat,
        ),
      );
    }

    // Twin sleek flush spine sensor blades
    const aBlade = buildAirfoilWingLoft(
      [
        { x: 0.30, zLead: 0.90, zTrail: -1.16, yCenter: 0.39, thickness: 0.048, camber: 0.0 },
        { x: 0.34, zLead: 0.62, zTrail: -1.04, yCenter: 0.44, thickness: 0.018, camber: 0.0 },
      ],
      28,
      0.66,
    );
    addSymmetricLoft(aBlade, titaniumBevelMat, h);

    // Recessed armored cheek cooling scoops
    const cheekScoop: Vec3Tuple[][] = [
      [
        [0.44, 0.14, 1.46],
        [0.48, 0.24, 1.40],
        [0.34, 0.28, 1.38],
        [0.30, 0.14, 1.44],
      ],
      [
        [0.64, 0.12, 0.86],
        [0.68, 0.24, 0.82],
        [0.48, 0.28, 0.80],
        [0.44, 0.10, 0.84],
      ],
    ];
    addSymmetricLoft(
      buildLoftedClosedMesh(filletStationsRings3D(cheekScoop, 0.22, 1), true, true, 30, 0.56),
      gunmetalDarkMat,
      h,
    );

    // Contoured centerline tail fin ridge
    const aTailSpine = buildAirfoilWingLoft(
      [
        { x: 0.0, zLead: -0.96, zTrail: -1.96, yCenter: 0.22, thickness: 0.044, camber: 0.0 },
        { x: 0.02, zLead: -1.26, zTrail: -1.86, yCenter: 0.38, thickness: 0.014, camber: 0.0 },
      ],
      26,
      0.7,
    );
    h.add(new THREE.Mesh(trackGeo(aTailSpine), titaniumBevelMat));
    addSymmetricLoft(ventralStrakeGeo, gunmetalDarkMat, h);
  }

  // ── 8c. HULL: PHANTOM (Tàng Hình Lục — diamond stealth chines & triangular ridge) ─
  {
    const h = hullGroups.phantom;
    const pNose = new THREE.Mesh(buildFacetedNoseCone(4, 0.54, 0.72), gunmetalMainMat);
    pNose.rotation.z = Math.PI * 0.25;
    pNose.position.set(0, -0.01, 2.60);
    h.add(pNose);

    const pNeedle = new THREE.Mesh(buildFacetedNoseCone(4, 0.85, 0.28), titaniumBevelMat);
    pNeedle.scale.set(0.14, 0.14, 1.0);
    pNeedle.rotation.z = Math.PI * 0.25;
    pNeedle.position.set(0, -0.01, 2.86);
    h.add(pNeedle);

    // Sawtooth diamond stealth canopy visor shroud
    const pShroud = [
      {
        outer: [
          [0.34, 0.16, 1.82],
          [0.16, 0.32, 1.72],
          [0.0, 0.36, 1.66],
          [-0.16, 0.32, 1.72],
          [-0.34, 0.16, 1.82],
        ] as Vec3Tuple[],
        inner: [
          [0.24, 0.13, 1.76],
          [0.11, 0.26, 1.68],
          [0.0, 0.29, 1.63],
          [-0.11, 0.26, 1.68],
          [-0.24, 0.13, 1.76],
        ] as Vec3Tuple[],
      },
      {
        outer: [
          [0.44, 0.22, 1.24],
          [0.22, 0.42, 1.18],
          [0.0, 0.46, 1.14],
          [-0.22, 0.42, 1.18],
          [-0.44, 0.22, 1.24],
        ] as Vec3Tuple[],
        inner: [
          [0.32, 0.17, 1.22],
          [0.16, 0.32, 1.18],
          [0.0, 0.35, 1.14],
          [-0.16, 0.32, 1.18],
          [-0.32, 0.17, 1.22],
        ] as Vec3Tuple[],
      },
    ];
    h.add(new THREE.Mesh(trackGeo(buildThickArchedShell(pShroud, 28, 0.72)), gunmetalMainMat));

    // Clean stealth triangular dorsal spine blending seamlessly forward-to-aft
    const triSpine: Vec3Tuple[][] = [
      [
        [0.38, 0.24, 1.22],
        [0.0, 0.50, 1.14],
        [-0.38, 0.24, 1.22],
        [0.0, 0.16, 1.20],
      ],
      [
        [0.48, 0.28, 0.22],
        [0.0, 0.54, 0.18],
        [-0.48, 0.28, 0.22],
        [0.0, 0.16, 0.20],
      ],
      [
        [0.34, 0.22, -0.96],
        [0.0, 0.44, -0.98],
        [-0.34, 0.22, -0.96],
        [0.0, 0.12, -0.96],
      ],
      [
        [0.08, 0.14, -2.02],
        [0.0, 0.22, -2.04],
        [-0.08, 0.14, -2.02],
        [0.0, 0.10, -2.00],
      ],
    ];
    h.add(new THREE.Mesh(trackGeo(buildLoftedClosedMesh(triSpine, true, true, 24, 0.72)), gunmetalMainMat));

    // Razor diamond sawtooth forward cheek chines sweeping into intakes
    const pChineGeo = buildAirfoilWingLoft(
      [
        { x: 0.28, zLead: 2.12, zTrail: 1.06, yCenter: 0.02, thickness: 0.095, camber: 0.0 },
        { x: 0.62, zLead: 1.56, zTrail: 1.02, yCenter: 0.02, thickness: 0.048, camber: 0.0 },
        { x: 0.76, zLead: 1.22, zTrail: 0.96, yCenter: 0.02, thickness: 0.020, camber: 0.0 },
      ],
      28,
      0.72,
    );
    addSymmetricLoft(pChineGeo, gunmetalDarkMat, h);

    // Subtle flush emissive V-chevron tactical light stripe on dorsal spine
    for (const s of [-1, 1] as const) {
      const stripGeo = trackGeo(new THREE.PlaneGeometry(0.032, 0.76));
      stripGeo.rotateX(-Math.PI * 0.5);
      const strip = new THREE.Mesh(stripGeo, crimsonRimMat);
      strip.position.set(s * 0.15, 0.435, 0.28);
      strip.rotation.y = s * -0.18;
      strip.rotation.z = s * -0.44;
      h.add(strip);
    }
    addSymmetricLoft(ventralStrakeGeo, gunmetalDarkMat, h);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── 9. BESPOKE LE WING VARIANTS (gull_crank, forward_canard, split_delta) ──
  // ══════════════════════════════════════════════════════════════════════════
  // ── 9a. WING: GULL_CRANK (Cánh Ó Gãy Khúc — inverted-gull dihedral airfoil!) ─
  {
    const w = wingGroups.gull_crank;
    const gullGeo = buildAirfoilWingLoft(
      [
        { x: 0.96, zLead: 0.36, zTrail: -1.24, yCenter: 0.03, thickness: 0.28, camber: 0.03 },
        { x: 1.54, zLead: 0.08, zTrail: -1.14, yCenter: -0.05, thickness: 0.19, camber: 0.025 },
        { x: 2.02, zLead: -0.16, zTrail: -1.18, yCenter: -0.09, thickness: 0.13, camber: 0.02 },
        { x: 2.66, zLead: -0.78, zTrail: -1.56, yCenter: 0.02, thickness: 0.082, camber: 0.015 },
        { x: 3.32, zLead: -1.32, zTrail: -1.86, yCenter: 0.11, thickness: 0.052, camber: 0.01 },
        { x: 3.68, zLead: -1.62, zTrail: -2.02, yCenter: 0.14, thickness: 0.036, camber: 0.008 },
      ],
      40,
      0.48,
    );
    addSymmetricLoft(gullGeo, gunmetalMainMat, w);

    const gullCuff = buildAirfoilWingLoft(
      [
        { x: 1.52, zLead: 0.12, zTrail: -0.02, yCenter: -0.05, thickness: 0.12, camber: 0.01 },
        { x: 2.02, zLead: -0.13, zTrail: -0.26, yCenter: -0.09, thickness: 0.092, camber: 0.01 },
        { x: 3.68, zLead: -1.60, zTrail: -1.70, yCenter: 0.14, thickness: 0.044, camber: 0.008 },
      ],
      40,
      0.66,
    );
    addSymmetricLoft(gullCuff, titaniumBevelMat, w);

    // Sculpted crank-joint aero fence blade at the gull inflection
    const fenceGeo = buildAirfoilWingLoft(
      [
        { x: 2.02, zLead: -0.14, zTrail: -1.16, yCenter: -0.09, thickness: 0.042, camber: 0.0 },
        { x: 2.04, zLead: -0.34, zTrail: -1.10, yCenter: 0.08, thickness: 0.016, camber: 0.0 },
      ],
      28,
      0.68,
    );
    addSymmetricLoft(fenceGeo, gunmetalDarkMat, w);

    // Sleek droop wingtip sensor pods riding the upturned tips
    const droopPts = [
      new THREE.Vector2(0.0, -0.52),
      new THREE.Vector2(0.058, -0.20),
      new THREE.Vector2(0.064, 0.14),
      new THREE.Vector2(0.006, 0.56),
      new THREE.Vector2(0.0, 0.58),
    ];
    const droopGeo = trackGeo(new THREE.LatheGeometry(droopPts, 32));
    droopGeo.rotateX(Math.PI * 0.5);
    for (const s of [-1, 1] as const) {
      const pod = new THREE.Mesh(droopGeo, titaniumBevelMat);
      pod.position.set(s * 3.70, 0.14, -1.82);
      w.add(pod);
    }
    wingFlapPairs.push({
      left: createFlapPivot(-1, w, 2.74, 0.03, -1.62, -0.36, 0.56, -0.20),
      right: createFlapPivot(1, w, 2.74, 0.03, -1.62, -0.36, 0.56, -0.20),
    });
  }

  // ── 9b. WING: FORWARD_CANARD (Cánh Ngược Chiến + blended stealth canards!) ─
  {
    const w = wingGroups.forward_canard;
    const fwdGeo = buildAirfoilWingLoft(
      [
        { x: 0.96, zLead: 0.24, zTrail: -1.26, yCenter: 0.03, thickness: 0.27, camber: 0.03 },
        { x: 1.56, zLead: 0.16, zTrail: -1.10, yCenter: 0.02, thickness: 0.19, camber: 0.025 },
        { x: 2.28, zLead: 0.34, zTrail: -0.78, yCenter: 0.02, thickness: 0.11, camber: 0.018 },
        { x: 3.04, zLead: 0.58, zTrail: -0.38, yCenter: 0.03, thickness: 0.072, camber: 0.012 },
        { x: 3.58, zLead: 0.78, zTrail: 0.06, yCenter: 0.04, thickness: 0.042, camber: 0.008 },
      ],
      40,
      0.48,
    );
    addSymmetricLoft(fwdGeo, gunmetalMainMat, w);

    const fwdCuff = buildAirfoilWingLoft(
      [
        { x: 1.56, zLead: 0.18, zTrail: 0.04, yCenter: 0.02, thickness: 0.12, camber: 0.01 },
        { x: 3.58, zLead: 0.80, zTrail: 0.68, yCenter: 0.04, thickness: 0.046, camber: 0.008 },
      ],
      38,
      0.66,
    );
    addSymmetricLoft(fwdCuff, titaniumBevelMat, w);

    // Paired slim nose-root blended stealth canards ahead of intakes
    const canardGeo = buildAirfoilWingLoft(
      [
        { x: 0.44, zLead: 1.62, zTrail: 1.06, yCenter: 0.03, thickness: 0.078, camber: 0.01 },
        { x: 0.86, zLead: 1.38, zTrail: 1.06, yCenter: 0.03, thickness: 0.042, camber: 0.006 },
        { x: 1.18, zLead: 1.16, zTrail: 1.02, yCenter: 0.04, thickness: 0.018, camber: 0.0 },
      ],
      34,
      0.62,
    );
    addSymmetricLoft(canardGeo, gunmetalDarkMat, w);

    // Slender needle tip pods on forward-swept tips
    const needlePts = [
      new THREE.Vector2(0.0, -0.44),
      new THREE.Vector2(0.046, -0.14),
      new THREE.Vector2(0.052, 0.16),
      new THREE.Vector2(0.005, 0.56),
      new THREE.Vector2(0.0, 0.58),
    ];
    const needleGeo = trackGeo(new THREE.LatheGeometry(needlePts, 28));
    needleGeo.rotateX(Math.PI * 0.5);
    for (const s of [-1, 1] as const) {
      const pod = new THREE.Mesh(needleGeo, titaniumBevelMat);
      pod.position.set(s * 3.60, 0.04, 0.42);
      w.add(pod);
    }
    wingFlapPairs.push({
      left: createFlapPivot(-1, w, 2.52, 0.025, -0.66, 0.34, 0.58, -0.18),
      right: createFlapPivot(1, w, 2.52, 0.025, -0.66, 0.34, 0.58, -0.18),
    });
  }

  // ── 9c. WING: SPLIT_DELTA (Delta Xẻ Rãnh — stealth low-observable delta) ──
  {
    const w = wingGroups.split_delta;
    const deltaGeo = buildAirfoilWingLoft(
      [
        { x: 0.96, zLead: 0.46, zTrail: -1.48, yCenter: 0.03, thickness: 0.28, camber: 0.026 },
        { x: 1.62, zLead: 0.04, zTrail: -1.62, yCenter: 0.02, thickness: 0.19, camber: 0.02 },
        { x: 2.38, zLead: -0.58, zTrail: -1.78, yCenter: 0.01, thickness: 0.11, camber: 0.014 },
        { x: 3.16, zLead: -1.24, zTrail: -1.88, yCenter: 0.0, thickness: 0.062, camber: 0.01 },
        { x: 3.58, zLead: -1.64, zTrail: -1.94, yCenter: 0.0, thickness: 0.038, camber: 0.008 },
      ],
      36,
      0.66,
    );
    addSymmetricLoft(deltaGeo, gunmetalMainMat, w);

    // Sawtooth leading-edge titanium radar-deflection cuff
    const dCuff = buildAirfoilWingLoft(
      [
        { x: 1.58, zLead: 0.10, zTrail: -0.06, yCenter: 0.02, thickness: 0.12, camber: 0.0 },
        { x: 3.58, zLead: -1.62, zTrail: -1.74, yCenter: 0.005, thickness: 0.048, camber: 0.0 },
      ],
      34,
      0.72,
    );
    addSymmetricLoft(dCuff, titaniumBevelMat, w);

    // Recessed twin machined chord strake panels giving crisp sculpted delta relief
    const dPanel = buildAirfoilWingLoft(
      [
        { x: 1.66, zLead: -0.44, zTrail: -1.42, yCenter: 0.092, thickness: 0.042, camber: 0.0 },
        { x: 2.86, zLead: -1.24, zTrail: -1.74, yCenter: 0.052, thickness: 0.024, camber: 0.0 },
      ],
      28,
      0.68,
    );
    addSymmetricLoft(dPanel, gunmetalDarkMat, w);

    // Slim stealth wingtip rail blades
    const railGeo = buildAirfoilWingLoft(
      [
        { x: 3.56, zLead: -1.44, zTrail: -2.14, yCenter: 0.0, thickness: 0.052, camber: 0.0 },
        { x: 3.68, zLead: -1.56, zTrail: -2.08, yCenter: 0.0, thickness: 0.022, camber: 0.0 },
      ],
      28,
      0.72,
    );
    addSymmetricLoft(railGeo, titaniumBevelMat, w);

    wingFlapPairs.push({
      left: createFlapPivot(-1, w, 2.38, 0.01, -1.78, -0.10, 0.72, -0.22),
      right: createFlapPivot(1, w, 2.38, 0.01, -1.78, -0.10, 0.72, -0.22),
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── 10. BESPOKE LE TAIL & STABILIZER VARIANTS (scimitar, v_cant, quad_x) ───
  // ══════════════════════════════════════════════════════════════════════════
  // Shared clean nacelle-mounted fin boot for alt tails
  const altFinBootGeo = buildLoftedClosedMesh(filletStationsRings3D(finBootStations, 0.22, 1), true, true, 32, 0.55);

  // ── 10a. TAIL: TWIN_SCIMITAR (Vây Lưỡi Hái — curved swept airfoil blades!) ─
  {
    const t = tailGroups.twin_scimitar;
    addSymmetricLoft(altFinBootGeo, gunmetalDarkMat, t);
    const scimitarBlade = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.44, zTrail: -0.34, yCenter: 0.0, thickness: 0.052, camber: 0.012 },
          { x: 0.26, zLead: 0.22, zTrail: -0.44, yCenter: 0.015, thickness: 0.042, camber: 0.010 },
          { x: 0.54, zLead: -0.14, zTrail: -0.62, yCenter: 0.025, thickness: 0.030, camber: 0.008 },
          { x: 0.78, zLead: -0.54, zTrail: -0.82, yCenter: 0.015, thickness: 0.020, camber: 0.004 },
          { x: 0.92, zLead: -0.88, zTrail: -0.96, yCenter: 0.0, thickness: 0.012, camber: 0.0 },
        ],
        36,
        0.52,
      ),
    );
    const scimitarEdge = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.46, zTrail: 0.34, yCenter: 0.0, thickness: 0.044, camber: 0.0 },
          { x: 0.54, zLead: -0.12, zTrail: -0.22, yCenter: 0.025, thickness: 0.028, camber: 0.0 },
          { x: 0.92, zLead: -0.86, zTrail: -0.92, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        34,
        0.70,
      ),
    );
    for (const s of [-1, 1] as const) {
      const grp = new THREE.Group();
      grp.position.set(s * 1.13, 0.375, -1.36);
      grp.rotation.z = s === 1 ? 0.62 : Math.PI - 0.62;
      grp.add(new THREE.Mesh(scimitarBlade, gunmetalMainMat), new THREE.Mesh(scimitarEdge, titaniumBevelMat));
      t.add(grp);
    }
  }

  // ── 10b. TAIL: V_CANT_LOW (Đuôi Chữ V Thấp + tight ventral yaw strakes!) ───
  {
    const t = tailGroups.v_cant_low;
    addSymmetricLoft(altFinBootGeo, gunmetalDarkMat, t);
    const vBlade = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.38, zTrail: -0.44, yCenter: 0.0, thickness: 0.048, camber: 0.0 },
          { x: 0.46, zLead: -0.06, zTrail: -0.72, yCenter: 0.0, thickness: 0.028, camber: 0.0 },
          { x: 0.96, zLead: -0.58, zTrail: -0.88, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        34,
        0.64,
      ),
    );
    const vTrim = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.40, zTrail: 0.30, yCenter: 0.0, thickness: 0.040, camber: 0.0 },
          { x: 0.96, zLead: -0.56, zTrail: -0.64, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        34,
        0.72,
      ),
    );
    const ventralYaw = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.24, zTrail: -0.34, yCenter: 0.0, thickness: 0.036, camber: 0.0 },
          { x: 0.38, zLead: -0.14, zTrail: -0.46, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        28,
        0.68,
      ),
    );
    for (const s of [-1, 1] as const) {
      const grp = new THREE.Group();
      grp.position.set(s * 1.13, 0.355, -1.38);
      grp.rotation.z = s === 1 ? 0.36 : Math.PI - 0.36;
      grp.add(new THREE.Mesh(vBlade, gunmetalMainMat), new THREE.Mesh(vTrim, titaniumBevelMat));
      t.add(grp);

      const yawGrp = new THREE.Group();
      yawGrp.position.set(s * 1.06, -0.09, -1.36);
      yawGrp.rotation.z = s === 1 ? -0.82 : Math.PI + 0.82;
      yawGrp.add(new THREE.Mesh(ventralYaw, gunmetalDarkMat));
      t.add(yawGrp);
    }
  }

  // ── 10c. TAIL: QUAD_X_VANE (Đuôi Kép Chéo — upper + lower razor X-stabilizers!) ─
  {
    const t = tailGroups.quad_x_vane;
    addSymmetricLoft(altFinBootGeo, gunmetalDarkMat, t);
    const xUpper = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.38, zTrail: -0.30, yCenter: 0.0, thickness: 0.048, camber: 0.0 },
          { x: 0.42, zLead: -0.10, zTrail: -0.58, yCenter: 0.0, thickness: 0.026, camber: 0.0 },
          { x: 0.78, zLead: -0.58, zTrail: -0.78, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        34,
        0.64,
      ),
    );
    const xLower = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.0, zLead: 0.26, zTrail: -0.28, yCenter: 0.0, thickness: 0.040, camber: 0.0 },
          { x: 0.50, zLead: -0.28, zTrail: -0.52, yCenter: 0.0, thickness: 0.014, camber: 0.0 },
        ],
        30,
        0.66,
      ),
    );
    for (const s of [-1, 1] as const) {
      const upGrp = new THREE.Group();
      upGrp.position.set(s * 1.13, 0.375, -1.36);
      upGrp.rotation.z = s === 1 ? 0.62 : Math.PI - 0.62;
      upGrp.add(new THREE.Mesh(xUpper, gunmetalMainMat));
      t.add(upGrp);

      const dnGrp = new THREE.Group();
      dnGrp.position.set(s * 1.14, 0.02, -1.42);
      dnGrp.rotation.z = s === 1 ? -0.54 : Math.PI + 0.54;
      dnGrp.add(new THREE.Mesh(xLower, titaniumBevelMat));
      t.add(dnGrp);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── 11. BESPOKE LE ENGINE VARIANTS (chevron_stealth, hex_diamond, halo_ring) ─
  // ══════════════════════════════════════════════════════════════════════════
  const attachPlumeRig = (parent: THREE.Object3D, zPos: number, scaleMult = 1.0): void => {
    const plumeGrp = new THREE.Group();
    plumeGrp.position.z = zPos;
    const pOuter = new THREE.Mesh(plumeOuterBellGeo, plumeOuterShader);
    const pMid = new THREE.Mesh(plumeMidBellGeo, plumeMidShader);
    const pCore = new THREE.Mesh(plumeCoreBellGeo, plumeCoreShader);
    const finA = new THREE.Mesh(plumeFinGeo, plumeFinShader);
    const finB = new THREE.Mesh(plumeFinGeo, plumeFinShader);
    finB.rotation.z = Math.PI * 0.5;
    const throatDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.33, 32)), turbineGlowShader);
    throatDisc.position.z = -0.01;
    throatDisc.rotation.y = Math.PI;
    const sparks = buildSparkStream(24, 0.22);
    plumeGrp.add(pOuter, pMid, pCore, finA, finB, throatDisc, sparks);
    plumeGrp.userData.baseScale = scaleMult;
    parent.add(plumeGrp);
    mainPlumeGroups.push(plumeGrp);
  };

  const attachAuxMicroTurbine = (
    parent: THREE.Object3D,
    s: -1 | 1,
    style: 'chevron' | 'hex' | 'halo',
  ): void => {
    const aGrp = new THREE.Group();
    aGrp.position.set(s * 1.15, -0.03, -1.96);
    const pylon = new THREE.Mesh(auxPylonGeo, gunmetalDarkMat);
    pylon.position.set(s * -0.12, 0.08, 0.18);
    aGrp.add(pylon);

    const aOuter = new THREE.Mesh(
      style === 'hex'
        ? trackGeo(new THREE.LatheGeometry(auxOuterPts, 6)).rotateX(Math.PI * 0.5)
        : auxOuterGeo,
      style === 'halo' ? titaniumBevelMat : gunmetalMainMat,
    );
    aOuter.castShadow = true;
    const aInner = new THREE.Mesh(auxInnerGeo, darkCavityMat);
    aGrp.add(aOuter, aInner);

    if (style === 'chevron') {
      const chGeo = trackGeo(new THREE.ConeGeometry(0.052, 0.15, 3));
      chGeo.rotateX(-Math.PI * 0.5);
      for (let pi = 0; pi < 8; pi++) {
        const ang = (pi / 8) * Math.PI * 2;
        const c = new THREE.Mesh(chGeo, pi % 2 === 0 ? heatBluedMat : titaniumBevelMat);
        c.position.set(Math.cos(ang) * 0.165, Math.sin(ang) * 0.165, -0.25);
        c.rotation.z = ang + Math.PI * 0.5;
        aGrp.add(c);
      }
    } else if (style === 'hex') {
      const hexRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.162, 0.015, 6, 6)),
        heatBluedMat,
      );
      hexRing.position.z = -0.22;
      aGrp.add(hexRing);
    } else {
      const haloRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.148, 0.010, 8, 28)),
        flameHolderMat,
      );
      haloRing.position.z = -0.225;
      aGrp.add(haloRing);
      const outerHalo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.188, 0.013, 8, 28)),
        heatBluedMat,
      );
      outerHalo.position.z = -0.18;
      aGrp.add(outerHalo);
    }

    const auxTurb = buildRadialTurbine(0.132, 14, false, true);
    auxTurb.position.z = -0.14;
    aGrp.add(auxTurb);

    const aPlumeGrp = new THREE.Group();
    aPlumeGrp.position.z = -0.22;
    const apOuter = new THREE.Mesh(auxPlumeOuterGeo, plumeMidShader);
    const apCore = new THREE.Mesh(auxPlumeCoreGeo, plumeCoreShader);
    const afA = new THREE.Mesh(auxFinGeo, plumeFinShader);
    const afB = new THREE.Mesh(auxFinGeo, plumeFinShader);
    afB.rotation.z = Math.PI * 0.5;
    aPlumeGrp.add(apOuter, apCore, afA, afB);
    aGrp.add(aPlumeGrp);
    auxPlumeGroups.push(aPlumeGrp);
    parent.add(aGrp);
  };

  // ── 11a. ENGINE: CHEVRON_STEALTH (Răng Cưa Tàng Hình) ──────────────────────
  {
    const eng = engineGroups.chevron_stealth;
    const chevConeGeo = trackGeo(new THREE.ConeGeometry(0.115, 0.34, 3));
    chevConeGeo.rotateX(-Math.PI * 0.5);
    chevConeGeo.scale(1.0, 0.34, 1.0);
    for (const s of [-1, 1] as const) {
      const eGrp = new THREE.Group();
      eGrp.position.set(s * 0.54, -0.02, -1.78);
      eGrp.add(new THREE.Mesh(barrelOuterGeo, gunmetalDarkMat), new THREE.Mesh(barrelInnerGeo, darkCavityMat));
      for (const bz of [-0.08, 0.14, 0.30]) {
        const band = new THREE.Mesh(nozzleClampBandGeo, heatBluedMat);
        band.position.z = bz;
        eGrp.add(band);
      }
      // 10 sharp scalloped triangular stealth chevron teeth
      for (let pi = 0; pi < 10; pi++) {
        const ang = (pi / 10) * Math.PI * 2;
        const c = new THREE.Mesh(chevConeGeo, pi % 2 === 0 ? heatBluedMat : titaniumBevelMat);
        c.position.set(Math.cos(ang) * 0.382, Math.sin(ang) * 0.382, -0.44);
        c.rotation.z = ang + Math.PI * 0.5;
        c.rotation.x = 0.08;
        eGrp.add(c);
      }
      const fh = new THREE.Mesh(flameHolderOuterGeo, flameHolderMat);
      fh.position.z = -0.22;
      eGrp.add(fh);
      const aftTurb = buildRadialTurbine(0.338, 22, false, false);
      aftTurb.position.z = -0.10;
      eGrp.add(aftTurb);
      attachPlumeRig(eGrp, -0.36);
      eng.add(eGrp);
      attachAuxMicroTurbine(eng, s, 'chevron');
    }
  }

  // ── 11b. ENGINE: HEX_DIAMOND (Lục Giác 2D Thrust-Vectoring!) ──────────────
  {
    const eng = engineGroups.hex_diamond;
    const hexOuterGeo = trackGeo(new THREE.LatheGeometry(barrelOuterPts, 6));
    hexOuterGeo.rotateX(Math.PI * 0.5);
    const hexInnerGeo = trackGeo(new THREE.LatheGeometry(barrelInnerPts, 6));
    hexInnerGeo.rotateX(Math.PI * 0.5);
    const hexLipGeo = trackGeo(new THREE.TorusGeometry(0.392, 0.026, 6, 6));
    const vaneGeo = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: -0.25, zLead: 0.0, zTrail: -0.32, yCenter: 0, thickness: 0.044, camber: 0.0 },
          { x: 0.25, zLead: 0.0, zTrail: -0.32, yCenter: 0, thickness: 0.044, camber: 0.0 },
        ],
        20,
        0.72,
      ),
    );
    for (const s of [-1, 1] as const) {
      const eGrp = new THREE.Group();
      eGrp.position.set(s * 0.54, -0.02, -1.78);
      eGrp.add(new THREE.Mesh(hexOuterGeo, gunmetalDarkMat), new THREE.Mesh(hexInnerGeo, darkCavityMat));
      const lip = new THREE.Mesh(hexLipGeo, heatBluedMat);
      lip.position.z = -0.36;
      eGrp.add(lip);
      // Beveled upper & lower 2D thrust-vectoring deflector paddles
      const topVane = new THREE.Mesh(vaneGeo, titaniumBevelMat);
      topVane.position.set(0, 0.30, -0.18);
      topVane.rotation.x = -0.14;
      const botVane = new THREE.Mesh(vaneGeo, titaniumBevelMat);
      botVane.position.set(0, -0.30, -0.18);
      botVane.rotation.x = 0.14;
      eGrp.add(topVane, botVane);
      const fh = new THREE.Mesh(flameHolderInnerGeo, flameHolderMat);
      fh.position.z = -0.22;
      eGrp.add(fh);
      const aftTurb = buildRadialTurbine(0.322, 20, false, false);
      aftTurb.position.z = -0.10;
      eGrp.add(aftTurb);
      attachPlumeRig(eGrp, -0.36);
      eng.add(eGrp);
      attachAuxMicroTurbine(eng, s, 'hex');
    }
  }

  // ── 11c. ENGINE: HALO_RING (Vành Năng Lượng đồng tâm!) ─────────────────────
  {
    const eng = engineGroups.halo_ring;
    const stator1 = trackGeo(new THREE.TorusGeometry(0.468, 0.022, 10, 40));
    const stator2 = trackGeo(new THREE.TorusGeometry(0.418, 0.018, 10, 40));
    const glowHalo1 = trackGeo(new THREE.TorusGeometry(0.382, 0.012, 8, 40));
    const glowHalo2 = trackGeo(new THREE.TorusGeometry(0.312, 0.010, 8, 36));
    const strutGeo = trackGeo(
      buildAirfoilWingLoft(
        [
          { x: 0.32, zLead: 0.08, zTrail: -0.20, yCenter: 0, thickness: 0.026, camber: 0.0 },
          { x: 0.47, zLead: 0.04, zTrail: -0.18, yCenter: 0, thickness: 0.020, camber: 0.0 },
        ],
        16,
        0.72,
      ),
    );
    for (const s of [-1, 1] as const) {
      const eGrp = new THREE.Group();
      eGrp.position.set(s * 0.54, -0.02, -1.78);
      eGrp.add(new THREE.Mesh(barrelOuterGeo, titaniumBevelMat), new THREE.Mesh(barrelInnerGeo, darkCavityMat));
      const r1 = new THREE.Mesh(stator1, heatBluedMat);
      r1.position.z = -0.14;
      const r2 = new THREE.Mesh(stator2, gunmetalDarkMat);
      r2.position.z = -0.34;
      const g1 = new THREE.Mesh(glowHalo1, flameHolderMat);
      g1.position.z = -0.38;
      const g2 = new THREE.Mesh(glowHalo2, flameHolderMat);
      g2.position.z = -0.24;
      eGrp.add(r1, r2, g1, g2);
      for (let si = 0; si < 6; si++) {
        const ang = (si / 6) * Math.PI * 2;
        const sp = new THREE.Group();
        sp.rotation.z = ang;
        sp.add(new THREE.Mesh(strutGeo, titaniumBevelMat));
        eGrp.add(sp);
      }
      const aftTurb = buildRadialTurbine(0.338, 24, false, false);
      aftTurb.position.z = -0.10;
      eGrp.add(aftTurb);
      attachPlumeRig(eGrp, -0.36);
      eng.add(eGrp);
      attachAuxMicroTurbine(eng, s, 'halo');
    }
  }

  // ── 12. 7-Milestone Bespoke Evolution System (Lv 1, 6, 11, 16, 21, 26, 31) ──
  const leEvolution = buildFighterGunmetalEvolution(
    { hullGroups, wingGroups, tailGroups, engineGroups },
    {
      mainMat: gunmetalMainMat,
      darkMat: gunmetalDarkMat,
      bevelMat: titaniumBevelMat,
      heatMat: heatBluedMat,
      emissiveMat: flameHolderMat,
      rimMat: crimsonRimMat,
      visorMat: visorGlassMat,
    },
    DEFAULT_GUNMETAL_LE_CONFIG,
  );

  // Soft warm ambient bounce point light behind engines for real metallic reflections (skipped on SW WebGL)
  const aftBounceLight = isSoftwareGl ? null : new THREE.PointLight(0xff4c12, 3.2, 5.4, 2.0);
  if (aftBounceLight) {
    aftBounceLight.position.set(0, 0.14, -2.30);
    root.add(aftBounceLight);
  }

  // Cleanly tucked forward muzzle markers
  const muzzleLocalPositions: ReadonlyArray<[number, number, number]> = [
    [-0.86, 0.0, 1.56],
    [0.86, 0.0, 1.56],
  ];



  let activeConfig: GunmetalLEConfig = { ...DEFAULT_GUNMETAL_LE_CONFIG };
  let appliedArmorKey: string | null = null;
  let appliedGlowId: GunmetalGlowId | null = null;

  const applyArmorFinish = (
    armorId: GunmetalArmorId,
    primaryHex?: string,
    accentHex?: string,
    surfaceDetailEnabled = true,
  ): void => {
    const pHex = primaryHex ?? DEFAULT_GUNMETAL_LE_CONFIG.armorPrimaryHex;
    const aHex = accentHex ?? DEFAULT_GUNMETAL_LE_CONFIG.armorAccentHex;
    const cacheKey = `${armorId}:${armorId === 'crimson_carbon' ? `${pHex}:${aHex}` : ''}:${surfaceDetailEnabled ? 1 : 0}`;
    if (cacheKey === appliedArmorKey) return;
    appliedArmorKey = cacheKey;
    const spec = ARMOR_SPECS[armorId] ?? ARMOR_SPECS.crimson_carbon;
    const isAgentArmor = armorId === 'crimson_carbon';
    const atlas = spec.atlas === 'photo' ? getPhotoPbrAtlas() : getPbrAtlas();
    const albedoComp = !surfaceDetailEnabled ? (spec.atlas === 'photo' ? 0.62 : 0.78) : 1.0;

    const customPrimary = isAgentArmor ? new THREE.Color(pHex) : null;
    const customAccent = isAgentArmor ? new THREE.Color(aHex) : null;

    // Surface texture toggle: when off, drop PBR maps & clearcoat for a clean smooth satin finish
    gunmetalMainMat.map = surfaceDetailEnabled ? atlas.albedoMap : null;
    gunmetalMainMat.normalMap = surfaceDetailEnabled ? atlas.normalMap : null;
    gunmetalMainMat.roughnessMap = surfaceDetailEnabled ? atlas.roughnessMap : null;
    gunmetalMainMat.metalnessMap = surfaceDetailEnabled ? atlas.metalnessMap : null;
    if (customPrimary) {
      gunmetalMainMat.color.copy(customPrimary).multiplyScalar(surfaceDetailEnabled ? 1.0 : 0.85);
    } else {
      gunmetalMainMat.color.setHex(spec.main).multiplyScalar(albedoComp);
    }
    const baseMetal = surfaceDetailEnabled ? spec.metal : Math.min(0.56, spec.metal);
    const baseRough = surfaceDetailEnabled ? spec.rough : Math.max(0.62, spec.rough);
    const baseCoat = surfaceDetailEnabled ? spec.coat : 0.0;
    const baseEnv = surfaceDetailEnabled ? spec.env : spec.env * 0.68;
    const ns = surfaceDetailEnabled
      ? isSoftwareGl
        ? spec.normalScale * 0.54
        : spec.normalScale
      : 0.0;

    gunmetalMainMat.metalness = baseMetal;
    gunmetalMainMat.roughness = baseRough;
    gunmetalMainMat.clearcoat = baseCoat;
    gunmetalMainMat.clearcoatRoughness =
      baseCoat <= 0.01 ? 0.90 : isAgentArmor ? 0.44 : 0.24;
    gunmetalMainMat.normalScale.set(ns, ns);
    gunmetalMainMat.envMapIntensity = isSoftwareGl ? baseEnv * 0.58 : baseEnv;
    gunmetalMainMat.needsUpdate = true;

    gunmetalDarkMat.map = surfaceDetailEnabled ? atlas.albedoMap : null;
    gunmetalDarkMat.normalMap = surfaceDetailEnabled ? atlas.normalMap : null;
    gunmetalDarkMat.roughnessMap = surfaceDetailEnabled ? atlas.roughnessMap : null;
    if (customPrimary) {
      gunmetalDarkMat.color.copy(customPrimary).multiplyScalar(surfaceDetailEnabled ? 0.56 : 0.50);
    } else {
      gunmetalDarkMat.color.setHex(spec.dark).multiplyScalar(albedoComp);
    }
    gunmetalDarkMat.metalness = Math.max(0.42, baseMetal - 0.06);
    gunmetalDarkMat.roughness = Math.min(0.76, baseRough + 0.10);
    gunmetalDarkMat.clearcoat = baseCoat * 0.5;
    gunmetalDarkMat.clearcoatRoughness =
      baseCoat <= 0.01 ? 0.92 : isAgentArmor ? 0.52 : 0.36;
    gunmetalDarkMat.normalScale.set(ns * 0.88, ns * 0.88);
    gunmetalDarkMat.envMapIntensity = isSoftwareGl ? baseEnv * 0.45 : baseEnv * 0.82;
    gunmetalDarkMat.needsUpdate = true;

    titaniumBevelMat.normalMap = surfaceDetailEnabled ? atlas.normalMap : null;
    titaniumBevelMat.roughnessMap = surfaceDetailEnabled ? atlas.roughnessMap : null;
    if (customAccent) {
      titaniumBevelMat.color.copy(customAccent);
    } else {
      titaniumBevelMat.color.setHex(spec.bevel);
    }
    titaniumBevelMat.metalness = surfaceDetailEnabled
      ? Math.min(0.98, spec.metal + 0.06)
      : 0.48;
    titaniumBevelMat.roughness = surfaceDetailEnabled
      ? Math.max(isAgentArmor ? 0.44 : 0.14, spec.rough - 0.14)
      : 0.58;
    titaniumBevelMat.clearcoat = !surfaceDetailEnabled
      ? 0.0
      : isAgentArmor
        ? 0.18
        : Math.min(0.8, spec.coat + 0.22);
    titaniumBevelMat.clearcoatRoughness = !surfaceDetailEnabled
      ? 0.88
      : isAgentArmor
        ? 0.42
        : 0.14;
    titaniumBevelMat.normalScale.set(ns * 0.45, ns * 0.45);
    titaniumBevelMat.envMapIntensity = isSoftwareGl ? baseEnv * 0.68 : baseEnv * (isAgentArmor ? 0.95 : 1.12);
    titaniumBevelMat.needsUpdate = true;

    scorchedMetalMat.normalMap = surfaceDetailEnabled ? atlas.normalMap : null;
    if (customPrimary) {
      scorchedMetalMat.color.copy(customPrimary).multiplyScalar(0.42);
    } else {
      scorchedMetalMat.color.setHex(spec.scorch);
    }
    scorchedMetalMat.metalness = !surfaceDetailEnabled ? 0.42 : isAgentArmor ? 0.62 : 0.90;
    scorchedMetalMat.roughness = !surfaceDetailEnabled ? 0.72 : isAgentArmor ? 0.58 : 0.34;
    scorchedMetalMat.normalScale.set(ns * 0.55, ns * 0.55);
    scorchedMetalMat.envMapIntensity = isAgentArmor ? 0.68 : isSoftwareGl ? 0.52 : 0.96;
    scorchedMetalMat.needsUpdate = true;

    heatBluedMat.normalMap = surfaceDetailEnabled ? atlas.normalMap : null;
    if (customAccent) {
      heatBluedMat.color.copy(customAccent).multiplyScalar(0.58);
    } else {
      heatBluedMat.color.setHex(spec.heat);
    }
    heatBluedMat.metalness = !surfaceDetailEnabled ? 0.44 : isAgentArmor ? 0.66 : 0.96;
    heatBluedMat.roughness = !surfaceDetailEnabled ? 0.68 : isAgentArmor ? 0.50 : 0.22;
    heatBluedMat.clearcoat = !surfaceDetailEnabled ? 0.0 : isAgentArmor ? 0.16 : 0.65;
    heatBluedMat.clearcoatRoughness = !surfaceDetailEnabled ? 0.88 : isAgentArmor ? 0.44 : 0.16;
    heatBluedMat.normalScale.set(ns * 0.32, ns * 0.32);
    heatBluedMat.envMapIntensity = isAgentArmor ? 0.72 : isSoftwareGl ? 0.72 : 1.38;
    heatBluedMat.needsUpdate = true;
  };

  const applyGlowTheme = (glowId: GunmetalGlowId): void => {
    if (glowId === appliedGlowId) return;
    appliedGlowId = glowId;
    const g = GLOW_PALETTES[glowId] ?? GLOW_PALETTES.crimson_amber;

    turbineGlowShader.uniforms.uColDeep.value.setHex(g.deep);
    turbineGlowShader.uniforms.uColMid.value.setHex(g.mid);
    turbineGlowShader.uniforms.uColHot.value.setHex(g.hot);

    for (const sh of [plumeCoreShader, plumeMidShader, plumeOuterShader]) {
      sh.uniforms.uColDeep.value.setHex(g.deep);
      sh.uniforms.uColMid.value.setHex(g.mid);
      sh.uniforms.uColHot.value.setHex(g.hot);
      sh.uniforms.uColWhite.value.setHex(g.white);
    }
    plumeFinShader.uniforms.uColMid.value.setHex(g.mid);
    plumeFinShader.uniforms.uColHot.value.setHex(g.hot);
    plumeFinShader.uniforms.uColWhite.value.setHex(g.white);
    plumeSparksShader.uniforms.uColMid.value.setHex(g.mid);
    plumeSparksShader.uniforms.uColHot.value.setHex(g.hot);

    crimsonRimMat.color.setHex(g.rim);
    softGlowMat.color.setHex(g.soft);
    frontIntakeGlowMat.color.setHex(g.hot);
    frontBladeMat.emissive.setHex(g.hot);
    turbineBladeMat.emissive.setHex(g.bladeEmissive);
    auxBladeMat.emissive.setHex(g.mid);
    flameHolderMat.emissive.setHex(g.mid);
    if (aftBounceLight) {
      aftBounceLight.color.setHex(g.bounce);
    }
  };

  const setLEConfig = (cfg: Partial<GunmetalLEConfig>): void => {
    const next = normalizeGunmetalLEConfig({ ...activeConfig, ...cfg }, activeConfig.armorId);
    activeConfig = next;

    (Object.keys(hullGroups) as GunmetalHullId[]).forEach((k) => {
      hullGroups[k].visible = k === next.hullId;
    });
    (Object.keys(wingGroups) as GunmetalWingId[]).forEach((k) => {
      wingGroups[k].visible = k === next.wingId;
    });
    (Object.keys(tailGroups) as GunmetalTailId[]).forEach((k) => {
      tailGroups[k].visible = k === next.tailId;
    });
    (Object.keys(engineGroups) as GunmetalEngineId[]).forEach((k) => {
      engineGroups[k].visible = k === next.engineId;
    });

    leEvolution.ensureConfig(next);
    applyArmorFinish(
      next.armorId,
      next.armorPrimaryHex,
      next.armorAccentHex,
      next.surfaceDetailEnabled,
    );
    applyGlowTheme(next.glowId);
  };

  // Apply defaults so every shader/material is synchronized from frame 0
  applyArmorFinish(
    activeConfig.armorId,
    activeConfig.armorPrimaryHex,
    activeConfig.armorAccentHex,
    activeConfig.surfaceDetailEnabled,
  );
  applyGlowTheme(activeConfig.glowId);

  const setSkin = (skinId: GunmetalLESkinId): void => {
    setLEConfig({ armorId: skinId });
  };

  const plumeStyleCode = (style: GunmetalPlumeStyle): number => {
    if (style === 'afterburner_lance') return 1.0;
    if (style === 'wide_plasma') return 2.0;
    return 0.0;
  };

  // ── Per-Frame Animation Update ──────────────────────────────────────────────
  let lastEvoTime = -1;
  const update = (params: GunmetalSpecialUpdateParams): void => {
    const { time, throttle, boost, pitchVel, bank, exhaustBrightness, flicker } = params;
    const evoDt =
      typeof params.dt === 'number'
        ? params.dt
        : lastEvoTime >= 0
          ? Math.min(Math.max(0, time - lastEvoTime), 0.06)
          : 0.016;
    lastEvoTime = time;
    const t = THREE.MathUtils.clamp(throttle, 0.08, 1.0);
    const b = THREE.MathUtils.clamp(boost, 0.0, 1.0);
    const lightBri = THREE.MathUtils.clamp(activeConfig.lightBrightness, 0.4, 2.0);
    const bri = THREE.MathUtils.clamp(
      exhaustBrightness * activeConfig.exhaustBrightness,
      0.25,
      2.4,
    );
    const styleVal = plumeStyleCode(activeConfig.plumeStyle);

    // Pure flat circular spin around local Z axis!
    const spinAngle = time * (6.0 + t * 14.5 + b * 16.5);
    for (let i = 0; i < turbineRotors.length; i++) {
      turbineRotors[i].rotation.z = (i % 2 === 0 ? 1 : -1) * spinAngle;
    }
    const auxSpinAngle = time * (8.5 + t * 18.0 + b * 22.0);
    for (let i = 0; i < auxFanRotors.length; i++) {
      auxFanRotors[i].rotation.z = (i % 2 === 0 ? -1 : 1) * auxSpinAngle;
    }

    turbineGlowShader.uniforms.uTime.value = time;
    turbineGlowShader.uniforms.uPower.value = (t * 0.85 + b * 0.95) * (0.55 + lightBri * 0.45);

    const pOp = THREE.MathUtils.clamp(
      (0.66 + t * 0.26 + b * 0.24) * (0.48 + bri * 0.52),
      0.28,
      1.0,
    );
    for (const sh of [plumeCoreShader, plumeMidShader, plumeOuterShader, plumeFinShader]) {
      sh.uniforms.uTime.value = time;
      sh.uniforms.uThrottle.value = t;
      sh.uniforms.uBoost.value = b;
      sh.uniforms.uOpacity.value = pOp;
      sh.uniforms.uStyle.value = styleVal;
    }
    plumeSparksShader.uniforms.uTime.value = time;
    plumeSparksShader.uniforms.uThrottle.value = t;
    plumeSparksShader.uniforms.uBoost.value = b;

    const styleRad = activeConfig.plumeStyle === 'afterburner_lance'
      ? 0.72
      : activeConfig.plumeStyle === 'wide_plasma'
        ? 1.24
        : 1.0;
    const styleLen = activeConfig.plumeStyle === 'afterburner_lance'
      ? 1.38
      : activeConfig.plumeStyle === 'wide_plasma'
        ? 0.92
        : 1.0;

    const pRad = (0.90 + t * 0.14 + b * 0.20) * styleRad;
    const pLen = Math.max(0.42, (0.56 + t * 0.54 + b * 0.68 + flicker * 0.18) * styleLen);
    for (let i = 0; i < mainPlumeGroups.length; i++) {
      mainPlumeGroups[i].scale.set(pRad, pRad, pLen);
    }
    for (let i = 0; i < auxPlumeGroups.length; i++) {
      auxPlumeGroups[i].scale.set(pRad * 0.96, pRad * 0.96, pLen * 0.88);
    }

    const pulse = 0.92 + 0.08 * Math.sin(time * 9.0 + flicker * 3.0);
    softGlowMat.opacity = Math.min(0.95, (0.28 + t * 0.12 + b * 0.18) * pulse * lightBri);
    frontIntakeGlowMat.opacity = Math.min(
      0.95,
      (0.48 + t * 0.18 + b * 0.22) * pulse * lightBri,
    );
    outerSilverGlowMat.opacity = Math.min(
      0.22,
      (0.11 + t * 0.03 + b * 0.04) * pulse * (0.76 + lightBri * 0.24),
    );
    outerHazeGlowMat.opacity = Math.min(
      0.16,
      (0.065 + t * 0.025 + b * 0.035) * pulse * (0.76 + lightBri * 0.24),
    );
    for (let i = 0; i < outerDuctLights.length; i++) {
      outerDuctLights[i].intensity = (0.18 + t * 0.06 + b * 0.08) * pulse * (0.75 + lightBri * 0.25);
    }
    crimsonRimMat.opacity = Math.min(1.0, 0.82 * lightBri);
    frontBladeMat.emissiveIntensity = (2.15 + t * 0.88 + b * 1.25) * pulse * lightBri;
    turbineBladeMat.emissiveIntensity = (1.52 + t * 0.62 + b * 0.92) * pulse * lightBri;
    auxBladeMat.emissiveIntensity = (1.06 + t * 0.50 + b * 0.78) * pulse * lightBri;
    const evoGlowBoost = 1.0 + leEvolution.getTierIndex() * 0.16;
    flameHolderMat.emissiveIntensity = (1.35 + t * 0.65 + b * 1.1) * pulse * lightBri * evoGlowBoost;
    if (aftBounceLight) {
      aftBounceLight.intensity = (2.2 + t * 1.6 + b * 2.6) * pulse * (0.6 + bri * 0.4);
    }

    const pFlap = THREE.MathUtils.clamp(pitchVel * 0.16, -0.26, 0.26);
    const rFlap = THREE.MathUtils.clamp(bank * 0.42, -0.30, 0.30);
    for (let i = 0; i < wingFlapPairs.length; i++) {
      wingFlapPairs[i].left.rotation.x = pFlap - rFlap;
      wingFlapPairs[i].right.rotation.x = pFlap + rFlap;
    }

    leEvolution.update({
      time,
      dt: evoDt,
      throttle: t,
      boost: b,
      pitchVel,
      bank,
      lightBrightness: lightBri,
    });
  };

  const dispose = (): void => {
    leEvolution.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    softGlowMap.dispose();
    pbrAtlas?.allTextures.forEach((t) => t.dispose());
    photoPbrAtlas?.allTextures.forEach((t) => t.dispose());
  };

  return {
    root,
    muzzleLocalPositions,
    setSkin,
    setLEConfig,
    setLevel: (level: number, snapImmediate = false) => leEvolution.setLevel(level, snapImmediate),
    update,
    dispose,
  };
}
