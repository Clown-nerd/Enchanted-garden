import * as THREE from 'three';
import type { ChapterConfig, FlowerSpecies } from '../config';
import {
  computeShadowFalloff,
  createSculptedLeafGeometry,
  createSculptedPetalGeometry,
  createTaperedStemGeometry,
  getSpeciesRingSpecs,
} from './botanicalGeometry';
import {
  createContactShadowTexture,
  createLeafTexture,
  createPetalBumpTexture,
  createPetalRoughnessMap,
  createPetalTexture,
} from './proceduralTextures';

interface PetalRig {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  closedTilt: number;
  openTilt: number;
  closedSpin: number;
  openSpin: number;
  closedRoll: number;
  openRoll: number;
  ringDelay: number;
}

export function petalRand(ringIdx: number, petalIdx: number, channel: number): number {
  const s = Math.sin(ringIdx * 37.13 + petalIdx * 19.71 + channel * 53.37) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export interface SpeciesMaterialProfile {
  sheen: number;
  sheenRoughness: number;
  sheenTintMix: number;
  specularIntensity: number;
  bumpScale: number;
  envMapIntensity: number;
  sssStrength: number;
  sssTint: string;
  roughBias: number;
  sideContrast: number;
  innerExposure: number;
  outerExposure: number;
  innerWarmth: number;
  innerDepthTint: number;
  outerHighlightTint: number;
}

const SPECIES_MATERIAL_PROFILES: Record<FlowerSpecies, SpeciesMaterialProfile> = {
  rose: {
    sheen: 0.62,
    sheenRoughness: 0.72,
    sheenTintMix: 0.35,
    specularIntensity: 0.24,
    bumpScale: 0.0052,
    envMapIntensity: 0.62,
    sssStrength: 0.26,
    sssTint: '#ffe8e6',
    roughBias: 0.02,
    sideContrast: 0.06,
    innerExposure: 0.44,
    outerExposure: 1.0,
    innerWarmth: 0.07,
    innerDepthTint: 0.16,
    outerHighlightTint: 0.07,
  },
  peony: {
    sheen: 0.56,
    sheenRoughness: 0.76,
    sheenTintMix: 0.42,
    specularIntensity: 0.28,
    bumpScale: 0.0058,
    envMapIntensity: 0.65,
    sssStrength: 0.32,
    sssTint: '#ffe6ec',
    roughBias: 0.01,
    sideContrast: 0.055,
    innerExposure: 0.36,
    outerExposure: 1.02,
    innerWarmth: 0.08,
    innerDepthTint: 0.15,
    outerHighlightTint: 0.09,
  },
  tulip: {
    sheen: 0.22,
    sheenRoughness: 0.42,
    sheenTintMix: 0.25,
    specularIntensity: 0.56,
    bumpScale: 0.0046,
    envMapIntensity: 0.85,
    sssStrength: 0.36,
    sssTint: '#ffba9a',
    roughBias: -0.04,
    sideContrast: 0.04,
    innerExposure: 0.62,
    outerExposure: 0.96,
    innerWarmth: 0.05,
    innerDepthTint: 0.07,
    outerHighlightTint: 0.05,
  },
  lily: {
    sheen: 0.18,
    sheenRoughness: 0.36,
    sheenTintMix: 0.2,
    specularIntensity: 0.64,
    bumpScale: 0.0068,
    envMapIntensity: 0.92,
    sssStrength: 0.38,
    sssTint: '#fff2cf',
    roughBias: -0.05,
    sideContrast: 0.035,
    innerExposure: 0.68,
    outerExposure: 1.02,
    innerWarmth: 0.04,
    innerDepthTint: 0.06,
    outerHighlightTint: 0.06,
  },
  ranunculus: {
    sheen: 0.48,
    sheenRoughness: 0.66,
    sheenTintMix: 0.38,
    specularIntensity: 0.32,
    bumpScale: 0.0052,
    envMapIntensity: 0.7,
    sssStrength: 0.34,
    sssTint: '#efe4ff',
    roughBias: 0.0,
    sideContrast: 0.055,
    innerExposure: 0.28,
    outerExposure: 1.04,
    innerWarmth: 0.08,
    innerDepthTint: 0.28,
    outerHighlightTint: 0.11,
  },
  dahlia: {
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenTintMix: 0.34,
    specularIntensity: 0.36,
    bumpScale: 0.0062,
    envMapIntensity: 0.72,
    sssStrength: 0.3,
    sssTint: '#ffe1b6',
    roughBias: 0.01,
    sideContrast: 0.05,
    innerExposure: 0.38,
    outerExposure: 1.02,
    innerWarmth: 0.06,
    innerDepthTint: 0.18,
    outerHighlightTint: 0.08,
  },
};

export function getSpeciesMaterialProfile(
  species: FlowerSpecies
): SpeciesMaterialProfile {
  return SPECIES_MATERIAL_PROFILES[species];
}

/**
 * Tags front/outer abaxial face (1.0), inner adaxial face (0.0), and bevel rim (0.5)
 * on volumetric sculpted petal geometry without modifying botanicalGeometry.ts.
 */
export function tagPetalSideAttribute(
  geo: THREE.BufferGeometry,
  segU: number,
  segV: number
): THREE.BufferGeometry {
  const posAttr = geo.attributes.position;
  const totalVerts = posAttr.count;
  const surfCount = (segU + 1) * (segV + 1);
  const sides = new Float32Array(totalVerts);

  const frontEnd = Math.min(surfCount, totalVerts);
  const backEnd = Math.min(surfCount * 2, totalVerts);
  for (let i = 0; i < frontEnd; i++) {
    sides[i] = 1.0;
  }
  for (let i = frontEnd; i < backEnd; i++) {
    sides[i] = 0.0;
  }
  for (let i = backEnd; i < totalVerts; i++) {
    sides[i] = 0.5;
  }

  geo.setAttribute('aPetalSide', new THREE.BufferAttribute(sides, 1));
  return geo;
}

interface BotanicalSubsurfaceOptions {
  sssHex: string;
  strength: number;
  ringExposure: number;
  roughBias: number;
  sideContrast: number;
  innerWarmth: number;
}

/**
 * Directional, thickness- & crevice-attenuated botanical subsurface transmission
 * and front-vs-back epidermal differentiation sharing one compiled WebGLProgram.
 */
function applyBotanicalSubsurface(
  mat: THREE.MeshPhysicalMaterial,
  opts: BotanicalSubsurfaceOptions
): void {
  const sssColor = new THREE.Color(opts.sssHex);
  mat.customProgramCacheKey = () => 'botanical-sss-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: opts.strength };
    shader.uniforms.uRingExposure = { value: opts.ringExposure };
    shader.uniforms.uRoughBias = { value: opts.roughBias };
    shader.uniforms.uSideContrast = { value: opts.sideContrast };
    shader.uniforms.uInnerWarmth = { value: opts.innerWarmth };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aPetalSide;
varying float vPetalSide;
varying vec2 vPetalSssUv;`
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vPetalSssUv = uv;
vPetalSide = aPetalSide;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vPetalSssUv;
varying float vPetalSide;
uniform vec3 uSssColor;
uniform float uSssStrength;
uniform float uRingExposure;
uniform float uRoughBias;
uniform float uSideContrast;
uniform float uInnerWarmth;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float isOuterFace = smoothstep( 0.25, 0.75, vPetalSide );
float faceShade = mix( 1.0 + uInnerWarmth * ( 1.0 - vPetalSssUv.y * 0.35 ), 1.0 - uSideContrast * 0.65, isOuterFace );
diffuseColor.rgb *= faceShade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float outerRoughShift = mix( -0.032, 0.055, smoothstep( 0.2, 0.8, vPetalSide ) );
roughnessFactor = clamp( roughnessFactor + uRoughBias + outerRoughShift, 0.18, 0.96 );`
      )
      .replace(
        '#include <lights_fragment_end>',
        `float latDist = abs( vPetalSssUv.x - 0.5 ) * 2.0;
float clawThick = smoothstep( 0.06, 0.56, vPetalSssUv.y );
float marginThin = smoothstep( 0.26, 0.94, latDist );
float tipThin = smoothstep( 0.32, 0.96, vPetalSssUv.y );
float petalThinness = clawThick * clamp( 0.28 + marginThin * 0.48 + tipThin * 0.46, 0.0, 1.0 );
float creviceOcclusion = 1.0;
#ifdef USE_COLOR
creviceOcclusion = smoothstep( 0.62, 0.98, dot( vColor.rgb, vec3( 0.3333 ) ) );
#endif
float sssMask = petalThinness * uRingExposure * mix( 0.28, 1.0, creviceOcclusion );

vec3 petalSssRadiance = vec3( 0.0 );
float viewRim = 0.55 + 0.45 * pow( 1.0 - clamp( abs( dot( geometryNormal, geometryViewDir ) ), 0.0, 1.0 ), 1.35 );

#if ( NUM_DIR_LIGHTS > 0 )
for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
  getDirectionalLightInfo( directionalLights[ i ], directLight );
  vec3 transDir = normalize( directLight.direction + geometryNormal * 0.38 );
  float backScatter = pow( clamp( dot( geometryViewDir, -transDir ), 0.0, 1.0 ), 2.6 );
  float oppWrap = clamp( dot( -geometryNormal, directLight.direction ) * 0.5 + 0.5, 0.0, 1.0 );
  float transTerm = ( backScatter * 0.85 + oppWrap * 0.22 ) * viewRim;
  petalSssRadiance += directLight.color * transTerm;
}
#endif

#if ( NUM_POINT_LIGHTS > 0 )
for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
  getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
  vec3 transDirP = normalize( directLight.direction + geometryNormal * 0.38 );
  float backScatterP = pow( clamp( dot( geometryViewDir, -transDirP ), 0.0, 1.0 ), 2.4 );
  float oppWrapP = clamp( dot( -geometryNormal, directLight.direction ) * 0.5 + 0.5, 0.0, 1.0 );
  float transTermP = ( backScatterP * 0.82 + oppWrapP * 0.20 ) * viewRim;
  petalSssRadiance += directLight.color * transTermP;
}
#endif

reflectedLight.directDiffuse += diffuseColor.rgb * uSssColor * petalSssRadiance * ( uSssStrength * sssMask );
#include <lights_fragment_end>`
      );
  };
}

export interface FloatingFlowerInstance {
  id: string;
  species: FlowerSpecies;
  root: THREE.Group;
  headGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  basePosition: THREE.Vector3;
  floatConfig: ChapterConfig['floatConfig'];
  setBloom: (bloom: number) => void;
  updateFloat: (
    elapsed: number,
    parallaxX: number,
    parallaxY: number,
    bouquetBlend: number
  ) => void;
  dispose: () => void;
}

/**
 * Builds a species-specific sculpted receptacle / calyx profile via LatheGeometry
 * so the stem transitions organically into the flower base.
 */
function createReceptacleGeometry(species: FlowerSpecies): THREE.BufferGeometry {
  if (species === 'tulip' || species === 'lily') {
    const pts = [
      new THREE.Vector2(0.036, -0.08),
      new THREE.Vector2(0.045, -0.03),
      new THREE.Vector2(0.072, 0.015),
      new THREE.Vector2(0.095, 0.055),
      new THREE.Vector2(0.05, 0.068),
      new THREE.Vector2(0.0, 0.068),
    ];
    return new THREE.LatheGeometry(pts, 18);
  }

  // Cupped hip / receptacle for rose, peony, ranunculus, dahlia (tucked cleanly beneath petal bases)
  const cupRadius =
    species === 'peony' ? 0.148 : species === 'dahlia' ? 0.122 : 0.132;
  const pts = [
    new THREE.Vector2(0.036, -0.11),
    new THREE.Vector2(0.064, -0.062),
    new THREE.Vector2(cupRadius * 0.85, -0.012),
    new THREE.Vector2(cupRadius, 0.034),
    new THREE.Vector2(cupRadius * 0.7, 0.052),
    new THREE.Vector2(0.0, 0.052),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

/**
 * Builds species-authentic central stamen, anther, and pistil anatomy.
 */
function buildSpeciesCenter(
  species: FlowerSpecies,
  centerColor: string,
  stemMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const centerGroup = new THREE.Group();
  centerGroup.position.y = 0.065;

  const stamenMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(centerColor),
    emissive: new THREE.Color(centerColor),
    emissiveIntensity: 0.12,
    roughness: 0.52,
    metalness: 0.0,
    sheen: 0.4,
    sheenColor: new THREE.Color('#ffe9c4'),
  });
  const pollenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(species === 'lily' ? '#8c3f18' : '#d6a145'),
    emissive: new THREE.Color(species === 'lily' ? '#421a06' : '#7a5010'),
    emissiveIntensity: 0.03,
    roughness: 0.92,
    metalness: 0.0,
  });
  disposables.push(stamenMat, pollenMat);

  if (species === 'lily') {
    // Prominent elongated style + 3-lobed stigma + 6 arching stamens with versatile anthers
    const styleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.012, 0.25, 0.01),
      new THREE.Vector3(0.018, 0.56, 0.02),
    ]);
    const styleGeo = createTaperedStemGeometry(styleCurve, 12, 0.024, 0.016, 8);
    const styleMesh = new THREE.Mesh(styleGeo, stemMat);
    centerGroup.add(styleMesh);
    disposables.push(styleGeo);

    const stigmaGeo = new THREE.SphereGeometry(0.028, 10, 8);
    disposables.push(stigmaGeo);
    for (let l = 0; l < 3; l++) {
      const la = (l / 3) * Math.PI * 2;
      const lobe = new THREE.Mesh(stigmaGeo, stamenMat);
      lobe.scale.set(1.1, 0.75, 0.9);
      lobe.position.set(
        0.018 + Math.cos(la) * 0.022,
        0.575,
        0.02 + Math.sin(la) * 0.022
      );
      centerGroup.add(lobe);
    }

    const filCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0, 0.24, 0.09),
      new THREE.Vector3(0, 0.44, 0.22),
      new THREE.Vector3(0, 0.51, 0.31),
    ]);
    const filGeo = createTaperedStemGeometry(filCurve, 12, 0.01, 0.0055, 6);
    const antherGeo = new THREE.CapsuleGeometry(0.015, 0.092, 6, 10);
    disposables.push(filGeo, antherGeo);

    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2 + 0.26 + petalRand(1, f, 2) * 0.06;
      const fPivot = new THREE.Group();
      fPivot.rotation.y = a;
      fPivot.rotation.x = petalRand(2, f, 4) * 0.05;
      const fil = new THREE.Mesh(filGeo, stemMat);
      const ant = new THREE.Mesh(antherGeo, pollenMat);
      ant.position.set(0, 0.515, 0.315);
      ant.rotation.set(
        0.28 + petalRand(3, f, 1) * 0.2,
        0.18 + petalRand(3, f, 2) * 0.22,
        Math.PI * 0.5 + petalRand(3, f, 3) * 0.16
      );
      fPivot.add(fil, ant);
      centerGroup.add(fPivot);
    }
    return centerGroup;
  }

  if (species === 'tulip') {
    // Sculpted 3-ridged upright ovary + 6 dark-tipped golden anthers
    const ovaryGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0),
        new THREE.Vector2(0.055, 0.12),
        new THREE.Vector2(0.048, 0.3),
        new THREE.Vector2(0.068, 0.34),
        new THREE.Vector2(0.0, 0.35),
      ],
      12
    );
    const ovary = new THREE.Mesh(ovaryGeo, stemMat);
    centerGroup.add(ovary);
    disposables.push(ovaryGeo);

    const filGeo = new THREE.CylinderGeometry(0.009, 0.013, 0.19, 7);
    filGeo.translate(0, 0.095, 0);
    const antGeo = new THREE.CapsuleGeometry(0.02, 0.11, 5, 8);
    disposables.push(filGeo, antGeo);

    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      const fPivot = new THREE.Group();
      fPivot.position.set(Math.cos(a) * 0.062, 0.02, Math.sin(a) * 0.062);
      fPivot.rotation.y = -a + Math.PI * 0.5;
      fPivot.rotation.x = 0.14;
      const fil = new THREE.Mesh(filGeo, stamenMat);
      const ant = new THREE.Mesh(antGeo, pollenMat);
      ant.position.y = 0.23;
      fPivot.add(fil, ant);
      centerGroup.add(fPivot);
    }
    return centerGroup;
  }

  if (species === 'ranunculus') {
    // Tightly domed carpel heart (subtle olive-plum cushion)
    const domeGeo = new THREE.SphereGeometry(0.075, 16, 12);
    domeGeo.scale(1, 0.78, 1);
    const dome = new THREE.Mesh(domeGeo, stamenMat);
    dome.position.y = 0.03;
    centerGroup.add(dome);
    disposables.push(domeGeo);
    return centerGroup;
  }

  if (species === 'dahlia') {
    // Sculpted disc-floret cushion with tiny golden floret buds
    const discGeo = new THREE.SphereGeometry(0.11, 18, 12);
    discGeo.scale(1, 0.52, 1);
    const disc = new THREE.Mesh(discGeo, pollenMat);
    disc.position.y = 0.02;
    centerGroup.add(disc);
    disposables.push(discGeo);

    const budGeo = new THREE.SphereGeometry(0.018, 7, 6);
    disposables.push(budGeo);
    for (let i = 0; i < 16; i++) {
      const r = 0.03 + (i / 16) * 0.068;
      const a = i * 2.39996;
      const b = new THREE.Mesh(budGeo, stamenMat);
      b.position.set(Math.cos(a) * r, 0.058 - r * 0.18, Math.sin(a) * r);
      centerGroup.add(b);
    }
    return centerGroup;
  }

  // Rose & Peony: golden stamen crown around central pistil
  const pistilGeo = new THREE.SphereGeometry(0.078, 14, 10);
  pistilGeo.scale(1, 0.72, 1);
  const pistil = new THREE.Mesh(pistilGeo, stamenMat);
  pistil.position.y = 0.025;
  centerGroup.add(pistil);
  disposables.push(pistilGeo);

  const count = species === 'peony' ? 22 : 14;
  const filGeo = new THREE.CylinderGeometry(0.006, 0.009, 0.16, 6);
  filGeo.translate(0, 0.08, 0);
  const antGeo = new THREE.SphereGeometry(0.017, 7, 6);
  antGeo.scale(1.2, 0.75, 0.9);
  disposables.push(filGeo, antGeo);

  for (let f = 0; f < count; f++) {
    const a = f * 2.39996;
    const r = 0.032 + (f / count) * 0.048;
    const fPivot = new THREE.Group();
    fPivot.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
    fPivot.rotation.y = -a + Math.PI * 0.5;
    fPivot.rotation.x = 0.2 + (f / count) * 0.32;
    const fil = new THREE.Mesh(filGeo, stamenMat);
    const ant = new THREE.Mesh(antGeo, pollenMat);
    ant.position.y = 0.165;
    fPivot.add(fil, ant);
    centerGroup.add(fPivot);
  }

  return centerGroup;
}

/**
 * Builds species-specific banks of sculpted inner and outer petal variants
 * so adjacent petals show organic botanical individuality without duplicate stamping.
 */
export function createSpeciesPetalBank(
  species: FlowerSpecies,
  disposables: Array<{ dispose: () => void }>
): { innerVariants: THREE.BufferGeometry[]; outerVariants: THREE.BufferGeometry[] } {
  const innerVariants: THREE.BufferGeometry[] = [];
  const outerVariants: THREE.BufferGeometry[] = [];

  const addPetalWithSide = (
    target: THREE.BufferGeometry[],
    opts: Parameters<typeof createSculptedPetalGeometry>[0]
  ) => {
    const geo = createSculptedPetalGeometry(opts);
    tagPetalSideAttribute(geo, opts.segU ?? 26, opts.segV ?? 38);
    target.push(geo);
  };

  if (species === 'rose') {
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.44 + v * 0.028,
        height: 0.76 + v * 0.025,
        cupDepth: 0.16 - v * 0.01,
        curlTip: 0.03 + v * 0.03,
        pointedTip: 0.11,
        bellyPos: 0.56,
        baseWidthRatio: 0.24,
        marginRecurve: 0.055 + v * 0.016,
        bellyCurve: 0.038,
        ruffle: 0.008 + v * 0.005,
        asymmetry: 0.044 * sign,
        tipNotch: 0.014,
        twist: 0.028 * sign,
        cupSkew: 0.12 * sign,
        edgeWaveAmp: 0.012,
        thickness: 0.02 + v * 0.002,
        segU: 20,
        segV: 30,
        seed: 1.3 + v * 2.9,
        baseTint: 0.72,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.56 + v * 0.028,
        height: 0.67 + (v === 1 ? 0.03 : -v * 0.008),
        cupDepth: 0.135 + (v === 1 ? 0.016 : 0),
        curlTip: 0.28 + v * 0.035,
        pointedTip: 0.19,
        bellyPos: 0.56,
        baseWidthRatio: 0.24,
        marginRecurve: 0.135 + v * 0.016,
        bellyCurve: 0.048,
        ruffle: 0.012 + v * 0.004,
        asymmetry: 0.05 * sign,
        tipNotch: 0.012 + (v % 2) * 0.004,
        twist: 0.03 * sign,
        cupSkew: 0.12 * -sign,
        edgeWaveAmp: 0.015,
        thickness: 0.021 + (v % 2) * 0.003,
        segU: 22,
        segV: 34,
        seed: 4.7 + v * 3.1,
        baseTint: 0.8,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
  } else if (species === 'peony') {
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.43 + v * 0.036,
        height: 0.58 + v * 0.03,
        cupDepth: 0.11 + v * 0.012,
        curlTip: 0.01 + v * 0.015,
        pointedTip: 0.02,
        bellyPos: 0.5,
        baseWidthRatio: 0.22,
        bellyCurve: 0.032,
        ruffle: 0.026 + v * 0.008,
        asymmetry: 0.045 * sign,
        tipNotch: 0.012,
        twist: 0.028 * sign,
        cupSkew: 0.14 * sign,
        edgeWaveAmp: 0.022,
        thickness: 0.017 + v * 0.002,
        segU: 20,
        segV: 30,
        seed: 2.1 + v * 3.4,
        baseTint: 0.74,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.58 + v * 0.032,
        height: 0.65 + (v === 1 ? 0.035 : 0.012 * v),
        cupDepth: 0.105 + (v % 2) * 0.01,
        curlTip: 0.04 + v * 0.014,
        pointedTip: 0.02,
        bellyPos: 0.52,
        baseWidthRatio: 0.24,
        bellyCurve: 0.034,
        ruffle: 0.028 + v * 0.006,
        asymmetry: 0.05 * sign,
        tipNotch: 0.014,
        twist: 0.03 * sign,
        cupSkew: 0.14 * -sign,
        edgeWaveAmp: 0.019,
        thickness: 0.019 + (v % 2) * 0.003,
        segU: 20,
        segV: 32,
        seed: 6.4 + v * 2.7,
        baseTint: 0.82,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
  } else if (species === 'tulip') {
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.49 + v * 0.03,
        height: 0.96 + v * 0.035,
        cupDepth: 0.22 + v * 0.015,
        curlTip: -0.09 + v * 0.015,
        pointedTip: 0.24,
        bellyPos: 0.46,
        baseWidthRatio: 0.35,
        bellyCurve: 0.095,
        midribRidge: 0.013,
        asymmetry: 0.028 * sign,
        twist: 0.02 * sign,
        cupSkew: 0.08 * sign,
        thickness: 0.028 + v * 0.003,
        segU: 26,
        segV: 42,
        seed: 3.2 + v * 2.4,
        baseTint: 0.86,
        tipTint: 1.0,
        backTint: 1.02,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.54 + v * 0.02,
        height: 0.91 + (v === 1 ? 0.035 : 0.01),
        cupDepth: 0.23 + (v % 2) * 0.015,
        curlTip: -0.068 + v * 0.012,
        pointedTip: 0.23,
        bellyPos: 0.45,
        baseWidthRatio: 0.37,
        bellyCurve: 0.105,
        midribRidge: 0.015,
        asymmetry: 0.034 * sign,
        twist: 0.024 * sign,
        cupSkew: 0.1 * -sign,
        thickness: 0.03,
        segU: 26,
        segV: 42,
        seed: 5.8 + v * 2.9,
        baseTint: 0.88,
        tipTint: 1.0,
        backTint: 1.02,
      });
    }
  } else if (species === 'lily') {
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.44 + v * 0.03,
        height: 1.12 + v * 0.04,
        cupDepth: 0.088 + v * 0.01,
        curlTip: 0.38 + v * 0.045,
        pointedTip: 0.68,
        bellyPos: 0.38,
        baseWidthRatio: 0.22,
        marginRecurve: 0.07 + v * 0.012,
        bellyCurve: -0.042,
        midribRidge: 0.022,
        ruffle: 0.016 + v * 0.007,
        asymmetry: 0.03 * sign,
        twist: 0.024 * sign,
        edgeWaveAmp: 0.016,
        thickness: 0.024,
        segU: 26,
        segV: 44,
        seed: 4.1 + v * 2.3,
        baseTint: 0.88,
        tipTint: 1.0,
        backTint: 1.03,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.37 + v * 0.02,
        height: 1.08 + (v === 1 ? 0.04 : 0.01),
        cupDepth: 0.078 + (v % 2) * 0.01,
        curlTip: 0.44 + v * 0.038,
        pointedTip: 0.74,
        bellyPos: 0.36,
        baseWidthRatio: 0.2,
        marginRecurve: 0.078 + v * 0.01,
        bellyCurve: -0.048,
        midribRidge: 0.024,
        ruffle: 0.014 + (v % 2) * 0.006,
        asymmetry: 0.028 * sign,
        twist: 0.028 * sign,
        edgeWaveAmp: 0.014,
        thickness: 0.023,
        segU: 24,
        segV: 42,
        seed: 7.9 + v * 2.1,
        baseTint: 0.9,
        tipTint: 1.0,
        backTint: 1.03,
      });
    }
  } else if (species === 'ranunculus') {
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.32 + v * 0.026,
        height: 0.44 + v * 0.025,
        cupDepth: 0.088 + v * 0.01,
        curlTip: -0.068 + v * 0.014,
        pointedTip: 0.0,
        bellyPos: 0.54,
        baseWidthRatio: 0.24,
        bellyCurve: 0.032,
        ruffle: 0.012 + v * 0.005,
        asymmetry: 0.04 * sign,
        twist: 0.022 * sign,
        cupSkew: 0.1 * sign,
        edgeWaveAmp: 0.016,
        thickness: 0.012,
        segU: 16,
        segV: 24,
        seed: 5.5 + v * 3.1,
        baseTint: 0.7,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.4 + v * 0.022,
        height: 0.48 + (v === 1 ? 0.025 : 0.008),
        cupDepth: 0.11 + (v % 2) * 0.01,
        curlTip: -0.018 + v * 0.012,
        pointedTip: 0.0,
        bellyPos: 0.56,
        baseWidthRatio: 0.25,
        bellyCurve: 0.035,
        ruffle: 0.018 + v * 0.004,
        asymmetry: 0.044 * sign,
        twist: 0.024 * sign,
        cupSkew: 0.12 * -sign,
        edgeWaveAmp: 0.018,
        thickness: 0.013,
        segU: 16,
        segV: 24,
        seed: 8.3 + v * 2.6,
        baseTint: 0.78,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
  } else {
    // Dahlia: narrower, semi-quilled/rolled ray petals with nuanced tip & margin roll variety
    for (let v = 0; v < 2; v++) {
      const sign = v === 0 ? 1 : -1;
      addPetalWithSide(innerVariants, {
        width: 0.23 + v * 0.024,
        height: 0.74 + v * 0.04,
        cupDepth: 0.088 + v * 0.01,
        curlTip: 0.045 + v * 0.024,
        pointedTip: 0.66,
        bellyPos: 0.44,
        baseWidthRatio: 0.3,
        marginRecurve: 0.024,
        bellyCurve: 0.036,
        midribRidge: 0.012,
        asymmetry: 0.035 * sign,
        twist: 0.024 * sign,
        cupSkew: 0.09 * sign,
        thickness: 0.018,
        segU: 18,
        segV: 28,
        seed: 6.1 + v * 2.5,
        baseTint: 0.74,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
    for (let v = 0; v < 3; v++) {
      const sign = v % 2 === 0 ? 1 : -1;
      addPetalWithSide(outerVariants, {
        width: 0.25 + v * 0.022,
        height: 0.84 + (v === 1 ? 0.05 : 0.02 * v),
        cupDepth: 0.096 + (v % 2) * 0.012,
        curlTip: 0.12 + v * 0.032,
        pointedTip: 0.7 + (v % 2) * 0.05,
        bellyPos: 0.46,
        baseWidthRatio: 0.29,
        marginRecurve: 0.036,
        bellyCurve: 0.042,
        midribRidge: 0.014,
        asymmetry: 0.038 * sign,
        twist: 0.03 * sign,
        cupSkew: 0.1 * -sign,
        edgeWaveAmp: 0.012,
        thickness: 0.02,
        segU: 18,
        segV: 30,
        seed: 9.2 + v * 3.1,
        baseTint: 0.82,
        tipTint: 1.0,
        backTint: 1.04,
      });
    }
  }

  disposables.push(...innerVariants, ...outerVariants);
  return { innerVariants, outerVariants };
}

/**
 * Builds a complete, standalone composite 3D botanical flower for the given chapter.
 */
export function buildProceduralFlower(
  chapter: ChapterConfig,
  groundYAt: (x: number, z: number) => number,
  sharedShadowTexture?: THREE.Texture
): FloatingFlowerInstance {
  const root = new THREE.Group();
  const basePosition = new THREE.Vector3(
    chapter.gardenPosition[0],
    groundYAt(chapter.gardenPosition[0], chapter.gardenPosition[2]) + 1.45,
    chapter.gardenPosition[2]
  );
  root.position.copy(basePosition);

  const headGroup = new THREE.Group();
  root.add(headGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const profile = getSpeciesMaterialProfile(chapter.species);
  const petalRoughnessMap = createPetalRoughnessMap(chapter.species);
  const petalBump = createPetalBumpTexture(chapter.species);
  const leafTex = createLeafTexture();
  disposables.push(petalRoughnessMap, petalBump, leafTex);

  const tierTextures = [0, 1, 2].map((tierIdx) => {
    const tex = createPetalTexture(
      chapter.petalColor,
      chapter.petalHighlight,
      chapter.centerColor,
      chapter.species,
      tierIdx
    );
    disposables.push(tex);
    return tex;
  });

  const ringSpecs = getSpeciesRingSpecs(chapter.species);
  const midRingCutoff = Math.max(1, Math.floor((ringSpecs.length - 1) * 0.5));
  const sssTint = profile.sssTint || chapter.petalHighlight;

  const petalRingMats = ringSpecs.map((_, ringIdx) => {
    const tierIdx =
      ringIdx === 0
        ? 0
        : ringIdx <= midRingCutoff && ringSpecs.length > 2
          ? 1
          : 2;
    const ringNorm =
      ringSpecs.length > 1 ? ringIdx / (ringSpecs.length - 1) : 1.0;

    const tint = new THREE.Color('#ffffff');
    if (ringNorm < 0.55) {
      const heartT = Math.pow(1 - ringNorm / 0.55, 1.25);
      tint.lerp(
        new THREE.Color(chapter.centerColor),
        profile.innerDepthTint * heartT
      );
    } else {
      const outerT = (ringNorm - 0.55) / 0.45;
      tint.lerp(
        new THREE.Color(chapter.petalHighlight),
        profile.outerHighlightTint * outerT
      );
    }

    const sheenColor = new THREE.Color(chapter.petalHighlight).lerp(
      new THREE.Color('#ffffff'),
      profile.sheenTintMix
    );
    const ringExposure = THREE.MathUtils.lerp(
      profile.innerExposure,
      profile.outerExposure,
      Math.pow(ringNorm, 0.88)
    );
    const ringRoughBias = profile.roughBias + (ringNorm - 0.35) * 0.035;
    const ringSheen = THREE.MathUtils.clamp(
      profile.sheen * (0.86 + ringNorm * 0.24),
      0,
      1
    );

    const mat = new THREE.MeshPhysicalMaterial({
      map: tierTextures[tierIdx],
      roughnessMap: petalRoughnessMap,
      bumpMap: petalBump,
      bumpScale: profile.bumpScale,
      color: tint,
      vertexColors: true,
      roughness: 1.0,
      metalness: 0.0,
      specularIntensity: profile.specularIntensity,
      envMapIntensity: profile.envMapIntensity,
      sheen: ringSheen,
      sheenRoughness: profile.sheenRoughness,
      sheenColor,
      emissive: new THREE.Color(chapter.petalColor),
      emissiveIntensity: 0.002,
    });

    applyBotanicalSubsurface(mat, {
      sssHex: sssTint,
      strength: profile.sssStrength,
      ringExposure,
      roughBias: ringRoughBias,
      sideContrast: profile.sideContrast,
      innerWarmth: profile.innerWarmth,
    });
    disposables.push(mat);
    return mat;
  });

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#304c3b'),
    roughness: 0.68,
    metalness: 0.02,
    sheen: 0.25,
    sheenColor: new THREE.Color('#6a8f78'),
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex,
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.42,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#8bb097'),
  });
  disposables.push(stemMat, leafMat);

  // 1. Curved tapered botanical stem + sculpted receptacle + sepals + species leaves
  const stemLeanX = chapter.gardenPosition[0] < 0 ? 0.07 : -0.07;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.28, 0),
    new THREE.Vector3(stemLeanX * 0.9, -0.82, 0.045),
    new THREE.Vector3(-stemLeanX * 0.45, -0.35, -0.025),
    new THREE.Vector3(0, 0.02, 0),
  ]);
  const stemGeo = createTaperedStemGeometry(stemCurve, 22, 0.056, 0.036, 10);
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  headGroup.add(stemMesh);
  disposables.push(stemGeo);

  const calyxGeo = createReceptacleGeometry(chapter.species);
  const calyxMesh = new THREE.Mesh(calyxGeo, stemMat);
  calyxMesh.castShadow = true;
  calyxMesh.receiveShadow = true;
  headGroup.add(calyxMesh);
  disposables.push(calyxGeo);

  // Volumetric sepals cradling beneath the receptacle (tulip & lily lack green calyx sepals)
  if (chapter.species !== 'tulip' && chapter.species !== 'lily') {
    const sepalGeo = createSculptedPetalGeometry({
      width: 0.15,
      height: 0.34,
      cupDepth: 0.04,
      curlTip: 0.14,
      pointedTip: 0.82,
      bellyPos: 0.34,
      baseWidthRatio: 0.35,
      thickness: 0.014,
      segU: 10,
      segV: 14,
      baseTint: 0.85,
      tipTint: 1.0,
    });
    disposables.push(sepalGeo);
    const sepalCount = chapter.species === 'rose' ? 5 : 6;
    const sepalY = chapter.species === 'dahlia' ? -0.02 : -0.012;
    const sepalR = chapter.species === 'dahlia' ? 0.088 : 0.096;
    for (let s = 0; s < sepalCount; s++) {
      const sepal = new THREE.Mesh(sepalGeo, stemMat);
      const angle = (s / sepalCount) * Math.PI * 2 + 0.3;
      sepal.position.set(
        Math.cos(angle) * sepalR,
        sepalY,
        Math.sin(angle) * sepalR
      );
      sepal.rotation.order = 'YXZ';
      sepal.rotation.y = -angle + Math.PI * 0.5;
      sepal.rotation.x = 1.54 + (s % 2) * 0.08;
      sepal.castShadow = true;
      headGroup.add(sepal);
    }
  }

  // Species-specific leaves along stem
  const species = chapter.species;
  const leafGeo =
    species === 'tulip'
      ? createSculptedLeafGeometry({
          length: 1.24,
          width: 0.36,
          archDepth: 0.16,
          foldDepth: 0.075,
          thickness: 0.018,
          serration: 0,
          segU: 12,
          segV: 22,
          seed: 1.7,
        })
      : species === 'lily'
        ? createSculptedLeafGeometry({
            length: 0.56,
            width: 0.15,
            archDepth: 0.14,
            foldDepth: 0.028,
            thickness: 0.014,
            serration: 0,
            segU: 10,
            segV: 18,
            seed: 2.9,
          })
        : createSculptedLeafGeometry({
            length: 0.66,
            width: 0.31,
            archDepth: 0.15,
            foldDepth: 0.048,
            thickness: 0.015,
            serration: species === 'rose' || species === 'dahlia' ? 0.038 : 0.012,
            segU: 12,
            segV: 20,
            seed: 4.1,
          });
  disposables.push(leafGeo);

  const leafConfigs =
    species === 'tulip'
      ? [
          { y: -1.12, rotY: 0.35, tilt: 0.32, scale: 1.04 },
          { y: -0.96, rotY: Math.PI + 0.3, tilt: 0.38, scale: 0.94 },
          { y: -0.82, rotY: 1.9, tilt: 0.42, scale: 0.82 },
        ]
      : species === 'lily'
        ? [
            { y: -0.86, rotY: 0.2, tilt: 0.92, scale: 0.92 },
            { y: -0.84, rotY: 2.3, tilt: 0.96, scale: 0.95 },
            { y: -0.82, rotY: 4.4, tilt: 0.9, scale: 0.9 },
            { y: -0.48, rotY: 1.25, tilt: 0.86, scale: 0.84 },
            { y: -0.46, rotY: 3.35, tilt: 0.88, scale: 0.86 },
            { y: -0.45, rotY: 5.45, tilt: 0.84, scale: 0.82 },
          ]
        : [
            { y: -0.82, rotY: 0.42, tilt: 0.96, scale: 1.04 },
            { y: -0.58, rotY: 2.55, tilt: 0.9, scale: 0.94 },
            { y: -0.42, rotY: 4.55, tilt: 0.86, scale: 0.86 },
          ];

  leafConfigs.forEach((lc) => {
    const tStem = THREE.MathUtils.clamp((lc.y + 1.28) / 1.3, 0.05, 0.95);
    const attachPt = stemCurve.getPointAt(tStem);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.copy(attachPt);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = lc.rotY;
    leaf.rotation.x = lc.tilt;
    leaf.scale.setScalar(lc.scale);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    headGroup.add(leaf);
  });

  // 2. Species-authentic stamen / pistil center
  const centerGroup = buildSpeciesCenter(
    species,
    chapter.centerColor,
    stemMat,
    disposables
  );
  headGroup.add(centerGroup);

  // 3. Species-specific layered volumetric 3D petals with per-petal individuality
  const { innerVariants, outerVariants } = createSpeciesPetalBank(species, disposables);
  const petalRigs: PetalRig[] = [];
  const bloomGroup = new THREE.Group();
  bloomGroup.position.y = 0.065;
  headGroup.add(bloomGroup);

  ringSpecs.forEach((ring, ringIdx) => {
    const variants = ring.layerRole === 'inner' ? innerVariants : outerVariants;
    const mat = petalRingMats[ringIdx];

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

      const pivot = new THREE.Group();
      pivot.position.set(
        Math.cos(angle) * radiusJitter,
        ring.yOffset + rScaleY * 0.0035,
        Math.sin(angle) * radiusJitter
      );
      pivot.rotation.order = 'YXZ';
      pivot.rotation.y = -angle + Math.PI * 0.5;

      const geoIdx = (i + ringIdx * 2) % variants.length;
      const mesh = new THREE.Mesh(variants[geoIdx], mat);
      const scaleW = ring.scale * (1 + rScaleX * 0.048);
      const scaleH = ring.scale * (1 + rScaleY * 0.045);
      mesh.scale.set(scaleW, scaleH, ring.scale);
      mesh.rotation.z = rRoll * 0.038;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
      bloomGroup.add(pivot);

      petalRigs.push({
        pivot,
        mesh,
        closedTilt: ring.closedTilt + rTilt * 0.018,
        openTilt: ring.openTilt + rTilt * 0.026,
        closedSpin: ring.closedSpin + rRoll * 0.018,
        openSpin: ring.openSpin + rRoll * 0.022,
        closedRoll: ring.openRoll ? 0.04 : 0,
        openRoll: ring.openRoll ?? 0,
        ringDelay: THREE.MathUtils.clamp(ring.ringDelay + rDelay * 0.02, 0, 0.68),
      });
    }
  });

  // 4. Soft dynamic ground-projected contact shadow mesh
  const shadowTex = sharedShadowTexture ?? createContactShadowTexture();
  if (!sharedShadowTexture) disposables.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(
    basePosition.x,
    groundYAt(basePosition.x, basePosition.z) + 0.03,
    basePosition.z
  );
  disposables.push(shadowGeo, shadowMat);

  let currentBloom = 0.08;
  const setBloom = (rawBloom: number) => {
    currentBloom = THREE.MathUtils.clamp(rawBloom, 0, 1);
    for (let i = 0; i < petalRigs.length; i++) {
      const rig = petalRigs[i];
      const localT = THREE.MathUtils.clamp(
        (currentBloom - rig.ringDelay) / Math.max(0.2, 1 - rig.ringDelay),
        0,
        1
      );
      const eased = localT * localT * (3 - 2 * localT);
      rig.pivot.rotation.x = THREE.MathUtils.lerp(
        rig.closedTilt,
        rig.openTilt,
        eased
      );
      rig.pivot.rotation.z = THREE.MathUtils.lerp(
        rig.closedSpin,
        rig.openSpin,
        eased
      );
      if (rig.openRoll !== 0) {
        rig.mesh.rotation.y = THREE.MathUtils.lerp(
          rig.closedRoll,
          rig.openRoll,
          eased
        );
      }
    }
    const centerScale = 0.45 + 0.55 * currentBloom;
    centerGroup.scale.setScalar(centerScale);
  };

  setBloom(0.12);

  const updateFloat = (
    elapsed: number,
    parallaxX: number,
    parallaxY: number,
    bouquetBlend: number
  ) => {
    const fc = chapter.floatConfig;
    const t = elapsed * fc.bobSpeed + fc.phaseOffset;
    const bobOffset =
      Math.sin(t) * fc.bobAmplitude * (1 - bouquetBlend * 0.65);

    if (bouquetBlend <= 0.001) {
      root.position.y = basePosition.y + bobOffset;
      headGroup.rotation.y = elapsed * fc.spinSpeed + parallaxX * 0.14;
      headGroup.rotation.x =
        Math.sin(t * 0.7) * fc.tiltAmount + parallaxY * 0.08;
      headGroup.rotation.z =
        Math.cos(t * 0.6) * fc.tiltAmount * 0.8 - parallaxX * 0.06;
    }

    // Dynamic soft snow shadow adapts smoothly to elevation & bloom spread
    shadowMesh.position.x = root.position.x;
    shadowMesh.position.z = root.position.z;
    shadowMesh.position.y =
      groundYAt(root.position.x, root.position.z) + 0.03;

    const heightAboveSnow = Math.max(
      0.35,
      root.position.y - shadowMesh.position.y
    );
    const falloff = computeShadowFalloff(heightAboveSnow, bouquetBlend);
    const bloomSpread = 0.92 + currentBloom * 0.18;
    shadowMesh.scale.setScalar(falloff.scale * bloomSpread);
    shadowMat.opacity = falloff.opacity;
  };

  return {
    id: chapter.id,
    species: chapter.species,
    root,
    headGroup,
    shadowMesh,
    basePosition,
    floatConfig: chapter.floatConfig,
    setBloom,
    updateFloat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
