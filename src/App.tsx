import { useCallback, useEffect, useRef, useState } from 'react';
import { initBlackHoleScene, type BlackHoleController } from './blackhole/sceneBuilder';
import { areBh3ConfigsEqual } from './blackhole/sceneHelpers';
import {
  DEFAULT_BH2_CONFIG,
  DEFAULT_BH3_CONFIG,
  DEFAULT_BINARY_GRAVITY_CONFIG,
  DEFAULT_CINEMATIC_CAMERA_CONFIG,
  DEFAULT_CINEMATIC_POSTFX_CONFIG,
  DEFAULT_PLANET_EXPLOSION_CONFIG,
  type BinaryGravityRuntimeStatus,
  type BlackHole3Config,
  type CameraNudgeDirection,
  type CameraPresetId,
  type CelestialInfo,
  type CentralBlackHoleType,
  type CinematicBlackHoleSummary,
  type CinematicCameraShotId,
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
  type PilotSpeedTier,
  type PlanetExplosionRuntimeStatus,
  type PlanetExplosionStageMode,
  type PlayerShipDesignConfig,
  type PlayerShipDesignSlot,
  type PlayerShipDesignState,
  type ShipVisualUpgradeNotice,
  type SimulationConfig,
} from './blackhole/types';
import {
  DEFAULT_ION_CANNON_GRAPHICS_TIER,
  loadIonCannonGraphicsTier,
  saveIonCannonGraphicsTier,
  type IonCannonGraphicsTier,
} from './blackhole/ionCannonSystem';
import {
  DEFAULT_PLAYER_SHIP_DESIGNS,
  clearPlayerShipDesigns,
  loadPlayerShipDesigns,
} from './blackhole/shipDesignCatalog';
import { BlackHoleHUD } from './components/BlackHoleHUD';
import { SpaceStationHUD } from './components/SpaceStationHUD';
import {
  clearPersonalStationConfig,
  createDefaultStationConfig,
  createInitialStationTelemetry,
  type JumpDestinationSpec,
  type JumpTargetOption,
  type MagneticCannonPhase,
  type PersonalStationConfig,
  type StationCameraPreset,
  type StationCommand,
  type StationJumpPhase,
  type StationPlayerRelation,
  type StationTelemetry,
} from './spacestation/stationTypes';

const DEFAULT_CONFIG: SimulationConfig = {
  paused: false,
  speed: 1.0,
  diskRotationSpeed: 1.0,
  lightBending: 1.0,
  lensingIntensity: 1.0,
  diskBrightness: 1.0,
  diskIntensity: 1.0,
  diskGlowSize: 1.0,
  glowIntensity: 1.0,
  contrast: 1.0,
  temperatureKelvin: 8500,
  diskParticleCount: 85000,
  blackHoleSize: 1.0,
  blackHoleColor: '#000000',
  diskColor: '#ffffff',
  diskGlowColor: '#ffffff',
  lensingColor: '#ffffff',
  diskParticleColor: '#ffffff',
  dopplerBeaming: true,
  showOrbitPath: false,
  showMilkyWay: true,
  visibleBodies: {
    crimson: false,
    ringed: false,
    sun: false,
    asteroids: false,
    dwarf: false,
    magma: false,
    ocean: false,
    emerald: false,
    ice_ringed: false,
    violet_gas: false,
  },
  gravityEnabled: false,
  gravityStrength: 1.0,
  planetMutualGravity: true,
  planetGravityScale: 1.0,
  mergeOnCollision: true,
  starCaptureEnabled: true,
  respawnOnAbsorb: true,
  autoSpawnEnabled: false,
  spawnCivilizationsEnabled: false,
  civSpawnChance: 0.2,
  spawnFleetsEnabled: false,
  fleetDiverseDesignsEnabled: true,
  playerShipDesigns: DEFAULT_PLAYER_SHIP_DESIGNS,
  clickSpawnMode: 'off',
  starMoveMode: false,
  bh3MoveMode: false,
  freeCameraMode: false,
  pilotMode: false,
  pilotShipClass: 'cruiser',
  pilotWeaponMode: 'plasma_cannon',
  pilotSpeedTier: 2,
  pilotHyperJumpEnabled: false,
  pilotShieldEnabled: false,
  pilotShieldLayers: 2,
  pilotEscortsEnabled: false,
  pilotFiveBeamPortal: false,
  pilotEscortFormation: 'arrow',
  pilotCockpitView: false,
  stationMode: false,
  stationConfig: undefined,
  graphicsQuality: 'medium_high',
  ionCannonGraphics: DEFAULT_ION_CANNON_GRAPHICS_TIER,
  centralBlackHoleType: 'bh3',
  binaryBlackHole: false,
  binaryMassRatio: 0.65,
  binaryInspiral: false,
  bh2: { ...DEFAULT_BH2_CONFIG },
  bh3: { ...DEFAULT_BH3_CONFIG },
  planetExplosion: { ...DEFAULT_PLANET_EXPLOSION_CONFIG },
  binaryGravity: { ...DEFAULT_BINARY_GRAVITY_CONFIG },
  cinematicCamera: { ...DEFAULT_CINEMATIC_CAMERA_CONFIG },
  postFx: { ...DEFAULT_CINEMATIC_POSTFX_CONFIG },
};

const DEFAULT_EXPLOSION_STATUS: PlanetExplosionRuntimeStatus = {
  active: false,
  paused: false,
  targetBodyId: 'planet',
  targetLabel: 'Hành tinh Đỏ',
  currentStage: 0,
  stageProgress: 0,
  elapsed: 0,
  debrisActiveCount: 0,
  accretedCount: 0,
  tidalStress: 0,
};

const DEFAULT_BINARY_STATUS: BinaryGravityRuntimeStatus = {
  enabled: false,
  phase: 'idle',
  separation: 28,
  orbitalFreqHz: 0,
  gwAmplitude: 0,
  ringdownAmplitude: 0,
  merged: false,
};

const DEFAULT_PENDING_PLACEMENT: PendingPlacementState = {
  active: false,
  mode: 'off',
  style: 'bh3',
  locked: false,
  isSafe: true,
  position: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BlackHoleController | null>(null);

  const [config, setConfig] = useState<SimulationConfig>(() => ({
    ...DEFAULT_CONFIG,
    ionCannonGraphics: loadIonCannonGraphicsTier(),
    playerShipDesigns: loadPlayerShipDesigns(),
    stationConfig: createDefaultStationConfig(),
  }));
  const [activePreset, setActivePreset] = useState<CameraPresetId>('reference');
  const [selectedTarget, setSelectedTarget] = useState<InspectTargetId>(null);
  const [customCatalog, setCustomCatalog] = useState<Record<string, CelestialInfo>>({});
  const [customPlanetCount, setCustomPlanetCount] = useState(0);
  const [customBlackHoles, setCustomBlackHoles] = useState<CustomBlackHoleSettings[]>([]);
  const [cinematicBlackHoles, setCinematicBlackHoles] = useState<CinematicBlackHoleSummary[]>([]);
  const [multiBlackHoles, setMultiBlackHoles] = useState<MultiBlackHoleItem[]>([]);
  const [pendingPlacement, setPendingPlacement] = useState<PendingPlacementState>(
    DEFAULT_PENDING_PLACEMENT,
  );
  const [followingLabel, setFollowingLabel] = useState<string | null>(null);
  const [followingFleetId, setFollowingFleetId] = useState<string | null>(null);
  const [absorbedCount, setAbsorbedCount] = useState(0);
  const [collisionCount, setCollisionCount] = useState(0);
  const [mergedCount, setMergedCount] = useState(0);
  const [capturedCount, setCapturedCount] = useState(0);
  const [civCount, setCivCount] = useState(0);
  const [fleetCount, setFleetCount] = useState(0);
  const [fleets, setFleets] = useState<FleetSummaryItem[]>([]);
  const [playerKills, setPlayerKills] = useState(0);
  const [playerPlanetsDestroyed, setPlayerPlanetsDestroyed] = useState(0);
  const [playerHp, setPlayerHp] = useState(8500);
  const [playerMaxHp, setPlayerMaxHp] = useState(8500);
  const [playerLevel, setPlayerLevel] = useState(1);
  const [playerMaxLevel, setPlayerMaxLevel] = useState(35);
  const [playerEscortsAlive, setPlayerEscortsAlive] = useState(0);
  const [playerEscortsMax, setPlayerEscortsMax] = useState(0);
  const [playerShieldHp, setPlayerShieldHp] = useState(0);
  const [playerShieldMaxHp, setPlayerShieldMaxHp] = useState(0);
  const [playerShieldTier, setPlayerShieldTier] = useState(1);
  const [playerShieldRecharging, setPlayerShieldRecharging] = useState(false);
  const [playerEscortsEngaging, setPlayerEscortsEngaging] = useState(0);
  const [pilotInspectZoom, setPilotInspectZoom] = useState(1.0);
  const [binaryMerged, setBinaryMerged] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [stationTelemetry, setStationTelemetry] = useState<StationTelemetry>(() =>
    createInitialStationTelemetry(createDefaultStationConfig()),
  );
  const latestStationTelemetryRef = useRef<StationTelemetry>(stationTelemetry);
  const [stationDrawerOpen, setStationDrawerOpen] = useState(false);
  const [pilotShipDesignOpen, setPilotShipDesignOpen] = useState(false);
  const [playerJumpTelemetry, setPlayerJumpTelemetry] = useState<{
    phase: StationJumpPhase;
    progress: number;
    label: string;
    magPhase: MagneticCannonPhase;
    magCooldown: number;
    magCooldownMax: number;
    lockedTargetLabel: string | null;
    stationLockedTargetLabel?: string | null;
  }>({
    phase: 'idle',
    progress: 0,
    label: '',
    magPhase: 'idle',
    magCooldown: 0,
    magCooldownMax: 7.5,
    lockedTargetLabel: null,
    stationLockedTargetLabel: null,
  });
  const [jumpPickState, setJumpPickState] = useState<{
    active: boolean;
    target: 'station' | 'player';
    distance: number;
    safe: boolean;
    placed: boolean;
    coords: { x: number; y: number; z: number };
  }>({
    active: false,
    target: 'player',
    distance: 120,
    safe: true,
    placed: false,
    coords: { x: 0, y: 0, z: 0 },
  });
  const [playerTierName, setPlayerTierName] = useState('BASIC CLASS');
  const [shipUpgradeNotice, setShipUpgradeNotice] = useState<ShipVisualUpgradeNotice | null>(null);
  const [explosionStatus, setExplosionStatus] = useState<PlanetExplosionRuntimeStatus>(DEFAULT_EXPLOSION_STATUS);
  const [binaryStatus, setBinaryStatus] = useState<BinaryGravityRuntimeStatus>(DEFAULT_BINARY_STATUS);
  const upgradeNoticeTimerRef = useRef<number | null>(null);

  // Respect prefers-reduced-motion on initial load
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setConfig((prev) => ({ ...prev, speed: 0.2 }));
    }
  }, []);

  // Mount Three.js scene once in isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    clearPersonalStationConfig();
    clearPlayerShipDesigns();
    try {
      window.localStorage.removeItem('spacefighter_skin_v1');
    } catch {
      // ignore storage errors
    }
    const initialSimConfig: SimulationConfig = {
      ...DEFAULT_CONFIG,
      ionCannonGraphics: loadIonCannonGraphicsTier(),
      playerShipDesigns: loadPlayerShipDesigns(),
      stationConfig: createDefaultStationConfig(),
    };
    let controller: BlackHoleController;
    try {
      setInitError(null);
      controller = initBlackHoleScene(mountEl, initialSimConfig, {
      onSelectTarget: (target) => setSelectedTarget(target),
      onFollowChange: (label) => {
        setFollowingLabel(label);
        if (!label) {
          setFollowingFleetId(null);
        }
      },
      onCinematicYield: () => {
        setConfig((prev) =>
          prev.cinematicCamera.cinematicEnabled
            ? {
                ...prev,
                cinematicCamera: {
                  ...prev.cinematicCamera,
                  cinematicEnabled: false,
                },
              }
            : prev,
        );
      },
      onWebGLContextChange: (lost) => setContextLost(lost),
      onPhysicsStats: (
        absorbed,
        collisions,
        mergedPlanets,
        capturedSatellites,
        mergedBH,
        activeCivs = 0,
        activeFleets = 0,
        pKills = 0,
        pPlanets = 0,
        pHp = 8500,
        pMaxHp = 8500,
        pLevel = 1,
        pMaxLevel = 35,
        pEscortsAlive = 0,
        pEscortsMax = 0,
        pTierName,
        _pTierRoman,
        pShieldHp = 0,
        pShieldMaxHp = 0,
        pShieldTier = 1,
        pShieldRecharging = false,
        pEscortsEngaging = 0,
      ) => {
        setAbsorbedCount(absorbed);
        setCollisionCount(collisions);
        setMergedCount(mergedPlanets);
        setCapturedCount(capturedSatellites);
        setBinaryMerged(mergedBH);
        setCivCount(activeCivs);
        setFleetCount(activeFleets);
        setPlayerKills(pKills);
        setPlayerPlanetsDestroyed(pPlanets);
        setPlayerHp(pHp);
        setPlayerMaxHp(pMaxHp);
        setPlayerLevel(pLevel);
        setPlayerMaxLevel(pMaxLevel);
        setPlayerEscortsAlive(pEscortsAlive);
        setPlayerEscortsMax(pEscortsMax);
        if (pTierName) setPlayerTierName(pTierName);
        setPlayerShieldHp(pShieldHp);
        setPlayerShieldMaxHp(pShieldMaxHp);
        setPlayerShieldTier(pShieldTier);
        setPlayerShieldRecharging(pShieldRecharging);
        setPlayerEscortsEngaging(pEscortsEngaging);
      },
      onShipUpgradeNotice: (notice) => {
        setShipUpgradeNotice(notice);
        if (upgradeNoticeTimerRef.current) {
          window.clearTimeout(upgradeNoticeTimerRef.current);
        }
        upgradeNoticeTimerRef.current = window.setTimeout(() => {
          setShipUpgradeNotice(null);
          upgradeNoticeTimerRef.current = null;
        }, 3800);
      },
      onCustomCatalogChange: (catalog, activeCount) => {
        setCustomCatalog(catalog);
        setCustomPlanetCount(activeCount);
      },
      onCustomBlackHolesChange: (bhs) => {
        setCustomBlackHoles(bhs);
      },
      onCinematicBlackHolesChange: (bhs) => {
        setCinematicBlackHoles(bhs);
        const primary = bhs.find((b) => b.isPrimary);
        if (primary) {
          setConfig((prev) =>
            areBh3ConfigsEqual(prev.bh3, primary.config)
              ? prev
              : { ...prev, bh3: { ...primary.config } },
          );
        }
      },
      onMultiBlackHolesChange: (items) => {
        setMultiBlackHoles(items);
      },
      onPendingPlacementChange: (placement) => {
        setPendingPlacement(placement);
      },
      onFleetsChange: (items) => {
        setFleets(items);
      },
      onStationTelemetry: (telemetry) => {
        const prev = latestStationTelemetryRef.current;
        latestStationTelemetryRef.current = telemetry;
        if (
          stationModeRef.current ||
          prev.deployed !== telemetry.deployed ||
          prev.destroyed !== telemetry.destroyed ||
          prev.playerLinkedActive !== telemetry.playerLinkedActive
        ) {
          setStationTelemetry(telemetry);
        }
      },
      onStationRelationChange: (rel) => {
        setConfig((prev) => {
          const cur = prev.stationConfig ?? createDefaultStationConfig();
          if (cur.playerRelation === rel) return prev;
          return { ...prev, stationConfig: { ...cur, playerRelation: rel } };
        });
      },
      onStationUpgradesChange: (upgrades) => {
        setConfig((prev) => {
          const cur = prev.stationConfig ?? createDefaultStationConfig();
          return { ...prev, stationConfig: { ...cur, upgrades: { ...upgrades } } };
        });
      },
      onPlayerJumpTelemetry: (info) => {
        setPlayerJumpTelemetry(info);
      },
      onJumpPickStateChange: (state) => {
        setJumpPickState(state);
      },
      onCinematicStatus: (exp, bin) => {
        setExplosionStatus(exp);
        setBinaryStatus(bin);
      },
    });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setInitError(message || 'Không thể khởi tạo ngữ cảnh đồ họa 3D.');
      return;
    }
    controllerRef.current = controller;
    controller.setOnPilotInspectZoom((z) => {
      setPilotInspectZoom(Number(z.toFixed(2)));
    });

    return () => {
      if (upgradeNoticeTimerRef.current) {
        window.clearTimeout(upgradeNoticeTimerRef.current);
        upgradeNoticeTimerRef.current = null;
      }
      controller.setOnPilotInspectZoom(null);
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync simulation configuration updates without tearing down WebGL
  const pilotModeRef = useRef(config.pilotMode);
  const stationModeRef = useRef(config.stationMode);
  const dockCollapsedRef = useRef(dockCollapsed);
  const lastSavedIonTierRef = useRef(config.ionCannonGraphics);
  useEffect(() => {
    pilotModeRef.current = config.pilotMode;
    const enteringStation = Boolean(config.stationMode && !stationModeRef.current);
    stationModeRef.current = config.stationMode;
    if (enteringStation) {
      setStationTelemetry(latestStationTelemetryRef.current);
    }
    if (lastSavedIonTierRef.current !== config.ionCannonGraphics) {
      lastSavedIonTierRef.current = config.ionCannonGraphics;
      saveIonCannonGraphicsTier(config.ionCannonGraphics);
    }
    const uiInspectFocus = Boolean(
      (config.pilotMode && config.pilotInspect360) ||
        (config.pilotMode && pilotShipDesignOpen),
    );
    controllerRef.current?.updateConfig({ ...config, uiInspectFocus });
  }, [config, pilotShipDesignOpen]);
  useEffect(() => {
    dockCollapsedRef.current = dockCollapsed;
  }, [dockCollapsed]);

  // Keyboard shortcuts: 'O' Station, 'H' HUD, 'F' Free Cam, 'P' Pilot Ship, '1-5' Weapons, Space Pause/Fire
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const code = e.code;
      const keyLow = e.key.toLowerCase();

      if (code === 'KeyO' || keyLow === 'o') {
        if (e.repeat) return;
        setConfig((prev) => {
          const nextStation = !prev.stationMode;
          if (nextStation) {
            if (!dockCollapsedRef.current) setDockCollapsed(true);
            setSelectedTarget(null);
            setFollowingFleetId(null);
          }
          return {
            ...prev,
            stationMode: nextStation,
            pilotMode: nextStation ? false : prev.pilotMode,
            pilotInspect360: nextStation ? false : prev.pilotInspect360,
            pilotCockpitView: nextStation ? false : prev.pilotCockpitView,
            pilotInspectThrottle: nextStation ? 0 : prev.pilotInspectThrottle,
            freeCameraMode: nextStation ? false : prev.freeCameraMode,
            starMoveMode: nextStation ? false : prev.starMoveMode,
            bh3MoveMode: nextStation ? false : prev.bh3MoveMode,
            clickSpawnMode: nextStation ? 'off' : prev.clickSpawnMode,
          };
        });
        return;
      }

      if (stationModeRef.current) {
        const presetByDigit: Record<string, StationCameraPreset> = {
          Digit1: 'overview',
          Digit2: 'tactical',
          Digit3: 'core',
          Digit4: 'turrets',
          Digit5: 'closeup',
        };
        if (presetByDigit[code]) {
          if (!e.repeat) {
            controllerRef.current?.stationCommand({
              type: 'set_camera',
              preset: presetByDigit[code],
            });
          }
          return;
        }
        if (code === 'KeyX' || keyLow === 'x') {
          if (!e.repeat) controllerRef.current?.stationCommand({ type: 'stop' });
          return;
        }
        if (code === 'KeyJ' || keyLow === 'j') {
          if (!e.repeat) {
            controllerRef.current?.stationCommand({
              type: 'open_jump_portal',
              destination: 'forward',
            });
          }
          return;
        }
        if (code === 'KeyB' || keyLow === 'b') {
          if (!e.repeat) {
            controllerRef.current?.stationCommand({ type: 'fire_magnetic_sphere' });
          }
          return;
        }
        if (code === 'Space' || e.key === ' ') {
          e.preventDefault();
          return;
        }
      }

      if (code === 'KeyH' || keyLow === 'h') {
        if (e.repeat) return;
        setDockCollapsed((prev) => !prev);
      } else if (code === 'KeyP' || keyLow === 'p') {
        if (e.repeat) return;
        setConfig((prev) => {
          const nextPilot = !prev.pilotMode;
          if (nextPilot) {
            if (!dockCollapsedRef.current) setDockCollapsed(true);
            setSelectedTarget(null);
          }
          controllerRef.current?.setPilotInspectAutoSpin(false);
          return {
            ...prev,
            pilotMode: nextPilot,
            pilotInspect360: false,
            pilotCockpitView: false,
            pilotInspectThrottle: 0,
            stationMode: nextPilot ? false : prev.stationMode,
            freeCameraMode: nextPilot ? false : prev.freeCameraMode,
            starMoveMode: nextPilot ? false : prev.starMoveMode,
            bh3MoveMode: nextPilot ? false : prev.bh3MoveMode,
            clickSpawnMode: nextPilot ? 'off' : prev.clickSpawnMode,
          };
        });
      } else if (code === 'KeyV' || keyLow === 'v') {
        if (e.repeat) return;
        if (pilotModeRef.current) {
          setConfig((prev) =>
            prev.pilotMode
              ? {
                  ...prev,
                  pilotCockpitView: !prev.pilotCockpitView,
                  pilotInspect360: !prev.pilotCockpitView ? false : prev.pilotInspect360,
                }
              : prev,
          );
        }
      } else if (code === 'KeyF' || keyLow === 'f') {
        if (e.repeat) return;
        controllerRef.current?.setPilotInspectAutoSpin(false);
        setConfig((prev) => ({
          ...prev,
          freeCameraMode: !prev.freeCameraMode,
          pilotMode: !prev.freeCameraMode ? false : prev.pilotMode,
          pilotInspect360: !prev.freeCameraMode ? false : prev.pilotInspect360,
          pilotCockpitView: !prev.freeCameraMode ? false : prev.pilotCockpitView,
          pilotInspectThrottle: !prev.freeCameraMode ? 0 : prev.pilotInspectThrottle,
          stationMode: !prev.freeCameraMode ? false : prev.stationMode,
        }));
      } else if (code === 'Digit1' || e.key === '1') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'plasma_cannon' } : prev));
      } else if (code === 'Digit2' || e.key === '2') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'missile_salvo' } : prev));
      } else if (code === 'Digit3' || e.key === '3') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'ion_beam' } : prev));
      } else if (code === 'Digit4' || e.key === '4') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'nova_bomb' } : prev));
      } else if (code === 'Digit5' || e.key === '5') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'black_hole_orb' } : prev));
      } else if (code === 'Digit6' || e.key === '6') {
        if (e.repeat) return;
        setConfig((prev) => (prev.pilotMode ? { ...prev, pilotWeaponMode: 'magnetic_sphere' } : prev));
      } else if (code === 'KeyX' || keyLow === 'x') {
        if (e.repeat) return;
        if (pilotModeRef.current) {
          controllerRef.current?.stopPilotShip();
        }
      } else if (code === 'KeyC' || keyLow === 'c') {
        if (e.repeat) return;
        setConfig((prev) => {
          if (!prev.pilotMode) return prev;
          const tiers: PilotSpeedTier[] = [1, 2, 3, 4, 6, 8];
          const curIdx = tiers.indexOf(prev.pilotSpeedTier);
          const nextTier = tiers[(curIdx + 1) % tiers.length] ?? 1;
          return { ...prev, pilotSpeedTier: nextTier };
        });
      } else if (code === 'KeyV' || keyLow === 'v') {
        if (e.repeat) return;
        setConfig((prev) =>
          prev.pilotMode
            ? { ...prev, pilotHyperJumpEnabled: !prev.pilotHyperJumpEnabled }
            : prev,
        );
      } else if (code === 'KeyJ' || keyLow === 'j') {
        if (e.repeat) return;
        if (pilotModeRef.current) {
          controllerRef.current?.startJumpPointPick('player');
        }
      } else if (code === 'KeyG' || keyLow === 'g') {
        if (e.repeat) return;
        setConfig((prev) =>
          prev.pilotMode
            ? { ...prev, pilotShieldEnabled: !prev.pilotShieldEnabled }
            : prev,
        );
      } else if (code === 'KeyB' || keyLow === 'b') {
        if (e.repeat) return;
        setConfig((prev) => {
          if (!prev.pilotMode) return prev;
          const layerOpts: PilotShieldLayers[] = [1, 2, 3];
          const curIdx = layerOpts.indexOf(prev.pilotShieldLayers);
          const nextLayers = layerOpts[(curIdx + 1) % layerOpts.length] ?? 2;
          return { ...prev, pilotShieldLayers: nextLayers };
        });
      } else if (code === 'KeyT' || keyLow === 't') {
        if (e.repeat) return;
        setConfig((prev) => {
          if (!prev.pilotMode) return prev;
          const formations: PilotEscortFormation[] = ['arrow', 'diamond', 'ring', 'columns', 'wall'];
          const curIdx = formations.indexOf(prev.pilotEscortFormation);
          const nextForm = formations[(curIdx + 1) % formations.length] ?? 'arrow';
          return { ...prev, pilotEscortFormation: nextForm };
        });
      } else if (code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (e.repeat) return;
        if (pilotModeRef.current) {
          if (!dockCollapsedRef.current) setDockCollapsed(true);
          controllerRef.current?.triggerPilotAttack();
        } else {
          setConfig((prev) => ({ ...prev, paused: !prev.paused }));
        }
      } else if (
        pilotModeRef.current &&
        (code === 'ShiftLeft' ||
          code === 'ShiftRight' ||
          code === 'KeyW' ||
          code === 'KeyS' ||
          code === 'KeyA' ||
          code === 'KeyD' ||
          code === 'KeyE' ||
          code === 'KeyQ' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight')
      ) {
        if (!dockCollapsedRef.current) {
          setDockCollapsed(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Clear inspect selection if its target visibility, central BH type, or binary mode is turned off
  useEffect(() => {
    if (!selectedTarget) return;
    if (
      (selectedTarget === 'horizon' || selectedTarget === 'disk') &&
      config.centralBlackHoleType !== 'bh1'
    ) {
      setSelectedTarget(null);
      return;
    }
    if (
      selectedTarget === 'blackhole2' &&
      config.centralBlackHoleType !== 'bh2' &&
      (!config.binaryBlackHole || binaryMerged || config.centralBlackHoleType !== 'bh1')
    ) {
      setSelectedTarget(null);
      return;
    }
    if (selectedTarget === 'blackhole3' && config.centralBlackHoleType !== 'bh3') {
      setSelectedTarget(null);
      return;
    }
    const targetToKey: Record<string, keyof SimulationConfig['visibleBodies']> = {
      planet: 'crimson',
      ringed: 'ringed',
      sun: 'sun',
      dwarf: 'dwarf',
      asteroids: 'asteroids',
      magma: 'magma',
      ocean: 'ocean',
      emerald: 'emerald',
      ice_ringed: 'ice_ringed',
      violet_gas: 'violet_gas',
    };
    const key = targetToKey[selectedTarget];
    if (key && !config.visibleBodies[key]) {
      setSelectedTarget(null);
    }
  }, [
    config.binaryBlackHole,
    config.centralBlackHoleType,
    config.visibleBodies,
    binaryMerged,
    selectedTarget,
  ]);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    setFollowingFleetId(null);
    setConfig((prev) => (prev.freeCameraMode ? { ...prev, freeCameraMode: false } : prev));
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleFocusBody = useCallback((targetId: string) => {
    setFollowingFleetId(null);
    setSelectedTarget(targetId);
    controllerRef.current?.setMagLockTargetId(targetId);
    setConfig((prev) => (prev.freeCameraMode ? { ...prev, freeCameraMode: false } : prev));
    controllerRef.current?.focusTarget(targetId);
  }, []);

  const handleFocusFleet = useCallback((fleetId: string) => {
    setSelectedTarget(null);
    setFollowingFleetId(fleetId);
    controllerRef.current?.setMagLockTargetId(`fleet:${fleetId}`);
    setConfig((prev) =>
      prev.pilotMode || prev.freeCameraMode
        ? { ...prev, pilotMode: false, freeCameraMode: false }
        : prev,
    );
    window.setTimeout(() => {
      controllerRef.current?.focusTarget(`fleet:${fleetId}`);
    }, 0);
  }, []);

  const handleStopFollowing = useCallback(() => {
    setFollowingFleetId(null);
    controllerRef.current?.stopFollowing();
    setConfig((prev) =>
      prev.starMoveMode || prev.bh3MoveMode
        ? { ...prev, starMoveMode: false, bh3MoveMode: false }
        : prev,
    );
  }, []);

  const handleNudgeCamera = useCallback((dir: CameraNudgeDirection, stepScale = 1) => {
    controllerRef.current?.nudgeCamera(dir, stepScale);
  }, []);

  const handleResetOrbits = useCallback(() => {
    controllerRef.current?.resetOrbits();
  }, []);

  const handleResetBinary = useCallback(() => {
    controllerRef.current?.resetBinary();
  }, []);

  const handleUpdateCustomBlackHole = useCallback(
    (id: string, patch: Partial<CustomBlackHoleSettings>) => {
      controllerRef.current?.updateCustomBlackHole(id, patch);
    },
    [],
  );

  const handleRemoveCustomBlackHole = useCallback((id: string) => {
    controllerRef.current?.removeCustomBlackHole(id);
    setSelectedTarget((prev) => (prev === id ? null : prev));
  }, []);

  const handleClearCustomBlackHoles = useCallback(() => {
    controllerRef.current?.clearCustomBlackHoles();
    setSelectedTarget((prev) => (prev && prev.startsWith('custom_bh_') ? null : prev));
  }, []);

  const handleDuplicateCinematicBh = useCallback((sourceId?: string) => {
    return controllerRef.current?.duplicateCinematicBlackHole(sourceId) ?? null;
  }, []);

  const handleUpdateCinematicBh = useCallback(
    (id: string, patch: Partial<BlackHole3Config>) => {
      controllerRef.current?.updateCinematicBlackHole(id, patch);
    },
    [],
  );

  const handleRemoveCinematicBh = useCallback((id: string) => {
    controllerRef.current?.removeCinematicBlackHole(id);
    setSelectedTarget((prev) => (prev === id ? null : prev));
  }, []);

  const handleResetCinematicBhs = useCallback(() => {
    controllerRef.current?.resetCinematicBlackHoles();
  }, []);

  const handleAddMultiBlackHole = useCallback((style: CentralBlackHoleType) => {
    return controllerRef.current?.addMultiBlackHole(style) ?? null;
  }, []);

  const handleRemoveMultiBlackHoleByStyle = useCallback((style: CentralBlackHoleType) => {
    const removed = controllerRef.current?.removeMultiBlackHoleByStyle(style) ?? false;
    if (removed) {
      setSelectedTarget(null);
    }
    return removed;
  }, []);

  const handleClearAllMultiBlackHoles = useCallback(() => {
    controllerRef.current?.clearAllMultiBlackHoles();
    setSelectedTarget((prev) =>
      prev && (prev.startsWith('custom_bh_') || prev.startsWith('bh3_copy_')) ? null : prev,
    );
  }, []);

  const handleRemoveMultiBhById = useCallback(
    (id: string) => {
      if (id === 'blackhole2' && (config.centralBlackHoleType ?? 'bh3') !== 'bh2') {
        setConfig((prev) => ({ ...prev, binaryBlackHole: false }));
        setSelectedTarget((prev) => (prev === 'blackhole2' ? null : prev));
        return true;
      }
      const removed = controllerRef.current?.removeMultiBhById(id) ?? false;
      if (removed) {
        setSelectedTarget((prev) => (prev === id ? null : prev));
      }
      return removed;
    },
    [config.centralBlackHoleType],
  );

  const handleConfirmPendingPlacement = useCallback(() => {
    const createdId = controllerRef.current?.confirmPendingPlacement() ?? null;
    if (createdId) {
      setSelectedTarget(createdId);
    }
    return createdId;
  }, []);

  const handleUnlockPendingPlacement = useCallback(() => {
    controllerRef.current?.unlockPendingPlacement();
  }, []);

  const handleCancelPendingPlacement = useCallback(() => {
    controllerRef.current?.cancelPendingPlacement();
    setConfig((prev) =>
      prev.clickSpawnMode === 'blackhole' ||
      prev.clickSpawnMode === 'blackhole2' ||
      prev.clickSpawnMode === 'blackhole3'
        ? { ...prev, clickSpawnMode: 'off' }
        : prev,
    );
  }, []);

  const handleResetMultiBhScope = useCallback(
    (scope: MultiBhResetScope, selectedBhId?: string) => {
      if (scope === 'params') {
        if (selectedBhId && selectedBhId.startsWith('custom_bh_')) {
          controllerRef.current?.updateCustomBlackHole(selectedBhId, {
            size: 1.0,
            horizonScale: 1.0,
            gravityStrength: 1.15,
            gravityInfluenceRadius: 48,
            diskBrightness: 1.2,
            diskGlowSize: 1.0,
            diskParticleCount: 45000,
            diskRotationSpeed: 1.2,
            diskThickness: 1.0,
            spinTiltX: 0,
            spinTiltZ: 0,
            jetIntensity: 1.0,
            lensingIntensity: 1.2,
            dopplerBeaming: true,
            massRatio: 0.72,
          });
        } else if (selectedBhId && selectedBhId.startsWith('bh3_copy_')) {
          controllerRef.current?.updateCinematicBlackHole(selectedBhId, {
            size: DEFAULT_BH3_CONFIG.size,
            horizonScale: DEFAULT_BH3_CONFIG.horizonScale,
            massRatio: DEFAULT_BH3_CONFIG.massRatio,
            gravityStrength: DEFAULT_BH3_CONFIG.gravityStrength,
            gravityInfluenceRadius: DEFAULT_BH3_CONFIG.gravityInfluenceRadius,
            swirlIntensity: DEFAULT_BH3_CONFIG.swirlIntensity,
            diskRotationSpeed: DEFAULT_BH3_CONFIG.diskRotationSpeed,
            spinDirection: DEFAULT_BH3_CONFIG.spinDirection,
            diskIntensity: DEFAULT_BH3_CONFIG.diskIntensity,
            temperatureKelvin: DEFAULT_BH3_CONFIG.temperatureKelvin,
            diskBrightness: DEFAULT_BH3_CONFIG.diskBrightness,
            diskGlowSize: DEFAULT_BH3_CONFIG.diskGlowSize,
            glowIntensity: DEFAULT_BH3_CONFIG.glowIntensity,
            lightBending: DEFAULT_BH3_CONFIG.lightBending,
            lensingIntensity: DEFAULT_BH3_CONFIG.lensingIntensity,
            jetIntensity: DEFAULT_BH3_CONFIG.jetIntensity,
            dustDensity: DEFAULT_BH3_CONFIG.dustDensity,
            blurSoftness: DEFAULT_BH3_CONFIG.blurSoftness,
            contrast: DEFAULT_BH3_CONFIG.contrast,
            tiltAngle: DEFAULT_BH3_CONFIG.tiltAngle,
            rollAngle: DEFAULT_BH3_CONFIG.rollAngle,
            yawAngle: DEFAULT_BH3_CONFIG.yawAngle,
            dopplerBeaming: DEFAULT_BH3_CONFIG.dopplerBeaming,
            showDisk: DEFAULT_BH3_CONFIG.showDisk,
            showLensing: DEFAULT_BH3_CONFIG.showLensing,
            showJets: DEFAULT_BH3_CONFIG.showJets,
            showDustShroud: DEFAULT_BH3_CONFIG.showDustShroud,
          });
        } else if (selectedBhId === 'blackhole3') {
          setConfig((prev) => ({
            ...prev,
            bh3: {
              ...DEFAULT_BH3_CONFIG,
              visible: prev.bh3.visible,
              posX: prev.bh3.posX,
              posY: prev.bh3.posY,
              posZ: prev.bh3.posZ,
            },
          }));
        } else {
          setConfig((prev) => ({
            ...prev,
            bh2: {
              ...DEFAULT_BH2_CONFIG,
              orbitDistance: prev.bh2.orbitDistance,
              orbitInclination: prev.bh2.orbitInclination,
              orbitAzimuthOffset: prev.bh2.orbitAzimuthOffset,
              orbitSpeed: prev.bh2.orbitSpeed,
              interactionEnabled: prev.bh2.interactionEnabled,
              interactionMode: prev.bh2.interactionMode,
            },
          }));
        }
        controllerRef.current?.resetMultiBhScope('params');
        return;
      }

      if (scope === 'orbit') {
        setConfig((prev) => ({
          ...prev,
          bh2: {
            ...prev.bh2,
            orbitDistance: DEFAULT_BH2_CONFIG.orbitDistance,
            orbitInclination: DEFAULT_BH2_CONFIG.orbitInclination,
            orbitAzimuthOffset: DEFAULT_BH2_CONFIG.orbitAzimuthOffset,
            orbitSpeed: DEFAULT_BH2_CONFIG.orbitSpeed,
          },
        }));
        controllerRef.current?.resetMultiBhScope('orbit');
        return;
      }

      if (scope === 'interaction') {
        setBinaryMerged(false);
        setConfig((prev) => ({
          ...prev,
          binaryInspiral: false,
          bh2: {
            ...prev.bh2,
            interactionEnabled: false,
            interactionMode: 'barycenter',
          },
          binaryGravity: {
            ...prev.binaryGravity,
            mergerModeEnabled: false,
            multiBhMode: undefined,
            multiBhModes: [],
            selectedPairIds: null,
            interactionGroupIds: [],
          },
        }));
        controllerRef.current?.resetMultiBhScope('interaction');
        return;
      }

      // 'system'
      setBinaryMerged(false);
      setSelectedTarget((prev) =>
        prev && (prev === 'blackhole2' || prev.startsWith('custom_bh_') || prev.startsWith('bh3_copy_'))
          ? null
          : prev,
      );
      setConfig((prev) => ({
        ...prev,
        binaryBlackHole: false,
        binaryInspiral: false,
        clickSpawnMode:
          prev.clickSpawnMode === 'blackhole' ||
          prev.clickSpawnMode === 'blackhole2' ||
          prev.clickSpawnMode === 'blackhole3'
            ? 'off'
            : prev.clickSpawnMode,
        bh2: { ...DEFAULT_BH2_CONFIG },
        binaryGravity: { ...DEFAULT_BINARY_GRAVITY_CONFIG },
      }));
      controllerRef.current?.resetMultiBhScope('system');
    },
    [],
  );

  const handleClearCustomPlanets = useCallback(() => {
    controllerRef.current?.clearCustomPlanets();
    setSelectedTarget((prev) =>
      prev && prev.startsWith('custom_') && !prev.startsWith('custom_bh_') ? null : prev,
    );
  }, []);

  const handleSpawnStarSystem = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      showOrbitPath: true,
      planetMutualGravity: true,
      starCaptureEnabled: true,
      planetGravityScale: Math.max(prev.planetGravityScale, 1.15),
    }));
    controllerRef.current?.spawnStarSystem();
  }, []);

  const handleChangeEvolutionBranch = useCallback((id: string, branch: EvolutionBranch) => {
    controllerRef.current?.setBodyEvolutionBranch(id, branch);
  }, []);

  const handleStepEvolutionStage = useCallback((id: string, delta: number) => {
    controllerRef.current?.stepBodyEvolutionStage(id, delta);
  }, []);

  const handleSpawnAsteroidDiskPlanet = useCallback(() => {
    controllerRef.current?.spawnPlanetWithAsteroidDisk();
  }, []);

  const handleSpawnMultiMoonPlanet = useCallback(() => {
    controllerRef.current?.spawnPlanetWithMoons();
  }, []);

  const handleSpawnDustCloud = useCallback(() => {
    controllerRef.current?.spawnDustCloud();
  }, []);

  const handleTriggerPilotAttack = useCallback(() => {
    controllerRef.current?.triggerPilotAttack();
  }, []);

  const handleStopPilotShip = useCallback(() => {
    controllerRef.current?.stopPilotShip();
    setConfig((prev) =>
      prev.pilotInspectThrottle ? { ...prev, pilotInspectThrottle: 0 } : prev,
    );
  }, []);

  const handleSetPilotInspectZoom = useCallback((zoom: number) => {
    const clamped = Math.min(4.5, Math.max(0.12, zoom));
    setPilotInspectZoom(Number(clamped.toFixed(2)));
    controllerRef.current?.setPilotInspectZoom(clamped);
  }, []);

  const handleSetPilotInspectAutoSpin = useCallback((enabled: boolean) => {
    controllerRef.current?.setPilotInspectAutoSpin(enabled);
  }, []);

  const handleSetPilotInspectAngle = useCallback(
    (yawOffset: number, pitch: number, zoom?: number) => {
      controllerRef.current?.setPilotInspectAngle(yawOffset, pitch, zoom);
      if (typeof zoom === 'number') {
        setPilotInspectZoom(Number(Math.min(4.5, Math.max(0.12, zoom)).toFixed(2)));
      }
    },
    [],
  );

  const handleSetPlayerShipLevel = useCallback(
    (level: number) => {
      controllerRef.current?.setPlayerShipLevel(config.pilotShipClass, level);
    },
    [config.pilotShipClass],
  );

  const handleChangeQuality = useCallback((tier: GraphicsQualityTier) => {
    setConfig((prev) => ({ ...prev, graphicsQuality: tier }));
  }, []);

  const handleChangeIonCannonGraphics = useCallback((tier: IonCannonGraphicsTier) => {
    saveIonCannonGraphicsTier(tier);
    setConfig((prev) => ({ ...prev, ionCannonGraphics: tier }));
  }, []);

  const handleStartPlanetExplosion = useCallback((targetId: string, startStage: 1 | 2 | 3 | 4 = 1) => {
    setConfig((prev) => ({
      ...prev,
      paused: false,
      planetExplosion: {
        ...prev.planetExplosion,
        active: true,
        paused: false,
        targetBodyId: targetId,
        stageMode: startStage === 1 ? 'auto' : startStage,
      },
    }));
    controllerRef.current?.startPlanetExplosion(targetId, startStage);
  }, []);

  const handleJumpExplosionStage = useCallback((targetId: string, stage: PlanetExplosionStageMode) => {
    setConfig((prev) => ({
      ...prev,
      paused: false,
      planetExplosion: {
        ...prev.planetExplosion,
        active: true,
        paused: false,
        targetBodyId: targetId,
        stageMode: stage,
      },
    }));
    controllerRef.current?.jumpPlanetExplosionStage(targetId, stage === 'auto' ? 1 : stage);
  }, []);

  const handleRestoreExplodedPlanet = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      planetExplosion: {
        ...prev.planetExplosion,
        active: false,
        paused: false,
        stageMode: 'auto',
      },
    }));
    controllerRef.current?.restoreExplodedPlanet();
  }, []);

  const handlePlacePlanetInTidalZone = useCallback((targetId: string) => {
    setConfig((prev) => ({
      ...prev,
      gravityEnabled: true,
      planetExplosion: {
        ...prev.planetExplosion,
        targetBodyId: targetId,
        tidalStretchEnabled: true,
      },
    }));
    controllerRef.current?.placePlanetInTidalZone(targetId);
  }, []);

  const handleSelectCinematicShot = useCallback((shot: CinematicCameraShotId) => {
    setFollowingFleetId(null);
    const keepDirector = shot === 'auto_director' || shot === 'debris_follow';
    setConfig((prev) => ({
      ...prev,
      freeCameraMode: false,
      cinematicCamera: {
        ...prev.cinematicCamera,
        cinematicEnabled: keepDirector,
        activeShot: shot,
      },
    }));
    controllerRef.current?.selectCinematicShot(shot);
  }, []);

  const handleChangePlayerShipDesign = useCallback(
    (slot: PlayerShipDesignSlot, nextDesign: PlayerShipDesignConfig) => {
      setConfig((prev) => {
        const base: PlayerShipDesignState = prev.playerShipDesigns ?? loadPlayerShipDesigns();
        const updated: PlayerShipDesignState = {
          ...base,
          [slot]: nextDesign,
        };
        return {
          ...prev,
          playerShipDesigns: updated,
        };
      });
    },
    [],
  );

  const handleChangeStationConfig = useCallback((next: PersonalStationConfig) => {
    setConfig((prev) => ({ ...prev, stationConfig: next }));
  }, []);

  const handleStationCommand = useCallback((cmd: StationCommand) => {
    controllerRef.current?.stationCommand(cmd);
  }, []);

  const handleSetStationRelation = useCallback((relation: StationPlayerRelation) => {
    setConfig((prev) => {
      const cur = prev.stationConfig ?? createDefaultStationConfig();
      if (cur.playerRelation === relation) return prev;
      return { ...prev, stationConfig: { ...cur, playerRelation: relation } };
    });
    controllerRef.current?.stationCommand({ type: 'set_player_relation', relation });
  }, []);

  const handleEnterStation = useCallback(() => {
    setDockCollapsed(true);
    setSelectedTarget(null);
    setFollowingFleetId(null);
    setPilotShipDesignOpen(false);
    setConfig((prev) => ({
      ...prev,
      stationMode: true,
      pilotMode: false,
      pilotInspect360: false,
      pilotCockpitView: false,
      pilotInspectThrottle: 0,
      freeCameraMode: false,
      starMoveMode: false,
      bh3MoveMode: false,
      clickSpawnMode: 'off',
    }));
  }, []);

  const handleSwitchFromStation = useCallback(
    (target: 'cruiser' | 'fortress' | 'exit') => {
      if (target === 'exit') {
        setConfig((prev) => ({ ...prev, stationMode: false }));
      } else {
        setConfig((prev) => ({
          ...prev,
          stationMode: false,
          pilotMode: true,
          pilotInspect360: false,
          pilotCockpitView: false,
          pilotInspectThrottle: 0,
          pilotShipClass: target,
          freeCameraMode: false,
        }));
      }
    },
    [],
  );

  const handlePlayerJumpCommand = useCallback((spec: JumpDestinationSpec) => {
    controllerRef.current?.playerJumpCommand(spec);
  }, []);

  const handleCancelPlayerJump = useCallback(() => {
    controllerRef.current?.cancelPlayerJump();
  }, []);

  const handleStartJumpPointPick = useCallback((target: 'station' | 'player') => {
    controllerRef.current?.startJumpPointPick(target);
  }, []);

  const handleConfirmJumpPointPick = useCallback(() => {
    controllerRef.current?.confirmJumpPointPick();
  }, []);

  const handleCancelJumpPointPick = useCallback(() => {
    controllerRef.current?.cancelJumpPointPick();
  }, []);


  const handleLockNearestMagTarget = useCallback((owner: 'player' | 'station' = 'player') => {
    controllerRef.current?.lockNearestMagTarget(owner);
  }, []);

  const handleClearMagTargetLock = useCallback((owner: 'player' | 'station' = 'player') => {
    controllerRef.current?.clearMagTargetLock(owner);
  }, []);

  const handleSelectMagTarget = useCallback((id: string, owner: 'player' | 'station' = 'player') => {
    controllerRef.current?.setMagLockTargetId(id, owner);
  }, []);

  const handleObserveStationEntity = useCallback((targetId: string) => {
    controllerRef.current?.focusTarget(targetId);
  }, []);

  const handleGetJumpTargets = useCallback((forTarget: 'station' | 'player'): JumpTargetOption[] => {
    return controllerRef.current?.getJumpTargets(forTarget) ?? [];
  }, []);

  const handleResetAll = useCallback(() => {
    clearPersonalStationConfig();
    clearPlayerShipDesigns();
    try {
      window.localStorage.removeItem('spacefighter_skin_v1');
    } catch {
      // ignore storage errors
    }
    const freshDesigns = loadPlayerShipDesigns();
    const defaultStation = createDefaultStationConfig();
    const resetConfig: SimulationConfig = {
      ...DEFAULT_CONFIG,
      playerShipDesigns: freshDesigns,
      stationConfig: defaultStation,
    };
    controllerRef.current?.stationCommand({ type: 'stow' });
    controllerRef.current?.setPilotInspectAutoSpin(false);
    setPilotInspectZoom(1.0);
    setConfig(resetConfig);
    setStationTelemetry(createInitialStationTelemetry(defaultStation));
    setActivePreset('reference');
    setSelectedTarget(null);
    setAbsorbedCount(0);
    setCollisionCount(0);
    setMergedCount(0);
    setCapturedCount(0);
    setCivCount(0);
    setFleetCount(0);
    setFleets([]);
    setPlayerKills(0);
    setPlayerPlanetsDestroyed(0);
    setPlayerHp(8500);
    setPlayerMaxHp(8500);
    setPlayerLevel(1);
    setPlayerMaxLevel(35);
    setPlayerTierName('BASIC CLASS');
    setShipUpgradeNotice(null);
    setPlayerEscortsAlive(0);
    setPlayerEscortsMax(0);
    setPlayerShieldHp(0);
    setPlayerShieldMaxHp(0);
    setPlayerShieldTier(1);
    setPlayerShieldRecharging(false);
    setPlayerEscortsEngaging(0);
    setBinaryMerged(false);
    setExplosionStatus(DEFAULT_EXPLOSION_STATUS);
    setBinaryStatus(DEFAULT_BINARY_STATUS);
    setPendingPlacement(DEFAULT_PENDING_PLACEMENT);
    setFollowingLabel(null);
    setFollowingFleetId(null);
    controllerRef.current?.cancelPendingPlacement();
    controllerRef.current?.restoreExplodedPlanet();
    controllerRef.current?.clearAllMultiBlackHoles();
    controllerRef.current?.clearCustomPlanets();
    controllerRef.current?.resetCinematicBlackHoles();
    setStationDrawerOpen(false);
    setPilotShipDesignOpen(false);
    controllerRef.current?.updateConfig({ ...resetConfig, uiInspectFocus: false });
    controllerRef.current?.resetBinary();
    controllerRef.current?.resetOrbits();
    controllerRef.current?.setCameraPreset('reference');
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const handleCloseInspect = useCallback(() => {
    setSelectedTarget(null);
  }, []);

  const handleToggleOrbitPath = useCallback(() => {
    setConfig((prev) => ({ ...prev, showOrbitPath: !prev.showOrbitPath }));
  }, []);

  const handleStartStationJumpPick = useCallback(() => {
    handleStartJumpPointPick('station');
  }, [handleStartJumpPointPick]);

  const handleStartPlayerJumpPick = useCallback(() => {
    handleStartJumpPointPick('player');
  }, [handleStartJumpPointPick]);

  const handleGetStationJumpTargets = useCallback(
    () => handleGetJumpTargets('station'),
    [handleGetJumpTargets],
  );

  const handleGetPlayerJumpTargets = useCallback(
    () => handleGetJumpTargets('player'),
    [handleGetJumpTargets],
  );

  const handleLockStationNearest = useCallback(() => {
    handleLockNearestMagTarget('station');
  }, [handleLockNearestMagTarget]);

  const handleLockPlayerNearest = useCallback(() => {
    handleLockNearestMagTarget('player');
  }, [handleLockNearestMagTarget]);

  const handleClearStationLock = useCallback(() => {
    handleClearMagTargetLock('station');
  }, [handleClearMagTargetLock]);

  const handleClearPlayerLock = useCallback(() => {
    handleClearMagTargetLock('player');
  }, [handleClearMagTargetLock]);

  const handleSelectStationMagTarget = useCallback(
    (id: string) => handleSelectMagTarget(id, 'station'),
    [handleSelectMagTarget],
  );

  const handleSelectPlayerMagTarget = useCallback(
    (id: string) => handleSelectMagTarget(id, 'player'),
    [handleSelectMagTarget],
  );

  const handleRebuildStation = useCallback(() => {
    handleStationCommand({ type: 'rebuild_station' });
  }, [handleStationCommand]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        aria-label="Mô hình 3D vũ trụ hố đen tương tác"
        className="h-full w-full"
      />

      {/* Graceful Fallback if 3D Initialization Fails */}
      {initError && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-black/95 p-6 text-center">
          <p
            className="text-lg font-semibold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Không thể khởi tạo mô hình 3D
          </p>
          <p className="mt-2 max-w-lg break-words text-sm text-stone-300">
            {initError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded border border-amber-400/50 bg-amber-500/20 px-4 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-500/35"
          >
            Tải lại trang
          </button>
        </div>
      )}

      {/* Graceful Fallback if WebGL Context is Lost */}
      {contextLost && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-black/95 p-6 text-center">
          <p
            className="text-lg font-semibold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Ngữ cảnh đồ họa 3D tạm thời bị gián đoạn
          </p>
          <p className="mt-2 max-w-md text-sm text-stone-400">
            Trình duyệt đang khôi phục bộ nhớ GPU cho mô hình hố đen. Vui lòng đợi trong giây lát hoặc tải lại trang.
          </p>
        </div>
      )}

      {jumpPickState.active && (
        <div
          className={`pointer-events-auto fixed top-16 left-1/2 z-40 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2.5 rounded-lg border px-4 py-2 text-xs font-medium bg-[#090c12]/95 ${
            !jumpPickState.placed
              ? 'border-cyan-400/55 text-cyan-100'
              : jumpPickState.safe
                ? 'border-sky-400/65 text-sky-100'
                : 'border-amber-400/75 text-amber-200'
          }`}
        >
          <span>
            {jumpPickState.placed ? (
              <>
                Đã đặt ({jumpPickState.coords.x}, {jumpPickState.coords.y}, {jumpPickState.coords.z}) ·{' '}
                <strong className="font-mono tabular-nums">{jumpPickState.distance}u</strong>
                {!jumpPickState.safe ? ' · Gần hố đen (sẽ đẩy an toàn)' : ''}
              </>
            ) : (
              'Kéo chuột xoay góc tự do · Nhấp để đặt điểm · Cuộn chỉnh xa gần · Shift+cuộn zoom'
            )}
          </span>
          <button
            type="button"
            disabled={!jumpPickState.placed}
            onClick={handleConfirmJumpPointPick}
            className="rounded border border-emerald-400/60 bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/40 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            Mở cổng tại đây
          </button>
          <button
            type="button"
            onClick={handleCancelJumpPointPick}
            className="rounded border border-rose-400/45 bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-200 hover:bg-rose-500/35 whitespace-nowrap"
          >
            Hủy (Esc)
          </button>
        </div>
      )}

      {/* Station Tactical HUD vs Standard Simulator HUD */}
      {config.stationMode ? (
        <SpaceStationHUD
          config={config.stationConfig ?? createDefaultStationConfig()}
          telemetry={stationTelemetry}
          onChangeConfig={handleChangeStationConfig}
          onCommand={handleStationCommand}
          onSwitchVessel={handleSwitchFromStation}
          showOrbitPath={config.showOrbitPath}
          onToggleOrbitPath={handleToggleOrbitPath}
          jumpPickActive={jumpPickState.active && jumpPickState.target === 'station'}
          onStartJumpPointPick={handleStartStationJumpPick}
          onGetJumpTargets={handleGetStationJumpTargets}
          lockedTargetLabel={playerJumpTelemetry.stationLockedTargetLabel ?? null}
          onLockNearestTarget={handleLockStationNearest}
          onClearTargetLock={handleClearStationLock}
          onSelectMagTarget={handleSelectStationMagTarget}
          followingLabel={followingLabel}
          onObserveEntity={handleObserveStationEntity}
          onStopObserve={handleStopFollowing}
          onDrawerOpenChange={setStationDrawerOpen}
        />
      ) : (
        <BlackHoleHUD
          config={config}
          onDesignOpenChange={setPilotShipDesignOpen}
          activePreset={activePreset}
          selectedTarget={selectedTarget}
          customCatalog={customCatalog}
          customPlanetCount={customPlanetCount}
          customBlackHoles={customBlackHoles}
          cinematicBlackHoles={cinematicBlackHoles}
          multiBlackHoles={multiBlackHoles}
          pendingPlacement={pendingPlacement}
          followingLabel={followingLabel}
          followingFleetId={followingFleetId}
          absorbedCount={absorbedCount}
          collisionCount={collisionCount}
          mergedCount={mergedCount}
          capturedCount={capturedCount}
          civCount={civCount}
          fleetCount={fleetCount}
          fleets={fleets}
          playerKills={playerKills}
          playerPlanetsDestroyed={playerPlanetsDestroyed}
          playerHp={playerHp}
          playerMaxHp={playerMaxHp}
          playerLevel={playerLevel}
          playerMaxLevel={playerMaxLevel}
          playerTierName={playerTierName}
          shipUpgradeNotice={shipUpgradeNotice}
          playerEscortsAlive={playerEscortsAlive}
          playerEscortsMax={playerEscortsMax}
          playerShieldHp={playerShieldHp}
          playerShieldMaxHp={playerShieldMaxHp}
          playerShieldTier={playerShieldTier}
          playerShieldRecharging={playerShieldRecharging}
          playerEscortsEngaging={playerEscortsEngaging}
          binaryMerged={binaryMerged}
          explosionStatus={explosionStatus}
          binaryStatus={binaryStatus}
          dockCollapsed={dockCollapsed}
          onToggleDock={handleToggleDock}
          onSelectPreset={handleSelectPreset}
          onFocusBody={handleFocusBody}
          onFocusFleet={handleFocusFleet}
          onStopFollowing={handleStopFollowing}
          onNudgeCamera={handleNudgeCamera}
          onChangeConfig={setConfig}
          onTriggerPilotAttack={handleTriggerPilotAttack}
          onStopPilotShip={handleStopPilotShip}
          onUpdateCustomBlackHole={handleUpdateCustomBlackHole}
          onRemoveCustomBlackHole={handleRemoveCustomBlackHole}
          onClearCustomBlackHoles={handleClearCustomBlackHoles}
          onDuplicateCinematicBh={handleDuplicateCinematicBh}
          onUpdateCinematicBh={handleUpdateCinematicBh}
          onRemoveCinematicBh={handleRemoveCinematicBh}
          onResetCinematicBhs={handleResetCinematicBhs}
          onAddMultiBlackHole={handleAddMultiBlackHole}
          onRemoveMultiBlackHoleByStyle={handleRemoveMultiBlackHoleByStyle}
          onRemoveMultiBhById={handleRemoveMultiBhById}
          onClearAllMultiBlackHoles={handleClearAllMultiBlackHoles}
          onConfirmPendingPlacement={handleConfirmPendingPlacement}
          onUnlockPendingPlacement={handleUnlockPendingPlacement}
          onCancelPendingPlacement={handleCancelPendingPlacement}
          onResetMultiBhScope={handleResetMultiBhScope}
          onResetOrbits={handleResetOrbits}
          onResetBinary={handleResetBinary}
          onSpawnStarSystem={handleSpawnStarSystem}
          onSpawnAsteroidDiskPlanet={handleSpawnAsteroidDiskPlanet}
          onSpawnMultiMoonPlanet={handleSpawnMultiMoonPlanet}
          onSpawnDustCloud={handleSpawnDustCloud}
          onChangeEvolutionBranch={handleChangeEvolutionBranch}
          onStepEvolutionStage={handleStepEvolutionStage}
          onClearCustomPlanets={handleClearCustomPlanets}
          onStartPlanetExplosion={handleStartPlanetExplosion}
          onJumpExplosionStage={handleJumpExplosionStage}
          onRestoreExplodedPlanet={handleRestoreExplodedPlanet}
          onPlacePlanetInTidalZone={handlePlacePlanetInTidalZone}
          onSelectCinematicShot={handleSelectCinematicShot}
          onResetAll={handleResetAll}
          onCloseInspect={handleCloseInspect}
          onChangePlayerShipDesign={handleChangePlayerShipDesign}
          stationDeployed={stationTelemetry.deployed}
          stationDestroyed={stationTelemetry.destroyed}
          stationRelation={config.stationConfig?.playerRelation ?? 'ally'}
          stationLinkedActive={stationTelemetry.playerLinkedActive}
          onChangeStationRelation={handleSetStationRelation}
          onEnterStation={handleEnterStation}
          onRebuildStation={handleRebuildStation}
          playerJumpTelemetry={playerJumpTelemetry}
          onPlayerJumpCommand={handlePlayerJumpCommand}
          onCancelPlayerJump={handleCancelPlayerJump}
          onStartJumpPointPick={handleStartPlayerJumpPick}
          onGetJumpTargets={handleGetPlayerJumpTargets}
          onLockNearestMagTarget={handleLockPlayerNearest}
          onClearMagTargetLock={handleClearPlayerLock}
          onSelectMagTarget={handleSelectPlayerMagTarget}
          pilotInspectZoom={pilotInspectZoom}
          onSetPilotInspectZoom={handleSetPilotInspectZoom}
          onSetPilotInspectAutoSpin={handleSetPilotInspectAutoSpin}
          onSetPilotInspectAngle={handleSetPilotInspectAngle}
          onSetPlayerShipLevel={handleSetPlayerShipLevel}
        />
      )}
    </main>
  );
}
