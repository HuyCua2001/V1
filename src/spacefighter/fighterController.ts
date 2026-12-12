import * as THREE from 'three';
import type {
  FighterAIState,
  FighterCameraView,
  FighterLockedTargetHud,
  FighterNearbyTargetHud,
  FighterRadarBlip,
  FighterTelemetry,
  ShipVisualUpgradeNotice,
} from '../blackhole/types';
import { buildEnemyAIFighterMesh, buildSpaceFighterRig, type SpaceFighterRig } from './fighterModel';
import { createFighterPBRTextures, type FighterPBRTextures } from './fighterTextures';
import { getVisualTierForLevel, TierAssemblyAnimator } from './shipVisualTiers';

export interface FighterBodyCollider {
  id: string;
  label: string;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  isHostStar: boolean;
  isSingularity: boolean;
  alive: boolean;
}

export interface FighterBlackHoleHazard {
  id: string;
  pos: THREE.Vector3;
  horizonRadius: number;
}

export interface FighterFleetRef {
  id: string;
  factionName: string;
  homeBodyId: string;
  colorHex: number;
  accentHex: number;
  civLevel: number;
  center: THREE.Vector3;
  leadPos: THREE.Vector3 | null;
  shipCount: number;
}

export interface FighterWorldBridge {
  getBodies: () => FighterBodyCollider[];
  getBlackHoles: () => FighterBlackHoleHazard[];
  getFleets: () => FighterFleetRef[];
  damageFleetByFighter: (fleetId: string, damage: number) => boolean;
  damageBodyByFighter: (bodyId: string, hits: number) => void;
  emitSpark: (
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    size?: number,
  ) => void;
  emitCollisionBurst: (
    point: THREE.Vector3,
    r: number,
    g: number,
    b: number,
    count: number,
    speedScale: number,
    baseSize?: number,
  ) => void;
  triggerExplosion: (pos: THREE.Vector3, scale: number, colorHex: number) => void;
  triggerShockwave: (pos: THREE.Vector3, colorHex: number, maxScale: number, maxAge?: number) => void;
  canSpawnNewAIFighters?: () => boolean;
  onTelemetry: (telemetry: FighterTelemetry) => void;
}

export interface MobileFighterInput {
  joyX: number; // -1..1 (left..right steer)
  joyY: number; // -1..1 (up..down pitch)
  throttle: number; // -1..1
  strafe: number; // -1..1
  vertical: number; // -1..1
  boost: boolean;
  brake: boolean;
  firing: boolean;
}

interface FighterLaserBolt {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  fromPlayer: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  damage: number;
}

interface FighterPlasmaMissile {
  mesh: THREE.Group;
  active: boolean;
  fromPlayer: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetId: string | null;
  age: number;
  maxAge: number;
  damage: number;
}

interface FighterEnergyBurstWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface AIFighterUnit {
  id: string;
  name: string;
  fleetId: string;
  factionName: string;
  colorHex: number;
  accentHex: number;
  mesh: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  hp: number;
  maxHp: number;
  state: FighterAIState;
  patrolAngle: number;
  patrolRadius: number;
  fireCooldown: number;
  missileCooldown: number;
  evadeTimer: number;
  evadeDir: THREE.Vector3;
  lockCharge: number;
  smokeTimer: number;
}

// Pre-allocated math helpers (Zero GC in tick)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _leadVec = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _deltaEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _mat4 = new THREE.Matrix4();
const _unitZ = new THREE.Vector3(0, 0, 1);
const _unitY = new THREE.Vector3(0, 1, 0);

const MAX_LASER_BOLTS = 96;
const MAX_MISSILES = 48;
const MAX_AI_FIGHTERS = 28;

export interface SpaceFighterSystem {
  activate: (camera: THREE.PerspectiveCamera, bhPos: THREE.Vector3) => void;
  deactivate: () => void;
  update: (dt: number, simElapsed: number, camera: THREE.PerspectiveCamera, active: boolean, paused: boolean) => number;
  updateGraphicsQuality: (quality: 'low' | 'medium_high' | 'ultra') => void;
  setPointerAim: (ndcX: number, ndcY: number) => void;
  clearPointerAim: () => void;
  setMouseFiring: (firing: boolean) => void;
  handleKeyDown: (code: string) => boolean;
  handleKeyUp: (code: string) => void;
  clearKeys: () => void;
  acquireLockOn: (camera: THREE.PerspectiveCamera) => void;
  launchPlasmaMissile: () => void;
  triggerEnergyBurst: () => void;
  toggleShield: () => void;
  toggleCameraView: () => void;
  triggerLevelShip: () => void;
  respawnFighter: (bhPos: THREE.Vector3) => void;
  setMobileInput: (patch: Partial<MobileFighterInput>) => void;
  dispose: () => void;
}

export function createSpaceFighterSystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  bridge: FighterWorldBridge,
): SpaceFighterSystem {
  const textures: FighterPBRTextures = createFighterPBRTextures(renderer);
  const rig: SpaceFighterRig = buildSpaceFighterRig(textures, isSoftwareGl);
  rig.root.visible = false;
  scene.add(rig.root);

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  // Pre-allocated Laser Bolt Pool
  const laserPool: FighterLaserBolt[] = [];
  const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.85, 6);
  boltGeo.rotateX(Math.PI * 0.5);
  localGeos.push(boltGeo);

  for (let i = 0; i < MAX_LASER_BOLTS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(boltGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    localMats.push(mat);
    laserPool.push({
      mesh,
      mat,
      active: false,
      fromPlayer: true,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 1.4,
      damage: 28,
    });
  }

  // Pre-allocated Homing Plasma Missile Pool
  const missilePool: FighterPlasmaMissile[] = [];
  const missBodyGeo = new THREE.ConeGeometry(0.085, 0.56, 8);
  missBodyGeo.rotateX(Math.PI * 0.5);
  const missHaloGeo = new THREE.SphereGeometry(0.16, 10, 10);
  localGeos.push(missBodyGeo, missHaloGeo);
  const missBodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.25,
  });
  const missGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  localMats.push(missBodyMat, missGlowMat);

  for (let i = 0; i < MAX_MISSILES; i++) {
    const g = new THREE.Group();
    const bMesh = new THREE.Mesh(missBodyGeo, missBodyMat);
    const hMesh = new THREE.Mesh(missHaloGeo, missGlowMat);
    hMesh.position.z = -0.22;
    g.add(bMesh, hMesh);
    g.visible = false;
    scene.add(g);
    missilePool.push({
      mesh: g,
      active: false,
      fromPlayer: true,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      targetId: null,
      age: 0,
      maxAge: 4.5,
      damage: 145,
    });
  }

  // Energy Burst Shockwave Dome
  const burstGeo = new THREE.SphereGeometry(1, 28, 20);
  localGeos.push(burstGeo);
  const burstMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    wireframe: true,
    depthWrite: false,
  });
  localMats.push(burstMat);
  const burstWave: FighterEnergyBurstWave = {
    mesh: new THREE.Mesh(burstGeo, burstMat),
    mat: burstMat,
    active: false,
    age: 0,
    maxAge: 0.65,
    maxRadius: 28,
  };
  burstWave.mesh.visible = false;
  scene.add(burstWave.mesh);

  // Player Fighter State
  let isActive = false;
  let cameraView: FighterCameraView = 'third_person';
  const pos = new THREE.Vector3(-12, 6, 30);
  const vel = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const camPosCurrent = new THREE.Vector3(-12, 8.2, 20);
  const camLookCurrent = new THREE.Vector3(-12, 6, 45);
  let aimNdcX = 0;
  let aimNdcY = 0;
  let pointerInside = false;
  let mouseFiring = false;
  let cannonSide = 1;

  let hp = 1200;
  let maxHp = 1200;
  let shield = 650;
  let maxShield = 650;
  let shieldActive = false;
  let shieldHitFlash = 0;
  let energy = 100;
  let maxEnergy = 100;
  let laserAmmo = 120;
  let maxLaserAmmo = 120;
  let missileAmmo = 12;
  let maxMissileAmmo = 12;
  let laserCooldown = 0;
  let missileCooldown = 0;
  let burstCooldown = 0;
  let level = 1;
  let kills = 0;
  let xp = 0;
  let nextLevelXp = 100;
  let destroyed = false;
  let invulnTimer = 0;
  let levelingTimer = 0;
  let boostFactor = 0;
  let visualRoll = 0;
  let angularYawRate = 0;
  let angularPitchRate = 0;
  let lockedTargetId: string | null = null;
  let telemetryTimer = 0;
  let aiSpawnTimer = 0.6;
  let aiCounter = 0;
  const tierAnimator = new TierAssemblyAnimator();
  let lastVisualTierIdx = 0;
  let lastOverlordExtraRank = 0;
  let activeUpgradeNotice: ShipVisualUpgradeNotice | null = null;
  let upgradeNoticeTimer = 0;
  let noticeSeq = 0;

  const pressedCodes = new Set<string>();
  const mobileInput: MobileFighterInput = {
    joyX: 0,
    joyY: 0,
    throttle: 0,
    strafe: 0,
    vertical: 0,
    boost: false,
    brake: false,
    firing: false,
  };

  const aiFighters: AIFighterUnit[] = [];

  function syncFighterVisualTiers(animateNewTier: boolean) {
    const info = getVisualTierForLevel(level);
    for (let i = 0; i < rig.tierGroups.length; i++) {
      const shouldShow = info.tierIndex >= i + 1;
      const grp = rig.tierGroups[i];
      if (shouldShow && !grp.visible) {
        if (animateNewTier) {
          tierAnimator.triggerGroupAssembly(grp, rig.exteriorGroup, 0.95);
        } else {
          grp.visible = true;
        }
      } else if (!shouldShow && grp.visible) {
        grp.visible = false;
      }
    }
    for (let i = 0; i < rig.overlordExtraGroups.length; i++) {
      const shouldShow = info.overlordExtraRank >= i + 1;
      const grp = rig.overlordExtraGroups[i];
      if (shouldShow && !grp.visible) {
        if (animateNewTier) {
          tierAnimator.triggerGroupAssembly(grp, rig.exteriorGroup, 0.95);
        } else {
          grp.visible = true;
        }
      } else if (!shouldShow && grp.visible) {
        grp.visible = false;
      }
    }
    if (
      animateNewTier &&
      (info.tierIndex > lastVisualTierIdx || info.overlordExtraRank > lastOverlordExtraRank)
    ) {
      noticeSeq += 1;
      activeUpgradeNotice = {
        id: noticeSeq,
        shipLabel: 'CHIẾN ĐẤU CƠ',
        level,
        tierName: info.fullName,
        roman: info.meta.roman,
      };
      upgradeNoticeTimer = 3.8;
    }
    lastVisualTierIdx = info.tierIndex;
    lastOverlordExtraRank = info.overlordExtraRank;
  }

  function syncLevelStats() {
    // Preserve exact gameplay stats (capped at original Lv 15 ceiling) while allowing Lv 1..30+ visual evolution
    const statLv = Math.min(level, 15);
    maxHp = 1200 + (statLv - 1) * 180;
    maxShield = 650 + (statLv - 1) * 110;
    maxEnergy = 100 + (statLv - 1) * 12;
    maxLaserAmmo = 120 + (statLv - 1) * 15;
    maxMissileAmmo = 12 + Math.floor((statLv - 1) * 1.5);
  }

  function awardFighterXp(amount: number) {
    xp += amount;
    while (xp >= nextLevelXp) {
      xp -= nextLevelXp;
      level += 1;
      const xpCurveLv = Math.min(level, 18);
      nextLevelXp = Math.round(100 * Math.pow(1.24, xpCurveLv - 1));
      syncLevelStats();
      syncFighterVisualTiers(true);
      hp = maxHp;
      shield = maxShield;
      energy = maxEnergy;
      laserAmmo = maxLaserAmmo;
      missileAmmo = maxMissileAmmo;
      bridge.triggerShockwave(pos, 0x22d3ee, 9.5, 0.55);
    }
  }

  function applyDamageToPlayerFighter(amount: number, hitPos: THREE.Vector3) {
    if (destroyed || invulnTimer > 0) return;
    let remaining = amount;
    if (shieldActive && shield > 0) {
      const absorbed = Math.min(shield, remaining);
      shield -= absorbed;
      remaining -= absorbed;
      shieldHitFlash = 1.0;
      bridge.emitCollisionBurst(hitPos, 0.2, 0.88, 1.0, 10, 3.2, 0.28);
      if (shield <= 0) {
        shieldActive = false;
      }
    }
    if (remaining > 0) {
      hp = Math.max(0, hp - remaining);
      bridge.emitCollisionBurst(hitPos, 1.0, 0.45, 0.18, 12, 3.8, 0.34);
    }
    if (hp <= 0) {
      destroyed = true;
      shieldActive = false;
      vel.set(0, 0, 0);
      rig.exteriorGroup.visible = false;
      rig.cockpitGroup.visible = false;
      rig.shieldMesh.visible = false;
      bridge.triggerExplosion(pos, 1.45, 0x38bdf8);
      bridge.triggerShockwave(pos, 0xf97316, 14.0, 0.9);
      emitTelemetryNow(true);
    }
  }

  function spawnBolt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    fromPlayer: boolean,
    colorHex: number,
    damage: number,
  ) {
    for (let i = 0; i < MAX_LASER_BOLTS; i++) {
      const b = laserPool[i];
      if (b.active) continue;
      b.active = true;
      b.fromPlayer = fromPlayer;
      b.pos.copy(origin);
      b.vel.copy(dir).normalize().multiplyScalar(speed);
      b.age = 0;
      b.maxAge = fromPlayer ? 1.45 : 1.75;
      b.damage = damage;
      b.mat.color.setHex(colorHex);
      b.mesh.position.copy(b.pos);
      _rotQuat.setFromUnitVectors(_unitZ, dir);
      b.mesh.quaternion.copy(_rotQuat);
      b.mesh.visible = true;
      return;
    }
  }

  function spawnMissile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    fromPlayer: boolean,
    targetId: string | null,
    damage: number,
  ) {
    for (let i = 0; i < MAX_MISSILES; i++) {
      const m = missilePool[i];
      if (m.active) continue;
      m.active = true;
      m.fromPlayer = fromPlayer;
      m.pos.copy(origin);
      m.vel.copy(dir).normalize().multiplyScalar(fromPlayer ? 72 : 52);
      m.targetId = targetId;
      m.age = 0;
      m.maxAge = 4.6;
      m.damage = damage;
      m.mesh.position.copy(m.pos);
      _rotQuat.setFromUnitVectors(_unitZ, dir);
      m.mesh.quaternion.copy(_rotQuat);
      m.mesh.visible = true;
      return;
    }
  }

  function firePlayerLaser() {
    if (!isActive || destroyed || laserCooldown > 0) return;
    if (laserAmmo <= 0 || energy < 1.2) return;

    laserCooldown = 0.095;
    laserAmmo = Math.max(0, laserAmmo - 1);
    energy = Math.max(0, energy - 1.1);

    _fwd.set(0, 0, 1).applyQuaternion(quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(quat).normalize();

    cannonSide = -cannonSide;
    _vA
      .copy(pos)
      .addScaledVector(_right, cannonSide * 1.18)
      .addScaledVector(_up, -0.07)
      .addScaledVector(_fwd, 1.35);

    // Slight convergence toward locked target or forward reticle point
    _vB.copy(pos).addScaledVector(_fwd, 120);
    if (lockedTargetId) {
      const targetPos = getTargetWorldPos(lockedTargetId);
      if (targetPos) {
        const d = targetPos.distanceTo(pos);
        if (d < 220) {
          _vC.copy(targetPos).sub(_vA).normalize();
          if (_vC.dot(_fwd) > 0.84) {
            _vB.copy(targetPos);
          }
        }
      }
    }
    _vC.copy(_vB).sub(_vA).normalize();
    const boltSpeed = 148 + vel.length() * 0.45;
    const dmg = 34 + (Math.min(level, 15) - 1) * 5;
    spawnBolt(_vA, _vC, boltSpeed, true, 0x22d3ee, dmg);
    bridge.emitSpark(_vA.x, _vA.y, _vA.z, _vC.x * 16, _vC.y * 16, _vC.z * 16, 0.25, 0.92, 1.0, 0.14, 0.32);
  }

  function getTargetWorldPos(targetId: string): THREE.Vector3 | null {
    if (targetId.startsWith('ai:')) {
      const unit = aiFighters.find((u) => u.id === targetId && u.hp > 0);
      return unit ? unit.pos : null;
    }
    if (targetId.startsWith('fleet:')) {
      const fId = targetId.slice(6);
      const fl = bridge.getFleets().find((f) => f.id === fId && f.shipCount > 0);
      return fl?.leadPos ?? fl?.center ?? null;
    }
    return null;
  }

  function acquireLockOn(camera: THREE.PerspectiveCamera) {
    if (!isActive || destroyed) return;
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    let bestId: string | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < aiFighters.length; i++) {
      const u = aiFighters[i];
      if (u.hp <= 0) continue;
      _vA.copy(u.pos).sub(camera.position);
      const dist = _vA.length();
      if (dist > 280 || dist < 1.0) continue;
      _vA.divideScalar(dist);
      const dot = _vA.dot(_fwd);
      if (dot < 0.72) continue;
      const score = (1 - dot) * 260 + dist * 0.35;
      if (score < bestScore) {
        bestScore = score;
        bestId = u.id;
      }
    }

    if (!bestId) {
      const fleets = bridge.getFleets();
      for (let i = 0; i < fleets.length; i++) {
        const fl = fleets[i];
        if (fl.shipCount <= 0) continue;
        const tPos = fl.leadPos ?? fl.center;
        _vA.copy(tPos).sub(camera.position);
        const dist = _vA.length();
        if (dist > 300 || dist < 1.0) continue;
        _vA.divideScalar(dist);
        const dot = _vA.dot(_fwd);
        if (dot < 0.74) continue;
        const score = (1 - dot) * 290 + dist * 0.35;
        if (score < bestScore) {
          bestScore = score;
          bestId = `fleet:${fl.id}`;
        }
      }
    }

    lockedTargetId = bestId;
    emitTelemetryNow(true);
  }

  function launchPlasmaMissile() {
    if (!isActive || destroyed || missileCooldown > 0) return;
    if (missileAmmo <= 0 || energy < 14) return;

    missileCooldown = 0.78;
    missileAmmo -= 1;
    energy = Math.max(0, energy - 14);

    _fwd.set(0, 0, 1).applyQuaternion(quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(quat).normalize();

    // Auto-select nearest enemy if none locked
    let target = lockedTargetId;
    if (!target || !getTargetWorldPos(target)) {
      let bestD = 220 * 220;
      for (let i = 0; i < aiFighters.length; i++) {
        const u = aiFighters[i];
        const dSq = u.pos.distanceToSquared(pos);
        if (dSq < bestD) {
          bestD = dSq;
          target = u.id;
        }
      }
    }

    const dmg = 165 + (Math.min(level, 15) - 1) * 24;
    const salvoCount = level >= 6 ? 4 : 3;
    for (let m = 0; m < salvoCount; m++) {
      const sideFrac = (m / (salvoCount - 1) - 0.5) * 2.0;
      _vA
        .copy(pos)
        .addScaledVector(_right, sideFrac * 1.15)
        .addScaledVector(_up, -0.32 + (m % 2) * 0.14)
        .addScaledVector(_fwd, 1.35 - Math.abs(sideFrac) * 0.25);
      _vB
        .copy(_fwd)
        .addScaledVector(_right, sideFrac * 0.22)
        .addScaledVector(_up, (m % 2 === 0 ? 0.05 : -0.04))
        .normalize();
      spawnMissile(_vA, _vB, true, target, dmg);
      bridge.emitCollisionBurst(_vA, 0.25, 0.85, 1.0, 6, 3.6, 0.28);
    }
    emitTelemetryNow(true);
  }

  function triggerEnergyBurst() {
    if (!isActive || destroyed || burstCooldown > 0) return;
    if (energy < 28) return;

    burstCooldown = 4.2;
    energy = Math.max(0, energy - 28);

    const statLv = Math.min(level, 15);
    burstWave.active = true;
    burstWave.age = 0;
    burstWave.maxAge = 0.65;
    burstWave.maxRadius = 30 + statLv * 1.4;
    burstWave.mesh.position.copy(pos);
    burstWave.mesh.scale.setScalar(1.5);
    burstWave.mat.opacity = 0.85;
    burstWave.mesh.visible = true;

    bridge.triggerShockwave(pos, 0x22d3ee, burstWave.maxRadius, 0.75);
    bridge.emitCollisionBurst(pos, 0.3, 0.9, 1.0, 36, 9.5, 0.45);

    const radSq = burstWave.maxRadius * burstWave.maxRadius;
    const burstDmg = 185 + (statLv - 1) * 28;
    for (let i = aiFighters.length - 1; i >= 0; i--) {
      const u = aiFighters[i];
      if (u.pos.distanceToSquared(pos) <= radSq) {
        u.hp -= burstDmg;
        _vA.copy(u.pos).sub(pos).normalize();
        u.vel.addScaledVector(_vA, 28);
        u.evadeTimer = 1.6;
        if (u.hp <= 0) {
          destroyAIFighter(i, true);
        }
      }
    }

    // Clear incoming enemy lasers & missiles in burst radius
    for (let i = 0; i < MAX_LASER_BOLTS; i++) {
      const b = laserPool[i];
      if (b.active && !b.fromPlayer && b.pos.distanceToSquared(pos) <= radSq) {
        b.active = false;
        b.mesh.visible = false;
      }
    }
    for (let i = 0; i < MAX_MISSILES; i++) {
      const m = missilePool[i];
      if (m.active && !m.fromPlayer && m.pos.distanceToSquared(pos) <= radSq) {
        m.active = false;
        m.mesh.visible = false;
      }
    }
    emitTelemetryNow(true);
  }

  function toggleShield() {
    if (!isActive || destroyed) return;
    if (!shieldActive && shield < 12) return;
    shieldActive = !shieldActive;
    rig.shieldMesh.visible = shieldActive;
    emitTelemetryNow(true);
  }

  function toggleCameraView() {
    cameraView = cameraView === 'third_person' ? 'cockpit' : 'third_person';
    if (isActive && !destroyed) {
      rig.exteriorGroup.visible = cameraView === 'third_person';
      rig.cockpitGroup.visible = cameraView === 'cockpit';
    }
    emitTelemetryNow(true);
  }

  function triggerLevelShip() {
    if (!isActive || destroyed) return;
    levelingTimer = 0.75;
  }

  function destroyAIFighter(idx: number, byPlayer: boolean) {
    const u = aiFighters[idx];
    if (!u) return;
    if (lockedTargetId === u.id) {
      lockedTargetId = null;
    }
    bridge.triggerExplosion(u.pos, 0.78, u.accentHex);
    bridge.triggerShockwave(u.pos, u.colorHex, 6.2, 0.55);
    bridge.emitCollisionBurst(u.pos, 1.0, 0.72, 0.25, 22, 6.4, 0.36);
    scene.remove(u.mesh);
    u.geometries.forEach((g) => g.dispose());
    u.materials.forEach((m) => m.dispose());
    aiFighters.splice(idx, 1);

    if (byPlayer) {
      kills += 1;
      awardFighterXp(55);
    }
  }

  function syncAIFighterWings(dt: number, simElapsed: number) {
    aiSpawnTimer -= dt;
    const fleets = bridge.getFleets();

    // Remove AI fighters whose parent fleet vanished or retreated too far
    for (let i = aiFighters.length - 1; i >= 0; i--) {
      const u = aiFighters[i];
      const parent = fleets.find((f) => f.id === u.fleetId && f.shipCount > 0);
      if (!parent) {
        scene.remove(u.mesh);
        u.geometries.forEach((g) => g.dispose());
        u.materials.forEach((m) => m.dispose());
        if (lockedTargetId === u.id) lockedTargetId = null;
        aiFighters.splice(i, 1);
      }
    }

    if (
      aiSpawnTimer <= 0 &&
      (bridge.canSpawnNewAIFighters?.() ?? true) &&
      aiFighters.length < MAX_AI_FIGHTERS &&
      fleets.length > 0
    ) {
      aiSpawnTimer = 1.6;
      for (let fi = 0; fi < fleets.length; fi++) {
        if (aiFighters.length >= MAX_AI_FIGHTERS) break;
        const fl = fleets[fi];
        if (fl.shipCount <= 0) continue;
        const existingForFleet = aiFighters.filter((u) => u.fleetId === fl.id).length;
        const cap = Math.min(3, 1 + Math.floor(fl.civLevel / 4));
        if (existingForFleet < cap) {
          aiCounter += 1;
          const built = buildEnemyAIFighterMesh(
            fl.colorHex,
            0x141b29,
            fl.accentHex,
            0.16,
            aiCounter,
            fl.civLevel,
          );
          const ang = (aiCounter * 2.15) % (Math.PI * 2);
          const spawnOrigin = fl.leadPos ?? fl.center;
          const unitPos = new THREE.Vector3(
            spawnOrigin.x + Math.cos(ang) * 2.2,
            spawnOrigin.y + (Math.random() - 0.5) * 1.1,
            spawnOrigin.z + Math.sin(ang) * 2.2,
          );
          built.group.position.copy(unitPos);
          scene.add(built.group);
          const maxUnitHp = 135 + fl.civLevel * 28;
          aiFighters.push({
            id: `ai:${aiCounter}`,
            name: `Tiêm kích ${fl.factionName}`,
            fleetId: fl.id,
            factionName: fl.factionName,
            colorHex: fl.colorHex,
            accentHex: fl.accentHex,
            mesh: built.group,
            geometries: built.geometries,
            materials: built.materials,
            pos: unitPos,
            vel: new THREE.Vector3(),
            quat: new THREE.Quaternion(),
            hp: maxUnitHp,
            maxHp: maxUnitHp,
            state: 'patrol',
            patrolAngle: ang,
            patrolRadius: 5.5 + existingForFleet * 2.2,
            fireCooldown: 0.6 + Math.random() * 0.9,
            missileCooldown: 4.5 + Math.random() * 3.5,
            evadeTimer: 0,
            evadeDir: new THREE.Vector3(1, 0.3, 0).normalize(),
            lockCharge: 0,
            smokeTimer: 0,
          });
        }
      }
    }

    // Update AI Fighter State Machine (Patrol -> Intercept -> Engage -> Evade -> Retreat)
    const bodies = bridge.getBodies();
    const bhs = bridge.getBlackHoles();
    let incomingWarning = false;

    for (let i = aiFighters.length - 1; i >= 0; i--) {
      const u = aiFighters[i];
      const parent = fleets.find((f) => f.id === u.fleetId);
      const anchor = parent?.leadPos ?? parent?.center ?? pos;

      u.fireCooldown = Math.max(0, u.fireCooldown - dt);
      u.missileCooldown = Math.max(0, u.missileCooldown - dt);
      u.evadeTimer = Math.max(0, u.evadeTimer - dt);

      const distToPlayer = u.pos.distanceTo(pos);
      const hpRatio = u.hp / Math.max(1, u.maxHp);

      if (hpRatio <= 0.26) {
        u.state = 'retreat';
        u.lockCharge = 0;
        u.smokeTimer -= dt;
        if (u.smokeTimer <= 0) {
          u.smokeTimer = 0.09;
          bridge.emitSpark(u.pos.x, u.pos.y, u.pos.z, -u.vel.x * 0.2, 0.5, -u.vel.z * 0.2, 0.95, 0.45, 0.15, 0.45, 0.42);
        }
      } else if (u.evadeTimer > 0) {
        u.state = 'evade';
      } else if (isActive && !destroyed && distToPlayer < 135) {
        u.state = distToPlayer < 65 ? 'engage' : 'intercept';
      } else {
        u.state = 'patrol';
        u.lockCharge = Math.max(0, u.lockCharge - dt * 2);
      }

      // Compute desired velocity
      if (u.state === 'retreat') {
        _vA.copy(anchor).sub(u.pos);
        if (_vA.lengthSq() < 4) {
          // Safe retreat away from player
          _vA.copy(u.pos).sub(pos);
        }
        _vA.normalize().multiplyScalar(32);
      } else if (u.state === 'evade') {
        const jink = Math.sin(simElapsed * 6.5 + i * 1.9);
        _vA.copy(u.evadeDir).multiplyScalar(36);
        _vA.y += jink * 12;
      } else if (u.state === 'intercept' || u.state === 'engage') {
        // Intercept / dogfight pass around player fighter
        const orbitAng = simElapsed * 0.95 + u.patrolAngle;
        const desiredStandOff = u.state === 'engage' ? 24 : 34;
        _vB.set(Math.cos(orbitAng) * desiredStandOff, Math.sin(orbitAng * 1.4) * 9, Math.sin(orbitAng) * desiredStandOff);
        _vA.copy(pos).add(_vB).sub(u.pos);
        const len = Math.max(_vA.length(), 0.01);
        _vA.divideScalar(len).multiplyScalar(u.state === 'engage' ? 30 : 35);

        // Lock-on and fire at player
        if (distToPlayer < 95 && hpRatio > 0.26) {
          u.lockCharge += dt;
          if (u.lockCharge > 1.2) {
            incomingWarning = true;
          }
          if (u.fireCooldown <= 0) {
            u.fireCooldown = 0.72 + Math.random() * 0.65;
            _vC.copy(pos).addScaledVector(vel, distToPlayer / 115).sub(u.pos).normalize();
            // Slight accuracy spread so dogfighting feels fair and dynamic
            _vC.x += (Math.random() - 0.5) * 0.085;
            _vC.y += (Math.random() - 0.5) * 0.085;
            _vC.z += (Math.random() - 0.5) * 0.085;
            _vC.normalize();
            spawnBolt(u.pos, _vC, 86, false, u.accentHex, 16);
          }
          if (u.missileCooldown <= 0 && distToPlayer > 22 && distToPlayer < 85 && u.lockCharge > 2.2) {
            u.missileCooldown = 8.5 + Math.random() * 4.5;
            _vC.copy(pos).sub(u.pos).normalize();
            spawnMissile(u.pos, _vC, false, 'player', 52);
          }
        }
      } else {
        // Patrol weave around parent fleet
        u.patrolAngle += dt * 1.15;
        _vB.set(
          Math.cos(u.patrolAngle) * u.patrolRadius,
          Math.sin(u.patrolAngle * 1.7) * 1.8,
          Math.sin(u.patrolAngle) * u.patrolRadius,
        );
        _vA.copy(anchor).add(_vB).sub(u.pos).multiplyScalar(2.4);
        if (_vA.lengthSq() > 30 * 30) {
          _vA.normalize().multiplyScalar(30);
        }
      }

      // Avoid planets & black holes
      for (let bi = 0; bi < bodies.length; bi++) {
        const b = bodies[bi];
        if (!b.alive) continue;
        _vC.copy(u.pos).sub(b.pos);
        const minR = b.radius + 3.0;
        const dSq = _vC.lengthSq();
        if (dSq < minR * minR && dSq > 0.001) {
          const d = Math.sqrt(dSq);
          _vC.divideScalar(d);
          u.pos.copy(b.pos).addScaledVector(_vC, minR);
          _vA.addScaledVector(_vC, 24);
        }
      }
      let swallowedByBh = false;
      for (let hi = 0; hi < bhs.length; hi++) {
        const bh = bhs[hi];
        _vC.copy(bh.pos).sub(u.pos);
        const dSq = _vC.lengthSq();
        if (dSq < 0.0001) continue;
        const d = Math.sqrt(dSq);
        if (d < bh.horizonRadius * 1.26) {
          destroyAIFighter(i, false);
          swallowedByBh = true;
          break;
        }
        const suctionR = bh.horizonRadius * 4.4;
        if (d < suctionR) {
          _vC.divideScalar(d);
          const pullStrength = 26.0 + Math.pow(1.0 - d / suctionR, 1.5) * 68.0;
          _vA.addScaledVector(_vC, pullStrength);
        }
      }
      if (swallowedByBh) continue;

      u.vel.lerp(_vA, Math.min(1, dt * 3.8));
      u.pos.addScaledVector(u.vel, dt);
      u.mesh.position.copy(u.pos);

      if (u.vel.lengthSq() > 0.4) {
        _vC.copy(u.vel).normalize();
        _targetQuat.setFromUnitVectors(_unitZ, _vC);
        u.quat.slerp(_targetQuat, Math.min(1, dt * 6.5));
      }
      u.mesh.quaternion.copy(u.quat);
      if (u.state === 'evade') {
        u.mesh.rotateZ(simElapsed * 7.5);
      }
    }

    return incomingWarning;
  }

  function updateProjectiles(dt: number, simElapsed: number) {
    const bodies = bridge.getBodies();
    const fleets = bridge.getFleets();

    // Update Laser Bolts
    for (let i = 0; i < MAX_LASER_BOLTS; i++) {
      const b = laserPool[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);

      if (b.fromPlayer) {
        let hit = false;
        for (let ai = aiFighters.length - 1; ai >= 0; ai--) {
          const u = aiFighters[ai];
          if (u.pos.distanceToSquared(b.pos) < 3.6) {
            u.hp -= b.damage;
            u.evadeTimer = 1.1;
            u.evadeDir.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 2).normalize();
            bridge.emitCollisionBurst(b.pos, 0.3, 0.9, 1.0, 8, 3.2, 0.25);
            if (u.hp <= 0) {
              destroyAIFighter(ai, true);
            }
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (let fi = 0; fi < fleets.length; fi++) {
            const fl = fleets[fi];
            const tPos = fl.leadPos ?? fl.center;
            if (tPos.distanceToSquared(b.pos) < 9.5) {
              const killedShip = bridge.damageFleetByFighter(fl.id, b.damage);
              bridge.emitCollisionBurst(b.pos, 0.35, 0.92, 1.0, 9, 3.5, 0.28);
              if (killedShip) {
                kills += 1;
                awardFighterXp(45);
              }
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (let bi = 0; bi < bodies.length; bi++) {
            const body = bodies[bi];
            if (!body.alive) continue;
            if (body.pos.distanceToSquared(b.pos) < (body.radius + 0.5) * (body.radius + 0.5)) {
              bridge.emitCollisionBurst(b.pos, 1.0, 0.72, 0.3, 8, 3.0, 0.24);
              bridge.damageBodyByFighter(body.id, 1);
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          b.active = false;
          b.mesh.visible = false;
        }
      } else if (isActive && !destroyed) {
        if (b.pos.distanceToSquared(pos) < 4.8) {
          applyDamageToPlayerFighter(b.damage, b.pos);
          b.active = false;
          b.mesh.visible = false;
        }
      }
    }

    // Update Homing Plasma Missiles
    for (let i = 0; i < MAX_MISSILES; i++) {
      const m = missilePool[i];
      if (!m.active) continue;
      m.age += dt;
      if (m.age >= m.maxAge) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }

      let targetPos: THREE.Vector3 | null = null;
      if (m.fromPlayer && m.targetId) {
        targetPos = getTargetWorldPos(m.targetId);
      } else if (!m.fromPlayer && isActive && !destroyed) {
        targetPos = pos;
      }

      if (targetPos) {
        _vA.copy(targetPos).sub(m.pos).normalize();
        const curSpeed = m.vel.length();
        _vB.copy(m.vel).normalize().lerp(_vA, Math.min(1, dt * (m.fromPlayer ? 5.8 : 3.2))).normalize();
        m.vel.copy(_vB).multiplyScalar(curSpeed);
      }

      m.pos.addScaledVector(m.vel, dt);
      m.mesh.position.copy(m.pos);
      if (m.vel.lengthSq() > 0.1) {
        _vA.copy(m.vel).normalize();
        _rotQuat.setFromUnitVectors(_unitZ, _vA);
        m.mesh.quaternion.copy(_rotQuat);
      }

      // Smoke & plasma trail spark
      if (Math.random() < 0.75) {
        bridge.emitSpark(
          m.pos.x,
          m.pos.y,
          m.pos.z,
          -m.vel.x * 0.08 + (Math.random() - 0.5) * 1.2,
          -m.vel.y * 0.08 + (Math.random() - 0.5) * 1.2,
          -m.vel.z * 0.08 + (Math.random() - 0.5) * 1.2,
          m.fromPlayer ? 0.22 : 1.0,
          m.fromPlayer ? 0.88 : 0.45,
          m.fromPlayer ? 1.0 : 0.2,
          0.32,
          0.34,
        );
      }

      if (m.fromPlayer) {
        let detonated = false;
        for (let ai = aiFighters.length - 1; ai >= 0; ai--) {
          const u = aiFighters[ai];
          if (u.pos.distanceToSquared(m.pos) < 7.2) {
            u.hp -= m.damage;
            bridge.triggerExplosion(m.pos, 0.72, 0x38bdf8);
            bridge.triggerShockwave(m.pos, 0x22d3ee, 5.2, 0.45);
            if (u.hp <= 0) {
              destroyAIFighter(ai, true);
            }
            detonated = true;
            break;
          }
        }
        if (!detonated) {
          for (let fi = 0; fi < fleets.length; fi++) {
            const fl = fleets[fi];
            const tPos = fl.leadPos ?? fl.center;
            if (tPos.distanceToSquared(m.pos) < 12.0) {
              const killedShip = bridge.damageFleetByFighter(fl.id, m.damage);
              bridge.triggerExplosion(m.pos, 0.78, 0x38bdf8);
              if (killedShip) {
                kills += 1;
                awardFighterXp(45);
              }
              detonated = true;
              break;
            }
          }
        }
        if (detonated) {
          m.active = false;
          m.mesh.visible = false;
        }
      } else if (isActive && !destroyed && m.pos.distanceToSquared(pos) < 6.4) {
        applyDamageToPlayerFighter(m.damage, m.pos);
        bridge.triggerExplosion(m.pos, 0.65, 0xf97316);
        m.active = false;
        m.mesh.visible = false;
      }
    }

    // Energy Burst Dome Animation
    if (burstWave.active) {
      burstWave.age += dt;
      const t = burstWave.age / burstWave.maxAge;
      if (t >= 1) {
        burstWave.active = false;
        burstWave.mesh.visible = false;
      } else {
        const s = 2.0 + (1 - Math.pow(1 - t, 3.0)) * burstWave.maxRadius;
        burstWave.mesh.position.copy(pos);
        burstWave.mesh.scale.setScalar(s);
        burstWave.mesh.rotation.y += dt * 2.4;
        burstWave.mat.opacity = (1 - t) * 0.75;
      }
    }

    void simElapsed;
  }

  function emitTelemetryNow(incomingWarning: boolean, camera?: THREE.PerspectiveCamera) {
    const bodies = bridge.getBodies();
    const bhs = bridge.getBlackHoles();
    const fleets = bridge.getFleets();

    // Compute closest celestial altitude
    let minAlt = bhs.length > 0 ? Math.max(0, pos.distanceTo(bhs[0].pos) - bhs[0].horizonRadius) : pos.length();
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      const d = Math.max(0, pos.distanceTo(b.pos) - b.radius);
      if (d < minAlt) minAlt = d;
    }

    _fwd.set(0, 0, 1).applyQuaternion(quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(quat).normalize();
    const headingRad = Math.atan2(_fwd.x, _fwd.z);
    const headingDeg = ((headingRad * 180) / Math.PI + 360) % 360;
    const pitchDeg = Math.asin(THREE.MathUtils.clamp(_fwd.y, -1, 1)) * (180 / Math.PI);
    const rollDeg = visualRoll * (180 / Math.PI);

    // Build 3D Radar Blips in fighter-local coordinates (scaled to radar range 180u)
    const radarRange = 180;
    const radarBlips: FighterRadarBlip[] = [];
    const pushBlip = (
      id: string,
      kind: FighterRadarBlip['kind'],
      worldPos: THREE.Vector3,
      hpRatio: number,
      label: string,
    ) => {
      _vA.copy(worldPos).sub(pos);
      const dist = _vA.length();
      if (dist > radarRange) return;
      const rx = THREE.MathUtils.clamp(_vA.dot(_right) / radarRange, -1, 1);
      const ry = THREE.MathUtils.clamp(_vA.dot(_up) / radarRange, -1, 1);
      const rz = THREE.MathUtils.clamp(_vA.dot(_fwd) / radarRange, -1, 1);
      radarBlips.push({
        id,
        kind,
        relX: rx,
        relY: ry,
        relZ: rz,
        hpRatio,
        locked: lockedTargetId === id,
        label,
      });
    };

    for (let i = 0; i < aiFighters.length; i++) {
      const u = aiFighters[i];
      pushBlip(u.id, 'enemy_fighter', u.pos, u.hp / Math.max(1, u.maxHp), u.name);
    }
    for (let i = 0; i < fleets.length; i++) {
      const fl = fleets[i];
      if (fl.shipCount <= 0) continue;
      pushBlip(`fleet:${fl.id}`, 'fleet', fl.leadPos ?? fl.center, 1, fl.factionName);
    }
    for (let i = 0; i < bodies.length && radarBlips.length < 44; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      pushBlip(b.id, b.isHostStar ? 'star' : 'planet', b.pos, 1, b.label);
    }
    for (let i = 0; i < bhs.length; i++) {
      pushBlip(bhs[i].id, 'blackhole', bhs[i].pos, 1, 'Hố đen');
    }

    // Project Locked Target & Nearby Enemies onto Viewport Screen Space (0..1)
    let lockedTarget: FighterLockedTargetHud | null = null;
    const nearbyEnemies: FighterNearbyTargetHud[] = [];

    if (camera) {
      for (let i = 0; i < aiFighters.length; i++) {
        const u = aiFighters[i];
        if (u.hp <= 0) continue;
        const dist = u.pos.distanceTo(pos);
        _projVec.copy(u.pos).project(camera);
        const inFront = _projVec.z < 1.0 && _projVec.z > -1.0;
        const sx = (_projVec.x * 0.5 + 0.5) * 100;
        const sy = (-_projVec.y * 0.5 + 0.5) * 100;

        if (lockedTargetId === u.id) {
          const leadT = dist / 148;
          _leadVec.copy(u.pos).addScaledVector(u.vel, leadT).project(camera);
          lockedTarget = {
            id: u.id,
            name: u.name,
            distance: dist,
            hp: Math.round(u.hp),
            maxHp: Math.round(u.maxHp),
            screenX: THREE.MathUtils.clamp(sx, 4, 96),
            screenY: THREE.MathUtils.clamp(sy, 6, 94),
            leadScreenX: THREE.MathUtils.clamp((_leadVec.x * 0.5 + 0.5) * 100, 4, 96),
            leadScreenY: THREE.MathUtils.clamp((-_leadVec.y * 0.5 + 0.5) * 100, 6, 94),
            inFront,
            retreating: u.state === 'retreat',
            aiState: u.state,
          };
        } else if (inFront && dist < 130 && sx >= 5 && sx <= 95 && sy >= 8 && sy <= 92 && nearbyEnemies.length < 8) {
          nearbyEnemies.push({
            id: u.id,
            name: u.name,
            hpRatio: u.hp / Math.max(1, u.maxHp),
            distance: dist,
            screenX: sx,
            screenY: sy,
            retreating: u.state === 'retreat',
          });
        }
      }

      if (!lockedTarget && lockedTargetId?.startsWith('fleet:')) {
        const fId = lockedTargetId.slice(6);
        const fl = fleets.find((f) => f.id === fId && f.shipCount > 0);
        if (fl) {
          const tPos = fl.leadPos ?? fl.center;
          const dist = tPos.distanceTo(pos);
          _projVec.copy(tPos).project(camera);
          const inFront = _projVec.z < 1.0 && _projVec.z > -1.0;
          const sx = (_projVec.x * 0.5 + 0.5) * 100;
          const sy = (-_projVec.y * 0.5 + 0.5) * 100;
          lockedTarget = {
            id: lockedTargetId,
            name: `Hạm đội ${fl.factionName}`,
            distance: dist,
            hp: fl.shipCount,
            maxHp: Math.max(fl.shipCount, 1),
            screenX: THREE.MathUtils.clamp(sx, 4, 96),
            screenY: THREE.MathUtils.clamp(sy, 6, 94),
            leadScreenX: THREE.MathUtils.clamp(sx, 4, 96),
            leadScreenY: THREE.MathUtils.clamp(sy, 6, 94),
            inFront,
            retreating: false,
            aiState: 'fleet',
          };
        } else {
          lockedTargetId = null;
        }
      }
    }

    const tierMeta = getVisualTierForLevel(level);
    bridge.onTelemetry({
      active: isActive,
      hp: Math.round(hp),
      maxHp,
      shield: Math.round(shield),
      maxShield,
      shieldActive,
      energy: Math.round(energy),
      maxEnergy,
      laserAmmo,
      maxLaserAmmo,
      missileAmmo,
      maxMissileAmmo,
      laserCooldown,
      missileCooldown,
      burstCooldown,
      speed: vel.length(),
      altitude: minAlt,
      headingDeg: Math.round(headingDeg),
      pitchDeg: Math.round(pitchDeg),
      rollDeg: Math.round(rollDeg),
      boosting: boostFactor > 0.25,
      braking:
        pressedCodes.has('ShiftLeft') ||
        pressedCodes.has('ShiftRight') ||
        mobileInput.brake,
      cameraView,
      level,
      kills,
      xp,
      nextLevelXp,
      aimOffsetX: pointerInside ? aimNdcX : mobileInput.joyX,
      aimOffsetY: pointerInside ? aimNdcY : mobileInput.joyY,
      incomingLockWarning: incomingWarning,
      lockedTarget,
      nearbyEnemies,
      radarBlips,
      enemyCount: aiFighters.length,
      destroyed,
      visualTierName: tierMeta.fullName,
      visualTierRoman: tierMeta.meta.roman,
      upgradeNotice: upgradeNoticeTimer > 0 ? activeUpgradeNotice : null,
    });
  }

  function respawnFighter(bhPos: THREE.Vector3) {
    pos.set(bhPos.x - 16, bhPos.y + 6.5, bhPos.z + 32);
    vel.set(0, 0, 0);
    _vA.copy(bhPos).sub(pos).normalize();
    _mat4.lookAt(pos, bhPos, _unitY);
    quat.setFromRotationMatrix(_mat4);
    // Align +Z forward toward bhPos
    _targetQuat.setFromUnitVectors(_unitZ, _vA);
    quat.copy(_targetQuat);

    hp = maxHp;
    shield = maxShield;
    energy = maxEnergy;
    laserAmmo = maxLaserAmmo;
    missileAmmo = maxMissileAmmo;
    shieldActive = false;
    destroyed = false;
    invulnTimer = 1.6;
    rig.root.visible = isActive;
    rig.exteriorGroup.visible = cameraView === 'third_person';
    rig.cockpitGroup.visible = cameraView === 'cockpit';
    rig.shieldMesh.visible = false;
    emitTelemetryNow(false);
  }

  function activate(camera: THREE.PerspectiveCamera, bhPos: THREE.Vector3) {
    isActive = true;
    pressedCodes.clear();
    aimNdcX = 0;
    aimNdcY = 0;
    pointerInside = false;
    mouseFiring = false;
    destroyed = false;
    syncLevelStats();
    syncFighterVisualTiers(false);
    hp = maxHp;
    shield = maxShield;
    energy = maxEnergy;
    laserAmmo = maxLaserAmmo;
    missileAmmo = maxMissileAmmo;
    invulnTimer = 1.5;

    camera.getWorldDirection(_vA);
    pos.copy(camera.position).addScaledVector(_vA, 11.5);
    if (pos.distanceTo(bhPos) < 7.5) {
      pos.set(bhPos.x - 15, bhPos.y + 6.0, bhPos.z + 28);
    }
    vel.set(0, 0, 0);
    _targetQuat.setFromUnitVectors(_unitZ, _vA);
    quat.copy(_targetQuat);
    camPosCurrent.copy(camera.position);
    camLookCurrent.copy(pos).addScaledVector(_vA, 22);

    rig.root.visible = true;
    rig.exteriorGroup.visible = cameraView === 'third_person';
    rig.cockpitGroup.visible = cameraView === 'cockpit';
    rig.shieldMesh.visible = shieldActive;
    emitTelemetryNow(false, camera);
  }

  function deactivate() {
    isActive = false;
    pressedCodes.clear();
    mouseFiring = false;
    pointerInside = false;
    rig.root.visible = false;
    emitTelemetryNow(false);
  }

  function update(
    dt: number,
    simElapsed: number,
    camera: THREE.PerspectiveCamera,
    active: boolean,
    paused: boolean,
  ): number {
    isActive = active;
    const stepDt = paused ? 0 : Math.min(dt, 0.05);

    // AI Fighter Wings always animate in the universe when not paused
    const incomingWarning = stepDt > 0 ? syncAIFighterWings(stepDt, simElapsed) : false;
    if (stepDt > 0) {
      updateProjectiles(stepDt, simElapsed);
    }

    if (!active) {
      rig.root.visible = false;
      return 0;
    }

    rig.root.visible = !destroyed;

    if (destroyed) {
      // Orbit slowly around wreck spot while waiting for Respawn
      _vA.set(Math.cos(simElapsed * 0.4) * 14, 5.5, Math.sin(simElapsed * 0.4) * 14);
      camera.position.lerp(_vB.copy(pos).add(_vA), Math.min(1, dt * 3.0));
      camera.lookAt(pos);
      telemetryTimer += dt;
      if (telemetryTimer >= 0.08) {
        telemetryTimer = 0;
        emitTelemetryNow(false, camera);
      }
      return 0;
    }

    const pDt = Math.min(dt, 0.05);
    invulnTimer = Math.max(0, invulnTimer - pDt);
    laserCooldown = Math.max(0, laserCooldown - pDt);
    missileCooldown = Math.max(0, missileCooldown - pDt);
    burstCooldown = Math.max(0, burstCooldown - pDt);
    shieldHitFlash = Math.max(0, shieldHitFlash - pDt * 3.4);

    // Passive energy, laser capacitor & shield recharge
    const boostingKey = pressedCodes.has('Space') || mobileInput.boost;
    const brakingKey = pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight') || mobileInput.brake;
    const isBoosting = boostingKey && !brakingKey && energy > 2.5;
    boostFactor = THREE.MathUtils.damp(boostFactor, isBoosting ? 1.0 : 0.0, 9.0, pDt);

    const statLv = Math.min(level, 15);
    if (isBoosting) {
      energy = Math.max(0, energy - pDt * 9.5);
    } else {
      energy = Math.min(maxEnergy, energy + pDt * (16.5 + statLv * 1.1));
    }
    if (!mouseFiring && !mobileInput.firing) {
      laserAmmo = Math.min(maxLaserAmmo, laserAmmo + pDt * 24);
    }
    if (shieldActive) {
      energy = Math.max(0, energy - pDt * 3.2);
      if (energy <= 0.5) {
        shieldActive = false;
      }
    } else {
      shield = Math.min(maxShield, shield + pDt * (18 + statLv * 2.5));
    }

    // 1. Mouse / Joystick Angular Steering (360-deg full quaternion)
    const rawAimX = pointerInside ? aimNdcX : mobileInput.joyX;
    const rawAimY = pointerInside ? aimNdcY : mobileInput.joyY;
    const deadzone = 0.045;
    const deadAimX = Math.abs(rawAimX) < deadzone ? 0 : (rawAimX - Math.sign(rawAimX) * deadzone) / (1 - deadzone);
    const deadAimY = Math.abs(rawAimY) < deadzone ? 0 : (rawAimY - Math.sign(rawAimY) * deadzone) / (1 - deadzone);

    const targetYawRate = -deadAimX * 2.35;
    const targetPitchRate = deadAimY * 1.95;
    angularYawRate = THREE.MathUtils.damp(angularYawRate, targetYawRate, 11.0, pDt);
    angularPitchRate = THREE.MathUtils.damp(angularPitchRate, targetPitchRate, 11.0, pDt);

    // Auto-Level ('R') smoothly restores horizon roll while preserving nose heading
    let rollDelta = 0;
    if (levelingTimer > 0) {
      levelingTimer = Math.max(0, levelingTimer - pDt);
      _fwd.set(0, 0, 1).applyQuaternion(quat).normalize();
      _right.crossVectors(_unitY, _fwd);
      if (_right.lengthSq() > 0.001) {
        _right.normalize();
        _up.crossVectors(_fwd, _right).normalize();
        _mat4.makeBasis(_right, _up, _fwd);
        _targetQuat.setFromRotationMatrix(_mat4);
        quat.slerp(_targetQuat, Math.min(1, pDt * 7.5));
      }
      visualRoll = THREE.MathUtils.damp(visualRoll, 0, 10.0, pDt);
    } else {
      _deltaEuler.set(angularPitchRate * pDt, angularYawRate * pDt, rollDelta, 'YXZ');
      _rotQuat.setFromEuler(_deltaEuler);
      quat.multiply(_rotQuat).normalize();
      const bankTarget = THREE.MathUtils.clamp(-angularYawRate * 0.34, -0.68, 0.68);
      visualRoll = THREE.MathUtils.damp(visualRoll, bankTarget, 8.5, pDt);
    }

    // 2. 6-DOF Thrusters (W/S Throttle, A/D Strafe, Q/E Vertical, Space Boost, Shift Brake)
    const fwdIn =
      (pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp') ? 1 : 0) -
      (pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown') ? 1 : 0) +
      mobileInput.throttle;
    const strafeIn =
      (pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight') ? 1 : 0) -
      (pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft') ? 1 : 0) +
      mobileInput.strafe;
    const vertIn =
      (pressedCodes.has('KeyQ') ? 1 : 0) -
      (pressedCodes.has('KeyE') ? 1 : 0) +
      mobileInput.vertical;

    _fwd.set(0, 0, 1).applyQuaternion(quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(quat).normalize();

    const maxCruiseSpeed = isBoosting ? 92 : 46;
    const thrustAccel = isBoosting ? 84 : 44;

    if (brakingKey) {
      vel.multiplyScalar(Math.exp(-5.8 * pDt));
    } else {
      const effectiveFwd = isBoosting ? Math.max(fwdIn, 0.85) : fwdIn;
      vel.addScaledVector(_fwd, effectiveFwd * thrustAccel * pDt);
      // Local +X is screen-left, so strafe Right (+1) thrusts along -_right
      vel.addScaledVector(_right, -strafeIn * 30 * pDt);
      vel.addScaledVector(_up, vertIn * 28 * pDt);

      // Gentle inertial space drag so steering feels tight and never drifts endlessly
      const dragCoeff = Math.abs(effectiveFwd) < 0.05 && Math.abs(strafeIn) < 0.05 && Math.abs(vertIn) < 0.05 ? 1.15 : 0.62;
      vel.multiplyScalar(Math.exp(-dragCoeff * pDt));

      if (vel.lengthSq() > maxCruiseSpeed * maxCruiseSpeed) {
        vel.setLength(maxCruiseSpeed);
      }
    }

    pos.addScaledVector(vel, pDt);

    // Keep within cosmic boundary
    if (pos.lengthSq() > 1600 * 1600) {
      pos.setLength(1600);
    }

    // 3. Solid Collision Response (Planets, Stars, Black Holes) — Never clips through objects
    const bodies = bridge.getBodies();
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      _vA.copy(pos).sub(b.pos);
      const minR = b.radius + 1.85;
      const dSq = _vA.lengthSq();
      if (dSq < minR * minR && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        _vA.divideScalar(d);
        pos.copy(b.pos).addScaledVector(_vA, minR + 0.05);
        const vn = vel.dot(_vA);
        if (vn < 0) {
          vel.addScaledVector(_vA, -vn * 1.35);
          if (Math.abs(vn) > 6) {
            applyDamageToPlayerFighter(Math.min(95, Math.abs(vn) * 1.4), pos);
          }
        }
      }
    }
    const bhs = bridge.getBlackHoles();
    for (let i = 0; i < bhs.length; i++) {
      const bh = bhs[i];
      _vA.copy(pos).sub(bh.pos);
      const minR = bh.horizonRadius * 1.55;
      const dSq = _vA.lengthSq();
      if (dSq < minR * minR && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        _vA.divideScalar(d);
        pos.copy(bh.pos).addScaledVector(_vA, minR + 0.25);
        const vn = vel.dot(_vA);
        if (vn < 0) {
          vel.addScaledVector(_vA, -vn * 1.45);
        }
        applyDamageToPlayerFighter(45 * pDt + 12, pos);
      }
    }

    // 4. Fire continuous laser when holding Left-Click or Mobile Fire button
    if (mouseFiring || mobileInput.firing) {
      firePlayerLaser();
    }

    // 5. Animate Fighter Rig: Articulated Flaps, Vectoring Nozzles, Main & RCS Plumes, Lights, Shield
    rig.root.position.copy(pos);
    rig.root.quaternion.copy(quat);
    rig.exteriorGroup.rotation.z = visualRoll;
    rig.exteriorGroup.visible = cameraView === 'third_person';
    rig.cockpitGroup.visible = cameraView === 'cockpit';

    // Control surfaces
    const pitchFlap = THREE.MathUtils.clamp(angularPitchRate * 0.25, -0.45, 0.45);
    const rollFlap = THREE.MathUtils.clamp(angularYawRate * 0.28, -0.48, 0.48);
    rig.leftAileron.rotation.x = pitchFlap - rollFlap;
    rig.rightAileron.rotation.x = pitchFlap + rollFlap;
    rig.leftRudder.rotation.y = THREE.MathUtils.clamp(-angularYawRate * 0.22, -0.4, 0.4);
    rig.rightRudder.rotation.y = THREE.MathUtils.clamp(-angularYawRate * 0.22, -0.4, 0.4);

    // Vectoring nozzles tilt subtly with maneuvers
    rig.leftNozzle.rotation.x = -pitchFlap * 0.55;
    rig.rightNozzle.rotation.x = -pitchFlap * 0.55;
    rig.leftNozzle.rotation.y = -angularYawRate * 0.14;
    rig.rightNozzle.rotation.y = -angularYawRate * 0.14;

    // Dual Main Engine Plumes glow brighter & extend on throttle / boost
    const fwdSpeedRatio = THREE.MathUtils.clamp(vel.length() / 46, 0, 1.8);
    const thrustPulse = 0.9 + Math.sin(simElapsed * 42) * 0.1;
    const plumeScaleZ = (0.35 + Math.max(0, fwdIn) * 0.65 + boostFactor * 1.35 + fwdSpeedRatio * 0.45) * thrustPulse;
    const plumeRadius = 0.85 + boostFactor * 0.42;
    rig.mainPlumeL.scale.set(plumeRadius, plumeRadius, plumeScaleZ);
    rig.mainPlumeR.scale.set(plumeRadius, plumeRadius, plumeScaleZ);
    rig.mainCoreL.scale.set(plumeRadius, plumeRadius, plumeScaleZ * 0.92);
    rig.mainCoreR.scale.set(plumeRadius, plumeRadius, plumeScaleZ * 0.92);
    rig.afterburnerMat.opacity = THREE.MathUtils.clamp(0.42 + boostFactor * 0.52 + Math.max(0, fwdIn) * 0.28, 0.25, 0.98);
    rig.afterburnerMat.color.setHex(isBoosting ? 0x67e8f9 : 0x0ea5e9);

    // 6-Way Auxiliary RCS Thrusters
    rig.rcsLeft.visible = strafeIn > 0.1; // strafe right fires left RCS
    rig.rcsRight.visible = strafeIn < -0.1;
    rig.rcsUp.visible = vertIn < -0.1;
    rig.rcsDown.visible = vertIn > 0.1;
    rig.rcsBrakeL.visible = brakingKey || fwdIn < -0.1;
    rig.rcsBrakeR.visible = brakingKey || fwdIn < -0.1;
    const rcsMat = rig.rcsLeft.material as THREE.MeshBasicMaterial;
    rcsMat.opacity = 0.78;

    // Strobe warning beacon pulse
    const strobeOn = Math.sin(simElapsed * 7.5) > 0.65;
    rig.strobeMat.color.setHex(strobeOn ? 0xf97316 : 0x431407);

    // Animate Overlord containment halos & sequential armor assembly when leveling up
    for (let h = 0; h < rig.spinHalos.length; h++) {
      rig.spinHalos[h].rotation.z += (h % 2 === 0 ? 1.1 : -0.85) * pDt;
    }
    if (upgradeNoticeTimer > 0) {
      upgradeNoticeTimer = Math.max(0, upgradeNoticeTimer - pDt);
      if (upgradeNoticeTimer <= 0) activeUpgradeNotice = null;
    }
    tierAnimator.update(pDt, (wPos) => {
      bridge.emitCollisionBurst(wPos, 0.25, 0.9, 1.0, 6, 2.4, 0.22);
    });

    // Energy Shield Dome shader update
    rig.shieldMesh.visible = shieldActive || shieldHitFlash > 0.04;
    if (rig.shieldMesh.visible) {
      rig.shieldMat.uniforms.uTime.value = simElapsed;
      rig.shieldMat.uniforms.uOpacity.value = shieldActive ? 0.88 : shieldHitFlash * 0.7;
      rig.shieldMat.uniforms.uHitFlash.value = shieldHitFlash;
    }

    // 6. Camera Choreography: Third-Person Chase vs First-Person Cockpit
    if (cameraView === 'cockpit') {
      _camGoalPos.copy(pos).addScaledVector(_up, 0.42).addScaledVector(_fwd, 0.52);
      _camGoalLook.copy(pos).addScaledVector(_fwd, 80);
      camera.position.copy(_camGoalPos);
      camera.up.copy(_up);
      camera.lookAt(_camGoalLook);
    } else {
      // Smooth chase camera offset behind & slightly above the banked wing plane
      _right.set(1, 0, 0).applyQuaternion(rig.root.quaternion).normalize();
      _up.set(0, 1, 0).applyQuaternion(quat).normalize();
      const chaseDist = 9.2 + boostFactor * 1.4;
      const chaseUp = 2.45;
      _camGoalPos
        .copy(pos)
        .addScaledVector(_fwd, -chaseDist)
        .addScaledVector(_up, chaseUp);
      _camGoalLook.copy(pos).addScaledVector(_fwd, 28);

      camPosCurrent.lerp(_camGoalPos, 1 - Math.exp(-13.5 * pDt));
      camLookCurrent.lerp(_camGoalLook, 1 - Math.exp(-16.0 * pDt));
      camera.position.copy(camPosCurrent);
      camera.up.lerp(_up, 1 - Math.exp(-10.0 * pDt)).normalize();
      camera.lookAt(camLookCurrent);
    }

    // Emit HUD telemetry at ~24Hz for silky radar & crosshair projection without React bloat
    telemetryTimer += dt;
    if (telemetryTimer >= 0.04) {
      telemetryTimer = 0;
      emitTelemetryNow(incomingWarning, camera);
    }

    return boostFactor;
  }

  function handleKeyDown(code: string): boolean {
    if (!isActive) return false;
    pressedCodes.add(code);
    if (code === 'KeyF') {
      launchPlasmaMissile();
      return true;
    }
    if (code === 'KeyG') {
      toggleShield();
      return true;
    }
    if (code === 'KeyB') {
      triggerEnergyBurst();
      return true;
    }
    if (code === 'KeyV') {
      toggleCameraView();
      return true;
    }
    if (code === 'KeyR') {
      triggerLevelShip();
      return true;
    }
    if (code === 'Space') {
      return true;
    }
    return (
      code === 'KeyW' ||
      code === 'KeyS' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'KeyQ' ||
      code === 'KeyE' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    );
  }

  function handleKeyUp(code: string) {
    pressedCodes.delete(code);
  }

  function clearKeys() {
    pressedCodes.clear();
    mouseFiring = false;
  }

  function setPointerAim(ndcX: number, ndcY: number) {
    aimNdcX = THREE.MathUtils.clamp(ndcX, -1, 1);
    aimNdcY = THREE.MathUtils.clamp(ndcY, -1, 1);
    pointerInside = true;
  }

  function clearPointerAim() {
    pointerInside = false;
    aimNdcX = 0;
    aimNdcY = 0;
  }

  function setMouseFiring(firing: boolean) {
    mouseFiring = firing;
    if (firing) firePlayerLaser();
  }

  function setMobileInput(patch: Partial<MobileFighterInput>) {
    Object.assign(mobileInput, patch);
  }

  function updateGraphicsQuality(quality: 'low' | 'medium_high' | 'ultra') {
    const envMult = quality === 'ultra' ? 0.72 : quality === 'medium_high' ? 0.54 : 0.36;
    const pal = rig.palette;
    pal.titaniumSilverMat.envMapIntensity = envMult;
    pal.obsidianArmorMat.envMapIntensity = envMult * 0.75;
    pal.gunmetalMat.envMapIntensity = envMult * 0.85;
    pal.carbonCompositeMat.envMapIntensity = envMult * 0.65;
    pal.electricBlueMat.envMapIntensity = envMult * 0.9;
    pal.canopyGlassMat.envMapIntensity = Math.min(1.35, envMult * 1.9);
  }

  function dispose() {
    scene.remove(rig.root);
    rig.geometries.forEach((g) => g.dispose());
    rig.materials.forEach((m) => m.dispose());
    textures.allTextures.forEach((t) => t.dispose());

    for (let i = 0; i < MAX_LASER_BOLTS; i++) {
      scene.remove(laserPool[i].mesh);
    }
    for (let i = 0; i < MAX_MISSILES; i++) {
      scene.remove(missilePool[i].mesh);
    }
    scene.remove(burstWave.mesh);
    for (let i = 0; i < aiFighters.length; i++) {
      scene.remove(aiFighters[i].mesh);
      aiFighters[i].geometries.forEach((g) => g.dispose());
      aiFighters[i].materials.forEach((m) => m.dispose());
    }
    aiFighters.length = 0;
    localGeos.forEach((g) => g.dispose());
    localMats.forEach((m) => m.dispose());
  }

  return {
    activate,
    deactivate,
    update,
    updateGraphicsQuality,
    setPointerAim,
    clearPointerAim,
    setMouseFiring,
    handleKeyDown,
    handleKeyUp,
    clearKeys,
    acquireLockOn,
    launchPlasmaMissile,
    triggerEnergyBurst,
    toggleShield,
    toggleCameraView,
    triggerLevelShip,
    respawnFighter,
    setMobileInput,
    dispose,
  };
}
