import * as THREE from 'three';

export interface BrightEscortMaterials {
  hullMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  reactorMat: THREE.MeshBasicMaterial;
  thrusterMat: THREE.MeshBasicMaterial;
  neonRedMat: THREE.MeshBasicMaterial;
  beaconCyanMat: THREE.MeshBasicMaterial;
  haloRingMat: THREE.MeshBasicMaterial;
  allMaterials: THREE.Material[];
}

/**
 * Dedicated high-visibility allied escort PBR palette with calibrated self-illumination
 * so player wingman ships stay crisp, bright, and unmistakably readable against deep space
 * instead of fading into dark silhouettes.
 */
export function createBrightEscortMaterialBundle(_isSoftwareGl: boolean): BrightEscortMaterials {
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe6f1ff,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.36,
    metalness: 0.56,
    roughness: 0.32,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.28,
    metalness: 0.64,
    roughness: 0.38,
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.05,
    metalness: 0.2,
    roughness: 0.22,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0x60a5fa,
    emissiveIntensity: 0.85,
    metalness: 0.8,
    roughness: 0.12,
  });

  const reactorMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
  });

  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
  });

  const neonRedMat = new THREE.MeshBasicMaterial({
    color: 0xff2b52,
    transparent: true,
    opacity: 0.92,
  });

  const beaconCyanMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.95,
  });

  const haloRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    hullMat,
    armorMat,
    stripeMat,
    canopyMat,
    reactorMat,
    thrusterMat,
    neonRedMat,
    beaconCyanMat,
    haloRingMat,
    allMaterials: [
      hullMat,
      armorMat,
      stripeMat,
      canopyMat,
      reactorMat,
      thrusterMat,
      neonRedMat,
      beaconCyanMat,
      haloRingMat,
    ],
  };
}

export interface EscortSharedAccentGeos {
  spineStrip: THREE.BufferGeometry;
  wingtipBeacon: THREE.BufferGeometry;
  aftNeonSlit: THREE.BufferGeometry;
  dorsalFin: THREE.BufferGeometry;
  haloRing: THREE.BufferGeometry;
  cheekBlade: THREE.BufferGeometry;
  sensorPod: THREE.BufferGeometry;
  dispose: () => void;
}

export function createEscortSharedAccentGeos(): EscortSharedAccentGeos {
  const spineStrip = new THREE.BoxGeometry(0.055, 0.032, 0.92);
  const wingtipBeacon = new THREE.BoxGeometry(0.06, 0.04, 0.24);
  const aftNeonSlit = new THREE.BoxGeometry(0.032, 0.16, 0.05);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.28, -0.05);
  finShape.lineTo(0.06, 0.28);
  finShape.lineTo(-0.08, 0.22);
  finShape.closePath();
  const dorsalFin = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
  });
  dorsalFin.rotateY(Math.PI * 0.5);
  dorsalFin.center();

  const haloRing = new THREE.TorusGeometry(0.68, 0.022, 8, 28);
  const cheekBlade = new THREE.BoxGeometry(0.045, 0.048, 0.44);
  const sensorPod = new THREE.CylinderGeometry(0.042, 0.055, 0.26, 8);
  sensorPod.rotateX(Math.PI * 0.5);

  const all = [spineStrip, wingtipBeacon, aftNeonSlit, dorsalFin, haloRing, cheekBlade, sensorPod];
  return {
    spineStrip,
    wingtipBeacon,
    aftNeonSlit,
    dorsalFin,
    haloRing,
    cheekBlade,
    sensorPod,
    dispose: () => {
      for (let i = 0; i < all.length; i++) all[i].dispose();
    },
  };
}

/**
 * Attaches bespoke bright royal-guard escort hardware to each player wingman ship:
 * luminous dorsal spine LED strip, wingtip formation beacons, dual rear crimson vertical
 * neon strips matching the flagship, cheek deflector blades, and alternating halo ring or
 * twin swept V-chevron energy fins.
 */
export function enhanceEscortShipMesh(
  shipGroup: THREE.Group,
  mats: BrightEscortMaterials,
  geos: EscortSharedAccentGeos,
  idx: number,
  shipScale: number,
): THREE.Object3D | null {
  const s = Math.max(0.45, shipScale);
  const guardGroup = new THREE.Group();
  guardGroup.scale.setScalar(s * 1.15);

  // Bright axial dorsal spine LED runner (makes ship orientation readable from far away)
  const spine = new THREE.Mesh(geos.spineStrip, mats.beaconCyanMat);
  spine.position.set(0, 0.22, 0.08);
  guardGroup.add(spine);

  // Symmetric wingtip formation strobes + aft crimson LED-neon slit strips + cheek blades
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(geos.wingtipBeacon, mats.beaconCyanMat);
    tip.position.set(sx * 0.72, 0.02, -0.06);
    guardGroup.add(tip);

    const aftRed = new THREE.Mesh(geos.aftNeonSlit, mats.neonRedMat);
    aftRed.position.set(sx * 0.3, 0.03, -0.84);
    guardGroup.add(aftRed);

    const cheek = new THREE.Mesh(geos.cheekBlade, mats.stripeMat);
    cheek.position.set(sx * 0.34, 0.01, 0.56);
    cheek.rotation.y = sx * -0.18;
    guardGroup.add(cheek);

    const pod = new THREE.Mesh(geos.sensorPod, mats.armorMat);
    pod.position.set(sx * 0.5, -0.08, 0.14);
    guardGroup.add(pod);
  }

  let spinRing: THREE.Object3D | null = null;
  if (idx % 2 === 0) {
    // Variant A: Elite Floating Allied Halo Ring around hull
    const ring = new THREE.Mesh(geos.haloRing, mats.haloRingMat);
    ring.position.set(0, 0.04, -0.12);
    ring.rotation.x = Math.PI * 0.18;
    guardGroup.add(ring);
    spinRing = ring;
  } else {
    // Variant B: Twin Swept V-Chevron Dorsal Guard Fins
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(geos.dorsalFin, mats.hullMat);
      fin.position.set(sx * 0.24, 0.3, -0.26);
      fin.rotation.z = sx * -0.46;
      guardGroup.add(fin);

      const trim = new THREE.Mesh(geos.aftNeonSlit, mats.beaconCyanMat);
      trim.scale.set(0.7, 1.35, 0.7);
      trim.position.set(sx * 0.3, 0.32, -0.34);
      trim.rotation.z = sx * -0.46;
      guardGroup.add(trim);
    }
  }

  shipGroup.add(guardGroup);
  return spinRing;
}
