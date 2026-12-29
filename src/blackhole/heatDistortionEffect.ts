// heatDistortionEffect.ts — Standalone WebGL Heat & Shockwave Distortion module
import * as THREE from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export type HeatEasingMode =
  | 'powerOut14' // Mặc định gốc: (1 - t)^1.4
  | 'linear'
  | 'easeOutQuad'
  | 'easeOutCubic'
  | 'smoothstep';

export interface HeatDistortionConfig {
  /** Bật/tắt toàn bộ pass biến dạng nhiệt */
  enabled: boolean;
  /** Tốc độ trôi thời gian tổng thể của shader */
  speed: number;
  /** Tốc độ gợn sóng nhiệt đối lưu (1.0 = khớp gốc) */
  heatWaveSpeed: number;
  /** Tốc độ lan vòng sóng xung kích khi dùng triggerBlast() */
  shockwaveSpeed: number;
  /** Tốc độ gợn sóng hợp nhất (merger ripple) */
  mergerRippleSpeed: number;
  /** Độ trễ (giây) trước khi hiệu ứng nổ/hợp nhất bắt đầu sau khi gọi trigger */
  delaySeconds: number;
  /** Biên độ biến dạng nhiệt (gốc: 0.0055) */
  heatAmplitude: number;
  /** Biên độ đẩy vòng xung kích (gốc: 0.016) */
  shockAmplitude: number;
  /** Biên độ gợn sóng hợp nhất (gốc: 0.012) */
  mergerAmplitude: number;
  /** Hệ số loang vùng nhiệt exp(-dist² * falloff) (gốc: 16.0) */
  heatZoneFalloff: number;
  /** Độ dày vòng sóng xung kích (gốc: 0.055) */
  ringWidth: number;
  /** Độ dày vòng sóng hợp nhất (gốc: 0.085) */
  mergerRingWidth: number;
  /** Hệ số tán sắc sắc sai RGB theo biên độ (gốc: 0.45) */
  chromaSeparation: number;
  /** Ngưỡng tối thiểu để tách 3 kênh màu RGB, tiết kiệm 2 texture fetch/pixel (gốc: 0.0002) */
  chromaThreshold: number;
  /** Kiểu easing suy giảm cường độ xung nhiệt/sóng */
  easing: HeatEasingMode;
  /** Góc xoay trục méo trong không gian UV (radian, 0 = không xoay) */
  distortionAxisAngleRad: number;
  /** Tỉ lệ trục ngang / dọc của vector méo (1, 1 = mặc định gốc) */
  axisScaleX: number;
  axisScaleY: number;
  /** Quan sát zoom xa: hệ số quy đổi bán kính thế giới → UV (gốc: 1.15) */
  zoomRadiusScale: number;
  /** Bán kính vòng xung kích tối thiểu/tối đa trên màn hình (gốc: 0.02..1.2) */
  minShockRadius: number;
  maxShockRadius: number;
  /** Khoảng cách camera tối thiểu để tránh chia gần 0 (gốc: 1.0) */
  minCameraDistance: number;
  /** Suy giảm thêm khi zoom rất xa (0 = giữ nguyên hành vi gốc, >0 = mờ dần theo khoảng cách) */
  farZoomAttenuation: number;
  /** Tối ưu hiệu năng: giới hạn delta mỗi frame (gốc: 0.08s) */
  maxDeltaSeconds: number;
  /** Tối ưu hiệu năng: giới hạn DPR (gốc: low=1.0, medium_high=1.5, high=1.75, ultra=2.0) */
  pixelRatioCap: number;
  /** Tối ưu hiệu năng: tự tắt pass nếu phát hiện Software WebGL */
  skipOnSoftwareGl: boolean;
}

export const DEFAULT_HEAT_DISTORTION_CONFIG: HeatDistortionConfig = {
  enabled: true,
  speed: 1.0,
  heatWaveSpeed: 1.0,
  shockwaveSpeed: 1.0,
  mergerRippleSpeed: 1.0,
  delaySeconds: 0.0,
  heatAmplitude: 0.0055,
  shockAmplitude: 0.016,
  mergerAmplitude: 0.012,
  heatZoneFalloff: 16.0,
  ringWidth: 0.055,
  mergerRingWidth: 0.085,
  chromaSeparation: 0.45,
  chromaThreshold: 0.0002,
  easing: 'powerOut14',
  distortionAxisAngleRad: 0.0,
  axisScaleX: 1.0,
  axisScaleY: 1.0,
  zoomRadiusScale: 1.15,
  minShockRadius: 0.02,
  maxShockRadius: 1.2,
  minCameraDistance: 1.0,
  farZoomAttenuation: 0.0,
  maxDeltaSeconds: 0.08,
  pixelRatioCap: 1.5,
  skipOnSoftwareGl: true,
};

/** Shader gốc trích xuất từ src/blackhole/cinematicPostFx.ts (HeatShockwaveShader) */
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
    // Uniform cấu hình mở rộng (giá trị mặc định khớp 100% shader gốc)
    uHeatWaveSpeed: { value: 1.0 },
    uMergerRippleSpeed: { value: 1.0 },
    uHeatAmplitude: { value: 0.0055 },
    uShockAmplitude: { value: 0.016 },
    uMergerAmplitude: { value: 0.012 },
    uHeatZoneFalloff: { value: 16.0 },
    uRingWidth: { value: 0.055 },
    uMergerRingWidth: { value: 0.085 },
    uChromaSeparation: { value: 0.45 },
    uChromaThreshold: { value: 0.0002 },
    uAxisRotCos: { value: 1.0 },
    uAxisRotSin: { value: 0.0 },
    uAxisScale: { value: new THREE.Vector2(1.0, 1.0) },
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

    uniform float uHeatWaveSpeed;
    uniform float uMergerRippleSpeed;
    uniform float uHeatAmplitude;
    uniform float uShockAmplitude;
    uniform float uMergerAmplitude;
    uniform float uHeatZoneFalloff;
    uniform float uRingWidth;
    uniform float uMergerRingWidth;
    uniform float uChromaSeparation;
    uniform float uChromaThreshold;
    uniform float uAxisRotCos;
    uniform float uAxisRotSin;
    uniform vec2 uAxisScale;

    varying vec2 vUv;

    vec3 sanitizeColor(vec3 c) {
      return vec3(
        c.r >= 0.0 ? min(c.r, 8.0) : 0.0,
        c.g >= 0.0 ? min(c.g, 8.0) : 0.0,
        c.b >= 0.0 ? min(c.b, 8.0) : 0.0
      );
    }

    void main() {
      vec2 uv = vUv;
      vec2 offset = vec2(0.0);
      float safeAspect = max(0.01, uAspect);

      if (uBlastActive > 0.01 && uShockRadius > 0.002) {
        vec2 diff = uv - uBlastUv;
        diff.x *= safeAspect;
        float dist = length(diff);
        vec2 dir = dist > 0.0001 ? diff / dist : vec2(0.0);

        // Sóng xung kích khúc xạ lan rộng (dùng rd*rd thay pow(x,2.0) tránh NaN gây chớp đen)
        float rd = (dist - uShockRadius) / max(0.005, uRingWidth);
        float ringMask = exp(-(rd * rd));
        float wavePush = sin((dist - uShockRadius) * 65.0) * ringMask * uShockStrength;
        offset += vec2(dir.x / safeAspect, dir.y) * wavePush * uShockAmplitude;

        // Biến dạng nhiệt đối lưu trong vùng tâm nổ (convective heat shimmer)
        float heatMask = exp(-dist * dist * uHeatZoneFalloff) * uHeatStrength;
        float tHeat = uTime * uHeatWaveSpeed;
        float heatX = sin(uv.y * 58.0 + tHeat * 11.0) * cos(uv.x * 43.0 - tHeat * 7.5);
        float heatY = cos(uv.x * 52.0 + tHeat * 9.5) * sin(uv.y * 47.0 + tHeat * 8.2);
        offset += vec2(heatX, heatY) * heatMask * uHeatAmplitude;
      }

      if (uMergerStrength > 0.01) {
        vec2 mDiff = uv - uMergerUv;
        mDiff.x *= safeAspect;
        float mDist = length(mDiff);
        vec2 mDir = mDist > 0.0001 ? mDiff / mDist : vec2(0.0);
        float md = (mDist - uMergerRadius) / max(0.005, uMergerRingWidth);
        float mMask = exp(-(md * md));
        float mRipple = sin((mDist - uMergerRadius) * 42.0 - uTime * 10.0 * uMergerRippleSpeed) * mMask * uMergerStrength;
        offset += vec2(mDir.x / safeAspect, mDir.y) * mRipple * uMergerAmplitude;
      }

      // Xoay / co giãn trục biến dạng nếu cấu hình khác mặc định
      if (uAxisRotSin != 0.0 || uAxisScale.x != 1.0 || uAxisScale.y != 1.0) {
        vec2 scaled = offset * uAxisScale;
        offset = vec2(
          scaled.x * uAxisRotCos - scaled.y * uAxisRotSin,
          scaled.x * uAxisRotSin + scaled.y * uAxisRotCos
        );
      }

      // Chặn biên offset tránh UV NaN/vượt khung làm nháy đen toàn màn hình
      offset = clamp(offset, vec2(-0.08), vec2(0.08));

      // Tách sắc sai RGB nhẹ ở rìa sóng mạnh (nhánh tối ưu tránh 2 texture fetch khi yếu)
      float chroma = length(offset) * uChromaSeparation;
      if (chroma > uChromaThreshold) {
        float r = texture2D(tDiffuse, clamp(uv + offset * 1.18, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, clamp(uv + offset, 0.001, 0.999)).g;
        float b = texture2D(tDiffuse, clamp(uv + offset * 0.82, 0.001, 0.999)).b;
        gl_FragColor = vec4(sanitizeColor(vec3(r, g, b)), 1.0);
      } else {
        vec4 base = texture2D(tDiffuse, clamp(uv + offset, 0.001, 0.999));
        gl_FragColor = vec4(sanitizeColor(base.rgb), clamp(base.a, 0.0, 1.0));
      }
    }
  `,
};

/** Chiếu vị trí 3D thế giới sang UV màn hình [0..1] (trích từ cinematicPostFx.ts) */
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

export function evalHeatEasing(progress: number, mode: HeatEasingMode): number {
  const t = THREE.MathUtils.clamp(progress, 0, 1);
  const inv = 1 - t;
  switch (mode) {
    case 'linear':
      return inv;
    case 'easeOutQuad':
      return inv * inv;
    case 'easeOutCubic':
      return inv * inv * inv;
    case 'smoothstep':
      return 1 - t * t * (3 - 2 * t);
    case 'powerOut14':
    default:
      return Math.pow(inv, 1.4);
  }
}

export interface HeatDistortionExternalInput {
  camera: THREE.PerspectiveCamera;
  /** Tuỳ chọn: điều khiển trực tiếp nguồn nhiệt/xung kích từ bên ngoài */
  blastWorldPos?: THREE.Vector3 | null;
  shockwaveWorldRadius?: number;
  shockwaveProgress?: number;
  heatStrength?: number;
  explosionIntensity?: number;
  /** Tuỳ chọn: điều khiển trực tiếp sóng hợp nhất (merger ringdown) */
  mergerWorldPos?: THREE.Vector3 | null;
  ringdownAmplitude?: number;
}

export interface HeatDistortionController {
  pass: ShaderPass;
  isSupported: boolean;
  update(rawDeltaSeconds: number, input: HeatDistortionExternalInput): void;
  /** Kích hoạt xung nhiệt + sóng xung kích tự động trên một đối tượng 3D bất kỳ */
  triggerBlast(
    target: THREE.Vector3 | THREE.Object3D,
    options?: {
      duration?: number;
      baseRadius?: number;
      maxRadiusScale?: number;
      intensity?: number;
      delaySeconds?: number;
    },
  ): void;
  /** Kích hoạt sóng gợn hợp nhất tự động trên một đối tượng 3D bất kỳ */
  triggerMerger(
    target: THREE.Vector3 | THREE.Object3D,
    options?: {
      duration?: number;
      intensity?: number;
      delaySeconds?: number;
    },
  ): void;
  resize(width: number, height: number, renderer?: THREE.WebGLRenderer, composer?: EffectComposer): void;
  setConfig(patch: Partial<HeatDistortionConfig>): void;
  setEnabled(enabled: boolean): void;
  reset(): void;
  dispose(): void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function createHeatDistortionEffect(
  composer: EffectComposer,
  initialWidth: number,
  initialHeight: number,
  userConfig: Partial<HeatDistortionConfig> = {},
): HeatDistortionController {
  let cfg: HeatDistortionConfig = { ...DEFAULT_HEAT_DISTORTION_CONFIG, ...userConfig };
  const isSoftwareGl = cfg.skipOnSoftwareGl ? detectSoftwareWebGL() : false;

  const pass = new ShaderPass(HeatShockwaveShader);
  composer.addPass(pass);

  // Scratch vectors dùng lại mỗi frame (không tạo garbage)
  const _tmpProj = new THREE.Vector3();
  const _blastWorld = new THREE.Vector3();
  const _mergerWorld = new THREE.Vector3();

  let elapsed = 0;

  // Trạng thái xung tự động khi dùng triggerBlast / triggerMerger
  let autoBlastActive = false;
  let autoBlastAge = 0;
  let autoBlastDelay = 0;
  let autoBlastDuration = 2.6;
  let autoBlastBaseRadius = 1.0;
  let autoBlastMaxRadiusScale = 18.0;
  let autoBlastIntensity = 1.0;
  let autoBlastTargetObj: THREE.Object3D | null = null;

  let autoMergerActive = false;
  let autoMergerAge = 0;
  let autoMergerDelay = 0;
  let autoMergerDuration = 2.8;
  let autoMergerIntensity = 1.0;
  let autoMergerTargetObj: THREE.Object3D | null = null;

  const syncUniformConfig = () => {
    const u = pass.uniforms;
    u.uHeatWaveSpeed.value = cfg.heatWaveSpeed;
    u.uMergerRippleSpeed.value = cfg.mergerRippleSpeed;
    u.uHeatAmplitude.value = cfg.heatAmplitude;
    u.uShockAmplitude.value = cfg.shockAmplitude;
    u.uMergerAmplitude.value = cfg.mergerAmplitude;
    u.uHeatZoneFalloff.value = cfg.heatZoneFalloff;
    u.uRingWidth.value = cfg.ringWidth;
    u.uMergerRingWidth.value = cfg.mergerRingWidth;
    u.uChromaSeparation.value = cfg.chromaSeparation;
    u.uChromaThreshold.value = cfg.chromaThreshold;
    u.uAxisRotCos.value = Math.cos(cfg.distortionAxisAngleRad);
    u.uAxisRotSin.value = Math.sin(cfg.distortionAxisAngleRad);
    (u.uAxisScale.value as THREE.Vector2).set(cfg.axisScaleX, cfg.axisScaleY);
    pass.enabled = cfg.enabled && !isSoftwareGl;
  };

  syncUniformConfig();
  pass.uniforms.uAspect.value = initialWidth / Math.max(1, initialHeight);

  const computeZoomAttenuation = (camDist: number): number => {
    if (cfg.farZoomAttenuation <= 0) return 1.0;
    return 1.0 / (1.0 + Math.max(0, camDist - cfg.minCameraDistance) * cfg.farZoomAttenuation);
  };

  return {
    pass,
    isSupported: !isSoftwareGl,

    update(rawDeltaSeconds: number, input: HeatDistortionExternalInput) {
      if (!pass.enabled) return;

      // Clamp delta giống dự án gốc (<= 0.08s) để chống giật khi đổi tab
      const dt = Math.min(Math.max(0, rawDeltaSeconds), cfg.maxDeltaSeconds);
      elapsed += dt * cfg.speed;
      pass.uniforms.uTime.value = elapsed;

      const u = pass.uniforms;

      // 1) Nguồn biến dạng nhiệt & sóng xung kích (ưu tiên input ngoài, fallback trigger tự động)
      let blastPos: THREE.Vector3 | null = input.blastWorldPos ?? null;
      let shockRadiusWorld = input.shockwaveWorldRadius ?? 0;
      let shockProgress = input.shockwaveProgress ?? 0;
      let heatStrength = input.heatStrength ?? 0;
      let expIntensity = input.explosionIntensity ?? 1.0;

      if (!blastPos && autoBlastActive) {
        autoBlastAge += dt * cfg.speed;
        const activeAge = autoBlastAge - autoBlastDelay;
        if (activeAge >= autoBlastDuration) {
          autoBlastActive = false;
        } else if (activeAge >= 0) {
          if (autoBlastTargetObj) {
            autoBlastTargetObj.getWorldPosition(_blastWorld);
          }
          blastPos = _blastWorld;
          const p = THREE.MathUtils.clamp(activeAge / Math.max(0.05, autoBlastDuration), 0, 1);
          const swT = THREE.MathUtils.clamp(p * cfg.shockwaveSpeed, 0, 1);
          shockProgress = swT;
          shockRadiusWorld = autoBlastBaseRadius * (1.2 + swT * autoBlastMaxRadiusScale * autoBlastIntensity);
          heatStrength = evalHeatEasing(p, cfg.easing) * autoBlastIntensity;
          expIntensity = autoBlastIntensity;
        }
      }

      if (blastPos) {
        const vis = projectWorldToUv(blastPos, input.camera, u.uBlastUv.value as THREE.Vector2, _tmpProj);
        const camD = Math.max(cfg.minCameraDistance, blastPos.distanceTo(input.camera.position));
        const zoomAtt = computeZoomAttenuation(camD);

        u.uBlastActive.value = vis ? 1.0 : 0.0;
        u.uShockRadius.value = THREE.MathUtils.clamp(
          (shockRadiusWorld / camD) * cfg.zoomRadiusScale,
          cfg.minShockRadius,
          cfg.maxShockRadius,
        );
        u.uShockStrength.value =
          shockProgress > 0 && shockProgress < 0.96
            ? evalHeatEasing(shockProgress, 'linear') * 1.25 * expIntensity * zoomAtt
            : 0.0;
        u.uHeatStrength.value = heatStrength * zoomAtt;
      } else {
        u.uBlastActive.value = 0.0;
      }

      // 2) Nguồn gợn sóng hợp nhất (merger ringdown)
      let mergerPos: THREE.Vector3 | null = input.mergerWorldPos ?? null;
      let ringdownAmp = input.ringdownAmplitude ?? 0;

      if (!mergerPos && autoMergerActive) {
        autoMergerAge += dt * cfg.speed;
        const activeAge = autoMergerAge - autoMergerDelay;
        if (activeAge >= autoMergerDuration) {
          autoMergerActive = false;
        } else if (activeAge >= 0) {
          if (autoMergerTargetObj) {
            autoMergerTargetObj.getWorldPosition(_mergerWorld);
          }
          mergerPos = _mergerWorld;
          const p = THREE.MathUtils.clamp(activeAge / Math.max(0.05, autoMergerDuration), 0, 1);
          ringdownAmp = evalHeatEasing(p, cfg.easing) * autoMergerIntensity;
        }
      }

      if (mergerPos && ringdownAmp > 0.04) {
        const mVis = projectWorldToUv(mergerPos, input.camera, u.uMergerUv.value as THREE.Vector2, _tmpProj);
        const camD = Math.max(cfg.minCameraDistance, mergerPos.distanceTo(input.camera.position));
        const zoomAtt = computeZoomAttenuation(camD);
        u.uMergerStrength.value = mVis ? ringdownAmp * 1.15 * zoomAtt : 0.0;
        u.uMergerRadius.value = THREE.MathUtils.clamp((1.0 - ringdownAmp) * 0.95, 0.04, 1.1);
      } else {
        u.uMergerStrength.value = 0.0;
      }
    },

    triggerBlast(target, options = {}) {
      if (target instanceof THREE.Object3D) {
        autoBlastTargetObj = target;
        target.getWorldPosition(_blastWorld);
      } else {
        autoBlastTargetObj = null;
        _blastWorld.copy(target);
      }
      autoBlastActive = true;
      autoBlastAge = 0;
      autoBlastDelay = options.delaySeconds ?? cfg.delaySeconds;
      autoBlastDuration = options.duration ?? 2.6;
      autoBlastBaseRadius = options.baseRadius ?? 1.0;
      autoBlastMaxRadiusScale = options.maxRadiusScale ?? 18.0;
      autoBlastIntensity = options.intensity ?? 1.0;
    },

    triggerMerger(target, options = {}) {
      if (target instanceof THREE.Object3D) {
        autoMergerTargetObj = target;
        target.getWorldPosition(_mergerWorld);
      } else {
        autoMergerTargetObj = null;
        _mergerWorld.copy(target);
      }
      autoMergerActive = true;
      autoMergerAge = 0;
      autoMergerDelay = options.delaySeconds ?? cfg.delaySeconds;
      autoMergerDuration = options.duration ?? 2.8;
      autoMergerIntensity = options.intensity ?? 1.0;
    },

    resize(width: number, height: number, renderer?: THREE.WebGLRenderer, targetComposer?: EffectComposer) {
      const safeW = Math.max(1, width);
      const safeH = Math.max(1, height);
      pass.uniforms.uAspect.value = safeW / safeH;
      if (renderer) {
        const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.pixelRatioCap);
        renderer.setPixelRatio(pr);
        renderer.setSize(safeW, safeH);
      }
      targetComposer?.setSize(safeW, safeH);
    },

    setConfig(patch: Partial<HeatDistortionConfig>) {
      cfg = { ...cfg, ...patch };
      syncUniformConfig();
    },

    setEnabled(enabled: boolean) {
      cfg.enabled = enabled;
      pass.enabled = enabled && !isSoftwareGl;
    },

    reset() {
      autoBlastActive = false;
      autoMergerActive = false;
      autoBlastTargetObj = null;
      autoMergerTargetObj = null;
      pass.uniforms.uBlastActive.value = 0.0;
      pass.uniforms.uShockStrength.value = 0.0;
      pass.uniforms.uHeatStrength.value = 0.0;
      pass.uniforms.uMergerStrength.value = 0.0;
    },

    dispose() {
      autoBlastTargetObj = null;
      autoMergerTargetObj = null;
      pass.dispose();
    },
  };
}
