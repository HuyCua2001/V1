import * as THREE from 'three';

export interface PilotCockpitsHandle {
  root: THREE.Group;
  cruiserGroup: THREE.Group;
  fortressGroup: THREE.Group;
  update: (opts: {
    active: boolean;
    isFortress: boolean;
    camera: THREE.PerspectiveCamera;
    speedFrac: number;
    boosting: boolean;
    firing: boolean;
    shieldOn: boolean;
    accentColorHex: string;
    time: number;
  }) => void;
  dispose: () => void;
}

/**
 * Ultra-clean peripheral canopy/bridge frames for Sample 1 (Cruiser) and Sample 2 (Fortress).
 * Because the camera sits above the command bridge overlooking the REAL 3D hull, turrets, bow & wings,
 * these frames contain NO fake foreground guns or blocking deck props — only distinct slim glass-rim
 * framing and subtle telemetry accent strips tucked along the far screen edges.
 *
 * Local space follows Three.js PerspectiveCamera axes:
 *   +X = right, +Y = up, -Z = forward sightline.
 */
export function createPilotCockpits(scene: THREE.Scene): PilotCockpitsHandle {
  const root = new THREE.Group();
  root.name = 'pilot_cockpits_root';
  root.visible = false;
  root.renderOrder = 25;
  scene.add(root);

  const cruiserGroup = new THREE.Group();
  cruiserGroup.name = 'cruiser_cockpit';
  cruiserGroup.visible = false;
  root.add(cruiserGroup);

  const fortressGroup = new THREE.Group();
  fortressGroup.name = 'fortress_cockpit';
  fortressGroup.visible = false;
  root.add(fortressGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // =========================================================================
  // 1. SAMPLE 1 — CRUISER (Swept Curved Canopy Glass Rim · Obsidian + Warm Bronze)
  // =========================================================================
  const cFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161a24,
      metalness: 0.84,
      roughness: 0.28,
    }),
  );
  const cTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b5032,
      metalness: 0.88,
      roughness: 0.24,
    }),
  );
  const cLedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfbbf24),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const cSubLedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf59e0b),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const cShieldPipMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x38bdf8),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );

  // Ultra-slim outboard swept canopy pillars (wide panoramic opening over the real Cruiser hull)
  const cPillarGeo = trackGeo(new THREE.BoxGeometry(0.024, 1.48, 0.055));
  const cUpperRibGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.016, 1.1));
  const cSideStripGeo = trackGeo(new THREE.BoxGeometry(0.008, 1.24, 0.01));
  const cCornerArcGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.01, 0.01));

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(cPillarGeo, cFrameMat);
    pillar.position.set(side * 1.28, 0.02, -1.24);
    pillar.rotation.z = side * 0.24;
    pillar.rotation.y = -side * 0.34;
    cruiserGroup.add(pillar);

    const pLed = new THREE.Mesh(cSideStripGeo, cSubLedMat);
    pLed.position.set(side * 1.245, 0.02, -1.21);
    pLed.rotation.z = side * 0.24;
    pLed.rotation.y = -side * 0.34;
    cruiserGroup.add(pLed);

    const upperRail = new THREE.Mesh(cUpperRibGeo, cTrimMat);
    upperRail.position.set(side * 1.08, 0.62, -0.88);
    upperRail.rotation.y = -side * 0.16;
    upperRail.rotation.x = 0.05;
    cruiserGroup.add(upperRail);

    // Subtle upper-corner holographic reticle bracket
    const topBracket = new THREE.Mesh(cCornerArcGeo, cSubLedMat);
    topBracket.position.set(side * 0.94, 0.56, -1.26);
    topBracket.rotation.z = side * 0.12;
    cruiserGroup.add(topBracket);
  }

  // Swept curved overhead canopy arch high along the top rim
  const cArchGeo = trackGeo(new THREE.TorusGeometry(1.06, 0.016, 8, 40, Math.PI));
  const cArch = new THREE.Mesh(cArchGeo, cFrameMat);
  cArch.position.set(0, 0.08, -1.28);
  cArch.scale.set(1.24, 0.6, 1);
  cArch.rotation.x = 0.12;
  cruiserGroup.add(cArch);

  // Subtle upper-rim telemetry bars (keeps lower panoramic hull view 100% unobstructed)
  const cThrustStripGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.008, 0.008));
  const cThrustStrip = new THREE.Mesh(cThrustStripGeo, cLedMat);
  cThrustStrip.position.set(0, 0.615, -1.22);
  cruiserGroup.add(cThrustStrip);

  const cShieldBarGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.007, 0.007));
  const cShieldBar = new THREE.Mesh(cShieldBarGeo, cShieldPipMat);
  cShieldBar.position.set(0, 0.595, -1.22);
  cruiserGroup.add(cShieldBar);

  // =========================================================================
  // 2. SAMPLE 2 — FORTRESS (Wide Capital Bridge Viewport · Gunmetal + Ice Cyan/Violet)
  // =========================================================================
  const fArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2230,
      metalness: 0.8,
      roughness: 0.34,
    }),
  );
  const fSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      metalness: 0.86,
      roughness: 0.28,
    }),
  );
  const fCyanLedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x38bdf8),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const fVioletLedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xa855f7),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const fShieldPipMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x67e8f9),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );

  // Wide outboard armored bridge mullions (clear panoramic sight over the real Fortress deck)
  const fBulkheadGeo = trackGeo(new THREE.BoxGeometry(0.11, 1.62, 0.22));
  const fBraceGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.36, 0.1));
  const fVStripGeo = trackGeo(new THREE.BoxGeometry(0.01, 1.38, 0.012));
  const fCornerBracketGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.01, 0.01));

  for (const side of [-1, 1]) {
    const bulk = new THREE.Mesh(fBulkheadGeo, fArmorMat);
    bulk.position.set(side * 1.48, 0.02, -1.32);
    bulk.rotation.y = -side * 0.2;
    fortressGroup.add(bulk);

    const vStrip = new THREE.Mesh(fVStripGeo, fCyanLedMat);
    vStrip.position.set(side * 1.41, 0.02, -1.24);
    vStrip.rotation.y = -side * 0.2;
    fortressGroup.add(vStrip);

    // Chamfered upper corner armored gusset strictly tucked into the top corners
    const brace = new THREE.Mesh(fBraceGeo, fSteelMat);
    brace.position.set(side * 1.24, 0.62, -1.3);
    brace.rotation.z = side * 0.96;
    fortressGroup.add(brace);

    // Subtle tactical side telemetry ticks
    const cBracket = new THREE.Mesh(fCornerBracketGeo, fVioletLedMat);
    cBracket.position.set(side * 1.04, 0.56, -1.24);
    fortressGroup.add(cBracket);
  }

  // Flat angular dreadnought overhead bridge brow high above the viewport
  const fHeaderGeo = trackGeo(new THREE.BoxGeometry(2.96, 0.055, 0.18));
  const fHeader = new THREE.Mesh(fHeaderGeo, fArmorMat);
  fHeader.position.set(0, 0.69, -1.32);
  fortressGroup.add(fHeader);

  const fHeaderLedGeo = trackGeo(new THREE.BoxGeometry(2.24, 0.01, 0.012));
  const fHeaderLed = new THREE.Mesh(fHeaderLedGeo, fCyanLedMat);
  fHeaderLed.position.set(0, 0.654, -1.24);
  fortressGroup.add(fHeaderLed);

  // Subtle upper-brow dreadnought thrust/shield status bars (100% clear panoramic view of real hull)
  const fThrustStripGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.009, 0.009));
  const fThrustStrip = new THREE.Mesh(fThrustStripGeo, fCyanLedMat);
  fThrustStrip.position.set(0, 0.628, -1.24);
  fortressGroup.add(fThrustStrip);

  const fShieldBarGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.007, 0.007));
  const fShieldBar = new THREE.Mesh(fShieldBarGeo, fShieldPipMat);
  fShieldBar.position.set(0, 0.608, -1.24);
  fortressGroup.add(fShieldBar);

  const _accentTmp = new THREE.Color();

  function update(opts: {
    active: boolean;
    isFortress: boolean;
    camera: THREE.PerspectiveCamera;
    speedFrac: number;
    boosting: boolean;
    firing: boolean;
    shieldOn: boolean;
    accentColorHex: string;
    time: number;
  }) {
    if (!opts.active) {
      root.visible = false;
      cruiserGroup.visible = false;
      fortressGroup.visible = false;
      return;
    }

    root.visible = true;
    cruiserGroup.visible = !opts.isFortress;
    fortressGroup.visible = opts.isFortress;

    root.position.copy(opts.camera.position);
    root.quaternion.copy(opts.camera.quaternion);

    const pulse = 0.88 + 0.12 * Math.sin(opts.time * (opts.boosting ? 11.0 : 3.2));
    const speedScale = 0.25 + THREE.MathUtils.clamp(opts.speedFrac, 0, 1.2) * 0.72;
    const fireBoost = opts.firing ? 1.32 : 1.0;

    if (!opts.isFortress) {
      cThrustStrip.scale.x = THREE.MathUtils.clamp(speedScale, 0.18, 1.0);
      cShieldBar.visible = opts.shieldOn;
      _accentTmp.set(opts.accentColorHex || '#fbbf24');
      cLedMat.color.copy(_accentTmp).multiplyScalar((0.9 + (opts.boosting ? 0.45 : 0)) * fireBoost * pulse);
      cSubLedMat.opacity = 0.28 + (opts.boosting ? 0.3 : 0.1) * pulse;
    } else {
      fThrustStrip.scale.x = THREE.MathUtils.clamp(speedScale, 0.18, 1.0);
      fShieldBar.visible = opts.shieldOn;
      _accentTmp.set(opts.accentColorHex || '#38bdf8');
      fCyanLedMat.color.copy(_accentTmp).multiplyScalar((0.92 + (opts.boosting ? 0.48 : 0)) * fireBoost * pulse);
      fVioletLedMat.opacity = 0.34 + (opts.firing ? 0.38 : 0.12) * pulse;
    }
  }

  function dispose() {
    root.removeFromParent();
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  }

  return {
    root,
    cruiserGroup,
    fortressGroup,
    update,
    dispose,
  };
}
