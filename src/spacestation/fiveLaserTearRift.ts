import * as THREE from 'three';

export type FiveBeamTearPhase = 'idle' | 'opening' | 'holding' | 'closing';

export interface FiveLaserTearRigHandle {
  group: THREE.Group;
  riftMesh: THREE.Mesh;
  riftMat: THREE.ShaderMaterial;
  setAccent: (hex: string | number) => void;
  /**
   * Updates the 5 laser beams (which start at center and sweep outward along the
   * 5 CORNERS/vertices of the regular pentagon portal) and the deep obsidian-violet
   * fine-hex-cell portal plane with soft fading outer hex tiles and no bright white rim.
   * @param origins World-space emitter muzzle positions (0..5 points; unused beams hide cleanly)
   * @param targetCenter World-space center of the rift plane
   * @param lookDir Fixed world-space normal the rift plane faces
   * @param open01 Rift openness in [0..1]
   * @param beamPower Beam intensity in [0..1] (pass 0 after opening finishes to turn beams off)
   * @param radius World-space max radius of the rift plane
   * @param elapsed Running simulation time in seconds
   * @param isVortex Optional swirl intensity boost (keeps polygon upright & fixed)
   * @param isClosing When true, keeps full pentagon size while hex cells repair inward AND outermost tiles fade away progressively
   */
  update: (
    origins: ReadonlyArray<THREE.Vector3>,
    targetCenter: THREE.Vector3,
    lookDir: THREE.Vector3,
    open01: number,
    beamPower: number,
    radius: number,
    elapsed: number,
    isVortex?: boolean,
    isClosing?: boolean,
  ) => void;
  hide: () => void;
  dispose: () => void;
}

const MAX_BEAMS = 5;
const PENT_SIDE_R = 0.76;
// Exact center-to-corner radius for the regular 5-sided pentagon with apothem PENT_SIDE_R
const PENT_VERTEX_R = PENT_SIDE_R / Math.cos(Math.PI / 5);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createFiveLaserTearMaterial(accentHex: string | number): THREE.ShaderMaterial {
  const accent = new THREE.Color(accentHex);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uAccent: { value: accent },
      uColorAlt: { value: new THREE.Color(0xa78bfa) },
      uVortex: { value: 0 },
      uBeamPower: { value: 0 },
      uClosing: { value: 0 },
      // Scales hex tiling proportionally with world planeSize so individual hex cells stay SMALL
      // regardless of whether it's the large travel portal or smaller combat vortex.
      uHexScale: { value: 16.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = (uv - 0.5) * 3.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform vec3 uAccent;
      uniform vec3 uColorAlt;
      uniform float uVortex;
      uniform float uBeamPower;
      uniform float uClosing;
      uniform float uHexScale;
      varying vec2 vLocal;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      mat2 rot2(float a) {
        float s = sin(a);
        float c = cos(a);
        return mat2(c, -s, s, c);
      }

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
      }

      vec4 hexCoords(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 id = uv - gv;
        return vec4(gv, id);
      }

      // Regular 5-sided polygon ratio with 5 EQUAL sides (0 at center, 1.0 on all 5 flat sides)
      float regularPentagonRatio(vec2 p) {
        float d = 0.0;
        vec2 n0 = vec2(0.0, 1.0);
        vec2 n1 = vec2(-0.9510565, 0.3090170);
        vec2 n2 = vec2(-0.5877853, -0.8090170);
        vec2 n3 = vec2(0.5877853, -0.8090170);
        vec2 n4 = vec2(0.9510565, 0.3090170);
        d = max(d, dot(p, n0) / 0.76);
        d = max(d, dot(p, n1) / 0.76);
        d = max(d, dot(p, n2) / 0.76);
        d = max(d, dot(p, n3) / 0.76);
        d = max(d, dot(p, n4) / 0.76);
        return d;
      }

      void main() {
        if (uOpen <= 0.004 && uBeamPower <= 0.004) discard;
        float rad = length(vLocal);
        float sqMax = max(abs(vLocal.x), abs(vLocal.y));
        float outerMask = 1.0 - smoothstep(1.38, 1.49, sqMax);
        if (outerMask <= 0.001) discard;

        float closing = clamp(uClosing, 0.0, 1.0);
        float widen = smoothstep(0.04, 1.0, uOpen);
        float widenSafe = max(widen, 0.0001);

        // Upright regular 5-sided macro opening (never spins with camera)
        vec2 pShape = vLocal;
        float openScale = closing > 0.5 ? 1.0 : mix(0.09, 1.0, pow(widenSafe, 0.85));

        // Rotate the hex lattice relative to the pentagon edges so hex cells do NOT line up
        // evenly along any of the 5 equal straight sides of the portal opening.
        float fineScale = max(12.0, uHexScale);
        mat2 hexRot = rot2(0.37);
        mat2 hexRotInv = rot2(-0.37);
        vec4 hc = hexCoords(hexRot * pShape * fineScale);
        vec2 cellCenter = hexRotInv * (hc.zw / fineScale);

        float cellEdge = 0.5 - hexDist(hc.xy);
        // Sharp, crisp hex border outline (thin, razor-clear line, zero blurry band)
        float cellLine = 1.0 - smoothstep(0.015, 0.068, cellEdge);
        float cellSeed = hash21(hc.zw);
        float cellPentR = regularPentagonRatio(cellCenter);
        float cellScaledR = cellPentR / max(openScale, 0.05);

        // Organic per-cell offset so hex tiles along every equal side stagger unevenly
        float cellEdgeBias = (cellSeed - 0.5) * 0.14;
        float cellHoleDist = cellScaledR + cellEdgeBias;

        // Luminous turbulent swirling interior matching default Hexagonal Rift portal (NO hex grid inside!)
        float ang = atan(vLocal.y, vLocal.x);
        float spinSpeed = mix(0.95, 1.55, uVortex);
        float swirlAng = ang + (2.5 + 0.8 * uVortex) / (rad + 0.36) - uTime * spinSpeed;
        vec2 swirlUv = vec2(cos(swirlAng), sin(swirlAng)) * rad * 3.8;
        float vortex = fbm2(swirlUv + vec2(uTime * 0.40, -uTime * 0.32));
        float vortex2 = fbm2(swirlUv * 2.15 - uTime * 0.65 + vortex * 1.4);
        float vortex3 = fbm2(rot2(uTime * 0.35) * swirlUv * 3.6 + vortex2 * 1.1);

        float wave = 0.5 + 0.5 * sin(rad * 24.0 - uTime * 5.6 + vortex * 3.0);
        float waveBand = pow(wave, 4.5) * (0.35 + 0.65 * widen);
        float centerGlow = exp(-rad * rad * 6.5) * (0.48 + 0.52 * widen);
        float filament = smoothstep(0.46, 0.82, vortex2 * 0.65 + vortex3 * 0.45);

        vec3 voidBase = vec3(0.015, 0.020, 0.072);
        vec3 nebCol = mix(uColorAlt * 0.52, uAccent * 0.82, vortex2);
        vec3 voidCol = mix(voidBase, nebCol, clamp(vortex * 0.60 + rad * 0.38, 0.0, 0.92));
        voidCol += mix(uAccent, uColorAlt, vortex3) * filament * 0.62;
        voidCol += uAccent * waveBand * 0.55;
        voidCol += mix(uAccent, vec3(0.90, 0.96, 1.0), 0.58) * centerGlow * 0.98;

        // STRICT NON-OVERLAPPING PARTITION:
        // Each whole hex cell is EITHER missing (pure turbulent void) OR intact (outer hex plane).
        // Zero rim halo band, zero turbulence spilling onto outer hex tiles!
        float earlyAppear = smoothstep(0.01, 0.12, uOpen);
        float isVoidCell = 1.0 - smoothstep(0.992, 1.008, cellHoleDist);
        float isPlaneCell = 1.0 - isVoidCell;

        float distOutside = max(0.0, cellHoleDist - 1.0);
        float pixelOutside = max(0.0, regularPentagonRatio(pShape) / max(openScale, 0.05) - 0.94);

        // Outer hex plane fades gradually outward into space, starting visible right from frame 1 of opening
        float outerPlaneFade = (1.0 - smoothstep(1.06, 1.48, cellScaledR)) * earlyAppear;
        // Crisp bright glow ONLY on the hex cell borders touching the turbulent void,
        // fading smoothly OUTWARD into the trailing outer hex cells behind them (NEVER inward!)
        float seamOutwardGlow = exp(-distOutside * 5.2) * (0.55 + 0.45 * exp(-pixelOutside * 4.2));
        float planeEdgeFlicker = 0.82 + 0.18 * hash21(hc.zw + floor(uTime * (1.8 + cellSeed * 2.4)) * 0.17);

        vec3 hexEdgeTint = mix(uAccent, uColorAlt, 0.32 + 0.36 * cellSeed);
        vec3 crispEdgeCol = mix(hexEdgeTint, vec3(0.98, 0.99, 1.0), 0.48 * seamOutwardGlow + 0.16);
        vec3 intactFillCol = mix(vec3(0.018, 0.015, 0.058), hexEdgeTint * 0.14, cellSeed * 0.55);

        // Keep cell faces subtle dark space-glass so ONLY the sharp hex borders shine brightly at the boundary
        vec3 planeCol = intactFillCol + crispEdgeCol * cellLine * (0.28 + 2.55 * seamOutwardGlow) * planeEdgeFlicker;
        float planeAlpha = isPlaneCell * outerPlaneFade * clamp(0.11 + cellLine * (0.26 + 0.82 * seamOutwardGlow), 0.0, 0.98);

        vec3 col = voidCol * isVoidCell + planeCol * isPlaneCell;
        float alpha = isVoidCell * mix(0.78, 0.96, widen) + planeAlpha;

        // CLOSING REPAIR ANIMATION (10 seconds slow inward hex-cell sealing):
        // Missing cells repair INWARD from the 5 outer sides toward the center with crisp bright borders
        // strictly along the inward boundary, fading outward as the outermost repaired cells dissolve away.
        if (closing > 0.5) {
          float repair01 = clamp(1.0 - uOpen, 0.0, 1.0);
          float repairFront = mix(1.06, -0.22, repair01);
          float cellDist = cellPentR + cellEdgeBias;

          float isStillVoid = 1.0 - smoothstep(repairFront - 0.008, repairFront + 0.008, cellDist);
          float isRepaired = 1.0 - isStillVoid;
          float distBehindFront = max(0.0, cellDist - repairFront);

          float repairEdgeGlow = exp(-distBehindFront * 5.8);
          float cellDissolve = 1.0 - smoothstep(0.04, 0.38, distBehindFront);
          float outerRemnantFade = 1.0 - smoothstep(0.0, 0.42, repair01);

          // Repaired cells inside the original opening dissolve behind the inward front
          float insideOrigHole = 1.0 - smoothstep(0.992, 1.008, cellPentR + cellEdgeBias);
          float repairedAlpha = isRepaired * insideOrigHole * cellDissolve
            * clamp(0.18 + cellLine * (0.34 + 0.78 * repairEdgeGlow), 0.0, 0.98);
          vec3 repairedCol = intactFillCol
            + mix(hexEdgeTint, vec3(0.98, 0.99, 1.0), 0.52 * repairEdgeGlow + 0.14)
              * cellLine * (0.35 + 2.50 * repairEdgeGlow);

          // Original outer hex plane cells fade away smoothly as the hole seals shut
          float outerFadeCombined = outerRemnantFade * outerPlaneFade;
          vec3 outerCloseCol = planeCol;
          float outerCloseAlpha = isPlaneCell * outerFadeCombined
            * clamp(0.10 + cellLine * (0.24 + 0.65 * seamOutwardGlow), 0.0, 0.96);

          col = voidCol * isStillVoid * insideOrigHole
            + repairedCol * isRepaired * insideOrigHole
            + outerCloseCol * isPlaneCell;
          alpha = isStillVoid * insideOrigHole * 0.96
            + repairedAlpha
            + outerCloseAlpha;
        }

        // Brief center ignition spark only at the very start of opening
        float sparkFlash = (1.0 - closing) * exp(-rad * rad * 36.0) * uBeamPower * (1.0 - smoothstep(0.08, 0.26, uOpen));
        col += mix(vec3(1.0), uAccent, 0.32) * sparkFlash * 1.75;
        alpha = clamp((alpha + sparkFlash * 0.88) * outerMask, 0.0, 0.99);

        if (alpha <= 0.006) discard;
        gl_FragColor = vec4(min(col, vec3(2.8)), alpha);
      }
    `,
  });
}

function createConvergingBeamMaterial(accentHex: string | number, isCore: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uOpacity: { value: 0 },
      uIsCore: { value: isCore ? 1.0 : 0.0 },
      uFlowScale: { value: 28.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uIsCore;
      uniform float uFlowScale;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.004) discard;
        float flow = 0.58 + 0.42 * sin(vUv.y * uFlowScale - uTime * 22.0);
        float flow2 = 0.5 + 0.5 * sin(vUv.y * (uFlowScale * 0.42) - uTime * 11.0);
        float tipBoost = 0.78 + 0.45 * smoothstep(0.55, 1.0, vUv.y);
        float endFade = smoothstep(0.0, 0.03, vUv.y) * (0.9 + 0.1 * smoothstep(1.0, 0.94, vUv.y));
        vec3 col = uIsCore > 0.5
          ? mix(uColor, vec3(1.0), 0.72) * (1.45 + flow * 0.45) * tipBoost
          : mix(uColor, vec3(0.58, 0.25, 0.98), 0.35) * (0.9 + flow * 0.45 + flow2 * 0.25) * tipBoost;
        float alpha = uOpacity * endFade * (uIsCore > 0.5 ? 0.96 : 0.52);
        gl_FragColor = vec4(min(col, vec3(2.8)), alpha);
      }
    `,
  });
}

export function createFiveLaserTearRig(
  parentScene: THREE.Object3D,
  accentHex: string | number,
): FiveLaserTearRigHandle {
  const group = new THREE.Group();
  group.visible = false;
  parentScene.add(group);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Enlarged quad (3.0 x 3.0) matching vLocal UV range so outward-fading hex tiles have full room
  const riftGeo = new THREE.PlaneGeometry(3.0, 3.0);
  const riftMat = createFiveLaserTearMaterial(accentHex);
  const riftMesh = new THREE.Mesh(riftGeo, riftMat);
  riftMesh.frustumCulled = false;
  riftMesh.renderOrder = 18;
  group.add(riftMesh);
  geos.push(riftGeo);
  mats.push(riftMat);

  const beamGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 8, 1, true);
  beamGeo.translate(0, 0.5, 0);
  const flareGeo = new THREE.SphereGeometry(1.0, 10, 8);
  geos.push(beamGeo, flareGeo);

  const coreBeamMat = createConvergingBeamMaterial(accentHex, true);
  const sheathBeamMat = createConvergingBeamMaterial(accentHex, false);
  const flareMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tipFlareMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex).lerp(new THREE.Color(0xffffff), 0.45),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const centerGlowMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mats.push(coreBeamMat, sheathBeamMat, flareMat, tipFlareMat, centerGlowMat);

  const coreBeams: THREE.Mesh[] = [];
  const sheathBeams: THREE.Mesh[] = [];
  const muzzleFlares: THREE.Mesh[] = [];
  const tipFlares: THREE.Mesh[] = [];
  for (let i = 0; i < MAX_BEAMS; i++) {
    const cb = new THREE.Mesh(beamGeo, coreBeamMat);
    const sb = new THREE.Mesh(beamGeo, sheathBeamMat);
    const fl = new THREE.Mesh(flareGeo, flareMat);
    const tf = new THREE.Mesh(flareGeo, tipFlareMat);
    cb.frustumCulled = false;
    sb.frustumCulled = false;
    fl.frustumCulled = false;
    tf.frustumCulled = false;
    cb.renderOrder = 19;
    sb.renderOrder = 17;
    fl.renderOrder = 20;
    tf.renderOrder = 21;
    cb.visible = false;
    sb.visible = false;
    fl.visible = false;
    tf.visible = false;
    group.add(cb, sb, fl, tf);
    coreBeams.push(cb);
    sheathBeams.push(sb);
    muzzleFlares.push(fl);
    tipFlares.push(tf);
  }

  const centerSpark = new THREE.Mesh(flareGeo, centerGlowMat);
  centerSpark.frustumCulled = false;
  centerSpark.renderOrder = 20;
  centerSpark.visible = false;
  group.add(centerSpark);

  const _dir = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _upZ = new THREE.Vector3(0, 0, 1);
  const _quat = new THREE.Quaternion();
  const _lookTarget = new THREE.Vector3();
  const _planeRight = new THREE.Vector3();
  const _planeUp = new THREE.Vector3();
  const _beamTarget = new THREE.Vector3();

  const placeBeam = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, rad: number): number => {
    _dir.copy(to).sub(from);
    const len = _dir.length();
    if (len < 0.05) {
      mesh.visible = false;
      return 0;
    }
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_upY, _dir);
    mesh.position.copy(from);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(rad, len, rad);
    mesh.visible = true;
    return len;
  };

  const setAccent = (hex: string | number) => {
    const c = new THREE.Color(hex);
    (riftMat.uniforms.uAccent.value as THREE.Color).copy(c);
    (coreBeamMat.uniforms.uColor.value as THREE.Color).copy(c);
    (sheathBeamMat.uniforms.uColor.value as THREE.Color).copy(c);
    flareMat.color.copy(c);
    tipFlareMat.color.copy(c).lerp(new THREE.Color(0xffffff), 0.45);
  };

  const hide = () => {
    group.visible = false;
    riftMesh.visible = false;
    centerSpark.visible = false;
    for (let i = 0; i < MAX_BEAMS; i++) {
      coreBeams[i].visible = false;
      sheathBeams[i].visible = false;
      muzzleFlares[i].visible = false;
      tipFlares[i].visible = false;
    }
  };

  const update = (
    origins: ReadonlyArray<THREE.Vector3>,
    targetCenter: THREE.Vector3,
    lookDir: THREE.Vector3,
    open01: number,
    beamPower: number,
    radius: number,
    elapsed: number,
    isVortex = false,
    isClosing = false,
  ) => {
    const o = Math.max(0, Math.min(1, open01));
    const bp = Math.max(0, Math.min(1, beamPower));
    if (o <= 0.004 && bp <= 0.004) {
      hide();
      return;
    }
    group.visible = true;

    riftMesh.visible = true;
    riftMesh.position.copy(targetCenter);
    _lookTarget.copy(targetCenter).add(lookDir);
    const upRef = Math.abs(lookDir.y) > 0.96 ? _upZ : _upY;
    riftMesh.up.copy(upRef);
    riftMesh.lookAt(_lookTarget);

    _planeRight.crossVectors(upRef, lookDir).normalize();
    _planeUp.crossVectors(lookDir, _planeRight).normalize();

    const planeScale = isClosing
      ? Math.max(0.35, radius)
      : Math.max(0.35, radius * (0.34 + 0.66 * Math.pow(o, 0.72)));
    riftMesh.scale.setScalar(planeScale);
    riftMat.uniforms.uHexScale.value = Math.max(12.0, planeScale * 0.48);

    riftMat.uniforms.uTime.value = elapsed;
    riftMat.uniforms.uOpen.value = o;
    riftMat.uniforms.uBeamPower.value = bp;
    riftMat.uniforms.uVortex.value = isVortex ? 1.0 : 0.0;
    riftMat.uniforms.uClosing.value = isClosing ? 1.0 : 0.0;

    coreBeamMat.uniforms.uTime.value = elapsed;
    coreBeamMat.uniforms.uOpacity.value = bp;
    sheathBeamMat.uniforms.uTime.value = elapsed;
    sheathBeamMat.uniforms.uOpacity.value = bp;
    flareMat.opacity = bp * 0.9;
    tipFlareMat.opacity = bp * 0.95;

    const count = Math.min(MAX_BEAMS, origins.length);
    const widen = smoothstep(0.06, 1.0, o);
    const openScale = isClosing ? 1.0 : 0.09 + 0.91 * Math.pow(Math.max(widen, 0.0001), 0.85);
    let avgLen = 28;
    let activeCount = 0;

    // Project each emitter onto the rift plane and assign 1-to-1 to the upright pentagon
    // vertices minimizing total squared angular distance -> mathematically guarantees ZERO beam crossing!
    const assignedVertexAngs: number[] = new Array(count).fill(0);
    if (count > 0 && bp > 0.02) {
      const cornerAngs: number[] = [];
      for (let k = 0; k < count; k++) {
        cornerAngs.push((k / count) * Math.PI * 2 + Math.PI * 0.5 + Math.PI / 5);
      }
      const srcAngs: number[] = [];
      for (let i = 0; i < count; i++) {
        _dir.copy(origins[i]).sub(targetCenter);
        const px = _dir.dot(_planeRight);
        const py = _dir.dot(_planeUp);
        srcAngs.push(Math.atan2(py, px));
      }
      const angDiffSq = (a: number, b: number): number => {
        let d = a - b;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return d * d;
      };
      const bestPerm: number[] = Array.from({ length: count }, (_, idx) => idx);
      const curPerm: number[] = new Array(count).fill(0);
      const used: boolean[] = new Array(count).fill(false);
      let bestCost = Infinity;
      const searchPerm = (depth: number, costSoFar: number) => {
        if (costSoFar >= bestCost) return;
        if (depth === count) {
          bestCost = costSoFar;
          for (let j = 0; j < count; j++) bestPerm[j] = curPerm[j];
          return;
        }
        for (let k = 0; k < count; k++) {
          if (used[k]) continue;
          used[k] = true;
          curPerm[depth] = k;
          searchPerm(depth + 1, costSoFar + angDiffSq(srcAngs[depth], cornerAngs[k]));
          used[k] = false;
        }
      };
      searchPerm(0, 0);
      for (let i = 0; i < count; i++) {
        assignedVertexAngs[i] = cornerAngs[bestPerm[i]];
      }
    }

    for (let i = 0; i < MAX_BEAMS; i++) {
      if (bp > 0.02 && i < count) {
        const from = origins[i];
        // Shoot straight to the matched non-crossing corner (right emitter -> right corner, left -> left)
        const vertexAng = assignedVertexAngs[i];
        const sweepWorldR = planeScale * openScale * PENT_VERTEX_R * smoothstep(0.05, 0.16, o);
        _beamTarget
          .copy(targetCenter)
          .addScaledVector(_planeRight, Math.cos(vertexAng) * sweepWorldR)
          .addScaledVector(_planeUp, Math.sin(vertexAng) * sweepWorldR);

        const dist = from.distanceTo(_beamTarget);
        avgLen += dist;
        activeCount++;

        // Sleek razor-crisp opening beams so combat & portals stay clearly visible
        const beamScale = Math.max(0.035, Math.min(0.42, radius * 0.005 + dist * 0.00055));
        const pulse = 0.88 + 0.12 * Math.sin(elapsed * 18.0 + i * 1.25);

        placeBeam(coreBeams[i], from, _beamTarget, beamScale * 0.52 * bp * pulse);
        placeBeam(sheathBeams[i], from, _beamTarget, beamScale * 1.15 * bp * pulse);

        muzzleFlares[i].position.copy(from);
        muzzleFlares[i].scale.setScalar(
          Math.max(0.06, Math.min(0.65, radius * 0.007)) * (1.25 + 0.35 * pulse) * bp,
        );
        muzzleFlares[i].visible = true;

        tipFlares[i].position.copy(_beamTarget);
        tipFlares[i].scale.setScalar(
          Math.max(0.08, Math.min(0.85, radius * 0.011 + dist * 0.0003)) * (0.8 + 0.25 * pulse) * bp,
        );
        tipFlares[i].visible = true;
      } else {
        coreBeams[i].visible = false;
        sheathBeams[i].visible = false;
        muzzleFlares[i].visible = false;
        tipFlares[i].visible = false;
      }
    }

    if (activeCount > 0) {
      const meanLen = avgLen / activeCount;
      const flowScale = Math.max(18.0, Math.min(180.0, meanLen * 0.55));
      coreBeamMat.uniforms.uFlowScale.value = flowScale;
      sheathBeamMat.uniforms.uFlowScale.value = flowScale;
    }

    const sparkVis = !isClosing && bp > 0.04 && o < 0.28;
    centerSpark.visible = sparkVis;
    if (sparkVis) {
      const sFade = (1.0 - Math.max(0, (o - 0.06) / 0.22)) * bp;
      centerGlowMat.opacity = Math.max(0, Math.min(0.95, sFade));
      centerSpark.position.copy(targetCenter);
      centerSpark.scale.setScalar(Math.min(1.6, radius * (0.025 + 0.02 * Math.sin(elapsed * 16.0) * 0.5)));
    }
  };

  const dispose = () => {
    parentScene.remove(group);
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  };

  return { group, riftMesh, riftMat, setAccent, update, hide, dispose };
}
