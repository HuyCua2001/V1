import * as THREE from 'three';
import type { PlayerExhaustStyleId } from './types';

export interface PlayerExhaustStyleOption {
  id: PlayerExhaustStyleId;
  label: string;
  shortLabel: string;
  swatchHex: string;
  coreHex: string;
  index: number;
  widthScale: number;
  lengthScale: number;
  tintOverride: boolean;
}

export const PLAYER_EXHAUST_STYLE_OPTIONS: ReadonlyArray<PlayerExhaustStyleOption> = [
  {
    id: 'classic',
    label: 'Nguyên bản (Mach Plasma)',
    shortLabel: 'Nguyên bản',
    swatchHex: '#38bdf8',
    coreHex: '#e0f2fe',
    index: 0,
    widthScale: 1.0,
    lengthScale: 1.0,
    tintOverride: false,
  },
  {
    id: 'crimson_neon_slit',
    label: 'LED Đỏ Đôi (Khe hẹp)',
    shortLabel: 'LED Đỏ Đôi',
    swatchHex: '#ff2346',
    coreHex: '#ff8da1',
    index: 1,
    widthScale: 0.72,
    lengthScale: 1.38,
    tintOverride: true,
  },
  {
    id: 'ion_ribbon',
    label: 'Dải Ion Mảnh (Laser)',
    shortLabel: 'Dải Ion',
    swatchHex: '#22d3ee',
    coreHex: '#ecfeff',
    index: 2,
    widthScale: 0.68,
    lengthScale: 1.42,
    tintOverride: true,
  },
  {
    id: 'solar_plasma',
    label: 'Plasma Vàng (Nhiệt cao)',
    shortLabel: 'Plasma Vàng',
    swatchHex: '#f59e0b',
    coreHex: '#fef3c7',
    index: 3,
    widthScale: 1.12,
    lengthScale: 1.18,
    tintOverride: true,
  },
  {
    id: 'void_quantum',
    label: 'Lượng Tử Tím (Vòng pha)',
    shortLabel: 'Lượng Tử',
    swatchHex: '#a855f7',
    coreHex: '#f3e8ff',
    index: 4,
    widthScale: 0.96,
    lengthScale: 1.28,
    tintOverride: true,
  },
  {
    id: 'emerald_grid',
    label: 'Lưới Photon Lục (Cyber)',
    shortLabel: 'Photon Lục',
    swatchHex: '#10b981',
    coreHex: '#d1fae5',
    index: 5,
    widthScale: 0.84,
    lengthScale: 1.26,
    tintOverride: true,
  },
];

export function getPlayerExhaustStyleOption(
  id: PlayerExhaustStyleId | undefined | null,
): PlayerExhaustStyleOption {
  if (!id) return PLAYER_EXHAUST_STYLE_OPTIONS[0];
  return (
    PLAYER_EXHAUST_STYLE_OPTIONS.find((opt) => opt.id === id) ??
    PLAYER_EXHAUST_STYLE_OPTIONS[0]
  );
}

export interface RearNeonSlitRigConfig {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  slitHeight: number;
  slitThickness: number;
  baseJetLength: number;
  maxJetLength: number;
  intensityMult?: number;
}

export interface RearNeonSlitRig {
  group: THREE.Group;
  update: (params: {
    time: number;
    speedFrac: number;
    boosting: boolean;
    brightness: number;
    styleId: PlayerExhaustStyleId | undefined;
    visible: boolean;
  }) => void;
  dispose: () => void;
}

/**
 * Dual vertical rear LED-neon slit strips mounted symmetrically on the stern of the player ship.
 * Produces crisp, zero-bleed high-tech crimson LED jet ribbons that stay sleek at idle,
 * stretch into long glowing trails past an acceleration threshold, and fade smoothly
 * toward the tip rather than staying uniformly bright.
 */
export function createRearNeonSlitRig(cfg: RearNeonSlitRigConfig): RearNeonSlitRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const slitBarGeo = new THREE.BoxGeometry(cfg.slitThickness, cfg.slitHeight, 0.055);
  const housingGeo = new THREE.BoxGeometry(cfg.slitThickness * 2.15, cfg.slitHeight * 1.12, 0.085);
  geos.push(slitBarGeo, housingGeo);

  // Vertical tapered ribbon extending backward along -Z from the emitter strip (uv.x: 0 at slit -> 1 at tail)
  const ribbonGeo = new THREE.PlaneGeometry(1.0, cfg.slitHeight * 0.96, 20, 4);
  const posAttr = ribbonGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i); // -0.5 .. +0.5
    const t = px + 0.5; // 0 at slit root, 1 at tail tip
    const py = posAttr.getY(i);
    // Slight inward sleek taper near the far tail so the LED jet stays needle-sharp
    const taper = 1.0 - t * 0.42;
    posAttr.setXYZ(i, 0, py * taper, -t);
  }
  ribbonGeo.computeVertexNormals();
  geos.push(ribbonGeo);

  // Thin glowing vertical emitter bar material (crisp LED red, zero muddy bleed)
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.85,
    roughness: 0.35,
  });
  const emitterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0.9 },
      uAccent: { value: new THREE.Color('#ff1f44') },
      uCore: { value: new THREE.Color('#ff8ea3') },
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
      uniform float uPower;
      uniform vec3 uAccent;
      uniform vec3 uCore;
      varying vec2 vUv;
      void main() {
        // Sharp vertical LED core with crisp thin dark bezel edge
        float edgeX = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-edgeX * edgeX * 6.5);
        float tip = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float scan = 0.88 + 0.12 * sin(vUv.y * 28.0 - uTime * 9.0);
        vec3 col = mix(uAccent * 1.15, uCore * 1.38, core * 0.78) * scan * (0.95 + uPower * 0.42);
        col = col / (1.0 + col * 0.16);
        col = min(col, vec3(1.48));
        gl_FragColor = vec4(col * tip, tip * clamp(0.86 + uPower * 0.18, 0.55, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // High-tech non-bleeding LED-neon narrow slit jet shader with progressive tail fadeout
  const jetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0.0 },
      uPower: { value: 1.0 },
      uEmphasis: { value: 1.0 },
      uColorOuter: { value: new THREE.Color('#ff1740') },
      uColorCore: { value: new THREE.Color('#ff95a8') },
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
      uniform float uSpeed;
      uniform float uPower;
      uniform float uEmphasis;
      uniform vec3 uColorOuter;
      uniform vec3 uColorCore;

      varying vec2 vUv;

      void main() {
        // along: 0 right at the red LED emitter strip, 1 at far fading tail
        float along = clamp(vUv.x, 0.0, 1.0);
        // across: -1..1 vertically across the narrow slit ribbon
        float across = abs(vUv.y - 0.5) * 2.0;

        // Sharp LED-neon height envelope (razor clean, never fuzzy/bleeding)
        float slitMask = smoothstep(1.0, 0.58, across);
        float innerCore = pow(max(1.0 - across, 1e-4), 3.2);

        // Crisp vertical root anchor fading smoothly down a long glowing tail (NOT uniform brightness!)
        float rootLock = smoothstep(0.0, 0.012, along);
        float tailFade = pow(max(1.0 - along, 1e-4), mix(1.92, 1.48, clamp(uSpeed, 0.0, 1.0)));

        // Sharp crisp digital scanline pulses & fast energy dashes racing backward from the LED strip toward the tip
        float scanA = 0.86 + 0.14 * sin(along * 32.0 - uTime * (18.0 + uSpeed * 22.0));
        float packet = pow(max(0.5 + 0.5 * sin(along * 11.5 - uTime * (12.0 + uSpeed * 16.0)), 1e-4), 3.6) * smoothstep(0.95, 0.06, along);
        float microDash = pow(max(0.5 + 0.5 * cos(along * 26.0 - uTime * (20.0 + uSpeed * 24.0)), 1e-4), 6.0) * smoothstep(0.85, 0.04, along);

        // Razor-sharp narrow bright LED filament right down the middle of the vertical slit
        float razorLine = exp(-across * across * 18.0) * (0.85 + 0.15 * scanA);

        vec3 ledColor = mix(uColorOuter * 1.22, uColorCore * 1.38, clamp(innerCore * 0.52 + razorLine * 0.48 + (1.0 - along) * 0.22 + microDash * 0.35, 0.0, 1.0));
        float radiance = (0.98 + packet * 0.58 + microDash * 0.45 + (1.0 - along) * 0.65) * scanA * (0.78 + uPower * 0.54) * uEmphasis;
        vec3 col = ledColor * radiance;

        // Tight soft-shoulder rolloff gives vivid high-tech neon LED brightness with ZERO muddy color bleed
        col = col / (1.0 + col * 0.18);
        col = min(col, vec3(1.48));

        float alpha = rootLock * tailFade * slitMask * (0.68 + innerCore * 0.32 + packet * 0.24 + microDash * 0.18) * clamp(0.58 + uPower * 0.62, 0.4, 1.42) * uEmphasis;
        alpha = clamp(alpha, 0.0, 0.98);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  // Subtle narrow horizontal companion fin so the rear slit reads nicely from exact rear 0-degree view
  const rearFinGeo = new THREE.PlaneGeometry(1.0, cfg.slitThickness * 2.4, 16, 2);
  const rfPos = rearFinGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rfPos.count; i++) {
    const px = rfPos.getX(i);
    const t = px + 0.5;
    const py = rfPos.getY(i);
    rfPos.setXYZ(i, py * (1.0 - t * 0.5), 0, -t);
  }
  rearFinGeo.computeVertexNormals();
  geos.push(rearFinGeo);

  mats.push(housingMat, emitterMat, jetMat);

  const jetMeshes: THREE.Mesh[] = [];
  const finMeshes: THREE.Mesh[] = [];

  for (const sx of [-1, 1]) {
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(sx * cfg.offsetX, cfg.offsetY, cfg.offsetZ + 0.02);
    group.add(housing);

    const bar = new THREE.Mesh(slitBarGeo, emitterMat);
    bar.position.set(sx * cfg.offsetX, cfg.offsetY, cfg.offsetZ - 0.012);
    group.add(bar);

    // Primary vertical neon LED slit trail
    const jet = new THREE.Mesh(ribbonGeo, jetMat);
    jet.position.set(sx * cfg.offsetX, cfg.offsetY, cfg.offsetZ - 0.03);
    jet.scale.set(1, 1, cfg.baseJetLength);
    jet.renderOrder = 18;
    group.add(jet);
    jetMeshes.push(jet);

    // Thin horizontal bisecting plane (creates sleek crisp '+' cross-visibility from dead behind)
    const fin = new THREE.Mesh(rearFinGeo, jetMat);
    fin.position.set(sx * cfg.offsetX, cfg.offsetY, cfg.offsetZ - 0.03);
    fin.scale.set(1, 1, cfg.baseJetLength * 0.85);
    fin.renderOrder = 18;
    group.add(fin);
    finMeshes.push(fin);
  }

  let currentLen = cfg.baseJetLength;

  const update: RearNeonSlitRig['update'] = ({
    time,
    speedFrac,
    boosting,
    brightness,
    styleId,
    visible,
  }) => {
    group.visible = visible;
    if (!visible) return;

    const bri = THREE.MathUtils.clamp(brightness, 0.25, 2.0);
    const isCrimsonPrimary = styleId === 'crimson_neon_slit';

    // Threshold acceleration stretch: short crisp LED bar at low speed, long neon ribbon above threshold!
    const accelGate = THREE.MathUtils.smoothstep(speedFrac, 0.16, 0.72);
    const boostAdd = boosting ? 0.36 : 0;
    const stretchFactor = THREE.MathUtils.clamp(accelGate + boostAdd, 0, 1.35);
    const targetLen =
      THREE.MathUtils.lerp(cfg.baseJetLength, cfg.maxJetLength, Math.min(1, stretchFactor)) *
      (isCrimsonPrimary ? 1.32 : 1.0) *
      (boosting ? 1.18 : 1.0);
    currentLen = THREE.MathUtils.lerp(currentLen, targetLen, 0.18);

    const emphasis = (isCrimsonPrimary ? 1.24 : 0.92) * (cfg.intensityMult ?? 1.0);
    const flicker = 0.96 + 0.04 * Math.sin(time * 38.0);

    emitterMat.uniforms.uTime.value = time;
    emitterMat.uniforms.uPower.value = bri * (0.72 + stretchFactor * 0.42) * (cfg.intensityMult ?? 1.0);

    jetMat.uniforms.uTime.value = time;
    jetMat.uniforms.uSpeed.value = Math.min(1.0, stretchFactor);
    jetMat.uniforms.uPower.value = bri * (0.58 + stretchFactor * 0.56) * flicker;
    jetMat.uniforms.uEmphasis.value = emphasis;

    const widthScale = isCrimsonPrimary ? 1.14 : 0.92;
    for (let i = 0; i < jetMeshes.length; i++) {
      jetMeshes[i].scale.set(1, widthScale, currentLen);
      finMeshes[i].scale.set(widthScale, 1, currentLen * 0.88);
    }
  };

  const dispose = () => {
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  };

  return { group, update, dispose };
}
