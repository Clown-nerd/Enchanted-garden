import * as THREE from 'three';
import type { FlowerSpecies } from '../config';

export interface SculptedPetalOptions {
  width: number;
  height: number;
  cupDepth: number;
  curlTip: number;
  /** 0 = very round (ranunculus/peony), 1 = slender pointed-yet-rounded (lily/dahlia) */
  pointedTip?: number;
  /** Position along length (0..1) where petal reaches maximum width */
  bellyPos?: number;
  /** Normalized width at base attachment (0.12..0.45) */
  baseWidthRatio?: number;
  /** Optional transverse curl near outer lateral margins */
  marginRecurve?: number;
  /** Optional gentle S-belly along longitudinal axis */
  bellyCurve?: number;
  /** Multi-frequency organic edge undulation */
  ruffle?: number;
  /** Natural left/right asymmetry factor */
  asymmetry?: number;
  /** Subtle central cleft/dimple at upper tip (rose/peony) */
  tipNotch?: number;
  /** Subtle raised midrib channel along petal center (lily/tulip/dahlia) */
  midribRidge?: number;
  /** Physical petal thickness at base -> mid -> rim */
  thickness?: number;
  /** Tessellation across width (recommended 24-32 for featured, lower for mini) */
  segU?: number;
  /** Tessellation along length (recommended 36-48 for featured, lower for mini) */
  segV?: number;
  /** Seed for deterministic organic asymmetry */
  seed?: number;
  /** Subtle longitudinal blade twist in radians for natural petal individuality */
  twist?: number;
  /** Subtle lateral shift in transverse cup center (-0.35..0.35) */
  cupSkew?: number;
  /** Localized upper-margin organic scalloping amplitude */
  edgeWaveAmp?: number;
  /** Adaxial (inner-facing -Z surface) tonal multiplier relative to outer surface */
  backTint?: number;
  /** Vertex tint at base vs tip (used for subtle botanical AO/gradient) */
  baseTint?: number;
  tipTint?: number;
}

export interface LeafGeometryOptions {
  length: number;
  width: number;
  archDepth?: number;
  foldDepth?: number;
  thickness?: number;
  asymmetry?: number;
  serration?: number;
  segU?: number;
  segV?: number;
  seed?: number;
}

/**
 * Deterministic lightweight hash for organic variation without Math.random() instability.
 */
function seededWave(t: number, seed: number): number {
  return Math.sin(t * 12.9898 + seed * 78.233) * 0.5 + Math.cos(t * 4.71 + seed * 19.13) * 0.5;
}

/**
 * Computes the organic 2D outline and 3D curvature offsets for a sculpted botanical
 * petal at grid coordinates u in [-1, 1], v in [0, 1].
 *
 * Uses a smooth lower-claw -> analytic upper-dome quad-disk mapping so the rounded
 * petal tip has zero flat corners, zero collapsed tip vertices, and smooth normals.
 */
function evaluatePetalPoint(
  u: number,
  v: number,
  opts: Required<SculptedPetalOptions>,
  out: THREE.Vector3
): void {
  const {
    width,
    height,
    cupDepth,
    curlTip,
    pointedTip,
    bellyPos,
    baseWidthRatio,
    marginRecurve,
    bellyCurve,
    ruffle,
    asymmetry,
    tipNotch,
    midribRidge,
    twist,
    cupSkew,
    edgeWaveAmp,
    seed,
  } = opts;

  const clampedBelly = THREE.MathUtils.clamp(bellyPos, 0.25, 0.72);

  // 1. Singularity-free 2D petal silhouette:
  //    Lower region [0..bellyPos]: smooth claw-to-belly rise
  //    Upper region [bellyPos..1]: analytic squircle-to-circle dome (x^2 + yRel^2 = 1)
  //    with optional smooth lanceolate taper for pointed species (lily / dahlia).
  let xNorm: number;
  let yNorm: number;
  let yRel = 0;

  if (v <= clampedBelly) {
    const t = v / clampedBelly;
    const smoothRise = t * t * (3 - 2 * t);
    const widthScale = THREE.MathUtils.lerp(
      baseWidthRatio,
      1.0,
      Math.pow(smoothRise, 0.8)
    );
    xNorm = u * widthScale;
    yNorm = v;
  } else {
    const s = (v - clampedBelly) / (1 - clampedBelly);
    const xCircle = u * Math.sqrt(Math.max(0.0001, 1 - 0.5 * s * s));
    yRel = s * Math.sqrt(Math.max(0.0001, 1 - 0.5 * u * u));
    // Lanceolate tip narrowing controlled by pointedTip without collapsing grid quads
    const lanceTaper =
      1 - pointedTip * 0.56 * Math.pow(Math.max(0, yRel), 1.35);
    xNorm = xCircle * lanceTaper;
    yNorm = clampedBelly + (1 - clampedBelly) * yRel;
  }

  // Organic lateral margin undulation + subtle left/right botanical asymmetry
  const edgeMask = Math.sin(yNorm * Math.PI) * Math.pow(yNorm, 0.55);
  const asymShift =
    asymmetry * edgeMask * (0.45 + 0.55 * Math.sin(yNorm * Math.PI * 1.3 + seed));
  const marginWobble =
    1 +
    asymmetry *
      0.24 *
      Math.sin(yNorm * Math.PI * 2.4 + seed * 1.7 + xNorm * 1.2) *
      Math.sin(yNorm * Math.PI) +
    edgeWaveAmp *
      Math.sin(Math.atan2(xNorm, Math.max(0.08, yRel + 0.2)) * 5.0 + seed * 2.3) *
      Math.pow(yNorm, 1.4) *
      Math.abs(u);

  const rawX = xNorm * width * 0.5 * marginWobble + asymShift * width * 0.22;

  // Subtle natural heart-cleft at rose/peony petal apex
  const tipCleft =
    tipNotch > 0 && yNorm > 0.74
      ? -tipNotch *
        Math.pow((yNorm - 0.74) / 0.26, 1.8) *
        Math.exp(-xNorm * xNorm * 4.5) *
        height
      : 0;

  // 2. Longitudinal curvature:
  //    Local +Z points OUTWARD away from flower center; local -Z points INWARD toward heart.
  //    Positive curlTip reflexes the tip gracefully outward (+Z); negative curlTip cups inward (-Z).
  const belly = Math.sin(yNorm * Math.PI) * bellyCurve;
  const curlT = Math.pow(yNorm, 2.05);
  const curlZ = curlT * curlTip;
  const foreshortenY = Math.abs(curlTip) * curlT * 0.19;

  const y = Math.max(0, yNorm * height - foreshortenY + tipCleft);

  // 3. Transverse cupping + optional outward recurved margins + midrib + continuous edge ruffle
  const absX = Math.abs(xNorm);
  const shiftedCupX = xNorm - cupSkew * 0.28 * yNorm;
  const cupProfile = Math.max(0, 1 - shiftedCupX * shiftedCupX * 0.92);
  const cupLenEnv = Math.sin(Math.pow(yNorm, 0.76) * Math.PI * 0.94);
  const cupZ = cupProfile * cupLenEnv * cupDepth;

  // Outward lateral margin scroll/recurve (rose / lily guard petals: +Z)
  const marginRoll =
    marginRecurve !== 0
      ? Math.pow(Math.max(0, absX - 0.44) / 0.56, 1.85) *
        Math.sin(yNorm * Math.PI) *
        marginRecurve
      : 0;

  // Smooth structural midrib (fades cleanly to zero at the tip apex)
  const midrib =
    midribRidge !== 0
      ? Math.exp(-xNorm * xNorm * 10) * Math.sin(yNorm * Math.PI) * midribRidge
      : 0;

  // Continuous edge ruffle parameterized by angular position around the upper dome
  const theta = Math.atan2(xNorm, Math.max(0.06, yRel + 0.15));
  const radialOut = Math.min(1, Math.hypot(xNorm, Math.max(0, yRel)));
  const ruffleEnv =
    Math.sin(yNorm * Math.PI) * Math.pow(yNorm, 0.7) * Math.pow(radialOut, 1.25);
  const ruffleZ =
    ruffle > 0
      ? (Math.sin(theta * 4.2 + seed) * 0.65 +
          Math.cos(theta * 7.1 - seed * 1.3 + yNorm * 1.5) * 0.35) *
        ruffleEnv *
        ruffle
      : 0;

  const rawZ = belly + cupZ + curlZ + marginRoll + midrib + ruffleZ;

  // Subtle organic longitudinal blade twist so adjacent petals feel alive
  if (twist !== 0) {
    const twistAngle = twist * Math.pow(yNorm, 1.35);
    const cosT = Math.cos(twistAngle);
    const sinT = Math.sin(twistAngle);
    out.set(
      rawX * cosT - rawZ * sinT,
      y,
      rawX * sinT + rawZ * cosT
    );
  } else {
    out.set(rawX, y, rawZ);
  }
}

/**
 * Builds a closed, watertight, volumetric 3D botanical petal BufferGeometry
 * with separate front surface, back surface, and a rounded perimeter bevel rim.
 * Computes smooth vertex normals and organic base-to-tip vertex tinting.
 */
export function createSculptedPetalGeometry(
  options: SculptedPetalOptions
): THREE.BufferGeometry {
  const opts: Required<SculptedPetalOptions> = {
    width: options.width,
    height: options.height,
    cupDepth: options.cupDepth,
    curlTip: options.curlTip,
    pointedTip: options.pointedTip ?? 0.3,
    bellyPos: options.bellyPos ?? 0.54,
    baseWidthRatio: options.baseWidthRatio ?? 0.24,
    marginRecurve: options.marginRecurve ?? 0,
    bellyCurve: options.bellyCurve ?? 0.04,
    ruffle: options.ruffle ?? 0,
    asymmetry: options.asymmetry ?? 0.045,
    tipNotch: options.tipNotch ?? 0,
    midribRidge: options.midribRidge ?? 0,
    thickness: options.thickness ?? 0.018,
    segU: options.segU ?? 26,
    segV: options.segV ?? 38,
    twist: options.twist ?? 0,
    cupSkew: options.cupSkew ?? 0,
    edgeWaveAmp: options.edgeWaveAmp ?? 0,
    backTint: options.backTint ?? 1.03,
    seed: options.seed ?? 1.0,
    baseTint: options.baseTint ?? 0.84,
    tipTint: options.tipTint ?? 1.0,
  };

  const { segU, segV, thickness, baseTint, tipTint, backTint } = opts;
  const cols = segU + 1;
  const rows = segV + 1;
  const surfaceVertCount = cols * rows;

  const midPositions = new Float32Array(surfaceVertCount * 3);
  const tmp = new THREE.Vector3();
  const uSamples = new Float32Array(cols);
  const vSamples = new Float32Array(rows);
  for (let iu = 0; iu < cols; iu++) {
    const s = iu / segU;
    uSamples[iu] = THREE.MathUtils.lerp(s * 2 - 1, -Math.cos(s * Math.PI), 0.28);
  }
  for (let iv = 0; iv < rows; iv++) {
    const t = iv / segV;
    vSamples[iv] = THREE.MathUtils.lerp(t, 0.5 * (1 - Math.cos(t * Math.PI)), 0.4);
  }

  for (let iv = 0; iv < rows; iv++) {
    const v = vSamples[iv];
    for (let iu = 0; iu < cols; iu++) {
      const u = uSamples[iu];
      evaluatePetalPoint(u, v, opts, tmp);
      const idx = (iv * cols + iu) * 3;
      midPositions[idx] = tmp.x;
      midPositions[idx + 1] = tmp.y;
      midPositions[idx + 2] = tmp.z;
    }
  }

  // Compute smooth midsurface normals via central finite differences
  const midNormals = new Float32Array(surfaceVertCount * 3);
  const pL = new THREE.Vector3();
  const pR = new THREE.Vector3();
  const pD = new THREE.Vector3();
  const pU = new THREE.Vector3();
  const dU = new THREE.Vector3();
  const dV = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  for (let iv = 0; iv < rows; iv++) {
    const ivD = Math.max(0, iv - 1);
    const ivU = Math.min(segV, iv + 1);
    for (let iu = 0; iu < cols; iu++) {
      const iuL = Math.max(0, iu - 1);
      const iuR = Math.min(segU, iu + 1);

      const iL = (iv * cols + iuL) * 3;
      const iR = (iv * cols + iuR) * 3;
      const iD = (ivD * cols + iu) * 3;
      const iU = (ivU * cols + iu) * 3;

      pL.set(midPositions[iL], midPositions[iL + 1], midPositions[iL + 2]);
      pR.set(midPositions[iR], midPositions[iR + 1], midPositions[iR + 2]);
      pD.set(midPositions[iD], midPositions[iD + 1], midPositions[iD + 2]);
      pU.set(midPositions[iU], midPositions[iU + 1], midPositions[iU + 2]);

      dU.subVectors(pR, pL);
      dV.subVectors(pU, pD);
      nVec.crossVectors(dU, dV);
      if (nVec.lengthSq() < 1e-10) {
        nVec.set(0, 0, 1);
      } else {
        nVec.normalize();
      }
      const idx = (iv * cols + iu) * 3;
      midNormals[idx] = nVec.x;
      midNormals[idx + 1] = nVec.y;
      midNormals[idx + 2] = nVec.z;
    }
  }

  // Build ordered perimeter index list (CCW in (u, v) plane)
  const perimeterIndices: Array<{ iu: number; iv: number }> = [];
  for (let iu = 0; iu < segU; iu++) {
    perimeterIndices.push({ iu, iv: 0 });
  }
  for (let iv = 0; iv < segV; iv++) {
    perimeterIndices.push({ iu: segU, iv });
  }
  for (let iu = segU; iu > 0; iu--) {
    perimeterIndices.push({ iu, iv: segV });
  }
  for (let iv = segV; iv > 0; iv--) {
    perimeterIndices.push({ iu: 0, iv });
  }

  const perimCount = perimeterIndices.length;
  const totalVerts = surfaceVertCount * 2 + perimCount;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  // Fill front surface [0 .. surfaceVertCount - 1]
  // and back surface [surfaceVertCount .. 2 * surfaceVertCount - 1]
  for (let iv = 0; iv < rows; iv++) {
    const v = vSamples[iv];
    for (let iu = 0; iu < cols; iu++) {
      const u = uSamples[iu];
      const gridIdx = iv * cols + iu;
      const pIdx = gridIdx * 3;

      const mx = midPositions[pIdx];
      const my = midPositions[pIdx + 1];
      const mz = midPositions[pIdx + 2];
      const nx = midNormals[pIdx];
      const ny = midNormals[pIdx + 1];
      const nz = midNormals[pIdx + 2];

      // Organic thickness taper: thicker fleshy claw base, tapering softly to margins & tip
      const centerWeight = 0.38 + 0.62 * (1 - u * u * 0.85);
      const lengthWeight = 1.0 - Math.pow(v, 1.25) * 0.72;
      const halfT = Math.max(0.0014, thickness * 0.5 * centerWeight * lengthWeight);

      const fOff = gridIdx * 3;
      positions[fOff] = mx + nx * halfT;
      positions[fOff + 1] = my + ny * halfT;
      positions[fOff + 2] = mz + nz * halfT;

      const bGridIdx = surfaceVertCount + gridIdx;
      const bOff = bGridIdx * 3;
      positions[bOff] = mx - nx * halfT;
      positions[bOff + 1] = my - ny * halfT;
      positions[bOff + 2] = mz - nz * halfT;

      // Map UVs from actual normalized 2D petal silhouette so texture veins follow the dome cleanly
      const uvU = THREE.MathUtils.clamp(0.5 + mx / Math.max(0.02, opts.width), 0, 1);
      const uvV = THREE.MathUtils.clamp(my / Math.max(0.02, opts.height), 0, 1);
      uvs[gridIdx * 2] = uvU;
      uvs[gridIdx * 2 + 1] = uvV;
      uvs[bGridIdx * 2] = uvU;
      uvs[bGridIdx * 2 + 1] = uvV;

      const shadeT = Math.pow(uvV, 0.68);
      const frontTint = THREE.MathUtils.lerp(baseTint, tipTint, shadeT);
      // Inner adaxial (-Z) face is subtly warmer/luminous toward tip and deeper in the throat
      const innerBase = baseTint * 0.94;
      const innerTip = Math.min(1.06, tipTint * backTint);
      const backShade = THREE.MathUtils.lerp(innerBase, innerTip, shadeT);
      colors[fOff] = frontTint;
      colors[fOff + 1] = frontTint * 0.99;
      colors[fOff + 2] = frontTint * 0.985;
      colors[bOff] = backShade;
      colors[bOff + 1] = backShade;
      colors[bOff + 2] = backShade;
    }
  }

  // Fill rounded bevel mid-rim vertices [2 * surfaceVertCount .. totalVerts - 1]
  // Push strictly along the local surface outward tangent (perpendicular to midNormal)
  // so the rounded edge bevel never folds inside or z-fights with front/back faces.
  const outVec = new THREE.Vector3();
  const inPt = new THREE.Vector3();
  const midPt = new THREE.Vector3();
  const nLocal = new THREE.Vector3();

  for (let p = 0; p < perimCount; p++) {
    const { iu, iv } = perimeterIndices[p];
    const u = uSamples[iu];
    const v = vSamples[iv];
    const gridIdx = iv * cols + iu;
    const pIdx = gridIdx * 3;

    const mx = midPositions[pIdx];
    const my = midPositions[pIdx + 1];
    const mz = midPositions[pIdx + 2];
    midPt.set(mx, my, mz);
    nLocal.set(midNormals[pIdx], midNormals[pIdx + 1], midNormals[pIdx + 2]);

    // Compute true 3D outward surface tangent from interior neighbor(s)
    outVec.set(0, 0, 0);
    if (iu === 0) {
      const nIdx = (iv * cols + 1) * 3;
      inPt.set(midPositions[nIdx], midPositions[nIdx + 1], midPositions[nIdx + 2]);
      outVec.add(midPt.clone().sub(inPt).normalize());
    } else if (iu === segU) {
      const nIdx = (iv * cols + (segU - 1)) * 3;
      inPt.set(midPositions[nIdx], midPositions[nIdx + 1], midPositions[nIdx + 2]);
      outVec.add(midPt.clone().sub(inPt).normalize());
    }
    if (iv === 0) {
      const nIdx = (1 * cols + iu) * 3;
      inPt.set(midPositions[nIdx], midPositions[nIdx + 1], midPositions[nIdx + 2]);
      outVec.add(midPt.clone().sub(inPt).normalize());
    } else if (iv === segV) {
      const nIdx = ((segV - 1) * cols + iu) * 3;
      inPt.set(midPositions[nIdx], midPositions[nIdx + 1], midPositions[nIdx + 2]);
      outVec.add(midPt.clone().sub(inPt).normalize());
    }

    // Project onto surface tangent plane (strictly orthogonal to midNormal)
    outVec.addScaledVector(nLocal, -outVec.dot(nLocal));

    const centerWeight = 0.38 + 0.62 * (1 - u * u * 0.85);
    const lengthWeight = 1.0 - Math.pow(v, 1.25) * 0.72;
    const halfT = Math.max(0.0014, thickness * 0.5 * centerWeight * lengthWeight);

    if (outVec.lengthSq() > 1e-8) {
      outVec.normalize().multiplyScalar(halfT * 0.75);
    }

    const rIdx = surfaceVertCount * 2 + p;
    const rOff = rIdx * 3;
    positions[rOff] = mx + outVec.x;
    positions[rOff + 1] = my + outVec.y;
    positions[rOff + 2] = mz + outVec.z;

    const uvU = THREE.MathUtils.clamp(0.5 + mx / Math.max(0.02, opts.width), 0, 1);
    const uvV = THREE.MathUtils.clamp(my / Math.max(0.02, opts.height), 0, 1);
    uvs[rIdx * 2] = uvU;
    uvs[rIdx * 2 + 1] = uvV;

    const rimTint = THREE.MathUtils.lerp(baseTint, tipTint, Math.pow(uvV, 0.68));
    colors[rOff] = rimTint;
    colors[rOff + 1] = rimTint;
    colors[rOff + 2] = rimTint;
  }

  // Triangle indices: front + back + 2-band rounded perimeter rim
  const frontTriCount = segU * segV * 2;
  const rimTriCount = perimCount * 4;
  const totalTriCount = frontTriCount * 2 + rimTriCount;
  const indices =
    totalVerts > 65535
      ? new Uint32Array(totalTriCount * 3)
      : new Uint16Array(totalTriCount * 3);

  let ptr = 0;

  // Front faces (+normal)
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  // Back faces (-normal, reversed winding)
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = surfaceVertCount + iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  // Rounded rim faces connecting front -> mid-rim -> back
  for (let p = 0; p < perimCount; p++) {
    const pNext = (p + 1) % perimCount;
    const { iu: iu0, iv: iv0 } = perimeterIndices[p];
    const { iu: iu1, iv: iv1 } = perimeterIndices[pNext];

    const f0 = iv0 * cols + iu0;
    const f1 = iv1 * cols + iu1;
    const m0 = surfaceVertCount * 2 + p;
    const m1 = surfaceVertCount * 2 + pNext;
    const b0 = surfaceVertCount + f0;
    const b1 = surfaceVertCount + f1;

    // Front -> Mid
    indices[ptr++] = f0;
    indices[ptr++] = m0;
    indices[ptr++] = m1;
    indices[ptr++] = f0;
    indices[ptr++] = m1;
    indices[ptr++] = f1;

    // Mid -> Back
    indices[ptr++] = m0;
    indices[ptr++] = b0;
    indices[ptr++] = b1;
    indices[ptr++] = m0;
    indices[ptr++] = b1;
    indices[ptr++] = m1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a realistic volumetric 3D leaf with a raised midrib, V-folded blade,
 * natural asymmetry, subtle margin serration, and physical blade thickness.
 */
export function createSculptedLeafGeometry(
  options: LeafGeometryOptions
): THREE.BufferGeometry {
  const {
    length,
    width,
    archDepth = 0.14,
    foldDepth = 0.045,
    thickness = 0.014,
    asymmetry = 0.06,
    serration = 0.035,
    segU = 12,
    segV = 20,
    seed = 2.0,
  } = options;

  const cols = segU + 1;
  const rows = segV + 1;
  const surfCount = cols * rows;
  const midPositions = new Float32Array(surfCount * 3);
  const midNormals = new Float32Array(surfCount * 3);

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / segV;
    // Narrow petiole base (v < 0.08) -> broad blade -> smooth tapered tip
    let env: number;
    if (v < 0.1) {
      env = THREE.MathUtils.lerp(0.08, 0.36, v / 0.1);
    } else {
      const bt = (v - 0.1) / 0.9;
      env = 0.36 + 0.64 * Math.sin(Math.pow(bt, 0.72) * Math.PI * 0.98);
      if (bt > 0.35) {
        env *= Math.pow(Math.max(0.02, 1 - Math.pow((bt - 0.35) / 0.65, 1.8)), 0.55);
      }
    }

    const serrMod =
      serration > 0 && v > 0.15 && v < 0.94
        ? 1 + Math.sin(v * Math.PI * 14) * serration * Math.sin(v * Math.PI)
        : 1;
    const asymOffset =
      asymmetry * Math.sin(v * Math.PI * 1.4 + seed) * width * 0.35;

    for (let iu = 0; iu < cols; iu++) {
      const u = (iu / segU) * 2 - 1;
      const absU = Math.abs(u);
      const x = u * width * 0.5 * env * serrMod + asymOffset;

      // Graceful longitudinal arch + subtle tip droop
      const archZ =
        Math.sin(v * Math.PI * 0.85) * archDepth - Math.pow(v, 2.3) * archDepth * 1.05;
      // V-shaped leaf fold + raised central midrib vein
      const vFold = absU * foldDepth * Math.sin(v * Math.PI);
      const midribBump = Math.exp(-u * u * 26) * (-0.012 * (1 - v * 0.6));
      // Subtle lateral vein ripples
      const veinRipple =
        Math.sin((v - absU * 0.35) * Math.PI * 12) * 0.0045 * absU * Math.sin(v * Math.PI);

      const y = v * length - Math.pow(v, 2.2) * archDepth * 0.25;
      const z = archZ + vFold + midribBump + veinRipple;

      const idx = (iv * cols + iu) * 3;
      midPositions[idx] = x;
      midPositions[idx + 1] = Math.max(0, y);
      midPositions[idx + 2] = z;
    }
  }

  const pL = new THREE.Vector3();
  const pR = new THREE.Vector3();
  const pD = new THREE.Vector3();
  const pU = new THREE.Vector3();
  const dU = new THREE.Vector3();
  const dV = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  for (let iv = 0; iv < rows; iv++) {
    const ivD = Math.max(0, iv - 1);
    const ivU = Math.min(segV, iv + 1);
    for (let iu = 0; iu < cols; iu++) {
      const iuL = Math.max(0, iu - 1);
      const iuR = Math.min(segU, iu + 1);
      const iL = (iv * cols + iuL) * 3;
      const iR = (iv * cols + iuR) * 3;
      const iD = (ivD * cols + iu) * 3;
      const iU = (ivU * cols + iu) * 3;
      pL.set(midPositions[iL], midPositions[iL + 1], midPositions[iL + 2]);
      pR.set(midPositions[iR], midPositions[iR + 1], midPositions[iR + 2]);
      pD.set(midPositions[iD], midPositions[iD + 1], midPositions[iD + 2]);
      pU.set(midPositions[iU], midPositions[iU + 1], midPositions[iU + 2]);
      dU.subVectors(pR, pL);
      dV.subVectors(pU, pD);
      nVec.crossVectors(dU, dV);
      if (nVec.lengthSq() < 1e-10) nVec.set(0, 0, 1);
      else nVec.normalize();
      const idx = (iv * cols + iu) * 3;
      midNormals[idx] = nVec.x;
      midNormals[idx + 1] = nVec.y;
      midNormals[idx + 2] = nVec.z;
    }
  }

  const perim: Array<{ iu: number; iv: number }> = [];
  for (let iu = 0; iu < segU; iu++) perim.push({ iu, iv: 0 });
  for (let iv = 0; iv < segV; iv++) perim.push({ iu: segU, iv });
  for (let iu = segU; iu > 0; iu--) perim.push({ iu, iv: segV });
  for (let iv = segV; iv > 0; iv--) perim.push({ iu: 0, iv });

  const perimCount = perim.length;
  const totalVerts = surfCount * 2 + perimCount;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu < cols; iu++) {
      const u = (iu / segU) * 2 - 1;
      const gridIdx = iv * cols + iu;
      const pIdx = gridIdx * 3;

      // Midrib is thicker than leaf edge
      const midribThick = Math.exp(-u * u * 10) * 0.7 + 0.3;
      const halfT = Math.max(0.0014, thickness * 0.5 * midribThick * (1 - v * 0.55));

      const fOff = gridIdx * 3;
      positions[fOff] = midPositions[pIdx] + midNormals[pIdx] * halfT;
      positions[fOff + 1] = midPositions[pIdx + 1] + midNormals[pIdx + 1] * halfT;
      positions[fOff + 2] = midPositions[pIdx + 2] + midNormals[pIdx + 2] * halfT;

      const bGridIdx = surfCount + gridIdx;
      const bOff = bGridIdx * 3;
      positions[bOff] = midPositions[pIdx] - midNormals[pIdx] * halfT;
      positions[bOff + 1] = midPositions[pIdx + 1] - midNormals[pIdx + 1] * halfT;
      positions[bOff + 2] = midPositions[pIdx + 2] - midNormals[pIdx + 2] * halfT;

      uvs[gridIdx * 2] = 0.5 + u * 0.5;
      uvs[gridIdx * 2 + 1] = v;
      uvs[bGridIdx * 2] = 0.5 + u * 0.5;
      uvs[bGridIdx * 2 + 1] = v;

      // Subtle paler midrib & slightly lighter leaf tip
      const tint = 0.85 + 0.15 * v + Math.exp(-u * u * 18) * 0.08;
      colors[fOff] = Math.min(1, tint);
      colors[fOff + 1] = Math.min(1, tint * 1.03);
      colors[fOff + 2] = Math.min(1, tint * 0.96);
      colors[bOff] = Math.min(1, tint * 0.88);
      colors[bOff + 1] = Math.min(1, tint * 0.92);
      colors[bOff + 2] = Math.min(1, tint * 0.88);
    }
  }

  for (let p = 0; p < perimCount; p++) {
    const { iu, iv } = perim[p];
    const u = (iu / segU) * 2 - 1;
    const v = iv / segV;
    const pIdx = (iv * cols + iu) * 3;
    const rIdx = surfCount * 2 + p;
    const rOff = rIdx * 3;
    positions[rOff] = midPositions[pIdx];
    positions[rOff + 1] = midPositions[pIdx + 1];
    positions[rOff + 2] = midPositions[pIdx + 2];
    uvs[rIdx * 2] = 0.5 + u * 0.5;
    uvs[rIdx * 2 + 1] = v;
    colors[rOff] = 0.9;
    colors[rOff + 1] = 0.94;
    colors[rOff + 2] = 0.88;
  }

  const frontTris = segU * segV * 2;
  const totalTris = frontTris * 2 + perimCount * 4;
  const indices = new Uint16Array(totalTris * 3);
  let ptr = 0;

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = surfCount + iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }
  for (let p = 0; p < perimCount; p++) {
    const pNext = (p + 1) % perimCount;
    const { iu: iu0, iv: iv0 } = perim[p];
    const { iu: iu1, iv: iv1 } = perim[pNext];
    const f0 = iv0 * cols + iu0;
    const f1 = iv1 * cols + iu1;
    const m0 = surfCount * 2 + p;
    const m1 = surfCount * 2 + pNext;
    const b0 = surfCount + f0;
    const b1 = surfCount + f1;

    indices[ptr++] = f0;
    indices[ptr++] = m0;
    indices[ptr++] = m1;
    indices[ptr++] = f0;
    indices[ptr++] = m1;
    indices[ptr++] = f1;

    indices[ptr++] = m0;
    indices[ptr++] = b0;
    indices[ptr++] = b1;
    indices[ptr++] = m0;
    indices[ptr++] = b1;
    indices[ptr++] = m1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a tapered, gently curved tubular stem geometry along a 3D curve.
 */
export function createTaperedStemGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radiusBottom: number,
  radiusTop: number,
  radialSegments = 10
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const cols = radialSegments + 1;
  const rows = tubularSegments + 1;
  const vertCount = rows * cols;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const p = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i < rows; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(radiusBottom, radiusTop, t);

    for (let j = 0; j < cols; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = p.x + r * normal.x;
      vertex.y = p.y + r * normal.y;
      vertex.z = p.z + r * normal.z;

      const idx = i * cols + j;
      positions[idx * 3] = vertex.x;
      positions[idx * 3 + 1] = vertex.y;
      positions[idx * 3 + 2] = vertex.z;

      normals[idx * 3] = normal.x;
      normals[idx * 3 + 1] = normal.y;
      normals[idx * 3 + 2] = normal.z;

      uvs[idx * 2] = j / radialSegments;
      uvs[idx * 2 + 1] = t;
    }
  }

  const indices = new Uint16Array(tubularSegments * radialSegments * 6);
  let ptr = 0;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Merges multiple indexed/non-indexed BufferGeometries that share position/normal/uv/color
 * into a single indexed BufferGeometry for InstancedMesh rendering.
 */
export function mergeColoredGeometries(
  parts: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of parts) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const indices =
    totalVerts > 65535
      ? new Uint32Array(totalIndices)
      : new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of parts) {
    const posAttr = g.attributes.position;
    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;
    const colAttr = g.attributes.color;
    const count = posAttr.count;

    for (let i = 0; i < count; i++) {
      const dst3 = (vOffset + i) * 3;
      const dst2 = (vOffset + i) * 2;
      positions[dst3] = posAttr.getX(i);
      positions[dst3 + 1] = posAttr.getY(i);
      positions[dst3 + 2] = posAttr.getZ(i);

      if (normAttr) {
        normals[dst3] = normAttr.getX(i);
        normals[dst3 + 1] = normAttr.getY(i);
        normals[dst3 + 2] = normAttr.getZ(i);
      } else {
        normals[dst3 + 1] = 1;
      }

      if (uvAttr) {
        uvs[dst2] = uvAttr.getX(i);
        uvs[dst2 + 1] = uvAttr.getY(i);
      }

      if (colAttr) {
        colors[dst3] = colAttr.getX(i);
        colors[dst3 + 1] = colAttr.getY(i);
        colors[dst3 + 2] = colAttr.getZ(i);
      } else {
        colors[dst3] = 1;
        colors[dst3 + 1] = 1;
        colors[dst3 + 2] = 1;
      }
    }

    if (g.index) {
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i++) {
        indices[iOffset + i] = idxArr[i] + vOffset;
      }
      iOffset += idxArr.length;
    } else {
      for (let i = 0; i < count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }

    vOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Creates a lightweight organic multi-petal miniature rose bloom geometry
 * (used for instanced archway climbing roses, replacing DodecahedronGeometry).
 */
export function createMiniRoseClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const innerPetal = createSculptedPetalGeometry({
    width: 0.14,
    height: 0.17,
    cupDepth: 0.055,
    curlTip: 0.015,
    pointedTip: 0.18,
    bellyPos: 0.56,
    thickness: 0.008,
    segU: 7,
    segV: 9,
    baseTint: 0.78,
    tipTint: 1.0,
  });
  const outerPetal = createSculptedPetalGeometry({
    width: 0.18,
    height: 0.21,
    cupDepth: 0.06,
    curlTip: 0.045,
    pointedTip: 0.22,
    bellyPos: 0.58,
    marginRecurve: 0.018,
    thickness: 0.008,
    segU: 8,
    segV: 10,
    baseTint: 0.86,
    tipTint: 1.0,
  });

  const rings = [
    { count: 4, radius: 0.018, y: 0.01, tilt: 0.34, spin: 0.22, geo: innerPetal, scale: 0.78 },
    { count: 5, radius: 0.036, y: 0.0, tilt: 0.68, spin: 0.1, geo: innerPetal, scale: 0.94 },
    { count: 6, radius: 0.056, y: -0.01, tilt: 1.06, spin: 0.0, geo: outerPetal, scale: 1.02 },
  ];

  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();

  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i / ring.count) * Math.PI * 2 + rIdx * 0.48;
      pos.set(Math.cos(angle) * ring.radius, ring.y, Math.sin(angle) * ring.radius);
      euler.set(ring.tilt + seededWave(i, rIdx) * 0.06, -angle + Math.PI * 0.5, ring.spin, 'YXZ');
      quat.setFromEuler(euler);
      scl.setScalar(ring.scale);
      mat.compose(pos, quat, scl);

      const clone = ring.geo.clone();
      clone.applyMatrix4(mat);
      parts.push(clone);
    }
  });

  const merged = mergeColoredGeometries(parts);
  innerPetal.dispose();
  outerPetal.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Creates a natural 3-leaflet archway foliage spray (replaces ConeGeometry foliage).
 */
export function createArchLeafSprayGeometry(): THREE.BufferGeometry {
  const baseLeaf = createSculptedLeafGeometry({
    length: 0.28,
    width: 0.14,
    archDepth: 0.045,
    foldDepth: 0.018,
    thickness: 0.006,
    serration: 0.025,
    segU: 6,
    segV: 9,
  });

  const configs = [
    { pos: [0, 0, 0], rot: [0.35, 0, 0], scale: 1.0 },
    { pos: [-0.04, 0.04, 0.02], rot: [0.58, 0.72, 0.28], scale: 0.78 },
    { pos: [0.04, 0.04, 0.02], rot: [0.55, -0.75, -0.26], scale: 0.78 },
  ] as const;

  const mat = new THREE.Matrix4();
  const parts: THREE.BufferGeometry[] = [];
  for (const cfg of configs) {
    const clone = baseLeaf.clone();
    mat.compose(
      new THREE.Vector3(cfg.pos[0], cfg.pos[1], cfg.pos[2]),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(cfg.rot[0], cfg.rot[1], cfg.rot[2], 'YXZ')
      ),
      new THREE.Vector3(cfg.scale, cfg.scale, cfg.scale)
    );
    clone.applyMatrix4(mat);
    parts.push(clone);
  }
  const merged = mergeColoredGeometries(parts);
  baseLeaf.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Creates an organic supporting garden flower geometry (petals + separate center)
 * along with curved stem + basal leaves, replacing DodecahedronGeometry.
 */
export function createSupportingFlowerGeometries(variant: 'cup' | 'rosette'): {
  bloomGeo: THREE.BufferGeometry;
  centerGeo: THREE.BufferGeometry;
  stemGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
} {
  const petalParts: THREE.BufferGeometry[] = [];
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();

  if (variant === 'cup') {
    const pGeo = createSculptedPetalGeometry({
      width: 0.14,
      height: 0.22,
      cupDepth: 0.055,
      curlTip: 0.032,
      pointedTip: 0.28,
      bellyPos: 0.56,
      thickness: 0.008,
      segU: 6,
      segV: 8,
      baseTint: 0.82,
      tipTint: 1.0,
    });
    const rings = [
      { count: 5, radius: 0.032, y: 0.53, tilt: 0.62, scale: 0.86 },
      { count: 6, radius: 0.052, y: 0.515, tilt: 1.02, scale: 1.0 },
    ];
    rings.forEach((r, ri) => {
      for (let i = 0; i < r.count; i++) {
        const a = (i / r.count) * Math.PI * 2 + ri * 0.52;
        pos.set(Math.cos(a) * r.radius, r.y, Math.sin(a) * r.radius);
        euler.set(r.tilt + seededWave(i, ri) * 0.05, -a + Math.PI * 0.5, 0, 'YXZ');
        quat.setFromEuler(euler);
        scl.setScalar(r.scale);
        mat.compose(pos, quat, scl);
        const clone = pGeo.clone();
        clone.applyMatrix4(mat);
        petalParts.push(clone);
      }
    });
    pGeo.dispose();
  } else {
    const pGeo = createSculptedPetalGeometry({
      width: 0.11,
      height: 0.17,
      cupDepth: 0.048,
      curlTip: 0.015,
      pointedTip: 0.15,
      bellyPos: 0.52,
      ruffle: 0.012,
      thickness: 0.007,
      segU: 6,
      segV: 8,
      baseTint: 0.8,
      tipTint: 1.0,
    });
    const rings = [
      { count: 5, radius: 0.02, y: 0.535, tilt: 0.36, scale: 0.74 },
      { count: 7, radius: 0.04, y: 0.52, tilt: 0.74, scale: 0.9 },
      { count: 8, radius: 0.06, y: 0.505, tilt: 1.12, scale: 1.02 },
    ];
    rings.forEach((r, ri) => {
      for (let i = 0; i < r.count; i++) {
        const a = (i / r.count) * Math.PI * 2 + ri * 0.42;
        pos.set(Math.cos(a) * r.radius, r.y, Math.sin(a) * r.radius);
        euler.set(r.tilt + seededWave(i, ri + 3) * 0.05, -a + Math.PI * 0.5, 0.06, 'YXZ');
        quat.setFromEuler(euler);
        scl.setScalar(r.scale);
        mat.compose(pos, quat, scl);
        const clone = pGeo.clone();
        clone.applyMatrix4(mat);
        petalParts.push(clone);
      }
    });
    pGeo.dispose();
  }

  const bloomGeo = mergeColoredGeometries(petalParts);
  petalParts.forEach((p) => p.dispose());

  // Multi-part sculpted floral center (cushion + tiny stamen crown)
  const centerParts: THREE.BufferGeometry[] = [];
  const dome = new THREE.SphereGeometry(0.042, 10, 8);
  dome.scale(1, 0.65, 1);
  dome.translate(0, 0.545, 0);
  centerParts.push(dome);
  for (let s = 0; s < 5; s++) {
    const sa = (s / 5) * Math.PI * 2;
    const tip = new THREE.SphereGeometry(0.014, 6, 5);
    tip.translate(Math.cos(sa) * 0.032, 0.565, Math.sin(sa) * 0.032);
    centerParts.push(tip);
  }
  const centerGeo = mergeColoredGeometries(centerParts);
  centerParts.forEach((c) => c.dispose());

  // Gently curved stem + calyx
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(variant === 'cup' ? 0.022 : -0.02, 0.18, 0.012),
    new THREE.Vector3(variant === 'cup' ? -0.012 : 0.014, 0.36, -0.008),
    new THREE.Vector3(0, 0.515, 0),
  ]);
  const stemTube = createTaperedStemGeometry(stemCurve, 10, 0.022, 0.014, 7);
  const calyxCup = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.014, 0.48),
      new THREE.Vector2(0.034, 0.505),
      new THREE.Vector2(0.052, 0.525),
    ],
    10
  );
  const stemGeo = mergeColoredGeometries([stemTube, calyxCup]);
  stemTube.dispose();
  calyxCup.dispose();

  // Paired curved basal/mid leaves
  const baseLeaf = createSculptedLeafGeometry({
    length: 0.24,
    width: 0.1,
    archDepth: 0.04,
    foldDepth: 0.015,
    thickness: 0.006,
    serration: 0,
    segU: 6,
    segV: 8,
  });
  const leafParts: THREE.BufferGeometry[] = [];
  const leafAngles = variant === 'cup' ? [0.4, 3.5] : [1.1, 4.2];
  leafAngles.forEach((la, idx) => {
    const lClone = baseLeaf.clone();
    mat.compose(
      new THREE.Vector3(0, 0.12 + idx * 0.11, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.92, la, 0, 'YXZ')),
      new THREE.Vector3(1 - idx * 0.15, 1 - idx * 0.15, 1 - idx * 0.15)
    );
    lClone.applyMatrix4(mat);
    leafParts.push(lClone);
  });
  const leafGeo = mergeColoredGeometries(leafParts);
  baseLeaf.dispose();
  leafParts.forEach((l) => l.dispose());

  return { bloomGeo, centerGeo, stemGeo, leafGeo };
}

/**
 * Computes soft ground-projected contact shadow transform & opacity from float elevation.
 * Kept pure so shadow falloff behavior can be unit-tested.
 */
export function computeShadowFalloff(
  heightAboveGround: number,
  bouquetBlend: number
): { scale: number; opacity: number } {
  const clampedH = Math.max(0.35, heightAboveGround);
  const scale = THREE.MathUtils.clamp(0.95 + (clampedH - 1.2) * 0.3, 0.8, 1.75);
  const baseOpacity = THREE.MathUtils.clamp(
    0.42 - (clampedH - 1.2) * 0.11,
    0.09,
    0.45
  );
  return {
    scale,
    opacity: baseOpacity * (1 - bouquetBlend * 0.45),
  };
}

export interface SpeciesRingSpec {
  count: number;
  radius: number;
  yOffset: number;
  closedTilt: number;
  openTilt: number;
  closedSpin: number;
  openSpin: number;
  ringDelay: number;
  spiralOffset: number;
  scale: number;
  layerRole: 'inner' | 'outer';
  openRoll?: number;
}

/**
 * Pure bloom-kinematic tilt solver shared between geometry builders and unit tests.
 * Ensures smooth outside-in unfolding across intermediate bloom angles.
 */
export function computeRingTiltAtBloom(
  ring: Pick<SpeciesRingSpec, 'closedTilt' | 'openTilt' | 'ringDelay'>,
  rawBloom: number
): number {
  const bloom = THREE.MathUtils.clamp(rawBloom, 0, 1);
  const localT = THREE.MathUtils.clamp(
    (bloom - ring.ringDelay) / Math.max(0.2, 1 - ring.ringDelay),
    0,
    1
  );
  const eased = localT * localT * (3 - 2 * localT);
  return THREE.MathUtils.lerp(ring.closedTilt, ring.openTilt, eased);
}

/**
 * Returns the species-distinct ring layout & bloom kinematics for each of the 6 flowers.
 * Tilt progression is strictly non-decreasing from innermost to outermost ring across all bloom states.
 */
export function getSpeciesRingSpecs(species: FlowerSpecies): SpeciesRingSpec[] {
  const goldenAngle = 2.39996323; // ~137.5 deg natural phyllotaxis

  if (species === 'rose') {
    // Classic high-centered garden rose: tall tightly spiraled central heart standing above lower, reflexed outer guard petals
    return [
      {
        count: 4,
        radius: 0.022,
        yOffset: 0.096,
        closedTilt: 0.02,
        openTilt: 0.06,
        closedSpin: 0.54,
        openSpin: 0.42,
        ringDelay: 0.46,
        spiralOffset: 0.0,
        scale: 0.78,
        layerRole: 'inner',
      },
      {
        count: 5,
        radius: 0.056,
        yOffset: 0.072,
        closedTilt: 0.06,
        openTilt: 0.19,
        closedSpin: 0.42,
        openSpin: 0.3,
        ringDelay: 0.34,
        spiralOffset: goldenAngle,
        scale: 0.9,
        layerRole: 'inner',
      },
      {
        count: 7,
        radius: 0.098,
        yOffset: 0.042,
        closedTilt: 0.12,
        openTilt: 0.42,
        closedSpin: 0.28,
        openSpin: 0.14,
        ringDelay: 0.2,
        spiralOffset: goldenAngle * 2,
        scale: 0.95,
        layerRole: 'inner',
      },
      {
        count: 8,
        radius: 0.145,
        yOffset: 0.01,
        closedTilt: 0.2,
        openTilt: 0.74,
        closedSpin: 0.14,
        openSpin: 0.05,
        ringDelay: 0.08,
        spiralOffset: goldenAngle * 3,
        scale: 0.96,
        layerRole: 'outer',
      },
      {
        count: 8,
        radius: 0.19,
        yOffset: -0.022,
        closedTilt: 0.28,
        openTilt: 1.08,
        closedSpin: 0.05,
        openSpin: 0.0,
        ringDelay: 0.0,
        spiralOffset: goldenAngle * 4,
        scale: 0.98,
        layerRole: 'outer',
      },
    ];
  }

  if (species === 'peony') {
    // Lush 45-petal double bowl with compact ovoid 0% bud and clear Ring 3 -> Ring 4 separation
    return [
      {
        count: 6,
        radius: 0.072,
        yOffset: 0.056,
        closedTilt: 0.02,
        openTilt: 0.28,
        closedSpin: 0.18,
        openSpin: 0.06,
        ringDelay: 0.36,
        spiralOffset: 0.18,
        scale: 0.74,
        layerRole: 'inner',
        openRoll: 0.08,
      },
      {
        count: 8,
        radius: 0.122,
        yOffset: 0.038,
        closedTilt: 0.06,
        openTilt: 0.52,
        closedSpin: 0.13,
        openSpin: 0.03,
        ringDelay: 0.24,
        spiralOffset: goldenAngle,
        scale: 0.87,
        layerRole: 'inner',
        openRoll: 0.12,
      },
      {
        count: 10,
        radius: 0.178,
        yOffset: 0.016,
        closedTilt: 0.12,
        openTilt: 0.78,
        closedSpin: 0.08,
        openSpin: 0.01,
        ringDelay: 0.14,
        spiralOffset: goldenAngle * 2,
        scale: 0.97,
        layerRole: 'outer',
        openRoll: 0.16,
      },
      {
        count: 11,
        radius: 0.238,
        yOffset: -0.008,
        closedTilt: 0.19,
        openTilt: 1.04,
        closedSpin: 0.04,
        openSpin: 0.0,
        ringDelay: 0.05,
        spiralOffset: goldenAngle * 3,
        scale: 1.03,
        layerRole: 'outer',
        openRoll: 0.2,
      },
      {
        count: 10,
        radius: 0.298,
        yOffset: -0.032,
        closedTilt: 0.27,
        openTilt: 1.32,
        closedSpin: 0.0,
        openSpin: 0.0,
        ringDelay: 0.0,
        spiralOffset: goldenAngle * 4,
        scale: 1.08,
        layerRole: 'outer',
        openRoll: 0.24,
      },
    ];
  }

  if (species === 'tulip') {
    // Classic upright 3+3 overlapping goblet chalice tepals
    return [
      {
        count: 3,
        radius: 0.082,
        yOffset: 0.022,
        closedTilt: 0.03,
        openTilt: 0.19,
        closedSpin: 0.06,
        openSpin: 0.01,
        ringDelay: 0.22,
        spiralOffset: 0.0,
        scale: 0.96,
        layerRole: 'inner',
      },
      {
        count: 3,
        radius: 0.114,
        yOffset: 0.0,
        closedTilt: 0.09,
        openTilt: 0.34,
        closedSpin: 0.04,
        openSpin: 0.0,
        ringDelay: 0.0,
        spiralOffset: Math.PI / 3,
        scale: 1.02,
        layerRole: 'outer',
      },
    ];
  }

  if (species === 'lily') {
    // Architectural 3+3 sweeping & recurved Oriental star tepals
    return [
      {
        count: 3,
        radius: 0.068,
        yOffset: 0.024,
        closedTilt: 0.08,
        openTilt: 0.74,
        closedSpin: 0.03,
        openSpin: 0.0,
        ringDelay: 0.18,
        spiralOffset: 0.0,
        scale: 0.96,
        layerRole: 'inner',
      },
      {
        count: 3,
        radius: 0.098,
        yOffset: 0.0,
        closedTilt: 0.16,
        openTilt: 0.96,
        closedSpin: 0.02,
        openSpin: 0.0,
        ringDelay: 0.0,
        spiralOffset: Math.PI / 3,
        scale: 1.02,
        layerRole: 'outer',
      },
    ];
  }

  if (species === 'ranunculus') {
    // Tightly cupped 7-tier rosette blooming smoothly from a compact globular bud
    return [
      {
        count: 5,
        radius: 0.028,
        yOffset: 0.078,
        closedTilt: -0.08,
        openTilt: 0.06,
        closedSpin: 0.22,
        openSpin: 0.1,
        ringDelay: 0.42,
        spiralOffset: 0.0,
        scale: 0.54,
        layerRole: 'inner',
      },
      {
        count: 7,
        radius: 0.055,
        yOffset: 0.064,
        closedTilt: -0.04,
        openTilt: 0.18,
        closedSpin: 0.18,
        openSpin: 0.08,
        ringDelay: 0.34,
        spiralOffset: goldenAngle,
        scale: 0.66,
        layerRole: 'inner',
      },
      {
        count: 9,
        radius: 0.086,
        yOffset: 0.048,
        closedTilt: 0.0,
        openTilt: 0.32,
        closedSpin: 0.14,
        openSpin: 0.05,
        ringDelay: 0.26,
        spiralOffset: goldenAngle * 2,
        scale: 0.78,
        layerRole: 'inner',
      },
      {
        count: 10,
        radius: 0.12,
        yOffset: 0.03,
        closedTilt: 0.04,
        openTilt: 0.48,
        closedSpin: 0.1,
        openSpin: 0.02,
        ringDelay: 0.18,
        spiralOffset: goldenAngle * 3,
        scale: 0.88,
        layerRole: 'inner',
      },
      {
        count: 11,
        radius: 0.156,
        yOffset: 0.012,
        closedTilt: 0.08,
        openTilt: 0.66,
        closedSpin: 0.06,
        openSpin: 0.01,
        ringDelay: 0.11,
        spiralOffset: goldenAngle * 4,
        scale: 0.96,
        layerRole: 'outer',
      },
      {
        count: 11,
        radius: 0.194,
        yOffset: -0.006,
        closedTilt: 0.115,
        openTilt: 0.85,
        closedSpin: 0.03,
        openSpin: 0.0,
        ringDelay: 0.05,
        spiralOffset: goldenAngle * 5,
        scale: 1.02,
        layerRole: 'outer',
      },
      {
        count: 10,
        radius: 0.232,
        yOffset: -0.024,
        closedTilt: 0.15,
        openTilt: 1.04,
        closedSpin: 0.0,
        openSpin: 0.0,
        ringDelay: 0.0,
        spiralOffset: goldenAngle * 6,
        scale: 1.06,
        layerRole: 'outer',
      },
    ];
  }

  // Dahlia: orderly imbricated radial collar transitioning cleanly into semi-quilled ray tiers
  return [
    {
      count: 8,
      radius: 0.06,
      yOffset: 0.05,
      closedTilt: 0.04,
      openTilt: 0.28,
      closedSpin: 0.08,
      openSpin: 0.02,
      ringDelay: 0.4,
      spiralOffset: 0.0,
      scale: 0.62,
      layerRole: 'inner',
    },
    {
      count: 10,
      radius: 0.104,
      yOffset: 0.036,
      closedTilt: 0.11,
      openTilt: 0.54,
      closedSpin: 0.05,
      openSpin: 0.01,
      ringDelay: 0.26,
      spiralOffset: 0.31,
      scale: 0.78,
      layerRole: 'inner',
    },
    {
      count: 12,
      radius: 0.152,
      yOffset: 0.018,
      closedTilt: 0.2,
      openTilt: 0.8,
      closedSpin: 0.02,
      openSpin: 0.0,
      ringDelay: 0.14,
      spiralOffset: 0.15,
      scale: 0.92,
      layerRole: 'outer',
    },
    {
      count: 13,
      radius: 0.205,
      yOffset: -0.004,
      closedTilt: 0.3,
      openTilt: 1.07,
      closedSpin: 0.0,
      openSpin: 0.0,
      ringDelay: 0.05,
      spiralOffset: 0.41,
      scale: 1.02,
      layerRole: 'outer',
    },
    {
      count: 12,
      radius: 0.256,
      yOffset: -0.024,
      closedTilt: 0.4,
      openTilt: 1.34,
      closedSpin: 0.0,
      openSpin: 0.0,
      ringDelay: 0.0,
      spiralOffset: 0.22,
      scale: 1.08,
      layerRole: 'outer',
    },
  ];
}
