import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  createSpaceFighterSystem,
  type FighterBlackHoleHazard,
  type FighterBodyCollider,
  type FighterFleetRef,
  type MobileFighterInput,
} from '../spacefighter/fighterController';
import { BoostMotionBlurShader } from '../spacefighter/fighterShaders';
import { createFighterPBRTextures } from '../spacefighter/fighterTextures';
import {
  createWarshipPBRPalette,
  getVisualTierForLevel,
  TierAssemblyAnimator,
} from '../spacefighter/shipVisualTiers';
import {
  MAX_COMPANION_BHS,
  MAX_DISK_COLLIDERS,
  createAccretionDiskMaterial,
  createAuroraCurtainShaderMaterial,
  createCinematicAccretionDiskMaterial,
  createCinematicDustShroudMaterial,
  createCinematicEventHorizonMaterial,
  createCinematicLensingArchMaterial,
  createCinematicPlasmaDiskMaterial,
  createCinematicSpaceBackdropMaterial,
  createCinematicStarHaloMaterial,
  createCosmicDustShaderMaterial,
  createEnergyFilamentShaderMaterial,
  createEventHorizonMaterial,
  createEvolvedAccretionDiscMaterial,
  createEvolvedVortexParticleMaterial,
  createExplosionFireballMaterial,
  createHighDefStarMaterial,
  createInnerPlasmaDiskMaterial,
  createIonBeamShaderMaterial,
  createLensingHaloMaterial,
  createMiniBlackHoleDiskMaterial,
  createNovaBlastCoreMaterial,
  createNovaEquatorialRingMaterial,
  createNovaShockDomeMaterial,
  createOrbitTrailParticleMaterial,
  createPlanetAtmosphereMaterial,
  createPolarJetMaterial,
  createPolarJetParticleMaterial,
  createQuasarAccretionDiskMaterial,
  createQuasarDustShroudMaterial,
  createQuasarEventHorizonMaterial,
  createQuasarJetParticleMaterial,
  createQuasarLensingHaloMaterial,
  createQuasarPlasmaDiskMaterial,
  createQuasarPolarJetMaterial,
  createQuasarSpacetimeWarpMaterial,
  createShockwaveShaderMaterial,
  createSparkShaderMaterial,
  createStarShaderMaterial,
  createThrusterHaloShaderMaterial,
  createThrusterPlumeShaderMaterial,
  createThrusterShockRingMaterial,
  createVolumetricNebulaShellMaterial,
  createWhiteHoleCoreMaterial,
  createWhiteHoleLensingMaterial,
} from './shaders';
import {
  createAsteroidTextures,
  createDwarfTexture,
  createNebulaCloudTexture,
  createParticleSpriteTexture,
  createPlanetTextures,
  createPrebakedArchetypeBank,
  createRingedPlanetTextures,
  createSolarTexture,
} from './textures';
import {
  DEFAULT_BH3_CONFIG,
  type BlackHole3Config,
  type CameraNudgeDirection,
  type CameraPresetId,
  type CelestialBodyKey,
  type CelestialInfo,
  type CentralBlackHoleType,
  type CinematicBlackHoleSummary,
  type CustomBlackHoleSettings,
  type EvolutionBranch,
  type FighterTelemetry,
  type FleetSummaryItem,
  type GraphicsQualityTier,
  type InspectTargetId,
  type PilotShipClass,
  type PilotWeaponMode,
  type RandomPlanetArchetype,
  type ShipVisualUpgradeNotice,
  type SimulationConfig,
  type SingularityForm,
} from './types';

// Pre-allocated math helpers (Zero GC in the render loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _targetWorldPos = new THREE.Vector3();
const _prevFollowPos = new THREE.Vector3();
const _followDelta = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _contactPt = new THREE.Vector3();
const _spawnHit = new THREE.Vector3();
const _dragHit = new THREE.Vector3();
const _dragDelta = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _relPos = new THREE.Vector3();
const _relVel = new THREE.Vector3();
const _angMom = new THREE.Vector3();
const _tanDir = new THREE.Vector3();
const _unitY = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _spawnPlaneNormal = new THREE.Vector3(0.08, 0.99, 0.11).normalize();
const _spawnPlane = new THREE.Plane(_spawnPlaneNormal, 0);
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _spherical = new THREE.Spherical();
const _nudgeOffset = new THREE.Vector3();
const _freeForward = new THREE.Vector3();
const _freeRight = new THREE.Vector3();
const _freeUp = new THREE.Vector3();
const _freeVel = new THREE.Vector3();
const _freeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _fleetVecA = new THREE.Vector3();
const _fleetVecB = new THREE.Vector3();
const _fleetVecC = new THREE.Vector3();
const _fleetAvoid = new THREE.Vector3();
const _fleetGrav = new THREE.Vector3();
const _fleetCenter = new THREE.Vector3();
const _fleetTargetPos = new THREE.Vector3();
const _shipForward = new THREE.Vector3(0, 0, 1);
const _shipQuat = new THREE.Quaternion();
const _playerVecA = new THREE.Vector3();
const _playerVecB = new THREE.Vector3();
const _playerVecC = new THREE.Vector3();
const _playerForward = new THREE.Vector3();
const _playerQuat = new THREE.Quaternion();
const _playerBankQuat = new THREE.Quaternion();
const _playerEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _playerCamGoal = new THREE.Vector3();
const _playerLookGoal = new THREE.Vector3();
const _playerCamQuat = new THREE.Quaternion();
const _playerCamFwd = new THREE.Vector3();
const _playerCamUp = new THREE.Vector3();
const _escortGoalPos = new THREE.Vector3();
const _escortDir = new THREE.Vector3();
const _warpDestPos = new THREE.Vector3();
const _missAimPos = new THREE.Vector3();
const _thrusterColorOuter = new THREE.Color(0x38bdf8);
const _thrusterColorCore = new THREE.Color(0xe0f2fe);
const _thrusterTargetOuter = new THREE.Color(0x38bdf8);
const _thrusterTargetCore = new THREE.Color(0xe0f2fe);
const _thrusterSparkColor = new THREE.Color();
let _thrusterRainbowBlend = 0;
const _lensDiskUp = new THREE.Vector3();
const _lensCamRight = new THREE.Vector3();
const _lensCamUp = new THREE.Vector3();
const _lensToCam = new THREE.Vector3();
const _lensRight2D = new THREE.Vector2(1, 0);
const _lensUp2D = new THREE.Vector2(0, 1);

const MU_GRAVITY = 56.0;
const HORIZON_CAPTURE_BASE = 2.28;
const DISK_THERMAL_RADIUS = 17.5;
const TRAIL_POINTS_COUNT = 80;
const MAX_DISK_PARTICLES = 350000;
const MAX_BH2_PARTICLES = 150000;
const MAX_BH3_PARTICLES = 200000;
const MAX_BH3_STARS = 8000;
const MAX_CINEMATIC_BHS = 8;
const MAX_CUSTOM_BHS = 8;
const MAX_CUSTOM_BH_PARTICLES = 140000;
const SPARK_POOL_SIZE = 3600;
const COSMIC_DUST_POOL_SIZE = 2400;
const REGION_DUST_POOL_SIZE = 3200;
const SHOCKWAVE_POOL_SIZE = 10;
const EXPLOSION_POOL_SIZE = 8;
const DEBRIS_POOL_SIZE = 240;
const LASER_BOLT_POOL_SIZE = 220;
const MISSILE_POOL_SIZE = 112;
const NOVA_POOL_SIZE = 18;
const NOVA_BLAST_POOL_SIZE = 6;
const BLACK_HOLE_ORB_POOL_SIZE = 6;
const FLEET_ION_BEAM_POOL_SIZE = 12;
const MAX_ACTIVE_FLEETS = 32;

export interface BlackHoleController {
  setCameraPreset: (preset: CameraPresetId) => void;
  focusTarget: (targetId: string) => void;
  stopFollowing: () => void;
  nudgeCamera: (dir: CameraNudgeDirection, stepScale?: number) => void;
  updateConfig: (next: SimulationConfig) => void;
  triggerPilotAttack: () => void;
  stopPilotShip: () => void;
  fighterAction: (
    action: 'lock' | 'missile' | 'burst' | 'shield' | 'camera' | 'level' | 'respawn',
  ) => void;
  setFighterMobileInput: (patch: Partial<MobileFighterInput>) => void;
  updateCustomBlackHole: (id: string, patch: Partial<CustomBlackHoleSettings>) => void;
  removeCustomBlackHole: (id: string) => void;
  clearCustomBlackHoles: () => void;
  addMultiBlackHole: (style: CentralBlackHoleType) => string | null;
  removeMultiBlackHoleByStyle: (style: CentralBlackHoleType) => boolean;
  clearAllMultiBlackHoles: () => void;
  duplicateCinematicBlackHole: (sourceId?: string) => string | null;
  updateCinematicBlackHole: (id: string, patch: Partial<BlackHole3Config>) => void;
  removeCinematicBlackHole: (id: string) => void;
  resetCinematicBlackHoles: () => void;
  setBodyEvolutionBranch: (targetId: string, branch: EvolutionBranch) => void;
  stepBodyEvolutionStage: (targetId: string, delta: number) => void;
  spawnPlanetWithAsteroidDisk: () => void;
  spawnPlanetWithMoons: () => void;
  spawnDustCloud: () => void;
  resetOrbits: () => void;
  resetBinary: () => void;
  spawnStarSystem: () => void;
  clearCustomPlanets: () => void;
  dispose: () => void;
}

interface SceneCallbacks {
  onSelectTarget: (target: InspectTargetId) => void;
  onFollowChange?: (followingLabel: string | null) => void;
  onWebGLContextChange: (lost: boolean) => void;
  onFighterTelemetry?: (telemetry: FighterTelemetry) => void;
  onPhysicsStats?: (
    absorbedCount: number,
    collisionCount: number,
    mergedCount: number,
    capturedCount: number,
    binaryMerged: boolean,
    civCount?: number,
    fleetCount?: number,
    playerKills?: number,
    playerPlanetsDestroyed?: number,
    playerHp?: number,
    playerMaxHp?: number,
    playerLevel?: number,
    playerMaxLevel?: number,
    playerEscortsAlive?: number,
    playerEscortsMax?: number,
    visualTierName?: string,
    visualTierRoman?: string,
  ) => void;
  onShipUpgradeNotice?: (notice: ShipVisualUpgradeNotice) => void;
  onCustomCatalogChange?: (catalog: Record<string, CelestialInfo>, activeCount: number) => void;
  onCustomBlackHolesChange?: (blackHoles: CustomBlackHoleSettings[]) => void;
  onCinematicBlackHolesChange?: (blackHoles: CinematicBlackHoleSummary[]) => void;
  onFleetsChange?: (fleets: FleetSummaryItem[]) => void;
}

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createSeededRandom(initialSeed: number): () => number {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

interface DynamicBodySpec {
  key?: CelestialBodyKey;
  id: string;
  label: string;
  baseLabel: string;
  radius: number;
  baseRadius: number;
  mass: number;
  baseMass: number;
  isCustom: boolean;
  isHostStar: boolean;
  baseIsHostStar: boolean;
  evolutionStage: number;
  baseEvolutionStage: number;
  starSystemId: string | null;
  systemDisrupted: boolean;
  collisionHits: number;
  maxHits: number;
  baseMaxHits: number;
  collisionCooldown: number;
  mergedCount: number;
  hostStarId: string | null;
  group: THREE.Group;
  baseVisualGroup: THREE.Group;
  evolvedVisualGroup: THREE.Group | null;
  evolvedResources: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } | null;
  spinMesh: THREE.Object3D;
  baseSpinMesh: THREE.Object3D;
  spinSpeed: number;
  bowShockMesh: THREE.Mesh;
  bowShockMat: THREE.ShaderMaterial;
  orbitPlaneEuler: THREE.Euler;
  orbitPlaneOffset: THREE.Vector3;
  semiMajor: number;
  semiMinor: number;
  initialAngle: number;
  keplerSpeed: number;
  orbitTube: THREE.Points;
  orbitTubeMat: THREE.ShaderMaterial;
  localOrbitRing: THREE.Points;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angle: number;
  absorbedTimer: number;
  permanentlyAbsorbed: boolean;
  diskHeat: number;
  diskExposure: number;
  maxDiskExposure: number;
  trailLine: THREE.Points;
  trailPositions: Float32Array;
  trailSeedX: number;
  trailSeedY: number;
  trailSeedZ: number;
  proxy: THREE.Mesh;
  starShaderMat?: THREE.ShaderMaterial;
  evolvedTimeMats: THREE.ShaderMaterial[];
  evolvedPixelMats?: THREE.ShaderMaterial[];
  localVisualTime?: number;
  archetypeTag?: RandomPlanetArchetype;
  preferredBranch?: EvolutionBranch;
  resolvedBranch?: Exclude<EvolutionBranch, 'auto'>;
  cosmicMass: number;
  baseCosmicMass: number;
  singularityForm: SingularityForm;
  singularityTier: number;
  singularityAbsorbed: number;
  singularityLensingQuad?: THREE.Mesh;
  singularityPhotonTorus?: THREE.Mesh;
  evolvedOrbiters?: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>;
  asteroidDiskMeta?: {
    mesh: THREE.InstancedMesh;
    items: Array<{
      angle: number;
      radius: number;
      speed: number;
      height: number;
      scale: number;
      rotX: number;
      rotY: number;
      spinX: number;
      spinY: number;
    }>;
  };
  subMoonPivots?: Array<{
    pivot: THREE.Group;
    speed: number;
    mesh: THREE.Mesh;
    spin: number;
  }>;
  safeTargetOrbitR?: number;
  userDragged?: boolean;
  civilization?: PlanetCivilization;
  localResources?: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

type ShipClass =
  | 'interceptor'
  | 'frigate'
  | 'cruiser'
  | 'carrier'
  | 'saucer'
  | 'corvette'
  | 'destroyer'
  | 'dreadnought'
  | 'stealth_wing'
  | 'ring_ark';

interface PlanetCivilization {
  factionId: string;
  factionName: string;
  colorHex: number;
  armorHex: number;
  trimHex: number;
  canopyHex: number;
  accentHex: number;
  level: number;
  power: number;
  launchTimer: number;
  defenseCooldown: number;
  shipsLaunched: number;
  enemiesDestroyed: number;
  planetsDestroyed: number;
  preferredShipClass: ShipClass;
  haloMesh?: THREE.Mesh;
  cityRingPoints?: THREE.Points;
}

interface FleetShip {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  formationOffset: THREE.Vector3;
  isMothership: boolean;
  escortAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  power: number;
  collisionHits: number;
  maxCollisionHits: number;
  dustExposure: number;
  hitCooldown: number;
  fireCooldown: number;
  ionCooldown: number;
  strafeSign: number;
  specialMode: PilotWeaponMode | null;
  lastAttackerHomeBodyId?: string | null;
  lastAttackerFleetId?: string | null;
}

interface FleetMaterialBundle {
  hullMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  reactorMat: THREE.MeshBasicMaterial;
  thrusterMat: THREE.MeshBasicMaterial;
}

interface SpaceFleet {
  id: string;
  factionId: string;
  factionName: string;
  homeBodyId: string;
  homeStarSystemId: string | null;
  homeHostStarId: string | null;
  targetBodyId: string | null;
  primaryTargetBodyId: string | null;
  ignoredOpportunisticId: string | null;
  opportunisticCooldown: number;
  combatKills: number;
  allyFleetId: string | null;
  allyFactionName: string | null;
  shipClass: ShipClass;
  civLevel: number;
  upgradeTier: number;
  currentAttackMode: PilotWeaponMode;
  modeSwitchTimer: number;
  fleetScale: number;
  colorHex: number;
  accentHex: number;
  basePower: number;
  ships: FleetShip[];
  bundle: FleetMaterialBundle;
  materials: THREE.Material[];
  age: number;
  maxAge: number;
  retargetCooldown: number;
  droneSpawnCooldown: number;
  patrolDir: THREE.Vector3;
  patrolTimer: number;
  center: THREE.Vector3;
  boundRadius: number;
}

interface LaserBoltItem {
  mesh: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  vel: THREE.Vector3;
}

interface HomingMissileItem {
  mesh: THREE.Group;
  flareMat: THREE.MeshBasicMaterial;
  flameMesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetBodyId: string | null;
  hostileFactionId?: string | null;
  ownerType: 'player' | 'civ_defense' | 'fleet';
  ownerFleetId: string | null;
  ownerHomeBodyId: string | null;
  ownerStarSystemId: string | null;
  ownerHostStarId: string | null;
  damagePower: number;
}

interface NovaBombItem {
  mesh: THREE.Group;
  shellMat: THREE.MeshBasicMaterial;
  ringMatA: THREE.MeshBasicMaterial;
  ringMatB: THREE.MeshBasicMaterial;
  ringMeshA: THREE.Mesh;
  ringMeshB: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  ownerType: 'player' | 'fleet';
  ownerFleetId: string | null;
  ownerFactionId: string | null;
  ownerHomeBodyId: string | null;
  ownerStarSystemId: string | null;
  ownerHostStarId: string | null;
  blastColorHex: number;
  damagePower: number;
}

interface NovaBlastEffectItem {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  coronaMesh: THREE.Mesh;
  coronaMat: THREE.ShaderMaterial;
  eqRingMesh: THREE.Mesh;
  eqRingMat: THREE.ShaderMaterial;
  polarRingMesh: THREE.Mesh;
  polarRingMat: THREE.ShaderMaterial;
  flashSprite: THREE.Sprite;
  flashMat: THREE.SpriteMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface MiniBlackHoleOrbItem {
  group: THREE.Group;
  horizonMat: THREE.ShaderMaterial;
  lensingMesh: THREE.Mesh;
  lensingMat: THREE.ShaderMaterial;
  diskGroup: THREE.Group;
  diskMat: THREE.ShaderMaterial;
  photonMat: THREE.MeshBasicMaterial;
  ringPoints: THREE.Points;
  ringMat: THREE.PointsMaterial;
  active: boolean;
  age: number;
  suctionDuration: number;
  collapseDuration: number;
  flightTime: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  baseScale: number;
  pullRadius: number;
  collapseBurstDone: boolean;
}

interface FleetIonBeamItem {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  outerMat: THREE.ShaderMaterial;
  helixMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  muzzleMat: THREE.MeshBasicMaterial;
  muzzleCoreMat: THREE.MeshBasicMaterial;
  helixMesh: THREE.Mesh;
  helixMeshB: THREE.Mesh;
  muzzleMesh: THREE.Mesh;
  muzzleCoreMesh: THREE.Mesh;
  rings: THREE.Mesh[];
  active: boolean;
  age: number;
  maxAge: number;
  tickCooldown: number;
  attackerFleet: SpaceFleet | null;
  attackerShip: FleetShip | null;
  targetBodyId: string | null;
  targetShip: FleetShip | null;
  targetIsPlayer: boolean;
  targetPos: THREE.Vector3;
  originPos: THREE.Vector3;
  aimDir: THREE.Vector3;
  beamLen: number;
  beamWidth: number;
  damagePerTick: number;
  colorHex: number;
}

interface CustomBlackHoleSpec {
  id: string;
  settings: CustomBlackHoleSettings;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  baseHorizonRadius: number;
  rootGroup: THREE.Group;
  diskTiltGroup: THREE.Group;
  horizonMat: THREE.ShaderMaterial;
  lensingQuad: THREE.Mesh;
  lensingMat: THREE.ShaderMaterial;
  photonTorus: THREE.Mesh;
  photonTorusMat: THREE.MeshBasicMaterial;
  plasmaMat: THREE.ShaderMaterial;
  diskGeo: THREE.BufferGeometry;
  diskMat: THREE.ShaderMaterial;
  proxy: THREE.Mesh;
  jetsGroup?: THREE.Group;
  photonInnerMat?: THREE.MeshBasicMaterial;
  jetCoreMat?: THREE.ShaderMaterial;
  jetSpineMat?: THREE.ShaderMaterial;
  jetSheathMat?: THREE.ShaderMaterial;
  jetParticleMat?: THREE.ShaderMaterial;
  dustMat?: THREE.ShaderMaterial;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

interface CinematicBlackHoleSpec {
  id: string;
  label: string;
  isPrimary: boolean;
  config: BlackHole3Config;
  pos: THREE.Vector3;
  baseHorizonRadius: number;
  simElapsed: number;
  diskSimElapsed: number;
  rootGroup: THREE.Group;
  tiltGroup: THREE.Group;
  backdropQuad: THREE.Mesh;
  backdropMat: THREE.ShaderMaterial;
  horizonMesh: THREE.Mesh;
  horizonMat: THREE.ShaderMaterial;
  occMat: THREE.MeshBasicMaterial;
  lensingQuad: THREE.Mesh;
  lensingMat: THREE.ShaderMaterial;
  photonTorus: THREE.Mesh;
  photonMat: THREE.MeshBasicMaterial;
  pointLight: THREE.PointLight;
  plasmaDisk: THREE.Mesh;
  plasmaMat: THREE.ShaderMaterial;
  diskGeo: THREE.BufferGeometry;
  diskPoints: THREE.Points;
  diskMat: THREE.ShaderMaterial;
  dustGeo: THREE.BufferGeometry;
  dustPoints: THREE.Points;
  dustMat: THREE.ShaderMaterial;
  starGeo: THREE.BufferGeometry;
  starPoints: THREE.Points;
  starMat: THREE.ShaderMaterial;
  jetsGroup?: THREE.Group;
  jetSheathMat?: THREE.ShaderMaterial;
  jetCoreMat?: THREE.ShaderMaterial;
  jetSpineMat?: THREE.ShaderMaterial;
  proxy: THREE.Mesh;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

interface AsteroidState {
  classIndex: number; // 0 = basalt, 1 = iron, 2 = icy comet
  instanceIndex: number;
  isBelt: boolean;
  isFragment: boolean;
  justSpawned?: boolean;
  hits: number;
  maxHits: number;
  hitCooldown: number;
  fragmentAge: number;
  fragmentMaxAge: number;
  respawnTimer: number;
  mass: number;
  radius: number;
  angle: number;
  keplerSpeed: number;
  height: number;
  tiltX: number;
  tiltZ: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  absorbed: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

interface ShockwaveItem {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface ExplosionFireballItem {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface DebrisItem {
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
}

const ARCHETYPE_INFO: Record<
  RandomPlanetArchetype,
  { namePrefix: string; category: string; summary: string; atmoHex: number; orbitHex: number }
> = {
  volcanic: {
    namePrefix: 'Hành tinh Dung nham',
    category: 'Thiên thể Núi lửa',
    summary:
      'Bề mặt bazan nứt nẻ với các dòng dung nham nóng chảy phát sáng, có trường hấp dẫn riêng và tương tác va chạm với đĩa bồi tụ lẫn thiên thể khác.',
    atmoHex: 0xff6a1a,
    orbitHex: 0xff8547,
  },
  oceanic: {
    namePrefix: 'Hành tinh Đại dương Băng',
    category: 'Thế giới Nước & Băng',
    summary:
      'Bao phủ bởi đại dương sâu thẳm, thềm băng cực sáng và bầu khí quyển xanh lam phản chiếu ánh sáng rực rỡ từ đĩa plasma.',
    atmoHex: 0x5cc8ff,
    orbitHex: 0x6dd3ff,
  },
  ringed_ice: {
    namePrefix: 'Khí Khổng lồ Băng Đai',
    category: 'Hành tinh Có Vành đai',
    summary:
      'Hành tinh băng khí xanh ngọc sở hữu vành đai tinh thể băng sắc nét và trường hấp dẫn đủ mạnh làm chệch hướng thiên thạch.',
    atmoHex: 0x7dd3fc,
    orbitHex: 0x8ad8ff,
  },
  terrestrial: {
    namePrefix: 'Hành tinh Lục địa Xanh',
    category: 'Hành tinh Đất đá',
    summary:
      'Có các mảng lục địa, đại dương và dải mây xoáy dày đặc, chịu ma sát rẽ hạt khi cắt qua đĩa bồi tụ hố đen.',
    atmoHex: 0x60a5fa,
    orbitHex: 0x7ab8ff,
  },
  gas_amber: {
    namePrefix: 'Hành tinh Khí Hổ phách',
    category: 'Hành tinh Khí Quyển',
    summary:
      'Hành tinh khí khối lượng lớn với các dải bão đối lưu màu đồng và vàng hổ phách, dễ hút các hành tinh nhỏ lân cận.',
    atmoHex: 0xf59e0b,
    orbitHex: 0xfbbf24,
  },
  emerald_moon: {
    namePrefix: 'Hành tinh Ngọc lục bảo',
    category: 'Thế giới Sinh quyển & Vệ tinh',
    summary:
      'Hành tinh xanh ngọc lục bảo phát sáng rạn san hô sinh học và có vệ tinh đá đồng hành quay ổn định xung quanh.',
    atmoHex: 0x34d399,
    orbitHex: 0x6ee7b7,
  },
  violet_storm: {
    namePrefix: 'Siêu Khí Tím Tinh vân',
    category: 'Hành tinh Khí Bão từ',
    summary:
      'Hành tinh khí khổng lồ với các dải mây tím oải hương và cơn bão siêu đại hồng tâm cuộn xoáy liên tục.',
    atmoHex: 0xc084fc,
    orbitHex: 0xd8b4fe,
  },
  crystal_icy: {
    namePrefix: 'Hành tinh Tinh thể Băng',
    category: 'Ngoại hành tinh Băng Thạch anh',
    summary:
      'Lớp vỏ băng tinh thể phản chiếu sắc nét ánh sáng đa chiều từ đĩa bồi tụ và vòng photon của hố đen.',
    atmoHex: 0x67e8f9,
    orbitHex: 0xa5f3fc,
  },
  desert_dune: {
    namePrefix: 'Hành tinh Sa mạc Hoàng kim',
    category: 'Thiên thể Đá Cát',
    summary:
      'Bề mặt cồn cát vàng đồng và hẻm núi sâu hun hút, mật độ đá đặc chắc chịu được nhiều va chạm vật lý.',
    atmoHex: 0xfbbf24,
    orbitHex: 0xfde68a,
  },
  obsidian_core: {
    namePrefix: 'Hành tinh Hắc diện thạch',
    category: 'Thế giới Vỏ Đen Rạn Plasma',
    summary:
      'Lớp vỏ đá hắc diện tối sẫm nứt toác để lộ những khe plasma xanh lam - tím phát quang cực mạnh trong bóng tối vũ trụ.',
    atmoHex: 0x22d3ee,
    orbitHex: 0x38bdf8,
  },
  cyber_aurora: {
    namePrefix: 'Hành tinh Cực quang Neon',
    category: 'Thế giới Từ quyển Cực quang',
    summary:
      'Hai cực rực sáng các dải cực quang ngọc lam - hồng tím cùng những mạch địa chất năng lượng chạy khắp lớp vỏ.',
    atmoHex: 0x2dd4bf,
    orbitHex: 0x14f1d9,
  },
  ruby_crystalline: {
    namePrefix: 'Hành tinh Tinh thể Hồng ngọc',
    category: 'Thế giới Khoáng Tinh Ruby',
    summary:
      'Bao phủ bởi hàng loạt vỉa tinh thể hồng ngọc đa diện phát quang đỏ cam dưới bức xạ mạnh từ đĩa bồi tụ.',
    atmoHex: 0xf43f5e,
    orbitHex: 0xfb7185,
  },
  tidal_eyeball: {
    namePrefix: 'Hành tinh Mắt Nhiệt Khóa Triều',
    category: 'Thế giới Khóa Triều Nhị cực',
    summary:
      'Một bán cầu nung chảy rực đỏ như con ngươi dung nham khổng lồ, bán cầu còn lại đóng băng vĩnh cửu.',
    atmoHex: 0xf97316,
    orbitHex: 0xfb923c,
  },
  toxic_sulfur: {
    namePrefix: 'Hành tinh Lưu huỳnh Độc tố',
    category: 'Thế giới Khí Axit Vàng Xanh',
    summary:
      'Mặt đất đầy miệng núi lửa lưu huỳnh và biển mây xanh vàng phát quang lân tinh dữ dội.',
    atmoHex: 0xa3e635,
    orbitHex: 0xbef264,
  },
  jade_archipelago: {
    namePrefix: 'Hành tinh Quần đảo Ngọc bích',
    category: 'Thế giới San hô & Biển Ngọc',
    summary:
      'Đại dương ngọc bích bao bọc hàng trăm quần đảo lục địa tươi xanh và tầng mây trắng mềm mại.',
    atmoHex: 0x10b981,
    orbitHex: 0x34d399,
  },
  bismuth_prism: {
    namePrefix: 'Hành tinh Lăng kính Bismuth',
    category: 'Thế giới Kim loại Ánh cầu vồng',
    summary:
      'Cấu trúc địa chất bậc thang kim loại bismuth óng ánh đa sắc phản chiếu cực mạnh ánh sáng hố đen.',
    atmoHex: 0xc084fc,
    orbitHex: 0x22d3ee,
  },
  crimson_basalt: {
    namePrefix: 'Hành tinh Bazan Đỏ Thẫm',
    category: 'Thiên thể Đá Sắt Cổ đại',
    summary:
      'Bề mặt bazan oxit sắt đỏ sẫm với miệng hố va chạm cổ và rãnh mắc-ma ngầm phát nhiệt.',
    atmoHex: 0xdc2626,
    orbitHex: 0xf87171,
  },
  golden_dune_ring: {
    namePrefix: 'Hành tinh Cồn Cát Hoàng Đạo',
    category: 'Hành tinh Sa mạc Vành đai',
    summary:
      'Cồn cát thạch anh vàng óng và vành đai bụi khoáng chất quay đều tạo phản xạ ánh sáng ấm áp.',
    atmoHex: 0xfacc15,
    orbitHex: 0xfde047,
  },
  arctic_glacier: {
    namePrefix: 'Hành tinh Băng Cực Bắc',
    category: 'Thế giới Băng Trắng',
    summary:
      'Bao phủ bởi lớp sông băng tinh khiết nứt gãy tầng sâu và khí quyển sương lạnh xanh ngọc.',
    atmoHex: 0xbae6fd,
    orbitHex: 0xe0f2fe,
  },
  magenta_nebula_gas: {
    namePrefix: 'Hành tinh Khí Hồng Tinh Vân',
    category: 'Siêu Hành tinh Khí Quyển',
    summary:
      'Các dải bão plasma hồng tím xoay cuộn liên tục, hấp thụ hạt bụi quanh quỹ đạo để tăng trưởng nhanh.',
    atmoHex: 0xe879f9,
    orbitHex: 0xf472b6,
  },
  iron_core_world: {
    namePrefix: 'Hành tinh Lõi Sắt Đậm Đặc',
    category: 'Thế giới Kim Loại Siêu Đặc',
    summary:
      'Phần lớn lớp vỏ đã bị tước bỏ lộ lõi sắt-niken cứng cáp, chịu được nhiều va chạm vật lý mạnh.',
    atmoHex: 0x94a3b8,
    orbitHex: 0xcbd5e1,
  },
  emerald_jungle: {
    namePrefix: 'Hành tinh Rừng Lục Bảo',
    category: 'Thế giới Sinh quyển Dày',
    summary:
      'Lục địa rừng rậm nhiệt đới bioluminescent phát sáng xanh lục dưới bầu trời mây xoáy ẩm ướt.',
    atmoHex: 0x22c55e,
    orbitHex: 0x4ade80,
  },
  amethyst_geode: {
    namePrefix: 'Hành tinh Hốc Tinh Thạch Tím',
    category: 'Thế giới Khoáng Tinh Amethyst',
    summary:
      'Bề mặt đầy hang động thạch anh tím lấp lánh phát quang dưới bức xạ hấp dẫn từ đĩa bồi tụ.',
    atmoHex: 0x9333ea,
    orbitHex: 0xc084fc,
  },
  neon_storm_giant: {
    namePrefix: 'Khí Khổng lồ Bão Sét Neon',
    category: 'Hành tinh Bão Điện Từ',
    summary:
      'Cơn bão điện từ neon xanh lam - hồng tím phóng sét liên hồi trên tầng mây khí quyển siêu đặc.',
    atmoHex: 0x06b6d4,
    orbitHex: 0x22d3ee,
  },
};

/**
 * Generates high-detail sculpted rocky/metallic/icy asteroid geometry with UV mapping.
 */
function createSculptedAsteroidGeometry(seedVal: number, elongX: number, elongY: number, elongZ: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.22, 2);
  const posAttr = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const nx = v.x * 4.5 + seedVal;
    const ny = v.y * 4.5 + seedVal * 1.7;
    const nz = v.z * 4.5 + seedVal * 2.3;

    // Multi-octave angular ridge & crater sculpting
    const ridge1 = Math.sin(nx * 1.4) * Math.cos(ny * 1.3) * Math.sin(nz * 1.5);
    const ridge2 = Math.abs(Math.sin(nx * 2.8 + ny * 2.1)) * 0.35;
    const crater = Math.max(0, Math.sin(nx * 3.6 - nz * 2.9)) * 0.25;
    const disp = 0.84 + ridge1 * 0.22 - crater + ridge2 * 0.14;

    v.x *= disp * elongX;
    v.y *= disp * elongY;
    v.z *= disp * elongZ;
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

export function initBlackHoleScene(
  container: HTMLElement,
  initialConfig: SimulationConfig,
  callbacks: SceneCallbacks,
): BlackHoleController {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5);

  // 1. Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // 2. Scene & Studio Environment Map
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.00008);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.62;
  pmremGenerator.dispose();

  // 3. Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 10000);
  camera.position.set(-1.4, 4.1, 24.5);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.055;
  controls.minDistance = 1.4;
  controls.maxDistance = 1600;
  controls.target.set(0, 0.15, 0);
  controls.update();

  // 4. Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x526da3, 0x1a0603, 0.65);
  scene.add(hemiLight);

  const corePointLight = new THREE.PointLight(0xffa43d, 125, 150, 1.25);
  corePointLight.position.set(0, 0.2, 0);
  scene.add(corePointLight);

  const rimDirLight = new THREE.DirectionalLight(0xffd699, 1.35);
  rimDirLight.position.set(-14, 12, 18);
  rimDirLight.shadow.mapSize.width = 1024;
  rimDirLight.shadow.mapSize.height = 1024;
  rimDirLight.shadow.camera.near = 1;
  rimDirLight.shadow.camera.far = 180;
  rimDirLight.shadow.camera.left = -55;
  rimDirLight.shadow.camera.right = 55;
  rimDirLight.shadow.camera.top = 55;
  rimDirLight.shadow.camera.bottom = -55;
  rimDirLight.shadow.bias = -0.0004;
  rimDirLight.shadow.normalBias = 0.02;
  scene.add(rimDirLight);

  const collisionFlashLight = new THREE.PointLight(0xffb866, 0, 28, 1.5);
  scene.add(collisionFlashLight);

  // 5. Procedural Textures (Pre-baked once at startup for zero-hitch gameplay)
  const crispSprite = createParticleSpriteTexture(renderer, 'crisp');
  const softSprite = createParticleSpriteTexture(renderer, 'soft');
  const nebulaTex = createNebulaCloudTexture(renderer);
  const planetTextures = createPlanetTextures(renderer);
  const ringedTextures = createRingedPlanetTextures(renderer, 'amber');
  const solarTexture = createSolarTexture(renderer);
  const dwarfTexture = createDwarfTexture(renderer);
  const asteroidTex = createAsteroidTextures(renderer);
  const texBank = createPrebakedArchetypeBank(renderer);
  const gfxTextures = createFighterPBRTextures(renderer);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [
    crispSprite,
    softSprite,
    nebulaTex,
    planetTextures.map,
    planetTextures.bumpMap,
    planetTextures.roughnessMap,
    ringedTextures.planetMap,
    ringedTextures.ringMap,
    solarTexture,
    dwarfTexture,
    asteroidTex.map,
    asteroidTex.bumpMap,
    asteroidTex.roughnessMap,
    ...texBank.allTextures,
    ...gfxTextures.allTextures,
    envTexture,
  ];

  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  materials.push(proxyMat);

  // ---------------------------------------------------------------------------
  // 6. Primary Black Hole Root Group (BH1 + Disk move together in Binary mode!)
  // ---------------------------------------------------------------------------
  const bh1RootGroup = new THREE.Group();
  scene.add(bh1RootGroup);

  const blackHoleGroup = new THREE.Group();
  bh1RootGroup.add(blackHoleGroup);

  const horizonRadius = 2.15;
  const horizonGeo = new THREE.SphereGeometry(horizonRadius, 64, 64);
  const horizonMat = createEventHorizonMaterial();
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.renderOrder = 1;
  blackHoleGroup.add(horizonMesh);
  geometries.push(horizonGeo);
  materials.push(horizonMat);

  // Inner light-absorption core safeguard (renders after additive particles on inner core)
  const coreOcclusionGeo = new THREE.SphereGeometry(1.94, 48, 48);
  const coreOcclusionMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const bhCoreOcclusionMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const coreOcclusionMesh = new THREE.Mesh(coreOcclusionGeo, bhCoreOcclusionMat);
  coreOcclusionMesh.renderOrder = 7;
  blackHoleGroup.add(coreOcclusionMesh);
  geometries.push(coreOcclusionGeo);
  materials.push(coreOcclusionMat, bhCoreOcclusionMat);

  const lensingGeo = new THREE.PlaneGeometry(13.8, 13.8);
  const lensingMat = createLensingHaloMaterial();
  const lensingQuad = new THREE.Mesh(lensingGeo, lensingMat);
  lensingQuad.renderOrder = 2;
  blackHoleGroup.add(lensingQuad);
  geometries.push(lensingGeo);
  materials.push(lensingMat);

  const photonTorusGeo = new THREE.TorusGeometry(2.26, 0.065, 16, 96);
  const photonTorusMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const photonTorus = new THREE.Mesh(photonTorusGeo, photonTorusMat);
  photonTorus.renderOrder = 3;
  blackHoleGroup.add(photonTorus);
  geometries.push(photonTorusGeo);
  materials.push(photonTorusMat);

  function buildFlaredPlasmaDiskGeometry(innerR = 2.24, outerR = 34.0): THREE.BufferGeometry {
    const thetaSegs = 128;
    const phiSegs = 40;
    const layers = [
      { scaleY: 0.42, maxR: Math.min(outerR, 26.0) },
      { scaleY: 1.0, maxR: outerR },
    ];
    const vertsPerLayer = (thetaSegs + 1) * (phiSegs + 1);
    const totalVerts = vertsPerLayer * layers.length;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const indices: number[] = [];

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const baseV = li * vertsPerLayer;
      const rSpan = layer.maxR - innerR;
      for (let pi = 0; pi <= phiSegs; pi++) {
        const phi = (pi / phiSegs) * Math.PI * 2;
        const cosPhi = Math.cos(phi);
        const sinPhi = Math.sin(phi);
        const u = (1 - cosPhi) * 0.5;
        const r = innerR + rSpan * u;
        const rawSlope = ((r - innerR) * 0.082) / 1.38;
        const tanhSlope = Math.tanh(rawSlope);
        const flareH = (0.26 + 1.38 * tanhSlope) * layer.scaleY;
        const y = flareH * sinPhi;
        const drDphi = 0.5 * rSpan * sinPhi;
        const dFlareDphi = 0.082 * (1 - tanhSlope * tanhSlope) * layer.scaleY * drDphi;
        const dyDphi = flareH * cosPhi + dFlareDphi * sinPhi;
        const nLen = Math.hypot(dyDphi, drDphi) || 1;
        const nr = dyDphi / nLen;
        const ny = -drDphi / nLen;

        for (let ti = 0; ti <= thetaSegs; ti++) {
          const theta = (ti / thetaSegs) * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const idx = baseV + pi * (thetaSegs + 1) + ti;
          positions[idx * 3] = cosT * r;
          positions[idx * 3 + 1] = y;
          positions[idx * 3 + 2] = sinT * r;
          normals[idx * 3] = nr * cosT;
          normals[idx * 3 + 1] = ny;
          normals[idx * 3 + 2] = nr * sinT;
        }
      }

      for (let pi = 0; pi < phiSegs; pi++) {
        for (let ti = 0; ti < thetaSegs; ti++) {
          const a = baseV + pi * (thetaSegs + 1) + ti;
          const b = a + 1;
          const c = baseV + (pi + 1) * (thetaSegs + 1) + ti;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  const plasmaGeo = buildFlaredPlasmaDiskGeometry(2.24, 34.0);
  const plasmaMat = createInnerPlasmaDiskMaterial();
  const plasmaDisk = new THREE.Mesh(plasmaGeo, plasmaMat);
  plasmaDisk.renderOrder = 4;
  blackHoleGroup.add(plasmaDisk);
  geometries.push(plasmaGeo);
  materials.push(plasmaMat);

  // ---------------------------------------------------------------------------
  // 7. Swirling Particle Accretion Disk (Scalable up to 150,000 Particles)
  // ---------------------------------------------------------------------------
  const particleCount = MAX_DISK_PARTICLES;
  const randDisk = createSeededRandom(1337);

  const dummyPositions = new Float32Array(particleCount * 3);
  const radii = new Float32Array(particleCount);
  const angles = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);
  const heights = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);
  const colors = new Float32Array(particleCount * 3);

  const cWhiteHot = new THREE.Color('#fff9e6');
  const cGold = new THREE.Color('#ffcc33');
  const cOrange = new THREE.Color('#ff4800');
  const cCrimson = new THREE.Color('#7a0900');
  const cDarkRed = new THREE.Color('#280200');
  const tempColor = new THREE.Color();

  for (let i = 0; i < particleCount; i++) {
    const u = randDisk();
    const r = 2.30 + Math.pow(u, 1.52) * 22.8;
    const angle = randDisk() * Math.PI * 2;
    const angularSpeed = (1.65 / Math.pow(r, 1.15)) * (0.9 + randDisk() * 0.2);

    const vSpread = (randDisk() + randDisk() + randDisk()) / 3 - 0.5;
    const eqPuff = Math.exp(-Math.pow((r - 4.4) / 9.2, 2.0));
    const outerTaper = THREE.MathUtils.lerp(1.0, 0.30, THREE.MathUtils.smoothstep(r, 7.2, 24.8));
    const innerPinch = THREE.MathUtils.smoothstep(r, 2.24, 3.05);
    const diskThickness =
      (0.24 + (0.48 + 0.76 * eqPuff) * innerPinch) * outerTaper * (0.68 + randDisk() * 0.64);
    const heightOffset = vSpread * diskThickness * 2.0;

    const tNorm = THREE.MathUtils.clamp((r - 2.30) / 21.5, 0, 1);
    if (tNorm < 0.085) {
      tempColor.lerpColors(cWhiteHot, cGold, tNorm / 0.085);
    } else if (tNorm < 0.26) {
      tempColor.lerpColors(cGold, cOrange, (tNorm - 0.085) / 0.175);
    } else if (tNorm < 0.62) {
      tempColor.lerpColors(cOrange, cCrimson, (tNorm - 0.26) / 0.36);
    } else {
      tempColor.lerpColors(cCrimson, cDarkRed, (tNorm - 0.62) / 0.38);
    }

    const luminanceJitter = 0.72 + randDisk() * 0.52;
    colors[i * 3] = tempColor.r * luminanceJitter;
    colors[i * 3 + 1] = tempColor.g * luminanceJitter;
    colors[i * 3 + 2] = tempColor.b * luminanceJitter;

    radii[i] = r;
    angles[i] = angle;
    speeds[i] = angularSpeed;
    heights[i] = heightOffset;
    sizes[i] = (0.46 + randDisk() * 0.90) * (tNorm < 0.14 ? 1.24 : 1.0);
    phases[i] = randDisk() * Math.PI * 2;

    dummyPositions[i * 3] = Math.cos(angle) * r;
    dummyPositions[i * 3 + 1] = heightOffset;
    dummyPositions[i * 3 + 2] = Math.sin(angle) * r;
  }

  const diskGeo = new THREE.BufferGeometry();
  diskGeo.setAttribute('position', new THREE.BufferAttribute(dummyPositions, 3));
  diskGeo.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
  diskGeo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
  diskGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(speeds, 1));
  diskGeo.setAttribute('aHeightOffset', new THREE.BufferAttribute(heights, 1));
  diskGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  diskGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  diskGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const diskMat = createAccretionDiskMaterial(softSprite, pixelRatio);
  const accretionDiskPoints = new THREE.Points(diskGeo, diskMat);
  accretionDiskPoints.frustumCulled = false;
  accretionDiskPoints.renderOrder = 5;
  bh1RootGroup.add(accretionDiskPoints);
  geometries.push(diskGeo);
  materials.push(diskMat);

  // ---------------------------------------------------------------------------
  // 7b. Secondary Independent Black Hole (Ultra-Realistic Blue-Violet Quasar BH2)
  // ---------------------------------------------------------------------------
  const bh2RootGroup = new THREE.Group();
  bh2RootGroup.visible = false;
  scene.add(bh2RootGroup);

  const bh2Radius = horizonRadius;
  const bh2HorizonGeo = new THREE.SphereGeometry(bh2Radius, 64, 64);
  const bh2HorizonMat = createQuasarEventHorizonMaterial();
  const bh2HorizonMesh = new THREE.Mesh(bh2HorizonGeo, bh2HorizonMat);
  bh2HorizonMesh.renderOrder = 1;
  bh2RootGroup.add(bh2HorizonMesh);
  geometries.push(bh2HorizonGeo);
  materials.push(bh2HorizonMat);

  const bh2OccGeo = new THREE.SphereGeometry(1.94, 48, 48);
  const bh2CoreOcclusionMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const bh2OccMesh = new THREE.Mesh(bh2OccGeo, bh2CoreOcclusionMat);
  bh2OccMesh.renderOrder = 7;
  bh2RootGroup.add(bh2OccMesh);
  geometries.push(bh2OccGeo);
  materials.push(bh2CoreOcclusionMat);

  const bh2LensingGeo = new THREE.PlaneGeometry(14.6, 14.6);
  const bh2LensingMat = createQuasarLensingHaloMaterial(0.308);
  const bh2LensingQuad = new THREE.Mesh(bh2LensingGeo, bh2LensingMat);
  bh2LensingQuad.renderOrder = 2;
  bh2RootGroup.add(bh2LensingQuad);
  geometries.push(bh2LensingGeo);
  materials.push(bh2LensingMat);

  const bh2PhotonGeo = new THREE.TorusGeometry(2.26, 0.062, 16, 128);
  const bh2PhotonMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bh2PhotonTorus = new THREE.Mesh(bh2PhotonGeo, bh2PhotonMat);
  bh2PhotonTorus.renderOrder = 3;

  const bh2PhotonInnerGeo = new THREE.TorusGeometry(2.21, 0.024, 14, 128);
  const bh2PhotonInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bh2PhotonInnerRing = new THREE.Mesh(bh2PhotonInnerGeo, bh2PhotonInnerMat);
  bh2PhotonInnerRing.renderOrder = 3;
  bh2PhotonTorus.add(bh2PhotonInnerRing);
  bh2RootGroup.add(bh2PhotonTorus);
  geometries.push(bh2PhotonGeo, bh2PhotonInnerGeo);
  materials.push(bh2PhotonMat, bh2PhotonInnerMat);

  const bh2PointLight = new THREE.PointLight(0x67e8f9, 0, 96, 1.25);
  bh2PointLight.position.set(0, 0.25, 0);
  bh2RootGroup.add(bh2PointLight);

  const bh2DiskTiltGroup = new THREE.Group();
  bh2DiskTiltGroup.rotation.set(0.11, 0, -0.09);
  bh2RootGroup.add(bh2DiskTiltGroup);

  const bh2PlasmaGeo = buildFlaredPlasmaDiskGeometry(2.24, 34.0);
  const bh2PlasmaMat = createQuasarPlasmaDiskMaterial();
  const bh2PlasmaDisk = new THREE.Mesh(bh2PlasmaGeo, bh2PlasmaMat);
  bh2PlasmaDisk.renderOrder = 4;
  bh2DiskTiltGroup.add(bh2PlasmaDisk);
  geometries.push(bh2PlasmaGeo);
  materials.push(bh2PlasmaMat);

  // Quasar Blue-Violet Accretion Disk Particles (up to 150,000 independent particles)
  const bh2PartCount = MAX_BH2_PARTICLES;
  const randBh2 = createSeededRandom(2026);
  const bh2DummyPos = new Float32Array(bh2PartCount * 3);
  const bh2Radii = new Float32Array(bh2PartCount);
  const bh2Angles = new Float32Array(bh2PartCount);
  const bh2Speeds = new Float32Array(bh2PartCount);
  const bh2Heights = new Float32Array(bh2PartCount);
  const bh2Sizes = new Float32Array(bh2PartCount);
  const bh2Phases = new Float32Array(bh2PartCount);
  const bh2Colors = new Float32Array(bh2PartCount * 3);

  const qWhiteCyan = new THREE.Color('#f0fdff');
  const qElectricCyan = new THREE.Color('#38bdf8');
  const qIndigoBlue = new THREE.Color('#6366f1');
  const qViolet = new THREE.Color('#9333ea');
  const qDeepUv = new THREE.Color('#2e1065');

  for (let i = 0; i < bh2PartCount; i++) {
    const u = randBh2();
    const isIsco = i % 10 === 0;
    const r = isIsco ? 2.27 + Math.pow(u, 1.3) * 2.2 : 2.30 + Math.pow(u, 1.54) * 22.4;
    const armIndex = i % 3;
    const armRatio = randBh2();
    let angle = randBh2() * Math.PI * 2;
    if (armRatio < 0.62) {
      // Cluster 62% of particles along 3 sweeping logarithmic Quasar spiral arms
      const armBase = (armIndex * Math.PI * 2) / 3;
      const logPitch = Math.log(Math.max(r * 0.42, 1.0)) * 1.60;
      const scatter = (randBh2() + randBh2() - 1.0) * (0.42 + 0.34 * ((r - 2.3) / 22.4));
      angle = armBase - logPitch + scatter;
    }
    const speed = (1.76 / Math.pow(r, 1.14)) * (0.9 + randBh2() * 0.22);
    const vSpread = (randBh2() + randBh2() + randBh2()) / 3 - 0.5;
    const eqPuff = Math.exp(-Math.pow((r - 4.4) / 9.2, 2.0));
    const outerTaper = THREE.MathUtils.lerp(1.0, 0.28, THREE.MathUtils.smoothstep(r, 7.2, 24.4));
    const innerPinch = THREE.MathUtils.smoothstep(r, 2.24, 3.05);
    const diskThick = (0.22 + (0.48 + 0.76 * eqPuff) * innerPinch) * outerTaper * (0.65 + randBh2() * 0.66);
    const h = vSpread * diskThick * 2.0;
    const tN = THREE.MathUtils.clamp((r - 2.27) / 21.8, 0, 1);

    if (tN < 0.09) {
      tempColor.lerpColors(qWhiteCyan, qElectricCyan, tN / 0.09);
    } else if (tN < 0.28) {
      tempColor.lerpColors(qElectricCyan, qIndigoBlue, (tN - 0.09) / 0.19);
    } else if (tN < 0.64) {
      tempColor.lerpColors(qIndigoBlue, qViolet, (tN - 0.28) / 0.36);
    } else {
      tempColor.lerpColors(qViolet, qDeepUv, (tN - 0.64) / 0.36);
    }

    const lum = (isIsco ? 1.12 : 0.72) + randBh2() * 0.62;
    bh2Colors[i * 3] = tempColor.r * lum;
    bh2Colors[i * 3 + 1] = tempColor.g * lum;
    bh2Colors[i * 3 + 2] = tempColor.b * lum;

    bh2Radii[i] = r;
    bh2Angles[i] = angle;
    bh2Speeds[i] = speed;
    bh2Heights[i] = h;
    // Multi-tier grain spectrum: razor-sharp pinpoints + luminous plasma embers
    const fineSpark = randBh2() < 0.45 ? 0.56 : 1.0;
    bh2Sizes[i] = (0.36 + randBh2() * 0.96) * fineSpark * (tN < 0.14 ? 1.28 : 1.0);
    bh2Phases[i] = randBh2() * Math.PI * 2;

    bh2DummyPos[i * 3] = Math.cos(angle) * r;
    bh2DummyPos[i * 3 + 1] = h;
    bh2DummyPos[i * 3 + 2] = Math.sin(angle) * r;
  }

  const bh2DiskGeo = new THREE.BufferGeometry();
  bh2DiskGeo.setAttribute('position', new THREE.BufferAttribute(bh2DummyPos, 3));
  bh2DiskGeo.setAttribute('aRadius', new THREE.BufferAttribute(bh2Radii, 1));
  bh2DiskGeo.setAttribute('aAngle', new THREE.BufferAttribute(bh2Angles, 1));
  bh2DiskGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(bh2Speeds, 1));
  bh2DiskGeo.setAttribute('aHeightOffset', new THREE.BufferAttribute(bh2Heights, 1));
  bh2DiskGeo.setAttribute('aSize', new THREE.BufferAttribute(bh2Sizes, 1));
  bh2DiskGeo.setAttribute('aPhase', new THREE.BufferAttribute(bh2Phases, 1));
  bh2DiskGeo.setAttribute('aColor', new THREE.BufferAttribute(bh2Colors, 3));

  const bh2DiskMat = createQuasarAccretionDiskMaterial(softSprite, pixelRatio);
  bh2DiskMat.uniforms.uHorizonRadius.value = bh2Radius;
  const bh2DiskPoints = new THREE.Points(bh2DiskGeo, bh2DiskMat);
  bh2DiskPoints.frustumCulled = false;
  bh2DiskPoints.renderOrder = 5;
  bh2DiskTiltGroup.add(bh2DiskPoints);
  geometries.push(bh2DiskGeo);
  materials.push(bh2DiskMat);

  // Quasar Volumetric Ionized Dust & Infall Gas Shroud
  const bh2DustCount = 24000;
  const randBh2Dust = createSeededRandom(3089);
  const bh2DustDummy = new Float32Array(bh2DustCount * 3);
  const bh2DustRad = new Float32Array(bh2DustCount);
  const bh2DustAng = new Float32Array(bh2DustCount);
  const bh2DustSpd = new Float32Array(bh2DustCount);
  const bh2DustH = new Float32Array(bh2DustCount);
  const bh2DustSize = new Float32Array(bh2DustCount);
  const bh2DustPhase = new Float32Array(bh2DustCount);
  const bh2DustAlpha = new Float32Array(bh2DustCount);
  const bh2DustCol = new Float32Array(bh2DustCount * 3);

  for (let i = 0; i < bh2DustCount; i++) {
    const r = 2.65 + Math.pow(randBh2Dust(), 1.35) * 25.8;
    const arm = (i % 3) * ((Math.PI * 2) / 3);
    const ang =
      randBh2Dust() < 0.55
        ? arm - Math.log(Math.max(r * 0.42, 1.0)) * 1.45 + (randBh2Dust() - 0.5) * 0.72
        : randBh2Dust() * Math.PI * 2;
    const spd = (0.95 / Math.pow(r, 1.05)) * (0.85 + randBh2Dust() * 0.35);
    const h = ((randBh2Dust() + randBh2Dust()) * 0.5 - 0.5) * (1.2 + r * 0.14);
    const tN = THREE.MathUtils.clamp((r - 2.65) / 25.8, 0, 1);
    tempColor.lerpColors(qElectricCyan, qViolet, Math.pow(tN, 0.82));
    if (tN > 0.62) tempColor.lerp(qDeepUv, ((tN - 0.62) / 0.38) * 0.64);

    bh2DustRad[i] = r;
    bh2DustAng[i] = ang;
    bh2DustSpd[i] = spd;
    bh2DustH[i] = h;
    bh2DustSize[i] = 1.4 + randBh2Dust() * 2.9;
    bh2DustPhase[i] = randBh2Dust() * Math.PI * 2;
    bh2DustAlpha[i] = 0.22 + randBh2Dust() * 0.36;
    bh2DustCol[i * 3] = tempColor.r;
    bh2DustCol[i * 3 + 1] = tempColor.g;
    bh2DustCol[i * 3 + 2] = tempColor.b;
    bh2DustDummy[i * 3] = Math.cos(ang) * r;
    bh2DustDummy[i * 3 + 1] = h;
    bh2DustDummy[i * 3 + 2] = Math.sin(ang) * r;
  }

  const bh2DustGeo = new THREE.BufferGeometry();
  bh2DustGeo.setAttribute('position', new THREE.BufferAttribute(bh2DustDummy, 3));
  bh2DustGeo.setAttribute('aRadius', new THREE.BufferAttribute(bh2DustRad, 1));
  bh2DustGeo.setAttribute('aAngle', new THREE.BufferAttribute(bh2DustAng, 1));
  bh2DustGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(bh2DustSpd, 1));
  bh2DustGeo.setAttribute('aHeight', new THREE.BufferAttribute(bh2DustH, 1));
  bh2DustGeo.setAttribute('aSize', new THREE.BufferAttribute(bh2DustSize, 1));
  bh2DustGeo.setAttribute('aPhase', new THREE.BufferAttribute(bh2DustPhase, 1));
  bh2DustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bh2DustAlpha, 1));
  bh2DustGeo.setAttribute('aColor', new THREE.BufferAttribute(bh2DustCol, 3));

  const bh2DustMat = createQuasarDustShroudMaterial(softSprite, pixelRatio);
  const bh2DustPoints = new THREE.Points(bh2DustGeo, bh2DustMat);
  bh2DustPoints.frustumCulled = false;
  bh2DustPoints.renderOrder = 4;
  bh2DiskTiltGroup.add(bh2DustPoints);
  geometries.push(bh2DustGeo);
  materials.push(bh2DustMat);

  // Bipolar Relativistic Polar Jets (Parabolic Magnetic Collimation: Outer Cocoon + Helical Sheath + Synchrotron Spine)
  const bh2JetsGroup = new THREE.Group();
  bh2DiskTiltGroup.add(bh2JetsGroup);

  function buildParabolicJetGeometry(
    len: number,
    throatR: number,
    tipR: number,
    radSegs: number,
    heightSegs: number,
    baseOffset: number,
  ): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(1, 1, len, radSegs, heightSegs, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < pos.count; vi++) {
      const x = pos.getX(vi);
      const y = pos.getY(vi);
      const z = pos.getZ(vi);
      const t = THREE.MathUtils.clamp((y + len * 0.5) / len, 0, 1);
      const pinch = 1.0 - 0.14 * Math.sin(t * Math.PI * 2.0);
      const rScale = (throatR + (tipR - throatR) * Math.pow(t, 0.68)) * pinch;
      pos.setXYZ(vi, x * rScale, y + len * 0.5 + baseOffset, z * rScale);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  const bh2JetOuterLen = 28.0;
  const bh2JetOuterGeo = buildParabolicJetGeometry(bh2JetOuterLen, 0.26, 2.75, 48, 28, 1.82);

  const bh2JetInnerLen = 26.2;
  const bh2JetInnerGeo = buildParabolicJetGeometry(bh2JetInnerLen, 0.14, 1.24, 40, 24, 1.84);

  const bh2JetSpineLen = 23.5;
  const bh2JetSpineGeo = buildParabolicJetGeometry(bh2JetSpineLen, 0.08, 0.44, 28, 20, 1.88);

  const bh2JetSheathMat = createQuasarPolarJetMaterial(0xa78bfa, 0x6d28d9);
  const bh2JetCoreMat = createQuasarPolarJetMaterial(0xe0f2fe, 0x38bdf8);
  const bh2JetSpineMat = createQuasarPolarJetMaterial(0xffffff, 0x7dd3fc);

  const bh2NorthJetOuter = new THREE.Mesh(bh2JetOuterGeo, bh2JetSheathMat);
  const bh2NorthJetInner = new THREE.Mesh(bh2JetInnerGeo, bh2JetCoreMat);
  const bh2NorthJetSpine = new THREE.Mesh(bh2JetSpineGeo, bh2JetSpineMat);
  bh2NorthJetOuter.renderOrder = 6;
  bh2NorthJetInner.renderOrder = 6;
  bh2NorthJetSpine.renderOrder = 6;
  bh2JetsGroup.add(bh2NorthJetOuter, bh2NorthJetInner, bh2NorthJetSpine);

  const bh2SouthJetGroup = new THREE.Group();
  bh2SouthJetGroup.rotation.x = Math.PI;
  const bh2SouthJetOuter = new THREE.Mesh(bh2JetOuterGeo, bh2JetSheathMat);
  const bh2SouthJetInner = new THREE.Mesh(bh2JetInnerGeo, bh2JetCoreMat);
  const bh2SouthJetSpine = new THREE.Mesh(bh2JetSpineGeo, bh2JetSpineMat);
  bh2SouthJetOuter.renderOrder = 6;
  bh2SouthJetInner.renderOrder = 6;
  bh2SouthJetSpine.renderOrder = 6;
  bh2SouthJetGroup.add(bh2SouthJetOuter, bh2SouthJetInner, bh2SouthJetSpine);
  bh2JetsGroup.add(bh2SouthJetGroup);

  geometries.push(bh2JetOuterGeo, bh2JetInnerGeo, bh2JetSpineGeo);
  materials.push(bh2JetSheathMat, bh2JetCoreMat, bh2JetSpineMat);

  const bh2JetPartCount = 5200;
  const randBh2Jet = createSeededRandom(7177);
  const bh2JetDummy = new Float32Array(bh2JetPartCount * 3);
  const bh2JetPoleSign = new Float32Array(bh2JetPartCount);
  const bh2JetPhase = new Float32Array(bh2JetPartCount);
  const bh2JetSpeed = new Float32Array(bh2JetPartCount);
  const bh2JetSpread = new Float32Array(bh2JetPartCount);
  const bh2JetSize = new Float32Array(bh2JetPartCount);
  const bh2JetCol = new Float32Array(bh2JetPartCount * 3);

  for (let i = 0; i < bh2JetPartCount; i++) {
    const sign = i % 2 === 0 ? 1 : -1;
    const mixT = randBh2Jet();
    tempColor.lerpColors(qWhiteCyan, qElectricCyan, mixT * 0.65);
    if (mixT > 0.45) tempColor.lerp(qViolet, (mixT - 0.45) / 0.55);

    bh2JetPoleSign[i] = sign;
    bh2JetPhase[i] = randBh2Jet() * Math.PI * 2;
    bh2JetSpeed[i] = 0.24 + randBh2Jet() * 0.44;
    bh2JetSpread[i] = randBh2Jet();
    bh2JetSize[i] = 0.22 + randBh2Jet() * 0.58;
    bh2JetCol[i * 3] = tempColor.r;
    bh2JetCol[i * 3 + 1] = tempColor.g;
    bh2JetCol[i * 3 + 2] = tempColor.b;
    bh2JetDummy[i * 3] = 0;
    bh2JetDummy[i * 3 + 1] = sign * 3.0;
    bh2JetDummy[i * 3 + 2] = 0;
  }

  const bh2JetPartGeo = new THREE.BufferGeometry();
  bh2JetPartGeo.setAttribute('position', new THREE.BufferAttribute(bh2JetDummy, 3));
  bh2JetPartGeo.setAttribute('aPoleSign', new THREE.BufferAttribute(bh2JetPoleSign, 1));
  bh2JetPartGeo.setAttribute('aPhase', new THREE.BufferAttribute(bh2JetPhase, 1));
  bh2JetPartGeo.setAttribute('aSpeed', new THREE.BufferAttribute(bh2JetSpeed, 1));
  bh2JetPartGeo.setAttribute('aSpread', new THREE.BufferAttribute(bh2JetSpread, 1));
  bh2JetPartGeo.setAttribute('aSize', new THREE.BufferAttribute(bh2JetSize, 1));
  bh2JetPartGeo.setAttribute('aColor', new THREE.BufferAttribute(bh2JetCol, 3));

  const bh2JetParticleMat = createQuasarJetParticleMaterial(softSprite, pixelRatio);
  const bh2JetPoints = new THREE.Points(bh2JetPartGeo, bh2JetParticleMat);
  bh2JetPoints.frustumCulled = false;
  bh2JetPoints.renderOrder = 6;
  bh2JetsGroup.add(bh2JetPoints);
  geometries.push(bh2JetPartGeo);
  materials.push(bh2JetParticleMat);

  // Dynamic Spacetime Curvature & Gravitational Wave Funnel Grid around BH2
  const bh2SpacetimeGeo = new THREE.PlaneGeometry(56, 56, 72, 72);
  const bh2SpacetimeMat = createQuasarSpacetimeWarpMaterial();
  const bh2SpacetimeMesh = new THREE.Mesh(bh2SpacetimeGeo, bh2SpacetimeMat);
  bh2SpacetimeMesh.rotation.x = -Math.PI / 2;
  bh2SpacetimeMesh.position.y = -0.35;
  bh2SpacetimeMesh.renderOrder = 1;
  bh2DiskTiltGroup.add(bh2SpacetimeMesh);
  geometries.push(bh2SpacetimeGeo);
  materials.push(bh2SpacetimeMat);

  function syncDiskParticleBudget(rawPrimaryCount: number, rawBh2Count = initialConfig.bh2.diskParticleCount) {
    const primaryCount = THREE.MathUtils.clamp(Math.round(rawPrimaryCount), 10000, MAX_DISK_PARTICLES);
    const secondaryCount = THREE.MathUtils.clamp(Math.round(rawBh2Count), 10000, MAX_BH2_PARTICLES);
    diskGeo.setDrawRange(0, primaryCount);
    bh2DiskGeo.setDrawRange(0, secondaryCount);
    diskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(85000 / primaryCount, 0.32),
      0.62,
      1.45,
    );
    bh2DiskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(95000 / secondaryCount, 0.32),
      0.62,
      1.45,
    );
  }

  syncDiskParticleBudget(initialConfig.diskParticleCount, initialConfig.bh2.diskParticleCount);

  const bh2ProxyGeo = new THREE.SphereGeometry(2.3, 16, 16);
  const bh2Proxy = new THREE.Mesh(bh2ProxyGeo, proxyMat);
  bh2Proxy.layers.set(1);
  bh2Proxy.userData.inspectId = 'blackhole2';
  bh2RootGroup.add(bh2Proxy);
  geometries.push(bh2ProxyGeo);

  // ---------------------------------------------------------------------------
  // 8. 360° Seamless Galactic Milky Way Band, Nebula Dust & Full-Sky Starfield
  // ---------------------------------------------------------------------------
  const galacticGroup = new THREE.Group();
  galacticGroup.rotation.set(0.54, 0.22, -0.44);
  scene.add(galacticGroup);

  const milkyWayCount = 38000;
  const randMW = createSeededRandom(9001);
  const mwPositions = new Float32Array(milkyWayCount * 3);
  const mwColors = new Float32Array(milkyWayCount * 3);
  const mwSizes = new Float32Array(milkyWayCount);
  const mwPhases = new Float32Array(milkyWayCount);

  const mwPureWhite = new THREE.Color('#ffffff');
  const mwIceBlue = new THREE.Color('#c7e0ff');
  const mwWarmRose = new THREE.Color('#ffd8cc');
  const mwAmberCore = new THREE.Color('#ffe6b8');

  for (let i = 0; i < milkyWayCount; i++) {
    // Seamless 360-degree azimuth around the tilted galactic equator
    const azimuth = randMW() * Math.PI * 2;
    // Concentrate densely near the galactic plane while softly spreading outward
    const latSpread = ((randMW() + randMW() + randMW() + randMW()) / 4 - 0.5) * 1.15;
    const radius = 1750 + randMW() * 620;

    const cosLat = Math.cos(latSpread);
    mwPositions[i * 3] = Math.cos(azimuth) * cosLat * radius;
    mwPositions[i * 3 + 1] = Math.sin(latSpread) * radius;
    mwPositions[i * 3 + 2] = Math.sin(azimuth) * cosLat * radius;

    // Gentle galactic spiral arm brightness modulation + dark rift contrast
    const spiralWave = 0.72 + 0.28 * Math.sin(azimuth * 2.0 + 0.8);
    const dustRift =
      Math.abs(latSpread) < 0.045 && Math.sin(azimuth * 5.0 + 1.4) > 0.3 ? 0.48 : 1.0;

    const tintPick = randMW();
    if (tintPick < 0.45) tempColor.copy(mwPureWhite);
    else if (tintPick < 0.74) tempColor.copy(mwIceBlue);
    else if (tintPick < 0.90) tempColor.copy(mwWarmRose);
    else tempColor.copy(mwAmberCore);

    const equatorBoost = 1.0 - Math.min(Math.abs(latSpread) / 0.48, 0.68);
    const bright =
      (0.46 + Math.pow(randMW(), 1.3) * 0.86) * equatorBoost * spiralWave * dustRift * 1.18;

    mwColors[i * 3] = tempColor.r * bright;
    mwColors[i * 3 + 1] = tempColor.g * bright;
    mwColors[i * 3 + 2] = tempColor.b * bright;
    mwSizes[i] = 2.0 + Math.pow(randMW(), 2.1) * 5.4;
    mwPhases[i] = randMW() * Math.PI * 2;
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPositions, 3));
  mwGeo.setAttribute('aColor', new THREE.BufferAttribute(mwColors, 3));
  mwGeo.setAttribute('aSize', new THREE.BufferAttribute(mwSizes, 1));
  mwGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(mwPhases, 1));
  const mwMat = createStarShaderMaterial(crispSprite, pixelRatio, 1.0);
  const milkyWayPoints = new THREE.Points(mwGeo, mwMat);
  milkyWayPoints.frustumCulled = false;
  galacticGroup.add(milkyWayPoints);
  geometries.push(mwGeo);
  materials.push(mwMat);

  // Volumetric Nebula Stardust Clouds along the full 360° Galactic Band
  const nebulaCount = 320;
  const nebPositions = new Float32Array(nebulaCount * 3);
  const nebColors = new Float32Array(nebulaCount * 3);
  const nebSizes = new Float32Array(nebulaCount);
  const nebPhases = new Float32Array(nebulaCount);

  for (let i = 0; i < nebulaCount; i++) {
    const az = (i / nebulaCount) * Math.PI * 2 + (randMW() - 0.5) * 0.14;
    const lat = ((randMW() + randMW()) / 2 - 0.5) * 0.34;
    const rad = 1820 + randMW() * 480;
    const cosL = Math.cos(lat);

    nebPositions[i * 3] = Math.cos(az) * cosL * rad;
    nebPositions[i * 3 + 1] = Math.sin(lat) * rad;
    nebPositions[i * 3 + 2] = Math.sin(az) * cosL * rad;

    const p = randMW();
    if (p < 0.34) tempColor.setRGB(0.32, 0.52, 0.94);      // Deep cosmic blue
    else if (p < 0.64) tempColor.setRGB(0.68, 0.36, 0.78); // Galactic violet-rose
    else if (p < 0.86) tempColor.setRGB(0.94, 0.54, 0.36); // Warm amber stardust
    else tempColor.setRGB(0.36, 0.74, 0.84);               // Teal nebula mist

    const nebBright = 0.42 + randMW() * 0.44;
    nebColors[i * 3] = tempColor.r * nebBright;
    nebColors[i * 3 + 1] = tempColor.g * nebBright;
    nebColors[i * 3 + 2] = tempColor.b * nebBright;
    nebSizes[i] = 62.0 + randMW() * 78.0;
    nebPhases[i] = randMW() * Math.PI * 2;
  }

  const nebGeo = new THREE.BufferGeometry();
  nebGeo.setAttribute('position', new THREE.BufferAttribute(nebPositions, 3));
  nebGeo.setAttribute('aColor', new THREE.BufferAttribute(nebColors, 3));
  nebGeo.setAttribute('aSize', new THREE.BufferAttribute(nebSizes, 1));
  nebGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(nebPhases, 1));
  const nebMat = createStarShaderMaterial(nebulaTex, pixelRatio, 0.48);
  const nebulaPoints = new THREE.Points(nebGeo, nebMat);
  nebulaPoints.frustumCulled = false;
  galacticGroup.add(nebulaPoints);
  geometries.push(nebGeo);
  materials.push(nebMat);

  const starCount = 8500;
  const randStars = createSeededRandom(55123);
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    const theta = randStars() * Math.PI * 2;
    const phi = Math.acos(2 * randStars() - 1);
    const radius = 1650 + randStars() * 1450;

    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    starPositions[i * 3 + 2] = radius * Math.cos(phi);

    const spec = randStars();
    if (spec < 0.56) tempColor.setRGB(0.92, 0.96, 1.0);
    else if (spec < 0.78) tempColor.setRGB(1.0, 0.90, 0.74);
    else if (spec < 0.92) tempColor.setRGB(0.68, 0.84, 1.0);
    else tempColor.setRGB(1.0, 0.74, 0.65);

    const brightness = 0.4 + Math.pow(randStars(), 1.75) * 0.88;
    starColors[i * 3] = tempColor.r * brightness;
    starColors[i * 3 + 1] = tempColor.g * brightness;
    starColors[i * 3 + 2] = tempColor.b * brightness;
    starSizes[i] = 2.1 + Math.pow(randStars(), 2.35) * 5.8;
    starPhases[i] = randStars() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(starPhases, 1));
  const starMat = createStarShaderMaterial(crispSprite, pixelRatio, 0.96);
  const starfieldPoints = new THREE.Points(starGeo, starMat);
  starfieldPoints.frustumCulled = false;
  scene.add(starfieldPoints);
  geometries.push(starGeo);
  materials.push(starMat);

  // ---------------------------------------------------------------------------
  // 9. Hyper-Real Interaction FX: GPU Sparks, Volumetric Fireballs, Shockwaves & 3D Debris
  // ---------------------------------------------------------------------------
  const sparkPos = new Float32Array(SPARK_POOL_SIZE * 3);
  const sparkVel = new Float32Array(SPARK_POOL_SIZE * 3);
  const sparkCol = new Float32Array(SPARK_POOL_SIZE * 3);
  const sparkSizes = new Float32Array(SPARK_POOL_SIZE);
  const sparkHeats = new Float32Array(SPARK_POOL_SIZE);
  const sparkAge = new Float32Array(SPARK_POOL_SIZE);
  const sparkMaxAge = new Float32Array(SPARK_POOL_SIZE);

  for (let i = 0; i < SPARK_POOL_SIZE; i++) {
    sparkAge[i] = 999;
    sparkMaxAge[i] = 1;
    sparkPos[i * 3 + 1] = 9999;
    sparkSizes[i] = 0.35;
    sparkHeats[i] = 0;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkCol, 3));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSizes, 1));
  sparkGeo.setAttribute('aHeat', new THREE.BufferAttribute(sparkHeats, 1));
  const sparkMat = createSparkShaderMaterial(softSprite, pixelRatio);
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 8;
  scene.add(sparkPoints);
  geometries.push(sparkGeo);
  materials.push(sparkMat);

  let sparkCursor = 0;
  function emitSpark(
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
    size = 0.42,
  ) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % SPARK_POOL_SIZE;

    sparkPos[idx * 3] = px;
    sparkPos[idx * 3 + 1] = py;
    sparkPos[idx * 3 + 2] = pz;

    sparkVel[idx * 3] = vx;
    sparkVel[idx * 3 + 1] = vy;
    sparkVel[idx * 3 + 2] = vz;

    sparkCol[idx * 3] = r;
    sparkCol[idx * 3 + 1] = g;
    sparkCol[idx * 3 + 2] = b;

    sparkSizes[idx] = size;
    sparkHeats[idx] = 1.0;
    sparkAge[idx] = 0;
    sparkMaxAge[idx] = life;
  }

  function emitCollisionBurst(
    point: THREE.Vector3,
    r: number,
    g: number,
    b: number,
    count: number,
    speedScale: number,
    baseSize = 0.48,
  ) {
    for (let i = 0; i < count; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = (0.35 + Math.pow(Math.random(), 0.75) * 1.15) * speedScale;
      emitSpark(
        point.x + (Math.random() - 0.5) * 0.28,
        point.y + (Math.random() - 0.5) * 0.28,
        point.z + (Math.random() - 0.5) * 0.28,
        Math.sin(ph) * Math.cos(th) * sp,
        Math.sin(ph) * Math.sin(th) * sp,
        Math.cos(ph) * sp,
        r,
        g,
        b,
        0.55 + Math.random() * 0.95,
        baseSize * (0.65 + Math.random() * 1.05),
      );
    }
  }

  // Long-Lived Swirling Cosmic Dust Cloud Pool (Pulverized Asteroid Micro-Grains)
  const cosmicDustPos = new Float32Array(COSMIC_DUST_POOL_SIZE * 3);
  const cosmicDustVel = new Float32Array(COSMIC_DUST_POOL_SIZE * 3);
  const cosmicDustCol = new Float32Array(COSMIC_DUST_POOL_SIZE * 3);
  const cosmicDustSizes = new Float32Array(COSMIC_DUST_POOL_SIZE);
  const cosmicDustAlphas = new Float32Array(COSMIC_DUST_POOL_SIZE);
  const cosmicDustPhases = new Float32Array(COSMIC_DUST_POOL_SIZE);
  const cosmicDustAge = new Float32Array(COSMIC_DUST_POOL_SIZE);
  const cosmicDustMaxAge = new Float32Array(COSMIC_DUST_POOL_SIZE);

  for (let i = 0; i < COSMIC_DUST_POOL_SIZE; i++) {
    cosmicDustAge[i] = 999;
    cosmicDustMaxAge[i] = 1;
    cosmicDustPos[i * 3 + 1] = 9999;
    cosmicDustSizes[i] = 0.25;
    cosmicDustAlphas[i] = 0;
    cosmicDustPhases[i] = Math.random() * Math.PI * 2;
  }

  const cosmicDustGeo = new THREE.BufferGeometry();
  cosmicDustGeo.setAttribute('position', new THREE.BufferAttribute(cosmicDustPos, 3));
  cosmicDustGeo.setAttribute('aColor', new THREE.BufferAttribute(cosmicDustCol, 3));
  cosmicDustGeo.setAttribute('aSize', new THREE.BufferAttribute(cosmicDustSizes, 1));
  cosmicDustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(cosmicDustAlphas, 1));
  cosmicDustGeo.setAttribute('aPhase', new THREE.BufferAttribute(cosmicDustPhases, 1));
  const cosmicDustMat = createCosmicDustShaderMaterial(softSprite, pixelRatio);
  const cosmicDustPoints = new THREE.Points(cosmicDustGeo, cosmicDustMat);
  cosmicDustPoints.frustumCulled = false;
  cosmicDustPoints.renderOrder = 7;
  scene.add(cosmicDustPoints);
  geometries.push(cosmicDustGeo);
  materials.push(cosmicDustMat);

  let cosmicDustCursor = 0;
  function emitCosmicDustCloud(
    point: THREE.Vector3,
    baseVel: THREE.Vector3,
    classIndex: number,
    count: number,
    spreadRadius: number,
    speedSpread: number,
    baseSize = 0.28,
  ) {
    for (let i = 0; i < count; i++) {
      const idx = cosmicDustCursor;
      cosmicDustCursor = (cosmicDustCursor + 1) % COSMIC_DUST_POOL_SIZE;

      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const rad = Math.random() * spreadRadius;
      const dx = Math.sin(ph) * Math.cos(th);
      const dy = Math.sin(ph) * Math.sin(th);
      const dz = Math.cos(ph);

      cosmicDustPos[idx * 3] = point.x + dx * rad;
      cosmicDustPos[idx * 3 + 1] = point.y + dy * rad;
      cosmicDustPos[idx * 3 + 2] = point.z + dz * rad;

      const sp = (0.25 + Math.random() * 0.95) * speedSpread;
      cosmicDustVel[idx * 3] = baseVel.x * 0.9 + dx * sp;
      cosmicDustVel[idx * 3 + 1] = baseVel.y * 0.9 + dy * sp;
      cosmicDustVel[idx * 3 + 2] = baseVel.z * 0.9 + dz * sp;

      const tone = Math.random();
      if (classIndex === 0) {
        // Basalt & Silicate ochre/ember dust
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.88 : 0.96;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.58 : 0.72;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.36 : 0.48;
      } else if (classIndex === 1) {
        // Metallic iron-nickel silver & warm bronze shimmer
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.86 : 0.92;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.84 : 0.74;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.82 : 0.54;
      } else if (classIndex === 2) {
        // Cryo-vapor & icy crystal dust
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.64 : 0.86;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.92 : 0.96;
        cosmicDustCol[idx * 3 + 2] = 1.0;
      } else if (classIndex === 3) {
        // Magma Chondrite ember dust
        cosmicDustCol[idx * 3] = 1.0;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.42 : 0.62;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.14 : 0.28;
      } else if (classIndex === 4) {
        // Obsidian Shard violet-silver dust
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.62 : 0.78;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.45 : 0.62;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.88 : 0.98;
      } else if (classIndex === 5) {
        // Pyrite Gold warm brass dust
        cosmicDustCol[idx * 3] = 0.98;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.82 : 0.90;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.32 : 0.48;
      } else {
        // Crystal Quartzite iridescent pink-cyan dust
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.94 : 0.58;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.65 : 0.92;
        cosmicDustCol[idx * 3 + 2] = tone < 0.5 ? 0.96 : 1.0;
      }

      cosmicDustSizes[idx] = baseSize * (0.45 + Math.random() * 1.15);
      cosmicDustAlphas[idx] = 0.08;
      cosmicDustPhases[idx] = Math.random() * Math.PI * 2;
      cosmicDustAge[idx] = 0;
      cosmicDustMaxAge[idx] = 6.5 + Math.random() * 7.5;
    }
    cosmicDustGeo.attributes.position.needsUpdate = true;
    cosmicDustGeo.attributes.aAlpha.needsUpdate = true;
    cosmicDustGeo.attributes.aColor.needsUpdate = true;
    cosmicDustGeo.attributes.aSize.needsUpdate = true;
    cosmicDustGeo.attributes.aPhase.needsUpdate = true;
  }

  // Regional Non-Uniform Drifting Dust Clouds Pool (Click-Spawnable & Gravity-Responsive)
  const regionDustPos = new Float32Array(REGION_DUST_POOL_SIZE * 3);
  const regionDustVel = new Float32Array(REGION_DUST_POOL_SIZE * 3);
  const regionDustCol = new Float32Array(REGION_DUST_POOL_SIZE * 3);
  const regionDustSizes = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustAlphas = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustBaseAlpha = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustPhases = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustAge = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustMaxAge = new Float32Array(REGION_DUST_POOL_SIZE);
  const regionDustMobility = new Float32Array(REGION_DUST_POOL_SIZE);

  for (let i = 0; i < REGION_DUST_POOL_SIZE; i++) {
    regionDustAge[i] = 999;
    regionDustMaxAge[i] = 1;
    regionDustPos[i * 3 + 1] = 9999;
    regionDustSizes[i] = 1.0;
    regionDustAlphas[i] = 0;
    regionDustBaseAlpha[i] = 0.5;
    regionDustPhases[i] = Math.random() * Math.PI * 2;
    regionDustMobility[i] = 1.0;
  }

  const regionDustGeo = new THREE.BufferGeometry();
  regionDustGeo.setAttribute('position', new THREE.BufferAttribute(regionDustPos, 3));
  regionDustGeo.setAttribute('aColor', new THREE.BufferAttribute(regionDustCol, 3));
  regionDustGeo.setAttribute('aSize', new THREE.BufferAttribute(regionDustSizes, 1));
  regionDustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(regionDustAlphas, 1));
  regionDustGeo.setAttribute('aPhase', new THREE.BufferAttribute(regionDustPhases, 1));
  const regionDustMat = createCosmicDustShaderMaterial(softSprite, pixelRatio);
  const regionDustPoints = new THREE.Points(regionDustGeo, regionDustMat);
  regionDustPoints.frustumCulled = false;
  regionDustPoints.renderOrder = 6;
  scene.add(regionDustPoints);
  geometries.push(regionDustGeo);
  materials.push(regionDustMat);

  let regionDustCursor = 0;
  let dustRegionThemeCounter = 0;
  const DUST_REGION_PALETTES = [
    { a: [1.0, 0.72, 0.36], b: [0.92, 0.42, 0.22], c: [0.58, 0.32, 0.24] }, // Golden Silicate & Rust
    { a: [0.56, 0.86, 1.0], b: [0.34, 0.62, 0.96], c: [0.78, 0.94, 1.0] }, // Cryo Sapphire Mist
    { a: [0.84, 0.52, 1.0], b: [0.52, 0.36, 0.94], c: [0.98, 0.74, 0.92] }, // Amethyst Ion Nebula
    { a: [0.42, 0.94, 0.76], b: [0.24, 0.72, 0.84], c: [0.76, 1.0, 0.88] }, // Emerald Ethereal Veil
    { a: [1.0, 0.54, 0.66], b: [0.96, 0.78, 0.48], c: [0.68, 0.34, 0.58] }, // Rose & Amber Stardust
    { a: [0.86, 0.88, 0.96], b: [0.64, 0.72, 0.88], c: [0.98, 0.84, 0.62] }, // Silver-Gold Cosmic Veil
  ];

  function spawnDustCloudRegionAt(worldPos?: THREE.Vector3) {
    dustRegionThemeCounter += 1;
    const pal = DUST_REGION_PALETTES[dustRegionThemeCounter % DUST_REGION_PALETTES.length];

    let centerPos: THREE.Vector3;
    if (worldPos) {
      const rel = worldPos.clone().sub(bh1Pos);
      if (rel.lengthSq() < 0.01) rel.set(24, 0, 0);
      const rClamp = THREE.MathUtils.clamp(rel.length(), 4.5, 1400.0);
      centerPos = bh1Pos.clone().add(rel.normalize().multiplyScalar(rClamp));
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rad = 28.0 + Math.pow(Math.random(), 0.65) * 760.0;
      centerPos = bh1Pos
        .clone()
        .add(new THREE.Vector3(Math.cos(ang) * rad, (Math.random() - 0.5) * 75.0, Math.sin(ang) * rad));
    }

    // Coherent regional free-drift vector (gentle wandering stream so the cloud stays together as a region)
    const relFromBh = centerPos.clone().sub(bh1Pos);
    const tan = new THREE.Vector3(-relFromBh.z, 0, relFromBh.x);
    if (tan.lengthSq() < 0.001) tan.set(0, 0, 1);
    tan.normalize();
    const driftDir = tan
      .clone()
      .multiplyScalar(Math.random() < 0.75 ? 1 : -1)
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.7))
      .normalize();
    const driftSpeed = 0.45 + Math.random() * 1.15;
    const groupVel = driftDir.multiplyScalar(driftSpeed);

    // Build 5..8 irregular asymmetric sub-lobes & filament arms so the cloud looks non-uniform
    const lobeCount = 5 + Math.floor(Math.random() * 4);
    const lobes: Array<{
      ox: number;
      oy: number;
      oz: number;
      sx: number;
      sy: number;
      sz: number;
      weight: number;
      swirlX: number;
      swirlY: number;
      swirlZ: number;
      bright: number;
    }> = [];
    for (let l = 0; l < lobeCount; l++) {
      const th = Math.random() * Math.PI * 2;
      const lobeDist = l === 0 ? 0.6 : 1.8 + Math.random() * 6.8;
      const stretch = 1.4 + Math.random() * 2.8;
      lobes.push({
        ox: Math.cos(th) * lobeDist,
        oy: (Math.random() - 0.5) * 2.8,
        oz: Math.sin(th) * lobeDist,
        sx: stretch * (0.9 + Math.random() * 1.5),
        sy: 0.65 + Math.random() * 1.35,
        sz: (1.0 + Math.random() * 1.8) * (l % 2 === 0 ? 1.2 : 0.75),
        weight: l < 2 ? 1.5 : 0.65 + Math.random() * 0.85,
        swirlX: (Math.random() - 0.5) * 0.16,
        swirlY: (Math.random() - 0.5) * 0.08,
        swirlZ: (Math.random() - 0.5) * 0.16,
        bright: 0.65 + Math.random() * 0.65,
      });
    }

    const particleBudget = 300;
    for (let i = 0; i < particleBudget; i++) {
      const idx = regionDustCursor;
      regionDustCursor = (regionDustCursor + 1) % REGION_DUST_POOL_SIZE;

      const lobe = lobes[Math.floor(Math.pow(Math.random(), 1.15) * lobeCount) % lobeCount];
      // Non-uniform radial clustering (dense knots + wispy outer tendrils)
      const u = Math.pow(Math.random(), 1.45);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const lx = Math.sin(ph) * Math.cos(th) * u * lobe.sx;
      const ly = Math.cos(ph) * u * lobe.sy;
      const lz = Math.sin(ph) * Math.sin(th) * u * lobe.sz;

      regionDustPos[idx * 3] = centerPos.x + lobe.ox + lx;
      regionDustPos[idx * 3 + 1] = centerPos.y + lobe.oy + ly;
      regionDustPos[idx * 3 + 2] = centerPos.z + lobe.oz + lz;

      // Coherent bulk regional drift + tiny internal turbulence so it travels as a region
      regionDustVel[idx * 3] = groupVel.x + lobe.swirlX + (Math.random() - 0.5) * 0.14;
      regionDustVel[idx * 3 + 1] = groupVel.y + lobe.swirlY + (Math.random() - 0.5) * 0.08;
      regionDustVel[idx * 3 + 2] = groupVel.z + lobe.swirlZ + (Math.random() - 0.5) * 0.14;

      const tonePick = Math.random();
      const rgb = tonePick < 0.48 ? pal.a : tonePick < 0.82 ? pal.b : pal.c;
      const shade = (0.55 + (1.0 - u) * 0.55) * lobe.bright;
      regionDustCol[idx * 3] = Math.min(1.0, rgb[0] * shade);
      regionDustCol[idx * 3 + 1] = Math.min(1.0, rgb[1] * shade);
      regionDustCol[idx * 3 + 2] = Math.min(1.0, rgb[2] * shade);

      const isWispyPuff = Math.random() < 0.36;
      regionDustSizes[idx] = isWispyPuff
        ? 1.6 + Math.random() * 2.1
        : 0.45 + Math.random() * 1.15;
      regionDustBaseAlpha[idx] = isWispyPuff
        ? 0.24 + (1.0 - u) * 0.28
        : 0.42 + (1.0 - u) * 0.40;
      regionDustAlphas[idx] = 0.02;
      regionDustPhases[idx] = Math.random() * Math.PI * 2;
      regionDustAge[idx] = 0;
      regionDustMaxAge[idx] = 65.0 + Math.random() * 50.0;
      regionDustMobility[idx] = 0.65 + Math.random() * 0.72;
    }

    regionDustGeo.attributes.position.needsUpdate = true;
    regionDustGeo.attributes.aAlpha.needsUpdate = true;
    regionDustGeo.attributes.aColor.needsUpdate = true;
    regionDustGeo.attributes.aSize.needsUpdate = true;
    regionDustGeo.attributes.aPhase.needsUpdate = true;

    const hexColor = new THREE.Color(pal.a[0], pal.a[1], pal.a[2]).getHex();
    triggerShockwave(centerPos, hexColor, 4.2, 0.72);
  }

  // Supersonic Plasma Shockwave Rings Pool (Pre-warmed GPU Shader)
  const shockwavePool: ShockwaveItem[] = [];
  const swGeo = new THREE.RingGeometry(0.15, 1.0, 64);
  geometries.push(swGeo);
  for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
    const swMat = createShockwaveShaderMaterial();
    materials.push(swMat);
    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.visible = false;
    swMesh.renderOrder = 8;
    scene.add(swMesh);
    shockwavePool.push({
      mesh: swMesh,
      mat: swMat,
      active: false,
      age: 0,
      maxAge: 1.0,
      maxScale: 5.0,
    });
  }

  function triggerShockwave(pos: THREE.Vector3, colorHex: number, maxScale: number, maxAge = 0.95) {
    const item = shockwavePool.find((s) => !s.active) ?? shockwavePool[0];
    item.active = true;
    item.age = 0;
    item.maxAge = maxAge;
    item.maxScale = maxScale;
    item.mat.uniforms.uColor.value.setHex(colorHex);
    item.mat.uniforms.uProgress.value = 0;
    item.mesh.position.copy(pos);
    item.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    item.mesh.scale.setScalar(0.2);
    item.mesh.visible = true;
  }

  // Volumetric Animated Fireball Spheres Pool (Zero-Hitch Pre-Warmed GPU Shader)
  const explosionPool: ExplosionFireballItem[] = [];
  const expGeo = new THREE.SphereGeometry(1.0, 36, 36);
  geometries.push(expGeo);
  for (let i = 0; i < EXPLOSION_POOL_SIZE; i++) {
    const expMat = createExplosionFireballMaterial();
    materials.push(expMat);
    const expMesh = new THREE.Mesh(expGeo, expMat);
    expMesh.visible = false;
    expMesh.renderOrder = 8;
    scene.add(expMesh);
    explosionPool.push({
      mesh: expMesh,
      mat: expMat,
      active: false,
      age: 0,
      maxAge: 1.2,
      maxRadius: 2.5,
    });
  }

  // 3D Glowing Molten Debris Chunks Instanced Pool
  const debrisGeo = createSculptedAsteroidGeometry(2.7, 1.35, 0.72, 0.94);
  const debrisMat = new THREE.MeshStandardMaterial({
    map: asteroidTex.map,
    bumpMap: asteroidTex.bumpMap,
    bumpScale: 0.085,
    roughness: 0.55,
    metalness: 0.25,
    color: 0xffb380,
    emissive: new THREE.Color('#ff5e14'),
    emissiveIntensity: 1.85,
  });
  geometries.push(debrisGeo);
  materials.push(debrisMat);

  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_POOL_SIZE);
  debrisMesh.frustumCulled = false;
  debrisMesh.renderOrder = 7;
  scene.add(debrisMesh);

  const debrisPool: DebrisItem[] = [];
  for (let i = 0; i < DEBRIS_POOL_SIZE; i++) {
    debrisPool.push({
      active: false,
      age: 0,
      maxAge: 1.4,
      baseScale: 0.35,
      pos: new THREE.Vector3(0, 9999, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
    });
    _scaleVec.setScalar(0.0001);
    _mat4.compose(debrisPool[i].pos, _quat, _scaleVec);
    debrisMesh.setMatrixAt(i, _mat4);
  }
  debrisMesh.instanceMatrix.needsUpdate = true;

  let debrisCursor = 0;
  function emitDebrisBurst(point: THREE.Vector3, count: number, speedScale: number, chunkScale: number) {
    for (let i = 0; i < count; i++) {
      const item = debrisPool[debrisCursor];
      debrisCursor = (debrisCursor + 1) % DEBRIS_POOL_SIZE;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = (0.45 + Math.random() * 0.95) * speedScale;
      item.active = true;
      item.age = 0;
      item.maxAge = 1.05 + Math.random() * 1.1;
      item.baseScale = chunkScale * (0.45 + Math.random() * 0.9);
      item.pos.copy(point).addScaledVector(
        _vec3C.set(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph)),
        0.18 + Math.random() * 0.35,
      );
      item.vel.set(
        Math.sin(ph) * Math.cos(th) * sp,
        Math.sin(ph) * Math.sin(th) * sp,
        Math.cos(ph) * sp,
      );
      item.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      item.rotVel.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    }
  }

  let flashTargetIntensity = 0;
  function triggerExplosion(
    point: THREE.Vector3,
    radiusScale: number,
    options?: {
      coreHex?: number;
      midHex?: number;
      edgeHex?: number;
      shockHex?: number;
      debrisCount?: number;
      sparkCount?: number;
      flashPower?: number;
      duration?: number;
    },
  ) {
    const coreHex = options?.coreHex ?? 0xfff6d6;
    const midHex = options?.midHex ?? 0xff6b1a;
    const edgeHex = options?.edgeHex ?? 0x7a1206;
    const shockHex = options?.shockHex ?? 0xffb347;
    const duration = options?.duration ?? 1.25;

    const item = explosionPool.find((e) => !e.active) ?? explosionPool[0];
    item.active = true;
    item.age = 0;
    item.maxAge = duration;
    item.maxRadius = Math.max(radiusScale * 2.1, 0.9);
    item.mat.uniforms.uProgress.value = 0;
    item.mat.uniforms.uSeed.value = Math.random() * 50.0;
    item.mat.uniforms.uCoreColor.value.setHex(coreHex);
    item.mat.uniforms.uMidColor.value.setHex(midHex);
    item.mat.uniforms.uEdgeColor.value.setHex(edgeHex);
    item.mesh.position.copy(point);
    item.mesh.scale.setScalar(Math.max(radiusScale * 0.32, 0.25));
    item.mesh.visible = true;

    triggerShockwave(point, shockHex, radiusScale * 4.4, duration * 0.85);
    if (radiusScale > 0.85) {
      triggerShockwave(point, coreHex, radiusScale * 2.8, duration * 0.62);
    }

    const sparks = options?.sparkCount ?? Math.round(95 + radiusScale * 55);
    tempColor.setHex(midHex);
    emitCollisionBurst(point, Math.min(1, tempColor.r * 1.15), Math.min(1, tempColor.g * 1.15 + 0.15), Math.min(1, tempColor.b + 0.1), sparks, 4.8 + radiusScale * 2.4, 0.56);

    const debrisCount = options?.debrisCount ?? Math.round(14 + radiusScale * 14);
    if (debrisCount > 0) {
      emitDebrisBurst(point, debrisCount, 3.8 + radiusScale * 1.8, Math.min(0.65, 0.28 + radiusScale * 0.2));
    }

    collisionFlashLight.color.setHex(shockHex);
    collisionFlashLight.position.copy(point);
    flashTargetIntensity = Math.max(flashTargetIntensity, options?.flashPower ?? 95 + radiusScale * 45);
  }

  // ---------------------------------------------------------------------------
  // Pre-allocated Laser Bolt Pool & 5 Composite 3D Procedural Ship Archetypes
  // ---------------------------------------------------------------------------
  const laserBoltCoreGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8);
  laserBoltCoreGeo.rotateX(Math.PI * 0.5);
  const laserBoltSheathGeo = new THREE.CylinderGeometry(0.036, 0.056, 0.44, 10, 1, true);
  laserBoltSheathGeo.rotateX(Math.PI * 0.5);
  geometries.push(laserBoltCoreGeo, laserBoltSheathGeo);
  const laserBoltPool: LaserBoltItem[] = [];
  for (let i = 0; i < LASER_BOLT_POOL_SIZE; i++) {
    const boltGroup = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.push(coreMat, bMat);
    const coreMesh = new THREE.Mesh(laserBoltCoreGeo, coreMat);
    const sheathMesh = new THREE.Mesh(laserBoltSheathGeo, bMat);
    boltGroup.add(coreMesh, sheathMesh);
    boltGroup.visible = false;
    boltGroup.renderOrder = 8;
    scene.add(boltGroup);
    laserBoltPool.push({
      mesh: boltGroup,
      mat: bMat,
      coreMat,
      active: false,
      age: 0,
      maxAge: 0.48,
      vel: new THREE.Vector3(),
    });
  }

  let laserBoltCursor = 0;
  function spawnLaserBolt(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    colorHex: number,
    speed = 28.0,
    thickness = 1.0,
  ) {
    const item = laserBoltPool.find((b) => !b.active) ?? laserBoltPool[laserBoltCursor];
    laserBoltCursor = (laserBoltCursor + 1) % LASER_BOLT_POOL_SIZE;

    _fleetVecC.copy(target).sub(origin);
    const dist = Math.max(_fleetVecC.length(), 0.05);
    _fleetVecC.divideScalar(dist);

    item.active = true;
    item.age = 0;
    item.maxAge = THREE.MathUtils.clamp(dist / speed + 0.08, 0.16, 0.72);
    item.vel.copy(_fleetVecC).multiplyScalar(speed);
    item.mat.color.setHex(colorHex);
    item.mat.opacity = 0.92;
    item.coreMat.opacity = 1.0;
    item.mesh.position.copy(origin);
    item.mesh.scale.set(thickness, thickness, THREE.MathUtils.clamp(thickness * 0.72, 0.35, 1.1));
    _shipQuat.setFromUnitVectors(_shipForward, _fleetVecC);
    item.mesh.quaternion.copy(_shipQuat);
    item.mesh.visible = true;
  }

  // Shared composite ship sub-geometries (built once, disposed on unmount)
  const shipGeoCache = (() => {
    const intNose = new THREE.ConeGeometry(0.11, 0.44, 6);
    intNose.rotateX(Math.PI * 0.5);
    const intSpine = new THREE.BoxGeometry(0.09, 0.065, 0.42);
    const intWing = new THREE.BoxGeometry(0.68, 0.022, 0.21);
    const intStripe = new THREE.BoxGeometry(0.46, 0.028, 0.08);
    const intFin = new THREE.BoxGeometry(0.028, 0.15, 0.22);
    const intCanopy = new THREE.SphereGeometry(0.068, 12, 10);
    const intGun = new THREE.CylinderGeometry(0.015, 0.018, 0.22, 6);
    intGun.rotateX(Math.PI * 0.5);
    const intThruster = new THREE.CylinderGeometry(0.042, 0.058, 0.13, 8);
    intThruster.rotateX(Math.PI * 0.5);

    const frigHull = new THREE.BoxGeometry(0.2, 0.11, 0.68);
    const frigArmor = new THREE.BoxGeometry(0.24, 0.075, 0.46);
    const frigProng = new THREE.BoxGeometry(0.075, 0.065, 0.46);
    const frigBridge = new THREE.BoxGeometry(0.13, 0.12, 0.2);
    const frigFin = new THREE.BoxGeometry(0.62, 0.028, 0.17);
    const frigStripe = new THREE.BoxGeometry(0.56, 0.034, 0.075);
    const frigEngine = new THREE.CylinderGeometry(0.065, 0.082, 0.17, 10);
    frigEngine.rotateX(Math.PI * 0.5);

    const cruisHull = new THREE.CylinderGeometry(0.11, 0.16, 0.92, 8);
    cruisHull.rotateX(Math.PI * 0.5);
    const cruisArmor = new THREE.BoxGeometry(0.26, 0.13, 0.58);
    const cruisWing = new THREE.BoxGeometry(0.84, 0.045, 0.24);
    const cruisStripe = new THREE.BoxGeometry(0.76, 0.052, 0.08);
    const cruisCitadel = new THREE.BoxGeometry(0.15, 0.16, 0.28);
    const cruisPod = new THREE.CylinderGeometry(0.048, 0.062, 0.3, 8);
    cruisPod.rotateX(Math.PI * 0.5);

    const carDeck = new THREE.BoxGeometry(0.48, 0.085, 0.96);
    const carArmor = new THREE.BoxGeometry(0.56, 0.055, 0.68);
    const carHangar = new THREE.BoxGeometry(0.17, 0.13, 0.72);
    const carTower = new THREE.BoxGeometry(0.1, 0.2, 0.24);
    const carPylon = new THREE.ConeGeometry(0.052, 0.22, 6);

    const saucerDisc = new THREE.CylinderGeometry(0.34, 0.38, 0.07, 20);
    const saucerRim = new THREE.TorusGeometry(0.35, 0.032, 10, 24);
    saucerRim.rotateX(Math.PI * 0.5);
    const saucerCoreRing = new THREE.TorusGeometry(0.2, 0.02, 8, 20);
    saucerCoreRing.rotateX(Math.PI * 0.5);
    const saucerDome = new THREE.SphereGeometry(0.155, 14, 12);
    const saucerFin = new THREE.BoxGeometry(0.13, 0.03, 0.26);

    // Corvette (Tàu Hộ Tống Mũi Nhọn Hai Cánh)
    const corvHull = new THREE.ConeGeometry(0.115, 0.72, 6);
    corvHull.rotateX(Math.PI * 0.5);
    const corvCanard = new THREE.BoxGeometry(0.36, 0.022, 0.14);
    const corvTwinWing = new THREE.BoxGeometry(0.64, 0.026, 0.22);
    const corvLance = new THREE.CylinderGeometry(0.014, 0.022, 0.36, 6);
    corvLance.rotateX(Math.PI * 0.5);
    const corvPod = new THREE.CylinderGeometry(0.044, 0.056, 0.24, 8);
    corvPod.rotateX(Math.PI * 0.5);

    // Destroyer (Tàu Khu Trục Pháo Hạng Nặng)
    const destBow = new THREE.BoxGeometry(0.38, 0.09, 0.32);
    const destSpine = new THREE.BoxGeometry(0.18, 0.12, 0.96);
    const destOutrigger = new THREE.BoxGeometry(0.11, 0.085, 0.62);
    const destTurretBase = new THREE.CylinderGeometry(0.075, 0.09, 0.06, 8);
    const destTurretBarrel = new THREE.CylinderGeometry(0.016, 0.018, 0.28, 6);
    destTurretBarrel.rotateX(Math.PI * 0.5);

    // Dreadnought (Thiết Giáp Hạm Hai Thân)
    const dreadPontoon = new THREE.BoxGeometry(0.16, 0.14, 0.98);
    const dreadBridge = new THREE.BoxGeometry(0.56, 0.09, 0.34);
    const dreadSuperCannon = new THREE.CylinderGeometry(0.032, 0.045, 0.58, 8);
    dreadSuperCannon.rotateX(Math.PI * 0.5);
    const dreadCitadel = new THREE.BoxGeometry(0.22, 0.19, 0.28);

    // Stealth Wing (Oanh Tạc Cơ Tàng Hình Cánh Dơi)
    const wingDelta = new THREE.ConeGeometry(0.46, 0.58, 3);
    wingDelta.rotateX(Math.PI * 0.5);
    wingDelta.scale(1.45, 0.16, 1.0);
    const wingCore = new THREE.BoxGeometry(0.16, 0.09, 0.52);
    const wingTorpedo = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 6);
    wingTorpedo.rotateX(Math.PI * 0.5);
    const wingExhaust = new THREE.BoxGeometry(0.32, 0.034, 0.08);

    // Ring Ark (Tàu Vòng Vượt Không Thời Gian)
    const arkSpire = new THREE.CylinderGeometry(0.045, 0.095, 0.92, 8);
    arkSpire.rotateX(Math.PI * 0.5);
    const arkOuterRing = new THREE.TorusGeometry(0.42, 0.034, 10, 28);
    const arkInnerRing = new THREE.TorusGeometry(0.26, 0.022, 8, 22);
    const arkPylon = new THREE.BoxGeometry(0.04, 0.84, 0.06);

    // Mothership flagship dedicated geometries (Tàu Mẹ)
    const mothCore = new THREE.BoxGeometry(0.46, 0.22, 1.38);
    const mothProw = new THREE.ConeGeometry(0.24, 0.62, 6);
    mothProw.rotateX(Math.PI * 0.5);
    const mothSponson = new THREE.BoxGeometry(0.22, 0.16, 0.96);
    const mothWing = new THREE.BoxGeometry(1.36, 0.055, 0.42);
    const mothReactorRing = new THREE.TorusGeometry(0.28, 0.036, 10, 26);
    const mothTower = new THREE.BoxGeometry(0.18, 0.28, 0.36);
    const mothTurret = new THREE.CylinderGeometry(0.04, 0.055, 0.18, 8);
    const mothSaucerHull = new THREE.CylinderGeometry(0.56, 0.62, 0.11, 24);
    const mothSaucerRing = new THREE.TorusGeometry(0.59, 0.048, 10, 28);
    mothSaucerRing.rotateX(Math.PI * 0.5);
    const mothRingOuter = new THREE.TorusGeometry(0.72, 0.055, 10, 32);
    const mothRingInner = new THREE.TorusGeometry(0.46, 0.035, 8, 26);
    const mothRingSpire = new THREE.CylinderGeometry(0.075, 0.16, 1.65, 8);
    mothRingSpire.rotateX(Math.PI * 0.5);
    const mothDreadPontoon = new THREE.BoxGeometry(0.26, 0.24, 1.56);
    const mothDreadSpan = new THREE.BoxGeometry(0.92, 0.16, 0.54);

    // Tiered Fleet Upgrade Hardware (Unlocked every 2 Civ Levels: Lv 2, 4, 6, 8, 10, 12, 14, 16, 18+)
    const upgSponson = new THREE.BoxGeometry(0.14, 0.09, 0.56);
    const upgLance = new THREE.CylinderGeometry(0.018, 0.028, 0.54, 6);
    upgLance.rotateX(Math.PI * 0.5);
    const upgShieldHalo = new THREE.TorusGeometry(0.32, 0.022, 8, 24);
    const upgSpineGun = new THREE.CylinderGeometry(0.026, 0.038, 0.68, 8);
    upgSpineGun.rotateX(Math.PI * 0.5);
    const upgWingBlade = new THREE.BoxGeometry(1.52, 0.038, 0.26);
    const upgCitadelCrown = new THREE.ConeGeometry(0.13, 0.42, 6);
    const upgOuterRing = new THREE.TorusGeometry(0.46, 0.024, 8, 30);
    const upgTwinPod = new THREE.CylinderGeometry(0.045, 0.068, 0.44, 8);
    upgTwinPod.rotateX(Math.PI * 0.5);

    const all = [
      intNose,
      intSpine,
      intWing,
      intStripe,
      intFin,
      intCanopy,
      intGun,
      intThruster,
      frigHull,
      frigArmor,
      frigProng,
      frigBridge,
      frigFin,
      frigStripe,
      frigEngine,
      cruisHull,
      cruisArmor,
      cruisWing,
      cruisStripe,
      cruisCitadel,
      cruisPod,
      carDeck,
      carArmor,
      carHangar,
      carTower,
      carPylon,
      saucerDisc,
      saucerRim,
      saucerCoreRing,
      saucerDome,
      saucerFin,
      corvHull,
      corvCanard,
      corvTwinWing,
      corvLance,
      corvPod,
      destBow,
      destSpine,
      destOutrigger,
      destTurretBase,
      destTurretBarrel,
      dreadPontoon,
      dreadBridge,
      dreadSuperCannon,
      dreadCitadel,
      wingDelta,
      wingCore,
      wingTorpedo,
      wingExhaust,
      arkSpire,
      arkOuterRing,
      arkInnerRing,
      arkPylon,
      mothCore,
      mothProw,
      mothSponson,
      mothWing,
      mothReactorRing,
      mothTower,
      mothTurret,
      mothSaucerHull,
      mothSaucerRing,
      mothRingOuter,
      mothRingInner,
      mothRingSpire,
      mothDreadPontoon,
      mothDreadSpan,
      upgSponson,
      upgLance,
      upgShieldHalo,
      upgSpineGun,
      upgWingBlade,
      upgCitadelCrown,
      upgOuterRing,
      upgTwinPod,
    ];
    all.forEach((g) => geometries.push(g));

    return {
      intNose,
      intSpine,
      intWing,
      intStripe,
      intFin,
      intCanopy,
      intGun,
      intThruster,
      frigHull,
      frigArmor,
      frigProng,
      frigBridge,
      frigFin,
      frigStripe,
      frigEngine,
      cruisHull,
      cruisArmor,
      cruisWing,
      cruisStripe,
      cruisCitadel,
      cruisPod,
      carDeck,
      carArmor,
      carHangar,
      carTower,
      carPylon,
      saucerDisc,
      saucerRim,
      saucerCoreRing,
      saucerDome,
      saucerFin,
      corvHull,
      corvCanard,
      corvTwinWing,
      corvLance,
      corvPod,
      destBow,
      destSpine,
      destOutrigger,
      destTurretBase,
      destTurretBarrel,
      dreadPontoon,
      dreadBridge,
      dreadSuperCannon,
      dreadCitadel,
      wingDelta,
      wingCore,
      wingTorpedo,
      wingExhaust,
      arkSpire,
      arkOuterRing,
      arkInnerRing,
      arkPylon,
      mothCore,
      mothProw,
      mothSponson,
      mothWing,
      mothReactorRing,
      mothTower,
      mothTurret,
      mothSaucerHull,
      mothSaucerRing,
      mothRingOuter,
      mothRingInner,
      mothRingSpire,
      mothDreadPontoon,
      mothDreadSpan,
      upgSponson,
      upgLance,
      upgShieldHalo,
      upgSpineGun,
      upgWingBlade,
      upgCitadelCrown,
      upgOuterRing,
      upgTwinPod,
    };
  })();

  function buildFleetShipMesh(
    shipClass: ShipClass,
    scale: number,
    isMothership: boolean,
    bundle: FleetMaterialBundle,
    upgradeTier = 0,
  ): THREE.Group {
    const wrapper = new THREE.Group();
    const lod = new THREE.LOD();
    const g = new THREE.Group();
    const low = new THREE.Group();
    const { hullMat, armorMat, stripeMat, canopyMat, reactorMat, thrusterMat } = bundle;

    if (isMothership) {
      // Lightweight LOD 1 distant silhouette for Motherships
      const lowHull = new THREE.Mesh(
        shipClass === 'saucer'
          ? shipGeoCache.mothSaucerHull
          : shipClass === 'ring_ark'
            ? shipGeoCache.mothRingSpire
            : shipGeoCache.mothCore,
        hullMat,
      );
      const lowWing = new THREE.Mesh(
        shipClass === 'saucer'
          ? shipGeoCache.mothSaucerRing
          : shipClass === 'ring_ark'
            ? shipGeoCache.mothRingOuter
            : shipGeoCache.mothWing,
        stripeMat,
      );
      const lowEngine = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
      lowEngine.position.z = -0.78;
      lowEngine.scale.setScalar(1.3);
      low.add(lowHull, lowWing, lowEngine);

      if (shipClass === 'saucer') {
        // Mothership Dread-Saucer (Tàu Mẹ Đĩa Bay Chỉ Huy)
        const mainDisc = new THREE.Mesh(shipGeoCache.mothSaucerHull, armorMat);
        g.add(mainDisc);

        const upperDisc = new THREE.Mesh(shipGeoCache.saucerDisc, hullMat);
        upperDisc.position.y = 0.075;
        upperDisc.scale.set(1.18, 1.0, 1.18);
        g.add(upperDisc);

        const outerRing = new THREE.Mesh(shipGeoCache.mothSaucerRing, stripeMat);
        g.add(outerRing);

        const glowCoreRing = new THREE.Mesh(shipGeoCache.saucerCoreRing, reactorMat);
        glowCoreRing.position.y = 0.085;
        glowCoreRing.scale.setScalar(1.42);
        g.add(glowCoreRing);

        const bridgeDome = new THREE.Mesh(shipGeoCache.saucerDome, canopyMat);
        bridgeDome.position.y = 0.12;
        bridgeDome.scale.set(1.35, 0.72, 1.35);
        g.add(bridgeDome);

        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const fin = new THREE.Mesh(shipGeoCache.saucerFin, hullMat);
          fin.position.set(Math.cos(a) * 0.52, -0.02, Math.sin(a) * 0.52);
          fin.rotation.y = -a + Math.PI * 0.5;
          fin.scale.set(1.3, 1.2, 1.35);
          g.add(fin);

          const pod = new THREE.Mesh(shipGeoCache.intGun, thrusterMat);
          pod.position.set(Math.cos(a) * 0.44, 0.06, Math.sin(a) * 0.44);
          pod.rotation.y = -a;
          g.add(pod);
        }
      } else if (shipClass === 'ring_ark') {
        // Mothership Ring-Ark (Tàu Mẹ Vòng Vượt Không Gian)
        const spire = new THREE.Mesh(shipGeoCache.mothRingSpire, hullMat);
        g.add(spire);

        const outerWarp = new THREE.Mesh(shipGeoCache.mothRingOuter, stripeMat);
        outerWarp.position.z = -0.08;
        g.add(outerWarp);

        const innerWarp = new THREE.Mesh(shipGeoCache.mothRingInner, reactorMat);
        innerWarp.position.z = -0.08;
        g.add(innerWarp);

        for (let k = 0; k < 4; k++) {
          const strut = new THREE.Mesh(shipGeoCache.arkPylon, armorMat);
          strut.rotation.z = (k / 4) * Math.PI + Math.PI * 0.25;
          strut.scale.set(1.3, 1.65, 1.3);
          strut.position.z = -0.08;
          g.add(strut);

          const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
          const pod = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
          pod.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, -0.22);
          g.add(pod);
        }

        const bridgeDome = new THREE.Mesh(shipGeoCache.saucerDome, canopyMat);
        bridgeDome.position.set(0, 0.14, 0.34);
        bridgeDome.scale.set(0.85, 0.65, 1.45);
        g.add(bridgeDome);
      } else if (shipClass === 'dreadnought' || shipClass === 'destroyer') {
        // Mothership Catamaran Siege Dreadnought (Tàu Mẹ Thiết Giáp Hai Thân)
        for (const sx of [-0.42, 0.42]) {
          const pHull = new THREE.Mesh(shipGeoCache.mothDreadPontoon, armorMat);
          pHull.position.set(sx, 0, 0);
          g.add(pHull);

          const pArmor = new THREE.Mesh(shipGeoCache.mothSponson, hullMat);
          pArmor.position.set(sx, 0.08, 0.22);
          g.add(pArmor);

          // Broadside heavy gun battery
          for (const bz of [0.42, 0.08, -0.24]) {
            const bTurret = new THREE.Mesh(shipGeoCache.destTurretBase, armorMat);
            bTurret.position.set(sx * 1.15, 0.14, bz);
            g.add(bTurret);
            const bBarrel = new THREE.Mesh(shipGeoCache.destTurretBarrel, stripeMat);
            bBarrel.position.set(sx * 1.15, 0.16, bz + 0.12);
            g.add(bBarrel);
          }

          const eng = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
          eng.position.set(sx, 0, -0.86);
          eng.scale.setScalar(1.35);
          g.add(eng);
        }

        const span = new THREE.Mesh(shipGeoCache.mothDreadSpan, hullMat);
        span.position.set(0, 0.04, -0.06);
        g.add(span);

        const superCannon = new THREE.Mesh(shipGeoCache.dreadSuperCannon, stripeMat);
        superCannon.position.set(0, 0.04, 0.56);
        superCannon.scale.set(1.5, 1.5, 1.4);
        g.add(superCannon);

        const tower = new THREE.Mesh(shipGeoCache.mothTower, armorMat);
        tower.position.set(0, 0.24, -0.18);
        g.add(tower);

        const towerCrown = new THREE.Mesh(shipGeoCache.carTower, hullMat);
        towerCrown.position.set(0, 0.4, -0.22);
        towerCrown.scale.set(1.35, 0.55, 1.1);
        g.add(towerCrown);

        const sensorMast = new THREE.Mesh(shipGeoCache.carPylon, reactorMat);
        sensorMast.position.set(0, 0.54, -0.26);
        sensorMast.scale.set(0.65, 1.1, 0.65);
        g.add(sensorMast);

        const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
        visor.position.set(0, 0.31, -0.02);
        visor.scale.set(1.9, 0.78, 1.5);
        g.add(visor);

        const reactorRing = new THREE.Mesh(shipGeoCache.mothReactorRing, reactorMat);
        reactorRing.position.set(0, 0.05, -0.45);
        g.add(reactorRing);
      } else {
        // Mothership Flagship Carrier / Cruiser (Chiến Hạm Chỉ Huy Nhiều Tầng)
        const core = new THREE.Mesh(shipGeoCache.mothCore, armorMat);
        g.add(core);

        const prow = new THREE.Mesh(shipGeoCache.mothProw, hullMat);
        prow.position.set(0, 0.01, 0.86);
        g.add(prow);

        const deckTop = new THREE.Mesh(shipGeoCache.carDeck, hullMat);
        deckTop.position.set(0, 0.12, 0.08);
        deckTop.scale.set(0.86, 0.75, 1.05);
        g.add(deckTop);

        const wing = new THREE.Mesh(shipGeoCache.mothWing, stripeMat);
        wing.position.set(0, 0.01, -0.18);
        g.add(wing);

        for (const sx of [-0.36, 0.36]) {
          const sponson = new THREE.Mesh(shipGeoCache.mothSponson, hullMat);
          sponson.position.set(sx, 0, -0.04);
          g.add(sponson);

          const bayGlow = new THREE.Mesh(shipGeoCache.carHangar, reactorMat);
          bayGlow.position.set(sx * 1.12, -0.02, 0.14);
          bayGlow.scale.set(0.45, 0.48, 0.65);
          g.add(bayGlow);

          const cannon = new THREE.Mesh(shipGeoCache.intGun, stripeMat);
          cannon.position.set(sx * 1.35, 0.04, 0.48);
          cannon.scale.set(1.4, 1.4, 1.5);
          g.add(cannon);

          // Broadside heavy turrets along dorsal flank (inspired by capital warship)
          for (const bz of [0.3, -0.06, -0.36]) {
            const bTur = new THREE.Mesh(shipGeoCache.destTurretBase, armorMat);
            bTur.position.set(sx * 0.75, 0.18, bz);
            g.add(bTur);
            const bBar = new THREE.Mesh(shipGeoCache.destTurretBarrel, hullMat);
            bBar.position.set(sx * 0.75, 0.2, bz + 0.11);
            g.add(bBar);
          }
        }

        const tower = new THREE.Mesh(shipGeoCache.mothTower, armorMat);
        tower.position.set(0, 0.25, -0.22);
        g.add(tower);

        const towerUpper = new THREE.Mesh(shipGeoCache.carTower, hullMat);
        towerUpper.position.set(0, 0.41, -0.26);
        towerUpper.scale.set(1.45, 0.58, 1.1);
        g.add(towerUpper);

        for (const rx of [-0.09, 0.09]) {
          const dome = new THREE.Mesh(shipGeoCache.intCanopy, hullMat);
          dome.position.set(rx, 0.49, -0.26);
          dome.scale.set(0.85, 0.85, 0.85);
          g.add(dome);
        }

        const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
        visor.position.set(0, 0.31, -0.04);
        visor.scale.set(1.85, 0.78, 1.55);
        g.add(visor);

        const reactorRing = new THREE.Mesh(shipGeoCache.mothReactorRing, reactorMat);
        reactorRing.position.set(0, 0.04, -0.34);
        g.add(reactorRing);

        const turretA = new THREE.Mesh(shipGeoCache.mothTurret, stripeMat);
        turretA.position.set(0, 0.19, 0.32);
        g.add(turretA);

        for (const ex of [-0.28, -0.1, 0.1, 0.28]) {
          const eng = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
          eng.position.set(ex, 0, -0.74);
          g.add(eng);
        }
      }
      if (upgradeTier >= 1) {
        const wingLat = shipClass === 'saucer' ? 0.52 : 0.48;
        for (const sx of [-wingLat, wingLat]) {
          const sp = new THREE.Mesh(shipGeoCache.upgSponson, armorMat);
          sp.position.set(sx, 0.04, 0.08);
          sp.scale.setScalar(0.95);
          g.add(sp);
          const ln = new THREE.Mesh(shipGeoCache.upgLance, stripeMat);
          ln.position.set(sx * 1.02, 0.04, 0.38);
          ln.scale.setScalar(0.95);
          g.add(ln);
        }
      }
      if (upgradeTier >= 2) {
        for (const sx of [-0.3, 0.3]) {
          const auxThr = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
          auxThr.position.set(sx, 0.12, -0.7);
          auxThr.scale.setScalar(0.92);
          g.add(auxThr);
        }
        const dorsalFin = new THREE.Mesh(shipGeoCache.intFin, stripeMat);
        dorsalFin.position.set(0, 0.3, -0.28);
        dorsalFin.scale.set(1.25, 1.15, 1.35);
        g.add(dorsalFin);
      }
      if (upgradeTier >= 3) {
        const spineGun = new THREE.Mesh(shipGeoCache.upgSpineGun, reactorMat);
        spineGun.position.set(0, 0.2, 0.44);
        spineGun.scale.setScalar(0.98);
        g.add(spineGun);
        const wideBlade = new THREE.Mesh(shipGeoCache.cruisWing, stripeMat);
        wideBlade.position.set(0, -0.03, 0.12);
        wideBlade.scale.set(1.15, 0.95, 0.95);
        g.add(wideBlade);
      }
      if (upgradeTier >= 4) {
        const shieldHalo = new THREE.Mesh(shipGeoCache.upgShieldHalo, reactorMat);
        shieldHalo.position.set(0, 0.1, -0.1);
        shieldHalo.scale.setScalar(1.52);
        g.add(shieldHalo);
      }
      if (upgradeTier >= 5) {
        const crownHalo = new THREE.Mesh(shipGeoCache.upgShieldHalo, stripeMat);
        crownHalo.rotation.x = Math.PI * 0.5;
        crownHalo.position.set(0, 0.28, 0.02);
        crownHalo.scale.setScalar(1.28);
        g.add(crownHalo);
        for (const sx of [-0.54, 0.54]) {
          const broadGun = new THREE.Mesh(shipGeoCache.upgSpineGun, thrusterMat);
          broadGun.position.set(sx, 0.02, 0.24);
          broadGun.scale.setScalar(0.88);
          g.add(broadGun);
        }
      }
      if (upgradeTier >= 6) {
        const heavyBlade = new THREE.Mesh(shipGeoCache.upgWingBlade, armorMat);
        heavyBlade.position.set(0, -0.04, -0.04);
        heavyBlade.scale.set(0.92, 1.0, 0.95);
        g.add(heavyBlade);
        const crownSpire = new THREE.Mesh(shipGeoCache.upgCitadelCrown, stripeMat);
        crownSpire.position.set(0, 0.42, -0.16);
        crownSpire.scale.setScalar(1.0);
        g.add(crownSpire);
      }
      if (upgradeTier >= 7) {
        for (const sx of [-0.66, 0.66]) {
          const twinPod = new THREE.Mesh(shipGeoCache.upgTwinPod, thrusterMat);
          twinPod.position.set(sx, 0.05, -0.34);
          twinPod.scale.setScalar(0.92);
          g.add(twinPod);
          const flankLance = new THREE.Mesh(shipGeoCache.upgLance, reactorMat);
          flankLance.position.set(sx, 0.05, 0.2);
          flankLance.scale.setScalar(0.95);
          g.add(flankLance);
        }
      }
      if (upgradeTier >= 8) {
        const outerWarpHalo = new THREE.Mesh(shipGeoCache.upgOuterRing, reactorMat);
        outerWarpHalo.position.set(0, 0.1, -0.08);
        outerWarpHalo.rotation.z = Math.PI * 0.22;
        outerWarpHalo.scale.setScalar(1.62);
        g.add(outerWarpHalo);
      }
      if (upgradeTier >= 9) {
        const apexRing = new THREE.Mesh(shipGeoCache.upgOuterRing, stripeMat);
        apexRing.position.set(0, 0.1, -0.08);
        apexRing.rotation.x = Math.PI * 0.36;
        apexRing.rotation.z = -Math.PI * 0.22;
        apexRing.scale.setScalar(1.74);
        g.add(apexRing);
      }
      const mothClassNorm =
        shipClass === 'saucer'
          ? 0.86
          : shipClass === 'ring_ark'
            ? 0.72
            : shipClass === 'dreadnought' || shipClass === 'destroyer'
              ? 0.6
              : 0.62;
      lod.addLevel(g, 0);
      lod.addLevel(low, 52);
      wrapper.add(lod);
      wrapper.scale.setScalar(scale * mothClassNorm * (1 + Math.min(upgradeTier, 9) * 0.016));
      return wrapper;
    }

    // Lightweight LOD 1 distant silhouette for Daughter Escort Craft
    const lowBody = new THREE.Mesh(
      shipClass === 'saucer'
        ? shipGeoCache.saucerDisc
        : shipClass === 'ring_ark'
          ? shipGeoCache.arkOuterRing
          : shipGeoCache.intSpine,
      hullMat,
    );
    const lowWings = new THREE.Mesh(shipGeoCache.intWing, stripeMat);
    const lowJet = new THREE.Mesh(shipGeoCache.intThruster, thrusterMat);
    lowJet.position.z = -0.22;
    low.add(lowBody, lowWings, lowJet);

    // Daughter Escort Craft (Tàu Con Đa Chủng Loại)
    if (shipClass === 'interceptor') {
      const spine = new THREE.Mesh(shipGeoCache.intSpine, armorMat);
      g.add(spine);

      const nose = new THREE.Mesh(shipGeoCache.intNose, hullMat);
      nose.position.z = 0.12;
      g.add(nose);

      const wing = new THREE.Mesh(shipGeoCache.intWing, hullMat);
      wing.position.set(0, 0, -0.06);
      g.add(wing);

      const stripe = new THREE.Mesh(shipGeoCache.intStripe, stripeMat);
      stripe.position.set(0, 0.014, -0.06);
      g.add(stripe);

      const fin = new THREE.Mesh(shipGeoCache.intFin, stripeMat);
      fin.position.set(0, 0.09, -0.12);
      g.add(fin);

      const canopy = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      canopy.position.set(0, 0.06, 0.06);
      canopy.scale.set(0.88, 0.65, 1.55);
      g.add(canopy);

      for (const sx of [-0.21, 0.21]) {
        const gun = new THREE.Mesh(shipGeoCache.intGun, armorMat);
        gun.position.set(sx, -0.015, 0.12);
        g.add(gun);
      }

      const tL = new THREE.Mesh(shipGeoCache.intThruster, thrusterMat);
      tL.position.set(-0.085, 0, -0.22);
      g.add(tL);
      const tR = new THREE.Mesh(shipGeoCache.intThruster, thrusterMat);
      tR.position.set(0.085, 0, -0.22);
      g.add(tR);
    } else if (shipClass === 'frigate') {
      const armor = new THREE.Mesh(shipGeoCache.frigArmor, armorMat);
      g.add(armor);

      const hull = new THREE.Mesh(shipGeoCache.frigHull, hullMat);
      hull.position.y = 0.025;
      g.add(hull);

      const pL = new THREE.Mesh(shipGeoCache.frigProng, hullMat);
      pL.position.set(-0.12, 0, 0.25);
      g.add(pL);
      const pR = new THREE.Mesh(shipGeoCache.frigProng, hullMat);
      pR.position.set(0.12, 0, 0.25);
      g.add(pR);

      const fin = new THREE.Mesh(shipGeoCache.frigFin, armorMat);
      fin.position.set(0, 0, -0.16);
      g.add(fin);

      const stripe = new THREE.Mesh(shipGeoCache.frigStripe, stripeMat);
      stripe.position.set(0, 0.015, -0.16);
      g.add(stripe);

      const bridge = new THREE.Mesh(shipGeoCache.frigBridge, armorMat);
      bridge.position.set(0, 0.095, -0.06);
      g.add(bridge);

      const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      visor.position.set(0, 0.13, 0.04);
      visor.scale.set(1.1, 0.55, 1.15);
      g.add(visor);

      const engL = new THREE.Mesh(shipGeoCache.frigEngine, thrusterMat);
      engL.position.set(-0.09, 0, -0.36);
      g.add(engL);
      const engR = new THREE.Mesh(shipGeoCache.frigEngine, thrusterMat);
      engR.position.set(0.09, 0, -0.36);
      g.add(engR);
    } else if (shipClass === 'cruiser') {
      const armor = new THREE.Mesh(shipGeoCache.cruisArmor, armorMat);
      g.add(armor);

      const hull = new THREE.Mesh(shipGeoCache.cruisHull, hullMat);
      g.add(hull);

      const wingA = new THREE.Mesh(shipGeoCache.cruisWing, hullMat);
      wingA.position.set(0, 0, -0.08);
      g.add(wingA);

      const stripe = new THREE.Mesh(shipGeoCache.cruisStripe, stripeMat);
      stripe.position.set(0, 0.012, -0.08);
      g.add(stripe);

      const wingB = new THREE.Mesh(shipGeoCache.cruisWing, armorMat);
      wingB.scale.set(0.62, 0.9, 0.72);
      wingB.position.set(0, 0.025, 0.18);
      g.add(wingB);

      const cit = new THREE.Mesh(shipGeoCache.cruisCitadel, armorMat);
      cit.position.set(0, 0.135, -0.12);
      g.add(cit);

      const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      visor.position.set(0, 0.175, -0.01);
      visor.scale.set(1.15, 0.6, 1.35);
      g.add(visor);

      for (const sx of [-0.26, 0, 0.26]) {
        const pod = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
        pod.position.set(sx, sx === 0 ? -0.02 : 0.01, -0.46);
        g.add(pod);
      }
    } else if (shipClass === 'carrier') {
      const armor = new THREE.Mesh(shipGeoCache.carArmor, armorMat);
      g.add(armor);

      const deck = new THREE.Mesh(shipGeoCache.carDeck, hullMat);
      deck.position.y = 0.03;
      g.add(deck);

      const hL = new THREE.Mesh(shipGeoCache.carHangar, stripeMat);
      hL.position.set(-0.23, 0.065, 0.02);
      g.add(hL);
      const hR = new THREE.Mesh(shipGeoCache.carHangar, stripeMat);
      hR.position.set(0.23, 0.065, 0.02);
      g.add(hR);

      const tw = new THREE.Mesh(shipGeoCache.carTower, armorMat);
      tw.position.set(0.16, 0.16, -0.2);
      g.add(tw);

      const bridgeGlass = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      bridgeGlass.position.set(0.16, 0.22, -0.1);
      bridgeGlass.scale.set(0.95, 0.58, 1.1);
      g.add(bridgeGlass);

      const pyl = new THREE.Mesh(shipGeoCache.carPylon, reactorMat);
      pyl.position.set(-0.16, 0.15, 0.25);
      g.add(pyl);

      for (const sx of [-0.18, -0.06, 0.06, 0.18]) {
        const eng = new THREE.Mesh(shipGeoCache.intThruster, thrusterMat);
        eng.position.set(sx, 0, -0.48);
        g.add(eng);
      }
    } else if (shipClass === 'corvette') {
      const hull = new THREE.Mesh(shipGeoCache.corvHull, hullMat);
      g.add(hull);

      const lance = new THREE.Mesh(shipGeoCache.corvLance, stripeMat);
      lance.position.z = 0.42;
      g.add(lance);

      const canard = new THREE.Mesh(shipGeoCache.corvCanard, stripeMat);
      canard.position.set(0, 0.01, 0.16);
      g.add(canard);

      const wingA = new THREE.Mesh(shipGeoCache.corvTwinWing, armorMat);
      wingA.position.set(0, 0.03, -0.12);
      wingA.rotation.z = 0.28;
      g.add(wingA);

      const wingB = new THREE.Mesh(shipGeoCache.corvTwinWing, hullMat);
      wingB.position.set(0, -0.03, -0.12);
      wingB.rotation.z = -0.28;
      g.add(wingB);

      const canopy = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      canopy.position.set(0, 0.068, 0.08);
      canopy.scale.set(0.85, 0.62, 1.4);
      g.add(canopy);

      for (const sx of [-0.13, 0.13]) {
        const pod = new THREE.Mesh(shipGeoCache.corvPod, thrusterMat);
        pod.position.set(sx, 0, -0.32);
        g.add(pod);
      }
    } else if (shipClass === 'destroyer') {
      const spine = new THREE.Mesh(shipGeoCache.destSpine, armorMat);
      g.add(spine);

      const bow = new THREE.Mesh(shipGeoCache.destBow, hullMat);
      bow.position.set(0, 0.015, 0.28);
      g.add(bow);

      for (const sx of [-0.24, 0.24]) {
        const out = new THREE.Mesh(shipGeoCache.destOutrigger, hullMat);
        out.position.set(sx, 0, -0.06);
        g.add(out);

        const gun = new THREE.Mesh(shipGeoCache.intGun, stripeMat);
        gun.position.set(sx, 0.02, 0.34);
        g.add(gun);

        const pod = new THREE.Mesh(shipGeoCache.frigEngine, thrusterMat);
        pod.position.set(sx, 0, -0.4);
        g.add(pod);
      }

      const tBase = new THREE.Mesh(shipGeoCache.destTurretBase, armorMat);
      tBase.position.set(0, 0.09, 0.08);
      g.add(tBase);

      const tBarrel = new THREE.Mesh(shipGeoCache.destTurretBarrel, reactorMat);
      tBarrel.position.set(0, 0.1, 0.22);
      g.add(tBarrel);

      const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      visor.position.set(0, 0.095, -0.16);
      visor.scale.set(1.15, 0.6, 1.3);
      g.add(visor);
    } else if (shipClass === 'dreadnought') {
      for (const sx of [-0.22, 0.22]) {
        const pon = new THREE.Mesh(shipGeoCache.dreadPontoon, armorMat);
        pon.position.set(sx, 0, 0);
        g.add(pon);

        const eng = new THREE.Mesh(shipGeoCache.cruisPod, thrusterMat);
        eng.position.set(sx, 0, -0.5);
        g.add(eng);
      }

      const bridge = new THREE.Mesh(shipGeoCache.dreadBridge, hullMat);
      bridge.position.set(0, 0.02, -0.04);
      g.add(bridge);

      const cannon = new THREE.Mesh(shipGeoCache.dreadSuperCannon, stripeMat);
      cannon.position.set(0, 0.02, 0.32);
      g.add(cannon);

      const cit = new THREE.Mesh(shipGeoCache.dreadCitadel, armorMat);
      cit.position.set(0, 0.14, -0.12);
      g.add(cit);

      const visor = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      visor.position.set(0, 0.18, 0.01);
      visor.scale.set(1.2, 0.6, 1.1);
      g.add(visor);
    } else if (shipClass === 'stealth_wing') {
      const wing = new THREE.Mesh(shipGeoCache.wingDelta, armorMat);
      g.add(wing);

      const core = new THREE.Mesh(shipGeoCache.wingCore, hullMat);
      core.position.set(0, 0.03, -0.02);
      g.add(core);

      const stripe = new THREE.Mesh(shipGeoCache.intStripe, stripeMat);
      stripe.position.set(0, 0.042, -0.04);
      stripe.scale.set(1.25, 0.8, 1.0);
      g.add(stripe);

      for (const sx of [-0.22, 0.22]) {
        const bay = new THREE.Mesh(shipGeoCache.wingTorpedo, stripeMat);
        bay.position.set(sx, -0.04, 0.02);
        g.add(bay);
      }

      const canopy = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      canopy.position.set(0, 0.065, 0.08);
      canopy.scale.set(1.05, 0.55, 1.45);
      g.add(canopy);

      const exhaust = new THREE.Mesh(shipGeoCache.wingExhaust, thrusterMat);
      exhaust.position.set(0, 0, -0.28);
      g.add(exhaust);
    } else if (shipClass === 'ring_ark') {
      const spire = new THREE.Mesh(shipGeoCache.arkSpire, hullMat);
      g.add(spire);

      const outerRing = new THREE.Mesh(shipGeoCache.arkOuterRing, stripeMat);
      outerRing.position.z = -0.04;
      g.add(outerRing);

      const innerRing = new THREE.Mesh(shipGeoCache.arkInnerRing, reactorMat);
      innerRing.position.z = -0.04;
      g.add(innerRing);

      for (let k = 0; k < 2; k++) {
        const pylon = new THREE.Mesh(shipGeoCache.arkPylon, armorMat);
        pylon.rotation.z = k * Math.PI * 0.5 + Math.PI * 0.25;
        pylon.position.z = -0.04;
        g.add(pylon);
      }

      const canopy = new THREE.Mesh(shipGeoCache.intCanopy, canopyMat);
      canopy.position.set(0, 0.075, 0.18);
      canopy.scale.set(0.82, 0.65, 1.4);
      g.add(canopy);

      const tail = new THREE.Mesh(shipGeoCache.frigEngine, thrusterMat);
      tail.position.set(0, 0, -0.44);
      g.add(tail);
    } else {
      // saucer
      const disc = new THREE.Mesh(shipGeoCache.saucerDisc, hullMat);
      g.add(disc);

      const rim = new THREE.Mesh(shipGeoCache.saucerRim, stripeMat);
      g.add(rim);

      const innerRing = new THREE.Mesh(shipGeoCache.saucerCoreRing, reactorMat);
      innerRing.position.y = 0.04;
      g.add(innerRing);

      const dome = new THREE.Mesh(shipGeoCache.saucerDome, canopyMat);
      dome.position.y = 0.045;
      dome.scale.set(1, 0.64, 1);
      g.add(dome);

      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const fin = new THREE.Mesh(shipGeoCache.saucerFin, armorMat);
        fin.position.set(Math.cos(a) * 0.29, -0.02, Math.sin(a) * 0.29);
        fin.rotation.y = -a + Math.PI * 0.5;
        g.add(fin);
      }
    }

    if (upgradeTier >= 1) {
      for (const sx of [-0.26, 0.26]) {
        const spon = new THREE.Mesh(shipGeoCache.upgSponson, armorMat);
        spon.position.set(sx, 0.01, -0.04);
        spon.scale.setScalar(0.68);
        g.add(spon);
      }
    }
    if (upgradeTier >= 2) {
      for (const sx of [-0.28, 0.28]) {
        const lance = new THREE.Mesh(shipGeoCache.upgLance, stripeMat);
        lance.position.set(sx, 0.02, 0.24);
        lance.scale.setScalar(0.75);
        g.add(lance);
        const pod = new THREE.Mesh(shipGeoCache.intThruster, thrusterMat);
        pod.position.set(sx, 0.01, -0.34);
        pod.scale.setScalar(0.95);
        g.add(pod);
      }
    }
    if (upgradeTier >= 3) {
      const spineCannon = new THREE.Mesh(shipGeoCache.upgSpineGun, reactorMat);
      spineCannon.position.set(0, 0.11, 0.28);
      spineCannon.scale.setScalar(0.75);
      g.add(spineCannon);
    }
    if (upgradeTier >= 4) {
      const shieldHalo = new THREE.Mesh(shipGeoCache.upgShieldHalo, reactorMat);
      shieldHalo.position.set(0, 0.04, -0.05);
      shieldHalo.scale.setScalar(1.02);
      g.add(shieldHalo);
    }
    if (upgradeTier >= 5) {
      const twinFin = new THREE.Mesh(shipGeoCache.corvTwinWing, stripeMat);
      twinFin.position.set(0, 0.08, -0.14);
      twinFin.scale.set(1.04, 1.0, 0.78);
      g.add(twinFin);
    }

    if (upgradeTier >= 6) {
      const wingBlade = new THREE.Mesh(shipGeoCache.upgWingBlade, armorMat);
      wingBlade.position.set(0, 0.02, -0.06);
      wingBlade.scale.set(0.54, 0.85, 0.68);
      g.add(wingBlade);
    }
    if (upgradeTier >= 7) {
      for (const sx of [-0.32, 0.32]) {
        const pod = new THREE.Mesh(shipGeoCache.upgTwinPod, thrusterMat);
        pod.position.set(sx, 0.03, -0.22);
        pod.scale.setScalar(0.58);
        g.add(pod);
      }
    }
    if (upgradeTier >= 8) {
      const outerHalo = new THREE.Mesh(shipGeoCache.upgOuterRing, reactorMat);
      outerHalo.position.set(0, 0.05, -0.04);
      outerHalo.scale.setScalar(0.9);
      g.add(outerHalo);
    }

    const escortClassNorm =
      shipClass === 'interceptor'
        ? 1.15
        : shipClass === 'saucer'
          ? 0.94
          : shipClass === 'frigate'
            ? 0.88
            : shipClass === 'destroyer'
              ? 0.84
              : shipClass === 'ring_ark'
                ? 0.83
                : shipClass === 'carrier'
                  ? 0.8
                  : shipClass === 'corvette'
                    ? 0.79
                    : shipClass === 'cruiser'
                      ? 0.77
                      : shipClass === 'stealth_wing'
                        ? 0.7
                        : 0.65; // dreadnought

    lod.addLevel(g, 0);
    lod.addLevel(low, 52);
    wrapper.add(lod);
    wrapper.scale.setScalar(scale * escortClassNorm * (1 + Math.min(upgradeTier, 9) * 0.012));
    return wrapper;
  }

  // ---------------------------------------------------------------------------
  // Playable Warships: Class 1 (Dreadnought Cruiser) & Class 2 (Titan Fortress + Escorts)
  // ---------------------------------------------------------------------------
  const playerShipGroup = new THREE.Group();
  playerShipGroup.visible = false;
  scene.add(playerShipGroup);

  const CRUISER_MODEL_SCALE = 0.28;
  const playerCruiserGroup = new THREE.Group();
  playerShipGroup.add(playerCruiserGroup);

  const playerFortressGroup = new THREE.Group();
  playerFortressGroup.visible = false;
  playerShipGroup.add(playerFortressGroup);

  // Ultra-Realistic 3D Sci-Fi Warship PBR Palette (Titanium Silver, Obsidian, Gunmetal, Carbon, Electric Blue, Plasma Cyan, Warning Orange)
  const warshipPalette = createWarshipPBRPalette(gfxTextures, isSoftwareGl);
  const playerHullMat = warshipPalette.titaniumSilverMat;
  const playerArmorMat = warshipPalette.obsidianArmorMat;
  const playerGunmetalMat = warshipPalette.gunmetalMat;
  const playerCarbonMat = warshipPalette.carbonCompositeMat;
  const playerCobaltMat = warshipPalette.electricBlueMat;
  const playerGoldMat = warshipPalette.gunmetalMat;
  const playerCrimsonMat = warshipPalette.warningOrangeMat;
  const playerCanopyMat = warshipPalette.canopyGlassMat;
  const playerGlowMat = warshipPalette.plasmaCyanMat;
  const playerWarmVentMat = warshipPalette.warningOrangeMat;
  const playerTurretTipMat = warshipPalette.plasmaCyanMat;
  const playerWindowMat = warshipPalette.windowPortMat;
  const playerPlumeShaderMat = createThrusterPlumeShaderMaterial();
  const playerPlumeHaloMat = createThrusterHaloShaderMaterial();
  const playerThrusterNozzleMat = warshipPalette.thrusterCoreMat;
  const playerShockRingMats: THREE.ShaderMaterial[] = Array.from({ length: 4 }, () =>
    createThrusterShockRingMaterial(),
  );
  materials.push(
    ...warshipPalette.allMaterials,
    playerPlumeShaderMat,
    playerPlumeHaloMat,
    ...playerShockRingMats,
  );

  const playerTierAnimator = new TierAssemblyAnimator();

  let playerReactorRingMesh: THREE.Mesh;
  let playerReactorRingInnerMesh: THREE.Mesh;
  let playerRadarDishGroup: THREE.Group;
  const playerEnginePlumes: THREE.Mesh[] = [];
  const playerEngineHalos: THREE.Mesh[] = [];
  const playerEngineWeights: number[] = [];
  const playerEngineNozzles: THREE.Vector3[] = [];
  const playerShockRings: THREE.Mesh[] = [];
  const playerAutoTurretDorsal = new THREE.Group();
  const playerAutoTurretVentral = new THREE.Group();

  const fortressEnginePlumes: THREE.Mesh[] = [];
  const fortressEngineHalos: THREE.Mesh[] = [];
  const fortressEngineWeights: number[] = [];
  const fortressEngineNozzles: THREE.Vector3[] = [];
  const fortressTurrets: Array<{ group: THREE.Group; mountLocal: THREE.Vector3 }> = [];
  const fortressShieldRings: THREE.Mesh[] = [];
  const cruiserSpinRings: THREE.Mesh[] = [];
  const cruiserTierGroups: THREE.Group[] = [];
  const cruiserOverlordExtras: THREE.Group[] = [];
  const fortressTierGroups: THREE.Group[] = [];
  const fortressOverlordExtras: THREE.Group[] = [];
  const fortressSpinRings: THREE.Mesh[] = [];
  let fortressRadarGroup: THREE.Group;
  let fortressProwRingOuter: THREE.Mesh;
  let fortressProwRingInner: THREE.Mesh;

  (() => {
    // =========================================================================
    // SHIP MODEL 1: Heavy Assault Capital Cruiser (Reference Image 3 Aesthetic)
    // =========================================================================
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, 1.56);
    hullShape.lineTo(0.32, 0.78);
    hullShape.lineTo(0.52, -0.32);
    hullShape.lineTo(0.46, -1.18);
    hullShape.lineTo(0, -1.3);
    hullShape.lineTo(-0.46, -1.18);
    hullShape.lineTo(-0.52, -0.32);
    hullShape.lineTo(-0.32, 0.78);
    hullShape.closePath();

    const pMainHullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.055,
      bevelSegments: 2,
    });
    pMainHullGeo.rotateX(Math.PI * 0.5);
    pMainHullGeo.translate(0, 0.1, 0);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.34, 0.48);
    wingShape.lineTo(0.95, 0.08);
    wingShape.lineTo(1.78, -0.44);
    wingShape.lineTo(1.86, -0.78);
    wingShape.lineTo(1.18, -0.96);
    wingShape.lineTo(0.86, -0.84);
    wingShape.lineTo(0.38, -0.88);
    wingShape.closePath();
    const pRightWingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    pRightWingGeo.rotateX(Math.PI * 0.5);

    const wingLeftShape = new THREE.Shape();
    wingLeftShape.moveTo(-0.34, 0.48);
    wingLeftShape.lineTo(-0.38, -0.88);
    wingLeftShape.lineTo(-0.86, -0.84);
    wingLeftShape.lineTo(-1.18, -0.96);
    wingLeftShape.lineTo(-1.86, -0.78);
    wingLeftShape.lineTo(-1.78, -0.44);
    wingLeftShape.lineTo(-0.95, 0.08);
    wingLeftShape.closePath();
    const pLeftWingGeo = new THREE.ExtrudeGeometry(wingLeftShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    pLeftWingGeo.rotateX(Math.PI * 0.5);

    const bellPts = [
      new THREE.Vector2(0.05, 0.16),
      new THREE.Vector2(0.11, 0.14),
      new THREE.Vector2(0.095, 0.05),
      new THREE.Vector2(0.145, -0.14),
      new THREE.Vector2(0.12, -0.15),
      new THREE.Vector2(0.06, 0.02),
    ];
    const pEngineBellGeo = new THREE.LatheGeometry(bellPts, 16);
    pEngineBellGeo.rotateX(Math.PI * 0.5);

    const radarPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.07, 0.014),
      new THREE.Vector2(0.125, 0.048),
    ];
    const pRadarDishGeo = new THREE.LatheGeometry(radarPts, 14);

    const pKeelSpineGeo = new THREE.BoxGeometry(0.42, 0.2, 2.3);
    const pKeelFinGeo = new THREE.BoxGeometry(0.045, 0.34, 0.72);
    const pArmorRibGeo = new THREE.BoxGeometry(0.68, 0.075, 0.18);
    const pTrenchGlowGeo = new THREE.BoxGeometry(0.08, 0.036, 1.92);
    const pMandibleGeo = new THREE.BoxGeometry(0.14, 0.14, 1.24);
    const pMandibleTipGeo = new THREE.ConeGeometry(0.095, 0.56, 4);
    pMandibleTipGeo.rotateX(Math.PI * 0.5);
    const pProwEmitterRingGeo = new THREE.TorusGeometry(0.14, 0.024, 10, 24);
    const pProwLensGeo = new THREE.SphereGeometry(0.085, 14, 10);

    const pCitadelBaseGeo = new THREE.BoxGeometry(0.48, 0.18, 0.82);
    const pCitadelMidGeo = new THREE.BoxGeometry(0.38, 0.15, 0.58);
    const pCitadelTopGeo = new THREE.BoxGeometry(0.3, 0.12, 0.38);
    const pCitadelBridgeWingGeo = new THREE.BoxGeometry(0.74, 0.06, 0.18);
    const pVisorGeo = new THREE.BoxGeometry(0.34, 0.065, 0.22);
    const pMastGeo = new THREE.CylinderGeometry(0.013, 0.025, 0.34, 8);
    const pRadarCrossGeo = new THREE.BoxGeometry(0.24, 0.022, 0.032);

    const pCanardGeo = new THREE.BoxGeometry(1.48, 0.032, 0.22);
    const pSponsonGeo = new THREE.BoxGeometry(0.26, 0.2, 1.08);
    const pNacellePodGeo = new THREE.CylinderGeometry(0.11, 0.135, 0.98, 12);
    pNacellePodGeo.rotateX(Math.PI * 0.5);
    const pHangarBayGeo = new THREE.BoxGeometry(0.15, 0.12, 0.62);
    const pWingBladeGeo = new THREE.BoxGeometry(0.055, 0.42, 0.72);
    const pWingLowerFinGeo = new THREE.BoxGeometry(0.045, 0.26, 0.48);
    const pWingArmorPlateGeo = new THREE.BoxGeometry(0.66, 0.042, 0.52);
    const pWingStrakeGeo = new THREE.BoxGeometry(0.78, 0.03, 0.16);
    const pWingFlapGeo = new THREE.BoxGeometry(0.38, 0.034, 0.18);
    const pWingConduitGeo = new THREE.BoxGeometry(1.12, 0.024, 0.04);
    const pWingPodGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.84, 10);
    pWingPodGeo.rotateX(Math.PI * 0.5);
    const pTailFinGeo = new THREE.BoxGeometry(0.05, 0.46, 0.58);
    const pVlsPodGeo = new THREE.BoxGeometry(0.22, 0.065, 0.48);
    const pVlsCellGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.075, 8);
    const pRadiatorLouvreGeo = new THREE.BoxGeometry(0.04, 0.14, 0.62);

    const pHeavyBarrelGeo = new THREE.CylinderGeometry(0.032, 0.044, 1.18, 10);
    pHeavyBarrelGeo.rotateX(Math.PI * 0.5);
    const pBarrelShroudGeo = new THREE.BoxGeometry(0.11, 0.1, 0.52);
    const pMuzzleCollarGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.15, 10);
    pMuzzleCollarGeo.rotateX(Math.PI * 0.5);

    const pReactorOuterGeo = new THREE.TorusGeometry(0.34, 0.032, 12, 32);
    const pReactorInnerGeo = new THREE.TorusGeometry(0.23, 0.022, 10, 28);
    const pReactorOrbGeo = new THREE.SphereGeometry(0.12, 14, 12);

    const pTurretRingGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.05, 14);
    const pTurretDomeGeo = new THREE.SphereGeometry(0.105, 14, 12);
    const pTurretBarrelGeo = new THREE.CylinderGeometry(0.017, 0.022, 0.34, 8);
    pTurretBarrelGeo.rotateX(Math.PI * 0.5);

    const pPlumeShaderGeo = new THREE.ConeGeometry(0.138, 1.18, 20, 14, true);
    pPlumeShaderGeo.rotateX(-Math.PI * 0.5);
    pPlumeShaderGeo.translate(0, 0, -0.59);
    const pShockRingGeo = new THREE.PlaneGeometry(2.0, 2.0);

    geometries.push(
      pMainHullGeo,
      pRightWingGeo,
      pLeftWingGeo,
      pEngineBellGeo,
      pRadarDishGeo,
      pKeelSpineGeo,
      pKeelFinGeo,
      pArmorRibGeo,
      pTrenchGlowGeo,
      pMandibleGeo,
      pMandibleTipGeo,
      pProwEmitterRingGeo,
      pProwLensGeo,
      pCitadelBaseGeo,
      pCitadelMidGeo,
      pCitadelTopGeo,
      pCitadelBridgeWingGeo,
      pVisorGeo,
      pMastGeo,
      pRadarCrossGeo,
      pCanardGeo,
      pSponsonGeo,
      pNacellePodGeo,
      pHangarBayGeo,
      pWingBladeGeo,
      pWingLowerFinGeo,
      pWingArmorPlateGeo,
      pWingStrakeGeo,
      pWingFlapGeo,
      pWingConduitGeo,
      pWingPodGeo,
      pTailFinGeo,
      pVlsPodGeo,
      pVlsCellGeo,
      pRadiatorLouvreGeo,
      pHeavyBarrelGeo,
      pBarrelShroudGeo,
      pMuzzleCollarGeo,
      pReactorOuterGeo,
      pReactorInnerGeo,
      pReactorOrbGeo,
      pTurretRingGeo,
      pTurretDomeGeo,
      pTurretBarrelGeo,
      pPlumeShaderGeo,
      pShockRingGeo,
    );

    const buildAutoTurretInto = (turretGroup: THREE.Group, ySign: number, scaleMult = 1.0) => {
      const base = new THREE.Mesh(pTurretRingGeo, playerArmorMat);
      turretGroup.add(base);
      const dome = new THREE.Mesh(pTurretDomeGeo, playerHullMat);
      dome.position.y = ySign * 0.04;
      turretGroup.add(dome);
      for (const bx of [-0.042, 0.042]) {
        const bar = new THREE.Mesh(pTurretBarrelGeo, playerGunmetalMat);
        bar.position.set(bx, ySign * 0.055, 0.17);
        turretGroup.add(bar);
        const tip = new THREE.Mesh(pTurretRingGeo, playerTurretTipMat);
        tip.scale.set(0.14, 0.35, 0.14);
        tip.rotation.x = Math.PI * 0.5;
        tip.position.set(bx, ySign * 0.055, 0.33);
        turretGroup.add(tip);
      }
      turretGroup.scale.setScalar(scaleMult);
    };

    // --- CRUISER TIER I (Lv 1–5 · Basic Class): Sleek Stealth-Capital Wedge + Stepped Bridge + Twin Reactors ---
    const mainHull = new THREE.Mesh(pMainHullGeo, playerHullMat);
    playerCruiserGroup.add(mainHull);

    const keelSpine = new THREE.Mesh(pKeelSpineGeo, playerCarbonMat);
    keelSpine.position.set(0, -0.14, -0.1);
    playerCruiserGroup.add(keelSpine);

    const keelFin = new THREE.Mesh(pKeelFinGeo, playerArmorMat);
    keelFin.position.set(0, -0.32, -0.78);
    playerCruiserGroup.add(keelFin);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(pArmorRibGeo, playerArmorMat);
      rib.position.set(0, 0.135, -0.72 + r * 0.44);
      rib.scale.set(1.0 - r * 0.12, 1.0, 1.0);
      playerCruiserGroup.add(rib);
    }

    const prowLens = new THREE.Mesh(pProwLensGeo, playerGlowMat);
    prowLens.position.set(0, 0.02, 1.62);
    playerCruiserGroup.add(prowLens);

    const citadelBase = new THREE.Mesh(pCitadelBaseGeo, playerArmorMat);
    citadelBase.position.set(0, 0.21, -0.44);
    playerCruiserGroup.add(citadelBase);

    const citadelMid = new THREE.Mesh(pCitadelMidGeo, playerGunmetalMat);
    citadelMid.position.set(0, 0.34, -0.48);
    playerCruiserGroup.add(citadelMid);

    const citadelTop = new THREE.Mesh(pCitadelTopGeo, playerHullMat);
    citadelTop.position.set(0, 0.45, -0.52);
    playerCruiserGroup.add(citadelTop);

    const bridgeWing = new THREE.Mesh(pCitadelBridgeWingGeo, playerHullMat);
    bridgeWing.position.set(0, 0.47, -0.48);
    playerCruiserGroup.add(bridgeWing);

    const visor = new THREE.Mesh(pVisorGeo, playerCanopyMat);
    visor.position.set(0, 0.45, -0.34);
    playerCruiserGroup.add(visor);

    playerRadarDishGroup = new THREE.Group();
    playerRadarDishGroup.position.set(0, 0.56, -0.48);
    const rDish = new THREE.Mesh(pRadarDishGeo, playerHullMat);
    rDish.rotation.x = 0.45;
    const rCross = new THREE.Mesh(pRadarCrossGeo, playerCobaltMat);
    rCross.position.y = 0.05;
    playerRadarDishGroup.add(rDish, rCross);
    playerCruiserGroup.add(playerRadarDishGroup);

    const rightWing = new THREE.Mesh(pRightWingGeo, playerHullMat);
    rightWing.position.set(0, 0.01, -0.08);
    playerCruiserGroup.add(rightWing);

    const leftWing = new THREE.Mesh(pLeftWingGeo, playerHullMat);
    leftWing.position.set(0, 0.01, -0.08);
    playerCruiserGroup.add(leftWing);

    for (const sx of [-1, 1]) {
      const sponson = new THREE.Mesh(pSponsonGeo, playerArmorMat);
      sponson.position.set(sx * 0.58, -0.01, 0.14);
      playerCruiserGroup.add(sponson);

      const tailFin = new THREE.Mesh(pTailFinGeo, playerGunmetalMat);
      tailFin.position.set(sx * 0.34, 0.28, -0.96);
      tailFin.rotation.z = sx > 0 ? -0.34 : 0.34;
      playerCruiserGroup.add(tailFin);

      const barrel = new THREE.Mesh(pHeavyBarrelGeo, playerGunmetalMat);
      barrel.position.set(sx * 0.44, -0.02, 1.02);
      playerCruiserGroup.add(barrel);

      const shroud = new THREE.Mesh(pBarrelShroudGeo, playerArmorMat);
      shroud.position.set(sx * 0.44, -0.02, 0.84);
      playerCruiserGroup.add(shroud);
    }

    buildAutoTurretInto(playerAutoTurretDorsal, 1);
    playerAutoTurretDorsal.position.set(0, 0.18, 0.24);
    playerCruiserGroup.add(playerAutoTurretDorsal);

    buildAutoTurretInto(playerAutoTurretVentral, -1);
    playerAutoTurretVentral.position.set(0, -0.25, 0.22);
    playerCruiserGroup.add(playerAutoTurretVentral);

    playerReactorRingMesh = new THREE.Mesh(pReactorOuterGeo, playerGlowMat);
    playerReactorRingMesh.position.set(0, 0.05, -0.58);
    playerCruiserGroup.add(playerReactorRingMesh);

    playerReactorRingInnerMesh = new THREE.Mesh(pReactorInnerGeo, playerCobaltMat);
    playerReactorRingInnerMesh.position.set(0, 0.05, -0.58);
    playerCruiserGroup.add(playerReactorRingInnerMesh);

    const reactorOrb = new THREE.Mesh(pReactorOrbGeo, playerGlowMat);
    reactorOrb.position.set(0, 0.05, -0.58);
    playerCruiserGroup.add(reactorOrb);

    const engineMounts: Array<{ x: number; y: number; z: number; scale: number }> = [
      { x: -0.22, y: 0.05, z: -1.24, scale: 1.25 },
      { x: 0.22, y: 0.05, z: -1.24, scale: 1.25 },
      { x: -0.14, y: -0.1, z: -1.2, scale: 0.85 },
      { x: 0.14, y: -0.1, z: -1.2, scale: 0.85 },
      { x: -0.52, y: -0.01, z: -1.06, scale: 0.82 },
      { x: 0.52, y: -0.01, z: -1.06, scale: 0.82 },
      { x: -0.78, y: -0.02, z: -0.96, scale: 0.94 },
      { x: 0.78, y: -0.02, z: -0.96, scale: 0.94 },
    ];
    for (const em of engineMounts) {
      const bell = new THREE.Mesh(pEngineBellGeo, playerArmorMat);
      bell.position.set(em.x, em.y, em.z);
      bell.scale.setScalar(em.scale);
      playerCruiserGroup.add(bell);

      const coreGlow = new THREE.Mesh(pEngineBellGeo, playerThrusterNozzleMat);
      coreGlow.position.set(em.x, em.y, em.z - 0.05);
      coreGlow.scale.setScalar(em.scale * 0.56);
      playerCruiserGroup.add(coreGlow);

      const shaderPlume = new THREE.Mesh(pPlumeShaderGeo, playerPlumeShaderMat);
      shaderPlume.position.set(em.x, em.y, em.z - 0.11);
      shaderPlume.scale.setScalar(em.scale);
      playerCruiserGroup.add(shaderPlume);
      playerEnginePlumes.push(shaderPlume);

      const haloPlume = new THREE.Mesh(pPlumeShaderGeo, playerPlumeHaloMat);
      haloPlume.position.set(em.x, em.y, em.z - 0.11);
      haloPlume.scale.set(em.scale * 1.24, em.scale * 1.24, em.scale * 1.12);
      playerCruiserGroup.add(haloPlume);
      playerEngineHalos.push(haloPlume);

      playerEngineWeights.push(em.scale);
      playerEngineNozzles.push(new THREE.Vector3(em.x, em.y, em.z - 0.14));
    }

    for (let sr = 0; sr < 4; sr++) {
      const ring = new THREE.Mesh(pShockRingGeo, playerShockRingMats[sr]);
      ring.position.set(0, 0.02, -1.55 - sr * 0.55);
      ring.scale.setScalar(0.001);
      playerCruiserGroup.add(ring);
      playerShockRings.push(ring);
    }

    // -------------------------------------------------------------------------
    // Cruiser 6-Generation Visual Evolution (Every 5 Levels: Lv 6, 11, 16, 21, 26 + 31+)
    // -------------------------------------------------------------------------
    const cStageGeoHaloOuter = new THREE.TorusGeometry(0.95, 0.036, 10, 36);
    const cStageGeoHaloInner = new THREE.TorusGeometry(1.38, 0.032, 10, 42);
    const cStageGeoLongBlade = new THREE.BoxGeometry(0.14, 0.14, 1.95);
    const cStageGeoWingExt = new THREE.BoxGeometry(1.15, 0.055, 0.58);
    const cStageGeoCrown = new THREE.ConeGeometry(0.14, 0.72, 5);
    cStageGeoCrown.rotateX(Math.PI * 0.5);
    geometries.push(cStageGeoHaloOuter, cStageGeoHaloInner, cStageGeoLongBlade, cStageGeoWingExt, cStageGeoCrown);

    // Tier II (Lv 6–10 · ADVANCED CLASS): Expanded armor plating, canards, prow mandibles, blue conduits, sensor masts
    const cTier2 = new THREE.Group();
    cTier2.visible = false;
    cTier2.add((() => { const m = new THREE.Mesh(pCanardGeo, playerArmorMat); m.position.set(0, 0.03, 0.52); return m; })());
    cTier2.add((() => { const m = new THREE.Mesh(pTrenchGlowGeo, playerGlowMat); m.position.set(0, 0.165, 0.25); return m; })());
    for (const sx of [-0.22, 0.22]) {
      const mandible = new THREE.Mesh(pMandibleGeo, playerArmorMat);
      mandible.position.set(sx, 0.01, 1.18);
      mandible.rotation.y = sx > 0 ? -0.09 : 0.09;
      cTier2.add(mandible);
      const mTip = new THREE.Mesh(pMandibleTipGeo, playerHullMat);
      mTip.position.set(sx * 0.88, 0.01, 1.94);
      cTier2.add(mTip);
    }
    for (let c = 0; c < 3; c++) {
      const coil = new THREE.Mesh(pProwEmitterRingGeo, c === 1 ? playerCobaltMat : playerGlowMat);
      coil.position.set(0, 0.02, 1.48 + c * 0.16);
      coil.scale.setScalar(1.0 - c * 0.14);
      cTier2.add(coil);
    }
    for (const mx of [-0.08, 0.08]) {
      const mast = new THREE.Mesh(pMastGeo, playerHullMat);
      mast.position.set(mx, 0.62, -0.58);
      cTier2.add(mast);
    }
    for (const sx of [-1, 1]) {
      const wingRootArmor = new THREE.Mesh(pWingArmorPlateGeo, playerCobaltMat);
      wingRootArmor.position.set(sx * 0.94, 0.042, -0.34);
      wingRootArmor.rotation.y = sx > 0 ? -0.44 : 0.44;
      cTier2.add(wingRootArmor);
      const wingConduit = new THREE.Mesh(pWingConduitGeo, playerGlowMat);
      wingConduit.position.set(sx * 1.16, 0.044, -0.42);
      wingConduit.rotation.y = sx > 0 ? -0.42 : 0.42;
      cTier2.add(wingConduit);
    }
    playerCruiserGroup.add(cTier2);
    cruiserTierGroups.push(cTier2);

    // Tier III (Lv 11–15 · ELITE CLASS): Multi-tier titanium armor, swept outer wingtips, nacelles, VLS pods & radiator vents
    const cTier3 = new THREE.Group();
    cTier3.visible = false;
    for (const sx of [-1, 1]) {
      const leadingStrake = new THREE.Mesh(pWingStrakeGeo, playerGunmetalMat);
      leadingStrake.position.set(sx * 1.18, 0.032, -0.22);
      leadingStrake.rotation.y = sx > 0 ? -0.54 : 0.54;
      cTier3.add(leadingStrake);

      for (let fl = 0; fl < 3; fl++) {
        const flap = new THREE.Mesh(pWingFlapGeo, fl === 1 ? playerCobaltMat : playerArmorMat);
        flap.position.set(sx * (0.68 + fl * 0.34), 0.002, -0.92 + fl * 0.03);
        flap.rotation.y = sx > 0 ? 0.14 : -0.14;
        flap.rotation.x = 0.08;
        cTier3.add(flap);
      }
      const nacelle = new THREE.Mesh(pNacellePodGeo, playerGunmetalMat);
      nacelle.position.set(sx * 0.78, -0.02, -0.44);
      cTier3.add(nacelle);
      const underWingPod = new THREE.Mesh(pWingPodGeo, playerCarbonMat);
      underWingPod.position.set(sx * 1.24, -0.06, -0.48);
      cTier3.add(underWingPod);
      const hangar = new THREE.Mesh(pHangarBayGeo, playerArmorMat);
      hangar.position.set(sx * 0.72, -0.01, -0.18);
      cTier3.add(hangar);
      const hangarStrip = new THREE.Mesh(pTrenchGlowGeo, playerGlowMat);
      hangarStrip.position.set(sx * 0.8, -0.01, -0.18);
      hangarStrip.scale.set(0.35, 0.5, 0.28);
      cTier3.add(hangarStrip);
      const wingBlade = new THREE.Mesh(pWingBladeGeo, playerCobaltMat);
      wingBlade.position.set(sx * 1.84, 0.16, -0.62);
      wingBlade.rotation.z = sx > 0 ? -0.32 : 0.32;
      cTier3.add(wingBlade);
      const lowerBlade = new THREE.Mesh(pWingLowerFinGeo, playerArmorMat);
      lowerBlade.position.set(sx * 1.82, -0.11, -0.66);
      lowerBlade.rotation.z = sx > 0 ? 0.38 : -0.38;
      cTier3.add(lowerBlade);
      const radCore = new THREE.Mesh(pRadiatorLouvreGeo, playerWarmVentMat);
      radCore.position.set(sx * 0.48, 0.09, -0.74);
      radCore.scale.set(0.7, 0.65, 0.9);
      cTier3.add(radCore);
      for (let li = 0; li < 3; li++) {
        const louvre = new THREE.Mesh(pRadiatorLouvreGeo, playerArmorMat);
        louvre.position.set(sx * (0.46 + li * 0.032), 0.1 + li * 0.01, -0.74);
        louvre.scale.set(0.55, 0.95, 1.0);
        cTier3.add(louvre);
      }
      const vlsPod = new THREE.Mesh(pVlsPodGeo, playerGunmetalMat);
      vlsPod.position.set(sx * 0.56, 0.11, 0.26);
      cTier3.add(vlsPod);
      for (let vc = 0; vc < 3; vc++) {
        const cell = new THREE.Mesh(pVlsCellGeo, playerCrimsonMat);
        cell.position.set(sx * 0.56, 0.13, 0.11 + vc * 0.15);
        cTier3.add(cell);
      }
    }
    playerCruiserGroup.add(cTier3);
    cruiserTierGroups.push(cTier3);

    // Tier IV (Lv 16–20 · LEGENDARY CLASS): Heavy twin forward rail-blades, broadside batteries, rotating energy halo
    const cTier4 = new THREE.Group();
    cTier4.visible = false;
    for (const sx of [-1, 1]) {
      const blade = new THREE.Mesh(cStageGeoLongBlade, playerCobaltMat);
      blade.position.set(sx * 0.38, 0.03, 1.45);
      cTier4.add(blade);
      const tip = new THREE.Mesh(pMandibleTipGeo, playerGlowMat);
      tip.position.set(sx * 0.38, 0.03, 2.55);
      tip.scale.set(0.9, 0.9, 1.15);
      cTier4.add(tip);
      const ext = new THREE.Mesh(cStageGeoWingExt, playerHullMat);
      ext.position.set(sx * 2.15, 0.02, -0.78);
      ext.rotation.y = sx > 0 ? -0.38 : 0.38;
      cTier4.add(ext);
      const outerBarrel = new THREE.Mesh(pHeavyBarrelGeo, playerHullMat);
      outerBarrel.position.set(sx * 0.78, -0.02, 0.68);
      outerBarrel.scale.setScalar(0.88);
      cTier4.add(outerBarrel);
      const collar = new THREE.Mesh(pMuzzleCollarGeo, playerGlowMat);
      collar.position.set(sx * 0.44, -0.02, 1.5);
      collar.scale.setScalar(0.84);
      cTier4.add(collar);
      const tipPin = new THREE.Mesh(pHeavyBarrelGeo, playerGunmetalMat);
      tipPin.position.set(sx * 2.58, 0.02, -0.58);
      tipPin.scale.setScalar(0.75);
      cTier4.add(tipPin);
    }
    const cHalo1 = new THREE.Mesh(cStageGeoHaloOuter, playerGlowMat);
    cHalo1.position.set(0, 0.08, -0.82);
    cTier4.add(cHalo1);
    cruiserSpinRings.push(cHalo1);
    playerCruiserGroup.add(cTier4);
    cruiserTierGroups.push(cTier4);

    // Tier V (Lv 21–25 · TITAN CLASS): Heavy outer multi-core plasma nacelles, broadside turrets, thick armored dorsal spines
    const cTier5 = new THREE.Group();
    cTier5.visible = false;
    for (const sx of [-1, 1]) {
      const nac = new THREE.Mesh(pNacellePodGeo, playerCobaltMat);
      nac.position.set(sx * 1.38, 0.06, -0.55);
      nac.scale.set(1.22, 1.22, 1.35);
      cTier5.add(nac);
      const glow = new THREE.Mesh(pTrenchGlowGeo, playerGlowMat);
      glow.position.set(sx * 1.38, 0.14, -0.55);
      glow.scale.set(0.6, 1.0, 0.48);
      cTier5.add(glow);
      for (const cz of [0.15, -0.35]) {
        const broadTurret = new THREE.Group();
        buildAutoTurretInto(broadTurret, 1, 0.88);
        broadTurret.position.set(sx * 0.92, 0.11, cz);
        cTier5.add(broadTurret);
      }
      const fin = new THREE.Mesh(pWingBladeGeo, playerHullMat);
      fin.position.set(sx * 2.55, 0.2, -0.95);
      fin.rotation.z = sx > 0 ? -0.45 : 0.45;
      cTier5.add(fin);
      const ridge = new THREE.Mesh(pWingStrakeGeo, playerArmorMat);
      ridge.position.set(sx * 0.34, 0.25, -0.15);
      ridge.rotation.y = Math.PI * 0.5;
      cTier5.add(ridge);
    }
    playerCruiserGroup.add(cTier5);
    cruiserTierGroups.push(cTier5);

    // Tier VI (Lv 26–30+ · COSMIC OVERLORD CLASS): X-Wing Hyper-Stabilizers, Dual Concentric Rings, Prow Lance & Sovereign Bells
    const cTier6 = new THREE.Group();
    cTier6.visible = false;
    const outerRing = new THREE.Mesh(cStageGeoHaloInner, playerCobaltMat);
    outerRing.position.set(0, 0.08, -0.64);
    cTier6.add(outerRing);
    cruiserSpinRings.push(outerRing);
    const crown = new THREE.Mesh(cStageGeoCrown, playerHullMat);
    crown.position.set(0, 0.68, -0.34);
    cTier6.add(crown);
    const prowSpear = new THREE.Mesh(cStageGeoCrown, playerGlowMat);
    prowSpear.position.set(0, 0.04, 2.38);
    prowSpear.scale.set(1.25, 1.25, 2.1);
    cTier6.add(prowSpear);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const strut = new THREE.Mesh(cStageGeoWingExt, sy > 0 ? playerCobaltMat : playerArmorMat);
        strut.position.set(sx * 1.55, sy * 0.46, -0.62);
        strut.rotation.z = sx * sy * 0.36;
        strut.rotation.y = sx > 0 ? -0.32 : 0.32;
        cTier6.add(strut);
      }
      const bell = new THREE.Mesh(pEngineBellGeo, playerGunmetalMat);
      bell.position.set(sx * 1.38, 0.06, -1.24);
      bell.scale.setScalar(1.18);
      cTier6.add(bell);
      const bellCore = new THREE.Mesh(pEngineBellGeo, playerThrusterNozzleMat);
      bellCore.position.set(sx * 1.38, 0.06, -1.29);
      bellCore.scale.setScalar(0.68);
      cTier6.add(bellCore);
      const crownFin = new THREE.Mesh(pTailFinGeo, playerHullMat);
      crownFin.position.set(sx * 0.72, 0.42, -0.96);
      crownFin.rotation.z = sx > 0 ? -0.4 : 0.4;
      crownFin.scale.setScalar(1.22);
      cTier6.add(crownFin);
    }
    playerCruiserGroup.add(cTier6);
    cruiserTierGroups.push(cTier6);

    // Overlord MK.2+ (Lv 31–35) & MK.3+ (Lv 36+) sub-tier geometric evolutions
    const cOver1 = new THREE.Group();
    cOver1.visible = false;
    for (const sx of [-1, 1]) {
      const pylon = new THREE.Mesh(pWingBladeGeo, playerGlowMat);
      pylon.position.set(sx * 1.95, 0.38, -0.25);
      pylon.rotation.z = sx > 0 ? -0.5 : 0.5;
      cOver1.add(pylon);
      const fwdLance = new THREE.Mesh(pHeavyBarrelGeo, playerGlowMat);
      fwdLance.position.set(sx * 1.15, 0.14, 0.88);
      fwdLance.scale.set(0.95, 0.95, 1.35);
      cOver1.add(fwdLance);
    }
    playerCruiserGroup.add(cOver1);
    cruiserOverlordExtras.push(cOver1);

    const cOver2 = new THREE.Group();
    cOver2.visible = false;
    for (const sx of [-1, 1]) {
      const tipPod = new THREE.Mesh(pNacellePodGeo, playerGlowMat);
      tipPod.position.set(sx * 2.68, 0.02, -0.78);
      tipPod.scale.set(0.9, 0.9, 1.25);
      cOver2.add(tipPod);
    }
    playerCruiserGroup.add(cOver2);
    cruiserOverlordExtras.push(cOver2);
    playerCruiserGroup.scale.setScalar(CRUISER_MODEL_SCALE);

    // =========================================================================
    // SHIP MODEL 2: Colossal Multi-Crew Flying Space Fortress Citadel (Reference Image 2)
    // =========================================================================
    const fHullShape = new THREE.Shape();
    fHullShape.moveTo(0, 4.35);
    fHullShape.lineTo(0.46, 2.85);
    fHullShape.lineTo(0.94, 1.35);
    fHullShape.lineTo(1.26, 0.15);
    fHullShape.lineTo(1.32, -1.75);
    fHullShape.lineTo(0.96, -2.55);
    fHullShape.lineTo(0, -2.72);
    fHullShape.lineTo(-0.96, -2.55);
    fHullShape.lineTo(-1.32, -1.75);
    fHullShape.lineTo(-1.26, 0.15);
    fHullShape.lineTo(-0.94, 1.35);
    fHullShape.lineTo(-0.46, 2.85);
    fHullShape.closePath();

    const fMainHullGeo = new THREE.ExtrudeGeometry(fHullShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 2,
    });
    fMainHullGeo.rotateX(Math.PI * 0.5);
    fMainHullGeo.translate(0, 0.24, 0);

    const fLowerDeckGeo = new THREE.BoxGeometry(1.75, 0.44, 4.4);
    const fKeelSpineGeo = new THREE.BoxGeometry(0.76, 0.48, 6.2);
    const fProwBladeGeo = new THREE.BoxGeometry(0.24, 0.34, 2.65);
    const fProwLanceGeo = new THREE.ConeGeometry(0.22, 1.65, 6);
    fProwLanceGeo.rotateX(Math.PI * 0.5);
    const fProwTrenchGeo = new THREE.BoxGeometry(0.14, 0.08, 4.8);
    const fBastionGeo = new THREE.BoxGeometry(0.62, 0.56, 3.6);
    const fOutriggerWingGeo = new THREE.BoxGeometry(1.55, 0.14, 1.65);
    const fButtressGeo = new THREE.BoxGeometry(0.95, 0.22, 0.26);
    const fCitadel1Geo = new THREE.BoxGeometry(1.28, 0.36, 2.25);
    const fCitadel2Geo = new THREE.BoxGeometry(0.96, 0.32, 1.65);
    const fCitadel3Geo = new THREE.BoxGeometry(0.68, 0.28, 1.08);
    const fCitadel4Geo = new THREE.BoxGeometry(0.46, 0.24, 0.62);
    const fBridgeVisorGeo = new THREE.BoxGeometry(0.74, 0.12, 0.26);
    const fShieldDomeGeo = new THREE.SphereGeometry(0.24, 14, 12);
    const fShieldRingGeo = new THREE.TorusGeometry(0.32, 0.032, 8, 24);
    const fHangarFrameGeo = new THREE.BoxGeometry(0.24, 0.32, 1.45);
    const fWindowGeo = new THREE.BoxGeometry(0.08, 0.042, 0.12);
    const fHeavyCannonGeo = new THREE.CylinderGeometry(0.055, 0.075, 1.85, 10);
    fHeavyCannonGeo.rotateX(Math.PI * 0.5);
    const fPlumeFortressGeo = new THREE.ConeGeometry(0.205, 1.62, 20, 14, true);
    fPlumeFortressGeo.rotateX(-Math.PI * 0.5);
    fPlumeFortressGeo.translate(0, 0, -0.81);

    // Signature Front Circular Plasma Reactor Aperture (Reference Image 2)
    const fProwApertureRingGeo = new THREE.TorusGeometry(0.56, 0.09, 12, 32);
    const fProwApertureInnerGeo = new THREE.TorusGeometry(0.38, 0.045, 10, 28);
    const fProwApertureCoreGeo = new THREE.SphereGeometry(0.3, 16, 14);
    const fProwApertureCowlGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.42, 16, 1, true);
    fProwApertureCowlGeo.rotateX(Math.PI * 0.5);

    geometries.push(
      fMainHullGeo,
      fLowerDeckGeo,
      fKeelSpineGeo,
      fProwBladeGeo,
      fProwLanceGeo,
      fProwTrenchGeo,
      fBastionGeo,
      fOutriggerWingGeo,
      fButtressGeo,
      fCitadel1Geo,
      fCitadel2Geo,
      fCitadel3Geo,
      fCitadel4Geo,
      fBridgeVisorGeo,
      fShieldDomeGeo,
      fShieldRingGeo,
      fHangarFrameGeo,
      fWindowGeo,
      fHeavyCannonGeo,
      fPlumeFortressGeo,
      fProwApertureRingGeo,
      fProwApertureInnerGeo,
      fProwApertureCoreGeo,
      fProwApertureCowlGeo,
    );

    // --- FORTRESS TIER I (Lv 1–5 · Basic Class): Armored Citadel Wedge + Front Circular Core + Command Tower ---
    const fMainHull = new THREE.Mesh(fMainHullGeo, playerHullMat);
    playerFortressGroup.add(fMainHull);

    const fLowerDeck = new THREE.Mesh(fLowerDeckGeo, playerCarbonMat);
    fLowerDeck.position.set(0, -0.34, -0.25);
    playerFortressGroup.add(fLowerDeck);

    const fKeel = new THREE.Mesh(fKeelSpineGeo, playerArmorMat);
    fKeel.position.set(0, -0.48, 0.55);
    playerFortressGroup.add(fKeel);

    // Front Circular Glowing Plasma Reactor Core (Iconic Image 2 Focal Point)
    const prowCowl = new THREE.Mesh(fProwApertureCowlGeo, playerArmorMat);
    prowCowl.position.set(0, 0.02, 4.18);
    playerFortressGroup.add(prowCowl);

    fortressProwRingOuter = new THREE.Mesh(fProwApertureRingGeo, playerGunmetalMat);
    fortressProwRingOuter.position.set(0, 0.02, 4.38);
    playerFortressGroup.add(fortressProwRingOuter);

    fortressProwRingInner = new THREE.Mesh(fProwApertureInnerGeo, playerGlowMat);
    fortressProwRingInner.position.set(0, 0.02, 4.41);
    playerFortressGroup.add(fortressProwRingInner);

    const prowApertureCore = new THREE.Mesh(fProwApertureCoreGeo, playerThrusterNozzleMat);
    prowApertureCore.position.set(0, 0.02, 4.36);
    playerFortressGroup.add(prowApertureCore);

    for (const sx of [-1, 1]) {
      const bastion = new THREE.Mesh(fBastionGeo, playerGunmetalMat);
      bastion.position.set(sx * 1.62, 0.02, -0.58);
      playerFortressGroup.add(bastion);

      const hangarFrame = new THREE.Mesh(fHangarFrameGeo, playerArmorMat);
      hangarFrame.position.set(sx * 1.94, 0.02, -0.45);
      playerFortressGroup.add(hangarFrame);

      const hangarBeacon = new THREE.Mesh(pTrenchGlowGeo, playerGlowMat);
      hangarBeacon.position.set(sx * 1.98, 0.02, -0.45);
      hangarBeacon.scale.set(0.5, 1.4, 0.68);
      playerFortressGroup.add(hangarBeacon);
    }

    const cit1 = new THREE.Mesh(fCitadel1Geo, playerArmorMat);
    cit1.position.set(0, 0.46, -0.82);
    playerFortressGroup.add(cit1);

    const cit2 = new THREE.Mesh(fCitadel2Geo, playerGunmetalMat);
    cit2.position.set(0, 0.74, -0.92);
    playerFortressGroup.add(cit2);

    const cit3 = new THREE.Mesh(fCitadel3Geo, playerHullMat);
    cit3.position.set(0, 0.98, -1.02);
    playerFortressGroup.add(cit3);

    const cit4 = new THREE.Mesh(fCitadel4Geo, playerCobaltMat);
    cit4.position.set(0, 1.18, -1.08);
    playerFortressGroup.add(cit4);

    const fVisorUpper = new THREE.Mesh(fBridgeVisorGeo, playerCanopyMat);
    fVisorUpper.position.set(0, 1.02, -0.44);
    playerFortressGroup.add(fVisorUpper);

    const fVisorLower = new THREE.Mesh(fBridgeVisorGeo, playerCanopyMat);
    fVisorLower.position.set(0, 0.76, -0.06);
    fVisorLower.scale.set(1.22, 0.95, 1.0);
    playerFortressGroup.add(fVisorLower);

    fortressRadarGroup = new THREE.Group();
    fortressRadarGroup.position.set(0, 1.42, -1.12);
    const fDish = new THREE.Mesh(pRadarDishGeo, playerHullMat);
    fDish.scale.setScalar(1.8);
    fDish.rotation.x = 0.42;
    const fCross = new THREE.Mesh(pRadarCrossGeo, playerCobaltMat);
    fCross.scale.set(2.1, 1.6, 1.6);
    fCross.position.y = 0.08;
    fortressRadarGroup.add(fDish, fCross);
    playerFortressGroup.add(fortressRadarGroup);

    // Shield Projector Domes + Rotating Containment Rings
    for (const sx of [-0.42, 0.42]) {
      const dome = new THREE.Mesh(fShieldDomeGeo, playerCanopyMat);
      dome.position.set(sx, 0.62, -1.45);
      playerFortressGroup.add(dome);

      const sRing = new THREE.Mesh(fShieldRingGeo, playerGlowMat);
      sRing.position.set(sx, 0.66, -1.45);
      sRing.rotation.x = Math.PI * 0.5;
      playerFortressGroup.add(sRing);
      fortressShieldRings.push(sRing);
    }

    // Illuminated Multi-Crew Deck Viewports (72 Instanced windows)
    const winPositions: Array<{ x: number; y: number; z: number; ry: number }> = [];
    for (let row = 0; row < 3; row++) {
      const y = 0.42 + row * 0.25;
      const z = 0.18 - row * 0.28;
      for (let col = -4; col <= 4; col++) {
        winPositions.push({ x: col * 0.11, y, z, ry: 0 });
      }
    }
    for (const sx of [-1, 1]) {
      for (let deck = 0; deck < 2; deck++) {
        const y = 0.04 + deck * 0.14;
        for (let wz = -1.75; wz <= 1.55; wz += 0.33) {
          winPositions.push({ x: sx * 1.26, y, z: wz, ry: Math.PI * 0.5 });
        }
      }
      for (let wz = -1.65; wz <= 0.65; wz += 0.38) {
        winPositions.push({ x: sx * 1.94, y: 0.22, z: wz, ry: Math.PI * 0.5 });
      }
    }
    const fWindowsInst = new THREE.InstancedMesh(fWindowGeo, playerWindowMat, winPositions.length);
    for (let wi = 0; wi < winPositions.length; wi++) {
      const wp = winPositions[wi];
      _euler.set(0, wp.ry, 0);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(1.0);
      _mat4.compose(_vec3A.set(wp.x, wp.y, wp.z), _quat, _scaleVec);
      fWindowsInst.setMatrixAt(wi, _mat4);
    }
    fWindowsInst.instanceMatrix.needsUpdate = true;
    playerFortressGroup.add(fWindowsInst);

    // 8 Independent Rotating Heavy & Point-Defense Turrets
    const turretSpecs: Array<{ x: number; y: number; z: number; ySign: number; scale: number }> = [
      { x: 0, y: 0.34, z: 2.35, ySign: 1, scale: 1.25 },
      { x: 0, y: 0.34, z: 0.95, ySign: 1, scale: 1.35 },
      { x: -0.78, y: 0.42, z: -0.25, ySign: 1, scale: 1.1 },
      { x: 0.78, y: 0.42, z: -0.25, ySign: 1, scale: 1.1 },
      { x: -1.62, y: 0.38, z: 0.45, ySign: 1, scale: 1.15 },
      { x: 1.62, y: 0.38, z: 0.45, ySign: 1, scale: 1.15 },
      { x: 0, y: -0.56, z: 1.45, ySign: -1, scale: 1.2 },
      { x: 0, y: -0.56, z: -1.15, ySign: -1, scale: 1.2 },
    ];
    for (const ts of turretSpecs) {
      const tg = new THREE.Group();
      buildAutoTurretInto(tg, ts.ySign, ts.scale);
      tg.position.set(ts.x, ts.y, ts.z);
      playerFortressGroup.add(tg);
      fortressTurrets.push({ group: tg, mountLocal: new THREE.Vector3(ts.x, ts.y, ts.z) });
    }

    // 10 Colossal Fortress Engine Cowlings + Shader Exhaust Plumes
    const fortressMounts: Array<{ x: number; y: number; z: number; scale: number }> = [
      { x: -0.45, y: 0.08, z: -2.72, scale: 1.55 },
      { x: 0.45, y: 0.08, z: -2.72, scale: 1.55 },
      { x: -0.35, y: -0.2, z: -2.66, scale: 1.15 },
      { x: 0.35, y: -0.2, z: -2.66, scale: 1.15 },
      { x: -0.96, y: 0.02, z: -2.42, scale: 1.1 },
      { x: 0.96, y: 0.02, z: -2.42, scale: 1.1 },
      { x: -1.62, y: 0.02, z: -2.35, scale: 1.28 },
      { x: 1.62, y: 0.02, z: -2.35, scale: 1.28 },
      { x: -2.25, y: -0.02, z: -1.78, scale: 0.95 },
      { x: 2.25, y: -0.02, z: -1.78, scale: 0.95 },
    ];
    for (const fm of fortressMounts) {
      const bell = new THREE.Mesh(pEngineBellGeo, playerArmorMat);
      bell.position.set(fm.x, fm.y, fm.z);
      bell.scale.setScalar(fm.scale * 1.15);
      playerFortressGroup.add(bell);

      const coreGlow = new THREE.Mesh(pEngineBellGeo, playerThrusterNozzleMat);
      coreGlow.position.set(fm.x, fm.y, fm.z - 0.06);
      coreGlow.scale.setScalar(fm.scale * 0.62);
      playerFortressGroup.add(coreGlow);

      const fPlume = new THREE.Mesh(fPlumeFortressGeo, playerPlumeShaderMat);
      fPlume.position.set(fm.x, fm.y, fm.z - 0.14);
      fPlume.scale.setScalar(fm.scale);
      playerFortressGroup.add(fPlume);
      fortressEnginePlumes.push(fPlume);

      const fHalo = new THREE.Mesh(fPlumeFortressGeo, playerPlumeHaloMat);
      fHalo.position.set(fm.x, fm.y, fm.z - 0.14);
      fHalo.scale.set(fm.scale * 1.24, fm.scale * 1.24, fm.scale * 1.12);
      playerFortressGroup.add(fHalo);
      fortressEngineHalos.push(fHalo);

      fortressEngineWeights.push(fm.scale);
      fortressEngineNozzles.push(new THREE.Vector3(fm.x, fm.y, fm.z - 0.18));
    }

    // -------------------------------------------------------------------------
    // Fortress 6-Generation Space Citadel Evolutions (Lv 6, 11, 16, 21, 26 + 31+)
    // -------------------------------------------------------------------------
    const fFormWingGeo = new THREE.BoxGeometry(2.45, 0.18, 2.55);
    const fFormSpireGeo = new THREE.BoxGeometry(0.42, 1.35, 0.62);
    const fFormProwArmorGeo = new THREE.BoxGeometry(0.42, 0.36, 3.8);
    const fFormConduitGeo = new THREE.BoxGeometry(0.14, 0.14, 4.6);
    const fFormArkRingGeo1 = new THREE.TorusGeometry(3.25, 0.085, 12, 48);
    const fFormArkRingGeo2 = new THREE.TorusGeometry(3.85, 0.072, 12, 56);
    const fFormCrownSpearGeo = new THREE.ConeGeometry(0.32, 2.35, 6);
    fFormCrownSpearGeo.rotateX(Math.PI * 0.5);
    const fCitySpireNeedleGeo = new THREE.ConeGeometry(0.16, 1.65, 6);
    geometries.push(
      fFormWingGeo,
      fFormSpireGeo,
      fFormProwArmorGeo,
      fFormConduitGeo,
      fFormArkRingGeo1,
      fFormArkRingGeo2,
      fFormCrownSpearGeo,
      fCitySpireNeedleGeo,
    );

    // Tier II (Lv 6–10 · ADVANCED CLASS): Spine energy domes + prow flanking plates + sensor spire array
    const fTier2 = new THREE.Group();
    fTier2.visible = false;
    const fProwTrench = new THREE.Mesh(fProwTrenchGeo, playerGlowMat);
    fProwTrench.position.set(0, 0.34, 1.85);
    fTier2.add(fProwTrench);
    for (let sd = 0; sd < 3; sd++) {
      const spineDome = new THREE.Mesh(fShieldDomeGeo, playerCobaltMat);
      spineDome.position.set(0, 0.44, 2.85 - sd * 0.92);
      spineDome.scale.setScalar(0.85 + sd * 0.14);
      fTier2.add(spineDome);
      const domeRing = new THREE.Mesh(fShieldRingGeo, playerGlowMat);
      domeRing.position.set(0, 0.44, 2.85 - sd * 0.92);
      domeRing.rotation.x = Math.PI * 0.5;
      domeRing.scale.setScalar(0.85 + sd * 0.14);
      fTier2.add(domeRing);
    }
    for (const sx of [-1, 1]) {
      const prowBlade = new THREE.Mesh(fProwBladeGeo, playerArmorMat);
      prowBlade.position.set(sx * 0.64, 0.04, 3.15);
      prowBlade.rotation.y = sx > 0 ? -0.14 : 0.14;
      fTier2.add(prowBlade);
      const outrigger = new THREE.Mesh(fOutriggerWingGeo, playerHullMat);
      outrigger.position.set(sx * 2.18, -0.02, -0.95);
      outrigger.rotation.y = sx > 0 ? -0.28 : 0.28;
      fTier2.add(outrigger);
    }
    playerFortressGroup.add(fTier2);
    fortressTierGroups.push(fTier2);

    // Tier III (Lv 11–15 · ELITE CLASS): Multi-deck bastion tops, buttresses, city spires & heavy siege cannons
    const fTier3 = new THREE.Group();
    fTier3.visible = false;
    for (const sx of [-1, 1]) {
      const bastionTop = new THREE.Mesh(fBastionGeo, playerCobaltMat);
      bastionTop.position.set(sx * 1.62, 0.26, -0.58);
      bastionTop.scale.set(0.84, 0.36, 0.92);
      fTier3.add(bastionTop);
      const outFin = new THREE.Mesh(pWingBladeGeo, playerCrimsonMat);
      outFin.position.set(sx * 2.86, 0.22, -1.25);
      outFin.scale.set(1.4, 1.5, 1.4);
      outFin.rotation.z = sx > 0 ? -0.26 : 0.26;
      fTier3.add(outFin);
      for (let br = 0; br < 4; br++) {
        const rib = new THREE.Mesh(fButtressGeo, br % 2 === 0 ? playerArmorMat : playerCobaltMat);
        rib.position.set(sx * 1.18, 0.26, -1.85 + br * 0.85);
        rib.rotation.z = sx > 0 ? -0.18 : 0.18;
        fTier3.add(rib);
      }
      for (const cx of [sx * 0.68, sx * 1.38]) {
        const hCannon = new THREE.Mesh(fHeavyCannonGeo, playerGunmetalMat);
        hCannon.position.set(cx, 0.05, Math.abs(cx) < 1.0 ? 2.2 : 1.15);
        fTier3.add(hCannon);
      }
      const tower = new THREE.Mesh(fFormSpireGeo, playerGunmetalMat);
      tower.position.set(sx * 1.48, 0.78, -1.25);
      fTier3.add(tower);
      const needle = new THREE.Mesh(fCitySpireNeedleGeo, playerHullMat);
      needle.position.set(sx * 1.48, 1.85, -1.25);
      fTier3.add(needle);
    }
    playerFortressGroup.add(fTier3);
    fortressTierGroups.push(fTier3);

    // Tier IV (Lv 16–20 · LEGENDARY CLASS): Expanded broadside armored wings, heavy prow mandibles, city skyline spires
    const fTier4 = new THREE.Group();
    fTier4.visible = false;
    for (let sp = -2; sp <= 2; sp++) {
      const spireNeedle = new THREE.Mesh(fCitySpireNeedleGeo, sp % 2 === 0 ? playerHullMat : playerArmorMat);
      spireNeedle.position.set(sp * 0.22, 1.55 + (2 - Math.abs(sp)) * 0.24, -1.08 - Math.abs(sp) * 0.12);
      spireNeedle.scale.setScalar(0.85 + (2 - Math.abs(sp)) * 0.18);
      fTier4.add(spireNeedle);
    }
    for (const sx of [-1, 1]) {
      const expWing = new THREE.Mesh(fFormWingGeo, playerCobaltMat);
      expWing.position.set(sx * 3.15, 0.06, -1.15);
      expWing.rotation.y = sx > 0 ? -0.32 : 0.32;
      fTier4.add(expWing);
      const prowPlate = new THREE.Mesh(fFormProwArmorGeo, playerArmorMat);
      prowPlate.position.set(sx * 0.84, 0.08, 2.75);
      prowPlate.rotation.y = sx > 0 ? -0.18 : 0.18;
      fTier4.add(prowPlate);
      const wingDome = new THREE.Mesh(fShieldDomeGeo, playerGlowMat);
      wingDome.position.set(sx * 2.35, 0.25, -0.95);
      wingDome.scale.setScalar(1.35);
      fTier4.add(wingDome);
    }
    playerFortressGroup.add(fTier4);
    fortressTierGroups.push(fTier4);

    // Tier V (Lv 21–25 · TITAN CLASS): Outer orbital wing citadels, flank plasma conduits, ventral thruster pods
    const fTier5 = new THREE.Group();
    fTier5.visible = false;
    for (const sx of [-1, 1]) {
      const outerWing = new THREE.Mesh(fFormWingGeo, playerHullMat);
      outerWing.position.set(sx * 4.45, -0.08, -1.65);
      outerWing.scale.set(0.95, 0.9, 1.15);
      outerWing.rotation.y = sx > 0 ? -0.44 : 0.44;
      fTier5.add(outerWing);
      const conduit = new THREE.Mesh(fFormConduitGeo, playerGlowMat);
      conduit.position.set(sx * 2.72, 0.18, -0.65);
      fTier5.add(conduit);
      const spire = new THREE.Mesh(fFormSpireGeo, playerHullMat);
      spire.position.set(sx * 2.55, 0.85, -1.85);
      spire.scale.set(0.85, 1.35, 1.15);
      spire.rotation.z = sx > 0 ? -0.22 : 0.22;
      fTier5.add(spire);
      const fwdCannon = new THREE.Mesh(fHeavyCannonGeo, playerGlowMat);
      fwdCannon.position.set(sx * 2.15, 0.12, 1.25);
      fwdCannon.scale.set(1.25, 1.25, 1.35);
      fTier5.add(fwdCannon);
      const ventralPod = new THREE.Mesh(pNacellePodGeo, playerArmorMat);
      ventralPod.position.set(sx * 0.95, -0.58, -1.25);
      ventralPod.scale.set(1.65, 1.65, 2.2);
      fTier5.add(ventralPod);
    }
    playerFortressGroup.add(fTier5);
    fortressTierGroups.push(fTier5);

    // Tier VI (Lv 26–30+ · COSMIC OVERLORD CLASS): Dual Rotating Ark Halos, Flanking Prow Spears & Sovereign Engine Bells
    const fTier6 = new THREE.Group();
    fTier6.visible = false;
    const arkRing1 = new THREE.Mesh(fFormArkRingGeo1, playerCobaltMat);
    arkRing1.position.set(0, 0.16, -0.95);
    fTier6.add(arkRing1);
    fortressSpinRings.push(arkRing1);
    const arkRing2 = new THREE.Mesh(fFormArkRingGeo2, playerGlowMat);
    arkRing2.position.set(0, 0.16, -1.45);
    arkRing2.rotation.y = 0.22;
    fTier6.add(arkRing2);
    fortressSpinRings.push(arkRing2);
    for (const sx of [-1, 1]) {
      const prowSpear = new THREE.Mesh(fFormCrownSpearGeo, playerHullMat);
      prowSpear.position.set(sx * 0.92, 0.08, 4.95);
      prowSpear.scale.set(0.75, 0.75, 1.1);
      fTier6.add(prowSpear);
      const sovereignFin = new THREE.Mesh(fFormSpireGeo, playerCrimsonMat);
      sovereignFin.position.set(sx * 4.95, 0.55, -2.05);
      sovereignFin.scale.set(0.8, 1.75, 1.45);
      sovereignFin.rotation.z = sx > 0 ? -0.38 : 0.38;
      fTier6.add(sovereignFin);
      const outerBell = new THREE.Mesh(pEngineBellGeo, playerGunmetalMat);
      outerBell.position.set(sx * 3.15, 0.04, -2.55);
      outerBell.scale.setScalar(1.48);
      fTier6.add(outerBell);
      const outerCore = new THREE.Mesh(pEngineBellGeo, playerThrusterNozzleMat);
      outerCore.position.set(sx * 3.15, 0.04, -2.62);
      outerCore.scale.setScalar(0.85);
      fTier6.add(outerCore);
    }
    playerFortressGroup.add(fTier6);
    fortressTierGroups.push(fTier6);

    // Fortress Overlord MK.2+ (Lv 31–35) & MK.3+ (Lv 36+) sub-tier evolutions
    const fOver1 = new THREE.Group();
    fOver1.visible = false;
    for (const sx of [-1, 1]) {
      const bastionWing = new THREE.Mesh(fFormWingGeo, playerArmorMat);
      bastionWing.position.set(sx * 5.65, 0.14, -2.25);
      bastionWing.rotation.y = sx > 0 ? -0.52 : 0.52;
      fOver1.add(bastionWing);
      const upperConduit = new THREE.Mesh(fFormConduitGeo, playerGlowMat);
      upperConduit.position.set(sx * 1.62, 0.54, -0.55);
      fOver1.add(upperConduit);
    }
    playerFortressGroup.add(fOver1);
    fortressOverlordExtras.push(fOver1);

    const fOver2 = new THREE.Group();
    fOver2.visible = false;
    const crownArk = new THREE.Mesh(fFormArkRingGeo1, playerGlowMat);
    crownArk.position.set(0, 1.55, -1.08);
    crownArk.rotation.x = Math.PI * 0.5;
    crownArk.scale.setScalar(0.65);
    fOver2.add(crownArk);
    for (const sx of [-1, 1]) {
      const outerSpire = new THREE.Mesh(fCitySpireNeedleGeo, playerGlowMat);
      outerSpire.position.set(sx * 4.45, 0.95, -1.85);
      outerSpire.scale.setScalar(1.4);
      fOver2.add(outerSpire);
    }
    playerFortressGroup.add(fOver2);
    fortressOverlordExtras.push(fOver2);

    playerFortressGroup.scale.setScalar(1.38);
    playerShipGroup.scale.setScalar(1.24);
  })();

  // Loyal Escort Fleet Squadron flying alongside Class 2 Fortress (Scales Lv 1..20 with +2..5 per level!)
  interface PlayerEscortShip {
    mesh: THREE.Group;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    localOffset: THREE.Vector3;
    fireCooldown: number;
    phase: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnTimer: number;
    radius: number;
  }
  const playerEscortBundle: FleetMaterialBundle = {
    hullMat: playerHullMat,
    armorMat: playerArmorMat,
    stripeMat: playerCobaltMat,
    canopyMat: playerCanopyMat,
    reactorMat: warshipPalette.thrusterCoreMat,
    thrusterMat: playerThrusterNozzleMat,
  };
  const playerEscorts: PlayerEscortShip[] = [];
  const ESCORT_CLASS_ROTATION: Array<{ cls: ShipClass; sc: number }> = [
    { cls: 'destroyer', sc: 0.72 },
    { cls: 'frigate', sc: 0.64 },
    { cls: 'corvette', sc: 0.58 },
    { cls: 'interceptor', sc: 0.54 },
    { cls: 'stealth_wing', sc: 0.54 },
    { cls: 'cruiser', sc: 0.68 },
    { cls: 'ring_ark', sc: 0.62 },
  ];
  const ESCORT_STEP_ADDS = [3, 4, 2, 5];

  function getFortressEscortCount(fortressLv: number): number {
    const lv = THREE.MathUtils.clamp(Math.round(fortressLv), 1, 20);
    let total = 4;
    for (let i = 2; i <= lv; i++) {
      total += ESCORT_STEP_ADDS[(i - 2) % ESCORT_STEP_ADDS.length];
    }
    return Math.min(56, total);
  }

  function computeEscortLocalOffset(idx: number, total: number, fortressLv: number, out: THREE.Vector3) {
    const clampedLv = Math.min(20, fortressLv);
    const ringCapacity = 8;
    const ringIdx = Math.floor(idx / ringCapacity);
    const slotInRing = idx % ringCapacity;
    const slotsThisRing = Math.min(ringCapacity, Math.max(1, total - ringIdx * ringCapacity));
    const angle = (slotInRing / slotsThisRing) * Math.PI * 2 + ringIdx * 0.39;
    // Wide protective perimeter (>= 11.2 units from Fortress center) so escorts never crowd the mothership
    const radialDist = 11.2 + ringIdx * 4.8 + clampedLv * 0.22;
    const yWave = Math.sin(angle * 2 + ringIdx * 1.1) * (2.6 + ringIdx * 0.9);
    const zDepth = Math.sin(angle) * radialDist * 0.84 - ringIdx * 1.4;
    out.set(Math.cos(angle) * radialDist, yWave, zDepth);
  }

  // Smooth Multi-Layer Thermal Ion Lance (oriented along +Z prow emitter, glare-controlled for clear observation)
  const ionBeamGroup = new THREE.Group();
  ionBeamGroup.visible = false;
  scene.add(ionBeamGroup);

  const ionBeamGeo = new THREE.CylinderGeometry(0.068, 0.135, 1.0, 32, 1, true);
  ionBeamGeo.rotateX(Math.PI * 0.5);
  ionBeamGeo.translate(0, 0, 0.5);

  const ionBeamSheathGeo = new THREE.CylinderGeometry(0.18, 0.34, 1.0, 36, 1, true);
  ionBeamSheathGeo.rotateX(Math.PI * 0.5);
  ionBeamSheathGeo.translate(0, 0, 0.5);

  const createHelixCurve = (phaseOffset: number, radius: number, turns: number) => {
    const pts: THREE.Vector3[] = [];
    const steps = 112;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = t * Math.PI * 2 * turns + phaseOffset;
      const taper = 0.28 + Math.sin(t * Math.PI) * 0.72;
      pts.push(new THREE.Vector3(Math.cos(ang) * radius * taper, Math.sin(ang) * radius * taper, t));
    }
    return new THREE.CatmullRomCurve3(pts);
  };
  const ionHelixGeoA = new THREE.TubeGeometry(createHelixCurve(0, 0.16, 9), 112, 0.015, 8, false);
  const ionHelixGeoB = new THREE.TubeGeometry(createHelixCurve(Math.PI, 0.21, -8), 112, 0.012, 8, false);
  const ionHelixGeoC = new THREE.TubeGeometry(createHelixCurve(Math.PI * 0.5, 0.26, 11), 112, 0.010, 6, false);
  const ionRingGeo = new THREE.TorusGeometry(0.19, 0.016, 12, 42);
  const ionMuzzleGeo = new THREE.RingGeometry(0.09, 0.32, 42);
  const ionMuzzleOuterGeo = new THREE.TorusGeometry(0.25, 0.016, 12, 42);
  const ionMuzzleOrbGeo = new THREE.SphereGeometry(0.15, 24, 24);
  const ionMuzzleConeGeo = new THREE.ConeGeometry(0.24, 0.09, 32, 1, true);
  ionMuzzleConeGeo.rotateX(-Math.PI * 0.5);
  ionMuzzleConeGeo.translate(0, 0, 0.05);

  const ionBeamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xdff7ff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ionBeamShaderMat = createIonBeamShaderMaterial(0xcffafe, 0x38bdf8, 0x818cf8);
  ionBeamShaderMat.uniforms.uCoreSoftness.value = 0.54;
  const ionBeamOuterShaderMat = createIonBeamShaderMaterial(0x67e8f9, 0x0ea5e9, 0xa855f7);
  ionBeamOuterShaderMat.uniforms.uCoreSoftness.value = 0.62;
  const ionHelixMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ionArcMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ionRingMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ionMuzzleOrbMat = new THREE.MeshBasicMaterial({
    color: 0xcffafe,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  geometries.push(
    ionBeamGeo,
    ionBeamSheathGeo,
    ionHelixGeoA,
    ionHelixGeoB,
    ionHelixGeoC,
    ionRingGeo,
    ionMuzzleGeo,
    ionMuzzleOuterGeo,
    ionMuzzleOrbGeo,
    ionMuzzleConeGeo,
  );
  materials.push(
    ionBeamCoreMat,
    ionBeamShaderMat,
    ionBeamOuterShaderMat,
    ionHelixMat,
    ionArcMat,
    ionRingMat,
    ionMuzzleOrbMat,
  );

  const ionBeamCoreMesh = new THREE.Mesh(ionBeamGeo, ionBeamCoreMat);
  const ionBeamInnerMesh = new THREE.Mesh(ionBeamSheathGeo, ionBeamShaderMat);
  ionBeamInnerMesh.scale.set(1.34, 1.34, 1.0);
  const ionBeamOuterMesh = new THREE.Mesh(ionBeamSheathGeo, ionBeamOuterShaderMat);
  ionBeamOuterMesh.scale.set(1.96, 1.96, 1.0);
  const ionHelixMeshA = new THREE.Mesh(ionHelixGeoA, ionHelixMat);
  const ionHelixMeshB = new THREE.Mesh(ionHelixGeoB, ionHelixMat);
  const ionHelixMeshC = new THREE.Mesh(ionHelixGeoC, ionArcMat);
  const ionMuzzleMesh = new THREE.Mesh(ionMuzzleGeo, ionRingMat);
  ionMuzzleMesh.position.z = 0.004;
  const ionMuzzleOuterMesh = new THREE.Mesh(ionMuzzleOuterGeo, ionHelixMat);
  ionMuzzleOuterMesh.position.z = 0.007;
  const ionMuzzleOrbMesh = new THREE.Mesh(ionMuzzleOrbGeo, ionMuzzleOrbMat);
  ionMuzzleOrbMesh.position.z = 0.006;
  const ionMuzzleConeMesh = new THREE.Mesh(ionMuzzleConeGeo, ionBeamOuterShaderMat);
  ionMuzzleConeMesh.position.z = 0.002;

  const ionBeamRings: THREE.Mesh[] = [];
  for (let ir = 0; ir < 8; ir++) {
    const rMesh = new THREE.Mesh(
      ionRingGeo,
      ir % 3 === 0 ? ionHelixMat : ir % 3 === 1 ? ionRingMat : ionArcMat,
    );
    rMesh.position.z = 0.015 + ir * 0.1;
    ionBeamGroup.add(rMesh);
    ionBeamRings.push(rMesh);
  }
  ionBeamGroup.add(
    ionBeamCoreMesh,
    ionBeamInnerMesh,
    ionBeamOuterMesh,
    ionHelixMeshA,
    ionHelixMeshB,
    ionHelixMeshC,
    ionMuzzleMesh,
    ionMuzzleOuterMesh,
    ionMuzzleOrbMesh,
    ionMuzzleConeMesh,
  );

  // Player Ion Cannon Dynamic Target-Contact Impact Corona (renders crisp plasma burn & ripple at hit point)
  const ionBeamImpactGroup = new THREE.Group();
  ionBeamImpactGroup.visible = false;
  ionBeamImpactGroup.renderOrder = 9;
  scene.add(ionBeamImpactGroup);

  const ionImpactSphereGeo = new THREE.SphereGeometry(0.42, 24, 24);
  const ionImpactRingGeo = new THREE.RingGeometry(0.2, 1.0, 48);
  const ionImpactSphereMat = createNovaShockDomeMaterial();
  ionImpactSphereMat.uniforms.uColorA.value.setHex(0x67e8f9);
  ionImpactSphereMat.uniforms.uColorB.value.setHex(0x818cf8);
  const ionImpactRingMat = createNovaEquatorialRingMaterial();
  ionImpactRingMat.uniforms.uColorInner.value.setHex(0xe0f9ff);
  ionImpactRingMat.uniforms.uColorOuter.value.setHex(0x38bdf8);
  const ionImpactCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f9ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  geometries.push(ionImpactSphereGeo, ionImpactRingGeo);
  materials.push(ionImpactSphereMat, ionImpactRingMat, ionImpactCoreMat);

  const ionImpactCoreMesh = new THREE.Mesh(ionImpactSphereGeo, ionImpactCoreMat);
  ionImpactCoreMesh.scale.setScalar(0.38);
  const ionImpactCoronaMesh = new THREE.Mesh(ionImpactSphereGeo, ionImpactSphereMat);
  const ionImpactRingMesh = new THREE.Mesh(ionImpactRingGeo, ionImpactRingMat);
  const ionImpactRingMeshB = new THREE.Mesh(ionImpactRingGeo, ionImpactRingMat);
  ionImpactRingMeshB.rotation.x = Math.PI * 0.5;
  ionBeamImpactGroup.add(ionImpactCoreMesh, ionImpactCoronaMesh, ionImpactRingMesh, ionImpactRingMeshB);

  // Pre-allocated Fleet Thermal Ion Beam Pool (mirrors upgraded ion plasma lance)
  const fleetIonBeamPool: FleetIonBeamItem[] = [];
  for (let i = 0; i < FLEET_ION_BEAM_POOL_SIZE; i++) {
    const fg = new THREE.Group();
    const fCoreMat = new THREE.MeshBasicMaterial({
      color: 0xf8fdff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fOuterMat = createIonBeamShaderMaterial(0xe0f9ff, 0x38bdf8, 0x818cf8);
    const fHelixMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fMuzzleMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fMuzzleCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe0f9ff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(fCoreMat, fOuterMat, fHelixMat, fRingMat, fMuzzleMat, fMuzzleCoreMat);
    const fCore = new THREE.Mesh(ionBeamGeo, fCoreMat);
    const fOuter = new THREE.Mesh(ionBeamSheathGeo, fOuterMat);
    fOuter.scale.set(1.85, 1.85, 1.0);
    const fHelix = new THREE.Mesh(ionHelixGeoA, fHelixMat);
    const fHelixB = new THREE.Mesh(ionHelixGeoB, fHelixMat);
    const fMuzzle = new THREE.Mesh(ionMuzzleGeo, fMuzzleMat);
    fMuzzle.position.z = 0.005;
    const fMuzzleCore = new THREE.Mesh(ionMuzzleOrbGeo, fMuzzleCoreMat);
    fMuzzleCore.position.z = 0.006;
    const fRings: THREE.Mesh[] = [];
    for (let fr = 0; fr < 3; fr++) {
      const fRing = new THREE.Mesh(ionRingGeo, fr % 2 === 0 ? fHelixMat : fRingMat);
      fRing.position.z = 0.03 + fr * 0.25;
      fg.add(fRing);
      fRings.push(fRing);
    }
    fg.add(fCore, fOuter, fHelix, fHelixB, fMuzzle, fMuzzleCore);
    fg.visible = false;
    fg.renderOrder = 8;
    scene.add(fg);
    fleetIonBeamPool.push({
      group: fg,
      coreMat: fCoreMat,
      outerMat: fOuterMat,
      helixMat: fHelixMat,
      ringMat: fRingMat,
      muzzleMat: fMuzzleMat,
      muzzleCoreMat: fMuzzleCoreMat,
      helixMesh: fHelix,
      helixMeshB: fHelixB,
      muzzleMesh: fMuzzle,
      muzzleCoreMesh: fMuzzleCore,
      rings: fRings,
      active: false,
      age: 0,
      maxAge: 0.9,
      tickCooldown: 0,
      attackerFleet: null,
      attackerShip: null,
      targetBodyId: null,
      targetShip: null,
      targetIsPlayer: false,
      originPos: new THREE.Vector3(),
      aimDir: new THREE.Vector3(0, 0, 1),
      beamLen: 10,
      targetPos: new THREE.Vector3(),
      beamWidth: 0.85,
      damagePerTick: 28,
      colorHex: 0x38bdf8,
    });
  }

  // Pre-allocated Detailed Homing Missile Torpedo Pool & Nova Bomb Pool (scaled proportionally to fleet ships)
  const missileBodyGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.13, 8);
  missileBodyGeo.rotateX(Math.PI * 0.5);
  const missileNoseGeo = new THREE.ConeGeometry(0.014, 0.055, 8);
  missileNoseGeo.rotateX(Math.PI * 0.5);
  const missileFinGeo = new THREE.BoxGeometry(0.056, 0.005, 0.036);
  const missileFlameGeo = new THREE.ConeGeometry(0.018, 0.12, 8);
  missileFlameGeo.rotateX(-Math.PI * 0.5);
  missileFlameGeo.translate(0, 0, -0.06);

  const missileBodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.84,
    roughness: 0.24,
  });
  const missileWarheadMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    metalness: 0.65,
    roughness: 0.3,
    emissive: new THREE.Color(0x9f1239),
    emissiveIntensity: 0.42,
  });
  geometries.push(missileBodyGeo, missileNoseGeo, missileFinGeo, missileFlameGeo);
  materials.push(missileBodyMat, missileWarheadMat);

  const homingMissilePool: HomingMissileItem[] = [];
  for (let i = 0; i < MISSILE_POOL_SIZE; i++) {
    const mg = new THREE.Group();
    const mBody = new THREE.Mesh(missileBodyGeo, missileBodyMat);
    const mNose = new THREE.Mesh(missileNoseGeo, missileWarheadMat);
    mNose.position.z = 0.092;
    const mFinH = new THREE.Mesh(missileFinGeo, missileWarheadMat);
    mFinH.position.z = -0.042;
    const mFinV = new THREE.Mesh(missileFinGeo, missileWarheadMat);
    mFinV.position.z = -0.042;
    mFinV.rotation.z = Math.PI * 0.5;
    const mFlareMat = new THREE.MeshBasicMaterial({
      color: 0xff9e2c,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(mFlareMat);
    const mFlame = new THREE.Mesh(missileFlameGeo, mFlareMat);
    mFlame.position.z = -0.065;
    mg.add(mBody, mNose, mFinH, mFinV, mFlame);
    mg.visible = false;
    scene.add(mg);
    homingMissilePool.push({
      mesh: mg,
      flareMat: mFlareMat,
      flameMesh: mFlame,
      active: false,
      age: 0,
      maxAge: 3.8,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      targetBodyId: null,
      hostileFactionId: null,
      ownerType: 'player',
      ownerFleetId: null,
      ownerHomeBodyId: null,
      ownerStarSystemId: null,
      ownerHostStarId: null,
      damagePower: 145,
    });
  }

  const novaCoreGeo = new THREE.SphereGeometry(0.24, 20, 18);
  const novaShellGeo = new THREE.SphereGeometry(0.46, 24, 20);
  const novaGyroGeo = new THREE.TorusGeometry(0.56, 0.022, 8, 36);
  const novaCoreMat = new THREE.MeshBasicMaterial({ color: 0xf8feff });
  geometries.push(novaCoreGeo, novaShellGeo, novaGyroGeo);
  materials.push(novaCoreMat);

  const novaBombPool: NovaBombItem[] = [];
  for (let i = 0; i < NOVA_POOL_SIZE; i++) {
    const ng = new THREE.Group();
    const nCore = new THREE.Mesh(novaCoreGeo, novaCoreMat);
    const nShellMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nRingMatA = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nRingMatB = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(nShellMat, nRingMatA, nRingMatB);
    const nShell = new THREE.Mesh(novaShellGeo, nShellMat);
    const nRingA = new THREE.Mesh(novaGyroGeo, nRingMatA);
    nRingA.rotation.x = Math.PI * 0.35;
    const nRingB = new THREE.Mesh(novaGyroGeo, nRingMatB);
    nRingB.rotation.y = Math.PI * 0.42;
    ng.add(nCore, nShell, nRingA, nRingB);
    ng.visible = false;
    scene.add(ng);
    novaBombPool.push({
      mesh: ng,
      shellMat: nShellMat,
      ringMatA: nRingMatA,
      ringMatB: nRingMatB,
      ringMeshA: nRingA,
      ringMeshB: nRingB,
      active: false,
      age: 0,
      maxAge: 1.35,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      ownerType: 'player',
      ownerFleetId: null,
      ownerFactionId: null,
      ownerHomeBodyId: null,
      ownerStarSystemId: null,
      ownerHostStarId: null,
      blastColorHex: 0xc084fc,
      damagePower: 240,
    });
  }

  // Multi-Layer Cinematic Supernova Blast Pool (Volumetric FBM Core + Corona Dome + Dual Accretion Rings + Star Flash)
  const novaBlastCoreGeo = new THREE.SphereGeometry(1.0, 42, 42);
  const novaBlastCoronaGeo = new THREE.SphereGeometry(1.0, 36, 36);
  const novaBlastRingGeo = new THREE.RingGeometry(0.16, 1.0, 72);
  geometries.push(novaBlastCoreGeo, novaBlastCoronaGeo, novaBlastRingGeo);

  const novaBlastPool: NovaBlastEffectItem[] = [];
  for (let i = 0; i < NOVA_BLAST_POOL_SIZE; i++) {
    const nbGroup = new THREE.Group();
    nbGroup.visible = false;
    nbGroup.renderOrder = 9;
    scene.add(nbGroup);

    const coreMat = createNovaBlastCoreMaterial();
    const coronaMat = createNovaShockDomeMaterial();
    const eqRingMat = createNovaEquatorialRingMaterial();
    const polarRingMat = createNovaEquatorialRingMaterial();
    const flashMat = new THREE.SpriteMaterial({
      map: softSprite,
      color: 0xe0f9ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(coreMat, coronaMat, eqRingMat, polarRingMat, flashMat);

    const coreMesh = new THREE.Mesh(novaBlastCoreGeo, coreMat);
    const coronaMesh = new THREE.Mesh(novaBlastCoronaGeo, coronaMat);
    const eqRingMesh = new THREE.Mesh(novaBlastRingGeo, eqRingMat);
    const polarRingMesh = new THREE.Mesh(novaBlastRingGeo, polarRingMat);
    const flashSprite = new THREE.Sprite(flashMat);

    nbGroup.add(coreMesh, coronaMesh, eqRingMesh, polarRingMesh, flashSprite);
    novaBlastPool.push({
      group: nbGroup,
      coreMesh,
      coreMat,
      coronaMesh,
      coronaMat,
      eqRingMesh,
      eqRingMat,
      polarRingMesh,
      polarRingMat,
      flashSprite,
      flashMat,
      active: false,
      age: 0,
      maxAge: 1.55,
      maxRadius: 9.0,
    });
  }

  function triggerNovaBlast(point: THREE.Vector3, blastScale: number, accentHex: number) {
    const item = novaBlastPool.find((nb) => !nb.active) ?? novaBlastPool[0];
    item.active = true;
    item.age = 0;
    item.maxAge = 1.48 + Math.min(0.45, blastScale * 0.22);
    item.maxRadius = 6.2 * blastScale;
    const seed = Math.random() * 48.0;

    item.coreMat.uniforms.uProgress.value = 0;
    item.coreMat.uniforms.uSeed.value = seed;
    item.coreMat.uniforms.uCoreColor.value.setHex(0xf5feff);
    item.coreMat.uniforms.uMidColor.value.setHex(accentHex);
    item.coreMat.uniforms.uEdgeColor.value.setHex(0x3b0764);

    item.coronaMat.uniforms.uProgress.value = 0;
    item.coronaMat.uniforms.uSeed.value = seed + 3.7;
    item.coronaMat.uniforms.uColorA.value.setHex(0x38bdf8);
    item.coronaMat.uniforms.uColorB.value.setHex(accentHex);

    item.eqRingMat.uniforms.uProgress.value = 0;
    item.eqRingMat.uniforms.uSeed.value = seed;
    item.eqRingMat.uniforms.uColorInner.value.setHex(0x67e8f9);
    item.eqRingMat.uniforms.uColorOuter.value.setHex(accentHex);

    item.polarRingMat.uniforms.uProgress.value = 0;
    item.polarRingMat.uniforms.uSeed.value = seed + 5.2;
    item.polarRingMat.uniforms.uColorInner.value.setHex(0xf5d0fe);
    item.polarRingMat.uniforms.uColorOuter.value.setHex(0x38bdf8);

    item.flashMat.color.setHex(0xe0f9ff);
    item.flashMat.opacity = 0.94;
    item.flashSprite.scale.setScalar(item.maxRadius * 1.15);

    item.group.position.copy(point);
    item.eqRingMesh.rotation.set(Math.PI * 0.42 + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, 0);
    item.polarRingMesh.rotation.set(-Math.PI * 0.24 + (Math.random() - 0.5) * 0.4, Math.PI * 0.36, 0);
    item.coreMesh.scale.setScalar(0.35);
    item.coronaMesh.scale.setScalar(0.45);
    item.eqRingMesh.scale.setScalar(0.5);
    item.polarRingMesh.scale.setScalar(0.42);
    item.group.visible = true;
  }

  // Hyper-Realistic Mini Black Hole Singularity Orb Pool (5s Suction + Implosion Collapse)
  const bhOrbHorizonGeo = new THREE.SphereGeometry(0.66, 32, 32);
  const bhOrbLensGeo = new THREE.PlaneGeometry(4.6, 4.6);
  const bhOrbPhotonGeo = new THREE.TorusGeometry(0.82, 0.036, 14, 64);
  const bhOrbDiskGeo = new THREE.RingGeometry(0.72, 2.55, 64, 2);
  const BH_ORB_RING_PARTICLES = 180;
  const bhOrbRingPos = new Float32Array(BH_ORB_RING_PARTICLES * 3);
  const bhOrbRingCol = new Float32Array(BH_ORB_RING_PARTICLES * 3);
  for (let p = 0; p < BH_ORB_RING_PARTICLES; p++) {
    const t = Math.pow(Math.random(), 0.78);
    const rad = 0.84 + t * 1.78;
    const ang = Math.random() * Math.PI * 2;
    bhOrbRingPos[p * 3] = Math.cos(ang) * rad;
    bhOrbRingPos[p * 3 + 1] = Math.sin(ang) * rad;
    bhOrbRingPos[p * 3 + 2] = (Math.random() - 0.5) * (0.08 + t * 0.14);
    const heat = 1.0 - t;
    bhOrbRingCol[p * 3] = 1.0;
    bhOrbRingCol[p * 3 + 1] = 0.42 + heat * 0.52;
    bhOrbRingCol[p * 3 + 2] = 0.14 + heat * heat * 0.62;
  }
  const bhOrbRingPtsGeo = new THREE.BufferGeometry();
  bhOrbRingPtsGeo.setAttribute('position', new THREE.BufferAttribute(bhOrbRingPos, 3));
  bhOrbRingPtsGeo.setAttribute('color', new THREE.BufferAttribute(bhOrbRingCol, 3));
  geometries.push(bhOrbHorizonGeo, bhOrbLensGeo, bhOrbPhotonGeo, bhOrbDiskGeo, bhOrbRingPtsGeo);

  const miniBlackHolePool: MiniBlackHoleOrbItem[] = [];
  for (let i = 0; i < BLACK_HOLE_ORB_POOL_SIZE; i++) {
    const bhGroup = new THREE.Group();

    const horizonMat = createEventHorizonMaterial();
    horizonMat.uniforms.uRimColor.value.setHex(0xffb84d);
    const horizonMesh = new THREE.Mesh(bhOrbHorizonGeo, horizonMat);
    horizonMesh.renderOrder = 2;

    const lensingMat = createLensingHaloMaterial(0.292);
    lensingMat.uniforms.uIntensity.value = 1.15;
    const lensingMesh = new THREE.Mesh(bhOrbLensGeo, lensingMat);
    lensingMesh.renderOrder = 3;

    const diskGroup = new THREE.Group();
    diskGroup.rotation.set(-Math.PI * 0.41, 0.14, 0);

    const diskMat = createMiniBlackHoleDiskMaterial();
    const diskMesh = new THREE.Mesh(bhOrbDiskGeo, diskMat);
    diskMesh.renderOrder = 4;

    const photonMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const photonMesh = new THREE.Mesh(bhOrbPhotonGeo, photonMat);
    photonMesh.renderOrder = 4;

    const ringMat = new THREE.PointsMaterial({
      map: crispSprite,
      size: 0.24,
      transparent: true,
      opacity: 0.92,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const ringPoints = new THREE.Points(bhOrbRingPtsGeo, ringMat);
    ringPoints.renderOrder = 5;

    diskGroup.add(diskMesh, photonMesh, ringPoints);
    bhGroup.add(lensingMesh, horizonMesh, diskGroup);
    bhGroup.visible = false;
    scene.add(bhGroup);

    materials.push(horizonMat, lensingMat, diskMat, photonMat, ringMat);
    miniBlackHolePool.push({
      group: bhGroup,
      horizonMat,
      lensingMesh,
      lensingMat,
      diskGroup,
      diskMat,
      photonMat,
      ringPoints,
      ringMat,
      active: false,
      age: 0,
      suctionDuration: 5.0,
      collapseDuration: 0.75,
      flightTime: 0,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      baseScale: 1.0,
      pullRadius: 27.0,
      collapseBurstDone: false,
    });
  }

  // ---------------------------------------------------------------------------
  // Helpers: Dotted Particle Orbit Trails & Gradient Bead Wakes
  // ---------------------------------------------------------------------------
  function buildOrbitTube(
    semiMajor: number,
    semiMinor: number,
    euler: THREE.Euler,
    offset: THREE.Vector3,
    hexColor: number,
    opacity: number,
    beadScale = 0.024,
  ): { mesh: THREE.Points; mat: THREE.ShaderMaterial; geo: THREE.BufferGeometry } {
    const dotCount = 150;
    const posArr = new Float32Array(dotCount * 3);
    const fadeArr = new Float32Array(dotCount);
    const sizeArr = new Float32Array(dotCount);
    const phaseArr = new Float32Array(dotCount);
    const planeQuat = new THREE.Quaternion().setFromEuler(euler);
    const sizeBase = THREE.MathUtils.clamp(beadScale * 18.5, 0.34, 0.65);

    for (let i = 0; i < dotCount; i++) {
      const phase = i / dotCount;
      const t = phase * Math.PI * 2;
      _vec3A.set(Math.cos(t) * semiMajor, 0, Math.sin(t) * semiMinor);
      _vec3A.applyQuaternion(planeQuat).add(offset);
      posArr[i * 3] = _vec3A.x;
      posArr[i * 3 + 1] = _vec3A.y;
      posArr[i * 3 + 2] = _vec3A.z;
      fadeArr[i] = 1.0;
      sizeArr[i] = sizeBase;
      phaseArr[i] = phase;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fadeArr, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
    geo.setAttribute('aPhasePos', new THREE.BufferAttribute(phaseArr, 1));
    const mat = createOrbitTrailParticleMaterial(
      crispSprite,
      pixelRatio,
      hexColor,
      Math.max(opacity, 0.72),
      true,
    );
    const mesh = new THREE.Points(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return { mesh, mat, geo };
  }

  function buildTrailLine(hexColor: number): {
    line: THREE.Points;
    positions: Float32Array;
    geo: THREE.BufferGeometry;
    mat: THREE.ShaderMaterial;
  } {
    const positions = new Float32Array(TRAIL_POINTS_COUNT * 3);
    const fades = new Float32Array(TRAIL_POINTS_COUNT);
    const sizes = new Float32Array(TRAIL_POINTS_COUNT);
    const phases = new Float32Array(TRAIL_POINTS_COUNT);

    for (let i = 0; i < TRAIL_POINTS_COUNT; i++) {
      const ratio = i / (TRAIL_POINTS_COUNT - 1);
      fades[i] = Math.pow(1 - ratio, 1.35);
      sizes[i] = 0.28 + 0.34 * (1 - ratio);
      phases[i] = ratio;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhasePos', new THREE.BufferAttribute(phases, 1));
    const mat = createOrbitTrailParticleMaterial(crispSprite, pixelRatio, hexColor, 0.94, false);
    const line = new THREE.Points(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    line.renderOrder = 6;
    scene.add(line);
    return { line, positions, geo, mat };
  }

  function updateTrailLineColor(body: DynamicBodySpec, hexColor: number) {
    (body.trailLine.material as THREE.ShaderMaterial).uniforms.uColor.value.setHex(hexColor);
    (body.localOrbitRing.material as THREE.ShaderMaterial).uniforms.uColor.value.setHex(hexColor);
    body.orbitTubeMat.uniforms.uColor.value.setHex(hexColor);
  }

  function buildLocalOrbitRing(hexColor: number): {
    line: THREE.Points;
    geo: THREE.BufferGeometry;
    mat: THREE.ShaderMaterial;
  } {
    const segs = 60;
    const pts = new Float32Array(segs * 3);
    const fades = new Float32Array(segs);
    const sizes = new Float32Array(segs);
    const phases = new Float32Array(segs);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts[i * 3] = Math.cos(a);
      pts[i * 3 + 1] = 0;
      pts[i * 3 + 2] = Math.sin(a);
      fades[i] = i % 2 === 0 ? 0.95 : 0.62;
      sizes[i] = i % 2 === 0 ? 0.42 : 0.3;
      phases[i] = i / segs;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhasePos', new THREE.BufferAttribute(phases, 1));
    const mat = createOrbitTrailParticleMaterial(crispSprite, pixelRatio, hexColor, 0.78, false);
    const line = new THREE.Points(geo, mat);
    line.visible = false;
    line.frustumCulled = false;
    line.renderOrder = 6;
    scene.add(line);
    return { line, geo, mat };
  }

  function computeOrbitalPointAndVel(
    spec: {
      semiMajor: number;
      semiMinor: number;
      orbitPlaneEuler: THREE.Euler;
      orbitPlaneOffset: THREE.Vector3;
    },
    angle: number,
    outPos: THREE.Vector3,
    outVel: THREE.Vector3,
  ) {
    _quat.setFromEuler(spec.orbitPlaneEuler);
    outPos.set(Math.cos(angle) * spec.semiMajor, 0, Math.sin(angle) * spec.semiMinor);
    outPos.applyQuaternion(_quat).add(spec.orbitPlaneOffset);

    outVel.set(-Math.sin(angle) * spec.semiMajor, 0, Math.cos(angle) * spec.semiMinor);
    outVel.applyQuaternion(_quat).normalize();
    const r = Math.max(outPos.length(), 3.0);
    const speedMag = Math.sqrt(MU_GRAVITY / r);
    outVel.multiplyScalar(speedMag);
  }

  // ---------------------------------------------------------------------------
  // 10. Celestial Bodies Registry
  // ---------------------------------------------------------------------------
  const dynamicBodies: DynamicBodySpec[] = [];
  const clickableProxies: THREE.Object3D[] = [];
  const customCatalog: Record<string, CelestialInfo> = {};

  function addBowShockHalo(group: THREE.Group, radius: number): {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
  } {
    const geo = new THREE.SphereGeometry(radius * 1.18, 32, 32);
    const mat = createPlanetAtmosphereMaterial(0xff9933, 0.0, 2.2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    group.add(mesh);
    geometries.push(geo);
    materials.push(mat);
    return { mesh, mat };
  }

  // 10a. Original Crimson Planetoid
  const crimsonGroup = new THREE.Group();
  scene.add(crimsonGroup);
  const crimsonBaseVisual = new THREE.Group();
  crimsonGroup.add(crimsonBaseVisual);

  const planetBodyGeo = new THREE.SphereGeometry(0.46, 64, 64);
  const planetBodyMat = new THREE.MeshStandardMaterial({
    map: planetTextures.map,
    bumpMap: planetTextures.bumpMap,
    bumpScale: 0.11,
    roughnessMap: planetTextures.roughnessMap,
    roughness: 0.84,
    metalness: 0.08,
    emissive: new THREE.Color('#4d1106'),
    emissiveIntensity: 0.55,
  });
  const crimsonBody = new THREE.Mesh(planetBodyGeo, planetBodyMat);
  crimsonBaseVisual.add(crimsonBody);
  geometries.push(planetBodyGeo);
  materials.push(planetBodyMat);

  const planetAtmoGeo = new THREE.SphereGeometry(0.505, 48, 48);
  const planetAtmoMat = createPlanetAtmosphereMaterial(0xd94826, 0.9, 3.0);
  crimsonBaseVisual.add(new THREE.Mesh(planetAtmoGeo, planetAtmoMat));
  geometries.push(planetAtmoGeo);
  materials.push(planetAtmoMat);

  const pointerGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-1.85, 0.3, 0.6),
  ]);
  const pointerMat = new THREE.LineBasicMaterial({
    color: 0xa0321b,
    transparent: true,
    opacity: 0.55,
  });
  crimsonBaseVisual.add(new THREE.Line(pointerGeo, pointerMat));
  geometries.push(pointerGeo);
  materials.push(pointerMat);

  const crimsonBow = addBowShockHalo(crimsonGroup, 0.48);

  const crimsonProxyGeo = new THREE.SphereGeometry(1.15, 16, 16);
  const crimsonProxy = new THREE.Mesh(crimsonProxyGeo, proxyMat);
  crimsonProxy.layers.set(1);
  crimsonProxy.userData.inspectId = 'planet';
  crimsonGroup.add(crimsonProxy);
  clickableProxies.push(crimsonProxy);
  geometries.push(crimsonProxyGeo);

  const crimsonEuler = new THREE.Euler(0.18, 0.24, -1.24);
  const crimsonOffset = new THREE.Vector3(5.0, 0.3, 1.4);
  const crimsonTube = buildOrbitTube(45.0, 37.0, crimsonEuler, crimsonOffset, 0xe8c55a, 0.78, 0.024);
  geometries.push(crimsonTube.geo);
  materials.push(crimsonTube.mat);

  const crimsonTrail = buildTrailLine(0xffa64d);
  geometries.push(crimsonTrail.geo);
  materials.push(crimsonTrail.mat);

  const crimsonLocalRing = buildLocalOrbitRing(0xffa64d);
  geometries.push(crimsonLocalRing.geo);
  materials.push(crimsonLocalRing.mat);

  dynamicBodies.push({
    key: 'crimson',
    id: 'planet',
    label: 'Hành tinh Đỏ',
    baseLabel: 'Hành tinh Đỏ',
    radius: 0.48,
    baseRadius: 0.48,
    mass: 1.2,
    baseMass: 1.2,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 3,
    baseMaxHits: 3,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: crimsonGroup,
    baseVisualGroup: crimsonBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: crimsonBody,
    baseSpinMesh: crimsonBody,
    spinSpeed: 0.45,
    bowShockMesh: crimsonBow.mesh,
    bowShockMat: crimsonBow.mat,
    orbitPlaneEuler: crimsonEuler,
    orbitPlaneOffset: crimsonOffset,
    semiMajor: 45.0,
    semiMinor: 37.0,
    initialAngle: 0.56,
    keplerSpeed: 0.095,
    orbitTube: crimsonTube.mesh,
    orbitTubeMat: crimsonTube.mat,
    localOrbitRing: crimsonLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: 0.56,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 9.5,
    trailLine: crimsonTrail.line,
    trailPositions: crimsonTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: crimsonProxy,
    cosmicMass: 32,
    baseCosmicMass: 32,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // 10b. Ringed Gas Giant
  const ringedGroup = new THREE.Group();
  scene.add(ringedGroup);
  const ringedBaseVisual = new THREE.Group();
  ringedGroup.add(ringedBaseVisual);

  const ringedSphereGeo = new THREE.SphereGeometry(0.92, 64, 64);
  const ringedSphereMat = new THREE.MeshStandardMaterial({
    map: ringedTextures.planetMap,
    roughness: 0.68,
    metalness: 0.05,
    emissive: new THREE.Color('#2a1d10'),
    emissiveIntensity: 0.35,
  });
  const ringedSphere = new THREE.Mesh(ringedSphereGeo, ringedSphereMat);
  ringedBaseVisual.add(ringedSphere);
  geometries.push(ringedSphereGeo);
  materials.push(ringedSphereMat);

  const ringedAtmoGeo = new THREE.SphereGeometry(0.975, 48, 48);
  const ringedAtmoMat = createPlanetAtmosphereMaterial(0xefd09e, 0.85, 3.2);
  ringedBaseVisual.add(new THREE.Mesh(ringedAtmoGeo, ringedAtmoMat));
  geometries.push(ringedAtmoGeo);
  materials.push(ringedAtmoMat);

  const ringDiscGeo = new THREE.RingGeometry(1.18, 2.38, 128);
  const ringPosAttr = ringDiscGeo.attributes.position;
  const ringUvAttr = ringDiscGeo.attributes.uv;
  for (let i = 0; i < ringPosAttr.count; i++) {
    const vx = ringPosAttr.getX(i);
    const vy = ringPosAttr.getY(i);
    ringUvAttr.setXY(i, vx / 4.76 + 0.5, vy / 4.76 + 0.5);
  }
  const ringDiscMat = new THREE.MeshStandardMaterial({
    map: ringedTextures.ringMap,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.08,
    emissive: new THREE.Color('#735839'),
    emissiveIntensity: 0.45,
    depthWrite: false,
  });
  const ringDisc = new THREE.Mesh(ringDiscGeo, ringDiscMat);
  ringDisc.rotation.set(Math.PI / 2 - 0.38, 0.22, 0);
  ringedBaseVisual.add(ringDisc);
  geometries.push(ringDiscGeo);
  materials.push(ringDiscMat);

  const ringedBow = addBowShockHalo(ringedGroup, 0.96);

  const ringedProxyGeo = new THREE.SphereGeometry(2.2, 16, 16);
  const ringedProxy = new THREE.Mesh(ringedProxyGeo, proxyMat);
  ringedProxy.layers.set(1);
  ringedProxy.userData.inspectId = 'ringed';
  ringedGroup.add(ringedProxy);
  clickableProxies.push(ringedProxy);
  geometries.push(ringedProxyGeo);

  const ringedEuler = new THREE.Euler(0.26, 0.1, 0.22);
  const ringedOffset = new THREE.Vector3(0, 0.4, 0);
  const ringedTube = buildOrbitTube(64.0, 58.0, ringedEuler, ringedOffset, 0xe8c78e, 0.52, 0.025);
  geometries.push(ringedTube.geo);
  materials.push(ringedTube.mat);

  const ringedTrail = buildTrailLine(0xf2d29b);
  geometries.push(ringedTrail.geo);
  materials.push(ringedTrail.mat);

  const ringedLocalRing = buildLocalOrbitRing(0xf2d29b);
  geometries.push(ringedLocalRing.geo);
  materials.push(ringedLocalRing.mat);

  dynamicBodies.push({
    key: 'ringed',
    id: 'ringed',
    label: 'Hành tinh Vành đai',
    baseLabel: 'Hành tinh Vành đai',
    radius: 0.96,
    baseRadius: 0.96,
    mass: 8.5,
    baseMass: 8.5,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 4,
    baseMaxHits: 4,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: ringedGroup,
    baseVisualGroup: ringedBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: ringedSphere,
    baseSpinMesh: ringedSphere,
    spinSpeed: 0.65,
    bowShockMesh: ringedBow.mesh,
    bowShockMat: ringedBow.mat,
    orbitPlaneEuler: ringedEuler,
    orbitPlaneOffset: ringedOffset,
    semiMajor: 64.0,
    semiMinor: 58.0,
    initialAngle: -2.42,
    keplerSpeed: 0.064,
    orbitTube: ringedTube.mesh,
    orbitTubeMat: ringedTube.mat,
    localOrbitRing: ringedLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: -2.42,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 14.0,
    trailLine: ringedTrail.line,
    trailPositions: ringedTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: ringedProxy,
    cosmicMass: 120,
    baseCosmicMass: 120,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // 10c. Sun / High-Definition Main-Sequence Star
  const sunGroup = new THREE.Group();
  scene.add(sunGroup);
  const sunBaseVisual = new THREE.Group();
  sunGroup.add(sunBaseVisual);

  const sunGeo = new THREE.SphereGeometry(1.35, 96, 96);
  const sunMat = createHighDefStarMaterial({
    coreColor: 0xfff6c4,
    midColor: 0xff7b00,
    rimColor: 0xffc44d,
    spotDarkness: 0.48,
    flareStrength: 1.08,
    granuleScale: 8.4,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunBaseVisual.add(sunMesh);
  geometries.push(sunGeo);
  materials.push(sunMat);

  const sunCoronaGeo = new THREE.SphereGeometry(1.52, 56, 56);
  const sunCoronaMat = createPlanetAtmosphereMaterial(0xffaa2b, 1.42, 2.35);
  sunBaseVisual.add(new THREE.Mesh(sunCoronaGeo, sunCoronaMat));
  geometries.push(sunCoronaGeo);
  materials.push(sunCoronaMat);

  const sunHaloMat = new THREE.SpriteMaterial({
    map: softSprite,
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunHaloSprite = new THREE.Sprite(sunHaloMat);
  sunHaloSprite.scale.set(5.4, 5.4, 1);
  sunBaseVisual.add(sunHaloSprite);
  materials.push(sunHaloMat);

  const sunStarburstMat = new THREE.SpriteMaterial({
    map: crispSprite,
    color: 0xffe49e,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunStarburst = new THREE.Sprite(sunStarburstMat);
  sunStarburst.scale.set(4.1, 4.1, 1);
  sunBaseVisual.add(sunStarburst);
  materials.push(sunStarburstMat);

  const sunLight = new THREE.PointLight(0xffbe55, 56, 44, 1.4);
  sunBaseVisual.add(sunLight);

  const sunBow = addBowShockHalo(sunGroup, 1.4);

  const sunProxyGeo = new THREE.SphereGeometry(2.15, 16, 16);
  const sunProxy = new THREE.Mesh(sunProxyGeo, proxyMat);
  sunProxy.layers.set(1);
  sunProxy.userData.inspectId = 'sun';
  sunGroup.add(sunProxy);
  clickableProxies.push(sunProxy);
  geometries.push(sunProxyGeo);

  const sunEuler = new THREE.Euler(-0.22, 0.35, -0.18);
  const sunOffset = new THREE.Vector3(0, 0.6, 0);
  const sunTube = buildOrbitTube(88.0, 82.0, sunEuler, sunOffset, 0xffaa33, 0.48, 0.025);
  geometries.push(sunTube.geo);
  materials.push(sunTube.mat);

  const sunTrail = buildTrailLine(0xffb84d);
  geometries.push(sunTrail.geo);
  materials.push(sunTrail.mat);

  const sunLocalRing = buildLocalOrbitRing(0xffb84d);
  geometries.push(sunLocalRing.geo);
  materials.push(sunLocalRing.mat);

  dynamicBodies.push({
    key: 'sun',
    id: 'sun',
    label: 'Mặt Trời',
    baseLabel: 'Mặt Trời',
    radius: 1.38,
    baseRadius: 1.38,
    mass: 22.0,
    baseMass: 22.0,
    isCustom: false,
    isHostStar: true,
    baseIsHostStar: true,
    evolutionStage: 4,
    baseEvolutionStage: 4,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 8,
    baseMaxHits: 8,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    group: sunGroup,
    baseVisualGroup: sunBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: sunMesh,
    baseSpinMesh: sunMesh,
    spinSpeed: 0.32,
    bowShockMesh: sunBow.mesh,
    bowShockMat: sunBow.mat,
    orbitPlaneEuler: sunEuler,
    orbitPlaneOffset: sunOffset,
    semiMajor: 88.0,
    semiMinor: 82.0,
    initialAngle: -0.62,
    keplerSpeed: 0.044,
    orbitTube: sunTube.mesh,
    orbitTubeMat: sunTube.mat,
    localOrbitRing: sunLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: -0.62,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 24.0,
    trailLine: sunTrail.line,
    trailPositions: sunTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: sunProxy,
    starShaderMat: sunMat,
    evolvedTimeMats: [],
    cosmicMass: 420,
    baseCosmicMass: 420,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // 10d. High-Definition White Dwarf Star
  const dwarfGroup = new THREE.Group();
  scene.add(dwarfGroup);
  const dwarfBaseVisual = new THREE.Group();
  dwarfGroup.add(dwarfBaseVisual);

  const dwarfGeo = new THREE.SphereGeometry(0.42, 72, 72);
  const dwarfMat = createHighDefStarMaterial({
    coreColor: 0xf4fcff,
    midColor: 0x38bdf8,
    rimColor: 0xbae6fd,
    spotDarkness: 0.22,
    flareStrength: 1.25,
    granuleScale: 10.5,
  });
  const dwarfMesh = new THREE.Mesh(dwarfGeo, dwarfMat);
  dwarfBaseVisual.add(dwarfMesh);
  geometries.push(dwarfGeo);
  materials.push(dwarfMat);

  const dwarfCoronaGeo = new THREE.SphereGeometry(0.52, 40, 40);
  const dwarfCoronaMat = createPlanetAtmosphereMaterial(0x7dd3fc, 1.32, 2.5);
  dwarfBaseVisual.add(new THREE.Mesh(dwarfCoronaGeo, dwarfCoronaMat));
  geometries.push(dwarfCoronaGeo);
  materials.push(dwarfCoronaMat);

  const dwarfHaloMat = new THREE.SpriteMaterial({
    map: crispSprite,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dwarfHalo = new THREE.Sprite(dwarfHaloMat);
  dwarfHalo.scale.set(2.35, 2.35, 1);
  dwarfBaseVisual.add(dwarfHalo);
  materials.push(dwarfHaloMat);

  const dwarfBow = addBowShockHalo(dwarfGroup, 0.44);

  const dwarfProxyGeo = new THREE.SphereGeometry(1.15, 16, 16);
  const dwarfProxy = new THREE.Mesh(dwarfProxyGeo, proxyMat);
  dwarfProxy.layers.set(1);
  dwarfProxy.userData.inspectId = 'dwarf';
  dwarfGroup.add(dwarfProxy);
  clickableProxies.push(dwarfProxy);
  geometries.push(dwarfProxyGeo);

  const dwarfEuler = new THREE.Euler(0.42, -0.18, 0.48);
  const dwarfOffset = new THREE.Vector3(-0.8, -0.3, 0);
  const dwarfTube = buildOrbitTube(37.0, 32.5, dwarfEuler, dwarfOffset, 0x7dd3fc, 0.54, 0.022);
  geometries.push(dwarfTube.geo);
  materials.push(dwarfTube.mat);

  const dwarfTrail = buildTrailLine(0x7dd3fc);
  geometries.push(dwarfTrail.geo);
  materials.push(dwarfTrail.mat);

  const dwarfLocalRing = buildLocalOrbitRing(0x7dd3fc);
  geometries.push(dwarfLocalRing.geo);
  materials.push(dwarfLocalRing.mat);

  dynamicBodies.push({
    key: 'dwarf',
    id: 'dwarf',
    label: 'Sao Lùn Trắng',
    baseLabel: 'Sao Lùn Trắng',
    radius: 0.44,
    baseRadius: 0.44,
    mass: 12.0,
    baseMass: 12.0,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 3,
    baseEvolutionStage: 3,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 5,
    baseMaxHits: 5,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    group: dwarfGroup,
    baseVisualGroup: dwarfBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: dwarfMesh,
    baseSpinMesh: dwarfMesh,
    spinSpeed: 1.4,
    bowShockMesh: dwarfBow.mesh,
    bowShockMat: dwarfBow.mat,
    orbitPlaneEuler: dwarfEuler,
    orbitPlaneOffset: dwarfOffset,
    semiMajor: 37.0,
    semiMinor: 32.5,
    initialAngle: 2.35,
    keplerSpeed: 0.118,
    orbitTube: dwarfTube.mesh,
    orbitTubeMat: dwarfTube.mat,
    localOrbitRing: dwarfLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: 2.35,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 18.0,
    trailLine: dwarfTrail.line,
    trailPositions: dwarfTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: dwarfProxy,
    starShaderMat: dwarfMat,
    evolvedTimeMats: [],
    cosmicMass: 260,
    baseCosmicMass: 260,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // 10e. High-Detail Sculpted 7-Class Asteroid Pool (Belt: 182 + Custom/Fragments: 308 = 490)
  // ---------------------------------------------------------------------------
  const asteroidBeltPerClass = 26;
  const asteroidCustomPerClass = 44;
  const asteroidPerClass = asteroidBeltPerClass + asteroidCustomPerClass; // 70 per class = 490 total
  const asteroidClassCount = 7;
  const asteroidTotal = asteroidPerClass * asteroidClassCount;

  const astGeos = [
    createSculptedAsteroidGeometry(1.2, 1.25, 0.85, 1.05), // 0: Craggy basalt
    createSculptedAsteroidGeometry(4.7, 1.5, 0.72, 0.9),   // 1: Elongated iron-nickel
    createSculptedAsteroidGeometry(8.3, 1.05, 1.15, 0.95), // 2: Crystalline icy shard
    createSculptedAsteroidGeometry(12.9, 1.12, 0.96, 1.18), // 3: Magma chondrite
    createSculptedAsteroidGeometry(17.4, 1.42, 0.62, 1.12), // 4: Obsidian shard
    createSculptedAsteroidGeometry(23.1, 0.95, 1.22, 0.88), // 5: Pyrite gold nugget
    createSculptedAsteroidGeometry(29.8, 1.08, 1.32, 0.76), // 6: Crystal quartzite prism
  ];
  astGeos.forEach((g) => geometries.push(g));

  const astMats = [
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.088,
      roughnessMap: asteroidTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.16,
      emissive: new THREE.Color('#21130c'),
      emissiveIntensity: 0.35,
    }),
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.072,
      roughnessMap: asteroidTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.68,
      emissive: new THREE.Color('#1d140e'),
      emissiveIntensity: 0.28,
    }),
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.068,
      roughness: 0.32,
      metalness: 0.24,
      color: 0xc2ecff,
      emissive: new THREE.Color('#17405c'),
      emissiveIntensity: 0.58,
    }),
    new THREE.MeshStandardMaterial({
      map: texBank.archetypes.volcanic.map,
      bumpMap: texBank.archetypes.volcanic.bumpMap,
      bumpScale: 0.092,
      emissiveMap: texBank.archetypes.volcanic.emissiveMap ?? null,
      emissive: new THREE.Color('#ff5514'),
      emissiveIntensity: 1.15,
      roughness: 0.72,
      metalness: 0.22,
    }),
    new THREE.MeshStandardMaterial({
      map: texBank.archetypes.obsidian_core.map,
      bumpMap: texBank.archetypes.obsidian_core.bumpMap,
      bumpScale: 0.084,
      roughness: 0.28,
      metalness: 0.56,
      color: 0xc4b5fd,
      emissive: new THREE.Color('#3b0764'),
      emissiveIntensity: 0.65,
    }),
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.075,
      roughness: 0.26,
      metalness: 0.82,
      color: 0xfde047,
      emissive: new THREE.Color('#854d0e'),
      emissiveIntensity: 0.44,
    }),
    new THREE.MeshStandardMaterial({
      map: texBank.archetypes.amethyst_geode.map,
      bumpMap: texBank.archetypes.amethyst_geode.bumpMap,
      bumpScale: 0.072,
      roughness: 0.22,
      metalness: 0.36,
      color: 0xf5d0fe,
      emissive: new THREE.Color('#701a75'),
      emissiveIntensity: 0.75,
    }),
  ];
  astMats.forEach((m) => materials.push(m));

  const astMeshes = astGeos.map((geo, cIdx) => {
    const im = new THREE.InstancedMesh(geo, astMats[cIdx], asteroidPerClass);
    im.frustumCulled = false;
    scene.add(im);
    return im;
  });

  const asteroidStates: AsteroidState[] = [];
  const randBelt = createSeededRandom(7890);

  const hideAsteroidSlot = (st: AsteroidState) => {
    st.absorbed = true;
    _scaleVec.setScalar(0.0001);
    _mat4.compose(st.pos, _quat, _scaleVec);
    astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
  };

  const resetSingleAsteroid = (st: AsteroidState, isRespawn: boolean) => {
    st.hits = 0;
    st.hitCooldown = 0;
    st.isFragment = false;
    st.justSpawned = false;
    st.fragmentAge = 0;
    st.fragmentMaxAge = 0;
    st.respawnTimer = 0;

    if (!st.isBelt) {
      st.absorbed = true;
      _scaleVec.setScalar(0.0001);
      _mat4.compose(st.pos.set(0, 9999, 0), _quat, _scaleVec);
      astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
      return;
    }

    const r = isRespawn ? 36.0 + randBelt() * 88.0 : 32.0 + randBelt() * 82.0;
    const angle = randBelt() * Math.PI * 2;
    const tiltX = 0.14 + (randBelt() - 0.5) * 0.24;
    const tiltZ = -0.18 + (randBelt() - 0.5) * 0.24;
    const height = (randBelt() - 0.5) * 4.4;

    st.radius = r;
    st.angle = angle;
    st.keplerSpeed = (1.3 / Math.pow(r, 1.1)) * (0.85 + randBelt() * 0.3);
    st.height = height;
    st.tiltX = tiltX;
    st.tiltZ = tiltZ;
    st.absorbed = false;

    if (!isRespawn) {
      st.scale = 0.55 + randBelt() * 1.25;
      st.mass = 0.12 + st.scale * 0.22;
      st.rotX = randBelt() * Math.PI * 2;
      st.rotY = randBelt() * Math.PI * 2;
      st.rotZ = randBelt() * Math.PI * 2;
      st.rotSpeedX = (randBelt() - 0.5) * 1.8;
      st.rotSpeedY = (randBelt() - 0.5) * 1.8;
    }
    const durabilityBonus =
      st.classIndex === 1 || st.classIndex === 4 || st.classIndex === 5
        ? 2
        : st.classIndex === 2 || st.classIndex === 6
          ? 0
          : 1;
    st.maxHits = Math.max(2, Math.round(2 + st.scale * 1.8 + durabilityBonus));

    _euler.set(tiltX, 0, tiltZ);
    _quat.setFromEuler(_euler);
    st.pos.set(Math.cos(angle) * r, height, Math.sin(angle) * r).applyQuaternion(_quat);
    st.vel.set(-Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(_quat).normalize();
    st.vel.multiplyScalar(Math.sqrt(MU_GRAVITY / Math.max(st.pos.length(), 4.0)));

    _euler.set(st.rotX, st.rotY, st.rotZ);
    _quat.setFromEuler(_euler);
    _scaleVec.setScalar(st.scale);
    _mat4.compose(st.pos, _quat, _scaleVec);
    astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
  };

  for (let i = 0; i < asteroidTotal; i++) {
    const classIndex = Math.floor(i / asteroidPerClass);
    const instanceIndex = i % asteroidPerClass;
    const isBelt = instanceIndex < asteroidBeltPerClass;

    const st: AsteroidState = {
      classIndex,
      instanceIndex,
      isBelt,
      isFragment: false,
      hits: 0,
      maxHits: 4,
      hitCooldown: 0,
      fragmentAge: 0,
      fragmentMaxAge: 0,
      respawnTimer: 0,
      mass: 0.3,
      radius: 15,
      angle: 0,
      keplerSpeed: 0.1,
      height: 0,
      tiltX: 0.14,
      tiltZ: -0.18,
      scale: 1,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      rotSpeedX: 0.5,
      rotSpeedY: 0.5,
      absorbed: !isBelt,
      pos: new THREE.Vector3(0, isBelt ? 0 : 9999, 0),
      vel: new THREE.Vector3(),
    };
    resetSingleAsteroid(st, false);
    asteroidStates.push(st);

    if (classIndex === 0) tempColor.set('#8c7a6e');
    else if (classIndex === 1) tempColor.set('#b8a496');
    else if (classIndex === 2) tempColor.set('#bfe9ff');
    else if (classIndex === 3) tempColor.set('#ffb499');
    else if (classIndex === 4) tempColor.set('#d8b4fe');
    else if (classIndex === 5) tempColor.set('#fde68a');
    else tempColor.set('#f5d0fe');
    astMeshes[classIndex].setColorAt(instanceIndex, tempColor);
  }
  astMeshes.forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });

  let customAsteroidCursor = 0;
  const findFreeCustomAsteroidSlot = (preferredClass: number, allowOverwrite = true): AsteroidState | null => {
    const totalCustom = asteroidCustomPerClass * asteroidClassCount;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < totalCustom; i++) {
        const slot = (customAsteroidCursor + i) % totalCustom;
        const cls = slot % asteroidClassCount;
        if (pass === 0 && cls !== preferredClass) continue;
        const inst = asteroidBeltPerClass + (Math.floor(slot / asteroidClassCount) % asteroidCustomPerClass);
        const st = asteroidStates[cls * asteroidPerClass + inst];
        if (st && st.absorbed) {
          customAsteroidCursor = (slot + 1) % totalCustom;
          return st;
        }
      }
    }
    if (!allowOverwrite) return null;
    for (let i = 0; i < totalCustom; i++) {
      const slot = (customAsteroidCursor + i) % totalCustom;
      const cls = slot % asteroidClassCount;
      const inst = asteroidBeltPerClass + (Math.floor(slot / asteroidClassCount) % asteroidCustomPerClass);
      const st = asteroidStates[cls * asteroidPerClass + inst];
      if (st && st.isFragment) {
        customAsteroidCursor = (slot + 1) % totalCustom;
        return st;
      }
    }
    const slot = customAsteroidCursor % totalCustom;
    customAsteroidCursor = (customAsteroidCursor + 1) % totalCustom;
    const cls = slot % asteroidClassCount;
    const inst = asteroidBeltPerClass + (Math.floor(slot / asteroidClassCount) % asteroidCustomPerClass);
    return asteroidStates[cls * asteroidPerClass + inst] ?? null;
  };

  function shatterAsteroid(
    st: AsteroidState,
    impactPos: THREE.Vector3,
    impactSpeed: number,
    forcePulverize = false,
  ) {
    if (st.absorbed) return;

    const cls = st.classIndex;
    const sparkR = cls === 2 ? 0.72 : cls === 4 ? 0.82 : 1.0;
    const sparkG = cls === 2 ? 0.94 : cls === 3 ? 0.56 : cls === 4 ? 0.62 : cls === 5 ? 0.88 : 0.76;
    const sparkB = cls === 2 || cls === 4 || cls === 6 ? 1.0 : 0.44;

    if (!st.isFragment && !forcePulverize && st.scale >= 0.42) {
      // Shatter parent asteroid into 3..5 tiny tumbling micro-fragments + cosmic dust plume
      const fragCount = st.scale >= 1.15 ? 5 : 3;
      const fragScaleBase = THREE.MathUtils.clamp(st.scale * 0.22, 0.14, 0.30);

      for (let f = 0; f < fragCount; f++) {
        const frag = findFreeCustomAsteroidSlot(cls, false);
        if (!frag) break;

        frag.absorbed = false;
        frag.isFragment = true;
        frag.justSpawned = inAsteroidTickLoop;
        frag.hits = 0;
        frag.maxHits = Math.random() < 0.35 ? 2 : 1;
        frag.hitCooldown = 0.28;
        frag.fragmentAge = 0;
        frag.fragmentMaxAge = 5.5 + Math.random() * 5.0;
        frag.respawnTimer = 0;

        frag.scale = fragScaleBase * (0.75 + Math.random() * 0.5);
        frag.mass = 0.03 + frag.scale * 0.16;
        frag.rotX = Math.random() * Math.PI * 2;
        frag.rotY = Math.random() * Math.PI * 2;
        frag.rotZ = Math.random() * Math.PI * 2;
        frag.rotSpeedX = (Math.random() - 0.5) * 14.0;
        frag.rotSpeedY = (Math.random() - 0.5) * 14.0;

        const th = (f / fragCount) * Math.PI * 2 + Math.random() * 0.8;
        const ph = (Math.random() - 0.5) * 1.4;
        const dirX = Math.cos(th) * Math.cos(ph);
        const dirY = Math.sin(ph);
        const dirZ = Math.sin(th) * Math.cos(ph);

        const scatterSp = 1.1 + Math.min(impactSpeed * 0.32, 2.2) + Math.random() * 0.9;
        frag.pos.set(
          st.pos.x + dirX * (0.18 + st.scale * 0.24),
          st.pos.y + dirY * (0.18 + st.scale * 0.24),
          st.pos.z + dirZ * (0.18 + st.scale * 0.24),
        );
        frag.vel.set(
          st.vel.x + dirX * scatterSp,
          st.vel.y + dirY * scatterSp,
          st.vel.z + dirZ * scatterSp,
        );

        _euler.set(frag.rotX, frag.rotY, frag.rotZ);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(frag.scale);
        _mat4.compose(frag.pos, _quat, _scaleVec);
        astMeshes[frag.classIndex].setMatrixAt(frag.instanceIndex, _mat4);
      }

      emitCollisionBurst(impactPos, sparkR, sparkG, sparkB, 14, 3.6, 0.36);
      emitDebrisBurst(st.pos, 6, 3.2, Math.min(0.24, st.scale * 0.2));
      emitCosmicDustCloud(st.pos, st.vel, cls, 22, 0.45, 1.75, 0.28);
    } else {
      // Pulverize micro-fragment or heavily crushed rock completely into lingering cosmic dust
      const dustCount = st.isFragment ? 26 : 42;
      emitCollisionBurst(impactPos, sparkR, sparkG, sparkB, st.isFragment ? 8 : 16, 2.8, 0.28);
      emitCosmicDustCloud(
        st.pos,
        st.vel,
        cls,
        dustCount,
        st.isFragment ? 0.38 : 0.62,
        st.isFragment ? 1.55 : 2.15,
        st.isFragment ? 0.26 : 0.34,
      );
    }

    st.respawnTimer = st.isBelt && config.respawnOnAbsorb ? 4.2 : 0;
    hideAsteroidSlot(st);
  }

  const spawnCustomAsteroidAt = (worldPos: THREE.Vector3) => {
    const minAstDist = horizonRadius * currentBhScale + 1.4;
    const rel = worldPos.clone().sub(bh1Pos);
    if (rel.lengthSq() < 0.01) rel.set(16, 0, 0);
    const rSpawn = THREE.MathUtils.clamp(rel.length(), minAstDist, 260.0);
    const centerPos = bh1Pos.clone().add(rel.clone().normalize().multiplyScalar(rSpawn));

    const tanDir = new THREE.Vector3(-rel.z, 0, rel.x);
    if (tanDir.lengthSq() < 0.001) tanDir.set(0, 0, 1);
    tanDir.normalize();
    const baseBhSz = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 5.0);
    const bhPull = config.gravityEnabled ? config.gravityStrength : 1.0;
    const orbSpeed = Math.sqrt((MU_GRAVITY * bhPull * Math.pow(baseBhSz, 1.35)) / Math.max(rSpawn, 3.0));

    // Spawn 1 hero asteroid + 3 companion asteroid cluster fragments at clicked coordinates
    for (let k = 0; k < 4; k++) {
      const prefCls = (customAsteroidCursor + k) % asteroidClassCount;
      const st = findFreeCustomAsteroidSlot(prefCls, true);
      if (!st) continue;

      st.absorbed = false;
      st.isFragment = false;
      st.hits = 0;
      st.hitCooldown = 0;
      st.fragmentAge = 0;
      st.fragmentMaxAge = 0;
      st.respawnTimer = 0;
      st.scale = k === 0 ? 1.55 + Math.random() * 0.75 : 0.65 + Math.random() * 0.65;
      st.mass = 0.25 + st.scale * 0.45;
      st.maxHits = k === 0 ? 5 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 2);
      st.rotX = Math.random() * Math.PI * 2;
      st.rotY = Math.random() * Math.PI * 2;
      st.rotZ = Math.random() * Math.PI * 2;
      st.rotSpeedX = (Math.random() - 0.5) * 2.8;
      st.rotSpeedY = (Math.random() - 0.5) * 2.8;

      const jitter = k === 0 ? 0 : 1.15;
      st.pos.set(
        centerPos.x + (Math.random() - 0.5) * jitter,
        centerPos.y + (Math.random() - 0.5) * jitter * 0.6,
        centerPos.z + (Math.random() - 0.5) * jitter,
      );
      st.vel
        .copy(tanDir)
        .multiplyScalar(orbSpeed * (0.94 + Math.random() * 0.12))
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.5,
            (Math.random() - 0.5) * 0.35,
            (Math.random() - 0.5) * 0.5,
          ),
        );

      _euler.set(st.rotX, st.rotY, st.rotZ);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(st.scale);
      _mat4.compose(st.pos, _quat, _scaleVec);
      astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
    }

    astMeshes.forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
    });
    triggerShockwave(centerPos, 0xc2ecff, 2.2, 0.55);
  };

  const asteroidProxyGeo = new THREE.TorusGeometry(58.0, 3.2, 8, 28);
  const asteroidProxy = new THREE.Mesh(asteroidProxyGeo, proxyMat);
  asteroidProxy.rotation.set(Math.PI / 2 + 0.14, 0, -0.18);
  asteroidProxy.layers.set(1);
  asteroidProxy.userData.inspectId = 'asteroids';
  scene.add(asteroidProxy);
  clickableProxies.push(asteroidProxy);
  geometries.push(asteroidProxyGeo);

  // ---------------------------------------------------------------------------
  // 10f. Magma Exoplanet (Inner Disk-Skimming Molten World)
  // ---------------------------------------------------------------------------
  const magmaGroup = new THREE.Group();
  scene.add(magmaGroup);
  const magmaBaseVisual = new THREE.Group();
  magmaGroup.add(magmaBaseVisual);

  const magmaTex = texBank.archetypes.volcanic;
  const magmaSphereGeo = new THREE.SphereGeometry(0.56, 56, 56);
  const magmaSphereMat = new THREE.MeshStandardMaterial({
    map: magmaTex.map,
    bumpMap: magmaTex.bumpMap,
    bumpScale: 0.115,
    emissiveMap: magmaTex.emissiveMap ?? null,
    emissive: new THREE.Color('#ff5e14'),
    emissiveIntensity: 1.85,
    roughness: 0.68,
    metalness: 0.14,
  });
  const magmaMesh = new THREE.Mesh(magmaSphereGeo, magmaSphereMat);
  magmaBaseVisual.add(magmaMesh);
  geometries.push(magmaSphereGeo);
  materials.push(magmaSphereMat);

  const magmaAtmoGeo = new THREE.SphereGeometry(0.615, 40, 40);
  const magmaAtmoMat = createPlanetAtmosphereMaterial(0xff6b1a, 1.05, 2.8);
  magmaBaseVisual.add(new THREE.Mesh(magmaAtmoGeo, magmaAtmoMat));
  geometries.push(magmaAtmoGeo);
  materials.push(magmaAtmoMat);

  const magmaBow = addBowShockHalo(magmaGroup, 0.58);
  const magmaProxyGeo = new THREE.SphereGeometry(1.25, 14, 14);
  const magmaProxy = new THREE.Mesh(magmaProxyGeo, proxyMat);
  magmaProxy.layers.set(1);
  magmaProxy.userData.inspectId = 'magma';
  magmaGroup.add(magmaProxy);
  clickableProxies.push(magmaProxy);
  geometries.push(magmaProxyGeo);

  const magmaEuler = new THREE.Euler(0.24, -0.35, 0.19);
  const magmaOffset = new THREE.Vector3(-0.6, 0.15, 0.4);
  const magmaTube = buildOrbitTube(30.0, 25.5, magmaEuler, magmaOffset, 0xff702b, 0.56, 0.022);
  geometries.push(magmaTube.geo);
  materials.push(magmaTube.mat);

  const magmaTrail = buildTrailLine(0xff702b);
  geometries.push(magmaTrail.geo);
  materials.push(magmaTrail.mat);

  const magmaLocalRing = buildLocalOrbitRing(0xff702b);
  geometries.push(magmaLocalRing.geo);
  materials.push(magmaLocalRing.mat);

  dynamicBodies.push({
    key: 'magma',
    id: 'magma',
    label: 'Hành tinh Dung nham',
    baseLabel: 'Hành tinh Dung nham',
    radius: 0.56,
    baseRadius: 0.56,
    mass: 2.4,
    baseMass: 2.4,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 4,
    baseMaxHits: 4,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: magmaGroup,
    baseVisualGroup: magmaBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: magmaMesh,
    baseSpinMesh: magmaMesh,
    spinSpeed: 0.58,
    bowShockMesh: magmaBow.mesh,
    bowShockMat: magmaBow.mat,
    orbitPlaneEuler: magmaEuler,
    orbitPlaneOffset: magmaOffset,
    semiMajor: 30.0,
    semiMinor: 25.5,
    initialAngle: 1.45,
    keplerSpeed: 0.145,
    orbitTube: magmaTube.mesh,
    orbitTubeMat: magmaTube.mat,
    localOrbitRing: magmaLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: 1.45,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 11.5,
    trailLine: magmaTrail.line,
    trailPositions: magmaTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: magmaProxy,
    cosmicMass: 52,
    baseCosmicMass: 52,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // 10g. Cygnus Ocean World
  // ---------------------------------------------------------------------------
  const oceanGroup = new THREE.Group();
  scene.add(oceanGroup);
  const oceanBaseVisual = new THREE.Group();
  oceanGroup.add(oceanBaseVisual);

  const oceanTex = texBank.archetypes.oceanic;
  const oceanSphereGeo = new THREE.SphereGeometry(0.68, 56, 56);
  const oceanSphereMat = new THREE.MeshStandardMaterial({
    map: oceanTex.map,
    bumpMap: oceanTex.bumpMap,
    bumpScale: 0.062,
    roughness: 0.36,
    metalness: 0.18,
    emissive: new THREE.Color('#0a3252'),
    emissiveIntensity: 0.32,
  });
  const oceanMesh = new THREE.Mesh(oceanSphereGeo, oceanSphereMat);
  oceanBaseVisual.add(oceanMesh);
  geometries.push(oceanSphereGeo);
  materials.push(oceanSphereMat);

  const oceanAtmoGeo = new THREE.SphereGeometry(0.74, 40, 40);
  const oceanAtmoMat = createPlanetAtmosphereMaterial(0x38bdf8, 1.0, 2.9);
  oceanBaseVisual.add(new THREE.Mesh(oceanAtmoGeo, oceanAtmoMat));
  geometries.push(oceanAtmoGeo);
  materials.push(oceanAtmoMat);

  const oceanBow = addBowShockHalo(oceanGroup, 0.7);
  const oceanProxyGeo = new THREE.SphereGeometry(1.4, 14, 14);
  const oceanProxy = new THREE.Mesh(oceanProxyGeo, proxyMat);
  oceanProxy.layers.set(1);
  oceanProxy.userData.inspectId = 'ocean';
  oceanGroup.add(oceanProxy);
  clickableProxies.push(oceanProxy);
  geometries.push(oceanProxyGeo);

  const oceanEuler = new THREE.Euler(-0.34, 0.28, -0.26);
  const oceanOffset = new THREE.Vector3(0.7, -0.25, -0.4);
  const oceanTube = buildOrbitTube(54.0, 47.0, oceanEuler, oceanOffset, 0x38bdf8, 0.54, 0.022);
  geometries.push(oceanTube.geo);
  materials.push(oceanTube.mat);

  const oceanTrail = buildTrailLine(0x38bdf8);
  geometries.push(oceanTrail.geo);
  materials.push(oceanTrail.mat);

  const oceanLocalRing = buildLocalOrbitRing(0x38bdf8);
  geometries.push(oceanLocalRing.geo);
  materials.push(oceanLocalRing.mat);

  dynamicBodies.push({
    key: 'ocean',
    id: 'ocean',
    label: 'Hành tinh Đại dương',
    baseLabel: 'Hành tinh Đại dương',
    radius: 0.68,
    baseRadius: 0.68,
    mass: 3.2,
    baseMass: 3.2,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 4,
    baseMaxHits: 4,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: oceanGroup,
    baseVisualGroup: oceanBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: oceanMesh,
    baseSpinMesh: oceanMesh,
    spinSpeed: 0.72,
    bowShockMesh: oceanBow.mesh,
    bowShockMat: oceanBow.mat,
    orbitPlaneEuler: oceanEuler,
    orbitPlaneOffset: oceanOffset,
    semiMajor: 54.0,
    semiMinor: 47.0,
    initialAngle: -1.1,
    keplerSpeed: 0.078,
    orbitTube: oceanTube.mesh,
    orbitTubeMat: oceanTube.mat,
    localOrbitRing: oceanLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: -1.1,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 11.0,
    trailLine: oceanTrail.line,
    trailPositions: oceanTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: oceanProxy,
    cosmicMass: 68,
    baseCosmicMass: 68,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // 10h. Emerald Biosphere World with Orbiting Companion Moon
  // ---------------------------------------------------------------------------
  const emeraldGroup = new THREE.Group();
  scene.add(emeraldGroup);
  const emeraldBaseVisual = new THREE.Group();
  emeraldGroup.add(emeraldBaseVisual);

  const emeraldTex = texBank.archetypes.emerald_moon;
  const emeraldSphereGeo = new THREE.SphereGeometry(0.64, 56, 56);
  const emeraldSphereMat = new THREE.MeshStandardMaterial({
    map: emeraldTex.map,
    bumpMap: emeraldTex.bumpMap,
    bumpScale: 0.085,
    emissiveMap: emeraldTex.emissiveMap ?? null,
    emissive: new THREE.Color('#34d399'),
    emissiveIntensity: 0.9,
    roughness: 0.54,
    metalness: 0.12,
  });
  const emeraldMesh = new THREE.Mesh(emeraldSphereGeo, emeraldSphereMat);
  emeraldBaseVisual.add(emeraldMesh);
  geometries.push(emeraldSphereGeo);
  materials.push(emeraldSphereMat);

  const emeraldAtmoGeo = new THREE.SphereGeometry(0.7, 40, 40);
  const emeraldAtmoMat = createPlanetAtmosphereMaterial(0x34d399, 0.98, 2.9);
  emeraldBaseVisual.add(new THREE.Mesh(emeraldAtmoGeo, emeraldAtmoMat));
  geometries.push(emeraldAtmoGeo);
  materials.push(emeraldAtmoMat);

  const emeraldMoonPivot = new THREE.Group();
  emeraldMoonPivot.rotation.set(0.22, 0.4, -0.15);
  emeraldBaseVisual.add(emeraldMoonPivot);
  const emeraldMoonGeo = new THREE.SphereGeometry(0.145, 24, 24);
  const emeraldMoonMat = new THREE.MeshStandardMaterial({
    map: asteroidTex.map,
    bumpMap: asteroidTex.bumpMap,
    bumpScale: 0.075,
    color: 0xd1fae5,
    roughness: 0.85,
  });
  const emeraldMoonMesh = new THREE.Mesh(emeraldMoonGeo, emeraldMoonMat);
  emeraldMoonMesh.position.set(1.28, 0.06, 0);
  emeraldMoonPivot.add(emeraldMoonMesh);
  geometries.push(emeraldMoonGeo);
  materials.push(emeraldMoonMat);

  const emeraldBow = addBowShockHalo(emeraldGroup, 0.66);
  const emeraldProxyGeo = new THREE.SphereGeometry(1.45, 14, 14);
  const emeraldProxy = new THREE.Mesh(emeraldProxyGeo, proxyMat);
  emeraldProxy.layers.set(1);
  emeraldProxy.userData.inspectId = 'emerald';
  emeraldGroup.add(emeraldProxy);
  clickableProxies.push(emeraldProxy);
  geometries.push(emeraldProxyGeo);

  const emeraldEuler = new THREE.Euler(0.16, 0.52, -0.32);
  const emeraldOffset = new THREE.Vector3(-0.3, 0.35, 0.2);
  const emeraldTube = buildOrbitTube(75.0, 66.0, emeraldEuler, emeraldOffset, 0x34d399, 0.52, 0.022);
  geometries.push(emeraldTube.geo);
  materials.push(emeraldTube.mat);

  const emeraldTrail = buildTrailLine(0x34d399);
  geometries.push(emeraldTrail.geo);
  materials.push(emeraldTrail.mat);

  const emeraldLocalRing = buildLocalOrbitRing(0x34d399);
  geometries.push(emeraldLocalRing.geo);
  materials.push(emeraldLocalRing.mat);

  dynamicBodies.push({
    key: 'emerald',
    id: 'emerald',
    label: 'Hành tinh Ngọc lục bảo',
    baseLabel: 'Hành tinh Ngọc lục bảo',
    radius: 0.64,
    baseRadius: 0.64,
    mass: 2.8,
    baseMass: 2.8,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 4,
    baseMaxHits: 4,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: emeraldGroup,
    baseVisualGroup: emeraldBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: emeraldMesh,
    baseSpinMesh: emeraldMesh,
    spinSpeed: 0.55,
    bowShockMesh: emeraldBow.mesh,
    bowShockMat: emeraldBow.mat,
    orbitPlaneEuler: emeraldEuler,
    orbitPlaneOffset: emeraldOffset,
    semiMajor: 75.0,
    semiMinor: 66.0,
    initialAngle: 2.75,
    keplerSpeed: 0.053,
    orbitTube: emeraldTube.mesh,
    orbitTubeMat: emeraldTube.mat,
    localOrbitRing: emeraldLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: 2.75,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 11.5,
    trailLine: emeraldTrail.line,
    trailPositions: emeraldTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: emeraldProxy,
    cosmicMass: 62,
    baseCosmicMass: 62,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // 10i. Ice-Ringed Cyan Gas Giant
  // ---------------------------------------------------------------------------
  const iceRingedGroup = new THREE.Group();
  scene.add(iceRingedGroup);
  const iceRingedBaseVisual = new THREE.Group();
  iceRingedGroup.add(iceRingedBaseVisual);

  const iceSphereGeo = new THREE.SphereGeometry(0.84, 56, 56);
  const iceSphereMat = new THREE.MeshStandardMaterial({
    map: texBank.ringIce.planetMap,
    roughness: 0.52,
    metalness: 0.1,
    emissive: new THREE.Color('#0f3654'),
    emissiveIntensity: 0.42,
  });
  const iceSphereMesh = new THREE.Mesh(iceSphereGeo, iceSphereMat);
  iceRingedBaseVisual.add(iceSphereMesh);
  geometries.push(iceSphereGeo);
  materials.push(iceSphereMat);

  const iceAtmoGeo = new THREE.SphereGeometry(0.9, 40, 40);
  const iceAtmoMat = createPlanetAtmosphereMaterial(0x67e8f9, 0.92, 3.1);
  iceRingedBaseVisual.add(new THREE.Mesh(iceAtmoGeo, iceAtmoMat));
  geometries.push(iceAtmoGeo);
  materials.push(iceAtmoMat);

  const iceDiscGeo = new THREE.RingGeometry(1.12, 2.25, 112);
  const iceDiscPos = iceDiscGeo.attributes.position;
  const iceDiscUv = iceDiscGeo.attributes.uv;
  for (let i = 0; i < iceDiscPos.count; i++) {
    iceDiscUv.setXY(i, iceDiscPos.getX(i) / 4.5 + 0.5, iceDiscPos.getY(i) / 4.5 + 0.5);
  }
  const iceDiscMat = new THREE.MeshStandardMaterial({
    map: texBank.ringIce.ringMap,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.15,
    emissive: new THREE.Color('#2d7fa8'),
    emissiveIntensity: 0.48,
    depthWrite: false,
  });
  const iceDiscMesh = new THREE.Mesh(iceDiscGeo, iceDiscMat);
  iceDiscMesh.rotation.set(Math.PI / 2 + 0.34, -0.26, 0);
  iceRingedBaseVisual.add(iceDiscMesh);
  geometries.push(iceDiscGeo);
  materials.push(iceDiscMat);

  const iceBow = addBowShockHalo(iceRingedGroup, 0.88);
  const iceProxyGeo = new THREE.SphereGeometry(2.05, 14, 14);
  const iceProxy = new THREE.Mesh(iceProxyGeo, proxyMat);
  iceProxy.layers.set(1);
  iceProxy.userData.inspectId = 'ice_ringed';
  iceRingedGroup.add(iceProxy);
  clickableProxies.push(iceProxy);
  geometries.push(iceProxyGeo);

  const iceEuler = new THREE.Euler(-0.28, -0.15, 0.42);
  const iceOffset = new THREE.Vector3(0.4, -0.2, 0.3);
  const iceTube = buildOrbitTube(102.0, 92.0, iceEuler, iceOffset, 0x67e8f9, 0.5, 0.023);
  geometries.push(iceTube.geo);
  materials.push(iceTube.mat);

  const iceTrail = buildTrailLine(0x67e8f9);
  geometries.push(iceTrail.geo);
  materials.push(iceTrail.mat);

  const iceLocalRing = buildLocalOrbitRing(0x67e8f9);
  geometries.push(iceLocalRing.geo);
  materials.push(iceLocalRing.mat);

  dynamicBodies.push({
    key: 'ice_ringed',
    id: 'ice_ringed',
    label: 'Khí Băng Vành đai',
    baseLabel: 'Khí Băng Vành đai',
    radius: 0.86,
    baseRadius: 0.86,
    mass: 7.6,
    baseMass: 7.6,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 5,
    baseMaxHits: 5,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: iceRingedGroup,
    baseVisualGroup: iceRingedBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: iceSphereMesh,
    baseSpinMesh: iceSphereMesh,
    spinSpeed: 0.62,
    bowShockMesh: iceBow.mesh,
    bowShockMat: iceBow.mat,
    orbitPlaneEuler: iceEuler,
    orbitPlaneOffset: iceOffset,
    semiMajor: 102.0,
    semiMinor: 92.0,
    initialAngle: 0.15,
    keplerSpeed: 0.037,
    orbitTube: iceTube.mesh,
    orbitTubeMat: iceTube.mat,
    localOrbitRing: iceLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: 0.15,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 15.0,
    trailLine: iceTrail.line,
    trailPositions: iceTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: iceProxy,
    cosmicMass: 112,
    baseCosmicMass: 112,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // 10j. Violet Storm Super-Gas Giant
  // ---------------------------------------------------------------------------
  const violetGroup = new THREE.Group();
  scene.add(violetGroup);
  const violetBaseVisual = new THREE.Group();
  violetGroup.add(violetBaseVisual);

  const violetTex = texBank.archetypes.violet_storm;
  const violetSphereGeo = new THREE.SphereGeometry(1.02, 56, 56);
  const violetSphereMat = new THREE.MeshStandardMaterial({
    map: violetTex.map,
    bumpMap: violetTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.56,
    metalness: 0.08,
    emissive: new THREE.Color('#3b1263'),
    emissiveIntensity: 0.45,
  });
  const violetMesh = new THREE.Mesh(violetSphereGeo, violetSphereMat);
  violetBaseVisual.add(violetMesh);
  geometries.push(violetSphereGeo);
  materials.push(violetSphereMat);

  const violetAtmoGeo = new THREE.SphereGeometry(1.09, 40, 40);
  const violetAtmoMat = createPlanetAtmosphereMaterial(0xc084fc, 0.96, 2.9);
  violetBaseVisual.add(new THREE.Mesh(violetAtmoGeo, violetAtmoMat));
  geometries.push(violetAtmoGeo);
  materials.push(violetAtmoMat);

  const violetRingGeo = new THREE.RingGeometry(1.36, 2.18, 96);
  const vRingPos = violetRingGeo.attributes.position;
  const vRingUv = violetRingGeo.attributes.uv;
  for (let i = 0; i < vRingPos.count; i++) {
    vRingUv.setXY(i, vRingPos.getX(i) / 4.36 + 0.5, vRingPos.getY(i) / 4.36 + 0.5);
  }
  const violetRingMat = new THREE.MeshStandardMaterial({
    map: texBank.ringIce.ringMap,
    color: 0xd8b4fe,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    roughness: 0.6,
    emissive: new THREE.Color('#6b21a8'),
    emissiveIntensity: 0.35,
    depthWrite: false,
  });
  const violetRingMesh = new THREE.Mesh(violetRingGeo, violetRingMat);
  violetRingMesh.rotation.set(Math.PI / 2 - 0.25, 0.3, 0);
  violetBaseVisual.add(violetRingMesh);
  geometries.push(violetRingGeo);
  materials.push(violetRingMat);

  const violetBow = addBowShockHalo(violetGroup, 1.04);
  const violetProxyGeo = new THREE.SphereGeometry(2.15, 14, 14);
  const violetProxy = new THREE.Mesh(violetProxyGeo, proxyMat);
  violetProxy.layers.set(1);
  violetProxy.userData.inspectId = 'violet_gas';
  violetGroup.add(violetProxy);
  clickableProxies.push(violetProxy);
  geometries.push(violetProxyGeo);

  const violetEuler = new THREE.Euler(0.32, -0.22, -0.36);
  const violetOffset = new THREE.Vector3(-0.6, 0.5, -0.2);
  const violetTube = buildOrbitTube(118.0, 106.0, violetEuler, violetOffset, 0xc084fc, 0.48, 0.024);
  geometries.push(violetTube.geo);
  materials.push(violetTube.mat);

  const violetTrail = buildTrailLine(0xc084fc);
  geometries.push(violetTrail.geo);
  materials.push(violetTrail.mat);

  const violetLocalRing = buildLocalOrbitRing(0xc084fc);
  geometries.push(violetLocalRing.geo);
  materials.push(violetLocalRing.mat);

  dynamicBodies.push({
    key: 'violet_gas',
    id: 'violet_gas',
    label: 'Siêu Khí Tím',
    baseLabel: 'Siêu Khí Tím',
    radius: 1.04,
    baseRadius: 1.04,
    mass: 10.4,
    baseMass: 10.4,
    isCustom: false,
    isHostStar: false,
    baseIsHostStar: false,
    evolutionStage: 0,
    baseEvolutionStage: 0,
    starSystemId: null,
    systemDisrupted: false,
    collisionHits: 0,
    maxHits: 6,
    baseMaxHits: 6,
    collisionCooldown: 0,
    mergedCount: 0,
    hostStarId: null,
    evolvedTimeMats: [],
    group: violetGroup,
    baseVisualGroup: violetBaseVisual,
    evolvedVisualGroup: null,
    evolvedResources: null,
    spinMesh: violetMesh,
    baseSpinMesh: violetMesh,
    spinSpeed: 0.78,
    bowShockMesh: violetBow.mesh,
    bowShockMat: violetBow.mat,
    orbitPlaneEuler: violetEuler,
    orbitPlaneOffset: violetOffset,
    semiMajor: 118.0,
    semiMinor: 106.0,
    initialAngle: -2.95,
    keplerSpeed: 0.031,
    orbitTube: violetTube.mesh,
    orbitTubeMat: violetTube.mat,
    localOrbitRing: violetLocalRing.line,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angle: -2.95,
    absorbedTimer: 0,
    permanentlyAbsorbed: false,
    diskHeat: 0,
    diskExposure: 0,
    maxDiskExposure: 16.5,
    trailLine: violetTrail.line,
    trailPositions: violetTrail.positions,
    trailSeedX: 0,
    trailSeedY: 0,
    trailSeedZ: 0,
    proxy: violetProxy,
    cosmicMass: 145,
    baseCosmicMass: 145,
    singularityForm: 'none',
    singularityTier: 0,
    singularityAbsorbed: 0,
  });

  // ---------------------------------------------------------------------------
  // Dynamic Custom Planet Spawner (Left-Click Creation across 24 Rich Archetypes)
  // ---------------------------------------------------------------------------
  let customCounter = 0;
  const archetypes: RandomPlanetArchetype[] = [
    'volcanic',
    'oceanic',
    'ringed_ice',
    'terrestrial',
    'gas_amber',
    'emerald_moon',
    'violet_storm',
    'crystal_icy',
    'desert_dune',
    'obsidian_core',
    'cyber_aurora',
    'ruby_crystalline',
    'tidal_eyeball',
    'toxic_sulfur',
    'jade_archipelago',
    'bismuth_prism',
    'crimson_basalt',
    'golden_dune_ring',
    'arctic_glacier',
    'magenta_nebula_gas',
    'iron_core_world',
    'emerald_jungle',
    'amethyst_geode',
    'neon_storm_giant',
  ];

  const customBlackHoles: CustomBlackHoleSpec[] = [];
  let customBhCounter = 0;
  const cinematicBlackHoles: CinematicBlackHoleSpec[] = [];
  let cinematicBhCounter = 0;
  const dynamicBodyMap = new Map<string, DynamicBodySpec>();
  let catalogDirty = false;
  let catalogFlushTimer = 0;
  let statsDirty = false;
  let statsFlushTimer = 0;
  let fleetsDirty = false;
  let fleetsFlushTimer = 0;

  const markCatalogDirty = () => {
    catalogDirty = true;
  };

  const notifyCustomCatalog = () => {
    const activeCount = dynamicBodies.filter((b) => b.isCustom && !b.permanentlyAbsorbed).length;
    catalogDirty = false;
    catalogFlushTimer = 0;
    callbacks.onCustomCatalogChange?.({ ...customCatalog }, activeCount);
  };

  const notifyCustomBlackHoles = () => {
    callbacks.onCustomBlackHolesChange?.(customBlackHoles.map((bh) => ({ ...bh.settings })));
  };

  const notifyCinematicBlackHoles = () => {
    callbacks.onCinematicBlackHolesChange?.(
      cinematicBlackHoles.map((bh) => ({
        id: bh.id,
        label: bh.label,
        isPrimary: bh.isPrimary,
        config: { ...bh.config },
      })),
    );
  };

  function computeDiskViewProjection(
    tiltObj: THREE.Object3D,
    bhWorldPos: THREE.Vector3,
    outRight: THREE.Vector2,
    outUp: THREE.Vector2,
  ): number {
    _lensDiskUp.set(0, 1, 0).transformDirection(tiltObj.matrixWorld);
    _lensToCam.copy(camera.position).sub(bhWorldPos);
    if (_lensToCam.lengthSq() > 1e-6) {
      _lensToCam.normalize();
    } else {
      _lensToCam.set(0, 0, 1);
    }
    const tiltCos = _lensDiskUp.dot(_lensToCam);
    _lensCamRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _lensCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    let ux = _lensDiskUp.dot(_lensCamRight);
    let uy = _lensDiskUp.dot(_lensCamUp);
    const uLen = Math.hypot(ux, uy);
    if (uLen > 1e-4) {
      ux /= uLen;
      uy /= uLen;
    } else if (outUp.lengthSq() > 0.5) {
      const prevLen = outUp.length() || 1;
      ux = outUp.x / prevLen;
      uy = outUp.y / prevLen;
    } else {
      ux = 0;
      uy = 1;
    }
    outUp.set(ux, uy);
    outRight.set(uy, -ux);
    return tiltCos;
  }

  function refreshCustomBhCatalogInfo(bh: CustomBlackHoleSpec) {
    const s = bh.settings;
    const styleLabel = s.style === 'bh2' ? 'Hố Đen 2 · Quasar Đa hệ' : 'Hố Đen 1 · Kinh điển Đa hệ';
    customCatalog[bh.id] = {
      id: bh.id,
      title: s.label,
      category: styleLabel,
      summary:
        s.style === 'bh2'
          ? 'Hố đen Quasar lam-tím độc lập với tia phản lực cực tương đối tính, tương tác hấp dẫn đa vật thể và xoáy triều đĩa bồi tụ với các hố đen khác.'
          : 'Hố đen độc lập tạo thêm. Tương tác lực hấp dẫn đa vật thể và xoáy triều đĩa bồi tụ hai chiều với mọi hố đen khác trong hệ.',
      isCustom: true,
      isCustomBlackHole: true,
      metrics: [
        { label: 'Kiểu hình', value: s.style === 'bh2' ? 'HĐ2 Quasar' : 'HĐ1 Kinh điển' },
        { label: 'Kích thước chân trời', value: `${(bh.baseHorizonRadius * s.size).toFixed(2)} R₀` },
        { label: 'Lực hút riêng', value: `${s.gravityStrength.toFixed(2)}x` },
        { label: 'Số hạt đĩa', value: `${Math.round(s.diskParticleCount / 1000)}k hạt` },
      ],
    };
  }

  const _bh3TmpCol = new THREE.Color();
  const _bh3White = new THREE.Color('#ffffff');
  function refreshCinematicBhCatalogInfo(bh: CinematicBlackHoleSpec) {
    const c = bh.config;
    customCatalog[bh.id] = {
      id: bh.id,
      title: bh.label,
      category: bh.isPrimary ? 'Kỳ dị Tương đối tính Độc lập' : 'Bản sao Hố Đen Siêu thực',
      summary:
        'Hố đen siêu thực với chân trời sự kiện tối tuyệt đối, vòng photon sắc nét, cung sáng thấu kính hấp dẫn trên/dưới, đĩa bồi tụ trắng lam - vàng cam - đỏ nóng và vầng sao nền xanh navy.',
      isCustom: !bh.isPrimary,
      isCustomBlackHole: false,
      metrics: [
        {
          label: 'Trạng thái',
          value: !c.visible ? 'Đang ẩn' : c.interactionEnabled ? 'Đang hiện · Tương tác' : 'Đang hiện · Độc lập',
        },
        { label: 'Cỡ & Khối lượng', value: `${c.size.toFixed(2)}x · ${c.massRatio.toFixed(2)}M` },
        {
          label: 'Độ sáng & Thấu kính',
          value: `${c.diskBrightness.toFixed(1)} · ${c.lensingIntensity.toFixed(2)}`,
        },
        {
          label: 'Xoay đĩa & Nhiệt độ',
          value: `${c.diskRotationSpeed.toFixed(1)}x (${c.spinDirection >= 0 ? 'Thuận' : 'Nghịch'}) · ${Math.round(c.temperatureKelvin / 1000)}kK`,
        },
        {
          label: 'Mật độ bụi',
          value: `${c.dustDensity.toFixed(2)}x`,
        },
        {
          label: 'Tọa độ 3D',
          value: `(${c.posX.toFixed(0)}, ${c.posY.toFixed(0)}, ${c.posZ.toFixed(0)})`,
        },
      ],
    };
  }

  function applyCinematicBhConfig(spec: CinematicBlackHoleSpec) {
    const c = spec.config;
    const activeVisible = spec.isPrimary
      ? (config?.centralBlackHoleType ?? initialConfig.centralBlackHoleType ?? 'bh3') === 'bh3' && c.visible
      : c.visible;
    if (spec.isPrimary) {
      spec.pos.copy(bh1Pos);
    } else {
      spec.pos.set(c.posX, c.posY, c.posZ);
    }
    spec.rootGroup.position.copy(spec.pos);
    spec.rootGroup.scale.setScalar(THREE.MathUtils.clamp(c.size, 0.35, 5.0));
    spec.rootGroup.visible = activeVisible;

    spec.tiltGroup.rotation.set(
      THREE.MathUtils.degToRad(THREE.MathUtils.clamp(c.tiltAngle, -85, 85)),
      THREE.MathUtils.degToRad(c.yawAngle),
      THREE.MathUtils.degToRad(THREE.MathUtils.clamp(c.rollAngle, -85, 85)),
    );

    const spinSign = c.spinDirection >= 0 ? 1.0 : -1.0;
    const tempNorm = THREE.MathUtils.clamp((c.temperatureKelvin - 3500) / (45000 - 3500), 0, 1);
    const glowExt = THREE.MathUtils.clamp(c.diskGlowSize, 0.45, 3.5);
    const particleCount = THREE.MathUtils.clamp(Math.round(c.diskParticleCount), 10000, MAX_BH3_PARTICLES);

    spec.diskGeo.setDrawRange(0, particleCount);
    spec.starGeo.setDrawRange(0, 0);
    spec.starPoints.visible = false;
    spec.plasmaDisk.visible = c.showDisk ?? true;
    spec.diskPoints.visible = c.showDisk ?? true;
    spec.lensingQuad.visible = c.showLensing ?? true;
    spec.photonTorus.visible = c.showLensing ?? true;
    spec.dustPoints.visible = (c.showDustShroud ?? true) && c.dustDensity > 0.01;
    if (spec.jetsGroup) {
      spec.jetsGroup.visible = Boolean(c.showJets);
    }

    // Color channels
    const isCustomCore = c.blackHoleColor.toLowerCase() !== '#000000';
    spec.horizonMat.uniforms.uCoreColor.value.set(c.blackHoleColor);
    if (isCustomCore) {
      _bh3TmpCol.set(c.blackHoleColor).lerp(_bh3White, 0.44);
      spec.horizonMat.uniforms.uRimColor.value.copy(_bh3TmpCol);
      spec.occMat.color.set(c.blackHoleColor).multiplyScalar(0.32);
    } else {
      spec.horizonMat.uniforms.uRimColor.value.setHex(0xdbeafe);
      spec.occMat.color.setHex(0x000000);
    }
    spec.horizonMat.uniforms.uContrast.value = c.contrast;
    spec.horizonMat.uniforms.uLensingIntensity.value = c.lensingIntensity;

    spec.backdropMat.uniforms.uSpaceTint.value.set(c.spaceTintColor);
    if (c.diskGlowColor.toLowerCase() === '#ffffff') {
      spec.backdropMat.uniforms.uGlowTint.value.setHex(0x1e3a8a);
      spec.pointLight.color.setHex(0xffedd5);
    } else {
      spec.backdropMat.uniforms.uGlowTint.value.set(c.diskGlowColor);
      spec.pointLight.color.set(c.diskGlowColor);
    }
    spec.backdropMat.uniforms.uGlowIntensity.value = c.glowIntensity;
    spec.backdropMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.backdropMat.uniforms.uContrast.value = c.contrast;

    spec.lensingMat.uniforms.uSpinDir.value = spinSign;
    spec.lensingMat.uniforms.uSwirlIntensity.value = c.swirlIntensity;
    spec.lensingMat.uniforms.uLightBending.value = c.lightBending;
    spec.lensingMat.uniforms.uLensingIntensity.value = c.lensingIntensity;
    spec.lensingMat.uniforms.uGlowIntensity.value = c.glowIntensity;
    spec.lensingMat.uniforms.uDiskBrightness.value = c.diskBrightness;
    spec.lensingMat.uniforms.uGlowExtent.value = glowExt;
    spec.lensingMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.lensingMat.uniforms.uContrast.value = c.contrast;
    spec.lensingMat.uniforms.uTemperatureNorm.value = tempNorm;
    spec.lensingMat.uniforms.uDopplerStrength.value = c.dopplerBeaming ? 0.34 : 0.0;
    spec.lensingMat.uniforms.uLensingTint.value.set(c.lensingColor);
    spec.lensingMat.uniforms.uGlowTint.value.set(c.diskGlowColor);
    spec.lensingMat.uniforms.uDiskTint.value.set(c.diskColor);

    if (c.lensingColor.toLowerCase() === '#ffffff') {
      spec.photonMat.color.setHex(0xdbeafe);
    } else {
      _bh3TmpCol.set(c.lensingColor).lerp(_bh3White, 0.25);
      spec.photonMat.color.copy(_bh3TmpCol);
    }
    spec.photonMat.opacity = Math.min(0.9, 0.42 * Math.pow(Math.max(c.lensingIntensity, 0.1), 0.65));

    const rEff = spec.baseHorizonRadius * THREE.MathUtils.clamp(c.size, 0.35, 5.0);
    spec.pointLight.intensity = c.visible ? 120 * Math.max(c.diskBrightness, 0.1) * Math.max(c.glowIntensity, 0.1) : 0;
    spec.pointLight.distance = 155 * THREE.MathUtils.clamp(c.size, 0.35, 5.0) * Math.max(1.0, glowExt * 1.15);

    if (spec.jetSheathMat && spec.jetCoreMat && spec.jetSpineMat) {
      const jTint = c.diskGlowColor.toLowerCase() === '#ffffff' ? '#ffffff' : c.diskGlowColor;
      spec.jetSheathMat.uniforms.uJetTint.value.set(jTint);
      spec.jetCoreMat.uniforms.uJetTint.value.set(jTint);
      spec.jetSpineMat.uniforms.uJetTint.value.set(jTint);
      spec.jetSheathMat.uniforms.uBrightness.value = c.diskBrightness * Math.max(c.glowIntensity, 0.45);
      spec.jetCoreMat.uniforms.uBrightness.value = c.diskBrightness * Math.max(c.glowIntensity, 0.45);
      spec.jetSpineMat.uniforms.uBrightness.value = c.diskBrightness * Math.max(c.glowIntensity, 0.45);
      spec.jetSheathMat.uniforms.uSpinDir.value = spinSign;
      spec.jetCoreMat.uniforms.uSpinDir.value = spinSign;
      spec.jetSpineMat.uniforms.uSpinDir.value = spinSign;
    }

    spec.plasmaMat.uniforms.uBrightness.value = c.diskBrightness;
    spec.plasmaMat.uniforms.uDiskIntensity.value = c.diskIntensity;
    spec.plasmaMat.uniforms.uGlowExtent.value = glowExt;
    spec.plasmaMat.uniforms.uSwirlIntensity.value = c.swirlIntensity;
    spec.plasmaMat.uniforms.uSpinDir.value = spinSign;
    spec.plasmaMat.uniforms.uDopplerStrength.value = c.dopplerBeaming ? 0.34 : 0.0;
    spec.plasmaMat.uniforms.uHorizonRadius.value = rEff;
    spec.plasmaMat.uniforms.uTemperatureNorm.value = tempNorm;
    spec.plasmaMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.plasmaMat.uniforms.uContrast.value = c.contrast;
    spec.plasmaMat.uniforms.uDiskTint.value.set(c.diskColor);
    spec.plasmaMat.uniforms.uGlowTint.value.set(c.diskGlowColor);

    spec.diskMat.uniforms.uBrightness.value = c.diskBrightness;
    spec.diskMat.uniforms.uDiskIntensity.value = c.diskIntensity;
    spec.diskMat.uniforms.uGlowExtent.value = glowExt;
    spec.diskMat.uniforms.uSwirlIntensity.value = c.swirlIntensity;
    spec.diskMat.uniforms.uSpinDir.value = spinSign;
    spec.diskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(110000 / particleCount, 0.32),
      0.62,
      1.48,
    );
    spec.diskMat.uniforms.uDopplerStrength.value = c.dopplerBeaming ? 0.34 : 0.0;
    spec.diskMat.uniforms.uHorizonRadius.value = rEff;
    spec.diskMat.uniforms.uTemperatureNorm.value = tempNorm;
    spec.diskMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.diskMat.uniforms.uContrast.value = c.contrast;
    spec.diskMat.uniforms.uDiskTint.value.set(c.diskParticleColor);

    spec.dustMat.uniforms.uHorizonRadius.value = rEff;
    spec.dustMat.uniforms.uGlowExtent.value = glowExt;
    spec.dustMat.uniforms.uDustDensity.value = c.dustDensity;
    spec.dustMat.uniforms.uSwirlIntensity.value = c.swirlIntensity;
    spec.dustMat.uniforms.uSpinDir.value = spinSign;
    spec.dustMat.uniforms.uBrightness.value = c.diskBrightness;
    spec.dustMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.dustMat.uniforms.uDustTint.value.set(c.diskParticleColor);

    spec.starMat.uniforms.uLightBending.value = c.lightBending;
    spec.starMat.uniforms.uContrast.value = c.contrast;
    spec.starMat.uniforms.uBlurSoftness.value = c.blurSoftness;
    spec.starMat.uniforms.uHorizonRadius.value = rEff;

    refreshCinematicBhCatalogInfo(spec);
  }

  function disposeCinematicBlackHoleSpec(spec: CinematicBlackHoleSpec) {
    scene.remove(spec.rootGroup);
    const pIdx = clickableProxies.indexOf(spec.proxy);
    if (pIdx >= 0) clickableProxies.splice(pIdx, 1);
    spec.geometries.forEach((g) => g.dispose());
    spec.materials.forEach((m) => m.dispose());
    delete customCatalog[spec.id];
  }

  function createCinematicBlackHoleInstance(
    id: string,
    label: string,
    isPrimary: boolean,
    cfgInput: BlackHole3Config,
  ): CinematicBlackHoleSpec {
    const cGeos: THREE.BufferGeometry[] = [];
    const cMats: THREE.Material[] = [];

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const baseHorR = horizonRadius;

    // 1. Local Softly Feathered Cosmic Navy Backdrop
    const bgGeo = new THREE.PlaneGeometry(92, 92);
    const bgMat = createCinematicSpaceBackdropMaterial();
    const bgQuad = new THREE.Mesh(bgGeo, bgMat);
    bgQuad.renderOrder = 0;
    rootGroup.add(bgQuad);
    cGeos.push(bgGeo);
    cMats.push(bgMat);

    // 2. Pitch-Black Event Horizon + Inner Core Safeguard
    const horGeo = new THREE.SphereGeometry(baseHorR, 64, 64);
    const horMat = createCinematicEventHorizonMaterial();
    const horMesh = new THREE.Mesh(horGeo, horMat);
    horMesh.renderOrder = 1;
    rootGroup.add(horMesh);
    cGeos.push(horGeo);
    cMats.push(horMat);

    const occGeo = new THREE.SphereGeometry(1.94, 48, 48);
    const occMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const occMesh = new THREE.Mesh(occGeo, occMat);
    occMesh.renderOrder = 7;
    rootGroup.add(occMesh);
    cGeos.push(occGeo);
    cMats.push(occMat);

    // 3. Analytic 3D Relativistic Lensing Arch Billboard (disk-space coords [-24, 24])
    const lensGeo = new THREE.PlaneGeometry(48, 48);
    const lensMat = createCinematicLensingArchMaterial();
    const lensQuad = new THREE.Mesh(lensGeo, lensMat);
    lensQuad.renderOrder = 2;
    rootGroup.add(lensQuad);
    cGeos.push(lensGeo);
    cMats.push(lensMat);

    // 4. Crisp Einstein Photon Torus Ring
    const phGeo = new THREE.TorusGeometry(2.23, 0.048, 16, 120);
    const phMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const phMesh = new THREE.Mesh(phGeo, phMat);
    phMesh.renderOrder = 3;
    rootGroup.add(phMesh);
    cGeos.push(phGeo);
    cMats.push(phMat);

    // 5. Local Illumination Point Light
    const ptLight = new THREE.PointLight(0xffedd5, 120, 155, 1.25);
    ptLight.position.set(0, 0.25, 0);
    rootGroup.add(ptLight);

    // 6. Tilted Accretion Disk Group (Plasma Mesh + 200k Particles + Dust Shroud)
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.order = 'YXZ';
    rootGroup.add(tiltGroup);

    const pGeo = buildFlaredPlasmaDiskGeometry(2.20, 35.0);
    const pMat = createCinematicPlasmaDiskMaterial();
    const pDisk = new THREE.Mesh(pGeo, pMat);
    pDisk.renderOrder = 4;
    tiltGroup.add(pDisk);
    cGeos.push(pGeo);
    cMats.push(pMat);

    const seedBase = isPrimary ? 5003 : 5003 + cinematicBhCounter * 131;
    const rand3 = createSeededRandom(seedBase);
    const partN = MAX_BH3_PARTICLES;
    const dummy3 = new Float32Array(partN * 3);
    const rad3 = new Float32Array(partN);
    const ang3 = new Float32Array(partN);
    const spd3 = new Float32Array(partN);
    const hgt3 = new Float32Array(partN);
    const siz3 = new Float32Array(partN);
    const phs3 = new Float32Array(partN);
    const col3 = new Float32Array(partN * 3);

    const c3IceWhite = new THREE.Color('#eef6ff');
    const c3Champagne = new THREE.Color('#ffe2ad');
    const c3Orange = new THREE.Color('#ff6a18');
    const c3Crimson = new THREE.Color('#8c1205');
    const c3DarkRed = new THREE.Color('#2d0300');

    for (let i = 0; i < partN; i++) {
      const u = rand3();
      const r = 2.26 + Math.pow(u, 1.48) * 23.4;
      const a = rand3() * Math.PI * 2;
      const sp = (1.72 / Math.pow(r, 1.14)) * (0.9 + rand3() * 0.2);
      const vSpread = (rand3() + rand3() + rand3()) / 3 - 0.5;
      const eqPuff = Math.exp(-Math.pow((r - 4.3) / 9.4, 2.0));
      const outerTaper = THREE.MathUtils.lerp(1.0, 0.28, THREE.MathUtils.smoothstep(r, 7.2, 25.0));
      const innerPinch = THREE.MathUtils.smoothstep(r, 2.20, 3.0);
      const diskThick = (0.24 + (0.48 + 0.78 * eqPuff) * innerPinch) * outerTaper * (0.68 + rand3() * 0.64);
      const h = vSpread * diskThick * 2.0;

      const tN = THREE.MathUtils.clamp((r - 2.26) / 22.4, 0, 1);
      if (tN < 0.11) tempColor.lerpColors(c3IceWhite, c3Champagne, tN / 0.11);
      else if (tN < 0.32) tempColor.lerpColors(c3Champagne, c3Orange, (tN - 0.11) / 0.21);
      else if (tN < 0.68) tempColor.lerpColors(c3Orange, c3Crimson, (tN - 0.32) / 0.36);
      else tempColor.lerpColors(c3Crimson, c3DarkRed, (tN - 0.68) / 0.32);

      const lum = 0.74 + rand3() * 0.54;
      col3[i * 3] = tempColor.r * lum;
      col3[i * 3 + 1] = tempColor.g * lum;
      col3[i * 3 + 2] = tempColor.b * lum;

      rad3[i] = r;
      ang3[i] = a;
      spd3[i] = sp;
      hgt3[i] = h;
      siz3[i] = (0.46 + rand3() * 0.90) * (tN < 0.14 ? 1.25 : 1.0);
      phs3[i] = rand3() * Math.PI * 2;

      dummy3[i * 3] = Math.cos(a) * r;
      dummy3[i * 3 + 1] = h;
      dummy3[i * 3 + 2] = Math.sin(a) * r;
    }

    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dummy3, 3));
    dGeo.setAttribute('aRadius', new THREE.BufferAttribute(rad3, 1));
    dGeo.setAttribute('aAngle', new THREE.BufferAttribute(ang3, 1));
    dGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(spd3, 1));
    dGeo.setAttribute('aHeightOffset', new THREE.BufferAttribute(hgt3, 1));
    dGeo.setAttribute('aSize', new THREE.BufferAttribute(siz3, 1));
    dGeo.setAttribute('aPhase', new THREE.BufferAttribute(phs3, 1));
    dGeo.setAttribute('aColor', new THREE.BufferAttribute(col3, 3));

    const dMat = createCinematicAccretionDiskMaterial(softSprite, pixelRatio);
    const dPoints = new THREE.Points(dGeo, dMat);
    dPoints.frustumCulled = false;
    dPoints.renderOrder = 5;
    tiltGroup.add(dPoints);
    cGeos.push(dGeo);
    cMats.push(dMat);

    // 7. Cosmic Dust Shroud
    const dustCount = 16000;
    const rand3Dust = createSeededRandom(seedBase + 41);
    const dustDummy = new Float32Array(dustCount * 3);
    const dustRad = new Float32Array(dustCount);
    const dustAng = new Float32Array(dustCount);
    const dustSpd = new Float32Array(dustCount);
    const dustH = new Float32Array(dustCount);
    const dustSize = new Float32Array(dustCount);
    const dustPhase = new Float32Array(dustCount);
    const dustAlpha = new Float32Array(dustCount);
    const dustCol = new Float32Array(dustCount * 3);

    const cDustAmber = new THREE.Color('#ffb86c');
    const cDustRust = new THREE.Color('#9a2b10');
    const cDustBlue = new THREE.Color('#3b5998');

    for (let i = 0; i < dustCount; i++) {
      const r = 2.6 + Math.pow(rand3Dust(), 1.32) * 25.5;
      const a = rand3Dust() * Math.PI * 2;
      const sp = (0.94 / Math.pow(r, 1.05)) * (0.85 + rand3Dust() * 0.35);
      const h = ((rand3Dust() + rand3Dust()) * 0.5 - 0.5) * (1.1 + r * 0.13);
      const tN = THREE.MathUtils.clamp((r - 2.6) / 25.5, 0, 1);
      if (tN < 0.45) tempColor.lerpColors(cDustAmber, cDustRust, tN / 0.45);
      else tempColor.lerpColors(cDustRust, cDustBlue, (tN - 0.45) / 0.55);

      dustRad[i] = r;
      dustAng[i] = a;
      dustSpd[i] = sp;
      dustH[i] = h;
      dustSize[i] = 1.5 + rand3Dust() * 2.6;
      dustPhase[i] = rand3Dust() * Math.PI * 2;
      dustAlpha[i] = 0.20 + rand3Dust() * 0.32;
      dustCol[i * 3] = tempColor.r;
      dustCol[i * 3 + 1] = tempColor.g;
      dustCol[i * 3 + 2] = tempColor.b;
      dustDummy[i * 3] = Math.cos(a) * r;
      dustDummy[i * 3 + 1] = h;
      dustDummy[i * 3 + 2] = Math.sin(a) * r;
    }

    const dstGeo = new THREE.BufferGeometry();
    dstGeo.setAttribute('position', new THREE.BufferAttribute(dustDummy, 3));
    dstGeo.setAttribute('aRadius', new THREE.BufferAttribute(dustRad, 1));
    dstGeo.setAttribute('aAngle', new THREE.BufferAttribute(dustAng, 1));
    dstGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(dustSpd, 1));
    dstGeo.setAttribute('aHeight', new THREE.BufferAttribute(dustH, 1));
    dstGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
    dstGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));
    dstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1));
    dstGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));

    const dstMat = createCinematicDustShroudMaterial(softSprite, pixelRatio);
    const dstPoints = new THREE.Points(dstGeo, dstMat);
    dstPoints.frustumCulled = false;
    dstPoints.renderOrder = 4;
    tiltGroup.add(dstPoints);
    cGeos.push(dstGeo);
    cMats.push(dstMat);

    // 8. Local Pinpoint Micro-Stars & Gravitationally Bent Curved Star Streaks
    const rand3Stars = createSeededRandom(seedBase + 97);
    const sPos = new Float32Array(MAX_BH3_STARS * 3);
    const sCol = new Float32Array(MAX_BH3_STARS * 3);
    const sSiz = new Float32Array(MAX_BH3_STARS);
    const sPhs = new Float32Array(MAX_BH3_STARS);
    const sStr = new Float32Array(MAX_BH3_STARS);

    const stWhite = new THREE.Color('#ffffff');
    const stIceBlue = new THREE.Color('#bae6fd');
    const stIvory = new THREE.Color('#fef3c7');
    const stWarmAmber = new THREE.Color('#fdba74');

    for (let i = 0; i < MAX_BH3_STARS; i++) {
      const theta = rand3Stars() * Math.PI * 2;
      const cosPhi = rand3Stars() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const radS = 7.2 + Math.pow(rand3Stars(), 0.72) * 38.5;

      sPos[i * 3] = Math.cos(theta) * sinPhi * radS;
      sPos[i * 3 + 1] = cosPhi * radS;
      sPos[i * 3 + 2] = Math.sin(theta) * sinPhi * radS;

      const pick = rand3Stars();
      if (pick < 0.48) tempColor.copy(stWhite);
      else if (pick < 0.76) tempColor.copy(stIceBlue);
      else if (pick < 0.92) tempColor.copy(stIvory);
      else tempColor.copy(stWarmAmber);

      const lum = 0.45 + Math.pow(rand3Stars(), 1.6) * 0.85;
      sCol[i * 3] = tempColor.r * lum;
      sCol[i * 3 + 1] = tempColor.g * lum;
      sCol[i * 3 + 2] = tempColor.b * lum;
      sSiz[i] = 0.36 + Math.pow(rand3Stars(), 2.2) * 1.15;
      sPhs[i] = rand3Stars() * Math.PI * 2;
      sStr[i] = radS < 18.0 && rand3Stars() < 0.22 ? 0.42 + rand3Stars() * 0.88 : 0.0;
    }

    const stGeo = new THREE.BufferGeometry();
    stGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    stGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    stGeo.setAttribute('aSize', new THREE.BufferAttribute(sSiz, 1));
    stGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhs, 1));
    stGeo.setAttribute('aStretch', new THREE.BufferAttribute(sStr, 1));

    const stMat = createCinematicStarHaloMaterial(crispSprite, pixelRatio);
    const stPoints = new THREE.Points(stGeo, stMat);
    stPoints.frustumCulled = false;
    stPoints.renderOrder = 1;
    rootGroup.add(stPoints);
    cGeos.push(stGeo);
    cMats.push(stMat);

    // 8b. Bipolar Relativistic Polar Jets (toggled via showJets / "Tia cực")
    const cJetsGroup = new THREE.Group();
    tiltGroup.add(cJetsGroup);
    const cJetOutGeo = buildParabolicJetGeometry(26.5, 0.24, 2.5, 40, 22, 1.84);
    const cJetInGeo = buildParabolicJetGeometry(24.5, 0.13, 1.14, 32, 20, 1.86);
    const cJetSpGeo = buildParabolicJetGeometry(22.0, 0.08, 0.42, 24, 18, 1.9);
    const cJetSheathMat = createQuasarPolarJetMaterial(0xffe7c2, 0xff7b1c);
    const cJetCoreMat = createQuasarPolarJetMaterial(0xfff7e6, 0xfbbf24);
    const cJetSpineMat = createQuasarPolarJetMaterial(0xffffff, 0xfde68a);
    const cNorthJetOut = new THREE.Mesh(cJetOutGeo, cJetSheathMat);
    const cNorthJetIn = new THREE.Mesh(cJetInGeo, cJetCoreMat);
    const cNorthJetSp = new THREE.Mesh(cJetSpGeo, cJetSpineMat);
    cNorthJetOut.renderOrder = 6;
    cNorthJetIn.renderOrder = 6;
    cNorthJetSp.renderOrder = 6;
    cJetsGroup.add(cNorthJetOut, cNorthJetIn, cNorthJetSp);
    const cSouthJetGroup = new THREE.Group();
    cSouthJetGroup.rotation.x = Math.PI;
    const cSouthJetOut = new THREE.Mesh(cJetOutGeo, cJetSheathMat);
    const cSouthJetIn = new THREE.Mesh(cJetInGeo, cJetCoreMat);
    const cSouthJetSp = new THREE.Mesh(cJetSpGeo, cJetSpineMat);
    cSouthJetOut.renderOrder = 6;
    cSouthJetIn.renderOrder = 6;
    cSouthJetSp.renderOrder = 6;
    cSouthJetGroup.add(cSouthJetOut, cSouthJetIn, cSouthJetSp);
    cJetsGroup.add(cSouthJetGroup);
    cJetsGroup.visible = Boolean(cfgInput.showJets);
    cGeos.push(cJetOutGeo, cJetInGeo, cJetSpGeo);
    cMats.push(cJetSheathMat, cJetCoreMat, cJetSpineMat);

    // 9. Raycast Selection Proxy
    const pGeo2 = new THREE.SphereGeometry(2.55, 16, 16);
    const pMesh2 = new THREE.Mesh(pGeo2, proxyMat);
    pMesh2.layers.set(1);
    pMesh2.userData.inspectId = id;
    rootGroup.add(pMesh2);
    clickableProxies.push(pMesh2);
    cGeos.push(pGeo2);

    const spec: CinematicBlackHoleSpec = {
      id,
      label,
      isPrimary,
      config: { ...cfgInput },
      pos: new THREE.Vector3(cfgInput.posX, cfgInput.posY, cfgInput.posZ),
      baseHorizonRadius: baseHorR,
      simElapsed: 0,
      diskSimElapsed: 0,
      rootGroup,
      tiltGroup,
      backdropQuad: bgQuad,
      backdropMat: bgMat,
      horizonMesh: horMesh,
      horizonMat: horMat,
      occMat,
      lensingQuad: lensQuad,
      lensingMat: lensMat,
      photonTorus: phMesh,
      photonMat: phMat,
      pointLight: ptLight,
      plasmaDisk: pDisk,
      plasmaMat: pMat,
      diskGeo: dGeo,
      diskPoints: dPoints,
      diskMat: dMat,
      dustGeo: dstGeo,
      dustPoints: dstPoints,
      dustMat: dstMat,
      starGeo: stGeo,
      starPoints: stPoints,
      starMat: stMat,
      jetsGroup: cJetsGroup,
      jetSheathMat: cJetSheathMat,
      jetCoreMat: cJetCoreMat,
      jetSpineMat: cJetSpineMat,
      proxy: pMesh2,
      geometries: cGeos,
      materials: cMats,
    };

    applyCinematicBhConfig(spec);
    return spec;
  }

  function ensurePrimaryCinematicBlackHole() {
    if (cinematicBlackHoles.some((b) => b.isPrimary)) return;
    const primary = createCinematicBlackHoleInstance(
      'blackhole3',
      'Hố Đen 3 (Siêu thực)',
      true,
      config.bh3 ?? DEFAULT_BH3_CONFIG,
    );
    cinematicBlackHoles.unshift(primary);
    notifyCustomCatalog();
    notifyCinematicBlackHoles();
  }

  const updateCinematicBlackHole = (id: string, patch: Partial<BlackHole3Config>) => {
    const spec = cinematicBlackHoles.find((b) => b.id === id);
    if (!spec) return;
    spec.config = { ...spec.config, ...patch };
    if (spec.isPrimary) {
      config.bh3 = { ...spec.config };
    }
    if (!spec.config.visible && followBodyId === spec.id) {
      stopFollowing();
    }
    applyCinematicBhConfig(spec);
    notifyCustomCatalog();
    notifyCinematicBlackHoles();
  };

  const duplicateCinematicBlackHole = (sourceId = 'blackhole3'): string | null => {
    const src =
      cinematicBlackHoles.find((b) => b.id === sourceId) ??
      cinematicBlackHoles.find((b) => b.isPrimary) ??
      cinematicBlackHoles[0];
    if (!src) return null;

    if (cinematicBlackHoles.length >= MAX_CINEMATIC_BHS) {
      const oldestCloneIdx = cinematicBlackHoles.findIndex((b) => !b.isPrimary);
      if (oldestCloneIdx >= 0) {
        const victim = cinematicBlackHoles[oldestCloneIdx];
        if (followBodyId === victim.id) stopFollowing();
        cinematicBlackHoles.splice(oldestCloneIdx, 1);
        disposeCinematicBlackHoleSpec(victim);
      } else {
        return null;
      }
    }

    cinematicBhCounter += 1;
    const newId = `bh3_copy_${cinematicBhCounter}`;
    const newLabel = `Hố Đen 3 · Bản sao #${cinematicBhCounter}`;
    const angle = (cinematicBhCounter * 1.15) % (Math.PI * 2);
    const offsetR = Math.max(18 * src.config.size, 22);
    const cloneCfg: BlackHole3Config = {
      ...src.config,
      visible: true,
      posX: Number((src.config.posX + Math.cos(angle) * offsetR).toFixed(1)),
      posY: Number((src.config.posY + (cinematicBhCounter % 2 === 0 ? 4 : -4)).toFixed(1)),
      posZ: Number((src.config.posZ + Math.sin(angle) * offsetR).toFixed(1)),
    };
    const clone = createCinematicBlackHoleInstance(newId, newLabel, false, cloneCfg);
    cinematicBlackHoles.push(clone);
    notifyCustomCatalog();
    notifyCinematicBlackHoles();
    triggerShockwave(clone.pos, 0x93c5fd, 7.5, 0.9);
    callbacks.onSelectTarget(newId);
    return newId;
  };

  const removeCinematicBlackHole = (id: string) => {
    const idx = cinematicBlackHoles.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const spec = cinematicBlackHoles[idx];
    if (spec.isPrimary) {
      updateCinematicBlackHole(spec.id, { visible: false });
      return;
    }
    if (followBodyId === spec.id) stopFollowing();
    cinematicBlackHoles.splice(idx, 1);
    disposeCinematicBlackHoleSpec(spec);
    callbacks.onSelectTarget(null);
    notifyCustomCatalog();
    notifyCinematicBlackHoles();
  };

  const resetCinematicBlackHoles = () => {
    for (let i = cinematicBlackHoles.length - 1; i >= 0; i--) {
      const b = cinematicBlackHoles[i];
      if (!b.isPrimary) {
        if (followBodyId === b.id) stopFollowing();
        cinematicBlackHoles.splice(i, 1);
        disposeCinematicBlackHoleSpec(b);
      }
    }
    const primary = cinematicBlackHoles.find((b) => b.isPrimary);
    if (primary) {
      primary.config = { ...DEFAULT_BH3_CONFIG };
      config.bh3 = { ...DEFAULT_BH3_CONFIG };
      applyCinematicBhConfig(primary);
    } else {
      ensurePrimaryCinematicBlackHole();
    }
    notifyCustomCatalog();
    notifyCinematicBlackHoles();
  };

  let absorbedTotal = 0;
  let collisionTotal = 0;
  let mergedTotal = 0;
  let playerKillsTotal = 0;
  let playerPlanetsDestroyedTotal = 0;
  let playerXp = 0;
  let playerCruiserLevel = 1;
  let playerFortressLevel = 1;
  const CRUISER_XP_THRESHOLDS = [0, 4, 10, 18, 28, 40, 55, 72, 92, 115];
  const getCruiserXpThreshold = (lv: number) =>
    lv <= 10 ? CRUISER_XP_THRESHOLDS[Math.max(0, lv - 1)] : 115 + (lv - 10) * 28;
  const getFortressXpThreshold = (lv: number) => Math.round(3.5 * lv * (lv - 1) * 0.5);
  const getActivePlayerLevel = () =>
    config.pilotShipClass === 'fortress' ? playerFortressLevel : playerCruiserLevel;
  const getActivePlayerMaxLevel = () => 35;
  const getPlayerMaxHpForClass = (cls: PilotShipClass, lv: number) => {
    const cLv = cls === 'fortress' ? Math.min(lv, 20) : Math.min(lv, 10);
    return cls === 'fortress' ? 6500 + (cLv - 1) * 1100 : 2200 + (cLv - 1) * 480;
  };
  const getPlayerMaxHp = () =>
    config.pilotShipClass === 'fortress'
      ? getPlayerMaxHpForClass('fortress', playerFortressLevel)
      : getPlayerMaxHpForClass('cruiser', playerCruiserLevel);
  let playerHp = 2200;
  const activeFleets: SpaceFleet[] = [];

  let shipUpgradeNoticeCounter = 0;
  let prevCruiserVisualTier = 0;
  let prevCruiserOverlordRank = 0;
  let prevFortressVisualTier = 0;
  let prevFortressOverlordRank = 0;

  function syncPlayerShipEvolutionMeshes(triggerAssembly = false) {
    const cInfo = getVisualTierForLevel(playerCruiserLevel);
    const fInfo = getVisualTierForLevel(playerFortressLevel);

    for (let i = 0; i < cruiserTierGroups.length; i++) {
      cruiserTierGroups[i].visible = cInfo.tierIndex >= i + 1;
    }
    for (let i = 0; i < cruiserOverlordExtras.length; i++) {
      cruiserOverlordExtras[i].visible = cInfo.overlordExtraRank >= i + 1;
    }

    for (let i = 0; i < fortressTierGroups.length; i++) {
      fortressTierGroups[i].visible = fInfo.tierIndex >= i + 1;
    }
    for (let i = 0; i < fortressOverlordExtras.length; i++) {
      fortressOverlordExtras[i].visible = fInfo.overlordExtraRank >= i + 1;
    }

    if (triggerAssembly) {
      if (config.pilotShipClass === 'cruiser') {
        const tierUp = cInfo.tierIndex > prevCruiserVisualTier;
        const rankUp = cInfo.overlordExtraRank > prevCruiserOverlordRank;
        if (tierUp || rankUp) {
          const targetGroup = tierUp
            ? cruiserTierGroups[cInfo.tierIndex - 1]
            : cruiserOverlordExtras[cInfo.overlordExtraRank - 1];
          if (targetGroup && config.pilotMode) {
            playerTierAnimator.triggerGroupAssembly(targetGroup, playerCruiserGroup, 0.95);
          }
          if (config.pilotMode) {
            shipUpgradeNoticeCounter += 1;
            callbacks.onShipUpgradeNotice?.({
              id: shipUpgradeNoticeCounter,
              shipLabel: 'Tuần Dương Hạm',
              level: playerCruiserLevel,
              tierName: cInfo.fullName,
              roman: cInfo.meta.roman,
            });
          }
        }
      } else {
        const tierUp = fInfo.tierIndex > prevFortressVisualTier;
        const rankUp = fInfo.overlordExtraRank > prevFortressOverlordRank;
        if (tierUp || rankUp) {
          const targetGroup = tierUp
            ? fortressTierGroups[fInfo.tierIndex - 1]
            : fortressOverlordExtras[fInfo.overlordExtraRank - 1];
          if (targetGroup && config.pilotMode) {
            playerTierAnimator.triggerGroupAssembly(targetGroup, playerFortressGroup, 0.95);
          }
          if (config.pilotMode) {
            shipUpgradeNoticeCounter += 1;
            callbacks.onShipUpgradeNotice?.({
              id: shipUpgradeNoticeCounter,
              shipLabel: 'Pháo Đài Vũ Trụ',
              level: playerFortressLevel,
              tierName: fInfo.fullName,
              roman: fInfo.meta.roman,
            });
          }
        }
      }
    }

    prevCruiserVisualTier = cInfo.tierIndex;
    prevCruiserOverlordRank = cInfo.overlordExtraRank;
    prevFortressVisualTier = fInfo.tierIndex;
    prevFortressOverlordRank = fInfo.overlordExtraRank;
  }

  function syncFortressEscortsForLevel(spawnImmediate = false) {
    const targetCount = getFortressEscortCount(playerFortressLevel);
    const escortMaxHp = 380 + Math.min(20, playerFortressLevel) * 75;
    while (playerEscorts.length < targetCount) {
      const idx = playerEscorts.length;
      const spec = ESCORT_CLASS_ROTATION[idx % ESCORT_CLASS_ROTATION.length];
      const eMesh = buildFleetShipMesh(spec.cls, spec.sc, false, playerEscortBundle);
      eMesh.visible = false;
      scene.add(eMesh);
      const loc = new THREE.Vector3();
      computeEscortLocalOffset(idx, targetCount, playerFortressLevel, loc);
      const worldPos = loc.clone().applyQuaternion(playerShipGroup.quaternion).add(playerPos);
      playerEscorts.push({
        mesh: eMesh,
        pos: worldPos,
        vel: new THREE.Vector3(),
        localOffset: loc,
        fireCooldown: (idx % 5) * 0.14,
        phase: idx * 0.72,
        hp: escortMaxHp,
        maxHp: escortMaxHp,
        alive: true,
        respawnTimer: 0,
        radius: spec.sc * 1.45,
      });
    }
    for (let i = 0; i < targetCount; i++) {
      const esc = playerEscorts[i];
      computeEscortLocalOffset(i, targetCount, playerFortressLevel, esc.localOffset);
      if (esc.maxHp !== escortMaxHp) {
        const ratio = esc.maxHp > 0 ? esc.hp / esc.maxHp : 1;
        esc.maxHp = escortMaxHp;
        esc.hp = Math.max(1, Math.round(escortMaxHp * ratio));
      }
      if (spawnImmediate) {
        esc.alive = true;
        esc.hp = escortMaxHp;
        esc.respawnTimer = 0;
        esc.pos.copy(esc.localOffset).applyQuaternion(playerShipGroup.quaternion).add(playerPos);
        esc.mesh.position.copy(esc.pos);
      }
    }
  }

  const SHIP_CLASS_VI_LABELS: Record<ShipClass, string> = {
    interceptor: 'Tiêm kích',
    frigate: 'Khinh hạm',
    cruiser: 'Tuần dương',
    carrier: 'Mẫu hạm',
    saucer: 'Đĩa bay',
    corvette: 'Hộ tống',
    destroyer: 'Khu trục',
    dreadnought: 'Thiết giáp hạm',
    stealth_wing: 'Tàng hình',
    ring_ark: 'Hạm Vòng Ark',
  };

  const FLEET_WEAPON_LABELS: Record<PilotWeaponMode, string> = {
    plasma_cannon: 'Plasma',
    missile_salvo: 'Tên lửa',
    ion_beam: 'Tia Ion',
    nova_bomb: 'Bom Nova',
    black_hole_orb: 'Hố Đen Mini',
  };

  function emitFleetsSummary(immediate = true) {
    if (!immediate) {
      fleetsDirty = true;
      return;
    }
    fleetsDirty = false;
    fleetsFlushTimer = 0;
    const summaries: FleetSummaryItem[] = activeFleets.map((fl) => {
      const tgt = fl.targetBodyId ? dynamicBodyMap.get(fl.targetBodyId) : null;
      const homeBody = dynamicBodyMap.get(fl.homeBodyId) ?? null;
      const homeBodyAlive = Boolean(
        homeBody && homeBody.group.visible && !homeBody.permanentlyAbsorbed && homeBody.absorbedTimer <= 0,
      );
      const baseClass = SHIP_CLASS_VI_LABELS[fl.shipClass] ?? fl.shipClass;
      const modeTag = FLEET_WEAPON_LABELS[fl.currentAttackMode];
      const antiGravTag = fl.civLevel >= 6 ? ' · Kháng hấp dẫn' : '';
      return {
        id: fl.id,
        factionName: fl.factionName,
        colorCss: `#${fl.colorHex.toString(16).padStart(6, '0')}`,
        shipCount: fl.ships.length,
        shipClassLabel:
          fl.upgradeTier > 0
            ? `Cấp ${fl.civLevel} · ${baseClass} · Bậc ${fl.upgradeTier} · ${modeTag}${antiGravTag}`
            : `Cấp ${fl.civLevel} · ${baseClass} · ${modeTag}${antiGravTag}`,
        targetLabel:
          tgt && tgt.group.visible && !tgt.permanentlyAbsorbed ? tgt.label : 'Tuần tra không gian',
        civLevel: fl.civLevel,
        homeBodyId: fl.homeBodyId,
        homeBodyLabel: homeBody ? homeBody.label : 'Hành tinh đã hủy diệt',
        homeBodyAlive,
        combatKills: fl.combatKills,
        allyLabel: fl.allyFactionName,
      };
    });
    callbacks.onFleetsChange?.(summaries);
  }

  function emitStats(immediate = true) {
    if (!immediate) {
      statsDirty = true;
      return;
    }
    statsDirty = false;
    statsFlushTimer = 0;
    let captured = 0;
    let civCount = 0;
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (!b.group.visible) continue;
      if (b.hostStarId !== null) captured += 1;
      if (b.civilization && !b.permanentlyAbsorbed) civCount += 1;
    }
    let escortsAlive = 0;
    const escortsMax =
      config.pilotShipClass === 'fortress' ? getFortressEscortCount(playerFortressLevel) : 0;
    if (escortsMax > 0) {
      for (let i = 0; i < escortsMax && i < playerEscorts.length; i++) {
        if (playerEscorts[i].alive) escortsAlive += 1;
      }
    }
    const activeTierInfo = getVisualTierForLevel(getActivePlayerLevel());
    callbacks.onPhysicsStats?.(
      absorbedTotal,
      collisionTotal,
      mergedTotal,
      captured,
      binaryMerged,
      civCount,
      activeFleets.length,
      playerKillsTotal,
      playerPlanetsDestroyedTotal,
      Math.round(playerHp),
      getPlayerMaxHp(),
      getActivePlayerLevel(),
      getActivePlayerMaxLevel(),
      escortsAlive,
      escortsMax,
      activeTierInfo.fullName,
      activeTierInfo.meta.roman,
    );
  }

  type ConcreteEvolutionBranch = Exclude<EvolutionBranch, 'auto'>;

  function resolveEvolutionBranch(body: DynamicBodySpec): ConcreteEvolutionBranch {
    if (body.preferredBranch && body.preferredBranch !== 'auto') {
      return body.preferredBranch;
    }
    const tag = body.archetypeTag;
    if (tag === 'cyber_aurora' || tag === 'neon_storm_giant') {
      return 'pulsar_forge';
    }
    if (tag === 'emerald_jungle' || tag === 'jade_archipelago') {
      return 'bio_gaia';
    }
    if (tag === 'bismuth_prism' || tag === 'amethyst_geode') {
      return 'prism_matrix';
    }
    if (tag === 'crimson_basalt' || tag === 'ruby_crystalline') {
      return 'crimson_titan';
    }
    if (
      tag === 'oceanic' ||
      tag === 'ringed_ice' ||
      tag === 'crystal_icy' ||
      tag === 'emerald_moon' ||
      tag === 'arctic_glacier' ||
      body.key === 'ocean' ||
      body.key === 'emerald' ||
      body.key === 'ice_ringed' ||
      body.key === 'dwarf'
    ) {
      return 'crystal';
    }
    if (tag === 'obsidian_core' || tag === 'iron_core_world') {
      return 'void';
    }
    if (tag === 'violet_storm' || tag === 'magenta_nebula_gas' || body.key === 'violet_gas') {
      return 'nebula';
    }
    if (tag === 'golden_dune_ring' || tag === 'desert_dune') {
      return 'chronos';
    }
    if (tag === 'toxic_sulfur' || tag === 'tidal_eyeball') {
      return 'solar_forge';
    }
    return 'star';
  }

  const BRANCH_LABELS: Record<ConcreteEvolutionBranch, string> = {
    star: 'Sao Nhiệt Hạch',
    crystal: 'Tinh Thể Băng',
    void: 'Hư Không & Kỳ Dị',
    nebula: 'Tinh Vân Hỗn Mang',
    chronos: 'Thời Không Hoàng Kim',
    solar_forge: 'Lò Rèn Siêu Tân Tinh',
    pulsar_forge: 'Sao Neutron Từ Trường',
    bio_gaia: 'Cổ Thụ Sinh Quyển',
    prism_matrix: 'Ma Trận Lăng Kính',
    crimson_titan: 'Huyết Tinh Phản Vật Chất',
  };

  const BRANCH_STAGE_NAMES: Record<ConcreteEvolutionBranch, string[]> = {
    star: [
      'Hành tinh Nguyên bản',
      'Địa Cầu Rạn Nứt & Đai Đá (Cấp 1)',
      'Thế Giới Đại Dương Cực Quang (Cấp 2)',
      'Khí Khổng Lồ Đai Cassini (Cấp 3)',
      'Tinh Cầu Pha Lê 8 Gai (Cấp 4)',
      'Thế Giới Xuyến Synestia (Cấp 5)',
      'Hành Tinh Vỏ Tách Lộ Lõi (Cấp 6)',
      'Song Tinh Cầu Plasma (Cấp 7)',
      'Khối Lập Phương Vũ Trụ (Cấp 8)',
      'Tiền Sao Đĩa Xoắn Ốc (Cấp 9)',
      'Hằng Tinh Vòng Lửa Từ Trường (Cấp 10)',
      'Sao Xung Pulsar Tia Xoắn (Cấp 11)',
      'Siêu Khổng Lồ Dẹt Vành Đá (Cấp 12)',
      'Tinh Vân Bướm Hai Cực (Cấp 13)',
      'Quả Cầu Dyson Cơ Khí (Cấp 14)',
      'Tháp Bát Diện Thiên Thể (Cấp 15)',
      'Lò Xoắn Kép Magnetar (Cấp 16)',
      'Chuẩn Tinh Đĩa Chữ Thập X (Cấp 17)',
      'Pháo Đài Lục Giác 6 Trụ (Cấp 18)',
      'Thiên Hà Xoắn Ốc 4 Nhánh (Cấp 19)',
      'Thần Tích Tiền Kỳ Dị (Cấp 20)',
    ],
    crystal: [
      'Hành tinh Nguyên bản',
      'Băng Cầu Rạn Nứt & Mảnh Băng (Cấp 1)',
      'Đại Dương Băng Mây Xoáy (Cấp 2)',
      'Khí Băng Đai Tinh Thể Kép (Cấp 3)',
      'Khối Tinh Thể Kim Cương 8 Gai (Cấp 4)',
      'Vòng Xuyến Băng Synestia (Cấp 5)',
      'Vỏ Băng Vỡ Lộ Lõi Lam (Cấp 6)',
      'Song Tinh Băng Cầu Cầu Nối (Cấp 7)',
      'Lập Phương Lăng Kính Cổ Đại (Cấp 8)',
      'Tiền Sao Lam Đĩa Xoắn (Cấp 9)',
      'Lam Tinh Vòng Lửa Từ Trường (Cấp 10)',
      'Sao Xung Băng Tia Cực (Cấp 11)',
      'Đĩa Băng Dẹt Vệ Tinh Khoáng (Cấp 12)',
      'Tinh Vân Bướm Ngọc Lam (Cấp 13)',
      'Cầu Dyson Pha Lê Cơ Khí (Cấp 14)',
      'Tháp Kim Cương Bát Diện (Cấp 15)',
      'Lò Khúc Xạ Torus-Knot (Cấp 16)',
      'Chuẩn Tinh Băng Chữ Thập X (Cấp 17)',
      'Đế Chế 6 Trụ Ngọc Bích (Cấp 18)',
      'Thiên Hà Lam Ngọc 4 Nhánh (Cấp 19)',
      'Nữ Hoàng Băng Tiền Kỳ Dị (Cấp 20)',
    ],
    void: [
      'Hành tinh Nguyên bản',
      'Vỏ Hắc Diện Rạn Plasma (Cấp 1)',
      'Hành Tinh Mây Tối Cực Quang (Cấp 2)',
      'Khí Tím Đai Bóng Đêm Kép (Cấp 3)',
      'Khối Đá Hư Không 8 Gai (Cấp 4)',
      'Vòng Xuyến Hắc Ám Synestia (Cấp 5)',
      'Vỏ Đen Tách Đôi Lộ Lõi Tím (Cấp 6)',
      'Song Tinh Hư Vô Cầu Plasma (Cấp 7)',
      'Khối Lập Phương Hắc Diện (Cấp 8)',
      'Tiền Sao Tím Đĩa Bồi Tụ (Cấp 9)',
      'Sao Bóng Tối Vòng Lửa Tím (Cấp 10)',
      'Pulsar Hư Không Hai Cực (Cấp 11)',
      'Siêu Khổng Lồ Dẹt Hắc Thạch (Cấp 12)',
      'Tinh Vân Bướm Hư Vô (Cấp 13)',
      'Cầu Dyson Bóng Đêm (Cấp 14)',
      'Tháp Bát Diện Hắc Diện Thạch (Cấp 15)',
      'Lò Xoắn Magnetar U Ám (Cấp 16)',
      'Chuẩn Tinh Tím Chữ Thập X (Cấp 17)',
      'Pháo Đài 6 Trụ Hắc Ám (Cấp 18)',
      'Thiên Hà Hư Vô 4 Nhánh (Cấp 19)',
      'Bá Chủ Tiền Chân Trời Sụp Đổ (Cấp 20)',
    ],
    nebula: [
      'Hành tinh Nguyên bản',
      'Thế Giới Hồng Rạn Plasma (Cấp 1)',
      'Đại Dương Tinh Vân Cực Quang (Cấp 2)',
      'Khí Cầu Vồng Đai Kép (Cấp 3)',
      'Tinh Thể Hồng Ngọc 8 Gai (Cấp 4)',
      'Vòng Xuyến Tinh Vân Synestia (Cấp 5)',
      'Vỏ Tinh Vân Lộ Lõi Sáng (Cấp 6)',
      'Song Tinh Sắc Tím Cầu Nối (Cấp 7)',
      'Lập Phương Cực Quang Neon (Cấp 8)',
      'Tiền Sao Tinh Vân Đĩa Xoáy (Cấp 9)',
      'Sao Cực Quang Vòng Lửa Hồng (Cấp 10)',
      'Pulsar Tinh Vân Hai Cực (Cấp 11)',
      'Đĩa Khí Dẹt Vành Đá Sáng (Cấp 12)',
      'Tinh Vân Bướm Đa Sắc (Cấp 13)',
      'Cầu Dyson Sắc Cầu Vồng (Cấp 14)',
      'Tháp Lăng Kính Tinh Vân (Cấp 15)',
      'Lò Xoắn Plasma Đa Chiều (Cấp 16)',
      'Chuẩn Tinh Hồng Chữ Thập X (Cấp 17)',
      'Thành Trì 6 Trụ Cực Quang (Cấp 18)',
      'Thiên Hà Tinh Vân 4 Nhánh (Cấp 19)',
      'Nữ Thần Tinh Vân Tiền Kỳ Dị (Cấp 20)',
    ],
    chronos: [
      'Hành tinh Nguyên bản',
      'Thế Giới Hổ Phách Rạn Nứt (Cấp 1)',
      'Biển Cát Vàng & Cực Quang (Cấp 2)',
      'Khí Hoàng Kim Đai Thời Gian (Cấp 3)',
      'Khối Vàng Đa Diện 8 Gai (Cấp 4)',
      'Vòng Xuyến Thời Gian Synestia (Cấp 5)',
      'Vỏ Đồng Vỡ Lộ Lõi Hoàng Kim (Cấp 6)',
      'Song Tinh Vĩnh Hằng Cầu Sáng (Cấp 7)',
      'Lập Phương Thiên Cơ Cổ (Cấp 8)',
      'Tiền Sao Vàng Đĩa Xoắn Ốc (Cấp 9)',
      'Thái Dương Vàng Vòng Lửa (Cấp 10)',
      'Pulsar Nhịp Thời Gian (Cấp 11)',
      'Khổng Lồ Dẹt Vành Đai Vàng (Cấp 12)',
      'Tinh Vân Đồng Hồ Cát Bướm (Cấp 13)',
      'Cầu Dyson Hoàng Kim Cơ Khí (Cấp 14)',
      'Tháp Kim Tự Tháp Thiên Cơ (Cấp 15)',
      'Lò Xoắn Con Quay Thời Không (Cấp 16)',
      'Chuẩn Tinh Vàng Chữ Thập X (Cấp 17)',
      'Đài Thiên Văn 6 Trụ Vàng (Cấp 18)',
      'Thiên Hà Hoàng Kim 4 Nhánh (Cấp 19)',
      'Vua Thời Không Tiền Kỳ Dị (Cấp 20)',
    ],
    solar_forge: [
      'Hành tinh Nguyên bản',
      'Lò Dung Nham Đá Nứt (Cấp 1)',
      'Biển Mây Sắt & Cực Quang Đỏ (Cấp 2)',
      'Khí Đồng Đỏ Đai Kép Lửa (Cấp 3)',
      'Khối Sắt Nóng 8 Gai Pha Lê (Cấp 4)',
      'Vòng Xuyến Dung Nham Synestia (Cấp 5)',
      'Vỏ Thép Nứt Lộ Lõi Nhiệt Hạch (Cấp 6)',
      'Song Tinh Lửa Thép Cầu Nối (Cấp 7)',
      'Lập Phương Lò Rèn Hợp Kim (Cấp 8)',
      'Tiền Sao Lửa Đĩa Xoắn Plasma (Cấp 9)',
      'Sao Lò Rèn Vòng Lửa Lớn (Cấp 10)',
      'Pulsar Tia Lửa Thép (Cấp 11)',
      'Siêu Khổng Lồ Dẹt Vành Xỉ Đỏ (Cấp 12)',
      'Tinh Vân Bướm Bão Lửa (Cấp 13)',
      'Cầu Dyson Lò Rèn Vĩ Đại (Cấp 14)',
      'Tháp Bát Diện Hợp Kim Nóng (Cấp 15)',
      'Lò Xoắn Phản Ứng Hạt Nhân (Cấp 16)',
      'Chuẩn Tinh Đỏ Chữ Thập X (Cấp 17)',
      'Pháo Đài 6 Trụ Lửa Thép (Cấp 18)',
      'Thiên Hà Lửa Đúc 4 Nhánh (Cấp 19)',
      'Lò Rèn Siêu Tân Tinh Tiền Kỳ Dị (Cấp 20)',
    ],
    pulsar_forge: [
      'Hành tinh Nguyên bản',
      'Lõi Sắt Lưỡng Cực Từ Trường (Cấp 1)',
      'Quả Cầu Tụ Điện Xích Đạo (Cấp 2)',
      'Tiền Sao Neutron Vành Nam Châm (Cấp 3)',
      'Đài Cuộn Helmholtz Tam Trục (Cấp 4)',
      'Pulsar Đèn Hải Đăng Cực Từ (Cấp 5)',
      'Lồng Cảm Ứng Kinh Tuyến (Cấp 6)',
      'Sao Neutron Vành Gia Tốc Kép (Cấp 7)',
      'Tụ Điện Con Quay Điện Từ (Cấp 8)',
      'Siêu Pulsar Quét Tia Gamma (Cấp 9)',
      'Pháo Đài Cuộn Dây Magnetar (Cấp 10)',
      'Máy Phát Đồng Bộ 3 Nhánh (Cấp 11)',
      'Tháp Ăng-Ten Bức Xạ Cực (Cấp 12)',
      'Vòng Cảm Ứng Siêu Dẫn Đa Tầng (Cấp 13)',
      'Lò Phản Ứng Điện Từ Lõi Trắng (Cấp 14)',
      'Thiên Thể Đèn Quét Kép Xoắn (Cấp 15)',
      'Đại Cuộn Helmholtz Bão Bức Xạ (Cấp 16)',
      'Chuẩn Tinh Xung Nhịp Millisecond (Cấp 17)',
      'Thành Trì Tụ Năng 8 Trạm Quay (Cấp 18)',
      'Cụm Thiên Hà Neutron Synchrotron (Cấp 19)',
      'Siêu Magnetar Bất Diệt (Cấp 20)',
    ],
    bio_gaia: [
      'Hành tinh Nguyên bản',
      'Thế Giới Rễ Cây Phát Sáng (Cấp 1)',
      'Đài Hoa Mầm Sống Xích Đạo (Cấp 2)',
      'Tinh Cầu Sinh Quyển Cánh Sen (Cấp 3)',
      'Rừng Trôi Bào Tử Lục Bảo (Cấp 4)',
      'Thánh Địa Dây Leo Quấn Lõi (Cấp 5)',
      'Vương Miện Hoa Cổ Thụ Vũ Trụ (Cấp 6)',
      'Cầu Xoắn DNA Kép Sinh Học (Cấp 7)',
      'Vườn Treo Bào Tử Vệ Tinh (Cấp 8)',
      'Thế Giới Yggdrasil Đâm Chồi (Cấp 9)',
      'Đài Sen Nở Rộ 8 Cánh Quang (Cấp 10)',
      'Mạng Lưới Sinh Quyển Geodesic (Cấp 11)',
      'Sao Sinh Thái Bão Phấn Hoa (Cấp 12)',
      'Cổ Thụ Không Gian 3 Tầng Tán (Cấp 13)',
      'Lò Ấp Tinh Tú Chuỗi Xoắn Kép (Cấp 14)',
      'Thiên Đường Rễ Ánh Sáng (Cấp 15)',
      'Đế Chế Sinh Quyển 12 Bông Sen (Cấp 16)',
      'Đại Thụ Liên Kết Ngân Hà (Cấp 17)',
      'Thánh Đường Rừng Rậm Tiền Sao (Cấp 18)',
      'Thiên Hà Bào Tử 4 Nhánh Xanh (Cấp 19)',
      'Mẫu Thần Sinh Quyển Yggdrasil (Cấp 20)',
    ],
    prism_matrix: [
      'Hành tinh Nguyên bản',
      'Khối Bát Diện Gương Phản Chiếu (Cấp 1)',
      'Đai Tam Giác Khúc Xạ Mảnh (Cấp 2)',
      'Tinh Cầu Lăng Kính Đa Sắc (Cấp 3)',
      'Ma Trận Tứ Diện Đối Xứng (Cấp 4)',
      'Đài Tia Laser Giao Thoa (Cấp 5)',
      'Lăng Trụ Tam Giác Quay Ngược (Cấp 6)',
      'Kính Vạn Hoa Tám Mặt Quang (Cấp 7)',
      'Khung Lục Giác Tán Sắc Mạng Nhện (Cấp 8)',
      'Lõi Quang Học Vòng Khúc Xạ Kép (Cấp 9)',
      'Pháo Đài Kim Cương Ba Chiều (Cấp 10)',
      'Tháp Tia Sáng Tụ Hội 12 Đỉnh (Cấp 11)',
      'Vòng Xuyến Quang Phổ Hologram (Cấp 12)',
      'Cầu Gương Lồng Pha Lê Kép (Cấp 13)',
      'Chuỗi Lăng Kính Đa Tầng Xoắn (Cấp 14)',
      'Siêu Ma Trận Nhiễu Xạ Số 8 (Cấp 15)',
      'Đỉnh Tháp Tứ Diện Hyper-Prism (Cấp 16)',
      'Lưới Giao Thoa Laser Bốn Chiều (Cấp 17)',
      'Thánh Điện Gương Vô Cực (Cấp 18)',
      'Thiên Hà Khúc Xạ Ánh Sáng (Cấp 19)',
      'Siêu Khối Tesseract Vĩnh Hằng (Cấp 20)',
    ],
    crimson_titan: [
      'Hành tinh Nguyên bản',
      'Vỏ Hắc Thạch Đai Răng Cưa (Cấp 1)',
      'Lõi Phản Vật Chất Rạn Đỏ (Cấp 2)',
      'Huyết Tinh Vòng Giáp Gai Nhọn (Cấp 3)',
      'Bánh Răng Chiến Hạm Hắc Ám (Cấp 4)',
      'Cặp Đĩa Cưa Phản Trọng Lực (Cấp 5)',
      'Pháo Đài Gai Thép 6 Mũi Nhọn (Cấp 6)',
      'Xiềng Xích Năng Lượng Huyết Quang (Cấp 7)',
      'Đài Tế Phản Vật Chất Tứ Trụ (Cấp 8)',
      'Huyết Sao Búa Tạ Hủy Diệt (Cấp 9)',
      'Thành Trì Bát Giác Răng Cưa Kép (Cấp 10)',
      'Lò Băm Nhiệt Hạch Đai Gai Xoay (Cấp 11)',
      'Chiến Đấu Cơ Tháp Canh Quỹ Đạo (Cấp 12)',
      'Bão Xoáy Đỏ Tàn Sát 4 Cánh (Cấp 13)',
      'Ngai Vàng Huyết Thép 8 Cột Trụ (Cấp 14)',
      'Mũi Khoan Phản Vật Chất Hai Cực (Cấp 15)',
      'Hắc Ám Pháo Đài Cặp Vòng Gai (Cấp 16)',
      'Bánh Xe Hủy Diệt Thiên Thể (Cấp 17)',
      'Thành Cổ Thần Chiến Tranh 12 Gai (Cấp 18)',
      'Thiên Hà Huyết Chiến 4 Nhánh (Cấp 19)',
      'Huyết Thần Phản Vật Chất Tối Thượng (Cấp 20)',
    ],
  };

  const SINGULARITY_MAX_TIER = 10;
  const SINGULARITY_TIER_COSMIC_MASS = [0, 2000, 2350, 2750, 3200, 3700, 4250, 4850, 5500, 6200, 7000];
  const SINGULARITY_TIER_ABSORBED = [0, 0, 1, 2, 4, 6, 9, 12, 16, 20, 25];
  const SINGULARITY_TIER_SCALE = [0, 1.05, 1.32, 1.62, 1.94, 2.28, 2.65, 3.05, 3.48, 3.94, 4.45];

  function getSingularityTitle(form: SingularityForm, tier: number): string {
    if (form === 'mini_bh') {
      const names = [
        '',
        'Hố Đen Khởi Nguyên (Bậc 1)',
        'Hố Đen Đĩa Phẳng (Bậc 2)',
        'Hố Đen Tia Cực (Bậc 3)',
        'Hố Đen Giao Vành X (Bậc 4)',
        'Hố Đen Con Quay Tam Trục (Bậc 5)',
        'Hố Đen Xoắn Ba Nhánh (Bậc 6)',
        'Hố Đen Đồng Hồ Cát (Bậc 7)',
        'Hố Đen Lăng Kính (Bậc 8)',
        'Hố Đen Pháo Đài Tứ Trụ (Bậc 9)',
        'Siêu Hố Đen Tối Thượng (Bậc 10)',
      ];
      return names[THREE.MathUtils.clamp(tier, 1, SINGULARITY_MAX_TIER)];
    }
    if (form === 'mini_wh') {
      const names = [
        '',
        'Hố Trắng Khởi Nguyên (Bậc 1)',
        'Hố Trắng Đĩa Quang (Bậc 2)',
        'Hố Trắng Tia Cực (Bậc 3)',
        'Hố Trắng Giao Vành X (Bậc 4)',
        'Hố Trắng Con Quay Tam Trục (Bậc 5)',
        'Hố Trắng Xoắn Ba Nhánh (Bậc 6)',
        'Hố Trắng Đồng Hồ Cát (Bậc 7)',
        'Hố Trắng Lăng Kính (Bậc 8)',
        'Hố Trắng Pháo Đài Tứ Trụ (Bậc 9)',
        'Siêu Hố Trắng Tối Thượng (Bậc 10)',
      ];
      return names[THREE.MathUtils.clamp(tier, 1, SINGULARITY_MAX_TIER)];
    }
    return '';
  }

  function refreshBodyCatalogInfo(body: DynamicBodySpec) {
    const isSingularity = body.singularityForm !== 'none';
    const isStarBody =
      isSingularity || body.isHostStar || body.evolutionStage >= 3 || body.id === 'sun' || body.id === 'dwarf';
    const branch = body.resolvedBranch ?? resolveEvolutionBranch(body);
    const stageNames = BRANCH_STAGE_NAMES[branch];
    const stageLabel = isSingularity
      ? getSingularityTitle(body.singularityForm, body.singularityTier)
      : stageNames[Math.min(body.evolutionStage, 20)];

    const satCount = body.isHostStar
      ? dynamicBodies.filter((p) => p.group.visible && p.hostStarId === body.id).length
      : 0;
    const hostBody = body.hostStarId ? dynamicBodies.find((h) => h.id === body.hostStarId) : null;
    const heatPct = Math.min(100, Math.round((body.diskExposure / Math.max(body.maxDiskExposure, 1)) * 100));
    const cosmicRound = Math.round(body.cosmicMass);

    const civ = body.civilization;
    const civColorStr = civ ? `#${civ.colorHex.toString(16).padStart(6, '0')}` : undefined;

    customCatalog[body.id] = {
      id: body.id,
      title: body.label,
      category: isSingularity
        ? `${stageLabel} · Hấp thụ ${body.singularityAbsorbed} thiên thể`
        : body.isHostStar
          ? `${stageLabel} · ${satCount} hành tinh`
          : civ
            ? `Nền văn minh ${civ.factionName} (Cấp ${civ.level})`
            : hostBody
              ? `Vệ tinh của ${hostBody.label}`
              : stageLabel,
      summary: isSingularity
        ? `${stageLabel} tiến hóa từ sao Cấp 20 đạt ngưỡng khối lượng 2000 M☉. Mỗi bậc (1–10) có hình dạng 3D và kích thước phình to riêng biệt (${body.singularityTier}/${SINGULARITY_MAX_TIER}).`
        : body.isHostStar
          ? `Thiên thể tiến hóa Cấp ${body.evolutionStage}/20 theo nhánh ${BRANCH_LABELS[branch]}, đang giữ ${satCount} hành tinh. Khi đạt Cấp tối đa 20 và khối lượng 2000 M☉ sẽ tiến hóa thành Hố Đen hoặc Hố Trắng 10 bậc.`
          : civ
            ? `Hành tinh sở hữu nền văn minh ${civ.factionName} (Sức mạnh ${Math.round(civ.power)}). Liên tục phóng hạm đội tàu vũ trụ, giáp siêu bền và phòng thủ bằng tên lửa tầm nhiệt truy đuổi các tàu áp sát. Tiến hóa dừng ở mức tối đa Cấp 20, không biến thành Hố Đen.`
            : hostBody
              ? `Hành tinh quay ổn định quanh ${hostBody.label}. Có thể chọn 10 nhánh tiến hóa lên tới Cấp 20 khi va chạm tích tụ đủ khối lượng.`
              : `Thiên thể đã sáp nhập ${body.mergedCount} lần. Chọn nhánh tiến hóa bên dưới và va chạm thêm để đạt Cấp tối đa 20 (≥ 2000 M☉) rồi tiến hóa thành Hố Đen/Trắng 10 bậc.`,
      isCustom: body.isCustom,
      isStar: isStarBody,
      canChooseEvolutionBranch: !isSingularity,
      evolutionBranch: body.preferredBranch ?? 'auto',
      evolutionStage: body.evolutionStage,
      cosmicMass: cosmicRound,
      singularityForm: body.singularityForm,
      singularityTier: body.singularityTier,
      isDestroyed: body.permanentlyAbsorbed,
      civName: civ?.factionName,
      civLevel: civ?.level,
      civPower: civ ? Math.round(civ.power) : undefined,
      civShipsLaunched: civ?.shipsLaunched,
      civPlanetsDestroyed: civ ? civ.planetsDestroyed % 4 : undefined,
      civColorHex: civColorStr,
      metrics: [
        { label: 'Bán kính', value: `${body.radius.toFixed(2)} R₀` },
        { label: 'Khối lượng Vật lý', value: `${body.mass.toFixed(1)} M⊕` },
        ...(civ
          ? [
              { label: 'Nền văn minh', value: `${civ.factionName} · Cấp ${civ.level}` },
              {
                label: 'Hạm đội & Thăng cấp',
                value: `${Math.round(civ.power)} CP · ${civ.planetsDestroyed % 4}/4 phá hủy`,
              },
            ]
          : []),
        {
          label: isSingularity ? 'Khối lượng Kỳ dị' : civ ? 'Giới hạn Văn minh' : 'Ngưỡng Sụp đổ',
          value: isSingularity
            ? `${cosmicRound} / 7000 M☉`
            : civ
              ? 'Cấp 20 (Không sụp đổ Hố Đen)'
              : `${cosmicRound} / 2000 M☉`,
        },
        {
          label: isSingularity ? 'Bậc Kỳ dị' : 'Tiến hóa',
          value: isSingularity ? `Bậc ${body.singularityTier}/${SINGULARITY_MAX_TIER}` : `Cấp ${body.evolutionStage}/20`,
        },
        {
          label: isSingularity ? 'Hình thái' : 'Nhánh hiện tại',
          value: isSingularity
            ? body.singularityForm === 'mini_wh'
              ? 'Hố Trắng'
              : 'Hố Đen'
            : BRANCH_LABELS[branch],
        },
        {
          label: 'Va chạm chịu đựng',
          value: isSingularity
            ? `${body.singularityAbsorbed} lần nuốt`
            : `${Math.min(body.collisionHits, body.maxHits)}/${body.maxHits}`,
        },
        { label: 'Quá nhiệt Đĩa', value: `${heatPct}%` },
      ],
    };
  }

  function disposeEvolvedVisuals(body: DynamicBodySpec) {
    body.evolvedTimeMats = [];
    body.evolvedPixelMats = [];
    body.evolvedOrbiters = undefined;
    body.singularityLensingQuad = undefined;
    body.singularityPhotonTorus = undefined;
    if (body.evolvedVisualGroup) {
      body.group.remove(body.evolvedVisualGroup);
      body.evolvedVisualGroup = null;
    }
    if (body.evolvedResources) {
      body.evolvedResources.geometries.forEach((g) => g.dispose());
      body.evolvedResources.materials.forEach((m) => m.dispose());
      body.evolvedResources.textures.forEach((t) => t.dispose());
      body.evolvedResources = null;
    }
  }

  function makeEngravedTechTexture(
    accentHex: number,
    accentHexB: number,
    evTexs: THREE.Texture[],
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(0, 0, 256, 256);
      const cssA = `#${new THREE.Color(accentHex).getHexString()}`;
      const cssB = `#${new THREE.Color(accentHexB).getHexString()}`;
      ctx.strokeStyle = cssA;
      ctx.lineWidth = 2.5;
      for (let g = 16; g < 256; g += 32) {
        ctx.beginPath();
        ctx.moveTo(g, 8);
        ctx.lineTo(g, 248);
        ctx.moveTo(8, g);
        ctx.lineTo(248, g);
        ctx.stroke();
      }
      ctx.strokeStyle = cssB;
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, 220, 220);
      ctx.strokeRect(64, 64, 128, 128);
      ctx.fillStyle = cssA;
      ctx.fillRect(108, 108, 40, 40);
      ctx.fillStyle = cssB;
      for (let p = 32; p <= 224; p += 64) {
        ctx.fillRect(p - 4, 28, 8, 8);
        ctx.fillRect(p - 4, 220, 8, 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    evTexs.push(tex);
    return tex;
  }

  function buildVolumetricPlasmaBelt(
    parent: THREE.Object3D,
    innerR: number,
    outerR: number,
    halfThick: number,
    innerHex: number,
    outerHex: number,
    arms: number,
    opacity: number,
    swirlSpeed: number,
    tiltX: number,
    tiltZ: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) {
    // True 3D biconvex cross-section LatheGeometry so the belt never turns into a 0-thickness 2D plane edge-on
    const pts: THREE.Vector2[] = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const rad = THREE.MathUtils.lerp(innerR, outerR, t);
      const arch = Math.sin(t * Math.PI);
      pts.push(new THREE.Vector2(rad, arch * halfThick));
    }
    for (let i = segs - 1; i >= 1; i--) {
      const t = i / segs;
      const rad = THREE.MathUtils.lerp(innerR, outerR, t);
      const arch = Math.sin(t * Math.PI);
      pts.push(new THREE.Vector2(rad, -arch * halfThick));
    }
    pts.push(new THREE.Vector2(innerR, 0));

    const beltGeo = new THREE.LatheGeometry(pts, 72);
    const beltMat = createEvolvedAccretionDiscMaterial({
      innerColor: innerHex,
      outerColor: outerHex,
      innerR,
      outerR,
      arms,
      opacity,
      swirlSpeed,
    });

    const pivot = new THREE.Group();
    pivot.rotation.set(tiltX, 0, tiltZ);
    const mesh = new THREE.Mesh(beltGeo, beltMat);
    pivot.add(mesh);
    parent.add(pivot);

    evGeos.push(beltGeo);
    evMats.push(beltMat);
    timeMats.push(beltMat);
    orbiters.push({ obj: pivot, speed: THREE.MathUtils.clamp(swirlSpeed * 0.16, -0.55, 0.55), axis: 'y' });
    return pivot;
  }

  function buildEdgeCageTubes(
    parent: THREE.Object3D,
    sourceGeo: THREE.BufferGeometry,
    tubeRadius: number,
    arcOut: number,
    colorA: number,
    colorB: number,
    speed: number,
    opacity: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
  ) {
    const edgesGeo = new THREE.EdgesGeometry(sourceGeo, 1);
    const posAttr = edgesGeo.attributes.position;
    const mat = createEnergyFilamentShaderMaterial(colorA, colorB, speed, opacity);
    evMats.push(mat);
    timeMats.push(mat);

    const cageGroup = new THREE.Group();
    for (let i = 0; i < posAttr.count; i += 2) {
      const p0 = new THREE.Vector3().fromBufferAttribute(posAttr, i);
      const p1 = new THREE.Vector3().fromBufferAttribute(posAttr, i + 1);
      const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5).multiplyScalar(arcOut);
      const curve = new THREE.CatmullRomCurve3([p0, mid, p1]);
      const tGeo = new THREE.TubeGeometry(curve, 10, tubeRadius, 6, false);
      evGeos.push(tGeo);
      cageGroup.add(new THREE.Mesh(tGeo, mat));
    }
    edgesGeo.dispose();
    parent.add(cageGroup);
    return cageGroup;
  }

  function buildDualPoleJetPlume(
    spinTarget: THREE.Object3D,
    r: number,
    jetLen: number,
    primaryHex: number,
    secondaryHex: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    pixelMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) {
    // Sculpted hyperbolic nozzle flare profile via LatheGeometry (never a flat straight tube)
    const beamPts: THREE.Vector2[] = [];
    const sheathPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * jetLen;
      const beamR = r * (0.085 + 0.34 * Math.pow(t, 1.35));
      const sheathR = r * (0.14 + 0.54 * Math.pow(t, 1.2));
      beamPts.push(new THREE.Vector2(beamR, y));
      sheathPts.push(new THREE.Vector2(sheathR, y));
    }
    const jetGeo = new THREE.LatheGeometry(beamPts, 28);
    const jetMat = createPolarJetMaterial(primaryHex);
    const sheathGeo = new THREE.LatheGeometry(sheathPts, 28);
    const sheathMat = createVolumetricNebulaShellMaterial(primaryHex, secondaryHex, 0.42);
    evGeos.push(jetGeo, sheathGeo);
    evMats.push(jetMat, sheathMat);
    timeMats.push(jetMat, sheathMat);

    const northJet = new THREE.Mesh(jetGeo, jetMat);
    northJet.position.y = r * 0.88;
    const northSheath = new THREE.Mesh(sheathGeo, sheathMat);
    northSheath.position.y = r * 0.88;
    spinTarget.add(northJet, northSheath);

    const southJet = new THREE.Mesh(jetGeo, jetMat);
    southJet.rotation.x = Math.PI;
    southJet.position.y = -r * 0.88;
    const southSheath = new THREE.Mesh(sheathGeo, sheathMat);
    southSheath.rotation.x = Math.PI;
    southSheath.position.y = -r * 0.88;
    spinTarget.add(southJet, southSheath);

    // Swirling dual-pole helical particle stream
    const pCount = 340;
    const dummyPos = new Float32Array(pCount * 3);
    const poleArr = new Float32Array(pCount);
    const phaseArr = new Float32Array(pCount);
    const speedArr = new Float32Array(pCount);
    const spreadArr = new Float32Array(pCount);
    const sizeArr = new Float32Array(pCount);
    const colArr = new Float32Array(pCount * 3);

    const colA = new THREE.Color(primaryHex);
    const colB = new THREE.Color(secondaryHex);
    const cTmp = new THREE.Color();

    for (let i = 0; i < pCount; i++) {
      poleArr[i] = i % 2 === 0 ? 1.0 : -1.0;
      phaseArr[i] = Math.random() * Math.PI * 2;
      speedArr[i] = 0.75 + Math.random() * 0.9;
      spreadArr[i] = Math.random();
      sizeArr[i] = (0.36 + Math.random() * 0.62) * THREE.MathUtils.clamp(r * 0.88, 0.58, 1.5);
      cTmp.lerpColors(colA, colB, Math.random());
      colArr[i * 3] = cTmp.r;
      colArr[i * 3 + 1] = cTmp.g;
      colArr[i * 3 + 2] = cTmp.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
    pGeo.setAttribute('aPoleSign', new THREE.BufferAttribute(poleArr, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));
    pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speedArr, 1));
    pGeo.setAttribute('aSpread', new THREE.BufferAttribute(spreadArr, 1));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));

    const pMat = createPolarJetParticleMaterial(crispSprite, pixelRatio);
    pMat.uniforms.uJetLength.value = jetLen * 1.15;
    pMat.uniforms.uBaseRadius.value = r;
    const pPoints = new THREE.Points(pGeo, pMat);
    pPoints.frustumCulled = false;
    pPoints.renderOrder = 6;

    const jetSpinPivot = new THREE.Group();
    jetSpinPivot.add(pPoints);
    spinTarget.add(jetSpinPivot);

    evGeos.push(pGeo);
    evMats.push(pMat);
    timeMats.push(pMat);
    pixelMats.push(pMat);
    orbiters.push({ obj: jetSpinPivot, speed: 0.75 });
  }

  function buildStageParticleRing(
    parent: THREE.Object3D,
    count: number,
    innerR: number,
    outerR: number,
    thickness: number,
    hexA: number,
    hexB: number,
    shape: 'flat_disk' | 'spiral_arms' | 'spiral_3arm' | 'spiral_4arm' | 'figure_eight',
    sizeBase: number,
    spinSpeed: number,
    tiltX: number,
    tiltZ: number,
    evGeos: THREE.BufferGeometry[],
    evMats: THREE.Material[],
    timeMats: THREE.ShaderMaterial[],
    pixelMats: THREE.ShaderMaterial[],
    orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }>,
  ) {
    const posArr = new Float32Array(count * 3);
    const radArr = new Float32Array(count);
    const angArr = new Float32Array(count);
    const spdArr = new Float32Array(count);
    const heightArr = new Float32Array(count);
    const waveArr = new Float32Array(count);
    const sizeArr = new Float32Array(count);
    const alphaArr = new Float32Array(count);
    const phaseArr = new Float32Array(count);
    const colArr = new Float32Array(count * 3);

    const colA = new THREE.Color(hexA);
    const colB = new THREE.Color(hexB);
    const colTmp = new THREE.Color();
    const volThickness = Math.max(thickness, (outerR - innerR) * 0.16);

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const rad = THREE.MathUtils.lerp(innerR, outerR, Math.pow(u, 0.85));
      let ang = Math.random() * Math.PI * 2;
      if (shape === 'spiral_arms') {
        const arm = i % 2;
        ang = arm * Math.PI + u * 3.8 + (Math.random() - 0.5) * (0.48 + u * 0.52);
      } else if (shape === 'spiral_3arm') {
        const arm = i % 3;
        ang = arm * ((Math.PI * 2) / 3) + u * 4.1 + (Math.random() - 0.5) * (0.42 + u * 0.48);
      } else if (shape === 'spiral_4arm') {
        const arm = i % 4;
        ang = arm * (Math.PI * 0.5) + u * 4.4 + (Math.random() - 0.5) * (0.36 + u * 0.44);
      } else if (shape === 'figure_eight') {
        ang = (i / count) * Math.PI * 2;
      }

      // Gaussian-like 3D vertical cloud spread so particles never sit on a flat 2D pancake
      const bell = (Math.random() + Math.random() - 1.0);
      const h = bell * volThickness * (0.42 + u * 0.72);
      const keplerFactor = 1.12 / (0.52 + u * 0.96);
      const baseSpd = spinSpeed !== 0 ? THREE.MathUtils.clamp(spinSpeed, -1.15, 1.15) : 0.95;

      posArr[i * 3] = Math.cos(ang) * rad;
      posArr[i * 3 + 1] = h;
      posArr[i * 3 + 2] = Math.sin(ang) * rad;

      radArr[i] = rad;
      angArr[i] = ang;
      spdArr[i] = baseSpd * keplerFactor * (0.85 + Math.random() * 0.3);
      heightArr[i] = h;
      waveArr[i] = volThickness * (0.14 + Math.random() * 0.24);
      sizeArr[i] = sizeBase * (0.55 + Math.random() * 1.05);
      alphaArr[i] = 0.38 + (1 - u) * 0.56;
      phaseArr[i] = Math.random() * Math.PI * 2;
      colTmp.lerpColors(colA, colB, Math.random());
      colArr[i * 3] = colTmp.r;
      colArr[i * 3 + 1] = colTmp.g;
      colArr[i * 3 + 2] = colTmp.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    pGeo.setAttribute('aRadius', new THREE.BufferAttribute(radArr, 1));
    pGeo.setAttribute('aAngle', new THREE.BufferAttribute(angArr, 1));
    pGeo.setAttribute('aAngSpeed', new THREE.BufferAttribute(spdArr, 1));
    pGeo.setAttribute('aHeight', new THREE.BufferAttribute(heightArr, 1));
    pGeo.setAttribute('aWaveAmp', new THREE.BufferAttribute(waveArr, 1));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
    pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));

    const pMat = createEvolvedVortexParticleMaterial(softSprite, pixelRatio, shape === 'figure_eight');
    const pts = new THREE.Points(pGeo, pMat);
    pts.frustumCulled = false;

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.set(tiltX, 0, tiltZ);
    tiltGroup.add(pts);
    parent.add(tiltGroup);

    evGeos.push(pGeo);
    evMats.push(pMat);
    timeMats.push(pMat);
    pixelMats.push(pMat);
    if (spinSpeed !== 0) {
      orbiters.push({ obj: tiltGroup, speed: THREE.MathUtils.clamp(spinSpeed * 0.08, -0.45, 0.45), axis: 'y' });
    }
  }

  function collapseStarToSingularity(
    body: DynamicBodySpec,
    form: 'mini_bh' | 'mini_wh',
    targetTier = 1,
  ) {
    const tier = THREE.MathUtils.clamp(targetTier, 1, SINGULARITY_MAX_TIER);
    body.singularityForm = form;
    body.singularityTier = tier;
    body.isHostStar = true;
    body.hostStarId = null;
    body.localOrbitRing.visible = false;
    body.maxHits = 999;

    const unitR = THREE.MathUtils.clamp(body.baseRadius, 0.72, 1.08);
    const targetR = THREE.MathUtils.clamp(unitR * SINGULARITY_TIER_SCALE[tier], 0.78, 4.95);
    body.radius = targetR;
    body.mass = Math.max(body.baseMass, 24 + tier * 13);

    disposeEvolvedVisuals(body);
    body.baseVisualGroup.visible = false;

    const evGroup = new THREE.Group();
    body.group.add(evGroup);

    const evGeos: THREE.BufferGeometry[] = [];
    const evMats: THREE.Material[] = [];
    const evTexs: THREE.Texture[] = [];
    const timeMats: THREE.ShaderMaterial[] = [];
    const pixelMats: THREE.ShaderMaterial[] = [];
    const orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }> = [];

    const r = body.radius;
    const isWhite = form === 'mini_wh';

    const priHex = isWhite ? 0xbae6fd : 0xff9f38;
    const secHex = isWhite ? 0x67e8f9 : 0xc084fc;
    const accHex = isWhite ? 0xfef08a : 0xfbbf24;
    const metalHex = isWhite ? 0x38bdf8 : 0x4c1d95;
    const techTex = makeEngravedTechTexture(priHex, secHex, evTexs);

    // Distinct core shape scale by tier so horizon itself feels specialized
    const coreGeo = new THREE.SphereGeometry(r * 0.62, 56, 56);
    const coreMat = isWhite ? createWhiteHoleCoreMaterial() : createEventHorizonMaterial();
    const spinGroup = new THREE.Group();
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    if (tier === 2) coreMesh.scale.set(1.12, 0.76, 1.12);
    else if (tier === 7) coreMesh.scale.set(0.92, 1.18, 0.92);
    coreMesh.renderOrder = 1;
    spinGroup.add(coreMesh);
    evGroup.add(spinGroup);
    evGeos.push(coreGeo);
    evMats.push(coreMat);
    if (isWhite) timeMats.push(coreMat);

    if (!isWhite) {
      const occGeo = new THREE.SphereGeometry(r * 0.56, 36, 36);
      const occMesh = new THREE.Mesh(occGeo, coreOcclusionMat);
      if (tier === 2) occMesh.scale.set(1.12, 0.76, 1.12);
      else if (tier === 7) occMesh.scale.set(0.92, 1.18, 0.92);
      occMesh.renderOrder = 7;
      spinGroup.add(occMesh);
      evGeos.push(occGeo);
    }

    const lensGeo = new THREE.PlaneGeometry(r * 3.7, r * 3.7);
    const lensMat = isWhite ? createWhiteHoleLensingMaterial() : createLensingHaloMaterial();
    lensMat.uniforms.uIntensity.value = 0.72 + tier * 0.08;
    const lensQuad = new THREE.Mesh(lensGeo, lensMat);
    lensQuad.renderOrder = 2;
    evGroup.add(lensQuad);
    evGeos.push(lensGeo);
    evMats.push(lensMat);
    timeMats.push(lensMat);
    body.singularityLensingQuad = lensQuad;

    const photonGeo = new THREE.TorusGeometry(r * 0.74, r * 0.036, 14, 88);
    const photonMat = createEnergyFilamentShaderMaterial(priHex, accHex, 2.2, 0.78);
    const photonTorus = new THREE.Mesh(photonGeo, photonMat);
    photonTorus.renderOrder = 3;
    evGroup.add(photonTorus);
    evGeos.push(photonGeo);
    evMats.push(photonMat);
    timeMats.push(photonMat);
    body.singularityPhotonTorus = photonTorus;

    if (tier === 1) {
      // BẬC 1: Khởi Nguyên (Minimalist nascent core + 3D volumetric 2-arm dust vortex + orbiting hot embers)
      buildStageParticleRing(
        evGroup,
        850,
        r * 0.9,
        r * 2.35,
        r * 0.32,
        priHex,
        secHex,
        'spiral_arms',
        0.38,
        2.3,
        0.22,
        -0.16,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 2) {
      // BẬC 2: Đĩa Phẳng Kép (Oblate horizon + dual concentric 3D tapered volumetric Lathe belts + 3D vortex)
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 0.88,
        r * 1.68,
        r * 0.11,
        priHex,
        accHex,
        0,
        0.82,
        1.8,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.78,
        r * 2.82,
        r * 0.14,
        secHex,
        priHex,
        0,
        0.65,
        -1.2,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildStageParticleRing(
        evGroup,
        1250,
        r * 0.92,
        r * 2.85,
        r * 0.28,
        priHex,
        accHex,
        'flat_disk',
        0.38,
        2.4,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 3) {
      // BẬC 3: Tia Cực Song Tiêm (Tilted active quasar with curved volumetric shock cones & hyperbolic jets)
      spinGroup.rotation.set(0.32, 0, -0.22);
      buildDualPoleJetPlume(
        spinGroup,
        r * 0.62,
        r * 4.5,
        secHex,
        accHex,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
      const collarPts: THREE.Vector2[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        collarPts.push(new THREE.Vector2(r * (0.28 + Math.pow(t, 1.3) * 0.56), r * (0.55 + t * 1.15)));
      }
      const collarGeo = new THREE.LatheGeometry(collarPts, 32);
      const collarMat = createVolumetricNebulaShellMaterial(priHex, secHex, 0.58);
      const nCollar = new THREE.Mesh(collarGeo, collarMat);
      const sCollar = new THREE.Mesh(collarGeo, collarMat);
      sCollar.rotation.x = Math.PI;
      spinGroup.add(nCollar, sCollar);
      evGeos.push(collarGeo);
      evMats.push(collarMat);
      timeMats.push(collarMat);

      buildStageParticleRing(
        spinGroup,
        1150,
        r * 0.94,
        r * 2.25,
        r * 0.34,
        priHex,
        secHex,
        'flat_disk',
        0.38,
        2.8,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 4) {
      // BẬC 4: Giao Vành Chữ X (Twin perpendicular X-intersecting 3D volumetric belts + flowing plasma torus + 3D figure-8 stream)
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.0,
        r * 2.42,
        r * 0.14,
        priHex,
        accHex,
        2,
        0.74,
        1.7,
        Math.PI * 0.26,
        Math.PI * 0.14,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.0,
        r * 2.42,
        r * 0.14,
        secHex,
        priHex,
        2,
        0.74,
        -1.7,
        -Math.PI * 0.26,
        -Math.PI * 0.14,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      const tGeo4 = new THREE.TorusGeometry(r * 1.62, r * 0.052, 16, 84);
      const tMat4 = createEnergyFilamentShaderMaterial(priHex, accHex, 2.8, 0.85);
      evGeos.push(tGeo4);
      evMats.push(tMat4);
      timeMats.push(tMat4);
      for (const sgn of [-1, 1]) {
        const g4 = new THREE.Group();
        g4.rotation.set(sgn * Math.PI * 0.26, 0, sgn * Math.PI * 0.14);
        const m4 = new THREE.Mesh(tGeo4, tMat4);
        m4.rotation.x = Math.PI / 2;
        g4.add(m4);
        evGroup.add(g4);
        orbiters.push({ obj: g4, speed: sgn * 1.8, axis: 'y' });
      }
      buildStageParticleRing(
        evGroup,
        1350,
        r * 1.05,
        r * 2.55,
        r * 0.36,
        priHex,
        secHex,
        'figure_eight',
        0.4,
        1.8,
        0.2,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 5) {
      // BẬC 5: Con Quay Tam Trục (3 orthogonal engraved metallic gyroscope rings + parallel plasma conduits + 6 orbiting anchor cores)
      const gRingMat = new THREE.MeshStandardMaterial({
        map: techTex,
        emissiveMap: techTex,
        emissive: new THREE.Color(priHex),
        emissiveIntensity: 0.95,
        metalness: 0.88,
        roughness: 0.2,
      });
      const conduitMat = createEnergyFilamentShaderMaterial(secHex, accHex, 3.1, 0.85);
      const nodeGeo = new THREE.OctahedronGeometry(r * 0.17, 0);
      const nodeMat = new THREE.MeshStandardMaterial({
        map: techTex,
        emissiveMap: techTex,
        emissive: new THREE.Color(accHex),
        emissiveIntensity: 1.45,
        metalness: 0.85,
        roughness: 0.18,
      });
      evMats.push(gRingMat, conduitMat, nodeMat);
      timeMats.push(conduitMat);
      evGeos.push(nodeGeo);

      const gyroConfigs: Array<{ rad: number; rot: [number, number, number]; axis: 'x' | 'y' | 'z'; spd: number }> = [
        { rad: r * 1.26, rot: [0.35, 0, 0.18], axis: 'y', spd: 2.1 },
        { rad: r * 1.58, rot: [Math.PI * 0.45, 0.25, 0], axis: 'x', spd: -1.75 },
        { rad: r * 1.9, rot: [0.15, 0.4, Math.PI * 0.42], axis: 'z', spd: 1.4 },
      ];
      for (const gc of gyroConfigs) {
        const rg = new THREE.TorusGeometry(gc.rad, r * 0.048, 16, 84);
        const cg = new THREE.TorusGeometry(gc.rad, r * 0.068, 12, 84);
        evGeos.push(rg, cg);
        const tilt = new THREE.Group();
        tilt.rotation.set(gc.rot[0], gc.rot[1], gc.rot[2]);
        const spin = new THREE.Group();
        const rm = new THREE.Mesh(rg, gRingMat);
        rm.rotation.x = Math.PI / 2;
        const cm = new THREE.Mesh(cg, conduitMat);
        cm.rotation.x = Math.PI / 2;
        spin.add(rm, cm);
        for (let n = 0; n < 2; n++) {
          const ang = n * Math.PI;
          const nm = new THREE.Mesh(nodeGeo, nodeMat);
          nm.position.set(Math.cos(ang) * gc.rad, 0, Math.sin(ang) * gc.rad);
          spin.add(nm);
        }
        tilt.add(spin);
        evGroup.add(tilt);
        orbiters.push({ obj: spin, speed: gc.spd, axis: gc.axis });
      }
      buildStageParticleRing(
        evGroup,
        1400,
        r * 0.92,
        r * 2.35,
        r * 0.36,
        priHex,
        secHex,
        'flat_disk',
        0.4,
        2.3,
        0.15,
        -0.12,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 6) {
      // BẬC 6: Xoắn Ba Nhánh (3-arm volumetric 3D tapered galaxy belt + 3-arm differential particle vortex + flowing (2,3) torus knot)
      const knotGeo = new THREE.TorusKnotGeometry(r * 1.18, r * 0.056, 120, 14, 2, 3);
      const knotMat = createEnergyFilamentShaderMaterial(secHex, accHex, 2.8, 0.85);
      const knotSpin = new THREE.Group();
      const knotMesh = new THREE.Mesh(knotGeo, knotMat);
      knotMesh.rotation.x = Math.PI * 0.36;
      knotSpin.add(knotMesh);
      evGroup.add(knotSpin);
      evGeos.push(knotGeo);
      evMats.push(knotMat);
      timeMats.push(knotMat);
      orbiters.push({ obj: knotSpin, speed: 1.55, axis: 'y' });

      buildVolumetricPlasmaBelt(
        evGroup,
        r * 0.95,
        r * 3.05,
        r * 0.18,
        priHex,
        secHex,
        3,
        0.7,
        1.9,
        0.24,
        -0.18,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildStageParticleRing(
        evGroup,
        1900,
        r * 0.95,
        r * 3.15,
        r * 0.42,
        priHex,
        secHex,
        'spiral_3arm',
        0.46,
        2.2,
        0.24,
        -0.18,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 7) {
      // BẬC 7: Đồng Hồ Cát (Volumetric FBM bipolar magnetic nebula funnels + flowing plasma waist + hyperbolic jets)
      const funnelPts: THREE.Vector2[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const radF = r * (0.36 + Math.pow(t, 1.5) * 1.62);
        const yF = r * (0.32 + t * 2.25);
        funnelPts.push(new THREE.Vector2(radF, yF));
      }
      const funnelGeo = new THREE.LatheGeometry(funnelPts, 48);
      const funnelMatOuter = createVolumetricNebulaShellMaterial(secHex, priHex, 0.62);
      const funnelMatInner = createVolumetricNebulaShellMaterial(accHex, secHex, 0.48);

      const funnelGroup = new THREE.Group();
      funnelGroup.rotation.set(0.2, 0, -0.15);
      const northOuter = new THREE.Mesh(funnelGeo, funnelMatOuter);
      const northInner = new THREE.Mesh(funnelGeo, funnelMatInner);
      northInner.scale.set(0.74, 0.94, 0.74);
      const southOuter = new THREE.Mesh(funnelGeo, funnelMatOuter);
      southOuter.rotation.x = Math.PI;
      const southInner = new THREE.Mesh(funnelGeo, funnelMatInner);
      southInner.rotation.x = Math.PI;
      southInner.scale.set(0.74, 0.94, 0.74);
      funnelGroup.add(northOuter, northInner, southOuter, southInner);
      evGroup.add(funnelGroup);
      evGeos.push(funnelGeo);
      evMats.push(funnelMatOuter, funnelMatInner);
      timeMats.push(funnelMatOuter, funnelMatInner);
      orbiters.push({ obj: funnelGroup, speed: 1.65, axis: 'y' });

      const eqTorusGeo = new THREE.TorusGeometry(r * 1.38, r * 0.095, 20, 88);
      const eqTorusMat = createEnergyFilamentShaderMaterial(priHex, accHex, 3.0, 0.9);
      const eqMesh = new THREE.Mesh(eqTorusGeo, eqTorusMat);
      eqMesh.rotation.x = Math.PI / 2;
      funnelGroup.add(eqMesh);
      evGeos.push(eqTorusGeo);
      evMats.push(eqTorusMat);
      timeMats.push(eqTorusMat);

      buildDualPoleJetPlume(
        funnelGroup,
        r * 0.62,
        r * 4.4,
        priHex,
        accHex,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
      buildStageParticleRing(
        funnelGroup,
        1750,
        r * 0.95,
        r * 2.75,
        r * 0.52,
        priHex,
        accHex,
        'flat_disk',
        0.44,
        -2.1,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 8) {
      // BẬC 8: Lăng Kính Hấp Dẫn (3D curved TubeGeometry icosahedral energy-lattice cage + 8 tidal plasma siphons + anchor pylons)
      const baseCageGeo = new THREE.IcosahedronGeometry(r * 1.48, 0);
      const cageSpin = buildEdgeCageTubes(
        evGroup,
        baseCageGeo,
        r * 0.024,
        1.06,
        secHex,
        accHex,
        2.4,
        0.82,
        evGeos,
        evMats,
        timeMats,
      );
      baseCageGeo.dispose();
      orbiters.push({ obj: cageSpin, speed: -0.95, axis: 'y' });

      // Translucent distortion aura shell around geodesic lattice
      const auraGeo = new THREE.SphereGeometry(r * 1.44, 40, 40);
      const auraMat = createPlanetAtmosphereMaterial(secHex, 0.9, 2.2);
      evGroup.add(new THREE.Mesh(auraGeo, auraMat));
      evGeos.push(auraGeo);
      evMats.push(auraMat);

      const siphonSpin = new THREE.Group();
      siphonSpin.rotation.set(0.18, 0, -0.14);
      const anchorGeo = new THREE.OctahedronGeometry(r * 0.16, 0);
      const anchorMat = new THREE.MeshStandardMaterial({
        map: techTex,
        emissiveMap: techTex,
        emissive: new THREE.Color(priHex),
        emissiveIntensity: 1.35,
        metalness: 0.88,
        roughness: 0.18,
      });
      const tubeMat = createEnergyFilamentShaderMaterial(priHex, accHex, 3.4, 0.88);
      evGeos.push(anchorGeo);
      evMats.push(anchorMat, tubeMat);
      timeMats.push(tubeMat);

      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2;
        const ySign = i % 2 === 0 ? 1 : -1;
        const p0 = new THREE.Vector3(Math.cos(a0) * r * 2.28, ySign * r * 0.36, Math.sin(a0) * r * 2.28);
        const p1 = new THREE.Vector3(Math.cos(a0 + 0.55) * r * 1.5, ySign * r * 0.54, Math.sin(a0 + 0.55) * r * 1.5);
        const p2 = new THREE.Vector3(Math.cos(a0 + 1.1) * r * 0.74, 0, Math.sin(a0 + 1.1) * r * 0.74);
        const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
        const tGeo = new THREE.TubeGeometry(curve, 24, r * 0.032, 8, false);
        evGeos.push(tGeo);
        siphonSpin.add(new THREE.Mesh(tGeo, tubeMat));

        const anchor = new THREE.Mesh(anchorGeo, anchorMat);
        anchor.position.copy(p0);
        siphonSpin.add(anchor);
      }
      evGroup.add(siphonSpin);
      orbiters.push({ obj: siphonSpin, speed: 1.65, axis: 'y' });

      buildStageParticleRing(
        evGroup,
        2050,
        r * 0.92,
        r * 2.95,
        r * 0.42,
        priHex,
        accHex,
        'spiral_arms',
        0.46,
        2.0,
        0.18,
        -0.14,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (tier === 9) {
      // BẬC 9: Pháo Đài Tứ Trụ (4 textured monolith spires with energy bands + double 3D volumetric belts + 4-arm vortex + jets)
      const spireMat = new THREE.MeshStandardMaterial({
        map: techTex,
        emissiveMap: techTex,
        emissive: new THREE.Color(metalHex),
        emissiveIntensity: 1.15,
        metalness: 0.9,
        roughness: 0.16,
      });
      const spireTopGeo = new THREE.ConeGeometry(r * 0.2, r * 1.38, 6);
      const spireBotGeo = new THREE.ConeGeometry(r * 0.2, r * 0.88, 6);
      const collarGeo9 = new THREE.TorusGeometry(r * 0.24, r * 0.028, 10, 24);
      const collarMat9 = createEnergyFilamentShaderMaterial(priHex, accHex, 2.8, 0.9);
      evMats.push(spireMat, collarMat9);
      timeMats.push(collarMat9);
      evGeos.push(spireTopGeo, spireBotGeo, collarGeo9);

      const fortressPivot = new THREE.Group();
      fortressPivot.rotation.set(0.16, 0, -0.12);
      const fortressSpin = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const dist = r * 1.98;
        const pylon = new THREE.Group();
        pylon.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        const topMesh = new THREE.Mesh(spireTopGeo, spireMat);
        topMesh.position.y = r * 0.69;
        const botMesh = new THREE.Mesh(spireBotGeo, spireMat);
        botMesh.rotation.x = Math.PI;
        botMesh.position.y = -r * 0.44;
        const waistRing = new THREE.Mesh(collarGeo9, collarMat9);
        waistRing.rotation.x = Math.PI / 2;
        pylon.add(topMesh, botMesh, waistRing);
        fortressSpin.add(pylon);
      }
      fortressPivot.add(fortressSpin);
      evGroup.add(fortressPivot);
      orbiters.push({ obj: fortressSpin, speed: 1.2, axis: 'y' });

      buildVolumetricPlasmaBelt(
        fortressPivot,
        r * 0.96,
        r * 1.78,
        r * 0.14,
        priHex,
        accHex,
        0,
        0.78,
        2.1,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildVolumetricPlasmaBelt(
        fortressPivot,
        r * 2.12,
        r * 3.18,
        r * 0.18,
        secHex,
        priHex,
        4,
        0.66,
        -1.35,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildDualPoleJetPlume(
        spinGroup,
        r * 0.62,
        r * 5.0,
        secHex,
        accHex,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
      buildStageParticleRing(
        evGroup,
        2450,
        r * 0.96,
        r * 3.35,
        r * 0.48,
        priHex,
        secHex,
        'spiral_4arm',
        0.5,
        1.95,
        0.16,
        -0.12,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else {
      // BẬC 10: Siêu Kỳ Dị Tối Thượng (3,5 flowing TorusKnot + 12 textured monolith shards + 3 flowing shock halos + 4-arm volumetric nebula belt + 3000-particle vortex + hyper-jets)
      const apexKnotGeo = new THREE.TorusKnotGeometry(r * 1.28, r * 0.052, 136, 16, 3, 5);
      const apexKnotMat = createEnergyFilamentShaderMaterial(secHex, accHex, 3.0, 0.88);
      const apexKnotSpin = new THREE.Group();
      const apexKnotMesh = new THREE.Mesh(apexKnotGeo, apexKnotMat);
      apexKnotMesh.rotation.x = Math.PI * 0.42;
      apexKnotSpin.add(apexKnotMesh);
      evGroup.add(apexKnotSpin);
      evGeos.push(apexKnotGeo);
      evMats.push(apexKnotMat);
      timeMats.push(apexKnotMat);
      orbiters.push({ obj: apexKnotSpin, speed: -1.35, axis: 'y' });

      // 12-shard tilted textured monolith crown ring
      const shardGeo = new THREE.ConeGeometry(r * 0.14, r * 0.94, 4);
      const shardMat = new THREE.MeshStandardMaterial({
        map: techTex,
        emissiveMap: techTex,
        emissive: new THREE.Color(priHex),
        emissiveIntensity: 1.25,
        metalness: 0.92,
        roughness: 0.16,
      });
      evGeos.push(shardGeo);
      evMats.push(shardMat);
      const crownTilt = new THREE.Group();
      crownTilt.rotation.set(-0.48, 0.25, 0.34);
      const crownSpin = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const radC = r * 2.18;
        const shard = new THREE.Mesh(shardGeo, shardMat);
        shard.position.set(Math.cos(a) * radC, 0, Math.sin(a) * radC);
        shard.lookAt(0, 0, 0);
        shard.rotateX(Math.PI / 2);
        crownSpin.add(shard);
      }
      crownTilt.add(crownSpin);
      evGroup.add(crownTilt);
      orbiters.push({ obj: crownSpin, speed: 1.5, axis: 'y' });

      // 3 outer concentric flowing relativistic plasma shock halos
      const haloRadii = [r * 1.62, r * 2.48, r * 3.18];
      const haloColsA = [priHex, accHex, secHex];
      const haloColsB = [accHex, secHex, priHex];
      for (let h = 0; h < 3; h++) {
        const hGeo = new THREE.TorusGeometry(haloRadii[h], r * (0.044 - h * 0.006), 14, 96);
        const hMat = createEnergyFilamentShaderMaterial(haloColsA[h], haloColsB[h], 2.5 + h * 0.4, 0.82 - h * 0.1);
        const hTilt = new THREE.Group();
        hTilt.rotation.set(0.18 + h * 0.28, h * 0.35, -0.14 - h * 0.22);
        const hSpin = new THREE.Group();
        const hMesh = new THREE.Mesh(hGeo, hMat);
        hMesh.rotation.x = Math.PI / 2;
        hSpin.add(hMesh);
        hTilt.add(hSpin);
        evGroup.add(hTilt);
        evGeos.push(hGeo);
        evMats.push(hMat);
        timeMats.push(hMat);
        orbiters.push({ obj: hSpin, speed: (h % 2 === 0 ? 1 : -1) * (2.1 - h * 0.4), axis: 'y' });
      }

      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.0,
        r * 3.6,
        r * 0.22,
        priHex,
        secHex,
        4,
        0.68,
        1.75,
        0.2,
        -0.15,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildDualPoleJetPlume(
        spinGroup,
        r * 0.62,
        r * 5.8,
        secHex,
        accHex,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
      buildStageParticleRing(
        evGroup,
        3050,
        r * 0.98,
        r * 3.75,
        r * 0.56,
        priHex,
        secHex,
        'spiral_4arm',
        0.54,
        2.05,
        0.2,
        -0.15,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    }

    body.evolvedVisualGroup = evGroup;
    body.evolvedResources = { geometries: evGeos, materials: evMats, textures: evTexs };
    body.evolvedTimeMats = timeMats;
    body.evolvedPixelMats = pixelMats;
    body.evolvedOrbiters = orbiters;
    body.spinMesh = spinGroup;

    const scaleMult = body.radius / Math.max(body.baseRadius, 0.2);
    body.bowShockMesh.scale.setScalar(scaleMult);
    body.proxy.scale.setScalar(Math.max(scaleMult, 1.0));
    body.label = `${getSingularityTitle(form, tier)} · ${body.baseLabel}`;
    updateTrailLineColor(body, isWhite ? 0xbae6fd : 0xc084fc);

    triggerExplosion(body.pos, body.radius * 2.1, {
      coreHex: 0xffffff,
      midHex: isWhite ? 0x38bdf8 : 0x9333ea,
      edgeHex: isWhite ? 0x0369a1 : 0x1e1b4b,
      shockHex: isWhite ? 0xbae6fd : 0xfbbf24,
      debrisCount: 36,
      sparkCount: 240,
      flashPower: 185,
      duration: 1.5,
    });

    refreshBodyCatalogInfo(body);
    if (followBodyId === body.id) {
      callbacks.onFollowChange?.(body.label);
    }
    notifyCustomCatalog();
  }

  function advanceSingularityTierIfNeeded(body: DynamicBodySpec): boolean {
    if (body.civilization) return false;
    if (body.singularityForm === 'none') {
      if (body.evolutionStage >= 20 && body.cosmicMass >= 2000) {
        const branch = body.resolvedBranch ?? resolveEvolutionBranch(body);
        const preferWhiteHole =
          branch === 'crystal' ||
          branch === 'chronos' ||
          branch === 'solar_forge' ||
          body.id === 'dwarf' ||
          Math.random() < 0.42;
        collapseStarToSingularity(body, preferWhiteHole ? 'mini_wh' : 'mini_bh', 1);
        return true;
      }
      return false;
    }

    if (body.singularityTier < SINGULARITY_MAX_TIER) {
      let targetTier = body.singularityTier;
      for (let t = SINGULARITY_MAX_TIER; t > body.singularityTier; t--) {
        if (
          body.singularityAbsorbed >= SINGULARITY_TIER_ABSORBED[t] ||
          body.cosmicMass >= SINGULARITY_TIER_COSMIC_MASS[t]
        ) {
          targetTier = t;
          break;
        }
      }

      if (targetTier > body.singularityTier) {
        collapseStarToSingularity(body, body.singularityForm, targetTier);
        return true;
      }
    }
    return false;
  }

  function evolveBodyStage(body: DynamicBodySpec, targetStage: number) {
    if (body.singularityForm !== 'none') {
      refreshBodyCatalogInfo(body);
      notifyCustomCatalog();
      return;
    }

    const stage = Math.min(Math.max(targetStage, 1), 20);
    const branch = resolveEvolutionBranch(body);
    body.resolvedBranch = branch;
    body.evolutionStage = stage;
    disposeEvolvedVisuals(body);

    body.baseVisualGroup.visible = false;
    const evGroup = new THREE.Group();
    body.group.add(evGroup);

    const evGeos: THREE.BufferGeometry[] = [];
    const evMats: THREE.Material[] = [];
    const evTexs: THREE.Texture[] = [];
    const timeMats: THREE.ShaderMaterial[] = [];
    const pixelMats: THREE.ShaderMaterial[] = [];
    const orbiters: Array<{ obj: THREE.Object3D; speed: number; axis?: 'x' | 'y' | 'z' }> = [];

    const r = body.radius;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let newSpinMesh: THREE.Object3D = new THREE.Group();

    interface BranchPaletteTheme {
      lowCore: number;
      lowMid: number;
      lowRim: number;
      midCore: number;
      midMid: number;
      midRim: number;
      highCore: number;
      highMid: number;
      highRim: number;
      jetA: number;
      jetB: number;
    }

    const themes: Record<ConcreteEvolutionBranch, BranchPaletteTheme> = {
      star: {
        lowCore: 0xffd199,
        lowMid: 0xc2410c,
        lowRim: 0xff8c24,
        midCore: 0xf0fbff,
        midMid: 0x0284c7,
        midRim: 0x7dd3fc,
        highCore: 0xfffbeb,
        highMid: 0xf59e0b,
        highRim: 0xfef08a,
        jetA: 0x38bdf8,
        jetB: 0xfde047,
      },
      crystal: {
        lowCore: 0xe0f2fe,
        lowMid: 0x0284c7,
        lowRim: 0x7dd3fc,
        midCore: 0xf0fdfa,
        midMid: 0x0d9488,
        midRim: 0x5eead4,
        highCore: 0xffffff,
        highMid: 0x38bdf8,
        highRim: 0xe879f9,
        jetA: 0x22d3ee,
        jetB: 0xe0f2fe,
      },
      void: {
        lowCore: 0xe9d5ff,
        lowMid: 0x581c87,
        lowRim: 0xa855f7,
        midCore: 0xf5d0fe,
        midMid: 0x4c1d95,
        midRim: 0xe879f9,
        highCore: 0xfae8ff,
        highMid: 0x312e81,
        highRim: 0xf472b6,
        jetA: 0xa855f7,
        jetB: 0xfbbf24,
      },
      nebula: {
        lowCore: 0xfce7f3,
        lowMid: 0xdb2777,
        lowRim: 0xf472b6,
        midCore: 0xf0abfc,
        midMid: 0x7c3aed,
        midRim: 0x38bdf8,
        highCore: 0xffffff,
        highMid: 0xe879f9,
        highRim: 0x67e8f9,
        jetA: 0xf472b6,
        jetB: 0x38bdf8,
      },
      chronos: {
        lowCore: 0xfef9c3,
        lowMid: 0xd97706,
        lowRim: 0xfacc15,
        midCore: 0xffffff,
        midMid: 0x0891b2,
        midRim: 0xfde047,
        highCore: 0xfffbeb,
        highMid: 0xca8a04,
        highRim: 0x7dd3fc,
        jetA: 0xfacc15,
        jetB: 0x67e8f9,
      },
      solar_forge: {
        lowCore: 0xffe4e6,
        lowMid: 0xe11d48,
        lowRim: 0xfb7185,
        midCore: 0xfff7ed,
        midMid: 0xea580c,
        midRim: 0xfbbf24,
        highCore: 0xffffff,
        highMid: 0xdc2626,
        highRim: 0xfef08a,
        jetA: 0xfb7185,
        jetB: 0xfef08a,
      },
      pulsar_forge: {
        lowCore: 0xe0f7ff,
        lowMid: 0x1d4ed8,
        lowRim: 0x38bdf8,
        midCore: 0xf8fafc,
        midMid: 0x0284c7,
        midRim: 0x22d3ee,
        highCore: 0xffffff,
        highMid: 0x06b6d4,
        highRim: 0xa5f3fc,
        jetA: 0x22d3ee,
        jetB: 0xe2e8f0,
      },
      bio_gaia: {
        lowCore: 0xd9f99d,
        lowMid: 0x15803d,
        lowRim: 0x4ade80,
        midCore: 0xecfccb,
        midMid: 0x059669,
        midRim: 0x34d399,
        highCore: 0xfef9c3,
        highMid: 0x10b981,
        highRim: 0xa3e635,
        jetA: 0x4ade80,
        jetB: 0xfacc15,
      },
      prism_matrix: {
        lowCore: 0xfdf4ff,
        lowMid: 0xa21caf,
        lowRim: 0xe879f9,
        midCore: 0xffffff,
        midMid: 0x06b6d4,
        midRim: 0xf472b6,
        highCore: 0xffffff,
        highMid: 0x8b5cf6,
        highRim: 0x67e8f9,
        jetA: 0xe879f9,
        jetB: 0x67e8f9,
      },
      crimson_titan: {
        lowCore: 0xfecdd3,
        lowMid: 0x7f1d1d,
        lowRim: 0xf43f5e,
        midCore: 0xffe4e6,
        midMid: 0x991b1b,
        midRim: 0xf59e0b,
        highCore: 0xfff1f2,
        highMid: 0xb91c1c,
        highRim: 0xfbbf24,
        jetA: 0xf43f5e,
        jetB: 0xfbbf24,
      },
    };

    const th = themes[branch];
    const stageNorm = THREE.MathUtils.clamp((stage - 1) / 19, 0, 1);
    const colCore = new THREE.Color();
    const colMid = new THREE.Color();
    const colRim = new THREE.Color();
    if (stageNorm < 0.5) {
      const k = stageNorm * 2.0;
      colCore.lerpColors(new THREE.Color(th.lowCore), new THREE.Color(th.midCore), k);
      colMid.lerpColors(new THREE.Color(th.lowMid), new THREE.Color(th.midMid), k);
      colRim.lerpColors(new THREE.Color(th.lowRim), new THREE.Color(th.midRim), k);
    } else {
      const k = (stageNorm - 0.5) * 2.0;
      colCore.lerpColors(new THREE.Color(th.midCore), new THREE.Color(th.highCore), k);
      colMid.lerpColors(new THREE.Color(th.midMid), new THREE.Color(th.highMid), k);
      colRim.lerpColors(new THREE.Color(th.midRim), new THREE.Color(th.highRim), k);
    }

    const stageFullTitle = BRANCH_STAGE_NAMES[branch][stage] ?? `Cấp ${stage}`;
    const shortStageTitle = stageFullTitle.replace(/\s*\(Cấp \d+\)$/, '');

    // Helper: picks branch-matched planetary CanvasTexture set from pre-baked bank
    const pickBranchPlanetSet = (variant: 'rocky' | 'ocean' | 'gas' | 'crystal') => {
      let arch: RandomPlanetArchetype = 'volcanic';
      if (variant === 'rocky') {
        arch =
          branch === 'crystal'
            ? 'crystal_icy'
            : branch === 'void'
              ? 'obsidian_core'
              : branch === 'nebula'
                ? 'amethyst_geode'
                : branch === 'chronos'
                  ? 'golden_dune_ring'
                  : branch === 'solar_forge'
                    ? 'crimson_basalt'
                    : branch === 'pulsar_forge'
                      ? 'iron_core_world'
                      : branch === 'bio_gaia'
                        ? 'emerald_jungle'
                        : branch === 'prism_matrix'
                          ? 'bismuth_prism'
                          : branch === 'crimson_titan'
                            ? 'crimson_basalt'
                            : 'volcanic';
      } else if (variant === 'ocean') {
        arch =
          branch === 'crystal'
            ? 'arctic_glacier'
            : branch === 'void'
              ? 'cyber_aurora'
              : branch === 'nebula'
                ? 'jade_archipelago'
                : branch === 'chronos'
                  ? 'emerald_jungle'
                  : branch === 'solar_forge'
                    ? 'tidal_eyeball'
                    : branch === 'pulsar_forge'
                      ? 'cyber_aurora'
                      : branch === 'bio_gaia'
                        ? 'jade_archipelago'
                        : branch === 'prism_matrix'
                          ? 'bismuth_prism'
                          : branch === 'crimson_titan'
                            ? 'volcanic'
                            : 'oceanic';
      } else if (variant === 'gas') {
        arch =
          branch === 'crystal'
            ? 'ringed_ice'
            : branch === 'void'
              ? 'violet_storm'
              : branch === 'nebula'
                ? 'magenta_nebula_gas'
                : branch === 'chronos'
                  ? 'gas_amber'
                  : branch === 'solar_forge'
                    ? 'toxic_sulfur'
                    : branch === 'pulsar_forge'
                      ? 'neon_storm_giant'
                      : branch === 'bio_gaia'
                        ? 'emerald_moon'
                        : branch === 'prism_matrix'
                          ? 'magenta_nebula_gas'
                          : branch === 'crimson_titan'
                            ? 'ruby_crystalline'
                            : 'neon_storm_giant';
      } else {
        arch =
          branch === 'crystal'
            ? 'crystal_icy'
            : branch === 'void'
              ? 'amethyst_geode'
              : branch === 'nebula'
                ? 'bismuth_prism'
                : branch === 'chronos'
                  ? 'golden_dune_ring'
                  : branch === 'solar_forge'
                    ? 'ruby_crystalline'
                    : branch === 'pulsar_forge'
                      ? 'cyber_aurora'
                      : branch === 'bio_gaia'
                        ? 'emerald_jungle'
                        : branch === 'prism_matrix'
                          ? 'bismuth_prism'
                          : branch === 'crimson_titan'
                            ? 'ruby_crystalline'
                            : 'bismuth_prism';
      }
      return texBank.archetypes[arch];
    };

    // Helper to build a crisp, un-obscured star core (subtle rim, no blinding white fog sprite)
    const addStarCoreBundle = (
      coreRad: number,
      spotDark: number,
      flareStr: number,
      granScale: number,
      coronaScale = 1.13,
      haloOpacity = 0.28,
      lightPower = 38 + stage * 4.5,
    ): THREE.Group => {
      const bundleSpin = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(coreRad, 64, 64);
      const sMat = createHighDefStarMaterial({
        coreColor: colCore.getHex(),
        midColor: colMid.getHex(),
        rimColor: colRim.getHex(),
        spotDarkness: spotDark,
        flareStrength: flareStr,
        granuleScale: granScale,
      });
      const coreMesh = new THREE.Mesh(sGeo, sMat);
      bundleSpin.add(coreMesh);
      evGroup.add(bundleSpin);
      evGeos.push(sGeo);
      evMats.push(sMat);
      timeMats.push(sMat);

      const corGeo = new THREE.SphereGeometry(coreRad * coronaScale, 40, 40);
      const corMat = createPlanetAtmosphereMaterial(colRim.getHex(), 1.05 + stageNorm * 0.3, 2.65);
      evGroup.add(new THREE.Mesh(corGeo, corMat));
      evGeos.push(corGeo);
      evMats.push(corMat);

      if (haloOpacity > 0.02) {
        const haloMat = new THREE.SpriteMaterial({
          map: softSprite,
          color: colRim.getHex(),
          transparent: true,
          opacity: haloOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const haloSpr = new THREE.Sprite(haloMat);
        haloSpr.scale.set(coreRad * 2.55, coreRad * 2.55, 1);
        evGroup.add(haloSpr);
        evMats.push(haloMat);
      }

      return bundleSpin;
    };

    const stageTechTex = makeEngravedTechTexture(th.jetA, colRim.getHex(), evTexs);

    if (
      branch === 'pulsar_forge' ||
      branch === 'bio_gaia' ||
      branch === 'prism_matrix' ||
      branch === 'crimson_titan'
    ) {
      const glowHex = colRim.getHex();
      const midHex = colMid.getHex();
      const coreHex = colCore.getHex();
      const coreScale = 0.72 + stageNorm * 0.42;

      if (branch === 'pulsar_forge') {
        // Sao Neutron Từ Trường: Dipole Flux Arches, Helmholtz Gyro Coils, Tilted Lighthouse Cones
        if (stage <= 2) {
          const texSet = pickBranchPlanetSet('rocky');
          const sGeo = new THREE.SphereGeometry(r * 0.96, 56, 56);
          const sMat = new THREE.MeshStandardMaterial({
            map: texSet.map,
            bumpMap: texSet.bumpMap,
            bumpScale: 0.125,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.65 + stage * 0.25,
            metalness: 0.72,
            roughness: 0.28,
          });
          newSpinMesh = new THREE.Mesh(sGeo, sMat);
          evGroup.add(newSpinMesh);
          evGeos.push(sGeo);
          evMats.push(sMat);
        } else {
          newSpinMesh = addStarCoreBundle(
            r * coreScale * 0.86,
            0.08,
            1.35 + stageNorm * 0.5,
            7.2,
            1.14,
            0.26,
          );
        }

        // Magnetic dipole flux meridian arcs sweeping from North pole to South pole
        const arcCount = Math.min(12, 3 + Math.floor(stage * 0.55));
        const arcMat = createEnergyFilamentShaderMaterial(th.jetA, coreHex, 2.2 + stageNorm * 1.4, 0.82);
        evMats.push(arcMat);
        timeMats.push(arcMat);
        const arcPivot = new THREE.Group();
        const arcR = r * (1.28 + stageNorm * 0.62);
        for (let k = 0; k < arcCount; k++) {
          const ang = (k / arcCount) * Math.PI * 2;
          const pts: THREE.Vector3[] = [];
          for (let j = 0; j <= 18; j++) {
            const t = (j / 18) * Math.PI;
            const sinT = Math.sin(t);
            const rDip = r * 0.7 + arcR * sinT * sinT;
            const x = Math.cos(ang) * rDip * sinT;
            const z = Math.sin(ang) * rDip * sinT;
            const y = rDip * Math.cos(t) * 0.92;
            pts.push(new THREE.Vector3(x, y, z));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          const tGeo = new THREE.TubeGeometry(curve, 24, r * (0.022 + stageNorm * 0.015), 7, false);
          evGeos.push(tGeo);
          arcPivot.add(new THREE.Mesh(tGeo, arcMat));
        }
        evGroup.add(arcPivot);
        orbiters.push({ obj: arcPivot, speed: 0.55 + stageNorm * 0.35, axis: 'y' });

        // Multi-axis Helmholtz capacitor rings (stages 3+)
        if (stage >= 3) {
          const coilCount = stage >= 14 ? 3 : stage >= 7 ? 2 : 1;
          const coilMat = new THREE.MeshStandardMaterial({
            map: stageTechTex,
            color: th.jetB,
            emissive: new THREE.Color(th.jetA),
            emissiveIntensity: 0.72,
            metalness: 0.85,
            roughness: 0.22,
          });
          evMats.push(coilMat);
          for (let c = 0; c < coilCount; c++) {
            const cGeo = new THREE.TorusGeometry(r * (1.42 + c * 0.38), r * 0.048, 12, 56);
            const cMesh = new THREE.Mesh(cGeo, coilMat);
            const cPivot = new THREE.Group();
            cPivot.rotation.set(c === 0 ? Math.PI * 0.5 : c * 0.78, c * 0.62, 0.35 * c);
            cPivot.add(cMesh);
            evGroup.add(cPivot);
            evGeos.push(cGeo);
            orbiters.push({
              obj: cPivot,
              speed: (c % 2 === 0 ? 1 : -1) * (0.65 + c * 0.28),
              axis: c === 1 ? 'x' : 'z',
            });
          }
        }

        // Tilted Relativistic Pulsar Lighthouse Cones (stages 5+)
        if (stage >= 5) {
          const beamLen = r * (2.6 + stageNorm * 3.2);
          const coneGeo = new THREE.ConeGeometry(r * (0.28 + stageNorm * 0.24), beamLen, 24, 1, true);
          const coneMat = createPolarJetMaterial(th.jetA);
          evGeos.push(coneGeo);
          evMats.push(coneMat);
          timeMats.push(coneMat);

          const beamPivot = new THREE.Group();
          beamPivot.rotation.z = 0.68; // Magnetic axis tilted relative to spin!
          const northCone = new THREE.Mesh(coneGeo, coneMat);
          northCone.rotation.x = Math.PI;
          northCone.position.y = r * 0.75 + beamLen * 0.5;
          const southCone = new THREE.Mesh(coneGeo, coneMat);
          southCone.position.y = -(r * 0.75 + beamLen * 0.5);
          beamPivot.add(northCone, southCone);
          evGroup.add(beamPivot);
          orbiters.push({ obj: beamPivot, speed: 1.45, axis: 'y' });
        }

        // Orbiting dynamo capacitor nodes & synchrotron disk at higher tiers
        if (stage >= 8) {
          const satPivot = new THREE.Group();
          const satCount = Math.min(8, 2 + Math.floor((stage - 6) / 2));
          const satGeo = new THREE.OctahedronGeometry(r * 0.16, 0);
          const satMat = new THREE.MeshStandardMaterial({
            color: coreHex,
            emissive: new THREE.Color(th.jetA),
            emissiveIntensity: 1.15,
            metalness: 0.7,
            roughness: 0.2,
          });
          evGeos.push(satGeo);
          evMats.push(satMat);
          for (let i = 0; i < satCount; i++) {
            const a = (i / satCount) * Math.PI * 2;
            const m = new THREE.Mesh(satGeo, satMat);
            m.position.set(Math.cos(a) * r * 1.95, Math.sin(a * 2) * r * 0.22, Math.sin(a) * r * 1.95);
            satPivot.add(m);
          }
          evGroup.add(satPivot);
          orbiters.push({ obj: satPivot, speed: -0.82, axis: 'y' });
        }

        if (stage >= 10) {
          buildStageParticleRing(
            evGroup,
            460 + stage * 42,
            r * 1.35,
            r * (2.6 + stageNorm * 1.3),
            r * 0.26,
            th.jetA,
            glowHex,
            stage >= 15 ? 'spiral_3arm' : 'spiral_arms',
            0.52,
            1.6,
            0.22,
            -0.18,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
        if (stage >= 16) {
          buildDualPoleJetPlume(
            evGroup,
            r * 0.65,
            r * 5.6,
            th.jetA,
            th.jetB,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
      } else if (branch === 'bio_gaia') {
        // Cổ Thụ Sinh Quyển: Living Vine Trellises, Blooming Lotus Petal Crown, Giant DNA Double Helix & Spore Halo
        if (stage <= 2) {
          const texSet = pickBranchPlanetSet('ocean');
          const sGeo = new THREE.SphereGeometry(r, 56, 56);
          const sMat = new THREE.MeshStandardMaterial({
            map: texSet.map,
            bumpMap: texSet.bumpMap,
            bumpScale: 0.125,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.52 + stage * 0.22,
            roughness: 0.45,
            metalness: 0.14,
          });
          newSpinMesh = new THREE.Mesh(sGeo, sMat);
          evGroup.add(newSpinMesh);
          evGeos.push(sGeo);
          evMats.push(sMat);
        } else {
          newSpinMesh = addStarCoreBundle(
            r * coreScale * 0.9,
            0.12,
            1.1 + stageNorm * 0.4,
            5.8,
            1.15,
            0.28,
          );
        }

        // Woven living bioluminescent root/vine trellises wrapping the biosphere
        const vineCount = Math.min(8, 3 + Math.floor(stage / 3));
        const vineMat = createEnergyFilamentShaderMaterial(th.jetA, th.jetB, 1.35, 0.85);
        evMats.push(vineMat);
        timeMats.push(vineMat);
        const vinePivot = new THREE.Group();
        for (let v = 0; v < vineCount; v++) {
          const basePhase = (v / vineCount) * Math.PI * 2;
          const pts: THREE.Vector3[] = [];
          for (let j = 0; j <= 28; j++) {
            const t = (j / 28) * Math.PI;
            const twist = basePhase + t * 2.4;
            const rad = r * (1.06 + Math.sin(t * 3) * 0.16 + stageNorm * 0.24);
            pts.push(
              new THREE.Vector3(
                Math.cos(twist) * Math.sin(t) * rad,
                Math.cos(t) * rad * 1.15,
                Math.sin(twist) * Math.sin(t) * rad,
              ),
            );
          }
          const tGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, r * 0.032, 7, false);
          evGeos.push(tGeo);
          vinePivot.add(new THREE.Mesh(tGeo, vineMat));
        }
        evGroup.add(vinePivot);
        orbiters.push({ obj: vinePivot, speed: 0.34, axis: 'y' });

        // Blooming Lotus Petal Crown Arcs (stages 3+)
        if (stage >= 3) {
          const petalCount = Math.min(12, 4 + Math.floor(stage * 0.45));
          const petalMat = new THREE.MeshStandardMaterial({
            color: midHex,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.65,
            roughness: 0.32,
            metalness: 0.25,
            side: THREE.DoubleSide,
          });
          evMats.push(petalMat);
          const lotusCrown = new THREE.Group();
          const petalGeo = new THREE.SphereGeometry(r * 0.48, 16, 12);
          petalGeo.scale(0.45, 1.65, 0.14);
          evGeos.push(petalGeo);
          for (let p = 0; p < petalCount; p++) {
            const a = (p / petalCount) * Math.PI * 2;
            const petal = new THREE.Mesh(petalGeo, petalMat);
            const distP = r * (1.25 + stageNorm * 0.45);
            petal.position.set(Math.cos(a) * distP, 0, Math.sin(a) * distP);
            petal.rotation.y = -a + Math.PI * 0.5;
            petal.rotation.x = 0.58;
            lotusCrown.add(petal);
          }
          evGroup.add(lotusCrown);
          orbiters.push({ obj: lotusCrown, speed: -0.42, axis: 'y' });
        }

        // Giant Double-Helix Botanical Orbital Rings (stages 7+)
        if (stage >= 7) {
          const helixPivot = new THREE.Group();
          helixPivot.rotation.set(0.32, 0, -0.24);
          const helixMat = new THREE.MeshStandardMaterial({
            color: th.jetB,
            emissive: new THREE.Color(th.jetA),
            emissiveIntensity: 0.82,
            roughness: 0.28,
            metalness: 0.3,
          });
          evMats.push(helixMat);
          const helixR = r * (1.85 + stageNorm * 0.55);
          for (let strand = 0; strand < 2; strand++) {
            const pts: THREE.Vector3[] = [];
            const steps = 48;
            for (let j = 0; j <= steps; j++) {
              const a = (j / steps) * Math.PI * 2;
              const wave = Math.sin(a * 6 + strand * Math.PI) * r * 0.22;
              const rad = helixR + Math.cos(a * 6 + strand * Math.PI) * r * 0.16;
              pts.push(new THREE.Vector3(Math.cos(a) * rad, wave, Math.sin(a) * rad));
            }
            const hGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, r * 0.036, 8, true);
            evGeos.push(hGeo);
            helixPivot.add(new THREE.Mesh(hGeo, helixMat));
          }
          evGroup.add(helixPivot);
          orbiters.push({ obj: helixPivot, speed: 0.48, axis: 'y' });
        }

        // Floating Bioluminescent Spore Pods & 4-Arm Pollen Galaxy (stages 11+)
        if (stage >= 11) {
          const podGeo = new THREE.IcosahedronGeometry(r * 0.18, 1);
          const podMat = createVolumetricNebulaShellMaterial(th.jetA, th.jetB, 0.85);
          evGeos.push(podGeo);
          evMats.push(podMat);
          timeMats.push(podMat);
          const podGroup = new THREE.Group();
          const podCount = 6 + Math.floor((stage - 10) / 2);
          for (let i = 0; i < podCount; i++) {
            const a = (i / podCount) * Math.PI * 2;
            const pod = new THREE.Mesh(podGeo, podMat);
            pod.position.set(
              Math.cos(a) * r * 2.25,
              Math.sin(a * 3) * r * 0.55,
              Math.sin(a) * r * 2.25,
            );
            podGroup.add(pod);
          }
          evGroup.add(podGroup);
          orbiters.push({ obj: podGroup, speed: 0.36, axis: 'y' });

          buildStageParticleRing(
            evGroup,
            520 + stage * 45,
            r * 1.4,
            r * (2.8 + stageNorm * 1.2),
            r * 0.45,
            glowHex,
            th.jetB,
            stage >= 16 ? 'spiral_4arm' : 'spiral_arms',
            0.56,
            1.05,
            0.28,
            0.2,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
        if (stage >= 15) {
          const cageGeo = new THREE.IcosahedronGeometry(r * 1.65, 1);
          buildEdgeCageTubes(evGroup, cageGeo, r * 0.025, 1.12, th.jetA, th.jetB, 1.4, 0.72, evGeos, evMats, timeMats);
          cageGeo.dispose();
        }
      } else if (branch === 'prism_matrix') {
        // Ma Trận Lăng Kính: Faceted Mirror Crystal Core, Nested Platonic Antiprisms, Laser Lattice & Diffraction Halos
        if (stage <= 2) {
          const coreGeo = new THREE.OctahedronGeometry(r * 1.02, 0);
          const coreMat = new THREE.MeshPhysicalMaterial({
            color: coreHex,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.55 + stage * 0.2,
            metalness: 0.35,
            roughness: 0.08,
            clearcoat: 1.0,
            flatShading: true,
          });
          newSpinMesh = new THREE.Mesh(coreGeo, coreMat);
          evGroup.add(newSpinMesh);
          evGeos.push(coreGeo);
          evMats.push(coreMat);
        } else {
          newSpinMesh = addStarCoreBundle(
            r * coreScale * 0.78,
            0.06,
            1.45 + stageNorm * 0.5,
            6.5,
            1.15,
            0.3,
          );
          // Faceted crystal prism jacket around the star heart
          const prismJacketGeo = new THREE.IcosahedronGeometry(r * (1.02 + stageNorm * 0.18), 0);
          const prismJacketMat = new THREE.MeshPhysicalMaterial({
            color: glowHex,
            emissive: new THREE.Color(midHex),
            emissiveIntensity: 0.42,
            transparent: true,
            opacity: 0.45,
            metalness: 0.2,
            roughness: 0.06,
            flatShading: true,
          });
          const jacket = new THREE.Mesh(prismJacketGeo, prismJacketMat);
          newSpinMesh.add(jacket);
          evGeos.push(prismJacketGeo);
          evMats.push(prismJacketMat);
        }

        // Counter-rotating Triangular/Hexagonal Diffraction Frame Rings
        const frameCount = Math.min(4, 1 + Math.floor(stage / 5));
        const frameMat = createEnergyFilamentShaderMaterial(th.jetA, th.jetB, 2.4, 0.88);
        evMats.push(frameMat);
        timeMats.push(frameMat);
        for (let f = 0; f < frameCount; f++) {
          const segs = f % 2 === 0 ? 3 : 6;
          const fGeo = new THREE.TorusGeometry(r * (1.45 + f * 0.36), r * 0.036, 4, segs);
          const fMesh = new THREE.Mesh(fGeo, frameMat);
          const fPivot = new THREE.Group();
          fPivot.rotation.set(f * 0.65, f * 0.45, f * 0.72);
          fPivot.add(fMesh);
          evGroup.add(fPivot);
          evGeos.push(fGeo);
          orbiters.push({ obj: fPivot, speed: (f % 2 === 0 ? 1 : -1) * (0.7 + f * 0.2), axis: f % 2 === 0 ? 'y' : 'x' });
        }

        // Floating Mirror-Shard Pyramids & Refraction Laser Spokes (stages 4+)
        if (stage >= 4) {
          const shardCount = Math.min(10, 4 + Math.floor(stage * 0.35));
          const shardGeo = new THREE.TetrahedronGeometry(r * 0.24, 0);
          const shardMat = new THREE.MeshStandardMaterial({
            color: coreHex,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.9,
            metalness: 0.92,
            roughness: 0.1,
            flatShading: true,
          });
          const laserGeo = new THREE.CylinderGeometry(r * 0.014, r * 0.014, r * 1.65, 6);
          const laserMat = new THREE.MeshBasicMaterial({
            color: th.jetB,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          evGeos.push(shardGeo, laserGeo);
          evMats.push(shardMat, laserMat);

          const shardPivot = new THREE.Group();
          for (let i = 0; i < shardCount; i++) {
            const a = (i / shardCount) * Math.PI * 2;
            const yOff = ((i % 3) - 1) * r * 0.48;
            const distS = r * (1.75 + stageNorm * 0.45);
            const shard = new THREE.Mesh(shardGeo, shardMat);
            shard.position.set(Math.cos(a) * distS, yOff, Math.sin(a) * distS);
            shard.lookAt(0, 0, 0);
            shardPivot.add(shard);

            const beam = new THREE.Mesh(laserGeo, laserMat);
            beam.position.copy(shard.position).multiplyScalar(0.5);
            beam.quaternion.setFromUnitVectors(_unitY, shard.position.clone().normalize());
            shardPivot.add(beam);
          }
          evGroup.add(shardPivot);
          orbiters.push({ obj: shardPivot, speed: -0.58, axis: 'y' });
        }

        // Nested Tesseract Wire Cage & Diffraction Particle Halo (stages 10+)
        if (stage >= 10) {
          const cubeGeo = new THREE.BoxGeometry(r * 2.1, r * 2.1, r * 2.1);
          const cageA = buildEdgeCageTubes(evGroup, cubeGeo, r * 0.024, 1.06, th.jetA, coreHex, 1.8, 0.8, evGeos, evMats, timeMats);
          cubeGeo.dispose();
          orbiters.push({ obj: cageA, speed: 0.44, axis: 'x' });

          buildStageParticleRing(
            evGroup,
            500 + stage * 42,
            r * 1.3,
            r * (2.9 + stageNorm * 1.1),
            r * 0.35,
            th.jetA,
            th.jetB,
            stage >= 15 ? 'figure_eight' : 'spiral_3arm',
            0.52,
            1.4,
            0.32,
            -0.24,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
        if (stage >= 16) {
          buildDualPoleJetPlume(
            evGroup,
            r * 0.62,
            r * 5.8,
            th.jetA,
            th.jetB,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
      } else {
        // crimson_titan — Huyết Tinh Phản Vật Chất: Serrated Spiked Armor Belts, Counter-Rotating Saw Blades, Siege Pylons & Antimatter Jets
        if (stage <= 2) {
          const texSet = pickBranchPlanetSet('rocky');
          const sGeo = new THREE.SphereGeometry(r, 56, 56);
          const sMat = new THREE.MeshStandardMaterial({
            map: texSet.map,
            bumpMap: texSet.bumpMap,
            bumpScale: 0.16,
            emissive: new THREE.Color(glowHex),
            emissiveIntensity: 0.72 + stage * 0.28,
            metalness: 0.58,
            roughness: 0.38,
          });
          newSpinMesh = new THREE.Mesh(sGeo, sMat);
          evGroup.add(newSpinMesh);
          evGeos.push(sGeo);
          evMats.push(sMat);
        } else {
          newSpinMesh = addStarCoreBundle(
            r * coreScale * 0.88,
            0.22,
            1.65 + stageNorm * 0.55,
            8.2,
            1.14,
            0.32,
          );
        }

        // Heavy Serrated Iron/Obsidian Saw-Blade Armor Rings
        const ringTiers = stage >= 12 ? 2 : 1;
        const armorSteelMat = new THREE.MeshStandardMaterial({
          map: stageTechTex,
          color: 0x1e1b2e,
          emissive: new THREE.Color(glowHex),
          emissiveIntensity: 0.45 + stageNorm * 0.45,
          metalness: 0.88,
          roughness: 0.28,
        });
        const spikeMat = new THREE.MeshStandardMaterial({
          color: th.jetB,
          emissive: new THREE.Color(th.jetA),
          emissiveIntensity: 0.95,
          metalness: 0.72,
          roughness: 0.22,
        });
        evMats.push(armorSteelMat, spikeMat);

        const spikeCount = Math.min(18, 6 + stage);
        const spikeGeo = new THREE.ConeGeometry(r * 0.13, r * (0.48 + stageNorm * 0.35), 4);
        evGeos.push(spikeGeo);

        for (let rt = 0; rt < ringTiers; rt++) {
          const sawR = r * (1.42 + rt * 0.54);
          const sawBeltGeo = new THREE.TorusGeometry(sawR, r * 0.08, 8, 42);
          evGeos.push(sawBeltGeo);
          const sawPivot = new THREE.Group();
          sawPivot.rotation.set(rt === 0 ? 0.22 : -0.45, 0, rt === 0 ? -0.18 : 0.38);
          const beltMesh = new THREE.Mesh(sawBeltGeo, armorSteelMat);
          beltMesh.rotation.x = Math.PI * 0.5;
          sawPivot.add(beltMesh);

          for (let sp = 0; sp < spikeCount; sp++) {
            const a = (sp / spikeCount) * Math.PI * 2;
            const tooth = new THREE.Mesh(spikeGeo, spikeMat);
            tooth.position.set(Math.cos(a) * (sawR + r * 0.18), 0, Math.sin(a) * (sawR + r * 0.18));
            tooth.rotation.z = -Math.PI * 0.5;
            tooth.rotation.y = -a;
            sawPivot.add(tooth);
          }
          evGroup.add(sawPivot);
          orbiters.push({ obj: sawPivot, speed: (rt % 2 === 0 ? 1 : -1) * (0.68 + rt * 0.25), axis: 'y' });
        }

        // Orbiting Siege Bastion Monolith Towers (stages 6+)
        if (stage >= 6) {
          const pylonCount = Math.min(8, 3 + Math.floor((stage - 4) / 2));
          const pylonGeo = new THREE.BoxGeometry(r * 0.2, r * (0.95 + stageNorm * 0.55), r * 0.2);
          evGeos.push(pylonGeo);
          const bastionPivot = new THREE.Group();
          for (let p = 0; p < pylonCount; p++) {
            const a = (p / pylonCount) * Math.PI * 2;
            const pylon = new THREE.Mesh(pylonGeo, armorSteelMat);
            pylon.position.set(Math.cos(a) * r * 1.95, 0, Math.sin(a) * r * 1.95);
            pylon.rotation.y = -a;
            pylon.rotation.z = 0.28;
            bastionPivot.add(pylon);
          }
          evGroup.add(bastionPivot);
          orbiters.push({ obj: bastionPivot, speed: -0.46, axis: 'y' });
        }

        // Violent Antimatter Accretion Maelstrom & Twin Polar Lances (stages 10+)
        if (stage >= 10) {
          buildVolumetricPlasmaBelt(
            evGroup,
            r * 1.15,
            r * (3.1 + stageNorm * 0.9),
            r * 0.22,
            th.jetA,
            midHex,
            4,
            0.78,
            1.7,
            0.18,
            0.14,
            evGeos,
            evMats,
            timeMats,
            orbiters,
          );
          buildStageParticleRing(
            evGroup,
            560 + stage * 45,
            r * 1.25,
            r * (3.2 + stageNorm * 1.1),
            r * 0.36,
            glowHex,
            th.jetB,
            stage >= 15 ? 'spiral_4arm' : 'spiral_arms',
            0.56,
            1.5,
            0.18,
            0.14,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
        if (stage >= 15) {
          buildDualPoleJetPlume(
            evGroup,
            r * 0.72,
            r * 6.4,
            th.jetA,
            th.jetB,
            evGeos,
            evMats,
            timeMats,
            pixelMats,
            orbiters,
          );
        }
      }
    } else if (stage === 1) {
      // CẤP 1: Địa Cầu Rạn Nứt & Đai Mảnh Thiên Thạch Kép
      const texSet = pickBranchPlanetSet('rocky');
      const glowHex = colRim.getHex();

      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.145,
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: texSet.emissiveMap ? 2.1 : 0.42,
        roughness: 0.68,
        metalness: 0.16,
      });
      newSpinMesh = new THREE.Mesh(sGeo, sMat);
      evGroup.add(newSpinMesh);
      evGeos.push(sGeo);
      evMats.push(sMat);

      const atGeo = new THREE.SphereGeometry(r * 1.09, 40, 40);
      const atMat = createPlanetAtmosphereMaterial(glowHex, 1.1, 2.8);
      evGroup.add(new THREE.Mesh(atGeo, atMat));
      evGeos.push(atGeo);
      evMats.push(atMat);

      const rockPivotA = new THREE.Group();
      rockPivotA.rotation.set(0.24, 0, -0.18);
      const rockPivotB = new THREE.Group();
      rockPivotB.rotation.set(-0.36, 0.5, 0.28);
      const rockGeo = createSculptedAsteroidGeometry(stage + body.id.length * 7, 1.25, 0.72, 1.08);
      const rockMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.105,
        color: branch === 'crystal' ? 0xa5f3fc : 0xb8b2ac,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: 0.52,
        roughness: 0.52,
        metalness: 0.34,
      });
      evGeos.push(rockGeo);
      evMats.push(rockMat);
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2;
        const m = new THREE.Mesh(rockGeo, rockMat);
        const dist = r * (1.42 + (k % 3) * 0.2);
        m.scale.setScalar(r * (0.11 + (k % 3) * 0.036));
        m.position.set(Math.cos(ang) * dist, ((k % 3) - 1) * r * 0.14, Math.sin(ang) * dist);
        m.rotation.set(k * 0.8, k * 1.1, 0.3);
        if (k % 2 === 0) rockPivotA.add(m);
        else rockPivotB.add(m);
      }
      evGroup.add(rockPivotA, rockPivotB);
      orbiters.push({ obj: rockPivotA, speed: 1.35 }, { obj: rockPivotB, speed: -1.05 });

      buildStageParticleRing(
        evGroup,
        360,
        r * 1.32,
        r * 2.15,
        r * 0.28,
        glowHex,
        th.jetA,
        'flat_disk',
        0.38,
        1.45,
        0.24,
        -0.18,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 2) {
      // CẤP 2: Thế Giới Đại Dương Bóng Gương, Vỏ Mây Xoáy & Cực Quang 3D Hai Đầu
      const texSet = pickBranchPlanetSet('ocean');
      const glowHex = colRim.getHex();

      const spinGroup = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = new THREE.MeshPhysicalMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.092,
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: texSet.emissiveMap ? 1.2 : 0.25,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      });
      spinGroup.add(new THREE.Mesh(sGeo, sMat));
      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;
      evGeos.push(sGeo);
      evMats.push(sMat);

      // Procedural swirling hurricane cloud shell
      const cloudCanvas = document.createElement('canvas');
      cloudCanvas.width = 512;
      cloudCanvas.height = 256;
      const cCtx = cloudCanvas.getContext('2d')!;
      cCtx.clearRect(0, 0, 512, 256);
      for (let i = 0; i < 42; i++) {
        const cx = (i * 97) % 512;
        const cy = 28 + ((i * 61) % 200);
        const rw = 26 + (i % 5) * 16;
        const rh = 7 + (i % 4) * 4;
        const g = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rw);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
        cCtx.fillStyle = g;
        cCtx.beginPath();
        cCtx.ellipse(cx, cy, rw, rh, 0.25, 0, Math.PI * 2);
        cCtx.fill();
      }
      const cloudTex = new THREE.CanvasTexture(cloudCanvas);
      cloudTex.colorSpace = THREE.SRGBColorSpace;
      cloudTex.anisotropy = maxAniso;
      cloudTex.wrapS = THREE.RepeatWrapping;
      evTexs.push(cloudTex);

      const cloudGeo = new THREE.SphereGeometry(r * 1.06, 48, 48);
      const cloudMat = new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        roughness: 0.85,
      });
      const cloudSpin = new THREE.Mesh(cloudGeo, cloudMat);
      evGroup.add(cloudSpin);
      evGeos.push(cloudGeo);
      evMats.push(cloudMat);
      orbiters.push({ obj: cloudSpin, speed: 0.75, axis: 'y' });

      // Animated rippling 3D magnetic polar aurora curtains (replaces flat cylinder)
      const auroraGeo = new THREE.CylinderGeometry(r * 0.88, r * 0.44, r * 0.56, 48, 12, true);
      const auroraMat = createAuroraCurtainShaderMaterial(th.jetA, glowHex);
      evGeos.push(auroraGeo);
      evMats.push(auroraMat);
      timeMats.push(auroraMat);
      for (const sign of [1, -1]) {
        const crown = new THREE.Mesh(auroraGeo, auroraMat);
        crown.position.y = sign * r * 1.06;
        if (sign < 0) crown.rotation.x = Math.PI;
        evGroup.add(crown);
      }

      // 2 Detailed Icy Moons + delicate 3D ice-dust halo belt
      const moonPivot = new THREE.Group();
      const moonGeo = new THREE.SphereGeometry(r * 0.145, 24, 24);
      const moonMat = new THREE.MeshPhysicalMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.092,
        color: 0xe2e8f0,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: 0.42,
        roughness: 0.24,
        clearcoat: 0.7,
      });
      evGeos.push(moonGeo);
      evMats.push(moonMat);
      for (let m = 0; m < 2; m++) {
        const moon = new THREE.Mesh(moonGeo, moonMat);
        const a = m * Math.PI + 0.4;
        moon.position.set(
          Math.cos(a) * r * (1.72 + m * 0.35),
          (m === 0 ? 1 : -1) * r * 0.22,
          Math.sin(a) * r * (1.72 + m * 0.35),
        );
        moonPivot.add(moon);
      }
      evGroup.add(moonPivot);
      orbiters.push({ obj: moonPivot, speed: -1.15, axis: 'y' });

      buildStageParticleRing(
        evGroup,
        300,
        r * 1.48,
        r * 2.24,
        r * 0.24,
        th.jetA,
        glowHex,
        'flat_disk',
        0.32,
        1.15,
        0.12,
        -0.08,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 3) {
      // CẤP 3: Khí Khổng Lồ Dẹt Vành Đai Thể Tích Kép 3D & 3 Mặt Trăng Dẫn Đường
      const isIce = branch === 'crystal';
      const bodyMap = pickBranchPlanetSet('gas').map;
      const atmoHex = colRim.getHex();

      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = new THREE.MeshStandardMaterial({
        map: bodyMap,
        roughness: isIce ? 0.34 : 0.52,
        metalness: 0.12,
        emissive: new THREE.Color(atmoHex),
        emissiveIntensity: 0.38,
      });
      const gasBody = new THREE.Mesh(sGeo, sMat);
      gasBody.scale.set(1.12, 0.88, 1.12);
      newSpinMesh = gasBody;
      evGroup.add(gasBody);
      evGeos.push(sGeo);
      evMats.push(sMat);

      const atGeo = new THREE.SphereGeometry(r * 1.09, 40, 40);
      const atMat = createPlanetAtmosphereMaterial(atmoHex, 0.95, 2.9);
      const atMesh = new THREE.Mesh(atGeo, atMat);
      atMesh.scale.set(1.12, 0.88, 1.12);
      evGroup.add(atMesh);
      evGeos.push(atGeo);
      evMats.push(atMat);

      // Replace flat RingGeometry with twin volumetric 3D biconvex Lathe plasma/ice belts + 3D ice-chunk vortex
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.32,
        r * 2.18,
        r * 0.095,
        atmoHex,
        colCore.getHex(),
        0,
        0.74,
        1.55,
        -0.36,
        0.22,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildVolumetricPlasmaBelt(
        evGroup,
        r * 2.26,
        r * 3.02,
        r * 0.115,
        th.jetA,
        atmoHex,
        0,
        0.62,
        -1.15,
        0.44,
        -0.3,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        evGroup,
        1050,
        r * 1.34,
        r * 3.05,
        r * 0.26,
        colCore.getHex(),
        atmoHex,
        'flat_disk',
        0.4,
        1.8,
        -0.36,
        0.22,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );

      const moonPivot = new THREE.Group();
      const moonGeo = createSculptedAsteroidGeometry(31 + stage * 3, 1.05, 0.9, 1.02);
      const moonMat = new THREE.MeshStandardMaterial({
        map: bodyMap,
        color: colCore.getHex(),
        emissive: new THREE.Color(atmoHex),
        emissiveIntensity: 0.55,
        roughness: 0.36,
      });
      evGeos.push(moonGeo);
      evMats.push(moonMat);
      for (let m = 0; m < 3; m++) {
        const moon = new THREE.Mesh(moonGeo, moonMat);
        const ang = (m / 3) * Math.PI * 2;
        const d = r * (2.15 + m * 0.42);
        moon.scale.setScalar(r * 0.14);
        moon.position.set(Math.cos(ang) * d, (m % 2 === 0 ? 1 : -1) * r * 0.2, Math.sin(ang) * d);
        moonPivot.add(moon);
      }
      evGroup.add(moonPivot);
      orbiters.push({ obj: moonPivot, speed: -1.15 });
    } else if (stage === 4) {
      // CẤP 4: Tinh Cầu Pha Lê Đa Diện, Lồng Năng Lượng Ống Cong & 8 Gai Tinh Thể
      const spinGroup = new THREE.Group();
      const innerGeo = new THREE.SphereGeometry(r * 0.72, 32, 32);
      const innerMat = new THREE.MeshStandardMaterial({
        color: colCore.getHex(),
        emissive: colRim.getHex(),
        emissiveIntensity: 1.45,
        roughness: 0.2,
      });
      spinGroup.add(new THREE.Mesh(innerGeo, innerMat));
      evGeos.push(innerGeo);
      evMats.push(innerMat);

      const shellGeo = new THREE.IcosahedronGeometry(r * 1.04, 1);
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: colMid.getHex(),
        emissiveMap: stageTechTex,
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: 0.55,
        flatShading: true,
        roughness: 0.12,
        metalness: 0.72,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        iridescence: 0.88,
        transparent: true,
        opacity: 0.9,
      });
      spinGroup.add(new THREE.Mesh(shellGeo, shellMat));
      evGeos.push(shellGeo);
      evMats.push(shellMat);

      // Curved 3D TubeGeometry plasma lattice cage instead of flat wireframe
      const wireBaseGeo = new THREE.IcosahedronGeometry(r * 1.26, 0);
      const cageSpin = buildEdgeCageTubes(
        spinGroup,
        wireBaseGeo,
        r * 0.022,
        1.07,
        colCore.getHex(),
        th.jetA,
        2.5,
        0.86,
        evGeos,
        evMats,
        timeMats,
      );
      wireBaseGeo.dispose();
      orbiters.push({ obj: cageSpin, speed: -0.75, axis: 'y' });

      const auraGeo4 = new THREE.SphereGeometry(r * 1.32, 36, 36);
      const auraMat4 = createPlanetAtmosphereMaterial(th.jetA, 0.95, 2.25);
      evGroup.add(new THREE.Mesh(auraGeo4, auraMat4));
      evGeos.push(auraGeo4);
      evMats.push(auraMat4);

      const spireGeo = new THREE.ConeGeometry(r * 0.17, r * 0.92, 6);
      const spireMat = new THREE.MeshPhysicalMaterial({
        color: colCore.getHex(),
        emissiveMap: stageTechTex,
        emissive: new THREE.Color(th.jetA),
        emissiveIntensity: 0.92,
        flatShading: true,
        roughness: 0.1,
        metalness: 0.74,
        clearcoat: 1.0,
        iridescence: 0.9,
      });
      evGeos.push(spireGeo);
      evMats.push(spireMat);

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            _vec3A.set(sx, sy, sz).normalize();
            const spire = new THREE.Mesh(spireGeo, spireMat);
            spire.position.copy(_vec3A).multiplyScalar(r * 1.22);
            spire.quaternion.setFromUnitVectors(_unitY, _vec3A);
            spinGroup.add(spire);
          }
        }
      }

      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;

      buildStageParticleRing(
        evGroup,
        540,
        r * 1.35,
        r * 2.45,
        r * 0.45,
        colCore.getHex(),
        th.jetA,
        'flat_disk',
        0.38,
        1.45,
        0.22,
        -0.18,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 5) {
      // CẤP 5: Thế Giới Xuyến Synestia (Hành tinh hình Bánh Vòng Donus Vũ Trụ + Lõi Plasma & Mây Khí Nóng)
      const texSet = pickBranchPlanetSet('rocky');
      const spinGroup = new THREE.Group();
      spinGroup.rotation.set(0.32, 0, -0.2);

      const torusGeo = new THREE.TorusGeometry(r * 0.96, r * 0.44, 36, 72);
      const torusMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.125,
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: texSet.emissiveMap ? 1.85 : 0.45,
        roughness: 0.46,
        metalness: 0.24,
      });
      const torusBody = new THREE.Mesh(torusGeo, torusMat);
      torusBody.rotation.x = Math.PI / 2;
      spinGroup.add(torusBody);
      evGeos.push(torusGeo);
      evMats.push(torusMat);

      // Animated high-def star ember inside the donut hole + plasma belt
      const centerGeo = new THREE.SphereGeometry(r * 0.3, 36, 36);
      const centerMat = createHighDefStarMaterial({
        coreColor: colCore.getHex(),
        midColor: colMid.getHex(),
        rimColor: th.jetA,
        spotDarkness: 0.14,
        flareStrength: 1.4,
        granuleScale: 10.0,
      });
      spinGroup.add(new THREE.Mesh(centerGeo, centerMat));
      evGeos.push(centerGeo);
      evMats.push(centerMat);
      timeMats.push(centerMat);

      const innerBandGeo = new THREE.TorusGeometry(r * 0.46, r * 0.032, 12, 48);
      const innerBandMat = createEnergyFilamentShaderMaterial(th.jetA, colCore.getHex(), 3.2, 0.88);
      const innerBand = new THREE.Mesh(innerBandGeo, innerBandMat);
      innerBand.rotation.x = Math.PI / 2;
      spinGroup.add(innerBand);
      evGeos.push(innerBandGeo);
      evMats.push(innerBandMat);
      timeMats.push(innerBandMat);

      // Volumetric swirling vapor envelope around the synestia torus
      const rimGeo = new THREE.TorusGeometry(r * 0.96, r * 0.54, 28, 64);
      const rimMat = createVolumetricNebulaShellMaterial(th.jetA, colRim.getHex(), 0.46);
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.rotation.x = Math.PI / 2;
      spinGroup.add(rimMesh);
      evGeos.push(rimGeo);
      evMats.push(rimMat);
      timeMats.push(rimMat);

      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;

      buildStageParticleRing(
        evGroup,
        780,
        r * 1.38,
        r * 2.9,
        r * 0.38,
        colRim.getHex(),
        th.jetA,
        'spiral_arms',
        0.5,
        1.95,
        0.32,
        -0.2,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 6) {
      // CẤP 6: Hành Tinh Vỏ Tách Đôi Lộ Lõi Nóng Chảy + Mạch Magma Phun Trào 3D
      const texSet = pickBranchPlanetSet('rocky');
      const coreSpin = addStarCoreBundle(r * 0.62, 0.2, 1.35, 9.5, 1.14, 0.24, 52);
      newSpinMesh = coreSpin;

      const shellPivot = new THREE.Group();
      const plateMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.145,
        emissive: new THREE.Color(colMid.getHex()),
        emissiveIntensity: 0.42,
        roughness: 0.62,
        metalness: 0.22,
        side: THREE.DoubleSide,
      });
      const tendonMat = createEnergyFilamentShaderMaterial(colRim.getHex(), th.jetB, 3.2, 0.9);
      evMats.push(plateMat, tendonMat);
      timeMats.push(tendonMat);

      // 3 curved separated continental crust segments + arched glowing magma tendrils connecting to core
      const chunkConfigs = [
        { phiS: 0.15, phiL: 1.55, thetaS: 0.28, thetaL: 1.45, ox: 0.26, oy: 0.15, oz: 0.18 },
        { phiS: 2.25, phiL: 1.6, thetaS: 0.55, thetaL: 1.5, ox: -0.28, oy: 0.06, oz: 0.22 },
        { phiS: 4.35, phiL: 1.5, thetaS: 1.05, thetaL: 1.4, ox: 0.09, oy: -0.25, oz: -0.25 },
      ];
      for (let i = 0; i < chunkConfigs.length; i++) {
        const ck = chunkConfigs[i];
        const pGeo = new THREE.SphereGeometry(r * 1.16, 28, 28, ck.phiS, ck.phiL, ck.thetaS, ck.thetaL);
        const plate = new THREE.Mesh(pGeo, plateMat);
        plate.position.set(ck.ox * r, ck.oy * r, ck.oz * r);
        shellPivot.add(plate);
        evGeos.push(pGeo);

        const dir = new THREE.Vector3(ck.ox, ck.oy, ck.oz).normalize();
        const mid = dir.clone().multiplyScalar(r * 0.92).add(new THREE.Vector3(0, r * 0.18 * (i % 2 === 0 ? 1 : -1), 0));
        const tendonCurve = new THREE.CatmullRomCurve3([
          dir.clone().multiplyScalar(r * 0.54),
          mid,
          dir.clone().multiplyScalar(r * 1.24),
        ]);
        const tendonGeo = new THREE.TubeGeometry(tendonCurve, 20, r * 0.055, 8, false);
        evGeos.push(tendonGeo);
        shellPivot.add(new THREE.Mesh(tendonGeo, tendonMat));
      }

      evGroup.add(shellPivot);
      orbiters.push({ obj: shellPivot, speed: -0.78, axis: 'y' });

      buildStageParticleRing(
        evGroup,
        640,
        r * 0.88,
        r * 2.55,
        r * 0.52,
        colRim.getHex(),
        th.jetB,
        'spiral_arms',
        0.44,
        1.55,
        0.2,
        -0.14,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 7) {
      // CẤP 7: Song Tinh Khóa Triều & Cầu Xoắn Plasma Kép + Bầu Khí Quyển Chung
      const texA = pickBranchPlanetSet('rocky');
      const texB = pickBranchPlanetSet('crystal');
      const binarySpin = new THREE.Group();
      evGroup.add(binarySpin);
      newSpinMesh = binarySpin;

      const sep = r * 1.05;
      const aGeo = new THREE.SphereGeometry(r * 0.7, 48, 48);
      const aMat = new THREE.MeshStandardMaterial({
        map: texA.map,
        bumpMap: texA.bumpMap,
        bumpScale: 0.125,
        emissiveMap: texA.emissiveMap ?? null,
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: texA.emissiveMap ? 1.8 : 0.4,
        roughness: 0.5,
        metalness: 0.2,
      });
      const planetA = new THREE.Mesh(aGeo, aMat);
      planetA.position.set(sep, 0, 0);
      binarySpin.add(planetA);

      const bGeo = new THREE.SphereGeometry(r * 0.54, 48, 48);
      const bMat = new THREE.MeshStandardMaterial({
        map: texB.map,
        bumpMap: texB.bumpMap,
        bumpScale: 0.105,
        emissive: new THREE.Color(th.jetA),
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.45,
      });
      const planetB = new THREE.Mesh(bGeo, bMat);
      planetB.position.set(-sep * 1.15, 0, 0);
      binarySpin.add(planetB);

      // Twin helical glowing plasma siphon bridges linking the binary planets
      const bridgeCurveA = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sep * 0.55, 0, 0),
        new THREE.Vector3(0, r * 0.24, r * 0.16),
        new THREE.Vector3(-sep * 0.72, 0, 0),
      ]);
      const bridgeCurveB = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sep * 0.55, 0, 0),
        new THREE.Vector3(0, -r * 0.24, -r * 0.16),
        new THREE.Vector3(-sep * 0.72, 0, 0),
      ]);
      const bridgeGeoA = new THREE.TubeGeometry(bridgeCurveA, 28, r * 0.09, 12, false);
      const bridgeGeoB = new THREE.TubeGeometry(bridgeCurveB, 28, r * 0.07, 12, false);
      const bridgeMat = createEnergyFilamentShaderMaterial(th.jetA, colCore.getHex(), 3.6, 0.92);
      binarySpin.add(new THREE.Mesh(bridgeGeoA, bridgeMat), new THREE.Mesh(bridgeGeoB, bridgeMat));
      timeMats.push(bridgeMat);

      // Shared translucent volumetric tidal gas envelope
      const envGeo = new THREE.SphereGeometry(r * 1.75, 36, 36);
      const envMat = createVolumetricNebulaShellMaterial(colRim.getHex(), th.jetA, 0.24);
      const envMesh = new THREE.Mesh(envGeo, envMat);
      envMesh.scale.set(1.38, 0.76, 0.85);
      binarySpin.add(envMesh);
      timeMats.push(envMat);

      evGeos.push(aGeo, bGeo, bridgeGeoA, bridgeGeoB, envGeo);
      evMats.push(aMat, bMat, bridgeMat, envMat);

      buildStageParticleRing(
        binarySpin,
        640,
        r * 0.65,
        r * 2.45,
        r * 0.34,
        colRim.getHex(),
        th.jetA,
        'figure_eight',
        0.48,
        0.0,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
      orbiters.push({ obj: binarySpin, speed: 1.75, axis: 'y' });
    } else if (stage === 8) {
      // CẤP 8: Khối Lập Phương Vũ Trụ & Khung Ống Dẫn Lượng Tử 3D
      const spinGroup = new THREE.Group();
      const boxGeo = new THREE.BoxGeometry(r * 1.48, r * 1.48, r * 1.48);
      const boxMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.15,
        metalness: 0.78,
        roughness: 0.22,
      });
      spinGroup.add(new THREE.Mesh(boxGeo, boxMat));
      evGeos.push(boxGeo);
      evMats.push(boxMat);

      // Replace wireframe BoxGeometry with real 3D curved TubeGeometry quantum struts
      const outerBaseGeo = new THREE.BoxGeometry(r * 2.02, r * 2.02, r * 2.02);
      const cageSpin = buildEdgeCageTubes(
        spinGroup,
        outerBaseGeo,
        r * 0.032,
        1.05,
        th.jetB,
        th.jetA,
        2.6,
        0.9,
        evGeos,
        evMats,
        timeMats,
      );
      outerBaseGeo.dispose();
      orbiters.push({ obj: cageSpin, speed: -0.9, axis: 'x' });

      // Translucent holographic force-field sphere
      const fieldGeo8 = new THREE.SphereGeometry(r * 1.42, 36, 36);
      const fieldMat8 = createPlanetAtmosphereMaterial(th.jetB, 0.95, 2.35);
      evGroup.add(new THREE.Mesh(fieldGeo8, fieldMat8));
      evGeos.push(fieldGeo8);
      evMats.push(fieldMat8);

      // 8 Textured glowing corner quantum nodes
      const cornerGeo = new THREE.OctahedronGeometry(r * 0.2, 0);
      const cornerMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        emissive: new THREE.Color(colCore.getHex()),
        emissiveIntensity: 1.5,
        metalness: 0.86,
        roughness: 0.16,
      });
      evGeos.push(cornerGeo);
      evMats.push(cornerMat);
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const corner = new THREE.Mesh(cornerGeo, cornerMat);
            corner.position.set(sx * r * 1.01, sy * r * 1.01, sz * r * 1.01);
            cageSpin.add(corner);
          }
        }
      }

      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;

      buildStageParticleRing(
        evGroup,
        560,
        r * 1.38,
        r * 2.75,
        r * 0.44,
        th.jetA,
        th.jetB,
        'flat_disk',
        0.4,
        1.35,
        0.28,
        -0.24,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 9) {
      // CẤP 9: Tiền Sao & Đĩa Bồi Tụ Thể Tích Xoắn Ốc 3D Rộng
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(0.42, 0, -0.28);
      evGroup.add(tiltGroup);

      const spinGroup = addStarCoreBundle(r * 0.56, 0.22, 1.35, 10.2, 1.14, 0.26, 62);
      newSpinMesh = spinGroup;

      buildVolumetricPlasmaBelt(
        tiltGroup,
        r * 0.92,
        r * 3.25,
        r * 0.18,
        colCore.getHex(),
        th.jetA,
        2,
        0.72,
        1.9,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        tiltGroup,
        1150,
        r * 0.95,
        r * 3.6,
        r * 0.36,
        colCore.getHex(),
        th.jetA,
        'spiral_arms',
        0.56,
        2.35,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 10) {
      // CẤP 10: Hằng Tinh Quang Cầu & 6 Vòng Lửa Từ Trường Chảy Động
      const spinGroup = addStarCoreBundle(r * 0.94, 0.42, 1.35, 9.4, 1.13, 0.24, 66);
      newSpinMesh = spinGroup;

      const archGeo = new THREE.TorusGeometry(r * 0.56, r * 0.068, 16, 48, Math.PI);
      const archMat = createEnergyFilamentShaderMaterial(th.jetB, colRim.getHex(), 3.4, 0.92);
      evGeos.push(archGeo);
      evMats.push(archMat);
      timeMats.push(archMat);
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(Math.cos(ang) * r * 0.92, (k % 2 === 0 ? 1 : -1) * r * 0.26, Math.sin(ang) * r * 0.92);
        arch.rotation.set(k * 0.52, -ang, Math.PI * 0.14);
        spinGroup.add(arch);
      }

      buildStageParticleRing(
        evGroup,
        680,
        r * 1.18,
        r * 2.65,
        r * 0.42,
        th.jetB,
        colRim.getHex(),
        'spiral_arms',
        0.46,
        1.75,
        0.22,
        -0.16,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 11) {
      // CẤP 11: Sao Xung Pulsar Nghiêng, Vòng Lực Từ Động & Tia Cực Hyperbolic
      const tiltWrap = new THREE.Group();
      tiltWrap.rotation.set(0.54, 0, -0.34);
      evGroup.add(tiltWrap);

      const corePivot = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(r * 0.54, 56, 56);
      const sMat = createHighDefStarMaterial({
        coreColor: 0xffffff,
        midColor: th.jetA,
        rimColor: colRim.getHex(),
        spotDarkness: 0.26,
        flareStrength: 1.5,
        granuleScale: 11.5,
      });
      corePivot.add(new THREE.Mesh(sGeo, sMat));
      tiltWrap.add(corePivot);
      evGeos.push(sGeo);
      evMats.push(sMat);
      timeMats.push(sMat);

      // 3 Animated magnetic dipole plasma field lobes
      const fieldGeo = new THREE.TorusGeometry(r * 1.14, r * 0.042, 14, 72);
      const fieldMat = createEnergyFilamentShaderMaterial(colRim.getHex(), th.jetB, 3.6, 0.86);
      evGeos.push(fieldGeo);
      evMats.push(fieldMat);
      timeMats.push(fieldMat);
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI;
        const loop = new THREE.Mesh(fieldGeo, fieldMat);
        loop.rotation.y = ang;
        loop.position.set(Math.cos(ang) * r * 0.58, 0, -Math.sin(ang) * r * 0.58);
        corePivot.add(loop);
      }

      buildVolumetricPlasmaBelt(
        tiltWrap,
        r * 0.88,
        r * 2.08,
        r * 0.11,
        th.jetA,
        colRim.getHex(),
        2,
        0.6,
        2.5,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        tiltWrap,
        720,
        r * 0.92,
        r * 2.4,
        r * 0.34,
        th.jetA,
        th.jetB,
        'spiral_arms',
        0.44,
        2.8,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );

      buildDualPoleJetPlume(
        corePivot,
        r * 0.54,
        r * 6.2,
        th.jetA,
        th.jetB,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );

      newSpinMesh = corePivot;
    } else if (stage === 12) {
      // CẤP 12: Siêu Khổng Lồ Dẹt & Vành Đai Dung Nham Thể Tích 3D
      const texSet = pickBranchPlanetSet('rocky');
      const spinGroup = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = createHighDefStarMaterial({
        coreColor: colCore.getHex(),
        midColor: colMid.getHex(),
        rimColor: colRim.getHex(),
        spotDarkness: 0.24,
        flareStrength: 1.25,
        granuleScale: 9.8,
      });
      const oblateMesh = new THREE.Mesh(sGeo, sMat);
      oblateMesh.scale.set(1.42, 0.54, 1.42);
      spinGroup.add(oblateMesh);
      evGeos.push(sGeo);
      evMats.push(sMat);
      timeMats.push(sMat);

      const corGeo = new THREE.SphereGeometry(r * 1.12, 40, 40);
      const corMat = createPlanetAtmosphereMaterial(colRim.getHex(), 1.15, 2.5);
      const corMesh = new THREE.Mesh(corGeo, corMat);
      corMesh.scale.set(1.42, 0.54, 1.42);
      spinGroup.add(corMesh);
      evGeos.push(corGeo);
      evMats.push(corMat);

      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;

      const rockPivot = new THREE.Group();
      rockPivot.rotation.set(0.14, 0, -0.1);
      const rockGeo = createSculptedAsteroidGeometry(12 + stage * 5, 1.2, 0.75, 1.1);
      const rockMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.125,
        color: colMid.getHex(),
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: 0.95,
        roughness: 0.42,
        metalness: 0.36,
      });
      evGeos.push(rockGeo);
      evMats.push(rockMat);
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const dist = r * (1.72 + (k % 3) * 0.28);
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.scale.setScalar(r * (0.12 + (k % 3) * 0.04));
        rock.position.set(Math.cos(ang) * dist, ((k % 3) - 1) * r * 0.12, Math.sin(ang) * dist);
        rock.rotation.set(k * 0.7, k * 1.3, 0.4);
        rockPivot.add(rock);
      }
      evGroup.add(rockPivot);
      orbiters.push({ obj: rockPivot, speed: 1.95, axis: 'y' });

      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.46,
        r * 2.85,
        r * 0.13,
        colRim.getHex(),
        th.jetA,
        2,
        0.64,
        2.1,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        evGroup,
        820,
        r * 1.42,
        r * 3.15,
        r * 0.3,
        colRim.getHex(),
        th.jetA,
        'spiral_arms',
        0.52,
        2.3,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 13) {
      // CẤP 13: Tinh Vân Bướm Hai Cực (Volumetric FBM Hourglass Nebula Shells)
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(0.36, 0, -0.24);
      evGroup.add(tiltGroup);

      const coreGeo = new THREE.SphereGeometry(r * 0.38, 44, 44);
      const coreMat = createHighDefStarMaterial({
        coreColor: 0xffffff,
        midColor: th.jetA,
        rimColor: colRim.getHex(),
        spotDarkness: 0.12,
        flareStrength: 1.5,
        granuleScale: 12.0,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      tiltGroup.add(coreMesh);
      newSpinMesh = coreMesh;
      evGeos.push(coreGeo);
      evMats.push(coreMat);
      timeMats.push(coreMat);

      // Multi-layered volumetric FBM hourglass/butterfly nebula lobes
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const y = t * r * 2.55;
        const rad = r * (0.18 + Math.sin(t * Math.PI * 0.92) * 1.35 + t * 0.25);
        pts.push(new THREE.Vector2(rad, y));
      }
      const lobeGeo = new THREE.LatheGeometry(pts, 44);
      const lobeMatOuterA = createVolumetricNebulaShellMaterial(th.jetA, colRim.getHex(), 0.58);
      const lobeMatOuterB = createVolumetricNebulaShellMaterial(colRim.getHex(), th.jetB, 0.58);
      const lobeMatInner = createVolumetricNebulaShellMaterial(th.jetB, th.jetA, 0.42);

      const northOuter = new THREE.Mesh(lobeGeo, lobeMatOuterA);
      const northInner = new THREE.Mesh(lobeGeo, lobeMatInner);
      northInner.scale.set(0.74, 0.92, 0.74);
      const southOuter = new THREE.Mesh(lobeGeo, lobeMatOuterB);
      southOuter.rotation.x = Math.PI;
      const southInner = new THREE.Mesh(lobeGeo, lobeMatInner);
      southInner.rotation.x = Math.PI;
      southInner.scale.set(0.74, 0.92, 0.74);
      tiltGroup.add(northOuter, northInner, southOuter, southInner);
      evGeos.push(lobeGeo);
      evMats.push(lobeMatOuterA, lobeMatOuterB, lobeMatInner);
      timeMats.push(lobeMatOuterA, lobeMatOuterB, lobeMatInner);

      // Animated glowing plasma equatorial waist ring
      const waistGeo = new THREE.TorusGeometry(r * 1.18, r * 0.085, 18, 84);
      const waistMat = createEnergyFilamentShaderMaterial(th.jetB, th.jetA, 2.8, 0.9);
      const waist = new THREE.Mesh(waistGeo, waistMat);
      waist.rotation.x = Math.PI / 2;
      tiltGroup.add(waist);
      evGeos.push(waistGeo);
      evMats.push(waistMat);
      timeMats.push(waistMat);

      buildStageParticleRing(
        tiltGroup,
        920,
        r * 0.4,
        r * 2.45,
        r * 2.25,
        th.jetA,
        colRim.getHex(),
        'flat_disk',
        0.58,
        1.15,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 14) {
      // CẤP 14: Quả Cầu Dyson Cơ Khí Khắc Mạch & 12 Tia Truyền Năng Lượng
      const spinGroup = addStarCoreBundle(r * 0.64, 0.16, 1.4, 12.0, 1.13, 0.22, 68);
      newSpinMesh = spinGroup;

      const metalMatA = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: colCore.getHex(),
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: 0.78,
        metalness: 0.88,
        roughness: 0.16,
      });
      const metalMatB = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: th.jetA,
        emissive: new THREE.Color(th.jetB),
        emissiveIntensity: 0.85,
        metalness: 0.84,
        roughness: 0.2,
      });
      const beamMat14 = createEnergyFilamentShaderMaterial(th.jetB, th.jetA, 3.5, 0.88);
      evMats.push(metalMatA, metalMatB, beamMat14);
      timeMats.push(beamMat14);

      const gimbalConfigs: Array<{
        rad: number;
        tube: number;
        tx: number;
        tz: number;
        spd: number;
        axis: 'x' | 'y' | 'z';
      }> = [
        { rad: 1.48, tube: 0.068, tx: 0.25, tz: 0.1, spd: 1.4, axis: 'y' },
        { rad: 1.84, tube: 0.062, tx: 1.22, tz: -0.42, spd: -1.65, axis: 'x' },
        { rad: 2.2, tube: 0.056, tx: -0.68, tz: 0.88, spd: 1.2, axis: 'z' },
      ];
      for (let i = 0; i < gimbalConfigs.length; i++) {
        const gc = gimbalConfigs[i];
        const gGeo = new THREE.TorusGeometry(r * gc.rad, r * gc.tube, 14, 64);
        const pivot = new THREE.Group();
        pivot.rotation.set(gc.tx, 0, gc.tz);
        const mesh = new THREE.Mesh(gGeo, i % 2 === 0 ? metalMatA : metalMatB);
        if (i === 0) mesh.rotation.x = Math.PI / 2;
        pivot.add(mesh);
        evGroup.add(pivot);
        evGeos.push(gGeo);
        orbiters.push({ obj: pivot, speed: gc.spd, axis: gc.axis });
      }

      // 12 Textured Hexagonal solar collector panels + radial plasma power conduits into core
      const plateSwarm = new THREE.Group();
      const plateGeo = new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.06, 6);
      evGeos.push(plateGeo);
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let k = 0; k < 12; k++) {
        const y = 1 - (k / 11) * 2;
        const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * k;
        _vec3A.set(Math.cos(theta) * radAtY, y, Math.sin(theta) * radAtY).normalize();
        const plate = new THREE.Mesh(plateGeo, metalMatB);
        plate.position.copy(_vec3A).multiplyScalar(r * 2.02);
        plate.quaternion.setFromUnitVectors(_unitY, _vec3A);
        plateSwarm.add(plate);

        const beamCurve = new THREE.CatmullRomCurve3([
          _vec3A.clone().multiplyScalar(r * 0.68),
          _vec3A.clone().multiplyScalar(r * 1.34),
          _vec3A.clone().multiplyScalar(r * 1.98),
        ]);
        const beamGeo = new THREE.TubeGeometry(beamCurve, 12, r * 0.022, 6, false);
        evGeos.push(beamGeo);
        plateSwarm.add(new THREE.Mesh(beamGeo, beamMat14));
      }
      evGroup.add(plateSwarm);
      orbiters.push({ obj: plateSwarm, speed: 0.85, axis: 'y' });

      buildStageParticleRing(
        evGroup,
        640,
        r * 1.35,
        r * 2.75,
        r * 0.5,
        th.jetA,
        th.jetB,
        'flat_disk',
        0.4,
        1.25,
        0.2,
        -0.14,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 15) {
      // CẤP 15: Tháp Tinh Thể Bát Diện Đôi Khắc Cổ Ngữ & Vành Trường Hấp Dẫn 3D
      const monoSpin = new THREE.Group();
      const topGeo = new THREE.ConeGeometry(r * 0.96, r * 1.62, 4);
      const monoMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: colMid.getHex(),
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: 0.88,
        flatShading: true,
        metalness: 0.84,
        roughness: 0.14,
      });
      const topPy = new THREE.Mesh(topGeo, monoMat);
      topPy.position.y = r * 0.81;
      const botPy = new THREE.Mesh(topGeo, monoMat);
      botPy.rotation.x = Math.PI;
      botPy.position.y = -r * 0.81;
      monoSpin.add(topPy, botPy);
      evGeos.push(topGeo);
      evMats.push(monoMat);

      // Animated glowing equatorial plasma seam
      const waistGeo = new THREE.TorusGeometry(r * 1.24, r * 0.062, 12, 4);
      const waistMat = createEnergyFilamentShaderMaterial(th.jetB, colRim.getHex(), 3.2, 0.92);
      const waist = new THREE.Mesh(waistGeo, waistMat);
      waist.rotation.x = Math.PI / 2;
      waist.rotation.z = Math.PI / 4;
      monoSpin.add(waist);
      evGeos.push(waistGeo);
      evMats.push(waistMat);
      timeMats.push(waistMat);

      evGroup.add(monoSpin);
      newSpinMesh = monoSpin;

      // 6 Textured Orbiting crystal obelisks
      const obPivot = new THREE.Group();
      const obGeo = new THREE.OctahedronGeometry(r * 0.22, 0);
      const obMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: colCore.getHex(),
        emissive: new THREE.Color(th.jetA),
        emissiveIntensity: 1.15,
        metalness: 0.82,
        roughness: 0.15,
      });
      evGeos.push(obGeo);
      evMats.push(obMat);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const ob = new THREE.Mesh(obGeo, obMat);
        ob.scale.set(0.7, 1.85, 0.7);
        ob.position.set(Math.cos(a) * r * 2.05, Math.sin(a * 2) * r * 0.35, Math.sin(a) * r * 2.05);
        obPivot.add(ob);
      }
      evGroup.add(obPivot);
      orbiters.push({ obj: obPivot, speed: -1.45, axis: 'y' });

      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.35,
        r * 2.55,
        r * 0.13,
        th.jetA,
        colRim.getHex(),
        4,
        0.62,
        1.65,
        0.16,
        -0.12,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );
      buildStageParticleRing(
        evGroup,
        620,
        r * 1.25,
        r * 2.75,
        r * 0.46,
        th.jetB,
        th.jetA,
        'spiral_4arm',
        0.44,
        1.45,
        0.16,
        -0.12,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 16) {
      // CẤP 16: Lò Xoắn Kép Ba Trục Magnetar (Animated Plasma Torus-Knot + Tri-Axis Gyroscope)
      const spinGroup = addStarCoreBundle(r * 0.58, 0.16, 1.65, 13.8, 1.14, 0.24, 72);
      newSpinMesh = spinGroup;

      const knotPivot = new THREE.Group();
      const knotGeo = new THREE.TorusKnotGeometry(r * 1.42, r * 0.092, 128, 16, 2, 3);
      const knotMat = createEnergyFilamentShaderMaterial(th.jetA, colCore.getHex(), 3.2, 0.9);
      knotPivot.add(new THREE.Mesh(knotGeo, knotMat));
      evGroup.add(knotPivot);
      evGeos.push(knotGeo);
      evMats.push(knotMat);
      timeMats.push(knotMat);
      orbiters.push({ obj: knotPivot, speed: 1.45, axis: 'y' });

      const axes: Array<'y' | 'x' | 'z'> = ['y', 'x', 'z'];
      const radii = [1.85, 2.08, 2.3];
      const speeds = [-1.75, 2.05, -2.35];
      const colors = [colRim.getHex(), th.jetA, th.jetB];
      const nodeGeo = new THREE.OctahedronGeometry(r * 0.14, 0);
      const nodeMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        emissive: new THREE.Color(colCore.getHex()),
        emissiveIntensity: 1.45,
        metalness: 0.86,
        roughness: 0.16,
      });
      evGeos.push(nodeGeo);
      evMats.push(nodeMat);

      for (let i = 0; i < 3; i++) {
        const ringPivot = new THREE.Group();
        const rGeo = new THREE.TorusGeometry(r * radii[i], r * 0.048, 14, 88);
        const rMat = createEnergyFilamentShaderMaterial(colors[i], colors[(i + 1) % 3], 2.8 + i * 0.35, 0.86);
        const rMesh = new THREE.Mesh(rGeo, rMat);
        if (i === 0) rMesh.rotation.x = Math.PI / 2;
        if (i === 1) rMesh.rotation.y = Math.PI / 2;
        ringPivot.add(rMesh);

        for (let n = 0; n < 2; n++) {
          const sign = n === 0 ? 1 : -1;
          const node = new THREE.Mesh(nodeGeo, nodeMat);
          if (i === 2) node.position.set(sign * r * radii[i], 0, 0);
          else node.position.set(0, 0, sign * r * radii[i]);
          ringPivot.add(node);
        }
        evGroup.add(ringPivot);
        evGeos.push(rGeo);
        evMats.push(rMat);
        timeMats.push(rMat);
        orbiters.push({ obj: ringPivot, speed: speeds[i], axis: axes[i] });
      }

      buildStageParticleRing(
        evGroup,
        760,
        r * 1.15,
        r * 2.85,
        r * 0.48,
        th.jetA,
        th.jetB,
        'spiral_3arm',
        0.48,
        1.9,
        0.18,
        -0.14,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 17) {
      // CẤP 17: Chuẩn Tinh Đĩa Thể Tích Kép Chữ Thập X & Tia Cực Hyperbolic
      const spinGroup = addStarCoreBundle(r * 0.64, 0.14, 1.72, 14.5, 1.16, 0.25, 80);
      newSpinMesh = spinGroup;

      const tilts = [
        { tx: 0.78, tz: 0.34, spd: 2.3, hex: colRim.getHex() },
        { tx: -0.78, tz: -0.34, spd: -2.3, hex: th.jetA },
      ];
      for (const td of tilts) {
        buildVolumetricPlasmaBelt(
          evGroup,
          r * 1.05,
          r * 3.15,
          r * 0.15,
          td.hex,
          th.jetB,
          2,
          0.7,
          td.spd * 0.85,
          td.tx,
          td.tz,
          evGeos,
          evMats,
          timeMats,
          orbiters,
        );
        buildStageParticleRing(
          evGroup,
          760,
          r * 1.1,
          r * 3.45,
          r * 0.34,
          td.hex,
          th.jetB,
          'spiral_arms',
          0.54,
          td.spd,
          td.tx,
          td.tz,
          evGeos,
          evMats,
          timeMats,
          pixelMats,
          orbiters,
        );
      }

      buildDualPoleJetPlume(
        spinGroup,
        r * 0.64,
        r * 6.8,
        th.jetA,
        th.jetB,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 18) {
      // CẤP 18: Pháo Đài Lục Giác 6 Trụ Khắc Mạch & 6 Cổng Vòm Năng Lượng 3D
      const spinGroup = addStarCoreBundle(r * 0.68, 0.15, 1.7, 14.8, 1.16, 0.24, 84);
      newSpinMesh = spinGroup;

      const pylonPivot = new THREE.Group();
      const halfConeGeo = new THREE.ConeGeometry(r * 0.22, r * 0.98, 4);
      const pylonMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: colCore.getHex(),
        emissive: new THREE.Color(th.jetA),
        emissiveIntensity: 1.2,
        flatShading: true,
        roughness: 0.15,
        metalness: 0.82,
      });
      const arcMat18 = createEnergyFilamentShaderMaterial(th.jetB, th.jetA, 3.2, 0.9);
      evGeos.push(halfConeGeo);
      evMats.push(pylonMat, arcMat18);
      timeMats.push(arcMat18);

      const pylonRadius = r * 2.15;
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const nextAng = ((k + 1) / 6) * Math.PI * 2;
        const pylon = new THREE.Group();
        const topC = new THREE.Mesh(halfConeGeo, pylonMat);
        topC.position.y = r * 0.49;
        const botC = new THREE.Mesh(halfConeGeo, pylonMat);
        botC.rotation.x = Math.PI;
        botC.position.y = -r * 0.49;
        pylon.add(topC, botC);
        pylon.position.set(Math.cos(ang) * pylonRadius, 0, Math.sin(ang) * pylonRadius);
        pylon.rotation.y = -ang;
        pylonPivot.add(pylon);

        // Curved glowing 3D energy bridge spanning adjacent pylons
        const p0 = new THREE.Vector3(Math.cos(ang) * pylonRadius, 0, Math.sin(ang) * pylonRadius);
        const p1 = new THREE.Vector3(Math.cos(nextAng) * pylonRadius, 0, Math.sin(nextAng) * pylonRadius);
        const midAng = (ang + nextAng) * 0.5;
        const pMid = new THREE.Vector3(
          Math.cos(midAng) * pylonRadius * 1.12,
          (k % 2 === 0 ? 1 : -1) * r * 0.36,
          Math.sin(midAng) * pylonRadius * 1.12,
        );
        const arcCurve = new THREE.CatmullRomCurve3([p0, pMid, p1]);
        const arcGeo = new THREE.TubeGeometry(arcCurve, 18, r * 0.048, 8, false);
        evGeos.push(arcGeo);
        pylonPivot.add(new THREE.Mesh(arcGeo, arcMat18));
      }

      evGroup.add(pylonPivot);
      orbiters.push({ obj: pylonPivot, speed: 1.25, axis: 'y' });

      buildStageParticleRing(
        evGroup,
        780,
        r * 1.05,
        r * 2.85,
        r * 0.44,
        th.jetA,
        th.jetB,
        'spiral_3arm',
        0.5,
        1.65,
        0.14,
        -0.1,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    } else if (stage === 19) {
      // CẤP 19: Thiên Hà Xoắn Ốc 4 Nhánh Thu Nhỏ (Đĩa Thể Tích 4 Nhánh + Vành Hạt 3D + 8 Cụm Sao)
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(0.32, 0, -0.2);
      evGroup.add(tiltGroup);

      const bulgeGeo = new THREE.SphereGeometry(r * 0.48, 48, 48);
      const bulgeMat = createHighDefStarMaterial({
        coreColor: 0xffffff,
        midColor: colCore.getHex(),
        rimColor: colRim.getHex(),
        spotDarkness: 0.1,
        flareStrength: 1.5,
        granuleScale: 12.0,
      });
      const bulge = new THREE.Mesh(bulgeGeo, bulgeMat);
      bulge.scale.set(1.25, 0.72, 1.25);
      tiltGroup.add(bulge);
      newSpinMesh = bulge;
      evGeos.push(bulgeGeo);
      evMats.push(bulgeMat);
      timeMats.push(bulgeMat);

      buildVolumetricPlasmaBelt(
        tiltGroup,
        r * 0.72,
        r * 3.95,
        r * 0.2,
        colCore.getHex(),
        th.jetA,
        4,
        0.66,
        1.55,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        tiltGroup,
        1750,
        r * 0.68,
        r * 4.25,
        r * 0.42,
        colCore.getHex(),
        th.jetA,
        'spiral_4arm',
        0.64,
        1.75,
        0,
        0,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );

      // Outer halo of 8 glowing star-cluster globes with volumetric Fresnel coronas
      const clusterPivot = new THREE.Group();
      const clusterGeo = new THREE.SphereGeometry(r * 0.13, 18, 18);
      const clusterMat = createHighDefStarMaterial({
        coreColor: 0xffffff,
        midColor: th.jetB,
        rimColor: th.jetA,
        spotDarkness: 0.08,
        flareStrength: 1.3,
        granuleScale: 8.0,
      });
      const clusterHaloGeo = new THREE.SphereGeometry(r * 0.22, 16, 16);
      const clusterHaloMat = createPlanetAtmosphereMaterial(th.jetB, 1.1, 2.2);
      evGeos.push(clusterGeo, clusterHaloGeo);
      evMats.push(clusterMat, clusterHaloMat);
      timeMats.push(clusterMat);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const cx = Math.cos(a) * r * 3.1;
        const cy = (k % 2 === 0 ? 1 : -1) * r * 0.55;
        const cz = Math.sin(a) * r * 3.1;
        const c = new THREE.Mesh(clusterGeo, clusterMat);
        c.position.set(cx, cy, cz);
        const h = new THREE.Mesh(clusterHaloGeo, clusterHaloMat);
        h.position.set(cx, cy, cz);
        clusterPivot.add(c, h);
      }
      tiltGroup.add(clusterPivot);
      orbiters.push({ obj: clusterPivot, speed: -0.9, axis: 'y' });
    } else {
      // CẤP 20: Thần Tích Tiền Kỳ Dị (Lõi Hư Vô + Đĩa Thể Tích + Vòng Xoắn Plasma + 10 Cổ Vật + Tia Cực)
      const spinGroup = new THREE.Group();
      const voidGeo = new THREE.SphereGeometry(r * 0.78, 56, 56);
      const voidMat = createEventHorizonMaterial();
      voidMat.uniforms.uRimColor.value.setHex(th.jetB);
      spinGroup.add(new THREE.Mesh(voidGeo, voidMat));
      evGeos.push(voidGeo);
      evMats.push(voidMat);

      const preSingGeo = new THREE.SphereGeometry(r * 0.96, 48, 48);
      const preSingMat = createPlanetAtmosphereMaterial(th.jetA, 1.55, 3.2);
      spinGroup.add(new THREE.Mesh(preSingGeo, preSingMat));
      evGeos.push(preSingGeo);
      evMats.push(preSingMat);

      evGroup.add(spinGroup);
      newSpinMesh = spinGroup;

      const knot1Pivot = new THREE.Group();
      const knot1Geo = new THREE.TorusKnotGeometry(r * 1.58, r * 0.068, 128, 14, 2, 3);
      const knot1Mat = createEnergyFilamentShaderMaterial(th.jetA, th.jetB, 3.0, 0.88);
      knot1Pivot.add(new THREE.Mesh(knot1Geo, knot1Mat));
      evGroup.add(knot1Pivot);
      evGeos.push(knot1Geo);
      evMats.push(knot1Mat);
      timeMats.push(knot1Mat);
      orbiters.push({ obj: knot1Pivot, speed: 1.65, axis: 'y' });

      const crownGeo = new THREE.TorusGeometry(r * 2.55, r * 0.056, 16, 96);
      const crownMat = createEnergyFilamentShaderMaterial(0xffffff, th.jetB, 2.6, 0.86);
      const crownTilt = new THREE.Group();
      crownTilt.rotation.set(0.42, 0.25, -0.35);
      const crownSpin = new THREE.Group();
      const crownMesh = new THREE.Mesh(crownGeo, crownMat);
      crownMesh.rotation.x = Math.PI / 2;
      crownSpin.add(crownMesh);
      crownTilt.add(crownSpin);
      evGroup.add(crownTilt);
      evGeos.push(crownGeo);
      evMats.push(crownMat);
      timeMats.push(crownMat);
      orbiters.push({ obj: crownSpin, speed: 2.35, axis: 'y' });

      const crysPivot = new THREE.Group();
      const cGeo = new THREE.OctahedronGeometry(r * 0.17, 0);
      const cMat = new THREE.MeshStandardMaterial({
        map: stageTechTex,
        emissiveMap: stageTechTex,
        color: colCore.getHex(),
        emissive: new THREE.Color(colRim.getHex()),
        emissiveIntensity: 1.4,
        roughness: 0.12,
        metalness: 0.82,
      });
      evGeos.push(cGeo);
      evMats.push(cMat);
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        const m = new THREE.Mesh(cGeo, cMat);
        const distC = r * (2.25 + (k % 2) * 0.42);
        m.position.set(Math.cos(ang) * distC, Math.sin(ang * 2) * r * 0.38, Math.sin(ang) * distC);
        crysPivot.add(m);
      }
      evGroup.add(crysPivot);
      orbiters.push({ obj: crysPivot, speed: -1.35, axis: 'y' });

      buildVolumetricPlasmaBelt(
        evGroup,
        r * 1.15,
        r * 3.7,
        r * 0.22,
        colRim.getHex(),
        th.jetA,
        2,
        0.72,
        1.85,
        0.22,
        -0.16,
        evGeos,
        evMats,
        timeMats,
        orbiters,
      );

      buildStageParticleRing(
        evGroup,
        1250,
        r * 1.25,
        r * 3.85,
        r * 0.5,
        colRim.getHex(),
        th.jetA,
        'spiral_arms',
        0.58,
        2.15,
        0.22,
        -0.16,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );

      buildDualPoleJetPlume(
        spinGroup,
        r * 0.78,
        r * 7.6,
        th.jetA,
        th.jetB,
        evGeos,
        evMats,
        timeMats,
        pixelMats,
        orbiters,
      );
    }

    if (stage >= 3) {
      body.isHostStar = true;
      body.hostStarId = null;
      body.localOrbitRing.visible = false;
      body.label = `${shortStageTitle} (${body.baseLabel})`;
      updateTrailLineColor(body, colRim.getHex());
    } else {
      body.isHostStar = body.baseIsHostStar;
      body.label = `${body.baseLabel} · ${shortStageTitle}`;
      updateTrailLineColor(body, colRim.getHex());
    }

    body.evolvedVisualGroup = evGroup;
    body.evolvedResources = { geometries: evGeos, materials: evMats, textures: evTexs };
    body.evolvedTimeMats = timeMats;
    body.evolvedPixelMats = pixelMats;
    body.evolvedOrbiters = orbiters.length > 0 ? orbiters : undefined;
    body.spinMesh = newSpinMesh;

    const scaleMult = body.radius / Math.max(body.baseRadius, 0.2);
    body.bowShockMesh.scale.setScalar(scaleMult);
    body.proxy.scale.setScalar(Math.max(scaleMult, 1.0));

    refreshBodyCatalogInfo(body);
    if (followBodyId === body.id) {
      callbacks.onFollowChange?.(body.label);
    }
    notifyCustomCatalog();
  }

  function setBodyEvolutionBranch(targetId: string, branch: EvolutionBranch) {
    const body = dynamicBodies.find((b) => b.id === targetId);
    if (!body) return;
    body.preferredBranch = branch;
    body.resolvedBranch = resolveEvolutionBranch(body);
    if (body.singularityForm !== 'none') {
      refreshBodyCatalogInfo(body);
      notifyCustomCatalog();
      return;
    }
    if (body.evolutionStage >= 1) {
      evolveBodyStage(body, body.evolutionStage);
    } else {
      refreshBodyCatalogInfo(body);
      if (followBodyId === body.id) {
        callbacks.onFollowChange?.(body.label);
      }
      notifyCustomCatalog();
    }
  }

  function stepBodyEvolutionStage(targetId: string, delta: number) {
    const body = dynamicBodies.find((b) => b.id === targetId);
    if (!body || body.permanentlyAbsorbed || body.absorbedTimer > 0) return;

    if (body.singularityForm !== 'none') {
      const nextTier = THREE.MathUtils.clamp(body.singularityTier + delta, 1, SINGULARITY_MAX_TIER);
      if (nextTier === body.singularityTier) return;
      body.cosmicMass =
        delta > 0
          ? Math.max(body.cosmicMass, SINGULARITY_TIER_COSMIC_MASS[nextTier])
          : Math.min(body.cosmicMass, SINGULARITY_TIER_COSMIC_MASS[nextTier]);
      collapseStarToSingularity(body, body.singularityForm, nextTier);
      triggerShockwave(body.pos, body.singularityForm === 'mini_wh' ? 0xbae6fd : 0xc084fc, body.radius * 3.4, 0.85);
      return;
    }

    const nextStage = THREE.MathUtils.clamp(body.evolutionStage + delta, 0, 20);
    if (nextStage === body.evolutionStage) {
      if (delta > 0 && body.evolutionStage >= 20 && body.cosmicMass >= 2000 && !body.civilization) {
        advanceSingularityTierIfNeeded(body);
      }
      return;
    }

    if (nextStage === 0) {
      resetBodyToBaseForm(body);
      body.evolutionStage = 0;
      refreshBodyCatalogInfo(body);
      if (followBodyId === body.id) {
        callbacks.onFollowChange?.(body.label);
      }
      notifyCustomCatalog();
      return;
    }

    body.radius = Math.min(body.baseRadius * (1 + nextStage * 0.045), 2.15);
    body.mass = Math.max(body.baseMass * (1 + nextStage * 0.22), body.baseMass);
    body.cosmicMass =
      delta > 0
        ? Math.max(body.cosmicMass, nextStage * 98)
        : Math.min(body.cosmicMass, Math.max(body.baseCosmicMass, nextStage * 98));
    evolveBodyStage(body, nextStage);
    triggerShockwave(body.pos, 0xfbbf24, body.radius * 3.8, 0.7);
  }

  function resetBodyToBaseForm(body: DynamicBodySpec) {
    disposeEvolvedVisuals(body);
    body.baseVisualGroup.visible = true;
    body.spinMesh = body.baseSpinMesh;
    body.label = body.baseLabel;
    body.radius = body.baseRadius;
    body.mass = body.baseMass;
    body.cosmicMass = body.baseCosmicMass;
    body.singularityForm = 'none';
    body.singularityTier = 0;
    body.singularityAbsorbed = 0;
    body.singularityLensingQuad = undefined;
    body.singularityPhotonTorus = undefined;
    body.isHostStar = body.baseIsHostStar;
    body.evolutionStage = body.baseEvolutionStage;
    body.resolvedBranch = resolveEvolutionBranch(body);
    body.systemDisrupted = false;
    body.collisionHits = 0;
    body.maxHits = body.baseMaxHits;
    body.collisionCooldown = 0;
    body.mergedCount = 0;
    body.diskHeat = 0;
    body.diskExposure = 0;
    body.hostStarId = body.starSystemId && !body.isHostStar ? body.starSystemId : null;
    body.localOrbitRing.visible = false;
    body.bowShockMesh.scale.setScalar(1);
    body.proxy.scale.setScalar(1);
    body.group.scale.setScalar(1);
    body.safeTargetOrbitR = undefined;
    body.userDragged = false;
    refreshBodyCatalogInfo(body);
    if (followBodyId === body.id) {
      callbacks.onFollowChange?.(body.label);
    }
  }

  function ejectHostSatellites(host: DynamicBodySpec, killerPos?: THREE.Vector3) {
    if (!host.isHostStar && !host.starSystemId) return;
    const sysId = host.starSystemId ?? host.id;
    let ejectedAny = false;

    for (const p of dynamicBodies) {
      if (p.id === host.id || !p.group.visible) continue;
      if (p.hostStarId === host.id || (sysId && p.starSystemId === sysId)) {
        p.hostStarId = null;
        p.systemDisrupted = true;
        p.localOrbitRing.visible = false;

        _relPos.copy(p.pos).sub(host.pos);
        if (_relPos.lengthSq() < 0.01) {
          _relPos.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5);
        }
        _relPos.normalize();

        // Centrifugal slingshot + shock-wave outward fling away from swallowed host star
        const kickSpeed = 3.2 + Math.random() * 2.4;
        p.vel.addScaledVector(_relPos, kickSpeed);
        if (killerPos) {
          _vec3C.copy(p.pos).sub(killerPos).normalize();
          p.vel.addScaledVector(_vec3C, 1.8);
        }
        p.vel.y += (Math.random() - 0.5) * 1.4;

        triggerShockwave(p.pos, 0x38bdf8, p.radius * 4.8, 0.78);
        emitCollisionBurst(p.pos, 0.55, 0.88, 1.0, 28, 3.6, 0.45);
        refreshBodyCatalogInfo(p);
        ejectedAny = true;
      }
    }

    if (ejectedAny) {
      notifyCustomCatalog();
      emitStats();
    }
  }

  const disposeCustomBody = (body: DynamicBodySpec) => {
    disposeEvolvedVisuals(body);
    scene.remove(body.group);
    scene.remove(body.orbitTube);
    scene.remove(body.trailLine);
    scene.remove(body.localOrbitRing);
    const pIdx = clickableProxies.indexOf(body.proxy);
    if (pIdx >= 0) clickableProxies.splice(pIdx, 1);

    if (body.asteroidDiskMeta) {
      body.asteroidDiskMeta.mesh.dispose();
    }
    if (body.localResources) {
      body.localResources.geometries.forEach((g) => g.dispose());
      body.localResources.materials.forEach((m) => m.dispose());
      body.localResources.textures.forEach((t) => t.dispose());
    }
    delete customCatalog[body.id];
  };

  // ---------------------------------------------------------------------------
  // Deep-Space Unconstrained Spawn Helpers, Civilizations (20%), & 3D Fleets
  // ---------------------------------------------------------------------------
  function pickDeepSpaceSpawnPos(minR = 26, maxR = 820, ySpread = 90): THREE.Vector3 {
    const ang = Math.random() * Math.PI * 2;
    const t = Math.pow(Math.random(), 0.58); // broad scatter across near, mid, far & outer-rim space
    const rad = minR + t * (maxR - minR);
    const y = (Math.random() - 0.5) * ySpread;
    return bh1Pos
      .clone()
      .add(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }

  const CIV_FACTIONS: Array<{
    name: string;
    colorHex: number;
    armorHex: number;
    trimHex: number;
    canopyHex: number;
    accentHex: number;
    shipClass: ShipClass;
  }> = [
    {
      name: 'Liên minh Aether',
      colorHex: 0xe2e8f0,
      armorHex: 0x1e293b,
      trimHex: 0x0284c7,
      canopyHex: 0x38bdf8,
      accentHex: 0x67e8f9,
      shipClass: 'interceptor',
    },
    {
      name: 'Đế chế Helios',
      colorHex: 0xfef3c7,
      armorHex: 0x451a03,
      trimHex: 0xd97706,
      canopyHex: 0xfbbf24,
      accentHex: 0xfde047,
      shipClass: 'cruiser',
    },
    {
      name: 'Hạm đội Cryo',
      colorHex: 0xcffafe,
      armorHex: 0x0f172a,
      trimHex: 0x0d9488,
      canopyHex: 0x2dd4bf,
      accentHex: 0x5eead4,
      shipClass: 'frigate',
    },
    {
      name: 'Cộng hòa Tinh Vân',
      colorHex: 0xf3e8ff,
      armorHex: 0x2e1065,
      trimHex: 0x9333ea,
      canopyHex: 0xe879f9,
      accentHex: 0xf5d0fe,
      shipClass: 'saucer',
    },
    {
      name: 'Đoàn quân Titan',
      colorHex: 0xe2e8f0,
      armorHex: 0x27272a,
      trimHex: 0xe11d48,
      canopyHex: 0xfb7185,
      accentHex: 0xfda4af,
      shipClass: 'carrier',
    },
    {
      name: 'Vương triều Orion',
      colorHex: 0xd1fae5,
      armorHex: 0x064e3b,
      trimHex: 0x10b981,
      canopyHex: 0x34d399,
      accentHex: 0xa7f3d0,
      shipClass: 'corvette',
    },
    {
      name: 'Biệt đội Bóng Đêm',
      colorHex: 0xe0e7ff,
      armorHex: 0x090d16,
      trimHex: 0x4f46e5,
      canopyHex: 0xf43f5e,
      accentHex: 0x818cf8,
      shipClass: 'stealth_wing',
    },
    {
      name: 'Thiết Giáp Kronos',
      colorHex: 0xffedd5,
      armorHex: 0x292524,
      trimHex: 0xc2410c,
      canopyHex: 0xfb923c,
      accentHex: 0xfdba74,
      shipClass: 'dreadnought',
    },
    {
      name: 'Hội Đồng Astral',
      colorHex: 0xf8fafc,
      armorHex: 0x312e81,
      trimHex: 0xeab308,
      canopyHex: 0x22d3ee,
      accentHex: 0xfef08a,
      shipClass: 'ring_ark',
    },
    {
      name: 'Vệ Binh Valkyrie',
      colorHex: 0xecfccb,
      armorHex: 0x1e293b,
      trimHex: 0x65a30d,
      canopyHex: 0x84cc16,
      accentHex: 0xbef264,
      shipClass: 'destroyer',
    },
  ];
  const SHIP_CLASSES: ShipClass[] = [
    'interceptor',
    'frigate',
    'cruiser',
    'carrier',
    'saucer',
    'corvette',
    'destroyer',
    'dreadnought',
    'stealth_wing',
    'ring_ark',
  ];
  let civCounter = 0;
  let fleetCounter = 0;
  const factionDiplomacy = new Map<string, 'ally' | 'hostile'>();

  function diplomacyKey(fA: string, fB: string): string {
    return fA < fB ? `${fA}::${fB}` : `${fB}::${fA}`;
  }

  function areFactionsAllied(
    factionA: string | null | undefined,
    factionB: string | null | undefined,
    homeA?: string | null,
    homeB?: string | null,
    sysA?: string | null,
    sysB?: string | null,
    hostA?: string | null,
    hostB?: string | null,
  ): boolean {
    if (!factionA || !factionB) return false;
    if (factionA === factionB) return true;
    if (homeA && homeB && homeA === homeB) return true;
    if (sysA && sysB && sysA === sysB) return true;
    if (hostA && hostB && hostA === hostB) return true;
    return factionDiplomacy.get(diplomacyKey(factionA, factionB)) === 'ally';
  }

  function areFleetsAllied(a: SpaceFleet, b: SpaceFleet): boolean {
    return areFactionsAllied(
      a.factionId,
      b.factionId,
      a.homeBodyId,
      b.homeBodyId,
      a.homeStarSystemId,
      b.homeStarSystemId,
      a.homeHostStarId,
      b.homeHostStarId,
    );
  }

  function resolveFleetEncounterDiplomacy(fleetA: SpaceFleet, fleetB: SpaceFleet): 'ally' | 'hostile' {
    if (areFleetsAllied(fleetA, fleetB)) return 'ally';
    const key = diplomacyKey(fleetA.factionId, fleetB.factionId);
    const existing = factionDiplomacy.get(key);
    if (existing) {
      if (existing === 'ally') {
        fleetA.allyFleetId = fleetB.id;
        fleetA.allyFactionName = fleetB.factionName;
        fleetB.allyFleetId = fleetA.id;
        fleetB.allyFactionName = fleetA.factionName;
      }
      return existing;
    }

    // ~10% chance two independent fleets forge a tactical alliance when meeting; ~90% clash immediately
    const relation: 'ally' | 'hostile' = Math.random() < 0.10 ? 'ally' : 'hostile';
    factionDiplomacy.set(key, relation);

    if (relation === 'ally') {
      fleetA.allyFleetId = fleetB.id;
      fleetA.allyFactionName = fleetB.factionName;
      fleetB.allyFleetId = fleetA.id;
      fleetB.allyFactionName = fleetA.factionName;

      const leadA = fleetA.ships.find((s) => s.isMothership) ?? fleetA.ships[0];
      const leadB = fleetB.ships.find((s) => s.isMothership) ?? fleetB.ships[0];
      if (leadA && leadB) {
        _fleetVecA.copy(leadA.pos).add(leadB.pos).multiplyScalar(0.5);
        triggerShockwave(_fleetVecA, 0x38bdf8, 4.5, 0.7);
        emitCollisionBurst(_fleetVecA, 0.45, 0.92, 1.0, 22, 3.2, 0.48);
      }

      // Synchronize allied fleets on a common non-friendly planetary/star assault target when possible
      const tA = fleetA.targetBodyId ? dynamicBodyMap.get(fleetA.targetBodyId) ?? null : null;
      const tB = fleetB.targetBodyId ? dynamicBodyMap.get(fleetB.targetBodyId) ?? null : null;
      if (
        tA &&
        tA.group.visible &&
        !tA.permanentlyAbsorbed &&
        !isFriendlySystemBody(
          tA,
          fleetB.homeBodyId,
          fleetB.homeStarSystemId,
          fleetB.homeHostStarId,
          fleetB.factionId,
        )
      ) {
        fleetB.targetBodyId = tA.id;
        fleetB.primaryTargetBodyId = tA.id;
      } else if (
        tB &&
        tB.group.visible &&
        !tB.permanentlyAbsorbed &&
        !isFriendlySystemBody(
          tB,
          fleetA.homeBodyId,
          fleetA.homeStarSystemId,
          fleetA.homeHostStarId,
          fleetA.factionId,
        )
      ) {
        fleetA.targetBodyId = tB.id;
        fleetA.primaryTargetBodyId = tB.id;
      }
      emitFleetsSummary(false);
    }
    return relation;
  }

  function awardFleetShipKill(
    attackerFleet: SpaceFleet | null | undefined,
    attackerHomeBodyId?: string | null,
    wasMothership = false,
  ): boolean {
    let fleetsChanged = false;
    if (attackerFleet && attackerFleet.ships.length > 0) {
      const killCredit = wasMothership ? 2 : 1;
      attackerFleet.combatKills += killCredit;
      attackerFleet.basePower += wasMothership ? 95 : 42;
      attackerFleet.maxAge = Math.min(260, attackerFleet.maxAge + (wasMothership ? 10 : 4));

      for (let i = 0; i < attackerFleet.ships.length; i++) {
        const sh = attackerFleet.ships[i];
        const hpBonus = sh.maxHp * (wasMothership ? 0.14 : 0.06);
        sh.maxHp += hpBonus;
        sh.hp = Math.min(sh.maxHp, sh.hp + hpBonus * 1.45);
        sh.power *= wasMothership ? 1.12 : 1.05;
      }

      if (attackerFleet.upgradeTier < 9 && attackerFleet.combatKills % 3 === 0) {
        attackerFleet.upgradeTier = Math.min(9, attackerFleet.upgradeTier + 1);
        const lead = attackerFleet.ships.find((s) => s.isMothership) ?? attackerFleet.ships[0];
        if (lead) {
          triggerShockwave(lead.pos, 0xfacc15, Math.max(attackerFleet.fleetScale * 8.5, 2.4), 0.65);
          emitCollisionBurst(lead.pos, 1.0, 0.9, 0.4, 24, 3.8, 0.45);
        }
      }
      fleetsChanged = true;
    }

    const homeId = attackerHomeBodyId ?? attackerFleet?.homeBodyId;
    if (homeId) {
      const victorHome = dynamicBodyMap.get(homeId);
      if (victorHome?.civilization && victorHome.group.visible && !victorHome.permanentlyAbsorbed) {
        victorHome.civilization.enemiesDestroyed += wasMothership ? 2 : 1;
        victorHome.civilization.power += wasMothership ? 48 : 22;
        if (victorHome.civilization.enemiesDestroyed % 4 === 0) {
          upgradeHomeworldCivilization(victorHome);
        } else {
          refreshBodyCatalogInfo(victorHome);
        }
      }
    }
    return fleetsChanged;
  }

  function attachCivilizationToPlanet(body: DynamicBodySpec, factionOffset?: number) {
    if (body.civilization || body.isHostStar || body.singularityForm !== 'none') return;
    civCounter += 1;
    const fMeta = CIV_FACTIONS[(factionOffset ?? civCounter) % CIV_FACTIONS.length];
    const level = 1 + Math.floor(Math.random() * 5); // 1..5
    const power = 95 + level * 68 + Math.random() * 65;

    // Visual orbital defense ring & planetary city/orbital beacon ring
    const haloGeo = new THREE.TorusGeometry(body.radius * 1.48, Math.max(0.014, body.radius * 0.036), 8, 42);
    const haloMat = new THREE.MeshBasicMaterial({
      color: fMeta.trimHex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI * 0.5 + (Math.random() - 0.5) * 0.5;
    haloMesh.rotation.y = (Math.random() - 0.5) * 0.4;
    body.group.add(haloMesh);

    const cityCount = 24;
    const cityPos = new Float32Array(cityCount * 3);
    const cityFade = new Float32Array(cityCount);
    const citySize = new Float32Array(cityCount);
    const cityPhase = new Float32Array(cityCount);
    for (let i = 0; i < cityCount; i++) {
      const a = (i / cityCount) * Math.PI * 2;
      const rRing = body.radius * (1.28 + (i % 3) * 0.14);
      cityPos[i * 3] = Math.cos(a) * rRing;
      cityPos[i * 3 + 1] = ((i % 5) - 2) * body.radius * 0.08;
      cityPos[i * 3 + 2] = Math.sin(a) * rRing;
      cityFade[i] = i % 2 === 0 ? 0.95 : 0.65;
      citySize[i] = 0.28 + (i % 3) * 0.1;
      cityPhase[i] = i / cityCount;
    }
    const cityGeo = new THREE.BufferGeometry();
    cityGeo.setAttribute('position', new THREE.BufferAttribute(cityPos, 3));
    cityGeo.setAttribute('aFade', new THREE.BufferAttribute(cityFade, 1));
    cityGeo.setAttribute('aSize', new THREE.BufferAttribute(citySize, 1));
    cityGeo.setAttribute('aPhasePos', new THREE.BufferAttribute(cityPhase, 1));
    const cityMat = createOrbitTrailParticleMaterial(
      crispSprite,
      pixelRatio,
      fMeta.accentHex,
      0.86,
      false,
    );
    const cityRingPoints = new THREE.Points(cityGeo, cityMat);
    cityRingPoints.frustumCulled = false;
    body.group.add(cityRingPoints);

    if (!body.localResources) {
      body.localResources = { geometries: [], materials: [], textures: [] };
    }
    body.localResources.geometries.push(haloGeo, cityGeo);
    body.localResources.materials.push(haloMat, cityMat);

    body.civilization = {
      factionId: `civ_${civCounter}_${fMeta.name}`,
      factionName: fMeta.name,
      colorHex: fMeta.trimHex,
      armorHex: fMeta.armorHex,
      trimHex: fMeta.colorHex,
      canopyHex: fMeta.canopyHex,
      accentHex: fMeta.accentHex,
      level,
      power,
      launchTimer: 1.4 + Math.random() * 2.8,
      defenseCooldown: 0,
      shipsLaunched: 0,
      enemiesDestroyed: 0,
      planetsDestroyed: 0,
      preferredShipClass: fMeta.shipClass,
      haloMesh,
      cityRingPoints,
    };

    // Civilized homeworlds boast reinforced planetary shields & hull endurance
    body.maxHits = Math.max(body.maxHits, 28 + level * 8);
    body.collisionHits = 0;
    body.maxDiskExposure = Math.max(body.maxDiskExposure, 18.0 + level * 2.5);

    refreshBodyCatalogInfo(body);
  }

  function upgradeHomeworldCivilization(homeBody: DynamicBodySpec) {
    const civ = homeBody.civilization;
    if (!civ || !homeBody.group.visible || homeBody.permanentlyAbsorbed) return;

    civ.level = Math.min(24, civ.level + 1);
    civ.power += 155;
    civ.launchTimer = Math.min(civ.launchTimer, 1.4);

    homeBody.mass *= 1.15;
    homeBody.maxHits += 8;
    homeBody.collisionHits = Math.max(0, homeBody.collisionHits - 3);
    homeBody.cosmicMass += 120;

    if (civ.haloMesh) {
      civ.haloMesh.scale.setScalar(1 + Math.min(civ.level, 20) * 0.055);
    }
    if (civ.cityRingPoints) {
      civ.cityRingPoints.scale.setScalar(1 + Math.min(civ.level, 20) * 0.048);
    }

    // Evolve the civilized homeworld itself by +1 visual stage up to max Stage 20 (never into a Black Hole)
    if (homeBody.singularityForm === 'none' && homeBody.evolutionStage < 20) {
      evolveBodyStage(homeBody, Math.min(20, Math.max(1, homeBody.evolutionStage + 1)));
    }

    triggerShockwave(homeBody.pos, 0xfef08a, Math.max(homeBody.radius * 4.8, 3.2), 0.72);
    emitCollisionBurst(homeBody.pos, 1.0, 0.9, 0.45, 36, 4.6, 0.65);
    refreshBodyCatalogInfo(homeBody);
  }

  function disposeFleet(fleet: SpaceFleet) {
    for (let i = 0; i < fleet.ships.length; i++) {
      scene.remove(fleet.ships[i].mesh);
    }
    fleet.ships.length = 0;
    for (let i = 0; i < fleet.materials.length; i++) {
      fleet.materials[i].dispose();
    }
    fleet.materials.length = 0;
  }

  function clearAllFleets() {
    while (activeFleets.length > 0) {
      const f = activeFleets.pop()!;
      disposeFleet(f);
    }
    factionDiplomacy.clear();
    for (let i = 0; i < LASER_BOLT_POOL_SIZE; i++) {
      laserBoltPool[i].active = false;
      laserBoltPool[i].mesh.visible = false;
    }
    for (let i = 0; i < MISSILE_POOL_SIZE; i++) {
      homingMissilePool[i].active = false;
      homingMissilePool[i].ownerFleetId = null;
      homingMissilePool[i].mesh.visible = false;
    }
    for (let i = 0; i < NOVA_POOL_SIZE; i++) {
      novaBombPool[i].active = false;
      novaBombPool[i].ownerFleetId = null;
      novaBombPool[i].mesh.visible = false;
    }
    for (let i = 0; i < BLACK_HOLE_ORB_POOL_SIZE; i++) {
      miniBlackHolePool[i].active = false;
      miniBlackHolePool[i].group.visible = false;
    }
    for (let i = 0; i < FLEET_ION_BEAM_POOL_SIZE; i++) {
      fleetIonBeamPool[i].active = false;
      fleetIonBeamPool[i].group.visible = false;
      fleetIonBeamPool[i].attackerFleet = null;
      fleetIonBeamPool[i].attackerShip = null;
      fleetIonBeamPool[i].targetShip = null;
    }
    ionBeamGroup.visible = false;
    ionBeamImpactGroup.visible = false;
    ionImpactActive = false;
    for (let i = 0; i < NOVA_BLAST_POOL_SIZE; i++) {
      novaBlastPool[i].active = false;
      novaBlastPool[i].group.visible = false;
    }
  }

  function isFriendlySystemBody(
    cand: DynamicBodySpec,
    homeBodyId: string,
    homeStarSystemId: string | null,
    homeHostStarId: string | null,
    factionId: string,
  ): boolean {
    if (cand.id === homeBodyId) return true;
    if (cand.hostStarId === homeBodyId) return true;
    if (homeHostStarId !== null && (cand.id === homeHostStarId || cand.hostStarId === homeHostStarId)) {
      return true;
    }
    if (homeStarSystemId !== null && cand.starSystemId === homeStarSystemId) {
      return true;
    }
    if (
      cand.civilization &&
      areFactionsAllied(factionId, cand.civilization.factionId)
    ) {
      return true;
    }
    return false;
  }

  function hasAliveSystemPlanets(star: DynamicBodySpec): boolean {
    const sysId = star.starSystemId;
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (
        b.id === star.id ||
        b.isHostStar ||
        !b.group.visible ||
        b.permanentlyAbsorbed ||
        b.absorbedTimer > 0
      ) {
        continue;
      }
      if (b.hostStarId === star.id || (sysId !== null && b.starSystemId === sysId)) {
        return true;
      }
    }
    return false;
  }

  function findFleetTarget(homeBody: DynamicBodySpec, excludeBodyId?: string | null): DynamicBodySpec | null {
    const homeCiv = homeBody.civilization;
    if (!homeCiv) return null;
    const upgradeTier = Math.min(9, Math.floor(homeCiv.level / 2));
    const maxRange = 850 + upgradeTier * 240; // Broad galactic reach across outer sectors
    const bhSafeR = Math.max(28.0, DISK_THERMAL_RADIUS * currentBhScale * 1.9);
    const bh2SafeR =
      config.binaryBlackHole && !binaryMerged
        ? Math.max(22.0, DISK_THERMAL_RADIUS * currentBhScale * getBh2VisualScale(config) * 1.65)
        : 0;
    let bestTarget: DynamicBodySpec | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < dynamicBodies.length; i++) {
      const cand = dynamicBodies[i];
      if (
        !cand.group.visible ||
        cand.permanentlyAbsorbed ||
        cand.absorbedTimer > 0 ||
        cand.id === excludeBodyId ||
        cand.singularityForm !== 'none'
      ) {
        continue;
      }
      if (
        isFriendlySystemBody(
          cand,
          homeBody.id,
          homeBody.starSystemId,
          homeBody.hostStarId,
          homeCiv.factionId,
        )
      ) {
        continue;
      }
      // Host stars can ONLY be targeted once all planets orbiting that star system are destroyed
      if (cand.isHostStar && hasAliveSystemPlanets(cand)) {
        continue;
      }

      const dist = _fleetVecA.copy(cand.pos).sub(homeBody.pos).length();
      if (dist > maxRange) continue;

      // Penalize targets orbiting dangerously close to a black hole so battles happen freely in open space
      const dCandBh1 = cand.pos.distanceTo(bh1Pos);
      let bhHazardMult = dCandBh1 < bhSafeR ? 3.6 : 1.0;
      if (bh2SafeR > 0 && cand.pos.distanceTo(bh2Pos) < bh2SafeR) {
        bhHazardMult = Math.max(bhHazardMult, 3.2);
      }

      const civPriority = cand.civilization ? 0.52 : 1.0;
      const starWeight = cand.isHostStar ? 0.85 : 1.0;
      // Spread expeditions across varied cosmic distances instead of clustering on the single closest rock
      const score = dist * civPriority * starWeight * bhHazardMult * (0.5 + Math.random() * 1.15);
      if (score < bestScore) {
        bestScore = score;
        bestTarget = cand;
      }
    }
    return bestTarget;
  }

  function spawnDaughterDroneFromMothership(fleet: SpaceFleet, mothership: FleetShip) {
    const escScale = fleet.fleetScale * (0.92 + Math.random() * 0.1);
    const escortChoices: ShipClass[] =
      fleet.shipClass === 'carrier'
        ? ['interceptor', 'stealth_wing', 'frigate']
        : fleet.shipClass === 'dreadnought'
          ? ['destroyer', 'corvette', 'frigate']
          : fleet.shipClass === 'ring_ark'
            ? ['stealth_wing', 'corvette', 'ring_ark']
            : fleet.shipClass === 'saucer'
              ? ['saucer', 'interceptor']
              : [fleet.shipClass, 'corvette', 'interceptor'];
    const daughterClass = escortChoices[Math.floor(Math.random() * escortChoices.length)];
    const mesh = buildFleetShipMesh(daughterClass, escScale, false, fleet.bundle, fleet.upgradeTier);
    const angle = Math.random() * Math.PI * 2;
    const spawnOffsetR = Math.max(0.45, fleet.fleetScale * (2.6 + fleet.upgradeTier * 0.16));
    const spawnPos = mothership.pos
      .clone()
      .add(new THREE.Vector3(Math.cos(angle) * spawnOffsetR, (Math.random() - 0.5) * 0.35, Math.sin(angle) * spawnOffsetR));
    mesh.position.copy(spawnPos);
    scene.add(mesh);

    const maxHp = Math.max(140, mothership.maxHp * 0.42);
    const maxColHits = Math.max(6, Math.round(mothership.maxCollisionHits * 0.56));
    // Fill at most 1 open specialist role if one of the 4 specialist ships fell; otherwise normal laser escort
    const openSpecialistMode =
      FLEET_ATTACK_MODES.find((m) => !fleet.ships.some((sh) => sh.specialMode === m)) ?? null;
    fleet.ships.push({
      mesh,
      pos: spawnPos,
      vel: mothership.vel.clone(),
      formationOffset: new THREE.Vector3(
        Math.cos(angle) * spawnOffsetR * 1.45,
        (Math.random() - 0.5) * 0.45,
        Math.sin(angle) * spawnOffsetR * 1.45,
      ),
      isMothership: false,
      escortAngle: angle,
      radius: Math.max(0.08, fleet.fleetScale * 0.44),
      hp: maxHp,
      maxHp,
      power: mothership.power * 0.54,
      collisionHits: 0,
      maxCollisionHits: maxColHits,
      dustExposure: 0,
      hitCooldown: 0.4,
      fireCooldown: 1.0 + Math.random() * 0.65,
      ionCooldown: openSpecialistMode === 'ion_beam' ? 2.4 + Math.random() * 1.4 : 0,
      strafeSign: Math.random() < 0.5 ? 1 : -1,
      specialMode: openSpecialistMode,
    });
    emitCollisionBurst(mothership.pos, 0.55, 0.88, 1.0, 10, 2.2, 0.3);
  }

  function spawnFleetFromCivilization(homeBody: DynamicBodySpec): boolean {
    const civ = homeBody.civilization;
    if (!civ || !config.spawnFleetsEnabled || activeFleets.length >= MAX_ACTIVE_FLEETS) return false;
    const ownActive = activeFleets.filter((f) => f.homeBodyId === homeBody.id).length;
    if (ownActive >= 3) return false;

    const target = findFleetTarget(homeBody);
    if (!target) return false;

    fleetCounter += 1;
    // Upgrade fleet hardware, ship count, range & strike power every 2 civ levels up to Tier 9 (Lv 18+)
    const upgradeTier = Math.min(9, Math.floor(civ.level / 2));
    const shipClass =
      Math.random() < 0.48
        ? civ.preferredShipClass
        : SHIP_CLASSES[Math.floor(Math.random() * SHIP_CLASSES.length)];
    const shipCount = Math.min(
      24,
      5 + upgradeTier * 2 + Math.floor(Math.random() * (3 + Math.floor(upgradeTier / 2))),
    );

    const hostStarRef = homeBody.isHostStar
      ? homeBody
      : homeBody.hostStarId
        ? dynamicBodyMap.get(homeBody.hostStarId)
        : undefined;
    const hostStarRadius = hostStarRef?.radius ?? 1.24;
    const fleetScale = THREE.MathUtils.clamp(0.14 + hostStarRadius * 0.04, 0.16, 0.22);

    // 6-material Ultra-Realistic PBR bundle per fleet with crisp normal paneling & controlled bloom
    const hullMat = new THREE.MeshStandardMaterial({
      color: civ.trimHex,
      map: gfxTextures.hullAlbedoMap,
      normalMap: gfxTextures.hullNormalMap,
      normalScale: new THREE.Vector2(1.12, 1.12),
      roughnessMap: gfxTextures.hullRoughnessMap,
      metalnessMap: gfxTextures.hullMetalnessMap,
      metalness: 0.82,
      roughness: 0.34,
      envMapIntensity: 0.54,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: civ.armorHex,
      normalMap: gfxTextures.hullNormalMap,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughnessMap: gfxTextures.hullRoughnessMap,
      metalness: 0.78,
      roughness: 0.48,
      envMapIntensity: 0.42,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: civ.colorHex,
      metalness: 0.46,
      roughness: 0.44,
      emissive: new THREE.Color(civ.colorHex),
      emissiveIntensity: 0.22 + upgradeTier * 0.04,
      envMapIntensity: 0.48,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: civ.canopyHex,
      metalness: 0.88,
      roughness: 0.1,
      emissive: new THREE.Color(civ.canopyHex),
      emissiveIntensity: 0.36 + upgradeTier * 0.04,
      envMapIntensity: 0.85,
    });
    const reactorMat = new THREE.MeshBasicMaterial({
      color: civ.accentHex,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: civ.canopyHex,
    });

    const bundle: FleetMaterialBundle = {
      hullMat,
      armorMat,
      stripeMat,
      canopyMat,
      reactorMat,
      thrusterMat,
    };

    const formationType = fleetCounter % 4;
    const classHpMult =
      shipClass === 'dreadnought' || shipClass === 'carrier'
        ? 1.58
        : shipClass === 'ring_ark' || shipClass === 'cruiser'
          ? 1.38
          : shipClass === 'destroyer' || shipClass === 'saucer'
            ? 1.24
            : shipClass === 'frigate' || shipClass === 'corvette'
              ? 1.06
              : 0.92;
    const classHitsBonus =
      shipClass === 'dreadnought' || shipClass === 'carrier' || shipClass === 'cruiser'
        ? 3
        : shipClass === 'ring_ark' || shipClass === 'destroyer' || shipClass === 'saucer'
          ? 2
          : 1;

    _fleetVecA.copy(target.pos).sub(homeBody.pos);
    if (_fleetVecA.lengthSq() < 0.01) _fleetVecA.set(1, 0, 0);
    _fleetVecA.normalize();

    const fleetShips: FleetShip[] = [];
    const totalPower =
      civ.power *
      (0.78 + shipCount * 0.08) *
      (0.95 + fleetScale * 0.55) *
      (1 + upgradeTier * 0.22);
    const perShipPower = totalPower / shipCount;

    const escortSubClasses: ShipClass[] =
      shipClass === 'carrier'
        ? ['interceptor', 'stealth_wing', 'frigate']
        : shipClass === 'dreadnought'
          ? ['destroyer', 'corvette', 'frigate']
          : shipClass === 'ring_ark'
            ? ['ring_ark', 'stealth_wing', 'corvette']
            : shipClass === 'cruiser'
              ? ['cruiser', 'corvette', 'frigate']
              : shipClass === 'saucer'
                ? ['saucer', 'stealth_wing']
                : [shipClass, 'corvette', 'interceptor'];

    for (let s = 0; s < shipCount; s++) {
      const isMothership = s === 0;
      const individualScale = isMothership
        ? fleetScale * (1.18 + upgradeTier * 0.015)
        : fleetScale * (0.94 + Math.random() * 0.1);
      const daughterClass: ShipClass = isMothership
        ? shipClass
        : escortSubClasses[(s - 1) % escortSubClasses.length];
      const mesh = buildFleetShipMesh(daughterClass, individualScale, isMothership, bundle, upgradeTier);

      const offset = new THREE.Vector3();
      const spread = Math.max(0.32, fleetScale * (2.25 + upgradeTier * 0.12 + Math.random() * 0.2));
      if (isMothership) {
        offset.set(0, 0.08, 0);
      } else if (formationType === 0) {
        // Grand Swept V-Wing Chevron
        const row = Math.ceil(s / 2);
        const side = s % 2 === 1 ? -1 : 1;
        offset.set(side * row * spread * 1.1, ((s % 5) - 2) * 0.14, -row * spread * 0.88);
      } else if (formationType === 1) {
        // Wide Crescent Broadside Wall
        const col = s - (shipCount - 1) * 0.5;
        offset.set(col * spread * 1.0, ((s % 3) - 1) * 0.16, -Math.abs(col) * spread * 0.34);
      } else if (formationType === 2) {
        // Dual-Ring 3D Orbital Armada
        const a = ((s - 1) / Math.max(shipCount - 1, 1)) * Math.PI * 2;
        const ringScale = s % 2 === 0 ? 1.1 : 1.7;
        offset.set(Math.cos(a) * spread * ringScale, Math.sin(a * 2) * spread * 0.42, Math.sin(a) * spread * ringScale * 0.65 - 0.25);
      } else {
        // Multi-Echelon Staggered Assault Columns
        const lane = (s % 4) - 1.5;
        const depth = Math.floor((s - 1) / 4);
        offset.set(lane * spread * 1.0, ((s % 3) - 1) * 0.16, -(depth + 1) * spread * 0.92);
      }

      const startPos = homeBody.pos
        .clone()
        .addScaledVector(_fleetVecA, homeBody.radius + 0.48 + individualScale * 1.1)
        .add(offset);
      mesh.position.copy(startPos);
      scene.add(mesh);

      const maxHp =
        (220 + civ.level * 68) *
        classHpMult *
        (1.05 + fleetScale * 0.5) *
        (1 + upgradeTier * 0.34) *
        (isMothership ? 3.2 : 1.0);
      const maxColHits = Math.max(
        8,
        Math.round((8 + classHitsBonus + upgradeTier * 1.4) * (isMothership ? 2.1 : 1.0)),
      );

      const specialistRoleIdx = fleetCounter % 4;
      // Strictly 1 ship per fleet for each of the 4 special attacks (4 ships total); all others use normal lasers
      const specialMode: PilotWeaponMode | null =
        s < 4
          ? (['plasma_cannon', 'missile_salvo', 'ion_beam', 'nova_bomb'] as PilotWeaponMode[])[
              (specialistRoleIdx + s) % 4
            ]
          : null;

      fleetShips.push({
        mesh,
        pos: startPos,
        vel: _fleetVecA.clone().multiplyScalar(2.6 + upgradeTier * 0.32 + (isMothership ? 0 : 0.2)),
        formationOffset: offset,
        isMothership,
        escortAngle: ((s - 1) / Math.max(shipCount - 1, 1)) * Math.PI * 2,
        radius: fleetScale * (isMothership ? 0.68 : 0.42),
        hp: maxHp,
        maxHp,
        power: perShipPower * (isMothership ? 2.0 : 0.92),
        collisionHits: 0,
        maxCollisionHits: maxColHits,
        dustExposure: 0,
        hitCooldown: 0.4,
        fireCooldown: 0.95 + Math.random() * 0.85,
        ionCooldown: specialMode === 'ion_beam' ? 1.2 + Math.random() * 1.5 : 0,
        strafeSign: s % 2 === 0 ? 1 : -1,
        specialMode,
      });
    }

    const startAttackMode = fleetShips[0]?.specialMode ?? 'plasma_cannon';

    civ.shipsLaunched += shipCount;
    activeFleets.push({
      id: `fleet_${fleetCounter}`,
      factionId: civ.factionId,
      factionName: civ.factionName,
      homeBodyId: homeBody.id,
      homeStarSystemId: homeBody.starSystemId,
      homeHostStarId: homeBody.hostStarId,
      targetBodyId: target.id,
      primaryTargetBodyId: target.id,
      ignoredOpportunisticId: null,
      opportunisticCooldown: 1.5,
      combatKills: 0,
      allyFleetId: null,
      allyFactionName: null,
      shipClass,
      civLevel: civ.level,
      upgradeTier,
      currentAttackMode: startAttackMode,
      modeSwitchTimer: 999,
      fleetScale,
      colorHex: civ.colorHex,
      accentHex: civ.accentHex,
      basePower: totalPower,
      ships: fleetShips,
      bundle,
      materials: [hullMat, armorMat, stripeMat, canopyMat, reactorMat, thrusterMat],
      age: 0,
      maxAge: 120.0 + upgradeTier * 30.0,
      retargetCooldown: 0,
      droneSpawnCooldown: Math.max(5.5, 10.5 - upgradeTier * 0.85),
      patrolDir: _fleetVecA.clone().normalize(),
      patrolTimer: 6.0 + Math.random() * 5.0,
      center: homeBody.pos.clone(),
      boundRadius: 8.0,
    });

    triggerShockwave(homeBody.pos, civ.colorHex, homeBody.radius * 3.8, 0.55);
    refreshBodyCatalogInfo(homeBody);
    emitFleetsSummary(false);
    return true;
  }

  function destroyBodyFromFleetCombat(victim: DynamicBodySpec, attackerHomeBodyId?: string | null) {
    if (victim.permanentlyAbsorbed || victim.absorbedTimer > 0) return;

    if (victim.isHostStar) {
      ejectHostSatellites(victim);
    }
    triggerExplosion(victim.pos, Math.max(victim.radius * 1.85, 1.25), {
      coreHex: 0xfff7d6,
      midHex: 0xff6b1a,
      edgeHex: 0x6b1108,
      shockHex: 0xff9f43,
      debrisCount: 34,
      sparkCount: 220,
      flashPower: 155,
      duration: 1.3,
    });
    emitCosmicDustCloud(victim.pos, victim.vel, 1, 28, Math.max(victim.radius * 0.9, 0.42), 2.1, 0.28);

    if (followBodyId === victim.id) stopFollowing();

    if (config.respawnOnAbsorb && !victim.isCustom) {
      victim.absorbedTimer = 2.6;
      victim.group.visible = false;
      victim.trailLine.visible = false;
      victim.localOrbitRing.visible = false;
      victim.hostStarId = null;
      refreshBodyCatalogInfo(victim);
    } else {
      victim.permanentlyAbsorbed = true;
      victim.group.visible = false;
      victim.trailLine.visible = false;
      victim.localOrbitRing.visible = false;
      victim.hostStarId = null;
      if (victim.isCustom) {
        const vIdx = dynamicBodies.indexOf(victim);
        if (vIdx >= 0) dynamicBodies.splice(vIdx, 1);
        disposeCustomBody(victim);
      } else {
        refreshBodyCatalogInfo(victim);
      }
    }

    // Award planet/host-star destruction upgrade credit to attacking fleet's homeworld civilization!
    if (attackerHomeBodyId) {
      const attackerHome = dynamicBodies.find(
        (b) => b.id === attackerHomeBodyId && b.group.visible && !b.permanentlyAbsorbed,
      );
      if (attackerHome?.civilization) {
        const credit = victim.isHostStar ? 2 : 1;
        attackerHome.civilization.power += victim.isHostStar ? 95 : 28;
        let upgraded = false;
        for (let k = 0; k < credit; k++) {
          attackerHome.civilization.planetsDestroyed += 1;
          if (attackerHome.civilization.planetsDestroyed % 4 === 0) {
            upgradeHomeworldCivilization(attackerHome);
            upgraded = true;
          }
        }
        if (!upgraded) {
          refreshBodyCatalogInfo(attackerHome);
        }
      }
    }

    collisionTotal += 1;
    notifyCustomCatalog();
    emitStats();
  }

  function destroyShipWithBurst(fleet: SpaceFleet, shipIdx: number, colorHex: number) {
    const ship = fleet.ships[shipIdx];
    ship.hp = 0;
    const burstScale = ship.isMothership ? 1.15 : 0.45;
    triggerExplosion(ship.pos, Math.max(burstScale * fleet.fleetScale, 0.35), {
      coreHex: 0xffffff,
      midHex: colorHex,
      edgeHex: 0x4c1d95,
      shockHex: fleet.accentHex,
      debrisCount: ship.isMothership ? 14 : 5,
      sparkCount: ship.isMothership ? 90 : 42,
      flashPower: ship.isMothership ? 85 : 38,
      duration: ship.isMothership ? 0.92 : 0.62,
    });
    emitCosmicDustCloud(ship.pos, ship.vel, 4, ship.isMothership ? 16 : 8, 0.28, 1.4, 0.22);
    scene.remove(ship.mesh);
    fleet.ships.splice(shipIdx, 1);
    emitFleetsSummary(false);
  }

  const FLEET_ATTACK_MODES: PilotWeaponMode[] = [
    'plasma_cannon',
    'missile_salvo',
    'ion_beam',
    'nova_bomb',
  ];

  function computeFleetShotHit(
    dist: number,
    maxRange: number,
    upgradeTier: number,
    targetSpeed: number,
  ): boolean {
    const rangeFrac = THREE.MathUtils.clamp(dist / Math.max(maxRange, 1), 0, 1);
    const speedPenalty = THREE.MathUtils.clamp(targetSpeed * 0.015, 0, 0.22);
    const acc = THREE.MathUtils.clamp(
      0.68 - rangeFrac * 0.36 + upgradeTier * 0.015 - speedPenalty,
      0.24,
      0.74,
    );
    return Math.random() < acc;
  }

  function fireFleetShipWeapon(
    fleet: SpaceFleet,
    ship: FleetShip,
    aimPos: THREE.Vector3,
    targetBody: DynamicBodySpec | null,
    targetEnemyShip: FleetShip | null,
    targetIsPlayer: boolean,
    showPlasmaImpactBurst = true,
  ): PilotWeaponMode | 'normal_laser' {
    const tierBoost = fleet.upgradeTier;
    // Strictly enforce per-ship specialization: max 4 specialist ships per fleet (1 per mode); all others fire normal lasers
    let mode: PilotWeaponMode | 'normal_laser' = ship.specialMode ?? 'normal_laser';

    _fleetVecC.copy(aimPos).sub(ship.pos);
    const dist = Math.max(_fleetVecC.length(), 0.05);
    _fleetVecC.divideScalar(dist);
    _fleetVecB.crossVectors(_unitY, _fleetVecC);
    if (_fleetVecB.lengthSq() < 0.001) _fleetVecB.set(1, 0, 0);
    _fleetVecB.normalize();

    if (mode === 'ion_beam') {
      let activeFleetIonCount = 0;
      for (let bi = 0; bi < FLEET_ION_BEAM_POOL_SIZE; bi++) {
        if (fleetIonBeamPool[bi].active) activeFleetIonCount += 1;
      }
      const beam =
        ship.ionCooldown <= 0 && activeFleetIonCount < 4
          ? fleetIonBeamPool.find((fb) => !fb.active)
          : undefined;
      if (beam) {
        const beamDuration = ship.isMothership ? 1.15 : 0.92;
        ship.ionCooldown = Math.max(
          6.2,
          (ship.isMothership ? 7.2 : 8.5 + Math.random() * 2.5) - tierBoost * 0.14,
        );
        ship.fireCooldown = beamDuration + 1.15;
        beam.active = true;
        beam.age = 0;
        beam.maxAge = beamDuration;
        beam.tickCooldown = 0.08;
        beam.attackerFleet = fleet;
        beam.attackerShip = ship;
        beam.targetBodyId = targetBody ? targetBody.id : null;
        beam.targetShip = targetEnemyShip;
        beam.targetIsPlayer = targetIsPlayer;
        // Freeze firing line vector at launch so Ion Beam never locks/tracks dodging targets
        beam.originPos.copy(ship.pos).addScaledVector(_fleetVecC, ship.radius + 0.25);
        beam.aimDir.copy(_fleetVecC);
        beam.beamLen = THREE.MathUtils.clamp(dist + 18.0, 12.0, 96.0);
        beam.targetPos.copy(beam.originPos).addScaledVector(beam.aimDir, beam.beamLen);
        beam.beamWidth = (ship.isMothership ? 0.98 : 0.64) + tierBoost * 0.068;
        beam.damagePerTick = (22 + ship.power * 0.28) * (ship.isMothership ? 1.45 : 1.0);
        beam.colorHex = fleet.accentHex;
        beam.coreMat.color.setHex(0xe8faff);
        beam.outerMat.uniforms.uTime.value = simElapsed;
        beam.outerMat.uniforms.uOpacity.value = 0.84;
        beam.outerMat.uniforms.uIntensity.value = 1.08;
        beam.outerMat.uniforms.uCoreSoftness.value = 0.56;
        beam.outerMat.uniforms.uColorCore.value.setHex(0xdff8ff);
        beam.outerMat.uniforms.uColorOuter.value.setHex(fleet.accentHex);
        beam.outerMat.uniforms.uColorArc.value.setHex(fleet.colorHex);
        beam.helixMat.color.setHex(fleet.colorHex);
        beam.ringMat.color.setHex(0xfef08a);
        beam.muzzleMat.color.setHex(0xfef08a);
        beam.muzzleCoreMat.color.setHex(0xe0f9ff);
        beam.group.position.copy(beam.originPos);
        _shipQuat.setFromUnitVectors(_shipForward, beam.aimDir);
        beam.group.quaternion.copy(_shipQuat);
        beam.group.scale.set(beam.beamWidth, beam.beamWidth, beam.beamLen);
        beam.group.visible = true;
        emitCollisionBurst(beam.group.position, 0.55, 0.92, 1.0, 10, 3.0, 0.26);
        return 'ion_beam';
      }
      mode = 'normal_laser';
    }

    if (mode === 'nova_bomb') {
      const nb = novaBombPool.find((item) => !item.active);
      if (nb) {
        ship.fireCooldown = Math.max(
          2.15,
          (ship.isMothership ? 2.95 : 3.35 + Math.random() * 0.75) - tierBoost * 0.06,
        );
        nb.active = true;
        nb.age = 0;
        nb.maxAge = Math.min(2.25, dist / 15.0 + 0.65);
        nb.ownerType = 'fleet';
        nb.ownerFleetId = fleet.id;
        nb.ownerFactionId = fleet.factionId;
        nb.ownerHomeBodyId = fleet.homeBodyId;
        nb.ownerStarSystemId = fleet.homeStarSystemId;
        nb.ownerHostStarId = fleet.homeHostStarId;
        nb.blastColorHex = fleet.accentHex;
        nb.damagePower = (145 + ship.power * 0.8) * (ship.isMothership ? 1.5 : 1.0);
        nb.shellMat.color.setHex(fleet.accentHex);
        nb.pos.copy(ship.pos).addScaledVector(_fleetVecC, ship.radius + 0.45);
        nb.vel.copy(_fleetVecC).multiplyScalar(15.0 + tierBoost * 0.75);
        nb.mesh.position.copy(nb.pos);
        nb.mesh.scale.setScalar(ship.isMothership ? 1.05 : 0.76);
        nb.mesh.visible = true;
        emitCollisionBurst(nb.pos, 0.85, 0.72, 1.0, 10, 2.8, 0.28);
        return 'nova_bomb';
      }
      mode = 'normal_laser';
    }

    if (mode === 'missile_salvo') {
      const salvoCount = ship.isMothership ? Math.min(5, 3 + Math.floor(tierBoost / 3)) : 2;
      let launched = 0;
      for (let m = 0; m < salvoCount; m++) {
        const fMissile = homingMissilePool.find((hm) => !hm.active);
        if (!fMissile) break;
        const sideSign = m % 2 === 0 ? -1 : 1;
        const spreadTier = Math.floor(m / 2);
        fMissile.active = true;
        fMissile.age = 0;
        fMissile.maxAge = 4.2;
        fMissile.ownerType = 'fleet';
        fMissile.ownerFleetId = fleet.id;
        fMissile.targetBodyId = targetBody ? targetBody.id : null;
        fMissile.hostileFactionId = fleet.factionId;
        fMissile.ownerHomeBodyId = fleet.homeBodyId;
        fMissile.ownerStarSystemId = fleet.homeStarSystemId;
        fMissile.ownerHostStarId = fleet.homeHostStarId;
        fMissile.damagePower = (68 + ship.power * 0.42) * (ship.isMothership ? 1.4 : 1.0);
        fMissile.flareMat.color.setHex(m % 2 === 0 ? fleet.accentHex : 0xff9e2c);
        fMissile.pos
          .copy(ship.pos)
          .addScaledVector(_fleetVecC, ship.radius + 0.35)
          .addScaledVector(_fleetVecB, sideSign * (0.28 + spreadTier * 0.22));
        fMissile.vel
          .copy(_fleetVecC)
          .multiplyScalar(15.5 + tierBoost * 0.75)
          .addScaledVector(_fleetVecB, sideSign * (2.6 + spreadTier * 1.4))
          .addScaledVector(_unitY, 1.6 + (m % 2) * 1.1);
        fMissile.mesh.position.copy(fMissile.pos);
        fMissile.mesh.scale.setScalar(ship.isMothership ? 0.85 : 0.55);
        fMissile.mesh.visible = true;
        emitCollisionBurst(fMissile.pos, 1.0, 0.72, 0.28, 5, 1.8, 0.2);
        launched += 1;
      }
      if (launched > 0) {
        ship.fireCooldown = Math.max(
          1.85,
          (ship.isMothership ? 2.35 : 2.75 + Math.random() * 0.65) - tierBoost * 0.055,
        );
        return 'missile_salvo';
      }
      mode = 'normal_laser';
    }

    if (mode === 'plasma_cannon') {
      // Dedicated Plasma Rapid Multi-Barrel Specialist
      ship.fireCooldown = Math.max(
        0.55,
        (ship.isMothership ? 0.72 : 0.88 + Math.random() * 0.28) - tierBoost * 0.025,
      );
      const barrelOffsets =
        ship.isMothership || tierBoost >= 4 ? [-0.42, -0.14, 0.14, 0.42] : [-0.22, 0.22];
      const boltSpeed = (ship.isMothership ? 27.0 : 24.0) + tierBoost * 1.4;
      const boltThick = (ship.isMothership ? 1.02 : 0.76) + tierBoost * 0.075;
      for (let bi = 0; bi < barrelOffsets.length; bi++) {
        _fleetVecA
          .copy(ship.pos)
          .addScaledVector(_fleetVecC, ship.radius + 0.12)
          .addScaledVector(_fleetVecB, barrelOffsets[bi] * Math.max(0.24, fleet.fleetScale * 1.35));
        spawnLaserBolt(
          _fleetVecA,
          aimPos,
          bi % 2 === 0 ? fleet.accentHex : fleet.colorHex,
          boltSpeed,
          boltThick,
        );
      }
      if (showPlasmaImpactBurst) {
        emitCollisionBurst(aimPos, 0.85, 0.9, 1.0, ship.isMothership ? 7 : 4, 2.2, 0.22);
      }
      return 'plasma_cannon';
    }

    // Standard Non-Specialist Escort Ship: single normal laser shot at measured pace
    ship.fireCooldown = Math.max(1.05, 1.35 + Math.random() * 0.55 - tierBoost * 0.035);
    const stdSpeed = 21.5 + tierBoost * 1.1;
    _fleetVecA.copy(ship.pos).addScaledVector(_fleetVecC, ship.radius + 0.12);
    spawnLaserBolt(_fleetVecA, aimPos, fleet.colorHex, stdSpeed, 0.58 + tierBoost * 0.04);
    if (showPlasmaImpactBurst) {
      emitCollisionBurst(aimPos, 0.75, 0.85, 1.0, 3, 1.6, 0.18);
    }
    return 'normal_laser';
  }

  const nearbyFleetsScratch: SpaceFleet[] = [];

  function updateCivilizationsAndFleets(
    activeDelta: number,
    simElapsedNow: number,
    activeBodyList?: DynamicBodySpec[],
  ) {
    const bodyList = activeBodyList ?? dynamicBodies;

    // Advance pre-allocated laser bolts even when fleet count fluctuates
    for (let i = 0; i < LASER_BOLT_POOL_SIZE; i++) {
      const bolt = laserBoltPool[i];
      if (!bolt.active) continue;
      bolt.age += activeDelta;
      if (bolt.age >= bolt.maxAge) {
        bolt.active = false;
        bolt.mesh.visible = false;
      } else {
        bolt.mesh.position.addScaledVector(bolt.vel, activeDelta);
        const fade = 1.0 - bolt.age / bolt.maxAge;
        bolt.mat.opacity = fade * 0.92;
        bolt.coreMat.opacity = fade;
      }
    }

    let statsNeedEmit = false;
    let catalogNeedNotify = false;
    let fleetsNeedEmit = false;

    // Pre-compute each fleet's center & bounding radius once per frame for O(1) spatial culling
    for (let fIdx = 0; fIdx < activeFleets.length; fIdx++) {
      const fl = activeFleets[fIdx];
      if (fl.ships.length === 0) {
        fl.boundRadius = 0;
        continue;
      }
      fl.center.set(0, 0, 0);
      for (let s = 0; s < fl.ships.length; s++) {
        fl.center.add(fl.ships[s].pos);
      }
      fl.center.divideScalar(fl.ships.length);
      let maxRSq = 4.0;
      for (let s = 0; s < fl.ships.length; s++) {
        const dSq = fl.ships[s].pos.distanceToSquared(fl.center);
        if (dSq > maxRSq) maxRSq = dSq;
      }
      fl.boundRadius = Math.sqrt(maxRSq) + 1.5;
    }

    // Advance pre-allocated Fleet Ion Beams (sustained piercing lance + particle sparks + tick damage)
    for (let i = 0; i < FLEET_ION_BEAM_POOL_SIZE; i++) {
      const beam = fleetIonBeamPool[i];
      if (!beam.active) continue;
      beam.age += activeDelta;
      beam.tickCooldown -= activeDelta;

      const attShip = beam.attackerShip;
      const attFleet = beam.attackerFleet;
      if (
        !attShip ||
        !attFleet ||
        attShip.hp <= 0 ||
        attFleet.ships.length === 0 ||
        beam.age >= beam.maxAge
      ) {
        beam.active = false;
        beam.group.visible = false;
        beam.attackerFleet = null;
        beam.attackerShip = null;
        beam.targetShip = null;
        continue;
      }

      let liveTargetBody: DynamicBodySpec | null = null;
      if (beam.targetBodyId) {
        const tb = dynamicBodyMap.get(beam.targetBodyId);
        if (tb && tb.group.visible && !tb.permanentlyAbsorbed && tb.absorbedTimer <= 0) {
          liveTargetBody = tb;
        }
      }

      // Non-locking Ion Beam fires along its frozen firing axis with only slight dispersion sway
      beam.originPos.copy(attShip.pos).addScaledVector(beam.aimDir, attShip.radius + 0.25);
      _fleetVecB.crossVectors(_unitY, beam.aimDir);
      if (_fleetVecB.lengthSq() < 0.001) _fleetVecB.set(1, 0, 0);
      _fleetVecB.normalize();
      const swayLateral = Math.sin(simElapsedNow * 5.2 + i * 2.1) * 0.028;
      const swayUp = Math.cos(simElapsedNow * 4.4 + i) * 0.018;
      _fleetVecC
        .copy(beam.aimDir)
        .addScaledVector(_fleetVecB, swayLateral)
        .addScaledVector(_unitY, swayUp)
        .normalize();
      const beamLen = beam.beamLen;
      beam.targetPos.copy(beam.originPos).addScaledVector(_fleetVecC, beamLen);

      const ignT = Math.min(1.0, beam.age / 0.08);
      const frac = ignT * Math.min(1.0, (beam.maxAge - beam.age) / 0.24);
      const flicker = 0.88 + Math.sin(simElapsedNow * 52.0 + i * 2.1) * 0.12;
      beam.coreMat.opacity = frac * flicker * 0.78;
      beam.outerMat.uniforms.uTime.value = simElapsedNow + i * 0.37;
      beam.outerMat.uniforms.uOpacity.value = frac * 0.82;
      beam.outerMat.uniforms.uIntensity.value = 1.02 + Math.sin(simElapsedNow * 38.0 + i) * 0.12;
      beam.helixMat.opacity = frac * 0.72;
      beam.ringMat.opacity = frac * 0.68;
      beam.muzzleMat.opacity = frac * 0.72;
      beam.muzzleCoreMat.opacity = frac * 0.78;

      beam.group.position.copy(beam.originPos);
      _shipQuat.setFromUnitVectors(_shipForward, _fleetVecC);
      beam.group.quaternion.copy(_shipQuat);
      const radialS = beam.beamWidth * (0.94 + Math.sin(simElapsedNow * 40.0 + i) * 0.14) * Math.max(0.35, frac);
      beam.group.scale.set(radialS, radialS, Math.max(1.2, beamLen));
      beam.helixMesh.rotation.z += activeDelta * 15.5;
      beam.helixMeshB.rotation.z -= activeDelta * 12.5;
      beam.muzzleMesh.rotation.z += activeDelta * 10.5;
      const fmPulse = 0.8 + Math.sin(simElapsedNow * 42.0 + i) * 0.2;
      beam.muzzleCoreMesh.scale.set(fmPulse * 0.85, fmPulse * 0.85, (0.9 / Math.max(1.2, beamLen)) * fmPulse);
      for (let fr = 0; fr < beam.rings.length; fr++) {
        const ringT = (simElapsedNow * 2.6 + fr * 0.33 + i * 0.11) % 1.0;
        beam.rings[fr].position.z = 0.02 + ringT * 0.84;
        const rs = 0.65 + Math.sin(ringT * Math.PI) * 0.55;
        beam.rings[fr].scale.set(rs, rs, 1.0 / Math.max(1.2, beamLen));
      }

      if (activeDelta > 0) {
        // Dense fine glowing ion sparks along beam & impact point
        for (let p = 0; p < 3; p++) {
          const tAlong = Math.random();
          const px = beam.group.position.x + _fleetVecC.x * beamLen * tAlong + (Math.random() - 0.5) * 0.35;
          const py = beam.group.position.y + _fleetVecC.y * beamLen * tAlong + (Math.random() - 0.5) * 0.35;
          const pz = beam.group.position.z + _fleetVecC.z * beamLen * tAlong + (Math.random() - 0.5) * 0.35;
          emitSpark(
            px,
            py,
            pz,
            _fleetVecC.x * 8.0 + (Math.random() - 0.5) * 3.5,
            _fleetVecC.y * 8.0 + (Math.random() - 0.5) * 3.5,
            _fleetVecC.z * 8.0 + (Math.random() - 0.5) * 3.5,
            0.55,
            0.94,
            1.0,
            0.24,
            0.16,
          );
        }
      }

      if (beam.tickCooldown <= 0) {
        beam.tickCooldown = 0.16;
        const pointOnBeam = (candidate: THREE.Vector3, hitRadius: number): boolean => {
          _missAimPos.copy(candidate).sub(beam.originPos);
          const dAlong = THREE.MathUtils.clamp(_missAimPos.dot(_fleetVecC), 0, beamLen);
          _fleetVecA.copy(beam.originPos).addScaledVector(_fleetVecC, dAlong);
          return _fleetVecA.distanceToSquared(candidate) <= hitRadius * hitRadius;
        };

        if (beam.targetIsPlayer && config.pilotMode && playerInvulnTimer <= 0) {
          const pRadius = (config.pilotShipClass === 'fortress' ? 3.8 : 0.45) + beam.beamWidth * 0.75;
          if (pointOnBeam(playerPos, pRadius)) {
            emitCollisionBurst(playerPos, 0.45, 0.92, 1.0, 8, 3.2, 0.28);
            applyDamageToPlayer(12 + attFleet.upgradeTier * 3, beam.originPos, beam.colorHex);
            statsNeedEmit = true;
          }
        } else if (beam.targetShip && beam.targetShip.hp > 0) {
          const sRadius = beam.targetShip.radius + beam.beamWidth * 0.85;
          if (pointOnBeam(beam.targetShip.pos, sRadius)) {
            emitCollisionBurst(beam.targetShip.pos, 0.45, 0.92, 1.0, 8, 3.2, 0.28);
            beam.targetShip.hp -= beam.damagePerTick * 0.68;
            beam.targetShip.lastAttackerHomeBodyId = attFleet.homeBodyId;
            beam.targetShip.lastAttackerFleetId = attFleet.id;
            if (beam.targetShip.hp <= 0) {
              beam.targetShip.collisionHits = beam.targetShip.maxCollisionHits;
            }
          }
        } else if (liveTargetBody) {
          const bRadius = liveTargetBody.radius + beam.beamWidth * 0.85;
          if (pointOnBeam(liveTargetBody.pos, bRadius)) {
            emitCollisionBurst(liveTargetBody.pos, 0.45, 0.92, 1.0, 8, 3.2, 0.28);
            if (liveTargetBody.collisionCooldown <= 0) {
              liveTargetBody.collisionCooldown = 0.28;
              liveTargetBody.collisionHits += attShip.isMothership ? 2 : 1;
              refreshBodyCatalogInfo(liveTargetBody);
              catalogNeedNotify = true;
            }
            if (liveTargetBody.collisionHits >= liveTargetBody.maxHits) {
              destroyBodyFromFleetCombat(liveTargetBody, attFleet.homeBodyId);
              if (attFleet.targetBodyId === liveTargetBody.id) {
                attFleet.targetBodyId = null;
                attFleet.retargetCooldown = 0.5;
              }
              statsNeedEmit = true;
              catalogNeedNotify = true;
              beam.targetBodyId = null;
            }
          }
        }
      }
    }

    // 1. Civilization orbital ring animation + periodic fleet launches
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      const civ = b.civilization;
      if (!civ || !b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0) continue;

      if (civ.haloMesh) {
        civ.haloMesh.rotation.z += activeDelta * 0.75;
      }
      if (civ.cityRingPoints) {
        civ.cityRingPoints.rotation.y -= activeDelta * 0.45;
      }

      civ.defenseCooldown = Math.max(0, civ.defenseCooldown - activeDelta);
      // Organic strength growth up to expanded level ceiling
      const maxCivPow = 180 + civ.level * 135;
      if (civ.power < maxCivPow) {
        civ.power = Math.min(maxCivPow, civ.power + activeDelta * 1.55);
      }

      civ.launchTimer -= activeDelta;
      if (civ.launchTimer <= 0) {
        civ.launchTimer = 3.8 + Math.random() * 4.2;
        if (spawnFleetFromCivilization(b)) {
          statsNeedEmit = true;
          catalogNeedNotify = true;
        }
      }

      // 1b. Planetary Defense: launch homing interceptor missiles chasing approaching ships (no normal lasers)
      if (civ.defenseCooldown <= 0) {
        const defenseRange = b.radius + 20.0 + civ.level * 1.6;
        const defenseRangeSq = defenseRange * defenseRange;

        const nearbyThreatTargets: THREE.Vector3[] = [];
        let closestThreatDistSq = defenseRangeSq;

        if (config.pilotMode && playerInvulnTimer <= 0) {
          const dPlayerSq = _fleetVecA.copy(playerPos).sub(b.pos).lengthSq();
          if (dPlayerSq < defenseRangeSq) {
            closestThreatDistSq = Math.min(closestThreatDistSq, dPlayerSq);
            nearbyThreatTargets.push(playerPos);
          }
        }

        for (let fi = 0; fi < activeFleets.length; fi++) {
          const fl = activeFleets[fi];
          if (
            areFactionsAllied(
              civ.factionId,
              fl.factionId,
              b.id,
              fl.homeBodyId,
              b.starSystemId,
              fl.homeStarSystemId,
              b.hostStarId,
              fl.homeHostStarId,
            )
          ) {
            continue;
          }
          for (let si = 0; si < fl.ships.length; si++) {
            const sh = fl.ships[si];
            const dSq = _fleetVecA.copy(sh.pos).sub(b.pos).lengthSq();
            if (dSq < defenseRangeSq) {
              closestThreatDistSq = Math.min(closestThreatDistSq, dSq);
              nearbyThreatTargets.push(sh.pos);
            }
          }
        }

        if (nearbyThreatTargets.length > 0) {
          civ.defenseCooldown = Math.max(1.05, 2.05 - civ.level * 0.065);
          const salvoCount = civ.level >= 8 ? 4 : civ.level >= 4 ? 3 : civ.level >= 2 ? 2 : 1;
          for (let k = 0; k < salvoCount; k++) {
            const defMissile = homingMissilePool.find((hm) => !hm.active);
            if (!defMissile) break;
            const aimTarget = nearbyThreatTargets[k % nearbyThreatTargets.length];
            _fleetVecC.copy(aimTarget).sub(b.pos).normalize();
            _fleetVecB.crossVectors(_unitY, _fleetVecC);
            if (_fleetVecB.lengthSq() < 0.001) _fleetVecB.set(1, 0, 0);
            _fleetVecB.normalize();
            const fanSide = salvoCount === 1 ? 0 : k - (salvoCount - 1) * 0.5;
            defMissile.active = true;
            defMissile.age = 0;
            defMissile.maxAge = 4.6;
            defMissile.targetBodyId = null;
            defMissile.hostileFactionId = civ.factionId;
            defMissile.ownerType = 'civ_defense';
            defMissile.ownerFleetId = null;
            defMissile.ownerHomeBodyId = b.id;
            defMissile.ownerStarSystemId = b.starSystemId;
            defMissile.ownerHostStarId = b.hostStarId;
            defMissile.damagePower = 78 + civ.level * 16;
            defMissile.flareMat.color.setHex(civ.accentHex);
            defMissile.pos
              .copy(b.pos)
              .addScaledVector(_fleetVecC, b.radius + 0.42)
              .addScaledVector(_fleetVecB, fanSide * 0.45);
            defMissile.vel
              .copy(_fleetVecC)
              .multiplyScalar(19.0 + civ.level * 0.35)
              .addScaledVector(_fleetVecB, fanSide * 3.2)
              .addScaledVector(_unitY, (k % 2 === 0 ? 1 : -1) * 1.4);
            defMissile.mesh.position.copy(defMissile.pos);
            defMissile.mesh.scale.setScalar(0.78);
            defMissile.mesh.visible = true;
            emitCollisionBurst(defMissile.pos, 0.75, 0.9, 1.0, 5, 1.8, 0.22);
          }

          // Scramble emergency interceptor fleet faster when enemy closes in or attacks
          if (closestThreatDistSq < (b.radius + 9.5) * (b.radius + 9.5) || b.collisionHits > 0) {
            civ.launchTimer = Math.min(civ.launchTimer, 1.5);
            if (Math.random() < 0.32) {
              triggerShockwave(b.pos, civ.accentHex, b.radius * 2.5, 0.42);
            }
          }
        }
      }
    }

    // 2. Fleet Steering, Avoidance, Mothership Escort Sync, Combat, & Dust/Planet Collisions
    for (let fIdx = activeFleets.length - 1; fIdx >= 0; fIdx--) {
      const fleet = activeFleets[fIdx];
      fleet.age += activeDelta;
      fleet.retargetCooldown = Math.max(0, fleet.retargetCooldown - activeDelta);
      fleet.opportunisticCooldown = Math.max(0, fleet.opportunisticCooldown - activeDelta);
      fleet.droneSpawnCooldown = Math.max(0, fleet.droneSpawnCooldown - activeDelta);
      fleet.patrolTimer -= activeDelta;
      if (fleet.patrolTimer <= 0) {
        fleet.patrolTimer = 7.0 + Math.random() * 6.0;
        const dCenterBh1 = fleet.center.distanceTo(bh1Pos);
        if (dCenterBh1 < 60) {
          // Steer outward away from the central black hole into deep open space
          fleet.patrolDir
            .copy(fleet.center)
            .sub(bh1Pos)
            .add(new THREE.Vector3((Math.random() - 0.5) * 35, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 35))
            .normalize();
        } else if (dCenterBh1 > 440) {
          // Sweep tangentially back toward mid-cosmos battlefronts
          _fleetVecA.copy(bh1Pos).sub(fleet.center).normalize();
          _fleetVecB.crossVectors(_unitY, _fleetVecA).normalize();
          fleet.patrolDir
            .copy(_fleetVecA)
            .multiplyScalar(0.55)
            .addScaledVector(_fleetVecB, Math.random() < 0.5 ? 0.8 : -0.8)
            .normalize();
        } else {
          fleet.patrolDir
            .set(Math.random() - 0.5, (Math.random() - 0.5) * 0.36, Math.random() - 0.5)
            .normalize();
        }
      }
      // Keep fleet flagship weapon tag synced cleanly without cycling roles mid-battle
      const mothershipTag = fleet.ships.find((sh) => sh.isMothership)?.specialMode;
      if (mothershipTag && fleet.currentAttackMode !== mothershipTag) {
        fleet.currentAttackMode = mothershipTag;
      }

      const homeCivRef = dynamicBodyMap.get(fleet.homeBodyId)?.civilization;
      if (homeCivRef && homeCivRef.level > fleet.civLevel) {
        fleet.civLevel = homeCivRef.level;
        fleet.upgradeTier = Math.max(fleet.upgradeTier, Math.min(9, Math.floor(fleet.civLevel / 2)));
        fleetsNeedEmit = true;
      }
      const hasAntiGravity = fleet.civLevel >= 6;

      if (fleet.ships.length === 0 || fleet.age >= fleet.maxAge) {
        if (followBodyId === `fleet:${fleet.id}`) stopFollowing();
        disposeFleet(fleet);
        activeFleets.splice(fIdx, 1);
        statsNeedEmit = true;
        fleetsNeedEmit = true;
        continue;
      }

      const mothership = fleet.ships.find((sh) => sh.isMothership) ?? null;
      const droneCap = 9 + fleet.upgradeTier * 2;
      if (
        mothership &&
        config.spawnFleetsEnabled &&
        fleet.droneSpawnCooldown <= 0 &&
        fleet.ships.length < droneCap
      ) {
        fleet.droneSpawnCooldown = Math.max(4.5, 10.5 - fleet.upgradeTier * 0.65);
        spawnDaughterDroneFromMothership(fleet, mothership);
        fleetsNeedEmit = true;
      }

      let target = fleet.targetBodyId
        ? dynamicBodyMap.get(fleet.targetBodyId) ?? null
        : null;
      if (
        target &&
        (!target.group.visible ||
          target.permanentlyAbsorbed ||
          target.absorbedTimer > 0 ||
          target.singularityForm !== 'none' ||
          isFriendlySystemBody(
            target,
            fleet.homeBodyId,
            fleet.homeStarSystemId,
            fleet.homeHostStarId,
            fleet.factionId,
          ))
      ) {
        target = null;
        fleet.targetBodyId = null;
      }

      // If an opportunistic side target was finished or lost, resume primary target if still valid!
      if (!target && fleet.primaryTargetBodyId && fleet.primaryTargetBodyId !== fleet.targetBodyId) {
        const primaryCand = dynamicBodyMap.get(fleet.primaryTargetBodyId) ?? null;
        if (
          primaryCand &&
          primaryCand.group.visible &&
          !primaryCand.permanentlyAbsorbed &&
          primaryCand.absorbedTimer <= 0 &&
          primaryCand.singularityForm === 'none' &&
          (!primaryCand.isHostStar || !hasAliveSystemPlanets(primaryCand)) &&
          !isFriendlySystemBody(
            primaryCand,
            fleet.homeBodyId,
            fleet.homeStarSystemId,
            fleet.homeHostStarId,
            fleet.factionId,
          )
        ) {
          target = primaryCand;
          fleet.targetBodyId = primaryCand.id;
          fleetsNeedEmit = true;
        }
      }

      if (!target && fleet.retargetCooldown <= 0) {
        const homeRef = dynamicBodyMap.get(fleet.homeBodyId);
        if (homeRef && homeRef.group.visible && !homeRef.permanentlyAbsorbed) {
          target = findFleetTarget(homeRef, fleet.targetBodyId);
        } else {
          const lead = fleet.ships[0];
          const bhSafeR = Math.max(28.0, DISK_THERMAL_RADIUS * currentBhScale * 1.9);
          let bestScore = Infinity;
          for (let i = 0; i < dynamicBodies.length; i++) {
            const cand = dynamicBodies[i];
            if (
              !cand.group.visible ||
              cand.permanentlyAbsorbed ||
              cand.absorbedTimer > 0 ||
              cand.singularityForm !== 'none' ||
              (cand.isHostStar && hasAliveSystemPlanets(cand)) ||
              isFriendlySystemBody(
                cand,
                fleet.homeBodyId,
                fleet.homeStarSystemId,
                fleet.homeHostStarId,
                fleet.factionId,
              )
            ) {
              continue;
            }
            const starWeight = cand.isHostStar ? 0.85 : 1.0;
            const civPriority = cand.civilization ? 0.55 : 1.0;
            const bhHazard = cand.pos.distanceTo(bh1Pos) < bhSafeR ? 3.6 : 1.0;
            const d =
              _fleetVecA.copy(cand.pos).sub(lead.pos).length() *
              starWeight *
              civPriority *
              bhHazard *
              (0.6 + Math.random() * 0.9);
            if (d < bestScore) {
              bestScore = d;
              target = cand;
            }
          }
        }
        fleet.targetBodyId = target ? target.id : null;
        fleet.primaryTargetBodyId = fleet.targetBodyId;
        fleet.retargetCooldown = 1.2;
        fleetsNeedEmit = true;
      }

      let fleetPower = 0;
      for (let s = 0; s < fleet.ships.length; s++) {
        fleetPower += fleet.ships[s].power;
      }
      _fleetCenter.copy(fleet.center);

      // Resolve dynamic diplomacy (10% Ally vs 90% Hostile) & build spatial nearby-fleet list once per fleet
      let nearestAllyLeadPos: THREE.Vector3 | null = null;
      let nearestAllyDistSq = Infinity;
      let nearestEnemyFleetLead: FleetShip | null = null;
      let nearestEnemyFleetDistSq = Infinity;
      const encounterRange = 135 + fleet.upgradeTier * 10;
      const encounterRangeSq = encounterRange * encounterRange;
      nearbyFleetsScratch.length = 0;
      nearbyFleetsScratch.push(fleet);
      for (let oIdx = 0; oIdx < activeFleets.length; oIdx++) {
        const otherFleet = activeFleets[oIdx];
        if (otherFleet === fleet || otherFleet.ships.length === 0) continue;
        const maxCullR = fleet.boundRadius + otherFleet.boundRadius + encounterRange;
        if (otherFleet.center.distanceToSquared(_fleetCenter) > maxCullR * maxCullR) continue;
        nearbyFleetsScratch.push(otherFleet);
        const otherLead = otherFleet.ships.find((sh) => sh.isMothership) ?? otherFleet.ships[0];
        const dMeetSq = _fleetVecA.copy(otherLead.pos).sub(_fleetCenter).lengthSq();
        if (dMeetSq <= encounterRangeSq) {
          const relation = resolveFleetEncounterDiplomacy(fleet, otherFleet);
          if (relation === 'ally' && dMeetSq < nearestAllyDistSq) {
            nearestAllyDistSq = dMeetSq;
            nearestAllyLeadPos = otherLead.pos;
          } else if (relation === 'hostile' && dMeetSq < nearestEnemyFleetDistSq) {
            nearestEnemyFleetDistSq = dMeetSq;
            nearestEnemyFleetLead = otherLead;
          }
        }
      }

      // Opportunistic mid-flight target choice: divert to a nearby enemy planet or skip it & keep flying
      if (fleet.opportunisticCooldown <= 0) {
        const distCurrentSq = target
          ? _fleetVecA.copy(target.pos).sub(_fleetCenter).lengthSq()
          : Infinity;
        const alreadyBesieging = target ? distCurrentSq < Math.pow(target.radius + 9.0, 2) : false;
        if (!alreadyBesieging) {
          const oppRange = 90 + fleet.upgradeTier * 8;
          let oppBest: DynamicBodySpec | null = null;
          let oppBestSq = oppRange * oppRange;
          for (let i = 0; i < dynamicBodies.length; i++) {
            const cand = dynamicBodies[i];
            if (
              !cand.group.visible ||
              cand.permanentlyAbsorbed ||
              cand.absorbedTimer > 0 ||
              cand.singularityForm !== 'none' ||
              cand.id === fleet.targetBodyId ||
              cand.id === fleet.ignoredOpportunisticId ||
              (cand.isHostStar && hasAliveSystemPlanets(cand)) ||
              isFriendlySystemBody(
                cand,
                fleet.homeBodyId,
                fleet.homeStarSystemId,
                fleet.homeHostStarId,
                fleet.factionId,
              )
            ) {
              continue;
            }
            const dSq = _fleetVecA.copy(cand.pos).sub(_fleetCenter).lengthSq();
            if (dSq < oppBestSq) {
              oppBestSq = dSq;
              oppBest = cand;
            }
          }
          if (oppBest) {
            if (!target || Math.random() < 0.65) {
              if (!fleet.primaryTargetBodyId && fleet.targetBodyId) {
                fleet.primaryTargetBodyId = fleet.targetBodyId;
              }
              target = oppBest;
              fleet.targetBodyId = oppBest.id;
              fleet.opportunisticCooldown = 3.8;
              fleetsNeedEmit = true;
            } else {
              fleet.ignoredOpportunisticId = oppBest.id;
              fleet.opportunisticCooldown = 5.2;
            }
          }
        }
      }

      const isBesiegingPlanet =
        target !== null && fleet.center.distanceToSquared(target.pos) < Math.pow(target.radius + 16.0, 2);

      for (let s = fleet.ships.length - 1; s >= 0; s--) {
        const ship = fleet.ships[s];
        ship.hitCooldown = Math.max(0, ship.hitCooldown - activeDelta);
        ship.fireCooldown = Math.max(0, ship.fireCooldown - activeDelta);
        ship.ionCooldown = Math.max(0, ship.ionCooldown - activeDelta);

        let destroyed = false;
        let hitByBlackHoleDisk = false;

        // 2a. Check Black Hole horizon instant absorption/destruction & accretion disk particle collision damage
        const centralTypeF = config.centralBlackHoleType ?? 'bh3';
        const hasBinaryF = isBinaryBh2CompanionEnabled(config) && !binaryMerged;
        const bh1Horizon = HORIZON_CAPTURE_BASE * currentBhScale;
        const centralGlowVal =
          centralTypeF === 'bh3'
            ? config.bh3.diskGlowSize
            : centralTypeF === 'bh2'
              ? config.bh2.diskGlowSize
              : (config.diskGlowSize ?? 1.0);
        const centralRotVal =
          centralTypeF === 'bh3'
            ? config.bh3.diskRotationSpeed
            : centralTypeF === 'bh2'
              ? config.bh2.diskRotationSpeed
              : config.diskRotationSpeed;
        const centralDiskShown =
          centralTypeF === 'bh3' ? config.bh3.visible : centralTypeF === 'bh2' ? config.bh2.showDisk : true;
        const bh1GlowScale = THREE.MathUtils.lerp(1.0, Math.max(centralGlowVal, 0.35), 0.72);
        const bh1DiskOuterR = (2.30 + 22.8 * bh1GlowScale) * currentBhScale;
        const diskDmgSpeed = 0.7 + Math.min(centralRotVal, 4.0) * 0.35;
        _fleetVecA.copy(ship.pos).sub(bh1Pos);
        const dBh1 = _fleetVecA.length();
        if (dBh1 < bh1Horizon * 1.24) {
          destroyed = true;
          absorbedTotal += 1;
          emitCollisionBurst(ship.pos, 1.0, 0.55, 0.18, 16, 4.2, 0.42);
        } else {
          const planarBh1 = Math.hypot(_fleetVecA.x, _fleetVecA.z);
          if (centralDiskShown && planarBh1 > 2.1 * currentBhScale && planarBh1 < bh1DiskOuterR && Math.abs(_fleetVecA.y) < 1.55 * currentBhScale) {
            const innerBoost = planarBh1 < DISK_THERMAL_RADIUS * currentBhScale ? 1.35 : 0.85;
            ship.dustExposure += activeDelta * (1.55 + Math.min(centralRotVal, 6.0) * 0.85) * innerBoost;
            ship.hp -= activeDelta * (26 + ship.maxHp * 0.16) * diskDmgSpeed * innerBoost;
            hitByBlackHoleDisk = true;
          }
          if (dBh1 < bh1Horizon * 1.85) {
            ship.hp -= activeDelta * (140 + ship.maxHp * 0.34);
            hitByBlackHoleDisk = true;
          }
        }

        if (!destroyed && hasBinaryF) {
          _fleetVecA.copy(ship.pos).sub(bh2Pos);
          const dBh2Check = _fleetVecA.length();
          const bh2HorScale = currentBh2Scale;
          const bh2Horizon = HORIZON_CAPTURE_BASE * bh2HorScale;
          const bh2GlowScale = THREE.MathUtils.lerp(1.0, Math.max(config.bh2.diskGlowSize, 0.35), 0.72);
          const bh2DiskOuterR = (2.30 + 22.4 * bh2GlowScale) * bh2HorScale;
          const bh2HalfH = 1.65 * Math.max(config.bh2.diskThickness, 0.5) * bh2HorScale;
          const bh2Rot = Math.min(config.bh2.diskRotationSpeed, 6.0);
          const bh2DmgSpeed = THREE.MathUtils.clamp(0.45 + bh2Rot * 0.45, 0.25, 3.8);
          const planarBh2 = Math.hypot(_fleetVecA.x, _fleetVecA.z);
          if (dBh2Check < bh2Horizon * 1.24) {
            destroyed = true;
            absorbedTotal += 1;
            emitCollisionBurst(ship.pos, 0.38, 0.85, 1.0, 16, 4.2, 0.42);
          } else {
            if (
              config.bh2.showDisk &&
              planarBh2 > 2.1 * bh2HorScale &&
              planarBh2 < bh2DiskOuterR &&
              Math.abs(_fleetVecA.y) < bh2HalfH
            ) {
              ship.dustExposure += activeDelta * (1.45 + bh2Rot * 0.8);
              ship.hp -= activeDelta * (24 + ship.maxHp * 0.15) * bh2DmgSpeed;
              hitByBlackHoleDisk = true;
            }
            if (dBh2Check < bh2Horizon * 1.85) {
              ship.hp -= activeDelta * (140 + ship.maxHp * 0.34);
              hitByBlackHoleDisk = true;
            }
          }
        }

        if (!destroyed) {
          for (let c = 0; c < customBlackHoles.length; c++) {
            const cbh = customBlackHoles[c];
            _fleetVecA.copy(ship.pos).sub(cbh.pos);
            const dCustom = _fleetVecA.length();
            const cHor = cbh.baseHorizonRadius * cbh.settings.size;
            const cGlowScale = THREE.MathUtils.lerp(1.0, Math.max(cbh.settings.diskGlowSize ?? 1.0, 0.35), 0.72);
            const cDiskOuterR = (2.30 + 20.8 * cGlowScale) * cbh.settings.size;
            const planarC = Math.hypot(_fleetVecA.x, _fleetVecA.z);
            if (dCustom < cHor * 1.24) {
              destroyed = true;
              absorbedTotal += 1;
              emitCollisionBurst(ship.pos, 1.0, 0.55, 0.18, 16, 4.2, 0.42);
              break;
            } else {
              if (planarC > 2.1 * cbh.settings.size && planarC < cDiskOuterR && Math.abs(_fleetVecA.y) < 1.55 * cbh.settings.size) {
                ship.dustExposure += activeDelta * (1.45 + Math.min(config.diskRotationSpeed, 6.0) * 0.8);
                ship.hp -= activeDelta * (24 + ship.maxHp * 0.15) * diskDmgSpeed;
                hitByBlackHoleDisk = true;
              }
              if (dCustom < cHor * 1.85) {
                ship.hp -= activeDelta * (140 + ship.maxHp * 0.34);
                hitByBlackHoleDisk = true;
              }
            }
          }
        }

        if (!destroyed) {
          for (let c = 0; c < cinematicBlackHoles.length; c++) {
            const cBh3 = cinematicBlackHoles[c];
            if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
            const b3c = cBh3.config;
            _fleetVecA.copy(ship.pos).sub(cBh3.pos);
            const dBh3Check = _fleetVecA.length();
            const b3Scale = THREE.MathUtils.clamp(b3c.size, 0.35, 5.0);
            const b3Hor = cBh3.baseHorizonRadius * b3Scale;
            const b3GlowScale = THREE.MathUtils.lerp(1.0, Math.max(b3c.diskGlowSize, 0.45), 0.72);
            const b3DiskOuterR = (2.26 + 23.4 * b3GlowScale) * b3Scale;
            const b3DmgSpeed = THREE.MathUtils.clamp(0.45 + Math.min(b3c.diskRotationSpeed, 6.0) * 0.45, 0.25, 3.8);
            const planarB3 = Math.hypot(_fleetVecA.x, _fleetVecA.z);
            if (dBh3Check < b3Hor * 1.24) {
              destroyed = true;
              absorbedTotal += 1;
              emitCollisionBurst(ship.pos, 0.92, 0.74, 0.45, 16, 4.2, 0.42);
              break;
            } else {
              if (planarB3 > 2.1 * b3Scale && planarB3 < b3DiskOuterR && Math.abs(_fleetVecA.y) < 1.65 * b3Scale) {
                ship.dustExposure += activeDelta * (1.45 + Math.min(b3c.diskRotationSpeed, 6.0) * 0.8);
                ship.hp -= activeDelta * (24 + ship.maxHp * 0.15) * b3DmgSpeed;
                hitByBlackHoleDisk = true;
              }
              if (dBh3Check < b3Hor * 1.85) {
                ship.hp -= activeDelta * (140 + ship.maxHp * 0.34);
                hitByBlackHoleDisk = true;
              }
            }
          }
        }

        // 2b. Cosmic Dust & Regional Dust Cloud Collision Endurance (staggered 24-stride + active guard)
        if (!destroyed && ship.hitCooldown <= 0 && (lastCosmicDustAlive || lastRegionDustAlive)) {
          const hitRadSq = Math.pow(ship.radius + 0.65, 2);
          if (lastCosmicDustAlive) {
            for (let di = (s + perfFrame) % 24; di < COSMIC_DUST_POOL_SIZE; di += 24) {
              if (cosmicDustAge[di] >= cosmicDustMaxAge[di]) continue;
              const dx = ship.pos.x - cosmicDustPos[di * 3];
              if (Math.abs(dx) > 1.8) continue;
              const dy = ship.pos.y - cosmicDustPos[di * 3 + 1];
              if (Math.abs(dy) > 1.8) continue;
              const dz = ship.pos.z - cosmicDustPos[di * 3 + 2];
              if (Math.abs(dz) > 1.8) continue;
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq < hitRadSq) {
                ship.dustExposure += 0.42;
                cosmicDustVel[di * 3] -= dx * 1.8;
                cosmicDustVel[di * 3 + 1] -= dy * 1.8;
                cosmicDustVel[di * 3 + 2] -= dz * 1.8;
                if (ship.dustExposure >= 1.0) break;
              }
            }
          }
          if (lastRegionDustAlive && ship.dustExposure < 1.0) {
            for (let ri = (s + perfFrame) % 24; ri < REGION_DUST_POOL_SIZE; ri += 24) {
              if (regionDustAge[ri] >= regionDustMaxAge[ri]) continue;
              const dx = ship.pos.x - regionDustPos[ri * 3];
              if (Math.abs(dx) > 1.8) continue;
              const dy = ship.pos.y - regionDustPos[ri * 3 + 1];
              if (Math.abs(dy) > 1.8) continue;
              const dz = ship.pos.z - regionDustPos[ri * 3 + 2];
              if (Math.abs(dz) > 1.8) continue;
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq < hitRadSq) {
                ship.dustExposure += 0.38;
                regionDustVel[ri * 3] -= dx * 1.4;
                regionDustVel[ri * 3 + 1] -= dy * 1.4;
                regionDustVel[ri * 3 + 2] -= dz * 1.4;
                if (ship.dustExposure >= 1.0) break;
              }
            }
          }
        }
        if (!destroyed && ship.dustExposure >= 1.0) {
          const steps = Math.floor(ship.dustExposure);
          ship.dustExposure -= steps;
          ship.collisionHits += steps;
          emitCollisionBurst(ship.pos, 1.0, 0.72, 0.35, 8, 2.2, 0.32);
        }

        // 2c. Asteroid Collisions (staggered 8-stride + AABB fast reject)
        if (!destroyed && config.visibleBodies.asteroids && ship.hitCooldown <= 0) {
          const astMaxCheck = 0.8 + ship.radius + (hasAntiGravity ? 0.35 : 0);
          for (let ai = (s + perfFrame) % 8; ai < asteroidStates.length; ai += 8) {
            const ast = asteroidStates[ai];
            if (ast.absorbed) continue;
            const dxA = ship.pos.x - ast.pos.x;
            if (Math.abs(dxA) > astMaxCheck) continue;
            const dzA = ship.pos.z - ast.pos.z;
            if (Math.abs(dzA) > astMaxCheck) continue;
            const dyA = ship.pos.y - ast.pos.y;
            if (Math.abs(dyA) > astMaxCheck) continue;
            const minAstD = 0.22 * ast.scale + ship.radius + (hasAntiGravity ? 0.35 : 0);
            const dSq = dxA * dxA + dyA * dyA + dzA * dzA;
            if (dSq < minAstD * minAstD && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              _fleetVecA.set(dxA / d, dyA / d, dzA / d);
              ship.pos.copy(ast.pos).addScaledVector(_fleetVecA, minAstD + 0.08);
              ship.vel.addScaledVector(_fleetVecA, hasAntiGravity ? 3.2 : 2.6);
              ship.hitCooldown = 0.32;
              if (hasAntiGravity) {
                emitCollisionBurst(ship.pos, 0.35, 0.92, 1.0, 5, 1.8, 0.22);
              } else {
                ship.collisionHits += 1;
                ast.hits += 1;
                emitCollisionBurst(ship.pos, 1.0, 0.65, 0.28, 12, 2.8, 0.36);
              }
              break;
            }
          }
        }

        // 2d. Steering + Nearby-Fleet Avoidance + Enemy Target Acquisition (single spatial-culled pass!)
        _fleetAvoid.set(0, 0, 0);
        _fleetGrav.set(0, 0, 0);
        let gravIntensity = 0;

        let nearestEnemyShip: FleetShip | null = null;
        const detectRange = isBesiegingPlanet ? 24.0 : 58.0 + fleet.upgradeTier * 4.0;
        let nearestEnemyDistSq = detectRange * detectRange;

        for (let oIdx = 0; oIdx < nearbyFleetsScratch.length; oIdx++) {
          const otherFleet = nearbyFleetsScratch[oIdx];
          const isSameFleet = otherFleet === fleet;
          const isEnemyFleet = !isSameFleet && !areFleetsAllied(fleet, otherFleet);
          const avoidR = isSameFleet
            ? Math.max(0.26, fleet.fleetScale * 1.55)
            : Math.max(0.75, fleet.fleetScale * 3.4);
          const avoidRSq = avoidR * avoidR;
          for (let os = 0; os < otherFleet.ships.length; os++) {
            const otherShip = otherFleet.ships[os];
            if (otherShip === ship) continue;
            _fleetVecA.copy(ship.pos).sub(otherShip.pos);
            const dSq = _fleetVecA.lengthSq();
            if (dSq < avoidRSq && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              _fleetVecA.divideScalar(d);
              const strength = ((avoidR - d) / avoidR) * (isSameFleet ? 5.2 : 10.5);
              _fleetAvoid.addScaledVector(_fleetVecA, strength);
              if (!isSameFleet) {
                _fleetVecB.crossVectors(_fleetVecA, _unitY);
                if (_fleetVecB.lengthSq() > 0.001) {
                  _fleetVecB.normalize();
                  _fleetAvoid.addScaledVector(_fleetVecB, strength * 0.65 * ship.strafeSign);
                }
              }
            }
            if (isEnemyFleet && dSq < nearestEnemyDistSq) {
              nearestEnemyDistSq = dSq;
              nearestEnemyShip = otherShip;
            }
          }
        }
        if (
          !nearestEnemyShip &&
          !isBesiegingPlanet &&
          nearestEnemyFleetLead &&
          nearestEnemyFleetLead.hp > 0
        ) {
          const dLeadSq = ship.pos.distanceToSquared(nearestEnemyFleetLead.pos);
          if (dLeadSq <= nearestEnemyDistSq) {
            nearestEnemyShip = nearestEnemyFleetLead;
            nearestEnemyDistSq = dLeadSq;
          }
        }

        // Always-active Inner Black Hole Gravity Suction Well (plus full outer gravity when enabled)
        const applyBlackHoleSuction = (bhCenter: THREE.Vector3, bhHor: number, dist: number, pullScale: number) => {
          if (dist <= 0.04) return;
          const innerSuctionR = bhHor * 5.8;
          const outerGravR = config.gravityEnabled ? 76 * currentBhScale : innerSuctionR;
          if (dist >= Math.max(innerSuctionR, outerGravR)) return;

          const activeStrength = config.gravityEnabled ? Math.max(config.gravityStrength, 0.85) : 1.0;
          const effPow = activeStrength * pullScale;
          const nearFactor = dist < innerSuctionR ? 1.0 + Math.pow(1.0 - dist / innerSuctionR, 1.45) * 4.4 : 0.55;
          const accel =
            (MU_GRAVITY * effPow * nearFactor) /
            Math.max(dist * dist, bhHor * bhHor * 0.85);
          if (accel > 0.65 || dist < innerSuctionR) {
            _fleetVecA.copy(bhCenter).sub(ship.pos).divideScalar(dist);
            _fleetGrav.addScaledVector(_fleetVecA, Math.max(accel, dist < innerSuctionR ? 6.5 : 0));
            // Accretion orbital swirl dragging the ship inward in a spiral
            if (dist < innerSuctionR) {
              _fleetVecB.crossVectors(_unitY, _fleetVecA);
              if (_fleetVecB.lengthSq() > 0.001) {
                _fleetVecB.normalize();
                _fleetGrav.addScaledVector(_fleetVecB, Math.max(accel, 6.5) * 0.34);
              }
            }
            gravIntensity += Math.max(accel, dist < innerSuctionR ? 6.5 : 0);
          }
        };

        const centralPullBase = getCentralBhBaseSize(config);
        const centralPullGrav =
          centralTypeF === 'bh3'
            ? config.bh3.gravityStrength * config.bh3.massRatio
            : centralTypeF === 'bh2'
              ? config.bh2.gravityStrength * config.bh2.massRatio
              : 1.0;
        const bh1PullScale =
          Math.max(0.4, centralPullGrav) *
          Math.pow(centralPullBase, 1.35) *
          (binaryMerged ? 1.0 + config.binaryMassRatio : 1.0);
        applyBlackHoleSuction(bh1Pos, bh1Horizon, dBh1, bh1PullScale);

        // Open-space navigation steer: curve around the black hole when transiting outside its inescapable core
        const bh1AvoidPerimeter = Math.max(30.0, DISK_THERMAL_RADIUS * currentBhScale * 2.0);
        const targetInsideBh1 = target ? target.pos.distanceTo(bh1Pos) < bh1AvoidPerimeter : false;
        if (!targetInsideBh1 && dBh1 > bh1Horizon * 5.8 && dBh1 < bh1AvoidPerimeter) {
          _fleetVecA.copy(ship.pos).sub(bh1Pos).divideScalar(dBh1);
          const bypassStrength = (1.0 - dBh1 / bh1AvoidPerimeter) * 14.0;
          _fleetAvoid.addScaledVector(_fleetVecA, bypassStrength);
          _fleetVecB.crossVectors(_unitY, _fleetVecA);
          if (_fleetVecB.lengthSq() > 0.001) {
            _fleetVecB.normalize();
            _fleetAvoid.addScaledVector(_fleetVecB, bypassStrength * 0.72 * ship.strafeSign);
          }
        }

        if (hasBinaryF) {
          _fleetVecA.copy(bh2Pos).sub(ship.pos);
          const dBh2 = _fleetVecA.length();
          const bh2Hor = HORIZON_CAPTURE_BASE * currentBh2Scale;
          const bh2PullScale =
            Math.max(0.4, config.bh2.gravityStrength) *
            Math.pow(currentBh2Scale, 1.35) *
            config.bh2.massRatio;
          applyBlackHoleSuction(bh2Pos, bh2Hor, dBh2, bh2PullScale);
        }
        for (let c = 0; c < customBlackHoles.length; c++) {
          const cbh = customBlackHoles[c];
          const cs = cbh.settings;
          const dC = _fleetVecA.copy(cbh.pos).sub(ship.pos).length();
          const cHor = cbh.baseHorizonRadius * cs.size;
          const cPullScale = Math.max(0.6, cs.gravityStrength) * Math.pow(cs.size, 1.35) * cs.massRatio;
          applyBlackHoleSuction(cbh.pos, cHor, dC, cPullScale);
        }
        for (let c = 0; c < cinematicBlackHoles.length; c++) {
          const cBh3 = cinematicBlackHoles[c];
          if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
          const b3c = cBh3.config;
          const d3 = _fleetVecA.copy(cBh3.pos).sub(ship.pos).length();
          const b3Hor = cBh3.baseHorizonRadius * b3c.size;
          const b3PullScale = Math.max(0.4, b3c.gravityStrength) * Math.pow(b3c.size, 1.35) * b3c.massRatio;
          applyBlackHoleSuction(cBh3.pos, b3Hor, d3, b3PullScale);
        }

        // Only allow gentle course steering well outside the black hole's event-horizon suction trap
        if (dBh1 > bh1Horizon * 4.2 && dBh1 < bh1Horizon * 6.8) {
          const avoidFactor = 1.0 - (dBh1 - bh1Horizon * 4.2) / (bh1Horizon * 2.6);
          _fleetVecA.copy(ship.pos).sub(bh1Pos).divideScalar(dBh1);
          _fleetAvoid.addScaledVector(_fleetVecA, 7.5 * avoidFactor);
        }

        const effPlanetG = config.planetMutualGravity ? config.planetGravityScale : 0.42;
        for (let bi = 0; bi < bodyList.length; bi++) {
          const body = bodyList[bi];
          if (!body.group.visible || body.permanentlyAbsorbed || body.absorbedTimer > 0) continue;
          const dxB = ship.pos.x - body.pos.x;
          const dyB = ship.pos.y - body.pos.y;
          const dzB = ship.pos.z - body.pos.z;
          const singularityMult =
            body.singularityForm !== 'none' ? 2.2 + body.singularityTier * 0.42 : 1.0;
          const bodyGravMass =
            body.mass * effPlanetG * (body.isHostStar ? 1.3 : 1.0) * singularityMult;
          const maxCheck = bodyGravMass >= 4.2 ? 28.0 : body.radius + 8.5;
          if (Math.abs(dxB) > maxCheck || Math.abs(dyB) > maxCheck || Math.abs(dzB) > maxCheck) continue;

          const d = Math.sqrt(dxB * dxB + dyB * dyB + dzB * dzB);

          // Swallowed by evolved star singularity if pulled into its core
          if (body.singularityForm !== 'none' && d < Math.max(body.radius * 1.18, 0.72)) {
            destroyed = true;
            absorbedTotal += 1;
            break;
          }

          // Strong Planet / Host Star / Singularity gravitational pull on passing fleet ships
          // Level 6+ fleets engage anti-gravity compensation against other planets/stars (non-singularity bodies)
          const isNormalPlanetOrStar = body.singularityForm === 'none';
          const isTarget = target !== null && body.id === target.id;
          const isFriendlySys = isFriendlySystemBody(
            body,
            fleet.homeBodyId,
            fleet.homeStarSystemId,
            fleet.homeHostStarId,
            fleet.factionId,
          );

          if (bodyGravMass >= 4.2 && d > 0.08 && d < 28.0) {
            const aBody =
              (0.55 * bodyGravMass * 1.85) / Math.max(d * d, body.radius * body.radius * 1.45);
            if (aBody > 1.25) {
              if (hasAntiGravity && isNormalPlanetOrStar) {
                // 96% anti-gravity neutralization against planetary/stellar gravity wells so ship doesn't get dragged in
                _fleetGrav.addScaledVector(_fleetVecA.set(-dxB / d, -dyB / d, -dzB / d), aBody * 0.04);
              } else {
                _fleetGrav.addScaledVector(_fleetVecA.set(-dxB / d, -dyB / d, -dzB / d), aBody);
                gravIntensity += aBody;
              }
            }
          }

          const scrapeR = body.radius + ship.radius * 0.85;
          const avoidCushion = hasAntiGravity
            ? body.radius + 4.4 + fleet.fleetScale * 2.2
            : body.radius + 1.8;

          if (d < scrapeR && d > 0.001) {
            _fleetVecA.set(dxB / d, dyB / d, dzB / d);
            ship.pos.copy(body.pos).addScaledVector(_fleetVecA, scrapeR + (hasAntiGravity ? 0.28 : 0.06));
            ship.vel.addScaledVector(_fleetVecA, hasAntiGravity ? 5.4 : 3.0);
            if (ship.hitCooldown <= 0) {
              if (hasAntiGravity && isNormalPlanetOrStar) {
                // Anti-collision deflector bounces ship safely off planetary surfaces without taking hull crash hits
                ship.hitCooldown = 0.28;
                emitCollisionBurst(ship.pos, 0.35, 0.92, 1.0, 6, 2.0, 0.22);
              } else if (!isFriendlySys || bodyGravMass >= 6.5) {
                ship.hitCooldown = 0.38;
                ship.collisionHits += body.isHostStar || bodyGravMass >= 6.5 ? 2 : 1;
                emitCollisionBurst(ship.pos, 1.0, 0.72, 0.32, 12, 2.8, 0.36);
              }
            }
          } else if (d < avoidCushion && d > 0.01 && !isTarget) {
            _fleetVecA.set(dxB / d, dyB / d, dzB / d);
            const avoidFactor = 1 - d / avoidCushion;
            _fleetAvoid.addScaledVector(_fleetVecA, (hasAntiGravity ? 19.0 : 9.5) * avoidFactor);
            if (hasAntiGravity) {
              _fleetVecB.crossVectors(_unitY, _fleetVecA);
              if (_fleetVecB.lengthSq() > 0.001) {
                _fleetVecB.normalize();
                _fleetAvoid.addScaledVector(_fleetVecB, 9.5 * avoidFactor * ship.strafeSign);
              }
            }
          }

          // En-route interception by ANY rival civilized planet using homing defense missiles!
          const otherCiv = body.civilization;
          if (
            !destroyed &&
            otherCiv &&
            !isFriendlySys &&
            !isTarget &&
            d < body.radius + 16.0 &&
            otherCiv.defenseCooldown <= 0
          ) {
            const defMissile = homingMissilePool.find((hm) => !hm.active);
            if (defMissile) {
              otherCiv.defenseCooldown = Math.max(1.05, 1.85 - otherCiv.level * 0.055);
              _fleetVecC.copy(ship.pos).sub(body.pos).normalize();
              defMissile.active = true;
              defMissile.age = 0;
              defMissile.maxAge = 4.6;
              defMissile.targetBodyId = null;
              defMissile.hostileFactionId = otherCiv.factionId;
              defMissile.ownerType = 'civ_defense';
              defMissile.ownerFleetId = null;
              defMissile.ownerHomeBodyId = body.id;
              defMissile.ownerStarSystemId = body.starSystemId;
              defMissile.ownerHostStarId = body.hostStarId;
              defMissile.damagePower = 78 + otherCiv.level * 16;
              defMissile.flareMat.color.setHex(otherCiv.accentHex);
              defMissile.pos.copy(body.pos).addScaledVector(_fleetVecC, body.radius + 0.42);
              defMissile.vel.copy(_fleetVecC).multiplyScalar(19.0 + otherCiv.level * 0.35);
              defMissile.mesh.position.copy(defMissile.pos);
              defMissile.mesh.scale.setScalar(0.78);
              defMissile.mesh.visible = true;
              emitCollisionBurst(defMissile.pos, 0.75, 0.9, 1.0, 5, 1.8, 0.22);
            }
          }
        }

        // 2e. En-route Fleet-vs-Fleet Mid-Space Dogfight & Attacking Player Battleship (All 4 Weapon Styles!)
        if (!destroyed && config.pilotMode) {
          _fleetVecA.copy(playerPos).sub(ship.pos);
          const dPlayer = _fleetVecA.length();
          if (dPlayer < ship.radius + 1.0 && dPlayer > 0.001) {
            _fleetVecA.divideScalar(dPlayer);
            ship.pos.copy(playerPos).addScaledVector(_fleetVecA, -(ship.radius + 1.1));
            ship.vel.addScaledVector(_fleetVecA, -6.0);
            if (!hasAntiGravity) {
              ship.collisionHits += 1;
            }
            applyDamageToPlayer(30, ship.pos, fleet.accentHex);
            statsNeedEmit = true;
          } else if (dPlayer < 24.0 && ship.fireCooldown <= 0 && playerInvulnTimer <= 0) {
            const pWillHit = computeFleetShotHit(dPlayer, 26.0, fleet.upgradeTier, Math.abs(playerSpeed));
            if (pWillHit) {
              _missAimPos.copy(playerPos);
            } else {
              _fleetVecC.copy(playerPos).sub(ship.pos).normalize();
              _fleetVecB.crossVectors(_unitY, _fleetVecC);
              if (_fleetVecB.lengthSq() < 0.001) _fleetVecB.set(1, 0, 0);
              _fleetVecB.normalize();
              const missOff = (2.2 + Math.random() * 2.8) * (Math.random() < 0.5 ? -1 : 1);
              _missAimPos
                .copy(playerPos)
                .addScaledVector(_fleetVecB, missOff)
                .addScaledVector(_unitY, (Math.random() - 0.5) * 2.4);
            }
            const usedMode = fireFleetShipWeapon(fleet, ship, _missAimPos, null, null, true, pWillHit);
            if ((usedMode === 'plasma_cannon' || usedMode === 'normal_laser') && pWillHit) {
              const dmg =
                THREE.MathUtils.clamp(14 + ship.power * 0.14, 14, 42) *
                (usedMode === 'normal_laser' ? 0.72 : 1.0);
              applyDamageToPlayer(dmg, ship.pos, fleet.accentHex);
              statsNeedEmit = true;
            }
          }
        }

        if (!destroyed && nearestEnemyShip && ship.fireCooldown <= 0) {
          {
            const distEnemy = Math.sqrt(nearestEnemyDistSq);
            const fireRange = 64 + fleet.upgradeTier * 3.5;
            if (distEnemy <= fireRange) {
              const eSpeed = nearestEnemyShip.vel.length();
              const willHit = computeFleetShotHit(distEnemy, fireRange, fleet.upgradeTier, eSpeed);
              if (willHit) {
                _missAimPos.copy(nearestEnemyShip.pos);
              } else {
                _fleetVecC.copy(nearestEnemyShip.pos).sub(ship.pos).normalize();
                _fleetVecB.crossVectors(_unitY, _fleetVecC);
                if (_fleetVecB.lengthSq() < 0.001) _fleetVecB.set(1, 0, 0);
                _fleetVecB.normalize();
                const missSide = (1.9 + Math.random() * 2.6) * (Math.random() < 0.5 ? -1 : 1);
                _missAimPos
                  .copy(nearestEnemyShip.pos)
                  .addScaledVector(_fleetVecB, missSide)
                  .addScaledVector(_unitY, (Math.random() - 0.5) * 2.2);
              }
              const usedMode = fireFleetShipWeapon(
                fleet,
                ship,
                _missAimPos,
                null,
                nearestEnemyShip,
                false,
                willHit,
              );
              if ((usedMode === 'plasma_cannon' || usedMode === 'normal_laser') && willHit) {
                nearestEnemyShip.hp -=
                  (16 + ship.power * 0.15) *
                  (ship.isMothership ? 1.35 : 1.0) *
                  (usedMode === 'normal_laser' ? 0.72 : 1.0);
                nearestEnemyShip.lastAttackerHomeBodyId = fleet.homeBodyId;
                nearestEnemyShip.lastAttackerFleetId = fleet.id;
                if (nearestEnemyShip.hp <= 0) {
                  nearestEnemyShip.collisionHits = nearestEnemyShip.maxCollisionHits;
                }
              }
            }
          }
        }

        // Check hull death from combat HP or dust/disk/planet collision limits
        if (destroyed || ship.hp <= 0 || ship.collisionHits >= ship.maxCollisionHits) {
          if (!destroyed && hitByBlackHoleDisk && !ship.lastAttackerFleetId && !ship.lastAttackerHomeBodyId) {
            absorbedTotal += 1;
          }
          const attackerFl = ship.lastAttackerFleetId
            ? activeFleets.find((af) => af.id === ship.lastAttackerFleetId) ?? null
            : null;
          if (attackerFl || ship.lastAttackerHomeBodyId) {
            if (awardFleetShipKill(attackerFl, ship.lastAttackerHomeBodyId, ship.isMothership)) {
              fleetsNeedEmit = true;
            }
          }
          destroyShipWithBurst(fleet, s, fleet.colorHex);
          statsNeedEmit = true;
          continue;
        }

        const thrusterAuthority = 1.0 - THREE.MathUtils.clamp(gravIntensity / 10.5, 0, 0.96);

        if (_fleetAvoid.lengthSq() > 8.5 * 8.5) {
          _fleetAvoid.setLength(8.5);
        }

        // 2f. Mid-Flight Fleet-vs-Fleet Dogfight Interception OR Wider Formation Cruise & Planetary Siege
        const interceptRangeSq = isBesiegingPlanet
          ? 24.0 * 24.0
          : Math.pow(58.0 + fleet.upgradeTier * 4.0, 2);
        if (
          nearestEnemyShip &&
          (!isBesiegingPlanet || nearestEnemyDistSq < 20.0 * 20.0) &&
          (!ship.isMothership || nearestEnemyDistSq < interceptRangeSq)
        ) {
          _fleetVecB.copy(nearestEnemyShip.pos).sub(ship.pos);
          const dEnemy = Math.max(_fleetVecB.length(), 0.01);
          _fleetVecB.divideScalar(dEnemy);
          _fleetVecC.crossVectors(_unitY, _fleetVecB);
          if (_fleetVecC.lengthSq() < 0.001) _fleetVecC.set(1, 0, 0);
          const dogfightSpeed = (ship.isMothership ? 3.5 : 4.6) + fleet.upgradeTier * 0.28;
          _fleetVecC.normalize().multiplyScalar(ship.strafeSign * dogfightSpeed);
          const idealFightR = Math.max(2.6, fleet.fleetScale * 13.5) + (s % 4) * 1.15;
          const maxApproach = (ship.isMothership ? 4.4 : 6.0) + fleet.upgradeTier * 0.35;
          const approachSpeed = THREE.MathUtils.clamp(
            (dEnemy - idealFightR) * 0.85,
            -maxApproach * 0.65,
            maxApproach,
          );
          _fleetVecC.addScaledVector(_fleetVecB, approachSpeed);
          _fleetVecC.y += Math.sin(simElapsedNow * 0.8 + s * 1.8) * 1.45;
          _fleetVecC.add(_fleetAvoid);
          ship.vel.lerp(_fleetVecC, Math.min(activeDelta * 3.0, 0.3) * thrusterAuthority);
        } else if (target) {
          if (!ship.isMothership && mothership && mothership !== ship) {
            const dCoreCheck = _fleetVecB.copy(target.pos).sub(ship.pos).length();
            if (dCoreCheck > target.radius + 4.8) {
              ship.escortAngle += activeDelta * 0.62;
              const ringLayer = s % 3;
              const orbitR = Math.max(
                0.42,
                fleet.fleetScale * (2.6 + ringLayer * 1.1 + fleet.upgradeTier * 0.16),
              );
              const verticalWave =
                ((ringLayer - 1) * 0.42 + Math.sin(ship.escortAngle * 1.5) * 0.35) *
                Math.max(0.35, fleet.fleetScale * 1.4);
              _fleetTargetPos.set(
                mothership.pos.x + Math.cos(ship.escortAngle) * orbitR + ship.formationOffset.x * 0.35,
                mothership.pos.y + verticalWave,
                mothership.pos.z + Math.sin(ship.escortAngle) * orbitR + ship.formationOffset.z * 0.35,
              );
            } else {
              _fleetTargetPos.copy(target.pos).add(ship.formationOffset);
            }
          } else {
            _fleetTargetPos.copy(target.pos).add(ship.formationOffset);
          }
          _fleetVecA.copy(_fleetTargetPos).sub(ship.pos);
          const distToFormation = _fleetVecA.length();
          const distToCore = _fleetVecB.copy(target.pos).sub(ship.pos).length();
          const engageDist = target.radius + (ship.isMothership ? 3.2 : 2.55);

          if (distToCore > engageDist) {
            if (distToFormation > 0.01) {
              _fleetVecA.divideScalar(distToFormation);
            }
            const cruiseSpeed =
              (ship.isMothership
                ? 2.9
                : 3.4 + (fleet.shipClass === 'interceptor' || fleet.shipClass === 'corvette' ? 0.8 : 0)) +
              fleet.upgradeTier * 0.38;
            _fleetVecC.copy(_fleetVecA).multiplyScalar(cruiseSpeed).add(_fleetAvoid);
            ship.vel.lerp(_fleetVecC, Math.min(activeDelta * 2.8, 0.3) * thrusterAuthority);
          } else {
            _fleetVecB.divideScalar(Math.max(distToCore, 0.01));
            _fleetVecC.crossVectors(_unitY, _fleetVecB);
            if (_fleetVecC.lengthSq() < 0.001) _fleetVecC.set(1, 0, 0);
            _fleetVecC
              .normalize()
              .multiplyScalar(ship.strafeSign * ((ship.isMothership ? 2.2 : 2.9) + fleet.upgradeTier * 0.22));
            const idealR = target.radius + (ship.isMothership ? 2.45 : 1.75) + (s % 3) * 0.42;
            const radialCorr = THREE.MathUtils.clamp((idealR - distToCore) * 1.15, -5.2, 5.2);
            _fleetVecC.addScaledVector(_fleetVecB, radialCorr);
            _fleetVecC.add(_fleetAvoid);
            ship.vel.lerp(_fleetVecC, Math.min(activeDelta * 3.0, 0.3) * thrusterAuthority);

            if (ship.fireCooldown <= 0) {
              const usedMode = fireFleetShipWeapon(fleet, ship, target.pos, target, null, false);

              const targetCiv = target.civilization;
              if (targetCiv) {
                const targetDefPower = targetCiv.power * (0.88 + targetCiv.level * 0.12);
                if (targetCiv.defenseCooldown <= 0) {
                  const defMissile = homingMissilePool.find((hm) => !hm.active);
                  if (defMissile) {
                    targetCiv.defenseCooldown = targetDefPower > fleetPower ? 1.05 : 1.55;
                    _fleetVecC.copy(ship.pos).sub(target.pos).normalize();
                    defMissile.active = true;
                    defMissile.age = 0;
                    defMissile.maxAge = 4.6;
                    defMissile.targetBodyId = null;
                    defMissile.hostileFactionId = targetCiv.factionId;
                    defMissile.ownerType = 'civ_defense';
                    defMissile.ownerFleetId = null;
                    defMissile.ownerHomeBodyId = target.id;
                    defMissile.ownerStarSystemId = target.starSystemId;
                    defMissile.ownerHostStarId = target.hostStarId;
                    defMissile.damagePower = 78 + targetCiv.level * 16;
                    defMissile.flareMat.color.setHex(targetCiv.accentHex);
                    defMissile.pos.copy(target.pos).addScaledVector(_fleetVecC, target.radius + 0.42);
                    defMissile.vel.copy(_fleetVecC).multiplyScalar(19.0 + targetCiv.level * 0.35);
                    defMissile.mesh.position.copy(defMissile.pos);
                    defMissile.mesh.scale.setScalar(0.78);
                    defMissile.mesh.visible = true;
                    emitCollisionBurst(defMissile.pos, 0.75, 0.9, 1.0, 5, 1.8, 0.22);
                  }
                }

                if (
                  (usedMode === 'plasma_cannon' || usedMode === 'normal_laser') &&
                  (fleetPower >= targetDefPower * 0.94 || Math.random() < (ship.isMothership ? 0.42 : 0.24))
                ) {
                  if (target.collisionCooldown <= 0) {
                    target.collisionCooldown = 0.55;
                    target.collisionHits += ship.isMothership ? 2 : 1;
                    refreshBodyCatalogInfo(target);
                    catalogNeedNotify = true;
                  }
                }
              } else if (usedMode === 'plasma_cannon' || usedMode === 'normal_laser') {
                if (target.collisionCooldown <= 0) {
                  target.collisionCooldown = 0.5;
                  target.collisionHits += ship.isMothership ? 2 : 1;
                  refreshBodyCatalogInfo(target);
                  catalogNeedNotify = true;
                }
              }

              if (target.collisionHits >= target.maxHits) {
                destroyBodyFromFleetCombat(target, fleet.homeBodyId);
                target = null;
                fleet.targetBodyId = null;
                fleet.retargetCooldown = 0.6;
                statsNeedEmit = true;
                catalogNeedNotify = true;
              }
            }
          }
        } else if (nearestAllyLeadPos && nearestAllyDistSq > 14.0 * 14.0) {
          // Patrol with allied fleet wing in coordinated space formation
          _fleetVecA.copy(nearestAllyLeadPos).sub(ship.pos);
          const distAlly = Math.max(_fleetVecA.length(), 0.01);
          _fleetVecA.divideScalar(distAlly);
          _fleetVecC.copy(_fleetVecA).multiplyScalar(3.1 + fleet.upgradeTier * 0.24).add(_fleetAvoid);
          ship.vel.lerp(_fleetVecC, Math.min(activeDelta * 2.2, 0.24) * thrusterAuthority);
        } else {
          // Active open-space sector patrol away from the black hole while hunting for enemy fleets
          const patrolSpeed = (ship.isMothership ? 2.6 : 3.2) + fleet.upgradeTier * 0.24;
          _fleetVecC.copy(fleet.patrolDir).multiplyScalar(patrolSpeed).add(_fleetAvoid);
          ship.vel.lerp(_fleetVecC, Math.min(activeDelta * 2.4, 0.26) * thrusterAuthority);
        }

        // Apply gravitational pull from strong planets & black holes after thruster control
        if (gravIntensity > 0) {
          ship.vel.addScaledVector(_fleetGrav, activeDelta);
        }

        // Clamp unrealistic velocity spikes outside deep gravitational wells
        const maxCruiseVel = (ship.isMothership ? 5.8 : 7.2) + fleet.upgradeTier * 0.45;
        const velCap = gravIntensity < 4.5 ? maxCruiseVel : 42.0;
        if (ship.vel.lengthSq() > velCap * velCap) {
          ship.vel.setLength(velCap);
        }

        // Advance ship position & orient 3D nose along velocity
        ship.pos.addScaledVector(ship.vel, activeDelta);
        ship.mesh.position.copy(ship.pos);
        if (ship.vel.lengthSq() > 0.02) {
          _fleetVecC.copy(ship.vel).normalize();
          _shipQuat.setFromUnitVectors(_shipForward, _fleetVecC);
          ship.mesh.quaternion.slerp(_shipQuat, Math.min(activeDelta * 5.0, 1.0));
        }
      }
    }

    if (catalogNeedNotify) markCatalogDirty();
    if (statsNeedEmit) emitStats(false);
    if (fleetsNeedEmit) emitFleetsSummary(false);
  }

  // ---------------------------------------------------------------------------
  // Click-Spawn Customizable Black Holes (Up to MAX_CUSTOM_BHS Independent BHs)
  // ---------------------------------------------------------------------------
  function syncCustomBhParticles(bh: CustomBlackHoleSpec) {
    const count = THREE.MathUtils.clamp(
      Math.round(bh.settings.diskParticleCount),
      5000,
      MAX_CUSTOM_BH_PARTICLES,
    );
    bh.diskGeo.setDrawRange(0, count);
    bh.diskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(45000 / count, 0.32),
      0.64,
      1.45,
    );
  }

  function disposeCustomBlackHoleSpec(bh: CustomBlackHoleSpec) {
    scene.remove(bh.rootGroup);
    const pIdx = clickableProxies.indexOf(bh.proxy);
    if (pIdx >= 0) clickableProxies.splice(pIdx, 1);
    bh.geometries.forEach((g) => g.dispose());
    bh.materials.forEach((m) => m.dispose());
    delete customCatalog[bh.id];
  }

  function spawnCustomBlackHoleAt(
    worldPos: THREE.Vector3,
    style: CentralBlackHoleType = 'bh1',
  ): CustomBlackHoleSpec | null {
    const resolvedStyle: 'bh1' | 'bh2' = style === 'bh2' ? 'bh2' : 'bh1';
    if (customBlackHoles.length >= MAX_CUSTOM_BHS) {
      const oldest = customBlackHoles.shift()!;
      if (followBodyId === oldest.id) stopFollowing();
      disposeCustomBlackHoleSpec(oldest);
    }

    customBhCounter += 1;
    const id = `custom_bh_${customBhCounter}`;
    const label =
      resolvedStyle === 'bh2'
        ? `Hố Đen 2 Quasar #${customBhCounter}`
        : `Hố Đen 1 Kinh điển #${customBhCounter}`;
    const baseHorR = horizonRadius;

    const cGeos: THREE.BufferGeometry[] = [];
    const cMats: THREE.Material[] = [];

    const rootGroup = new THREE.Group();
    const minBhDist = horizonRadius * currentBhScale + baseHorR * 1.6;
    const relBh = worldPos.clone().sub(bh1Pos);
    if (relBh.lengthSq() < 0.01) relBh.set(17, 0, 0);
    const clampedLen = THREE.MathUtils.clamp(relBh.length(), minBhDist, 1400.0);
    const spawnPos = bh1Pos.clone().add(relBh.normalize().multiplyScalar(clampedLen));
    rootGroup.position.copy(spawnPos);
    scene.add(rootGroup);

    const horGeo = new THREE.SphereGeometry(baseHorR, 64, 64);
    const horMat =
      resolvedStyle === 'bh2' ? createQuasarEventHorizonMaterial() : createEventHorizonMaterial();
    const horMesh = new THREE.Mesh(horGeo, horMat);
    horMesh.renderOrder = 1;
    rootGroup.add(horMesh);
    cGeos.push(horGeo);
    cMats.push(horMat);

    const occGeo = new THREE.SphereGeometry(1.94, 48, 48);
    const occMesh = new THREE.Mesh(occGeo, bhCoreOcclusionMat);
    occMesh.renderOrder = 7;
    rootGroup.add(occMesh);
    cGeos.push(occGeo);

    const lensSize = resolvedStyle === 'bh2' ? 14.6 : 13.8;
    const lensGeo = new THREE.PlaneGeometry(lensSize, lensSize);
    const lensMat =
      resolvedStyle === 'bh2' ? createQuasarLensingHaloMaterial(0.308) : createLensingHaloMaterial();
    const lensQuad = new THREE.Mesh(lensGeo, lensMat);
    lensQuad.renderOrder = 2;
    rootGroup.add(lensQuad);
    cGeos.push(lensGeo);
    cMats.push(lensMat);

    const phGeo = new THREE.TorusGeometry(2.26, resolvedStyle === 'bh2' ? 0.062 : 0.065, 16, 96);
    const phMat = new THREE.MeshBasicMaterial({
      color: resolvedStyle === 'bh2' ? 0x38bdf8 : 0xffd166,
      transparent: true,
      opacity: resolvedStyle === 'bh2' ? 0.48 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const phMesh = new THREE.Mesh(phGeo, phMat);
    phMesh.renderOrder = 3;
    let photonInnerMat: THREE.MeshBasicMaterial | undefined;
    if (resolvedStyle === 'bh2') {
      const phInGeo = new THREE.TorusGeometry(2.21, 0.024, 14, 96);
      photonInnerMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const phInMesh = new THREE.Mesh(phInGeo, photonInnerMat);
      phInMesh.renderOrder = 3;
      phMesh.add(phInMesh);
      cGeos.push(phInGeo);
      cMats.push(photonInnerMat);
    }
    rootGroup.add(phMesh);
    cGeos.push(phGeo);
    cMats.push(phMat);

    const cDiskTiltGroup = new THREE.Group();
    cDiskTiltGroup.rotation.set((Math.random() - 0.5) * 0.18, 0, (Math.random() - 0.5) * 0.18);
    rootGroup.add(cDiskTiltGroup);

    const cPlasmaGeo = buildFlaredPlasmaDiskGeometry(2.24, 34.0);
    const cPlasmaMat =
      resolvedStyle === 'bh2' ? createQuasarPlasmaDiskMaterial() : createInnerPlasmaDiskMaterial();
    const cPlasmaMesh = new THREE.Mesh(cPlasmaGeo, cPlasmaMat);
    cPlasmaMesh.renderOrder = 4;
    cDiskTiltGroup.add(cPlasmaMesh);
    cGeos.push(cPlasmaGeo);
    cMats.push(cPlasmaMat);

    const pCount = MAX_CUSTOM_BH_PARTICLES;
    const randC = createSeededRandom(3100 + customBhCounter * 97);
    const posArr = new Float32Array(pCount * 3);
    const radArr = new Float32Array(pCount);
    const angArr = new Float32Array(pCount);
    const spdArr = new Float32Array(pCount);
    const hgtArr = new Float32Array(pCount);
    const sizArr = new Float32Array(pCount);
    const phsArr = new Float32Array(pCount);
    const colArr = new Float32Array(pCount * 3);

    for (let i = 0; i < pCount; i++) {
      const u = randC();
      let r = 2.3 + Math.pow(u, 1.54) * 20.8;
      let a = randC() * Math.PI * 2;
      if (resolvedStyle === 'bh2' && randC() < 0.6) {
        const armBase = ((i % 3) * Math.PI * 2) / 3;
        const logPitch = Math.log(Math.max(r * 0.42, 1.0)) * 1.6;
        const scatter = (randC() + randC() - 1.0) * (0.42 + 0.34 * ((r - 2.3) / 22.4));
        a = armBase - logPitch + scatter;
      }
      const sp = ((resolvedStyle === 'bh2' ? 1.76 : 1.68) / Math.pow(r, 1.15)) * (0.9 + randC() * 0.2);
      const vSpread = (randC() + randC() + randC()) / 3 - 0.5;
      const eqPuff = Math.exp(-Math.pow((r - 4.3) / 8.8, 2.0));
      const outerTaper = THREE.MathUtils.lerp(1.0, 0.3, THREE.MathUtils.smoothstep(r, 7.0, 23.0));
      const innerPinch = THREE.MathUtils.smoothstep(r, 2.24, 3.02);
      const diskThick =
        (0.24 + (0.48 + 0.76 * eqPuff) * innerPinch) * outerTaper * (0.68 + randC() * 0.64);
      const h = vSpread * diskThick * 2.0;
      const tN = THREE.MathUtils.clamp((r - 2.3) / 20.5, 0, 1);

      if (resolvedStyle === 'bh2') {
        if (tN < 0.09) tempColor.lerpColors(qWhiteCyan, qElectricCyan, tN / 0.09);
        else if (tN < 0.28) tempColor.lerpColors(qElectricCyan, qIndigoBlue, (tN - 0.09) / 0.19);
        else if (tN < 0.64) tempColor.lerpColors(qIndigoBlue, qViolet, (tN - 0.28) / 0.36);
        else tempColor.lerpColors(qViolet, qDeepUv, (tN - 0.64) / 0.36);
      } else {
        if (tN < 0.085) tempColor.lerpColors(cWhiteHot, cGold, tN / 0.085);
        else if (tN < 0.26) tempColor.lerpColors(cGold, cOrange, (tN - 0.085) / 0.175);
        else if (tN < 0.62) tempColor.lerpColors(cOrange, cCrimson, (tN - 0.26) / 0.36);
        else tempColor.lerpColors(cCrimson, cDarkRed, (tN - 0.62) / 0.38);
      }

      const lum = 0.72 + randC() * 0.56;
      colArr[i * 3] = tempColor.r * lum;
      colArr[i * 3 + 1] = tempColor.g * lum;
      colArr[i * 3 + 2] = tempColor.b * lum;

      radArr[i] = r;
      angArr[i] = a;
      spdArr[i] = sp;
      hgtArr[i] = h;
      sizArr[i] = (0.46 + randC() * 0.9) * (tN < 0.14 ? 1.24 : 1.0);
      phsArr[i] = randC() * Math.PI * 2;

      posArr[i * 3] = Math.cos(a) * r;
      posArr[i * 3 + 1] = h;
      posArr[i * 3 + 2] = Math.sin(a) * r;
    }

    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    dGeo.setAttribute('aRadius', new THREE.BufferAttribute(radArr, 1));
    dGeo.setAttribute('aAngle', new THREE.BufferAttribute(angArr, 1));
    dGeo.setAttribute('aAngularSpeed', new THREE.BufferAttribute(spdArr, 1));
    dGeo.setAttribute('aHeightOffset', new THREE.BufferAttribute(hgtArr, 1));
    dGeo.setAttribute('aSize', new THREE.BufferAttribute(sizArr, 1));
    dGeo.setAttribute('aPhase', new THREE.BufferAttribute(phsArr, 1));
    dGeo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));

    const dMat =
      resolvedStyle === 'bh2'
        ? createQuasarAccretionDiskMaterial(softSprite, pixelRatio)
        : createAccretionDiskMaterial(softSprite, pixelRatio);
    dMat.uniforms.uHorizonRadius.value = baseHorR;
    const dPoints = new THREE.Points(dGeo, dMat);
    dPoints.frustumCulled = false;
    dPoints.renderOrder = 5;
    cDiskTiltGroup.add(dPoints);
    cGeos.push(dGeo);
    cMats.push(dMat);

    let jetsGroup: THREE.Group | undefined;
    let jetSheathMat: THREE.ShaderMaterial | undefined;
    let jetCoreMat: THREE.ShaderMaterial | undefined;
    let jetSpineMat: THREE.ShaderMaterial | undefined;
    if (resolvedStyle === 'bh2') {
      jetsGroup = new THREE.Group();
      cDiskTiltGroup.add(jetsGroup);
      const jOutGeo = buildParabolicJetGeometry(25.0, 0.24, 2.45, 36, 20, 1.82);
      const jInGeo = buildParabolicJetGeometry(23.5, 0.13, 1.12, 28, 18, 1.84);
      const jSpGeo = buildParabolicJetGeometry(21.0, 0.08, 0.4, 20, 16, 1.88);
      jetSheathMat = createQuasarPolarJetMaterial(0xa78bfa, 0x6d28d9);
      jetCoreMat = createQuasarPolarJetMaterial(0xe0f2fe, 0x38bdf8);
      jetSpineMat = createQuasarPolarJetMaterial(0xffffff, 0x7dd3fc);
      const nO = new THREE.Mesh(jOutGeo, jetSheathMat);
      const nI = new THREE.Mesh(jInGeo, jetCoreMat);
      const nS = new THREE.Mesh(jSpGeo, jetSpineMat);
      nO.renderOrder = 6;
      nI.renderOrder = 6;
      nS.renderOrder = 6;
      jetsGroup.add(nO, nI, nS);
      const southG = new THREE.Group();
      southG.rotation.x = Math.PI;
      const sO = new THREE.Mesh(jOutGeo, jetSheathMat);
      const sI = new THREE.Mesh(jInGeo, jetCoreMat);
      const sS = new THREE.Mesh(jSpGeo, jetSpineMat);
      sO.renderOrder = 6;
      sI.renderOrder = 6;
      sS.renderOrder = 6;
      southG.add(sO, sI, sS);
      jetsGroup.add(southG);
      cGeos.push(jOutGeo, jInGeo, jSpGeo);
      cMats.push(jetSheathMat, jetCoreMat, jetSpineMat);
    }

    const pGeo = new THREE.SphereGeometry(2.3, 16, 16);
    const pMesh = new THREE.Mesh(pGeo, proxyMat);
    pMesh.layers.set(1);
    pMesh.userData.inspectId = id;
    rootGroup.add(pMesh);
    clickableProxies.push(pMesh);
    cGeos.push(pGeo);

    // Circular orbital velocity around central black hole matching gravitational scale
    const rel = spawnPos.clone().sub(bh1Pos);
    const baseBhSz = Math.max(currentBhScale, 0.5);
    const tangent = new THREE.Vector3(-rel.z, 0, rel.x);
    if (tangent.lengthSq() < 0.001) tangent.set(0, 0, 1);
    tangent.normalize();
    const speedOrb = Math.sqrt(
      (MU_GRAVITY * Math.pow(baseBhSz, 1.2) * (1.0 + 0.72 * 0.25)) / Math.max(rel.length(), 4.5),
    );
    const initVel = tangent.multiplyScalar(speedOrb);

    const spec: CustomBlackHoleSpec = {
      id,
      settings: {
        id,
        label,
        style: resolvedStyle,
        size: 1.0,
        gravityStrength: 1.0,
        diskBrightness: resolvedStyle === 'bh2' ? 1.2 : 1.0,
        diskGlowSize: resolvedStyle === 'bh2' ? 1.15 : 1.0,
        diskParticleCount: resolvedStyle === 'bh2' ? 60000 : 45000,
        lensingIntensity: resolvedStyle === 'bh2' ? 1.25 : 1.0,
        dopplerBeaming: true,
        massRatio: 0.72,
      },
      pos: spawnPos.clone(),
      vel: initVel,
      baseHorizonRadius: baseHorR,
      rootGroup,
      diskTiltGroup: cDiskTiltGroup,
      horizonMat: horMat,
      lensingQuad: lensQuad,
      lensingMat: lensMat,
      photonTorus: phMesh,
      photonTorusMat: phMat,
      plasmaMat: cPlasmaMat,
      diskGeo: dGeo,
      diskMat: dMat,
      proxy: pMesh,
      jetsGroup,
      photonInnerMat,
      jetCoreMat,
      jetSpineMat,
      jetSheathMat,
      geometries: cGeos,
      materials: cMats,
    };

    syncCustomBhParticles(spec);
    customBlackHoles.push(spec);
    applyBlackHoleColorTheme();
    refreshCustomBhCatalogInfo(spec);
    notifyCustomCatalog();
    notifyCustomBlackHoles();
    triggerShockwave(spawnPos, resolvedStyle === 'bh2' ? 0x38bdf8 : 0xc084fc, 5.2, 0.85);
    emitCollisionBurst(
      spawnPos,
      resolvedStyle === 'bh2' ? 0.35 : 1.0,
      resolvedStyle === 'bh2' ? 0.82 : 0.65,
      0.95,
      70,
      3.6,
      0.48,
    );

    callbacks.onSelectTarget(id);
    return spec;
  }

  const updateCustomBlackHole = (id: string, patch: Partial<CustomBlackHoleSettings>) => {
    const bh = customBlackHoles.find((b) => b.id === id);
    if (!bh) return;
    bh.settings = { ...bh.settings, ...patch };
    if (patch.size !== undefined) {
      bh.settings.massRatio = THREE.MathUtils.clamp(patch.size * 0.72, 0.25, 3.6);
    }
    if (patch.diskParticleCount !== undefined) {
      syncCustomBhParticles(bh);
    }
    refreshCustomBhCatalogInfo(bh);
    notifyCustomCatalog();
    notifyCustomBlackHoles();
  };

  const removeCustomBlackHole = (id: string) => {
    const idx = customBlackHoles.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const bh = customBlackHoles[idx];
    if (followBodyId === id) stopFollowing();
    triggerExplosion(bh.pos, 2.2 * bh.settings.size, {
      coreHex: 0xfff8dc,
      midHex: bh.settings.style === 'bh2' ? 0x38bdf8 : 0xc084fc,
      edgeHex: 0x4c1d95,
      shockHex: bh.settings.style === 'bh2' ? 0x67e8f9 : 0xfde047,
      debrisCount: 18,
      sparkCount: 140,
      flashPower: 110,
      duration: 1.0,
    });
    customBlackHoles.splice(idx, 1);
    disposeCustomBlackHoleSpec(bh);
    callbacks.onSelectTarget(null);
    notifyCustomCatalog();
    notifyCustomBlackHoles();
  };

  const clearCustomBlackHoles = () => {
    while (customBlackHoles.length > 0) {
      const bh = customBlackHoles.pop()!;
      if (followBodyId === bh.id) stopFollowing();
      disposeCustomBlackHoleSpec(bh);
    }
    notifyCustomCatalog();
    notifyCustomBlackHoles();
  };

  const addMultiBlackHole = (style: CentralBlackHoleType): string | null => {
    if (style === 'bh3') {
      const newId = duplicateCinematicBlackHole('blackhole3');
      if (newId) {
        updateCinematicBlackHole(newId, { visible: true, interactionEnabled: true });
      }
      return newId;
    }
    const idx = customBlackHoles.length;
    const angle = idx * 2.18 + Math.random() * 0.65;
    const dist = 24 + (idx % 4) * 9.5 + Math.random() * 4.0;
    const yOff = (idx % 2 === 0 ? 1 : -1) * (2.5 + (idx % 3) * 2.5);
    const spawnPos = new THREE.Vector3(
      bh1Pos.x + Math.cos(angle) * dist,
      bh1Pos.y + yOff,
      bh1Pos.z + Math.sin(angle) * dist,
    );
    const created = spawnCustomBlackHoleAt(spawnPos, style);
    return created?.id ?? null;
  };

  const removeMultiBlackHoleByStyle = (style: CentralBlackHoleType): boolean => {
    if (style === 'bh3') {
      for (let i = cinematicBlackHoles.length - 1; i >= 0; i--) {
        const b = cinematicBlackHoles[i];
        if (!b.isPrimary) {
          removeCinematicBlackHole(b.id);
          return true;
        }
      }
      return false;
    }
    for (let i = customBlackHoles.length - 1; i >= 0; i--) {
      if (customBlackHoles[i].settings.style === style) {
        removeCustomBlackHole(customBlackHoles[i].id);
        return true;
      }
    }
    return false;
  };

  const clearAllMultiBlackHoles = () => {
    clearCustomBlackHoles();
    let removedAnyBh3 = false;
    for (let i = cinematicBlackHoles.length - 1; i >= 0; i--) {
      const b = cinematicBlackHoles[i];
      if (!b.isPrimary) {
        if (followBodyId === b.id) stopFollowing();
        cinematicBlackHoles.splice(i, 1);
        disposeCinematicBlackHoleSpec(b);
        removedAnyBh3 = true;
      }
    }
    if (removedAnyBh3) {
      notifyCustomCatalog();
      notifyCinematicBlackHoles();
    }
  };

  const createCustomBodyAt = (
    worldPos: THREE.Vector3,
    options?: {
      archetype?: RandomPlanetArchetype;
      radius?: number;
      customVel?: THREE.Vector3;
      hostStarId?: string | null;
      starSystemId?: string | null;
      titleOverride?: string;
      isStarHost?: boolean;
      starPalette?: { core: number; mid: number; rim: number; trail: number };
      withAsteroidDisk?: boolean;
      withSubMoons?: boolean;
      initialStage?: number;
      silentShockwave?: boolean;
      allowClickCivRoll?: boolean;
    },
  ): DynamicBodySpec => {
    customCounter += 1;
    const isStarHost = Boolean(options?.isStarHost);
    const id = isStarHost ? `custom_star_${customCounter}` : `custom_${customCounter}`;
    const archetype = options?.archetype ?? archetypes[Math.floor(Math.random() * archetypes.length)];
    const meta = ARCHETYPE_INFO[archetype];
    const planetRadius = options?.radius ?? (isStarHost ? 1.24 : 0.45 + Math.random() * 0.44);

    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];
    const localTexs: THREE.Texture[] = [];

    const group = new THREE.Group();
    scene.add(group);
    const baseVisual = new THREE.Group();
    group.add(baseVisual);

    let sphereMesh: THREE.Mesh;
    let createdStarShaderMat: THREE.ShaderMaterial | undefined;
    let hasRings = false;
    let createdAsteroidDiskMeta: DynamicBodySpec['asteroidDiskMeta'] | undefined;
    let createdSubMoonPivots: DynamicBodySpec['subMoonPivots'] | undefined;

    if (isStarHost) {
      const sPal = options?.starPalette ?? {
        core: 0xfff5c0,
        mid: 0xff8000,
        rim: 0xffc145,
        trail: 0xffb84d,
      };
      const starGeo = new THREE.SphereGeometry(planetRadius, 96, 96);
      const starMat = createHighDefStarMaterial({
        coreColor: sPal.core,
        midColor: sPal.mid,
        rimColor: sPal.rim,
        spotDarkness: 0.45,
        flareStrength: 1.15,
        granuleScale: 8.6,
      });
      createdStarShaderMat = starMat;
      sphereMesh = new THREE.Mesh(starGeo, starMat);
      baseVisual.add(sphereMesh);
      localGeos.push(starGeo);
      localMats.push(starMat);

      const corGeo = new THREE.SphereGeometry(planetRadius * 1.14, 48, 48);
      const corMat = createPlanetAtmosphereMaterial(sPal.rim, 1.4, 2.3);
      baseVisual.add(new THREE.Mesh(corGeo, corMat));
      localGeos.push(corGeo);
      localMats.push(corMat);

      const haloMat = new THREE.SpriteMaterial({
        map: softSprite,
        color: sPal.rim,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSpr = new THREE.Sprite(haloMat);
      haloSpr.scale.set(planetRadius * 4.2, planetRadius * 4.2, 1);
      baseVisual.add(haloSpr);
      localMats.push(haloMat);

      const burstMat = new THREE.SpriteMaterial({
        map: crispSprite,
        color: sPal.core,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burstSpr = new THREE.Sprite(burstMat);
      burstSpr.scale.set(planetRadius * 3.2, planetRadius * 3.2, 1);
      baseVisual.add(burstSpr);
      localMats.push(burstMat);
    } else {
      const texSet = texBank.archetypes[archetype];
      const hasEmissive = Boolean(texSet.emissiveMap);
      const emissiveCol =
        archetype === 'volcanic' || archetype === 'tidal_eyeball'
          ? 0xff7722
          : archetype === 'obsidian_core' || archetype === 'cyber_aurora'
            ? 0x22d3ee
            : archetype === 'ruby_crystalline'
              ? 0xf43f5e
              : archetype === 'toxic_sulfur'
                ? 0xa3e635
                : archetype === 'emerald_moon'
                  ? 0x34d399
                  : meta.atmoHex;

      const sphereGeo = new THREE.SphereGeometry(planetRadius, 56, 48);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale:
          archetype === 'volcanic' ||
          archetype === 'terrestrial' ||
          archetype === 'obsidian_core' ||
          archetype === 'desert_dune' ||
          archetype === 'ruby_crystalline' ||
          archetype === 'bismuth_prism'
            ? 0.115
            : 0.058,
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(emissiveCol),
        emissiveIntensity: hasEmissive
          ? archetype === 'obsidian_core' || archetype === 'cyber_aurora'
            ? 1.8
            : 1.4
          : 0.22,
        roughness:
          archetype === 'bismuth_prism'
            ? 0.26
            : archetype === 'oceanic' || archetype === 'crystal_icy' || archetype === 'ruby_crystalline'
              ? 0.34
              : 0.72,
        metalness:
          archetype === 'bismuth_prism'
            ? 0.65
            : archetype === 'crystal_icy' || archetype === 'ruby_crystalline'
              ? 0.32
              : archetype === 'oceanic'
                ? 0.16
                : 0.08,
      });
      sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      baseVisual.add(sphereMesh);
      localGeos.push(sphereGeo);
      localMats.push(sphereMat);

      const atmoGeo = new THREE.SphereGeometry(planetRadius * 1.09, 40, 40);
      const atmoMat = createPlanetAtmosphereMaterial(meta.atmoHex, 0.95, 3.0);
      baseVisual.add(new THREE.Mesh(atmoGeo, atmoMat));
      localGeos.push(atmoGeo);
      localMats.push(atmoMat);

      if (archetype === 'emerald_moon' && !options?.withSubMoons) {
        const mGeo = new THREE.SphereGeometry(planetRadius * 0.24, 18, 18);
        const mMat = new THREE.MeshStandardMaterial({
          map: asteroidTex.map,
          bumpMap: asteroidTex.bumpMap,
          bumpScale: 0.072,
          color: 0xd1fae5,
          roughness: 0.82,
        });
        const mMesh = new THREE.Mesh(mGeo, mMat);
        mMesh.position.set(planetRadius * 1.9, planetRadius * 0.18, 0);
        sphereMesh.add(mMesh);
        localGeos.push(mGeo);
        localMats.push(mMat);
      }

      hasRings =
        !options?.withAsteroidDisk &&
        (archetype === 'ringed_ice' ||
          ((archetype === 'gas_amber' || archetype === 'violet_storm') && Math.random() > 0.35));
      if (hasRings) {
        const rTex = archetype === 'gas_amber' ? texBank.ringAmber : texBank.ringIce;

        const innerR = planetRadius * 1.32;
        const outerR = planetRadius * 2.45;
        const rGeo = new THREE.RingGeometry(innerR, outerR, 96);
        const rPos = rGeo.attributes.position;
        const rUv = rGeo.attributes.uv;
        for (let i = 0; i < rPos.count; i++) {
          rUv.setXY(i, rPos.getX(i) / (outerR * 2) + 0.5, rPos.getY(i) / (outerR * 2) + 0.5);
        }
        const rMat = new THREE.MeshStandardMaterial({
          map: rTex.ringMap,
          color: archetype === 'violet_storm' ? 0xd8b4fe : 0xffffff,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.58,
          emissive: new THREE.Color(meta.atmoHex),
          emissiveIntensity: 0.32,
          depthWrite: false,
        });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.rotation.set(Math.PI / 2 - 0.35, (Math.random() - 0.5) * 0.5, 0);
        baseVisual.add(rMesh);
        localGeos.push(rGeo);
        localMats.push(rMat);
      }

      // 4 Distinct Planetary Asteroid Accretion Disk Themes
      if (options?.withAsteroidDisk) {
        const diskTheme = customCounter % 4;
        const themeEmissive =
          diskTheme === 1 ? '#5c1908' : diskTheme === 2 ? '#0e4f6e' : diskTheme === 3 ? '#4c1d95' : '#2a1c14';
        const themeDustHex =
          diskTheme === 1 ? 0xff6b1a : diskTheme === 2 ? 0x38bdf8 : diskTheme === 3 ? 0xfacc15 : meta.atmoHex;
        const diskPivot = new THREE.Group();
        diskPivot.rotation.set(
          0.22 + (diskTheme % 2) * 0.14,
          0.15,
          -0.22 - (diskTheme === 2 ? 0.15 : 0),
        );
        baseVisual.add(diskPivot);

        const dustGeo = new THREE.RingGeometry(planetRadius * 1.35, planetRadius * (3.15 + (diskTheme === 3 ? 0.35 : 0)), 72);
        const dustMat = new THREE.MeshBasicMaterial({
          color: themeDustHex,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const dustMesh = new THREE.Mesh(dustGeo, dustMat);
        dustMesh.rotation.x = Math.PI / 2;
        diskPivot.add(dustMesh);
        localGeos.push(dustGeo);
        localMats.push(dustMat);

        const rockCount = 48;
        const rockGeo = createSculptedAsteroidGeometry(planetRadius * 3.1 + customCounter, 1.25, 0.82, 1.05);
        const rockMat = new THREE.MeshStandardMaterial({
          map: asteroidTex.map,
          bumpMap: asteroidTex.bumpMap,
          bumpScale: 0.078,
          roughnessMap: asteroidTex.roughnessMap,
          roughness: diskTheme === 2 ? 0.42 : 0.68,
          metalness: diskTheme === 3 ? 0.62 : 0.34,
          emissive: new THREE.Color(themeEmissive),
          emissiveIntensity: diskTheme === 1 ? 0.72 : 0.38,
        });
        const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
        rockInst.frustumCulled = false;
        diskPivot.add(rockInst);
        localGeos.push(rockGeo);
        localMats.push(rockMat);

        const items: NonNullable<DynamicBodySpec['asteroidDiskMeta']>['items'] = [];
        for (let k = 0; k < rockCount; k++) {
          const ang = (k / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
          const rad = planetRadius * (1.42 + Math.random() * 1.75);
          const sc = planetRadius * (0.2 + Math.random() * 0.22);
          const item = {
            angle: ang,
            radius: rad,
            speed: 1.55 / Math.pow(rad / planetRadius, 1.2),
            height: (Math.random() - 0.5) * planetRadius * 0.22,
            scale: sc,
            rotX: Math.random() * Math.PI * 2,
            rotY: Math.random() * Math.PI * 2,
            spinX: (Math.random() - 0.5) * 2.5,
            spinY: (Math.random() - 0.5) * 2.5,
          };
          items.push(item);

          if (diskTheme === 1) {
            tempColor.set(k % 2 === 0 ? '#ff9466' : '#574642');
          } else if (diskTheme === 2) {
            tempColor.set(k % 2 === 0 ? '#a5f3fc' : '#60a5fa');
          } else if (diskTheme === 3) {
            tempColor.set(k % 2 === 0 ? '#fde047' : '#d8b4fe');
          } else {
            tempColor.set(k % 3 === 0 ? '#a89f96' : k % 3 === 1 ? '#d4b896' : '#a5f3fc');
          }
          rockInst.setColorAt(k, tempColor);
          _euler.set(item.rotX, item.rotY, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.setScalar(item.scale);
          _vec3A.set(Math.cos(item.angle) * item.radius, item.height, Math.sin(item.angle) * item.radius);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          rockInst.setMatrixAt(k, _mat4);
        }
        rockInst.instanceMatrix.needsUpdate = true;
        if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;

        createdAsteroidDiskMeta = { mesh: rockInst, items };
      }

      // Diverse Sub-Moons System (3–5 moons across 8 distinct geological moon templates + dotted particle orbits)
      if (options?.withSubMoons) {
        const moonCount = 3 + (customCounter % 3);
        const moonPivots: NonNullable<DynamicBodySpec['subMoonPivots']> = [];
        const moonTypes = [
          {
            tex: texBank.archetypes.volcanic,
            emissive: 0xff6b1a,
            emissiveInt: 1.35,
            tint: 0xffffff,
            ringHex: 0xff8c42,
            radMult: 0.21,
          },
          {
            tex: texBank.archetypes.crystal_icy,
            emissive: 0x38bdf8,
            emissiveInt: 0.45,
            tint: 0xe0f2fe,
            ringHex: 0x7dd3fc,
            radMult: 0.18,
          },
          {
            tex: null,
            emissive: 0x1a1715,
            emissiveInt: 0.2,
            tint: 0xb8afa6,
            ringHex: 0xa8a29e,
            radMult: 0.16,
          },
          {
            tex: texBank.archetypes.violet_storm,
            emissive: 0xa855f7,
            emissiveInt: 0.55,
            tint: 0xf3e8ff,
            ringHex: 0xc084fc,
            radMult: 0.24,
          },
          {
            tex: texBank.archetypes.toxic_sulfur,
            emissive: 0xa3e635,
            emissiveInt: 0.65,
            tint: 0xf7fee7,
            ringHex: 0xbef264,
            radMult: 0.19,
          },
          {
            tex: texBank.archetypes.obsidian_core,
            emissive: 0x10b981,
            emissiveInt: 0.85,
            tint: 0xd1fae5,
            ringHex: 0x34d399,
            radMult: 0.20,
          },
          {
            tex: texBank.archetypes.golden_dune_ring,
            emissive: 0xfacc15,
            emissiveInt: 0.42,
            tint: 0xfef9c3,
            ringHex: 0xfde047,
            radMult: 0.22,
          },
          {
            tex: texBank.archetypes.ruby_crystalline,
            emissive: 0xf43f5e,
            emissiveInt: 0.72,
            tint: 0xffe4e6,
            ringHex: 0xfb7185,
            radMult: 0.17,
          },
        ];

        for (let m = 0; m < moonCount; m++) {
          const mt = moonTypes[(m * 2 + customCounter) % moonTypes.length];
          const orbitR = planetRadius * (1.68 + m * 0.58);
          const pivot = new THREE.Group();
          pivot.rotation.set((Math.random() - 0.5) * 0.26, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.26);
          baseVisual.add(pivot);

          // Dotted particle orbit track for each sub-moon
          const segs = 36;
          const mRingPts = new Float32Array(segs * 3);
          const mFade = new Float32Array(segs);
          const mSize = new Float32Array(segs);
          const mPhase = new Float32Array(segs);
          for (let seg = 0; seg < segs; seg++) {
            const a = (seg / segs) * Math.PI * 2;
            mRingPts[seg * 3] = Math.cos(a) * orbitR;
            mRingPts[seg * 3 + 1] = 0;
            mRingPts[seg * 3 + 2] = Math.sin(a) * orbitR;
            mFade[seg] = seg % 2 === 0 ? 0.9 : 0.52;
            mSize[seg] = 0.24;
            mPhase[seg] = seg / segs;
          }
          const mRingGeo = new THREE.BufferGeometry();
          mRingGeo.setAttribute('position', new THREE.BufferAttribute(mRingPts, 3));
          mRingGeo.setAttribute('aFade', new THREE.BufferAttribute(mFade, 1));
          mRingGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));
          mRingGeo.setAttribute('aPhasePos', new THREE.BufferAttribute(mPhase, 1));
          const mRingMat = createOrbitTrailParticleMaterial(
            crispSprite,
            pixelRatio,
            mt.ringHex,
            0.66,
            false,
          );
          const mRingPoints = new THREE.Points(mRingGeo, mRingMat);
          mRingPoints.frustumCulled = false;
          pivot.add(mRingPoints);
          localGeos.push(mRingGeo);
          localMats.push(mRingMat);

          const mGeo = new THREE.SphereGeometry(planetRadius * mt.radMult, 24, 24);
          const mMat = new THREE.MeshStandardMaterial({
            map: mt.tex ? mt.tex.map : asteroidTex.map,
            bumpMap: mt.tex ? mt.tex.bumpMap : asteroidTex.bumpMap,
            bumpScale: 0.082,
            emissiveMap: mt.tex?.emissiveMap ?? null,
            emissive: new THREE.Color(mt.emissive),
            emissiveIntensity: mt.emissiveInt,
            color: mt.tint,
            roughness: 0.55,
            metalness: 0.18,
          });
          const mMesh = new THREE.Mesh(mGeo, mMat);
          mMesh.position.set(orbitR, 0, 0);
          pivot.add(mMesh);
          localGeos.push(mGeo);
          localMats.push(mMat);

          moonPivots.push({
            pivot,
            speed: (m % 2 === 0 ? 1 : -0.85) * (1.8 / Math.pow(orbitR / planetRadius, 1.15)),
            mesh: mMesh,
            spin: 1.2 + Math.random() * 1.4,
          });
        }

        createdSubMoonPivots = moonPivots;
      }
    }

    const bowGeo = new THREE.SphereGeometry(planetRadius * 1.2, 24, 18);
    const bowMat = createPlanetAtmosphereMaterial(0xff9933, 0.0, 2.2);
    const bowMesh = new THREE.Mesh(bowGeo, bowMat);
    bowMesh.visible = false;
    group.add(bowMesh);
    localGeos.push(bowGeo);
    localMats.push(bowMat);

    const pGeo = new THREE.SphereGeometry(Math.max(planetRadius * 2.1, 1.25), 14, 14);
    const pMesh = new THREE.Mesh(pGeo, proxyMat);
    pMesh.layers.set(1);
    pMesh.userData.inspectId = id;
    group.add(pMesh);
    clickableProxies.push(pMesh);
    localGeos.push(pGeo);

    const minCoreDist = horizonRadius * currentBhScale + planetRadius + 0.85;
    const relFromBh = worldPos.clone().sub(bh1Pos);
    if (relFromBh.lengthSq() < 0.01) relFromBh.set(Math.max(22, minCoreDist), 0, 0);
    const dist = options?.customVel
      ? Math.max(relFromBh.length(), minCoreDist)
      : THREE.MathUtils.clamp(relFromBh.length(), minCoreDist, 1400.0);
    const exactSpawnPos = options?.customVel
      ? worldPos.clone()
      : bh1Pos.clone().add(relFromBh.clone().normalize().multiplyScalar(dist));

    const xAxis = exactSpawnPos.clone().sub(bh1Pos);
    if (xAxis.lengthSq() < 0.001) xAxis.set(1, 0, 0);
    xAxis.normalize();
    const upTilt = new THREE.Vector3(
      isStarHost ? 0.05 : (Math.random() - 0.5) * 0.16,
      1.0,
      isStarHost ? -0.05 : (Math.random() - 0.5) * 0.16,
    ).normalize();
    const zAxis = new THREE.Vector3().crossVectors(upTilt, xAxis);
    if (zAxis.lengthSq() < 0.005) {
      zAxis.crossVectors(new THREE.Vector3(1, 0, 0), xAxis);
    }
    zAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const basisMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);

    const eccentricity = isStarHost ? 0.96 : 0.91 + Math.random() * 0.09;
    const semiMajor = dist;
    const semiMinor = dist * eccentricity;
    const angle = 0;
    const orbitEuler = new THREE.Euler().setFromRotationMatrix(basisMat);
    const orbitOffset = bh1Pos.clone();

    const orbitColorHex = isStarHost ? (options?.starPalette?.trail ?? 0xffb84d) : meta.orbitHex;
    const tube = buildOrbitTube(semiMajor, semiMinor, orbitEuler, orbitOffset, orbitColorHex, 0.56, 0.022);
    localGeos.push(tube.geo);
    localMats.push(tube.mat);

    const trail = buildTrailLine(orbitColorHex);
    localGeos.push(trail.geo);
    localMats.push(trail.mat);

    const localRing = buildLocalOrbitRing(orbitColorHex);
    localGeos.push(localRing.geo);
    localMats.push(localRing.mat);

    const mass = isStarHost
      ? 24.0
      : Math.pow(planetRadius / 0.45, 3) *
        (hasRings || options?.withAsteroidDisk || options?.withSubMoons ? 2.4 : 1.3);
    const baseMaxHits = isStarHost ? 8 : planetRadius > 0.7 ? 4 : 3;
    const maxDiskExp = isStarHost ? 24.0 : 9.0 + mass * 0.55;
    const baseCosmic = isStarHost ? 420 : Math.round(55 + mass * 18);
    const title =
      options?.titleOverride ??
      (isStarHost
        ? `Sao Chủ Hệ #${customCounter}`
        : options?.withAsteroidDisk
          ? `Hành tinh Đĩa Thiên Thạch #${customCounter}`
          : options?.withSubMoons
            ? `Hành tinh Hệ Mặt Trăng #${customCounter}`
            : `${meta.namePrefix} #${customCounter}`);

    const bodySpec: DynamicBodySpec = {
      id,
      label: title,
      baseLabel: title,
      radius: planetRadius,
      baseRadius: planetRadius,
      mass,
      baseMass: mass,
      cosmicMass: baseCosmic,
      baseCosmicMass: baseCosmic,
      singularityForm: 'none',
      singularityTier: 0,
      singularityAbsorbed: 0,
      isCustom: true,
      isHostStar: isStarHost,
      baseIsHostStar: isStarHost,
      evolutionStage: isStarHost ? 4 : 0,
      baseEvolutionStage: isStarHost ? 4 : 0,
      starSystemId: options?.starSystemId ?? (isStarHost ? id : null),
      systemDisrupted: false,
      collisionHits: 0,
      maxHits: baseMaxHits,
      baseMaxHits,
      collisionCooldown: 0,
      mergedCount: 0,
      hostStarId: options?.hostStarId ?? null,
      group,
      baseVisualGroup: baseVisual,
      evolvedVisualGroup: null,
      evolvedResources: null,
      spinMesh: sphereMesh,
      baseSpinMesh: sphereMesh,
      spinSpeed: isStarHost ? 0.34 : 0.4 + Math.random() * 0.9,
      bowShockMesh: bowMesh,
      bowShockMat: bowMat,
      orbitPlaneEuler: orbitEuler,
      orbitPlaneOffset: orbitOffset,
      semiMajor,
      semiMinor,
      initialAngle: angle,
      keplerSpeed: 1.45 / Math.pow(dist, 1.15),
      orbitTube: tube.mesh,
      orbitTubeMat: tube.mat,
      localOrbitRing: localRing.line,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      angle,
      absorbedTimer: 0,
      permanentlyAbsorbed: false,
      diskHeat: 0,
      diskExposure: 0,
      maxDiskExposure: maxDiskExp,
      trailLine: trail.line,
      trailPositions: trail.positions,
      trailSeedX: 0,
      trailSeedY: 0,
      trailSeedZ: 0,
      proxy: pMesh,
      starShaderMat: createdStarShaderMat,
      evolvedTimeMats: [],
      evolvedPixelMats: [],
      archetypeTag: archetype,
      preferredBranch: 'auto',
      asteroidDiskMeta: createdAsteroidDiskMeta,
      subMoonPivots: createdSubMoonPivots,
      localResources: {
        geometries: localGeos,
        materials: localMats,
        textures: localTexs,
      },
    };
    bodySpec.resolvedBranch = resolveEvolutionBranch(bodySpec);

    if (options?.customVel) {
      bodySpec.pos.copy(exactSpawnPos);
      bodySpec.vel.copy(options.customVel);
    } else {
      bodySpec.pos.copy(exactSpawnPos);
      const baseBhSz = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 5.0);
      const bhPull = config.gravityEnabled ? config.gravityStrength : 1.0;
      const m1F = binaryMerged ? 1.0 + config.binaryMassRatio : 1.0;
      const orbSpeed = Math.sqrt(
        (MU_GRAVITY * bhPull * Math.pow(baseBhSz, 1.35) * m1F) / Math.max(dist, 3.2),
      );
      bodySpec.vel.copy(zAxis).multiplyScalar(orbSpeed);
    }

    if (options?.initialStage !== undefined && options.initialStage >= 1) {
      const initStage = THREE.MathUtils.clamp(Math.round(options.initialStage), 1, 20);
      evolveBodyStage(bodySpec, initStage);
      const stScale = THREE.MathUtils.clamp(1 + initStage * 0.032, 1, 1.65);
      bodySpec.radius = Math.min(bodySpec.radius * stScale, 2.05);
      bodySpec.mass = bodySpec.mass * (1 + initStage * 0.24);
      bodySpec.cosmicMass =
        initStage >= 20
          ? 1840 + Math.round(Math.random() * 110)
          : Math.max(bodySpec.cosmicMass, initStage * 95);
      bodySpec.maxHits = Math.min(16, bodySpec.maxHits + Math.floor(initStage / 4));
      bodySpec.baseEvolutionStage = initStage;
      if (isStarHost) {
        bodySpec.isHostStar = true;
      }
      refreshBodyCatalogInfo(bodySpec);
    }

    bodySpec.group.position.copy(bodySpec.pos);
    seedTrailBuffer(bodySpec);

    dynamicBodies.push(bodySpec);
    if (
      config.spawnCivilizationsEnabled &&
      options?.allowClickCivRoll &&
      !isStarHost &&
      !bodySpec.civilization &&
      Math.random() < 0.2
    ) {
      attachCivilizationToPlanet(bodySpec);
      emitStats(false);
    }
    refreshBodyCatalogInfo(bodySpec);
    if (!options?.silentShockwave) {
      triggerShockwave(bodySpec.pos, orbitColorHex, isStarHost ? 4.4 : 2.8, 0.7);
      notifyCustomCatalog();
    } else {
      markCatalogDirty();
    }
    return bodySpec;
  };

  const spawnRandomPlanetAt = (worldPoint: THREE.Vector3, initialStage?: number) => {
    createCustomBodyAt(worldPoint, {
      ...(initialStage !== undefined ? { initialStage } : {}),
      allowClickCivRoll: true,
    });
  };

  const spawnPlanetWithAsteroidDisk = (
    worldPoint?: THREE.Vector3,
    opts?: { silentFocus?: boolean; initialStage?: number },
  ) => {
    const targetPos = worldPoint ?? pickDeepSpaceSpawnPos(28, 800, 75);
    const created = createCustomBodyAt(targetPos, {
      withAsteroidDisk: true,
      radius: 0.62 + Math.random() * 0.25,
      initialStage: opts?.initialStage,
      silentShockwave: opts?.silentFocus,
      allowClickCivRoll: !opts?.silentFocus,
    });
    if (!opts?.silentFocus) {
      callbacks.onSelectTarget(created.id);
      if (!worldPoint) focusBodyById(created.id);
    }
  };

  const spawnPlanetWithMoons = (
    worldPoint?: THREE.Vector3,
    opts?: { silentFocus?: boolean; initialStage?: number },
  ) => {
    const targetPos = worldPoint ?? pickDeepSpaceSpawnPos(28, 800, 75);
    const created = createCustomBodyAt(targetPos, {
      withSubMoons: true,
      radius: 0.68 + Math.random() * 0.25,
      initialStage: opts?.initialStage,
      silentShockwave: opts?.silentFocus,
      allowClickCivRoll: !opts?.silentFocus,
    });
    if (!opts?.silentFocus) {
      callbacks.onSelectTarget(created.id);
      if (!worldPoint) focusBodyById(created.id);
    }
  };

  let starSystemCounter = 0;
  const STAR_SYSTEM_PALETTES = [
    { core: 0xfff5c0, mid: 0xff8000, rim: 0xffc145, trail: 0xffb84d, tag: 'Hệ Sao Hoàng Kim' },
    { core: 0xf0fbff, mid: 0x0ea5e9, rim: 0x7dd3fc, trail: 0x60a5fa, tag: 'Hệ Sao Lam Thanh' },
    { core: 0xffe4d6, mid: 0xef4444, rim: 0xf97316, trail: 0xfb923c, tag: 'Hệ Sao Hồng Nhiệt' },
    { core: 0xfaf5ff, mid: 0xa855f7, rim: 0xe879f9, trail: 0xd8b4fe, tag: 'Hệ Sao Tinh Vân' },
    { core: 0xecfdf5, mid: 0x10b981, rim: 0x34d399, trail: 0x6ee7b7, tag: 'Hệ Sao Ngọc Bích' },
    { core: 0xf8fafc, mid: 0x6366f1, rim: 0xa5b4fc, trail: 0xc7d2fe, tag: 'Hệ Sao Bạch Kim' },
    { core: 0xfdf2f8, mid: 0xdb2777, rim: 0xf472b6, trail: 0xf9a8d4, tag: 'Hệ Sao Lửa Tím' },
    { core: 0xfefce8, mid: 0xca8a04, rim: 0x22d3ee, trail: 0xfde047, tag: 'Hệ Sao Thời Không' },
  ];

  const spawnStarSystem = (
    worldPoint?: THREE.Vector3,
    opts?: {
      silentFocus?: boolean;
      randomHostStage?: boolean;
      forceCivCount?: number;
      initialLaunchDelayBase?: number;
    },
  ) => {
    starSystemCounter += 1;
    const pal = STAR_SYSTEM_PALETTES[(starSystemCounter - 1) % STAR_SYSTEM_PALETTES.length];

    let spawnCenter: THREE.Vector3;
    if (worldPoint) {
      const minHostDist = horizonRadius * currentBhScale + 4.5;
      const rel = worldPoint.clone().sub(bh1Pos);
      if (rel.lengthSq() < 0.01) rel.set(27.5, 0, 0);
      const rHost = THREE.MathUtils.clamp(rel.length(), minHostDist, 1400.0);
      spawnCenter = bh1Pos.clone().add(rel.normalize().multiplyScalar(rHost));
    } else {
      spawnCenter = pickDeepSpaceSpawnPos(
        Math.max(DISK_THERMAL_RADIUS * currentBhScale + 10.0, 32.0),
        780.0,
        70.0,
      );
    }

    const hostStage = opts?.randomHostStage
      ? 2 + Math.floor(Math.random() * 18) // 2..19 varied host star evolution
      : undefined;

    const host = createCustomBodyAt(spawnCenter, {
      isStarHost: true,
      radius: 1.24,
      titleOverride: `${pal.tag} #${starSystemCounter}`,
      starPalette: pal,
      initialStage: hostStage,
      silentShockwave: opts?.silentFocus,
    });
    host.starSystemId = host.id;
    host.systemDisrupted = false;

    const activeGScale = config.planetMutualGravity ? Math.max(config.planetGravityScale, 0.2) : 1.0;
    const gEff = 0.55 * activeGScale * 1.28;
    const variantPool: RandomPlanetArchetype[][] = [
      ['volcanic', 'terrestrial', 'oceanic', 'ringed_ice'],
      ['crimson_basalt', 'golden_dune_ring', 'arctic_glacier', 'neon_storm_giant'],
      ['iron_core_world', 'emerald_jungle', 'amethyst_geode', 'magenta_nebula_gas'],
      ['ruby_crystalline', 'jade_archipelago', 'bismuth_prism', 'violet_storm'],
    ];
    const pickedSet = variantPool[(starSystemCounter - 1) % variantPool.length];
    const orbitSpecs: Array<{
      dist: number;
      ang: number;
      tilt: number;
      arch: RandomPlanetArchetype;
      rad: number;
      name: string;
    }> = [
      { dist: host.radius + 1.85, ang: 0.45, tilt: 0.05, arch: pickedSet[0], rad: 0.28, name: `Hành tinh Nội ${starSystemCounter}-b` },
      { dist: host.radius + 3.25, ang: 2.15, tilt: -0.04, arch: pickedSet[1], rad: 0.35, name: `Hành tinh Trung ${starSystemCounter}-c` },
      { dist: host.radius + 4.85, ang: 3.85, tilt: 0.06, arch: pickedSet[2], rad: 0.42, name: `Thế Giới Ngoài ${starSystemCounter}-d` },
      { dist: host.radius + 6.75, ang: 5.25, tilt: -0.05, arch: pickedSet[3], rad: 0.48, name: `Khí Khổng Lồ ${starSystemCounter}-e` },
    ];
    if (starSystemCounter % 2 === 0) {
      orbitSpecs.push({
        dist: host.radius + 8.35,
        ang: 1.25,
        tilt: 0.04,
        arch: archetypes[(starSystemCounter * 5) % archetypes.length],
        rad: 0.38,
        name: `Vệ Tinh Viễn Quỹ ${starSystemCounter}-f`,
      });
    }

    const createdSatellites: DynamicBodySpec[] = [];
    for (const sp of orbitSpecs) {
      const rx = Math.cos(sp.ang) * sp.dist;
      const ry = Math.sin(sp.ang) * sp.dist * sp.tilt;
      const rz = Math.sin(sp.ang) * sp.dist;
      const pWorld = new THREE.Vector3(rx, ry, rz).add(host.pos);

      const relVec = pWorld.clone().sub(host.pos);
      const planeNormal = new THREE.Vector3(0, 1, sp.tilt * 0.35).normalize();
      const tangent = new THREE.Vector3().crossVectors(planeNormal, relVec).normalize();
      const vCirc = Math.sqrt((gEff * host.mass) / Math.max(relVec.length(), 1.5));
      const pVel = host.vel.clone().addScaledVector(tangent, vCirc);

      const sat = createCustomBodyAt(pWorld, {
        archetype: sp.arch,
        radius: sp.rad,
        customVel: pVel,
        hostStarId: host.id,
        starSystemId: host.id,
        titleOverride: sp.name,
        silentShockwave: opts?.silentFocus,
      });
      createdSatellites.push(sat);
    }

    // 65% chance (or forced count for frontier sectors) for star systems to host 1-2 spacefaring civilizations
    const shouldSeedCivs =
      config.spawnCivilizationsEnabled &&
      createdSatellites.length > 0 &&
      (opts?.forceCivCount !== undefined ? opts.forceCivCount > 0 : Math.random() < 0.65);
    if (shouldSeedCivs) {
      const targetCivCount =
        opts?.forceCivCount ?? (createdSatellites.length >= 2 && Math.random() < 0.48 ? 2 : 1);
      const civCount = Math.min(createdSatellites.length, targetCivCount);
      const shuffled = [...createdSatellites].sort(() => Math.random() - 0.5);
      for (let c = 0; c < civCount; c++) {
        const satTarget = shuffled[c];
        if (!satTarget) continue;
        attachCivilizationToPlanet(satTarget, starSystemCounter + c * 2);
        const satCiv = satTarget.civilization;
        if (satCiv && opts?.initialLaunchDelayBase !== undefined) {
          satCiv.launchTimer = opts.initialLaunchDelayBase + c * 1.15;
        }
      }
    }

    refreshBodyCatalogInfo(host);
    notifyCustomCatalog();
    emitStats();
    if (!opts?.silentFocus) {
      callbacks.onSelectTarget(host.id);
      if (!worldPoint) {
        focusBodyById(host.id);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Binary Black Hole State & Helpers
  // ---------------------------------------------------------------------------
  const bh1Pos = new THREE.Vector3();
  const bh1Vel = new THREE.Vector3();
  const bh2Pos = new THREE.Vector3();
  const bh2Vel = new THREE.Vector3();
  let binaryMerged = false;
  let binaryMergeFlash = 0;
  let customAbsorbedScaleBonus = 0;
  let bh2OrbitAngle = THREE.MathUtils.degToRad(initialConfig.bh2.orbitAzimuthOffset);

  function getBh2VisualScale(cfg: SimulationConfig): number {
    return THREE.MathUtils.clamp(cfg.bh2.size, 0.45, 5.0);
  }

  function computeIndependentBh2Position(cfg: SimulationConfig, angleRad: number, outPos: THREE.Vector3) {
    const dist = THREE.MathUtils.clamp(cfg.bh2.orbitDistance, 10.0, 120.0);
    const inc = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(cfg.bh2.orbitInclination, -65, 65));
    const az = angleRad + THREE.MathUtils.degToRad(cfg.bh2.orbitAzimuthOffset);
    const x = Math.cos(az) * dist;
    const zFlat = Math.sin(az) * dist;
    const y = zFlat * Math.sin(inc);
    const z = zFlat * Math.cos(inc);
    outPos.set(x, y, z);
  }

  function getCentralBhBaseSize(cfg: SimulationConfig): number {
    const centralType = cfg.centralBlackHoleType ?? 'bh3';
    if (centralType === 'bh2') return getBh2VisualScale(cfg);
    if (centralType === 'bh3') return THREE.MathUtils.clamp(cfg.bh3.size, 0.35, 5.0);
    return THREE.MathUtils.clamp(cfg.blackHoleSize, 0.5, 5.0);
  }

  function isBinaryBh2CompanionEnabled(cfg: SimulationConfig): boolean {
    const centralType = cfg.centralBlackHoleType ?? 'bh3';
    return centralType !== 'bh2' && cfg.binaryBlackHole;
  }

  function resetBinaryState(cfg: SimulationConfig) {
    binaryMerged = false;
    binaryMergeFlash = 0;
    const centralType = cfg.centralBlackHoleType ?? 'bh3';
    const hasBinaryCompanion = isBinaryBh2CompanionEnabled(cfg);
    const baseSize = getCentralBhBaseSize(cfg);
    const bh2VisScale = getBh2VisualScale(cfg);
    bh1RootGroup.visible = centralType === 'bh1';
    bh1RootGroup.scale.setScalar(baseSize * (1 + Math.min(customAbsorbedScaleBonus, 0.65)));
    bh2RootGroup.scale.setScalar(centralType === 'bh2' ? baseSize * (1 + Math.min(customAbsorbedScaleBonus, 0.65)) : bh2VisScale);
    bh2PointLight.intensity =
      centralType === 'bh2' || hasBinaryCompanion ? 110 * Math.min(cfg.bh2.diskBrightness, 2.2) : 0;

    if (!hasBinaryCompanion) {
      bh1Pos.set(0, 0, 0);
      bh1Vel.set(0, 0, 0);
      bh2Pos.set(centralType === 'bh2' ? 0 : 999, 0, 0);
      bh2Vel.set(0, 0, 0);
      bh1RootGroup.position.set(0, 0, 0);
      bh2RootGroup.position.set(0, 0, 0);
      bh2RootGroup.visible = centralType === 'bh2';
      corePointLight.position.set(0, 0, 0);
      return;
    }

    if (!cfg.bh2.interactionEnabled) {
      // Independent Observation Mode: BH1 stays 100% locked at origin, BH2 orbits cleanly without disturbing BH1
      bh1Pos.set(0, 0, 0);
      bh1Vel.set(0, 0, 0);
      bh1RootGroup.position.set(0, 0, 0);
      corePointLight.position.set(0, 0, 0);

      bh2OrbitAngle = THREE.MathUtils.degToRad(cfg.bh2.orbitAzimuthOffset);
      computeIndependentBh2Position(cfg, 0, bh2Pos);
      bh2Vel.set(0, 0, 0);
      bh2RootGroup.position.copy(bh2Pos);
      bh2RootGroup.visible = true;
      return;
    }

    // Binary Interaction Mode: Mutual barycentric orbit between BH1 and Quasar BH2
    const m1 = 1.0;
    const m2 = THREE.MathUtils.clamp(cfg.bh2.massRatio, 0.2, 3.0);
    const mTotal = m1 + m2;
    const minSafeSep = (baseSize + bh2VisScale) * 4.5 + 8.0;
    const sep = Math.max(cfg.bh2.orbitDistance, minSafeSep);
    const inc = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(cfg.bh2.orbitInclination, -65, 65));
    const az = THREE.MathUtils.degToRad(cfg.bh2.orbitAzimuthOffset);
    const dirX = Math.cos(az);
    const dirZ = Math.sin(az);
    const tanX = -dirZ;
    const tanY = dirX * Math.sin(inc);
    const tanZ = dirX * Math.cos(inc);

    bh1Pos.set(-sep * (m2 / mTotal) * dirX, -sep * (m2 / mTotal) * dirZ * Math.sin(inc), -sep * (m2 / mTotal) * dirZ * Math.cos(inc));
    bh2Pos.set(sep * (m1 / mTotal) * dirX, sep * (m1 / mTotal) * dirZ * Math.sin(inc) + 0.35, sep * (m1 / mTotal) * dirZ * Math.cos(inc));

    const effPow = Math.max(Math.pow(baseSize, 1.35), Math.pow(bh2VisScale, 1.35));
    const vRel = Math.sqrt((MU_GRAVITY * mTotal * effPow * Math.max(cfg.bh2.gravityStrength, 0.6)) / sep);
    bh1Vel.set(-vRel * (m2 / mTotal) * tanX, -vRel * (m2 / mTotal) * tanY, -vRel * (m2 / mTotal) * tanZ);
    bh2Vel.set(vRel * (m1 / mTotal) * tanX, vRel * (m1 / mTotal) * tanY, vRel * (m1 / mTotal) * tanZ);

    bh1RootGroup.position.copy(bh1Pos);
    bh2RootGroup.position.copy(bh2Pos);
    bh2RootGroup.visible = true;
  }

  // ---------------------------------------------------------------------------
  // Initialize & Reset Dynamic Orbits
  // ---------------------------------------------------------------------------
  function seedTrailBuffer(body: DynamicBodySpec) {
    for (let i = 0; i < TRAIL_POINTS_COUNT; i++) {
      body.trailPositions[i * 3] = body.pos.x;
      body.trailPositions[i * 3 + 1] = body.pos.y;
      body.trailPositions[i * 3 + 2] = body.pos.z;
    }
    body.trailSeedX = body.pos.x;
    body.trailSeedY = body.pos.y;
    body.trailSeedZ = body.pos.z;
    body.trailLine.geometry.attributes.position.needsUpdate = true;
  }

  const resetAllOrbits = () => {
    absorbedTotal = 0;
    collisionTotal = 0;
    mergedTotal = 0;
    customAbsorbedScaleBonus = 0;
    clearAllFleets();

    for (const body of dynamicBodies) {
      resetBodyToBaseForm(body);
      body.angle = body.initialAngle;
      body.absorbedTimer = 0;
      body.permanentlyAbsorbed = false;
      body.diskHeat = 0;
      body.diskExposure = 0;
      computeOrbitalPointAndVel(body, body.angle, body.pos, body.vel);
      body.pos.add(bh1Pos);
      body.group.position.copy(body.pos);
      seedTrailBuffer(body);
    }

    // Seed 1 outer-rim starter civ on violet_gas plus 4 wide frontier star systems across open deep space (r = 68..285)
    // so fleets engage freely across vast interstellar sectors rather than crowding around the black hole.
    const violetHost = dynamicBodies.find((b) => b.id === 'violet_gas');
    if (config.spawnCivilizationsEnabled && violetHost && !violetHost.permanentlyAbsorbed) {
      if (!violetHost.civilization) {
        attachCivilizationToPlanet(violetHost, 5);
      }
      if (violetHost.civilization) {
        violetHost.civilization.launchTimer = 2.4;
      }
    }

    const aliveCustomStars = dynamicBodies.filter(
      (b) => b.isCustom && b.isHostStar && !b.permanentlyAbsorbed,
    ).length;
    if (aliveCustomStars < 4) {
      const frontierSectors = [
        { r: 72, ang: 0.55, y: 12, delay: 0.7 },
        { r: 128, ang: 2.25, y: -16, delay: 1.3 },
        { r: 196, ang: 3.85, y: 20, delay: 1.9 },
        { r: 280, ang: 5.3, y: -22, delay: 2.5 },
      ];
      for (let fs = aliveCustomStars; fs < frontierSectors.length; fs++) {
        const sec = frontierSectors[fs];
        const secPos = new THREE.Vector3(
          bh1Pos.x + Math.cos(sec.ang) * sec.r,
          bh1Pos.y + sec.y,
          bh1Pos.z + Math.sin(sec.ang) * sec.r,
        );
        spawnStarSystem(secPos, {
          silentFocus: true,
          randomHostStage: true,
          forceCivCount: 2,
          initialLaunchDelayBase: sec.delay,
        });
      }
    }

    for (let i = 0; i < asteroidTotal; i++) {
      resetSingleAsteroid(asteroidStates[i], false);
    }
    astMeshes.forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
    });
    for (let i = 0; i < COSMIC_DUST_POOL_SIZE; i++) {
      cosmicDustAge[i] = 999;
      cosmicDustPos[i * 3 + 1] = 9999;
      cosmicDustAlphas[i] = 0;
    }
    cosmicDustGeo.attributes.position.needsUpdate = true;
    cosmicDustGeo.attributes.aAlpha.needsUpdate = true;
    for (let i = 0; i < REGION_DUST_POOL_SIZE; i++) {
      regionDustAge[i] = 999;
      regionDustPos[i * 3 + 1] = 9999;
      regionDustAlphas[i] = 0;
    }
    regionDustGeo.attributes.position.needsUpdate = true;
    regionDustGeo.attributes.aAlpha.needsUpdate = true;
    notifyCustomCatalog();
    emitStats();
  };

  const clearCustomPlanets = () => {
    clearAllFleets();
    for (let i = dynamicBodies.length - 1; i >= 0; i--) {
      if (dynamicBodies[i].isCustom) {
        const b = dynamicBodies[i];
        if (followBodyId === b.id) stopFollowing();
        disposeCustomBody(b);
        dynamicBodies.splice(i, 1);
      }
    }
    notifyCustomCatalog();
    emitStats();
  };

  // ---------------------------------------------------------------------------
  // 11. Raycast Proxies for Core & Disk
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);

  const horizonProxyGeo = new THREE.SphereGeometry(2.5, 16, 16);
  const horizonProxy = new THREE.Mesh(horizonProxyGeo, proxyMat);
  horizonProxy.layers.set(1);
  horizonProxy.userData.inspectId = 'horizon';
  blackHoleGroup.add(horizonProxy);
  clickableProxies.push(horizonProxy);
  geometries.push(horizonProxyGeo);

  const diskProxyGeo = new THREE.CylinderGeometry(14.5, 14.5, 1.2, 24);
  const diskProxy = new THREE.Mesh(diskProxyGeo, proxyMat);
  diskProxy.layers.set(1);
  diskProxy.userData.inspectId = 'disk';
  bh1RootGroup.add(diskProxy);
  clickableProxies.push(diskProxy);
  geometries.push(diskProxyGeo);

  clickableProxies.push(bh2Proxy);

  // ---------------------------------------------------------------------------
  // 12. Tiered Graphics Pipeline (Bloom, Boost Motion Blur, Volumetric, Feathered Optical Corona)
  // ---------------------------------------------------------------------------
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let motionBlurPass: ShaderPass | null = null;

  // Ultra-Smooth Optical Corona & Anamorphic Scatter Sprites (Ultra tier) on BH1 Core
  const lensFlareGroup = new THREE.Group();
  const flareStarMat = new THREE.SpriteMaterial({
    map: gfxTextures.flareStarTex,
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flareRingMat = new THREE.SpriteMaterial({
    map: gfxTextures.flareRingTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(flareStarMat, flareRingMat);
  const bhFlareStar = new THREE.Sprite(flareStarMat);
  bhFlareStar.scale.set(24, 24, 1);
  const bhFlareRing = new THREE.Sprite(flareRingMat);
  bhFlareRing.scale.set(24, 24, 1);
  lensFlareGroup.add(bhFlareStar, bhFlareRing);
  bh1RootGroup.add(lensFlareGroup);

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.2,
      0.9,
    );
    composer.addPass(bloomPass);

    motionBlurPass = new ShaderPass(BoostMotionBlurShader);
    motionBlurPass.enabled = false;
    composer.addPass(motionBlurPass);

    renderer.compile(scene, camera);
  }

  function applyGraphicsQuality(tier: GraphicsQualityTier) {
    const ultra = tier === 'ultra' && !isSoftwareGl;
    const medOrHigher = tier !== 'low';

    renderer.shadowMap.enabled = ultra;
    rimDirLight.castShadow = ultra;
    if (!isSoftwareGl) {
      const cap = tier === 'ultra' ? 2.0 : tier === 'medium_high' ? 1.5 : 1.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    }

    if (bloomPass) {
      bloomPass.enabled = medOrHigher;
      bloomPass.threshold = 0.9;
      bloomPass.strength = ultra ? 0.32 : 0.24;
      bloomPass.radius = ultra ? 0.30 : 0.2;
    }
    if (motionBlurPass) {
      motionBlurPass.enabled = ultra;
    }

    lensFlareGroup.visible = ultra && (config?.centralBlackHoleType ?? initialConfig.centralBlackHoleType ?? 'bh3') === 'bh1';
    hemiLight.intensity = ultra ? 0.85 : medOrHigher ? 0.65 : 0.55;
    scene.environmentIntensity = ultra ? 0.68 : medOrHigher ? 0.56 : 0.44;
  }

  // ---------------------------------------------------------------------------
  // 13. State, Camera Presets & Close-Up Follow
  // ---------------------------------------------------------------------------
  let config: SimulationConfig = {
    ...initialConfig,
    bh2: { ...initialConfig.bh2 },
    bh3: { ...initialConfig.bh3 },
    visibleBodies: { ...initialConfig.visibleBodies },
  };
  applyGraphicsQuality(initialConfig.graphicsQuality ?? 'medium_high');
  let simElapsed = 0;
  let diskSimElapsed = 0;
  let bh2SimElapsed = 0;
  let bh2DiskSimElapsed = 0;
  let currentBhScale = getCentralBhBaseSize(initialConfig);
  let currentBh2Scale = THREE.MathUtils.clamp(initialConfig.bh2.size, 0.45, 5.0);

  const _bhThemeTmpCol = new THREE.Color();
  const _bhThemeWhite = new THREE.Color('#ffffff');
  function applyBlackHoleColorTheme() {
    // 1. Primary BH1 & Custom BHs (100% preserved, strictly isolated from BH2)
    const bhHex = config.blackHoleColor ?? '#000000';
    const diskHex = config.diskColor ?? '#ffffff';
    const glowHex = config.diskGlowColor ?? '#ffffff';
    const lensHex = config.lensingColor ?? '#ffffff';
    const particleHex = config.diskParticleColor ?? '#ffffff';

    const isCustomCore = bhHex.toLowerCase() !== '#000000';
    horizonMat.uniforms.uCoreColor.value.set(bhHex);
    if (isCustomCore) {
      _bhThemeTmpCol.set(bhHex).lerp(_bhThemeWhite, 0.42);
      horizonMat.uniforms.uRimColor.value.copy(_bhThemeTmpCol);
      bhCoreOcclusionMat.color.set(bhHex).multiplyScalar(0.32);
    } else {
      horizonMat.uniforms.uRimColor.value.setHex(0xffaa33);
      bhCoreOcclusionMat.color.setHex(0x000000);
    }

    plasmaMat.uniforms.uDiskTint.value.set(diskHex);
    plasmaMat.uniforms.uGlowTint.value.set(glowHex);
    if (glowHex.toLowerCase() === '#ffffff') {
      corePointLight.color.setHex(0xffa43d);
      flareStarMat.color.setHex(0xfef3c7);
    } else {
      corePointLight.color.set(glowHex);
      flareStarMat.color.set(glowHex);
    }

    lensingMat.uniforms.uLensingTint.value.set(lensHex);
    if (lensHex.toLowerCase() === '#ffffff') {
      photonTorusMat.color.setHex(0xffd166);
      flareRingMat.color.setHex(0xdbeafe);
    } else {
      _bhThemeTmpCol.set(lensHex).lerp(_bhThemeWhite, 0.25);
      photonTorusMat.color.copy(_bhThemeTmpCol);
      flareRingMat.color.copy(_bhThemeTmpCol);
    }

    diskMat.uniforms.uDiskTint.value.set(particleHex);

    for (let i = 0; i < customBlackHoles.length; i++) {
      const cbh = customBlackHoles[i];
      if (cbh.settings.style === 'bh2') {
        const b2CoreHex = config.bh2.blackHoleColor ?? '#000000';
        const b2DiskHex = config.bh2.diskColor ?? '#ffffff';
        const b2GlowHex = config.bh2.diskGlowColor ?? '#ffffff';
        const b2LensHex = config.bh2.lensingColor ?? '#ffffff';
        const b2PartHex = config.bh2.diskParticleColor ?? '#ffffff';
        const b2JetHex = config.bh2.jetColor ?? '#ffffff';
        const isB2Core = b2CoreHex.toLowerCase() !== '#000000';
        cbh.horizonMat.uniforms.uCoreColor.value.set(b2CoreHex);
        if (isB2Core) {
          _bhThemeTmpCol.set(b2CoreHex).lerp(_bhThemeWhite, 0.45);
          cbh.horizonMat.uniforms.uRimColor.value.copy(_bhThemeTmpCol);
          if (cbh.horizonMat.uniforms.uErgosphereColor) {
            cbh.horizonMat.uniforms.uErgosphereColor.value.copy(_bhThemeTmpCol);
          }
        } else {
          cbh.horizonMat.uniforms.uRimColor.value.setHex(0x67e8f9);
          if (cbh.horizonMat.uniforms.uErgosphereColor) {
            cbh.horizonMat.uniforms.uErgosphereColor.value.setHex(0x8b5cf6);
          }
        }
        cbh.plasmaMat.uniforms.uDiskTint.value.set(b2DiskHex);
        cbh.plasmaMat.uniforms.uGlowTint.value.set(b2GlowHex);
        cbh.lensingMat.uniforms.uLensingTint.value.set(b2LensHex);
        if (b2LensHex.toLowerCase() === '#ffffff') {
          cbh.photonTorusMat.color.setHex(0x38bdf8);
          if (cbh.photonInnerMat) cbh.photonInnerMat.color.setHex(0xe0f2fe);
        } else {
          _bhThemeTmpCol.set(b2LensHex).lerp(_bhThemeWhite, 0.25);
          cbh.photonTorusMat.color.copy(_bhThemeTmpCol);
          if (cbh.photonInnerMat) {
            cbh.photonInnerMat.color.copy(_bhThemeTmpCol).lerp(_bhThemeWhite, 0.45);
          }
        }
        cbh.diskMat.uniforms.uDiskTint.value.set(b2PartHex);
        if (cbh.jetCoreMat) cbh.jetCoreMat.uniforms.uJetTint.value.set(b2JetHex);
        if (cbh.jetSpineMat) cbh.jetSpineMat.uniforms.uJetTint.value.set(b2JetHex);
        if (cbh.jetSheathMat) cbh.jetSheathMat.uniforms.uJetTint.value.set(b2JetHex);
      } else {
        cbh.horizonMat.uniforms.uCoreColor.value.set(bhHex);
        if (isCustomCore) {
          _bhThemeTmpCol.set(bhHex).lerp(_bhThemeWhite, 0.42);
          cbh.horizonMat.uniforms.uRimColor.value.copy(_bhThemeTmpCol);
        } else {
          cbh.horizonMat.uniforms.uRimColor.value.setHex(0xffaa33);
        }
        cbh.plasmaMat.uniforms.uDiskTint.value.set(diskHex);
        cbh.plasmaMat.uniforms.uGlowTint.value.set(glowHex);
        cbh.lensingMat.uniforms.uLensingTint.value.set(lensHex);
        if (lensHex.toLowerCase() === '#ffffff') {
          cbh.photonTorusMat.color.setHex(0xffd166);
        } else {
          _bhThemeTmpCol.set(lensHex).lerp(_bhThemeWhite, 0.25);
          cbh.photonTorusMat.color.copy(_bhThemeTmpCol);
        }
        cbh.diskMat.uniforms.uDiskTint.value.set(particleHex);
      }
    }

    // 2. Independent BH2 (Blue-Violet Quasar Theme)
    const bh2Cfg = config.bh2;
    const bh2CoreHex = bh2Cfg.blackHoleColor ?? '#000000';
    const bh2DiskHex = bh2Cfg.diskColor ?? '#ffffff';
    const bh2GlowHex = bh2Cfg.diskGlowColor ?? '#ffffff';
    const bh2LensHex = bh2Cfg.lensingColor ?? '#ffffff';
    const bh2PartHex = bh2Cfg.diskParticleColor ?? '#ffffff';
    const bh2JetHex = bh2Cfg.jetColor ?? '#ffffff';

    const isBh2CustomCore = bh2CoreHex.toLowerCase() !== '#000000';
    bh2HorizonMat.uniforms.uCoreColor.value.set(bh2CoreHex);
    if (isBh2CustomCore) {
      _bhThemeTmpCol.set(bh2CoreHex).lerp(_bhThemeWhite, 0.45);
      bh2HorizonMat.uniforms.uRimColor.value.copy(_bhThemeTmpCol);
      bh2HorizonMat.uniforms.uErgosphereColor.value.copy(_bhThemeTmpCol);
      bh2CoreOcclusionMat.color.set(bh2CoreHex).multiplyScalar(0.32);
    } else {
      bh2HorizonMat.uniforms.uRimColor.value.setHex(0x67e8f9);
      bh2HorizonMat.uniforms.uErgosphereColor.value.setHex(0x8b5cf6);
      bh2CoreOcclusionMat.color.setHex(0x000000);
    }

    bh2PlasmaMat.uniforms.uDiskTint.value.set(bh2DiskHex);
    bh2PlasmaMat.uniforms.uGlowTint.value.set(bh2GlowHex);
    bh2DiskMat.uniforms.uDiskTint.value.set(bh2PartHex);
    bh2DustMat.uniforms.uDustTint.value.set(bh2PartHex);

    if (bh2GlowHex.toLowerCase() === '#ffffff') {
      bh2PointLight.color.setHex(0x67e8f9);
      bh2SpacetimeMat.uniforms.uGridColor.value.setHex(0x6366f1);
    } else {
      bh2PointLight.color.set(bh2GlowHex);
      bh2SpacetimeMat.uniforms.uGridColor.value.set(bh2GlowHex);
    }

    bh2LensingMat.uniforms.uLensingTint.value.set(bh2LensHex);
    if (bh2LensHex.toLowerCase() === '#ffffff') {
      bh2PhotonMat.color.setHex(0x38bdf8);
      bh2PhotonInnerMat.color.setHex(0xe0f2fe);
      bh2SpacetimeMat.uniforms.uWaveColor.value.setHex(0x38bdf8);
    } else {
      _bhThemeTmpCol.set(bh2LensHex).lerp(_bhThemeWhite, 0.25);
      bh2PhotonMat.color.copy(_bhThemeTmpCol);
      bh2PhotonInnerMat.color.copy(_bhThemeTmpCol).lerp(_bhThemeWhite, 0.45);
      bh2SpacetimeMat.uniforms.uWaveColor.value.copy(_bhThemeTmpCol);
    }

    bh2JetCoreMat.uniforms.uJetTint.value.set(bh2JetHex);
    bh2JetSpineMat.uniforms.uJetTint.value.set(bh2JetHex);
    bh2JetSheathMat.uniforms.uJetTint.value.set(bh2JetHex);
    bh2JetParticleMat.uniforms.uJetTint.value.set(bh2JetHex);
  }
  applyBlackHoleColorTheme();
  ensurePrimaryCinematicBlackHole();
  let cameraTransitionActive = false;
  let followBodyId: string | null = null;
  let hasPrevFollowPos = false;
  let prevAsteroidsVisible = initialConfig.visibleBodies.asteroids;
  let inAsteroidTickLoop = false;
  let freeYaw = 0;
  let freePitch = 0;
  let freeDraggingMode: 'none' | 'look' | 'pan' = 'none';
  let freeLastClientX = 0;
  let freeLastClientY = 0;
  const pressedCodes = new Set<string>();
  let lastCosmicDustAlive = false;
  let lastRegionDustAlive = false;
  const hostileMissileIndices: number[] = [];

  // Standalone 3D Space Fighter System & World Bridge (Zero GC Scratch Arrays)
  const fighterBodiesScratch: FighterBodyCollider[] = [];
  const fighterBhsScratch: FighterBlackHoleHazard[] = [];
  const fighterFleetsScratch: FighterFleetRef[] = [];

  const fighterSystem = createSpaceFighterSystem(scene, renderer, isSoftwareGl, {
    getBodies: () => {
      fighterBodiesScratch.length = 0;
      for (let i = 0; i < dynamicBodies.length; i++) {
        const b = dynamicBodies[i];
        fighterBodiesScratch.push({
          id: b.id,
          label: b.label,
          pos: b.pos,
          vel: b.vel,
          radius: b.radius,
          isHostStar: b.isHostStar,
          isSingularity: b.singularityForm !== 'none',
          alive: b.group.visible && !b.permanentlyAbsorbed && b.absorbedTimer <= 0,
        });
      }
      return fighterBodiesScratch;
    },
    getBlackHoles: () => {
      fighterBhsScratch.length = 0;
      const cType = config.centralBlackHoleType ?? 'bh3';
      fighterBhsScratch.push({
        id: cType === 'bh3' ? 'blackhole3' : cType === 'bh2' ? 'blackhole2' : 'horizon',
        pos: bh1Pos,
        horizonRadius: HORIZON_CAPTURE_BASE * currentBhScale,
      });
      if (isBinaryBh2CompanionEnabled(config) && !binaryMerged) {
        fighterBhsScratch.push({
          id: 'blackhole2',
          pos: bh2Pos,
          horizonRadius: HORIZON_CAPTURE_BASE * currentBh2Scale,
        });
      }
      for (let c = 0; c < customBlackHoles.length; c++) {
        const cbh = customBlackHoles[c];
        fighterBhsScratch.push({
          id: cbh.id,
          pos: cbh.pos,
          horizonRadius: cbh.baseHorizonRadius * cbh.settings.size,
        });
      }
      for (let c = 0; c < cinematicBlackHoles.length; c++) {
        const cBh3 = cinematicBlackHoles[c];
        if (cBh3.isPrimary && cType === 'bh3') continue;
        if (cBh3.isPrimary && cType !== 'bh3') continue;
        if (!cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
        fighterBhsScratch.push({
          id: cBh3.id,
          pos: cBh3.pos,
          horizonRadius: cBh3.baseHorizonRadius * cBh3.config.size,
        });
      }
      return fighterBhsScratch;
    },
    getFleets: () => {
      fighterFleetsScratch.length = 0;
      for (let fi = 0; fi < activeFleets.length; fi++) {
        const fl = activeFleets[fi];
        if (fl.ships.length === 0) continue;
        const lead = fl.ships.find((s) => s.isMothership) ?? fl.ships[0];
        fighterFleetsScratch.push({
          id: fl.id,
          factionName: fl.factionName,
          homeBodyId: fl.homeBodyId,
          colorHex: fl.colorHex,
          accentHex: fl.accentHex,
          civLevel: fl.civLevel,
          center: fl.center,
          leadPos: lead ? lead.pos : null,
          shipCount: fl.ships.length,
        });
      }
      return fighterFleetsScratch;
    },
    damageFleetByFighter: (fleetId: string, damage: number) => {
      const fl = activeFleets.find((f) => f.id === fleetId && f.ships.length > 0);
      if (!fl) return false;
      const targetIdx = fl.ships.length > 1 ? fl.ships.length - 1 : 0;
      const sh = fl.ships[targetIdx];
      sh.hp -= damage;
      if (sh.hp <= 0) {
        destroyShipWithBurst(fl, targetIdx, fl.colorHex);
        emitStats(false);
        return true;
      }
      return false;
    },
    damageBodyByFighter: (bodyId: string, hits: number) => {
      const b = dynamicBodyMap.get(bodyId);
      if (b) damageBodyFromPlayer(b, hits);
    },
    emitSpark,
    emitCollisionBurst,
    triggerExplosion: (expPos, scale, colorHex) => {
      triggerExplosion(expPos, scale, {
        coreHex: 0xffffff,
        midHex: colorHex,
        edgeHex: 0x3b0764,
        shockHex: 0x38bdf8,
        debrisCount: Math.max(6, Math.round(scale * 14)),
        sparkCount: Math.max(24, Math.round(scale * 65)),
        flashPower: 75 * scale,
        duration: 0.72,
      });
    },
    triggerShockwave,
    canSpawnNewAIFighters: () => config.spawnFleetsEnabled,
    onTelemetry: (telemetry) => {
      callbacks.onFighterTelemetry?.(telemetry);
    },
  });
  fighterSystem.updateGraphicsQuality(initialConfig.graphicsQuality ?? 'medium_high');

  // Playable Super-Dreadnought Assault Battleship State
  const playerPos = new THREE.Vector3(-8, 4.8, 22);
  const playerVel = new THREE.Vector3();
  let playerYaw = 0.35;
  let playerPitch = -0.06;
  let playerYawVel = 0;
  let playerPitchVel = 0;
  let playerCamYaw = 0.35;
  let playerCamPitch = -0.06;
  let playerCamDistCurrent = 12.6;
  let playerCamUpCurrent = 3.15;
  let pilotDragging = false;
  let pilotDragMoved = false;
  let pilotDownClientX = 0;
  let pilotDownClientY = 0;
  let pilotLastClientX = 0;
  let pilotLastClientY = 0;
  let pilotDragYawPending = 0;
  let pilotDragPitchPending = 0;
  let playerBank = 0;
  let playerSpeed = 0;
  let playerFireCooldown = 0;
  let playerPlasmaBurstTimer = 0;
  let playerIonBeamTimer = 0;
  let playerIonTickCooldown = 0;
  let ionImpactActive = false;
  const ionImpactPos = new THREE.Vector3();
  let ionImpactScale = 1.0;
  let playerThrusterSparkCooldown = 0;
  let playerInvulnTimer = 0;
  let playerDamageFlashTimer = 0;
  let playerSinceLastHit = 5.0;
  let playerAutoTurretCooldown = 0;
  let playerAutoPlanetCooldown = 0;
  let playerStatsTimer = 0;
  let playerWarpCharge = 0;
  let playerWarpCooldown = 0;
  let prevPilotShipClass: PilotShipClass = initialConfig.pilotShipClass ?? 'cruiser';
  const playerCamLookCurrent = new THREE.Vector3();
  syncPlayerShipEvolutionMeshes(false);
  syncFortressEscortsForLevel(true);

  function stopPilotShip() {
    playerSpeed = 0;
    playerVel.set(0, 0, 0);
    playerYawVel = 0;
    playerPitchVel = 0;
    playerWarpCharge = 0;
  }

  function awardPlayerXp(xpGain: number) {
    if (xpGain <= 0) return;
    playerXp += xpGain;
    let leveledUp = false;
    const prevCruiserLv = playerCruiserLevel;
    const prevFortressLv = playerFortressLevel;

    while (playerCruiserLevel < 35 && playerXp >= getCruiserXpThreshold(playerCruiserLevel + 1)) {
      playerCruiserLevel += 1;
    }
    while (playerFortressLevel < 35 && playerXp >= getFortressXpThreshold(playerFortressLevel + 1)) {
      playerFortressLevel += 1;
    }

    if (playerCruiserLevel > prevCruiserLv || playerFortressLevel > prevFortressLv) {
      leveledUp = true;
      const prevMax = getPlayerMaxHpForClass(
        config.pilotShipClass,
        config.pilotShipClass === 'fortress' ? prevFortressLv : prevCruiserLv,
      );
      const nextMax = getPlayerMaxHp();
      playerHp = Math.min(nextMax, playerHp + Math.max(0, nextMax - prevMax));
      syncPlayerShipEvolutionMeshes(true);
      if (playerFortressLevel > prevFortressLv && prevFortressLv < 20) {
        syncFortressEscortsForLevel(true);
      }
      if (config.pilotMode) {
        triggerShockwave(
          playerPos,
          config.pilotShipClass === 'fortress' ? 0xfacc15 : 0x38bdf8,
          config.pilotShipClass === 'fortress' ? 18.0 : 10.5,
          0.78,
        );
        emitCollisionBurst(playerPos, 1.0, 0.88, 0.35, 36, 4.8, 0.58);
      }
    }
    if (leveledUp) {
      emitStats(true);
    } else {
      emitStats(false);
    }
  }

  function recordPlayerShipKill(wasMothership: boolean) {
    playerKillsTotal += 1;
    awardPlayerXp(wasMothership ? 3 : 1);
  }

  function getPlayerWeaponPowerMult(): number {
    return config.pilotShipClass === 'fortress'
      ? 1 + (Math.min(playerFortressLevel, 20) - 1) * 0.16
      : 1 + (Math.min(playerCruiserLevel, 10) - 1) * 0.22;
  }

  function applyDamageToPlayer(
    amount: number,
    sourcePos?: THREE.Vector3,
    _shockHex = 0xf43f5e,
    forceHullBypass = false,
  ) {
    if (!config.pilotMode || playerInvulnTimer > 0 || amount <= 0) return;
    const isFortress = config.pilotShipClass === 'fortress';
    const armorMult = isFortress
      ? 1 / (1 + (Math.min(playerFortressLevel, 20) - 1) * 0.06)
      : 1 / (1 + (Math.min(playerCruiserLevel, 10) - 1) * 0.08);
    const mitigated = amount * armorMult;

    if (isFortress && !forceHullBypass) {
      const targetEscorts = getFortressEscortCount(playerFortressLevel);
      let aliveCount = 0;
      let nearestGuard: PlayerEscortShip | null = null;
      let bestGuardScore = Infinity;

      for (let ei = 0; ei < targetEscorts && ei < playerEscorts.length; ei++) {
        const esc = playerEscorts[ei];
        if (!esc.alive) continue;
        aliveCount += 1;
        if (sourcePos) {
          const dEsc = _playerVecA.copy(esc.pos).sub(sourcePos).length();
          if (dEsc < bestGuardScore) {
            bestGuardScore = dEsc;
            nearestGuard = esc;
          }
        } else if (!nearestGuard) {
          nearestGuard = esc;
        }
      }

      if (aliveCount > 0) {
        let breachedLine = false;
        if (sourcePos) {
          const dSource = _playerVecA.copy(sourcePos).sub(playerPos).length();
          if (dSource <= 7.8) {
            breachedLine = true;
          }
        }
        // Outside breach radius (7.8 units), guarding escorts intercept incoming attacks first
        if (!breachedLine && nearestGuard) {
          nearestGuard.hp -= mitigated * 0.88;
          playerSinceLastHit = 0;
          emitCollisionBurst(nearestGuard.pos, 0.45, 0.9, 1.0, 10, 2.5, 0.28);
          if (nearestGuard.hp <= 0) {
            nearestGuard.hp = 0;
            nearestGuard.alive = false;
            nearestGuard.respawnTimer = 8.5;
            nearestGuard.mesh.visible = false;
            triggerExplosion(nearestGuard.pos, 0.85, {
              coreHex: 0xffffff,
              midHex: 0x38bdf8,
              edgeHex: 0x0f172a,
              shockHex: 0x67e8f9,
              debrisCount: 8,
              sparkCount: 55,
              flashPower: 52,
              duration: 0.65,
            });
          }
          emitStats(false);
          return;
        }
        // Even on an unblocked glancing hit while escorts hold perimeter, hull cannot die until breached or escorts wiped
        if (!breachedLine) {
          playerHp = Math.max(1, playerHp - mitigated * 0.45);
          playerSinceLastHit = 0;
          playerDamageFlashTimer = 0.26;
          emitStats(false);
          return;
        }
      }
    }

    playerHp = Math.max(0, playerHp - mitigated);
    playerSinceLastHit = 0;
    playerDamageFlashTimer = 0.32;

    if (sourcePos && Math.random() < 0.8) {
      _playerVecA.copy(playerPos).lerp(sourcePos, 0.22);
      emitCollisionBurst(_playerVecA, 1.0, 0.45, 0.25, 14, 2.9, 0.34);
    }

    if (playerHp <= 0) {
      triggerExplosion(playerPos, 3.6, {
        coreHex: 0xffffff,
        midHex: 0xf43f5e,
        edgeHex: 0x4c0519,
        shockHex: 0x38bdf8,
        debrisCount: 28,
        sparkCount: 200,
        flashPower: 150,
        duration: 1.05,
      });
      triggerShockwave(playerPos, 0xf43f5e, 8.0, 0.78);
      // Safe emergency warp-respawn
      playerPos.set(-14, 6.2, 26);
      playerSpeed = 0;
      playerVel.set(0, 0, 0);
      playerYaw = 0.35;
      playerPitch = -0.06;
      playerYawVel = 0;
      playerPitchVel = 0;
      pilotDragYawPending = 0;
      pilotDragPitchPending = 0;
      playerCamYaw = playerYaw;
      playerCamPitch = playerPitch;
      playerBank = 0;
      playerWarpCharge = 0;
      playerPlasmaBurstTimer = 0;
      playerIonBeamTimer = 0;
      ionBeamGroup.visible = false;
      ionBeamImpactGroup.visible = false;
      ionImpactActive = false;
      playerHp = getPlayerMaxHp();
      syncFortressEscortsForLevel(true);
      playerInvulnTimer = 2.4;
    }
    emitStats(false);
  }

  function damageBodyFromPlayer(body: DynamicBodySpec, hitGain: number) {
    if (!body.group.visible || body.permanentlyAbsorbed || body.absorbedTimer > 0) return;
    body.collisionHits += hitGain;
    refreshBodyCatalogInfo(body);
    if (body.collisionHits >= body.maxHits) {
      playerPlanetsDestroyedTotal += 1;
      const xpReward = body.isHostStar ? 8 : 4;
      destroyBodyFromFleetCombat(body, null);
      awardPlayerXp(xpReward);
    } else {
      markCatalogDirty();
    }
  }

  function detonateNovaBomb(bomb: NovaBombItem) {
    const isFleetBomb = bomb.ownerType === 'fleet';
    const isFortress = !isFleetBomb && config.pilotShipClass === 'fortress';
    const blastScale = isFleetBomb ? 0.82 : isFortress ? 1.55 : 1.0;
    const blastColor = isFleetBomb ? bomb.blastColorHex : 0xc084fc;
    bomb.active = false;
    bomb.mesh.visible = false;
    triggerNovaBlast(bomb.pos, blastScale, blastColor);
    triggerShockwave(bomb.pos, blastColor, 13.5 * blastScale, 0.88);
    triggerExplosion(bomb.pos, 3.8 * blastScale, {
      coreHex: 0xf5feff,
      midHex: blastColor,
      edgeHex: 0x3b0764,
      shockHex: 0x38bdf8,
      debrisCount: isFleetBomb ? 18 : isFortress ? 34 : 26,
      sparkCount: isFleetBomb ? 110 : isFortress ? 185 : 145,
      flashPower: isFleetBomb ? 68 : 95,
      duration: isFleetBomb ? 0.85 : 1.05,
    });
    // Multi-spectrum cyan & violet hyper-nova particle corona
    emitCollisionBurst(bomb.pos, 0.48, 0.92, 1.0, isFleetBomb ? 16 : 28, 5.2 * blastScale, 0.65);
    emitCollisionBurst(bomb.pos, 0.88, 0.54, 1.0, isFleetBomb ? 14 : 24, 4.4 * blastScale, 0.58);
    emitCosmicDustCloud(bomb.pos, bomb.vel, 1, isFleetBomb ? 14 : 24, 1.3 * blastScale, 2.2, 0.25);

    const blastR = 11.5 * blastScale;
    const blastRadSq = blastR * blastR;
    for (let i = dynamicBodies.length - 1; i >= 0; i--) {
      const b = dynamicBodies[i];
      if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0 || b.singularityForm !== 'none') continue;
      if (
        isFleetBomb &&
        bomb.ownerFactionId &&
        bomb.ownerHomeBodyId &&
        isFriendlySystemBody(
          b,
          bomb.ownerHomeBodyId,
          bomb.ownerStarSystemId,
          bomb.ownerHostStarId,
          bomb.ownerFactionId,
        )
      ) {
        continue;
      }
      if (_playerVecA.copy(b.pos).sub(bomb.pos).lengthSq() <= blastRadSq + b.radius * b.radius) {
        if (isFleetBomb) {
          b.collisionHits += 3;
          refreshBodyCatalogInfo(b);
          if (b.collisionHits >= b.maxHits) {
            destroyBodyFromFleetCombat(b, bomb.ownerHomeBodyId);
          } else {
            markCatalogDirty();
          }
        } else {
          damageBodyFromPlayer(b, isFortress ? 6 : 4);
        }
      }
    }

    if (isFleetBomb && config.pilotMode && playerInvulnTimer <= 0) {
      if (_playerVecA.copy(playerPos).sub(bomb.pos).lengthSq() <= blastRadSq) {
        applyDamageToPlayer(48, bomb.pos, blastColor);
      }
    }

    for (let f = activeFleets.length - 1; f >= 0; f--) {
      const fl = activeFleets[f];
      if (
        isFleetBomb &&
        areFactionsAllied(
          bomb.ownerFactionId,
          fl.factionId,
          bomb.ownerHomeBodyId,
          fl.homeBodyId,
          bomb.ownerStarSystemId,
          fl.homeStarSystemId,
          bomb.ownerHostStarId,
          fl.homeHostStarId,
        )
      ) {
        continue;
      }
      for (let s = fl.ships.length - 1; s >= 0; s--) {
        if (_playerVecA.copy(fl.ships[s].pos).sub(bomb.pos).lengthSq() <= blastRadSq) {
          fl.ships[s].hp -= isFleetBomb
            ? bomb.damagePower
            : (isFortress ? 360 : 240) * getPlayerWeaponPowerMult();
          if (isFleetBomb && bomb.ownerHomeBodyId) {
            fl.ships[s].lastAttackerHomeBodyId = bomb.ownerHomeBodyId;
            fl.ships[s].lastAttackerFleetId = bomb.ownerFleetId;
          }
          if (fl.ships[s].hp <= 0) {
            const wasMother = fl.ships[s].isMothership;
            if (!isFleetBomb) {
              recordPlayerShipKill(wasMother);
            } else {
              const attFl = bomb.ownerFleetId
                ? activeFleets.find((af) => af.id === bomb.ownerFleetId) ?? null
                : null;
              awardFleetShipKill(attFl, bomb.ownerHomeBodyId, wasMother);
            }
            destroyShipWithBurst(fl, s, fl.colorHex);
          }
        }
      }
    }
    if (!isFleetBomb && config.visibleBodies.asteroids) {
      for (let ai = 0; ai < asteroidStates.length; ai++) {
        const ast = asteroidStates[ai];
        if (!ast.absorbed && _playerVecA.copy(ast.pos).sub(bomb.pos).lengthSq() <= blastRadSq) {
          ast.absorbed = true;
          _scaleVec.setScalar(0.0001);
          _mat4.compose(ast.pos, _quat, _scaleVec);
          astMeshes[ast.classIndex].setMatrixAt(ast.instanceIndex, _mat4);
        }
      }
      astMeshes.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
      });
    }
    emitStats();
  }

  let plasmaAlternator = 0;
  function firePlasmaLaserVolley() {
    const isFortress = config.pilotShipClass === 'fortress';
    _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
    _playerQuat.setFromEuler(_playerEuler);
    _playerForward.set(0, 0, 1).applyQuaternion(_playerQuat).normalize();
    _playerVecB.set(1, 0, 0).applyQuaternion(_playerQuat).normalize();

    plasmaAlternator = (plasmaAlternator + 1) % 2;
    const sides = isFortress
      ? plasmaAlternator === 0
        ? [-0.95, 0.95, -2.15, 2.15]
        : [-1.45, 1.45, -3.1, 3.1]
      : plasmaAlternator === 0
        ? [-0.15, 0.15]
        : [-0.27, 0.27];
    const fwdDist = isFortress
      ? plasmaAlternator === 0
        ? 4.4
        : 2.6
      : plasmaAlternator === 0
        ? 0.54
        : 0.42;
    const boltColor = plasmaAlternator === 0 ? 0x22d3ee : 0x38bdf8;
    const maxRange = isFortress ? 88 : 68;
    const aimPoint = _playerLookGoal.copy(playerPos).addScaledVector(_playerForward, maxRange - 2);

    for (const side of sides) {
      _playerVecA.copy(playerPos).addScaledVector(_playerForward, fwdDist).addScaledVector(_playerVecB, side);
      emitSpark(
        _playerVecA.x,
        _playerVecA.y,
        _playerVecA.z,
        _playerForward.x * 18,
        _playerForward.y * 18,
        _playerForward.z * 18,
        0.55,
        0.95,
        1.0,
        isFortress ? 0.16 : 0.08,
        0.24,
      );

      let hitTarget: THREE.Vector3 | null = null;
      let bestT = maxRange;
      for (let i = 0; i < dynamicBodies.length; i++) {
        const b = dynamicBodies[i];
        if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0) continue;
        const dAlong = _fleetVecA.copy(b.pos).sub(_playerVecA).dot(_playerForward);
        if (dAlong > 0 && dAlong < bestT) {
          const perpSq = _fleetVecA.addScaledVector(_playerForward, -dAlong).lengthSq();
          const hitR = b.radius + (isFortress ? 1.15 : 0.42);
          if (perpSq <= hitR * hitR) {
            bestT = dAlong;
            hitTarget = b.pos;
            emitCollisionBurst(b.pos, 0.35, 0.9, 1.0, 8, 2.4, 0.26);
            damageBodyFromPlayer(b, 1);
          }
        }
      }
      if (!hitTarget) {
        for (let f = activeFleets.length - 1; f >= 0; f--) {
          const fl = activeFleets[f];
          for (let s = fl.ships.length - 1; s >= 0; s--) {
            const sh = fl.ships[s];
            const dAlong = _fleetVecA.copy(sh.pos).sub(_playerVecA).dot(_playerForward);
            if (dAlong > 0 && dAlong < bestT) {
              const perpSq = _fleetVecA.addScaledVector(_playerForward, -dAlong).lengthSq();
              const hitR = sh.radius + (isFortress ? 1.1 : 0.42);
              if (perpSq <= hitR * hitR) {
                bestT = dAlong;
                hitTarget = sh.pos;
                sh.hp -= (isFortress ? 82 : 54) * getPlayerWeaponPowerMult();
                emitCollisionBurst(sh.pos, 0.4, 0.88, 1.0, 12, 2.6, 0.3);
                if (sh.hp <= 0) {
                  recordPlayerShipKill(sh.isMothership);
                  destroyShipWithBurst(fl, s, fl.colorHex);
                }
              }
            }
          }
        }
      }
      spawnLaserBolt(_playerVecA, hitTarget ?? aimPoint, boltColor, 96.0, isFortress ? 1.55 : 0.56);
    }
    emitStats(false);
  }

  function applyIonBeamSweepDamage() {
    const isFortress = config.pilotShipClass === 'fortress';
    const beamRange = isFortress ? 220.0 : 165.0;
    const hitPad = isFortress ? 2.35 : 0.95;
    _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
    _playerQuat.setFromEuler(_playerEuler);
    _playerForward.set(0, 0, 1).applyQuaternion(_playerQuat).normalize();

    let statsChanged = false;
    let bestHitDist = beamRange;
    ionImpactActive = false;

    for (let i = dynamicBodies.length - 1; i >= 0; i--) {
      const b = dynamicBodies[i];
      if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0 || b.singularityForm !== 'none') continue;
      const dAlong = _fleetVecA.copy(b.pos).sub(playerPos).dot(_playerForward);
      if (dAlong > 0 && dAlong < beamRange) {
        const perpSq = _fleetVecA.addScaledVector(_playerForward, -dAlong).lengthSq();
        const hitR = b.radius + hitPad;
        if (perpSq <= hitR * hitR) {
          if (dAlong < bestHitDist) {
            bestHitDist = dAlong;
            ionImpactPos
              .copy(playerPos)
              .addScaledVector(_playerForward, dAlong)
              .lerp(b.pos, 0.35);
            ionImpactScale = Math.max(0.78, Math.min(2.6, b.radius * 1.25));
            ionImpactActive = true;
          }
          emitCollisionBurst(b.pos, 0.42, 0.92, 1.0, 14, 3.8, 0.36);
          if (Math.random() < 0.42) {
            triggerShockwave(b.pos, 0x38bdf8, Math.max(b.radius * 2.6, 1.6), 0.38);
          }
          damageBodyFromPlayer(b, isFortress ? 2 : 1);
          statsChanged = true;
        }
      }
    }
    for (let f = activeFleets.length - 1; f >= 0; f--) {
      const fl = activeFleets[f];
      for (let s = fl.ships.length - 1; s >= 0; s--) {
        const sh = fl.ships[s];
        const dAlong = _fleetVecA.copy(sh.pos).sub(playerPos).dot(_playerForward);
        if (dAlong > 0 && dAlong < beamRange) {
          const perpSq = _fleetVecA.addScaledVector(_playerForward, -dAlong).lengthSq();
          const hitR = sh.radius + hitPad + 0.15;
          if (perpSq <= hitR * hitR) {
            if (dAlong < bestHitDist) {
              bestHitDist = dAlong;
              ionImpactPos.copy(sh.pos);
              ionImpactScale = Math.max(0.68, sh.radius * 2.1);
              ionImpactActive = true;
            }
            sh.hp -= (isFortress ? 185 : 125) * getPlayerWeaponPowerMult();
            emitCollisionBurst(sh.pos, 0.55, 0.94, 1.0, 10, 3.1, 0.3);
            if (sh.hp <= 0) {
              recordPlayerShipKill(sh.isMothership);
              destroyShipWithBurst(fl, s, fl.colorHex);
            }
            statsChanged = true;
          }
        }
      }
    }
    if (config.visibleBodies.asteroids) {
      let astDestroyed = false;
      for (let ai = 0; ai < asteroidStates.length; ai++) {
        const ast = asteroidStates[ai];
        if (ast.absorbed) continue;
        const dAlong = _fleetVecA.copy(ast.pos).sub(playerPos).dot(_playerForward);
        if (dAlong > 0 && dAlong < beamRange) {
          const perpSq = _fleetVecA.addScaledVector(_playerForward, -dAlong).lengthSq();
          const astR = isFortress ? 3.2 : 1.45;
          if (perpSq <= astR * astR) {
            if (dAlong < bestHitDist) {
              bestHitDist = dAlong;
              ionImpactPos.copy(ast.pos);
              ionImpactScale = Math.max(0.55, ast.scale * 1.15);
              ionImpactActive = true;
            }
            ast.absorbed = true;
            _scaleVec.setScalar(0.0001);
            _mat4.compose(ast.pos, _quat, _scaleVec);
            astMeshes[ast.classIndex].setMatrixAt(ast.instanceIndex, _mat4);
            emitCollisionBurst(ast.pos, 0.55, 0.94, 1.0, 8, 2.8, 0.26);
            astDestroyed = true;
          }
        }
      }
      if (astDestroyed) {
        astMeshes.forEach((im) => {
          im.instanceMatrix.needsUpdate = true;
        });
      }
    }
    if (ionImpactActive) {
      emitCollisionBurst(ionImpactPos, 0.45, 0.94, 1.0, 10, 4.2, 0.26);
    }
    if (statsChanged) emitStats(false);
  }

  function firePlayerWeapon() {
    if (!config.pilotMode) return;
    const isFortress = config.pilotShipClass === 'fortress';
    _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
    _playerQuat.setFromEuler(_playerEuler);
    _playerForward.set(0, 0, 1).applyQuaternion(_playerQuat).normalize();
    _playerVecB.set(1, 0, 0).applyQuaternion(_playerQuat).normalize();
    _playerVecC.set(0, 1, 0).applyQuaternion(_playerQuat).normalize();

    if (config.pilotWeaponMode === 'plasma_cannon') {
      // One click triggers 10s continuous laser barrage, then stops waiting for next click
      if (playerPlasmaBurstTimer <= 0) {
        playerPlasmaBurstTimer = 10.0;
        playerFireCooldown = 0;
        firePlasmaLaserVolley();
        playerFireCooldown = isFortress ? 0.08 : 0.088;
      }
      return;
    }

    if (playerFireCooldown > 0) return;

    if (config.pilotWeaponMode === 'missile_salvo') {
      playerFireCooldown = 0.95;
      const candidates: Array<{ pos: THREE.Vector3; id: string | null }> = [];
      for (let i = 0; i < dynamicBodies.length; i++) {
        const b = dynamicBodies[i];
        if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0 || b.singularityForm !== 'none') continue;
        const dAlong = _fleetVecA.copy(b.pos).sub(playerPos).dot(_playerForward);
        if (dAlong > 1.5 && dAlong < 155) {
          candidates.push({ id: b.id, pos: b.pos });
        }
      }
      const missileCount = isFortress ? 24 : 16;
      for (let m = 0; m < missileCount; m++) {
        const item = homingMissilePool.find((hm) => !hm.active) ?? homingMissilePool[m];
        const sideSign = m % 2 === 0 ? -1 : 1;
        const bayTier = Math.floor(m / 2);
        const rackRow = Math.floor(bayTier / 4);
        const rackCol = bayTier % 4;
        const sideOffset = sideSign * ((isFortress ? 1.1 : 0.18) + rackCol * (isFortress ? 0.52 : 0.08));
        const vertOffset = (isFortress ? 0.58 : 0.08) + (rackRow - 0.5) * (isFortress ? 0.62 : 0.1);
        const fwdOff = (isFortress ? 2.45 : 0.18) - rackCol * (isFortress ? 0.34 : 0.04);
        item.active = true;
        item.age = 0;
        item.maxAge = 4.1;
        item.pos
          .copy(playerPos)
          .addScaledVector(_playerVecB, sideOffset)
          .addScaledVector(_playerVecC, vertOffset)
          .addScaledVector(_playerForward, fwdOff);
        item.vel
          .copy(_playerForward)
          .multiplyScalar(28.0)
          .addScaledVector(_playerVecB, sideSign * (3.4 + rackCol * 1.85))
          .addScaledVector(_playerVecC, 2.2 + rackRow * 2.4);
        const pick = candidates.length > 0 ? candidates[m % candidates.length] : null;
        item.targetBodyId = pick ? pick.id : null;
        item.hostileFactionId = null;
        item.ownerType = 'player';
        item.ownerFleetId = null;
        item.ownerHomeBodyId = null;
        item.ownerStarSystemId = null;
        item.ownerHostStarId = null;
        item.damagePower = (isFortress ? 185 : 145) * getPlayerWeaponPowerMult();
        item.flareMat.color.setHex(m % 2 === 0 ? 0xff8c24 : 0xfacc15);
        item.mesh.position.copy(item.pos);
        item.mesh.scale.setScalar(isFortress ? 1.65 : 0.85);
        item.mesh.visible = true;
        emitCollisionBurst(item.pos, 1.0, 0.72, 0.28, 5, 2.1, 0.22);
      }
    } else if (config.pilotWeaponMode === 'ion_beam') {
      playerFireCooldown = 1.4;
      playerIonBeamTimer = 1.25;
      playerIonTickCooldown = 0;
      const beamLen = isFortress ? 220.0 : 165.0;
      const beamW = isFortress ? 2.15 : 0.76;
      ionBeamGroup.position.copy(playerPos).addScaledVector(_playerForward, isFortress ? 5.8 : 0.48);
      ionBeamGroup.quaternion.copy(_playerQuat);
      ionBeamGroup.scale.set(beamW, beamW, beamLen);
      ionBeamShaderMat.uniforms.uTime.value = performance.now() * 0.001;
      ionBeamShaderMat.uniforms.uOpacity.value = 0.85;
      ionBeamOuterShaderMat.uniforms.uTime.value = performance.now() * 0.001;
      ionBeamOuterShaderMat.uniforms.uOpacity.value = 0.7;
      ionBeamGroup.visible = true;
      emitCollisionBurst(ionBeamGroup.position, 0.55, 0.94, 1.0, isFortress ? 24 : 14, isFortress ? 4.4 : 2.6, 0.36);
      triggerShockwave(ionBeamGroup.position, 0x38bdf8, isFortress ? 5.8 : 2.4, 0.34);
      applyIonBeamSweepDamage();
      if (ionImpactActive) {
        ionBeamImpactGroup.position.copy(ionImpactPos);
        ionBeamImpactGroup.scale.setScalar(ionImpactScale);
        ionBeamImpactGroup.visible = true;
      } else {
        ionBeamImpactGroup.visible = false;
      }
      playerIonTickCooldown = 0.11;
    } else if (config.pilotWeaponMode === 'nova_bomb') {
      playerFireCooldown = 1.45;
      const bomb = novaBombPool.find((nb) => !nb.active) ?? novaBombPool[0];
      bomb.active = true;
      bomb.age = 0;
      bomb.maxAge = 1.25;
      bomb.ownerType = 'player';
      bomb.ownerFleetId = null;
      bomb.ownerFactionId = null;
      bomb.ownerHomeBodyId = null;
      bomb.ownerStarSystemId = null;
      bomb.ownerHostStarId = null;
      bomb.blastColorHex = 0xc084fc;
      bomb.damagePower = (isFortress ? 360 : 240) * getPlayerWeaponPowerMult();
      bomb.shellMat.color.setHex(0xc084fc);
      bomb.pos.copy(playerPos).addScaledVector(_playerForward, isFortress ? 5.8 : 0.56);
      bomb.vel.copy(_playerForward).multiplyScalar(32.0);
      bomb.mesh.position.copy(bomb.pos);
      bomb.mesh.scale.setScalar(isFortress ? 1.45 : 0.58);
      bomb.mesh.visible = true;
    } else if (config.pilotWeaponMode === 'black_hole_orb') {
      playerFireCooldown = 2.4;
      const orb = miniBlackHolePool.find((o) => !o.active) ?? miniBlackHolePool[0];
      orb.active = true;
      orb.age = 0;
      orb.suctionDuration = 5.0;
      orb.collapseDuration = 0.75;
      orb.flightTime = 0.62;
      orb.baseScale = isFortress ? 1.45 : 0.96;
      orb.pullRadius = isFortress ? 34.0 : 27.0;
      orb.collapseBurstDone = false;
      orb.pos.copy(playerPos).addScaledVector(_playerForward, isFortress ? 6.4 : 0.72);
      orb.vel.copy(_playerForward).multiplyScalar(24.0);
      orb.group.position.copy(orb.pos);
      orb.group.scale.setScalar(0.08);
      orb.lensingMat.uniforms.uIntensity.value = 1.18;
      orb.diskMat.uniforms.uOpacity.value = 1.0;
      orb.diskMat.uniforms.uCollapse.value = 0.0;
      orb.photonMat.opacity = 0.92;
      orb.ringMat.opacity = 0.92;
      orb.group.visible = true;
      triggerShockwave(orb.pos, 0xffa834, orb.baseScale * 3.8, 0.45);
      emitCollisionBurst(orb.pos, 1.0, 0.76, 0.25, 22, 4.2, 0.34);
    }
  }

  function updatePlayerShipAndProjectiles(dt: number, simElapsedNow: number) {
    const isFortress = config.pilotShipClass === 'fortress';
    playerTierAnimator.update(dt, (wp) => emitCollisionBurst(wp, 0.45, 0.92, 1.0, 5, 2.2, 0.24));
    playerFireCooldown = Math.max(0, playerFireCooldown - dt);
    playerIonTickCooldown = Math.max(0, playerIonTickCooldown - dt);
    playerThrusterSparkCooldown = Math.max(0, playerThrusterSparkCooldown - dt);
    playerInvulnTimer = Math.max(0, playerInvulnTimer - dt);
    playerDamageFlashTimer = Math.max(0, playerDamageFlashTimer - dt);
    playerAutoTurretCooldown = Math.max(0, playerAutoTurretCooldown - dt);
    playerAutoPlanetCooldown = Math.max(0, playerAutoPlanetCooldown - dt);
    playerWarpCooldown = Math.max(0, playerWarpCooldown - dt);
    playerSinceLastHit += dt;

    // Continuous 10-second Plasma Laser Auto-Fire Loop
    if (!config.pilotMode || config.pilotWeaponMode !== 'plasma_cannon') {
      playerPlasmaBurstTimer = 0;
    } else if (playerPlasmaBurstTimer > 0 && dt > 0) {
      playerPlasmaBurstTimer = Math.max(0, playerPlasmaBurstTimer - dt);
      if (playerFireCooldown <= 0) {
        playerFireCooldown = isFortress ? 0.08 : 0.088;
        firePlasmaLaserVolley();
      }
    }

    // Advance Homing Missiles (Player Salvos, Fleet Missile Salvos, & Civ Defense Interceptors)
    for (let i = 0; i < MISSILE_POOL_SIZE; i++) {
      const m = homingMissilePool[i];
      if (!m.active) continue;
      m.age += dt;
      if (m.age >= m.maxAge) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }

      const isPlayerMissile = m.ownerType === 'player';
      const isFleetMissile = m.ownerType === 'fleet';
      const isHostileToPlayer = !isPlayerMissile;
      let seekPos: THREE.Vector3 | null = null;
      if ((isPlayerMissile || isFleetMissile) && m.targetBodyId) {
        const tb = dynamicBodyMap.get(m.targetBodyId);
        if (tb && tb.group.visible && !tb.permanentlyAbsorbed && tb.absorbedTimer <= 0) seekPos = tb.pos;
      }
      if (!seekPos) {
        let bestSq = 75 * 75;
        if (isHostileToPlayer && config.pilotMode && playerInvulnTimer <= 0) {
          const dPSq = _playerVecA.copy(playerPos).sub(m.pos).lengthSq();
          if (dPSq < bestSq) {
            bestSq = dPSq;
            seekPos = playerPos;
          }
        }
        for (let f = 0; f < activeFleets.length; f++) {
          const fl = activeFleets[f];
          if (
            isHostileToPlayer &&
            areFactionsAllied(
              m.hostileFactionId,
              fl.factionId,
              m.ownerHomeBodyId,
              fl.homeBodyId,
              m.ownerStarSystemId,
              fl.homeStarSystemId,
              m.ownerHostStarId,
              fl.homeHostStarId,
            )
          ) {
            continue;
          }
          for (let s = 0; s < fl.ships.length; s++) {
            const dSq = _playerVecA.copy(fl.ships[s].pos).sub(m.pos).lengthSq();
            if (dSq < bestSq) {
              bestSq = dSq;
              seekPos = fl.ships[s].pos;
            }
          }
        }
      }
      if (seekPos && (!isPlayerMissile || m.age > 0.14)) {
        const isCivDefense = m.ownerType === 'civ_defense';
        const seekSpeed = isPlayerMissile ? 34.0 : isCivDefense ? 22.5 : 17.5;
        const turnRate = isPlayerMissile ? 6.5 : isCivDefense ? 5.2 : 3.0;
        const maxTurnStep = isPlayerMissile ? 0.5 : isCivDefense ? 0.44 : 0.28;
        _playerVecA.copy(seekPos).sub(m.pos).normalize().multiplyScalar(seekSpeed);
        m.vel.lerp(_playerVecA, Math.min(dt * turnRate, maxTurnStep));
      }

      m.pos.addScaledVector(m.vel, dt);
      m.mesh.position.copy(m.pos);
      if (m.vel.lengthSq() > 0.01) {
        _playerVecA.copy(m.vel).normalize();
        _playerQuat.setFromUnitVectors(_shipForward, _playerVecA);
        m.mesh.quaternion.copy(_playerQuat);
      }

      // Pulsing thruster cone + continuous luminous missile exhaust sparks
      const mPulse = 0.85 + Math.sin(simElapsedNow * 42 + i * 1.9) * 0.25;
      m.flameMesh.scale.set(1.0, 1.0, mPulse);
      if (dt > 0) {
        _playerVecB.copy(m.vel).normalize();
        emitSpark(
          m.pos.x - _playerVecB.x * 0.12 + (Math.random() - 0.5) * 0.03,
          m.pos.y - _playerVecB.y * 0.12 + (Math.random() - 0.5) * 0.03,
          m.pos.z - _playerVecB.z * 0.12 + (Math.random() - 0.5) * 0.03,
          -_playerVecB.x * 1.8 + (Math.random() - 0.5) * 0.5,
          -_playerVecB.y * 1.8 + (Math.random() - 0.5) * 0.5,
          -_playerVecB.z * 1.8 + (Math.random() - 0.5) * 0.5,
          1.0,
          isHostileToPlayer ? 0.52 : 0.72,
          isHostileToPlayer ? 0.35 : 0.22,
          0.18,
          0.2,
        );
      }

      let detonated = false;
      if (isPlayerMissile || isFleetMissile) {
        for (let bi = dynamicBodies.length - 1; bi >= 0; bi--) {
          const b = dynamicBodies[bi];
          if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0 || b.singularityForm !== 'none') continue;
          if (
            isFleetMissile &&
            m.hostileFactionId &&
            m.ownerHomeBodyId &&
            isFriendlySystemBody(
              b,
              m.ownerHomeBodyId,
              m.ownerStarSystemId,
              m.ownerHostStarId,
              m.hostileFactionId,
            )
          ) {
            continue;
          }
          const hitR = b.radius + 0.52;
          if (_playerVecA.copy(b.pos).sub(m.pos).lengthSq() <= hitR * hitR) {
            emitCollisionBurst(m.pos, 1.0, 0.75, 0.25, 24, 3.6, 0.44);
            triggerShockwave(m.pos, 0xf59e0b, Math.max(b.radius * 2.4, 1.6), 0.44);
            if (isPlayerMissile) {
              damageBodyFromPlayer(b, 2);
            } else {
              b.collisionHits += 2;
              refreshBodyCatalogInfo(b);
              if (b.collisionHits >= b.maxHits) {
                destroyBodyFromFleetCombat(b, m.ownerHomeBodyId);
              } else {
                markCatalogDirty();
              }
            }
            detonated = true;
            break;
          }
        }
      }
      if (!detonated && isHostileToPlayer && config.pilotMode && playerInvulnTimer <= 0) {
        const playerHitR = isFortress ? 2.4 : 0.65;
        if (_playerVecA.copy(playerPos).sub(m.pos).lengthSq() <= playerHitR * playerHitR) {
          emitCollisionBurst(m.pos, 1.0, 0.45, 0.35, 18, 2.8, 0.4);
          applyDamageToPlayer(38, m.pos, 0xf43f5e);
          detonated = true;
        }
      }
      if (!detonated) {
        for (let f = activeFleets.length - 1; f >= 0; f--) {
          const fl = activeFleets[f];
          if (
            isHostileToPlayer &&
            areFactionsAllied(
              m.hostileFactionId,
              fl.factionId,
              m.ownerHomeBodyId,
              fl.homeBodyId,
              m.ownerStarSystemId,
              fl.homeStarSystemId,
              m.ownerHostStarId,
              fl.homeHostStarId,
            )
          ) {
            continue;
          }
          for (let s = fl.ships.length - 1; s >= 0; s--) {
            const sh = fl.ships[s];
            const hitR = sh.radius + 0.62;
            if (_playerVecA.copy(sh.pos).sub(m.pos).lengthSq() <= hitR * hitR) {
              sh.hp -= m.damagePower;
              if (isHostileToPlayer && m.ownerHomeBodyId) {
                sh.lastAttackerHomeBodyId = m.ownerHomeBodyId;
                sh.lastAttackerFleetId = m.ownerFleetId;
              }
              emitCollisionBurst(m.pos, 1.0, 0.78, 0.3, 22, 3.4, 0.42);
              if (sh.hp <= 0) {
                if (isPlayerMissile) {
                  recordPlayerShipKill(sh.isMothership);
                } else {
                  const attFl = m.ownerFleetId
                    ? activeFleets.find((af) => af.id === m.ownerFleetId) ?? null
                    : null;
                  awardFleetShipKill(attFl, m.ownerHomeBodyId, sh.isMothership);
                }
                destroyShipWithBurst(fl, s, fl.colorHex);
              }
              detonated = true;
              break;
            }
          }
          if (detonated) break;
        }
      }
      if (detonated) {
        m.active = false;
        m.hostileFactionId = null;
        m.ownerFleetId = null;
        m.ownerHomeBodyId = null;
        m.mesh.visible = false;
        emitStats(false);
      }
    }

    // Advance Nova Bombs (Player & Fleet)
    for (let i = 0; i < NOVA_POOL_SIZE; i++) {
      const nb = novaBombPool[i];
      if (!nb.active) continue;
      nb.age += dt;
      nb.pos.addScaledVector(nb.vel, dt);
      nb.mesh.position.copy(nb.pos);
      nb.mesh.rotation.y += dt * 4.5;
      nb.ringMeshA.rotation.x += dt * 5.2;
      nb.ringMeshA.rotation.y += dt * 3.8;
      nb.ringMeshB.rotation.y -= dt * 4.8;
      nb.ringMeshB.rotation.z += dt * 4.1;
      nb.ringMatA.color.setHex(0x67e8f9);
      nb.ringMatB.color.setHex(nb.blastColorHex);
      nb.mesh.scale.setScalar(
        (nb.ownerType === 'fleet' ? 0.85 : 1.0) * (1.0 + Math.sin(nb.age * 16.0) * 0.14),
      );
      if (dt > 0 && Math.random() < 0.78) {
        _playerVecA.copy(nb.vel).normalize();
        const isCyanTrail = Math.random() < 0.45;
        emitSpark(
          nb.pos.x + (Math.random() - 0.5) * 0.24,
          nb.pos.y + (Math.random() - 0.5) * 0.24,
          nb.pos.z + (Math.random() - 0.5) * 0.24,
          -_playerVecA.x * 3.8 + (Math.random() - 0.5) * 1.4,
          -_playerVecA.y * 3.8 + (Math.random() - 0.5) * 1.4,
          -_playerVecA.z * 3.8 + (Math.random() - 0.5) * 1.4,
          isCyanTrail ? 0.45 : 0.85,
          isCyanTrail ? 0.92 : 0.52,
          1.0,
          0.32 + Math.random() * 0.22,
          0.14 + Math.random() * 0.1,
        );
      }

      let shouldBlast = nb.age >= nb.maxAge;
      if (!shouldBlast) {
        for (let bi = 0; bi < dynamicBodies.length; bi++) {
          const b = dynamicBodies[bi];
          if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0) continue;
          if (
            nb.ownerType === 'fleet' &&
            nb.ownerFactionId &&
            nb.ownerHomeBodyId &&
            isFriendlySystemBody(
              b,
              nb.ownerHomeBodyId,
              nb.ownerStarSystemId,
              nb.ownerHostStarId,
              nb.ownerFactionId,
            )
          ) {
            continue;
          }
          const hitR = b.radius + 0.65;
          if (_playerVecA.copy(b.pos).sub(nb.pos).lengthSq() <= hitR * hitR) {
            shouldBlast = true;
            break;
          }
        }
      }
      if (!shouldBlast && nb.ownerType === 'fleet') {
        const playerNovaHitR = isFortress ? 2.6 : 0.72;
        if (config.pilotMode && playerInvulnTimer <= 0 && _playerVecA.copy(playerPos).sub(nb.pos).lengthSq() <= playerNovaHitR * playerNovaHitR) {
          shouldBlast = true;
        } else {
          for (let f = 0; f < activeFleets.length; f++) {
            const fl = activeFleets[f];
            if (
              areFactionsAllied(
                nb.ownerFactionId,
                fl.factionId,
                nb.ownerHomeBodyId,
                fl.homeBodyId,
                nb.ownerStarSystemId,
                fl.homeStarSystemId,
                nb.ownerHostStarId,
                fl.homeHostStarId,
              )
            ) {
              continue;
            }
            for (let s = 0; s < fl.ships.length; s++) {
              const hitR = fl.ships[s].radius + 0.72;
              if (_playerVecA.copy(fl.ships[s].pos).sub(nb.pos).lengthSq() <= hitR * hitR) {
                shouldBlast = true;
                break;
              }
            }
            if (shouldBlast) break;
          }
        }
      }
      if (shouldBlast) {
        detonateNovaBomb(nb);
      }
    }

    // Advance Hyper-Realistic Mini Black Hole Orbs (5s Gravitational Vortex Pull + Realistic Collapse)
    for (let i = 0; i < BLACK_HOLE_ORB_POOL_SIZE; i++) {
      const orb = miniBlackHolePool[i];
      if (!orb.active) continue;
      orb.age += dt;
      const totalLife = orb.suctionDuration + orb.collapseDuration;
      if (orb.age >= totalLife) {
        orb.active = false;
        orb.group.visible = false;
        continue;
      }

      const inCollapse = orb.age >= orb.suctionDuration;
      const collapseT = inCollapse
        ? THREE.MathUtils.clamp((orb.age - orb.suctionDuration) / orb.collapseDuration, 0, 1)
        : 0;

      // Forward cruise during initial flight, stopping smoothly near enemy clusters or after flightTime
      if (!inCollapse && dt > 0) {
        if (orb.age < orb.flightTime) {
          let nearEnemy = false;
          for (let f = 0; f < activeFleets.length && !nearEnemy; f++) {
            const fl = activeFleets[f];
            if (fl.center.distanceToSquared(orb.pos) > (fl.boundRadius + 7.5) * (fl.boundRadius + 7.5)) {
              continue;
            }
            for (let s = 0; s < fl.ships.length; s++) {
              if (fl.ships[s].pos.distanceToSquared(orb.pos) < 6.5 * 6.5) {
                nearEnemy = true;
                break;
              }
            }
          }
          if (nearEnemy) {
            orb.flightTime = orb.age;
          }
        } else {
          orb.vel.multiplyScalar(Math.exp(-7.5 * dt));
        }
        orb.pos.addScaledVector(orb.vel, dt);
      } else if (inCollapse) {
        orb.vel.multiplyScalar(Math.exp(-10.0 * dt));
        orb.pos.addScaledVector(orb.vel, dt);
      }

      orb.group.position.copy(orb.pos);

      // Scale evolution: smooth emergence (0..0.28s) -> pulsing singularity (0.28..5.0s) -> shrink implosion (5.0..5.75s)
      let curScale = orb.baseScale;
      if (orb.age < 0.28) {
        const em = orb.age / 0.28;
        curScale = orb.baseScale * (1.0 - Math.pow(1.0 - em, 3.0));
      } else if (inCollapse) {
        curScale = orb.baseScale * Math.pow(Math.max(0.0, 1.0 - collapseT), 2.15);
      } else {
        curScale = orb.baseScale * (1.0 + Math.sin(orb.age * 7.5 + i) * 0.045);
      }
      orb.group.scale.setScalar(Math.max(0.002, curScale));

      // Billboard lensing halo & spin relativistic accretion disk
      orb.lensingMesh.quaternion.copy(orb.group.quaternion).invert().multiply(camera.quaternion);
      orb.lensingMat.uniforms.uTime.value = simElapsedNow;
      orb.diskMat.uniforms.uTime.value = simElapsedNow;
      orb.diskMat.uniforms.uCollapse.value = collapseT;

      const spinRate = 3.2 + collapseT * 14.0;
      orb.diskGroup.rotation.z += dt * spinRate;
      orb.ringPoints.rotation.z += dt * (2.4 + collapseT * 8.0);

      if (inCollapse) {
        const flashBoost = collapseT < 0.22 ? 1.0 + Math.sin((collapseT / 0.22) * Math.PI) * 0.85 : 1.0 - (collapseT - 0.22) / 0.78;
        const fadeOut = Math.max(0, 1.0 - Math.pow(collapseT, 1.6));
        orb.lensingMat.uniforms.uIntensity.value = 1.18 * Math.max(0, flashBoost);
        orb.diskMat.uniforms.uOpacity.value = fadeOut;
        orb.photonMat.opacity = 0.92 * fadeOut;
        orb.ringMat.opacity = 0.92 * fadeOut;

        if (!orb.collapseBurstDone && collapseT >= 0.82) {
          orb.collapseBurstDone = true;
          emitCollisionBurst(orb.pos, 1.0, 0.84, 0.45, 28, 4.6, 0.28);
          triggerShockwave(orb.pos, 0xffd166, orb.baseScale * 3.2, 0.42);
        }
        continue;
      }

      // Active 5-second Suction Vortex: draw in all nearby enemy fleet ships, hostile missiles & asteroids
      if (dt > 0) {
        const pullR = orb.pullRadius;
        const pullRSq = pullR * pullR;
        const crushR = 1.32 * curScale;
        const powerMult = getPlayerWeaponPowerMult();
        let orbKillsStatsDirty = false;

        // Continuous inward-spiraling accretion plasma sparks
        const sparkBurstCount = 4;
        for (let sp = 0; sp < sparkBurstCount; sp++) {
          const ang = Math.random() * Math.PI * 2;
          const elev = (Math.random() - 0.5) * 0.7;
          const spawnR = (3.2 + Math.random() * (pullR * 0.48)) * (curScale / Math.max(orb.baseScale, 0.1));
          const sx = orb.pos.x + Math.cos(ang) * spawnR;
          const sy = orb.pos.y + Math.sin(elev) * spawnR * 0.42;
          const sz = orb.pos.z + Math.sin(ang) * spawnR;
          _playerVecA.set(orb.pos.x - sx, orb.pos.y - sy, orb.pos.z - sz).normalize();
          _playerVecB.crossVectors(_unitY, _playerVecA).normalize();
          const inSp = 12.0 + Math.random() * 14.0;
          const swirlSp = 8.0 + Math.random() * 6.0;
          const isWarm = sp % 2 === 0;
          emitSpark(
            sx,
            sy,
            sz,
            _playerVecA.x * inSp + _playerVecB.x * swirlSp,
            _playerVecA.y * inSp + _playerVecB.y * swirlSp,
            _playerVecA.z * inSp + _playerVecB.z * swirlSp,
            1.0,
            isWarm ? 0.68 : 0.42,
            isWarm ? 0.24 : 0.14,
            0.36 + Math.random() * 0.26,
            0.16 + Math.random() * 0.14,
          );
        }

        // Pull & crush enemy fleet ships
        for (let f = activeFleets.length - 1; f >= 0; f--) {
          const fl = activeFleets[f];
          const maxFR = fl.boundRadius + pullR + 2.0;
          if (fl.center.distanceToSquared(orb.pos) > maxFR * maxFR) continue;
          for (let s = fl.ships.length - 1; s >= 0; s--) {
            const sh = fl.ships[s];
            _playerVecA.copy(orb.pos).sub(sh.pos);
            const dSq = _playerVecA.lengthSq();
            if (dSq > pullRSq || dSq < 0.0001) continue;
            const d = Math.sqrt(dSq);
            _playerVecA.divideScalar(d);

            if (d <= crushR + sh.radius * 0.55) {
              emitCollisionBurst(sh.pos, 1.0, 0.72, 0.25, 16, 3.6, 0.28);
              recordPlayerShipKill(sh.isMothership);
              destroyShipWithBurst(fl, s, fl.colorHex);
              orbKillsStatsDirty = true;
              continue;
            }

            const prox = 1.0 - d / pullR;
            const pullStrength = 18.0 + prox * prox * 58.0;
            _playerVecB.crossVectors(_unitY, _playerVecA);
            if (_playerVecB.lengthSq() < 0.001) _playerVecB.set(1, 0, 0);
            _playerVecB.normalize();

            // Spiral vortex pull drags ship out of its momentum and inward toward the event horizon
            sh.vel.multiplyScalar(Math.max(0.25, 1.0 - dt * (1.8 + prox * 2.8)));
            sh.vel.addScaledVector(_playerVecA, pullStrength * dt * 2.1);
            sh.vel.addScaledVector(_playerVecB, pullStrength * 0.58 * dt);
            sh.pos.addScaledVector(_playerVecA, (4.5 + prox * 11.5) * dt);
            sh.mesh.position.copy(sh.pos);

            sh.hp -= (95 + prox * 155) * powerMult * dt;
            if (sh.hp <= 0) {
              recordPlayerShipKill(sh.isMothership);
              destroyShipWithBurst(fl, s, fl.colorHex);
              orbKillsStatsDirty = true;
            }
          }
        }

        // Pull & swallow hostile missiles
        for (let mi = 0; mi < MISSILE_POOL_SIZE; mi++) {
          const hm = homingMissilePool[mi];
          if (!hm.active || hm.ownerType === 'player') continue;
          _playerVecA.copy(orb.pos).sub(hm.pos);
          const dSq = _playerVecA.lengthSq();
          if (dSq > pullRSq) continue;
          const d = Math.sqrt(Math.max(dSq, 0.0001));
          if (d <= crushR + 0.75) {
            emitCollisionBurst(hm.pos, 1.0, 0.65, 0.25, 8, 2.2, 0.2);
            hm.active = false;
            hm.mesh.visible = false;
            continue;
          }
          _playerVecA.divideScalar(d);
          const prox = 1.0 - d / pullR;
          hm.vel.addScaledVector(_playerVecA, (34.0 + prox * 65.0) * dt);
        }

        // Pull & absorb nearby asteroids
        if (config.visibleBodies.asteroids) {
          let astChanged = false;
          const astPullRSq = (pullR * 0.82) * (pullR * 0.82);
          for (let ai = 0; ai < asteroidStates.length; ai++) {
            const ast = asteroidStates[ai];
            if (ast.absorbed) continue;
            _playerVecA.copy(orb.pos).sub(ast.pos);
            const dSq = _playerVecA.lengthSq();
            if (dSq > astPullRSq) continue;
            const d = Math.sqrt(Math.max(dSq, 0.0001));
            if (d <= crushR + 0.35) {
              ast.absorbed = true;
              _scaleVec.setScalar(0.0001);
              _mat4.compose(ast.pos, _quat, _scaleVec);
              astMeshes[ast.classIndex].setMatrixAt(ast.instanceIndex, _mat4);
              astChanged = true;
              continue;
            }
            _playerVecA.divideScalar(d);
            const prox = 1.0 - d / (pullR * 0.82);
            ast.vel.addScaledVector(_playerVecA, (14.0 + prox * 28.0) * dt);
            ast.pos.addScaledVector(_playerVecA, (2.4 + prox * 6.0) * dt);
          }
          if (astChanged) {
            astMeshes.forEach((im) => {
              im.instanceMatrix.needsUpdate = true;
            });
          }
        }

        if (orbKillsStatsDirty) emitStats(false);
      }
    }

    // Colossal Multi-Layer Thermal Ion Beam Update + Glare-Controlled Plasma Streams + Target Impact Corona
    if (playerIonBeamTimer > 0) {
      playerIonBeamTimer = Math.max(0, playerIonBeamTimer - dt);
      const ignT = Math.min(1.0, (1.25 - playerIonBeamTimer) / 0.09);
      const frac = Math.min(1.0, playerIonBeamTimer / 0.34);
      const env = ignT * frac;
      const flicker = 0.92 + Math.sin(simElapsedNow * 52.0) * 0.08;
      ionBeamCoreMat.opacity = env * (0.68 + 0.08 * flicker);
      ionBeamShaderMat.uniforms.uTime.value = simElapsedNow;
      ionBeamShaderMat.uniforms.uOpacity.value = env * 0.88;
      ionBeamShaderMat.uniforms.uIntensity.value = 0.96 + Math.sin(simElapsedNow * 38.0) * 0.12;
      ionBeamOuterShaderMat.uniforms.uTime.value = simElapsedNow + 0.45;
      ionBeamOuterShaderMat.uniforms.uOpacity.value = env * 0.7;
      ionBeamOuterShaderMat.uniforms.uIntensity.value = 0.9 + Math.cos(simElapsedNow * 32.0) * 0.1;
      ionHelixMat.opacity = env * 0.62;
      ionArcMat.opacity = env * 0.52;
      ionRingMat.opacity = env * 0.56;
      ionMuzzleOrbMat.opacity = env * (0.68 + Math.sin(simElapsedNow * 44.0) * 0.1);

      _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
      _playerQuat.setFromEuler(_playerEuler);
      _playerForward.set(0, 0, 1).applyQuaternion(_playerQuat).normalize();
      _playerVecB.set(1, 0, 0).applyQuaternion(_playerQuat).normalize();
      _playerVecC.set(0, 1, 0).applyQuaternion(_playerQuat).normalize();

      const beamLen = isFortress ? 220.0 : 165.0;
      ionBeamGroup.position.copy(playerPos).addScaledVector(_playerForward, isFortress ? 5.8 : 0.48);
      ionBeamGroup.quaternion.copy(_playerQuat);
      const radialPulse = ((isFortress ? 2.02 : 0.72) + Math.sin(simElapsedNow * 40.0) * 0.06) * Math.max(0.26, env);
      ionBeamGroup.scale.set(radialPulse, radialPulse, beamLen);
      ionHelixMeshA.rotation.z += dt * 16.0;
      ionHelixMeshB.rotation.z -= dt * 13.0;
      ionHelixMeshC.rotation.z += dt * 21.0;
      ionMuzzleMesh.rotation.z += dt * 11.0;
      ionMuzzleOuterMesh.rotation.z -= dt * 8.5;
      const muzzleS = (isFortress ? 0.96 : 0.7) + Math.sin(simElapsedNow * 34.0) * 0.12;
      ionMuzzleMesh.scale.set(muzzleS, muzzleS, 1.0);
      ionMuzzleOuterMesh.scale.set(muzzleS * 1.08, muzzleS * 1.08, 1.0 / beamLen);
      const orbPulse = 0.86 + Math.sin(simElapsedNow * 46.0) * 0.16;
      ionMuzzleOrbMesh.scale.set(orbPulse, orbPulse, (1.1 / beamLen) * orbPulse);
      ionMuzzleConeMesh.scale.set(muzzleS * 1.12, muzzleS * 1.12, 2.2 / beamLen);
      for (let ir = 0; ir < ionBeamRings.length; ir++) {
        const ringT = (simElapsedNow * 2.6 + ir * 0.125) % 1.0;
        ionBeamRings[ir].position.z = 0.015 + ringT * 0.86;
        const rs = (0.46 + Math.sin(ringT * Math.PI) * 0.4) * (1.0 - ringT * 0.18);
        ionBeamRings[ir].scale.set(rs, rs, 1.0 / beamLen);
      }

      if (ionImpactActive && env > 0.02) {
        ionBeamImpactGroup.visible = true;
        ionBeamImpactGroup.position.copy(ionImpactPos);
        const impPulse = ionImpactScale * (0.92 + Math.sin(simElapsedNow * 36.0) * 0.14) * Math.max(0.35, env);
        ionBeamImpactGroup.scale.setScalar(impPulse);
        ionImpactCoreMat.opacity = env * 0.68;
        ionImpactSphereMat.uniforms.uProgress.value = (simElapsedNow * 1.35) % 1.0;
        ionImpactRingMat.uniforms.uProgress.value = (simElapsedNow * 1.75) % 1.0;
        ionImpactRingMesh.rotation.z += dt * 4.8;
        ionImpactRingMeshB.rotation.z -= dt * 5.6;
        ionImpactRingMeshB.rotation.y += dt * 3.2;
      } else {
        ionBeamImpactGroup.visible = false;
      }

      if (dt > 0) {
        // Crisp fine glowing thermal + violet-arc ion particles without obscuring the lance core
        const sparkRadiusSpread = isFortress ? 0.82 : 0.36;
        for (let p = 0; p < 16; p++) {
          const distAlong = 0.8 + Math.random() * (beamLen * 0.88);
          const ang = Math.random() * Math.PI * 2;
          const radOff = 0.08 + Math.random() * sparkRadiusSpread;
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          const px =
            ionBeamGroup.position.x +
            _playerForward.x * distAlong +
            (_playerVecB.x * cx + _playerVecC.x * cy) * radOff;
          const py =
            ionBeamGroup.position.y +
            _playerForward.y * distAlong +
            (_playerVecB.y * cx + _playerVecC.y * cy) * radOff;
          const pz =
            ionBeamGroup.position.z +
            _playerForward.z * distAlong +
            (_playerVecB.z * cx + _playerVecC.z * cy) * radOff;
          const outSp = 1.2 + Math.random() * 3.4;
          const fwdSp = 8.0 + Math.random() * 14.0;
          const palettePick = p % 4;
          const cr = palettePick === 2 ? 0.88 : palettePick === 3 ? 0.68 : 0.38;
          const cg = palettePick === 2 ? 0.86 : palettePick === 3 ? 0.46 : 0.92;
          const cb = 1.0;
          emitSpark(
            px,
            py,
            pz,
            _playerForward.x * fwdSp + (_playerVecB.x * cx + _playerVecC.x * cy) * outSp,
            _playerForward.y * fwdSp + (_playerVecB.y * cx + _playerVecC.y * cy) * outSp,
            _playerForward.z * fwdSp + (_playerVecB.z * cx + _playerVecC.z * cy) * outSp,
            cr,
            cg,
            cb,
            0.24 + Math.random() * 0.28,
            (isFortress ? 0.095 : 0.065) + Math.random() * 0.075,
          );
        }
        if (playerIonTickCooldown <= 0) {
          playerIonTickCooldown = 0.11;
          applyIonBeamSweepDamage();
        }
      }

      if (playerIonBeamTimer <= 0) {
        ionBeamGroup.visible = false;
        ionBeamImpactGroup.visible = false;
        ionImpactActive = false;
      }
    }

    if (!config.pilotMode) {
      playerShipGroup.visible = false;
      for (let ei = 0; ei < playerEscorts.length; ei++) {
        playerEscorts[ei].mesh.visible = false;
      }
      return;
    }

    playerShipGroup.visible = true;
    playerCruiserGroup.visible = !isFortress;
    playerFortressGroup.visible = isFortress;

    // Passive Hull Nano-Repair when out of danger
    const curMaxHp = getPlayerMaxHp();
    if (playerSinceLastHit > 3.2 && playerHp < curMaxHp && dt > 0) {
      playerHp = Math.min(curMaxHp, playerHp + dt * (isFortress ? 36.0 : 20.0));
      playerStatsTimer += dt;
      if (playerStatsTimer >= 0.35) {
        playerStatsTimer = 0;
        emitStats(false);
      }
    }

    // Physical Key + Mouse-Drag Steering: W/S = Pitch Up/Down, A/D = Yaw Left/Right, Shift = Boost
    const yawLeft = pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft');
    const yawRight = pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight');
    const pitchDown = pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown');
    const pitchUp = pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp');
    const yawInput = (yawLeft ? 1 : 0) - (yawRight ? 1 : 0);
    const pitchInput = (pitchDown ? 1 : 0) - (pitchUp ? 1 : 0);
    const boosting = pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight');
    const thrustFwd = boosting || pressedCodes.has('KeyE');
    const thrustBack = pressedCodes.has('KeyQ');
    const thrustInput = thrustFwd ? 1 : thrustBack ? -0.65 : 0;
    const braking = pressedCodes.has('KeyX');

    const turnRate = isFortress ? 1.48 : 1.95;
    const pitchRate = isFortress ? 1.22 : 1.58;
    if (dt > 0.0001) {
      playerYawVel = THREE.MathUtils.damp(playerYawVel, yawInput * turnRate, 13.5, dt);
      playerPitchVel = THREE.MathUtils.damp(playerPitchVel, pitchInput * pitchRate, 13.5, dt);
      const dragYawStep = pilotDragYawPending * Math.min(1, dt * 22.0);
      const dragPitchStep = pilotDragPitchPending * Math.min(1, dt * 22.0);
      pilotDragYawPending -= dragYawStep;
      pilotDragPitchPending -= dragPitchStep;
      playerYaw += playerYawVel * dt + dragYawStep;
      playerPitch = THREE.MathUtils.clamp(
        playerPitch + playerPitchVel * dt + dragPitchStep,
        -Math.PI * 0.42,
        Math.PI * 0.42,
      );
      const effYawRate = playerYawVel + dragYawStep / dt;
      const bankTarget =
        THREE.MathUtils.clamp(-effYawRate / turnRate, -1.25, 1.25) * (isFortress ? 0.24 : 0.42);
      playerBank = THREE.MathUtils.damp(playerBank, bankTarget, 9.0, dt);
    }

    const rawTier = config.pilotSpeedTier ?? 2;
    const tierIdx = rawTier === 8 ? 5 : rawTier === 6 ? 4 : THREE.MathUtils.clamp(rawTier - 1, 0, 3);
    const tierCruise = [14.0, 26.0, 44.0, 72.0, 118.0, 175.0][tierIdx];
    const tierBoost = [22.0, 40.0, 68.0, 110.0, 185.0, 275.0][tierIdx];
    const tierReverse = [-8.0, -14.0, -22.0, -34.0, -52.0, -76.0][tierIdx];

    let targetSpeed = 0;
    if (!braking) {
      if (thrustInput > 0) {
        targetSpeed = boosting ? tierBoost : tierCruise;
      } else if (thrustInput < 0) {
        targetSpeed = tierReverse;
      }
    }

    playerSpeed = THREE.MathUtils.damp(playerSpeed, targetSpeed, braking ? 12.0 : 5.6, dt);
    if (thrustInput === 0 && Math.abs(playerSpeed) < 0.08) {
      playerSpeed = 0;
    }

    _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
    _playerQuat.setFromEuler(_playerEuler);
    _playerForward.set(0, 0, 1).applyQuaternion(_playerQuat).normalize();

    playerVel.copy(_playerForward).multiplyScalar(playerSpeed);
    playerPos.addScaledVector(playerVel, dt);

    // Free Spatial Hyper-Jump when pilotHyperJumpEnabled toggle is active and player boosts
    if (
      config.pilotHyperJumpEnabled &&
      boosting &&
      !braking &&
      playerSpeed >= tierBoost * 0.85 &&
      playerWarpCooldown <= 0 &&
      dt > 0
    ) {
      playerWarpCharge += dt;
      if (Math.random() < 0.85) {
        const ang = Math.random() * Math.PI * 2;
        _playerVecB.set(1, 0, 0).applyQuaternion(_playerQuat);
        _playerVecC.set(0, 1, 0).applyQuaternion(_playerQuat);
        const rOff = (isFortress ? 1.6 : 0.45) + Math.random() * (isFortress ? 1.4 : 0.42);
        _playerVecA
          .copy(playerPos)
          .addScaledVector(_playerForward, isFortress ? 6.5 : 0.72)
          .addScaledVector(_playerVecB, Math.cos(ang) * rOff)
          .addScaledVector(_playerVecC, Math.sin(ang) * rOff);
        emitSpark(
          _playerVecA.x,
          _playerVecA.y,
          _playerVecA.z,
          _playerForward.x * 16,
          _playerForward.y * 16,
          _playerForward.z * 16,
          0.45,
          0.92,
          1.0,
          0.24,
          isFortress ? 0.32 : 0.16,
        );
      }
      if (playerWarpCharge >= 0.42) {
        playerWarpCharge = 0;
        playerWarpCooldown = 2.4;
        triggerShockwave(playerPos, 0x38bdf8, isFortress ? 15.0 : 6.0, 0.65);
        const jumpDist = 92.0 + tierIdx * 13.0;
        _warpDestPos.copy(playerPos).addScaledVector(_playerForward, jumpDist);

        const pushClearOfBh = (bhPosVec: THREE.Vector3, horizonR: number) => {
          _playerVecA.copy(_warpDestPos).sub(bhPosVec);
          const d = _playerVecA.length();
          const safeR = horizonR * 2.85;
          if (d < safeR) {
            if (d < 0.01) _playerVecA.set(0, 0.35, 1);
            _warpDestPos.copy(bhPosVec).addScaledVector(_playerVecA.normalize(), safeR);
          }
        };
        pushClearOfBh(bh1Pos, HORIZON_CAPTURE_BASE * currentBhScale);
        if (isBinaryBh2CompanionEnabled(config) && !binaryMerged) {
          pushClearOfBh(bh2Pos, HORIZON_CAPTURE_BASE * currentBh2Scale);
        }
        for (let c = 0; c < customBlackHoles.length; c++) {
          const cbh = customBlackHoles[c];
          pushClearOfBh(cbh.pos, cbh.baseHorizonRadius * cbh.settings.size);
        }
        for (let c = 0; c < cinematicBlackHoles.length; c++) {
          const cBh3 = cinematicBlackHoles[c];
          if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
          pushClearOfBh(cBh3.pos, cBh3.baseHorizonRadius * cBh3.config.size);
        }

        for (let ws = 0; ws < 96; ws++) {
          const t = ws / 95;
          _playerVecA.copy(playerPos).lerp(_warpDestPos, t);
          emitSpark(
            _playerVecA.x + (Math.random() - 0.5) * 2.2,
            _playerVecA.y + (Math.random() - 0.5) * 2.2,
            _playerVecA.z + (Math.random() - 0.5) * 2.2,
            _playerForward.x * 18 + (Math.random() - 0.5) * 4,
            _playerForward.y * 18 + (Math.random() - 0.5) * 4,
            _playerForward.z * 18 + (Math.random() - 0.5) * 4,
            0.5,
            0.94,
            1.0,
            0.42,
            isFortress ? 0.42 : 0.24,
          );
        }

        const jumpDelta = _playerVecB.copy(_warpDestPos).sub(playerPos);
        playerPos.copy(_warpDestPos);
        for (let ei = 0; ei < playerEscorts.length; ei++) {
          playerEscorts[ei].pos.add(jumpDelta);
          playerEscorts[ei].mesh.position.copy(playerEscorts[ei].pos);
        }
        triggerShockwave(playerPos, 0xc084fc, isFortress ? 18.0 : 7.5, 0.72);
        emitCollisionBurst(playerPos, 0.45, 0.92, 1.0, 28, isFortress ? 5.4 : 3.2, 0.48);
        playerInvulnTimer = Math.max(playerInvulnTimer, 0.75);
      }
    } else {
      playerWarpCharge = Math.max(0, playerWarpCharge - dt * 2.5);
    }

    // Keep within expanded outer observable cosmos
    if (playerPos.lengthSq() > 1650 * 1650) {
      playerPos.multiplyScalar(1650 / playerPos.length());
    }

    // Black Hole Proximity Thermal/Tidal Damage (BH1, BH2, Custom BHs, & Evolved Singularities)
    if (dt > 0 && playerInvulnTimer <= 0) {
      const checkBhHazard = (bhPosVec: THREE.Vector3, horizonR: number) => {
        const dBh = _playerVecA.copy(playerPos).sub(bhPosVec).length();
        if (dBh < horizonR * 1.15) {
          applyDamageToPlayer(playerHp + 100, bhPosVec, 0xff9f2e, true);
          return true;
        }
        const dangerR = horizonR * 2.55;
        if (dBh < dangerR) {
          const prox = 1.0 - dBh / dangerR;
          const dps = 55.0 + prox * 155.0;
          applyDamageToPlayer(dps * dt, bhPosVec, 0xff7b29);
        }
        return false;
      };

      let fatal = checkBhHazard(bh1Pos, HORIZON_CAPTURE_BASE * currentBhScale);
      if (!fatal && isBinaryBh2CompanionEnabled(config) && !binaryMerged) {
        fatal = checkBhHazard(bh2Pos, HORIZON_CAPTURE_BASE * currentBh2Scale);
      }
      if (!fatal) {
        for (let c = 0; c < customBlackHoles.length; c++) {
          const cbh = customBlackHoles[c];
          if (checkBhHazard(cbh.pos, cbh.baseHorizonRadius * cbh.settings.size)) {
            fatal = true;
            break;
          }
        }
      }
      if (!fatal) {
        for (let c = 0; c < cinematicBlackHoles.length; c++) {
          const cBh3 = cinematicBlackHoles[c];
          if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
          if (checkBhHazard(cBh3.pos, cBh3.baseHorizonRadius * cBh3.config.size)) {
            fatal = true;
            break;
          }
        }
      }
      if (!fatal) {
        for (let i = 0; i < dynamicBodies.length; i++) {
          const sb = dynamicBodies[i];
          if (!sb.group.visible || sb.permanentlyAbsorbed || sb.singularityForm === 'none') continue;
          if (checkBhHazard(sb.pos, Math.max(sb.radius * 1.1, 0.85))) break;
        }
      }
    }

    // Point-Defense Auto-Turrets: Track & Intercept Approaching Asteroids, Enemy Fleets, or Collision-Threatening Planets
    let autoThreatPos: THREE.Vector3 | null = null;
    let autoThreatAst: AsteroidState | null = null;
    let autoThreatBody: DynamicBodySpec | null = null;
    let autoThreatFleet: SpaceFleet | null = null;
    let autoThreatShipIdx = -1;
    let bestThreatScore = Infinity;

    const astWarnRad = isFortress ? 18.0 : 6.2;
    if (config.visibleBodies.asteroids) {
      for (let ai = 0; ai < asteroidStates.length; ai++) {
        const ast = asteroidStates[ai];
        if (ast.absorbed) continue;
        _playerVecA.copy(ast.pos).sub(playerPos);
        const dSq = _playerVecA.lengthSq();
        if (dSq > astWarnRad * astWarnRad) continue;
        const d = Math.sqrt(dSq);
        _playerVecB.copy(ast.vel).sub(playerVel);
        const closing = _playerVecA.dot(_playerVecB) < 0;
        if (closing || d < (isFortress ? 12.5 : 3.8)) {
          const score = d * (closing ? 0.65 : 1.0);
          if (score < bestThreatScore) {
            bestThreatScore = score;
            autoThreatPos = ast.pos;
            autoThreatAst = ast;
            autoThreatBody = null;
            autoThreatFleet = null;
          }
        }
      }
    }

    if (isFortress) {
      const fleetWarnSq = 28.0 * 28.0;
      for (let fi = 0; fi < activeFleets.length; fi++) {
        const fl = activeFleets[fi];
        for (let si = 0; si < fl.ships.length; si++) {
          const sh = fl.ships[si];
          const dSq = _playerVecA.copy(sh.pos).sub(playerPos).lengthSq();
          if (dSq < fleetWarnSq) {
            const score = Math.sqrt(dSq) * 0.78;
            if (score < bestThreatScore) {
              bestThreatScore = score;
              autoThreatPos = sh.pos;
              autoThreatAst = null;
              autoThreatBody = null;
              autoThreatFleet = fl;
              autoThreatShipIdx = si;
            }
          }
        }
      }
    }

    const shipBodyRadius = isFortress ? 4.4 : 0.44;
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (!b.group.visible || b.permanentlyAbsorbed || b.absorbedTimer > 0) continue;
      _playerVecA.copy(b.pos).sub(playerPos);
      const d = _playerVecA.length();
      const warnR = b.radius + (isFortress ? 13.0 : 3.8);
      if (d < warnR && b.singularityForm === 'none') {
        _playerVecB.copy(b.vel).sub(playerVel);
        const closingSpeed = -_playerVecA.dot(_playerVecB) / Math.max(d, 0.01);
        if (closingSpeed > 0.35 || d < b.radius + (isFortress ? 8.2 : 2.2)) {
          const score = Math.max(0.2, d - b.radius) * 0.9;
          if (score < bestThreatScore) {
            bestThreatScore = score;
            autoThreatPos = b.pos;
            autoThreatAst = null;
            autoThreatBody = b;
            autoThreatFleet = null;
          }
        }
      }

      // Smooth planetary deflection & gentle bounce (avoids sticky surface jitter)
      const minD = b.radius + shipBodyRadius;
      if (d < minD && d > 0.0001) {
        _playerVecA.divideScalar(d);
        playerPos.copy(b.pos).addScaledVector(_playerVecA, -(minD + 0.14));
        const intoNorm = playerVel.dot(_playerVecA);
        if (intoNorm > 0) {
          playerSpeed *= 0.68;
        }
        if (playerDamageFlashTimer <= 0 && b.singularityForm === 'none') {
          applyDamageToPlayer(isFortress ? 12 : 18, b.pos, 0xfbbf24);
        }
      }
    }

    if (autoThreatPos) {
      _shipQuat.copy(_playerQuat).invert();
      _playerVecC.copy(autoThreatPos).sub(playerPos).applyQuaternion(_shipQuat);
      const localYaw = Math.atan2(_playerVecC.x, _playerVecC.z);
      if (!isFortress) {
        playerAutoTurretDorsal.rotation.y = localYaw;
        playerAutoTurretVentral.rotation.y = localYaw;
      } else {
        for (let ti = 0; ti < fortressTurrets.length; ti++) {
          fortressTurrets[ti].group.rotation.y = THREE.MathUtils.damp(
            fortressTurrets[ti].group.rotation.y,
            localYaw,
            10.0,
            dt,
          );
        }
      }

      if (playerAutoTurretCooldown <= 0) {
        playerAutoTurretCooldown = isFortress ? 0.11 : 0.18;
        if (!isFortress) {
          const mountY = _playerVecC.y >= 0 ? 0.07 : -0.075;
          _playerVecA.set(0, mountY, 0.08).applyQuaternion(_playerQuat).add(playerPos);
          spawnLaserBolt(_playerVecA, autoThreatPos, 0xfde047, 72.0, 0.48);
        } else {
          const turretPick = fortressTurrets[Math.floor(simElapsedNow * 18) % fortressTurrets.length];
          _playerVecA.copy(turretPick.mountLocal).multiplyScalar(1.38 * 1.24).applyQuaternion(_playerQuat).add(playerPos);
          spawnLaserBolt(_playerVecA, autoThreatPos, 0xfde047, 86.0, 1.35);
        }

        if (autoThreatAst) {
          autoThreatAst.absorbed = true;
          _scaleVec.setScalar(0.0001);
          _mat4.compose(autoThreatAst.pos, _quat, _scaleVec);
          astMeshes[autoThreatAst.classIndex].setMatrixAt(autoThreatAst.instanceIndex, _mat4);
          astMeshes[autoThreatAst.classIndex].instanceMatrix.needsUpdate = true;
          emitCollisionBurst(autoThreatAst.pos, 1.0, 0.78, 0.3, 14, 2.8, 0.36);
        } else if (autoThreatFleet && autoThreatShipIdx >= 0 && autoThreatFleet.ships[autoThreatShipIdx]) {
          const sh = autoThreatFleet.ships[autoThreatShipIdx];
          sh.hp -= 55 * getPlayerWeaponPowerMult();
          emitCollisionBurst(sh.pos, 0.7, 0.9, 1.0, 10, 2.4, 0.3);
          if (sh.hp <= 0) {
            recordPlayerShipKill(sh.isMothership);
            destroyShipWithBurst(autoThreatFleet, autoThreatShipIdx, autoThreatFleet.colorHex);
            emitStats(false);
          }
        } else if (autoThreatBody) {
          emitCollisionBurst(autoThreatPos, 0.65, 0.9, 1.0, 10, 2.4, 0.32);
          _playerVecB.copy(autoThreatBody.pos).sub(playerPos).normalize();
          autoThreatBody.vel.addScaledVector(_playerVecB, 1.65 / Math.max(Math.sqrt(autoThreatBody.mass), 0.7));
          if (playerAutoPlanetCooldown <= 0) {
            playerAutoPlanetCooldown = 0.45;
            damageBodyFromPlayer(autoThreatBody, 1);
            emitStats(false);
          }
        }
      }
    } else if (!isFortress) {
      playerAutoTurretDorsal.rotation.y = THREE.MathUtils.damp(playerAutoTurretDorsal.rotation.y, 0, 5.0, dt);
      playerAutoTurretVentral.rotation.y = THREE.MathUtils.damp(playerAutoTurretVentral.rotation.y, 0, 5.0, dt);
    } else {
      for (let ti = 0; ti < fortressTurrets.length; ti++) {
        fortressTurrets[ti].group.rotation.y = THREE.MathUtils.damp(
          fortressTurrets[ti].group.rotation.y,
          0,
          4.0,
          dt,
        );
      }
    }

    playerShipGroup.position.copy(playerPos);
    _playerBankQuat.setFromAxisAngle(_shipForward, playerBank);
    playerShipGroup.quaternion.copy(_playerQuat).multiply(_playerBankQuat);
    if (!isFortress) {
      playerReactorRingMesh.rotation.z = simElapsedNow * 4.2;
      playerReactorRingInnerMesh.rotation.z = -simElapsedNow * 6.4;
      playerRadarDishGroup.rotation.y = simElapsedNow * 2.8;
      for (let cr = 0; cr < cruiserSpinRings.length; cr++) {
        cruiserSpinRings[cr].rotation.z = simElapsedNow * (cr % 2 === 0 ? 2.6 : -2.2);
      }
    } else {
      fortressRadarGroup.rotation.y = simElapsedNow * 1.9;
      fortressProwRingOuter.rotation.z = simElapsedNow * 1.4;
      fortressProwRingInner.rotation.z = -simElapsedNow * 2.2;
      for (let sr = 0; sr < fortressShieldRings.length; sr++) {
        fortressShieldRings[sr].rotation.z = simElapsedNow * (sr === 0 ? 3.2 : -3.2);
      }
      for (let fr = 0; fr < fortressSpinRings.length; fr++) {
        fortressSpinRings[fr].rotation.z = simElapsedNow * (fr % 2 === 0 ? 1.8 : -1.5);
        fortressSpinRings[fr].rotation.x = Math.sin(simElapsedNow * 0.8 + fr) * 0.28;
      }
    }

    // Update Loyal Escort Fleet Squadron around Class 2 Fortress (Wide Perimeter + Defense + Respawn)
    const activeEscortCap = getFortressEscortCount(playerFortressLevel);
    if (isFortress && dt > 0) {
      hostileMissileIndices.length = 0;
      for (let mi = 0; mi < MISSILE_POOL_SIZE; mi++) {
        const hm = homingMissilePool[mi];
        if (hm.active && hm.ownerType !== 'player') hostileMissileIndices.push(mi);
      }
    }
    for (let ei = 0; ei < playerEscorts.length; ei++) {
      const esc = playerEscorts[ei];
      if (!isFortress || ei >= activeEscortCap) {
        esc.mesh.visible = false;
        continue;
      }
      if (!esc.alive) {
        esc.mesh.visible = false;
        if (playerSinceLastHit > 4.2 && dt > 0) {
          esc.respawnTimer -= dt;
          if (esc.respawnTimer <= 0) {
            esc.alive = true;
            esc.hp = esc.maxHp;
            esc.respawnTimer = 0;
            esc.pos.copy(esc.localOffset).applyQuaternion(playerShipGroup.quaternion).add(playerPos);
            esc.vel.copy(playerVel);
            esc.mesh.position.copy(esc.pos);
            esc.mesh.visible = true;
            emitCollisionBurst(esc.pos, 0.45, 0.92, 1.0, 12, 2.4, 0.32);
          }
        }
        continue;
      }
      if (!esc.mesh.visible) {
        esc.pos.copy(esc.localOffset).applyQuaternion(playerShipGroup.quaternion).add(playerPos);
        esc.vel.copy(playerVel);
        esc.mesh.position.copy(esc.pos);
        esc.mesh.visible = true;
      }
      esc.fireCooldown = Math.max(0, esc.fireCooldown - dt);
      _escortGoalPos.copy(esc.localOffset).applyQuaternion(playerShipGroup.quaternion).add(playerPos);
      _escortGoalPos.y += Math.sin(simElapsedNow * 1.7 + esc.phase) * 0.35;

      _escortDir.copy(_escortGoalPos).sub(esc.pos).multiplyScalar(5.2).add(playerVel);
      esc.vel.lerp(_escortDir, Math.min(1, dt * 6.5));
      esc.pos.addScaledVector(esc.vel, dt);
      esc.mesh.position.copy(esc.pos);

      if (esc.vel.lengthSq() > 1.2) {
        _escortDir.copy(esc.vel).normalize();
      } else {
        _escortDir.copy(_playerForward);
      }
      _shipQuat.setFromUnitVectors(_shipForward, _escortDir);
      esc.mesh.quaternion.slerp(_shipQuat, Math.min(1, dt * 10.0));

      if (esc.fireCooldown <= 0 && dt > 0) {
        // Intercept hostile missiles first using pre-collected active hostile missile list
        let missileIdx = -1;
        let bestMisSq = 32.0 * 32.0;
        for (let hi = 0; hi < hostileMissileIndices.length; hi++) {
          const mi = hostileMissileIndices[hi];
          const hm = homingMissilePool[mi];
          if (!hm.active) continue;
          const dSq = _playerVecA.copy(hm.pos).sub(esc.pos).lengthSq();
          if (dSq < bestMisSq) {
            bestMisSq = dSq;
            missileIdx = mi;
          }
        }
        if (missileIdx >= 0) {
          const hm = homingMissilePool[missileIdx];
          esc.fireCooldown = 0.28;
          spawnLaserBolt(esc.pos, hm.pos, 0x67e8f9, 78.0, 0.9);
          emitCollisionBurst(hm.pos, 0.45, 0.94, 1.0, 10, 2.5, 0.28);
          hm.active = false;
          hm.mesh.visible = false;
          continue;
        }

        let eTargetPos: THREE.Vector3 | null = null;
        let eFleet: SpaceFleet | null = null;
        let eShipIdx = -1;
        let bestSq = 36.0 * 36.0;
        for (let fi = 0; fi < activeFleets.length; fi++) {
          const fl = activeFleets[fi];
          if (fl.ships.length === 0) continue;
          const maxFR = fl.boundRadius + 38.0;
          if (fl.center.distanceToSquared(esc.pos) > maxFR * maxFR) continue;
          for (let si = 0; si < fl.ships.length; si++) {
            const dSq = _playerVecA.copy(fl.ships[si].pos).sub(esc.pos).lengthSq();
            if (dSq < bestSq) {
              bestSq = dSq;
              eTargetPos = fl.ships[si].pos;
              eFleet = fl;
              eShipIdx = si;
            }
          }
        }
        if (!eTargetPos && config.visibleBodies.asteroids) {
          let bestAst: AsteroidState | null = null;
          let astSq = 15.0 * 15.0;
          for (let ai = (ei + perfFrame) % 12; ai < asteroidStates.length; ai += 12) {
            const ast = asteroidStates[ai];
            if (ast.absorbed) continue;
            const dxa = ast.pos.x - esc.pos.x;
            if (Math.abs(dxa) > 15.0) continue;
            const dza = ast.pos.z - esc.pos.z;
            if (Math.abs(dza) > 15.0) continue;
            const dya = ast.pos.y - esc.pos.y;
            const dSq = dxa * dxa + dya * dya + dza * dza;
            if (dSq < astSq) {
              astSq = dSq;
              bestAst = ast;
            }
          }
          if (bestAst) {
            esc.fireCooldown = 0.45;
            spawnLaserBolt(esc.pos, bestAst.pos, 0x38bdf8, 66.0, 0.85);
            bestAst.absorbed = true;
            _scaleVec.setScalar(0.0001);
            _mat4.compose(bestAst.pos, _quat, _scaleVec);
            astMeshes[bestAst.classIndex].setMatrixAt(bestAst.instanceIndex, _mat4);
            astMeshes[bestAst.classIndex].instanceMatrix.needsUpdate = true;
            emitCollisionBurst(bestAst.pos, 0.5, 0.9, 1.0, 8, 2.4, 0.25);
          }
        } else if (eTargetPos && eFleet && eShipIdx >= 0) {
          const clampedFLv = Math.min(20, playerFortressLevel);
          esc.fireCooldown = Math.max(0.24, 0.38 - clampedFLv * 0.006);
          spawnLaserBolt(esc.pos, eTargetPos, 0x38bdf8, 76.0, 0.95);
          const sh = eFleet.ships[eShipIdx];
          if (sh) {
            sh.hp -= 44 + clampedFLv * 4;
            emitCollisionBurst(sh.pos, 0.5, 0.9, 1.0, 8, 2.2, 0.28);
            if (sh.hp <= 0) {
              recordPlayerShipKill(sh.isMothership);
              destroyShipWithBurst(eFleet, eShipIdx, eFleet.colorHex);
              emitStats(false);
            }
          }
        }
      }
    }

    // Procedural Shader Thermal Exhaust Plumes: Flowing Plasma + Traveling Mach Shock Rings + 8x Rainbow Spectrum
    const isIdleHover = Math.abs(playerSpeed) < 0.35 && thrustInput <= 0;
    const isEightX = !isIdleHover && tierIdx === 5;
    if (isIdleHover) {
      _thrusterTargetOuter.setHex(0x0284c7);
      _thrusterTargetCore.setHex(0xbae6fd);
    } else if (tierIdx === 0) {
      _thrusterTargetOuter.setHex(0xea580c);
      _thrusterTargetCore.setHex(0xfef08a);
    } else if (tierIdx === 1) {
      _thrusterTargetOuter.setHex(0x0284c7);
      _thrusterTargetCore.setHex(0xe0f2fe);
    } else if (tierIdx === 2) {
      _thrusterTargetOuter.setHex(0x9333ea);
      _thrusterTargetCore.setHex(0xf5d0fe);
    } else if (tierIdx === 3) {
      _thrusterTargetOuter.setHex(0x06b6d4);
      _thrusterTargetCore.setHex(0xfef08a);
    } else if (tierIdx === 4) {
      _thrusterTargetOuter.setHex(0x6366f1);
      _thrusterTargetCore.setHex(0xa5f3fc);
    } else {
      // 8x Rainbow cycle baseline for nozzle/particle fallback while shader draws full flowing spectrum
      _thrusterTargetOuter.setHSL((simElapsedNow * 0.42) % 1.0, 0.92, 0.6);
      _thrusterTargetCore.setHex(0xfffbeb);
    }

    _thrusterRainbowBlend = THREE.MathUtils.damp(
      _thrusterRainbowBlend,
      isEightX ? 1.0 : 0.0,
      7.0,
      dt || 0.016,
    );
    _thrusterColorOuter.lerp(_thrusterTargetOuter, Math.min(1, dt * 10.0 + 0.08));
    _thrusterColorCore.lerp(_thrusterTargetCore, Math.min(1, dt * 10.0 + 0.08));

    const speedFrac = THREE.MathUtils.clamp(Math.abs(playerSpeed) / Math.max(tierBoost, 1), 0, 1.15);
    const tierLengthBase = [0.78, 1.38, 2.08, 2.95, 3.95, 5.25][tierIdx];
    const flicker = Math.sin(simElapsedNow * 28.0) * 0.075 + Math.cos(simElapsedNow * 43.0) * 0.04;
    const plumeLength = isIdleHover
      ? 0.25 + Math.sin(simElapsedNow * 9.0) * 0.035
      : Math.max(0.3, tierLengthBase * (0.4 + speedFrac * 0.95) + flicker);
    const plumeWidth = isIdleHover
      ? 0.68
      : 0.9 + tierIdx * 0.075 + (boosting ? 0.12 : 0) + _thrusterRainbowBlend * 0.08;
    const plumeIntensity = isIdleHover
      ? 0.48
      : THREE.MathUtils.clamp(0.8 + speedFrac * 0.45 + tierIdx * 0.065, 0.58, 1.38);
    const thrustPulseVal = isIdleHover ? 0.22 : THREE.MathUtils.clamp(0.45 + speedFrac * 0.55, 0.25, 1.0);

    playerPlumeShaderMat.uniforms.uTime.value = simElapsedNow;
    playerPlumeShaderMat.uniforms.uColorOuter.value.copy(_thrusterColorOuter);
    playerPlumeShaderMat.uniforms.uColorCore.value.copy(_thrusterColorCore);
    playerPlumeShaderMat.uniforms.uTier.value = isIdleHover ? 0 : tierIdx + 1;
    playerPlumeShaderMat.uniforms.uIntensity.value = plumeIntensity;
    playerPlumeShaderMat.uniforms.uRainbowMix.value = _thrusterRainbowBlend;
    playerPlumeShaderMat.uniforms.uThrustPulse.value = thrustPulseVal;

    playerPlumeHaloMat.uniforms.uTime.value = simElapsedNow;
    playerPlumeHaloMat.uniforms.uColorOuter.value.copy(_thrusterColorOuter);
    playerPlumeHaloMat.uniforms.uTier.value = isIdleHover ? 0 : tierIdx + 1;
    playerPlumeHaloMat.uniforms.uIntensity.value = plumeIntensity;
    playerPlumeHaloMat.uniforms.uRainbowMix.value = _thrusterRainbowBlend;

    playerThrusterNozzleMat.color.copy(_thrusterColorCore);

    if (!isFortress) {
      for (let pi = 0; pi < playerEnginePlumes.length; pi++) {
        const w = playerEngineWeights[pi] ?? 0.9;
        const lenScale = Math.max(0.2, plumeLength * w);
        playerEnginePlumes[pi].scale.set(w * plumeWidth, w * plumeWidth, lenScale);
        if (playerEngineHalos[pi]) {
          playerEngineHalos[pi].scale.set(
            w * plumeWidth * (1.24 + _thrusterRainbowBlend * 0.14),
            w * plumeWidth * (1.24 + _thrusterRainbowBlend * 0.14),
            lenScale * 1.12,
          );
        }
      }
      const activeRingCount = isIdleHover ? 0 : tierIdx === 0 ? (boosting ? 2 : 0) : Math.min(4, tierIdx + 1);
      const travelRate = 1.65 + tierIdx * 0.55 + (boosting ? 0.65 : 0);
      for (let sr = 0; sr < playerShockRings.length; sr++) {
        const ring = playerShockRings[sr];
        const ringMat = playerShockRingMats[sr];
        if (sr < activeRingCount && speedFrac > 0.15) {
          const phase = ((sr / Math.max(activeRingCount, 1)) + simElapsedNow * travelRate) % 1.0;
          const fadeBell = Math.sin(phase * Math.PI);
          ring.position.set(0, 0.02, -1.34 - phase * Math.max(1.2, plumeLength * 0.96));
          const ringRad = (0.28 + phase * (0.2 + _thrusterRainbowBlend * 0.12)) * (0.92 + 0.08 * Math.sin(simElapsedNow * 18.0 - sr));
          ring.scale.setScalar(ringRad);
          ringMat.uniforms.uTime.value = simElapsedNow;
          ringMat.uniforms.uColor.value.copy(_thrusterColorOuter);
          ringMat.uniforms.uOpacity.value = fadeBell * (0.42 + speedFrac * 0.34);
          ringMat.uniforms.uRainbowMix.value = _thrusterRainbowBlend;
          ringMat.uniforms.uHueShift.value = (phase * 0.85 + sr * 0.25) % 1.0;
        } else {
          ring.scale.setScalar(0.001);
          ringMat.uniforms.uOpacity.value = 0;
        }
      }
    } else {
      for (let pi = 0; pi < fortressEnginePlumes.length; pi++) {
        const w = fortressEngineWeights[pi] ?? 1.1;
        const lenScale = Math.max(0.26, plumeLength * w * 1.12);
        fortressEnginePlumes[pi].scale.set(w * plumeWidth, w * plumeWidth, lenScale);
        if (fortressEngineHalos[pi]) {
          fortressEngineHalos[pi].scale.set(
            w * plumeWidth * (1.24 + _thrusterRainbowBlend * 0.14),
            w * plumeWidth * (1.24 + _thrusterRainbowBlend * 0.14),
            lenScale * 1.12,
          );
        }
      }
    }

    // Active Nozzle Ionized Spark Wake during flight (full prismatic rainbow wake at 8x)
    if (!isIdleHover && dt > 0 && playerThrusterSparkCooldown <= 0 && speedFrac > 0.15) {
      playerThrusterSparkCooldown = tierIdx >= 5 ? 0.013 : tierIdx >= 3 ? 0.019 : tierIdx === 2 ? 0.028 : 0.04;
      const sparkCount = tierIdx >= 5 ? 5 : tierIdx >= 3 ? 3 : tierIdx === 2 ? 2 : 1;
      const nozzleList = isFortress ? fortressEngineNozzles : playerEngineNozzles;
      for (let sp = 0; sp < sparkCount; sp++) {
        const noz = nozzleList.length > 0
          ? nozzleList[Math.floor(Math.random() * nozzleList.length)]
          : _playerVecB.set(0, 0, isFortress ? -2.8 : -1.2);
        const jitterR = isFortress ? 0.16 : 0.075;
        _playerVecA
          .set(
            noz.x + (Math.random() - 0.5) * jitterR,
            noz.y + (Math.random() - 0.5) * jitterR,
            noz.z - Math.random() * (isFortress ? 0.65 : 0.25),
          )
          .applyQuaternion(playerShipGroup.quaternion)
          .add(playerPos);

        if (_thrusterRainbowBlend > 0.25) {
          const hue = (simElapsedNow * 0.85 + sp / sparkCount + Math.random() * 0.18) % 1.0;
          _thrusterSparkColor.setHSL(hue, 0.96, 0.62);
        } else {
          _thrusterSparkColor.copy(_thrusterColorOuter);
        }
        const jetVel = 5.2 + tierIdx * 2.8 + (boosting ? 3.5 : 0);
        emitSpark(
          _playerVecA.x,
          _playerVecA.y,
          _playerVecA.z,
          -_playerForward.x * jetVel + (Math.random() - 0.5) * 1.35,
          -_playerForward.y * jetVel + (Math.random() - 0.5) * 1.35,
          -_playerForward.z * jetVel + (Math.random() - 0.5) * 1.35,
          _thrusterSparkColor.r,
          _thrusterSparkColor.g,
          _thrusterSparkColor.b,
          0.36 + tierIdx * 0.065,
          isFortress ? 0.2 + tierIdx * 0.04 : 0.09 + tierIdx * 0.016,
        );
      }
    }
  }

  const syncFreeAnglesFromCamera = () => {
    _freeEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    freeYaw = _freeEuler.y;
    freePitch = THREE.MathUtils.clamp(_freeEuler.x, -Math.PI * 0.48, Math.PI * 0.48);
  };

  const applyFreeAnglesToCamera = () => {
    _freeEuler.set(freePitch, freeYaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(_freeEuler);
  };

  const clampCameraToCosmos = () => {
    const distSq = camera.position.lengthSq();
    if (distSq > 2200 * 2200) {
      camera.position.multiplyScalar(2200 / Math.sqrt(distSq));
    }
  };

  syncFreeAnglesFromCamera();

  resetBinaryState(config);
  resetAllOrbits();

  const stopFollowing = () => {
    followBodyId = null;
    hasPrevFollowPos = false;
    controls.minDistance = 1.4;
    callbacks.onFollowChange?.(null);
  };

  const focusBodyById = (targetId: string) => {
    if (targetId.startsWith('fleet:')) {
      const fId = targetId.slice(6);
      const fleet = activeFleets.find((fl) => fl.id === fId && fl.ships.length > 0);
      if (!fleet) return;
      const lead = fleet.ships.find((sh) => sh.isMothership) ?? fleet.ships[0];
      followBodyId = targetId;
      hasPrevFollowPos = false;
      cameraTransitionActive = true;
      controls.minDistance = 1.6;
      _targetWorldPos.copy(lead.pos);
      _camGoalTarget.copy(_targetWorldPos);
      const d = Math.max(fleet.fleetScale * 22.0, 10.5);
      _camGoalPos.copy(_targetWorldPos).add(new THREE.Vector3(-d * 0.48, d * 0.36, d));
      const homeLabel = dynamicBodyMap.get(fleet.homeBodyId)?.label ?? 'Hành tinh gốc';
      callbacks.onFollowChange?.(`${fleet.factionName} · Cấp ${fleet.civLevel} (${homeLabel})`);
      return;
    }

    if (
      targetId === 'blackhole2' &&
      ((config.centralBlackHoleType ?? 'bh3') === 'bh2' ||
        (isBinaryBh2CompanionEnabled(config) && !binaryMerged))
    ) {
      followBodyId = 'blackhole2';
      hasPrevFollowPos = false;
      cameraTransitionActive = true;
      const sc = (config.centralBlackHoleType ?? 'bh3') === 'bh2' ? currentBhScale : currentBh2Scale;
      controls.minDistance = Math.max(1.8, bh2Radius * sc * 1.18);
      bh2RootGroup.getWorldPosition(_targetWorldPos);
      _camGoalTarget.copy(_targetWorldPos);
      const d = Math.max(8.5 * sc + 2.2, 10.5);
      _camGoalPos.copy(_targetWorldPos).add(new THREE.Vector3(-d * 0.42, d * 0.34, d));
      callbacks.onFollowChange?.('Hố Đen 2 · Quasar Lam-Tím');
      return;
    }

    const customBh = customBlackHoles.find((bh) => bh.id === targetId);
    if (customBh) {
      followBodyId = customBh.id;
      hasPrevFollowPos = false;
      cameraTransitionActive = true;
      controls.minDistance = Math.max(1.5, customBh.baseHorizonRadius * customBh.settings.size * 1.15);
      _targetWorldPos.copy(customBh.pos);
      _camGoalTarget.copy(_targetWorldPos);
      const d = 8.5 * customBh.settings.size + 2.2;
      _camGoalPos.copy(_targetWorldPos).add(new THREE.Vector3(-d * 0.42, d * 0.34, d));
      callbacks.onFollowChange?.(customBh.settings.label);
      return;
    }

    const cinBh3 = cinematicBlackHoles.find((b) => {
      if (b.id !== targetId) return false;
      if (b.isPrimary) return (config.centralBlackHoleType ?? 'bh3') === 'bh3' && b.config.visible;
      return b.config.visible;
    });
    if (cinBh3) {
      followBodyId = cinBh3.id;
      hasPrevFollowPos = false;
      cameraTransitionActive = true;
      const sc = cinBh3.isPrimary ? currentBhScale : cinBh3.config.size;
      controls.minDistance = Math.max(1.8, cinBh3.baseHorizonRadius * sc * 1.18);
      _targetWorldPos.copy(cinBh3.pos);
      _camGoalTarget.copy(_targetWorldPos);
      const d = Math.max(11.5 * sc + 3.0, 14.5);
      _camGoalPos.copy(_targetWorldPos).add(new THREE.Vector3(-d * 0.28, d * 0.18, d));
      callbacks.onFollowChange?.(cinBh3.label);
      return;
    }

    const body = dynamicBodies.find((b) => b.id === targetId);
    if (!body || body.permanentlyAbsorbed) return;

    followBodyId = body.id;
    hasPrevFollowPos = false;
    cameraTransitionActive = true;

    const isStarBody =
      body.isHostStar ||
      body.singularityForm !== 'none' ||
      body.evolutionStage >= 3 ||
      body.id === 'sun' ||
      body.id === 'dwarf';
    controls.minDistance = isStarBody ? Math.max(body.radius * 1.15, 0.72) : Math.max(body.radius * 1.35, 1.1);

    body.group.getWorldPosition(_targetWorldPos);
    _camGoalTarget.copy(_targetWorldPos);
    const hasSats =
      body.isHostStar && dynamicBodies.some((p) => p.group.visible && p.hostStarId === body.id);
    const effRad = hasSats ? Math.max(body.radius, 2.3) : body.radius;
    const closeDist = isStarBody
      ? Math.max(body.radius * 4.2 + 1.3, 2.8)
      : Math.max(effRad * 5.2 + 1.6, 3.2);
    _vec3B.set(-closeDist * 0.45, closeDist * 0.34, closeDist);
    _camGoalPos.copy(_targetWorldPos).add(_vec3B);

    callbacks.onFollowChange?.(body.label);
  };

  const setCameraPreset = (preset: CameraPresetId) => {
    if (
      preset === 'reference' ||
      preset === 'horizon' ||
      preset === 'topdown' ||
      preset === 'asteroids'
    ) {
      stopFollowing();
      cameraTransitionActive = true;
      if (preset === 'reference') {
        _camGoalPos.set(-1.4, 4.1, 24.5);
        _camGoalTarget.set(0, 0.15, 0);
      } else if (preset === 'horizon') {
        _camGoalPos.copy(bh1Pos).add(new THREE.Vector3(0.6, 1.5, 9.6));
        _camGoalTarget.copy(bh1Pos);
      } else if (preset === 'topdown') {
        _camGoalPos.set(0, 128.0, 24.0);
        _camGoalTarget.set(0, 0, 0);
      } else {
        _camGoalPos.set(-18.0, 30.0, 76.0);
        _camGoalTarget.set(0, 0, 0);
      }
      return;
    }

    if (preset === 'blackhole2') {
      focusBodyById('blackhole2');
      return;
    }

    if (preset === 'blackhole3') {
      focusBodyById('blackhole3');
      return;
    }

    const idMap: Record<
      'planet' | 'ringed' | 'sun' | 'dwarf' | 'magma' | 'ocean' | 'emerald' | 'ice_ringed' | 'violet_gas',
      string
    > = {
      planet: 'planet',
      ringed: 'ringed',
      sun: 'sun',
      dwarf: 'dwarf',
      magma: 'magma',
      ocean: 'ocean',
      emerald: 'emerald',
      ice_ringed: 'ice_ringed',
      violet_gas: 'violet_gas',
    };
    focusBodyById(idMap[preset]);
  };

  const onControlsStart = () => {
    cameraTransitionActive = false;
  };
  controls.addEventListener('start', onControlsStart);

  // ---------------------------------------------------------------------------
  // 14. Pointer Interaction (Inspect, Click-Spawn, & 360° Interactive Star Move)
  // ---------------------------------------------------------------------------
  let pointerDownPos = { x: 0, y: 0, button: 0 };
  let lastHoverCheck = 0;
  let draggedStar: DynamicBodySpec | null = null;
  let draggedCinematicBh: CinematicBlackHoleSpec | null = null;
  let didDragMove = false;

  const isStarSelectable = (b: DynamicBodySpec) =>
    b.isHostStar ||
    b.singularityForm !== 'none' ||
    b.evolutionStage >= 3 ||
    b.id === 'sun' ||
    b.id === 'dwarf';

  const updatePointerNdc = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
    didDragMove = false;
    draggedStar = null;
    draggedCinematicBh = null;

    if (config.fighterMode) {
      cameraTransitionActive = false;
      if (e.button === 0) {
        fighterSystem.setMouseFiring(true);
      } else if (e.button === 2) {
        fighterSystem.acquireLockOn(camera);
      }
      return;
    }

    if (config.pilotMode) {
      cameraTransitionActive = false;
      if (e.button === 0 || e.button === 2) {
        pilotDragging = true;
        pilotDragMoved = false;
        pilotDownClientX = e.clientX;
        pilotDownClientY = e.clientY;
        pilotLastClientX = e.clientX;
        pilotLastClientY = e.clientY;
      }
      return;
    }

    if (
      e.button === 0 &&
      (config.starMoveMode || config.bh3MoveMode || e.shiftKey) &&
      config.clickSpawnMode === 'off'
    ) {
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      for (const hit of hits) {
        const id = hit.object.userData.inspectId as string | undefined;
        if (!id) continue;

        if (config.bh3MoveMode || e.shiftKey) {
          const matchedBh3 = cinematicBlackHoles.find((b) => b.id === id && !b.isPrimary && b.config.visible);
          if (matchedBh3) {
            draggedCinematicBh = matchedBh3;
            controls.enabled = false;
            cameraTransitionActive = false;
            camera.getWorldDirection(_camDir);
            _dragPlane.setFromNormalAndCoplanarPoint(_camDir.negate(), matchedBh3.pos);
            callbacks.onSelectTarget(matchedBh3.id);
            renderer.domElement.style.cursor = 'grabbing';
            return;
          }
        }

        if (config.starMoveMode || e.shiftKey) {
          const matched = dynamicBodies.find((b) => b.id === id);
          if (matched && matched.group.visible && isStarSelectable(matched)) {
            draggedStar = matched;
            matched.userDragged = true;
            controls.enabled = false;
            cameraTransitionActive = false;
            camera.getWorldDirection(_camDir);
            _dragPlane.setFromNormalAndCoplanarPoint(_camDir.negate(), matched.pos);
            callbacks.onSelectTarget(matched.id);
            renderer.domElement.style.cursor = 'grabbing';
            return;
          }
        }
      }

      if (config.bh3MoveMode && followBodyId) {
        const followedBh3 = cinematicBlackHoles.find((b) => b.id === followBodyId && !b.isPrimary && b.config.visible);
        if (followedBh3) {
          draggedCinematicBh = followedBh3;
          controls.enabled = false;
          cameraTransitionActive = false;
          camera.getWorldDirection(_camDir);
          _dragPlane.setFromNormalAndCoplanarPoint(_camDir.negate(), followedBh3.pos);
          renderer.domElement.style.cursor = 'grabbing';
          return;
        }
      }

      if (config.starMoveMode && followBodyId) {
        const followedStar = dynamicBodies.find((b) => b.id === followBodyId);
        if (followedStar && followedStar.group.visible && isStarSelectable(followedStar)) {
          draggedStar = followedStar;
          followedStar.userDragged = true;
          controls.enabled = false;
          cameraTransitionActive = false;
          camera.getWorldDirection(_camDir);
          _dragPlane.setFromNormalAndCoplanarPoint(_camDir.negate(), followedStar.pos);
          renderer.domElement.style.cursor = 'grabbing';
          return;
        }
      }
    }

    if (config.freeCameraMode && config.clickSpawnMode === 'off') {
      freeDraggingMode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'look';
      freeLastClientX = e.clientX;
      freeLastClientY = e.clientY;
      cameraTransitionActive = false;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    freeDraggingMode = 'none';

    if (config.fighterMode) {
      if (e.button === 0) {
        fighterSystem.setMouseFiring(false);
      }
      return;
    }

    if (config.pilotMode) {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      const wasDragged = pilotDragMoved;
      pilotDragging = false;
      pilotDragMoved = false;
      renderer.domElement.style.cursor = 'crosshair';
      if (e.button === 0 && !wasDragged && dx * dx + dy * dy <= 36) {
        firePlayerWeapon();
      }
      return;
    }

    if (draggedCinematicBh) {
      draggedCinematicBh = null;
      controls.enabled = !config.freeCameraMode;
      renderer.domElement.style.cursor =
        config.bh3MoveMode || config.starMoveMode ? 'grab' : 'pointer';
      if (didDragMove) {
        notifyCustomCatalog();
        notifyCinematicBlackHoles();
        return;
      }
    }

    if (draggedStar) {
      draggedStar = null;
      controls.enabled = !config.freeCameraMode;
      renderer.domElement.style.cursor =
        config.starMoveMode || config.bh3MoveMode ? 'grab' : 'pointer';
      if (didDragMove) return;
    }

    if (e.button !== 0) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy > 25) return;

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(_pointerNdc, camera);

    if (config.clickSpawnMode !== 'off') {
      // Intersect orbital plane passing through controls.target; fall back to camera-depth plane
      // if ray grazes above horizon, preserving exact unconstrained user click coordinates.
      const planeAnchor = config.freeCameraMode
        ? _vec3B.copy(camera.position).addScaledVector(camera.getWorldDirection(_camDir), 28)
        : controls.target;
      _spawnPlane.setFromNormalAndCoplanarPoint(_spawnPlaneNormal, planeAnchor);
      const hitPlane = raycaster.ray.intersectPlane(_spawnPlane, _spawnHit);
      const camDepth = config.freeCameraMode ? 28 : Math.max(camera.position.distanceTo(controls.target), 26);

      if (
        !hitPlane ||
        raycaster.ray.origin.distanceTo(_spawnHit) > 1650 ||
        _spawnHit.length() > 1500
      ) {
        camera.getWorldDirection(_camDir);
        _vec3C.copy(_camDir).negate();
        _vec3A.copy(camera.position).addScaledVector(_camDir, camDepth);
        _dragPlane.setFromNormalAndCoplanarPoint(_vec3C, _vec3A);
        if (!raycaster.ray.intersectPlane(_dragPlane, _spawnHit)) {
          _spawnHit.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, camDepth);
        }
      }

      if (config.clickSpawnMode === 'planet') {
        spawnRandomPlanetAt(_spawnHit);
      } else if (config.clickSpawnMode === 'planet_asteroid_disk') {
        spawnPlanetWithAsteroidDisk(_spawnHit);
      } else if (config.clickSpawnMode === 'planet_moons') {
        spawnPlanetWithMoons(_spawnHit);
      } else if (config.clickSpawnMode === 'asteroid') {
        spawnCustomAsteroidAt(_spawnHit);
      } else if (config.clickSpawnMode === 'blackhole') {
        spawnCustomBlackHoleAt(_spawnHit, 'bh1');
      } else if (config.clickSpawnMode === 'blackhole2') {
        spawnCustomBlackHoleAt(_spawnHit, 'bh2');
      } else if (config.clickSpawnMode === 'blackhole3') {
        const cloneId = duplicateCinematicBlackHole('blackhole3');
        if (cloneId) {
          updateCinematicBlackHole(cloneId, {
            visible: true,
            interactionEnabled: true,
            posX: Number(_spawnHit.x.toFixed(1)),
            posY: Number(_spawnHit.y.toFixed(1)),
            posZ: Number(_spawnHit.z.toFixed(1)),
          });
        }
      } else if (config.clickSpawnMode === 'starsystem') {
        spawnStarSystem(_spawnHit);
      } else if (config.clickSpawnMode === 'dust_cloud') {
        spawnDustCloudRegionAt(_spawnHit);
      }
      return;
    }

    const centralTypeClick = config.centralBlackHoleType ?? 'bh3';
    const hits = raycaster.intersectObjects(clickableProxies, false);
    for (const hit of hits) {
      const id = hit.object.userData.inspectId as string | undefined;
      if (!id) continue;

      if (id === 'horizon' || id === 'disk') {
        if (centralTypeClick !== 'bh1') continue;
        callbacks.onSelectTarget(id);
        stopFollowing();
        return;
      }

      if (id === 'blackhole2') {
        const isCentral2 = centralTypeClick === 'bh2';
        if (!isCentral2 && (!isBinaryBh2CompanionEnabled(config) || binaryMerged)) continue;
        callbacks.onSelectTarget('blackhole2');
        if (isCentral2) stopFollowing();
        else if (!config.freeCameraMode) focusBodyById('blackhole2');
        return;
      }

      if (id === 'blackhole3' || id.startsWith('bh3_copy_')) {
        const cBh3 = cinematicBlackHoles.find((b) => b.id === id);
        if (!cBh3) continue;
        if (cBh3.isPrimary && (centralTypeClick !== 'bh3' || !cBh3.config.visible)) continue;
        if (!cBh3.isPrimary && !cBh3.config.visible) continue;
        callbacks.onSelectTarget(cBh3.id);
        if (cBh3.isPrimary) stopFollowing();
        else if (!config.freeCameraMode) focusBodyById(cBh3.id);
        return;
      }

      if (id.startsWith('custom_bh_')) {
        const cbh = customBlackHoles.find((bh) => bh.id === id);
        if (!cbh) continue;
        callbacks.onSelectTarget(id);
        if (!config.freeCameraMode) focusBodyById(id);
        return;
      }

      const matchedBody = dynamicBodies.find((b) => b.id === id);
      if (matchedBody) {
        if (matchedBody.key && !config.visibleBodies[matchedBody.key]) continue;
        if (matchedBody.permanentlyAbsorbed) continue;
        callbacks.onSelectTarget(id);
        if (!config.freeCameraMode) focusBodyById(id);
        return;
      }

      if (id === 'asteroids' && !config.visibleBodies.asteroids) continue;

      callbacks.onSelectTarget(id);
      return;
    }

    callbacks.onSelectTarget(null);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (config.fighterMode) {
      updatePointerNdc(e.clientX, e.clientY);
      fighterSystem.setPointerAim(_pointerNdc.x, -_pointerNdc.y);
      renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    if (draggedCinematicBh) {
      didDragMove = true;
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      if (raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        _dragDelta.copy(_dragHit).sub(draggedCinematicBh.pos);
        draggedCinematicBh.pos.copy(_dragHit);
        draggedCinematicBh.rootGroup.position.copy(_dragHit);
        draggedCinematicBh.config.posX = Number(_dragHit.x.toFixed(1));
        draggedCinematicBh.config.posY = Number(_dragHit.y.toFixed(1));
        draggedCinematicBh.config.posZ = Number(_dragHit.z.toFixed(1));
        if (draggedCinematicBh.isPrimary) {
          config.bh3 = { ...draggedCinematicBh.config };
        }
        if (followBodyId === draggedCinematicBh.id) {
          controls.target.copy(draggedCinematicBh.pos);
          camera.position.add(_dragDelta);
          _prevFollowPos.copy(draggedCinematicBh.pos);
        }
        refreshCinematicBhCatalogInfo(draggedCinematicBh);
        notifyCinematicBlackHoles();
      }
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (draggedStar) {
      didDragMove = true;
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      if (raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        _dragDelta.copy(_dragHit).sub(draggedStar.pos);
        draggedStar.pos.copy(_dragHit);
        draggedStar.group.position.copy(draggedStar.pos);
        draggedStar.vel.multiplyScalar(0.35).addScaledVector(_dragDelta, 0.8);
        seedTrailBuffer(draggedStar);

        // Move intact satellites along with the dragged star
        for (const sat of dynamicBodies) {
          if (
            sat.id !== draggedStar.id &&
            sat.group.visible &&
            sat.hostStarId === draggedStar.id &&
            !sat.systemDisrupted
          ) {
            sat.pos.add(_dragDelta);
            sat.group.position.copy(sat.pos);
            seedTrailBuffer(sat);
          }
        }
        if (followBodyId === draggedStar.id) {
          controls.target.copy(draggedStar.pos);
          camera.position.add(_dragDelta);
          _prevFollowPos.copy(draggedStar.pos);
        }
      }
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (config.freeCameraMode && freeDraggingMode !== 'none') {
      if (e.buttons === 0) {
        freeDraggingMode = 'none';
        return;
      }
      const mdx = e.clientX - freeLastClientX;
      const mdy = e.clientY - freeLastClientY;
      freeLastClientX = e.clientX;
      freeLastClientY = e.clientY;
      if (mdx !== 0 || mdy !== 0) {
        didDragMove = true;
      }
      if (freeDraggingMode === 'look') {
        freeYaw -= mdx * 0.0042;
        freePitch = THREE.MathUtils.clamp(freePitch - mdy * 0.0042, -Math.PI * 0.48, Math.PI * 0.48);
        applyFreeAnglesToCamera();
        renderer.domElement.style.cursor = 'move';
      } else {
        _freeRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        _freeUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const panScale = THREE.MathUtils.clamp(camera.position.length() * 0.0024, 0.025, 0.55);
        camera.position.addScaledVector(_freeRight, -mdx * panScale);
        camera.position.addScaledVector(_freeUp, mdy * panScale);
        clampCameraToCosmos();
        renderer.domElement.style.cursor = 'grabbing';
      }
      return;
    }

    if (config.pilotMode && pilotDragging) {
      if (e.buttons === 0) {
        pilotDragging = false;
        pilotDragMoved = false;
        renderer.domElement.style.cursor = 'crosshair';
        return;
      }
      const mdx = e.clientX - pilotLastClientX;
      const mdy = e.clientY - pilotLastClientY;
      pilotLastClientX = e.clientX;
      pilotLastClientY = e.clientY;
      const totalDx = e.clientX - pilotDownClientX;
      const totalDy = e.clientY - pilotDownClientY;
      if (totalDx * totalDx + totalDy * totalDy > 25) {
        pilotDragMoved = true;
      }
      if (pilotDragMoved) {
        pilotDragYawPending = THREE.MathUtils.clamp(
          pilotDragYawPending - mdx * 0.0042,
          -0.85,
          0.85,
        );
        pilotDragPitchPending = THREE.MathUtils.clamp(
          pilotDragPitchPending + mdy * 0.0038,
          -0.75,
          0.75,
        );
        renderer.domElement.style.cursor = 'grabbing';
      }
      return;
    }

    if (config.pilotMode || config.clickSpawnMode !== 'off') {
      renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    const now = performance.now();
    if (now - lastHoverCheck < 55) return;
    lastHoverCheck = now;

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(_pointerNdc, camera);
    const hits = raycaster.intersectObjects(clickableProxies, false);
    renderer.domElement.style.cursor =
      hits.length > 0
        ? config.starMoveMode || config.bh3MoveMode
          ? 'grab'
          : 'pointer'
        : config.freeCameraMode
          ? 'move'
          : 'grab';
  };

  const releaseStarDrag = () => {
    freeDraggingMode = 'none';
    pilotDragging = false;
    pilotDragMoved = false;
    pressedCodes.clear();
    fighterSystem.clearKeys();
    fighterSystem.clearPointerAim();
    if (!draggedStar && !draggedCinematicBh) return;
    draggedStar = null;
    draggedCinematicBh = null;
    controls.enabled = !config.freeCameraMode && !config.pilotMode && !config.fighterMode;
    renderer.domElement.style.cursor =
      config.starMoveMode || config.bh3MoveMode ? 'grab' : config.freeCameraMode ? 'move' : 'pointer';
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      releaseStarDrag();
    }
  };

  const onFreeWheel = (e: WheelEvent) => {
    if (!config.freeCameraMode) return;
    e.preventDefault();
    const flyStep = THREE.MathUtils.clamp(camera.position.length() * 0.06, 0.9, 16.0);
    const dirSign = e.deltaY < 0 ? 1 : -1;
    _freeForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camera.position.addScaledVector(_freeForward, flyStep * dirSign);
    clampCameraToCosmos();
  };

  const onFreeContextMenu = (e: MouseEvent) => {
    if (config.freeCameraMode || config.pilotMode || config.fighterMode) {
      e.preventDefault();
    }
  };

  const onGlobalPointerUp = () => {
    freeDraggingMode = 'none';
    fighterSystem.setMouseFiring(false);
    if (pilotDragging) {
      pilotDragging = false;
      pilotDragMoved = false;
      if (config.pilotMode) {
        renderer.domElement.style.cursor = 'crosshair';
      }
    }
  };

  const onPointerLeave = () => {
    if (config.fighterMode) {
      fighterSystem.clearPointerAim();
    }
  };

  const onFreeKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (config.fighterMode && e.code && e.code !== 'Unidentified' && !e.isComposing) {
      if (
        e.repeat &&
        (e.code === 'KeyG' ||
          e.code === 'KeyV' ||
          e.code === 'KeyB' ||
          e.code === 'KeyF' ||
          e.code === 'KeyR')
      ) {
        return;
      }
      if (fighterSystem.handleKeyDown(e.code)) {
        e.preventDefault();
      }
      return;
    }
    if (e.code && e.code !== 'Unidentified' && !e.isComposing) {
      pressedCodes.add(e.code);
    }
    if (!e.shiftKey) {
      pressedCodes.delete('ShiftLeft');
      pressedCodes.delete('ShiftRight');
    }
    if (
      (config.pilotMode || config.freeCameraMode) &&
      (e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight')
    ) {
      e.preventDefault();
    }
  };

  const onFreeKeyUp = (e: KeyboardEvent) => {
    if (e.code && e.code !== 'Unidentified') {
      pressedCodes.delete(e.code);
      fighterSystem.handleKeyUp(e.code);
    }
    if (!e.shiftKey) {
      pressedCodes.delete('ShiftLeft');
      pressedCodes.delete('ShiftRight');
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', releaseStarDrag);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('wheel', onFreeWheel, { passive: false });
  renderer.domElement.addEventListener('contextmenu', onFreeContextMenu);
  window.addEventListener('pointerup', onGlobalPointerUp);
  window.addEventListener('keydown', onFreeKeyDown);
  window.addEventListener('keyup', onFreeKeyUp);
  window.addEventListener('blur', releaseStarDrag);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onWebGLContextChange(true);
  };
  const onContextRestored = () => {
    callbacks.onWebGLContextChange(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  // ---------------------------------------------------------------------------
  // 15. Resize Handler
  // ---------------------------------------------------------------------------
  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setSize(w, h);
    renderer.setPixelRatio(pr);
    diskMat.uniforms.uPixelRatio.value = pr;
    bh2DiskMat.uniforms.uPixelRatio.value = pr;
    mwMat.uniforms.uPixelRatio.value = pr;
    nebMat.uniforms.uPixelRatio.value = pr;
    starMat.uniforms.uPixelRatio.value = pr;
    sparkMat.uniforms.uPixelRatio.value = pr;
    cosmicDustMat.uniforms.uPixelRatio.value = pr;
    regionDustMat.uniforms.uPixelRatio.value = pr;
    for (let i = 0; i < customBlackHoles.length; i++) {
      customBlackHoles[i].diskMat.uniforms.uPixelRatio.value = pr;
    }
    for (let i = 0; i < cinematicBlackHoles.length; i++) {
      const cBh3 = cinematicBlackHoles[i];
      cBh3.diskMat.uniforms.uPixelRatio.value = pr;
      cBh3.dustMat.uniforms.uPixelRatio.value = pr;
      cBh3.starMat.uniforms.uPixelRatio.value = pr;
    }
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (b.orbitTubeMat.uniforms.uPixelRatio) {
        b.orbitTubeMat.uniforms.uPixelRatio.value = pr;
      }
      const trailMat = b.trailLine.material as THREE.ShaderMaterial;
      if (trailMat.uniforms?.uPixelRatio) {
        trailMat.uniforms.uPixelRatio.value = pr;
      }
      const localRingMat = b.localOrbitRing.material as THREE.ShaderMaterial;
      if (localRingMat.uniforms?.uPixelRatio) {
        localRingMat.uniforms.uPixelRatio.value = pr;
      }
      if (b.evolvedPixelMats) {
        for (let m = 0; m < b.evolvedPixelMats.length; m++) {
          if (b.evolvedPixelMats[m].uniforms.uPixelRatio) {
            b.evolvedPixelMats[m].uniforms.uPixelRatio.value = pr;
          }
        }
      }
      if (b.localResources) {
        for (let m = 0; m < b.localResources.materials.length; m++) {
          const mat = b.localResources.materials[m] as THREE.ShaderMaterial;
          if (mat.uniforms?.uPixelRatio) {
            mat.uniforms.uPixelRatio.value = pr;
          }
        }
      }
    }

    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  };
  window.addEventListener('resize', onResize);

  // ---------------------------------------------------------------------------
  // 16. Physics & Animation Loop
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function applyBlackHoleAccel(pos: THREE.Vector3, vel: THREE.Vector3, subDt: number, bhStrength: number) {
    const centralType = config.centralBlackHoleType ?? 'bh3';
    const baseBhSize = getCentralBhBaseSize(config);
    const centralGravMult =
      centralType === 'bh3'
        ? config.bh3.gravityStrength * config.bh3.massRatio
        : centralType === 'bh2'
          ? config.bh2.gravityStrength * config.bh2.massRatio
          : 1.0;
    const sizeGravityFactor = Math.pow(baseBhSize, 1.35) * Math.max(0.35, centralGravMult);

    // Primary Central Black Hole (BH1 / BH2 / BH3)
    _vec3A.copy(pos).sub(bh1Pos);
    const minRSq1 = Math.max(4.2 * currentBhScale * currentBhScale, 1.2);
    const r1Sq = Math.max(_vec3A.lengthSq(), minRSq1);
    const r1 = Math.sqrt(r1Sq);
    const m1Factor = binaryMerged ? 1.0 + config.bh2.massRatio : 1.0;
    const accel1 = (MU_GRAVITY * bhStrength * sizeGravityFactor * m1Factor) / r1Sq;
    vel.addScaledVector(_vec3A, (-accel1 / r1) * subDt);

    if (bhStrength > 1.05) {
      const drag = Math.min((bhStrength - 1.05) * 0.14 * ((8.0 * currentBhScale) / Math.max(r1, 3.0)), 0.85);
      vel.multiplyScalar(1 - drag * subDt);
    } else if (bhStrength < 0.95 && r1 < 34.0) {
      // Gentle bounded expansion up to observable outer zone (never flings planets to infinity)
      const boost = (0.95 - bhStrength) * 0.045 * Math.max(0, 1 - r1 / 34.0);
      vel.multiplyScalar(1 + boost * subDt);
    }

    // Secondary Independent Quasar Black Hole BH2 gravity pull
    if (isBinaryBh2CompanionEnabled(config) && !binaryMerged) {
      _vec3A.copy(pos).sub(bh2Pos);
      const bh2ScalePow = Math.pow(currentBh2Scale, 1.35);
      const minRSq2 = Math.max(3.2 * currentBh2Scale * currentBh2Scale, 1.0);
      const r2Sq = Math.max(_vec3A.lengthSq(), minRSq2);
      const r2 = Math.sqrt(r2Sq);
      const bh2Grav = config.gravityEnabled ? config.bh2.gravityStrength : 1.0;
      const accel2 = (MU_GRAVITY * bh2Grav * bh2ScalePow * config.bh2.massRatio) / r2Sq;
      vel.addScaledVector(_vec3A, (-accel2 / r2) * subDt);
    }

    // Custom Click-Spawned Black Holes
    for (let i = 0; i < customBlackHoles.length; i++) {
      const cbh = customBlackHoles[i];
      const cs = cbh.settings;
      _vec3A.copy(pos).sub(cbh.pos);
      const cSizeF = Math.pow(cs.size, 1.35);
      const minRSqC = Math.max(3.2 * cs.size * cs.size, 1.0);
      const rCSq = Math.max(_vec3A.lengthSq(), minRSqC);
      const rC = Math.sqrt(rCSq);
      const accelC = (MU_GRAVITY * cs.gravityStrength * cSizeF * cs.massRatio) / rCSq;
      vel.addScaledVector(_vec3A, (-accelC / rC) * subDt);
    }

    // Non-primary Ultra-Realistic Black Hole 3 clones (primary central BH3 is handled via bh1Pos above)
    for (let i = 0; i < cinematicBlackHoles.length; i++) {
      const cBh3 = cinematicBlackHoles[i];
      const c3 = cBh3.config;
      if (cBh3.isPrimary || !c3.visible || !c3.interactionEnabled) continue;
      _vec3A.copy(pos).sub(cBh3.pos);
      const c3SizeF = Math.pow(c3.size, 1.35);
      const minRSq3 = Math.max(3.4 * c3.size * c3.size, 1.0);
      const r3Sq = Math.max(_vec3A.lengthSq(), minRSq3);
      const r3 = Math.sqrt(r3Sq);
      const accel3 = (MU_GRAVITY * c3.gravityStrength * c3SizeF * c3.massRatio) / r3Sq;
      vel.addScaledVector(_vec3A, (-accel3 / r3) * subDt);
    }

    // Mini Black Holes & Mini White Holes evolved from high-mass stars
    for (let i = 0; i < dynamicBodies.length; i++) {
      const sb = dynamicBodies[i];
      if (!sb.group.visible || sb.singularityForm === 'none') continue;
      _vec3A.copy(pos).sub(sb.pos);
      const rawSq = _vec3A.lengthSq();
      if (rawSq < 0.04 || rawSq > 1600) continue; // skip self & very far objects
      const tierBoost = 1.0 + sb.singularityTier * 0.42;
      const minRSqS = Math.max(sb.radius * sb.radius * 2.2, 0.45);
      const rSSq = Math.max(rawSq, minRSqS);
      const rS = Math.sqrt(rSSq);
      const accelS = (MU_GRAVITY * 0.22 * tierBoost * (sb.mass / 12)) / rSSq;
      vel.addScaledVector(_vec3A, (-accelS / rS) * subDt);
    }
  }

  function triggerBlackHoleBlastDestruction(
    origin: THREE.Vector3,
    blastRadius: number,
    powerScale: number,
  ) {
    // Multi-layered relativistic shockwave burst at collision epicenter
    triggerShockwave(origin, 0xffd166, blastRadius * 1.15, 1.35);
    triggerShockwave(origin, 0xc084fc, blastRadius * 0.78, 0.95);
    emitCollisionBurst(origin, 1.0, 0.85, 0.45, 180, 7.5 + powerScale * 2.5, 0.72);

    let destroyedOrDamaged = false;
    const lethalRadius = blastRadius * 0.56;

    for (let idx = dynamicBodies.length - 1; idx >= 0; idx--) {
      const body = dynamicBodies[idx];
      if (!body.group.visible || body.permanentlyAbsorbed || body.absorbedTimer > 0) continue;

      _vec3A.copy(body.pos).sub(origin);
      const dist = _vec3A.length();
      if (dist > blastRadius) continue;

      const falloff = 1.0 - dist / blastRadius;
      const blastDmg = dist <= lethalRadius ? body.maxHits : Math.max(1, Math.round(falloff * 3.5 * powerScale));
      body.collisionHits += blastDmg;
      body.systemDisrupted = true;
      destroyedOrDamaged = true;

      if (dist <= lethalRadius || body.collisionHits >= body.maxHits) {
        absorbedTotal += 1;
        collisionTotal += 1;
        if (body.isHostStar) {
          ejectHostSatellites(body, origin);
        }
        triggerExplosion(body.pos, Math.max(body.radius * 1.75, 1.15), {
          coreHex: 0xfff8dc,
          midHex: 0xff6b1a,
          edgeHex: 0x6b1108,
          shockHex: 0xffb347,
          debrisCount: 28,
          sparkCount: 170,
          flashPower: 140,
          duration: 1.2,
        });
        emitCosmicDustCloud(body.pos, body.vel, 1, 24, 0.38, 2.2, 0.28);
        if (followBodyId === body.id) stopFollowing();

        if (config.respawnOnAbsorb) {
          body.absorbedTimer = 2.4;
          body.group.visible = false;
          body.trailLine.visible = false;
          body.localOrbitRing.visible = false;
          body.hostStarId = null;
          refreshBodyCatalogInfo(body);
        } else {
          body.permanentlyAbsorbed = true;
          body.group.visible = false;
          body.trailLine.visible = false;
          body.localOrbitRing.visible = false;
          body.hostStarId = null;
          if (body.isCustom) {
            disposeCustomBody(body);
            dynamicBodies.splice(idx, 1);
          } else {
            refreshBodyCatalogInfo(body);
          }
        }
      } else {
        if (dist < blastRadius * 0.82) {
          body.hostStarId = null;
          body.localOrbitRing.visible = false;
        }
        if (dist > 0.05) {
          _vec3A.divideScalar(dist);
          const kick = falloff * (7.2 + powerScale * 3.8);
          body.vel.addScaledVector(_vec3A, kick);
        }
        refreshBodyCatalogInfo(body);
      }
    }

    // Blast nearby asteroids: pulverize inner ones, fling/crack outer ones
    const astBlastR = blastRadius * 1.18;
    for (let i = 0; i < asteroidTotal; i++) {
      const st = asteroidStates[i];
      if (st.absorbed) continue;
      _vec3A.copy(st.pos).sub(origin);
      const dist = _vec3A.length();
      if (dist > astBlastR) continue;

      if (dist <= astBlastR * 0.72) {
        shatterAsteroid(st, st.pos, 6.2 * powerScale, true);
      } else {
        const falloff = 1.0 - dist / astBlastR;
        if (dist > 0.05) {
          _vec3A.divideScalar(dist);
          st.vel.addScaledVector(_vec3A, falloff * (8.5 + powerScale * 4.2));
        }
        st.hits += 2;
        if (st.hits >= st.maxHits) {
          shatterAsteroid(st, st.pos, 5.2, false);
        }
      }
    }

    // Scatter regional dust clouds outward from shockwave blast
    const dustBlastR = blastRadius * 1.38;
    const dustBlastRSq = dustBlastR * dustBlastR;
    let dustTouched = false;
    for (let i = 0; i < REGION_DUST_POOL_SIZE; i++) {
      if (regionDustAge[i] >= regionDustMaxAge[i]) continue;
      const dx = regionDustPos[i * 3] - origin.x;
      const dy = regionDustPos[i * 3 + 1] - origin.y;
      const dz = regionDustPos[i * 3 + 2] - origin.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > dustBlastRSq || dSq < 0.001) continue;
      const d = Math.sqrt(dSq);
      const kick = (1.0 - d / dustBlastR) * (8.5 + powerScale * 4.5);
      regionDustVel[i * 3] += (dx / d) * kick;
      regionDustVel[i * 3 + 1] += (dy / d) * kick;
      regionDustVel[i * 3 + 2] += (dz / d) * kick;
      dustTouched = true;
    }
    if (dustTouched) {
      regionDustGeo.attributes.position.needsUpdate = true;
    }

    if (destroyedOrDamaged) {
      notifyCustomCatalog();
      emitStats();
    }
  }

  function stepBinaryBlackHoles(dt: number) {
    if (!isBinaryBh2CompanionEnabled(config) || binaryMerged) return;

    // Independent Observation Mode: Central BH stays 100% anchored at (0,0,0) with zero perturbation!
    if (!config.bh2.interactionEnabled) {
      bh1Pos.set(0, 0, 0);
      bh1Vel.set(0, 0, 0);
      bh1RootGroup.position.set(0, 0, 0);
      corePointLight.position.set(0, 0, 0);

      bh2OrbitAngle += config.bh2.orbitSpeed * dt * 0.35;
      computeIndependentBh2Position(config, bh2OrbitAngle, bh2Pos);
      bh2Vel.set(0, 0, 0);
      bh2RootGroup.position.copy(bh2Pos);
      return;
    }

    // Binary Interaction Mode: Mutual gravitational orbit / inspiral between Central BH & Quasar BH2
    const baseBhSize = getCentralBhBaseSize(config);
    const bh2VisScale = currentBh2Scale;
    const bh2EffR = bh2Radius * bh2VisScale;
    const effSizePow = Math.max(Math.pow(baseBhSize, 1.35), Math.pow(bh2VisScale, 1.35));
    const subSteps = 3;
    const subDt = dt / subSteps;
    const m1 = 1.0 + customAbsorbedScaleBonus * 0.7;
    const m2 = THREE.MathUtils.clamp(config.bh2.massRatio, 0.2, 3.0);
    const effGrav =
      (config.gravityEnabled ? Math.max(config.gravityStrength, 0.7) : 1.0) *
      Math.max(config.bh2.gravityStrength, 0.7);
    const forceInspiral =
      config.bh2.interactionMode === 'inspiral' ||
      config.binaryInspiral ||
      (config.gravityEnabled && config.gravityStrength >= 1.65);

    for (let s = 0; s < subSteps; s++) {
      _vec3A.copy(bh2Pos).sub(bh1Pos);
      const minSepBase = Math.max(baseBhSize, bh2VisScale);
      const distSq = Math.max(_vec3A.lengthSq(), 5.0 * minSepBase * minSepBase);
      const dist = Math.sqrt(distSq);

      const forceMag = (MU_GRAVITY * effSizePow * effGrav) / distSq;
      bh1Vel.addScaledVector(_vec3A, ((forceMag * m2) / dist) * subDt);
      bh2Vel.addScaledVector(_vec3A, ((-forceMag * m1) / dist) * subDt);

      if (forceInspiral) {
        const gwDrag = config.bh2.interactionMode === 'inspiral' || config.binaryInspiral ? 0.088 : 0.032;
        bh1Vel.multiplyScalar(1 - gwDrag * subDt);
        bh2Vel.multiplyScalar(1 - gwDrag * subDt);
      }

      bh1Pos.addScaledVector(bh1Vel, subDt);
      bh2Pos.addScaledVector(bh2Vel, subDt);

      // Check Merger Event — primary BH1 swallows BH2 reliably on horizon contact
      if (dist < horizonRadius * currentBhScale + bh2EffR * 1.05) {
        binaryMerged = true;
        binaryMergeFlash = 1.0;
        absorbedTotal += 1;

        bh1Vel.multiplyScalar(m1).addScaledVector(bh2Vel, m2).divideScalar(m1 + m2);
        bh1Pos.multiplyScalar(m1).addScaledVector(bh2Pos, m2).divideScalar(m1 + m2);

        bh2RootGroup.visible = false;
        bh2PointLight.intensity = 0;

        if (followBodyId === 'blackhole2') stopFollowing();

        triggerExplosion(bh1Pos, 5.4 * Math.max(baseBhSize, bh2VisScale), {
          coreHex: 0xf0fdff,
          midHex: 0x38bdf8,
          edgeHex: 0x7c3aed,
          shockHex: 0xa78bfa,
          debrisCount: 52,
          sparkCount: 360,
          flashPower: 230,
          duration: 1.85,
        });
        triggerBlackHoleBlastDestruction(
          bh1Pos,
          20.0 * Math.max(currentBhScale, bh2VisScale),
          1.45,
        );

        emitStats();
        break;
      }
    }

    bh1RootGroup.position.copy(bh1Pos);
    bh2RootGroup.position.copy(bh2Pos);
    corePointLight.position.copy(bh1Pos);
  }

  let autoSpawnTimer = 1.6;
  let perfFrame = 0;

  function pickZoneSpawnPos(ySpread: number): THREE.Vector3 {
    const band = Math.random();
    if (band < 0.25) return pickDeepSpaceSpawnPos(26, 220, ySpread * 0.4);
    if (band < 0.62) return pickDeepSpaceSpawnPos(220, 540, ySpread * 0.85);
    return pickDeepSpaceSpawnPos(540, 880, ySpread); // Outer rim & deep space
  }

  function runFreeAutoSpawn() {
    let customAlive = 0;
    for (let i = 0; i < dynamicBodies.length; i++) {
      if (dynamicBodies[i].isCustom && !dynamicBodies[i].permanentlyAbsorbed) customAlive += 1;
    }
    const roll = Math.random();

    if (customAlive >= 100 || roll < 0.22) {
      // Unconstrained drifting cosmic dust cloud region across near, mid, far & outer-rim space
      const dustPos = pickZoneSpawnPos(95);
      spawnDustCloudRegionAt(dustPos);
      return;
    }

    if (roll < 0.48) {
      // Unconstrained free star system across far & outer-rim regions (20% chance of 1-2 civilizations)
      const sysPos = pickZoneSpawnPos(80);
      spawnStarSystem(sysPos, { silentFocus: true, randomHostStage: true });
      return;
    }

    if (roll < 0.85) {
      // Unconstrained free random planet across wide cosmos (0..20 stages)
      const pPos = pickZoneSpawnPos(95);
      const stageRoll = Math.random();
      const randStage =
        stageRoll < 0.44
          ? 0
          : stageRoll < 0.78
            ? 1 + Math.floor(Math.random() * 10)
            : 11 + Math.floor(Math.random() * 10);
      const kindRoll = Math.random();
      if (kindRoll < 0.16 && randStage <= 4) {
        spawnPlanetWithAsteroidDisk(pPos, { silentFocus: true, initialStage: randStage });
      } else if (kindRoll < 0.32 && randStage <= 4) {
        spawnPlanetWithMoons(pPos, { silentFocus: true, initialStage: randStage });
      } else {
        createCustomBodyAt(pPos, {
          initialStage: randStage > 0 ? randStage : undefined,
          silentShockwave: true,
          allowClickCivRoll: true,
        });
      }
      return;
    }

    // Free drifting dense stardust + asteroid scatter
    const clusterPos = pickZoneSpawnPos(80);
    const tangentVel = new THREE.Vector3(-clusterPos.z, (Math.random() - 0.5) * 2.0, clusterPos.x)
      .normalize()
      .multiplyScalar(1.2 + Math.random() * 1.6);
    emitCosmicDustCloud(clusterPos, tangentVel, Math.floor(Math.random() * 7), 85, 3.8, 1.4, 0.32);
    spawnDustCloudRegionAt(clusterPos);
  }

  function tick() {
    if (disposed) return;

    perfFrame += 1;
    const delta = Math.min(clock.getDelta(), 0.08);
    const activeDelta = config.paused ? 0 : delta * config.speed;
    const diskRotFactor = THREE.MathUtils.clamp(config.diskRotationSpeed, 0.05, 16.0);
    const diskActiveDelta = config.paused ? 0 : delta * diskRotFactor;
    simElapsed += activeDelta;
    diskSimElapsed += diskActiveDelta;

    const bh2Cfg = config.bh2;
    const bh2TimeFactor = THREE.MathUtils.clamp(bh2Cfg.timeScale, 0.05, 6.0);
    const bh2ActiveDelta = config.paused ? 0 : delta * bh2TimeFactor;
    const bh2DiskRotFactor = THREE.MathUtils.clamp(bh2Cfg.diskRotationSpeed, 0.05, 16.0);
    const bh2DiskActiveDelta = config.paused ? 0 : delta * bh2DiskRotFactor;
    bh2SimElapsed += bh2ActiveDelta;
    bh2DiskSimElapsed += bh2DiskActiveDelta;

    // Refresh O(1) lookup map and flush throttled React catalog/stat updates (~4 Hz)
    dynamicBodyMap.clear();
    let customAliveForPace = 0;
    for (let i = 0; i < dynamicBodies.length; i++) {
      const db = dynamicBodies[i];
      dynamicBodyMap.set(db.id, db);
      if (db.isCustom && !db.permanentlyAbsorbed) customAliveForPace += 1;
    }
    if (catalogDirty) {
      catalogFlushTimer += delta;
      if (catalogFlushTimer >= 0.26) notifyCustomCatalog();
    }
    if (statsDirty) {
      statsFlushTimer += delta;
      if (statsFlushTimer >= 0.24) emitStats(true);
    }
    if (fleetsDirty) {
      fleetsFlushTimer += delta;
      if (fleetsFlushTimer >= 0.32) emitFleetsSummary(true);
    }

    if (activeDelta > 0 && config.autoSpawnEnabled) {
      autoSpawnTimer -= activeDelta;
      if (autoSpawnTimer <= 0) {
        autoSpawnTimer =
          customAliveForPace < 40
            ? 1.9 + Math.random() * 1.4
            : customAliveForPace < 75
              ? 3.0 + Math.random() * 1.8
              : 4.4 + Math.random() * 2.2;
        runFreeAutoSpawn();
      }
    }

    // Smoothly scale Black Holes independently according to user controls
    const centralType = config.centralBlackHoleType ?? 'bh3';
    const isCentralBh1 = centralType === 'bh1';
    const isCentralBh2 = centralType === 'bh2';
    const isCentralBh3 = centralType === 'bh3';
    const hasBinaryCompanion = isBinaryBh2CompanionEnabled(config) && !binaryMerged;
    const bh2Visible = isCentralBh2 || hasBinaryCompanion;

    const baseBhSize = getCentralBhBaseSize(config);
    const targetBhScale =
      baseBhSize *
      (binaryMerged ? Math.cbrt(1 + bh2Cfg.massRatio * 0.6) : 1.0) *
      (1 + Math.min(customAbsorbedScaleBonus, 0.65));
    currentBhScale = THREE.MathUtils.damp(currentBhScale, targetBhScale, 7.5, delta);
    bh1RootGroup.visible = isCentralBh1;
    bh1RootGroup.scale.setScalar(currentBhScale);
    lensFlareGroup.visible = isCentralBh1 && config.graphicsQuality === 'ultra' && !isSoftwareGl;

    const targetBh2Scale = getBh2VisualScale(config);
    currentBh2Scale = THREE.MathUtils.damp(currentBh2Scale, targetBh2Scale, 7.5, delta);
    const bh2ScaleTotal = isCentralBh2 ? currentBhScale : currentBh2Scale;
    bh2RootGroup.visible = bh2Visible;
    if (isCentralBh2) {
      bh2Pos.copy(bh1Pos);
      bh2RootGroup.position.copy(bh1Pos);
    }
    bh2RootGroup.scale.setScalar(bh2ScaleTotal);

    const rBh1Eff = horizonRadius * currentBhScale;
    const rBh2Eff = bh2Radius * bh2ScaleTotal;
    const mainGlowExt = THREE.MathUtils.clamp(config.diskGlowSize ?? 1.0, 0.5, 3.5);
    const mainLensInt = THREE.MathUtils.clamp(config.lensingIntensity, 0.2, 4.5);
    const mainLightBri = THREE.MathUtils.clamp(config.diskBrightness, 0.1, 5.5);
    const mainLightBend = THREE.MathUtils.clamp(config.lightBending ?? 1.0, 0.2, 3.5);
    const mainDiskInt = THREE.MathUtils.clamp(config.diskIntensity ?? 1.0, 0.1, 3.5);
    const mainGlowInt = THREE.MathUtils.clamp(config.glowIntensity ?? 1.0, 0.1, 3.5);
    const mainContrast = THREE.MathUtils.clamp(config.contrast ?? 1.0, 0.45, 2.2);
    const mainTempNorm = THREE.MathUtils.clamp(
      ((config.temperatureKelvin ?? 8500) - 3500) / (45000 - 3500),
      0,
      1,
    );
    corePointLight.position.copy(bh1Pos);
    corePointLight.intensity = isCentralBh1
      ? 125 * mainLightBri * THREE.MathUtils.clamp(mainDiskInt * 0.65 + mainGlowInt * 0.35, 0.25, 2.5)
      : 0;
    corePointLight.distance = 90 * currentBhScale * Math.max(1.0, mainGlowExt * 1.15);

    const bh2GlowExt = THREE.MathUtils.clamp(bh2Cfg.diskGlowSize, 0.5, 3.5);
    const bh2LensInt = THREE.MathUtils.clamp(bh2Cfg.lensingIntensity, 0.2, 4.5);
    const bh2LightBri = THREE.MathUtils.clamp(bh2Cfg.diskBrightness, 0.1, 8.0);
    const bh2LightBend = THREE.MathUtils.clamp(bh2Cfg.lightBending ?? 1.0, 0.2, 3.5);
    const bh2DiskInt = THREE.MathUtils.clamp(bh2Cfg.diskIntensity ?? 1.0, 0.1, 3.5);
    const bh2GlowInt = THREE.MathUtils.clamp(bh2Cfg.glowIntensity ?? 1.0, 0.1, 3.5);
    const bh2Contrast = THREE.MathUtils.clamp(bh2Cfg.contrast ?? 1.0, 0.45, 2.2);
    bh2PointLight.intensity = bh2Visible
      ? 110 * bh2LightBri * THREE.MathUtils.clamp(bh2DiskInt * 0.65 + bh2GlowInt * 0.35, 0.25, 2.5)
      : 0;
    bh2PointLight.distance = 96 * bh2ScaleTotal * Math.max(1.0, bh2GlowExt * 1.18);

    // Update Binary / Independent BH2 System
    const bh2StepDt = bh2Cfg.interactionEnabled ? activeDelta : bh2ActiveDelta;
    if (bh2StepDt > 0 && hasBinaryCompanion) {
      stepBinaryBlackHoles(Math.min(bh2StepDt, 0.06));
    }

    if (binaryMergeFlash > 0) {
      binaryMergeFlash = Math.max(0, binaryMergeFlash - delta * 1.4);
      flashTargetIntensity = Math.max(flashTargetIntensity, binaryMergeFlash * 185);
    }
    collisionFlashLight.intensity = THREE.MathUtils.damp(
      collisionFlashLight.intensity,
      flashTargetIntensity,
      14.0,
      delta,
    );
    flashTargetIntensity = THREE.MathUtils.damp(flashTargetIntensity, 0, 5.5, delta);

    // Update Custom Black Holes orbital kinematics & multi-BH collisions (Central BH, Companion BH2, & Custom BH pairs)
    if (activeDelta > 0 && customBlackHoles.length > 0) {
      const stepC = Math.min(activeDelta, 0.06);
      const bhPullC = config.gravityEnabled ? Math.max(config.gravityStrength, 0.75) : 1.0;
      const bh2PullC = config.gravityEnabled ? Math.max(bh2Cfg.gravityStrength, 0.65) : 1.0;
      let swallowedCustomBh = false;

      for (let i = customBlackHoles.length - 1; i >= 0; i--) {
        const cbh = customBlackHoles[i];
        if (!cbh) continue;
        _vec3A.copy(bh1Pos).sub(cbh.pos);
        const rawDSq = _vec3A.lengthSq();
        const dSq = Math.max(rawDSq, 6.0);
        const d = Math.sqrt(Math.max(rawDSq, 0.001));
        const gC =
          (MU_GRAVITY * bhPullC * Math.pow(currentBhScale, 1.25) * (1.0 + cbh.settings.massRatio * 0.25)) /
          dSq;
        cbh.vel.addScaledVector(_vec3A, (gC / Math.max(d, 0.5)) * stepC);

        // Attraction from companion BH2 if active
        if (hasBinaryCompanion) {
          _vec3B.copy(bh2Pos).sub(cbh.pos);
          const rawD2Sq = _vec3B.lengthSq();
          const d2Sq = Math.max(rawD2Sq, 5.0);
          const d2 = Math.sqrt(Math.max(rawD2Sq, 0.001));
          const gC2 =
            (MU_GRAVITY * bh2PullC * Math.pow(bh2ScaleTotal, 1.25) * bh2Cfg.massRatio) /
            d2Sq;
          cbh.vel.addScaledVector(_vec3B, (gC2 / Math.max(d2, 0.5)) * stepC);
        }

        // Pairwise attraction among custom Black Holes
        for (let k = 0; k < customBlackHoles.length; k++) {
          if (k === i) continue;
          const other = customBlackHoles[k];
          _vec3B.copy(other.pos).sub(cbh.pos);
          const rawDCSq = _vec3B.lengthSq();
          const dCSq = Math.max(rawDCSq, 5.0);
          const dC = Math.sqrt(Math.max(rawDCSq, 0.001));
          const gPair =
            (MU_GRAVITY * other.settings.gravityStrength * Math.pow(other.settings.size, 1.25) * other.settings.massRatio) /
            dCSq;
          cbh.vel.addScaledVector(_vec3B, (gPair / Math.max(dC, 0.5)) * stepC);
        }

        // Inspiral / orbital decay when binaryInspiral is enabled, gravity is strong, or BH is within inner disk
        const cEffR = cbh.baseHorizonRadius * cbh.settings.size;
        if (config.binaryInspiral || bhPullC >= 1.35 || d < 16.0 * currentBhScale) {
          const dragC = config.binaryInspiral ? 0.085 : bhPullC >= 1.35 ? 0.042 : 0.025;
          cbh.vel.multiplyScalar(1 - Math.min(dragC * stepC, 0.15));
        }

        cbh.pos.addScaledVector(cbh.vel, stepC);
        cbh.rootGroup.position.copy(cbh.pos);

        // BH1 swallows custom BH on horizon overlap
        if (d < rBh1Eff + cEffR * 0.92) {
          absorbedTotal += 1;
          customAbsorbedScaleBonus = Math.min(customAbsorbedScaleBonus + cbh.settings.size * 0.22, 0.7);
          binaryMergeFlash = Math.max(binaryMergeFlash, 0.95);

          if (hasBinaryCompanion) {
            const mC = cbh.settings.massRatio;
            bh1Vel.addScaledVector(cbh.vel, mC * 0.28);
          }

          triggerExplosion(cbh.pos, 4.6 * Math.max(currentBhScale, cbh.settings.size), {
            coreHex: 0xfff8dc,
            midHex: 0xff9f2e,
            edgeHex: 0x9333ea,
            shockHex: 0xffd166,
            debrisCount: 44,
            sparkCount: 300,
            flashPower: 205,
            duration: 1.6,
          });
          triggerBlackHoleBlastDestruction(
            cbh.pos,
            18.0 * Math.max(currentBhScale, cbh.settings.size),
            1.28,
          );

          if (followBodyId === cbh.id) stopFollowing();
          customBlackHoles.splice(i, 1);
          disposeCustomBlackHoleSpec(cbh);
          swallowedCustomBh = true;
          continue;
        }

        // Companion BH2 swallows custom BH on horizon overlap
        if (hasBinaryCompanion) {
          const dist2C = _vec3B.copy(bh2Pos).sub(cbh.pos).length();
          if (dist2C < rBh2Eff + cEffR * 0.92) {
            absorbedTotal += 1;
            binaryMergeFlash = Math.max(binaryMergeFlash, 0.92);
            triggerExplosion(cbh.pos, 4.4 * Math.max(bh2ScaleTotal, cbh.settings.size), {
              coreHex: 0xfff8dc,
              midHex: 0xff9f2e,
              edgeHex: 0x9333ea,
              shockHex: 0xffd166,
              debrisCount: 40,
              sparkCount: 280,
              flashPower: 195,
              duration: 1.5,
            });
            triggerBlackHoleBlastDestruction(
              cbh.pos,
              17.0 * Math.max(bh2ScaleTotal, cbh.settings.size),
              1.2,
            );
            if (followBodyId === cbh.id) stopFollowing();
            customBlackHoles.splice(i, 1);
            disposeCustomBlackHoleSpec(cbh);
            swallowedCustomBh = true;
            continue;
          }
        }
      }

      // Pairwise Custom Black Hole collisions (larger swallows smaller + regional shockwave blast)
      for (let i = customBlackHoles.length - 1; i >= 0; i--) {
        const a = customBlackHoles[i];
        if (!a) continue;
        const rA = a.baseHorizonRadius * a.settings.size;
        for (let j = i - 1; j >= 0; j--) {
          const b = customBlackHoles[j];
          if (!b) continue;
          const rB = b.baseHorizonRadius * b.settings.size;
          const dCC = _vec3A.copy(a.pos).sub(b.pos).length();
          if (dCC < rA + rB * 0.92) {
            const aBigger = a.settings.massRatio >= b.settings.massRatio;
            const survivor = aBigger ? a : b;
            const victim = aBigger ? b : a;
            const victimIdx = aBigger ? j : i;

            absorbedTotal += 1;
            binaryMergeFlash = Math.max(binaryMergeFlash, 0.9);
            const totalM = survivor.settings.massRatio + victim.settings.massRatio;
            survivor.vel
              .multiplyScalar(survivor.settings.massRatio)
              .addScaledVector(victim.vel, victim.settings.massRatio)
              .divideScalar(totalM);
            survivor.settings.size = Math.min(5.0, survivor.settings.size + victim.settings.size * 0.25);
            survivor.settings.massRatio = THREE.MathUtils.clamp(survivor.settings.size * 0.72, 0.25, 3.6);
            refreshCustomBhCatalogInfo(survivor);

            _contactPt.copy(survivor.pos).lerp(victim.pos, 0.5);
            triggerExplosion(_contactPt, 4.2 * Math.max(survivor.settings.size, victim.settings.size), {
              coreHex: 0xfff8dc,
              midHex: 0xc084fc,
              edgeHex: 0x4c1d95,
              shockHex: 0xffd166,
              debrisCount: 38,
              sparkCount: 260,
              flashPower: 185,
              duration: 1.45,
            });
            triggerBlackHoleBlastDestruction(
              _contactPt,
              16.5 * Math.max(survivor.settings.size, victim.settings.size),
              1.18,
            );

            if (followBodyId === victim.id) stopFollowing();
            customBlackHoles.splice(victimIdx, 1);
            disposeCustomBlackHoleSpec(victim);
            swallowedCustomBh = true;
            if (victimIdx < i) i -= 1;
            break;
          }
        }
      }

      if (swallowedCustomBh) {
        notifyCustomBlackHoles();
        notifyCustomCatalog();
        emitStats();
      }
    }

    // Update Black Hole Shader Uniforms + Organic Multi-BH Disk-to-Disk Interaction
    if (isCentralBh1) {
      diskMat.uniforms.uTime.value = diskSimElapsed;
      diskMat.uniforms.uBrightness.value = config.diskBrightness;
      diskMat.uniforms.uDiskIntensity.value = mainDiskInt;
      diskMat.uniforms.uGlowExtent.value = mainGlowExt;
      diskMat.uniforms.uGlowIntensity.value = mainGlowInt;
      diskMat.uniforms.uContrast.value = mainContrast;
      diskMat.uniforms.uTemperatureNorm.value = mainTempNorm;
      diskMat.uniforms.uDopplerStrength.value = config.dopplerBeaming ? 0.34 : 0.0;
      diskMat.uniforms.uHorizonRadius.value = rBh1Eff;

      plasmaMat.uniforms.uTime.value = diskSimElapsed;
      plasmaMat.uniforms.uBrightness.value = config.diskBrightness;
      plasmaMat.uniforms.uDiskIntensity.value = mainDiskInt;
      plasmaMat.uniforms.uGlowExtent.value = mainGlowExt;
      plasmaMat.uniforms.uGlowIntensity.value = mainGlowInt;
      plasmaMat.uniforms.uContrast.value = mainContrast;
      plasmaMat.uniforms.uTemperatureNorm.value = mainTempNorm;
      plasmaMat.uniforms.uDopplerStrength.value = config.dopplerBeaming ? 0.34 : 0.0;
      plasmaMat.uniforms.uHorizonRadius.value = rBh1Eff;

      lensingMat.uniforms.uTime.value = diskSimElapsed;
      lensingMat.uniforms.uIntensity.value = mainLensInt;
      lensingMat.uniforms.uLightBending.value = mainLightBend;
      lensingMat.uniforms.uGlowExtent.value = mainGlowExt;
      lensingMat.uniforms.uGlowIntensity.value = mainGlowInt;
      lensingMat.uniforms.uContrast.value = mainContrast;
      lensingMat.uniforms.uTemperatureNorm.value = mainTempNorm;
      lensingMat.uniforms.uSpinDir.value = 1.0;
      const bh1QuadScale = THREE.MathUtils.clamp(
        Math.max(
          1.25,
          THREE.MathUtils.lerp(1.25, mainGlowExt * 1.18, 0.65) *
            THREE.MathUtils.lerp(0.86, mainLightBend, 0.42),
        ),
        0.86,
        3.2,
      );
      lensingQuad.scale.setScalar(bh1QuadScale);
      lensingMat.uniforms.uQuadScale.value = bh1QuadScale;
      bh1RootGroup.updateMatrixWorld(true);
      lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        blackHoleGroup,
        bh1Pos,
        lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
      photonTorusMat.opacity = Math.min(0.88, 0.36 * Math.pow(mainLensInt, 0.72));
    }

    // Populate companion BH list for BH1
    const bh1CompArr = diskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
    const plasma1CompArr = plasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
    let bh1CompCount = 0;

    if (hasBinaryCompanion && bh2Cfg.interactionEnabled) {
      bh1CompArr[bh1CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
      plasma1CompArr[bh1CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
      bh1CompCount += 1;
    }

    if (bh2Visible) {
      // Sync Quasar BH2 visual toggles & shader uniforms (central or companion)
      const bh2Spin = bh2Cfg.spinDirection >= 0 ? 1.0 : -1.0;
      const bh2TempNorm = THREE.MathUtils.clamp((bh2Cfg.temperatureKelvin - 3500) / (45000 - 3500), 0, 1);
      const bh2Thick = THREE.MathUtils.clamp(bh2Cfg.diskThickness, 0.35, 3.0);
      const bh2Suction = THREE.MathUtils.clamp(bh2Cfg.suctionSpeed, 0.0, 3.0);
      const bh2Doppler = bh2Cfg.dopplerBeaming ? 0.36 : 0.0;
      const bh2InteractVal = !isCentralBh2 && bh2Cfg.interactionEnabled ? 1.0 : 0.0;

      bh2DiskPoints.visible = bh2Cfg.showDisk;
      bh2PlasmaDisk.visible = bh2Cfg.showDisk;
      bh2LensingQuad.visible = bh2Cfg.showLensing;
      bh2PhotonTorus.visible = bh2Cfg.showLensing;
      bh2JetsGroup.visible = bh2Cfg.showJets;
      bh2DustPoints.visible = bh2Cfg.showDustShroud;
      bh2SpacetimeMesh.visible = bh2Cfg.showSpacetimeWarp;

      const bh2CompArr = bh2DiskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      const bh2PlasmaCompArr = bh2PlasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      let bh2CompCount = 0;
      if (!isCentralBh2 && bh2Cfg.interactionEnabled) {
        bh2CompArr[bh2CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
        bh2PlasmaCompArr[bh2CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
        bh2CompCount += 1;
      }
      for (let i = 0; i < customBlackHoles.length && bh2CompCount < MAX_COMPANION_BHS; i++) {
        const c = customBlackHoles[i];
        const cR = c.baseHorizonRadius * c.settings.size;
        bh2CompArr[bh2CompCount].set(c.pos.x, c.pos.y, c.pos.z, cR);
        bh2PlasmaCompArr[bh2CompCount].set(c.pos.x, c.pos.y, c.pos.z, cR);
        bh2CompCount += 1;
      }
      if (isCentralBh2 || bh2Cfg.interactionEnabled) {
        for (let i = 0; i < cinematicBlackHoles.length && bh2CompCount < MAX_COMPANION_BHS; i++) {
          const cBh3 = cinematicBlackHoles[i];
          if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
          const c3R = cBh3.baseHorizonRadius * cBh3.config.size;
          bh2CompArr[bh2CompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, c3R);
          bh2PlasmaCompArr[bh2CompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, c3R);
          bh2CompCount += 1;
        }
      }

      bh2HorizonMat.uniforms.uTime.value = bh2SimElapsed;

      bh2DiskMat.uniforms.uCompanionCount.value = bh2CompCount;
      bh2DiskMat.uniforms.uTime.value = bh2DiskSimElapsed;
      bh2DiskMat.uniforms.uBrightness.value = bh2LightBri;
      bh2DiskMat.uniforms.uDiskIntensity.value = bh2DiskInt;
      bh2DiskMat.uniforms.uGlowExtent.value = bh2GlowExt;
      bh2DiskMat.uniforms.uGlowIntensity.value = bh2GlowInt;
      bh2DiskMat.uniforms.uContrast.value = bh2Contrast;
      bh2DiskMat.uniforms.uDopplerStrength.value = bh2Doppler;
      bh2DiskMat.uniforms.uHorizonRadius.value = rBh2Eff;
      bh2DiskMat.uniforms.uDiskThickness.value = bh2Thick;
      bh2DiskMat.uniforms.uSpinDir.value = bh2Spin;
      bh2DiskMat.uniforms.uSuctionSpeed.value = bh2Suction;
      bh2DiskMat.uniforms.uTemperatureNorm.value = bh2TempNorm;

      bh2PlasmaMat.uniforms.uCompanionCount.value = bh2CompCount;
      bh2PlasmaMat.uniforms.uTime.value = bh2DiskSimElapsed;
      bh2PlasmaMat.uniforms.uBrightness.value = bh2LightBri;
      bh2PlasmaMat.uniforms.uDiskIntensity.value = bh2DiskInt;
      bh2PlasmaMat.uniforms.uGlowExtent.value = bh2GlowExt;
      bh2PlasmaMat.uniforms.uGlowIntensity.value = bh2GlowInt;
      bh2PlasmaMat.uniforms.uContrast.value = bh2Contrast;
      bh2PlasmaMat.uniforms.uDopplerStrength.value = bh2Doppler;
      bh2PlasmaMat.uniforms.uHorizonRadius.value = rBh2Eff;
      bh2PlasmaMat.uniforms.uDiskThickness.value = bh2Thick;
      bh2PlasmaMat.uniforms.uSpinDir.value = bh2Spin;
      bh2PlasmaMat.uniforms.uSuctionSpeed.value = bh2Suction;
      bh2PlasmaMat.uniforms.uTemperatureNorm.value = bh2TempNorm;

      bh2LensingMat.uniforms.uTime.value = bh2DiskSimElapsed;
      bh2LensingMat.uniforms.uIntensity.value = bh2LensInt;
      bh2LensingMat.uniforms.uLightBending.value = bh2LightBend;
      bh2LensingMat.uniforms.uGlowExtent.value = bh2GlowExt;
      bh2LensingMat.uniforms.uGlowIntensity.value = bh2GlowInt;
      bh2LensingMat.uniforms.uContrast.value = bh2Contrast;
      bh2LensingMat.uniforms.uSpinDir.value = bh2Spin;
      bh2LensingMat.uniforms.uTemperatureNorm.value = bh2TempNorm;
      const bh2QuadScale = THREE.MathUtils.clamp(
        Math.max(
          1.25,
          THREE.MathUtils.lerp(1.25, bh2GlowExt * 1.18, 0.65) *
            THREE.MathUtils.lerp(0.86, bh2LightBend, 0.42),
        ),
        0.86,
        3.2,
      );
      bh2LensingQuad.scale.setScalar(bh2QuadScale);
      bh2LensingMat.uniforms.uQuadScale.value = bh2QuadScale;
      bh2RootGroup.updateMatrixWorld(true);
      bh2LensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        bh2DiskTiltGroup,
        bh2Pos,
        bh2LensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        bh2LensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
      bh2PhotonMat.opacity = Math.min(0.88, 0.38 * Math.pow(bh2LensInt, 0.72));
      bh2PhotonInnerMat.opacity = Math.min(0.95, 0.56 * Math.pow(bh2LensInt, 0.72));
      bh2LensingQuad.quaternion.copy(camera.quaternion);
      bh2PhotonTorus.quaternion.copy(camera.quaternion);

      bh2DustMat.uniforms.uTime.value = bh2DiskSimElapsed;
      bh2DustMat.uniforms.uHorizonRadius.value = rBh2Eff;
      bh2DustMat.uniforms.uGlowExtent.value = bh2GlowExt;
      bh2DustMat.uniforms.uDiskThickness.value = bh2Thick;
      bh2DustMat.uniforms.uSpinDir.value = bh2Spin;
      bh2DustMat.uniforms.uSuctionSpeed.value = bh2Suction;
      bh2DustMat.uniforms.uBrightness.value = bh2LightBri;

      bh2JetSpineMat.uniforms.uTime.value = bh2SimElapsed;
      bh2JetSpineMat.uniforms.uSpinDir.value = bh2Spin;
      bh2JetSpineMat.uniforms.uBrightness.value = bh2LightBri;
      bh2JetCoreMat.uniforms.uTime.value = bh2SimElapsed;
      bh2JetCoreMat.uniforms.uSpinDir.value = bh2Spin;
      bh2JetCoreMat.uniforms.uBrightness.value = bh2LightBri;
      bh2JetSheathMat.uniforms.uTime.value = bh2SimElapsed;
      bh2JetSheathMat.uniforms.uSpinDir.value = bh2Spin;
      bh2JetSheathMat.uniforms.uBrightness.value = bh2LightBri;
      bh2JetParticleMat.uniforms.uTime.value = bh2SimElapsed;
      bh2JetParticleMat.uniforms.uSpinDir.value = bh2Spin;
      bh2JetParticleMat.uniforms.uBrightness.value = bh2LightBri;

      bh2SpacetimeMat.uniforms.uTime.value = bh2SimElapsed;
      bh2SpacetimeMat.uniforms.uWarpStrength.value = THREE.MathUtils.clamp(bh2Cfg.spacetimeWarp, 0.0, 3.0);
      bh2SpacetimeMat.uniforms.uInteractionActive.value = bh2InteractVal;
      (bh2SpacetimeMat.uniforms.uOtherBhLocalPos.value as THREE.Vector3).set(
        isCentralBh2 ? 0 : bh1Pos.x - bh2Pos.x,
        0,
        isCentralBh2 ? 0 : -(bh1Pos.z - bh2Pos.z),
      );
    }

    for (let i = 0; i < customBlackHoles.length; i++) {
      const cbh = customBlackHoles[i];
      const cs = cbh.settings;
      const effR = cbh.baseHorizonRadius * cs.size;
      const cGlowExt = THREE.MathUtils.clamp(cs.diskGlowSize ?? 1.0, 0.5, 3.5);
      const cLensInt = THREE.MathUtils.clamp(cs.lensingIntensity, 0.2, 4.5);
      const isCbh2 = cs.style === 'bh2';
      cbh.rootGroup.scale.setScalar(cs.size);
      cbh.rootGroup.position.copy(cbh.pos);
      cbh.lensingQuad.quaternion.copy(camera.quaternion);
      const cQuadScale = isCbh2
        ? THREE.MathUtils.clamp(Math.max(1.25, THREE.MathUtils.lerp(1.25, cGlowExt * 1.18, 0.65)), 0.86, 3.2)
        : Math.max(0.86, THREE.MathUtils.lerp(1.0, cGlowExt, 0.65));
      cbh.lensingQuad.scale.setScalar(cQuadScale);
      cbh.lensingMat.uniforms.uQuadScale.value = cQuadScale;
      cbh.rootGroup.updateMatrixWorld(true);
      cbh.lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        cbh.diskTiltGroup,
        cbh.pos,
        cbh.lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        cbh.lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
      cbh.photonTorus.quaternion.copy(camera.quaternion);
      cbh.lensingMat.uniforms.uTime.value = diskSimElapsed;
      cbh.lensingMat.uniforms.uIntensity.value = cLensInt;
      cbh.lensingMat.uniforms.uGlowExtent.value = cGlowExt;
      cbh.photonTorusMat.opacity = Math.min(0.88, 0.36 * Math.pow(cLensInt, 0.72));
      cbh.diskMat.uniforms.uTime.value = diskSimElapsed;
      cbh.diskMat.uniforms.uBrightness.value = cs.diskBrightness;
      cbh.diskMat.uniforms.uGlowExtent.value = cGlowExt;
      cbh.diskMat.uniforms.uDopplerStrength.value = cs.dopplerBeaming ? (isCbh2 ? 0.36 : 0.34) : 0.0;
      cbh.diskMat.uniforms.uHorizonRadius.value = effR;
      cbh.plasmaMat.uniforms.uTime.value = diskSimElapsed;
      cbh.plasmaMat.uniforms.uBrightness.value = cs.diskBrightness;
      cbh.plasmaMat.uniforms.uGlowExtent.value = cGlowExt;
      cbh.plasmaMat.uniforms.uDopplerStrength.value = cs.dopplerBeaming ? (isCbh2 ? 0.36 : 0.34) : 0.0;
      cbh.plasmaMat.uniforms.uHorizonRadius.value = effR;

      if (isCbh2) {
        cbh.horizonMat.uniforms.uTime.value = simElapsed;
        cbh.lensingMat.uniforms.uSpinDir.value = 1.0;
        cbh.lensingMat.uniforms.uLightBending.value = 1.0;
        cbh.lensingMat.uniforms.uGlowIntensity.value = 1.15;
        cbh.lensingMat.uniforms.uContrast.value = 1.08;
        cbh.lensingMat.uniforms.uTemperatureNorm.value = 0.62;
        cbh.diskMat.uniforms.uDiskThickness.value = 1.05;
        cbh.diskMat.uniforms.uSpinDir.value = 1.0;
        cbh.diskMat.uniforms.uSuctionSpeed.value = 0.95;
        cbh.diskMat.uniforms.uTemperatureNorm.value = 0.62;
        cbh.diskMat.uniforms.uDiskIntensity.value = 1.1;
        cbh.diskMat.uniforms.uGlowIntensity.value = 1.15;
        cbh.diskMat.uniforms.uContrast.value = 1.08;
        cbh.plasmaMat.uniforms.uDiskThickness.value = 1.05;
        cbh.plasmaMat.uniforms.uSpinDir.value = 1.0;
        cbh.plasmaMat.uniforms.uSuctionSpeed.value = 0.95;
        cbh.plasmaMat.uniforms.uTemperatureNorm.value = 0.62;
        cbh.plasmaMat.uniforms.uDiskIntensity.value = 1.1;
        cbh.plasmaMat.uniforms.uGlowIntensity.value = 1.15;
        cbh.plasmaMat.uniforms.uContrast.value = 1.08;
        if (cbh.photonInnerMat) cbh.photonInnerMat.opacity = Math.min(0.95, 0.56 * Math.pow(cLensInt, 0.72));
        if (cbh.jetCoreMat) {
          cbh.jetCoreMat.uniforms.uTime.value = simElapsed;
          cbh.jetCoreMat.uniforms.uBrightness.value = cs.diskBrightness;
        }
        if (cbh.jetSpineMat) {
          cbh.jetSpineMat.uniforms.uTime.value = simElapsed;
          cbh.jetSpineMat.uniforms.uBrightness.value = cs.diskBrightness;
        }
        if (cbh.jetSheathMat) {
          cbh.jetSheathMat.uniforms.uTime.value = simElapsed;
          cbh.jetSheathMat.uniforms.uBrightness.value = cs.diskBrightness;
        }
        if (cbh.dustMat) {
          cbh.dustMat.uniforms.uTime.value = diskSimElapsed;
          cbh.dustMat.uniforms.uHorizonRadius.value = effR;
          cbh.dustMat.uniforms.uGlowExtent.value = cGlowExt;
          cbh.dustMat.uniforms.uBrightness.value = cs.diskBrightness;
        }
      }

      if (bh1CompCount < MAX_COMPANION_BHS) {
        bh1CompArr[bh1CompCount].set(cbh.pos.x, cbh.pos.y, cbh.pos.z, effR);
        plasma1CompArr[bh1CompCount].set(cbh.pos.x, cbh.pos.y, cbh.pos.z, effR);
        bh1CompCount += 1;
      }

      // Feed Central BH + companion BH2 + other custom BHs + interactive non-primary BH3 into this custom BH's disk
      const cCompArr = cbh.diskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      const pCompArr = cbh.plasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      let cCompCount = 0;
      cCompArr[cCompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      pCompArr[cCompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      cCompCount += 1;

      if (hasBinaryCompanion && cCompCount < MAX_COMPANION_BHS) {
        cCompArr[cCompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
        pCompArr[cCompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
        cCompCount += 1;
      }

      for (let k = 0; k < customBlackHoles.length && cCompCount < MAX_COMPANION_BHS; k++) {
        if (k === i) continue;
        const other = customBlackHoles[k];
        const oR = other.baseHorizonRadius * other.settings.size;
        cCompArr[cCompCount].set(other.pos.x, other.pos.y, other.pos.z, oR);
        pCompArr[cCompCount].set(other.pos.x, other.pos.y, other.pos.z, oR);
        cCompCount += 1;
      }

      for (let k = 0; k < cinematicBlackHoles.length && cCompCount < MAX_COMPANION_BHS; k++) {
        const cBh3 = cinematicBlackHoles[k];
        if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
        const o3R = cBh3.baseHorizonRadius * cBh3.config.size;
        cCompArr[cCompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, o3R);
        pCompArr[cCompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, o3R);
        cCompCount += 1;
      }

      cbh.diskMat.uniforms.uCompanionCount.value = cCompCount;
      cbh.plasmaMat.uniforms.uCompanionCount.value = cCompCount;
    }

    // Update Ultra-Realistic Black Hole 3 (Central primary or Clones)
    let anyCinematicBhInteractive = false;
    for (let i = 0; i < cinematicBlackHoles.length; i++) {
      const cBh3 = cinematicBlackHoles[i];
      const c3 = cBh3.config;
      const c3Visible = cBh3.isPrimary ? isCentralBh3 && c3.visible : c3.visible;
      cBh3.rootGroup.visible = c3Visible;
      if (!c3Visible) continue;

      if (!config.paused) {
        const c3RotFactor = THREE.MathUtils.clamp(c3.diskRotationSpeed, 0.05, 16.0);
        cBh3.simElapsed += delta * Math.min(c3RotFactor, 3.0);
        cBh3.diskSimElapsed += delta * c3RotFactor;
      }

      const c3Size = cBh3.isPrimary ? currentBhScale : THREE.MathUtils.clamp(c3.size, 0.35, 5.0);
      const c3EffR = cBh3.baseHorizonRadius * c3Size;

      if (cBh3.isPrimary) {
        cBh3.pos.copy(bh1Pos);
      }
      cBh3.rootGroup.position.copy(cBh3.pos);
      cBh3.rootGroup.scale.setScalar(c3Size);
      cBh3.backdropQuad.quaternion.copy(camera.quaternion);
      cBh3.lensingQuad.quaternion.copy(camera.quaternion);
      cBh3.lensingQuad.scale.setScalar(1.0);
      cBh3.photonTorus.quaternion.copy(camera.quaternion);

      cBh3.horizonMat.uniforms.uTime.value = cBh3.simElapsed;
      cBh3.lensingMat.uniforms.uTime.value = cBh3.diskSimElapsed;
      cBh3.plasmaMat.uniforms.uTime.value = cBh3.diskSimElapsed;
      cBh3.diskMat.uniforms.uTime.value = cBh3.diskSimElapsed;
      cBh3.dustMat.uniforms.uTime.value = cBh3.diskSimElapsed;
      cBh3.starMat.uniforms.uTime.value = cBh3.simElapsed;
      if (cBh3.jetsGroup?.visible) {
        if (cBh3.jetSheathMat) cBh3.jetSheathMat.uniforms.uTime.value = cBh3.simElapsed;
        if (cBh3.jetCoreMat) cBh3.jetCoreMat.uniforms.uTime.value = cBh3.simElapsed;
        if (cBh3.jetSpineMat) cBh3.jetSpineMat.uniforms.uTime.value = cBh3.simElapsed;
      }

      cBh3.rootGroup.updateMatrixWorld(true);
      cBh3.lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        cBh3.tiltGroup,
        cBh3.pos,
        cBh3.lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        cBh3.lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );

      if (!cBh3.isPrimary && c3.interactionEnabled) {
        anyCinematicBhInteractive = true;
        if (bh1CompCount < MAX_COMPANION_BHS) {
          bh1CompArr[bh1CompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, c3EffR);
          plasma1CompArr[bh1CompCount].set(cBh3.pos.x, cBh3.pos.y, cBh3.pos.z, c3EffR);
          bh1CompCount += 1;
        }
      }

      if (cBh3.isPrimary || c3.interactionEnabled) {
        const b3CompArr = cBh3.diskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
        const b3PlasmaCompArr = cBh3.plasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
        let b3CompCount = 0;
        if (!cBh3.isPrimary) {
          b3CompArr[b3CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
          b3PlasmaCompArr[b3CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
          b3CompCount += 1;
        }
        if (hasBinaryCompanion && b3CompCount < MAX_COMPANION_BHS) {
          b3CompArr[b3CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
          b3PlasmaCompArr[b3CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
          b3CompCount += 1;
        }
        for (let k = 0; k < customBlackHoles.length && b3CompCount < MAX_COMPANION_BHS; k++) {
          const other = customBlackHoles[k];
          const oR = other.baseHorizonRadius * other.settings.size;
          b3CompArr[b3CompCount].set(other.pos.x, other.pos.y, other.pos.z, oR);
          b3PlasmaCompArr[b3CompCount].set(other.pos.x, other.pos.y, other.pos.z, oR);
          b3CompCount += 1;
        }
        for (let k = 0; k < cinematicBlackHoles.length && b3CompCount < MAX_COMPANION_BHS; k++) {
          if (k === i) continue;
          const other3 = cinematicBlackHoles[k];
          if (other3.isPrimary || !other3.config.visible || !other3.config.interactionEnabled) continue;
          const o3R = other3.baseHorizonRadius * other3.config.size;
          b3CompArr[b3CompCount].set(other3.pos.x, other3.pos.y, other3.pos.z, o3R);
          b3PlasmaCompArr[b3CompCount].set(other3.pos.x, other3.pos.y, other3.pos.z, o3R);
          b3CompCount += 1;
        }
        cBh3.diskMat.uniforms.uCompanionCount.value = b3CompCount;
        cBh3.plasmaMat.uniforms.uCompanionCount.value = b3CompCount;
      } else {
        cBh3.diskMat.uniforms.uCompanionCount.value = 0;
        cBh3.plasmaMat.uniforms.uCompanionCount.value = 0;
      }
    }

    // Feed evolved mini black holes / mini white holes into BH1 disk companion list as well
    for (let i = 0; i < dynamicBodies.length && bh1CompCount < MAX_COMPANION_BHS; i++) {
      const sb = dynamicBodies[i];
      if (!sb.group.visible || sb.singularityForm === 'none') continue;
      const sR = Math.max(sb.radius * 0.85, 0.65);
      bh1CompArr[bh1CompCount].set(sb.pos.x, sb.pos.y, sb.pos.z, sR);
      plasma1CompArr[bh1CompCount].set(sb.pos.x, sb.pos.y, sb.pos.z, sR);
      bh1CompCount += 1;
    }

    diskMat.uniforms.uCompanionCount.value = bh1CompCount;
    plasmaMat.uniforms.uCompanionCount.value = bh1CompCount;

    galacticGroup.visible = config.showMilkyWay;
    mwMat.uniforms.uTime.value = simElapsed;
    nebMat.uniforms.uTime.value = simElapsed;
    starMat.uniforms.uTime.value = simElapsed;

    lensingQuad.quaternion.copy(camera.quaternion);
    photonTorus.quaternion.copy(camera.quaternion);

    const runDynamicPhysics =
      config.gravityEnabled ||
      config.planetMutualGravity ||
      hasBinaryCompanion ||
      customBlackHoles.length > 0 ||
      anyCinematicBhInteractive;
    const bhPullStrength = config.gravityEnabled ? config.gravityStrength : 1.0;

    // -----------------------------------------------------------------------
    // Step Dynamic Celestial Bodies (Central Gravity + Mutual Planet Gravity)
    // -----------------------------------------------------------------------
    let customListChanged = false;
    const activeDynamicList: DynamicBodySpec[] = [];

    for (const body of dynamicBodies) {
      const keyVisible = body.key ? config.visibleBodies[body.key] : true;
      const isVisible = keyVisible && !body.permanentlyAbsorbed && body.absorbedTimer <= 0;
      body.group.visible = isVisible;
      body.orbitTube.visible = isVisible && config.showOrbitPath && !runDynamicPhysics;
      body.trailLine.visible = isVisible && config.showOrbitPath && runDynamicPhysics;
      if (!isVisible || !config.showOrbitPath || !runDynamicPhysics) {
        body.localOrbitRing.visible = false;
      }

      if (body.absorbedTimer > 0 && activeDelta > 0) {
        body.absorbedTimer -= delta;
        if (body.absorbedTimer <= 0 && config.respawnOnAbsorb) {
          resetBodyToBaseForm(body);
          body.angle = body.initialAngle;
          computeOrbitalPointAndVel(body, body.angle, body.pos, body.vel);
          body.pos.add(bh1Pos);
          body.group.position.copy(body.pos);
          seedTrailBuffer(body);
          body.group.visible = keyVisible;
        }
      }

      if (isVisible) {
        activeDynamicList.push(body);
      }
    }

    // Animate Star Shaders, Polar Jets, Singularity Lensing Quads & Observable High-Level Rotation
    if (activeDelta > 0) {
      emeraldMoonPivot.rotation.y += activeDelta * 1.35;
    }
    for (let i = 0; i < activeDynamicList.length; i++) {
      const body = activeDynamicList[i];
      const isSing = body.singularityForm !== 'none';
      const isHighLevel = body.evolutionStage >= 6 || isSing;
      const isFollowed = followBodyId === body.id;

      // Calm high-level evolution & singularity rotation, plus smooth observation stabilization when followed
      const levelDamp = isSing
        ? Math.max(0.24, 0.56 - body.singularityTier * 0.034)
        : body.evolutionStage >= 12
          ? 0.34
          : body.evolutionStage >= 6
            ? 0.56
            : 1.0;
      let visualDt = activeDelta * levelDamp;
      if (isFollowed && visualDt > 0) {
        const obsRate = isSing ? 0.32 : body.evolutionStage >= 6 ? 0.44 : 0.72;
        visualDt = Math.min(visualDt, delta * obsRate);
      }

      body.localVisualTime = (body.localVisualTime ?? 0) + visualDt;
      if (body.starShaderMat) body.starShaderMat.uniforms.uTime.value = body.localVisualTime;
      for (let m = 0; m < body.evolvedTimeMats.length; m++) {
        body.evolvedTimeMats[m].uniforms.uTime.value = body.localVisualTime;
      }
      if (isSing) {
        if (body.singularityLensingQuad) body.singularityLensingQuad.quaternion.copy(camera.quaternion);
        if (body.singularityPhotonTorus) body.singularityPhotonTorus.quaternion.copy(camera.quaternion);
      }

      if (visualDt > 0) {
        body.spinSpeed = THREE.MathUtils.clamp(body.spinSpeed, -0.75, 0.75);
        body.spinMesh.rotation.y += visualDt * body.spinSpeed;

        const camDistSq = body.pos.distanceToSquared(camera.position);
        const orbStride = camDistSq > 160000 ? 4 : camDistSq > 48400 ? 2 : 1;

        if (body.evolvedOrbiters && (orbStride === 1 || (perfFrame + i) % orbStride === 0)) {
          const orbStep = visualDt * orbStride;
          const orbMax = isHighLevel ? 0.85 : 1.65;
          for (let k = 0; k < body.evolvedOrbiters.length; k++) {
            const orb = body.evolvedOrbiters[k];
            const effSpd = THREE.MathUtils.clamp(orb.speed, -orbMax, orbMax);
            if (orb.axis === 'x') orb.obj.rotation.x += orbStep * effSpd;
            else if (orb.axis === 'z') orb.obj.rotation.z += orbStep * effSpd;
            else orb.obj.rotation.y += orbStep * effSpd;
          }
        }
        if (
          body.subMoonPivots &&
          body.baseVisualGroup.visible &&
          (orbStride === 1 || (perfFrame + i) % orbStride === 0)
        ) {
          const moonStep = visualDt * orbStride;
          for (let k = 0; k < body.subMoonPivots.length; k++) {
            const mp = body.subMoonPivots[k];
            mp.pivot.rotation.y += moonStep * mp.speed;
            mp.mesh.rotation.y += moonStep * mp.spin;
          }
        }
        if (body.asteroidDiskMeta && body.baseVisualGroup.visible) {
          const dm = body.asteroidDiskMeta;
          const diskStride = camDistSq > 90000 ? 4 : camDistSq > 25600 ? 2 : 1;
          if (diskStride === 1 || (perfFrame + i) % diskStride === 0) {
            const diskStep = visualDt * diskStride;
            for (let k = 0; k < dm.items.length; k++) {
              const item = dm.items[k];
              item.angle += diskStep * item.speed;
              item.rotX += diskStep * item.spinX;
              item.rotY += diskStep * item.spinY;
              _euler.set(item.rotX, item.rotY, 0);
              _quat.setFromEuler(_euler);
              _scaleVec.setScalar(item.scale);
              _vec3A.set(Math.cos(item.angle) * item.radius, item.height, Math.sin(item.angle) * item.radius);
              _mat4.compose(_vec3A, _quat, _scaleVec);
              dm.mesh.setMatrixAt(k, _mat4);
            }
            dm.mesh.instanceMatrix.needsUpdate = true;
          }
        }
      }
    }

    if (activeDelta > 0) {

      if (!runDynamicPhysics) {
        for (const body of activeDynamicList) {
          body.angle += activeDelta * body.keplerSpeed;
          computeOrbitalPointAndVel(body, body.angle, body.pos, body.vel);
          body.group.position.copy(body.pos);
          body.group.scale.setScalar(1);
          const phaseNorm = ((body.angle / (Math.PI * 2)) % 1 + 1) % 1;
          body.orbitTubeMat.uniforms.uLeadPhase.value = phaseNorm;
        }
      } else {
        const dtClamped = Math.min(activeDelta, 0.06);
        const subSteps = 3;
        const subDt = dtClamped / subSteps;

        const pendingMergers: Array<{ stronger: DynamicBodySpec; weaker: DynamicBodySpec }> = [];
        const pendingDestructions: DynamicBodySpec[] = [];
        const queuedVictimIds = new Set<string>();

        const diskThermalMaxR = DISK_THERMAL_RADIUS * currentBhScale;
        const safeStarMinR = Math.max(diskThermalMaxR + 6.0, 23.0 * currentBhScale);
        const centralGravK = isCentralBh3
          ? Math.max(0.35, config.bh3.gravityStrength * config.bh3.massRatio)
          : isCentralBh2
            ? Math.max(0.35, bh2Cfg.gravityStrength * bh2Cfg.massRatio)
            : 1.0;
        const muEff1 =
          MU_GRAVITY *
          bhPullStrength *
          centralGravK *
          Math.pow(baseBhSize, 1.35) *
          (binaryMerged ? 1.0 + bh2Cfg.massRatio : 1.0);

        for (let s = 0; s < subSteps; s++) {
          for (const body of activeDynamicList) {
            body.collisionCooldown = Math.max(0, body.collisionCooldown - subDt);
            applyBlackHoleAccel(body.pos, body.vel, subDt, bhPullStrength);

            // Orbital stability & containment for bodies orbiting BH1 (never fling out of sight)
            if (body.hostStarId === null && !body.userDragged) {
              _relPos.copy(body.pos).sub(bh1Pos);
              const r1 = _relPos.length();
              if (r1 > 0.5) {
                const planarR1 = Math.hypot(_relPos.x, _relPos.z);
                const outsideDenseDisk =
                  planarR1 > diskThermalMaxR + 0.5 || Math.abs(_relPos.y) > 1.5 * currentBhScale;
                const vCirc = Math.sqrt(muEff1 / Math.max(r1, 3.5));
                _vec3B.copy(_relPos).divideScalar(r1);
                const vRad = body.vel.dot(_vec3B);
                const vMag = body.vel.length();

                // 1. Safe-distance orbital migration for evolved Stars / Star Systems / Singularities
                if (
                  (body.isHostStar || body.evolutionStage >= 3 || body.singularityForm !== 'none') &&
                  !body.systemDisrupted &&
                  bhPullStrength <= 1.35
                ) {
                  const targetStarR = Math.max(body.safeTargetOrbitR ?? safeStarMinR, safeStarMinR);
                  if (r1 < targetStarR) {
                    const deficit = targetStarR - r1;
                    const pushAccel = Math.min(deficit * 0.55, 2.4);
                    body.vel.addScaledVector(_vec3B, pushAccel * subDt);
                    if (vMag < vCirc * 1.04) {
                      body.vel.multiplyScalar(1 + Math.min(0.45 * subDt, 0.12));
                    }
                  }
                }

                // 2. Stable observable orbit outside accretion disk
                if (outsideDenseDisk && bhPullStrength <= 1.35) {
                  body.vel.addScaledVector(_vec3B, -vRad * Math.min(0.42 * subDt, 0.14));
                  const capSpeed = vCirc * 1.12;
                  if (vMag > capSpeed) {
                    body.vel.multiplyScalar(
                      THREE.MathUtils.lerp(1.0, capSpeed / vMag, Math.min(2.2 * subDt, 0.35)),
                    );
                  }
                }

                // 3. Observable outer boundary containment (expanded up to outer-rim cosmos)
                const maxContainR = Math.max(980.0, body.semiMajor * 1.3);
                if (r1 > maxContainR) {
                  const excess = r1 - maxContainR;
                  const pullBack = Math.min(excess * 0.85, 6.5);
                  body.vel.addScaledVector(_vec3B, -pullBack * subDt);
                  if (vRad > 0) {
                    body.vel.addScaledVector(_vec3B, -vRad * Math.min(2.4 * subDt, 0.45));
                  }
                  const capOuter = vCirc * 1.05;
                  if (vMag > capOuter) {
                    body.vel.multiplyScalar(
                      THREE.MathUtils.lerp(1.0, capOuter / vMag, Math.min(2.8 * subDt, 0.45)),
                    );
                  }
                }
              }
            }
          }

          // 2. Mutual planetary gravity, collisions & inter-star-system disruption
          if (config.planetMutualGravity && activeDynamicList.length > 1) {
            const gPlanetary = 0.55 * config.planetGravityScale;
            for (let i = 0; i < activeDynamicList.length; i++) {
              const a = activeDynamicList[i];
              if (queuedVictimIds.has(a.id)) continue;
              for (let j = i + 1; j < activeDynamicList.length; j++) {
                const b = activeDynamicList[j];
                if (queuedVictimIds.has(b.id)) continue;

                const dx = b.pos.x - a.pos.x;
                const dy = b.pos.y - a.pos.y;
                const dz = b.pos.z - a.pos.z;
                const maxPairRange =
                  a.isHostStar ||
                  b.isHostStar ||
                  a.singularityForm !== 'none' ||
                  b.singularityForm !== 'none'
                    ? 135
                    : 54;
                if (
                  Math.abs(dx) > maxPairRange ||
                  Math.abs(dy) > maxPairRange ||
                  Math.abs(dz) > maxPairRange
                ) {
                  continue;
                }

                _vec3A.set(dx, dy, dz);
                const dSq = _vec3A.lengthSq();
                const d = Math.sqrt(dSq);
                const minDist = a.radius + b.radius;

                const sameIntactSystem =
                  ((a.starSystemId !== null && a.starSystemId === b.starSystemId) ||
                    (a.hostStarId !== null && a.hostStarId === b.hostStarId)) &&
                  !a.systemDisrupted &&
                  !b.systemDisrupted;
                const isHostPair = a.hostStarId === b.id || b.hostStarId === a.id;

                // Soft cushion for same-system satellites ONLY when outside physical contact;
                // if they actually touch (d < minDist), allow collision & hit counting!
                if (sameIntactSystem && !isHostPair && d >= minDist) {
                  const safeGap = minDist + 1.05;
                  if (d < safeGap && d > 0.001) {
                    _vec3B.copy(_vec3A).divideScalar(d);
                    const push = ((safeGap - d) * 1.65) * subDt;
                    a.vel.addScaledVector(_vec3B, -push);
                    b.vel.addScaledVector(_vec3B, push);
                  }
                  continue;
                }

                // Detect Inter-System Collision / Close Encounter -> Disrupt BOTH star systems
                if (
                  !sameIntactSystem &&
                  (a.starSystemId !== null || b.starSystemId !== null) &&
                  ((a.starSystemId !== null && b.starSystemId !== null && d < 8.6) ||
                    (a.isHostStar && b.isHostStar && d < 14.0))
                ) {
                  const sysA = a.starSystemId;
                  const sysB = b.starSystemId;
                  let justDisrupted = false;
                  for (let k = 0; k < dynamicBodies.length; k++) {
                    const m = dynamicBodies[k];
                    if (
                      ((sysA && m.starSystemId === sysA) || (sysB && m.starSystemId === sysB)) &&
                      !m.systemDisrupted
                    ) {
                      m.systemDisrupted = true;
                      justDisrupted = true;
                    }
                  }
                  if (justDisrupted) {
                    _contactPt.copy(a.pos).lerp(b.pos, 0.5);
                    triggerShockwave(_contactPt, 0xffd166, 6.2, 0.85);
                  }
                }

                const hasSingularity = a.singularityForm !== 'none' || b.singularityForm !== 'none';
                const pairBoost = hasSingularity ? 2.4 : isHostPair ? 1.28 : 1.0;

                const softDistSq = dSq + 0.65;
                const invD = 1.0 / Math.max(d, 0.01);
                const accelOnA = (gPlanetary * pairBoost * b.mass) / softDistSq;
                const accelOnB = (gPlanetary * pairBoost * a.mass) / softDistSq;

                a.vel.addScaledVector(_vec3A, accelOnA * invD * subDt);
                b.vel.addScaledVector(_vec3A, -accelOnB * invD * subDt);

                // Singularity direct absorption on close capture
                if (hasSingularity && d < minDist + 0.35) {
                  const aSing = a.singularityForm !== 'none';
                  const bSing = b.singularityForm !== 'none';
                  const sStronger =
                    aSing && bSing ? (a.mass >= b.mass ? a : b) : aSing ? a : b;
                  const sWeaker = sStronger === a ? b : a;
                  queuedVictimIds.add(sWeaker.id);
                  pendingMergers.push({ stronger: sStronger, weaker: sWeaker });
                  collisionTotal += 1;
                  emitStats();
                  continue;
                }

                // Sphere-Sphere Physical Collision!
                if (d < minDist && d > 0.0001) {
                  _vec3B.copy(_vec3A).multiplyScalar(invD); // collision normal a -> b
                  const overlap = minDist - d;
                  const totalMass = a.mass + b.mass;

                  a.pos.addScaledVector(_vec3B, -overlap * (b.mass / totalMass));
                  b.pos.addScaledVector(_vec3B, overlap * (a.mass / totalMass));

                  _vec3C.copy(b.vel).sub(a.vel);
                  const velAlongNormal = _vec3C.dot(_vec3B);

                  if (velAlongNormal < 0 || overlap > minDist * 0.04) {
                    if (velAlongNormal < 0) {
                      const restitution = 0.68;
                      const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);

                      a.vel.addScaledVector(_vec3B, -impulse / a.mass);
                      b.vel.addScaledVector(_vec3B, impulse / b.mass);

                      a.spinSpeed = THREE.MathUtils.clamp(a.spinSpeed + 0.16, -0.75, 0.75);
                      b.spinSpeed = THREE.MathUtils.clamp(b.spinSpeed - 0.16, -0.75, 0.75);
                    }

                    // Any physical collision involving a star-system planet disrupts its orbital shield & scatters
                    if (a.starSystemId && b.starSystemId !== a.starSystemId) a.systemDisrupted = true;
                    if (b.starSystemId && a.starSystemId !== b.starSystemId) b.systemDisrupted = true;

                    const impactful =
                      Math.abs(velAlongNormal) > 0.08 || overlap > minDist * 0.045;
                    if (impactful && (a.collisionCooldown <= 0 || b.collisionCooldown <= 0)) {
                      const speedDmg = Math.abs(velAlongNormal) > 2.8 ? 2 : 1;
                      if (a.collisionCooldown <= 0) {
                        a.collisionCooldown = 0.18;
                        a.collisionHits += a.mass < b.mass * 0.65 ? speedDmg : 1;
                      }
                      if (b.collisionCooldown <= 0) {
                        b.collisionCooldown = 0.18;
                        b.collisionHits += b.mass < a.mass * 0.65 ? speedDmg : 1;
                      }
                      collisionTotal += 1;

                      _contactPt.copy(a.pos).addScaledVector(_vec3B, a.radius);
                      const impactScale = THREE.MathUtils.clamp(
                        (a.radius + b.radius) * 0.72 + Math.abs(velAlongNormal) * 0.12,
                        0.65,
                        1.9,
                      );
                      triggerExplosion(_contactPt, impactScale, {
                        coreHex: 0xfff5d6,
                        midHex: 0xff7b29,
                        edgeHex: 0x80180a,
                        shockHex: 0xffaa44,
                        debrisCount: 12,
                        sparkCount: 110,
                        flashPower: 85,
                        duration: 0.95,
                      });

                      refreshBodyCatalogInfo(a);
                      refreshBodyCatalogInfo(b);
                      customListChanged = true;

                      if (a.collisionHits >= a.maxHits || b.collisionHits >= b.maxHits) {
                        if (config.mergeOnCollision) {
                          const aScore = a.mass - (a.collisionHits / a.maxHits) * 0.5;
                          const bScore = b.mass - (b.collisionHits / b.maxHits) * 0.5;
                          const stronger = aScore >= bScore ? a : b;
                          const weaker = aScore >= bScore ? b : a;
                          if (!queuedVictimIds.has(weaker.id)) {
                            queuedVictimIds.add(weaker.id);
                            pendingMergers.push({ stronger, weaker });
                          }
                        } else {
                          if (a.collisionHits >= a.maxHits && !queuedVictimIds.has(a.id)) {
                            queuedVictimIds.add(a.id);
                            pendingDestructions.push(a);
                          }
                          if (b.collisionHits >= b.maxHits && !queuedVictimIds.has(b.id)) {
                            queuedVictimIds.add(b.id);
                            pendingDestructions.push(b);
                          }
                        }
                      }

                      emitStats();
                    }
                  }
                }
              }
            }

            // 2b. Hill-Sphere Host Star Capture & Self-Forming Stable Star Systems
            if (config.starCaptureEnabled) {
              for (const p of activeDynamicList) {
                if (queuedVictimIds.has(p.id) || p.singularityForm !== 'none') continue;
                let bestHost: DynamicBodySpec | null = null;
                let bestDist = 9999;

                for (const h of activeDynamicList) {
                  if (h.id === p.id || queuedVictimIds.has(h.id) || h.singularityForm !== 'none') continue;
                  if (p.mass >= h.mass * 0.62) continue;
                  const canHost =
                    h.isHostStar ||
                    (h.evolutionStage >= 2 && config.planetGravityScale >= 1.1) ||
                    h.mass * config.planetGravityScale >= 10.0;
                  if (!canHost) continue;

                  const distH = _vec3A.copy(p.pos).sub(h.pos).length();
                  const captureR = THREE.MathUtils.clamp(
                    Math.cbrt(h.mass * Math.max(config.planetGravityScale, 1.0)) * 2.75,
                    5.2,
                    13.5,
                  );
                  const isExistingMember =
                    p.hostStarId === h.id ||
                    (p.starSystemId !== null && p.starSystemId === h.starSystemId && !p.systemDisrupted);
                  const effectiveR = isExistingMember ? Math.max(captureR * 1.45, 11.5) : captureR;

                  if (distH < effectiveR && distH < bestDist) {
                    bestHost = h;
                    bestDist = distH;
                  }
                }

                if (bestHost && bestDist > bestHost.radius + p.radius + 0.35) {
                  _relPos.copy(p.pos).sub(bestHost.pos);
                  _relVel.copy(p.vel).sub(bestHost.vel);
                  const gLocal = gPlanetary * 1.28;
                  const vEscSq = (2.0 * gLocal * bestHost.mass) / Math.max(bestDist, 0.5);

                  if (
                    p.hostStarId === bestHost.id ||
                    (_relVel.lengthSq() < vEscSq * 2.8 && config.planetGravityScale >= 0.75)
                  ) {
                    if (p.hostStarId !== bestHost.id) {
                      p.hostStarId = bestHost.id;
                      p.systemDisrupted = false;
                      if (!bestHost.starSystemId) bestHost.starSystemId = bestHost.id;
                      p.starSystemId = bestHost.starSystemId;
                      bestHost.isHostStar = true;

                      if (bestHost.evolutionStage === 0 && bestHost.mass * config.planetGravityScale >= 12.0) {
                        evolveBodyStage(bestHost, 1);
                      }

                      const hostBhDist = _vec3C.copy(bestHost.pos).sub(bh1Pos).length();
                      if (hostBhDist < safeStarMinR && !bestHost.userDragged) {
                        bestHost.safeTargetOrbitR = Math.max(
                          bestHost.safeTargetOrbitR ?? 0,
                          safeStarMinR + 2.0,
                        );
                      }

                      triggerShockwave(p.pos, 0x7dd3fc, p.radius * 4.5, 0.7);
                      refreshBodyCatalogInfo(p);
                      refreshBodyCatalogInfo(bestHost);
                      customListChanged = true;
                      emitStats();
                    }

                    _angMom.crossVectors(_relPos, _relVel);
                    if (_angMom.lengthSq() < 0.02) _angMom.crossVectors(_relPos, _unitY);
                    if (_angMom.lengthSq() < 0.0001) _angMom.set(0, 1, 0);
                    _angMom.normalize();

                    _tanDir.crossVectors(_angMom, _relPos).normalize();
                    const safeOrbR = Math.max(bestDist, bestHost.radius + p.radius + 1.15);
                    const vCirc = Math.sqrt((gLocal * bestHost.mass) / safeOrbR);
                    _vec3C.copy(bestHost.vel).addScaledVector(_tanDir, vCirc);

                    const dampRate = p.hostStarId === bestHost.id ? 1.15 : 1.75;
                    p.vel.lerp(_vec3C, Math.min(dampRate * subDt, 0.38));

                    if (bestDist < bestHost.radius + p.radius + 1.05) {
                      p.vel.addScaledVector(_relPos, (0.95 / Math.max(bestDist, 0.2)) * subDt);
                    }
                  }
                } else if (p.hostStarId !== null) {
                  p.hostStarId = null;
                  p.localOrbitRing.visible = false;
                  refreshBodyCatalogInfo(p);
                  customListChanged = true;
                  emitStats();
                }
              }
            } else {
              for (const p of activeDynamicList) {
                if (p.hostStarId !== null) {
                  p.hostStarId = null;
                  p.localOrbitRing.visible = false;
                  refreshBodyCatalogInfo(p);
                  customListChanged = true;
                }
              }
            }
          }

          // 3. Advance positions
          for (const body of activeDynamicList) {
            if (!queuedVictimIds.has(body.id)) {
              body.pos.addScaledVector(body.vel, subDt);
            }
          }
        }

        // Execute queued planetary/stellar mergers, 20-stage evolution, & Singularity collapse/tiering
        for (let mIdx = 0; mIdx < pendingMergers.length; mIdx++) {
          const { stronger, weaker } = pendingMergers[mIdx];
          if (weaker.permanentlyAbsorbed || weaker.absorbedTimer > 0) continue;

          _contactPt.copy(stronger.pos).lerp(weaker.pos, 0.5);
          const absorbedMass = weaker.mass * 0.88;
          const prevMass = stronger.mass;
          const newMass = prevMass + absorbedMass;

          stronger.vel
            .multiplyScalar(prevMass)
            .addScaledVector(weaker.vel, absorbedMass)
            .divideScalar(newMass);
          stronger.mass = newMass;
          stronger.cosmicMass += Math.round(Math.max(weaker.cosmicMass * 0.95, 160) + weaker.mass * 42);

          const massRatio = Math.min(weaker.mass / Math.max(prevMass, 0.5), 1.5);
          stronger.radius = Math.min(
            stronger.radius * Math.cbrt(1 + 0.28 * massRatio),
            stronger.singularityForm !== 'none' ? 5.2 : 2.15,
          );
          stronger.mergedCount += 1;
          stronger.collisionHits = Math.max(0, stronger.collisionHits - 1);
          stronger.maxHits = stronger.civilization
            ? Math.min(stronger.maxHits + 6, 260)
            : Math.min(stronger.maxHits + 2, 16);

          const prevStage = stronger.evolutionStage;
          let mergeStageNext = prevStage;

          if (stronger.singularityForm !== 'none') {
            stronger.singularityAbsorbed += 1;
            advanceSingularityTierIfNeeded(stronger);
          } else if (prevStage >= 20) {
            if (!stronger.civilization) {
              // Only once a non-civilized star has ALREADY reached max Stage 20 does further accretion collapse it into a Mini BH/WH
              if (stronger.cosmicMass < 2000) {
                stronger.cosmicMass = Math.max(stronger.cosmicMass + 120, 2000);
              }
              advanceSingularityTierIfNeeded(stronger);
            }
          } else {
            mergeStageNext = Math.min(20, Math.max(prevStage + 1, Math.min(20, weaker.evolutionStage + 1)));
            evolveBodyStage(stronger, mergeStageNext);
            if (mergeStageNext >= 1) {
              stronger.cosmicMass = Math.max(stronger.cosmicMass, mergeStageNext * 95);
            }
          }

          if (stronger.evolutionStage >= 3 || stronger.singularityForm !== 'none') {
            stronger.diskExposure = 0;
            stronger.userDragged = false;
            const rCur = _vec3C.copy(stronger.pos).sub(bh1Pos).length();
            if (rCur < safeStarMinR) {
              stronger.safeTargetOrbitR = safeStarMinR + 2.5;
            }
          }

          triggerExplosion(_contactPt, (stronger.radius + weaker.radius) * 1.45, {
            coreHex: 0xfff8dc,
            midHex: stronger.singularityForm === 'mini_wh' ? 0xe0f2fe : mergeStageNext >= 3 ? 0xffbb33 : 0xff6b1a,
            edgeHex: stronger.singularityForm !== 'none' ? 0x581c87 : 0x6b1108,
            shockHex: mergeStageNext >= 3 ? 0xffd166 : 0xff7b29,
            debrisCount: 34,
            sparkCount: 220,
            flashPower: 165,
            duration: 1.4,
          });

          if (followBodyId === weaker.id) {
            focusBodyById(stronger.id);
          }

          if (weaker.isHostStar) {
            ejectHostSatellites(weaker, stronger.pos);
          }

          if (config.respawnOnAbsorb) {
            weaker.absorbedTimer = 2.6;
            weaker.group.visible = false;
            weaker.trailLine.visible = false;
            weaker.localOrbitRing.visible = false;
            weaker.hostStarId = null;
            refreshBodyCatalogInfo(weaker);
          } else {
            weaker.permanentlyAbsorbed = true;
            weaker.group.visible = false;
            weaker.trailLine.visible = false;
            weaker.localOrbitRing.visible = false;
            weaker.hostStarId = null;
            if (weaker.isCustom) {
              const wIdx = dynamicBodies.indexOf(weaker);
              if (wIdx >= 0) dynamicBodies.splice(wIdx, 1);
              disposeCustomBody(weaker);
            } else {
              refreshBodyCatalogInfo(weaker);
            }
          }

          customListChanged = true;
          mergedTotal += 1;
          emitStats();
        }

        // Execute non-merge kinetic destruction when collisionHits >= maxHits
        for (let dIdx = 0; dIdx < pendingDestructions.length; dIdx++) {
          const victim = pendingDestructions[dIdx];
          if (victim.permanentlyAbsorbed || victim.absorbedTimer > 0) continue;

          if (victim.isHostStar) {
            ejectHostSatellites(victim);
          }
          triggerExplosion(victim.pos, Math.max(victim.radius * 1.65, 1.15), {
            coreHex: 0xfff5d6,
            midHex: 0xff6b1a,
            edgeHex: 0x6b1108,
            shockHex: 0xff9f43,
            debrisCount: 30,
            sparkCount: 190,
            flashPower: 145,
            duration: 1.25,
          });
          emitCosmicDustCloud(victim.pos, victim.vel, 1, 22, 0.32, 1.8, 0.25);

          if (followBodyId === victim.id) stopFollowing();
          if (config.respawnOnAbsorb) {
            victim.absorbedTimer = 2.2;
            victim.group.visible = false;
            victim.trailLine.visible = false;
            victim.localOrbitRing.visible = false;
            victim.hostStarId = null;
            refreshBodyCatalogInfo(victim);
          } else {
            victim.permanentlyAbsorbed = true;
            victim.group.visible = false;
            victim.trailLine.visible = false;
            victim.localOrbitRing.visible = false;
            victim.hostStarId = null;
            if (victim.isCustom) {
              const vIdx = dynamicBodies.indexOf(victim);
              if (vIdx >= 0) dynamicBodies.splice(vIdx, 1);
              disposeCustomBody(victim);
            } else {
              refreshBodyCatalogInfo(victim);
            }
          }
          customListChanged = true;
          emitStats();
        }

        // Check horizon captures (BH1, BH2, & Custom Black Holes) + update trails & host orbit rings
        const effCapture1 = HORIZON_CAPTURE_BASE * currentBhScale;
        const effCapture2 = HORIZON_CAPTURE_BASE * bh2ScaleTotal;

        for (let idx = dynamicBodies.length - 1; idx >= 0; idx--) {
          const body = dynamicBodies[idx];
          if (!body.group.visible) continue;

          body.group.position.copy(body.pos);

          const dist1 = _vec3A.copy(body.pos).sub(bh1Pos).length();
          let minHorizonDist = dist1;
          let capRadius = effCapture1;
          let killerBhPos = bh1Pos;

          if (hasBinaryCompanion) {
            const dist2 = _vec3B.copy(body.pos).sub(bh2Pos).length();
            if (dist2 < minHorizonDist) {
              minHorizonDist = dist2;
              capRadius = effCapture2;
              killerBhPos = bh2Pos;
            }
          }

          for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
            const cbh = customBlackHoles[cIdx];
            const distC = _vec3B.copy(body.pos).sub(cbh.pos).length();
            const capC = cbh.baseHorizonRadius * cbh.settings.size * 1.08;
            if (distC < minHorizonDist) {
              minHorizonDist = distC;
              capRadius = capC;
              killerBhPos = cbh.pos;
            }
          }

          for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
            const cBh3 = cinematicBlackHoles[cIdx];
            if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
            const dist3 = _vec3B.copy(body.pos).sub(cBh3.pos).length();
            const cap3 = cBh3.baseHorizonRadius * cBh3.config.size * 1.08;
            if (dist3 < minHorizonDist) {
              minHorizonDist = dist3;
              capRadius = cap3;
              killerBhPos = cBh3.pos;
            }
          }

          if (minHorizonDist < capRadius + 1.8 * currentBhScale) {
            const shrink = THREE.MathUtils.clamp(
              (minHorizonDist - capRadius) / (1.8 * currentBhScale),
              0.15,
              1.0,
            );
            body.group.scale.setScalar(shrink);
          } else {
            body.group.scale.setScalar(1);
          }

          if (minHorizonDist <= capRadius) {
            absorbedTotal += 1;
            if (body.isHostStar) {
              ejectHostSatellites(body, killerBhPos);
            }
            triggerExplosion(body.pos, Math.max(body.radius * 1.25, 0.9), {
              coreHex: 0xffe4b5,
              midHex: 0xff6b1a,
              edgeHex: 0x4c0909,
              shockHex: 0xff9933,
              debrisCount: 16,
              sparkCount: 110,
              flashPower: 95,
              duration: 0.9,
            });

            if (followBodyId === body.id) stopFollowing();

            if (config.respawnOnAbsorb) {
              body.absorbedTimer = 1.05;
              body.group.visible = false;
              body.trailLine.visible = false;
              body.localOrbitRing.visible = false;
              body.hostStarId = null;
            } else {
              body.permanentlyAbsorbed = true;
              body.group.visible = false;
              body.trailLine.visible = false;
              body.localOrbitRing.visible = false;
              body.hostStarId = null;
              if (body.isCustom) {
                disposeCustomBody(body);
                dynamicBodies.splice(idx, 1);
              } else {
                refreshBodyCatalogInfo(body);
              }
              customListChanged = true;
            }
            emitStats();
          } else {
            const dxT = body.pos.x - body.trailSeedX;
            const dyT = body.pos.y - body.trailSeedY;
            const dzT = body.pos.z - body.trailSeedZ;
            if (dxT * dxT + dyT * dyT + dzT * dzT >= 0.055) {
              const tp = body.trailPositions;
              for (let k = TRAIL_POINTS_COUNT - 1; k > 0; k--) {
                tp[k * 3] = tp[(k - 1) * 3];
                tp[k * 3 + 1] = tp[(k - 1) * 3 + 1];
                tp[k * 3 + 2] = tp[(k - 1) * 3 + 2];
              }
              tp[0] = body.pos.x;
              tp[1] = body.pos.y;
              tp[2] = body.pos.z;
              body.trailSeedX = body.pos.x;
              body.trailSeedY = body.pos.y;
              body.trailSeedZ = body.pos.z;
              body.trailLine.geometry.attributes.position.needsUpdate = true;
            }

            if (body.hostStarId && config.showOrbitPath) {
              const host = dynamicBodyMap.get(body.hostStarId);
              if (host && host.group.visible) {
                _relPos.copy(body.pos).sub(host.pos);
                _relVel.copy(body.vel).sub(host.vel);
                _angMom.crossVectors(_relPos, _relVel);
                if (_angMom.lengthSq() > 0.0001) {
                  _angMom.normalize();
                  body.localOrbitRing.quaternion.setFromUnitVectors(_unitY, _angMom);
                }
                body.localOrbitRing.position.copy(host.pos);
                body.localOrbitRing.scale.setScalar(_relPos.length());
                body.localOrbitRing.visible = true;
              } else {
                body.localOrbitRing.visible = false;
              }
            } else {
              body.localOrbitRing.visible = false;
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Disk-Planet Interaction: Eddies, Disk-Speed Drag & Thermal Destruction
    // -----------------------------------------------------------------------
    const colliderUniform = diskMat.uniforms.uColliders.value as THREE.Vector4[];
    const plasmaColliderUniform = plasmaMat.uniforms.uColliders.value as THREE.Vector4[];
    const bh2ColliderUniform = bh2DiskMat.uniforms.uColliders.value as THREE.Vector4[];
    const bh2PlasmaColliderUniform = bh2PlasmaMat.uniforms.uColliders.value as THREE.Vector4[];
    let colliderIdx = 0;
    let bh2ColliderIdx = 0;
    for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
      customBlackHoles[cIdx].diskMat.uniforms.uColliderCount.value = 0;
      customBlackHoles[cIdx].plasmaMat.uniforms.uColliderCount.value = 0;
    }

    const primaryBh3Ref = cinematicBlackHoles.find((b) => b.isPrimary) ?? null;
    const bh3ColliderUniform = primaryBh3Ref?.diskMat.uniforms.uColliders?.value as THREE.Vector4[] | undefined;
    const bh3PlasmaColliderUniform = primaryBh3Ref?.plasmaMat.uniforms.uColliders?.value as THREE.Vector4[] | undefined;
    let bh3ColliderIdx = 0;

    const centralGlowExtVal = isCentralBh3
      ? config.bh3.diskGlowSize
      : isCentralBh2
        ? bh2GlowExt
        : mainGlowExt;
    const centralDiskBriVal = isCentralBh3
      ? config.bh3.diskBrightness
      : isCentralBh2
        ? bh2LightBri
        : config.diskBrightness;
    const centralDiskRotVal = isCentralBh3
      ? THREE.MathUtils.clamp(config.bh3.diskRotationSpeed, 0.05, 16.0)
      : isCentralBh2
        ? bh2DiskRotFactor
        : diskRotFactor;
    const centralDiskShowVal = isCentralBh3
      ? config.bh3.visible && (config.bh3.showDisk ?? true)
      : isCentralBh2
        ? bh2Cfg.showDisk
        : true;
    const bh1GlowScale = THREE.MathUtils.lerp(1.0, Math.max(centralGlowExtVal, 0.35), 0.72);
    const bh2GlowScale = THREE.MathUtils.lerp(1.0, Math.max(bh2GlowExt, 0.35), 0.72);
    const bh2ThickBody = THREE.MathUtils.clamp(bh2Cfg.diskThickness, 0.35, 3.0);
    const diskMinR = 2.15 * currentBhScale;
    const diskMaxR = (2.30 + 22.8 * bh1GlowScale) * currentBhScale;
    const diskThermalMaxR = DISK_THERMAL_RADIUS * currentBhScale;
    const diskHalfH = (isCentralBh2 ? 1.65 * Math.max(bh2ThickBody, 0.5) : 1.55) * currentBhScale;
    const diskSpeedDragMult = THREE.MathUtils.clamp(0.4 + Math.min(centralDiskRotVal, 6.0) * 0.52, 0.2, 4.2);
    const diskSpeedHeatMult = THREE.MathUtils.clamp(0.32 + Math.min(centralDiskRotVal, 6.0) * 0.56, 0.18, 4.5);

    for (let idx = dynamicBodies.length - 1; idx >= 0; idx--) {
      const body = dynamicBodies[idx];
      if (!body.group.visible) continue;

      _vec3A.copy(body.pos).sub(bh1Pos);
      const planarR = Math.hypot(_vec3A.x, _vec3A.z);
      const inBh1VisualDisk =
        centralDiskShowVal && Math.abs(_vec3A.y) < diskHalfH && planarR > diskMinR && planarR < diskMaxR;
      const inBh1ThermalDisk =
        centralDiskShowVal &&
        Math.abs(_vec3A.y) < diskHalfH * 0.94 &&
        planarR > diskMinR &&
        planarR < diskThermalMaxR;

      let inBh2Disk = false;
      let inBh2Thermal = false;
      if (hasBinaryCompanion && bh2Cfg.showDisk) {
        _vec3B.copy(body.pos).sub(bh2Pos);
        const r2 = Math.hypot(_vec3B.x, _vec3B.z);
        inBh2Disk =
          Math.abs(_vec3B.y) < 1.65 * Math.max(bh2ThickBody, 0.5) * bh2ScaleTotal &&
          r2 > 2.1 * bh2ScaleTotal &&
          r2 < (2.30 + 22.4 * bh2GlowScale) * bh2ScaleTotal;
        inBh2Thermal =
          Math.abs(_vec3B.y) < 1.5 * Math.max(bh2ThickBody, 0.5) * bh2ScaleTotal &&
          r2 > 2.1 * bh2ScaleTotal &&
          r2 < DISK_THERMAL_RADIUS * bh2ScaleTotal;
        if (inBh2Disk && bh2ColliderIdx < MAX_DISK_COLLIDERS) {
          bh2ColliderUniform[bh2ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
          bh2PlasmaColliderUniform[bh2ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
          bh2ColliderIdx += 1;
        }
      }

      let inCustomDisk = false;
      let inCustomThermal = false;
      for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
        const cbh = customBlackHoles[cIdx];
        const cs = cbh.settings.size;
        const cGlowScale = THREE.MathUtils.lerp(1.0, Math.max(cbh.settings.diskGlowSize ?? 1.0, 0.35), 0.72);
        _vec3B.copy(body.pos).sub(cbh.pos);
        const rC = Math.hypot(_vec3B.x, _vec3B.z);
        if (Math.abs(_vec3B.y) < 1.55 * cs && rC > 2.1 * cs && rC < (2.30 + 20.8 * cGlowScale) * cs) {
          inCustomDisk = true;
          if (rC < DISK_THERMAL_RADIUS * cs) inCustomThermal = true;
          const cnt = cbh.diskMat.uniforms.uColliderCount.value as number;
          if (cnt < MAX_DISK_COLLIDERS) {
            (cbh.diskMat.uniforms.uColliders.value as THREE.Vector4[])[cnt].set(
              body.pos.x,
              body.pos.y,
              body.pos.z,
              body.radius * 1.2,
            );
            (cbh.plasmaMat.uniforms.uColliders.value as THREE.Vector4[])[cnt].set(
              body.pos.x,
              body.pos.y,
              body.pos.z,
              body.radius * 1.2,
            );
            cbh.diskMat.uniforms.uColliderCount.value = cnt + 1;
            cbh.plasmaMat.uniforms.uColliderCount.value = cnt + 1;
          }
        }
      }

      let inCinematic3Disk = false;
      let inCinematic3Thermal = false;
      for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
        const cBh3 = cinematicBlackHoles[cIdx];
        if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled || !(cBh3.config.showDisk ?? true)) continue;
        const c3 = cBh3.config;
        const c3GlowScale = THREE.MathUtils.lerp(1.0, Math.max(c3.diskGlowSize, 0.45), 0.72);
        _vec3B.copy(body.pos).sub(cBh3.pos);
        const r3 = Math.hypot(_vec3B.x, _vec3B.z);
        if (Math.abs(_vec3B.y) < 1.65 * c3.size && r3 > 2.1 * c3.size && r3 < (2.30 + 22.8 * c3GlowScale) * c3.size) {
          inCinematic3Disk = true;
          if (r3 < DISK_THERMAL_RADIUS * c3.size) inCinematic3Thermal = true;
        }
      }

      const inVisualBand = inBh1VisualDisk || inBh2Disk || inCustomDisk || inCinematic3Disk;
      const inThermalBand = inBh1ThermalDisk || inBh2Thermal || inCustomThermal || inCinematic3Thermal;

      if (inVisualBand) {
        if (inBh1VisualDisk) {
          if (isCentralBh1 && colliderIdx < MAX_DISK_COLLIDERS) {
            colliderUniform[colliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            plasmaColliderUniform[colliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            colliderIdx += 1;
          } else if (isCentralBh2 && bh2ColliderIdx < MAX_DISK_COLLIDERS) {
            bh2ColliderUniform[bh2ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            bh2PlasmaColliderUniform[bh2ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            bh2ColliderIdx += 1;
          } else if (isCentralBh3 && bh3ColliderUniform && bh3PlasmaColliderUniform && bh3ColliderIdx < MAX_DISK_COLLIDERS) {
            bh3ColliderUniform[bh3ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            bh3PlasmaColliderUniform[bh3ColliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
            bh3ColliderIdx += 1;
          }
        }

        const localRotFactor = inBh1VisualDisk ? centralDiskRotVal : inBh2Disk ? bh2DiskRotFactor : centralDiskRotVal;
        const localBriFactor = inBh1VisualDisk ? centralDiskBriVal : inBh2Disk ? bh2LightBri : centralDiskBriVal;
        const localSpeedDragMult = THREE.MathUtils.clamp(0.4 + Math.min(localRotFactor, 6.0) * 0.52, 0.2, 4.2);
        const localSpeedHeatMult = THREE.MathUtils.clamp(0.32 + Math.min(localRotFactor, 6.0) * 0.56, 0.18, 4.5);

        const heatTarget = inThermalBand ? Math.min(0.65 + localRotFactor * 0.35, 1.35) : 0.48;
        body.diskHeat = THREE.MathUtils.lerp(body.diskHeat, heatTarget, Math.min(delta * 6.0, 1.0));
        if (activeDelta > 0 && Math.random() < (inThermalBand ? 0.72 : 0.38)) {
          const sparkN = inThermalBand ? (body.radius > 0.8 ? 4 : 2) : 2;
          const isCyanSpark = (inBh2Disk && !inBh1VisualDisk) || (inBh1VisualDisk && isCentralBh2);
          for (let sp = 0; sp < sparkN; sp++) {
            const ang = Math.random() * Math.PI * 2;
            const ox = Math.cos(ang) * body.radius * 0.9;
            const oz = Math.sin(ang) * body.radius * 0.9;
            emitSpark(
              body.pos.x + ox,
              body.pos.y + (Math.random() - 0.5) * body.radius * 0.5,
              body.pos.z + oz,
              -body.vel.x * 0.35 + (Math.random() - 0.5) * 2.4,
              (Math.random() - 0.5) * 1.8,
              -body.vel.z * 0.35 + (Math.random() - 0.5) * 2.4,
              isCyanSpark ? 0.38 : 1.0,
              isCyanSpark ? 0.85 : 0.72 + Math.random() * 0.25,
              isCyanSpark ? 1.0 : 0.28,
              0.42 + Math.random() * 0.4,
              0.44,
            );
          }
        }

        // Inner/dense accretion disk applies tangential swirl & drag when dynamic physics is active
        if (inThermalBand && runDynamicPhysics && activeDelta > 0) {
          const dragRate =
            (0.052 / Math.max(Math.sqrt(body.mass), 0.7)) *
            THREE.MathUtils.clamp(localBriFactor, 0.4, 2.4) *
            localSpeedDragMult;
          body.vel.multiplyScalar(1 - Math.min(dragRate * activeDelta, 0.28));

          // Tangential frame-dragging nudge from fast-spinning disk plasma
          if (inBh1VisualDisk && planarR > 0.5 && centralDiskRotVal > 1.05) {
            const centralSpin = isCentralBh2
              ? (bh2Cfg.spinDirection >= 0 ? 1 : -1)
              : isCentralBh3
                ? (config.bh3.spinDirection >= 0 ? 1 : -1)
                : 1;
            const swirlPush = (((centralDiskRotVal - 1.0) * 0.38) / Math.max(Math.sqrt(body.mass), 0.8)) * centralSpin;
            body.vel.x += (-_vec3A.z / planarR) * swirlPush * activeDelta;
            body.vel.z += (_vec3A.x / planarR) * swirlPush * activeDelta;
          } else if (inBh2Disk && bh2DiskRotFactor > 1.05) {
            _vec3B.copy(body.pos).sub(bh2Pos);
            const r2Planar = Math.hypot(_vec3B.x, _vec3B.z);
            if (r2Planar > 0.5) {
              const swirlDir = bh2Cfg.spinDirection >= 0 ? 1 : -1;
              const swirlPush2 = (((bh2DiskRotFactor - 1.0) * 0.38) / Math.max(Math.sqrt(body.mass), 0.8)) * swirlDir;
              body.vel.x += (-_vec3B.z / r2Planar) * swirlPush2 * activeDelta;
              body.vel.z += (_vec3B.x / r2Planar) * swirlPush2 * activeDelta;
            }
          }
        }

        // Accretion disk particle collision damages colliding planets & stars across the full particle zone
        if (activeDelta > 0) {
          const radialNorm = inBh1VisualDisk
            ? Math.max(0, 1 - planarR / Math.max(inThermalBand ? diskThermalMaxR : diskMaxR, 1))
            : 0.45;
          const heatWeight =
            ((inThermalBand ? 0.85 : 0.48) + 0.72 * radialNorm) *
            Math.max(0.65, localBriFactor * 0.75) *
            localSpeedHeatMult;
          const prevHitStep = Math.floor(body.diskExposure * 0.52);
          body.diskExposure += activeDelta * heatWeight;
          const nextHitStep = Math.floor(body.diskExposure * 0.52);
          if (nextHitStep > prevHitStep) {
            body.collisionHits += nextHitStep - prevHitStep;
            emitCollisionBurst(body.pos, 1.0, 0.68, 0.25, 10, 2.8, 0.32);
            refreshBodyCatalogInfo(body);
            customListChanged = true;
          } else if (body.diskExposure > 0.35 && perfFrame % 12 === 0) {
            refreshBodyCatalogInfo(body);
            customListChanged = true;
          }

          if (body.diskExposure >= body.maxDiskExposure || body.collisionHits >= body.maxHits) {
            absorbedTotal += 1;
            if (body.isHostStar) {
              ejectHostSatellites(body);
            }
            body.bowShockMesh.visible = false;
            triggerExplosion(body.pos, Math.max(body.radius * 1.9, 1.25), {
              coreHex: 0xfff8dc,
              midHex: 0xff5a1a,
              edgeHex: 0x5c0a06,
              shockHex: 0xff9f2e,
              debrisCount: 28,
              sparkCount: 210,
              flashPower: 145,
              duration: 1.35,
            });

            if (followBodyId === body.id) stopFollowing();

            if (config.respawnOnAbsorb) {
              body.absorbedTimer = 2.2;
              body.group.visible = false;
              body.trailLine.visible = false;
              body.localOrbitRing.visible = false;
              body.hostStarId = null;
            } else {
              body.permanentlyAbsorbed = true;
              body.group.visible = false;
              body.trailLine.visible = false;
              body.localOrbitRing.visible = false;
              body.hostStarId = null;
              if (body.isCustom) {
                disposeCustomBody(body);
                dynamicBodies.splice(idx, 1);
              } else {
                refreshBodyCatalogInfo(body);
              }
              customListChanged = true;
            }
            emitStats();
            continue;
          }
        }
      } else {
        body.diskHeat = THREE.MathUtils.lerp(body.diskHeat, 0.0, Math.min(delta * 4.0, 1.0));
        if (activeDelta > 0 && body.diskExposure > 0) {
          body.diskExposure = Math.max(0, body.diskExposure - activeDelta * 0.9);
        }
      }

      if (body.diskHeat > 0.04) {
        body.bowShockMesh.visible = true;
        body.bowShockMat.uniforms.uIntensity.value =
          body.diskHeat * (1.25 + (body.diskExposure / Math.max(body.maxDiskExposure, 1)) * 1.15);
      } else {
        body.bowShockMesh.visible = false;
      }
    }

    diskMat.uniforms.uColliderCount.value = colliderIdx;
    plasmaMat.uniforms.uColliderCount.value = colliderIdx;
    bh2DiskMat.uniforms.uColliderCount.value = bh2ColliderIdx;
    bh2PlasmaMat.uniforms.uColliderCount.value = bh2ColliderIdx;
    if (primaryBh3Ref && isCentralBh3) {
      if (primaryBh3Ref.diskMat.uniforms.uColliderCount) {
        primaryBh3Ref.diskMat.uniforms.uColliderCount.value = bh3ColliderIdx;
      }
      if (primaryBh3Ref.plasmaMat.uniforms.uColliderCount) {
        primaryBh3Ref.plasmaMat.uniforms.uColliderCount.value = bh3ColliderIdx;
      }
    }

    if (customListChanged) {
      markCatalogDirty();
      customListChanged = false;
    }

    // -----------------------------------------------------------------------
    // Update Multi-Class Asteroid Belt & Custom Asteroids (All-Objects Interactions)
    // -----------------------------------------------------------------------
    const asteroidsVisible = config.visibleBodies.asteroids;
    const astVisibilityChanged = asteroidsVisible !== prevAsteroidsVisible;
    prevAsteroidsVisible = asteroidsVisible;
    astMeshes.forEach((im) => {
      im.visible = true;
    });

    if (activeDelta > 0) {
      const clampedStep = Math.min(activeDelta, 0.06);
      const activeAsteroids: AsteroidState[] = [];
      inAsteroidTickLoop = true;

      for (let i = 0; i < asteroidTotal; i++) {
        const st = asteroidStates[i];
        if (st.justSpawned) {
          st.justSpawned = false;
          if (!st.absorbed) activeAsteroids.push(st);
          continue;
        }
        st.hitCooldown = Math.max(0, st.hitCooldown - clampedStep);

        if (st.isBelt && st.absorbed && st.respawnTimer > 0) {
          if (config.respawnOnAbsorb && runDynamicPhysics) {
            st.respawnTimer -= delta;
            if (st.respawnTimer <= 0) {
              resetSingleAsteroid(st, true);
            }
          } else if (!config.respawnOnAbsorb) {
            st.respawnTimer = 0;
          }
        }

        const showThis = st.isBelt ? asteroidsVisible && !st.absorbed : !st.absorbed;
        if (!showThis) {
          _scaleVec.setScalar(0.0001);
          _mat4.compose(st.pos, _quat, _scaleVec);
          astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
          continue;
        }

        st.rotX += st.rotSpeedX * activeDelta;
        st.rotY += st.rotSpeedY * activeDelta;

        const useDynamicAst = !st.isBelt || runDynamicPhysics || st.isFragment;
        if (!useDynamicAst) {
          st.angle += st.keplerSpeed * activeDelta;
          _euler.set(st.tiltX, 0, st.tiltZ);
          _quat.setFromEuler(_euler);
          st.pos
            .set(Math.cos(st.angle) * st.radius, st.height, Math.sin(st.angle) * st.radius)
            .applyQuaternion(_quat);
          st.vel
            .set(-Math.sin(st.angle), 0, Math.cos(st.angle))
            .applyQuaternion(_quat)
            .normalize()
            .multiplyScalar(Math.sqrt(MU_GRAVITY / Math.max(st.pos.length(), 4.0)));
        } else {
          applyBlackHoleAccel(st.pos, st.vel, clampedStep, bhPullStrength);

          // Tiny fractured shards slowly ablate & dissolve into cosmic dust over time
          if (st.isFragment) {
            st.fragmentAge += clampedStep;
            const fragLife = st.fragmentAge / Math.max(st.fragmentMaxAge, 0.5);
            if (fragLife >= 1.0) {
              shatterAsteroid(st, st.pos, 1.0, true);
              continue;
            }
            if (fragLife > 0.65) {
              st.scale = Math.max(0.09, st.scale * (1 - 0.35 * clampedStep));
            }
          }

          // Mutual attraction, elastic bounce & kinetic momentum exchange with planets/stars/singularities
          let gravCometHeat = 0;
          if (runDynamicPhysics || !st.isBelt) {
            const allowPull = config.planetMutualGravity || !st.isBelt;
            for (const body of activeDynamicList) {
              if (body.permanentlyAbsorbed || body.absorbedTimer > 0) continue;
              const dxA = body.pos.x - st.pos.x;
              const dyA = body.pos.y - st.pos.y;
              const dzA = body.pos.z - st.pos.z;
              if (Math.abs(dxA) > 8.2 || Math.abs(dyA) > 8.2 || Math.abs(dzA) > 8.2) continue;
              _vec3A.set(dxA, dyA, dzA);
              const dSq = _vec3A.lengthSq();
              if (dSq < 64.0) {
                const d = Math.sqrt(dSq);
                const invD = 1.0 / Math.max(d, 0.05);
                if (allowPull || body.singularityForm !== 'none') {
                  const gScale = config.planetMutualGravity ? config.planetGravityScale : 1.0;
                  const sMult = body.singularityForm !== 'none' ? 2.6 : 1.0;
                  const pull = (0.55 * gScale * sMult * body.mass) / (dSq + 0.4);
                  st.vel.addScaledVector(_vec3A, pull * invD * clampedStep);
                  const pullDistLimit = Math.max(body.radius * 4.4, body.radius + 3.0);
                  if (d < pullDistLimit) {
                    const proxBody = 1.0 - d / pullDistLimit;
                    const closingIntoBody = _vec3A.dot(st.vel) > 0;
                    if (
                      body.singularityForm !== 'none' ||
                      body.isHostStar ||
                      closingIntoBody ||
                      proxBody > 0.28
                    ) {
                      gravCometHeat = Math.max(gravCometHeat, 0.35 + proxBody * 0.85);
                    }
                  }
                }

                const hitDist = body.radius + 0.22 * st.scale;
                if (d < hitDist) {
                  // Evolved Mini BH / Mini WH absorbs asteroids directly and grows
                  if (body.singularityForm !== 'none') {
                    body.cosmicMass += Math.round(st.mass * 30 + st.scale * 22);
                    if (st.scale >= 0.85 || !st.isBelt) {
                      body.singularityAbsorbed += 1;
                    }
                    advanceSingularityTierIfNeeded(body);
                    emitCosmicDustCloud(st.pos, st.vel, st.classIndex, 8, 0.3, 1.3, 0.22);
                    hideAsteroidSlot(st);
                    customListChanged = true;
                    break;
                  }

                  _vec3B.copy(_vec3A).multiplyScalar(-invD); // outward normal from planet
                  st.pos.copy(body.pos).addScaledVector(_vec3B, hitDist + 0.05);

                  _vec3C.copy(st.vel).sub(body.vel);
                  const vDot = _vec3C.dot(_vec3B);
                  if (vDot < 0) {
                    const mRatio = Math.min(st.mass / Math.max(body.mass, 0.4), 0.35);
                    st.vel.addScaledVector(_vec3B, -1.72 * vDot);
                    body.vel.addScaledVector(_vec3B, 1.35 * vDot * mRatio);
                    body.spinSpeed = THREE.MathUtils.clamp(
                      body.spinSpeed + (Math.random() - 0.5) * mRatio * 0.65,
                      -0.75,
                      0.75,
                    );
                    st.rotSpeedX += (Math.random() - 0.5) * 3.0;
                    st.rotSpeedY += (Math.random() - 0.5) * 3.0;

                    const relImpact = Math.abs(vDot);
                    if (relImpact > 1.8) {
                      emitCollisionBurst(st.pos, 1.0, 0.78, 0.4, 10, 4.0, 0.4);
                    }

                    const heavyAstHit =
                      (relImpact > 2.4 && st.scale >= 1.05) || (!st.isBelt && relImpact > 1.35);
                    if (heavyAstHit && body.collisionCooldown <= 0) {
                      body.collisionCooldown = 0.24;
                      body.collisionHits += relImpact > 4.2 ? 2 : 1;
                      collisionTotal += 1;

                      if (body.collisionHits >= body.maxHits) {
                        if (body.isHostStar) {
                          ejectHostSatellites(body, st.pos);
                        }
                        triggerExplosion(body.pos, Math.max(body.radius * 1.45, 1.0), {
                          coreHex: 0xfff5d6,
                          midHex: 0xff6b1a,
                          edgeHex: 0x6b1108,
                          shockHex: 0xff9f43,
                          debrisCount: 28,
                          sparkCount: 165,
                          flashPower: 135,
                          duration: 1.25,
                        });
                        if (followBodyId === body.id) stopFollowing();
                        if (config.respawnOnAbsorb) {
                          body.absorbedTimer = 1.6;
                          body.group.visible = false;
                          body.trailLine.visible = false;
                          body.localOrbitRing.visible = false;
                          body.hostStarId = null;
                          refreshBodyCatalogInfo(body);
                        } else {
                          body.permanentlyAbsorbed = true;
                          body.group.visible = false;
                          body.trailLine.visible = false;
                          body.localOrbitRing.visible = false;
                          body.hostStarId = null;
                          if (body.isCustom) {
                            const bIdx = dynamicBodies.indexOf(body);
                            if (bIdx >= 0) dynamicBodies.splice(bIdx, 1);
                            disposeCustomBody(body);
                          } else {
                            refreshBodyCatalogInfo(body);
                          }
                        }
                        shatterAsteroid(st, st.pos, relImpact, true);
                      } else {
                        refreshBodyCatalogInfo(body);
                      }

                      customListChanged = true;
                      emitStats();
                      if (st.absorbed) break;
                    }

                    // Asteroid structural wear & shatter/dust pulverization from planet/star impact
                    if (!st.absorbed && relImpact > 1.35 && st.hitCooldown <= 0) {
                      const isHotStar = body.isHostStar || body.evolutionStage >= 3;
                      st.hitCooldown = 0.2;
                      st.hits += isHotStar || relImpact > 3.8 ? 2 : 1;
                      emitCosmicDustCloud(st.pos, st.vel, st.classIndex, 6, 0.25, 1.4, 0.22);
                      if (st.hits >= st.maxHits || isHotStar) {
                        shatterAsteroid(st, st.pos, relImpact, isHotStar || relImpact > 4.4);
                        break;
                      }
                    }
                  }
                }
              }
            }
          }

          if (st.absorbed) continue;

          st.pos.addScaledVector(st.vel, clampedStep);

          const dist1 = _vec3A.copy(st.pos).sub(bh1Pos).length();
          let inAnyDiskHeat =
            centralDiskShowVal &&
            dist1 < DISK_THERMAL_RADIUS * currentBhScale &&
            Math.abs(st.pos.y - bh1Pos.y) < 1.15 * currentBhScale;
          if (!inAnyDiskHeat && hasBinaryCompanion && bh2Cfg.showDisk) {
            _vec3B.copy(st.pos).sub(bh2Pos);
            const r2 = Math.hypot(_vec3B.x, _vec3B.z);
            inAnyDiskHeat =
              Math.abs(_vec3B.y) < 1.45 * bh2ScaleTotal && r2 < DISK_THERMAL_RADIUS * bh2ScaleTotal;
          }
          if (!inAnyDiskHeat) {
            for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
              const cbh = customBlackHoles[cIdx];
              _vec3B.copy(st.pos).sub(cbh.pos);
              const rC = Math.hypot(_vec3B.x, _vec3B.z);
              if (
                Math.abs(_vec3B.y) < 1.35 * cbh.settings.size &&
                rC < DISK_THERMAL_RADIUS * cbh.settings.size
              ) {
                inAnyDiskHeat = true;
                break;
              }
            }
          }
          if (!inAnyDiskHeat) {
            for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
              const cBh3 = cinematicBlackHoles[cIdx];
              if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
              _vec3B.copy(st.pos).sub(cBh3.pos);
              const r3 = Math.hypot(_vec3B.x, _vec3B.z);
              if (
                Math.abs(_vec3B.y) < 1.35 * cBh3.config.size &&
                r3 < DISK_THERMAL_RADIUS * cBh3.config.size
              ) {
                inAnyDiskHeat = true;
                break;
              }
            }
          }

          // Intense thermal friction inside any Black Hole accretion disk erodes asteroids into cosmic dust
          // Rate and tangential swirl scale proportionally with independent diskRotationSpeed
          if (inAnyDiskHeat) {
            if (dist1 > 0.4 && centralDiskRotVal > 1.05) {
              const astSwirl = (centralDiskRotVal - 1.0) * 0.55;
              st.vel.x += (-_vec3A.z / dist1) * astSwirl * clampedStep;
              st.vel.z += (_vec3A.x / dist1) * astSwirl * clampedStep;
            }
            if (st.hitCooldown <= 0) {
              st.hitCooldown = THREE.MathUtils.clamp(0.55 / Math.max(centralDiskRotVal, 0.25), 0.14, 1.8);
              st.hits += centralDiskRotVal >= 2.2 ? 2 : 1;
              emitCosmicDustCloud(st.pos, st.vel, st.classIndex, 4, 0.22, 1.2, 0.22);
              if (st.hits >= st.maxHits) {
                shatterAsteroid(st, st.pos, 3.6, st.isFragment || st.scale < 0.75);
                continue;
              }
            }
          }

          let minD = dist1;
          let cap = HORIZON_CAPTURE_BASE * currentBhScale;
          if (hasBinaryCompanion) {
            const dist2 = _vec3B.copy(st.pos).sub(bh2Pos).length();
            if (dist2 < minD) {
              minD = dist2;
              cap = rBh2Eff * 1.04;
            }
          }
          for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
            const cbh = customBlackHoles[cIdx];
            const distC = _vec3B.copy(st.pos).sub(cbh.pos).length();
            const capC = cbh.baseHorizonRadius * cbh.settings.size * 1.04;
            if (distC < minD) {
              minD = distC;
              cap = capC;
            }
          }
          for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
            const cBh3 = cinematicBlackHoles[cIdx];
            if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
            const dist3 = _vec3B.copy(st.pos).sub(cBh3.pos).length();
            const cap3 = cBh3.baseHorizonRadius * cBh3.config.size * 1.04;
            if (dist3 < minD) {
              minD = dist3;
              cap = cap3;
            }
          }

          if (minD < cap * 4.2) {
            gravCometHeat = Math.max(
              gravCometHeat,
              THREE.MathUtils.clamp(1.0 - (minD - cap) / Math.max(cap * 3.2, 0.5), 0.28, 1.0),
            );
          }

          if (gravCometHeat > 0.25 && activeDelta > 0 && st.vel.lengthSq() > 0.2) {
            const emitProb = Math.min(0.85, 0.32 + gravCometHeat * 0.52);
            if (Math.random() < emitProb) {
              _vec3B.copy(st.vel).normalize();
              const tailCount = gravCometHeat > 0.65 ? 2 : 1;
              for (let ct = 0; ct < tailCount; ct++) {
                emitSpark(
                  st.pos.x - _vec3B.x * (0.14 + ct * 0.16) + (Math.random() - 0.5) * 0.08,
                  st.pos.y - _vec3B.y * (0.14 + ct * 0.16) + (Math.random() - 0.5) * 0.08,
                  st.pos.z - _vec3B.z * (0.14 + ct * 0.16) + (Math.random() - 0.5) * 0.08,
                  -_vec3B.x * (2.6 + gravCometHeat * 3.2) + (Math.random() - 0.5) * 0.7,
                  -_vec3B.y * (2.6 + gravCometHeat * 3.2) + (Math.random() - 0.5) * 0.7,
                  -_vec3B.z * (2.6 + gravCometHeat * 3.2) + (Math.random() - 0.5) * 0.7,
                  1.0,
                  0.52 + gravCometHeat * 0.38,
                  0.16 + gravCometHeat * 0.25,
                  0.26 + gravCometHeat * 0.22,
                  0.14 + gravCometHeat * 0.12,
                );
              }
            }
          }

          if (minD <= cap || dist1 > 1150) {
            if (minD <= cap) {
              emitCosmicDustCloud(st.pos, st.vel, st.classIndex, 10, 0.35, 1.4, 0.24);
            }
            if (st.isBelt && config.respawnOnAbsorb) {
              resetSingleAsteroid(st, true);
            } else {
              hideAsteroidSlot(st);
              continue;
            }
          }
        }

        activeAsteroids.push(st);
      }

      inAsteroidTickLoop = false;
      for (let i = 0; i < asteroidTotal; i++) {
        asteroidStates[i].justSpawned = false;
      }

      // Pairwise Asteroid-to-Asteroid Collisions, Fracture & Cosmic Dust Pulverization
      for (let i = 0; i < activeAsteroids.length; i++) {
        const a = activeAsteroids[i];
        if (a.absorbed) continue;
        const radA = 0.22 * a.scale;
        for (let j = i + 1; j < activeAsteroids.length; j++) {
          const b = activeAsteroids[j];
          if (b.absorbed) continue;
          const minAstDist = radA + 0.22 * b.scale;
          _vec3A.copy(b.pos).sub(a.pos);
          const dSq = _vec3A.lengthSq();
          if (dSq < minAstDist * minAstDist && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            const invD = 1.0 / d;
            _vec3B.copy(_vec3A).multiplyScalar(invD);
            const overlap = minAstDist - d;
            const totalM = a.mass + b.mass;
            a.pos.addScaledVector(_vec3B, -overlap * (b.mass / totalM));
            b.pos.addScaledVector(_vec3B, overlap * (a.mass / totalM));

            _vec3C.copy(b.vel).sub(a.vel);
            const vn = _vec3C.dot(_vec3B);
            if (vn < 0) {
              const imp = (-(1 + 0.72) * vn) / (1 / a.mass + 1 / b.mass);
              a.vel.addScaledVector(_vec3B, -imp / a.mass);
              b.vel.addScaledVector(_vec3B, imp / b.mass);
              a.rotSpeedX += 0.9;
              b.rotSpeedY -= 0.9;

              const impactMag = Math.abs(vn);
              _contactPt.copy(a.pos).lerp(b.pos, 0.5);
              if (impactMag > 1.2 && Math.random() < 0.45) {
                emitCollisionBurst(_contactPt, 0.95, 0.85, 0.65, 6, 2.8, 0.32);
                emitCosmicDustCloud(_contactPt, a.vel, a.classIndex, 4, 0.2, 1.15, 0.2);
              }

              if (impactMag > 0.68) {
                const dmg = impactMag > 3.1 ? 2 : 1;
                if (a.hitCooldown <= 0) {
                  a.hitCooldown = 0.2;
                  a.hits += dmg;
                }
                if (b.hitCooldown <= 0) {
                  b.hitCooldown = 0.2;
                  b.hits += dmg;
                }

                if (a.hits >= a.maxHits) {
                  shatterAsteroid(a, _contactPt, impactMag, impactMag > 4.6);
                }
                if (b.hits >= b.maxHits) {
                  shatterAsteroid(b, _contactPt, impactMag, impactMag > 4.6);
                }
                if (a.absorbed) break;
              }
            }
          }
        }

        if (a.absorbed) continue;
        _euler.set(a.rotX, a.rotY, a.rotZ);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(a.scale);
        _mat4.compose(a.pos, _quat, _scaleVec);
        astMeshes[a.classIndex].setMatrixAt(a.instanceIndex, _mat4);
      }

      astMeshes.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
      });

      if (customListChanged) {
        notifyCustomCatalog();
        customListChanged = false;
      }
    } else if (astVisibilityChanged) {
      for (let i = 0; i < asteroidTotal; i++) {
        const st = asteroidStates[i];
        if (!st.isBelt) continue;
        const showThis = asteroidsVisible && !st.absorbed;
        if (showThis) {
          _euler.set(st.rotX, st.rotY, st.rotZ);
          _quat.setFromEuler(_euler);
          _scaleVec.setScalar(st.scale);
        } else {
          _scaleVec.setScalar(0.0001);
        }
        _mat4.compose(st.pos, _quat, _scaleVec);
        astMeshes[st.classIndex].setMatrixAt(st.instanceIndex, _mat4);
      }
      astMeshes.forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
      });
    }

    // -----------------------------------------------------------------------
    // Update GPU Sparks, Swirling Cosmic Dust, Shockwave Rings, Fireballs & Debris
    // -----------------------------------------------------------------------
    cosmicDustMat.uniforms.uTime.value = simElapsed;
    let anyDustAlive = false;
    const dustStep = activeDelta > 0 ? activeDelta : 0;
    const dustCap1Sq = Math.pow(horizonRadius * currentBhScale * 0.94, 2);
    const dustCap2Sq = hasBinaryCompanion ? Math.pow(rBh2Eff * 0.94, 2) : -1;

    for (let i = 0; i < COSMIC_DUST_POOL_SIZE; i++) {
      if (cosmicDustAge[i] < cosmicDustMaxAge[i]) {
        anyDustAlive = true;
        if (dustStep > 0) {
          cosmicDustAge[i] += dustStep;
          const lifeRatio = cosmicDustAge[i] / cosmicDustMaxAge[i];

          _vec3A.set(
            bh1Pos.x - cosmicDustPos[i * 3],
            bh1Pos.y - cosmicDustPos[i * 3 + 1],
            bh1Pos.z - cosmicDustPos[i * 3 + 2],
          );
          const rawD1Sq = _vec3A.lengthSq();
          let swallowedByBh = rawD1Sq <= dustCap1Sq;

          const dSq = Math.max(rawD1Sq, 5.0);
          const d = Math.sqrt(dSq);
          const pull = (MU_GRAVITY * 0.24 * currentBhScale) / dSq;
          cosmicDustVel[i * 3] += (_vec3A.x / d) * pull * dustStep;
          cosmicDustVel[i * 3 + 1] += (_vec3A.y / d) * pull * dustStep;
          cosmicDustVel[i * 3 + 2] += (_vec3A.z / d) * pull * dustStep;

          if (!swallowedByBh && dustCap2Sq > 0) {
            _vec3B.set(
              bh2Pos.x - cosmicDustPos[i * 3],
              bh2Pos.y - cosmicDustPos[i * 3 + 1],
              bh2Pos.z - cosmicDustPos[i * 3 + 2],
            );
            const rawD2Sq = _vec3B.lengthSq();
            if (rawD2Sq <= dustCap2Sq) {
              swallowedByBh = true;
            } else {
              const d2Sq = Math.max(rawD2Sq, 4.0);
              const d2 = Math.sqrt(d2Sq);
              const pull2 =
                (MU_GRAVITY * 0.2 * bh2ScaleTotal * bh2Cfg.massRatio * Math.max(bh2Cfg.gravityStrength, 0.4)) /
                d2Sq;
              cosmicDustVel[i * 3] += (_vec3B.x / d2) * pull2 * dustStep;
              cosmicDustVel[i * 3 + 1] += (_vec3B.y / d2) * pull2 * dustStep;
              cosmicDustVel[i * 3 + 2] += (_vec3B.z / d2) * pull2 * dustStep;
            }
          }

          if (!swallowedByBh) {
            for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
              const cbh = customBlackHoles[cIdx];
              const capCSq = Math.pow(cbh.baseHorizonRadius * cbh.settings.size * 0.94, 2);
              _vec3B.set(
                cbh.pos.x - cosmicDustPos[i * 3],
                cbh.pos.y - cosmicDustPos[i * 3 + 1],
                cbh.pos.z - cosmicDustPos[i * 3 + 2],
              );
              const rawDCSq = _vec3B.lengthSq();
              if (rawDCSq <= capCSq) {
                swallowedByBh = true;
                break;
              }
              const dCSq = Math.max(rawDCSq, 4.0);
              const dC = Math.sqrt(dCSq);
              const pullC = (MU_GRAVITY * 0.2 * cbh.settings.size * cbh.settings.massRatio) / dCSq;
              cosmicDustVel[i * 3] += (_vec3B.x / dC) * pullC * dustStep;
              cosmicDustVel[i * 3 + 1] += (_vec3B.y / dC) * pullC * dustStep;
              cosmicDustVel[i * 3 + 2] += (_vec3B.z / dC) * pullC * dustStep;
            }
          }

          if (!swallowedByBh) {
            for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
              const cBh3 = cinematicBlackHoles[cIdx];
              if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
              const cap3Sq = Math.pow(cBh3.baseHorizonRadius * cBh3.config.size * 0.94, 2);
              _vec3B.set(
                cBh3.pos.x - cosmicDustPos[i * 3],
                cBh3.pos.y - cosmicDustPos[i * 3 + 1],
                cBh3.pos.z - cosmicDustPos[i * 3 + 2],
              );
              const rawD3Sq = _vec3B.lengthSq();
              if (rawD3Sq <= cap3Sq) {
                swallowedByBh = true;
                break;
              }
              const d3Sq = Math.max(rawD3Sq, 4.0);
              const d3 = Math.sqrt(d3Sq);
              const pull3 =
                (MU_GRAVITY * 0.2 * cBh3.config.size * cBh3.config.massRatio * cBh3.config.gravityStrength) /
                d3Sq;
              cosmicDustVel[i * 3] += (_vec3B.x / d3) * pull3 * dustStep;
              cosmicDustVel[i * 3 + 1] += (_vec3B.y / d3) * pull3 * dustStep;
              cosmicDustVel[i * 3 + 2] += (_vec3B.z / d3) * pull3 * dustStep;
            }
          }

          if (swallowedByBh) {
            cosmicDustAge[i] = cosmicDustMaxAge[i];
            cosmicDustPos[i * 3 + 1] = 9999;
            cosmicDustAlphas[i] = 0;
            continue;
          }

          const drag = Math.max(0, 1 - dustStep * 0.18);
          cosmicDustVel[i * 3] *= drag;
          cosmicDustVel[i * 3 + 1] *= drag;
          cosmicDustVel[i * 3 + 2] *= drag;

          cosmicDustPos[i * 3] += cosmicDustVel[i * 3] * dustStep;
          cosmicDustPos[i * 3 + 1] += cosmicDustVel[i * 3 + 1] * dustStep;
          cosmicDustPos[i * 3 + 2] += cosmicDustVel[i * 3 + 2] * dustStep;

          const fadeIn = Math.min(lifeRatio / 0.08, 1.0);
          const fadeOut = Math.pow(Math.max(0, 1 - lifeRatio), 1.35);
          cosmicDustAlphas[i] = 0.68 * fadeIn * fadeOut;

          if (cosmicDustAge[i] >= cosmicDustMaxAge[i]) {
            cosmicDustPos[i * 3 + 1] = 9999;
            cosmicDustAlphas[i] = 0;
          }
        }
      }
    }
    if (anyDustAlive && dustStep > 0) {
      cosmicDustGeo.attributes.position.needsUpdate = true;
      cosmicDustGeo.attributes.aAlpha.needsUpdate = true;
    }

    // Update Regional Non-Uniform Dust Clouds (Free Drift + Variable Planet/BH Gravity Attraction)
    regionDustMat.uniforms.uTime.value = simElapsed;
    let anyRegionDustAlive = false;
    let regionDustCatalogDirty = false;
    const regBhPullFactor = config.gravityEnabled ? config.gravityStrength * 0.42 : 0.08;
    const regBodyPullScale = config.planetMutualGravity ? config.planetGravityScale : 0.48;

    for (let i = 0; i < REGION_DUST_POOL_SIZE; i++) {
      if (regionDustAge[i] < regionDustMaxAge[i]) {
        anyRegionDustAlive = true;
        if (dustStep > 0) {
          regionDustAge[i] += dustStep;
          const lifeRatio = regionDustAge[i] / regionDustMaxAge[i];
          const mob = regionDustMobility[i];

          let px = regionDustPos[i * 3];
          let py = regionDustPos[i * 3 + 1];
          let pz = regionDustPos[i * 3 + 2];
          let vx = regionDustVel[i * 3];
          let vy = regionDustVel[i * 3 + 1];
          let vz = regionDustVel[i * 3 + 2];

          let swallowed = false;
          let pulledForceSum = 0;

          // 1. Primary Black Hole BH1 pull (slow when gravity off/near, fast when gravity strong/close)
          const dx1 = bh1Pos.x - px;
          const dy1 = bh1Pos.y - py;
          const dz1 = bh1Pos.z - pz;
          const rawD1Sq = dx1 * dx1 + dy1 * dy1 + dz1 * dz1;
          if (rawD1Sq <= dustCap1Sq) {
            swallowed = true;
          } else {
            const d1 = Math.sqrt(Math.max(rawD1Sq, 4.0));
            const bhRangeMult = config.gravityEnabled || d1 < 28.0 * currentBhScale ? 1.0 : 0.08;
            const pull1 =
              ((MU_GRAVITY * regBhPullFactor * bhRangeMult * currentBhScale * mob) / Math.max(rawD1Sq, 6.0));
            vx += (dx1 / d1) * pull1 * dustStep;
            vy += (dy1 / d1) * pull1 * dustStep;
            vz += (dz1 / d1) * pull1 * dustStep;
            pulledForceSum += pull1;
            if (d1 < 18.0 * currentBhScale && (config.gravityEnabled || d1 < 12.0)) {
              const swirl = pull1 * 0.28;
              vx += (-dz1 / d1) * swirl * dustStep;
              vz += (dx1 / d1) * swirl * dustStep;
            }
          }

          // 2. Binary Companion Black Hole BH2 pull
          if (!swallowed && dustCap2Sq > 0) {
            const dx2 = bh2Pos.x - px;
            const dy2 = bh2Pos.y - py;
            const dz2 = bh2Pos.z - pz;
            const rawD2Sq = dx2 * dx2 + dy2 * dy2 + dz2 * dz2;
            if (rawD2Sq <= dustCap2Sq) {
              swallowed = true;
            } else {
              const d2 = Math.sqrt(Math.max(rawD2Sq, 4.0));
              const pull2 =
                (MU_GRAVITY * regBhPullFactor * bh2ScaleTotal * bh2Cfg.massRatio * Math.max(bh2Cfg.gravityStrength, 0.4) * mob) /
                Math.max(rawD2Sq, 5.0);
              vx += (dx2 / d2) * pull2 * dustStep;
              vy += (dy2 / d2) * pull2 * dustStep;
              vz += (dz2 / d2) * pull2 * dustStep;
              pulledForceSum += pull2;
            }
          }

          // 3. Custom Click-Spawned Black Holes & Interactive BH3 pull
          if (!swallowed) {
            for (let cIdx = 0; cIdx < customBlackHoles.length; cIdx++) {
              const cbh = customBlackHoles[cIdx];
              const capCSq = Math.pow(cbh.baseHorizonRadius * cbh.settings.size * 0.94, 2);
              const dxc = cbh.pos.x - px;
              const dyc = cbh.pos.y - py;
              const dzc = cbh.pos.z - pz;
              const rawDCSq = dxc * dxc + dyc * dyc + dzc * dzc;
              if (rawDCSq <= capCSq) {
                swallowed = true;
                break;
              }
              const dC = Math.sqrt(Math.max(rawDCSq, 4.0));
              const pullC =
                (MU_GRAVITY * 0.36 * cbh.settings.gravityStrength * cbh.settings.size * cbh.settings.massRatio * mob) /
                Math.max(rawDCSq, 5.0);
              vx += (dxc / dC) * pullC * dustStep;
              vy += (dyc / dC) * pullC * dustStep;
              vz += (dzc / dC) * pullC * dustStep;
              pulledForceSum += pullC;
              if (dC < 16.0 * cbh.settings.size) {
                const swirlC = pullC * 0.32;
                vx += (-dzc / dC) * swirlC * dustStep;
                vz += (dxc / dC) * swirlC * dustStep;
              }
            }
          }
          if (!swallowed) {
            for (let cIdx = 0; cIdx < cinematicBlackHoles.length; cIdx++) {
              const cBh3 = cinematicBlackHoles[cIdx];
              if (cBh3.isPrimary || !cBh3.config.visible || !cBh3.config.interactionEnabled) continue;
              const cap3Sq = Math.pow(cBh3.baseHorizonRadius * cBh3.config.size * 0.94, 2);
              const dx3 = cBh3.pos.x - px;
              const dy3 = cBh3.pos.y - py;
              const dz3 = cBh3.pos.z - pz;
              const rawD3Sq = dx3 * dx3 + dy3 * dy3 + dz3 * dz3;
              if (rawD3Sq <= cap3Sq) {
                swallowed = true;
                break;
              }
              const d3 = Math.sqrt(Math.max(rawD3Sq, 4.0));
              const pull3 =
                (MU_GRAVITY * 0.36 * cBh3.config.gravityStrength * cBh3.config.size * cBh3.config.massRatio * mob) /
                Math.max(rawD3Sq, 5.0);
              vx += (dx3 / d3) * pull3 * dustStep;
              vy += (dy3 / d3) * pull3 * dustStep;
              vz += (dz3 / d3) * pull3 * dustStep;
              pulledForceSum += pull3;
              if (d3 < 16.0 * cBh3.config.size) {
                const swirl3 = pull3 * 0.32;
                vx += (-dz3 / d3) * swirl3 * dustStep;
                vz += (dx3 / d3) * swirl3 * dustStep;
              }
            }
          }

          // 4. Planets, Host Stars, and Mini-BH/WH pull (speed depends on body mass & gravity scale)
          if (!swallowed) {
            for (let bIdx = 0; bIdx < activeDynamicList.length; bIdx++) {
              const body = activeDynamicList[bIdx];
              if (body.permanentlyAbsorbed || body.absorbedTimer > 0) continue;
              const dxb = body.pos.x - px;
              const dyb = body.pos.y - py;
              const dzb = body.pos.z - pz;
              const pullMaxR =
                Math.max(8.5, body.radius * 9.5 + Math.sqrt(body.mass) * 3.8) +
                (body.singularityForm !== 'none' ? 14.0 : 0);
              if (Math.abs(dxb) > pullMaxR || Math.abs(dyb) > pullMaxR || Math.abs(dzb) > pullMaxR) continue;
              const dBSq = dxb * dxb + dyb * dyb + dzb * dzb;
              if (dBSq > pullMaxR * pullMaxR) continue;

              const capBSq = Math.pow(body.radius * 0.94, 2);
              if (dBSq <= capBSq) {
                swallowed = true;
                if (body.singularityForm !== 'none' || body.isHostStar || body.evolutionStage >= 3) {
                  if (Math.random() < 0.25) {
                    body.cosmicMass += 1;
                    if (advanceSingularityTierIfNeeded(body)) {
                      regionDustCatalogDirty = true;
                    }
                  }
                }
                if (Math.random() < 0.08) {
                  emitSpark(
                    px,
                    py,
                    pz,
                    vx * 0.2,
                    vy * 0.2,
                    vz * 0.2,
                    regionDustCol[i * 3],
                    regionDustCol[i * 3 + 1],
                    regionDustCol[i * 3 + 2],
                    0.42,
                    0.34,
                  );
                }
                break;
              }

              const dB = Math.sqrt(Math.max(dBSq, 0.2));
              const singMult = body.singularityForm !== 'none' ? 2.85 : body.isHostStar ? 1.45 : 1.0;
              const pullB =
                (0.75 * regBodyPullScale * body.mass * singMult * mob) / (dBSq + 0.65);
              vx += (dxb / dB) * pullB * dustStep;
              vy += (dyb / dB) * pullB * dustStep;
              vz += (dzb / dB) * pullB * dustStep;
              pulledForceSum += pullB;

              if (dB < body.radius * 4.5) {
                const swirlB = pullB * 0.26;
                vx += (-dzb / dB) * swirlB * dustStep;
                vz += (dxb / dB) * swirlB * dustStep;
              }
            }
          }

          if (swallowed) {
            regionDustAge[i] = regionDustMaxAge[i];
            regionDustPos[i * 3 + 1] = 9999;
            regionDustAlphas[i] = 0;
            continue;
          }

          // Preserve cohesive free-drifting motion when unperturbed, gently swirl with cosmic curl
          const damp = pulledForceSum > 0.3 ? Math.max(0, 1 - dustStep * 0.14) : Math.max(0, 1 - dustStep * 0.02);
          vx *= damp;
          vy *= damp;
          vz *= damp;

          if (pulledForceSum < 0.18) {
            const ph = regionDustPhases[i];
            vx += Math.sin(simElapsed * 0.35 + ph) * 0.04 * dustStep;
            vz += Math.cos(simElapsed * 0.32 + ph * 1.3) * 0.04 * dustStep;
          }

          px += vx * dustStep;
          py += vy * dustStep;
          pz += vz * dustStep;

          regionDustVel[i * 3] = vx;
          regionDustVel[i * 3 + 1] = vy;
          regionDustVel[i * 3 + 2] = vz;
          regionDustPos[i * 3] = px;
          regionDustPos[i * 3 + 1] = py;
          regionDustPos[i * 3 + 2] = pz;

          const fadeIn = Math.min(lifeRatio / 0.018, 1.0);
          const fadeOut = lifeRatio > 0.78 ? Math.pow(Math.max(0, (1.0 - lifeRatio) / 0.22), 1.4) : 1.0;
          regionDustAlphas[i] = regionDustBaseAlpha[i] * fadeIn * fadeOut;

          if (regionDustAge[i] >= regionDustMaxAge[i] || px * px + py * py + pz * pz > 1600000) {
            regionDustAge[i] = regionDustMaxAge[i];
            regionDustPos[i * 3 + 1] = 9999;
            regionDustAlphas[i] = 0;
          }
        }
      }
    }
    if (anyRegionDustAlive && dustStep > 0) {
      regionDustGeo.attributes.position.needsUpdate = true;
      regionDustGeo.attributes.aAlpha.needsUpdate = true;
    }
    if (regionDustCatalogDirty) {
      notifyCustomCatalog();
    }

    lastCosmicDustAlive = anyDustAlive;
    lastRegionDustAlive = anyRegionDustAlive;
    if (activeDelta > 0) {
      updateCivilizationsAndFleets(activeDelta, simElapsed, activeDynamicList);
    }
    const pilotDt = config.paused ? 0 : Math.min(delta, 0.05);
    if (pilotDt > 0 || !config.pilotMode) {
      updatePlayerShipAndProjectiles(pilotDt, simElapsed);
    }
    if (lensFlareGroup.visible) {
      const flareScale = 22 * Math.max(0.85, Math.min(2.1, mainGlowExt * 0.72 + mainLensInt * 0.28));
      bhFlareRing.scale.set(flareScale, flareScale, 1);
      bhFlareStar.scale.set(flareScale * 0.98, flareScale * 0.98, 1);
      const lensFade = Math.min(0.26, 0.16 + mainLensInt * 0.025);
      flareRingMat.opacity = lensFade;
      flareStarMat.opacity = Math.min(0.46, 0.30 + mainLensInt * 0.04);
      bhFlareRing.material.rotation = simElapsed * 0.08;
    }
    const fighterBoost = fighterSystem.update(delta, simElapsed, camera, config.fighterMode, config.paused);
    if (motionBlurPass) {
      motionBlurPass.uniforms.uBoostAmount.value =
        config.fighterMode && config.graphicsQuality === 'ultra' ? fighterBoost : 0.0;
    }

    let anySparkAlive = false;
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      if (sparkAge[i] < sparkMaxAge[i]) {
        anySparkAlive = true;
        sparkAge[i] += delta;
        const lifeRatio = Math.max(0, 1 - sparkAge[i] / sparkMaxAge[i]);

        // Subtle space drag + BH1 gravitational pull for swirling spark trails
        const drag = Math.max(0, 1 - delta * 1.15);
        sparkVel[i * 3] *= drag;
        sparkVel[i * 3 + 1] *= drag;
        sparkVel[i * 3 + 2] *= drag;

        sparkPos[i * 3] += sparkVel[i * 3] * delta;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * delta;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * delta;

        sparkHeats[i] = Math.pow(lifeRatio, 1.35);

        if (sparkAge[i] >= sparkMaxAge[i]) {
          sparkPos[i * 3 + 1] = 9999;
          sparkHeats[i] = 0;
        }
      }
    }
    if (anySparkAlive) {
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.aHeat.needsUpdate = true;
    }

    for (const sw of shockwavePool) {
      if (!sw.active) continue;
      sw.age += delta;
      const t = sw.age / sw.maxAge;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const s = 0.25 + (1 - Math.pow(1 - t, 3.0)) * sw.maxScale;
        sw.mesh.scale.setScalar(s);
        sw.mesh.rotation.z += delta * 0.45;
        sw.mat.uniforms.uProgress.value = t;
      }
    }

    for (const exp of explosionPool) {
      if (!exp.active) continue;
      exp.age += delta;
      const t = exp.age / exp.maxAge;
      if (t >= 1) {
        exp.active = false;
        exp.mesh.visible = false;
      } else {
        const easeOut = 1 - Math.pow(1 - t, 2.5);
        exp.mesh.scale.setScalar(0.35 + easeOut * exp.maxRadius);
        exp.mat.uniforms.uProgress.value = t;
      }
    }

    for (let i = 0; i < NOVA_BLAST_POOL_SIZE; i++) {
      const nb = novaBlastPool[i];
      if (!nb.active) continue;
      nb.age += delta;
      const t = nb.age / nb.maxAge;
      if (t >= 1) {
        nb.active = false;
        nb.group.visible = false;
      } else {
        const easeCore = 1 - Math.pow(1 - t, 3.6);
        const easeCorona = 1 - Math.pow(1 - t, 2.8);
        const easeRing = 1 - Math.pow(1 - t, 2.4);

        nb.coreMesh.scale.setScalar(0.35 + easeCore * nb.maxRadius * 0.72);
        nb.coreMesh.rotation.y += delta * 0.45;
        nb.coreMat.uniforms.uProgress.value = t;

        nb.coronaMesh.scale.setScalar(0.45 + easeCorona * nb.maxRadius * 1.18);
        nb.coronaMat.uniforms.uProgress.value = t;

        nb.eqRingMesh.scale.setScalar(0.5 + easeRing * nb.maxRadius * 1.55);
        nb.eqRingMesh.rotation.z += delta * 0.9;
        nb.eqRingMat.uniforms.uProgress.value = t;

        nb.polarRingMesh.scale.setScalar(0.42 + easeRing * nb.maxRadius * 1.28);
        nb.polarRingMesh.rotation.z -= delta * 1.1;
        nb.polarRingMat.uniforms.uProgress.value = t;

        const flashPeak = t < 0.14 ? t / 0.14 : Math.max(0, 1.0 - (t - 0.14) / 0.45);
        nb.flashMat.opacity = 0.85 * Math.pow(flashPeak, 1.4);
        nb.flashSprite.scale.setScalar(nb.maxRadius * (0.85 + flashPeak * 0.65));
      }
    }

    let anyDebrisAlive = false;
    for (let i = 0; i < DEBRIS_POOL_SIZE; i++) {
      const db = debrisPool[i];
      if (!db.active) continue;
      anyDebrisAlive = true;
      db.age += delta;
      const t = db.age / db.maxAge;
      if (t >= 1) {
        db.active = false;
        _scaleVec.setScalar(0.0001);
        db.pos.set(0, 9999, 0);
        _mat4.compose(db.pos, _quat, _scaleVec);
        debrisMesh.setMatrixAt(i, _mat4);
      } else {
        // Gravity pull toward BH1
        _vec3A.copy(bh1Pos).sub(db.pos);
        const dSq = Math.max(_vec3A.lengthSq(), 4.5);
        const gPull = (MU_GRAVITY * 0.35 * currentBhScale) / dSq;
        db.vel.addScaledVector(_vec3A, (gPull / Math.sqrt(dSq)) * delta);
        db.pos.addScaledVector(db.vel, delta);

        db.rot.x += db.rotVel.x * delta;
        db.rot.y += db.rotVel.y * delta;
        db.rot.z += db.rotVel.z * delta;
        _euler.set(db.rot.x, db.rot.y, db.rot.z);
        _quat.setFromEuler(_euler);
        const fadeScale = db.baseScale * (1 - Math.pow(t, 2.6));
        _scaleVec.setScalar(Math.max(fadeScale, 0.01));
        _mat4.compose(db.pos, _quat, _scaleVec);
        debrisMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyDebrisAlive) {
      debrisMesh.instanceMatrix.needsUpdate = true;
    }

    galacticGroup.rotation.y = simElapsed * 0.0022;
    starfieldPoints.rotation.y = simElapsed * 0.0028;

    // -----------------------------------------------------------------------
    // Camera Control: Space Fighter vs Pilot 3rd-Person Chase vs Free-Fly 360° vs Orbit Follow
    // -----------------------------------------------------------------------
    const targetFov = config.fighterMode ? 54 + fighterBoost * 16 : config.pilotMode ? 50 : 42;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7.0, delta);
      camera.updateProjectionMatrix();
    }

    if (config.fighterMode) {
      // Camera already positioned smoothly by SpaceFighterSystem
    } else if (config.pilotMode) {
      // Smooth, lock-free 3rd-person chase camera synchronized with pilot physics step
      const camDt = pilotDt > 0 ? pilotDt : delta;
      if (pilotDt === 0 && (Math.abs(pilotDragYawPending) > 0.0001 || Math.abs(pilotDragPitchPending) > 0.0001)) {
        const dragYawStep = pilotDragYawPending * Math.min(1, delta * 22.0);
        const dragPitchStep = pilotDragPitchPending * Math.min(1, delta * 22.0);
        pilotDragYawPending -= dragYawStep;
        pilotDragPitchPending -= dragPitchStep;
        playerYaw += dragYawStep;
        playerPitch = THREE.MathUtils.clamp(playerPitch + dragPitchStep, -Math.PI * 0.42, Math.PI * 0.42);
        _playerEuler.set(playerPitch, playerYaw, 0, 'YXZ');
        _playerQuat.setFromEuler(_playerEuler);
        _playerBankQuat.setFromAxisAngle(_shipForward, playerBank);
        playerShipGroup.quaternion.copy(_playerQuat).multiply(_playerBankQuat);
      }

      playerCamYaw = THREE.MathUtils.damp(playerCamYaw, playerYaw, 14.5, camDt);
      playerCamPitch = THREE.MathUtils.damp(playerCamPitch, playerPitch, 14.5, camDt);
      _playerEuler.set(playerCamPitch, playerCamYaw, 0, 'YXZ');
      _playerCamQuat.setFromEuler(_playerEuler);
      _playerCamFwd.set(0, 0, 1).applyQuaternion(_playerCamQuat).normalize();
      _playerCamUp.set(0, 1, 0).applyQuaternion(_playerCamQuat).normalize();

      const isFortressCam = config.pilotShipClass === 'fortress';
      const rawTierCam = config.pilotSpeedTier ?? 2;
      const tierIdxCam = rawTierCam === 8 ? 5 : rawTierCam === 6 ? 4 : THREE.MathUtils.clamp(rawTierCam - 1, 0, 3);
      const maxTierSpd = [22.0, 40.0, 68.0, 110.0, 185.0, 275.0][tierIdxCam];
      const spdRatio = THREE.MathUtils.clamp(Math.abs(playerSpeed) / Math.max(maxTierSpd, 1), 0, 1);

      const cFortressLv = Math.min(20, playerFortressLevel);
      const cCruiserLv = Math.min(10, playerCruiserLevel);
      const targetCamDist = isFortressCam
        ? 23.0 + (cFortressLv - 1) * 0.72 + spdRatio * 2.6
        : 3.9 + (cCruiserLv - 1) * 0.14 + spdRatio * 0.72;
      const targetCamUp = isFortressCam
        ? 6.2 + (cFortressLv - 1) * 0.22
        : 1.02 + (cCruiserLv - 1) * 0.035;
      playerCamDistCurrent = THREE.MathUtils.damp(playerCamDistCurrent, targetCamDist, 9.0, camDt);
      playerCamUpCurrent = THREE.MathUtils.damp(playerCamUpCurrent, targetCamUp, 9.0, camDt);
      const lookAhead = isFortressCam ? 30.0 + (cFortressLv - 1) * 0.45 : 14.0;

      camera.position
        .copy(playerPos)
        .addScaledVector(_playerCamFwd, -playerCamDistCurrent)
        .addScaledVector(_playerCamUp, playerCamUpCurrent);
      _playerLookGoal
        .copy(playerPos)
        .addScaledVector(_playerCamFwd, lookAhead)
        .addScaledVector(_playerCamUp, isFortressCam ? -0.45 : -0.12);
      playerCamLookCurrent.copy(_playerLookGoal);
      camera.lookAt(_playerLookGoal);
    } else if (config.freeCameraMode) {
      applyFreeAnglesToCamera();
      _freeForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      _freeRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      _freeUp.set(0, 1, 0);

      _vec3A.set(0, 0, 0);
      if (pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp')) _vec3A.add(_freeForward);
      if (pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown')) _vec3A.sub(_freeForward);
      if (pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight')) _vec3A.add(_freeRight);
      if (pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft')) _vec3A.sub(_freeRight);
      if (pressedCodes.has('KeyE')) _vec3A.add(_freeUp);
      if (pressedCodes.has('KeyQ')) _vec3A.sub(_freeUp);

      const boostMult =
        pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight') ? 2.75 : 1.0;
      const moveSpeed = THREE.MathUtils.clamp(camera.position.length() * 0.95, 16.0, 280.0) * boostMult;
      if (_vec3A.lengthSq() > 0.001) {
        _vec3A.normalize().multiplyScalar(moveSpeed);
      }

      const velDamp = 10.0;
      _freeVel.x = THREE.MathUtils.damp(_freeVel.x, _vec3A.x, velDamp, delta);
      _freeVel.y = THREE.MathUtils.damp(_freeVel.y, _vec3A.y, velDamp, delta);
      _freeVel.z = THREE.MathUtils.damp(_freeVel.z, _vec3A.z, velDamp, delta);

      if (_freeVel.lengthSq() > 0.0001) {
        camera.position.addScaledVector(_freeVel, delta);
        clampCameraToCosmos();
      }
    } else {
      if (followBodyId) {
        let followObj: THREE.Object3D | null = null;
        let followRad = 1.0;

        if (followBodyId.startsWith('fleet:')) {
          const fId = followBodyId.slice(6);
          const fleet = activeFleets.find((fl) => fl.id === fId && fl.ships.length > 0);
          if (fleet) {
            const lead = fleet.ships.find((sh) => sh.isMothership) ?? fleet.ships[0];
            followObj = lead.mesh;
            followRad = Math.max(fleet.fleetScale * 3.8, 2.2);
          }
        } else if (followBodyId === 'blackhole2' && bh2Visible) {
          followObj = bh2RootGroup;
          followRad = bh2Radius * bh2ScaleTotal;
        } else if (followBodyId.startsWith('custom_bh_')) {
          const cbh = customBlackHoles.find((b) => b.id === followBodyId);
          if (cbh) {
            followObj = cbh.rootGroup;
            followRad = cbh.baseHorizonRadius * cbh.settings.size;
          }
        } else if (followBodyId === 'blackhole3' || followBodyId.startsWith('bh3_copy_')) {
          const cBh3 = cinematicBlackHoles.find((b) => b.id === followBodyId && b.rootGroup.visible);
          if (cBh3) {
            followObj = cBh3.rootGroup;
            followRad = cBh3.baseHorizonRadius * (cBh3.isPrimary ? currentBhScale : cBh3.config.size);
          }
        } else {
          const tb = dynamicBodies.find((b) => b.id === followBodyId);
          if (tb && tb.group.visible) {
            followObj = tb.group;
            const hasSats =
              tb.isHostStar && dynamicBodies.some((p) => p.group.visible && p.hostStarId === tb.id);
            followRad = hasSats ? Math.max(tb.radius, 2.3) : tb.radius;
          }
        }

        if (!followObj) {
          stopFollowing();
        } else {
          followObj.getWorldPosition(_targetWorldPos);

          if (cameraTransitionActive) {
            const closeDist = Math.max(followRad * 4.4 + 1.4, 2.8);
            _vec3B.set(-closeDist * 0.45, closeDist * 0.34, closeDist);
            _camGoalTarget.copy(_targetWorldPos);
            _camGoalPos.copy(_targetWorldPos).add(_vec3B);

            const lambda = 4.6;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, delta);

            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, delta);

            if (camera.position.distanceToSquared(_camGoalPos) < 0.01) {
              cameraTransitionActive = false;
            }
          } else if (hasPrevFollowPos) {
            _followDelta.copy(_targetWorldPos).sub(_prevFollowPos);
            camera.position.add(_followDelta);
            controls.target.add(_followDelta);
          }

          _prevFollowPos.copy(_targetWorldPos);
          hasPrevFollowPos = true;
        }
      } else if (cameraTransitionActive) {
        const lambda = 4.4;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, delta);

        if (
          camera.position.distanceToSquared(_camGoalPos) < 0.002 &&
          controls.target.distanceToSquared(_camGoalTarget) < 0.002
        ) {
          cameraTransitionActive = false;
        }
      }

      controls.update();
    }

    // Sync all lensing billboards & disk view projections AFTER final camera update to eliminate 1-frame jitter when orbiting/switching angles
    camera.updateMatrixWorld(true);
    if (isCentralBh1) {
      lensingQuad.quaternion.copy(camera.quaternion);
      photonTorus.quaternion.copy(camera.quaternion);
      lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        blackHoleGroup,
        bh1Pos,
        lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
    }

    if (bh2Visible) {
      bh2LensingQuad.quaternion.copy(camera.quaternion);
      bh2PhotonTorus.quaternion.copy(camera.quaternion);
      bh2LensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        bh2DiskTiltGroup,
        bh2Pos,
        bh2LensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        bh2LensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
    }

    for (let i = 0; i < customBlackHoles.length; i++) {
      const cbh = customBlackHoles[i];
      cbh.lensingQuad.quaternion.copy(camera.quaternion);
      cbh.photonTorus.quaternion.copy(camera.quaternion);
      cbh.lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        cbh.diskTiltGroup,
        cbh.pos,
        cbh.lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        cbh.lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
    }

    for (let i = 0; i < cinematicBlackHoles.length; i++) {
      const cBh3 = cinematicBlackHoles[i];
      if (!cBh3.rootGroup.visible) continue;
      cBh3.backdropQuad.quaternion.copy(camera.quaternion);
      cBh3.lensingQuad.quaternion.copy(camera.quaternion);
      cBh3.photonTorus.quaternion.copy(camera.quaternion);
      cBh3.lensingMat.uniforms.uDiskTiltCos.value = computeDiskViewProjection(
        cBh3.tiltGroup,
        cBh3.pos,
        cBh3.lensingMat.uniforms.uDiskRight2D.value as THREE.Vector2,
        cBh3.lensingMat.uniforms.uDiskUp2D.value as THREE.Vector2,
      );
    }

    if (composer && !isSoftwareGl && config.graphicsQuality !== 'low') {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  const nudgeCamera = (dir: CameraNudgeDirection, stepScale = 1) => {
    cameraTransitionActive = false;
    if (config.pilotMode) {
      const yawStep = 0.16 * stepScale;
      const pitchStep = 0.13 * stepScale;
      if (dir === 'left') {
        pilotDragYawPending = THREE.MathUtils.clamp(pilotDragYawPending + yawStep, -0.65, 0.65);
      } else if (dir === 'right') {
        pilotDragYawPending = THREE.MathUtils.clamp(pilotDragYawPending - yawStep, -0.65, 0.65);
      } else if (dir === 'up') {
        pilotDragPitchPending = THREE.MathUtils.clamp(pilotDragPitchPending - pitchStep, -0.55, 0.55);
      } else if (dir === 'down') {
        pilotDragPitchPending = THREE.MathUtils.clamp(pilotDragPitchPending + pitchStep, -0.55, 0.55);
      } else if (dir === 'forward') {
        const rawTier = config.pilotSpeedTier ?? 2;
        const tierIdx = rawTier === 8 ? 5 : rawTier === 6 ? 4 : THREE.MathUtils.clamp(rawTier - 1, 0, 3);
        playerSpeed = [22.0, 40.0, 68.0, 110.0, 185.0, 275.0][tierIdx];
      } else if (dir === 'backward') {
        stopPilotShip();
      }
      return;
    }
    if (config.freeCameraMode) {
      const yawStep = 0.14 * stepScale;
      const pitchStep = 0.11 * stepScale;
      const flyStep = THREE.MathUtils.clamp(camera.position.length() * 0.08, 1.4, 18.0) * stepScale;
      if (dir === 'left') {
        freeYaw += yawStep;
        applyFreeAnglesToCamera();
      } else if (dir === 'right') {
        freeYaw -= yawStep;
        applyFreeAnglesToCamera();
      } else if (dir === 'up') {
        freePitch = THREE.MathUtils.clamp(freePitch + pitchStep, -Math.PI * 0.48, Math.PI * 0.48);
        applyFreeAnglesToCamera();
      } else if (dir === 'down') {
        freePitch = THREE.MathUtils.clamp(freePitch - pitchStep, -Math.PI * 0.48, Math.PI * 0.48);
        applyFreeAnglesToCamera();
      } else if (dir === 'forward') {
        _freeForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
        camera.position.addScaledVector(_freeForward, flyStep);
        clampCameraToCosmos();
      } else if (dir === 'backward') {
        _freeForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
        camera.position.addScaledVector(_freeForward, -flyStep);
        clampCameraToCosmos();
      }
      return;
    }

    _nudgeOffset.copy(camera.position).sub(controls.target);
    _spherical.setFromVector3(_nudgeOffset);
    const yawStep = 0.22 * stepScale;
    const pitchStep = 0.16 * stepScale;
    if (dir === 'left') {
      _spherical.theta -= yawStep;
    } else if (dir === 'right') {
      _spherical.theta += yawStep;
    } else if (dir === 'up') {
      _spherical.phi = THREE.MathUtils.clamp(_spherical.phi - pitchStep, 0.12, Math.PI - 0.12);
    } else if (dir === 'down') {
      _spherical.phi = THREE.MathUtils.clamp(_spherical.phi + pitchStep, 0.12, Math.PI - 0.12);
    } else if (dir === 'forward') {
      _spherical.radius = THREE.MathUtils.clamp(
        _spherical.radius * (1 - 0.12 * stepScale),
        controls.minDistance,
        controls.maxDistance,
      );
    } else if (dir === 'backward') {
      _spherical.radius = THREE.MathUtils.clamp(
        _spherical.radius * (1 + 0.14 * stepScale),
        controls.minDistance,
        controls.maxDistance,
      );
    }
    _nudgeOffset.setFromSpherical(_spherical);
    camera.position.copy(controls.target).add(_nudgeOffset);
    controls.update();
  };

  tick();

  return {
    setCameraPreset,
    focusTarget: focusBodyById,
    stopFollowing,
    nudgeCamera,
    triggerPilotAttack: firePlayerWeapon,
    stopPilotShip,
    updateConfig: (next: SimulationConfig) => {
      const freeModeChanged = config.freeCameraMode !== next.freeCameraMode;
      const pilotModeChanged = config.pilotMode !== next.pilotMode;
      const fighterModeChanged = config.fighterMode !== next.fighterMode;
      const qualityChanged = config.graphicsQuality !== next.graphicsQuality;
      const shipClassChanged = config.pilotShipClass !== next.pilotShipClass;
      const centralTypeChanged =
        (config.centralBlackHoleType ?? 'bh3') !== (next.centralBlackHoleType ?? 'bh3');
      const prevRunDyn =
        config.gravityEnabled ||
        config.planetMutualGravity ||
        isBinaryBh2CompanionEnabled(config) ||
        customBlackHoles.length > 0 ||
        cinematicBlackHoles.some((b) => !b.isPrimary && b.config.visible && b.config.interactionEnabled);
      const nextRunDyn =
        next.gravityEnabled ||
        next.planetMutualGravity ||
        isBinaryBh2CompanionEnabled(next) ||
        customBlackHoles.length > 0 ||
        cinematicBlackHoles.some((b) => !b.isPrimary && b.config.visible && b.config.interactionEnabled);
      const binaryJustChanged =
        centralTypeChanged ||
        config.binaryBlackHole !== next.binaryBlackHole ||
        config.bh2.interactionEnabled !== next.bh2.interactionEnabled ||
        (isBinaryBh2CompanionEnabled(next) &&
          next.bh2.interactionEnabled &&
          (config.bh2.interactionMode !== next.bh2.interactionMode ||
            Math.abs(config.bh2.massRatio - next.bh2.massRatio) > 0.02 ||
            Math.abs(config.bh2.orbitDistance - next.bh2.orbitDistance) > 0.5 ||
            Math.abs(config.bh2.orbitInclination - next.bh2.orbitInclination) > 1.0));
      const respawnJustToggledOn = !config.respawnOnAbsorb && next.respawnOnAbsorb;

      const particleCountChanged = config.diskParticleCount !== next.diskParticleCount;
      const bh2ParticleCountChanged = config.bh2.diskParticleCount !== next.bh2.diskParticleCount;
      const primaryBh3Changed =
        centralTypeChanged || JSON.stringify(config.bh3) !== JSON.stringify(next.bh3);

      config = {
        ...next,
        bh2: { ...next.bh2 },
        bh3: { ...next.bh3 },
        visibleBodies: { ...next.visibleBodies },
      };
      applyBlackHoleColorTheme();
      if (primaryBh3Changed) {
        const primaryBh3 = cinematicBlackHoles.find((b) => b.isPrimary);
        if (primaryBh3) {
          primaryBh3.config = { ...next.bh3 };
          const shouldFollowStop =
            (followBodyId === primaryBh3.id && ((config.centralBlackHoleType ?? 'bh3') !== 'bh3' || !primaryBh3.config.visible)) ||
            (followBodyId === 'blackhole2' && (config.centralBlackHoleType ?? 'bh3') !== 'bh2' && !config.binaryBlackHole);
          if (shouldFollowStop) {
            stopFollowing();
          }
          applyCinematicBhConfig(primaryBh3);
          notifyCustomCatalog();
          notifyCinematicBlackHoles();
        }
      }
      if (centralTypeChanged && !qualityChanged) {
        applyGraphicsQuality(config.graphicsQuality);
      }

      if (qualityChanged) {
        applyGraphicsQuality(config.graphicsQuality);
        fighterSystem.updateGraphicsQuality(config.graphicsQuality);
      }

      if (fighterModeChanged) {
        pressedCodes.clear();
        if (config.fighterMode) {
          stopFollowing();
          cameraTransitionActive = false;
          controls.enabled = false;
          freeDraggingMode = 'none';
          playerShipGroup.visible = false;
          ionBeamGroup.visible = false;
          ionBeamImpactGroup.visible = false;
          ionImpactActive = false;
          for (let ei = 0; ei < playerEscorts.length; ei++) {
            playerEscorts[ei].mesh.visible = false;
          }
          fighterSystem.activate(camera, bh1Pos);
        } else {
          fighterSystem.deactivate();
          camera.up.set(0, 1, 0);
          if (!config.pilotMode && !config.freeCameraMode) {
            camera.getWorldDirection(_camDir);
            const aheadDist = THREE.MathUtils.clamp(camera.position.distanceTo(bh1Pos) * 0.65, 10.0, 80.0);
            controls.target.copy(camera.position).addScaledVector(_camDir, aheadDist);
            controls.enabled = true;
            controls.update();
          }
        }
      }

      if (pilotModeChanged) {
        pressedCodes.clear();
        if (config.pilotMode) {
          stopFollowing();
          cameraTransitionActive = false;
          controls.enabled = false;
          freeDraggingMode = 'none';
          camera.getWorldDirection(_camDir);
          const spawnAhead = config.pilotShipClass === 'fortress' ? 14.0 : 4.2;
          playerPos.copy(camera.position).addScaledVector(_camDir, spawnAhead);
          if (_playerVecA.copy(playerPos).sub(bh1Pos).length() < HORIZON_CAPTURE_BASE * currentBhScale + 5.5) {
            playerPos.set(-14, 5.2, 26);
          }
          _playerVecA.copy(bh1Pos).sub(playerPos).normalize();
          playerYaw = Math.atan2(_playerVecA.x, _playerVecA.z);
          playerPitch = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(_playerVecA.y, -0.8, 0.8)), -0.7, 0.7);
          playerYawVel = 0;
          playerPitchVel = 0;
          pilotDragYawPending = 0;
          pilotDragPitchPending = 0;
          playerCamYaw = playerYaw;
          playerCamPitch = playerPitch;
          playerCamDistCurrent =
            config.pilotShipClass === 'fortress'
              ? 23.0 + (Math.min(20, playerFortressLevel) - 1) * 0.72
              : 3.9 + (Math.min(10, playerCruiserLevel) - 1) * 0.14;
          playerCamUpCurrent =
            config.pilotShipClass === 'fortress'
              ? 6.2 + (Math.min(20, playerFortressLevel) - 1) * 0.22
              : 1.02 + (Math.min(10, playerCruiserLevel) - 1) * 0.035;
          playerBank = 0;
          playerSpeed = 0;
          playerVel.set(0, 0, 0);
          playerWarpCharge = 0;
          playerPlasmaBurstTimer = 0;
          playerIonBeamTimer = 0;
          ionBeamImpactGroup.visible = false;
          ionImpactActive = false;
          playerHp = getPlayerMaxHp();
          prevPilotShipClass = config.pilotShipClass;
          syncPlayerShipEvolutionMeshes(false);
          playerTierAnimator.snapAllImmediate();
          syncFortressEscortsForLevel(true);
          playerInvulnTimer = 1.6;
          playerDamageFlashTimer = 0;
          playerCamLookCurrent.copy(playerPos).addScaledVector(_playerVecA, 24.0);
          playerShipGroup.visible = true;
          for (let ei = 0; ei < playerEscorts.length; ei++) {
            playerEscorts[ei].mesh.visible = false;
          }
          emitStats(true);
        } else {
          playerWarpCharge = 0;
          playerPlasmaBurstTimer = 0;
          playerIonBeamTimer = 0;
          playerShipGroup.visible = false;
          ionBeamGroup.visible = false;
          ionBeamImpactGroup.visible = false;
          ionImpactActive = false;
          for (let ei = 0; ei < playerEscorts.length; ei++) {
            playerEscorts[ei].mesh.visible = false;
          }
          controls.enabled = !config.freeCameraMode && !config.fighterMode;
          if (controls.enabled) {
            controls.target.copy(playerCamLookCurrent);
            controls.update();
          }
        }
      } else if (shipClassChanged && config.pilotMode) {
        const oldMax = getPlayerMaxHpForClass(
          prevPilotShipClass,
          prevPilotShipClass === 'fortress' ? playerFortressLevel : playerCruiserLevel,
        );
        const newMax = getPlayerMaxHp();
        playerHp = Math.min(newMax, Math.max(100, Math.round((playerHp / oldMax) * newMax)));
        prevPilotShipClass = config.pilotShipClass;
        syncPlayerShipEvolutionMeshes(false);
        playerTierAnimator.snapAllImmediate();
        syncFortressEscortsForLevel(true);
        for (let ei = 0; ei < playerEscorts.length; ei++) {
          playerEscorts[ei].mesh.visible = false;
        }
        emitStats(true);
      }

      if (freeModeChanged && !config.pilotMode && !config.fighterMode) {
        if (config.freeCameraMode) {
          stopFollowing();
          cameraTransitionActive = false;
          controls.enabled = false;
          syncFreeAnglesFromCamera();
          _freeVel.set(0, 0, 0);
          freeDraggingMode = 'none';
        } else {
          pressedCodes.clear();
          freeDraggingMode = 'none';
          _freeVel.set(0, 0, 0);
          _freeForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
          const aheadDist = THREE.MathUtils.clamp(camera.position.distanceTo(bh1Pos) * 0.65, 10.0, 80.0);
          controls.target.copy(camera.position).addScaledVector(_freeForward, aheadDist);
          controls.enabled = true;
          controls.update();
        }
      }

      if (particleCountChanged || bh2ParticleCountChanged) {
        syncDiskParticleBudget(config.diskParticleCount, config.bh2.diskParticleCount);
      }

      if (binaryJustChanged) {
        resetBinaryState(config);
        emitStats();
      }

      if (!prevRunDyn && nextRunDyn) {
        for (const body of dynamicBodies) {
          seedTrailBuffer(body);
        }
      } else if (prevRunDyn && !nextRunDyn) {
        let restored = false;
        for (const body of dynamicBodies) {
          if (body.permanentlyAbsorbed || body.absorbedTimer > 0) {
            resetBodyToBaseForm(body);
            restored = true;
          }
          body.absorbedTimer = 0;
          body.permanentlyAbsorbed = false;
          body.group.scale.setScalar(1);
        }
        for (let i = 0; i < asteroidTotal; i++) {
          if (asteroidStates[i].isBelt && asteroidStates[i].absorbed) resetSingleAsteroid(asteroidStates[i], true);
        }
        astMeshes.forEach((im) => {
          im.instanceMatrix.needsUpdate = true;
        });
        if (restored) {
          notifyCustomCatalog();
          emitStats();
        }
      } else if (respawnJustToggledOn) {
        let respawnedAny = false;
        for (const body of dynamicBodies) {
          if (body.permanentlyAbsorbed) {
            resetBodyToBaseForm(body);
            body.permanentlyAbsorbed = false;
            body.angle = body.initialAngle;
            computeOrbitalPointAndVel(body, body.angle, body.pos, body.vel);
            body.pos.add(bh1Pos);
            body.group.position.copy(body.pos);
            seedTrailBuffer(body);
            respawnedAny = true;
          }
        }
        for (let i = 0; i < asteroidTotal; i++) {
          if (asteroidStates[i].isBelt && asteroidStates[i].absorbed) resetSingleAsteroid(asteroidStates[i], true);
        }
        astMeshes.forEach((im) => {
          im.instanceMatrix.needsUpdate = true;
        });
        if (respawnedAny) {
          notifyCustomCatalog();
          emitStats();
        }
      }
    },
    updateCustomBlackHole,
    removeCustomBlackHole,
    clearCustomBlackHoles,
    duplicateCinematicBlackHole,
    updateCinematicBlackHole,
    removeCinematicBlackHole,
    resetCinematicBlackHoles,
    addMultiBlackHole,
    removeMultiBlackHoleByStyle,
    clearAllMultiBlackHoles,
    setBodyEvolutionBranch,
    stepBodyEvolutionStage,
    spawnPlanetWithAsteroidDisk: () => spawnPlanetWithAsteroidDisk(),
    spawnPlanetWithMoons: () => spawnPlanetWithMoons(),
    spawnDustCloud: () => spawnDustCloudRegionAt(),
    resetOrbits: resetAllOrbits,
    resetBinary: () => {
      resetBinaryState(config);
      emitStats();
    },
    spawnStarSystem: () => spawnStarSystem(),
    clearCustomPlanets,
    fighterAction: (action) => {
      if (action === 'lock') fighterSystem.acquireLockOn(camera);
      else if (action === 'missile') fighterSystem.launchPlasmaMissile();
      else if (action === 'burst') fighterSystem.triggerEnergyBurst();
      else if (action === 'shield') fighterSystem.toggleShield();
      else if (action === 'camera') fighterSystem.toggleCameraView();
      else if (action === 'level') fighterSystem.triggerLevelShip();
      else if (action === 'respawn') fighterSystem.respawnFighter(bh1Pos);
    },
    setFighterMobileInput: (patch) => fighterSystem.setMobileInput(patch),
    dispose: () => {
      fighterSystem.dispose();
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onGlobalPointerUp);
      window.removeEventListener('keydown', onFreeKeyDown);
      window.removeEventListener('keyup', onFreeKeyUp);
      window.removeEventListener('blur', releaseStarDrag);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', releaseStarDrag);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onFreeWheel);
      renderer.domElement.removeEventListener('contextmenu', onFreeContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      clearAllFleets();
      clearCustomBlackHoles();
      while (cinematicBlackHoles.length > 0) {
        const b = cinematicBlackHoles.pop()!;
        disposeCinematicBlackHoleSpec(b);
      }

      for (const b of dynamicBodies) {
        disposeEvolvedVisuals(b);
        b.asteroidDiskMeta?.mesh.dispose();
        if (b.localResources) {
          b.localResources.geometries.forEach((g) => g.dispose());
          b.localResources.materials.forEach((m) => m.dispose());
          b.localResources.textures.forEach((t) => t.dispose());
        }
      }

      astMeshes.forEach((im) => im.dispose());
      debrisMesh.dispose();
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      composer?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
