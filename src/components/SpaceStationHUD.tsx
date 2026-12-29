import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  Hexagon,
  Layers,
  Magnet,
  Minus,
  Orbit,
  Palette,
  Plus,
  Plane,
  Radar,
  RotateCcw,
  Shield,
  Sliders,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ACCENT_SWATCHES, ARMOR_FINISHES } from '../blackhole/shipDesignCatalog';
import {
  DEFAULT_STATION_PARTS,
  STATION_ARCHITECTURES,
  STATION_CAMERA_PRESETS,
  STATION_DRONE_SKINS,
  STATION_ENGINE_BURN_STYLES,
  STATION_ENGINE_SKINS,
  STATION_FLIGHT_SPEEDS,
  STATION_HANGAR_META,
  STATION_HULL_STYLES,
  STATION_MAX_LEVEL,
  STATION_NAV_MODES,
  STATION_PORTAL_STYLES,
  STATION_POWER_META,
  STATION_SHIELD_STYLES,
  STATION_SPIRE_STYLES,
  STATION_TURRET_META,
  STATION_UPGRADE_META,
  STATION_WING_STYLES,
  STATION_ZONE_META,
  createDefaultStationConfig,
  type JumpTargetOption,
  type PersonalStationConfig,
  type StationCameraPreset,
  type StationCommand,
  type StationCraftOrder,
  type StationFireMode,
  type StationHangarCraftType,
  type StationPartStyleId,
  type StationPartsConfig,
  type StationPlayerRelation,
  type StationRepairPriority,
  type StationShieldFormation,
  type StationTargetPriority,
  type StationTelemetry,
  type StationTurretType,
  type StationUpgradeBranchId,
} from '../spacestation/stationTypes';

type DrawerTab = 'overview' | 'defense' | 'power' | 'hangar' | 'upgrades' | 'appearance';

interface SpaceStationHUDProps {
  config: PersonalStationConfig;
  telemetry: StationTelemetry;
  onChangeConfig: (next: PersonalStationConfig) => void;
  onCommand: (cmd: StationCommand) => void;
  onSwitchVessel: (target: 'cruiser' | 'fortress' | 'exit') => void;
  showOrbitPath?: boolean;
  onToggleOrbitPath?: () => void;
  jumpPickActive?: boolean;
  onStartJumpPointPick?: () => void;
  onGetJumpTargets?: () => JumpTargetOption[];
  lockedTargetLabel?: string | null;
  onLockNearestTarget?: () => void;
  onClearTargetLock?: () => void;
  onSelectMagTarget?: (id: string) => void;
  followingLabel?: string | null;
  onObserveEntity?: (targetId: string) => void;
  onStopObserve?: () => void;
  onDrawerOpenChange?: (open: boolean) => void;
}

const TARGET_PRIORITIES: ReadonlyArray<{ id: StationTargetPriority; label: string }> = [
  { id: 'threat', label: 'Mối đe dọa cao' },
  { id: 'nearest', label: 'Gần nhất' },
  { id: 'capital', label: 'Tàu lớn nhất' },
  { id: 'missiles', label: 'Tên lửa & Đạn' },
  { id: 'weakest', label: 'Yếu nhất' },
];

const FIRE_MODES: ReadonlyArray<{ id: StationFireMode; label: string }> = [
  { id: 'auto', label: 'Tự động' },
  { id: 'hybrid', label: 'Kết hợp' },
  { id: 'manual', label: 'Thủ công' },
];

const SHIELD_FORMATIONS: ReadonlyArray<{ id: StationShieldFormation; label: string }> = [
  { id: 'circular', label: 'Vòng tròn' },
  { id: 'scan_perimeter', label: 'Vùng quét' },
  { id: 'multilayer', label: 'Đa tầng' },
];

const REPAIR_PRIORITIES: ReadonlyArray<{ id: StationRepairPriority; label: string }> = [
  { id: 'core', label: 'Lõi' },
  { id: 'control', label: 'Chỉ huy' },
  { id: 'turrets', label: 'Tháp pháo' },
  { id: 'shields', label: 'Lá chắn' },
];

const CRAFT_ORDERS: ReadonlyArray<{ id: StationCraftOrder; label: string }> = [
  { id: 'patrol', label: 'Tuần tra' },
  { id: 'attack', label: 'Tấn công' },
  { id: 'defend', label: 'Bảo vệ' },
  { id: 'recall', label: 'Thu hồi' },
];

function pct(cur: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
}

function toneText(tone: 'ok' | 'warn' | 'crit' | 'off'): string {
  if (tone === 'crit') return 'text-rose-400';
  if (tone === 'warn') return 'text-amber-300';
  if (tone === 'off') return 'text-slate-500';
  return 'text-emerald-300';
}

function toneBar(tone: 'ok' | 'warn' | 'crit' | 'off'): string {
  if (tone === 'crit') return 'bg-rose-500';
  if (tone === 'warn') return 'bg-amber-400';
  if (tone === 'off') return 'bg-slate-600';
  return 'bg-sky-400';
}

function threatColor(level: StationTelemetry['threatLevel']): string {
  if (level === 'critical') return 'text-rose-400';
  if (level === 'combat') return 'text-amber-300';
  if (level === 'caution') return 'text-sky-300';
  return 'text-emerald-300';
}

const SpaceStationHUDImpl: React.FC<SpaceStationHUDProps> = ({
  config,
  telemetry,
  onChangeConfig,
  onCommand,
  onSwitchVessel,
  showOrbitPath = false,
  onToggleOrbitPath,
  jumpPickActive = false,
  onStartJumpPointPick,
  onGetJumpTargets,
  lockedTargetLabel = null,
  onLockNearestTarget,
  onClearTargetLock,
  onSelectMagTarget,
  followingLabel = null,
  onObserveEntity,
  onStopObserve,
  onDrawerOpenChange,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    onDrawerOpenChange?.(drawerOpen);
    return () => onDrawerOpenChange?.(false);
  }, [drawerOpen, onDrawerOpenChange]);
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [jumpTargetListOpen, setJumpTargetListOpen] = useState(false);
  const [jumpTargets, setJumpTargets] = useState<JumpTargetOption[]>([]);
  const [lockMenuOpen, setLockMenuOpen] = useState(false);
  const [lockTargets, setLockTargets] = useState<JumpTargetOption[]>([]);
  const [dispatchTargets, setDispatchTargets] = useState<JumpTargetOption[]>([]);
  const [selectedTargetByUnit, setSelectedTargetByUnit] = useState<Record<string, string>>({});

  const refreshDispatchTargets = () => {
    const raw = onGetJumpTargets?.() ?? [];
    setDispatchTargets(
      raw.filter((t) => t.entityType === 'planet' || t.entityType === 'fleet' || t.entityType === 'star'),
    );
  };

  const dispatchUnitFromSelection = (unitKind: 'fleet' | 'patrol', index: number) => {
    const key = `${unitKind}:${index}`;
    const list =
      dispatchTargets.length > 0
        ? dispatchTargets
        : (onGetJumpTargets?.() ?? []).filter(
            (t) => t.entityType === 'planet' || t.entityType === 'fleet' || t.entityType === 'star',
          );
    if (list.length === 0) return;
    const chosenId = selectedTargetByUnit[key] || list[0].id;
    const chosen = list.find((t) => t.id === chosenId) ?? list[0];
    const isFleet = chosen.entityType === 'fleet';
    const rawId = isFleet && chosen.id.startsWith('fleet:') ? chosen.id.slice(6) : chosen.id;
    onCommand({
      type: 'dispatch_unit',
      unitKind,
      index,
      targetKind: isFleet ? 'fleet' : 'planet',
      targetId: rawId,
      targetLabel: chosen.label,
    });
  };

  const shieldPct = Math.min(
    pct(telemetry.shieldHp, telemetry.shieldMaxHp),
    telemetry.shieldCellIntegrity ?? 100,
  );
  const hullPct = Math.round((telemetry.hullHp / Math.max(1, telemetry.hullMaxHp)) * 300);
  const corePct = Math.round((telemetry.coreHp / Math.max(1, telemetry.coreMaxHp)) * 300);
  const capPct = pct(telemetry.capacitorMwh, telemetry.capacitorMaxMwh);
  const matPct = pct(telemetry.repairMaterial, telemetry.repairMaterialMax);

  const patchConfig = (partial: Partial<PersonalStationConfig>) => {
    onChangeConfig({ ...config, ...partial });
  };

  const setUpgrade = (branch: StationUpgradeBranchId, nextLv: number) => {
    const clamped = Math.max(1, Math.min(STATION_MAX_LEVEL, nextLv));
    if (clamped === config.upgrades[branch]) return;
    onChangeConfig({
      ...config,
      upgrades: { ...config.upgrades, [branch]: clamped },
    });
  };

  const setAllUpgrades = (lv: number) => {
    const upgrades = { ...config.upgrades };
    for (const m of STATION_UPGRADE_META) upgrades[m.id] = lv;
    onChangeConfig({ ...config, upgrades });
  };

  const toggleTurret = (type: StationTurretType) => {
    onChangeConfig({
      ...config,
      toggles: {
        ...config.toggles,
        turrets: { ...config.toggles.turrets, [type]: !config.toggles.turrets[type] },
      },
    });
  };

  const setHangarGroup = (
    type: StationHangarCraftType,
    patch: Partial<{ desiredCount: number; order: StationCraftOrder }>,
  ) => {
    const max = telemetry.hangarMaxByType[type] ?? 1;
    const cur = config.hangarGroups[type];
    onChangeConfig({
      ...config,
      hangarGroups: {
        ...config.hangarGroups,
        [type]: {
          ...cur,
          ...patch,
          desiredCount: Math.max(
            0,
            Math.min(max, patch.desiredCount !== undefined ? patch.desiredCount : cur.desiredCount),
          ),
        },
      },
    });
  };

  const handleLaunchAllHangar = () => {
    const hangarGroups = { ...config.hangarGroups };
    for (const m of STATION_HANGAR_META) {
      hangarGroups[m.id] = {
        desiredCount: telemetry.hangarMaxByType[m.id] ?? 1,
        order: 'patrol',
      };
    }
    onChangeConfig({
      ...config,
      toggles: { ...config.toggles, hangar: true },
      hangarGroups,
    });
    onCommand({ type: 'launch_all_hangar' });
  };

  const handleRecallAllHangar = () => {
    const hangarGroups = { ...config.hangarGroups };
    for (const m of STATION_HANGAR_META) {
      hangarGroups[m.id] = { ...hangarGroups[m.id], order: 'recall' };
    }
    onChangeConfig({ ...config, hangarGroups });
    onCommand({ type: 'recall_all_hangar' });
  };

  const totalUpgradeLevels = useMemo(
    () => STATION_UPGRADE_META.reduce((sum, m) => sum + (config.upgrades[m.id] ?? 1), 0),
    [config.upgrades],
  );

  const tabs: ReadonlyArray<{ id: DrawerTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Tổng quan', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'defense', label: 'Phòng thủ', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'power', label: 'Năng lượng', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'hangar', label: 'Hạm đội', icon: <Plane className="w-3.5 h-3.5" /> },
    { id: 'upgrades', label: 'Nâng cấp', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'appearance', label: 'Ngoại hình', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none text-slate-100 font-sans">
      {/* Top-Left Compact Status Strip */}
      <div className="pointer-events-auto absolute top-4 left-4 flex flex-col gap-1 bg-[#090c12]/90 border border-white/12 rounded-lg px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            {telemetry.name}
          </span>
          <span className="text-slate-600">·</span>
          <span className={`text-xs font-medium ${threatColor(telemetry.threatLevel)}`}>
            {telemetry.threatLabel}
          </span>
          {telemetry.lowPowerBrownout && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-xs font-medium text-rose-400">Thiếu điện</span>
            </>
          )}
          {telemetry.outerShieldWeak && !telemetry.lowPowerBrownout && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-xs font-medium text-amber-300">Khiên yếu</span>
            </>
          )}
          {telemetry.diskErosionActive && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-xs font-medium text-amber-300">Đĩa hố đen bào mòn</span>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
          <span>{telemetry.speed.toFixed(1)} u/s</span>
          <span className="text-slate-600">·</span>
          <span>Cách hố đen {telemetry.distanceToBh.toFixed(0)} u</span>
          <span className="text-slate-600">·</span>
          <span>Tế bào khiên {Math.round(telemetry.shieldCellIntegrity * 100)}%</span>
          <span className="text-slate-600">·</span>
          <span>Diệt {telemetry.kills}</span>
          <span className="text-slate-600">·</span>
          <span>Đánh chặn {telemetry.intercepts}</span>
        </div>
      </div>

      {/* Top-Right Quick Orbit Toggle & Drawer Toggle */}
      <div className="pointer-events-auto absolute top-4 right-4 flex items-center gap-2">
        {onToggleOrbitPath && (
          <button
            type="button"
            title="Bật/tắt đường quỹ đạo bay của các hành tinh"
            onClick={onToggleOrbitPath}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              showOrbitPath
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                : 'border-white/15 bg-[#090c12]/92 text-slate-300 hover:border-amber-400/50 hover:text-white'
            }`}
          >
            <Orbit className="w-3.5 h-3.5" />
            <span>Quỹ đạo: {showOrbitPath ? 'Bật' : 'Tắt'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#090c12]/92 px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-sky-400/60 hover:text-white transition-colors"
        >
          {drawerOpen ? <X className="w-3.5 h-3.5" /> : <Sliders className="w-3.5 h-3.5 text-sky-400" />}
          <span>{drawerOpen ? 'Đóng bảng lệnh' : 'Quản lý Trạm'}</span>
          {!drawerOpen && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
        </button>
      </div>

      {/* Destroyed Banner — Manual Rebuild Required */}
      {telemetry.destroyed && !telemetry.rebuilding && (
        <div className="pointer-events-auto absolute top-20 left-1/2 -translate-x-1/2 w-80 bg-[#090c12]/95 border border-rose-500/60 rounded-lg px-4 py-3 text-center">
          <div className="text-xs font-semibold text-rose-300">
            Trạm không gian đã bị phá hủy hoàn toàn
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Trạm sẽ không tự hồi sinh. Nhấn nút bên dưới để tái tạo lại.
          </p>
          <button
            type="button"
            onClick={() => onCommand({ type: 'rebuild_station' })}
            className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-md border border-sky-400/70 bg-sky-500/20 px-4 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/35 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Tái tạo trạm</span>
          </button>
        </div>
      )}

      {/* Manual Rebuild Progress Banner */}
      {telemetry.rebuilding && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-80 bg-[#090c12]/95 border border-sky-400/55 rounded-lg px-4 py-3 text-center">
          <div className="text-xs font-semibold text-sky-200">
            Đang tái tạo Trạm Không Gian...
          </div>
          <div className="mt-2 h-1.5 w-full rounded bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-150"
              style={{ width: `${Math.round(telemetry.rebuildProgress * 100)}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-400">
            {Math.round(telemetry.rebuildProgress * 100)}%
          </div>
        </div>
      )}

      {/* Hexagonal Rift Space Jump Progress Banner */}
      {!telemetry.rebuilding && telemetry.jumpPhase !== 'idle' && (
        <div className="pointer-events-auto absolute top-20 left-1/2 -translate-x-1/2 w-80 bg-[#090c12]/95 border border-violet-400/55 rounded-lg px-4 py-2.5 text-center">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
              <Hexagon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="truncate">{telemetry.jumpLabel || 'Đang mở vết nứt không gian'}</span>
            </div>
            {telemetry.jumpPhase === 'opening' && (
              <button
                type="button"
                onClick={() => onCommand({ type: 'cancel_jump_portal' })}
                className="rounded border border-rose-400/45 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-500/30 shrink-0"
              >
                Hủy
              </button>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full rounded bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-violet-400 to-cyan-300 transition-all duration-150"
              style={{ width: `${Math.round(Math.min(1, Math.max(0, telemetry.jumpProgress)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Subtle Bottom Command Dock */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[96vw]">
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/12 bg-[#090c12]/92 px-3.5 py-2">
          {/* Unified Vessel Switcher */}
          <div className="flex items-center rounded-md border border-white/10 bg-black/40 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onSwitchVessel('cruiser')}
              className="rounded px-2 py-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              Mẫu 1
            </button>
            <button
              type="button"
              onClick={() => onSwitchVessel('fortress')}
              className="rounded px-2 py-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              Mẫu 2
            </button>
            <button
              type="button"
              className="rounded px-2.5 py-1 bg-sky-500/25 text-sky-200 font-medium"
            >
              Trạm
            </button>
            <button
              type="button"
              onClick={() => onSwitchVessel('exit')}
              className="rounded px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              Thoát
            </button>
          </div>

          <div className="h-5 w-px bg-white/10 hidden sm:block" />

          {/* Unboxed Compact Vitals */}
          <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums">
            <span className="text-sky-300">Khiên {shieldPct}%</span>
            <span className="text-slate-600">·</span>
            <span className={hullPct <= 100 ? 'text-rose-400' : hullPct <= 200 ? 'text-amber-300' : 'text-slate-200'}>Giáp {hullPct}%</span>
            <span className="text-slate-600">·</span>
            <span className={corePct <= 100 ? 'text-rose-400' : corePct <= 200 ? 'text-amber-300' : 'text-amber-200'}>Lõi {corePct}%</span>
            <span className="text-slate-600 hidden md:inline">·</span>
            <span className="text-cyan-300 hidden md:inline">
              Drone {telemetry.shieldDronesAlive}/{telemetry.shieldDronesMax}
              {telemetry.shieldDronesRebuilding > 0 ? ` · Hồi ${telemetry.shieldDronesRebuilding}` : ''}
            </span>
            <span className="text-slate-600 hidden lg:inline">·</span>
            <span className="text-slate-300 hidden lg:inline">
              {telemetry.powerDemandMw}/{telemetry.powerOutputMw} MW
            </span>
          </div>

          <div className="h-5 w-px bg-white/10 hidden sm:block" />

          {/* Fire Mode & Quick Salvo */}
          <div className="flex items-center gap-1 text-[11px]">
            {FIRE_MODES.map((fm) => (
              <button
                key={fm.id}
                type="button"
                onClick={() => patchConfig({ fireMode: fm.id })}
                className={`rounded px-2 py-1 transition-colors ${
                  config.fireMode === fm.id
                    ? 'bg-sky-500/25 text-sky-200 font-medium'
                    : 'text-slate-400 hover:bg-white/10 hover:text-slate-100'
                }`}
              >
                {fm.label}
              </button>
            ))}
            {config.fireMode !== 'auto' && (
              <button
                type="button"
                onClick={() => onCommand({ type: 'manual_fire_burst' })}
                className="ml-1 flex items-center gap-1 rounded bg-rose-500/25 border border-rose-400/40 px-2.5 py-1 text-rose-200 font-medium hover:bg-rose-500/35"
              >
                <Crosshair className="w-3 h-3" />
                <span>Khai hỏa</span>
              </button>
            )}
            <button
              type="button"
              disabled={telemetry.rebuilding || (telemetry.jumpPhase !== 'idle' && telemetry.jumpPhase !== 'opening')}
              onClick={() =>
                telemetry.jumpPhase === 'opening'
                  ? onCommand({ type: 'cancel_jump_portal' })
                  : onCommand({ type: 'open_jump_portal', destination: 'forward' })
              }
              title="Mở vết nứt lục giác phía trước và nhảy không gian (Phím J)"
              className={`ml-1 flex items-center gap-1 rounded border px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                telemetry.jumpPhase === 'opening'
                  ? 'border-rose-400/55 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                  : telemetry.jumpPhase !== 'idle'
                    ? 'border-violet-400/40 bg-violet-500/15 text-violet-200/80 cursor-default'
                    : 'border-violet-400/55 bg-violet-500/20 text-violet-100 hover:bg-violet-500/35'
              }`}
            >
              <Hexagon className="w-3 h-3" />
              <span>
                {telemetry.jumpPhase === 'opening'
                  ? 'Hủy cổng'
                  : telemetry.jumpPhase !== 'idle'
                    ? 'Đang nhảy...'
                    : 'Mở cổng (J)'}
              </span>
            </button>
            <button
              type="button"
              disabled={
                telemetry.rebuilding ||
                telemetry.magCannonPhase !== 'idle' ||
                telemetry.magCannonCooldown > 0
              }
              onClick={() => onCommand({ type: 'fire_magnetic_sphere' })}
              title="Khai hỏa pháo từ trường tích năng lượng hình cầu (Phím B)"
              className="ml-1 flex items-center gap-1 rounded border border-fuchsia-400/55 bg-fuchsia-500/20 px-2.5 py-1 font-medium text-fuchsia-100 transition-colors hover:bg-fuchsia-500/35 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Magnet className="w-3 h-3" />
              <span className="font-mono tabular-nums">
                {telemetry.magCannonPhase === 'charging'
                  ? 'Đang tích...'
                  : telemetry.magCannonPhase === 'firing'
                    ? 'Khai hỏa!'
                    : telemetry.magCannonPhase === 'detonating'
                      ? 'Phát nổ'
                      : telemetry.magCannonCooldown > 0
                        ? `Từ trường (${telemetry.magCannonCooldown.toFixed(1)}s)`
                        : 'Từ trường (B)'}
              </span>
            </button>
            <button
              type="button"
              disabled={
                (config.portalStyle ?? 'default') !== 'portal_5beam' &&
                (telemetry.rebuilding ||
                  !lockedTargetLabel ||
                  telemetry.vortexPhase !== 'idle' ||
                  telemetry.vortexCooldown > 0)
              }
              onClick={() => {
                if ((config.portalStyle ?? 'default') === 'portal_5beam') {
                  patchConfig({ portalStyle: 'default' });
                  return;
                }
                onCommand({ type: 'fire_five_beam_vortex' });
              }}
              title={
                (config.portalStyle ?? 'default') === 'portal_5beam'
                  ? 'Đang chọn Cổng 5 Tia để di chuyển — bấm để chuyển về Cổng mặc định rồi bắn Xé Không Gian'
                  : !lockedTargetLabel
                    ? 'Hãy khóa thủ công một mục tiêu bằng nút Khóa (L) hoặc danh sách mũi tên bên cạnh'
                    : '5 khẩu cầu laze bắn tụ hội xé không gian hút tàu địch & rút máu hành tinh'
              }
              className={`ml-1 flex items-center gap-1 rounded border px-2.5 py-1 font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                (config.portalStyle ?? 'default') === 'portal_5beam'
                  ? 'border-amber-400/55 bg-amber-950/50 text-amber-100 hover:bg-amber-800/45'
                  : 'border-violet-400/55 bg-violet-950/50 text-violet-100 hover:bg-violet-800/45'
              }`}
            >
              <Orbit className={`w-3 h-3 ${(config.portalStyle ?? 'default') === 'portal_5beam' ? 'text-amber-300' : 'text-violet-300'}`} />
              <span className="font-mono tabular-nums">
                {(config.portalStyle ?? 'default') === 'portal_5beam'
                  ? 'Đổi cổng để Xé'
                  : telemetry.vortexPhase === 'opening'
                    ? 'Đang xé...'
                    : telemetry.vortexPhase === 'pulling'
                      ? 'Đang hút...'
                      : telemetry.vortexPhase === 'closing'
                        ? 'Khép lại'
                        : telemetry.vortexCooldown > 0
                          ? `Xé KG (${telemetry.vortexCooldown.toFixed(1)}s)`
                          : !lockedTargetLabel
                            ? 'Chưa khóa MT'
                            : 'Xé Không Gian'}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                patchConfig({
                  toggles: { ...config.toggles, magAutoFire: !config.toggles.magAutoFire },
                })
              }
              title="Bật/tắt tự khóa mục tiêu và tự bắn của Pháo từ trường trạm không gian"
              className={`ml-1 flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                config.toggles.magAutoFire
                  ? 'border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-100 hover:bg-fuchsia-500/30'
                  : 'border-white/15 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              <span>Tự khóa: {config.toggles.magAutoFire ? 'Bật' : 'Tắt'}</span>
            </button>
            <div className="relative ml-1 flex items-center gap-1 rounded border border-fuchsia-400/35 bg-fuchsia-500/12 px-2 py-1 text-fuchsia-100 whitespace-nowrap">
              <button
                type="button"
                onClick={onLockNearestTarget}
                title="Chuyển khóa mục tiêu (hành tinh / hạm đội) theo khoảng cách (Phím L)"
                className="flex items-center gap-1 hover:text-white"
              >
                <Crosshair className="w-3 h-3 text-fuchsia-300" />
                <span className="max-w-[110px] truncate">
                  {lockedTargetLabel ?? 'Khóa (L)'}
                </span>
              </button>
              {onGetJumpTargets && onSelectMagTarget && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !lockMenuOpen;
                    if (next) {
                      const all = onGetJumpTargets();
                      setLockTargets(all);
                    }
                    setLockMenuOpen(next);
                  }}
                  title="Chọn khóa mục tiêu (hành tinh, sao, hố đen hoặc hạm đội)"
                  className="text-fuchsia-300 hover:text-white"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              )}
              {lockedTargetLabel && onClearTargetLock && (
                <button
                  type="button"
                  onClick={onClearTargetLock}
                  title="Bỏ khóa mục tiêu trạm"
                  className="text-fuchsia-300 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              {lockMenuOpen && onSelectMagTarget && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onWheel={(e) => e.stopPropagation()}
                  className="cosmos-scroll absolute bottom-full left-1/2 z-[120] mb-2 w-72 -translate-x-1/2 max-w-[calc(100vw-24px)] max-h-[min(60vh,420px)] overflow-y-auto rounded-lg border border-fuchsia-400/45 bg-[#090c12] px-1.5 pb-1.5 shadow-2xl"
                >
                  <div className="sticky top-0 z-10 mb-1 flex items-center justify-between border-b border-white/10 bg-[#090c12] px-1.5 pb-1 pt-1.5 text-[10px] font-semibold text-fuchsia-200">
                    <span>Chọn mục tiêu khóa trạm ({lockTargets.length})</span>
                    <button
                      type="button"
                      onClick={() => setLockMenuOpen(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  {lockTargets.length === 0 ? (
                    <div className="px-2 py-2 text-[10px] text-slate-400">
                      Chưa có mục tiêu khả dụng.
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {lockTargets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            onSelectMagTarget(t.id);
                            setLockMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-[11px] text-slate-100 hover:bg-fuchsia-500/25"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold ${
                                t.entityType === 'fleet'
                                  ? 'bg-rose-500/25 text-rose-200'
                                  : t.entityType === 'blackhole'
                                    ? 'bg-purple-500/25 text-purple-200'
                                    : t.entityType === 'star'
                                      ? 'bg-amber-500/25 text-amber-200'
                                      : 'bg-sky-500/25 text-sky-200'
                              }`}
                            >
                              {t.entityType === 'fleet'
                                ? 'HĐ'
                                : t.entityType === 'blackhole'
                                  ? 'HĐen'
                                  : t.entityType === 'star'
                                    ? 'Sao'
                                    : t.entityType === 'player'
                                      ? 'Tàu'
                                      : 'HT'}
                            </span>
                            <span className="truncate">{t.label}</span>
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] tabular-nums text-slate-400">
                            {t.distance}u
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            {followingLabel && onStopObserve && (
              <div className="ml-1 flex items-center gap-1.5 rounded border border-cyan-400/50 bg-[#0c121e] px-2 py-1 text-[10px] text-cyan-100 whitespace-nowrap">
                <Eye className="w-3 h-3 text-cyan-300 shrink-0" />
                <span className="max-w-[130px] truncate">{followingLabel}</span>
                <button
                  type="button"
                  onClick={onStopObserve}
                  className="rounded border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-100 hover:bg-cyan-500/35"
                >
                  Dừng quan sát
                </button>
              </div>
            )}
            <div
              title="Quan hệ với tàu người chơi: Đồng minh, Liên kết năng lượng (nạp khiên/hồi giáp trong tầm 145u), Trung lập, Kẻ địch (bắn trả trực tiếp)"
              className="ml-1 flex items-center gap-0.5 rounded border border-white/12 bg-white/5 p-0.5 whitespace-nowrap"
            >
              {(
                [
                  { id: 'ally', label: 'Đ.minh', active: 'bg-emerald-500/35 text-emerald-100 border-emerald-400/55' },
                  {
                    id: 'linked',
                    label: telemetry.playerLinkedActive ? 'Đang LK' : 'L.kết',
                    active: telemetry.playerLinkedActive
                      ? 'bg-cyan-500/40 text-cyan-50 border-emerald-300/70'
                      : 'bg-cyan-500/30 text-cyan-100 border-cyan-400/55',
                  },
                  { id: 'neutral', label: 'T.lập', active: 'bg-amber-500/30 text-amber-100 border-amber-400/55' },
                  { id: 'enemy', label: 'Địch', active: 'bg-rose-500/35 text-rose-100 border-rose-400/55' },
                ] as ReadonlyArray<{ id: StationPlayerRelation; label: string; active: string }>
              ).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onCommand({ type: 'set_player_relation', relation: rel.id })}
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                    (config.playerRelation ?? 'ally') === rel.id
                      ? rel.active
                      : 'border-transparent text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {rel.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Camera Presets + Minimal Control Hint */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
          <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#090c12]/88 px-1.5 py-0.5">
            {STATION_CAMERA_PRESETS.map((cp) => (
              <button
                key={cp.id}
                type="button"
                onClick={() => onCommand({ type: 'set_camera', preset: cp.id as StationCameraPreset })}
                className={`rounded px-1.5 py-0.5 transition-colors ${
                  telemetry.cameraPreset === cp.id
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <span className="font-mono text-[10px] text-slate-500 mr-1">{cp.keyNum}</span>
                {cp.label}
              </button>
            ))}
          </div>
          <span className="hidden xl:inline text-[10px] text-slate-400 bg-[#090c12]/80 rounded px-2 py-0.5">
            WASD di chuyển · Q/E lên xuống · Shift tăng tốc · X phanh · B pháo từ trường · J mở cổng nhảy · Kéo chuột xoay
            {config.fireMode !== 'auto' ? ' · Space / Click bắn' : ''}
          </span>
        </div>
      </div>

      {/* Right-Side Collapsible 6-Tab Command Drawer */}
      {drawerOpen && (
        <aside className="pointer-events-auto absolute top-16 right-4 bottom-24 w-[420px] max-w-[95vw] flex flex-col rounded-xl border border-white/14 bg-[#090c12]/95 overflow-hidden">
          {/* Tab Bar */}
          <div className="grid grid-cols-6 border-b border-white/10 bg-[#0d1119] text-[10px]">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    if (t.id === 'hangar') refreshDispatchTargets();
                  }}
                  className={`flex flex-col items-center gap-1 py-2.5 border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-sky-400 text-sky-200 font-medium bg-white/[0.03]'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {t.icon}
                  <span className="truncate max-w-full px-0.5">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5 text-xs">
            {/* ==================== OVERVIEW TAB ==================== */}
            {activeTab === 'overview' && (
              <>
                <section className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Định danh trạm
                  </div>
                  <input
                    type="text"
                    maxLength={32}
                    value={config.name}
                    onChange={(e) => patchConfig({ name: e.target.value || 'Aegis Citadel-01' })}
                    className="w-full rounded-md border border-white/12 bg-[#0e131d] px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                    placeholder="Tên trạm không gian"
                  />
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Thống kê mục tiêu tiêu diệt
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald-300">
                      {telemetry.kills}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-md border border-white/10 bg-[#0d1119] px-3 py-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Tháp pháo chính</span>
                      <span className="font-mono tabular-nums text-slate-100">
                        {telemetry.killStats.turrets}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Súng laser phụ</span>
                      <span className="font-mono tabular-nums text-slate-100">
                        {telemetry.killStats.miniLasers}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Phi đội & Drone</span>
                      <span className="font-mono tabular-nums text-slate-100">
                        {telemetry.killStats.hangar}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Pháo đài & Hạm đội</span>
                      <span className="font-mono tabular-nums text-slate-100">
                        {telemetry.killStats.fortresses}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Pháo từ trường</span>
                      <span className="font-mono tabular-nums text-fuchsia-200">
                        {telemetry.killStats.magCannon}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Xoáy cổng 5 tia</span>
                      <span className="font-mono tabular-nums text-violet-200">
                        {telemetry.killStats.vortex}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Đánh chặn tên lửa / tiểu hành tinh</span>
                      <span className="font-mono tabular-nums text-sky-300">
                        {telemetry.intercepts}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Tiến độ tự nâng cấp</span>
                      <span className="font-mono tabular-nums text-amber-200">
                        {telemetry.autoUpgradeKills}/{telemetry.autoUpgradeThreshold}
                      </span>
                    </div>
                    <div className="h-1 rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400/90 transition-all duration-150"
                        style={{
                          width: `${pct(telemetry.autoUpgradeKills, Math.max(1, telemetry.autoUpgradeThreshold))}%`,
                        }}
                      />
                    </div>
                  </div>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Kiến trúc trạm (7 mẫu)
                  </div>
                  <div className="space-y-1">
                    {STATION_ARCHITECTURES.map((a) => {
                      const sel = config.architecture === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => patchConfig({ architecture: a.id })}
                          className={`w-full text-left rounded-md px-2.5 py-1.5 border transition-colors ${
                            sel
                              ? 'border-sky-400/60 bg-sky-500/12 text-white'
                              : 'border-transparent hover:bg-white/[0.04] text-slate-300'
                          }`}
                        >
                          <div className="font-medium text-xs">{a.label}</div>
                          <div className="text-[11px] text-slate-400">{a.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Lớp giáp & Màu năng lượng
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ARMOR_FINISHES.map((fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => patchConfig({ armorFinishId: fin.id })}
                        title={fin.label}
                        className={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-[10px] truncate ${
                          config.armorFinishId === fin.id
                            ? 'border-sky-400 bg-white/10 text-white'
                            : 'border-white/10 text-slate-400 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-white/20"
                          style={{ backgroundColor: fin.swatchHex }}
                        />
                        <span className="truncate">{fin.label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => patchConfig({ accentHex: sw.hex })}
                        className={`h-6 w-6 rounded-md border transition-transform ${
                          config.accentHex.toLowerCase() === sw.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Điều hướng & Vị trí
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {STATION_NAV_MODES.map((nm) => (
                      <button
                        key={nm.id}
                        type="button"
                        title={nm.desc}
                        onClick={() => patchConfig({ navMode: nm.id })}
                        className={`rounded-md border px-2 py-1.5 text-[11px] transition-colors whitespace-nowrap truncate ${
                          config.navMode === nm.id
                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-100 font-medium'
                            : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                        }`}
                      >
                        {nm.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Tốc độ bay</span>
                      <span className="font-mono tabular-nums text-sky-300">
                        {STATION_FLIGHT_SPEEDS.find((s) => s.id === (config.flightSpeed ?? 'normal'))?.label ?? 'Bình thường'} (
                        {STATION_FLIGHT_SPEEDS.find((s) => s.id === (config.flightSpeed ?? 'normal'))?.mult.toFixed(1) ?? '1.0'}x)
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {STATION_FLIGHT_SPEEDS.map((sp) => {
                        const active = (config.flightSpeed ?? 'normal') === sp.id;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            title={sp.desc}
                            onClick={() => patchConfig({ flightSpeed: sp.id })}
                            className={`rounded-md border px-1.5 py-1 text-center text-[10.5px] transition-colors whitespace-nowrap truncate ${
                              active
                                ? 'border-emerald-400/65 bg-emerald-500/18 text-emerald-100 font-medium'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            {sp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {config.navMode === 'orbit_bh' && (
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Bán kính quỹ đạo</span>
                        <span className="font-mono tabular-nums text-slate-200">{config.orbitRadius} u</span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={160}
                        step={2}
                        value={config.orbitRadius}
                        onChange={(e) => patchConfig({ orbitRadius: Number(e.target.value) })}
                        className="w-full accent-sky-400"
                      />
                    </label>
                  )}
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'stop' })}
                      className="rounded-md border border-white/12 py-1.5 text-slate-200 hover:bg-white/10"
                    >
                      Phanh dừng
                    </button>
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'reposition_near_bh' })}
                      className="rounded-md border border-white/12 py-1.5 text-slate-200 hover:bg-white/10"
                    >
                      Về gần hố đen
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCommand({ type: 'stow' });
                        onSwitchVessel('exit');
                      }}
                      className="rounded-md border border-rose-500/35 py-1.5 text-rose-300 hover:bg-rose-500/15"
                    >
                      Thu hồi trạm
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Khi chuyển sang lái tàu khác, trạm sẽ ở lại trong vũ trụ và tiếp tục tự động phòng thủ.
                  </p>
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Cổng nhảy không gian
                    </div>
                    {telemetry.jumpPhase === 'opening' && (
                      <button
                        type="button"
                        onClick={() => onCommand({ type: 'cancel_jump_portal' })}
                        className="rounded border border-rose-400/45 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-500/30"
                      >
                        Hủy cổng
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {(
                      [
                        { id: 'forward', label: 'Phía trước (J)' },
                        { id: 'near_bh', label: 'Gần hố đen' },
                        { id: 'deep_space', label: 'Vùng không gian xa' },
                        { id: 'random', label: 'Tọa độ ngẫu nhiên' },
                      ] as const
                    ).map((dest) => (
                      <button
                        key={dest.id}
                        type="button"
                        disabled={telemetry.rebuilding || telemetry.jumpPhase !== 'idle'}
                        onClick={() =>
                          onCommand({ type: 'open_jump_portal', destination: dest.id })
                        }
                        className="flex items-center justify-center gap-1.5 rounded-md border border-violet-400/40 bg-violet-500/12 px-2 py-1.5 text-violet-100 transition-colors hover:bg-violet-500/25 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Hexagon className="w-3 h-3 text-sky-300 shrink-0" />
                        <span className="truncate">{dest.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                      <span>Kiểu cổng dịch chuyển</span>
                      <span className="text-violet-300">
                        {STATION_PORTAL_STYLES.find((p) => p.id === (config.portalStyle ?? 'default'))?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {STATION_PORTAL_STYLES.map((ps) => {
                        const active = (config.portalStyle ?? 'default') === ps.id;
                        return (
                          <button
                            key={ps.id}
                            type="button"
                            title={ps.desc}
                            onClick={() => patchConfig({ portalStyle: ps.id })}
                            className={`flex items-center justify-center gap-1 rounded border px-1.5 py-1 text-[10px] transition-colors whitespace-nowrap truncate ${
                              active
                                ? 'border-violet-400/70 bg-violet-500/22 text-violet-100 font-medium'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            <span
                              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: ps.swatchHex }}
                            />
                            <span className="truncate">{ps.label.replace(/^Cổng |^Hầm |^Khối |^Tháp |^Phễu /, '')}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {onStartJumpPointPick && (
                      <button
                        type="button"
                        disabled={telemetry.rebuilding || telemetry.jumpPhase !== 'idle'}
                        onClick={() => onStartJumpPointPick()}
                        className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                          jumpPickActive
                            ? 'border-sky-300 bg-sky-500/30 text-white'
                            : 'border-sky-400/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/28'
                        }`}
                      >
                        <Crosshair className="w-3 h-3 shrink-0" />
                        <span>Chọn điểm 3D</span>
                      </button>
                    )}
                    {onGetJumpTargets && (
                      <button
                        type="button"
                        disabled={telemetry.rebuilding || telemetry.jumpPhase !== 'idle'}
                        onClick={() => {
                          const next = !jumpTargetListOpen;
                          setJumpTargetListOpen(next);
                          if (next) setJumpTargets(onGetJumpTargets());
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                          jumpTargetListOpen
                            ? 'border-cyan-300 bg-cyan-500/25 text-white'
                            : 'border-cyan-400/45 bg-cyan-500/12 text-cyan-100 hover:bg-cyan-500/25'
                        }`}
                      >
                        <Orbit className="w-3 h-3 shrink-0" />
                        <span>Chọn mục tiêu</span>
                      </button>
                    )}
                  </div>
                  {jumpTargetListOpen && onGetJumpTargets && (
                    <div className="max-h-72 overflow-y-auto rounded-md border border-white/10 bg-[#0d1119] divide-y divide-white/5">
                      {jumpTargets.length === 0 ? (
                        <div className="px-2.5 py-2 text-[11px] text-slate-400">
                          Không có mục tiêu khả dụng.
                        </div>
                      ) : (
                        jumpTargets.map((tgt) => (
                          <button
                            key={tgt.id}
                            type="button"
                            onClick={() => {
                              setJumpTargetListOpen(false);
                              onCommand({
                                type: 'open_jump_portal',
                                spec: {
                                  kind: 'entity',
                                  entityType: tgt.entityType,
                                  id: tgt.id,
                                  label: tgt.label,
                                  pos: tgt.pos,
                                },
                              });
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] hover:bg-white/[0.06] transition-colors"
                          >
                            <span className="truncate text-slate-200">{tgt.label}</span>
                            <span className="font-mono tabular-nums text-sky-300 shrink-0">
                              {tgt.distance}u
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">
                    Xé mở vết nứt nhiễu loạn lục giác phía trước, trạm sẽ từ từ tiến qua vết nứt để nhảy tới vị trí mới.
                  </p>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    4 Phân khu giáp
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {telemetry.sectors.map((sec) => {
                      const p = Math.round(sec.hpFrac * 100);
                      return (
                        <div key={sec.id} className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-200">
                              Khu {sec.label}
                              {sec.isolated ? ' (Cô lập)' : sec.underFire ? ' (Bị bắn)' : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-300">{p}%</span>
                          </div>
                          <div className="h-1 rounded bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full ${
                                sec.isolated
                                  ? 'bg-violet-400'
                                  : sec.underFire
                                    ? 'bg-rose-500'
                                    : p < 60
                                      ? 'bg-amber-400'
                                      : 'bg-sky-400'
                              }`}
                              style={{ width: `${p}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-1.5 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Nhật ký chiến đấu
                  </div>
                  {telemetry.combatLog.length === 0 ? (
                    <div className="text-[11px] text-slate-500">Chưa có sự kiện nào.</div>
                  ) : (
                    <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                      {telemetry.combatLog.map((entry) => (
                        <div key={entry.id} className="flex gap-2 text-[11px] leading-snug">
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {entry.timeText}
                          </span>
                          <span
                            className={
                              entry.severity === 'alert'
                                ? 'text-rose-300'
                                : entry.severity === 'warn'
                                  ? 'text-amber-300'
                                  : entry.severity === 'success'
                                    ? 'text-emerald-300'
                                    : 'text-slate-300'
                            }
                          >
                            {entry.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* ==================== DEFENSE TAB ==================== */}
            {activeTab === 'defense' && (
              <>
                <section className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    6 Lớp phòng thủ phối hợp
                  </div>
                  <div className="space-y-2">
                    {telemetry.layers.map((ly) => (
                      <div key={ly.layer} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-200">
                            L{ly.layer} · {ly.name}
                          </span>
                          <span className={`font-mono tabular-nums ${toneText(ly.tone)}`}>
                            {ly.stateLabel}
                          </span>
                        </div>
                        <div className="h-1 rounded bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${toneBar(ly.tone)}`}
                            style={{ width: `${Math.round(ly.strengthFrac * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Khiên năng lượng bay ({telemetry.shieldDroneTier})
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-sky-300">
                      {telemetry.shieldDronesAlive}/{telemetry.shieldDronesMax} · {telemetry.shieldDronesLinks} liên kết
                      {telemetry.shieldDronesRebuilding > 0 ? ` · Hồi ${telemetry.shieldDronesRebuilding}` : ''}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        patchConfig({
                          toggles: { ...config.toggles, shieldDrones: true },
                          shieldDronesDeployed: !config.shieldDronesDeployed,
                        })
                      }
                      className={`flex-1 rounded-md border py-1.5 text-[11px] font-medium ${
                        config.shieldDronesDeployed && config.toggles.shieldDrones
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                          : 'border-white/12 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {config.shieldDronesDeployed ? 'Thu hồi về khoang' : 'Triển khai drone khiên'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchConfig({
                          toggles: { ...config.toggles, stationShield: !config.toggles.stationShield },
                        })
                      }
                      className={`flex-1 rounded-md border py-1.5 text-[11px] font-medium ${
                        config.toggles.stationShield
                          ? 'border-cyan-400/55 bg-cyan-500/12 text-cyan-100'
                          : 'border-white/12 text-slate-400'
                      }`}
                    >
                      Vòm khiên: {config.toggles.stationShield ? 'Bật' : 'Tắt'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {SHIELD_FORMATIONS.map((sf) => (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() => patchConfig({ shieldFormation: sf.id })}
                        className={`rounded-md border py-1 text-[11px] ${
                          config.shieldFormation === sf.id
                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                            : 'border-white/10 text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {sf.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Vùng phòng thủ & Cảm biến (Radar {telemetry.effectiveRadarRadius} u)
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {STATION_ZONE_META.map((zm) => (
                      <button
                        key={zm.id}
                        type="button"
                        onClick={() => patchConfig({ zoneMode: zm.id })}
                        className={`rounded-md border px-2 py-1.5 text-left ${
                          config.zoneMode === zm.id
                            ? 'border-sky-400/60 bg-sky-500/15 text-white'
                            : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="text-[11px] font-medium">{zm.shortLabel}</div>
                        <div className="text-[10px] text-slate-400 leading-tight">{zm.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {(['safe', 'warning', 'defense', 'maximum'] as const).map((k) => {
                      const label =
                        k === 'safe'
                          ? 'Vùng an toàn'
                          : k === 'warning'
                            ? 'Vùng cảnh báo'
                            : k === 'defense'
                              ? 'Vùng phòng thủ'
                              : 'Vùng tối đa';
                      return (
                        <label key={k} className="block">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>{label}</span>
                            <span className="font-mono tabular-nums text-slate-200">
                              {config.zoneRadii[k]} u
                            </span>
                          </div>
                          <input
                            type="range"
                            min={k === 'safe' ? 18 : k === 'warning' ? 36 : k === 'defense' ? 56 : 84}
                            max={k === 'safe' ? 60 : k === 'warning' ? 100 : k === 'defense' ? 140 : 200}
                            step={2}
                            value={config.zoneRadii[k]}
                            onChange={(e) =>
                              patchConfig({
                                zoneRadii: { ...config.zoneRadii, [k]: Number(e.target.value) },
                              })
                            }
                            className="w-full accent-sky-400"
                          />
                        </label>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-300">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.showZoneRings}
                        onChange={(e) => patchConfig({ showZoneRings: e.target.checked })}
                        className="accent-sky-400"
                      />
                      Hiện vòng vùng 3D
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.toggles.radar}
                        onChange={(e) =>
                          patchConfig({ toggles: { ...config.toggles, radar: e.target.checked } })
                        }
                        className="accent-sky-400"
                      />
                      Bật Radar
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.engageNeutrals}
                        onChange={(e) => patchConfig({ engageNeutrals: e.target.checked })}
                        className="accent-amber-400"
                      />
                      Bắn tàu trung lập
                    </label>
                  </div>

                  {/* 6-Class IFF Sensor Readout */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-[11px] font-mono tabular-nums text-slate-300">
                    <Radar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="text-sky-300">Bạn {telemetry.sensors.player}</span>
                    <span>Đồng minh {telemetry.sensors.ally}</span>
                    <span className="text-slate-400">Trung lập {telemetry.sensors.neutral}</span>
                    <span className="text-rose-400">Địch {telemetry.sensors.hostile}</span>
                    <span className="text-amber-300">Lạ {telemetry.sensors.unknown}</span>
                    <span className="text-violet-300">Đạn {telemetry.sensors.projectiles}</span>
                  </div>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Ưu tiên mục tiêu & 5 Loại tháp pháo
                  </div>
                  <select
                    value={config.targetPriority}
                    onChange={(e) =>
                      patchConfig({ targetPriority: e.target.value as StationTargetPriority })
                    }
                    className="w-full rounded-md border border-white/12 bg-[#0e131d] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                  >
                    {TARGET_PRIORITIES.map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        Ưu tiên: {tp.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        toggles: { ...config.toggles, magAutoFire: !config.toggles.magAutoFire },
                      })
                    }
                    className={`w-full flex items-center justify-between rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                      config.toggles.magAutoFire
                        ? 'border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-100'
                        : 'border-white/10 bg-white/[0.02] text-slate-400'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium">
                        <Magnet className="w-3 h-3 shrink-0" />
                        <span className="truncate">Pháo từ trường tự khóa & bắn</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        Hành tinh giữa vùng quét 360° & hạm đội · Nạp 10s
                      </div>
                    </div>
                    <span className="font-mono text-[11px] shrink-0">
                      {config.toggles.magAutoFire ? 'Bật' : 'Tắt'}
                    </span>
                  </button>
                  <div className="space-y-1">
                    {STATION_TURRET_META.map((tm) => {
                      const st = telemetry.turretsByType[tm.id];
                      const on = config.toggles.turrets[tm.id];
                      return (
                        <button
                          key={tm.id}
                          type="button"
                          onClick={() => toggleTurret(tm.id)}
                          className={`w-full flex items-center justify-between rounded-md border px-2.5 py-1.5 text-left ${
                            on
                              ? 'border-white/12 bg-white/[0.03] text-slate-100'
                              : 'border-white/5 text-slate-500'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: on ? tm.colorHex : '#475569' }}
                              />
                              <span className="truncate">{tm.shortLabel}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{tm.role}</div>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] shrink-0">
                            {st.active}/{st.total} · {on ? 'Bật' : 'Tắt'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* ==================== POWER & REPAIR TAB ==================== */}
            {activeTab === 'power' && (
              <>
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Lò phản ứng & Tụ điện
                    </span>
                    <span className="font-mono tabular-nums text-xs text-sky-300">
                      {telemetry.powerDemandMw} / {telemetry.powerOutputMw} MW
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Tụ dự trữ năng lượng</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {telemetry.capacitorMwh} / {telemetry.capacitorMaxMwh} MWh ({capPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${capPct < 20 ? 'bg-rose-500' : 'bg-sky-400'}`}
                        style={{ width: `${capPct}%` }}
                      />
                    </div>
                  </div>
                  {telemetry.lowPowerBrownout && (
                    <div className="text-[11px] text-rose-300">
                      Tụ điện dưới 20%: hệ thống đang tự cắt tải phân hệ phụ để giữ lõi và lá chắn.
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {STATION_POWER_META.map((pm) => {
                      const activeMode = telemetry.powerMode ?? config.powerMode;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => patchConfig({ powerMode: pm.id })}
                          className={`rounded-md border px-2.5 py-1.5 text-left ${
                            activeMode === pm.id
                              ? pm.id === 'emergency'
                                ? 'border-amber-400/70 bg-amber-500/20 text-white'
                                : 'border-sky-400/60 bg-sky-500/15 text-white'
                              : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="text-[11px] font-medium">{pm.label}</div>
                          <div className="text-[10px] text-slate-400 leading-tight">{pm.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Phân bổ 7 phân hệ
                  </div>
                  <div className="space-y-2">
                    {telemetry.subsystems.map((sub) => (
                      <div key={sub.key} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-200">{sub.label}</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {sub.allocatedMw}/{sub.demandMw} MW · {sub.efficiency}%
                          </span>
                        </div>
                        <div className="h-1 rounded bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${sub.efficiency < 60 ? 'bg-amber-400' : 'bg-cyan-400'}`}
                            style={{ width: `${sub.efficiency}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Sửa chữa & Tái tạo
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.toggles.autoRepair}
                        onChange={(e) =>
                          patchConfig({
                            toggles: { ...config.toggles, autoRepair: e.target.checked },
                          })
                        }
                        className="accent-emerald-400"
                      />
                      Tự động sửa
                    </label>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Kho vật liệu sửa (+10 / 3s)</span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {telemetry.repairMaterial}/{telemetry.repairMaterialMax}
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-400" style={{ width: `${matPct}%` }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {REPAIR_PRIORITIES.map((rp) => (
                      <button
                        key={rp.id}
                        type="button"
                        onClick={() => patchConfig({ repairPriority: rp.id })}
                        className={`rounded-md border py-1 text-[11px] ${
                          config.repairPriority === rp.id
                            ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/10 text-slate-400'
                        }`}
                      >
                        {rp.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={telemetry.repairMaterial < 120}
                    onClick={() => onCommand({ type: 'emergency_repair' })}
                    className="w-full flex items-center justify-center gap-1.5 rounded-md border border-emerald-400/45 bg-emerald-500/15 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Sửa chữa khẩn cấp (-120 kho sửa)</span>
                  </button>
                  <div className="text-[10px] text-slate-400 text-center">
                    Tự động kích hoạt khi lõi đạt mốc 50% (150%/300%)
                  </div>
                </section>
              </>
            )}

            {/* ==================== HANGAR & FLEETS TAB ==================== */}
            {activeTab === 'hangar' && (
              <>
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Pháo đài bay ({telemetry.fortresses.filter((f) => f.alive).length}/5)
                    </span>
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'rebuild_fortresses' })}
                      disabled={telemetry.fortresses.every((f) => f.alive && f.hp >= f.maxHp)}
                      className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-100 hover:bg-sky-500/25 disabled:opacity-40"
                    >
                      Sửa / Tái tạo
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {telemetry.fortresses.map((f) => {
                      const fPct = pct(f.hp, f.maxHp);
                      return (
                        <div
                          key={f.index}
                          className={`rounded border px-1.5 py-1 text-center ${
                            f.alive
                              ? f.firing
                                ? 'border-cyan-400/70 bg-cyan-500/15'
                                : 'border-white/10 bg-[#0d1422]'
                              : 'border-rose-400/35 bg-rose-950/35'
                          }`}
                        >
                          <div className="text-[9px] font-semibold text-slate-200">{f.label}</div>
                          <div className="mt-0.5 h-1 w-full overflow-hidden rounded bg-slate-800">
                            <div
                              className={`h-full ${
                                f.alive
                                  ? fPct < 40
                                    ? 'bg-rose-400'
                                    : fPct < 75
                                      ? 'bg-amber-400'
                                      : 'bg-sky-400'
                                  : 'bg-rose-500/70'
                              }`}
                              style={{ width: `${f.alive ? fPct : Math.round(f.rebuildProgress * 100)}%` }}
                            />
                          </div>
                          <div className="mt-0.5 font-mono text-[8px] tabular-nums text-slate-400">
                            {f.alive ? `${fPct}% · ${f.dockedCount} neo` : `${Math.round(f.rebuildProgress * 100)}%`}
                          </div>
                          {onObserveEntity && (
                            <button
                              type="button"
                              onClick={() => {
                                onObserveEntity(`station_fortress:${f.index}`);
                                setDrawerOpen(false);
                              }}
                              title={`Quan sát ${f.label}`}
                              className="mt-1 inline-flex w-full items-center justify-center gap-0.5 rounded border border-sky-400/35 bg-sky-500/12 py-0.5 text-[8px] font-medium text-sky-200 hover:bg-sky-500/25"
                            >
                              <Eye className="w-2.5 h-2.5" />
                              <span>Xem</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {(telemetry.fortresses.some((f) => f.alive) ||
                      telemetry.shieldDronesAlive > 0 ||
                      telemetry.shieldHp > 0)
                      ? 'Phòng thủ đang giảm sát thương thân trạm (xuyên 40%) — phá hết pháo đài bay, khiên bay và vòm lá chắn để gây 100% sát thương trực tiếp.'
                      : 'Tuyến phòng thủ đã vỡ — thân trạm đang chịu 100% sát thương trực tiếp!'}
                  </p>
                </section>

                <section className="space-y-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Hạm đội (3) & Tuần tra (3)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={refreshDispatchTargets}
                        className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                      >
                        Quét lại
                      </button>
                      <button
                        type="button"
                        onClick={() => onCommand({ type: 'recall_all_units' })}
                        className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                      >
                        Thu hồi hết
                      </button>
                    </div>
                  </div>
                  {[...telemetry.strikeFleets, ...telemetry.patrolSquads].map((u) => {
                    const key = `${u.kind}:${u.index}`;
                    const selVal = selectedTargetByUnit[key] ?? (dispatchTargets[0]?.id ?? '');
                    const stateLabel =
                      u.state === 'anchored'
                        ? `Neo PĐB-${u.anchorFortressIndex + 1}`
                        : u.state === 'attacking'
                          ? `Đánh: ${u.targetLabel ?? '?'} (${u.distanceToTarget}u)`
                          : `Về PĐB-${u.anchorFortressIndex + 1} (${u.distanceToTarget}u)`;
                    return (
                      <div
                        key={key}
                        className="rounded-md border border-white/10 bg-[#0c121e] px-2 py-1.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold ${
                                u.kind === 'fleet'
                                  ? 'bg-blue-500/25 text-blue-200'
                                  : 'bg-teal-500/25 text-teal-200'
                              }`}
                            >
                              {u.kind === 'fleet' ? 'HĐ' : 'TT'}
                            </span>
                            <span className="font-medium text-slate-100">{u.label}</span>
                            <span className="font-mono text-[9px] text-slate-500">{u.shipCount} tàu</span>
                          </div>
                          <span
                            className={`truncate ml-2 text-[10px] ${
                              u.state === 'attacking'
                                ? 'text-amber-300'
                                : u.state === 'returning'
                                  ? 'text-sky-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {stateLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <select
                            value={selVal}
                            onFocus={refreshDispatchTargets}
                            onChange={(e) =>
                              setSelectedTargetByUnit((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="min-w-0 flex-1 rounded border border-white/12 bg-[#080d17] px-1.5 py-1 text-[10px] text-slate-100 outline-none focus:border-sky-400"
                          >
                            {dispatchTargets.length === 0 ? (
                              <option value="">(Chưa có hành tinh / hạm đội)</option>
                            ) : (
                              dispatchTargets.map((t) => (
                                <option key={t.id} value={t.id}>
                                  [{t.entityType === 'fleet' ? 'HĐ' : t.entityType === 'star' ? 'Sao' : 'HT'}] {t.label} ({t.distance}u)
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={dispatchTargets.length === 0}
                            onClick={() => dispatchUnitFromSelection(u.kind, u.index)}
                            className="shrink-0 rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[10px] font-medium text-amber-100 hover:bg-amber-500/30 disabled:opacity-40"
                          >
                            Xuất kích
                          </button>
                          {onObserveEntity && (
                            <button
                              type="button"
                              onClick={() => {
                                onObserveEntity(
                                  u.kind === 'fleet'
                                    ? `station_fleet:${u.index}`
                                    : `station_patrol:${u.index}`,
                                );
                                setDrawerOpen(false);
                              }}
                              title={`Quan sát ${u.label}`}
                              className="shrink-0 inline-flex items-center gap-0.5 rounded border border-cyan-400/35 bg-cyan-500/12 px-1.5 py-1 text-[10px] text-cyan-200 hover:bg-cyan-500/25"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Xem</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={u.state === 'anchored'}
                            onClick={() => onCommand({ type: 'recall_unit', unitKind: u.kind, index: u.index })}
                            className="shrink-0 rounded border border-white/12 bg-white/5 px-1.5 py-1 text-[10px] text-slate-300 hover:bg-white/10 disabled:opacity-35"
                          >
                            Về
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Phi đội phòng thủ ({telemetry.hangarActiveTotal}/{telemetry.hangarMaxTotal})
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.toggles.hangar}
                        onChange={(e) =>
                          patchConfig({ toggles: { ...config.toggles, hangar: e.target.checked } })
                        }
                        className="accent-sky-400"
                      />
                      Mở khoang
                    </label>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={handleLaunchAllHangar}
                      className="flex-1 rounded-md border border-sky-400/50 bg-sky-500/15 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25"
                    >
                      Phóng toàn bộ
                    </button>
                    <button
                      type="button"
                      onClick={handleRecallAllHangar}
                      className="flex-1 rounded-md border border-white/12 py-1.5 text-[11px] text-slate-300 hover:bg-white/10"
                    >
                      Thu hồi toàn bộ
                    </button>
                  </div>
                </section>

                <section className="space-y-3 pt-3 border-t border-white/10">
                  {STATION_HANGAR_META.map((hm) => {
                    const grp = config.hangarGroups[hm.id];
                    const active = telemetry.hangarActiveByType[hm.id] ?? 0;
                    const max = telemetry.hangarMaxByType[hm.id] ?? 1;
                    return (
                      <div key={hm.id} className="space-y-1.5 pb-2.5 border-b border-white/8 last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-medium text-slate-100">{hm.label}</div>
                            <div className="text-[10px] text-slate-400">{hm.role}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono tabular-nums text-[11px] text-slate-400">
                              Bay {active}
                            </span>
                            <button
                              type="button"
                              onClick={() => setHangarGroup(hm.id, { desiredCount: grp.desiredCount - 1 })}
                              className="h-6 w-6 flex items-center justify-center rounded border border-white/12 text-slate-300 hover:bg-white/10"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center font-mono tabular-nums text-[11px] text-white">
                              {Math.min(grp.desiredCount, max)}/{max}
                            </span>
                            <button
                              type="button"
                              onClick={() => setHangarGroup(hm.id, { desiredCount: grp.desiredCount + 1 })}
                              className="h-6 w-6 flex items-center justify-center rounded border border-white/12 text-slate-300 hover:bg-white/10"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-[10px]">
                          {CRAFT_ORDERS.map((co) => (
                            <button
                              key={co.id}
                              type="button"
                              onClick={() => setHangarGroup(hm.id, { order: co.id })}
                              className={`rounded border py-0.5 ${
                                grp.order === co.id
                                  ? 'border-sky-400/55 bg-sky-500/15 text-sky-200'
                                  : 'border-white/8 text-slate-400 hover:text-slate-100'
                              }`}
                            >
                              {co.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </section>
              </>
            )}

            {/* ==================== UPGRADES TAB ==================== */}
            {activeTab === 'upgrades' && (
              <>
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      10 Nhánh nâng cấp ({totalUpgradeLevels}/50)
                    </span>
                    <span className="text-[11px] text-emerald-300">
                      {totalUpgradeLevels >= STATION_UPGRADE_META.length * STATION_MAX_LEVEL
                        ? 'Đã đạt tối đa'
                        : `Tự nâng: ${telemetry.autoUpgradeKills ?? 0}/${telemetry.autoUpgradeThreshold ?? 200} địch`}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAllUpgrades(STATION_MAX_LEVEL)}
                      className="flex-1 rounded-md border border-sky-400/55 bg-sky-500/15 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25"
                    >
                      Tối đa tất cả (Cấp 5)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          upgrades: createDefaultStationConfig().upgrades,
                        })
                      }
                      className="flex items-center justify-center gap-1 rounded-md border border-white/12 px-3 py-1.5 text-[11px] text-slate-300 hover:bg-white/10"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Đặt lại</span>
                    </button>
                  </div>
                </section>

                <section className="space-y-3 pt-3 border-t border-white/10">
                  {STATION_UPGRADE_META.map((um) => {
                    const lv = config.upgrades[um.id] ?? 1;
                    return (
                      <div key={um.id} className="space-y-1.5 pb-2.5 border-b border-white/8 last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-100">{um.label}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={lv <= 1}
                              onClick={() => setUpgrade(um.id, lv - 1)}
                              className="h-6 w-6 flex items-center justify-center rounded border border-white/12 text-slate-300 hover:bg-white/10 disabled:opacity-35"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-11 text-center font-mono tabular-nums text-[11px] text-sky-300">
                              Cấp {lv}
                            </span>
                            <button
                              type="button"
                              disabled={lv >= STATION_MAX_LEVEL}
                              onClick={() => setUpgrade(um.id, lv + 1)}
                              className="h-6 w-6 flex items-center justify-center rounded border border-white/12 text-slate-300 hover:bg-white/10 disabled:opacity-35"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[1, 2, 3, 4, 5].map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => setUpgrade(um.id, step)}
                              aria-label={`${um.label} cấp ${step}`}
                              className={`h-1.5 rounded-sm transition-colors ${
                                step <= lv ? 'bg-sky-400' : 'bg-slate-800 hover:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="text-[10px] text-slate-400 leading-snug">{um.visualNote}</div>
                      </div>
                    );
                  })}
                </section>
              </>
            )}

            {activeTab === 'appearance' && (() => {
              const parts: StationPartsConfig = config.stationParts ?? DEFAULT_STATION_PARTS;
              const setPart = (key: keyof StationPartsConfig, val: StationPartStyleId) => {
                patchConfig({
                  stationParts: {
                    ...parts,
                    [key]: val,
                  },
                });
              };
              const resetAllSkins = () => {
                patchConfig({
                  stationParts: { ...DEFAULT_STATION_PARTS },
                  shieldDroneSkin: 'default',
                  engineSkin: 'default',
                  engineBurnStyle: 'default',
                  engineBurnBrightness: 1.35,
                  stationGlowBrightness: 1.0,
                  portalStyle: 'default',
                });
              };
              const renderPartSelector = (
                title: string,
                partKey: keyof StationPartsConfig,
                options: ReadonlyArray<{ id: StationPartStyleId; label: string }>,
              ) => (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-200">{title}</span>
                    <span className="text-slate-400">
                      {options.find((o) => o.id === parts[partKey])?.label ?? 'Mặc định'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {options.map((opt) => {
                      const active = parts[partKey] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPart(partKey, opt.id)}
                          className={`rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors whitespace-nowrap truncate ${
                            active
                              ? 'border-sky-400/65 bg-sky-500/18 text-sky-100 font-medium'
                              : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );

              return (
                <div className="space-y-4">
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                        Kiến trúc từng phần
                      </span>
                      <button
                        type="button"
                        onClick={resetAllSkins}
                        className="inline-flex items-center gap-1 rounded border border-white/12 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/10 hover:text-white whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Đặt lại mặc định</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Giữ nguyên 7 mẫu kiến trúc gốc và phối tự do từng vùng bằng 5 ngoại hình mới (chỉ đổi ngoại thất, không đổi chỉ số).
                    </p>
                    <div className="space-y-3 pt-1">
                      {renderPartSelector('Thân chính', 'hull', STATION_HULL_STYLES)}
                      {renderPartSelector('Cánh / Vành', 'wings', STATION_WING_STYLES)}
                      {renderPartSelector('Tháp lõi', 'spire', STATION_SPIRE_STYLES)}
                      {renderPartSelector('Khiên ngoài', 'shield', STATION_SHIELD_STYLES)}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-slate-300">
                        Khiên bay năng lượng
                      </span>
                      <span className="text-slate-400">
                        {STATION_DRONE_SKINS.find((s) => s.id === (config.shieldDroneSkin ?? 'default'))?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {STATION_DRONE_SKINS.map((sk) => {
                        const active = (config.shieldDroneSkin ?? 'default') === sk.id;
                        return (
                          <button
                            key={sk.id}
                            type="button"
                            onClick={() => patchConfig({ shieldDroneSkin: sk.id })}
                            className={`rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors whitespace-nowrap truncate ${
                              active
                                ? 'border-cyan-400/65 bg-cyan-500/18 text-cyan-100 font-medium'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            {sk.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-slate-300">
                        Hệ thống động cơ
                      </span>
                      <span className="text-slate-400">
                        {STATION_ENGINE_SKINS.find((s) => s.id === (config.engineSkin ?? 'default'))?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {STATION_ENGINE_SKINS.map((sk) => {
                        const active = (config.engineSkin ?? 'default') === sk.id;
                        return (
                          <button
                            key={sk.id}
                            type="button"
                            onClick={() => patchConfig({ engineSkin: sk.id })}
                            className={`rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors whitespace-nowrap truncate ${
                              active
                                ? 'border-amber-400/65 bg-amber-500/18 text-amber-100 font-medium'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            {sk.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-slate-300">
                        Hiệu ứng cháy động cơ
                      </span>
                      <span className="text-slate-400">
                        {STATION_ENGINE_BURN_STYLES.find((s) => s.id === (config.engineBurnStyle ?? 'default'))?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {STATION_ENGINE_BURN_STYLES.map((bs) => {
                        const active = (config.engineBurnStyle ?? 'default') === bs.id;
                        return (
                          <button
                            key={bs.id}
                            type="button"
                            title={bs.desc}
                            onClick={() => patchConfig({ engineBurnStyle: bs.id })}
                            className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                              active
                                ? 'border-orange-400/65 bg-orange-500/18 text-orange-100'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: bs.swatchHex }}
                              />
                              <span className="text-[11px] font-medium whitespace-nowrap truncate">
                                {bs.label}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                              {bs.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Độ sáng hiệu ứng riêng biệt
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-200 font-medium">Hiệu ứng sáng trạm & khiên</span>
                        <span className="font-mono text-sky-300 tabular-nums">
                          {(config.stationGlowBrightness ?? 1.0).toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={2.5}
                        step={0.05}
                        value={config.stationGlowBrightness ?? 1.0}
                        onChange={(e) =>
                          patchConfig({ stationGlowBrightness: parseFloat(e.target.value) })
                        }
                        className="cosmos-slider w-full"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: 'Dịu', val: 0.5 },
                          { label: 'Chuẩn', val: 1.0 },
                          { label: 'Rõ', val: 1.5 },
                          { label: 'Rực', val: 2.2 },
                        ].map((p) => {
                          const active = Math.abs((config.stationGlowBrightness ?? 1.0) - p.val) < 0.04;
                          return (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => patchConfig({ stationGlowBrightness: p.val })}
                              className={`rounded border px-1.5 py-1 text-[10px] transition-colors ${
                                active
                                  ? 'border-sky-400/65 bg-sky-500/20 text-sky-100 font-medium'
                                  : 'border-white/10 text-slate-300 hover:bg-white/[0.05]'
                              }`}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-200 font-medium">Hiệu ứng cháy động cơ</span>
                        <span className="font-mono text-orange-300 tabular-nums">
                          {(config.engineBurnBrightness ?? 1.35).toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={3.0}
                        step={0.05}
                        value={config.engineBurnBrightness ?? 1.35}
                        onChange={(e) =>
                          patchConfig({ engineBurnBrightness: parseFloat(e.target.value) })
                        }
                        className="cosmos-slider w-full"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: 'Dịu', val: 0.8 },
                          { label: 'Chuẩn', val: 1.35 },
                          { label: 'Rõ', val: 2.0 },
                          { label: 'Rực', val: 2.8 },
                        ].map((p) => {
                          const active = Math.abs((config.engineBurnBrightness ?? 1.35) - p.val) < 0.04;
                          return (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => patchConfig({ engineBurnBrightness: p.val })}
                              className={`rounded border px-1.5 py-1 text-[10px] transition-colors ${
                                active
                                  ? 'border-orange-400/65 bg-orange-500/20 text-orange-100 font-medium'
                                  : 'border-white/10 text-slate-300 hover:bg-white/[0.05]'
                              }`}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Kiểu bay của trạm
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {STATION_NAV_MODES.map((nm) => {
                        const active = config.navMode === nm.id;
                        return (
                          <button
                            key={nm.id}
                            type="button"
                            title={nm.desc}
                            onClick={() => patchConfig({ navMode: nm.id })}
                            className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                              active
                                ? 'border-sky-400/65 bg-sky-500/18 text-sky-100'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="text-[11px] font-medium whitespace-nowrap truncate">{nm.label}</div>
                            <div className="text-[9.5px] text-slate-400 truncate">{nm.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-slate-300">
                        Tốc độ bay của trạm
                      </span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {STATION_FLIGHT_SPEEDS.find((s) => s.id === (config.flightSpeed ?? 'normal'))?.mult.toFixed(1) ?? '1.0'}x
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {STATION_FLIGHT_SPEEDS.map((sp) => {
                        const active = (config.flightSpeed ?? 'normal') === sp.id;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            title={sp.desc}
                            onClick={() => patchConfig({ flightSpeed: sp.id })}
                            className={`rounded-md border px-2 py-1.5 text-center transition-colors ${
                              active
                                ? 'border-emerald-400/65 bg-emerald-500/18 text-emerald-100'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="text-[11px] font-medium whitespace-nowrap truncate">{sp.label}</div>
                            <div className="font-mono tabular-nums text-[9.5px] text-slate-400">{sp.mult.toFixed(1)}x</div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-slate-300">
                        Cổng không gian dịch chuyển
                      </span>
                      <span className="text-slate-400">
                        {STATION_PORTAL_STYLES.find((p) => p.id === (config.portalStyle ?? 'default'))?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {STATION_PORTAL_STYLES.map((ps) => {
                        const active = (config.portalStyle ?? 'default') === ps.id;
                        return (
                          <button
                            key={ps.id}
                            type="button"
                            title={ps.desc}
                            onClick={() => patchConfig({ portalStyle: ps.id })}
                            className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                              active
                                ? 'border-violet-400/65 bg-violet-500/20 text-violet-100'
                                : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: ps.swatchHex }}
                              />
                              <span className="text-[11px] font-medium whitespace-nowrap truncate">
                                {ps.label}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                              {ps.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-2 pt-3 border-t border-white/10">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Mẫu kiến trúc gốc (7 mẫu cũ)
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {STATION_ARCHITECTURES.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            patchConfig({
                              architecture: a.id,
                              stationParts: { ...parts, hull: 'default' },
                            })
                          }
                          className={`rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                            config.architecture === a.id && parts.hull === 'default'
                              ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                              : 'border-white/10 text-slate-300 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="text-[11px] font-medium">{a.label}</div>
                          <div className="text-[10px] text-slate-400">{a.subtitle}</div>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              );
            })()}
          </div>
        </aside>
      )}
    </div>
  );
};

export const SpaceStationHUD = memo(SpaceStationHUDImpl);
