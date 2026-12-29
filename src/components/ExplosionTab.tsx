import { Eye, Flame, Magnet, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  CELESTIAL_CATALOG,
  DEFAULT_PLANET_EXPLOSION_CONFIG,
  type CelestialInfo,
  type CinematicPostFxConfig,
  type PlanetExplosionConfig,
  type PlanetExplosionRuntimeStatus,
  type PlanetExplosionStageMode,
  type SimulationConfig,
} from '../blackhole/types';

interface ExplosionTabProps {
  config: SimulationConfig;
  customCatalog: Record<string, CelestialInfo>;
  status: PlanetExplosionRuntimeStatus;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onFocusBody: (targetId: string) => void;
  onStartExplosion: (targetId: string, startStage?: 1 | 2 | 3 | 4) => void;
  onJumpStage: (targetId: string, stage: PlanetExplosionStageMode) => void;
  onRestorePlanet: () => void;
  onPlaceInTidalZone: (targetId: string) => void;
}

const CORE_TARGET_IDS = [
  'planet',
  'ringed',
  'magma',
  'ocean',
  'emerald',
  'ice_ringed',
  'violet_gas',
  'dwarf',
  'sun',
];

const STAGE_OPTIONS: Array<{ id: PlanetExplosionStageMode; label: string }> = [
  { id: 'auto', label: 'Tự động (1→4)' },
  { id: 1, label: 'GĐ 1: Rạn nứt' },
  { id: 2, label: 'GĐ 2: Bùng nổ' },
  { id: 3, label: 'GĐ 3: Mảnh vỡ' },
  { id: 4, label: 'GĐ 4: Tàn tích 3D' },
];

export function ExplosionTab({
  config,
  customCatalog,
  status,
  onChangeConfig,
  onFocusBody,
  onStartExplosion,
  onJumpStage,
  onRestorePlanet,
  onPlaceInTidalZone,
}: ExplosionTabProps) {
  const exp = config.planetExplosion;
  const fx = config.postFx;

  const updateExp = (patch: Partial<PlanetExplosionConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      planetExplosion: {
        ...prev.planetExplosion,
        ...patch,
      },
    }));
  };

  const updateFx = (patch: Partial<CinematicPostFxConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      postFx: {
        ...prev.postFx,
        ...patch,
      },
    }));
  };

  const targetOptions: Array<{ id: string; label: string }> = CORE_TARGET_IDS.map((id) => ({
    id,
    label: CELESTIAL_CATALOG[id]?.title ?? id,
  }));

  for (const [id, info] of Object.entries(customCatalog)) {
    if (!CORE_TARGET_IDS.includes(id) && !id.startsWith('custom_bh_') && !id.startsWith('bh3_copy_')) {
      targetOptions.push({ id, label: info.title });
    }
  }

  const stageLabelMap: Record<number, string> = {
    0: 'Sẵn sàng',
    1: 'GĐ 1 · Rạn nứt & Magma',
    2: 'GĐ 2 · Bùng nổ & Sóng xung kích',
    3: 'GĐ 3 · Mảnh vỡ theo quỹ đạo',
    4: 'GĐ 4 · Mây bụi thể tích 3D',
  };

  return (
    <div className="mt-2 flex flex-col gap-2">
      {/* Top Action & Target Selection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-white/4 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex h-6 items-center gap-1.5 text-[10px] text-stone-300">
            <span>Hành tinh:</span>
            <select
              aria-label="Chọn hành tinh mục tiêu để phát nổ"
              value={exp.targetBodyId}
              onChange={(e) => {
                const nextId = e.target.value;
                updateExp({ targetBodyId: nextId });
                onFocusBody(nextId);
              }}
              className="h-6 rounded border border-white/15 bg-[#151118] px-1.5 text-[10px] font-medium text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {targetOptions.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#121016] text-stone-100">
                  {opt.label}{customCatalog[opt.id]?.isDestroyed ? ' · Đã phá hủy' : ''}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            title="Di chuyển camera tới quan sát hành tinh đã chọn"
            onClick={() => onFocusBody(exp.targetBodyId)}
            className="inline-flex h-6 items-center gap-1 rounded border border-white/15 bg-white/8 px-2 text-[10px] font-medium text-stone-100 transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            <Eye className="h-3 w-3 text-amber-300" />
            <span>Quan sát</span>
          </button>

          <button
            type="button"
            onClick={() => onStartExplosion(exp.targetBodyId, 1)}
            className="inline-flex h-6 items-center gap-1 rounded border border-orange-400/75 bg-orange-500 px-2.5 text-[10px] font-semibold text-stone-950 transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0"
          >
            <Flame className="h-3 w-3" />
            <span>{status.active ? 'Kích nổ lại' : 'Kích nổ hành tinh'}</span>
          </button>

          {status.active && (
            <button
              type="button"
              onClick={() => updateExp({ paused: !exp.paused })}
              className="inline-flex h-6 items-center gap-1 rounded border border-white/15 bg-white/8 px-2 text-[10px] font-medium text-stone-100 transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              {exp.paused ? (
                <>
                  <Play className="h-2.5 w-2.5 text-amber-400" />
                  <span>Tiếp tục</span>
                </>
              ) : (
                <>
                  <Pause className="h-2.5 w-2.5 text-amber-400" />
                  <span>Tạm dừng nổ</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onRestorePlanet}
            className="inline-flex h-6 items-center gap-1 rounded border border-emerald-400/45 bg-emerald-500/15 px-2 text-[10px] font-medium text-emerald-100 transition-colors hover:bg-emerald-500/28 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Khôi phục</span>
          </button>

          <button
            type="button"
            title="Đưa hành tinh vào gần giới hạn Roche giữa hai hố đen để quan sát lực thủy triều kéo dãn và tách dòng vật chất"
            onClick={() => onPlaceInTidalZone(exp.targetBodyId)}
            className="inline-flex h-6 items-center gap-1 rounded border border-sky-400/45 bg-sky-500/15 px-2 text-[10px] font-medium text-sky-100 transition-colors hover:bg-sky-500/28 whitespace-nowrap shrink-0"
          >
            <Magnet className="h-2.5 w-2.5" />
            <span>Đưa vào vùng triều</span>
          </button>

          <button
            type="button"
            onClick={() => updateExp({ tidalStretchEnabled: !exp.tidalStretchEnabled })}
            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              exp.tidalStretchEnabled
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-white/5 text-stone-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            <span>Xé thủy triều: {exp.tidalStretchEnabled ? 'Bật' : 'Tắt'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums text-stone-300">
          <span className="text-amber-300">{stageLabelMap[status.currentStage] ?? 'Sẵn sàng'}</span>
          <span>· Mảnh: {status.debrisActiveCount}</span>
          {status.accretedCount > 0 && <span className="text-sky-300">· Bồi tụ: {status.accretedCount}</span>}
          {status.tidalStress > 0.05 && (
            <span className="text-orange-300">· Triều: {Math.round(status.tidalStress * 100)}%</span>
          )}
        </div>
      </div>

      {/* Stage Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[10px] text-stone-400">Giai đoạn:</span>
          {STAGE_OPTIONS.map((st) => {
            const active =
              st.id === 'auto'
                ? exp.stageMode === 'auto'
                : status.currentStage === st.id || exp.stageMode === st.id;
            return (
              <button
                key={String(st.id)}
                type="button"
                onClick={() => {
                  if (st.id === 'auto') {
                    updateExp({ stageMode: 'auto' });
                    if (!status.active) onStartExplosion(exp.targetBodyId, 1);
                  } else {
                    onJumpStage(exp.targetBodyId, st.id);
                  }
                }}
                className={`h-6 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-orange-400 bg-orange-500/25 text-orange-100'
                    : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <label className="inline-flex h-6 items-center gap-1.5 rounded border border-white/12 bg-white/5 px-2 text-[10px] text-stone-300">
            <span>Màu Plasma</span>
            <input
              type="color"
              value={exp.plasmaColor}
              onChange={(e) => updateExp({ plasmaColor: e.target.value })}
              className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              updateExp({
                ...DEFAULT_PLANET_EXPLOSION_CONFIG,
                targetBodyId: exp.targetBodyId,
                active: exp.active,
                paused: exp.paused,
              })
            }
            className="inline-flex h-6 items-center gap-1 rounded border border-white/12 bg-white/5 px-2 text-[10px] text-stone-300 transition-colors hover:bg-white/12 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Mặc định nổ</span>
          </button>
        </div>
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Cường độ nổ</span>
          <input
            type="range"
            min={0.4}
            max={2.8}
            step={0.05}
            value={exp.explosionIntensity}
            onChange={(e) => updateExp({ explosionIntensity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.explosionIntensity.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Sóng xung kích</span>
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.05}
            value={exp.shockwaveSpeed}
            onChange={(e) => updateExp({ shockwaveSpeed: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.shockwaveSpeed.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Số mảnh vỡ</span>
          <input
            type="range"
            min={200}
            max={2200}
            step={100}
            value={exp.debrisCount}
            onChange={(e) => updateExp({ debrisCount: parseInt(e.target.value, 10) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.debrisCount}
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Cỡ mảnh vỡ</span>
          <input
            type="range"
            min={0.4}
            max={2.5}
            step={0.05}
            value={exp.debrisSize}
            onChange={(e) => updateExp({ debrisSize: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.debrisSize.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Tốc độ văng</span>
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.05}
            value={exp.debrisVelocity}
            onChange={(e) => updateExp({ debrisVelocity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.debrisVelocity.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Nhiệt độ</span>
          <input
            type="range"
            min={3500}
            max={35000}
            step={500}
            value={exp.plasmaTemperature}
            onChange={(e) => updateExp({ plasmaTemperature: parseInt(e.target.value, 10) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-11 text-right font-mono tabular-nums text-amber-300">
            {Math.round(exp.plasmaTemperature / 1000)}kK
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Sáng Plasma</span>
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.05}
            value={exp.plasmaGlow}
            onChange={(e) => updateExp({ plasmaGlow: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.plasmaGlow.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Tồn tại</span>
          <input
            type="range"
            min={0.4}
            max={3.0}
            step={0.1}
            value={exp.debrisLifetime}
            onChange={(e) => updateExp({ debrisLifetime: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {exp.debrisLifetime.toFixed(1)}x
          </span>
        </label>
      </div>

      {/* Moved Post-FX Controls (Motion Blur, Depth of Field, Heat Distortion, Volumetric, Particle LOD) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[10px] font-medium text-stone-300">Hiệu ứng nổ:</span>
          {(
            [
              { key: 'motionBlurEnabled' as const, label: 'Motion Blur' },
              { key: 'dofEnabled' as const, label: 'Depth of Field' },
              { key: 'heatDistortionEnabled' as const, label: 'Biến dạng nhiệt' },
              { key: 'volumetricLightingEnabled' as const, label: 'Volumetric' },
              { key: 'particleLodEnabled' as const, label: 'Particle LOD' },
            ] as const
          ).map((item) => {
            const on = fx[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => updateFx({ [item.key]: !on })}
                className={`h-6 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  on
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="flex min-w-[175px] items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Khẩu độ DOF</span>
          <input
            type="range"
            min={0.1}
            max={1.5}
            step={0.05}
            value={fx.dofAperture}
            onChange={(e) => updateFx({ dofAperture: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-8 text-right font-mono tabular-nums text-amber-300">
            {fx.dofAperture.toFixed(2)}
          </span>
        </label>
      </div>
    </div>
  );
}
