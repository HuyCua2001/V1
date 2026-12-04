import * as THREE from 'three';

export const MAX_DISK_COLLIDERS = 12;
export const MAX_COMPANION_BHS = 5;

/**
 * GPU-driven Keplerian particle shader for the swirling incandescent accretion disk.
 * Includes:
 * 1. Aerodynamic Keplerian bow-shock eddies & plasma wake around planets.
 * 2. Bidirectional disk-to-disk tidal shear, Kelvin-Helmholtz shock heating & shadow occlusion
 *    across up to MAX_COMPANION_BHS companion/custom Black Holes.
 * 3. Black Hole Light-Absorption Shadow Guarantee so extreme brightness never washes out any Event Horizon.
 */
export function createAccretionDiskMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  const initialColliders = Array.from({ length: MAX_DISK_COLLIDERS }, () => new THREE.Vector4(0, 999, 0, 0));
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uBrightness: { value: 1.0 },
      uDensityCompensation: { value: 1.0 },
      uDopplerStrength: { value: 0.25 },
      uHorizonRadius: { value: 2.15 },
      uDiskTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uColliders: { value: initialColliders },
      uColliderCount: { value: 0 },
      uCompanionBhs: { value: initialCompanions },
      uCompanionCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aRadius;
      attribute float aAngle;
      attribute float aAngularSpeed;
      attribute float aHeightOffset;
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uBrightness;
      uniform float uDensityCompensation;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform vec3 uDiskTint;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float angle = aAngle + uTime * aAngularSpeed;

        float radialWave = sin(angle * 3.0 + aPhase + uTime * 0.4) * 0.08;
        float r = aRadius + radialWave;

        vec3 orbitPos = vec3(
          cos(angle) * r,
          aHeightOffset + sin(angle * 2.0 + uTime * 0.8 + aPhase) * 0.045,
          sin(angle) * r
        );

        vec4 worldPos = modelMatrix * vec4(orbitPos, 1.0);
        vec3 tangentDir = normalize((modelMatrix * vec4(-sin(angle), 0.0, cos(angle), 0.0)).xyz);

        // 1. Physical Disk-Planet Bow Shock & Vortex Eddy Interaction
        float shockHeat = 0.0;
        float wakeDim = 1.0;
        for (int i = 0; i < ${MAX_DISK_COLLIDERS}; i++) {
          if (i >= uColliderCount) break;
          vec4 colData = uColliders[i];
          vec3 diff = worldPos.xyz - colData.xyz;
          float d = length(diff);
          float hitR = colData.w;
          if (d < hitR * 3.8 && hitR > 0.05) {
            vec3 pushDir = d > 0.001 ? diff / d : vec3(0.0, 1.0, 0.0);
            float pushStrength = smoothstep(hitR * 3.8, hitR * 0.6, d);
            float flowAlign = dot(pushDir, tangentDir);

            // Swirling eddy deflection around planet silhouette
            vec3 swirl = cross(vec3(0.0, 1.0, 0.0), pushDir);
            worldPos.xyz += pushDir * (hitR * 1.25 * pushStrength);
            worldPos.xyz += swirl * (hitR * 0.55 * pushStrength * sin(aPhase + uTime * 3.0));
            worldPos.y += sign(orbitPos.y + 0.001) * pushStrength * hitR * 0.52;

            // Compressed fiery bow shock on leading edge, cooler dark wake trailing behind
            float leadingCrest = smoothstep(-0.2, 0.7, -flowAlign) * smoothstep(hitR * 2.5, hitR * 0.85, d);
            shockHeat = max(shockHeat, clamp(pushStrength * 0.65 + leadingCrest * 0.75, 0.0, 1.0));
            if (flowAlign > 0.35 && d < hitR * 2.8) {
              wakeDim = min(wakeDim, mix(1.0, 0.48, smoothstep(0.35, 0.9, flowAlign) * pushStrength));
            }
          }
        }

        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 partFromHost = worldPos.xyz - bhCenterWorld;
        float rHost = max(length(partFromHost), 0.001);
        vec3 hostRadialDir = partFromHost / rHost;

        // 2. Bidirectional Multi-Black-Hole Disk-to-Disk Tidal Siphon, Shear & Shock Waves
        float bh2Heat = 0.0;
        float bh2ShadowMask = 1.0;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            vec3 hostToComp = compBh.xyz - bhCenterWorld;
            float bhSep = max(length(hostToComp), 0.1);
            vec3 bhAxis = hostToComp / bhSep;

            vec3 toComp = worldPos.xyz - compBh.xyz;
            float d2 = length(toComp);
            float interactR = max(bhH * 11.5, bhSep * 0.88);
            float axisAlign = dot(hostRadialDir, bhAxis);

            if (d2 < interactR) {
              vec3 dir2 = d2 > 0.001 ? toComp / d2 : vec3(0.0, 1.0, 0.0);
              float tidalPull = smoothstep(interactR, bhH * 1.02, d2);
              float rocheSide = smoothstep(-0.15, 0.85, axisAlign);
              vec3 vortex2 = cross(vec3(0.12, 1.0, -0.08), dir2);

              // Roche-lobe L1 tidal siphon pulling plasma into a curved spiral bridge
              float khWave = sin(d2 * 1.45 - uTime * 4.4 + aPhase * 2.0);
              worldPos.xyz -= dir2 * (tidalPull * bhH * (1.28 + 1.25 * rocheSide));
              worldPos.xyz += vortex2 * (tidalPull * bhH * (1.38 + 0.68 * khWave));
              worldPos.y += sin(aPhase * 2.1 + uTime * 3.5 - d2 * 0.65) * tidalPull * bhH * 0.92;

              // Kelvin-Helmholtz counter-streaming shock heating at the overlapping disk front
              float shearClash = 0.45 + 0.55 * abs(dot(tangentDir, dir2));
              float ringArc = exp(-pow((d2 - bhH * 2.8) / (bhH * 1.45), 2.0));
              float midBridgeGlow = smoothstep(bhH * 8.2, bhH * 1.3, d2) * (0.52 + 0.48 * rocheSide) * shearClash;
              float localShock = clamp(midBridgeGlow * 0.95 + ringArc * 0.78, 0.0, 1.0);
              bh2Heat = max(bh2Heat, localShock);
            }

            // Twin outer tidal tail flaring on the far side when companion is close
            if (bhSep < 36.0 && axisAlign < -0.15) {
              float tailStrength = smoothstep(-0.15, -0.88, axisAlign) * smoothstep(36.0, 10.0, bhSep) * smoothstep(3.5, 16.0, rHost);
              worldPos.xyz += hostRadialDir * (tailStrength * bhH * 1.15);
              worldPos.xyz += tangentDir * (tailStrength * bhH * 0.55);
            }

            // Light absorption shadow mask for companion Black Hole
            vec3 camToBh2 = compBh.xyz - cameraPosition;
            vec3 camToPart2 = worldPos.xyz - cameraPosition;
            float camBh2Dist = length(camToBh2);
            vec3 rayDir2 = camToBh2 / max(camBh2Dist, 0.001);
            float proj2 = dot(camToPart2, rayDir2);
            float perp2 = length(camToPart2 - rayDir2 * proj2);
            if (proj2 > camBh2Dist - bhH * 0.65) {
              bh2ShadowMask = min(bh2ShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perp2));
            }
          }
        }

        vec4 mvPosition = viewMatrix * worldPos;

        // Relativistic Doppler beaming
        vec3 toCamera = normalize(cameraPosition - worldPos.xyz);
        float doppler = dot(tangentDir, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        // Evenly distributed disk brightness: sub-linear inner core gain + outward radial spread
        float rNorm = clamp((r - 2.30) / 22.0, 0.0, 1.0);
        float coreGain = pow(max(uBrightness, 0.05), 0.42);
        float outerSpread = pow(max(uBrightness, 0.05), 0.92) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.72);
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.02, 0.68, rNorm));

        // Gently lift dark outer crimson tones as brightness rises so outer rings glow evenly
        vec3 tintedColor = aColor * uDiskTint;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, vec3(0.46, 0.14, 0.03) * uDiskTint),
          rNorm * clamp((uBrightness - 0.85) * 0.38, 0.0, 0.62)
        );
        float innerWarmth = smoothstep(6.2, 2.4, r) * 0.22;
        vec3 baseCol = liftedColor * evenGain * beaming * (1.0 + innerWarmth);
        vec3 heatedCol = mix(baseCol, vec3(1.45, 1.14, 0.76) * max(coreGain, 1.0), shockHeat * 0.84);
        vec3 shockPalette = mix(vec3(1.45, 0.78, 1.38), vec3(1.65, 1.28, 0.86), smoothstep(0.45, 0.95, bh2Heat));
        heatedCol = mix(heatedCol, shockPalette * max(coreGain, 1.0), bh2Heat * 0.78);

        // Soft highlight compression prevents harsh white washout
        vColor = heatedCol / (1.0 + heatedCol * 0.58);

        // Primary Black Hole Light-Absorption Mask (scaled dynamically with uHorizonRadius)
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        vec3 perpVec = camToPart - rayDir * projAlong;
        float perpDist = length(perpVec);

        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.65) {
          shadowMask = smoothstep(uHorizonRadius * 0.88, uHorizonRadius * 1.08, perpDist);
        }

        float radialFade = smoothstep(25.5, 16.0, r) * smoothstep(2.26, 2.52, r);
        float brightAlphaAtten =
          mix(1.0, 0.72, clamp((uBrightness - 1.0) * 0.5, 0.0, 1.0)) *
          mix(1.0, 1.18, rNorm * clamp(uBrightness - 1.0, 0.0, 1.0));
        vAlpha = clamp(
          radialFade *
            shadowMask *
            bh2ShadowMask *
            wakeDim *
            uDensityCompensation *
            brightAlphaAtten *
            (0.72 + 0.20 * sin(aPhase + uTime * 1.7)) *
            (1.0 + shockHeat * 0.42 + bh2Heat * 0.48),
          0.0,
          0.96
        );

        float dist = max(-mvPosition.z, 0.5);
        gl_PointSize = (aSize + shockHeat * 0.72 + bh2Heat * 0.68) * uPixelRatio * (185.0 / dist);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Continuous inner incandescent plasma disk sheet with planet wake cutouts,
 * secondary BH tidal disruption, and even brightness distribution.
 */
export function createInnerPlasmaDiskMaterial(): THREE.ShaderMaterial {
  const initialColliders = Array.from({ length: MAX_DISK_COLLIDERS }, () => new THREE.Vector4(0, 999, 0, 0));
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.0 },
      uDiskTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uColliders: { value: initialColliders },
      uColliderCount: { value: 0 },
      uCompanionBhs: { value: initialCompanions },
      uCompanionCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;

      void main() {
        vLocalPos = position.xy;
        vDist = length(position.xy);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBrightness;
      uniform vec3 uDiskTint;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec2 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float r = vDist;

        float swirl = angle + (11.0 / max(r, 1.5)) + uTime * (1.8 / pow(max(r, 1.8), 1.1));
        float streak1 = noise(vec2(r * 2.4, swirl * 2.0));
        float streak2 = noise(vec2(r * 5.2 - uTime * 0.4, swirl * 4.0));
        float filaments = 0.62 + 0.38 * (streak1 * 0.65 + streak2 * 0.35);

        float innerMask = smoothstep(2.26, 2.52, r);
        float outerMask = smoothstep(14.5, 3.2, r);
        float coreWhite = smoothstep(4.2, 2.42, r);
        float midAmber = smoothstep(7.8, 3.3, r);

        vec3 deepRed = vec3(0.55, 0.04, 0.0);
        vec3 fieryOrange = vec3(1.0, 0.32, 0.03);
        vec3 goldYellow = vec3(1.0, 0.82, 0.32);
        vec3 hotWhite = vec3(1.0, 0.98, 0.92);

        vec3 col = mix(deepRed, fieryOrange, smoothstep(12.0, 5.5, r));
        col = mix(col, goldYellow, midAmber);
        col = mix(col, hotWhite, coreWhite);

        // Carve smooth bow-shock ring + trailing turbulent void behind planets
        float wakeCarve = 1.0;
        float wakeGlow = 0.0;
        for (int i = 0; i < ${MAX_DISK_COLLIDERS}; i++) {
          if (i >= uColliderCount) break;
          vec4 colData = uColliders[i];
          if (colData.w > 0.05) {
            float d = length(vWorldPos - colData.xyz);
            float inside = 1.0 - smoothstep(colData.w * 0.82, colData.w * 1.55, d);
            float ring = exp(-pow((d - colData.w * 1.62) / (colData.w * 0.55), 2.0));
            wakeCarve *= (1.0 - inside * 0.92);
            wakeGlow = max(wakeGlow, ring);
          }
        }

        // Multi-Black-Hole tidal cutouts, Roche-lobe bridge streaks & fiery plasma shock rims
        float bh2Rim = 0.0;
        float bh2Bridge = 0.0;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            float d2 = length(vWorldPos - compBh.xyz);
            float inside2 = 1.0 - smoothstep(bhH * 0.9, bhH * 1.65, d2);
            wakeCarve *= (1.0 - inside2 * 0.96);
            float rimWave = exp(-pow((d2 - bhH * 2.25) / (bhH * 0.92), 2.0));
            float shockCrest = exp(-pow((d2 - bhH * 4.2) / (bhH * 1.35), 2.0)) * (0.65 + 0.35 * sin(d2 * 2.4 - uTime * 4.5));
            bh2Rim = max(bh2Rim, rimWave);
            bh2Bridge = max(bh2Bridge, shockCrest * 0.82);
          }
        }

        // Evenly distributed plasma brightness across inner & outer sheet
        float rNorm = clamp((r - 2.26) / 12.2, 0.0, 1.0);
        float coreGain = pow(max(uBrightness, 0.05), 0.45);
        float outerGain = pow(max(uBrightness, 0.05), 0.85) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.55);
        float evenGain = mix(coreGain, outerGain, smoothstep(0.05, 0.72, rNorm));

        vec3 litCol = col * uDiskTint * (1.0 + coreWhite * 0.48) * evenGain;
        litCol += vec3(1.18, 0.78, 0.38) * wakeGlow * 0.92;
        litCol += vec3(1.32, 0.82, 1.38) * bh2Rim * 0.95;
        litCol += vec3(1.45, 0.96, 0.52) * bh2Bridge * 0.82;
        litCol = litCol / (1.0 + litCol * 0.52);

        float alpha = innerMask * outerMask * filaments * wakeCarve * (0.22 + 0.52 * coreWhite) * clamp(pow(uBrightness, 0.65), 0.1, 1.35);
        alpha = clamp(alpha + wakeGlow * 0.38 + bh2Rim * 0.36 + bh2Bridge * 0.28, 0.0, 0.78);
        gl_FragColor = vec4(litCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * View-aligned Continuous Gravitational Lensing Halo & Einstein Photon Ring shader
 * (Silky-smooth radial falloff without segmented concentric zones).
 */
export function createLensingHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float r = length(vUv);

        // Smooth edge absorption around the Event Horizon silhouette
        float horizonEdge = smoothstep(0.308, 0.326, r);
        if (horizonEdge <= 0.001) discard;

        float distOut = max(r - 0.326, 0.0);
        float polarCurve = 0.84 + 0.24 * pow(abs(vUv.y / max(r, 0.001)), 1.35);

        // Continuous Einstein photon ring peak
        float photonRing = exp(-pow((r - 0.342) / 0.025, 2.0)) * 1.15;
        vec3 photonCol = vec3(1.0, 0.86, 0.44) * photonRing * polarCurve;

        // Silky-smooth continuous exponential radial lensing aura (zero hard stepped zones)
        float innerAura = exp(-distOut * 7.2) * 0.56;
        float midAura = exp(-distOut * 3.9) * 0.36;
        float outerAura = exp(-distOut * 2.1) * 0.22;

        float topToBottomTint = clamp(0.5 - vUv.y * 0.58, 0.0, 1.0);
        vec3 amberGlow = vec3(1.0, 0.64, 0.20);
        vec3 fieryGlow = vec3(0.96, 0.36, 0.14);
        vec3 deepNebulaTint = mix(vec3(0.32, 0.12, 0.38), vec3(0.76, 0.15, 0.18), topToBottomTint);

        vec3 auraCol =
          amberGlow * innerAura +
          fieryGlow * midAura +
          deepNebulaTint * outerAura;

        // Gentle continuous vignette to zero before quad boundary
        float edgeFeather = smoothstep(0.98, 0.48, r);
        vec3 finalRgb = (photonCol + auraCol * polarCurve) * horizonEdge * edgeFeather * uIntensity;
        float finalAlpha = clamp(
          (photonRing * 0.82 + (innerAura + midAura + outerAura) * polarCurve) * horizonEdge * edgeFeather * uIntensity,
          0.0,
          0.92
        );

        gl_FragColor = vec4(finalRgb, finalAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Volumetric animated procedural fireball shader for smooth planetary collision & thermal destruction blasts.
 */
export function createExplosionFireballMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uSeed: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#fff5d6') },
      uMidColor: { value: new THREE.Color('#ff6b1a') },
      uEdgeColor: { value: new THREE.Color('#7a1206') },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      uniform float uSeed;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        // Organic turbulent billowing expansion
        float wave =
          sin(position.x * 5.0 + uSeed + uProgress * 6.0) *
          cos(position.y * 4.5 - uSeed * 1.3 + uProgress * 4.0) *
          sin(position.z * 5.2 + uSeed * 0.7);
        float disp = 1.0 + wave * (0.12 + uProgress * 0.16);
        vec3 displaced = position * disp;

        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uSeed;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uEdgeColor;

      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        float ndotv = clamp(dot(normalize(vViewDir), normalize(vNormal)), 0.0, 1.0);
        float turb = noise3(vLocalPos * 3.6 + vec3(uSeed, uProgress * 2.5, -uSeed * 0.7));
        float turb2 = noise3(vLocalPos * 7.2 - vec3(uProgress * 3.8, uSeed, 0.0));
        float fbm = turb * 0.68 + turb2 * 0.32;

        // Core heat cools smoothly as fireball expands
        float heat = clamp((1.0 - uProgress * 0.92) * (0.62 + ndotv * 0.55) + (fbm - 0.5) * 0.38, 0.0, 1.25);

        vec3 col = mix(uEdgeColor, uMidColor, smoothstep(0.12, 0.62, heat));
        col = mix(col, uCoreColor, smoothstep(0.62, 1.05, heat));

        // Soft volumetric limb fade + temporal dissipation
        float softSphere = pow(ndotv, 1.35);
        float fadeOut = pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.45);
        float alpha = clamp(softSphere * fadeOut * (0.65 + fbm * 0.65), 0.0, 0.92);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col * (1.0 + (1.0 - uProgress) * 0.55), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Supersonic radial plasma shockwave shader with double crest & turbulent decay.
 */
export function createShockwaveShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color('#ffb866') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vLocal;

      void main() {
        float r = length(vLocal);
        float ang = atan(vLocal.y, vLocal.x);
        float ripple = 0.85 + 0.15 * sin(ang * 14.0 + uProgress * 9.0) * cos(ang * 7.0 - uProgress * 6.0);

        // Outer supersonic Mach ring + trailing inner plasma ripple
        float outerRing = exp(-pow((r - 0.78) / 0.11, 2.0));
        float innerRing = exp(-pow((r - 0.46) / 0.14, 2.0)) * 0.48;
        float envelope = smoothstep(0.18, 0.42, r) * smoothstep(1.0, 0.84, r);

        float fade = pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.65);
        float intensity = (outerRing + innerRing) * ripple * envelope * fade;
        if (intensity < 0.01) discard;

        vec3 hotCol = mix(uColor, vec3(1.0, 0.96, 0.88), outerRing * (1.0 - uProgress) * 0.75);
        gl_FragColor = vec4(hotCol, clamp(intensity * 0.92, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Per-particle sized, heat-glowing plasma spark shader for collision debris & disk bow-shocks.
 */
export function createSparkShaderMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aHeat;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vHeat;

      void main() {
        vColor = aColor;
        vHeat = aHeat;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 0.5);
        gl_PointSize = aSize * uPixelRatio * (195.0 / dist);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vHeat;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float alpha = tex.a * clamp(0.15 + vHeat * 0.95, 0.0, 1.0);
        if (alpha < 0.01) discard;
        vec3 core = mix(vColor, vec3(1.0, 0.96, 0.86), pow(tex.a, 2.2) * vHeat * 0.75);
        gl_FragColor = vec4(core * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Long-lived shimmering micro-grain cosmic dust shader created when asteroids shatter & pulverize.
 */
export function createCosmicDustShaderMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float shimmer = 0.72 + 0.28 * sin(uTime * 2.6 + aPhase);
        vAlpha = aAlpha * shimmer;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 0.5);
        gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 1.0, 14.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.a * 0.35), clamp(alpha, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Per-star sized glowing Milky Way & Starfield shader with subtle twinkling.
 */
export function createStarShaderMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
  baseOpacity = 0.94,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aTwinklePhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float twinkle = 0.78 + 0.22 * sin(uTime * 1.4 + aTwinklePhase);
        vAlpha = twinkle;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / dist), 1.1, 18.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float alpha = tex.a * vAlpha * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Event Horizon core shader: pure pitch-black light-absorbing singularity center
 * with an ultra-crisp Fresnel grazing rim.
 */
export function createEventHorizonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color('#ffaa33') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(viewDir, vNormal));
        float rim = pow(1.0 - ndotv, 11.0);
        vec3 color = uRimColor * rim * 0.55;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

/**
 * Crisp Fresnel atmospheric scattering rim shader for planets and stars.
 */
export function createPlanetAtmosphereMaterial(
  colorHex: number,
  intensity = 0.85,
  power = 3.2,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = clamp(dot(vViewDir, vNormal), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uPower);
        gl_FragColor = vec4(uColor * fresnel * uIntensity, clamp(fresnel * uIntensity, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Smooth glowing orbital tube shader with directional phase brightness trailing behind the planet.
 */
export function createOrbitTubeMaterial(
  colorHex: number,
  baseOpacity = 0.65,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uBaseOpacity: { value: baseOpacity },
      uLeadPhase: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uBaseOpacity;
      uniform float uLeadPhase;
      varying vec2 vUv;

      void main() {
        float diff = fract(uLeadPhase - vUv.x);
        float wake = smoothstep(0.52, 0.0, diff);
        float alpha = uBaseOpacity * wake * 0.9;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor * (0.9 + wake * 0.4), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * High-Definition 3D procedural photosphere shader for stars (Sun, White Dwarf, Host Stars,
 * Evolved Stages 3–7). Zero UV pole seams, razor-sharp convection granulation, magnetic sunspots,
 * animated solar flares, and physical limb darkening at any close-up zoom distance.
 */
export function createHighDefStarMaterial(options: {
  coreColor: number;
  midColor: number;
  rimColor: number;
  spotDarkness?: number;
  flareStrength?: number;
  granuleScale?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(options.coreColor) },
      uMidColor: { value: new THREE.Color(options.midColor) },
      uRimColor: { value: new THREE.Color(options.rimColor) },
      uSpotDarkness: { value: options.spotDarkness ?? 0.52 },
      uFlareStrength: { value: options.flareStrength ?? 1.0 },
      uGranuleScale: { value: options.granuleScale ?? 7.5 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      void main() {
        vLocalDir = normalize(position);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uRimColor;
      uniform float uSpotDarkness;
      uniform float uFlareStrength;
      uniform float uGranuleScale;

      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float val = 0.0;
        float amp = 0.52;
        for (int i = 0; i < 5; i++) {
          val += amp * noise3(p);
          p = p * 2.04 + vec3(13.1, -7.4, 9.2);
          amp *= 0.5;
        }
        return val;
      }

      void main() {
        vec3 p = normalize(vLocalDir);
        float t = uTime * 0.24;

        // Multi-scale boiling solar granulation + fine crisp magnetic filaments
        float macroCell = fbm3(p * (uGranuleScale * 0.48) + vec3(t * 0.4, -t * 0.25, t * 0.3));
        float gran = fbm3(p * uGranuleScale + vec3(-t * 0.65, t * 0.52, -t * 0.45));
        float fineCell = noise3(p * (uGranuleScale * 3.1) + vec3(t * 1.1, t * 0.7, 0.0));
        float ridge = 1.0 - abs(gran * 2.0 - 1.0);
        float granules = clamp(gran * 0.55 + fineCell * 0.25 + pow(ridge, 2.2) * 0.34, 0.0, 1.0);

        // Dark magnetic sunspots vs incandescent flare regions
        float spotMask = smoothstep(0.26, 0.42, macroCell);
        float flareHot = smoothstep(0.68, 0.88, macroCell * 0.65 + gran * 0.45) * uFlareStrength;

        float ndotv = clamp(dot(normalize(vViewDir), normalize(vNormal)), 0.0, 1.0);
        float limbDark = pow(ndotv, 0.42);
        float rimChromosphere = pow(1.0 - ndotv, 2.8);

        vec3 baseCol = mix(uMidColor * (1.0 - uSpotDarkness), uMidColor * 1.15, spotMask);
        baseCol = mix(baseCol, uCoreColor, smoothstep(0.32, 0.86, granules));
        baseCol += uCoreColor * flareHot * 0.78;

        // Apply physical limb darkening + glowing chromosphere corona rim
        vec3 finalCol = baseCol * (0.48 + 0.72 * limbDark) + uRimColor * rimChromosphere * 1.35;
        finalCol = finalCol / (1.0 + finalCol * 0.28);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * Relativistic bipolar plasma jet shader for evolved Pulsar & Magnetar stars (Stages 6–7).
 */
export function createPolarJetMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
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
      varying vec2 vUv;

      void main() {
        // vUv.y goes 0 at tip -> 1 at star base along Cylinder/Cone
        float axialFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float helix = 0.65 + 0.35 * sin(vUv.x * 18.85 - vUv.y * 14.0 + uTime * 9.5);
        float pulse = 0.78 + 0.22 * sin(vUv.y * 22.0 - uTime * 14.0);
        float alpha = axialFade * helix * pulse * 0.72;
        if (alpha < 0.01) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.96, 1.0), pulse * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
