import * as THREE from 'three';

/**
 * Hex-lattice Fresnel Energy Shield shader for the player's Space Fighter.
 */
export function createEnergyShieldShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uHitFlash: { value: 0 },
      uColorCore: { value: new THREE.Color(0x22d3ee) },
      uColorHit: { value: new THREE.Color(0xfbbf24) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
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
      uniform vec3 uColorCore;
      uniform vec3 uColorHit;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        if (uOpacity <= 0.005) discard;
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.4);
        float scan = 0.5 + 0.5 * sin(vLocalPos.z * 14.0 - uTime * 7.5 + sin(vLocalPos.x * 8.0) * 1.6);
        float gridX = abs(fract(vLocalPos.x * 5.2 + vLocalPos.y * 2.6) - 0.5);
        float gridZ = abs(fract(vLocalPos.z * 5.2 - vLocalPos.y * 2.6) - 0.5);
        float hexEdge = smoothstep(0.42, 0.49, max(gridX, gridZ));
        vec3 col = mix(uColorCore, uColorHit, clamp(uHitFlash, 0.0, 1.0));
        float alpha = (fresnel * 0.72 + hexEdge * 0.28 + scan * 0.14 + uHitFlash * 0.35) * uOpacity;
        gl_FragColor = vec4(col * (1.1 + uHitFlash * 0.8), clamp(alpha, 0.0, 0.92));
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
