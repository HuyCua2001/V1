import * as THREE from 'three';
import type { CentralBlackHoleType, MultiBhMode, MultiBlackHoleItem } from './types';

export interface MultiBhBodyNode {
  id: string;
  label: string;
  style: CentralBlackHoleType;
  isPrimary: boolean;
  isCompanionBh2?: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mass: number;
  gravityStrength: number;
  gravityInfluenceRadius: number;
  horizonRadius: number;
  scale: number;
  visible: boolean;
  interactionEnabled: boolean;
  lodLevel: 0 | 1 | 2;
}

export interface MultiBhMergerEvent {
  survivorId: string;
  victimId: string;
  contactPos: THREE.Vector3;
  radiatedEnergyRatio: number;
  radiatedEnergyPct: number;
  remnantMass: number;
  remnantScaleBonus: number;
  recoilVel: THREE.Vector3;
}

export interface ResolvedMultiBhModes {
  selectedModes: MultiBhMode[];
  primaryMode: MultiBhMode;
  anyInteracting: boolean;
  anchorPrimary: boolean;
  enableGravity: boolean;
  enableInspiral: boolean;
  enableMerger: boolean;
  enableFreeAll: boolean;
}

export interface MultiBhStepOptions {
  dt: number;
  mode: MultiBhMode;
  muGravity: number;
  approachSpeed: number;
  interactionGroupIds: string[];
  /** Optional pairwise interaction safeguard when independent mode leaves primary anchored */
  anchorPrimary?: boolean;
  resolvedModes?: ResolvedMultiBhModes;
}

const _delta = new THREE.Vector3();
const _recoil = new THREE.Vector3();
const _contact = new THREE.Vector3();

/**
 * Resolves composable multi-select Multi-BH modes cleanly.
 * Empty `explicitModes` means all modes are OFF (safe non-interacting idle state).
 */
export function resolveMultiBhModes(
  explicitModes: MultiBhMode[] | undefined,
  explicitMode: MultiBhMode | undefined,
  interactionEnabled: boolean,
  interactionMode: 'barycenter' | 'inspiral',
  mergerEnabled: boolean,
  binaryInspiral: boolean,
): ResolvedMultiBhModes {
  let selectedModes: MultiBhMode[];
  if (explicitModes !== undefined) {
    selectedModes = explicitModes;
  } else if (explicitMode) {
    selectedModes = [explicitMode];
  } else if (!interactionEnabled && !mergerEnabled && !binaryInspiral) {
    selectedModes = [];
  } else if (mergerEnabled) {
    selectedModes = ['merger'];
  } else if (interactionMode === 'inspiral' || binaryInspiral) {
    selectedModes = ['inspiral'];
  } else {
    selectedModes = ['orbital'];
  }

  const hasIndependent = selectedModes.includes('independent');
  const hasGravity = selectedModes.includes('gravity');
  const hasOrbital = selectedModes.includes('orbital');
  const hasInspiral = selectedModes.includes('inspiral');
  const hasMerger = selectedModes.includes('merger');
  const hasFree = selectedModes.includes('free');

  const anyInteracting = hasGravity || hasOrbital || hasInspiral || hasMerger || hasFree;
  const anchorPrimary = !anyInteracting || hasIndependent;
  const enableInspiral = hasInspiral || hasMerger;
  const enableMerger = hasMerger || (hasFree && !hasGravity && !hasOrbital);
  const primaryMode: MultiBhMode = hasMerger
    ? 'merger'
    : hasInspiral
      ? 'inspiral'
      : hasFree
        ? 'free'
        : hasOrbital
          ? 'orbital'
          : hasGravity
            ? 'gravity'
            : 'independent';

  return {
    selectedModes,
    primaryMode,
    anyInteracting,
    anchorPrimary,
    enableGravity: anyInteracting,
    enableInspiral,
    enableMerger,
    enableFreeAll: hasFree,
  };
}

/**
 * Resolves the effective Multi-BH mode smoothly from legacy & new config flags
 * while preserving 100% backwards compatibility.
 */
export function resolveMultiBhMode(
  explicitMode: MultiBhMode | undefined,
  interactionEnabled: boolean,
  interactionMode: 'barycenter' | 'inspiral',
  mergerEnabled: boolean,
  binaryInspiral: boolean,
  explicitModes?: MultiBhMode[],
): MultiBhMode {
  return resolveMultiBhModes(
    explicitModes,
    explicitMode,
    interactionEnabled,
    interactionMode,
    mergerEnabled,
    binaryInspiral,
  ).primaryMode;
}

/**
 * Checks whether a black hole participates in the active N-body interaction group.
 * If `interactionGroupIds` is empty, all visible BHs with `interactionEnabled` participate.
 */
export function isNodeInInteractionGroup(
  node: MultiBhBodyNode,
  interactionGroupIds: string[],
  mode: MultiBhMode,
  resolvedModes?: ResolvedMultiBhModes,
): boolean {
  if (!node.visible) return false;
  const isFree = resolvedModes ? resolvedModes.enableFreeAll : mode === 'free';
  const isIndependent = resolvedModes ? !resolvedModes.anyInteracting : mode === 'independent';
  if (isIndependent) {
    return !node.isPrimary && !node.isCompanionBh2 && node.interactionEnabled;
  }
  if (isFree) {
    return node.isPrimary || node.interactionEnabled || node.isCompanionBh2 === true;
  }
  if (interactionGroupIds.length >= 2) {
    return interactionGroupIds.includes(node.id);
  }
  return node.isPrimary || node.interactionEnabled;
}

/**
 * Evaluates distance-based LOD levels (0 = full, 1 = balanced, 2 = lightweight)
 * whenever 3 or more black holes are active simultaneously.
 */
export function evaluateMultiBhLod(
  nodes: MultiBhBodyNode[],
  cameraPos: THREE.Vector3,
  autoLodEnabled: boolean,
): { lod0: number; lod1: number; lod2: number; summary: string } {
  let activeCount = 0;
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].visible) activeCount += 1;
  }

  if (!autoLodEnabled || activeCount < 3) {
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].lodLevel = 0;
    }
    return {
      lod0: activeCount,
      lod1: 0,
      lod2: 0,
      summary: activeCount < 3 ? 'LOD Đầy đủ' : 'LOD Tắt (100%)',
    };
  }

  let lod0 = 0;
  let lod1 = 0;
  let lod2 = 0;

  // Thresholds adapt gracefully as black hole count scales up (3..16)
  const crowdScale = THREE.MathUtils.clamp(1.0 - (activeCount - 3) * 0.08, 0.55, 1.0);
  const lod1Dist = 52 * crowdScale;
  const lod2Dist = 96 * crowdScale;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (!n.visible) {
      n.lodLevel = 0;
      continue;
    }
    if (n.isPrimary) {
      n.lodLevel = 0;
      lod0 += 1;
      continue;
    }
    const camDist = n.pos.distanceTo(cameraPos);
    if (camDist <= lod1Dist) {
      n.lodLevel = 0;
      lod0 += 1;
    } else if (camDist <= lod2Dist) {
      n.lodLevel = 1;
      lod1 += 1;
    } else {
      n.lodLevel = 2;
      lod2 += 1;
    }
  }

  return {
    lod0,
    lod1,
    lod2,
    summary: `LOD Auto (${lod0} gần · ${lod1} vừa · ${lod2} xa)`,
  };
}

/**
 * Returns the particle draw fraction and visual scale compensation for a given LOD level.
 */
export function getLodParticleFraction(lodLevel: 0 | 1 | 2): number {
  if (lodLevel === 0) return 1.0;
  if (lodLevel === 1) return 0.52;
  return 0.24;
}

/**
 * Performs sub-stepped mutual N-body gravitational integration with softening,
 * Peters-Mathews inspired GW inspiral energy dissipation, and merger coalescence detection.
 * Note: Primary BH stays 100% locked when mode === 'independent'.
 */
export function stepMultiBhNBody(
  nodes: MultiBhBodyNode[],
  opts: MultiBhStepOptions,
): MultiBhMergerEvent[] {
  const mergers: MultiBhMergerEvent[] = [];
  const safeDt = THREE.MathUtils.clamp(opts.dt, 0, 0.06);
  if (safeDt <= 0 || nodes.length < 2) return mergers;

  const resolved = opts.resolvedModes;
  const isIndependent = resolved ? !resolved.anyInteracting : opts.mode === 'independent';
  const anchorPrimary = resolved ? resolved.anchorPrimary : isIndependent;
  const enableInspiralGlobal = resolved
    ? resolved.enableInspiral
    : opts.mode === 'inspiral' || opts.mode === 'merger';
  const enableMergerGlobal = resolved
    ? resolved.enableMerger
    : opts.mode === 'merger' || opts.mode === 'free';
  const isFreeOnly = resolved
    ? resolved.enableFreeAll && !resolved.enableInspiral && !resolved.enableMerger
    : opts.mode === 'free';

  const subSteps = enableMergerGlobal || enableInspiralGlobal ? 4 : 3;
  const subDt = safeDt / subSteps;
  const absorbedIds = new Set<string>();

  for (let s = 0; s < subSteps; s++) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      if (!a.visible || absorbedIds.has(a.id)) continue;
      if (isIndependent && (a.isPrimary || a.isCompanionBh2 || !a.interactionEnabled)) continue;
      if (!isNodeInInteractionGroup(a, opts.interactionGroupIds, opts.mode, resolved)) continue;

      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (!b.visible || absorbedIds.has(b.id)) continue;
        if (isIndependent && (b.isPrimary || b.isCompanionBh2 || !b.interactionEnabled)) continue;
        if (!isNodeInInteractionGroup(b, opts.interactionGroupIds, opts.mode, resolved)) continue;

        _delta.copy(b.pos).sub(a.pos);
        const rawDistSq = _delta.lengthSq();
        if (!Number.isFinite(rawDistSq)) continue;

        const rEffA = Math.max(0.5, a.horizonRadius * a.scale);
        const rEffB = Math.max(0.5, b.horizonRadius * b.scale);
        const horizonSum = rEffA + rEffB;
        const influenceLimit = Math.max(a.gravityInfluenceRadius, b.gravityInfluenceRadius, 28);

        // Softening prevents singularities when two BHs graze closely
        const softeningSq = Math.max(4.5 * Math.max(a.scale, b.scale) * Math.max(a.scale, b.scale), 2.5);
        const distSq = Math.max(rawDistSq, softeningSq);
        const dist = Math.sqrt(Math.max(rawDistSq, 0.0001));

        // Mutual gravitational attraction scaled by mass, size & influence radius falloff
        const effSizePow = Math.max(Math.pow(a.scale, 1.3), Math.pow(b.scale, 1.3));
        const gravScale = Math.max(0.25, (a.gravityStrength + b.gravityStrength) * 0.5);
        const longRangeAtten =
          dist > influenceLimit * 1.4
            ? 1.0 / (1.0 + Math.pow((dist - influenceLimit * 1.4) / influenceLimit, 1.35) * 0.25)
            : 1.0;

        const forceBase = (opts.muGravity * effSizePow * gravScale * longRangeAtten) / distSq;
        const invDist = 1.0 / Math.max(dist, 0.25);

        const moveA = !(anchorPrimary && a.isPrimary);
        const moveB = !(anchorPrimary && b.isPrimary);

        if (moveA) {
          a.vel.addScaledVector(_delta, forceBase * b.mass * invDist * subDt);
        }
        if (moveB) {
          b.vel.addScaledVector(_delta, -forceBase * a.mass * invDist * subDt);
        }

        // Inspiral & Merger GW angular momentum radiation (stronger as distance shrinks)
        const allowInspiral =
          enableInspiralGlobal || (isFreeOnly && dist < horizonSum * 4.5);
        if (allowInspiral) {
          const proximityRatio = THREE.MathUtils.clamp(horizonSum * 3.8 / Math.max(dist, horizonSum), 0.15, 2.8);
          const rateBoost = enableMergerGlobal ? 1.42 : 0.85;
          const symRatio = (4.0 * a.mass * b.mass) / Math.pow(Math.max(a.mass + b.mass, 0.2), 2);
          const drag = Math.min(
            0.065 * opts.approachSpeed * rateBoost * proximityRatio * Math.max(0.35, symRatio),
            0.35,
          );

          // In non-merger inspiral mode, hold just outside horizon contact to let user observe close orbit
          const haltInsideGrazing = !enableMergerGlobal && dist < horizonSum * 1.65;
          if (!haltInsideGrazing) {
            const damp = Math.max(0.84, 1.0 - drag * subDt);
            if (moveA) a.vel.multiplyScalar(damp);
            if (moveB) b.vel.multiplyScalar(damp);
          }
        }

        // Check Horizon Coalescence / Merger
        if (enableMergerGlobal && dist <= horizonSum * 1.04) {
          // Rule: Selected default primary BH ALWAYS acts as survivor remnant when involved!
          let survivor = a;
          let victim = b;
          if (b.isPrimary && !a.isPrimary) {
            survivor = b;
            victim = a;
          } else if (!a.isPrimary && !b.isPrimary && b.mass > a.mass) {
            survivor = b;
            victim = a;
          }

          const m1 = Math.max(0.2, survivor.mass);
          const m2 = Math.max(0.2, victim.mass);
          const mTotal = m1 + m2;
          // Symmetric mass ratio eta -> radiated GW energy ~ 3%..5.8% of total mass-energy
          const eta = (4.0 * m1 * m2) / (mTotal * mTotal);
          const radiatedRatio = THREE.MathUtils.clamp(0.018 + eta * 0.042, 0.015, 0.062);
          const remnantMass = mTotal * (1.0 - radiatedRatio);

          // Momentum conservation + subtle asymmetric GW recoil kick
          _recoil
            .copy(survivor.vel)
            .multiplyScalar(m1)
            .addScaledVector(victim.vel, m2)
            .divideScalar(mTotal);
          const kickAmp = (1.0 - eta) * eta * 1.85;
          _recoil.x += -_delta.z * invDist * kickAmp;
          _recoil.z += _delta.x * invDist * kickAmp;

          survivor.vel.copy(_recoil);
          survivor.pos.multiplyScalar(m1).addScaledVector(victim.pos, m2).divideScalar(mTotal);
          _contact.copy(survivor.pos).lerp(victim.pos, 0.5);

          // Schwarzschild-like radius growth scaled smoothly from remnant mass
          const scaleGrowth = THREE.MathUtils.clamp(Math.cbrt(remnantMass / m1) - 1.0, 0.05, 0.55);

          absorbedIds.add(victim.id);
          mergers.push({
            survivorId: survivor.id,
            victimId: victim.id,
            contactPos: _contact.clone(),
            radiatedEnergyRatio: radiatedRatio,
            radiatedEnergyPct: Number((radiatedRatio * 100).toFixed(2)),
            remnantMass,
            remnantScaleBonus: scaleGrowth,
            recoilVel: _recoil.clone(),
          });
        }
      }
    }

    // Integrate positions cleanly after pairwise force accumulation
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.visible || absorbedIds.has(n.id)) continue;
      if (isIndependent && (n.isPrimary || n.isCompanionBh2 || !n.interactionEnabled)) continue;
      if (!isNodeInInteractionGroup(n, opts.interactionGroupIds, opts.mode, resolved)) continue;

      // Safety velocity clamp to avoid runaway slingshot explosions
      const speedSq = n.vel.lengthSq();
      if (speedSq > 42 * 42) {
        n.vel.multiplyScalar(42 / Math.sqrt(speedSq));
      }
      n.pos.addScaledVector(n.vel, subDt);
    }
  }

  return mergers;
}

/**
 * Evaluates whether a candidate 3D spawn position is safely outside existing event horizons.
 */
export function evaluatePlacementSafety(
  candidatePos: THREE.Vector3,
  candidateHorizonR: number,
  existingNodes: MultiBhBodyNode[],
): { isSafe: boolean; reason?: string } {
  if (
    !Number.isFinite(candidatePos.x) ||
    !Number.isFinite(candidatePos.y) ||
    !Number.isFinite(candidatePos.z) ||
    candidatePos.length() > 1400
  ) {
    return { isSafe: false, reason: 'Ngoài vùng không gian mô phỏng an toàn' };
  }

  for (let i = 0; i < existingNodes.length; i++) {
    const node = existingNodes[i];
    if (!node.visible) continue;
    const dist = candidatePos.distanceTo(node.pos);
    const minSafe = node.horizonRadius * node.scale + candidateHorizonR * 1.65 + 2.2;
    if (dist < minSafe) {
      return {
        isSafe: false,
        reason: `Quá gần chân trời sự kiện ${node.label} (tối thiểu ${minSafe.toFixed(1)} R₀)`,
      };
    }
  }

  return { isSafe: true };
}

/**
 * Picks the highest-priority interacting pair for tidal plasma bridges & telemetry.
 * Honors user-selected pair if both are visible, otherwise picks the closest interacting pair.
 */
export function selectActiveInteractionPair(
  nodes: MultiBhBodyNode[],
  selectedPairIds: [string, string] | null | undefined,
  mode: MultiBhMode,
): [MultiBhBodyNode, MultiBhBodyNode] | null {
  const visibleNodes = nodes.filter((n) => n.visible);
  if (visibleNodes.length < 2) return null;

  if (selectedPairIds && selectedPairIds[0] !== selectedPairIds[1]) {
    const a = visibleNodes.find((n) => n.id === selectedPairIds[0]);
    const b = visibleNodes.find((n) => n.id === selectedPairIds[1]);
    if (a && b) return [a, b];
  }

  // Default: closest pair where at least one companion is interacting (or closest pair overall if binary)
  let bestPair: [MultiBhBodyNode, MultiBhBodyNode] | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < visibleNodes.length; i++) {
    for (let j = i + 1; j < visibleNodes.length; j++) {
      const a = visibleNodes[i];
      const b = visibleNodes[j];
      const interactivePair =
        mode !== 'independent' || a.interactionEnabled || b.interactionEnabled || a.isCompanionBh2 || b.isCompanionBh2;
      if (!interactivePair) continue;
      const d = a.pos.distanceTo(b.pos);
      if (d < bestDist) {
        bestDist = d;
        bestPair = [a, b];
      }
    }
  }

  return bestPair;
}

/**
 * Builds clean UI summary rows for the Multi-Black-Hole Management Panel.
 */
export function buildMultiBhCatalogItems(
  nodes: MultiBhBodyNode[],
  primaryPos: THREE.Vector3,
  mode: MultiBhMode,
  centralType: CentralBlackHoleType,
): MultiBlackHoleItem[] {
  return nodes.map((n) => {
    const dist = n.isPrimary ? 0 : Number(n.pos.distanceTo(primaryPos).toFixed(1));
    const isLocked = n.isPrimary;
    let statusText = 'Chờ';
    if (!n.visible) {
      statusText = 'Đang ẩn';
    } else if (n.isPrimary) {
      statusText =
        mode === 'independent'
          ? `Trung tâm (${centralType.toUpperCase()}) · Khóa gốc`
          : `Trung tâm (${centralType.toUpperCase()}) · Tương tác`;
    } else if (mode === 'independent' && !n.interactionEnabled) {
      statusText = 'Quỹ đạo độc lập';
    } else if (n.interactionEnabled || mode !== 'independent') {
      statusText = mode === 'merger' ? 'Đang sáp nhập' : 'Tương tác hấp dẫn';
    }

    return {
      id: n.id,
      label: n.label,
      style: n.style,
      isPrimary: n.isPrimary,
      isLocked,
      lockReason: isLocked ? 'Hố đen trung tâm gốc được bảo vệ, không thể xóa' : undefined,
      visible: n.visible,
      interactionEnabled: n.interactionEnabled,
      mass: Number(n.mass.toFixed(2)),
      distanceToPrimary: dist,
      horizonScale: Number(n.scale.toFixed(2)),
      lodLevel: n.lodLevel,
      statusText,
    };
  });
}
