import { Camera, Compass, Film, Sparkles } from 'lucide-react';
import type {
  CinematicCameraConfig,
  CinematicCameraShotId,
  CinematicPostFxConfig,
  GraphicsQualityTier,
  SimulationConfig,
} from '../blackhole/types';

interface CameraGraphicsTabProps {
  config: SimulationConfig;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onSelectCinematicShot: (shot: CinematicCameraShotId) => void;
}

const QUALITY_TIERS: Array<{ id: GraphicsQualityTier; label: string }> = [
  { id: 'low', label: 'Thấp' },
  { id: 'medium_high', label: 'Trung bình' },
  { id: 'high', label: 'Cao' },
  { id: 'ultra', label: 'Siêu thực' },
];

const CINEMATIC_SHOTS: Array<{ id: CinematicCameraShotId; label: string }> = [
  { id: 'panorama', label: 'Toàn cảnh' },
  { id: 'planet_fracture', label: 'Cận cảnh vết nứt' },
  { id: 'explosion_external', label: 'Vụ nổ từ ngoài' },
  { id: 'debris_follow', label: 'Theo dõi mảnh vỡ' },
  { id: 'binary_orbit', label: 'Quỹ đạo 2 Hố đen' },
  { id: 'merger_direct', label: 'Trực diện hợp nhất' },
  { id: 'auto_director', label: 'Đạo diễn tự động' },
];

export function CameraGraphicsTab({
  config,
  onChangeConfig,
  onSelectCinematicShot,
}: CameraGraphicsTabProps) {
  const camCfg = config.cinematicCamera;
  const fx = config.postFx;

  const updateCam = (patch: Partial<CinematicCameraConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      cinematicCamera: {
        ...prev.cinematicCamera,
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

  return (
    <div className="mt-2 flex flex-col gap-2">
      {/* Graphics Quality + Post-FX Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-white/4 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[10px] font-medium text-stone-300">Chất lượng:</span>
          {QUALITY_TIERS.map((q) => {
            const active = config.graphicsQuality === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  onChangeConfig((prev) => ({ ...prev, graphicsQuality: q.id }))
                }
                className={`h-6 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-cyan-400 bg-cyan-400 text-stone-950 font-semibold'
                    : 'border-white/12 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                {q.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { key: 'cosmicBackgroundEnabled' as const, label: 'Nền vũ trụ' },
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

          <button
            type="button"
            aria-pressed={fx.glowingStarsEnabled}
            onClick={() => updateFx({ glowingStarsEnabled: !fx.glowingStarsEnabled })}
            className={`inline-flex h-6 items-center gap-1.5 rounded border px-2 text-[10px] font-semibold tracking-wide transition-all whitespace-nowrap shrink-0 ${
              fx.glowingStarsEnabled
                ? 'border-sky-300/75 bg-sky-500/20 text-sky-50 shadow-[0_0_12px_rgba(125,211,252,0.35)] hover:bg-sky-500/30'
                : 'border-stone-700/80 bg-stone-800/85 text-stone-400 hover:bg-stone-800 hover:text-stone-300'
            }`}
          >
            <span>⭐ HIỆU ỨNG NGÔI SAO</span>
            <span
              className={`rounded px-1 py-[1px] text-[9px] font-bold leading-none ${
                fx.glowingStarsEnabled
                  ? 'bg-sky-300/25 text-white shadow-[0_0_6px_rgba(186,230,253,0.45)]'
                  : 'bg-stone-900/90 text-stone-500'
              }`}
            >
              {fx.glowingStarsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Cinematic Camera Modes & 7 Shots */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() =>
              onChangeConfig((prev) => ({
                ...prev,
                freeCameraMode: !prev.cinematicCamera.cinematicEnabled ? false : prev.freeCameraMode,
                cinematicCamera: {
                  ...prev.cinematicCamera,
                  cinematicEnabled: !prev.cinematicCamera.cinematicEnabled,
                },
              }))
            }
            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              camCfg.cinematicEnabled
                ? 'border-rose-400 bg-rose-500 text-white'
                : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/14'
            }`}
          >
            <Film className="h-3 w-3" />
            <span>Camera điện ảnh: {camCfg.cinematicEnabled ? 'Bật' : 'Tắt'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeConfig((prev) => ({
                ...prev,
                freeCameraMode: !prev.freeCameraMode,
                cinematicCamera: {
                  ...prev.cinematicCamera,
                  cinematicEnabled: !prev.freeCameraMode ? false : prev.cinematicCamera.cinematicEnabled,
                },
              }))
            }
            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              config.freeCameraMode
                ? 'border-sky-400 bg-sky-400 text-stone-950'
                : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/14'
            }`}
          >
            <Compass className="h-2.5 w-2.5" />
            <span>Cam tự do</span>
          </button>

          <button
            type="button"
            onClick={() => updateCam({ cameraShakeEnabled: !camCfg.cameraShakeEnabled })}
            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              camCfg.cameraShakeEnabled
                ? 'border-orange-400/65 bg-orange-500/20 text-orange-100'
                : 'border-white/12 bg-white/5 text-stone-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            <span>Rung chấn</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Camera className="mr-0.5 h-3 w-3 text-stone-400" />
          {CINEMATIC_SHOTS.map((shot) => {
            const active = camCfg.cinematicEnabled && camCfg.activeShot === shot.id;
            return (
              <button
                key={shot.id}
                type="button"
                onClick={() => onSelectCinematicShot(shot.id)}
                className={`h-6 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-400 bg-amber-500 text-stone-950 font-semibold'
                    : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                {shot.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Post-FX & Camera Tuning Sliders */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Bloom mô hình</span>
          <input
            type="range"
            min={0}
            max={2.2}
            step={0.05}
            value={fx.bloomIntensity}
            onChange={(e) => updateFx({ bloomIntensity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {fx.bloomIntensity.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Bloom hố đen</span>
          <input
            type="range"
            min={0}
            max={2.2}
            step={0.05}
            value={fx.blackHoleBloomIntensity ?? 1.0}
            onChange={(e) => updateFx({ blackHoleBloomIntensity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-orange-300">
            {(fx.blackHoleBloomIntensity ?? 1.0).toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Mật độ hạt</span>
          <input
            type="range"
            min={0.25}
            max={2.0}
            step={0.05}
            value={fx.particleDensity}
            onChange={(e) => updateFx({ particleDensity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {fx.particleDensity.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Chi tiết mảnh vỡ</span>
          <input
            type="range"
            min={0.3}
            max={2.0}
            step={0.05}
            value={fx.debrisDetail}
            onChange={(e) => updateFx({ debrisDetail: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {fx.debrisDetail.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Tốc độ mô phỏng</span>
          <input
            type="range"
            min={0.05}
            max={8.0}
            step={0.05}
            value={config.speed}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              onChangeConfig((prev) => ({ ...prev, speed: v }));
            }}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {config.speed.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Độ rung camera</span>
          <input
            type="range"
            min={0}
            max={2.0}
            step={0.05}
            value={camCfg.cameraShakeIntensity}
            onChange={(e) => updateCam({ cameraShakeIntensity: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1"
          />
          <span className="w-9 text-right font-mono tabular-nums text-amber-300">
            {camCfg.cameraShakeIntensity.toFixed(2)}x
          </span>
        </label>

        <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
          <span className="shrink-0">Độ sáng ngôi sao</span>
          <input
            type="range"
            min={1.0}
            max={10.0}
            step={0.1}
            disabled={!fx.glowingStarsEnabled}
            value={fx.starBrightness ?? 3.5}
            onChange={(e) => updateFx({ starBrightness: parseFloat(e.target.value) })}
            className="cosmos-slider min-w-0 flex-1 disabled:opacity-40"
          />
          <span className="w-10 text-right font-mono tabular-nums text-sky-300">
            {(fx.starBrightness ?? 3.5).toFixed(2)}x
          </span>
        </label>
      </div>
    </div>
  );
}
