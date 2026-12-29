import * as THREE from 'three';
import {
  addConduitPipe,
  addStructuralStrut,
  createStationDetailTextures,
} from './stationDetailKit';
import type {
  PersonalStationConfig,
  StationDispatchUnitTelemetry,
  StationFortressTelemetry,
  StationUnitKind,
  StationUnitState,
  StationUnitTargetKind,
} from './stationTypes';

export const STATION_FORTRESS_MAX = 5;
export const STATION_STRIKE_FLEETS_MAX = 3;
export const STATION_PATROL_SQUADS_MAX = 3;

const FLEET_SHIP_COUNT = 5;
const PATROL_SHIP_COUNT = 3;
const FORTRESS_ORBIT_SPEED = 0.085;
const FORTRESS_REBUILD_DURATION = 26.0;
const FORTRESS_HIT_RADIUS = 3.2;

export interface FortressShipTarget {
  fleetId: string;
  factionName: string;
  shipIndex: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  power: number;
  isMothership: boolean;
  isHostile: boolean;
  isNeutral: boolean;
}

export interface FortressSystemBridge {
  damageFleetShip: (
    fleetId: string,
    shipIndex: number,
    damage: number,
    hitPos: THREE.Vector3,
  ) => boolean;
  damageFleetById?: (
    fleetId: string,
    damage: number,
    hitPos: THREE.Vector3,
  ) => { killed: boolean; shipPos?: THREE.Vector3; stillAlive: boolean };
  getFleetTargetInfo?: (
    fleetId: string,
  ) => { pos: THREE.Vector3; label: string; shipCount: number } | null;
  getPlanetTargetInfo?: (
    planetId: string,
  ) => { pos: THREE.Vector3; label: string; radius: number } | null;
  damagePlanet?: (
    planetId: string,
    damage: number,
    hitPos: THREE.Vector3,
  ) => boolean;
  spawnLaserBolt: (
    origin: THREE.Vector3,
    target: THREE.Vector3,
    colorHex: number,
    speed?: number,
    thickness?: number,
  ) => void;
  emitCollisionBurst: (
    point: THREE.Vector3,
    r: number,
    g: number,
    b: number,
    count: number,
    speedScale: number,
    baseSize?: number,
  ) => void;
  triggerExplosion: (point: THREE.Vector3, scale: number, colorHex: number) => void;
  triggerShockwave: (
    point: THREE.Vector3,
    colorHex: number,
    maxScale: number,
    duration?: number,
  ) => void;
  onLog?: (msg: string, severity: 'info' | 'warn' | 'alert' | 'success') => void;
  onKill?: (count: number) => void;
  onAttackedByStationFleet?: (fleetId: string, unitPos: THREE.Vector3) => void;
}

export interface StationFortressHitRef {
  index: number;
  pos: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
}

export interface StationFleetShipTargetRef {
  kind: StationUnitKind;
  unitIndex: number;
  shipIndex: number;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  isFlagship: boolean;
}

export interface StationFortressSystemHandle {
  update: (
    dt: number,
    elapsed: number,
    stationPos: THREE.Vector3,
    radarRadius: number,
    visible: boolean,
    allowCombat: boolean,
    ships: ReadonlyArray<FortressShipTarget>,
    isTargetable: (s: FortressShipTarget) => boolean,
    observedTargetId?: string | null,
  ) => void;
  syncAppearance: (accentHex: string, config: PersonalStationConfig) => void;
  dispatchUnit: (
    kind: StationUnitKind,
    index: number,
    targetKind: StationUnitTargetKind,
    targetId: string,
    targetLabel: string,
  ) => boolean;
  recallUnit: (kind: StationUnitKind, index: number) => boolean;
  recallAllUnits: () => void;
  rebuildFortresses: () => void;
  applyDamageToFortress: (
    index: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ) => boolean;
  applySplashDamage: (
    center: THREE.Vector3,
    radius: number,
    damage: number,
    sourceLabel?: string,
  ) => number;
  getAliveFortresses: () => ReadonlyArray<StationFortressHitRef>;
  getAliveUnitShips: () => ReadonlyArray<StationFleetShipTargetRef>;
  applyDamageToUnitShip: (
    kind: StationUnitKind,
    unitIndex: number,
    shipIndex: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ) => boolean;
  setVisible: (visible: boolean) => void;
  getFortressTelemetry: () => StationFortressTelemetry[];
  getStrikeFleetTelemetry: () => StationDispatchUnitTelemetry[];
  getPatrolSquadTelemetry: () => StationDispatchUnitTelemetry[];
  getFortressWorldPos: (index: number, out: THREE.Vector3) => boolean;
  getUnitWorldPos: (kind: StationUnitKind, index: number, out: THREE.Vector3) => boolean;
  dispose: () => void;
}

// Reusable scratch math objects (zero GC in render loop)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _unitZ = new THREE.Vector3(0, 0, 1);
const _lookMat = new THREE.Matrix4();
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();

interface RadialPlasmaPod {
  yawPivot: THREE.Group;
  muzzle: THREE.Object3D;
  ring: THREE.Mesh;
  cooldown: number;
  flash: number;
}

interface FortressEntity {
  index: number;
  root: THREE.Group;
  body: THREE.Group;
  turretYaw: THREE.Group;
  turretPitch: THREE.Group;
  barrelMuzzles: THREE.Object3D[];
  muzzleRings: THREE.Mesh[];
  sensorSpire: THREE.Group;
  thrusterPlumes: THREE.Mesh[];
  thrusterCores: THREE.Mesh[];
  thrusterHalos: THREE.Mesh[];
  thrusterRings: THREE.Mesh[];
  shieldOrbitGroup: THREE.Group;
  shieldPanels: THREE.Mesh[];
  shieldMat: THREE.ShaderMaterial;
  shieldRimMat: THREE.MeshBasicMaterial;
  shieldFlash: number;
  headLaserGroup: THREE.Group;
  headLaserMuzzle: THREE.Object3D;
  headLaserCore: THREE.Mesh;
  headLaserBeamGroup: THREE.Group;
  headLaserBeamAge: number;
  headLaserCooldown: number;
  headLaserTargetPos: THREE.Vector3;
  radialPods: RadialPlasmaPod[];
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  pos: THREE.Vector3;
  orbitAngle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  rebuildTimer: number;
  fireCooldown: number;
  barrelPulse: number;
  firingFlash: number;
  hitRef: StationFortressHitRef;
}

interface UnitShip {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  localOffset: THREE.Vector3;
  fireCooldown: number;
  isFlagship: boolean;
  thrusterPlumes: THREE.Mesh[];
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  targetRef: StationFleetShipTargetRef;
}

interface DispatchUnit {
  kind: StationUnitKind;
  index: number;
  label: string;
  state: StationUnitState;
  anchorFortressIndex: number;
  targetKind: StationUnitTargetKind | null;
  targetId: string | null;
  targetLabel: string | null;
  ships: UnitShip[];
  centerPos: THREE.Vector3;
  headingYaw: number;
  orbitAngle: number;
  distanceToTarget: number;
  salvoTimer: number;
}

function createOctagonShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createWingShape(length: number, rootW: number, tipW: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -rootW * 0.5);
  s.lineTo(length, -tipW * 0.5);
  s.lineTo(length, tipW * 0.5);
  s.lineTo(0, rootW * 0.5);
  s.closePath();
  return s;
}

function createShipWedgeShape(length: number, halfW: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, length * 0.55);
  s.lineTo(halfW, -length * 0.25);
  s.lineTo(halfW * 0.58, -length * 0.52);
  s.lineTo(0, -length * 0.34);
  s.lineTo(-halfW * 0.58, -length * 0.52);
  s.lineTo(-halfW, -length * 0.25);
  s.closePath();
  return s;
}

export function createStationFortressSystem(
  scene: THREE.Scene,
  initialConfig: PersonalStationConfig,
  bridge: FortressSystemBridge,
): StationFortressSystemHandle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'StationFortressAndFleetSystem';
  rootGroup.visible = false;
  scene.add(rootGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Procedural aerospace plating PBR textures shared across all 5 Flying Fortresses
  const detailTex = createStationDetailTextures(false);
  detailTex.albedoMap.repeat.set(2, 2);
  detailTex.bumpMap.repeat.set(2, 2);
  detailTex.roughnessMap.repeat.set(2, 2);

  // Shared PBR Materials with crisp panel-seam bump & roughness/metalness contrast
  const hullDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4a62,
      map: detailTex.albedoMap,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.18,
      roughnessMap: detailTex.roughnessMap,
      metalness: 0.8,
      roughness: 0.36,
    }),
  );
  const hullArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9fb0c7,
      map: detailTex.albedoMap,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.21,
      roughnessMap: detailTex.roughnessMap,
      metalness: 0.88,
      roughness: 0.24,
    }),
  );
  const trimSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222e42,
      bumpMap: detailTex.bumpMap,
      bumpScale: 0.14,
      metalness: 0.72,
      roughness: 0.48,
    }),
  );
  const barrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.92,
      roughness: 0.18,
    }),
  );
  const accentColor = new THREE.Color(initialConfig.accentHex || '#38bdf8');
  const accentGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const plasmaGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fleetAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const patrolAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const dockBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const thrusterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const patrolThrusterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const hpBgMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const hpFillMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    }),
  );

  // Shared Geometries for Flying Fortresses (compact, intricate composite silhouette)
  const octCoreGeo = trackGeo(
    new THREE.ExtrudeGeometry(createOctagonShape(1.55), {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.14,
      bevelSegments: 2,
    }),
  );
  octCoreGeo.rotateX(Math.PI / 2);
  octCoreGeo.translate(0, 0.28, 0);

  const octCapGeo = trackGeo(
    new THREE.ExtrudeGeometry(createOctagonShape(0.98), {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  octCapGeo.rotateX(Math.PI / 2);

  const reactorRingGeo = trackGeo(new THREE.TorusGeometry(1.18, 0.085, 8, 28));
  reactorRingGeo.rotateX(Math.PI / 2);

  const wingFinGeo = trackGeo(
    new THREE.ExtrudeGeometry(createWingShape(1.35, 0.92, 0.34), {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
    }),
  );
  wingFinGeo.rotateX(Math.PI / 2);
  wingFinGeo.translate(0, 0.05, 0);

  const pylonArmGeo = trackGeo(new THREE.BoxGeometry(1.25, 0.22, 0.38));
  const pylonClampGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.42, 0.92));
  const beaconGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
  const spireMastGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.12, 1.05, 8));
  const radarVaneGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.08, 0.16));
  const nacelleGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 0.82, 14));
  const nacelleShroudGeo = trackGeo(new THREE.TorusGeometry(0.29, 0.042, 8, 18));
  nacelleShroudGeo.rotateX(Math.PI / 2);
  const nozzleExitDiscGeo = trackGeo(new THREE.CircleGeometry(0.23, 16));
  nozzleExitDiscGeo.rotateX(Math.PI / 2);
  const diffuserFinGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.42, 0.18));
  const detailBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const detailCylGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 10));
  const hullRibGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.44, 0.18));
  const wingLouverGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.055, 0.09));
  const wingTipTrimGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.09, 0.42));
  const armorCollarGeo = trackGeo(new THREE.TorusGeometry(0.86, 0.075, 8, 24));
  armorCollarGeo.rotateX(Math.PI / 2);

  // High-detail open-ended downward (-Y) thruster exhaust cone geometry for GLSL plasma shaders
  const plumeGeo = trackGeo(new THREE.ConeGeometry(0.24, 1.85, 20, 10, true));
  plumeGeo.rotateX(Math.PI);
  plumeGeo.translate(0, -0.925, 0);
  const plumeCoreGeo = trackGeo(new THREE.ConeGeometry(0.145, 1.28, 16, 6, true));
  plumeCoreGeo.rotateX(Math.PI);
  plumeCoreGeo.translate(0, -0.64, 0);
  const plumeHaloGeo = trackGeo(new THREE.ConeGeometry(0.36, 2.05, 18, 6, true));
  plumeHaloGeo.rotateX(Math.PI);
  plumeHaloGeo.translate(0, -1.025, 0);
  const shockRingGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.022, 6, 20));
  shockRingGeo.rotateX(Math.PI / 2);

  // Custom GLSL Multi-Layer Thruster Exhaust Shaders for Flying Fortresses
  const fPlumeOuterShaderMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorOuter: { value: new THREE.Color(0x0284c7).lerp(accentColor, 0.55) },
        uColorCore: { value: new THREE.Color(0xe0f2fe) },
        uIntensity: { value: 1.15 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorOuter;
        uniform vec3 uColorCore;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          // vUv.y = 1 near nozzle base, 0 at far flame tip
          float dist = 1.0 - clamp(vUv.y, 0.0, 1.0);
          float angle = vUv.x * 6.2831853;
          float swirlA = vnoise(vec2(angle * 2.2 + dist * 4.0, dist * 7.5 - uTime * 11.5));
          float swirlB = vnoise(vec2(angle * 3.8 - dist * 5.0, dist * 13.0 - uTime * 16.5));
          float plasma = mix(swirlA, swirlB, 0.45);

          // Mach shock diamonds pulsing downward along the exhaust core
          float mach = pow(max(0.5 + 0.5 * sin(dist * 26.0 - uTime * 19.0), 0.0), 3.6);
          float tipFade = pow(max(1.0 - dist, 0.0), 1.65);
          float rootLock = smoothstep(0.0, 0.07, dist);
          float fresnel = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 0.65);

          float coreMix = clamp((1.0 - dist * 1.15) * 0.72 + mach * 0.52 + plasma * 0.25, 0.0, 1.0);
          vec3 col = mix(uColorOuter * 1.08, uColorCore * 1.38, coreMix);
          float flicker = 0.88 + 0.12 * sin(uTime * 34.0 + dist * 12.0);
          float alpha = rootLock * tipFade * (0.42 + plasma * 0.46 + mach * 0.34) * (0.35 + fresnel * 0.65) * 0.92;
          col = col * uIntensity * flicker;
          col = min(col, vec3(1.55));
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const fPlumeCoreShaderMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorCore: { value: new THREE.Color(0xf8fafc) },
        uColorMid: { value: new THREE.Color(0x67e8f9) },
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
        uniform vec3 uColorCore;
        uniform vec3 uColorMid;
        varying vec2 vUv;
        void main() {
          float dist = 1.0 - clamp(vUv.y, 0.0, 1.0);
          float diamond = pow(max(0.5 + 0.5 * cos(dist * 34.0 - uTime * 24.0), 0.0), 5.0);
          float fade = pow(max(1.0 - dist, 0.0), 1.9);
          float root = smoothstep(0.0, 0.06, dist);
          vec3 col = mix(uColorMid, uColorCore * 1.45, clamp(diamond * 0.75 + (1.0 - dist) * 0.55, 0.0, 1.0));
          float alpha = root * fade * (0.58 + diamond * 0.42) * 0.9;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(min(col, vec3(1.5)), clamp(alpha, 0.0, 0.95));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const fPlumeHaloShaderMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorOuter: { value: new THREE.Color(0x38bdf8).lerp(accentColor, 0.55) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorOuter;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float dist = 1.0 - clamp(vUv.y, 0.0, 1.0);
          float fres = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.25);
          float pulse = 0.85 + 0.15 * sin(uTime * 16.0 - dist * 9.0);
          float alpha = smoothstep(0.0, 0.12, dist) * pow(max(1.0 - dist, 0.0), 2.15) * fres * 0.34 * pulse;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(uColorOuter * 1.15, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const fShockRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x7dd3fc),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fNozzleDiscMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe0f2fe),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Quad-barrel (4 nòng) Plasma Turret shared geometries
  const turretBaseGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.76, 0.28, 10));
  const turretHousingGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.56, 0.92));
  const turretCheekGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.44, 0.76));
  const barrelTubeGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.095, 1.62, 8));
  barrelTubeGeo.rotateX(Math.PI / 2);
  const muzzleRingGeo = trackGeo(new THREE.TorusGeometry(0.1, 0.025, 6, 12));
  const hpBgGeo = trackGeo(new THREE.PlaneGeometry(3.8, 0.28));
  const hpFillGeo = trackGeo(new THREE.PlaneGeometry(3.64, 0.18));

  // Shared Geometries for 3 small orbiting energy shields around each Flying Fortress
  const shieldHexGeo = trackGeo(new THREE.CircleGeometry(0.68, 6));
  const shieldRimGeo = trackGeo(new THREE.RingGeometry(0.6, 0.72, 6));

  // Shared Geometries for Dorsal Top-Head High-Energy Laser Cannon & Beam
  const headLaserPedestalGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.38, 0.42, 8));
  const headLaserCapGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 1));
  const headLaserRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.036, 8, 16));
  headLaserRingGeo.rotateX(Math.PI / 2);
  const headLaserBeamOuterGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.18, 1.0, 10, 1, true));
  headLaserBeamOuterGeo.rotateX(Math.PI / 2);
  headLaserBeamOuterGeo.translate(0, 0, 0.5);
  const headLaserBeamInnerGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 1.0, 8, 1, true));
  headLaserBeamInnerGeo.rotateX(Math.PI / 2);
  headLaserBeamInnerGeo.translate(0, 0, 0.5);

  const headLaserBeamOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x38bdf8).lerp(accentColor, 0.45),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const headLaserBeamInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Shared Geometries for 4 Surrounding Radial Plasma Cannons
  const radialPodBaseGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.2, 8));
  const radialPodBodyGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.42));
  const radialBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.058, 0.52, 8));
  radialBarrelGeo.rotateX(Math.PI / 2);
  const radialMuzzleRingGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.018, 6, 10));

  // Shared Geometries for Strike Fleet ships & Patrol Interceptors
  const fleetHullGeo = trackGeo(
    new THREE.ExtrudeGeometry(createShipWedgeShape(1.55, 0.62), {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 1,
    }),
  );
  fleetHullGeo.rotateX(Math.PI / 2);
  fleetHullGeo.translate(0, 0.1, 0);

  const fleetBridgeGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.48));
  const fleetPodGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.12, 0.72));
  const fleetStripGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.16));
  const fleetEngineGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.34, 8));
  fleetEngineGeo.rotateX(Math.PI / 2);
  const shipPlumeGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.52, 6));
  shipPlumeGeo.rotateX(-Math.PI / 2);

  const patrolHullGeo = trackGeo(
    new THREE.ExtrudeGeometry(createShipWedgeShape(1.12, 0.56), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
    }),
  );
  patrolHullGeo.rotateX(Math.PI / 2);
  patrolHullGeo.translate(0, 0.06, 0);

  const patrolFinGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.38));
  const patrolCanopyGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.38));

  const computeFortressMaxHp = (cfg: PersonalStationConfig): number => {
    return (3800 + cfg.upgrades.hull_armor * 650 + cfg.upgrades.station_shield * 420) * 9;
  };

  let curConfig = initialConfig;

  // Build 5 detailed Flying Fortresses
  const fortresses: FortressEntity[] = [];
  for (let i = 0; i < STATION_FORTRESS_MAX; i++) {
    const root = new THREE.Group();
    root.name = `FlyingFortress_${i + 1}`;
    const body = new THREE.Group();
    root.add(body);

    // Primary beveled octagonal core + stepped dorsal/ventral armor caps
    const core = new THREE.Mesh(octCoreGeo, hullArmorMat);
    body.add(core);
    const upperCap = new THREE.Mesh(octCapGeo, hullDarkMat);
    upperCap.position.y = 0.52;
    body.add(upperCap);
    const lowerCap = new THREE.Mesh(octCapGeo, trimSteelMat);
    lowerCap.position.y = -0.32;
    lowerCap.scale.set(0.92, 0.9, 0.92);
    body.add(lowerCap);

    // Recessed glowing reactor band
    const reactorRing = new THREE.Mesh(reactorRingGeo, accentGlowMat);
    reactorRing.position.y = 0.06;
    body.add(reactorRing);
    const lowerRing = new THREE.Mesh(reactorRingGeo, accentGlowMat);
    lowerRing.position.y = -0.26;
    lowerRing.scale.setScalar(0.72);
    body.add(lowerRing);

    // Perimeter armored structural ribs & corner gusset plates around octagonal hull
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(hullRibGeo, r % 2 === 0 ? trimSteelMat : hullDarkMat);
      rib.position.set(Math.cos(ang) * 1.54, 0.02, Math.sin(ang) * 1.54);
      rib.rotation.y = -ang + Math.PI * 0.5;
      body.add(rib);
      if (r % 2 === 0) {
        const ventPip = new THREE.Mesh(wingTipTrimGeo, accentGlowMat);
        ventPip.position.set(Math.cos(ang) * 1.63, 0.02, Math.sin(ang) * 1.63);
        ventPip.rotation.y = -ang + Math.PI * 0.5;
        ventPip.scale.set(0.45, 0.32, 0.25);
        body.add(ventPip);
      }
    }
    const dorsalCollar = new THREE.Mesh(armorCollarGeo, trimSteelMat);
    dorsalCollar.position.set(0, 0.56, 0.14);
    body.add(dorsalCollar);

    // 4 angled radiator wing fins around diagonals with cooling louvers & leading trim strips
    for (let w = 0; w < 4; w++) {
      const ang = (w * Math.PI) / 2 + Math.PI / 4;
      const fin = new THREE.Mesh(wingFinGeo, w % 2 === 0 ? hullDarkMat : hullArmorMat);
      fin.position.set(Math.cos(ang) * 1.48, -0.02, Math.sin(ang) * 1.48);
      fin.rotation.y = -ang;
      fin.rotation.z = 0.16;
      body.add(fin);

      const finGroup = new THREE.Group();
      finGroup.position.set(Math.cos(ang) * 1.48, -0.02, Math.sin(ang) * 1.48);
      finGroup.rotation.y = -ang;
      finGroup.rotation.z = 0.16;
      for (let lv = 0; lv < 3; lv++) {
        const louver = new THREE.Mesh(wingLouverGeo, trimSteelMat);
        louver.position.set(0.48 + lv * 0.24, 0.09, 0);
        louver.rotation.y = Math.PI * 0.5;
        louver.scale.set(0.68 - lv * 0.14, 1.0, 1.0);
        finGroup.add(louver);
      }
      const tipStrip = new THREE.Mesh(wingTipTrimGeo, accentGlowMat);
      tipStrip.position.set(1.33, 0.01, 0);
      finGroup.add(tipStrip);
      body.add(finGroup);
    }

    // 2 cantilevered docking clamp pylons (left/right) reinforced by I-beam struts & conduits
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(pylonArmGeo, trimSteelMat);
      arm.position.set(side * 2.08, -0.08, 0);
      body.add(arm);
      const clamp = new THREE.Mesh(pylonClampGeo, hullArmorMat);
      clamp.position.set(side * 2.72, -0.06, 0);
      body.add(clamp);
      addStructuralStrut(
        body,
        new THREE.Vector3(side * 1.38, 0.24, 0.18),
        new THREE.Vector3(side * 2.66, -0.04, 0.08),
        0.13,
        hullDarkMat,
        trimSteelMat,
        detailBoxGeo,
      );
      addStructuralStrut(
        body,
        new THREE.Vector3(side * 1.32, -0.34, -0.18),
        new THREE.Vector3(side * 2.66, -0.14, -0.08),
        0.11,
        hullDarkMat,
        trimSteelMat,
        detailBoxGeo,
      );
      addConduitPipe(
        body,
        new THREE.Vector3(side * 1.18, 0.06, 0.0),
        new THREE.Vector3(side * 2.64, 0.08, 0.0),
        0.045,
        hullArmorMat,
        trimSteelMat,
        detailCylGeo,
      );
      const beacon = new THREE.Mesh(beaconGeo, dockBeaconMat);
      beacon.position.set(side * 2.72, 0.34, 0.38);
      body.add(beacon);
      const beaconB = new THREE.Mesh(beaconGeo, dockBeaconMat);
      beaconB.position.set(side * 2.72, 0.34, -0.38);
      body.add(beaconB);
    }

    // Ventral 4 high-detail thruster nacelles with struts, shrouds, diffusers & 4-layer shader plumes
    const thrusterPlumes: THREE.Mesh[] = [];
    const thrusterCores: THREE.Mesh[] = [];
    const thrusterHalos: THREE.Mesh[] = [];
    const thrusterRings: THREE.Mesh[] = [];
    const nacelleOffsets = [
      [-0.86, -0.8],
      [0.86, -0.8],
      [-0.86, 0.8],
      [0.86, 0.8],
    ];
    for (const [nx, nz] of nacelleOffsets) {
      addStructuralStrut(
        body,
        new THREE.Vector3(nx * 0.56, -0.3, nz * 0.56),
        new THREE.Vector3(nx, -0.58, nz),
        0.1,
        hullDarkMat,
        trimSteelMat,
        detailBoxGeo,
      );
      const nac = new THREE.Mesh(nacelleGeo, trimSteelMat);
      nac.position.set(nx, -0.66, nz);
      body.add(nac);

      const topShroud = new THREE.Mesh(nacelleShroudGeo, hullArmorMat);
      topShroud.position.set(nx, -0.36, nz);
      body.add(topShroud);
      const botShroud = new THREE.Mesh(nacelleShroudGeo, hullArmorMat);
      botShroud.position.set(nx, -1.04, nz);
      botShroud.scale.setScalar(1.06);
      body.add(botShroud);

      for (let df = 0; df < 4; df++) {
        const dang = (df * Math.PI) / 2;
        const fin = new THREE.Mesh(diffuserFinGeo, hullDarkMat);
        fin.position.set(nx + Math.cos(dang) * 0.31, -0.8, nz + Math.sin(dang) * 0.31);
        fin.rotation.y = -dang;
        body.add(fin);
      }

      const exitDisc = new THREE.Mesh(nozzleExitDiscGeo, fNozzleDiscMat);
      exitDisc.position.set(nx, -1.06, nz);
      body.add(exitDisc);

      // Layer 1: Turbulent swirling plasma outer cone
      const pl = new THREE.Mesh(plumeGeo, fPlumeOuterShaderMat);
      pl.position.set(nx, -1.04, nz);
      pl.renderOrder = 14;
      body.add(pl);
      thrusterPlumes.push(pl);

      // Layer 2: White-hot Mach diamond core
      const corePl = new THREE.Mesh(plumeCoreGeo, fPlumeCoreShaderMat);
      corePl.position.set(nx, -1.04, nz);
      corePl.renderOrder = 15;
      body.add(corePl);
      thrusterCores.push(corePl);

      // Layer 3: Expanding soft volumetric glow skirt
      const haloPl = new THREE.Mesh(plumeHaloGeo, fPlumeHaloShaderMat);
      haloPl.position.set(nx, -1.02, nz);
      haloPl.renderOrder = 13;
      body.add(haloPl);
      thrusterHalos.push(haloPl);

      // Layer 4: Traveling Mach shockwave ring
      const sRing = new THREE.Mesh(shockRingGeo, fShockRingMat);
      sRing.position.set(nx, -1.25, nz);
      sRing.renderOrder = 16;
      body.add(sRing);
      thrusterRings.push(sRing);
    }

    // Rotating dorsal sensor vane spire (offset rearward so turret clears cleanly)
    const sensorSpire = new THREE.Group();
    sensorSpire.position.set(0, 0.62, -0.95);
    const mast = new THREE.Mesh(spireMastGeo, hullArmorMat);
    mast.position.y = 0.42;
    sensorSpire.add(mast);
    const vane = new THREE.Mesh(radarVaneGeo, accentGlowMat);
    vane.position.y = 0.88;
    sensorSpire.add(vane);
    body.add(sensorSpire);

    // Rotating Quad-Barrel (4 nòng) Plasma Turret mounted on dorsal citadel!
    const turretBase = new THREE.Mesh(turretBaseGeo, trimSteelMat);
    turretBase.position.set(0, 0.62, 0.14);
    body.add(turretBase);

    const turretYaw = new THREE.Group();
    turretYaw.position.set(0, 0.86, 0.14);
    body.add(turretYaw);

    const turretPitch = new THREE.Group();
    turretYaw.add(turretPitch);

    const housing = new THREE.Mesh(turretHousingGeo, hullArmorMat);
    turretPitch.add(housing);
    const cheekL = new THREE.Mesh(turretCheekGeo, hullDarkMat);
    cheekL.position.set(-0.56, 0, 0.04);
    turretPitch.add(cheekL);
    const cheekR = new THREE.Mesh(turretCheekGeo, hullDarkMat);
    cheekR.position.set(0.56, 0, 0.04);
    turretPitch.add(cheekR);

    // 4 Plasma Barrels in a crisp 2×2 quad cluster pointing +Z
    const barrelMuzzles: THREE.Object3D[] = [];
    const muzzleRings: THREE.Mesh[] = [];
    const barrelOffsets: ReadonlyArray<[number, number]> = [
      [-0.24, 0.13],
      [0.24, 0.13],
      [-0.24, -0.13],
      [0.24, -0.13],
    ];
    for (const [bx, by] of barrelOffsets) {
      const barrel = new THREE.Mesh(barrelTubeGeo, barrelMat);
      barrel.position.set(bx, by, 1.02);
      turretPitch.add(barrel);
      const ring = new THREE.Mesh(muzzleRingGeo, plasmaGlowMat);
      ring.position.set(bx, by, 1.78);
      turretPitch.add(ring);
      muzzleRings.push(ring);
      const muzzleNode = new THREE.Object3D();
      muzzleNode.position.set(bx, by, 1.88);
      turretPitch.add(muzzleNode);
      barrelMuzzles.push(muzzleNode);
    }

    // Dorsal Top-Head High-Power Laser Cannon (mounted on top crest of the turret / citadel)
    const headLaserGroup = new THREE.Group();
    headLaserGroup.position.set(0, 1.38, 0.14);
    const ped = new THREE.Mesh(headLaserPedestalGeo, trimSteelMat);
    ped.position.y = -0.14;
    headLaserGroup.add(ped);
    const headLaserCore = new THREE.Mesh(headLaserCapGeo, plasmaGlowMat);
    headLaserCore.position.y = 0.2;
    headLaserGroup.add(headLaserCore);
    const headRing = new THREE.Mesh(headLaserRingGeo, accentGlowMat);
    headRing.position.y = 0.16;
    headLaserGroup.add(headRing);
    const headLaserMuzzle = new THREE.Object3D();
    headLaserMuzzle.position.set(0, 0.22, 0);
    headLaserGroup.add(headLaserMuzzle);
    body.add(headLaserGroup);

    // World-space laser beam mesh for crisp high-energy dorsal beam strikes
    const headLaserBeamGroup = new THREE.Group();
    headLaserBeamGroup.visible = false;
    const beamOuter = new THREE.Mesh(headLaserBeamOuterGeo, headLaserBeamOuterMat);
    const beamInner = new THREE.Mesh(headLaserBeamInnerGeo, headLaserBeamInnerMat);
    headLaserBeamGroup.add(beamOuter);
    headLaserBeamGroup.add(beamInner);
    rootGroup.add(headLaserBeamGroup);

    // 4 Surrounding Radial Plasma Cannons mounted at diagonal corners around the fortress hull
    const radialPods: RadialPlasmaPod[] = [];
    for (let rp = 0; rp < 4; rp++) {
      const rAng = (rp * Math.PI) / 2 + Math.PI / 4;
      const rx = Math.cos(rAng) * 1.44;
      const rz = Math.sin(rAng) * 1.44;
      const rBase = new THREE.Mesh(radialPodBaseGeo, trimSteelMat);
      rBase.position.set(rx, 0.44, rz);
      body.add(rBase);
      const yawPivot = new THREE.Group();
      yawPivot.position.set(rx, 0.56, rz);
      yawPivot.rotation.y = -rAng + Math.PI / 2;
      body.add(yawPivot);
      const rBody = new THREE.Mesh(radialPodBodyGeo, hullArmorMat);
      yawPivot.add(rBody);
      for (const bx of [-0.09, 0.09]) {
        const b = new THREE.Mesh(radialBarrelGeo, barrelMat);
        b.position.set(bx, 0, 0.34);
        yawPivot.add(b);
      }
      const rRing = new THREE.Mesh(radialMuzzleRingGeo, plasmaGlowMat);
      rRing.position.set(0, 0, 0.62);
      yawPivot.add(rRing);
      const rMuzzle = new THREE.Object3D();
      rMuzzle.position.set(0, 0, 0.68);
      yawPivot.add(rMuzzle);
      radialPods.push({
        yawPivot,
        muzzle: rMuzzle,
        ring: rRing,
        cooldown: 0.22 + rp * 0.14 + i * 0.08,
        flash: 0,
      });
    }

    // 3 Small Orbiting Floating Energy Shields around the Flying Fortress
    const shieldMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uFlash: { value: 0 },
          uColor: { value: new THREE.Color(0x38bdf8).lerp(accentColor, 0.48) },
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
          uniform float uFlash;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float hexRing = sin(r * 16.0 - uTime * 3.2) * 0.5 + 0.5;
            float edge = smoothstep(0.55, 0.96, r);
            float pulse = 0.72 + 0.28 * sin(uTime * 4.5 + p.x * 3.0);
            vec3 col = mix(uColor, vec3(0.95, 0.98, 1.0), edge * 0.55 + uFlash * 0.65);
            float alpha = clamp((0.2 + edge * 0.48 + hexRing * 0.08 + uFlash * 0.45) * pulse, 0.0, 0.92);
            gl_FragColor = vec4(col * (1.05 + uFlash * 0.8), alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const shieldRimMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x7dd3fc).lerp(accentColor, 0.45),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const shieldOrbitGroup = new THREE.Group();
    const shieldPanels: THREE.Mesh[] = [];
    for (let shIdx = 0; shIdx < 3; shIdx++) {
      const sAng = (shIdx / 3) * Math.PI * 2;
      const shHolder = new THREE.Group();
      shHolder.position.set(Math.cos(sAng) * 3.18, 0.12, Math.sin(sAng) * 3.18);
      shHolder.lookAt(0, 0.12, 0);
      const panel = new THREE.Mesh(shieldHexGeo, shieldMat);
      const rim = new THREE.Mesh(shieldRimGeo, shieldRimMat);
      panel.renderOrder = 18;
      rim.renderOrder = 19;
      shHolder.add(panel);
      shHolder.add(rim);
      shieldOrbitGroup.add(shHolder);
      shieldPanels.push(panel);
    }
    root.add(shieldOrbitGroup);

    // Subtle diegetic HP bar (shown only when damaged)
    const hpBarBg = new THREE.Mesh(hpBgGeo, hpBgMat);
    hpBarBg.position.set(0, 2.55, 0);
    hpBarBg.visible = false;
    root.add(hpBarBg);
    const hpBarFill = new THREE.Mesh(hpFillGeo, hpFillMat);
    hpBarFill.position.set(0, 0, 0.02);
    hpBarBg.add(hpBarFill);

    // Scale compactly so fortresses read smaller & crisper than the Space Station
    root.scale.setScalar(0.95);
    rootGroup.add(root);

    const maxHp = computeFortressMaxHp(initialConfig);
    const pos = new THREE.Vector3();
    fortresses.push({
      index: i,
      root,
      body,
      turretYaw,
      turretPitch,
      barrelMuzzles,
      muzzleRings,
      sensorSpire,
      thrusterPlumes,
      thrusterCores,
      thrusterHalos,
      thrusterRings,
      shieldOrbitGroup,
      shieldPanels,
      shieldMat,
      shieldRimMat,
      shieldFlash: 0,
      headLaserGroup,
      headLaserMuzzle,
      headLaserCore,
      headLaserBeamGroup,
      headLaserBeamAge: 0,
      headLaserCooldown: 0.35 + i * 0.22,
      headLaserTargetPos: new THREE.Vector3(),
      radialPods,
      hpBarBg,
      hpBarFill,
      pos,
      orbitAngle: (i / STATION_FORTRESS_MAX) * Math.PI * 2,
      hp: maxHp,
      maxHp,
      alive: true,
      rebuildTimer: 0,
      fireCooldown: 0.4 + i * 0.17,
      barrelPulse: 0,
      firingFlash: 0,
      hitRef: {
        index: i,
        pos,
        radius: FORTRESS_HIT_RADIUS,
        hp: maxHp,
        maxHp,
      },
    });
  }

  const createFleetShipMesh = (isFlagship: boolean): { mesh: THREE.Group; plumes: THREE.Mesh[] } => {
    const g = new THREE.Group();
    // Scaled down to match civilization fleet proportions (0.16–0.28)
    const s = isFlagship ? 0.34 : 0.23;
    const hull = new THREE.Mesh(fleetHullGeo, isFlagship ? hullArmorMat : hullDarkMat);
    g.add(hull);
    const bridge = new THREE.Mesh(fleetBridgeGeo, hullArmorMat);
    bridge.position.set(0, 0.24, -0.1);
    g.add(bridge);
    const visor = new THREE.Mesh(fleetStripGeo, fleetAccentMat);
    visor.position.set(0, 0.2, 0.34);
    g.add(visor);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(fleetPodGeo, trimSteelMat);
      pod.position.set(side * 0.56, 0.04, 0.08);
      g.add(pod);
      const fin = new THREE.Mesh(patrolFinGeo, hullArmorMat);
      fin.position.set(side * 0.46, 0.14, -0.28);
      fin.rotation.z = side * 0.42;
      fin.scale.set(0.7, 0.72, 0.8);
      g.add(fin);
    }
    const plumes: THREE.Mesh[] = [];
    for (const ex of [-0.22, 0.22]) {
      const eng = new THREE.Mesh(fleetEngineGeo, trimSteelMat);
      eng.position.set(ex, 0.04, -0.58);
      g.add(eng);
      const pl = new THREE.Mesh(shipPlumeGeo, thrusterMat);
      pl.position.set(ex, 0.04, -0.96);
      g.add(pl);
      plumes.push(pl);
    }
    g.scale.setScalar(s);
    return { mesh: g, plumes };
  };

  const createPatrolShipMesh = (): { mesh: THREE.Group; plumes: THREE.Mesh[] } => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(patrolHullGeo, hullArmorMat);
    g.add(hull);
    const canopy = new THREE.Mesh(patrolCanopyGeo, patrolAccentMat);
    canopy.position.set(0, 0.14, 0.08);
    g.add(canopy);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(patrolFinGeo, trimSteelMat);
      fin.position.set(side * 0.44, 0.1, -0.24);
      fin.rotation.z = side * 0.35;
      fin.scale.setScalar(0.75);
      g.add(fin);
    }
    const plumes: THREE.Mesh[] = [];
    for (const ex of [-0.15, 0.15]) {
      const pl = new THREE.Mesh(shipPlumeGeo, patrolThrusterMat);
      pl.scale.set(0.65, 0.65, 0.75);
      pl.position.set(ex, 0.04, -0.68);
      g.add(pl);
      plumes.push(pl);
    }
    // Scaled down to match civilization scout/escort fleet proportions
    g.scale.setScalar(0.2);
    return { mesh: g, plumes };
  };

  // Build 3 Strike Fleets (5 ships each) & 3 Patrol Squads (3 ships each)
  const units: DispatchUnit[] = [];
  const fleetOffsets: ReadonlyArray<[number, number, number]> = [
    [0, 0, 0.72],
    [-0.78, 0.14, -0.18],
    [0.78, 0.14, -0.18],
    [-1.42, -0.12, -0.82],
    [1.42, -0.12, -0.82],
  ];
  const patrolOffsets: ReadonlyArray<[number, number, number]> = [
    [0, 0.06, 0.56],
    [-0.64, -0.06, -0.44],
    [0.64, -0.06, -0.44],
  ];

  for (let i = 0; i < STATION_STRIKE_FLEETS_MAX; i++) {
    const ships: UnitShip[] = [];
    for (let s = 0; s < FLEET_SHIP_COUNT; s++) {
      const { mesh, plumes } = createFleetShipMesh(s === 0);
      rootGroup.add(mesh);
      const [ox, oy, oz] = fleetOffsets[s];
      const baseMax = s === 0 ? 2100 : 1250;
      const maxHp = Math.round(baseMax * (0.9 + ((i * 19 + s * 31) % 23) * 0.01));
      const hpBarBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBarBg.scale.set(0.32, 0.34, 1);
      hpBarBg.position.set(0, 1.35, 0);
      hpBarBg.visible = false;
      mesh.add(hpBarBg);
      const hpBarFill = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpBarFill.position.set(0, 0, 0.02);
      hpBarBg.add(hpBarFill);
      const pos = new THREE.Vector3();
      ships.push({
        mesh,
        pos,
        vel: new THREE.Vector3(),
        localOffset: new THREE.Vector3(ox, oy, oz),
        fireCooldown: 0.25 + s * 0.12,
        isFlagship: s === 0,
        thrusterPlumes: plumes,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
        hpBarBg,
        hpBarFill,
        targetRef: {
          kind: 'fleet',
          unitIndex: i,
          shipIndex: s,
          pos,
          hp: maxHp,
          maxHp,
          isFlagship: s === 0,
        },
      });
    }
    units.push({
      kind: 'fleet',
      index: i,
      label: `Hạm đội ${i + 1}`,
      state: 'anchored',
      anchorFortressIndex: i, // Fleets 1, 2, 3 anchor at Fortresses 1, 2, 3
      targetKind: null,
      targetId: null,
      targetLabel: null,
      ships,
      centerPos: new THREE.Vector3(),
      headingYaw: 0,
      orbitAngle: i * 2.1,
      distanceToTarget: 0,
      salvoTimer: 0,
    });
  }

  for (let i = 0; i < STATION_PATROL_SQUADS_MAX; i++) {
    const ships: UnitShip[] = [];
    for (let s = 0; s < PATROL_SHIP_COUNT; s++) {
      const { mesh, plumes } = createPatrolShipMesh();
      rootGroup.add(mesh);
      const [ox, oy, oz] = patrolOffsets[s];
      const maxHp = Math.round(780 * (0.9 + ((i * 17 + s * 29) % 23) * 0.01));
      const hpBarBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBarBg.scale.set(0.3, 0.32, 1);
      hpBarBg.position.set(0, 1.25, 0);
      hpBarBg.visible = false;
      mesh.add(hpBarBg);
      const hpBarFill = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpBarFill.position.set(0, 0, 0.02);
      hpBarBg.add(hpBarFill);
      const pos = new THREE.Vector3();
      ships.push({
        mesh,
        pos,
        vel: new THREE.Vector3(),
        localOffset: new THREE.Vector3(ox, oy, oz),
        fireCooldown: 0.2 + s * 0.11,
        isFlagship: s === 0,
        thrusterPlumes: plumes,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
        hpBarBg,
        hpBarFill,
        targetRef: {
          kind: 'patrol',
          unitIndex: i,
          shipIndex: s,
          pos,
          hp: maxHp,
          maxHp,
          isFlagship: s === 0,
        },
      });
    }
    units.push({
      kind: 'patrol',
      index: i,
      label: `Tuần tra ${i + 1}`,
      state: 'anchored',
      anchorFortressIndex: (i + 3) % STATION_FORTRESS_MAX, // Patrols distribute across Fortresses 4, 5, 1
      targetKind: null,
      targetId: null,
      targetLabel: null,
      ships,
      centerPos: new THREE.Vector3(),
      headingYaw: 0,
      orbitAngle: i * 1.9 + 1.1,
      distanceToTarget: 0,
      salvoTimer: 0,
    });
  }

  const pickLivingFortressIndex = (preferred: number): number => {
    if (fortresses[preferred]?.alive) return preferred;
    for (let k = 1; k < STATION_FORTRESS_MAX; k++) {
      const cand = (preferred + k) % STATION_FORTRESS_MAX;
      if (fortresses[cand].alive) return cand;
    }
    return preferred;
  };

  const getAnchorPoint = (u: DispatchUnit, stationPos: THREE.Vector3, radarRadius: number, elapsed: number, out: THREE.Vector3) => {
    const fIdx = pickLivingFortressIndex(u.anchorFortressIndex);
    const f = fortresses[fIdx];
    const base = f && f.alive ? f.pos : _v4.set(
      stationPos.x + Math.cos(f.orbitAngle) * radarRadius * 0.96,
      stationPos.y,
      stationPos.z + Math.sin(f.orbitAngle) * radarRadius * 0.96,
    );
    const dockR = u.kind === 'fleet' ? 5.2 : 4.2;
    const phaseOff = u.kind === 'fleet' ? 0 : Math.PI;
    const ang = elapsed * (u.kind === 'fleet' ? 0.34 : 0.62) + u.index * 1.4 + phaseOff;
    out.set(
      base.x + Math.cos(ang) * dockR,
      base.y + (u.kind === 'fleet' ? -1.1 : 1.35) + Math.sin(elapsed * 0.8 + u.index) * 0.4,
      base.z + Math.sin(ang) * dockR,
    );
  };

  let initializedPositions = false;
  let sharedOrbitPhase = 0;
  let autoSortieLogCooldown = 0;
  const aliveRefsScratch: StationFortressHitRef[] = [];
  const aliveUnitShipsScratch: StationFleetShipTargetRef[] = [];
  const claimedFleetIdsScratch = new Set<string>();

  const update = (
    dt: number,
    elapsed: number,
    stationPos: THREE.Vector3,
    radarRadius: number,
    visible: boolean,
    allowCombat: boolean,
    ships: ReadonlyArray<FortressShipTarget>,
    isTargetable: (s: FortressShipTarget) => boolean,
    observedTargetId?: string | null,
  ) => {
    rootGroup.visible = visible;
    if (!visible) return;

    const orbitR = Math.max(32, radarRadius * 0.96);
    if (dt > 0) {
      sharedOrbitPhase = (sharedOrbitPhase + FORTRESS_ORBIT_SPEED * dt) % (Math.PI * 2);
    }

    // 1. Update 5 Flying Fortresses evenly spaced (72° apart) using one shared orbital phase
    for (let i = 0; i < fortresses.length; i++) {
      const f = fortresses[i];
      const slotAngle = (sharedOrbitPhase + (i / STATION_FORTRESS_MAX) * Math.PI * 2) % (Math.PI * 2);
      f.orbitAngle = slotAngle;
      f.pos.set(
        stationPos.x + Math.cos(slotAngle) * orbitR,
        stationPos.y + Math.sin(elapsed * 0.55 + i * 1.3) * 1.8,
        stationPos.z + Math.sin(slotAngle) * orbitR,
      );

      if (!f.alive) {
        f.root.visible = false;
        f.headLaserBeamGroup.visible = false;
        f.headLaserBeamAge = 0;
        if (dt > 0) {
          f.rebuildTimer = Math.max(0, f.rebuildTimer - dt);
          if (f.rebuildTimer <= 0) {
            f.alive = true;
            f.hp = f.maxHp;
            f.hitRef.hp = f.maxHp;
            f.root.visible = true;
            f.root.position.copy(f.pos);
            bridge.triggerShockwave(f.pos, 0x38bdf8, 8.5, 0.55);
            bridge.onLog?.(`Pháo đài bay PĐB-${i + 1} đã hoàn tất tái tạo tại rìa radar!`, 'success');
          }
        }
        continue;
      }

      f.root.visible = true;
      if (dt > 0 && f.hp < f.maxHp) {
        // Improved repair/regen rate when holding line
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.014 * dt);
      }
      f.root.position.copy(f.pos);
      // Face tangent along orbital path
      f.body.rotation.y = -slotAngle;
      f.sensorSpire.rotation.y = elapsed * (1.8 + (i % 2) * 0.35);

      // Animate 3 small orbiting energy shields around each flying fortress
      f.shieldFlash = Math.max(0, f.shieldFlash - dt * 3.2);
      f.shieldOrbitGroup.rotation.y = elapsed * (0.92 + (i % 2) * 0.12) + i * 0.8;
      f.shieldOrbitGroup.position.y = Math.sin(elapsed * 2.2 + i * 1.4) * 0.22;
      f.shieldMat.uniforms.uTime.value = elapsed;
      f.shieldMat.uniforms.uFlash.value = f.shieldFlash;
      f.shieldRimMat.opacity = 0.68 + 0.22 * Math.sin(elapsed * 4.2 + i) + f.shieldFlash * 0.35;

      fPlumeOuterShaderMat.uniforms.uTime.value = elapsed;
      fPlumeCoreShaderMat.uniforms.uTime.value = elapsed;
      fPlumeHaloShaderMat.uniforms.uTime.value = elapsed;

      const pulse = 0.88 + 0.12 * Math.sin(elapsed * 9.5 + i);
      const lenPulse = 0.92 + 0.18 * Math.sin(elapsed * 14.0 + i * 1.7);
      for (let p = 0; p < f.thrusterPlumes.length; p++) {
        const subPulse = 0.92 + 0.08 * Math.cos(elapsed * 18.0 + i * 2.1 + p * 1.4);
        f.thrusterPlumes[p].scale.set(pulse, lenPulse * subPulse, pulse);
        f.thrusterCores[p].scale.set(pulse * 0.96, lenPulse * subPulse * 0.98, pulse * 0.96);
        f.thrusterHalos[p].scale.set(pulse * 1.05, lenPulse * 1.04, pulse * 1.05);
        const ringPhase = (elapsed * 1.65 + p * 0.25 + i * 0.17) % 1.0;
        const ringMesh = f.thrusterRings[p];
        ringMesh.position.y = -1.08 - ringPhase * 1.38 * lenPulse;
        const ringScale = 0.86 + ringPhase * 0.34;
        ringMesh.scale.set(ringScale, ringScale, ringScale);
        fShockRingMat.opacity = 0.34 + 0.16 * Math.sin(elapsed * 12.0 + i);
      }

      // HP indicator bar hidden in 3D space unless this fortress is actively observed
      const hpFrac = THREE.MathUtils.clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
      f.hitRef.hp = f.hp;
      f.hitRef.maxHp = f.maxHp;
      const isFortressObserved = observedTargetId === `station_fortress:${i}`;
      if (isFortressObserved) {
        f.hpBarBg.visible = true;
        f.hpBarFill.scale.x = Math.max(0.02, hpFrac);
        f.hpBarFill.position.x = -1.82 * (1 - hpFrac);
      } else {
        f.hpBarBg.visible = false;
      }

      // Expanded outer-edge weapons: 4-barrel quad turret, dorsal top-head laser cannon & 4 radial plasma cannons!
      f.firingFlash = Math.max(0, f.firingFlash - dt * 3.5);
      f.fireCooldown = Math.max(0, f.fireCooldown - dt);
      f.headLaserCooldown = Math.max(0, f.headLaserCooldown - dt);
      if (f.headLaserBeamAge > 0) {
        f.headLaserBeamAge = Math.max(0, f.headLaserBeamAge - dt);
        f.headLaserBeamGroup.visible = f.headLaserBeamAge > 0;
        if (f.headLaserBeamGroup.visible) {
          f.headLaserMuzzle.getWorldPosition(_v1);
          _v2.copy(f.headLaserTargetPos).sub(_v1);
          const beamLen = Math.max(0.5, _v2.length());
          _v2.divideScalar(beamLen);
          f.headLaserBeamGroup.position.copy(_v1);
          _q0.setFromUnitVectors(_unitZ, _v2);
          f.headLaserBeamGroup.quaternion.copy(_q0);
          const pulseW = 0.72 + (f.headLaserBeamAge / 0.22) * 0.85;
          f.headLaserBeamGroup.scale.set(pulseW, pulseW, beamLen);
        }
      } else {
        f.headLaserBeamGroup.visible = false;
      }

      // Acquire priority hostile target within compact rim-defense radius (nearby <= 46u prioritized, max 104u)
      let targetShip: FortressShipTarget | null = null;
      let bestDistSq = 104 * 104;
      let nearestHostile: FortressShipTarget | null = null;
      let nearestHostileDistSq = 104 * 104;
      const nearThreatRangeSq = 46 * 46;
      if (allowCombat) {
        for (let s = 0; s < ships.length; s++) {
          const cand = ships[s];
          if (!isTargetable(cand) || cand.hp <= 0) continue;
          const dSq = cand.pos.distanceToSquared(f.pos);
          if (dSq < nearestHostileDistSq) {
            nearestHostileDistSq = dSq;
            nearestHostile = cand;
          }
          if (cand.isHostile && dSq < bestDistSq) {
            bestDistSq = dSq;
            targetShip = cand;
          }
        }
      }
      if (!targetShip) {
        targetShip = nearestHostile;
        bestDistSq = nearestHostileDistSq;
      }
      const isCloseHostile = Boolean(targetShip && targetShip.isHostile && bestDistSq <= nearThreatRangeSq);

      // 1) Main Dorsal Quad-Barrel Plasma Turret
      if (targetShip && bestDistSq <= 92 * 92) {
        _v0.copy(targetShip.pos).sub(f.pos);
        const horiz = Math.hypot(_v0.x, _v0.z);
        const worldYaw = Math.atan2(_v0.x, _v0.z);
        const localYaw = worldYaw - f.body.rotation.y;
        const pitch = -Math.atan2(_v0.y - 0.86, Math.max(0.5, horiz));
        f.turretYaw.rotation.y = localYaw;
        f.turretPitch.rotation.x = THREE.MathUtils.clamp(pitch, -0.85, 0.65);

        if (dt > 0 && f.fireCooldown <= 0) {
          f.fireCooldown = isCloseHostile
            ? 0.34
            : 0.48 + (curConfig.upgrades.turrets >= 4 ? -0.1 : 0);
          f.firingFlash = 1.0;
          f.root.updateMatrixWorld(true);
          const closeBoost = isCloseHostile ? 1.42 : 1.0;
          const perBarrelDmg =
            (155 + curConfig.upgrades.turrets * 34) *
            closeBoost *
            (targetShip.isMothership ? 1.25 : 1.0);
          let totalDmg = 0;
          for (let b = 0; b < 4; b++) {
            f.barrelMuzzles[b].getWorldPosition(_v1);
            bridge.spawnLaserBolt(_v1, targetShip.pos, isCloseHostile ? 0x67e8f9 : 0x38bdf8, 108, 0.72);
            totalDmg += perBarrelDmg;
          }
          bridge.emitCollisionBurst(targetShip.pos, 0.25, 0.82, 1.0, 6, 2.4, 0.28);
          if (bridge.damageFleetShip(targetShip.fleetId, targetShip.shipIndex, totalDmg, targetShip.pos)) {
            bridge.onKill?.(1);
          }
        }
      } else {
        f.turretYaw.rotation.y = Math.sin(elapsed * 0.45 + i * 1.4) * 0.9;
        f.turretPitch.rotation.x = -0.06;
      }

      // 2) Dorsal Top-Head High-Energy Laser Cannon
      f.headLaserCore.rotation.y = elapsed * 2.4 + i;
      if (dt > 0 && targetShip && bestDistSq <= 104 * 104 && f.headLaserCooldown <= 0) {
        f.headLaserCooldown = isCloseHostile ? 0.56 : 0.96;
        f.firingFlash = 1.0;
        f.root.updateMatrixWorld(true);
        f.headLaserMuzzle.getWorldPosition(_v1);
        f.headLaserTargetPos.copy(targetShip.pos);
        f.headLaserBeamAge = 0.22;
        f.headLaserBeamGroup.visible = true;
        _v2.copy(targetShip.pos).sub(_v1);
        const beamLen = Math.max(0.5, _v2.length());
        _v2.divideScalar(beamLen);
        f.headLaserBeamGroup.position.copy(_v1);
        _q0.setFromUnitVectors(_unitZ, _v2);
        f.headLaserBeamGroup.quaternion.copy(_q0);
        f.headLaserBeamGroup.scale.set(1.35, 1.35, beamLen);

        const laserDmg =
          (320 + curConfig.upgrades.turrets * 65) *
          (isCloseHostile ? 1.5 : 1.0) *
          (targetShip.isMothership ? 1.25 : 1.0);
        bridge.emitCollisionBurst(targetShip.pos, 0.55, 0.92, 1.0, 10, 3.2, 0.34);
        if (bridge.damageFleetShip(targetShip.fleetId, targetShip.shipIndex, laserDmg, targetShip.pos)) {
          bridge.onKill?.(1);
        }
      }

      // 3) 4 Surrounding Radial Plasma Cannons (independently sweep outer-edge & nearby enemies)
      for (let rp = 0; rp < f.radialPods.length; rp++) {
        const pod = f.radialPods[rp];
        pod.cooldown = Math.max(0, pod.cooldown - dt);
        pod.flash = Math.max(0, pod.flash - dt * 4.0);
        let podTarget: FortressShipTarget | null = null;
        let podBestSq = 82 * 82;
        if (allowCombat) {
          // Pick closest hostile to this corner pod (spread fire if multiple threats exist)
          for (let s = 0; s < ships.length; s++) {
            const cand = ships[s];
            if (!isTargetable(cand) || cand.hp <= 0) continue;
            const dSq = cand.pos.distanceToSquared(f.pos);
            if (dSq < podBestSq) {
              if (!podTarget || (cand.isHostile && !podTarget.isHostile) || dSq < podBestSq * 0.92) {
                podBestSq = dSq;
                podTarget = cand;
              }
            }
          }
        }
        if (podTarget) {
          _v0.copy(podTarget.pos).sub(f.pos);
          const worldYaw = Math.atan2(_v0.x, _v0.z);
          pod.yawPivot.rotation.y = worldYaw - f.body.rotation.y;
          const podClose = podTarget.isHostile && podBestSq <= nearThreatRangeSq;
          if (dt > 0 && pod.cooldown <= 0) {
            pod.cooldown = podClose ? 0.56 : 0.95;
            pod.flash = 1.0;
            f.root.updateMatrixWorld(true);
            pod.muzzle.getWorldPosition(_v1);
            bridge.spawnLaserBolt(_v1, podTarget.pos, 0x7dd3fc, 98, 0.58);
            const podDmg =
              (135 + curConfig.upgrades.turrets * 30) *
              (podClose ? 1.4 : 1.0);
            if (bridge.damageFleetShip(podTarget.fleetId, podTarget.shipIndex, podDmg, podTarget.pos)) {
              bridge.onKill?.(1);
            }
          }
        }
        pod.ring.scale.setScalar(1.0 + pod.flash * 0.65);
      }

      const ringScale = 1.0 + f.firingFlash * 0.55;
      for (let m = 0; m < f.muzzleRings.length; m++) {
        f.muzzleRings[m].scale.setScalar(ringScale);
      }
    }

    // Initialize unit positions around fortresses on first frame
    if (!initializedPositions) {
      initializedPositions = true;
      for (let uIdx = 0; uIdx < units.length; uIdx++) {
        const u = units[uIdx];
        getAnchorPoint(u, stationPos, orbitR, elapsed, u.centerPos);
        for (let s = 0; s < u.ships.length; s++) {
          u.ships[s].pos.copy(u.centerPos).add(u.ships[s].localOffset);
          u.ships[s].mesh.position.copy(u.ships[s].pos);
        }
      }
    }

    // 2. Update 3 Strike Fleets & 3 Patrol Squads (auto-sortie vs hostile fleets inside scan zone)
    if (autoSortieLogCooldown > 0 && dt > 0) {
      autoSortieLogCooldown = Math.max(0, autoSortieLogCooldown - dt);
    }
    const scanZoneRadiusSq = radarRadius * radarRadius;
    claimedFleetIdsScratch.clear();
    for (let ci = 0; ci < units.length; ci++) {
      const cu = units[ci];
      if (cu.state === 'attacking' && cu.targetKind === 'fleet' && cu.targetId) {
        claimedFleetIdsScratch.add(cu.targetId);
      }
    }

    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const u = units[uIdx];
      u.anchorFortressIndex = pickLivingFortressIndex(u.anchorFortressIndex);
      const isFleet = u.kind === 'fleet';
      const maxSpeed = isFleet ? 34.0 : 48.0;
      const fireRange = isFleet ? 58.0 : 46.0;
      const salvoDmg = isFleet ? 92 + curConfig.upgrades.turrets * 20 : 46 + curConfig.upgrades.turrets * 10;

      // Determine desired destination & target position
      let hasLiveTarget = false;
      let targetRadius = 4.0;
      _v0.set(0, 0, 0);

      if (u.state === 'attacking' && u.targetId && u.targetKind) {
        if (u.targetKind === 'planet') {
          const pInfo = bridge.getPlanetTargetInfo?.(u.targetId);
          if (pInfo) {
            _v0.copy(pInfo.pos);
            targetRadius = pInfo.radius;
            u.targetLabel = pInfo.label;
            hasLiveTarget = true;
          }
        } else {
          const fInfo = bridge.getFleetTargetInfo?.(u.targetId);
          if (fInfo && fInfo.shipCount > 0) {
            _v0.copy(fInfo.pos);
            targetRadius = 6.5;
            u.targetLabel = fInfo.label;
            hasLiveTarget = true;
          }
        }
        if (!hasLiveTarget) {
          bridge.onLog?.(`${u.label} đã hoàn thành nhiệm vụ và đang quay về pháo đài bay!`, 'success');
          u.state = 'returning';
          u.targetKind = null;
          u.targetId = null;
          u.targetLabel = null;
        }
      }

      // Automatically sortie anchored/returning station fleets against hostile fleets inside the station's scan zone
      if (
        !hasLiveTarget &&
        allowCombat &&
        dt > 0 &&
        (u.state === 'anchored' || u.state === 'returning') &&
        u.ships.some((sh) => sh.alive)
      ) {
        let bestFleetId: string | null = null;
        let bestLabel = 'Hạm đội địch';
        let bestPos: THREE.Vector3 | null = null;
        let bestScoreSq = Infinity;
        for (let ti = 0; ti < ships.length; ti++) {
          const cand = ships[ti];
          if (!isTargetable(cand) || cand.hp <= 0 || cand.fleetId === '__player__') continue;
          const dStationSq = cand.pos.distanceToSquared(stationPos);
          if (dStationSq > scanZoneRadiusSq) continue;
          const fInfo = bridge.getFleetTargetInfo?.(cand.fleetId);
          if (!fInfo || fInfo.shipCount <= 0) continue;
          const alreadyClaimed = claimedFleetIdsScratch.has(cand.fleetId);
          const dUnitSq = cand.pos.distanceToSquared(u.centerPos);
          // Prefer unclaimed enemy fleets first so station forces fan out cleanly across multiple invaders
          const scoreSq = alreadyClaimed ? dUnitSq * 2.4 + 2500 : dUnitSq;
          if (scoreSq < bestScoreSq) {
            bestScoreSq = scoreSq;
            bestFleetId = cand.fleetId;
            bestLabel = fInfo.label || cand.factionName || 'Hạm đội địch';
            bestPos = fInfo.pos;
          }
        }
        if (bestFleetId && bestPos) {
          u.state = 'attacking';
          u.targetKind = 'fleet';
          u.targetId = bestFleetId;
          u.targetLabel = bestLabel;
          _v0.copy(bestPos);
          targetRadius = 6.5;
          hasLiveTarget = true;
          claimedFleetIdsScratch.add(bestFleetId);
          u.distanceToTarget = Math.round(u.centerPos.distanceTo(bestPos));
          if (autoSortieLogCooldown <= 0) {
            autoSortieLogCooldown = 6.0;
            bridge.onLog?.(
              `${u.label} tự động xuất kích tấn công "${bestLabel}" trong vùng quét!`,
              'info',
            );
          }
        }
      }

      getAnchorPoint(u, stationPos, orbitR, elapsed, _v1);

      if (u.state === 'attacking' && hasLiveTarget) {
        u.distanceToTarget = Math.round(u.centerPos.distanceTo(_v0));
        // Stand-off orbit point around target while firing
        _v2.copy(u.centerPos).sub(_v0);
        const curD = _v2.length();
        const standOff = targetRadius + (isFleet ? 26 : 19);
        if (curD <= standOff + 14) {
          u.orbitAngle += dt * (isFleet ? 0.55 : 0.92);
          _v3.set(
            _v0.x + Math.cos(u.orbitAngle) * standOff,
            _v0.y + Math.sin(elapsed * 0.9 + u.index) * (isFleet ? 4.5 : 3.2),
            _v0.z + Math.sin(u.orbitAngle) * standOff,
          );
        } else {
          _v3.copy(_v0);
        }
      } else if (u.state === 'returning') {
        _v3.copy(_v1);
        u.distanceToTarget = Math.round(u.centerPos.distanceTo(_v1));
        if (u.centerPos.distanceTo(_v1) <= 5.5) {
          u.state = 'anchored';
          u.distanceToTarget = 0;
        }
      } else {
        // Anchored at assigned Flying Fortress
        _v3.copy(_v1);
        u.distanceToTarget = 0;
      }

      // Smoothly fly unit formation center toward _v3
      if (dt > 0) {
        _v2.copy(_v3).sub(u.centerPos);
        const distGoal = _v2.length();
        if (distGoal > 0.05) {
          const step = Math.min(distGoal, maxSpeed * dt);
          const lerpK = u.state === 'anchored' ? 1 - Math.exp(-3.6 * dt) : Math.min(1, step / Math.max(distGoal, 0.01));
          u.centerPos.addScaledVector(_v2, lerpK);
          const desiredYaw = Math.atan2(_v2.x, _v2.z);
          let diff = desiredYaw - u.headingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          u.headingYaw += diff * Math.min(1, dt * 4.2);
        }
      }

      _fwd.set(Math.sin(u.headingYaw), 0, Math.cos(u.headingYaw));
      _right.set(Math.cos(u.headingYaw), 0, -Math.sin(u.headingYaw));

      // Place each ship in formation & handle firing
      const boltColor = isFleet ? 0x60a5fa : 0x2dd4bf;
      const boltThick = isFleet ? 0.56 : 0.36;

      for (let s = 0; s < u.ships.length; s++) {
        const sh = u.ships[s];
        if (!sh.alive) {
          sh.mesh.visible = false;
          if (dt > 0) {
            sh.respawnTimer = Math.max(0, sh.respawnTimer - dt);
            if (sh.respawnTimer <= 0) {
              sh.alive = true;
              sh.hp = sh.maxHp;
              sh.targetRef.hp = sh.maxHp;
              sh.pos.copy(_v1).add(sh.localOffset);
              sh.mesh.position.copy(sh.pos);
              sh.mesh.visible = true;
              bridge.triggerShockwave(sh.pos, boltColor, 3.2, 0.35);
            }
          }
          continue;
        }
        sh.mesh.visible = true;
        if (dt > 0 && sh.hp < sh.maxHp && u.state === 'anchored') {
          sh.hp = Math.min(sh.maxHp, sh.hp + sh.maxHp * 0.04 * dt);
        }
        sh.targetRef.hp = sh.hp;
        sh.targetRef.maxHp = sh.maxHp;
        const shFrac = THREE.MathUtils.clamp(sh.hp / Math.max(1, sh.maxHp), 0, 1);
        const isUnitObserved = observedTargetId === `station_${u.kind}:${u.index}`;
        if (isUnitObserved) {
          sh.hpBarBg.visible = true;
          sh.hpBarFill.scale.x = Math.max(0.02, shFrac);
          sh.hpBarFill.position.x = -1.82 * (1 - shFrac);
        } else {
          sh.hpBarBg.visible = false;
        }

        _v2.copy(u.centerPos)
          .addScaledVector(_right, sh.localOffset.x)
          .addScaledVector(_fwd, sh.localOffset.z);
        _v2.y += sh.localOffset.y + Math.sin(elapsed * 2.1 + s * 1.1 + u.index) * 0.18;

        if (dt > 0) {
          sh.vel.copy(_v2).sub(sh.pos).divideScalar(Math.max(dt, 0.008));
          sh.pos.lerp(_v2, 1 - Math.exp(-8.5 * dt));
          sh.fireCooldown = Math.max(0, sh.fireCooldown - dt);
        }
        sh.mesh.position.copy(sh.pos);

        // Orient ship toward target when attacking & in range, else along heading
        if (u.state === 'attacking' && hasLiveTarget && sh.pos.distanceTo(_v0) <= fireRange + targetRadius) {
          _lookMat.lookAt(_v0, sh.pos, _up);
          _q0.setFromRotationMatrix(_lookMat);
          sh.mesh.quaternion.slerp(_q0, Math.min(1, dt * 6));
        } else {
          _q1.setFromAxisAngle(_up, u.headingYaw);
          sh.mesh.quaternion.slerp(_q1, Math.min(1, dt * 5));
        }

        const thrustScale = u.state === 'anchored' ? 0.45 : 1.05 + 0.18 * Math.sin(elapsed * 18 + s);
        for (let p = 0; p < sh.thrusterPlumes.length; p++) {
          sh.thrusterPlumes[p].scale.set(0.75, 0.75, thrustScale);
        }

        // Fire weapons when attacking target OR defending anchored fortress
        if (dt > 0 && sh.fireCooldown <= 0) {
          if (u.state === 'attacking' && hasLiveTarget && u.targetId) {
            const distToTgt = sh.pos.distanceTo(_v0);
            if (distToTgt <= fireRange + targetRadius) {
              sh.fireCooldown = isFleet ? 0.62 : 0.48;
              bridge.spawnLaserBolt(sh.pos, _v0, boltColor, 78, boltThick);
              if (u.targetKind === 'planet') {
                const destroyed = bridge.damagePlanet?.(u.targetId, salvoDmg * (sh.isFlagship ? 1.5 : 1.0), _v0) ?? false;
                if (destroyed) {
                  bridge.onKill?.(1);
                  hasLiveTarget = false;
                  bridge.onLog?.(`${u.label} đã phá hủy hành tinh "${u.targetLabel ?? ''}"!`, 'success');
                  u.state = 'returning';
                  u.targetKind = null;
                  u.targetId = null;
                  u.targetLabel = null;
                }
              } else {
                const res = bridge.damageFleetById?.(
                  u.targetId,
                  salvoDmg * (sh.isFlagship ? 1.7 : 1.0),
                  _v0,
                );
                bridge.onAttackedByStationFleet?.(u.targetId, u.centerPos);
                if (res?.killed) bridge.onKill?.(1);
                if (res && !res.stillAlive) {
                  hasLiveTarget = false;
                  bridge.onLog?.(`${u.label} đã tiêu diệt hạm đội "${u.targetLabel ?? ''}"!`, 'success');
                  u.state = 'returning';
                  u.targetKind = null;
                  u.targetId = null;
                  u.targetLabel = null;
                }
              }
            }
          } else if (u.state === 'anchored' && allowCombat) {
            // Passive defense around the docked Flying Fortress!
            let threat: FortressShipTarget | null = null;
            let tDistSq = 50 * 50;
            for (let ti = 0; ti < ships.length; ti++) {
              const cand = ships[ti];
              if (!isTargetable(cand) || cand.hp <= 0) continue;
              const dSq = cand.pos.distanceToSquared(sh.pos);
              if (dSq < tDistSq) {
                tDistSq = dSq;
                threat = cand;
              }
            }
            if (threat) {
              sh.fireCooldown = isFleet ? 0.78 : 0.6;
              bridge.spawnLaserBolt(sh.pos, threat.pos, boltColor, 76, boltThick);
              bridge.onAttackedByStationFleet?.(threat.fleetId, u.centerPos);
              if (bridge.damageFleetShip(threat.fleetId, threat.shipIndex, salvoDmg * 0.75, threat.pos)) {
                bridge.onKill?.(1);
              }
            }
          }
        }
      }
    }
  };

  const syncAppearance = (accentHex: string, config: PersonalStationConfig) => {
    curConfig = config;
    const acc = accentHex || '#38bdf8';
    accentGlowMat.color.set(acc);
    fPlumeOuterShaderMat.uniforms.uColorOuter.value.set(0x0284c7).lerp(accentGlowMat.color, 0.62);
    fPlumeHaloShaderMat.uniforms.uColorOuter.value.set(0x38bdf8).lerp(accentGlowMat.color, 0.62);
    fPlumeCoreShaderMat.uniforms.uColorMid.value.set(0x67e8f9).lerp(accentGlowMat.color, 0.45);
    fShockRingMat.color.set(0x7dd3fc).lerp(accentGlowMat.color, 0.55);
    headLaserBeamOuterMat.color.set(0x38bdf8).lerp(accentGlowMat.color, 0.45);
    const nextMax = computeFortressMaxHp(config);
    for (let i = 0; i < fortresses.length; i++) {
      const f = fortresses[i];
      const frac = f.maxHp > 0 ? f.hp / f.maxHp : 1;
      f.maxHp = nextMax;
      if (f.alive) {
        f.hp = Math.min(nextMax, frac * nextMax);
      }
      f.shieldMat.uniforms.uColor.value.set(0x38bdf8).lerp(accentGlowMat.color, 0.48);
      f.shieldRimMat.color.set(0x7dd3fc).lerp(accentGlowMat.color, 0.45);
      f.hitRef.maxHp = nextMax;
      f.hitRef.hp = f.hp;
    }
  };

  const dispatchUnit = (
    kind: StationUnitKind,
    index: number,
    targetKind: StationUnitTargetKind,
    targetId: string,
    targetLabel: string,
  ): boolean => {
    const unit = units.find((u) => u.kind === kind && u.index === index);
    if (!unit) return false;
    unit.state = 'attacking';
    unit.targetKind = targetKind;
    unit.targetId = targetId;
    unit.targetLabel = targetLabel;
    bridge.onLog?.(`${unit.label} xuất kích tấn công "${targetLabel}"!`, 'info');
    return true;
  };

  const recallUnit = (kind: StationUnitKind, index: number): boolean => {
    const unit = units.find((u) => u.kind === kind && u.index === index);
    if (!unit) return false;
    if (unit.state === 'anchored') return false;
    unit.state = 'returning';
    unit.targetKind = null;
    unit.targetId = null;
    unit.targetLabel = null;
    bridge.onLog?.(`${unit.label} đang quay về neo tại PĐB-${unit.anchorFortressIndex + 1}.`, 'info');
    return true;
  };

  const recallAllUnits = () => {
    let count = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.state !== 'anchored') {
        u.state = 'returning';
        u.targetKind = null;
        u.targetId = null;
        u.targetLabel = null;
        count++;
      }
    }
    if (count > 0) bridge.onLog?.(`Đã thu hồi ${count} hạm đội/tổ đội về các pháo đài bay.`, 'info');
  };

  const rebuildFortresses = () => {
    let rebuilt = 0;
    for (let i = 0; i < fortresses.length; i++) {
      const f = fortresses[i];
      if (!f.alive || f.hp < f.maxHp) {
        f.alive = true;
        f.hp = f.maxHp;
        f.hitRef.hp = f.maxHp;
        f.rebuildTimer = 0;
        f.root.visible = true;
        rebuilt++;
      }
    }
    if (rebuilt > 0) {
      bridge.onLog?.(`Đã khôi phục/sửa chữa toàn bộ ${rebuilt} pháo đài bay!`, 'success');
    }
  };

  const applyDamageToFortress = (
    index: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ): boolean => {
    const f = fortresses[index];
    if (!f || !f.alive || amount <= 0) return false;
    // 3 orbiting energy shields absorb 30% of incoming damage and flare brightly!
    f.shieldFlash = 1.0;
    const mitigated = amount * 0.7;
    f.hp -= mitigated;
    f.hitRef.hp = Math.max(0, f.hp);
    bridge.emitCollisionBurst(hitPos, 0.35, 0.85, 1.0, 9, 2.9, 0.32);
    if (f.hp <= 0) {
      f.hp = 0;
      f.alive = false;
      f.rebuildTimer = FORTRESS_REBUILD_DURATION;
      f.root.visible = false;
      f.headLaserBeamGroup.visible = false;
      f.headLaserBeamAge = 0;
      f.hitRef.hp = 0;
      bridge.triggerExplosion(f.pos, 1.9, 0x38bdf8);
      bridge.triggerShockwave(f.pos, 0x38bdf8, 12.5, 0.72);
      bridge.onLog?.(
        `Pháo đài bay PĐB-${f.index + 1} bị phá hủy${sourceLabel ? ` bởi ${sourceLabel}` : ''}! (Tái tạo sau ${FORTRESS_REBUILD_DURATION}s)`,
        'alert',
      );
      return true;
    }
    return false;
  };

  const applySplashDamage = (
    center: THREE.Vector3,
    radius: number,
    damage: number,
    sourceLabel?: string,
  ): number => {
    let destroyedCount = 0;
    for (let i = 0; i < fortresses.length; i++) {
      const f = fortresses[i];
      if (!f.alive) continue;
      const hitR = radius + FORTRESS_HIT_RADIUS;
      const dSq = f.pos.distanceToSquared(center);
      if (dSq <= hitR * hitR) {
        const falloff = Math.max(0.25, 1 - Math.sqrt(dSq) / Math.max(hitR, 1));
        if (applyDamageToFortress(i, damage * falloff, f.pos, sourceLabel)) {
          destroyedCount++;
        }
      }
    }
    return destroyedCount;
  };

  const setVisible = (visible: boolean) => {
    rootGroup.visible = visible;
  };

  const getAliveFortresses = (): ReadonlyArray<StationFortressHitRef> => {
    aliveRefsScratch.length = 0;
    if (!rootGroup.visible) return aliveRefsScratch;
    for (let i = 0; i < fortresses.length; i++) {
      if (fortresses[i].alive) aliveRefsScratch.push(fortresses[i].hitRef);
    }
    return aliveRefsScratch;
  };

  const getAliveUnitShips = (): ReadonlyArray<StationFleetShipTargetRef> => {
    aliveUnitShipsScratch.length = 0;
    if (!rootGroup.visible) return aliveUnitShipsScratch;
    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const u = units[uIdx];
      for (let s = 0; s < u.ships.length; s++) {
        if (u.ships[s].alive) aliveUnitShipsScratch.push(u.ships[s].targetRef);
      }
    }
    return aliveUnitShipsScratch;
  };

  const applyDamageToUnitShip = (
    kind: StationUnitKind,
    unitIndex: number,
    shipIndex: number,
    amount: number,
    hitPos: THREE.Vector3,
    sourceLabel?: string,
  ): boolean => {
    const u = units.find((item) => item.kind === kind && item.index === unitIndex);
    if (!u) return false;
    const sh = u.ships[shipIndex];
    if (!sh || !sh.alive || amount <= 0) return false;
    sh.hp -= amount;
    sh.targetRef.hp = Math.max(0, sh.hp);
    bridge.emitCollisionBurst(hitPos, 0.35, 0.8, 1.0, 6, 2.2, 0.24);
    if (sh.hp <= 0) {
      sh.hp = 0;
      sh.alive = false;
      sh.targetRef.hp = 0;
      sh.respawnTimer = 22.0;
      sh.mesh.visible = false;
      bridge.triggerExplosion(sh.pos, sh.isFlagship ? 1.1 : 0.72, kind === 'fleet' ? 0x60a5fa : 0x2dd4bf);
      bridge.onLog?.(
        `Một tàu thuộc ${u.label} bị bắn hạ${sourceLabel ? ` bởi ${sourceLabel}` : ''}! (Tái tạo sau 22s)`,
        'warn',
      );
      return true;
    }
    return false;
  };

  const getFortressTelemetry = (): StationFortressTelemetry[] =>
    fortresses.map((f) => ({
      index: f.index,
      label: `PĐB-${f.index + 1}`,
      alive: f.alive,
      hp: Math.round(f.hp),
      maxHp: Math.round(f.maxHp),
      rebuildProgress: f.alive ? 1 : Math.max(0, Math.min(1, 1 - f.rebuildTimer / FORTRESS_REBUILD_DURATION)),
      dockedCount: units.filter((u) => u.state === 'anchored' && u.anchorFortressIndex === f.index).length,
      firing: f.firingFlash > 0.15,
    }));

  const toUnitTel = (u: DispatchUnit): StationDispatchUnitTelemetry => ({
    kind: u.kind,
    index: u.index,
    label: u.label,
    state: u.state,
    shipCount: u.ships.length,
    anchorFortressIndex: u.anchorFortressIndex,
    targetKind: u.targetKind,
    targetId: u.targetId,
    targetLabel: u.targetLabel,
    distanceToTarget: u.distanceToTarget,
  });

  const getStrikeFleetTelemetry = (): StationDispatchUnitTelemetry[] =>
    units.filter((u) => u.kind === 'fleet').map(toUnitTel);

  const getPatrolSquadTelemetry = (): StationDispatchUnitTelemetry[] =>
    units.filter((u) => u.kind === 'patrol').map(toUnitTel);

  const getFortressWorldPos = (index: number, out: THREE.Vector3): boolean => {
    const f = fortresses[index];
    if (!f) return false;
    out.copy(f.pos);
    return true;
  };

  const getUnitWorldPos = (kind: StationUnitKind, index: number, out: THREE.Vector3): boolean => {
    const u = units.find((item) => item.kind === kind && item.index === index);
    if (!u) return false;
    out.copy(u.centerPos);
    return true;
  };

  const dispose = () => {
    scene.remove(rootGroup);
    detailTex.dispose();
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  };

  return {
    update,
    syncAppearance,
    dispatchUnit,
    recallUnit,
    recallAllUnits,
    rebuildFortresses,
    applyDamageToFortress,
    applySplashDamage,
    getAliveFortresses,
    getAliveUnitShips,
    applyDamageToUnitShip,
    setVisible,
    getFortressTelemetry,
    getStrikeFleetTelemetry,
    getPatrolSquadTelemetry,
    getFortressWorldPos,
    getUnitWorldPos,
    dispose,
  };
}
