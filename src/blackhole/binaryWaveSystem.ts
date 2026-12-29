import * as THREE from 'three';
import type {
  BinaryGravityConfig,
  BinaryGravityRuntimeStatus,
  CentralBlackHoleType,
  MultiBhMode,
} from './types';

const BRIDGE_PARTICLE_COUNT = 640;
const MAX_SPACETIME_WELLS = 4;
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _colA = new THREE.Color('#38bdf8');
const _colB = new THREE.Color('#c084fc');
const _colHot = new THREE.Color('#fff1d6');
const _colTmp = new THREE.Color();

function createSpacetimeWaveMaterial(): THREE.ShaderMaterial {
  const wellPositions = Array.from({ length: MAX_SPACETIME_WELLS }, () => new THREE.Vector3());
  const wellMasses = new Float32Array(MAX_SPACETIME_WELLS);

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBarycenter: { value: new THREE.Vector3(0, 0, 0) },
      uBh1Pos: { value: new THREE.Vector3(0, 0, 0) },
      uBh2Pos: { value: new THREE.Vector3(28, 0, 0) },
      uBh1Mass: { value: 1.2 },
      uBh2Mass: { value: 0.85 },
      uBh2Active: { value: 0.0 },
      uWellPos: { value: wellPositions },
      uWellMass: { value: wellMasses },
      uWellCount: { value: 1 },
      uOrbitalPhase: { value: 0.0 },
      uWaveFreq: { value: 0.55 },
      uWaveAmp: { value: 0.35 },
      uRingdownAmp: { value: 0.0 },
      uShowGrid: { value: 0.0 },
      uShowWaves: { value: 1.0 },
      uGridScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBarycenter;
      uniform vec3 uBh1Pos;
      uniform vec3 uBh2Pos;
      uniform float uBh1Mass;
      uniform float uBh2Mass;
      uniform float uBh2Active;
      uniform vec3 uWellPos[${MAX_SPACETIME_WELLS}];
      uniform float uWellMass[${MAX_SPACETIME_WELLS}];
      uniform int uWellCount;
      uniform float uOrbitalPhase;
      uniform float uWaveFreq;
      uniform float uWaveAmp;
      uniform float uRingdownAmp;
      uniform float uShowWaves;
      uniform float uGridScale;

      varying vec3 vWorldPos;
      varying float vWellDepth;
      varying float vGwCrest;

      void main() {
        vec3 worldP = (modelMatrix * vec4(position, 1.0)).xyz;
        vec2 pXZ = worldP.xz;

        // Multi-black-hole gravitational potential wells (funnel depressions)
        float totalWellRaw = 0.0;
        for (int i = 0; i < ${MAX_SPACETIME_WELLS}; i++) {
          if (i >= uWellCount) break;
          float d = length(pXZ - uWellPos[i].xz);
          totalWellRaw += -uWellMass[i] * 5.6 / (1.0 + d * d * 0.048);
        }
        if (uWellCount == 0) {
          float d1 = length(pXZ - uBh1Pos.xz);
          float well1 = -uBh1Mass * 5.8 / (1.0 + d1 * d1 * 0.048);
          float d2 = length(pXZ - uBh2Pos.xz);
          float well2 = uBh2Active * (-uBh2Mass * 5.6 / (1.0 + d2 * d2 * 0.052));
          totalWellRaw = well1 + well2;
        }

        float totalWell = clamp(totalWellRaw, -19.0, 0.0);

        // Quadrupole spiral gravitational wave strain (h_+ pattern) radiating from barycenter
        vec2 rel = pXZ - uBarycenter.xz;
        float rBary = length(rel);
        float theta = atan(rel.y, rel.x);
        float phase = 2.0 * (theta - uOrbitalPhase) - rBary * uWaveFreq + uTime * 2.2;
        float rEnv = smoothstep(3.0, 11.0, rBary) * (1.0 / (1.0 + rBary * 0.022));
        float gw = sin(phase) * uWaveAmp * rEnv * uShowWaves;

        // Secondary interference harmonic when 3+ wells interact
        if (uWellCount >= 3) {
          float dSec = length(pXZ - uWellPos[2].xz);
          float secWave = sin(dSec * uWaveFreq * 1.15 - uTime * 3.1) * (uWaveAmp * 0.34) * smoothstep(2.5, 9.0, dSec) / (1.0 + dSec * 0.03);
          gw += secWave * uShowWaves;
        }

        // Ringdown axisymmetric + quadrupole burst
        float rd = sin(rBary * (uWaveFreq * 1.8) - uTime * 7.5) * uRingdownAmp * 1.45 * rEnv * uShowWaves;

        worldP.y += (totalWell + gw + rd) * uGridScale;
        vWorldPos = worldP;
        vWellDepth = clamp(-totalWell / 10.5, 0.0, 1.0);
        vGwCrest = clamp((gw + rd) * 0.5 + 0.5, 0.0, 1.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBarycenter;
      uniform vec3 uWellPos[${MAX_SPACETIME_WELLS}];
      uniform int uWellCount;
      uniform float uOrbitalPhase;
      uniform float uWaveFreq;
      uniform float uWaveAmp;
      uniform float uRingdownAmp;
      uniform float uShowGrid;
      uniform float uShowWaves;

      varying vec3 vWorldPos;
      varying float vWellDepth;
      varying float vGwCrest;

      void main() {
        vec2 rel = vWorldPos.xz - uBarycenter.xz;
        float rBary = length(rel);
        if (rBary > 92.0) discard;

        float minWellDist = 999.0;
        for (int i = 0; i < ${MAX_SPACETIME_WELLS}; i++) {
          if (i >= uWellCount) break;
          minWellDist = min(minWellDist, length(vWorldPos.xz - uWellPos[i].xz));
        }
        if (minWellDist < 2.1) discard;

        float outerFade = smoothstep(92.0, 52.0, rBary);
        float innerFade = smoothstep(2.1, 4.6, minWellDist);

        // Cartesian coordinate spacetime lattice lines
        vec2 gridUv = vWorldPos.xz * 0.38;
        vec2 gridDeriv = abs(fract(gridUv - 0.5) - 0.5) / max(fwidth(gridUv), vec2(0.0005));
        float gridLine = 1.0 - min(min(gridDeriv.x, gridDeriv.y), 1.0);
        gridLine = smoothstep(0.0, 0.85, gridLine);

        // Quadrupole gravitational wave spiral phase lines
        float theta = atan(rel.y, rel.x);
        float spiral = sin(2.0 * (theta - uOrbitalPhase) - rBary * uWaveFreq + uTime * 2.2);
        float waveCrest = smoothstep(0.58, 0.98, abs(spiral)) * smoothstep(3.5, 11.0, rBary);
        float waveStrength = clamp(uWaveAmp * 0.55 + uRingdownAmp * 0.9, 0.0, 1.35);

        float ringBurst = pow(max(0.0, sin(rBary * (uWaveFreq * 1.8) - uTime * 7.5)), 4.0) * uRingdownAmp;

        vec3 gridCol = mix(vec3(0.16, 0.32, 0.65), vec3(0.46, 0.34, 0.88), vWellDepth);
        vec3 waveCol = mix(vec3(0.18, 0.68, 0.92), vec3(0.65, 0.48, 0.98), vWellDepth);

        float alphaGrid = gridLine * uShowGrid * (0.14 + vWellDepth * 0.28);
        float alphaWave = (waveCrest * 0.22 * waveStrength + ringBurst * 0.28) * uShowWaves;

        float totalAlpha = (alphaGrid + alphaWave) * outerFade * innerFade;
        if (totalAlpha < 0.008) discard;

        vec3 finalCol = gridCol * alphaGrid + waveCol * alphaWave;
        finalCol /= max(totalAlpha, 0.001);
        gl_FragColor = vec4(finalCol, clamp(totalAlpha, 0.0, 0.46));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createHorizonBridgeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBlend: { value: 0.0 },
      uRimColor: { value: new THREE.Color('#7dd3fc') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBlend;
      varying vec3 vNorm;
      varying vec2 vUvCoord;
      void main() {
        vUvCoord = uv;
        vNorm = normalize(normalMatrix * normal);
        float zNorm = position.y;
        float pinch = mix(0.32, 0.92, uBlend);
        float neck = mix(pinch, 1.22, clamp(abs(zNorm) * 1.1, 0.0, 1.0));
        float ripple = sin(zNorm * 10.0 - uTime * 9.0) * 0.04 * uBlend;
        vec3 p = vec3(position.x * (neck + ripple), position.y, position.z * (neck + ripple));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBlend;
      uniform vec3 uRimColor;
      varying vec3 vNorm;
      varying vec2 vUvCoord;
      void main() {
        float rim = pow(1.0 - abs(vNorm.z), 2.8);
        float alpha = smoothstep(0.05, 0.4, uBlend);
        vec3 col = mix(vec3(0.0), uRimColor * 1.35, rim * 0.72);
        gl_FragColor = vec4(col, alpha * 0.96);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
}

function createBridgeParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (220.0 / max(-mvPos.z, 1.0)), 1.5, 42.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float r2 = dot(uv, uv) * 4.0;
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 2.5);
        gl_FragColor = vec4(vColor, soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export interface SpacetimeWellInput {
  pos: THREE.Vector3;
  mass: number;
}

export interface BinaryWaveSystem {
  triggerMergerRingdown: (barycenter: THREE.Vector3, radiatedEnergyPct?: number) => void;
  resetRingdown: () => void;
  update: (
    dt: number,
    simElapsed: number,
    cfg: BinaryGravityConfig,
    pairActive: boolean,
    interactionEnabled: boolean,
    inspiralActive: boolean,
    merged: boolean,
    bh1Pos: THREE.Vector3,
    bh1HorizonR: number,
    bh1Mass: number,
    bh2Pos: THREE.Vector3,
    bh2HorizonR: number,
    bh2Mass: number,
    extraContext?: {
      activeMode: MultiBhMode;
      activeBlackHoleCount: number;
      remnantStyle: CentralBlackHoleType;
      lodSummary: string;
      activePairLabel: string;
      wells: SpacetimeWellInput[];
      secondaryBridge?: {
        aPos: THREE.Vector3;
        bPos: THREE.Vector3;
        horizonSum: number;
      } | null;
    },
  ) => {
    status: BinaryGravityRuntimeStatus;
    ringdownScaleMod: number;
    coalescenceBridgeActive: boolean;
    mergerWorldPos: THREE.Vector3 | null;
  };
  setPixelRatio: (pr: number) => void;
  dispose: () => void;
}

export function createBinaryWaveSystem(scene: THREE.Scene): BinaryWaveSystem {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const waveGeo = new THREE.PlaneGeometry(196, 196, 124, 124);
  waveGeo.rotateX(-Math.PI / 2);
  const waveMat = createSpacetimeWaveMaterial();
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.position.y = -0.55;
  waveMesh.renderOrder = 2;
  waveMesh.frustumCulled = false;
  rootGroup.add(waveMesh);

  const bridgeGeo = new THREE.CylinderGeometry(1.0, 1.0, 2.0, 32, 16, true);
  const bridgeMat = createHorizonBridgeMaterial();
  const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
  bridgeMesh.visible = false;
  bridgeMesh.renderOrder = 3;
  rootGroup.add(bridgeMesh);

  const bridgePosArr = new Float32Array(BRIDGE_PARTICLE_COUNT * 3);
  const bridgeColArr = new Float32Array(BRIDGE_PARTICLE_COUNT * 3);
  const bridgeSizeArr = new Float32Array(BRIDGE_PARTICLE_COUNT);
  const bridgeAlphaArr = new Float32Array(BRIDGE_PARTICLE_COUNT);
  const bridgeSeeds = new Float32Array(BRIDGE_PARTICLE_COUNT * 3);
  for (let i = 0; i < BRIDGE_PARTICLE_COUNT; i++) {
    bridgeSeeds[i * 3] = Math.random();
    bridgeSeeds[i * 3 + 1] = (Math.random() - 0.5) * 2.0;
    bridgeSeeds[i * 3 + 2] = (Math.random() - 0.5) * 2.0;
  }
  const bridgeParticlesGeo = new THREE.BufferGeometry();
  bridgeParticlesGeo.setAttribute('position', new THREE.BufferAttribute(bridgePosArr, 3));
  bridgeParticlesGeo.setAttribute('aColor', new THREE.BufferAttribute(bridgeColArr, 3));
  bridgeParticlesGeo.setAttribute('aSize', new THREE.BufferAttribute(bridgeSizeArr, 1));
  bridgeParticlesGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bridgeAlphaArr, 1));
  const bridgeParticlesMat = createBridgeParticleMaterial();
  const bridgeParticles = new THREE.Points(bridgeParticlesGeo, bridgeParticlesMat);
  bridgeParticles.frustumCulled = false;
  bridgeParticles.visible = false;
  bridgeParticles.renderOrder = 6;
  rootGroup.add(bridgeParticles);

  let orbitalPhase = 0;
  let ringdownAmp = 0;
  let ringdownTimer = 0;
  let lastRadiatedEnergyPct = 0;
  const barycenter = new THREE.Vector3();
  const ringdownCenter = new THREE.Vector3();

  function triggerMergerRingdown(center: THREE.Vector3, radiatedEnergyPct = 4.2) {
    ringdownAmp = 1.0;
    ringdownTimer = 0;
    lastRadiatedEnergyPct = radiatedEnergyPct;
    ringdownCenter.copy(center);
  }

  function resetRingdown() {
    ringdownAmp = 0;
    ringdownTimer = 0;
    lastRadiatedEnergyPct = 0;
  }

  function update(
    dt: number,
    simElapsed: number,
    cfg: BinaryGravityConfig,
    pairActive: boolean,
    interactionEnabled: boolean,
    inspiralActive: boolean,
    merged: boolean,
    bh1Pos: THREE.Vector3,
    bh1HorizonR: number,
    bh1Mass: number,
    bh2Pos: THREE.Vector3,
    bh2HorizonR: number,
    bh2Mass: number,
    extraContext?: {
      activeMode: MultiBhMode;
      activeBlackHoleCount: number;
      remnantStyle: CentralBlackHoleType;
      lodSummary: string;
      activePairLabel: string;
      wells: SpacetimeWellInput[];
      secondaryBridge?: {
        aPos: THREE.Vector3;
        bPos: THREE.Vector3;
        horizonSum: number;
      } | null;
    },
  ) {
    const showAnyWave = cfg.showSpacetimeGrid || cfg.showGravitationalWaves;
    const bh2Interact = pairActive && !merged;
    const totalMass = Math.max(0.2, bh1Mass + (bh2Interact ? bh2Mass : 0));

    if (bh2Interact) {
      barycenter
        .copy(bh1Pos)
        .multiplyScalar(bh1Mass / totalMass)
        .addScaledVector(bh2Pos, bh2Mass / totalMass);
    } else {
      barycenter.copy(bh1Pos);
    }

    const separation = bh2Interact ? _vA.copy(bh2Pos).sub(bh1Pos).length() : 0;
    const horizonSum = bh1HorizonR + bh2HorizonR;

    let gwAmp = 0;
    let waveFreq = 0.42;
    let phase: BinaryGravityRuntimeStatus['phase'] = 'idle';

    if (ringdownAmp > 0.005) {
      ringdownTimer += dt;
      ringdownAmp = Math.exp(-ringdownTimer * 0.72);
      phase = 'ringdown';
      gwAmp = ringdownAmp * 1.15 * cfg.waveIntensity;
      waveFreq = 0.88;
    } else if (merged) {
      ringdownAmp = 0;
      phase = 'merged';
      gwAmp = 0.04 * cfg.waveIntensity;
      waveFreq = 0.5;
    } else if (bh2Interact && interactionEnabled) {
      const closeness = THREE.MathUtils.clamp(1.0 - (separation - horizonSum) / 48.0, 0.05, 1.0);
      orbitalPhase += dt * (0.9 + closeness * 4.8);
      waveFreq = 0.36 + closeness * 0.72;
      gwAmp = (0.18 + closeness * 0.94) * cfg.waveIntensity;
      if (separation < horizonSum * 2.75) {
        phase = 'coalescence';
      } else if (inspiralActive || cfg.mergerModeEnabled || closeness > 0.45) {
        phase = 'inspiral';
      } else {
        phase = 'capture';
      }
    } else if (bh2Interact) {
      orbitalPhase += dt * 0.65;
      gwAmp = 0.14 * cfg.waveIntensity;
      phase = 'capture';
    } else {
      orbitalPhase += dt * 0.35;
      gwAmp = 0.06 * cfg.waveIntensity;
    }

    // Update multi-well spacetime mesh
    waveMesh.visible = showAnyWave;
    if (showAnyWave) {
      waveMesh.position.set(barycenter.x, -0.55, barycenter.z);
      waveMat.uniforms.uTime.value = simElapsed;
      waveMat.uniforms.uBarycenter.value.copy(barycenter);
      waveMat.uniforms.uBh1Pos.value.copy(bh1Pos);
      waveMat.uniforms.uBh2Pos.value.copy(bh2Pos);
      waveMat.uniforms.uBh1Mass.value = bh1Mass;
      waveMat.uniforms.uBh2Mass.value = bh2Mass;
      waveMat.uniforms.uBh2Active.value = bh2Interact ? 1.0 : 0.0;

      const wells = extraContext?.wells;
      const wellUniformPos = waveMat.uniforms.uWellPos.value as THREE.Vector3[];
      const wellUniformMass = waveMat.uniforms.uWellMass.value as Float32Array;
      if (wells && wells.length > 0) {
        const wc = Math.min(wells.length, MAX_SPACETIME_WELLS);
        waveMat.uniforms.uWellCount.value = wc;
        for (let i = 0; i < wc; i++) {
          wellUniformPos[i].copy(wells[i].pos);
          wellUniformMass[i] = wells[i].mass;
        }
      } else {
        waveMat.uniforms.uWellCount.value = bh2Interact ? 2 : 1;
        wellUniformPos[0].copy(bh1Pos);
        wellUniformMass[0] = bh1Mass;
        if (bh2Interact) {
          wellUniformPos[1].copy(bh2Pos);
          wellUniformMass[1] = bh2Mass;
        }
      }

      waveMat.uniforms.uOrbitalPhase.value = orbitalPhase;
      waveMat.uniforms.uWaveFreq.value = waveFreq;
      waveMat.uniforms.uWaveAmp.value = gwAmp;
      waveMat.uniforms.uRingdownAmp.value = ringdownAmp;
      waveMat.uniforms.uShowGrid.value = cfg.showSpacetimeGrid ? 1.0 : 0.0;
      waveMat.uniforms.uShowWaves.value = cfg.showGravitationalWaves ? 1.0 : 0.0;
      waveMat.uniforms.uGridScale.value = cfg.spacetimeGridScale;
    }

    // Coalescence dumbbell neck when approaching horizon contact
    let coalescenceBridgeActive = false;
    if (bh2Interact && interactionEnabled && separation > 0.2 && separation < horizonSum * 2.95) {
      coalescenceBridgeActive = true;
      const blend = THREE.MathUtils.clamp(
        1.0 - (separation - horizonSum * 0.95) / (horizonSum * 2.0),
        0.0,
        1.0,
      );
      bridgeMesh.visible = true;
      _vMid.copy(bh1Pos).lerp(bh2Pos, 0.5);
      bridgeMesh.position.copy(_vMid);
      _vA.copy(bh2Pos).sub(bh1Pos).normalize();
      bridgeMesh.quaternion.setFromUnitVectors(_vUp, _vA);
      const neckRadius = Math.min(bh1HorizonR, bh2HorizonR) * (0.48 + blend * 0.42);
      bridgeMesh.scale.set(neckRadius, separation * 0.48, neckRadius);
      bridgeMat.uniforms.uTime.value = simElapsed;
      bridgeMat.uniforms.uBlend.value = blend;
    } else {
      bridgeMesh.visible = false;
    }

    // Tidal plasma stream bridge connecting primary pair (plus optional secondary pair in 3+ BH systems)
    const maxBridgeSpan = Math.max(40.0, horizonSum * 9.0);
    const showPrimaryBridge = bh2Interact && interactionEnabled && separation < maxBridgeSpan;
    const secBridge = extraContext?.secondaryBridge;
    const secDist = secBridge ? _vB.copy(secBridge.bPos).sub(secBridge.aPos).length() : 999;
    const showSecondaryBridge = Boolean(
      secBridge && interactionEnabled && secDist < Math.max(36.0, secBridge.horizonSum * 8.5),
    );

    bridgeParticles.visible = showPrimaryBridge || showSecondaryBridge;
    if (bridgeParticles.visible) {
      const primaryCount = showSecondaryBridge ? Math.floor(BRIDGE_PARTICLE_COUNT * 0.65) : BRIDGE_PARTICLE_COUNT;
      const bridgeStrength = showPrimaryBridge
        ? THREE.MathUtils.clamp(1.0 - separation / maxBridgeSpan, 0.08, 1.0)
        : 0.0;

      if (showPrimaryBridge) {
        _vA.copy(bh2Pos).sub(bh1Pos).normalize();
        _vRight.crossVectors(_vA, _vUp);
        if (_vRight.lengthSq() < 0.01) _vRight.set(1, 0, 0);
        _vRight.normalize();
      }

      for (let i = 0; i < primaryCount; i++) {
        if (!showPrimaryBridge) {
          bridgeAlphaArr[i] = 0;
          continue;
        }
        const flowPhase = (bridgeSeeds[i * 3] + simElapsed * (0.35 + bridgeStrength * 0.8)) % 1.0;
        const lat = bridgeSeeds[i * 3 + 1];
        const vert = bridgeSeeds[i * 3 + 2];
        const sCurve = Math.sin(flowPhase * Math.PI * 2.0) * (1.25 + bridgeStrength * 1.45);
        const pinch = 0.25 + 0.75 * Math.abs(flowPhase - 0.5) * 2.0;

        _vMid.copy(bh1Pos).lerp(bh2Pos, flowPhase);
        _vMid.addScaledVector(_vRight, lat * pinch * 1.35 + sCurve);
        _vMid.y += vert * pinch * 0.55;

        bridgePosArr[i * 3] = _vMid.x;
        bridgePosArr[i * 3 + 1] = _vMid.y;
        bridgePosArr[i * 3 + 2] = _vMid.z;

        bridgeSizeArr[i] = (0.32 + bridgeStrength * 0.58) * (1.2 - pinch * 0.35);
        bridgeAlphaArr[i] = Math.sin(flowPhase * Math.PI) * (0.28 + bridgeStrength * 0.48);

        _colTmp.copy(_colHot).lerp(_colA, flowPhase).lerp(_colB, flowPhase * 0.55);
        bridgeColArr[i * 3] = _colTmp.r;
        bridgeColArr[i * 3 + 1] = _colTmp.g;
        bridgeColArr[i * 3 + 2] = _colTmp.b;
      }

      if (showSecondaryBridge && secBridge) {
        const secMaxSpan = Math.max(36.0, secBridge.horizonSum * 8.5);
        const secStrength = THREE.MathUtils.clamp(1.0 - secDist / secMaxSpan, 0.08, 1.0);
        _vA.copy(secBridge.bPos).sub(secBridge.aPos).normalize();
        _vRight.crossVectors(_vA, _vUp);
        if (_vRight.lengthSq() < 0.01) _vRight.set(1, 0, 0);
        _vRight.normalize();

        for (let i = primaryCount; i < BRIDGE_PARTICLE_COUNT; i++) {
          const flowPhase = (bridgeSeeds[i * 3] + simElapsed * (0.38 + secStrength * 0.75)) % 1.0;
          const lat = bridgeSeeds[i * 3 + 1];
          const vert = bridgeSeeds[i * 3 + 2];
          const sCurve = Math.sin(flowPhase * Math.PI * 2.0) * (1.1 + secStrength * 1.3);
          const pinch = 0.25 + 0.75 * Math.abs(flowPhase - 0.5) * 2.0;

          _vMid.copy(secBridge.aPos).lerp(secBridge.bPos, flowPhase);
          _vMid.addScaledVector(_vRight, lat * pinch * 1.2 + sCurve);
          _vMid.y += vert * pinch * 0.5;

          bridgePosArr[i * 3] = _vMid.x;
          bridgePosArr[i * 3 + 1] = _vMid.y;
          bridgePosArr[i * 3 + 2] = _vMid.z;

          bridgeSizeArr[i] = (0.3 + secStrength * 0.5) * (1.15 - pinch * 0.3);
          bridgeAlphaArr[i] = Math.sin(flowPhase * Math.PI) * (0.24 + secStrength * 0.42);

          _colTmp.copy(_colHot).lerp(_colB, flowPhase);
          bridgeColArr[i * 3] = _colTmp.r;
          bridgeColArr[i * 3 + 1] = _colTmp.g;
          bridgeColArr[i * 3 + 2] = _colTmp.b;
        }
      }

      bridgeParticlesGeo.attributes.position.needsUpdate = true;
      bridgeParticlesGeo.attributes.aColor.needsUpdate = true;
      bridgeParticlesGeo.attributes.aSize.needsUpdate = true;
      bridgeParticlesGeo.attributes.aAlpha.needsUpdate = true;
    }

    const ringdownScaleMod =
      ringdownAmp > 0.005 ? 1.0 + Math.sin(ringdownTimer * 18.0) * ringdownAmp * 0.085 : 1.0;

    return {
      status: {
        enabled: bh2Interact && interactionEnabled,
        phase,
        separation,
        orbitalFreqHz:
          bh2Interact && interactionEnabled
            ? THREE.MathUtils.clamp(0.4 + gwAmp * 3.2, 0.2, 12.0)
            : 0,
        gwAmplitude: gwAmp,
        ringdownAmplitude: ringdownAmp,
        merged,
        activeMode: extraContext?.activeMode ?? 'independent',
        activeBlackHoleCount: extraContext?.activeBlackHoleCount ?? (bh2Interact ? 2 : 1),
        remnantStyle: extraContext?.remnantStyle ?? 'bh3',
        radiatedEnergyPct: lastRadiatedEnergyPct,
        lodSummary: extraContext?.lodSummary ?? 'LOD Đầy đủ',
        activePairLabel: extraContext?.activePairLabel ?? 'HĐ Trung tâm ↔ HĐ2',
      },
      ringdownScaleMod,
      coalescenceBridgeActive,
      mergerWorldPos: ringdownAmp > 0.08 ? ringdownCenter : null,
    };
  }

  function setPixelRatio(pr: number) {
    bridgeParticlesMat.uniforms.uPixelRatio.value = pr;
  }

  function dispose() {
    waveGeo.dispose();
    waveMat.dispose();
    bridgeGeo.dispose();
    bridgeMat.dispose();
    bridgeParticlesGeo.dispose();
    bridgeParticlesMat.dispose();
    scene.remove(rootGroup);
  }

  return {
    triggerMergerRingdown,
    resetRingdown,
    update,
    setPixelRatio,
    dispose,
  };
}

