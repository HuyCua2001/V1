import * as THREE from 'three';

export interface FortressWingPalette {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  gunmetalMat: THREE.Material;
  cobaltMat: THREE.Material;
  crimsonMat: THREE.Material;
  glowMat: THREE.Material;
}

export interface FortressWingTextures {
  hullMap: THREE.CanvasTexture;
  armorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createWingSurfaceTextures(isSoftwareGl: boolean): FortressWingTextures {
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

  hctx.fillStyle = '#cfd8e6';
  hctx.fillRect(0, 0, size, size);
  actx.fillStyle = '#2d3b4f';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, size, size);

  let seed = 8831;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // High-detail disciplined aerospace armor paneling with sub-plates, louver hatches & micro-rivets
  const cols = 4;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < rows; gy++) {
      const px = gx * cw;
      const py = gy * ch;
      const toneJitter = ((gx + gy) % 2 === 0 ? 12 : -9) + Math.floor((rand() - 0.5) * 14);
      const lightShade = Math.max(176, Math.min(230, 206 + toneJitter));
      const darkShade = Math.max(34, Math.min(72, 48 + Math.round(toneJitter * 0.65)));
      const bumpShade = 136 + Math.round(toneJitter * 1.2);
      const roughShade = 78 + Math.floor(rand() * 38);

      hctx.fillStyle = `rgb(${lightShade},${Math.min(255, lightShade + 6)},${Math.min(255, lightShade + 15)})`;
      hctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      actx.fillStyle = `rgb(${darkShade},${darkShade + 10},${darkShade + 22})`;
      actx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      bctx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      bctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      rctx.fillStyle = `rgb(${roughShade},${roughShade},${roughShade})`;
      rctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

      // Clean recessed panel borders
      hctx.strokeStyle = 'rgba(22, 34, 52, 0.78)';
      hctx.lineWidth = Math.max(1.6, size / 230);
      hctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);

      actx.strokeStyle = 'rgba(10, 16, 26, 0.88)';
      actx.lineWidth = Math.max(1.6, size / 230);
      actx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);

      bctx.strokeStyle = '#141414';
      bctx.lineWidth = Math.max(2.2, size / 160);
      bctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);

      rctx.strokeStyle = '#dcdcdc';
      rctx.lineWidth = Math.max(2.0, size / 165);
      rctx.strokeRect(px + 1.5, py + 1.5, cw - 3, ch - 3);

      // Crisp specular top/left bevel highlight
      hctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      hctx.lineWidth = 1.1;
      hctx.beginPath();
      hctx.moveTo(px + 4, py + ch - 4);
      hctx.lineTo(px + 4, py + 4);
      hctx.lineTo(px + cw - 4, py + 4);
      hctx.stroke();

      actx.strokeStyle = 'rgba(148, 178, 214, 0.2)';
      actx.lineWidth = 1.0;
      actx.beginPath();
      actx.moveTo(px + 4, py + ch - 4);
      actx.lineTo(px + 4, py + 4);
      actx.lineTo(px + cw - 4, py + 4);
      actx.stroke();

      // Internal sub-plate division & subtle service hatch detail
      const midY = py + ch * 0.5;
      const midX = px + cw * 0.52;
      hctx.strokeStyle = 'rgba(28, 42, 64, 0.48)';
      hctx.lineWidth = 1.1;
      hctx.beginPath();
      hctx.moveTo(px + 5, midY);
      hctx.lineTo(px + cw - 5, midY);
      hctx.moveTo(midX, py + 5);
      hctx.lineTo(midX, midY);
      hctx.stroke();

      actx.strokeStyle = 'rgba(10, 18, 30, 0.62)';
      actx.lineWidth = 1.1;
      actx.beginPath();
      actx.moveTo(px + 5, midY);
      actx.lineTo(px + cw - 5, midY);
      actx.moveTo(midX, py + 5);
      actx.lineTo(midX, midY);
      actx.stroke();

      bctx.strokeStyle = '#2a2a2a';
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(px + 5, midY);
      bctx.lineTo(px + cw - 5, midY);
      bctx.moveTo(midX, py + 5);
      bctx.lineTo(midX, midY);
      bctx.stroke();

      // Raised micro-armored inspection plate on alternating cells
      if ((gx + gy) % 2 === 0) {
        const ix = px + cw * 0.14;
        const iy = midY + ch * 0.11;
        const iw = cw * 0.38;
        const ih = ch * 0.24;
        hctx.fillStyle = `rgba(${Math.max(150, lightShade - 16)}, ${Math.max(162, lightShade - 8)}, ${Math.min(245, lightShade + 4)}, 0.85)`;
        hctx.fillRect(ix, iy, iw, ih);
        hctx.strokeStyle = 'rgba(24, 38, 58, 0.56)';
        hctx.lineWidth = 1;
        hctx.strokeRect(ix, iy, iw, ih);

        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(ix, iy, iw, ih);
        bctx.strokeStyle = '#1c1c1c';
        bctx.strokeRect(ix, iy, iw, ih);
      } else {
        // Recessed cooling louver grille slots on alternating panels
        const lx = px + cw * 0.56;
        const ly = midY + ch * 0.12;
        const lw = cw * 0.3;
        for (let lv = 0; lv < 4; lv++) {
          const sy = ly + lv * (ch * 0.068);
          hctx.fillStyle = 'rgba(24, 34, 50, 0.62)';
          hctx.fillRect(lx, sy, lw, Math.max(1.8, size / 190));
          actx.fillStyle = 'rgba(8, 12, 20, 0.82)';
          actx.fillRect(lx, sy, lw, Math.max(1.8, size / 190));
          bctx.fillStyle = '#202020';
          bctx.fillRect(lx, sy, lw, Math.max(2, size / 180));
        }
      }

      // Regular machined corner micro-rivets
      const ins = Math.max(5, Math.floor(cw * 0.08));
      const rDot = Math.max(1.1, size / 270);
      for (const [rx, ry] of [
        [px + ins, py + ins],
        [px + cw - ins, py + ins],
        [px + ins, py + ch - ins],
        [px + cw - ins, py + ch - ins],
      ]) {
        hctx.fillStyle = 'rgba(28, 38, 56, 0.6)';
        hctx.beginPath();
        hctx.arc(rx, ry, rDot, 0, Math.PI * 2);
        hctx.fill();
        actx.fillStyle = 'rgba(155, 178, 210, 0.28)';
        actx.beginPath();
        actx.arc(rx, ry, rDot, 0, Math.PI * 2);
        actx.fill();
        bctx.fillStyle = '#f2f2f2';
        bctx.beginPath();
        bctx.arc(rx, ry, rDot, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  const wrap = (c: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.65, 0.65);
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

/**
 * Builds a horizontal extruded slab in the XZ plane (+Z forward, +Y up, ±X wingspan).
 * For sx === -1, mirrors the 2D shape points and reverses winding so BOTH sides
 * use positive scale=(1,1,1) with identical outward normals, bevels, and shading.
 */
function makeWingSlabGeo(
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
  for (let i = 1; i < ordered.length; i++) {
    shape.lineTo(ordered[i][0], ordered[i][1]);
  }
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

/**
 * Builds an upright vertical stabilizer fin standing in the YZ plane (+Y up, +Z forward, centered in X).
 */
function makeVerticalFinGeo(
  pts: ReadonlyArray<[number, number]>,
  thickness: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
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

export interface FortressWingDetailBuilder {
  buildTier2: (parent: THREE.Group) => void;
  buildTier3: (parent: THREE.Group) => void;
  buildTier4: (parent: THREE.Group) => void;
  buildTier5: (parent: THREE.Group) => void;
  buildTier6Fins: (parent: THREE.Group) => void;
  buildOverlord1Wings: (parent: THREE.Group) => void;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  disposeTextures: () => void;
}

/**
 * Balanced, heavily armored Dreadnought Fortress evolution builder for Player Ship Model 2.
 *
 * Unlike the fast Cruiser (Model 1), wings stay compact and muscular (max half-span ~3.68u
 * vs hull length ~7.0u, near-1:1 capital-citadel proportion!). Every evolution tier invests
 * heavily into seamless armor decking, flush broadside casemates, structural collar joints,
 * dorsal reactor plating, ventilation louvers, and integrated engine housings with zero overlap.
 */
export function createFortressWingDetailBuilder(
  p: FortressWingPalette,
  isSoftwareGl: boolean,
): FortressWingDetailBuilder {
  const textures = createWingSurfaceTextures(isSoftwareGl);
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

  const wingHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8e2ee,
      map: textures.hullMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.088,
      roughnessMap: textures.roughnessMap,
      metalness: 0.78,
      roughness: 0.33,
      envMapIntensity: isSoftwareGl ? 0.5 : 0.9,
    }),
  );

  const wingArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: textures.armorMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.098,
      roughnessMap: textures.roughnessMap,
      metalness: 0.85,
      roughness: 0.4,
      envMapIntensity: isSoftwareGl ? 0.44 : 0.84,
    }),
  );

  const wingCobaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      map: textures.hullMap,
      bumpMap: textures.bumpMap,
      bumpScale: 0.068,
      roughnessMap: textures.roughnessMap,
      metalness: 0.75,
      roughness: 0.33,
      envMapIntensity: isSoftwareGl ? 0.48 : 0.86,
    }),
  );

  // Shared clean flush detail geometries
  const ventGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.032, 0.12));
  const ribStripGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.044, 0.48));
  const hingeCapGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.24, 1.12));

  // Helper: adds a strictly symmetrical, flush, thick armored fortress wing/shoulder segment
  const addSymmetricalWingSegment = (
    parent: THREE.Group,
    opts: {
      basePts: ReadonlyArray<[number, number]>;
      platePts: ReadonlyArray<[number, number]>;
      underPts: ReadonlyArray<[number, number]>;
      depth: number;
      y: number;
      ledStart: [number, number];
      ledEnd: [number, number];
      seamX: number;
      seamZ: number;
      seamLen: number;
      ventCoords?: ReadonlyArray<[number, number]>;
      ribCoords?: ReadonlyArray<[number, number]>;
      hardpoint?: [number, number];
      primaryMat: THREE.Material;
      secondaryMat: THREE.Material;
      includeJointCap?: boolean;
    },
  ) => {
    const ledDx = opts.ledEnd[0] - opts.ledStart[0];
    const ledDz = opts.ledEnd[1] - opts.ledStart[1];
    const ledLen = Math.hypot(ledDx, ledDz);
    const ledAngle = Math.atan2(ledDx, ledDz);
    const ledChannelGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.028, Math.max(0.22, ledLen + 0.04)));
    const ledGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.034, Math.max(0.2, ledLen)));
    const seamGeo = trackGeo(new THREE.BoxGeometry(0.085, opts.depth + 0.08, opts.seamLen));
    const coreGeo = opts.hardpoint
      ? trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10))
      : null;
    const blisterGeo = opts.hardpoint
      ? trackGeo(new THREE.CylinderGeometry(0.14, 0.19, 0.095, 10))
      : null;

    for (const sx of [-1, 1] as const) {
      const grp = new THREE.Group();
      grp.position.set(0, opts.y, 0);

      const baseGeo = trackGeo(makeWingSlabGeo(opts.basePts, opts.depth, 0.036, 0.03, 2, sx));
      const plateGeo = trackGeo(makeWingSlabGeo(opts.platePts, 0.068, 0.018, 0.016, 1, sx));
      const underGeo = trackGeo(makeWingSlabGeo(opts.underPts, 0.095, 0.02, 0.018, 1, sx));

      const base = new THREE.Mesh(baseGeo, opts.primaryMat);
      grp.add(base);

      // Flush under-belly reinforcement plate
      const under = new THREE.Mesh(underGeo, wingArmorMat);
      under.position.y = -(opts.depth * 0.5 + 0.046);
      grp.add(under);

      // Flush upper stepped armor plate sitting cleanly ON TOP of base (zero z-fight!)
      const plate = new THREE.Mesh(plateGeo, opts.secondaryMat);
      plate.position.y = opts.depth * 0.5 + 0.034;
      grp.add(plate);

      // Heavy machined longitudinal seam collar uniting cleanly with the inner neighbor
      if (opts.includeJointCap !== false) {
        const seam = new THREE.Mesh(seamGeo, p.gunmetalMat);
        seam.position.set(sx * opts.seamX, 0.01, opts.seamZ);
        grp.add(seam);
      }

      // Recessed dark conduit channel housing the glowing LED strip cleanly on top of upper plate
      const ledY = opts.depth * 0.5 + 0.068;
      const ledCx = sx * ((opts.ledStart[0] + opts.ledEnd[0]) * 0.5);
      const ledCz = (opts.ledStart[1] + opts.ledEnd[1]) * 0.5;
      const channel = new THREE.Mesh(ledChannelGeo, wingArmorMat);
      channel.position.set(ledCx, ledY, ledCz);
      channel.rotation.y = sx * ledAngle;
      grp.add(channel);

      const led = new THREE.Mesh(ledGeo, p.glowMat);
      led.position.set(ledCx, ledY + 0.016, ledCz);
      led.rotation.y = sx * ledAngle;
      grp.add(led);

      // Flush dorsal cooling louvers seated neatly on the armor plate
      if (opts.ventCoords) {
        for (const [vx, vz] of opts.ventCoords) {
          const vent = new THREE.Mesh(ventGeo, p.gunmetalMat);
          vent.position.set(sx * vx, opts.depth * 0.5 + 0.072, vz);
          vent.rotation.y = sx * ledAngle;
          grp.add(vent);
        }
      }

      // Structural transverse armor ribs unifying panel transitions
      if (opts.ribCoords) {
        for (const [rx, rz] of opts.ribCoords) {
          const rib = new THREE.Mesh(ribStripGeo, p.gunmetalMat);
          rib.position.set(sx * rx, opts.depth * 0.5 + 0.072, rz);
          grp.add(rib);
        }
      }

      // Symmetrical dorsal capacitor / sensor turret pad seated flush on the armor plate
      if (opts.hardpoint && blisterGeo && coreGeo) {
        const [hx, hz] = opts.hardpoint;
        const blister = new THREE.Mesh(blisterGeo, p.gunmetalMat);
        blister.position.set(sx * hx, opts.depth * 0.5 + 0.085, hz);
        grp.add(blister);

        const core = new THREE.Mesh(coreGeo, p.glowMat);
        core.position.set(sx * hx, opts.depth * 0.5 + 0.11, hz);
        grp.add(core);
      }

      parent.add(grp);
    }
  };

  // =========================================================================
  // Balanced Fortress Dreadnought wing profile:
  // Leading edge:  zLead(x)  =  1.05 - 0.50 * x
  // Trailing edge: zTrail(x) = -1.78 - 0.28 * x
  // Total max half-span at Lv 35 = 3.68u (wingspan 7.36u vs hull length ~7.0u!)
  // =========================================================================
  const zLead = (x: number) => 1.05 - 0.5 * x;
  const zTrail = (x: number) => -1.78 - 0.28 * x;

  // Tier II (Lv 6–10 · ADVANCED): Thick bow cheek armor + muscular inner armored shoulder root (x = 1.14..1.98)
  const buildTier2 = (parent: THREE.Group) => {
    const prowPts: ReadonlyArray<[number, number]> = [
      [0.44, 3.72],
      [0.78, 2.86],
      [1.06, 1.48],
      [0.72, 1.38],
      [0.46, 2.68],
    ];
    const prowLedDx = 0.88 - 0.58;
    const prowLedDz = 1.72 - 3.25;
    const prowLedGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.032, Math.hypot(prowLedDx, prowLedDz)));
    const prowLedAng = Math.atan2(prowLedDx, prowLedDz);
    const collarGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.12, 0.65));

    for (const sx of [-1, 1] as const) {
      const prowGeo = trackGeo(makeWingSlabGeo(prowPts, 0.22, 0.032, 0.028, 2, sx));
      const prow = new THREE.Mesh(prowGeo, wingArmorMat);
      prow.position.y = 0.08;
      parent.add(prow);

      // Flush structural seam collar joining bow cheek armor seamlessly into main hull flank
      const collar = new THREE.Mesh(collarGeo, p.gunmetalMat);
      collar.position.set(sx * 0.68, 0.14, 2.18);
      collar.rotation.y = sx * -0.22;
      parent.add(collar);

      const led = new THREE.Mesh(prowLedGeo, p.glowMat);
      led.position.set(sx * 0.73, 0.215, 2.48);
      led.rotation.y = sx * prowLedAng;
      parent.add(led);
    }

    const x0 = 1.14;
    const x1 = 1.98;
    addSymmetricalWingSegment(parent, {
      basePts: [
        [x0, zLead(x0) + 0.1],
        [x1, zLead(x1)],
        [x1, zTrail(x1)],
        [x0, zTrail(x0) - 0.08],
      ],
      platePts: [
        [x0 + 0.14, zLead(x0 + 0.14) - 0.16],
        [x1 - 0.12, zLead(x1 - 0.12) - 0.16],
        [x1 - 0.12, zTrail(x1 - 0.12) + 0.18],
        [x0 + 0.14, zTrail(x0 + 0.14) + 0.18],
      ],
      underPts: [
        [x0 + 0.08, zLead(x0 + 0.08) - 0.1],
        [x1 - 0.08, zLead(x1 - 0.08) - 0.1],
        [x1 - 0.08, zTrail(x1 - 0.08) + 0.12],
        [x0 + 0.08, zTrail(x0 + 0.08) + 0.12],
      ],
      depth: 0.28,
      y: 0.06,
      ledStart: [x0 + 0.12, zLead(x0 + 0.12) - 0.4],
      ledEnd: [x1 - 0.06, zLead(x1 - 0.06) - 0.4],
      seamX: x0 + 0.04,
      seamZ: (zLead(x0) + zTrail(x0)) * 0.5,
      seamLen: zLead(x0) - zTrail(x0) - 0.12,
      ventCoords: [
        [1.56, -1.52],
      ],
      ribCoords: [
        [1.56, -0.78],
      ],
      primaryMat: wingHullMat,
      secondaryMat: wingCobaltMat,
    });

    // Sculpted beveled forward hull deck glacis flanks & ventral bow keel armor strakes
    const deckFlankPts: ReadonlyArray<[number, number]> = [
      [0.34, 3.12],
      [0.58, 2.38],
      [0.72, 1.32],
      [0.36, 1.18],
    ];
    const vStrakePts: ReadonlyArray<[number, number]> = [
      [0.22, 3.15],
      [0.44, 1.85],
      [0.52, -0.45],
      [0.28, -0.82],
    ];
    for (const sx of [-1, 1] as const) {
      const dfGeo = trackGeo(makeWingSlabGeo(deckFlankPts, 0.072, 0.018, 0.016, 2, sx));
      const df = new THREE.Mesh(dfGeo, wingHullMat);
      df.position.y = 0.41;
      parent.add(df);
      const dv = new THREE.Mesh(ventGeo, p.gunmetalMat);
      dv.position.set(sx * 0.5, 0.46, 1.98);
      parent.add(dv);

      const vsGeo = trackGeo(makeWingSlabGeo(vStrakePts, 0.12, 0.022, 0.02, 1, sx));
      const vs = new THREE.Mesh(vsGeo, wingArmorMat);
      vs.position.y = -0.34;
      parent.add(vs);
    }
  };

  // Tier III (Lv 11–15 · ELITE): Flush bastion shoulder decks, flying buttresses, broadside casemate housings & dorsal fins
  const buildTier3 = (parent: THREE.Group) => {
    const deckPts: ReadonlyArray<[number, number]> = [
      [1.06, 1.18],
      [1.58, 0.72],
      [1.72, -1.62],
      [1.46, -2.12],
      [1.04, -1.98],
    ];
    const capPts: ReadonlyArray<[number, number]> = [
      [1.16, 0.88],
      [1.52, 0.48],
      [1.6, -1.36],
      [1.16, -1.62],
    ];
    const pylonFinGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.58, 0],
          [0.34, 0],
          [-0.12, 0.68],
          [-0.52, 0.58],
        ],
        0.095,
        0.02,
        0.018,
        1,
      ),
    );
    const pylonCheekGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.44, 0.08],
          [0.14, 0.08],
          [-0.14, 0.5],
          [-0.4, 0.44],
        ],
        0.132,
        0.012,
        0.01,
        1,
      ),
    );
    const pylonBaseGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.1, 1.04));
    const pylonTrimGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.56, 0.04));
    const buttressGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.14, 0.2));
    const deckLedGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.032, 1.88));
    const casemateGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.62));
    const mantletGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.115, 0.22, 10));
    mantletGeo.rotateX(Math.PI * 0.5);

    for (const sx of [-1, 1] as const) {
      const deckGeo = trackGeo(makeWingSlabGeo(deckPts, 0.22, 0.036, 0.03, 2, sx));
      const capGeo = trackGeo(makeWingSlabGeo(capPts, 0.08, 0.018, 0.016, 1, sx));

      const deck = new THREE.Mesh(deckGeo, wingArmorMat);
      deck.position.y = 0.28;
      parent.add(deck);

      const cap = new THREE.Mesh(capGeo, wingHullMat);
      cap.position.y = 0.425;
      parent.add(cap);

      const led = new THREE.Mesh(deckLedGeo, p.glowMat);
      led.position.set(sx * 1.42, 0.475, -0.46);
      led.rotation.y = sx * -0.04;
      parent.add(led);

      // Flush structural flying buttresses tying bastion deck solidly into main hull
      for (const bz of [-1.42, -0.58, 0.26]) {
        const rib = new THREE.Mesh(buttressGeo, p.gunmetalMat);
        rib.position.set(sx * 1.08, 0.34, bz);
        rib.rotation.z = -sx * 0.16;
        parent.add(rib);
      }

      // Armored forward bastion gun casemate seated flush onto the front shoulder deck
      const casemate = new THREE.Mesh(casemateGeo, wingArmorMat);
      casemate.position.set(sx * 1.38, 0.43, 0.66);
      parent.add(casemate);
      const mantlet = new THREE.Mesh(mantletGeo, p.gunmetalMat);
      mantlet.position.set(sx * 1.38, 0.43, 0.96);
      parent.add(mantlet);

      const bastionGlowBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.024, 0.46)),
        p.glowMat,
      );
      bastionGlowBar.position.set(sx * 1.38, 0.525, 0.68);
      parent.add(bastionGlowBar);

      const bastionBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.46, 8));
      bastionBarrelGeo.rotateX(Math.PI * 0.5);
      const bastionRingGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.0085, 7, 14));
      const bastionTipGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
      for (const bxOff of [-0.075, 0.075]) {
        const bBarrel = new THREE.Mesh(bastionBarrelGeo, p.gunmetalMat);
        bBarrel.position.set(sx * 1.38 + bxOff, 0.435, 1.18);
        parent.add(bBarrel);

        const bRing = new THREE.Mesh(bastionRingGeo, p.glowMat);
        bRing.position.set(sx * 1.38 + bxOff, 0.435, 1.36);
        parent.add(bRing);

        const bTip = new THREE.Mesh(bastionTipGeo, p.glowMat);
        bTip.position.set(sx * 1.38 + bxOff, 0.435, 1.415);
        parent.add(bTip);
      }

      // Compact multi-part dorsal command fin seated squarely on the aft shoulder deck
      const pylonGroup = new THREE.Group();
      pylonGroup.position.set(sx * 1.38, 0.46, -1.16);
      pylonGroup.rotation.z = -sx * 0.11;
      const pBase = new THREE.Mesh(pylonBaseGeo, p.gunmetalMat);
      pBase.position.set(0, 0.02, -0.1);
      pylonGroup.add(pBase);
      pylonGroup.add(new THREE.Mesh(pylonFinGeo, wingArmorMat));
      pylonGroup.add(new THREE.Mesh(pylonCheekGeo, wingHullMat));
      const pylonTrim = new THREE.Mesh(pylonTrimGeo, p.glowMat);
      pylonTrim.position.set(0, 0.33, 0.12);
      pylonTrim.rotation.x = -0.62;
      pylonGroup.add(pylonTrim);
      parent.add(pylonGroup);

      // Flush hinge collar uniting shoulder deck seamlessly with inner wing root
      const hinge = new THREE.Mesh(hingeCapGeo, p.gunmetalMat);
      hinge.position.set(sx * 1.72, 0.14, -0.78);
      parent.add(hinge);

      // Sloped beveled lower command-citadel cheek buttress hugging the bridge tower flanks
      const buttressPts: ReadonlyArray<[number, number]> = [
        [0.62, 0.18],
        [0.92, -0.14],
        [0.92, -1.58],
        [0.64, -1.82],
      ];
      const bfGeo = trackGeo(makeWingSlabGeo(buttressPts, 0.18, 0.028, 0.024, 2, sx));
      const bCheek = new THREE.Mesh(bfGeo, wingHullMat);
      bCheek.position.y = 0.54;
      parent.add(bCheek);
      const bGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.028, 1.32)), p.glowMat);
      bGlow.position.set(sx * 0.86, 0.645, -0.84);
      parent.add(bGlow);
    }
  };

  // Tier IV (Lv 16–20 · LEGENDARY): Heavy prow cheek shrouds + balanced mid-span armored wing (x = 1.92..2.66) + dorsal ribs
  const buildTier4 = (parent: THREE.Group) => {
    const cheekPts: ReadonlyArray<[number, number]> = [
      [0.52, 3.68],
      [0.98, 2.52],
      [1.18, 1.05],
      [0.78, 0.78],
      [0.58, 2.28],
    ];
    const cheekLedDx = 1.0 - 0.68;
    const cheekLedDz = 1.25 - 3.12;
    const cheekLedGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.032, Math.hypot(cheekLedDx, cheekLedDz)));
    const cheekLedAng = Math.atan2(cheekLedDx, cheekLedDz);

    // Flush terraced dorsal deck armor cladding behind the bridge citadel
    const dorsalCladPts: ReadonlyArray<[number, number]> = [
      [0.36, 1.18],
      [0.78, 0.65],
      [0.86, -1.68],
      [0.48, -2.18],
      [-0.48, -2.18],
      [-0.86, -1.68],
      [-0.78, 0.65],
      [-0.36, 1.18],
    ];
    const dorsalCladGeo = trackGeo(makeWingSlabGeo(dorsalCladPts, 0.09, 0.024, 0.02, 1, 1));
    const dorsalClad = new THREE.Mesh(dorsalCladGeo, wingHullMat);
    dorsalClad.position.set(0, 0.45, 0);
    parent.add(dorsalClad);

    // Solid armored citadel roof collar anchoring the Tier IV skyline spires
    const roofCollarGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.78));
    const roofCollar = new THREE.Mesh(roofCollarGeo, wingArmorMat);
    roofCollar.position.set(0, 1.3, -1.1);
    parent.add(roofCollar);

    for (const sx of [-1, 1] as const) {
      const cheekGeo = trackGeo(makeWingSlabGeo(cheekPts, 0.24, 0.036, 0.032, 2, sx));
      const cheek = new THREE.Mesh(cheekGeo, wingHullMat);
      cheek.position.y = 0.04;
      parent.add(cheek);

      const led = new THREE.Mesh(cheekLedGeo, p.glowMat);
      led.position.set(sx * 0.84, 0.18, 2.18);
      led.rotation.y = sx * cheekLedAng;
      parent.add(led);
    }

    const x0 = 1.92;
    const x1 = 2.66;
    addSymmetricalWingSegment(parent, {
      basePts: [
        [x0, zLead(x0)],
        [x1, zLead(x1)],
        [x1, zTrail(x1)],
        [x0, zTrail(x0)],
      ],
      platePts: [
        [x0 + 0.1, zLead(x0 + 0.1) - 0.14],
        [x1 - 0.1, zLead(x1 - 0.1) - 0.14],
        [x1 - 0.1, zTrail(x1 - 0.1) + 0.16],
        [x0 + 0.1, zTrail(x0 + 0.1) + 0.16],
      ],
      underPts: [
        [x0 + 0.06, zLead(x0 + 0.06) - 0.08],
        [x1 - 0.06, zLead(x1 - 0.06) - 0.08],
        [x1 - 0.06, zTrail(x1 - 0.06) + 0.1],
        [x0 + 0.06, zTrail(x0 + 0.06) + 0.1],
      ],
      depth: 0.26,
      y: 0.06,
      ledStart: [x0 + 0.02, zLead(x0 + 0.02) - 0.36],
      ledEnd: [x1 - 0.02, zLead(x1 - 0.02) - 0.36],
      seamX: x0 + 0.03,
      seamZ: (zLead(x0) + zTrail(x0)) * 0.5,
      seamLen: zLead(x0) - zTrail(x0) - 0.06,
      ventCoords: [
        [2.29, -1.78],
      ],
      hardpoint: [2.29, -1.12],
      primaryMat: wingHullMat,
      secondaryMat: wingArmorMat,
    });

    // Armored lower waist hull skirts wrapping cleanly along the broadside flanks
    const skirtPts: ReadonlyArray<[number, number]> = [
      [1.04, 1.12],
      [1.34, 0.56],
      [1.38, -1.58],
      [1.06, -1.96],
    ];
    for (const sx of [-1, 1] as const) {
      const skGeo = trackGeo(makeWingSlabGeo(skirtPts, 0.15, 0.024, 0.02, 2, sx));
      const skirt = new THREE.Mesh(skGeo, wingArmorMat);
      skirt.position.y = -0.22;
      parent.add(skirt);
      const skGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.028, 1.78)), p.glowMat);
      skGlow.position.set(sx * 1.34, -0.14, -0.48);
      parent.add(skGlow);
    }

    // Aft command deck cowling shroud unifying the spire collar back into the rear hull spine
    const aftShroudPts: ReadonlyArray<[number, number]> = [
      [0.44, -1.32],
      [0.64, -1.68],
      [0.52, -2.08],
      [-0.52, -2.08],
      [-0.64, -1.68],
      [-0.44, -1.32],
    ];
    const asGeo = trackGeo(makeWingSlabGeo(aftShroudPts, 0.14, 0.024, 0.02, 2, 1));
    const aftShroud = new THREE.Mesh(asGeo, wingCobaltMat);
    aftShroud.position.set(0, 0.68, 0);
    parent.add(aftShroud);
  };

  // Tier V (Lv 21–25 · TITAN): Compact armored outer wing cap (x = 2.60..3.22) + ventral reactor cradles + flank armor
  const buildTier5 = (parent: THREE.Group) => {
    const x0 = 2.6;
    const x1 = 3.22;
    addSymmetricalWingSegment(parent, {
      basePts: [
        [x0, zLead(x0)],
        [x1, zLead(x1)],
        [x1, zTrail(x1)],
        [x0, zTrail(x0)],
      ],
      platePts: [
        [x0 + 0.08, zLead(x0 + 0.08) - 0.12],
        [x1 - 0.1, zLead(x1 - 0.1) - 0.12],
        [x1 - 0.1, zTrail(x1 - 0.1) + 0.14],
        [x0 + 0.08, zTrail(x0 + 0.08) + 0.14],
      ],
      underPts: [
        [x0 + 0.05, zLead(x0 + 0.05) - 0.08],
        [x1 - 0.08, zLead(x1 - 0.08) - 0.08],
        [x1 - 0.08, zTrail(x1 - 0.08) + 0.1],
        [x0 + 0.05, zTrail(x0 + 0.05) + 0.1],
      ],
      depth: 0.24,
      y: 0.06,
      ledStart: [x0 + 0.02, zLead(x0 + 0.02) - 0.34],
      ledEnd: [x1 - 0.04, zLead(x1 - 0.04) - 0.34],
      seamX: x0 + 0.03,
      seamZ: (zLead(x0) + zTrail(x0)) * 0.5,
      seamLen: zLead(x0) - zTrail(x0) - 0.04,
      ventCoords: [
        [2.9, -2.02],
      ],
      hardpoint: [2.9, -1.44],
      primaryMat: wingHullMat,
      secondaryMat: wingCobaltMat,
    });

    // Compact mid-wing armored fins with stepped cheek panels, root saddle & gussets
    const midFinGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.68, 0],
          [0.42, 0],
          [-0.14, 0.72],
          [-0.62, 0.6],
        ],
        0.105,
        0.022,
        0.018,
        2,
      ),
    );
    const midCheekGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.5, 0.09],
          [0.18, 0.09],
          [-0.16, 0.54],
          [-0.46, 0.46],
        ],
        0.142,
        0.012,
        0.01,
        1,
      ),
    );
    const midSpineGeo = trackGeo(new THREE.BoxGeometry(0.125, 0.06, 0.44));
    const midGussetGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.18, 0.14));
    const finCradleGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.13, 1.3));
    const conduitGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 1.98, 10));
    conduitGeo.rotateX(Math.PI * 0.5);
    const vPylonGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.28, 1.85));
    const vPodGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 2.25, 12));
    vPodGeo.rotateX(Math.PI * 0.5);
    const vRingGeo = trackGeo(new THREE.TorusGeometry(0.27, 0.034, 8, 18));

    // Heavy sculpted dorsal spine superstructure carapace bridging the upper citadel forward
    const spineCarapacePts: ReadonlyArray<[number, number]> = [
      [0, 1.48],
      [0.42, 0.92],
      [0.48, -1.48],
      [0.32, -1.86],
      [-0.32, -1.86],
      [-0.48, -1.48],
      [-0.42, 0.92],
    ];
    const scGeo = trackGeo(makeWingSlabGeo(spineCarapacePts, 0.12, 0.026, 0.022, 2, 1));
    const spineCap = new THREE.Mesh(scGeo, wingArmorMat);
    spineCap.position.set(0, 0.51, 0);
    parent.add(spineCap);

    const spineInlayPts: ReadonlyArray<[number, number]> = [
      [0, 1.18],
      [0.24, 0.72],
      [0.28, -1.28],
      [-0.28, -1.28],
      [-0.24, 0.72],
    ];
    const siGeo = trackGeo(makeWingSlabGeo(spineInlayPts, 0.055, 0.014, 0.012, 1, 1));
    const spineInlay = new THREE.Mesh(siGeo, wingHullMat);
    spineInlay.position.set(0, 0.59, 0);
    parent.add(spineInlay);

    for (let lv = 0; lv < 3; lv++) {
      const sv = new THREE.Mesh(ventGeo, p.gunmetalMat);
      sv.position.set(0, 0.625, 0.58 - lv * 0.24);
      sv.scale.set(1.4, 1, 1.1);
      parent.add(sv);
    }

    // Ventral heavy keel armor cradle beneath the central hull
    const vCradlePts: ReadonlyArray<[number, number]> = [
      [0.28, 1.65],
      [0.54, 0.45],
      [0.56, -1.65],
      [0.26, -2.05],
      [-0.26, -2.05],
      [-0.56, -1.65],
      [-0.54, 0.45],
      [-0.28, 1.65],
    ];
    const vcGeo = trackGeo(makeWingSlabGeo(vCradlePts, 0.14, 0.026, 0.022, 2, 1));
    const vCradle = new THREE.Mesh(vcGeo, wingArmorMat);
    vCradle.position.set(0, -0.52, 0);
    parent.add(vCradle);

    for (const sx of [-1, 1] as const) {
      const finGroup = new THREE.Group();
      finGroup.position.set(sx * 1.94, 0.18, -1.32);
      finGroup.rotation.z = -sx * 0.13;
      const cradle = new THREE.Mesh(finCradleGeo, p.gunmetalMat);
      cradle.position.set(0, 0.02, -0.12);
      finGroup.add(cradle);
      finGroup.add(new THREE.Mesh(midFinGeo, wingArmorMat));
      finGroup.add(new THREE.Mesh(midCheekGeo, wingHullMat));
      const mSpine = new THREE.Mesh(midSpineGeo, wingCobaltMat);
      mSpine.position.set(0, 0.65, -0.37);
      mSpine.rotation.x = 0.24;
      finGroup.add(mSpine);
      for (const gz of [-0.46, 0.08]) {
        const gus = new THREE.Mesh(midGussetGeo, p.gunmetalMat);
        gus.position.set(-sx * 0.08, 0.1, gz);
        gus.rotation.z = sx * 0.42;
        finGroup.add(gus);
      }
      parent.add(finGroup);

      const cond = new THREE.Mesh(conduitGeo, p.glowMat);
      cond.position.set(sx * 1.94, 0.21, -1.24);
      parent.add(cond);

      // Structural ventral pylon connecting hull underside directly to the reactor nacelle (zero floating!)
      const vPylon = new THREE.Mesh(vPylonGeo, p.gunmetalMat);
      vPylon.position.set(sx * 1.04, -0.32, -1.25);
      parent.add(vPylon);

      const vPod = new THREE.Mesh(vPodGeo, wingArmorMat);
      vPod.position.set(sx * 1.04, -0.52, -1.25);
      parent.add(vPod);

      const vRing = new THREE.Mesh(vRingGeo, p.glowMat);
      vRing.position.set(sx * 1.04, -0.52, -0.1);
      parent.add(vRing);
    }
  };

  // Tier VI (Lv 26–30 · COSMIC OVERLORD): Compact, hull-harmonized multi-part wingtip stabilizers at x = ±3.16
  const buildTier6Fins = (parent: THREE.Group) => {
    // Sleek, low-profile swept fin body (height 0.72u, chord 1.02u — balanced against capital-ship hull!)
    const finGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.64, 0],
          [0.38, 0],
          [-0.14, 0.72],
          [-0.58, 0.58],
        ],
        0.11,
        0.022,
        0.02,
        2,
      ),
    );
    // Raised light-hull stepped armor cheek plate matching main ship plating
    const finCheekGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.48, 0.11],
          [0.14, 0.11],
          [-0.16, 0.54],
          [-0.44, 0.46],
        ],
        0.15,
        0.012,
        0.01,
        1,
      ),
    );
    // Subtle dark cobalt inset band echoing bridge cap & wing accent plates
    const finBandGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.54, 0.44],
          [-0.16, 0.56],
          [-0.14, 0.68],
          [-0.52, 0.56],
        ],
        0.132,
        0.008,
        0.008,
        1,
      ),
    );
    // Small stubby ventral counter-strake locking assembly visually through the wing thickness
    const ventralFinGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.52, -0.02],
          [0.24, -0.02],
          [-0.16, -0.22],
          [-0.48, -0.18],
        ],
        0.092,
        0.015,
        0.012,
        1,
      ),
    );
    // Contoured root saddle collar straddling the wing top & bottom seams
    const saddleUpperGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.12, 1.24));
    const saddleClampGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.96));
    const gussetGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.14));
    const finLedBezelGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.68, 0.056));
    const finTrimGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.62, 0.038));
    const ventLouverGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.036, 0.13));
    const tipPodGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.38, 10));
    tipPodGeo.rotateX(Math.PI * 0.5);
    const tipBeaconGeo = trackGeo(new THREE.SphereGeometry(0.03, 8, 6));

    for (const sx of [-1, 1] as const) {
      const anchor = new THREE.Group();
      anchor.position.set(sx * 3.16, 0.1, -1.78);
      anchor.rotation.z = -sx * 0.12;

      // 1. Structural saddle collar & clamping bracket embracing the wing slab seamlessly
      const clamp = new THREE.Mesh(saddleClampGeo, wingArmorMat);
      clamp.position.set(0, -0.06, -0.12);
      anchor.add(clamp);

      const saddle = new THREE.Mesh(saddleUpperGeo, p.gunmetalMat);
      saddle.position.set(0, 0.08, -0.12);
      anchor.add(saddle);

      // 2. Diagonal structural gusset struts tying fin root firmly onto both sides of the wing deck
      for (const gz of [-0.44, 0.06]) {
        const gIn = new THREE.Mesh(gussetGeo, p.gunmetalMat);
        gIn.position.set(-sx * 0.11, 0.15, gz);
        gIn.rotation.z = sx * 0.44;
        anchor.add(gIn);
        const gOut = new THREE.Mesh(gussetGeo, p.gunmetalMat);
        gOut.position.set(sx * 0.11, 0.15, gz);
        gOut.rotation.z = -sx * 0.44;
        anchor.add(gOut);
      }

      // 3. Harmonized multi-layer vertical stabilizer (slate armor + silver hull cheek + cobalt cap)
      const mainFin = new THREE.Mesh(finGeo, wingArmorMat);
      mainFin.position.y = 0.08;
      anchor.add(mainFin);

      const cheek = new THREE.Mesh(finCheekGeo, wingHullMat);
      cheek.position.y = 0.08;
      anchor.add(cheek);

      const band = new THREE.Mesh(finBandGeo, wingCobaltMat);
      band.position.y = 0.08;
      anchor.add(band);

      // 4. Ventral lower counter-strake tying silhouette cleanly underneath the wing
      const vFin = new THREE.Mesh(ventralFinGeo, wingArmorMat);
      vFin.position.y = -0.06;
      anchor.add(vFin);

      // 5. Recessed leading-edge bezel housing a subtle glowing energy accent line
      const bezel = new THREE.Mesh(finLedBezelGeo, p.gunmetalMat);
      bezel.position.set(0, 0.42, 0.12);
      bezel.rotation.x = -0.62;
      anchor.add(bezel);

      const trim = new THREE.Mesh(finTrimGeo, p.glowMat);
      trim.position.set(0, 0.43, 0.135);
      trim.rotation.x = -0.62;
      anchor.add(trim);

      // 6. Trailing-edge thermal cooling louvers
      for (let lv = 0; lv < 3; lv++) {
        const vent = new THREE.Mesh(ventLouverGeo, p.gunmetalMat);
        vent.position.set(0, 0.24 + lv * 0.11, -0.5 + lv * 0.02);
        anchor.add(vent);
      }

      // 7. Compact machined sensor pod capping the upper trailing edge
      const pod = new THREE.Mesh(tipPodGeo, p.gunmetalMat);
      pod.position.set(0, 0.74, -0.34);
      anchor.add(pod);

      const beacon = new THREE.Mesh(tipBeaconGeo, p.glowMat);
      beacon.position.set(0, 0.74, -0.14);
      anchor.add(beacon);

      parent.add(anchor);
    }

    // Twin armored dorsal reactor exhaust stacks seated symmetrically behind the bridge tower
    const stackGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.58));
    const stackCapGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.44));
    for (const sx of [-1, 1] as const) {
      const st = new THREE.Mesh(stackGeo, wingArmorMat);
      st.position.set(sx * 0.56, 0.84, -1.66);
      parent.add(st);
      const stCap = new THREE.Mesh(stackCapGeo, p.gunmetalMat);
      stCap.position.set(sx * 0.56, 0.98, -1.66);
      parent.add(stCap);
      const stGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.04, 0.34)), p.glowMat);
      stGlow.position.set(sx * 0.56, 1.01, -1.66);
      parent.add(stGlow);
    }
    // Armored command citadel brow shield capping the front bridge tier
    const browPts: ReadonlyArray<[number, number]> = [
      [0, 0.52],
      [0.34, 0.28],
      [0.36, -0.18],
      [-0.36, -0.18],
      [-0.34, 0.28],
    ];
    const brGeo = trackGeo(makeWingSlabGeo(browPts, 0.068, 0.016, 0.014, 2, 1));
    const brow = new THREE.Mesh(brGeo, wingHullMat);
    brow.position.set(0, 1.38, -1.04);
    parent.add(brow);
  };

  // Overlord MK.2+ (Lv 31–35): Compact armored wingtip outrigger citadel pods (max half-span 3.68u!)
  const buildOverlord1Wings = (parent: THREE.Group) => {
    const x0 = 3.16;
    const x1 = 3.68;
    addSymmetricalWingSegment(parent, {
      basePts: [
        [x0, zLead(x0) + 0.08],
        [x1, zLead(x1) + 0.04],
        [x1, zTrail(x1) - 0.12],
        [x0, zTrail(x0) - 0.08],
      ],
      platePts: [
        [x0 + 0.06, zLead(x0 + 0.06) - 0.08],
        [x1 - 0.08, zLead(x1 - 0.08) - 0.08],
        [x1 - 0.08, zTrail(x1 - 0.08) + 0.1],
        [x0 + 0.06, zTrail(x0 + 0.06) + 0.1],
      ],
      underPts: [
        [x0 + 0.04, zLead(x0 + 0.04) - 0.06],
        [x1 - 0.06, zLead(x1 - 0.06) - 0.06],
        [x1 - 0.06, zTrail(x1 - 0.06) + 0.06],
        [x0 + 0.04, zTrail(x0 + 0.04) + 0.06],
      ],
      depth: 0.3,
      y: 0.06,
      ledStart: [x0 + 0.02, zLead(x0 + 0.02) - 0.28],
      ledEnd: [x1 - 0.04, zLead(x1 - 0.04) - 0.28],
      seamX: x0 + 0.03,
      seamZ: (zLead(x0) + zTrail(x0)) * 0.5,
      seamLen: zLead(x0) - zTrail(x0) + 0.06,
      hardpoint: [3.42, -1.68],
      primaryMat: wingArmorMat,
      secondaryMat: wingHullMat,
    });

    // Armored dorsal flank rib housings on the main fortress hull (fortress silhouette detail instead of wider wings!)
    const flankRibGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.12, 1.95));
    const flankGlowGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.04, 1.72));
    for (const sx of [-1, 1] as const) {
      const fRib = new THREE.Mesh(flankRibGeo, wingArmorMat);
      fRib.position.set(sx * 0.88, 0.44, -0.45);
      parent.add(fRib);
      const fGlow = new THREE.Mesh(flankGlowGeo, p.glowMat);
      fGlow.position.set(sx * 0.88, 0.51, -0.45);
      parent.add(fGlow);

      // Contoured forward prow cheek armor mantlets framing the bow reactor sphere cleanly
      const mantletPts: ReadonlyArray<[number, number]> = [
        [0.42, 3.68],
        [0.64, 3.24],
        [0.66, 2.52],
        [0.44, 2.48],
      ];
      const mnGeo = trackGeo(makeWingSlabGeo(mantletPts, 0.12, 0.022, 0.018, 2, sx));
      const mantlet = new THREE.Mesh(mnGeo, wingHullMat);
      mantlet.position.y = 0.24;
      parent.add(mantlet);

      // Stepped aft citadel deck armor plates linking the rear hull spine back toward the manifold
      const aftDeckPts: ReadonlyArray<[number, number]> = [
        [0.52, -1.68],
        [0.88, -1.96],
        [0.82, -2.44],
        [0.44, -2.52],
      ];
      const adGeo = trackGeo(makeWingSlabGeo(aftDeckPts, 0.088, 0.02, 0.016, 1, sx));
      const ad = new THREE.Mesh(adGeo, wingArmorMat);
      ad.position.y = 0.42;
      parent.add(ad);
    }

    // Compact, hull-harmonized armored wingtip fence / endplate cap (no jarring crimson!)
    const tipBladeGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.48, -0.18],
          [0.3, -0.02],
          [-0.1, 0.42],
          [-0.46, 0.34],
        ],
        0.09,
        0.018,
        0.015,
        2,
      ),
    );
    const tipFaceGeo = trackGeo(
      makeVerticalFinGeo(
        [
          [-0.36, -0.06],
          [0.14, 0.02],
          [-0.12, 0.3],
          [-0.34, 0.24],
        ],
        0.126,
        0.01,
        0.008,
        1,
      ),
    );
    const tipClampGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.3, 0.94));
    const tipGlowGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.34, 0.04));

    for (const sx of [-1, 1] as const) {
      const tipGrp = new THREE.Group();
      tipGrp.position.set(sx * (x1 + 0.01), 0.06, (zLead(x1) + zTrail(x1)) * 0.5);
      tipGrp.rotation.z = -sx * 0.1;

      const tClamp = new THREE.Mesh(tipClampGeo, p.gunmetalMat);
      tClamp.position.set(-sx * 0.04, 0, -0.06);
      tipGrp.add(tClamp);

      tipGrp.add(new THREE.Mesh(tipBladeGeo, wingArmorMat));
      tipGrp.add(new THREE.Mesh(tipFaceGeo, wingHullMat));

      const tGlow = new THREE.Mesh(tipGlowGeo, p.glowMat);
      tGlow.position.set(0, 0.2, 0.1);
      tGlow.rotation.x = -0.68;
      tipGrp.add(tGlow);

      parent.add(tipGrp);
    }
  };

  return {
    buildTier2,
    buildTier3,
    buildTier4,
    buildTier5,
    buildTier6Fins,
    buildOverlord1Wings,
    materials,
    geometries,
    disposeTextures: () => textures.dispose(),
  };
}
