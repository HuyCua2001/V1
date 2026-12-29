import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }
`;

export function createStationCoreMaterial(accentHex: string): THREE.ShaderMaterial {
  const c = new THREE.Color(accentHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorAccent: { value: c.clone() },
      uColorHot: { value: new THREE.Color(0xf8fafc) },
      uPower: { value: 1.0 },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vObjPos = normalize(position);
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorAccent;
      uniform vec3 uColorHot;
      uniform float uPower;
      uniform vec4 uClipPlane;
      uniform float uClipActive;
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}
      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        vec3 p = vObjPos * 3.1;
        float n1 = noise3(p + vec3(uTime * 0.55, -uTime * 0.35, uTime * 0.42));
        float n2 = noise3(p * 2.1 - vec3(uTime * 0.85, uTime * 0.6, -uTime * 0.4) + n1 * 1.1);
        float plasma = n1 * 0.55 + n2 * 0.45;
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.1);
        float pulse = 0.9 + 0.1 * sin(uTime * 4.2 + plasma * 6.0);

        float heat = clamp(plasma * 0.85 + ndotv * 0.38 - rim * 0.25, 0.0, 1.0);
        vec3 deep = uColorAccent * 0.42;
        vec3 col = mix(deep, uColorAccent * 1.25, smoothstep(0.18, 0.62, heat));
        col = mix(col, uColorHot, smoothstep(0.62, 0.94, heat));
        col += uColorAccent * rim * 0.95;
        col *= (0.45 + 0.65 * clamp(uPower, 0.15, 1.3)) * pulse;
        col = col / (1.0 + col * 0.28);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

export function createStationShieldDomeMaterial(
  accentHex: string,
  isOuterLayer = false,
): THREE.ShaderMaterial {
  const c = new THREE.Color(accentHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: c.clone() },
      uOpacity: { value: isOuterLayer ? 0.16 : 0.24 },
      uCharge: { value: 1.0 },
      uHexScale: { value: isOuterLayer ? 14.0 : 10.5 },
      uHitDir0: { value: new THREE.Vector3(0, 1, 0) },
      uHitAge0: { value: 9.0 },
      uHitDir1: { value: new THREE.Vector3(1, 0, 0) },
      uHitAge1: { value: 9.0 },
      uHitDir2: { value: new THREE.Vector3(0, 0, 1) },
      uHitAge2: { value: 9.0 },
      uAlert: { value: 0.0 },
      uErosionTex: { value: null as THREE.DataTexture | null },
      uHasErosion: { value: 0.0 },
      uStyle: { value: 0.0 },
      uGlowScale: { value: 1.0 },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObjDir;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vObjDir = normalize(position);
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uCharge;
      uniform float uHexScale;
      uniform vec3 uHitDir0;
      uniform float uHitAge0;
      uniform vec3 uHitDir1;
      uniform float uHitAge1;
      uniform vec3 uHitDir2;
      uniform float uHitAge2;
      uniform float uAlert;
      uniform sampler2D uErosionTex;
      uniform float uHasErosion;
      uniform float uStyle;
      uniform float uGlowScale;
      uniform vec4 uClipPlane;
      uniform float uClipActive;

      varying vec3 vObjDir;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
      }

      // Exact hexagonal grid returning vec3(edgeGlow, cellHash, distFromCenter) and exact cell center uv
      vec3 hexCell(vec2 uv, out vec2 cid) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        cid = uv - gv;
        float hash = fract(sin(dot(cid, vec2(127.1, 311.7))) * 43758.5453123);
        float hd = hexDist(gv);
        float d = 0.5 - hd;
        float edge = 1.0 - smoothstep(0.015, 0.068, d);
        return vec3(edge, hash, d);
      }

      vec3 domTriHex(vec3 d, float s, out vec3 cellCenterDir) {
        vec3 ad = abs(d);
        vec2 cid;
        vec3 info;
        if (ad.x >= ad.y && ad.x >= ad.z) {
          vec2 off = vec2(sign(d.x) * 3.1, 0.0);
          info = hexCell(d.yz * s + off, cid);
          vec2 yz = (cid - off) / s;
          cellCenterDir = normalize(vec3(d.x, yz.x, yz.y));
        } else if (ad.y >= ad.x && ad.y >= ad.z) {
          vec2 off = vec2(0.0, sign(d.y) * 5.7);
          info = hexCell(d.xz * s + off, cid);
          vec2 xz = (cid - off) / s;
          cellCenterDir = normalize(vec3(xz.x, d.y, xz.y));
        } else {
          vec2 off = vec2(sign(d.z) * 7.3, 2.9);
          info = hexCell(d.xy * s + off, cid);
          vec2 xy = (cid - off) / s;
          cellCenterDir = normalize(vec3(xy.x, xy.y, d.z));
        }
        return info;
      }

      float impactRipple(vec3 dir, vec3 hitDir, float age) {
        if (age > 1.4) return 0.0;
        float ang = acos(clamp(dot(dir, hitDir), -1.0, 1.0));
        float front = age * 1.65;
        float rd = (ang - front) / 0.14;
        float ring = exp(-(rd * rd));
        float spot = exp(-ang * ang * 18.0) * max(0.0, 1.0 - age * 2.2);
        return (ring * 0.85 + spot * 1.2) * (1.0 - age / 1.4);
      }

      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        vec3 dir = normalize(vObjDir);
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 0.0), 2.35);

        vec3 cellCenterDir;
        vec3 cellInfo = domTriHex(dir, uHexScale, cellCenterDir);
        float hex = cellInfo.x;
        float cellHash = cellInfo.y;
        float cellInner = cellInfo.z;

        // Alternate outer shield shell patterns (uStyle 1..5): finely subdivided cells with
        // subtle luminous border lines matching the default honeycomb dome opacity so the station
        // inside stays clearly visible. uStyle 0 keeps the original hexagonal dome untouched.
        if (uStyle > 0.5) {
          float azP = atan(dir.z, dir.x);
          float elP = asin(clamp(dir.y, -1.0, 1.0));
          float scaleF = max(0.65, uHexScale / 10.5);
          float patLine = 0.0;
          float patNode = 0.0;
          if (uStyle < 1.5) {
            // 1: Lưới Kim cương — fine small diamond cells matching default hex density
            vec2 dp = vec2(azP * 11.0 * scaleF, elP * 18.0 * scaleF);
            float f1 = abs(fract(dp.x + dp.y * 0.5) - 0.5);
            float f2 = abs(fract(dp.x - dp.y * 0.5) - 0.5);
            float lineA = 1.0 - smoothstep(0.015, 0.068, 0.5 - f1);
            float lineB = 1.0 - smoothstep(0.015, 0.068, 0.5 - f2);
            float lineEq = 1.0 - smoothstep(0.012, 0.055, abs(fract(dp.y * 0.5) - 0.5));
            patLine = max(max(lineA, lineB), lineEq * 0.35);
            patNode = lineA * lineB * 0.55;
          } else if (uStyle < 2.5) {
            // 2: Vỏ Tam giác — dense small geodesic triangular cells
            vec2 tp = vec2(azP * 10.5 * scaleF, elP * 17.5 * scaleF);
            float d1 = abs(fract(tp.y) - 0.5);
            float d2 = abs(fract(tp.x + tp.y * 0.57735) - 0.5);
            float d3 = abs(fract(tp.x - tp.y * 0.57735) - 0.5);
            float t1 = 1.0 - smoothstep(0.014, 0.062, 0.5 - d1);
            float t2 = 1.0 - smoothstep(0.014, 0.062, 0.5 - d2);
            float t3 = 1.0 - smoothstep(0.014, 0.062, 0.5 - d3);
            patLine = max(t1, max(t2, t3));
            patNode = (t1 * t2 + t2 * t3 + t3 * t1) * 0.38;
          } else if (uStyle < 3.5) {
            // 3: Sóng Gợn Plasma — fine subdivided luminous harmonic wave mesh
            float w1 = abs(sin(elP * 22.0 * scaleF - uTime * 2.8 + sin(azP * 9.0 * scaleF + uTime * 1.2) * 0.72));
            float w2 = abs(sin(azP * 18.0 * scaleF + uTime * 2.0 - elP * 12.0 * scaleF));
            float l1 = 1.0 - smoothstep(0.025, 0.115, w1);
            float l2 = 1.0 - smoothstep(0.022, 0.095, w2);
            patLine = max(l1, l2 * 0.85);
            patNode = l1 * l2 * 0.58;
          } else if (uStyle < 4.5) {
            // 4: Vòng Chắn Xích đạo — tightly spaced fine orbital defense rings & meridian ribs
            float eqD = abs(sin(elP * 18.0 * scaleF));
            float ribD = abs(sin(azP * 16.0 * scaleF + uTime * 0.45));
            float eq = 1.0 - smoothstep(0.018, 0.078, eqD);
            float rib = 1.0 - smoothstep(0.016, 0.07, ribD);
            float eqCenter = 1.0 - smoothstep(0.008, 0.032, abs(elP));
            float eqDash = step(0.18, fract((azP + uTime * 0.6) * 5.092958));
            patLine = max(max(eq, rib * 0.9), eqCenter * (0.65 + 0.35 * eqDash));
            patNode = (eq * rib + eqCenter * rib) * 0.45;
          } else {
            // 5: Ma trận Kép — fine dual counter-drifting micro-grid matching default cell scale
            vec2 g1 = abs(fract(vec2(azP * 11.0 * scaleF + uTime * 0.12, elP * 17.5 * scaleF)) - 0.5);
            vec2 g2 = abs(fract(vec2(azP * 6.5 * scaleF - uTime * 0.16, elP * 10.5 * scaleF + uTime * 0.05)) - 0.5);
            float m1 = 1.0 - smoothstep(0.014, 0.06, 0.5 - max(g1.x, g1.y));
            float m2 = 1.0 - smoothstep(0.016, 0.068, 0.5 - max(g2.x, g2.y));
            patLine = max(m1 * 0.92, m2 * 0.72);
            patNode = m1 * m2 * 0.55;
          }

          float ripCustom = impactRipple(dir, uHitDir0, uHitAge0)
                          + impactRipple(dir, uHitDir1, uHitAge1)
                          + impactRipple(dir, uHitDir2, uHitAge2);
          ripCustom = clamp(ripCustom, 0.0, 1.5);

          float cellHealthC = 1.0;
          float cellFlashC = 0.0;
          if (uHasErosion > 0.5) {
            float azC = atan(cellCenterDir.z, cellCenterDir.x) * 0.15915494 + 0.5;
            float elC = asin(clamp(cellCenterDir.y, -1.0, 1.0)) * 0.31830989 + 0.5;
            vec4 erC = texture2D(uErosionTex, vec2(fract(azC), clamp(elC, 0.01, 0.99)));
            cellHealthC = erC.r;
            cellFlashC = erC.g;
          }
          float localErosionC = uHasErosion > 0.5 ? (1.0 - cellHealthC) : 0.0;
          float localThreshC = mix(0.26, 0.76, cellHash);
          if (localErosionC > localThreshC && cellFlashC < 0.14) discard;
          if (uHasErosion > 0.5 && cellHealthC < 0.08) discard;

          float stressBandC = step(0.06, localErosionC) * smoothstep(localThreshC - 0.24, localThreshC, localErosionC);
          float scanC = 0.5 + 0.5 * sin(dir.y * 12.0 - uTime * 2.2);
          float sweepC = pow(max(scanC, 0.0), 8.0) * 0.25;

          // Match default shield border glow & transparency so station remains clearly visible
          float edgeMask = clamp(patLine + patNode * 0.28, 0.0, 1.05);
          float chargeFade = smoothstep(0.0, 0.03, uCharge);
          vec3 tintC = mix(uColor, vec3(0.95, 0.28, 0.24), clamp(uAlert * 0.72, 0.0, 0.72));
          vec3 erodeTintC = vec3(1.0, 0.56, 0.14);
          vec3 lineCol = tintC * (0.58 + edgeMask * 1.02 + sweepC * 0.55);
          lineCol = mix(lineCol, erodeTintC, clamp(stressBandC * 0.72 + cellFlashC * 0.85, 0.0, 1.0));
          lineCol = mix(lineCol, vec3(0.98, 0.99, 1.0), clamp(ripCustom * 0.78 + fresnel * 0.26 + patNode * 0.2 + cellFlashC * 0.45, 0.0, 1.0));

          float lineAlpha = (fresnel * 0.52 + edgeMask * (0.34 + fresnel * 0.78) + sweepC * edgeMask * 0.45) * uOpacity;
          lineAlpha += ripCustom * (0.48 + edgeMask * 0.42);
          lineAlpha += (stressBandC * edgeMask * 0.65 + cellFlashC * (0.48 + edgeMask * 0.35));
          lineAlpha *= chargeFade * clamp(uGlowScale, 0.12, 2.5);
          lineAlpha = clamp(lineAlpha, 0.0, 0.92);
          if (lineAlpha < 0.008) discard;
          gl_FragColor = vec4(lineCol * (1.12 * clamp(uGlowScale, 0.25, 2.2)), lineAlpha);
          return;
        }

        float scan = 0.5 + 0.5 * sin(dir.y * 12.0 - uTime * 2.2);
        float sweep = pow(max(scan, 0.0), 8.0) * 0.25;

        float rip = impactRipple(dir, uHitDir0, uHitAge0)
                  + impactRipple(dir, uHitDir1, uHitAge1)
                  + impactRipple(dir, uHitDir2, uHitAge2);
        rip = clamp(rip, 0.0, 1.5);

        // Sample erosion using the quantized hex cell center so every pixel of a hexagon pops out cleanly together
        float cellHealth = 1.0;
        float cellFlash = 0.0;
        if (uHasErosion > 0.5) {
          float az = atan(cellCenterDir.z, cellCenterDir.x) * 0.15915494 + 0.5;
          float el = asin(clamp(cellCenterDir.y, -1.0, 1.0)) * 0.31830989 + 0.5;
          vec2 eUv = vec2(fract(az), clamp(el, 0.01, 0.99));
          vec4 er = texture2D(uErosionTex, eUv);
          cellHealth = er.r;
          cellFlash = er.g;
        }

        // Pure localized hexagonal cratering: ONLY struck zones lose whole hexagons!
        // Untouched sides stay completely solid instead of turning jagged globally.
        float localErosion = uHasErosion > 0.5 ? (1.0 - cellHealth) : 0.0;
        float localThresh = mix(0.26, 0.76, cellHash);
        if (localErosion > localThresh && cellFlash < 0.14) discard;
        if (uHasErosion > 0.5 && cellHealth < 0.08) discard;

        // Stress glow strictly on intact hexagons bordering the hole
        float stressBand = step(0.06, localErosion) * smoothstep(localThresh - 0.24, localThresh, localErosion);
        float hexRimBoost = smoothstep(0.14, 0.0, cellInner);

        vec3 baseTint = mix(uColor, vec3(0.95, 0.28, 0.24), clamp(uAlert * 0.72, 0.0, 0.72));
        vec3 erodeTint = vec3(1.0, 0.56, 0.14);
        vec3 col = baseTint * (0.58 + hex * 1.05 + sweep * 0.55);
        col = mix(col, erodeTint, clamp(stressBand * (0.68 + hexRimBoost * 0.32) + cellFlash * 0.85, 0.0, 1.0));
        col = mix(col, vec3(0.98, 0.99, 1.0), clamp(rip * 0.78 + fresnel * 0.28 + cellFlash * 0.45, 0.0, 1.0));

        float alpha = (fresnel * 0.55 + hex * (0.36 + fresnel * 0.82) + sweep * hex * 0.45) * uOpacity;
        alpha += rip * (0.48 + hex * 0.42);
        alpha += (stressBand * hex * 0.65 + cellFlash * (0.48 + hex * 0.35));
        alpha *= smoothstep(0.0, 0.03, uCharge) * clamp(uGlowScale, 0.12, 2.5);
        alpha = clamp(alpha, 0.0, 0.92);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * (1.12 * clamp(uGlowScale, 0.25, 2.2)), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createShieldDronePanelMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uTierBoost: { value: 1.0 },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uTierBoost;
      uniform vec4 uClipPlane;
      uniform float uClipActive;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r = max(abs(c.x), abs(c.y) * 0.866 + abs(c.x) * 0.5);
        if (r > 1.0) discard;
        float border = smoothstep(0.76, 0.98, r);
        float inner = 1.0 - smoothstep(0.0, 0.96, r);
        float pulse = 0.86 + 0.14 * sin(uTime * 5.2 + r * 6.0);
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        float fres = pow(max(1.0 - ndotv, 0.0), 1.8);
        vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), border * 0.65 + fres * 0.25);
        float alpha = clamp((inner * 0.26 + border * 0.72 + fres * 0.24) * pulse * uTierBoost, 0.0, 0.88);
        gl_FragColor = vec4(col * 1.1, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createShieldDroneCustomBarrierMaterial(
  accentHex: string,
  barrierStyle: 1 | 2 | 3 | 4 | 5,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uTierBoost: { value: 1.0 },
      uBarrierStyle: { value: barrierStyle },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uTierBoost;
      uniform float uBarrierStyle;
      uniform vec4 uClipPlane;
      uniform float uClipActive;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      float triDist(vec2 p) {
        p.y += 0.22;
        const float k = 1.7320508;
        p.x = abs(p.x) - 0.86;
        p.y = p.y + 0.86 / k;
        if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
        p.x -= clamp(p.x, -1.72, 0.0);
        return -length(p) * sign(p.y);
      }

      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
        float fres = pow(max(1.0 - ndotv, 0.0), 2.1);
        float pulse = 0.88 + 0.12 * sin(uTime * 5.0 + length(c) * 4.5);

        float inside = 0.0;
        float crispLine = 0.0;
        vec3 accent = uColor;

        if (uBarrierStyle < 1.5) {
          // 1: Lăng kính Kim cương — sharp tilted rhombus barrier + cross facets
          float r = abs(c.x) * 0.96 + abs(c.y) * 0.82;
          if (r > 1.0) discard;
          float outer = 1.0 - smoothstep(0.015, 0.055, abs(r - 0.94));
          float inner = 1.0 - smoothstep(0.012, 0.042, abs(r - 0.56));
          float cross1 = 1.0 - smoothstep(0.01, 0.036, abs(c.x * 0.88 - c.y * 0.72));
          float cross2 = 1.0 - smoothstep(0.01, 0.036, abs(c.x * 0.88 + c.y * 0.72));
          float bScanD = (fract(r * 3.0 - uTime * 0.55)) / 0.08;
          float scan = exp(-(bScanD * bScanD)) * 0.4;
          inside = (1.0 - smoothstep(0.0, 0.96, r)) * 0.24 + scan * 0.3;
          crispLine = max(max(outer, inner * 0.85), max(cross1, cross2) * 0.65);
          accent = mix(uColor, vec3(0.55, 0.95, 1.0), 0.35);
        } else if (uBarrierStyle < 2.5) {
          // 2: Cánh Bướm Plasma — dual swept butterfly energy wings
          vec2 p = vec2(abs(c.x), c.y);
          float wingCurve = 0.78 - 0.32 * sin(p.x * 2.4 - 0.35);
          float upper = p.y - (wingCurve * 0.72 + (p.x - 0.25) * 0.42);
          float lower = -p.y - (0.58 - p.x * 0.22);
          float side = p.x - 0.98;
          float pinch = 0.0;
          if (p.x < 0.24) pinch = abs(p.y) - (0.28 + p.x * 1.45);
          float edgeDist = max(max(upper, lower), side);
          if (p.x < 0.24) edgeDist = max(edgeDist, pinch);
          if (edgeDist > 0.0) discard;
          float rim = 1.0 - smoothstep(0.012, 0.055, abs(edgeDist));
          float vein1 = 1.0 - smoothstep(0.01, 0.038, abs(p.y - p.x * 0.42 + 0.08));
          float vein2 = 1.0 - smoothstep(0.01, 0.038, abs(p.y + p.x * 0.24));
          float spine = 1.0 - smoothstep(0.01, 0.042, p.x);
          float wave = 0.5 + 0.5 * sin(p.x * 14.0 - uTime * 5.2 + p.y * 4.0);
          inside = (0.18 + 0.14 * wave) * (1.0 - smoothstep(-0.38, 0.0, edgeDist));
          crispLine = max(max(rim, spine * 0.75), max(vein1, vein2) * 0.65);
          accent = mix(uColor, vec3(0.75, 0.48, 1.0), 0.38);
        } else if (uBarrierStyle < 3.5) {
          // 3: Khiên Lục giác Phẳng — reinforced double-rimmed tactical hex bulwark
          float r = max(abs(c.x) * 0.92, abs(c.y) * 0.866 + abs(c.x) * 0.46);
          if (r > 0.98) discard;
          float outer = 1.0 - smoothstep(0.012, 0.05, abs(r - 0.93));
          float mid = 1.0 - smoothstep(0.01, 0.04, abs(r - 0.72));
          float core = 1.0 - smoothstep(0.01, 0.04, abs(r - 0.32));
          float ang = atan(c.y, c.x);
          float spoke = 1.0 - smoothstep(0.025, 0.075, abs(sin(ang * 3.0)));
          float spokesMasked = spoke * step(0.32, r) * step(r, 0.93) * 0.72;
          inside = (1.0 - smoothstep(0.0, 0.96, r)) * 0.22;
          crispLine = max(max(outer, mid * 0.82), max(core * 0.85, spokesMasked));
          accent = mix(uColor, vec3(0.35, 0.92, 0.78), 0.22);
        } else if (uBarrierStyle < 4.5) {
          // 4: Vòng Quay Gyro — circular rotating gyroscopic aperture shield
          float rad = length(c);
          if (rad > 0.98) discard;
          float ang = atan(c.y, c.x);
          float ringOuter = 1.0 - smoothstep(0.012, 0.045, abs(rad - 0.92));
          float arc1Mask = step(0.15, abs(sin(ang * 2.0 + uTime * 1.9)));
          float arc2Mask = step(0.22, abs(sin(ang * 3.0 - uTime * 1.5)));
          float ringMid = (1.0 - smoothstep(0.01, 0.038, abs(rad - 0.68))) * arc1Mask;
          float ringIn = (1.0 - smoothstep(0.01, 0.038, abs(rad - 0.42))) * arc2Mask;
          float crossH = (1.0 - smoothstep(0.008, 0.028, abs(c.y))) * step(0.42, rad) * step(rad, 0.92);
          float crossV = (1.0 - smoothstep(0.008, 0.028, abs(c.x))) * step(0.42, rad) * step(rad, 0.92);
          inside = (1.0 - smoothstep(0.0, 0.96, rad)) * 0.20;
          crispLine = max(max(ringOuter, max(ringMid, ringIn) * 0.9), max(crossH, crossV) * 0.68);
          accent = mix(uColor, vec3(0.98, 0.82, 0.38), 0.26);
        } else {
          // 5: Tam giác Mũi nhọn — sharp delta spearhead barrier with glowing chevrons
          float td = triDist(c * 1.02);
          if (td > 0.02) discard;
          float outer = 1.0 - smoothstep(0.014, 0.052, abs(td));
          float inner = 1.0 - smoothstep(0.012, 0.044, abs(td + 0.24));
          float chev1 = (1.0 - smoothstep(0.01, 0.036, abs(c.y - (0.35 - abs(c.x) * 0.95)))) * step(abs(c.x), 0.56);
          float chev2 = (1.0 - smoothstep(0.01, 0.036, abs(c.y - (-0.08 - abs(c.x) * 0.95)))) * step(abs(c.x), 0.68);
          inside = (1.0 - smoothstep(-0.6, 0.02, td)) * 0.22;
          crispLine = max(max(outer, inner * 0.82), max(chev1, chev2) * 0.72);
          accent = mix(uColor, vec3(0.98, 0.45, 0.62), 0.25);
        }

        vec3 col = mix(accent * 1.15, vec3(0.97, 0.995, 1.0), clamp(crispLine * 0.58 + fres * 0.22, 0.0, 1.0));
        float alpha = clamp((inside + crispLine * 0.88 + fres * 0.18) * pulse * uTierBoost, 0.0, 0.94);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.24, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createShieldDroneBlockFlashMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uImpact: { value: 0.0 },
      uProgress: { value: 0.0 },
      uBarrierStyle: { value: 0.0 },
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
      uniform float uImpact;
      uniform float uProgress;
      uniform float uBarrierStyle;
      varying vec2 vUv;

      vec2 droneFlashHex(vec2 p) {
        const vec2 s = vec2(1.0, 1.7320508);
        vec4 hC = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
        vec2 h1 = p - hC.xy * s;
        vec2 h2 = p - (hC.zw + 0.5) * s;
        vec2 gv = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
        vec2 a = abs(gv);
        float edge = 0.5 - max(a.x, dot(a, vec2(0.5, 0.8660254)));
        vec2 id = dot(h1, h1) < dot(h2, h2) ? hC.xy : hC.zw;
        return vec2(edge, fract(sin(dot(id, vec2(91.7, 241.3))) * 43758.5453));
      }

      float droneFlashShapeR(vec2 c) {
        if (uBarrierStyle < 0.5) {
          return max(abs(c.x), abs(c.y) * 0.8660254 + abs(c.x) * 0.5);
        } else if (uBarrierStyle < 1.5) {
          return abs(c.x) * 0.96 + abs(c.y) * 0.82;
        } else if (uBarrierStyle < 2.5) {
          vec2 p = vec2(abs(c.x), c.y);
          return max(p.x, abs(p.y) * 1.15 - p.x * 0.28);
        } else if (uBarrierStyle < 3.5) {
          return max(abs(c.x) * 0.92, abs(c.y) * 0.866 + abs(c.x) * 0.46);
        } else if (uBarrierStyle < 4.5) {
          return length(c);
        } else {
          vec2 p = c;
          p.y += 0.16;
          return max(abs(p.x) * 1.05 + p.y * 0.58, -p.y * 1.25);
        }
      }

      void main() {
        if (uImpact <= 0.004) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r = droneFlashShapeR(c);
        if (r > 1.0) discard;

        vec2 hx = droneFlashHex(c * 3.2);
        float edgeDist = hx.x;
        float cellRand = hx.y;
        float hexWire = 1.0 - smoothstep(0.014, 0.1, edgeDist);
        float outerHexRim = smoothstep(0.78, 0.99, r);

        // Expanding concentric hexagonal shockwave ripple across the barrier cells (safe squaring)
        float waveR = mix(0.06, 1.02, uProgress);
        float rd = (r - waveR) * 5.2;
        float ripple = exp(-(rd * rd));
        float cellFlare = (0.32 + 0.68 * ripple) * (0.65 + 0.35 * sin(uTime * 20.0 + cellRand * 12.0));
        float coreBurst = exp(-r * 2.5) * (1.0 - uProgress);

        vec3 bright = mix(uColor, vec3(0.95, 0.99, 1.0), clamp(hexWire * 0.72 + ripple * 0.75 + coreBurst * 0.85, 0.0, 1.0));
        float alpha = (hexWire * 0.92 + outerHexRim * 0.88 + ripple * 0.68 + cellFlare * 0.22 + coreBurst * 0.52) * uImpact;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(bright * (1.45 + ripple * 0.92), clamp(alpha, 0.0, 0.98));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createRadarSweepMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uOpacity: { value: 0.22 },
      uSpeed: { value: 0.75 },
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
      uniform float uSpeed;
      varying vec2 vLocal;
      void main() {
        float r = length(vLocal);
        if (r > 1.0 || r < 0.08) discard;
        float ang = atan(vLocal.y, vLocal.x);
        float sweepAng = mod(-uTime * uSpeed, 6.2831853) - 3.14159265;
        float diff = mod(ang - sweepAng + 6.2831853, 6.2831853);
        float wedge = exp(-diff * 4.8) * step(diff, 1.35);
        float edge = exp(-pow(diff / 0.025, 2.0)) * 0.9;
        float rings = exp(-pow(fract(r * 4.0) / 0.045, 2.0)) * 0.35
                    + exp(-pow((1.0 - r) / 0.015, 2.0)) * 0.65;
        float alpha = clamp((wedge * 0.55 + edge + rings) * (1.0 - r * 0.18) * uOpacity, 0.0, 0.42);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), edge * 0.45), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createStationThrusterMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorMid: { value: new THREE.Color(accentHex) },
      uIntensity: { value: 0.68 },
      uBrightness: { value: 1.35 },
      uBurnStyle: { value: 0.0 },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        // 0 at nozzle exit (z = 0), 1 at tail tip (z = -1)
        vAlong = clamp(-position.z, 0.0, 1.0);
        vAngle = atan(position.y, position.x);
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorMid;
      uniform float uIntensity;
      uniform float uBrightness;
      uniform float uBurnStyle;
      uniform vec4 uClipPlane;
      uniform float uClipActive;
      varying float vAlong;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);

        // uBurnStyle 0 keeps the exact original thruster burn shader untouched
        if (uBurnStyle > 0.5) {
          float env = smoothstep(0.0, 0.04, vAlong) * pow(max(1.0 - vAlong, 0.0), 1.28);
          float core = exp(-vAlong * 4.4) * ndotv;
          vec3 col = uColorMid;
          float alpha = 0.0;

          if (uBurnStyle < 1.5) {
            // 1: Vòng Xung Mach — crisp repeating cyan-white shock diamonds
            float wave = sin(vAlong * 36.0 - uTime * 38.0);
            float diamonds = pow(max(wave, 0.0), 4.0);
            float bd = (fract(vAlong * 5.0 - uTime * 3.2) - 0.35) / 0.11;
            float sharpBand = exp(-(bd * bd));
            col = mix(vec3(0.05, 0.85, 1.0), vec3(0.96, 1.0, 1.0), clamp(sharpBand * 0.9 + core * 0.9, 0.0, 1.0));
            alpha = (env * ndotv * (0.45 + diamonds * 0.85 + sharpBand * 0.7) + core * 0.65) * uIntensity;
          } else if (uBurnStyle < 2.5) {
            // 2: Lửa Siêu nhiệt — roaring amber-orange-white fusion afterburner
            float turb = 0.65 + 0.35 * sin(vAlong * 28.0 - uTime * 48.0 + sin(vAngle * 5.0 + uTime * 18.0) * 1.4);
            float flicker = 0.78 + 0.22 * cos(vAngle * 7.0 - uTime * 34.0 + vAlong * 16.0);
            float heat = clamp((1.0 - vAlong) * 0.95 * ndotv + core * 0.9, 0.0, 1.0);
            col = mix(vec3(0.95, 0.18, 0.04), vec3(1.0, 0.72, 0.15), smoothstep(0.18, 0.62, heat));
            col = mix(col, vec3(1.0, 0.98, 0.86), smoothstep(0.62, 0.95, heat));
            alpha = (env * (0.45 + 0.55 * ndotv) * turb * flicker + core * 0.7) * uIntensity * 1.12;
          } else if (uBurnStyle < 3.5) {
            // 3: Hồ quang Tím — electric violet plasma jet with helical lightning arcs
            float helix1 = abs(sin(vAngle * 2.0 + vAlong * 14.0 - uTime * 22.0));
            float helix2 = abs(sin(vAngle * 3.0 - vAlong * 18.0 - uTime * 28.0));
            float arc1 = 1.0 - smoothstep(0.05, 0.24, helix1);
            float arc2 = 1.0 - smoothstep(0.04, 0.2, helix2);
            float arcs = max(arc1, arc2 * 0.8);
            col = mix(vec3(0.55, 0.18, 1.0), vec3(0.92, 0.62, 1.0), arcs * 0.8 + core * 0.5);
            col = mix(col, vec3(1.0, 0.96, 1.0), clamp(arcs * 0.55 + core * 0.85, 0.0, 1.0));
            alpha = (env * (ndotv * 0.55 + arcs * 0.88) + core * 0.62) * uIntensity * 1.12;
          } else if (uBurnStyle < 4.5) {
            // 4: Lục Ngọc Phản vật — crisp crystalline emerald-teal twin-lance jet
            float lance = pow(max(abs(cos(vAngle * 4.0 + uTime * 8.0)), 0.0), 3.0);
            float rib = 0.72 + 0.28 * cos(vAlong * 26.0 - uTime * 32.0);
            float tail = smoothstep(0.0, 0.03, vAlong) * pow(max(1.0 - vAlong, 0.0), 1.08);
            col = mix(vec3(0.04, 0.88, 0.58), vec3(0.68, 1.0, 0.9), clamp(lance * 0.55 + core * 0.95, 0.0, 1.0));
            col = mix(col, vec3(0.95, 1.0, 0.98), clamp(core * 0.9, 0.0, 1.0));
            alpha = (tail * (ndotv * 0.5 + lance * 0.45) * rib + core * 0.68) * uIntensity * 1.08;
          } else {
            // 5: Đa tia Ion Xung — magenta-pink segmented ion pulses + hot white core
            float seg = step(0.32, fract(vAlong * 7.0 - uTime * 4.6));
            float rdE = (fract(vAlong * 7.0 - uTime * 4.6) - 0.64) / 0.14;
            float ringEdge = exp(-(rdE * rdE));
            float pulseCore = 0.65 + 0.35 * sin(uTime * 44.0 - vAlong * 18.0);
            col = mix(vec3(0.95, 0.22, 0.62), vec3(0.45, 0.88, 1.0), ringEdge * 0.55);
            col = mix(col, vec3(1.0, 0.96, 1.0), clamp(ringEdge * 0.75 + core * 0.95, 0.0, 1.0));
            alpha = (env * ndotv * (0.28 + seg * 0.42 + ringEdge * 0.95) * pulseCore + core * 0.75) * uIntensity * 1.1;
          }

          alpha = clamp(alpha * clamp(uBrightness, 0.15, 3.0), 0.0, 0.98);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col * (1.58 * clamp(uBrightness, 0.35, 2.6)), alpha);
          return;
        }

        float mach = 0.65 + 0.35 * cos(vAlong * 22.0 - uTime * 28.0);
        float env = smoothstep(0.0, 0.06, vAlong) * pow(max(1.0 - vAlong, 0.0), 1.45);
        float core = exp(-vAlong * 5.0) * ndotv;
        vec3 col = mix(uColorMid, vec3(0.96, 0.99, 1.0), clamp(core * 0.95 + pow(ndotv, 2.5) * 0.4, 0.0, 1.0));
        float alpha = clamp((env * ndotv * mach + core * 0.5) * uIntensity * clamp(uBrightness, 0.15, 3.0), 0.0, 0.96);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * (1.32 * clamp(uBrightness, 0.35, 2.6)), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createBeamLaserMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x22d3ee) },
      uOpacity: { value: 0.92 },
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float core = pow(max(radial, 0.0), 3.0);
        float pulse = 0.84 + 0.16 * sin(vUv.y * 38.0 - uTime * 42.0);
        vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), core * 0.85) * pulse * 1.18;
        float alpha = clamp((core * 0.8 + radial * 0.35) * uOpacity, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createRcsPlumeMaterial(accentHex: string): THREE.ShaderMaterial {
  const base = new THREE.Color(accentHex).lerp(new THREE.Color(0xbae6fd), 0.55);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: base },
      uIntensity: { value: 0.0 },
      uBrightness: { value: 1.35 },
      uBurnStyle: { value: 0.0 },
      uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) },
      uClipActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        // 0 at nozzle exit (z = 0), 1 at exhaust tip (z = -1)
        vAlong = clamp(-position.z, 0.0, 1.0);
        vAngle = atan(position.y, position.x);
        vNormalV = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uBrightness;
      uniform float uBurnStyle;
      uniform vec4 uClipPlane;
      uniform float uClipActive;
      varying float vAlong;
      varying float vAngle;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        if (uClipActive > 0.5 && dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0.0) discard;
        if (uIntensity < 0.015) discard;
        float ndotv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);

        if (uBurnStyle > 0.5) {
          float taper = smoothstep(0.0, 0.04, vAlong) * pow(max(1.0 - vAlong, 0.0), 1.25);
          float hotCore = exp(-vAlong * 5.8) * (0.45 + 0.55 * ndotv);
          vec3 col = uColor;
          float alpha = 0.0;
          if (uBurnStyle < 1.5) {
            float bRcs = (fract(vAlong * 4.5 - uTime * 3.8) - 0.35) / 0.12;
            float sharpBand = exp(-(bRcs * bRcs));
            col = mix(vec3(0.05, 0.85, 1.0), vec3(1.0), clamp(sharpBand * 0.85 + hotCore, 0.0, 1.0));
            alpha = (taper * (0.35 + 0.65 * ndotv + sharpBand * 0.75) + hotCore * 0.75) * uIntensity;
          } else if (uBurnStyle < 2.5) {
            float turb = 0.72 + 0.28 * sin(vAlong * 30.0 - uTime * 48.0 + vAngle * 3.0);
            col = mix(vec3(0.95, 0.22, 0.04), vec3(1.0, 0.82, 0.25), clamp(ndotv * 0.8 + hotCore, 0.0, 1.0));
            alpha = (taper * (0.4 + 0.6 * ndotv) * turb + hotCore * 0.82) * uIntensity * 1.08;
          } else if (uBurnStyle < 3.5) {
            float arc = 1.0 - smoothstep(0.05, 0.26, abs(sin(vAngle * 2.0 + vAlong * 12.0 - uTime * 24.0)));
            col = mix(vec3(0.55, 0.18, 1.0), vec3(1.0, 0.92, 1.0), clamp(arc * 0.65 + hotCore, 0.0, 1.0));
            alpha = (taper * (ndotv * 0.55 + arc * 0.8) + hotCore * 0.75) * uIntensity * 1.08;
          } else if (uBurnStyle < 4.5) {
            float lance = pow(max(abs(cos(vAngle * 3.0 + uTime * 8.0)), 0.0), 2.5);
            col = mix(vec3(0.04, 0.88, 0.58), vec3(0.88, 1.0, 0.95), clamp(lance * 0.5 + hotCore, 0.0, 1.0));
            alpha = (taper * (ndotv * 0.52 + lance * 0.48) + hotCore * 0.78) * uIntensity;
          } else {
            float rdRcs = (fract(vAlong * 6.0 - uTime * 5.0) - 0.6) / 0.16;
            float ringEdge = exp(-(rdRcs * rdRcs));
            col = mix(vec3(0.95, 0.22, 0.62), vec3(1.0, 0.96, 1.0), clamp(ringEdge * 0.72 + hotCore, 0.0, 1.0));
            alpha = (taper * ndotv * (0.35 + ringEdge * 0.9) + hotCore * 0.82) * uIntensity * 1.08;
          }
          alpha = clamp(alpha * clamp(uBrightness, 0.15, 3.0), 0.0, 0.98);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col * (1.58 * clamp(uBrightness, 0.35, 2.6)), alpha);
          return;
        }

        float flicker = 0.78 + 0.22 * sin(vAlong * 30.0 - uTime * 46.0);
        float mach = 0.62 + 0.38 * cos(vAlong * 20.0 - uTime * 34.0);
        float taper = smoothstep(0.0, 0.05, vAlong) * pow(max(1.0 - vAlong, 0.0), 1.3);
        float hotCore = exp(-vAlong * 6.5) * (0.45 + 0.55 * ndotv);
        vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), clamp(hotCore * 1.15 + ndotv * ndotv * 0.45, 0.0, 1.0));
        float alpha = clamp((taper * (0.35 + 0.65 * ndotv) * mach + hotCore * 0.75) * flicker * uIntensity * clamp(uBrightness, 0.15, 3.0), 0.0, 0.98);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.46 * clamp(uBrightness, 0.35, 2.6)), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createHexRiftPortalMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0.0 },
      uColor: { value: new THREE.Color(accentHex) },
      uColorAlt: { value: new THREE.Color(0xa78bfa) },
      uPulse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = (uv - 0.5) * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform vec3 uColor;
      uniform vec3 uColorAlt;
      uniform float uPulse;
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
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      mat2 rot2(float a) {
        float s = sin(a);
        float c = cos(a);
        return mat2(c, -s, s, c);
      }

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
      }

      vec4 hexCoords(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 id = uv - gv;
        return vec4(gv, id);
      }

      void main() {
        if (uOpen <= 0.004) discard;
        float rad = length(vLocal);
        float outerMask = 1.0 - smoothstep(0.84, 0.99, rad);
        if (outerMask <= 0.001) discard;

        float crack = smoothstep(0.0, 0.28, uOpen);
        float widen = smoothstep(0.14, 1.0, uOpen);

        // Jagged vertical spatial fissure kinks before widening into a full hexagonal maw
        float jag = (fbm2(vec2(vLocal.y * 5.2, uTime * 1.45)) - 0.5) * 0.22 * (1.0 - widen * 0.62);
        vec2 p = vLocal;
        p.x += jag;

        float widenSafe = max(widen, 0.0001);
        float rx = mix(0.022, 0.77, pow(widenSafe, 0.88));
        float ry = mix(0.14, 0.79, smoothstep(0.0, 0.52, uOpen));
        float ellipR = length(vec2(p.x / max(rx, 0.008), p.y / max(ry, 0.008)));

        vec2 pRot = rot2(uTime * 0.12) * vLocal;
        float hexR = hexDist(pRot) / max(0.70 * pow(widenSafe, 0.84), 0.045);
        float shapeR = mix(ellipR, mix(ellipR, hexR, 0.58), smoothstep(0.22, 0.92, widen));

        // Turbulent hexagonal fracture cells at the tearing boundary
        vec4 hcEdge = hexCoords(rot2(-0.08 * uTime) * vLocal * 7.2);
        float cellSeed = hash21(hcEdge.zw);
        float glitchStep = floor(uTime * (2.6 + cellSeed * 4.4));
        float cellJitter = hash21(hcEdge.zw + glitchStep * 0.13);
        float cellDistort = (cellJitter - 0.5) * mix(0.26, 0.16, widen) + (cellSeed - 0.5) * 0.11;
        float turbWarp = (fbm2(vLocal * 4.4 + vec2(uTime * 0.35, -uTime * 0.42)) - 0.5) * 0.15;

        float r = shapeR + cellDistort + turbWarp;

        float inside = 1.0 - smoothstep(0.84, 1.02, r);
        float rimBand = exp(-pow((r - 0.96) / 0.11, 2.0));
        float sharpRim = exp(-pow((r - 0.95) / 0.036, 2.0));
        float halo = exp(-max(r - 0.95, 0.0) * 5.2) * (0.35 + 0.65 * crack);

        // Flickering hexagonal fracture shards scattered right around the tearing rim
        float edgeHexLine = 1.0 - smoothstep(0.02, 0.095, 0.5 - hexDist(hcEdge.xy));
        float rimShardZone = exp(-pow((r - 1.06) / 0.22, 2.0));
        float glitchCellOn = smoothstep(0.58, 0.88, cellJitter) * rimShardZone * (0.45 + 0.55 * crack);

        // Interior swirling abyssal hyperspace vortex + distorted hex interference lattice
        float ang = atan(vLocal.y, vLocal.x);
        float swirlAng = ang + 2.6 / (rad + 0.36) - uTime * 1.05;
        vec2 swirlUv = vec2(cos(swirlAng), sin(swirlAng)) * rad * 3.8;
        float vortex = fbm2(swirlUv + vec2(uTime * 0.4, -uTime * 0.32));
        float vortex2 = fbm2(swirlUv * 2.1 - uTime * 0.65 + vortex * 1.4);

        vec2 warpUv = vLocal * (1.0 + 0.16 * sin(rad * 14.0 - uTime * 3.8)) + (vortex - 0.5) * 0.14;
        vec4 hcIn = hexCoords(rot2(uTime * 0.22 + rad * 0.45) * warpUv * 9.5);
        float inHexLine = 1.0 - smoothstep(0.02, 0.09, 0.5 - hexDist(hcIn.xy));
        float inSeed = hash21(hcIn.zw + floor(uTime * 3.2) * 0.09);
        float inGlitch = smoothstep(0.76, 0.96, inSeed);

        vec4 hcFine = hexCoords(rot2(-uTime * 0.18) * warpUv * 18.0);
        float fineHexLine = 1.0 - smoothstep(0.015, 0.075, 0.5 - hexDist(hcFine.xy));

        float wave = 0.5 + 0.5 * sin(rad * 26.0 - uTime * 5.8 + vortex * 3.0);
        float waveRing = pow(wave, 5.0) * (0.35 + 0.65 * widen);
        float centerGlow = exp(-rad * rad * 7.5) * (0.45 + 0.55 * widen);

        // Deep void interior palette with electric cyan + violet distortion
        vec3 voidCol = vec3(0.012, 0.018, 0.065);
        vec3 nebCol = mix(uColorAlt * 0.45, uColor * 0.72, vortex2);
        vec3 innerCol = mix(voidCol, nebCol, clamp(vortex * 0.55 + rad * 0.42, 0.0, 0.88));
        innerCol += mix(uColor, uColorAlt, inSeed) * (inHexLine * 0.72 + fineHexLine * 0.22);
        innerCol += mix(uColorAlt, vec3(0.92, 0.98, 1.0), 0.55) * inGlitch * 0.55;
        innerCol += uColor * waveRing * 0.52;
        innerCol += mix(uColor, vec3(0.88, 0.94, 1.0), 0.6) * centerGlow * 0.95;

        // Blazing chromatic hex fracture rim
        vec3 rimTint = mix(uColor, uColorAlt, 0.38 + 0.32 * sin(ang * 3.0 + uTime * 2.4 + cellSeed * 6.28));
        vec3 rimCol = rimTint * (rimBand * 1.45 + halo * 0.85 + edgeHexLine * rimShardZone * 1.35);
        rimCol += mix(rimTint, vec3(1.0), 0.65) * glitchCellOn * 1.15;
        rimCol += vec3(0.96, 0.99, 1.0) * sharpRim * (1.85 + uPulse * 0.95);

        // Initial dazzling hairline crack glow while opening/closing
        float crackBeam = exp(-abs(p.x) * 48.0) * smoothstep(ry, ry * 0.15, abs(vLocal.y)) * crack * (1.0 - smoothstep(0.18, 0.55, widen));
        rimCol += vec3(0.95, 0.99, 1.0) * crackBeam * 2.2;

        float pulseBoost = 1.0 + uPulse * 0.38;
        vec3 finalCol = innerCol * inside + rimCol;
        finalCol *= pulseBoost;

        float alpha = clamp(
          inside * mix(0.68, 0.94, widen)
            + rimBand * 0.88
            + sharpRim * 0.95
            + halo * 0.48
            + glitchCellOn * 0.72
            + edgeHexLine * rimShardZone * 0.65
            + crackBeam * 0.95,
          0.0,
          0.97
        ) * outerMask * crack;

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

export function createHexJumpMarkerMaterial(accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
      uSafe: { value: 1.0 },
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
      uniform vec3 uColor;
      uniform float uSafe;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
      }

      void main() {
        float hd = hexDist(vUv);
        if (hd > 0.98) discard;
        float outerRing = exp(-pow((hd - 0.84) / 0.045, 2.0));
        float innerRing = exp(-pow((hd - 0.52) / 0.032, 2.0));
        float crossH = exp(-pow(abs(vUv.y) / 0.022, 2.0)) * step(0.14, abs(vUv.x)) * step(abs(vUv.x), 0.72);
        float crossV = exp(-pow(abs(vUv.x) / 0.022, 2.0)) * step(0.14, abs(vUv.y)) * step(abs(vUv.y), 0.72);
        float centerDot = exp(-dot(vUv, vUv) * 95.0);
        float pulse = 0.82 + 0.18 * sin(uTime * 5.0);
        vec3 col = mix(vec3(0.98, 0.35, 0.25), uColor, uSafe);
        float alpha = clamp((outerRing * 0.95 + innerRing * 0.65 + (crossH + crossV) * 0.55 + centerDot * 0.95) * pulse, 0.0, 0.95);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(mix(col, vec3(1.0), centerDot * 0.7 + outerRing * 0.35) * 1.2, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

