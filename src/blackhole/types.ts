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
  | 'blackhole2';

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
  | 'bismuth_prism';

export type EvolutionBranch = 'auto' | 'star' | 'crystal' | 'void';

export type ClickSpawnMode =
  | 'off'
  | 'planet'
  | 'planet_asteroid_disk'
  | 'planet_moons'
  | 'asteroid'
  | 'blackhole'
  | 'starsystem';

export interface CustomBlackHoleSettings {
  id: string;
  label: string;
  size: number;
  gravityStrength: number;
  diskBrightness: number;
  diskParticleCount: number;
  lensingIntensity: number;
  dopplerBeaming: boolean;
  massRatio: number;
}

export interface SimulationConfig {
  paused: boolean;
  speed: number;
  lensingIntensity: number;
  diskBrightness: number;
  diskParticleCount: number;
  blackHoleSize: number;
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
  clickSpawnMode: ClickSpawnMode;
  starMoveMode: boolean;
  binaryBlackHole: boolean;
  binaryMassRatio: number;
  binaryInspiral: boolean;
}

export interface PhysicsStats {
  absorbedCount: number;
  collisionCount: number;
  mergedCount: number;
  capturedCount: number;
  binaryMerged: boolean;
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
  isDestroyed?: boolean;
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
    title: 'Hố Đen Đồng Hành (Hệ Đôi)',
    category: 'Kỳ dị Hấp dẫn Thứ cấp',
    summary:
      'Hố đen thứ hai có cấu trúc quang học, thấu kính hấp dẫn và đĩa bồi tụ đầy đủ như hố đen trung tâm, tạo dòng xoáy triều và trao đổi vật chất plasma hai chiều.',
    metrics: [
      { label: 'Bán kính Chân trời', value: '~2.0 R₀ (theo tỷ lệ M)' },
      { label: 'Đĩa bồi tụ', value: 'Đầy đủ (tối đa 65k hạt)' },
      { label: 'Tương tác', value: 'Xoáy triều & Cầu Plasma hai chiều' },
    ],
  },
  disk: {
    id: 'disk',
    title: 'Đĩa Bồi tụ Plasma Siêu nhiệt',
    category: 'Vật chất Quay Kepler',
    summary:
      'Hàng chục nghìn hạt plasma siêu nhiệt quay theo quỹ đạo Kepler. Hành tinh nằm lâu trong đĩa sẽ chịu ma sát hút xoắn ốc vào hố đen hoặc quá nhiệt phát nổ.',
    metrics: [
      { label: 'Số hạt mô phỏng', value: '10k – 150k hạt' },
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
      { label: 'Bán trục lớn', value: '14.8 R₀' },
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
      'Thế giới dung nham chuyển động sát mép ngoài đĩa bồi tụ với các vết nứt magma phát sáng rực và lớp vỏ bazan chịu nhiệt cao.',
    metrics: [
      { label: 'Bán trục lớn', value: '10.6 R₀' },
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
      { label: 'Bán trục lớn', value: '17.2 R₀' },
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
      { label: 'Bán trục lớn', value: '19.4 R₀' },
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
      { label: 'Bán trục lớn', value: '22.2 R₀' },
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
      { label: 'Bán trục lớn', value: '25.2 R₀' },
      { label: 'Khối lượng tương đối', value: '10.4 M⊕' },
      { label: 'Bán kính', value: '1.06 R₀' },
    ],
  },
};
