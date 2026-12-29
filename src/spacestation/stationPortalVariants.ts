import * as THREE from 'three';
import type { StationPortalStyleId } from './stationTypes';

export interface StationPortalVariantsHandle {
  groups: Record<Exclude<StationPortalStyleId, 'default' | 'portal_5beam'>, THREE.Group>;
  update: (style: StationPortalStyleId, elapsed: number, dt: number, open: number, pulse: number) => void;
  setAccent: (accentHex: string) => void;
  dispose: () => void;
}

const PORTAL_NOISE_GLSL = /* glsl */ `
  mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = m * p * 2.04 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  // Exact flat-topped regular hexagon distance (0 at center, 0.5 at flat edge)
  float hexDist(vec2 p) {
    p = abs(p);
    float c = dot(p, normalize(vec2(1.0, 1.7320508)));
    return max(c, p.x);
  }

  // Returns vec2(borderDist, cellSeed) for crisp hexagonal fracture shattering along portal edges
  vec2 hexGridCrack(vec2 p, float scale) {
    vec2 sp = p * scale;
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(sp, r) - h;
    vec2 b = mod(sp - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float border = 0.5 - hexDist(gv);
    vec2 id = floor((sp - gv) * 2.0 + 0.5);
    float seed = hash21(id * 0.173);
    return vec2(border, seed);
  }

  // Returns vec3(edgeDist, cellSeed, centerDist) for seamless organic Voronoi fracture cracks
  vec3 voronoiCrack(vec2 x, float t) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg, mr;
    float md = 8.0;
    float id = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.36 * sin(t + 6.2831 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
          id = hash21(n + g);
        }
      }
    }
    float edge = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.36 * sin(t + 6.2831 * o);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    return vec3(edge, id, sqrt(md));
  }

  // Seamless periodic tile noise for cylindrical surfaces (wraps seamlessly across uv.x in 0..1)
  float periodicNoise(float u, float v, float freqU, float freqV, float t) {
    float ang = u * 6.2831853;
    vec2 p = vec2(cos(ang), sin(ang)) * (freqU * 0.36) + vec2(v * freqV, t);
    return fbm3(p);
  }
`;

/**
 * Generates an additive silhouette-matched glowing rim shader for crisp bright edges.
 */
function createMatchedRimGlowMaterial(
  colorHex: string,
  secondaryHex: string,
  shapeMode: 1 | 2 | 3 | 4 | 5,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uShape: { value: shapeMode },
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
      uniform float uOpen;
      uniform float uPulse;
      uniform vec3 uColor;
      uniform vec3 uSecondary;
      uniform float uShape;
      varying vec2 vUv;
      ${PORTAL_NOISE_GLSL}

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float openE = smoothstep(0.0, 0.88, uOpen);
        float ang = atan(p.y, p.x);
        float dist = 0.0;

        if (uShape < 1.5) {
          // 1: Wormhole circular silhouette
          dist = length(p);
        } else if (uShape < 2.5) {
          // 2: Tesseract diamond/square silhouette
          vec2 rp = rot2(0.785398) * p;
          dist = max(abs(rp.x), abs(rp.y)) * 1.12;
        } else if (uShape < 3.5) {
          // 3: Crystal exact 6-sided hexagon silhouette
          dist = hexDist(p) * 1.38;
        } else if (uShape < 4.5) {
          // 4: Astrolabe circular eclipse ring with sweeping tick notches
          dist = length(p);
        } else {
          // 5: Double-helix swirling vortex lip
          float swirl = fbm3(vec2(ang * 1.4 - uTime * 0.9, length(p) * 4.0)) * 0.06;
          dist = length(p) + swirl;
        }

        // Crisp high-energy rim band sitting right on the silhouette edge (0.72..0.82)
        float ringCenter = mix(0.18, 0.78, openE);
        float edgeDelta = abs(dist - ringCenter);
        float sharpRim = exp(-edgeDelta * edgeDelta * 195.0);
        float softHalo = exp(-edgeDelta * edgeDelta * 26.0);

        // Hexagonal fracture micro-cracks radiating strictly around the rim edge!
        vec2 hxc = hexGridCrack(p, uShape > 2.5 && uShape < 3.5 ? 5.2 : 6.4);
        float crackMask = smoothstep(0.18, 0.02, abs(dist - ringCenter)) * smoothstep(0.13, 0.015, hxc.x);

        // Animated energy surge running around the perimeter
        float flowWave = 0.68 + 0.32 * sin(ang * (uShape < 2.5 ? 4.0 : uShape < 3.5 ? 6.0 : 3.0) - uTime * 2.8);
        if (uShape > 3.5 && uShape < 4.5) {
          // Astrolabe crisp degree ticks along rim
          float ticks = smoothstep(0.88, 0.98, abs(sin(ang * 12.0 + uTime * 0.2)));
          flowWave += ticks * 0.55;
        }
        if (uShape > 4.5) {
          // Helix twin-arm brightness pulses along lip
          flowWave = 0.45 + 0.75 * pow(0.5 + 0.5 * sin(ang * 2.0 - uTime * 3.6), 2.0);
        }

        float intensity = (sharpRim * 2.15 + softHalo * 0.72 + crackMask * 1.45) * flowWave;
        intensity *= (0.75 + uPulse * 0.65);

        vec3 hotCore = vec3(1.0, 0.98, 0.96);
        vec3 col = mix(uColor, uSecondary, clamp(edgeDelta * 6.0 + hxc.y * 0.35, 0.0, 1.0));
        col = mix(col, hotCore, smoothstep(0.035, 0.0, edgeDelta) * 0.72);
        col *= intensity;

        float fadeIn = smoothstep(0.01, 0.16, uOpen);
        float outerCut = smoothstep(1.02, 0.86, length(p));
        float alpha = clamp(intensity * 0.82 * fadeIn * outerCut, 0.0, 1.0);
        gl_FragColor = vec4(min(col, vec3(3.2)), alpha);
      }
    `,
  });
}

function createCylindricalTunnelMaterial(
  colorHex: string,
  secondaryHex: string,
  coreHex: string,
  mode: 1 | 3 | 5,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uCore: { value: new THREE.Color(coreHex) },
      uMode: { value: mode },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vViewDot;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 v = normalize(-mvPos.xyz);
        vViewDot = abs(dot(n, v));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform float uPulse;
      uniform vec3 uColor;
      uniform vec3 uSecondary;
      uniform vec3 uCore;
      uniform float uMode;
      varying vec2 vUv;
      varying float vViewDot;
      varying vec3 vLocalPos;
      ${PORTAL_NOISE_GLSL}

      void main() {
        float openE = smoothstep(0.0, 0.85, uOpen);
        float depth = 1.0 - vUv.y; // 0 = mouth, 1 = deep throat
        float speed = uMode < 1.5 ? 0.55 : uMode < 3.5 ? 0.35 : 0.72;

        float swirlU = vUv.x + depth * (uMode > 4.5 ? 1.8 : 0.75) - uTime * 0.08 * (uMode > 4.5 ? 1.9 : 1.0);
        float pNoise = periodicNoise(swirlU, depth - uTime * speed, 9.0, 4.5, 0.0);
        float pFine = periodicNoise(swirlU + 0.17, depth * 1.8 - uTime * speed * 1.35, 16.0, 6.2, uTime * 0.15);

        // Crisp 3D hexagonal fracture cells stretching into depth along the tunnel wall!
        vec2 hexUv = vec2(vUv.x * 12.0, depth * 6.0 - uTime * 0.38);
        vec2 hx = hexGridCrack(hexUv, 1.0);
        float crackEdge = smoothstep(0.095, 0.012, hx.x);
        float mouthFracture = crackEdge * smoothstep(0.82, 0.05, depth);

        float mouthRing = smoothstep(0.32, 0.02, depth);
        float throatRing = smoothstep(0.68, 0.98, depth);
        float edgeGlow = pow(1.0 - vViewDot, 1.45);

        vec3 baseVoid = uMode < 1.5
          ? vec3(0.01, 0.025, 0.06)
          : uMode < 3.5
            ? vec3(0.03, 0.015, 0.065)
            : vec3(0.035, 0.008, 0.055);

        vec3 bandCol = mix(uColor, uSecondary, pNoise * 0.8 + pFine * 0.35);
        float streak = smoothstep(0.38, 0.84, pNoise * 0.65 + pFine * 0.48);

        vec3 col = baseVoid;
        col += bandCol * streak * (0.48 + edgeGlow * 0.82) * (0.55 + throatRing * 0.65);
        col += mix(uCore, vec3(1.0), 0.35) * mouthFracture * (1.2 + uPulse * 0.55);
        // Bright coherent collar illumination at the very mouth of the 3D funnel
        col += mix(uColor, uCore, 0.62) * mouthRing * (1.15 + edgeGlow * 0.85 + uPulse * 0.5);

        float mouthFade = smoothstep(0.0, 0.04, depth);
        float alpha = clamp((0.76 + streak * 0.16 + mouthRing * 0.24 + mouthFracture * 0.28) * openE * mouthFade, 0.0, 0.98);
        gl_FragColor = vec4(min(col, vec3(2.8)), alpha);
      }
    `,
  });
}

function createPortalFaceShader(
  colorHex: string,
  secondaryHex: string,
  coreHex: string,
  variant: 1 | 2 | 3 | 4 | 5,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uCore: { value: new THREE.Color(coreHex) },
      uVariant: { value: variant },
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
      uniform float uOpen;
      uniform float uPulse;
      uniform vec3 uColor;
      uniform vec3 uSecondary;
      uniform vec3 uCore;
      uniform float uVariant;
      varying vec2 vUv;
      ${PORTAL_NOISE_GLSL}

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float openE = smoothstep(0.0, 0.9, uOpen);
        float n = fbm3(p * 3.8 + vec2(uTime * 0.22, -uTime * 0.16));

        vec3 col = vec3(0.0);
        float alpha = 0.0;

        if (uVariant < 1.5) {
          // PORTAL 1: Wormhole circular mouth with crisp hex-shatter edge & dark deep throat
          float holeR = mix(0.06, 0.78, openE);
          float edgeDist = abs(r - holeR);
          float rim = exp(-edgeDist * edgeDist * 68.0);
          float outerGlow = exp(-edgeDist * edgeDist * 14.0);
          float lens = smoothstep(holeR + 0.16, holeR + 0.01, r) * smoothstep(holeR - 0.16, holeR, r);
          float innerSwirl = fbm3(vec2(ang * 2.4 - uTime * 0.9, r * 6.5 - uTime * 0.5));
          vec2 hx = hexGridCrack(p, 6.2);
          float hexCrack = smoothstep(0.11, 0.015, hx.x) * smoothstep(0.24, 0.02, edgeDist);

          float innerVoid = smoothstep(holeR + 0.02, holeR - 0.1, r);
          vec3 tint = mix(uColor, uSecondary, n * 0.75 + innerSwirl * 0.35);
          col = vec3(0.01, 0.02, 0.06) * innerVoid;
          col += tint * (rim * 1.65 + outerGlow * 0.55 + lens * (0.45 + innerSwirl * 0.45));
          col += mix(uCore, vec3(1.0), 0.42) * (hexCrack * 1.35 + smoothstep(0.045, 0.0, edgeDist) * 0.95);
          col *= 0.88 + uPulse * 0.45;
          alpha = clamp((rim * 0.95 + outerGlow * 0.55 + lens * 0.55 + hexCrack * 0.75 + innerVoid * 0.25) * smoothstep(0.02, 0.2, uOpen), 0.0, 0.96);
        } else if (uVariant < 2.5) {
          // PORTAL 2: Tesseract diamond/square void with crisp beveled fracture walls
          vec2 rp = rot2(0.785398) * p;
          float dBox = max(abs(rp.x), abs(rp.y)) * 1.12;
          float openR = mix(0.08, 0.78, openE);
          float inner = smoothstep(openR + 0.02, openR - 0.08, dBox);
          float rimDist = abs(dBox - openR);
          float edgeGlow = exp(-rimDist * rimDist * 95.0);
          float halo = exp(-rimDist * rimDist * 18.0);
          vec2 grid = abs(fract(rp * 6.0 - 0.5) - 0.5) / 0.12;
          float gridLine = smoothstep(1.0, 0.18, min(grid.x, grid.y)) * inner;
          vec2 hx = hexGridCrack(rp, 5.4);
          float crack = smoothstep(0.11, 0.015, hx.x) * smoothstep(0.22, 0.02, rimDist);

          col = vec3(0.012, 0.032, 0.045) * inner;
          col += mix(uColor, uSecondary, n * 0.65) * (gridLine * 0.58 + edgeGlow * 1.7 + halo * 0.52);
          col += mix(uCore, vec3(1.0), 0.4) * (crack * 1.25 + smoothstep(0.04, 0.0, rimDist) * 0.9);
          alpha = clamp((inner * 0.88 + edgeGlow * 0.96 + halo * 0.45 + crack * 0.7) * smoothstep(0.01, 0.2, uOpen), 0.0, 0.98);
        } else if (uVariant < 3.5) {
          // PORTAL 3: Crystal exact 6-sided hexagonal shattered mirror void
          float hd = hexDist(p) * 1.38;
          float openR = mix(0.08, 0.78, openE);
          float inner = smoothstep(openR + 0.02, openR - 0.08, hd);
          float rimDist = abs(hd - openR);
          float rimGlow = exp(-rimDist * rimDist * 92.0);
          float halo = exp(-rimDist * rimDist * 18.0);
          vec3 vc = voronoiCrack(p * 4.2, uTime * 0.3);
          float shardEdge = smoothstep(0.08, 0.01, vc.x) * inner;
          vec2 hx = hexGridCrack(p, 5.2);
          float hexRimCrack = smoothstep(0.11, 0.012, hx.x) * smoothstep(0.26, 0.02, rimDist);

          col = mix(vec3(0.02, 0.008, 0.055), uSecondary * 0.28, vc.y * 0.65) * inner;
          col += mix(uColor, uCore, vc.y * 0.45) * (shardEdge * 1.15 + rimGlow * 1.75 + halo * 0.55);
          col += vec3(1.0, 0.92, 1.0) * (hexRimCrack * 1.35 + smoothstep(0.04, 0.0, rimDist) * 0.85);
          alpha = clamp((inner * 0.9 + rimGlow * 0.96 + halo * 0.46 + hexRimCrack * 0.72) * smoothstep(0.02, 0.2, uOpen), 0.0, 0.98);
        } else if (uVariant < 4.5) {
          // PORTAL 4: Astrolabe golden celestial eclipse disc with concentric clockwork ticks
          float openR = mix(0.08, 0.78, openE);
          float inner = smoothstep(openR + 0.02, openR - 0.08, r);
          float rimDist = abs(r - openR);
          float rim = exp(-rimDist * rimDist * 88.0);
          float halo = exp(-rimDist * rimDist * 16.0);
          float rings = smoothstep(0.032, 0.008, abs(fract(r * 5.0 - uTime * 0.14) - 0.5)) * inner;
          float rays = smoothstep(0.92, 0.99, abs(sin(ang * 12.0 + uTime * 0.25))) * smoothstep(openR + 0.08, openR - 0.18, r);
          vec2 hx = hexGridCrack(p, 6.0);
          float crack = smoothstep(0.1, 0.015, hx.x) * smoothstep(0.22, 0.02, rimDist);

          col = vec3(0.04, 0.022, 0.006) * inner;
          col += mix(uColor, uSecondary, n * 0.7 + r * 0.2) * (rim * 1.7 + halo * 0.52 + rings * 0.65 + rays * 0.58);
          col += mix(uCore, vec3(1.0, 0.96, 0.85), 0.42) * (crack * 1.2 + smoothstep(0.038, 0.0, rimDist) * 0.9);
          alpha = clamp((inner * 0.88 + rim * 0.96 + halo * 0.46 + rays * 0.35 + crack * 0.68) * smoothstep(0.02, 0.2, uOpen), 0.0, 0.98);
        } else {
          // PORTAL 5: Double-helix twin-arm spiral mouth with vibrant shear rim
          float holeR = mix(0.06, 0.78, openE);
          float spiralArms = sin(ang * 2.0 - r * 7.8 + uTime * 3.1);
          float edgeDist = abs(r - holeR - spiralArms * 0.035);
          float rim = exp(-edgeDist * edgeDist * 66.0);
          float halo = exp(-edgeDist * edgeDist * 14.0);
          float streak = smoothstep(0.32, 0.95, spiralArms) * smoothstep(holeR + 0.22, holeR - 0.18, r);
          vec2 hx = hexGridCrack(p, 6.0);
          float crack = smoothstep(0.1, 0.015, hx.x) * smoothstep(0.24, 0.02, edgeDist);

          col = vec3(0.03, 0.006, 0.048) * smoothstep(holeR + 0.02, holeR - 0.12, r);
          col += mix(uColor, uSecondary, 0.5 + 0.5 * spiralArms) * (rim * 1.7 + halo * 0.54 + streak * 0.72);
          col += mix(uCore, vec3(1.0), 0.36) * (crack * 1.3 + smoothstep(0.042, 0.0, edgeDist) * 0.92);
          alpha = clamp((rim * 0.95 + halo * 0.52 + streak * 0.45 + crack * 0.72) * smoothstep(0.02, 0.2, uOpen), 0.0, 0.96);
        }

        // Subtle crack ignition flare right at the start of opening (0.04..0.28)
        float crackFlare = smoothstep(0.0, 0.14, uOpen) * smoothstep(0.42, 0.14, uOpen);
        float centerSplit = exp(-(p.y * p.y * 85.0 + p.x * p.x * 2.2));
        col += mix(uColor, vec3(1.0), 0.5) * centerSplit * crackFlare * 1.15;
        alpha = clamp(alpha + centerSplit * crackFlare * 0.75, 0.0, 1.0);

        gl_FragColor = vec4(min(col, vec3(3.0)), alpha);
      }
    `,
  });
}

function createHelixRibbonMaterial(colorHex: string, coreHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uCore: { value: new THREE.Color(coreHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vViewDot;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 v = normalize(-mvPos.xyz);
        vViewDot = abs(dot(n, v));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform float uPulse;
      uniform vec3 uColor;
      uniform vec3 uCore;
      varying vec2 vUv;
      varying float vViewDot;
      void main() {
        float flow = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 5.2);
        float edge = pow(1.0 - vViewDot, 1.25);
        float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 col = mix(uColor, uCore, flow * 0.55 + edge * 0.5);
        col *= (1.1 + flow * 0.65 + uPulse * 0.55);
        float alpha = clamp((0.36 + edge * 0.52 + flow * 0.2) * endFade * smoothstep(0.05, 0.45, uOpen), 0.0, 0.92);
        gl_FragColor = vec4(min(col, vec3(2.8)), alpha);
      }
    `,
  });
}

export function createStationPortalVariants(
  parent: THREE.Object3D,
  accentHex: string,
  isEntry: boolean,
): StationPortalVariantsHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const accentShaderMats: THREE.ShaderMaterial[] = [];
  const accentEmissiveMats: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const groups: Record<Exclude<StationPortalStyleId, 'default' | 'portal_5beam'>, THREE.Group> = {
    portal_1: new THREE.Group(), // Lỗ Sâu Vũ Trụ (Wormhole)
    portal_2: new THREE.Group(), // Khối Lập Phương Tesseract
    portal_3: new THREE.Group(), // Vết Nứt Pha Lê (Hex Crystal)
    portal_4: new THREE.Group(), // Cổng Chiêm Tinh Cổ Đại (Astrolabe)
    portal_5: new THREE.Group(), // Cổng Xoắn Kép (Double Helix)
  };
  (Object.keys(groups) as Array<Exclude<StationPortalStyleId, 'default' | 'portal_5beam'>>).forEach((k) => {
    groups[k].visible = false;
    parent.add(groups[k]);
  });

  const orientY = isEntry ? Math.PI : 0;

  // =========================================================================
  // 1. PORTAL_1 — WORMHOLE (Curved flared circular funnel + bright rim)
  // =========================================================================
  const wormTunnelMat = trackMat(createCylindricalTunnelMaterial('#38bdf8', '#2563eb', '#e0f2fe', 1));
  const wormMouthMat = trackMat(createPortalFaceShader('#38bdf8', '#1d4ed8', '#ffffff', 1));
  const wormRimMat = trackMat(createMatchedRimGlowMaterial('#38bdf8', '#a5f3fc', 1));
  accentShaderMats.push(wormTunnelMat, wormMouthMat, wormRimMat);
  const wormSpin = new THREE.Group();
  const wormRings: THREE.Mesh[] = [];
  const wormVoidDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(7.2, 32)), trackMat(
    new THREE.MeshBasicMaterial({ color: 0x020612, transparent: true, opacity: 0.96, side: THREE.DoubleSide }),
  ));
  {
    const g = groups.portal_1;
    const orient = new THREE.Group();
    orient.rotation.y = orientY;
    g.add(orient);

    // Curved flared 3D funnel (wide 24.5 mouth tapering deeply to 6.8 throat)
    const funnelGeo = trackGeo(new THREE.CylinderGeometry(24.5, 6.8, 40, 48, 16, true));
    funnelGeo.rotateX(Math.PI / 2);
    // Flare the front lip smoothly outward for an organic 3D spatial tear!
    const posAttr = funnelGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const z = posAttr.getZ(i);
      const t = THREE.MathUtils.clamp((z + 20) / 40, 0, 1);
      const flare = 1.0 + Math.pow(t, 4.0) * 0.24;
      posAttr.setX(i, posAttr.getX(i) * flare);
      posAttr.setY(i, posAttr.getY(i) * flare);
    }
    funnelGeo.computeVertexNormals();
    const funnel = new THREE.Mesh(funnelGeo, wormTunnelMat);
    funnel.position.z = -17.5;
    funnel.frustumCulled = false;
    funnel.renderOrder = 3;
    wormSpin.add(funnel);
    orient.add(wormSpin);

    wormVoidDisc.position.z = -37.2;
    wormVoidDisc.renderOrder = 2;
    orient.add(wormVoidDisc);

    // Portal mouth face + crisp additive circular rim halo matched 1:1
    const mouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), wormMouthMat);
    mouth.position.z = 2.6;
    mouth.frustumCulled = false;
    mouth.renderOrder = 4;
    orient.add(mouth);

    const rimHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), wormRimMat);
    rimHalo.position.z = 3.2;
    rimHalo.frustumCulled = false;
    rimHalo.renderOrder = 6;
    orient.add(rimHalo);

    // 3 concentric depth stabilizer rings stepping back into the tunnel
    const ringMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    for (const [r, z] of [[24.8, 2.2], [18.5, -8.5], [12.4, -20.5]]) {
      const rm = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, 0.34, 8, 56)), ringMat);
      rm.position.z = z;
      rm.renderOrder = 5;
      orient.add(rm);
      wormRings.push(rm);
    }
  }

  // =========================================================================
  // 2. PORTAL_2 — TESSERACT (Nested hypercube frames + diamond bright rim)
  // =========================================================================
  const tessDiscMat = trackMat(createPortalFaceShader('#22d3ee', '#0284c7', '#e0f2fe', 2));
  const tessRimMat = trackMat(createMatchedRimGlowMaterial('#22d3ee', '#67e8f9', 2));
  const tessFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 1.85,
      metalness: 0.82,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92,
    }),
  );
  accentShaderMats.push(tessDiscMat, tessRimMat);
  accentEmissiveMats.push(tessFrameMat);
  const tessOuter = new THREE.Group();
  const tessMid = new THREE.Group();
  const tessInner = new THREE.Group();
  {
    const g = groups.portal_2;
    const orient = new THREE.Group();
    orient.rotation.y = orientY;
    g.add(orient);

    const buildCubeEdges = (size: number, thick: number): THREE.Group => {
      const cg = new THREE.Group();
      const boxG = trackGeo(new THREE.BoxGeometry(size, thick, thick));
      const h = size * 0.5;
      const combos: Array<[number, number, number, number, number]> = [
        [0, h, h, 0, 0], [0, -h, h, 0, 0], [0, h, -h, 0, 0], [0, -h, -h, 0, 0],
        [h, 0, h, 0, Math.PI / 2], [-h, 0, h, 0, Math.PI / 2], [h, 0, -h, 0, Math.PI / 2], [-h, 0, -h, 0, Math.PI / 2],
        [h, h, 0, Math.PI / 2, 0], [-h, h, 0, Math.PI / 2, 0], [h, -h, 0, Math.PI / 2, 0], [-h, -h, 0, Math.PI / 2, 0],
      ];
      for (const [x, y, z, rx, rz] of combos) {
        const m = new THREE.Mesh(boxG, tessFrameMat);
        m.position.set(x, y, z);
        if (rx) m.rotation.y = rx;
        if (rz) m.rotation.z = rz;
        m.renderOrder = 5;
        cg.add(m);
      }
      return cg;
    };

    tessOuter.add(buildCubeEdges(32, 0.85));
    tessMid.add(buildCubeEdges(22, 0.65));
    tessInner.add(buildCubeEdges(13, 0.5));
    tessOuter.position.z = -3;
    tessMid.position.z = -9;
    tessInner.position.z = -15;
    orient.add(tessOuter, tessMid, tessInner);

    const disc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), tessDiscMat);
    disc.position.z = 2.0;
    disc.frustumCulled = false;
    disc.renderOrder = 4;
    orient.add(disc);

    const rimHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), tessRimMat);
    rimHalo.position.z = 2.8;
    rimHalo.frustumCulled = false;
    rimHalo.renderOrder = 6;
    orient.add(rimHalo);
  }

  // =========================================================================
  // 3. PORTAL_3 — CRYSTAL (6 obsidian pylons + exact hex rim glow)
  // =========================================================================
  const crystalDiscMat = trackMat(createPortalFaceShader('#a855f7', '#ec4899', '#fae8ff', 3));
  const crystalTunnelMat = trackMat(createCylindricalTunnelMaterial('#a855f7', '#7e22ce', '#f5d0fe', 3));
  const crystalRimMat = trackMat(createMatchedRimGlowMaterial('#c084fc', '#f472b6', 3));
  const crystalVeinMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x140d21,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.55,
      metalness: 0.86,
      roughness: 0.24,
    }),
  );
  accentShaderMats.push(crystalDiscMat, crystalTunnelMat, crystalRimMat);
  accentEmissiveMats.push(obsidianMat);
  const crystalSpin = new THREE.Group();
  const crystalPylons: Array<{ grp: THREE.Group; ang: number; baseZ: number }> = [];
  {
    const g = groups.portal_3;
    const orient = new THREE.Group();
    orient.rotation.y = orientY;
    g.add(orient);

    // 6-sided hexagonal prism tunnel lined with glowing fracture seams
    const hexTunGeo = trackGeo(new THREE.CylinderGeometry(23.5, 9.2, 34, 6, 10, true));
    hexTunGeo.rotateX(Math.PI / 2);
    const hexTun = new THREE.Mesh(hexTunGeo, crystalTunnelMat);
    hexTun.position.z = -14.5;
    hexTun.frustumCulled = false;
    hexTun.renderOrder = 3;
    crystalSpin.add(hexTun);
    orient.add(crystalSpin);

    // 6 heavy beveled obsidian anchor pylons framing the exact hexagon vertices
    const pylonGeo = trackGeo(new THREE.OctahedronGeometry(4.2, 0));
    const veinGeo = trackGeo(new THREE.OctahedronGeometry(4.45, 0));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const grp = new THREE.Group();
      const baseZ = (i % 2 === 0 ? 1.8 : -0.8);
      grp.position.set(Math.cos(ang) * 24.5, Math.sin(ang) * 24.5, baseZ);
      grp.rotation.set(0.35, 0.2, ang);
      const body = new THREE.Mesh(pylonGeo, obsidianMat);
      body.scale.set(0.68, 2.15, 0.82);
      body.renderOrder = 5;
      grp.add(body);
      const vein = new THREE.Mesh(veinGeo, crystalVeinMat);
      vein.scale.set(0.7, 1.9, 0.3);
      vein.renderOrder = 6;
      grp.add(vein);
      orient.add(grp);
      crystalPylons.push({ grp, ang, baseZ });
    }

    const disc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), crystalDiscMat);
    disc.position.z = 2.0;
    disc.frustumCulled = false;
    disc.renderOrder = 4;
    orient.add(disc);

    const rimHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), crystalRimMat);
    rimHalo.position.z = 2.8;
    rimHalo.frustumCulled = false;
    rimHalo.renderOrder = 6;
    orient.add(rimHalo);
  }

  // =========================================================================
  // 4. PORTAL_4 — ASTROLABE (Bronze gimbal arcs + glowing crescent rim)
  // =========================================================================
  const astroDiscMat = trackMat(createPortalFaceShader('#f59e0b', '#fbbf24', '#fef3c7', 4));
  const astroRimMat = trackMat(createMatchedRimGlowMaterial('#fbbf24', '#fde68a', 4));
  const astroBronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.9,
      metalness: 0.9,
      roughness: 0.22,
    }),
  );
  const astroNodeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  accentShaderMats.push(astroDiscMat, astroRimMat);
  accentEmissiveMats.push(astroBronzeMat);
  const astroA = new THREE.Group();
  const astroB = new THREE.Group();
  const astroC = new THREE.Group();
  {
    const g = groups.portal_4;
    const orient = new THREE.Group();
    orient.rotation.y = orientY;
    g.add(orient);

    const buildArcRing = (r: number, tube: number, nodeCount: number): THREE.Group => {
      const hg = new THREE.Group();
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, tube, 10, 64)), astroBronzeMat);
      ring.renderOrder = 5;
      hg.add(ring);
      const nGeo = trackGeo(new THREE.OctahedronGeometry(tube * 2.2, 0));
      for (let i = 0; i < nodeCount; i++) {
        const a = (i / nodeCount) * Math.PI * 2;
        const node = new THREE.Mesh(nGeo, astroNodeMat);
        node.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        node.renderOrder = 6;
        hg.add(node);
      }
      return hg;
    };

    astroA.add(buildArcRing(25.2, 0.72, 12));
    astroB.add(buildArcRing(20.6, 0.54, 8));
    astroC.add(buildArcRing(15.2, 0.42, 6));
    astroA.position.z = 1.6;
    astroB.position.z = -5.5;
    astroC.position.z = -12.5;
    orient.add(astroA, astroB, astroC);

    const disc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), astroDiscMat);
    disc.position.z = 1.9;
    disc.frustumCulled = false;
    disc.renderOrder = 4;
    orient.add(disc);

    const rimHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), astroRimMat);
    rimHalo.position.z = 2.8;
    rimHalo.frustumCulled = false;
    rimHalo.renderOrder = 6;
    orient.add(rimHalo);
  }

  // =========================================================================
  // 5. PORTAL_5 — DOUBLE HELIX (Twin swirling ribbons + bright vortex lip)
  // =========================================================================
  const helixTunnelMat = trackMat(createCylindricalTunnelMaterial('#f43f5e', '#c084fc', '#fce7f3', 5));
  const helixMouthMat = trackMat(createPortalFaceShader('#f43f5e', '#a855f7', '#ffffff', 5));
  const helixRimMat = trackMat(createMatchedRimGlowMaterial('#fb7185', '#d8b4fe', 5));
  const helixRibbonMatA = trackMat(createHelixRibbonMaterial('#fb7185', '#fff1f2'));
  const helixRibbonMatB = trackMat(createHelixRibbonMaterial('#c084fc', '#fae8ff'));
  accentShaderMats.push(helixTunnelMat, helixMouthMat, helixRimMat, helixRibbonMatA, helixRibbonMatB);
  const helixSpin = new THREE.Group();
  {
    const g = groups.portal_5;
    const orient = new THREE.Group();
    orient.rotation.y = orientY;
    g.add(orient);

    // Wide flared vortex cone tapering deeply into the throat
    const coneGeo = trackGeo(new THREE.CylinderGeometry(24.0, 6.4, 38, 44, 14, true));
    coneGeo.rotateX(Math.PI / 2);
    const veil = new THREE.Mesh(coneGeo, helixTunnelMat);
    veil.position.z = -16;
    veil.frustumCulled = false;
    veil.renderOrder = 3;
    helixSpin.add(veil);

    const mouthRing = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), helixMouthMat);
    mouthRing.position.z = 2.6;
    mouthRing.frustumCulled = false;
    mouthRing.renderOrder = 4;
    orient.add(mouthRing);

    const rimHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), helixRimMat);
    rimHalo.position.z = 3.3;
    rimHalo.frustumCulled = false;
    rimHalo.renderOrder = 6;
    orient.add(rimHalo);

    const throatCap = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(6.9, 28)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x07020c,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
        }),
      ),
    );
    throatCap.position.z = -34.5;
    throatCap.renderOrder = 2;
    orient.add(throatCap);

    // 2 bright additive spiraling shear ribbons winding cleanly from the flared mouth down into the throat
    for (let s = 0; s < 2; s++) {
      const pts: THREE.Vector3[] = [];
      const phase = s * Math.PI;
      for (let i = 0; i <= 44; i++) {
        const t = i / 44;
        const ang = t * Math.PI * 4.5 + phase;
        const r = THREE.MathUtils.lerp(23.6, 6.2, t);
        const z = THREE.MathUtils.lerp(2.8, -32.0, t);
        pts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 64, 0.72, 6, false));
      const tube = new THREE.Mesh(tubeGeo, s === 0 ? helixRibbonMatA : helixRibbonMatB);
      tube.frustumCulled = false;
      tube.renderOrder = 5;
      helixSpin.add(tube);
    }

    orient.add(helixSpin);
  }

  const update = (
    style: StationPortalStyleId,
    elapsed: number,
    dt: number,
    open: number,
    pulse: number,
  ) => {
    const isCustom = style !== 'default' && style !== 'portal_5beam' && open > 0.004;
    (Object.keys(groups) as Array<Exclude<StationPortalStyleId, 'default' | 'portal_5beam'>>).forEach((k) => {
      groups[k].visible = isCustom && k === style;
    });
    if (!isCustom) return;

    const ease = open * open * (3 - 2 * open);
    const activeGroup = groups[style];
    const pulseScale = 1 + pulse * 0.055;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const smooth01 = (v: number) => {
      const t = clamp01(v);
      return t * t * (3 - 2 * t);
    };

    if (style === 'portal_1') {
      // Deliberate slow horizontal rip → 3D depth expansion → circular bright rim lock
      const sx = smooth01(open / 0.48);
      const syRaw = smooth01((open - 0.18) / 0.76);
      const sy = 0.06 + 0.94 * (syRaw + Math.sin(syRaw * Math.PI) * 0.08);
      const sz = 0.08 + 0.92 * smooth01((open - 0.12) / 0.88);
      activeGroup.scale.set(sx * pulseScale, sy * pulseScale, sz);
      activeGroup.rotation.z = 0;

      const zStops = [2.2, -8.5, -20.5];
      for (let i = 0; i < wormRings.length; i++) {
        const rs = smooth01((open - i * 0.14) / 0.56);
        wormRings[i].scale.set(Math.max(0.05, rs), Math.max(0.05, rs), 1);
        wormRings[i].position.z = zStops[i] * (0.2 + 0.8 * rs);
      }

      wormTunnelMat.uniforms.uTime.value = elapsed;
      wormTunnelMat.uniforms.uOpen.value = open;
      wormTunnelMat.uniforms.uPulse.value = pulse;
      wormMouthMat.uniforms.uTime.value = elapsed;
      wormMouthMat.uniforms.uOpen.value = open;
      wormMouthMat.uniforms.uPulse.value = pulse;
      wormRimMat.uniforms.uTime.value = elapsed;
      wormRimMat.uniforms.uOpen.value = open;
      wormRimMat.uniforms.uPulse.value = pulse;
      wormSpin.rotation.z += dt * (0.32 + (1 - ease) * 1.1);
      wormVoidDisc.visible = open > 0.18;
    } else if (style === 'portal_2') {
      const sPlane = 0.16 + 0.84 * smooth01(open / 0.64);
      activeGroup.scale.set(sPlane * pulseScale, sPlane * pulseScale, Math.max(0.08, ease));
      activeGroup.rotation.z = (1 - ease) * 0.785;

      const sIn = smooth01(open / 0.42);
      const sMid = smooth01((open - 0.18) / 0.48);
      const sOut = smooth01((open - 0.34) / 0.54);
      tessInner.scale.setScalar(Math.max(0.05, sIn));
      tessMid.scale.set(Math.max(0.05, sMid), Math.max(0.05, sMid), Math.max(0.04, sMid * sMid));
      tessOuter.scale.set(Math.max(0.05, sOut), Math.max(0.05, sOut), Math.max(0.04, sOut * sOut));

      tessDiscMat.uniforms.uTime.value = elapsed;
      tessDiscMat.uniforms.uOpen.value = open;
      tessDiscMat.uniforms.uPulse.value = pulse;
      tessRimMat.uniforms.uTime.value = elapsed;
      tessRimMat.uniforms.uOpen.value = open;
      tessRimMat.uniforms.uPulse.value = pulse;
      tessOuter.rotation.x += dt * (0.32 + (1 - sOut) * 1.4);
      tessOuter.rotation.y += dt * (0.48 + (1 - sOut) * 1.0);
      tessMid.rotation.y -= dt * (0.64 + (1 - sMid) * 1.8);
      tessMid.rotation.z += dt * 0.4;
      tessInner.rotation.x -= dt * (0.82 + (1 - sIn) * 2.0);
      tessInner.rotation.z -= dt * 0.58;
    } else if (style === 'portal_3') {
      const baseSc = 0.14 + 0.86 * smooth01(open / 0.7);
      activeGroup.scale.set(baseSc * pulseScale, baseSc * pulseScale, Math.max(0.1, ease));
      activeGroup.rotation.z = 0;

      for (let i = 0; i < crystalPylons.length; i++) {
        const pairDelay = (i % 3) * 0.12;
        const lock = smooth01((open - pairDelay) / 0.62);
        const radius = THREE.MathUtils.lerp(34.5, 21.8, lock);
        const py = crystalPylons[i];
        py.grp.position.set(
          Math.cos(py.ang) * radius,
          Math.sin(py.ang) * radius,
          py.baseZ * (2.2 - 1.2 * lock),
        );
        py.grp.scale.setScalar(0.35 + 0.65 * lock);
      }

      crystalDiscMat.uniforms.uTime.value = elapsed;
      crystalDiscMat.uniforms.uOpen.value = open;
      crystalDiscMat.uniforms.uPulse.value = pulse;
      crystalTunnelMat.uniforms.uTime.value = elapsed;
      crystalTunnelMat.uniforms.uOpen.value = open;
      crystalTunnelMat.uniforms.uPulse.value = pulse;
      crystalRimMat.uniforms.uTime.value = elapsed;
      crystalRimMat.uniforms.uOpen.value = open;
      crystalRimMat.uniforms.uPulse.value = pulse;
      crystalSpin.rotation.z += dt * (0.42 + (1 - ease) * 0.95);
      crystalVeinMat.opacity = Math.min(0.85, (0.52 + 0.22 * Math.sin(elapsed * 3.8)) * ease);
    } else if (style === 'portal_4') {
      const arcGrow = 0.22 + 0.78 * smooth01(open / 0.65);
      activeGroup.scale.set(arcGrow * pulseScale, arcGrow * pulseScale, Math.max(0.08, ease));
      activeGroup.rotation.z = 0;

      const tA = smooth01(open / 0.48);
      const tB = smooth01((open - 0.18) / 0.54);
      const tC = smooth01((open - 0.34) / 0.56);
      astroA.scale.setScalar(Math.max(0.06, tA));
      astroB.scale.set(Math.max(0.06, tB), Math.max(0.06, tB), Math.max(0.06, tB));
      astroC.scale.set(Math.max(0.06, tC), Math.max(0.06, tC), Math.max(0.06, tC));

      astroDiscMat.uniforms.uTime.value = elapsed;
      astroDiscMat.uniforms.uOpen.value = open;
      astroDiscMat.uniforms.uPulse.value = pulse;
      astroRimMat.uniforms.uTime.value = elapsed;
      astroRimMat.uniforms.uOpen.value = open;
      astroRimMat.uniforms.uPulse.value = pulse;
      astroA.rotation.z += dt * (0.38 + (1 - tA) * 2.2);
      astroB.rotation.x += dt * (0.62 + (1 - tB) * 2.8);
      astroB.rotation.y += dt * 0.32;
      astroC.rotation.y -= dt * (0.76 + (1 - tC) * 3.1);
      astroC.rotation.z += dt * 0.42;
      astroNodeMat.opacity = Math.min(0.88, (0.58 + 0.2 * Math.sin(elapsed * 4.2)) * ease);
    } else if (style === 'portal_5') {
      const spiralExpand = smooth01(open / 0.72);
      const overshoot = 1 + Math.sin(spiralExpand * Math.PI) * 0.12;
      activeGroup.scale.set(
        Math.max(0.06, spiralExpand * overshoot) * pulseScale,
        Math.max(0.06, spiralExpand * overshoot) * pulseScale,
        Math.max(0.06, smooth01((open - 0.12) / 0.85)),
      );
      activeGroup.rotation.z = Math.pow(1 - ease, 2) * 3.2;

      helixTunnelMat.uniforms.uTime.value = elapsed;
      helixTunnelMat.uniforms.uOpen.value = open;
      helixTunnelMat.uniforms.uPulse.value = pulse;
      helixMouthMat.uniforms.uTime.value = elapsed;
      helixMouthMat.uniforms.uOpen.value = open;
      helixMouthMat.uniforms.uPulse.value = pulse;
      helixRimMat.uniforms.uTime.value = elapsed;
      helixRimMat.uniforms.uOpen.value = open;
      helixRimMat.uniforms.uPulse.value = pulse;
      helixRibbonMatA.uniforms.uTime.value = elapsed;
      helixRibbonMatA.uniforms.uOpen.value = open;
      helixRibbonMatA.uniforms.uPulse.value = pulse;
      helixRibbonMatB.uniforms.uTime.value = elapsed;
      helixRibbonMatB.uniforms.uOpen.value = open;
      helixRibbonMatB.uniforms.uPulse.value = pulse;
      helixSpin.rotation.z += dt * (0.52 + Math.pow(1 - ease, 1.5) * 2.6);
    }
  };

  const setAccent = (hex: string) => {
    const c = new THREE.Color(hex);
    for (let i = 0; i < accentShaderMats.length; i++) {
      (accentShaderMats[i].uniforms.uColor.value as THREE.Color).copy(c);
    }
    for (let i = 0; i < accentEmissiveMats.length; i++) {
      accentEmissiveMats[i].emissive.copy(c);
    }
  };

  const dispose = () => {
    (Object.keys(groups) as Array<Exclude<StationPortalStyleId, 'default' | 'portal_5beam'>>).forEach((k) => {
      parent.remove(groups[k]);
    });
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  };

  return { groups, update, setAccent, dispose };
}
