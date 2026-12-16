import * as THREE from 'three';
import { GARDEN_CONFIG } from '../config';
import {
  createContactShadowTexture,
  createParchmentTexture,
  createWoodTextures,
} from './proceduralTextures';

interface SnowChunk {
  mesh: THREE.Mesh;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  restScale: number;
  velocity: THREE.Vector3;
  angVel: THREE.Vector3;
  scattered: boolean;
  life: number;
  isLeaf: boolean;
}

export interface TreasureChestHandle {
  group: THREE.Group;
  shadowMesh: THREE.Mesh;
  worldPosition: THREE.Vector3;
  scatterAt: (dirX: number, strength: number) => number;
  getClearedProgress: () => number;
  triggerOpen: () => void;
  isOpened: () => boolean;
  update: (delta: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds the composite 3D aged oak & antique brass keepsake chest buried beneath
 * snow clumps and autumn leaves, with hinged lid, glowing interior, rising 3D letter,
 * and progressive particle scattering.
 */
export function buildTreasureChest(
  groundYAt: (x: number, z: number) => number
): TreasureChestHandle {
  const worldPosition = new THREE.Vector3(0, groundYAt(0, -96), -96);
  const group = new THREE.Group();
  group.position.copy(worldPosition);

  const disposables: Array<{ dispose: () => void }> = [];

  const { map: woodMap, bumpMap: woodBump } = createWoodTextures(
    GARDEN_CONFIG.chest.woodColor
  );
  const parchmentTex = createParchmentTexture();
  const shadowTex = createContactShadowTexture();
  disposables.push(woodMap, woodBump, parchmentTex, shadowTex);

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    bumpMap: woodBump,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(GARDEN_CONFIG.chest.brassColor),
    roughness: 0.26,
    metalness: 0.88,
    clearcoat: 0.3,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b1824'),
    roughness: 0.92,
    metalness: 0.02,
  });
  const lockMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e2b862'),
    emissive: new THREE.Color('#f4c878'),
    emissiveIntensity: 0.08,
    roughness: 0.22,
    metalness: 0.92,
  });
  disposables.push(woodMat, brassMat, velvetMat, lockMat);

  // 1. Lower chest box (composite panels + side brass bands + corner feet)
  const baseBoxGeo = new THREE.BoxGeometry(1.76, 0.78, 1.08);
  baseBoxGeo.translate(0, 0.39, 0);
  const baseBox = new THREE.Mesh(baseBoxGeo, woodMat);
  baseBox.castShadow = true;
  baseBox.receiveShadow = true;
  group.add(baseBox);
  disposables.push(baseBoxGeo);

  // Inner velvet cushion bed
  const innerBedGeo = new THREE.BoxGeometry(1.62, 0.14, 0.94);
  innerBedGeo.translate(0, 0.72, 0);
  const innerBed = new THREE.Mesh(innerBedGeo, velvetMat);
  group.add(innerBed);
  disposables.push(innerBedGeo);

  // Brass straps & base rim trim
  const strapGeo = new THREE.BoxGeometry(0.11, 0.8, 1.12);
  strapGeo.translate(0, 0.4, 0);
  disposables.push(strapGeo);
  for (const sx of [-0.62, 0.62]) {
    const strap = new THREE.Mesh(strapGeo, brassMat);
    strap.position.x = sx;
    strap.castShadow = true;
    group.add(strap);
  }

  const trimGeo = new THREE.BoxGeometry(1.82, 0.08, 1.14);
  trimGeo.translate(0, 0.77, 0);
  const rimTrim = new THREE.Mesh(trimGeo, brassMat);
  rimTrim.castShadow = true;
  group.add(rimTrim);
  disposables.push(trimGeo);

  // Side brass carry rings
  const ringGeo = new THREE.TorusGeometry(0.11, 0.02, 8, 18);
  disposables.push(ringGeo);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, brassMat);
    ring.position.set(side * 0.91, 0.46, 0);
    ring.rotation.y = Math.PI * 0.5;
    ring.rotation.x = 0.25;
    group.add(ring);
  }

  // 2. Ornate Front Lock Plate & Latch
  const lockGroup = new THREE.Group();
  lockGroup.position.set(0, 0.68, 0.56);
  group.add(lockGroup);

  const escutcheonGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12);
  escutcheonGeo.rotateX(Math.PI * 0.5);
  const escutcheon = new THREE.Mesh(escutcheonGeo, lockMat);
  lockGroup.add(escutcheon);

  const haspPivot = new THREE.Group();
  haspPivot.position.set(0, 0.12, 0.02);
  const haspGeo = new THREE.BoxGeometry(0.14, 0.24, 0.04);
  haspGeo.translate(0, -0.1, 0);
  const haspMesh = new THREE.Mesh(haspGeo, lockMat);
  haspPivot.add(haspMesh);
  lockGroup.add(haspPivot);
  disposables.push(escutcheonGeo, haspGeo);

  // 3. Curved Hinged Lid (pivots along back edge at z = -0.54, y = 0.78)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.78, -0.54);
  group.add(lidPivot);

  const lidCylGeo = new THREE.CylinderGeometry(
    0.54,
    0.54,
    1.76,
    18,
    1,
    false,
    0,
    Math.PI
  );
  lidCylGeo.rotateZ(Math.PI * 0.5);
  lidCylGeo.rotateY(Math.PI * 0.5);
  lidCylGeo.translate(0, 0, 0.54);
  const lidWood = new THREE.Mesh(lidCylGeo, woodMat);
  lidWood.castShadow = true;
  lidWood.receiveShadow = true;
  lidPivot.add(lidWood);
  disposables.push(lidCylGeo);

  // Brass lid ribs
  const ribGeo = new THREE.TorusGeometry(0.555, 0.032, 8, 22, Math.PI);
  ribGeo.rotateY(Math.PI * 0.5);
  ribGeo.translate(0, 0, 0.54);
  disposables.push(ribGeo);
  for (const rx of [-0.86, -0.62, 0.62, 0.86]) {
    const rib = new THREE.Mesh(ribGeo, brassMat);
    rib.position.x = rx;
    rib.castShadow = true;
    lidPivot.add(rib);
  }

  // Brass hinge knuckles along the back edge
  const hingeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 10);
  hingeGeo.rotateZ(Math.PI * 0.5);
  disposables.push(hingeGeo);
  for (const hx of [-0.62, 0.62]) {
    const hinge = new THREE.Mesh(hingeGeo, brassMat);
    hinge.position.set(hx, 0, 0);
    lidPivot.add(hinge);
  }

  // 4. Warm golden interior PointLight + 3D rising letter + golden rising petals
  const interiorLight = new THREE.PointLight('#ffd996', 0, 11, 1.6);
  interiorLight.position.set(0, 0.92, 0);
  group.add(interiorLight);

  const letterGeo = new THREE.BoxGeometry(0.76, 0.52, 0.025);
  const letterMat = new THREE.MeshStandardMaterial({
    map: parchmentTex,
    emissive: new THREE.Color('#ffe9c4'),
    emissiveIntensity: 0.15,
    roughness: 0.7,
  });
  const letterMesh = new THREE.Mesh(letterGeo, letterMat);
  letterMesh.position.set(0, 0.79, 0);
  letterMesh.rotation.x = -Math.PI * 0.45;
  letterMesh.visible = false;
  group.add(letterMesh);
  disposables.push(letterGeo, letterMat);

  // Rising golden sparkles & rose petals when chest opens
  const risePetalCount = 26;
  const risePetalGeo = new THREE.PlaneGeometry(0.11, 0.15);
  const risePetalMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f7d0d6'),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const risePetals: Array<{ mesh: THREE.Mesh; speed: number; phase: number; radius: number }> = [];
  disposables.push(risePetalGeo, risePetalMat);
  for (let i = 0; i < risePetalCount; i++) {
    const m = new THREE.Mesh(risePetalGeo, risePetalMat);
    m.position.set(
      (Math.random() - 0.5) * 0.9,
      0.85,
      (Math.random() - 0.5) * 0.55
    );
    m.visible = false;
    group.add(m);
    risePetals.push({
      mesh: m,
      speed: 0.55 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      radius: 0.15 + Math.random() * 0.45,
    });
  }

  // 5. Snow Cover & Dry Autumn Leaves Resting Over the Chest
  const snowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eef2f4'),
    roughness: 0.88,
    metalness: 0.02,
    transparent: true,
    opacity: 0.96,
  });
  const snowClumpGeo = new THREE.DodecahedronGeometry(0.14, 1);
  disposables.push(snowMat, snowClumpGeo);

  // Leaf shape (ExtrudeGeometry)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.09);
  leafShape.quadraticCurveTo(0.08, -0.02, 0.06, 0.06);
  leafShape.quadraticCurveTo(0.02, 0.1, 0, 0.13);
  leafShape.quadraticCurveTo(-0.02, 0.1, -0.06, 0.06);
  leafShape.quadraticCurveTo(-0.08, -0.02, 0, -0.09);
  const autumnLeafGeo = new THREE.ShapeGeometry(leafShape);
  disposables.push(autumnLeafGeo);

  const leafMaterials = GARDEN_CONFIG.chest.leafColors.map((hex) => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
    });
    disposables.push(m);
    return m;
  });

  const chunks: SnowChunk[] = [];

  // Place 110 snow mounds across the chest lid, rim, and front lock
  for (let i = 0; i < 110; i++) {
    const u = (Math.random() - 0.5) * 1.78;
    const angle = Math.random() * Math.PI;
    const r = 0.56 + Math.random() * 0.06;
    const y = 0.78 + Math.sin(angle) * r;
    const z = Math.cos(angle) * r;

    const m = new THREE.Mesh(snowClumpGeo, snowMat.clone());
    disposables.push(m.material as THREE.Material);
    const s = 0.65 + Math.random() * 0.95;
    m.scale.set(s * 1.25, s * 0.62, s * 1.15);
    m.position.set(u, y, z);
    m.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    m.castShadow = true;
    group.add(m);

    chunks.push({
      mesh: m,
      restPos: m.position.clone(),
      restRot: m.rotation.clone(),
      restScale: s,
      velocity: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      scattered: false,
      life: 1,
      isLeaf: false,
    });
  }

  // Place 30 dry autumn leaves nested into the snow on the lid and front latch
  for (let i = 0; i < 30; i++) {
    const u = (Math.random() - 0.5) * 1.68;
    const angle = 0.25 + Math.random() * (Math.PI - 0.5);
    const r = 0.6 + Math.random() * 0.04;
    const y = 0.8 + Math.sin(angle) * r;
    const z = Math.cos(angle) * r;

    const mat = leafMaterials[i % leafMaterials.length].clone();
    disposables.push(mat);
    const leaf = new THREE.Mesh(autumnLeafGeo, mat);
    const s = 0.85 + Math.random() * 0.75;
    leaf.scale.setScalar(s);
    leaf.position.set(u, y, z);
    leaf.rotation.set(-Math.PI * 0.5 + (Math.random() - 0.5) * 0.6, Math.random() * Math.PI, 0);
    group.add(leaf);

    chunks.push({
      mesh: leaf,
      restPos: leaf.position.clone(),
      restRot: leaf.rotation.clone(),
      restScale: s,
      velocity: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      scattered: false,
      life: 1,
      isLeaf: true,
    });
  }

  // Ground contact shadow beneath the chest
  const shadowGeo = new THREE.PlaneGeometry(3.4, 2.4);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(worldPosition.x, worldPosition.y + 0.03, worldPosition.z);
  disposables.push(shadowGeo, shadowMat);

  let clearedCount = 0;
  let openStarted = false;
  let openTimer = 0;

  const scatterAt = (dirX: number, strength: number): number => {
    const targetQuota = Math.max(
      4,
      Math.round(chunks.length * 0.09 * Math.max(0.5, strength))
    );
    let hit = 0;
    // Scatter remaining un-scattered chunks with slight spatial priority
    for (let i = 0; i < chunks.length && hit < targetQuota; i++) {
      const c = chunks[i];
      if (c.scattered) continue;
      // Add organic randomness so clearing sweeps smoothly across the lid
      if (Math.random() > 0.45 && chunks.length - clearedCount > targetQuota * 2) {
        continue;
      }
      c.scattered = true;
      clearedCount += 1;
      hit += 1;

      const sidePush = (dirX !== 0 ? dirX : Math.random() - 0.5) * (1.8 + Math.random() * 2.2);
      c.velocity.set(
        sidePush + (Math.random() - 0.5) * 1.4,
        (c.isLeaf ? 1.8 : 1.1) + Math.random() * 1.8 * strength,
        0.5 + Math.random() * 1.8
      );
      c.angVel.set(
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 7
      );
    }

    // Fallback sweep if random skip didn't pick enough
    if (hit < targetQuota) {
      for (let i = 0; i < chunks.length && hit < targetQuota; i++) {
        const c = chunks[i];
        if (c.scattered) continue;
        c.scattered = true;
        clearedCount += 1;
        hit += 1;
        c.velocity.set(
          (dirX || 0.6) * 2.1 + (Math.random() - 0.5) * 1.5,
          1.4 + Math.random() * 1.4,
          0.6 + Math.random() * 1.5
        );
        c.angVel.set(4, 6, 4);
      }
    }

    return Math.min(1, clearedCount / (chunks.length * 0.88));
  };

  const getClearedProgress = () =>
    Math.min(1, clearedCount / (chunks.length * 0.88));

  const triggerOpen = () => {
    if (openStarted) return;
    openStarted = true;
    openTimer = 0;
    // Clear any remaining flakes immediately so they spill off as the lid lifts
    chunks.forEach((c) => {
      if (!c.scattered) {
        c.scattered = true;
        clearedCount += 1;
        c.velocity.set(
          (Math.random() - 0.5) * 2.4,
          1.2 + Math.random() * 1.2,
          -1.4 - Math.random() * 1.2
        );
        c.angVel.set(3, 5, 3);
      }
    });
    letterMesh.visible = true;
    risePetals.forEach((p) => {
      p.mesh.visible = true;
    });
  };

  const update = (delta: number, elapsed: number) => {
    // Animate scattered snow & fluttering leaves
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (!c.scattered || !c.mesh.visible) continue;

      c.life -= delta * (c.isLeaf ? 0.55 : 0.72);
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }

      const flutter = c.isLeaf
        ? Math.sin(elapsed * 7 + i) * 1.4 * delta
        : 0;
      c.velocity.y -= (c.isLeaf ? 1.5 : 2.8) * delta;
      c.velocity.x += flutter;

      c.mesh.position.addScaledVector(c.velocity, delta);
      c.mesh.rotation.x += c.angVel.x * delta;
      c.mesh.rotation.y += c.angVel.y * delta;
      c.mesh.rotation.z += c.angVel.z * delta;

      const mat = c.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, c.life);
    }

    // Subtle lock shimmer once uncovered
    const cleared = getClearedProgress();
    if (cleared >= 1 && !openStarted) {
      lockMat.emissiveIntensity = 0.35 + Math.sin(elapsed * 3.2) * 0.2;
    }

    // Physical Chest Opening Choreography
    if (openStarted) {
      openTimer += delta;

      // Phase 1 (0..0.38s): Lock glows & hasp pops open
      const lockT = THREE.MathUtils.clamp(openTimer / 0.38, 0, 1);
      lockMat.emissiveIntensity = 0.6 + Math.sin(lockT * Math.PI) * 1.4;
      haspPivot.rotation.x = THREE.MathUtils.lerp(0, -1.25, lockT);

      // Phase 2 (0.3s..2.0s): Hinged lid groans open smoothly
      const lidT = THREE.MathUtils.clamp((openTimer - 0.3) / 1.7, 0, 1);
      const lidEase = 1 - Math.pow(1 - lidT, 3);
      lidPivot.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.62, lidEase);

      // Phase 3 (0.7s..2.5s): Golden light spills onto the snow & letter floats up
      const glowT = THREE.MathUtils.clamp((openTimer - 0.55) / 1.4, 0, 1);
      interiorLight.intensity = glowT * 5.8 + Math.sin(elapsed * 2.4) * 0.35 * glowT;

      const letterT = THREE.MathUtils.clamp((openTimer - 1.1) / 1.6, 0, 1);
      const letterEase = 1 - Math.pow(1 - letterT, 3);
      letterMesh.position.y =
        THREE.MathUtils.lerp(0.79, 2.05, letterEase) +
        (letterT >= 1 ? Math.sin(elapsed * 1.6) * 0.05 : 0);
      letterMesh.position.z = THREE.MathUtils.lerp(0, 0.35, letterEase);
      letterMesh.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.45, -0.08, letterEase);
      letterMesh.rotation.y = Math.sin(elapsed * 0.8) * 0.06 * letterEase;

      // Rising petals & golden glow inside the chest
      risePetalMat.opacity = Math.min(0.88, glowT * 0.88);
      for (let i = 0; i < risePetals.length; i++) {
        const rp = risePetals[i];
        const age = ((elapsed * rp.speed + rp.phase) % 2.8) / 2.8;
        rp.mesh.position.y = 0.85 + age * 2.3;
        rp.mesh.position.x = Math.cos(elapsed * 1.5 + rp.phase) * rp.radius * (0.4 + age);
        rp.mesh.position.z = Math.sin(elapsed * 1.3 + rp.phase) * rp.radius * 0.7;
        rp.mesh.rotation.x = elapsed * 1.4 + rp.phase;
        rp.mesh.rotation.y = elapsed * 1.8;
      }
    }
  };

  return {
    group,
    shadowMesh,
    worldPosition,
    scatterAt,
    getClearedProgress,
    triggerOpen,
    isOpened: () => openStarted,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
