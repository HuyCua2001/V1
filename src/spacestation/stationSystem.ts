import * as THREE from 'three';
import {
  createSpaceStationModel,
  type StationHangarCraftRig,
  type StationShieldDroneRig,
} from './stationModel';
import { createBeamLaserMaterial, createHexRiftPortalMaterial } from './stationShaders';
import {
  createStationPortalVariants,
  type StationPortalVariantsHandle,
} from './stationPortalVariants';
import { createMagneticSphereCannon } from '../blackhole/magneticSphereWeapon';
import { createFiveLaserTearRig } from './fiveLaserTearRift';
import {
  createStationFortressSystem,
  type StationFortressHitRef,
  type StationFleetShipTargetRef,
} from './stationFortressSystem';
import {
  STATION_HANGAR_META,
  STATION_MAX_LEVEL,
  STATION_TURRET_META,
  STATION_UPGRADE_META,
  getActiveTurretCountForLevel,
  getHangarMaxByType,
  getShieldDroneCountForLevel,
  getShieldDroneTierForLevel,
  getStationFlightSpeedMult,
  type JumpDestinationSpec,
  type PersonalStationConfig,
  type StationCameraPreset,
  type StationCombatLogEntry,
  type StationCommand,
  type StationHangarCraftType,
  type StationJumpDestination,
  type StationJumpPhase,
  type StationLayerStatus,
  type StationPlayerRelation,
  type StationSubsystemKey,
  type StationSubsystemPowerTelemetry,
  type StationTelemetry,
  type StationTurretType,
  type StationUnitKind,
} from './stationTypes';

export interface StationFleetShipRef {
  fleetId: string;
  factionName: string;
  shipIndex: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  power: number;
  isMothership: boolean;
  isHostile: boolean;
  isNeutral: boolean;
}

export interface StationMissileRef {
  poolIndex: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  ownerFleetId: string | null;
}

export interface StationAsteroidRef {
  index: number;
  pos: THREE.Vector3;
  radius: number;
  scale: number;
}

export interface StationPlanetRef {
  id: string;
  label: string;
  pos: THREE.Vector3;
  radius: number;
}

export interface StationWorldBridge {
  getFleetShips: (stationPos: THREE.Vector3, maxRange: number) => StationFleetShipRef[];
  getHostileMissiles: (stationPos: THREE.Vector3, maxRange: number) => StationMissileRef[];
  getAsteroids: (stationPos: THREE.Vector3, maxRange: number) => StationAsteroidRef[];
  getPlanets?: (stationPos: THREE.Vector3, maxRange: number) => StationPlanetRef[];
  getPlayerAndAllies: (
    stationPos: THREE.Vector3,
    maxRange: number,
  ) => { playerCount: number; allyCount: number };
  damageFleetShip: (
    fleetId: string,
    shipIndex: number,
    damage: number,
    hitPos: THREE.Vector3,
  ) => boolean;
  interceptMissile: (poolIndex: number) => void;
  destroyAsteroid: (index: number) => void;
  spawnLaserBolt: (
    origin: THREE.Vector3,
    target: THREE.Vector3,
    colorHex: number,
    speed?: number,
    thickness?: number,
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
  triggerExplosion: (point: THREE.Vector3, scale: number, colorHex: number) => void;
  triggerShockwave: (
    point: THREE.Vector3,
    colorHex: number,
    maxScale: number,
    duration?: number,
  ) => void;
  triggerPlanetExplosion?: (
    point: THREE.Vector3,
    radius: number,
    colorHex: number,
  ) => void;
  detonateMagneticBlast?: (
    center: THREE.Vector3,
    radius: number,
    damage: number,
  ) => number;
  applyVortexPullAndDamage?: (
    center: THREE.Vector3,
    pullRadius: number,
    killRadius: number,
    planetDps: number,
    dt: number,
  ) => number;
  damageFleetById?: (
    fleetId: string,
    damage: number,
    hitPos: THREE.Vector3,
  ) => { killed: boolean; shipPos?: THREE.Vector3; stillAlive: boolean };
  getFleetTargetInfo?: (
    fleetId: string,
  ) => { pos: THREE.Vector3; label: string; shipCount: number } | null;
  getPlanetTargetInfo?: (
    planetId: string,
  ) => { pos: THREE.Vector3; label: string; radius: number } | null;
  damagePlanet?: (
    planetId: string,
    damage: number,
    hitPos: THREE.Vector3,
  ) => boolean;
  getLockedTarget?: () => { pos: THREE.Vector3; label: string; id?: string } | null;
  getObservedTargetId?: () => string | null;
  getObservedFleetId?: () => string | null;
  getPlayerShipPos?: () => THREE.Vector3 | null;
  getIncomingMagThreat?: () => { threatOrigin: THREE.Vector3 } | null;
  onLinkedRepairPlayer?: (dt: number) => void;
  onRelationChange?: (relation: StationPlayerRelation) => void;
  onUpgradesChange?: (upgrades: PersonalStationConfig['upgrades']) => void;
  onAttackedByStationFleet?: (fleetId: string, unitPos: THREE.Vector3) => void;
  launchStationHomingMissile?: (
    origin: THREE.Vector3,
    targetFleetId: string,
    targetShipIndex: number,
    damage: number,
  ) => boolean;
  getExtraBlackHoles?: () => ReadonlyArray<{ pos: THREE.Vector3; horizon: number }>;
  onTelemetry: (telemetry: StationTelemetry) => void;
}

export interface SpaceStationSystemHandle {
  isDeployed: () => boolean;
  getPosition: () => THREE.Vector3;
  getHitRadius: () => number;
  getAliveFortresses: () => ReadonlyArray<StationFortressHitRef>;
  getAliveUnitShips: () => ReadonlyArray<StationFleetShipTargetRef>;
  damageUnitShip: (
    kind: StationUnitKind,
    unitIndex: number,
    shipIndex: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ) => boolean;
  getFortressWorldPos: (index: number, out: THREE.Vector3) => boolean;
  getUnitWorldPos: (kind: StationUnitKind, index: number, out: THREE.Vector3) => boolean;
  damageFortress: (
    index: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ) => boolean;
  damageFortressesSplash: (
    center: THREE.Vector3,
    radius: number,
    damage: number,
    sourceLabel?: string,
  ) => number;
  syncConfig: (next: PersonalStationConfig) => void;
  enterStationMode: (
    camera: THREE.PerspectiveCamera,
    bhPos: THREE.Vector3,
    bhHorizon: number,
  ) => void;
  exitStationMode: () => void;
  handleCommand: (
    cmd: StationCommand,
    camera: THREE.PerspectiveCamera,
    bhPos: THREE.Vector3,
    bhHorizon: number,
  ) => void;
  applyIncomingDamage: (
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel: string,
    attackerFleetId?: string | null,
  ) => void;
  handlePointerDown: (
    e: PointerEvent,
    camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
  ) => void;
  handlePointerMove: (
    e: PointerEvent,
    dom: HTMLElement,
    camera: THREE.PerspectiveCamera,
  ) => void;
  handlePointerUp: (e: PointerEvent) => void;
  setPointerUpGlobal: () => void;
  handleWheel: (deltaY: number) => void;
  handleKeyDown: (code: string) => boolean;
  handleKeyUp: (code: string) => void;
  clearInput: () => void;
  update: (
    delta: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    isStationMode: boolean,
    paused: boolean,
    bhPos: THREE.Vector3,
    bhHorizon: number,
    skipCamera?: boolean,
    bhActive?: boolean,
  ) => void;
  dispose: () => void;
}

// Module-level zero-GC scratch objects
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _v6 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _unitZ = new THREE.Vector3(0, 0, 1);
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _m0 = new THREE.Matrix4();
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane();
const _clipPlane = new THREE.Plane();
const _thrustVec = new THREE.Vector3();
const _riftRight = new THREE.Vector3();
const _riftUp = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _camFocusTarget = new THREE.Vector3();

const MAX_SHIELD_DRONES = 20;
const MAX_DRONE_LINKS = 160;
const MAX_PLASMA_BOLTS = 20;
const MAX_BEAM_LASERS = 6;
const MAX_REPAIR_BEAMS = 12;

interface TurretState {
  hp: number;
  maxHp: number;
  intact: boolean;
  cooldown: number;
  recoil: number;
  rebuildTimer: number;
  targetPos: THREE.Vector3;
  hasTarget: boolean;
  beamActive: boolean;
  beamTimer: number;
  beamEnd: THREE.Vector3;
}

interface ShieldDroneState {
  rig: StationShieldDroneRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  springVel: THREE.Vector3;
  localOffset: THREE.Vector3;
  interceptOffset: THREE.Vector3;
  interceptGoal: THREE.Vector3;
  interceptTimer: number;
  hp: number;
  maxHp: number;
  state: 'inactive' | 'active' | 'returning' | 'repairing' | 'rebuilding';
  rebuildTimer: number;
  flashTimer: number;
  orbitPhase: number;
  dockIndex: number;
}

interface HangarCraftState {
  type: StationHangarCraftType;
  rig: StationHangarCraftRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  state: 'docked' | 'launching' | 'active' | 'returning';
  launchTimer: number;
  fireCooldown: number;
  orbitPhase: number;
  bayIndex: number;
  welding: boolean;
  weldTarget: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
}

interface PlasmaBoltItem {
  mesh: THREE.Mesh;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  damage: number;
  targetPos: THREE.Vector3;
}

interface BeamLaserItem {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface HexRiftRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  rings: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
  variants: StationPortalVariantsHandle;
  open: number;
  closingOnly: boolean;
  pulse: number;
}

const SECTOR_META: ReadonlyArray<{ id: 'north' | 'east' | 'south' | 'west'; label: string }> = [
  { id: 'north', label: 'Bắc' },
  { id: 'east', label: 'Đông' },
  { id: 'south', label: 'Nam' },
  { id: 'west', label: 'Tây' },
];

const SUBSYSTEM_LABELS: Record<StationSubsystemKey, string> = {
  shields: 'Lá chắn trạm',
  support: 'Hỗ trợ & Sửa chữa',
  turrets: 'Tháp pháo năng lượng',
  drones: 'Drone khiên bay',
  radar: 'Radar & Cảm biến',
  hangar: 'Khoang tàu chiến',
  engines: 'Hệ thống động cơ',
};

const SUBSYSTEM_ORDER: Record<
  PersonalStationConfig['powerMode'],
  ReadonlyArray<StationSubsystemKey>
> = {
  defense: ['shields', 'drones', 'turrets', 'support', 'radar', 'hangar', 'engines'],
  eco: ['support', 'radar', 'shields', 'engines', 'drones', 'turrets', 'hangar'],
  full_combat: ['turrets', 'shields', 'drones', 'hangar', 'radar', 'support', 'engines'],
  emergency: ['support', 'shields', 'drones', 'radar', 'turrets', 'engines', 'hangar'],
};

const CAMERA_PRESET_PARAMS: Record<
  StationCameraPreset,
  { dist: number; pitch: number; yawOffset: number; targetY: number }
> = {
  overview: { dist: 52, pitch: 0.36, yawOffset: 0.55, targetY: 1.5 },
  tactical: { dist: 96, pitch: 1.08, yawOffset: 0.25, targetY: 0 },
  core: { dist: 16.5, pitch: 0.14, yawOffset: 0.4, targetY: 0.4 },
  turrets: { dist: 27, pitch: 0.26, yawOffset: -0.65, targetY: 2.2 },
  closeup: { dist: 23, pitch: 0.18, yawOffset: 1.15, targetY: 4.0 },
};

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createSpaceStationSystem(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  initialConfig: PersonalStationConfig,
  bridge: StationWorldBridge,
): SpaceStationSystemHandle {
  let config: PersonalStationConfig = structuredClone(initialConfig);
  const model = createSpaceStationModel(config, isSoftwareGl);
  scene.add(model.root);

  // World-space container for independent flying entities (shield drones, hangar craft, links, plasma, beams)
  const fxRoot = new THREE.Group();
  fxRoot.name = 'PersonalSpaceStationFX';
  fxRoot.visible = false;
  scene.add(fxRoot);

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  // Dynamic LineSegments for Mk.III / Advanced Shield Drone energy network links
  const linkPositions = new Float32Array(MAX_DRONE_LINKS * 2 * 3);
  const linkGeo = new THREE.BufferGeometry();
  const linkAttr = new THREE.BufferAttribute(linkPositions, 3);
  linkAttr.setUsage(THREE.DynamicDrawUsage);
  linkGeo.setAttribute('position', linkAttr);
  linkGeo.setDrawRange(0, 0);
  localGeos.push(linkGeo);
  const linkMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(config.accentHex),
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  localMats.push(linkMat);
  const linkLines = new THREE.LineSegments(linkGeo, linkMat);
  linkLines.frustumCulled = false;
  linkLines.renderOrder = 7;
  fxRoot.add(linkLines);

  // Dynamic LineSegments for Repair Drone welding beams & drone docking recharge beams
  const weldPositions = new Float32Array(MAX_REPAIR_BEAMS * 2 * 3);
  const weldGeo = new THREE.BufferGeometry();
  const weldAttr = new THREE.BufferAttribute(weldPositions, 3);
  weldAttr.setUsage(THREE.DynamicDrawUsage);
  weldGeo.setAttribute('position', weldAttr);
  weldGeo.setDrawRange(0, 0);
  localGeos.push(weldGeo);
  const weldMat = new THREE.LineBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  localMats.push(weldMat);
  const weldLines = new THREE.LineSegments(weldGeo, weldMat);
  weldLines.frustumCulled = false;
  weldLines.renderOrder = 8;
  fxRoot.add(weldLines);

  // Pooled Heavy Plasma Cannon orbs (volumetric shader core + feathered solar-plasma corona)
  const plasmaGeo = new THREE.SphereGeometry(0.48, 22, 16);
  const plasmaHaloGeo = new THREE.SphereGeometry(0.96, 18, 14);
  localGeos.push(plasmaGeo, plasmaHaloGeo);
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vObjPos;
      void main() {
        vObjPos = normalize(position);
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vObjPos;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        float ndotv = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        float n1 = noise3(vObjPos * 4.2 + vec3(uTime * 3.8, -uTime * 2.4, uTime * 2.9));
        float n2 = noise3(vObjPos * 8.6 - vec3(uTime * 5.2, uTime * 3.1, -uTime * 4.0) + n1 * 1.4);
        float turb = n1 * 0.6 + n2 * 0.4;
        float core = pow(ndotv, 1.5);
        float heat = clamp(core * 0.92 + (turb - 0.35) * 0.65, 0.0, 1.25);

        vec3 col = mix(vec3(0.68, 0.12, 0.02), vec3(1.0, 0.42, 0.08), smoothstep(0.12, 0.58, heat));
        col = mix(col, vec3(1.0, 0.94, 0.72), smoothstep(0.62, 1.05, heat));

        float alpha = clamp(pow(ndotv, 1.65) * (0.72 + turb * 0.45), 0.0, 0.98);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.38, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const plasmaHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vObjPos;
      void main() {
        vObjPos = normalize(position);
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vObjPos;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        float ndotv = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        float wisp = noise3(vObjPos * 3.4 - vec3(uTime * 2.6, uTime * 3.4, -uTime * 1.9));
        // Soft Gaussian-like falloff to zero at outer rim so orb blends seamlessly into space
        float glow = pow(ndotv, 2.85) * (0.62 + 0.38 * wisp);
        vec3 col = mix(vec3(0.82, 0.22, 0.03), vec3(1.0, 0.62, 0.22), pow(ndotv, 1.4));
        float alpha = clamp(glow * 0.68, 0.0, 0.72);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  localMats.push(plasmaMat, plasmaHaloMat);
  const plasmaPool: PlasmaBoltItem[] = [];
  for (let i = 0; i < MAX_PLASMA_BOLTS; i++) {
    const mesh = new THREE.Mesh(plasmaGeo, plasmaMat);
    const haloMesh = new THREE.Mesh(plasmaHaloGeo, plasmaHaloMat);
    haloMesh.renderOrder = 7;
    mesh.add(haloMesh);
    mesh.visible = false;
    mesh.renderOrder = 8;
    fxRoot.add(mesh);
    plasmaPool.push({
      mesh,
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 2.2,
      damage: 140,
      targetPos: new THREE.Vector3(),
    });
  }
  let plasmaCursor = 0;

  // Pooled Beam Laser continuous cylinders (unit height along +Z, centered at +0.5)
  const beamGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.0, 8, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);
  localGeos.push(beamGeo);
  const beamPool: BeamLaserItem[] = [];
  for (let i = 0; i < MAX_BEAM_LASERS; i++) {
    const mat = createBeamLaserMaterial();
    localMats.push(mat);
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    fxRoot.add(mesh);
    beamPool.push({ mesh, mat });
  }

  // Dedicated slender beams for the 4 hull-mounted independent mini laser guns
  const miniBeamGeo = new THREE.CylinderGeometry(0.068, 0.068, 1.0, 6, 1, true);
  miniBeamGeo.rotateX(Math.PI / 2);
  miniBeamGeo.translate(0, 0, 0.5);
  localGeos.push(miniBeamGeo);
  const miniBeamPool: BeamLaserItem[] = [];
  const miniLaserCooldowns: number[] = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const mat = createBeamLaserMaterial();
    localMats.push(mat);
    const mesh = new THREE.Mesh(miniBeamGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    fxRoot.add(mesh);
    miniBeamPool.push({ mesh, mat });
  }

  // Manual aim world target marker (subtle ring in 3D when manual/hybrid)
  const aimGeo = new THREE.RingGeometry(0.95, 1.25, 24);
  localGeos.push(aimGeo);
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  localMats.push(aimMat);
  const aimMarker = new THREE.Mesh(aimGeo, aimMat);
  aimMarker.visible = false;
  aimMarker.renderOrder = 9;
  fxRoot.add(aimMarker);

  // Dual Hexagonal Distortion Rift Portal Rigs (entry + exit)
  const riftPlaneGeo = new THREE.PlaneGeometry(50, 50);
  const riftHexRingGeo = new THREE.RingGeometry(0.955, 1.0, 6);
  localGeos.push(riftPlaneGeo, riftHexRingGeo);
  const riftRingBaseRadii = [17.4, 20.1, 22.8];
  const riftRingSpeeds = [0.36, -0.52, 0.24];
  const riftRingOffsetsZ = [-0.28, 0.26, 0.56];

  const createHexRiftRig = (isEntry: boolean): HexRiftRig => {
    const group = new THREE.Group();
    group.visible = false;
    const coreMat = createHexRiftPortalMaterial(config.accentHex);
    localMats.push(coreMat);
    const coreMesh = new THREE.Mesh(riftPlaneGeo, coreMat);
    coreMesh.frustumCulled = false;
    coreMesh.renderOrder = 3;
    group.add(coreMesh);

    const rings: THREE.Mesh[] = [];
    const ringMats: THREE.MeshBasicMaterial[] = [];
    const ringColors = [
      new THREE.Color(config.accentHex),
      new THREE.Color(0xa78bfa),
      new THREE.Color(0xe0f2fe),
    ];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: ringColors[i],
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      localMats.push(rMat);
      const rMesh = new THREE.Mesh(riftHexRingGeo, rMat);
      rMesh.position.z = riftRingOffsetsZ[i];
      rMesh.rotation.z = (i * Math.PI) / 6;
      rMesh.frustumCulled = false;
      rMesh.renderOrder = 4;
      group.add(rMesh);
      rings.push(rMesh);
      ringMats.push(rMat);
    }
    const variants = createStationPortalVariants(group, config.accentHex, isEntry);
    fxRoot.add(group);
    return {
      group,
      coreMesh,
      coreMat,
      rings,
      ringMats,
      variants,
      open: 0,
      closingOnly: false,
      pulse: 0,
    };
  };
  const entryRift = createHexRiftRig(true);
  const exitRift = createHexRiftRig(false);

  // Energy link tether beam (Station <-> Player ship when relation === 'linked')
  const playerLinkGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  const playerLinkCoreMat = new THREE.MeshBasicMaterial({
    color: 0x6ee7b7,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const playerLinkSheathMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const playerLinkCore = new THREE.Mesh(playerLinkGeo, playerLinkCoreMat);
  const playerLinkSheath = new THREE.Mesh(playerLinkGeo, playerLinkSheathMat);
  playerLinkCore.visible = false;
  playerLinkSheath.visible = false;
  playerLinkCore.frustumCulled = false;
  playerLinkSheath.frustumCulled = false;
  localGeos.push(playerLinkGeo);
  localMats.push(playerLinkCoreMat, playerLinkSheathMat);
  fxRoot.add(playerLinkCore, playerLinkSheath);

  const smoothstep01 = (t: number) => {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  };

  const updateRiftRig = (rig: HexRiftRig, dt: number, elapsed: number) => {
    if (rig.closingOnly && dt > 0) {
      rig.open = Math.max(0, rig.open - dt * 0.10);
      if (rig.open <= 0.004) {
        rig.open = 0;
        rig.closingOnly = false;
      }
    }
    if (dt > 0) rig.pulse = Math.max(0, rig.pulse - dt * 1.6);
    const vis = rig.open > 0.004;
    rig.group.visible = vis;
    if (!vis) return;

    const pStyle = config.portalStyle ?? 'default';
    const isDefaultPortal = pStyle === 'default';
    const isFiveBeamPortal = pStyle === 'portal_5beam';
    rig.coreMesh.visible = isDefaultPortal;
    for (let i = 0; i < rig.rings.length; i++) {
      rig.rings[i].visible = isDefaultPortal;
    }
    rig.variants.update(pStyle, elapsed, dt, rig.open, rig.pulse);
    if (!isDefaultPortal && !isFiveBeamPortal) return;
    if (isFiveBeamPortal) return;

    rig.coreMat.uniforms.uTime.value = elapsed;
    rig.coreMat.uniforms.uOpen.value = rig.open;
    rig.coreMat.uniforms.uPulse.value = rig.pulse;

    const crack = smoothstep01(rig.open / 0.3);
    const widen = smoothstep01((rig.open - 0.14) / 0.86);
    const sx = 0.09 + 0.91 * Math.pow(widen, 0.86);
    const sy = 0.22 + 0.78 * smoothstep01(rig.open / 0.55);
    for (let i = 0; i < 3; i++) {
      const r = riftRingBaseRadii[i];
      const wobble = 1 + 0.018 * Math.sin(elapsed * (3.2 + i * 1.1) + i * 2.1);
      rig.rings[i].scale.set(r * sx * wobble, r * sy * wobble, 1);
      if (dt > 0) rig.rings[i].rotation.z += riftRingSpeeds[i] * dt;
      const flicker = 0.76 + 0.24 * Math.sin(elapsed * (11.5 + i * 4.3) + i * 1.7);
      const baseOp = i === 0 ? 0.62 : i === 1 ? 0.48 : 0.32;
      rig.ringMats[i].opacity = Math.min(0.92, baseOp * crack * flicker * (1 + rig.pulse * 0.45));
    }
  };

  // Shield Drone pool (20 max)
  const shieldDrones: ShieldDroneState[] = [];
  for (let i = 0; i < MAX_SHIELD_DRONES; i++) {
    const rig = model.createShieldDroneRig();
    model.applyShieldDroneSkin(rig, config.shieldDroneSkin ?? 'default');
    rig.root.visible = false;
    fxRoot.add(rig.root);
    shieldDrones.push({
      rig,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      springVel: new THREE.Vector3(),
      localOffset: new THREE.Vector3(),
      interceptOffset: new THREE.Vector3(),
      interceptGoal: new THREE.Vector3(),
      interceptTimer: 0,
      hp: 900 * 3,
      maxHp: 900 * 3,
      state: 'inactive',
      rebuildTimer: 0,
      flashTimer: 0,
      orbitPhase: (i / MAX_SHIELD_DRONES) * Math.PI * 2,
      dockIndex: i % 4,
    });
  }

  // Hangar Craft pool (up to Lv5 max per type: 6+5+4+7+6+3 = 31)
  const hangarMaxLv5 = getHangarMaxByType(5, 5);
  const hangarCrafts: HangarCraftState[] = [];
  for (const meta of STATION_HANGAR_META) {
    const cap = hangarMaxLv5[meta.id];
    for (let i = 0; i < cap; i++) {
      const rig = model.createHangarCraftRig(meta.id);
      rig.root.visible = false;
      fxRoot.add(rig.root);
      const baseCraftHp =
        meta.id === 'escort'
          ? 980
          : meta.id === 'patrol'
            ? 660
            : meta.id === 'interceptor'
              ? 590
              : meta.id === 'combat_drone'
                ? 540
                : meta.id === 'repair_drone'
                  ? 490
                  : 430;
      const craftMaxHp = Math.round(baseCraftHp * (0.9 + ((i * 23 + meta.id.length * 11) % 24) * 0.01));
      hangarCrafts.push({
        type: meta.id,
        rig,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        state: 'docked',
        launchTimer: 0,
        fireCooldown: 0,
        orbitPhase: (i / Math.max(1, cap)) * Math.PI * 2 + Math.random() * 0.6,
        bayIndex: i % 4,
        welding: false,
        weldTarget: new THREE.Vector3(),
        hp: craftMaxHp,
        maxHp: craftMaxHp,
        alive: true,
        respawnTimer: 0,
      });
    }
  }

  // Turret runtime states (22)
  const turretStates: TurretState[] = model.turrets.map(() => ({
    hp: 1600,
    maxHp: 1600,
    intact: true,
    cooldown: Math.random() * 0.35,
    recoil: 0,
    rebuildTimer: 0,
    targetPos: new THREE.Vector3(),
    hasTarget: false,
    beamActive: false,
    beamTimer: 0,
    beamEnd: new THREE.Vector3(),
  }));

  // Core simulation state
  let deployed = false;
  let destroyed = false;
  let rebuilding = false;
  let rebuildTimer = 0;
  const REBUILD_DURATION = 4.2;
  let warpAnim = 0;
  let localHitFxTimer = 0;

  const stationPos = new THREE.Vector3(48, 8, 40);
  const stationVel = new THREE.Vector3();
  let orbitAngle = Math.atan2(40, 48);
  const patrolAnchorPos = stationPos.clone();
  const freeDriftTarget = stationPos.clone();
  let freeDriftTimer = 0;
  let circleSweepAngle = 0;
  let borderPatrolIdx = 0;
  let coreSpinYaw = 0;

  // Directional 6-axis RCS smoothing state (+X, -X, +Y, -Y, +Z, -Z) & braking pulse
  const rcsSmooth = [0, 0, 0, 0, 0, 0];
  const rcsTargets = [0, 0, 0, 0, 0, 0];
  const brakePulseVec = new THREE.Vector3();
  let brakePulseTimer = 0;

  // Hexagonal / custom 3D spatial rift jump state machine (deliberate slow opening pacing)
  const JUMP_DUR_OPEN = 8.5;
  const JUMP_DUR_ENTER = 5.2;
  const JUMP_DUR_TRANSIT = 1.15;
  const JUMP_DUR_EXIT = 5.2;
  const JUMP_DUR_CLOSE = 10.0;
  let jumpPhase: StationJumpPhase = 'idle';
  let jumpTimer = 0;
  let jumpCancelling = false;
  let jumpTeleportDone = false;
  let jumpSparkAccum = 0;
  let jumpProgress = 0;
  let jumpLabel = '';
  const jumpDir = new THREE.Vector3(0, 0, -1);
  const entryRiftPos = new THREE.Vector3();
  const exitRiftPos = new THREE.Vector3();
  let hasCamFocusInit = false;

  let hullMaxHp = 180000;
  let hullHp = hullMaxHp;
  let coreMaxHp = 135000;
  let coreHp = coreMaxHp;
  let controlMaxHp = 68000;
  let controlHp = controlMaxHp;
  let shieldMaxHp = 192000 * 3;
  let shieldHp = shieldMaxHp;
  let missileSalvoCooldown = 0.6;
  let missileSalvoLogCooldown = 0;
  let shieldRegenDelay = 0;
  let hullRepairDelay = 0;
  let sinceLastPlayerHit = 999;
  let sinceLastAnyHit = 999;
  let jumpShieldStabilizeTimer = 0;
  let defenseBlockLogCooldown = 0;
  let breachLogCooldown = 0;
  let emergencyCoreAutoActive = false;
  let effectivePowerMode: PersonalStationConfig['powerMode'] = config.powerMode;
  let shieldRippleCursor = 0;

  // Per-hex-cell erosion texture (24x24 RGBA: R=cell health, G=crack flash) with float health & real regen cooldown
  const EROSION_RES = 24;
  const EROSION_TOTAL = EROSION_RES * EROSION_RES;
  const erosionData = new Uint8Array(EROSION_TOTAL * 4);
  const erosionHealthF = new Float32Array(EROSION_TOTAL);
  const erosionRegenDelay = new Float32Array(EROSION_TOTAL);
  for (let i = 0; i < EROSION_TOTAL; i++) {
    erosionData[i * 4] = 255;
    erosionData[i * 4 + 1] = 0;
    erosionData[i * 4 + 2] = 0;
    erosionData[i * 4 + 3] = 255;
    erosionHealthF[i] = 1.0;
    erosionRegenDelay[i] = 0.0;
  }
  const erosionTex = new THREE.DataTexture(erosionData, EROSION_RES, EROSION_RES, THREE.RGBAFormat);
  erosionTex.magFilter = THREE.LinearFilter;
  erosionTex.minFilter = THREE.LinearFilter;
  erosionTex.wrapS = THREE.RepeatWrapping;
  erosionTex.wrapT = THREE.ClampToEdgeWrapping;
  erosionTex.needsUpdate = true;
  model.shieldInnerMat.uniforms.uErosionTex.value = erosionTex;
  model.shieldInnerMat.uniforms.uHasErosion.value = 1.0;
  model.shieldOuterMat.uniforms.uErosionTex.value = erosionTex;
  model.shieldOuterMat.uniforms.uHasErosion.value = 1.0;
  let erosionDirty = false;
  let shieldCellIntegrity = 100;
  let diskErosionActive = false;
  let diskErosionSparkTimer = 0;

  const STATION_MAG_FOCAL_DIST = 23.0;
  const _magAimDir = new THREE.Vector3(0, 0, -1);
  const _magAimRight = new THREE.Vector3(1, 0, 0);
  const _magUpY = new THREE.Vector3(0, 1, 0);
  const AUTO_UPGRADE_KILL_STEP = 200;
  let lastAutoUpgradeKillsSeen = 0;
  let autoUpgradeKillCredit = 0;
  let autoEmergencyRepairCooldown = 0;
  const getHullArmorPct300 = () => (hullHp / Math.max(1, hullMaxHp)) * 300;
  const getCorePct300 = () => (coreHp / Math.max(1, coreMaxHp)) * 300;
  const getHullArmorDamageMult = (pct300: number) =>
    pct300 > 200 ? 1.0 : pct300 > 100 ? 0.9 : 0.8;
  const getEffectiveShieldFrac = () =>
    shieldHp <= 0 ? 0 : Math.min(shieldHp / Math.max(1, shieldMaxHp), shieldCellIntegrity / 100);

  const magCannon = createMagneticSphereCannon(scene, 10.0);
  let magCannonTracksLocked = false;
  let magAutoTarget: {
    kind: 'planet' | 'ship';
    id: string;
    label: string;
    fleetId?: string;
    shipIndex?: number;
  } | null = null;
  const magAutoTargetPos = new THREE.Vector3();

  // 5-Beam Hex-Plane Tear Rigs (special portal entry/exit + manual-lock combat vortex weapon)
  const fiveBeamEntryRig = createFiveLaserTearRig(scene, config.accentHex);
  const fiveBeamExitRig = createFiveLaserTearRig(scene, config.accentHex);
  const fiveBeamVortexRig = createFiveLaserTearRig(scene, config.accentHex);
  const sphereMuzzleWorlds: THREE.Vector3[] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const magPortalEmitters: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const magChargingSphereMask: boolean[] = [false, false, false, false, false];
  const magSphereDotScratch: Array<{ idx: number; dot: number }> = [
    { idx: 0, dot: 0 },
    { idx: 1, dot: 0 },
    { idx: 2, dot: 0 },
    { idx: 3, dot: 0 },
    { idx: 4, dot: 0 },
  ];
  const VORTEX_COOLDOWN_MAX = 18.0;
  const VORTEX_OPEN_DUR = 3.2;
  const VORTEX_PULL_DUR = 4.6;
  const VORTEX_CLOSE_DUR = 10.0;
  let vortexPhase: 'idle' | 'opening' | 'pulling' | 'closing' = 'idle';
  let vortexTimer = 0;
  let vortexCooldown = 0;
  const vortexTargetPos = new THREE.Vector3();
  const vortexSideOffset = new THREE.Vector3();
  const _vortexLookDir = new THREE.Vector3(0, 0, 1);

  const sampleStationSphereMuzzles = () => {
    model.root.updateMatrixWorld(true);
    for (let i = 0; i < model.fiveLaserSpheres.length; i++) {
      const sp = model.fiveLaserSpheres[i];
      sphereMuzzleWorlds[i].copy(sp.muzzleLocal).applyMatrix4(sp.anchor.matrixWorld);
    }
    return sphereMuzzleWorlds;
  };

  const fortressSystem = createStationFortressSystem(scene, config, {
    damageFleetShip: bridge.damageFleetShip,
    damageFleetById: bridge.damageFleetById,
    getFleetTargetInfo: bridge.getFleetTargetInfo,
    getPlanetTargetInfo: bridge.getPlanetTargetInfo,
    damagePlanet: bridge.damagePlanet,
    spawnLaserBolt: bridge.spawnLaserBolt,
    emitCollisionBurst: bridge.emitCollisionBurst,
    triggerExplosion: bridge.triggerExplosion,
    triggerShockwave: bridge.triggerShockwave,
    onLog: (msg, sev) => pushLog(msg, sev),
    onKill: (n) => {
      kills += n;
      killStats.fortresses += n;
    },
    onAttackedByStationFleet: bridge.onAttackedByStationFleet,
  });

  const sectorHp = [1, 1, 1, 1];
  const sectorUnderFire = [0, 0, 0, 0];
  const primaryThreatDir = new THREE.Vector3(0, 0, -1);
  let primaryThreatStrength = 0;

  // Flat planar shield-wall state triggered when a Magnetic Sphere Cannon targets the station
  let magWallActive = false;
  let magWallHoldTimer = 0;
  let magWallOrderLocked = false;
  let magWallActiveCount = -1;
  const magWallDir = new THREE.Vector3(0, 0, -1);
  const magWallRight = new THREE.Vector3(1, 0, 0);
  const magWallUp = new THREE.Vector3(0, 1, 0);
  const magWallSlotPos: THREE.Vector3[] = Array.from(
    { length: MAX_SHIELD_DRONES },
    () => new THREE.Vector3(),
  );
  const magWallOrder: number[] = [];
  const hostileFleetIds = new Set<string>();

  let capacitorMaxMwh = 1420;
  let capacitorMwh = capacitorMaxMwh;
  let lowPowerBrownout = false;
  let powerOutputMw = 505;
  let powerDemandMw = 240;
  const subEff: Record<StationSubsystemKey, number> = {
    shields: 1,
    support: 1,
    turrets: 1,
    drones: 1,
    radar: 1,
    hangar: 1,
    engines: 1,
  };
  let subsystemTelemetry: StationSubsystemPowerTelemetry[] = [];

  let repairMaterialMax = 1000;
  let repairMaterial = 1000;

  let kills = 0;
  const killStats = {
    turrets: 0,
    miniLasers: 0,
    hangar: 0,
    fortresses: 0,
    magCannon: 0,
    vortex: 0,
  };
  let intercepts = 0;
  let logSeq = 1;
  let simClock = 0;
  let lastLogText = '';
  let lastLogClock = -10;
  const combatLog: StationCombatLogEntry[] = [];

  const pushLog = (message: string, severity: StationCombatLogEntry['severity']) => {
    if (message === lastLogText && simClock - lastLogClock < 4.5) return;
    lastLogText = message;
    lastLogClock = simClock;
    combatLog.unshift({
      id: logSeq++,
      timeText: formatClock(simClock),
      message,
      severity,
    });
    if (combatLog.length > 12) combatLog.length = 12;
  };

  // Camera & input state
  let cameraPreset: StationCameraPreset = 'overview';
  let camYaw = 0.55;
  let camPitch = 0.36;
  let camDist = 52;
  let camTargetY = 1.5;
  let camYawGoal = camYaw;
  let camPitchGoal = camPitch;
  let camDistGoal = camDist;
  let camTargetYGoal = camTargetY;
  const camLookCurrent = new THREE.Vector3();

  let dragging = false;
  let dragMoved = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let manualBurstTimer = 0;
  let spaceHeld = false;
  let hasPointerAim = false;
  const pointerNdc = new THREE.Vector2(0, 0);
  const manualAimWorld = new THREE.Vector3();
  const keys = new Set<string>();

  let telemetryAccum = 0;
  let lastSensorCounts = { player: 0, ally: 0, neutral: 0, hostile: 0, unknown: 0, projectiles: 0 };
  let lastEffectiveRadar = config.zoneRadii.warning;
  const getStationOverallLevel = (): number => {
    const vals = Object.values(config.upgrades);
    const avg = vals.reduce((sum, v) => sum + v, 0) / Math.max(1, vals.length);
    return Math.max(1, Math.min(5, Math.round(avg)));
  };
  const getEffectiveShieldDroneCount = (): number => {
    if (config.shieldFormation === 'scan_perimeter') {
      const scanTable = [8, 11, 14, 17, 20];
      return Math.min(MAX_SHIELD_DRONES, scanTable[getStationOverallLevel() - 1]);
    }
    return getShieldDroneCountForLevel(config.upgrades.shield_drones);
  };
  let lastThreatLevel: StationTelemetry['threatLevel'] = 'calm';
  let lastThreatLabel = 'Ổn định';
  let lastRepairingCount = 0;
  let lastDroneLinks = 0;
  let playerLinkedActive = false;
  const _linkUpY = new THREE.Vector3(0, 1, 0);
  const _linkDir = new THREE.Vector3();
  const _linkQuat = new THREE.Quaternion();

  const applyPlayerRelationInternal = (nextRel: StationPlayerRelation, notifyBridge: boolean) => {
    config.playerRelation = nextRel;
    if (nextRel === 'enemy') {
      hostileFleetIds.add('__player__');
      pushLog('Cảnh báo: Tàu người chơi trở thành KẺ ĐỊCH — khai hỏa!', 'alert');
    } else {
      hostileFleetIds.delete('__player__');
      if (nextRel === 'linked') {
        pushLog('Đã thiết lập liên kết năng lượng với tàu người chơi!', 'success');
      } else if (nextRel === 'ally') {
        pushLog('Tàu người chơi đã trở thành ĐỒNG MINH.', 'success');
      } else {
        pushLog('Quan hệ với tàu người chơi: Trung lập.', 'info');
      }
    }
    if (notifyBridge) bridge.onRelationChange?.(nextRel);
  };

  const isShipTargetable = (s: StationFleetShipRef): boolean => {
    if (s.hp <= 0) return false;
    if (s.fleetId === '__player__') {
      return config.playerRelation === 'enemy';
    }
    const host = s.isHostile || hostileFleetIds.has(s.fleetId);
    return host || (config.engageNeutrals && s.isNeutral);
  };

  // Derived stat recomputation from upgrades
  const recomputeStats = (preserveFraction: boolean) => {
    const u = config.upgrades;
    const oldHull = hullMaxHp;
    const oldCore = coreMaxHp;
    const oldCtrl = controlMaxHp;
    const oldShield = shieldMaxHp;

    // Heavily reinforced physical hull armor, reactor core, control, and shield dome
    hullMaxHp = (45000 + u.hull_armor * 18500) * 3;
    coreMaxHp = (34000 + u.reactor_core * 14000 + u.hull_armor * 5500) * 3;
    controlMaxHp = (18000 + u.automation * 6500 + u.hull_armor * 3000) * 3;
    shieldMaxHp = (28000 + u.station_shield * 20000) * 4 * 3;
    capacitorMaxMwh = 900 + u.reactor_core * 580;
    repairMaterialMax = 900 + u.repair_drones * 420;

    if (preserveFraction) {
      hullHp = Math.min(hullMaxHp, (hullHp / Math.max(1, oldHull)) * hullMaxHp);
      coreHp = Math.min(coreMaxHp, (coreHp / Math.max(1, oldCore)) * coreMaxHp);
      controlHp = Math.min(controlMaxHp, (controlHp / Math.max(1, oldCtrl)) * controlMaxHp);
      shieldHp = Math.min(shieldMaxHp, (shieldHp / Math.max(1, oldShield)) * shieldMaxHp);
      capacitorMwh = Math.min(capacitorMaxMwh, capacitorMwh + 180);
      repairMaterial = Math.min(repairMaterialMax, repairMaterial + 120);
    } else {
      hullHp = hullMaxHp;
      coreHp = coreMaxHp;
      controlHp = controlMaxHp;
      shieldHp = shieldMaxHp;
      capacitorMwh = capacitorMaxMwh;
      repairMaterial = repairMaterialMax;
    }

    const tMax = 1200 + u.turrets * 480;
    for (let i = 0; i < turretStates.length; i++) {
      const frac = turretStates[i].hp / Math.max(1, turretStates[i].maxHp);
      turretStates[i].maxHp = tMax;
      turretStates[i].hp = preserveFraction ? frac * tMax : tMax;
    }

    const dTier = getShieldDroneTierForLevel(u.shield_drones);
    const dMaxHp =
      dTier === 'Advanced' ? 36000 : dTier === 'Mk.III' ? 25500 : dTier === 'Mk.II' ? 18000 : 12000;
    for (let i = 0; i < shieldDrones.length; i++) {
      const d = shieldDrones[i];
      const frac = d.hp / Math.max(1, d.maxHp);
      d.maxHp = dMaxHp;
      d.hp = preserveFraction ? frac * dMaxHp : dMaxHp;
      model.applyShieldDroneTier(d.rig, dTier);
    }

    model.syncUpgradeVisuals(u);
    linkMat.color.set(config.accentHex);
    aimMat.color.set(config.accentHex);
    fiveBeamEntryRig.setAccent(config.accentHex);
    fiveBeamExitRig.setAccent(config.accentHex);
    fiveBeamVortexRig.setAccent(config.accentHex);
  };

  const syncZoneRingVisuals = () => {
    const show = deployed && !destroyed && !rebuilding && config.showZoneRings;
    const modes: Array<'safe' | 'warning' | 'defense' | 'maximum'> = [
      'safe',
      'warning',
      'defense',
      'maximum',
    ];
    for (const m of modes) {
      const mesh = model.zoneRingMeshes[m];
      const mat = model.zoneRingMats[m];
      mesh.visible = show;
      const r = Math.max(18, config.zoneRadii[m]);
      mesh.scale.set(r, 1, r);
      mat.opacity = config.zoneMode === m ? 0.56 : 0.18;
    }
  };

  const syncTurretVisibility = () => {
    const activeCount = getActiveTurretCountForLevel(config.upgrades.turrets);
    for (let i = 0; i < model.turrets.length; i++) {
      const rig = model.turrets[i];
      const unlocked = rig.unlockOrder < activeCount;
      rig.anchor.visible = unlocked;
      if (unlocked) {
        model.setTurretIntact(i, turretStates[i].intact, config.toggles.turrets[rig.type]);
      }
    }
  };

  const spawnShieldDronesImmediate = () => {
    const targetCount = getEffectiveShieldDroneCount();
    const tier = getShieldDroneTierForLevel(config.upgrades.shield_drones);
    for (let i = 0; i < shieldDrones.length; i++) {
      const d = shieldDrones[i];
      if (i < targetCount) {
        model.applyShieldDroneTier(d.rig, tier);
        const a = (i / targetCount) * Math.PI * 2;
        const elev = ((i % 3) - 1) * 3.8;
        d.pos.set(
          stationPos.x + Math.cos(a) * 24.0,
          stationPos.y + elev,
          stationPos.z + Math.sin(a) * 24.0,
        );
        d.vel.set(0, 0, 0);
        d.springVel.set(0, 0, 0);
        d.interceptOffset.set(0, 0, 0);
        d.interceptGoal.set(0, 0, 0);
        d.interceptTimer = 0;
        d.hp = d.maxHp;
        d.state = config.toggles.shieldDrones && config.shieldDronesDeployed ? 'active' : 'repairing';
        d.rig.root.position.copy(d.pos);
        d.rig.root.visible = d.state === 'active';
      } else {
        d.state = 'inactive';
        d.rig.root.visible = false;
      }
    }
  };

  const placeSafelyNearBh = (bhPos: THREE.Vector3, bhHorizon: number) => {
    const safeR = Math.max(bhHorizon + 34, config.orbitRadius);
    orbitAngle = 0.68;
    stationPos.set(
      bhPos.x + Math.cos(orbitAngle) * safeR,
      bhPos.y + 8.5,
      bhPos.z + Math.sin(orbitAngle) * safeR,
    );
    stationVel.set(0, 0, 0);
    model.root.position.copy(stationPos);
  };

  const applyCameraPreset = (preset: StationCameraPreset, bhPos: THREE.Vector3, snap: boolean) => {
    cameraPreset = preset;
    const p = CAMERA_PRESET_PARAMS[preset];
    // Orient overview so black hole sits dramatically in the background behind the station
    const awayFromBhYaw = Math.atan2(stationPos.x - bhPos.x, stationPos.z - bhPos.z);
    camYawGoal = awayFromBhYaw + p.yawOffset;
    camPitchGoal = p.pitch;
    camDistGoal = p.dist;
    camTargetYGoal = p.targetY;
    if (snap) {
      camYaw = camYawGoal;
      camPitch = camPitchGoal;
      camDist = camDistGoal;
      camTargetY = camTargetYGoal;
      camLookCurrent.set(stationPos.x, stationPos.y + camTargetY, stationPos.z);
    }
  };

  const updateCameraImmediate = (camera: THREE.PerspectiveCamera) => {
    const cosP = Math.cos(camPitch);
    const ox = Math.sin(camYaw) * cosP * camDist;
    const oy = Math.sin(camPitch) * camDist;
    const oz = Math.cos(camYaw) * cosP * camDist;
    camLookCurrent.set(stationPos.x, stationPos.y + camTargetY, stationPos.z);
    camera.position.set(camLookCurrent.x + ox, camLookCurrent.y + oy, camLookCurrent.z + oz);
    camera.up.set(0, 1, 0);
    camera.lookAt(camLookCurrent);
  };

  const deployStation = (
    camera: THREE.PerspectiveCamera,
    bhPos: THREE.Vector3,
    bhHorizon: number,
    snapCamera: boolean,
  ) => {
    if (!deployed) {
      deployed = true;
      destroyed = false;
      rebuilding = false;
      recomputeStats(false);
      placeSafelyNearBh(bhPos, bhHorizon);
      for (let s = 0; s < 4; s++) {
        sectorHp[s] = 1;
        sectorUnderFire[s] = 0;
      }
      for (let i = 0; i < turretStates.length; i++) {
        turretStates[i].intact = true;
        turretStates[i].hp = turretStates[i].maxHp;
      }
      model.root.visible = true;
      model.structureRoot.visible = true;
      fxRoot.visible = true;
      fortressSystem.setVisible(true);
      warpAnim = 1.0;
      syncTurretVisibility();
      syncZoneRingVisuals();
      spawnShieldDronesImmediate();
      pushLog(`Đã triển khai trạm ${config.name} vào quỹ đạo.`, 'success');
    }
    if (snapCamera) {
      applyCameraPreset(cameraPreset, bhPos, true);
      updateCameraImmediate(camera);
    }
    emitTelemetry(bhPos);
  };

  const resetJumpPortal = (restoreRings = true) => {
    jumpPhase = 'idle';
    jumpTimer = 0;
    jumpCancelling = false;
    jumpTeleportDone = false;
    jumpProgress = 0;
    jumpLabel = '';
    model.setClipPlane(null);
    model.structureRoot.visible = deployed && !rebuilding;
    entryRift.open = 0;
    entryRift.closingOnly = false;
    entryRift.pulse = 0;
    entryRift.group.visible = false;
    exitRift.open = 0;
    exitRift.closingOnly = false;
    exitRift.pulse = 0;
    exitRift.group.visible = false;
    fiveBeamEntryRig.hide();
    fiveBeamExitRig.hide();
    if (restoreRings && deployed) syncZoneRingVisuals();
  };

  const clampSafeDest = (pos: THREE.Vector3, bhPos: THREE.Vector3, minR: number) => {
    _v6.copy(pos).sub(bhPos);
    const d = _v6.length();
    if (d < minR) {
      if (d < 0.001) _v6.set(1, 0, 0);
      else _v6.divideScalar(d);
      pos.copy(bhPos).addScaledVector(_v6, minR);
    }
  };

  const startJumpPortal = (
    destination: StationJumpDestination,
    bhPos: THREE.Vector3,
    bhHorizon: number,
    spec?: JumpDestinationSpec,
  ) => {
    if (!deployed || destroyed || rebuilding || jumpPhase !== 'idle') return;
    const minR = bhHorizon + 44;
    const dest = _v5;
    let customLabel = '';

    if (spec && spec.kind === 'point') {
      dest.set(spec.pos.x, spec.pos.y, spec.pos.z);
      customLabel = spec.label ?? 'Tọa độ đã chọn';
    } else if (spec && spec.kind === 'entity') {
      dest.set(spec.pos.x, spec.pos.y, spec.pos.z);
      customLabel = spec.label;
      // Arrive cleanly outside the target entity rather than overlapping it
      _v6.copy(stationPos).sub(dest);
      if (_v6.lengthSq() < 1) _v6.set(1, 0, 0);
      _v6.normalize();
      dest.addScaledVector(_v6, spec.entityType === 'blackhole' ? Math.max(minR, 62) : 32);
    } else {
      const preset = spec && spec.kind === 'preset' ? spec.preset : destination;
      if (preset === 'near_bh') {
        const curAng = Math.atan2(stationPos.z - bhPos.z, stationPos.x - bhPos.x);
        const nextAng = curAng + Math.PI * 0.72;
        const r = Math.max(minR, config.orbitRadius);
        dest.set(bhPos.x + Math.cos(nextAng) * r, bhPos.y + 8.5, bhPos.z + Math.sin(nextAng) * r);
      } else if (preset === 'deep_space') {
        _v6.copy(stationPos).sub(bhPos);
        if (_v6.lengthSq() < 1) _v6.set(1, 0, 0);
        _v6.y = 0;
        if (_v6.lengthSq() < 0.01) _v6.set(1, 0, 0);
        _v6.normalize();
        const r = Math.max(185, bhHorizon + 125);
        dest.set(bhPos.x - _v6.x * r, bhPos.y + 18, bhPos.z - _v6.z * r);
      } else if (preset === 'random') {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.max(minR + 20, 100 + Math.random() * 130);
        dest.set(bhPos.x + Math.cos(ang) * r, bhPos.y + (Math.random() - 0.45) * 52, bhPos.z + Math.sin(ang) * r);
      } else {
        // 'forward' along current camera horizontal heading
        _fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)).normalize();
        dest.copy(stationPos).addScaledVector(_fwd, 140);
      }
    }

    clampSafeDest(dest, bhPos, minR);
    _v6.copy(dest).sub(stationPos);
    const minJumpDist = spec && (spec.kind === 'point' || spec.kind === 'entity') ? 28 : 80;
    if (_v6.length() < minJumpDist) {
      if (_v6.lengthSq() < 0.01) _v6.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      _v6.normalize();
      dest.copy(stationPos).addScaledVector(_v6, spec ? minJumpDist + 10 : 115);
      clampSafeDest(dest, bhPos, minR);
    }
    if (customLabel) {
      pushLog(`Đang mở cổng lục giác tới ${customLabel}.`, 'info');
    }

    jumpDir.copy(dest).sub(stationPos);
    if (Math.abs(jumpDir.y) > jumpDir.length() * 0.65) {
      jumpDir.y = Math.sign(jumpDir.y) * jumpDir.length() * 0.55;
    }
    if (jumpDir.lengthSq() < 0.001) jumpDir.set(0, 0, -1);
    else jumpDir.normalize();

    entryRiftPos.copy(stationPos).addScaledVector(jumpDir, 29);
    exitRiftPos.copy(dest).addScaledVector(jumpDir, -25);
    clampSafeDest(exitRiftPos, bhPos, bhHorizon + 38);

    entryRift.group.position.copy(entryRiftPos);
    entryRift.group.up.set(0, 1, 0);
    entryRift.group.lookAt(_v0.copy(entryRiftPos).add(jumpDir));
    entryRift.open = 0.015;
    entryRift.closingOnly = false;
    entryRift.pulse = 0.72;
    entryRift.group.visible = true;

    exitRift.open = 0;
    exitRift.closingOnly = false;
    exitRift.group.visible = false;

    // Hide tactical zone rings & radar sweep briefly during cinematic portal transit
    model.zoneRingMeshes.safe.visible = false;
    model.zoneRingMeshes.warning.visible = false;
    model.zoneRingMeshes.defense.visible = false;
    model.zoneRingMeshes.maximum.visible = false;

    // Gentle 3/4 rear-flank framing showing both the station and tearing rift ahead
    const targetYaw = Math.atan2(-jumpDir.x, -jumpDir.z) + 0.72;
    const yawDiff = Math.atan2(Math.sin(targetYaw - camYaw), Math.cos(targetYaw - camYaw));
    camYawGoal = camYaw + yawDiff;
    camPitchGoal = 0.24;
    camDistGoal = Math.max(camDistGoal, 78);
    camTargetYGoal = 1.0;

    jumpPhase = 'opening';
    jumpTimer = 0;
    jumpCancelling = false;
    jumpTeleportDone = false;
    jumpSparkAccum = 0;
    jumpProgress = 0.01;
    jumpLabel = 'Đang xé mở vết nứt lục giác...';

    bridge.triggerShockwave(entryRiftPos, 0x38bdf8, 18, 1.4);
    pushLog('Đang xé mở vết nứt nhiễu loạn lục giác phía trước...', 'info');
  };

  const cancelJumpPortal = () => {
    if (jumpPhase !== 'opening') return;
    jumpCancelling = true;
    jumpPhase = 'closing';
    jumpTimer = 0;
    entryRift.closingOnly = true;
    jumpLabel = 'Đang đóng vết nứt không gian...';
    pushLog('Đã hủy mở cổng nhảy không gian.', 'info');
  };

  const emitRiftRimSparks = (center: THREE.Vector3, radius: number, verticalCrackOnly: boolean) => {
    _riftRight.crossVectors(_up, jumpDir);
    if (_riftRight.lengthSq() < 0.001) _riftRight.set(1, 0, 0);
    else _riftRight.normalize();
    _riftUp.crossVectors(jumpDir, _riftRight).normalize();

    if (verticalCrackOnly) {
      const yOff = (Math.random() - 0.5) * 2 * radius;
      const xOff = (Math.random() - 0.5) * 2.4;
      _v4.copy(center).addScaledVector(_riftRight, xOff).addScaledVector(_riftUp, yOff);
    } else {
      const ang = Math.random() * Math.PI * 2;
      _v4
        .copy(center)
        .addScaledVector(_riftRight, Math.cos(ang) * radius)
        .addScaledVector(_riftUp, Math.sin(ang) * radius);
    }
    const useViolet = Math.random() < 0.45;
    bridge.emitCollisionBurst(
      _v4,
      useViolet ? 0.68 : 0.25,
      useViolet ? 0.55 : 0.85,
      1.0,
      isSoftwareGl ? 3 : 6,
      0.55,
      0.42,
    );
  };

  const stowStation = (bhPos: THREE.Vector3) => {
    resetJumpPortal(false);
    deployed = false;
    rebuilding = false;
    model.root.visible = false;
    fxRoot.visible = false;
    stationVel.set(0, 0, 0);
    for (let i = 0; i < 6; i++) rcsSmooth[i] = 0;
    brakePulseTimer = 0;
    keys.clear();
    dragging = false;
    for (const b of plasmaPool) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const bm of beamPool) bm.mesh.visible = false;
    for (const mb of miniBeamPool) mb.mesh.visible = false;
    for (const c of hangarCrafts) {
      c.state = 'docked';
      c.rig.root.visible = false;
    }
    for (const d of shieldDrones) {
      d.rig.root.visible = false;
    }
    linkLines.visible = false;
    playerLinkCore.visible = false;
    playerLinkSheath.visible = false;
    model.radarSweepMesh.visible = false;
    model.zoneRingMeshes.safe.visible = false;
    model.zoneRingMeshes.warning.visible = false;
    model.zoneRingMeshes.defense.visible = false;
    model.zoneRingMeshes.maximum.visible = false;
    fortressSystem.setVisible(false);
    pushLog('Đã thu hồi trạm khỏi không gian.', 'info');
    emitTelemetry(bhPos);
  };

  const emitTelemetry = (bhPos: THREE.Vector3) => {
    const activeTurretCap = getActiveTurretCountForLevel(config.upgrades.turrets);
    const turretsByType: Record<StationTurretType, { active: number; total: number }> = {
      energy_pulse: { active: 0, total: 0 },
      heavy_plasma: { active: 0, total: 0 },
      beam_laser: { active: 0, total: 0 },
      anti_ship: { active: 0, total: 0 },
      interceptor: { active: 0, total: 0 },
    };
    let turretsActive = 0;
    for (let i = 0; i < model.turrets.length; i++) {
      const rig = model.turrets[i];
      if (rig.unlockOrder >= activeTurretCap) continue;
      turretsByType[rig.type].total++;
      if (turretStates[i].intact && config.toggles.turrets[rig.type]) {
        turretsByType[rig.type].active++;
        turretsActive++;
      }
    }

    const sdMax = getEffectiveShieldDroneCount();
    let sdAlive = 0;
    let sdRepairing = 0;
    let sdRebuilding = 0;
    for (let i = 0; i < sdMax; i++) {
      const st = shieldDrones[i].state;
      if (st === 'active') sdAlive++;
      else if (st === 'rebuilding') {
        sdRepairing++;
        sdRebuilding++;
      } else if (st === 'returning' || st === 'repairing') sdRepairing++;
    }

    const hangarActiveByType: Record<StationHangarCraftType, number> = {
      interceptor: 0,
      patrol: 0,
      escort: 0,
      combat_drone: 0,
      repair_drone: 0,
      recon: 0,
    };
    let hangarActiveTotal = 0;
    for (let i = 0; i < hangarCrafts.length; i++) {
      if (hangarCrafts[i].state !== 'docked') {
        hangarActiveByType[hangarCrafts[i].type]++;
        hangarActiveTotal++;
      }
    }
    const hangarMaxByType = getHangarMaxByType(
      config.upgrades.hangar,
      config.upgrades.repair_drones,
    );
    const hangarMaxTotal = Object.values(hangarMaxByType).reduce((a, b) => a + b, 0);

    const shieldFrac = getEffectiveShieldFrac();
    const hullFrac = hullHp / Math.max(1, hullMaxHp);
    const outerShieldWeak = config.toggles.stationShield && shieldFrac < 0.35;
    const interceptorMeta = turretsByType.interceptor;
    const antiShipActive = turretsActive - interceptorMeta.active;
    const antiShipTotal = Math.max(1, activeTurretCap - interceptorMeta.total);

    const layers: StationLayerStatus[] = [
      {
        layer: 1,
        name: 'Radar & Cảm biến',
        strengthFrac: config.toggles.radar ? subEff.radar : 0,
        stateLabel: !config.toggles.radar
          ? 'Tắt'
          : lastSensorCounts.hostile > 0
            ? `${lastSensorCounts.hostile} địch`
            : 'Quét ổn định',
        tone: !config.toggles.radar ? 'off' : lastSensorCounts.hostile > 0 ? 'warn' : 'ok',
      },
      {
        layer: 2,
        name: 'Đánh chặn tên lửa',
        strengthFrac:
          config.toggles.turrets.interceptor && interceptorMeta.total > 0
            ? interceptorMeta.active / interceptorMeta.total
            : 0,
        stateLabel: !config.toggles.turrets.interceptor
          ? 'Tắt'
          : `${interceptorMeta.active}/${interceptorMeta.total} tháp`,
        tone: !config.toggles.turrets.interceptor
          ? 'off'
          : interceptorMeta.active === 0
            ? 'crit'
            : 'ok',
      },
      {
        layer: 3,
        name: 'Pháo phòng thủ chống tàu',
        strengthFrac: antiShipActive / antiShipTotal,
        stateLabel: `${antiShipActive}/${antiShipTotal} hoạt động`,
        tone:
          antiShipActive === 0
            ? 'off'
            : antiShipActive / antiShipTotal < 0.5
              ? 'warn'
              : 'ok',
      },
      {
        layer: 4,
        name: 'Drone khiên năng lượng bay',
        strengthFrac: sdMax > 0 ? sdAlive / sdMax : 0,
        stateLabel: !config.toggles.shieldDrones
          ? 'Tắt'
          : !config.shieldDronesDeployed
            ? 'Đã thu hồi'
            : `${sdAlive}/${sdMax} (${getShieldDroneTierForLevel(config.upgrades.shield_drones)})`,
        tone:
          !config.toggles.shieldDrones || !config.shieldDronesDeployed
            ? 'off'
            : sdAlive / Math.max(1, sdMax) < 0.45
              ? 'warn'
              : 'ok',
      },
      {
        layer: 5,
        name: 'Vòm lá chắn toàn trạm',
        strengthFrac: config.toggles.stationShield ? shieldFrac : 0,
        stateLabel: !config.toggles.stationShield
          ? 'Tắt'
          : shieldHp <= 0
            ? 'Vỡ khiên'
            : `${Math.round(shieldFrac * 100)}%`,
        tone: !config.toggles.stationShield
          ? 'off'
          : shieldFrac < 0.25
            ? 'crit'
            : shieldFrac < 0.5
              ? 'warn'
              : 'ok',
      },
      {
        layer: 6,
        name: 'Giáp vật lý & Lõi trạm',
        strengthFrac: destroyed ? 0 : hullFrac,
        stateLabel: (() => {
          if (destroyed) return 'Đã phá hủy';
          if (rebuilding) return 'Đang tái tạo';
          const hullPct300 = Math.round(hullFrac * 300);
          const corePct300 = Math.round(getCorePct300());
          const hullRed = hullPct300 <= 100 ? 20 : hullPct300 <= 200 ? 10 : 0;
          const coreRed = corePct300 <= 100 ? 20 : corePct300 <= 200 ? 10 : 0;
          const dmgTag = hullRed > 0 || coreRed > 0 ? ` (-${Math.max(hullRed, coreRed)}% ST)` : '';
          return `G ${hullPct300}% · L ${corePct300}%${dmgTag}`;
        })(),
        tone:
          destroyed || rebuilding || hullFrac * 300 <= 100 || getCorePct300() <= 100
            ? 'crit'
            : hullFrac * 300 <= 200 || getCorePct300() <= 200
              ? 'warn'
              : 'ok',
      },
    ];

    bridge.onTelemetry({
      deployed,
      destroyed,
      rebuilding,
      rebuildProgress: rebuilding ? 1 - rebuildTimer / REBUILD_DURATION : 0,
      name: config.name,
      architecture: config.architecture,
      cameraPreset,
      navMode: config.navMode,
      speed: stationVel.length(),
      distanceToBh: stationPos.distanceTo(bhPos),
      hullHp: Math.round(hullHp),
      hullMaxHp: Math.round(hullMaxHp),
      coreHp: Math.round(coreHp),
      coreMaxHp: Math.round(coreMaxHp),
      controlHp: Math.round(controlHp),
      controlMaxHp: Math.round(controlMaxHp),
      shieldHp: Math.round(shieldFrac * shieldMaxHp),
      shieldMaxHp: Math.round(shieldMaxHp),
      shieldRecharging:
        !destroyed && shieldRegenDelay <= 0 && shieldHp < shieldMaxHp && config.toggles.stationShield,
      outerShieldWeak,
      shieldDroneTier: getShieldDroneTierForLevel(config.upgrades.shield_drones),
      shieldDronesAlive: sdAlive,
      shieldDronesMax: sdMax,
      shieldDronesRepairing: sdRepairing,
      shieldDronesRebuilding: sdRebuilding,
      shieldDronesLinks: lastDroneLinks,
      turretsActive,
      turretsTotal: activeTurretCap,
      turretsByType,
      hangarActiveByType,
      hangarMaxByType,
      hangarActiveTotal,
      hangarMaxTotal,
      powerOutputMw: Math.round(powerOutputMw),
      powerDemandMw: Math.round(powerDemandMw),
      powerMode: effectivePowerMode,
      capacitorMwh: Math.round(capacitorMwh),
      capacitorMaxMwh: Math.round(capacitorMaxMwh),
      lowPowerBrownout,
      subsystems: subsystemTelemetry,
      repairMaterial: Math.round(repairMaterial),
      repairMaterialMax: Math.round(repairMaterialMax),
      repairingCount: lastRepairingCount,
      sectors: SECTOR_META.map((sm, idx) => ({
        id: sm.id,
        label: sm.label,
        hpFrac: sectorHp[idx],
        isolated: sectorHp[idx] < 0.25,
        underFire: sectorUnderFire[idx] > 0,
      })),
      layers,
      sensors: { ...lastSensorCounts },
      threatLevel: lastThreatLevel,
      threatLabel: lastThreatLabel,
      effectiveRadarRadius: Math.round(lastEffectiveRadar),
      kills,
      killStats: { ...killStats },
      autoUpgradeKills: autoUpgradeKillCredit,
      autoUpgradeThreshold: AUTO_UPGRADE_KILL_STEP,
      intercepts,
      combatLog: combatLog.slice(0, 12),
      manualAimActive: config.fireMode !== 'auto',
      jumpPhase,
      jumpProgress,
      jumpLabel,
      shieldCellIntegrity,
      diskErosionActive,
      magCannonPhase: magCannon.phase(),
      magCannonCooldown: magCannon.cooldownRemaining(),
      magCannonCooldownMax: magCannon.cooldownMax(),
      vortexPhase,
      vortexCooldown,
      vortexCooldownMax: VORTEX_COOLDOWN_MAX,
      playerRelation: config.playerRelation ?? 'ally',
      playerLinkedActive,
      fortresses: fortressSystem.getFortressTelemetry(),
      strikeFleets: fortressSystem.getStrikeFleetTelemetry(),
      patrolSquads: fortressSystem.getPatrolSquadTelemetry(),
    });
  };

  // Erode individual hexagonal shield cells at hit direction with real per-cell recovery delay
  const erodeShieldCellsAt = (dirLocal: THREE.Vector3, amount: number, spread = 1) => {
    const az = Math.atan2(dirLocal.z, dirLocal.x) / (Math.PI * 2) + 0.5;
    const el = Math.asin(THREE.MathUtils.clamp(dirLocal.y, -1, 1)) / Math.PI + 0.5;
    const cx = Math.floor(((az % 1) + 1) % 1 * EROSION_RES);
    const cy = THREE.MathUtils.clamp(Math.floor(el * EROSION_RES), 0, EROSION_RES - 1);
    const amtNorm = Math.min(1.0, amount / 255.0);
    for (let dy = -spread; dy <= spread; dy++) {
      const py = cy + dy;
      if (py < 0 || py >= EROSION_RES) continue;
      for (let dx = -spread; dx <= spread; dx++) {
        const px = (cx + dx + EROSION_RES) % EROSION_RES;
        const distSq = dx * dx + dy * dy;
        const fall = Math.max(0, 1 - distSq / ((spread + 0.65) * (spread + 0.65)));
        if (fall <= 0) continue;
        const cell = py * EROSION_RES + px;
        const idx = cell * 4;
        const nextF = Math.max(0.0, erosionHealthF[cell] - amtNorm * fall);
        erosionHealthF[cell] = nextF;
        erosionRegenDelay[cell] = Math.max(erosionRegenDelay[cell], nextF <= 0.08 ? 9.5 : 6.0);
        erosionData[idx] = Math.round(nextF * 255);
        erosionData[idx + 1] = Math.min(255, Math.max(erosionData[idx + 1], Math.round(230 * fall)));
        erosionDirty = true;
      }
    }
  };

  // Sample local shield hex-cell health (0 = breached exposed hole, 1 = intact shield cell)
  const sampleShieldCellHealthAt = (dirLocal: THREE.Vector3): number => {
    const az = Math.atan2(dirLocal.z, dirLocal.x) / (Math.PI * 2) + 0.5;
    const el = Math.asin(THREE.MathUtils.clamp(dirLocal.y, -1, 1)) / Math.PI + 0.5;
    const cx = Math.floor((((az % 1) + 1) % 1) * EROSION_RES);
    const cy = THREE.MathUtils.clamp(Math.floor(el * EROSION_RES), 0, EROSION_RES - 1);
    return erosionHealthF[cy * EROSION_RES + cx];
  };

  const triggerEmergencyRepair = (isAuto: boolean): boolean => {
    if (destroyed || repairMaterial < 120) return false;
    repairMaterial -= 120;
    hullHp = Math.min(hullMaxHp, hullHp + hullMaxHp * 0.28);
    coreHp = Math.min(coreMaxHp, coreHp + coreMaxHp * 0.32);
    controlHp = Math.min(controlMaxHp, controlHp + controlMaxHp * 0.32);
    shieldHp = Math.min(shieldMaxHp, shieldHp + shieldMaxHp * 0.25);
    for (let s = 0; s < 4; s++) sectorHp[s] = Math.min(1, sectorHp[s] + 0.35);
    for (let i = 0; i < turretStates.length; i++) {
      turretStates[i].intact = true;
      turretStates[i].hp = turretStates[i].maxHp;
    }
    for (let i = 0; i < EROSION_TOTAL; i++) {
      erosionData[i * 4] = 255;
      erosionData[i * 4 + 1] = 0;
      erosionData[i * 4 + 2] = 0;
      erosionData[i * 4 + 3] = 255;
      erosionHealthF[i] = 1.0;
      erosionRegenDelay[i] = 0.0;
    }
    erosionTex.needsUpdate = true;
    erosionDirty = false;
    shieldCellIntegrity = 100;
    syncTurretVisibility();
    pushLog(
      isAuto
        ? 'Lõi trạm đạt mốc 50% (150%/300%) — tự động kích hoạt sửa chữa lõi khẩn cấp toàn trạm!'
        : 'Đã kích hoạt sửa chữa khẩn cấp toàn trạm và phục hồi các ô lá chắn.',
      isAuto ? 'alert' : 'success',
    );
    return true;
  };

  // Inject impact ripple into shield dome shaders
  const triggerShieldRipple = (dirLocal: THREE.Vector3) => {
    const slot = shieldRippleCursor;
    shieldRippleCursor = (shieldRippleCursor + 1) % 3;
    const dirKey = `uHitDir${slot}`;
    const ageKey = `uHitAge${slot}`;
    (model.shieldInnerMat.uniforms[dirKey].value as THREE.Vector3).copy(dirLocal).normalize();
    model.shieldInnerMat.uniforms[ageKey].value = 0.0;
    if (model.shieldOuterMesh.visible) {
      (model.shieldOuterMat.uniforms[dirKey].value as THREE.Vector3).copy(dirLocal).normalize();
      model.shieldOuterMat.uniforms[ageKey].value = 0.0;
    }
  };

  const triggerStationDestroyed = (sourceLabel: string) => {
    if (destroyed) return;
    if (jumpPhase !== 'idle') resetJumpPortal(false);
    destroyed = true;
    rebuilding = false;
    rebuildTimer = 0;
    hullHp = 0;
    coreHp = 0;
    controlHp = 0;
    shieldHp = 0;
    stationVel.set(0, 0, 0);
    for (let s = 0; s < 4; s++) {
      sectorHp[s] = 0;
      sectorUnderFire[s] = 0;
    }
    for (let i = 0; i < turretStates.length; i++) {
      turretStates[i].intact = false;
      turretStates[i].hp = 0;
      turretStates[i].beamActive = false;
      model.setTurretIntact(i, false, false);
    }
    for (let i = 0; i < shieldDrones.length; i++) {
      shieldDrones[i].rig.root.visible = false;
      shieldDrones[i].state = 'inactive';
      shieldDrones[i].springVel.set(0, 0, 0);
    }
    for (let i = 0; i < hangarCrafts.length; i++) {
      hangarCrafts[i].rig.root.visible = false;
      hangarCrafts[i].state = 'docked';
    }
    erosionData.fill(0);
    erosionHealthF.fill(0);
    erosionRegenDelay.fill(99);
    erosionTex.needsUpdate = true;
    erosionDirty = false;
    lastDroneLinks = 0;
    linkGeo.setDrawRange(0, 0);
    weldGeo.setDrawRange(0, 0);
    linkLines.visible = false;
    playerLinkCore.visible = false;
    playerLinkSheath.visible = false;
    playerLinkedActive = false;
    magCannon.cancel();
    magAutoTarget = null;
    magCannonTracksLocked = false;
    emergencyCoreAutoActive = false;
    vortexPhase = 'idle';
    vortexTimer = 0;
    fiveBeamEntryRig.hide();
    fiveBeamExitRig.hide();
    fiveBeamVortexRig.hide();
    aimMarker.visible = false;
    for (const b of plasmaPool) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const bm of beamPool) bm.mesh.visible = false;
    for (const mb of miniBeamPool) mb.mesh.visible = false;
    fortressSystem.setVisible(false);
    model.structureRoot.visible = false;
    model.shieldInnerMesh.visible = false;
    model.shieldOuterMesh.visible = false;
    model.radarSweepMesh.visible = false;
    model.zoneRingMeshes.safe.visible = false;
    model.zoneRingMeshes.warning.visible = false;
    model.zoneRingMeshes.defense.visible = false;
    model.zoneRingMeshes.maximum.visible = false;
    for (let s = 0; s < 4; s++) {
      model.sectorMats[s].opacity = 0;
    }
    lastThreatLevel = 'critical';
    lastThreatLabel = 'Đã phá hủy';
    if (bridge.triggerPlanetExplosion) {
      bridge.triggerPlanetExplosion(stationPos, 34, 0xff7a29);
    } else {
      bridge.triggerExplosion(stationPos, 2.4, 0xf97316);
      bridge.triggerShockwave(stationPos, 0xff7a29, 36, 1.3);
    }
    pushLog(
      `Trạm không gian đã phát nổ hoàn toàn bởi ${sourceLabel}! Bấm Tái tạo trạm để dựng lại.`,
      'alert',
    );
  };

  const applyIncomingDamage = (
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel: string,
    attackerFleetId?: string | null,
  ) => {
    if (!deployed || destroyed || rebuilding || amount <= 0) return;
    sinceLastAnyHit = 0;
    if (attackerFleetId === '__player__') {
      sinceLastPlayerHit = 0;
      if (config.playerRelation === 'ally' || config.playerRelation === 'linked') return;
      if (config.playerRelation === 'neutral') {
        applyPlayerRelationInternal('enemy', true);
      } else {
        hostileFleetIds.add('__player__');
      }
    } else if (attackerFleetId) {
      hostileFleetIds.add(attackerFleetId);
    }

    _v0.copy(hitPos).sub(stationPos);
    if (_v0.lengthSq() < 0.001) _v0.set(0, 0, -1);
    _v0.normalize();

    // Update threat bearing for selective 1–3 drone interception per attack direction
    primaryThreatDir.lerp(_v0, 0.55).normalize();
    primaryThreatStrength = Math.min(1, primaryThreatStrength + 0.45);
    if (config.toggles.shieldDrones && config.shieldDronesDeployed) {
      const sdMax = getEffectiveShieldDroneCount();
      const lowerSrc = sourceLabel.toLowerCase();
      // Pick exactly 1, 2, or 3 interceptors based on incoming weapon class / damage strength
      let desiredCount = 1;
      if (
        amount >= 1800 ||
        lowerSrc.includes('từ trường') ||
        lowerSrc.includes('nova') ||
        lowerSrc.includes('ion')
      ) {
        desiredCount = 3;
      } else if (
        amount >= 420 ||
        lowerSrc.includes('tên lửa') ||
        lowerSrc.includes('plasma')
      ) {
        desiredCount = 2;
      }

      // Leave at least half the drones on ring patrol when drone count is low (e.g. 4–5 drones)
      let activeTotal = 0;
      for (let i = 0; i < sdMax; i++) {
        if (shieldDrones[i].state === 'active') activeTotal++;
      }
      if (activeTotal > 0) {
        desiredCount = Math.min(desiredCount, Math.max(1, Math.min(3, Math.ceil(activeTotal * 0.5))));
      }

      // Count drones ALREADY defending this same bearing arc (dot >= 0.52) so we never stack all drones in one spot
      const coveringIndices: number[] = [];
      for (let i = 0; i < sdMax; i++) {
        const d = shieldDrones[i];
        if (d.state !== 'active' || d.interceptTimer <= 0) continue;
        if (d.interceptGoal.lengthSq() < 0.01) continue;
        _v1.copy(d.interceptGoal).normalize();
        if (_v1.dot(_v0) >= 0.52) {
          d.interceptTimer = Math.max(d.interceptTimer, 1.55);
          coveringIndices.push(i);
        }
      }

      const needed = desiredCount - coveringIndices.length;
      if (needed > 0) {
        // Build orthogonal tangent axis for non-crossing side-by-side fan wall
        _v2.crossVectors(_up, _v0);
        if (_v2.lengthSq() < 0.001) _v2.set(1, 0, 0);
        _v2.normalize();

        const minShieldClear = (config.upgrades.station_shield >= 4 ? 17.1 : 15.4) + 5.2;
        const interceptR = Math.max(24.4, minShieldClear + 1.8);

        // Gather nearest idle drones first (never steal drones guarding another direction!)
        const candidates: Array<{ idx: number; dot: number }> = [];
        for (let i = 0; i < sdMax; i++) {
          const d = shieldDrones[i];
          if (d.state !== 'active' || d.interceptTimer > 0) continue;
          _v1.copy(d.pos).sub(stationPos);
          if (_v1.lengthSq() < 0.01) continue;
          _v1.normalize();
          const dot = _v1.dot(_v0);
          if (dot > -0.15) candidates.push({ idx: i, dot });
        }
        candidates.sort((a, b) => b.dot - a.dot);

        // Merge newly picked drones with existing coverers and sort left-to-right so paths never cross
        const picked: number[] = [];
        for (let k = 0; k < Math.min(needed, candidates.length); k++) {
          picked.push(candidates[k].idx);
        }
        const group = [...coveringIndices, ...picked];
        group.sort((a, b) => {
          const sa = _v1.copy(shieldDrones[a].pos).sub(stationPos).dot(_v2);
          const sb = _v3.copy(shieldDrones[b].pos).sub(stationPos).dot(_v2);
          return sa - sb;
        });

        const totalInGroup = group.length;
        for (let r = 0; r < totalInGroup; r++) {
          const dIdx = group[r];
          const d = shieldDrones[dIdx];
          const lateralOff = (r - (totalInGroup - 1) * 0.5) * 4.4;
          d.interceptGoal
            .copy(_v0)
            .multiplyScalar(interceptR)
            .addScaledVector(_v2, lateralOff)
            .normalize()
            .multiplyScalar(interceptR);
          d.interceptTimer = 2.6;
        }
      }
    }

    const sector: 0 | 1 | 2 | 3 =
      Math.abs(_v0.z) >= Math.abs(_v0.x) ? (_v0.z <= 0 ? 0 : 2) : _v0.x >= 0 ? 1 : 3;
    sectorUnderFire[sector] = 2.6;

    // Post-jump stabilization dampens burst damage briefly so arriving next to fleets never insta-kills the station
    let remaining = jumpShieldStabilizeTimer > 0 ? amount * 0.35 : amount;
    const domeIsUp = config.toggles.stationShield && shieldHp > 0;

    // Layer 4: Free-flying Shield Drones
    if (config.toggles.shieldDrones && config.shieldDronesDeployed) {
      const sdMax = getEffectiveShieldDroneCount();
      const lowerSrc = sourceLabel.toLowerCase();

      // Special case: Magnetic Sphere Cannon strike!
      // All active flying shield drones form a planar wall, block 100% of this ONE blast, and ALL shatter together.
      if (lowerSrc.includes('từ trường')) {
        let activeBlocked = 0;
        const baseRebuild = THREE.MathUtils.clamp(
          12.0 - (config.upgrades.repair_drones - 1) * 1.0,
          8.0,
          12.0,
        );
        for (let i = 0; i < sdMax; i++) {
          const d = shieldDrones[i];
          if (d.state !== 'active') continue;
          activeBlocked++;
          d.hp = 0;
          d.state = 'rebuilding';
          d.rebuildTimer = THREE.MathUtils.clamp(
            baseRebuild - 0.8 + Math.random() * 1.6,
            8.0,
            12.0,
          );
          d.springVel.set(0, 0, 0);
          d.interceptOffset.set(0, 0, 0);
          d.interceptGoal.set(0, 0, 0);
          d.interceptTimer = 0;
          d.flashTimer = 0.42;
          d.rig.flashMat.uniforms.uImpact.value = 1.0;
          d.rig.flashMat.uniforms.uProgress.value = 0.0;
          d.rig.flashMesh.visible = true;
          d.rig.root.visible = false;
          bridge.emitCollisionBurst(d.pos, 0.45, 0.9, 1.0, 10, 4.2, 0.42);
          bridge.triggerExplosion(d.pos, 0.82, 0x38bdf8);
        }
        if (activeBlocked > 0) {
          const wallCenter = _v2
            .copy(stationPos)
            .addScaledVector(magWallActive ? magWallDir : _v0, (config.upgrades.station_shield >= 4 ? 17.1 : 15.4) + 7.2);
          bridge.triggerShockwave(wallCenter, 0x38bdf8, 28, 0.95);
          magWallActive = false;
          magWallHoldTimer = 0;
          magWallOrderLocked = false;
          magWallActiveCount = -1;
          pushLog(
            `Bức tường ${activeBlocked} khiên bay đã hấp thụ 55% đòn Pháo từ trường và bị phá hủy!`,
            'alert',
          );
          remaining *= 0.45;
        }
      }

      const tier = getShieldDroneTierForLevel(config.upgrades.shield_drones);
      const baseCone =
        tier === 'Advanced' ? 0.56 : tier === 'Mk.III' ? 0.64 : tier === 'Mk.II' ? 0.7 : 0.76;
      const coneDot = domeIsUp ? baseCone : Math.max(baseCone, 0.84);
      const baseAbsorb =
        tier === 'Advanced' ? 0.85 : tier === 'Mk.III' ? 0.78 : tier === 'Mk.II' ? 0.7 : 0.62;
      const absorbFrac = domeIsUp ? baseAbsorb : baseAbsorb * 0.42;
      let bestDrone: ShieldDroneState | null = null;
      let bestDot = coneDot;
      for (let i = 0; i < sdMax; i++) {
        const d = shieldDrones[i];
        if (d.state !== 'active') continue;
        _v1.copy(d.pos).sub(stationPos).normalize();
        const dot = _v1.dot(_v0);
        if (dot > bestDot) {
          bestDot = dot;
          bestDrone = d;
        }
      }
      if (bestDrone) {
        const absorbed = Math.min(remaining * absorbFrac, bestDrone.hp * 2.2 + 120);
        const droneDmgMult =
          tier === 'Advanced' ? 0.45 : tier === 'Mk.III' ? 0.55 : tier === 'Mk.II' ? 0.65 : 0.72;
        bestDrone.hp = Math.max(0, bestDrone.hp - absorbed * droneDmgMult);
        bestDrone.flashTimer = 0.42;
        bestDrone.rig.flashMat.uniforms.uImpact.value = 1.0;
        bestDrone.rig.flashMat.uniforms.uProgress.value = 0.0;
        bestDrone.rig.flashMesh.visible = true;
        remaining -= absorbed * (domeIsUp ? 0.9 : 0.78);
        bridge.emitCollisionBurst(bestDrone.pos, 0.35, 0.85, 1.0, 10, 3.0, 0.36);
        if (bestDrone.hp <= 0) {
          // Drone disappears completely on destruction and rebuilds fresh in orbit (never flies back to dock)
          bestDrone.hp = 0;
          bestDrone.state = 'rebuilding';
          bestDrone.rebuildTimer = THREE.MathUtils.clamp(
            12.0 - (config.upgrades.repair_drones - 1) * 1.0,
            8.0,
            12.0,
          );
          bestDrone.springVel.set(0, 0, 0);
          bestDrone.interceptOffset.set(0, 0, 0);
          bestDrone.interceptGoal.set(0, 0, 0);
          bestDrone.interceptTimer = 0;
          bestDrone.rig.root.visible = false;
          bridge.triggerExplosion(bestDrone.pos, 0.78, 0x38bdf8);
          pushLog(
            `Một drone khiên bị phá hủy — tái tạo mới sau ${bestDrone.rebuildTimer.toFixed(0)}s.`,
            'warn',
          );
        }
      }
    }

    // Layer 5: Reinforced Full-Station Fresnel Hex Shield Dome
    // If an enemy shot passes straight through a broken/eroded shield cell that hasn't regenerated,
    // allow reduced direct damage through to the physical hull armor and reactor core.
    let breachedGapDmg = 0;
    if (remaining > 0 && domeIsUp) {
      const hitCellHp = sampleShieldCellHealthAt(_v0);
      if (hitCellHp < 0.34) {
        const breachSeverity = THREE.MathUtils.clamp(1.0 - hitCellHp / 0.34, 0, 1);
        const breachPassFrac = THREE.MathUtils.lerp(0.18, 0.44, breachSeverity);
        breachedGapDmg = remaining * breachPassFrac;
        remaining -= breachedGapDmg;
        bridge.emitCollisionBurst(hitPos, 1.0, 0.62, 0.2, 8, 2.8, 0.32);
        if (breachLogCooldown <= 0) {
          breachLogCooldown = 4.5;
          pushLog(
            `Đòn đánh từ ${sourceLabel} lọt qua lỗ thủng khiên — gây sát thương nhẹ lên giáp & lõi trạm!`,
            'warn',
          );
        }
      }
    }

    if (remaining > 0 && domeIsUp) {
      const isPlayerAttack = attackerFleetId === '__player__';
      // Blocks 45% at Lv 1 up to 81% of fleet damage at Lv 5; player Ion/Magnetic hits punch harder (min 0.48)
      const baseMit = THREE.MathUtils.clamp(
        0.55 - (config.upgrades.station_shield - 1) * 0.09,
        0.19,
        0.55,
      );
      const outerMit = isPlayerAttack ? Math.max(0.48, baseMit) : baseMit;
      const effDmg = remaining * outerMit;
      const prevShield = shieldHp;
      shieldHp = Math.max(0, shieldHp - effDmg);
      remaining = Math.max(0, effDmg - prevShield);
      // Pause shield recharge long enough that continuous fire drains L5 cleanly, while a ~10s pause lets recovery kick in
      shieldRegenDelay = isPlayerAttack
        ? 4.8
        : Math.max(3.2, 4.8 - (config.upgrades.station_shield - 1) * 0.35);
      triggerShieldRipple(_v0);
      erodeShieldCellsAt(
        _v0,
        Math.min(200, 30 + effDmg * 0.15),
        effDmg >= 4200 ? 2 : 1,
      );
      if (prevShield / shieldMaxHp >= 0.35 && shieldHp / shieldMaxHp < 0.35) {
        pushLog('Vòm lá chắn giảm dưới 35% — ưu tiên phòng thủ vùng bị đánh.', 'warn');
      }
      if (shieldHp <= 0 && prevShield > 0) {
        bridge.triggerShockwave(stationPos, 0xfb7185, 22, 0.85);
        pushLog(`Vòm lá chắn toàn trạm bị xuyên thủng bởi ${sourceLabel}!`, 'alert');
      }
    }

    // Layer 6: Physical armor, 4 quadrant sectors, turrets, control & core (localized destruction)
    // Outer defenses absorb/reduce normal hits; breached shield gaps let reduced direct damage hit hull & core.
    if (remaining > 0 || breachedGapDmg > 0) {
      const aliveFortresses = fortressSystem.getAliveFortresses();
      let activeDronesCount = 0;
      if (config.toggles.shieldDrones && config.shieldDronesDeployed) {
        const sdMaxCheck = getEffectiveShieldDroneCount();
        for (let i = 0; i < sdMaxCheck; i++) {
          if (shieldDrones[i].state === 'active') activeDronesCount++;
        }
      }
      const hasOuterDefenses = aliveFortresses.length > 0 || activeDronesCount > 0 || (config.toggles.stationShield && shieldHp > 0);
      if (hasOuterDefenses && remaining > 0) {
        // Route heavy overflow damage to surviving outer defenses so sustained fire destroys them reliably,
        // while still letting unshielded hits bleed through into physical armor and core instead of keeping them locked at 100%.
        if (aliveFortresses.length > 0 && remaining > 0) {
          let bestF = aliveFortresses[0];
          let bestDSq = bestF.pos.distanceToSquared(hitPos);
          for (let fi = 1; fi < aliveFortresses.length; fi++) {
            const dSq = aliveFortresses[fi].pos.distanceToSquared(hitPos);
            if (dSq < bestDSq) {
              bestDSq = dSq;
              bestF = aliveFortresses[fi];
            }
          }
          fortressSystem.applyDamageToFortress(bestF.index, remaining * 0.75, bestF.pos, sourceLabel);
        }
        if (activeDronesCount > 0 && remaining > 0 && config.toggles.shieldDrones && config.shieldDronesDeployed) {
          const sdMaxChip = getEffectiveShieldDroneCount();
          for (let i = 0; i < sdMaxChip; i++) {
            const d = shieldDrones[i];
            if (d.state !== 'active') continue;
            d.hp -= remaining * 0.45;
            d.flashTimer = 0.32;
            d.rig.flashMat.uniforms.uImpact.value = 1.0;
            d.rig.flashMat.uniforms.uProgress.value = 0.0;
            d.rig.flashMesh.visible = true;
            if (d.hp <= 0) {
              d.hp = 0;
              d.state = 'rebuilding';
              d.rebuildTimer = THREE.MathUtils.clamp(
                14.0 - (config.upgrades.repair_drones - 1) * 1.0,
                9.0,
                14.0,
              );
              d.springVel.set(0, 0, 0);
              d.interceptOffset.set(0, 0, 0);
              d.interceptGoal.set(0, 0, 0);
              d.interceptTimer = 0;
              d.rig.root.visible = false;
              bridge.triggerExplosion(d.pos, 0.72, 0x38bdf8);
            }
            break;
          }
        }
        triggerShieldRipple(_v0);
        if (defenseBlockLogCooldown <= 0 && breachedGapDmg <= 0) {
          defenseBlockLogCooldown = 6.0;
          const parts: string[] = [];
          if (aliveFortresses.length > 0) parts.push(`${aliveFortresses.length} PĐB`);
          if (activeDronesCount > 0) parts.push(`${activeDronesCount} khiên bay`);
          if (config.toggles.stationShield && shieldHp > 0) parts.push('vòm lá chắn');
          pushLog(`Tuyến phòng thủ (${parts.join(' · ')}) đang giảm sát thương thân trạm (xuyên 28%).`, 'info');
        }
        const bleedMult = attackerFleetId === '__player__' ? 0.42 : 0.28;
        remaining *= bleedMult;
      }

      // Add direct breached-gap damage (already attenuated by breachPassFrac; still reduced by hull armor below)
      remaining += breachedGapDmg;

      const wasIsolated = sectorHp[sector] < 0.25;
      if (wasIsolated) remaining *= 0.8;
      const armorMit = Math.max(0.45, 1 - (config.upgrades.hull_armor - 1) * 0.08);
      const prevHullPct300 = getHullArmorPct300();
      const prevCorePct300 = getCorePct300();
      const hullDmgMult = getHullArmorDamageMult(prevHullPct300);
      const coreDmgMult = getHullArmorDamageMult(prevCorePct300);
      remaining *= armorMit;

      hullHp = Math.max(0, hullHp - remaining * 0.76 * hullDmgMult);
      const nextHullPct300 = getHullArmorPct300();
      if (prevHullPct300 > 200 && nextHullPct300 <= 200) {
        pushLog('Giáp vật lý giảm còn 200%/300% — sát thương nhận lên giáp giảm 10%!', 'warn');
      } else if (prevHullPct300 > 100 && nextHullPct300 <= 100) {
        pushLog('Giáp vật lý giảm còn 100%/300% — sát thương nhận lên giáp giảm 20%!', 'alert');
      }
      sectorHp[sector] = Math.max(0, sectorHp[sector] - (remaining * hullDmgMult) / Math.max(5500, hullMaxHp * 0.28));
      controlHp = Math.max(0, controlHp - remaining * 0.16 * hullDmgMult);
      hullRepairDelay = 6.5;

      if (!wasIsolated && sectorHp[sector] < 0.25) {
        pushLog(`Khu vực ${SECTOR_META[sector].label} hư hại nặng — giáp bộc lộ!`, 'warn');
      }

      // Localized explosion right at the impact point on the exposed hull
      if (localHitFxTimer <= 0 || remaining >= 180) {
        localHitFxTimer = 0.14;
        bridge.triggerExplosion(
          hitPos,
          remaining >= 220 ? 1.15 : 0.68,
          sectorHp[sector] < 0.3 ? 0xef4444 : 0xf97316,
        );
      }

      // Higher chance to shatter intact turrets located in the struck sector
      if (Math.random() < 0.42) {
        const cap = getActiveTurretCountForLevel(config.upgrades.turrets);
        for (let i = 0; i < model.turrets.length; i++) {
          if (model.turrets[i].unlockOrder < cap && model.turrets[i].sector === sector && turretStates[i].intact) {
            turretStates[i].hp -= remaining * 0.95;
            if (turretStates[i].hp <= 0) {
              turretStates[i].hp = 0;
              turretStates[i].intact = false;
              turretStates[i].rebuildTimer = Math.max(6.5, 14 - config.upgrades.repair_drones * 1.4);
              model.turrets[i].anchor.getWorldPosition(_v5);
              model.setTurretIntact(i, false, config.toggles.turrets[model.turrets[i].type]);
              bridge.triggerExplosion(_v5, 0.95, 0xf97316);
              pushLog(`Tháp pháo ${model.turrets[i].type} khu ${SECTOR_META[sector].label} phát nổ!`, 'warn');
            }
            break;
          }
        }
      }

      const coreShare = hullHp / hullMaxHp < 0.5 || sectorHp[sector] < 0.35 ? 0.52 : 0.28;
      coreHp = Math.max(0, coreHp - remaining * coreShare * coreDmgMult);
      const nextCorePct300 = getCorePct300();
      if (prevCorePct300 > 200 && nextCorePct300 <= 200) {
        pushLog('Lõi trạm giảm còn 200%/300% — sát thương nhận lên lõi giảm 10%!', 'warn');
      } else if (prevCorePct300 > 100 && nextCorePct300 <= 100) {
        pushLog('Lõi trạm giảm còn 100%/300% — sát thương nhận lên lõi giảm 20%!', 'alert');
      }

      bridge.emitCollisionBurst(hitPos, 1.0, 0.55, 0.2, 12, 3.6, 0.42);

      if (hullHp <= 0 || coreHp <= 0) {
        triggerStationDestroyed(sourceLabel);
      }
    }
  };

  // Update power allocation across 7 subsystems
  const updatePower = (dt: number, firingTurrets: number, thrustMag: number, sdActive: number, hangarActive: number) => {
    const u = config.upgrades;
    const modeMult =
      effectivePowerMode === 'full_combat'
        ? 1.24
        : effectivePowerMode === 'eco'
          ? 0.72
          : effectivePowerMode === 'emergency'
            ? 0.88
            : 1.0;
    const coreHealthFactor = 0.55 + 0.45 * (coreHp / Math.max(1, coreMaxHp));
    powerOutputMw = (360 + u.reactor_core * 145) * modeMult * coreHealthFactor;

    const demands: Record<StationSubsystemKey, number> = {
      shields: config.toggles.stationShield
        ? 68 + u.station_shield * 22 + (shieldHp < shieldMaxHp ? 58 : 0) + (effectivePowerMode === 'full_combat' ? 24 : effectivePowerMode === 'defense' ? 16 : 0)
        : 6,
      support: 32 + (config.toggles.autoRepair ? 28 + u.repair_drones * 8 : 0),
      turrets: 22 + firingTurrets * 14 + (effectivePowerMode === 'full_combat' ? 35 : 0),
      drones: config.toggles.shieldDrones && config.shieldDronesDeployed ? 18 + sdActive * 6.5 : 4,
      radar: config.toggles.radar ? 26 + u.radar * 10 + config.zoneRadii[config.zoneMode] * 0.22 : 4,
      hangar: config.toggles.hangar ? 18 + hangarActive * 5.2 : 4,
      engines: 14 + thrustMag * (46 + u.engines * 10),
    };

    if (effectivePowerMode === 'eco') {
      demands.radar *= 0.72;
      demands.drones *= 0.8;
      demands.hangar *= 0.75;
    }

    powerDemandMw =
      demands.shields +
      demands.support +
      demands.turrets +
      demands.drones +
      demands.radar +
      demands.hangar +
      demands.engines;

    const net = powerOutputMw - powerDemandMw;
    capacitorMwh = THREE.MathUtils.clamp(capacitorMwh + net * dt * 0.85, 0, capacitorMaxMwh);
    const prevBrownout = lowPowerBrownout;
    lowPowerBrownout = capacitorMwh < capacitorMaxMwh * 0.2;
    if (lowPowerBrownout && !prevBrownout) {
      pushLog('Tụ điện dưới 20% — tự động cắt tải phân hệ phụ bảo vệ lõi.', 'alert');
    }

    const order = SUBSYSTEM_ORDER[effectivePowerMode];
    let budget = lowPowerBrownout ? powerOutputMw : Math.max(powerOutputMw, powerDemandMw);
    subsystemTelemetry = order.map((key) => {
      const demand = demands[key];
      const alloc = Math.min(demand, Math.max(0, budget));
      budget -= alloc;
      const eff = demand > 0.01 ? THREE.MathUtils.clamp(alloc / demand, 0.2, 1.0) : 1.0;
      subEff[key] = lowPowerBrownout ? eff : effectivePowerMode === 'full_combat' ? 1.08 : 1.0;
      return {
        key,
        label: SUBSYSTEM_LABELS[key],
        demandMw: Math.round(demand),
        allocatedMw: Math.round(alloc),
        efficiency: Math.round(Math.min(1, eff) * 100),
      };
    });
  };

  // Pick best target ship according to targetPriority
  const scoreShipTarget = (
    s: StationFleetShipRef,
    dist: number,
  ): number => {
    switch (config.targetPriority) {
      case 'nearest':
        return -dist;
      case 'capital':
        return (s.isMothership ? 1000 : 0) + s.maxHp * 0.5 - dist * 2;
      case 'weakest':
        return -s.hp * 2 - dist;
      case 'missiles':
        return -dist * 1.2 + (s.isMothership ? 80 : 0);
      case 'threat':
      default:
        return (s.isMothership ? 450 : 0) + s.power * 3.2 - dist * 1.8;
    }
  };

  // Update 2-axis aiming & firing for all 22 turrets
  const updateTurrets = (
    dt: number,
    elapsed: number,
    isStationMode: boolean,
    ships: StationFleetShipRef[],
    missiles: StationMissileRef[],
    asteroids: StationAsteroidRef[],
    engageRange: number,
    allowAutoShipFire: boolean,
    allowAutoIntercept: boolean,
  ): number => {
    const activeCap = getActiveTurretCountForLevel(config.upgrades.turrets);
    const autoLv = config.upgrades.automation;
    const tLv = config.upgrades.turrets;
    const trackSpeed = (2.1 + autoLv * 0.72) * Math.min(1.15, subEff.turrets);
    const dmgScale = (1 + (tLv - 1) * 0.28) * (config.zoneMode === 'maximum' ? 1.2 : 1.0);
    const rofScale =
      (1 + (autoLv - 1) * 0.1 + (config.zoneMode === 'maximum' ? 0.18 : 0)) *
      Math.max(0.45, subEff.turrets);

    const playerTrigger =
      isStationMode && (manualBurstTimer > 0 || (spaceHeld && config.fireMode !== 'auto'));

    // Filter eligible ship targets (NEVER player or ally — bridge only returns fleet ships!)
    let focusTarget: StationFleetShipRef | null = null;
    let focusScore = -Infinity;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (!isShipTargetable(s)) continue;
      const d = s.pos.distanceTo(stationPos);
      if (d > engageRange) continue;
      const sc = scoreShipTarget(s, d);
      if (sc > focusScore) {
        focusScore = sc;
        focusTarget = s;
      }
    }

    let firingCount = 0;
    let beamCursor = 0;
    for (let b = 0; b < beamPool.length; b++) beamPool[b].mesh.visible = false;
    for (let mb = 0; mb < miniBeamPool.length; mb++) miniBeamPool[mb].mesh.visible = false;

    model.root.updateMatrixWorld();

    for (let i = 0; i < model.turrets.length; i++) {
      const rig = model.turrets[i];
      if (rig.unlockOrder >= activeCap) continue;
      const st = turretStates[i];

      if (!st.intact) continue;

      st.cooldown = Math.max(0, st.cooldown - dt * rofScale);
      st.recoil = Math.max(0, st.recoil - dt * 4.5);
      rig.recoilGroup.position.z = -st.recoil * 0.34;
      st.beamTimer = Math.max(0, st.beamTimer - dt);

      const enabled = config.toggles.turrets[rig.type];
      if (!enabled) continue;

      let chosenShip: StationFleetShipRef | null = null;
      let chosenMissile: StationMissileRef | null = null;
      let chosenAsteroid: StationAsteroidRef | null = null;
      let wantFire = false;
      let hasAim = false;

      if (rig.type === 'interceptor') {
        // Independent point-defense: missiles first, then very close asteroids
        const mRange = 46 + config.upgrades.radar * 7;
        let bestD = mRange;
        for (let m = 0; m < missiles.length; m++) {
          const d = missiles[m].pos.distanceTo(stationPos);
          if (d < bestD) {
            bestD = d;
            chosenMissile = missiles[m];
          }
        }
        if (chosenMissile) {
          st.targetPos.copy(chosenMissile.pos);
          hasAim = true;
          wantFire = allowAutoIntercept || playerTrigger;
        } else {
          let bestAstD = 32;
          for (let a = 0; a < asteroids.length; a++) {
            const d = asteroids[a].pos.distanceTo(stationPos);
            if (d < bestAstD) {
              bestAstD = d;
              chosenAsteroid = asteroids[a];
            }
          }
          if (chosenAsteroid) {
            st.targetPos.copy(chosenAsteroid.pos);
            hasAim = true;
            wantFire = allowAutoIntercept;
          }
        }
      } else if (
        (config.fireMode === 'manual' || (config.fireMode === 'hybrid' && playerTrigger)) &&
        isStationMode
      ) {
        st.targetPos.copy(manualAimWorld);
        hasAim = true;
        wantFire = playerTrigger;
      } else if (allowAutoShipFire && focusTarget) {
        if (rig.type === 'anti_ship') {
          // Coordinated focus-fire on shared primary target
          chosenShip = focusTarget;
        } else {
          // Spread or pick best matching target
          let bestSc = -Infinity;
          for (let si = 0; si < ships.length; si++) {
            const s = ships[si];
            if (!isShipTargetable(s)) continue;
            const d = s.pos.distanceTo(stationPos);
            if (d > engageRange) continue;
            let sc = scoreShipTarget(s, d);
            if (rig.type === 'heavy_plasma' && s.isMothership) sc += 320;
            if (rig.type === 'energy_pulse' && !s.isMothership) sc += 140;
            if (sc > bestSc) {
              bestSc = sc;
              chosenShip = s;
            }
          }
        }
        if (chosenShip) {
          // Subtle lead prediction
          st.targetPos.copy(chosenShip.pos).addScaledVector(chosenShip.vel, 0.22);
          hasAim = true;
          wantFire = true;
        }
      }

      if (!hasAim) {
        // Gentle idle scan sweep
        const idleYaw = Math.sin(elapsed * 0.45 + i * 1.1) * 0.9;
        rig.yawPivot.rotation.y = THREE.MathUtils.damp(rig.yawPivot.rotation.y, idleYaw, 2.0, dt);
        rig.pitchPivot.rotation.x = THREE.MathUtils.damp(rig.pitchPivot.rotation.x, -0.08, 2.0, dt);
        continue;
      }

      // Compute yaw/pitch in anchor's local frame
      _v0.copy(st.targetPos);
      rig.anchor.worldToLocal(_v0);
      _v0.y -= 0.98; // pivot height
      const horiz = Math.hypot(_v0.x, _v0.z);
      const goalYaw = Math.atan2(_v0.x, _v0.z);
      const goalPitch = THREE.MathUtils.clamp(-Math.atan2(_v0.y, Math.max(0.001, horiz)), -1.48, 1.48);

      let dyaw = goalYaw - rig.yawPivot.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      rig.yawPivot.rotation.y += dyaw * Math.min(1, dt * trackSpeed);
      rig.pitchPivot.rotation.x += (goalPitch - rig.pitchPivot.rotation.x) * Math.min(1, dt * trackSpeed);

      const aligned = Math.abs(dyaw) < 0.36 && Math.abs(goalPitch - rig.pitchPivot.rotation.x) < 0.36;
      if (!wantFire || !aligned) continue;

      firingCount++;
      // Compute world muzzle position
      _v1.copy(rig.muzzleLocal).applyMatrix4(rig.recoilGroup.matrixWorld);

      if (rig.type === 'beam_laser') {
        if (beamCursor < beamPool.length) {
          const bm = beamPool[beamCursor++];
          _v2.copy(st.targetPos).sub(_v1);
          const len = Math.max(0.5, _v2.length());
          _v2.divideScalar(len);
          bm.mesh.position.copy(_v1);
          _q0.setFromUnitVectors(_unitZ, _v2);
          bm.mesh.quaternion.copy(_q0);
          bm.mesh.scale.set(1.1 + (tLv - 1) * 0.16, 1.1 + (tLv - 1) * 0.16, len);
          bm.mat.uniforms.uTime.value = elapsed;
          (bm.mat.uniforms.uColor.value as THREE.Color).setHex(rig.accentHex);
          bm.mesh.visible = true;
        }
        if (st.cooldown <= 0) {
          st.cooldown = 0.16;
          if (chosenShip) {
            const killed = bridge.damageFleetShip(
              chosenShip.fleetId,
              chosenShip.shipIndex,
              310 * dmgScale,
              chosenShip.pos,
            );
            bridge.emitCollisionBurst(chosenShip.pos, 0.2, 0.9, 1.0, 4, 2.2, 0.26);
            if (killed) {
              chosenShip.hp = 0;
              kills++;
              killStats.turrets++;
              pushLog(`Beam Laser hạ gục tàu ${chosenShip.factionName}.`, 'success');
            }
          } else {
            damageNearestManualShip(st.targetPos, 310 * dmgScale, ships);
          }
        }
        continue;
      }

      if (st.cooldown > 0) continue;

      if (rig.type === 'interceptor') {
        st.cooldown = 0.15;
        st.recoil = 0.75;
        bridge.spawnLaserBolt(_v1, st.targetPos, rig.accentHex, 86, 0.72);
        if (chosenMissile) {
          bridge.interceptMissile(chosenMissile.poolIndex);
          intercepts++;
          pushLog('Đánh chặn thành công tên lửa đang lao tới.', 'success');
        } else if (chosenAsteroid) {
          bridge.destroyAsteroid(chosenAsteroid.index);
          intercepts++;
        }
      } else if (rig.type === 'energy_pulse') {
        st.cooldown = 0.18;
        st.recoil = 0.85;
        bridge.spawnLaserBolt(_v1, st.targetPos, rig.accentHex, 76, 1.02);
        if (chosenShip) {
          if (bridge.damageFleetShip(chosenShip.fleetId, chosenShip.shipIndex, 240 * dmgScale, chosenShip.pos)) {
            chosenShip.hp = 0;
            kills++;
            killStats.turrets++;
          }
        } else {
          damageNearestManualShip(st.targetPos, 240 * dmgScale, ships);
        }
      } else if (rig.type === 'anti_ship') {
        st.cooldown = 0.32;
        st.recoil = 1.05;
        bridge.spawnLaserBolt(_v1, st.targetPos, rig.accentHex, 72, 1.32);
        if (chosenShip) {
          if (bridge.damageFleetShip(chosenShip.fleetId, chosenShip.shipIndex, 520 * dmgScale, chosenShip.pos)) {
            chosenShip.hp = 0;
            kills++;
            killStats.turrets++;
            pushLog(`Hỏa lực tập trung diệt tàu ${chosenShip.factionName}.`, 'success');
          }
        } else {
          damageNearestManualShip(st.targetPos, 520 * dmgScale, ships);
        }
      } else if (rig.type === 'heavy_plasma') {
        st.cooldown = 0.72;
        st.recoil = 1.35;
        const orb = plasmaPool[plasmaCursor];
        plasmaCursor = (plasmaCursor + 1) % MAX_PLASMA_BOLTS;
        orb.active = true;
        orb.age = 0;
        orb.pos.copy(_v1);
        orb.targetPos.copy(st.targetPos);
        _v2.copy(st.targetPos).sub(_v1);
        const dist = Math.max(1, _v2.length());
        const speed = 48;
        orb.maxAge = THREE.MathUtils.clamp(dist / speed + 0.12, 0.25, 3.2);
        orb.vel.copy(_v2).divideScalar(dist).multiplyScalar(speed);
        orb.damage = 980 * dmgScale;
        orb.mesh.position.copy(orb.pos);
        orb.mesh.scale.setScalar(1.0 + (tLv - 1) * 0.14);
        orb.mesh.visible = true;
      }
    }

    // 4 Independent hull-mounted mini laser guns: each strictly picks its own distinct target ship
    const claimedMiniTargets = new Set<string>();
    for (let ml = 0; ml < model.miniLasers.length; ml++) {
      const mRig = model.miniLasers[ml];
      const mBeam = miniBeamPool[ml];
      if (!mBeam) continue;
      miniLaserCooldowns[ml] = Math.max(0, miniLaserCooldowns[ml] - dt * rofScale);

      let targetShip: StationFleetShipRef | null = null;
      if (allowAutoShipFire && !destroyed && !rebuilding) {
        let bestDistSq = engageRange * engageRange;
        for (let si = 0; si < ships.length; si++) {
          const s = ships[si];
          if (!isShipTargetable(s)) continue;
          const key = `${s.fleetId}:${s.shipIndex}`;
          if (claimedMiniTargets.has(key)) continue;
          const dSq = s.pos.distanceToSquared(stationPos);
          if (dSq <= bestDistSq) {
            bestDistSq = dSq;
            targetShip = s;
          }
        }
      }

      if (!targetShip) {
        const idleYaw = Math.sin(elapsed * 0.65 + ml * 1.57) * 0.75;
        mRig.yawPivot.rotation.y = THREE.MathUtils.damp(mRig.yawPivot.rotation.y, idleYaw, 2.2, dt);
        mRig.pitchPivot.rotation.x = THREE.MathUtils.damp(mRig.pitchPivot.rotation.x, -0.05, 2.2, dt);
        continue;
      }

      claimedMiniTargets.add(`${targetShip.fleetId}:${targetShip.shipIndex}`);
      _v0.copy(targetShip.pos);
      mRig.anchor.worldToLocal(_v0);
      _v0.y -= 0.52;
      const mHoriz = Math.hypot(_v0.x, _v0.z);
      const mGoalYaw = Math.atan2(_v0.x, _v0.z);
      const mGoalPitch = THREE.MathUtils.clamp(-Math.atan2(_v0.y, Math.max(0.001, mHoriz)), -1.48, 1.48);
      let mDyaw = mGoalYaw - mRig.yawPivot.rotation.y;
      while (mDyaw > Math.PI) mDyaw -= Math.PI * 2;
      while (mDyaw < -Math.PI) mDyaw += Math.PI * 2;
      mRig.yawPivot.rotation.y += mDyaw * Math.min(1, dt * (trackSpeed * 1.25));
      mRig.pitchPivot.rotation.x += (mGoalPitch - mRig.pitchPivot.rotation.x) * Math.min(1, dt * (trackSpeed * 1.25));

      const mAligned = Math.abs(mDyaw) < 0.42 && Math.abs(mGoalPitch - mRig.pitchPivot.rotation.x) < 0.42;
      if (!mAligned) continue;

      firingCount++;
      mRig.anchor.updateMatrixWorld(true);
      _v1.copy(mRig.muzzleLocal).applyMatrix4(mRig.barrelGroup.matrixWorld);
      _v2.copy(targetShip.pos).sub(_v1);
      const len = Math.max(0.4, _v2.length());
      _v2.divideScalar(len);
      mBeam.mesh.position.copy(_v1);
      _q0.setFromUnitVectors(_unitZ, _v2);
      mBeam.mesh.quaternion.copy(_q0);
      mBeam.mesh.scale.set(0.78, 0.78, len);
      mBeam.mat.uniforms.uTime.value = elapsed + ml * 0.6;
      (mBeam.mat.uniforms.uColor.value as THREE.Color).setHex(mRig.accentHex);
      mBeam.mesh.visible = true;

      if (miniLaserCooldowns[ml] <= 0) {
        miniLaserCooldowns[ml] = 0.18;
        const mKilled = bridge.damageFleetShip(
          targetShip.fleetId,
          targetShip.shipIndex,
          165 * dmgScale,
          targetShip.pos,
        );
        bridge.emitCollisionBurst(targetShip.pos, 0.25, 0.92, 1.0, 3, 1.8, 0.22);
        if (mKilled) {
          targetShip.hp = 0;
          kills++;
          killStats.miniLasers++;
          pushLog(`Súng laser phụ #${ml + 1} hạ gục tàu ${targetShip.factionName}.`, 'success');
        }
      }
    }

    return firingCount;
  };

  const damageNearestManualShip = (
    aimPt: THREE.Vector3,
    damage: number,
    ships: StationFleetShipRef[],
  ) => {
    let best: StationFleetShipRef | null = null;
    let bestD = 9.5;
    for (let i = 0; i < ships.length; i++) {
      const d = ships[i].pos.distanceTo(aimPt);
      if (d < bestD + ships[i].radius) {
        bestD = d;
        best = ships[i];
      }
    }
    if (best) {
      if (bridge.damageFleetShip(best.fleetId, best.shipIndex, damage, best.pos)) {
        best.hp = 0;
        kills++;
        killStats.turrets++;
      }
    }
  };

  // Update Heavy Plasma Cannon orbs (splash damage on detonation)
  const updatePlasmaOrbs = (dt: number, elapsed: number, ships: StationFleetShipRef[]) => {
    plasmaMat.uniforms.uTime.value = elapsed;
    plasmaHaloMat.uniforms.uTime.value = elapsed;
    for (let i = 0; i < plasmaPool.length; i++) {
      const b = plasmaPool[i];
      if (!b.active) continue;
      b.age += dt;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);

      let detonate = b.age >= b.maxAge || b.pos.distanceToSquared(b.targetPos) < 2.8;
      if (!detonate) {
        for (let s = 0; s < ships.length; s++) {
          const r = ships[s].radius + 0.9;
          if (ships[s].pos.distanceToSquared(b.pos) <= r * r) {
            detonate = true;
            break;
          }
        }
      }
      if (detonate) {
        b.active = false;
        b.mesh.visible = false;
        bridge.emitCollisionBurst(b.pos, 1.0, 0.58, 0.16, 22, 4.8, 0.42);
        bridge.emitCollisionBurst(b.pos, 1.0, 0.88, 0.56, 12, 3.2, 0.34);
        bridge.triggerExplosion(b.pos, 1.12, 0xf97316);
        bridge.triggerShockwave(b.pos, 0xffb454, 6.4, 0.54);
        const splashR = 8.5;
        for (let s = ships.length - 1; s >= 0; s--) {
          const sh = ships[s];
          if (sh.fleetId === '__player__' && config.playerRelation !== 'enemy') continue;
          const d = sh.pos.distanceTo(b.pos);
          if (d <= splashR + sh.radius && sh.hp > 0) {
            const falloff = 1 - Math.min(0.6, (d / (splashR + sh.radius)) * 0.6);
            if (bridge.damageFleetShip(sh.fleetId, sh.shipIndex, b.damage * falloff, sh.pos)) {
              sh.hp = 0;
              kills++;
              killStats.turrets++;
            }
          }
        }
      }
    }
  };

  // Update Free-Flying 3D Shield Drones + Mk.III/Advanced energy links + dock maintenance
  const updateShieldDrones = (
    dt: number,
    elapsed: number,
    weldCursorRef: { v: number },
  ): number => {
    const lv = config.upgrades.shield_drones;
    const tier = getShieldDroneTierForLevel(lv);
    const maxCount = getEffectiveShieldDroneCount();
    const wantDeployed = config.toggles.shieldDrones && config.shieldDronesDeployed && !rebuilding;

    // Count currently active for smooth rebalancing on loss
    let activeIndicesCount = 0;
    for (let i = 0; i < maxCount; i++) {
      if (shieldDrones[i].state === 'active') activeIndicesCount++;
    }

    // Poll incoming Magnetic Sphere Cannon threat to rally ALL active shield drones into a flat planar barrier
    const incomingMag = wantDeployed ? bridge.getIncomingMagThreat?.() ?? null : null;
    if (incomingMag) {
      if (!magWallActive) {
        pushLog('Phát hiện Pháo từ trường! Toàn bộ khiên bay đang xếp mặt phẳng chặn đòn!', 'alert');
      }
      magWallActive = true;
      magWallHoldTimer = 0.85;
      magWallDir.copy(incomingMag.threatOrigin).sub(stationPos);
      if (magWallDir.lengthSq() < 0.001) magWallDir.set(0, 0, 1);
      magWallDir.normalize();
    } else if (magWallHoldTimer > 0) {
      magWallHoldTimer = Math.max(0, magWallHoldTimer - dt);
      if (magWallHoldTimer <= 0) {
        magWallActive = false;
        magWallOrderLocked = false;
        magWallActiveCount = -1;
      }
    }

    const activeDomeR =
      config.toggles.stationShield && shieldHp > 0
        ? config.upgrades.station_shield >= 4
          ? 17.1
          : 15.4
        : 12.8;
    const wallMinClearR = activeDomeR + 4.4;

    // Precompute flat evenly spaced wall plane positions for all active drones when blocking Magnetic Sphere Cannon.
    // Lock the drone-to-slot assignment once per threat wave so drones NEVER swap slots, cross paths, or jitter.
    if (magWallActive) {
      magWallRight.crossVectors(_up, magWallDir);
      if (magWallRight.lengthSq() < 0.001) magWallRight.set(1, 0, 0);
      magWallRight.normalize();
      magWallUp.crossVectors(magWallDir, magWallRight).normalize();

      if (!magWallOrderLocked || magWallActiveCount !== activeIndicesCount) {
        magWallOrder.length = 0;
        for (let i = 0; i < maxCount; i++) {
          if (shieldDrones[i].state === 'active') magWallOrder.push(i);
        }
        // First sort top-to-bottom by vertical projection into rows, then left-to-right within each row
        const nInit = magWallOrder.length;
        const colsInit = Math.max(2, Math.ceil(Math.sqrt(nInit * 1.35)));
        magWallOrder.sort((a, b) => {
          const ya = _v1.copy(shieldDrones[a].pos).sub(stationPos).dot(magWallUp);
          const yb = _v3.copy(shieldDrones[b].pos).sub(stationPos).dot(magWallUp);
          return yb - ya;
        });
        for (let start = 0; start < nInit; start += colsInit) {
          const end = Math.min(nInit, start + colsInit);
          const slice = magWallOrder.slice(start, end);
          slice.sort((a, b) => {
            const xa = _v1.copy(shieldDrones[a].pos).sub(stationPos).dot(magWallRight);
            const xb = _v3.copy(shieldDrones[b].pos).sub(stationPos).dot(magWallRight);
            return xa - xb;
          });
          for (let k = 0; k < slice.length; k++) {
            magWallOrder[start + k] = slice[k];
          }
        }
        magWallOrderLocked = true;
        magWallActiveCount = activeIndicesCount;
      }

      const n = magWallOrder.length;
      const isWinged = tier === 'Mk.II' || tier === 'Mk.III' || tier === 'Advanced';
      const cols = n <= 3 ? Math.max(1, n) : Math.max(2, Math.ceil(Math.sqrt(n * 1.35)));
      const rows = Math.max(1, Math.ceil(n / cols));
      // Panel geometry is 3.0x2.75 core; Mk.II+ wings reach ±2.68 (5.36 total width); Advanced scales up to 1.24x.
      // Space centers generously wider than the full wingspan so panels never overlap or clip.
      const colSpacing = isWinged ? (tier === 'Advanced' ? 7.4 : 6.8) : 5.4;
      const rowSpacing = tier === 'Advanced' ? 5.6 : 4.9;
      const wallDist = wallMinClearR + 5.2;

      for (let idx = 0; idx < n; idx++) {
        const dIdx = magWallOrder[idx];
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const rowCols = r === rows - 1 ? n - r * cols : cols;
        const xOff = (c - (rowCols - 1) * 0.5) * colSpacing;
        const yOff = ((rows - 1) * 0.5 - r) * rowSpacing;
        magWallSlotPos[dIdx]
          .copy(magWallDir)
          .multiplyScalar(wallDist)
          .addScaledVector(magWallRight, xOff)
          .addScaledVector(magWallUp, yOff);
      }
    }

    let slotIdx = 0;
    let activeCount = 0;

    for (let i = 0; i < shieldDrones.length; i++) {
      const d = shieldDrones[i];
      if (i >= maxCount) {
        d.state = 'inactive';
        d.rig.root.visible = false;
        continue;
      }

      const computeSlotOffset = (slotI: number) => {
        const speedMul = (0.24 + (lv - 1) * 0.03) * Math.max(0.5, subEff.drones);
        const total = Math.max(1, maxCount);
        const frac = slotI / total;
        let angle = frac * Math.PI * 2 + elapsed * speedMul;
        let rx = wallMinClearR + 2.6;
        let rz = wallMinClearR + 2.6;
        let ry = 0.0;

        if (config.shieldFormation === 'scan_perimeter') {
          // Wide perimeter patrol around the station's active scan/radar zone (drone count scales with station level)
          const scanR = Math.max(wallMinClearR + 16, lastEffectiveRadar * 0.92);
          angle = frac * Math.PI * 2 + elapsed * speedMul * 0.55;
          rx = scanR;
          rz = scanR;
          ry = Math.sin(angle * 2 + elapsed * 0.45) * 4.5;
        } else if (config.shieldFormation === 'multilayer') {
          // Distinct 3-tier stacked rings with upper, middle, and lower columns STRICTLY aligned vertically
          const tierIdx = slotI % 3; // 0 = upper, 1 = wide middle, 2 = lower
          const idxInTier = Math.floor(slotI / 3);
          const columnCount = Math.max(1, Math.ceil(total / 3));
          const tierFrac = idxInTier / columnCount;
          const sharedSpin = elapsed * speedMul * 0.88;
          angle = tierFrac * Math.PI * 2 + sharedSpin;
          if (tierIdx === 0) {
            rx = wallMinClearR + 1.8;
            rz = wallMinClearR + 1.8;
            ry = 8.8;
          } else if (tierIdx === 1) {
            rx = wallMinClearR + 9.2;
            rz = wallMinClearR + 9.2;
            ry = 0.0;
          } else {
            rx = wallMinClearR + 1.8;
            rz = wallMinClearR + 1.8;
            ry = -8.8;
          }
        }
        d.localOffset.set(Math.cos(angle) * rx, ry, Math.sin(angle) * rz);
      };

      if (d.state === 'inactive') {
        model.applyShieldDroneTier(d.rig, tier);
        computeSlotOffset(i);
        d.pos.copy(stationPos).add(d.localOffset);
        d.vel.set(0, 0, 0);
        d.springVel.set(0, 0, 0);
        d.hp = d.maxHp;
        d.state = wantDeployed ? 'active' : 'repairing';
        d.rig.root.visible = true;
      }

      if (d.flashTimer > 0) {
        d.flashTimer = Math.max(0, d.flashTimer - dt);
        const norm = d.flashTimer / 0.42;
        d.rig.flashMat.uniforms.uTime.value = elapsed;
        d.rig.flashMat.uniforms.uImpact.value = norm;
        d.rig.flashMat.uniforms.uProgress.value = 1.0 - norm;
        if (d.flashTimer <= 0) {
          d.rig.flashMat.uniforms.uImpact.value = 0.0;
          d.rig.flashMesh.visible = false;
        }
      }

      if (d.state === 'rebuilding') {
        d.rebuildTimer -= dt;
        d.rig.root.visible = false;
        if (d.rebuildTimer <= 0) {
          // Materialize brand-new shield drone straight into its outer orbit slot (no dock exit animation)
          computeSlotOffset(i);
          d.hp = d.maxHp;
          d.pos.copy(stationPos).add(d.localOffset);
          d.vel.set(0, 0, 0);
          d.springVel.set(0, 0, 0);
          d.interceptOffset.set(0, 0, 0);
          d.interceptGoal.set(0, 0, 0);
          d.interceptTimer = 0;
          d.flashTimer = 0.42;
          d.rig.flashMat.uniforms.uImpact.value = 1.0;
          d.rig.flashMat.uniforms.uProgress.value = 0.0;
          d.rig.flashMesh.visible = true;
          d.state = wantDeployed ? 'active' : 'repairing';
          d.rig.root.visible = true;
          if (wantDeployed) magWallOrderLocked = false;
          bridge.emitCollisionBurst(d.pos, 0.25, 0.88, 1.0, 12, 2.6, 0.34);
          pushLog('Đã tái tạo xong một khiên bay mới trên quỹ đạo.', 'success');
        }
        continue;
      }

      const dockWorld = _v4.copy(stationPos).add(model.shieldDockLocals[d.dockIndex]);

      if (d.state === 'active' && !wantDeployed) {
        d.state = 'returning';
      }

      if (d.state === 'returning') {
        d.rig.root.visible = true;
        d.rig.thrusterMat.color.setHex(0x34d399);
        _v0.copy(dockWorld).sub(d.pos);
        const dist = _v0.length();
        if (dist < 1.35) {
          d.state = 'repairing';
          d.vel.set(0, 0, 0);
        } else {
          _v0.divideScalar(dist);
          d.vel.lerp(_v1.copy(_v0).multiplyScalar(15.5), Math.min(1, dt * 4.5));
          d.pos.addScaledVector(d.vel, dt);
          d.rig.root.position.copy(d.pos);
          d.rig.root.lookAt(dockWorld);
        }
        continue;
      }

      if (d.state === 'repairing') {
        d.rig.root.visible = true;
        d.pos.lerp(dockWorld, Math.min(1, dt * 6));
        d.rig.root.position.copy(d.pos);
        d.rig.thrusterMat.color.setHex(0x10b981);
        const healRate = d.maxHp * (0.2 + config.upgrades.repair_drones * 0.06);
        d.hp = Math.min(d.maxHp, d.hp + healRate * dt);
        if (d.hp < d.maxHp && weldCursorRef.v < MAX_REPAIR_BEAMS) {
          const wi = weldCursorRef.v++ * 6;
          weldPositions[wi] = stationPos.x;
          weldPositions[wi + 1] = stationPos.y - 4.0;
          weldPositions[wi + 2] = stationPos.z;
          weldPositions[wi + 3] = d.pos.x;
          weldPositions[wi + 4] = d.pos.y;
          weldPositions[wi + 5] = d.pos.z;
        }
        if (wantDeployed && d.hp >= d.maxHp * 0.99) {
          d.state = 'active';
          d.rig.thrusterMat.color.setHex(0x38bdf8);
        }
        continue;
      }

      // Active drone: FIXED stable angular slot (i / maxCount) so dying drones NEVER cause neighbors to teleport!
      d.rig.root.visible = true;
      d.rig.thrusterMat.color.setHex(
        magWallActive ? 0xf472b6 : d.interceptTimer > 0 ? 0xf59e0b : 0x38bdf8,
      );
      slotIdx++;
      activeCount++;
      computeSlotOffset(i);

      const minClearR = wallMinClearR;

      // Priority:
      // 1) If Magnetic Sphere Cannon is charging/flying at the station -> ALL active drones form flat planar shield wall!
      // 2) Else if assigned to 1–3 local intercept -> hold fanned side-by-side intercept wall
      // 3) Else -> hold fixed geometric patrol formation
      if (magWallActive && magWallOrderLocked && magWallOrder.indexOf(i) !== -1) {
        _v5.copy(magWallSlotPos[i]);
      } else if (d.interceptTimer > 0) {
        d.interceptTimer = Math.max(0, d.interceptTimer - dt);
        _v5.copy(d.interceptGoal);
        if (d.interceptTimer <= 0) d.interceptGoal.set(0, 0, 0);
      } else {
        d.interceptGoal.set(0, 0, 0);
        _v5.copy(d.localOffset);
      }

      // Compute desired spherical direction & radius (strictly outside station shield dome)
      const targetR = Math.max(_v5.length(), minClearR + 0.6);
      if (_v5.lengthSq() > 0.0001) _v5.normalize();
      else _v5.set(1, 0, 0);

      // Current spherical direction & radius around stationPos (zero chord-cutting, zero teleporting!)
      _v2.copy(d.pos).sub(stationPos);
      let curR = _v2.length();
      if (curR < 0.01) {
        _v2.copy(_v5);
        curR = targetR;
      } else {
        _v2.divideScalar(curR);
      }

      // Smooth constant-cap angular rotation along the outer spherical shell (rally smoothly for Mag wall without overshoot/jitter)
      const dotAng = THREE.MathUtils.clamp(_v2.dot(_v5), -1, 1);
      const angDiff = Math.acos(dotAng);
      const maxAngSpeed = magWallActive ? 3.8 : d.interceptTimer > 0 ? 2.15 : 2.35;
      if (angDiff > 0.0015) {
        const dampedGain = 1 - Math.exp(-dt * (magWallActive ? 5.2 : d.interceptTimer > 0 ? 3.2 : 3.4));
        const step = Math.min(angDiff, maxAngSpeed * dt + angDiff * dampedGain * 0.35);
        _q0.setFromUnitVectors(_v2, _v5);
        _q1.identity().slerp(_q0, Math.min(1, step / angDiff));
        _v2.applyQuaternion(_q1).normalize();
      } else {
        _v2.copy(_v5);
      }

      curR += (targetR - curR) * (1 - Math.exp(-dt * (magWallActive ? 5.8 : 5.2)));
      if (curR < minClearR) curR = minClearR;

      d.pos.copy(stationPos).addScaledVector(_v2, curR);
      d.springVel.set(0, 0, 0);
      d.vel.copy(stationVel);
      d.rig.root.position.copy(d.pos);

      // Aim +Z shield face straight toward incoming Magnetic Sphere Cannon while in flat wall mode, else outward radially
      const faceDir = magWallActive ? magWallDir : _v2;
      _v3.copy(d.pos).add(faceDir);
      _v6.set(Math.abs(faceDir.y) > 0.94 ? 1 : 0, Math.abs(faceDir.y) > 0.94 ? 0 : 1, 0);
      _m0.lookAt(_v3, d.pos, _v6);
      _q1.setFromRotationMatrix(_m0);
      d.rig.root.quaternion.slerp(_q1, 1 - Math.exp(-dt * (magWallActive ? 12.0 : 9.0)));

      // Slow passive shield recharge when active
      if (d.hp < d.maxHp) {
        d.hp = Math.min(d.maxHp, d.hp + d.maxHp * 0.025 * dt);
      }
    }

    // Build continuous seamless energy links between active drones
    let segCount = 0;
    const emitLink = (a: ShieldDroneState, b: ShieldDroneState) => {
      if (segCount >= MAX_DRONE_LINKS) return;
      const idx = segCount++ * 6;
      linkPositions[idx] = a.pos.x;
      linkPositions[idx + 1] = a.pos.y;
      linkPositions[idx + 2] = a.pos.z;
      linkPositions[idx + 3] = b.pos.x;
      linkPositions[idx + 4] = b.pos.y;
      linkPositions[idx + 5] = b.pos.z;
    };
    if (wantDeployed && !magWallActive) {
      if (config.shieldFormation === 'multilayer') {
        // Connect each of the 3 tiers into a continuous closed ring sorted by azimuth (zero gaps),
        // then stitch upper & lower tiers smoothly to their nearest middle-tier anchor drone.
        const tiers: ShieldDroneState[][] = [[], [], []];
        for (let i = 0; i < maxCount; i++) {
          const d = shieldDrones[i];
          if (d.state !== 'active') continue;
          tiers[i % 3].push(d);
        }
        const sortRingByAngle = (arr: ShieldDroneState[]) => {
          arr.sort((a, b) => {
            const angA = Math.atan2(a.pos.z - stationPos.z, a.pos.x - stationPos.x);
            const angB = Math.atan2(b.pos.z - stationPos.z, b.pos.x - stationPos.x);
            return angA - angB;
          });
        };
        for (let t = 0; t < 3; t++) {
          const ring = tiers[t];
          if (ring.length >= 2) {
            sortRingByAngle(ring);
            for (let k = 0; k < ring.length; k++) {
              emitLink(ring[k], ring[(k + 1) % ring.length]);
            }
          }
        }
        const midRing = tiers[1];
        if (midRing.length > 0) {
          for (const outerTier of [tiers[0], tiers[2]]) {
            for (let k = 0; k < outerTier.length; k++) {
              const src = outerTier[k];
              let best = midRing[0];
              let bestDSq = src.pos.distanceToSquared(best.pos);
              for (let m = 1; m < midRing.length; m++) {
                const dSq = src.pos.distanceToSquared(midRing[m].pos);
                if (dSq < bestDSq) {
                  bestDSq = dSq;
                  best = midRing[m];
                }
              }
              emitLink(src, best);
            }
          }
        }
      } else if (
        config.shieldFormation !== 'scan_perimeter' &&
        (tier === 'Mk.III' || tier === 'Advanced')
      ) {
        // Sequential closed-loop perimeter ring sorted by angle (no patchy gaps)
        const ring: ShieldDroneState[] = [];
        for (let i = 0; i < maxCount; i++) {
          if (shieldDrones[i].state === 'active') ring.push(shieldDrones[i]);
        }
        if (ring.length >= 2) {
          ring.sort((a, b) => {
            const angA = Math.atan2(a.pos.z - stationPos.z, a.pos.x - stationPos.x);
            const angB = Math.atan2(b.pos.z - stationPos.z, b.pos.x - stationPos.x);
            return angA - angB;
          });
          for (let k = 0; k < ring.length; k++) {
            emitLink(ring[k], ring[(k + 1) % ring.length]);
          }
        }
      }
    }
    lastDroneLinks = segCount;
    linkGeo.setDrawRange(0, segCount * 2);
    linkAttr.needsUpdate = true;
    linkMat.opacity =
      config.shieldFormation === 'scan_perimeter'
        ? 0
        : config.shieldFormation === 'multilayer'
          ? 0.72
          : tier === 'Advanced'
            ? 0.68
            : 0.46;

    return activeCount;
  };

  // Update 6 Hangar Defense Craft classes
  const updateHangarCraft = (
    dt: number,
    elapsed: number,
    ships: StationFleetShipRef[],
    weldCursorRef: { v: number },
  ): { activeTotal: number; reconActive: number; repairActive: number } => {
    const maxByType = getHangarMaxByType(config.upgrades.hangar, config.upgrades.repair_drones);
    const activeByType: Record<StationHangarCraftType, number> = {
      interceptor: 0,
      patrol: 0,
      escort: 0,
      combat_drone: 0,
      repair_drone: 0,
      recon: 0,
    };

    for (let i = 0; i < hangarCrafts.length; i++) {
      const c = hangarCrafts[i];
      if (c.state === 'launching' || c.state === 'active') activeByType[c.type]++;
    }

    let activeTotal = 0;
    let reconActive = 0;
    let repairActive = 0;

    for (let i = 0; i < hangarCrafts.length; i++) {
      const c = hangarCrafts[i];
      const grp = config.hangarGroups[c.type];
      const cap = maxByType[c.type];
      const desired =
        !config.toggles.hangar || rebuilding || grp.order === 'recall'
          ? 0
          : config.zoneMode === 'maximum'
            ? cap
            : Math.min(cap, grp.desiredCount);

      const baySpawn = _v5.copy(stationPos).add(model.hangarSpawns[c.bayIndex]);
      const bayFwd = model.hangarForwards[c.bayIndex];

      if (c.state === 'docked') {
        if (activeByType[c.type] < desired) {
          activeByType[c.type]++;
          c.state = 'launching';
          c.launchTimer = 0.9;
          c.pos.copy(baySpawn);
          c.vel.copy(bayFwd).multiplyScalar(14);
          c.rig.root.position.copy(c.pos);
          c.rig.root.visible = true;
        }
        continue;
      }

      if ((c.state === 'active' || c.state === 'launching') && activeByType[c.type] > desired) {
        activeByType[c.type]--;
        c.state = 'returning';
      }

      if (c.state === 'launching') {
        c.launchTimer -= dt;
        c.pos.addScaledVector(c.vel, dt);
        c.rig.root.position.copy(c.pos);
        _v0.copy(c.pos).add(c.vel);
        c.rig.root.lookAt(_v0);
        if (c.launchTimer <= 0) c.state = 'active';
        activeTotal++;
        continue;
      }

      if (c.state === 'returning') {
        _v0.copy(baySpawn).sub(c.pos);
        const dist = _v0.length();
        if (dist < 1.8) {
          c.state = 'docked';
          c.hp = c.maxHp;
          c.alive = true;
          c.respawnTimer = 0;
          c.rig.root.visible = false;
        } else {
          _v0.divideScalar(dist);
          c.vel.lerp(_v1.copy(_v0).multiplyScalar(18), Math.min(1, dt * 4));
          c.pos.addScaledVector(c.vel, dt);
          c.rig.root.position.copy(c.pos);
          c.rig.root.lookAt(baySpawn);
          activeTotal++;
        }
        continue;
      }

      // Active craft AI
      activeTotal++;
      c.fireCooldown = Math.max(0, c.fireCooldown - dt);

      if (c.type === 'recon') {
        reconActive++;
        const r = 64 + (config.upgrades.radar - 1) * 7;
        const a = elapsed * 0.22 + c.orbitPhase;
        _v0.set(
          stationPos.x + Math.cos(a) * r,
          stationPos.y + Math.sin(elapsed * 0.35 + c.orbitPhase) * 9,
          stationPos.z + Math.sin(a) * r,
        );
        steerCraft(c, _v0, 18, dt);
        continue;
      }

      if (c.type === 'repair_drone') {
        repairActive++;
        // Pick damaged turret or sector to weld
        let weldTargetFound = false;
        for (let ti = 0; ti < turretStates.length; ti++) {
          if (!turretStates[ti].intact || turretStates[ti].hp < turretStates[ti].maxHp * 0.95) {
            _v6.copy(stationPos).add(model.turrets[ti].basePos);
            weldTargetFound = true;
            break;
          }
        }
        if (!weldTargetFound && (hullHp < hullMaxHp || coreHp < coreMaxHp || controlHp < controlMaxHp)) {
          const sa = elapsed * 0.5 + c.orbitPhase;
          _v6.set(stationPos.x + Math.cos(sa) * 10.5, stationPos.y + 1.2, stationPos.z + Math.sin(sa) * 10.5);
          weldTargetFound = true;
        }
        const a = elapsed * 0.48 + c.orbitPhase;
        if (weldTargetFound) {
          _v0.set(_v6.x + Math.cos(a) * 4.2, _v6.y + 2.4, _v6.z + Math.sin(a) * 4.2);
          steerCraft(c, _v0, 13, dt);
          if (c.pos.distanceTo(_v6) < 8.5 && weldCursorRef.v < MAX_REPAIR_BEAMS) {
            const wi = weldCursorRef.v++ * 6;
            weldPositions[wi] = c.pos.x;
            weldPositions[wi + 1] = c.pos.y;
            weldPositions[wi + 2] = c.pos.z;
            weldPositions[wi + 3] = _v6.x;
            weldPositions[wi + 4] = _v6.y;
            weldPositions[wi + 5] = _v6.z;
          }
        } else {
          _v0.set(stationPos.x + Math.cos(a) * 15.8, stationPos.y + Math.sin(a * 2) * 3.2, stationPos.z + Math.sin(a) * 15.8);
          steerCraft(c, _v0, 11, dt);
        }
        continue;
      }

      // Combat craft (interceptor, patrol, escort, combat_drone)
      const engageR =
        grp.order === 'attack'
          ? config.zoneRadii.maximum + 12
          : grp.order === 'defend'
            ? 42
            : config.zoneRadii.defense;
      const canEngage =
        config.zoneMode === 'defense' || config.zoneMode === 'maximum' || grp.order === 'attack';

      let target: StationFleetShipRef | null = null;
      if (canEngage) {
        let bestD = engageR;
        for (let si = 0; si < ships.length; si++) {
          const s = ships[si];
          if (!isShipTargetable(s)) continue;
          const d = s.pos.distanceTo(stationPos);
          if (d < bestD) {
            bestD = d;
            target = s;
          }
        }
      }

      if (target) {
        const orbitR = c.type === 'escort' ? 12 : 8.5;
        const a = elapsed * (c.type === 'interceptor' ? 1.5 : 1.0) + c.orbitPhase;
        _v0.set(
          target.pos.x + Math.cos(a) * orbitR,
          target.pos.y + Math.sin(a * 1.4) * 3.8,
          target.pos.z + Math.sin(a) * orbitR,
        );
        const spd = c.type === 'interceptor' ? 24 : c.type === 'combat_drone' ? 21 : c.type === 'patrol' ? 18 : 15;
        steerCraft(c, _v0, spd, dt);

        if (c.fireCooldown <= 0 && c.pos.distanceTo(target.pos) < 28) {
          c.fireCooldown = c.type === 'interceptor' ? 0.5 : c.type === 'escort' ? 0.66 : 0.6;
          const dmg = c.type === 'escort' ? 84 : c.type === 'interceptor' ? 56 : 46;
          const col = c.type === 'escort' ? 0xfacc15 : c.type === 'combat_drone' ? 0xf97316 : 0x38bdf8;
          bridge.spawnLaserBolt(c.pos, target.pos, col, 56, 0.62);
          if (bridge.damageFleetShip(target.fleetId, target.shipIndex, dmg, target.pos)) {
            target.hp = 0;
            kills++;
            killStats.hangar++;
          }
        }
      } else {
        const r =
          c.type === 'escort'
            ? 38
            : c.type === 'patrol'
              ? 50
              : c.type === 'combat_drone'
                ? 42
                : 46;
        const spdA = c.type === 'interceptor' ? 0.44 : 0.3;
        const a = elapsed * spdA + c.orbitPhase;
        _v0.set(
          stationPos.x + Math.cos(a) * r,
          stationPos.y + Math.sin(elapsed * 0.72 + c.orbitPhase) * 5.6,
          stationPos.z + Math.sin(a) * r,
        );
        steerCraft(c, _v0, 16, dt);
      }
    }

    return { activeTotal, reconActive, repairActive };
  };

  const steerCraft = (c: HangarCraftState, goal: THREE.Vector3, maxSpeed: number, dt: number) => {
    _v1.copy(goal).sub(c.pos);
    const d = _v1.length();
    if (d > 0.1) _v1.multiplyScalar(Math.min(maxSpeed, d * 2.8) / d);
    c.vel.lerp(_v1, Math.min(1, dt * 3.6));
    c.pos.addScaledVector(c.vel, dt);
    c.rig.root.position.copy(c.pos);
    if (c.vel.lengthSq() > 0.25) {
      _v2.copy(c.pos).add(c.vel);
      c.rig.root.lookAt(_v2);
    }
  };

  // Repair, sector recovery & shield regeneration
  const updateRepairAndShields = (dt: number, repairDroneCount: number) => {
    const rLv = config.upgrades.repair_drones;
    // Repair material regenerates at exactly 10 points per 3 seconds
    repairMaterial = Math.min(repairMaterialMax, repairMaterial + (10 / 3) * dt);

    // Track time since last hit so repair speeds up smoothly when no enemies remain in scan zone
    // OR when the player pauses attacking for ~10s.
    sinceLastPlayerHit = Math.min(999, sinceLastPlayerHit + dt);
    sinceLastAnyHit = Math.min(999, sinceLastAnyHit + dt);
    if (defenseBlockLogCooldown > 0) defenseBlockLogCooldown = Math.max(0, defenseBlockLogCooldown - dt);
    if (breachLogCooldown > 0) breachLogCooldown = Math.max(0, breachLogCooldown - dt);
    if (hullRepairDelay > 0) hullRepairDelay = Math.max(0, hullRepairDelay - dt);
    if (jumpShieldStabilizeTimer > 0) jumpShieldStabilizeTimer = Math.max(0, jumpShieldStabilizeTimer - dt);

    const onlyPlayerHostile =
      lastSensorCounts.hostile === 1 &&
      config.playerRelation === 'enemy' &&
      hostileFleetIds.has('__player__');
    const scanClearOfEnemies =
      lastSensorCounts.hostile === 0 || (onlyPlayerHostile && sinceLastPlayerHit >= 9.5);
    const playerPausedLong = sinceLastPlayerHit >= 9.5 && sinceLastAnyHit >= 6.0;
    const allowFastGradualRecovery = scanClearOfEnemies || playerPausedLong;

    // Automatic Power Mode failsafe (core displayed on 0..300% scale):
    // - Core <= 50% (150%/300%) -> switch to 'emergency' and boost core repair to 3% every 5s (0.006/s)
    // - Core >= 100% (300%/300%) -> return to normal repair speed and switch to 'defense' to boost shield recovery
    const coreFracNow = coreMaxHp > 0 ? coreHp / coreMaxHp : 1;
    if (!destroyed && !rebuilding) {
      if (!emergencyCoreAutoActive && coreFracNow <= 0.5) {
        emergencyCoreAutoActive = true;
        effectivePowerMode = 'emergency';
        pushLog(
          'Lõi trạm đạt mốc 50% (150%/300%) — tự động chuyển sang Khẩn cấp (sửa lõi 3% mỗi 5s đến 300%)!',
          'alert',
        );
      } else if (emergencyCoreAutoActive && coreHp >= coreMaxHp - 0.5) {
        coreHp = coreMaxHp;
        emergencyCoreAutoActive = false;
        effectivePowerMode = 'defense';
        pushLog(
          'Lõi trạm đạt 300%/300% — trở về sửa chữa bình thường và chuyển sang Phòng thủ để tăng tốc lá chắn!',
          'success',
        );
      }
    }

    const modeShieldBoost =
      effectivePowerMode === 'defense' ? 1.42 : effectivePowerMode === 'emergency' ? 0.85 : 1.0;

    // Full-Station Shield Dome regeneration:
    // Very slow under active attack; smoothly accelerates (gradual fill, no instant flash) when clear / paused ~10s
    // Defense power mode gives a balanced extra boost to shield dome recovery.
    if (shieldRegenDelay > 0) {
      shieldRegenDelay = Math.max(0, shieldRegenDelay - dt);
    } else if (config.toggles.stationShield && shieldHp < shieldMaxHp) {
      const bonus = config.repairPriority === 'shields' ? 1.45 : 1.0;
      const baseShieldFracPerSec = allowFastGradualRecovery
        ? 0.030 + config.upgrades.station_shield * 0.006
        : 0.004 + config.upgrades.station_shield * 0.001;
      const rate = shieldMaxHp * baseShieldFracPerSec * subEff.shields * bonus * modeShieldBoost;
      shieldHp = Math.min(shieldMaxHp, shieldHp + rate * dt);
    }

    // Hex shield cells recover smoothly & gradually (no popping/flashing like a brand-new shield)
    let sumHealth = 0;
    const recoverRate =
      (allowFastGradualRecovery
        ? 0.044 + config.upgrades.station_shield * 0.008
        : 0.010 + config.upgrades.station_shield * 0.0025) * modeShieldBoost;
    const flashDecay = Math.max(1, Math.round(dt * 180));
    const canHealCells = !diskErosionActive && shieldHp > 0 && config.toggles.stationShield;
    for (let i = 0; i < EROSION_TOTAL; i++) {
      const idx = i * 4;
      let f = erosionData[idx + 1];
      if (canHealCells && erosionHealthF[i] < 1.0) {
        if (erosionRegenDelay[i] > 0) {
          erosionRegenDelay[i] = Math.max(0, erosionRegenDelay[i] - dt);
        } else {
          erosionHealthF[i] = Math.min(1.0, erosionHealthF[i] + recoverRate * dt);
          const nextByte = Math.round(erosionHealthF[i] * 255);
          if (nextByte !== erosionData[idx]) {
            erosionData[idx] = nextByte;
            erosionDirty = true;
          }
        }
      }
      if (f > 0) {
        f = Math.max(0, f - flashDecay);
        erosionData[idx + 1] = f;
        erosionDirty = true;
      }
      sumHealth += erosionHealthF[i];
    }
    shieldCellIntegrity = Math.round((sumHealth / EROSION_TOTAL) * 100);
    if (erosionDirty) {
      erosionTex.needsUpdate = true;
      erosionDirty = false;
    }

    if (autoEmergencyRepairCooldown > 0) {
      autoEmergencyRepairCooldown = Math.max(0, autoEmergencyRepairCooldown - dt);
    }
    if (
      !destroyed &&
      !rebuilding &&
      coreMaxHp > 0 &&
      coreHp / coreMaxHp <= 0.5 &&
      repairMaterial >= 120 &&
      autoEmergencyRepairCooldown <= 0
    ) {
      triggerEmergencyRepair(true);
      autoEmergencyRepairCooldown = 4.0;
    }

    let repairingCount = 0;
    if (emergencyCoreAutoActive && coreHp < coreMaxHp) {
      // Emergency core recovery runs continuously at 3% per 5s (0.006/s) until core reaches 100%
      coreHp = Math.min(coreMaxHp, coreHp + coreMaxHp * 0.006 * dt);
      repairMaterial = Math.max(0, repairMaterial - 1.2 * dt);
      repairingCount++;
    }

    if (!config.toggles.autoRepair || repairMaterial < 2) {
      lastRepairingCount = repairingCount;
      return;
    }

    const droneBoost = 1 + repairDroneCount * 0.14;
    const baseRate = (1 + (rLv - 1) * 0.18) * droneBoost * subEff.support;

    const prio = config.repairPriority;
    const healCore = prio === 'core' ? 1.65 : 1.0;
    const healCtrl = prio === 'control' ? 1.65 : 1.0;
    const healTurret = prio === 'turrets' ? 1.65 : 1.0;

    // Physical armor & core repair continuously even under active attack:
    // - Core repairs at 1% per 5s (0.002/s) during combat, or 3% per 5s in Emergency mode, accelerating when clear
    // - Hull armor repairs steadily during combat (0.0014/s) and speeds up when out of combat
    const clearRepairMult = allowFastGradualRecovery ? 3.5 : 1.0;
    const armorFracPerSec = 0.002 * clearRepairMult;
    if (!emergencyCoreAutoActive && coreHp < coreMaxHp) {
      coreHp = Math.min(coreMaxHp, coreHp + coreMaxHp * armorFracPerSec * healCore * dt);
      repairMaterial = Math.max(0, repairMaterial - 1.6 * dt);
      repairingCount++;
    }
    if (hullHp < hullMaxHp) {
      const hullRate = hullRepairDelay <= 0 ? armorFracPerSec : 0.0014;
      hullHp = Math.min(hullMaxHp, hullHp + hullMaxHp * hullRate * dt);
      repairMaterial = Math.max(0, repairMaterial - (hullRepairDelay <= 0 ? 2.0 : 1.1) * dt);
      repairingCount++;
    }
    if (hullRepairDelay <= 0 && controlHp < controlMaxHp) {
      controlHp = Math.min(controlMaxHp, controlHp + controlMaxHp * armorFracPerSec * healCtrl * dt);
      repairMaterial = Math.max(0, repairMaterial - 1.2 * dt);
      repairingCount++;
    }
    for (let s = 0; s < 4; s++) {
      if (sectorHp[s] < 1) {
        sectorHp[s] = Math.min(1, sectorHp[s] + 0.002 * clearRepairMult * dt);
        repairingCount++;
      }
      sectorUnderFire[s] = Math.max(0, sectorUnderFire[s] - dt);
    }
    for (let i = 0; i < turretStates.length; i++) {
      const ts = turretStates[i];
      if (!ts.intact) {
        ts.rebuildTimer -= dt * baseRate * healTurret;
        repairingCount++;
        if (ts.rebuildTimer <= 0) {
          ts.intact = true;
          ts.hp = ts.maxHp;
          model.setTurretIntact(i, true, config.toggles.turrets[model.turrets[i].type]);
          pushLog(`Đã tái tạo xong tháp pháo #${i + 1}.`, 'success');
        }
      } else if (ts.hp < ts.maxHp) {
        ts.hp = Math.min(ts.maxHp, ts.hp + 95 * baseRate * healTurret * dt);
        repairingCount++;
      }
    }
    lastRepairingCount = repairingCount;
  };

  // Main per-frame update (runs EVEN when isStationMode === false as long as deployed!)
  const update = (
    rawDelta: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    isStationMode: boolean,
    paused: boolean,
    bhPos: THREE.Vector3,
    bhHorizon: number,
    skipCamera = false,
    bhActive = true,
  ) => {
    if (!deployed) {
      fortressSystem.setVisible(false);
      return;
    }

    const camDt = Math.min(rawDelta, 0.05);
    const dt = paused ? 0 : camDt;
    if (dt > 0) simClock += dt;

    if (dt > 0 && localHitFxTimer > 0) localHitFxTimer = Math.max(0, localHitFxTimer - dt);

    // 1. Manual rebuild sequence
    if (rebuilding) {
      if (jumpPhase !== 'idle') resetJumpPortal(false);
      if (dt > 0) {
        rebuildTimer -= dt;
        warpAnim = 1 - Math.max(0, rebuildTimer / REBUILD_DURATION);
        if (rebuildTimer <= 0) {
          rebuilding = false;
          destroyed = false;
          model.structureRoot.visible = true;
          recomputeStats(false);
          hullHp = hullMaxHp;
          coreHp = coreMaxHp;
          controlHp = controlMaxHp;
          shieldHp = shieldMaxHp;
          for (let s = 0; s < 4; s++) {
            sectorHp[s] = 1;
            sectorUnderFire[s] = 0;
          }
          for (let i = 0; i < turretStates.length; i++) {
            turretStates[i].intact = true;
            turretStates[i].hp = turretStates[i].maxHp;
          }
          for (let i = 0; i < EROSION_TOTAL; i++) {
            erosionData[i * 4] = 255;
            erosionData[i * 4 + 1] = 0;
            erosionData[i * 4 + 2] = 0;
            erosionData[i * 4 + 3] = 255;
            erosionHealthF[i] = 1.0;
            erosionRegenDelay[i] = 0.0;
          }
          erosionTex.needsUpdate = true;
          erosionDirty = false;
          fortressSystem.setVisible(true);
          syncTurretVisibility();
          syncZoneRingVisuals();
          spawnShieldDronesImmediate();
          warpAnim = 1.0;
          pushLog('Trạm đã hoàn tất tái tạo và sẵn sàng chiến đấu!', 'success');
        }
      }
    }

    // 2. Movement, Directional RCS Thrust & Hexagonal Rift Space Jump Sequence
    let thrustMag = 0;
    _thrustVec.set(0, 0, 0);
    _camFocusTarget.set(stationPos.x, stationPos.y + camTargetYGoal, stationPos.z);

    if (jumpPhase !== 'idle' && !rebuilding) {
      if (dt > 0) {
        jumpTimer += dt;
        jumpSparkAccum += dt;
        const totalDur =
          JUMP_DUR_OPEN + JUMP_DUR_ENTER + JUMP_DUR_TRANSIT + JUMP_DUR_EXIT + JUMP_DUR_CLOSE;

        if (jumpPhase === 'opening') {
          const t = Math.min(1, jumpTimer / JUMP_DUR_OPEN);
          entryRift.open = Math.max(0.015, smoothstep01(t));
          entryRift.pulse = Math.max(entryRift.pulse, 0.22 + 0.35 * (1 - t));
          jumpProgress = (t * JUMP_DUR_OPEN) / totalDur;
          jumpLabel = 'Đang xé mở vết nứt lục giác...';

          // Brake station smoothly to a halt while the fissure widens
          if (stationVel.lengthSq() > 0.2) {
            _thrustVec.copy(stationVel).normalize().multiplyScalar(-0.85 * Math.min(1, stationVel.length() / 5));
          }
          stationVel.multiplyScalar(Math.exp(-4.5 * dt));
          stationPos.addScaledVector(stationVel, dt);
          model.root.position.copy(stationPos);

          if (jumpSparkAccum >= 0.08) {
            jumpSparkAccum = 0;
            const crackLen = 6 + 14 * smoothstep01(t * 1.4);
            emitRiftRimSparks(entryRiftPos, t < 0.35 ? crackLen : 16.5 * smoothstep01(t), t < 0.35);
          }
          if (t >= 1) {
            jumpPhase = 'entering';
            jumpTimer = 0;
            entryRift.open = 1.0;
            entryRift.pulse = 0.95;
            jumpLabel = 'Đang bay qua vết nứt không gian...';
            bridge.triggerShockwave(entryRiftPos, 0xa78bfa, 22, 1.3);
            pushLog('Vết nứt đã mở — trạm đang từ từ tiến vào cổng!', 'success');
          }
        } else if (jumpPhase === 'entering') {
          const t = Math.min(1, jumpTimer / JUMP_DUR_ENTER);
          const e = smoothstep01(t);
          entryRift.open = 1.0;
          jumpProgress = (JUMP_DUR_OPEN + t * JUMP_DUR_ENTER) / totalDur;
          jumpLabel = 'Đang bay qua vết nứt không gian...';

          const s = -29 + 49 * e; // glides slowly from -29u into +20u past the rift
          _prevPos.copy(stationPos);
          stationPos.copy(entryRiftPos).addScaledVector(jumpDir, s);
          stationVel.copy(stationPos).sub(_prevPos).divideScalar(Math.max(dt, 0.001));
          model.root.position.copy(stationPos);

          _thrustVec.copy(jumpDir).multiplyScalar(t < 0.85 ? 1.15 : 0.65);
          thrustMag = 0.92;

          _clipPlane.setFromNormalAndCoplanarPoint(_v1.copy(jumpDir).negate(), entryRiftPos);
          model.setClipPlane(_clipPlane);
          model.structureRoot.visible = s < 17.6;

          if (Math.abs(s) < 15.8) {
            const sliceR = Math.sqrt(Math.max(1.5, 15.8 * 15.8 - s * s)) * 0.82;
            entryRift.pulse = Math.max(entryRift.pulse, 0.52 * (1 - Math.abs(s) / 15.8));
            if (jumpSparkAccum >= 0.055) {
              jumpSparkAccum = 0;
              emitRiftRimSparks(entryRiftPos, sliceR, false);
              if (!isSoftwareGl) emitRiftRimSparks(entryRiftPos, sliceR, false);
            }
          }
          if (t >= 1) {
            jumpPhase = 'transit';
            jumpTimer = 0;
            jumpTeleportDone = false;
            model.structureRoot.visible = false;
            stationVel.set(0, 0, 0);
            entryRift.closingOnly = true;

            exitRift.group.position.copy(exitRiftPos);
            exitRift.group.up.set(0, 1, 0);
            exitRift.group.lookAt(_v0.copy(exitRiftPos).add(jumpDir));
            exitRift.open = 0.015;
            exitRift.closingOnly = false;
            exitRift.pulse = 0.82;
            exitRift.group.visible = true;
            jumpLabel = 'Đang xuyên không gian...';
          }
        } else if (jumpPhase === 'transit') {
          const t = Math.min(1, jumpTimer / JUMP_DUR_TRANSIT);
          exitRift.open = Math.max(0.015, smoothstep01(t));
          exitRift.pulse = Math.max(exitRift.pulse, 0.45);
          jumpProgress = (JUMP_DUR_OPEN + JUMP_DUR_ENTER + t * JUMP_DUR_TRANSIT) / totalDur;
          jumpLabel = 'Đang xuyên không gian...';

          if (!jumpTeleportDone && t >= 0.42) {
            jumpTeleportDone = true;
            stationPos.copy(exitRiftPos).addScaledVector(jumpDir, -20);
            stationVel.set(0, 0, 0);
            model.root.position.copy(stationPos);
            // Bring escorting shield drones & active hangar craft cleanly through with the station
            for (let i = 0; i < shieldDrones.length; i++) {
              const d = shieldDrones[i];
              if (d.state === 'active' || d.state === 'returning') {
                const ang = (i / Math.max(1, shieldDrones.length)) * Math.PI * 2;
                d.pos.copy(exitRiftPos).addScaledVector(jumpDir, -22);
                d.pos.x += Math.cos(ang) * 9;
                d.pos.z += Math.sin(ang) * 9;
                d.vel.set(0, 0, 0);
                d.rig.root.position.copy(d.pos);
              }
            }
            for (let i = 0; i < hangarCrafts.length; i++) {
              const c = hangarCrafts[i];
              if (c.state !== 'docked') {
                c.pos.copy(exitRiftPos).addScaledVector(jumpDir, -23);
                c.vel.set(0, 0, 0);
                c.rig.root.position.copy(c.pos);
              }
            }
            // Frame exit rift from a dramatic front-side 3/4 angle as the station emerges
            const exitYaw = Math.atan2(jumpDir.x, jumpDir.z) + 0.68;
            camYawGoal = exitYaw;
            camYaw = exitYaw;
            camPitchGoal = 0.22;
            camPitch = 0.22;
            camDistGoal = Math.max(68, Math.min(92, camDistGoal));
            camDist = camDistGoal;
            camLookCurrent.copy(exitRiftPos);
            bridge.triggerShockwave(exitRiftPos, 0x38bdf8, 22, 1.3);
          }
          if (jumpSparkAccum >= 0.08 && jumpTeleportDone) {
            jumpSparkAccum = 0;
            emitRiftRimSparks(exitRiftPos, 15.5 * exitRift.open, t < 0.55);
          }
          if (t >= 1) {
            jumpPhase = 'exiting';
            jumpTimer = 0;
            exitRift.open = 1.0;
            exitRift.pulse = 0.9;
            model.structureRoot.visible = true;
            _clipPlane.setFromNormalAndCoplanarPoint(jumpDir, exitRiftPos);
            model.setClipPlane(_clipPlane);
            jumpLabel = 'Đang thoát khỏi vết nứt không gian...';
          }
        } else if (jumpPhase === 'exiting') {
          const t = Math.min(1, jumpTimer / JUMP_DUR_EXIT);
          const e = smoothstep01(t);
          exitRift.open = 1.0;
          jumpProgress =
            (JUMP_DUR_OPEN + JUMP_DUR_ENTER + JUMP_DUR_TRANSIT + t * JUMP_DUR_EXIT) / totalDur;
          jumpLabel = 'Đang thoát khỏi vết nứt không gian...';

          const s = -20 + 45 * e; // emerges slowly from -20u to +25u ahead of exit rift
          _prevPos.copy(stationPos);
          stationPos.copy(exitRiftPos).addScaledVector(jumpDir, s);
          stationVel.copy(stationPos).sub(_prevPos).divideScalar(Math.max(dt, 0.001));
          model.root.position.copy(stationPos);

          if (t < 0.66) {
            _thrustVec.copy(jumpDir).multiplyScalar(1.0);
            thrustMag = 0.85;
          } else {
            // Fire forward counter-thrusters to smoothly brake the station to a majestic stop
            const bt = (t - 0.66) / 0.34;
            _thrustVec.copy(jumpDir).multiplyScalar(-1.05 * Math.sin(bt * Math.PI));
            thrustMag = 0.65 * (1 - bt);
          }

          _clipPlane.setFromNormalAndCoplanarPoint(jumpDir, exitRiftPos);
          model.setClipPlane(_clipPlane);
          model.structureRoot.visible = true;

          if (Math.abs(s) < 15.8) {
            const sliceR = Math.sqrt(Math.max(1.5, 15.8 * 15.8 - s * s)) * 0.82;
            exitRift.pulse = Math.max(exitRift.pulse, 0.52 * (1 - Math.abs(s) / 15.8));
            if (jumpSparkAccum >= 0.055) {
              jumpSparkAccum = 0;
              emitRiftRimSparks(exitRiftPos, sliceR, false);
              if (!isSoftwareGl) emitRiftRimSparks(exitRiftPos, sliceR, false);
            }
          }
          if (t >= 1) {
            jumpPhase = 'closing';
            jumpTimer = 0;
            jumpShieldStabilizeTimer = 6.0;
            model.setClipPlane(null);
            stationVel.set(0, 0, 0);
            orbitAngle = Math.atan2(stationPos.z - bhPos.z, stationPos.x - bhPos.x);
            jumpLabel = 'Đang khép lại vết nứt không gian...';
            bridge.triggerShockwave(exitRiftPos, 0xa78bfa, 18, 1.4);
          }
        } else if (jumpPhase === 'closing') {
          const t = Math.min(1, jumpTimer / JUMP_DUR_CLOSE);
          jumpLabel = 'Đang khép lại vết nứt không gian...';
          if (jumpCancelling) {
            jumpProgress = Math.max(0, 1 - t);
            if (entryRift.open <= 0.004 || t >= 1) {
              resetJumpPortal(true);
              emitTelemetry(bhPos);
            }
          } else {
            exitRift.open = Math.max(0, 1 - smoothstep01(t));
            jumpProgress =
              (JUMP_DUR_OPEN +
                JUMP_DUR_ENTER +
                JUMP_DUR_TRANSIT +
                JUMP_DUR_EXIT +
                t * JUMP_DUR_CLOSE) /
              totalDur;
            if (t >= 1) {
              resetJumpPortal(true);
              pushLog('Đã hoàn tất nhảy không gian!', 'success');
              emitTelemetry(bhPos);
            }
          }
        }
      }

      // Smoothly frame the station + active rift during the jump sequence
      if (jumpPhase === 'opening') {
        _camFocusTarget.copy(stationPos).lerp(entryRiftPos, 0.44);
      } else if (jumpPhase === 'entering') {
        _camFocusTarget.copy(entryRiftPos);
      } else if (jumpPhase === 'transit') {
        _camFocusTarget.copy(jumpTeleportDone ? exitRiftPos : entryRiftPos);
      } else if (jumpPhase === 'exiting') {
        const t = Math.min(1, jumpTimer / JUMP_DUR_EXIT);
        _camFocusTarget.copy(exitRiftPos).lerp(stationPos, smoothstep01(t));
      } else if (jumpPhase === 'closing') {
        _camFocusTarget.set(stationPos.x, stationPos.y + camTargetY, stationPos.z);
      }
    } else if (dt > 0 && !rebuilding) {
      const spdMult = getStationFlightSpeedMult(config.flightSpeed);
      if (config.navMode === 'manual') {
        const accelBase = 10.5 + (config.upgrades.engines - 1) * 2.1;
        const boost = isStationMode && (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 1.85 : 1.0;
        const eff = Math.max(0.4, subEff.engines);
        const accel = accelBase * boost * eff * spdMult;

        // Forward/right projected from camera yaw onto XZ plane
        _fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
        _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
        _v0.set(0, 0, 0);

        if (isStationMode) {
          if (keys.has('KeyW') || keys.has('ArrowUp')) _v0.add(_fwd);
          if (keys.has('KeyS') || keys.has('ArrowDown')) _v0.sub(_fwd);
          if (keys.has('KeyD') || keys.has('ArrowRight')) _v0.add(_right);
          if (keys.has('KeyA') || keys.has('ArrowLeft')) _v0.sub(_right);
          if (keys.has('KeyE')) _v0.y += 1;
          if (keys.has('KeyQ')) _v0.y -= 1;
        }

        if (_v0.lengthSq() > 0.001) {
          _v0.normalize();
          stationVel.addScaledVector(_v0, accel * dt);
          const flareBoost = Math.min(1.5, 0.72 + spdMult * 0.28);
          _thrustVec.copy(_v0).multiplyScalar((boost > 1 ? 1.35 : 0.96) * flareBoost);
          thrustMag = Math.min(1.0, (boost > 1 ? 0.95 : 0.62) * flareBoost);
        } else if (isStationMode && keys.has('KeyX') && stationVel.lengthSq() > 0.16) {
          _thrustVec.copy(stationVel).normalize().multiplyScalar(-1.1);
          thrustMag = 0.55;
        } else if (stationVel.lengthSq() > 0.45) {
          // Gentle counter-RCS puff while inertial damping brings the station to rest
          const spd = stationVel.length();
          _thrustVec.copy(stationVel).divideScalar(spd).multiplyScalar(-0.36 * Math.min(1, spd / 5));
        }

        const brake = isStationMode && keys.has('KeyX') ? 5.5 : 1.65;
        stationVel.multiplyScalar(Math.exp(-brake * dt));
        const maxSpd = (8.5 + (config.upgrades.engines - 1) * 1.9) * boost * eff * spdMult;
        if (stationVel.length() > maxSpd) stationVel.setLength(maxSpd);
        stationPos.addScaledVector(stationVel, dt);
      } else if (config.navMode === 'anchor') {
        if (stationVel.lengthSq() > 0.18) {
          _thrustVec.copy(stationVel).normalize().multiplyScalar(-0.85);
        }
        stationVel.multiplyScalar(Math.exp(-6.0 * dt));
        stationPos.addScaledVector(stationVel, dt);
      } else if (config.navMode === 'orbit_bh') {
        // orbit_bh
        const r = Math.max(bhHorizon + 32, config.orbitRadius);
        const angSpd = ((4.8 + (config.upgrades.engines - 1) * 0.65) * spdMult) / r;
        orbitAngle += angSpd * dt;
        _v0.set(bhPos.x + Math.cos(orbitAngle) * r, bhPos.y + 8.5, bhPos.z + Math.sin(orbitAngle) * r);
        _v1.copy(_v0).sub(stationPos);
        _v2.copy(stationVel);
        stationVel.lerp(_v1.multiplyScalar(2.4 * Math.min(2.2, Math.max(0.75, spdMult))), Math.min(1, dt * 3.5));
        _v3.copy(stationVel).sub(_v2);
        if (_v3.lengthSq() > 0.0004) {
          _thrustVec.copy(_v3).multiplyScalar(1.6);
          if (_thrustVec.length() > 0.72) _thrustVec.setLength(0.72);
        }
        stationPos.addScaledVector(stationVel, dt);
        thrustMag = Math.min(0.85, 0.25 * Math.min(2.4, Math.max(0.6, spdMult)));
      } else if (config.navMode === 'free_drift') {
        freeDriftTimer -= dt * Math.max(0.6, Math.min(2.0, spdMult));
        if (freeDriftTimer <= 0 || stationPos.distanceToSquared(freeDriftTarget) < 18) {
          freeDriftTimer = 5.5 + Math.random() * 3.0;
          const a = Math.random() * Math.PI * 2;
          const dist = 16 + Math.random() * 28;
          const dy = (Math.random() - 0.5) * 18;
          freeDriftTarget.set(
            patrolAnchorPos.x + Math.cos(a) * dist,
            patrolAnchorPos.y + dy,
            patrolAnchorPos.z + Math.sin(a) * dist,
          );
        }
        _v0.copy(freeDriftTarget).sub(stationPos);
        const d = _v0.length();
        if (d > 0.5) {
          const wantSpd = Math.min(6.5 * spdMult, d * 0.45 * spdMult);
          _v0.multiplyScalar(wantSpd / d);
          stationVel.lerp(_v0, Math.min(1, dt * (1.4 * Math.max(0.7, Math.min(2.2, spdMult)))));
          _thrustVec.copy(_v0).normalize().multiplyScalar(0.45 * Math.min(1.5, Math.max(0.6, spdMult)));
          thrustMag = Math.min(0.85, 0.28 * Math.min(2.2, Math.max(0.5, spdMult)));
        }
        stationPos.addScaledVector(stationVel, dt);
      } else if (config.navMode === 'circle_sweep') {
        const sweepR = 38;
        circleSweepAngle += dt * 0.24 * spdMult;
        _v0.set(
          patrolAnchorPos.x + Math.cos(circleSweepAngle) * sweepR,
          patrolAnchorPos.y + Math.sin(circleSweepAngle * 2.0) * 9.0,
          patrolAnchorPos.z + Math.sin(circleSweepAngle) * sweepR,
        );
        _v1.copy(_v0).sub(stationPos).multiplyScalar(1.35 * Math.max(0.7, Math.min(2.2, spdMult)));
        const maxSweepSpd = 11.5 * spdMult;
        if (_v1.length() > maxSweepSpd) _v1.setLength(maxSweepSpd);
        stationVel.lerp(_v1, Math.min(1, dt * (2.2 * Math.max(0.7, Math.min(2.2, spdMult)))));
        if (stationVel.lengthSq() > 0.2) {
          _thrustVec.copy(stationVel).normalize().multiplyScalar(0.55 * Math.min(1.5, Math.max(0.6, spdMult)));
          thrustMag = Math.min(0.9, 0.36 * Math.min(2.0, Math.max(0.5, spdMult)));
        }
        stationPos.addScaledVector(stationVel, dt);
      } else if (config.navMode === 'border_patrol') {
        const half = 48;
        const corners = [
          [half, 6, half],
          [-half, -4, half],
          [-half, 8, -half],
          [half, -6, -half],
        ];
        const c = corners[borderPatrolIdx % corners.length];
        _v0.set(patrolAnchorPos.x + c[0], patrolAnchorPos.y + c[1], patrolAnchorPos.z + c[2]);
        _v1.copy(_v0).sub(stationPos);
        const d = _v1.length();
        if (d < 6.5) {
          borderPatrolIdx = (borderPatrolIdx + 1) % corners.length;
        } else {
          const wantSpd = Math.min(10.5 * spdMult, (d * 0.55 + 2.0) * spdMult);
          _v1.multiplyScalar(wantSpd / d);
          stationVel.lerp(_v1, Math.min(1, dt * (2.0 * Math.max(0.7, Math.min(2.2, spdMult)))));
          _thrustVec.copy(_v1).normalize().multiplyScalar(0.62 * Math.min(1.45, Math.max(0.6, spdMult)));
          thrustMag = Math.min(0.9, 0.42 * Math.min(2.0, Math.max(0.5, spdMult)));
        }
        stationPos.addScaledVector(stationVel, dt);
      } else if (config.navMode === 'core_spin') {
        // Hold steady position while rotating structureRoot smoothly around Y + subtle gyro tilt
        stationVel.multiplyScalar(Math.exp(-5.0 * dt));
        stationPos.addScaledVector(stationVel, dt);
        coreSpinYaw += dt * 0.85 * spdMult;
        model.structureRoot.rotation.y = coreSpinYaw;
        model.structureRoot.rotation.x = Math.sin(elapsed * 0.9 * Math.max(0.6, Math.min(2.0, spdMult))) * 0.14;
        model.structureRoot.rotation.z = Math.cos(elapsed * 0.7 * Math.max(0.6, Math.min(2.0, spdMult))) * 0.12;
        thrustMag = Math.min(0.72, 0.18 * Math.min(2.2, Math.max(0.6, spdMult)));
      } else if (config.navMode === 'follow_player') {
        const pPos = bridge.getPlayerShipPos?.() ?? null;
        if (pPos) {
          _v0.set(pPos.x - 32, pPos.y + 14, pPos.z + 32);
          _v1.copy(_v0).sub(stationPos);
          const d = _v1.length();
          if (d > 4.0) {
            const wantSpd = Math.min(22.0 * spdMult, d * 0.85 * spdMult);
            _v1.multiplyScalar(wantSpd / d);
            stationVel.lerp(_v1, Math.min(1, dt * (2.6 * Math.max(0.7, Math.min(2.2, spdMult)))));
            _thrustVec.copy(_v1).normalize().multiplyScalar(0.75 * Math.min(1.45, Math.max(0.6, spdMult)));
            thrustMag = Math.min(0.95, wantSpd / 18.0);
          } else {
            stationVel.multiplyScalar(Math.exp(-4.0 * dt));
          }
          stationPos.addScaledVector(stationVel, dt);
        } else {
          stationVel.multiplyScalar(Math.exp(-5.5 * dt));
          stationPos.addScaledVector(stationVel, dt);
        }
      }

      if (config.navMode !== 'core_spin') {
        const rotDamp = 1 - Math.exp(-4.5 * dt);
        model.structureRoot.rotation.x *= 1 - rotDamp;
        model.structureRoot.rotation.y *= 1 - rotDamp;
        model.structureRoot.rotation.z *= 1 - rotDamp;
      }

      if (brakePulseTimer > 0) {
        brakePulseTimer = Math.max(0, brakePulseTimer - dt);
        _thrustVec.addScaledVector(brakePulseVec, 1.15 * (brakePulseTimer / 0.45));
      }

      // No invisible bounce wall at event horizon: allow black hole gravity to pull the station in and destroy it
      model.root.position.copy(stationPos);
      _camFocusTarget.set(stationPos.x, stationPos.y + camTargetYGoal, stationPos.z);
    }

    // Update both hexagonal rift rigs (even as entryRift collapses in parallel after transit)
    updateRiftRig(entryRift, dt, elapsed);
    updateRiftRig(exitRift, dt, elapsed);

    // 3. Free-orbit camera (when in stationMode and not freely picking a 3D jump point)
    if (isStationMode && !skipCamera) {
      const k = 1 - Math.exp(-7.5 * camDt);
      camYaw += (camYawGoal - camYaw) * k;
      camPitch += (camPitchGoal - camPitch) * k;
      camDist += (camDistGoal - camDist) * k;
      camTargetY += (camTargetYGoal - camTargetY) * k;

      const cosP = Math.cos(camPitch);
      if (jumpPhase === 'idle') {
        if (!hasCamFocusInit) {
          camLookCurrent.set(stationPos.x, stationPos.y + camTargetY, stationPos.z);
          hasCamFocusInit = true;
        } else {
          camLookCurrent.lerp(_v0.set(stationPos.x, stationPos.y + camTargetY, stationPos.z), 1 - Math.exp(-12 * camDt));
        }
      } else {
        camLookCurrent.lerp(_camFocusTarget, 1 - Math.exp(-5.5 * camDt));
        hasCamFocusInit = true;
      }
      camera.position.set(
        camLookCurrent.x + Math.sin(camYaw) * cosP * camDist,
        camLookCurrent.y + Math.sin(camPitch) * camDist,
        camLookCurrent.z + Math.cos(camYaw) * cosP * camDist,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(camLookCurrent);

      // Update manual aim world position from cursor
      if (config.fireMode !== 'auto' && jumpPhase === 'idle') {
        _ray.setFromCamera(hasPointerAim ? pointerNdc : _ndc.set(0, 0), camera);
        camera.getWorldDirection(_fwd);
        _v0.copy(stationPos).addScaledVector(_fwd, 28);
        _plane.setFromNormalAndCoplanarPoint(_v1.copy(_fwd).negate(), _v0);
        if (!_ray.ray.intersectPlane(_plane, manualAimWorld)) {
          manualAimWorld.copy(_ray.ray.origin).addScaledVector(_ray.ray.direction, 68);
        }
        aimMarker.visible = true;
        aimMarker.position.copy(manualAimWorld);
        aimMarker.lookAt(camera.position);
      } else {
        aimMarker.visible = false;
      }
    } else {
      aimMarker.visible = false;
      hasCamFocusInit = false;
    }

    // 4. Visual animations (core, rotating rings, radar dish, thrusters, directional RCS, shields, warp ring)
    const glowBright = Math.min(2.5, Math.max(0.15, config.stationGlowBrightness ?? 1.0));
    const burnBright = Math.min(3.0, Math.max(0.2, config.engineBurnBrightness ?? 1.35));
    model.coreMat.uniforms.uTime.value = elapsed;
    model.coreMat.uniforms.uPower.value =
      (lowPowerBrownout ? 0.55 : effectivePowerMode === 'full_combat' ? 1.25 : 1.0) * glowBright;
    model.thrusterMat.uniforms.uTime.value = elapsed;
    model.thrusterMat.uniforms.uBrightness.value = burnBright;
    model.thrusterMat.uniforms.uIntensity.value = 0.68 + thrustMag * 0.92;

    if (dt > 0) {
      rcsTargets[0] = Math.max(0, _thrustVec.x);
      rcsTargets[1] = Math.max(0, -_thrustVec.x);
      rcsTargets[2] = Math.max(0, _thrustVec.y);
      rcsTargets[3] = Math.max(0, -_thrustVec.y);
      rcsTargets[4] = Math.max(0, _thrustVec.z);
      rcsTargets[5] = Math.max(0, -_thrustVec.z);
      for (let i = 0; i < 6; i++) {
        const rate = rcsTargets[i] > rcsSmooth[i] ? 16 : 9;
        rcsSmooth[i] += (rcsTargets[i] - rcsSmooth[i]) * (1 - Math.exp(-rate * dt));
        if (rcsSmooth[i] < 0.005) rcsSmooth[i] = 0;
      }
    }
    model.setRcsThrust(
      rcsSmooth[0],
      rcsSmooth[1],
      rcsSmooth[2],
      rcsSmooth[3],
      rcsSmooth[4],
      rcsSmooth[5],
      elapsed,
      burnBright,
    );

    model.dronePanelMat.uniforms.uTime.value = elapsed;
    model.updateDroneBarrierEffects(elapsed, dt);
    model.radarSweepMat.uniforms.uTime.value = elapsed;
    model.radarSweepMat.uniforms.uSpeed.value = 0.55 + config.upgrades.radar * 0.14;
    model.radarSweepMesh.visible =
      config.toggles.radar && !rebuilding && !destroyed && jumpPhase === 'idle';

    if (dt > 0) {
      for (let i = 0; i < model.rotating.length; i++) {
        const r = model.rotating[i];
        if (r.axis === 'x') r.obj.rotation.x += r.speed * dt;
        else if (r.axis === 'y') r.obj.rotation.y += r.speed * dt;
        else r.obj.rotation.z += r.speed * dt;
      }
      primaryThreatStrength = Math.max(0, primaryThreatStrength - dt * 0.12);
      manualBurstTimer = Math.max(0, manualBurstTimer - dt);
    }

    // Shield dome shader uniforms
    const sFrac = shieldHp / Math.max(1, shieldMaxHp);
    const showShield =
      config.toggles.stationShield &&
      shieldHp > 1 &&
      !destroyed &&
      !rebuilding &&
      model.structureRoot.visible;
    model.shieldInnerMesh.visible = showShield;
    model.shieldOuterMesh.visible = showShield && config.upgrades.station_shield >= 4;
    for (const mat of [model.shieldInnerMat, model.shieldOuterMat]) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uCharge.value = sFrac;
      mat.uniforms.uAlert.value = sFrac < 0.35 ? 1 - sFrac / 0.35 : 0;
      if (dt > 0) {
        mat.uniforms.uHitAge0.value = Math.min(9, (mat.uniforms.uHitAge0.value as number) + dt);
        mat.uniforms.uHitAge1.value = Math.min(9, (mat.uniforms.uHitAge1.value as number) + dt);
        mat.uniforms.uHitAge2.value = Math.min(9, (mat.uniforms.uHitAge2.value as number) + dt);
      }
    }

    // Sector indicator arc colors
    for (let s = 0; s < 4; s++) {
      const sm = model.sectorMats[s];
      if (destroyed || rebuilding) {
        sm.opacity = 0;
        continue;
      }
      if (sectorHp[s] < 0.25) sm.color.setHex(0xc084fc); // isolated
      else if (sectorUnderFire[s] > 0) sm.color.setHex(0xfb7185);
      else if (sectorHp[s] < 0.65) sm.color.setHex(0xfbbf24);
      else sm.color.setHex(0x38bdf8);
      sm.opacity = sectorUnderFire[s] > 0 ? 0.85 : 0.42;
    }

    // Keep drones, fortresses, fleets, radar, zone rings & links strictly hidden while destroyed or rebuilding
    if (destroyed || rebuilding) {
      fortressSystem.setVisible(false);
      model.radarSweepMesh.visible = false;
      model.zoneRingMeshes.safe.visible = false;
      model.zoneRingMeshes.warning.visible = false;
      model.zoneRingMeshes.defense.visible = false;
      model.zoneRingMeshes.maximum.visible = false;
      linkLines.visible = false;
      playerLinkCore.visible = false;
      playerLinkSheath.visible = false;
      aimMarker.visible = false;
      for (let i = 0; i < shieldDrones.length; i++) shieldDrones[i].rig.root.visible = false;
      for (let i = 0; i < hangarCrafts.length; i++) hangarCrafts[i].rig.root.visible = false;
    }

    // Nav beacon gentle pulse
    const bPulse = 0.55 + 0.45 * Math.sin(elapsed * 3.2);
    model.beaconMat.color.setRGB(bPulse, bPulse * 0.96, bPulse);

    // Warp-in flash ring
    if (warpAnim > 0) {
      if (!rebuilding) warpAnim = Math.max(0, warpAnim - camDt * 1.15);
      model.warpRingMesh.visible = true;
      const sc = 8 + (1 - warpAnim) * 28;
      model.warpRingMesh.scale.set(sc, 1, sc);
      model.warpRingMat.opacity = warpAnim * 0.72;
    } else {
      model.warpRingMesh.visible = false;
    }

    // 5. Sensors, Combat, Shield Drones, Hangar, Repair & Power (when not paused or destroyed)
    if (dt > 0 && !rebuilding && !destroyed) {
      const weldCursorRef = { v: 0 };
      const scanRange = Math.max(config.zoneRadii.maximum + 45, 160);
      const ships = bridge.getFleetShips(stationPos, scanRange);
      const missiles = bridge.getHostileMissiles(stationPos, 110);
      const asteroids = bridge.getAsteroids(stationPos, 95);

      const hangarRes = updateHangarCraft(dt, elapsed, ships, weldCursorRef);
      const baseRadar =
        config.zoneRadii[config.zoneMode] +
        (config.upgrades.radar - 1) * 14 +
        hangarRes.reconActive * 12;
      lastEffectiveRadar = baseRadar * (config.toggles.radar ? 0.45 + 0.55 * subEff.radar : 0.25);
      model.radarSweepMesh.scale.set(lastEffectiveRadar, lastEffectiveRadar, 1);

      // Classify 6 entity categories inside effectiveRadarRadius
      let nHostile = 0;
      let nNeutral = 0;
      for (let i = 0; i < ships.length; i++) {
        if (ships[i].pos.distanceTo(stationPos) > lastEffectiveRadar) continue;
        if (ships[i].fleetId === '__player__') {
          if (config.playerRelation === 'enemy') nHostile++;
          else if (config.playerRelation === 'neutral') nNeutral++;
          continue;
        }
        if (ships[i].isHostile || hostileFleetIds.has(ships[i].fleetId)) nHostile++;
        else if (ships[i].isNeutral) nNeutral++;
        else nHostile++;
      }
      let nProj = 0;
      for (let i = 0; i < missiles.length; i++) {
        if (missiles[i].pos.distanceTo(stationPos) <= lastEffectiveRadar) nProj++;
      }
      let nUnknown = 0;
      for (let i = 0; i < asteroids.length; i++) {
        if (asteroids[i].pos.distanceTo(stationPos) <= lastEffectiveRadar) nUnknown++;
      }
      const pa = bridge.getPlayerAndAllies(stationPos, lastEffectiveRadar);
      const prevHostile = lastSensorCounts.hostile;
      lastSensorCounts = {
        player: pa.playerCount,
        ally: pa.allyCount + hangarRes.activeTotal,
        neutral: nNeutral,
        hostile: nHostile,
        unknown: nUnknown,
        projectiles: nProj,
      };
      if (prevHostile === 0 && nHostile > 0 && config.zoneMode !== 'safe') {
        pushLog(`Radar phát hiện ${nHostile} tàu thù địch trong vùng quét.`, 'warn');
      }

      if (hullHp / hullMaxHp < 0.35 || coreHp / coreMaxHp < 0.45) {
        lastThreatLevel = 'critical';
        lastThreatLabel = 'Nguy kịch';
      } else if (nHostile > 0 || nProj > 0) {
        lastThreatLevel = config.zoneMode === 'defense' || config.zoneMode === 'maximum' ? 'combat' : 'caution';
        lastThreatLabel = lastThreatLevel === 'combat' ? 'Giao chiến' : 'Cảnh báo';
      } else if (nNeutral > 0) {
        lastThreatLevel = 'caution';
        lastThreatLabel = 'Theo dõi';
      } else {
        lastThreatLevel = 'calm';
        lastThreatLabel = 'Ổn định';
      }

      // Snap manual aim softly to nearest enemy near cursor when targeting manually
      if (isStationMode && config.fireMode !== 'auto') {
        let snapShip: StationFleetShipRef | null = null;
        let snapDist = 14;
        for (let i = 0; i < ships.length; i++) {
          const d = ships[i].pos.distanceTo(manualAimWorld);
          if (d < snapDist + ships[i].radius) {
            snapDist = d;
            snapShip = ships[i];
          }
        }
        if (snapShip) manualAimWorld.copy(snapShip.pos);
      }

      const inTransit =
        jumpPhase === 'entering' || jumpPhase === 'transit' || jumpPhase === 'exiting';
      const engageRange = Math.min(lastEffectiveRadar + 18, config.zoneRadii[config.zoneMode === 'maximum' ? 'maximum' : 'defense']);
      const allowAutoShipFire =
        !inTransit &&
        (config.zoneMode === 'defense' || config.zoneMode === 'maximum') &&
        config.fireMode !== 'manual';
      const allowAutoIntercept = !inTransit && config.zoneMode !== 'safe';

      const firingTurrets = updateTurrets(
        dt,
        elapsed,
        isStationMode && !inTransit,
        ships,
        missiles,
        asteroids,
        engageRange,
        allowAutoShipFire,
        allowAutoIntercept,
      );
      updatePlasmaOrbs(dt, elapsed, ships);

      // Update station Magnetic Sphere Cannon (10s reload; locks planets in middle of 360° scan zone & fleets in scan zone)
      const planetsInScan = bridge.getPlanets?.(stationPos, lastEffectiveRadar) ?? [];
      const planetCenterLockRange = Math.max(28, lastEffectiveRadar * 0.58);

      // Skip ANY object currently being observed by the player for Magnetic Sphere auto-lock (turrets still fire!)
      const observedTargetId = bridge.getObservedTargetId?.() ?? null;
      const observedFleetId = observedTargetId?.startsWith('fleet:')
        ? observedTargetId.slice(6)
        : (bridge.getObservedFleetId?.() ?? null);
      const isObservedLockedId = (id?: string | null): boolean => {
        if (!id || !observedTargetId) return false;
        if (id === observedTargetId) return true;
        if (observedFleetId && id === `fleet:${observedFleetId}`) return true;
        if (
          (id === 'horizon' || id === 'disk') &&
          (observedTargetId === 'horizon' || observedTargetId === 'disk' || observedTargetId === 'blackhole3')
        ) {
          return true;
        }
        return false;
      };
      const isObservedAutoTarget = (t: { kind: 'planet' | 'ship'; id: string; fleetId?: string }): boolean => {
        if (t.kind === 'planet') return Boolean(observedTargetId && t.id === observedTargetId);
        return Boolean(observedFleetId && t.fleetId === observedFleetId);
      };

      if (magAutoTarget && isObservedAutoTarget(magAutoTarget)) {
        magAutoTarget = null;
        if (magCannon.phase() === 'charging') {
          magCannon.cancel();
          magCannonTracksLocked = false;
        }
      }

      const pickAutoMagTarget = (
        shipList: StationFleetShipRef[],
        planetList: StationPlanetRef[],
        radarR: number,
      ): {
        kind: 'planet' | 'ship';
        id: string;
        label: string;
        fleetId?: string;
        shipIndex?: number;
        pos: THREE.Vector3;
      } | null => {
        let bestTarget: {
          kind: 'planet' | 'ship';
          id: string;
          label: string;
          fleetId?: string;
          shipIndex?: number;
          pos: THREE.Vector3;
        } | null = null;
        let bestScore = Infinity;

        // Planets entering the middle band of the 360° scan zone
        for (let i = 0; i < planetList.length; i++) {
          const p = planetList[i];
          if (observedTargetId && p.id === observedTargetId) continue;
          const d = p.pos.distanceTo(stationPos);
          if (d <= Math.max(12, p.radius + 6)) continue;
          if (d - p.radius <= planetCenterLockRange) {
            const score = (d / Math.max(1, planetCenterLockRange)) * 0.92;
            if (score < bestScore) {
              bestScore = score;
              bestTarget = {
                kind: 'planet',
                id: p.id,
                label: p.label,
                pos: p.pos,
              };
            }
          }
        }

        // Targetable fleet ships entering anywhere inside the 360° scan zone
        for (let i = 0; i < shipList.length; i++) {
          const s = shipList[i];
          if (!isShipTargetable(s)) continue;
          if (observedFleetId && s.fleetId === observedFleetId) continue;
          const d = s.pos.distanceTo(stationPos);
          if (d <= 14 || d > radarR) continue;
          const score = (d / Math.max(1, radarR)) * (s.isMothership ? 0.85 : 1.0);
          if (score < bestScore) {
            bestScore = score;
            bestTarget = {
              kind: 'ship',
              id: `${s.fleetId}:${s.shipIndex}`,
              label: s.factionName,
              fleetId: s.fleetId,
              shipIndex: s.shipIndex,
              pos: s.pos,
            };
          }
        }
        return bestTarget;
      };

      // Refresh live position for auto-locked target (planet or fleet ship).
      // Handles shipIndex shifts when another ship in the same fleet dies mid-charge,
      // and falls back to the nearest surviving ship in that fleet.
      if (magCannonTracksLocked && magAutoTarget) {
        let foundLive = false;
        if (magAutoTarget.kind === 'planet') {
          for (let i = 0; i < planetsInScan.length; i++) {
            if (planetsInScan[i].id === magAutoTarget.id) {
              magAutoTargetPos.copy(planetsInScan[i].pos);
              foundLive = true;
              break;
            }
          }
        } else if (magAutoTarget.fleetId) {
          const trackFleetId = magAutoTarget.fleetId;
          const matchFromList = (list: StationFleetShipRef[]) => {
            let best: StationFleetShipRef | null = null;
            let bestDistSq = Infinity;
            for (let i = 0; i < list.length; i++) {
              const s = list[i];
              if (s.fleetId !== trackFleetId || s.hp <= 0) continue;
              const dSq = s.pos.distanceToSquared(magAutoTargetPos);
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                best = s;
              }
            }
            return best;
          };
          let matched = matchFromList(ships);
          if (!matched && magCannon.phase() !== 'idle') {
            const farShips = bridge.getFleetShips(stationPos, 480);
            matched = matchFromList(farShips);
          }
          if (matched) {
            magAutoTarget.shipIndex = matched.shipIndex;
            magAutoTargetPos.copy(matched.pos);
            foundLive = true;
          }
        }
        if (!foundLive) {
          magAutoTarget = null;
        }
      }

      _fwd.set(-Math.sin(camYaw), -Math.sin(camPitch) * 0.55, -Math.cos(camYaw)).normalize();
      _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw)).normalize();
      const rawLockedMag = magCannonTracksLocked ? bridge.getLockedTarget?.() ?? null : null;
      const lockedMagIsObserved = Boolean(rawLockedMag && isObservedLockedId(rawLockedMag.id));
      if (lockedMagIsObserved && !magAutoTarget && magCannon.phase() === 'charging') {
        magCannon.cancel();
        magCannonTracksLocked = false;
      }
      const lockedMag = lockedMagIsObserved ? null : rawLockedMag;

      const computeMagAimBasis = (targetPos: THREE.Vector3 | null, fallbackFwd: THREE.Vector3, fallbackRight: THREE.Vector3) => {
        if (targetPos) {
          _magAimDir.copy(targetPos).sub(stationPos);
          if (_magAimDir.lengthSq() > 0.01) {
            _magAimDir.normalize();
          } else {
            _magAimDir.copy(fallbackFwd);
          }
        } else {
          _magAimDir.copy(fallbackFwd);
        }
        _magAimRight.crossVectors(_magAimDir, _magUpY);
        if (_magAimRight.lengthSq() > 1e-4) {
          _magAimRight.normalize();
        } else {
          _magAimRight.copy(fallbackRight);
        }
      };

      const computeMagFocalDist = (targetPos: THREE.Vector3 | null) => {
        if (!targetPos) return STATION_MAG_FOCAL_DIST;
        const d = targetPos.distanceTo(stationPos);
        return d < 26 ? 19.0 : STATION_MAG_FOCAL_DIST;
      };

      // Auto-acquire & fire Magnetic Sphere Cannon at locked targets or targets entering the 360° scan zone,
      // skipping any object currently being observed by the player.
      if (
        config.toggles.magAutoFire &&
        !inTransit &&
        config.zoneMode !== 'safe' &&
        magCannon.phase() === 'idle' &&
        magCannon.cooldownRemaining() <= 0
      ) {
        const rawManualLocked = bridge.getLockedTarget?.() ?? null;
        const manualLocked =
          rawManualLocked && isObservedLockedId(rawManualLocked.id)
            ? null
            : rawManualLocked;
        const autoChoice =
          manualLocked || !allowAutoShipFire
            ? null
            : pickAutoMagTarget(ships, planetsInScan, lastEffectiveRadar);
        if (manualLocked) {
          computeMagAimBasis(manualLocked.pos, _fwd, _right);
          const fDist = computeMagFocalDist(manualLocked.pos);
          if (magCannon.trigger(stationPos, _magAimDir, _magAimRight, manualLocked.pos, 1.8, 46, 22000, fDist)) {
            magCannonTracksLocked = true;
            magAutoTarget = null;
            pushLog(`Pháo từ trường khóa mục tiêu "${manualLocked.label}" — đang tích năng lượng!`, 'info');
          }
        } else if (autoChoice) {
          magAutoTargetPos.copy(autoChoice.pos);
          computeMagAimBasis(magAutoTargetPos, _fwd, _right);
          const fDist = computeMagFocalDist(magAutoTargetPos);
          if (magCannon.trigger(stationPos, _magAimDir, _magAimRight, magAutoTargetPos, 1.8, 46, 22000, fDist)) {
            magCannonTracksLocked = true;
            magAutoTarget = {
              kind: autoChoice.kind,
              id: autoChoice.id,
              label: autoChoice.label,
              fleetId: autoChoice.fleetId,
              shipIndex: autoChoice.shipIndex,
            };
            pushLog(
              autoChoice.kind === 'planet'
                ? `Pháo từ trường khóa hành tinh "${autoChoice.label}" ở giữa vùng quét 360°!`
                : `Pháo từ trường khóa hạm đội "${autoChoice.label}" trong vùng quét 360°!`,
              'info',
            );
          }
        }
      }

      const activeMagTargetPos = lockedMag?.pos ?? (magAutoTarget ? magAutoTargetPos : null);
      computeMagAimBasis(activeMagTargetPos, _fwd, _right);
      const activeMagFocalDist = computeMagFocalDist(activeMagTargetPos);

      const magPhaseNow = magCannon.phase();
      const magDrawingPower =
        (magPhaseNow === 'charging' || magPhaseNow === 'firing') && !rebuilding && !destroyed;
      for (let si = 0; si < 5; si++) magChargingSphereMask[si] = false;
      let magEmittersRef: readonly THREE.Vector3[] | null = null;
      if (magDrawingPower && model.fiveLaserSpheres.length >= 3) {
        const allMuzzles = sampleStationSphereMuzzles();
        for (let si = 0; si < 5; si++) {
          magSphereDotScratch[si].idx = si;
          magSphereDotScratch[si].dot = _v0.copy(allMuzzles[si]).sub(stationPos).dot(_magAimDir);
        }
        magSphereDotScratch.sort((a, b) => b.dot - a.dot);
        for (let k = 0; k < 3; k++) {
          const pickedIdx = magSphereDotScratch[k].idx;
          magChargingSphereMask[pickedIdx] = true;
          magPortalEmitters[k].copy(allMuzzles[pickedIdx]);
        }
        magEmittersRef = magPortalEmitters;
      }

      magCannon.update(
        dt,
        elapsed,
        stationPos,
        _magAimDir,
        _magAimRight,
        {
          onDetonate: (center, radius, dmg) => {
            magCannonTracksLocked = false;
            magAutoTarget = null;
            let blastKills = 0;
            if (bridge.detonateMagneticBlast) {
              blastKills = bridge.detonateMagneticBlast(center, radius, dmg);
            } else {
              for (let s = ships.length - 1; s >= 0; s--) {
                if (ships[s].pos.distanceTo(center) <= radius + ships[s].radius) {
                  if (bridge.damageFleetShip(ships[s].fleetId, ships[s].shipIndex, dmg, ships[s].pos)) {
                    blastKills++;
                  }
                }
              }
            }
            kills += blastKills;
            killStats.magCannon += blastKills;
            pushLog(
              blastKills > 0
                ? `Pháo từ trường phát nổ — đã tiêu diệt ${blastKills} mục tiêu!`
                : 'Pháo từ trường đã phát nổ — hiệu ứng hủy diệt hành tinh!',
              'success',
            );
          },
          onEmitBurst: bridge.emitCollisionBurst,
          onShockwave: bridge.triggerShockwave,
        },
        activeMagTargetPos,
        magEmittersRef,
        activeMagFocalDist,
      );

      // Space Station Homing Missile Salvo Launcher (chasing missiles against hostile fleets!)
      missileSalvoCooldown = Math.max(0, missileSalvoCooldown - dt);
      missileSalvoLogCooldown = Math.max(0, missileSalvoLogCooldown - dt);
      if (
        bridge.launchStationHomingMissile &&
        !inTransit &&
        allowAutoShipFire &&
        missileSalvoCooldown <= 0
      ) {
        const missileRange = Math.max(lastEffectiveRadar + 24, 165);
        const missileRangeSq = missileRange * missileRange;
        const mTargets: StationFleetShipRef[] = [];
        for (let si = 0; si < ships.length; si++) {
          const s = ships[si];
          if (!isShipTargetable(s)) continue;
          if (s.pos.distanceToSquared(stationPos) <= missileRangeSq) {
            mTargets.push(s);
          }
        }
        if (mTargets.length > 0) {
          mTargets.sort((a, b) => a.pos.distanceToSquared(stationPos) - b.pos.distanceToSquared(stationPos));
          const tLv = config.upgrades.turrets;
          const salvoCount = Math.min(6, 2 + Math.floor(tLv * 0.8));
          const mDmg = 680 + tLv * 210;
          let launched = 0;
          for (let m = 0; m < salvoCount; m++) {
            const tgt = mTargets[m % mTargets.length];
            const ang = (m / salvoCount) * Math.PI * 2 + elapsed * 0.4;
            _v0.set(
              stationPos.x + Math.cos(ang) * 7.8,
              stationPos.y + 3.6 + (m % 2) * 1.4,
              stationPos.z + Math.sin(ang) * 7.8,
            );
            if (bridge.launchStationHomingMissile(_v0, tgt.fleetId, tgt.shipIndex, mDmg)) {
              launched++;
            }
          }
          if (launched > 0) {
            missileSalvoCooldown = Math.max(1.35, 2.75 - (tLv - 1) * 0.3);
            if (missileSalvoLogCooldown <= 0) {
              missileSalvoLogCooldown = 16.0;
              pushLog(`Trạm phóng loạt ${launched} tên lửa đuổi theo mục tiêu!`, 'info');
            }
          }
        }
      }

      // Focused defense scan range for Flying Fortresses around the station perimeter
      const fortressScanRange = Math.max(scanRange * 1.12, lastEffectiveRadar + 48, 138);
      const fortressShips = bridge.getFleetShips(stationPos, fortressScanRange);
      // Update 5 orbiting Flying Fortresses (with 3 energy shields, dorsal laser, 4 radial plasma cannons, quad turret), 3 Strike Fleets & 3 Patrol Squads
      fortressSystem.update(
        dt,
        elapsed,
        stationPos,
        lastEffectiveRadar,
        deployed && !destroyed && !rebuilding && !inTransit,
        allowAutoShipFire || allowAutoIntercept,
        fortressShips,
        isShipTargetable,
        observedTargetId,
      );

      // Black hole gravitational pull + heavy accretion disk erosion & destruction
      diskErosionActive = false;
      if (!inTransit) {
        const checkBhDisk = (bPos: THREE.Vector3, bHor: number) => {
          if (destroyed) return;
          _v0.copy(stationPos).sub(bPos);
          const dist = _v0.length();
          const pullOuterR = Math.max(58, bHor * 13.5);
          const diskOuterR = Math.max(46, bHor * 11.2);
          const nearPlane = Math.abs(_v0.y) < Math.max(24, bHor * 5.2);
          if (dist < pullOuterR) {
            if (dist > 0.001) _v0.divideScalar(dist);
            else _v0.set(1, 0, 0);
            _v1.copy(_v0).negate(); // inward direction toward black hole center
            const inDisk = dist < diskOuterR && nearPlane;
            const pullProx = THREE.MathUtils.clamp(1 - dist / pullOuterR, 0.08, 1.0);
            // Gradual inward gravity pull so the player has clear reaction time to thrust or jump away
            const pullAccel = (1.6 + pullProx * 8.2) * (inDisk ? 1.25 : 0.65);
            stationVel.addScaledVector(_v1, pullAccel * dt);
            const driftIn = (inDisk ? 0.55 + pullProx * 2.1 : 0.14 + pullProx * 0.52) * dt;
            stationPos.addScaledVector(_v1, driftIn);
            model.root.position.copy(stationPos);

            // Event horizon consumption = immediate catastrophic destruction
            if (dist <= Math.max(bHor * 1.65, 8.5)) {
              triggerStationDestroyed('lực hút hố đen');
              return;
            }

            if (inDisk) {
              diskErosionActive = true;
              const prox = THREE.MathUtils.clamp(1 - dist / diskOuterR, 0.14, 1.0);
              const dps = 850 + prox * 2600;
              // Scatter strike points on the shield dome facing the black hole
              _v2.set(
                _v1.x + (Math.random() - 0.5) * 0.65,
                _v1.y + (Math.random() - 0.5) * 0.45,
                _v1.z + (Math.random() - 0.5) * 0.65,
              ).normalize();
              const hitWorld = _v3.copy(stationPos).addScaledVector(_v2, 15.8);
              erodeShieldCellsAt(_v2, (58 + prox * 155) * dt * 7.2, 2);
              // Drain shield rapidly; once broken, black hole rips hull & core straight to destruction
              if (config.toggles.stationShield && shieldHp > 0) {
                shieldHp = Math.max(0, shieldHp - dps * dt);
                shieldRegenDelay = 4.6;
                triggerShieldRipple(_v2);
              } else {
                const diskHullMult = getHullArmorDamageMult(getHullArmorPct300());
                const diskCoreMult = getHullArmorDamageMult(getCorePct300());
                hullHp = Math.max(0, hullHp - dps * 0.85 * diskHullMult * dt);
                coreHp = Math.max(0, coreHp - dps * 0.58 * diskCoreMult * dt);
                if (localHitFxTimer <= 0) {
                  localHitFxTimer = 0.16;
                  bridge.triggerExplosion(hitWorld, 0.9, 0xf97316);
                }
              }
              diskErosionSparkTimer -= dt;
              if (diskErosionSparkTimer <= 0) {
                diskErosionSparkTimer = 0.08;
                bridge.emitCollisionBurst(hitWorld, 1.0, 0.62, 0.18, 8, 3.8, 0.38);
              }
              if (hullHp <= 0 || coreHp <= 0) {
                triggerStationDestroyed('hố đen và đĩa bồi tụ');
              }
            }
          }
        };
        if (bhActive) checkBhDisk(bhPos, bhHorizon);
        if (!destroyed && bridge.getExtraBlackHoles) {
          const extras = bridge.getExtraBlackHoles();
          for (let bi = 0; bi < extras.length && !destroyed; bi++) {
            checkBhDisk(extras[bi].pos, extras[bi].horizon);
          }
        }
        if (diskErosionActive && !destroyed && Math.random() < 0.03) {
          pushLog('Cảnh báo nguy kịch: Lực hút hố đen đang kéo trạm và phá hủy giáp!', 'alert');
        }
      }

      const sdActive = updateShieldDrones(dt, elapsed, weldCursorRef);
      updateRepairAndShields(dt, hangarRes.repairActive);
      updatePower(dt, firingTurrets, thrustMag, sdActive, hangarRes.activeTotal);

      // Update glowing energy tether beam when Linked with the Player Ship
      playerLinkedActive = false;
      const pShipPos = !inTransit && config.playerRelation === 'linked' ? bridge.getPlayerShipPos?.() ?? null : null;
      if (pShipPos) {
        _linkDir.copy(pShipPos).sub(stationPos);
        const linkLen = _linkDir.length();
        if (linkLen > 0.5 && linkLen <= 145) {
          playerLinkedActive = true;
          const pulse = 0.85 + 0.15 * Math.sin(elapsed * 6.5);
          playerLinkCore.visible = true;
          playerLinkSheath.visible = true;
          playerLinkCore.position.copy(stationPos).addScaledVector(_linkDir, 0.5);
          playerLinkSheath.position.copy(playerLinkCore.position);
          _linkDir.divideScalar(linkLen);
          _linkQuat.setFromUnitVectors(_linkUpY, _linkDir);
          playerLinkCore.quaternion.copy(_linkQuat);
          playerLinkSheath.quaternion.copy(_linkQuat);
          playerLinkCore.scale.set(0.24 * pulse, linkLen, 0.24 * pulse);
          playerLinkSheath.scale.set(0.68 * pulse, linkLen, 0.68 * pulse);
          playerLinkCoreMat.opacity = 0.65 + 0.25 * Math.sin(elapsed * 9.0);
          playerLinkSheathMat.opacity = 0.24 + 0.12 * Math.cos(elapsed * 5.0);
          bridge.onLinkedRepairPlayer?.(dt);
        } else {
          playerLinkCore.visible = false;
          playerLinkSheath.visible = false;
        }
      } else {
        playerLinkCore.visible = false;
        playerLinkSheath.visible = false;
      }

      // Cleanly hide escort drones, hangar craft, and energy links across the active rift plane
      linkLines.visible = !inTransit;
      if (inTransit) {
        if (jumpPhase === 'transit') {
          for (let i = 0; i < shieldDrones.length; i++) shieldDrones[i].rig.root.visible = false;
          for (let i = 0; i < hangarCrafts.length; i++) hangarCrafts[i].rig.root.visible = false;
        } else {
          const isEnter = jumpPhase === 'entering';
          const riftOrigin = isEnter ? entryRiftPos : exitRiftPos;
          for (let i = 0; i < shieldDrones.length; i++) {
            const d = shieldDrones[i];
            if (!d.rig.root.visible) continue;
            const side = _v0.copy(d.pos).sub(riftOrigin).dot(jumpDir);
            if (isEnter ? side > 0.25 : side < -0.25) d.rig.root.visible = false;
          }
          for (let i = 0; i < hangarCrafts.length; i++) {
            const c = hangarCrafts[i];
            if (!c.rig.root.visible) continue;
            const side = _v0.copy(c.pos).sub(riftOrigin).dot(jumpDir);
            if (isEnter ? side > 0.25 : side < -0.25) c.rig.root.visible = false;
          }
        }
      }

      weldGeo.setDrawRange(0, inTransit ? 0 : weldCursorRef.v * 2);
      weldAttr.needsUpdate = true;
    }

    // 5B. Update 5 small spherical laser emitters + 5-beam special portal & combat vortex
    // Runs smoothly outside the dt>0 gate so manual combat vortex always animates & beams never get stuck.
    const isFiveBeamPortalActive = (config.portalStyle ?? 'default') === 'portal_5beam';
    const vortexDt = Math.max(0, dt > 0 ? dt : camDt);
    if (vortexCooldown > 0 && !rebuilding && !destroyed) {
      vortexCooldown = Math.max(0, vortexCooldown - vortexDt);
    }

    // Portal beams turn OFF immediately once opening completes (NO beams while flying into portal!)
    const firingPortalBeams = isFiveBeamPortalActive && jumpPhase === 'opening';
    const firingVortexBeams = vortexPhase === 'opening' || vortexPhase === 'pulling';
    const spheresLit = firingPortalBeams || firingVortexBeams;
    const magPhaseVisual = magCannon.phase();
    const magChargingVisual =
      (magPhaseVisual === 'charging' || magPhaseVisual === 'firing') && !rebuilding && !destroyed;
    for (let i = 0; i < model.fiveLaserSpheres.length; i++) {
      const sp = model.fiveLaserSpheres[i];
      const magLit = magChargingVisual && magChargingSphereMask[i];
      const breath = 0.85 + 0.15 * Math.sin(elapsed * 3.4 + i * 1.25);
      if (magLit) {
        // Energized cyan-violet charge-up pulse on the 3 spheres feeding the Magnetic Sphere Cannon
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 26 + i * 1.7);
        sp.orbMat.color.setHex(pulse > 0.55 ? 0xe0f2fe : 0x38bdf8);
        sp.orbMesh.scale.setScalar(1.48 + 0.28 * pulse);
        sp.haloMat.color.setHex(0x8b5cf6);
        sp.haloMesh.scale.setScalar(2.45 + 0.45 * pulse);
        sp.haloMat.opacity = 0.72 + 0.22 * pulse;
      } else if (spheresLit) {
        sp.orbMat.color.set(config.accentHex);
        sp.haloMat.color.setHex(0xa855f7);
        sp.orbMesh.scale.setScalar(1.32 + 0.16 * Math.sin(elapsed * 18 + i));
        sp.haloMesh.scale.setScalar(1.85 + 0.25 * Math.sin(elapsed * 14 + i));
        sp.haloMat.opacity = 0.72;
      } else {
        sp.orbMat.color.set(config.accentHex);
        sp.haloMat.color.setHex(0xa855f7);
        sp.orbMesh.scale.setScalar(0.95 * breath);
        sp.haloMesh.scale.setScalar(1.1 * breath);
        sp.haloMat.opacity = 0.26 * breath;
      }
    }

    if (isFiveBeamPortalActive && jumpPhase !== 'idle' && !rebuilding && !destroyed) {
      const muzzles = sampleStationSphereMuzzles();
      if (entryRift.open > 0.005) {
        const beamP =
          jumpPhase === 'opening'
            ? Math.min(1, Math.max(0.08, entryRift.open * 1.55))
            : 0;
        fiveBeamEntryRig.update(
          beamP > 0 ? muzzles : [],
          entryRiftPos,
          _v0.copy(jumpDir).negate(),
          entryRift.open,
          beamP,
          42.0,
          elapsed,
          false,
          jumpPhase === 'transit' || entryRift.closingOnly,
        );
      } else {
        fiveBeamEntryRig.hide();
      }
      if (exitRift.open > 0.005) {
        fiveBeamExitRig.update(
          [],
          exitRiftPos,
          jumpDir,
          exitRift.open,
          0,
          42.0,
          elapsed,
          false,
          jumpPhase === 'closing',
        );
      } else {
        fiveBeamExitRig.hide();
      }
    } else {
      fiveBeamEntryRig.hide();
      fiveBeamExitRig.hide();
    }

    // Combat 5-beam vortex rift: fixed 3D orientation (never rotates with camera!), same style as travel portal, size 19u
    if (vortexPhase !== 'idle' && !rebuilding && !destroyed) {
      vortexTimer += vortexDt;
      const lockedNow = bridge.getLockedTarget?.() ?? null;
      if (lockedNow && (vortexPhase === 'opening' || vortexPhase === 'pulling')) {
        _v0.copy(lockedNow.pos).add(vortexSideOffset);
        vortexTargetPos.lerp(_v0, Math.min(1, Math.max(0.04, vortexDt * 7.5)));
      }

      const muzzles = sampleStationSphereMuzzles();
      const vortexRadius = 19.0;
      if (vortexPhase === 'opening') {
        const t = Math.min(1, vortexTimer / VORTEX_OPEN_DUR);
        fiveBeamVortexRig.update(
          muzzles,
          vortexTargetPos,
          _vortexLookDir,
          smoothstep01(t),
          Math.min(1, Math.max(0.18, t * 1.9)),
          vortexRadius,
          elapsed,
          false,
          false,
        );
        if (t >= 1) {
          vortexPhase = 'pulling';
          vortexTimer = 0;
          bridge.triggerShockwave(vortexTargetPos, 0xa855f7, 26, 0.8);
          pushLog('Vết nứt 5 tia đã mở bên cạnh mục tiêu — đang hút vào trong!', 'success');
        }
      } else if (vortexPhase === 'pulling') {
        const t = Math.min(1, vortexTimer / VORTEX_PULL_DUR);
        fiveBeamVortexRig.update(
          muzzles,
          vortexTargetPos,
          _vortexLookDir,
          1.0,
          0.95,
          vortexRadius,
          elapsed,
          false,
          false,
        );
        const effDt = dt > 0 ? dt : vortexDt;
        if (effDt > 0 && bridge.applyVortexPullAndDamage) {
          const vKills = bridge.applyVortexPullAndDamage(
            vortexTargetPos,
            58.0,
            10.5,
            6800.0,
            effDt,
          );
          if (vKills > 0) {
            kills += vKills;
            killStats.vortex += vKills;
          }
        }
        if (t >= 1) {
          vortexPhase = 'closing';
          vortexTimer = 0;
        }
      } else if (vortexPhase === 'closing') {
        const t = Math.min(1, vortexTimer / VORTEX_CLOSE_DUR);
        fiveBeamVortexRig.update(
          [],
          vortexTargetPos,
          _vortexLookDir,
          1.0 - t,
          0,
          vortexRadius,
          elapsed,
          false,
          true,
        );
        if (t >= 1) {
          vortexPhase = 'idle';
          vortexTimer = 0;
          fiveBeamVortexRig.hide();
        }
      }
    } else if (vortexPhase !== 'idle') {
      vortexPhase = 'idle';
      vortexTimer = 0;
      fiveBeamVortexRig.hide();
    } else {
      fiveBeamVortexRig.hide();
    }

    // 5C. Automatic upgrades unlocked when the station destroys enough enemies
    if (kills < lastAutoUpgradeKillsSeen) {
      lastAutoUpgradeKillsSeen = kills;
    } else if (kills > lastAutoUpgradeKillsSeen) {
      const killDelta = kills - lastAutoUpgradeKillsSeen;
      lastAutoUpgradeKillsSeen = kills;
      const hasUpgradeable = STATION_UPGRADE_META.some(
        (m) => (config.upgrades[m.id] ?? 1) < STATION_MAX_LEVEL,
      );
      if (!hasUpgradeable) {
        autoUpgradeKillCredit = 0;
      } else {
        const pickSituationalBranch = () => {
          const hullPct300Now = getHullArmorPct300();
          const coreFracNow = coreMaxHp > 0 ? coreHp / coreMaxHp : 1;
          const shieldFracNow = shieldMaxHp > 0 ? shieldHp / shieldMaxHp : 1;
          const pickFromList = (
            ids: ReadonlyArray<keyof PersonalStationConfig['upgrades']>,
          ) => {
            let best: (typeof STATION_UPGRADE_META)[number] | null = null;
            let bestLv = STATION_MAX_LEVEL;
            for (let i = 0; i < ids.length; i++) {
              const id = ids[i];
              const lv = config.upgrades[id] ?? 1;
              if (lv < bestLv) {
                const meta = STATION_UPGRADE_META.find((m) => m.id === id);
                if (meta) {
                  bestLv = lv;
                  best = meta;
                }
              }
            }
            return best;
          };

          if (coreFracNow < 0.65 || hullPct300Now <= 200) {
            const pick = pickFromList(['hull_armor', 'reactor_core', 'repair_drones']);
            if (pick) return pick;
          }
          if (shieldFracNow < 0.62 || shieldCellIntegrity < 72) {
            const pick = pickFromList(['station_shield', 'shield_drones', 'reactor_core']);
            if (pick) return pick;
          }
          if (lowPowerBrownout || powerDemandMw > powerOutputMw * 0.88) {
            const pick = pickFromList(['reactor_core', 'repair_drones', 'automation']);
            if (pick) return pick;
          }
          if (
            lastThreatLevel === 'critical' ||
            lastThreatLevel === 'combat' ||
            lastSensorCounts.hostile >= 2
          ) {
            const pick = pickFromList(['turrets', 'shield_drones', 'automation', 'hangar']);
            if (pick) return pick;
          }
          if (stationVel.lengthSq() > 4) {
            const pick = pickFromList(['engines', 'radar', 'automation']);
            if (pick) return pick;
          }

          let chosen = STATION_UPGRADE_META[0];
          let lowestLv = STATION_MAX_LEVEL;
          for (let i = 0; i < STATION_UPGRADE_META.length; i++) {
            const m = STATION_UPGRADE_META[i];
            const lv = config.upgrades[m.id] ?? 1;
            if (lv < lowestLv) {
              lowestLv = lv;
              chosen = m;
            }
          }
          return lowestLv < STATION_MAX_LEVEL ? chosen : null;
        };

        autoUpgradeKillCredit += killDelta;
        let upgradedAny = false;
        while (autoUpgradeKillCredit >= AUTO_UPGRADE_KILL_STEP) {
          const chosen = pickSituationalBranch();
          if (!chosen) {
            autoUpgradeKillCredit = 0;
            break;
          }
          const curLv = config.upgrades[chosen.id] ?? 1;
          const nextLv = Math.min(STATION_MAX_LEVEL, curLv + 1);
          config.upgrades[chosen.id] = nextLv;
          autoUpgradeKillCredit -= AUTO_UPGRADE_KILL_STEP;
          upgradedAny = true;
          pushLog(
            `Tiêu diệt đủ ${AUTO_UPGRADE_KILL_STEP} địch — tự động nâng cấp "${chosen.label}" lên Cấp ${nextLv} theo tình hình hiện tại!`,
            'success',
          );
        }
        if (upgradedAny) {
          recomputeStats(true);
          syncTurretVisibility();
          fortressSystem.syncAppearance(config.accentHex, config);
          bridge.onUpgradesChange?.({ ...config.upgrades });
        }
      }
    } else if (
      autoUpgradeKillCredit > 0 &&
      !STATION_UPGRADE_META.some((m) => (config.upgrades[m.id] ?? 1) < STATION_MAX_LEVEL)
    ) {
      autoUpgradeKillCredit = 0;
    }

    // 6. Throttled telemetry emission (~4 Hz)
    telemetryAccum += camDt;
    if (telemetryAccum >= 0.25) {
      telemetryAccum = 0;
      emitTelemetry(bhPos);
    }
  };

  // Input handlers
  const handlePointerDown = (
    e: PointerEvent,
    _camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
  ) => {
    if (e.button === 0 || e.button === 2) {
      dragging = true;
      dragMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      const rect = dom.getBoundingClientRect();
      pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      hasPointerAim = true;
    }
  };

  const handlePointerMove = (
    e: PointerEvent,
    dom: HTMLElement,
    _camera: THREE.PerspectiveCamera,
  ) => {
    const rect = dom.getBoundingClientRect();
    pointerNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    hasPointerAim = true;

    if (dragging) {
      if (e.buttons === 0) {
        dragging = false;
        dragMoved = false;
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if ((e.clientX - downX) ** 2 + (e.clientY - downY) ** 2 > 20) {
        dragMoved = true;
      }
      camYawGoal -= dx * 0.0056;
      camPitchGoal = THREE.MathUtils.clamp(camPitchGoal + dy * 0.0048, -1.28, 1.32);
      dom.style.cursor = 'grabbing';
    } else {
      dom.style.cursor = config.fireMode === 'auto' ? 'grab' : 'crosshair';
    }
  };

  const handlePointerUp = (e: PointerEvent) => {
    const wasDragged = dragMoved;
    dragging = false;
    dragMoved = false;
    if (e.button === 0 && !wasDragged && config.fireMode !== 'auto') {
      manualBurstTimer = 0.65;
    }
  };

  const setPointerUpGlobal = () => {
    dragging = false;
    dragMoved = false;
  };

  const handleWheel = (deltaY: number) => {
    const factor = deltaY > 0 ? 1.1 : 0.91;
    camDistGoal = THREE.MathUtils.clamp(camDistGoal * factor, 10.5, 165);
  };

  const handleKeyDown = (code: string): boolean => {
    if (code === 'Space') {
      spaceHeld = true;
      if (config.fireMode !== 'auto') manualBurstTimer = 0.35;
      return true;
    }
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'KeyQ' ||
      code === 'KeyE' ||
      code === 'KeyX' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      keys.add(code);
      return true;
    }
    return false;
  };

  const handleKeyUp = (code: string) => {
    keys.delete(code);
    if (code === 'Space') spaceHeld = false;
  };

  const clearInput = () => {
    keys.clear();
    dragging = false;
    dragMoved = false;
    spaceHeld = false;
    manualBurstTimer = 0;
  };

  const syncConfig = (next: PersonalStationConfig) => {
    const prev = config;
    config = structuredClone(next);
    const partsChanged =
      prev.stationParts?.hull !== config.stationParts?.hull ||
      prev.stationParts?.wings !== config.stationParts?.wings ||
      prev.stationParts?.spire !== config.stationParts?.spire ||
      prev.stationParts?.shield !== config.stationParts?.shield;
    const appearanceChanged =
      prev.architecture !== config.architecture ||
      prev.armorFinishId !== config.armorFinishId ||
      prev.accentHex !== config.accentHex ||
      prev.engineSkin !== config.engineSkin ||
      prev.engineBurnStyle !== config.engineBurnStyle ||
      prev.stationGlowBrightness !== config.stationGlowBrightness ||
      partsChanged;
    if (appearanceChanged) {
      model.applyAppearance(
        config.architecture,
        config.armorFinishId,
        config.accentHex,
        isSoftwareGl,
        config.stationParts,
        config.engineSkin,
        config.engineBurnStyle,
        config.stationGlowBrightness ?? 1.0,
      );
      const ac = new THREE.Color(config.accentHex);
      (entryRift.coreMat.uniforms.uColor.value as THREE.Color).copy(ac);
      (exitRift.coreMat.uniforms.uColor.value as THREE.Color).copy(ac);
      entryRift.ringMats[0].color.copy(ac);
      exitRift.ringMats[0].color.copy(ac);
      entryRift.variants.setAccent(config.accentHex);
      exitRift.variants.setAccent(config.accentHex);
    }
    if (prev.shieldDroneSkin !== config.shieldDroneSkin) {
      const nextSkin = config.shieldDroneSkin ?? 'default';
      for (let i = 0; i < shieldDrones.length; i++) {
        model.applyShieldDroneSkin(shieldDrones[i].rig, nextSkin);
      }
    }
    if (prev.navMode !== config.navMode) {
      if (
        config.navMode === 'free_drift' ||
        config.navMode === 'circle_sweep' ||
        config.navMode === 'border_patrol' ||
        config.navMode === 'core_spin'
      ) {
        patrolAnchorPos.copy(stationPos);
        freeDriftTarget.copy(stationPos);
        freeDriftTimer = 0;
        if (config.navMode === 'core_spin') {
          coreSpinYaw = model.structureRoot.rotation.y;
        }
      }
    }
    if (prev.powerMode !== config.powerMode) {
      if (emergencyCoreAutoActive && coreMaxHp > 0 && coreHp < coreMaxHp - 0.5) {
        effectivePowerMode = 'emergency';
      } else {
        effectivePowerMode = config.powerMode;
        if (config.powerMode !== 'emergency' && coreMaxHp > 0 && coreHp >= coreMaxHp - 0.5) {
          emergencyCoreAutoActive = false;
        }
      }
    }
    if (prev.playerRelation !== config.playerRelation) {
      applyPlayerRelationInternal(config.playerRelation ?? 'ally', false);
    }
    if (prev.toggles.magAutoFire !== config.toggles.magAutoFire) {
      if (!config.toggles.magAutoFire) {
        magAutoTarget = null;
        magCannonTracksLocked = false;
        pushLog('Đã TẮT tự khóa & bắn Pháo từ trường.', 'info');
      } else {
        pushLog('Đã BẬT tự khóa & bắn Pháo từ trường (nạp 10s).', 'success');
      }
    }
    fortressSystem.syncAppearance(config.accentHex, config);
    recomputeStats(true);
    syncTurretVisibility();
    if (jumpPhase === 'idle') syncZoneRingVisuals();
  };

  const handleCommand = (
    cmd: StationCommand,
    camera: THREE.PerspectiveCamera,
    bhPos: THREE.Vector3,
    bhHorizon: number,
  ) => {
    switch (cmd.type) {
      case 'set_camera':
        applyCameraPreset(cmd.preset, bhPos, false);
        break;
      case 'deploy':
        deployStation(camera, bhPos, bhHorizon, true);
        break;
      case 'stow':
        stowStation(bhPos);
        break;
      case 'stop':
        if (stationVel.lengthSq() > 0.25) {
          brakePulseVec.copy(stationVel).normalize().negate();
          brakePulseTimer = 0.45;
        }
        stationVel.set(0, 0, 0);
        pushLog('Đã phanh quán tính — dừng trạm.', 'info');
        break;
      case 'anchor_here':
        if (stationVel.lengthSq() > 0.25) {
          brakePulseVec.copy(stationVel).normalize().negate();
          brakePulseTimer = 0.45;
        }
        stationVel.set(0, 0, 0);
        config.navMode = 'anchor';
        pushLog('Đã neo cố định vị trí trạm.', 'info');
        break;
      case 'reposition_near_bh':
        if (jumpPhase !== 'idle') resetJumpPortal(true);
        placeSafelyNearBh(bhPos, bhHorizon);
        warpAnim = 1.0;
        applyCameraPreset(cameraPreset, bhPos, true);
        updateCameraImmediate(camera);
        pushLog('Đã dịch chuyển trạm về quỹ đạo an toàn quanh hố đen.', 'info');
        break;
      case 'open_jump_portal':
        startJumpPortal(cmd.destination ?? 'forward', bhPos, bhHorizon, cmd.spec);
        break;
      case 'cancel_jump_portal':
        cancelJumpPortal();
        break;
      case 'set_player_relation':
        applyPlayerRelationInternal(cmd.relation, true);
        break;
      case 'fire_magnetic_sphere': {
        if (!deployed || rebuilding || destroyed || jumpPhase !== 'idle') break;
        _fwd.set(-Math.sin(camYaw), -Math.sin(camPitch) * 0.55, -Math.cos(camYaw)).normalize();
        _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw)).normalize();
        // Priority: locked selected target -> manual reticle -> planet in middle of 360° scan zone or fleet in scan zone -> forward 380u
        const MAG_MAX_RANGE = 380;
        const aimPt = _v5.copy(stationPos).addScaledVector(_fwd, MAG_MAX_RANGE);
        let useLocked = false;
        let nextAuto: typeof magAutoTarget = null;
        let lockLabel: string | null = null;
        const lockedTarget = bridge.getLockedTarget?.() ?? null;
        if (lockedTarget) {
          aimPt.copy(lockedTarget.pos);
          useLocked = true;
          lockLabel = lockedTarget.label;
        } else {
          const scanR = Math.max(lastEffectiveRadar, config.zoneRadii[config.zoneMode]);
          const planetBand = Math.max(28, scanR * 0.58);
          const nearShips = bridge.getFleetShips(stationPos, scanR);
          const nearPlanets = bridge.getPlanets?.(stationPos, scanR) ?? [];

          if (config.fireMode === 'manual') {
            aimPt.copy(manualAimWorld);
            const nearManualShips = bridge.getFleetShips(manualAimWorld, 18);
            const nearManualPlanets = bridge.getPlanets?.(manualAimWorld, 24) ?? [];
            if (nearManualShips.length === 0 && nearManualPlanets.length === 0) {
              _v2.copy(manualAimWorld).sub(stationPos);
              if (_v2.lengthSq() > 0.01) {
                _v2.normalize();
                aimPt.copy(stationPos).addScaledVector(_v2, MAG_MAX_RANGE);
              }
            } else if (nearManualShips.length > 0) {
              let bestShip = nearManualShips[0];
              let bestShipD = bestShip.pos.distanceToSquared(manualAimWorld);
              for (let i = 1; i < nearManualShips.length; i++) {
                const cand = nearManualShips[i];
                const dSq = cand.pos.distanceToSquared(manualAimWorld);
                if (
                  (isShipTargetable(cand) && !isShipTargetable(bestShip)) ||
                  (isShipTargetable(cand) === isShipTargetable(bestShip) && dSq < bestShipD)
                ) {
                  bestShip = cand;
                  bestShipD = dSq;
                }
              }
              aimPt.copy(bestShip.pos);
              useLocked = true;
              nextAuto = {
                kind: 'ship',
                id: `${bestShip.fleetId}:${bestShip.shipIndex}`,
                label: bestShip.factionName,
                fleetId: bestShip.fleetId,
                shipIndex: bestShip.shipIndex,
              };
              lockLabel = bestShip.factionName;
            } else if (nearManualPlanets.length > 0) {
              const p = nearManualPlanets[0];
              aimPt.copy(p.pos);
              useLocked = true;
              nextAuto = { kind: 'planet', id: p.id, label: p.label };
              lockLabel = p.label;
            }
          } else {
            let bestScore = Infinity;
            for (let i = 0; i < nearPlanets.length; i++) {
              const p = nearPlanets[i];
              const d = p.pos.distanceTo(stationPos);
              if (d > Math.max(12, p.radius + 6) && d - p.radius <= planetBand) {
                const score = (d / Math.max(1, planetBand)) * 0.92;
                if (score < bestScore) {
                  bestScore = score;
                  aimPt.copy(p.pos);
                  useLocked = true;
                  nextAuto = { kind: 'planet', id: p.id, label: p.label };
                  lockLabel = p.label;
                }
              }
            }
            for (let i = 0; i < nearShips.length; i++) {
              const s = nearShips[i];
              if (!isShipTargetable(s)) continue;
              const d = s.pos.distanceTo(stationPos);
              if (d > 14 && d <= scanR) {
                const score = (d / Math.max(1, scanR)) * (s.isMothership ? 0.85 : 1.0);
                if (score < bestScore) {
                  bestScore = score;
                  aimPt.copy(s.pos);
                  useLocked = true;
                  nextAuto = {
                    kind: 'ship',
                    id: `${s.fleetId}:${s.shipIndex}`,
                    label: s.factionName,
                    fleetId: s.fleetId,
                    shipIndex: s.shipIndex,
                  };
                  lockLabel = s.factionName;
                }
              }
            }
          }
        }
        _magAimDir.copy(aimPt).sub(stationPos);
        if (_magAimDir.lengthSq() > 0.01) {
          _magAimDir.normalize();
        } else {
          _magAimDir.copy(_fwd);
        }
        _magAimRight.crossVectors(_magAimDir, _magUpY);
        if (_magAimRight.lengthSq() > 1e-4) {
          _magAimRight.normalize();
        } else {
          _magAimRight.copy(_right);
        }
        const manualFocalDist = aimPt.distanceTo(stationPos) < 26 ? 19.0 : STATION_MAG_FOCAL_DIST;
        if (magCannon.trigger(stationPos, _magAimDir, _magAimRight, aimPt, 1.8, 46, 22000, manualFocalDist)) {
          magCannonTracksLocked = useLocked;
          magAutoTarget = nextAuto;
          if (nextAuto) magAutoTargetPos.copy(aimPt);
          pushLog(
            lockLabel
              ? `Pháo từ trường khóa mục tiêu "${lockLabel}" — đang tích năng lượng!`
              : 'Pháo từ trường đang tích tụ năng lượng hình cầu!',
            'info',
          );
        }
        break;
      }
      case 'launch_all_hangar': {
        const mx = getHangarMaxByType(config.upgrades.hangar, config.upgrades.repair_drones);
        for (const m of STATION_HANGAR_META) {
          config.hangarGroups[m.id] = { desiredCount: mx[m.id], order: 'patrol' };
        }
        pushLog('Lệnh xuất kích toàn bộ phi đội phòng thủ!', 'success');
        break;
      }
      case 'recall_all_hangar':
        for (const m of STATION_HANGAR_META) {
          config.hangarGroups[m.id] = { ...config.hangarGroups[m.id], order: 'recall' };
        }
        pushLog('Đang thu hồi toàn bộ tàu về khoang hangar.', 'info');
        break;
      case 'manual_fire_burst':
        manualBurstTimer = 0.85;
        break;
      case 'rebuild_station': {
        if (!deployed) {
          deployStation(camera, bhPos, bhHorizon, false);
          break;
        }
        if (rebuilding) break;
        if (stationPos.distanceTo(bhPos) < Math.max(bhHorizon * 3.0, 26)) {
          placeSafelyNearBh(bhPos, bhHorizon);
        }
        destroyed = false;
        rebuilding = true;
        rebuildTimer = REBUILD_DURATION;
        warpAnim = 0;
        stationVel.set(0, 0, 0);
        hostileFleetIds.clear();
        pushLog('Đang khởi động tái tạo thủ công Trạm Không Gian...', 'info');
        break;
      }
      case 'emergency_repair':
        triggerEmergencyRepair(false);
        break;
      case 'dispatch_unit':
        if (deployed && !destroyed && !rebuilding) {
          fortressSystem.dispatchUnit(
            cmd.unitKind,
            cmd.index,
            cmd.targetKind,
            cmd.targetId,
            cmd.targetLabel,
          );
        }
        break;
      case 'recall_unit':
        fortressSystem.recallUnit(cmd.unitKind, cmd.index);
        break;
      case 'recall_all_units':
        fortressSystem.recallAllUnits();
        break;
      case 'fire_five_beam_vortex': {
        if (!deployed || rebuilding || destroyed || jumpPhase !== 'idle') break;
        if ((config.portalStyle ?? 'default') === 'portal_5beam') {
          pushLog('Đang ở chế độ Cổng 5 Tia — hãy chọn kiểu cổng khác để bắn hút kẻ địch.', 'warn');
          break;
        }
        if (vortexPhase !== 'idle' || vortexCooldown > 0) break;
        const lockedTarget = bridge.getLockedTarget?.() ?? null;
        if (!lockedTarget) {
          pushLog('Cần khóa mục tiêu thủ công (hạm đội hoặc hành tinh) trước khi xé không gian!', 'warn');
          break;
        }
        // Compute side offset perpendicular to station -> target so portal opens BESIDE target
        _v0.copy(lockedTarget.pos).sub(stationPos);
        _v0.y = 0;
        if (_v0.lengthSq() < 0.01) _v0.set(1, 0, 0);
        else _v0.normalize();
        const sideDirX = -_v0.z;
        const sideDirZ = _v0.x;
        const targetInfo = lockedTarget.id
          ? bridge.getPlanetTargetInfo?.(lockedTarget.id) ?? null
          : null;
        const sideDist = targetInfo ? Math.max(20.0, targetInfo.radius + 17.5) : 21.0;
        vortexSideOffset.set(sideDirX * sideDist, 2.0, sideDirZ * sideDist);
        vortexTargetPos.copy(lockedTarget.pos).add(vortexSideOffset);
        // Freeze portal facing direction in 3D space (pointing back toward station, never billboarded to camera!)
        _vortexLookDir.copy(stationPos).sub(vortexTargetPos);
        _vortexLookDir.y *= 0.25;
        if (_vortexLookDir.lengthSq() < 0.001) _vortexLookDir.set(0, 0, 1);
        else _vortexLookDir.normalize();
        vortexPhase = 'opening';
        vortexTimer = 0;
        vortexCooldown = VORTEX_COOLDOWN_MAX;
        pushLog(`5 cầu laser khóa "${lockedTarget.label}" — mở cổng bên cạnh để hút!`, 'info');
        break;
      }
      case 'rebuild_fortresses':
        fortressSystem.rebuildFortresses();
        break;
    }
    emitTelemetry(bhPos);
  };

  const dispose = () => {
    scene.remove(model.root);
    scene.remove(fxRoot);
    entryRift.variants.dispose();
    exitRift.variants.dispose();
    fiveBeamEntryRig.dispose();
    fiveBeamExitRig.dispose();
    fiveBeamVortexRig.dispose();
    magCannon.dispose();
    fortressSystem.dispose();
    erosionTex.dispose();
    model.dispose();
    for (let i = 0; i < localGeos.length; i++) localGeos[i].dispose();
    for (let i = 0; i < localMats.length; i++) localMats[i].dispose();
  };

  // Prevent unused import lint
  void STATION_TURRET_META;
  void _q1;
  void _m0;

  return {
    isDeployed: () => deployed && !destroyed && !rebuilding,
    getPosition: () => stationPos,
    getHitRadius: () =>
      config.toggles.stationShield && shieldHp > 1
        ? config.upgrades.station_shield >= 4
          ? 17.2
          : 15.5
        : 12.8,
    getAliveFortresses: () => fortressSystem.getAliveFortresses(),
    getAliveUnitShips: () => fortressSystem.getAliveUnitShips(),
    damageUnitShip: (kind, unitIndex, shipIndex, amount, hitPos, sourceLabel) =>
      fortressSystem.applyDamageToUnitShip(kind, unitIndex, shipIndex, amount, hitPos, sourceLabel),
    getFortressWorldPos: (index, out) => fortressSystem.getFortressWorldPos(index, out),
    getUnitWorldPos: (kind, index, out) => fortressSystem.getUnitWorldPos(kind, index, out),
    damageFortress: (index, amount, hitPos, sourceLabel) =>
      fortressSystem.applyDamageToFortress(index, amount, hitPos, sourceLabel),
    damageFortressesSplash: (center, radius, damage, sourceLabel) =>
      fortressSystem.applySplashDamage(center, radius, damage, sourceLabel),
    syncConfig,
    enterStationMode: (camera, bhPos, bhHorizon) => {
      deployStation(camera, bhPos, bhHorizon, true);
    },
    exitStationMode: () => {
      // Keep station deployed and autonomously defending in space!
      clearInput();
      aimMarker.visible = false;
    },
    handleCommand,
    applyIncomingDamage,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    setPointerUpGlobal,
    handleWheel,
    handleKeyDown,
    handleKeyUp,
    clearInput,
    update,
    dispose,
  };
}
