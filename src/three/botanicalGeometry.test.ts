import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { FlowerSpecies } from '../config';
import {
  computeRingTiltAtBloom,
  computeShadowFalloff,
  createArchLeafSprayGeometry,
  createMiniRoseClusterGeometry,
  createSculptedLeafGeometry,
  createSculptedPetalGeometry,
  createSupportingFlowerGeometries,
  createTaperedStemGeometry,
  getSpeciesRingSpecs,
} from './botanicalGeometry';
import {
  createSpeciesPetalBank,
  getSpeciesMaterialProfile,
  petalRand,
} from './proceduralFlowers';

function assertValidGeometry(geo: THREE.BufferGeometry, label: string) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  assert.ok(pos && pos.count > 0, `${label}: position attribute missing or empty`);
  assert.ok(norm && norm.count === pos.count, `${label}: normal count mismatch`);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${label}: non-finite position at ${i}`);

    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Number.isFinite(nLen) && nLen > 0.9 && nLen < 1.1, `${label}: non-unit normal (${nLen}) at ${i}`);
  }

  assert.ok(geo.index && geo.index.count >= 12, `${label}: missing index buffer`);
  assert.equal(geo.index.count % 3, 0, `${label}: index count not divisible by 3`);
}

function computeSignedVolume(geo: THREE.BufferGeometry): number {
  const pos = geo.attributes.position;
  const idx = geo.index!;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let vol6 = 0;

  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i));
    b.fromBufferAttribute(pos, idx.getX(i + 1));
    c.fromBufferAttribute(pos, idx.getX(i + 2));
    cross.crossVectors(b, c);
    vol6 += a.dot(cross);
  }
  return vol6 / 6;
}

test('createSculptedPetalGeometry builds closed volumetric mesh with outward normals and positive thickness', () => {
  const geo = createSculptedPetalGeometry({
    width: 0.5,
    height: 0.7,
    cupDepth: 0.18,
    curlTip: 0.12,
    thickness: 0.022,
    segU: 24,
    segV: 36,
  });

  assertValidGeometry(geo, 'sculptedPetal');

  // Verify tessellation meets detailed botanical target
  const cols = 25;
  const rows = 37;
  const surfCount = cols * rows;
  const perimCount = 2 * 24 + 2 * 36;
  assert.equal(geo.attributes.position.count, surfCount * 2 + perimCount);

  // Closed manifold mesh with consistent outward winding must have strictly positive signed volume
  const volume = computeSignedVolume(geo);
  assert.ok(volume > 0.0005, `Expected positive volumetric petal volume, got ${volume}`);

  // Verify front and back surfaces are physically separated by thickness
  const pos = geo.attributes.position;
  const centerIdx = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
  const f = new THREE.Vector3().fromBufferAttribute(pos, centerIdx);
  const b = new THREE.Vector3().fromBufferAttribute(pos, surfCount + centerIdx);
  assert.ok(f.distanceTo(b) > 0.01, `Expected physical thickness at petal center, got ${f.distanceTo(b)}`);

  geo.dispose();
});

test('all six flower species have distinct botanical ring architectures', () => {
  const speciesList: FlowerSpecies[] = [
    'rose',
    'peony',
    'tulip',
    'lily',
    'ranunculus',
    'dahlia',
  ];

  const signatures = speciesList.map((sp) => {
    const rings = getSpeciesRingSpecs(sp);
    assert.ok(rings.length >= 2, `${sp} must have at least 2 petal rings`);
    const totalPetals = rings.reduce((acc, r) => acc + r.count, 0);
    const maxOpenTilt = Math.max(...rings.map((r) => r.openTilt));
    return `${rings.length}:${totalPetals}:${maxOpenTilt.toFixed(2)}`;
  });

  // Every species must have a unique structural signature
  assert.equal(new Set(signatures).size, speciesList.length);
});

test('createSculptedLeafGeometry and createTaperedStemGeometry produce valid organic meshes', () => {
  const leaf = createSculptedLeafGeometry({
    length: 0.68,
    width: 0.3,
    thickness: 0.015,
  });
  assertValidGeometry(leaf, 'sculptedLeaf');
  assert.ok(computeSignedVolume(leaf) > 0, 'Leaf should have positive closed volume');
  leaf.dispose();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.2, 0),
    new THREE.Vector3(0.05, -0.6, 0.04),
    new THREE.Vector3(0, 0.02, 0),
  ]);
  const stem = createTaperedStemGeometry(curve, 18, 0.052, 0.036, 10);
  assertValidGeometry(stem, 'taperedStem');
  stem.dispose();
});

test('supporting flower and archway rose geometries are multi-petal organic meshes', () => {
  const archRose = createMiniRoseClusterGeometry();
  assertValidGeometry(archRose, 'archRose');
  // 15 petals * ~160 verts each -> far richer than a 12-face dodecahedron
  assert.ok(archRose.attributes.position.count > 1000);
  archRose.dispose();

  const archLeaves = createArchLeafSprayGeometry();
  assertValidGeometry(archLeaves, 'archLeafSpray');
  archLeaves.dispose();

  const cup = createSupportingFlowerGeometries('cup');
  assertValidGeometry(cup.bloomGeo, 'supportingCupBloom');
  assertValidGeometry(cup.centerGeo, 'supportingCupCenter');
  assertValidGeometry(cup.stemGeo, 'supportingCupStem');
  assertValidGeometry(cup.leafGeo, 'supportingCupLeaf');
  cup.bloomGeo.dispose();
  cup.centerGeo.dispose();
  cup.stemGeo.dispose();
  cup.leafGeo.dispose();

  const rosette = createSupportingFlowerGeometries('rosette');
  assertValidGeometry(rosette.bloomGeo, 'supportingRosetteBloom');
  assertValidGeometry(rosette.centerGeo, 'supportingRosetteCenter');
  rosette.bloomGeo.dispose();
  rosette.centerGeo.dispose();
  rosette.stemGeo.dispose();
  rosette.leafGeo.dispose();
});

test('computeShadowFalloff softens and widens smoothly with float height', () => {
  const low = computeShadowFalloff(1.2, 0);
  const high = computeShadowFalloff(2.4, 0);
  const bouquet = computeShadowFalloff(2.0, 1);

  assert.ok(high.scale > low.scale, 'Higher float should spread shadow wider');
  assert.ok(high.opacity < low.opacity, 'Higher float should soften shadow opacity');
  assert.ok(bouquet.opacity < high.opacity, 'Bouquet detachment should fade shadow');
});

test('createSculptedPetalGeometry reflexes outward for positive curlTip and cups inward for negative curlTip', () => {
  const segU = 12;
  const segV = 18;
  const cols = segU + 1;
  const tipCenterIdx = segV * cols + segU / 2;

  const reflexed = createSculptedPetalGeometry({
    width: 0.45,
    height: 0.8,
    cupDepth: 0.08,
    curlTip: 0.35,
    bellyCurve: 0.02,
    asymmetry: 0,
    segU,
    segV,
  });
  const cupped = createSculptedPetalGeometry({
    width: 0.45,
    height: 0.8,
    cupDepth: 0.08,
    curlTip: -0.25,
    bellyCurve: 0.02,
    asymmetry: 0,
    segU,
    segV,
  });

  const zOut = reflexed.attributes.position.getZ(tipCenterIdx);
  const zIn = cupped.attributes.position.getZ(tipCenterIdx);
  assert.ok(zOut > 0.25, `Positive curlTip should reflex outward (+Z), got ${zOut}`);
  assert.ok(zIn < -0.15, `Negative curlTip should cup inward (-Z), got ${zIn}`);

  reflexed.dispose();
  cupped.dispose();
});

test('all species maintain monotonic outward ring tilt ordering across every bloom stage', () => {
  const speciesList: FlowerSpecies[] = [
    'rose',
    'peony',
    'tulip',
    'lily',
    'ranunculus',
    'dahlia',
  ];

  for (const sp of speciesList) {
    const rings = getSpeciesRingSpecs(sp);
    for (let step = 0; step <= 10; step++) {
      const bloom = step / 10;
      for (let k = 0; k < rings.length - 1; k++) {
        const tInner = computeRingTiltAtBloom(rings[k], bloom);
        const tOuter = computeRingTiltAtBloom(rings[k + 1], bloom);
        assert.ok(
          tOuter >= tInner + 0.03,
          `${sp} ring ${k + 1} (${tOuter.toFixed(3)}) should stay outside ring ${k} (${tInner.toFixed(3)}) at bloom=${bloom}`
        );
      }
    }
  }
});

test('petal individuality options produce distinct valid volumetric variants', () => {
  const vA = createSculptedPetalGeometry({
    width: 0.54,
    height: 0.72,
    cupDepth: 0.16,
    curlTip: 0.14,
    twist: 0.035,
    cupSkew: 0.14,
    edgeWaveAmp: 0.032,
    seed: 2.5,
  });
  const vB = createSculptedPetalGeometry({
    width: 0.58,
    height: 0.75,
    cupDepth: 0.18,
    curlTip: 0.18,
    twist: -0.035,
    cupSkew: -0.14,
    edgeWaveAmp: 0.04,
    seed: 7.5,
  });

  assertValidGeometry(vA, 'variantA');
  assertValidGeometry(vB, 'variantB');
  assert.ok(computeSignedVolume(vA) > 0.0004);
  assert.ok(computeSignedVolume(vB) > 0.0004);

  const pA = vA.attributes.position;
  const pB = vB.attributes.position;
  let maxDiff = 0;
  for (let i = 0; i < pA.count; i++) {
    maxDiff = Math.max(
      maxDiff,
      Math.hypot(pA.getX(i) - pB.getX(i), pA.getY(i) - pB.getY(i), pA.getZ(i) - pB.getZ(i))
    );
  }
  assert.ok(maxDiff > 0.03, `Expected distinct variant shapes, got maxDiff=${maxDiff}`);

  vA.dispose();
  vB.dispose();
});

interface PlacedPetalSample {
  ringIdx: number;
  petalIdx: number;
  angle: number;
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  invMatrix: THREE.Matrix4;
  frontVertCount: number;
}

function buildPlacedPetalsAtBloom(
  species: FlowerSpecies,
  bloom: number,
  bank: { innerVariants: THREE.BufferGeometry[]; outerVariants: THREE.BufferGeometry[] }
): PlacedPetalSample[] {
  const ringSpecs = getSpeciesRingSpecs(species);
  const placed: PlacedPetalSample[] = [];
  const headCenterY = 0.065;

  const pivotPos = new THREE.Vector3();
  const pivotQuat = new THREE.Quaternion();
  const pivotEuler = new THREE.Euler();
  const pivotScale = new THREE.Vector3(1, 1, 1);
  const pivotMat = new THREE.Matrix4();

  const meshPos = new THREE.Vector3(0, 0, 0);
  const meshQuat = new THREE.Quaternion();
  const meshEuler = new THREE.Euler();
  const meshScale = new THREE.Vector3();
  const meshMat = new THREE.Matrix4();

  ringSpecs.forEach((ring, ringIdx) => {
    const variants = ring.layerRole === 'inner' ? bank.innerVariants : bank.outerVariants;
    for (let i = 0; i < ring.count; i++) {
      const rAz = petalRand(ringIdx, i, 1);
      const rRad = petalRand(ringIdx, i, 2);
      const rScaleX = petalRand(ringIdx, i, 3);
      const rScaleY = petalRand(ringIdx, i, 4);
      const rTilt = petalRand(ringIdx, i, 5);
      const rRoll = petalRand(ringIdx, i, 6);
      const rDelay = petalRand(ringIdx, i, 7);

      const angle = (i / ring.count) * Math.PI * 2 + ring.spiralOffset + rAz * 0.032;
      const radiusJitter = ring.radius + rRad * 0.0045;
      const delay = THREE.MathUtils.clamp(ring.ringDelay + rDelay * 0.02, 0, 0.68);
      const localT = THREE.MathUtils.clamp((bloom - delay) / Math.max(0.2, 1 - delay), 0, 1);
      const eased = localT * localT * (3 - 2 * localT);
      const tilt = THREE.MathUtils.lerp(ring.closedTilt + rTilt * 0.018, ring.openTilt + rTilt * 0.026, eased);
      const spin = THREE.MathUtils.lerp(ring.closedSpin + rRoll * 0.018, ring.openSpin + rRoll * 0.022, eased);

      pivotPos.set(
        Math.cos(angle) * radiusJitter,
        headCenterY + ring.yOffset + rScaleY * 0.0035,
        Math.sin(angle) * radiusJitter
      );
      pivotEuler.set(tilt, -angle + Math.PI * 0.5, spin, 'YXZ');
      pivotQuat.setFromEuler(pivotEuler);
      pivotMat.compose(pivotPos, pivotQuat, pivotScale);

      const geoIdx = (i + ringIdx * 2) % variants.length;
      const geo = variants[geoIdx];
      const scaleW = ring.scale * (1 + rScaleX * 0.048);
      const scaleH = ring.scale * (1 + rScaleY * 0.045);
      const spineRoll = ring.openRoll ? THREE.MathUtils.lerp(0.04, ring.openRoll, eased) : 0;
      meshEuler.set(0, spineRoll, rRoll * 0.038);
      meshQuat.setFromEuler(meshEuler);
      meshScale.set(scaleW, scaleH, ring.scale);
      meshMat.compose(meshPos, meshQuat, meshScale);

      const worldMat = new THREE.Matrix4().multiplyMatrices(pivotMat, meshMat);
      const invMat = worldMat.clone().invert();
      const bbox = geo.boundingBox!;
      const frontVertCount = Math.floor(geo.attributes.position.count * 0.46);

      assert.ok(bbox.max.y > 0.25, `${species} petal bbox height unexpectedly small`);

      placed.push({
        ringIdx,
        petalIdx: i,
        angle,
        geo,
        matrix: worldMat,
        invMatrix: invMat,
        frontVertCount,
      });
    }
  });

  return placed;
}

test('all six species petal banks have valid volumetric geometry, thickness, and species-specific silhouettes', () => {
  const speciesList: FlowerSpecies[] = [
    'rose',
    'peony',
    'tulip',
    'lily',
    'ranunculus',
    'dahlia',
  ];

  const metrics: Record<string, { innerTopY: number; outerTopY: number; maxRadius0: number; maxRadius100: number }> = {};

  for (const sp of speciesList) {
    const disposables: Array<{ dispose: () => void }> = [];
    const bank = createSpeciesPetalBank(sp, disposables);
    assert.ok(bank.innerVariants.length >= 2 && bank.outerVariants.length >= 3, `${sp} must provide inner & outer variants`);

    for (const [idx, geo] of [...bank.innerVariants, ...bank.outerVariants].entries()) {
      assertValidGeometry(geo, `${sp}-variant-${idx}`);
      assert.ok(computeSignedVolume(geo) > 0.00015, `${sp} variant ${idx} must have positive closed volume`);

      // Verify actual front-to-back physical petal thickness at blade midpoint
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let v = 0; v < pos.count; v++) {
        const u = uv.getX(v);
        const vv = uv.getY(v);
        if (Math.abs(u - 0.5) < 0.08 && Math.abs(vv - 0.45) < 0.08) {
          minZ = Math.min(minZ, pos.getZ(v));
          maxZ = Math.max(maxZ, pos.getZ(v));
        }
      }
      assert.ok(maxZ - minZ >= 0.008, `${sp} variant ${idx} physical thickness too thin (${maxZ - minZ})`);
    }

    // Compare 0% vs 100% placed silhouettes
    const p0 = buildPlacedPetalsAtBloom(sp, 0, bank);
    const p100 = buildPlacedPetalsAtBloom(sp, 1, bank);
    const ringCount = getSpeciesRingSpecs(sp).length;
    const pt = new THREE.Vector3();

    const radialSpan = (samples: PlacedPetalSample[]) => {
      let maxR = 0;
      for (const s of samples) {
        const pos = s.geo.attributes.position;
        for (let vi = 0; vi < s.frontVertCount; vi += 4) {
          pt.fromBufferAttribute(pos, vi).applyMatrix4(s.matrix);
          maxR = Math.max(maxR, Math.hypot(pt.x, pt.z));
        }
      }
      return maxR;
    };

    const ringTopY = (samples: PlacedPetalSample[], targetRing: number) => {
      let maxY = -Infinity;
      for (const s of samples) {
        if (s.ringIdx !== targetRing) continue;
        const pos = s.geo.attributes.position;
        for (let vi = 0; vi < s.frontVertCount; vi += 3) {
          pt.fromBufferAttribute(pos, vi).applyMatrix4(s.matrix);
          maxY = Math.max(maxY, pt.y);
        }
      }
      return maxY;
    };

    metrics[sp] = {
      innerTopY: ringTopY(p100, 0),
      outerTopY: ringTopY(p100, ringCount - 1),
      maxRadius0: radialSpan(p0),
      maxRadius100: radialSpan(p100),
    };

    disposables.forEach((d) => d.dispose());
  }

  // Rose keeps inner spiral heart standing clearly taller than outer guard petals
  assert.ok(
    metrics.rose.innerTopY > metrics.rose.outerTopY + 0.14,
    `Rose central spiral (${metrics.rose.innerTopY.toFixed(3)}) must stand above outer guard petals (${metrics.rose.outerTopY.toFixed(3)})`
  );

  // Peony and Ranunculus open substantially from compact 0% bud to 100% bloom
  assert.ok(
    metrics.peony.maxRadius0 < metrics.peony.maxRadius100 * 0.72,
    `Peony 0% bud (${metrics.peony.maxRadius0.toFixed(3)}) should be compact vs 100% (${metrics.peony.maxRadius100.toFixed(3)})`
  );
  assert.ok(
    metrics.ranunculus.maxRadius0 < metrics.ranunculus.maxRadius100 * 0.68,
    `Ranunculus 0% bud (${metrics.ranunculus.maxRadius0.toFixed(3)}) should be compact vs 100% (${metrics.ranunculus.maxRadius100.toFixed(3)})`
  );

  // Lily spreads wider than upright Tulip chalice
  assert.ok(
    metrics.lily.maxRadius100 > metrics.tulip.maxRadius100 * 1.45,
    `Lily spread (${metrics.lily.maxRadius100.toFixed(3)}) must clearly exceed upright Tulip (${metrics.tulip.maxRadius100.toFixed(3)})`
  );
});

test('all six species maintain smooth bloom transitions, intra-ring separation, and inter-ring penetration clearance at 0%, 25%, 50%, 75%, 100%', () => {
  const speciesList: FlowerSpecies[] = [
    'rose',
    'peony',
    'tulip',
    'lily',
    'ranunculus',
    'dahlia',
  ];
  const bloomStages = [0, 0.25, 0.5, 0.75, 1.0];
  const ptWorld = new THREE.Vector3();
  const ptLocal = new THREE.Vector3();

  for (const sp of speciesList) {
    const disposables: Array<{ dispose: () => void }> = [];
    const bank = createSpeciesPetalBank(sp, disposables);
    const ringSpecs = getSpeciesRingSpecs(sp);

    // 1. Verify smooth bloom transitions without abrupt jumps or reversals
    for (let r = 0; r < ringSpecs.length; r++) {
      let prevTilt = computeRingTiltAtBloom(ringSpecs[r], 0);
      for (let sIdx = 1; sIdx < bloomStages.length; sIdx++) {
        const nextTilt = computeRingTiltAtBloom(ringSpecs[r], bloomStages[sIdx]);
        assert.ok(
          nextTilt >= prevTilt - 1e-6,
          `${sp} ring ${r} tilt reversed between bloom steps`
        );
        assert.ok(
          nextTilt - prevTilt <= 0.45,
          `${sp} ring ${r} tilt jumped abruptly (${(nextTilt - prevTilt).toFixed(3)} rad)`
        );
        prevTilt = nextTilt;
      }
    }

    // 2. Check actual placed 3D geometry at every sampled bloom stage
    for (const bloom of bloomStages) {
      const placed = buildPlacedPetalsAtBloom(sp, bloom, bank);

      // Intra-ring neighbor separation (adjacent petals preserve angular ordering)
      for (let r = 0; r < ringSpecs.length; r++) {
        const ringPetals = placed.filter((p) => p.ringIdx === r);
        const minAngularStep = ((Math.PI * 2) / ringSpecs[r].count) * 0.72;
        for (let i = 0; i < ringPetals.length; i++) {
          const a = ringPetals[i];
          const b = ringPetals[(i + 1) % ringPetals.length];
          let dAngle = Math.abs(b.angle - a.angle) % (Math.PI * 2);
          if (dAngle > Math.PI) dAngle = Math.PI * 2 - dAngle;
          assert.ok(
            dAngle >= minAngularStep,
            `${sp} ring ${r} neighbors ${i} and ${(i + 1) % ringPetals.length} crowded (${dAngle.toFixed(3)} < ${minAngularStep.toFixed(3)}) at bloom=${bloom}`
          );
        }
      }

      // Inter-ring penetration check: inner petal upper core must stay inward of aligned outer petal outer face
      let worstPenetration = -Infinity;
      for (const inner of placed) {
        if (inner.ringIdx >= ringSpecs.length - 1) continue;
        const innerPos = inner.geo.attributes.position;
        const innerUv = inner.geo.attributes.uv;
        const outerCandidates = placed.filter((p) => p.ringIdx === inner.ringIdx + 1);

        for (const outer of outerCandidates) {
          let dAngle = Math.abs(inner.angle - outer.angle) % (Math.PI * 2);
          if (dAngle > Math.PI) dAngle = Math.PI * 2 - dAngle;
          if (dAngle > 0.42) continue;

          const outerPos = outer.geo.attributes.position;
          const outerBbox = outer.geo.boundingBox!;
          const outerH = outerBbox.max.y - outerBbox.min.y;
          const outerHalfW = (outerBbox.max.x - outerBbox.min.x) * 0.5;

          for (let vi = 0; vi < inner.frontVertCount; vi += 7) {
            const vCoord = innerUv.getY(vi);
            if (vCoord < 0.35 || vCoord > 0.92) continue;

            ptWorld.fromBufferAttribute(innerPos, vi).applyMatrix4(inner.matrix);
            ptLocal.copy(ptWorld).applyMatrix4(outer.invMatrix);

            // Check strictly inside outer petal's interior blade footprint (excluding natural rim overlap)
            if (
              ptLocal.y < outerH * 0.22 ||
              ptLocal.y > outerH * 0.82 ||
              Math.abs(ptLocal.x) > outerHalfW * 0.42
            ) {
              continue;
            }

            // Find actual outer petal front surface Z near (ptLocal.x, ptLocal.y)
            let nearestZ = 0;
            let bestDistSq = Infinity;
            for (let oi = 0; oi < outer.frontVertCount; oi += 5) {
              const dx = outerPos.getX(oi) - ptLocal.x;
              const dy = outerPos.getY(oi) - ptLocal.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < bestDistSq) {
                bestDistSq = d2;
                nearestZ = outerPos.getZ(oi);
              }
            }

            if (bestDistSq < 0.008) {
              const penetration = ptLocal.z - nearestZ;
              worstPenetration = Math.max(worstPenetration, penetration);
              assert.ok(
                penetration <= 0.025,
                `${sp} bloom=${bloom}: ring ${inner.ringIdx} petal ${inner.petalIdx} penetrates ring ${outer.ringIdx} petal ${outer.petalIdx} by ${penetration.toFixed(4)}`
              );
            }
          }
        }
      }
      assert.ok(
        worstPenetration < 0.026,
        `${sp} bloom=${bloom} worst penetration exceeded budget: ${worstPenetration}`
      );

      // Verify Peony open outer bowl rings (3 & 4) shingle cleanly without neighbor crossing
      if (sp === 'peony' && (bloom === 0.75 || bloom === 1.0)) {
        for (const rIdx of [3, 4]) {
          const ringPetals = placed.filter((p) => p.ringIdx === rIdx);
          let worstIntraCross = 0;
          for (let i = 0; i < ringPetals.length; i++) {
            const a = ringPetals[i];
            const b = ringPetals[(i + 1) % ringPetals.length];
            const posA = a.geo.attributes.position;
            const posB = b.geo.attributes.position;
            for (let vi = 0; vi < a.frontVertCount; vi += 4) {
              ptWorld.fromBufferAttribute(posA, vi).applyMatrix4(a.matrix);
              ptLocal.copy(ptWorld).applyMatrix4(b.invMatrix);
              if (ptLocal.y < 0.08 || Math.abs(ptLocal.x) > 0.36) continue;
              let bestD = Infinity;
              let bestZ = 0;
              for (let vj = 0; vj < b.frontVertCount; vj += 4) {
                const dx = posB.getX(vj) - ptLocal.x;
                const dy = posB.getY(vj) - ptLocal.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < bestD) {
                  bestD = d2;
                  bestZ = posB.getZ(vj);
                }
              }
              if (bestD < 0.0025) {
                worstIntraCross = Math.max(worstIntraCross, bestZ - ptLocal.z);
              }
            }
          }
          assert.ok(
            worstIntraCross <= 0.025,
            `peony bloom=${bloom} ring ${rIdx} neighbor intra-ring crossing (${worstIntraCross.toFixed(4)} > 0.025)`
          );
        }
      }
    }

    disposables.forEach((d) => d.dispose());
  }
});

test('all six species petal banks expose valid aPetalSide front/back/rim attributes', () => {
  const speciesList: FlowerSpecies[] = [
    'rose',
    'peony',
    'tulip',
    'lily',
    'ranunculus',
    'dahlia',
  ];

  for (const sp of speciesList) {
    const disposables: Array<{ dispose: () => void }> = [];
    const bank = createSpeciesPetalBank(sp, disposables);
    for (const [idx, geo] of [...bank.innerVariants, ...bank.outerVariants].entries()) {
      const side = geo.attributes.aPetalSide;
      assert.ok(side, `${sp} variant ${idx} missing aPetalSide attribute`);
      assert.equal(side.count, geo.attributes.position.count, `${sp} variant ${idx} aPetalSide count mismatch`);

      let hasOuter = false;
      let hasInner = false;
      let hasRim = false;
      for (let i = 0; i < side.count; i++) {
        const val = side.getX(i);
        assert.ok(val === 0 || val === 0.5 || val === 1, `${sp} variant ${idx} unexpected aPetalSide=${val}`);
        if (val === 1) hasOuter = true;
        else if (val === 0) hasInner = true;
        else hasRim = true;
      }
      assert.ok(hasOuter && hasInner && hasRim, `${sp} variant ${idx} must tag outer, inner, and rim vertices`);
    }
    disposables.forEach((d) => d.dispose());
  }
});

test('species material profiles differentiate waxy vs velvety botanical surfaces and inner/outer ring exposure', () => {
  const rose = getSpeciesMaterialProfile('rose');
  const peony = getSpeciesMaterialProfile('peony');
  const tulip = getSpeciesMaterialProfile('tulip');
  const lily = getSpeciesMaterialProfile('lily');
  const ranunculus = getSpeciesMaterialProfile('ranunculus');
  const dahlia = getSpeciesMaterialProfile('dahlia');

  assert.ok(rose.sheen > tulip.sheen && peony.sheen > lily.sheen, 'Velvety species must carry higher sheen than waxy species');
  assert.ok(lily.specularIntensity > rose.specularIntensity && tulip.specularIntensity > peony.specularIntensity, 'Waxy species must carry crisper specular reflectivity');
  assert.ok(lily.roughBias < rose.roughBias && tulip.roughBias < dahlia.roughBias, 'Waxy species must shift lower in roughness than velvety petals');
  for (const [name, p] of Object.entries({ rose, peony, tulip, lily, ranunculus, dahlia })) {
    assert.ok(p.innerExposure < p.outerExposure, `${name} must attenuate inner ring subsurface exposure relative to outer petals`);
    assert.ok(p.sssStrength > 0.1 && p.sssStrength < 0.6, `${name} sssStrength out of physical range`);
  }
});
