import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Focus,
  Magnet,
  Move,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CELESTIAL_CATALOG,
  type CameraPresetId,
  type CelestialBodyKey,
  type CelestialInfo,
  type ClickSpawnMode,
  type CustomBlackHoleSettings,
  type EvolutionBranch,
  type InspectTargetId,
  type SimulationConfig,
} from '../blackhole/types';

type DockTab = 'disk' | 'bodies' | 'gravity' | 'binary' | 'spawn';

interface BlackHoleHUDProps {
  config: SimulationConfig;
  activePreset: CameraPresetId;
  selectedTarget: InspectTargetId;
  customCatalog: Record<string, CelestialInfo>;
  customPlanetCount: number;
  customBlackHoles: CustomBlackHoleSettings[];
  followingLabel: string | null;
  absorbedCount: number;
  collisionCount: number;
  mergedCount: number;
  capturedCount: number;
  binaryMerged: boolean;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onFocusBody: (targetId: string) => void;
  onStopFollowing: () => void;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onUpdateCustomBlackHole: (id: string, patch: Partial<CustomBlackHoleSettings>) => void;
  onRemoveCustomBlackHole: (id: string) => void;
  onClearCustomBlackHoles: () => void;
  onResetOrbits: () => void;
  onResetBinary: () => void;
  onSpawnStarSystem: () => void;
  onSpawnAsteroidDiskPlanet: () => void;
  onSpawnMultiMoonPlanet: () => void;
  onChangeEvolutionBranch: (id: string, branch: EvolutionBranch) => void;
  onClearCustomPlanets: () => void;
  onResetAll: () => void;
  onCloseInspect: () => void;
}

const CORE_CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'reference', label: 'Góc nhìn mẫu' },
  { id: 'horizon', label: 'Cận cảnh' },
  { id: 'topdown', label: 'Từ trên' },
];

const CLICK_SPAWN_OPTIONS: Array<{ id: ClickSpawnMode; label: string; shortLabel: string }> = [
  { id: 'off', label: 'Chọn thiên thể', shortLabel: 'Click: Chọn' },
  { id: 'planet', label: '+ Hành tinh (16 mẫu)', shortLabel: 'Click: + Hành tinh' },
  { id: 'planet_asteroid_disk', label: '+ Hành tinh Đĩa T.Thạch', shortLabel: 'Click: + Đĩa T.Thạch' },
  { id: 'planet_moons', label: '+ Hành tinh Nhiều Mặt Trăng', shortLabel: 'Click: + Mặt Trăng' },
  { id: 'asteroid', label: '+ Cụm Thiên Thạch', shortLabel: 'Click: + Thiên thạch' },
  { id: 'blackhole', label: '+ Hố đen tùy chỉnh', shortLabel: 'Click: + Hố đen' },
  { id: 'starsystem', label: '+ Hệ Sao ổn định', shortLabel: 'Click: + Hệ Sao' },
];

const CELESTIAL_OPTIONS: Array<{
  key: CelestialBodyKey;
  label: string;
  preset: CameraPresetId;
  targetId: string;
  swatch: string;
}> = [
  {
    key: 'crimson',
    label: 'Hành tinh Đỏ',
    preset: 'planet',
    targetId: 'planet',
    swatch: '#a1311a',
  },
  {
    key: 'ringed',
    label: 'Hành tinh Vành đai',
    preset: 'ringed',
    targetId: 'ringed',
    swatch: '#d6b47e',
  },
  {
    key: 'sun',
    label: 'Mặt Trời',
    preset: 'sun',
    targetId: 'sun',
    swatch: '#ff9d24',
  },
  {
    key: 'dwarf',
    label: 'Sao Lùn Trắng',
    preset: 'dwarf',
    targetId: 'dwarf',
    swatch: '#9be7ff',
  },
  {
    key: 'asteroids',
    label: 'Thiên thạch',
    preset: 'asteroids',
    targetId: 'asteroids',
    swatch: '#8f8882',
  },
  {
    key: 'magma',
    label: 'Hành tinh Dung nham',
    preset: 'magma',
    targetId: 'magma',
    swatch: '#ff6b1a',
  },
  {
    key: 'ocean',
    label: 'Hành tinh Đại dương',
    preset: 'ocean',
    targetId: 'ocean',
    swatch: '#38bdf8',
  },
  {
    key: 'emerald',
    label: 'Ngọc lục bảo',
    preset: 'emerald',
    targetId: 'emerald',
    swatch: '#34d399',
  },
  {
    key: 'ice_ringed',
    label: 'Khí Băng Vành đai',
    preset: 'ice_ringed',
    targetId: 'ice_ringed',
    swatch: '#67e8f9',
  },
  {
    key: 'violet_gas',
    label: 'Siêu Khí Tím',
    preset: 'violet_gas',
    targetId: 'violet_gas',
    swatch: '#c084fc',
  },
];

export function BlackHoleHUD({
  config,
  activePreset,
  selectedTarget,
  customCatalog,
  customPlanetCount,
  customBlackHoles,
  followingLabel,
  absorbedCount,
  collisionCount,
  mergedCount,
  capturedCount,
  binaryMerged,
  dockCollapsed,
  onToggleDock,
  onSelectPreset,
  onFocusBody,
  onStopFollowing,
  onChangeConfig,
  onUpdateCustomBlackHole,
  onRemoveCustomBlackHole,
  onClearCustomBlackHoles,
  onResetOrbits,
  onResetBinary,
  onSpawnStarSystem,
  onSpawnAsteroidDiskPlanet,
  onSpawnMultiMoonPlanet,
  onChangeEvolutionBranch,
  onClearCustomPlanets,
  onResetAll,
  onCloseInspect,
}: BlackHoleHUDProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('disk');

  const inspected: CelestialInfo | null = selectedTarget
    ? customCatalog[selectedTarget] ?? CELESTIAL_CATALOG[selectedTarget] ?? null
    : null;

  const activeCustomBh: CustomBlackHoleSettings | null =
    selectedTarget && selectedTarget.startsWith('custom_bh_')
      ? customBlackHoles.find((bh) => bh.id === selectedTarget) ?? null
      : null;

  const isFollowableSelection =
    selectedTarget !== null &&
    selectedTarget !== 'horizon' &&
    selectedTarget !== 'disk' &&
    selectedTarget !== 'asteroids';

  const isStarSelection = Boolean(inspected?.isStar);

  const setClickSpawnMode = (mode: ClickSpawnMode) => {
    onChangeConfig((prev) => ({
      ...prev,
      clickSpawnMode: mode,
      starMoveMode: mode === 'off' ? prev.starMoveMode : false,
      ...(mode === 'starsystem'
        ? {
            starCaptureEnabled: true,
            planetMutualGravity: true,
            planetGravityScale: Math.max(prev.planetGravityScale, 1.0),
          }
        : {}),
    }));
  };

  const toggleBody = (key: CelestialBodyKey) => {
    onChangeConfig((prev) => ({
      ...prev,
      visibleBodies: {
        ...prev.visibleBodies,
        [key]: !prev.visibleBodies[key],
      },
    }));
  };

  const setAllBodies = (visible: boolean) => {
    onChangeConfig((prev) => ({
      ...prev,
      visibleBodies: {
        crimson: true,
        ringed: visible,
        sun: visible,
        asteroids: visible,
        dwarf: visible,
        magma: visible,
        ocean: visible,
        emerald: visible,
        ice_ringed: visible,
        violet_gas: visible,
      },
    }));
  };

  const enabledCount = Object.values(config.visibleBodies).filter(Boolean).length;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Top Row: Compact Header & Optional Inspect Readout */}
      <div className="flex items-start justify-between gap-3">
        <header className="pointer-events-auto max-w-md">
          <h1
            className="text-base sm:text-lg font-semibold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Mô Hình 3D Vũ Trụ Hố Đen
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-stone-300/85">
            {config.starMoveMode ? (
              <span className="text-sky-300">
                Di chuyển Sao: Kéo chuột để dời sao &amp; vệ tinh, xoay 360° quanh sao
              </span>
            ) : config.clickSpawnMode === 'planet' ? (
              <span className="text-amber-300">
                Click chuột trái vào vị trí bất kỳ để sinh hành tinh ngẫu nhiên (16 mẫu)
              </span>
            ) : config.clickSpawnMode === 'planet_asteroid_disk' ? (
              <span className="text-amber-300">
                Click chuột trái để sinh Hành tinh có Đĩa Thiên Thạch
              </span>
            ) : config.clickSpawnMode === 'planet_moons' ? (
              <span className="text-amber-300">
                Click chuột trái để sinh Hành tinh có Nhiều Mặt Trăng
              </span>
            ) : config.clickSpawnMode === 'asteroid' ? (
              <span className="text-amber-300">
                Click chuột trái để tạo cụm Thiên Thạch tương tác vật lý
              </span>
            ) : config.clickSpawnMode === 'blackhole' ? (
              <span className="text-amber-300">
                Click chuột trái để tạo Hố đen tùy chỉnh ({customBlackHoles.length}/4)
              </span>
            ) : config.clickSpawnMode === 'starsystem' ? (
              <span className="text-amber-300">
                Click chuột trái để tạo Hệ Sao ổn định (Sao chủ + 4 hành tinh)
              </span>
            ) : (
              <>
                <span>{config.diskParticleCount.toLocaleString('vi-VN')} hạt đĩa</span>
                <span aria-hidden="true">·</span>
                <span>{enabledCount + customPlanetCount} thiên thể</span>
                {(config.binaryBlackHole || customBlackHoles.length > 0) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">
                      {1 + (config.binaryBlackHole && !binaryMerged ? 1 : 0) + customBlackHoles.length} Hố đen
                      {config.binaryBlackHole && binaryMerged ? ' (Đã sáp nhập)' : ''}
                    </span>
                  </>
                )}
              </>
            )}
          </p>

          {followingLabel && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
              <span className="text-amber-300">
                Theo dõi: <strong className="font-medium text-white">{followingLabel}</strong>
              </span>
              <button
                type="button"
                onClick={onStopFollowing}
                className="rounded border border-white/15 bg-[#0c0a0e]/90 px-2 py-0.5 text-[11px] text-stone-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap shrink-0"
              >
                Ngừng
              </button>
              <button
                type="button"
                onClick={() => onSelectPreset('reference')}
                className="rounded border border-white/15 bg-[#0c0a0e]/90 px-2 py-0.5 text-[11px] text-stone-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Góc nhìn mẫu
              </button>
            </div>
          )}
        </header>

        {inspected && (
          <aside
            aria-label="Thông số thiên thể đang chọn"
            className="pointer-events-auto max-h-[54vh] w-72 max-w-[85vw] overflow-y-auto rounded-xl border border-white/12 bg-[#0c0a0e]/92 p-3 text-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-amber-400/90">{inspected.category}</p>
                <h2
                  className="truncate text-sm font-semibold leading-snug text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {inspected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseInspect}
                aria-label="Đóng thông số"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-300">{inspected.summary}</p>
            <dl className="mt-2 divide-y divide-white/8 border-t border-white/8 pt-1.5">
              {inspected.metrics.map((m) => (
                <div key={m.label} className="flex items-center justify-between py-1 text-[11px]">
                  <dt className="text-stone-400">{m.label}</dt>
                  <dd className="font-mono tabular-nums text-amber-200">{m.value}</dd>
                </div>
              ))}
            </dl>

            {activeCustomBh && (
              <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-amber-300">Tùy chỉnh Hố đen</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        dopplerBeaming: !activeCustomBh.dopplerBeaming,
                      })
                    }
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      activeCustomBh.dopplerBeaming
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                    }`}
                  >
                    Doppler {activeCustomBh.dopplerBeaming ? 'Bật' : 'Tắt'}
                  </button>
                </div>

                <label className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <span className="w-16 shrink-0">Kích cỡ</span>
                  <input
                    type="range"
                    min={0.45}
                    max={2.2}
                    step={0.05}
                    value={activeCustomBh.size}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        size: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider flex-1"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.size.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <span className="w-16 shrink-0">Lực hút</span>
                  <input
                    type="range"
                    min={0.1}
                    max={5.0}
                    step={0.05}
                    value={activeCustomBh.gravityStrength}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        gravityStrength: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider flex-1"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.gravityStrength.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <span className="w-16 shrink-0">Độ sáng</span>
                  <input
                    type="range"
                    min={0.1}
                    max={3.0}
                    step={0.05}
                    value={activeCustomBh.diskBrightness}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        diskBrightness: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider flex-1"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.diskBrightness.toFixed(2)}
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <span className="w-16 shrink-0">Số hạt</span>
                  <input
                    type="range"
                    min={5000}
                    max={60000}
                    step={2500}
                    value={activeCustomBh.diskParticleCount}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        diskParticleCount: parseInt(e.target.value, 10),
                      })
                    }
                    className="cosmos-slider flex-1"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {Math.round(activeCustomBh.diskParticleCount / 1000)}k
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                  <span className="w-16 shrink-0">Thấu kính</span>
                  <input
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.05}
                    value={activeCustomBh.lensingIntensity}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        lensingIntensity: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider flex-1"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.lensingIntensity.toFixed(2)}
                  </span>
                </label>

                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onFocusBody(activeCustomBh.id)}
                    className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-amber-500 px-2.5 text-[11px] font-medium text-stone-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Focus className="h-3 w-3" />
                    <span>Quan sát 360°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomBlackHole(activeCustomBh.id)}
                    aria-label="Xóa hố đen này"
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/12 px-2 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/25 whitespace-nowrap"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            )}

            {!activeCustomBh && isFollowableSelection && (
              <div className="mt-2 space-y-1.5 border-t border-white/8 pt-2">
                {inspected.isDestroyed ? (
                  <p className="rounded-md border border-rose-500/35 bg-rose-500/12 px-2 py-1.5 text-[11px] text-rose-200">
                    Thiên thể này đã bị phá hủy hoặc bị hố đen hấp thụ (bật Tự sinh lại hoặc Đặt lại quỹ đạo để khôi phục).
                  </p>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFocusBody(inspected.id)}
                        className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-amber-500 px-2.5 text-[11px] font-medium text-stone-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                      >
                        <Focus className="h-3 w-3" />
                        <span>{isStarSelection ? 'Quan sát 360°' : 'Cận cảnh'}</span>
                      </button>

                      {isStarSelection && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              starMoveMode: !prev.starMoveMode,
                              clickSpawnMode: !prev.starMoveMode ? 'off' : prev.clickSpawnMode,
                            }))
                          }
                          className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            config.starMoveMode
                              ? 'border-sky-400 bg-sky-400 text-stone-950'
                              : 'border-white/14 bg-white/8 text-stone-200 hover:bg-white/14'
                          }`}
                        >
                          <Move className="h-3 w-3" />
                          <span>{config.starMoveMode ? 'Đang kéo' : 'Dời Sao'}</span>
                        </button>
                      )}
                    </div>

                    {isStarSelection && (
                      <p className="text-[10px] leading-snug text-stone-400">
                        Kéo chuột hoặc <span className="font-mono text-stone-200">Shift+Kéo</span> để dời sao &amp; hệ hành tinh.
                      </p>
                    )}
                  </>
                )}

                {inspected.canChooseEvolutionBranch && (
                  <div className="border-t border-white/8 pt-1.5">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-stone-300">Nhánh tiến hóa</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        Cấp {inspected.evolutionStage ?? 0}/10
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'auto', label: 'Tự động' },
                          { id: 'star', label: 'Sao Nhiệt Hạch' },
                          { id: 'crystal', label: 'Tinh Thể Băng' },
                          { id: 'void', label: 'Hư Không' },
                        ] as const
                      ).map((bOpt) => {
                        const isActive = (inspected.evolutionBranch ?? 'auto') === bOpt.id;
                        return (
                          <button
                            key={bOpt.id}
                            type="button"
                            onClick={() => onChangeEvolutionBranch(inspected.id, bOpt.id)}
                            className={`h-6 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                              isActive
                                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                                : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {bOpt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Compact Collapsible Bottom Control Dock */}
      <div className="pointer-events-none flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto mb-1.5 inline-flex h-7 items-center gap-1 rounded-md border border-white/14 bg-[#0b090d]/90 px-2.5 text-[11px] font-medium text-stone-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3 text-amber-400" />
              <span>Bảng điều khiển (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3 text-amber-400" />
              <span>Thu gọn (H)</span>
            </>
          )}
        </button>

        <div
          className={`pointer-events-auto w-full max-w-[780px] transition-all duration-200 ease-out ${
            dockCollapsed
              ? 'pointer-events-none translate-y-[120%] opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="max-h-[34vh] overflow-y-auto rounded-xl border border-white/14 bg-[#0b090d]/92 px-3 py-2 shadow-2xl">
            {/* Single-Row Dock Header: 5 Tabs + Click-Spawn Dropdown + Playback */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
              <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-white/6 p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('disk')}
                  className={`h-6.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'disk'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  Hố đen & Đĩa
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bodies')}
                  className={`h-6.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'bodies'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  Hành tinh ({enabledCount + customPlanetCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('gravity')}
                  className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'gravity'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Magnet className="h-3 w-3" />
                  <span>Lực hút</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('binary')}
                  className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'binary'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Orbit className="h-3 w-3" />
                  <span>Đa Hố đen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('spawn')}
                  className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'spawn'
                      ? 'bg-amber-500 text-stone-950'
                      : config.clickSpawnMode !== 'off'
                        ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Tạo thêm</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Chế độ click chuột trái"
                  value={config.clickSpawnMode}
                  onChange={(e) => setClickSpawnMode(e.target.value as ClickSpawnMode)}
                  className={`h-7 rounded-md border px-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    config.clickSpawnMode !== 'off'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-white/12 bg-[#16131a] text-stone-200 hover:border-white/25'
                  }`}
                >
                  {CLICK_SPAWN_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#121016] text-stone-100">
                      {opt.shortLabel}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({ ...prev, paused: !prev.paused }))
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-white/12 bg-white/6 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-white/12 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {config.paused ? (
                    <>
                      <Play className="h-3 w-3 text-amber-400" />
                      <span>Chạy</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3 text-amber-400" />
                      <span>Dừng</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onResetAll}
                  title="Đặt lại góc nhìn và tất cả thông số mặc định"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-white/12 bg-white/6 px-2 text-[11px] font-medium text-stone-300 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Mặc định</span>
                </button>
              </div>
            </div>

            {/* Tab 1: Black Hole & Accretion Disk Controls */}
            {activeTab === 'disk' && (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 rounded-lg bg-white/6 p-0.5">
                    {CORE_CAMERA_PRESETS.map((preset) => {
                      const isActive = activePreset === preset.id && !followingLabel;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onSelectPreset(preset.id)}
                          className={`h-6.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            isActive
                              ? 'bg-white/16 text-white'
                              : 'text-stone-300 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          dopplerBeaming: !prev.dopplerBeaming,
                        }))
                      }
                      className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.dopplerBeaming
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                      }`}
                    >
                      Doppler
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          showOrbitPath: !prev.showOrbitPath,
                        }))
                      }
                      className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.showOrbitPath
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                      }`}
                    >
                      Quỹ đạo
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          showMilkyWay: !prev.showMilkyWay,
                        }))
                      }
                      className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.showMilkyWay
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                      }`}
                    >
                      Ngân Hà
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3 md:grid-cols-5">
                  <label className="flex flex-col gap-0.5 text-[11px] text-stone-300">
                    <div className="flex items-center justify-between">
                      <span>Tốc độ</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {config.speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={8.0}
                      step={0.05}
                      value={config.speed}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({ ...prev, speed: val }));
                      }}
                      className="cosmos-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-stone-300">
                    <div className="flex items-center justify-between">
                      <span>Độ sáng đĩa</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {config.diskBrightness.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={3.0}
                      step={0.05}
                      value={config.diskBrightness}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({ ...prev, diskBrightness: val }));
                      }}
                      className="cosmos-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-stone-300">
                    <div className="flex items-center justify-between">
                      <span>Số hạt đĩa</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {Math.round(config.diskParticleCount / 1000)}k
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10000}
                      max={150000}
                      step={5000}
                      value={config.diskParticleCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        onChangeConfig((prev) => ({ ...prev, diskParticleCount: val }));
                      }}
                      className="cosmos-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-stone-300">
                    <div className="flex items-center justify-between">
                      <span>Cỡ Hố đen</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {config.blackHoleSize.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.2}
                      step={0.05}
                      value={config.blackHoleSize}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({ ...prev, blackHoleSize: val }));
                      }}
                      className="cosmos-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-stone-300">
                    <div className="flex items-center justify-between">
                      <span>Thấu kính</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {config.lensingIntensity.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1.8}
                      step={0.05}
                      value={config.lensingIntensity}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({ ...prev, lensingIntensity: val }));
                      }}
                      className="cosmos-slider w-full"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Tab 2: Celestial Bodies Selector & Close-up Observation */}
            {activeTab === 'bodies' && (
              <div className="mt-2 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAllBodies(true)}
                      className="h-6 rounded border border-white/12 bg-white/6 px-2 text-[11px] text-stone-200 transition-colors hover:bg-white/14 whitespace-nowrap shrink-0"
                    >
                      Hiện tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllBodies(false)}
                      className="h-6 rounded border border-white/12 bg-white/6 px-2 text-[11px] text-stone-300 transition-colors hover:bg-white/14 whitespace-nowrap shrink-0"
                    >
                      Chỉ mẫu gốc
                    </button>
                  </div>

                  {customPlanetCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearCustomPlanets}
                      className="inline-flex h-6 items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] text-rose-200 transition-colors hover:bg-rose-500/20 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa {customPlanetCount} hành tinh tạo thêm</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {CELESTIAL_OPTIONS.map((item) => {
                    const isShown = config.visibleBodies[item.key];
                    const isObserving =
                      followingLabel === item.label || activePreset === item.preset;

                    return (
                      <div
                        key={item.key}
                        className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 transition-colors ${
                          isShown
                            ? 'border-white/14 bg-white/6'
                            : 'border-white/6 bg-white/2 opacity-60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleBody(item.key)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-amber-400"
                          title={isShown ? `Ẩn ${item.label}` : `Hiện ${item.label}`}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.swatch }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-[11px] font-medium text-stone-100">
                            {item.label}
                          </span>
                          {isShown ? (
                            <Eye className="ml-auto h-3 w-3 shrink-0 text-amber-300" />
                          ) : (
                            <EyeOff className="ml-auto h-3 w-3 shrink-0 text-stone-500" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={!isShown}
                          onClick={() => {
                            if (item.key === 'asteroids') {
                              onSelectPreset('asteroids');
                            } else {
                              onFocusBody(item.targetId);
                            }
                          }}
                          title={`Quan sát gần ${item.label}`}
                          aria-label={`Quan sát gần ${item.label}`}
                          className={`flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded border text-xs transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            !isShown
                              ? 'cursor-not-allowed border-transparent text-stone-600'
                              : isObserving
                                ? 'border-amber-400 bg-amber-500 text-stone-950'
                                : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/15 hover:text-white'
                          }`}
                        >
                          <Focus className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 3: Black Hole Gravity + Mutual Planetary Gravity & Collisions */}
            {activeTab === 'gravity' && (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          gravityEnabled: !prev.gravityEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.gravityEnabled
                          ? 'border-amber-500 bg-amber-500 text-stone-950'
                          : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/12'
                      }`}
                    >
                      <Magnet className="h-3 w-3" />
                      <span>Hút Hố đen: {config.gravityEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          planetMutualGravity: !prev.planetMutualGravity,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.planetMutualGravity
                          ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Tương tác hành tinh: {config.planetMutualGravity ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          mergeOnCollision: !prev.mergeOnCollision,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.mergeOnCollision
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      Sáp nhập: {config.mergeOnCollision ? 'Bật' : 'Tắt'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          starCaptureEnabled: !prev.starCaptureEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.starCaptureEnabled
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <Orbit className="h-3 w-3" />
                      <span>Sao chủ: {config.starCaptureEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          respawnOnAbsorb: !prev.respawnOnAbsorb,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.respawnOnAbsorb
                          ? 'border-amber-500/60 bg-amber-500/18 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Tự sinh: {config.respawnOnAbsorb ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onResetOrbits}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-white/12 bg-white/6 px-2 text-[11px] font-medium text-stone-200 transition-colors hover:bg-white/14 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Đặt lại</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-stone-400 whitespace-nowrap">
                    <span>
                      Nuốt: <strong className="text-amber-300">{absorbedCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Va chạm: <strong className="text-amber-300">{collisionCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Sáp nhập: <strong className="text-amber-300">{mergedCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Vệ tinh: <strong className="text-sky-300">{capturedCount}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex flex-1 min-w-[170px] items-center gap-2 text-[11px] text-stone-300">
                    <span className="whitespace-nowrap">Hút Hố đen</span>
                    <input
                      type="range"
                      min={0.1}
                      max={5.0}
                      step={0.05}
                      value={config.gravityStrength}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({
                          ...prev,
                          gravityEnabled: true,
                          gravityStrength: val,
                        }));
                      }}
                      className="cosmos-slider flex-1"
                    />
                    <span className="w-10 text-right font-mono tabular-nums text-amber-300">
                      {config.gravityStrength.toFixed(2)}x
                    </span>
                  </label>

                  <label className="flex flex-1 min-w-[170px] items-center gap-2 text-[11px] text-stone-300">
                    <span className="whitespace-nowrap">Hút Hành tinh</span>
                    <input
                      type="range"
                      min={0.2}
                      max={4.0}
                      step={0.1}
                      value={config.planetGravityScale}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({
                          ...prev,
                          planetMutualGravity: true,
                          planetGravityScale: val,
                        }));
                      }}
                      className="cosmos-slider flex-1"
                    />
                    <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                      {config.planetGravityScale.toFixed(1)}x
                    </span>
                  </label>

                  <div className="flex items-center gap-1">
                    {[
                      { label: '0.4x', value: 0.4 },
                      { label: '1.0x', value: 1.0 },
                      { label: '2.4x', value: 2.4 },
                      { label: '4.2x', value: 4.2 },
                    ].map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            gravityEnabled: true,
                            gravityStrength: preset.value,
                          }))
                        }
                        className={`h-6 rounded border px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          config.gravityEnabled &&
                          Math.abs(config.gravityStrength - preset.value) < 0.06
                            ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                            : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Binary & Multi-Black-Hole System Controls */}
            {activeTab === 'binary' && (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          binaryBlackHole: !prev.binaryBlackHole,
                        }))
                      }
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.binaryBlackHole
                          ? 'border-amber-500 bg-amber-500 text-stone-950'
                          : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/12'
                      }`}
                    >
                      <Orbit className="h-3 w-3" />
                      <span>
                        {config.binaryBlackHole ? 'Hố đen 2: Bật' : 'Thêm Hố đen 2'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!config.binaryBlackHole}
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          binaryInspiral: !prev.binaryInspiral,
                        }))
                      }
                      className={`inline-flex h-7 items-center rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        !config.binaryBlackHole
                          ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                          : config.binaryInspiral
                            ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                            : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>{config.binaryInspiral ? 'Xoắn ốc sáp nhập' : 'Quay đôi ổn định'}</span>
                    </button>
                  </div>

                  <label className="flex flex-1 min-w-[160px] max-w-[230px] items-center gap-2 text-[11px] text-stone-300">
                    <span className="whitespace-nowrap">Khối lượng</span>
                    <input
                      type="range"
                      min={0.25}
                      max={1.25}
                      step={0.05}
                      value={config.binaryMassRatio}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeConfig((prev) => ({
                          ...prev,
                          binaryBlackHole: true,
                          binaryMassRatio: val,
                        }));
                      }}
                      className="cosmos-slider flex-1"
                    />
                    <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                      {config.binaryMassRatio.toFixed(2)}M
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!config.binaryBlackHole || binaryMerged}
                      onClick={() => onSelectPreset('blackhole2')}
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        !config.binaryBlackHole || binaryMerged
                          ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                          : 'border-white/14 bg-white/8 text-stone-100 hover:bg-white/16'
                      }`}
                    >
                      <Focus className="h-3 w-3" />
                      <span>Theo dõi HĐ2</span>
                    </button>

                    <button
                      type="button"
                      disabled={!config.binaryBlackHole}
                      onClick={onResetBinary}
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        !config.binaryBlackHole
                          ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                          : 'border-white/14 bg-white/8 text-stone-200 hover:bg-white/16'
                      }`}
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Đặt lại</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/8 pt-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setClickSpawnMode(
                          config.clickSpawnMode === 'blackhole' ? 'off' : 'blackhole',
                        )
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.clickSpawnMode === 'blackhole'
                          ? 'border-amber-400 bg-amber-500 text-stone-950'
                          : 'border-white/12 bg-white/6 text-stone-200 hover:bg-white/14'
                      }`}
                    >
                      <span>
                        {config.clickSpawnMode === 'blackhole'
                          ? 'Đang bật: Click tạo Hố đen'
                          : '+ Click tạo Hố đen (Tối đa 4)'}
                      </span>
                    </button>

                    {customBlackHoles.map((bh) => {
                      const isSel = selectedTarget === bh.id;
                      return (
                        <button
                          key={bh.id}
                          type="button"
                          onClick={() => onFocusBody(bh.id)}
                          className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isSel
                              ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                              : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/14 hover:text-white'
                          }`}
                        >
                          <Focus className="h-3 w-3" />
                          <span>{bh.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {customBlackHoles.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearCustomBlackHoles}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/12 px-2 text-[11px] text-rose-200 transition-colors hover:bg-rose-500/24 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa ({customBlackHoles.length})</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: Click-to-Spawn Modes & Quick Spawn Actions */}
            {activeTab === 'spawn' && (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-0.5 text-[11px] text-stone-400">Click chuột trái:</span>
                  {(
                    [
                      { id: 'off', label: 'Chọn' },
                      { id: 'planet', label: '+ Hành tinh' },
                      { id: 'planet_asteroid_disk', label: '+ Đĩa T.Thạch' },
                      { id: 'planet_moons', label: '+ Mặt Trăng' },
                      { id: 'asteroid', label: '+ Thiên thạch' },
                      { id: 'blackhole', label: '+ Hố đen' },
                      { id: 'starsystem', label: '+ Hệ Sao' },
                    ] as const
                  ).map((mode) => {
                    const active = config.clickSpawnMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setClickSpawnMode(mode.id)}
                        className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-stone-950'
                            : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/8 pt-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 text-[11px] text-stone-400">Sinh nhanh:</span>
                    <button
                      type="button"
                      onClick={onSpawnAsteroidDiskPlanet}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/28 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Hành tinh Đĩa T.Thạch</span>
                    </button>
                    <button
                      type="button"
                      onClick={onSpawnMultiMoonPlanet}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/28 whitespace-nowrap shrink-0"
                    >
                      <Orbit className="h-3 w-3" />
                      <span>Hành tinh Mặt Trăng</span>
                    </button>
                    <button
                      type="button"
                      onClick={onSpawnStarSystem}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/18 px-2 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/30 whitespace-nowrap shrink-0"
                    >
                      <Orbit className="h-3 w-3" />
                      <span>Hệ Sao quanh Sao chủ</span>
                    </button>
                  </div>

                  {customPlanetCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearCustomPlanets}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] text-rose-200 transition-colors hover:bg-rose-500/20 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa {customPlanetCount} hành tinh thêm</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
