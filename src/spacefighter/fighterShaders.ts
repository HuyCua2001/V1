import * as THREE from 'three';

/**
 * Station-style geodesic hexagonal sphere shield shader for the player's Space Fighter.
 * Smaller interlocking hex tiles with clear interior transparency so the fighter hull
 * stays sharp and easy to inspect, plus Fresnel rim, cell shimmer, and hit ripples.
 */
export function createEnergyShieldShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uHitFlash: { value: 0 },
      uHexScale: { value: 11.5 },
      uColorCore: { value: new THREE.Color(0x22d3ee) },
      uColorHit: { value: new THREE.Color(0xfbbf24) },
    },
    vertexShader: `
      varying vec3 vObjDir;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vObjDir = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uHitFlash;
      uniform float uHexScale;
      uniform vec3 uColorCore;
      uniform vec3 uColorHit;
      varying vec3 vObjDir;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
      }

      // Exact hexagonal tile grid returning vec3(edgeGlow, cellHash, distFromEdge)
      vec3 hexCell(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 cid = uv - gv;
        float hash = fract(sin(dot(cid, vec2(127.1, 311.7))) * 43758.5453123);
        float hd = hexDist(gv);
        float d = 0.5 - hd;
        float edge = 1.0 - smoothstep(0.012, 0.062, d);
        return vec3(edge, hash, d);
      }

      vec3 domTriHex(vec3 d, float s) {
        vec3 ad = abs(d);
        if (ad.x >= ad.y && ad.x >= ad.z) {
          return hexCell(d.yz * s + vec2(sign(d.x) * 3.1, 0.0));
        } else if (ad.y >= ad.x && ad.y >= ad.z) {
          return hexCell(d.xz * s + vec2(0.0, sign(d.y) * 5.7));
        }
        return hexCell(d.xy * s + vec2(sign(d.z) * 7.3, 2.9));
      }

      void main() {
        if (uOpacity <= 0.005) discard;
        vec3 dir = normalize(vObjDir);
        float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 0.0), 2.55);

        // Smaller interlocking hexagonal tiles over the full geodesic sphere
        vec3 hx = domTriHex(dir, uHexScale);
        float edge = hx.x;
        float cellHash = hx.y;

        // Subtle animated lattice shimmer per individual hex cell
        float cellPulse = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.8 + cellHash * 18.8495));
        float scan = smoothstep(0.75, 1.0, sin(dir.y * 5.0 - uTime * 2.6 + dir.z * 2.4));
        float ripple = uHitFlash * (0.5 + 0.5 * sin(dir.z * 16.0 - uTime * 22.0));

        // Subtle interior face tint keeps fighter hull clearly visible
        float faceFill = (0.045 + 0.055 * cellPulse + scan * 0.04) * (0.35 + fresnel * 0.9);
        float hexWire = edge * (0.28 + fresnel * 0.72 + cellPulse * 0.14);
        float rimGlow = fresnel * 0.72;
        float hitGlow = (edge * 0.55 + fresnel * 0.45 + 0.16) * (uHitFlash + ripple * 0.35);

        vec3 baseCol = mix(uColorCore, vec3(0.72, 0.96, 1.0), edge * 0.38 + fresnel * 0.25);
        vec3 col = mix(baseCol, uColorHit, clamp(uHitFlash * 0.85, 0.0, 1.0));
        float alpha = (faceFill + hexWire + rimGlow + hitGlow) * uOpacity;
        float gain = 0.85 + uHitFlash * 0.75 + fresnel * 0.3;
        gl_FragColor = vec4(col * gain, clamp(alpha, 0.0, 0.86));
      }
    `,
  });
}

/**
 * Volumetric star/blackhole light shaft cone material (Medium-High & Ultra).
 */
export function createVolumetricShaftMaterial(colorHex = 0x38bdf8): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.28 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;

      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewV))), 1.35);
        float axialFade = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.65);
        float rayBand = 0.72 + 0.28 * sin(vUv.x * 37.699 + uTime * 0.9);
        float alpha = edgeFade * axialFade * rayBand * uIntensity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.55));
      }
    `,
  });
}

/**
 * Custom radial velocity Motion Blur & Chromatic Boost post-processing shader pass (Ultra).
 */
export const BoostMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uBoostAmount: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBoostAmount;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uBoostAmount <= 0.002) {
        gl_FragColor = base;
        return;
      }
      vec2 dir = vUv - vec2(0.5, 0.5);
      float dist = length(dir);
      float edgeMask = smoothstep(0.18, 0.75, dist);
      float blurStep = uBoostAmount * 0.018 * edgeMask;

      vec3 accum = base.rgb * 0.36;
      accum += texture2D(tDiffuse, vUv - dir * blurStep * 0.45).rgb * 0.24;
      accum += texture2D(tDiffuse, vUv - dir * blurStep * 0.95).rgb * 0.18;
      accum += texture2D(tDiffuse, vUv - dir * blurStep * 1.45).rgb * 0.12;
      float rShift = texture2D(tDiffuse, vUv + dir * blurStep * 0.65).r;
      float bShift = texture2D(tDiffuse, vUv - dir * blurStep * 1.25).b;
      accum.r = mix(accum.r, rShift, 0.35 * edgeMask);
      accum.b = mix(accum.b, bShift, 0.42 * edgeMask);
      accum += base.rgb * 0.10;

      gl_FragColor = vec4(accum, base.a);
    }
  `,
};

/**
 * Crisp luminous inner blade core for ship upgrade rings (soft Star Wars lightsaber aesthetic).
 */
export function createLightsaberRingCoreMaterial(
  colorHex = 0x38bdf8,
  intensity = 1.12,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vAngle;
      void main() {
        vAngle = uv.x * 6.2831853;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vAngle;
      void main() {
        float ndv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
        float hum = 0.965 + 0.035 * sin(uTime * 10.5 + vAngle * 2.0);
        vec3 tintedEdge = mix(uColor, vec3(1.0), 0.18);
        vec3 coreCol = mix(tintedEdge, vec3(0.98, 0.995, 1.0), smoothstep(0.16, 0.78, ndv));
        float alpha = smoothstep(0.04, 0.42, ndv) * 0.96;
        gl_FragColor = vec4(coreCol * uIntensity * hum, alpha);
      }
    `,
  });
}

/**
 * Soft additive plasma aura sheath wrapping a lightsaber upgrade ring core.
 */
export function createLightsaberRingAuraMaterial(
  colorHex = 0x38bdf8,
  intensity = 0.46,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vAngle;
      void main() {
        vAngle = uv.x * 6.2831853;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vAngle;
      void main() {
        float ndv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
        float hum = 0.94 + 0.06 * sin(uTime * 8.0 - vAngle * 3.0);
        float innerSheath = pow(ndv, 2.2);
        float hotCenter = pow(ndv, 4.6);
        vec3 col = mix(uColor, mix(uColor, vec3(1.0), 0.48), hotCenter);
        float alpha = (innerSheath * 0.56 + hotCenter * 0.44) * uIntensity * hum;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

/**
 * Builds a centered (0, 0, 0) dual-layer lightsaber ring group (white-hot core + soft outer aura).
 */
export function buildLightsaberRingGroup(
  coreGeo: THREE.BufferGeometry,
  auraGeo: THREE.BufferGeometry,
  coreMat: THREE.Material,
  auraMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 2;
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.renderOrder = 3;
  group.add(coreMesh, auraMesh);
  return group;
}

/**
 * Applies smooth continuous 360-degree multi-axis gyroscopic rotation around the object's center (0, 0, 0).
 */
export function applyGyroRingRotation(
  ring: THREE.Object3D,
  elapsed: number,
  ringIndex: number,
  speedScale = 1.0,
  phaseOffset = 0,
): void {
  const t = elapsed * speedScale + phaseOffset;
  const idx = ringIndex % 4;
  if (idx === 0) {
    ring.rotation.set(t * 0.58 + 0.52, t * 0.84, t * 0.31);
  } else if (idx === 1) {
    ring.rotation.set(-t * 0.51 + 1.42, -t * 0.69 + 0.94, t * 0.38);
  } else if (idx === 2) {
    ring.rotation.set(t * 0.45 + 2.24, t * 0.61 + 1.88, -t * 0.34);
  } else {
    ring.rotation.set(-t * 0.39 + 0.98, t * 0.53 + 2.72, -t * 0.28);
  }
}
