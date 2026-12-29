import * as THREE from 'three';
import type {
  GunmetalEngineId,
  GunmetalHullId,
  GunmetalTailId,
  GunmetalWingId,
} from './fighterGunmetalCatalog';
import { getLEEvolutionTierForLevel } from './shipVisualTiers';

export interface GunmetalEvolutionMaterials {
  mainMat: THREE.Material;
  darkMat: THREE.Material;
  bevelMat: THREE.Material;
  heatMat: THREE.Material;
  emissiveMat: THREE.Material;
  rimMat: THREE.Material;
  visorMat: THREE.Material;
}

export interface GunmetalEvolutionTargets {
  hullGroups: Record<GunmetalHullId, THREE.Group>;
  wingGroups: Record<GunmetalWingId, THREE.Group>;
  tailGroups: Record<GunmetalTailId, THREE.Group>;
  engineGroups: Record<GunmetalEngineId, THREE.Group>;
}

export interface GunmetalEvolutionUpdateParams {
  time: number;
  dt: number;
  throttle: number;
  boost: number;
  pitchVel: number;
  bank: number;
  lightBrightness?: number;
}

export interface GunmetalEvolutionVariantSelection {
  hullId: GunmetalHullId;
  wingId: GunmetalWingId;
  tailId: GunmetalTailId;
  engineId: GunmetalEngineId;
}

export interface GunmetalEvolutionHandle {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  ensureConfig: (sel: GunmetalEvolutionVariantSelection) => void;
  setLevel: (level: number, snapImmediate?: boolean) => void;
  getTierIndex: () => number;
  update: (params: GunmetalEvolutionUpdateParams) => void;
  dispose: () => void;
}

type Vec3Tuple = [number, number, number];

interface AnimatedRing {
  obj: THREE.Object3D;
  variantGroup: THREE.Object3D;
  speed: number;
  dir: 1 | -1;
  baseAngle: number;
  tierIdx: number; // 0 = default Lv 1, 1..6 = Lv 6..31
}

interface AnimatedLouver {
  obj: THREE.Object3D;
  variantGroup: THREE.Object3D;
  axis: 'x' | 'z';
  baseAngle: number;
  swing: number;
  side: -1 | 0 | 1;
  tierIdx: number;
}

interface AnimatedBeacon {
  obj: THREE.Object3D;
  variantGroup: THREE.Object3D;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
  phase: number;
  tierIdx: number;
}

/**
 * 7-Milestone (Lv 1, 6, 11, 16, 21, 26, 31) Non-Overlapping, Symmetrical Sculpted Evolution
 * System for Chiến cơ LE:
 *  - Engine rotating circuit rings (thin TorusGeometry concentric micro-rings, ZERO red blocks!)
 *    start cleanly at Level 1 and EVOLVE outward & aft with richer layered precision tracks,
 *    micro-spokes, orbiting nodes, and tri-phase glowing arcs at every milestone up to Lv 31.
 *  - Strictly NON-OVERLAPPING exclusive spatial lanes on hull, wings, and tail fins so upgrading
 *    NEVER covers, buries, or hides ANY earlier tier's armor plates, louvers, or glowing trim!
 *  - Progressive pale-blue / live-glow trim intensity (`evoTrimGlowMat` & `evoRingGlowMat`)
 *    synced live with the player's selected glow color and scaling visibly brighter per level.
 *  - Strict 100% bilateral mirror symmetry (exact mirrored normals & winding via
 *    `createMirroredGeometry`, centered dorsal arches aligned to +Y, exact fin-frame reflection).
 *  - Zero BoxGeometry, zero floating TubeGeometry wires, and zero wing extensions.
 */
export function buildFighterGunmetalEvolution(
  targets: GunmetalEvolutionTargets,
  mats: GunmetalEvolutionMaterials,
  initialSelection?: GunmetalEvolutionVariantSelection,
): GunmetalEvolutionHandle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const torusGeoCache = new Map<string, THREE.TorusGeometry>();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const getCachedTorusGeo = (
    radius: number,
    tube: number,
    radialSegs: number,
    tubularSegs: number,
    arc: number,
  ): THREE.TorusGeometry => {
    const key = `${radius.toFixed(4)}|${tube.toFixed(4)}|${radialSegs}|${tubularSegs}|${arc.toFixed(4)}`;
    let cached = torusGeoCache.get(key);
    if (!cached) {
      cached = trackGeo(new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs, arc));
      torusGeoCache.set(key, cached);
    }
    return cached;
  };
  let currentVariantRoot: THREE.Object3D = targets.hullGroups.valkyrie;

  // Dedicated high-clarity pale-blue / live-synced glowing trim materials that brighten with level!
  const evoTrimGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcf4ff,
      metalness: 0.20,
      roughness: 0.16,
      emissive: 0x76d6ff,
      emissiveIntensity: 1.55,
      toneMapped: false,
    }),
  );
  const evoRingGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8f2ff,
      metalness: 0.22,
      roughness: 0.18,
      emissive: 0x6ecfff,
      emissiveIntensity: 1.30,
      toneMapped: false,
    }),
  );
  const _syncColor = new THREE.Color();
  const _iceTint = new THREE.Color(0x9be6ff);
  const _whiteTint = new THREE.Color(0xffffff);

  // Tier buckets: index 0 => Lv 6 (T1), ..., index 5 => Lv 31 (T6)
  const tierGroups: THREE.Group[][] = [[], [], [], [], [], []];
  const tierCurScale: number[] = [0, 0, 0, 0, 0, 0];
  const tierTargetScale: number[] = [0, 0, 0, 0, 0, 0];
  const animRings: AnimatedRing[] = [];
  const animLouvers: AnimatedLouver[] = [];
  const animBeacons: AnimatedBeacon[] = [];

  let activeTierIndex = 0;

  const makeTierBucket = (
    parent: THREE.Object3D,
    tierOneBased: 1 | 2 | 3 | 4 | 5 | 6,
    tag: string,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = `le_evo_${tag}_t${tierOneBased}`;
    const cur = tierCurScale[tierOneBased - 1];
    const vis = cur > 0.01;
    g.visible = vis;
    g.scale.setScalar(vis ? cur : 0.001);
    parent.add(g);
    tierGroups[tierOneBased - 1].push(g);
    return g;
  };

  // ── 1. Exact Mirror & Sculpted Lofted Geometry Engine (Zero BoxGeometry!) ───
  const applyBoxProjectedUVs = (geo: THREE.BufferGeometry, uvScale = 0.48): void => {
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
  };

  const computeCreasedNormals = (
    indexedOrRaw: THREE.BufferGeometry,
    creaseAngleDeg = 36,
    uvScale = 0.48,
  ): THREE.BufferGeometry => {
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
      if (len > 1e-9) ac.divideScalar(len);
      else ac.set(0, 1, 0);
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
  };

  /** Exact geometric mirror across X=0 with reversed triangle winding & negated normals */
  const createMirroredGeometry = (source: THREE.BufferGeometry): THREE.BufferGeometry => {
    const geo = source.index ? source.toNonIndexed() : source.clone();
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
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
      if (uv) {
        const u1 = uv.getX(i + 1);
        const v1 = uv.getY(i + 1);
        uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2));
        uv.setXY(i + 2, u1, v1);
      }
    }
    pos.needsUpdate = true;
    if (norm) norm.needsUpdate = true;
    if (uv) uv.needsUpdate = true;
    return trackGeo(geo);
  };

  /** Adds a lofted right-side geometry (+X) AND its exact mirrored twin (-X) */
  const addSymmetricLoft = (
    rightGeo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    castShadow = true,
  ): void => {
    const rMesh = new THREE.Mesh(rightGeo, mat);
    rMesh.castShadow = castShadow;
    rMesh.receiveShadow = true;
    const lMesh = new THREE.Mesh(createMirroredGeometry(rightGeo), mat);
    lMesh.castShadow = castShadow;
    lMesh.receiveShadow = true;
    parent.add(rMesh, lMesh);
  };

  const pushQuad = (
    verts: number[],
    a: Vec3Tuple,
    b: Vec3Tuple,
    c: Vec3Tuple,
    d: Vec3Tuple,
    reverse = false,
  ): void => {
    if (!reverse) verts.push(...a, ...d, ...b, ...d, ...c, ...b);
    else verts.push(...a, ...b, ...d, ...d, ...b, ...c);
  };

  const buildLoftedClosedMesh = (
    stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
    creaseAngleDeg = 36,
    uvScale = 0.48,
  ): THREE.BufferGeometry => {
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
    {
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
        verts.push(...center, ...r0[j], ...r0[(j + 1) % ringLen]);
      }
    }
    {
      const rL = stations[stations.length - 1];
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const p of rL) {
        cx += p[0];
        cy += p[1];
        cz += p[2];
      }
      const center: Vec3Tuple = [cx / ringLen, cy / ringLen, cz / ringLen];
      for (let j = 0; j < ringLen; j++) {
        verts.push(...center, ...rL[(j + 1) % ringLen], ...rL[j]);
      }
    }
    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return trackGeo(computeCreasedNormals(raw, creaseAngleDeg, uvScale));
  };

  const subdivideStationsSmooth = (
    stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
    stepsPerSeg = 2,
  ): Vec3Tuple[][] => {
    if (stepsPerSeg <= 1 || stations.length < 3) {
      return stations.map((r) => r.map((p) => [...p] as Vec3Tuple));
    }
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
  };

  const filletStationsRings3D = (
    stations: ReadonlyArray<ReadonlyArray<Vec3Tuple>>,
    cornerCut = 0.22,
    passes = 1,
  ): Vec3Tuple[][] => {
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
  };

  const makeSymRing = (
    z: number,
    wTop: number,
    wMid: number,
    wLow: number,
    yCrown: number,
    yTop: number,
    yMid: number,
    yLow: number,
  ): Vec3Tuple[] => [
    [0, yCrown, z],
    [-wTop, yTop, z],
    [-wMid, yMid, z],
    [-wLow, yLow, z],
    [wLow, yLow, z],
    [wMid, yMid, z],
    [wTop, yTop, z],
  ];

  const makeBeveledStrapStations = (
    nodes: ReadonlyArray<{ x: number; y: number; z: number; halfW: number; h: number; tilt?: number }>,
  ): Vec3Tuple[][] =>
    nodes.map(({ x, y, z, halfW, h, tilt = 0 }) => {
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      const pt = (lx: number, ly: number): Vec3Tuple => [
        x + lx * c - ly * s,
        y + lx * s + ly * c,
        z,
      ];
      return [
        pt(-halfW * 0.72, h),
        pt(-halfW, h * 0.15),
        pt(-halfW * 0.88, -h * 0.45),
        pt(halfW * 0.88, -h * 0.45),
        pt(halfW, h * 0.15),
        pt(halfW * 0.72, h),
      ];
    });

  const makeBeveledSolid = (
    pts2D: ReadonlyArray<[number, number]>,
    depth: number,
    bevelT = 0.008,
    bevelS = 0.008,
    bevelSegs = 3,
    cornerBlend = 0.28,
  ): THREE.ExtrudeGeometry => {
    const shape = new THREE.Shape();
    const n = pts2D.length;
    const first = pts2D[0];
    const last = pts2D[n - 1];
    shape.moveTo(
      THREE.MathUtils.lerp(first[0], last[0], cornerBlend),
      THREE.MathUtils.lerp(first[1], last[1], cornerBlend),
    );
    for (let i = 0; i < n; i++) {
      const prev = pts2D[(i - 1 + n) % n];
      const curr = pts2D[i];
      const next = pts2D[(i + 1) % n];
      const ax = THREE.MathUtils.lerp(curr[0], prev[0], cornerBlend);
      const ay = THREE.MathUtils.lerp(curr[1], prev[1], cornerBlend);
      const bx = THREE.MathUtils.lerp(curr[0], next[0], cornerBlend);
      const by = THREE.MathUtils.lerp(curr[1], next[1], cornerBlend);
      shape.lineTo(ax, ay);
      shape.quadraticCurveTo(curr[0], curr[1], bx, by);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: bevelS,
      bevelSegments: bevelSegs,
      curveSegments: 12,
    });
    g.translate(0, 0, -depth * 0.5);
    g.computeVertexNormals();
    return trackGeo(g);
  };

  const buildAirfoilSpanLoft = (
    stations: ReadonlyArray<{
      x: number;
      zLead: number;
      zTrail: number;
      yCenter: number;
      thickness: number;
      camber?: number;
    }>,
    creaseAngleDeg = 36,
    uvScale = 0.52,
  ): THREE.BufferGeometry => {
    const profileU = [0.0, 0.05, 0.16, 0.34, 0.58, 0.82, 1.0, 0.82, 0.54, 0.24, 0.06];
    const profileT = [0.0, 0.26, 0.44, 0.52, 0.42, 0.22, 0.0, -0.18, -0.32, -0.32, -0.16];
    const ringLen = profileU.length;

    const rings: Vec3Tuple[][] = stations.map((st) => {
      const chord = st.zLead - st.zTrail;
      const cam = st.camber ?? 0.015;
      return profileU.map((u, idx) => {
        const z = st.zLead - u * chord;
        const y = st.yCenter + profileT[idx] * st.thickness + Math.sin(u * Math.PI) * cam * chord;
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
        if (outwardPosX) verts.push(...c, ...ring[jn], ...ring[j]);
        else verts.push(...c, ...ring[j], ...ring[jn]);
      }
    };
    capRing(rings[0], false);
    capRing(rings[rings.length - 1], true);

    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return trackGeo(computeCreasedNormals(raw, creaseAngleDeg, uvScale));
  };

  const makeAirfoilLouverGeo = (span: number, chord: number, thick: number): THREE.ExtrudeGeometry => {
    const hw = chord * 0.5;
    const ht = thick * 0.5;
    const g = makeBeveledSolid(
      [
        [-hw, 0],
        [-hw * 0.35, ht * 1.15],
        [hw * 0.45, ht * 0.95],
        [hw, 0],
        [hw * 0.45, -ht * 0.7],
        [-hw * 0.35, -ht * 0.85],
      ],
      span,
      thick * 0.24,
      thick * 0.20,
      2,
      0.32,
    );
    g.rotateY(Math.PI * 0.5);
    g.computeVertexNormals();
    return g;
  };

  // Shared micro-detail geometries (zero boxes, zero wires)
  const louverVaneGeo = makeAirfoilLouverGeo(0.115, 0.056, 0.014);
  const sideGillGeo = makeAirfoilLouverGeo(0.088, 0.044, 0.012);
  const wingFlapGeo = makeAirfoilLouverGeo(0.20, 0.12, 0.020);
  const beaconBeadGeo = trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
  beaconBeadGeo.scale(0.85, 0.65, 1.55);
  const microNodeGeo = trackGeo(new THREE.SphereGeometry(0.011, 8, 8));
  const tickDashGeo = makeAirfoilLouverGeo(0.024, 0.010, 0.008);

  /** Builds a sleek thin concentric segmented rotating circuit/magnetic ring (ZERO red blocks!) */
  const createThinCircuitRing = (
    parent: THREE.Object3D,
    radius: number,
    tube: number,
    arc: number,
    segCount: number,
    mat: THREE.Material,
    z: number,
    speed: number,
    dir: 1 | -1,
    tierIdx: number,
    companionRadius?: number,
    companionTube?: number,
    companionMat?: THREE.Material,
  ): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.z = z;
    const segGeo = getCachedTorusGeo(radius, tube, 10, 22, arc);
    const compGeo =
      companionRadius !== undefined && companionTube !== undefined && companionMat !== undefined
        ? getCachedTorusGeo(companionRadius, companionTube, 8, 18, arc)
        : null;
    const step = (Math.PI * 2) / segCount;
    for (let i = 0; i < segCount; i++) {
      const a = i * step;
      const seg = new THREE.Mesh(segGeo, mat);
      seg.rotation.z = a;
      grp.add(seg);
      if (compGeo && companionMat) {
        const comp = new THREE.Mesh(compGeo, companionMat);
        comp.rotation.z = a;
        comp.position.z = -0.007;
        grp.add(comp);
      }
    }
    parent.add(grp);
    animRings.push({ obj: grp, variantGroup: currentVariantRoot, speed, dir, baseAngle: 0, tierIdx });
    return grp;
  };

  /** Builds a radial precision index-tick / orbiting node ring (zero overlapping planes!) */
  const createNodeSpokeRing = (
    parent: THREE.Object3D,
    radius: number,
    count: number,
    mat: THREE.Material,
    useSpokes: boolean,
    z: number,
    speed: number,
    dir: 1 | -1,
    tierIdx: number,
    scale = 1.0,
  ): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.z = z;
    const step = (Math.PI * 2) / count;
    for (let i = 0; i < count; i++) {
      const a = i * step;
      const m = new THREE.Mesh(useSpokes ? tickDashGeo : microNodeGeo, mat);
      m.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      m.rotation.z = a;
      m.scale.setScalar(scale);
      grp.add(m);
    }
    parent.add(grp);
    animRings.push({ obj: grp, variantGroup: currentVariantRoot, speed, dir, baseAngle: 0, tierIdx });
    return grp;
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ── A. PROGRESSIVE CONCENTRIC ENGINE CIRCUIT RINGS (Lv 1 → Lv 31!) ─────────
  //    Each level blossoms OUTWARD & AFT with strictly non-overlapping radii/Z
  //    so earlier rings ALWAYS remain razor-sharp and clearly visible!
  // ══════════════════════════════════════════════════════════════════════════
  const buildEvolvingEngineRings = (parent: THREE.Object3D, style: GunmetalEngineId): void => {
    const baseGrp = new THREE.Group();
    baseGrp.name = `le_base_rings_${style}`;
    baseGrp.visible = true;
    parent.add(baseGrp);

    const t1 = makeTierBucket(parent, 1, `eng_ring_${style}`);
    const t2 = makeTierBucket(parent, 2, `eng_ring_${style}`);
    const t3 = makeTierBucket(parent, 3, `eng_ring_${style}`);
    const t4 = makeTierBucket(parent, 4, `eng_ring_${style}`);
    const t5 = makeTierBucket(parent, 5, `eng_ring_${style}`);
    const t6 = makeTierBucket(parent, 6, `eng_ring_${style}`);

    const innerSegs = style === 'hex_diamond' ? 6 : 4;
    const innerArc = style === 'hex_diamond' ? Math.PI * 0.22 : Math.PI * 0.34;
    const outerSegs = style === 'chevron_stealth' ? 5 : 3;
    const outerArc = style === 'chevron_stealth' ? Math.PI * 0.26 : Math.PI * 0.44;
    const rScale =
      style === 'halo_ring'
        ? 1.06
        : style === 'chevron_stealth'
          ? 1.14
          : 1.0;
    const zOffset =
      style === 'halo_ring'
        ? -0.10
        : style === 'chevron_stealth'
          ? -0.06
          : 0.0;

    for (const s of [-1, 1] as const) {
      const mAt = (grp: THREE.Group): THREE.Group => {
        const g = new THREE.Group();
        g.position.set(s * 0.54, -0.02, -1.78 + zOffset);
        grp.add(g);
        return g;
      };
      const aAt = (grp: THREE.Group): THREE.Group => {
        const g = new THREE.Group();
        g.position.set(s * 1.15, -0.03, -1.96);
        grp.add(g);
        return g;
      };

      // Lv 1 (Default): Clean inner stabilizer circuit ring on main & aux nozzles
      createThinCircuitRing(
        mAt(baseGrp),
        0.398 * rScale,
        0.0065,
        innerArc,
        innerSegs,
        mats.heatMat,
        -0.34,
        0.68,
        s === 1 ? 1 : -1,
        0,
        0.412 * rScale,
        0.0045,
        evoRingGlowMat,
      );
      createThinCircuitRing(
        aAt(baseGrp),
        0.188,
        0.0055,
        Math.PI * 0.44,
        3,
        evoRingGlowMat,
        -0.22,
        1.08,
        s === 1 ? -1 : 1,
        0,
        0.200,
        0.004,
        mats.heatMat,
      );

      // Lv 6 (T1): First outer counter-rotating phase ring
      createThinCircuitRing(
        mAt(t1),
        0.444 * rScale,
        0.006,
        outerArc,
        outerSegs,
        evoRingGlowMat,
        -0.41,
        0.96,
        s === 1 ? -1 : 1,
        1,
        0.456 * rScale,
        0.0042,
        mats.heatMat,
      );

      // Lv 11 (T2): Radial precision index-tick spokes + aux outer counter-ring
      createNodeSpokeRing(mAt(t2), 0.428 * rScale, style === 'hex_diamond' ? 12 : 8, evoTrimGlowMat, true, -0.375, 0.42, s === 1 ? 1 : -1, 2, 1.0);
      createThinCircuitRing(
        aAt(t2),
        0.224,
        0.0046,
        Math.PI * 0.28,
        4,
        mats.heatMat,
        -0.265,
        0.86,
        s === 1 ? 1 : -1,
        2,
      );

      // Lv 16 (T3): Mid-harmonic 6-segment bright pale-blue glow ring + aux phase nodes
      createThinCircuitRing(
        mAt(t3),
        0.480 * rScale,
        0.0065,
        Math.PI * 0.20,
        6,
        evoTrimGlowMat,
        -0.465,
        1.12,
        s === 1 ? 1 : -1,
        3,
      );
      createNodeSpokeRing(aAt(t3), 0.238, 4, evoTrimGlowMat, false, -0.265, 1.35, s === 1 ? -1 : 1, 3, 0.85);

      // Lv 21 (T4): Continuous hairline metallic outer guide track + 6 orbiting glowing beads
      createThinCircuitRing(mAt(t4), 0.508 * rScale, 0.0038, Math.PI * 2, 1, mats.heatMat, -0.505, 0.28, s === 1 ? -1 : 1, 4);
      createNodeSpokeRing(mAt(t4), 0.508 * rScale, 6, evoTrimGlowMat, false, -0.505, 0.78, s === 1 ? -1 : 1, 4, 1.0);
      createThinCircuitRing(
        aAt(t4),
        0.206,
        0.0042,
        Math.PI * 0.16,
        6,
        evoRingGlowMat,
        -0.305,
        1.22,
        s === 1 ? 1 : -1,
        4,
      );

      // Lv 26 (T5): Dual counter-spinning sweeping crown arcs + aux outer bright halo
      createThinCircuitRing(
        mAt(t5),
        0.532 * rScale,
        0.007,
        Math.PI * 0.30,
        4,
        evoTrimGlowMat,
        -0.545,
        1.28,
        s === 1 ? 1 : -1,
        5,
        0.544 * rScale,
        0.0042,
        mats.heatMat,
      );
      createThinCircuitRing(
        aAt(t5),
        0.248,
        0.005,
        Math.PI * 0.42,
        3,
        evoTrimGlowMat,
        -0.340,
        0.92,
        s === 1 ? -1 : 1,
        5,
      );

      // Lv 31 (T6 — Apex): 12-dash precision circuit ring + 3 radiant collector arcs + aux apex ring
      createThinCircuitRing(
        mAt(t6),
        0.566 * rScale,
        0.0052,
        Math.PI * 0.085,
        12,
        mats.heatMat,
        -0.59,
        0.64,
        s === 1 ? -1 : 1,
        6,
      );
      createThinCircuitRing(
        mAt(t6),
        0.584 * rScale,
        0.0068,
        Math.PI * 0.38,
        3,
        evoTrimGlowMat,
        -0.605,
        1.42,
        s === 1 ? 1 : -1,
        6,
      );
      createThinCircuitRing(
        aAt(t6),
        0.268,
        0.0044,
        Math.PI * 0.19,
        6,
        evoTrimGlowMat,
        -0.375,
        1.48,
        s === 1 ? 1 : -1,
        6,
      );
    }
  };

  const builtEngines = new Set<GunmetalEngineId>();
  const ensureEngine = (style: GunmetalEngineId): void => {
    if (builtEngines.has(style)) return;
    builtEngines.add(style);
    currentVariantRoot = targets.engineGroups[style];
    buildEvolvingEngineRings(targets.engineGroups[style], style);
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ── B. NON-OVERLAPPING, HIGH-DETAIL SYMMETRICAL HULL ARMOR (ALL 4 HULLS!) ──
  //    Each tier owns an EXCLUSIVE (x, z) lane — ZERO burial of older details!
  // ══════════════════════════════════════════════════════════════════════════
  const buildHullEvolution = (
    parent: THREE.Object3D,
    tag: GunmetalHullId,
    spineLift: number,
    shoulderOut: number,
  ): void => {
    const t1 = makeTierBucket(parent, 1, `hull_${tag}`);
    const t2 = makeTierBucket(parent, 2, `hull_${tag}`);
    const t3 = makeTierBucket(parent, 3, `hull_${tag}`);
    const t4 = makeTierBucket(parent, 4, `hull_${tag}`);
    const t5 = makeTierBucket(parent, 5, `hull_${tag}`);
    const t6 = makeTierBucket(parent, 6, `hull_${tag}`);

    // ── T1 (Lv 6): Shoulder Strake Lane (x = 0.52..0.64) + Aft Nacelle Collar (x = 0.90..1.14)
    {
      const mainStrake = makeBeveledStrapStations([
        { x: 0.44 + shoulderOut * 0.2, y: 0.30 + spineLift * 0.2, z: 1.18, halfW: 0.056, h: 0.032, tilt: -0.26 },
        { x: 0.54 + shoulderOut * 0.4, y: 0.36 + spineLift * 0.35, z: 0.68, halfW: 0.082, h: 0.042, tilt: -0.22 },
        { x: 0.60 + shoulderOut * 0.45, y: 0.37 + spineLift * 0.35, z: 0.06, halfW: 0.092, h: 0.046, tilt: -0.20 },
        { x: 0.58 + shoulderOut * 0.4, y: 0.33 + spineLift * 0.25, z: -0.62, halfW: 0.082, h: 0.040, tilt: -0.22 },
        { x: 0.52 + shoulderOut * 0.25, y: 0.27 + spineLift * 0.2, z: -1.18, halfW: 0.058, h: 0.028, tilt: -0.20 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(mainStrake, 2), 0.22, 1), 36, 0.50),
        mats.mainMat,
        t1,
      );

      // Visible proud pale-blue accent edge along T1's outer crest
      const t1Glow = makeBeveledStrapStations([
        { x: 0.495 + shoulderOut * 0.2, y: 0.324 + spineLift * 0.2, z: 1.12, halfW: 0.015, h: 0.013, tilt: -0.24 },
        { x: 0.618 + shoulderOut * 0.4, y: 0.386 + spineLift * 0.35, z: 0.64, halfW: 0.018, h: 0.015, tilt: -0.22 },
        { x: 0.688 + shoulderOut * 0.45, y: 0.396 + spineLift * 0.35, z: 0.04, halfW: 0.020, h: 0.016, tilt: -0.20 },
        { x: 0.656 + shoulderOut * 0.4, y: 0.354 + spineLift * 0.25, z: -0.60, halfW: 0.017, h: 0.014, tilt: -0.22 },
        { x: 0.575 + shoulderOut * 0.25, y: 0.292 + spineLift * 0.2, z: -1.14, halfW: 0.014, h: 0.012, tilt: -0.20 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(t1Glow, 2), 0.24, 1), 30, 0.62),
        evoTrimGlowMat,
        t1,
        false,
      );

      // Aft outer nacelle shoulder blend fairing locking hull cleanly into tail fin root zone
      const aftShoulder = makeBeveledStrapStations([
        { x: 0.88, y: 0.285, z: -0.34, halfW: 0.075, h: 0.034, tilt: -0.18 },
        { x: 1.02, y: 0.295, z: -0.84, halfW: 0.095, h: 0.040, tilt: -0.12 },
        { x: 1.12, y: 0.285, z: -1.38, halfW: 0.095, h: 0.036, tilt: -0.06 },
        { x: 1.08, y: 0.245, z: -1.78, halfW: 0.065, h: 0.024, tilt: -0.08 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(aftShoulder, 2), 0.22, 1), 36, 0.52),
        mats.darkMat,
        t1,
      );
    }

    // ── T2 (Lv 11): Forward Cheek Cowls (ahead of T1) + Spine Louver Bays (x = 0.24..0.31) + Outer Gills
    {
      const cheekCowl = makeBeveledStrapStations([
        { x: 0.31, y: 0.145, z: 1.86, halfW: 0.046, h: 0.026, tilt: -0.34 },
        { x: 0.42, y: 0.215, z: 1.50, halfW: 0.068, h: 0.038, tilt: -0.30 },
        { x: 0.48, y: 0.260, z: 1.20, halfW: 0.072, h: 0.036, tilt: -0.26 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(cheekCowl, 2), 0.22, 1), 34, 0.55),
        mats.darkMat,
        t2,
      );

      // Spine cooling louver bays — EXCLUSIVE lane x = 0.24..0.32, z = +0.58..-0.54 (T6 stays narrower!)
      const louverFrame = makeBeveledStrapStations([
        { x: 0.275 + shoulderOut * 0.2, y: 0.415 + spineLift * 0.65, z: 0.62, halfW: 0.064, h: 0.024, tilt: -0.28 },
        { x: 0.285 + shoulderOut * 0.22, y: 0.422 + spineLift * 0.72, z: 0.06, halfW: 0.072, h: 0.026, tilt: -0.28 },
        { x: 0.255 + shoulderOut * 0.2, y: 0.392 + spineLift * 0.60, z: -0.54, halfW: 0.060, h: 0.022, tilt: -0.26 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(louverFrame, 2), 0.22, 1), 32, 0.58),
        mats.darkMat,
        t2,
      );

      for (const s of [-1, 1] as const) {
        for (let i = 0; i < 6; i++) {
          const z = 0.50 - i * 0.19;
          const yCurve = 0.436 + spineLift * 0.72 - Math.abs(i - 2.0) * 0.007;
          const lv = new THREE.Mesh(louverVaneGeo, mats.heatMat);
          lv.position.set(s * (0.28 + shoulderOut * 0.22), yCurve, z);
          lv.rotation.set(0.24, 0, s * -0.28);
          t2.add(lv);
          animLouvers.push({ obj: lv, variantGroup: currentVariantRoot, axis: 'x', baseAngle: 0.24, swing: 0.32, side: s, tierIdx: 2 });
        }
        // Aft-forward flank outer stepped cooling gills (exclusive lane outboard of T5 & ahead of T1 aftShoulder!)
        for (let gi = 0; gi < 4; gi++) {
          const gz = 0.42 - gi * 0.20;
          const gMesh = new THREE.Mesh(sideGillGeo, gi % 2 === 0 ? mats.bevelMat : mats.heatMat);
          gMesh.position.set(s * (0.91 + gi * 0.012 + shoulderOut * 0.15), 0.255 - gi * 0.008, gz);
          gMesh.rotation.set(0.18, s * -0.14, s * -0.34);
          t2.add(gMesh);
        }
      }
    }

    // ── T3 (Lv 16): Transverse Dorsal Arches (z = +0.76 & -0.68, NEVER buried by T6!) + Intake Brow + Nacelle Blade
    {
      const makeCenteredArch = (
        z: number,
        spanHalfX: number,
        yBase: number,
        yCrown: number,
        thick: number,
        depthZ: number,
        mat: THREE.Material,
        parentGrp: THREE.Group,
      ): void => {
        const pts: Vec3Tuple[] = [];
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const ang = Math.PI * (1 - t);
          pts.push([Math.cos(ang) * spanHalfX, yBase + Math.sin(ang) * (yCrown - yBase), z + depthZ * 0.5]);
        }
        const fOuter = pts;
        const bOuter = pts.map(([x, y]) => [x, y, z - depthZ * 0.5] as Vec3Tuple);
        const fInner = pts.map(([x, y]) => [x * 0.90, y - thick, z + depthZ * 0.5] as Vec3Tuple);
        const bInner = pts.map(([x, y]) => [x * 0.90, y - thick, z - depthZ * 0.5] as Vec3Tuple);

        const verts: number[] = [];
        for (let i = 0; i < segs; i++) {
          pushQuad(verts, fOuter[i], fOuter[i + 1], bOuter[i + 1], bOuter[i], true);
          pushQuad(verts, fInner[i], fInner[i + 1], bInner[i + 1], bInner[i], false);
          pushQuad(verts, fOuter[i], fOuter[i + 1], fInner[i + 1], fInner[i], false);
          pushQuad(verts, bOuter[i], bOuter[i + 1], bInner[i + 1], bInner[i], true);
        }
        pushQuad(verts, fOuter[0], fInner[0], bInner[0], bOuter[0], false);
        pushQuad(verts, fOuter[segs], fInner[segs], bInner[segs], bOuter[segs], true);
        const raw = new THREE.BufferGeometry();
        raw.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        const mesh = new THREE.Mesh(trackGeo(computeCreasedNormals(raw, 38, 0.58)), mat);
        mesh.castShadow = true;
        parentGrp.add(mesh);
      };

      // Front arch at z = +0.76 (strictly ahead of T2 louvers & T6 center crown!)
      makeCenteredArch(0.76, 0.54 + shoulderOut * 0.35, 0.35, 0.535 + spineLift * 0.85, 0.036, 0.16, mats.mainMat, t3);
      makeCenteredArch(0.76, 0.51 + shoulderOut * 0.32, 0.365, 0.554 + spineLift * 0.85, 0.018, 0.055, evoTrimGlowMat, t3);
      // Rear arch at z = -0.68 (strictly behind T2 louvers & T6 center crown!)
      makeCenteredArch(-0.68, 0.49 + shoulderOut * 0.35, 0.30, 0.485 + spineLift * 0.78, 0.034, 0.15, mats.mainMat, t3);
      makeCenteredArch(-0.68, 0.46 + shoulderOut * 0.32, 0.315, 0.504 + spineLift * 0.78, 0.018, 0.052, evoTrimGlowMat, t3);

      // Symmetrical forward intake brow cowls with radiant leading glow lip
      const intakeBrow = makeBeveledStrapStations([
        { x: 0.62, y: 0.34, z: 1.24, halfW: 0.062, h: 0.032, tilt: -0.18 },
        { x: 0.88, y: 0.32, z: 1.12, halfW: 0.125, h: 0.034, tilt: -0.34 },
        { x: 1.14, y: 0.24, z: 0.94, halfW: 0.088, h: 0.028, tilt: -0.44 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(intakeBrow, 2), 0.22, 1), 36, 0.56),
        mats.bevelMat,
        t3,
      );
      const browGlow = makeBeveledStrapStations([
        { x: 0.64, y: 0.356, z: 1.265, halfW: 0.018, h: 0.012, tilt: -0.18 },
        { x: 0.88, y: 0.338, z: 1.15, halfW: 0.022, h: 0.014, tilt: -0.34 },
        { x: 1.12, y: 0.258, z: 0.97, halfW: 0.016, h: 0.012, tilt: -0.44 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(browGlow, 2), 0.24, 1), 30, 0.62),
        evoTrimGlowMat,
        t3,
        false,
      );

      // Outer nacelle flank blade outside T1 aft shoulder
      const nacBlade = makeBeveledStrapStations([
        { x: 1.18, y: 0.23, z: -0.52, halfW: 0.034, h: 0.022, tilt: -0.32 },
        { x: 1.26, y: 0.22, z: -1.06, halfW: 0.042, h: 0.026, tilt: -0.28 },
        { x: 1.22, y: 0.19, z: -1.56, halfW: 0.030, h: 0.020, tilt: -0.28 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(nacBlade, 2), 0.22, 1), 34, 0.58),
        mats.heatMat,
        t3,
      );
    }

    // ── T4 (Lv 21): Exclusive Bright Glowing Conduit Lane (x = 0.40..0.51 — NEVER covered by T5/T6!) + Brow Frame + Chin
    {
      const innerGlowConduit = makeBeveledStrapStations([
        { x: 0.37 + shoulderOut * 0.2, y: 0.330 + spineLift * 0.25, z: 1.06, halfW: 0.016, h: 0.014, tilt: -0.24 },
        { x: 0.44 + shoulderOut * 0.3, y: 0.402 + spineLift * 0.42, z: 0.54, halfW: 0.019, h: 0.016, tilt: -0.22 },
        { x: 0.48 + shoulderOut * 0.35, y: 0.412 + spineLift * 0.42, z: -0.02, halfW: 0.021, h: 0.016, tilt: -0.20 },
        { x: 0.46 + shoulderOut * 0.3, y: 0.370 + spineLift * 0.32, z: -0.68, halfW: 0.018, h: 0.014, tilt: -0.22 },
        { x: 0.42 + shoulderOut * 0.2, y: 0.308 + spineLift * 0.2, z: -1.20, halfW: 0.015, h: 0.012, tilt: -0.20 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(innerGlowConduit, 2), 0.24, 1), 32, 0.65),
        evoTrimGlowMat,
        t4,
        false,
      );

      // Symmetrical armored brow side-plates hugging cockpit visor edges
      const browSide = makeBeveledStrapStations([
        { x: 0.27, y: 0.20, z: 1.76, halfW: 0.036, h: 0.020, tilt: -0.56 },
        { x: 0.36, y: 0.27, z: 1.44, halfW: 0.048, h: 0.026, tilt: -0.48 },
        { x: 0.40, y: 0.30, z: 1.18, halfW: 0.044, h: 0.022, tilt: -0.40 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(browSide, 2), 0.22, 1), 34, 0.60),
        mats.heatMat,
        t4,
      );

      // Ventral chin armor strakes + bright bottom keel accent line
      const chinStrake = makeBeveledStrapStations([
        { x: 0.14, y: -0.21, z: 1.66, halfW: 0.042, h: 0.022, tilt: 0.22 },
        { x: 0.24, y: -0.31, z: 1.04, halfW: 0.068, h: 0.030, tilt: 0.18 },
        { x: 0.26, y: -0.36, z: 0.32, halfW: 0.072, h: 0.032, tilt: 0.14 },
        { x: 0.21, y: -0.30, z: -0.54, halfW: 0.056, h: 0.024, tilt: 0.14 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(chinStrake, 2), 0.22, 1), 34, 0.54),
        mats.mainMat,
        t4,
      );
      const chinGlow = makeBeveledStrapStations([
        { x: 0.14, y: -0.225, z: 1.60, halfW: 0.012, h: 0.009, tilt: 0.22 },
        { x: 0.24, y: -0.332, z: 0.96, halfW: 0.015, h: 0.010, tilt: 0.18 },
        { x: 0.26, y: -0.382, z: 0.28, halfW: 0.015, h: 0.010, tilt: 0.14 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(chinGlow, 2), 0.22, 1), 30, 0.62),
        evoTrimGlowMat,
        t4,
        false,
      );
    }

    // ── T5 (Lv 26): Stepped OUTER Shoulder Wing-Blend Armor (x = 0.72..0.88 — BESIDE T1, ZERO overlap!) + Aft Spine
    {
      const outerShoulder = makeBeveledStrapStations([
        { x: 0.72 + shoulderOut * 0.30, y: 0.33 + spineLift * 0.20, z: 0.48, halfW: 0.062, h: 0.036, tilt: -0.26 },
        { x: 0.78 + shoulderOut * 0.34, y: 0.34 + spineLift * 0.20, z: -0.06, halfW: 0.072, h: 0.042, tilt: -0.24 },
        { x: 0.81 + shoulderOut * 0.30, y: 0.31 + spineLift * 0.15, z: -0.74, halfW: 0.068, h: 0.036, tilt: -0.24 },
        { x: 0.76 + shoulderOut * 0.22, y: 0.26 + spineLift * 0.10, z: -1.26, halfW: 0.052, h: 0.026, tilt: -0.22 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(outerShoulder, 2), 0.22, 1), 36, 0.48),
        mats.mainMat,
        t5,
      );

      // Radiant outer energy seam running alongside T5's outer edge
      const outerGlow = makeBeveledStrapStations([
        { x: 0.77 + shoulderOut * 0.30, y: 0.344 + spineLift * 0.20, z: 0.44, halfW: 0.014, h: 0.013, tilt: -0.26 },
        { x: 0.84 + shoulderOut * 0.34, y: 0.356 + spineLift * 0.20, z: -0.08, halfW: 0.016, h: 0.014, tilt: -0.24 },
        { x: 0.865 + shoulderOut * 0.30, y: 0.324 + spineLift * 0.15, z: -0.72, halfW: 0.015, h: 0.013, tilt: -0.24 },
        { x: 0.805 + shoulderOut * 0.22, y: 0.274 + spineLift * 0.10, z: -1.20, halfW: 0.013, h: 0.011, tilt: -0.22 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(outerGlow, 2), 0.24, 1), 32, 0.60),
        evoTrimGlowMat,
        t5,
        false,
      );

      // Centerline aft stabilizer spine starting strictly BEHIND T3's rear arch (z = -0.82 -> -2.06)
      const aftCrest = [
        makeSymRing(-0.82, 0.068, 0.104, 0.086, 0.495 + spineLift * 0.62, 0.468 + spineLift * 0.56, 0.415 + spineLift * 0.45, 0.365),
        makeSymRing(-1.26, 0.048, 0.076, 0.062, 0.405 + spineLift * 0.42, 0.382 + spineLift * 0.38, 0.315, 0.255),
        makeSymRing(-1.68, 0.030, 0.048, 0.040, 0.305, 0.288, 0.222, 0.178),
        makeSymRing(-2.06, 0.014, 0.022, 0.018, 0.205, 0.195, 0.160, 0.142),
      ];
      const aftMesh = new THREE.Mesh(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(aftCrest, 2), 0.22, 1), 34, 0.58),
        mats.bevelMat,
      );
      aftMesh.castShadow = true;
      t5.add(aftMesh);
    }

    // ── T6 (Lv 31): Narrow Centerline Apex Crown (x ≤ 0.175, z = +0.58..-0.52 — ZERO overlap with T2/T3/T4!)
    {
      const crownStations = [
        makeSymRing(0.58, 0.095, 0.145, 0.12, 0.558 + spineLift * 0.90, 0.532 + spineLift * 0.85, 0.482 + spineLift * 0.78, 0.452 + spineLift * 0.70),
        makeSymRing(0.10, 0.115, 0.172, 0.145, 0.576 + spineLift * 0.92, 0.548 + spineLift * 0.88, 0.494 + spineLift * 0.80, 0.460 + spineLift * 0.72),
        makeSymRing(-0.52, 0.088, 0.132, 0.11, 0.532 + spineLift * 0.82, 0.508 + spineLift * 0.78, 0.460 + spineLift * 0.70, 0.432 + spineLift * 0.62),
      ];
      const crownMesh = new THREE.Mesh(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(crownStations, 2), 0.22, 1), 36, 0.52),
        mats.mainMat,
      );
      crownMesh.castShadow = true;
      t6.add(crownMesh);

      // Blazing pale-blue centerline crown spine core
      const crownGlow = [
        makeSymRing(0.56, 0.018, 0.025, 0.018, 0.574 + spineLift * 0.90, 0.568 + spineLift * 0.90, 0.552 + spineLift * 0.88, 0.546 + spineLift * 0.88),
        makeSymRing(0.08, 0.024, 0.032, 0.024, 0.594 + spineLift * 0.92, 0.586 + spineLift * 0.92, 0.566 + spineLift * 0.90, 0.558 + spineLift * 0.90),
        makeSymRing(-0.50, 0.018, 0.024, 0.018, 0.548 + spineLift * 0.82, 0.542 + spineLift * 0.82, 0.526 + spineLift * 0.80, 0.520 + spineLift * 0.80),
      ];
      t6.add(
        new THREE.Mesh(
          buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(crownGlow, 2), 0.22, 1), 30, 0.65),
          evoTrimGlowMat,
        ),
      );

      // Forward apex nose ridge crest (strictly AHEAD of T3's front arch at z = +0.76!)
      const noseCrest = [
        makeSymRing(1.30, 0.042, 0.068, 0.056, 0.486 + spineLift * 0.78, 0.466 + spineLift * 0.74, 0.428 + spineLift * 0.66, 0.405),
        makeSymRing(0.92, 0.066, 0.104, 0.086, 0.548 + spineLift * 0.86, 0.524 + spineLift * 0.82, 0.478 + spineLift * 0.74, 0.448),
      ];
      const noseMesh = new THREE.Mesh(
        buildLoftedClosedMesh(filletStationsRings3D(noseCrest, 0.22, 1), 34, 0.56),
        mats.heatMat,
      );
      noseMesh.castShadow = true;
      t6.add(noseMesh);

      // Nacelle-to-tail rear lock bridges raised & swept aft cleanly clear of T1 aftShoulder
      const tailBridge = makeBeveledStrapStations([
        { x: 0.70 + shoulderOut * 0.22, y: 0.345, z: -1.16, halfW: 0.052, h: 0.024, tilt: -0.14 },
        { x: 0.88 + shoulderOut * 0.16, y: 0.354, z: -1.36, halfW: 0.056, h: 0.026, tilt: -0.08 },
        { x: 1.04, y: 0.350, z: -1.58, halfW: 0.048, h: 0.022, tilt: -0.04 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(tailBridge, 2), 0.22, 1), 34, 0.56),
        mats.bevelMat,
        t6,
      );
      const bridgeGlow = makeBeveledStrapStations([
        { x: 0.70 + shoulderOut * 0.22, y: 0.365, z: -1.18, halfW: 0.013, h: 0.010, tilt: -0.14 },
        { x: 0.88 + shoulderOut * 0.16, y: 0.376, z: -1.37, halfW: 0.014, h: 0.011, tilt: -0.08 },
        { x: 1.03, y: 0.370, z: -1.56, halfW: 0.012, h: 0.010, tilt: -0.04 },
      ]);
      addSymmetricLoft(
        buildLoftedClosedMesh(filletStationsRings3D(subdivideStationsSmooth(bridgeGlow, 2), 0.22, 1), 30, 0.62),
        evoTrimGlowMat,
        t6,
        false,
      );

      for (const s of [-1, 1] as const) {
        const bc = new THREE.Mesh(beaconBeadGeo, evoTrimGlowMat);
        bc.position.set(s * 0.68, 0.36 + spineLift * 0.20, -1.24);
        bc.scale.set(0.95, 0.85, 1.50);
        t6.add(bc);
        animBeacons.push({ obj: bc, variantGroup: currentVariantRoot, baseScaleX: 0.95, baseScaleY: 0.85, baseScaleZ: 1.50, phase: 0, tierIdx: 6 });
      }
    }
  };

  const HULL_EVO_PARAMS: Record<GunmetalHullId, [number, number]> = {
    valkyrie: [0.0, 0.0],
    razor: [0.032, -0.02],
    aegis: [0.008, 0.045],
    phantom: [0.042, 0.01],
  };
  const builtHulls = new Set<GunmetalHullId>();
  const ensureHull = (id: GunmetalHullId): void => {
    if (builtHulls.has(id)) return;
    builtHulls.add(id);
    const [spineLift, shoulderOut] = HULL_EVO_PARAMS[id];
    currentVariantRoot = targets.hullGroups[id];
    buildHullEvolution(targets.hullGroups[id], id, spineLift, shoulderOut);
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ── C. NON-OVERLAPPING CONFORMAL WING ARMOR STRAKES (ALL 4 WINGS) ──────────
  //    Each tier owns an EXCLUSIVE chord fraction — ZERO overlap, NO extension!
  // ══════════════════════════════════════════════════════════════════════════
  interface WingProfilePts {
    x0: number;
    z0F: number;
    z0B: number;
    y0: number;
    x1: number;
    z1F: number;
    z1B: number;
    y1: number;
    x2: number;
    z2F: number;
    z2B: number;
    y2: number;
  }

  const buildWingEvolution = (
    parent: THREE.Object3D,
    tag: GunmetalWingId,
    p: WingProfilePts,
  ): void => {
    const t1 = makeTierBucket(parent, 1, `wing_${tag}`);
    const t2 = makeTierBucket(parent, 2, `wing_${tag}`);
    const t3 = makeTierBucket(parent, 3, `wing_${tag}`);
    const t4 = makeTierBucket(parent, 4, `wing_${tag}`);
    const t5 = makeTierBucket(parent, 5, `wing_${tag}`);
    const t6 = makeTierBucket(parent, 6, `wing_${tag}`);

    const lerpPt = (a: number, b: number, c: number, f: number): number =>
      f <= 0.5 ? THREE.MathUtils.lerp(a, b, f * 2) : THREE.MathUtils.lerp(b, c, (f - 0.5) * 2);

    const sampleChord = (f: number, leadFrac: number, trailFrac: number) => {
      const x = lerpPt(p.x0, p.x1, p.x2, f);
      const zF = lerpPt(p.z0F, p.z1F, p.z2F, f);
      const zB = lerpPt(p.z0B, p.z1B, p.z2B, f);
      const y = lerpPt(p.y0, p.y1, p.y2, f);
      return {
        x,
        y,
        zLead: THREE.MathUtils.lerp(zF, zB, leadFrac),
        zTrail: THREE.MathUtils.lerp(zF, zB, trailFrac),
      };
    };

    // T1 (Lv 6): Inner wing-root plate (span 0.00..0.24, chord 0.28..0.82) + visible root glow edge
    {
      const s0 = sampleChord(0.0, 0.28, 0.80);
      const s1 = sampleChord(0.24, 0.30, 0.78);
      const rootGeo = buildAirfoilSpanLoft([
        { x: s0.x, zLead: s0.zLead, zTrail: s0.zTrail, yCenter: s0.y + 0.018, thickness: 0.044, camber: 0.010 },
        { x: s1.x, zLead: s1.zLead, zTrail: s1.zTrail, yCenter: s1.y + 0.014, thickness: 0.030, camber: 0.007 },
      ]);
      addSymmetricLoft(rootGeo, mats.mainMat, t1);

      const g0 = sampleChord(0.02, 0.82, 0.87);
      const g1 = sampleChord(0.24, 0.80, 0.85);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: g0.x, zLead: g0.zLead, zTrail: g0.zTrail, yCenter: g0.y + 0.020, thickness: 0.014, camber: 0.0 },
          { x: g1.x, zLead: g1.zLead, zTrail: g1.zTrail, yCenter: g1.y + 0.016, thickness: 0.011, camber: 0.0 },
        ]),
        evoTrimGlowMat,
        t1,
        false,
      );
    }

    // T2 (Lv 11): Inner leading-edge shoulder fillet (span 0.04..0.50, EXCLUSIVE chord 0.06..0.24!)
    {
      const s0 = sampleChord(0.04, 0.06, 0.24);
      const s1 = sampleChord(0.28, 0.06, 0.23);
      const s2 = sampleChord(0.50, 0.08, 0.22);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: s0.x, zLead: s0.zLead, zTrail: s0.zTrail, yCenter: s0.y + 0.022, thickness: 0.038, camber: 0.009 },
          { x: s1.x, zLead: s1.zLead, zTrail: s1.zTrail, yCenter: s1.y + 0.018, thickness: 0.028, camber: 0.007 },
          { x: s2.x, zLead: s2.zLead, zTrail: s2.zTrail, yCenter: s2.y + 0.012, thickness: 0.018, camber: 0.005 },
        ]),
        mats.darkMat,
        t2,
      );
    }

    // T3 (Lv 16): Mid-chord primary armor rib (span 0.26..0.86, EXCLUSIVE chord 0.29..0.50!) + proud accent crest
    {
      const s0 = sampleChord(0.26, 0.29, 0.50);
      const s1 = sampleChord(0.56, 0.30, 0.49);
      const s2 = sampleChord(0.86, 0.32, 0.47);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: s0.x, zLead: s0.zLead, zTrail: s0.zTrail, yCenter: s0.y + 0.022, thickness: 0.036, camber: 0.009 },
          { x: s1.x, zLead: s1.zLead, zTrail: s1.zTrail, yCenter: s1.y + 0.017, thickness: 0.026, camber: 0.006 },
          { x: s2.x, zLead: s2.zLead, zTrail: s2.zTrail, yCenter: s2.y + 0.011, thickness: 0.016, camber: 0.004 },
        ]),
        mats.mainMat,
        t3,
      );
      const t0 = sampleChord(0.28, 0.36, 0.43);
      const tM = sampleChord(0.56, 0.37, 0.43);
      const tE = sampleChord(0.84, 0.38, 0.43);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: t0.x, zLead: t0.zLead, zTrail: t0.zTrail, yCenter: t0.y + 0.038, thickness: 0.016, camber: 0.004 },
          { x: tM.x, zLead: tM.zLead, zTrail: tM.zTrail, yCenter: tM.y + 0.029, thickness: 0.013, camber: 0.003 },
          { x: tE.x, zLead: tE.zLead, zTrail: tE.zTrail, yCenter: tE.y + 0.019, thickness: 0.010, camber: 0.002 },
        ]),
        mats.bevelMat,
        t3,
      );
    }

    // T4 (Lv 21): Exposed radiant pale-blue plasma groove (EXCLUSIVE chord 0.53..0.60!) + 2 animated micro-flaps
    {
      const g0 = sampleChord(0.26, 0.53, 0.59);
      const g1 = sampleChord(0.56, 0.53, 0.59);
      const g2 = sampleChord(0.86, 0.52, 0.58);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: g0.x, zLead: g0.zLead, zTrail: g0.zTrail, yCenter: g0.y + 0.022, thickness: 0.015, camber: 0.0 },
          { x: g1.x, zLead: g1.zLead, zTrail: g1.zTrail, yCenter: g1.y + 0.017, thickness: 0.013, camber: 0.0 },
          { x: g2.x, zLead: g2.zLead, zTrail: g2.zTrail, yCenter: g2.y + 0.012, thickness: 0.010, camber: 0.0 },
        ]),
        evoTrimGlowMat,
        t4,
        false,
      );

      for (const fSpan of [0.22, 0.42]) {
        const fp = sampleChord(fSpan, 0.84, 0.96);
        for (const s of [-1, 1] as const) {
          const flap = new THREE.Mesh(wingFlapGeo, mats.heatMat);
          flap.position.set(s * fp.x, fp.y + 0.009, fp.zTrail);
          flap.rotation.y = s * (tag === 'forward_canard' ? 0.28 : -0.34);
          flap.scale.setScalar(fSpan > 0.3 ? 0.82 : 1.0);
          t4.add(flap);
          animLouvers.push({ obj: flap, variantGroup: currentVariantRoot, axis: 'x', baseAngle: 0, swing: 0.22, side: s, tierIdx: 4 });
        }
      }
    }

    // T5 (Lv 26): Aft secondary armor rib (EXCLUSIVE chord 0.63..0.80, BEHIND T4 glow groove!)
    {
      const s0 = sampleChord(0.28, 0.63, 0.80);
      const s1 = sampleChord(0.58, 0.63, 0.79);
      const s2 = sampleChord(0.86, 0.64, 0.78);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: s0.x, zLead: s0.zLead, zTrail: s0.zTrail, yCenter: s0.y + 0.018, thickness: 0.030, camber: 0.007 },
          { x: s1.x, zLead: s1.zLead, zTrail: s1.zTrail, yCenter: s1.y + 0.014, thickness: 0.022, camber: 0.005 },
          { x: s2.x, zLead: s2.zLead, zTrail: s2.zTrail, yCenter: s2.y + 0.009, thickness: 0.014, camber: 0.003 },
        ]),
        mats.darkMat,
        t5,
      );
      const g0 = sampleChord(0.30, 0.81, 0.85);
      const g1 = sampleChord(0.84, 0.80, 0.84);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: g0.x, zLead: g0.zLead, zTrail: g0.zTrail, yCenter: g0.y + 0.015, thickness: 0.010, camber: 0.0 },
          { x: g1.x, zLead: g1.zLead, zTrail: g1.zTrail, yCenter: g1.y + 0.010, thickness: 0.008, camber: 0.0 },
        ]),
        evoTrimGlowMat,
        t5,
        false,
      );
    }

    // T6 (Lv 31): Outer leading-edge cuff (span 0.54..0.92, OUTBOARD of T2!) + outer micro-fence + tip beacon
    {
      const c0 = sampleChord(0.54, 0.08, 0.24);
      const c1 = sampleChord(0.92, 0.10, 0.26);
      addSymmetricLoft(
        buildAirfoilSpanLoft([
          { x: c0.x, zLead: c0.zLead, zTrail: c0.zTrail, yCenter: c0.y + 0.016, thickness: 0.024, camber: 0.005 },
          { x: c1.x, zLead: c1.zLead, zTrail: c1.zTrail, yCenter: c1.y + 0.011, thickness: 0.015, camber: 0.003 },
        ]),
        mats.heatMat,
        t6,
      );

      const bp = sampleChord(0.90, 0.34, 0.50);
      for (const s of [-1, 1] as const) {
        const bc = new THREE.Mesh(beaconBeadGeo, evoTrimGlowMat);
        bc.position.set(s * bp.x, bp.y + 0.022, (bp.zLead + bp.zTrail) * 0.5);
        bc.rotation.y = s * (tag === 'forward_canard' ? 0.38 : -0.58);
        bc.scale.set(0.68, 0.58, 1.40);
        t6.add(bc);
        animBeacons.push({ obj: bc, variantGroup: currentVariantRoot, baseScaleX: 0.68, baseScaleY: 0.58, baseScaleZ: 1.40, phase: 1.2, tierIdx: 6 });
      }
    }
  };

  const WING_EVO_PARAMS: Record<GunmetalWingId, WingProfilePts> = {
    swept_le: {
      x0: 1.54, z0F: 0.08, z0B: -1.16, y0: 0.125,
      x1: 2.34, z1F: -0.66, z1B: -1.56, y1: 0.056,
      x2: 3.24, z2F: -1.36, z2B: -1.88, y2: 0.032,
    },
    gull_crank: {
      x0: 1.58, z0F: 0.06, z0B: -1.14, y0: 0.068,
      x1: 2.04, z1F: -0.16, z1B: -1.18, y1: -0.012,
      x2: 3.24, z2F: -1.26, z2B: -1.82, y2: 0.128,
    },
    forward_canard: {
      x0: 1.60, z0F: 0.16, z0B: -1.08, y0: 0.122,
      x1: 2.28, z1F: 0.34, z1B: -0.78, y1: 0.082,
      x2: 3.16, z2F: 0.62, z2B: -0.26, y2: 0.068,
    },
    split_delta: {
      x0: 1.64, z0F: 0.02, z0B: -1.58, y0: 0.125,
      x1: 2.38, z1F: -0.58, z1B: -1.78, y1: 0.072,
      x2: 3.24, z2F: -1.30, z2B: -1.88, y2: 0.036,
    },
  };
  const builtWings = new Set<GunmetalWingId>();
  const ensureWing = (id: GunmetalWingId): void => {
    if (builtWings.has(id)) return;
    builtWings.add(id);
    currentVariantRoot = targets.wingGroups[id];
    buildWingEvolution(targets.wingGroups[id], id, WING_EVO_PARAMS[id]);
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ── D. NON-OVERLAPPING EXACT MIRROR TAIL FIN ARMOR KITS (ALL 4 TAILS!) ─────
  //    Each chord band (v0..v1) is strictly disjoint so glowing seams shine!
  // ══════════════════════════════════════════════════════════════════════════
  const buildFinSymmetricKit = (
    parent: THREE.Object3D,
    tag: string,
    xRoot: number,
    yRoot: number,
    zRoot: number,
    tiltRight: number,
    spanLen: number,
    zLeadTip: number,
    zTrailTip: number,
    zLeadRoot: number,
    zTrailRoot: number,
  ): void => {
    const t1 = makeTierBucket(parent, 1, `tail_${tag}`);
    const t2 = makeTierBucket(parent, 2, `tail_${tag}`);
    const t3 = makeTierBucket(parent, 3, `tail_${tag}`);
    const t4 = makeTierBucket(parent, 4, `tail_${tag}`);
    const t5 = makeTierBucket(parent, 5, `tail_${tag}`);
    const t6 = makeTierBucket(parent, 6, `tail_${tag}`);

    const c = Math.cos(tiltRight);
    const sn = Math.sin(tiltRight);
    const finPt = (uSpan: number, vChord: number, sideOffset: number): Vec3Tuple => {
      const lx = uSpan * spanLen;
      const zL = THREE.MathUtils.lerp(zLeadRoot, zLeadTip, uSpan);
      const zT = THREE.MathUtils.lerp(zTrailRoot, zTrailTip, uSpan);
      const lz = zRoot + THREE.MathUtils.lerp(zL, zT, vChord);
      return [xRoot + lx * c - sideOffset * sn, yRoot + lx * sn + sideOffset * c, lz];
    };

    const makeFinBand = (
      u0: number,
      u1: number,
      v0: number,
      v1: number,
      halfThick: number,
    ): THREE.BufferGeometry => {
      const stations: Vec3Tuple[][] = [];
      for (const u of [u0, (u0 + u1) * 0.5, u1]) {
        const taper = THREE.MathUtils.lerp(1.0, 0.72, u);
        const t = halfThick * taper;
        stations.push([
          finPt(u, v0, 0),
          finPt(u, THREE.MathUtils.lerp(v0, v1, 0.25), t),
          finPt(u, THREE.MathUtils.lerp(v0, v1, 0.75), t * 0.85),
          finPt(u, v1, 0),
          finPt(u, THREE.MathUtils.lerp(v0, v1, 0.75), -t * 0.85),
          finPt(u, THREE.MathUtils.lerp(v0, v1, 0.25), -t),
        ]);
      }
      return buildLoftedClosedMesh(filletStationsRings3D(stations, 0.20, 1), 34, 0.58);
    };

    // T1: Fin-root armor boot (u = 0.00..0.28)
    addSymmetricLoft(makeFinBand(0.0, 0.28, 0.06, 0.92, 0.038), mats.darkMat, t1);

    // T2: Leading-edge accent cuff (u = 0.28..0.86, EXCLUSIVE chord v = 0.00..0.17)
    addSymmetricLoft(makeFinBand(0.28, 0.86, 0.0, 0.17, 0.030), mats.bevelMat, t2);

    // T3: Exposed radiant pale-blue leading seam (u = 0.28..0.86, EXCLUSIVE chord v = 0.19..0.26!)
    addSymmetricLoft(makeFinBand(0.28, 0.86, 0.19, 0.26, 0.028), evoTrimGlowMat, t3, false);

    // T4: Mid-fin chord armor rib (u = 0.30..0.80, EXCLUSIVE chord v = 0.31..0.62)
    addSymmetricLoft(makeFinBand(0.30, 0.80, 0.31, 0.62, 0.030), mats.mainMat, t4);

    // T5: Trailing-edge cap (v = 0.72..0.98) + exposed pale-blue trailing seam (v = 0.65..0.70!)
    addSymmetricLoft(makeFinBand(0.34, 0.88, 0.65, 0.70, 0.025), evoTrimGlowMat, t5, false);
    addSymmetricLoft(makeFinBand(0.34, 0.90, 0.72, 0.98, 0.026), mats.heatMat, t5);

    // T6: Symmetric upper-tip beacon pod
    for (const s of [-1, 1] as const) {
      const pTip = finPt(0.92, 0.50, 0);
      const bc = new THREE.Mesh(beaconBeadGeo, evoTrimGlowMat);
      bc.position.set(s * pTip[0], pTip[1], pTip[2]);
      bc.rotation.z = s * tiltRight;
      bc.scale.set(0.68, 0.58, 1.42);
      t6.add(bc);
      animBeacons.push({ obj: bc, variantGroup: currentVariantRoot, baseScaleX: 0.68, baseScaleY: 0.58, baseScaleZ: 1.42, phase: 2.1, tierIdx: 6 });
    }
  };

  const builtTails = new Set<GunmetalTailId>();
  const ensureTail = (id: GunmetalTailId): void => {
    if (builtTails.has(id)) return;
    builtTails.add(id);
    currentVariantRoot = targets.tailGroups[id];
    if (id === 'serrated_le') {
      buildFinSymmetricKit(targets.tailGroups.serrated_le, 'serrated', 1.13, 0.375, -1.36, 0.68, 0.84, -0.72, -0.90, 0.42, -0.26);
    } else if (id === 'twin_scimitar') {
      buildFinSymmetricKit(targets.tailGroups.twin_scimitar, 'scimitar', 1.13, 0.375, -1.36, 0.62, 0.92, -0.88, -0.96, 0.44, -0.34);
    } else if (id === 'v_cant_low') {
      buildFinSymmetricKit(targets.tailGroups.v_cant_low, 'v_cant', 1.13, 0.355, -1.38, 0.36, 0.96, -0.58, -0.88, 0.38, -0.44);
    } else {
      buildFinSymmetricKit(targets.tailGroups.quad_x_vane, 'quad_x_up', 1.13, 0.375, -1.36, 0.62, 0.78, -0.58, -0.78, 0.38, -0.30);
      buildFinSymmetricKit(targets.tailGroups.quad_x_vane, 'quad_x_dn', 1.14, 0.02, -1.42, -0.54, 0.50, -0.28, -0.52, 0.26, -0.28);
    }
  };

  const ensureConfig = (sel: GunmetalEvolutionVariantSelection): void => {
    ensureHull(sel.hullId);
    ensureWing(sel.wingId);
    ensureTail(sel.tailId);
    ensureEngine(sel.engineId);
  };

  ensureConfig(
    initialSelection ?? {
      hullId: 'valkyrie',
      wingId: 'swept_le',
      tailId: 'serrated_le',
      engineId: 'twin_vector_le',
    },
  );

  // ══════════════════════════════════════════════════════════════════════════
  // ── E. Level Control & Zero-GC Per-Frame Animation Loop ────────────────────
  // ══════════════════════════════════════════════════════════════════════════
  const setLevel = (level: number, snapImmediate = false): void => {
    const { tierIndex } = getLEEvolutionTierForLevel(level);
    activeTierIndex = tierIndex;
    for (let i = 0; i < 6; i++) {
      const unlocked = i < tierIndex;
      tierTargetScale[i] = unlocked ? 1 : 0;
      if (snapImmediate) {
        tierCurScale[i] = unlocked ? 1 : 0;
        const arr = tierGroups[i];
        for (let j = 0; j < arr.length; j++) {
          arr[j].visible = unlocked;
          arr[j].scale.setScalar(unlocked ? 1 : 0.001);
        }
      }
    }
  };

  setLevel(1, true);

  const update = (params: GunmetalEvolutionUpdateParams): void => {
    const { time, dt, throttle, boost, pitchVel, bank } = params;
    const safeDt = Math.min(Math.max(dt, 0), 0.06);
    const t = THREE.MathUtils.clamp(throttle, 0.08, 1.0);
    const b = THREE.MathUtils.clamp(boost, 0.0, 1.0);
    const lightBri = THREE.MathUtils.clamp(params.lightBrightness ?? 1.0, 0.4, 2.0);

    // Sync glowing trim color & scale intensity UP per level (preserve warm hues without cyan tint!)
    const emMat = mats.emissiveMat as THREE.MeshStandardMaterial;
    if (emMat && emMat.emissive) {
      _syncColor.copy(emMat.emissive);
      const isCool = _syncColor.b >= _syncColor.r * 0.85;
      if (isCool) {
        _syncColor.lerp(_iceTint, 0.32);
        evoTrimGlowMat.emissive.copy(_syncColor);
        evoTrimGlowMat.color.copy(_syncColor).lerp(_iceTint, 0.45);
        evoRingGlowMat.emissive.copy(_syncColor);
        evoRingGlowMat.color.copy(_syncColor).lerp(_iceTint, 0.45);
      } else {
        evoTrimGlowMat.emissive.copy(_syncColor);
        evoTrimGlowMat.color.copy(_syncColor).lerp(_whiteTint, 0.25);
        evoRingGlowMat.emissive.copy(_syncColor);
        evoRingGlowMat.color.copy(_syncColor).lerp(_whiteTint, 0.25);
      }
    }
    const pulse = 0.94 + 0.06 * Math.sin(time * (3.0 + b * 2.4));
    const tierBoost = activeTierIndex; // 0..6
    evoTrimGlowMat.emissiveIntensity = (1.55 + tierBoost * 0.44 + t * 0.35 + b * 0.65) * pulse * lightBri;
    evoRingGlowMat.emissiveIntensity = (1.30 + tierBoost * 0.34 + t * 0.30 + b * 0.55) * pulse * lightBri;

    const isTierVisible = (tierIdx: number): boolean =>
      tierIdx <= activeTierIndex || (tierIdx >= 1 && tierCurScale[tierIdx - 1] > 0.01);

    // 1. Progressive rotating concentric engine circuit rings (skip hidden variants!)
    const ringRate = 0.72 + t * 0.65 + b * 1.35;
    for (let i = 0; i < animRings.length; i++) {
      const r = animRings[i];
      if (!r.variantGroup.visible || !isTierVisible(r.tierIdx)) continue;
      r.obj.rotation.z = r.baseAngle + time * r.speed * r.dir * ringRate;
    }

    // 2. Smooth unlock/retract reveal damping for Tier 1..6 upgrades
    let anyTierVisible = activeTierIndex > 0;
    for (let i = 0; i < 6; i++) {
      const cur = tierCurScale[i];
      const tgt = tierTargetScale[i];
      if (Math.abs(cur - tgt) > 0.002) {
        const next = THREE.MathUtils.damp(cur, tgt, 8.5, safeDt || 0.016);
        tierCurScale[i] = next;
        const vis = next > 0.01;
        const arr = tierGroups[i];
        for (let j = 0; j < arr.length; j++) {
          arr[j].visible = vis;
          arr[j].scale.setScalar(Math.max(0.001, next));
        }
      }
      if (tierCurScale[i] > 0.01) anyTierVisible = true;
    }

    if (!anyTierVisible) return;

    // 3. Subtle breathing spine cooling louvers & wing-root pitch/bank micro-flaps
    const louverOpen = t * 0.55 + b * 0.65;
    const pitchBias = THREE.MathUtils.clamp(pitchVel * 0.14, -0.18, 0.18);
    const bankBias = THREE.MathUtils.clamp(bank * 0.22, -0.22, 0.22);
    for (let i = 0; i < animLouvers.length; i++) {
      const lv = animLouvers[i];
      if (!lv.variantGroup.visible || !isTierVisible(lv.tierIdx)) continue;
      const targetAngle =
        lv.baseAngle + lv.swing * louverOpen + pitchBias * 0.5 + bankBias * lv.side * 0.4;
      if (lv.axis === 'x') lv.obj.rotation.x = targetAngle;
      else lv.obj.rotation.z = targetAngle;
    }

    // 4. Soft synchronized optical beacon breathing pulse
    for (let i = 0; i < animBeacons.length; i++) {
      const bc = animBeacons[i];
      if (!bc.variantGroup.visible || !isTierVisible(bc.tierIdx)) continue;
      const bPulse = 1.0 + 0.16 * Math.sin(time * (3.2 + b * 2.2) + bc.phase);
      bc.obj.scale.set(bc.baseScaleX * bPulse, bc.baseScaleY * bPulse, bc.baseScaleZ * bPulse);
    }
  };

  const dispose = (): void => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    geometries.length = 0;
    materials.length = 0;
    torusGeoCache.clear();
  };

  return {
    geometries,
    materials,
    ensureConfig,
    setLevel,
    getTierIndex: () => activeTierIndex,
    update,
    dispose,
  };
}
