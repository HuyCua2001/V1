export type GunmetalHullId = 'valkyrie' | 'razor' | 'aegis' | 'phantom';
export type GunmetalWingId = 'swept_le' | 'gull_crank' | 'forward_canard' | 'split_delta';
export type GunmetalTailId = 'serrated_le' | 'twin_scimitar' | 'v_cant_low' | 'quad_x_vane';
export type GunmetalEngineId = 'twin_vector_le' | 'chevron_stealth' | 'hex_diamond' | 'halo_ring';
export type GunmetalArmorId =
  | 'legendary'
  | 'photo_extracted'
  | 'obsidian_stealth'
  | 'arctic_titanium'
  | 'vanguard_bronze'
  | 'crimson_carbon';
export type GunmetalGlowId =
  | 'crimson_amber'
  | 'plasma_cyan'
  | 'solar_gold'
  | 'quantum_violet'
  | 'emerald_ion'
  | 'stealth_silver';
export type GunmetalPlumeStyle = 'mach_diamond' | 'afterburner_lance' | 'wide_plasma';

export interface GunmetalLEConfig {
  hullId: GunmetalHullId;
  wingId: GunmetalWingId;
  tailId: GunmetalTailId;
  engineId: GunmetalEngineId;
  armorId: GunmetalArmorId;
  armorPrimaryHex: string;
  armorAccentHex: string;
  glowId: GunmetalGlowId;
  plumeStyle: GunmetalPlumeStyle;
  lightBrightness: number;   // 0.4 .. 2.0
  exhaustBrightness: number; // 0.25 .. 2.0
  surfaceDetailEnabled: boolean;
}

export const DEFAULT_LE_ARMOR_PRIMARY_HEX = '#1c1d22';
export const DEFAULT_LE_ARMOR_ACCENT_HEX = '#7f1d1d';

export const LE_AGENT_BLACK_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#101114', label: 'Đen tuyền' },
  { hex: '#1c1d22', label: 'Đen đặc vụ' },
  { hex: '#282a31', label: 'Than chì' },
  { hex: '#343842', label: 'Xám đêm' },
  { hex: '#23181c', label: 'Đen ánh đỏ' },
  { hex: '#141920', label: 'Đen ánh lam' },
];

export const LE_AGENT_RED_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#7f1d1d', label: 'Đỏ rượu vang' },
  { hex: '#991b1b', label: 'Đỏ thẫm' },
  { hex: '#b82236', label: 'Đỏ đặc vụ' },
  { hex: '#dc2626', label: 'Đỏ tươi' },
  { hex: '#e11d48', label: 'Đỏ hồng ngọc' },
  { hex: '#ff3b4f', label: 'Đỏ neon' },
];

export const DEFAULT_GUNMETAL_LE_CONFIG: GunmetalLEConfig = {
  hullId: 'valkyrie',
  wingId: 'swept_le',
  tailId: 'serrated_le',
  engineId: 'twin_vector_le',
  armorId: 'crimson_carbon',
  armorPrimaryHex: DEFAULT_LE_ARMOR_PRIMARY_HEX,
  armorAccentHex: DEFAULT_LE_ARMOR_ACCENT_HEX,
  glowId: 'stealth_silver',
  plumeStyle: 'mach_diamond',
  lightBrightness: 1.0,
  exhaustBrightness: 1.0,
  surfaceDetailEnabled: true,
};

export interface LEOptionMeta<T extends string> {
  id: T;
  label: string;
  desc: string;
  accent?: string;
  swatch?: string;
  swatch2?: string;
}

export const LE_HULL_OPTIONS: LEOptionMeta<GunmetalHullId>[] = [
  {
    id: 'valkyrie',
    label: 'Nguyên bản LE',
    desc: 'Mũi ogive ngắn, lưng bậc thang khí động & vây sống lưng nguyên thủy',
  },
  {
    id: 'razor',
    label: 'Mũi Kiếm Dao',
    desc: 'Mũi lục giác vát sắc, đôi gờ xẻ gió song song & giáp kính mảnh',
  },
  {
    id: 'aegis',
    label: 'Vỏ Giáp Rãnh',
    desc: 'Lớp vảy giáp chevron ôm sát lưng, khe thoát nhiệt cằm & sống kép',
  },
  {
    id: 'phantom',
    label: 'Tàng Hình Lục',
    desc: 'Má vát răng cưa tán xạ radar, mui cảm biến đa diện & sống tam giác',
  },
];

export const LE_WING_OPTIONS: LEOptionMeta<GunmetalWingId>[] = [
  {
    id: 'swept_le',
    label: 'Cánh Quét LE',
    desc: 'Cánh quét vuốt nguyên bản kèm bầu đầu cánh nón kép & cánh tà',
  },
  {
    id: 'gull_crank',
    label: 'Cánh Ó Gãy Khúc',
    desc: 'Sải cánh gấp khúc chữ gull tinh gọn, mép trước titan sắc cạnh',
  },
  {
    id: 'forward_canard',
    label: 'Cánh Ngược Chiến',
    desc: 'Cánh chính quét ngược cơ động kết hợp đôi cánh mũi tàng hình mảnh',
  },
  {
    id: 'split_delta',
    label: 'Delta Xẻ Rãnh',
    desc: 'Tam giác delta vát liền vai động cơ, rãnh cắt khí động & thanh rail mảnh',
  },
];

export const LE_TAIL_OPTIONS: LEOptionMeta<GunmetalTailId>[] = [
  {
    id: 'serrated_le',
    label: 'Vây Răng Cưa LE',
    desc: 'Đôi vây đứng nghiêng răng cưa titan cùng kim xả tĩnh điện',
  },
  {
    id: 'twin_scimitar',
    label: 'Vây Lưỡi Hái',
    desc: 'Cặp vây cong vuốt lưỡi hái khí động, gờ mép vát kim loại tối',
  },
  {
    id: 'v_cant_low',
    label: 'Đuôi Chữ V Thấp',
    desc: 'Vây chữ V nghiêng thấp tàng hình kèm đôi vây bụng gọn dưới vỏ máy',
  },
  {
    id: 'quad_x_vane',
    label: 'Đuôi Kép Chéo',
    desc: 'Tứ vây chữ X đối xứng ôm gọn đuôi vỏ động cơ tăng ổn định góc nghiêng',
  },
];

export const LE_ENGINE_OPTIONS: LEOptionMeta<GunmetalEngineId>[] = [
  {
    id: 'twin_vector_le',
    label: 'Kép Véc-tơ LE',
    desc: 'Vòi phun 18 lá xếp chồng, xy-lanh thủy lực & 2 động cơ phụ vi cánh',
  },
  {
    id: 'chevron_stealth',
    label: 'Răng Cưa Tàng Hình',
    desc: 'Miệng xả chevron răng cưa titan xanh nhiệt & bầu turbine phụ bọc kín',
  },
  {
    id: 'hex_diamond',
    label: 'Lục Giác 2D',
    desc: 'Họng phun véc-tơ 2D lục giác vát phẳng với cánh điều hướng trên dưới',
  },
  {
    id: 'halo_ring',
    label: 'Vành Năng Lượng',
    desc: 'Vành khuếch tán đồng tâm nhiều tầng phát sáng trong & ống góp phụ sắc nét',
  },
];

export const LE_ARMOR_OPTIONS: LEOptionMeta<GunmetalArmorId>[] = [
  {
    id: 'legendary',
    label: 'Gunmetal LE',
    desc: 'Thép nòng súng nguyên bản bóng kim loại lạnh',
    swatch: '#78808a',
    swatch2: '#3f454e',
  },
  {
    id: 'photo_extracted',
    label: 'Xám Bão (Ảnh gốc)',
    desc: 'Vật liệu xám tro trích xuất trực tiếp từ ảnh mẫu',
    swatch: '#6f747d',
    swatch2: '#464a52',
  },
  {
    id: 'obsidian_stealth',
    label: 'Hắc Diện Thạch',
    desc: 'Sơn phủ hấp thụ radar đen than mờ sắc cạnh',
    swatch: '#2c3138',
    swatch2: '#181c22',
  },
  {
    id: 'arctic_titanium',
    label: 'Bạch Kim Băng',
    desc: 'Hợp kim titan sáng bạc phủ men băng phản quang',
    swatch: '#b8c3ce',
    swatch2: '#7a8796',
  },
  {
    id: 'vanguard_bronze',
    label: 'Titan Đồng Cổ',
    desc: 'Giáp titan xám ấm điểm viền đồng nung công nghệ',
    swatch: '#8f7d6a',
    swatch2: '#4c433a',
  },
  {
    id: 'crimson_carbon',
    label: 'Đen Đỏ Đặc Vụ',
    desc: 'Sợi carbon đen bóng phối mép titan ánh đỏ sẫm (chọn màu riêng)',
    swatch: DEFAULT_LE_ARMOR_PRIMARY_HEX,
    swatch2: DEFAULT_LE_ARMOR_ACCENT_HEX,
  },
];

export const LE_GLOW_OPTIONS: LEOptionMeta<GunmetalGlowId>[] = [
  {
    id: 'crimson_amber',
    label: 'Đỏ Cam LE',
    desc: 'Ánh lửa đỏ hổ phách truyền thống',
    swatch: '#ff521a',
    swatch2: '#ffbe66',
  },
  {
    id: 'plasma_cyan',
    label: 'Ion Xanh Băng',
    desc: 'Luồng ion xanh dương lạnh cường độ cao',
    swatch: '#0ea5e9',
    swatch2: '#bae6fd',
  },
  {
    id: 'solar_gold',
    label: 'Vàng Thái Dương',
    desc: 'Quầng cháy vàng kim sắc ấm',
    swatch: '#f59e0b',
    swatch2: '#fef08a',
  },
  {
    id: 'quantum_violet',
    label: 'Tím Lượng Tử',
    desc: 'Tia xả plasma tím điện sâu',
    swatch: '#9333ea',
    swatch2: '#e9d5ff',
  },
  {
    id: 'emerald_ion',
    label: 'Lục Ngọc Ion',
    desc: 'Động cơ phản lực xanh lục ngọc sắc bén',
    swatch: '#10b981',
    swatch2: '#a7f3d0',
  },
  {
    id: 'stealth_silver',
    label: 'Trắng Bạch Kim',
    desc: 'Ánh xanh trắng lạnh tối giản tàng hình',
    swatch: '#94a3b8',
    swatch2: '#f8fafc',
  },
];

export const LE_PLUME_OPTIONS: LEOptionMeta<GunmetalPlumeStyle>[] = [
  {
    id: 'mach_diamond',
    label: 'Xung Mach',
    desc: 'Vân kim cương siêu thanh nhiều nhịp rõ nét',
  },
  {
    id: 'afterburner_lance',
    label: 'Mũi Giáo Đốt',
    desc: 'Luồng tia hẹp dài vút tập trung tốc độ cao',
  },
  {
    id: 'wide_plasma',
    label: 'Luồng Plasma',
    desc: 'Đuôi lửa rộng mềm dày bốc sáng đậm đặc',
  },
];

export interface GunmetalLEPreset {
  id: string;
  label: string;
  subtitle: string;
  config: GunmetalLEConfig;
}

export const LE_PRESETS: GunmetalLEPreset[] = [
  {
    id: 'le_agent_silver',
    label: 'Đặc Vụ Bạch Kim',
    subtitle: 'Giáp đen đỏ đặc vụ & lõi sáng trắng bạch kim',
    config: {
      hullId: 'valkyrie',
      wingId: 'swept_le',
      tailId: 'serrated_le',
      engineId: 'twin_vector_le',
      armorId: 'crimson_carbon',
      armorPrimaryHex: DEFAULT_LE_ARMOR_PRIMARY_HEX,
      armorAccentHex: DEFAULT_LE_ARMOR_ACCENT_HEX,
      glowId: 'stealth_silver',
      plumeStyle: 'mach_diamond',
      lightBrightness: 1.0,
      exhaustBrightness: 1.0,
      surfaceDetailEnabled: true,
    },
  },
  {
    id: 'le_storm',
    label: 'Xám Bão Ảnh Gốc',
    subtitle: 'Mũi kiếm dao, cánh ó gãy khúc & vây lưỡi hái',
    config: {
      hullId: 'razor',
      wingId: 'gull_crank',
      tailId: 'twin_scimitar',
      engineId: 'chevron_stealth',
      armorId: 'photo_extracted',
      armorPrimaryHex: DEFAULT_LE_ARMOR_PRIMARY_HEX,
      armorAccentHex: DEFAULT_LE_ARMOR_ACCENT_HEX,
      glowId: 'solar_gold',
      plumeStyle: 'afterburner_lance',
      lightBrightness: 1.08,
      exhaustBrightness: 1.05,
      surfaceDetailEnabled: true,
    },
  },
  {
    id: 'le_phantom',
    label: 'Bóng Ma Tàng Hình',
    subtitle: 'Hắc diện thạch, delta xẻ rãnh & đuôi chữ V thấp',
    config: {
      hullId: 'phantom',
      wingId: 'split_delta',
      tailId: 'v_cant_low',
      engineId: 'hex_diamond',
      armorId: 'obsidian_stealth',
      armorPrimaryHex: DEFAULT_LE_ARMOR_PRIMARY_HEX,
      armorAccentHex: DEFAULT_LE_ARMOR_ACCENT_HEX,
      glowId: 'plasma_cyan',
      plumeStyle: 'mach_diamond',
      lightBrightness: 1.15,
      exhaustBrightness: 1.1,
      surfaceDetailEnabled: true,
    },
  },
  {
    id: 'le_valkyrie',
    label: 'Bạch Kim Tứ Vây',
    subtitle: 'Titan băng, cánh ngược chiến & vòi vành năng lượng',
    config: {
      hullId: 'aegis',
      wingId: 'forward_canard',
      tailId: 'quad_x_vane',
      engineId: 'halo_ring',
      armorId: 'arctic_titanium',
      armorPrimaryHex: DEFAULT_LE_ARMOR_PRIMARY_HEX,
      armorAccentHex: DEFAULT_LE_ARMOR_ACCENT_HEX,
      glowId: 'quantum_violet',
      plumeStyle: 'wide_plasma',
      lightBrightness: 1.12,
      exhaustBrightness: 1.0,
      surfaceDetailEnabled: true,
    },
  },
];

export function normalizeGunmetalLEConfig(
  partial?: Partial<GunmetalLEConfig> | null,
  fallbackArmor?: GunmetalArmorId
): GunmetalLEConfig {
  const hullId = LE_HULL_OPTIONS.some((o) => o.id === partial?.hullId)
    ? partial!.hullId!
    : DEFAULT_GUNMETAL_LE_CONFIG.hullId;
  const wingId = LE_WING_OPTIONS.some((o) => o.id === partial?.wingId)
    ? partial!.wingId!
    : DEFAULT_GUNMETAL_LE_CONFIG.wingId;
  const tailId = LE_TAIL_OPTIONS.some((o) => o.id === partial?.tailId)
    ? partial!.tailId!
    : DEFAULT_GUNMETAL_LE_CONFIG.tailId;
  const engineId = LE_ENGINE_OPTIONS.some((o) => o.id === partial?.engineId)
    ? partial!.engineId!
    : DEFAULT_GUNMETAL_LE_CONFIG.engineId;
  const rawArmor = partial?.armorId ?? fallbackArmor;
  const armorId = LE_ARMOR_OPTIONS.some((o) => o.id === rawArmor)
    ? (rawArmor as GunmetalArmorId)
    : DEFAULT_GUNMETAL_LE_CONFIG.armorId;
  const glowId = LE_GLOW_OPTIONS.some((o) => o.id === partial?.glowId)
    ? partial!.glowId!
    : DEFAULT_GUNMETAL_LE_CONFIG.glowId;
  const plumeStyle = LE_PLUME_OPTIONS.some((o) => o.id === partial?.plumeStyle)
    ? partial!.plumeStyle!
    : DEFAULT_GUNMETAL_LE_CONFIG.plumeStyle;
  const lightBrightness =
    typeof partial?.lightBrightness === 'number' && Number.isFinite(partial.lightBrightness)
      ? Math.max(0.4, Math.min(2.0, partial.lightBrightness))
      : DEFAULT_GUNMETAL_LE_CONFIG.lightBrightness;
  const exhaustBrightness =
    typeof partial?.exhaustBrightness === 'number' && Number.isFinite(partial.exhaustBrightness)
      ? Math.max(0.25, Math.min(2.0, partial.exhaustBrightness))
      : DEFAULT_GUNMETAL_LE_CONFIG.exhaustBrightness;
  const isHex = (v?: string): v is string =>
    typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const armorPrimaryHex = isHex(partial?.armorPrimaryHex)
    ? partial!.armorPrimaryHex!
    : DEFAULT_GUNMETAL_LE_CONFIG.armorPrimaryHex;
  const armorAccentHex = isHex(partial?.armorAccentHex)
    ? partial!.armorAccentHex!
    : DEFAULT_GUNMETAL_LE_CONFIG.armorAccentHex;
  const surfaceDetailEnabled =
    typeof partial?.surfaceDetailEnabled === 'boolean'
      ? partial.surfaceDetailEnabled
      : DEFAULT_GUNMETAL_LE_CONFIG.surfaceDetailEnabled;
  return {
    hullId,
    wingId,
    tailId,
    engineId,
    armorId,
    armorPrimaryHex,
    armorAccentHex,
    glowId,
    plumeStyle,
    lightBrightness,
    exhaustBrightness,
    surfaceDetailEnabled,
  };
}
