import * as THREE from 'three';

/**
 * Builds a smoothly tapered open exhaust sheath aligned along -Z
 * (z = 0 at nozzle exit -> uv.y = 0, z = -length at exhaust tip -> uv.y = 1)
 * with slight supersonic barrel curvature near the throat.
 */
export function createFighterPlumeGeometry(
  nozzleRadius: number,
  tipRadius: number,
  length: number,
  radialSegments = 24,
  heightSegments = 16,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    tipRadius,
    nozzleRadius,
    length,
    radialSegments,
    heightSegments,
    true,
  );
  // Subtle supersonic bell bulge right after nozzle exit, tapering cleanly toward tail
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = length * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + halfH) / Math.max(0.0001, length), 0, 1);
    const bulge = 1.0 + Math.sin(Math.min(1, t * 2.2) * Math.PI) * 0.14 * (1.0 - t * 0.55);
    const pinch = t > 0.72 ? 1.0 - (t - 0.72) * 0.65 : 1.0;
    const f = bulge * Math.max(0.2, pinch);
    pos.setX(i, x * f);
    pos.setZ(i, z * f);
  }
  pos.needsUpdate = true;
  // Rotate so old +Y (uv.y = 1, tip) points to -Z and old -Y (uv.y = 0, nozzle) sits at +Z
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, 0, -length * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Volumetric shader exhaust sheath with animated Mach shock diamonds,
 * swirling plasma turbulence, soft grazing falloff, and dynamic boost colors.
 */
export function createFighterExhaustOuterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.4 },
      uBoost: { value: 0.0 },
      uOpacity: { value: 0.92 },
      uStyle: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vAngle = atan(position.y, position.x);
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform float uBoost;
      uniform float uOpacity;
      uniform float uStyle;
      varying vec2 vUv;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      void main() {
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        // Smooth volumetric edge fade so cone silhouette is completely invisible
        float softEdge = pow(max(ndotv, 0.0), 1.42);
        // Soft start at nozzle throat + smooth feathering toward tail tip
        float env = smoothstep(0.0, 0.055, along) * pow(max(1.0 - along, 0.0), mix(1.48, 1.08, uBoost));

        float speed = mix(24.0, 44.0, uBoost) + uThrottle * 14.0;
        // High-speed Mach shock diamonds along centerline
        float dPhase = fract(along * mix(4.2, 5.6, uBoost) - uTime * (2.6 + uBoost * 2.2));
        float dDist = (dPhase - 0.38) / 0.16;
        float diamondBand = exp(-(dDist * dDist)) * (1.0 - along * 0.72);
        float shockWave = 0.62 + 0.38 * cos(along * 26.0 - uTime * speed);

        // Swirling ionized plasma streaks along exhaust wall
        float swirl1 = 0.5 + 0.5 * sin(vAngle * 5.0 + along * 14.0 - uTime * (speed * 0.72));
        float swirl2 = 0.5 + 0.5 * cos(vAngle * 3.0 - along * 19.0 - uTime * (speed * 0.94));
        float turb = 0.68 + 0.22 * swirl1 + 0.18 * swirl2;

        // Intense white-hot nozzle throat ignition glow
        float throat = exp(-along * 5.8) * (0.55 + 0.45 * ndotv);

        // Dynamic plasma palette: sapphire/cyan cruise -> blazing cyan-white/amber-violet boost
        vec3 cruiseOuter = vec3(0.04, 0.46, 0.98);
        vec3 cruiseMid = vec3(0.14, 0.86, 1.0);
        vec3 boostOuter = vec3(0.24, 0.32, 1.0);
        vec3 boostMid = vec3(0.28, 0.96, 1.0);
        vec3 boostWarm = vec3(1.0, 0.72, 0.26);
        vec3 hotWhite = vec3(0.96, 0.99, 1.0);

        vec3 baseOuter = mix(cruiseOuter, boostOuter, uBoost);
        vec3 baseMid = mix(cruiseMid, boostMid, uBoost);
        if (uStyle > 0.5 && uStyle < 1.5) {
          baseOuter = vec3(0.92, 0.06, 0.2);
          baseMid = vec3(1.0, 0.22, 0.36);
        } else if (uStyle >= 1.5 && uStyle < 2.5) {
          baseOuter = vec3(0.04, 0.62, 0.94);
          baseMid = vec3(0.24, 0.95, 1.0);
        } else if (uStyle >= 2.5 && uStyle < 3.5) {
          baseOuter = vec3(0.88, 0.3, 0.03);
          baseMid = vec3(1.0, 0.68, 0.14);
        } else if (uStyle >= 3.5 && uStyle < 4.5) {
          baseOuter = vec3(0.48, 0.14, 0.88);
          baseMid = vec3(0.76, 0.38, 1.0);
        } else if (uStyle >= 4.5) {
          baseOuter = vec3(0.04, 0.58, 0.38);
          baseMid = vec3(0.14, 0.96, 0.64);
        }

        vec3 col = mix(baseOuter, baseMid, clamp(shockWave * 0.55 + along * 0.2 + softEdge * 0.35, 0.0, 1.0));
        // Subtle supersonic orange-gold ignition rim right at nozzle throat when boosting (classic only)
        float warmBand = exp(-along * 9.5) * uBoost * (1.0 - ndotv * 0.45) * (1.0 - step(0.5, uStyle));
        col = mix(col, boostWarm, clamp(warmBand * 0.75, 0.0, 0.75));
        // Crisp Mach diamonds and core throat
        float whiteMix = clamp(diamondBand * 0.62 * softEdge + throat * 0.78, 0.0, 1.0);
        col = mix(col, hotWhite, whiteMix);

        float tailPow = mix(1.0, 1.55, step(0.5, uStyle));
        float alpha = (pow(max(env, 1e-4), tailPow) * softEdge * turb * (0.56 + shockWave * 0.28 + diamondBand * 0.58) + throat * 0.65);
        alpha *= (0.55 + uThrottle * 0.35 + uBoost * 0.32) * uOpacity;
        alpha = clamp(alpha, 0.0, 0.96);
        if (alpha < 0.008) discard;

        float brightness = mix(1.32, 1.78, uBoost) + diamondBand * 0.38;
        gl_FragColor = vec4(col * brightness, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Tight blazing inner plasma lance showing bright crisp Mach shock nodes inside the jet.
 */
export function createFighterExhaustCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.4 },
      uBoost: { value: 0.0 },
      uOpacity: { value: 0.98 },
      uStyle: { value: 0.0 },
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
      uniform float uThrottle;
      uniform float uBoost;
      uniform float uOpacity;
      uniform float uStyle;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      void main() {
        float along = clamp(vUv.y, 0.0, 1.0);
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        float coreFall = pow(max(ndotv, 0.0), 1.65);
        float env = smoothstep(0.0, 0.03, along) * pow(max(1.0 - along, 0.0), mix(1.32, 0.95, uBoost));

        float nodes = pow(max(0.5 + 0.5 * sin(along * 34.0 - uTime * (42.0 + uBoost * 24.0)), 0.0), 3.0);
        float throat = exp(-along * 4.2);

        vec3 midCol = mix(vec3(0.45, 0.92, 1.0), vec3(0.72, 0.98, 1.0), uBoost);
        if (uStyle > 0.5 && uStyle < 1.5) midCol = vec3(1.0, 0.34, 0.46);
        else if (uStyle >= 1.5 && uStyle < 2.5) midCol = vec3(0.42, 0.96, 1.0);
        else if (uStyle >= 2.5 && uStyle < 3.5) midCol = vec3(1.0, 0.82, 0.32);
        else if (uStyle >= 3.5 && uStyle < 4.5) midCol = vec3(0.86, 0.56, 1.0);
        else if (uStyle >= 4.5) midCol = vec3(0.32, 1.0, 0.72);
        vec3 col = mix(midCol, vec3(1.0, 0.99, 0.96), clamp(throat * 0.72 + nodes * 0.55 + coreFall * 0.4, 0.0, 1.0));

        float alpha = (env * coreFall * (0.68 + nodes * 0.62) + throat * 0.68) * (0.62 + uThrottle * 0.28 + uBoost * 0.26) * uOpacity;
        alpha = clamp(alpha, 0.0, 0.98);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * mix(1.65, 2.25, uBoost), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Helper to create a smooth glowing plasma throat disc placed right inside each nozzle exit.
 */
export function createFighterNozzleCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0.0 },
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
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 3.4);
        float ring = exp(-((r - 0.72) * (r - 0.72)) / 0.025) * 0.65;
        float pulse = 0.9 + 0.1 * sin(uTime * 38.0);
        vec3 base = mix(vec3(0.08, 0.78, 1.0), vec3(0.45, 0.95, 1.0), uBoost);
        vec3 col = mix(base, vec3(1.0, 0.99, 0.97), clamp(core * 1.15, 0.0, 1.0));
        float alpha = clamp((core + ring) * pulse, 0.0, 1.0);
        gl_FragColor = vec4(col * mix(1.5, 2.15, uBoost), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}
