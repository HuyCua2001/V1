import * as THREE from 'three';

export const MAX_DISK_COLLIDERS = 12;
export const MAX_COMPANION_BHS = 8;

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
      uDiskIntensity: { value: 1.0 },
      uGlowExtent: { value: 1.0 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uDensityCompensation: { value: 1.0 },
      uDopplerStrength: { value: 0.25 },
      uHorizonRadius: { value: 2.15 },
      uTemperatureNorm: { value: 0.1204819 },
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
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uDensityCompensation;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform float uTemperatureNorm;
      uniform vec3 uDiskTint;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vColor;
      varying float vAlpha;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = rot * p * 2.07 + vec2(11.3, 7.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float angle = aAngle + uTime * aAngularSpeed;

        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float radialWave = sin(angle * 3.0 + aPhase + uTime * 0.4) * 0.08 * mix(1.0, glowScale, 0.4);
        float r = 2.62 + (aRadius - 2.62) * glowScale + radialWave;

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

        // 2. Organic Non-Uniform Multi-Black-Hole Tidal Stripping, Spiral Shear & Horizon Fade
        float bh2Heat = 0.0;
        float bh2ShadowMask = 1.0;
        float bh2ConsumeFade = 1.0;
        if (uCompanionCount > 0) {
          vec2 flowCoord = worldPos.xz * 0.21 + vec2(cos(aPhase) * 0.42, sin(aPhase) * 0.42);
          float turbMacro = fbm2(flowCoord + vec2(uTime * 0.13, -uTime * 0.10));
          float turbFine = noise2(worldPos.xz * 0.58 - tangentDir.xz * uTime * 0.48 + vec2(aPhase * 0.37));
          float partVar = fract(sin(aPhase * 71.13 + aRadius * 13.7) * 437.54);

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
              vec3 dir2 = d2 > 0.001 ? toComp / d2 : vec3(0.0, 1.0, 0.0);
              float axisAlign = dot(hostRadialDir, bhAxis);

              // Inner tightly bound plasma resists stripping; outer tenuous disk streams smoothly across L1
              float outerLooseness = smoothstep(uHorizonRadius * 1.4, max(uHorizonRadius * 6.0, bhSep * 0.52), rHost);
              float reachJitter = 0.78 + 0.46 * turbMacro;
              float interactR = max(bhH * 10.2, bhSep * 0.86) * reachJitter;

              if (d2 < interactR) {
                float normProx = clamp(1.0 - d2 / interactR, 0.0, 1.0);
                float gravCurve = normProx * normProx * (0.42 + 0.58 * outerLooseness);
                float safeTaper = smoothstep(bhH * 0.88, bhH * 2.45, d2);
                float l1Corridor = smoothstep(-0.28, 0.78, axisAlign);
                float filamentStream = (0.40 + 1.05 * turbMacro) * (0.62 + 0.76 * turbFine);

                // Smooth gravitational pull toward companion potential well (tapers safely near horizon)
                worldPos.xyz -= dir2 * (gravCurve * safeTaper * bhH * (0.90 + 1.40 * l1Corridor) * filamentStream);

                // Turbulent swirling eddy wrap around companion without uniform rings
                vec3 vortex2 = normalize(cross(vec3(0.08 * sin(uTime * 0.3 + float(j)), 1.0, -0.08), dir2) + vec3(0.0001));
                float swirlAmount = gravCurve * bhH * (1.15 + 1.35 * (1.0 - safeTaper) + 0.95 * (turbFine - 0.5));
                worldPos.xyz += vortex2 * swirlAmount;

                // Asymmetric 3D tidal warp along overlapping streams
                float warpWave = (turbMacro - 0.48) * 1.65 + sin(angle * 2.0 - d2 * 0.32 + aPhase) * 0.32;
                worldPos.y += warpWave * gravCurve * bhH * (0.65 + 0.65 * l1Corridor);

                // Smooth horizon dissolution so particles spiral into companion instead of stacking at a hard wall
                bh2ConsumeFade = min(bh2ConsumeFade, smoothstep(bhH * 0.88, bhH * 1.56, d2));

                // Non-uniform filamentary shear heating along colliding plasma streams
                float shearCross = 0.38 + 0.62 * abs(dot(tangentDir, vortex2));
                float clashZone = smoothstep(interactR * 0.78, bhH * 1.85, d2) * smoothstep(bhH * 0.92, bhH * 2.05, d2);
                float clumpHeat = smoothstep(0.24, 0.84, turbMacro * 0.66 + turbFine * 0.44) * (0.52 + 0.48 * partVar);
                float localShock = clamp(clashZone * clumpHeat * shearCross * (0.55 + 0.80 * l1Corridor) * 1.38, 0.0, 1.0);
                bh2Heat = max(bh2Heat, localShock);
              }

              // Asymmetric ragged outer tidal tail on far side when companion passes close
              if (bhSep < 34.0 && axisAlign < -0.1) {
                float tailEnv = smoothstep(-0.1, -0.85, axisAlign) * smoothstep(34.0, 11.0, bhSep) * outerLooseness;
                float tailFil = 0.50 + 0.95 * turbMacro;
                worldPos.xyz += hostRadialDir * (tailEnv * tailFil * bhH * 1.08);
                worldPos.xyz += tangentDir * (tailEnv * tailFil * bhH * 0.62);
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
        }

        vec4 mvPosition = viewMatrix * worldPos;
        float modelScale = clamp(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.35, 6.0);
        vec3 diskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);

        // Relativistic Doppler beaming
        vec3 toCamera = normalize(cameraPosition - worldPos.xyz);
        float viewTopDown = abs(dot(diskUpWorld, toCamera));
        float doppler = dot(tangentDir, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        // Balanced disk brightness across edge-on and top-down views while keeping discrete particles crisp
        float rNorm = clamp((r - 2.62) / (22.0 * glowScale), 0.0, 1.0);
        float diskInt = clamp(uDiskIntensity, 0.1, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float angleBalance = mix(1.22, 0.72, smoothstep(0.24, 0.90, viewTopDown) * clamp((uBrightness - 0.65) * 0.38, 0.0, 1.0));
        float coreGain = pow(max(uBrightness, 0.05), 0.34) * angleBalance;
        float outerSpread = pow(max(uBrightness, 0.05), 0.70) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.28) * angleBalance;
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.04, 0.70, rNorm)) * diskInt * mix(1.0, glowInt, rNorm * 0.42);

        // Kelvin plasma temperature shift anchored at BH1 default (8500 K => 0.1204819 = vec3(1.0))
        float tDef = 0.1204819;
        vec3 coolK = vec3(1.26, 0.56, 0.30);
        vec3 hotK = vec3(0.72, 0.90, 1.48);
        vec3 tempShiftCol = uTemperatureNorm <= tDef
          ? mix(coolK, vec3(1.0), clamp(uTemperatureNorm / tDef, 0.0, 1.0))
          : mix(vec3(1.0), hotK, clamp((uTemperatureNorm - tDef) / (1.0 - tDef), 0.0, 1.0));
        vec3 baseSpectrum = aColor * tempShiftCol;

        // Luminance-preserving tinting lets user pick any disk particle color cleanly
        float tintActive = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float lum = dot(baseSpectrum, vec3(0.299, 0.587, 0.114));
        vec3 customParticleCol = uDiskTint * (0.28 + lum * 1.48);
        customParticleCol = mix(customParticleCol, mix(customParticleCol, vec3(1.0), 0.35), smoothstep(0.14, 0.0, rNorm) * 0.65);
        vec3 tintedColor = mix(baseSpectrum * uDiskTint, customParticleCol, tintActive);
        vec3 defaultLift = vec3(0.44, 0.14, 0.03) * uDiskTint;
        vec3 customLift = uDiskTint * 0.40;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, mix(defaultLift, customLift, tintActive)),
          rNorm * clamp((uBrightness - 0.85) * 0.30, 0.0, 0.62)
        );
        float innerWarmth = smoothstep(5.4 * mix(1.0, glowScale, 0.35), 2.5, r) * 0.14;
        vec3 baseCol = liftedColor * evenGain * beaming * (1.0 + innerWarmth);
        vec3 heatedCol = mix(baseCol, vec3(1.45, 1.14, 0.76) * max(coreGain, 1.0), shockHeat * 0.84);
        vec3 shockPalette = mix(vec3(1.32, 0.48, 0.14), vec3(1.72, 1.38, 0.92), smoothstep(0.25, 0.92, bh2Heat));
        heatedCol = mix(heatedCol, shockPalette * max(coreGain, 1.0), bh2Heat * 0.72);
        heatedCol = pow(max(heatedCol, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));

        // Hue-preserving highlight compression keeps particles vibrant and clearly distinct even at 8.0x brightness
        float maxChan = max(heatedCol.r, max(heatedCol.g, heatedCol.b));
        float compScale = 1.0 / (1.0 + maxChan * 0.56);
        vColor = heatedCol * compScale;

        // Primary Black Hole Light-Absorption Mask (perspective-projected silhouette of 3D horizon sphere)
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        vec3 perpVec = camToPart - rayDir * projAlong;
        float perpDist = length(perpVec);

        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        float outerFadeEnd = 25.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);
        float outerFadeStart = 15.2 * glowScale;
        float radialFade = smoothstep(outerFadeEnd, outerFadeStart, r) * smoothstep(2.58, 2.86, r);
        float brightAlphaAtten =
          clamp(1.0 / (1.0 + max(uBrightness - 1.0, 0.0) * mix(0.12, 0.34, smoothstep(0.24, 0.90, viewTopDown))), 0.36, 1.04) *
          mix(1.0, 1.16, rNorm * clamp((uBrightness - 1.0) * 0.35, 0.0, 1.0));
        vAlpha = clamp(
          radialFade *
            shadowMask *
            bh2ShadowMask *
            bh2ConsumeFade *
            wakeDim *
            uDensityCompensation *
            brightAlphaAtten *
            clamp(pow(diskInt, 0.42), 0.24, 1.32) *
            (0.74 + 0.18 * sin(aPhase + uTime * 1.7)) *
            (1.0 + shockHeat * 0.42 + bh2Heat * 0.42),
          0.0,
          0.95
        );

        float dist = max(-mvPosition.z, 0.5);
        float sizeScale = mix(1.0, modelScale, 0.72);
        gl_PointSize = clamp((aSize + shockHeat * 0.65 + bh2Heat * 0.52) * sizeScale * uPixelRatio * (185.0 / dist), 1.15, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float rad = length(gl_PointCoord - 0.5) * 2.0;
        float crispCore = mix(1.0, exp(-rad * rad * 1.35), 0.52);
        float alpha = tex.a * vAlpha * crispCore;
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
 * Volumetric 3D flared accretion plasma envelope shader (replaces the flat 2D sheet).
 * Matches the particle accretion disk's 3D radial span, 5-stop incandescent palette,
 * Doppler beaming, horizon shadow occlusion, and smooth grazing-angle limb dissolution.
 */
export function createInnerPlasmaDiskMaterial(): THREE.ShaderMaterial {
  const initialColliders = Array.from({ length: MAX_DISK_COLLIDERS }, () => new THREE.Vector4(0, 999, 0, 0));
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.0 },
      uDiskIntensity: { value: 1.0 },
      uGlowExtent: { value: 1.0 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uDopplerStrength: { value: 0.34 },
      uHorizonRadius: { value: 2.15 },
      uTemperatureNorm: { value: 0.1204819 },
      uDiskTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uGlowTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uColliders: { value: initialColliders },
      uColliderCount: { value: 0 },
      uCompanionBhs: { value: initialCompanions },
      uCompanionCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uGlowExtent;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

      void main() {
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float yScale = mix(1.0, glowScale, 0.44);

        float rBase = length(position.xz);
        vec2 dirXZ = rBase > 0.0001 ? position.xz / rBase : vec2(1.0, 0.0);
        float rScaled = 2.58 + max(rBase - 2.58, 0.0) * glowScale;
        vec3 scaledLocal = vec3(dirXZ.x * rScaled, position.y * yScale, dirXZ.y * rScaled);

        vLocalPos = scaledLocal;
        vDist = rScaled;

        vec3 scaledNorm = normalize(
          vec3(
            normal.x / max(glowScale, 0.35),
            normal.y / max(yScale, 0.35),
            normal.z / max(glowScale, 0.35)
          ) + vec3(0.0, 0.0001, 0.0)
        );
        vWorldNormal = normalize(mat3(modelMatrix) * scaledNorm);
        vTangentDir = normalize((modelMatrix * vec4(-dirXZ.y, 0.0, dirXZ.x, 0.0)).xyz);
        vDiskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);

        vec4 wp = modelMatrix * vec4(scaledLocal, 1.0);
        vWorldPos = wp.xyz;
        vHostCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBrightness;
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform float uTemperatureNorm;
      uniform vec3 uDiskTint;
      uniform vec3 uGlowTint;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(9.2, 5.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = vDist;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float outerEnd = 25.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);

        // Seamless 360-degree Keplerian differential shear (no atan branch seam)
        vec2 dir = vLocalPos.xz / max(r, 0.0001);
        float swirlDelta = (9.5 / max(r * 0.45, 1.2)) + uTime * (1.75 / pow(max(r * 0.52, 1.6), 1.08));
        float cs = cos(swirlDelta);
        float sn = sin(swirlDelta);
        vec2 rotDir = vec2(dir.x * cs - dir.y * sn, dir.x * sn + dir.y * cs);

        float streak1 = fbm(rotDir * (1.6 + r * 0.19) + vec2(r * 0.42, -uTime * 0.08));
        float streak2 = noise(rotDir * (3.4 + r * 0.36) - vec2(r * 0.72 - uTime * 0.24, 0.0));
        float filaments = 0.66 + 0.34 * (streak1 * 0.68 + streak2 * 0.32);

        // Soft 3D volumetric Fresnel limb dissolution: eliminates any sharp 2D sheet edges or silhouette lines
        vec3 toCamera = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vWorldNormal), toCamera));
        float limbRamp = smoothstep(0.015, 0.34, ndotv);
        if (limbRamp <= 0.002) discard;
        float volumetricLimb = pow(max(limbRamp, 1e-4), 1.1);

        // Smooth radial falloff matching the particle disk span
        float innerMask = smoothstep(2.56, 3.10, r);
        float outerMask = smoothstep(outerEnd, 3.6 * mix(1.0, glowScale, 0.38), r);
        float radialEnvelope = innerMask * outerMask;
        if (radialEnvelope <= 0.002) discard;

        // Exact 5-stop incandescent color progression matching the particle accretion disk
        float tNorm = clamp((r - 2.62) / (21.5 * glowScale), 0.0, 1.0);
        vec3 cWhiteHot = vec3(1.0, 0.976, 0.902);
        vec3 cGold = vec3(1.0, 0.80, 0.20);
        vec3 cOrange = vec3(1.0, 0.282, 0.0);
        vec3 cCrimson = vec3(0.478, 0.035, 0.0);
        vec3 cDarkRed = vec3(0.157, 0.008, 0.0);

        vec3 col = cDarkRed;
        if (tNorm < 0.085) {
          col = mix(cWhiteHot, cGold, tNorm / 0.085);
        } else if (tNorm < 0.26) {
          col = mix(cGold, cOrange, (tNorm - 0.085) / 0.175);
        } else if (tNorm < 0.62) {
          col = mix(cOrange, cCrimson, (tNorm - 0.26) / 0.36);
        } else {
          col = mix(cCrimson, cDarkRed, (tNorm - 0.62) / 0.38);
        }

        float tDef = 0.1204819;
        vec3 coolK = vec3(1.26, 0.56, 0.30);
        vec3 hotK = vec3(0.72, 0.90, 1.48);
        col *= uTemperatureNorm <= tDef
          ? mix(coolK, vec3(1.0), clamp(uTemperatureNorm / tDef, 0.0, 1.0))
          : mix(vec3(1.0), hotK, clamp((uTemperatureNorm - tDef) / (1.0 - tDef), 0.0, 1.0));

        // Relativistic Doppler beaming synchronized with particle disk
        float doppler = dot(normalize(vTangentDir), toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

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
            wakeCarve *= (1.0 - inside * 0.90);
            wakeGlow = max(wakeGlow, ring);
          }
        }

        // Multi-Black-Hole organic turbulent cutouts & Roche-lobe shear filaments + shadow occlusion
        float bh2Bridge = 0.0;
        float bh2ShadowMask = 1.0;
        vec3 toFrag = vWorldPos - vHostCenter;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            float d2 = length(vWorldPos - compBh.xyz);
            float d2Turb = d2 + (streak1 - 0.5) * bhH * 1.85 + (streak2 - 0.5) * bhH * 0.95;
            float inside2 = 1.0 - smoothstep(bhH * 0.88, bhH * 1.75, d2Turb);
            wakeCarve *= (1.0 - inside2 * 0.95);

            vec3 toCompHost = compBh.xyz - vHostCenter;
            float lobeAlign = smoothstep(
              -0.2,
              0.85,
              dot(normalize(toFrag + vec3(0.0001)), normalize(toCompHost + vec3(0.0001)))
            );
            float tidalFilament =
              exp(-pow(max(d2Turb - bhH * 2.1, 0.0) / (bhH * 2.2), 2.0)) *
              (0.42 + 0.58 * lobeAlign) *
              (0.45 + 0.85 * streak1 * streak2);
            bh2Bridge = max(bh2Bridge, tidalFilament);

            vec3 camToBh2 = compBh.xyz - cameraPosition;
            vec3 camToPart2 = vWorldPos - cameraPosition;
            float camBh2Dist = length(camToBh2);
            vec3 rayDir2 = camToBh2 / max(camBh2Dist, 0.001);
            float proj2 = dot(camToPart2, rayDir2);
            float perp2 = length(camToPart2 - rayDir2 * proj2);
            if (proj2 > camBh2Dist - bhH * 0.65) {
              bh2ShadowMask = min(bh2ShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perp2));
            }
          }
        }

        // Primary Black Hole Light-Absorption Shadow Mask (perspective-projected)
        vec3 camToBh = vHostCenter - cameraPosition;
        vec3 camToPart = vWorldPos - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        // Balanced plasma brightness synchronized across top-down and edge-on views
        vec3 diskUpWorld = normalize(vDiskUpWorld);
        float topDownView = abs(dot(diskUpWorld, toCamera));
        float angleComp = mix(1.28, 0.42, smoothstep(0.22, 0.88, topDownView));

        float rNorm = clamp((r - 2.62) / (22.0 * glowScale), 0.0, 1.0);
        float diskInt = clamp(uDiskIntensity, 0.1, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float coreGain = pow(max(uBrightness, 0.05), 0.34) * angleComp;
        float outerSpread = pow(max(uBrightness, 0.05), 0.68) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.26) * angleComp;
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.04, 0.70, rNorm)) * diskInt * mix(1.0, glowInt, smoothstep(0.08, 0.72, rNorm) * 0.58);

        float bodyTintAmt = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float glowTintAmt = clamp(length(vec3(1.0) - uGlowTint) * 1.45, 0.0, 1.0);
        float colLum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 customBodyCol = uDiskTint * (0.32 + colLum * 1.45);
        vec3 tintedBody = mix(col * uDiskTint, customBodyCol, bodyTintAmt);

        float outerCoronaMask = smoothstep(0.08, 0.62, rNorm);
        vec3 customGlowCol = uGlowTint * (0.40 + colLum * 1.42);
        vec3 tintedGlow = mix(tintedBody * uGlowTint, customGlowCol, glowTintAmt);
        vec3 tintedColor = mix(tintedBody, tintedGlow, max(outerCoronaMask * 0.88 * glowTintAmt, glowTintAmt * 0.62));

        vec3 defaultLift = vec3(0.40, 0.12, 0.025) * uDiskTint;
        vec3 customLift = mix(uDiskTint, uGlowTint, glowTintAmt * 0.65) * 0.40;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, mix(defaultLift, customLift, max(bodyTintAmt, glowTintAmt))),
          rNorm * clamp((uBrightness - 0.85) * 0.28, 0.0, 0.58)
        );
        float coreWhite = smoothstep(4.6 * mix(1.0, glowScale, 0.35), 2.74, r);
        vec3 litCol = liftedColor * (1.0 + coreWhite * 0.14) * evenGain * beaming;
        vec3 wakeCol = mix(vec3(1.15, 0.75, 0.36), uGlowTint * 1.25, glowTintAmt);
        vec3 bridgeCol = mix(vec3(1.38, 0.85, 0.34), uGlowTint * 1.38, glowTintAmt);
        litCol += wakeCol * wakeGlow * 0.82;
        litCol += bridgeCol * bh2Bridge * 0.72;
        litCol = pow(max(litCol, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));
        litCol = litCol / (1.0 + litCol * 0.62);

        float alpha =
          radialEnvelope *
          volumetricLimb *
          filaments *
          wakeCarve *
          shadowMask *
          bh2ShadowMask *
          (0.08 + 0.14 * coreWhite + 0.05 * (1.0 - rNorm)) *
          angleComp *
          clamp(pow(max(uBrightness, 0.05) * diskInt * mix(1.0, glowInt, 0.45), 0.44), 0.12, 1.35);
        alpha = clamp(alpha + (wakeGlow * 0.24 + bh2Bridge * 0.18) * volumetricLimb * shadowMask, 0.0, 0.58);
        if (alpha < 0.004) discard;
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
 * GPU-instanced 3D Volumetric Plasma Glow Cloud shader.
 * Renders soft view-aligned Gaussian plasma puffs distributed across the 3D flared thickness
 * of the accretion disk so edge-on, oblique, and close-up views form a seamless volumetric halo
 * around the fine particle disk (zero gl_PointSize clamping and zero 2D sheet artifacts).
 */
export function createVolumetricDiskCloudMaterial(): THREE.ShaderMaterial {
  const initialColliders = Array.from({ length: MAX_DISK_COLLIDERS }, () => new THREE.Vector4(0, 999, 0, 0));
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.0 },
      uGlowExtent: { value: 1.0 },
      uDopplerStrength: { value: 0.34 },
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
      uniform float uBrightness;
      uniform float uGlowExtent;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform vec3 uDiskTint;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec2 vQuadUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vQuadUv = uv * 2.0 - 1.0;

        float angle = aAngle + uTime * aAngularSpeed;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float yScale = mix(1.0, glowScale, 0.44);
        float r = 2.62 + (aRadius - 2.62) * glowScale + sin(angle * 2.0 + aPhase + uTime * 0.3) * 0.12;

        vec3 orbitPos = vec3(
          cos(angle) * r,
          (aHeightOffset + sin(angle * 2.0 + uTime * 0.65 + aPhase) * 0.06) * yScale,
          sin(angle) * r
        );

        vec4 worldPos = modelMatrix * vec4(orbitPos, 1.0);
        vec3 tangentDir = normalize((modelMatrix * vec4(-sin(angle), 0.0, cos(angle), 0.0)).xyz);

        // Planet bow-shock deflection & thermal boost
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
            worldPos.xyz += pushDir * (hitR * 1.15 * pushStrength);
            shockHeat = max(shockHeat, clamp(pushStrength * 0.65, 0.0, 1.0));
            if (flowAlign > 0.35 && d < hitR * 2.8) {
              wakeDim = min(wakeDim, mix(1.0, 0.48, smoothstep(0.35, 0.9, flowAlign) * pushStrength));
            }
          }
        }

        // Companion Black Hole tidal pull & shadow mask
        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 partFromHost = worldPos.xyz - bhCenterWorld;
        float rHost = max(length(partFromHost), 0.001);
        vec3 hostRadialDir = partFromHost / rHost;
        float bh2Heat = 0.0;
        float bh2ShadowMask = 1.0;
        float bh2ConsumeFade = 1.0;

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
            vec3 dir2 = d2 > 0.001 ? toComp / d2 : vec3(0.0, 1.0, 0.0);
            float outerLooseness = smoothstep(uHorizonRadius * 1.4, max(uHorizonRadius * 6.0, bhSep * 0.52), rHost);
            float interactR = max(bhH * 10.0, bhSep * 0.82);

            if (d2 < interactR) {
              float normProx = clamp(1.0 - d2 / interactR, 0.0, 1.0);
              float gravCurve = normProx * normProx * (0.42 + 0.58 * outerLooseness);
              float safeTaper = smoothstep(bhH * 0.88, bhH * 2.45, d2);
              float l1Corridor = smoothstep(-0.28, 0.78, dot(hostRadialDir, bhAxis));
              worldPos.xyz -= dir2 * (gravCurve * safeTaper * bhH * (0.85 + 1.25 * l1Corridor));
              vec3 vortex2 = normalize(cross(vec3(0.0, 1.0, 0.0), dir2) + vec3(0.0001));
              worldPos.xyz += vortex2 * (gravCurve * bhH * (1.0 + (1.0 - safeTaper)));
              bh2ConsumeFade = min(bh2ConsumeFade, smoothstep(bhH * 0.88, bhH * 1.65, d2));
              bh2Heat = max(bh2Heat, clamp(normProx * (0.45 + 0.55 * l1Corridor) * safeTaper, 0.0, 0.85));
            }

            vec3 camToBh2 = compBh.xyz - cameraPosition;
            vec3 camToPart2 = worldPos.xyz - cameraPosition;
            float camBh2Dist = length(camToBh2);
            vec3 rayDir2 = camToBh2 / max(camBh2Dist, 0.001);
            float proj2 = dot(camToPart2, rayDir2);
            float perp2 = length(camToPart2 - rayDir2 * proj2);
            if (proj2 > camBh2Dist - bhH * 0.65) {
              bh2ShadowMask = min(bh2ShadowMask, smoothstep(bhH * 0.86, bhH * 1.12, perp2));
            }
          }
        }

        // Primary Black Hole Light-Absorption Shadow Mask
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        // Relativistic Doppler beaming
        vec3 toCamera = normalize(cameraPosition - worldPos.xyz);
        float doppler = dot(tangentDir, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        // Evenly distributed volumetric radiance matching particle disk
        float rNorm = clamp((r - 2.62) / (22.0 * glowScale), 0.0, 1.0);
        float coreGain = pow(max(uBrightness, 0.05), 0.36);
        float outerSpread = pow(max(uBrightness, 0.05), 0.82) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.50);
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.04, 0.70, rNorm));

        vec3 tintedColor = aColor * uDiskTint;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, vec3(0.45, 0.13, 0.03) * uDiskTint),
          rNorm * clamp((uBrightness - 0.85) * 0.35, 0.0, 0.70)
        );
        vec3 baseCol = liftedColor * evenGain * beaming;
        baseCol = mix(baseCol, vec3(1.42, 1.10, 0.74) * max(coreGain, 1.0), shockHeat * 0.75);
        baseCol = mix(baseCol, vec3(1.52, 1.18, 0.78) * max(coreGain, 1.0), bh2Heat * 0.62);
        vColor = baseCol / (1.0 + baseCol * 0.52);

        float outerFadeEnd = 25.8 * mix(1.0, max(uGlowExtent, 0.35), 0.80);
        float outerFadeStart = 15.0 * glowScale;
        float radialFade = smoothstep(outerFadeEnd, outerFadeStart, r) * smoothstep(2.58, 3.08, r);
        float brightAtten =
          mix(1.0, 0.72, clamp((uBrightness - 1.0) * 0.25, 0.0, 1.0)) *
          mix(1.0, 1.20, rNorm * clamp((uBrightness - 1.0) * 0.42, 0.0, 1.0));

        vAlpha = clamp(
          radialFade *
            shadowMask *
            bh2ShadowMask *
            bh2ConsumeFade *
            wakeDim *
            brightAtten *
            (0.042 + 0.014 * sin(aPhase + uTime * 1.1)) *
            (1.0 + shockHeat * 0.35 + bh2Heat * 0.35),
          0.0,
          0.14
        );

        // True view-space billboarding scaled in 3D world units
        float modelScale = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        float puffWorldSize = aSize * mix(1.0, glowScale, 0.56) * modelScale;
        vec4 mvCenter = viewMatrix * worldPos;
        mvCenter.xy += position.xy * puffWorldSize;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vQuadUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d2 = dot(vQuadUv, vQuadUv);
        if (d2 >= 1.0) discard;

        // Ultra-smooth mathematical Gaussian envelope with zero square edges
        float edge = smoothstep(1.0, 0.0, d2);
        float gauss = exp(-d2 * 4.0) * edge * edge;
        float alpha = gauss * vAlpha;
        if (alpha < 0.002) discard;

        gl_FragColor = vec4(vColor, alpha);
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
export function createLensingHaloMaterial(horizonUv = 0.335): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uLightBending: { value: 1.0 },
      uGlowExtent: { value: 1.0 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uSpinDir: { value: 1.0 },
      uQuadScale: { value: 1.0 },
      uHorizonUv: { value: horizonUv },
      uTemperatureNorm: { value: 0.1204819 },
      uLensingTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uDiskRight2D: { value: new THREE.Vector2(1.0, 0.0) },
      uDiskUp2D: { value: new THREE.Vector2(0.0, 1.0) },
      uDiskTiltCos: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vPerspBoost;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float modelScale = max(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.001);
        float camDistLocal = length(cameraPosition - centerWorld) / modelScale;
        float ratio = clamp(2.48 / max(camDistLocal, 2.68), 0.0, 0.90);
        vPerspBoost = 1.0 / sqrt(max(1.0 - ratio * ratio, 0.18));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uLightBending;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uSpinDir;
      uniform float uQuadScale;
      uniform float uHorizonUv;
      uniform float uTemperatureNorm;
      uniform vec3 uLensingTint;
      uniform vec2 uDiskRight2D;
      uniform vec2 uDiskUp2D;
      uniform float uDiskTiltCos;
      varying vec2 vUv;
      varying float vPerspBoost;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(7.9, 4.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = length(vUv);
        float gExt = max(uGlowExtent, 0.45);
        float qScale = max(uQuadScale, 0.65);
        float horOut = (uHorizonUv * vPerspBoost) / qScale;
        float horIn = horOut * 0.96;

        // Smooth edge absorption pinned accurately to the perspective-projected Event Horizon silhouette
        float horizonEdge = smoothstep(horIn, horOut, r);
        if (horizonEdge <= 0.001) discard;

        vec2 eqRight = normalize(uDiskRight2D + vec2(0.0001, 0.0));
        vec2 eqUp = normalize(uDiskUp2D + vec2(0.0, 0.0001));
        vec2 diskCoord = vec2(dot(vUv, eqRight), dot(vUv, eqUp));

        float normScale = 0.326 / max(uHorizonUv, 0.1);
        float bend = clamp(uLightBending, 0.2, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float edgeOn = 1.0 - smoothstep(0.18, 0.90, abs(uDiskTiltCos));
        float smallExtRatio = clamp((1.0 - gExt) / 0.55, 0.0, 1.0);
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;

        // Continuous Gargantua bell-curve dome on far side + clean circular Einstein arc on near side (zero sign flip!)
        float dx_n = diskCoord.x / max(horOut, 1e-4);
        float dyRaw = diskCoord.y / max(horOut, 1e-4);
        float dyPos = dyRaw;
        float dyNeg = -dyRaw;
        float r_n = r / max(horOut, 1e-4);
        float rCircle = max(r_n - 1.0, 0.0);

        float topDom = smoothstep(-0.26, 0.26, uDiskTiltCos);
        float botDom = 1.0 - topDom;

        float skirtHeight = mix(0.46, 0.64, clamp(bend * 0.36, 0.0, 1.0)) * mix(0.84, 1.15, clamp((gExt - 0.5) / 1.5, 0.0, 1.0));
        float wingFlare = (1.35 + 0.62 * bend) * mix(0.85, 1.15, clamp((gExt - 0.5) / 1.5, 0.0, 1.0));
        float xSmooth = smoothstep(0.55, 1.45, abs(dx_n));

        float posBellWing = xSmooth * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * topDom;
        float negBellWing = xSmooth * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * botDom;
        float posSpread = 1.0 + wingFlare * posBellWing;
        float negSpread = 1.0 + wingFlare * negBellWing;

        float hemiBias = 0.05 * (topDom - botDom);
        float hemiFade = smoothstep(-0.28, 0.28, dyRaw + hemiBias);
        float posMask = mix(1.0, hemiFade, edgeOn);
        float negMask = mix(0.0, 1.0 - hemiFade, edgeOn);
        float posWeight = posMask;
        float shapedR = horOut * (1.0 + rCircle / mix(negSpread, posSpread, posWeight));

        float distOut = max((r - horOut) * normScale * qScale, 0.0);
        float upperSpan = mix(0.80, 1.46, clamp(bend * 0.42, 0.0, 1.15)) * mix(1.0, gExt, 0.46);
        float lowerSpan = mix(0.66, 1.14, clamp(bend * 0.34, 0.0, 1.15)) * mix(1.0, gExt, 0.40);
        float posSpan = mix(upperSpan, mix(lowerSpan, upperSpan, topDom), edgeOn);
        float negSpan = mix(upperSpan, mix(lowerSpan, upperSpan, botDom), edgeOn);
        float posDistOut = max(distOut / max(posSpan * posSpread, 0.30), 0.0);
        float negDistOut = max(distOut / max(negSpan * negSpread, 0.28), 0.0);

        float posStr = mix(0.84, 1.0, topDom) * posMask;
        float negStr = mix(0.84, 1.0, botDom) * negMask;

        // Keplerian spiral lensing flow synchronized with the accretion disk's spin
        float diskAng = atan(diskCoord.y, diskCoord.x);
        float logR = log(max(shapedR / max(horOut, 0.02), 1.0));
        float spiralAngle = diskAng * spinSign - uTime * (0.48 / (1.0 + logR * 1.15)) + logR * (3.6 + 1.1 * bend) * spinSign;
        float swirlStreams = 0.68 + 0.32 * fbm2(vec2(cos(spiralAngle) * 2.1 + logR * 2.4, sin(spiralAngle) * 2.1 - uTime * 0.16));
        float softShimmer = swirlStreams * (0.90 + 0.10 * sin(diskAng * 4.0 * spinSign - uTime * 1.25 + logR * 4.8));

        float polarCurve = 0.92 + 0.12 * swirlStreams;
        float dopplerSide = 1.0 + (diskCoord.x / max(r, 0.001)) * spinSign * 0.16 * edgeOn;
        float photonDoppler = mix(1.0, dopplerSide, 0.18);

        // Continuous Einstein photon ring pinned accurately to the perspective-corrected horizon
        float ringCenter = (uHorizonUv * vPerspBoost * 1.045) / qScale;
        float ringWidth = (0.025 / normScale) / qScale * mix(0.88, 1.25, clamp((bend - 1.0) * 0.4, 0.0, 1.0));
        float ringDist = (r - ringCenter) / max(ringWidth, 1e-4);
        float photonRing = exp(-ringDist * ringDist) * mix(1.08, 0.92, smallExtRatio * 0.45);
        vec3 photonCol = vec3(1.0, 0.86, 0.44) * photonRing * (0.92 + 0.10 * sin(diskAng * 3.0 * spinSign - uTime * 1.4));

        // Smooth curved bell-dome aura on far side + concentric circular arc on near side + smooth disk-edge wing flow
        float kInner = mix(6.2, 7.4, smallExtRatio);
        float kMid = mix(3.2, 4.1, smallExtRatio);
        float kOuter = mix(1.75, 2.30, smallExtRatio);
        float innerAura = (exp(-posDistOut * kInner) * posStr + exp(-negDistOut * kInner) * negStr) * 0.50;
        float midAura = (exp(-posDistOut * kMid) * posStr + exp(-negDistOut * kMid) * negStr) * 0.35;
        float outerAura = (exp(-posDistOut * kOuter) * posStr + exp(-negDistOut * kOuter) * negStr) * 0.21;
        float wingBase =
          xSmooth *
          smoothstep(0.66, 1.40, abs(dx_n)) *
          exp(-max(abs(dx_n) - 1.12, 0.0) / max(1.45 * gExt * mix(0.85, 1.38, clamp(bend * 0.40, 0.0, 1.0)), 0.45)) *
          edgeOn *
          (0.38 + 0.20 * smallExtRatio);
        float posWing = smoothstep(-0.36, 0.06, dyPos) * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight * 0.86, 1e-4)) * topDom;
        float negWing = smoothstep(-0.36, 0.06, dyNeg) * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight * 0.86, 1e-4)) * botDom;
        float eqWingBoost = wingBase * (posWing + negWing);
        float eqBridge =
          exp(-(dyRaw * dyRaw) / max(skirtHeight * skirtHeight * 0.36, 1e-4)) *
          exp(-distOut / max(0.46 * mix(1.0, gExt, 0.42), 0.22)) *
          smoothstep(0.45, 1.05, abs(dx_n)) *
          edgeOn *
          0.22;

        float topToBottomTint = clamp(0.5 - dyRaw * (0.36 * (topDom - botDom) * edgeOn), 0.0, 1.0);
        vec3 amberGlow = vec3(1.0, 0.64, 0.20);
        vec3 fieryGlow = vec3(0.96, 0.36, 0.14);
        vec3 deepNebulaTint = mix(vec3(0.32, 0.12, 0.38), vec3(0.76, 0.15, 0.18), topToBottomTint);

        vec3 auraCol =
          (amberGlow * (innerAura + eqWingBoost + eqBridge) +
          fieryGlow * midAura +
          deepNebulaTint * outerAura) * softShimmer * glowInt;

        float tDef = 0.1204819;
        vec3 coolK = vec3(1.24, 0.58, 0.34);
        vec3 hotK = vec3(0.76, 0.92, 1.42);
        vec3 tempShiftCol = uTemperatureNorm <= tDef
          ? mix(coolK, vec3(1.0), clamp(uTemperatureNorm / tDef, 0.0, 1.0))
          : mix(vec3(1.0), hotK, clamp((uTemperatureNorm - tDef) / (1.0 - tDef), 0.0, 1.0));
        photonCol *= tempShiftCol * photonDoppler;
        auraCol *= tempShiftCol * dopplerSide;

        float outerFade = smoothstep(0.98, 0.22, r);
        if (outerFade <= 0.001) discard;
        float edgeFeather = outerFade * outerFade * (1.28 - 0.28 * outerFade);
        float lensTintAmt = clamp(length(vec3(1.0) - uLensingTint) * 1.45, 0.0, 1.0);
        float photonLum = dot(photonCol, vec3(0.299, 0.587, 0.114));
        float auraLum = dot(auraCol, vec3(0.299, 0.587, 0.114));
        vec3 finalPhotonCol = mix(photonCol, uLensingTint * (photonLum * 1.55), lensTintAmt);
        vec3 finalAuraCol = mix(auraCol, uLensingTint * (auraLum * 1.48), lensTintAmt);
        vec3 rawRgb = max((finalPhotonCol + finalAuraCol * polarCurve) * horizonEdge * edgeFeather * uIntensity, vec3(0.0));
        rawRgb = pow(max(rawRgb, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));
        vec3 finalRgb = rawRgb / (1.0 + rawRgb * 0.42);
        float finalAlpha = clamp(
          (photonRing * 0.76 + (innerAura + midAura + outerAura + eqWingBoost + eqBridge) * polarCurve * softShimmer * glowInt) *
            horizonEdge *
            edgeFeather *
            pow(max(uIntensity, 0.05), 0.78),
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
 * Volumetric animated procedural fireball shader with multi-octave plasma turbulence
 * and soft feathered outer edges that dissolve cleanly into dark space.
 */
export function createExplosionFireballMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uSeed: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#fff5d6') },
      uMidColor: { value: new THREE.Color('#ff6b1a') },
      uEdgeColor: { value: new THREE.Color('#5a1004') },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      uniform float uSeed;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        // Multi-frequency organic billowing expansion instead of a simple uniform sphere
        float billow1 =
          sin(position.x * 4.4 + uSeed + uProgress * 6.2) *
          cos(position.y * 4.1 - uSeed * 1.3 + uProgress * 4.8) *
          sin(position.z * 4.6 + uSeed * 0.7);
        float billow2 =
          cos((position.x + position.z) * 6.8 - uSeed * 0.8 + uProgress * 8.1) *
          sin((position.y - position.x) * 6.2 + uSeed * 1.1);
        float disp = 1.0 + (billow1 * 0.65 + billow2 * 0.35) * (0.10 + uProgress * 0.22);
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
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.06 + vec3(5.7, -3.9, 7.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float ndotv = clamp(dot(normalize(vViewDir), normalize(vNormal)), 0.0, 1.0);
        vec3 p = vLocalPos * 2.9 + vec3(uSeed, uProgress * 2.2, -uSeed * 0.65);
        float warp = fbm3(p);
        float fbm = fbm3(p * 1.45 + vec3(warp * 1.25 - 0.5, -uProgress * 3.1, warp * 0.8));

        // Eroding plasma filaments carve organic wisps toward the outer silhouette
        float wispMask = smoothstep(0.18 + uProgress * 0.24, 0.78, fbm + ndotv * 0.36);

        // Rich multi-temperature gradient: deep smoldering ember -> fiery plasma -> incandescent white core
        float heat = clamp((1.0 - uProgress * 0.86) * (0.48 + ndotv * 0.68) + (fbm - 0.48) * 0.62, 0.0, 1.35);
        vec3 ember = uEdgeColor * 0.85;
        vec3 midGlow = mix(uEdgeColor, uMidColor, smoothstep(0.08, 0.52, heat));
        vec3 col = mix(ember, midGlow, smoothstep(0.02, 0.32, heat));
        col = mix(col, mix(uMidColor, uCoreColor, 0.55), smoothstep(0.46, 0.78, heat));
        col = mix(col, uCoreColor, smoothstep(0.76, 1.08, heat));

        // Bright glowing plasma veins peeking through darker outer turbulence
        float veins = pow(clamp(fbm, 0.0, 1.0), 2.4) * smoothstep(0.15, 0.85, ndotv) * (1.0 - uProgress * 0.65);
        col += uCoreColor * veins * 0.75;
        col = col * (0.9 + (1.0 - uProgress) * 0.55);
        col = col / (1.0 + col * 0.32);

        // Ultra-soft feathered limb fade so zero sharp circular ball edge ever appears against black space
        float softSphere = pow(ndotv, 1.95);
        float edgeFeather = smoothstep(0.0, 0.38, ndotv);
        float fadeOut = pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.48);
        float alpha = clamp(softSphere * edgeFeather * fadeOut * (0.35 + wispMask * 0.92), 0.0, 0.92);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Fluid directional atmospheric ablation & burning plasma shell shader for planets
 * colliding with or eroded by accretion disk particles.
 */
export function createAtmosphericAblationMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uHitRatio: { value: 0 },
      uFlowDir: { value: new THREE.Vector3(1, 0, 0) },
      uIsCyan: { value: 0.0 },
      uColorHot: { value: new THREE.Color(0xfff2c6) },
      uColorFire: { value: new THREE.Color(0xff5e14) },
      uColorIon: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uFlowDir;
      varying vec3 vWorldNormal;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 nWorld = normalize(mat3(modelMatrix) * normal);
        vWorldNormal = nWorld;
        vViewNormal = normalize(normalMatrix * normal);
        float windDot = dot(nWorld, -normalize(uFlowDir));
        // Subtle aerodynamic bow compression windward + billowing plasma wake leeward
        float wakePush = smoothstep(-0.15, -0.95, windDot) * 0.14 * clamp(uIntensity, 0.0, 1.4);
        float flutter = sin(dot(nWorld, uFlowDir) * 7.0 - uTime * 7.5 + position.y * 5.0) * 0.018 * clamp(uIntensity, 0.0, 1.2);
        vec3 displaced = position * (1.0 + wakePush + flutter);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uHitRatio;
      uniform vec3 uFlowDir;
      uniform float uIsCyan;
      uniform vec3 uColorHot;
      uniform vec3 uColorFire;
      uniform vec3 uColorIon;

      varying vec3 vWorldNormal;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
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
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.08 + vec3(1.7, 3.1, 2.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float intensity = max(0.0, uIntensity);
        if (intensity < 0.005) discard;

        vec3 n = normalize(vWorldNormal);
        vec3 flow = normalize(uFlowDir);
        float fresnel = pow(clamp(1.0 - abs(dot(normalize(vViewDir), normalize(vViewNormal))), 0.0, 1.0), 2.1);
        float windward = dot(n, -flow);

        // Advected silky atmospheric flame ribbons streaming windward -> leeward
        vec3 advectP = n * 3.8 - flow * (uTime * 2.35);
        float flameA = fbm3(advectP);
        float flameB = fbm3(advectP * 1.9 + vec3(0.0, uTime * 0.7, 0.0));
        float streaks = smoothstep(0.28, 0.86, flameA * 0.65 + flameB * 0.45);

        // Compressed bow-shock stagnation arc + glowing terminator + wispy wake
        float bowArc = pow(smoothstep(-0.35, 0.92, windward), 1.45);
        float wakeVeil = smoothstep(0.25, -0.85, windward) * (0.35 + 0.65 * streaks);
        float shell = clamp(bowArc * (0.62 + 0.52 * streaks) + wakeVeil * (0.45 + uHitRatio * 0.55) + 0.16 * fresnel, 0.0, 1.45);

        vec3 fireBase = mix(uColorFire, uColorIon, clamp(uIsCyan * 0.85, 0.0, 1.0));
        vec3 crestHot = mix(uColorHot, vec3(0.84, 0.97, 1.0), clamp(uIsCyan * 0.6, 0.0, 1.0));
        vec3 emberDeep = mix(vec3(0.75, 0.12, 0.03), vec3(0.25, 0.28, 0.92), clamp(uIsCyan * 0.75, 0.0, 1.0));

        vec3 col = mix(emberDeep, fireBase, smoothstep(0.12, 0.62, streaks + bowArc * 0.35));
        col = mix(col, crestHot, smoothstep(0.58, 1.12, bowArc * (0.7 + 0.45 * streaks) + uHitRatio * 0.25));

        float alpha = clamp(shell * intensity * (0.68 + uHitRatio * 0.45), 0.0, 0.95);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * shell * intensity * 1.18, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Curved spacetime-bent tidal gas siphon funnel shader for gas giants stripped by a black hole.
 */
export function createGasTidalSiphonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uLength: { value: 1.0 },
      uBendDir: { value: new THREE.Vector3(1, 0, 0) },
      uBendAmount: { value: 0.35 },
      uGasColor: { value: new THREE.Color(0xf59e0b) },
      uHotColor: { value: new THREE.Color(0xfff3cf) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBendDir;
      uniform float uBendAmount;
      varying vec2 vUv;
      varying float vAlong;
      varying vec3 vViewNorm;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        // Cylinder local Y goes from 0 (planet L1 lobe) to +1 (toward BH)
        float t = clamp(position.y, 0.0, 1.0);
        vAlong = t;

        // Smooth relativistic geodesic curve bending into the accretion spiral
        float pinch = mix(1.0, 0.16, pow(t, 0.62));
        float wave = sin(t * 9.0 - uTime * 4.8) * 0.06 * t;
        vec3 p = position;
        p.x = p.x * pinch + uBendDir.x * (t * t * uBendAmount + wave);
        p.z = p.z * pinch + uBendDir.z * (t * t * uBendAmount + wave);
        p.y = position.y + uBendDir.y * (t * t * uBendAmount);

        vViewNorm = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uGasColor;
      uniform vec3 uHotColor;
      varying vec2 vUv;
      varying float vAlong;
      varying vec3 vViewNorm;
      varying vec3 vViewDir;

      void main() {
        float op = clamp(uOpacity, 0.0, 1.0);
        if (op < 0.008) discard;

        float theta = vUv.x * 6.2831853;
        float flow1 = 0.5 + 0.5 * sin(theta * 3.0 + vAlong * 12.0 - uTime * 5.6);
        float flow2 = 0.5 + 0.5 * cos(theta * 5.0 - vAlong * 18.0 - uTime * 7.8);
        float wisps = smoothstep(0.2, 0.9, flow1 * 0.6 + flow2 * 0.45);

        float fresnel = clamp(abs(dot(normalize(vViewDir), normalize(vViewNorm))), 0.0, 1.0);
        float softVol = pow(fresnel, 0.85);
        float endFade = smoothstep(0.0, 0.14, vAlong) * smoothstep(1.0, 0.64, vAlong);

        vec3 col = mix(uGasColor, uHotColor, smoothstep(0.25, 0.95, vAlong) * 0.72 + wisps * 0.2);
        float alpha = op * endFade * softVol * (0.28 + 0.72 * wisps);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * (1.1 + vAlong * 0.8), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Supersonic radial plasma shockwave shader with organic turbulent wisps & seamless radial feathering.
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

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float r = length(vLocal);
        if (r > 0.99 || r < 0.16) discard;
        vec2 dir = vLocal / max(r, 0.0001);

        // Seamless polar FBM noise (sample using Cartesian dir to avoid atan seam)
        float n1 = noise2(dir * 3.8 + vec2(uProgress * 2.4, -uProgress * 1.8));
        float n2 = noise2(dir * 8.4 - vec2(uProgress * 3.6, uProgress * 2.2) + n1 * 1.2);
        float turb = n1 * 0.62 + n2 * 0.38;

        // Warped organic Mach front + trailing diffuse ionization haze
        float rWarp = r + (turb - 0.5) * 0.09;
        float leadCrest = exp(-pow((rWarp - 0.72) / 0.105, 2.0));
        float trailHaze = exp(-pow((rWarp - 0.52) / 0.19, 2.0)) * 0.42;
        float softEnvelope = smoothstep(0.16, 0.46, r) * smoothstep(0.99, 0.66, r);

        float wisp = 0.55 + 0.65 * turb;
        float fade = pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.62);
        float intensity = (leadCrest * 0.92 + trailHaze) * wisp * softEnvelope * fade;
        if (intensity < 0.008) discard;

        vec3 deepTone = uColor * 0.58;
        vec3 col = mix(deepTone, uColor, smoothstep(0.28, 0.74, r));
        col = mix(col, vec3(1.0, 0.96, 0.9), leadCrest * (1.0 - uProgress * 0.75) * 0.68);
        col = col / (1.0 + col * 0.34);

        gl_FragColor = vec4(col, clamp(intensity * 0.84, 0.0, 0.9));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// =============================================================================
// 3RD INDEPENDENT CINEMATIC BLACK HOLE (GARGANTUA / SPACE-TELESCOPE REALISM)
// =============================================================================

/**
 * Pure pitch-black Event Horizon with razor-crisp relativistic ice-white / pale-blue photon rim.
 */
export function createCinematicEventHorizonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#000000') },
      uRimColor: { value: new THREE.Color('#dbeafe') },
      uContrast: { value: 1.18 },
      uLensingIntensity: { value: 1.35 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uContrast;
      uniform float uLensingIntensity;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float ndotv = clamp(dot(n, v), 0.0, 1.0);
        float rimSharp = pow(max(1.0 - ndotv, 1e-4), mix(6.5, 9.5, clamp((uContrast - 0.5) * 0.5, 0.0, 1.0)));
        float shimmer = 0.94 + 0.06 * sin(n.y * 8.0 + uTime * 1.4);
        vec3 col = uCoreColor + uRimColor * rimSharp * 0.42 * clamp(uLensingIntensity, 0.2, 3.0) * shimmer;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Local deep cosmic navy-blue volumetric space backdrop surrounding BH3 & its clones
 * with smooth feathering to zero alpha so it never disrupts BH1's space environment.
 */
export function createCinematicSpaceBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSpaceTint: { value: new THREE.Color('#040c1e') },
      uGlowTint: { value: new THREE.Color('#1e3a8a') },
      uGlowIntensity: { value: 1.15 },
      uBlurSoftness: { value: 0.75 },
      uContrast: { value: 1.18 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSpaceTint;
      uniform vec3 uGlowTint;
      uniform float uGlowIntensity;
      uniform float uBlurSoftness;
      uniform float uContrast;
      varying vec2 vUv;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        float r = length(vUv);
        if (r >= 0.98) discard;

        float feather = pow(smoothstep(0.98, 0.14, r), mix(2.2, 1.35, clamp(uBlurSoftness * 0.5, 0.0, 1.0)));
        float innerMist = exp(-r * r * 5.2) * 0.42 * clamp(uGlowIntensity, 0.1, 3.0);
        float dither = (hash2(vUv * 412.0) - 0.5) * 0.008;

        vec3 deepNavy = uSpaceTint * mix(0.75, 1.15, clamp(uContrast * 0.55, 0.0, 1.2));
        vec3 outerGlow = mix(deepNavy, uGlowTint * 0.34, innerMist);
        vec3 finalCol = max(outerGlow + dither, vec3(0.0));
        float alpha = clamp(feather * 0.88, 0.0, 0.92);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

/**
 * Analytic 3D View-Space Relativistic Gravitational Lensing Arch & Photon Sphere Halo for BH3.
 * Renders the iconic Gargantua upper & lower warped disk arches flaring seamlessly into horizontal
 * equatorial wings, crisp Einstein photon ring, bent light rays, and subtle outer caustic arcs.
 */
export function createCinematicLensingArchMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpinDir: { value: 1.0 },
      uSwirlIntensity: { value: 1.15 },
      uLightBending: { value: 1.25 },
      uLensingIntensity: { value: 1.35 },
      uGlowIntensity: { value: 1.15 },
      uDiskBrightness: { value: 1.25 },
      uGlowExtent: { value: 1.1 },
      uBlurSoftness: { value: 0.75 },
      uContrast: { value: 1.18 },
      uTemperatureNorm: { value: 0.35 },
      uDopplerStrength: { value: 0.34 },
      uLensingTint: { value: new THREE.Color('#ffffff') },
      uGlowTint: { value: new THREE.Color('#ffffff') },
      uDiskTint: { value: new THREE.Color('#ffffff') },
      uDiskRight2D: { value: new THREE.Vector2(1.0, 0.0) },
      uDiskUp2D: { value: new THREE.Vector2(0.0, 1.0) },
      uDiskTiltCos: { value: 0.12 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXY;
      varying float vSilR;
      void main() {
        vLocalXY = position.xy;
        vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float modelScale = max(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.001);
        float camDistLocal = length(cameraPosition - centerWorld) / modelScale;
        float ratio = clamp(2.56 / max(camDistLocal, 2.75), 0.0, 0.92);
        vSilR = 2.56 / sqrt(max(1.0 - ratio * ratio, 0.15));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpinDir;
      uniform float uSwirlIntensity;
      uniform float uLightBending;
      uniform float uLensingIntensity;
      uniform float uGlowIntensity;
      uniform float uDiskBrightness;
      uniform float uGlowExtent;
      uniform float uBlurSoftness;
      uniform float uContrast;
      uniform float uTemperatureNorm;
      uniform float uDopplerStrength;
      uniform vec3 uLensingTint;
      uniform vec3 uGlowTint;
      uniform vec3 uDiskTint;
      uniform vec2 uDiskRight2D;
      uniform vec2 uDiskUp2D;
      uniform float uDiskTiltCos;
      varying vec2 vLocalXY;
      varying float vSilR;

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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + vec2(8.7, 5.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 eqR = normalize(uDiskRight2D + vec2(0.0001, 0.0));
        vec2 eqU = normalize(uDiskUp2D + vec2(0.0, 0.0001));
        vec2 p = vec2(dot(vLocalXY, eqR), dot(vLocalXY, eqU));
        float r = length(p);

        // Keep central shadow strictly locked to the perspective-projected 3D Event Horizon sphere
        float horR = max(vSilR, 2.56);
        float horMask = smoothstep(horR - 0.04, horR + 0.06, r);
        if (horMask <= 0.002) discard;

        float soft = clamp(uBlurSoftness, 0.1, 2.5);
        float bend = clamp(uLightBending, 0.2, 3.0);
        float glowExt = max(uGlowExtent, 0.45);
        float swirl = clamp(uSwirlIntensity, 0.1, 3.5);
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float edgeOn = 1.0 - smoothstep(0.24, 0.86, abs(uDiskTiltCos));

        // Continuous Gargantua bell-curve dome on far side + clean circular Einstein arc on near side (zero sign flip!)
        float dx_n = p.x / horR;
        float dyRaw = p.y / horR;
        float dyPos = dyRaw;
        float dyNeg = -dyRaw;
        float r_n = r / horR;
        float rCircle = max(r_n - 1.0, 0.0);

        float topDom = smoothstep(-0.26, 0.26, uDiskTiltCos);
        float botDom = 1.0 - topDom;

        float skirtHeight = mix(0.48, 0.68, clamp(bend * 0.36, 0.0, 1.0)) * mix(0.84, 1.15, clamp((glowExt - 0.5) / 1.5, 0.0, 1.0));
        float wingFlare = (1.42 + 0.62 * clamp(bend, 0.2, 2.6)) * mix(0.85, 1.15, clamp((glowExt - 0.5) / 1.5, 0.0, 1.0));
        float xSmooth = smoothstep(0.55, 1.45, abs(dx_n));

        float posBellWing = xSmooth * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * topDom;
        float negBellWing = xSmooth * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * botDom;
        float posSpread = 1.0 + wingFlare * posBellWing;
        float negSpread = 1.0 + wingFlare * negBellWing;

        float hemiBias = 0.02 * (topDom - botDom);
        float hemiFade = smoothstep(-0.28, 0.28, dyRaw + hemiBias);
        float posMask = mix(1.0, hemiFade, edgeOn);
        float negMask = mix(0.0, 1.0 - hemiFade, edgeOn);
        float posWeight = posMask;

        float posArchDist = (rCircle * horR) / max(posSpread, 1.0);
        float negArchDist = (rCircle * horR) / max(negSpread, 1.0);
        float archDist = mix(negArchDist, posArchDist, posWeight);
        float bWarp = horR + archDist;

        // 1. Razor-sharp Einstein Photon Sphere Ring pinned to the perspective Event Horizon silhouette
        float photonWidth = mix(0.055, 0.145, clamp(soft * 0.48, 0.0, 1.0));
        float photonRing = exp(-pow((r - (horR + 0.04)) / max(photonWidth, 0.02), 2.0)) * 1.14;

        // 2. Continuous Far-Side Bell-Curve Dome + Clean Near-Side Circular Einstein Arc (zero wave banding)
        float upperScale = mix(3.4, 7.2, clamp(bend * 0.42, 0.0, 1.0)) * mix(1.0, glowExt, 0.46);
        float lowerScale = mix(2.7, 5.1, clamp(bend * 0.34, 0.0, 1.0)) * mix(1.0, glowExt, 0.40);
        float posScale = mix(upperScale, mix(lowerScale, upperScale, topDom), edgeOn);
        float negScale = mix(upperScale, mix(lowerScale, upperScale, botDom), edgeOn);
        float posStr = mix(0.88, 1.0, topDom) * posMask;
        float negStr = mix(0.88, 1.0, botDom) * negMask;

        float posNormD = posArchDist / max(posScale * 0.58, 0.72);
        float negNormD = negArchDist / max(negScale * 0.58, 0.66);
        float posEnv =
          smoothstep(horR - 0.02, horR + 0.22, r) *
          (0.68 * exp(-pow(posNormD, 1.32)) + 0.32 * exp(-posNormD * 0.82)) *
          posStr;
        float negEnv =
          smoothstep(horR - 0.02, horR + 0.22, r) *
          (0.68 * exp(-pow(negNormD, 1.32)) + 0.32 * exp(-negNormD * 0.82)) *
          negStr;
        float archEnv = posEnv + negEnv;
        float archOuterScale = mix(negScale, posScale, posWeight);

        // Smooth secondary relativistic lensing skirt anchored to the photon sphere (no detached stripe rings)
        float softSpread = 1.0 + 0.28 * clamp(soft, 0.1, 2.5);
        float posCaustic =
          smoothstep(horR, horR + 0.26, r) *
          exp(-pow(posArchDist / max((0.95 + 0.48 * bend) * softSpread, 0.45), 1.45)) *
          mix(0.24, 0.32, topDom) *
          posMask;
        float negCaustic =
          smoothstep(horR, horR + 0.26, r) *
          exp(-pow(negArchDist / max((0.95 + 0.48 * bend) * softSpread, 0.45), 1.45)) *
          mix(0.24, 0.32, botDom) *
          negMask;
        float causticGlow = posCaustic + negCaustic;

        // Silky-smooth Keplerian plasma shimmer (zero concentric wave rings or harsh spiral veins)
        float ang = atan(p.y, p.x);
        float logWarp = log(max(bWarp / horR, 1.0));
        float flowAng = ang * spinSign - uTime * (0.32 / (1.0 + logWarp * 1.25)) + logWarp * (1.10 + 0.32 * swirl) * spinSign;
        vec2 softCoordA = vec2(cos(flowAng), sin(flowAng)) * (0.82 + logWarp * 0.58);
        vec2 softCoordB = vec2(cos(flowAng * 2.0 + 1.3), sin(flowAng * 2.0 + 1.3)) * (0.52 + logWarp * 0.38) - vec2(uTime * 0.07, -uTime * 0.05);
        float softFlow = fbm(softCoordA + vec2(uTime * 0.04, 0.0)) * 0.62 + fbm(softCoordB) * 0.38;
        float shimmerAmt = mix(0.12, 0.035, clamp(soft * 0.45, 0.0, 1.0));
        float silkyGlowMod = mix(1.0 - shimmerAmt, 1.0 + shimmerAmt, smoothstep(0.18, 0.86, softFlow));
        float upperLowerBias = mix(mix(0.90, 1.05, botDom), mix(0.90, 1.05, topDom), posWeight);

        // Smooth far-side disk-edge wing sheath flowing seamlessly onto left/right disk edges
        float wingSheathBase =
          smoothstep(0.50, 1.60, abs(dx_n)) *
          exp(-pow(abs(dx_n) / max(2.25 * glowExt * mix(0.88, 1.32, clamp(bend * 0.42, 0.0, 1.0)), 0.70), 1.45)) *
          edgeOn;
        float posWingS = smoothstep(-0.40, 0.08, dyPos) * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight * 0.92, 1e-4)) * topDom;
        float negWingS = smoothstep(-0.40, 0.08, dyNeg) * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight * 0.92, 1e-4)) * botDom;
        float eqBridge =
          exp(-(dyRaw * dyRaw) / max(skirtHeight * skirtHeight * 0.42, 1e-4)) *
          exp(-archDist / max(1.45 * mix(1.0, glowExt, 0.45), 0.50)) *
          smoothstep(0.42, 1.12, abs(dx_n)) *
          edgeOn *
          0.22;
        float wingSheath = wingSheathBase * (posWingS + negWingS) + eqBridge;
        float archDensity =
          ((archEnv + causticGlow) * upperLowerBias * mix(0.58, 1.0, edgeOn) + wingSheath * 0.52) * silkyGlowMod;

        // 3. Smooth Disk-Aligned Horizon Corona & Broad Outer Atmospheric Scatter (zero stepped rings)
        float sideSepMask = posMask * mix(0.88, 1.0, topDom) + negMask * mix(0.88, 1.0, botDom);
        float corona = exp(-archDist / max(1.95 * mix(1.0, glowExt, 0.55) * mix(0.85, 1.35, soft * 0.4), 0.45)) * 0.44 * silkyGlowMod * sideSepMask;
        float outerScatter = exp(-archDist / max((3.2 + 1.25 * bend) * mix(1.0, glowExt, 0.5) * softSpread, 0.9)) * 0.16 * silkyGlowMod * sideSepMask;

        // 4. Relativistic Doppler asymmetry synchronized with accretion disk rotation while keeping both core rims balanced
        float dopplerSide = 1.0 + (p.x / max(r, 1.0)) * uDopplerStrength * spinSign * 0.42;
        float photonDoppler = mix(1.0, dopplerSide, 0.18);
        float coronaDoppler = mix(1.0, dopplerSide, 0.26);

        // 5. Reference Palette: Ice Blue-White Inner Photon/Arch -> Warm Champagne-Gold -> Deep Amber-Orange Outer Wings
        float specT = clamp(archDist / max(archOuterScale * 0.78, 1.0), 0.0, 1.0);
        vec3 cIceWhite = vec3(0.92, 0.96, 1.0);
        vec3 cChampagne = vec3(1.0, 0.88, 0.68);
        vec3 cAmber = vec3(0.98, 0.58, 0.24);
        vec3 cHotRed = vec3(0.76, 0.22, 0.08);

        vec3 archCol = mix(cIceWhite, cChampagne, smoothstep(0.0, 0.42, specT));
        archCol = mix(archCol, cAmber, smoothstep(0.38, 0.78, specT));
        archCol = mix(archCol, cHotRed, smoothstep(0.72, 1.0, specT));

        // Apply Kelvin temperature tint
        vec3 coolK = vec3(1.18, 0.76, 0.58);
        vec3 hotK = vec3(0.84, 0.94, 1.24);
        vec3 tempShift = uTemperatureNorm < 0.5
          ? mix(coolK, vec3(1.0), uTemperatureNorm * 2.0)
          : mix(vec3(1.0), hotK, (uTemperatureNorm - 0.5) * 2.0);
        archCol *= tempShift;

        vec3 photonCol = mix(cIceWhite, cChampagne, 0.22) * tempShift * photonRing;
        vec3 coronaCol = mix(cChampagne, vec3(0.68, 0.80, 1.0), 0.35) * tempShift * (corona + outerScatter);

        // Apply user tint channels smoothly
        float lensTintAmt = clamp(length(vec3(1.0) - uLensingTint) * 1.45, 0.0, 1.0);
        float glowTintAmt = clamp(length(vec3(1.0) - uGlowTint) * 1.45, 0.0, 1.0);
        vec3 tintedArch = mix(archCol, uLensingTint * dot(archCol, vec3(0.299, 0.587, 0.114)) * 1.48, lensTintAmt);
        vec3 tintedPhoton = mix(photonCol, uLensingTint * dot(photonCol, vec3(0.299, 0.587, 0.114)) * 1.52, lensTintAmt);
        vec3 tintedCorona = mix(coronaCol, uGlowTint * dot(coronaCol, vec3(0.299, 0.587, 0.114)) * 1.48, glowTintAmt);

        float lensGain = clamp(uLensingIntensity, 0.15, 4.5);
        float glowGain = clamp(uGlowIntensity, 0.1, 3.5);
        float diskGain = pow(max(uDiskBrightness, 0.08), 0.42);
        vec3 rawRgb =
          tintedPhoton * lensGain * photonDoppler +
          tintedArch * archDensity * lensGain * diskGain * dopplerSide +
          tintedCorona * glowGain * coronaDoppler;

        // Cinematic contrast & highlight roll-off + anti-banding dither
        rawRgb = pow(max(rawRgb, vec3(1e-4)), vec3(clamp(uContrast * 0.86, 0.55, 1.65)));
        float dither = (hash(vLocalXY * 412.0) - 0.5) * 0.005;
        vec3 finalRgb = max(rawRgb / (1.0 + rawRgb * 0.42) + dither, vec3(0.0));

        float quadEdge = smoothstep(23.5, 11.5, r);
        float alpha = clamp(
          (photonRing * 0.82 * lensGain + archDensity * 0.72 * lensGain + (corona + outerScatter) * 0.65 * glowGain) *
            horMask *
            quadEdge,
          0.0,
          0.94
        );
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Flared 3D Multi-Layer Accretion Plasma Disk for BH3:
 * Intense blue-white inner core + front equatorial bridge, warm amber-gold mid spirals,
 * and fiery orange-red turbulent outer plasma arms.
 */
export function createCinematicPlasmaDiskMaterial(): THREE.ShaderMaterial {
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.25 },
      uDiskIntensity: { value: 1.15 },
      uGlowExtent: { value: 1.1 },
      uSwirlIntensity: { value: 1.15 },
      uSpinDir: { value: 1.0 },
      uDopplerStrength: { value: 0.34 },
      uHorizonRadius: { value: 2.15 },
      uTemperatureNorm: { value: 0.35 },
      uBlurSoftness: { value: 0.75 },
      uContrast: { value: 1.18 },
      uDiskTint: { value: new THREE.Color('#ffffff') },
      uGlowTint: { value: new THREE.Color('#ffffff') },
      uCompanionBhs: { value: initialCompanions },
      uCompanionCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uGlowExtent;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

      void main() {
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float yScale = mix(1.0, glowScale, 0.38);

        float rBase = length(position.xz);
        vec2 dirXZ = rBase > 0.0001 ? position.xz / rBase : vec2(1.0, 0.0);
        float rScaled = 2.62 + max(rBase - 2.62, 0.0) * glowScale;
        vec3 scaledLocal = vec3(dirXZ.x * rScaled, position.y * yScale, dirXZ.y * rScaled);

        vLocalPos = scaledLocal;
        vDist = rScaled;

        vec3 scaledNorm = normalize(
          vec3(
            normal.x / max(glowScale, 0.35),
            normal.y / max(yScale, 0.35),
            normal.z / max(glowScale, 0.35)
          ) + vec3(0.0, 0.0001, 0.0)
        );
        vWorldNormal = normalize(mat3(modelMatrix) * scaledNorm);
        vTangentDir = normalize((modelMatrix * vec4(-dirXZ.y, 0.0, dirXZ.x, 0.0)).xyz);
        vDiskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);

        vec4 wp = modelMatrix * vec4(scaledLocal, 1.0);
        vWorldPos = wp.xyz;
        vHostCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBrightness;
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uSwirlIntensity;
      uniform float uSpinDir;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform float uTemperatureNorm;
      uniform float uBlurSoftness;
      uniform float uContrast;
      uniform vec3 uDiskTint;
      uniform vec3 uGlowTint;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(9.2, 5.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = vDist;
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float swirl = clamp(uSwirlIntensity, 0.1, 3.5);
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float outerEnd = 26.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);

        vec2 dir = vLocalPos.xz / max(r, 0.0001);
        float swirlDelta = ((8.8 * swirl) / max(r * 0.44, 1.15) + uTime * (1.85 / pow(max(r * 0.50, 1.5), 1.08))) * spinSign;
        float cs = cos(swirlDelta);
        float sn = sin(swirlDelta);
        vec2 rotDir = vec2(dir.x * cs - dir.y * sn, dir.x * sn + dir.y * cs);

        float streak1 = fbm(rotDir * (1.8 + r * 0.21) + vec2(r * 0.42, -uTime * 0.09));
        float streak2 = noise(rotDir * (4.0 + r * 0.38) - vec2(r * 0.78 - uTime * 0.26, 0.0));
        float softMix = clamp(uBlurSoftness * 0.42, 0.05, 0.95);
        float filaments = mix(0.56 + 0.44 * (streak1 * 0.66 + streak2 * 0.34), 0.78 + 0.22 * streak1, softMix);

        vec3 toCamera = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vWorldNormal), toCamera));
        float limbRamp = smoothstep(0.015, 0.32, ndotv);
        if (limbRamp <= 0.002) discard;
        float volumetricLimb = pow(max(limbRamp, 1e-4), 1.06);

        float innerMask = smoothstep(2.58, 3.04, r);
        float outerMask = smoothstep(outerEnd, 3.6 * mix(1.0, glowScale, 0.38), r);
        float radialEnvelope = innerMask * outerMask;
        if (radialEnvelope <= 0.002) discard;

        // Reference Multi-Stop Palette: Blue-White Core -> Champagne Gold -> Fiery Orange -> Deep Red Outer Turbulence
        float tNorm = clamp((r - 2.68) / (21.5 * glowScale), 0.0, 1.0);
        vec3 cBlueWhite = vec3(0.92, 0.97, 1.0);
        vec3 cChampagneGold = vec3(1.0, 0.85, 0.56);
        vec3 cFieryOrange = vec3(1.0, 0.42, 0.10);
        vec3 cDeepRed = vec3(0.54, 0.06, 0.02);

        vec3 col = cDeepRed;
        if (tNorm < 0.14) {
          col = mix(cBlueWhite, cChampagneGold, tNorm / 0.14);
        } else if (tNorm < 0.44) {
          col = mix(cChampagneGold, cFieryOrange, (tNorm - 0.14) / 0.30);
        } else {
          col = mix(cFieryOrange, cDeepRed, (tNorm - 0.44) / 0.56);
        }

        vec3 coolK = vec3(1.22, 0.76, 0.54);
        vec3 hotK = vec3(0.82, 0.94, 1.26);
        col *= uTemperatureNorm < 0.5
          ? mix(coolK, vec3(1.0), uTemperatureNorm * 2.0)
          : mix(vec3(1.0), hotK, (uTemperatureNorm - 0.5) * 2.0);

        float doppler = dot(normalize(vTangentDir) * spinSign, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        // Primary BH3 self-occlusion mask (perspective-projected silhouette of 3D horizon sphere)
        vec3 camToBh = vHostCenter - cameraPosition;
        vec3 camToPart = vWorldPos - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.10) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        // Companion BH occlusion/cutout if interactionEnabled
        float compShadowMask = 1.0;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            vec3 camToC = compBh.xyz - cameraPosition;
            float camCDist = length(camToC);
            vec3 rDirC = camToC / max(camCDist, 0.001);
            float pC = dot(camToPart, rDirC);
            float perpC = length(camToPart - rDirC * pC);
            if (pC > camCDist - bhH * 0.65) {
              compShadowMask = min(compShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perpC));
            }
          }
        }

        // Balance edge-on front equatorial bridge vs top-down crispness
        vec3 diskUpWorld = normalize(vDiskUpWorld);
        float topDownView = abs(dot(diskUpWorld, toCamera));
        float angleComp = mix(1.34, 0.44, smoothstep(0.22, 0.88, topDownView));

        float rNorm = clamp((r - 2.68) / (22.0 * glowScale), 0.0, 1.0);
        float briGain = pow(max(uBrightness, 0.05), 0.38) * clamp(uDiskIntensity, 0.1, 3.5) * angleComp;

        float bodyTintAmt = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float glowTintAmt = clamp(length(vec3(1.0) - uGlowTint) * 1.45, 0.0, 1.0);
        float colLum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 tintedBody = mix(col * uDiskTint, uDiskTint * (0.34 + colLum * 1.42), bodyTintAmt);
        vec3 tintedGlow = mix(tintedBody * uGlowTint, uGlowTint * (0.40 + colLum * 1.40), glowTintAmt);
        vec3 tintedColor = mix(tintedBody, tintedGlow, smoothstep(0.10, 0.65, rNorm) * glowTintAmt * 0.82);

        float coreBridge = smoothstep(5.8 * mix(1.0, glowScale, 0.35), 2.72, r);
        vec3 litCol = tintedColor * (1.0 + coreBridge * 0.28) * briGain * beaming;
        litCol = pow(max(litCol, vec3(1e-4)), vec3(clamp(uContrast * 0.86, 0.55, 1.65)));
        litCol = litCol / (1.0 + litCol * 0.56);

        float alpha =
          radialEnvelope *
          volumetricLimb *
          filaments *
          shadowMask *
          compShadowMask *
          (0.11 + 0.20 * coreBridge + 0.05 * (1.0 - rNorm)) *
          angleComp *
          clamp(pow(max(uBrightness, 0.05), 0.44) * clamp(uDiskIntensity, 0.1, 3.5), 0.12, 1.15);
        alpha = clamp(alpha, 0.0, 0.52);
        if (alpha < 0.004) discard;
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
 * Dense Keplerian Accretion Particle Disk for BH3 with Swirl, Contrast, Blur Softness,
 * Kelvin Temperature, and Equatorial-to-Outer-Rim Tapering.
 */
export function createCinematicAccretionDiskMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uBrightness: { value: 1.25 },
      uDiskIntensity: { value: 1.15 },
      uGlowExtent: { value: 1.1 },
      uSwirlIntensity: { value: 1.15 },
      uSpinDir: { value: 1.0 },
      uDensityCompensation: { value: 1.0 },
      uDopplerStrength: { value: 0.34 },
      uHorizonRadius: { value: 2.15 },
      uTemperatureNorm: { value: 0.35 },
      uBlurSoftness: { value: 0.75 },
      uContrast: { value: 1.18 },
      uDiskTint: { value: new THREE.Color('#ffffff') },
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
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uSwirlIntensity;
      uniform float uSpinDir;
      uniform float uDensityCompensation;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform float uTemperatureNorm;
      uniform float uBlurSoftness;
      uniform float uContrast;
      uniform vec3 uDiskTint;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float swirl = clamp(uSwirlIntensity, 0.1, 3.5);
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float r = 2.66 + (aRadius - 2.66) * glowScale + sin(aAngle * 3.0 + aPhase + uTime * 0.45) * 0.08 * swirl;
        float spiralWrap = (14.0 / max(r, 2.4)) * (swirl - 1.0) * 0.18;
        float angle = aAngle + (uTime * aAngularSpeed + spiralWrap) * spinSign;

        vec3 orbitPos = vec3(
          cos(angle) * r,
          aHeightOffset + sin(angle * 2.0 + uTime * 0.85 + aPhase) * 0.04,
          sin(angle) * r
        );
        vec4 worldPos = modelMatrix * vec4(orbitPos, 1.0);
        vec3 tangentDir = normalize((modelMatrix * vec4(-sin(angle) * spinSign, 0.0, cos(angle) * spinSign, 0.0)).xyz);
        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

        float compShadowMask = 1.0;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            vec3 camToC = compBh.xyz - cameraPosition;
            vec3 camToP = worldPos.xyz - cameraPosition;
            float camCDist = length(camToC);
            vec3 rDirC = camToC / max(camCDist, 0.001);
            float pC = dot(camToP, rDirC);
            float perpC = length(camToP - rDirC * pC);
            if (pC > camCDist - bhH * 0.65) {
              compShadowMask = min(compShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perpC));
            }
          }
        }

        vec4 mvPosition = viewMatrix * worldPos;
        float modelScale = clamp(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.35, 6.0);
        vec3 diskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 toCamera = normalize(cameraPosition - worldPos.xyz);
        float viewTopDown = abs(dot(diskUpWorld, toCamera));
        float doppler = dot(tangentDir, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        float rNorm = clamp((r - 2.66) / (22.0 * glowScale), 0.0, 1.0);
        float angleBalance = mix(1.24, 0.72, smoothstep(0.24, 0.90, viewTopDown) * clamp((uBrightness - 0.65) * 0.38, 0.0, 1.0));
        float gain = pow(max(uBrightness, 0.05), 0.40) * clamp(uDiskIntensity, 0.1, 3.5) * angleBalance;

        vec3 coolK = vec3(1.22, 0.76, 0.54);
        vec3 hotK = vec3(0.82, 0.94, 1.26);
        vec3 baseSpectrum = aColor * (uTemperatureNorm < 0.5 ? mix(coolK, vec3(1.0), uTemperatureNorm * 2.0) : mix(vec3(1.0), hotK, (uTemperatureNorm - 0.5) * 2.0));

        float tintActive = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float lum = dot(baseSpectrum, vec3(0.299, 0.587, 0.114));
        vec3 tintedColor = mix(baseSpectrum * uDiskTint, uDiskTint * (0.30 + lum * 1.45), tintActive);
        vec3 heatedCol = tintedColor * gain * beaming;
        heatedCol = pow(max(heatedCol, vec3(1e-4)), vec3(clamp(uContrast * 0.86, 0.55, 1.65)));
        float maxChan = max(heatedCol.r, max(heatedCol.g, heatedCol.b));
        vColor = heatedCol / (1.0 + maxChan * 0.56);

        // Primary BH3 self-occlusion mask (perspective-projected silhouette of 3D horizon sphere)
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.10) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        float outerFadeEnd = 26.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);
        float radialFade = smoothstep(outerFadeEnd, 15.0 * glowScale, r) * smoothstep(2.60, 2.92, r);
        float brightAlphaAtten = clamp(1.0 / (1.0 + max(uBrightness - 1.0, 0.0) * mix(0.12, 0.34, smoothstep(0.24, 0.90, viewTopDown))), 0.36, 1.05);
        vAlpha = clamp(
          radialFade *
            shadowMask *
            compShadowMask *
            uDensityCompensation *
            brightAlphaAtten *
            (0.74 + 0.18 * sin(aPhase + uTime * 1.7)),
          0.0,
          0.94
        );

        float dist = max(-mvPosition.z, 0.5);
        float blurSizeScale = mix(0.88, 1.38, clamp(uBlurSoftness * 0.45, 0.0, 1.0));
        float sizeScale = mix(1.0, modelScale, 0.72) * blurSizeScale;
        gl_PointSize = clamp(aSize * sizeScale * uPixelRatio * (185.0 / dist), 1.15, 30.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uBlurSoftness;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float rad = length(gl_PointCoord - 0.5) * 2.0;
        float sharpness = mix(1.8, 0.55, clamp(uBlurSoftness * 0.45, 0.0, 1.0));
        float crispCore = exp(-rad * rad * sharpness);
        float alpha = tex.a * vAlpha * crispCore;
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
 * Volumetric Cosmic Dust Shroud around BH3 controlled by dustDensity, swirlIntensity, and blurSoftness.
 */
export function createCinematicDustShroudMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uHorizonRadius: { value: 2.15 },
      uGlowExtent: { value: 1.1 },
      uDustDensity: { value: 1.1 },
      uSwirlIntensity: { value: 1.15 },
      uSpinDir: { value: 1.0 },
      uBrightness: { value: 1.25 },
      uBlurSoftness: { value: 0.75 },
      uDustTint: { value: new THREE.Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      attribute float aRadius;
      attribute float aAngle;
      attribute float aAngularSpeed;
      attribute float aHeight;
      attribute float aSize;
      attribute float aPhase;
      attribute float aAlpha;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uHorizonRadius;
      uniform float uGlowExtent;
      uniform float uDustDensity;
      uniform float uSwirlIntensity;
      uniform float uSpinDir;
      uniform float uBrightness;
      uniform float uBlurSoftness;
      uniform vec3 uDustTint;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float swirl = clamp(uSwirlIntensity, 0.1, 3.5);
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float r = 2.95 + (aRadius - 2.95) * glowScale;
        float angle = aAngle + (uTime * aAngularSpeed * swirl) * spinSign;

        vec3 localPos = vec3(
          cos(angle) * r,
          aHeight * mix(0.85, 1.35, clamp(uBlurSoftness * 0.4, 0.0, 1.0)),
          sin(angle) * r
        );
        vec4 worldPos = modelMatrix * vec4(localPos, 1.0);
        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        float modelScale = clamp(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.35, 6.0);
        float tintAmt = clamp(length(vec3(1.0) - uDustTint) * 1.45, 0.0, 1.0);
        float lum = dot(aColor, vec3(0.299, 0.587, 0.114));
        vec3 tinted = mix(aColor, uDustTint * (0.36 + lum * 1.38), tintAmt);
        float briGain = pow(max(uBrightness, 0.1), 0.38);
        vColor = (tinted * briGain) / (1.0 + tinted * briGain * 0.48);

        float dens = clamp(uDustDensity, 0.0, 3.0);
        vAlpha = clamp(aAlpha * dens * shadowMask * (0.72 + 0.24 * sin(uTime * 1.1 + aPhase)), 0.0, 0.48);

        vec4 mvPos = viewMatrix * worldPos;
        float dist = max(-mvPos.z, 0.5);
        float sizeScale = mix(1.0, modelScale, 0.68) * mix(0.9, 1.35, clamp(uBlurSoftness * 0.4, 0.0, 1.0));
        gl_PointSize = clamp(aSize * sizeScale * uPixelRatio * (210.0 / dist), 1.4, 42.0);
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
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Local Multi-Brightness Micro-Starfield + Gravitationally Bent Curved Star Streaks around BH3.
 * Driven by starCount (drawRange), lightBending, contrast, and blurSoftness.
 */
export function createCinematicStarHaloMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uLightBending: { value: 1.25 },
      uContrast: { value: 1.18 },
      uBlurSoftness: { value: 0.75 },
      uHorizonRadius: { value: 2.15 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aStretch;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uLightBending;
      uniform float uContrast;
      uniform float uHorizonRadius;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vStretch;
      varying vec2 vTangentDir2D;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float modelScale = clamp(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.35, 6.0);

        // Gravitational deflection of star positions near the Einstein radius
        vec3 rel = worldPos.xyz - bhCenterWorld;
        float distBh = max(length(rel), 0.01);
        float bendPush = clamp(uLightBending, 0.2, 3.0) * (1.8 * modelScale / max(distBh * 0.28, 1.0));
        vec3 deflectedWorld = worldPos.xyz + (rel / distBh) * bendPush * 0.45;

        // Occlude stars strictly behind event horizon
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToStar = deflectedWorld - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToStar, rayDir);
        float perpDist = length(camToStar - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.1) {
          shadowMask = smoothstep(uHorizonRadius * 0.94, uHorizonRadius * 1.12, perpDist);
        }

        vec4 mvPos = viewMatrix * vec4(deflectedWorld, 1.0);
        vec3 bhView = (viewMatrix * vec4(bhCenterWorld, 1.0)).xyz;
        vec2 radial2D = mvPos.xy - bhView.xy;
        float r2Len = length(radial2D);
        vec2 rDir2D = r2Len > 0.001 ? radial2D / r2Len : vec2(1.0, 0.0);
        vTangentDir2D = vec2(-rDir2D.y, rDir2D.x);

        float twinkle = 0.78 + 0.22 * sin(uTime * 1.4 + aPhase);
        vec3 col = pow(max(aColor, vec3(1e-4)), vec3(clamp(uContrast * 0.85, 0.55, 1.65)));
        vColor = col;
        vAlpha = clamp(twinkle * shadowMask, 0.0, 0.96);
        vStretch = aStretch * clamp(uLightBending * 0.82, 0.2, 2.4);

        float dist = max(-mvPos.z, 0.8);
        float pointScale = mix(1.0, modelScale, 0.55);
        gl_PointSize = clamp(aSize * (1.0 + vStretch * 1.45) * pointScale * uPixelRatio * (195.0 / dist), 1.0, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uBlurSoftness;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vStretch;
      varying vec2 vTangentDir2D;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float tang = dot(uv, vTangentDir2D);
        float norm = dot(uv, vec2(-vTangentDir2D.y, vTangentDir2D.x));
        float stretchScale = 1.0 + vStretch * 2.8;
        vec2 warpedUv = vec2(tang / stretchScale, norm) + 0.5;
        vec4 tex = texture2D(uTexture, clamp(warpedUv, 0.0, 1.0));
        float rad = length(vec2(tang / stretchScale, norm * mix(1.35, 0.85, clamp(uBlurSoftness * 0.4, 0.0, 1.0)))) * 2.0;
        float falloff = exp(-rad * rad * 2.4);
        float alpha = tex.a * falloff * vAlpha;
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
        gl_PointSize = clamp(aSize * uPixelRatio * (245.0 / dist), 1.2, 26.0);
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
        gl_PointSize = clamp(aSize * uPixelRatio * (460.0 / dist), 1.15, 22.0);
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
      uCoreColor: { value: new THREE.Color('#000000') },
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
      uniform vec3 uCoreColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(viewDir, vNormal));
        float invNdotv = max(1.0 - ndotv, 1e-4);
        float rim = pow(invNdotv, 11.0);
        float hasCustomCore = smoothstep(0.01, 0.08, max(uCoreColor.r, max(uCoreColor.g, uCoreColor.b)));
        vec3 coreFill = uCoreColor * (0.28 + 0.45 * pow(invNdotv, 2.2));
        vec3 color = mix(vec3(0.0), coreFill, hasCustomCore) + uRimColor * rim * mix(0.55, 0.92, hasCustomCore);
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
 * Relativistic bipolar plasma jet shader for evolved Pulsar, Magnetar, & Hypernova stars (Stages 6–20).
 * Features counter-twisting double-helix FBM filaments, animated shock knots, and soft Fresnel edge fade.
 */
export function createPolarJetMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = pow(clamp(ndotv, 0.0, 1.0), 1.35);
        float axialFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.56, vUv.y);
        float helixA = 0.55 + 0.45 * sin(vUv.x * 25.1327 - vUv.y * 18.0 + uTime * 11.5);
        float helixB = 0.58 + 0.42 * cos(vUv.x * 12.5664 + vUv.y * 12.5 + uTime * 8.5);
        float rib = 0.72 + 0.28 * sin(vUv.y * 28.0 - uTime * 16.0);
        float knot = exp(-pow(fract(vUv.y * 2.4 - uTime * 1.5) - 0.5, 2.0) * 16.0) * 0.55;
        float alpha = clamp((axialFade * helixA * helixB * rib * 0.68 + knot * axialFade * 0.42) * softEdge, 0.0, 0.92);
        if (alpha < 0.008) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 1.0), clamp(rib * 0.35 + knot * 0.75 + softEdge * 0.18, 0.0, 0.88));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Volumetric turbulent accretion / planetary nebula ring shader with differential azimuthal swirl,
 * spiral density waves, Cassini-like gaps, and soft Fresnel edge-on blending.
 */
export function createEvolvedAccretionDiscMaterial(options: {
  innerColor: number;
  outerColor: number;
  innerR: number;
  outerR: number;
  arms?: number;
  opacity?: number;
  swirlSpeed?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color(options.innerColor) },
      uOuterColor: { value: new THREE.Color(options.outerColor) },
      uInnerR: { value: options.innerR },
      uOuterR: { value: options.outerR },
      uArms: { value: options.arms ?? 0.0 },
      uOpacity: { value: options.opacity ?? 0.78 },
      uSwirlSpeed: { value: options.swirlSpeed ?? 1.4 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform float uInnerR;
      uniform float uOuterR;
      uniform float uArms;
      uniform float uOpacity;
      uniform float uSwirlSpeed;

      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(7.3, 11.9);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float rad = length(vLocalPos.xz);
        float span = max(uOuterR - uInnerR, 0.001);
        float rn = clamp((rad - uInnerR) / span, 0.0, 1.0);
        float ang = atan(vLocalPos.z, vLocalPos.x);

        // Differential Keplerian shear
        float shearAng = ang + uTime * uSwirlSpeed / (0.35 + rn * 1.15);
        vec2 swirlUv = vec2(rn * 5.2, shearAng * 1.4);
        float turb = fbm2(swirlUv + vec2(cos(shearAng), sin(shearAng)) * 0.65);
        float fineBands = 0.62 + 0.38 * sin(rn * 34.0 + turb * 5.5 - uTime * 1.2);

        float spiralBoost = 1.0;
        if (uArms > 0.5) {
          float wave = 0.5 + 0.5 * cos(uArms * shearAng - rn * 7.5 + turb * 2.4);
          spiralBoost = 0.38 + 0.92 * pow(wave, 1.55);
        }

        // Subtle resonant ring gaps so structure feels astronomical
        float gapA = 1.0 - 0.55 * exp(-pow((rn - 0.44) / 0.032, 2.0));
        float gapB = 1.0 - 0.42 * exp(-pow((rn - 0.72) / 0.024, 2.0));

        float env = smoothstep(0.0, 0.14, rn) * smoothstep(1.0, 0.72, rn);
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float edgeGlow = 0.52 + 0.48 * pow(ndotv, 0.55);

        float density = env * (0.42 + 0.88 * turb) * fineBands * spiralBoost * gapA * gapB * edgeGlow;
        float alpha = clamp(density * uOpacity, 0.0, 0.92);
        if (alpha < 0.01) discard;

        vec3 col = mix(uInnerColor, uOuterColor, smoothstep(0.08, 0.88, rn));
        col *= (0.85 + 0.55 * turb) * (1.0 + (1.0 - rn) * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * 3D rippling magnetic Polar Aurora Curtain shader with undulating vertex waves
 * and vertical shimmering ionization streaks.
 */
export function createAuroraCurtainShaderMaterial(
  colorA: number,
  colorB: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float ang = uv.x * 6.2831853;
        float wave = sin(ang * 5.0 + uTime * 2.4 + uv.y * 3.0) * 0.09
                   + cos(ang * 8.0 - uTime * 3.1) * 0.05;
        vec3 displaced = position + normalize(vec3(position.x, 0.0, position.z) + vec3(0.0001)) * wave * uv.y;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ang = vUv.x * 6.2831853;
        float rays = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(ang * 14.0 + uTime * 2.8 + sin(ang * 5.0 - uTime) * 2.0), 1.8);
        float shimmer = 0.72 + 0.28 * sin(ang * 9.0 - uTime * 4.2 + vUv.y * 5.0);
        float altFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = 0.45 + 0.55 * pow(ndotv, 0.6);

        float alpha = clamp(altFade * rays * shimmer * softEdge * 0.85, 0.0, 0.9);
        if (alpha < 0.01) discard;
        vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.85, vUv.y));
        gl_FragColor = vec4(col * (0.95 + rays * 0.45), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Volumetric ionized nebula / magnetic funnel shell shader with 3D FBM gas wisps
 * and soft Fresnel limb transparency (replaces flat/wireframe Lathe & Cone shells).
 */
export function createVolumetricNebulaShellMaterial(
  colorA: number,
  colorB: number,
  opacity = 0.72,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      void main() {
        vUv = uv;
        vLocalDir = normalize(position + vec3(0.0001));
        vec3 displaced = position + normal * (sin(uv.x * 18.8495 + uTime * 1.6) * cos(uv.y * 9.4247 - uTime * 1.2) * 0.035);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying vec2 vUv;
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
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(7.1, -5.3, 9.4);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float t = uTime * 0.38;
        float wisp = fbm3(vLocalDir * 4.8 + vec3(t * 0.6, -t * 0.85, t * 0.45));
        float streak = 0.55 + 0.45 * sin(vUv.x * 25.1327 + wisp * 6.0 - uTime * 1.9);
        float axialFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float limb = pow(1.0 - ndotv, 0.85) * 0.65 + ndotv * 0.48;

        float alpha = clamp(axialFade * (0.35 + 0.9 * wisp) * streak * limb * uOpacity, 0.0, 0.88);
        if (alpha < 0.008) discard;

        vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 0.65 + wisp * 0.45, 0.0, 1.0));
        col *= (0.9 + wisp * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Flowing electromagnetic plasma & lightning filament shader for 3D rings, knots,
 * prominence arches, and energy siphons.
 */
export function createEnergyFilamentShaderMaterial(
  colorA: number,
  colorB: number,
  speed = 2.6,
  opacity = 0.88,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uSpeed: { value: speed },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float flowA = 0.5 + 0.5 * sin(vUv.x * 31.4159 - uTime * uSpeed * 2.2 + sin(vUv.y * 12.566) * 1.4);
        float flowB = 0.5 + 0.5 * cos(vUv.x * 18.8495 + uTime * uSpeed * 1.5);
        float hotPulse = pow(flowA, 2.2) * 0.72 + flowB * 0.38;

        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float coreBeam = pow(ndotv, 0.65);
        float rimGlow = pow(1.0 - ndotv, 1.8) * 0.65;

        vec3 col = mix(uColorA, uColorB, clamp(hotPulse, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.98, 0.94), pow(hotPulse * coreBeam, 2.4) * 0.58);

        float alpha = clamp((0.36 + 0.64 * hotPulse) * (coreBeam * 0.8 + rimGlow) * uOpacity, 0.0, 0.95);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * GPU-driven 3D volumetric vortex particle shader for evolved planet & singularity belts.
 * Particles orbit differentially (inner faster than outer) and bob vertically in 3D waves.
 */
export function createEvolvedVortexParticleMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
  isFigureEight = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uTime: { value: 0 },
      uFigureEight: { value: isFigureEight ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aRadius;
      attribute float aAngle;
      attribute float aAngSpeed;
      attribute float aHeight;
      attribute float aWaveAmp;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute vec3 aColor;

      uniform float uPixelRatio;
      uniform float uTime;
      uniform float uFigureEight;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vec3 localPos;
        if (uFigureEight > 0.5) {
          float t = aAngle + uTime * aAngSpeed * 0.55;
          float sx = aRadius * 0.92;
          float sz = aRadius * 0.52;
          localPos = vec3(
            sin(t) * sx + cos(t * 3.0 + aPhase) * aWaveAmp * 0.45,
            aHeight + sin(t * 2.0 + uTime * 1.4 + aPhase) * aWaveAmp,
            sin(t * 2.0) * sz + sin(t * 3.0 + aPhase) * aWaveAmp * 0.45
          );
        } else {
          float ang = aAngle + uTime * aAngSpeed;
          float rad = aRadius + sin(ang * 3.0 + aPhase + uTime * 0.9) * (aWaveAmp * 0.35);
          float yBob = aHeight + sin(ang * 2.0 + uTime * 1.4 + aPhase) * aWaveAmp;
          localPos = vec3(cos(ang) * rad, yBob, sin(ang) * rad);
        }

        float shimmer = 0.72 + 0.28 * sin(uTime * 2.8 + aPhase);
        vAlpha = aAlpha * shimmer;
        vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
        float dist = max(-mvPos.z, 0.5);
        gl_PointSize = clamp(aSize * uPixelRatio * (245.0 / dist), 1.3, 28.0);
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
        if (alpha < 0.008) discard;
        vec3 core = mix(vColor, vec3(1.0, 0.98, 0.95), pow(tex.a, 2.2) * 0.42);
        gl_FragColor = vec4(core, clamp(alpha, 0.0, 0.9));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Swirling dual-pole particle plume shader for star polar jets — particles spiral out
 * from both North and South poles along twisted counter-rotating helical beams.
 */
export function createPolarJetParticleMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uJetLength: { value: 4.5 },
      uBaseRadius: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPoleSign;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSpread;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uJetLength;
      uniform float uBaseRadius;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float t = fract(aPhase * 0.15915494 + uTime * aSpeed);
        float distOut = uBaseRadius * 0.94 + t * uJetLength;
        float coneR = uBaseRadius * (0.10 + 0.42 * pow(t, 1.15)) * (0.35 + 0.65 * aSpread);
        float spinAng = aPhase + aPoleSign * (uTime * 6.8 + t * 14.5);

        vec3 localPos = vec3(
          cos(spinAng) * coneR,
          aPoleSign * distOut,
          sin(spinAng) * coneR
        );

        vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
        float dist = max(-mvPos.z, 0.5);
        float fade = smoothstep(0.0, 0.14, t) * pow(1.0 - t, 1.35);
        vAlpha = fade * 0.92;
        gl_PointSize = aSize * (0.85 + 0.55 * (1.0 - t)) * uPixelRatio * (180.0 / dist);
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
        if (alpha < 0.01) discard;
        vec3 core = mix(vColor, vec3(1.0, 0.98, 0.95), pow(tex.a, 2.0) * 0.45);
        gl_FragColor = vec4(core * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Glowing dotted/particle orbit trail shader replacing long solid lines for clear observation.
 * Supports optional directional orbital phase wake (uUsePhase > 0.5) for Keplerian orbit tracks.
 */
export function createOrbitTrailParticleMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
  colorHex = 0xffb84d,
  baseOpacity = 0.85,
  usePhase = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: baseOpacity },
      uLeadPhase: { value: 0.0 },
      uUsePhase: { value: usePhase ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aFade;
      attribute float aSize;
      attribute float aPhasePos;

      uniform float uPixelRatio;
      uniform float uLeadPhase;
      uniform float uUsePhase;

      varying float vFade;

      void main() {
        float wake = aFade;
        if (uUsePhase > 0.5) {
          float diff = fract(uLeadPhase - aPhasePos);
          wake = smoothstep(0.55, 0.0, diff);
        }
        vFade = wake;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 0.6);
        gl_PointSize = clamp(aSize * (0.55 + 0.65 * wake) * uPixelRatio * (190.0 / dist), 1.4, 14.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float alpha = tex.a * vFade * uOpacity;
        if (alpha < 0.012) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), pow(tex.a, 2.2) * vFade * 0.4);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Miniature White Hole dazzling anti-horizon core shader: radiant pure white-cyan emission
 * with crisp inverse Fresnel rim glow.
 */
export function createWhiteHoleCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#f4feff') },
      uRimColor: { value: new THREE.Color('#38bdf8') },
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
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(viewDir, vNormal));
        float pulse = 0.94 + 0.06 * sin(uTime * 3.8);
        float rim = pow(1.0 - ndotv, 2.4);
        vec3 col = mix(uCoreColor, uRimColor * 1.35, rim * 0.72) * pulse;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Miniature White Hole inverse lensing aura & outward relativistic energy rays.
 */
export function createWhiteHoleLensingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uGlowExtent: { value: 1.0 },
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
      uniform float uGlowExtent;
      varying vec2 vUv;

      void main() {
        float r = length(vUv);
        float ang = atan(vUv.y, vUv.x);
        float gExt = max(uGlowExtent, 0.45);
        float horizonEdge = smoothstep(0.28 / gExt, 0.33 / gExt, r);
        float distOut = max((r - 0.31 / gExt) * mix(1.0, gExt, 0.45), 0.0);

        float photonRing = exp(-pow((r - 0.34 / gExt) / (0.032 / mix(1.0, gExt, 0.72)), 2.0)) * 1.25;
        float rays = 0.78 + 0.22 * sin(ang * 12.0 - uTime * 2.8) * cos(ang * 7.0 + uTime * 1.9);
        float innerAura = exp(-distOut * 6.0) * 0.65;
        float outerAura = exp(-distOut * 2.6) * 0.34 * rays;

        vec3 col =
          vec3(0.92, 0.98, 1.0) * photonRing +
          vec3(0.45, 0.88, 1.0) * innerAura +
          vec3(0.65, 0.72, 1.0) * outerAura;

        float feather = smoothstep(0.98, 0.45, r);
        vec3 rawCol = col * horizonEdge * feather * uIntensity;
        vec3 finalCol = rawCol / (1.0 + rawCol * 0.32);
        float alpha = clamp((photonRing * 0.85 + innerAura + outerAura) * horizonEdge * feather * pow(max(uIntensity, 0.05), 0.78), 0.0, 0.94);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Procedural volumetric-style thermal thruster plume shader for pilot warships.
 * Features crisp Mach shock diamonds, axial turbulent plasma striations, Fresnel radial falloff,
 * and controlled peak luminance so boosting never washes out the viewport with blinding bloom glare.
 */
export function createThrusterPlumeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorOuter: { value: new THREE.Color('#38bdf8') },
      uColorCore: { value: new THREE.Color('#e0f2fe') },
      uIntensity: { value: 0.85 },
      uTier: { value: 1.0 },
      uRainbowMix: { value: 0.0 },
      uThrustPulse: { value: 0.6 },
      uBrightness: { value: 1.0 },
      uStyle: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uTier;
      uniform float uRainbowMix;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float along = clamp(uv.y, 0.0, 1.0);
        // Tight circular nozzle anchor (radius matches engine bell lip cleanly) with sleek inward aerodynamic taper
        float pulseAmp = (0.032 + uTier * 0.008 + uRainbowMix * 0.02) * along * clamp(uIntensity, 0.35, 1.45);
        float breathe = sin(along * 11.5 - uTime * (15.0 + uTier * 3.0)) * cos(uv.x * 6.2831853 * 2.0 + along * 5.0 - uTime * 9.0);
        float nozzleTaper = mix(1.0, 0.56, pow(max(along, 0.0), 0.92)) + breathe * pulseAmp;
        vec3 pos = vec3(position.x * nozzleTaper, position.y * nozzleTaper, position.z);

        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorOuter;
      uniform vec3 uColorCore;
      uniform float uIntensity;
      uniform float uTier;
      uniform float uRainbowMix;
      uniform float uThrustPulse;
      uniform float uBrightness;
      uniform float uStyle;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      vec3 prismaticSpectrum(float t) {
        // Silky, vivid cosine rainbow (cyan -> emerald -> gold -> coral -> magenta -> violet -> sapphire)
        return clamp(0.54 + 0.46 * cos(6.2831853 * (t + vec3(0.0, 0.333, 0.667))), 0.0, 1.0);
      }

      void main() {
        // Open-cone UV after rotateX(-PI/2): vUv.y = 0 at nozzle exit, 1 at exhaust tip
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);

        // Ultra-smooth radial sheath & hot incandescent plasma heart
        float radialSmooth = smoothstep(0.02, 0.86, ndotv);
        float radialCore = pow(max(ndotv, 1e-4), 1.15);
        float innerHeart = pow(max(ndotv, 1e-4), 2.15);

        float ang = vUv.x * 6.2831853;
        float swirlAng = ang + along * (3.2 + uTier * 0.45) - uTime * (3.2 + uTier * 0.85);
        vec2 ringCoord = vec2(cos(swirlAng), sin(swirlAng));

        // 3-layer quintic plasma jet advection flowing briskly backward from the engine nozzle
        float flowSpeed = 9.0 + uTier * 3.8 + uRainbowMix * 4.5;
        float streakA = noise2(vec2(ringCoord.x * 2.1 + 4.1, along * 5.0 - uTime * flowSpeed));
        float streakB = noise2(vec2(ringCoord.y * 2.7 - 2.3, along * 9.6 - uTime * flowSpeed * 1.32));
        float streakC = noise2(vec2((ringCoord.x + ringCoord.y) * 1.6, along * 14.0 - uTime * flowSpeed * 1.65));
        float jetFlow = 0.66 + 0.34 * (streakA * 0.48 + streakB * 0.32 + streakC * 0.20);

        // Live traveling thermal thrust surges streaming down the plume
        float surgeWave = pow(max(0.5 + 0.5 * sin(along * 11.5 - uTime * (12.5 + uTier * 3.0) + streakA * 2.4), 1e-4), 2.6);
        float pulseBoost = (0.24 + 0.28 * uThrustPulse) * surgeWave * smoothstep(0.95, 0.05, along);

        // Breathing Mach shock diamonds along axis
        float diamondFreq = 4.2 + uTier * 0.95;
        float machWave = 0.5 + 0.5 * cos(along * 6.2831853 * diamondFreq - uTime * (7.5 + uTier * 1.4));
        float machDiamond = pow(max(machWave, 1e-4), 2.5) * smoothstep(0.92, 0.04, along) * radialCore;

        // Silky nozzle root blend & long feather-soft exhaust tail
        float nozzleThroat = exp(-along * 5.8) * radialCore;
        float tailCurve = smoothstep(1.0, 0.05, along);
        float axialEnv = smoothstep(0.0, 0.08, along) * pow(max(tailCurve, 1e-4), 1.24);

        // Rainbow spectrum palette for 8x speed (flowing axial + helical iridescent bands)
        float huePhase = fract(along * 1.15 - uTime * 2.25 + sin(swirlAng * 2.0) * 0.065 + streakA * 0.14);
        vec3 rbOuter = prismaticSpectrum(huePhase);
        vec3 rbInner = mix(prismaticSpectrum(huePhase + 0.12), vec3(1.0, 0.98, 0.94), 0.42);

        vec3 activeOuter = mix(uColorOuter * 1.18, rbOuter * 1.26, uRainbowMix);
        vec3 activeCore = mix(uColorCore * 1.15, rbInner * 1.22, uRainbowMix);

        float coreMix = clamp(
          innerHeart * 0.56 + machDiamond * 0.54 + nozzleThroat * 0.48 + surgeWave * 0.16,
          0.0,
          1.0
        ) * smoothstep(0.92, 0.02, along);

        // Space-Station-grade crisp sharp Mach shock rings + helical lightning energy arcs
        float bdStation = (fract(along * 5.2 - uTime * (3.1 + uTier * 0.45)) - 0.35) / 0.105;
        float sharpShockRing = exp(-(bdStation * bdStation)) * smoothstep(0.95, 0.04, along);
        float helixA = 1.0 - smoothstep(0.06, 0.25, abs(sin(ang * 2.0 + along * 14.0 - uTime * 20.0)));
        float helixB = 1.0 - smoothstep(0.05, 0.22, abs(sin(ang * 3.0 - along * 18.0 - uTime * 26.0)));
        float energyArcs = max(helixA, helixB * 0.78) * smoothstep(0.9, 0.05, along);
        float hotThroat = exp(-along * 4.4) * radialCore;

        // Distinct pattern modulation per exhaust style (0: Station-Grade Classic, 1: Crimson LED Slit, 2: Ion Ribbon, 3: Solar Plasma, 4: Void Quantum, 5: Emerald Grid)
        float styleMask = 1.0;
        vec3 styleOuter = activeOuter;
        vec3 styleCore = activeCore;
        float styleTailExp = 1.18;

        if (uStyle > 0.5 && uStyle < 1.5) {
          // Style 1: Crisp narrow red LED-neon slit (zero muddy color bleed, progressive tail fadeout)
          float sharpEdge = smoothstep(0.24, 0.90, ndotv);
          float scan = 0.78 + 0.22 * sin(along * 26.0 - uTime * 24.0);
          styleOuter = vec3(1.0, 0.08, 0.22) * 1.24;
          styleCore = vec3(1.0, 0.64, 0.72) * 1.38;
          styleMask = sharpEdge * scan;
          styleTailExp = 1.72;
        } else if (uStyle >= 1.5 && uStyle < 2.5) {
          // Style 2: Ultra-clean elongated laser ion ribbon + razor rings
          float ionPulse = 0.68 + 0.32 * sharpShockRing + 0.28 * pow(max(0.5 + 0.5 * sin(along * 20.0 - uTime * 28.0), 1e-4), 2.5);
          styleOuter = vec3(0.06, 0.86, 1.0) * 1.26;
          styleCore = vec3(0.95, 1.0, 1.0) * 1.42;
          styleMask = smoothstep(0.16, 0.86, ndotv) * ionPulse;
          styleTailExp = 1.45;
        } else if (uStyle >= 2.5 && uStyle < 3.5) {
          // Style 3: Molten solar amber-gold roaring fusion flame
          float solarFlicker = 0.76 + 0.24 * streakB + 0.24 * sharpShockRing;
          styleOuter = vec3(1.0, 0.36, 0.03) * 1.28;
          styleCore = vec3(1.0, 0.95, 0.64) * 1.42;
          styleMask = solarFlicker;
          styleTailExp = 1.12;
        } else if (uStyle >= 3.5 && uStyle < 4.5) {
          // Style 4: Electric violet plasma jet with helical lightning arcs
          styleOuter = vec3(0.58, 0.16, 1.0) * 1.28;
          styleCore = vec3(0.96, 0.86, 1.0) * 1.42;
          styleMask = (0.58 + energyArcs * 0.78 + sharpShockRing * 0.42);
          styleTailExp = 1.32;
        } else if (uStyle >= 4.5) {
          // Style 5: Crystalline emerald-teal segmented cyber photon jet
          float seg = smoothstep(0.20, 0.78, sin(along * 34.0 - uTime * 26.0) * 0.5 + 0.5);
          float lance = pow(max(abs(cos(ang * 4.0 + uTime * 7.0)), 0.0), 2.5);
          styleOuter = vec3(0.04, 0.92, 0.58) * 1.26;
          styleCore = vec3(0.88, 1.0, 0.95) * 1.40;
          styleMask = (0.58 + seg * 0.34 + lance * 0.34 + sharpShockRing * 0.28) * smoothstep(0.12, 0.84, ndotv);
          styleTailExp = 1.4;
        } else {
          // Classic (Station-Grade Upgraded): bright repeating shock diamonds + crisp helical accents + white-hot throat
          styleMask = 0.74 + sharpShockRing * 0.55 + energyArcs * 0.22;
        }

        float styleAxialEnv = smoothstep(0.0, 0.035, along) * pow(max(tailCurve, 1e-4), styleTailExp);
        float bri = clamp(uBrightness, 0.25, 2.2);
        float coreBlend = clamp(coreMix + sharpShockRing * 0.46 + hotThroat * 0.54 + energyArcs * 0.18, 0.0, 1.0);
        vec3 col = mix(styleOuter, styleCore, coreBlend);
        // True Space-Station-grade HDR luminous output with controlled shoulder so it burns bright without washing out the screen
        float stationGlow = (1.32 + jetFlow * 0.34 + sharpShockRing * 0.68 + hotThroat * 0.82 + energyArcs * 0.24 + pulseBoost * 0.5) * (0.88 + uIntensity * 0.32);
        col *= stationGlow * (0.48 + bri * 0.86);
        col = col / (1.0 + col * 0.12);
        col = min(col, vec3(1.64));

        float alpha = clamp(
          (
            styleAxialEnv * (radialSmooth * 0.60 + radialCore * 0.40) * jetFlow * (0.76 + uIntensity * 0.42) * styleMask
            + sharpShockRing * 0.48 * uIntensity * radialSmooth
            + hotThroat * 0.68
            + pulseBoost * 0.24 * radialSmooth
          ) * clamp(0.5 + bri * 0.68, 0.32, 1.72),
          0.0,
          0.98
        );
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Translucent outer ionized plasma sheath shader layered around the main thruster plume
 * for silky volumetric depth and luminous rainbow iridescence at 8x flight.
 */
export function createThrusterHaloShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorOuter: { value: new THREE.Color('#38bdf8') },
      uIntensity: { value: 0.7 },
      uTier: { value: 1.0 },
      uRainbowMix: { value: 0.0 },
      uBrightness: { value: 1.0 },
      uStyle: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTier;
      uniform float uRainbowMix;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float along = clamp(uv.y, 0.0, 1.0);
        // Tight sleek halo sheath hugging the engine cone cleanly without spilling outside the bell
        float expand = mix(1.0, 0.62, pow(max(along, 0.0), 0.9)) + sin(along * 9.0 - uTime * (12.0 + uTier * 2.5)) * 0.03 * along;
        vec3 pos = vec3(position.x * expand, position.y * expand, position.z);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorOuter;
      uniform float uIntensity;
      uniform float uTier;
      uniform float uRainbowMix;
      uniform float uBrightness;
      uniform float uStyle;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      vec3 prismaticSpectrum(float t) {
        return clamp(0.54 + 0.46 * cos(6.2831853 * (t + vec3(0.0, 0.333, 0.667))), 0.0, 1.0);
      }

      void main() {
        float bri = clamp(uBrightness, 0.25, 2.2);
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float softLimb = pow(max(smoothstep(0.04, 0.88, ndotv), 1e-4), mix(1.35, 2.0, step(0.5, uStyle)));
        float tailFade = smoothstep(0.0, 0.08, along) * pow(max(smoothstep(1.0, 0.02, along), 1e-4), mix(1.25, 1.75, step(0.5, uStyle)));
        float ang = vUv.x * 6.2831853;
        float wisp = 0.78 + 0.22 * sin(along * 12.0 - uTime * (13.0 + uTier * 2.6) + sin(ang * 2.0 - uTime * 4.0));

        float huePhase = fract(along * 1.25 - uTime * 2.15 + 0.18 + sin(ang + along * 3.0) * 0.07);
        vec3 baseCol = uColorOuter;
        if (uStyle > 0.5 && uStyle < 1.5) baseCol = vec3(1.0, 0.12, 0.26);
        else if (uStyle >= 1.5 && uStyle < 2.5) baseCol = vec3(0.12, 0.88, 1.0);
        else if (uStyle >= 2.5 && uStyle < 3.5) baseCol = vec3(1.0, 0.56, 0.10);
        else if (uStyle >= 3.5 && uStyle < 4.5) baseCol = vec3(0.72, 0.28, 1.0);
        else if (uStyle >= 4.5) baseCol = vec3(0.10, 0.94, 0.62);

        vec3 col = mix(baseCol, prismaticSpectrum(huePhase), uRainbowMix * (1.0 - step(0.5, uStyle) * 0.7));
        float haloScale = uStyle > 0.5 && uStyle < 1.5 ? 0.62 : 1.0;
        float alpha = clamp(softLimb * tailFade * wisp * (0.24 + uIntensity * 0.18 + uRainbowMix * 0.10) * clamp(bri, 0.25, 1.8) * haloScale, 0.0, 0.48);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col * 1.28, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Smooth animated Mach shockwave ring shader streaming backward along thruster exhaust.
 */
export function createThrusterShockRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#38bdf8') },
      uOpacity: { value: 0.0 },
      uRainbowMix: { value: 0.0 },
      uHueShift: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uRainbowMix;
      uniform float uHueShift;
      varying vec2 vLocal;

      vec3 prismaticSpectrum(float t) {
        return clamp(0.55 + 0.45 * cos(6.2831853 * (t + vec3(0.0, 0.333, 0.667))), 0.0, 1.0);
      }

      void main() {
        float r = length(vLocal);
        if (r > 0.98 || r < 0.28) discard;
        float ang = atan(vLocal.y, vLocal.x);
        float ripple = 0.8 + 0.2 * sin(ang * 8.0 - uTime * 9.0 + uHueShift * 6.28);
        float ringBand = exp(-pow((r - 0.66) / 0.14, 2.0));
        float env = smoothstep(0.28, 0.50, r) * smoothstep(0.98, 0.78, r);
        float alpha = clamp(ringBand * env * ripple * uOpacity, 0.0, 0.78);
        if (alpha < 0.008) discard;

        vec3 rainbow = prismaticSpectrum(fract(uHueShift - uTime * 0.9 + sin(ang) * 0.06));
        vec3 col = mix(uColor, rainbow, uRainbowMix);
        col = mix(col, vec3(1.0, 0.97, 0.92), ringBand * 0.42);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Relativistic swirling accretion disk shader for the player's miniature black hole singularity orb.
 */
export function createMiniBlackHoleDiskMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uCollapse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position.xy;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uCollapse;
      varying vec2 vLocalPos;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(9.4, 5.2);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = length(vLocalPos);
        // RingGeometry spans r = 0.72..2.55
        float rNorm = clamp((r - 0.72) / 1.83, 0.0, 1.0);
        if (rNorm <= 0.001 || rNorm >= 0.999) discard;

        float ang = atan(vLocalPos.y, vLocalPos.x);
        float keplerSpin = uTime * (4.6 - rNorm * 2.4 + uCollapse * 6.0);
        float spiralAngle = ang + keplerSpin + 5.8 / max(r, 0.42);
        vec2 swirlUv = vec2(cos(spiralAngle) * (1.2 + rNorm * 2.4), sin(spiralAngle) * (1.2 + rNorm * 2.4));

        float filA = fbm2(swirlUv + vec2(r * 2.1, uTime * 0.45));
        float filB = noise2(swirlUv * 2.4 - vec2(uTime * 1.1, r * 3.5));
        float streaks = 0.45 + 0.55 * (filA * 0.65 + filB * 0.35);

        // Relativistic Doppler brightening on approaching limb
        vec3 toCam = normalize(cameraPosition - vWorldPos);
        vec3 tangentWorld = normalize(cross(vec3(0.0, 0.0, 1.0), vec3(vLocalPos, 0.0)) + vec3(0.0001));
        float doppler = 1.0 + dot(tangentWorld, toCam) * 0.28;

        // Inner incandescent photon ring -> orange-amber plasma -> crimson-violet outer trail
        float throat = exp(-rNorm * 6.5);
        vec3 hotCore = vec3(1.0, 0.94, 0.78);
        vec3 amberMid = vec3(1.0, 0.56, 0.16);
        vec3 outerEdge = vec3(0.76, 0.18, 0.28);
        vec3 col = mix(amberMid, outerEdge, smoothstep(0.22, 0.92, rNorm));
        col = mix(col, hotCore, clamp(throat * 0.95 + filB * 0.22 * (1.0 - rNorm), 0.0, 1.0));
        col *= streaks * doppler * (1.15 + uCollapse * 0.85);
        col = col / (1.0 + col * 0.34);

        float edgeFade = smoothstep(0.0, 0.08, rNorm) * pow(smoothstep(1.0, 0.18, rNorm), 1.35);
        float alpha = clamp(edgeFade * (0.48 + streaks * 0.52) * uOpacity, 0.0, 0.95);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * High-energy ionized plasma lance shader with silky quintic-interpolated plasma currents,
 * balanced luminance compression (prevents blinding glare for clear observation), helical arcs,
 * and smooth longitudinal energy pulses.
 */
export function createIonBeamShaderMaterial(
  coreHex = 0xe0f9ff,
  outerHex = 0x38bdf8,
  arcHex = 0x818cf8,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uCoreSoftness: { value: 0.42 },
      uColorCore: { value: new THREE.Color(coreHex) },
      uColorOuter: { value: new THREE.Color(outerHex) },
      uColorArc: { value: new THREE.Color(arcHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uIntensity;
      uniform float uCoreSoftness;
      uniform vec3 uColorCore;
      uniform vec3 uColorOuter;
      uniform vec3 uColorArc;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.3);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        // Quintic Hermite interpolation for silky smooth fluid plasma streaks
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Cylinder UV after rotateX(PI/2): vUv.y = 0 at muzzle emitter, 1 at far tip
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));

        // Silky radial limb feathering so beam edges blend seamlessly into space
        float radialRim = smoothstep(0.02, 0.86, ndotv);
        float softMantle = pow(clamp(ndotv, 0.0, 1.0), 1.45);
        float coreSpine = pow(clamp(ndotv, 0.0, 1.0), 2.8);

        float ang = vUv.x * 6.2831853;
        vec2 circ = vec2(cos(ang), sin(ang));

        // Layered smooth ionized plasma current flowing from emitter toward tip
        float flowA = noise2(vec2(circ.x * 2.1 + 3.1, along * 11.0 - uTime * 16.5));
        float flowB = noise2(vec2(circ.y * 2.7 - 1.7, along * 19.0 - uTime * 24.0));
        float flowC = noise2(vec2((circ.x + circ.y) * 1.9, along * 7.5 - uTime * 11.0));
        float filaments = 0.56 + 0.44 * (flowA * 0.46 + flowB * 0.34 + flowC * 0.20);

        // Delicate dual counter-spiraling containment waves
        float spiral1 = pow(0.5 + 0.5 * sin(ang * 2.0 + along * 20.0 - uTime * 19.0 + flowA * 1.6), 4.0);
        float spiral2 = pow(0.5 + 0.5 * sin(ang * 3.0 - along * 15.0 - uTime * 15.5 + flowB * 1.4), 5.0);
        float arcEnergy = (spiral1 * 0.55 + spiral2 * 0.45) * radialRim;

        // Smooth traveling compression ripples along beam spine
        float pulseWave = pow(0.5 + 0.5 * sin(along * 14.0 - uTime * 21.0), 3.2);
        float muzzleFlare = exp(-along * 12.5);
        float axialFade = smoothstep(0.0, 0.035, along) * pow(smoothstep(1.0, 0.72, along), 1.28);

        vec3 col = mix(uColorOuter, uColorArc, clamp(spiral2 * 0.65 + along * 0.32, 0.0, 1.0));
        col = mix(col, uColorCore, clamp(coreSpine * 0.74 + muzzleFlare * 0.5 + arcEnergy * 0.35, 0.0, 1.0));
        col *= (0.82 + filaments * 0.3 + pulseWave * 0.28 + muzzleFlare * 0.42) * uIntensity;

        // Controlled shoulder compression preserves rich cyan/blue hues without blowing out to harsh white
        col = col / (1.0 + col * max(uCoreSoftness, 0.28));
        col = min(col, vec3(1.16));

        float alpha = axialFade * (
          softMantle * (0.34 + filaments * 0.26)
          + coreSpine * 0.44
          + arcEnergy * 0.24
          + pulseWave * 0.14
        );
        alpha = clamp(alpha * uOpacity, 0.0, 0.88);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Multi-octave domain-warped volumetric 3D FBM supernova blast core shader for Nova detonations.
 * Carefully feathered outer silhouette dissolves seamlessly into pure black space.
 */
export function createNovaBlastCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uSeed: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#f5feff') },
      uMidColor: { value: new THREE.Color('#c084fc') },
      uEdgeColor: { value: new THREE.Color('#230847') },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      uniform float uSeed;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        float billowA = sin(position.x * 4.8 + uSeed + uProgress * 6.5) * cos(position.y * 4.4 - uSeed * 1.4 + uProgress * 4.8);
        float billowB = cos(position.z * 6.1 - uSeed * 0.9 + uProgress * 7.8) * sin((position.x + position.y) * 4.0);
        float disp = 1.0 + (billowA * 0.62 + billowB * 0.38) * (0.09 + uProgress * 0.22);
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
        p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(6.3, -4.9, 8.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float ndotv = clamp(dot(normalize(vViewDir), normalize(vNormal)), 0.0, 1.0);
        float t = uProgress;
        vec3 baseP = vLocalPos * 2.7 + vec3(uSeed, t * 2.2, -uSeed * 0.7);
        float warp = fbm3(baseP);
        float plasma = fbm3(baseP * 1.48 + vec3(warp * 1.4 - 0.6, -t * 2.9, warp * 0.9));
        float micro = noise3(vLocalPos * 9.5 - vec3(t * 4.2, uSeed * 1.1, t * 2.0));
        float tex = plasma * 0.78 + micro * 0.22;

        // Multi-stop chromatic temperature ramp: deep cosmic nebula -> luminous cyan/violet plasma -> white-hot heart
        float heat = clamp((1.0 - t * 0.84) * (0.38 + ndotv * 0.78) + (tex - 0.48) * 0.68, 0.0, 1.38);
        vec3 deepNebula = uEdgeColor * 0.55;
        vec3 col = mix(deepNebula, uEdgeColor, smoothstep(0.04, 0.28, heat));
        col = mix(col, uMidColor, smoothstep(0.24, 0.58, heat));
        col = mix(col, vec3(0.36, 0.88, 1.0), smoothstep(0.42, 0.82, plasma) * (0.38 + (1.0 - t) * 0.28));
        col = mix(col, uCoreColor, smoothstep(0.68, 1.06, heat));

        // Subtle internal incandescent filaments (never bright along the extreme outer boundary)
        float filaments = pow(clamp(tex, 0.0, 1.0), 2.3) * smoothstep(0.18, 0.85, ndotv) * (1.0 - t * 0.55);
        col += mix(vec3(0.58, 0.94, 1.0), uCoreColor, 0.45) * filaments * 0.68;
        col *= 0.85 + (1.0 - t) * 0.62;
        col = col / (1.0 + col * 0.36);

        // Seamless dissolving outer edge: fades completely to zero alpha well before silhouette boundary
        float softLimb = pow(ndotv, 2.25);
        float edgeDissolve = smoothstep(0.0, 0.42, ndotv);
        float wispCarve = smoothstep(0.16 + t * 0.24, 0.84, tex + ndotv * 0.34);
        float fadeOut = pow(clamp(1.0 - t, 0.0, 1.0), 1.42);
        float alpha = clamp(softLimb * edgeDissolve * (0.28 + wispCarve * 0.92) * fadeOut, 0.0, 0.9);
        if (alpha < 0.006) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Expanding translucent Nova outer plasma nebula veil with delicate ionization wisps
 * and zero hard bubble silhouette edge.
 */
export function createNovaShockDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uSeed: { value: 1.0 },
      uColorA: { value: new THREE.Color('#38bdf8') },
      uColorB: { value: new THREE.Color('#e879f9') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position + vec3(0.0001));
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uSeed;
      uniform vec3 uColorA;
      uniform vec3 uColorB;

      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.17, 0.29, 0.43));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.1 + vec3(3.1, -2.7, 4.9);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        vec3 q = vLocalDir * 4.2 + vec3(uSeed, uProgress * 3.4, -uProgress * 1.8);
        float w1 = fbm3(q);
        float w2 = noise3(vLocalDir * 9.8 - vec3(uProgress * 5.2, uSeed, 0.0) + w1 * 1.1);
        float wisps = w1 * 0.65 + w2 * 0.35;

        // Soft glowing mid-limb shell that explicitly fades to EXACT ZERO at the outer silhouette (ndotv -> 0)
        float outerFeather = smoothstep(0.0, 0.34, ndotv);
        float midShell = exp(-pow((ndotv - 0.38) / 0.24, 2.0));
        float innerHaze = pow(ndotv, 1.9) * 0.24;
        float wispMask = smoothstep(0.24, 0.82, wisps);

        float env = smoothstep(0.0, 0.14, uProgress) * pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.55);

        vec3 deepTone = mix(uColorB, vec3(0.08, 0.04, 0.22), 0.62);
        vec3 col = mix(deepTone, uColorA, smoothstep(0.22, 0.72, wisps));
        col = mix(col, uColorB, smoothstep(0.45, 0.85, w2) * 0.72);
        col = mix(col, vec3(0.92, 0.98, 1.0), midShell * wispMask * (1.0 - uProgress) * 0.45);
        col = col / (1.0 + col * 0.38);

        float alpha = clamp((midShell * (0.28 + wispMask * 0.72) + innerHaze * wispMask) * outerFeather * env * 0.78, 0.0, 0.64);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Turbulent FBM-warped supernova accretion shockwave ring shader with ultra-soft feathered
 * inner/outer gradients that blend imperceptibly into pure black space.
 */
export function createNovaEquatorialRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uSeed: { value: 1.0 },
      uColorInner: { value: new THREE.Color('#67e8f9') },
      uColorOuter: { value: new THREE.Color('#c084fc') },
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
      uniform float uSeed;
      uniform vec3 uColorInner;
      uniform vec3 uColorOuter;
      varying vec2 vLocal;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float r = length(vLocal);
        if (r > 0.99 || r < 0.16) discard;
        vec2 dir = vLocal / max(r, 0.0001);

        // Gently rotate sampling frame for swirling cosmic plasma motion without polar seam
        float swirlAng = uProgress * 2.4 + r * 3.8 + uSeed * 0.25;
        float cs = cos(swirlAng);
        float sn = sin(swirlAng);
        vec2 rDir = vec2(dir.x * cs - dir.y * sn, dir.x * sn + dir.y * cs);

        float n1 = noise2(rDir * 3.4 + vec2(r * 4.2, uSeed));
        float n2 = noise2(rDir * 7.6 - vec2(uProgress * 2.8, r * 6.5) + n1 * 1.4);
        float turb = n1 * 0.62 + n2 * 0.38;

        // Warped diffuse shock bands dissolving smoothly toward zero at both inner and outer edges
        float rW = r + (turb - 0.5) * 0.11;
        float mainBand = exp(-pow((rW - 0.62) / 0.15, 2.0));
        float innerMist = exp(-pow((rW - 0.42) / 0.14, 2.0)) * 0.46;
        float fineArc = exp(-pow((rW - 0.72) / 0.065, 2.0)) * smoothstep(0.42, 0.88, turb) * 0.72;

        float radialEnvelope = smoothstep(0.16, 0.44, r) * smoothstep(0.99, 0.56, r);
        float timeFade = pow(clamp(1.0 - uProgress, 0.0, 1.0), 1.52);

        float intensity = (mainBand + innerMist + fineArc) * (0.36 + turb * 0.88) * radialEnvelope * timeFade;
        if (intensity < 0.006) discard;

        vec3 deepOuter = uColorOuter * 0.38;
        vec3 col = mix(uColorInner, uColorOuter, smoothstep(0.32, 0.72, r));
        col = mix(col, deepOuter, smoothstep(0.68, 0.96, r));
        col = mix(col, vec3(0.95, 0.99, 1.0), fineArc * (1.0 - uProgress * 0.7) * 0.72);
        col = col / (1.0 + col * 0.36);

        gl_FragColor = vec4(col, clamp(intensity * 0.82, 0.0, 0.84));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// =============================================================================
// INDEPENDENT BLACK HOLE #2 (BLUE-VIOLET QUASAR WITH RELATIVISTIC POLAR JETS)
// Strictly decoupled from Black Hole #1 shaders.
// =============================================================================

/**
 * Quasar Event Horizon core shader: infinite dark light-absorbing singularity center
 * wrapped in an animated rotating ergosphere cyan-violet shimmer and crisp photon edge.
 */
export function createQuasarEventHorizonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#000000') },
      uRimColor: { value: new THREE.Color('#38bdf8') },
      uErgosphereColor: { value: new THREE.Color('#a855f7') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position + vec3(0.0001));
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uErgosphereColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalDir;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = clamp(dot(viewDir, normalize(vNormal)), 0.0, 1.0);
        float invNdotv = max(1.0 - ndotv, 1e-4);

        float ang = atan(vLocalDir.z, vLocalDir.x);
        float lat = vLocalDir.y;
        float swirl1 = sin(ang * 5.0 - uTime * 3.1 + lat * 7.5);
        float swirl2 = cos(ang * 9.0 - uTime * 4.6 - lat * 12.0);
        float fineSpiral = sin(ang * 14.0 - uTime * 6.2 + lat * 18.0);
        float ergoWave = 0.56 + 0.24 * swirl1 + 0.12 * swirl2 + 0.08 * fineSpiral;

        // Razor-sharp multi-tier relativistic photon sphere & Kerr frame-dragging corona
        float innerPhotonEdge = pow(invNdotv, 16.0);
        float outerRimSharp = pow(invNdotv, 8.2);
        float ergoSheath = pow(invNdotv, 4.4) * (1.0 - abs(lat) * 0.42) * ergoWave;

        float hasCustomCore = smoothstep(0.01, 0.08, max(uCoreColor.r, max(uCoreColor.g, uCoreColor.b)));
        vec3 coreFill = uCoreColor * (0.28 + 0.48 * pow(invNdotv, 2.2));
        vec3 photonCore = mix(uRimColor, vec3(0.88, 0.98, 1.0), 0.58) * innerPhotonEdge * mix(1.05, 1.35, hasCustomCore);
        vec3 rimGlow = uRimColor * outerRimSharp * mix(0.68, 0.95, hasCustomCore);
        vec3 ergoGlow = uErgosphereColor * ergoSheath * 0.42;
        vec3 color = mix(vec3(0.0), coreFill, hasCustomCore) + photonCore + rimGlow + ergoGlow;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

/**
 * Quasar GPU-driven Keplerian particle accretion disk shader with spin reversal,
 * dynamic disk thickness, logarithmic inward suction spiral, and Kelvin temperature shift.
 */
export function createQuasarAccretionDiskMaterial(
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
      uBrightness: { value: 1.25 },
      uDiskIntensity: { value: 1.0 },
      uGlowExtent: { value: 1.2 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uDensityCompensation: { value: 1.0 },
      uDopplerStrength: { value: 0.36 },
      uHorizonRadius: { value: 2.26 },
      uDiskTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uDiskThickness: { value: 1.2 },
      uSpinDir: { value: -1.0 },
      uSuctionSpeed: { value: 0.65 },
      uTemperatureNorm: { value: 0.5 },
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
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uDensityCompensation;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform vec3 uDiskTint;
      uniform float uDiskThickness;
      uniform float uSpinDir;
      uniform float uSuctionSpeed;
      uniform float uTemperatureNorm;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vColor;
      varying float vAlpha;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = rot * p * 2.07 + vec2(11.3, 7.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float baseR = 2.62 + (aRadius - 2.62) * glowScale;

        // Smooth inward logarithmic spiral pull proportional to uSuctionSpeed
        float infallCycle = fract(aPhase * 0.15915494 + uTime * (0.04 + uSuctionSpeed * 0.14));
        float suctionPull = uSuctionSpeed > 0.01 ? (infallCycle * 1.45 * min(uSuctionSpeed, 3.0) * smoothstep(2.7, 14.0, baseR)) : 0.0;
        float r = max(2.58, baseR - suctionPull + sin(aAngle * 3.0 + aPhase + uTime * 0.45) * 0.09 * mix(1.0, glowScale, 0.4));

        float spiralLag = (22.0 / max(r, 2.4)) * min(uSuctionSpeed, 2.5) * 0.24;
        float angle = aAngle + (uTime * aAngularSpeed + spiralLag) * spinSign;

        float throatPinch = mix(0.45, 1.0, smoothstep(2.60, 6.5, r));
        float yThick = (aHeightOffset * max(uDiskThickness, 0.25) * throatPinch) + sin(angle * 2.0 + uTime * 0.9 + aPhase) * 0.055 * uDiskThickness;

        vec3 orbitPos = vec3(cos(angle) * r, yThick, sin(angle) * r);
        vec4 worldPos = modelMatrix * vec4(orbitPos, 1.0);
        vec3 tangentDir = normalize((modelMatrix * vec4(-sin(angle) * spinSign, 0.0, cos(angle) * spinSign, 0.0)).xyz);

        // 1. Planetary bow-shock wakes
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
            vec3 swirl = cross(vec3(0.0, 1.0, 0.0), pushDir);
            worldPos.xyz += pushDir * (hitR * 1.25 * pushStrength);
            worldPos.xyz += swirl * (hitR * 0.55 * pushStrength * sin(aPhase + uTime * 3.0));
            worldPos.y += sign(orbitPos.y + 0.001) * pushStrength * hitR * 0.52;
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

        // 2. Tidal interaction with BH1 / Custom BHs (only populated when interactionEnabled)
        float bhCompHeat = 0.0;
        float bhCompShadowMask = 1.0;
        float bhCompConsumeFade = 1.0;
        if (uCompanionCount > 0) {
          vec2 flowCoord = worldPos.xz * 0.21 + vec2(cos(aPhase) * 0.42, sin(aPhase) * 0.42);
          float turbMacro = fbm2(flowCoord + vec2(uTime * 0.13, -uTime * 0.10));
          float turbFine = noise2(worldPos.xz * 0.58 - tangentDir.xz * uTime * 0.48 + vec2(aPhase * 0.37));
          float partVar = fract(sin(aPhase * 71.13 + aRadius * 13.7) * 437.54);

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
              vec3 dir2 = d2 > 0.001 ? toComp / d2 : vec3(0.0, 1.0, 0.0);
              float axisAlign = dot(hostRadialDir, bhAxis);

              float outerLooseness = smoothstep(uHorizonRadius * 1.4, max(uHorizonRadius * 6.0, bhSep * 0.52), rHost);
              float interactR = max(bhH * 10.2, bhSep * 0.86) * (0.78 + 0.46 * turbMacro);
              if (d2 < interactR) {
                float normProx = clamp(1.0 - d2 / interactR, 0.0, 1.0);
                float gravCurve = normProx * normProx * (0.42 + 0.58 * outerLooseness);
                float safeTaper = smoothstep(bhH * 0.88, bhH * 2.45, d2);
                float l1Corridor = smoothstep(-0.28, 0.78, axisAlign);
                float filamentStream = (0.40 + 1.05 * turbMacro) * (0.62 + 0.76 * turbFine);
                worldPos.xyz -= dir2 * (gravCurve * safeTaper * bhH * (0.90 + 1.40 * l1Corridor) * filamentStream);

                vec3 vortex2 = normalize(cross(vec3(0.08 * sin(uTime * 0.3 + float(j)), 1.0, -0.08), dir2) + vec3(0.0001));
                float swirlAmount = gravCurve * bhH * (1.15 + 1.35 * (1.0 - safeTaper) + 0.95 * (turbFine - 0.5));
                worldPos.xyz += vortex2 * swirlAmount;
                worldPos.y += ((turbMacro - 0.48) * 1.65) * gravCurve * bhH * (0.65 + 0.65 * l1Corridor);
                bhCompConsumeFade = min(bhCompConsumeFade, smoothstep(bhH * 0.88, bhH * 1.56, d2));

                float shearCross = 0.38 + 0.62 * abs(dot(tangentDir, vortex2));
                float clashZone = smoothstep(interactR * 0.78, bhH * 1.85, d2) * smoothstep(bhH * 0.92, bhH * 2.05, d2);
                float clumpHeat = smoothstep(0.24, 0.84, turbMacro * 0.66 + turbFine * 0.44) * (0.52 + 0.48 * partVar);
                bhCompHeat = max(bhCompHeat, clamp(clashZone * clumpHeat * shearCross * (0.55 + 0.80 * l1Corridor) * 1.38, 0.0, 1.0));
              }

              vec3 camToBh2 = compBh.xyz - cameraPosition;
              vec3 camToPart2 = worldPos.xyz - cameraPosition;
              float camBh2Dist = length(camToBh2);
              vec3 rayDir2 = camToBh2 / max(camBh2Dist, 0.001);
              float proj2 = dot(camToPart2, rayDir2);
              float perp2 = length(camToPart2 - rayDir2 * proj2);
              if (proj2 > camBh2Dist - bhH * 0.65) {
                bhCompShadowMask = min(bhCompShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perp2));
              }
            }
          }
        }

        vec4 mvPosition = viewMatrix * worldPos;
        float modelScale = clamp(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.35, 6.0);
        vec3 diskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 toCamera = normalize(cameraPosition - worldPos.xyz);
        float viewTopDown = abs(dot(diskUpWorld, toCamera));
        float doppler = dot(tangentDir, toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        float rNorm = clamp((r - 2.62) / (22.0 * glowScale), 0.0, 1.0);
        float diskInt = clamp(uDiskIntensity, 0.1, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float angleBalance = mix(1.22, 0.72, smoothstep(0.24, 0.90, viewTopDown) * clamp((uBrightness - 0.65) * 0.38, 0.0, 1.0));
        float coreGain = pow(max(uBrightness, 0.05), 0.34) * angleBalance;
        float outerSpread = pow(max(uBrightness, 0.05), 0.70) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.28) * angleBalance;
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.04, 0.70, rNorm)) * diskInt * mix(1.0, glowInt, rNorm * 0.42);

        // Temperature shift (0.0 cool rose-magenta -> 0.5 Quasar cyan-indigo-violet -> 1.0 hyper-sapphire-white)
        vec3 coolTint = vec3(1.18, 0.62, 0.95);
        vec3 hotTint = vec3(0.78, 0.96, 1.24);
        vec3 tempShiftCol = uTemperatureNorm < 0.5
          ? mix(coolTint, vec3(1.0), uTemperatureNorm * 2.0)
          : mix(vec3(1.0), hotTint, (uTemperatureNorm - 0.5) * 2.0);
        vec3 baseSpectrum = aColor * tempShiftCol;

        float tintActive = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float lum = dot(baseSpectrum, vec3(0.299, 0.587, 0.114));
        vec3 customParticleCol = uDiskTint * (0.28 + lum * 1.48);
        customParticleCol = mix(customParticleCol, mix(customParticleCol, vec3(1.0), 0.35), smoothstep(0.14, 0.0, rNorm) * 0.65);
        vec3 tintedColor = mix(baseSpectrum * uDiskTint, customParticleCol, tintActive);

        vec3 defaultLift = vec3(0.18, 0.24, 0.62) * uDiskTint;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, mix(defaultLift, uDiskTint * 0.40, tintActive)),
          rNorm * clamp((uBrightness - 0.85) * 0.30, 0.0, 0.62)
        );
        float innerCyanGlow = smoothstep(5.4 * mix(1.0, glowScale, 0.35), 2.5, r) * 0.14;
        vec3 baseCol = liftedColor * evenGain * beaming * (1.0 + innerCyanGlow);
        vec3 heatedCol = mix(baseCol, vec3(0.88, 0.97, 1.45) * max(coreGain, 1.0), shockHeat * 0.82);
        vec3 shockPalette = mix(vec3(0.58, 0.72, 1.48), vec3(0.95, 0.98, 1.65), smoothstep(0.25, 0.92, bhCompHeat));
        heatedCol = mix(heatedCol, shockPalette * max(coreGain, 1.0), bhCompHeat * 0.74);
        heatedCol = pow(max(heatedCol, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));

        float maxChan = max(heatedCol.r, max(heatedCol.g, heatedCol.b));
        vColor = heatedCol / (1.0 + maxChan * 0.56);

        // BH2 self-absorption mask (perspective-projected silhouette of 3D horizon sphere)
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        float outerFadeEnd = 25.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);
        float outerFadeStart = 15.2 * glowScale;
        float radialFade = smoothstep(outerFadeEnd, outerFadeStart, r) * smoothstep(2.58, 2.86, r);
        float brightAlphaAtten =
          clamp(1.0 / (1.0 + max(uBrightness - 1.0, 0.0) * mix(0.12, 0.34, smoothstep(0.24, 0.90, viewTopDown))), 0.36, 1.04) *
          mix(1.0, 1.16, rNorm * clamp((uBrightness - 1.0) * 0.35, 0.0, 1.0));
        vAlpha = clamp(
          radialFade *
            shadowMask *
            bhCompShadowMask *
            bhCompConsumeFade *
            wakeDim *
            uDensityCompensation *
            brightAlphaAtten *
            clamp(pow(diskInt, 0.42), 0.24, 1.32) *
            (0.74 + 0.18 * sin(aPhase + uTime * 1.8)) *
            (1.0 + shockHeat * 0.42 + bhCompHeat * 0.42),
          0.0,
          0.95
        );

        float dist = max(-mvPosition.z, 0.5);
        float sizeScale = mix(1.0, modelScale, 0.72);
        gl_PointSize = clamp((aSize + shockHeat * 0.65 + bhCompHeat * 0.52) * sizeScale * uPixelRatio * (185.0 / dist), 1.15, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float rad = length(gl_PointCoord - 0.5) * 2.0;
        float pinpoint = exp(-rad * rad * 3.8);
        float softHalo = exp(-rad * rad * 1.15);
        float crispProfile = pinpoint * 0.64 + softHalo * 0.36;
        float alpha = tex.a * vAlpha * crispProfile;
        if (alpha < 0.01) discard;
        vec3 hotCoreCol = mix(vColor, min(vColor * 1.45 + vec3(0.18, 0.24, 0.30), vec3(1.15)), pinpoint * 0.42);
        gl_FragColor = vec4(hotCoreCol * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Volumetric 3D flared Blue-Violet Quasar plasma envelope shader with dynamic GPU thickness,
 * reversible spin direction, suction inflow shear, and Kelvin temperature control.
 */
export function createQuasarPlasmaDiskMaterial(): THREE.ShaderMaterial {
  const initialColliders = Array.from({ length: MAX_DISK_COLLIDERS }, () => new THREE.Vector4(0, 999, 0, 0));
  const initialCompanions = Array.from({ length: MAX_COMPANION_BHS }, () => new THREE.Vector4(999, 0, 0, 0));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.25 },
      uDiskIntensity: { value: 1.0 },
      uGlowExtent: { value: 1.2 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uDopplerStrength: { value: 0.36 },
      uHorizonRadius: { value: 2.26 },
      uDiskTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uGlowTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uDiskThickness: { value: 1.2 },
      uSpinDir: { value: -1.0 },
      uSuctionSpeed: { value: 0.65 },
      uTemperatureNorm: { value: 0.5 },
      uColliders: { value: initialColliders },
      uColliderCount: { value: 0 },
      uCompanionBhs: { value: initialCompanions },
      uCompanionCount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uGlowExtent;
      uniform float uDiskThickness;
      uniform float uSpinDir;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float yScale = mix(1.0, glowScale, 0.44) * max(uDiskThickness, 0.25);

        float rBase = length(position.xz);
        vec2 dirXZ = rBase > 0.0001 ? position.xz / rBase : vec2(1.0, 0.0);
        float rScaled = 2.58 + max(rBase - 2.58, 0.0) * glowScale;
        vec3 scaledLocal = vec3(dirXZ.x * rScaled, position.y * yScale, dirXZ.y * rScaled);

        vLocalPos = scaledLocal;
        vDist = rScaled;

        vec3 scaledNorm = normalize(
          vec3(
            normal.x / max(glowScale, 0.35),
            normal.y / max(yScale, 0.35),
            normal.z / max(glowScale, 0.35)
          ) + vec3(0.0, 0.0001, 0.0)
        );
        vWorldNormal = normalize(mat3(modelMatrix) * scaledNorm);
        vTangentDir = normalize((modelMatrix * vec4(-dirXZ.y * spinSign, 0.0, dirXZ.x * spinSign, 0.0)).xyz);
        vDiskUpWorld = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);

        vec4 wp = modelMatrix * vec4(scaledLocal, 1.0);
        vWorldPos = wp.xyz;
        vHostCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBrightness;
      uniform float uDiskIntensity;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uDopplerStrength;
      uniform float uHorizonRadius;
      uniform vec3 uDiskTint;
      uniform vec3 uGlowTint;
      uniform float uSpinDir;
      uniform float uSuctionSpeed;
      uniform float uTemperatureNorm;
      uniform vec4 uColliders[${MAX_DISK_COLLIDERS}];
      uniform int uColliderCount;
      uniform vec4 uCompanionBhs[${MAX_COMPANION_BHS}];
      uniform int uCompanionCount;

      varying vec3 vLocalPos;
      varying float vDist;
      varying vec3 vWorldPos;
      varying vec3 vHostCenter;
      varying vec3 vWorldNormal;
      varying vec3 vTangentDir;
      varying vec3 vDiskUpWorld;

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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.06 + vec2(9.2, 5.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = vDist;
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float outerEnd = 25.5 * mix(1.0, max(uGlowExtent, 0.35), 0.80);

        vec2 dir = vLocalPos.xz / max(r, 0.0001);
        float suctionPitch = 1.0 + uSuctionSpeed * 0.65;
        float swirlDelta = ((10.6 * suctionPitch) / max(r * 0.44, 1.15) + uTime * (1.96 / pow(max(r * 0.52, 1.6), 1.08))) * spinSign;
        float cs = cos(swirlDelta);
        float sn = sin(swirlDelta);
        vec2 rotDir = vec2(dir.x * cs - dir.y * sn, dir.x * sn + dir.y * cs);

        float infallAnim = uTime * (0.12 + uSuctionSpeed * 0.24);
        float warpShift = fbm(rotDir * (1.2 + r * 0.14) + vec2(r * 0.28 + infallAnim, -uTime * 0.06));
        vec2 warpedDir = rotDir + vec2(-rotDir.y, rotDir.x) * ((warpShift - 0.5) * 0.38);

        float streak1 = fbm(warpedDir * (1.85 + r * 0.22) + vec2(r * 0.46 + infallAnim, -uTime * 0.10));
        float streak2 = noise(warpedDir * (4.4 + r * 0.42) - vec2(r * 0.82 - infallAnim * 1.45, 0.0));
        float microVein = noise(warpedDir * (9.2 + r * 0.75) + vec2(r * 1.35 + infallAnim * 2.1, uTime * 0.14));

        // 3-arm Quasar magnetohydrodynamic spiral density waves & dark absorption dust rifts
        float diskAng = atan(vLocalPos.z, vLocalPos.x);
        float logSpiral = diskAng * 3.0 * spinSign + log(max(r * 0.42, 1.0)) * (4.8 + uSuctionSpeed * 1.2) * spinSign - uTime * 1.15;
        float spiralArm = 0.5 + 0.5 * cos(logSpiral + (warpShift - 0.5) * 2.8);
        float shockCrest = pow(spiralArm, 1.65);
        float dustRift = smoothstep(0.18, 0.55, streak2 * 0.6 + (1.0 - shockCrest) * 0.4);
        float filaments = (0.42 + 0.58 * (streak1 * 0.52 + streak2 * 0.28 + microVein * 0.20)) * (0.72 + 0.46 * shockCrest) * mix(0.68, 1.06, dustRift);

        vec3 toCamera = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vWorldNormal), toCamera));
        float limbRamp = smoothstep(0.015, 0.34, ndotv);
        if (limbRamp <= 0.002) discard;
        float volumetricLimb = pow(max(limbRamp, 1e-4), 1.08);

        float innerMask = smoothstep(2.56, 3.10, r);
        float outerMask = smoothstep(outerEnd, 3.6 * mix(1.0, glowScale, 0.38), r);
        float radialEnvelope = innerMask * outerMask;
        if (radialEnvelope <= 0.002) discard;

        // 5-stop High-Contrast Blue-Violet Quasar spectrum with crisp ISCO hot plasma ring
        float tNorm = clamp((r - 2.62) / (21.5 * glowScale), 0.0, 1.0);
        vec3 cWhiteCyan = vec3(0.95, 0.99, 1.0);
        vec3 cCyan = vec3(0.20, 0.80, 1.0);
        vec3 cIndigo = vec3(0.36, 0.42, 0.98);
        vec3 cViolet = vec3(0.68, 0.30, 0.98);
        vec3 cDeepMagenta = vec3(0.26, 0.03, 0.34);

        vec3 col = cDeepMagenta;
        if (tNorm < 0.10) {
          col = mix(cWhiteCyan, cCyan, tNorm / 0.10);
        } else if (tNorm < 0.29) {
          col = mix(cCyan, cIndigo, (tNorm - 0.10) / 0.19);
        } else if (tNorm < 0.64) {
          col = mix(cIndigo, cViolet, (tNorm - 0.29) / 0.35);
        } else {
          col = mix(cViolet, cDeepMagenta, (tNorm - 0.64) / 0.36);
        }
        col = mix(col, cWhiteCyan, shockCrest * microVein * smoothstep(0.55, 0.04, tNorm) * 0.34);

        vec3 coolShift = vec3(1.18, 0.62, 0.92);
        vec3 hotShift = vec3(0.78, 0.96, 1.24);
        col *= uTemperatureNorm < 0.5
          ? mix(coolShift, vec3(1.0), uTemperatureNorm * 2.0)
          : mix(vec3(1.0), hotShift, (uTemperatureNorm - 0.5) * 2.0);

        float doppler = dot(normalize(vTangentDir), toCamera);
        float beaming = 1.0 + doppler * uDopplerStrength;

        float wakeCarve = 1.0;
        float wakeGlow = 0.0;
        for (int i = 0; i < ${MAX_DISK_COLLIDERS}; i++) {
          if (i >= uColliderCount) break;
          vec4 colData = uColliders[i];
          if (colData.w > 0.05) {
            float d = length(vWorldPos - colData.xyz);
            float inside = 1.0 - smoothstep(colData.w * 0.82, colData.w * 1.55, d);
            float ring = exp(-pow((d - colData.w * 1.62) / (colData.w * 0.55), 2.0));
            wakeCarve *= (1.0 - inside * 0.90);
            wakeGlow = max(wakeGlow, ring);
          }
        }

        float bhCompBridge = 0.0;
        float bhCompShadowMask = 1.0;
        vec3 toFrag = vWorldPos - vHostCenter;
        for (int j = 0; j < ${MAX_COMPANION_BHS}; j++) {
          if (j >= uCompanionCount) break;
          vec4 compBh = uCompanionBhs[j];
          float bhH = compBh.w;
          if (bhH > 0.1) {
            float d2 = length(vWorldPos - compBh.xyz);
            float d2Turb = d2 + (streak1 - 0.5) * bhH * 1.85 + (streak2 - 0.5) * bhH * 0.95;
            float inside2 = 1.0 - smoothstep(bhH * 0.88, bhH * 1.75, d2Turb);
            wakeCarve *= (1.0 - inside2 * 0.95);

            vec3 toCompHost = compBh.xyz - vHostCenter;
            float lobeAlign = smoothstep(-0.2, 0.85, dot(normalize(toFrag + vec3(0.0001)), normalize(toCompHost + vec3(0.0001))));
            float tidalFilament =
              exp(-pow(max(d2Turb - bhH * 2.1, 0.0) / (bhH * 2.2), 2.0)) *
              (0.42 + 0.58 * lobeAlign) *
              (0.45 + 0.85 * streak1 * streak2);
            bhCompBridge = max(bhCompBridge, tidalFilament);

            vec3 camToBh2 = compBh.xyz - cameraPosition;
            vec3 camToPart2 = vWorldPos - cameraPosition;
            float camBh2Dist = length(camToBh2);
            vec3 rayDir2 = camToBh2 / max(camBh2Dist, 0.001);
            float proj2 = dot(camToPart2, rayDir2);
            float perp2 = length(camToPart2 - rayDir2 * proj2);
            if (proj2 > camBh2Dist - bhH * 0.65) {
              bhCompShadowMask = min(bhCompShadowMask, smoothstep(bhH * 0.86, bhH * 1.08, perp2));
            }
          }
        }

        vec3 camToBh = vHostCenter - cameraPosition;
        vec3 camToPart = vWorldPos - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        vec3 diskUpWorld = normalize(vDiskUpWorld);
        float topDownView = abs(dot(diskUpWorld, toCamera));
        float angleComp = mix(1.28, 0.42, smoothstep(0.22, 0.88, topDownView));

        float rNorm = clamp((r - 2.62) / (22.0 * glowScale), 0.0, 1.0);
        float diskInt = clamp(uDiskIntensity, 0.1, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float coreGain = pow(max(uBrightness, 0.05), 0.34) * angleComp;
        float outerSpread = pow(max(uBrightness, 0.05), 0.68) * (1.0 + rNorm * max(uBrightness - 1.0, 0.0) * 0.26) * angleComp;
        float evenGain = mix(coreGain, outerSpread, smoothstep(0.04, 0.70, rNorm)) * diskInt * mix(1.0, glowInt, smoothstep(0.08, 0.72, rNorm) * 0.58);

        float bodyTintAmt = clamp(length(vec3(1.0) - uDiskTint) * 1.45, 0.0, 1.0);
        float glowTintAmt = clamp(length(vec3(1.0) - uGlowTint) * 1.45, 0.0, 1.0);
        float colLum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 customBodyCol = uDiskTint * (0.32 + colLum * 1.45);
        vec3 tintedBody = mix(col * uDiskTint, customBodyCol, bodyTintAmt);

        float outerCoronaMask = smoothstep(0.08, 0.62, rNorm);
        vec3 customGlowCol = uGlowTint * (0.40 + colLum * 1.42);
        vec3 tintedGlow = mix(tintedBody * uGlowTint, customGlowCol, glowTintAmt);
        vec3 tintedColor = mix(tintedBody, tintedGlow, max(outerCoronaMask * 0.88 * glowTintAmt, glowTintAmt * 0.62));

        vec3 defaultLift = vec3(0.18, 0.22, 0.58) * uDiskTint;
        vec3 customLift = mix(uDiskTint, uGlowTint, glowTintAmt * 0.65) * 0.40;
        vec3 liftedColor = mix(
          tintedColor,
          max(tintedColor, mix(defaultLift, customLift, max(bodyTintAmt, glowTintAmt))),
          rNorm * clamp((uBrightness - 0.85) * 0.28, 0.0, 0.58)
        );
        float coreWhite = smoothstep(4.6 * mix(1.0, glowScale, 0.35), 2.78, r);
        vec3 litCol = liftedColor * (1.0 + coreWhite * 0.22) * evenGain * beaming;
        vec3 wakeCol = mix(vec3(0.55, 0.88, 1.35), uGlowTint * 1.25, glowTintAmt);
        vec3 bridgeCol = mix(vec3(0.72, 0.56, 1.45), uGlowTint * 1.38, glowTintAmt);
        litCol += wakeCol * wakeGlow * 0.82;
        litCol += bridgeCol * bhCompBridge * 0.78;
        litCol = pow(max(litCol, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));
        litCol = litCol / (1.0 + litCol * 0.60);

        float alpha =
          radialEnvelope *
          volumetricLimb *
          filaments *
          wakeCarve *
          shadowMask *
          bhCompShadowMask *
          (0.092 + 0.16 * coreWhite + 0.055 * (1.0 - rNorm)) *
          angleComp *
          clamp(pow(max(uBrightness, 0.05) * diskInt * mix(1.0, glowInt, 0.45), 0.44), 0.12, 1.35);
        alpha = clamp(alpha + (wakeGlow * 0.24 + bhCompBridge * 0.20) * volumetricLimb * shadowMask, 0.0, 0.60);
        if (alpha < 0.004) discard;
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
 * Quasar Gravitational Lensing & Blue-Violet Einstein Photon Ring Halo shader.
 */
export function createQuasarLensingHaloMaterial(horizonUv = 0.322): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.3 },
      uLightBending: { value: 1.0 },
      uGlowExtent: { value: 1.2 },
      uGlowIntensity: { value: 1.0 },
      uContrast: { value: 1.0 },
      uSpinDir: { value: -1.0 },
      uQuadScale: { value: 1.0 },
      uHorizonUv: { value: horizonUv },
      uLensingTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uTemperatureNorm: { value: 0.5 },
      uDiskRight2D: { value: new THREE.Vector2(1.0, 0.0) },
      uDiskUp2D: { value: new THREE.Vector2(0.0, 1.0) },
      uDiskTiltCos: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vPerspBoost;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float modelScale = max(length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), 0.001);
        float camDistLocal = length(cameraPosition - centerWorld) / modelScale;
        float ratio = clamp(2.48 / max(camDistLocal, 2.68), 0.0, 0.90);
        vPerspBoost = 1.0 / sqrt(max(1.0 - ratio * ratio, 0.18));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uLightBending;
      uniform float uGlowExtent;
      uniform float uGlowIntensity;
      uniform float uContrast;
      uniform float uSpinDir;
      uniform float uQuadScale;
      uniform float uHorizonUv;
      uniform vec3 uLensingTint;
      uniform float uTemperatureNorm;
      uniform vec2 uDiskRight2D;
      uniform vec2 uDiskUp2D;
      uniform float uDiskTiltCos;
      varying vec2 vUv;
      varying float vPerspBoost;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(8.3, 4.9);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float r = length(vUv);
        float gExt = max(uGlowExtent, 0.45);
        float qScale = max(uQuadScale, 0.65);
        float horOut = (uHorizonUv * vPerspBoost) / qScale;
        float horIn = horOut * 0.96;

        float horizonEdge = smoothstep(horIn, horOut, r);
        if (horizonEdge <= 0.001) discard;

        vec2 eqRight = normalize(uDiskRight2D + vec2(0.0001, 0.0));
        vec2 eqUp = normalize(uDiskUp2D + vec2(0.0, 0.0001));
        vec2 diskCoord = vec2(dot(vUv, eqRight), dot(vUv, eqUp));

        float normScale = 0.326 / max(uHorizonUv, 0.1);
        float bend = clamp(uLightBending, 0.2, 3.5);
        float glowInt = clamp(uGlowIntensity, 0.1, 3.5);
        float edgeOn = 1.0 - smoothstep(0.18, 0.90, abs(uDiskTiltCos));
        float smallExtRatio = clamp((1.0 - gExt) / 0.55, 0.0, 1.0);
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;

        // Continuous Gargantua bell-curve dome on far side + clean circular Einstein arc on near side (zero sign flip!)
        float dx_n = diskCoord.x / max(horOut, 1e-4);
        float dyRaw = diskCoord.y / max(horOut, 1e-4);
        float dyPos = dyRaw;
        float dyNeg = -dyRaw;
        float r_n = r / max(horOut, 1e-4);
        float rCircle = max(r_n - 1.0, 0.0);

        float topDom = smoothstep(-0.26, 0.26, uDiskTiltCos);
        float botDom = 1.0 - topDom;

        float skirtHeight = mix(0.46, 0.64, clamp(bend * 0.36, 0.0, 1.0)) * mix(0.84, 1.15, clamp((gExt - 0.5) / 1.5, 0.0, 1.0));
        float wingFlare = (1.35 + 0.62 * bend) * mix(0.85, 1.15, clamp((gExt - 0.5) / 1.5, 0.0, 1.0));
        float xSmooth = smoothstep(0.55, 1.45, abs(dx_n));

        float posBellWing = xSmooth * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * topDom;
        float negBellWing = xSmooth * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight, 1e-4)) * edgeOn * botDom;
        float posSpread = 1.0 + wingFlare * posBellWing;
        float negSpread = 1.0 + wingFlare * negBellWing;

        float hemiBias = 0.05 * (topDom - botDom);
        float hemiFade = smoothstep(-0.28, 0.28, dyRaw + hemiBias);
        float posMask = mix(1.0, hemiFade, edgeOn);
        float negMask = mix(0.0, 1.0 - hemiFade, edgeOn);
        float posWeight = posMask;
        float shapedR = horOut * (1.0 + rCircle / mix(negSpread, posSpread, posWeight));

        float distOut = max((r - horOut) * normScale * qScale, 0.0);
        float upperSpan = mix(0.82, 1.48, clamp(bend * 0.42, 0.0, 1.15)) * mix(1.0, gExt, 0.46);
        float lowerSpan = mix(0.66, 1.14, clamp(bend * 0.34, 0.0, 1.15)) * mix(1.0, gExt, 0.40);
        float posSpan = mix(upperSpan, mix(lowerSpan, upperSpan, topDom), edgeOn);
        float negSpan = mix(upperSpan, mix(lowerSpan, upperSpan, botDom), edgeOn);
        float posDistOut = max(distOut / max(posSpan * posSpread, 0.30), 0.0);
        float negDistOut = max(distOut / max(negSpan * negSpread, 0.28), 0.0);
        float shapedDistOut = mix(negDistOut, posDistOut, posWeight);

        float posStr = mix(0.84, 1.0, topDom) * posMask;
        float negStr = mix(0.84, 1.0, botDom) * negMask;

        // High-detail concentric Quasar plasma striations & Keplerian caustic streams
        float diskAng = atan(diskCoord.y, diskCoord.x);
        float logR = log(max(shapedR / max(horOut, 0.02), 1.0));
        float spiralAngle = diskAng * spinSign - uTime * (0.48 / (1.0 + logR * 1.15)) + logR * (3.8 + 1.2 * bend) * spinSign;
        float swirlStreams = 0.62 + 0.38 * fbm2(vec2(cos(spiralAngle) * 2.4 + logR * 2.8, sin(spiralAngle) * 2.4 - uTime * 0.18));
        float causticBands = 0.72 + 0.28 * sin(shapedDistOut * 22.0 - uTime * 0.65 + sin(diskAng * 3.0 * spinSign - uTime * 0.9) * 0.6);
        float fineFilaments = 0.78 + 0.22 * noise2(vec2(cos(spiralAngle) * 5.2 + logR * 6.5, sin(spiralAngle) * 5.2 + uTime * 0.24));
        float softShimmer = swirlStreams * causticBands * fineFilaments * (0.92 + 0.08 * sin(diskAng * 4.0 * spinSign - uTime * 1.25 + logR * 4.8));

        float polarCurve = 0.94 + 0.12 * swirlStreams;
        float dopplerSide = 1.0 + (diskCoord.x / max(r, 0.001)) * spinSign * 0.20 * edgeOn;
        float photonDoppler = mix(1.0, dopplerSide, 0.18);

        // Triple-resolved Einstein photon rings pinned cleanly to the perspective-corrected horizon
        float ringCenter = (uHorizonUv * vPerspBoost * 1.044) / qScale;
        float ringWidth = (0.019 / normScale) / qScale * mix(0.86, 1.22, clamp((bend - 1.0) * 0.4, 0.0, 1.0));
        float ringDist = (r - ringCenter) / max(ringWidth, 1e-4);
        float photonRing = exp(-ringDist * ringDist) * mix(1.24, 0.95, smallExtRatio * 0.45);

        float arcCenter = (uHorizonUv * vPerspBoost * 1.13) / qScale;
        float arcDist = (r - arcCenter) / max(ringWidth * 1.95, 1e-4);
        float einsteinArc = exp(-arcDist * arcDist) * (0.42 + 0.26 * cos(diskAng * 2.0 * spinSign - uTime * 0.95)) * mix(1.0, 0.45, smallExtRatio);

        float causticShell = exp(-pow((shapedDistOut - 0.16) / 0.065, 2.0)) * 0.34 * (posStr + negStr);

        vec3 photonCol =
          vec3(0.76, 0.97, 1.0) * photonRing * polarCurve * (0.92 + 0.10 * sin(diskAng * 3.0 * spinSign - uTime * 1.4)) +
          vec3(0.45, 0.62, 1.0) * einsteinArc +
          vec3(0.55, 0.85, 1.0) * causticShell * causticBands;

        // Smooth Quasar diamond-cyan / indigo / cosmic-violet bell-dome above + circular arc below + smooth disk-edge wing flow
        float kInner = mix(6.2, 7.2, smallExtRatio);
        float kMid = mix(3.2, 4.0, smallExtRatio);
        float kOuter = mix(1.70, 2.25, smallExtRatio);
        float innerAura = (exp(-posDistOut * kInner) * posStr + exp(-negDistOut * kInner) * negStr) * 0.56;
        float midAura = (exp(-posDistOut * kMid) * posStr + exp(-negDistOut * kMid) * negStr) * 0.38;
        float outerAura = (exp(-posDistOut * kOuter) * posStr + exp(-negDistOut * kOuter) * negStr) * 0.24;
        float wingBase =
          xSmooth *
          smoothstep(0.66, 1.40, abs(dx_n)) *
          exp(-max(abs(dx_n) - 1.12, 0.0) / max(1.45 * gExt * mix(0.85, 1.38, clamp(bend * 0.40, 0.0, 1.0)), 0.45)) *
          edgeOn *
          (0.40 + 0.20 * smallExtRatio);
        float posWing = smoothstep(-0.36, 0.06, dyPos) * exp(-(dyPos * dyPos) / max(skirtHeight * skirtHeight * 0.86, 1e-4)) * topDom;
        float negWing = smoothstep(-0.36, 0.06, dyNeg) * exp(-(dyNeg * dyNeg) / max(skirtHeight * skirtHeight * 0.86, 1e-4)) * botDom;
        float eqWingBoost = wingBase * (posWing + negWing);
        float eqBridge =
          exp(-(dyRaw * dyRaw) / max(skirtHeight * skirtHeight * 0.36, 1e-4)) *
          exp(-distOut / max(0.48 * mix(1.0, gExt, 0.42), 0.22)) *
          smoothstep(0.45, 1.05, abs(dx_n)) *
          edgeOn *
          0.24;

        float topToBottomTint = clamp(0.5 - dyRaw * (0.36 * (topDom - botDom) * edgeOn), 0.0, 1.0);
        vec3 cyanGlow = vec3(0.28, 0.84, 1.0);
        vec3 indigoGlow = vec3(0.42, 0.36, 0.98);
        vec3 violetNebula = mix(vec3(0.24, 0.14, 0.58), vec3(0.60, 0.16, 0.68), topToBottomTint);

        vec3 auraCol = (cyanGlow * (innerAura + eqWingBoost + eqBridge) + indigoGlow * midAura + violetNebula * outerAura) * softShimmer * glowInt;
        vec3 tempShiftCol = uTemperatureNorm < 0.5
          ? mix(vec3(1.16, 0.65, 0.95), vec3(1.0), uTemperatureNorm * 2.0)
          : mix(vec3(1.0), vec3(0.80, 0.96, 1.24), (uTemperatureNorm - 0.5) * 2.0);
        photonCol *= tempShiftCol * photonDoppler;
        auraCol *= tempShiftCol * dopplerSide;

        float outerFade = smoothstep(0.98, 0.22, r);
        if (outerFade <= 0.001) discard;
        float edgeFeather = outerFade * outerFade * (1.28 - 0.28 * outerFade);

        float lensTintAmt = clamp(length(vec3(1.0) - uLensingTint) * 1.45, 0.0, 1.0);
        float photonLum = dot(photonCol, vec3(0.299, 0.587, 0.114));
        float auraLum = dot(auraCol, vec3(0.299, 0.587, 0.114));
        vec3 finalPhotonCol = mix(photonCol, uLensingTint * (photonLum * 1.55), lensTintAmt);
        vec3 finalAuraCol = mix(auraCol, uLensingTint * (auraLum * 1.48), lensTintAmt);

        vec3 rawRgb = max((finalPhotonCol + finalAuraCol * polarCurve) * horizonEdge * edgeFeather * uIntensity, vec3(0.0));
        rawRgb = pow(max(rawRgb, vec3(1e-4)), vec3(clamp(uContrast, 0.45, 2.2)));
        vec3 finalRgb = rawRgb / (1.0 + rawRgb * 0.42);
        float finalAlpha = clamp(
          (photonRing * 0.78 + einsteinArc * 0.45 + (innerAura + midAura + outerAura + eqWingBoost + eqBridge) * polarCurve * softShimmer * glowInt) *
            horizonEdge *
            edgeFeather *
            pow(max(uIntensity, 0.05), 0.78),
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
 * Relativistic collimated Bipolar Polar Jet shader for Quasar BH2:
 * features counter-twisting magnetic plasma helices, collimation shock knots,
 * and smooth synchrotron core emission.
 */
export function createQuasarPolarJetMaterial(
  coreHex = 0x67e8f9,
  sheathHex = 0x8b5cf6,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uJetTint: { value: new THREE.Color('#ffffff') },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uSheathColor: { value: new THREE.Color(sheathHex) },
      uSpinDir: { value: -1.0 },
      uBrightness: { value: 1.25 },
      uJetOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpinDir;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float along = clamp(uv.y, 0.0, 1.0);
        float ang = uv.x * 6.2831853;
        float wave = sin(along * 10.0 - uTime * 5.2 + ang * 2.0 * spinSign) * 0.045 * along;
        vec3 displaced = position + normal * wave;

        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uJetTint;
      uniform vec3 uCoreColor;
      uniform vec3 uSheathColor;
      uniform float uSpinDir;
      uniform float uBrightness;
      uniform float uJetOpacity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = pow(clamp(ndotv, 0.0, 1.0), 1.55);

        // Smooth pole throat emergence & gradual spatial dissipation at tip
        float axialFade = smoothstep(0.0, 0.12, along) * pow(smoothstep(1.0, 0.24, along), 1.18);

        float helixA = 0.48 + 0.52 * sin(vUv.x * 25.1327 * spinSign - along * 22.0 + uTime * 11.4);
        float helixB = 0.52 + 0.48 * cos(vUv.x * 12.5664 * spinSign + along * 14.0 - uTime * 8.6);
        float microTwist = 0.62 + 0.38 * sin(vUv.x * 37.6991 * spinSign - along * 34.0 + uTime * 15.0);
        float flowStream = 0.64 + 0.36 * sin(along * 34.0 - uTime * 17.5);

        // Relativistic collimation Mach shock diamonds traveling outward along the jet axis
        float knotPhase1 = fract(along * 2.3 - uTime * 1.32);
        float knotPhase2 = fract(along * 3.8 - uTime * 1.95 + 0.42);
        float knotPhase3 = fract(along * 6.0 - uTime * 2.65 + 0.18);
        float shockKnot =
          exp(-pow((knotPhase1 - 0.5) * 4.4, 2.0)) * 0.68 +
          exp(-pow((knotPhase2 - 0.5) * 5.2, 2.0)) * 0.45 +
          exp(-pow((knotPhase3 - 0.5) * 6.0, 2.0)) * 0.26;

        float briGain = clamp(pow(max(uBrightness, 0.1), 0.45), 0.25, 2.0);
        float alpha = clamp(
          (axialFade * (0.44 + helixA * helixB * microTwist * flowStream * 0.62) + shockKnot * axialFade * 0.44) *
            softEdge *
            uJetOpacity *
            min(briGain, 1.35),
          0.0,
          0.94
        );
        if (alpha < 0.008) discard;

        vec3 baseJetCol = mix(uSheathColor, uCoreColor, clamp(softEdge * 0.64 + (1.0 - along) * 0.32 + shockKnot * 0.58, 0.0, 1.0));
        float tintAmt = clamp(length(vec3(1.0) - uJetTint) * 1.45, 0.0, 1.0);
        float lum = dot(baseJetCol, vec3(0.299, 0.587, 0.114));
        vec3 finalJetCol = mix(baseJetCol, uJetTint * (0.35 + lum * 1.45), tintAmt);
        finalJetCol = mix(finalJetCol, vec3(0.95, 0.99, 1.0), clamp(shockKnot * 0.56 + softEdge * 0.26, 0.0, 0.88));
        finalJetCol *= briGain;
        finalJetCol = finalJetCol / (1.0 + finalJetCol * 0.36);

        gl_FragColor = vec4(finalJetCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Spiraling high-energy Quasar polar jet particles streaming outward along dual polar axes.
 */
export function createQuasarJetParticleMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uJetLength: { value: 27.5 },
      uBaseRadius: { value: 2.05 },
      uSpinDir: { value: -1.0 },
      uBrightness: { value: 1.25 },
      uJetTint: { value: new THREE.Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      attribute float aPoleSign;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSpread;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uJetLength;
      uniform float uBaseRadius;
      uniform float uSpinDir;
      uniform float uBrightness;
      uniform vec3 uJetTint;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float t = fract(aPhase * 0.15915494 + uTime * aSpeed);
        float distOut = uBaseRadius * 0.92 + t * uJetLength;
        float coneR = uBaseRadius * (0.09 + 0.52 * pow(max(t, 1e-4), 0.92)) * (0.28 + 0.72 * aSpread);
        float spinAng = aPhase + aPoleSign * spinSign * (uTime * 6.2 + t * 16.0);

        vec3 localPos = vec3(
          cos(spinAng) * coneR,
          aPoleSign * distOut,
          sin(spinAng) * coneR
        );

        float tintAmt = clamp(length(vec3(1.0) - uJetTint) * 1.45, 0.0, 1.0);
        float lum = dot(aColor, vec3(0.299, 0.587, 0.114));
        vec3 col = mix(aColor, uJetTint * (0.35 + lum * 1.45), tintAmt);
        float briGain = clamp(pow(max(uBrightness, 0.1), 0.45), 0.25, 2.0);
        vColor = (col * briGain) / (1.0 + col * briGain * 0.36);

        vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
        float dist = max(-mvPos.z, 0.5);
        float fade = smoothstep(0.0, 0.10, t) * pow(max(1.0 - t, 1e-4), 1.22);
        vAlpha = clamp(fade * 0.92, 0.0, 0.95);
        gl_PointSize = aSize * (0.85 + 0.70 * (1.0 - t)) * uPixelRatio * (195.0 / dist);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTexture, gl_PointCoord);
        float rad = length(gl_PointCoord - 0.5) * 2.0;
        float spark = exp(-rad * rad * 3.4);
        float alpha = tex.a * vAlpha * (0.45 + 0.55 * spark);
        if (alpha < 0.01) discard;
        vec3 core = mix(vColor, vec3(0.95, 0.99, 1.0), spark * 0.52);
        gl_FragColor = vec4(core * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Volumetric cosmic dust & ionized gas shroud spiraling into BH2's gravitational well.
 */
export function createQuasarDustShroudMaterial(
  spriteTexture: THREE.Texture,
  pixelRatio: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: spriteTexture },
      uPixelRatio: { value: pixelRatio },
      uHorizonRadius: { value: 2.26 },
      uGlowExtent: { value: 1.2 },
      uDiskThickness: { value: 1.2 },
      uSpinDir: { value: -1.0 },
      uSuctionSpeed: { value: 0.65 },
      uBrightness: { value: 1.25 },
      uDustTint: { value: new THREE.Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      attribute float aRadius;
      attribute float aAngle;
      attribute float aAngularSpeed;
      attribute float aHeight;
      attribute float aSize;
      attribute float aPhase;
      attribute float aAlpha;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uHorizonRadius;
      uniform float uGlowExtent;
      uniform float uDiskThickness;
      uniform float uSpinDir;
      uniform float uSuctionSpeed;
      uniform float uBrightness;
      uniform vec3 uDustTint;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float spinSign = uSpinDir < 0.0 ? -1.0 : 1.0;
        float glowScale = mix(1.0, max(uGlowExtent, 0.35), 0.72);
        float infall = fract(aPhase * 0.15915494 + uTime * (0.045 + uSuctionSpeed * 0.13));
        float rOuter = 2.95 + (aRadius - 2.95) * glowScale;
        float r = mix(rOuter, 2.68, infall * clamp(0.18 + uSuctionSpeed * 0.45, 0.0, 0.85));

        float angle = aAngle + (uTime * aAngularSpeed + infall * (2.5 + uSuctionSpeed * 4.5)) * spinSign;
        float yFunnel = aHeight * max(uDiskThickness, 0.35) * (1.0 - infall * 0.55) + sin(angle * 2.0 + aPhase) * 0.18;

        vec3 localPos = vec3(cos(angle) * r, yFunnel, sin(angle) * r);
        vec4 worldPos = modelMatrix * vec4(localPos, 1.0);
        vec3 bhCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

        // Horizon shadow mask (perspective-projected silhouette)
        vec3 camToBh = bhCenterWorld - cameraPosition;
        vec3 camToPart = worldPos.xyz - cameraPosition;
        float camBhDist = length(camToBh);
        vec3 rayDir = camToBh / max(camBhDist, 0.001);
        float projAlong = dot(camToPart, rayDir);
        float perpDist = length(camToPart - rayDir * projAlong);
        float shadowMask = 1.0;
        if (projAlong > camBhDist - uHorizonRadius * 0.12) {
          float hRatio = clamp(uHorizonRadius / max(camBhDist, uHorizonRadius + 0.15), 0.0, 0.92);
          float silFactor = 1.0 / sqrt(max(1.0 - hRatio * hRatio, 0.15));
          float perspPerp = perpDist * (camBhDist / max(projAlong, 0.1));
          shadowMask = smoothstep(uHorizonRadius * silFactor * 0.94, uHorizonRadius * silFactor * 1.06, perspPerp);
        }

        float tintAmt = clamp(length(vec3(1.0) - uDustTint) * 1.45, 0.0, 1.0);
        float lum = dot(aColor, vec3(0.299, 0.587, 0.114));
        vec3 tinted = mix(aColor, uDustTint * (0.35 + lum * 1.42), tintAmt);
        float briGain = pow(max(uBrightness, 0.1), 0.48);
        vColor = (tinted * briGain) / (1.0 + tinted * briGain * 0.42);

        float infallEnv = smoothstep(0.0, 0.16, infall) * smoothstep(1.0, 0.72, infall);
        vAlpha = clamp(aAlpha * infallEnv * shadowMask * (0.72 + 0.28 * sin(uTime * 1.4 + aPhase)), 0.0, 0.62);

        vec4 mvPos = viewMatrix * worldPos;
        float dist = max(-mvPos.z, 0.5);
        gl_PointSize = clamp(aSize * mix(1.0, glowScale, 0.45) * uPixelRatio * (220.0 / dist), 1.4, 38.0);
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
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Dynamic Spacetime Curvature & Gravitational Wave Ripple Grid shader around Quasar BH2.
 * Intensifies and generates interference ripples toward BH1 when interactionMode is active.
 */
export function createQuasarSpacetimeWarpMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarpStrength: { value: 1.1 },
      uInteractionActive: { value: 0.0 },
      uOtherBhLocalPos: { value: new THREE.Vector3(30.0, 0.0, 0.0) },
      uGridColor: { value: new THREE.Color('#6366f1') },
      uWaveColor: { value: new THREE.Color('#38bdf8') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWarpStrength;
      uniform float uInteractionActive;

      varying vec2 vLocal;
      varying float vRadialDist;

      void main() {
        vLocal = position.xy;
        float r = length(position.xy);
        vRadialDist = r;

        // Funnel depression & subtle gravitational wave undulation
        float funnelDepth = -min(uWarpStrength, 3.0) * (4.2 / (1.0 + r * r * 0.06));
        float gwWave = sin(r * 1.4 - uTime * (2.6 + uInteractionActive * 2.8)) * (0.14 + uInteractionActive * 0.24) * uWarpStrength * smoothstep(28.0, 3.0, r);
        vec3 displaced = vec3(position.x, position.y, position.z + funnelDepth + gwWave);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWarpStrength;
      uniform float uInteractionActive;
      uniform vec3 uOtherBhLocalPos;
      uniform vec3 uGridColor;
      uniform vec3 uWaveColor;

      varying vec2 vLocal;
      varying float vRadialDist;

      void main() {
        float r = vRadialDist;
        if (r < 2.25 || r > 27.5) discard;

        float ang = atan(vLocal.y, vLocal.x);
        float warp = clamp(uWarpStrength, 0.0, 3.0);

        // Polar geodesic rings + radial warp lines
        float ringPattern = abs(fract(r * 0.42 - uTime * 0.16) - 0.5);
        float ringLine = smoothstep(0.06, 0.008, ringPattern);

        float spokePattern = abs(fract((ang / 6.2831853) * 18.0) - 0.5);
        float spokeLine = smoothstep(0.055, 0.008, spokePattern);

        // Gravitational wave ripples radiating outward + interference crest when BH1<->BH2 interacting
        float gwPulse = pow(max(0.5 + 0.5 * sin(r * 1.65 - uTime * (3.2 + uInteractionActive * 3.0)), 1e-4), 3.0);
        float gwBand = gwPulse * (0.18 + uInteractionActive * 0.65);

        float bridgeHighlight = 0.0;
        if (uInteractionActive > 0.05) {
          vec2 dirToOther = normalize(uOtherBhLocalPos.xz + vec2(0.0001));
          float align = smoothstep(0.25, 0.96, dot(normalize(vLocal + vec2(0.0001)), dirToOther));
          float crossWave = 0.5 + 0.5 * cos(r * 1.9 - uTime * 4.5);
          bridgeHighlight = align * crossWave * uInteractionActive * 0.48;
        }

        float env = smoothstep(2.25, 4.2, r) * pow(smoothstep(27.5, 8.0, r), 1.35);
        float gridMask = clamp(ringLine * 0.72 + spokeLine * 0.42 + gwBand + bridgeHighlight, 0.0, 1.0);
        float alpha = env * gridMask * clamp(0.14 + warp * 0.16 + uInteractionActive * 0.12, 0.0, 0.52);
        if (alpha < 0.006) discard;

        vec3 col = mix(uGridColor, uWaveColor, clamp(gwPulse * 0.75 + bridgeHighlight + smoothstep(14.0, 3.2, r) * 0.45, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Flat high-tech multi-tile hexagonal deflector shield shader for AI fleet ships.
 * Expects geometry attributes `aHexLocal` (vec2 in [-1, 1] per tile) and `aHexIndex` (float 0..5).
 */
export function createFleetHexShieldMaterial(colorHex = 0x38bdf8): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uHitFlash: { value: 0.0 },
      uChargeFrac: { value: 1.0 },
      uDeploy: { value: 1.0 },
      uTier: { value: 0.0 },
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aHexLocal;
      attribute float aHexIndex;

      varying vec2 vHexLocal;
      varying float vHexIndex;
      varying vec2 vPanelPos;

      void main() {
        vHexLocal = aHexLocal;
        vHexIndex = aHexIndex;
        vPanelPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uHitFlash;
      uniform float uChargeFrac;
      uniform float uDeploy;
      uniform float uTier;
      uniform float uOpacity;

      varying vec2 vHexLocal;
      varying float vHexIndex;
      varying vec2 vPanelPos;

      // Exact pointy-top hexagon signed distance in local unit hex space (circumradius ~1.0, apothem sqrt(3)/2 ~0.866)
      float sdHexPointy(vec2 p) {
        vec2 q = abs(p);
        return max(q.x * 1.1547005, q.x * 0.57735027 + q.y);
      }

      void main() {
        float hexR = sdHexPointy(vHexLocal);
        if (hexR > 1.0) discard;

        float tierBoost = 1.0 + clamp(uTier, 0.0, 4.0) * 0.16;
        float distFromEdge = 1.0 - hexR;

        // Crisp glowing outer frame & secondary inner tech circuit border per hex tile
        float outerRim = smoothstep(0.16, 0.015, distFromEdge);
        float innerBevel = smoothstep(0.055, 0.0, abs(hexR - 0.76)) * 0.65;
        float coreNode = smoothstep(0.28, 0.0, hexR) * 0.28;

        // Animated holographic scan wave & sequential tile pulse
        float wave = 0.5 + 0.5 * sin(vPanelPos.y * 9.5 - uTime * 5.2 + vHexIndex * 1.05);
        float tilePulse = 0.84 + 0.16 * sin(uTime * 3.8 + vHexIndex * 1.35);
        float sweepBar = exp(-pow(fract(vPanelPos.x * 0.75 - uTime * 0.85) - 0.5, 2.0) * 42.0) * 0.45;

        // Progressive tile stress feedback as shield blocks are depleted
        float tileThreshold = (vHexIndex + 0.35) / 6.0;
        float tileHealth = smoothstep(tileThreshold - 0.18, tileThreshold + 0.12, clamp(uChargeFrac, 0.0, 1.0));
        float tileStrength = mix(0.32, 1.0, tileHealth);

        // Impact flash ripple expanding across the flat shield
        float ripple = uHitFlash * (0.65 + 0.35 * sin(length(vPanelPos) * 18.0 - uTime * 28.0));

        float energyFill = (0.14 + wave * 0.10 + sweepBar * 0.25 + coreNode) * tileStrength;
        float edgeGlow = (outerRim * 0.96 + innerBevel * 0.68) * (0.72 + 0.28 * tileStrength) * tilePulse;

        vec3 hotWhite = vec3(0.95, 0.99, 1.0);
        vec3 baseCol = uColor * tierBoost;
        vec3 col = mix(baseCol, hotWhite, clamp(outerRim * 0.36 + ripple * 0.72 + innerBevel * 0.22, 0.0, 0.92));
        col *= 1.0 + ripple * 1.15;

        float deployFade = smoothstep(0.02, 0.32, uDeploy);
        float alpha = (energyFill + edgeGlow + ripple * 0.48) * uOpacity * deployFade;
        alpha = clamp(alpha, 0.0, 0.94);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * High-density flat honeycomb hexagonal deflector shield shader for the player warship.
 * Expects geometry attributes `aHexLocal` (vec2 in [-1, 1] per tile), `aHexIndex` (0..36), and `aHexRing` (0..3).
 * Visually evolves every 5 ship levels (`uTier` 0..7) and distinguishes orbital shield layers (`uLayer` 0..2).
 */
export function createPlayerHexShieldMaterial(
  colorHex = 0x38bdf8,
  accentHex = 0x818cf8,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uAccent: { value: new THREE.Color(accentHex) },
      uHitFlash: { value: 0.0 },
      uChargeFrac: { value: 1.0 },
      uDeploy: { value: 1.0 },
      uTier: { value: 0.0 },
      uLayer: { value: 0.0 },
      uOpacity: { value: 0.94 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aHexLocal;
      attribute float aHexIndex;
      attribute float aHexRing;

      varying vec2 vHexLocal;
      varying float vHexIndex;
      varying float vHexRing;
      varying vec2 vPanelPos;

      void main() {
        vHexLocal = aHexLocal;
        vHexIndex = aHexIndex;
        vHexRing = aHexRing;
        vPanelPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uHitFlash;
      uniform float uChargeFrac;
      uniform float uDeploy;
      uniform float uTier;
      uniform float uLayer;
      uniform float uOpacity;

      varying vec2 vHexLocal;
      varying float vHexIndex;
      varying float vHexRing;
      varying vec2 vPanelPos;

      float sdHexPointy(vec2 p) {
        vec2 q = abs(p);
        return max(q.x * 1.1547005, q.x * 0.57735027 + q.y);
      }

      void main() {
        float hexR = sdHexPointy(vHexLocal);
        if (hexR > 1.0) discard;

        // Tier 0 (Lv 1-4) shows 37 inner cells (rings 0..3); Tier 1+ (Lv 5+) unlocks full 61-cell micro-honeycomb!
        float ringUnlock = 3.0 + smoothstep(0.4, 1.0, uTier);
        if (vHexRing > ringUnlock + 0.15) discard;

        float distFromEdge = 1.0 - hexR;
        float tierNorm = clamp(uTier / 6.0, 0.0, 1.0);
        float tierBoost = 1.0 + uTier * 0.12;

        // Ultra-crisp primary hexagonal bezel + tier-evolved inner circuit traces & center energy nodes
        float outerRim = smoothstep(0.16, 0.014, distFromEdge);
        float innerBevel = smoothstep(0.052, 0.0, abs(hexR - 0.72)) * (0.48 + 0.32 * clamp(uTier, 0.0, 2.0) * 0.5);
        float microLattice = smoothstep(0.04, 0.0, abs(hexR - 0.44)) * smoothstep(0.8, 2.2, uTier) * 0.45;
        float coreNode = smoothstep(0.24, 0.0, hexR) * (0.2 + 0.25 * tierNorm);

        // High-tech harmonic scan waves & spiral phase shimmer across the 61 mini-hex cells
        float radialD = length(vPanelPos);
        float angleP = atan(vPanelPos.y, vPanelPos.x);
        float wave = 0.5 + 0.5 * sin(radialD * 18.0 - uTime * (4.4 + uTier * 0.45) + vHexRing * 0.75);
        float sweepArc = 0.5 + 0.5 * sin(angleP * (3.0 + floor(uTier * 0.5)) - uTime * (2.6 + uLayer * 0.7));
        float tilePulse = 0.84 + 0.16 * sin(uTime * 3.9 + vHexIndex * 0.73 + uLayer * 1.9);
        float sweepBar = exp(-pow(fract(vPanelPos.x * 1.35 - uTime * 0.72 + uLayer * 0.33) - 0.5, 2.0) * 48.0) * 0.42;

        // Progressive cell health feedback based on remaining layer charge
        float tileThreshold = (vHexIndex + 0.5) / 61.0;
        float tileHealth = smoothstep(tileThreshold - 0.16, tileThreshold + 0.10, clamp(uChargeFrac, 0.0, 1.0));
        float tileStrength = mix(0.28, 1.0, tileHealth);

        // Impact shock ripple radiating outward across all hex facets
        float ripple = uHitFlash * (0.62 + 0.38 * sin(radialD * 26.0 - uTime * 32.0));

        float energyFill = (0.11 + wave * 0.09 + sweepArc * 0.07 * tierNorm + sweepBar * 0.26 + coreNode) * tileStrength;
        float edgeGlow = (outerRim * 0.98 + innerBevel * 0.72 + microLattice) * (0.68 + 0.32 * tileStrength) * tilePulse;

        // Tier-evolved spectrum blending (Tier 0-1 cyan, 2-3 sapphire-violet, 4-5 gold-violet prism, 6+ cosmic iridescent)
        vec3 prismTint = 0.5 + 0.5 * cos(vec3(0.0, 2.094, 4.188) + uTime * 1.4 + vHexRing * 0.65 + uLayer * 1.3);
        vec3 baseCol = mix(uColor, uAccent, clamp(0.22 + sweepArc * 0.35 + uLayer * 0.18, 0.0, 0.82)) * tierBoost;
        baseCol = mix(baseCol, prismTint * 1.25, smoothstep(3.5, 6.0, uTier) * 0.42);
        vec3 hotWhite = vec3(0.96, 0.99, 1.0);
        vec3 col = mix(baseCol, hotWhite, clamp(outerRim * 0.34 + ripple * 0.76 + innerBevel * 0.24, 0.0, 0.94));
        col *= 1.0 + ripple * 1.25;

        // Slight radial edge feather on the outer ring border
        float ringFeather = 1.0 - smoothstep(2.6, 3.15, vHexRing) * 0.22;
        float deployFade = smoothstep(0.02, 0.30, uDeploy);
        float alpha = (energyFill + edgeGlow + ripple * 0.52) * uOpacity * deployFade * ringFeather;
        alpha = clamp(alpha, 0.0, 0.95);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}







