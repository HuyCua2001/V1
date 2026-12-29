import type { ShipArmorFinishId } from '../blackhole/types';

export type StationArchitectureId =
  | 'polygon_citadel'
  | 'orbital_ring'
  | 'cruciform_array'
  | 'bastion_dreadnought'
  | 'gyro_sanctuary'
  | 'aegis_winged'
  | 'modular_nexus';

export type StationTurretType =
  | 'energy_pulse'
  | 'heavy_plasma'
  | 'beam_laser'
  | 'anti_ship'
  | 'interceptor';

export type StationShieldFormation = 'circular' | 'scan_perimeter' | 'multilayer';

export type StationShieldDroneTier = 'Mk.I' | 'Mk.II' | 'Mk.III' | 'Advanced';

export type StationZoneMode = 'safe' | 'warning' | 'defense' | 'maximum';

export type StationTargetPriority =
  | 'threat'
  | 'nearest'
  | 'capital'
  | 'missiles'
  | 'weakest';

export type StationFireMode = 'auto' | 'hybrid' | 'manual';

export type StationPowerMode = 'defense' | 'eco' | 'full_combat' | 'emergency';

export type StationRepairPriority = 'core' | 'control' | 'turrets' | 'shields';

export type StationNavMode =
  | 'manual'
  | 'anchor'
  | 'orbit_bh'
  | 'free_drift'
  | 'circle_sweep'
  | 'border_patrol'
  | 'core_spin'
  | 'follow_player';

export type StationFlightSpeedId =
  | 'crawl'
  | 'slow'
  | 'normal'
  | 'fast'
  | 'turbo'
  | 'hyper';

export type StationPartStyleId =
  | 'default'
  | 'style_1'
  | 'style_2'
  | 'style_3'
  | 'style_4'
  | 'style_5';

export interface StationPartsConfig {
  hull: StationPartStyleId;
  wings: StationPartStyleId;
  spire: StationPartStyleId;
  shield: StationPartStyleId;
}

export type StationShieldDroneSkinId =
  | 'default'
  | 'drone_1'
  | 'drone_2'
  | 'drone_3'
  | 'drone_4'
  | 'drone_5';

export type StationEngineSkinId =
  | 'default'
  | 'engine_1'
  | 'engine_2'
  | 'engine_3'
  | 'engine_4'
  | 'engine_5';

export type StationEngineBurnStyleId =
  | 'default'
  | 'burn_1'
  | 'burn_2'
  | 'burn_3'
  | 'burn_4'
  | 'burn_5';

export type StationPortalStyleId =
  | 'default'
  | 'portal_1'
  | 'portal_2'
  | 'portal_3'
  | 'portal_4'
  | 'portal_5'
  | 'portal_5beam';

export type StationJumpDestination = 'forward' | 'near_bh' | 'deep_space' | 'random';

export type StationJumpPhase = 'idle' | 'opening' | 'entering' | 'transit' | 'exiting' | 'closing';

export type StationPlayerRelation = 'ally' | 'linked' | 'neutral' | 'enemy';

export type JumpTargetEntityType = 'planet' | 'star' | 'blackhole' | 'fleet' | 'station' | 'player';

export interface JumpTargetOption {
  id: string;
  entityType: JumpTargetEntityType;
  label: string;
  distance: number;
  pos: { x: number; y: number; z: number };
}

export type JumpDestinationSpec =
  | { kind: 'preset'; preset: StationJumpDestination }
  | { kind: 'point'; pos: { x: number; y: number; z: number }; label?: string }
  | { kind: 'entity'; entityType: JumpTargetEntityType; id: string; label: string; pos: { x: number; y: number; z: number } };

export type MagneticCannonPhase = 'idle' | 'charging' | 'firing' | 'detonating';

export type StationCameraPreset =
  | 'overview'
  | 'tactical'
  | 'core'
  | 'turrets'
  | 'closeup';

export type StationHangarCraftType =
  | 'interceptor'
  | 'patrol'
  | 'escort'
  | 'combat_drone'
  | 'repair_drone'
  | 'recon';

export type StationCraftOrder = 'patrol' | 'attack' | 'defend' | 'recall';

export type StationUpgradeBranchId =
  | 'hull_armor'
  | 'turrets'
  | 'shield_drones'
  | 'station_shield'
  | 'radar'
  | 'reactor_core'
  | 'hangar'
  | 'repair_drones'
  | 'engines'
  | 'automation';

export type StationSubsystemKey =
  | 'turrets'
  | 'shields'
  | 'radar'
  | 'engines'
  | 'drones'
  | 'hangar'
  | 'support';

export interface StationZoneRadii {
  safe: number;
  warning: number;
  defense: number;
  maximum: number;
}

export interface StationHangarGroupConfig {
  desiredCount: number;
  order: StationCraftOrder;
}

export interface StationSystemToggles {
  turrets: Record<StationTurretType, boolean>;
  shieldDrones: boolean;
  stationShield: boolean;
  radar: boolean;
  hangar: boolean;
  autoRepair: boolean;
  magAutoFire: boolean;
}

export interface PersonalStationConfig {
  name: string;
  architecture: StationArchitectureId;
  armorFinishId: ShipArmorFinishId;
  accentHex: string;
  upgrades: Record<StationUpgradeBranchId, number>; // 1..5
  zoneMode: StationZoneMode;
  zoneRadii: StationZoneRadii;
  showZoneRings: boolean;
  engageNeutrals: boolean;
  targetPriority: StationTargetPriority;
  fireMode: StationFireMode;
  toggles: StationSystemToggles;
  shieldFormation: StationShieldFormation;
  shieldDronesDeployed: boolean;
  hangarGroups: Record<StationHangarCraftType, StationHangarGroupConfig>;
  powerMode: StationPowerMode;
  repairPriority: StationRepairPriority;
  navMode: StationNavMode;
  flightSpeed: StationFlightSpeedId;
  orbitRadius: number;
  playerRelation: StationPlayerRelation;
  stationParts: StationPartsConfig;
  shieldDroneSkin: StationShieldDroneSkinId;
  engineSkin: StationEngineSkinId;
  engineBurnStyle: StationEngineBurnStyleId;
  engineBurnBrightness: number; // 0.2..3.0
  stationGlowBrightness: number; // 0.15..2.5
  portalStyle: StationPortalStyleId;
}

export interface StationSectorTelemetry {
  id: 'north' | 'east' | 'south' | 'west';
  label: string;
  hpFrac: number;
  isolated: boolean;
  underFire: boolean;
}

export interface StationLayerStatus {
  layer: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  strengthFrac: number;
  stateLabel: string;
  tone: 'ok' | 'warn' | 'crit' | 'off';
}

export interface StationCombatLogEntry {
  id: number;
  timeText: string;
  message: string;
  severity: 'info' | 'warn' | 'alert' | 'success';
}

export interface StationSubsystemPowerTelemetry {
  key: StationSubsystemKey;
  label: string;
  demandMw: number;
  allocatedMw: number;
  efficiency: number;
}

export interface StationSensorCounts {
  player: number;
  ally: number;
  neutral: number;
  hostile: number;
  unknown: number;
  projectiles: number;
}

export interface StationKillBreakdown {
  turrets: number;
  miniLasers: number;
  hangar: number;
  fortresses: number;
  magCannon: number;
  vortex: number;
}

export interface StationTelemetry {
  deployed: boolean;
  destroyed: boolean;
  rebuilding: boolean;
  rebuildProgress: number;
  name: string;
  architecture: StationArchitectureId;
  cameraPreset: StationCameraPreset;
  navMode: StationNavMode;
  speed: number;
  distanceToBh: number;
  hullHp: number;
  hullMaxHp: number;
  coreHp: number;
  coreMaxHp: number;
  controlHp: number;
  controlMaxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  shieldRecharging: boolean;
  outerShieldWeak: boolean;
  shieldDroneTier: StationShieldDroneTier;
  shieldDronesAlive: number;
  shieldDronesMax: number;
  shieldDronesRepairing: number;
  shieldDronesRebuilding: number;
  shieldDronesLinks: number;
  turretsActive: number;
  turretsTotal: number;
  turretsByType: Record<StationTurretType, { active: number; total: number }>;
  hangarActiveByType: Record<StationHangarCraftType, number>;
  hangarMaxByType: Record<StationHangarCraftType, number>;
  hangarActiveTotal: number;
  hangarMaxTotal: number;
  powerOutputMw: number;
  powerDemandMw: number;
  powerMode: StationPowerMode;
  capacitorMwh: number;
  capacitorMaxMwh: number;
  lowPowerBrownout: boolean;
  subsystems: StationSubsystemPowerTelemetry[];
  repairMaterial: number;
  repairMaterialMax: number;
  repairingCount: number;
  sectors: StationSectorTelemetry[];
  layers: StationLayerStatus[];
  sensors: StationSensorCounts;
  threatLevel: 'calm' | 'caution' | 'combat' | 'critical';
  threatLabel: string;
  effectiveRadarRadius: number;
  kills: number;
  killStats: StationKillBreakdown;
  autoUpgradeKills: number;
  autoUpgradeThreshold: number;
  intercepts: number;
  combatLog: StationCombatLogEntry[];
  manualAimActive: boolean;
  jumpPhase: StationJumpPhase;
  jumpProgress: number;
  jumpLabel: string;
  shieldCellIntegrity: number;
  diskErosionActive: boolean;
  magCannonPhase: MagneticCannonPhase;
  magCannonCooldown: number;
  magCannonCooldownMax: number;
  vortexPhase: 'idle' | 'opening' | 'pulling' | 'closing';
  vortexCooldown: number;
  vortexCooldownMax: number;
  playerRelation: StationPlayerRelation;
  playerLinkedActive: boolean;
  fortresses: StationFortressTelemetry[];
  strikeFleets: StationDispatchUnitTelemetry[];
  patrolSquads: StationDispatchUnitTelemetry[];
}

export type StationUnitKind = 'fleet' | 'patrol';
export type StationUnitState = 'anchored' | 'attacking' | 'returning';
export type StationUnitTargetKind = 'planet' | 'fleet';

export interface StationFortressTelemetry {
  index: number;
  label: string;
  alive: boolean;
  hp: number;
  maxHp: number;
  rebuildProgress: number;
  dockedCount: number;
  firing: boolean;
}

export interface StationDispatchUnitTelemetry {
  kind: StationUnitKind;
  index: number;
  label: string;
  state: StationUnitState;
  shipCount: number;
  anchorFortressIndex: number;
  targetKind: StationUnitTargetKind | null;
  targetId: string | null;
  targetLabel: string | null;
  distanceToTarget: number;
}

export type StationCommand =
  | { type: 'set_camera'; preset: StationCameraPreset }
  | { type: 'deploy' }
  | { type: 'stow' }
  | { type: 'stop' }
  | { type: 'anchor_here' }
  | { type: 'reposition_near_bh' }
  | { type: 'launch_all_hangar' }
  | { type: 'recall_all_hangar' }
  | { type: 'manual_fire_burst' }
  | { type: 'emergency_repair' }
  | { type: 'rebuild_station' }
  | { type: 'fire_magnetic_sphere' }
  | { type: 'fire_five_beam_vortex' }
  | { type: 'set_player_relation'; relation: StationPlayerRelation }
  | { type: 'open_jump_portal'; destination?: StationJumpDestination; spec?: JumpDestinationSpec }
  | { type: 'cancel_jump_portal' }
  | {
      type: 'dispatch_unit';
      unitKind: StationUnitKind;
      index: number;
      targetKind: StationUnitTargetKind;
      targetId: string;
      targetLabel: string;
    }
  | { type: 'recall_unit'; unitKind: StationUnitKind; index: number }
  | { type: 'recall_all_units' }
  | { type: 'rebuild_fortresses' };

export const STATION_MAX_LEVEL = 5;

export const STATION_ARCHITECTURES: ReadonlyArray<{
  id: StationArchitectureId;
  label: string;
  subtitle: string;
}> = [
  { id: 'polygon_citadel', label: 'Đa giác Nhiều tầng', subtitle: 'Thành trì lục giác bọc giáp xếp lớp' },
  { id: 'orbital_ring', label: 'Vòng tròn Lõi năng lượng', subtitle: 'Vành đai xoay quanh lò phản ứng' },
  { id: 'cruciform_array', label: 'Chữ thập Cánh module', subtitle: 'Bốn cánh chiến thuật vươn rộng' },
  { id: 'bastion_dreadnought', label: 'Pháo đài Tháp vũ khí', subtitle: 'Khối hỏa lực hạng nặng kiên cố' },
  { id: 'gyro_sanctuary', label: 'Đa vòng Xoay đồng tâm', subtitle: 'Nhiều vòng cơ khí quay ngược chiều' },
  { id: 'aegis_winged', label: 'Cánh giáp Mở rộng', subtitle: 'Hệ lá chắn giáp nghiêng bao mạn' },
  { id: 'modular_nexus', label: 'Tổ hợp Quân sự Liên kết', subtitle: 'Cụm khoang module nối khung thép' },
];

export const STATION_TURRET_META: ReadonlyArray<{
  id: StationTurretType;
  label: string;
  shortLabel: string;
  role: string;
  colorHex: string;
}> = [
  { id: 'energy_pulse', label: 'Energy Pulse Turret', shortLabel: 'Xung năng lượng', role: 'Bắn nhanh diệt tàu nhỏ cơ động', colorHex: '#38bdf8' },
  { id: 'heavy_plasma', label: 'Heavy Plasma Cannon', shortLabel: 'Pháo Plasma nặng', role: 'Sát thương lớn hạ tàu hạng nặng', colorHex: '#f97316' },
  { id: 'beam_laser', label: 'Beam Laser Turret', shortLabel: 'Laser liên tục', role: 'Khóa mục tiêu bằng tia xuyên suốt', colorHex: '#22d3ee' },
  { id: 'anti_ship', label: 'Anti-Ship Defense', shortLabel: 'Phòng thủ chống tàu', role: 'Phối hợp bắn tập trung mục tiêu lớn', colorHex: '#facc15' },
  { id: 'interceptor', label: 'Interceptor Turret', shortLabel: 'Đánh chặn tên lửa', role: 'Độc lập hạ đạn, tên lửa & thiên thạch', colorHex: '#a78bfa' },
];

export const STATION_HANGAR_META: ReadonlyArray<{
  id: StationHangarCraftType;
  label: string;
  role: string;
}> = [
  { id: 'interceptor', label: 'Tiêm kích đánh chặn', role: 'Cơ động cao, bám đuổi tàu nhỏ' },
  { id: 'patrol', label: 'Tàu tuần tra', role: 'Giữ vành đai bảo vệ quanh trạm' },
  { id: 'escort', label: 'Tàu hộ tống', role: 'Hỏa lực ổn định đánh tàu chiến' },
  { id: 'combat_drone', label: 'Drone chiến đấu', role: 'Đội bay tự động áp đảo số lượng' },
  { id: 'repair_drone', label: 'Drone sửa chữa', role: 'Hàn giáp, tháp pháo & drone khiên' },
  { id: 'recon', label: 'Tàu trinh sát', role: 'Mở rộng bán kính quét radar' },
];

export const STATION_UPGRADE_META: ReadonlyArray<{
  id: StationUpgradeBranchId;
  label: string;
  visualNote: string;
}> = [
  { id: 'hull_armor', label: 'Khung kết cấu & Giáp', visualNote: 'Thêm vành giáp phụ, trụ chống và tấm chắn góc cạnh' },
  { id: 'turrets', label: 'Tháp pháo năng lượng', visualNote: 'Mở rộng ụ pháo (8 → 22 tháp, thêm plasma & beam)' },
  { id: 'shield_drones', label: 'Mạng lưới khiên bay', visualNote: 'Tăng 6 → 20 drone, tiến hóa Mk.I → Advanced Network' },
  { id: 'station_shield', label: 'Lá chắn toàn trạm', visualNote: 'Tăng mật độ lục giác & mở vòm lớp ngoài (Cấp 4+)' },
  { id: 'radar', label: 'Radar & Cảm biến', visualNote: 'Nâng cấp tháp ăng-ten, đĩa xoay & vòng quét rộng' },
  { id: 'reactor_core', label: 'Lõi năng lượng', visualNote: 'Bổ sung vòng từ trường quay & lõi plasma đa tầng' },
  { id: 'hangar', label: 'Khoang chứa tàu chiến', visualNote: 'Mở rộng khoang phóng sáng & tăng trần tàu xuất kích' },
  { id: 'repair_drones', label: 'Drone sửa chữa', visualNote: 'Thêm khoang bảo trì, tăng tốc hàn & tái tạo module' },
  { id: 'engines', label: 'Hệ thống động cơ', visualNote: 'Mở rộng cụm động cơ đẩy, RCS & tăng độ cơ động' },
  { id: 'automation', label: 'Bộ điều khiển tự động', visualNote: 'Gắn lõi xử lý AI phát sáng, khóa mục tiêu nhanh hơn' },
];

export const STATION_CAMERA_PRESETS: ReadonlyArray<{
  id: StationCameraPreset;
  keyNum: string;
  label: string;
}> = [
  { id: 'overview', keyNum: '1', label: 'Toàn cảnh' },
  { id: 'tactical', keyNum: '2', label: 'Chiến thuật' },
  { id: 'core', keyNum: '3', label: 'Lõi năng lượng' },
  { id: 'turrets', keyNum: '4', label: 'Tháp pháo' },
  { id: 'closeup', keyNum: '5', label: 'Cận cảnh' },
];

export const STATION_ZONE_META: ReadonlyArray<{
  id: StationZoneMode;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  { id: 'safe', label: 'Safe Zone', shortLabel: 'An toàn', desc: 'Không tự động khai hỏa' },
  { id: 'warning', label: 'Warning Zone', shortLabel: 'Cảnh báo', desc: 'Phát hiện & cảnh báo vật thể lạ' },
  { id: 'defense', label: 'Defense Zone', shortLabel: 'Phòng thủ', desc: 'Tự khóa và bắn mục tiêu thù địch' },
  { id: 'maximum', label: 'Maximum Defense', shortLabel: 'Tối đa', desc: 'Toàn lực hỏa lực, phóng hết tàu hangar' },
];

export const STATION_POWER_META: ReadonlyArray<{
  id: StationPowerMode;
  label: string;
  desc: string;
}> = [
  { id: 'defense', label: 'Phòng thủ', desc: 'Ưu tiên khiên và tháp pháo' },
  { id: 'eco', label: 'Tiết kiệm', desc: 'Giảm tải phân hệ không thiết yếu' },
  { id: 'full_combat', label: 'Chiến đấu toàn diện', desc: 'Tăng tối đa công suất vũ khí & khiên' },
  { id: 'emergency', label: 'Khẩn cấp', desc: 'Giữ chặt lõi, khiên lõi và sửa chữa' },
];

export const DEFAULT_STATION_PARTS: StationPartsConfig = {
  hull: 'default',
  wings: 'default',
  spire: 'default',
  shield: 'default',
};

export const STATION_HULL_STYLES: ReadonlyArray<{ id: StationPartStyleId; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'style_1', label: 'Lục giác Aegis' },
  { id: 'style_2', label: 'Đa tầng Hoàng gia' },
  { id: 'style_3', label: 'Khối Đột kích' },
  { id: 'style_4', label: 'Vỏ Cầu Lượng tử' },
  { id: 'style_5', label: 'Khung X-Core' },
];

export const STATION_WING_STYLES: ReadonlyArray<{ id: StationPartStyleId; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'style_1', label: 'Vành Đôi Xoay' },
  { id: 'style_2', label: 'Cánh Quạt Chiến thuật' },
  { id: 'style_3', label: 'Chữ Thập Vươn dài' },
  { id: 'style_4', label: 'Lưỡi Hái Khí động' },
  { id: 'style_5', label: 'Lồng Vành Đồng tâm' },
];

export const STATION_SPIRE_STYLES: ReadonlyArray<{ id: StationPartStyleId; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'style_1', label: 'Tháp Kim tự tháp' },
  { id: 'style_2', label: 'Cột Phản ứng Kép' },
  { id: 'style_3', label: 'Đài Rada Vòm' },
  { id: 'style_4', label: 'Lõi Treo Từ trường' },
  { id: 'style_5', label: 'Pháo Tháp Đỉnh cao' },
];

export const STATION_SHIELD_STYLES: ReadonlyArray<{ id: StationPartStyleId; label: string }> = [
  { id: 'default', label: 'Mặc định (Lục giác)' },
  { id: 'style_1', label: 'Lưới Kim cương' },
  { id: 'style_2', label: 'Vỏ Tam giác' },
  { id: 'style_3', label: 'Sóng Gợn Plasma' },
  { id: 'style_4', label: 'Vòng Chắn Xích đạo' },
  { id: 'style_5', label: 'Ma trận Kép' },
];

export const STATION_DRONE_SKINS: ReadonlyArray<{ id: StationShieldDroneSkinId; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'drone_1', label: 'Lăng kính Kim cương' },
  { id: 'drone_2', label: 'Cánh Bướm Plasma' },
  { id: 'drone_3', label: 'Khiên Lục giác Phẳng' },
  { id: 'drone_4', label: 'Vòng Quay Gyro' },
  { id: 'drone_5', label: 'Tam giác Mũi nhọn' },
];

export const STATION_ENGINE_SKINS: ReadonlyArray<{ id: StationEngineSkinId; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'engine_1', label: '4 Ống Hạng nặng' },
  { id: 'engine_2', label: 'Vòng Đẩy Ion Tròn' },
  { id: 'engine_3', label: 'Cánh Động cơ Đôi' },
  { id: 'engine_4', label: 'Đẩy Cầu Plasma' },
  { id: 'engine_5', label: 'Lưới Vi phản lực' },
];

export const STATION_ENGINE_BURN_STYLES: ReadonlyArray<{
  id: StationEngineBurnStyleId;
  label: string;
  desc: string;
  swatchHex: string;
}> = [
  { id: 'default', label: 'Mặc định', desc: 'Luồng ion xanh chuẩn ban đầu', swatchHex: '#38bdf8' },
  { id: 'burn_1', label: 'Vòng Xung Mach', desc: 'Đĩa xung kích sáng sắc nét liên tiếp', swatchHex: '#67e8f9' },
  { id: 'burn_2', label: 'Lửa Siêu nhiệt', desc: 'Đuôi lửa hợp nhất vàng cam lõi trắng', swatchHex: '#fb923c' },
  { id: 'burn_3', label: 'Hồ quang Tím', desc: 'Tia plasma tím xoắn kèm hồ quang điện', swatchHex: '#c084fc' },
  { id: 'burn_4', label: 'Lục Ngọc Phản vật', desc: 'Hai lớp tia lục bảo sắc cạnh tinh thể', swatchHex: '#34d399' },
  { id: 'burn_5', label: 'Đa tia Ion Xung', desc: 'Xung vòng kép chớp lõi trắng cực đại', swatchHex: '#f472b6' },
];

export const STATION_PORTAL_STYLES: ReadonlyArray<{
  id: StationPortalStyleId;
  label: string;
  desc: string;
  swatchHex: string;
}> = [
  { id: 'default', label: 'Khe nứt Lục giác', desc: 'Mặt phẳng khe nứt lục giác mặc định', swatchHex: '#38bdf8' },
  { id: 'portal_1', label: 'Hầm Wormhole 3D', desc: 'Ống xoáy sâu 5 vòng cổng xuyên không', swatchHex: '#22d3ee' },
  { id: 'portal_2', label: 'Khối Tesseract 3D', desc: 'Lập phương đa tầng xoay ngược chiều', swatchHex: '#a78bfa' },
  { id: 'portal_3', label: 'Tháp Tinh thể Kép', desc: '6 trụ đá năng lượng chụm chóp kim tự tháp', swatchHex: '#34d399' },
  { id: 'portal_4', label: 'Cổng Astrolabe', desc: '3 vòng tròn thiên văn giao nhau 3 trục', swatchHex: '#fbbf24' },
  { id: 'portal_5', label: 'Phễu Xoáy Kép', desc: '2 dải năng lượng xoắn ốc bao phễu plasma', swatchHex: '#f472b6' },
  { id: 'portal_5beam', label: 'Cổng 5 Tia', desc: '5 cầu laser xé mặt phẳng lục giác lõi tím đen', swatchHex: '#a855f7' },
];

export const STATION_NAV_MODES: ReadonlyArray<{
  id: StationNavMode;
  label: string;
  desc: string;
  isNew?: boolean;
}> = [
  { id: 'manual', label: 'Thủ công', desc: 'Điều khiển WASD / Q / E' },
  { id: 'anchor', label: 'Neo giữ', desc: 'Giữ cố định tọa độ hiện tại' },
  { id: 'orbit_bh', label: 'Quỹ đạo hố đen', desc: 'Quay quanh hố đen trung tâm' },
  { id: 'free_drift', label: 'Bay trôi tự do', desc: 'Tự chọn hướng trôi mượt 3D quanh neo', isNew: true },
  { id: 'circle_sweep', label: 'Lượn vòng', desc: 'Lượn vòng tròn kèm dao động cao độ', isNew: true },
  { id: 'border_patrol', label: 'Tuần tra biên', desc: 'Đi theo lộ trình đa giác quét rộng', isNew: true },
  { id: 'core_spin', label: 'Xoay lõi', desc: 'Giữ vị trí và xoay trục liên tục', isNew: true },
  { id: 'follow_player', label: 'Bám theo tàu', desc: 'Đi kèm và giữ cự ly an toàn sau tàu', isNew: true },
];

export const STATION_FLIGHT_SPEEDS: ReadonlyArray<{
  id: StationFlightSpeedId;
  label: string;
  mult: number;
  desc: string;
}> = [
  { id: 'crawl', label: 'Rất chậm', mult: 0.4, desc: '0.4x — Di chuyển chậm, dễ quan sát' },
  { id: 'slow', label: 'Chậm', mult: 0.7, desc: '0.7x — Tuần tra êm ái, ổn định' },
  { id: 'normal', label: 'Bình thường', mult: 1.0, desc: '1.0x — Tốc độ chuẩn cân bằng' },
  { id: 'fast', label: 'Nhanh', mult: 1.6, desc: '1.6x — Cơ động cao, phản ứng nhanh' },
  { id: 'turbo', label: 'Rất nhanh', mult: 2.4, desc: '2.4x — Hành trình tốc độ cao' },
  { id: 'hyper', label: 'Siêu tốc', mult: 3.5, desc: '3.5x — Tối đa cho di chuyển xa & bám đuổi' },
];

export function getStationFlightSpeedMult(id?: StationFlightSpeedId): number {
  const found = STATION_FLIGHT_SPEEDS.find((s) => s.id === id);
  return found ? found.mult : 1.0;
}

export function createDefaultStationConfig(): PersonalStationConfig {
  return {
    name: 'Aegis Citadel-01',
    architecture: 'polygon_citadel',
    armorFinishId: 'titan_silver',
    accentHex: '#38bdf8',
    stationParts: { ...DEFAULT_STATION_PARTS },
    shieldDroneSkin: 'default',
    engineSkin: 'default',
    engineBurnStyle: 'default',
    engineBurnBrightness: 1.35,
    stationGlowBrightness: 1.0,
    portalStyle: 'default',
    upgrades: {
      hull_armor: 1,
      turrets: 2,
      shield_drones: 2,
      station_shield: 1,
      radar: 1,
      reactor_core: 1,
      hangar: 1,
      repair_drones: 1,
      engines: 1,
      automation: 1,
    },
    zoneMode: 'defense',
    zoneRadii: {
      safe: 28,
      warning: 54,
      defense: 82,
      maximum: 118,
    },
    showZoneRings: true,
    engageNeutrals: false,
    targetPriority: 'threat',
    fireMode: 'auto',
    toggles: {
      turrets: {
        energy_pulse: true,
        heavy_plasma: true,
        beam_laser: true,
        anti_ship: true,
        interceptor: true,
      },
      shieldDrones: true,
      stationShield: true,
      radar: true,
      hangar: true,
      autoRepair: true,
      magAutoFire: true,
    },
    shieldFormation: 'circular',
    shieldDronesDeployed: true,
    hangarGroups: {
      interceptor: { desiredCount: 2, order: 'patrol' },
      patrol: { desiredCount: 2, order: 'patrol' },
      escort: { desiredCount: 1, order: 'defend' },
      combat_drone: { desiredCount: 2, order: 'patrol' },
      repair_drone: { desiredCount: 2, order: 'defend' },
      recon: { desiredCount: 1, order: 'patrol' },
    },
    powerMode: 'defense',
    repairPriority: 'core',
    navMode: 'manual',
    flightSpeed: 'normal',
    orbitRadius: 64,
    playerRelation: 'ally',
  };
}

export function getShieldDroneTierForLevel(lv: number): StationShieldDroneTier {
  if (lv >= 5) return 'Advanced';
  if (lv >= 3) return 'Mk.III';
  if (lv >= 2) return 'Mk.II';
  return 'Mk.I';
}

export function getShieldDroneCountForLevel(lv: number): number {
  const table = [6, 9, 12, 16, 20];
  return table[Math.min(4, Math.max(0, Math.round(lv) - 1))];
}

export function getActiveTurretCountForLevel(lv: number): number {
  const table = [8, 12, 16, 19, 22];
  return table[Math.min(4, Math.max(0, Math.round(lv) - 1))];
}

export function getHangarMaxByType(
  hangarLv: number,
  repairLv: number,
): Record<StationHangarCraftType, number> {
  const h = Math.min(5, Math.max(1, Math.round(hangarLv)));
  const r = Math.min(5, Math.max(1, Math.round(repairLv)));
  return {
    interceptor: 1 + h,
    patrol: 1 + Math.ceil(h * 0.8),
    escort: Math.max(1, h - 1),
    combat_drone: 2 + h,
    repair_drone: 1 + r,
    recon: 1 + Math.floor(h / 2),
  };
}

export function createInitialStationTelemetry(
  cfg: PersonalStationConfig,
): StationTelemetry {
  const hangarMax = getHangarMaxByType(cfg.upgrades.hangar, cfg.upgrades.repair_drones);
  const hangarMaxTotal = Object.values(hangarMax).reduce((a, b) => a + b, 0);
  return {
    deployed: false,
    destroyed: false,
    rebuilding: false,
    rebuildProgress: 0,
    name: cfg.name,
    architecture: cfg.architecture,
    cameraPreset: 'overview',
    navMode: cfg.navMode,
    speed: 0,
    distanceToBh: cfg.orbitRadius,
    hullHp: 45000,
    hullMaxHp: 45000,
    coreHp: 22000,
    coreMaxHp: 22000,
    controlHp: 12000,
    controlMaxHp: 12000,
    shieldHp: 28000 * 3,
    shieldMaxHp: 28000 * 3,
    shieldRecharging: false,
    outerShieldWeak: false,
    shieldDroneTier: getShieldDroneTierForLevel(cfg.upgrades.shield_drones),
    shieldDronesAlive: 0,
    shieldDronesMax: getShieldDroneCountForLevel(cfg.upgrades.shield_drones),
    shieldDronesRepairing: 0,
    shieldDronesRebuilding: 0,
    shieldDronesLinks: 0,
    turretsActive: 0,
    turretsTotal: getActiveTurretCountForLevel(cfg.upgrades.turrets),
    turretsByType: {
      energy_pulse: { active: 0, total: 0 },
      heavy_plasma: { active: 0, total: 0 },
      beam_laser: { active: 0, total: 0 },
      anti_ship: { active: 0, total: 0 },
      interceptor: { active: 0, total: 0 },
    },
    hangarActiveByType: {
      interceptor: 0,
      patrol: 0,
      escort: 0,
      combat_drone: 0,
      repair_drone: 0,
      recon: 0,
    },
    hangarMaxByType: hangarMax,
    hangarActiveTotal: 0,
    hangarMaxTotal,
    powerOutputMw: 420,
    powerDemandMw: 240,
    capacitorMwh: 1200,
    capacitorMaxMwh: 1200,
    lowPowerBrownout: false,
    subsystems: [],
    repairMaterial: 1000,
    repairMaterialMax: 1000,
    repairingCount: 0,
    sectors: [
      { id: 'north', label: 'Bắc', hpFrac: 1, isolated: false, underFire: false },
      { id: 'east', label: 'Đông', hpFrac: 1, isolated: false, underFire: false },
      { id: 'south', label: 'Nam', hpFrac: 1, isolated: false, underFire: false },
      { id: 'west', label: 'Tây', hpFrac: 1, isolated: false, underFire: false },
    ],
    layers: [],
    sensors: { player: 0, ally: 0, neutral: 0, hostile: 0, unknown: 0, projectiles: 0 },
    threatLevel: 'calm',
    threatLabel: 'Ổn định',
    effectiveRadarRadius: cfg.zoneRadii.warning,
    kills: 0,
    killStats: {
      turrets: 0,
      miniLasers: 0,
      hangar: 0,
      fortresses: 0,
      magCannon: 0,
      vortex: 0,
    },
    autoUpgradeKills: 0,
    autoUpgradeThreshold: 200,
    intercepts: 0,
    combatLog: [],
    manualAimActive: false,
    jumpPhase: 'idle',
    jumpProgress: 0,
    jumpLabel: '',
    shieldCellIntegrity: 100,
    diskErosionActive: false,
    magCannonPhase: 'idle',
    magCannonCooldown: 0,
    magCannonCooldownMax: 10,
    powerMode: 'defense',
    vortexPhase: 'idle',
    vortexCooldown: 0,
    vortexCooldownMax: 18,
    playerRelation: cfg.playerRelation ?? 'ally',
    playerLinkedActive: false,
    fortresses: Array.from({ length: 5 }, (_, i) => ({
      index: i,
      label: `PĐB-${i + 1}`,
      alive: true,
      hp: 4200,
      maxHp: 4200,
      rebuildProgress: 0,
      dockedCount: 0,
      firing: false,
    })),
    strikeFleets: Array.from({ length: 3 }, (_, i) => ({
      kind: 'fleet' as const,
      index: i,
      label: `Hạm đội ${i + 1}`,
      state: 'anchored' as const,
      shipCount: 5,
      anchorFortressIndex: i,
      targetKind: null,
      targetId: null,
      targetLabel: null,
      distanceToTarget: 0,
    })),
    patrolSquads: Array.from({ length: 3 }, (_, i) => ({
      kind: 'patrol' as const,
      index: i,
      label: `Tuần tra ${i + 1}`,
      state: 'anchored' as const,
      shipCount: 3,
      anchorFortressIndex: (i + 3) % 5,
      targetKind: null,
      targetId: null,
      targetLabel: null,
      distanceToTarget: 0,
    })),
  };
}

const STORAGE_KEY = 'cosmos_personal_station_v1';

export function clearPersonalStationConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage privacy / access errors
  }
}

export function loadPersonalStationConfig(): PersonalStationConfig {
  clearPersonalStationConfig();
  return createDefaultStationConfig();
}

export function savePersonalStationConfig(_cfg: PersonalStationConfig): void {
  // Intentionally do not persist station config across reloads so resets stay clean and avoid heavy overwrites.
  clearPersonalStationConfig();
}
