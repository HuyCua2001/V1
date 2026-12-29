import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Film,
  Flame,
  Focus,
  Hexagon,
  Magnet,
  Move,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CELESTIAL_CATALOG,
  DEFAULT_BH2_CONFIG,
  DEFAULT_BH3_CONFIG,
  type BinaryGravityRuntimeStatus,
  type BlackHole2Config,
  type BlackHole3Config,
  type CameraNudgeDirection,
  type CameraPresetId,
  type CelestialBodyKey,
  type CelestialInfo,
  type CentralBlackHoleType,
  type CinematicBlackHoleSummary,
  type CinematicCameraShotId,
  type ClickSpawnMode,
  type CustomBlackHoleSettings,
  type EvolutionBranch,
  type FleetSummaryItem,
  type GraphicsQualityTier,
  type InspectTargetId,
  type MultiBhResetScope,
  type MultiBlackHoleItem,
  type PendingPlacementState,
  type PilotEscortFormation,
  type PilotShieldLayers,
  type PilotWeaponMode,
  type PlanetExplosionRuntimeStatus,
  type PlanetExplosionStageMode,
  type PlayerShipDesignConfig,
  type PlayerShipDesignSlot,
  type ShipVisualUpgradeNotice,
  type SimulationConfig,
} from '../blackhole/types';
import {
  CRUISER_FIGHTER_SPECIAL_PRESET_ID,
  CRUISER_GUNMETAL_SPECIAL_PRESET_ID,
  DEFAULT_PLAYER_SHIP_DESIGNS,
  applyPresetToDesign,
  createDefaultDesignForSlot,
  isFighterSpecialDesign,
  isGunmetalSpecialDesign,
} from '../blackhole/shipDesignCatalog';
import { DEFAULT_GUNMETAL_LE_CONFIG } from '../spacefighter/fighterGunmetalCatalog';
import {
  ION_CANNON_TIER_OPTIONS,
  saveIonCannonGraphicsTier,
} from '../blackhole/ionCannonSystem';
import type {
  JumpDestinationSpec,
  JumpTargetOption,
  MagneticCannonPhase,
  StationJumpPhase,
  StationPlayerRelation,
} from '../spacestation/stationTypes';
import { CameraGraphicsTab } from './CameraGraphicsTab';
import { ExplosionTab } from './ExplosionTab';
import { ShipDesignPanel } from './ShipDesignPanel';
import {
  MultiBlackHoleDetailDrawer,
  MultiBlackHoleTab,
  PlacementConfirmBar,
} from './MultiBlackHoleTab';

type DockTab = 'disk' | 'bodies' | 'gravity' | 'binary' | 'spawn' | 'explosion' | 'camera';

interface BlackHoleHUDProps {
  config: SimulationConfig;
  activePreset: CameraPresetId;
  selectedTarget: InspectTargetId;
  customCatalog: Record<string, CelestialInfo>;
  customPlanetCount: number;
  customBlackHoles: CustomBlackHoleSettings[];
  cinematicBlackHoles: CinematicBlackHoleSummary[];
  multiBlackHoles: MultiBlackHoleItem[];
  pendingPlacement: PendingPlacementState;
  followingLabel: string | null;
  followingFleetId: string | null;
  absorbedCount: number;
  collisionCount: number;
  mergedCount: number;
  capturedCount: number;
  civCount: number;
  fleetCount: number;
  fleets: FleetSummaryItem[];
  playerKills: number;
  playerPlanetsDestroyed: number;
  playerHp: number;
  playerMaxHp: number;
  playerLevel: number;
  playerMaxLevel: number;
  playerTierName?: string;
  shipUpgradeNotice?: ShipVisualUpgradeNotice | null;
  playerEscortsAlive: number;
  playerEscortsMax: number;
  playerShieldHp: number;
  playerShieldMaxHp: number;
  playerShieldTier: number;
  playerShieldRecharging: boolean;
  playerEscortsEngaging: number;
  binaryMerged: boolean;
  explosionStatus: PlanetExplosionRuntimeStatus;
  binaryStatus: BinaryGravityRuntimeStatus;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onFocusBody: (targetId: string) => void;
  onFocusFleet: (fleetId: string) => void;
  onStopFollowing: () => void;
  onNudgeCamera: (dir: CameraNudgeDirection, stepScale?: number) => void;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onTriggerPilotAttack: () => void;
  onStopPilotShip: () => void;
  onUpdateCustomBlackHole: (id: string, patch: Partial<CustomBlackHoleSettings>) => void;
  onRemoveCustomBlackHole: (id: string) => void;
  onClearCustomBlackHoles: () => void;
  onDuplicateCinematicBh: (sourceId?: string) => string | null;
  onUpdateCinematicBh: (id: string, patch: Partial<BlackHole3Config>) => void;
  onRemoveCinematicBh: (id: string) => void;
  onResetCinematicBhs: () => void;
  onAddMultiBlackHole: (style: CentralBlackHoleType) => string | null;
  onRemoveMultiBlackHoleByStyle: (style: CentralBlackHoleType) => boolean;
  onRemoveMultiBhById: (id: string) => boolean;
  onClearAllMultiBlackHoles: () => void;
  onConfirmPendingPlacement: () => string | null;
  onUnlockPendingPlacement: () => void;
  onCancelPendingPlacement: () => void;
  onResetMultiBhScope: (scope: MultiBhResetScope, selectedBhId?: string) => void;
  onResetOrbits: () => void;
  onResetBinary: () => void;
  onSpawnStarSystem: () => void;
  onSpawnAsteroidDiskPlanet: () => void;
  onSpawnMultiMoonPlanet: () => void;
  onSpawnDustCloud: () => void;
  onChangeEvolutionBranch: (id: string, branch: EvolutionBranch) => void;
  onStepEvolutionStage: (id: string, delta: number) => void;
  onClearCustomPlanets: () => void;
  onStartPlanetExplosion: (targetId: string, startStage?: 1 | 2 | 3 | 4) => void;
  onJumpExplosionStage: (targetId: string, stage: PlanetExplosionStageMode) => void;
  onRestoreExplodedPlanet: () => void;
  onPlacePlanetInTidalZone: (targetId: string) => void;
  onSelectCinematicShot: (shot: CinematicCameraShotId) => void;
  onResetAll: () => void;
  onCloseInspect: () => void;
  onChangePlayerShipDesign: (slot: PlayerShipDesignSlot, next: PlayerShipDesignConfig) => void;
  stationDeployed?: boolean;
  stationDestroyed?: boolean;
  stationRelation?: StationPlayerRelation;
  stationLinkedActive?: boolean;
  onChangeStationRelation?: (relation: StationPlayerRelation) => void;
  onEnterStation?: () => void;
  onRebuildStation?: () => void;
  playerJumpTelemetry?: {
    phase: StationJumpPhase;
    progress: number;
    label: string;
    magPhase: MagneticCannonPhase;
    magCooldown: number;
    magCooldownMax: number;
    lockedTargetLabel?: string | null;
  };
  onPlayerJumpCommand?: (spec: JumpDestinationSpec) => void;
  onCancelPlayerJump?: () => void;
  onStartJumpPointPick?: () => void;
  onGetJumpTargets?: () => JumpTargetOption[];
  onLockNearestMagTarget?: () => void;
  onClearMagTargetLock?: () => void;
  onSelectMagTarget?: (id: string) => void;
  pilotInspectZoom?: number;
  onSetPilotInspectZoom?: (zoom: number) => void;
  onSetPilotInspectAutoSpin?: (enabled: boolean) => void;
  onSetPilotInspectAngle?: (yawOffset: number, pitch: number, zoom?: number) => void;
  onSetPlayerShipLevel?: (level: number) => void;
  onDesignOpenChange?: (open: boolean) => void;
}

const CORE_CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'reference', label: 'Góc nhìn mẫu' },
  { id: 'horizon', label: 'Cận cảnh' },
  { id: 'topdown', label: 'Từ trên' },
];

const CLICK_SPAWN_OPTIONS: Array<{ id: ClickSpawnMode; label: string; shortLabel: string }> = [
  { id: 'off', label: 'Chọn thiên thể', shortLabel: 'Click: Chọn' },
  { id: 'planet', label: '+ Hành tinh (24 mẫu)', shortLabel: 'Click: + Hành tinh' },
  { id: 'planet_asteroid_disk', label: '+ Hành tinh Đĩa T.Thạch', shortLabel: 'Click: + Đĩa T.Thạch' },
  { id: 'planet_moons', label: '+ Hành tinh Nhiều Mặt Trăng', shortLabel: 'Click: + Mặt Trăng' },
  { id: 'asteroid', label: '+ Cụm Thiên Thạch', shortLabel: 'Click: + Thiên thạch' },
  { id: 'dust_cloud', label: '+ Vùng Đám Mây Bụi', shortLabel: 'Click: + Mây bụi' },
  { id: 'blackhole', label: '+ Hố đen 1 Kinh điển', shortLabel: 'Click: + HĐ1' },
  { id: 'blackhole2', label: '+ Hố đen 2 Quasar', shortLabel: 'Click: + HĐ2' },
  { id: 'blackhole3', label: '+ Hố đen 3 Siêu thực', shortLabel: 'Click: + HĐ3' },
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

function BlackHoleHUDImpl({
  config,
  activePreset,
  selectedTarget,
  customCatalog,
  customPlanetCount,
  customBlackHoles,
  cinematicBlackHoles,
  multiBlackHoles,
  pendingPlacement,
  followingLabel,
  followingFleetId,
  absorbedCount,
  collisionCount,
  mergedCount,
  capturedCount,
  civCount,
  fleetCount,
  fleets,
  playerKills,
  playerPlanetsDestroyed,
  playerHp,
  playerMaxHp,
  playerLevel,
  playerMaxLevel,
  playerTierName,
  shipUpgradeNotice,
  playerEscortsAlive,
  playerEscortsMax,
  playerShieldHp,
  playerShieldMaxHp,
  playerShieldTier,
  playerShieldRecharging,
  playerEscortsEngaging,
  binaryMerged,
  explosionStatus,
  binaryStatus,
  dockCollapsed,
  onToggleDock,
  onSelectPreset,
  onFocusBody,
  onFocusFleet,
  onStopFollowing,
  onNudgeCamera,
  onChangeConfig,
  onTriggerPilotAttack,
  onStopPilotShip,
  onUpdateCustomBlackHole,
  onRemoveCustomBlackHole,
  onClearCustomBlackHoles,
  onDuplicateCinematicBh,
  onUpdateCinematicBh,
  onRemoveCinematicBh,
  onResetCinematicBhs,
  onAddMultiBlackHole,
  onRemoveMultiBlackHoleByStyle,
  onRemoveMultiBhById,
  onClearAllMultiBlackHoles,
  onConfirmPendingPlacement,
  onUnlockPendingPlacement,
  onCancelPendingPlacement,
  onResetMultiBhScope,
  onResetOrbits,
  onResetBinary,
  onSpawnStarSystem,
  onSpawnAsteroidDiskPlanet,
  onSpawnMultiMoonPlanet,
  onSpawnDustCloud,
  onChangeEvolutionBranch,
  onStepEvolutionStage,
  onClearCustomPlanets,
  onStartPlanetExplosion,
  onJumpExplosionStage,
  onRestoreExplodedPlanet,
  onPlacePlanetInTidalZone,
  onSelectCinematicShot,
  onResetAll,
  onCloseInspect,
  onChangePlayerShipDesign,
  stationDeployed = false,
  stationDestroyed = false,
  stationRelation = 'ally',
  stationLinkedActive = false,
  onChangeStationRelation,
  onEnterStation,
  onRebuildStation,
  playerJumpTelemetry,
  onPlayerJumpCommand,
  onCancelPlayerJump,
  onStartJumpPointPick,
  onGetJumpTargets,
  onLockNearestMagTarget,
  onClearMagTargetLock,
  onSelectMagTarget,
  pilotInspectZoom = 1.0,
  onSetPilotInspectZoom,
  onSetPilotInspectAutoSpin,
  onSetPilotInspectAngle,
  onSetPlayerShipLevel,
  onDesignOpenChange,
}: BlackHoleHUDProps) {
  const centralType: CentralBlackHoleType = config.centralBlackHoleType ?? 'bh3';
  const [activeTab, setActiveTab] = useState<DockTab>('disk');
  const [activeBhTarget, setActiveBhTarget] = useState<CentralBlackHoleType>(centralType);
  const [selectedBh3Id, setSelectedBh3Id] = useState<string>('blackhole3');
  const [multiBhDrawerOpen, setMultiBhDrawerOpen] = useState(false);
  const [selectedDetailBhId, setSelectedDetailBhId] = useState<string>('blackhole2');
  const [fleetMenuOpen, setFleetMenuOpen] = useState(false);
  const [pilotSlideOpen, setPilotSlideOpen] = useState(false);
  const [pilotPanelHidden, setPilotPanelHidden] = useState(false);
  const [shipDesignOpen, setShipDesignOpen] = useState(false);
  const [inspectAutoSpin, setInspectAutoSpin] = useState(false);
  const [pilotJumpMenuOpen, setPilotJumpMenuOpen] = useState(false);
  const [pilotJumpTargets, setPilotJumpTargets] = useState<JumpTargetOption[]>([]);
  const [pilotLockMenuOpen, setPilotLockMenuOpen] = useState(false);
  const [pilotLockTargets, setPilotLockTargets] = useState<JumpTargetOption[]>([]);
  const nudgeTimerRef = useRef<number | null>(null);
  const nudgeLastTsRef = useRef<number>(0);

  useEffect(() => {
    if (config.pilotMode) {
      setPilotPanelHidden(false);
      const raf = requestAnimationFrame(() => setPilotSlideOpen(true));
      return () => cancelAnimationFrame(raf);
    }
    setPilotSlideOpen(false);
    setShipDesignOpen(false);
    setInspectAutoSpin(false);
    onSetPilotInspectAutoSpin?.(false);
    return undefined;
  }, [config.pilotMode, onSetPilotInspectAutoSpin]);

  useEffect(() => {
    onDesignOpenChange?.(Boolean(config.pilotMode && shipDesignOpen));
    return () => onDesignOpenChange?.(false);
  }, [config.pilotMode, shipDesignOpen, onDesignOpenChange]);

  useEffect(() => {
    setActiveBhTarget(config.centralBlackHoleType ?? 'bh3');
  }, [config.centralBlackHoleType]);

  const selectCentralBlackHole = (nextType: CentralBlackHoleType) => {
    onChangeConfig((prev) => ({
      ...prev,
      centralBlackHoleType: nextType,
      ...(nextType === 'bh3' ? { bh3: { ...prev.bh3, visible: true }, bh3MoveMode: false } : {}),
    }));
    setActiveBhTarget(nextType);
    if (nextType === 'bh3') {
      setSelectedBh3Id('blackhole3');
    }
  };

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

  useEffect(() => {
    if (selectedTarget && (selectedTarget === 'blackhole3' || selectedTarget.startsWith('bh3_copy_'))) {
      setSelectedBh3Id(selectedTarget);
    }
    if (
      selectedTarget &&
      (selectedTarget === 'horizon' ||
        selectedTarget === 'blackhole2' ||
        selectedTarget === 'blackhole3' ||
        selectedTarget.startsWith('custom_bh_') ||
        selectedTarget.startsWith('bh3_copy_'))
    ) {
      setSelectedDetailBhId(selectedTarget);
    }
  }, [selectedTarget]);

  const activeBh3Summary =
    cinematicBlackHoles.find((b) => b.id === selectedBh3Id) ??
    cinematicBlackHoles.find((b) => b.isPrimary) ??
    cinematicBlackHoles[0] ??
    null;
  const activeBh3Cfg: BlackHole3Config = activeBh3Summary?.config ?? config.bh3;
  const activeBh3Id = activeBh3Summary?.id ?? 'blackhole3';
  const isBinaryCompanion = centralType !== 'bh2' && config.binaryBlackHole;
  const nonPrimaryBh3List = cinematicBlackHoles.filter((b) => !b.isPrimary);
  const nonPrimaryVisibleBh3Count = nonPrimaryBh3List.filter((b) => b.config.visible).length;

  const updateActiveBh3 = (patch: Partial<BlackHole3Config>) => {
    if (activeBh3Summary?.isPrimary || activeBh3Id === 'blackhole3') {
      onChangeConfig((prev) => ({
        ...prev,
        bh3: {
          ...prev.bh3,
          ...patch,
        },
      }));
    } else {
      onUpdateCinematicBh(activeBh3Id, patch);
    }
  };

  const updateSpecificBh3 = (id: string, patch: Partial<BlackHole3Config>) => {
    if (id === 'blackhole3') {
      onChangeConfig((prev) => ({
        ...prev,
        bh3: {
          ...prev.bh3,
          ...patch,
        },
      }));
    } else {
      onUpdateCinematicBh(id, patch);
    }
  };

  const stopCameraHold = () => {
    if (nudgeTimerRef.current !== null) {
      window.cancelAnimationFrame(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
  };

  const startCameraHold = (dir: CameraNudgeDirection) => {
    stopCameraHold();
    if (config.pilotMode && !dockCollapsed) {
      onToggleDock();
    }
    onNudgeCamera(dir, 0.35);
    nudgeLastTsRef.current = performance.now();
    const stepHold = (now: number) => {
      const dt = Math.min((now - nudgeLastTsRef.current) / 1000, 0.05);
      nudgeLastTsRef.current = now;
      if (dt > 0) {
        onNudgeCamera(dir, dt * 8.5);
      }
      nudgeTimerRef.current = window.requestAnimationFrame(stepHold);
    };
    nudgeTimerRef.current = window.requestAnimationFrame(stepHold);
  };

  useEffect(() => {
    window.addEventListener('blur', stopCameraHold);
    window.addEventListener('pointerup', stopCameraHold);
    window.addEventListener('pointercancel', stopCameraHold);
    return () => {
      stopCameraHold();
      window.removeEventListener('blur', stopCameraHold);
      window.removeEventListener('pointerup', stopCameraHold);
      window.removeEventListener('pointercancel', stopCameraHold);
    };
  }, []);

  const rawInspected: CelestialInfo | null = selectedTarget
    ? customCatalog[selectedTarget] ?? CELESTIAL_CATALOG[selectedTarget] ?? null
    : null;

  const inspected: CelestialInfo | null =
    selectedTarget === 'blackhole2' && rawInspected
      ? {
          ...rawInspected,
          metrics: [
            {
              label: 'Trạng thái',
              value:
                centralType === 'bh2'
                  ? 'Đang làm Hố đen Trung tâm'
                  : binaryMerged
                    ? 'Đã hợp nhất vào Hố đen Trung tâm'
                    : config.binaryBlackHole
                      ? config.bh2.interactionEnabled
                        ? `Tương tác (${config.bh2.interactionMode === 'inspiral' ? 'Xoắn ốc' : 'Đôi'})`
                        : 'Độc lập hoàn toàn'
                      : 'Đang tắt',
            },
            {
              label: 'Cỡ & Khối lượng',
              value: `${config.bh2.size.toFixed(2)}x · ${config.bh2.massRatio.toFixed(2)}M`,
            },
            {
              label: 'Tốc độ quay đĩa',
              value: `${config.bh2.diskRotationSpeed.toFixed(1)}x (${config.bh2.spinDirection >= 0 ? 'Thuận' : 'Nghịch'})`,
            },
            {
              label: 'Nhiệt độ đĩa',
              value: `${config.bh2.temperatureKelvin.toLocaleString('en-US')} K`,
            },
            {
              label: 'Tia phản lực cực',
              value: config.bh2.showJets ? 'Đang phát sáng' : 'Đang ẩn',
            },
            {
              label: 'Quỹ đạo BH2',
              value: `R ${config.bh2.orbitDistance.toFixed(0)} · Nghiêng ${config.bh2.orbitInclination.toFixed(0)}°`,
            },
          ],
        }
      : rawInspected;

  const activeFollowedFleet: FleetSummaryItem | null = followingFleetId
    ? fleets.find((f) => f.id === followingFleetId) ?? null
    : null;

  const activeCustomBh: CustomBlackHoleSettings | null =
    selectedTarget && selectedTarget.startsWith('custom_bh_')
      ? customBlackHoles.find((bh) => bh.id === selectedTarget) ?? null
      : null;

  const inspectedBh3: CinematicBlackHoleSummary | null =
    selectedTarget && (selectedTarget === 'blackhole3' || selectedTarget.startsWith('bh3_copy_'))
      ? cinematicBlackHoles.find((bh) => bh.id === selectedTarget) ?? null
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
      bh3MoveMode: mode === 'off' ? prev.bh3MoveMode : false,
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
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-2.5">
      {/* Top Row: Compact Header & Optional Inspect Readout */}
      <div className="flex items-start justify-between gap-2">
        <header
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="pointer-events-auto max-w-lg"
        >
          <h1
            className="text-sm sm:text-base font-semibold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Mô Hình 3D Vũ Trụ Hố Đen
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-stone-300/85">
            {config.bh3MoveMode ? (
              <span className="text-indigo-300">
                Di chuyển Hố đen 3: Kéo chuột vào HĐ3 để dời vị trí trong không gian 3D
              </span>
            ) : config.starMoveMode ? (
              <span className="text-sky-300">
                Di chuyển Sao: Kéo chuột để dời sao &amp; vệ tinh, xoay 360° quanh sao
              </span>
            ) : config.clickSpawnMode === 'planet' ? (
              <span className="text-amber-300">
                Click chuột trái vào vị trí bất kỳ để sinh hành tinh ngẫu nhiên (24 mẫu)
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
                Click chuột trái để tạo Hố đen 1 Kinh điển ({customBlackHoles.length}/8)
              </span>
            ) : config.clickSpawnMode === 'blackhole2' ? (
              <span className="text-cyan-300">
                Click chuột trái để tạo Hố đen 2 Quasar ({customBlackHoles.length}/8)
              </span>
            ) : config.clickSpawnMode === 'blackhole3' ? (
              <span className="text-indigo-300">
                Click chuột trái để tạo bản sao Hố đen 3 Siêu thực ({nonPrimaryBh3List.length}/7)
              </span>
            ) : config.clickSpawnMode === 'starsystem' ? (
              <span className="text-amber-300">
                Click chuột trái để tạo Hệ Sao ổn định (Sao chủ + 4-5 hành tinh)
              </span>
            ) : config.clickSpawnMode === 'dust_cloud' ? (
              <span className="text-amber-300">
                Click chuột trái để tạo Vùng Đám Mây Bụi bay tự do &amp; chịu lực hút hành tinh / hố đen
              </span>
            ) : config.pilotMode ? (
              <span className="text-amber-300">
                Lái Tàu (P): Shift tăng tốc · W/S lên/xuống · A/D trái/phải · X dừng · C tốc độ 1x–8x · V nhảy không gian · 1–5 vũ khí
              </span>
            ) : config.freeCameraMode ? (
              <span className="text-sky-300">
                Cam Tự Do (F): Kéo trái xoay 360° · Kéo phải/Shift di chuyển · Cuộn hoặc WASD/QE bay tự do
              </span>
            ) : (
              <>
                <span>{config.diskParticleCount.toLocaleString('vi-VN')} hạt đĩa</span>
                <span aria-hidden="true">·</span>
                <span>{enabledCount + customPlanetCount} thiên thể</span>
                {(isBinaryCompanion || customBlackHoles.length > 0 || nonPrimaryVisibleBh3Count > 0) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">
                      {1 + (isBinaryCompanion && !binaryMerged ? 1 : 0) + customBlackHoles.length + nonPrimaryVisibleBh3Count} Hố đen
                      {isBinaryCompanion && binaryMerged ? ' (HĐ Trung tâm+2 hợp nhất)' : ''}
                    </span>
                  </>
                )}
              </>
            )}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <div className="relative">
              <button
                type="button"
                onClick={() => setFleetMenuOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  fleetMenuOpen
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                    : 'border-white/15 bg-[#0c0a0e]/90 text-stone-200 hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                <Rocket className="h-2.5 w-2.5 text-cyan-300" />
                <span>Quan sát Hạm đội ({fleets.length})</span>
                <ChevronDown className="h-2.5 w-2.5 text-stone-400" />
              </button>

              {fleetMenuOpen && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onWheel={(e) => e.stopPropagation()}
                  className="cosmos-scroll absolute left-0 top-full z-30 mt-1 max-h-64 w-80 max-w-[88vw] overflow-y-auto rounded-lg border border-white/14 bg-[#0b090d]/96 p-2 shadow-2xl"
                >
                  {fleets.length === 0 ? (
                    <p className="px-2 py-1.5 text-[10px] text-stone-400">
                      Chưa có hạm đội nào đang bay. Hệ sao hoặc hành tinh có nền văn minh (20%) sẽ tự phóng hạm đội.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {fleets.map((fl) => (
                        <div
                          key={fl.id}
                          className={`rounded border px-2 py-1.5 transition-colors ${
                            followingFleetId === fl.id
                              ? 'border-cyan-400/70 bg-cyan-500/18'
                              : 'border-white/10 bg-white/4 hover:border-cyan-400/45 hover:bg-cyan-500/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onFocusFleet(fl.id);
                              setFleetMenuOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: fl.colorCss }}
                                  aria-hidden="true"
                                />
                                <span className="truncate text-[10px] font-semibold text-white">
                                  {fl.factionName}
                                </span>
                                <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.2 text-[9px] font-medium text-amber-200">
                                  Cấp {fl.civLevel}
                                </span>
                              </div>
                              <p className="truncate pl-3.5 text-[9px] text-stone-300/90">
                                {fl.shipClassLabel} · Đích: {fl.targetLabel}
                              </p>
                              {(fl.allyLabel || (fl.combatKills ?? 0) > 0) && (
                                <p className="truncate pl-3.5 text-[9px] text-sky-300/90">
                                  {fl.allyLabel ? `Đồng minh: ${fl.allyLabel}` : ''}
                                  {fl.allyLabel && (fl.combatKills ?? 0) > 0 ? ' · ' : ''}
                                  {(fl.combatKills ?? 0) > 0 ? `Hạ địch: ${fl.combatKills}` : ''}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] tabular-nums text-cyan-300">
                              {fl.shipCount} tàu
                            </span>
                          </button>

                          <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/8 pt-1 pl-3.5">
                            <span className="truncate text-[9px] text-stone-400">
                              Hành tinh gốc:{' '}
                              <strong className="font-medium text-stone-200">{fl.homeBodyLabel}</strong>
                            </span>
                            <button
                              type="button"
                              disabled={!fl.homeBodyAlive}
                              onClick={() => {
                                if (!fl.homeBodyAlive) return;
                                onFocusBody(fl.homeBodyId);
                                setFleetMenuOpen(false);
                              }}
                              className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-medium transition-colors ${
                                fl.homeBodyAlive
                                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-200 hover:border-sky-300 hover:bg-sky-500/30'
                                  : 'cursor-not-allowed border-white/10 bg-white/5 text-stone-500'
                              }`}
                            >
                              <Focus className="h-2.5 w-2.5" />
                              <span>{fl.homeBodyAlive ? 'Xem hành tinh chủ' : 'Đã hủy diệt'}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {followingLabel && (
              <>
                <span className="text-amber-300">
                  Theo dõi: <strong className="font-medium text-white">{followingLabel}</strong>
                  {activeFollowedFleet && (
                    <span className="ml-1.5 text-[10px] text-cyan-300">
                      · Cấp {activeFollowedFleet.civLevel} · {activeFollowedFleet.shipCount} tàu
                      {(activeFollowedFleet.combatKills ?? 0) > 0
                        ? ` · Hạ ${activeFollowedFleet.combatKills}`
                        : ''}
                      {activeFollowedFleet.allyLabel
                        ? ` · Đồng minh: ${activeFollowedFleet.allyLabel}`
                        : ''}
                    </span>
                  )}
                </span>
                {activeFollowedFleet && (
                  <button
                    type="button"
                    disabled={!activeFollowedFleet.homeBodyAlive}
                    onClick={() => {
                      if (activeFollowedFleet.homeBodyAlive) {
                        onFocusBody(activeFollowedFleet.homeBodyId);
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeFollowedFleet.homeBodyAlive
                        ? 'border-sky-400/50 bg-sky-500/18 text-sky-100 hover:border-sky-300 hover:bg-sky-500/30'
                        : 'cursor-not-allowed border-white/10 bg-white/5 text-stone-500'
                    }`}
                  >
                    <Focus className="h-2.5 w-2.5" />
                    <span>
                      {activeFollowedFleet.homeBodyAlive
                        ? `Hành tinh chủ: ${activeFollowedFleet.homeBodyLabel}`
                        : 'Hành tinh chủ đã hủy diệt'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStopFollowing}
                  className="inline-flex items-center gap-1 rounded border border-rose-400/45 bg-rose-500/18 px-2 py-0.5 text-[11px] font-medium text-rose-100 transition-colors hover:border-rose-300 hover:bg-rose-500/30 whitespace-nowrap shrink-0"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Dừng theo dõi</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPreset('reference')}
                  className="rounded border border-white/15 bg-[#0c0a0e]/90 px-2 py-0.5 text-[11px] text-stone-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  Góc nhìn mẫu
                </button>
              </>
            )}
          </div>
        </header>

        {inspected && (
          <aside
            aria-label="Thông số thiên thể đang chọn"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="cosmos-scroll pointer-events-auto max-h-[58vh] w-80 sm:w-[376px] max-w-[92vw] overflow-y-auto rounded-lg border border-white/12 bg-[#0c0a0e]/94 p-3 text-white shadow-2xl"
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
            {inspected.civName && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-sky-400/30 bg-sky-500/12 px-2.5 py-1.5 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: inspected.civColorHex ?? '#38bdf8' }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-sky-100">
                    {inspected.civName} (Cấp {inspected.civLevel ?? 1})
                  </span>
                </div>
                <span className="shrink-0 font-mono tabular-nums text-sky-300">
                  {inspected.civPower ?? 0} CP · {inspected.civPlanetsDestroyed ?? 0}/4
                </span>
              </div>
            )}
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

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Kích cỡ</span>
                  <input
                    type="range"
                    min={0.45}
                    max={5.0}
                    step={0.05}
                    value={activeCustomBh.size}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        size: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.size.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Lực hút</span>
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
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.gravityStrength.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Độ sáng</span>
                  <input
                    type="range"
                    min={0.1}
                    max={8.0}
                    step={0.1}
                    value={activeCustomBh.diskBrightness}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        diskBrightness: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                    {activeCustomBh.diskBrightness.toFixed(1)}
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Vùng sáng</span>
                  <input
                    type="range"
                    min={0.5}
                    max={3.5}
                    step={0.05}
                    value={activeCustomBh.diskGlowSize ?? 1.0}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        diskGlowSize: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                    {(activeCustomBh.diskGlowSize ?? 1.0).toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Số hạt</span>
                  <input
                    type="range"
                    min={5000}
                    max={140000}
                    step={5000}
                    value={activeCustomBh.diskParticleCount}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        diskParticleCount: parseInt(e.target.value, 10),
                      })
                    }
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                    {Math.round(activeCustomBh.diskParticleCount / 1000)}k
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2.5 text-[11px] text-stone-300">
                  <span className="w-20 shrink-0 whitespace-nowrap">Thấu kính</span>
                  <input
                    type="range"
                    min={0.2}
                    max={4.5}
                    step={0.05}
                    value={activeCustomBh.lensingIntensity}
                    onChange={(e) =>
                      onUpdateCustomBlackHole(activeCustomBh.id, {
                        lensingIntensity: parseFloat(e.target.value),
                      })
                    }
                    className="cosmos-slider min-w-0 flex-1"
                  />
                  <span className="w-11 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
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
                  {followingLabel && (
                    <button
                      type="button"
                      onClick={onStopFollowing}
                      className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-rose-400/45 bg-rose-500/15 px-2 text-[11px] font-medium text-rose-100 transition-colors hover:bg-rose-500/28 whitespace-nowrap"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>Dừng</span>
                    </button>
                  )}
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

            {inspectedBh3 && (
              <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!inspectedBh3.config.visible}
                    onClick={() => onFocusBody(inspectedBh3.id)}
                    className={`inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      inspectedBh3.config.visible
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        : 'cursor-not-allowed bg-white/8 text-stone-500'
                    }`}
                  >
                    <Focus className="h-3 w-3" />
                    <span>Quan sát 360°</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateSpecificBh3(inspectedBh3.id, { visible: !inspectedBh3.config.visible })
                    }
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      inspectedBh3.config.visible
                        ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-100 hover:bg-indigo-500/30'
                        : 'border-white/15 bg-white/8 text-stone-300 hover:bg-white/14'
                    }`}
                  >
                    {inspectedBh3.config.visible ? (
                      <>
                        <Eye className="h-3 w-3" />
                        <span>Đang hiện</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Đang ẩn</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={inspectedBh3.isPrimary && centralType === 'bh3'}
                    title={
                      inspectedBh3.isPrimary && centralType === 'bh3'
                        ? 'Hố đen trung tâm cố định tại tâm; chỉ dời được bản sao HĐ3'
                        : 'Bật/tắt kéo chuột để dời vị trí HĐ3'
                    }
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        bh3MoveMode: !prev.bh3MoveMode,
                        clickSpawnMode: !prev.bh3MoveMode ? 'off' : prev.clickSpawnMode,
                      }))
                    }
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      inspectedBh3.isPrimary && centralType === 'bh3'
                        ? 'cursor-not-allowed border-white/6 bg-white/4 text-stone-500'
                        : config.bh3MoveMode
                          ? 'border-sky-400 bg-sky-400 text-stone-950'
                          : 'border-white/14 bg-white/8 text-stone-200 hover:bg-white/14'
                    }`}
                  >
                    <Move className="h-3 w-3" />
                    <span>{config.bh3MoveMode ? 'Đang dời' : 'Dời'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const newId = onDuplicateCinematicBh(inspectedBh3.id);
                      if (newId) setSelectedBh3Id(newId);
                    }}
                    className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-indigo-400/45 bg-indigo-500/15 px-2 text-[11px] font-medium text-indigo-100 transition-colors hover:bg-indigo-500/28 whitespace-nowrap"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Sao chép</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBh3Id(inspectedBh3.id);
                      setActiveBhTarget('bh3');
                      setActiveTab('disk');
                      if (dockCollapsed) onToggleDock();
                    }}
                    className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-2 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-500/28 whitespace-nowrap"
                  >
                    <span>Chỉnh thông số</span>
                  </button>

                  {!inspectedBh3.isPrimary && (
                    <button
                      type="button"
                      onClick={() => onRemoveCinematicBh(inspectedBh3.id)}
                      className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/12 px-2 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/25 whitespace-nowrap"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>

                <p className="text-[10px] leading-snug text-stone-400">
                  Kéo chuột (khi bật Dời) hoặc <span className="font-mono text-stone-200">Shift+Kéo</span> để dời vị trí 3D.
                </p>
              </div>
            )}

            {!activeCustomBh && !inspectedBh3 && isFollowableSelection && (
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

                      {followingLabel && (
                        <button
                          type="button"
                          onClick={onStopFollowing}
                          title="Dừng theo dõi thiên thể"
                          className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-rose-400/45 bg-rose-500/15 px-2 text-[11px] font-medium text-rose-100 transition-colors hover:bg-rose-500/28 whitespace-nowrap shrink-0"
                        >
                          <Square className="h-2.5 w-2.5 fill-current" />
                          <span>Dừng theo dõi</span>
                        </button>
                      )}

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

                    {!isStarSelection && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeConfig((prev) => ({
                            ...prev,
                            planetExplosion: {
                              ...prev.planetExplosion,
                              targetBodyId: inspected.id,
                            },
                          }));
                          onStartPlanetExplosion(inspected.id, 1);
                        }}
                        className="inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-orange-400/50 bg-orange-500/18 px-2.5 text-[11px] font-medium text-orange-100 transition-colors hover:border-orange-300 hover:bg-orange-500/32 hover:text-white whitespace-nowrap"
                      >
                        <Flame className="h-3 w-3 text-orange-300" />
                        <span>Kích nổ hành tinh</span>
                      </button>
                    )}

                    {isStarSelection && (
                      <p className="text-[10px] leading-snug text-stone-400">
                        Kéo chuột hoặc <span className="font-mono text-stone-200">Shift+Kéo</span> để dời sao &amp; hệ hành tinh.
                      </p>
                    )}
                  </>
                )}

                {(inspected.canChooseEvolutionBranch ||
                  (inspected.singularityForm && inspected.singularityForm !== 'none')) && (
                  <div className="border-t border-white/8 pt-1.5">
                    {(() => {
                      const isSingularity = Boolean(
                        inspected.singularityForm && inspected.singularityForm !== 'none',
                      );
                      const maxCosmic = isSingularity ? 7000 : 2000;
                      const tierVal = inspected.singularityTier ?? 1;
                      const stageVal = inspected.evolutionStage ?? 0;
                      return (
                        <>
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="font-medium text-stone-300">
                              {isSingularity
                                ? inspected.singularityForm === 'mini_wh'
                                  ? 'Hố Trắng Tiến Hóa'
                                  : 'Hố Đen Tiến Hóa'
                                : 'Nhánh tiến hóa'}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title={isSingularity ? 'Giảm 1 bậc kỳ dị' : 'Giảm 1 cấp hình thái'}
                                aria-label={isSingularity ? 'Giảm 1 bậc kỳ dị' : 'Giảm 1 cấp tiến hóa'}
                                disabled={isSingularity ? tierVal <= 1 : stageVal <= 0}
                                onClick={() => onStepEvolutionStage(inspected.id, -1)}
                                className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/14 bg-white/8 text-stone-300 transition-colors hover:border-amber-400/50 hover:text-white disabled:opacity-35 disabled:pointer-events-none"
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </button>
                              <span className="font-mono tabular-nums text-amber-300">
                                {isSingularity ? `Bậc ${tierVal}/10` : `Cấp ${stageVal}/20`}
                              </span>
                              <button
                                type="button"
                                title={
                                  isSingularity
                                    ? 'Tiến hóa lên 1 bậc hố đen mới'
                                    : 'Tiến hóa lên 1 cấp hình thái mới'
                                }
                                aria-label={isSingularity ? 'Tăng 1 bậc kỳ dị' : 'Tăng 1 cấp tiến hóa'}
                                disabled={
                                  isSingularity
                                    ? tierVal >= 10
                                    : stageVal >= 20 && (inspected.cosmicMass ?? 0) < 2000
                                }
                                onClick={() => onStepEvolutionStage(inspected.id, 1)}
                                className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/14 bg-white/8 text-stone-300 transition-colors hover:border-amber-400/50 hover:text-white disabled:opacity-35 disabled:pointer-events-none"
                              >
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {typeof inspected.cosmicMass === 'number' && (
                            <div className="mb-1.5">
                              <div className="mb-0.5 flex items-center justify-between text-[10px] text-stone-400">
                                <span>
                                  {isSingularity
                                    ? `Tích tụ Kỳ dị (${tierVal}/10 bậc)`
                                    : stageVal >= 20
                                      ? 'Đủ Cấp 20 · Ngưỡng Hố Đen'
                                      : 'Cần Cấp 20 & 2000 M☉'}
                                </span>
                                <span className="font-mono tabular-nums text-sky-300">
                                  {inspected.cosmicMass}/{maxCosmic} M☉
                                </span>
                              </div>
                              <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full bg-amber-400 transition-all duration-200"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.round((inspected.cosmicMass / maxCosmic) * 100),
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {inspected.canChooseEvolutionBranch && (
                      <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: 'Tự động (Ngẫu nhiên)' },
                          { id: 'star', label: 'Sao Nhiệt Hạch' },
                          { id: 'crystal', label: 'Tinh Thể Băng' },
                          { id: 'void', label: 'Hư Không' },
                          { id: 'nebula', label: 'Tinh Vân Phản Quang' },
                          { id: 'chronos', label: 'Thời Không Lượng Tử' },
                          { id: 'solar_forge', label: 'Lò Rèn Thái Dương' },
                          { id: 'pulsar_forge', label: 'Sao Neutron Từ Trường' },
                          { id: 'bio_gaia', label: 'Cổ Thụ Sinh Quyển' },
                          { id: 'prism_matrix', label: 'Ma Trận Lăng Kính' },
                          { id: 'crimson_titan', label: 'Huyết Tinh Phản Vật Chất' },
                        ] as const
                      ).map((bOpt) => {
                        const isActive = (inspected.evolutionBranch ?? 'auto') === bOpt.id;
                        return (
                          <button
                            key={bOpt.id}
                            type="button"
                            onClick={() => onChangeEvolutionBranch(inspected.id, bOpt.id)}
                            className={`h-6.5 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap truncate ${
                              bOpt.id === 'auto' ? 'col-span-2' : ''
                            } ${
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
                    )}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Non-intrusive Top-Center Warship Visual Evolution Banner */}
      {config.pilotMode && shipUpgradeNotice && (
        <div className="pointer-events-none fixed left-1/2 top-14 z-20 -translate-x-1/2 rounded-md border border-cyan-400/65 bg-[#090d16]/94 px-3.5 py-1.5 text-center shadow-2xl">
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>Nâng Cấp Ngoại Hình · Cấp {shipUpgradeNotice.level}</span>
          </div>
          <p className="mt-0.5 font-mono text-xs font-bold tracking-wide text-stone-100">
            {shipUpgradeNotice.shipLabel} — Thế hệ {shipUpgradeNotice.roman}:{' '}
            <span className="text-amber-300">{shipUpgradeNotice.tierName}</span>
          </p>
        </div>
      )}

      {/* Compact Collapsible Bottom Control Dock, 3D Placement Confirm Bar & Detail Drawer */}
      <div
        className={`pointer-events-none flex flex-col ${
          config.pilotMode ? 'items-end' : 'items-center'
        }`}
      >
        <PlacementConfirmBar
          pendingPlacement={pendingPlacement}
          onConfirm={onConfirmPendingPlacement}
          onUnlock={onUnlockPendingPlacement}
          onCancel={onCancelPendingPlacement}
        />

        <MultiBlackHoleDetailDrawer
          open={activeTab === 'binary' && multiBhDrawerOpen && !dockCollapsed}
          config={config}
          customBlackHoles={customBlackHoles}
          cinematicBlackHoles={cinematicBlackHoles}
          multiBlackHoles={multiBlackHoles}
          selectedDetailBhId={selectedDetailBhId}
          onSelectDetailBhId={setSelectedDetailBhId}
          onClose={() => setMultiBhDrawerOpen(false)}
          onChangeConfig={onChangeConfig}
          onUpdateCustomBlackHole={onUpdateCustomBlackHole}
          onUpdateCinematicBh={onUpdateCinematicBh}
          onRemoveMultiBhById={onRemoveMultiBhById}
          onFocusBody={onFocusBody}
          onResetMultiBhScope={onResetMultiBhScope}
        />

        <div
          className={`pointer-events-none flex w-full flex-col gap-1.5 lg:flex-row lg:items-end ${
            config.pilotMode
              ? 'items-end justify-end'
              : 'max-w-[min(1440px,98vw)] items-center justify-center'
          }`}
        >
          {/* Collapsible Main Control Dock */}
          <div
            className={`pointer-events-none flex min-w-0 flex-col ${
              config.pilotMode ? 'items-end' : 'items-center'
            } ${dockCollapsed ? 'w-auto shrink-0' : 'w-full lg:flex-1'}`}
          >
            <button
              type="button"
              onClick={onToggleDock}
              className={`pointer-events-auto inline-flex h-6 items-center gap-1 rounded border border-white/14 bg-[#0b090d]/90 px-2 text-[10px] font-medium text-stone-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
                dockCollapsed ? 'mb-0' : 'mb-1'
              }`}
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3 w-3 text-amber-400" />
                  <span>Điều khiển (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3 text-amber-400" />
                  <span>Thu gọn (H)</span>
                </>
              )}
            </button>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              className={`pointer-events-auto grid w-full max-w-[min(1220px,100%)] transition-[grid-template-rows,opacity] duration-200 ease-out ${
                dockCollapsed
                  ? 'pointer-events-none grid-rows-[0fr] opacity-0'
                  : 'grid-rows-[1fr] opacity-100'
              }`}
            >
              <div className="overflow-hidden">
                <div className="cosmos-scroll max-h-[30vh] overflow-y-auto rounded-lg border border-white/14 bg-[#0b090d]/94 px-3.5 py-2 shadow-2xl">
            {/* Single-Row Dock Header: 8 Tabs + Speed + Graphics Quality + Click-Spawn + Playback */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
              <div className="flex flex-wrap items-center gap-0.5 rounded-md bg-white/6 p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('disk')}
                  className={`h-6 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'disk'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  Hố đen & Đĩa
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('spawn')}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'spawn'
                      ? 'bg-amber-500 text-stone-950'
                      : config.clickSpawnMode !== 'off'
                        ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Tạo thêm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bodies')}
                  className={`h-6 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'bodies'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  Hành tinh ({enabledCount + customPlanetCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('explosion')}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400 ${
                    activeTab === 'explosion'
                      ? 'bg-orange-500 text-stone-950 font-semibold'
                      : explosionStatus.active
                        ? 'bg-orange-500/25 text-orange-200 hover:bg-orange-500/35'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Flame className="h-2.5 w-2.5" />
                  <span>Nổ hành tinh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('camera')}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-400 ${
                    activeTab === 'camera'
                      ? 'bg-rose-500 text-white font-semibold'
                      : config.cinematicCamera.cinematicEnabled
                        ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Film className="h-2.5 w-2.5" />
                  <span>Camera & Đồ họa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('gravity')}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'gravity'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Magnet className="h-2.5 w-2.5" />
                  <span>Lực hút</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('binary')}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    activeTab === 'binary'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Orbit className="h-2.5 w-2.5" />
                  <span>Đa Hố đen</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <label className="inline-flex h-6 items-center gap-1.5 rounded border border-white/12 bg-white/6 px-2 text-[10px] text-stone-200 whitespace-nowrap shrink-0">
                  <span className="text-stone-300">Tốc độ xem</span>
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
                    aria-label="Tốc độ xem"
                    className="cosmos-slider w-16 sm:w-20"
                  />
                  <span className="w-9 text-right font-mono tabular-nums text-amber-300">
                    {config.speed.toFixed(2)}x
                  </span>
                </label>

                <select
                  aria-label="Mức chất lượng đồ họa"
                  value={config.graphicsQuality}
                  onChange={(e) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      graphicsQuality: e.target.value as GraphicsQualityTier,
                    }))
                  }
                  className="h-6 rounded border border-cyan-400/35 bg-[#121622] px-1.5 text-[10px] font-medium text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
                >
                  <option value="low">Đồ họa: Hiệu năng</option>
                  <option value="medium_high">Đồ họa: Trung bình cao</option>
                  <option value="high">Đồ họa: Cao</option>
                  <option value="ultra">Đồ họa: Siêu thực</option>
                </select>

                <select
                  aria-label="Chế độ click chuột trái"
                  value={config.clickSpawnMode}
                  onChange={(e) => setClickSpawnMode(e.target.value as ClickSpawnMode)}
                  className={`h-6 rounded border px-1.5 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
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
                  className="inline-flex h-6 items-center gap-1 rounded border border-white/12 bg-white/6 px-2 text-[10px] font-medium text-white transition-colors hover:bg-white/12 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {config.paused ? (
                    <>
                      <Play className="h-2.5 w-2.5 text-amber-400" />
                      <span>Chạy</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-2.5 w-2.5 text-amber-400" />
                      <span>Dừng</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onResetAll}
                  title="Đặt lại góc nhìn và tất cả thông số mặc định"
                  className="inline-flex h-6 items-center gap-1 rounded border border-white/12 bg-white/6 px-1.5 text-[10px] font-medium text-stone-300 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>Mặc định</span>
                </button>
              </div>
            </div>

            {/* Tab 1: Central Black Hole Switcher & Accretion Disk Controls */}
            {activeTab === 'disk' && (
              <div className="mt-2 flex flex-col gap-2">
                {/* Central Black Hole Switcher Bar (BH1 | BH2 | BH3) */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-2 py-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium text-stone-300">
                      Hố đen trung tâm:
                    </span>
                    {(
                      [
                        { id: 'bh1' as const, label: 'HĐ1 Kinh điển', dot: 'bg-amber-400', activeCls: 'border-amber-400/70 bg-amber-500/25 text-amber-100' },
                        { id: 'bh2' as const, label: 'HĐ2 Quasar', dot: 'bg-cyan-400', activeCls: 'border-cyan-400/70 bg-cyan-500/25 text-cyan-100' },
                        { id: 'bh3' as const, label: 'HĐ3 Siêu thực', dot: 'bg-indigo-300', activeCls: 'border-indigo-400/80 bg-indigo-500/30 text-indigo-100' },
                      ]
                    ).map((item) => {
                      const isCentral = centralType === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectCentralBlackHole(item.id)}
                          className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isCentral
                              ? item.activeCls
                              : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[10px] text-stone-400">
                    Bật kiểu nào sẽ thay thế trực tiếp tại tâm (0,0,0)
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-1.5">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/6 p-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveBhTarget('bh1')}
                      className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        activeBhTarget === 'bh1'
                          ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                          : 'text-stone-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      <span>Hố đen 1 (Kinh điển)</span>
                      <span
                        className={`rounded px-1 py-0.2 text-[9px] font-semibold ${
                          centralType === 'bh1'
                            ? 'bg-amber-400/25 text-amber-100'
                            : 'bg-white/10 text-stone-400'
                        }`}
                      >
                        {centralType === 'bh1' ? 'Trung tâm' : 'Tắt'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveBhTarget('bh2')}
                      className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                        activeBhTarget === 'bh2'
                          ? 'bg-cyan-500/25 text-cyan-100 ring-1 ring-cyan-400/50'
                          : 'text-stone-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full bg-cyan-400" />
                      <span>Hố đen 2 (Quasar)</span>
                      <span
                        className={`rounded px-1 py-0.2 text-[9px] font-semibold ${
                          centralType === 'bh2'
                            ? 'bg-cyan-400/30 text-cyan-100'
                            : config.binaryBlackHole && !binaryMerged
                              ? 'bg-cyan-400/20 text-cyan-200'
                              : 'bg-white/10 text-stone-400'
                        }`}
                      >
                        {centralType === 'bh2'
                          ? 'Trung tâm'
                          : binaryMerged
                            ? 'Đã hợp nhất'
                            : config.binaryBlackHole
                              ? 'Song hành'
                              : 'Tắt'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveBhTarget('bh3')}
                      className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                        activeBhTarget === 'bh3'
                          ? 'bg-indigo-500/28 text-indigo-100 ring-1 ring-indigo-400/60'
                          : 'text-stone-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full bg-indigo-300" />
                      <span>Hố đen 3 (Siêu thực)</span>
                      <span
                        className={`rounded px-1 py-0.2 text-[9px] font-semibold ${
                          centralType === 'bh3'
                            ? 'bg-indigo-400/30 text-indigo-100'
                            : activeBh3Cfg.visible
                              ? 'bg-indigo-400/20 text-indigo-200'
                              : 'bg-white/10 text-stone-400'
                        }`}
                      >
                        {centralType === 'bh3'
                          ? 'Trung tâm'
                          : activeBh3Summary?.isPrimary
                            ? 'Tắt'
                            : activeBh3Cfg.visible
                              ? 'Hiện'
                              : 'Ẩn'}
                      </span>
                    </button>
                  </div>

                  {activeBhTarget === 'bh1' && centralType !== 'bh1' && (
                    <button
                      type="button"
                      onClick={() => selectCentralBlackHole('bh1')}
                      className="inline-flex h-6 items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 text-[10px] font-medium text-amber-100 transition-colors hover:bg-amber-500/28 whitespace-nowrap shrink-0"
                    >
                      <Orbit className="h-2.5 w-2.5" />
                      <span>Đặt HĐ1 làm Trung tâm</span>
                    </button>
                  )}

                  {activeBhTarget === 'bh2' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {centralType === 'bh2' ? (
                        <span className="inline-flex h-6 items-center gap-1 rounded border border-cyan-400/60 bg-cyan-500/22 px-2 text-[10px] font-medium text-cyan-100 whitespace-nowrap shrink-0">
                          <Orbit className="h-2.5 w-2.5" />
                          <span>Đang làm Trung tâm</span>
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => selectCentralBlackHole('bh2')}
                            className="inline-flex h-6 items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/18 px-2 text-[10px] font-medium text-cyan-100 transition-colors hover:bg-cyan-500/30 whitespace-nowrap shrink-0"
                          >
                            <span>Đặt làm Trung tâm</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                binaryBlackHole: !prev.binaryBlackHole,
                              }))
                            }
                            className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              config.binaryBlackHole
                                ? 'border-cyan-400 bg-cyan-400 text-stone-950'
                                : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/14'
                            }`}
                          >
                            <Orbit className="h-2.5 w-2.5" />
                            <span>{config.binaryBlackHole ? 'Đang bật Song hành' : 'Bật Song hành'}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={centralType !== 'bh2' && (!config.binaryBlackHole || binaryMerged)}
                        onClick={() => onSelectPreset('blackhole2')}
                        className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          centralType !== 'bh2' && (!config.binaryBlackHole || binaryMerged)
                            ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                            : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
                        }`}
                      >
                        <Focus className="h-2.5 w-2.5" />
                        <span>Quan sát HĐ2</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            bh2: { ...DEFAULT_BH2_CONFIG },
                          }))
                        }
                        className="inline-flex h-6 items-center gap-1 rounded border border-white/14 bg-white/6 px-2 text-[10px] text-stone-300 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Mặc định HĐ2</span>
                      </button>
                    </div>
                  )}

                  {activeBhTarget === 'bh3' && (
                    <div className="flex flex-wrap items-center gap-1">
                      {activeBh3Summary?.isPrimary && centralType !== 'bh3' && (
                        <button
                          type="button"
                          onClick={() => selectCentralBlackHole('bh3')}
                          className="inline-flex h-6 items-center gap-1 rounded border border-indigo-400/60 bg-indigo-500/22 px-2 text-[10px] font-medium text-indigo-100 transition-colors hover:bg-indigo-500/35 whitespace-nowrap shrink-0"
                        >
                          <Orbit className="h-2.5 w-2.5" />
                          <span>Đặt làm Trung tâm</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateActiveBh3({ visible: !activeBh3Cfg.visible })}
                        className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          activeBh3Cfg.visible
                            ? 'border-indigo-400 bg-indigo-400 text-stone-950'
                            : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/14'
                        }`}
                      >
                        {activeBh3Cfg.visible ? (
                          <Eye className="h-2.5 w-2.5" />
                        ) : (
                          <EyeOff className="h-2.5 w-2.5" />
                        )}
                        <span>{activeBh3Cfg.visible ? 'Đang hiện' : 'Đang ẩn'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(activeBh3Summary?.isPrimary && centralType === 'bh3')}
                        title={
                          activeBh3Summary?.isPrimary && centralType === 'bh3'
                            ? 'Hố đen trung tâm cố định tại tâm; chỉ dời được các bản sao HĐ3 ngoài trung tâm'
                            : 'Kéo chuột để dời HĐ3 trong không gian 3D'
                        }
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            bh3MoveMode: !prev.bh3MoveMode,
                            clickSpawnMode: !prev.bh3MoveMode ? 'off' : prev.clickSpawnMode,
                          }))
                        }
                        className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          activeBh3Summary?.isPrimary && centralType === 'bh3'
                            ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                            : config.bh3MoveMode
                              ? 'border-sky-400 bg-sky-400 text-stone-950'
                              : 'border-white/14 bg-white/6 text-stone-200 hover:bg-white/14'
                        }`}
                      >
                        <Move className="h-2.5 w-2.5" />
                        <span>{config.bh3MoveMode ? 'Đang dời HĐ3' : 'Dời HĐ3'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const newId = onDuplicateCinematicBh(activeBh3Id);
                          if (newId) setSelectedBh3Id(newId);
                        }}
                        className="inline-flex h-6 items-center gap-1 rounded border border-indigo-400/45 bg-indigo-500/15 px-2 text-[10px] font-medium text-indigo-100 transition-colors hover:bg-indigo-500/28 whitespace-nowrap shrink-0"
                      >
                        <Copy className="h-2.5 w-2.5" />
                        <span>Sao chép</span>
                      </button>

                      <button
                        type="button"
                        disabled={!activeBh3Cfg.visible || (Boolean(activeBh3Summary?.isPrimary) && centralType !== 'bh3')}
                        onClick={() => onFocusBody(activeBh3Id)}
                        className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          !activeBh3Cfg.visible || (Boolean(activeBh3Summary?.isPrimary) && centralType !== 'bh3')
                            ? 'cursor-not-allowed border-white/6 bg-white/3 text-stone-500'
                            : 'border-amber-400/45 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                        }`}
                      >
                        <Focus className="h-2.5 w-2.5" />
                        <span>Quan sát HĐ3</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (activeBh3Id === 'blackhole3') {
                            updateActiveBh3({ ...DEFAULT_BH3_CONFIG });
                          } else {
                            onResetCinematicBhs();
                            setSelectedBh3Id('blackhole3');
                          }
                        }}
                        className="inline-flex h-6 items-center gap-1 rounded border border-white/14 bg-white/6 px-2 text-[10px] text-stone-300 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Mặc định HĐ3</span>
                      </button>

                      {activeBh3Summary && !activeBh3Summary.isPrimary && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveCinematicBh(activeBh3Summary.id);
                            setSelectedBh3Id('blackhole3');
                          }}
                          className="inline-flex h-6 items-center gap-1 rounded border border-rose-500/40 bg-rose-500/14 px-2 text-[10px] text-rose-200 transition-colors hover:bg-rose-500/26 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                          <span>Xóa bản sao</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {activeBhTarget === 'bh3' && cinematicBlackHoles.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1 border-b border-white/8 pb-1">
                    <span className="mr-0.5 text-[10px] text-stone-400">Đối tượng đang chỉnh:</span>
                    {cinematicBlackHoles.map((bh3) => {
                      const active = bh3.id === activeBh3Id;
                      return (
                        <button
                          key={bh3.id}
                          type="button"
                          onClick={() => {
                            setSelectedBh3Id(bh3.id);
                            onFocusBody(bh3.id);
                          }}
                          className={`inline-flex h-5.5 items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                              : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
                          }`}
                        >
                          <span>{bh3.isPrimary ? 'HĐ3 Chính' : bh3.label.replace('Hố Đen 3 · ', '')}</span>
                          {!bh3.config.visible && <span className="text-[9px] text-stone-500">(Ẩn)</span>}
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeBhTarget === 'bh1' ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/6 p-0.5">
                        {CORE_CAMERA_PRESETS.map((preset) => {
                          const isActive =
                            activePreset === preset.id && !followingLabel && !config.freeCameraMode;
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
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              freeCameraMode: !prev.freeCameraMode,
                            }))
                          }
                          className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            config.freeCameraMode
                              ? 'bg-sky-400 text-stone-950'
                              : 'text-stone-300 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          <Compass className="h-3 w-3" />
                          <span>Cam tự do (F)</span>
                        </button>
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

                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 xl:grid-cols-6">

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Quay đĩa HĐ</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {config.diskRotationSpeed.toFixed(1)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={15.0}
                          step={0.1}
                          value={config.diskRotationSpeed}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, diskRotationSpeed: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {config.diskBrightness.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={8.0}
                          step={0.1}
                          value={config.diskBrightness}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, diskBrightness: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vùng sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {(config.diskGlowSize ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={3.5}
                          step={0.05}
                          value={config.diskGlowSize ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, diskGlowSize: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Số hạt đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {Math.round(config.diskParticleCount / 1000)}k
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10000}
                          max={350000}
                          step={10000}
                          value={config.diskParticleCount}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            onChangeConfig((prev) => ({ ...prev, diskParticleCount: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Cỡ Hố đen</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {config.blackHoleSize.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={5.0}
                          step={0.05}
                          value={config.blackHoleSize}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, blackHoleSize: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Thấu kính</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {config.lensingIntensity.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={4.5}
                          step={0.05}
                          value={config.lensingIntensity}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, lensingIntensity: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Cường độ đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {(config.diskIntensity ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.0}
                          step={0.05}
                          value={config.diskIntensity ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, diskIntensity: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Phát sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {(config.glowIntensity ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.5}
                          step={0.05}
                          value={config.glowIntensity ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, glowIntensity: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Bẻ cong sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {(config.lightBending ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={3.5}
                          step={0.05}
                          value={config.lightBending ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, lightBending: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tương phản</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {(config.contrast ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={2.2}
                          step={0.05}
                          value={config.contrast ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeConfig((prev) => ({ ...prev, contrast: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Nhiệt độ plasma</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-amber-300">
                            {((config.temperatureKelvin ?? 8500) / 1000).toFixed(1)}kK
                          </span>
                        </div>
                        <input
                          type="range"
                          min={3500}
                          max={45000}
                          step={500}
                          value={config.temperatureKelvin ?? 8500}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            onChangeConfig((prev) => ({ ...prev, temperatureKelvin: val }));
                          }}
                          className="cosmos-slider w-full"
                        />
                      </label>
                    </div>

                    {/* 5-Channel Black Hole & Disk Color Customization */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                      {[
                        { key: 'blackHoleColor' as const, label: 'Màu hố đen' },
                        { key: 'diskColor' as const, label: 'Màu đĩa' },
                        { key: 'diskGlowColor' as const, label: 'Vùng sáng đĩa' },
                        { key: 'lensingColor' as const, label: 'Thấu kính' },
                        { key: 'diskParticleColor' as const, label: 'Hạt đĩa' },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-1.5 rounded border border-white/12 bg-white/5 px-2 py-1 text-[10px] text-stone-200 hover:bg-white/10 cursor-pointer transition-colors"
                        >
                          <input
                            type="color"
                            value={config[item.key]}
                            onChange={(e) => {
                              const hex = e.target.value;
                              onChangeConfig((prev) => ({ ...prev, [item.key]: hex }));
                            }}
                            className="h-4 w-5 shrink-0 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                          />
                          <span className="whitespace-nowrap">{item.label}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            blackHoleColor: '#000000',
                            diskColor: '#ffffff',
                            diskGlowColor: '#ffffff',
                            lensingColor: '#ffffff',
                            diskParticleColor: '#ffffff',
                          }))
                        }
                        className="ml-auto h-6 shrink-0 rounded border border-white/14 bg-white/6 px-2 text-[10px] text-stone-300 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap"
                      >
                        Màu mặc định
                      </button>
                    </div>
                  </>
                ) : activeBhTarget === 'bh2' ? (
                  <>
                    {/* BH2 Quasar Feature Toggles */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {[
                          { key: 'dopplerBeaming' as const, label: 'Doppler' },
                          { key: 'showDisk' as const, label: 'Đĩa bồi tụ' },
                          { key: 'showLensing' as const, label: 'Thấu kính' },
                          { key: 'showJets' as const, label: 'Tia cực' },
                          { key: 'showDustShroud' as const, label: 'Khí bụi' },
                          { key: 'showSpacetimeWarp' as const, label: 'Không-thời gian' },
                        ].map((toggle) => {
                          const active = config.bh2[toggle.key];
                          return (
                            <button
                              key={toggle.key}
                              type="button"
                              onClick={() => updateBh2({ [toggle.key]: !active })}
                              className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                                active
                                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                                  : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                              }`}
                            >
                              {toggle.label}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() =>
                            updateBh2({ spinDirection: config.bh2.spinDirection >= 0 ? -1 : 1 })
                          }
                          className="h-6.5 rounded-md border border-violet-400/50 bg-violet-500/18 px-2 text-[11px] font-medium text-violet-100 transition-colors hover:bg-violet-500/30 whitespace-nowrap shrink-0"
                        >
                          Xoay: {config.bh2.spinDirection >= 0 ? 'Thuận' : 'Nghịch'}
                        </button>

                        {centralType !== 'bh2' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateBh2({ interactionEnabled: !config.bh2.interactionEnabled })
                            }
                            className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              config.bh2.interactionEnabled
                                ? 'border-violet-400 bg-violet-500/25 text-violet-100'
                                : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                            }`}
                          >
                            {config.bh2.interactionEnabled ? 'Tương tác hấp dẫn đôi' : 'Độc lập hoàn toàn'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 18 Independent BH2 Quasar Parameters */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 xl:grid-cols-6">
                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tốc độ HĐ2</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.timeScale.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={4.0}
                          step={0.05}
                          value={config.bh2.timeScale}
                          onChange={(e) => updateBh2({ timeScale: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Quay đĩa HĐ2</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.diskRotationSpeed.toFixed(1)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={15.0}
                          step={0.1}
                          value={config.bh2.diskRotationSpeed}
                          onChange={(e) =>
                            updateBh2({ diskRotationSpeed: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.diskBrightness.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={8.0}
                          step={0.1}
                          value={config.bh2.diskBrightness}
                          onChange={(e) =>
                            updateBh2({ diskBrightness: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vùng sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.diskGlowSize.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={3.5}
                          step={0.05}
                          value={config.bh2.diskGlowSize}
                          onChange={(e) => updateBh2({ diskGlowSize: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ dày đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.diskThickness.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={3.0}
                          step={0.05}
                          value={config.bh2.diskThickness}
                          onChange={(e) => updateBh2({ diskThickness: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Số hạt đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {Math.round(config.bh2.diskParticleCount / 1000)}k
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10000}
                          max={250000}
                          step={10000}
                          value={config.bh2.diskParticleCount}
                          onChange={(e) =>
                            updateBh2({ diskParticleCount: parseInt(e.target.value, 10) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Cỡ Hố đen 2</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.size.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={5.0}
                          step={0.05}
                          value={config.bh2.size}
                          onChange={(e) => updateBh2({ size: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Khối lượng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.massRatio.toFixed(2)}M
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.25}
                          max={2.5}
                          step={0.05}
                          value={config.bh2.massRatio}
                          onChange={(e) => updateBh2({ massRatio: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Lực hấp dẫn</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.gravityStrength.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={4.5}
                          step={0.05}
                          value={config.bh2.gravityStrength}
                          onChange={(e) =>
                            updateBh2({ gravityStrength: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tốc độ hút</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.suctionSpeed.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={2.5}
                          step={0.05}
                          value={config.bh2.suctionSpeed}
                          onChange={(e) => updateBh2({ suctionSpeed: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Biến dạng K-TG</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.spacetimeWarp.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={3.0}
                          step={0.05}
                          value={config.bh2.spacetimeWarp}
                          onChange={(e) => updateBh2({ spacetimeWarp: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Nhiệt độ đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {Math.round(config.bh2.temperatureKelvin / 1000)}kK
                          </span>
                        </div>
                        <input
                          type="range"
                          min={6000}
                          max={45000}
                          step={500}
                          value={config.bh2.temperatureKelvin}
                          onChange={(e) =>
                            updateBh2({ temperatureKelvin: parseInt(e.target.value, 10) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Thấu kính</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.lensingIntensity.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={4.5}
                          step={0.05}
                          value={config.bh2.lensingIntensity}
                          onChange={(e) =>
                            updateBh2({ lensingIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Khoảng cách</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {config.bh2.orbitDistance.toFixed(0)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={95}
                          step={1}
                          value={config.bh2.orbitDistance}
                          onChange={(e) => updateBh2({ orbitDistance: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Cường độ đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {(config.bh2.diskIntensity ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.0}
                          step={0.05}
                          value={config.bh2.diskIntensity ?? 1.0}
                          onChange={(e) =>
                            updateBh2({ diskIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Phát sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {(config.bh2.glowIntensity ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.5}
                          step={0.05}
                          value={config.bh2.glowIntensity ?? 1.0}
                          onChange={(e) =>
                            updateBh2({ glowIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Bẻ cong sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {(config.bh2.lightBending ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={3.5}
                          step={0.05}
                          value={config.bh2.lightBending ?? 1.0}
                          onChange={(e) =>
                            updateBh2({ lightBending: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tương phản</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-cyan-300">
                            {(config.bh2.contrast ?? 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={2.2}
                          step={0.05}
                          value={config.bh2.contrast ?? 1.0}
                          onChange={(e) => updateBh2({ contrast: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>
                    </div>

                    {/* 6-Channel Quasar Color Customization */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                      {[
                        { key: 'blackHoleColor' as const, label: 'Lõi HĐ2' },
                        { key: 'diskColor' as const, label: 'Đĩa Plasma' },
                        { key: 'diskGlowColor' as const, label: 'Vùng sáng' },
                        { key: 'lensingColor' as const, label: 'Thấu kính' },
                        { key: 'diskParticleColor' as const, label: 'Hạt đĩa' },
                        { key: 'jetColor' as const, label: 'Tia cực' },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-1.5 rounded border border-cyan-400/20 bg-cyan-500/6 px-2 py-1 text-[10px] text-stone-200 hover:bg-cyan-500/12 cursor-pointer transition-colors"
                        >
                          <input
                            type="color"
                            value={config.bh2[item.key]}
                            onChange={(e) => updateBh2({ [item.key]: e.target.value })}
                            className="h-4 w-5 shrink-0 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                          />
                          <span className="whitespace-nowrap">{item.label}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateBh2({
                            blackHoleColor: DEFAULT_BH2_CONFIG.blackHoleColor,
                            diskColor: DEFAULT_BH2_CONFIG.diskColor,
                            diskGlowColor: DEFAULT_BH2_CONFIG.diskGlowColor,
                            lensingColor: DEFAULT_BH2_CONFIG.lensingColor,
                            diskParticleColor: DEFAULT_BH2_CONFIG.diskParticleColor,
                            jetColor: DEFAULT_BH2_CONFIG.jetColor,
                          })
                        }
                        className="ml-auto h-6 shrink-0 rounded border border-cyan-400/25 bg-cyan-500/10 px-2 text-[10px] text-cyan-100 transition-colors hover:bg-cyan-500/20 whitespace-nowrap"
                      >
                        Màu Quasar mặc định
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* BH3 Ultra-Realistic Feature Toggles */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveBh3({ dopplerBeaming: !activeBh3Cfg.dopplerBeaming })
                          }
                          className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            activeBh3Cfg.dopplerBeaming
                              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                              : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                          }`}
                        >
                          Doppler
                        </button>

                        {(
                          [
                            { key: 'showDisk' as const, label: 'Đĩa bồi tụ' },
                            { key: 'showLensing' as const, label: 'Thấu kính' },
                            { key: 'showJets' as const, label: 'Tia cực' },
                            { key: 'showDustShroud' as const, label: 'Khí bụi' },
                          ] as const
                        ).map((toggle) => {
                          const active = activeBh3Cfg[toggle.key] ?? (toggle.key !== 'showJets');
                          return (
                            <button
                              key={toggle.key}
                              type="button"
                              onClick={() => updateActiveBh3({ [toggle.key]: !active })}
                              aria-pressed={active}
                              className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                                active
                                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                                  : 'border-white/10 bg-white/5 text-stone-400 hover:text-white'
                              }`}
                            >
                              {toggle.label}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() =>
                            updateActiveBh3({ spinDirection: activeBh3Cfg.spinDirection >= 0 ? -1 : 1 })
                          }
                          className="h-6.5 rounded-md border border-violet-400/50 bg-violet-500/18 px-2 text-[11px] font-medium text-violet-100 transition-colors hover:bg-violet-500/30 whitespace-nowrap shrink-0"
                        >
                          Xoay: {activeBh3Cfg.spinDirection >= 0 ? 'Thuận' : 'Nghịch'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updateActiveBh3({ interactionEnabled: !activeBh3Cfg.interactionEnabled })
                          }
                          className={`h-6.5 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            activeBh3Cfg.interactionEnabled
                              ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                              : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                          }`}
                        >
                          {activeBh3Cfg.interactionEnabled
                            ? 'Tương tác vật lý (Đang bật)'
                            : 'Độc lập hoàn toàn'}
                        </button>
                      </div>
                    </div>

                    {/* Full BH3 Physical, Optical, Aesthetic & 3D Transform Controls */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 xl:grid-cols-6">
                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Kích thước</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.size.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.35}
                          max={5.0}
                          step={0.05}
                          value={activeBh3Cfg.size}
                          onChange={(e) => updateActiveBh3({ size: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Khối lượng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.massRatio.toFixed(2)}M
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.25}
                          max={3.0}
                          step={0.05}
                          value={activeBh3Cfg.massRatio}
                          onChange={(e) => updateActiveBh3({ massRatio: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Lực hấp dẫn</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.gravityStrength.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={5.0}
                          step={0.05}
                          value={activeBh3Cfg.gravityStrength}
                          onChange={(e) =>
                            updateActiveBh3({ gravityStrength: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ xoáy đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.swirlIntensity.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.0}
                          step={0.05}
                          value={activeBh3Cfg.swirlIntensity}
                          onChange={(e) =>
                            updateActiveBh3({ swirlIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tốc độ quay</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.diskRotationSpeed.toFixed(1)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={15.0}
                          step={0.1}
                          value={activeBh3Cfg.diskRotationSpeed}
                          onChange={(e) =>
                            updateActiveBh3({ diskRotationSpeed: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Cường độ đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.diskIntensity.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.0}
                          step={0.05}
                          value={activeBh3Cfg.diskIntensity}
                          onChange={(e) =>
                            updateActiveBh3({ diskIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Nhiệt độ plasma</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {Math.round(activeBh3Cfg.temperatureKelvin / 1000)}kK
                          </span>
                        </div>
                        <input
                          type="range"
                          min={3500}
                          max={45000}
                          step={500}
                          value={activeBh3Cfg.temperatureKelvin}
                          onChange={(e) =>
                            updateActiveBh3({ temperatureKelvin: parseInt(e.target.value, 10) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.diskBrightness.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={8.0}
                          step={0.1}
                          value={activeBh3Cfg.diskBrightness}
                          onChange={(e) =>
                            updateActiveBh3({ diskBrightness: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vùng sáng đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.diskGlowSize.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={3.5}
                          step={0.05}
                          value={activeBh3Cfg.diskGlowSize}
                          onChange={(e) =>
                            updateActiveBh3({ diskGlowSize: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Phát sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.glowIntensity.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={3.5}
                          step={0.05}
                          value={activeBh3Cfg.glowIntensity}
                          onChange={(e) =>
                            updateActiveBh3({ glowIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Bẻ cong sáng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.lightBending.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={3.5}
                          step={0.05}
                          value={activeBh3Cfg.lightBending}
                          onChange={(e) =>
                            updateActiveBh3({ lightBending: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Thấu kính</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.lensingIntensity.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={4.5}
                          step={0.05}
                          value={activeBh3Cfg.lensingIntensity}
                          onChange={(e) =>
                            updateActiveBh3({ lensingIntensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Mật độ bụi</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.dustDensity.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={2.5}
                          step={0.05}
                          value={activeBh3Cfg.dustDensity}
                          onChange={(e) =>
                            updateActiveBh3({ dustDensity: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Độ mờ mềm</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.blurSoftness.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.3}
                          max={2.5}
                          step={0.05}
                          value={activeBh3Cfg.blurSoftness}
                          onChange={(e) =>
                            updateActiveBh3({ blurSoftness: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Tương phản</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.contrast.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={2.2}
                          step={0.05}
                          value={activeBh3Cfg.contrast}
                          onChange={(e) =>
                            updateActiveBh3({ contrast: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Góc nghiêng</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.tiltAngle.toFixed(0)}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={1}
                          value={activeBh3Cfg.tiltAngle}
                          onChange={(e) =>
                            updateActiveBh3({ tiltAngle: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Góc Roll</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.rollAngle.toFixed(0)}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={1}
                          value={activeBh3Cfg.rollAngle}
                          onChange={(e) =>
                            updateActiveBh3({ rollAngle: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Xoay trục Yaw</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.yawAngle.toFixed(0)}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={2}
                          value={activeBh3Cfg.yawAngle}
                          onChange={(e) =>
                            updateActiveBh3({ yawAngle: parseFloat(e.target.value) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Số hạt đĩa</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {Math.round(activeBh3Cfg.diskParticleCount / 1000)}k
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10000}
                          max={200000}
                          step={10000}
                          value={activeBh3Cfg.diskParticleCount}
                          onChange={(e) =>
                            updateActiveBh3({ diskParticleCount: parseInt(e.target.value, 10) })
                          }
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vị trí X</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.posX.toFixed(0)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-250}
                          max={250}
                          step={1}
                          value={activeBh3Cfg.posX}
                          onChange={(e) => updateActiveBh3({ posX: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vị trí Y</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.posY.toFixed(0)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-150}
                          max={150}
                          step={1}
                          value={activeBh3Cfg.posY}
                          onChange={(e) => updateActiveBh3({ posY: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>

                      <label className="flex min-w-0 flex-col gap-1 text-[11px] text-stone-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">Vị trí Z</span>
                          <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-indigo-200">
                            {activeBh3Cfg.posZ.toFixed(0)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-250}
                          max={250}
                          step={1}
                          value={activeBh3Cfg.posZ}
                          onChange={(e) => updateActiveBh3({ posZ: parseFloat(e.target.value) })}
                          className="cosmos-slider w-full"
                        />
                      </label>
                    </div>

                    {/* 6-Channel BH3 Color Customization */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                      {[
                        { key: 'blackHoleColor' as const, label: 'Lõi HĐ3' },
                        { key: 'diskColor' as const, label: 'Đĩa Plasma' },
                        { key: 'diskGlowColor' as const, label: 'Vùng sáng' },
                        { key: 'lensingColor' as const, label: 'Thấu kính' },
                        { key: 'diskParticleColor' as const, label: 'Hạt đĩa' },
                        { key: 'spaceTintColor' as const, label: 'Nền Navy' },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-1.5 rounded border border-white/12 bg-white/5 px-2 py-1 text-[10px] text-stone-200 hover:bg-white/10 cursor-pointer transition-colors"
                        >
                          <input
                            type="color"
                            value={activeBh3Cfg[item.key]}
                            onChange={(e) => updateActiveBh3({ [item.key]: e.target.value })}
                            className="h-4 w-5 shrink-0 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                          />
                          <span className="whitespace-nowrap">{item.label}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveBh3({
                            blackHoleColor: DEFAULT_BH3_CONFIG.blackHoleColor,
                            diskColor: DEFAULT_BH3_CONFIG.diskColor,
                            diskGlowColor: DEFAULT_BH3_CONFIG.diskGlowColor,
                            lensingColor: DEFAULT_BH3_CONFIG.lensingColor,
                            diskParticleColor: DEFAULT_BH3_CONFIG.diskParticleColor,
                            spaceTintColor: DEFAULT_BH3_CONFIG.spaceTintColor,
                          })
                        }
                        className="ml-auto h-6 shrink-0 rounded border border-indigo-400/30 bg-indigo-500/12 px-2 text-[10px] text-indigo-100 transition-colors hover:bg-indigo-500/24 whitespace-nowrap"
                      >
                        Màu mặc định
                      </button>
                    </div>
                  </>
                )}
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
                    <button
                      type="button"
                      title="Bật/tắt đường quỹ đạo bay của các hành tinh"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          showOrbitPath: !prev.showOrbitPath,
                        }))
                      }
                      className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.showOrbitPath
                          ? 'border-amber-400/70 bg-amber-400/20 text-amber-100'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/14 hover:text-white'
                      }`}
                    >
                      <Orbit className="h-3 w-3 shrink-0" />
                      <span>Quỹ đạo: {config.showOrbitPath ? 'Bật' : 'Tắt'}</span>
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
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          autoSpawnEnabled: !prev.autoSpawnEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.autoSpawnEnabled
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Sinh tự do: {config.autoSpawnEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      title="Bật/tắt sinh các nền văn minh mới trên hành tinh"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          spawnCivilizationsEnabled: !prev.spawnCivilizationsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.spawnCivilizationsEnabled
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Văn minh: {config.spawnCivilizationsEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <label className="inline-flex h-6.5 items-center gap-1.5 rounded-md border border-emerald-400/25 bg-emerald-500/8 px-2 text-[10px] text-emerald-100 whitespace-nowrap shrink-0">
                      <span>Tỉ lệ</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round((config.civSpawnChance ?? 0.2) * 100)}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            civSpawnChance: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-16 accent-emerald-400"
                      />
                      <span className="font-mono tabular-nums w-7 text-right">
                        {Math.round((config.civSpawnChance ?? 0.2) * 100)}%
                      </span>
                    </label>

                    <button
                      type="button"
                      title="Bật/tắt sinh các hạm đội tàu chiến mới"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          spawnFleetsEnabled: !prev.spawnFleetsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.spawnFleetsEnabled
                          ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Hạm đội: {config.spawnFleetsEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      title="Tự động tạo ngoại hình và vai trò đa dạng cho các hạm đội AI mới"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          fleetDiverseDesignsEnabled: !prev.fleetDiverseDesignsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        config.fleetDiverseDesignsEnabled
                          ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Mẫu đa dạng: {config.fleetDiverseDesignsEnabled ? 'Bật' : 'Tắt'}</span>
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
                    <span aria-hidden="true">·</span>
                    <span>
                      Văn minh: <strong className="text-emerald-300">{civCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Hạm đội: <strong className="text-cyan-300">{fleetCount}</strong>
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
              <MultiBlackHoleTab
                config={config}
                centralType={centralType}
                binaryMerged={binaryMerged}
                binaryStatus={binaryStatus}
                customBlackHoles={customBlackHoles}
                cinematicBlackHoles={cinematicBlackHoles}
                multiBlackHoles={multiBlackHoles}
                drawerOpen={multiBhDrawerOpen}
                selectedDetailBhId={selectedDetailBhId}
                onToggleDrawer={() => setMultiBhDrawerOpen((prev) => !prev)}
                onSelectDetailBhId={(id) => setSelectedDetailBhId(id)}
                onChangeConfig={onChangeConfig}
                onSelectPreset={(preset) => onSelectPreset(preset)}
                onFocusBody={onFocusBody}
                onAddMultiBlackHole={onAddMultiBlackHole}
                onRemoveMultiBlackHoleByStyle={onRemoveMultiBlackHoleByStyle}
                onClearAllMultiBlackHoles={onClearAllMultiBlackHoles}
                onSetClickSpawnMode={setClickSpawnMode}
                onResetMultiBhScope={onResetMultiBhScope}
                onResetBinary={onResetBinary}
              />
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
                      { id: 'dust_cloud', label: '+ Mây bụi' },
                      { id: 'blackhole', label: '+ HĐ1 Kinh điển' },
                      { id: 'blackhole2', label: '+ HĐ2 Quasar' },
                      { id: 'blackhole3', label: '+ HĐ3 Siêu thực' },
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
                    <button
                      type="button"
                      onClick={onSpawnDustCloud}
                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-purple-400/55 bg-purple-500/18 px-2 text-[11px] font-medium text-purple-200 transition-colors hover:bg-purple-500/30 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Vùng Đám mây bụi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          autoSpawnEnabled: !prev.autoSpawnEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.autoSpawnEnabled
                          ? 'border-cyan-400 bg-cyan-500/22 text-cyan-100'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Tự động sinh tự do: {config.autoSpawnEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      title="Bật/tắt sinh các nền văn minh mới trên hành tinh"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          spawnCivilizationsEnabled: !prev.spawnCivilizationsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.spawnCivilizationsEnabled
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Văn minh: {config.spawnCivilizationsEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <label className="inline-flex h-6.5 items-center gap-1.5 rounded-md border border-emerald-400/25 bg-emerald-500/8 px-2 text-[10px] text-emerald-100 whitespace-nowrap shrink-0">
                      <span>Tỉ lệ văn minh</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round((config.civSpawnChance ?? 0.2) * 100)}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            civSpawnChance: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-20 accent-emerald-400"
                      />
                      <span className="font-mono tabular-nums w-7 text-right">
                        {Math.round((config.civSpawnChance ?? 0.2) * 100)}%
                      </span>
                    </label>

                    <button
                      type="button"
                      title="Bật/tắt sinh các hạm đội tàu chiến mới"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          spawnFleetsEnabled: !prev.spawnFleetsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.spawnFleetsEnabled
                          ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Hạm đội: {config.spawnFleetsEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>

                    <button
                      type="button"
                      title="Tự động tạo ngoại hình và vai trò đa dạng cho các hạm đội AI mới"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          fleetDiverseDesignsEnabled: !prev.fleetDiverseDesignsEnabled,
                        }))
                      }
                      className={`inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.fleetDiverseDesignsEnabled
                          ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12'
                      }`}
                    >
                      <span>Mẫu đa dạng: {config.fleetDiverseDesignsEnabled ? 'Bật' : 'Tắt'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono tabular-nums text-stone-400 whitespace-nowrap">
                      Văn minh: <strong className="text-emerald-300">{civCount}</strong> · Hạm đội:{' '}
                      <strong className="text-cyan-300">{fleetCount}</strong>
                    </span>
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
              </div>
            )}

            {/* Tab 6: Multi-Stage Cinematic Planet Explosion */}
            {activeTab === 'explosion' && (
              <ExplosionTab
                config={config}
                customCatalog={customCatalog}
                status={explosionStatus}
                onChangeConfig={onChangeConfig}
                onFocusBody={onFocusBody}
                onStartExplosion={onStartPlanetExplosion}
                onJumpStage={onJumpExplosionStage}
                onRestorePlanet={onRestoreExplodedPlanet}
                onPlaceInTidalZone={onPlacePlanetInTidalZone}
              />
            )}

            {/* Tab 7: 4-Tier Graphics, Post-FX & Cinematic Camera Director */}
            {activeTab === 'camera' && (
              <CameraGraphicsTab
                config={config}
                onChangeConfig={onChangeConfig}
                onSelectCinematicShot={onSelectCinematicShot}
              />
            )}
                </div>
              </div>
            </div>
          </div>

          {/* Pilot Mode Slide-Out Bar (Stacks 360° Inspect Bar cleanly ABOVE it — zero overlap) */}
          {config.pilotMode && (
            <div className="pointer-events-none flex flex-col items-end justify-end gap-1.5 shrink-0">
              {config.pilotCockpitView && !config.pilotInspect360 && (
                <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
                  <div
                    className={`relative h-7 w-7 opacity-75 ${
                      config.pilotShipClass === 'fortress' ? 'text-cyan-300' : 'text-amber-300'
                    }`}
                  >
                    <span className="absolute top-1/2 left-0 h-[1.5px] w-2 -translate-y-1/2 bg-current" />
                    <span className="absolute top-1/2 right-0 h-[1.5px] w-2 -translate-y-1/2 bg-current" />
                    <span className="absolute top-0 left-1/2 h-2 w-[1.5px] -translate-x-1/2 bg-current" />
                    <span className="absolute bottom-0 left-1/2 h-2 w-[1.5px] -translate-x-1/2 bg-current" />
                    <span className="absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
                  </div>
                  <div
                    className={`fixed top-3 left-1/2 -translate-x-1/2 rounded border px-2 py-0.5 text-[9.5px] font-medium tracking-wide bg-[#060910]/65 ${
                      config.pilotShipClass === 'fortress'
                        ? 'border-cyan-400/40 text-cyan-200'
                        : 'border-amber-400/40 text-amber-200'
                    }`}
                  >
                    {config.pilotShipClass === 'fortress'
                      ? 'Cầu Chỉ Huy · Pháo Đài (V để đổi góc)'
                      : 'Buồng Lái · Tuần Dương (V để đổi góc)'}
                  </div>
                </div>
              )}
              {config.pilotInspect360 && (
                <div
                  aria-label="Bảng quan sát 360 độ"
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerMove={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onPointerCancel={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onWheel={(e) => e.stopPropagation()}
                  className={`pointer-events-auto relative z-50 w-[min(calc(100vw-20px),1160px)] select-none rounded-xl border border-sky-400/45 bg-stone-950/92 px-2.5 py-1.5 text-stone-100 shadow-2xl backdrop-blur-md ${
                    dockCollapsed
                      ? 'lg:max-w-[min(1160px,calc(100vw-110px))]'
                      : 'lg:max-w-[min(1160px,calc(100vw-24px))]'
                  }`}
                >
                  {/* Single horizontal top toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-white/10 pb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-sky-300 whitespace-nowrap">
                        <Orbit className="h-3.5 w-3.5" />
                        Quan sát 360°
                      </span>
                      <span className="hidden text-[9px] text-stone-400 md:inline whitespace-nowrap">
                        Kéo xoay · Cuộn zoom
                      </span>
                      <div className="flex items-center gap-0.5 rounded border border-white/10 bg-white/5 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({ ...prev, pilotShipClass: 'cruiser' }))
                          }
                          className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                            config.pilotShipClass !== 'fortress'
                              ? 'bg-amber-400 text-stone-950 font-semibold'
                              : 'text-stone-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          Mẫu 1
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({ ...prev, pilotShipClass: 'fortress' }))
                          }
                          className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                            config.pilotShipClass === 'fortress'
                              ? 'bg-amber-400 text-stone-950 font-semibold'
                              : 'text-stone-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          Pháo đài
                        </button>
                        {config.pilotShipClass !== 'fortress' && (() => {
                          const isSpecialActive = isFighterSpecialDesign(
                            config.playerShipDesigns?.cruiser,
                          );
                          const isGunmetalActive = isGunmetalSpecialDesign(
                            config.playerShipDesigns?.cruiser,
                          );
                          return (
                            <>
                              <button
                                type="button"
                                title="Bật/tắt ngoại hình đặc biệt Chiến cơ cho tàu Mẫu 1"
                                onClick={() =>
                                  onChangeConfig((prev) => {
                                    const base =
                                      prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                    const nextCruiser = isSpecialActive
                                      ? createDefaultDesignForSlot('cruiser')
                                      : applyPresetToDesign(
                                          'cruiser',
                                          CRUISER_FIGHTER_SPECIAL_PRESET_ID,
                                        );
                                    return {
                                      ...prev,
                                      playerShipDesigns: {
                                        ...base,
                                        cruiser: nextCruiser,
                                      },
                                    };
                                  })
                                }
                                className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                                  isSpecialActive
                                    ? 'bg-cyan-400 text-stone-950 font-semibold'
                                    : 'text-cyan-200 hover:bg-cyan-500/20 hover:text-white'
                                }`}
                              >
                                Chiến cơ
                              </button>
                              <button
                                type="button"
                                title="Bật/tắt ngoại hình đặc biệt Chiến cơ LE (Gunmetal Huyền thoại) cho tàu Mẫu 1"
                                onClick={() =>
                                  onChangeConfig((prev) => {
                                    const base =
                                      prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                    const nextCruiser = isGunmetalActive
                                      ? createDefaultDesignForSlot('cruiser')
                                      : applyPresetToDesign(
                                          'cruiser',
                                          CRUISER_GUNMETAL_SPECIAL_PRESET_ID,
                                        );
                                    return {
                                      ...prev,
                                      playerShipDesigns: {
                                        ...base,
                                        cruiser: nextCruiser,
                                      },
                                    };
                                  })
                                }
                                className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                                  isGunmetalActive
                                    ? 'bg-orange-500 text-stone-950 font-semibold'
                                    : 'text-orange-200 hover:bg-orange-500/20 hover:text-white'
                                }`}
                              >
                                Chiến cơ LE
                              </button>
                              {isGunmetalActive && (() => {
                                const curArmor =
                                  config.playerShipDesigns?.cruiser?.gunmetalLEConfig?.armorId ??
                                  config.playerShipDesigns?.cruiser?.gunmetalSkinId ??
                                  DEFAULT_GUNMETAL_LE_CONFIG.armorId;
                                const isPhotoSkin = curArmor === 'photo_extracted';
                                return (
                                  <button
                                    type="button"
                                    title="Đổi skin bề mặt Chiến cơ LE giữa bản Đặc vụ và bản trích xuất từ ảnh gốc"
                                    onClick={() =>
                                      onChangeConfig((prev) => {
                                        const base =
                                          prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                        const nextArmor = isPhotoSkin
                                          ? DEFAULT_GUNMETAL_LE_CONFIG.armorId
                                          : 'photo_extracted';
                                        return {
                                          ...prev,
                                          playerShipDesigns: {
                                            ...base,
                                            cruiser: {
                                              ...base.cruiser,
                                              gunmetalSkinId:
                                                nextArmor === 'photo_extracted'
                                                  ? 'photo_extracted'
                                                  : 'legendary',
                                              gunmetalLEConfig: {
                                                ...(base.cruiser.gunmetalLEConfig ??
                                                  DEFAULT_GUNMETAL_LE_CONFIG),
                                                armorId: nextArmor,
                                              },
                                            },
                                          },
                                        };
                                      })
                                    }
                                    className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                                      isPhotoSkin
                                        ? 'bg-slate-200 text-stone-950 font-semibold'
                                        : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
                                    }`}
                                  >
                                    {isPhotoSkin ? 'Skin: Ảnh gốc' : 'Skin: LE'}
                                  </button>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Bật/tắt tự xoay 360° quanh tàu"
                        onClick={() => {
                          const nextSpin = !inspectAutoSpin;
                          setInspectAutoSpin(nextSpin);
                          onSetPilotInspectAutoSpin?.(nextSpin);
                        }}
                        className={`cursor-pointer inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                          inspectAutoSpin
                            ? 'border-sky-300 bg-sky-400 text-stone-950 font-semibold'
                            : 'border-white/15 bg-white/5 text-stone-200 hover:bg-white/12'
                        }`}
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        <span>Tự xoay</span>
                      </button>
                      <button
                        type="button"
                        title="Bật/tắt khiên bảo vệ để quan sát hiệu ứng khiên"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            pilotShieldEnabled: !prev.pilotShieldEnabled,
                          }))
                        }
                        className={`cursor-pointer inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                          config.pilotShieldEnabled
                            ? 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold'
                            : 'border-white/15 bg-white/5 text-stone-200 hover:bg-white/12'
                        }`}
                      >
                        <Shield className="h-2.5 w-2.5" />
                        <span>Khiên</span>
                      </button>
                      <button
                        type="button"
                        title="Bật/tắt tàu hộ tống đi kèm tàu bạn (mặc định tắt)"
                          onClick={() =>
                            onChangeConfig((prev) => {
                              const nextEnabled = !prev.pilotEscortsEnabled;
                              return {
                                ...prev,
                                pilotEscortsEnabled: nextEnabled,
                                pilotFiveBeamPortal: nextEnabled ? prev.pilotFiveBeamPortal : false,
                              };
                            })
                          }
                        className={`cursor-pointer inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                          config.pilotEscortsEnabled
                            ? 'border-indigo-300 bg-indigo-400 text-stone-950 font-semibold'
                            : 'border-white/15 bg-white/5 text-stone-200 hover:bg-white/12'
                        }`}
                      >
                        <Rocket className="h-2.5 w-2.5" />
                        <span>Hộ tống</span>
                      </button>
                      <button
                        type="button"
                        title="Mở bảng ngoại hình & hiệu ứng đuôi cháy"
                        onClick={() => setShipDesignOpen((prev) => !prev)}
                        className={`cursor-pointer inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap ${
                          shipDesignOpen
                            ? 'border-amber-400 bg-amber-400 text-stone-950 font-semibold'
                            : 'border-amber-400/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/25'
                        }`}
                      >
                        <SlidersHorizontal className="h-2.5 w-2.5" />
                        <span>Ngoại hình</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectAutoSpin(false);
                          onSetPilotInspectAutoSpin?.(false);
                          onChangeConfig((prev) => ({
                            ...prev,
                            pilotInspect360: false,
                            pilotInspectThrottle: 0,
                          }));
                        }}
                        className="cursor-pointer inline-flex h-5 items-center gap-0.5 rounded border border-rose-400/45 bg-rose-500/20 px-1.5 text-[9px] font-medium text-rose-100 transition-colors hover:bg-rose-500/35 whitespace-nowrap"
                      >
                        <X className="h-2.5 w-2.5" />
                        <span>Thoát 360°</span>
                      </button>
                    </div>
                  </div>

                  {/* Horizontal side-by-side strip (3 modules aligned across 1 single row — no vertical stacking) */}
                  <div className="mt-1.5 flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
                    {/* 1. Zoom & Quick Angles */}
                    <div className="flex min-w-[215px] flex-1 flex-col justify-between gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1">
                      <div className="flex items-center gap-1.5 text-[9px]">
                        <span className="shrink-0 font-medium text-stone-300">Zoom</span>
                        <button
                          type="button"
                          title="Phóng cực gần"
                          onClick={() =>
                            onSetPilotInspectZoom?.(Math.max(0.12, pilotInspectZoom - 0.14))
                          }
                          className="cursor-pointer inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-white/15 bg-white/6 text-stone-200 hover:bg-white/15"
                        >
                          <ZoomIn className="h-2.5 w-2.5" />
                        </button>
                        <input
                          type="range"
                          min={0.12}
                          max={4.5}
                          step={0.01}
                          value={pilotInspectZoom}
                          onChange={(e) => onSetPilotInspectZoom?.(Number(e.target.value))}
                          className="h-1 min-w-[56px] flex-1 cursor-pointer accent-sky-400"
                        />
                        <button
                          type="button"
                          title="Thu xa hơn"
                          onClick={() =>
                            onSetPilotInspectZoom?.(Math.min(4.5, pilotInspectZoom + 0.25))
                          }
                          className="cursor-pointer inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-white/15 bg-white/6 text-stone-200 hover:bg-white/15"
                        >
                          <ZoomOut className="h-2.5 w-2.5" />
                        </button>
                        <span className="w-8 shrink-0 text-right font-mono tabular-nums text-sky-300">
                          {Math.round(pilotInspectZoom * 100)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { label: 'Cận', yaw: 0.58, pitch: 0.22, zoom: 0.22 },
                            { label: 'Sau', yaw: 0, pitch: 0.14, zoom: undefined },
                            { label: 'Hông', yaw: Math.PI * 0.5, pitch: 0.08, zoom: undefined },
                            { label: 'Trước', yaw: Math.PI, pitch: 0.12, zoom: undefined },
                            { label: 'Trên', yaw: 0, pitch: Math.PI * 0.44, zoom: undefined },
                          ] as const
                        ).map((ang) => (
                          <button
                            key={ang.label}
                            type="button"
                            onClick={() => {
                              setInspectAutoSpin(false);
                              onSetPilotInspectAutoSpin?.(false);
                              onSetPilotInspectAngle?.(ang.yaw, ang.pitch, ang.zoom);
                            }}
                            className="cursor-pointer flex-1 rounded border border-white/12 bg-white/6 px-1 py-0.5 text-[8.5px] font-medium text-stone-200 transition-colors hover:border-sky-400/55 hover:bg-sky-500/20 hover:text-white whitespace-nowrap"
                          >
                            {ang.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. Ship Level Control */}
                    {onSetPlayerShipLevel && (
                      <div className="flex min-w-[235px] flex-1 flex-col justify-between gap-1 rounded-lg border border-cyan-400/20 bg-white/[0.03] px-2 py-1">
                        <div className="flex items-center gap-1.5 text-[9px]">
                          <span className="shrink-0 font-medium text-cyan-200 whitespace-nowrap">
                            Cấp tàu
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={playerMaxLevel}
                            step={1}
                            value={playerLevel}
                            onChange={(e) => onSetPlayerShipLevel(Number(e.target.value))}
                            className="h-1 min-w-[60px] flex-1 cursor-pointer accent-cyan-400"
                          />
                          <span className="shrink-0 font-mono tabular-nums text-amber-300 whitespace-nowrap">
                            {playerLevel}/{playerMaxLevel}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[1, 6, 11, 16, 21, 26, 31, 35].map((lv) => {
                            const active = playerLevel === lv;
                            return (
                              <button
                                key={lv}
                                type="button"
                                onClick={() => onSetPlayerShipLevel(lv)}
                                className={`cursor-pointer flex-1 rounded border px-1 py-0.5 font-mono text-[8.5px] font-medium tabular-nums transition-colors whitespace-nowrap ${
                                  active
                                    ? 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold'
                                    : 'border-white/12 bg-white/6 text-stone-200 hover:border-cyan-400/50 hover:text-white'
                                }`}
                              >
                                {lv}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 3. Engine Throttle & Speed Tier */}
                    <div className="flex min-w-[255px] flex-[1.1] flex-col justify-between gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1">
                      <div className="flex items-center gap-1.5 text-[9px]">
                        <Flame className="h-3 w-3 shrink-0 text-amber-300" />
                        <span className="shrink-0 font-medium text-stone-300 whitespace-nowrap">
                          Ga
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={config.pilotInspectThrottle ?? 0}
                          onChange={(e) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              pilotInspectThrottle: Number(e.target.value),
                            }))
                          }
                          className="h-1 min-w-[48px] flex-1 cursor-pointer accent-amber-400"
                        />
                        <span className="w-7 shrink-0 text-right font-mono tabular-nums text-amber-300">
                          {Math.round((config.pilotInspectThrottle ?? 0) * 100)}%
                        </span>
                        {(
                          [
                            { label: 'Đứng', v: 0 },
                            { label: 'Bay', v: 0.55 },
                            { label: 'Boost', v: 1 },
                          ] as const
                        ).map((preset) => {
                          const active =
                            Math.abs((config.pilotInspectThrottle ?? 0) - preset.v) < 0.03;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  pilotInspectThrottle: preset.v,
                                }))
                              }
                              className={`cursor-pointer shrink-0 rounded border px-1 py-0.5 text-[8.5px] font-medium transition-colors whitespace-nowrap ${
                                active
                                  ? 'border-amber-300 bg-amber-400 text-stone-950 font-semibold'
                                  : 'border-white/12 bg-white/6 text-stone-200 hover:bg-white/12'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="mr-0.5 text-[8.5px] text-stone-400 whitespace-nowrap">
                          Tốc:
                        </span>
                        {([1, 2, 3, 4, 6, 8] as const).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                pilotSpeedTier: tier,
                              }))
                            }
                            className={`cursor-pointer flex-1 rounded border py-0.5 font-mono text-[8.5px] font-semibold transition-colors ${
                              (config.pilotSpeedTier ?? 2) === tier
                                ? tier === 8
                                  ? 'border-fuchsia-300 bg-fuchsia-400 text-stone-950'
                                  : 'border-sky-300 bg-sky-400 text-stone-950'
                                : 'border-white/12 bg-white/6 text-stone-300 hover:bg-white/12 hover:text-white'
                            }`}
                          >
                            {tier}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="pointer-events-none flex items-end justify-end gap-1 shrink-0">
              {pilotPanelHidden && (
                <button
                  type="button"
                  title="Mở bảng thông tin & tùy chọn tàu (đẩy từ phải sang trái)"
                  onClick={() => setPilotPanelHidden(false)}
                  className="pointer-events-auto inline-flex h-7 items-center gap-1 rounded-lg border border-amber-400/45 bg-[#0b090d]/95 px-2 text-[10px] font-semibold text-amber-200 shadow-2xl transition-colors hover:border-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  <ChevronLeft className="h-3.5 w-3.5 text-amber-300" />
                  <span>Tàu &amp; Vũ khí</span>
                </button>
              )}
              <div
                className={`grid origin-right transition-[grid-template-columns,opacity,transform] duration-300 ease-out ${
                  pilotSlideOpen && !pilotPanelHidden
                    ? 'pointer-events-auto grid-cols-[1fr] translate-x-0 opacity-100'
                    : 'pointer-events-none grid-cols-[0fr] translate-x-4 opacity-0'
                }`}
              >
                <div
                  className={
                    pilotSlideOpen && !pilotPanelHidden ? 'overflow-visible' : 'overflow-hidden'
                  }
                >
                  <div
                    aria-label="Bảng vũ khí tàu vũ trụ"
                    onPointerDown={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    className={`flex w-max flex-col items-end gap-0.5 rounded-lg border border-amber-400/40 bg-[#0b090d]/95 px-2 py-1 shadow-2xl max-w-[calc(100vw-20px)] ${
                      dockCollapsed
                        ? 'lg:max-w-[min(980px,calc(100vw-355px))]'
                        : 'lg:max-w-[min(680px,48vw)]'
                    }`}
                  >
                    {/* Row 1: Ship Status, Class, Shield & Speed */}
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <div className="flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0.5">
                        <span className="rounded bg-amber-400/20 px-1 font-mono text-[9px] font-semibold text-amber-300 whitespace-nowrap">
                          Cấp {playerLevel}/{playerMaxLevel}
                        </span>
                        {onSetPlayerShipLevel && (
                          <div
                            className="flex items-center gap-1"
                            title="Tự do điều chỉnh cấp độ tàu điều khiển (1–35)"
                          >
                            <button
                              type="button"
                              onClick={() => onSetPlayerShipLevel(Math.max(1, playerLevel - 1))}
                              className="cursor-pointer inline-flex h-4 w-4 items-center justify-center rounded border border-white/15 bg-white/8 text-[10px] font-bold leading-none text-stone-200 hover:border-cyan-400/60 hover:text-white"
                            >
                              -
                            </button>
                            <input
                              type="range"
                              min={1}
                              max={playerMaxLevel}
                              step={1}
                              value={playerLevel}
                              onChange={(e) => onSetPlayerShipLevel(Number(e.target.value))}
                              className="h-1 w-14 cursor-pointer accent-cyan-400"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onSetPlayerShipLevel(Math.min(playerMaxLevel, playerLevel + 1))
                              }
                              className="cursor-pointer inline-flex h-4 w-4 items-center justify-center rounded border border-white/15 bg-white/8 text-[10px] font-bold leading-none text-stone-200 hover:border-cyan-400/60 hover:text-white"
                            >
                              +
                            </button>
                          </div>
                        )}
                        {playerTierName && (
                          <span
                            title={`Thế hệ ngoại hình hiện tại: ${playerTierName}`}
                            className="rounded border border-cyan-400/30 bg-cyan-500/12 px-1 font-mono text-[8px] font-semibold text-cyan-200 whitespace-nowrap"
                          >
                            {playerTierName}
                          </span>
                        )}
                        <span className="text-[9px] font-semibold text-stone-300">Giáp</span>
                        <div className="h-1 w-10 overflow-hidden rounded-full bg-white/12">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${
                              playerHp / Math.max(1, playerMaxHp) > 0.55
                                ? 'bg-emerald-400'
                                : playerHp / Math.max(1, playerMaxHp) > 0.28
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                            }`}
                            style={{
                              width: `${Math.max(0, Math.min(100, Math.round((playerHp / Math.max(1, playerMaxHp)) * 100)))}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[9px] tabular-nums text-stone-200">
                          {Math.round(playerHp)}
                        </span>
                        {config.pilotShieldEnabled && (
                          <div
                            title={`Khiên Lục Giác Bậc ${playerShieldTier} (${config.pilotShieldLayers} lớp) — Tiến hóa mỗi 5 cấp tàu`}
                            className="flex items-center gap-1 rounded border border-cyan-400/35 bg-cyan-500/12 px-1"
                          >
                            <Shield className="h-2.5 w-2.5 text-cyan-300" />
                            <span className="font-mono text-[8px] font-semibold text-cyan-200 whitespace-nowrap">
                              T{playerShieldTier}
                            </span>
                            <div className="h-1 w-8 overflow-hidden rounded-full bg-white/12">
                              <div
                                className={`h-full rounded-full transition-all duration-150 ${
                                  playerShieldRecharging ? 'bg-amber-400' : 'bg-cyan-400'
                                }`}
                                style={{
                                  width: `${
                                    playerShieldRecharging
                                      ? 100
                                      : Math.max(
                                          0,
                                          Math.min(100, Math.round((playerShieldHp / Math.max(1, playerShieldMaxHp)) * 100)),
                                        )
                                  }%`,
                                }}
                              />
                            </div>
                            <span className="font-mono text-[8px] tabular-nums text-cyan-100 whitespace-nowrap">
                              {playerShieldRecharging ? 'Nạp' : Math.round(playerShieldHp)}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          title="Bật/tắt tàu hộ tống bay theo đội hình bảo vệ (mặc định tắt)"
                          onClick={() =>
                            onChangeConfig((prev) => {
                              const nextEnabled = !prev.pilotEscortsEnabled;
                              return {
                                ...prev,
                                pilotEscortsEnabled: nextEnabled,
                                pilotFiveBeamPortal: nextEnabled ? prev.pilotFiveBeamPortal : false,
                              };
                            })
                          }
                          className={`cursor-pointer rounded border px-1.5 font-mono text-[8px] tabular-nums whitespace-nowrap transition-colors ${
                            !config.pilotEscortsEnabled
                              ? 'border-white/15 bg-white/5 text-stone-400 hover:border-indigo-400/45 hover:text-stone-200'
                              : playerEscortsEngaging > 0
                                ? 'border-rose-400/45 bg-rose-500/20 text-rose-200'
                                : 'border-sky-400/40 bg-sky-500/20 text-sky-100'
                          }`}
                        >
                          {config.pilotEscortsEnabled
                            ? `Hộ tống ${playerEscortsAlive}/${playerEscortsMax}${playerEscortsEngaging > 0 ? ` · ${playerEscortsEngaging}` : ''}`
                            : 'Hộ tống: Tắt'}
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5 rounded border border-white/10 bg-white/5 p-0.5">
                        {(
                          [
                            { id: 'cruiser', label: 'Mẫu 1' },
                            { id: 'fortress', label: 'Mẫu 2' },
                          ] as const
                        ).map((cls) => (
                          <button
                            key={cls.id}
                            type="button"
                            title={
                              cls.id === 'fortress'
                                ? 'Chiến hạm Pháo đài: 35 cấp, giáp tối đa 24,000+ và tối đa 56 tàu hộ tống'
                                : 'Tàu Tuần dương hạng nặng: 35 cấp tiến hóa hình dạng & vũ khí, giáp 8,500+ và đội hình hộ tống'
                            }
                            onClick={() => onChangeConfig((prev) => ({ ...prev, pilotShipClass: cls.id }))}
                            className={`h-4.5 rounded px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              config.pilotShipClass === cls.id
                                ? 'bg-amber-400 text-stone-950 font-semibold'
                                : 'text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {cls.label}
                          </button>
                        ))}
                        {config.pilotShipClass !== 'fortress' && (() => {
                          const isSpecialActive = isFighterSpecialDesign(
                            config.playerShipDesigns?.cruiser,
                          );
                          const isGunmetalActive = isGunmetalSpecialDesign(
                            config.playerShipDesigns?.cruiser,
                          );
                          return (
                            <>
                              <button
                                type="button"
                                title="Bật/tắt ngoại hình đặc biệt Chiến cơ cho tàu Mẫu 1"
                                onClick={() =>
                                  onChangeConfig((prev) => {
                                    const base =
                                      prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                    const nextCruiser = isSpecialActive
                                      ? createDefaultDesignForSlot('cruiser')
                                      : applyPresetToDesign(
                                          'cruiser',
                                          CRUISER_FIGHTER_SPECIAL_PRESET_ID,
                                        );
                                    return {
                                      ...prev,
                                      playerShipDesigns: {
                                        ...base,
                                        cruiser: nextCruiser,
                                      },
                                    };
                                  })
                                }
                                className={`h-4.5 rounded px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isSpecialActive
                                    ? 'bg-cyan-400 text-stone-950 font-semibold'
                                    : 'text-cyan-200 hover:bg-cyan-500/20 hover:text-white'
                                }`}
                              >
                                Chiến cơ
                              </button>
                              <button
                                type="button"
                                title="Bật/tắt ngoại hình đặc biệt Chiến cơ LE (Gunmetal Huyền thoại) cho tàu Mẫu 1"
                                onClick={() =>
                                  onChangeConfig((prev) => {
                                    const base =
                                      prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                    const nextCruiser = isGunmetalActive
                                      ? createDefaultDesignForSlot('cruiser')
                                      : applyPresetToDesign(
                                          'cruiser',
                                          CRUISER_GUNMETAL_SPECIAL_PRESET_ID,
                                        );
                                    return {
                                      ...prev,
                                      playerShipDesigns: {
                                        ...base,
                                        cruiser: nextCruiser,
                                      },
                                    };
                                  })
                                }
                                className={`h-4.5 rounded px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isGunmetalActive
                                    ? 'bg-orange-500 text-stone-950 font-semibold'
                                    : 'text-orange-200 hover:bg-orange-500/20 hover:text-white'
                                }`}
                              >
                                Chiến cơ LE
                              </button>
                              {isGunmetalActive && (() => {
                                const curArmor =
                                  config.playerShipDesigns?.cruiser?.gunmetalLEConfig?.armorId ??
                                  config.playerShipDesigns?.cruiser?.gunmetalSkinId ??
                                  DEFAULT_GUNMETAL_LE_CONFIG.armorId;
                                const isPhotoSkin = curArmor === 'photo_extracted';
                                return (
                                  <button
                                    type="button"
                                    title="Đổi skin bề mặt Chiến cơ LE giữa bản Đặc vụ và bản trích xuất từ ảnh gốc"
                                    onClick={() =>
                                      onChangeConfig((prev) => {
                                        const base =
                                          prev.playerShipDesigns ?? DEFAULT_PLAYER_SHIP_DESIGNS;
                                        const nextArmor = isPhotoSkin
                                          ? DEFAULT_GUNMETAL_LE_CONFIG.armorId
                                          : 'photo_extracted';
                                        return {
                                          ...prev,
                                          playerShipDesigns: {
                                            ...base,
                                            cruiser: {
                                              ...base.cruiser,
                                              gunmetalSkinId:
                                                nextArmor === 'photo_extracted'
                                                  ? 'photo_extracted'
                                                  : 'legendary',
                                              gunmetalLEConfig: {
                                                ...(base.cruiser.gunmetalLEConfig ??
                                                  DEFAULT_GUNMETAL_LE_CONFIG),
                                                armorId: nextArmor,
                                              },
                                            },
                                          },
                                        };
                                      })
                                    }
                                    className={`h-4.5 rounded px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                      isPhotoSkin
                                        ? 'bg-slate-200 text-stone-950 font-semibold'
                                        : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
                                    }`}
                                  >
                                    {isPhotoSkin ? 'Skin: Ảnh gốc' : 'Skin: LE'}
                                  </button>
                                );
                              })()}
                            </>
                          );
                        })()}
                        {onEnterStation && (
                          <button
                            type="button"
                            title="Trạm Không Gian Quân Sự Cá Nhân — Pháo đài phòng thủ độc lập (Phím O)"
                            onClick={onEnterStation}
                            className={`h-4.5 rounded px-1.5 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              stationDestroyed
                                ? 'bg-rose-500/25 text-rose-200 hover:bg-rose-500/35'
                                : stationDeployed
                                  ? 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {stationDestroyed ? 'Trạm (Hỏng)' : 'Trạm'}
                          </button>
                        )}
                        {stationDestroyed && onRebuildStation && (
                          <button
                            type="button"
                            title="Tái tạo lại Trạm Không Gian sau khi bị phá hủy"
                            onClick={onRebuildStation}
                            className="h-4.5 rounded bg-sky-500/30 border border-sky-400/60 px-1.5 text-[9px] font-semibold text-sky-100 hover:bg-sky-500/45 transition-colors whitespace-nowrap shrink-0"
                          >
                            Tái tạo trạm
                          </button>
                        )}
                      </div>

                      {onChangeStationRelation && (
                        <div
                          title="Quan hệ ngoại giao với Trạm Không Gian: Đồng minh, Liên kết (hồi khiên/giáp qua tia năng lượng), Trung lập (bắn vào sẽ thành địch), Kẻ địch (bắn trả nhau)"
                          className="flex items-center gap-0.5 rounded border border-white/12 bg-white/5 p-0.5"
                        >
                          {(
                            [
                              { id: 'ally', label: 'Đ.minh', active: 'bg-emerald-500/35 text-emerald-100 border border-emerald-400/50' },
                              {
                                id: 'linked',
                                label: stationLinkedActive ? 'Đang LK' : 'L.kết',
                                active: stationLinkedActive
                                  ? 'bg-cyan-500/40 text-cyan-50 border border-emerald-300/70'
                                  : 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50',
                              },
                              { id: 'neutral', label: 'T.lập', active: 'bg-amber-500/30 text-amber-100 border border-amber-400/50' },
                              { id: 'enemy', label: 'Địch', active: 'bg-rose-500/35 text-rose-100 border border-rose-400/55' },
                            ] as const
                          ).map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => onChangeStationRelation(rel.id)}
                              className={`h-4.5 rounded px-1.5 text-[8.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                stationRelation === rel.id
                                  ? rel.active
                                  : 'border border-transparent text-stone-300 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {rel.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        title="Tùy chỉnh ngoại hình, thân tàu, cánh, động cơ và giáp"
                        onClick={() => setShipDesignOpen((prev) => !prev)}
                        className={`inline-flex h-5.5 items-center gap-1 rounded border px-1.5 text-[9.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          shipDesignOpen
                            ? 'border-amber-400 bg-amber-400 text-stone-950 font-semibold'
                            : 'border-amber-400/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/24'
                        }`}
                      >
                        <SlidersHorizontal className="h-2.5 w-2.5" />
                        <span>Ngoại hình</span>
                      </button>

                      <button
                        type="button"
                        title="Mở chế độ Quan sát 360° quanh tàu: kéo chuột xoay, cuộn để zoom, chỉnh tốc độ và xem hiệu ứng"
                        onClick={() => {
                          const nextInspect = !config.pilotInspect360;
                          if (nextInspect) {
                            onSetPilotInspectAngle?.(0.65, 0.24, 1.0);
                          } else {
                            setInspectAutoSpin(false);
                            onSetPilotInspectAutoSpin?.(false);
                          }
                          onChangeConfig((prev) => ({
                            ...prev,
                            pilotInspect360: nextInspect,
                            pilotCockpitView: nextInspect ? false : prev.pilotCockpitView,
                            pilotInspectThrottle: nextInspect ? (prev.pilotInspectThrottle ?? 0) : 0,
                          }));
                        }}
                        className={`inline-flex h-5.5 items-center gap-1 rounded border px-1.5 text-[9.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          config.pilotInspect360
                            ? 'border-sky-300 bg-sky-400 text-stone-950 font-semibold'
                            : 'border-sky-400/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/24'
                        }`}
                      >
                        <Orbit className="h-2.5 w-2.5" />
                        <span>360°</span>
                      </button>

                      <button
                        type="button"
                        title="Bật/tắt góc nhìn buồng lái riêng cho tàu đang lái (Phím V)"
                        onClick={() => {
                          const nextCockpit = !(config.pilotCockpitView && !config.pilotInspect360);
                          if (nextCockpit) {
                            setInspectAutoSpin(false);
                            onSetPilotInspectAutoSpin?.(false);
                          }
                          onChangeConfig((prev) => ({
                            ...prev,
                            pilotCockpitView: nextCockpit,
                            pilotInspect360: nextCockpit ? false : prev.pilotInspect360,
                            pilotInspectThrottle: nextCockpit ? 0 : prev.pilotInspectThrottle,
                          }));
                        }}
                        className={`inline-flex h-5.5 items-center gap-1 rounded border px-1.5 text-[9.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          config.pilotCockpitView && !config.pilotInspect360
                            ? config.pilotShipClass === 'fortress'
                              ? 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold'
                              : 'border-amber-300 bg-amber-400 text-stone-950 font-semibold'
                            : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/24'
                        }`}
                      >
                        <Eye className="h-2.5 w-2.5" />
                        <span>Buồng lái</span>
                      </button>

                      <div className="flex items-center gap-0.5 rounded border border-cyan-400/25 bg-cyan-950/25 p-0.5">
                        <button
                          type="button"
                          title="Bật/tắt Khiên Lục Giác xoay quanh tàu (Phím G) — Tiến hóa mỗi 5 cấp"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              pilotShieldEnabled: !prev.pilotShieldEnabled,
                            }))
                          }
                          className={`inline-flex h-4.5 items-center gap-0.5 rounded border px-1 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            config.pilotShieldEnabled
                              ? 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold'
                              : 'border-white/15 bg-white/5 text-stone-300 hover:border-cyan-400/50 hover:text-white'
                          }`}
                        >
                          <Shield className="h-2.5 w-2.5" />
                          <span>Khiên(G)</span>
                        </button>
                        {([1, 2, 3] as PilotShieldLayers[]).map((layers) => (
                          <button
                            key={layers}
                            type="button"
                            title={`Chọn ${layers} lớp khiên lục giác xoay bảo vệ (Phím B để đổi)`}
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                pilotShieldLayers: layers,
                              }))
                            }
                            className={`h-4.5 rounded px-1 font-mono text-[8px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              config.pilotShieldLayers === layers
                                ? 'bg-sky-400 text-stone-950'
                                : 'text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {layers}L
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-0.5 rounded border border-white/10 bg-white/5 p-0.5">
                        {([1, 2, 3, 4, 6, 8] as const).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            title={
                              tier === 8
                                ? 'Mốc 8x: Tốc độ tăng tốc tối đa (Phím C để chuyển)'
                                : `Chế độ tốc độ ${tier}x (Phím C để chuyển)`
                            }
                            onClick={() => onChangeConfig((prev) => ({ ...prev, pilotSpeedTier: tier }))}
                            className={`h-4.5 rounded px-1 text-[8px] font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              config.pilotSpeedTier === tier
                                ? tier === 8
                                  ? 'bg-cyan-400 text-stone-950'
                                  : 'bg-sky-400 text-stone-950'
                                : 'text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {tier}x
                          </button>
                        ))}
                        <button
                          type="button"
                          title="Bật/tắt Nhảy Không Gian tự do khi giữ Shift tăng tốc (Phím V)"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              pilotHyperJumpEnabled: !prev.pilotHyperJumpEnabled,
                            }))
                          }
                          className={`inline-flex h-4.5 items-center gap-0.5 rounded border px-1 text-[8px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            config.pilotHyperJumpEnabled
                              ? 'border-violet-300 bg-violet-400 text-stone-950 font-semibold'
                              : 'border-white/15 bg-white/6 text-stone-300 hover:border-violet-400/50 hover:text-white'
                          }`}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          <span>Nhảy</span>
                        </button>
                        {onPlayerJumpCommand && (
                          <div className="relative flex items-center gap-0.5">
                            {onStartJumpPointPick && (
                              <button
                                type="button"
                                disabled={Boolean(playerJumpTelemetry && playerJumpTelemetry.phase !== 'idle')}
                                title="Chọn điểm 3D tự do trong không gian rồi xác nhận mở cổng nhảy (Phím J)"
                                onClick={() => {
                                  setPilotJumpMenuOpen(false);
                                  onStartJumpPointPick();
                                }}
                                className="inline-flex h-4.5 items-center gap-0.5 rounded border border-sky-400/45 bg-sky-500/18 px-1 text-[8px] font-medium text-sky-100 transition-colors hover:border-sky-300 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                              >
                                <Crosshair className="h-2.5 w-2.5" />
                                <span>Điểm 3D</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={Boolean(playerJumpTelemetry && playerJumpTelemetry.phase !== 'idle' && playerJumpTelemetry.phase !== 'opening')}
                              title="Chọn điểm đến trước khi mở cổng nhảy không gian lục giác (Phím J)"
                              onClick={() => {
                                if (playerJumpTelemetry?.phase === 'opening' && onCancelPlayerJump) {
                                  onCancelPlayerJump();
                                  return;
                                }
                                const next = !pilotJumpMenuOpen;
                                setPilotJumpMenuOpen(next);
                                if (next && onGetJumpTargets) {
                                  setPilotJumpTargets(onGetJumpTargets());
                                }
                              }}
                              className={`inline-flex h-4.5 items-center gap-0.5 rounded border px-1 text-[8px] font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                                playerJumpTelemetry?.phase === 'opening'
                                  ? 'border-rose-400/55 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                                  : pilotJumpMenuOpen
                                    ? 'border-cyan-300 bg-cyan-400 text-stone-950 font-semibold'
                                    : 'border-violet-400/45 bg-violet-500/18 text-violet-100 hover:border-violet-300'
                              }`}
                            >
                              <Hexagon className="h-2.5 w-2.5" />
                              <span>
                                {playerJumpTelemetry?.phase === 'opening'
                                  ? 'Hủy cổng'
                                  : playerJumpTelemetry && playerJumpTelemetry.phase !== 'idle'
                                    ? 'Đang nhảy...'
                                    : 'Cổng (J)'}
                              </span>
                            </button>
                            {pilotJumpMenuOpen && (
                              <div className="absolute right-0 bottom-6 z-50 w-64 rounded-lg border border-violet-400/45 bg-[#090c12]/96 p-2 text-left text-[11px] space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-violet-200">Cổng nhảy lục giác</span>
                                  <button
                                    type="button"
                                    onClick={() => setPilotJumpMenuOpen(false)}
                                    className="text-stone-400 hover:text-white"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  {(
                                    [
                                      { preset: 'forward', label: 'Phía trước' },
                                      { preset: 'near_bh', label: 'Gần hố đen' },
                                      { preset: 'deep_space', label: 'Không gian sâu' },
                                      { preset: 'random', label: 'Ngẫu nhiên' },
                                    ] as const
                                  ).map((p) => (
                                    <button
                                      key={p.preset}
                                      type="button"
                                      onClick={() => {
                                        setPilotJumpMenuOpen(false);
                                        onPlayerJumpCommand({ kind: 'preset', preset: p.preset });
                                      }}
                                      className="rounded border border-violet-400/35 bg-violet-500/12 px-1.5 py-1 text-[10px] text-violet-100 hover:bg-violet-500/28 whitespace-nowrap"
                                    >
                                      {p.label}
                                    </button>
                                  ))}
                                </div>
                                {onStartJumpPointPick && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPilotJumpMenuOpen(false);
                                      onStartJumpPointPick();
                                    }}
                                    className="w-full flex items-center justify-center gap-1 rounded border border-sky-400/50 bg-sky-500/18 py-1 text-[10px] font-medium text-sky-100 hover:bg-sky-500/30"
                                  >
                                    <Crosshair className="h-3 w-3" />
                                    <span>Chọn điểm 3D</span>
                                  </button>
                                )}
                                {pilotJumpTargets.length > 0 && (
                                  <div className="max-h-36 overflow-y-auto rounded border border-white/10 bg-[#0d1119] divide-y divide-white/5">
                                    {pilotJumpTargets.map((tgt) => (
                                      <button
                                        key={tgt.id}
                                        type="button"
                                        onClick={() => {
                                          setPilotJumpMenuOpen(false);
                                          onPlayerJumpCommand({
                                            kind: 'entity',
                                            entityType: tgt.entityType,
                                            id: tgt.id,
                                            label: tgt.label,
                                            pos: tgt.pos,
                                          });
                                        }}
                                        className="w-full flex items-center justify-between gap-2 px-2 py-1 text-left text-[10px] hover:bg-white/[0.06]"
                                      >
                                        <span className="truncate text-stone-200">{tgt.label}</span>
                                        <span className="font-mono tabular-nums text-sky-300 shrink-0">
                                          {tgt.distance}u
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          title="Dừng hẳn tàu tại chỗ (Phím X)"
                          onClick={onStopPilotShip}
                          className="inline-flex h-4.5 items-center gap-0.5 rounded border border-rose-400/40 bg-rose-500/20 px-1 text-[8px] font-medium text-rose-100 transition-colors hover:bg-rose-500/35 whitespace-nowrap shrink-0"
                        >
                          <Square className="h-2 w-2 fill-current" />
                          <span>Dừng</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        title="Thu gọn bảng tàu về bên phải"
                        onClick={() => setPilotPanelHidden(true)}
                        className="inline-flex h-4.5 items-center rounded border border-white/15 bg-white/8 px-1 text-[9px] text-stone-300 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        <ChevronRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectAutoSpin(false);
                          onSetPilotInspectAutoSpin?.(false);
                          onChangeConfig((prev) => ({
                            ...prev,
                            pilotMode: false,
                            pilotInspect360: false,
                            pilotInspectThrottle: 0,
                          }));
                        }}
                        className="inline-flex h-4.5 items-center gap-0.5 rounded border border-white/15 bg-white/8 px-1.5 text-[9px] font-medium text-stone-300 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <X className="h-2.5 w-2.5" />
                        <span>Thoát</span>
                      </button>
                    </div>

                    {/* Row 2: Escort Formation, Weapons & Ion Cannon Graphics */}
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <div className="flex items-center gap-0.5 rounded border border-indigo-400/25 bg-indigo-950/20 p-0.5">
                        <button
                          type="button"
                          title="Bật/tắt tàu hộ tống đi kèm tàu bạn (mặc định tắt)"
                          onClick={() =>
                            onChangeConfig((prev) => {
                              const nextEnabled = !prev.pilotEscortsEnabled;
                              return {
                                ...prev,
                                pilotEscortsEnabled: nextEnabled,
                                pilotFiveBeamPortal: nextEnabled ? prev.pilotFiveBeamPortal : false,
                              };
                            })
                          }
                          className={`cursor-pointer h-4.5 rounded px-1.5 text-[8px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            config.pilotEscortsEnabled
                              ? 'bg-indigo-400 text-stone-950'
                              : 'bg-white/5 text-stone-400 hover:bg-white/10 hover:text-stone-200'
                          }`}
                        >
                          {config.pilotEscortsEnabled ? 'Hộ tống: Bật' : 'Hộ tống: Tắt'}
                        </button>
                        {config.pilotEscortsEnabled && (
                          <button
                            type="button"
                            title="Mở cổng không gian đặc biệt bằng tối đa 5 tàu hộ tống bắn tia laze tụ hội xé mặt phẳng lục giác"
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                pilotFiveBeamPortal: !prev.pilotFiveBeamPortal,
                              }))
                            }
                            className={`cursor-pointer h-4.5 rounded border px-1.5 text-[8px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              config.pilotFiveBeamPortal
                                ? 'border-violet-300 bg-violet-500 text-white'
                                : 'border-violet-400/35 bg-violet-950/40 text-violet-200 hover:bg-violet-800/40'
                            }`}
                          >
                            {config.pilotFiveBeamPortal ? 'Cổng 5 tia: Bật' : 'Cổng 5 tia: Tắt'}
                          </button>
                        )}
                        <span className="px-0.5 text-[8px] font-semibold text-sky-300/80 whitespace-nowrap">
                          (T)
                        </span>
                        {(
                          [
                            { id: 'arrow', label: 'Mũi tên' },
                            { id: 'diamond', label: 'Kim cương' },
                            { id: 'ring', label: 'Vòng tròn' },
                            { id: 'columns', label: 'Song song' },
                            { id: 'wall', label: 'Bức tường' },
                          ] as Array<{ id: PilotEscortFormation; label: string }>
                        ).map((fmt) => (
                          <button
                            key={fmt.id}
                            type="button"
                            title={`Đội hình hộ tống: ${fmt.label} (Phím T để chuyển)`}
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                pilotEscortFormation: fmt.id,
                              }))
                            }
                            className={`h-4.5 rounded px-1 text-[8px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              config.pilotEscortFormation === fmt.id
                                ? 'bg-indigo-400 text-stone-950 font-semibold'
                                : 'text-stone-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {fmt.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-0.5">
                        {(
                          [
                            { id: 'plasma_cannon', keyNum: '1', label: 'Plasma', icon: Zap },
                            { id: 'missile_salvo', keyNum: '2', label: 'Tên lửa', icon: Rocket },
                            { id: 'ion_beam', keyNum: '3', label: 'Ion', icon: Crosshair },
                            { id: 'nova_bomb', keyNum: '4', label: 'Nova', icon: Flame },
                            { id: 'black_hole_orb', keyNum: '5', label: 'Hố đen', icon: Orbit },
                            { id: 'magnetic_sphere', keyNum: '6', label: 'Từ trường', icon: Magnet },
                          ] as Array<{ id: PilotWeaponMode; keyNum: string; label: string; icon: typeof Zap }>
                        ).map((w) => {
                          const Icon = w.icon;
                          const active = config.pilotWeaponMode === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() =>
                                onChangeConfig((prev) => ({ ...prev, pilotWeaponMode: w.id }))
                              }
                              className={`inline-flex h-4.5 items-center gap-0.5 rounded border px-1 text-[9px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'border-amber-400 bg-amber-400 text-stone-950'
                                  : 'border-white/12 bg-white/6 text-stone-200 hover:border-amber-400/50 hover:text-white'
                              }`}
                            >
                              <Icon className="h-2.5 w-2.5" />
                              <span>
                                {w.keyNum}.{w.label}
                              </span>
                            </button>
                          );
                        })}

                        {config.pilotWeaponMode === 'magnetic_sphere' && (
                          <div className="relative flex items-center gap-0.5 rounded border border-fuchsia-400/40 bg-fuchsia-500/12 px-1 py-0.5 text-[9px] text-fuchsia-100 whitespace-nowrap shrink-0">
                            <button
                              type="button"
                              onClick={onLockNearestMagTarget}
                              title="Chuyển khóa mục tiêu (hành tinh / hạm đội / trạm) theo khoảng cách (Phím L)"
                              className="inline-flex items-center gap-0.5 hover:text-white"
                            >
                              <Crosshair className="h-2.5 w-2.5 text-fuchsia-300" />
                              <span className="max-w-[92px] truncate">
                                {playerJumpTelemetry?.lockedTargetLabel ?? 'Khóa (L)'}
                              </span>
                            </button>
                            {onGetJumpTargets && onSelectMagTarget && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !pilotLockMenuOpen;
                                  if (next) {
                                    const all = onGetJumpTargets();
                                    setPilotLockTargets(all);
                                  }
                                  setPilotLockMenuOpen(next);
                                }}
                                title="Chọn khóa mục tiêu (hành tinh, sao, hố đen, hạm đội hoặc trạm)"
                                className="text-fuchsia-300 hover:text-white"
                              >
                                <ChevronDown className="h-2.5 w-2.5" />
                              </button>
                            )}
                            {playerJumpTelemetry?.lockedTargetLabel && onClearMagTargetLock && (
                              <button
                                type="button"
                                onClick={onClearMagTargetLock}
                                title="Bỏ khóa mục tiêu"
                                className="text-fuchsia-300 hover:text-white"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            )}
                            {pilotLockMenuOpen && onSelectMagTarget && (
                              <div
                                onPointerDown={(e) => e.stopPropagation()}
                                onWheel={(e) => e.stopPropagation()}
                                className="cosmos-scroll absolute bottom-full right-0 z-[120] mb-2 w-72 max-w-[calc(100vw-24px)] max-h-[min(60vh,420px)] overflow-y-auto rounded-lg border border-fuchsia-400/45 bg-[#090c12] px-1.5 pb-1.5 shadow-2xl"
                              >
                                <div className="sticky top-0 z-10 mb-1 flex items-center justify-between border-b border-white/10 bg-[#090c12] px-1.5 pb-1 pt-1.5 text-[10px] font-semibold text-fuchsia-200">
                                  <span>Chọn mục tiêu khóa ({pilotLockTargets.length})</span>
                                  <button
                                    type="button"
                                    onClick={() => setPilotLockMenuOpen(false)}
                                    className="text-slate-400 hover:text-white"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                                {pilotLockTargets.length === 0 ? (
                                  <div className="px-2 py-2 text-[10px] text-slate-400">
                                    Chưa có mục tiêu khả dụng.
                                  </div>
                                ) : (
                                  <div className="space-y-0.5">
                                    {pilotLockTargets.map((t) => (
                                      <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => {
                                          onSelectMagTarget(t.id);
                                          setPilotLockMenuOpen(false);
                                        }}
                                        className="flex w-full items-center justify-between rounded px-1.5 py-1 text-left text-[10px] text-slate-100 hover:bg-fuchsia-500/25"
                                      >
                                        <span className="flex min-w-0 items-center gap-1">
                                          <span
                                            className={`shrink-0 rounded px-1 py-0.5 text-[8px] font-semibold ${
                                              t.entityType === 'fleet'
                                                ? 'bg-rose-500/25 text-rose-200'
                                                : t.entityType === 'station'
                                                  ? 'bg-amber-500/25 text-amber-200'
                                                  : t.entityType === 'blackhole'
                                                    ? 'bg-purple-500/25 text-purple-200'
                                                    : 'bg-sky-500/25 text-sky-200'
                                            }`}
                                          >
                                            {t.entityType === 'fleet'
                                              ? 'HĐ'
                                              : t.entityType === 'station'
                                                ? 'Trạm'
                                                : t.entityType === 'blackhole'
                                                  ? 'HĐen'
                                                  : t.entityType === 'star'
                                                    ? 'Sao'
                                                    : 'HT'}
                                          </span>
                                          <span className="truncate">{t.label}</span>
                                        </span>
                                        <span className="ml-1.5 shrink-0 font-mono text-[9px] text-slate-400">
                                          {t.distance}u
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={onTriggerPilotAttack}
                          className="inline-flex h-4.5 items-center gap-0.5 rounded border border-rose-400/70 bg-rose-500 px-1.5 text-[9px] font-semibold text-white transition-colors hover:bg-rose-400 whitespace-nowrap shrink-0"
                        >
                          <Crosshair className="h-2.5 w-2.5" />
                          <span>Bắn</span>
                        </button>

                        <span className="px-0.5 text-[9px] font-mono tabular-nums text-stone-300 whitespace-nowrap">
                          Hạ <strong className="text-cyan-300">{playerKills}</strong>/<strong className="text-amber-300">{playerPlanetsDestroyed}</strong>
                        </span>
                      </div>

                      <div
                        aria-label="ION CANNON GRAPHICS"
                        className="flex items-center gap-0.5 rounded border border-cyan-400/30 bg-cyan-950/35 px-1 py-0.5"
                      >
                        <span className="mr-0.5 font-mono text-[8px] font-semibold uppercase tracking-wider text-cyan-300 whitespace-nowrap shrink-0">
                          ION
                        </span>
                        {ION_CANNON_TIER_OPTIONS.map((opt) => {
                          const active = config.ionCannonGraphics === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              title={`Cấp ${opt.level} · ${opt.label}: ${opt.summary}`}
                              onClick={() => {
                                saveIonCannonGraphicsTier(opt.id);
                                onChangeConfig((prev) => ({ ...prev, ionCannonGraphics: opt.id }));
                              }}
                              className={`h-4 rounded border px-1 font-mono text-[8px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'border-cyan-300 bg-cyan-400 text-stone-950'
                                  : 'border-white/12 bg-white/5 text-stone-300 hover:border-cyan-400/50 hover:text-white'
                              }`}
                            >
                              {opt.level}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* Dedicated Streamlined Quick-Options Section (Always Open on Right Side of Dock) */}
          <aside
            aria-label="Tùy chọn chế độ và góc nhìn"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="pointer-events-auto shrink-0 rounded-lg border border-white/14 bg-[#0b090d]/94 px-2 py-1.5 shadow-2xl"
          >
            <div className="mb-1 flex items-center justify-between gap-2 border-b border-white/10 pb-0.5">
              <span className="text-[10px] font-semibold tracking-wide text-amber-300/90 whitespace-nowrap">
                Tùy chọn
              </span>
              <span className="font-mono text-[9px] text-stone-400 whitespace-nowrap">
                {config.pilotMode
                  ? 'Lái tàu'
                  : config.freeCameraMode
                    ? 'Cam tự do'
                    : 'Khóa tâm'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex w-[116px] flex-col gap-1">
                {playerJumpTelemetry && playerJumpTelemetry.phase !== 'idle' && (
                  <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 w-72 rounded-lg border border-violet-400/55 bg-[#090c12]/95 px-3.5 py-2 text-center">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-violet-100">
                      <span className="truncate">{playerJumpTelemetry.label || 'Đang mở cổng lục giác'}</span>
                      {onCancelPlayerJump && (
                        <button
                          type="button"
                          onClick={onCancelPlayerJump}
                          className="rounded border border-rose-400/45 bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/35 shrink-0"
                        >
                          Hủy
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 via-violet-400 to-cyan-300 transition-all duration-150"
                        style={{
                          width: `${Math.round(Math.min(1, Math.max(0, playerJumpTelemetry.progress)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {onEnterStation && (
                  <button
                    type="button"
                    title="Triển khai hoặc điều khiển Trạm Không Gian Cá Nhân (Phím O)"
                    onClick={onEnterStation}
                    className={`inline-flex h-5.5 w-full items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      stationDestroyed
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-100 hover:border-rose-400'
                        : stationDeployed
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-100 hover:border-sky-400'
                          : 'border-sky-400/30 bg-sky-500/10 text-sky-200 hover:border-sky-400/65 hover:text-white'
                    }`}
                  >
                    <Shield className="h-2.5 w-2.5 shrink-0" />
                    <span>
                      {stationDestroyed
                        ? 'Trạm đã phá hủy'
                        : stationDeployed
                          ? 'Trạm đang trực (O)'
                          : 'Trạm (O)'}
                    </span>
                  </button>
                )}
                {stationDestroyed && onRebuildStation && (
                  <button
                    type="button"
                    title="Tái tạo thủ công Trạm Không Gian"
                    onClick={onRebuildStation}
                    className="inline-flex h-5.5 w-full items-center justify-center gap-1 rounded border border-sky-400/70 bg-sky-500/25 px-1.5 text-[10px] font-semibold text-sky-50 hover:bg-sky-500/40 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-2.5 w-2.5 shrink-0" />
                    <span>Tái tạo trạm</span>
                  </button>
                )}

                <button
                  type="button"
                  title="Bật/tắt chế độ lái tàu vũ trụ tấn công hành tinh (Phím P)"
                  onClick={() => {
                    if (!config.pilotMode && !dockCollapsed) {
                      onToggleDock();
                    }
                    setInspectAutoSpin(false);
                    onSetPilotInspectAutoSpin?.(false);
                    onChangeConfig((prev) => ({
                      ...prev,
                      pilotMode: !prev.pilotMode,
                      pilotInspect360: false,
                      pilotInspectThrottle: 0,
                      freeCameraMode: !prev.pilotMode ? false : prev.freeCameraMode,
                      starMoveMode: !prev.pilotMode ? false : prev.starMoveMode,
                      clickSpawnMode: !prev.pilotMode ? 'off' : prev.clickSpawnMode,
                    }));
                  }}
                  className={`inline-flex h-5.5 w-full items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.pilotMode
                      ? 'border-amber-400 bg-amber-400 text-stone-950'
                      : 'border-white/12 bg-white/6 text-stone-200 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  <Rocket className="h-2.5 w-2.5 shrink-0" />
                  <span>{config.pilotMode ? 'Đang lái' : 'Lái tàu (P)'}</span>
                </button>

                <button
                  type="button"
                  title="Bật/tắt chế độ góc nhìn tự do không khóa vào tâm (Phím F)"
                  onClick={() => {
                    setInspectAutoSpin(false);
                    onSetPilotInspectAutoSpin?.(false);
                    onChangeConfig((prev) => ({
                      ...prev,
                      freeCameraMode: !prev.freeCameraMode,
                      pilotMode: !prev.freeCameraMode ? false : prev.pilotMode,
                      pilotInspect360: !prev.freeCameraMode ? false : prev.pilotInspect360,
                      pilotInspectThrottle: !prev.freeCameraMode ? 0 : prev.pilotInspectThrottle,
                    }));
                  }}
                  className={`inline-flex h-5.5 w-full items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.freeCameraMode
                      ? 'border-sky-400 bg-sky-400 text-stone-950'
                      : 'border-white/12 bg-white/6 text-stone-300 hover:border-sky-400/50 hover:text-white'
                  }`}
                >
                  <Compass className="h-2.5 w-2.5 shrink-0" />
                  <span>{config.freeCameraMode ? 'Cam tự do' : 'Khóa tâm'}</span>
                </button>

                <button
                  type="button"
                  title="Bật/tắt đường quỹ đạo bay của các hành tinh"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      showOrbitPath: !prev.showOrbitPath,
                    }))
                  }
                  className={`inline-flex h-5.5 w-full items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.showOrbitPath
                      ? 'border-amber-400 bg-amber-400 text-stone-950'
                      : 'border-white/12 bg-white/6 text-stone-300 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  <Orbit className="h-2.5 w-2.5 shrink-0" />
                  <span>Quỹ đạo: {config.showOrbitPath ? 'Bật' : 'Tắt'}</span>
                </button>
              </div>

              <div className="flex flex-col items-center gap-0.5 border-l border-white/10 pl-1.5">
                <button
                  type="button"
                  title={config.pilotMode ? 'Quay lên (W)' : config.freeCameraMode ? 'Ngước lên' : 'Xoay lên'}
                  aria-label="Xoay lên"
                  onPointerDown={() => startCameraHold('up')}
                  onPointerUp={stopCameraHold}
                  onPointerLeave={stopCameraHold}
                  onPointerCancel={stopCameraHold}
                  className="flex h-5.5 w-5.5 items-center justify-center rounded border border-white/12 bg-white/6 text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 hover:text-white active:bg-amber-500 active:text-stone-950"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    title={config.pilotMode ? 'Quay sang trái (A)' : config.freeCameraMode ? 'Quay sang trái' : 'Xoay sang trái'}
                    aria-label="Xoay sang trái"
                    onPointerDown={() => startCameraHold('left')}
                    onPointerUp={stopCameraHold}
                    onPointerLeave={stopCameraHold}
                    onPointerCancel={stopCameraHold}
                    className="flex h-5.5 w-5.5 items-center justify-center rounded border border-white/12 bg-white/6 text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 hover:text-white active:bg-amber-500 active:text-stone-950"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title={config.pilotMode ? 'Dừng tàu' : followingLabel ? 'Dừng theo dõi' : 'Về góc nhìn mẫu'}
                    aria-label={config.pilotMode ? 'Dừng tàu' : followingLabel ? 'Dừng theo dõi' : 'Về góc nhìn mẫu'}
                    onClick={() => {
                      if (config.pilotMode) {
                        onStopPilotShip();
                      } else if (followingLabel) {
                        onStopFollowing();
                      } else {
                        onSelectPreset('reference');
                      }
                    }}
                    className={`flex h-5.5 w-5.5 items-center justify-center rounded border text-[10px] font-semibold transition-colors ${
                      config.pilotMode || followingLabel
                        ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35'
                        : 'border-white/12 bg-white/6 text-amber-300 hover:bg-white/15'
                    }`}
                  >
                    {config.pilotMode || followingLabel ? (
                      <Square className="h-2.5 w-2.5 fill-current" />
                    ) : (
                      <RotateCcw className="h-2.5 w-2.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    title={config.pilotMode ? 'Quay sang phải (D)' : config.freeCameraMode ? 'Quay sang phải' : 'Xoay sang phải'}
                    aria-label="Xoay sang phải"
                    onPointerDown={() => startCameraHold('right')}
                    onPointerUp={stopCameraHold}
                    onPointerLeave={stopCameraHold}
                    onPointerCancel={stopCameraHold}
                    className="flex h-5.5 w-5.5 items-center justify-center rounded border border-white/12 bg-white/6 text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 hover:text-white active:bg-amber-500 active:text-stone-950"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <button
                  type="button"
                  title={config.pilotMode ? 'Quay xuống (S)' : config.freeCameraMode ? 'Cúi xuống' : 'Xoay xuống'}
                  aria-label="Xoay xuống"
                  onPointerDown={() => startCameraHold('down')}
                  onPointerUp={stopCameraHold}
                  onPointerLeave={stopCameraHold}
                  onPointerCancel={stopCameraHold}
                  className="flex h-5.5 w-5.5 items-center justify-center rounded border border-white/12 bg-white/6 text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 hover:text-white active:bg-amber-500 active:text-stone-950"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>

                {(config.freeCameraMode || config.pilotMode) && (
                  <div className="mt-0.5 flex w-full items-center gap-0.5 border-t border-white/10 pt-0.5">
                    <button
                      type="button"
                      title="Bay tiến tới"
                      onPointerDown={() => startCameraHold('forward')}
                      onPointerUp={stopCameraHold}
                      onPointerLeave={stopCameraHold}
                      onPointerCancel={stopCameraHold}
                      className="flex h-4.5 flex-1 items-center justify-center rounded border border-white/12 bg-white/6 px-1 text-[9px] font-medium text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap"
                    >
                      Tiến
                    </button>
                    <button
                      type="button"
                      title={config.pilotMode ? 'Lùi / Phanh' : 'Bay lùi lại'}
                      onPointerDown={() => startCameraHold('backward')}
                      onPointerUp={stopCameraHold}
                      onPointerLeave={stopCameraHold}
                      onPointerCancel={stopCameraHold}
                      className="flex h-4.5 flex-1 items-center justify-center rounded border border-white/12 bg-white/6 px-1 text-[9px] font-medium text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap"
                    >
                      Lùi
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {config.pilotMode && shipDesignOpen && (
        <ShipDesignPanel
          slot={config.pilotShipClass === 'fortress' ? 'fortress' : 'cruiser'}
          design={
            config.pilotShipClass === 'fortress'
              ? config.playerShipDesigns?.fortress ?? DEFAULT_PLAYER_SHIP_DESIGNS.fortress
              : config.playerShipDesigns?.cruiser ?? DEFAULT_PLAYER_SHIP_DESIGNS.cruiser
          }
          onChange={(next) =>
            onChangePlayerShipDesign(
              config.pilotShipClass === 'fortress' ? 'fortress' : 'cruiser',
              next,
            )
          }
          onClose={() => setShipDesignOpen(false)}
          tone="amber"
          className={`fixed right-2.5 z-50 sm:right-3.5 ${
            config.pilotInspect360
              ? 'top-14 max-h-[min(420px,calc(100vh-260px))]'
              : 'bottom-24 max-h-[min(430px,calc(100vh-112px))] sm:bottom-28'
          }`}
        />
      )}
    </div>
  );
}

export const BlackHoleHUD = memo(BlackHoleHUDImpl);
