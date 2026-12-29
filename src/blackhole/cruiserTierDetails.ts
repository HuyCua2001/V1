import * as THREE from 'three';

export interface CruiserTierPalette {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  gunmetalMat: THREE.Material;
  carbonMat: THREE.Material;
  cobaltMat: THREE.Material;
  crimsonMat: THREE.Material;
  glowMat: THREE.Material;
  warmVentMat: THREE.Material;
  nozzleMat: THREE.Material;
  engineBellGeo: THREE.BufferGeometry;
  plumeMat?: THREE.Material;
  haloMat?: THREE.Material;
  plumeGeo?: THREE.BufferGeometry;
}

export interface CruiserTier6ThrusterRefs {
  plumes: THREE.Mesh[];
  halos: THREE.Mesh[];
  weights: number[];
  nozzles: THREE.Vector3[];
}

interface CruiserTierTextures {
  hullMap: THREE.CanvasTexture;
  armorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createCruiserUpgradeTextures(isSoftwareGl: boolean): CruiserTierTextures {
  const size = isSoftwareGl ? 256 : 512;
  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  };

  const hullCanvas = makeCanvas();
  const hctx = hullCanvas.getContext('2d')!;
  const armorCanvas = makeCanvas();
  const actx = armorCanvas.getContext('2d')!;
  const bumpCanvas = makeCanvas();
  const bctx = bumpCanvas.getContext('2d')!;
  const roughCanvas = makeCanvas();
  const rctx = roughCanvas.getContext('2d')!;

  hctx.fillStyle = '#d3dce9';
  hctx.fillRect(0, 0, size, size);
  actx.fillStyle = '#2d3a4e';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#848484';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#585858';
  rctx.fillRect(0, 0, size, size);

  let seed = 4421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const cols = 4;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < rows; gy++) {
      const px = gx * cw;
      const py = gy * ch;
      const tone = ((gx + gy) % 2 === 0 ? 11 : -8) + Math.floor((rand() - 0.5) * 12);
      const l = Math.max(182, Math.min(232, 210 + tone));
      const d = Math.max(36, Math.min(72, 50 + Math.round(tone * 0.6)));
      const b = 136 + Math.round(tone * 1.15);
      const r = 74 + Math.floor(rand() * 34);

      hctx.fillStyle = `rgb(${l},${Math.min(255, l + 5)},${Math.min(255, l + 13)})`;
      hctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      actx.fillStyle = `rgb(${d},${d + 10},${d + 22})`;
      actx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      bctx.fillStyle = `rgb(${b},${b},${b})`;
      bctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      rctx.fillStyle = `rgb(${r},${r},${r})`;
      rctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      // Recessed panel borders
      hctx.strokeStyle = 'rgba(22, 34, 52, 0.72)';
      hctx.lineWidth = Math.max(1.4, size / 245);
      hctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);
      actx.strokeStyle = 'rgba(10, 16, 26, 0.85)';
      actx.lineWidth = Math.max(1.4, size / 245);
      actx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);
      bctx.strokeStyle = '#181818';
      bctx.lineWidth = Math.max(2, size / 170);
      bctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);
      rctx.strokeStyle = '#dadada';
      rctx.lineWidth = Math.max(1.8, size / 175);
      rctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);

      // Bevel highlight
      hctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      hctx.lineWidth = 1;
      hctx.beginPath();
      hctx.moveTo(px + 4, py + ch - 4);
      hctx.lineTo(px + 4, py + 4);
      hctx.lineTo(px + cw - 4, py + 4);
      hctx.stroke();

      // Internal sub-seam + louvers
      const midY = py + ch * 0.5;
      hctx.strokeStyle = 'rgba(30, 44, 66, 0.45)';
      hctx.lineWidth = 1;
      hctx.beginPath();
      hctx.moveTo(px + 5, midY);
      hctx.lineTo(px + cw - 5, midY);
      hctx.stroke();
      bctx.strokeStyle = '#2d2d2d';
      bctx.lineWidth = 1.4;
      bctx.beginPath();
      bctx.moveTo(px + 5, midY);
      bctx.lineTo(px + cw - 5, midY);
      bctx.stroke();

      if ((gx + gy) % 2 === 1) {
        for (let lv = 0; lv < 3; lv++) {
          const ly = midY + ch * 0.14 + lv * (ch * 0.085);
          hctx.fillStyle = 'rgba(26, 36, 52, 0.55)';
          hctx.fillRect(px + cw * 0.16, ly, cw * 0.34, Math.max(1.6, size / 210));
          bctx.fillStyle = '#222222';
          bctx.fillRect(px + cw * 0.16, ly, cw * 0.34, Math.max(1.8, size / 200));
        }
      }

      // Corner rivets
      const ins = Math.max(5, Math.floor(cw * 0.08));
      const rd = Math.max(1.0, size / 280);
      for (const [rx, ry] of [
        [px + ins, py + ins],
        [px + cw - ins, py + ins],
        [px + ins, py + ch - ins],
        [px + cw - ins, py + ch - ins],
      ]) {
        hctx.fillStyle = 'rgba(28, 38, 56, 0.55)';
        hctx.beginPath();
        hctx.arc(rx, ry, rd, 0, Math.PI * 2);
        hctx.fill();
        bctx.fillStyle = '#efefef';
        bctx.beginPath();
        bctx.arc(rx, ry, rd, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  const wrap = (c: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.75, 0.75);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = isSoftwareGl ? 2 : 8;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };

  const hullMap = wrap(hullCanvas, true);
  const armorMap = wrap(armorCanvas, true);
  const bumpMap = wrap(bumpCanvas, false);
  const roughnessMap = wrap(roughCanvas, false);

  return {
    hullMap,
    armorMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      hullMap.dispose();
      armorMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Positive-scale explicitly mirrored extruded slab in XZ plane (+Z forward, +Y up, ±X span). */
function makeCruiserSlab(
  pts: ReadonlyArray<[number, number]>,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
  sx: 1 | -1,
): THREE.ExtrudeGeometry {
  const ordered =
    sx === 1
      ? pts.map(([x, z]) => [x, z] as [number, number])
      : pts
          .slice()
          .reverse()
          .map(([x, z]) => [-x, z] as [number, number]);

  const shape = new THREE.Shape();
  shape.moveTo(ordered[0][0], ordered[0][1]);
  for (let i = 1; i < ordered.length; i++) shape.lineTo(ordered[i][0], ordered[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, depth * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Upright vertical stabilizer fin in YZ plane (+Y up, +Z forward). */
function makeVerticalFin(
  pts: ReadonlyArray<[number, number]>,
  thickness: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export interface CruiserTierDetailBuilder {
  buildTier2: (parent: THREE.Group) => void;
  buildTier3: (parent: THREE.Group) => void;
  buildTier4: (parent: THREE.Group) => void;
  buildTier5: (parent: THREE.Group, buildTurret: (g: THREE.Group, ySign: number, scale: number) => void) => void;
  buildTier6: (parent: THREE.Group, outThrusters?: CruiserTier6ThrusterRefs) => void;
  buildOverlord1: (parent: THREE.Group) => void;
  buildOverlord2: (parent: THREE.Group) => void;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  disposeTextures: () => void;
}

/**
 * Seamless, strictly symmetrical, zero-overlap multi-tier evolution builder
 * for Player Ship Model 1 (Heavy Assault Capital Cruiser).
 *
 * Base Cruiser wing coordinates (with zOff = -0.08):
 *   Leading edge:  (0.34, +0.40) -> (0.95, 0.00) -> (1.78, -0.52)
 *   Trailing edge: (0.38, -0.96) -> (0.86, -0.92) -> (1.18, -1.04) -> (1.86, -0.86)
 *   Skin elevation: y = -0.056 .. +0.026
 */
export function createCruiserTierDetailBuilder(
  p: CruiserTierPalette,
  isSoftwareGl: boolean,
): CruiserTierDetailBuilder {
  const textures = createCruiserUpgradeTextures(isSoftwareGl);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const tierHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce5f0,
      map: textures.hullMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.072,
      roughnessMap: textures.roughnessMap,
      metalness: 0.78,
      roughness: 0.31,
      envMapIntensity: isSoftwareGl ? 0.5 : 0.9,
    }),
  );

  const tierArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: textures.armorMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.082,
      roughnessMap: textures.roughnessMap,
      metalness: 0.85,
      roughness: 0.38,
      envMapIntensity: isSoftwareGl ? 0.44 : 0.82,
    }),
  );

  const tierCobaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      map: textures.hullMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.058,
      roughnessMap: textures.roughnessMap,
      metalness: 0.76,
      roughness: 0.32,
      envMapIntensity: isSoftwareGl ? 0.48 : 0.86,
    }),
  );

  const addLedLine = (
    parent: THREE.Group,
    sx: 1 | -1,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    width = 0.026,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const chGeo = trackGeo(new THREE.BoxGeometry(width + 0.024, 0.014, len + 0.02));
    const stripGeo = trackGeo(new THREE.BoxGeometry(width, 0.018, len));
    const ch = new THREE.Mesh(chGeo, tierArmorMat);
    ch.position.set(sx * ((x0 + x1) * 0.5), y, (z0 + z1) * 0.5);
    ch.rotation.y = sx * ang;
    parent.add(ch);
    const strip = new THREE.Mesh(stripGeo, p.glowMat);
    strip.position.set(sx * ((x0 + x1) * 0.5), y + 0.009, (z0 + z1) * 0.5);
    strip.rotation.y = sx * ang;
    parent.add(strip);
  };

  // Tier II (Lv 6–10 · ADVANCED): Flush bow cheek mandibles, contoured inner wing root armor & bridge masts
  const buildTier2 = (parent: THREE.Group) => {
    const mandiblePts: ReadonlyArray<[number, number]> = [
      [0.18, 1.56],
      [0.34, 0.96],
      [0.44, 0.38],
      [0.24, 0.32],
      [0.12, 1.24],
    ];
    const rootPlatePts: ReadonlyArray<[number, number]> = [
      [0.46, 0.24],
      [0.94, -0.06],
      [1.14, -0.18],
      [1.14, -0.92],
      [0.86, -0.86],
      [0.46, -0.88],
    ];
    const mastCollarGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.14));
    const mastBladeGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.06, 0],
          [0.04, 0],
          [-0.02, 0.28],
          [-0.06, 0.24],
        ],
        0.022,
        0.006,
        0.005,
        1,
      ),
    );
    const ventGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.018, 0.07));
    const noseCollarGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.07, 0.12));

    // Flush dorsal bridge comms collar + twin swept blades
    const mCollar = new THREE.Mesh(mastCollarGeo, p.gunmetalMat);
    mCollar.position.set(0, 0.495, -0.56);
    parent.add(mCollar);

    // Flush prow collar framing the base prow lens (never overlaps lens sphere!)
    const nCollar = new THREE.Mesh(noseCollarGeo, p.gunmetalMat);
    nCollar.position.set(0, 0.02, 1.48);
    parent.add(nCollar);

    for (const sx of [-1, 1] as const) {
      // Sculpted flush bow mandible hugging the Cruiser nose
      const mGeo = trackGeo(makeCruiserSlab(mandiblePts, 0.09, 0.016, 0.014, 2, sx));
      const mandible = new THREE.Mesh(mGeo, tierArmorMat);
      mandible.position.y = 0.01;
      parent.add(mandible);
      addLedLine(parent, sx, 0.22, 1.38, 0.34, 0.46, 0.068, 0.022);

      // Flush inner wing armor plating contoured tightly inside base wing outline (zero overlap!)
      const rpGeo = trackGeo(makeCruiserSlab(rootPlatePts, 0.036, 0.01, 0.009, 1, sx));
      const rootPlate = new THREE.Mesh(rpGeo, tierCobaltMat);
      rootPlate.position.y = 0.038;
      parent.add(rootPlate);
      addLedLine(parent, sx, 0.54, 0.04, 1.08, -0.26, 0.066, 0.02);

      // Flush cooling louvers on inner wing root
      for (const vz of [-0.46, -0.66]) {
        const v = new THREE.Mesh(ventGeo, tierArmorMat);
        v.position.set(sx * 0.78, 0.066, vz);
        parent.add(v);
      }

      // Twin swept bridge sensor fins seated squarely on the collar
      const mast = new THREE.Mesh(mastBladeGeo, p.hullMat);
      mast.position.set(sx * 0.08, 0.51, -0.56);
      mast.rotation.z = -sx * 0.08;
      parent.add(mast);
    }

    // Sculpted flush forward dorsal carapace armor plate + central recess seam along the Cruiser bow
    const bowCarapacePts: ReadonlyArray<[number, number]> = [
      [0, 1.38],
      [0.2, 0.88],
      [0.28, 0.24],
      [-0.28, 0.24],
      [-0.2, 0.88],
    ];
    const bcGeo = trackGeo(makeCruiserSlab(bowCarapacePts, 0.042, 0.012, 0.01, 2, 1));
    const bowCarapace = new THREE.Mesh(bcGeo, tierHullMat);
    bowCarapace.position.set(0, 0.145, 0);
    parent.add(bowCarapace);

    const bowInsetGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.022, 0.86));
    const bowInset = new THREE.Mesh(bowInsetGeo, tierArmorMat);
    bowInset.position.set(0, 0.172, 0.72);
    parent.add(bowInset);
    addLedLine(parent, 1, 0, 1.12, 0, 0.34, 0.184, 0.018);

    // Flush ventral keel spine fairing running underneath the forward fuselage
    const vKeelPts: ReadonlyArray<[number, number]> = [
      [0, 1.24],
      [0.16, 0.72],
      [0.22, -0.52],
      [-0.22, -0.52],
      [-0.16, 0.72],
    ];
    const vkGeo = trackGeo(makeCruiserSlab(vKeelPts, 0.055, 0.012, 0.01, 1, 1));
    const vKeel = new THREE.Mesh(vkGeo, tierArmorMat);
    vKeel.position.set(0, -0.155, 0);
    parent.add(vKeel);
  };

  // Tier III (Lv 11–15 · ELITE): Contoured outer wing cuffs, under-wing pylon nacelles, flush flaps, radiators & VLS
  const buildTier3 = (parent: THREE.Group) => {
    const midWingPts: ReadonlyArray<[number, number]> = [
      [1.14, -0.18],
      [1.76, -0.56],
      [1.82, -0.82],
      [1.14, -0.94],
    ];
    const flapPts: ReadonlyArray<[number, number]> = [
      [0.86, -0.92],
      [1.18, -1.04],
      [1.78, -0.88],
      [1.72, -1.02],
      [1.16, -1.16],
      [0.82, -1.02],
    ];
    const cuffGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.095, 0.72));
    const pylonGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.075, 0.56));
    const nacGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.088, 0.68, 12));
    nacGeo.rotateX(Math.PI * 0.5);
    const nacRingGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.012, 8, 16));
    const tipCollarGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.11, 0.42));
    const upperBladeGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.24, 0],
          [0.18, 0],
          [-0.08, 0.34],
          [-0.22, 0.28],
        ],
        0.042,
        0.01,
        0.008,
        1,
      ),
    );
    const lowerBladeGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.22, 0],
          [0.14, 0],
          [-0.06, -0.22],
          [-0.2, -0.18],
        ],
        0.036,
        0.008,
        0.007,
        1,
      ),
    );
    const vlsFrameGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.038, 0.42));
    const vlsHatchGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.022, 0.09));
    const radFrameGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.055, 0.48));
    const radGlowGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.04, 0.4));

    for (const sx of [-1, 1] as const) {
      // Flush mid-wing armored skin cap aligned right next to Tier II root plate
      const mwGeo = trackGeo(makeCruiserSlab(midWingPts, 0.034, 0.01, 0.008, 1, sx));
      const midWing = new THREE.Mesh(mwGeo, tierArmorMat);
      midWing.position.y = 0.036;
      parent.add(midWing);
      addLedLine(parent, sx, 1.18, -0.28, 1.72, -0.62, 0.062, 0.018);

      // Flush structural seam cuff between Tier II & Tier III wing plates
      const cuff = new THREE.Mesh(cuffGeo, p.gunmetalMat);
      cuff.position.set(sx * 1.14, 0.02, -0.55);
      parent.add(cuff);

      // Flush trailing-edge aero flap seated flat behind base wing trailing edge
      const fGeo = trackGeo(makeCruiserSlab(flapPts, 0.028, 0.008, 0.007, 1, sx));
      const flap = new THREE.Mesh(fGeo, p.gunmetalMat);
      flap.position.y = -0.005;
      parent.add(flap);

      // Under-wing nacelle pod hanging cleanly from a structural pylon strut (zero wing clipping!)
      const pylon = new THREE.Mesh(pylonGeo, p.gunmetalMat);
      pylon.position.set(sx * 1.06, -0.065, -0.56);
      parent.add(pylon);
      const nac = new THREE.Mesh(nacGeo, tierArmorMat);
      nac.position.set(sx * 1.06, -0.125, -0.56);
      parent.add(nac);
      const nacRing = new THREE.Mesh(nacRingGeo, p.glowMat);
      nacRing.position.set(sx * 1.06, -0.125, -0.22);
      parent.add(nacRing);

      // Solid wingtip collar hosting upper & lower swept winglets cleanly
      const tCollar = new THREE.Mesh(tipCollarGeo, p.gunmetalMat);
      tCollar.position.set(sx * 1.82, 0.01, -0.7);
      parent.add(tCollar);
      const uFin = new THREE.Mesh(upperBladeGeo, tierCobaltMat);
      uFin.position.set(sx * 1.82, 0.04, -0.7);
      uFin.rotation.z = -sx * 0.22;
      parent.add(uFin);
      const lFin = new THREE.Mesh(lowerBladeGeo, tierArmorMat);
      lFin.position.set(sx * 1.82, -0.02, -0.7);
      lFin.rotation.z = sx * 0.24;
      parent.add(lFin);

      // Flush recessed VLS launch hatches seated cleanly on the forward dorsal shoulder
      const vls = new THREE.Mesh(vlsFrameGeo, p.gunmetalMat);
      vls.position.set(sx * 0.36, 0.21, 0.08);
      parent.add(vls);
      for (let vc = 0; vc < 3; vc++) {
        const hatch = new THREE.Mesh(vlsHatchGeo, p.crimsonMat);
        hatch.position.set(sx * 0.36, 0.226, -0.05 + vc * 0.13);
        parent.add(hatch);
      }

      // Flush aft dorsal radiator vents tucked cleanly alongside the rear engine deck
      const radFrame = new THREE.Mesh(radFrameGeo, p.gunmetalMat);
      radFrame.position.set(sx * 0.44, 0.185, -0.76);
      parent.add(radFrame);
      const radGlow = new THREE.Mesh(radGlowGeo, p.warmVentMat);
      radGlow.position.set(sx * 0.44, 0.205, -0.76);
      parent.add(radGlow);

      // Contoured mid-hull waist armor cheek fairings wrapping smoothly along the fuselage sides
      const waistPts: ReadonlyArray<[number, number]> = [
        [0.34, 0.44],
        [0.54, 0.1],
        [0.56, -0.68],
        [0.38, -0.88],
      ];
      const wGeo = trackGeo(makeCruiserSlab(waistPts, 0.068, 0.014, 0.012, 2, sx));
      const waist = new THREE.Mesh(wGeo, tierHullMat);
      waist.position.y = 0.08;
      parent.add(waist);

      // Flush ventral twin cooling radiator fin plates under the mid fuselage
      const vFinGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.085, 0.62));
      const vFin = new THREE.Mesh(vFinGeo, p.gunmetalMat);
      vFin.position.set(sx * 0.28, -0.17, -0.22);
      vFin.rotation.z = sx * 0.22;
      parent.add(vFin);
    }
  };

  // Tier IV (Lv 16–20 · LEGENDARY): Seamless outer wing extensions, collared forward rail-blades & tip probes
  const buildTier4 = (parent: THREE.Group) => {
    const extPts: ReadonlyArray<[number, number]> = [
      [1.8, -0.52],
      [2.32, -0.82],
      [2.36, -1.04],
      [1.84, -0.88],
    ];
    const extPlatePts: ReadonlyArray<[number, number]> = [
      [1.86, -0.58],
      [2.26, -0.84],
      [2.28, -0.98],
      [1.88, -0.84],
    ];
    const bladePts: ReadonlyArray<[number, number]> = [
      [0.26, 2.08],
      [0.36, 1.48],
      [0.42, 0.66],
      [0.28, 0.62],
      [0.2, 1.56],
    ];
    const braceGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.055, 0.14));
    const tipProbeGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.026, 0.56, 8));
    tipProbeGeo.rotateX(Math.PI * 0.5);
    const tipCollarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.075, 0.28));

    for (const sx of [-1, 1] as const) {
      // Seamless swept outer wing extension aligned mathematically with base wing edge
      const extGeo = trackGeo(makeCruiserSlab(extPts, 0.044, 0.012, 0.01, 2, sx));
      const ext = new THREE.Mesh(extGeo, tierHullMat);
      ext.position.y = 0.008;
      parent.add(ext);
      const epGeo = trackGeo(makeCruiserSlab(extPlatePts, 0.028, 0.008, 0.007, 1, sx));
      const ep = new THREE.Mesh(epGeo, tierCobaltMat);
      ep.position.y = 0.036;
      parent.add(ep);
      addLedLine(parent, sx, 1.84, -0.6, 2.28, -0.86, 0.058, 0.016);

      // Flush tip probe anchored straight into the outer wing collar
      const tCollar = new THREE.Mesh(tipCollarGeo, p.gunmetalMat);
      tCollar.position.set(sx * 2.34, 0.01, -0.92);
      parent.add(tCollar);
      const probe = new THREE.Mesh(tipProbeGeo, p.gunmetalMat);
      probe.position.set(sx * 2.34, 0.01, -0.68);
      parent.add(probe);

      // Sculpted forward rail-blade mounted flush beside Tier II mandible via two brace collars
      const bGeo = trackGeo(makeCruiserSlab(bladePts, 0.055, 0.012, 0.01, 2, sx));
      const blade = new THREE.Mesh(bGeo, tierCobaltMat);
      blade.position.y = 0.01;
      parent.add(blade);
      addLedLine(parent, sx, 0.26, 1.94, 0.34, 0.72, 0.045, 0.016);
      for (const bz of [0.88, 1.42]) {
        const brace = new THREE.Mesh(braceGeo, p.gunmetalMat);
        brace.position.set(sx * 0.24, 0.01, bz);
        parent.add(brace);
      }
    }

    // Terraced dorsal reactor deck collar bridging cleanly ahead of the bridge citadel
    const reactorDeckPts: ReadonlyArray<[number, number]> = [
      [0, 0.62],
      [0.3, 0.34],
      [0.34, -0.28],
      [-0.34, -0.28],
      [-0.3, 0.34],
    ];
    const rdGeo = trackGeo(makeCruiserSlab(reactorDeckPts, 0.052, 0.014, 0.012, 2, 1));
    const reactorDeck = new THREE.Mesh(rdGeo, tierArmorMat);
    reactorDeck.position.set(0, 0.205, 0);
    parent.add(reactorDeck);
    for (const sx of [-1, 1] as const) {
      addLedLine(parent, sx, 0.19, 0.44, 0.22, -0.18, 0.242, 0.016);
    }

    // Sculpted aft thruster brow cowl tying the rear hull spine cleanly down to the engine deck
    const aftBrowPts: ReadonlyArray<[number, number]> = [
      [0.52, -0.72],
      [0.64, -1.04],
      [0.36, -1.2],
      [-0.36, -1.2],
      [-0.64, -1.04],
      [-0.52, -0.72],
    ];
    const abGeo = trackGeo(makeCruiserSlab(aftBrowPts, 0.058, 0.012, 0.01, 2, 1));
    const aftBrow = new THREE.Mesh(abGeo, tierHullMat);
    aftBrow.position.set(0, 0.16, 0);
    parent.add(aftBrow);
  };

  // Tier V (Lv 21–25 · TITAN): Flanking thruster sponsons, barbette turret pads, spine fairing & stabilizer fins
  const buildTier5 = (
    parent: THREE.Group,
    buildTurret: (g: THREE.Group, ySign: number, scale: number) => void,
  ) => {
    const sponsonPts: ReadonlyArray<[number, number]> = [
      [1.12, -0.18],
      [1.56, -0.44],
      [1.56, -1.04],
      [1.12, -1.08],
    ];
    const barbetteGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.175, 0.055, 14));
    const spinePts: ReadonlyArray<[number, number]> = [
      [0.24, -0.42],
      [0.34, -0.96],
      [0.18, -1.16],
      [-0.18, -1.16],
      [-0.34, -0.96],
      [-0.24, -0.42],
    ];
    const midFinGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.28, 0],
          [0.22, 0],
          [-0.12, 0.42],
          [-0.26, 0.36],
        ],
        0.046,
        0.01,
        0.008,
        1,
      ),
    );
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.045, 0.64));

    // Seamless aft dorsal spine armor fairing joining behind the bridge citadel
    const spGeo = trackGeo(makeCruiserSlab(spinePts, 0.085, 0.016, 0.014, 1, 1));
    const spine = new THREE.Mesh(spGeo, tierArmorMat);
    spine.position.set(0, 0.23, 0);
    parent.add(spine);

    for (const sx of [-1, 1] as const) {
      // Sculpted armored thruster sponson cleanly integrated around the wing chord
      const sGeo = trackGeo(makeCruiserSlab(sponsonPts, 0.135, 0.024, 0.02, 2, sx));
      const sponson = new THREE.Mesh(sGeo, tierCobaltMat);
      sponson.position.y = 0.02;
      parent.add(sponson);
      const rib = new THREE.Mesh(ribGeo, p.gunmetalMat);
      rib.position.set(sx * 1.34, 0.1, -0.68);
      parent.add(rib);
      addLedLine(parent, sx, 1.34, -0.34, 1.34, -0.98, 0.118, 0.024);

      // Flush armored circular barbettes hosting broadside auto-turrets (zero floating!)
      for (const cz of [-0.02, -0.48]) {
        const barb = new THREE.Mesh(barbetteGeo, p.gunmetalMat);
        barb.position.set(sx * 0.72, 0.065, cz);
        parent.add(barb);
        const broadTurret = new THREE.Group();
        buildTurret(broadTurret, 1, 0.8);
        broadTurret.position.set(sx * 0.72, 0.095, cz);
        parent.add(broadTurret);
      }

      // Swept upright stabilizer fin anchored cleanly on outer wing seam
      const fin = new THREE.Mesh(midFinGeo, tierHullMat);
      fin.position.set(sx * 1.82, 0.06, -0.7);
      fin.rotation.z = -sx * 0.34;
      parent.add(fin);

      // Sculpted armored bridge shoulder intake scoop hugging the tower flanks
      const intakePts: ReadonlyArray<[number, number]> = [
        [0.24, -0.14],
        [0.4, -0.28],
        [0.42, -0.84],
        [0.26, -0.96],
      ];
      const inGeo = trackGeo(makeCruiserSlab(intakePts, 0.072, 0.014, 0.012, 1, sx));
      const intake = new THREE.Mesh(inGeo, tierHullMat);
      intake.position.y = 0.26;
      parent.add(intake);
      addLedLine(parent, sx, 0.32, -0.26, 0.32, -0.82, 0.304, 0.015);
    }

    // Ventral heavy keel armor sled with recessed energy vein along centerline underside
    const vSledPts: ReadonlyArray<[number, number]> = [
      [0, 0.88],
      [0.24, 0.42],
      [0.3, -0.98],
      [0.14, -1.16],
      [-0.14, -1.16],
      [-0.3, -0.98],
      [-0.24, 0.42],
    ];
    const vsGeo = trackGeo(makeCruiserSlab(vSledPts, 0.065, 0.014, 0.012, 2, 1));
    const vSled = new THREE.Mesh(vsGeo, tierCobaltMat);
    vSled.position.set(0, -0.19, 0);
    parent.add(vSled);
    addLedLine(parent, 1, 0, 0.68, 0, -0.92, -0.225, 0.02);
  };

  // Tier VI (Lv 26–30 · COSMIC OVERLORD): Seated bridge crown arch, integrated prow lance, dihedral strike fins & active vector nozzles
  const buildTier6 = (parent: THREE.Group, outThrusters?: CruiserTier6ThrusterRefs) => {
    const crownBaseGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.09, 0.42));
    const crownCrestGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.22, 0],
          [0.16, 0],
          [-0.08, 0.24],
          [-0.2, 0.18],
        ],
        0.045,
        0.01,
        0.008,
        1,
      ),
    );
    const prowSpearPts: ReadonlyArray<[number, number]> = [
      [0, 2.24],
      [0.12, 1.62],
      [0.09, 1.32],
      [-0.09, 1.32],
      [-0.12, 1.62],
    ];
    const saddleGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.18, 0.56));
    const dihedralFinGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.28, 0],
          [0.16, 0],
          [-0.18, 0.58],
          [-0.28, 0.46],
        ],
        0.038,
        0.009,
        0.008,
        1,
      ),
    );
    const tailFinGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.26, 0],
          [0.18, 0],
          [-0.14, 0.46],
          [-0.26, 0.38],
        ],
        0.042,
        0.01,
        0.008,
        1,
      ),
    );

    // Seated bridge crown arch (rests squarely on bridge roof y=0.49!)
    const crownBase = new THREE.Mesh(crownBaseGeo, tierArmorMat);
    crownBase.position.set(0, 0.535, -0.44);
    parent.add(crownBase);
    const crownCrest = new THREE.Mesh(crownCrestGeo, p.glowMat);
    crownCrest.position.set(0, 0.58, -0.44);
    parent.add(crownCrest);

    // Sleek integrated prow lance socketed directly onto the nose (zero floating gap!)
    const spearGeo = trackGeo(makeCruiserSlab(prowSpearPts, 0.055, 0.012, 0.01, 2, 1));
    const spear = new THREE.Mesh(spearGeo, tierHullMat);
    spear.position.set(0, 0.02, 0);
    parent.add(spear);

    for (const sx of [-1, 1] as const) {
      // Structural saddle collar at the outer thruster sponson hosting clean dihedral fins
      const saddle = new THREE.Mesh(saddleGeo, p.gunmetalMat);
      saddle.position.set(sx * 1.54, 0.02, -0.74);
      parent.add(saddle);

      const uDi = new THREE.Mesh(dihedralFinGeo, tierCobaltMat);
      uDi.position.set(sx * 1.54, 0.08, -0.74);
      uDi.rotation.z = -sx * 0.58;
      parent.add(uDi);

      const lDi = new THREE.Mesh(dihedralFinGeo, tierArmorMat);
      lDi.position.set(sx * 1.54, -0.04, -0.74);
      lDi.scale.y = -1;
      lDi.rotation.z = sx * 0.58;
      parent.add(lDi);

      // High-detail Fighter-style multi-tier vector thruster nozzle seated behind each Tier V sponson (active at Lv 26+)
      const tNozScale = 1.04;
      const tNozX = sx * 1.34;
      const tNozY = 0.02;
      const tNozZ = -1.16;
      const tNozGrp = new THREE.Group();
      tNozGrp.position.set(tNozX, tNozY, tNozZ);
      tNozGrp.scale.setScalar(tNozScale);

      const tOuterGeo = trackGeo(new THREE.CylinderGeometry(0.128, 0.146, 0.26, 18));
      tOuterGeo.rotateX(Math.PI * 0.5);
      const tOuter = new THREE.Mesh(tOuterGeo, p.armorMat);
      tOuter.position.set(0, 0, 0.02);
      tNozGrp.add(tOuter);

      const tFairGeo = trackGeo(new THREE.BoxGeometry(0.185, 0.036, 0.19));
      const tTopFair = new THREE.Mesh(tFairGeo, tierHullMat);
      tTopFair.position.set(0, 0.125, 0.06);
      tTopFair.rotation.x = -0.14;
      tNozGrp.add(tTopFair);

      const tBotFair = new THREE.Mesh(tFairGeo, p.carbonMat);
      tBotFair.position.set(0, -0.122, 0.06);
      tBotFair.rotation.x = 0.14;
      tNozGrp.add(tBotFair);

      const tRibGeo = trackGeo(new THREE.TorusGeometry(0.142, 0.0085, 7, 20));
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(tRibGeo, r === 1 ? p.gunmetalMat : p.carbonMat);
        const rScale = 1.04 - r * 0.045;
        rib.position.set(0, 0, 0.085 - r * 0.064);
        rib.scale.set(rScale, rScale, 1.0);
        tNozGrp.add(rib);
      }

      const tCollarGeo = trackGeo(new THREE.TorusGeometry(0.126, 0.015, 8, 20));
      const tCollar = new THREE.Mesh(tCollarGeo, p.gunmetalMat);
      tCollar.position.set(0, 0, -0.078);
      tNozGrp.add(tCollar);

      const tShroudGeo = trackGeo(new THREE.CylinderGeometry(0.098, 0.118, 0.19, 16, 1, true));
      tShroudGeo.rotateX(Math.PI * 0.5);
      tNozGrp.add(new THREE.Mesh(tShroudGeo, p.carbonMat).translateZ(-0.085));

      const tPetalOutGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.011, 0.138));
      const tPetalInGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.008, 0.122));
      for (let pIdx = 0; pIdx < 10; pIdx++) {
        const ang = (pIdx / 10) * Math.PI * 2;
        const isOuter = pIdx % 2 === 0;
        const rad = isOuter ? 0.118 : 0.107;
        const pPivot = new THREE.Group();
        pPivot.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, -0.126);
        pPivot.rotation.z = ang + Math.PI * 0.5;
        const petal = new THREE.Mesh(
          isOuter ? tPetalOutGeo : tPetalInGeo,
          isOuter ? p.armorMat : p.gunmetalMat,
        );
        petal.rotation.x = isOuter ? 0.2 : 0.25;
        pPivot.add(petal);
        tNozGrp.add(pPivot);
      }

      const tActGeo = trackGeo(new THREE.CylinderGeometry(0.0085, 0.01, 0.19, 7));
      tActGeo.rotateX(Math.PI * 0.5);
      const tPistGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.062, 7));
      tPistGeo.rotateX(Math.PI * 0.5);
      for (let aIdx = 0; aIdx < 4; aIdx++) {
        const ang = (aIdx / 4) * Math.PI * 2 + Math.PI * 0.25;
        const ax = Math.cos(ang) * 0.14;
        const ay = Math.sin(ang) * 0.14;
        const rod = new THREE.Mesh(tActGeo, p.gunmetalMat);
        rod.position.set(ax, ay, -0.055);
        tNozGrp.add(rod);
        const pist = new THREE.Mesh(tPistGeo, p.armorMat);
        pist.position.set(ax, ay, 0.0);
        tNozGrp.add(pist);
      }

      const tStatorGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.02, 0.055, 10));
      tStatorGeo.rotateX(Math.PI * 0.5);
      const tStator = new THREE.Mesh(tStatorGeo, p.armorMat);
      tStator.position.set(0, 0, -0.1);
      tNozGrp.add(tStator);

      const tVaneGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.008, 0.016));
      for (let v = 0; v < 3; v++) {
        const vane = new THREE.Mesh(tVaneGeo, p.carbonMat);
        vane.position.set(0, 0, -0.096);
        vane.rotation.z = (v / 3) * Math.PI;
        tNozGrp.add(vane);
      }

      const tLipGeo = trackGeo(new THREE.TorusGeometry(0.106, 0.0095, 7, 20));
      tNozGrp.add(new THREE.Mesh(tLipGeo, p.gunmetalMat).translateZ(-0.145));

      const tGlowRingGeo = trackGeo(new THREE.TorusGeometry(0.09, 0.011, 7, 18));
      tNozGrp.add(new THREE.Mesh(tGlowRingGeo, p.glowMat).translateZ(-0.132));

      const tInnerGlowGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.0065, 6, 16));
      tNozGrp.add(new THREE.Mesh(tInnerGlowGeo, p.cobaltMat).translateZ(-0.126));

      const tDiscGeo = trackGeo(new THREE.CircleGeometry(0.088, 18));
      tDiscGeo.rotateY(Math.PI);
      tNozGrp.add(new THREE.Mesh(tDiscGeo, p.nozzleMat).translateZ(-0.098));

      parent.add(tNozGrp);

      // Attach real animated exhaust plume & halo cones wired to Tier 6 active thrusters
      if (outThrusters && p.plumeGeo && p.plumeMat && p.haloMat) {
        const plumeZ = tNozZ - 0.145 * tNozScale;
        const plume = new THREE.Mesh(p.plumeGeo, p.plumeMat);
        plume.position.set(tNozX, tNozY, plumeZ);
        plume.scale.setScalar(tNozScale);
        parent.add(plume);
        outThrusters.plumes.push(plume);

        const halo = new THREE.Mesh(p.plumeGeo, p.haloMat);
        halo.position.set(tNozX, tNozY, plumeZ);
        halo.scale.set(tNozScale * 1.12, tNozScale * 1.12, tNozScale * 1.08);
        parent.add(halo);
        outThrusters.halos.push(halo);

        outThrusters.weights.push(tNozScale * 0.92);
        outThrusters.nozzles.push(new THREE.Vector3(tNozX, tNozY, plumeZ - 0.06 * tNozScale));
      }

      // Swept aft tail stabilizers seated flush on the aft deck flanks
      const tFin = new THREE.Mesh(tailFinGeo, tierHullMat);
      tFin.position.set(sx * 0.46, 0.21, -0.96);
      tFin.rotation.z = -sx * 0.34;
      parent.add(tFin);

      // Beveled aft nacelle shroud armor plate seated neatly over inner engine root
      const nShroudPts: ReadonlyArray<[number, number]> = [
        [0.44, -0.62],
        [0.62, -0.76],
        [0.6, -1.18],
        [0.4, -1.2],
      ];
      const nsGeo = trackGeo(makeCruiserSlab(nShroudPts, 0.045, 0.01, 0.008, 1, sx));
      const nShroud = new THREE.Mesh(nsGeo, tierArmorMat);
      nShroud.position.y = 0.19;
      parent.add(nShroud);
    }

    // Forward beveled bow armor brow uniting the nose carapace into the prow lance
    const browPts: ReadonlyArray<[number, number]> = [
      [0, 1.88],
      [0.18, 1.46],
      [0.24, 0.96],
      [-0.24, 0.96],
      [-0.18, 1.46],
    ];
    const brGeo = trackGeo(makeCruiserSlab(browPts, 0.045, 0.012, 0.01, 2, 1));
    const bowBrow = new THREE.Mesh(brGeo, tierArmorMat);
    bowBrow.position.set(0, 0.12, 0);
    parent.add(bowBrow);
    const louverGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.018, 0.045));
    for (let lv = 0; lv < 3; lv++) {
      const luv = new THREE.Mesh(louverGeo, p.gunmetalMat);
      luv.position.set(0, 0.15, 1.06 + lv * 0.12);
      parent.add(luv);
    }
  };

  // Overlord MK.2+ (Lv 31–35): Seamless outer razor wingtips & dorsal mandible lance cowls
  const buildOverlord1 = (parent: THREE.Group) => {
    const tipExtPts: ReadonlyArray<[number, number]> = [
      [2.32, -0.82],
      [2.72, -1.04],
      [2.72, -1.18],
      [2.34, -1.04],
    ];
    const cowlPts: ReadonlyArray<[number, number]> = [
      [0.24, 1.52],
      [0.34, 0.92],
      [0.22, 0.64],
      [0.16, 1.24],
    ];
    for (const sx of [-1, 1] as const) {
      const teGeo = trackGeo(makeCruiserSlab(tipExtPts, 0.04, 0.01, 0.008, 1, sx));
      const tipExt = new THREE.Mesh(teGeo, tierArmorMat);
      tipExt.position.y = 0.008;
      parent.add(tipExt);
      addLedLine(parent, sx, 2.34, -0.86, 2.68, -1.06, 0.04, 0.014);

      const cGeo = trackGeo(makeCruiserSlab(cowlPts, 0.048, 0.01, 0.008, 1, sx));
      const cowl = new THREE.Mesh(cGeo, tierCobaltMat);
      cowl.position.y = 0.072;
      parent.add(cowl);
      addLedLine(parent, sx, 0.24, 1.42, 0.28, 0.72, 0.105, 0.014);

      // Flush hull-flank layered armor ribbon unifying mid fuselage & rear shoulders
      const ribPts: ReadonlyArray<[number, number]> = [
        [0.44, 0.34],
        [0.62, 0.06],
        [0.62, -0.58],
        [0.46, -0.78],
      ];
      const rbGeo = trackGeo(makeCruiserSlab(ribPts, 0.036, 0.01, 0.008, 1, sx));
      const ribbon = new THREE.Mesh(rbGeo, tierArmorMat);
      ribbon.position.y = 0.14;
      parent.add(ribbon);
      addLedLine(parent, sx, 0.54, 0.04, 0.54, -0.58, 0.168, 0.014);
    }
  };

  // Overlord MK.3+ (Lv 36+): Wingtip energy capacitor pods + seated dorsal reactor collar & spine fins
  const buildOverlord2 = (parent: THREE.Group) => {
    const podGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.56, 10));
    podGeo.rotateX(Math.PI * 0.5);
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.012, 8, 16));
    const spineRingGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.024, 10, 24));
    const spineCapFinGeo = trackGeo(
      makeVerticalFin(
        [
          [-0.22, 0],
          [0.14, 0],
          [-0.08, 0.22],
          [-0.2, 0.18],
        ],
        0.028,
        0.007,
        0.006,
        1,
      ),
    );

    const reactorCollar = new THREE.Mesh(spineRingGeo, p.gunmetalMat);
    reactorCollar.position.set(0, 0.3, -1.06);
    reactorCollar.rotation.x = Math.PI * 0.5;
    parent.add(reactorCollar);

    for (const sx of [-1, 1] as const) {
      const pod = new THREE.Mesh(podGeo, p.gunmetalMat);
      pod.position.set(sx * 2.7, 0.01, -1.08);
      parent.add(pod);
      const glow = new THREE.Mesh(ringGeo, p.glowMat);
      glow.position.set(sx * 2.7, 0.01, -0.84);
      parent.add(glow);

      const sFin = new THREE.Mesh(spineCapFinGeo, tierHullMat);
      sFin.position.set(sx * 0.2, 0.28, -0.94);
      sFin.rotation.z = -sx * 0.24;
      parent.add(sFin);
    }
  };

  return {
    buildTier2,
    buildTier3,
    buildTier4,
    buildTier5,
    buildTier6,
    buildOverlord1,
    buildOverlord2,
    materials,
    geometries,
    disposeTextures: () => textures.dispose(),
  };
}
