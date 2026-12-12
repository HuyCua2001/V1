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
  | 'neon_storm_giant';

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
  | 'black_hole_orb';

export type PilotShipClass = 'cruiser' | 'fortress';
export type PilotSpeedTier = 1 | 2 | 3 | 4 | 6 | 8;
export type GraphicsQualityTier = 'low' | 'medium_high' | 'ultra';
export type FighterCameraView = 'third_person' | 'cockpit';
export type FighterAIState = 'patrol' | 'intercept' | 'engage' | 'evade' | 'retreat';

export interface FighterRadarBlip {
  id: string;
  kind: 'enemy_fighter' | 'fleet' | 'planet' | 'star' | 'blackhole';
  relX: number;
  relY: number;
  relZ: number;
  hpRatio: number;
  locked: boolean;
  label: string;
}

export interface FighterLockedTargetHud {
  id: string;
  name: string;
  distance: number;
  hp: number;
  maxHp: number;
  screenX: number;
  screenY: number;
  leadScreenX: number;
  leadScreenY: number;
  inFront: boolean;
  retreating: boolean;
  aiState: FighterAIState | 'fleet';
}

export interface FighterNearbyTargetHud {
  id: string;
  name: string;
  hpRatio: number;
  distance: number;
  screenX: number;
  screenY: number;
  retreating: boolean;
}

export interface ShipVisualUpgradeNotice {
  id: number;
  shipLabel: string;
  level: number;
  tierName: string;
  roman: string;
}

export interface FighterTelemetry {
  active: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldActive: boolean;
  energy: number;
  maxEnergy: number;
  laserAmmo: number;
  maxLaserAmmo: number;
  missileAmmo: number;
  maxMissileAmmo: number;
  laserCooldown: number;
  missileCooldown: number;
  burstCooldown: number;
  speed: number;
  altitude: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  boosting: boolean;
  braking: boolean;
  cameraView: FighterCameraView;
  level: number;
  kills: number;
  xp: number;
  nextLevelXp: number;
  aimOffsetX: number;
  aimOffsetY: number;
  incomingLockWarning: boolean;
  lockedTarget: FighterLockedTargetHud | null;
  nearbyEnemies: FighterNearbyTargetHud[];
  radarBlips: FighterRadarBlip[];
  enemyCount: number;
  destroyed: boolean;
  visualTierName?: string;
  visualTierRoman?: string;
  upgradeNotice?: ShipVisualUpgradeNotice | null;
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

export interface CustomBlackHoleSettings {
  id: string;
  label: string;
  style: CentralBlackHoleType;
  size: number;
  gravityStrength: number;
  diskBrightness: number;
  diskGlowSize: number;
  diskParticleCount: number;
  lensingIntensity: number;
  dopplerBeaming: boolean;
  massRatio: number;
}

export type Bh2InteractionMode = 'barycenter' | 'inspiral';

export interface BlackHole2Config {
  size: number;
  massRatio: number;
  gravityStrength: number;
  suctionSpeed: number;
  spacetimeWarp: number;
  timeScale: number;
  diskRotationSpeed: number;
  spinDirection: 1 | -1;
  diskThickness: number;
  diskBrightness: number;
  diskIntensity: number;
  diskGlowSize: number;
  glowIntensity: number;
  diskParticleCount: number;
  temperatureKelvin: number;
  lightBending: number;
  lensingIntensity: number;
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
  massRatio: number;
  gravityStrength: number;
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
  spawnFleetsEnabled: boolean;
  clickSpawnMode: ClickSpawnMode;
  starMoveMode: boolean;
  bh3MoveMode: boolean;
  freeCameraMode: boolean;
  pilotMode: boolean;
  pilotShipClass: PilotShipClass;
  pilotWeaponMode: PilotWeaponMode;
  pilotSpeedTier: PilotSpeedTier;
  pilotHyperJumpEnabled: boolean;
  fighterMode: boolean;
  graphicsQuality: GraphicsQualityTier;
  centralBlackHoleType: CentralBlackHoleType;
  binaryBlackHole: boolean;
  binaryMassRatio: number;
  binaryInspiral: boolean;
  bh2: BlackHole2Config;
  bh3: BlackHole3Config;
}

export const DEFAULT_BH2_CONFIG: BlackHole2Config = {
  size: 1.05,
  massRatio: 0.85,
  gravityStrength: 1.15,
  suctionSpeed: 0.65,
  spacetimeWarp: 1.1,
  timeScale: 1.0,
  diskRotationSpeed: 1.35,
  spinDirection: -1,
  diskThickness: 1.2,
  diskBrightness: 1.25,
  diskIntensity: 1.0,
  diskGlowSize: 1.2,
  glowIntensity: 1.0,
  diskParticleCount: 95000,
  temperatureKelvin: 24000,
  lightBending: 1.0,
  lensingIntensity: 1.3,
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
  showDustShroud: true,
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
  massRatio: 1.2,
  gravityStrength: 1.25,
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
  showDustShroud: true,
  interactionEnabled: false,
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
