import * as THREE from 'three';
import type {
  BinaryGravityRuntimeStatus,
  CinematicCameraConfig,
  CinematicCameraShotId,
  PlanetExplosionRuntimeStatus,
} from './types';

export const HeatShockwaveShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAspect: { value: 1.77 },
    uBlastUv: { value: new THREE.Vector2(0.5, 0.5) },
    uBlastActive: { value: 0.0 },
    uShockRadius: { value: 0.0 },
    uShockStrength: { value: 0.0 },
    uHeatStrength: { value: 0.0 },
    uMergerUv: { value: new THREE.Vector2(0.5, 0.5) },
    uMergerStrength: { value: 0.0 },
    uMergerRadius: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uBlastUv;
    uniform float uBlastActive;
    uniform float uShockRadius;
    uniform float uShockStrength;
    uniform float uHeatStrength;
    uniform vec2 uMergerUv;
    uniform float uMergerStrength;
    uniform float uMergerRadius;

    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      vec2 offset = vec2(0.0);

      if (uBlastActive > 0.01 && uShockRadius > 0.002) {
        vec2 diff = uv - uBlastUv;
        diff.x *= uAspect;
        float dist = length(diff);
        float refScale = max(uShockRadius / 0.18, 0.035);
        float maxRange = max(uShockRadius * 2.8, 0.025);
        if (dist < maxRange) {
          vec2 dir = dist > 0.0001 ? diff / dist : vec2(0.0);
          float ampScale = clamp(refScale, 0.28, 1.35);

          // Classic smooth expanding shockwave crest scaled proportionally to zoom
          float ringWidth = 0.062 * refScale;
          float rd = (dist - uShockRadius) / ringWidth;
          float ringMask = exp(-(rd * rd));
          float waveFreq = clamp(58.0 / refScale, 20.0, 140.0);
          float wavePush = sin((dist - uShockRadius) * waveFreq) * ringMask * uShockStrength;

          // Classic inner gravitational/pressure lensing pull scaled proportionally to zoom
          float lensWidth = 0.14 * refScale;
          float lp = (dist - uShockRadius * 0.65) / lensWidth;
          float lensPull = exp(-(lp * lp)) * uShockStrength * 0.42;
          offset += vec2(dir.x / uAspect, dir.y) * (wavePush * 0.022 - lensPull * 0.015) * ampScale;

          // Classic soft convective heat shimmer scaled proportionally to zoom (no hard edge cut)
          float hDist = dist / refScale;
          float heatMask = exp(-(hDist * hDist) * 13.5) * uHeatStrength;
          float hFreqA = clamp(38.0 / refScale, 14.0, 120.0);
          float hFreqB = clamp(29.0 / refScale, 12.0, 100.0);
          float hFreqC = clamp(36.0 / refScale, 14.0, 120.0);
          float hFreqD = clamp(31.0 / refScale, 12.0, 100.0);
          float heatX = sin(diff.y * hFreqA + uTime * 11.5) * cos(diff.x * hFreqB - uTime * 8.0);
          float heatY = cos(diff.x * hFreqC + uTime * 10.0) * sin(diff.y * hFreqD + uTime * 8.5);
          offset += vec2(heatX, heatY) * heatMask * 0.008 * ampScale;
        }
      }

      if (uMergerStrength > 0.01) {
        vec2 mDiff = uv - uMergerUv;
        mDiff.x *= uAspect;
        float mDist = length(mDiff);
        vec2 mDir = mDist > 0.0001 ? mDiff / mDist : vec2(0.0);
        float md = (mDist - uMergerRadius) / 0.085;
        float mMask = exp(-(md * md));
        float mRipple = sin((mDist - uMergerRadius) * 42.0 - uTime * 10.0) * mMask * uMergerStrength;
        offset += vec2(mDir.x / uAspect, mDir.y) * mRipple * 0.012;
      }

      // Subtle chromatic separation along strong shockwave crest
      float chroma = length(offset) * 0.52;
      if (chroma > 0.0002) {
        float r = texture2D(tDiffuse, clamp(uv + offset * 1.24, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, clamp(uv + offset, 0.001, 0.999)).g;
        float b = texture2D(tDiffuse, clamp(uv + offset * 0.78, 0.001, 0.999)).b;
        gl_FragColor = vec4(r, g, b, 1.0);
      } else {
        gl_FragColor = texture2D(tDiffuse, clamp(uv + offset, 0.001, 0.999));
      }
    }
  `,
};

export const CinematicDofShader = {
  uniforms: {
    tDiffuse: { value: null },
    uFocusUv: { value: new THREE.Vector2(0.5, 0.5) },
    uAperture: { value: 0.45 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uFocusUv;
    uniform float uAperture;
    uniform vec2 uTexelSize;

    varying vec2 vUv;

    void main() {
      vec2 diff = vUv - uFocusUv;
      float r = length(diff);
      float coc = smoothstep(0.18, 0.72, r) * uAperture * 3.2;
      if (coc < 0.08) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 stepUv = uTexelSize * coc;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.22;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( stepUv.x,  0.0), 0.001, 0.999)) * 0.13;
      sum += texture2D(tDiffuse, clamp(vUv + vec2(-stepUv.x,  0.0), 0.001, 0.999)) * 0.13;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( 0.0,  stepUv.y), 0.001, 0.999)) * 0.13;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( 0.0, -stepUv.y), 0.001, 0.999)) * 0.13;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( stepUv.x,  stepUv.y) * 0.72, 0.001, 0.999)) * 0.065;
      sum += texture2D(tDiffuse, clamp(vUv + vec2(-stepUv.x,  stepUv.y) * 0.72, 0.001, 0.999)) * 0.065;
      sum += texture2D(tDiffuse, clamp(vUv + vec2( stepUv.x, -stepUv.y) * 0.72, 0.001, 0.999)) * 0.065;
      sum += texture2D(tDiffuse, clamp(vUv + vec2(-stepUv.x, -stepUv.y) * 0.72, 0.001, 0.999)) * 0.065;
      gl_FragColor = sum;
    }
  `,
};

const _camDir = new THREE.Vector3();
const _camMid = new THREE.Vector3();
const _camSide = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function resolveAutoDirectorShot(
  expStatus: PlanetExplosionRuntimeStatus,
  binStatus: BinaryGravityRuntimeStatus,
): Exclude<CinematicCameraShotId, 'auto_director'> {
  if (binStatus.phase === 'coalescence' || binStatus.phase === 'ringdown') {
    return 'merger_direct';
  }
  if (expStatus.active) {
    if (expStatus.currentStage === 1) return 'planet_fracture';
    if (expStatus.currentStage === 2) return 'explosion_external';
    if (expStatus.currentStage === 3 || expStatus.currentStage === 4) return 'debris_follow';
  }
  if (binStatus.enabled) {
    return 'binary_orbit';
  }
  return 'panorama';
}

export function computeCinematicCameraGoal(
  shotId: CinematicCameraShotId,
  simElapsed: number,
  bh1Pos: THREE.Vector3,
  bh1Radius: number,
  bh2Active: boolean,
  bh2Pos: THREE.Vector3,
  planetPos: THREE.Vector3 | null,
  planetRadius: number,
  debrisPos: THREE.Vector3 | null,
  expStatus: PlanetExplosionRuntimeStatus,
  binStatus: BinaryGravityRuntimeStatus,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
) {
  const effectiveShot =
    shotId === 'auto_director' ? resolveAutoDirectorShot(expStatus, binStatus) : shotId;

  if (effectiveShot === 'planet_fracture' && planetPos) {
    outTarget.copy(planetPos);
    const orbitAng = 0.55;
    const dist = Math.max(planetRadius * 4.4 + 1.4, 2.8);
    outPos.set(
      planetPos.x + Math.cos(orbitAng) * dist,
      planetPos.y + dist * 0.34,
      planetPos.z + Math.sin(orbitAng) * dist,
    );
    return;
  }

  if (effectiveShot === 'explosion_external' && planetPos) {
    outTarget.copy(planetPos);
    const sweep = 0.72;
    const dist = Math.max(planetRadius * 14.5 + 8.5, 16.0);
    outPos.set(
      planetPos.x + Math.cos(sweep) * dist,
      planetPos.y + dist * 0.38,
      planetPos.z + Math.sin(sweep) * dist,
    );
    return;
  }

  if (effectiveShot === 'debris_follow' && (debrisPos || planetPos)) {
    const focus = debrisPos ?? planetPos!;
    outTarget.copy(focus).lerp(bh1Pos, 0.25);
    _camDir.copy(focus).sub(bh1Pos);
    if (_camDir.lengthSq() < 0.2) _camDir.set(0, 0, 1);
    _camDir.normalize();
    _camSide.crossVectors(_camDir, _up).normalize();
    outPos
      .copy(focus)
      .addScaledVector(_camDir, 7.5)
      .addScaledVector(_camSide, 6.2)
      .addScaledVector(_up, 3.8);
    return;
  }

  if (effectiveShot === 'binary_orbit') {
    if (bh2Active) {
      _camMid.copy(bh1Pos).lerp(bh2Pos, 0.5);
      const sep = bh1Pos.distanceTo(bh2Pos);
      const dist = Math.max(sep * 1.45 + 16.0, 32.0);
      const ang = -0.35;
      outTarget.copy(_camMid);
      outPos.set(
        _camMid.x + Math.cos(ang) * dist,
        _camMid.y + dist * 0.52,
        _camMid.z + Math.sin(ang) * dist,
      );
    } else {
      outTarget.copy(bh1Pos);
      const ang = -0.35;
      outPos.set(bh1Pos.x + Math.cos(ang) * 32, bh1Pos.y + 15, bh1Pos.z + Math.sin(ang) * 32);
    }
    return;
  }

  if (effectiveShot === 'merger_direct') {
    if (bh2Active) {
      _camMid.copy(bh1Pos).lerp(bh2Pos, 0.5);
      _camDir.copy(bh2Pos).sub(bh1Pos);
      if (_camDir.lengthSq() < 0.05) _camDir.set(1, 0, 0);
      _camDir.normalize();
      _camSide.crossVectors(_camDir, _up).normalize();
      const dist = Math.max(bh1Pos.distanceTo(bh2Pos) * 1.15 + 14.0, bh1Radius * 7.0);
      outTarget.copy(_camMid);
      outPos
        .copy(_camMid)
        .addScaledVector(_camSide, dist)
        .addScaledVector(_up, dist * 0.28);
    } else {
      outTarget.copy(bh1Pos);
      outPos.set(bh1Pos.x - 4.0, bh1Pos.y + 4.8, bh1Pos.z + Math.max(16.0, bh1Radius * 6.5));
    }
    return;
  }

  // Default: 'panorama' (wide cinematic view of both BHs and planet system)
  if (bh2Active) {
    _camMid.copy(bh1Pos).lerp(bh2Pos, 0.4);
  } else {
    _camMid.copy(bh1Pos);
  }
  if (planetPos) {
    _camMid.lerp(planetPos, 0.15);
  }
  const sep = bh2Active ? bh1Pos.distanceTo(bh2Pos) : 18.0;
  const panDist = Math.max(46.0, sep * 1.55);
  const panAng = -0.35;
  outTarget.copy(_camMid);
  outPos.set(
    _camMid.x + Math.cos(panAng) * panDist,
    _camMid.y + panDist * 0.36,
    _camMid.z + Math.sin(panAng) * panDist,
  );
}

export function projectWorldToUv(
  worldPos: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  outUv: THREE.Vector2,
  tmpVec: THREE.Vector3,
): boolean {
  tmpVec.copy(worldPos).project(camera);
  outUv.set(tmpVec.x * 0.5 + 0.5, tmpVec.y * 0.5 + 0.5);
  return tmpVec.z >= -1 && tmpVec.z <= 1;
}

export function applyCinematicCameraShake(
  camCfg: CinematicCameraConfig,
  shakeAmplitude: number,
  simElapsed: number,
  camera: THREE.PerspectiveCamera,
) {
  if (!camCfg.cameraShakeEnabled || shakeAmplitude <= 0.002) return;
  const amp = shakeAmplitude * camCfg.cameraShakeIntensity * 0.28;
  camera.position.x += Math.sin(simElapsed * 43.0) * amp;
  camera.position.y += Math.cos(simElapsed * 51.0 + 1.3) * amp * 0.8;
  camera.position.z += Math.sin(simElapsed * 37.0 + 2.4) * amp * 0.6;
}
