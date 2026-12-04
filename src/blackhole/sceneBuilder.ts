import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  MAX_COMPANION_BHS,
  MAX_DISK_COLLIDERS,
  createAccretionDiskMaterial,
  createCosmicDustShaderMaterial,
  createEventHorizonMaterial,
  createExplosionFireballMaterial,
  createHighDefStarMaterial,
  createInnerPlasmaDiskMaterial,
  createLensingHaloMaterial,
  createOrbitTubeMaterial,
  createPlanetAtmosphereMaterial,
  createPolarJetMaterial,
  createShockwaveShaderMaterial,
  createSparkShaderMaterial,
  createStarShaderMaterial,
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
import type {
  CameraPresetId,
  CelestialBodyKey,
  CelestialInfo,
  CustomBlackHoleSettings,
  EvolutionBranch,
  InspectTargetId,
  RandomPlanetArchetype,
  SimulationConfig,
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

const MU_GRAVITY = 56.0;
const HORIZON_CAPTURE_BASE = 2.28;
const DISK_THERMAL_RADIUS = 17.5;
const TRAIL_POINTS_COUNT = 80;
const MAX_DISK_PARTICLES = 150000;
const MAX_BH2_PARTICLES = 65000;
const MAX_CUSTOM_BHS = 4;
const MAX_CUSTOM_BH_PARTICLES = 60000;
const SPARK_POOL_SIZE = 3600;
const COSMIC_DUST_POOL_SIZE = 2400;
const SHOCKWAVE_POOL_SIZE = 10;
const EXPLOSION_POOL_SIZE = 8;
const DEBRIS_POOL_SIZE = 240;

export interface BlackHoleController {
  setCameraPreset: (preset: CameraPresetId) => void;
  focusTarget: (targetId: string) => void;
  stopFollowing: () => void;
  updateConfig: (next: SimulationConfig) => void;
  updateCustomBlackHole: (id: string, patch: Partial<CustomBlackHoleSettings>) => void;
  removeCustomBlackHole: (id: string) => void;
  clearCustomBlackHoles: () => void;
  setBodyEvolutionBranch: (targetId: string, branch: EvolutionBranch) => void;
  spawnPlanetWithAsteroidDisk: () => void;
  spawnPlanetWithMoons: () => void;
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
  onPhysicsStats?: (
    absorbedCount: number,
    collisionCount: number,
    mergedCount: number,
    capturedCount: number,
    binaryMerged: boolean,
  ) => void;
  onCustomCatalogChange?: (catalog: Record<string, CelestialInfo>, activeCount: number) => void;
  onCustomBlackHolesChange?: (blackHoles: CustomBlackHoleSettings[]) => void;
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
  orbitTube: THREE.Mesh;
  orbitTubeMat: THREE.ShaderMaterial;
  localOrbitRing: THREE.Line;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angle: number;
  absorbedTimer: number;
  permanentlyAbsorbed: boolean;
  diskHeat: number;
  diskExposure: number;
  maxDiskExposure: number;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailSeedX: number;
  trailSeedY: number;
  trailSeedZ: number;
  proxy: THREE.Mesh;
  starShaderMat?: THREE.ShaderMaterial;
  evolvedTimeMats: THREE.ShaderMaterial[];
  archetypeTag?: RandomPlanetArchetype;
  preferredBranch?: EvolutionBranch;
  resolvedBranch?: 'star' | 'crystal' | 'void';
  evolvedOrbiters?: Array<{ obj: THREE.Object3D; speed: number }>;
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
  localResources?: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

interface CustomBlackHoleSpec {
  id: string;
  settings: CustomBlackHoleSettings;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  baseHorizonRadius: number;
  rootGroup: THREE.Group;
  horizonMat: THREE.ShaderMaterial;
  lensingQuad: THREE.Mesh;
  lensingMat: THREE.ShaderMaterial;
  photonTorus: THREE.Mesh;
  photonTorusMat: THREE.MeshBasicMaterial;
  plasmaMat: THREE.ShaderMaterial;
  diskGeo: THREE.BufferGeometry;
  diskMat: THREE.ShaderMaterial;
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
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

  // 1. Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  // 2. Scene & Studio Environment Map
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.001);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  pmremGenerator.dispose();

  // 3. Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 600);
  camera.position.set(-1.4, 4.1, 24.5);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.055;
  controls.minDistance = 1.4;
  controls.maxDistance = 165;
  controls.target.set(0, 0.15, 0);
  controls.update();

  // 4. Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x526da3, 0x1a0603, 0.65);
  scene.add(hemiLight);

  const corePointLight = new THREE.PointLight(0xffa43d, 125, 90, 1.3);
  corePointLight.position.set(0, 0.2, 0);
  scene.add(corePointLight);

  const rimDirLight = new THREE.DirectionalLight(0xffd699, 1.35);
  rimDirLight.position.set(-14, 12, 18);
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
  const coreOcclusionMesh = new THREE.Mesh(coreOcclusionGeo, coreOcclusionMat);
  coreOcclusionMesh.renderOrder = 7;
  blackHoleGroup.add(coreOcclusionMesh);
  geometries.push(coreOcclusionGeo);
  materials.push(coreOcclusionMat);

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

  const plasmaGeo = new THREE.RingGeometry(2.24, 15.0, 128, 8);
  const plasmaMat = createInnerPlasmaDiskMaterial();
  const plasmaDisk = new THREE.Mesh(plasmaGeo, plasmaMat);
  plasmaDisk.rotation.x = -Math.PI / 2;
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
    const r = 2.30 + Math.pow(u, 1.85) * 22.8;
    const angle = randDisk() * Math.PI * 2;
    const angularSpeed = (1.65 / Math.pow(r, 1.15)) * (0.9 + randDisk() * 0.2);

    const vSpread = (randDisk() + randDisk() + randDisk()) / 3 - 0.5;
    const diskThickness = 0.22 + Math.min(r * 0.08, 1.35) * (0.65 + randDisk() * 0.65);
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
    sizes[i] = (0.38 + randDisk() * 0.85) * (tNorm < 0.14 ? 1.25 : 1.0);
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
  // 7b. Secondary Companion Black Hole (Full-Fidelity Binary Interaction Mode)
  // ---------------------------------------------------------------------------
  const bh2RootGroup = new THREE.Group();
  bh2RootGroup.visible = false;
  scene.add(bh2RootGroup);

  const bh2Radius = horizonRadius;
  const bh2HorizonGeo = new THREE.SphereGeometry(bh2Radius, 64, 64);
  const bh2HorizonMat = createEventHorizonMaterial();
  const bh2HorizonMesh = new THREE.Mesh(bh2HorizonGeo, bh2HorizonMat);
  bh2HorizonMesh.renderOrder = 1;
  bh2RootGroup.add(bh2HorizonMesh);
  geometries.push(bh2HorizonGeo);
  materials.push(bh2HorizonMat);

  const bh2OccGeo = new THREE.SphereGeometry(1.94, 48, 48);
  const bh2OccMesh = new THREE.Mesh(bh2OccGeo, coreOcclusionMat);
  bh2OccMesh.renderOrder = 7;
  bh2RootGroup.add(bh2OccMesh);
  geometries.push(bh2OccGeo);

  const bh2LensingGeo = new THREE.PlaneGeometry(13.8, 13.8);
  const bh2LensingMat = createLensingHaloMaterial();
  const bh2LensingQuad = new THREE.Mesh(bh2LensingGeo, bh2LensingMat);
  bh2LensingQuad.renderOrder = 2;
  bh2RootGroup.add(bh2LensingQuad);
  geometries.push(bh2LensingGeo);
  materials.push(bh2LensingMat);

  const bh2PhotonGeo = new THREE.TorusGeometry(2.26, 0.065, 16, 96);
  const bh2PhotonMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bh2PhotonTorus = new THREE.Mesh(bh2PhotonGeo, bh2PhotonMat);
  bh2PhotonTorus.renderOrder = 3;
  bh2RootGroup.add(bh2PhotonTorus);
  geometries.push(bh2PhotonGeo);
  materials.push(bh2PhotonMat);

  const bh2PointLight = new THREE.PointLight(0xffa43d, 0, 82, 1.3);
  bh2PointLight.position.set(0, 0.2, 0);
  bh2RootGroup.add(bh2PointLight);

  const bh2DiskTiltGroup = new THREE.Group();
  bh2DiskTiltGroup.rotation.set(0.08, 0, -0.06);
  bh2RootGroup.add(bh2DiskTiltGroup);

  const bh2PlasmaMat = createInnerPlasmaDiskMaterial();
  const bh2PlasmaDisk = new THREE.Mesh(plasmaGeo, bh2PlasmaMat);
  bh2PlasmaDisk.rotation.x = -Math.PI / 2;
  bh2PlasmaDisk.renderOrder = 4;
  bh2DiskTiltGroup.add(bh2PlasmaDisk);
  materials.push(bh2PlasmaMat);

  // Companion accretion disk (Identical 5-stop incandescent structure up to 65,000 particles)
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

  for (let i = 0; i < bh2PartCount; i++) {
    const u = randBh2();
    const r = 2.30 + Math.pow(u, 1.85) * 21.0;
    const angle = randBh2() * Math.PI * 2;
    const speed = (1.68 / Math.pow(r, 1.15)) * (0.9 + randBh2() * 0.2);
    const vSpread = (randBh2() + randBh2() + randBh2()) / 3 - 0.5;
    const diskThick = 0.22 + Math.min(r * 0.08, 1.35) * (0.65 + randBh2() * 0.65);
    const h = vSpread * diskThick * 2.0;
    const tN = THREE.MathUtils.clamp((r - 2.30) / 20.5, 0, 1);

    if (tN < 0.085) {
      tempColor.lerpColors(cWhiteHot, cGold, tN / 0.085);
    } else if (tN < 0.26) {
      tempColor.lerpColors(cGold, cOrange, (tN - 0.085) / 0.175);
    } else if (tN < 0.62) {
      tempColor.lerpColors(cOrange, cCrimson, (tN - 0.26) / 0.36);
    } else {
      tempColor.lerpColors(cCrimson, cDarkRed, (tN - 0.62) / 0.38);
    }

    const lum = 0.72 + randBh2() * 0.52;
    bh2Colors[i * 3] = tempColor.r * lum;
    bh2Colors[i * 3 + 1] = tempColor.g * lum;
    bh2Colors[i * 3 + 2] = tempColor.b * lum;

    bh2Radii[i] = r;
    bh2Angles[i] = angle;
    bh2Speeds[i] = speed;
    bh2Heights[i] = h;
    bh2Sizes[i] = (0.38 + randBh2() * 0.85) * (tN < 0.14 ? 1.25 : 1.0);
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

  const bh2DiskMat = createAccretionDiskMaterial(softSprite, pixelRatio);
  bh2DiskMat.uniforms.uHorizonRadius.value = bh2Radius;
  const bh2DiskPoints = new THREE.Points(bh2DiskGeo, bh2DiskMat);
  bh2DiskPoints.frustumCulled = false;
  bh2DiskPoints.renderOrder = 5;
  bh2DiskTiltGroup.add(bh2DiskPoints);
  geometries.push(bh2DiskGeo);
  materials.push(bh2DiskMat);

  function syncDiskParticleBudget(rawCount: number) {
    const primaryCount = THREE.MathUtils.clamp(Math.round(rawCount), 10000, MAX_DISK_PARTICLES);
    const secondaryCount = THREE.MathUtils.clamp(
      Math.round((primaryCount / 85000) * 52000),
      6000,
      MAX_BH2_PARTICLES,
    );
    diskGeo.setDrawRange(0, primaryCount);
    bh2DiskGeo.setDrawRange(0, secondaryCount);
    diskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(85000 / primaryCount, 0.35),
      0.72,
      1.45,
    );
    bh2DiskMat.uniforms.uDensityCompensation.value = THREE.MathUtils.clamp(
      Math.pow(52000 / secondaryCount, 0.35),
      0.78,
      1.45,
    );
  }

  syncDiskParticleBudget(initialConfig.diskParticleCount);

  const bh2ProxyGeo = new THREE.SphereGeometry(2.3, 16, 16);
  const bh2Proxy = new THREE.Mesh(bh2ProxyGeo, proxyMat);
  bh2Proxy.layers.set(1);
  bh2Proxy.userData.inspectId = 'blackhole2';
  bh2RootGroup.add(bh2Proxy);
  geometries.push(bh2ProxyGeo);

  // Relativistic Multi-Pair Tidal Plasma Exchange Streams between Interacting Black Holes
  const bridgeCount = 3600;
  const bridgePositions = new Float32Array(bridgeCount * 3);
  const bridgeColors = new Float32Array(bridgeCount * 3);
  const bridgeSizes = new Float32Array(bridgeCount);
  const bridgeHeats = new Float32Array(bridgeCount);
  const bridgeSeeds = new Float32Array(bridgeCount);
  const bridgeRadialSeeds = new Float32Array(bridgeCount);
  const bridgeArms = new Uint8Array(bridgeCount);
  const randBridge = createSeededRandom(5150);

  const cBridgeViolet = new THREE.Color('#f472b6');
  for (let i = 0; i < bridgeCount; i++) {
    bridgeSeeds[i] = randBridge();
    bridgeRadialSeeds[i] = randBridge();
    bridgeArms[i] = i % 3;
    const cPick = randBridge();
    if (cPick < 0.25) tempColor.copy(cWhiteHot);
    else if (cPick < 0.58) tempColor.copy(cGold);
    else if (cPick < 0.84) tempColor.copy(cOrange);
    else tempColor.copy(cBridgeViolet);

    bridgeColors[i * 3] = tempColor.r;
    bridgeColors[i * 3 + 1] = tempColor.g;
    bridgeColors[i * 3 + 2] = tempColor.b;
    bridgeSizes[i] = 0.38 + randBridge() * 0.72;
    bridgeHeats[i] = 0.55 + randBridge() * 0.45;
  }

  const bridgeGeo = new THREE.BufferGeometry();
  bridgeGeo.setAttribute('position', new THREE.BufferAttribute(bridgePositions, 3));
  bridgeGeo.setAttribute('aColor', new THREE.BufferAttribute(bridgeColors, 3));
  bridgeGeo.setAttribute('aSize', new THREE.BufferAttribute(bridgeSizes, 1));
  bridgeGeo.setAttribute('aHeat', new THREE.BufferAttribute(bridgeHeats, 1));
  const bridgeMat = createSparkShaderMaterial(softSprite, pixelRatio);
  const tidalBridgePoints = new THREE.Points(bridgeGeo, bridgeMat);
  tidalBridgePoints.frustumCulled = false;
  tidalBridgePoints.visible = false;
  tidalBridgePoints.renderOrder = 6;
  scene.add(tidalBridgePoints);
  geometries.push(bridgeGeo);
  materials.push(bridgeMat);

  const activeBridgePairs = Array.from({ length: 16 }, () => ({
    ax: 0,
    ay: 0,
    az: 0,
    ar: 2.15,
    bx: 0,
    by: 0,
    bz: 0,
    br: 2.15,
  }));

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
    const radius = 178 + randMW() * 68;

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

    const equatorBoost = 1.0 - Math.min(Math.abs(latSpread) / 0.46, 0.72);
    const bright = (0.36 + Math.pow(randMW(), 1.35) * 0.78) * equatorBoost * spiralWave * dustRift;

    mwColors[i * 3] = tempColor.r * bright;
    mwColors[i * 3 + 1] = tempColor.g * bright;
    mwColors[i * 3 + 2] = tempColor.b * bright;
    mwSizes[i] = 0.45 + Math.pow(randMW(), 2.2) * 1.35;
    mwPhases[i] = randMW() * Math.PI * 2;
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPositions, 3));
  mwGeo.setAttribute('aColor', new THREE.BufferAttribute(mwColors, 3));
  mwGeo.setAttribute('aSize', new THREE.BufferAttribute(mwSizes, 1));
  mwGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(mwPhases, 1));
  const mwMat = createStarShaderMaterial(crispSprite, pixelRatio, 0.94);
  const milkyWayPoints = new THREE.Points(mwGeo, mwMat);
  milkyWayPoints.frustumCulled = false;
  galacticGroup.add(milkyWayPoints);
  geometries.push(mwGeo);
  materials.push(mwMat);

  // Volumetric Nebula Stardust Clouds along the full 360° Galactic Band
  const nebulaCount = 280;
  const nebPositions = new Float32Array(nebulaCount * 3);
  const nebColors = new Float32Array(nebulaCount * 3);
  const nebSizes = new Float32Array(nebulaCount);
  const nebPhases = new Float32Array(nebulaCount);

  for (let i = 0; i < nebulaCount; i++) {
    const az = (i / nebulaCount) * Math.PI * 2 + (randMW() - 0.5) * 0.14;
    const lat = ((randMW() + randMW()) / 2 - 0.5) * 0.34;
    const rad = 188 + randMW() * 45;
    const cosL = Math.cos(lat);

    nebPositions[i * 3] = Math.cos(az) * cosL * rad;
    nebPositions[i * 3 + 1] = Math.sin(lat) * rad;
    nebPositions[i * 3 + 2] = Math.sin(az) * cosL * rad;

    const p = randMW();
    if (p < 0.34) tempColor.setRGB(0.28, 0.44, 0.85);      // Deep cosmic blue
    else if (p < 0.64) tempColor.setRGB(0.62, 0.32, 0.72); // Galactic violet-rose
    else if (p < 0.86) tempColor.setRGB(0.88, 0.48, 0.32); // Warm amber stardust
    else tempColor.setRGB(0.32, 0.68, 0.78);               // Teal nebula mist

    const nebBright = 0.32 + randMW() * 0.38;
    nebColors[i * 3] = tempColor.r * nebBright;
    nebColors[i * 3 + 1] = tempColor.g * nebBright;
    nebColors[i * 3 + 2] = tempColor.b * nebBright;
    nebSizes[i] = 9.5 + randMW() * 14.0;
    nebPhases[i] = randMW() * Math.PI * 2;
  }

  const nebGeo = new THREE.BufferGeometry();
  nebGeo.setAttribute('position', new THREE.BufferAttribute(nebPositions, 3));
  nebGeo.setAttribute('aColor', new THREE.BufferAttribute(nebColors, 3));
  nebGeo.setAttribute('aSize', new THREE.BufferAttribute(nebSizes, 1));
  nebGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(nebPhases, 1));
  const nebMat = createStarShaderMaterial(nebulaTex, pixelRatio, 0.38);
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
    const radius = 155 + randStars() * 155;

    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    starPositions[i * 3 + 2] = radius * Math.cos(phi);

    const spec = randStars();
    if (spec < 0.56) tempColor.setRGB(0.92, 0.96, 1.0);
    else if (spec < 0.78) tempColor.setRGB(1.0, 0.90, 0.74);
    else if (spec < 0.92) tempColor.setRGB(0.68, 0.84, 1.0);
    else tempColor.setRGB(1.0, 0.74, 0.65);

    const brightness = 0.34 + Math.pow(randStars(), 1.8) * 0.85;
    starColors[i * 3] = tempColor.r * brightness;
    starColors[i * 3 + 1] = tempColor.g * brightness;
    starColors[i * 3 + 2] = tempColor.b * brightness;
    starSizes[i] = 0.52 + Math.pow(randStars(), 2.4) * 1.65;
    starPhases[i] = randStars() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(starPhases, 1));
  const starMat = createStarShaderMaterial(crispSprite, pixelRatio, 0.92);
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
      } else {
        // Cryo-vapor & icy crystal dust
        cosmicDustCol[idx * 3] = tone < 0.5 ? 0.64 : 0.86;
        cosmicDustCol[idx * 3 + 1] = tone < 0.5 ? 0.92 : 0.96;
        cosmicDustCol[idx * 3 + 2] = 1.0;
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
    bumpScale: 0.035,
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
  // Helpers: Orbit Tubes & Gradient Trails
  // ---------------------------------------------------------------------------
  function buildOrbitTube(
    semiMajor: number,
    semiMinor: number,
    euler: THREE.Euler,
    offset: THREE.Vector3,
    hexColor: number,
    opacity: number,
    tubeRadius = 0.024,
  ): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; geo: THREE.TubeGeometry } {
    const pts: THREE.Vector3[] = [];
    const segs = 128;
    const planeQuat = new THREE.Quaternion().setFromEuler(euler);
    for (let i = 0; i < segs; i++) {
      const t = (i / segs) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(t) * semiMajor, 0, Math.sin(t) * semiMinor);
      p.applyQuaternion(planeQuat).add(offset);
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const geo = new THREE.TubeGeometry(curve, 240, tubeRadius, 6, true);
    const mat = createOrbitTubeMaterial(hexColor, opacity);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 6;
    scene.add(mesh);
    return { mesh, mat, geo };
  }

  function buildTrailLine(hexColor: number): {
    line: THREE.Line;
    positions: Float32Array;
    geo: THREE.BufferGeometry;
    mat: THREE.LineBasicMaterial;
  } {
    const positions = new Float32Array(TRAIL_POINTS_COUNT * 3);
    const trailColors = new Float32Array(TRAIL_POINTS_COUNT * 3);
    const baseCol = new THREE.Color(hexColor);

    for (let i = 0; i < TRAIL_POINTS_COUNT; i++) {
      const fade = Math.pow(1 - i / (TRAIL_POINTS_COUNT - 1), 1.45);
      trailColors[i * 3] = baseCol.r * fade;
      trailColors[i * 3 + 1] = baseCol.g * fade;
      trailColors[i * 3 + 2] = baseCol.b * fade;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    scene.add(line);
    return { line, positions, geo, mat };
  }

  function updateTrailLineColor(body: DynamicBodySpec, hexColor: number) {
    const colAttr = body.trailLine.geometry.attributes.color as THREE.BufferAttribute;
    const arr = colAttr.array as Float32Array;
    tempColor.setHex(hexColor);
    for (let i = 0; i < TRAIL_POINTS_COUNT; i++) {
      const fade = Math.pow(1 - i / (TRAIL_POINTS_COUNT - 1), 1.45);
      arr[i * 3] = tempColor.r * fade;
      arr[i * 3 + 1] = tempColor.g * fade;
      arr[i * 3 + 2] = tempColor.b * fade;
    }
    colAttr.needsUpdate = true;
  }

  function buildLocalOrbitRing(hexColor: number): {
    line: THREE.Line;
    geo: THREE.BufferGeometry;
    mat: THREE.LineBasicMaterial;
  } {
    const segs = 96;
    const pts = new Float32Array(segs * 3);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts[i * 3] = Math.cos(a);
      pts[i * 3 + 1] = 0;
      pts[i * 3 + 2] = Math.sin(a);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.LineLoop(geo, mat);
    line.visible = false;
    line.frustumCulled = false;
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
    bumpScale: 0.045,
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
  const crimsonOffset = new THREE.Vector3(4.8, 0.2, 1.2);
  const crimsonTube = buildOrbitTube(14.8, 11.4, crimsonEuler, crimsonOffset, 0xe8c55a, 0.78, 0.024);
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
    semiMajor: 14.8,
    semiMinor: 11.4,
    initialAngle: 0.56,
    keplerSpeed: 0.15,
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
  const ringedTube = buildOrbitTube(18.6, 17.2, ringedEuler, ringedOffset, 0xe8c78e, 0.52, 0.025);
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
    semiMajor: 18.6,
    semiMinor: 17.2,
    initialAngle: -2.42,
    keplerSpeed: 0.115,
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
  const sunTube = buildOrbitTube(23.2, 21.8, sunEuler, sunOffset, 0xffaa33, 0.48, 0.025);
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
    semiMajor: 23.2,
    semiMinor: 21.8,
    initialAngle: -0.62,
    keplerSpeed: 0.088,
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
  const dwarfTube = buildOrbitTube(12.2, 10.6, dwarfEuler, dwarfOffset, 0x7dd3fc, 0.54, 0.022);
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
    semiMajor: 12.2,
    semiMinor: 10.6,
    initialAngle: 2.35,
    keplerSpeed: 0.21,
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
  });

  // ---------------------------------------------------------------------------
  // 10e. High-Detail Sculpted Multi-Class Asteroid Pool (Belt: 180 + Custom/Fragments: 300)
  // ---------------------------------------------------------------------------
  const asteroidBeltPerClass = 60;
  const asteroidCustomPerClass = 100;
  const asteroidPerClass = asteroidBeltPerClass + asteroidCustomPerClass; // 160 per class = 480 total
  const asteroidClassCount = 3;
  const asteroidTotal = asteroidPerClass * asteroidClassCount;

  const astGeos = [
    createSculptedAsteroidGeometry(1.2, 1.25, 0.85, 1.05), // Craggy basalt
    createSculptedAsteroidGeometry(4.7, 1.5, 0.72, 0.9),   // Elongated iron-nickel
    createSculptedAsteroidGeometry(8.3, 1.05, 1.15, 0.95), // Crystalline icy shard
  ];
  astGeos.forEach((g) => geometries.push(g));

  const astMats = [
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.04,
      roughnessMap: asteroidTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.16,
      emissive: new THREE.Color('#21130c'),
      emissiveIntensity: 0.35,
    }),
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.032,
      roughnessMap: asteroidTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.66,
      emissive: new THREE.Color('#1d140e'),
      emissiveIntensity: 0.28,
    }),
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.34,
      metalness: 0.22,
      color: 0xc2ecff,
      emissive: new THREE.Color('#17405c'),
      emissiveIntensity: 0.55,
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

    const r = isRespawn ? 19.5 + randBelt() * 2.5 : 12.5 + randBelt() * 9.0;
    const angle = randBelt() * Math.PI * 2;
    const tiltX = 0.14;
    const tiltZ = -0.18;
    const height = (randBelt() - 0.5) * 2.4;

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
    const durabilityBonus = st.classIndex === 1 ? 2 : st.classIndex === 2 ? 0 : 1;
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
    else tempColor.set('#bfe9ff');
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
    const sparkR = cls === 2 ? 0.72 : 1.0;
    const sparkG = cls === 2 ? 0.94 : 0.76;
    const sparkB = cls === 2 ? 1.0 : 0.44;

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
    const rSpawn = THREE.MathUtils.clamp(rel.length(), minAstDist, 135.0);
    const centerPos = bh1Pos.clone().add(rel.clone().normalize().multiplyScalar(rSpawn));

    const tanDir = new THREE.Vector3(-rel.z, 0, rel.x);
    if (tanDir.lengthSq() < 0.001) tanDir.set(0, 0, 1);
    tanDir.normalize();
    const baseBhSz = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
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

  const asteroidProxyGeo = new THREE.TorusGeometry(17.0, 2.2, 8, 24);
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
    bumpScale: 0.048,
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
  const magmaTube = buildOrbitTube(10.6, 8.8, magmaEuler, magmaOffset, 0xff702b, 0.56, 0.022);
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
    semiMajor: 10.6,
    semiMinor: 8.8,
    initialAngle: 1.45,
    keplerSpeed: 0.24,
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
    bumpScale: 0.02,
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
  const oceanTube = buildOrbitTube(17.2, 14.4, oceanEuler, oceanOffset, 0x38bdf8, 0.54, 0.022);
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
    semiMajor: 17.2,
    semiMinor: 14.4,
    initialAngle: -1.1,
    keplerSpeed: 0.135,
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
    bumpScale: 0.03,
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
    bumpScale: 0.03,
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
  const emeraldTube = buildOrbitTube(19.4, 16.0, emeraldEuler, emeraldOffset, 0x34d399, 0.52, 0.022);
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
    semiMajor: 19.4,
    semiMinor: 16.0,
    initialAngle: 2.75,
    keplerSpeed: 0.11,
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
  const iceTube = buildOrbitTube(22.2, 19.6, iceEuler, iceOffset, 0x67e8f9, 0.5, 0.023);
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
    semiMajor: 22.2,
    semiMinor: 19.6,
    initialAngle: 0.15,
    keplerSpeed: 0.092,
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
    bumpScale: 0.018,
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
  const violetTube = buildOrbitTube(25.2, 21.8, violetEuler, violetOffset, 0xc084fc, 0.48, 0.024);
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
    semiMajor: 25.2,
    semiMinor: 21.8,
    initialAngle: -2.95,
    keplerSpeed: 0.078,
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
  });

  // ---------------------------------------------------------------------------
  // Dynamic Custom Planet Spawner (Left-Click Creation across 16 Rich Archetypes)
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
  ];

  const customBlackHoles: CustomBlackHoleSpec[] = [];
  let customBhCounter = 0;

  const notifyCustomCatalog = () => {
    const activeCount = dynamicBodies.filter((b) => b.isCustom && !b.permanentlyAbsorbed).length;
    callbacks.onCustomCatalogChange?.({ ...customCatalog }, activeCount);
  };

  const notifyCustomBlackHoles = () => {
    callbacks.onCustomBlackHolesChange?.(customBlackHoles.map((bh) => ({ ...bh.settings })));
  };

  function refreshCustomBhCatalogInfo(bh: CustomBlackHoleSpec) {
    const s = bh.settings;
    customCatalog[bh.id] = {
      id: bh.id,
      title: s.label,
      category: 'Hố Đen Tùy Chỉnh',
      summary:
        'Hố đen độc lập tạo bằng thao tác nhấp chuột. Tương tác lực hấp dẫn đa vật thể và xoáy triều đĩa bồi tụ hai chiều với mọi hố đen khác trong hệ.',
      isCustom: true,
      isCustomBlackHole: true,
      metrics: [
        { label: 'Kích thước chân trời', value: `${(bh.baseHorizonRadius * s.size).toFixed(2)} R₀` },
        { label: 'Lực hút riêng', value: `${s.gravityStrength.toFixed(2)}x` },
        { label: 'Số hạt đĩa', value: `${Math.round(s.diskParticleCount / 1000)}k hạt` },
      ],
    };
  }

  let absorbedTotal = 0;
  let collisionTotal = 0;
  let mergedTotal = 0;

  function emitStats() {
    let captured = 0;
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (b.group.visible && b.hostStarId !== null) captured += 1;
    }
    callbacks.onPhysicsStats?.(absorbedTotal, collisionTotal, mergedTotal, captured, binaryMerged);
  }

  function resolveEvolutionBranch(body: DynamicBodySpec): 'star' | 'crystal' | 'void' {
    if (body.preferredBranch && body.preferredBranch !== 'auto') {
      return body.preferredBranch;
    }
    const tag = body.archetypeTag;
    if (
      tag === 'oceanic' ||
      tag === 'ringed_ice' ||
      tag === 'crystal_icy' ||
      tag === 'emerald_moon' ||
      tag === 'jade_archipelago' ||
      tag === 'cyber_aurora' ||
      body.key === 'ocean' ||
      body.key === 'emerald' ||
      body.key === 'ice_ringed' ||
      body.key === 'dwarf'
    ) {
      return 'crystal';
    }
    if (
      tag === 'obsidian_core' ||
      tag === 'violet_storm' ||
      tag === 'bismuth_prism' ||
      tag === 'toxic_sulfur' ||
      body.key === 'violet_gas'
    ) {
      return 'void';
    }
    return 'star';
  }

  const BRANCH_LABELS: Record<'star' | 'crystal' | 'void', string> = {
    star: 'Sao Nhiệt Hạch',
    crystal: 'Tinh Thể Băng',
    void: 'Hư Không & Kỳ Dị',
  };

  const BRANCH_STAGE_NAMES: Record<'star' | 'crystal' | 'void', string[]> = {
    star: [
      'Hành tinh Nguyên bản',
      'Siêu Dung nham (Cấp 1)',
      'Khí Vành Đai Hoàng kim (Cấp 2)',
      'Sao Lùn Nâu · Tiền Sao Chủ (Cấp 3)',
      'Sao Chủ Dãy Chính G2V (Cấp 4)',
      'Sao Siêu Khổng Lồ Xanh (Cấp 5)',
      'Sao Xung Pulsar Tia Cực (Cấp 6)',
      'Sao Từ Magnetar Bão Từ (Cấp 7)',
      'Siêu Tân Tinh Hypernova (Cấp 8)',
      'Lõi Chuẩn Tinh Quasar (Cấp 9)',
      'Thiên Đế Ánh Sáng Tối Thượng (Cấp 10)',
    ],
    crystal: [
      'Hành tinh Nguyên bản',
      'Siêu Băng Tinh Thể (Cấp 1)',
      'Khí Băng Đai Kép (Cấp 2)',
      'Sao Bạch Tinh Thể (Cấp 3)',
      'Sao Chủ Ngọc Bích (Cấp 4)',
      'Siêu Sao Kim Cương (Cấp 5)',
      'Sao Xung Lam Tinh (Cấp 6)',
      'Tinh Thể Từ Trường (Cấp 7)',
      'Vương Miện Băng Vĩnh Cửu (Cấp 8)',
      'Chuẩn Tinh Lam Ngọc (Cấp 9)',
      'Kỳ Dị Lăng Kính Tối Thượng (Cấp 10)',
    ],
    void: [
      'Hành tinh Nguyên bản',
      'Vỏ Hắc Diện Rạn Plasma (Cấp 1)',
      'Thế Giới Bão Tím & Đai Đá (Cấp 2)',
      'Sao Lùn Hư Không (Cấp 3)',
      'Sao Bóng Tối Hồng Ngoại (Cấp 4)',
      'Siêu Sao Tinh Vân Tím (Cấp 5)',
      'Sao Xung Hư Không (Cấp 6)',
      'Magnetar Tím Bóng Đêm (Cấp 7)',
      'Tiền Chân Trời Hấp Dẫn (Cấp 8)',
      'Hố Đen Mini Hư Không (Cấp 9)',
      'Kỳ Dị Hư Không Tối Thượng (Cấp 10)',
    ],
  };

  function refreshBodyCatalogInfo(body: DynamicBodySpec) {
    const isStarBody =
      body.isHostStar || body.evolutionStage >= 3 || body.id === 'sun' || body.id === 'dwarf';
    const branch = body.resolvedBranch ?? resolveEvolutionBranch(body);
    const stageNames = BRANCH_STAGE_NAMES[branch];
    const stageLabel = stageNames[Math.min(body.evolutionStage, 10)];

    const satCount = body.isHostStar
      ? dynamicBodies.filter((p) => p.group.visible && p.hostStarId === body.id).length
      : 0;
    const hostBody = body.hostStarId ? dynamicBodies.find((h) => h.id === body.hostStarId) : null;
    const heatPct = Math.min(100, Math.round((body.diskExposure / Math.max(body.maxDiskExposure, 1)) * 100));

    customCatalog[body.id] = {
      id: body.id,
      title: body.label,
      category: body.isHostStar
        ? `${stageLabel} · ${satCount} hành tinh`
        : hostBody
          ? `Vệ tinh của ${hostBody.label}`
          : stageLabel,
      summary: body.isHostStar
        ? `Thiên thể tiến hóa Cấp ${body.evolutionStage}/10 theo nhánh ${BRANCH_LABELS[branch]}, đang giữ ${satCount} hành tinh quay quanh ổn định.`
        : hostBody
          ? `Hành tinh quay ổn định quanh ${hostBody.label}. Có thể chọn nhánh tiến hóa riêng khi va chạm tích tụ đủ khối lượng.`
          : `Thiên thể đã sáp nhập ${body.mergedCount} lần. Chọn nhánh tiến hóa bên dưới và va chạm thêm để mở khóa từ Cấp 1 đến Cấp 10.`,
      isCustom: body.isCustom,
      isStar: isStarBody,
      canChooseEvolutionBranch: true,
      evolutionBranch: body.preferredBranch ?? 'auto',
      evolutionStage: body.evolutionStage,
      isDestroyed: body.permanentlyAbsorbed,
      metrics: [
        { label: 'Bán kính', value: `${body.radius.toFixed(2)} R₀` },
        { label: 'Khối lượng', value: `${body.mass.toFixed(1)} M⊕` },
        { label: 'Tiến hóa', value: `Cấp ${body.evolutionStage}/10` },
        { label: 'Nhánh hiện tại', value: BRANCH_LABELS[branch] },
        {
          label: 'Va chạm chịu đựng',
          value: `${Math.min(body.collisionHits, body.maxHits)}/${body.maxHits}`,
        },
        { label: 'Quá nhiệt Đĩa', value: `${heatPct}%` },
      ],
    };
  }

  function disposeEvolvedVisuals(body: DynamicBodySpec) {
    body.evolvedTimeMats = [];
    body.evolvedOrbiters = undefined;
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

  function evolveBodyStage(body: DynamicBodySpec, targetStage: number) {
    const stage = Math.min(Math.max(targetStage, 1), 10);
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
    const orbiters: Array<{ obj: THREE.Object3D; speed: number }> = [];

    const r = body.radius;
    let newSpinMesh: THREE.Object3D;

    if (stage === 1) {
      const texArch: RandomPlanetArchetype =
        branch === 'crystal' ? 'crystal_icy' : branch === 'void' ? 'obsidian_core' : 'volcanic';
      const texSet = texBank.archetypes[texArch];
      const glowHex = branch === 'crystal' ? 0x38bdf8 : branch === 'void' ? 0xa855f7 : 0xff6b1a;

      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.052,
        emissiveMap: texSet.emissiveMap ?? null,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: texSet.emissiveMap ? 1.85 : 0.42,
        roughness: branch === 'crystal' ? 0.3 : 0.65,
        metalness: branch === 'crystal' ? 0.35 : 0.14,
      });
      newSpinMesh = new THREE.Mesh(sGeo, sMat);
      evGroup.add(newSpinMesh);
      evGeos.push(sGeo);
      evMats.push(sMat);

      const atGeo = new THREE.SphereGeometry(r * 1.11, 40, 40);
      const atMat = createPlanetAtmosphereMaterial(glowHex, 1.15, 2.7);
      evGroup.add(new THREE.Mesh(atGeo, atMat));
      evGeos.push(atGeo);
      evMats.push(atMat);

      if (branch === 'crystal') {
        const shardPivot = new THREE.Group();
        const shardGeo = new THREE.OctahedronGeometry(r * 0.17, 0);
        const shardMat = new THREE.MeshStandardMaterial({
          color: 0xa5f3fc,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.9,
          roughness: 0.18,
          metalness: 0.55,
        });
        evGeos.push(shardGeo);
        evMats.push(shardMat);
        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2;
          const m = new THREE.Mesh(shardGeo, shardMat);
          m.position.set(Math.cos(ang) * r * 1.48, (k - 1) * r * 0.18, Math.sin(ang) * r * 1.48);
          shardPivot.add(m);
        }
        evGroup.add(shardPivot);
        orbiters.push({ obj: shardPivot, speed: 1.35 });
      }

      body.label = `${body.baseLabel} · ${BRANCH_STAGE_NAMES[branch][1].replace(' (Cấp 1)', '')}`;
      updateTrailLineColor(body, glowHex);
    } else if (stage === 2) {
      const isIce = branch === 'crystal';
      const isVoid = branch === 'void';
      const rTex = isIce ? texBank.ringIce : texBank.ringAmber;
      const bodyMap = isVoid ? texBank.archetypes.violet_storm.map : rTex.planetMap;
      const atmoHex = isIce ? 0x67e8f9 : isVoid ? 0xc084fc : 0xf5b864;

      const sGeo = new THREE.SphereGeometry(r, 64, 64);
      const sMat = new THREE.MeshStandardMaterial({
        map: bodyMap,
        roughness: isIce ? 0.35 : 0.54,
        metalness: isVoid ? 0.25 : 0.1,
        emissive: new THREE.Color(isIce ? '#0e4f6e' : isVoid ? '#4c1d95' : '#4d2e14'),
        emissiveIntensity: 0.52,
      });
      newSpinMesh = new THREE.Mesh(sGeo, sMat);
      evGroup.add(newSpinMesh);
      evGeos.push(sGeo);
      evMats.push(sMat);

      const atGeo = new THREE.SphereGeometry(r * 1.1, 40, 40);
      const atMat = createPlanetAtmosphereMaterial(atmoHex, 1.0, 2.9);
      evGroup.add(new THREE.Mesh(atGeo, atMat));
      evGeos.push(atGeo);
      evMats.push(atMat);

      const ringCount = isIce ? 2 : 1;
      for (let rc = 0; rc < ringCount; rc++) {
        const innerR = r * (1.32 + rc * 0.15);
        const outerR = r * (2.52 + rc * 0.25);
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 112);
        const rp = ringGeo.attributes.position;
        const ruv = ringGeo.attributes.uv;
        for (let i = 0; i < rp.count; i++) {
          ruv.setXY(i, rp.getX(i) / (outerR * 2) + 0.5, rp.getY(i) / (outerR * 2) + 0.5);
        }
        const ringMat = new THREE.MeshStandardMaterial({
          map: rTex.ringMap,
          color: isVoid ? 0xc084fc : 0xffffff,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.55,
          emissive: new THREE.Color(atmoHex),
          emissiveIntensity: 0.48,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.set(
          Math.PI / 2 + (rc === 0 ? -0.34 : 0.42),
          rc === 0 ? 0.25 : -0.38,
          0,
        );
        evGroup.add(ringMesh);
        evGeos.push(ringGeo);
        evMats.push(ringMat);
      }

      if (isVoid) {
        const shardPivot = new THREE.Group();
        const shardGeo = new THREE.DodecahedronGeometry(r * 0.16, 0);
        const shardMat = new THREE.MeshStandardMaterial({
          color: 0x3b0764,
          emissive: 0xa855f7,
          emissiveIntensity: 0.85,
          roughness: 0.4,
          metalness: 0.5,
        });
        evGeos.push(shardGeo);
        evMats.push(shardMat);
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          const m = new THREE.Mesh(shardGeo, shardMat);
          m.position.set(Math.cos(ang) * r * 1.75, Math.sin(ang * 2) * r * 0.2, Math.sin(ang) * r * 1.75);
          shardPivot.add(m);
        }
        evGroup.add(shardPivot);
        orbiters.push({ obj: shardPivot, speed: -1.25 });
      }

      body.label = `${body.baseLabel} · ${BRANCH_STAGE_NAMES[branch][2].replace(' (Cấp 2)', '')}`;
      updateTrailLineColor(body, atmoHex);
    } else {
      // Stages 3..10 across 3 branches ('star', 'crystal', 'void')
      interface StagePalette {
        core: number;
        mid: number;
        rim: number;
        halo: number;
        trail: number;
        lightPower: number;
        titleTag: string;
        jets?: boolean;
        ring?: boolean;
        doubleRing?: boolean;
        crystals?: number;
        darkSingularity?: boolean;
      }

      const palMap: Record<'star' | 'crystal' | 'void', Record<number, StagePalette>> = {
        star: {
          3: { core: 0xffc899, mid: 0xb83814, rim: 0xff6b33, halo: 0xff7033, trail: 0xff8040, lightPower: 34, titleTag: 'Sao Lùn Nâu' },
          4: { core: 0xfff5c0, mid: 0xff8000, rim: 0xffcc4d, halo: 0xff9d24, trail: 0xffb84d, lightPower: 52, titleTag: 'Sao Chủ G2V' },
          5: { core: 0xf0fbff, mid: 0x0ea5e9, rim: 0x7dd3fc, halo: 0x38bdf8, trail: 0x60a5fa, lightPower: 74, titleTag: 'Siêu Khổng Lồ Xanh' },
          6: { core: 0xf5f3ff, mid: 0x6366f1, rim: 0x38bdf8, halo: 0x818cf8, trail: 0xa5b4fc, lightPower: 92, titleTag: 'Sao Xung Pulsar', jets: true },
          7: { core: 0xffffff, mid: 0xe879f9, rim: 0xfde047, halo: 0xf0abfc, trail: 0xf5d0fe, lightPower: 118, titleTag: 'Sao Từ Magnetar', jets: true, ring: true },
          8: { core: 0xffffff, mid: 0xf59e0b, rim: 0xfef08a, halo: 0xfbbf24, trail: 0xfde047, lightPower: 135, titleTag: 'Siêu Tân Tinh Hypernova', jets: true, ring: true, doubleRing: true },
          9: { core: 0xffffff, mid: 0x0284c7, rim: 0xfbbf24, halo: 0x38bdf8, trail: 0xfef08a, lightPower: 155, titleTag: 'Chuẩn Tinh Quasar', jets: true, ring: true, doubleRing: true },
          10: { core: 0xfffbeb, mid: 0xf59e0b, rim: 0xffffff, halo: 0xfde047, trail: 0xffffff, lightPower: 185, titleTag: 'Thiên Đế Ánh Sáng', jets: true, ring: true, doubleRing: true },
        },
        crystal: {
          3: { core: 0xe0f2fe, mid: 0x0284c7, rim: 0x7dd3fc, halo: 0x38bdf8, trail: 0x7dd3fc, lightPower: 36, titleTag: 'Sao Bạch Tinh Thể', crystals: 3 },
          4: { core: 0xecfdf5, mid: 0x059669, rim: 0x34d399, halo: 0x10b981, trail: 0x6ee7b7, lightPower: 52, titleTag: 'Sao Ngọc Bích', crystals: 4 },
          5: { core: 0xf8fafc, mid: 0x06b6d4, rim: 0xa5f3fc, halo: 0x22d3ee, trail: 0x67e8f9, lightPower: 72, titleTag: 'Siêu Sao Kim Cương', crystals: 4, ring: true },
          6: { core: 0xf0f9ff, mid: 0x2563eb, rim: 0x22d3ee, halo: 0x38bdf8, trail: 0x7dd3fc, lightPower: 92, titleTag: 'Sao Xung Lam Tinh', jets: true, crystals: 5 },
          7: { core: 0xffffff, mid: 0x14b8a6, rim: 0x67e8f9, halo: 0x2dd4bf, trail: 0x99f6e4, lightPower: 118, titleTag: 'Tinh Thể Từ Trường', jets: true, ring: true, crystals: 6 },
          8: { core: 0xffffff, mid: 0x0ea5e9, rim: 0x2dd4bf, halo: 0x67e8f9, trail: 0xa5f3fc, lightPower: 138, titleTag: 'Vương Miện Băng', jets: true, ring: true, doubleRing: true, crystals: 6 },
          9: { core: 0xf0fdfa, mid: 0x0891b2, rim: 0x5eead4, halo: 0x22d3ee, trail: 0x5eead4, lightPower: 158, titleTag: 'Chuẩn Tinh Lam Ngọc', jets: true, ring: true, doubleRing: true, crystals: 7 },
          10: { core: 0xffffff, mid: 0x38bdf8, rim: 0xe879f9, halo: 0x67e8f9, trail: 0xf0abfc, lightPower: 185, titleTag: 'Kỳ Dị Lăng Kính', jets: true, ring: true, doubleRing: true, crystals: 8 },
        },
        void: {
          3: { core: 0xe9d5ff, mid: 0x581c87, rim: 0xa855f7, halo: 0x9333ea, trail: 0xc084fc, lightPower: 34, titleTag: 'Sao Lùn Hư Không' },
          4: { core: 0xf5d0fe, mid: 0x7e22ce, rim: 0xc084fc, halo: 0xa855f7, trail: 0xd8b4fe, lightPower: 52, titleTag: 'Sao Bóng Tối' },
          5: { core: 0xfdf4ff, mid: 0x4c1d95, rim: 0xe879f9, halo: 0xc084fc, trail: 0xe879f9, lightPower: 72, titleTag: 'Siêu Sao Tinh Vân Tím', ring: true },
          6: { core: 0xfaf5ff, mid: 0x312e81, rim: 0xc084fc, halo: 0xa855f7, trail: 0xc084fc, lightPower: 92, titleTag: 'Sao Xung Hư Không', jets: true },
          7: { core: 0xffffff, mid: 0x581c87, rim: 0xf472b6, halo: 0xe879f9, trail: 0xf472b6, lightPower: 118, titleTag: 'Magnetar Bóng Đêm', jets: true, ring: true },
          8: { core: 0x050208, mid: 0x3b0764, rim: 0xc084fc, halo: 0xa855f7, trail: 0xc084fc, lightPower: 95, titleTag: 'Tiền Chân Trời', ring: true, darkSingularity: true },
          9: { core: 0x000000, mid: 0x4c1d95, rim: 0xfbbf24, halo: 0xc084fc, trail: 0xe879f9, lightPower: 125, titleTag: 'Hố Đen Mini Hư Không', jets: true, ring: true, doubleRing: true, darkSingularity: true },
          10: { core: 0x000000, mid: 0x581c87, rim: 0xfde047, halo: 0xe879f9, trail: 0xfde047, lightPower: 160, titleTag: 'Kỳ Dị Hư Không Tối Thượng', jets: true, ring: true, doubleRing: true, darkSingularity: true },
        },
      };

      const pal = palMap[branch][stage] ?? palMap.star[4];

      const sGeo = new THREE.SphereGeometry(r, 96, 96);
      if (pal.darkSingularity) {
        const horMat = createEventHorizonMaterial();
        newSpinMesh = new THREE.Mesh(sGeo, horMat);
        evGroup.add(newSpinMesh);
        evGeos.push(sGeo);
        evMats.push(horMat);

        const phGeo = new THREE.TorusGeometry(r * 1.18, r * 0.06, 16, 80);
        const phMat = new THREE.MeshBasicMaterial({
          color: pal.rim,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const phTiltGroup = new THREE.Group();
        phTiltGroup.rotation.set(-0.18, 0, 0.25);
        const phSpinGroup = new THREE.Group();
        const phMesh = new THREE.Mesh(phGeo, phMat);
        phMesh.rotation.x = Math.PI / 2;
        phSpinGroup.add(phMesh);
        phTiltGroup.add(phSpinGroup);
        evGroup.add(phTiltGroup);
        evGeos.push(phGeo);
        evMats.push(phMat);
        orbiters.push({ obj: phSpinGroup, speed: 1.8 });
      } else {
        const sMat = createHighDefStarMaterial({
          coreColor: pal.core,
          midColor: pal.mid,
          rimColor: pal.rim,
          spotDarkness: stage >= 6 ? 0.2 : 0.44,
          flareStrength: 1.0 + (stage - 3) * 0.18,
          granuleScale: 7.5 + stage * 0.65,
        });
        newSpinMesh = new THREE.Mesh(sGeo, sMat);
        evGroup.add(newSpinMesh);
        evGeos.push(sGeo);
        evMats.push(sMat);
        timeMats.push(sMat);
      }

      const corGeo = new THREE.SphereGeometry(r * 1.16, 56, 56);
      const corMat = createPlanetAtmosphereMaterial(pal.rim, pal.darkSingularity ? 1.7 : 1.45, 2.2);
      evGroup.add(new THREE.Mesh(corGeo, corMat));
      evGeos.push(corGeo);
      evMats.push(corMat);

      const haloMat = new THREE.SpriteMaterial({
        map: softSprite,
        color: pal.halo,
        transparent: true,
        opacity: stage >= 8 ? 0.85 : 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSpr = new THREE.Sprite(haloMat);
      haloSpr.scale.set(r * (4.2 + stage * 0.16), r * (4.2 + stage * 0.16), 1);
      evGroup.add(haloSpr);
      evMats.push(haloMat);

      const burstMat = new THREE.SpriteMaterial({
        map: crispSprite,
        color: pal.darkSingularity ? pal.halo : pal.core,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burstSpr = new THREE.Sprite(burstMat);
      burstSpr.scale.set(r * 3.5, r * 3.5, 1);
      evGroup.add(burstSpr);
      evMats.push(burstMat);

      if (pal.jets) {
        const jetLen = r * (stage >= 9 ? 6.8 : stage === 8 ? 6.0 : stage === 7 ? 5.4 : 4.2);
        const jetGeo = new THREE.CylinderGeometry(r * 0.44, r * 0.08, jetLen, 24, 1, true);
        const jetMat = createPolarJetMaterial(pal.halo);
        evGeos.push(jetGeo);
        evMats.push(jetMat);
        timeMats.push(jetMat);

        const northJet = new THREE.Mesh(jetGeo, jetMat);
        northJet.position.y = r + jetLen * 0.48;
        newSpinMesh.add(northJet);

        const southJet = new THREE.Mesh(jetGeo, jetMat);
        southJet.rotation.x = Math.PI;
        southJet.position.y = -(r + jetLen * 0.48);
        newSpinMesh.add(southJet);
      }

      if (pal.ring) {
        const magRingGeo = new THREE.TorusGeometry(r * 1.85, r * 0.055, 16, 96);
        const magRingMat = new THREE.MeshBasicMaterial({
          color: pal.rim,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const magRing = new THREE.Mesh(magRingGeo, magRingMat);
        magRing.rotation.set(Math.PI / 2 - 0.28, 0.35, 0);
        newSpinMesh.add(magRing);
        evGeos.push(magRingGeo);
        evMats.push(magRingMat);
      }

      if (pal.doubleRing) {
        const ring2Geo = new THREE.TorusGeometry(r * 2.38, r * 0.045, 16, 96);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: pal.halo,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring2TiltGroup = new THREE.Group();
        ring2TiltGroup.rotation.set(0.48, 0.2, -0.42);
        const ring2SpinGroup = new THREE.Group();
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.rotation.x = Math.PI / 2;
        ring2SpinGroup.add(ring2);
        ring2TiltGroup.add(ring2SpinGroup);
        evGroup.add(ring2TiltGroup);
        evGeos.push(ring2Geo);
        evMats.push(ring2Mat);
        orbiters.push({ obj: ring2SpinGroup, speed: -1.45 });
      }

      if (stage === 10) {
        const apexGeo = new THREE.TorusGeometry(r * 2.85, r * 0.036, 14, 96);
        const apexMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const apexTiltGroup = new THREE.Group();
        apexTiltGroup.rotation.set(0.55 - Math.PI / 2, 0.25, Math.PI / 3);
        const apexSpinGroup = new THREE.Group();
        const apexRing = new THREE.Mesh(apexGeo, apexMat);
        apexRing.rotation.x = Math.PI / 2;
        apexSpinGroup.add(apexRing);
        apexTiltGroup.add(apexSpinGroup);
        evGroup.add(apexTiltGroup);
        evGeos.push(apexGeo);
        evMats.push(apexMat);
        orbiters.push({ obj: apexSpinGroup, speed: 2.15 });
      }

      if (pal.crystals && pal.crystals > 0) {
        const crysPivot = new THREE.Group();
        const cGeo = new THREE.OctahedronGeometry(r * 0.18, 0);
        const cMat = new THREE.MeshStandardMaterial({
          color: pal.core,
          emissive: pal.halo,
          emissiveIntensity: 1.25,
          roughness: 0.15,
          metalness: 0.6,
        });
        evGeos.push(cGeo);
        evMats.push(cMat);
        for (let k = 0; k < pal.crystals; k++) {
          const ang = (k / pal.crystals) * Math.PI * 2;
          const m = new THREE.Mesh(cGeo, cMat);
          const distC = r * (2.05 + (k % 2) * 0.45);
          m.position.set(Math.cos(ang) * distC, Math.sin(ang * 2) * r * 0.35, Math.sin(ang) * distC);
          crysPivot.add(m);
        }
        evGroup.add(crysPivot);
        orbiters.push({ obj: crysPivot, speed: 1.2 });
      }

      const starLight = new THREE.PointLight(pal.rim, pal.lightPower, 52, 1.35);
      evGroup.add(starLight);

      body.isHostStar = true;
      body.hostStarId = null;
      body.localOrbitRing.visible = false;
      body.label = `${pal.titleTag} (${body.baseLabel})`;
      updateTrailLineColor(body, pal.trail);
    }

    body.evolvedVisualGroup = evGroup;
    body.evolvedResources = { geometries: evGeos, materials: evMats, textures: evTexs };
    body.evolvedTimeMats = timeMats;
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

  function resetBodyToBaseForm(body: DynamicBodySpec) {
    disposeEvolvedVisuals(body);
    body.baseVisualGroup.visible = true;
    body.spinMesh = body.baseSpinMesh;
    body.label = body.baseLabel;
    body.radius = body.baseRadius;
    body.mass = body.baseMass;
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
      Math.pow(45000 / count, 0.35),
      0.75,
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

  function spawnCustomBlackHoleAt(worldPos: THREE.Vector3): CustomBlackHoleSpec | null {
    if (customBlackHoles.length >= MAX_CUSTOM_BHS) {
      const oldest = customBlackHoles.shift()!;
      if (followBodyId === oldest.id) stopFollowing();
      disposeCustomBlackHoleSpec(oldest);
    }

    customBhCounter += 1;
    const id = `custom_bh_${customBhCounter}`;
    const label = `Hố Đen Tạo Thêm #${customBhCounter}`;
    const baseHorR = horizonRadius;

    const cGeos: THREE.BufferGeometry[] = [];
    const cMats: THREE.Material[] = [];

    const rootGroup = new THREE.Group();
    const minBhDist = horizonRadius * currentBhScale + baseHorR * 1.6;
    const relBh = worldPos.clone().sub(bh1Pos);
    if (relBh.lengthSq() < 0.01) relBh.set(17, 0, 0);
    const clampedLen = THREE.MathUtils.clamp(relBh.length(), minBhDist, 135.0);
    const spawnPos = bh1Pos.clone().add(relBh.normalize().multiplyScalar(clampedLen));
    rootGroup.position.copy(spawnPos);
    scene.add(rootGroup);

    const horGeo = new THREE.SphereGeometry(baseHorR, 64, 64);
    const horMat = createEventHorizonMaterial();
    const horMesh = new THREE.Mesh(horGeo, horMat);
    horMesh.renderOrder = 1;
    rootGroup.add(horMesh);
    cGeos.push(horGeo);
    cMats.push(horMat);

    const occGeo = new THREE.SphereGeometry(1.94, 48, 48);
    const occMesh = new THREE.Mesh(occGeo, coreOcclusionMat);
    occMesh.renderOrder = 7;
    rootGroup.add(occMesh);
    cGeos.push(occGeo);

    const lensGeo = new THREE.PlaneGeometry(13.8, 13.8);
    const lensMat = createLensingHaloMaterial();
    const lensQuad = new THREE.Mesh(lensGeo, lensMat);
    lensQuad.renderOrder = 2;
    rootGroup.add(lensQuad);
    cGeos.push(lensGeo);
    cMats.push(lensMat);

    const phGeo = new THREE.TorusGeometry(2.26, 0.065, 16, 96);
    const phMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const phMesh = new THREE.Mesh(phGeo, phMat);
    phMesh.renderOrder = 3;
    rootGroup.add(phMesh);
    cGeos.push(phGeo);
    cMats.push(phMat);

    const cDiskTiltGroup = new THREE.Group();
    cDiskTiltGroup.rotation.set((Math.random() - 0.5) * 0.16, 0, (Math.random() - 0.5) * 0.16);
    rootGroup.add(cDiskTiltGroup);

    const cPlasmaGeo = new THREE.RingGeometry(2.24, 15.0, 128, 8);
    const cPlasmaMat = createInnerPlasmaDiskMaterial();
    const cPlasmaMesh = new THREE.Mesh(cPlasmaGeo, cPlasmaMat);
    cPlasmaMesh.rotation.x = -Math.PI / 2;
    cPlasmaMesh.renderOrder = 4;
    cDiskTiltGroup.add(cPlasmaMesh);
    cGeos.push(cPlasmaGeo);
    cMats.push(cPlasmaMat);

    // Accretion disk particle ring (Identical 5-stop incandescent palette up to 60,000 particles)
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
      const r = 2.30 + Math.pow(u, 1.85) * 20.8;
      const a = randC() * Math.PI * 2;
      const sp = (1.68 / Math.pow(r, 1.15)) * (0.9 + randC() * 0.2);
      const vSpread = (randC() + randC() + randC()) / 3 - 0.5;
      const diskThick = 0.22 + Math.min(r * 0.08, 1.35) * (0.65 + randC() * 0.65);
      const h = vSpread * diskThick * 2.0;
      const tN = THREE.MathUtils.clamp((r - 2.30) / 20.5, 0, 1);

      if (tN < 0.085) tempColor.lerpColors(cWhiteHot, cGold, tN / 0.085);
      else if (tN < 0.26) tempColor.lerpColors(cGold, cOrange, (tN - 0.085) / 0.175);
      else if (tN < 0.62) tempColor.lerpColors(cOrange, cCrimson, (tN - 0.26) / 0.36);
      else tempColor.lerpColors(cCrimson, cDarkRed, (tN - 0.62) / 0.38);

      const lum = 0.72 + randC() * 0.52;
      colArr[i * 3] = tempColor.r * lum;
      colArr[i * 3 + 1] = tempColor.g * lum;
      colArr[i * 3 + 2] = tempColor.b * lum;

      radArr[i] = r;
      angArr[i] = a;
      spdArr[i] = sp;
      hgtArr[i] = h;
      sizArr[i] = (0.38 + randC() * 0.85) * (tN < 0.14 ? 1.25 : 1.0);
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

    const dMat = createAccretionDiskMaterial(softSprite, pixelRatio);
    dMat.uniforms.uHorizonRadius.value = baseHorR;
    const dPoints = new THREE.Points(dGeo, dMat);
    dPoints.frustumCulled = false;
    dPoints.renderOrder = 5;
    cDiskTiltGroup.add(dPoints);
    cGeos.push(dGeo);
    cMats.push(dMat);

    const pGeo = new THREE.SphereGeometry(2.3, 16, 16);
    const pMesh = new THREE.Mesh(pGeo, proxyMat);
    pMesh.layers.set(1);
    pMesh.userData.inspectId = id;
    rootGroup.add(pMesh);
    clickableProxies.push(pMesh);
    cGeos.push(pGeo);

    // Circular orbital velocity around BH1 matching gravitational scale
    const rel = spawnPos.clone().sub(bh1Pos);
    const baseBhSz = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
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
        size: 1.0,
        gravityStrength: 1.0,
        diskBrightness: 1.0,
        diskParticleCount: 45000,
        lensingIntensity: 1.0,
        dopplerBeaming: true,
        massRatio: 0.72,
      },
      pos: spawnPos.clone(),
      vel: initVel,
      baseHorizonRadius: baseHorR,
      rootGroup,
      horizonMat: horMat,
      lensingQuad: lensQuad,
      lensingMat: lensMat,
      photonTorus: phMesh,
      photonTorusMat: phMat,
      plasmaMat: cPlasmaMat,
      diskGeo: dGeo,
      diskMat: dMat,
      proxy: pMesh,
      geometries: cGeos,
      materials: cMats,
    };

    syncCustomBhParticles(spec);
    customBlackHoles.push(spec);
    refreshCustomBhCatalogInfo(spec);
    notifyCustomCatalog();
    notifyCustomBlackHoles();
    triggerShockwave(spawnPos, 0xc084fc, 5.2, 0.85);
    emitCollisionBurst(spawnPos, 1.0, 0.65, 0.95, 70, 3.6, 0.48);

    callbacks.onSelectTarget(id);
    return spec;
  }

  const updateCustomBlackHole = (id: string, patch: Partial<CustomBlackHoleSettings>) => {
    const bh = customBlackHoles.find((b) => b.id === id);
    if (!bh) return;
    bh.settings = { ...bh.settings, ...patch };
    if (patch.size !== undefined) {
      bh.settings.massRatio = THREE.MathUtils.clamp(patch.size * 0.72, 0.25, 1.8);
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
      midHex: 0xc084fc,
      edgeHex: 0x4c1d95,
      shockHex: 0xfde047,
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

      baseVisual.add(new THREE.PointLight(sPal.rim, 54, 42, 1.4));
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

      const sphereGeo = new THREE.SphereGeometry(planetRadius, 56, 56);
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
            ? 0.048
            : 0.02,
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
          bumpScale: 0.025,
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

      // Planetary Asteroid Accretion Disk (44 orbiting rocky/iron/icy miniature asteroids + dust halo)
      if (options?.withAsteroidDisk) {
        const diskPivot = new THREE.Group();
        diskPivot.rotation.set(0.28, 0.15, -0.22);
        baseVisual.add(diskPivot);

        const dustGeo = new THREE.RingGeometry(planetRadius * 1.35, planetRadius * 3.15, 72);
        const dustMat = new THREE.MeshBasicMaterial({
          color: meta.atmoHex,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const dustMesh = new THREE.Mesh(dustGeo, dustMat);
        dustMesh.rotation.x = Math.PI / 2;
        diskPivot.add(dustMesh);
        localGeos.push(dustGeo);
        localMats.push(dustMat);

        const rockCount = 44;
        const rockGeo = createSculptedAsteroidGeometry(planetRadius * 3.1 + customCounter, 1.25, 0.82, 1.05);
        const rockMat = new THREE.MeshStandardMaterial({
          map: asteroidTex.map,
          bumpMap: asteroidTex.bumpMap,
          bumpScale: 0.032,
          roughnessMap: asteroidTex.roughnessMap,
          roughness: 0.7,
          metalness: 0.34,
          emissive: new THREE.Color('#2a1c14'),
          emissiveIntensity: 0.35,
        });
        const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
        rockInst.frustumCulled = false;
        diskPivot.add(rockInst);
        localGeos.push(rockGeo);
        localMats.push(rockMat);

        const items: NonNullable<DynamicBodySpec['asteroidDiskMeta']>['items'] = [];
        for (let k = 0; k < rockCount; k++) {
          const ang = (k / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
          const rad = planetRadius * (1.42 + Math.random() * 1.68);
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

          tempColor.set(
            k % 3 === 0 ? '#a89f96' : k % 3 === 1 ? '#d4b896' : '#a5f3fc',
          );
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

      // Diverse Sub-Moons System (3–4 distinct geological moons + local orbit rings)
      if (options?.withSubMoons) {
        const moonCount = 3 + (customCounter % 2);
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
        ];

        for (let m = 0; m < moonCount; m++) {
          const mt = moonTypes[(m + customCounter) % moonTypes.length];
          const orbitR = planetRadius * (1.68 + m * 0.62);
          const pivot = new THREE.Group();
          pivot.rotation.set((Math.random() - 0.5) * 0.26, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.26);
          baseVisual.add(pivot);

          // Faint concentric moon orbit ring
          const mRingPts: THREE.Vector3[] = [];
          for (let seg = 0; seg < 48; seg++) {
            const a = (seg / 48) * Math.PI * 2;
            mRingPts.push(new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR));
          }
          const mRingGeo = new THREE.BufferGeometry().setFromPoints(mRingPts);
          const mRingMat = new THREE.LineBasicMaterial({
            color: mt.ringHex,
            transparent: true,
            opacity: 0.34,
          });
          pivot.add(new THREE.LineLoop(mRingGeo, mRingMat));
          localGeos.push(mRingGeo);
          localMats.push(mRingMat);

          const mGeo = new THREE.SphereGeometry(planetRadius * mt.radMult, 24, 24);
          const mMat = new THREE.MeshStandardMaterial({
            map: mt.tex ? mt.tex.map : asteroidTex.map,
            bumpMap: mt.tex ? mt.tex.bumpMap : asteroidTex.bumpMap,
            bumpScale: 0.032,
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

    const bowGeo = new THREE.SphereGeometry(planetRadius * 1.2, 32, 32);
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
      : THREE.MathUtils.clamp(relFromBh.length(), minCoreDist, 135.0);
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
      const baseBhSz = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
      const bhPull = config.gravityEnabled ? config.gravityStrength : 1.0;
      const m1F = binaryMerged ? 1.0 + config.binaryMassRatio : 1.0;
      const orbSpeed = Math.sqrt(
        (MU_GRAVITY * bhPull * Math.pow(baseBhSz, 1.35) * m1F) / Math.max(dist, 3.2),
      );
      bodySpec.vel.copy(zAxis).multiplyScalar(orbSpeed);
    }

    bodySpec.group.position.copy(bodySpec.pos);
    seedTrailBuffer(bodySpec);

    dynamicBodies.push(bodySpec);
    refreshBodyCatalogInfo(bodySpec);
    triggerShockwave(bodySpec.pos, orbitColorHex, isStarHost ? 4.4 : 2.8, 0.7);
    notifyCustomCatalog();
    return bodySpec;
  };

  const spawnRandomPlanetAt = (worldPoint: THREE.Vector3) => {
    createCustomBodyAt(worldPoint);
  };

  const spawnPlanetWithAsteroidDisk = (worldPoint?: THREE.Vector3) => {
    const targetPos =
      worldPoint ??
      bh1Pos
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(customCounter * 1.4) * (24.0 * currentBhScale),
            (Math.random() - 0.5) * 1.6,
            Math.sin(customCounter * 1.4) * (24.0 * currentBhScale),
          ),
        );
    const created = createCustomBodyAt(targetPos, {
      withAsteroidDisk: true,
      radius: 0.62 + Math.random() * 0.25,
    });
    callbacks.onSelectTarget(created.id);
    if (!worldPoint) focusBodyById(created.id);
  };

  const spawnPlanetWithMoons = (worldPoint?: THREE.Vector3) => {
    const targetPos =
      worldPoint ??
      bh1Pos
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(customCounter * 1.9 + 1.0) * (25.5 * currentBhScale),
            (Math.random() - 0.5) * 1.6,
            Math.sin(customCounter * 1.9 + 1.0) * (25.5 * currentBhScale),
          ),
        );
    const created = createCustomBodyAt(targetPos, {
      withSubMoons: true,
      radius: 0.68 + Math.random() * 0.25,
    });
    callbacks.onSelectTarget(created.id);
    if (!worldPoint) focusBodyById(created.id);
  };

  let starSystemCounter = 0;
  const STAR_SYSTEM_PALETTES = [
    { core: 0xfff5c0, mid: 0xff8000, rim: 0xffc145, trail: 0xffb84d, tag: 'Hệ Sao Hoàng Kim' },
    { core: 0xf0fbff, mid: 0x0ea5e9, rim: 0x7dd3fc, trail: 0x60a5fa, tag: 'Hệ Sao Lam Thanh' },
    { core: 0xffe4d6, mid: 0xef4444, rim: 0xf97316, trail: 0xfb923c, tag: 'Hệ Sao Hồng Nhiệt' },
    { core: 0xfaf5ff, mid: 0xa855f7, rim: 0xe879f9, trail: 0xd8b4fe, tag: 'Hệ Sao Tinh Vân' },
  ];

  const spawnStarSystem = (worldPoint?: THREE.Vector3) => {
    starSystemCounter += 1;
    const pal = STAR_SYSTEM_PALETTES[(starSystemCounter - 1) % STAR_SYSTEM_PALETTES.length];

    let spawnCenter: THREE.Vector3;
    if (worldPoint) {
      const minHostDist = horizonRadius * currentBhScale + 4.5;
      const rel = worldPoint.clone().sub(bh1Pos);
      if (rel.lengthSq() < 0.01) rel.set(27.5, 0, 0);
      const rHost = THREE.MathUtils.clamp(rel.length(), minHostDist, 130.0);
      spawnCenter = bh1Pos.clone().add(rel.normalize().multiplyScalar(rHost));
    } else {
      const ang = (starSystemCounter * 2.15) % (Math.PI * 2);
      const rad = Math.max(DISK_THERMAL_RADIUS * currentBhScale + 9.5, 27.5) + (starSystemCounter % 2) * 5.0;
      spawnCenter = bh1Pos.clone().add(
        new THREE.Vector3(Math.cos(ang) * rad, (Math.random() - 0.5) * 1.4, Math.sin(ang) * rad),
      );
    }

    const host = createCustomBodyAt(spawnCenter, {
      isStarHost: true,
      radius: 1.24,
      titleOverride: `${pal.tag} #${starSystemCounter}`,
      starPalette: pal,
    });
    host.starSystemId = host.id;
    host.systemDisrupted = false;

    // 4 well-spaced, non-overlapping stable planetary orbits around the new Host Star
    const activeGScale = config.planetMutualGravity ? Math.max(config.planetGravityScale, 0.2) : 1.0;
    const gEff = 0.55 * activeGScale * 1.28;
    const orbitSpecs: Array<{
      dist: number;
      ang: number;
      tilt: number;
      arch: RandomPlanetArchetype;
      rad: number;
      name: string;
    }> = [
      { dist: host.radius + 1.85, ang: 0.45, tilt: 0.05, arch: 'volcanic', rad: 0.28, name: `Hành tinh Nội ${starSystemCounter}-b` },
      { dist: host.radius + 3.25, ang: 2.15, tilt: -0.04, arch: 'terrestrial', rad: 0.35, name: `Hành tinh Xanh ${starSystemCounter}-c` },
      { dist: host.radius + 4.85, ang: 3.85, tilt: 0.06, arch: 'oceanic', rad: 0.42, name: `Đại dương ${starSystemCounter}-d` },
      { dist: host.radius + 6.75, ang: 5.25, tilt: -0.05, arch: 'ringed_ice', rad: 0.48, name: `Khí Vành đai ${starSystemCounter}-e` },
    ];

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

      createCustomBodyAt(pWorld, {
        archetype: sp.arch,
        radius: sp.rad,
        customVel: pVel,
        hostStarId: host.id,
        starSystemId: host.id,
        titleOverride: sp.name,
      });
    }

    refreshBodyCatalogInfo(host);
    notifyCustomCatalog();
    emitStats();
    callbacks.onSelectTarget(host.id);
    if (!worldPoint) {
      focusBodyById(host.id);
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

  function getBh2VisualScale(cfg: SimulationConfig): number {
    return THREE.MathUtils.clamp(Math.cbrt(cfg.binaryMassRatio / 0.65) * 0.92, 0.74, 1.15);
  }

  function resetBinaryState(cfg: SimulationConfig) {
    binaryMerged = false;
    binaryMergeFlash = 0;
    const baseSize = THREE.MathUtils.clamp(cfg.blackHoleSize, 0.5, 2.2);
    const bh2VisScale = getBh2VisualScale(cfg);
    bh1RootGroup.scale.setScalar(baseSize);
    bh2RootGroup.scale.setScalar(baseSize * bh2VisScale);
    bh2PointLight.intensity = cfg.binaryBlackHole ? 95 * Math.min(cfg.diskBrightness, 1.8) : 0;

    if (!cfg.binaryBlackHole) {
      bh1Pos.set(0, 0, 0);
      bh1Vel.set(0, 0, 0);
      bh2Pos.set(999, 0, 0);
      bh2Vel.set(0, 0, 0);
      bh1RootGroup.position.set(0, 0, 0);
      bh2RootGroup.visible = false;
      tidalBridgePoints.visible = false;
      return;
    }

    const m1 = 1.0;
    const m2 = cfg.binaryMassRatio;
    const mTotal = m1 + m2;
    const sep = 17.5 * Math.max(1.0, baseSize * 0.88) * Math.max(1.0, bh2VisScale * 0.95);

    // Place BH1 and BH2 around their shared barycenter (0, 0, 0)
    bh1Pos.set(-sep * (m2 / mTotal), 0, 0);
    bh2Pos.set(sep * (m1 / mTotal), 0.35, 0);

    const vRel = Math.sqrt((MU_GRAVITY * mTotal * Math.pow(baseSize, 1.35)) / sep);
    bh1Vel.set(0, 0, -vRel * (m2 / mTotal));
    bh2Vel.set(0, 0, vRel * (m1 / mTotal));

    bh1RootGroup.position.copy(bh1Pos);
    bh2RootGroup.position.copy(bh2Pos);
    bh2RootGroup.visible = true;
    tidalBridgePoints.visible = true;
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
    notifyCustomCatalog();
    emitStats();
  };

  const clearCustomPlanets = () => {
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
  // 12. Post-Processing Pipeline (Crisp High-Threshold Bloom)
  // ---------------------------------------------------------------------------
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.4,
      0.28,
      0.78,
    );
    composer.addPass(bloomPass);

    renderer.compile(scene, camera);
  }

  // ---------------------------------------------------------------------------
  // 13. State, Camera Presets & Close-Up Follow
  // ---------------------------------------------------------------------------
  let config: SimulationConfig = {
    ...initialConfig,
    visibleBodies: { ...initialConfig.visibleBodies },
  };
  let simElapsed = 0;
  let currentBhScale = THREE.MathUtils.clamp(initialConfig.blackHoleSize, 0.5, 2.2);
  let cameraTransitionActive = false;
  let followBodyId: string | null = null;
  let hasPrevFollowPos = false;
  let prevAsteroidsVisible = initialConfig.visibleBodies.asteroids;
  let inAsteroidTickLoop = false;

  resetBinaryState(config);
  resetAllOrbits();

  const stopFollowing = () => {
    followBodyId = null;
    hasPrevFollowPos = false;
    controls.minDistance = 1.4;
    callbacks.onFollowChange?.(null);
  };

  const focusBodyById = (targetId: string) => {
    if (targetId === 'blackhole2' && config.binaryBlackHole && !binaryMerged) {
      followBodyId = 'blackhole2';
      hasPrevFollowPos = false;
      cameraTransitionActive = true;
      controls.minDistance = 1.8;
      bh2RootGroup.getWorldPosition(_targetWorldPos);
      _camGoalTarget.copy(_targetWorldPos);
      _camGoalPos.copy(_targetWorldPos).add(new THREE.Vector3(-4.0, 3.2, 10.5));
      callbacks.onFollowChange?.('Hố Đen Thứ 2');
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

    const body = dynamicBodies.find((b) => b.id === targetId);
    if (!body || body.permanentlyAbsorbed) return;

    followBodyId = body.id;
    hasPrevFollowPos = false;
    cameraTransitionActive = true;

    const isStarBody =
      body.isHostStar || body.evolutionStage >= 3 || body.id === 'sun' || body.id === 'dwarf';
    controls.minDistance = isStarBody ? Math.max(body.radius * 1.15, 0.72) : Math.max(body.radius * 1.35, 1.1);

    body.group.getWorldPosition(_targetWorldPos);
    _camGoalTarget.copy(_targetWorldPos);
    const hasSats =
      body.isHostStar && dynamicBodies.some((p) => p.group.visible && p.hostStarId === body.id);
    const effRad = hasSats ? Math.max(body.radius, 2.3) : body.radius;
    const closeDist = isStarBody
      ? Math.max(body.radius * 3.8 + 1.2, 2.6)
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
        _camGoalPos.set(0, 38.0, 8.0);
        _camGoalTarget.set(0, 0, 0);
      } else {
        _camGoalPos.set(-8.0, 12.5, 29.0);
        _camGoalTarget.set(0, 0, 0);
      }
      return;
    }

    if (preset === 'blackhole2') {
      focusBodyById('blackhole2');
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
  let didDragMove = false;

  const isStarSelectable = (b: DynamicBodySpec) =>
    b.isHostStar || b.evolutionStage >= 3 || b.id === 'sun' || b.id === 'dwarf';

  const updatePointerNdc = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
    didDragMove = false;
    draggedStar = null;

    if (e.button === 0 && (config.starMoveMode || e.shiftKey) && config.clickSpawnMode === 'off') {
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      for (const hit of hits) {
        const id = hit.object.userData.inspectId as string | undefined;
        if (!id) continue;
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
        }
      }
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (draggedStar) {
      draggedStar = null;
      controls.enabled = true;
      renderer.domElement.style.cursor = config.starMoveMode ? 'grab' : 'pointer';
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
      _spawnPlane.setFromNormalAndCoplanarPoint(_spawnPlaneNormal, controls.target);
      const hitPlane = raycaster.ray.intersectPlane(_spawnPlane, _spawnHit);
      const camDepth = Math.max(camera.position.distanceTo(controls.target), 26);

      if (
        !hitPlane ||
        raycaster.ray.origin.distanceTo(_spawnHit) > 155 ||
        _spawnHit.length() > 130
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
        spawnCustomBlackHoleAt(_spawnHit);
      } else if (config.clickSpawnMode === 'starsystem') {
        spawnStarSystem(_spawnHit);
      }
      return;
    }

    const hits = raycaster.intersectObjects(clickableProxies, false);
    for (const hit of hits) {
      const id = hit.object.userData.inspectId as string | undefined;
      if (!id) continue;

      if (id === 'blackhole2') {
        if (!config.binaryBlackHole || binaryMerged) continue;
        callbacks.onSelectTarget('blackhole2');
        focusBodyById('blackhole2');
        return;
      }

      if (id.startsWith('custom_bh_')) {
        const cbh = customBlackHoles.find((bh) => bh.id === id);
        if (!cbh) continue;
        callbacks.onSelectTarget(id);
        focusBodyById(id);
        return;
      }

      const matchedBody = dynamicBodies.find((b) => b.id === id);
      if (matchedBody) {
        if (matchedBody.key && !config.visibleBodies[matchedBody.key]) continue;
        if (matchedBody.permanentlyAbsorbed) continue;
        callbacks.onSelectTarget(id);
        focusBodyById(id);
        return;
      }

      if (id === 'asteroids' && !config.visibleBodies.asteroids) continue;

      callbacks.onSelectTarget(id);
      if (id === 'horizon' || id === 'disk') {
        stopFollowing();
      }
      return;
    }

    callbacks.onSelectTarget(null);
  };

  const onPointerMove = (e: PointerEvent) => {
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

    if (config.clickSpawnMode !== 'off') {
      renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    const now = performance.now();
    if (now - lastHoverCheck < 55) return;
    lastHoverCheck = now;

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(_pointerNdc, camera);
    const hits = raycaster.intersectObjects(clickableProxies, false);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  const releaseStarDrag = () => {
    if (!draggedStar) return;
    draggedStar = null;
    controls.enabled = true;
    renderer.domElement.style.cursor = config.starMoveMode ? 'grab' : 'pointer';
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', releaseStarDrag);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  window.addEventListener('blur', releaseStarDrag);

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
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setSize(w, h);
    renderer.setPixelRatio(pr);
    diskMat.uniforms.uPixelRatio.value = pr;
    bh2DiskMat.uniforms.uPixelRatio.value = pr;
    bridgeMat.uniforms.uPixelRatio.value = pr;
    mwMat.uniforms.uPixelRatio.value = pr;
    nebMat.uniforms.uPixelRatio.value = pr;
    starMat.uniforms.uPixelRatio.value = pr;
    sparkMat.uniforms.uPixelRatio.value = pr;
    cosmicDustMat.uniforms.uPixelRatio.value = pr;
    for (let i = 0; i < customBlackHoles.length; i++) {
      customBlackHoles[i].diskMat.uniforms.uPixelRatio.value = pr;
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
    const baseBhSize = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
    const sizeGravityFactor = Math.pow(baseBhSize, 1.35);

    // Primary Black Hole BH1
    _vec3A.copy(pos).sub(bh1Pos);
    const minRSq1 = Math.max(4.2 * currentBhScale * currentBhScale, 1.2);
    const r1Sq = Math.max(_vec3A.lengthSq(), minRSq1);
    const r1 = Math.sqrt(r1Sq);
    const m1Factor = binaryMerged ? 1.0 + config.binaryMassRatio : 1.0;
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

    // Secondary Black Hole BH2 (when Binary mode is active & unmerged)
    if (config.binaryBlackHole && !binaryMerged) {
      _vec3A.copy(pos).sub(bh2Pos);
      const minRSq2 = Math.max(3.2 * baseBhSize * baseBhSize, 1.0);
      const r2Sq = Math.max(_vec3A.lengthSq(), minRSq2);
      const r2 = Math.sqrt(r2Sq);
      const accel2 = (MU_GRAVITY * bhStrength * sizeGravityFactor * config.binaryMassRatio) / r2Sq;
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
  }

  function stepBinaryBlackHoles(dt: number) {
    if (!config.binaryBlackHole || binaryMerged) return;

    const baseBhSize = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
    const bh2VisScale = getBh2VisualScale(config);
    const bh2EffR = bh2Radius * baseBhSize * bh2VisScale;
    const sizeGravityFactor = Math.pow(baseBhSize, 1.35);
    const subSteps = 3;
    const subDt = dt / subSteps;
    const m1 = 1.0;
    const m2 = config.binaryMassRatio;

    for (let s = 0; s < subSteps; s++) {
      _vec3A.copy(bh2Pos).sub(bh1Pos);
      const distSq = Math.max(_vec3A.lengthSq(), 6.0 * baseBhSize * baseBhSize);
      const dist = Math.sqrt(distSq);

      const forceMag = (MU_GRAVITY * sizeGravityFactor) / distSq;
      // Accelerate BH1 toward BH2 and BH2 toward BH1
      bh1Vel.addScaledVector(_vec3A, ((forceMag * m2) / dist) * subDt);
      bh2Vel.addScaledVector(_vec3A, ((-forceMag * m1) / dist) * subDt);

      if (config.binaryInspiral) {
        const gwDrag = 0.065;
        bh1Vel.multiplyScalar(1 - gwDrag * subDt);
        bh2Vel.multiplyScalar(1 - gwDrag * subDt);
      }

      bh1Pos.addScaledVector(bh1Vel, subDt);
      bh2Pos.addScaledVector(bh2Vel, subDt);

      // Check Merger Event!
      if (dist < horizonRadius * currentBhScale + bh2EffR * 0.95) {
        binaryMerged = true;
        binaryMergeFlash = 1.0;

        // Momentum-conserving merged velocity
        bh1Vel.multiplyScalar(m1).addScaledVector(bh2Vel, m2).divideScalar(m1 + m2);
        bh1Pos.multiplyScalar(m1).addScaledVector(bh2Pos, m2).divideScalar(m1 + m2);

        bh2RootGroup.visible = false;
        bh2PointLight.intensity = 0;

        if (followBodyId === 'blackhole2') stopFollowing();

        triggerExplosion(bh1Pos, 5.2 * baseBhSize, {
          coreHex: 0xfff8dc,
          midHex: 0xff9f2e,
          edgeHex: 0x9333ea,
          shockHex: 0xffd166,
          debrisCount: 48,
          sparkCount: 340,
          flashPower: 220,
          duration: 1.75,
        });

        emitStats();
        break;
      }
    }

    bh1RootGroup.position.copy(bh1Pos);
    bh2RootGroup.position.copy(bh2Pos);
    corePointLight.position.copy(bh1Pos);
  }

  function tick() {
    if (disposed) return;

    const delta = Math.min(clock.getDelta(), 0.08);
    const activeDelta = config.paused ? 0 : delta * config.speed;
    simElapsed += activeDelta;

    // Smoothly scale Black Holes according to user control & merger growth
    const baseBhSize = THREE.MathUtils.clamp(config.blackHoleSize, 0.5, 2.2);
    const bh2VisScale = getBh2VisualScale(config);
    const targetBhScale = baseBhSize * (binaryMerged ? Math.cbrt(1 + config.binaryMassRatio * 0.6) : 1.0);
    currentBhScale = THREE.MathUtils.damp(currentBhScale, targetBhScale, 7.5, delta);
    bh1RootGroup.scale.setScalar(currentBhScale);
    const bh2ScaleTotal = baseBhSize * bh2VisScale;
    bh2RootGroup.scale.setScalar(bh2ScaleTotal);
    const rBh1Eff = horizonRadius * currentBhScale;
    const rBh2Eff = bh2Radius * bh2ScaleTotal;
    bh2PointLight.intensity =
      config.binaryBlackHole && !binaryMerged ? 95 * Math.min(config.diskBrightness, 1.8) : 0;

    // Update Binary Black Hole System
    if (activeDelta > 0) {
      stepBinaryBlackHoles(Math.min(activeDelta, 0.06));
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

    // Update Custom Black Holes orbital kinematics around BH1 & disk-to-disk sparks
    if (activeDelta > 0 && customBlackHoles.length > 0) {
      const stepC = Math.min(activeDelta, 0.06);
      for (let i = 0; i < customBlackHoles.length; i++) {
        const cbh = customBlackHoles[i];
        _vec3A.copy(bh1Pos).sub(cbh.pos);
        const dSq = Math.max(_vec3A.lengthSq(), 18.0);
        const d = Math.sqrt(dSq);
        const gC = (MU_GRAVITY * Math.pow(baseBhSize, 1.2) * (1.0 + cbh.settings.massRatio * 0.25)) / dSq;
        cbh.vel.addScaledVector(_vec3A, (gC / d) * stepC);
        const minSafeSep = (rBh1Eff + cbh.baseHorizonRadius * cbh.settings.size) * 1.65;
        if (d < minSafeSep) {
          // Elastic core repulsion & radial damping prevents overlapping black hole singularities
          cbh.vel.addScaledVector(_vec3A, (-(gC * 2.2 + 4.0) / d) * stepC);
          const vRadIn = cbh.vel.dot(_vec3A) / d;
          if (vRadIn > 0) {
            cbh.vel.addScaledVector(_vec3A, (-vRadIn * Math.min(4.5 * stepC, 0.5)) / d);
          }
        }
        cbh.pos.addScaledVector(cbh.vel, stepC);
        cbh.rootGroup.position.copy(cbh.pos);
      }
    }

    // Update Black Hole Shader Uniforms + Bidirectional Multi-BH Disk-to-Disk Interaction
    diskMat.uniforms.uTime.value = simElapsed;
    diskMat.uniforms.uBrightness.value = config.diskBrightness;
    diskMat.uniforms.uDopplerStrength.value = config.dopplerBeaming ? 0.34 : 0.0;
    diskMat.uniforms.uHorizonRadius.value = rBh1Eff;

    plasmaMat.uniforms.uTime.value = simElapsed;
    plasmaMat.uniforms.uBrightness.value = config.diskBrightness;

    lensingMat.uniforms.uTime.value = simElapsed;
    lensingMat.uniforms.uIntensity.value = config.lensingIntensity;
    photonTorusMat.opacity = 0.36 * config.lensingIntensity;

    // Populate companion BH list for BH1 (BH2 + all custom BHs)
    const bh1CompArr = diskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
    const plasma1CompArr = plasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
    let bh1CompCount = 0;
    let bridgePairCount = 0;

    if (config.binaryBlackHole && !binaryMerged) {
      bh1CompArr[bh1CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
      plasma1CompArr[bh1CompCount].set(bh2Pos.x, bh2Pos.y, bh2Pos.z, rBh2Eff);
      bh1CompCount += 1;

      // Bidirectional: BH2 disk & plasma sheet receive BH1 + all custom BHs!
      const bh2CompArr = bh2DiskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      const bh2PlasmaCompArr = bh2PlasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      let bh2CompCount = 0;
      bh2CompArr[bh2CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      bh2PlasmaCompArr[bh2CompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      bh2CompCount += 1;
      for (let i = 0; i < customBlackHoles.length && bh2CompCount < MAX_COMPANION_BHS; i++) {
        const c = customBlackHoles[i];
        const cR = c.baseHorizonRadius * c.settings.size;
        bh2CompArr[bh2CompCount].set(c.pos.x, c.pos.y, c.pos.z, cR);
        bh2PlasmaCompArr[bh2CompCount].set(c.pos.x, c.pos.y, c.pos.z, cR);
        bh2CompCount += 1;
      }
      bh2DiskMat.uniforms.uCompanionCount.value = bh2CompCount;
      bh2DiskMat.uniforms.uTime.value = simElapsed;
      bh2DiskMat.uniforms.uBrightness.value = config.diskBrightness;
      bh2DiskMat.uniforms.uDopplerStrength.value = config.dopplerBeaming ? 0.34 : 0.0;
      bh2DiskMat.uniforms.uHorizonRadius.value = rBh2Eff;
      bh2PlasmaMat.uniforms.uCompanionCount.value = bh2CompCount;
      bh2PlasmaMat.uniforms.uTime.value = simElapsed;
      bh2PlasmaMat.uniforms.uBrightness.value = config.diskBrightness;
      bh2LensingMat.uniforms.uTime.value = simElapsed;
      bh2LensingMat.uniforms.uIntensity.value = config.lensingIntensity;
      bh2PhotonMat.opacity = 0.36 * config.lensingIntensity;
      bh2LensingQuad.quaternion.copy(camera.quaternion);
      bh2PhotonTorus.quaternion.copy(camera.quaternion);

      const sep12 = _vec3A.copy(bh2Pos).sub(bh1Pos).length();
      if (sep12 < 44.0 && bridgePairCount < activeBridgePairs.length) {
        const bp = activeBridgePairs[bridgePairCount++];
        bp.ax = bh1Pos.x;
        bp.ay = bh1Pos.y;
        bp.az = bh1Pos.z;
        bp.ar = rBh1Eff;
        bp.bx = bh2Pos.x;
        bp.by = bh2Pos.y;
        bp.bz = bh2Pos.z;
        bp.br = rBh2Eff;
      }

      // Emit glowing Kelvin-Helmholtz plasma shock sparks along intersecting BH1 & BH2 disks
      if (activeDelta > 0 && sep12 < 32 * Math.max(currentBhScale, bh2ScaleTotal)) {
        const sparkBurst = sep12 < 22 ? 3 : 2;
        for (let sb = 0; sb < sparkBurst; sb++) {
          if (Math.random() < 0.78) {
            _contactPt.copy(bh1Pos).lerp(bh2Pos, 0.35 + Math.random() * 0.32);
            emitSpark(
              _contactPt.x + (Math.random() - 0.5) * 5.2,
              _contactPt.y + (Math.random() - 0.5) * 1.8,
              _contactPt.z + (Math.random() - 0.5) * 5.2,
              (Math.random() - 0.5) * 3.2,
              (Math.random() - 0.5) * 2.4,
              (Math.random() - 0.5) * 3.2,
              1.0,
              0.68 + Math.random() * 0.3,
              0.85 + Math.random() * 0.15,
              0.48 + Math.random() * 0.5,
              0.55,
            );
          }
        }
      }
    }

    for (let i = 0; i < customBlackHoles.length; i++) {
      const cbh = customBlackHoles[i];
      const cs = cbh.settings;
      const effR = cbh.baseHorizonRadius * cs.size;
      cbh.rootGroup.scale.setScalar(cs.size);
      cbh.rootGroup.position.copy(cbh.pos);
      cbh.lensingQuad.quaternion.copy(camera.quaternion);
      cbh.photonTorus.quaternion.copy(camera.quaternion);
      cbh.lensingMat.uniforms.uTime.value = simElapsed;
      cbh.lensingMat.uniforms.uIntensity.value = cs.lensingIntensity;
      cbh.photonTorusMat.opacity = 0.36 * cs.lensingIntensity;
      cbh.diskMat.uniforms.uTime.value = simElapsed;
      cbh.diskMat.uniforms.uBrightness.value = cs.diskBrightness;
      cbh.diskMat.uniforms.uDopplerStrength.value = cs.dopplerBeaming ? 0.34 : 0.0;
      cbh.diskMat.uniforms.uHorizonRadius.value = effR;
      cbh.plasmaMat.uniforms.uTime.value = simElapsed;
      cbh.plasmaMat.uniforms.uBrightness.value = cs.diskBrightness;

      if (bh1CompCount < MAX_COMPANION_BHS) {
        bh1CompArr[bh1CompCount].set(cbh.pos.x, cbh.pos.y, cbh.pos.z, effR);
        plasma1CompArr[bh1CompCount].set(cbh.pos.x, cbh.pos.y, cbh.pos.z, effR);
        bh1CompCount += 1;
      }

      // Feed BH1 + BH2 + other custom BHs into this custom BH's disk for bidirectional interaction
      const cCompArr = cbh.diskMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      const pCompArr = cbh.plasmaMat.uniforms.uCompanionBhs.value as THREE.Vector4[];
      let cCompCount = 0;
      cCompArr[cCompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      pCompArr[cCompCount].set(bh1Pos.x, bh1Pos.y, bh1Pos.z, rBh1Eff);
      cCompCount += 1;

      if (config.binaryBlackHole && !binaryMerged && cCompCount < MAX_COMPANION_BHS) {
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
      cbh.diskMat.uniforms.uCompanionCount.value = cCompCount;
      cbh.plasmaMat.uniforms.uCompanionCount.value = cCompCount;

      const sep1C = _vec3A.copy(cbh.pos).sub(bh1Pos).length();
      if (sep1C < 44.0 && bridgePairCount < activeBridgePairs.length) {
        const bp = activeBridgePairs[bridgePairCount++];
        bp.ax = bh1Pos.x;
        bp.ay = bh1Pos.y;
        bp.az = bh1Pos.z;
        bp.ar = rBh1Eff;
        bp.bx = cbh.pos.x;
        bp.by = cbh.pos.y;
        bp.bz = cbh.pos.z;
        bp.br = effR;
      }
      if (config.binaryBlackHole && !binaryMerged && bridgePairCount < activeBridgePairs.length) {
        const sep2C = _vec3B.copy(cbh.pos).sub(bh2Pos).length();
        if (sep2C < 44.0) {
          const bp = activeBridgePairs[bridgePairCount++];
          bp.ax = bh2Pos.x;
          bp.ay = bh2Pos.y;
          bp.az = bh2Pos.z;
          bp.ar = rBh2Eff;
          bp.bx = cbh.pos.x;
          bp.by = cbh.pos.y;
          bp.bz = cbh.pos.z;
          bp.br = effR;
        }
      }

      // Disk-to-disk plasma shock sparks between custom BH and BH1
      if (activeDelta > 0 && sep1C < 30 * Math.max(currentBhScale, cs.size) && Math.random() < 0.78) {
        _contactPt.copy(bh1Pos).lerp(cbh.pos, 0.38 + Math.random() * 0.28);
        emitSpark(
          _contactPt.x + (Math.random() - 0.5) * 4.4,
          _contactPt.y + (Math.random() - 0.5) * 1.6,
          _contactPt.z + (Math.random() - 0.5) * 4.4,
          (Math.random() - 0.5) * 2.9,
          (Math.random() - 0.5) * 2.2,
          (Math.random() - 0.5) * 2.9,
          1.0,
          0.74,
          0.95,
          0.45 + Math.random() * 0.45,
          0.52,
        );
      }
    }

    // Animate Multi-Pair Bidirectional Roche-Lobe Tidal Plasma Exchange Streams
    if (bridgePairCount > 0) {
      tidalBridgePoints.visible = true;
      for (let i = 0; i < bridgeCount; i++) {
        const bp = activeBridgePairs[i % bridgePairCount];
        const dx = bp.bx - bp.ax;
        const dy = bp.by - bp.ay;
        const dz = bp.bz - bp.az;
        const sep = Math.max(Math.hypot(dx, dy, dz), 0.1);
        const invSep = 1.0 / sep;
        const perpX = -dz * invSep;
        const perpZ = dx * invSep;
        const arm = bridgeArms[i];
        const rSeed = bridgeRadialSeeds[i];
        const tRaw = (bridgeSeeds[i] + simElapsed * (0.28 + rSeed * 0.14)) % 1.0;

        if (arm === 2) {
          // Turbulent Kelvin-Helmholtz plasma shock ribbon at the disk-disk overlap interface
          const u = tRaw * 2.0 - 1.0;
          const midX = (bp.ax + bp.bx) * 0.5;
          const midY = (bp.ay + bp.by) * 0.5;
          const midZ = (bp.az + bp.bz) * 0.5;
          const bandSpan = Math.min(sep * 0.52, (bp.ar + bp.br) * 2.4);
          const wave = Math.sin(u * 4.8 - simElapsed * 4.2 + rSeed * 6.28) * (1.2 + rSeed * 1.4);
          const spreadAlong = (rSeed - 0.5) * Math.min(sep * 0.36, 4.6);
          bridgePositions[i * 3] = midX + perpX * u * bandSpan + (dx * invSep) * (spreadAlong + wave * 0.45);
          bridgePositions[i * 3 + 1] = midY + Math.cos(u * 5.2 + simElapsed * 3.4) * (0.55 + rSeed * 0.65);
          bridgePositions[i * 3 + 2] = midZ + perpZ * u * bandSpan + (dz * invSep) * (spreadAlong + wave * 0.45);
        } else {
          // Bidirectional S-curved Roche-lobe tidal siphon streams (arm 0: A->B, arm 1: B->A)
          const dirSign = arm === 0 ? 1.0 : -1.0;
          const sx = arm === 0 ? bp.ax : bp.bx;
          const sy = arm === 0 ? bp.ay : bp.by;
          const sz = arm === 0 ? bp.az : bp.bz;
          const sr = arm === 0 ? bp.ar : bp.br;
          const ex = arm === 0 ? bp.bx : bp.ax;
          const ey = arm === 0 ? bp.by : bp.ay;
          const ez = arm === 0 ? bp.bz : bp.az;
          const er = arm === 0 ? bp.br : bp.ar;

          const startAng = Math.atan2(sz - ez, sx - ex) + dirSign * (1.35 + rSeed * 0.9);
          const endAng = Math.atan2(ez - sz, ex - sx) - dirSign * (1.55 + rSeed * 0.9);
          const rA = sr * (1.65 + rSeed * 1.45);
          const rB = er * (1.4 + rSeed * 1.15);

          const p0x = sx + Math.cos(startAng) * rA;
          const p0z = sz + Math.sin(startAng) * rA;
          const p2x = ex + Math.cos(endAng) * rB;
          const p2z = ez + Math.sin(endAng) * rB;

          const ctrlCurve = dirSign * sep * (0.24 + rSeed * 0.14);
          const p1x = (sx + ex) * 0.5 + perpX * ctrlCurve;
          const p1y = (sy + ey) * 0.5 + dirSign * (0.7 + rSeed * 0.9);
          const p1z = (sz + ez) * 0.5 + perpZ * ctrlCurve;

          const omt = 1.0 - tRaw;
          const helix = Math.sin(tRaw * Math.PI) * (0.42 + rSeed * 0.55);
          const hAng = bridgeSeeds[i] * Math.PI * 2 + simElapsed * 4.8 + tRaw * 6.0;

          bridgePositions[i * 3] =
            omt * omt * p0x + 2 * omt * tRaw * p1x + tRaw * tRaw * p2x + Math.cos(hAng) * helix;
          bridgePositions[i * 3 + 1] =
            omt * omt * sy + 2 * omt * tRaw * p1y + tRaw * tRaw * ey + Math.sin(hAng) * helix * 0.45;
          bridgePositions[i * 3 + 2] =
            omt * omt * p0z + 2 * omt * tRaw * p1z + tRaw * tRaw * p2z + Math.sin(hAng) * helix;
        }
      }
      bridgeGeo.attributes.position.needsUpdate = true;
    } else {
      tidalBridgePoints.visible = false;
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
      config.binaryBlackHole ||
      customBlackHoles.length > 0;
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

    // Animate High-Definition Star Shaders (Photosphere boiling & Polar Jets)
    for (let i = 0; i < dynamicBodies.length; i++) {
      const b = dynamicBodies[i];
      if (b.starShaderMat) b.starShaderMat.uniforms.uTime.value = simElapsed;
      for (let m = 0; m < b.evolvedTimeMats.length; m++) {
        b.evolvedTimeMats[m].uniforms.uTime.value = simElapsed;
      }
    }

    if (activeDelta > 0) {
      emeraldMoonPivot.rotation.y += activeDelta * 1.65;
      for (const body of activeDynamicList) {
        body.spinMesh.rotation.y += activeDelta * body.spinSpeed;
        if (body.evolvedOrbiters) {
          for (let k = 0; k < body.evolvedOrbiters.length; k++) {
            body.evolvedOrbiters[k].obj.rotation.y += activeDelta * body.evolvedOrbiters[k].speed;
          }
        }
        if (body.subMoonPivots && body.baseVisualGroup.visible) {
          for (let k = 0; k < body.subMoonPivots.length; k++) {
            const mp = body.subMoonPivots[k];
            mp.pivot.rotation.y += activeDelta * mp.speed;
            mp.mesh.rotation.y += activeDelta * mp.spin;
          }
        }
        if (body.asteroidDiskMeta && body.baseVisualGroup.visible) {
          const dm = body.asteroidDiskMeta;
          for (let k = 0; k < dm.items.length; k++) {
            const item = dm.items[k];
            item.angle += activeDelta * item.speed;
            item.rotX += activeDelta * item.spinX;
            item.rotY += activeDelta * item.spinY;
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

        let mergeStronger: DynamicBodySpec | null = null;
        let mergeWeaker: DynamicBodySpec | null = null;
        let mergeStageNext = 0;

        const diskThermalMaxR = DISK_THERMAL_RADIUS * currentBhScale;
        const safeStarMinR = Math.max(diskThermalMaxR + 6.0, 23.0 * currentBhScale);
        const muEff1 =
          MU_GRAVITY *
          bhPullStrength *
          Math.pow(baseBhSize, 1.35) *
          (binaryMerged ? 1.0 + config.binaryMassRatio : 1.0);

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
                _vec3B.copy(_relPos).divideScalar(r1); // radial unit vector rHat
                const vRad = body.vel.dot(_vec3B);
                const vMag = body.vel.length();

                // 1. Safe-distance orbital migration for evolved Stars / Star Systems
                if (
                  (body.isHostStar || body.evolutionStage >= 3) &&
                  !body.systemDisrupted &&
                  bhPullStrength <= 1.35
                ) {
                  const targetStarR = Math.max(body.safeTargetOrbitR ?? safeStarMinR, safeStarMinR);
                  if (r1 < targetStarR) {
                    const deficit = targetStarR - r1;
                    const pushAccel = Math.min(deficit * 0.55, 2.4);
                    body.vel.addScaledVector(_vec3B, pushAccel * subDt);
                    // Nudge tangential speed up toward circular orbit at r1
                    if (vMag < vCirc * 1.04) {
                      body.vel.multiplyScalar(1 + Math.min(0.45 * subDt, 0.12));
                    }
                  }
                }

                // 2. Stable observable orbit outside accretion disk (damp radial wildness & escape)
                if (outsideDenseDisk && bhPullStrength <= 1.35) {
                  body.vel.addScaledVector(_vec3B, -vRad * Math.min(0.42 * subDt, 0.14));
                  const capSpeed = vCirc * 1.12;
                  if (vMag > capSpeed) {
                    body.vel.multiplyScalar(
                      THREE.MathUtils.lerp(1.0, capSpeed / vMag, Math.min(2.2 * subDt, 0.35)),
                    );
                  }
                }

                // 3. Observable outer boundary containment (keeps kicked planets from vanishing)
                const maxContainR = Math.max(46.0, body.semiMajor * 1.18);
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
              for (let j = i + 1; j < activeDynamicList.length; j++) {
                const b = activeDynamicList[j];
                _vec3A.copy(b.pos).sub(a.pos);
                const dSq = _vec3A.lengthSq();
                const d = Math.sqrt(dSq);

                const sameIntactSystem =
                  ((a.starSystemId !== null && a.starSystemId === b.starSystemId) ||
                    (a.hostStarId !== null && a.hostStarId === b.hostStarId)) &&
                  !a.systemDisrupted &&
                  !b.systemDisrupted;
                const isHostPair = a.hostStarId === b.id || b.hostStarId === a.id;

                // Protect planets inside the SAME unbroken star system from crashing into each other
                if (sameIntactSystem && !isHostPair) {
                  const safeGap = a.radius + b.radius + 1.05;
                  if (d < safeGap && d > 0.001) {
                    _vec3B.copy(_vec3A).divideScalar(d);
                    const push = ((safeGap - d) * 1.8) * subDt;
                    a.vel.addScaledVector(_vec3B, -push);
                    b.vel.addScaledVector(_vec3B, push);
                  }
                  continue;
                }

                // Detect Inter-System Collision / Close Encounter -> Disrupt BOTH star systems!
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

                const pairBoost = isHostPair ? 1.28 : 1.0;

                const softDistSq = dSq + 0.65;
                const invD = 1.0 / Math.max(d, 0.01);
                const accelOnA = (gPlanetary * pairBoost * b.mass) / softDistSq;
                const accelOnB = (gPlanetary * pairBoost * a.mass) / softDistSq;

                a.vel.addScaledVector(_vec3A, accelOnA * invD * subDt);
                b.vel.addScaledVector(_vec3A, -accelOnB * invD * subDt);

                // Sphere-Sphere Physical Collision!
                const minDist = a.radius + b.radius;
                if (d < minDist && d > 0.0001) {
                  _vec3B.copy(_vec3A).multiplyScalar(invD); // collision normal a -> b
                  const overlap = minDist - d;
                  const totalMass = a.mass + b.mass;

                  a.pos.addScaledVector(_vec3B, -overlap * (b.mass / totalMass));
                  b.pos.addScaledVector(_vec3B, overlap * (a.mass / totalMass));

                  _vec3C.copy(b.vel).sub(a.vel);
                  const velAlongNormal = _vec3C.dot(_vec3B);

                  if (velAlongNormal < 0) {
                    const restitution = 0.68;
                    const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);

                    a.vel.addScaledVector(_vec3B, -impulse / a.mass);
                    b.vel.addScaledVector(_vec3B, impulse / b.mass);

                    a.spinSpeed += 0.35;
                    b.spinSpeed -= 0.35;

                    // Any physical collision involving a star-system planet disrupts its orbital shield & scatters
                    if (a.starSystemId && b.starSystemId !== a.starSystemId) a.systemDisrupted = true;
                    if (b.starSystemId && a.starSystemId !== b.starSystemId) b.systemDisrupted = true;

                    if (
                      a.collisionCooldown <= 0 &&
                      b.collisionCooldown <= 0 &&
                      Math.abs(velAlongNormal) > 0.25
                    ) {
                      a.collisionCooldown = 0.28;
                      b.collisionCooldown = 0.28;
                      collisionTotal += 1;

                      _contactPt.copy(a.pos).addScaledVector(_vec3B, a.radius);
                      const impactScale = THREE.MathUtils.clamp((a.radius + b.radius) * 0.72 + Math.abs(velAlongNormal) * 0.12, 0.65, 1.9);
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

                      if (config.mergeOnCollision && mergeStronger === null) {
                        const speedDmg = Math.abs(velAlongNormal) > 3.2 ? 2 : 1;
                        if (a.mass < b.mass * 0.65) {
                          a.collisionHits += speedDmg;
                          b.collisionHits += 1;
                        } else if (b.mass < a.mass * 0.65) {
                          b.collisionHits += speedDmg;
                          a.collisionHits += 1;
                        } else {
                          a.collisionHits += 1;
                          b.collisionHits += 1;
                        }

                        refreshBodyCatalogInfo(a);
                        refreshBodyCatalogInfo(b);
                        customListChanged = true;

                        if (a.collisionHits >= a.maxHits || b.collisionHits >= b.maxHits) {
                          const aScore = a.mass - (a.collisionHits / a.maxHits) * 0.5;
                          const bScore = b.mass - (b.collisionHits / b.maxHits) * 0.5;
                          mergeStronger = aScore >= bScore ? a : b;
                          mergeWeaker = aScore >= bScore ? b : a;

                          const combinedMass = mergeStronger.mass + mergeWeaker.mass * 0.88;
                          const curSt = mergeStronger.evolutionStage;
                          if (curSt >= 3) {
                            mergeStageNext = Math.min(curSt + 1, 10);
                          } else if (
                            combinedMass >= 11.5 ||
                            (curSt >= 1 && combinedMass >= 8.5) ||
                            curSt === 2
                          ) {
                            mergeStageNext = 3;
                          } else if (curSt === 1 || mergeStronger.baseRadius >= 0.8) {
                            mergeStageNext = 2;
                          } else {
                            mergeStageNext = 1;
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
                let bestHost: DynamicBodySpec | null = null;
                let bestDist = 9999;

                for (const h of activeDynamicList) {
                  if (h.id === p.id) continue;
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

                      // If a high-gravity giant hasn't evolved to a star yet and has >= 12 effective mass, ignite as Stage 3 Star Host
                      if (bestHost.evolutionStage < 3 && bestHost.mass * config.planetGravityScale >= 12.0) {
                        evolveBodyStage(bestHost, 3);
                      }

                      // Ensure newly formed star system orbits safely outside the Black Hole accretion disk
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
            body.pos.addScaledVector(body.vel, subDt);
          }
        }

        // Execute planetary destruction & merger evolution if triggered
        if (
          mergeStronger &&
          mergeWeaker &&
          !mergeWeaker.permanentlyAbsorbed &&
          mergeWeaker.absorbedTimer <= 0
        ) {
          _contactPt.copy(mergeStronger.pos).lerp(mergeWeaker.pos, 0.5);
          const absorbedMass = mergeWeaker.mass * 0.88;
          const prevMass = mergeStronger.mass;
          const newMass = prevMass + absorbedMass;

          mergeStronger.vel
            .multiplyScalar(prevMass)
            .addScaledVector(mergeWeaker.vel, absorbedMass)
            .divideScalar(newMass);
          mergeStronger.mass = newMass;

          const massRatio = Math.min(mergeWeaker.mass / Math.max(prevMass, 0.5), 1.5);
          mergeStronger.radius = Math.min(
            mergeStronger.radius * Math.cbrt(1 + 0.34 * massRatio),
            1.85,
          );
          mergeStronger.mergedCount += 1;
          mergeStronger.collisionHits = Math.max(0, mergeStronger.collisionHits - 1);
          mergeStronger.maxHits = Math.min(mergeStronger.maxHits + 2, 12);

          evolveBodyStage(mergeStronger, mergeStageNext);
          if (mergeStageNext >= 3) {
            mergeStronger.diskExposure = 0;
            mergeStronger.userDragged = false;
            const rCur = _vec3C.copy(mergeStronger.pos).sub(bh1Pos).length();
            if (rCur < safeStarMinR) {
              mergeStronger.safeTargetOrbitR = safeStarMinR + 2.5;
            }
          }

          triggerExplosion(_contactPt, (mergeStronger.radius + mergeWeaker.radius) * 1.45, {
            coreHex: 0xfff8dc,
            midHex: mergeStageNext >= 3 ? 0xffbb33 : 0xff6b1a,
            edgeHex: 0x6b1108,
            shockHex: mergeStageNext >= 3 ? 0xffd166 : 0xff7b29,
            debrisCount: 34,
            sparkCount: 220,
            flashPower: 165,
            duration: 1.4,
          });

          if (followBodyId === mergeWeaker.id) {
            focusBodyById(mergeStronger.id);
          }

            if (mergeWeaker.isHostStar) {
              ejectHostSatellites(mergeWeaker, mergeStronger.pos);
            }

            if (config.respawnOnAbsorb) {
            mergeWeaker.absorbedTimer = 2.6;
            mergeWeaker.group.visible = false;
            mergeWeaker.trailLine.visible = false;
            mergeWeaker.localOrbitRing.visible = false;
            mergeWeaker.hostStarId = null;
          } else {
            mergeWeaker.permanentlyAbsorbed = true;
            mergeWeaker.group.visible = false;
            mergeWeaker.trailLine.visible = false;
            mergeWeaker.localOrbitRing.visible = false;
            mergeWeaker.hostStarId = null;
            if (mergeWeaker.isCustom) {
              const wIdx = dynamicBodies.indexOf(mergeWeaker);
              if (wIdx >= 0) dynamicBodies.splice(wIdx, 1);
              disposeCustomBody(mergeWeaker);
              customListChanged = true;
            }
          }

          mergedTotal += 1;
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

          if (config.binaryBlackHole && !binaryMerged) {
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
              const host = dynamicBodies.find((h) => h.id === body.hostStarId);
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
    // Disk-Planet Interaction: Eddies, Plasma Drag & Thermal Destruction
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

    const diskMinR = 2.25 * currentBhScale;
    const diskMaxR = 23.0 * currentBhScale;
    const diskThermalMaxR = DISK_THERMAL_RADIUS * currentBhScale;
    const diskHalfH = 1.55 * currentBhScale;

    for (let idx = dynamicBodies.length - 1; idx >= 0; idx--) {
      const body = dynamicBodies[idx];
      if (!body.group.visible) continue;

      _vec3A.copy(body.pos).sub(bh1Pos);
      const planarR = Math.hypot(_vec3A.x, _vec3A.z);
      const inBh1VisualDisk = Math.abs(_vec3A.y) < diskHalfH && planarR > diskMinR && planarR < diskMaxR;
      const inBh1ThermalDisk =
        Math.abs(_vec3A.y) < diskHalfH * 0.94 && planarR > diskMinR && planarR < diskThermalMaxR;

      let inBh2Disk = false;
      let inBh2Thermal = false;
      if (config.binaryBlackHole && !binaryMerged) {
        _vec3B.copy(body.pos).sub(bh2Pos);
        const r2 = Math.hypot(_vec3B.x, _vec3B.z);
        inBh2Disk =
          Math.abs(_vec3B.y) < 1.55 * bh2ScaleTotal &&
          r2 > 2.2 * bh2ScaleTotal &&
          r2 < 22.5 * bh2ScaleTotal;
        inBh2Thermal =
          Math.abs(_vec3B.y) < 1.45 * bh2ScaleTotal &&
          r2 > 2.2 * bh2ScaleTotal &&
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
        _vec3B.copy(body.pos).sub(cbh.pos);
        const rC = Math.hypot(_vec3B.x, _vec3B.z);
        if (Math.abs(_vec3B.y) < 1.55 * cs && rC > 2.2 * cs && rC < 22.5 * cs) {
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

      const inVisualBand = inBh1VisualDisk || inBh2Disk || inCustomDisk;
      const inThermalBand = inBh1ThermalDisk || inBh2Thermal || inCustomThermal;

      if (inVisualBand) {
        if (inBh1VisualDisk && colliderIdx < MAX_DISK_COLLIDERS) {
          colliderUniform[colliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
          plasmaColliderUniform[colliderIdx].set(body.pos.x, body.pos.y, body.pos.z, body.radius * 1.2);
          colliderIdx += 1;
        }

        const heatTarget = inThermalBand ? 1.0 : 0.38;
        body.diskHeat = THREE.MathUtils.lerp(body.diskHeat, heatTarget, Math.min(delta * 6.0, 1.0));
        if (activeDelta > 0 && Math.random() < (inThermalBand ? 0.72 : 0.25)) {
          const sparkN = inThermalBand ? (body.radius > 0.8 ? 4 : 2) : 1;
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
              1.0,
              0.72 + Math.random() * 0.25,
              0.28,
              0.42 + Math.random() * 0.4,
              0.44,
            );
          }
        }

        // Only inner/dense accretion disk applies orbital drag & thermal destruction.
        // Planets outside the dense disk region stay stable & cool down cleanly.
        if (inThermalBand && runDynamicPhysics && activeDelta > 0) {
          const dragRate =
            (0.052 / Math.max(Math.sqrt(body.mass), 0.7)) *
            THREE.MathUtils.clamp(config.diskBrightness, 0.4, 2.4);
          body.vel.multiplyScalar(1 - Math.min(dragRate * activeDelta, 0.24));

          const heatWeight =
            (0.8 + 0.75 * Math.max(0, 1 - planarR / Math.max(diskThermalMaxR, 1))) *
            Math.max(0.65, config.diskBrightness * 0.75);
          body.diskExposure += activeDelta * heatWeight;

          if (body.diskExposure > 0.35) {
            refreshBodyCatalogInfo(body);
            customListChanged = true;
          }

          if (body.diskExposure >= body.maxDiskExposure) {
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
        } else if (!inThermalBand && activeDelta > 0 && body.diskExposure > 0) {
          body.diskExposure = Math.max(0, body.diskExposure - activeDelta * 0.9);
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

    if (customListChanged) {
      notifyCustomCatalog();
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

          // Mutual attraction, elastic bounce & kinetic momentum exchange with planets/stars
          if (runDynamicPhysics || !st.isBelt) {
            const allowPull = config.planetMutualGravity || !st.isBelt;
            for (const body of activeDynamicList) {
              if (body.permanentlyAbsorbed || body.absorbedTimer > 0) continue;
              _vec3A.copy(body.pos).sub(st.pos);
              const dSq = _vec3A.lengthSq();
              if (dSq < 64.0) {
                const d = Math.sqrt(dSq);
                const invD = 1.0 / Math.max(d, 0.05);
                if (allowPull) {
                  const gScale = config.planetMutualGravity ? config.planetGravityScale : 1.0;
                  const pull = (0.55 * gScale * body.mass) / (dSq + 0.4);
                  st.vel.addScaledVector(_vec3A, pull * invD * clampedStep);
                }

                const hitDist = body.radius + 0.22 * st.scale;
                if (d < hitDist) {
                  _vec3B.copy(_vec3A).multiplyScalar(-invD); // outward normal from planet
                  st.pos.copy(body.pos).addScaledVector(_vec3B, hitDist + 0.05);

                  _vec3C.copy(st.vel).sub(body.vel);
                  const vDot = _vec3C.dot(_vec3B);
                  if (vDot < 0) {
                    const mRatio = Math.min(st.mass / Math.max(body.mass, 0.4), 0.35);
                    st.vel.addScaledVector(_vec3B, -1.72 * vDot);
                    body.vel.addScaledVector(_vec3B, 1.35 * vDot * mRatio);
                    body.spinSpeed += (Math.random() - 0.5) * mRatio * 1.4;
                    st.rotSpeedX += (Math.random() - 0.5) * 3.0;
                    st.rotSpeedY += (Math.random() - 0.5) * 3.0;

                    const relImpact = Math.abs(vDot);
                    if (relImpact > 1.8) {
                      emitCollisionBurst(st.pos, 1.0, 0.78, 0.4, 10, 4.0, 0.4);
                    }
                    if (
                      config.mergeOnCollision &&
                      relImpact > 4.2 &&
                      st.scale >= 1.25 &&
                      body.collisionCooldown <= 0
                    ) {
                      body.collisionCooldown = 0.35;
                      body.collisionHits += 1;
                      collisionTotal += 1;

                      if (
                        !st.isBelt &&
                        st.scale >= 1.35 &&
                        relImpact > 4.4 &&
                        body.collisionHits >= body.maxHits &&
                        !body.isHostStar &&
                        body.evolutionStage < 3
                      ) {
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
            dist1 < DISK_THERMAL_RADIUS * currentBhScale &&
            Math.abs(st.pos.y - bh1Pos.y) < 1.15 * currentBhScale;
          if (!inAnyDiskHeat && config.binaryBlackHole && !binaryMerged) {
            _vec3B.copy(st.pos).sub(bh2Pos);
            const r2 = Math.hypot(_vec3B.x, _vec3B.z);
            inAnyDiskHeat =
              Math.abs(_vec3B.y) < 1.35 * bh2ScaleTotal && r2 < DISK_THERMAL_RADIUS * bh2ScaleTotal;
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

          // Intense thermal friction inside any Black Hole accretion disk erodes asteroids into cosmic dust
          if (inAnyDiskHeat && st.hitCooldown <= 0) {
            st.hitCooldown = 0.55;
            st.hits += 1;
            emitCosmicDustCloud(st.pos, st.vel, st.classIndex, 4, 0.22, 1.2, 0.22);
            if (st.hits >= st.maxHits) {
              shatterAsteroid(st, st.pos, 3.6, st.isFragment || st.scale < 0.75);
              continue;
            }
          }

          let minD = dist1;
          let cap = HORIZON_CAPTURE_BASE * currentBhScale;
          if (config.binaryBlackHole && !binaryMerged) {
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

          if (minD <= cap || dist1 > 145) {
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
    const dustCap2Sq = config.binaryBlackHole && !binaryMerged ? Math.pow(rBh2Eff * 0.94, 2) : -1;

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
              const pull2 = (MU_GRAVITY * 0.2 * baseBhSize * config.binaryMassRatio) / d2Sq;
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
    // Close-Up Camera Follow & Damping
    // -----------------------------------------------------------------------
    if (followBodyId) {
      let followObj: THREE.Object3D | null = null;
      let followRad = 1.0;

      if (followBodyId === 'blackhole2' && config.binaryBlackHole && !binaryMerged) {
        followObj = bh2RootGroup;
        followRad = 2.0;
      } else if (followBodyId.startsWith('custom_bh_')) {
        const cbh = customBlackHoles.find((b) => b.id === followBodyId);
        if (cbh) {
          followObj = cbh.rootGroup;
          followRad = cbh.baseHorizonRadius * cbh.settings.size;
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

    if (composer && !isSoftwareGl) {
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

  tick();

  return {
    setCameraPreset,
    focusTarget: focusBodyById,
    stopFollowing,
    updateConfig: (next: SimulationConfig) => {
      const prevRunDyn =
        config.gravityEnabled ||
        config.planetMutualGravity ||
        config.binaryBlackHole ||
        customBlackHoles.length > 0;
      const nextRunDyn =
        next.gravityEnabled ||
        next.planetMutualGravity ||
        next.binaryBlackHole ||
        customBlackHoles.length > 0;
      const binaryJustChanged =
        config.binaryBlackHole !== next.binaryBlackHole ||
        Math.abs(config.binaryMassRatio - next.binaryMassRatio) > 0.02;
      const respawnJustToggledOn = !config.respawnOnAbsorb && next.respawnOnAbsorb;

      const particleCountChanged = config.diskParticleCount !== next.diskParticleCount;

      config = {
        ...next,
        visibleBodies: { ...next.visibleBodies },
      };

      if (particleCountChanged) {
        syncDiskParticleBudget(config.diskParticleCount);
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
    setBodyEvolutionBranch,
    spawnPlanetWithAsteroidDisk: () => spawnPlanetWithAsteroidDisk(),
    spawnPlanetWithMoons: () => spawnPlanetWithMoons(),
    resetOrbits: resetAllOrbits,
    resetBinary: () => {
      resetBinaryState(config);
      emitStats();
    },
    spawnStarSystem: () => spawnStarSystem(),
    clearCustomPlanets,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', releaseStarDrag);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', releaseStarDrag);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      clearCustomBlackHoles();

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
