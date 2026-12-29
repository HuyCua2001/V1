import * as THREE from 'three';

/**
 * Single source of truth for maximum camera zoom distance and celestial flight boundary.
 * Keeping both linked guarantees planets and spawned bodies stay within the zoomable view.
 */
export const MAX_ZOOM_AND_ORBIT_DISTANCE = 3000.0;

/**
 * Keeps a moving celestial body inside the observable zoom sphere.
 * If it reaches the outer boundary moving outward, its outward radial velocity is gently reflected.
 */
export function clampBodyToOrbitLimit(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  center: THREE.Vector3,
  maxDistance: number,
): void {
  const dx = pos.x - center.x;
  const dy = pos.y - center.y;
  const dz = pos.z - center.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  const maxSq = maxDistance * maxDistance;
  if (distSq <= maxSq) return;

  const dist = Math.sqrt(distSq);
  const inv = 1 / dist;
  const nx = dx * inv;
  const ny = dy * inv;
  const nz = dz * inv;

  pos.x = center.x + nx * maxDistance;
  pos.y = center.y + ny * maxDistance;
  pos.z = center.z + nz * maxDistance;

  const vDotN = vel.x * nx + vel.y * ny + vel.z * nz;
  if (vDotN > 0) {
    vel.x -= 1.35 * vDotN * nx;
    vel.y -= 1.35 * vDotN * ny;
    vel.z -= 1.35 * vDotN * nz;
  }
}

/**
 * Zeroes a transient flash light while keeping it mounted (visible = true) so Three.js
 * never changes NUM_POINT_LIGHTS or triggers a shader recompile hitch when explosions fire.
 */
export function setFlashLightIntensity(light: THREE.Light, intensity: number): void {
  const safe = intensity > 0.005 ? intensity : 0;
  if (light.intensity !== safe) {
    light.intensity = safe;
  }
}

/**
 * Fast shallow equality helper for plain config objects (avoids JSON.stringify churn).
 */
export function shallowEqualObject(
  a: unknown,
  b: unknown,
): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const recA = a as Record<string, unknown>;
  const recB = b as Record<string, unknown>;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(recB, key)) return false;
    if (!Object.is(recA[key], recB[key])) return false;
  }
  return true;
}

/**
 * Fast equality helper for string arrays such as multi-black-hole mode lists.
 */
export function shallowEqualStringArray(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): boolean {
  if (a === b) return true;
  const lenA = a ? a.length : 0;
  const lenB = b ? b.length : 0;
  if (lenA !== lenB) return false;
  if (!a || !b) return true;
  for (let i = 0; i < lenA; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Fast structural equality check for ship design records (supports nested plain objects/arrays).
 */
export function areShipDesignsEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!areShipDesignsEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const recA = a as Record<string, unknown>;
  const recB = b as Record<string, unknown>;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(recB, key)) return false;
    if (!areShipDesignsEqual(recA[key], recB[key])) return false;
  }
  return true;
}

/**
 * Fast equality check for primary BH3 config objects.
 */
export function areBh3ConfigsEqual(a: unknown, b: unknown): boolean {
  return shallowEqualObject(a, b);
}

interface DisposablePass {
  dispose?: () => void;
}

/**
 * Explicitly disposes post-processing passes (including internal bloom mip-chain render targets).
 */
export function disposePostFxPasses(passes: ReadonlyArray<DisposablePass | null | undefined>): void {
  for (let i = 0; i < passes.length; i++) {
    passes[i]?.dispose?.();
  }
}
