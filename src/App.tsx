import { useCallback, useEffect, useRef, useState } from 'react';
import { initBlackHoleScene, type BlackHoleController } from './blackhole/sceneBuilder';
import {
  DEFAULT_BH2_CONFIG,
  DEFAULT_BH3_CONFIG,
  type BlackHole3Config,
  type CameraNudgeDirection,
  type CameraPresetId,
  type CelestialInfo,
  type CentralBlackHoleType,
  type CinematicBlackHoleSummary,
  type CustomBlackHoleSettings,
  type EvolutionBranch,
  type FighterTelemetry,
  type FleetSummaryItem,
  type GraphicsQualityTier,
  type InspectTargetId,
  type PilotSpeedTier,
  type ShipVisualUpgradeNotice,
  type SimulationConfig,
} from './blackhole/types';
import { BlackHoleHUD } from './components/BlackHoleHUD';
import { SpaceFighterHUD, type FighterActionType } from './components/SpaceFighterHUD';
import type { MobileFighterInput } from './spacefighter/fighterController';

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
  showOrbitPath: true,
  showMilkyWay: true,
  visibleBodies: {
    crimson: true,
    ringed: true,
    sun: true,
    asteroids: true,
    dwarf: true,
    magma: true,
    ocean: true,
    emerald: true,
    ice_ringed: true,
    violet_gas: true,
  },
  gravityEnabled: false,
  gravityStrength: 1.0,
  planetMutualGravity: true,
  planetGravityScale: 1.0,
  mergeOnCollision: true,
  starCaptureEnabled: true,
  respawnOnAbsorb: true,
  autoSpawnEnabled: true,
  spawnCivilizationsEnabled: true,
  spawnFleetsEnabled: true,
  clickSpawnMode: 'off',
  starMoveMode: false,
  bh3MoveMode: false,
  freeCameraMode: false,
  pilotMode: false,
  pilotShipClass: 'cruiser',
  pilotWeaponMode: 'plasma_cannon',
  pilotSpeedTier: 2,
  pilotHyperJumpEnabled: false,
  fighterMode: false,
  graphicsQuality: 'medium_high',
  centralBlackHoleType: 'bh3',
  binaryBlackHole: false,
  binaryMassRatio: 0.65,
  binaryInspiral: false,
  bh2: { ...DEFAULT_BH2_CONFIG },
  bh3: { ...DEFAULT_BH3_CONFIG },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BlackHoleController | null>(null);

  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('reference');
  const [selectedTarget, setSelectedTarget] = useState<InspectTargetId>(null);
  const [customCatalog, setCustomCatalog] = useState<Record<string, CelestialInfo>>({});
  const [customPlanetCount, setCustomPlanetCount] = useState(0);
  const [customBlackHoles, setCustomBlackHoles] = useState<CustomBlackHoleSettings[]>([]);
  const [cinematicBlackHoles, setCinematicBlackHoles] = useState<CinematicBlackHoleSummary[]>([]);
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
  const [playerHp, setPlayerHp] = useState(2200);
  const [playerMaxHp, setPlayerMaxHp] = useState(2200);
  const [playerLevel, setPlayerLevel] = useState(1);
  const [playerMaxLevel, setPlayerMaxLevel] = useState(10);
  const [playerEscortsAlive, setPlayerEscortsAlive] = useState(0);
  const [playerEscortsMax, setPlayerEscortsMax] = useState(0);
  const [binaryMerged, setBinaryMerged] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [fighterTelemetry, setFighterTelemetry] = useState<FighterTelemetry | null>(null);
  const [playerTierName, setPlayerTierName] = useState('BASIC CLASS');
  const [shipUpgradeNotice, setShipUpgradeNotice] = useState<ShipVisualUpgradeNotice | null>(null);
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

    const controller = initBlackHoleScene(mountEl, DEFAULT_CONFIG, {
      onSelectTarget: (target) => setSelectedTarget(target),
      onFollowChange: (label) => {
        setFollowingLabel(label);
        if (!label) {
          setFollowingFleetId(null);
        }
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
        pHp = 2200,
        pMaxHp = 2200,
        pLevel = 1,
        pMaxLevel = 35,
        pEscortsAlive = 0,
        pEscortsMax = 0,
        pTierName,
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
            JSON.stringify(prev.bh3) === JSON.stringify(primary.config)
              ? prev
              : { ...prev, bh3: { ...primary.config } },
          );
        }
      },
      onFleetsChange: (items) => {
        setFleets(items);
      },
      onFighterTelemetry: (telemetry) => {
        setFighterTelemetry(telemetry);
      },
    });
    controllerRef.current = controller;

    return () => {
      if (upgradeNoticeTimerRef.current) {
        window.clearTimeout(upgradeNoticeTimerRef.current);
        upgradeNoticeTimerRef.current = null;
      }
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync simulation configuration updates without tearing down WebGL
  const pilotModeRef = useRef(config.pilotMode);
  const fighterModeRef = useRef(config.fighterMode);
  const dockCollapsedRef = useRef(dockCollapsed);
  useEffect(() => {
    pilotModeRef.current = config.pilotMode;
    fighterModeRef.current = config.fighterMode;
    controllerRef.current?.updateConfig(config);
  }, [config]);
  useEffect(() => {
    dockCollapsedRef.current = dockCollapsed;
  }, [dockCollapsed]);

  // Keyboard shortcuts: 'K' Space Fighter, 'H' HUD, 'F' Free Cam, 'P' Pilot Ship, '1-5' Weapons, Space Pause/Fire
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const code = e.code;
      const keyLow = e.key.toLowerCase();

      if (code === 'KeyK' || keyLow === 'k') {
        if (e.repeat) return;
        setConfig((prev) => {
          const nextFighter = !prev.fighterMode;
          if (nextFighter) {
            if (!dockCollapsedRef.current) setDockCollapsed(true);
            setSelectedTarget(null);
            setFollowingFleetId(null);
          }
          return {
            ...prev,
            fighterMode: nextFighter,
            pilotMode: nextFighter ? false : prev.pilotMode,
            freeCameraMode: nextFighter ? false : prev.freeCameraMode,
            starMoveMode: nextFighter ? false : prev.starMoveMode,
            bh3MoveMode: nextFighter ? false : prev.bh3MoveMode,
            clickSpawnMode: nextFighter ? 'off' : prev.clickSpawnMode,
          };
        });
        return;
      }

      // Let sceneBuilder's SpaceFighterSystem own flight/weapon keys when Space Fighter Mode is active
      if (fighterModeRef.current) {
        if (code === 'Space' || e.key === ' ') {
          e.preventDefault();
        }
        return;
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
          return {
            ...prev,
            pilotMode: nextPilot,
            fighterMode: nextPilot ? false : prev.fighterMode,
            freeCameraMode: nextPilot ? false : prev.freeCameraMode,
            starMoveMode: nextPilot ? false : prev.starMoveMode,
            bh3MoveMode: nextPilot ? false : prev.bh3MoveMode,
            clickSpawnMode: nextPilot ? 'off' : prev.clickSpawnMode,
          };
        });
      } else if (code === 'KeyF' || keyLow === 'f') {
        if (e.repeat) return;
        setConfig((prev) => ({
          ...prev,
          freeCameraMode: !prev.freeCameraMode,
          pilotMode: !prev.freeCameraMode ? false : prev.pilotMode,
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
    setConfig((prev) => (prev.freeCameraMode ? { ...prev, freeCameraMode: false } : prev));
    controllerRef.current?.focusTarget(targetId);
  }, []);

  const handleFocusFleet = useCallback((fleetId: string) => {
    setSelectedTarget(null);
    setFollowingFleetId(fleetId);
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
  }, []);

  const handleFighterAction = useCallback((action: FighterActionType) => {
    controllerRef.current?.fighterAction(action);
  }, []);

  const handleFighterMobileInput = useCallback((patch: Partial<MobileFighterInput>) => {
    controllerRef.current?.setFighterMobileInput(patch);
  }, []);

  const handleChangeQuality = useCallback((tier: GraphicsQualityTier) => {
    setConfig((prev) => ({ ...prev, graphicsQuality: tier }));
  }, []);

  const handleExitFighter = useCallback(() => {
    setConfig((prev) => ({ ...prev, fighterMode: false }));
  }, []);

  const handleResetAll = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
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
    setPlayerHp(2200);
    setPlayerMaxHp(2200);
    setPlayerLevel(1);
    setPlayerMaxLevel(35);
    setPlayerTierName('BASIC CLASS');
    setShipUpgradeNotice(null);
    setPlayerEscortsAlive(0);
    setPlayerEscortsMax(0);
    setBinaryMerged(false);
    setFollowingLabel(null);
    setFollowingFleetId(null);
    controllerRef.current?.clearAllMultiBlackHoles();
    controllerRef.current?.clearCustomPlanets();
    controllerRef.current?.resetCinematicBlackHoles();
    controllerRef.current?.updateConfig(DEFAULT_CONFIG);
    controllerRef.current?.resetBinary();
    controllerRef.current?.resetOrbits();
    controllerRef.current?.setCameraPreset('reference');
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        aria-label="Mô hình 3D vũ trụ hố đen tương tác"
        className="h-full w-full"
      />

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

      {/* Space Fighter Tactical HUD vs Standard Simulator HUD */}
      {config.fighterMode && fighterTelemetry ? (
        <SpaceFighterHUD
          telemetry={fighterTelemetry}
          graphicsQuality={config.graphicsQuality}
          onChangeQuality={handleChangeQuality}
          onAction={handleFighterAction}
          onMobileInput={handleFighterMobileInput}
          onExitFighter={handleExitFighter}
        />
      ) : (
        <BlackHoleHUD
          config={config}
          activePreset={activePreset}
          selectedTarget={selectedTarget}
          customCatalog={customCatalog}
          customPlanetCount={customPlanetCount}
          customBlackHoles={customBlackHoles}
          cinematicBlackHoles={cinematicBlackHoles}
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
          binaryMerged={binaryMerged}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((prev) => !prev)}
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
          onClearAllMultiBlackHoles={handleClearAllMultiBlackHoles}
          onResetOrbits={handleResetOrbits}
          onResetBinary={handleResetBinary}
          onSpawnStarSystem={handleSpawnStarSystem}
          onSpawnAsteroidDiskPlanet={handleSpawnAsteroidDiskPlanet}
          onSpawnMultiMoonPlanet={handleSpawnMultiMoonPlanet}
          onSpawnDustCloud={handleSpawnDustCloud}
          onChangeEvolutionBranch={handleChangeEvolutionBranch}
          onStepEvolutionStage={handleStepEvolutionStage}
          onClearCustomPlanets={handleClearCustomPlanets}
          onResetAll={handleResetAll}
          onCloseInspect={() => setSelectedTarget(null)}
        />
      )}
    </main>
  );
}
