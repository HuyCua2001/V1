import * as THREE from 'three';
import {
  addConduitPipe,
  addDockingAirlockModule,
  addDockingCollarRing,
  addRadiatorFinBank,
  addSensorMastCluster,
  addStructuralStrut,
  addSurfaceGreebleCluster,
  addTrussRingBridge,
} from './stationDetailKit';
import type {
  StationEngineSkinId,
  StationPartStyleId,
  StationShieldDroneSkinId,
} from './stationTypes';

export interface StationAppearanceVariantMaterials {
  hullMat: THREE.Material;
  armorMat: THREE.Material;
  trimMat: THREE.Material;
  frameMat: THREE.Material;
  glowMat: THREE.Material;
  glassMat: THREE.Material;
  hangarMat: THREE.Material;
  thrusterMat: THREE.Material;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}

export interface VariantRotatingItem {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
  phase: number;
}

export interface EngineSkinRig {
  group: THREE.Group;
  plumes: THREE.Mesh[];
  baseScales: THREE.Vector3[];
  pushDirs: THREE.Vector3[];
}

export interface StationAppearanceVariantsHandle {
  hullVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group>;
  wingVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group>;
  spireVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group>;
  engineVariants: Record<Exclude<StationEngineSkinId, 'default'>, EngineSkinRig>;
  rotating: VariantRotatingItem[];
}

export function buildStationAppearanceVariants(
  structureRoot: THREE.Group,
  mats: StationAppearanceVariantMaterials,
): StationAppearanceVariantsHandle {
  const { hullMat, armorMat, trimMat, frameMat, glowMat, glassMat, hangarMat, thrusterMat, trackGeo } = mats;

  const boxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const hexGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 6));
  const octGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 8));
  const cyl12Geo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 12));
  const cyl16Geo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 16));
  const cone4Geo = trackGeo(new THREE.ConeGeometry(1, 1, 4));
  const cone6Geo = trackGeo(new THREE.ConeGeometry(1, 1, 6));
  const sphereGeo = trackGeo(new THREE.SphereGeometry(1, 18, 12));
  const octaGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const torusThinGeo = trackGeo(new THREE.TorusGeometry(1, 0.045, 8, 48));
  const torusMedGeo = trackGeo(new THREE.TorusGeometry(1, 0.08, 10, 48));
  const plumeGeo = trackGeo(new THREE.ConeGeometry(0.45, 1.0, 10, 1, true));
  plumeGeo.rotateX(-Math.PI / 2);
  plumeGeo.translate(0, 0, -0.5);

  const rotating: VariantRotatingItem[] = [];

  const addBox = (
    p: THREE.Object3D,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(boxGeo, m);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    p.add(mesh);
    return mesh;
  };

  const addCyl = (
    p: THREE.Object3D,
    geo: THREE.BufferGeometry,
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.set(r, h, r);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    p.add(mesh);
    return mesh;
  };

  const makeGroup = (): THREE.Group => {
    const g = new THREE.Group();
    g.visible = false;
    structureRoot.add(g);
    return g;
  };

  // =========================================================================
  // 1. 5 MODULAR HULL STYLES (style_1 .. style_5) — richly connected & plated
  // =========================================================================
  const hullVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group> = {
    style_1: makeGroup(), // Lục giác Aegis
    style_2: makeGroup(), // Đa tầng Hoàng gia
    style_3: makeGroup(), // Khối Đột kích
    style_4: makeGroup(), // Vỏ Cầu Lượng tử
    style_5: makeGroup(), // Khung X-Core
  };

  // style_1: Lục giác Aegis — layered armored hexagonal fortress with buttressed bastions, vents & conduits
  {
    const g = hullVariants.style_1;
    addCyl(g, hexGeo, 9.6, 2.25, 0, 0, 0, armorMat);
    addCyl(g, hexGeo, 8.2, 3.45, 0, 0, 0, hullMat);
    addCyl(g, hexGeo, 6.45, 4.45, 0, 0.2, 0, frameMat);
    addDockingCollarRing(g, 6.65, 0.48, 6, 2.25, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    addDockingCollarRing(g, 6.65, 0.48, 6, -1.95, armorMat, trimMat, hexGeo, boxGeo);
    addCyl(g, hexGeo, 9.8, 0.2, 0, 0.62, 0, glowMat);
    addCyl(g, hexGeo, 9.8, 0.2, 0, -0.62, 0, glowMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Group();
      b.rotation.y = a;
      // Stepped corner bastion welded into main hex hull with collar & gusset struts
      addBox(b, 2.8, 3.7, 2.45, 8.95, 0, 0, armorMat);
      addBox(b, 1.0, 4.05, 2.85, 7.75, 0, 0, trimMat);
      addBox(b, 3.25, 0.45, 2.7, 9.1, 1.75, 0, hullMat);
      addBox(b, 3.25, 0.45, 2.7, 9.1, -1.75, 0, hullMat);
      addBox(b, 0.42, 3.05, 1.6, 10.35, 0, 0, trimMat);
      addBox(b, 0.16, 2.2, 0.28, 10.58, 0, 0.56, glowMat);
      addBox(b, 0.16, 2.2, 0.28, 10.58, 0, -0.56, glowMat);
      addRadiatorFinBank(b, 1.75, 1.05, 0.34, 5, 9.15, 0.85, 1.32, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(b, 1.75, 1.05, 0.34, 5, 9.15, 0.85, -1.32, frameMat, trimMat, boxGeo);
      addStructuralStrut(b, new THREE.Vector3(7.9, 1.75, 0.9), new THREE.Vector3(5.8, 2.45, 0.9), 0.3, frameMat, trimMat, boxGeo);
      addStructuralStrut(b, new THREE.Vector3(7.9, -1.75, -0.9), new THREE.Vector3(5.8, -2.35, -0.9), 0.3, frameMat, trimMat, boxGeo);
      // Connecting armored perimeter bridge plate between adjacent bastions
      addConduitPipe(b, new THREE.Vector3(8.5, 0, 1.25), new THREE.Vector3(4.3, 0, 7.35), 0.16, trimMat, frameMat, cyl12Geo);
      addDockingAirlockModule(b, 10.45, 0, 0, 0.56, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      if (i % 2 === 0) {
        addSurfaceGreebleCluster(b, 8.95, 1.98, 0, 0.62, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      }
      g.add(b);
    }
    addTrussRingBridge(g, 8.65, -2.05, 6, 0.24, frameMat, trimMat, boxGeo, glowMat);
  }

  // style_2: Đa tầng Hoàng gia — grand stepped octagonal citadel with buttressed colonnade & viewport bands
  {
    const g = hullVariants.style_2;
    addCyl(g, octGeo, 10.9, 1.25, 0, -1.6, 0, armorMat);
    addCyl(g, octGeo, 9.3, 1.55, 0, -0.4, 0, hullMat);
    addCyl(g, octGeo, 7.7, 1.65, 0, 1.0, 0, armorMat);
    addCyl(g, octGeo, 6.2, 1.55, 0, 2.35, 0, hullMat);
    addCyl(g, octGeo, 9.0, 0.42, 0, 0.35, 0, glassMat);
    addCyl(g, octGeo, 7.45, 0.32, 0, 1.78, 0, glassMat);
    addDockingCollarRing(g, 11.05, 0.36, 8, -1.0, frameMat, trimMat, octGeo, boxGeo, glowMat);
    addDockingCollarRing(g, 7.85, 0.28, 8, 1.72, armorMat, trimMat, octGeo, boxGeo, glowMat);
    addDockingCollarRing(g, 6.35, 0.3, 8, 3.05, armorMat, trimMat, octGeo, boxGeo);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Group();
      p.rotation.y = a;
      // Buttressed fluted column anchored top & bottom with collar caps
      addCyl(p, octGeo, 0.48, 4.9, 8.75, 0.38, 0, trimMat);
      addBox(p, 1.25, 0.52, 1.15, 8.4, -1.85, 0, armorMat);
      addBox(p, 1.05, 0.42, 0.96, 8.35, 2.6, 0, armorMat);
      addCyl(p, octaGeo, 0.32, 0.56, 8.75, 3.02, 0, glowMat);
      addStructuralStrut(p, new THREE.Vector3(8.5, 2.3, 0), new THREE.Vector3(6.1, 2.75, 0), 0.34, frameMat, trimMat, boxGeo, glowMat);
      addStructuralStrut(p, new THREE.Vector3(8.5, -1.65, 0), new THREE.Vector3(10.65, -1.35, 0), 0.32, frameMat, trimMat, boxGeo);
      // Viewport mullions & flanking louver panels
      addBox(p, 0.16, 0.54, 0.22, 8.95, 0.35, 1.65, trimMat);
      addRadiatorFinBank(p, 0.28, 0.85, 1.8, 4, 9.35, -0.45, 0, frameMat, trimMat, boxGeo);
      if (i % 2 === 0) {
        addDockingAirlockModule(p, 10.85, -1.6, 0, 0.54, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      }
      g.add(p);
    }
    addTrussRingBridge(g, 9.95, -1.1, 8, 0.22, frameMat, trimMat, boxGeo, glowMat);
  }

  // style_3: Khối Đột kích — angular brutalist armored bunker hull with sloped glacis, ribs & blast doors
  {
    const g = hullVariants.style_3;
    addBox(g, 15.4, 3.6, 11.4, 0, 0, 0, armorMat);
    addBox(g, 11.4, 3.6, 15.4, 0, 0, 0, hullMat);
    addBox(g, 14.0, 4.7, 14.0, 0, -0.15, 0, frameMat);
    addBox(g, 14.4, 0.38, 14.4, 0, 2.25, 0, trimMat);
    addBox(g, 14.4, 0.38, 14.4, 0, -2.5, 0, trimMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const side = new THREE.Group();
      side.rotation.y = a;
      // Heavy sloped glacis shield bolted with vertical ribs & recessed glow slit
      addBox(side, 2.75, 4.35, 8.5, 8.85, 0.1, 0, armorMat, 0, 0, -0.26);
      addBox(side, 0.45, 3.7, 7.6, 10.22, 0.1, 0, trimMat, 0, 0, -0.26);
      addBox(side, 0.18, 0.34, 6.8, 10.42, 0.25, 0, glowMat, 0, 0, -0.26);
      for (const sz of [-2.8, 0, 2.8]) {
        addBox(side, 0.65, 4.45, 0.65, 9.75, 0.1, sz, frameMat, 0, 0, -0.26);
      }
      addStructuralStrut(side, new THREE.Vector3(8.0, 1.9, 2.4), new THREE.Vector3(5.8, 2.35, 2.4), 0.36, frameMat, trimMat, boxGeo);
      addStructuralStrut(side, new THREE.Vector3(8.0, 1.9, -2.4), new THREE.Vector3(5.8, 2.35, -2.4), 0.36, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(side, 0.36, 1.15, 2.8, 6, 7.35, 1.65, 0, frameMat, trimMat, boxGeo, 0, 0, 0);
      addSurfaceGreebleCluster(side, 6.8, 2.42, -2.6, 0.65, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      addDockingAirlockModule(side, 10.25, -0.65, 0, 0.62, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      addSensorMastCluster(side, 2.1, 6.2, 2.3, 3.6, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphereGeo);
      g.add(side);
    }
    addTrussRingBridge(g, 10.1, -2.35, 8, 0.26, frameMat, trimMat, boxGeo, glowMat);
  }

  // style_4: Vỏ Cầu Lượng tử — geodesic spherical containment hull with meridian ribs & polar collar clamps
  {
    const g = hullVariants.style_4;
    const body = new THREE.Mesh(sphereGeo, hullMat);
    body.scale.set(7.45, 5.85, 7.45);
    g.add(body);
    const bandA = new THREE.Mesh(torusMedGeo, armorMat);
    bandA.rotation.x = Math.PI / 2;
    bandA.scale.set(7.78, 7.78, 5.4);
    g.add(bandA);
    const bandB = new THREE.Mesh(torusMedGeo, trimMat);
    bandB.scale.set(7.65, 7.65, 2.9);
    g.add(bandB);
    const bandC = new THREE.Mesh(torusMedGeo, trimMat);
    bandC.rotation.y = Math.PI / 2;
    bandC.scale.set(7.65, 7.65, 2.9);
    g.add(bandC);
    const slit = new THREE.Mesh(torusThinGeo, glowMat);
    slit.rotation.x = Math.PI / 2;
    slit.scale.set(8.05, 8.05, 3.2);
    g.add(slit);
    addDockingCollarRing(g, 3.85, 0.65, 8, 5.35, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    addDockingCollarRing(g, 3.85, 0.65, 8, -5.35, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Group();
      p.rotation.y = a;
      // Clamped armor carapace plates strapped across equator & angled conduits to polar ring
      addBox(p, 1.35, 2.2, 2.25, 7.25, 0.15, 0, armorMat, 0, 0, 0.12);
      addBox(p, 0.42, 1.45, 1.6, 8.02, 0.15, 0, trimMat, 0, 0, 0.12);
      addBox(p, 0.16, 0.85, 0.9, 8.22, 0.15, 0, glassMat, 0, 0, 0.12);
      addConduitPipe(p, new THREE.Vector3(6.6, 1.6, 0), new THREE.Vector3(3.6, 5.25, 0), 0.18, trimMat, frameMat, cyl12Geo);
      addConduitPipe(p, new THREE.Vector3(6.6, -1.6, 0), new THREE.Vector3(3.6, -5.25, 0), 0.18, trimMat, frameMat, cyl12Geo);
      if (i % 2 === 0) {
        addDockingAirlockModule(p, 8.2, 0.15, 0, 0.56, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      }
      g.add(p);
    }
    addTrussRingBridge(g, 8.25, 0, 8, 0.2, frameMat, trimMat, boxGeo, glowMat);
  }

  // style_5: Khung X-Core — heavy industrial open truss bulkhead chassis with cross-bracing & storage pods
  {
    const g = hullVariants.style_5;
    addCyl(g, cyl16Geo, 4.45, 5.9, 0, 0, 0, armorMat);
    addDockingCollarRing(g, 4.8, 0.48, 8, 2.7, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    addDockingCollarRing(g, 4.8, 0.48, 8, -2.7, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const arm = new THREE.Group();
      arm.rotation.y = a;
      addStructuralStrut(arm, new THREE.Vector3(2.8, 1.45, 0), new THREE.Vector3(9.4, 1.45, 0), 1.02, frameMat, trimMat, boxGeo, glowMat);
      addStructuralStrut(arm, new THREE.Vector3(2.8, -1.45, 0), new THREE.Vector3(9.4, -1.45, 0), 1.02, frameMat, trimMat, boxGeo);
      // Diagonal truss X-brace linking upper and lower girders
      addStructuralStrut(arm, new THREE.Vector3(3.6, 1.4, 0), new THREE.Vector3(6.8, -1.4, 0), 0.34, frameMat, trimMat, boxGeo);
      addStructuralStrut(arm, new THREE.Vector3(3.6, -1.4, 0), new THREE.Vector3(6.8, 1.4, 0), 0.34, frameMat, trimMat, boxGeo);
      // Armored outer bulkhead bastion pod
      addBox(arm, 3.65, 4.75, 3.65, 8.95, 0, 0, hullMat);
      addBox(arm, 4.15, 0.56, 4.15, 8.95, 2.38, 0, trimMat);
      addBox(arm, 4.15, 0.56, 4.15, 8.95, -2.38, 0, armorMat);
      addBox(arm, 0.24, 3.9, 0.54, 10.82, 0, 0, glowMat);
      addRadiatorFinBank(arm, 2.4, 1.25, 0.36, 6, 8.95, 0, 1.92, frameMat, trimMat, boxGeo);
      addRadiatorFinBank(arm, 2.4, 1.25, 0.36, 6, 8.95, 0, -1.92, frameMat, trimMat, boxGeo);
      // Pressurized perimeter tie pipe linking adjacent arm pods
      addConduitPipe(arm, new THREE.Vector3(8.5, 1.5, 1.8), new THREE.Vector3(1.8, 1.5, 8.5), 0.17, trimMat, frameMat, cyl12Geo);
      addConduitPipe(arm, new THREE.Vector3(8.5, -1.5, 1.8), new THREE.Vector3(1.8, -1.5, 8.5), 0.17, trimMat, frameMat, cyl12Geo);
      addSurfaceGreebleCluster(arm, 8.95, 2.66, 0, 0.68, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      addDockingAirlockModule(arm, 10.85, 0, 0, 0.64, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(arm);
    }
    addTrussRingBridge(g, 7.65, 0, 8, 0.24, frameMat, trimMat, boxGeo, glowMat);
    const coreBand = new THREE.Mesh(torusThinGeo, hangarMat);
    coreBand.rotation.x = Math.PI / 2;
    coreBand.scale.set(5.45, 5.45, 3.6);
    g.add(coreBand);
  }

  // =========================================================================
  // 2. 5 MODULAR WING / RING STYLES (style_1 .. style_5) — solidly anchored!
  // =========================================================================
  const wingVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group> = {
    style_1: makeGroup(), // Vành Đôi Xoay
    style_2: makeGroup(), // Cánh Quạt Chiến thuật
    style_3: makeGroup(), // Chữ Thập Vươn dài
    style_4: makeGroup(), // Lưỡi Hái Khí động
    style_5: makeGroup(), // Lồng Vành Đồng tâm
  };

  // style_1: Vành Đôi Xoay — counter-rotating dual orbital rings with real connecting spoke trusses & hub collars
  {
    const g = wingVariants.style_1;
    // Stationary structural bearing hub connecting hull core to both rotating rings
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      addStructuralStrut(
        g,
        new THREE.Vector3(Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5),
        new THREE.Vector3(Math.cos(a) * 12.1, 0, Math.sin(a) * 12.1),
        0.54,
        frameMat,
        trimMat,
        boxGeo,
      );
    }

    const rA = new THREE.Group();
    const ringA = new THREE.Mesh(torusMedGeo, armorMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.scale.set(12.2, 12.2, 4.8);
    rA.add(ringA);
    const ringATrim = new THREE.Mesh(torusThinGeo, trimMat);
    ringATrim.rotation.x = Math.PI / 2;
    ringATrim.scale.set(11.35, 11.35, 2.8);
    rA.add(ringATrim);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(rA, 1.55, 0.96, 2.25, Math.cos(a) * 12.2, 0, Math.sin(a) * 12.2, hullMat, 0, -a, 0);
      addBox(rA, 1.85, 0.24, 2.45, Math.cos(a) * 12.2, 0.48, Math.sin(a) * 12.2, trimMat, 0, -a, 0);
      addBox(rA, 0.28, 0.36, 1.35, Math.cos(a) * 13.08, 0, Math.sin(a) * 13.08, glowMat, 0, -a, 0);
      // Connecting bearing clamps reaching inward to stationary frame rail
      addStructuralStrut(
        rA,
        new THREE.Vector3(Math.cos(a) * 11.35, 0, Math.sin(a) * 11.35),
        new THREE.Vector3(Math.cos(a) * 12.1, 0, Math.sin(a) * 12.1),
        0.34,
        frameMat,
        trimMat,
        boxGeo,
      );
    }
    g.add(rA);
    rotating.push({ obj: rA, axis: 'y', speed: 0.22, phase: 0 });

    const rB = new THREE.Group();
    const ringB = new THREE.Mesh(torusThinGeo, trimMat);
    ringB.rotation.x = Math.PI / 2;
    ringB.scale.set(14.1, 14.1, 3.1);
    rB.add(ringB);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      addBox(rB, 0.85, 0.62, 1.9, sx * 14.1, 0.25, sz * 14.1, armorMat, 0, -a, 0);
      addBox(rB, 0.28, 0.32, 1.35, sx * 14.62, 0.25, sz * 14.62, glowMat, 0, -a, 0);
      // Radial strut tying outer ring cleanly onto ring hub carrier (radius 11.45)
      addStructuralStrut(
        rB,
        new THREE.Vector3(sx * 11.45, 0.15, sz * 11.45),
        new THREE.Vector3(sx * 13.8, 0.22, sz * 13.8),
        0.32,
        frameMat,
        trimMat,
        boxGeo,
        glowMat,
      );
    }
    g.add(rB);
    rotating.push({ obj: rB, axis: 'y', speed: -0.34, phase: 0.5 });
  }

  // style_2: Cánh Quạt Chiến thuật — 4 broad swept armored turbine blades anchored by heavy root pylons & bracing
  {
    const g = wingVariants.style_2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const w = new THREE.Group();
      w.rotation.y = a;
      // Flanged root housing anchored into central hull
      addBox(w, 3.8, 1.65, 2.25, 7.6, 0, 0, frameMat);
      addBox(w, 1.15, 2.05, 2.75, 6.1, 0, 0, trimMat);
      // Primary swept blade + stepped dorsal armor plate + glowing leading edge
      addBox(w, 7.9, 0.62, 4.6, 11.6, 0.35, 0.4, hullMat, 0.22, 0.12, 0.08);
      addBox(w, 6.5, 0.38, 2.75, 12.35, 0.76, -0.2, armorMat, 0.22, 0.12, 0.08);
      addBox(w, 7.5, 0.16, 0.28, 11.7, 0.58, 2.72, glowMat, 0.22, 0.12, 0.08);
      // Tip winglet cap & structural ribs
      addBox(w, 0.52, 1.45, 4.2, 15.65, 0.62, 0.4, trimMat, 0.22, 0.12, 0.08);
      addRadiatorFinBank(w, 3.4, 0.42, 1.5, 7, 11.6, 0.92, -0.8, frameMat, trimMat, boxGeo, 0.22, 0.12, 0.08);
      addStructuralStrut(w, new THREE.Vector3(6.6, -0.65, 0.8), new THREE.Vector3(10.8, 0.22, 1.6), 0.34, frameMat, trimMat, boxGeo);
      addStructuralStrut(w, new THREE.Vector3(6.6, -0.65, -0.8), new THREE.Vector3(10.8, 0.22, -1.2), 0.34, frameMat, trimMat, boxGeo);
      g.add(w);
    }
  }

  // style_3: Chữ Thập Vươn dài — 4 heavy extended cruciform tactical arms with trusses, collars & hammerheads
  {
    const g = wingVariants.style_3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Group();
      arm.rotation.y = a;
      addBox(arm, 8.6, 1.55, 2.5, 11.8, 0, 0, armorMat);
      addBox(arm, 7.6, 0.68, 3.5, 12.0, 0.52, 0, hullMat);
      addBox(arm, 0.95, 2.15, 3.85, 7.8, 0.12, 0, trimMat);
      addBox(arm, 0.9, 2.1, 3.8, 12.8, 0.12, 0, trimMat);
      addBox(arm, 2.55, 2.55, 4.9, 15.7, 0.2, 0, trimMat);
      addBox(arm, 2.15, 2.95, 3.3, 15.85, 0.2, 0, armorMat);
      addBox(arm, 0.24, 1.95, 4.1, 17.08, 0.2, 0, glowMat);
      addBox(arm, 6.9, 0.2, 0.26, 11.6, 0.95, 1.82, hangarMat);
      addBox(arm, 6.9, 0.2, 0.26, 11.6, 0.95, -1.82, hangarMat);
      addStructuralStrut(arm, new THREE.Vector3(7.4, -0.75, 1.1), new THREE.Vector3(14.8, -0.4, 2.0), 0.34, frameMat, trimMat, boxGeo);
      addStructuralStrut(arm, new THREE.Vector3(7.4, -0.75, -1.1), new THREE.Vector3(14.8, -0.4, -2.0), 0.34, frameMat, trimMat, boxGeo);
      addConduitPipe(arm, new THREE.Vector3(7.8, 0.98, 0.72), new THREE.Vector3(15.2, 0.98, 0.72), 0.13, trimMat, frameMat, cyl12Geo);
      addConduitPipe(arm, new THREE.Vector3(7.8, 0.98, -0.72), new THREE.Vector3(15.2, 0.98, -0.72), 0.13, trimMat, frameMat, cyl12Geo);
      addSensorMastCluster(arm, 1.65, 15.7, 1.65, 0, frameMat, trimMat, glowMat, cyl12Geo, boxGeo, sphereGeo);
      addSurfaceGreebleCluster(arm, 11.4, 0.88, 0, 0.72, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
      addDockingAirlockModule(arm, 17.02, 0.2, 1.45, 0.56, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      addDockingAirlockModule(arm, 17.02, 0.2, -1.45, 0.56, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
      g.add(arm);
    }
  }

  // style_4: Lưỡi Hái Khí động — 6 forward-swept crescent blades with pylon joints & bracing struts
  {
    const g = wingVariants.style_4;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Group();
      blade.rotation.y = a;
      // Solid hub collar & primary pylon
      addBox(blade, 2.2, 1.15, 1.35, 7.6, 0.2, 0.1, frameMat);
      addBox(blade, 5.6, 0.48, 2.35, 10.6, 0.4, 1.1, hullMat, 0.18, -0.45, -0.15);
      // Articulated elbow joint collar connecting inner & outer scythe segments
      addCyl(blade, octGeo, 0.88, 0.96, 12.15, 0.08, 2.02, trimMat);
      addBox(blade, 4.95, 0.38, 1.42, 13.45, -0.35, 3.12, armorMat, -0.14, -0.82, -0.2);
      addBox(blade, 4.75, 0.14, 0.24, 13.25, -0.1, 3.78, glowMat, -0.14, -0.82, -0.2);
      addStructuralStrut(blade, new THREE.Vector3(6.8, -0.35, -0.1), new THREE.Vector3(11.8, -0.05, 1.85), 0.28, frameMat, trimMat, boxGeo);
      g.add(blade);
    }
  }

  // style_5: Lồng Vành Đồng tâm — 3 gimbaled concentric stabilizer rings anchored with axle trunnions
  {
    const g = wingVariants.style_5;
    // Fixed equatorial bearing bridge supporting the outer gimbal axles
    for (const sx of [-1, 1]) {
      addStructuralStrut(
        g,
        new THREE.Vector3(sx * 5.2, 0, 0),
        new THREE.Vector3(sx * 14.3, 0, 0),
        0.54,
        frameMat,
        trimMat,
        boxGeo,
      );
      addCyl(g, octGeo, 0.85, 0.95, sx * 14.3, 0, 0, trimMat, 0, 0, Math.PI / 2);
    }
    const mk = (
      r: number,
      tube: number,
      mat: THREE.Material,
      tx: number,
      tz: number,
      spd: number,
      axis: 'x' | 'y' | 'z',
    ) => {
      const h = new THREE.Group();
      h.rotation.set(tx, 0, tz);
      const t = new THREE.Mesh(torusMedGeo, mat);
      t.scale.set(r, r, tube);
      h.add(t);
      const gRim = new THREE.Mesh(torusThinGeo, glowMat);
      gRim.scale.set(r * 1.02, r * 1.02, 1.5);
      h.add(gRim);
      // Bearing clamp collars & trunnion pins linking ring to hub
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addBox(h, 0.95, 0.95, 1.45, Math.cos(a) * r, Math.sin(a) * r, 0, trimMat, 0, 0, a);
      }
      g.add(h);
      rotating.push({ obj: h, axis, speed: spd, phase: tx });
    };
    mk(11.6, 3.8, armorMat, Math.PI * 0.36, 0.25, 0.28, 'y');
    mk(13.1, 3.4, hullMat, -Math.PI * 0.24, -0.42, -0.22, 'x');
    mk(14.3, 3.0, trimMat, Math.PI * 0.49, 0.14, 0.16, 'z');
  }

  // =========================================================================
  // 3. 5 MODULAR CORE SPIRE STYLES (style_1 .. style_5) — grounded & detailed
  // =========================================================================
  const spireVariants: Record<Exclude<StationPartStyleId, 'default'>, THREE.Group> = {
    style_1: makeGroup(), // Tháp Kim tự tháp
    style_2: makeGroup(), // Cột Phản ứng Kép
    style_3: makeGroup(), // Đài Rada Vòm
    style_4: makeGroup(), // Lõi Treo Từ trường
    style_5: makeGroup(), // Pháo Tháp Đỉnh cao
  };

  // style_1: Tháp Kim tự tháp — armored stepped obelisk with corner ribs, collar & conduits
  {
    const g = spireVariants.style_1;
    addDockingCollarRing(g, 4.1, 0.56, 4, 3.25, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    addCyl(g, cone4Geo, 3.65, 5.9, 0, 5.95, 0, armorMat, 0, Math.PI * 0.25, 0);
    addCyl(g, cone4Geo, 2.5, 4.3, 0, 7.65, 0, hullMat, 0, Math.PI * 0.25, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addStructuralStrut(
        g,
        new THREE.Vector3(Math.cos(a) * 3.85, 3.3, Math.sin(a) * 3.85),
        new THREE.Vector3(Math.cos(a) * 0.9, 9.2, Math.sin(a) * 0.9),
        0.34,
        frameMat,
        trimMat,
        boxGeo,
        glowMat,
      );
      addStructuralStrut(
        g,
        new THREE.Vector3(Math.cos(a) * 3.85, 3.3, Math.sin(a) * 3.85),
        new THREE.Vector3(Math.cos(a) * 5.2, 2.1, Math.sin(a) * 5.2),
        0.34,
        frameMat,
        trimMat,
        boxGeo,
      );
    }
    const crystal = new THREE.Mesh(octaGeo, glowMat);
    crystal.position.set(0, 10.75, 0);
    crystal.scale.set(0.68, 1.38, 0.68);
    g.add(crystal);
    const halo = new THREE.Mesh(torusThinGeo, trimMat);
    halo.position.set(0, 10.45, 0);
    halo.rotation.x = Math.PI * 0.42;
    halo.scale.setScalar(1.35);
    g.add(halo);
    rotating.push({ obj: crystal, axis: 'y', speed: 1.5, phase: 0 });
    rotating.push({ obj: halo, axis: 'z', speed: -1.2, phase: 0.4 });
  }

  // style_2: Cột Phản ứng Kép — twin armored reactor towers linked by bridge decks & cooling pipes
  {
    const g = spireVariants.style_2;
    addDockingCollarRing(g, 3.4, 0.62, 6, 3.15, armorMat, trimMat, hexGeo, boxGeo, glowMat);
    for (const sx of [-1.85, 1.85]) {
      addCyl(g, octGeo, 1.22, 6.5, sx, 6.05, 0, armorMat);
      addCyl(g, cyl12Geo, 0.72, 7.6, sx, 6.5, 0, hullMat);
      addCyl(g, cyl12Geo, 0.48, 0.9, sx, 10.4, 0, glowMat);
      addCyl(g, octGeo, 1.38, 0.28, sx, 4.9, 0, trimMat);
      addCyl(g, octGeo, 1.38, 0.28, sx, 7.9, 0, trimMat);
      addStructuralStrut(
        g,
        new THREE.Vector3(sx, 3.8, 0),
        new THREE.Vector3(sx * 2.45, 2.25, 0),
        0.38,
        frameMat,
        trimMat,
        boxGeo,
      );
      addRadiatorFinBank(g, 0.3, 2.6, 1.3, 5, sx * 1.4, 6.2, 0, frameMat, trimMat, boxGeo);
    }
    addBox(g, 3.8, 0.8, 1.28, 0, 7.2, 0, trimMat);
    addBox(g, 2.6, 0.28, 0.28, 0, 8.7, 0, glowMat);
    addBox(g, 2.6, 0.28, 0.28, 0, 5.6, 0, glowMat);
    addConduitPipe(g, new THREE.Vector3(-1.8, 8.7, 0.6), new THREE.Vector3(1.8, 8.7, 0.6), 0.14, trimMat, frameMat, cyl12Geo);
    addConduitPipe(g, new THREE.Vector3(-1.8, 8.7, -0.6), new THREE.Vector3(1.8, 8.7, -0.6), 0.14, trimMat, frameMat, cyl12Geo);
    addCyl(g, hexGeo, 2.65, 0.88, 0, 3.55, 0, glassMat);
  }

  // style_3: Đài Rada Vòm — armored observatory dome with structural ribs, gimbal mount & wide radar array
  {
    const g = spireVariants.style_3;
    addDockingCollarRing(g, 3.65, 0.65, 8, 3.15, armorMat, trimMat, cyl16Geo, boxGeo, glowMat);
    addCyl(g, cyl16Geo, 3.3, 2.1, 0, 4.15, 0, armorMat);
    const dome = new THREE.Mesh(sphereGeo, hullMat);
    dome.scale.set(3.25, 1.95, 3.25);
    dome.position.set(0, 5.25, 0);
    g.add(dome);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addStructuralStrut(
        g,
        new THREE.Vector3(Math.cos(a) * 3.1, 4.5, Math.sin(a) * 3.1),
        new THREE.Vector3(Math.cos(a) * 1.1, 6.9, Math.sin(a) * 1.1),
        0.22,
        frameMat,
        trimMat,
        boxGeo,
      );
    }
    const dishHolder = new THREE.Group();
    dishHolder.position.set(0, 7.9, 0);
    addCyl(dishHolder, cyl12Geo, 0.42, 2.5, 0, -0.2, 0, trimMat);
    addBox(dishHolder, 5.8, 0.34, 0.72, 0, 0.9, 0, frameMat);
    addBox(dishHolder, 5.4, 0.16, 0.28, 0, 0.92, 0.36, glowMat);
    addBox(dishHolder, 0.38, 1.25, 2.4, 2.75, 0.9, 0, armorMat);
    addBox(dishHolder, 0.38, 1.25, 2.4, -2.75, 0.9, 0, armorMat);
    addConduitPipe(dishHolder, new THREE.Vector3(-2.6, 0.9, -0.35), new THREE.Vector3(2.6, 0.9, -0.35), 0.12, trimMat, frameMat, cyl12Geo);
    g.add(dishHolder);
    rotating.push({ obj: dishHolder, axis: 'y', speed: 0.9, phase: 0 });
  }

  // style_4: Lõi Treo Từ trường — 4 grounded containment prongs framing the floating plasma core
  {
    const g = spireVariants.style_4;
    addDockingCollarRing(g, 3.65, 0.65, 8, 3.3, armorMat, trimMat, octGeo, boxGeo, glowMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const prong = new THREE.Group();
      prong.rotation.y = a;
      addBox(prong, 0.56, 3.85, 0.85, 2.65, 5.4, 0, hullMat, 0, 0, 0.32);
      addBox(prong, 0.26, 2.9, 0.38, 2.38, 5.5, 0, glowMat, 0, 0, 0.32);
      addStructuralStrut(prong, new THREE.Vector3(3.15, 3.5, 0), new THREE.Vector3(4.9, 2.15, 0), 0.34, frameMat, trimMat, boxGeo);
      g.add(prong);
    }
    const lev = new THREE.Group();
    lev.position.set(0, 7.75, 0);
    const orb = new THREE.Mesh(sphereGeo, glowMat);
    orb.scale.setScalar(1.08);
    lev.add(orb);
    const r1 = new THREE.Mesh(torusThinGeo, trimMat);
    r1.scale.setScalar(2.15);
    r1.rotation.x = Math.PI * 0.42;
    lev.add(r1);
    const r2 = new THREE.Mesh(torusThinGeo, hangarMat);
    r2.scale.setScalar(2.55);
    r2.rotation.z = Math.PI * 0.36;
    lev.add(r2);
    g.add(lev);
    rotating.push({ obj: lev, axis: 'y', speed: 1.35, phase: 0 });
    rotating.push({ obj: r1, axis: 'x', speed: -1.6, phase: 0.2 });
    rotating.push({ obj: r2, axis: 'z', speed: 1.25, phase: 0.8 });
  }

  // style_5: Pháo Tháp Đỉnh cao — fortress command citadel with corner buttresses, windows & triple emitter spires
  {
    const g = spireVariants.style_5;
    addBox(g, 5.5, 3.1, 5.5, 0, 4.4, 0, armorMat);
    addBox(g, 5.9, 0.42, 5.9, 0, 3.2, 0, trimMat);
    addBox(g, 4.6, 2.25, 4.6, 0, 6.8, 0, hullMat);
    addBox(g, 3.95, 0.65, 3.95, 0, 7.9, 0, glassMat);
    addBox(g, 3.05, 1.45, 3.05, 0, 8.85, 0, trimMat);
    addCyl(g, cone6Geo, 0.48, 3.35, -1.65, 9.85, 0, glowMat);
    addCyl(g, cone6Geo, 0.48, 3.35, 1.65, 9.85, 0, glowMat);
    addCyl(g, octGeo, 0.58, 3.0, 0, 10.65, 0, armorMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      addStructuralStrut(
        g,
        new THREE.Vector3(sx * 3.4, 4.8, sz * 3.4),
        new THREE.Vector3(sx * 5.2, 2.15, sz * 5.2),
        0.38,
        frameMat,
        trimMat,
        boxGeo,
      );
      addBox(g, 0.3, 0.72, 0.3, sx * 2.8, 7.9, sz * 2.8, trimMat);
    }
    addRadiatorFinBank(g, 2.8, 1.25, 0.34, 6, 0, 5.2, 2.85, frameMat, trimMat, boxGeo);
    addRadiatorFinBank(g, 2.8, 1.25, 0.34, 6, 0, 5.2, -2.85, frameMat, trimMat, boxGeo);
    addSurfaceGreebleCluster(g, 0, 9.6, 0, 0.58, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat);
    addDockingAirlockModule(g, 2.85, 4.4, 0, 0.58, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, Math.PI / 2, 0);
    addDockingAirlockModule(g, -2.85, 4.4, 0, 0.58, armorMat, trimMat, frameMat, glowMat, octGeo, boxGeo, cyl12Geo, 0, -Math.PI / 2, 0);
  }

  // =========================================================================
  // 4. 5 NEW ENGINE SYSTEM SKINS (engine_1 .. engine_5) — all mounted with trusses & collars!
  // =========================================================================
  const makeEngineRig = (): EngineSkinRig => {
    const g = new THREE.Group();
    g.visible = false;
    structureRoot.add(g);
    return { group: g, plumes: [], baseScales: [], pushDirs: [] };
  };

  const addEnginePlume = (
    rig: EngineSkinRig,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    scaleXZ: number,
    scaleLen: number,
    pushDir: THREE.Vector3,
  ) => {
    const pl = new THREE.Mesh(plumeGeo, thrusterMat);
    pl.position.set(x, y, z);
    pl.rotation.set(rx, ry, 0, 'YXZ');
    pl.scale.set(scaleXZ, scaleXZ, scaleLen);
    parent.add(pl);
    rig.plumes.push(pl);
    rig.baseScales.push(new THREE.Vector3(scaleXZ, scaleXZ, scaleLen));
    rig.pushDirs.push(pushDir.clone().normalize());
  };

  const engineVariants: Record<Exclude<StationEngineSkinId, 'default'>, EngineSkinRig> = {
    engine_1: makeEngineRig(), // 4 Ống Hạng nặng
    engine_2: makeEngineRig(), // Vòng Đẩy Ion Tròn
    engine_3: makeEngineRig(), // Cánh Động cơ Đôi
    engine_4: makeEngineRig(), // Đẩy Cầu Plasma
    engine_5: makeEngineRig(), // Lưới Vi phản lực
  };

  // engine_1: 4 Ống Phản lực Hạng nặng — connected to ventral core via thrust beams & fuel manifolds
  {
    const rig = engineVariants.engine_1;
    addDockingCollarRing(rig.group, 4.6, 0.55, 8, -2.5, frameMat, trimMat, octGeo, boxGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      const px = sx * 7.6;
      const pz = sz * 7.6;
      addStructuralStrut(
        rig.group,
        new THREE.Vector3(sx * 3.8, -2.4, sz * 3.8),
        new THREE.Vector3(px, -2.75, pz),
        0.82,
        frameMat,
        trimMat,
        boxGeo,
      );
      addConduitPipe(
        rig.group,
        new THREE.Vector3(sx * 4.2, -3.2, sz * 4.2),
        new THREE.Vector3(px * 0.85, -3.9, pz * 0.85),
        0.22,
        trimMat,
        frameMat,
        cyl12Geo,
      );
      addCyl(rig.group, cyl16Geo, 1.88, 3.85, px, -3.45, pz, armorMat);
      addCyl(rig.group, cyl16Geo, 2.12, 0.58, px, -4.92, pz, trimMat);
      addCyl(rig.group, cyl16Geo, 2.02, 0.34, px, -2.2, pz, trimMat);
      addCyl(rig.group, cyl12Geo, 1.38, 0.3, px, -5.28, pz, glowMat);
      addRadiatorFinBank(rig.group, 0.28, 1.85, 1.15, 5, sx * 9.5, -3.55, sz * 9.5, frameMat, trimMat, boxGeo, 0, -a, 0);
      addEnginePlume(rig, rig.group, px, -5.42, pz, -Math.PI / 2, 0, 2.6, 5.2, new THREE.Vector3(0, 1, 0));
    }
    addTrussRingBridge(rig.group, 7.6, -2.65, 8, 0.26, frameMat, trimMat, boxGeo);
  }

  // engine_2: Vòng Đẩy Ion Tròn — anchored cleanly with 8 radial thrust struts & cooling collar
  {
    const rig = engineVariants.engine_2;
    addDockingCollarRing(rig.group, 4.2, 0.52, 8, -2.6, frameMat, trimMat, cyl16Geo, boxGeo);
    const ring = new THREE.Mesh(torusMedGeo, armorMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(8.6, 8.6, 7.4);
    ring.position.y = -3.8;
    rig.group.add(ring);
    const glowRing = new THREE.Mesh(torusThinGeo, glowMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.scale.set(8.6, 8.6, 6.4);
    glowRing.position.y = -4.38;
    rig.group.add(glowRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      const px = sx * 8.6;
      const pz = sz * 8.6;
      addStructuralStrut(
        rig.group,
        new THREE.Vector3(sx * 3.8, -2.6, sz * 3.8),
        new THREE.Vector3(px, -3.7, pz),
        0.46,
        frameMat,
        trimMat,
        boxGeo,
      );
      addBox(rig.group, 1.35, 0.96, 1.5, px, -3.8, pz, trimMat, 0, -a, 0);
      addEnginePlume(rig, rig.group, px, -4.5, pz, -Math.PI / 2, 0, 1.45, 3.6, new THREE.Vector3(0, 1, 0));
    }
  }

  // engine_3: Cánh Động cơ Đôi — braced outrigger nacelles with fuel lines & exhaust bell collars
  {
    const rig = engineVariants.engine_3;
    for (const sx of [-1, 1]) {
      addStructuralStrut(
        rig.group,
        new THREE.Vector3(sx * 4.5, -1.9, 0),
        new THREE.Vector3(sx * 11.4, -2.6, 0),
        1.1,
        frameMat,
        trimMat,
        boxGeo,
      );
      addBox(rig.group, 2.2, 1.45, 5.8, sx * 11.4, -2.6, 0, hullMat);
      for (const sz of [-2.5, 2.5]) {
        addCyl(rig.group, octGeo, 1.32, 4.75, sx * 11.4, -2.6, sz, armorMat, Math.PI / 2);
        addCyl(rig.group, cyl12Geo, 1.45, 0.48, sx * 11.4, -2.6, sz - 2.1, trimMat, Math.PI / 2);
        addCyl(rig.group, cyl12Geo, 1.45, 0.36, sx * 11.4, -2.6, sz + 1.8, trimMat, Math.PI / 2);
        addCyl(rig.group, cyl12Geo, 0.98, 0.25, sx * 11.4, -2.6, sz - 2.38, glowMat, Math.PI / 2);
        addConduitPipe(
          rig.group,
          new THREE.Vector3(sx * 6.2, -1.65, sz * 0.45),
          new THREE.Vector3(sx * 11.2, -2.2, sz),
          0.16,
          trimMat,
          frameMat,
          cyl12Geo,
        );
        addEnginePlume(
          rig,
          rig.group,
          sx * 11.4,
          -2.6,
          sz - 2.48,
          0,
          0,
          1.9,
          4.8,
          new THREE.Vector3(0, 0, 1),
        );
      }
      addSurfaceGreebleCluster(rig.group, sx * 11.4, -1.85, 0, 0.65, hullMat, armorMat, trimMat, frameMat, boxGeo, cyl12Geo, glowMat, 0, Math.PI / 2, 0);
    }
  }

  // engine_4: Đẩy Cầu Plasma — containment cage bolted into ventral hull ring
  {
    const rig = engineVariants.engine_4;
    addDockingCollarRing(rig.group, 4.8, 0.62, 8, -2.4, armorMat, trimMat, octGeo, boxGeo, glowMat);
    const sphere = new THREE.Mesh(sphereGeo, glowMat);
    sphere.position.set(0, -5.2, 0);
    sphere.scale.setScalar(2.65);
    rig.group.add(sphere);
    const cage = new THREE.Mesh(torusMedGeo, trimMat);
    cage.position.set(0, -5.2, 0);
    cage.rotation.x = Math.PI / 2;
    cage.scale.set(3.45, 3.45, 4.2);
    rig.group.add(cage);
    rotating.push({ obj: cage, axis: 'z', speed: 1.1, phase: 0 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      addStructuralStrut(
        rig.group,
        new THREE.Vector3(sx * 4.5, -2.4, sz * 4.5),
        new THREE.Vector3(sx * 3.1, -5.2, sz * 3.1),
        0.58,
        frameMat,
        trimMat,
        boxGeo,
        glowMat,
      );
      addEnginePlume(
        rig,
        rig.group,
        sx * 1.4,
        -6.9,
        sz * 1.4,
        -Math.PI / 2,
        0,
        2.3,
        5.8,
        new THREE.Vector3(0, 1, 0),
      );
    }
  }

  // engine_5: Lưới Vi phản lực Đa điểm — heavy armored manifold plate with radial brace arms
  {
    const rig = engineVariants.engine_5;
    addCyl(rig.group, octGeo, 7.65, 1.18, 0, -3.4, 0, armorMat);
    addDockingCollarRing(rig.group, 7.85, 0.36, 8, -3.4, frameMat, trimMat, octGeo, boxGeo, glowMat);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      addStructuralStrut(
        rig.group,
        new THREE.Vector3(Math.cos(a) * 3.6, -2.15, Math.sin(a) * 3.6),
        new THREE.Vector3(Math.cos(a) * 6.8, -3.2, Math.sin(a) * 6.8),
        0.52,
        frameMat,
        trimMat,
        boxGeo,
      );
    }
    for (let i = 0; i < 12; i++) {
      const ringR = i < 4 ? 2.6 : 5.8;
      const idx = i < 4 ? i : i - 4;
      const total = i < 4 ? 4 : 8;
      const a = (idx / total) * Math.PI * 2;
      const px = Math.cos(a) * ringR;
      const pz = Math.sin(a) * ringR;
      addCyl(rig.group, cyl12Geo, 0.82, 1.42, px, -4.2, pz, trimMat);
      addCyl(rig.group, cyl12Geo, 0.9, 0.22, px, -3.85, pz, frameMat);
      addCyl(rig.group, cyl12Geo, 0.54, 0.16, px, -4.92, pz, glowMat);
      addEnginePlume(rig, rig.group, px, -5.0, pz, -Math.PI / 2, 0, 1.15, 2.9, new THREE.Vector3(0, 1, 0));
    }
  }

  return {
    hullVariants,
    wingVariants,
    spireVariants,
    engineVariants,
    rotating,
  };
}

export interface ShieldDroneSkinAttachment {
  defaultChassis: THREE.Group;
  skins: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group>;
  barriers: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group>;
  barrierSpinners: THREE.Object3D[];
}

export function attachShieldDroneSkins(
  dRoot: THREE.Group,
  mats: {
    hullMat: THREE.Material;
    armorMat: THREE.Material;
    trimMat: THREE.Material;
    glowMat: THREE.Material;
    barrierMats: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Material>;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  },
): ShieldDroneSkinAttachment {
  const { hullMat, armorMat, trimMat, glowMat, barrierMats, trackGeo } = mats;
  const boxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const octaGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const hexGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 6));
  const cyl12Geo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 12));
  const torusGeo = trackGeo(new THREE.TorusGeometry(1, 0.09, 8, 24));
  const torusThinGeo = trackGeo(new THREE.TorusGeometry(1, 0.032, 8, 36));
  const cone3Geo = trackGeo(new THREE.ConeGeometry(1, 1, 3));
  const panelGeoWide = trackGeo(new THREE.PlaneGeometry(3.35, 3.05));
  const panelGeoButter = trackGeo(new THREE.PlaneGeometry(4.15, 2.55));
  const panelGeoWing = trackGeo(new THREE.PlaneGeometry(1.45, 1.95));

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };

  const defaultChassis = new THREE.Group();
  dRoot.add(defaultChassis);

  const mkSkin = () => {
    const g = new THREE.Group();
    g.visible = false;
    dRoot.add(g);
    return g;
  };

  const skins: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group> = {
    drone_1: mkSkin(), // Lăng kính Kim cương
    drone_2: mkSkin(), // Cánh Bướm Plasma
    drone_3: mkSkin(), // Khiên Lục giác Phẳng
    drone_4: mkSkin(), // Vòng Quay Gyro
    drone_5: mkSkin(), // Tam giác Mũi nhọn
  };

  const barriers: Record<Exclude<StationShieldDroneSkinId, 'default'>, THREE.Group> = {
    drone_1: mkSkin(),
    drone_2: mkSkin(),
    drone_3: mkSkin(),
    drone_4: mkSkin(),
    drone_5: mkSkin(),
  };
  const barrierSpinners: THREE.Object3D[] = [];

  // drone_1: Lăng kính Kim cương
  addMesh(skins.drone_1, octaGeo, 0.65, 0.95, 0.65, 0, 0, -0.25, armorMat);
  addMesh(skins.drone_1, octaGeo, 0.34, 0.56, 0.34, 0, 0, 0.14, glowMat);
  addMesh(skins.drone_1, boxGeo, 1.55, 0.12, 0.22, 0, 0, 0.05, trimMat, 0, 0, Math.PI * 0.25);
  addMesh(skins.drone_1, boxGeo, 1.55, 0.12, 0.22, 0, 0, 0.05, trimMat, 0, 0, -Math.PI * 0.25);
  addMesh(skins.drone_1, cyl12Geo, 0.22, 0.42, 0.22, 0, 0, -0.62, trimMat, Math.PI / 2);
  addMesh(skins.drone_1, cyl12Geo, 0.14, 0.16, 0.14, 0, 0, -0.82, glowMat, Math.PI / 2);
  {
    const b = barriers.drone_1;
    const main = new THREE.Mesh(panelGeoWide, barrierMats.drone_1);
    main.position.set(0, 0, 0.6);
    main.renderOrder = 7;
    b.add(main);
    for (const sx of [-1, 1]) {
      const shard = new THREE.Mesh(panelGeoWing, barrierMats.drone_1);
      shard.position.set(sx * 1.92, 0.06, 0.34);
      shard.rotation.y = -sx * 0.42;
      shard.scale.set(0.86, 0.78, 1);
      shard.renderOrder = 7;
      b.add(shard);
      // Connecting emitter pylon arm from drone chassis into wing crystal shard
      addMesh(b, boxGeo, 1.25, 0.1, 0.12, sx * 0.96, 0, 0.2, trimMat, 0, -sx * 0.22, 0);
    }
    addMesh(b, octaGeo, 0.16, 0.16, 0.16, 0, 1.52, 0.62, glowMat);
    addMesh(b, octaGeo, 0.16, 0.16, 0.16, 0, -1.52, 0.62, glowMat);
  }

  // drone_2: Cánh Bướm Plasma
  addMesh(skins.drone_2, boxGeo, 0.52, 0.92, 0.48, 0, 0, -0.22, armorMat);
  addMesh(skins.drone_2, cyl12Geo, 0.24, 0.36, 0.24, 0, 0, 0.08, trimMat, Math.PI / 2);
  addMesh(skins.drone_2, cyl12Geo, 0.16, 0.12, 0.16, 0, 0, 0.26, glowMat, Math.PI / 2);
  addMesh(skins.drone_2, boxGeo, 1.52, 0.76, 0.14, -0.96, 0.34, -0.1, hullMat, 0.18, 0.32, 0.35);
  addMesh(skins.drone_2, boxGeo, 1.52, 0.76, 0.14, 0.96, 0.34, -0.1, hullMat, 0.18, -0.32, -0.35);
  addMesh(skins.drone_2, boxGeo, 1.28, 0.14, 0.18, -0.92, 0.62, 0.02, glowMat, 0.18, 0.32, 0.35);
  addMesh(skins.drone_2, boxGeo, 1.28, 0.14, 0.18, 0.92, 0.62, 0.02, glowMat, 0.18, -0.32, -0.35);
  addMesh(skins.drone_2, boxGeo, 0.58, 0.16, 0.26, -0.46, 0.06, -0.16, trimMat, 0, 0, 0.28);
  addMesh(skins.drone_2, boxGeo, 0.58, 0.16, 0.26, 0.46, 0.06, -0.16, trimMat, 0, 0, -0.28);
  {
    const b = barriers.drone_2;
    const center = new THREE.Mesh(panelGeoButter, barrierMats.drone_2);
    center.position.set(0, 0.05, 0.58);
    center.renderOrder = 7;
    b.add(center);
    for (const sx of [-1, 1]) {
      const tip = new THREE.Mesh(panelGeoWing, barrierMats.drone_2);
      tip.position.set(sx * 2.15, 0.28, 0.3);
      tip.rotation.set(0.08, -sx * 0.48, -sx * 0.22);
      tip.scale.set(0.8, 0.85, 1);
      tip.renderOrder = 7;
      b.add(tip);
    }
  }

  // drone_3: Khiên Lục giác Phẳng
  addMesh(skins.drone_3, hexGeo, 1.18, 0.24, 1.18, 0, 0, -0.12, armorMat, Math.PI / 2);
  addMesh(skins.drone_3, hexGeo, 0.94, 0.3, 0.94, 0, 0, 0.02, hullMat, Math.PI / 2);
  addMesh(skins.drone_3, hexGeo, 0.48, 0.36, 0.48, 0, 0, 0.12, glowMat, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(skins.drone_3, boxGeo, 0.16, 0.48, 0.26, Math.cos(a) * 0.96, Math.sin(a) * 0.96, -0.02, trimMat, 0, 0, a + Math.PI / 2);
  }
  {
    const b = barriers.drone_3;
    const main = new THREE.Mesh(panelGeoWide, barrierMats.drone_3);
    main.position.set(0, 0, 0.62);
    main.scale.set(1.06, 1.06, 1);
    main.renderOrder = 7;
    b.add(main);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addMesh(b, boxGeo, 0.14, 0.56, 0.14, Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0.56, trimMat, 0, 0, a);
    }
  }

  // drone_4: Vòng Quay Gyro
  addMesh(skins.drone_4, octaGeo, 0.44, 0.44, 0.44, 0, 0, -0.05, glowMat);
  addMesh(skins.drone_4, torusGeo, 0.92, 0.92, 0.92, 0, 0, -0.05, armorMat, 0.55, 0.2, 0);
  addMesh(skins.drone_4, torusGeo, 1.12, 1.12, 1.12, 0, 0, -0.05, trimMat, -0.45, 0.6, 0.35);
  addMesh(skins.drone_4, boxGeo, 1.95, 0.12, 0.12, 0, 0, -0.05, trimMat, 0, 0, 0.45);
  addMesh(skins.drone_4, boxGeo, 0.12, 1.95, 0.12, 0, 0, -0.05, trimMat, 0, 0, 0.45);
  {
    const b = barriers.drone_4;
    const disc = new THREE.Mesh(panelGeoWide, barrierMats.drone_4);
    disc.position.set(0, 0, 0.6);
    disc.renderOrder = 7;
    b.add(disc);
    const spinRing = new THREE.Group();
    spinRing.position.set(0, 0, 0.62);
    const rim = new THREE.Mesh(torusThinGeo, glowMat);
    rim.scale.setScalar(1.52);
    spinRing.add(rim);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addMesh(spinRing, boxGeo, 0.14, 0.34, 0.1, Math.cos(a) * 1.52, Math.sin(a) * 1.52, 0, trimMat, 0, 0, a + Math.PI / 2);
    }
    b.add(spinRing);
    barrierSpinners.push(spinRing);
  }

  // drone_5: Tam giác Mũi nhọn
  addMesh(skins.drone_5, cone3Geo, 1.08, 1.38, 0.48, 0, 0.05, -0.18, armorMat, Math.PI / 2, 0, 0);
  addMesh(skins.drone_5, boxGeo, 0.14, 0.14, 0.92, -0.78, -0.32, 0.05, glowMat);
  addMesh(skins.drone_5, boxGeo, 0.14, 0.14, 0.92, 0.78, -0.32, 0.05, glowMat);
  addMesh(skins.drone_5, boxGeo, 0.14, 0.14, 0.92, 0, 0.72, 0.05, glowMat);
  addMesh(skins.drone_5, boxGeo, 1.55, 0.12, 0.14, 0, -0.32, 0.02, trimMat);
  addMesh(skins.drone_5, boxGeo, 0.12, 1.28, 0.14, -0.38, 0.22, 0.02, trimMat, 0, 0, -0.62);
  addMesh(skins.drone_5, boxGeo, 0.12, 1.28, 0.14, 0.38, 0.22, 0.02, trimMat, 0, 0, 0.62);
  {
    const b = barriers.drone_5;
    const tri = new THREE.Mesh(panelGeoWide, barrierMats.drone_5);
    tri.position.set(0, 0.06, 0.62);
    tri.renderOrder = 7;
    b.add(tri);
    addMesh(b, octaGeo, 0.16, 0.16, 0.16, 0, 1.38, 0.64, glowMat);
    addMesh(b, octaGeo, 0.16, 0.16, 0.16, -1.35, -0.82, 0.64, glowMat);
    addMesh(b, octaGeo, 0.16, 0.16, 0.16, 1.35, -0.82, 0.64, glowMat);
  }

  return { defaultChassis, skins, barriers, barrierSpinners };
}
