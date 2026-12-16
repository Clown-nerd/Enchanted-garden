import * as THREE from 'three';
import { GARDEN_CONFIG } from '../config';
import {
  createArchLeafSprayGeometry,
  createMiniRoseClusterGeometry,
  createSupportingFlowerGeometries,
} from './botanicalGeometry';
import {
  createBarkTexture,
  createSnowBumpTexture,
  createSoftGlowTexture,
} from './proceduralTextures';

export function groundHeightAt(x: number, z: number): number {
  // Keep central pathway clear & gently sloped through the archway and clearings
  const absX = Math.abs(x);
  const pathHalfWidth = z > -16 ? 2.1 : 3.2;
  const bankFactor = THREE.MathUtils.smoothstep(absX, pathHalfWidth, pathHalfWidth + 6.5);
  const rollingHills =
    (Math.sin(x * 0.14) * Math.cos(z * 0.11) * 1.15 +
      Math.sin(x * 0.06 + z * 0.05) * 0.9) *
    bankFactor;

  // Subtle rise in distant horizon beyond the chest
  const horizonRise =
    z < -98 ? Math.pow((-z - 98) / 28, 1.5) * 3.8 : 0;

  return rollingHills + horizonRise;
}

export interface WinterEnvironmentHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    snowMultiplier: number,
    parallaxX: number,
    parallaxY: number,
    scrollProgress: number
  ) => void;
  dispose: () => void;
}

export function buildWinterEnvironment(): WinterEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glowTex = createSoftGlowTexture();
  const snowBump = createSnowBumpTexture();
  const barkTex = createBarkTexture();
  disposables.push(glowTex, snowBump, barkTex);

  // ------------------------------------------------------------------
  // 1. Snow Terrain Mesh (Pathway + Expansive Valley Hills)
  // ------------------------------------------------------------------
  const terrainGeo = new THREE.PlaneGeometry(150, 160, 110, 120);
  terrainGeo.rotateX(-Math.PI * 0.5);
  terrainGeo.translate(0, 0, -56);

  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const cPath = new THREE.Color('#eef1f3');
  const cBank = new THREE.Color('#cfdbe6');
  const cShadow = new THREE.Color('#9fb3c6');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = groundHeightAt(x, z);
    tPos.setY(i, y);

    const distFromPath = Math.min(1, Math.abs(x) / 10);
    tmpColor.copy(cPath).lerp(cBank, distFromPath * 0.7);
    if (y > 0.8) {
      tmpColor.lerp(cShadow, Math.min(0.45, (y - 0.8) * 0.16));
    }
    tColors[i * 3] = tmpColor.r;
    tColors[i * 3 + 1] = tmpColor.g;
    tColors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: snowBump,
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // ------------------------------------------------------------------
  // 2. Scene 1: Snowy Romantic Rose Archway (70% Reference Image 1)
  // ------------------------------------------------------------------
  const archwayGroup = new THREE.Group();
  const swayBranchesGroup = new THREE.Group();
  archwayGroup.add(swayBranchesGroup);
  group.add(archwayGroup);

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    color: new THREE.Color('#4a3c37'),
    roughness: 0.88,
    metalness: 0.03,
  });
  const branchSnowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f1f4f3'),
    roughness: 0.85,
    metalness: 0.02,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d3d34'),
    roughness: 0.72,
  });
  const ornamentGoldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4c878'),
    emissive: new THREE.Color('#d9964a'),
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.9,
    clearcoat: 0.6,
  });
  disposables.push(barkMat, branchSnowMat, vineMat, ornamentGoldMat);

  // Arch rib positions creating a tunnel with a strong central vanishing point
  const archZList = [3.6, 1.2, -1.6, -4.8, -8.4];
  const fairyLightPositions: THREE.Vector3[] = [];

  archZList.forEach((az, idx) => {
    const width = 2.65 + (idx === 0 ? 0.35 : 0);
    const height = 3.65 + (idx === 0 ? 0.25 : 0);

    // Main intertwined left + right branches forming the arch
    for (let strand = 0; strand < 2; strand++) {
      const twist = strand === 0 ? 0.14 : -0.14;
      const pts: THREE.Vector3[] = [];
      const steps = 14;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const angle = Math.PI * (1 - t);
        const x =
          Math.cos(angle) * (width + Math.sin(t * 9 + strand) * 0.14);
        const y =
          Math.sin(angle) * height +
          (t === 0 || t === 1 ? -0.1 : Math.cos(t * 7 + idx) * 0.08);
        const z = az + Math.sin(t * 6 + strand * 2) * twist;
        pts.push(new THREE.Vector3(x, Math.max(-0.1, y), z));

        if (s > 0 && s < steps && strand === 0 && s % 2 === 0) {
          fairyLightPositions.push(new THREE.Vector3(x * 0.96, y * 0.98, z));
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const branchGeo = new THREE.TubeGeometry(
        curve,
        24,
        strand === 0 ? 0.075 : 0.048,
        7,
        false
      );
      const branchMesh = new THREE.Mesh(branchGeo, barkMat);
      branchMesh.castShadow = true;
      swayBranchesGroup.add(branchMesh);
      disposables.push(branchGeo);

      // Snow accumulated on top of the upper arch curve
      if (strand === 0) {
        const snowPts = pts.slice(3, 12).map((p) => new THREE.Vector3(p.x, p.y + 0.055, p.z));
        const snowCurve = new THREE.CatmullRomCurve3(snowPts);
        const snowCapGeo = new THREE.TubeGeometry(snowCurve, 16, 0.052, 6, false);
        const snowCap = new THREE.Mesh(snowCapGeo, branchSnowMat);
        swayBranchesGroup.add(snowCap);
        disposables.push(snowCapGeo);
      }
    }
  });

  // Climbing porcelain-blush & cream roses + evergreen foliage along the archway
  const archRoseColors = ['#f5cfd2', '#f7e2de', '#e5b2ba', '#dca4ae'];
  const archRoseGeo = createMiniRoseClusterGeometry();
  const archLeafGeo = createArchLeafSprayGeometry();
  disposables.push(archRoseGeo, archLeafGeo);

  const archRoseMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color('#ffeae8'),
  });
  const archFoliageMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2d4337'),
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.3,
    sheenColor: new THREE.Color('#7ca18a'),
  });
  disposables.push(archRoseMat, archFoliageMat);

  const roseCount = 86;
  const roseInstanced = new THREE.InstancedMesh(
    archRoseGeo,
    archRoseMat,
    roseCount
  );

  const archLeafCount = 180;
  const archLeafInstanced = new THREE.InstancedMesh(
    archLeafGeo,
    archFoliageMat,
    archLeafCount
  );

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (let i = 0; i < roseCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isForeground = i < 16;
    const archIdx = isForeground ? 0 : (i % archZList.length);
    const ribAz = archZList[archIdx];
    const ribWidth = 2.65 + (archIdx === 0 ? 0.35 : 0);
    const ribHeight = 3.65 + (archIdx === 0 ? 0.25 : 0);

    // Parameter along left/right side of the arch rib (0.14 = near base -> 0.88 = near top)
    const archParam = isForeground
      ? 0.22 + (i % 7) * 0.095
      : 0.14 + Math.random() * 0.74;
    const angle = archParam * Math.PI * 0.48;
    const rX =
      side * Math.cos(angle) * (ribWidth + (Math.random() - 0.5) * 0.24);
    const rY =
      Math.max(0.35, Math.sin(angle) * ribHeight + (Math.random() - 0.5) * 0.2);
    const az = isForeground
      ? 3.75 + (i % 4) * 0.14
      : ribAz + (Math.random() - 0.5) * 0.36;

    dummy.position.set(rX, rY, az);
    // Orient bloom slightly inward/forward toward the walkway viewer
    dummy.rotation.set(
      0.35 + (Math.random() - 0.5) * 0.45,
      (side < 0 ? 0.55 : -0.55) + (Math.random() - 0.5) * 0.65,
      (Math.random() - 0.5) * 0.45
    );
    dummy.scale.setScalar((isForeground ? 1.24 : 0.92) + Math.random() * 0.42);
    dummy.updateMatrix();
    roseInstanced.setMatrixAt(i, dummy.matrix);

    cTmp.set(archRoseColors[i % archRoseColors.length]);
    roseInstanced.setColorAt(i, cTmp);
  }
  roseInstanced.instanceMatrix.needsUpdate = true;
  if (roseInstanced.instanceColor) roseInstanced.instanceColor.needsUpdate = true;
  roseInstanced.computeBoundingSphere();
  swayBranchesGroup.add(roseInstanced);

  for (let i = 0; i < archLeafCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isForeground = i < 24;
    const archIdx = isForeground ? 0 : (i % archZList.length);
    const ribAz = archZList[archIdx];
    const ribWidth = 2.65 + (archIdx === 0 ? 0.35 : 0);
    const ribHeight = 3.65 + (archIdx === 0 ? 0.25 : 0);

    const archParam = 0.1 + Math.random() * 0.8;
    const angle = archParam * Math.PI * 0.48;
    const lx =
      side * Math.cos(angle) * (ribWidth + (Math.random() - 0.5) * 0.28);
    const ly =
      Math.max(0.28, Math.sin(angle) * ribHeight + (Math.random() - 0.5) * 0.22);
    const az = isForeground
      ? 3.7 + Math.random() * 0.45
      : ribAz + (Math.random() - 0.5) * 0.4;

    dummy.position.set(lx, ly, az);
    dummy.rotation.set(
      0.4 + Math.random() * 0.9,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.5
    );
    dummy.scale.setScalar(0.82 + Math.random() * 0.58);
    dummy.updateMatrix();
    archLeafInstanced.setMatrixAt(i, dummy.matrix);
  }
  archLeafInstanced.instanceMatrix.needsUpdate = true;
  archLeafInstanced.computeBoundingSphere();
  swayBranchesGroup.add(archLeafInstanced);

  // Hanging vines, delicate ornaments, and twinkling golden star on primary arch
  const ornamentGeo = new THREE.SphereGeometry(0.085, 14, 12);
  const starGeo = new THREE.OctahedronGeometry(0.14, 0);
  disposables.push(ornamentGeo, starGeo);

  const ornamentOffsets = [
    [-1.4, 3.0, 2.8],
    [-0.75, 3.45, 1.4],
    [0.85, 3.4, 1.3],
    [1.45, 2.95, 2.7],
    [-1.1, 3.25, -1.5],
    [1.15, 3.2, -1.6],
  ];
  ornamentOffsets.forEach(([ox, oy, oz]) => {
    const stemGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.24, 4);
    const stem = new THREE.Mesh(stemGeo, ornamentGoldMat);
    stem.position.set(ox, oy + 0.12, oz);
    const bauble = new THREE.Mesh(ornamentGeo, ornamentGoldMat);
    bauble.position.set(ox, oy, oz);
    swayBranchesGroup.add(stem, bauble);
    disposables.push(stemGeo);
  });

  const starMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe9c4'),
    emissive: new THREE.Color('#ffd996'),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.7,
  });
  const apexStar = new THREE.Mesh(starGeo, starMat);
  apexStar.position.set(0, 3.72, 2.2);
  swayBranchesGroup.add(apexStar);
  disposables.push(starMat);

  // Distant glowing fairy-light archway (central vanishing point bokeh from Reference 1)
  const distantBokehCount = 46;
  const distantBokehPositions = new Float32Array(distantBokehCount * 3);
  for (let i = 0; i < distantBokehCount; i++) {
    const t = i / (distantBokehCount - 1);
    const angle = Math.PI * (1 - t);
    distantBokehPositions[i * 3] = Math.cos(angle) * (2.3 + (Math.random() - 0.5) * 0.22);
    distantBokehPositions[i * 3 + 1] = Math.max(0.2, Math.sin(angle) * 3.15 + (Math.random() - 0.5) * 0.2);
    distantBokehPositions[i * 3 + 2] = -13.8 + (Math.random() - 0.5) * 0.8;
  }
  const distantBokehGeo = new THREE.BufferGeometry();
  distantBokehGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(distantBokehPositions, 3)
  );
  const distantBokehMat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color('#ffd996'),
    size: 0.72,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const distantBokehPoints = new THREE.Points(distantBokehGeo, distantBokehMat);
  archwayGroup.add(distantBokehPoints);
  disposables.push(distantBokehGeo, distantBokehMat);

  // Twinkling Archway Fairy Lights (individual animated intensities via custom vertex colors)
  // Supplement with random lights along sides
  while (fairyLightPositions.length < GARDEN_CONFIG.environment.fairyLightCount) {
    const side = fairyLightPositions.length % 2 === 0 ? -1 : 1;
    const z = 4.4 - Math.random() * 12.5;
    const y = 0.5 + Math.random() * 2.9;
    const x = side * (2.25 - (y / 3.8) * 0.85 + (Math.random() - 0.5) * 0.4);
    fairyLightPositions.push(new THREE.Vector3(x, y, z));
  }

  const fCount = fairyLightPositions.length;
  const fPosArr = new Float32Array(fCount * 3);
  const fColArr = new Float32Array(fCount * 3);
  const fPhases = new Float32Array(fCount);
  const warmPalette = [
    new THREE.Color('#ffd996'),
    new THREE.Color('#f4c878'),
    new THREE.Color('#ffe9c4'),
    new THREE.Color('#f5cfd2'),
  ];
  for (let i = 0; i < fCount; i++) {
    fPosArr[i * 3] = fairyLightPositions[i].x;
    fPosArr[i * 3 + 1] = fairyLightPositions[i].y;
    fPosArr[i * 3 + 2] = fairyLightPositions[i].z;
    fPhases[i] = Math.random() * Math.PI * 2;
    const col = warmPalette[i % warmPalette.length];
    fColArr[i * 3] = col.r;
    fColArr[i * 3 + 1] = col.g;
    fColArr[i * 3 + 2] = col.b;
  }
  const fairyGeo = new THREE.BufferGeometry();
  fairyGeo.setAttribute('position', new THREE.BufferAttribute(fPosArr, 3));
  const fairyColorAttr = new THREE.BufferAttribute(fColArr, 3);
  fairyGeo.setAttribute('color', fairyColorAttr);

  const fairyMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 0.44,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fairyPoints = new THREE.Points(fairyGeo, fairyMat);
  swayBranchesGroup.add(fairyPoints);
  disposables.push(fairyGeo, fairyMat);

  // Warm fairy-light glow pools inside the archway
  const archGlowLight1 = new THREE.PointLight('#ffd996', 3.4, 15, 1.5);
  archGlowLight1.position.set(0, 2.7, 1.5);
  const archGlowLight2 = new THREE.PointLight('#f4c878', 3.2, 16, 1.4);
  archGlowLight2.position.set(0, 2.5, -10.5);
  archwayGroup.add(archGlowLight1, archGlowLight2);

  // ------------------------------------------------------------------
  // 3. Scene 2: Expansive Winter Garden (30% Reference Image 2)
  // ------------------------------------------------------------------
  // Aurora Borealis ribbon across the midnight sky
  const auroraGeo = new THREE.PlaneGeometry(145, 28, 48, 12);
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.52 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.08 + uTime * 0.25) * 4.5;
        p.y += cos(p.x * 0.05 - uTime * 0.18) * 1.8;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      void main() {
        float wave1 = sin(vUv.x * 9.0 + uTime * 0.35) * 0.5 + 0.5;
        float wave2 = cos(vUv.x * 15.0 - uTime * 0.22) * 0.5 + 0.5;
        float curtains = pow(wave1 * 0.65 + wave2 * 0.35, 1.6);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        vec3 teal = vec3(0.325, 0.749, 0.753);
        vec3 cyan = vec3(0.18, 0.55, 0.68);
        vec3 violet = vec3(0.439, 0.318, 0.557);
        vec3 col = mix(teal, cyan, wave1);
        col = mix(col, violet, smoothstep(0.55, 1.0, vUv.y) * 0.45);
        float alpha = curtains * verticalFade * edgeFade * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(0, 26, -112);
  group.add(auroraMesh);
  disposables.push(auroraGeo, auroraMat);

  // Subtle midnight starfield overhead
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 180;
    starPos[i * 3 + 1] = 14 + Math.random() * 44;
    starPos[i * 3 + 2] = -20 - Math.random() * 115;
  }
  const starFieldGeo = new THREE.BufferGeometry();
  starFieldGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starFieldMat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color('#dce8ed'),
    size: 0.42,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const starField = new THREE.Points(starFieldGeo, starFieldMat);
  group.add(starField);
  disposables.push(starFieldGeo, starFieldMat);

  // Redesigned Procedural Pine Trees: Multi-tiered irregular branches with snow caps and visible trunks
  const pineCount = GARDEN_CONFIG.environment.pineTreeCount;
  const pineTier1Geo = new THREE.ConeGeometry(1.8, 3.2, 8);
  pineTier1Geo.translate(0, 1.8, 0);
  const pineTier2Geo = new THREE.ConeGeometry(1.4, 2.8, 8);
  pineTier2Geo.translate(0, 3.6, 0);
  const pineTier3Geo = new THREE.ConeGeometry(1.0, 2.4, 8);
  pineTier3Geo.translate(0, 5.2, 0);
  const pineSnowCapGeo = new THREE.ConeGeometry(0.6, 1.2, 8);
  pineSnowCapGeo.translate(0, 6.2, 0);
  const pineTrunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.2, 6);
  pineTrunkGeo.translate(0, 1.5, 0);

  const pineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#233a30'),
    roughness: 0.88,
  });
  const pineSecondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#172B25'),
    roughness: 0.9,
  });
  const pineSnowCapMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff9ef'),
    roughness: 0.82,
  });
  const pineTrunkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3f2b1c'),
    roughness: 0.94,
  });
  disposables.push(
    pineTier1Geo,
    pineTier2Geo,
    pineTier3Geo,
    pineSnowCapGeo,
    pineTrunkGeo,
    pineMat,
    pineSecondaryMat,
    pineSnowCapMat,
    pineTrunkMat
  );

  const pineT1Inst = new THREE.InstancedMesh(pineTier1Geo, pineMat, pineCount);
  const pineT2Inst = new THREE.InstancedMesh(pineTier2Geo, pineSecondaryMat, pineCount);
  const pineT3Inst = new THREE.InstancedMesh(pineTier3Geo, pineMat, pineCount);
  const pineSnowInst = new THREE.InstancedMesh(pineSnowCapGeo, pineSnowCapMat, pineCount);
  const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, pineCount);

  for (let i = 0; i < pineCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isHorizon = i > pineCount - 20;
    const px = isHorizon
      ? (Math.random() - 0.5) * 95
      : side * (12 + Math.random() * 38);
    const pz = isHorizon ? -108 - Math.random() * 18 : -16 - Math.random() * 95;
    const py = groundHeightAt(px, pz) - 0.2;
    const scale = 0.8 + Math.random() * 0.75;
    const tiltX = (Math.random() - 0.5) * 0.08;
    const tiltZ = (Math.random() - 0.5) * 0.08;

    dummy.position.set(px, py, pz);
    dummy.rotation.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    pineT1Inst.setMatrixAt(i, dummy.matrix);
    pineT2Inst.setMatrixAt(i, dummy.matrix);
    pineT3Inst.setMatrixAt(i, dummy.matrix);
    pineSnowInst.setMatrixAt(i, dummy.matrix);
    pineTrunkInst.setMatrixAt(i, dummy.matrix);
  }
  [pineT1Inst, pineT2Inst, pineT3Inst, pineSnowInst, pineTrunkInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // Dense Supporting Organic 3D Flowers throughout the winter garden (InstancedMesh)
  const supCount = GARDEN_CONFIG.environment.supportingFlowerCount;
  const cupCount = Math.ceil(supCount / 2);
  const rosetteCount = supCount - cupCount;

  const cupGeos = createSupportingFlowerGeometries('cup');
  const rosetteGeos = createSupportingFlowerGeometries('rosette');
  disposables.push(
    cupGeos.bloomGeo,
    cupGeos.centerGeo,
    cupGeos.stemGeo,
    cupGeos.leafGeo,
    rosetteGeos.bloomGeo,
    rosetteGeos.centerGeo,
    rosetteGeos.stemGeo,
    rosetteGeos.leafGeo
  );

  const supBloomMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffe9e6'),
  });
  const supCenterMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#d9964a'),
    emissiveIntensity: 0.1,
    roughness: 0.65,
  });
  const supStemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d4337'),
    roughness: 0.76,
    metalness: 0.02,
  });
  const supLeafMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2f4c3c'),
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.25,
    sheenColor: new THREE.Color('#7ca18a'),
  });
  disposables.push(supBloomMat, supCenterMat, supStemMat, supLeafMat);

  const cupBlooms = new THREE.InstancedMesh(cupGeos.bloomGeo, supBloomMat, cupCount);
  const cupCenters = new THREE.InstancedMesh(cupGeos.centerGeo, supCenterMat, cupCount);
  const cupStems = new THREE.InstancedMesh(cupGeos.stemGeo, supStemMat, cupCount);
  const cupLeaves = new THREE.InstancedMesh(cupGeos.leafGeo, supLeafMat, cupCount);

  const rosBlooms = new THREE.InstancedMesh(rosetteGeos.bloomGeo, supBloomMat, rosetteCount);
  const rosCenters = new THREE.InstancedMesh(rosetteGeos.centerGeo, supCenterMat, rosetteCount);
  const rosStems = new THREE.InstancedMesh(rosetteGeos.stemGeo, supStemMat, rosetteCount);
  const rosLeaves = new THREE.InstancedMesh(rosetteGeos.leafGeo, supLeafMat, rosetteCount);

  const gardenFlowerPalette = [
    '#f5cfd2',
    '#dca4ae',
    '#b3263e',
    '#a98cbf',
    '#70518e',
    '#53bfc0',
    '#f4c878',
    '#f1f4f3',
  ];
  const centerPalette = ['#ffd996', '#f4c878', '#ffe9c4', '#e5a852'];

  // Cluster naturally along the garden clearings while leaving the center pathway clear
  for (let i = 0; i < supCount; i++) {
    const clusterSeed = Math.floor(i / 6);
    const side = clusterSeed % 2 === 0 ? -1 : 1;
    const cx = side * (3.2 + ((clusterSeed * 37) % 19));
    const cz = -16 - ((clusterSeed * 53) % 86);
    const px = cx + (Math.random() - 0.5) * 4.5;
    const pz = cz + (Math.random() - 0.5) * 4.5;
    const py = groundHeightAt(px, pz) - 0.04;
    const hScale = 0.72 + Math.random() * 1.25;
    const xzScale = 0.9 + Math.random() * 0.45;

    dummy.position.set(px, py, pz);
    dummy.rotation.set(
      (Math.random() - 0.5) * 0.16,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.16
    );
    dummy.scale.set(xzScale, hScale, xzScale);
    dummy.updateMatrix();

    cTmp.set(gardenFlowerPalette[i % gardenFlowerPalette.length]);
    const centerHex = centerPalette[i % centerPalette.length];

    if (i % 2 === 0) {
      const idx = Math.floor(i / 2);
      cupBlooms.setMatrixAt(idx, dummy.matrix);
      cupCenters.setMatrixAt(idx, dummy.matrix);
      cupStems.setMatrixAt(idx, dummy.matrix);
      cupLeaves.setMatrixAt(idx, dummy.matrix);
      cupBlooms.setColorAt(idx, cTmp);
      cTmp.set(centerHex);
      cupCenters.setColorAt(idx, cTmp);
    } else {
      const idx = Math.floor(i / 2);
      rosBlooms.setMatrixAt(idx, dummy.matrix);
      rosCenters.setMatrixAt(idx, dummy.matrix);
      rosStems.setMatrixAt(idx, dummy.matrix);
      rosLeaves.setMatrixAt(idx, dummy.matrix);
      rosBlooms.setColorAt(idx, cTmp);
      cTmp.set(centerHex);
      rosCenters.setColorAt(idx, cTmp);
    }
  }

  [
    cupBlooms,
    cupCenters,
    cupStems,
    cupLeaves,
    rosBlooms,
    rosCenters,
    rosStems,
    rosLeaves,
  ].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // ------------------------------------------------------------------
  // 4. Three Independent Snowfall Layers + Golden Drifting Particles
  // ------------------------------------------------------------------
  interface ParticleLayer {
    points: THREE.Points;
    positions: Float32Array;
    speeds: Float32Array;
    drifts: Float32Array;
    spreadX: number;
    heightY: number;
    depthZ: number;
    baseOpacity: number;
    material: THREE.PointsMaterial;
  }

  const createSnowLayer = (
    count: number,
    size: number,
    opacity: number,
    minSpeed: number,
    maxSpeed: number,
    spreadX: number,
    heightY: number,
    depthZ: number
  ): ParticleLayer => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spreadX;
      positions[i * 3 + 1] = Math.random() * heightY;
      positions[i * 3 + 2] = 10 - Math.random() * depthZ;
      speeds[i] = minSpeed + Math.random() * (maxSpeed - minSpeed);
      drifts[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: glowTex,
      color: new THREE.Color('#f2f3f2'),
      size,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    group.add(points);
    disposables.push(geo, material);

    return {
      points,
      positions,
      speeds,
      drifts,
      spreadX,
      heightY,
      depthZ,
      baseOpacity: opacity,
      material,
    };
  };

  const snowLayers: ParticleLayer[] = [
    // Far background: very small, slow, soft
    createSnowLayer(
      GARDEN_CONFIG.environment.snowCounts.far,
      0.16,
      0.32,
      0.35,
      0.65,
      68,
      24,
      130
    ),
    // Midground: medium drifting flakes
    createSnowLayer(
      GARDEN_CONFIG.environment.snowCounts.mid,
      0.26,
      0.65,
      0.75,
      1.25,
      44,
      18,
      125
    ),
    // Foreground: larger, sharper, faster flakes
    createSnowLayer(
      GARDEN_CONFIG.environment.snowCounts.near,
      0.38,
      0.86,
      1.35,
      2.1,
      22,
      12,
      115
    ),
  ];

  // Golden Drifting Bokeh Particles
  const goldCount = GARDEN_CONFIG.environment.goldenParticleCount;
  const goldPos = new Float32Array(goldCount * 3);
  const goldSeeds = new Float32Array(goldCount);
  for (let i = 0; i < goldCount; i++) {
    goldPos[i * 3] = (Math.random() - 0.5) * 28;
    goldPos[i * 3 + 1] = 0.4 + Math.random() * 5.2;
    goldPos[i * 3 + 2] = 6 - Math.random() * 112;
    goldSeeds[i] = Math.random() * Math.PI * 2;
  }
  const goldGeo = new THREE.BufferGeometry();
  goldGeo.setAttribute('position', new THREE.BufferAttribute(goldPos, 3));
  const goldMat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color('#ffd996'),
    size: 0.28,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldPoints = new THREE.Points(goldGeo, goldMat);
  goldPoints.frustumCulled = false;
  group.add(goldPoints);
  disposables.push(goldGeo, goldMat);

  // ------------------------------------------------------------------
  // 5. Per-frame Environmental Update
  // ------------------------------------------------------------------
  const update = (
    elapsed: number,
    delta: number,
    snowMultiplier: number,
    parallaxX: number,
    parallaxY: number,
    scrollProgress: number
  ) => {
    // Gentle breeze sway on archway branches + subtle parallax shift on foreground
    swayBranchesGroup.rotation.z =
      Math.sin(elapsed * 0.55) * 0.008 + parallaxX * 0.015;
    swayBranchesGroup.rotation.x =
      Math.cos(elapsed * 0.42) * 0.005 + parallaxY * 0.01;

    // Star twinkle
    apexStar.rotation.y = elapsed * 0.5;
    starMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 2.8) * 0.45;

    // Independent fairy light twinkle
    for (let i = 0; i < fCount; i++) {
      const tw = 0.58 + 0.42 * Math.sin(elapsed * 2.2 + fPhases[i]);
      const baseCol = warmPalette[i % warmPalette.length];
      fairyColorAttr.setXYZ(i, baseCol.r * tw, baseCol.g * tw, baseCol.b * tw);
    }
    fairyColorAttr.needsUpdate = true;

    // Warm archway light breathing
    archGlowLight1.intensity = 3.2 + Math.sin(elapsed * 1.4) * 0.35;
    archGlowLight2.intensity = 3.0 + Math.cos(elapsed * 1.1) * 0.3;

    // Aurora shader drift (stronger once past the archway)
    auroraMat.uniforms.uTime.value = elapsed;
    auroraMat.uniforms.uIntensity.value =
      0.34 + THREE.MathUtils.smoothstep(scrollProgress, 0.08, 0.24) * 0.26;

    // Snow layers
    for (let l = 0; l < snowLayers.length; l++) {
      const layer = snowLayers[l];
      const posAttr = layer.points.geometry.attributes
        .position as THREE.BufferAttribute;
      const arr = layer.positions;
      const windPush = parallaxX * (0.25 + l * 0.35);
      layer.material.opacity = Math.min(
        1,
        layer.baseOpacity * (0.88 + snowMultiplier * 0.16)
      );

      for (let i = 0; i < layer.speeds.length; i++) {
        const idx = i * 3;
        arr[idx + 1] -= layer.speeds[i] * delta * snowMultiplier;
        arr[idx] +=
          (Math.sin(elapsed * 0.8 + layer.drifts[i]) * (0.18 + l * 0.14) +
            windPush) *
          delta;

        if (arr[idx + 1] < -0.5) {
          arr[idx + 1] = layer.heightY;
          arr[idx] = (Math.random() - 0.5) * layer.spreadX;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Golden drifting bokeh particles
    const gAttr = goldGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < goldCount; i++) {
      const idx = i * 3;
      goldPos[idx + 1] += Math.sin(elapsed * 0.9 + goldSeeds[i]) * 0.14 * delta;
      goldPos[idx] += Math.cos(elapsed * 0.6 + goldSeeds[i]) * 0.12 * delta;
    }
    gAttr.needsUpdate = true;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
