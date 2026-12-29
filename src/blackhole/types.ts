import type { IonCannonGraphicsTier } from './ionCannonSystem';
import type { PersonalStationConfig } from '../spacestation/stationTypes';
import type { GunmetalLEConfig } from '../spacefighter/fighterGunmetalCatalog';
export type { IonCannonGraphicsTier };

export type CameraPresetId =
  | 'reference'
  | 'horizon'
  | 'topdown'
  | 'planet'
  | 'ringed'
  | 'sun'
  | 'dwarf'
  | 'asteroids'
  | 'magma'
  | 'ocean'
  | 'emerald'
  | 'ice_ringed'
  | 'violet_gas'
  | 'blackhole2'
  | 'blackhole3';

export type InspectTargetId =
  | 'horizon'
  | 'blackhole2'
  | 'disk'
  | 'planet'
  | 'ringed'
  | 'sun'
  | 'dwarf'
  | 'asteroids'
  | 'magma'
  | 'ocean'
  | 'emerald'
  | 'ice_ringed'
  | 'violet_gas'
  | string
  | null;

export type CelestialBodyKey =
  | 'crimson'
  | 'ringed'
  | 'sun'
  | 'dwarf'
  | 'asteroids'
  | 'magma'
  | 'ocean'
  | 'emerald'
  | 'ice_ringed'
  | 'violet_gas';

export type CelestialVisibilityMap = Record<CelestialBodyKey, boolean>;

export type RandomPlanetArchetype =
  | 'volcanic'
  | 'oceanic'
  | 'ringed_ice'
  | 'terrestrial'
  | 'gas_amber'
  | 'emerald_moon'
  | 'violet_storm'
  | 'crystal_icy'
  | 'desert_dune'
  | 'obsidian_core'
  | 'cyber_aurora'
  | 'ruby_crystalline'
  | 'tidal_eyeball'
  | 'toxic_sulfur'
  | 'jade_archipelago'
  | 'bismuth_prism'
  | 'crimson_basalt'
  | 'golden_dune_ring'
  | 'arctic_glacier'
  | 'magenta_nebula_gas'
  | 'iron_core_world'
  | 'emerald_jungle'
  | 'amethyst_geode'
  | 'neon_storm_giant'
  | 'earth_prime'
  | 'ecumenopolis'
  | 'bioluminescent_abyss'
  | 'molten_slag'
  | 'storm_super_jupiter'
  | 'shattered_tectonic';

export type EvolutionBranch =
  | 'auto'
  | 'star'
  | 'crystal'
  | 'void'
  | 'nebula'
  | 'chronos'
  | 'solar_forge'
  | 'pulsar_forge'
  | 'bio_gaia'
  | 'prism_matrix'
  | 'crimson_titan';

export type SingularityForm = 'none' | 'mini_bh' | 'mini_wh';

export type CameraNudgeDirection = 'left' | 'right' | 'up' | 'down' | 'forward' | 'backward';

export type CentralBlackHoleType = 'bh1' | 'bh2' | 'bh3';

export type ClickSpawnMode =
  | 'off'
  | 'planet'
  | 'planet_asteroid_disk'
  | 'planet_moons'
  | 'asteroid'
  | 'blackhole'
  | 'blackhole2'
  | 'blackhole3'
  | 'starsystem'
  | 'dust_cloud';

export type PilotWeaponMode =
  | 'plasma_cannon'
  | 'missile_salvo'
  | 'ion_beam'
  | 'nova_bomb'
  | 'black_hole_orb'
  | 'magnetic_sphere';

export type PilotShipClass = 'cruiser' | 'fortress';
export type PlayerShipDesignSlot = 'cruiser' | 'fortress' | 'fighter';
export type ShipArchitectureStyle =
  | 'vanguard'
  | 'imperial'
  | 'modular'
  | 'crescent'
  | 'brutalist'
  | 'chevron'
  | 'stealth'
  | 'bastion'
  | 'orbital'
  | 'valkyrie';

export type ShipHullModuleId =
  | 'spear'
  | 'wedge'
  | 'catamaran'
  | 'modular'
  | 'stealth'
  | 'crescent'
  | 'monolith'
  | 'asymmetric';

export type ShipWingModuleId =
  | 'swept'
  | 'x_wing'
  | 'v_wing'
  | 'bat_stealth'
  | 'arc_blade'
  | 'broad_block'
  | 'asymmetric_boom';

export type ShipTailModuleId =
  | 'twin_cant'
  | 'single_fin'
  | 'bridge_arch'
  | 'split_boom'
  | 'ring_stabilizer'
  | 'flat_thruster';

export type ShipEngineModuleId =
  | 'quad_inline'
  | 'twin_heavy'
  | 'tri_cluster'
  | 'stealth_slot'
  | 'ring_drive'
  | 'outrigger_pods';

export type ShipTurretModuleId =
  | 'twin_battery'
  | 'spine_railgun'
  | 'broadside_pods'
  | 'recessed_stealth'
  | 'hex_lance'
  | 'citadel_super';

export type ShipArmorFinishId =
  | 'titan_silver'
  | 'obsidian_stealth'
  | 'helios_gold'
  | 'cryo_ceramic'
  | 'kronos_iron'
  | 'titan_crimson'
  | 'astral_platinum'
  | 'orion_emerald';

export type ShipTextureKind = 'military' | 'stealth' | 'imperial' | 'industrial' | 'astral';

export type PlayerExhaustStyleId =
  | 'classic'
  | 'crimson_neon_slit'
  | 'ion_ribbon'
  | 'solar_plasma'
  | 'void_quantum'
  | 'emerald_grid';

export interface PlayerShipDesignConfig {
  presetId: string; // 'classic' | preset ID | 'custom'
  hullId: ShipHullModuleId;
  wingId: ShipWingModuleId;
  tailId: ShipTailModuleId;
  engineId: ShipEngineModuleId;
  turretId: ShipTurretModuleId;
  armorFinishId: ShipArmorFinishId;
  accentHex: string;
  deployed: boolean;
  exhaustBrightness?: number;
  exhaustStyle?: PlayerExhaustStyleId;
  accentBrightness?: number;
  gunmetalSkinId?: 'legendary' | 'photo_extracted';
  gunmetalLEConfig?: GunmetalLEConfig;
}

export type PlayerShipDesignState = Record<PlayerShipDesignSlot, PlayerShipDesignConfig>;

export type PilotSpeedTier = 1 | 2 | 3 | 4 | 6 | 8;
export type PilotShieldLayers = 1 | 2 | 3;
export type PilotEscortFormation = 'arrow' | 'diamond' | 'ring' | 'columns' | 'wall';
export type GraphicsQualityTier = 'low' | 'medium_high' | 'high' | 'ultra';

export interface ShipVisualUpgradeNotice {
  id: number;
  shipLabel: string;
  level: number;
  tierName: string;
  roman: string;
}

export interface FleetSummaryItem {
  id: string;
  factionName: string;
  colorCss: string;
  shipCount: number;
  shipClassLabel: string;
  targetLabel: string;
  civLevel: number;
  homeBodyId: string;
  homeBodyLabel: string;
  homeBodyAlive: boolean;
  combatKills?: number;
  allyLabel?: string | null;
}

export type MultiBhMode =
  | 'independent'
  | 'gravity'
  | 'orbital'
  | 'inspiral'
  | 'merger'
  | 'free';

export type MultiBhResetScope = 'params' | 'orbit' | 'interaction' | 'system';

export interface MultiBlackHoleItem {
  id: string;
  label: string;
  style: CentralBlackHoleType;
  isPrimary: boolean;
  isLocked: boolean;
  lockReason?: string;
  visible: boolean;
  interactionEnabled: boolean;
  mass: number;
  distanceToPrimary: number;
  horizonScale: number;
  lodLevel: 0 | 1 | 2;
  statusText: string;
}

export interface PendingPlacementState {
  active: boolean;
  mode: ClickSpawnMode;
  style: CentralBlackHoleType;
  locked: boolean;
  isSafe: boolean;
  reason?: string;
  position: { x: number; y: number; z: number } | null;
}

export interface CustomBlackHoleSettings {
  id: string;
  label: string;
  style: CentralBlackHoleType;
  size: number;
  horizonScale?: number;
  gravityStrength: number;
  gravityInfluenceRadius?: number;
  diskBrightness: number;
  diskGlowSize: number;
  diskParticleCount: number;
  diskRotationSpeed?: number;
  diskThickness?: number;
  spinTiltX?: number;
  spinTiltZ?: number;
  jetIntensity?: number;
  lensingIntensity: number;
  dopplerBeaming: boolean;
  massRatio: number;
  interactionEnabled?: boolean;
}

export type Bh2InteractionMode = 'barycenter' | 'inspiral';

export interface BlackHole2Config {
  size: number;
  horizonScale?: number;
  massRatio: number;
  gravityStrength: number;
  gravityInfluenceRadius?: number;
  suctionSpeed: number;
  spacetimeWarp: number;
  timeScale: number;
  diskRotationSpeed: number;
  spinDirection: 1 | -1;
  spinTiltX?: number;
  spinTiltZ?: number;
  diskThickness: number;
  diskBrightness: number;
  diskIntensity: number;
  diskGlowSize: number;
  glowIntensity: number;
  diskParticleCount: number;
  temperatureKelvin: number;
  lightBending: number;
  lensingIntensity: number;
  jetIntensity?: number;
  contrast: number;
  blackHoleColor: string;
  diskColor: string;
  diskGlowColor: string;
  lensingColor: string;
  diskParticleColor: string;
  jetColor: string;
  dopplerBeaming: boolean;
  showDisk: boolean;
  showLensing: boolean;
  showJets: boolean;
  showDustShroud: boolean;
  showSpacetimeWarp: boolean;
  orbitDistance: number;
  orbitInclination: number;
  orbitAzimuthOffset: number;
  orbitSpeed: number;
  interactionEnabled: boolean;
  interactionMode: Bh2InteractionMode;
}

export interface BlackHole3Config {
  visible: boolean;
  posX: number;
  posY: number;
  posZ: number;
  size: number;
  horizonScale?: number;
  massRatio: number;
  gravityStrength: number;
  gravityInfluenceRadius?: number;
  swirlIntensity: number;
  diskRotationSpeed: number;
  spinDirection: 1 | -1;
  diskIntensity: number;
  temperatureKelvin: number;
  blackHoleColor: string;
  diskColor: string;
  diskGlowColor: string;
  lensingColor: string;
  diskParticleColor: string;
  spaceTintColor: string;
  diskBrightness: number;
  diskGlowSize: number;
  glowIntensity: number;
  lightBending: number;
  lensingIntensity: number;
  jetIntensity?: number;
  dustDensity: number;
  blurSoftness: number;
  contrast: number;
  tiltAngle: number;
  rollAngle: number;
  yawAngle: number;
  diskParticleCount: number;
  dopplerBeaming: boolean;
  showDisk: boolean;
  showLensing: boolean;
  showJets: boolean;
  showDustShroud: boolean;
  interactionEnabled: boolean;
}

export interface CinematicBlackHoleSummary {
  id: string;
  label: string;
  isPrimary: boolean;
  config: BlackHole3Config;
}

export type PlanetExplosionStageMode = 'auto' | 1 | 2 | 3 | 4;

export interface PlanetExplosionConfig {
  active: boolean;
  paused: boolean;
  targetBodyId: string;
  stageMode: PlanetExplosionStageMode;
  explosionIntensity: number;
  shockwaveSpeed: number;
  debrisCount: number;
  debrisSize: number;
  debrisVelocity: number;
  plasmaTemperature: number;
  plasmaColor: string;
  plasmaGlow: number;
  debrisLifetime: number;
  tidalStretchEnabled: boolean;
}

export interface BinaryGravityConfig {
  showGravitationalWaves: boolean;
  showSpacetimeGrid: boolean;
  waveIntensity: number;
  spacetimeGridScale: number;
  centralMassRatio: number;
  approachSpeed: number;
  mergerModeEnabled: boolean;
  multiBhMode?: MultiBhMode;
  multiBhModes?: MultiBhMode[];
  selectedPairIds?: [string, string] | null;
  interactionGroupIds?: string[];
  autoLodEnabled?: boolean;
}

export type CinematicCameraShotId =
  | 'panorama'
  | 'planet_fracture'
  | 'explosion_external'
  | 'debris_follow'
  | 'binary_orbit'
  | 'merger_direct'
  | 'auto_director';

export interface CinematicCameraConfig {
  cinematicEnabled: boolean;
  activeShot: CinematicCameraShotId;
  cameraShakeEnabled: boolean;
  cameraShakeIntensity: number;
}

export interface CinematicPostFxConfig {
  bloomIntensity: number;
  blackHoleBloomIntensity: number;
  particleDensity: number;
  debrisDetail: number;
  motionBlurEnabled: boolean;
  dofEnabled: boolean;
  dofAperture: number;
  heatDistortionEnabled: boolean;
  volumetricLightingEnabled: boolean;
  particleLodEnabled: boolean;
  cosmicBackgroundEnabled: boolean;
  glowingStarsEnabled: boolean;
  starBrightness: number;
}

export interface PlanetExplosionRuntimeStatus {
  active: boolean;
  paused: boolean;
  targetBodyId: string;
  targetLabel: string;
  currentStage: 0 | 1 | 2 | 3 | 4;
  stageProgress: number;
  elapsed: number;
  debrisActiveCount: number;
  accretedCount: number;
  tidalStress: number;
}

export interface BinaryGravityRuntimeStatus {
  enabled: boolean;
  phase: 'idle' | 'capture' | 'inspiral' | 'coalescence' | 'ringdown' | 'merged';
  separation: number;
  orbitalFreqHz: number;
  gwAmplitude: number;
  ringdownAmplitude: number;
  merged: boolean;
  activeMode?: MultiBhMode;
  activeBlackHoleCount?: number;
  remnantStyle?: CentralBlackHoleType;
  radiatedEnergyPct?: number;
  lodSummary?: string;
  activePairLabel?: string;
}

export interface SimulationConfig {
  paused: boolean;
  speed: number;
  diskRotationSpeed: number;
  lightBending: number;
  lensingIntensity: number;
  diskBrightness: number;
  diskIntensity: number;
  diskGlowSize: number;
  glowIntensity: number;
  contrast: number;
  temperatureKelvin: number;
  diskParticleCount: number;
  blackHoleSize: number;
  blackHoleColor: string;
  diskColor: string;
  diskGlowColor: string;
  lensingColor: string;
  diskParticleColor: string;
  dopplerBeaming: boolean;
  showOrbitPath: boolean;
  showMilkyWay: boolean;
  visibleBodies: CelestialVisibilityMap;
  gravityEnabled: boolean;
  gravityStrength: number;
  planetMutualGravity: boolean;
  planetGravityScale: number;
  mergeOnCollision: boolean;
  starCaptureEnabled: boolean;
  respawnOnAbsorb: boolean;
  autoSpawnEnabled: boolean;
  spawnCivilizationsEnabled: boolean;
  civSpawnChance: number;
  spawnFleetsEnabled: boolean;
  fleetDiverseDesignsEnabled: boolean;
  clickSpawnMode: ClickSpawnMode;
  starMoveMode: boolean;
  bh3MoveMode: boolean;
  freeCameraMode: boolean;
  pilotMode: boolean;
  pilotShipClass: PilotShipClass;
  pilotWeaponMode: PilotWeaponMode;
  pilotSpeedTier: PilotSpeedTier;
  pilotHyperJumpEnabled: boolean;
  pilotShieldEnabled: boolean;
  pilotShieldLayers: PilotShieldLayers;
  pilotEscortsEnabled: boolean;
  pilotFiveBeamPortal?: boolean;
  pilotEscortFormation: PilotEscortFormation;
  pilotInspect360?: boolean;
  pilotCockpitView?: boolean;
  pilotInspectThrottle?: number;
  uiInspectFocus?: boolean;
  stationMode: boolean;
  playerShipDesigns?: PlayerShipDesignState;
  stationConfig?: PersonalStationConfig;
  graphicsQuality: GraphicsQualityTier;
  ionCannonGraphics: IonCannonGraphicsTier;
  centralBlackHoleType: CentralBlackHoleType;
  binaryBlackHole: boolean;
  binaryMassRatio: number;
  binaryInspiral: boolean;
  bh2: BlackHole2Config;
  bh3: BlackHole3Config;
  planetExplosion: PlanetExplosionConfig;
  binaryGravity: BinaryGravityConfig;
  cinematicCamera: CinematicCameraConfig;
  postFx: CinematicPostFxConfig;
}

export const DEFAULT_BH2_CONFIG: BlackHole2Config = {
  size: 1.05,
  horizonScale: 1.0,
  massRatio: 0.85,
  gravityStrength: 1.15,
  gravityInfluenceRadius: 48,
  suctionSpeed: 0.65,
  spacetimeWarp: 1.1,
  timeScale: 1.0,
  diskRotationSpeed: 1.35,
  spinDirection: -1,
  spinTiltX: 0,
  spinTiltZ: 0,
  diskThickness: 1.2,
  diskBrightness: 1.25,
  diskIntensity: 1.0,
  diskGlowSize: 1.2,
  glowIntensity: 1.0,
  diskParticleCount: 95000,
  temperatureKelvin: 24000,
  lightBending: 1.0,
  lensingIntensity: 1.3,
  jetIntensity: 1.0,
  contrast: 1.0,
  blackHoleColor: '#000000',
  diskColor: '#ffffff',
  diskGlowColor: '#ffffff',
  lensingColor: '#ffffff',
  diskParticleColor: '#ffffff',
  jetColor: '#ffffff',
  dopplerBeaming: true,
  showDisk: true,
  showLensing: true,
  showJets: true,
  showDustShroud: false,
  showSpacetimeWarp: true,
  orbitDistance: 28,
  orbitInclination: 8,
  orbitAzimuthOffset: 15,
  orbitSpeed: 0.45,
  interactionEnabled: false,
  interactionMode: 'barycenter',
};

export const DEFAULT_BH3_CONFIG: BlackHole3Config = {
  visible: true,
  posX: 0,
  posY: 0,
  posZ: 0,
  size: 1.15,
  horizonScale: 1.0,
  massRatio: 1.2,
  gravityStrength: 1.25,
  gravityInfluenceRadius: 52,
  swirlIntensity: 1.15,
  diskRotationSpeed: 1.15,
  spinDirection: 1,
  diskIntensity: 1.15,
  temperatureKelvin: 14500,
  blackHoleColor: '#000000',
  diskColor: '#ffffff',
  diskGlowColor: '#ffffff',
  lensingColor: '#ffffff',
  diskParticleColor: '#ffffff',
  spaceTintColor: '#040c1e',
  diskBrightness: 1.25,
  diskGlowSize: 1.1,
  glowIntensity: 1.15,
  lightBending: 1.25,
  lensingIntensity: 1.35,
  jetIntensity: 1.0,
  dustDensity: 1.1,
  blurSoftness: 0.75,
  contrast: 1.18,
  tiltAngle: 6,
  rollAngle: -4,
  yawAngle: 18,
  diskParticleCount: 110000,
  dopplerBeaming: true,
  showDisk: true,
  showLensing: true,
  showJets: false,
  showDustShroud: false,
  interactionEnabled: true,
};

export const DEFAULT_PLANET_EXPLOSION_CONFIG: PlanetExplosionConfig = {
  active: false,
  paused: false,
  targetBodyId: 'planet',
  stageMode: 'auto',
  explosionIntensity: 1.35,
  shockwaveSpeed: 1.0,
  debrisCount: 1200,
  debrisSize: 1.0,
  debrisVelocity: 1.0,
  plasmaTemperature: 14500,
  plasmaColor: '#ff7a29',
  plasmaGlow: 1.25,
  debrisLifetime: 1.0,
  tidalStretchEnabled: true,
};

export const DEFAULT_BINARY_GRAVITY_CONFIG: BinaryGravityConfig = {
  showGravitationalWaves: false,
  showSpacetimeGrid: false,
  waveIntensity: 1.15,
  spacetimeGridScale: 1.0,
  centralMassRatio: 1.0,
  approachSpeed: 0.65,
  mergerModeEnabled: false,
  multiBhMode: undefined,
  multiBhModes: [],
  selectedPairIds: null,
  interactionGroupIds: [],
  autoLodEnabled: true,
};

export const DEFAULT_CINEMATIC_CAMERA_CONFIG: CinematicCameraConfig = {
  cinematicEnabled: false,
  activeShot: 'panorama',
  cameraShakeEnabled: false,
  cameraShakeIntensity: 0.85,
};

export const DEFAULT_CINEMATIC_POSTFX_CONFIG: CinematicPostFxConfig = {
  bloomIntensity: 0.5,
  blackHoleBloomIntensity: 1.0,
  particleDensity: 1.0,
  debrisDetail: 1.0,
  motionBlurEnabled: true,
  dofEnabled: false,
  dofAperture: 0.45,
  heatDistortionEnabled: true,
  volumetricLightingEnabled: true,
  particleLodEnabled: true,
  cosmicBackgroundEnabled: true,
  glowingStarsEnabled: true,
  starBrightness: 3.5,
};

export interface PhysicsStats {
  absorbedCount: number;
  collisionCount: number;
  mergedCount: number;
  capturedCount: number;
  binaryMerged: boolean;
  civCount?: number;
  fleetCount?: number;
  playerKills?: number;
  playerPlanetsDestroyed?: number;
  playerHp?: number;
  playerMaxHp?: number;
  playerLevel?: number;
  playerMaxLevel?: number;
  playerEscortsAlive?: number;
  playerEscortsMax?: number;
  visualTierName?: string;
  visualTierRoman?: string;
  playerShieldHp?: number;
  playerShieldMaxHp?: number;
  playerShieldTier?: number;
  playerShieldRecharging?: boolean;
  playerEscortsEngaging?: number;
}

export interface CelestialInfo {
  id: string;
  title: string;
  category: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  isCustom?: boolean;
  isStar?: boolean;
  isCustomBlackHole?: boolean;
  canChooseEvolutionBranch?: boolean;
  evolutionBranch?: EvolutionBranch;
  evolutionStage?: number;
  cosmicMass?: number;
  singularityForm?: SingularityForm;
  singularityTier?: number;
  isDestroyed?: boolean;
  civName?: string;
  civLevel?: number;
  civPower?: number;
  civShipsLaunched?: number;
  civPlanetsDestroyed?: number;
  civColorHex?: string;
}

export const CELESTIAL_CATALOG: Record<string, CelestialInfo> = {
  horizon: {
    id: 'horizon',
    title: 'Chân trời Sự kiện & Vòng Photon',
    category: 'Kỳ dị Hấp dẫn Chính',
    summary:
      'Vùng ranh giới nơi ánh sáng bị giam giữ hoàn toàn. Có thể phóng to hoặc thu nhỏ kích thước chân trời sự kiện kèm lực hút và vành đĩa tương ứng.',
    metrics: [
      { label: 'Bán kính gốc R_s', value: '2.15 R₀' },
      { label: 'Quỹ đạo Photon', value: '3.22 R₀' },
      { label: 'Thấu kính Hấp dẫn', value: 'Tán xạ liên tục mượt mà' },
    ],
  },
  blackhole2: {
    id: 'blackhole2',
    title: 'Hố Đen Thứ 2 · Lam-Tím Quasar',
    category: 'Kỳ dị Quasar Độc lập',
    summary:
      'Hố đen Quasar siêu thực độc lập với chân trời sự kiện tối tuyệt đối, đĩa bồi tụ đa lớp lam-tím, tia phản lực cực tương đối tính, vầng khí bụi vũ trụ và lưới biến dạng không-thời gian riêng.',
    metrics: [
      { label: 'Bán kính Chân trời', value: '~2.26 R₀ (Quasar)' },
      { label: 'Tia Phản lực Cực', value: 'Bipolar Relativistic Jets' },
      { label: 'Chế độ hoạt động', value: 'Độc lập / Tương tác BH1↔BH2' },
    ],
  },
  blackhole3: {
    id: 'blackhole3',
    title: 'Hố Đen Thứ 3 · Siêu Thực Điện Ảnh',
    category: 'Kỳ dị Tương đối tính Độc lập',
    summary:
      'Hố đen siêu thực với chân trời sự kiện tối tuyệt đối, vòng photon sắc nét, cung sáng thấu kính hấp dẫn trên/dưới, đĩa bồi tụ trắng lam - vàng cam - đỏ nóng và vầng sao nền xanh navy.',
    metrics: [
      { label: 'Bán kính Chân trời', value: '~2.15 R₀ (Siêu thực)' },
      { label: 'Thấu kính Hấp dẫn', value: 'Cung sáng Gargantua 360°' },
      { label: 'Trạng thái', value: 'Đối tượng 3D độc lập' },
    ],
  },
  disk: {
    id: 'disk',
    title: 'Đĩa Bồi tụ Plasma Siêu nhiệt',
    category: 'Vật chất Quay Kepler',
    summary:
      'Hàng trăm nghìn hạt plasma siêu nhiệt quay theo quỹ đạo Kepler. Hành tinh nằm lâu trong đĩa sẽ chịu ma sát hút xoắn ốc vào hố đen hoặc quá nhiệt phát nổ.',
    metrics: [
      { label: 'Số hạt mô phỏng', value: '10k – 350k hạt' },
      { label: 'Nhiệt độ lõi trong', value: '~1.4 × 10⁷ K' },
      { label: 'Tương tác vật lý', value: 'Xung kích & Phá hủy nhiệt' },
    ],
  },
  planet: {
    id: 'planet',
    title: 'Hành tinh Quỹ đạo Đỏ',
    category: 'Thiên thể Gốc',
    summary:
      'Hành tinh đất đá màu gỉ sắt cắt ngang mặt phẳng đĩa bồi tụ, tạo sóng rẽ hạt plasma nóng rực mỗi lần đi qua vùng xích đạo.',
    metrics: [
      { label: 'Bán trục lớn', value: '45.0 R₀' },
      { label: 'Khối lượng tương đối', value: '1.2 M⊕' },
      { label: 'Trọng lực riêng', value: 'Có tương tác' },
    ],
  },
  ringed: {
    id: 'ringed',
    title: 'Hành tinh Khí Vành Đai Vàng',
    category: 'Hành tinh Khí Quyển',
    summary:
      'Hành tinh khí khổng lồ với hệ vành đai băng chi tiết, sở hữu trường hấp dẫn riêng đủ mạnh để kéo lệch quỹ đạo thiên thạch và các hành tinh nhỏ.',
    metrics: [
      { label: 'Bán kính hành tinh', value: '0.92 R₀' },
      { label: 'Khối lượng tương đối', value: '8.5 M⊕' },
      { label: 'Vành đai', value: 'Khe Cassini & Encke' },
    ],
  },
  sun: {
    id: 'sun',
    title: 'Mặt Trời · Sao Chủ Quỹ Đạo',
    category: 'Sao Dãy Chính G2V',
    isStar: true,
    summary:
      'Ngôi sao vàng với bề mặt quang cầu đối lưu sắc nét và khối lượng lớn nhất trong các thiên thể quay quanh hố đen, tạo trường hấp dẫn mạnh giữ hệ hành tinh quay ổn định.',
    metrics: [
      { label: 'Nhiệt độ quang cầu', value: '5,778 K' },
      { label: 'Khối lượng tương đối', value: '22.0 M⊕' },
      { label: 'Bán kính sao', value: '1.35 R₀' },
    ],
  },
  dwarf: {
    id: 'dwarf',
    title: 'Sao Lùn Trắng Siêu Đặc',
    category: 'Tàn Dư Sao Nhỏ',
    isStar: true,
    summary:
      'Thiên thể sao lùn kích thước nhỏ nhưng mật độ khối lượng cực cao, tạo lực hút mạnh đáng kể khi áp sát các hành tinh khác.',
    metrics: [
      { label: 'Nhiệt độ bề mặt', value: '24,500 K' },
      { label: 'Khối lượng tương đối', value: '12.0 M⊕' },
      { label: 'Bán kính', value: '0.44 R₀' },
    ],
  },
  asteroids: {
    id: 'asteroids',
    title: 'Vành Đai Thiên Thạch Khoáng Chất',
    category: 'Tiểu Hành Tinh & Đá Vũ Trụ',
    summary:
      '180 khối thiên thạch đa hình dạng với bề mặt bazan, quặng sắt và tinh thể băng sắc nét, bị hút và va chạm liên tục bởi hố đen lẫn các hành tinh.',
    metrics: [
      { label: 'Số khối chi tiết', value: '180 thiên thạch' },
      { label: 'Loại địa chất', value: 'Bazan · Sắt · Băng' },
      { label: 'Tương tác', value: 'Va chạm & Phản xạ' },
    ],
  },
  magma: {
    id: 'magma',
    title: 'Hành tinh Dung nham Cổ đại',
    category: 'Ngoại hành tinh Núi lửa',
    summary:
      'Thế giới dung nham chuyển động quanh vành ngoài đĩa bồi tụ với các vết nứt magma phát sáng rực và lớp vỏ bazan chịu nhiệt cao.',
    metrics: [
      { label: 'Bán trục lớn', value: '30.0 R₀' },
      { label: 'Khối lượng tương đối', value: '2.4 M⊕' },
      { label: 'Nhiệt độ bề mặt', value: '1,950 K' },
    ],
  },
  ocean: {
    id: 'ocean',
    title: 'Thế giới Đại dương Cygnus',
    category: 'Hành tinh Nước & Băng',
    summary:
      'Hành tinh đại dương sâu thẳm phủ các xoáy bão mây trắng và chỏm băng hai cực, phản chiếu rực rỡ ánh sáng vàng cam từ đĩa bồi tụ.',
    metrics: [
      { label: 'Bán trục lớn', value: '54.0 R₀' },
      { label: 'Khối lượng tương đối', value: '3.2 M⊕' },
      { label: 'Khí quyển', value: 'Oxy · Hơi nước dày' },
    ],
  },
  emerald: {
    id: 'emerald',
    title: 'Hành tinh Ngọc Lục Bảo & Vệ tinh',
    category: 'Hành tinh Lục địa & Mặt trăng',
    summary:
      'Hành tinh đất đá màu ngọc lục bảo với cực quang xanh biếc và một vệ tinh đá nhỏ quay kèm đồng bộ theo lực triều.',
    metrics: [
      { label: 'Bán trục lớn', value: '75.0 R₀' },
      { label: 'Khối lượng tương đối', value: '2.8 M⊕' },
      { label: 'Hệ vệ tinh', value: '1 Mặt trăng đồng hành' },
    ],
  },
  ice_ringed: {
    id: 'ice_ringed',
    title: 'Khí Khổng lồ Băng Đai Lam',
    category: 'Hành tinh Băng Khổng lồ',
    summary:
      'Hành tinh khí băng xanh ngọc sở hữu đĩa vành đai tinh thể băng kép nghiêng góc rộng và trường hấp dẫn tầm xa ổn định.',
    metrics: [
      { label: 'Bán trục lớn', value: '102.0 R₀' },
      { label: 'Khối lượng tương đối', value: '7.6 M⊕' },
      { label: 'Vành đai', value: 'Tinh thể băng kép' },
    ],
  },
  violet_gas: {
    id: 'violet_gas',
    title: 'Siêu Khí Tím Tinh vân',
    category: 'Siêu Hành tinh Khí Quyển',
    summary:
      'Hành tinh khí khổng lồ với các dải mây tím oải hương, xoáy bão hồng ngoại và hai vành mây bụi tinh vân mờ ảo.',
    metrics: [
      { label: 'Bán trục lớn', value: '118.0 R₀' },
      { label: 'Khối lượng tương đối', value: '10.4 M⊕' },
      { label: 'Bán kính', value: '1.06 R₀' },
    ],
  },
};
