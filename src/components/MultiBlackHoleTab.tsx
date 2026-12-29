import { useState } from 'react';
import {
  Check,
  Crosshair,
  Eye,
  Focus,
  Grid3x3,
  Link2,
  Lock,
  Minus,
  Orbit,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_BINARY_GRAVITY_CONFIG,
  type BinaryGravityConfig,
  type BinaryGravityRuntimeStatus,
  type BlackHole2Config,
  type BlackHole3Config,
  type CentralBlackHoleType,
  type CinematicBlackHoleSummary,
  type ClickSpawnMode,
  type CustomBlackHoleSettings,
  type MultiBhMode,
  type MultiBhResetScope,
  type MultiBlackHoleItem,
  type PendingPlacementState,
  type SimulationConfig,
} from '../blackhole/types';

export type BhButtonVisualState = 'enabled' | 'disabled' | 'active' | 'locked' | 'unavailable';

export function getBhButtonStateClass(
  state: BhButtonVisualState,
  accent: 'cyan' | 'amber' | 'indigo' | 'emerald' | 'rose' = 'cyan',
): string {
  if (state === 'unavailable') {
    return 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500 opacity-55';
  }
  if (state === 'locked') {
    return 'cursor-not-allowed border-amber-400/35 bg-amber-500/10 text-amber-200/85';
  }
  if (state === 'active') {
    if (accent === 'amber') {
      return 'border-amber-300 bg-amber-400 text-stone-950 font-semibold';
    }
    if (accent === 'indigo') {
      return 'border-indigo-300 bg-indigo-400 text-stone-950 font-semibold';
    }
    if (accent === 'emerald') {
      return 'border-emerald-300 bg-emerald-400 text-stone-950 font-semibold';
    }
    if (accent === 'rose') {
      return 'border-rose-300 bg-rose-500 text-white font-semibold';
    }
    return 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold';
  }
  if (state === 'enabled') {
    if (accent === 'amber') {
      return 'border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30';
    }
    if (accent === 'indigo') {
      return 'border-indigo-400/70 bg-indigo-500/22 text-indigo-100 hover:bg-indigo-500/32';
    }
    if (accent === 'emerald') {
      return 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30';
    }
    if (accent === 'rose') {
      return 'border-rose-400/70 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30';
    }
    return 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30';
  }
  return 'border-white/12 bg-white/5 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white';
}

const MULTI_BH_MODES: Array<{ id: MultiBhMode; label: string; hint: string }> = [
  { id: 'independent', label: 'Độc lập', hint: 'Giữ nguyên tâm (0,0,0) cố định; có thể bật kèm chế độ khác để hố đen trung tâm không bị lệch' },
  { id: 'gravity', label: 'Hấp dẫn', hint: 'Lực hấp dẫn thực N-hố đen giữ khoảng cách an toàn' },
  { id: 'orbital', label: 'Quỹ đạo', hint: 'Quay quanh trọng tâm chung không xoắn ốc rơi vào nhau' },
  { id: 'inspiral', label: 'Xoắn ốc', hint: 'Bức xạ sóng hấp dẫn khiến hai hố đen tiến sát nhau' },
  { id: 'merger', label: 'Hợp nhất', hint: 'Chập chân trời sự kiện tạo hố đen sống sót + Ringdown' },
  { id: 'free', label: 'Tự do', hint: 'Tự động kết nối mọi hố đen đang bật tương tác trong vùng 3D' },
];

const PHASE_TEXT: Record<BinaryGravityRuntimeStatus['phase'], string> = {
  idle: 'Độc lập',
  capture: 'Quỹ đạo hấp dẫn',
  inspiral: 'Xoắn ốc tiến sát',
  coalescence: 'Hợp nhất chân trời',
  ringdown: 'Dao động Ringdown',
  merged: 'Đã hợp nhất',
};

const STYLE_LABELS: Record<CentralBlackHoleType, string> = {
  bh1: 'HĐ1',
  bh2: 'HĐ2',
  bh3: 'HĐ3',
};

function NumericInputBox({
  value,
  min,
  max,
  step,
  suffix,
  ariaLabel,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  ariaLabel: string;
  onCommit: (next: number) => void;
}) {
  const clampVal = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="inline-flex items-center gap-0.5 rounded border border-white/14 bg-[#070a10] px-1 py-0.5">
      <input
        type="number"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={Number(value.toFixed(step < 1 ? (step < 0.1 ? 2 : 1) : 0))}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) {
            onCommit(clampVal(parsed));
          }
        }}
        className="w-12 bg-transparent text-right font-mono text-[10px] tabular-nums text-cyan-200 focus:outline-none"
      />
      {suffix && <span className="text-[9px] text-stone-400">{suffix}</span>}
    </div>
  );
}

interface PlacementConfirmBarProps {
  pendingPlacement: PendingPlacementState;
  onConfirm: () => string | null;
  onUnlock: () => void;
  onCancel: () => void;
}

export function PlacementConfirmBar({
  pendingPlacement,
  onConfirm,
  onUnlock,
  onCancel,
}: PlacementConfirmBarProps) {
  if (!pendingPlacement.active) return null;

  const styleTitle =
    pendingPlacement.style === 'bh1'
      ? 'HĐ1 Kinh điển'
      : pendingPlacement.style === 'bh2'
        ? 'HĐ2 Quasar'
        : 'HĐ3 Siêu thực';

  const pos = pendingPlacement.position;
  const canConfirm = pendingPlacement.locked && pendingPlacement.isSafe && pos !== null;

  return (
    <div
      aria-label="Xác nhận đặt Hố đen 3D"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto mb-1.5 flex w-full max-w-[min(860px,96vw)] flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-400/45 bg-[#080b12]/96 px-3 py-1.5 text-[11px] text-stone-100 shadow-2xl"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <Crosshair
          className={`h-3.5 w-3.5 shrink-0 ${
            !pendingPlacement.isSafe
              ? 'text-rose-400'
              : pendingPlacement.locked
                ? 'text-amber-300'
                : 'text-cyan-300'
          }`}
        />
        <span className="font-semibold text-white whitespace-nowrap">
          Đặt {styleTitle}
        </span>
        <span aria-hidden="true" className="text-stone-500">·</span>
        <span className="font-mono text-[10px] tabular-nums text-cyan-200 whitespace-nowrap">
          {pos
            ? `(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)})`
            : 'Rê chuột trong không gian 3D'}
        </span>
        <span aria-hidden="true" className="text-stone-500">·</span>
        {!pendingPlacement.isSafe ? (
          <span className="text-[10px] text-rose-300">
            {pendingPlacement.reason ?? 'Vị trí quá gần chân trời sự kiện'}
          </span>
        ) : pendingPlacement.locked ? (
          <span className="text-[10px] text-amber-200">
            Đã khóa điểm ngắm — bấm Xác nhận để tạo
          </span>
        ) : (
          <span className="text-[10px] text-stone-300">
            Click chuột trái để khóa vị trí vòng ngắm
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={!canConfirm}
          onClick={() => onConfirm()}
          className={`inline-flex h-6.5 items-center gap-1 rounded border px-2.5 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
            canConfirm ? 'active' : 'unavailable',
            'emerald',
          )}`}
        >
          <Check className="h-3 w-3" />
          <span>Xác nhận</span>
        </button>
        <button
          type="button"
          disabled={!pendingPlacement.locked}
          onClick={onUnlock}
          className={`inline-flex h-6.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
            pendingPlacement.locked ? 'disabled' : 'unavailable',
            'cyan',
          )}`}
        >
          <span>Chọn lại điểm</span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`inline-flex h-6.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
            'enabled',
            'rose',
          )}`}
        >
          <X className="h-3 w-3" />
          <span>Hủy</span>
        </button>
      </div>
    </div>
  );
}

interface MultiBlackHoleDetailDrawerProps {
  open: boolean;
  config: SimulationConfig;
  customBlackHoles: CustomBlackHoleSettings[];
  cinematicBlackHoles: CinematicBlackHoleSummary[];
  multiBlackHoles: MultiBlackHoleItem[];
  selectedDetailBhId: string;
  onSelectDetailBhId: (id: string) => void;
  onClose: () => void;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onUpdateCustomBlackHole: (id: string, patch: Partial<CustomBlackHoleSettings>) => void;
  onUpdateCinematicBh: (id: string, patch: Partial<BlackHole3Config>) => void;
  onRemoveMultiBhById: (id: string) => boolean;
  onFocusBody: (targetId: string) => void;
  onResetMultiBhScope: (scope: MultiBhResetScope, selectedBhId?: string) => void;
}

export function MultiBlackHoleDetailDrawer({
  open,
  config,
  customBlackHoles,
  cinematicBlackHoles,
  multiBlackHoles,
  selectedDetailBhId,
  onSelectDetailBhId,
  onClose,
  onChangeConfig,
  onUpdateCustomBlackHole,
  onUpdateCinematicBh,
  onRemoveMultiBhById,
  onFocusBody,
  onResetMultiBhScope,
}: MultiBlackHoleDetailDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [drawerView, setDrawerView] = useState<'split' | 'editor' | 'list'>('split');

  if (!open) return null;

  const centralType = config.centralBlackHoleType ?? 'bh3';
  const gw = config.binaryGravity;

  const selectableTargets: Array<{ id: string; label: string }> = [
    ...(centralType === 'bh1' ? [{ id: 'horizon', label: 'HĐ1 Chính (Tâm)' }] : []),
    ...(centralType === 'bh2' || config.binaryBlackHole
      ? [{ id: 'blackhole2', label: centralType === 'bh2' ? 'HĐ2 Quasar (Tâm)' : 'HĐ2 Quasar (Song hành)' }]
      : []),
    ...cinematicBlackHoles.map((b) => ({
      id: b.id,
      label: b.isPrimary ? 'HĐ3 Chính (Tâm)' : b.label,
    })),
    ...customBlackHoles.map((b) => ({
      id: b.id,
      label: `${STYLE_LABELS[b.style ?? 'bh1']} · ${b.label}`,
    })),
  ];

  const effectiveId = selectableTargets.some((t) => t.id === selectedDetailBhId)
    ? selectedDetailBhId
    : (selectableTargets[0]?.id ?? 'blackhole2');

  const selectedCustom = customBlackHoles.find((b) => b.id === effectiveId) ?? null;
  const selectedBh3 = cinematicBlackHoles.find((b) => b.id === effectiveId) ?? null;
  const isBh2 = effectiveId === 'blackhole2';
  const isBh1 = effectiveId === 'horizon' || effectiveId === 'central_primary';

  const updateBh2 = (patch: Partial<BlackHole2Config>) => {
    onChangeConfig((prev) => ({
      ...prev,
      bh2: { ...prev.bh2, ...patch },
    }));
  };

  const updateSelectedBh3 = (patch: Partial<BlackHole3Config>) => {
    if (!selectedBh3) return;
    if (selectedBh3.isPrimary || selectedBh3.id === 'blackhole3') {
      onChangeConfig((prev) => ({
        ...prev,
        bh3: { ...prev.bh3, ...patch },
      }));
    } else {
      onUpdateCinematicBh(selectedBh3.id, patch);
    }
  };

  const updateGw = (patch: Partial<BinaryGravityConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      binaryGravity: { ...prev.binaryGravity, ...patch },
    }));
  };

  const togglePairCandidate = (id: string) => {
    const cur = gw.selectedPairIds ?? null;
    if (!cur) {
      const fallbackOther =
        multiBlackHoles.find((m) => m.id !== id && m.isPrimary)?.id ??
        multiBlackHoles.find((m) => m.id !== id)?.id;
      if (!fallbackOther) return;
      updateGw({ selectedPairIds: [fallbackOther, id] });
      return;
    }
    if (cur.includes(id)) {
      updateGw({ selectedPairIds: null });
    } else {
      updateGw({ selectedPairIds: [cur[1], id] });
    }
  };

  const toggleInteractionGroup = (id: string) => {
    const cur = gw.interactionGroupIds ?? [];
    if (cur.includes(id)) {
      const next = cur.filter((item) => item !== id);
      updateGw({ interactionGroupIds: next.length >= 2 ? next : [] });
    } else {
      updateGw({ interactionGroupIds: [...cur, id] });
    }
  };

  return (
    <section
      aria-label="Ngăn chỉnh chi tiết Đa Hố Đen"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto mb-1.5 flex w-full max-w-[min(1280px,98vw)] flex-col rounded-lg border border-cyan-400/35 bg-[#080b12]/96 text-stone-100 shadow-2xl"
    >
      {/* Drawer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200">
            <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-300" />
            <span>Ngăn chỉnh chi tiết Đa Hố Đen</span>
          </span>

          <select
            aria-label="Chọn Hố đen cần chỉnh"
            value={effectiveId}
            onChange={(e) => onSelectDetailBhId(e.target.value)}
            className="h-6 rounded border border-cyan-400/35 bg-[#0e1420] px-2 text-[10px] font-medium text-cyan-100 focus:outline-none"
          >
            {selectableTargets.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#0b0e16] text-stone-100">
                {t.label}
              </option>
            ))}
          </select>

          <div className="hidden sm:inline-flex items-center gap-0.5 rounded border border-white/10 bg-white/4 p-0.5">
            {(
              [
                { id: 'split', label: 'Thông số + Danh sách' },
                { id: 'editor', label: 'Chỉ thông số' },
                { id: 'list', label: 'Chỉ danh sách' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setDrawerView(v.id)}
                className={`h-5 rounded px-2 text-[10px] transition-colors whitespace-nowrap ${
                  drawerView === v.id
                    ? 'bg-cyan-400 text-stone-950 font-semibold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onResetMultiBhScope('params', effectiveId)}
            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
              'disabled',
              'amber',
            )}`}
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Đặt lại thông số HĐ này</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn chỉnh chi tiết"
            className="inline-flex h-6 items-center gap-1 rounded border border-white/14 bg-white/6 px-2 text-[10px] text-stone-200 hover:bg-white/14 whitespace-nowrap"
          >
            <X className="h-3 w-3" />
            <span>Đóng</span>
          </button>
        </div>
      </div>

      {/* Drawer Content */}
      <div className="cosmos-scroll max-h-[38vh] overflow-y-auto p-3">
        <div
          className={`grid gap-3 ${
            drawerView === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {/* Sub-panel A: Detailed Parameter Editor */}
          {drawerView !== 'list' && (
            <div
              className={`rounded-md border border-white/10 bg-white/3 p-2.5 ${
                drawerView === 'split' ? 'lg:col-span-6' : ''
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-1.5">
                <span className="text-[11px] font-semibold text-white">
                  {isBh2
                    ? 'Thông số Hố đen 2 (Quasar)'
                    : selectedBh3
                      ? selectedBh3.isPrimary
                        ? 'Thông số Hố đen 3 Chính (Siêu thực)'
                        : `Thông số ${selectedBh3.label}`
                      : selectedCustom
                        ? `Thông số ${STYLE_LABELS[selectedCustom.style ?? 'bh1']} · ${selectedCustom.label}`
                        : 'Thông số Hố đen 1 (Kinh điển)'}
                </span>

                {isBh2 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { key: 'dopplerBeaming', label: 'Doppler' },
                        { key: 'showDisk', label: 'Đĩa bồi tụ' },
                        { key: 'showLensing', label: 'Thấu kính' },
                        { key: 'showJets', label: 'Tia cực' },
                      ] as const
                    ).map((t) => {
                      const on = config.bh2[t.key];
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => updateBh2({ [t.key]: !on })}
                          className={`h-5 rounded border px-1.5 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                            on ? 'enabled' : 'disabled',
                            'cyan',
                          )}`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedBh3 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { key: 'dopplerBeaming', label: 'Doppler' },
                        { key: 'showDisk', label: 'Đĩa bồi tụ' },
                        { key: 'showLensing', label: 'Thấu kính' },
                        { key: 'showJets', label: 'Tia cực' },
                      ] as const
                    ).map((t) => {
                      const on = selectedBh3.config[t.key];
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => updateSelectedBh3({ [t.key]: !on })}
                          className={`h-5 rounded border px-1.5 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                            on ? 'enabled' : 'disabled',
                            'indigo',
                          )}`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedCustom && (
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomBlackHole(selectedCustom.id, {
                          dopplerBeaming: !selectedCustom.dopplerBeaming,
                        })
                      }
                      className={`h-5 rounded border px-1.5 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                        selectedCustom.dopplerBeaming ? 'enabled' : 'disabled',
                        'amber',
                      )}`}
                    >
                      Doppler
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomBlackHole(selectedCustom.id, {
                          interactionEnabled: !(selectedCustom.interactionEnabled ?? true),
                        })
                      }
                      className={`h-5 rounded border px-1.5 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                        (selectedCustom.interactionEnabled ?? true) ? 'enabled' : 'disabled',
                        'emerald',
                      )}`}
                    >
                      {(selectedCustom.interactionEnabled ?? true) ? 'Đang tương tác' : 'Độc lập'}
                    </button>
                  </div>
                )}
              </div>

              {isBh2 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                  {[
                    { label: 'Kích thước', val: config.bh2.size, min: 0.4, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ size: v }) },
                    { label: 'Bán kính chân trời', val: config.bh2.horizonScale ?? 1.0, min: 0.5, max: 2.5, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ horizonScale: v }) },
                    { label: 'Khối lượng', val: config.bh2.massRatio, min: 0.25, max: 3.0, step: 0.05, suf: 'M', set: (v: number) => updateBh2({ massRatio: v }) },
                    { label: 'Lực hấp dẫn', val: config.bh2.gravityStrength, min: 0.2, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ gravityStrength: v }) },
                    { label: 'Phạm vi hút', val: config.bh2.gravityInfluenceRadius ?? 48, min: 15, max: 140, step: 1, suf: 'R₀', set: (v: number) => updateBh2({ gravityInfluenceRadius: v }) },
                    { label: 'Độ sáng đĩa', val: config.bh2.diskBrightness, min: 0.2, max: 6.0, step: 0.1, suf: 'x', set: (v: number) => updateBh2({ diskBrightness: v }) },
                    { label: 'Quay đĩa', val: config.bh2.diskRotationSpeed, min: 0.1, max: 12.0, step: 0.1, suf: 'x', set: (v: number) => updateBh2({ diskRotationSpeed: v }) },
                    { label: 'Độ dày đĩa', val: config.bh2.diskThickness, min: 0.4, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ diskThickness: v }) },
                    { label: 'Nghiêng trục X', val: ((config.bh2.spinTiltX ?? 0) * 180) / Math.PI, min: -60, max: 60, step: 1, suf: '°', set: (v: number) => updateBh2({ spinTiltX: (v * Math.PI) / 180 }) },
                    { label: 'Nghiêng trục Z', val: ((config.bh2.spinTiltZ ?? 0) * 180) / Math.PI, min: -60, max: 60, step: 1, suf: '°', set: (v: number) => updateBh2({ spinTiltZ: (v * Math.PI) / 180 }) },
                    { label: 'Tia phản lực', val: config.bh2.jetIntensity ?? 1.0, min: 0, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ jetIntensity: v }) },
                    { label: 'Thấu kính', val: config.bh2.lensingIntensity, min: 0.2, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => updateBh2({ lensingIntensity: v }) },
                  ].map((item) => (
                    <label key={item.label} className="flex flex-col gap-1 text-[10px] text-stone-300">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{item.label}</span>
                        <NumericInputBox
                          ariaLabel={item.label}
                          value={item.val}
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          suffix={item.suf}
                          onCommit={item.set}
                        />
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={item.val}
                        onChange={(e) => item.set(parseFloat(e.target.value))}
                        className="cosmos-slider w-full"
                      />
                    </label>
                  ))}
                </div>
              )}

              {selectedBh3 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                  {[
                    { label: 'Kích thước', val: selectedBh3.config.size, min: 0.35, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ size: v }) },
                    { label: 'Bán kính chân trời', val: selectedBh3.config.horizonScale ?? 1.0, min: 0.5, max: 2.5, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ horizonScale: v }) },
                    { label: 'Khối lượng', val: selectedBh3.config.massRatio, min: 0.25, max: 3.0, step: 0.05, suf: 'M', set: (v: number) => updateSelectedBh3({ massRatio: v }) },
                    { label: 'Lực hấp dẫn', val: selectedBh3.config.gravityStrength, min: 0.1, max: 5.0, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ gravityStrength: v }) },
                    { label: 'Phạm vi hút', val: selectedBh3.config.gravityInfluenceRadius ?? 52, min: 15, max: 140, step: 1, suf: 'R₀', set: (v: number) => updateSelectedBh3({ gravityInfluenceRadius: v }) },
                    { label: 'Độ sáng đĩa', val: selectedBh3.config.diskBrightness, min: 0.2, max: 6.0, step: 0.1, suf: 'x', set: (v: number) => updateSelectedBh3({ diskBrightness: v }) },
                    { label: 'Quay đĩa', val: selectedBh3.config.diskRotationSpeed, min: 0.1, max: 12.0, step: 0.1, suf: 'x', set: (v: number) => updateSelectedBh3({ diskRotationSpeed: v }) },
                    { label: 'Cường độ đĩa', val: selectedBh3.config.diskIntensity, min: 0.1, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ diskIntensity: v }) },
                    { label: 'Góc nghiêng', val: selectedBh3.config.tiltAngle, min: -80, max: 80, step: 1, suf: '°', set: (v: number) => updateSelectedBh3({ tiltAngle: v }) },
                    { label: 'Góc Roll', val: selectedBh3.config.rollAngle, min: -80, max: 80, step: 1, suf: '°', set: (v: number) => updateSelectedBh3({ rollAngle: v }) },
                    { label: 'Tia phản lực', val: selectedBh3.config.jetIntensity ?? 1.0, min: 0, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ jetIntensity: v }) },
                    { label: 'Thấu kính', val: selectedBh3.config.lensingIntensity, min: 0.2, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => updateSelectedBh3({ lensingIntensity: v }) },
                  ].map((item) => (
                    <label key={item.label} className="flex flex-col gap-1 text-[10px] text-stone-300">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{item.label}</span>
                        <NumericInputBox
                          ariaLabel={item.label}
                          value={item.val}
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          suffix={item.suf}
                          onCommit={item.set}
                        />
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={item.val}
                        onChange={(e) => item.set(parseFloat(e.target.value))}
                        className="cosmos-slider w-full"
                      />
                    </label>
                  ))}
                </div>
              )}

              {selectedCustom && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                  {[
                    { label: 'Kích thước', val: selectedCustom.size, min: 0.45, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { size: v }) },
                    { label: 'Bán kính chân trời', val: selectedCustom.horizonScale ?? 1.0, min: 0.5, max: 2.5, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { horizonScale: v }) },
                    { label: 'Khối lượng', val: selectedCustom.massRatio, min: 0.25, max: 3.6, step: 0.05, suf: 'M', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { massRatio: v }) },
                    { label: 'Lực hấp dẫn', val: selectedCustom.gravityStrength, min: 0.1, max: 5.0, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { gravityStrength: v }) },
                    { label: 'Phạm vi hút', val: selectedCustom.gravityInfluenceRadius ?? 48, min: 15, max: 140, step: 1, suf: 'R₀', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { gravityInfluenceRadius: v }) },
                    { label: 'Độ sáng đĩa', val: selectedCustom.diskBrightness, min: 0.2, max: 6.0, step: 0.1, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { diskBrightness: v }) },
                    { label: 'Vùng sáng đĩa', val: selectedCustom.diskGlowSize, min: 0.5, max: 3.5, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { diskGlowSize: v }) },
                    { label: 'Quay đĩa', val: selectedCustom.diskRotationSpeed ?? 1.2, min: 0.1, max: 12.0, step: 0.1, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { diskRotationSpeed: v }) },
                    { label: 'Độ dày đĩa', val: selectedCustom.diskThickness ?? 1.0, min: 0.4, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { diskThickness: v }) },
                    { label: 'Nghiêng trục X', val: ((selectedCustom.spinTiltX ?? 0) * 180) / Math.PI, min: -60, max: 60, step: 1, suf: '°', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { spinTiltX: (v * Math.PI) / 180 }) },
                    { label: 'Tia phản lực', val: selectedCustom.jetIntensity ?? 1.0, min: 0, max: 3.0, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { jetIntensity: v }) },
                    { label: 'Thấu kính', val: selectedCustom.lensingIntensity, min: 0.2, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => onUpdateCustomBlackHole(selectedCustom.id, { lensingIntensity: v }) },
                  ].map((item) => (
                    <label key={item.label} className="flex flex-col gap-1 text-[10px] text-stone-300">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{item.label}</span>
                        <NumericInputBox
                          ariaLabel={item.label}
                          value={item.val}
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          suffix={item.suf}
                          onCommit={item.set}
                        />
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={item.val}
                        onChange={(e) => item.set(parseFloat(e.target.value))}
                        className="cosmos-slider w-full"
                      />
                    </label>
                  ))}
                </div>
              )}

              {isBh1 && !isBh2 && !selectedBh3 && !selectedCustom && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                  {[
                    { label: 'Cỡ Hố đen 1', val: config.blackHoleSize, min: 0.5, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => onChangeConfig((p) => ({ ...p, blackHoleSize: v })) },
                    { label: 'Khối HĐ Chính', val: gw.centralMassRatio, min: 0.25, max: 3.0, step: 0.05, suf: 'M', set: (v: number) => updateGw({ centralMassRatio: v }) },
                    { label: 'Lực hấp dẫn', val: config.gravityStrength, min: 0.1, max: 5.0, step: 0.05, suf: 'x', set: (v: number) => onChangeConfig((p) => ({ ...p, gravityStrength: v })) },
                    { label: 'Độ sáng đĩa', val: config.diskBrightness, min: 0.2, max: 6.0, step: 0.1, suf: 'x', set: (v: number) => onChangeConfig((p) => ({ ...p, diskBrightness: v })) },
                    { label: 'Quay đĩa', val: config.diskRotationSpeed, min: 0.1, max: 12.0, step: 0.1, suf: 'x', set: (v: number) => onChangeConfig((p) => ({ ...p, diskRotationSpeed: v })) },
                    { label: 'Thấu kính', val: config.lensingIntensity, min: 0.2, max: 4.5, step: 0.05, suf: 'x', set: (v: number) => onChangeConfig((p) => ({ ...p, lensingIntensity: v })) },
                  ].map((item) => (
                    <label key={item.label} className="flex flex-col gap-1 text-[10px] text-stone-300">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{item.label}</span>
                        <NumericInputBox
                          ariaLabel={item.label}
                          value={item.val}
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          suffix={item.suf}
                          onCommit={item.set}
                        />
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={item.val}
                        onChange={(e) => item.set(parseFloat(e.target.value))}
                        className="cosmos-slider w-full"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sub-panel B: Multi-Black-Hole Management Table */}
          {drawerView !== 'editor' && (
            <div
              className={`rounded-md border border-white/10 bg-white/3 p-2.5 ${
                drawerView === 'split' ? 'lg:col-span-6' : ''
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-1.5">
                <span className="text-[11px] font-semibold text-white">
                  Danh sách &amp; Nhóm tương tác ({multiBlackHoles.length} Hố đen)
                </span>
                <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
                  <span>Nhóm tùy chọn: {(gw.interactionGroupIds ?? []).length === 0 ? 'Tất cả' : `${(gw.interactionGroupIds ?? []).length} HĐ`}</span>
                  {((gw.interactionGroupIds ?? []).length > 0 || gw.selectedPairIds) && (
                    <button
                      type="button"
                      onClick={() => updateGw({ interactionGroupIds: [], selectedPairIds: null })}
                      className="rounded border border-white/12 bg-white/6 px-1.5 py-0.5 text-[9px] text-stone-200 hover:bg-white/14"
                    >
                      Bỏ chọn nhóm
                    </button>
                  )}
                </div>
              </div>

              {multiBlackHoles.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-stone-400">
                  Chưa có hố đen nào hoạt động.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {multiBlackHoles.map((item) => {
                    const isSelectedForEdit = item.id === effectiveId;
                    const inPair = Boolean(gw.selectedPairIds?.includes(item.id));
                    const inGroup = Boolean(gw.interactionGroupIds?.includes(item.id));
                    const isConfirmingDel = confirmDeleteId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded border px-2 py-1.5 text-[10px] transition-colors ${
                          isSelectedForEdit
                            ? 'border-cyan-400/65 bg-cyan-500/12'
                            : 'border-white/10 bg-[#0b101b]/80'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-white truncate">
                              {item.label}
                            </span>
                            <span className="font-mono text-[9px] text-cyan-300">
                              {STYLE_LABELS[item.style]}
                            </span>
                            <span aria-hidden="true" className="text-stone-600">·</span>
                            <span className="font-mono text-[9px] tabular-nums text-stone-300">
                              LOD {item.lodLevel}
                            </span>
                            {item.isPrimary && (
                              <>
                                <span aria-hidden="true" className="text-stone-600">·</span>
                                <span className="text-[9px] font-medium text-amber-300">
                                  Trung tâm mặc định
                                </span>
                              </>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[9px] tabular-nums text-stone-400">
                            <span>M={item.mass.toFixed(2)}</span>
                            <span aria-hidden="true">·</span>
                            <span>d={item.distanceToPrimary.toFixed(1)} R₀</span>
                            <span aria-hidden="true">·</span>
                            <span>R_s={item.horizonScale.toFixed(2)}x</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans text-stone-300">{item.statusText}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Chọn cặp tương tác chính hiển thị cầu plasma"
                            onClick={() => togglePairCandidate(item.id)}
                            className={`inline-flex h-5.5 items-center gap-0.5 rounded border px-1.5 text-[9px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                              inPair ? 'active' : 'disabled',
                              'indigo',
                            )}`}
                          >
                            <Link2 className="h-2.5 w-2.5" />
                            <span>{inPair ? 'Cặp chính' : 'Chọn cặp'}</span>
                          </button>

                          <button
                            type="button"
                            title="Giới hạn tương tác hấp dẫn vào nhóm được chọn"
                            onClick={() => toggleInteractionGroup(item.id)}
                            className={`inline-flex h-5.5 items-center rounded border px-1.5 text-[9px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                              inGroup ? 'enabled' : 'disabled',
                              'emerald',
                            )}`}
                          >
                            <span>{inGroup ? 'Trong nhóm' : 'Nhóm'}</span>
                          </button>

                          <button
                            type="button"
                            title="Quan sát 360° hố đen này"
                            onClick={() => onFocusBody(item.id)}
                            className="inline-flex h-5.5 items-center gap-0.5 rounded border border-white/14 bg-white/6 px-1.5 text-[9px] text-stone-200 hover:bg-white/14 whitespace-nowrap"
                          >
                            <Focus className="h-2.5 w-2.5" />
                            <span>Xem</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectDetailBhId(item.id)}
                            className={`inline-flex h-5.5 items-center rounded border px-1.5 text-[9px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                              isSelectedForEdit ? 'active' : 'disabled',
                              'cyan',
                            )}`}
                          >
                            <span>Chỉnh</span>
                          </button>

                          {item.isLocked ? (
                            <span
                              title={item.lockReason ?? 'Hố đen trung tâm mặc định đang được khóa'}
                              className={`inline-flex h-5.5 items-center gap-0.5 rounded border px-1.5 text-[9px] whitespace-nowrap ${getBhButtonStateClass(
                                'locked',
                                'amber',
                              )}`}
                            >
                              <Lock className="h-2.5 w-2.5" />
                              <span>Khóa</span>
                            </span>
                          ) : isConfirmingDel ? (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onRemoveMultiBhById(item.id);
                                  setConfirmDeleteId(null);
                                  if (selectedDetailBhId === item.id) {
                                    onSelectDetailBhId('blackhole2');
                                  }
                                }}
                                className="inline-flex h-5.5 items-center rounded border border-rose-400 bg-rose-500 px-1.5 text-[9px] font-semibold text-white whitespace-nowrap"
                              >
                                Xóa?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex h-5.5 items-center rounded border border-white/15 bg-white/8 px-1 text-[9px] text-stone-300 whitespace-nowrap"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Xóa ${item.label}`}
                              onClick={() => setConfirmDeleteId(item.id)}
                              className={`inline-flex h-5.5 items-center gap-0.5 rounded border px-1.5 text-[9px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                                'enabled',
                                'rose',
                              )}`}
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                              <span>Xóa</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface MultiBlackHoleTabProps {
  config: SimulationConfig;
  centralType: CentralBlackHoleType;
  binaryMerged: boolean;
  binaryStatus: BinaryGravityRuntimeStatus;
  customBlackHoles: CustomBlackHoleSettings[];
  cinematicBlackHoles: CinematicBlackHoleSummary[];
  multiBlackHoles: MultiBlackHoleItem[];
  drawerOpen: boolean;
  selectedDetailBhId: string;
  onToggleDrawer: () => void;
  onSelectDetailBhId: (id: string) => void;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onSelectPreset: (preset: 'blackhole2') => void;
  onFocusBody: (targetId: string) => void;
  onAddMultiBlackHole: (style: CentralBlackHoleType) => string | null;
  onRemoveMultiBlackHoleByStyle: (style: CentralBlackHoleType) => boolean;
  onClearAllMultiBlackHoles: () => void;
  onSetClickSpawnMode: (mode: ClickSpawnMode) => void;
  onResetMultiBhScope: (scope: MultiBhResetScope, selectedBhId?: string) => void;
  onResetBinary?: () => void;
}

export function MultiBlackHoleTab({
  config,
  centralType,
  binaryMerged,
  binaryStatus,
  customBlackHoles,
  cinematicBlackHoles,
  multiBlackHoles,
  drawerOpen,
  selectedDetailBhId,
  onToggleDrawer,
  onSelectDetailBhId,
  onChangeConfig,
  onSelectPreset,
  onFocusBody,
  onAddMultiBlackHole,
  onRemoveMultiBlackHoleByStyle,
  onClearAllMultiBlackHoles,
  onSetClickSpawnMode,
  onResetMultiBhScope,
  onResetBinary,
}: MultiBlackHoleTabProps) {
  const [resetScope, setResetScope] = useState<MultiBhResetScope>('interaction');
  const [confirmRemoveStyle, setConfirmRemoveStyle] = useState<CentralBlackHoleType | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const gw = config.binaryGravity;
  const activeModes: MultiBhMode[] =
    gw.multiBhModes !== undefined
      ? gw.multiBhModes
      : gw.multiBhMode && gw.multiBhMode !== 'independent'
        ? [gw.multiBhMode]
        : gw.mergerModeEnabled
          ? ['merger']
          : config.bh2.interactionEnabled
            ? [config.bh2.interactionMode === 'inspiral' ? 'inspiral' : 'orbital']
            : [];

  const nonPrimaryBh3List = cinematicBlackHoles.filter((b) => !b.isPrimary);
  const bh1ExtraCount = customBlackHoles.filter((b) => (b.style ?? 'bh1') === 'bh1').length;
  const bh2ExtraCount = customBlackHoles.filter((b) => b.style === 'bh2').length;
  const bh3ExtraCount = nonPrimaryBh3List.length;
  const totalExtraMultiBhCount = customBlackHoles.length + nonPrimaryBh3List.length;

  const updateBh2 = (patch: Partial<BlackHole2Config>, autoEnable = true) => {
    onChangeConfig((prev) => ({
      ...prev,
      ...(autoEnable && (prev.centralBlackHoleType ?? 'bh3') !== 'bh2'
        ? { binaryBlackHole: true }
        : {}),
      bh2: {
        ...prev.bh2,
        ...patch,
      },
    }));
  };

  const updateGw = (patch: Partial<BinaryGravityConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      binaryGravity: {
        ...prev.binaryGravity,
        ...patch,
      },
    }));
  };

  const applyMultiBhModes = (nextModes: MultiBhMode[]) => {
    onChangeConfig((prev) => {
      const cType = prev.centralBlackHoleType ?? 'bh3';
      const hasExtras = customBlackHoles.length + nonPrimaryBh3List.length > 0;
      const anyInteracting = nextModes.some((m) => m !== 'independent');
      const shouldEnableBh2 =
        cType !== 'bh2' &&
        (prev.binaryBlackHole || (anyInteracting && !hasExtras));
      const nextInspiral = nextModes.includes('inspiral') || nextModes.includes('merger');
      const nextMerger =
        nextModes.includes('merger') ||
        (nextModes.includes('free') &&
          !nextModes.includes('gravity') &&
          !nextModes.includes('orbital'));
      const primaryMode: MultiBhMode | undefined = nextModes.includes('merger')
        ? 'merger'
        : nextModes.includes('inspiral')
          ? 'inspiral'
          : nextModes.includes('free')
            ? 'free'
            : nextModes.includes('orbital')
              ? 'orbital'
              : nextModes.includes('gravity')
                ? 'gravity'
                : nextModes.includes('independent')
                  ? 'independent'
                  : undefined;

      return {
        ...prev,
        binaryBlackHole: shouldEnableBh2 ? true : prev.binaryBlackHole,
        binaryInspiral: nextInspiral,
        bh2: {
          ...prev.bh2,
          interactionEnabled: anyInteracting,
          interactionMode: nextInspiral ? 'inspiral' : 'barycenter',
        },
        binaryGravity: {
          ...prev.binaryGravity,
          multiBhMode: primaryMode,
          multiBhModes: nextModes,
          mergerModeEnabled: nextMerger,
        },
      };
    });
  };

  const toggleMultiBhMode = (mode: MultiBhMode) => {
    const exists = activeModes.includes(mode);
    const nextModes = exists
      ? activeModes.filter((m) => m !== mode)
      : [...activeModes, mode];
    applyMultiBhModes(nextModes);
  };

  const stepOrbitSpeed = (delta: number) => {
    const next = Math.min(3.0, Math.max(0, Number((config.bh2.orbitSpeed + delta).toFixed(2))));
    updateBh2({ orbitSpeed: next }, false);
  };

  const companionBtnState: BhButtonVisualState =
    centralType === 'bh2'
      ? 'locked'
      : config.binaryBlackHole
        ? 'active'
        : 'disabled';

  const canFollowBh2 =
    centralType === 'bh2' || (config.binaryBlackHole && !binaryMerged);

  const binaryInteractionActive =
    centralType !== 'bh2' && config.binaryBlackHole && config.bh2.interactionEnabled;

  const toggleBinaryInteraction = () => {
    onChangeConfig((prev) => {
      const currentlyOn =
        (prev.centralBlackHoleType ?? 'bh3') !== 'bh2' &&
        prev.binaryBlackHole &&
        prev.bh2.interactionEnabled;
      const nextOn = !currentlyOn;
      const prevModes: MultiBhMode[] = prev.binaryGravity.multiBhModes ?? [];
      const fallbackMode: MultiBhMode = prev.binaryGravity.mergerModeEnabled ? 'merger' : 'orbital';
      const nextModes: MultiBhMode[] = nextOn
        ? prevModes.some((m) => m !== 'independent')
          ? prevModes
          : [...prevModes, fallbackMode]
        : prevModes.filter((m) => m === 'independent');
      return {
        ...prev,
        centralBlackHoleType:
          nextOn && prev.centralBlackHoleType === 'bh2' ? 'bh3' : prev.centralBlackHoleType,
        binaryBlackHole: nextOn ? true : prev.binaryBlackHole,
        bh2: {
          ...prev.bh2,
          interactionEnabled: nextOn,
        },
        binaryGravity: {
          ...prev.binaryGravity,
          multiBhModes: nextModes,
          multiBhMode: nextModes[0],
        },
      };
    });
  };

  const toggleMergerMode = () => {
    onChangeConfig((prev) => {
      const nextMerger = !prev.binaryGravity.mergerModeEnabled;
      const prevModes: MultiBhMode[] = prev.binaryGravity.multiBhModes ?? [];
      const nextModes: MultiBhMode[] = nextMerger
        ? prevModes.includes('merger')
          ? prevModes
          : [...prevModes, 'merger']
        : (() => {
            const filtered = prevModes.filter((m) => m !== 'merger');
            return filtered.some((m) => m !== 'independent') ? filtered : [...filtered, 'orbital'];
          })();
      return {
        ...prev,
        centralBlackHoleType: prev.centralBlackHoleType === 'bh2' ? 'bh3' : prev.centralBlackHoleType,
        binaryBlackHole: true,
        binaryInspiral: nextMerger,
        bh2: {
          ...prev.bh2,
          interactionEnabled: true,
          interactionMode: nextMerger ? 'inspiral' : 'barycenter',
        },
        binaryGravity: {
          ...prev.binaryGravity,
          mergerModeEnabled: nextMerger,
          multiBhModes: nextModes,
          multiBhMode: nextModes[0],
        },
      };
    });
  };

  return (
    <div className="mt-2 flex flex-col gap-2">
      {/* Row 1: Companion Toggle, Follow, Detail Drawer Trigger & 4-Tier Reset */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={centralType === 'bh2'}
            title={
              centralType === 'bh2'
                ? 'HĐ2 đang đóng vai trò Hố đen Trung tâm'
                : 'Bật/tắt Hố đen 2 Quasar song hành'
            }
            onClick={() =>
              onChangeConfig((prev) => ({
                ...prev,
                binaryBlackHole: !prev.binaryBlackHole,
              }))
            }
            className={`inline-flex h-6.5 items-center gap-1.5 rounded border px-2.5 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
              companionBtnState,
              'cyan',
            )}`}
          >
            {centralType === 'bh2' ? <Lock className="h-3 w-3" /> : <Orbit className="h-3 w-3" />}
            <span>
              {centralType === 'bh2'
                ? 'HĐ2 là Trung tâm · Khóa'
                : config.binaryBlackHole
                  ? 'HĐ2 Song hành: Đang bật'
                  : 'Bật HĐ2 Song hành'}
            </span>
          </button>

          <button
            type="button"
            disabled={!canFollowBh2}
            onClick={() => onSelectPreset('blackhole2')}
            className={`inline-flex h-6.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
              canFollowBh2 ? 'disabled' : 'unavailable',
              'cyan',
            )}`}
          >
            <Focus className="h-3 w-3" />
            <span>Theo dõi HĐ2</span>
          </button>

          <button
            type="button"
            onClick={onToggleDrawer}
            className={`inline-flex h-6.5 items-center gap-1 rounded border px-2.5 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
              drawerOpen ? 'active' : 'enabled',
              'indigo',
            )}`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>
              {drawerOpen
                ? 'Đóng ngăn chi tiết'
                : `Mở ngăn chi tiết (${multiBlackHoles.length})`}
            </span>
          </button>
        </div>

        {/* 4-Tier Granular Reset Controls */}
        <div className="flex flex-wrap items-center gap-1">
          <select
            aria-label="Phạm vi đặt lại Đa Hố Đen"
            value={resetScope}
            onChange={(e) => setResetScope(e.target.value as MultiBhResetScope)}
            className="h-6.5 rounded border border-white/14 bg-[#0d121d] px-2 text-[10px] text-stone-200 focus:outline-none"
          >
            <option value="params" className="bg-[#0d121d]">
              Phạm vi: Thông số HĐ đang chọn
            </option>
            <option value="orbit" className="bg-[#0d121d]">
              Phạm vi: Quỹ đạo HĐ2 &amp; Đa HĐ
            </option>
            <option value="interaction" className="bg-[#0d121d]">
              Phạm vi: Trạng thái tương tác
            </option>
            <option value="system" className="bg-[#0d121d]">
              Phạm vi: Toàn hệ Đa Hố Đen
            </option>
          </select>

          <button
            type="button"
            onClick={() => onResetMultiBhScope(resetScope, selectedDetailBhId)}
            className={`inline-flex h-6.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
              'enabled',
              resetScope === 'system' ? 'rose' : 'amber',
            )}`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>

      {/* Row 2: 6-Mode Multi-Select Multi-BH Controls + Live Unboxed Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/10 bg-[#0c101a] px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[10px] text-stone-400">Chế độ (chọn nhiều):</span>
          {MULTI_BH_MODES.map((m) => {
            const isSelected = activeModes.includes(m.id);
            const accent =
              m.id === 'merger'
                ? 'rose'
                : m.id === 'inspiral'
                  ? 'amber'
                  : m.id === 'independent'
                    ? 'emerald'
                    : 'cyan';
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isSelected}
                title={m.hint}
                onClick={() => toggleMultiBhMode(m.id)}
                className={`h-6 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                  isSelected ? 'active' : 'disabled',
                  accent,
                )}`}
              >
                {m.label}
              </button>
            );
          })}
          {activeModes.length > 0 && (
            <button
              type="button"
              title="Tắt tất cả chế độ Đa Hố đen"
              onClick={() => applyMultiBhModes([])}
              className="h-6 rounded border border-white/15 bg-white/6 px-2 text-[10px] text-stone-300 transition-colors hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-100 whitespace-nowrap shrink-0"
            >
              Tắt hết
            </button>
          )}
        </div>

        {/* Unboxed Telemetry Readout */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tabular-nums text-stone-300">
          <span className="font-sans font-medium text-cyan-300">
            {PHASE_TEXT[binaryStatus.phase]}
          </span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>d={binaryStatus.separation.toFixed(1)} R₀</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>f={binaryStatus.orbitalFreqHz.toFixed(2)}Hz</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>h={binaryStatus.gwAmplitude.toFixed(2)}</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>{binaryStatus.activeBlackHoleCount ?? multiBlackHoles.length} HĐ</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span className="text-amber-200">
            Sống sót: {STYLE_LABELS[binaryStatus.remnantStyle ?? centralType]}
          </span>
          {(binaryStatus.radiatedEnergyPct ?? 0) > 0 && (
            <>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-rose-300">
                E_gw={(binaryStatus.radiatedEnergyPct ?? 0).toFixed(1)}%
              </span>
            </>
          )}
          {binaryStatus.lodSummary && (
            <>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-indigo-200">{binaryStatus.lodSummary}</span>
            </>
          )}
          {binaryStatus.activePairLabel && (
            <>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-sans text-stone-200">{binaryStatus.activePairLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* Row 3: Orbital & Physics Controls with Direct Numeric Inputs & +/- Steppers */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 xl:grid-cols-6">
        {centralType !== 'bh2' && (
          <>
            <label className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate">Khoảng cách HĐ2</span>
                <NumericInputBox
                  ariaLabel="Khoảng cách quỹ đạo HĐ2"
                  value={config.bh2.orbitDistance}
                  min={10}
                  max={120}
                  step={1}
                  suffix="R₀"
                  onCommit={(v) => updateBh2({ orbitDistance: v }, false)}
                />
              </div>
              <input
                type="range"
                min={10}
                max={120}
                step={1}
                value={config.bh2.orbitDistance}
                onChange={(e) => updateBh2({ orbitDistance: parseFloat(e.target.value) }, false)}
                className="cosmos-slider w-full"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate">Độ nghiêng quỹ đạo</span>
                <NumericInputBox
                  ariaLabel="Độ nghiêng quỹ đạo"
                  value={Math.max(0, Math.min(180, config.bh2.orbitInclination))}
                  min={0}
                  max={180}
                  step={1}
                  suffix="°"
                  onCommit={(v) => updateBh2({ orbitInclination: v }, false)}
                />
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={1}
                value={Math.max(0, Math.min(180, config.bh2.orbitInclination))}
                onChange={(e) => updateBh2({ orbitInclination: parseFloat(e.target.value) }, false)}
                className="cosmos-slider w-full"
              />
            </label>

            <div className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate">Tốc độ quay QĐ</span>
                <div className="inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Giảm tốc độ quay quỹ đạo"
                    onClick={() => stepOrbitSpeed(-0.1)}
                    className="inline-flex h-4.5 w-4.5 items-center justify-center rounded border border-white/14 bg-white/6 text-stone-200 hover:bg-white/15"
                  >
                    <Minus className="h-2.5 w-2.5" />
                  </button>
                  <NumericInputBox
                    ariaLabel="Tốc độ quay quỹ đạo"
                    value={config.bh2.orbitSpeed}
                    min={0}
                    max={3.0}
                    step={0.05}
                    suffix="x"
                    onCommit={(v) => updateBh2({ orbitSpeed: v }, false)}
                  />
                  <button
                    type="button"
                    aria-label="Tăng tốc độ quay quỹ đạo"
                    onClick={() => stepOrbitSpeed(0.1)}
                    className="inline-flex h-4.5 w-4.5 items-center justify-center rounded border border-white/14 bg-white/6 text-stone-200 hover:bg-white/15"
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={3.0}
                step={0.05}
                value={config.bh2.orbitSpeed}
                onChange={(e) => updateBh2({ orbitSpeed: parseFloat(e.target.value) }, false)}
                className="cosmos-slider w-full"
              />
            </div>

            <label className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate">Khối lượng HĐ2</span>
                <NumericInputBox
                  ariaLabel="Tỷ lệ khối lượng HĐ2"
                  value={config.bh2.massRatio}
                  min={0.25}
                  max={3.0}
                  step={0.05}
                  suffix="M"
                  onCommit={(v) => updateBh2({ massRatio: v }, false)}
                />
              </div>
              <input
                type="range"
                min={0.25}
                max={3.0}
                step={0.05}
                value={config.bh2.massRatio}
                onChange={(e) => updateBh2({ massRatio: parseFloat(e.target.value) }, false)}
                className="cosmos-slider w-full"
              />
            </label>
          </>
        )}

        <label className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate">Khối HĐ Trung tâm</span>
            <NumericInputBox
              ariaLabel="Khối lượng Hố đen trung tâm"
              value={gw.centralMassRatio}
              min={0.25}
              max={3.0}
              step={0.05}
              suffix="M"
              onCommit={(v) => updateGw({ centralMassRatio: v })}
            />
          </div>
          <input
            type="range"
            min={0.25}
            max={3.0}
            step={0.05}
            value={gw.centralMassRatio}
            onChange={(e) => updateGw({ centralMassRatio: parseFloat(e.target.value) })}
            className="cosmos-slider w-full"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1 text-[10px] text-stone-300">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate">Tốc độ xoắn ốc</span>
            <NumericInputBox
              ariaLabel="Tốc độ xoắn ốc tiến sát"
              value={gw.approachSpeed}
              min={0.1}
              max={3.0}
              step={0.05}
              suffix="x"
              onCommit={(v) => updateGw({ approachSpeed: v })}
            />
          </div>
          <input
            type="range"
            min={0.1}
            max={3.0}
            step={0.05}
            value={gw.approachSpeed}
            onChange={(e) => updateGw({ approachSpeed: parseFloat(e.target.value) })}
            className="cosmos-slider w-full"
          />
        </label>
      </div>

      {/* Row 4: Visual Toggles + Multi-BH Spawn Controls (BH1 | BH2 | BH3) */}
      <div className="flex flex-col gap-1.5 border-t border-white/8 pt-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => updateGw({ showGravitationalWaves: !gw.showGravitationalWaves })}
              className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                gw.showGravitationalWaves ? 'enabled' : 'disabled',
                'cyan',
              )}`}
            >
              <Waves className="h-2.5 w-2.5" />
              <span>Sóng hấp dẫn</span>
            </button>

            <button
              type="button"
              onClick={() => updateGw({ showSpacetimeGrid: !gw.showSpacetimeGrid })}
              className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                gw.showSpacetimeGrid ? 'enabled' : 'disabled',
                'indigo',
              )}`}
            >
              <Grid3x3 className="h-2.5 w-2.5" />
              <span>Lưới không-thời gian</span>
            </button>

            <button
              type="button"
              onClick={() => updateGw({ autoLodEnabled: !(gw.autoLodEnabled ?? true) })}
              className={`inline-flex h-6 items-center rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                (gw.autoLodEnabled ?? true) ? 'enabled' : 'disabled',
                'emerald',
              )}`}
            >
              <span>LOD tự động (3+ HĐ)</span>
            </button>
          </div>

          {totalExtraMultiBhCount > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllMultiBlackHoles();
                    setConfirmClearAll(false);
                  }}
                  className="inline-flex h-6 items-center rounded border border-rose-400 bg-rose-500 px-2 text-[10px] font-semibold text-white whitespace-nowrap shrink-0"
                >
                  Xác nhận xóa {totalExtraMultiBhCount} HĐ?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="inline-flex h-6 items-center rounded border border-white/15 bg-white/6 px-2 text-[10px] text-stone-300 whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                  'enabled',
                  'rose',
                )}`}
              >
                <Trash2 className="h-3 w-3" />
                <span>Xóa hết HĐ thêm ({totalExtraMultiBhCount})</span>
              </button>
            )
          )}
        </div>

        {/* 3-Style Spawn & 2-Step + Click Placement */}
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {(
            [
              {
                style: 'bh1' as const,
                title: 'HĐ1 Kinh điển',
                count: bh1ExtraCount,
                canAdd: customBlackHoles.length < 8,
                spawnMode: 'blackhole' as const,
                accent: 'amber' as const,
                textCls: 'text-amber-200',
              },
              {
                style: 'bh2' as const,
                title: 'HĐ2 Quasar',
                count: bh2ExtraCount,
                canAdd: customBlackHoles.length < 8,
                spawnMode: 'blackhole2' as const,
                accent: 'cyan' as const,
                textCls: 'text-cyan-200',
              },
              {
                style: 'bh3' as const,
                title: 'HĐ3 Siêu thực',
                count: bh3ExtraCount,
                canAdd: bh3ExtraCount < 7,
                spawnMode: 'blackhole3' as const,
                accent: 'indigo' as const,
                textCls: 'text-indigo-200',
              },
            ]
          ).map((item) => {
            const isSpawnActive = config.clickSpawnMode === item.spawnMode;
            const isConfirming = confirmRemoveStyle === item.style;
            return (
              <div
                key={item.style}
                className="flex flex-wrap items-center justify-between gap-1 rounded border border-white/10 bg-[#0d111b] px-2 py-1"
              >
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] font-medium ${item.textCls}`}>
                    {item.title}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-stone-300">
                    +{item.count}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!item.canAdd}
                    onClick={() => {
                      const newId = onAddMultiBlackHole(item.style);
                      if (newId) {
                        onSelectDetailBhId(newId);
                      }
                    }}
                    className={`h-6 rounded border px-2 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                      item.canAdd ? 'enabled' : 'unavailable',
                      'emerald',
                    )}`}
                  >
                    + Thêm
                  </button>

                  {isConfirming && item.count > 0 ? (
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveMultiBlackHoleByStyle(item.style);
                          setConfirmRemoveStyle(null);
                        }}
                        className="h-6 rounded border border-rose-400 bg-rose-500 px-1.5 text-[10px] font-semibold text-white whitespace-nowrap"
                      >
                        Xóa?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveStyle(null)}
                        className="h-6 rounded border border-white/15 bg-white/8 px-1.5 text-[10px] text-stone-300 whitespace-nowrap"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={item.count === 0}
                      onClick={() => setConfirmRemoveStyle(item.style)}
                      className={`h-6 rounded border px-2 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                        item.count > 0 ? 'enabled' : 'unavailable',
                        'rose',
                      )}`}
                    >
                      - Bớt
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onSetClickSpawnMode(isSpawnActive ? 'off' : item.spawnMode)
                    }
                    className={`h-6 rounded border px-1.5 text-[10px] transition-colors whitespace-nowrap ${getBhButtonStateClass(
                      isSpawnActive ? 'active' : 'disabled',
                      item.accent,
                    )}`}
                  >
                    {isSpawnActive ? 'Đang ngắm...' : '+ Click'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick focus / edit strip for spawned extras */}
        {(customBlackHoles.length > 0 || nonPrimaryBh3List.length > 0) && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {customBlackHoles.map((bh) => {
              const isSel = selectedDetailBhId === bh.id && drawerOpen;
              return (
                <button
                  key={bh.id}
                  type="button"
                  onClick={() => {
                    onSelectDetailBhId(bh.id);
                    onFocusBody(bh.id);
                  }}
                  className={`inline-flex h-5.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                    isSel ? 'active' : 'disabled',
                    bh.style === 'bh2' ? 'cyan' : 'amber',
                  )}`}
                >
                  <Eye className="h-2.5 w-2.5" />
                  <span>{STYLE_LABELS[bh.style ?? 'bh1']}: {bh.label}</span>
                </button>
              );
            })}
            {nonPrimaryBh3List.map((bh3) => {
              const isSel = selectedDetailBhId === bh3.id && drawerOpen;
              return (
                <button
                  key={bh3.id}
                  type="button"
                  onClick={() => {
                    onSelectDetailBhId(bh3.id);
                    if (bh3.config.visible) {
                      onFocusBody(bh3.id);
                    }
                  }}
                  className={`inline-flex h-5.5 items-center gap-1 rounded border px-2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${getBhButtonStateClass(
                    isSel ? 'active' : 'disabled',
                    'indigo',
                  )}`}
                >
                  <Eye className="h-2.5 w-2.5" />
                  <span>{bh3.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Row 5: Integrated Gravitational Waves, Merger & Disk Spin Controls */}
      <div className="flex flex-col gap-1.5 border-t border-white/8 pt-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-cyan-200">
              <Waves className="h-3 w-3" />
              <span>Sóng hấp dẫn:</span>
            </span>

            <button
              type="button"
              onClick={toggleBinaryInteraction}
              className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                binaryInteractionActive
                  ? 'border-cyan-400 bg-cyan-400 text-stone-950 font-semibold'
                  : 'border-cyan-400/45 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/28'
              }`}
            >
              <Orbit className="h-2.5 w-2.5" />
              <span>{binaryInteractionActive ? 'Đang hút nhau (HĐ Chính + HĐ2)' : 'Bật Hai Hố đen hút nhau'}</span>
            </button>

            <button
              type="button"
              onClick={toggleMergerMode}
              className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                gw.mergerModeEnabled
                  ? 'border-violet-400 bg-violet-500 text-white'
                  : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/14'
              }`}
            >
              <Zap className="h-2.5 w-2.5" />
              <span>Hợp nhất xoắn ốc: {gw.mergerModeEnabled ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>

          {onResetBinary && (
            <button
              type="button"
              onClick={() => {
                updateGw({ ...DEFAULT_BINARY_GRAVITY_CONFIG, mergerModeEnabled: false });
                onResetBinary();
              }}
              className="inline-flex h-6 items-center gap-1 rounded border border-white/14 bg-white/6 px-2 text-[10px] text-stone-200 transition-colors hover:bg-white/14 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Đặt lại quỹ đạo đôi</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
          <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
            <span className="shrink-0">Cường độ sóng</span>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={gw.waveIntensity}
              onChange={(e) => updateGw({ waveIntensity: parseFloat(e.target.value) })}
              className="cosmos-slider min-w-0 flex-1"
            />
            <span className="w-9 text-right font-mono tabular-nums text-indigo-300">
              {gw.waveIntensity.toFixed(2)}x
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
            <span className="shrink-0">Độ võng lưới</span>
            <input
              type="range"
              min={0.3}
              max={2.2}
              step={0.05}
              value={gw.spacetimeGridScale}
              onChange={(e) => updateGw({ spacetimeGridScale: parseFloat(e.target.value) })}
              className="cosmos-slider min-w-0 flex-1"
            />
            <span className="w-9 text-right font-mono tabular-nums text-indigo-300">
              {gw.spacetimeGridScale.toFixed(2)}x
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
            <span className="shrink-0">Quay đĩa Chính</span>
            <input
              type="range"
              min={0.1}
              max={6.0}
              step={0.1}
              value={config.diskRotationSpeed}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChangeConfig((prev) => ({
                  ...prev,
                  diskRotationSpeed: v,
                  bh3: { ...prev.bh3, diskRotationSpeed: v },
                }));
              }}
              className="cosmos-slider min-w-0 flex-1"
            />
            <span className="w-9 text-right font-mono tabular-nums text-amber-300">
              {config.diskRotationSpeed.toFixed(1)}x
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 text-[10px] text-stone-300">
            <span className="shrink-0">Quay đĩa HĐ2</span>
            <input
              type="range"
              min={0.1}
              max={6.0}
              step={0.1}
              value={config.bh2.diskRotationSpeed}
              onChange={(e) => updateBh2({ diskRotationSpeed: parseFloat(e.target.value) }, false)}
              className="cosmos-slider min-w-0 flex-1"
            />
            <span className="w-9 text-right font-mono tabular-nums text-cyan-300">
              {config.bh2.diskRotationSpeed.toFixed(1)}x
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
