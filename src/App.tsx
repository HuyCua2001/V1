import { useCallback, useEffect, useRef, useState } from 'react';
import { initBlackHoleScene, type BlackHoleController } from './blackhole/sceneBuilder';
import type {
  CameraPresetId,
  CelestialInfo,
  CustomBlackHoleSettings,
  EvolutionBranch,
  InspectTargetId,
  SimulationConfig,
} from './blackhole/types';
import { BlackHoleHUD } from './components/BlackHoleHUD';

const DEFAULT_CONFIG: SimulationConfig = {
  paused: false,
  speed: 1.0,
  lensingIntensity: 1.0,
  diskBrightness: 1.0,
  diskParticleCount: 85000,
  blackHoleSize: 1.0,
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
  clickSpawnMode: 'off',
  starMoveMode: false,
  binaryBlackHole: false,
  binaryMassRatio: 0.65,
  binaryInspiral: false,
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
  const [followingLabel, setFollowingLabel] = useState<string | null>(null);
  const [absorbedCount, setAbsorbedCount] = useState(0);
  const [collisionCount, setCollisionCount] = useState(0);
  const [mergedCount, setMergedCount] = useState(0);
  const [capturedCount, setCapturedCount] = useState(0);
  const [binaryMerged, setBinaryMerged] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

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
      onFollowChange: (label) => setFollowingLabel(label),
      onWebGLContextChange: (lost) => setContextLost(lost),
      onPhysicsStats: (absorbed, collisions, mergedPlanets, capturedSatellites, mergedBH) => {
        setAbsorbedCount(absorbed);
        setCollisionCount(collisions);
        setMergedCount(mergedPlanets);
        setCapturedCount(capturedSatellites);
        setBinaryMerged(mergedBH);
      },
      onCustomCatalogChange: (catalog, activeCount) => {
        setCustomCatalog(catalog);
        setCustomPlanetCount(activeCount);
      },
      onCustomBlackHolesChange: (bhs) => {
        setCustomBlackHoles(bhs);
      },
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync simulation configuration updates without tearing down WebGL
  useEffect(() => {
    controllerRef.current?.updateConfig(config);
  }, [config]);

  // Keyboard shortcut 'H' to toggle Zen/Cinema mode, Space to pause/resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setConfig((prev) => ({ ...prev, paused: !prev.paused }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Clear inspect selection if its target visibility or binary mode is turned off
  useEffect(() => {
    if (!selectedTarget) return;
    if (selectedTarget === 'blackhole2' && (!config.binaryBlackHole || binaryMerged)) {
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
  }, [config.binaryBlackHole, config.visibleBodies, binaryMerged, selectedTarget]);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleFocusBody = useCallback((targetId: string) => {
    setSelectedTarget(targetId);
    controllerRef.current?.focusTarget(targetId);
  }, []);

  const handleStopFollowing = useCallback(() => {
    controllerRef.current?.stopFollowing();
    setConfig((prev) => (prev.starMoveMode ? { ...prev, starMoveMode: false } : prev));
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

  const handleSpawnAsteroidDiskPlanet = useCallback(() => {
    controllerRef.current?.spawnPlanetWithAsteroidDisk();
  }, []);

  const handleSpawnMultiMoonPlanet = useCallback(() => {
    controllerRef.current?.spawnPlanetWithMoons();
  }, []);

  const handleResetAll = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    setActivePreset('reference');
    setSelectedTarget(null);
    setAbsorbedCount(0);
    setCollisionCount(0);
    setMergedCount(0);
    setCapturedCount(0);
    setBinaryMerged(false);
    setFollowingLabel(null);
    controllerRef.current?.clearCustomBlackHoles();
    controllerRef.current?.clearCustomPlanets();
    controllerRef.current?.updateConfig(DEFAULT_CONFIG);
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

      {/* Clean HUD Overlay */}
      <BlackHoleHUD
        config={config}
        activePreset={activePreset}
        selectedTarget={selectedTarget}
        customCatalog={customCatalog}
        customPlanetCount={customPlanetCount}
        customBlackHoles={customBlackHoles}
        followingLabel={followingLabel}
        absorbedCount={absorbedCount}
        collisionCount={collisionCount}
        mergedCount={mergedCount}
        capturedCount={capturedCount}
        binaryMerged={binaryMerged}
        dockCollapsed={dockCollapsed}
        onToggleDock={() => setDockCollapsed((prev) => !prev)}
        onSelectPreset={handleSelectPreset}
        onFocusBody={handleFocusBody}
        onStopFollowing={handleStopFollowing}
        onChangeConfig={setConfig}
        onUpdateCustomBlackHole={handleUpdateCustomBlackHole}
        onRemoveCustomBlackHole={handleRemoveCustomBlackHole}
        onClearCustomBlackHoles={handleClearCustomBlackHoles}
        onResetOrbits={handleResetOrbits}
        onResetBinary={handleResetBinary}
        onSpawnStarSystem={handleSpawnStarSystem}
        onSpawnAsteroidDiskPlanet={handleSpawnAsteroidDiskPlanet}
        onSpawnMultiMoonPlanet={handleSpawnMultiMoonPlanet}
        onChangeEvolutionBranch={handleChangeEvolutionBranch}
        onClearCustomPlanets={handleClearCustomPlanets}
        onResetAll={handleResetAll}
        onCloseInspect={() => setSelectedTarget(null)}
      />
    </main>
  );
}
