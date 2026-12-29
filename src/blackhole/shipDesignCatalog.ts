import type {
  PlayerShipDesignConfig,
  PlayerShipDesignSlot,
  PlayerShipDesignState,
  ShipArchitectureStyle,
  ShipArmorFinishId,
  ShipEngineModuleId,
  ShipHullModuleId,
  ShipTailModuleId,
  ShipTextureKind,
  ShipTurretModuleId,
  ShipWingModuleId,
} from './types';
import { DEFAULT_GUNMETAL_LE_CONFIG } from '../spacefighter/fighterGunmetalCatalog';

export interface DesignModuleOption<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
}

export interface ArmorFinishSpec {
  id: ShipArmorFinishId;
  label: string;
  hullHex: number;
  armorHex: number;
  trimHex: number;
  swatchHex: string;
  secondarySwatchHex: string;
  metalness: number;
  roughness: number;
  armorRoughness: number;
  clearcoat: number;
  textureKind: ShipTextureKind;
  envIntensity: number;
}

export type SilhouetteIconKey =
  | 'classic'
  | 'spear'
  | 'wedge'
  | 'catamaran'
  | 'modular'
  | 'stealth'
  | 'crescent'
  | 'x_wing'
  | 'v_wing'
  | 'asymmetric'
  | 'monolith'
  | 'orbital';

export interface PlayerShipPresetSpec {
  id: string;
  slot: PlayerShipDesignSlot;
  label: string;
  roleTag: string;
  exclusive?: boolean;
  silhouette: SilhouetteIconKey;
  config: Omit<PlayerShipDesignConfig, 'presetId'>;
}

export interface FactionArchitectureProfile {
  style: ShipArchitectureStyle;
  label: string;
  textureKind: ShipTextureKind;
  metalness: number;
  roughness: number;
  wing: ShipWingModuleId;
  altWing: ShipWingModuleId;
  tail: ShipTailModuleId;
  engine: ShipEngineModuleId;
  turret: ShipTurretModuleId;
  auxRoles: ReadonlyArray<'support' | 'transport' | 'recon'>;
}

export const HULL_MODULES: ReadonlyArray<DesignModuleOption<ShipHullModuleId>> = [
  { id: 'spear', label: 'Mũi giáo khí động', shortLabel: 'Mũi giáo' },
  { id: 'wedge', label: 'Tam giác bậc thang', shortLabel: 'Tam giác' },
  { id: 'catamaran', label: 'Hai thân song song', shortLabel: 'Hai thân' },
  { id: 'modular', label: 'Khung cơ giới module', shortLabel: 'Module' },
  { id: 'stealth', label: 'Tàng hình đa diện', shortLabel: 'Tàng hình' },
  { id: 'crescent', label: 'Vòng cung bán nguyệt', shortLabel: 'Vòng cung' },
  { id: 'monolith', label: 'Khối pháo đài quân sự', shortLabel: 'Khối nặng' },
  { id: 'asymmetric', label: 'Bất đối xứng lệch trục', shortLabel: 'Lệch trục' },
];

export const WING_MODULES: ReadonlyArray<DesignModuleOption<ShipWingModuleId>> = [
  { id: 'swept', label: 'Cánh xuôi mở rộng', shortLabel: 'Cánh xuôi' },
  { id: 'x_wing', label: 'Cánh chữ X 4 nhánh', shortLabel: 'Chữ X' },
  { id: 'v_wing', label: 'Cánh chữ V sắc nét', shortLabel: 'Chữ V' },
  { id: 'bat_stealth', label: 'Cánh dơi tàng hình', shortLabel: 'Cánh dơi' },
  { id: 'arc_blade', label: 'Cánh cong lưỡi liềm', shortLabel: 'Cánh cong' },
  { id: 'broad_block', label: 'Cánh giáp khối ngang', shortLabel: 'Giáp khối' },
  { id: 'asymmetric_boom', label: 'Cần pháo bất đối xứng', shortLabel: 'Lệch bên' },
];

export const TAIL_MODULES: ReadonlyArray<DesignModuleOption<ShipTailModuleId>> = [
  { id: 'twin_cant', label: 'Vây đôi nghiêng', shortLabel: 'Vây đôi' },
  { id: 'single_fin', label: 'Vây sống lưng đơn', shortLabel: 'Vây đơn' },
  { id: 'bridge_arch', label: 'Cầu vòm ổn định', shortLabel: 'Cầu vòm' },
  { id: 'split_boom', label: 'Đuôi càng tách đôi', shortLabel: 'Càng đôi' },
  { id: 'ring_stabilizer', label: 'Vòng đuôi cân bằng', shortLabel: 'Vòng đuôi' },
  { id: 'flat_thruster', label: 'Đuôi phẳng gọn nhẹ', shortLabel: 'Đuôi phẳng' },
];

export const ENGINE_MODULES: ReadonlyArray<DesignModuleOption<ShipEngineModuleId>> = [
  { id: 'quad_inline', label: '4 ống thẳng hàng', shortLabel: '4 ống' },
  { id: 'twin_heavy', label: 'Cụm đôi hạng nặng', shortLabel: 'Đôi nặng' },
  { id: 'tri_cluster', label: 'Cụm tam giác tăng áp', shortLabel: 'Tam giác' },
  { id: 'stealth_slot', label: 'Khe phản lực ẩn', shortLabel: 'Khe ẩn' },
  { id: 'ring_drive', label: 'Động cơ vòng năng lượng', shortLabel: 'Vòng đẩy' },
  { id: 'outrigger_pods', label: 'Ống đẩy treo hai bên', shortLabel: 'Treo ngoài' },
];

export const TURRET_MODULES: ReadonlyArray<DesignModuleOption<ShipTurretModuleId>> = [
  { id: 'twin_battery', label: 'Tháp pháo đôi quân sự', shortLabel: 'Tháp đôi' },
  { id: 'spine_railgun', label: 'Pháo nòng dài sống lưng', shortLabel: 'Nòng dài' },
  { id: 'broadside_pods', label: 'Ụ pháo hai bên hông', shortLabel: 'Hai hông' },
  { id: 'recessed_stealth', label: 'Vũ khí âm thân gọn', shortLabel: 'Âm thân' },
  { id: 'hex_lance', label: 'Cụm pháo năng lượng', shortLabel: 'Năng lượng' },
  { id: 'citadel_super', label: 'Siêu tháp pháo tầng', shortLabel: 'Siêu tháp' },
];

export const ARMOR_FINISHES: ReadonlyArray<ArmorFinishSpec> = [
  {
    id: 'titan_silver',
    label: 'Titan Nguyên Bản',
    hullHex: 0xcbd5e1,
    armorHex: 0x263142,
    trimHex: 0x475569,
    swatchHex: '#cbd5e1',
    secondarySwatchHex: '#263142',
    metalness: 0.78,
    roughness: 0.34,
    armorRoughness: 0.44,
    clearcoat: 0.32,
    textureKind: 'military',
    envIntensity: 0.72,
  },
  {
    id: 'obsidian_stealth',
    label: 'Obsidian Tàng Hình',
    hullHex: 0x1e2430,
    armorHex: 0x0d111a,
    trimHex: 0x374151,
    swatchHex: '#1e2430',
    secondarySwatchHex: '#0d111a',
    metalness: 0.62,
    roughness: 0.56,
    armorRoughness: 0.66,
    clearcoat: 0.14,
    textureKind: 'stealth',
    envIntensity: 0.52,
  },
  {
    id: 'helios_gold',
    label: 'Vàng Đế Chế',
    hullHex: 0xe6dcc8,
    armorHex: 0x3b2612,
    trimHex: 0xc6923a,
    swatchHex: '#e6dcc8',
    secondarySwatchHex: '#c6923a',
    metalness: 0.84,
    roughness: 0.28,
    armorRoughness: 0.38,
    clearcoat: 0.42,
    textureKind: 'imperial',
    envIntensity: 0.82,
  },
  {
    id: 'cryo_ceramic',
    label: 'Gốm Băng Cryo',
    hullHex: 0xc8e3ec,
    armorHex: 0x182b3a,
    trimHex: 0x2c7a8c,
    swatchHex: '#c8e3ec',
    secondarySwatchHex: '#182b3a',
    metalness: 0.52,
    roughness: 0.32,
    armorRoughness: 0.46,
    clearcoat: 0.48,
    textureKind: 'astral',
    envIntensity: 0.76,
  },
  {
    id: 'kronos_iron',
    label: 'Thép Công Nghiệp',
    hullHex: 0x6b7075,
    armorHex: 0x2b2826,
    trimHex: 0xa15a2c,
    swatchHex: '#6b7075',
    secondarySwatchHex: '#a15a2c',
    metalness: 0.86,
    roughness: 0.48,
    armorRoughness: 0.58,
    clearcoat: 0.08,
    textureKind: 'industrial',
    envIntensity: 0.64,
  },
  {
    id: 'titan_crimson',
    label: 'Đỏ Quân Đoàn',
    hullHex: 0xd4d4d8,
    armorHex: 0x272024,
    trimHex: 0x9f2339,
    swatchHex: '#9f2339',
    secondarySwatchHex: '#272024',
    metalness: 0.74,
    roughness: 0.38,
    armorRoughness: 0.48,
    clearcoat: 0.28,
    textureKind: 'military',
    envIntensity: 0.68,
  },
  {
    id: 'astral_platinum',
    label: 'Bạch Kim Astral',
    hullHex: 0xe8edf5,
    armorHex: 0x262952,
    trimHex: 0xb59a4a,
    swatchHex: '#e8edf5',
    secondarySwatchHex: '#262952',
    metalness: 0.76,
    roughness: 0.26,
    armorRoughness: 0.36,
    clearcoat: 0.55,
    textureKind: 'astral',
    envIntensity: 0.86,
  },
  {
    id: 'orion_emerald',
    label: 'Lục Bảo Orion',
    hullHex: 0xb7d2c6,
    armorHex: 0x103128,
    trimHex: 0x1f805c,
    swatchHex: '#1f805c',
    secondarySwatchHex: '#103128',
    metalness: 0.72,
    roughness: 0.34,
    armorRoughness: 0.46,
    clearcoat: 0.36,
    textureKind: 'military',
    envIntensity: 0.72,
  },
];

export const ARMOR_FINISH_MAP: Record<ShipArmorFinishId, ArmorFinishSpec> = ARMOR_FINISHES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ShipArmorFinishId, ArmorFinishSpec>,
);

export const ACCENT_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#38bdf8', label: 'Lam sáng' },
  { hex: '#60a5fa', label: 'Xanh dương' },
  { hex: '#22d3ee', label: 'Ngọc lam' },
  { hex: '#a78bfa', label: 'Tím năng lượng' },
  { hex: '#f59e0b', label: 'Hổ phách' },
  { hex: '#10b981', label: 'Lục bảo' },
  { hex: '#f43f5e', label: 'Đỏ plasma' },
  { hex: '#fb923c', label: 'Cam nhiệt' },
];

export const PLAYER_SHIP_PRESETS: Record<PlayerShipDesignSlot, ReadonlyArray<PlayerShipPresetSpec>> = {
  cruiser: [
    {
      id: 'classic',
      slot: 'cruiser',
      label: 'Nguyên bản',
      roleTag: 'Mẫu gốc',
      silhouette: 'classic',
      config: {
        hullId: 'spear',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'quad_inline',
        turretId: 'twin_battery',
        armorFinishId: 'titan_silver',
        accentHex: '#38bdf8',
        deployed: true,
      },
    },
    {
      id: 'cruiser_aether_lance',
      slot: 'cruiser',
      label: 'Mũi Giáo Aether',
      roleTag: 'Khí động học',
      silhouette: 'spear',
      config: {
        hullId: 'spear',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'tri_cluster',
        turretId: 'spine_railgun',
        armorFinishId: 'cryo_ceramic',
        accentHex: '#22d3ee',
        deployed: true,
      },
    },
    {
      id: 'cruiser_helios_wedge',
      slot: 'cruiser',
      label: 'Nêm Đế Chế',
      roleTag: 'Nhiều tầng giáp',
      silhouette: 'wedge',
      config: {
        hullId: 'wedge',
        wingId: 'broad_block',
        tailId: 'bridge_arch',
        engineId: 'quad_inline',
        turretId: 'broadside_pods',
        armorFinishId: 'helios_gold',
        accentHex: '#f59e0b',
        deployed: true,
      },
    },
    {
      id: 'cruiser_valkyrie_x',
      slot: 'cruiser',
      label: 'Cánh Chữ X',
      roleTag: 'Tấn công đa góc',
      silhouette: 'x_wing',
      config: {
        hullId: 'spear',
        wingId: 'x_wing',
        tailId: 'split_boom',
        engineId: 'quad_inline',
        turretId: 'twin_battery',
        armorFinishId: 'titan_crimson',
        accentHex: '#f43f5e',
        deployed: true,
      },
    },
    {
      id: 'cruiser_night_wraith',
      slot: 'cruiser',
      label: 'Bóng Ma Tàng Hình',
      roleTag: 'Đa diện vát cạnh',
      silhouette: 'stealth',
      config: {
        hullId: 'stealth',
        wingId: 'bat_stealth',
        tailId: 'flat_thruster',
        engineId: 'stealth_slot',
        turretId: 'recessed_stealth',
        armorFinishId: 'obsidian_stealth',
        accentHex: '#a78bfa',
        deployed: false,
      },
    },
    {
      id: 'cruiser_corsair_asym',
      slot: 'cruiser',
      label: 'Trục Lệch Corsair',
      roleTag: 'Bất đối xứng',
      silhouette: 'asymmetric',
      config: {
        hullId: 'asymmetric',
        wingId: 'asymmetric_boom',
        tailId: 'single_fin',
        engineId: 'outrigger_pods',
        turretId: 'spine_railgun',
        armorFinishId: 'kronos_iron',
        accentHex: '#fb923c',
        deployed: true,
      },
    },
    {
      id: 'cruiser_astral_arc',
      slot: 'cruiser',
      label: 'Bán Nguyệt Astral',
      roleTag: 'Vòng cung',
      exclusive: true,
      silhouette: 'crescent',
      config: {
        hullId: 'crescent',
        wingId: 'arc_blade',
        tailId: 'ring_stabilizer',
        engineId: 'ring_drive',
        turretId: 'hex_lance',
        armorFinishId: 'astral_platinum',
        accentHex: '#60a5fa',
        deployed: true,
      },
    },
    {
      id: 'cruiser_sovereign_v',
      slot: 'cruiser',
      label: 'Hắc Đế Chữ V',
      roleTag: 'Độc bản cao cấp',
      exclusive: true,
      silhouette: 'v_wing',
      config: {
        hullId: 'wedge',
        wingId: 'v_wing',
        tailId: 'twin_cant',
        engineId: 'outrigger_pods',
        turretId: 'citadel_super',
        armorFinishId: 'orion_emerald',
        accentHex: '#10b981',
        deployed: true,
      },
    },
    {
      id: 'cruiser_fighter_special',
      slot: 'cruiser',
      label: 'Chiến Cơ Đặc Biệt',
      roleTag: 'Ngoại hình đặc biệt',
      exclusive: true,
      silhouette: 'spear',
      config: {
        hullId: 'spear',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'quad_inline',
        turretId: 'twin_battery',
        armorFinishId: 'titan_silver',
        accentHex: '#38bdf8',
        deployed: true,
      },
    },
    {
      id: 'cruiser_gunmetal_special',
      slot: 'cruiser',
      label: 'Chiến Cơ LE',
      roleTag: 'Phiên bản Huyền thoại',
      exclusive: true,
      silhouette: 'stealth',
      config: {
        hullId: 'stealth',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'twin_heavy',
        turretId: 'recessed_stealth',
        armorFinishId: 'titan_silver',
        accentHex: '#f97316',
        deployed: true,
      },
    },
  ],
  fortress: [
    {
      id: 'classic',
      slot: 'fortress',
      label: 'Nguyên bản',
      roleTag: 'Mẫu gốc',
      silhouette: 'classic',
      config: {
        hullId: 'monolith',
        wingId: 'broad_block',
        tailId: 'bridge_arch',
        engineId: 'quad_inline',
        turretId: 'citadel_super',
        armorFinishId: 'titan_silver',
        accentHex: '#38bdf8',
        deployed: true,
      },
    },
    {
      id: 'fortress_kronos_twin',
      slot: 'fortress',
      label: 'Song Thân Kronos',
      roleTag: 'Pháo đài hai thân',
      silhouette: 'catamaran',
      config: {
        hullId: 'catamaran',
        wingId: 'broad_block',
        tailId: 'bridge_arch',
        engineId: 'twin_heavy',
        turretId: 'citadel_super',
        armorFinishId: 'kronos_iron',
        accentHex: '#fb923c',
        deployed: true,
      },
    },
    {
      id: 'fortress_titan_carrier',
      slot: 'fortress',
      label: 'Tàu Mẹ Boong Đôi',
      roleTag: 'Quân sự góc cạnh',
      silhouette: 'monolith',
      config: {
        hullId: 'monolith',
        wingId: 'broad_block',
        tailId: 'split_boom',
        engineId: 'quad_inline',
        turretId: 'broadside_pods',
        armorFinishId: 'titan_crimson',
        accentHex: '#f43f5e',
        deployed: true,
      },
    },
    {
      id: 'fortress_helios_bastion',
      slot: 'fortress',
      label: 'Thành Trì Helios',
      roleTag: 'Tam giác nhiều tầng',
      silhouette: 'wedge',
      config: {
        hullId: 'wedge',
        wingId: 'swept',
        tailId: 'single_fin',
        engineId: 'quad_inline',
        turretId: 'citadel_super',
        armorFinishId: 'helios_gold',
        accentHex: '#f59e0b',
        deployed: true,
      },
    },
    {
      id: 'fortress_cryo_rig',
      slot: 'fortress',
      label: 'Trạm Cơ Giới Cryo',
      roleTag: 'Module công nghiệp',
      silhouette: 'modular',
      config: {
        hullId: 'modular',
        wingId: 'x_wing',
        tailId: 'split_boom',
        engineId: 'outrigger_pods',
        turretId: 'broadside_pods',
        armorFinishId: 'cryo_ceramic',
        accentHex: '#22d3ee',
        deployed: true,
      },
    },
    {
      id: 'fortress_eclipse_stealth',
      slot: 'fortress',
      label: 'Pháo Đài Nhật Thực',
      roleTag: 'Tàng hình hạng nặng',
      silhouette: 'stealth',
      config: {
        hullId: 'stealth',
        wingId: 'bat_stealth',
        tailId: 'flat_thruster',
        engineId: 'stealth_slot',
        turretId: 'recessed_stealth',
        armorFinishId: 'obsidian_stealth',
        accentHex: '#a78bfa',
        deployed: false,
      },
    },
    {
      id: 'fortress_astral_sanctum',
      slot: 'fortress',
      label: 'Vòng Thành Astral',
      roleTag: 'Vòng cung đồng tâm',
      exclusive: true,
      silhouette: 'orbital',
      config: {
        hullId: 'crescent',
        wingId: 'arc_blade',
        tailId: 'ring_stabilizer',
        engineId: 'ring_drive',
        turretId: 'hex_lance',
        armorFinishId: 'astral_platinum',
        accentHex: '#60a5fa',
        deployed: true,
      },
    },
    {
      id: 'fortress_vanguard_leviathan',
      slot: 'fortress',
      label: 'Cự Hạm Lệch Trục',
      roleTag: 'Bất đối xứng độc bản',
      exclusive: true,
      silhouette: 'asymmetric',
      config: {
        hullId: 'asymmetric',
        wingId: 'asymmetric_boom',
        tailId: 'bridge_arch',
        engineId: 'twin_heavy',
        turretId: 'spine_railgun',
        armorFinishId: 'orion_emerald',
        accentHex: '#10b981',
        deployed: true,
      },
    },
  ],
  fighter: [
    {
      id: 'classic',
      slot: 'fighter',
      label: 'Nguyên bản',
      roleTag: 'Mẫu gốc',
      silhouette: 'classic',
      config: {
        hullId: 'spear',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'twin_heavy',
        turretId: 'twin_battery',
        armorFinishId: 'titan_silver',
        accentHex: '#38bdf8',
        deployed: true,
      },
    },
    {
      id: 'fighter_razor_spear',
      slot: 'fighter',
      label: 'Mũi Tên Siêu Thanh',
      roleTag: 'Khí động học',
      silhouette: 'spear',
      config: {
        hullId: 'spear',
        wingId: 'swept',
        tailId: 'twin_cant',
        engineId: 'tri_cluster',
        turretId: 'spine_railgun',
        armorFinishId: 'cryo_ceramic',
        accentHex: '#22d3ee',
        deployed: true,
      },
    },
    {
      id: 'fighter_valkyrie_x',
      slot: 'fighter',
      label: 'Ưng Chữ X',
      roleTag: 'Cánh tách 4 nhánh',
      silhouette: 'x_wing',
      config: {
        hullId: 'spear',
        wingId: 'x_wing',
        tailId: 'flat_thruster',
        engineId: 'quad_inline',
        turretId: 'broadside_pods',
        armorFinishId: 'titan_crimson',
        accentHex: '#f43f5e',
        deployed: true,
      },
    },
    {
      id: 'fighter_orion_v',
      slot: 'fighter',
      label: 'Cánh Chữ V Orion',
      roleTag: 'Đánh chặn nhanh',
      silhouette: 'v_wing',
      config: {
        hullId: 'wedge',
        wingId: 'v_wing',
        tailId: 'twin_cant',
        engineId: 'tri_cluster',
        turretId: 'twin_battery',
        armorFinishId: 'orion_emerald',
        accentHex: '#10b981',
        deployed: true,
      },
    },
    {
      id: 'fighter_shadow_bat',
      slot: 'fighter',
      label: 'Dơi Đêm Tàng Hình',
      roleTag: 'Vát cạnh tàng hình',
      silhouette: 'stealth',
      config: {
        hullId: 'stealth',
        wingId: 'bat_stealth',
        tailId: 'flat_thruster',
        engineId: 'stealth_slot',
        turretId: 'recessed_stealth',
        armorFinishId: 'obsidian_stealth',
        accentHex: '#a78bfa',
        deployed: false,
      },
    },
    {
      id: 'fighter_rogue_asym',
      slot: 'fighter',
      label: 'Thợ Săn Lệch Cánh',
      roleTag: 'Bất đối xứng',
      silhouette: 'asymmetric',
      config: {
        hullId: 'asymmetric',
        wingId: 'asymmetric_boom',
        tailId: 'single_fin',
        engineId: 'outrigger_pods',
        turretId: 'spine_railgun',
        armorFinishId: 'kronos_iron',
        accentHex: '#fb923c',
        deployed: true,
      },
    },
    {
      id: 'fighter_nebula_crescent',
      slot: 'fighter',
      label: 'Lưỡi Liềm Tinh Vân',
      roleTag: 'Vòng cung',
      exclusive: true,
      silhouette: 'crescent',
      config: {
        hullId: 'crescent',
        wingId: 'arc_blade',
        tailId: 'ring_stabilizer',
        engineId: 'ring_drive',
        turretId: 'hex_lance',
        armorFinishId: 'astral_platinum',
        accentHex: '#60a5fa',
        deployed: true,
      },
    },
    {
      id: 'fighter_helios_cat',
      slot: 'fighter',
      label: 'Song Mũi Helios',
      roleTag: 'Hai thân độc bản',
      exclusive: true,
      silhouette: 'catamaran',
      config: {
        hullId: 'catamaran',
        wingId: 'v_wing',
        tailId: 'split_boom',
        engineId: 'twin_heavy',
        turretId: 'hex_lance',
        armorFinishId: 'helios_gold',
        accentHex: '#f59e0b',
        deployed: true,
      },
    },
  ],
};

export const FACTION_ARCHITECTURE_LIST: ReadonlyArray<FactionArchitectureProfile> = [
  {
    style: 'vanguard',
    label: 'Khí động học',
    textureKind: 'military',
    metalness: 0.78,
    roughness: 0.34,
    wing: 'swept',
    altWing: 'v_wing',
    tail: 'twin_cant',
    engine: 'tri_cluster',
    turret: 'spine_railgun',
    auxRoles: ['recon', 'support'],
  },
  {
    style: 'imperial',
    label: 'Tam giác tầng',
    textureKind: 'imperial',
    metalness: 0.84,
    roughness: 0.28,
    wing: 'broad_block',
    altWing: 'swept',
    tail: 'bridge_arch',
    engine: 'quad_inline',
    turret: 'citadel_super',
    auxRoles: ['support', 'transport'],
  },
  {
    style: 'modular',
    label: 'Cơ giới module',
    textureKind: 'industrial',
    metalness: 0.72,
    roughness: 0.42,
    wing: 'broad_block',
    altWing: 'asymmetric_boom',
    tail: 'split_boom',
    engine: 'outrigger_pods',
    turret: 'broadside_pods',
    auxRoles: ['transport', 'support', 'recon'],
  },
  {
    style: 'crescent',
    label: 'Vòng cung',
    textureKind: 'astral',
    metalness: 0.68,
    roughness: 0.28,
    wing: 'arc_blade',
    altWing: 'swept',
    tail: 'ring_stabilizer',
    engine: 'ring_drive',
    turret: 'hex_lance',
    auxRoles: ['support', 'recon'],
  },
  {
    style: 'brutalist',
    label: 'Quân sự góc cạnh',
    textureKind: 'military',
    metalness: 0.82,
    roughness: 0.44,
    wing: 'broad_block',
    altWing: 'x_wing',
    tail: 'bridge_arch',
    engine: 'quad_inline',
    turret: 'twin_battery',
    auxRoles: ['transport', 'support'],
  },
  {
    style: 'chevron',
    label: 'Chữ V sắc nét',
    textureKind: 'military',
    metalness: 0.76,
    roughness: 0.32,
    wing: 'v_wing',
    altWing: 'swept',
    tail: 'twin_cant',
    engine: 'tri_cluster',
    turret: 'twin_battery',
    auxRoles: ['recon', 'transport'],
  },
  {
    style: 'stealth',
    label: 'Tàng hình đa diện',
    textureKind: 'stealth',
    metalness: 0.6,
    roughness: 0.56,
    wing: 'bat_stealth',
    altWing: 'v_wing',
    tail: 'flat_thruster',
    engine: 'stealth_slot',
    turret: 'recessed_stealth',
    auxRoles: ['recon', 'support'],
  },
  {
    style: 'bastion',
    label: 'Pháo đài hai thân',
    textureKind: 'industrial',
    metalness: 0.86,
    roughness: 0.48,
    wing: 'broad_block',
    altWing: 'asymmetric_boom',
    tail: 'bridge_arch',
    engine: 'twin_heavy',
    turret: 'citadel_super',
    auxRoles: ['transport', 'support'],
  },
  {
    style: 'orbital',
    label: 'Vòng tròn đồng tâm',
    textureKind: 'astral',
    metalness: 0.78,
    roughness: 0.26,
    wing: 'arc_blade',
    altWing: 'x_wing',
    tail: 'ring_stabilizer',
    engine: 'ring_drive',
    turret: 'hex_lance',
    auxRoles: ['support', 'recon'],
  },
  {
    style: 'valkyrie',
    label: 'Chữ X & bất đối xứng',
    textureKind: 'military',
    metalness: 0.78,
    roughness: 0.36,
    wing: 'x_wing',
    altWing: 'asymmetric_boom',
    tail: 'single_fin',
    engine: 'outrigger_pods',
    turret: 'spine_railgun',
    auxRoles: ['recon', 'support', 'transport'],
  },
];

const FACTION_NAME_TO_INDEX: Record<string, number> = {
  'Liên minh Aether': 0,
  'Đế chế Helios': 1,
  'Hạm đội Cryo': 2,
  'Cộng hòa Tinh Vân': 3,
  'Đoàn quân Titan': 4,
  'Vương triều Orion': 5,
  'Biệt đội Bóng Đêm': 6,
  'Thiết Giáp Kronos': 7,
  'Hội Đồng Astral': 8,
  'Vệ Binh Valkyrie': 9,
};

export const ARCHITECTURE_STYLE_MAP: Record<ShipArchitectureStyle, FactionArchitectureProfile> =
  FACTION_ARCHITECTURE_LIST.reduce(
    (acc, p) => {
      acc[p.style] = p;
      return acc;
    },
    {} as Record<ShipArchitectureStyle, FactionArchitectureProfile>,
  );

export function getFactionArchitecture(factionName: string, fallbackIndex = 0): FactionArchitectureProfile {
  const direct = FACTION_NAME_TO_INDEX[factionName];
  if (direct !== undefined) return FACTION_ARCHITECTURE_LIST[direct];
  let hash = fallbackIndex;
  for (let i = 0; i < factionName.length; i++) {
    hash = (hash * 31 + factionName.charCodeAt(i)) >>> 0;
  }
  return FACTION_ARCHITECTURE_LIST[hash % FACTION_ARCHITECTURE_LIST.length];
}

export function createDefaultDesignForSlot(slot: PlayerShipDesignSlot): PlayerShipDesignConfig {
  const classic = PLAYER_SHIP_PRESETS[slot][0];
  return {
    presetId: 'classic',
    ...classic.config,
    exhaustBrightness: 1.0,
    exhaustStyle: 'classic',
    accentBrightness: 1.25,
  };
}

export const CRUISER_FIGHTER_SPECIAL_PRESET_ID = 'cruiser_fighter_special';
export const CRUISER_GUNMETAL_SPECIAL_PRESET_ID = 'cruiser_gunmetal_special';

function createDefaultCruiserGunmetalDesign(): PlayerShipDesignConfig {
  const found = PLAYER_SHIP_PRESETS.cruiser.find((p) => p.id === CRUISER_GUNMETAL_SPECIAL_PRESET_ID);
  if (!found) return createDefaultDesignForSlot('cruiser');
  return {
    presetId: found.id,
    ...found.config,
    exhaustBrightness: 1.0,
    exhaustStyle: 'classic',
    accentBrightness: 1.25,
    gunmetalSkinId: 'legendary',
    gunmetalLEConfig: { ...DEFAULT_GUNMETAL_LE_CONFIG },
  };
}

export const DEFAULT_PLAYER_SHIP_DESIGNS: PlayerShipDesignState = {
  cruiser: createDefaultCruiserGunmetalDesign(),
  fortress: createDefaultDesignForSlot('fortress'),
  fighter: createDefaultDesignForSlot('fighter'),
};

export function isClassicDesign(design: PlayerShipDesignConfig | undefined | null): boolean {
  return !design || design.presetId === 'classic';
}

export function isFighterSpecialDesign(design: PlayerShipDesignConfig | undefined | null): boolean {
  return Boolean(design && design.presetId === CRUISER_FIGHTER_SPECIAL_PRESET_ID);
}

export function isGunmetalSpecialDesign(design: PlayerShipDesignConfig | undefined | null): boolean {
  return Boolean(design && design.presetId === CRUISER_GUNMETAL_SPECIAL_PRESET_ID);
}

export function applyPresetToDesign(
  slot: PlayerShipDesignSlot,
  presetId: string,
): PlayerShipDesignConfig {
  const found = PLAYER_SHIP_PRESETS[slot].find((p) => p.id === presetId);
  if (!found) return createDefaultDesignForSlot(slot);
  return {
    presetId: found.id,
    ...found.config,
  };
}

export function randomizePlayerShipDesign(): PlayerShipDesignConfig {
  const pick = <T,>(arr: ReadonlyArray<T>): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    presetId: 'custom',
    hullId: pick(HULL_MODULES).id,
    wingId: pick(WING_MODULES).id,
    tailId: pick(TAIL_MODULES).id,
    engineId: pick(ENGINE_MODULES).id,
    turretId: pick(TURRET_MODULES).id,
    armorFinishId: pick(ARMOR_FINISHES).id,
    accentHex: pick(ACCENT_SWATCHES).hex,
    deployed: Math.random() > 0.28,
  };
}

const STORAGE_KEY = 'blackhole_player_ship_designs_v1';

export function clearPlayerShipDesigns(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage privacy / access errors silently
  }
}

export function loadPlayerShipDesigns(): PlayerShipDesignState {
  clearPlayerShipDesigns();
  return {
    cruiser: createDefaultCruiserGunmetalDesign(),
    fortress: createDefaultDesignForSlot('fortress'),
    fighter: createDefaultDesignForSlot('fighter'),
  };
}

export function savePlayerShipDesigns(_state: PlayerShipDesignState): void {
  // Intentionally do not persist player ship appearance across reloads so resets stay clean.
  clearPlayerShipDesigns();
}

export function getShipSlotTitle(slot: PlayerShipDesignSlot): string {
  if (slot === 'fortress') return 'Pháo Đài Vũ Trụ';
  if (slot === 'fighter') return 'Tiêm Kích';
  return 'Tuần Dương Hạm';
}
