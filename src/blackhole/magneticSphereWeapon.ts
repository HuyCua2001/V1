import * as THREE from 'three';
import type { MagneticCannonPhase } from '../spacestation/stationTypes';

export interface MagneticSphereBlastCallbacks {
  onDetonate: (center: THREE.Vector3, radius: number, damage: number) => void;
  onEmitBurst?: (
    point: THREE.Vector3,
    r: number,
    g: number,
    b: number,
    count: number,
    speedScale: number,
    baseSize?: number,
  ) => void;
  onShockwave?: (
    point: THREE.Vector3,
    colorHex: number,
    maxScale: number,
    duration?: number,
  ) => void;
}

export interface MagneticSphereCannonHandle {
  phase: () => MagneticCannonPhase;
  cooldownRemaining: () => number;
  cooldownMax: () => number;
  isBusy: () => boolean;
  trigger: (
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    targetPos: THREE.Vector3,
    scale: number,
    blastRadius: number,
    damage: number,
    focalForwardDist?: number,
  ) => boolean;
  update: (
    dt: number,
    elapsed: number,
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    callbacks: MagneticSphereBlastCallbacks,
    liveTargetPos?: THREE.Vector3 | null,
    externalEmitters?: readonly THREE.Vector3[] | null,
    focalForwardDist?: number,
  ) => void;
  cancel: () => void;
  dispose: () => void;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _leftEmit = new THREE.Vector3();
const _rightEmit = new THREE.Vector3();
const _thirdEmit = new THREE.Vector3();
const _focal = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _perpU = new THREE.Vector3();
const _perpV = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const CHARGE_DUR = 1.55;
const FIRE_DUR = 0.62;
const DETONATE_DUR = 0.35;

// Pre-allocated charge energy particle & lightning arc counts
const CHARGE_PARTICLE_COUNT = 128;
const ARC_SEGMENTS_PER_BOLT = 8;
const ARC_BOLT_COUNT = 8; // 2 emitter-to-core + 6 orbital containment arcs
const ARC_TOTAL_VERTS = ARC_BOLT_COUNT * ARC_SEGMENTS_PER_BOLT * 2;

function createPlasmaSphereMat(
  coreHex: number,
  midHex: number,
  rimHex: number,
  isOuterVeil = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAlpha: { value: 1.0 },
      uCharge: { value: 0.0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uMidColor: { value: new THREE.Color(midHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uIsOuterVeil: { value: isOuterVeil ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uCharge;
      uniform float uIsOuterVeil;
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vec3 nPos = normalize(position);
        vObjPos = nPos;
        float flutter =
          sin(nPos.x * 7.0 + uTime * 8.5) *
          cos(nPos.y * 6.5 - uTime * 7.2) *
          sin(nPos.z * 7.5 + uTime * 6.4);
        float amp = mix(0.025, 0.075, uIsOuterVeil) * (0.4 + 0.6 * uCharge);
        vec3 displaced = position * (1.0 + flutter * amp);
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uAlpha;
      uniform float uCharge;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uRimColor;
      uniform float uIsOuterVeil;
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(
            mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
            mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
            f.y
          ),
          mix(
            mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
            mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.08 + vec3(3.7, -2.9, 5.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 p = vObjPos * (uIsOuterVeil > 0.5 ? 3.2 : 4.2);
        float speed = 1.6 + uCharge * 2.8;
        float warp = fbm3(p + vec3(uTime * speed, -uTime * speed * 0.65, uTime * speed * 0.8));
        float swirl = fbm3(p * 1.45 - vec3(uTime * speed * 1.25, uTime * speed * 0.85, -uTime * speed * 0.6) + warp * 1.65);

        // Crisp crackling electric filaments inside the magnetic sphere
        float ridge = 1.0 - abs(swirl * 2.0 - 1.0);
        float arcs = pow(clamp(ridge, 0.0, 1.0), 4.2);

        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);

        if (uIsOuterVeil > 0.5) {
          // Outer magnetic field halo: soft glowing ionization shell that dissolves cleanly into black space
          float edgeFade = smoothstep(0.0, 0.36, ndotv);
          float shell = exp(-pow((ndotv - 0.34) / 0.24, 2.0)) * (0.35 + swirl * 0.85);
          vec3 col = mix(uRimColor, uMidColor, smoothstep(0.28, 0.78, swirl));
          col = mix(col, uCoreColor, arcs * (0.45 + 0.55 * uCharge));
          float a = clamp((shell * 0.76 + arcs * 0.42 * ndotv) * edgeFade * uAlpha, 0.0, 0.78);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col * uIntensity, a);
        } else {
          // Dense multi-layered plasma core with intense chromatic lightning veins
          float coreGlow = pow(ndotv, 1.35);
          float edgeFade = smoothstep(0.0, 0.26, ndotv);
          vec3 col = mix(uRimColor, uMidColor, smoothstep(0.18, 0.72, swirl * 0.76 + ndotv * 0.36));
          col = mix(col, uCoreColor, smoothstep(0.55, 0.94, swirl * 0.58 + coreGlow * 0.62));
          col += mix(uMidColor, uCoreColor, 0.72) * arcs * (0.75 + 0.95 * uCharge);
          col = col / (1.0 + col * 0.22);
          float a = clamp((coreGlow * 0.74 + swirl * 0.36 + arcs * 0.38) * edgeFade * uAlpha, 0.0, 0.98);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col * uIntensity, a);
        }
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
}

function createBeamMat(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 1.0 },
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
      varying vec2 vUv;
      void main() {
        float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float core = pow(max(radial, 0.0), 3.4);
        float halo = pow(max(radial, 0.0), 1.55);
        float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float pulse = 0.78 + 0.22 * sin(vUv.y * 64.0 - uTime * 72.0);
        float helixA = 0.5 + 0.5 * sin(vUv.y * 28.0 + vUv.x * 12.56637 - uTime * 42.0);
        float helixB = 0.5 + 0.5 * sin(vUv.y * 19.0 - vUv.x * 12.56637 - uTime * 31.0);
        float surge = pow(max(helixA, helixB), 3.0);
        vec3 col = mix(uColor * (0.85 + 0.55 * surge), vec3(0.95, 0.99, 1.0), clamp(core * 0.9 + surge * 0.28, 0.0, 1.0)) * pulse * 1.6;
        float a = clamp((core * 0.96 + halo * 0.42 + surge * halo * 0.35) * endFade * uOpacity, 0.0, 0.98);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createContainmentRingMat(colorHex: number, freq: number, speed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.85 },
      uFreq: { value: freq },
      uSpeed: { value: speed },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uFreq;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float ang = vUv.x * 6.2831853;
        float waveA = 0.5 + 0.5 * sin(ang * uFreq - uTime * uSpeed);
        float waveB = 0.5 + 0.5 * cos(ang * (uFreq * 0.5 + 1.0) + uTime * uSpeed * 0.72);
        float node = pow(waveA, 4.0);
        float baseBand = 0.25 + 0.75 * smoothstep(0.18, 0.92, waveB);
        float core = pow(clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0), 0.75);
        vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), node * 0.78);
        float alpha = clamp((baseBand * 0.52 + node * 0.72) * core * uOpacity, 0.0, 0.96);
        gl_FragColor = vec4(col * (1.15 + node * 0.8), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.18, 'rgba(186,230,253,0.9)');
    grad.addColorStop(0.45, 'rgba(139,92,246,0.38)');
    grad.addColorStop(0.75, 'rgba(56,189,248,0.08)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMagneticSphereCannon(
  parentScene: THREE.Scene,
  cooldownDuration = 8.0,
): MagneticSphereCannonHandle {
  const root = new THREE.Group();
  root.visible = false;
  parentScene.add(root);

  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  const sphereGeo = new THREE.SphereGeometry(1, 36, 26);
  const ringGeo = new THREE.TorusGeometry(1, 0.036, 12, 72);
  const glowTex = createRadialGlowTexture();

  // Up to 3 converging emitter energy beams (2 default wing emitters, or 3 Space Station portal spheres)
  const sideBeamMatL = createBeamMat(0x38bdf8);
  const sideBeamMatR = createBeamMat(0x38bdf8);
  const sideBeamMatC = createBeamMat(0x8b5cf6);
  const sideBeamL = new THREE.Mesh(unitCylGeo, sideBeamMatL);
  const sideBeamR = new THREE.Mesh(unitCylGeo, sideBeamMatR);
  const sideBeamC = new THREE.Mesh(unitCylGeo, sideBeamMatC);
  root.add(sideBeamL, sideBeamR, sideBeamC);

  // Feathered glowing emitter muzzle nodes (3rd used when charging from 3 Space Station portal spheres)
  const muzzleSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleL = new THREE.Sprite(muzzleSpriteMat);
  const muzzleR = new THREE.Sprite(muzzleSpriteMat);
  const muzzleC = new THREE.Sprite(muzzleSpriteMat);
  root.add(muzzleL, muzzleR, muzzleC);

  // Soft additive core corona billboard behind the magnetic sphere
  const coreCoronaMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreCorona = new THREE.Sprite(coreCoronaMat);
  root.add(coreCorona);

  // Central dense plasma orb + outer magnetic veil halo + 3 animated energy containment rings
  const chargeOrbMat = createPlasmaSphereMat(0xf5feff, 0x38bdf8, 0x6d28d9, false);
  const chargeOrb = new THREE.Mesh(sphereGeo, chargeOrbMat);
  root.add(chargeOrb);

  const orbHaloMat = createPlasmaSphereMat(0xe0f2fe, 0x67e8f9, 0x7c3aed, true);
  const orbHalo = new THREE.Mesh(sphereGeo, orbHaloMat);
  root.add(orbHalo);

  const orbRingMatA = createContainmentRingMat(0x38bdf8, 4.0, 9.0);
  const orbRingMatB = createContainmentRingMat(0xc084fc, 6.0, 11.5);
  const orbRingMatC = createContainmentRingMat(0xe0f2fe, 3.0, 7.5);
  const orbRingA = new THREE.Mesh(ringGeo, orbRingMatA);
  const orbRingB = new THREE.Mesh(ringGeo, orbRingMatB);
  const orbRingC = new THREE.Mesh(ringGeo, orbRingMatC);
  root.add(orbRingA, orbRingB, orbRingC);

  // Animated inward-spiraling energy charge particles (pulled into focal point)
  const particlePositions = new Float32Array(CHARGE_PARTICLE_COUNT * 3);
  const particleColors = new Float32Array(CHARGE_PARTICLE_COUNT * 3);
  const particlePhases = new Float32Array(CHARGE_PARTICLE_COUNT);
  const particleRadii = new Float32Array(CHARGE_PARTICLE_COUNT);
  const particleAngles = new Float32Array(CHARGE_PARTICLE_COUNT);
  const particleTilts = new Float32Array(CHARGE_PARTICLE_COUNT);
  const particleSpeeds = new Float32Array(CHARGE_PARTICLE_COUNT);
  const colCyan = new THREE.Color(0x67e8f9);
  const colViolet = new THREE.Color(0xc084fc);
  const colWhite = new THREE.Color(0xf0f9ff);
  const tempPCol = new THREE.Color();

  for (let i = 0; i < CHARGE_PARTICLE_COUNT; i++) {
    particlePhases[i] = Math.random();
    particleRadii[i] = 1.6 + Math.random() * 3.1;
    particleAngles[i] = Math.random() * Math.PI * 2;
    particleTilts[i] = (Math.random() - 0.5) * Math.PI;
    particleSpeeds[i] = 0.72 + Math.random() * 0.95;

    const pick = Math.random();
    if (pick < 0.45) tempPCol.copy(colCyan);
    else if (pick < 0.82) tempPCol.copy(colViolet);
    else tempPCol.copy(colWhite);
    particleColors[i * 3] = tempPCol.r;
    particleColors[i * 3 + 1] = tempPCol.g;
    particleColors[i * 3 + 2] = tempPCol.b;
  }

  const chargeParticlesGeo = new THREE.BufferGeometry();
  const particlePosAttr = new THREE.BufferAttribute(particlePositions, 3);
  particlePosAttr.setUsage(THREE.DynamicDrawUsage);
  chargeParticlesGeo.setAttribute('position', particlePosAttr);
  chargeParticlesGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

  const chargeParticlesMat = new THREE.PointsMaterial({
    size: 0.42,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const chargeParticles = new THREE.Points(chargeParticlesGeo, chargeParticlesMat);
  chargeParticles.frustumCulled = false;
  chargeParticles.renderOrder = 10;
  root.add(chargeParticles);

  // Animated crackling plasma lightning arcs (emitters -> sphere & orbital containment arcs)
  const arcPositions = new Float32Array(ARC_TOTAL_VERTS * 3);
  const arcGeo = new THREE.BufferGeometry();
  const arcPosAttr = new THREE.BufferAttribute(arcPositions, 3);
  arcPosAttr.setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcPosAttr);
  const arcMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcLines = new THREE.LineSegments(arcGeo, arcMat);
  arcLines.frustumCulled = false;
  arcLines.renderOrder = 11;
  root.add(arcLines);

  // Piercing dual-layer straight-line annihilation beam (core filament + violet-indigo ionized sheath)
  const mainBeamCoreMat = createBeamMat(0xe0f2fe);
  const mainBeamSheathMat = createBeamMat(0x8b5cf6);
  const mainBeamCore = new THREE.Mesh(unitCylGeo, mainBeamCoreMat);
  const mainBeamSheath = new THREE.Mesh(unitCylGeo, mainBeamSheathMat);
  root.add(mainBeamCore, mainBeamSheath);

  let state: MagneticCannonPhase = 'idle';
  let timer = 0;
  let cooldown = 0;
  let shotScale = 1.0;
  let shotBlastRadius = 26.0;
  let shotDamage = 1800;
  let shotFocalFwdOverride = 0;
  let detonatedOnce = false;
  const lockedTarget = new THREE.Vector3();

  const placeCylinderBetween = (
    mesh: THREE.Mesh,
    start: THREE.Vector3,
    end: THREE.Vector3,
    radius: number,
  ) => {
    _beamDir.copy(end).sub(start);
    const len = _beamDir.length();
    if (len < 0.01) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(start).addScaledVector(_beamDir, 0.5);
    _beamDir.divideScalar(len);
    _quat.setFromUnitVectors(_upY, _beamDir);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(radius, len, radius);
  };

  const writeBoltToBuffer = (
    boltIdx: number,
    start: THREE.Vector3,
    end: THREE.Vector3,
    jitterScale: number,
    seed: number,
  ) => {
    _beamDir.copy(end).sub(start);
    const len = _beamDir.length();
    if (len < 0.001) return;
    _beamDir.divideScalar(len);
    // Construct stable orthonormal perpendicular basis
    if (Math.abs(_beamDir.y) < 0.92) _perpU.set(0, 1, 0);
    else _perpU.set(1, 0, 0);
    _perpU.cross(_beamDir).normalize();
    _perpV.crossVectors(_beamDir, _perpU).normalize();

    let prevX = start.x;
    let prevY = start.y;
    let prevZ = start.z;
    const baseOffset = boltIdx * ARC_SEGMENTS_PER_BOLT * 2 * 3;
    for (let s = 1; s <= ARC_SEGMENTS_PER_BOLT; s++) {
      const f = s / ARC_SEGMENTS_PER_BOLT;
      let nx = start.x + (end.x - start.x) * f;
      let ny = start.y + (end.y - start.y) * f;
      let nz = start.z + (end.z - start.z) * f;
      if (s < ARC_SEGMENTS_PER_BOLT) {
        const env = Math.sin(f * Math.PI);
        const hA = Math.sin(seed * 17.3 + s * 4.7 + boltIdx * 9.1);
        const hB = Math.cos(seed * 23.1 + s * 6.3 - boltIdx * 5.7);
        const jU = hA * jitterScale * env;
        const jV = hB * jitterScale * env;
        nx += _perpU.x * jU + _perpV.x * jV;
        ny += _perpU.y * jU + _perpV.y * jV;
        nz += _perpU.z * jU + _perpV.z * jV;
      }
      const o = baseOffset + (s - 1) * 6;
      arcPositions[o] = prevX;
      arcPositions[o + 1] = prevY;
      arcPositions[o + 2] = prevZ;
      arcPositions[o + 3] = nx;
      arcPositions[o + 4] = ny;
      arcPositions[o + 5] = nz;
      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }
  };

  const updateArcs = (elapsed: number, orbR: number, intensity: number, hasThirdEmitter: boolean) => {
    const snapTime = Math.floor(elapsed * 26.0) * 0.37;
    // Bolts 0 & 1 (and 2 when 3 station spheres feed energy) leap jaggedly from emitters into the core
    writeBoltToBuffer(0, _leftEmit, _focal, 0.32 * shotScale * (0.65 + intensity * 0.45), snapTime + 1.1);
    writeBoltToBuffer(1, _rightEmit, _focal, 0.32 * shotScale * (0.65 + intensity * 0.45), snapTime + 4.3);
    const orbitStart = hasThirdEmitter ? 3 : 2;
    if (hasThirdEmitter) {
      writeBoltToBuffer(2, _thirdEmit, _focal, 0.32 * shotScale * (0.65 + intensity * 0.45), snapTime + 7.7);
    }

    // Remaining bolts dance around the sphere surface & containment perimeter
    for (let b = orbitStart; b < ARC_BOLT_COUNT; b++) {
      const ang1 = elapsed * (2.6 + b * 0.65) + b * 1.9 + Math.sin(snapTime + b) * 0.8;
      const tilt1 = Math.sin(elapsed * 1.9 + b * 2.3) * 1.1;
      const rOuter = orbR * (1.18 + (b % 3) * 0.24);
      _c.set(
        _focal.x + Math.cos(ang1) * Math.cos(tilt1) * rOuter,
        _focal.y + Math.sin(tilt1) * rOuter,
        _focal.z + Math.sin(ang1) * Math.cos(tilt1) * rOuter,
      );
      const ang2 = ang1 + 1.45 + Math.cos(snapTime * 1.3 + b) * 0.55;
      const tilt2 = -tilt1 * 0.65 + Math.cos(elapsed * 2.1 + b) * 0.6;
      const rEnd = orbR * (0.98 + ((b + 1) % 2) * 0.28);
      _d.set(
        _focal.x + Math.cos(ang2) * Math.cos(tilt2) * rEnd,
        _focal.y + Math.sin(tilt2) * rEnd,
        _focal.z + Math.sin(ang2) * Math.cos(tilt2) * rEnd,
      );
      writeBoltToBuffer(b, _c, _d, orbR * (0.28 + 0.16 * intensity), snapTime + b * 2.7);
    }
    arcPosAttr.needsUpdate = true;
  };

  const updateChargeParticles = (elapsed: number, t: number, ease: number, firing: boolean) => {
    for (let i = 0; i < CHARGE_PARTICLE_COUNT; i++) {
      const spd = particleSpeeds[i];
      if (!firing) {
        // Spiraling inward suction straight into the focal point, accelerating as t -> 1
        const prog = (particlePhases[i] + elapsed * spd * (0.72 + ease * 1.15)) % 1.0;
        const r = particleRadii[i] * shotScale * Math.pow(1.0 - prog, 1.35);
        const theta = particleAngles[i] + elapsed * (3.2 + prog * 6.5) * (i % 2 === 0 ? 1 : -1);
        const tilt = particleTilts[i];
        const yOff = Math.sin(tilt) * r;
        const hR = Math.cos(tilt) * r;
        particlePositions[i * 3] = _focal.x + Math.cos(theta) * hR;
        particlePositions[i * 3 + 1] = _focal.y + yOff;
        particlePositions[i * 3 + 2] = _focal.z + Math.sin(theta) * hR;
      } else {
        // Sharp radial discharge burst during firing
        const burstR = (0.6 + t * 5.2 * (0.6 + particlePhases[i] * 0.8)) * shotScale;
        const theta = particleAngles[i] + elapsed * 2.0;
        const tilt = particleTilts[i];
        const yOff = Math.sin(tilt) * burstR;
        const hR = Math.cos(tilt) * burstR;
        particlePositions[i * 3] = _focal.x + Math.cos(theta) * hR;
        particlePositions[i * 3 + 1] = _focal.y + yOff;
        particlePositions[i * 3 + 2] = _focal.z + Math.sin(theta) * hR;
      }
    }
    particlePosAttr.needsUpdate = true;
  };

  const hideAll = () => {
    root.visible = false;
    sideBeamL.visible = false;
    sideBeamR.visible = false;
    sideBeamC.visible = false;
    muzzleL.visible = false;
    muzzleR.visible = false;
    muzzleC.visible = false;
    coreCorona.visible = false;
    chargeOrb.visible = false;
    orbHalo.visible = false;
    orbRingA.visible = false;
    orbRingB.visible = false;
    orbRingC.visible = false;
    chargeParticles.visible = false;
    arcLines.visible = false;
    mainBeamCore.visible = false;
    mainBeamSheath.visible = false;
  };

  const trigger = (
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    targetPos: THREE.Vector3,
    scale: number,
    blastRadius: number,
    damage: number,
    focalForwardDist?: number,
  ): boolean => {
    if (state !== 'idle' || cooldown > 0) return false;
    state = 'charging';
    timer = 0;
    cooldown = cooldownDuration;
    shotScale = Math.max(0.15, scale);
    shotBlastRadius = Math.max(6, blastRadius);
    shotDamage = damage;
    shotFocalFwdOverride = focalForwardDist && focalForwardDist > 0 ? focalForwardDist : 0;
    detonatedOnce = false;
    lockedTarget.copy(targetPos);

    _a.copy(forward).normalize();
    _b.copy(right).normalize();
    const initialFocalFwd = shotFocalFwdOverride > 0 ? shotFocalFwdOverride : 4.4 * shotScale;
    _focal.copy(origin).addScaledVector(_a, initialFocalFwd);
    if (lockedTarget.distanceTo(_focal) < 12 * shotScale) {
      lockedTarget.copy(_focal).addScaledVector(_a, 46 * Math.max(0.85, shotScale * 0.65));
    }

    root.visible = true;
    return true;
  };

  const cancel = () => {
    state = 'idle';
    timer = 0;
    shotFocalFwdOverride = 0;
    detonatedOnce = false;
    hideAll();
  };

  const update = (
    dt: number,
    elapsed: number,
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    callbacks: MagneticSphereBlastCallbacks,
    liveTargetPos?: THREE.Vector3 | null,
    externalEmitters?: readonly THREE.Vector3[] | null,
    focalForwardDist?: number,
  ) => {
    if (cooldown > 0 && dt > 0) {
      cooldown = Math.max(0, cooldown - dt);
    }
    if (state === 'idle') return;

    timer += Math.max(0, dt);

    if (liveTargetPos && (state === 'charging' || (state === 'firing' && !detonatedOnce))) {
      lockedTarget.copy(liveTargetPos);
    }

    _a.copy(forward).normalize();
    _b.copy(right).normalize();
    const useExternal3 = Boolean(externalEmitters && externalEmitters.length >= 3);
    const lateral = 2.6 * shotScale;
    const muzzleFwd = 1.6 * shotScale;
    const focalFwd =
      focalForwardDist && focalForwardDist > 0
        ? focalForwardDist
        : shotFocalFwdOverride > 0
          ? shotFocalFwdOverride
          : 5.4 * shotScale;
    if (useExternal3 && externalEmitters) {
      _leftEmit.copy(externalEmitters[0]);
      _rightEmit.copy(externalEmitters[1]);
      _thirdEmit.copy(externalEmitters[2]);
    } else {
      _leftEmit.copy(origin).addScaledVector(_b, -lateral).addScaledVector(_a, muzzleFwd);
      _rightEmit.copy(origin).addScaledVector(_b, lateral).addScaledVector(_a, muzzleFwd);
    }
    _focal.copy(origin).addScaledVector(_a, focalFwd);

    sideBeamMatL.uniforms.uTime.value = elapsed;
    sideBeamMatR.uniforms.uTime.value = elapsed;
    sideBeamMatC.uniforms.uTime.value = elapsed;
    chargeOrbMat.uniforms.uTime.value = elapsed;
    orbHaloMat.uniforms.uTime.value = elapsed;
    orbRingMatA.uniforms.uTime.value = elapsed;
    orbRingMatB.uniforms.uTime.value = elapsed;
    orbRingMatC.uniforms.uTime.value = elapsed;
    mainBeamCoreMat.uniforms.uTime.value = elapsed;
    mainBeamSheathMat.uniforms.uTime.value = elapsed;

    if (state === 'charging') {
      const t = Math.min(1, timer / CHARGE_DUR);
      const ease = t * t * (3 - 2 * t);
      const orbR = (0.28 + ease * 1.48) * shotScale;

      muzzleL.visible = true;
      muzzleR.visible = true;
      muzzleL.position.copy(_leftEmit);
      muzzleR.position.copy(_rightEmit);
      const muzzleSize = (0.95 + ease * 0.72 + Math.sin(elapsed * 32) * 0.08) * shotScale;
      muzzleL.scale.setScalar(muzzleSize);
      muzzleR.scale.setScalar(muzzleSize);
      if (useExternal3) {
        muzzleC.visible = true;
        muzzleC.position.copy(_thirdEmit);
        muzzleC.scale.setScalar(muzzleSize);
      } else {
        muzzleC.visible = false;
      }
      muzzleSpriteMat.opacity = 0.65 + ease * 0.35;

      const beamR = (0.055 + ease * 0.095) * shotScale;
      sideBeamMatL.uniforms.uOpacity.value = 0.56 + ease * 0.44;
      sideBeamMatR.uniforms.uOpacity.value = 0.56 + ease * 0.44;
      sideBeamMatC.uniforms.uOpacity.value = 0.56 + ease * 0.44;
      placeCylinderBetween(sideBeamL, _leftEmit, _focal, beamR);
      placeCylinderBetween(sideBeamR, _rightEmit, _focal, beamR);
      if (useExternal3) {
        placeCylinderBetween(sideBeamC, _thirdEmit, _focal, beamR);
      } else {
        sideBeamC.visible = false;
      }

      coreCorona.visible = true;
      coreCorona.position.copy(_focal);
      coreCorona.scale.setScalar(orbR * (3.2 + 0.25 * Math.sin(elapsed * 24)));
      coreCoronaMat.opacity = 0.28 + ease * 0.48;

      chargeOrb.visible = true;
      chargeOrb.position.copy(_focal);
      chargeOrb.scale.setScalar(orbR * (0.94 + 0.06 * Math.sin(elapsed * 34)));
      chargeOrbMat.uniforms.uIntensity.value = 1.2 + ease * 1.25;
      chargeOrbMat.uniforms.uAlpha.value = 0.56 + ease * 0.44;
      chargeOrbMat.uniforms.uCharge.value = ease;

      orbHalo.visible = true;
      orbHalo.position.copy(_focal);
      orbHalo.scale.setScalar(orbR * (1.42 + 0.08 * Math.cos(elapsed * 24)));
      orbHaloMat.uniforms.uIntensity.value = 0.78 + ease * 0.85;
      orbHaloMat.uniforms.uAlpha.value = 0.34 + ease * 0.44;
      orbHaloMat.uniforms.uCharge.value = ease;

      orbRingA.visible = true;
      orbRingB.visible = true;
      orbRingC.visible = true;
      orbRingA.position.copy(_focal);
      orbRingB.position.copy(_focal);
      orbRingC.position.copy(_focal);
      const spinBoost = 1.0 + ease * 1.55;
      orbRingA.rotation.set(elapsed * 3.8 * spinBoost, elapsed * 2.2 * spinBoost, 0);
      orbRingB.rotation.set(-elapsed * 3.1 * spinBoost, 0.5, elapsed * 4.4 * spinBoost);
      orbRingC.rotation.set(elapsed * 2.2 * spinBoost, -elapsed * 4.8 * spinBoost, 0.85);
      orbRingA.scale.setScalar(orbR * (1.96 - ease * 0.58));
      orbRingB.scale.setScalar(orbR * (2.38 - ease * 0.86));
      orbRingC.scale.setScalar(orbR * (1.62 - ease * 0.32));
      orbRingMatA.uniforms.uOpacity.value = 0.42 + ease * 0.54;
      orbRingMatB.uniforms.uOpacity.value = 0.34 + ease * 0.56;
      orbRingMatC.uniforms.uOpacity.value = 0.28 + ease * 0.62;

      chargeParticles.visible = true;
      chargeParticlesMat.size = (0.36 + ease * 0.34) * Math.min(2.2, shotScale);
      chargeParticlesMat.opacity = 0.48 + ease * 0.48;
      updateChargeParticles(elapsed, t, ease, false);

      arcLines.visible = true;
      arcMat.opacity = 0.42 + ease * 0.56;
      updateArcs(elapsed, orbR, ease, useExternal3);

      mainBeamCore.visible = false;
      mainBeamSheath.visible = false;

      if (dt > 0 && Math.random() < 0.78 && callbacks.onEmitBurst) {
        const ang = Math.random() * Math.PI * 2;
        _c.copy(_focal).addScaledVector(_b, Math.cos(ang) * orbR * 1.55);
        _c.y += Math.sin(ang) * orbR * 1.25;
        callbacks.onEmitBurst(_c, 0.45, 0.9, 1.0, 2, 1.6, 0.19 * Math.min(2, shotScale));
      }

      if (t >= 1) {
        state = 'firing';
        timer = 0;
        if (callbacks.onShockwave) {
          callbacks.onShockwave(_focal, 0x38bdf8, 6.2 * shotScale, 0.46);
        }
      }
      return;
    }

    if (state === 'firing') {
      const t = Math.min(1, timer / FIRE_DUR);
      const fade = t < 0.68 ? 1.0 : 1.0 - (t - 0.68) / 0.32;

      muzzleL.visible = true;
      muzzleR.visible = true;
      muzzleL.position.copy(_leftEmit);
      muzzleR.position.copy(_rightEmit);
      muzzleL.scale.setScalar(1.35 * shotScale * fade);
      muzzleR.scale.setScalar(1.35 * shotScale * fade);
      if (useExternal3) {
        muzzleC.visible = true;
        muzzleC.position.copy(_thirdEmit);
        muzzleC.scale.setScalar(1.35 * shotScale * fade);
      } else {
        muzzleC.visible = false;
      }
      muzzleSpriteMat.opacity = 0.9 * fade;

      sideBeamMatL.uniforms.uOpacity.value = 0.85 * fade;
      sideBeamMatR.uniforms.uOpacity.value = 0.85 * fade;
      sideBeamMatC.uniforms.uOpacity.value = 0.85 * fade;
      placeCylinderBetween(sideBeamL, _leftEmit, _focal, 0.11 * shotScale * fade);
      placeCylinderBetween(sideBeamR, _rightEmit, _focal, 0.11 * shotScale * fade);
      if (useExternal3) {
        placeCylinderBetween(sideBeamC, _thirdEmit, _focal, 0.11 * shotScale * fade);
      } else {
        sideBeamC.visible = false;
      }

      coreCorona.visible = true;
      coreCorona.position.copy(_focal);
      coreCorona.scale.setScalar(5.8 * shotScale * (0.7 + 0.3 * fade));
      coreCoronaMat.opacity = 0.78 * fade;

      chargeOrb.visible = true;
      chargeOrb.position.copy(_focal);
      chargeOrb.scale.setScalar(1.7 * shotScale * (0.68 + 0.32 * fade));
      chargeOrbMat.uniforms.uIntensity.value = 2.2 * fade + 0.35;
      chargeOrbMat.uniforms.uAlpha.value = fade;
      chargeOrbMat.uniforms.uCharge.value = 1.0;

      orbHalo.visible = true;
      orbHalo.position.copy(_focal);
      orbHalo.scale.setScalar(2.42 * shotScale * (0.7 + 0.3 * fade));
      orbHaloMat.uniforms.uIntensity.value = 1.55 * fade;
      orbHaloMat.uniforms.uAlpha.value = 0.56 * fade;
      orbHaloMat.uniforms.uCharge.value = 1.0;

      orbRingA.visible = true;
      orbRingB.visible = true;
      orbRingC.visible = true;
      orbRingA.position.copy(_focal);
      orbRingB.position.copy(_focal);
      orbRingC.position.copy(_focal);
      orbRingA.rotation.set(elapsed * 6.5, elapsed * 3.8, 0);
      orbRingB.rotation.set(-elapsed * 5.6, 0.5, elapsed * 7.0);
      orbRingC.rotation.set(elapsed * 4.2, -elapsed * 7.5, 0.85);
      orbRingA.scale.setScalar(2.42 * shotScale * (0.62 + 0.38 * fade));
      orbRingB.scale.setScalar(2.9 * shotScale * (0.62 + 0.38 * fade));
      orbRingC.scale.setScalar(2.0 * shotScale * (0.62 + 0.38 * fade));
      orbRingMatA.uniforms.uOpacity.value = 0.82 * fade;
      orbRingMatB.uniforms.uOpacity.value = 0.72 * fade;
      orbRingMatC.uniforms.uOpacity.value = 0.76 * fade;

      chargeParticles.visible = true;
      chargeParticlesMat.size = 0.52 * Math.min(2.2, shotScale) * fade;
      chargeParticlesMat.opacity = 0.85 * fade;
      updateChargeParticles(elapsed, t, 1.0, true);

      arcLines.visible = true;
      arcMat.opacity = 0.9 * fade;
      updateArcs(elapsed, 1.75 * shotScale, 1.0, useExternal3);

      // Clean razor-sharp annihilation beam straight to target
      const beamGrow = Math.min(1, t * 4.8);
      _c.copy(_focal).lerp(lockedTarget, beamGrow);
      mainBeamCoreMat.uniforms.uOpacity.value = fade;
      mainBeamSheathMat.uniforms.uOpacity.value = 0.84 * fade;
      placeCylinderBetween(mainBeamCore, _focal, _c, 0.42 * shotScale * fade);
      placeCylinderBetween(mainBeamSheath, _focal, _c, 0.96 * shotScale * fade);

      if (t >= 0.42 && !detonatedOnce) {
        detonatedOnce = true;
        callbacks.onDetonate(lockedTarget, shotBlastRadius, shotDamage);
      }

      if (t >= 1) {
        state = 'detonating';
        timer = 0;
        hideAll();
      }
      return;
    }

    if (timer >= DETONATE_DUR) {
      cancel();
    }
  };

  const dispose = () => {
    parentScene.remove(root);
    unitCylGeo.dispose();
    sphereGeo.dispose();
    ringGeo.dispose();
    chargeParticlesGeo.dispose();
    arcGeo.dispose();
    glowTex.dispose();
    sideBeamMatL.dispose();
    sideBeamMatR.dispose();
    sideBeamMatC.dispose();
    muzzleSpriteMat.dispose();
    coreCoronaMat.dispose();
    chargeOrbMat.dispose();
    orbHaloMat.dispose();
    orbRingMatA.dispose();
    orbRingMatB.dispose();
    orbRingMatC.dispose();
    chargeParticlesMat.dispose();
    arcMat.dispose();
    mainBeamCoreMat.dispose();
    mainBeamSheathMat.dispose();
  };

  return {
    phase: () => state,
    cooldownRemaining: () => cooldown,
    cooldownMax: () => cooldownDuration,
    isBusy: () => state !== 'idle',
    trigger,
    update,
    cancel,
    dispose,
  };
}
