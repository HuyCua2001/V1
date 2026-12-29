import * as THREE from 'three';
import type { FighterPBRTextures } from './fighterTextures';

export interface WarshipVisualTierMeta {
  tierIndex: number; // 0..5 (every 5 levels from 1..30+)
  roman: string;
  codeName: string;
  displayName: string;
  accentHex: number;
}

export const WARSHIP_VISUAL_TIERS: WarshipVisualTierMeta[] = [
  {
    tierIndex: 0,
    roman: 'I',
    codeName: 'BASIC CLASS',
    displayName: 'Thế hệ I · Basic Class',
    accentHex: 0x38bdf8,
  },
  {
    tierIndex: 1,
    roman: 'II',
    codeName: 'ADVANCED CLASS',
    displayName: 'Thế hệ II · Advanced Class',
    accentHex: 0x0ea5e9,
  },
  {
    tierIndex: 2,
    roman: 'III',
    codeName: 'ELITE CLASS',
    displayName: 'Thế hệ III · Elite Class',
    accentHex: 0x22d3ee,
  },
  {
    tierIndex: 3,
    roman: 'IV',
    codeName: 'LEGENDARY CLASS',
    displayName: 'Thế hệ IV · Legendary Class',
    accentHex: 0x60a5fa,
  },
  {
    tierIndex: 4,
    roman: 'V',
    codeName: 'TITAN CLASS',
    displayName: 'Thế hệ V · Titan Class',
    accentHex: 0x818cf8,
  },
  {
    tierIndex: 5,
    roman: 'VI',
    codeName: 'COSMIC OVERLORD CLASS',
    displayName: 'Thế hệ VI · Cosmic Overlord Class',
    accentHex: 0x67e8f9,
  },
];

export function getVisualTierForLevel(level: number): {
  meta: WarshipVisualTierMeta;
  tierIndex: number;
  overlordExtraRank: number;
  fullName: string;
} {
  const safeLv = Math.max(1, Math.floor(level));
  const rawIndex = Math.floor((safeLv - 1) / 5);
  const tierIndex = Math.min(5, rawIndex);
  const overlordExtraRank = Math.max(0, rawIndex - 5);
  const meta = WARSHIP_VISUAL_TIERS[tierIndex];
  const fullName =
    overlordExtraRank > 0
      ? `${meta.codeName} MK.${overlordExtraRank + 1}`
      : meta.codeName;
  return { meta, tierIndex, overlordExtraRank, fullName };
}

export const LE_EVOLUTION_MILESTONES = [1, 6, 11, 16, 21, 26, 31] as const;

export interface LEEvolutionTierMeta {
  index: number; // 0..6
  minLevel: number;
  roman: string;
  name: string;
  desc: string;
}

export const LE_EVOLUTION_TIERS: readonly LEEvolutionTierMeta[] = [
  {
    index: 0,
    minLevel: 1,
    roman: 'I',
    name: 'Khởi Nguyên',
    desc: 'Khung đặc vụ LE nguyên bản tinh gọn',
  },
  {
    index: 1,
    minLevel: 6,
    roman: 'II',
    name: 'Khí Động Học',
    desc: 'Gờ dẫn dòng khí & nẹp chuyển tiếp bo viền ôm sát thân',
  },
  {
    index: 2,
    minLevel: 11,
    roman: 'III',
    name: 'Tản Nhiệt Cơ Khí',
    desc: 'Lá thoát nhiệt cong airfoil, cổ khóa tròn & khe xả phụ',
  },
  {
    index: 3,
    minLevel: 16,
    roman: 'IV',
    name: 'Liên Kết Năng Lượng',
    desc: 'Mạch plasma âm rãnh, tụ điện giọt nước & viền sáng khe nhiệt',
  },
  {
    index: 4,
    minLevel: 21,
    roman: 'V',
    name: 'Điều Tiết Tích Cực',
    desc: 'Chớp khí động nghiêng theo ga, ống góp cong & vi thấu kính cảm biến',
  },
  {
    index: 5,
    minLevel: 26,
    roman: 'VI',
    name: 'Cộng Hưởng Từ Trường',
    desc: 'Vi vòng từ trường kép quay ngược & cung dẫn trường ôm đuôi',
  },
  {
    index: 6,
    minLevel: 31,
    roman: 'VII',
    name: 'Toàn Mỹ',
    desc: 'Vương miện khí động vát mảnh, gân lõi cộng hưởng & vòng pha ba đồng tâm',
  },
] as const;

export function getLEEvolutionTierForLevel(level: number): {
  tierIndex: number;
  meta: LEEvolutionTierMeta;
} {
  const safeLv = Math.max(1, Math.floor(level));
  let idx = 0;
  for (let i = LE_EVOLUTION_TIERS.length - 1; i >= 0; i--) {
    if (safeLv >= LE_EVOLUTION_TIERS[i].minLevel) {
      idx = i;
      break;
    }
  }
  return { tierIndex: idx, meta: LE_EVOLUTION_TIERS[idx] };
}

export interface WarshipPBRPalette {
  titaniumSilverMat: THREE.MeshPhysicalMaterial;
  obsidianArmorMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  carbonCompositeMat: THREE.MeshStandardMaterial;
  electricBlueMat: THREE.MeshStandardMaterial;
  plasmaCyanMat: THREE.MeshStandardMaterial;
  warningOrangeMat: THREE.MeshStandardMaterial;
  canopyGlassMat: THREE.MeshPhysicalMaterial;
  thrusterCoreMat: THREE.MeshBasicMaterial;
  windowPortMat: THREE.MeshBasicMaterial;
  allMaterials: THREE.Material[];
}

/**
 * Calibrated Ultra-Realistic PBR palette with controlled luminance and crisp normal bevels
 * so metallic surfaces keep deep panel shadows and never wash out under UnrealBloomPass.
 */
export function createWarshipPBRPalette(
  textures: FighterPBRTextures,
  isSoftwareGl: boolean,
): WarshipPBRPalette {
  const titaniumSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa6b8,
    map: textures.hullAlbedoMap,
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.hullRoughnessMap,
    metalnessMap: textures.hullMetalnessMap,
    roughness: 0.32,
    metalness: 0.86,
    anisotropy: 0.65,
    clearcoat: 0.34,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.62,
  });

  const obsidianArmorMat = new THREE.MeshStandardMaterial({
    color: 0x111724,
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.hullRoughnessMap,
    roughness: 0.44,
    metalness: 0.8,
    envMapIntensity: 0.48,
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b475c,
    map: textures.hullAlbedoMap,
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.38,
    metalness: 0.84,
    envMapIntensity: 0.54,
  });

  const carbonCompositeMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    map: textures.carbonAlbedoMap,
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.carbonRoughnessMap,
    roughness: 0.56,
    metalness: 0.34,
    envMapIntensity: 0.42,
  });

  // Electric Blue armor accent & recessed conduit (controlled emissive below bloom blow-out)
  const electricBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0b5ea8,
    roughness: 0.34,
    metalness: 0.62,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.44,
    envMapIntensity: 0.52,
  });

  // Plasma Cyan energy strip / reactor coils (triggers clean selective bloom)
  const plasmaCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.22,
    metalness: 0.35,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 1.05,
    envMapIntensity: 0.4,
  });

  // Warning Orange-Red beacons & armored hazard vents
  const warningOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.38,
    metalness: 0.45,
    emissive: new THREE.Color(0xf97316),
    emissiveIntensity: 0.82,
    envMapIntensity: 0.38,
  });

  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e6091,
    metalness: 0.14,
    roughness: 0.06,
    ior: 1.54,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.72,
    thickness: 0.36,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.92,
    emissive: new THREE.Color(0x0369a1),
    emissiveIntensity: 0.22,
    envMapIntensity: 1.1,
  });

  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.94,
  });

  const windowPortMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
  });

  return {
    titaniumSilverMat,
    obsidianArmorMat,
    gunmetalMat,
    carbonCompositeMat,
    electricBlueMat,
    plasmaCyanMat,
    warningOrangeMat,
    canopyGlassMat,
    thrusterCoreMat,
    windowPortMat,
    allMaterials: [
      titaniumSilverMat,
      obsidianArmorMat,
      gunmetalMat,
      carbonCompositeMat,
      electricBlueMat,
      plasmaCyanMat,
      warningOrangeMat,
      canopyGlassMat,
      thrusterCoreMat,
      windowPortMat,
    ],
  };
}

interface AssemblyPartRecord {
  obj: THREE.Object3D;
  restPos: THREE.Vector3;
  restScale: THREE.Vector3;
  offsetPos: THREE.Vector3;
  delay: number;
  sparkEmitted: boolean;
}

interface AssemblyAnimationJob {
  parts: AssemblyPartRecord[];
  elapsed: number;
  duration: number;
  anchorGroup: THREE.Object3D;
}

/**
 * Sequential armor assembly animator: slides newly unlocked tier plates/engines/wings into place
 * over ~0.95s with staggered timing and snaps cleanly to rest transform afterward (0 idle cost).
 */
export class TierAssemblyAnimator {
  private jobs: AssemblyAnimationJob[] = [];

  triggerGroupAssembly(
    group: THREE.Object3D,
    anchorGroup: THREE.Object3D,
    duration = 0.95,
  ) {
    const parts: AssemblyPartRecord[] = [];
    const children = group.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const restPos = child.position.clone();
      const restScale = child.scale.clone();

      // Determine realistic assembly direction from part location relative to hull center
      const dirX = Math.abs(restPos.x) > 0.12 ? Math.sign(restPos.x) * 0.9 : 0;
      const dirY = Math.abs(restPos.y) > 0.08 ? Math.sign(restPos.y) * 0.55 : 0.25;
      const dirZ = restPos.z < -0.35 ? -0.65 : restPos.z > 0.55 ? 0.55 : 0;
      const offsetPos = new THREE.Vector3(dirX, dirY, dirZ);

      child.position.copy(restPos).add(offsetPos);
      child.scale.copy(restScale).multiplyScalar(0.18);

      parts.push({
        obj: child,
        restPos,
        restScale,
        offsetPos,
        delay: Math.min(0.42, (i / Math.max(1, children.length)) * 0.42),
        sparkEmitted: false,
      });
    }
    if (parts.length > 0) {
      group.visible = true;
      this.jobs.push({ parts, elapsed: 0, duration, anchorGroup });
    }
  }

  snapAllImmediate() {
    for (let j = 0; j < this.jobs.length; j++) {
      const job = this.jobs[j];
      for (let i = 0; i < job.parts.length; i++) {
        const p = job.parts[i];
        p.obj.position.copy(p.restPos);
        p.obj.scale.copy(p.restScale);
      }
    }
    this.jobs.length = 0;
  }

  update(
    dt: number,
    onWeldSpark?: (worldPos: THREE.Vector3) => void,
  ) {
    if (this.jobs.length === 0 || dt <= 0) return;
    const tmpWorld = new THREE.Vector3();

    for (let j = this.jobs.length - 1; j >= 0; j--) {
      const job = this.jobs[j];
      job.elapsed += dt;
      let allDone = true;

      for (let i = 0; i < job.parts.length; i++) {
        const p = job.parts[i];
        const localT = (job.elapsed - p.delay) / Math.max(0.25, job.duration - p.delay);
        if (localT < 0) {
          allDone = false;
          continue;
        }
        if (localT >= 1) {
          p.obj.position.copy(p.restPos);
          p.obj.scale.copy(p.restScale);
          if (!p.sparkEmitted && onWeldSpark) {
            p.sparkEmitted = true;
            p.obj.getWorldPosition(tmpWorld);
            onWeldSpark(tmpWorld);
          }
          continue;
        }
        allDone = false;
        // Cubic ease-out snap into armored lock position
        const inv = 1 - localT;
        const ease = 1 - inv * inv * inv;
        p.obj.position.copy(p.restPos).addScaledVector(p.offsetPos, 1 - ease);
        const sFactor = 0.18 + 0.82 * ease;
        p.obj.scale.copy(p.restScale).multiplyScalar(sFactor);
      }

      if (allDone || job.elapsed >= job.duration + 0.1) {
        for (let i = 0; i < job.parts.length; i++) {
          const p = job.parts[i];
          p.obj.position.copy(p.restPos);
          p.obj.scale.copy(p.restScale);
        }
        this.jobs.splice(j, 1);
      }
    }
  }
}
