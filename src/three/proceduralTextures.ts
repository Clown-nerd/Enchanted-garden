import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, 'rgba(255, 248, 232, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 235, 195, 0.32)');
  grad.addColorStop(1, 'rgba(255, 235, 195, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  // Multi-stop Gaussian-like falloff so shadows look soft on snow without circular edges
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 122);
  grad.addColorStop(0.0, 'rgba(13, 27, 48, 0.44)');
  grad.addColorStop(0.22, 'rgba(15, 31, 54, 0.31)');
  grad.addColorStop(0.46, 'rgba(18, 36, 62, 0.16)');
  grad.addColorStop(0.72, 'rgba(21, 42, 70, 0.05)');
  grad.addColorStop(0.92, 'rgba(24, 46, 76, 0.01)');
  grad.addColorStop(1.0, 'rgba(24, 46, 76, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.6 + Math.random() * 2.2;
    const v = Math.floor(105 + Math.random() * 75);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

export function createWoodTextures(baseHex = '#3f291c'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [cCanvas, cCtx] = makeCanvas(256);
  const [bCanvas, bCtx] = makeCanvas(256);

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.09) * 8 + Math.cos(y * 0.23) * 4;
    const shade = Math.floor(wave + (Math.random() - 0.5) * 18);
    cCtx.strokeStyle =
      shade > 0 ? 'rgba(92, 62, 42, 0.38)' : 'rgba(24, 14, 9, 0.42)';
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.bezierCurveTo(85, y + wave * 0.3, 170, y - wave * 0.3, 256, y);
    cCtx.stroke();

    const bv = Math.max(40, Math.min(220, 128 + shade * 2));
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(85, y + wave * 0.3, 170, y - wave * 0.3, 256, y);
    bCtx.stroke();
  }

  // Plank seams
  for (const py of [64, 128, 192]) {
    cCtx.fillStyle = 'rgba(14, 8, 5, 0.72)';
    cCtx.fillRect(0, py - 1, 256, 3);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, py - 1, 256, 3);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createBarkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  ctx.fillStyle = '#312926';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * 128;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(220, 228, 234, 0.16)' : 'rgba(18, 14, 13, 0.52)';
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 10, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function mixRgbCss(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return alpha >= 1
    ? `rgb(${r},${g},${b})`
    : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

export function createPetalTexture(
  baseHex: string,
  highlightHex: string,
  centerHex: string,
  species = 'rose',
  variantIndex = 0
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  const rand = mulberry32(hashSeed(`${species}-${variantIndex}-petal-v2`));

  // Variant tonal shift: 0 = inner heart (warmer/deeper), 1 = mid cup, 2 = outer guard (softer margin)
  const depthBias = variantIndex === 0 ? 0.2 : variantIndex === 1 ? 0.03 : -0.07;

  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  if (species === 'lily') {
    grad.addColorStop(0, '#bccd7d');
    grad.addColorStop(0.14, '#e5ecd0');
    grad.addColorStop(0.36, baseHex);
    grad.addColorStop(0.84, baseHex);
    grad.addColorStop(1, '#fffdfb');
  } else if (species === 'tulip') {
    grad.addColorStop(0, '#d9a54a');
    grad.addColorStop(0.09, mixRgbCss(baseHex, '#8c2238', 0.34 + depthBias * 0.6));
    grad.addColorStop(0.32, mixRgbCss(baseHex, '#ad324a', 0.22 + depthBias * 0.4));
    grad.addColorStop(0.72, baseHex);
    grad.addColorStop(0.92, mixRgbCss(baseHex, highlightHex, 0.26));
    grad.addColorStop(1, mixRgbCss(baseHex, highlightHex, 0.48));
  } else if (species === 'ranunculus') {
    grad.addColorStop(0, mixRgbCss(baseHex, centerHex, 0.72 + depthBias * 0.7));
    grad.addColorStop(0.24, mixRgbCss(baseHex, centerHex, 0.34 + depthBias * 0.5));
    grad.addColorStop(0.68, baseHex);
    grad.addColorStop(0.9, mixRgbCss(baseHex, highlightHex, 0.46));
    grad.addColorStop(1, mixRgbCss(baseHex, highlightHex, 0.74));
  } else if (species === 'peony') {
    grad.addColorStop(0, mixRgbCss(baseHex, '#af5068', 0.56 + depthBias * 0.7));
    grad.addColorStop(0.26, mixRgbCss(baseHex, '#cb7287', 0.26 + depthBias * 0.45));
    grad.addColorStop(0.74, baseHex);
    grad.addColorStop(1, mixRgbCss(baseHex, highlightHex, 0.62));
  } else if (species === 'dahlia') {
    grad.addColorStop(0, mixRgbCss(baseHex, '#9b4862', 0.54 + depthBias * 0.65));
    grad.addColorStop(0.24, baseHex);
    grad.addColorStop(0.72, mixRgbCss(baseHex, highlightHex, 0.32));
    grad.addColorStop(1, mixRgbCss(baseHex, highlightHex, 0.58));
  } else {
    // Rose: warm coral-tea basal heart transitioning into blush porcelain margins
    grad.addColorStop(0, mixRgbCss(baseHex, '#c25e74', 0.58 + depthBias * 0.7));
    grad.addColorStop(0.25, mixRgbCss(baseHex, centerHex, 0.44 + depthBias * 0.6));
    grad.addColorStop(0.72, baseHex);
    grad.addColorStop(1, mixRgbCss(baseHex, highlightHex, 0.6));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic multi-scale watercolor pigment clouds (breaks flat uniform CAD gradients)
  for (let i = 0; i < 24; i++) {
    const cx = 48 + rand() * 416;
    const cy = 28 + rand() * 456;
    const rx = 38 + rand() * 96;
    const mGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    const warm = rand() > 0.45;
    mGrad.addColorStop(
      0,
      warm
        ? mixRgbCss(baseHex, highlightHex, 0.48, 0.062)
        : mixRgbCss(baseHex, '#773448', 0.38, 0.05)
    );
    mGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mGrad;
    ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
  }

  // Soft lateral rim translucency brighten near margins
  const edgeWash = ctx.createLinearGradient(0, 0, 512, 0);
  edgeWash.addColorStop(0, 'rgba(255, 250, 248, 0.16)');
  edgeWash.addColorStop(0.2, 'rgba(255, 250, 248, 0)');
  edgeWash.addColorStop(0.8, 'rgba(255, 250, 248, 0)');
  edgeWash.addColorStop(1, 'rgba(255, 250, 248, 0.16)');
  ctx.fillStyle = edgeWash;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle guard-petal outer-rim blush whisper on Rose & Peony
  if ((species === 'rose' || species === 'peony') && variantIndex >= 2) {
    const rimBlush = ctx.createLinearGradient(0, 0, 0, 96);
    rimBlush.addColorStop(0, mixRgbCss(baseHex, centerHex, 0.35, 0.14));
    rimBlush.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rimBlush;
    ctx.fillRect(0, 0, 512, 96);
  }

  // Lily botanical lime-gold nectar keel + median blush + well-defined cinnamon-burgundy papillae spots
  if (species === 'lily') {
    const nectarKeel = ctx.createLinearGradient(256, 512, 256, 175);
    nectarKeel.addColorStop(0, 'rgba(178, 198, 96, 0.56)');
    nectarKeel.addColorStop(0.32, 'rgba(218, 224, 154, 0.32)');
    nectarKeel.addColorStop(0.62, 'rgba(222, 166, 174, 0.18)');
    nectarKeel.addColorStop(1, 'rgba(222, 166, 174, 0)');
    ctx.fillStyle = nectarKeel;
    ctx.beginPath();
    ctx.ellipse(256, 368, 42, 175, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central raised nectar groove highlight
    const groove = ctx.createLinearGradient(256, 505, 256, 190);
    groove.addColorStop(0, 'rgba(154, 178, 76, 0.52)');
    groove.addColorStop(0.55, 'rgba(205, 214, 146, 0.22)');
    groove.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = groove;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(256, 510);
    ctx.lineTo(256, 195);
    ctx.stroke();

    // Organic burgundy-cinnamon papillae spots along the lower-mid throat
    for (let i = 0; i < 64; i++) {
      const distNorm = Math.pow(rand(), 0.72);
      const spread = 8 + distNorm * 62;
      const lx = 256 + (rand() > 0.5 ? 1 : -1) * spread * (0.2 + rand() * 0.85);
      const ly = 215 + rand() * 205;
      const rx = 1.5 + rand() * 2.2;
      const ry = rx * (1.25 + rand() * 0.9);
      const rot = (rand() - 0.5) * 0.45;
      // Soft halo
      ctx.fillStyle = `rgba(176, 94, 92, ${(0.18 + rand() * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, rx * 1.65, ry * 1.65, rot, 0, Math.PI * 2);
      ctx.fill();
      // Crisp papilla core
      ctx.fillStyle = `rgba(124, 38, 46, ${(0.42 + rand() * 0.28).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tulip feathered nectar flame + longitudinal satin striations
  if (species === 'tulip') {
    for (let i = -6; i <= 6; i++) {
      const fx = 256 + i * 15 + (rand() - 0.5) * 7;
      const fh = 105 + (1 - Math.abs(i) / 7) * 62 + rand() * 26;
      const flame = ctx.createLinearGradient(fx, 512, fx, 512 - fh);
      flame.addColorStop(0, 'rgba(242, 204, 110, 0.5)');
      flame.addColorStop(0.45, 'rgba(182, 66, 78, 0.22)');
      flame.addColorStop(1, 'rgba(182, 66, 78, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(fx, 512 - fh * 0.42, 13, fh * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate longitudinal silky pigment streaks breaking up uniform coral sheen
    for (let s = 0; s < 58; s++) {
      const sx = 32 + rand() * 448;
      const sy0 = 180 + rand() * 280;
      const sy1 = 24 + rand() * 140;
      const warm = rand() > 0.48;
      ctx.strokeStyle = warm
        ? `rgba(246, 178, 184, ${(0.045 + rand() * 0.04).toFixed(3)})`
        : `rgba(136, 36, 56, ${(0.04 + rand() * 0.04).toFixed(3)})`;
      ctx.lineWidth = 1.0 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy0);
      ctx.quadraticCurveTo(sx + (sx - 256) * 0.12, (sy0 + sy1) * 0.5, sx + (sx - 256) * 0.22, sy1);
      ctx.stroke();
    }
  }

  // Dahlia sunlit mid-keel highlight along semi-quilled central ridge
  if (species === 'dahlia') {
    const keelGlow = ctx.createLinearGradient(256, 480, 256, 30);
    keelGlow.addColorStop(0, 'rgba(165, 82, 102, 0.16)');
    keelGlow.addColorStop(0.55, 'rgba(255, 224, 182, 0.14)');
    keelGlow.addColorStop(1, 'rgba(255, 240, 214, 0.22)');
    ctx.fillStyle = keelGlow;
    ctx.beginPath();
    ctx.ellipse(256, 260, 28, 220, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine organic bifurcating veins: soft recessed pigment channel + subtle light capillary,
  // fading out smoothly toward tips so veins never read as hard painted stripes
  const veinCount = species === 'tulip' || species === 'lily' ? 10 : 12;
  const shadowVeinRgb =
    species === 'lily'
      ? mixRgbCss('#b8c298', '#c88d9a', 0.35, 0.11)
      : species === 'tulip'
        ? mixRgbCss(baseHex, '#5e1424', 0.65, 0.125)
        : mixRgbCss(baseHex, centerHex, 0.55, 0.085);

  for (let i = -veinCount; i <= veinCount; i++) {
    const norm = i / veinCount;
    const startX = 256 + norm * 52 + (rand() - 0.5) * 4;
    const ctrl1X = 256 + norm * 94 + (rand() - 0.5) * 12;
    const midX = 256 + norm * 168 + (rand() - 0.5) * 16;
    const endX = 256 + norm * 256 + (rand() - 0.5) * 20;
    const endY = 22 + Math.abs(norm) * 62 + rand() * 18;

    const fade = 1 - Math.abs(norm) * 0.42;
    const veinGrad = ctx.createLinearGradient(startX, 512, endX, endY);
    veinGrad.addColorStop(0, shadowVeinRgb);
    veinGrad.addColorStop(0.55, shadowVeinRgb);
    veinGrad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = veinGrad;
    ctx.globalAlpha = i === 0 ? 1.0 : fade;
    ctx.lineWidth = i === 0 ? 2.1 : 1.15;
    ctx.beginPath();
    ctx.moveTo(startX, 512);
    ctx.bezierCurveTo(ctrl1X, 368, midX, 198, endX, endY);
    ctx.stroke();

    // Fine luminous micro-bevel highlight capillary beside main veins
    const hiAlpha = i === 0 ? 0.068 : 0.044 * fade;
    const hiGrad = ctx.createLinearGradient(startX, 500, endX, endY);
    hiGrad.addColorStop(0, `rgba(255, 250, 246, ${hiAlpha.toFixed(3)})`);
    hiGrad.addColorStop(0.65, `rgba(255, 250, 246, ${(hiAlpha * 0.7).toFixed(3)})`);
    hiGrad.addColorStop(1, 'rgba(255, 250, 246, 0)');
    ctx.strokeStyle = hiGrad;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(startX + 0.9, 510);
    ctx.bezierCurveTo(ctrl1X + 0.9, 368, midX + 0.9, 198, endX + 0.9, endY);
    ctx.stroke();

    // Secondary organic forks curving outward toward upper margins
    if (Math.abs(norm) > 0.08 && Math.abs(norm) < 0.86) {
      const forkY = 205 + rand() * 120;
      const forkX = 256 + norm * (140 + (320 - forkY) * 0.25);
      const side = Math.sign(norm);
      const fxEnd = forkX + side * (44 + rand() * 26);
      const fyEnd = Math.max(26, forkY - 148);
      const fGrad = ctx.createLinearGradient(forkX, forkY, fxEnd, fyEnd);
      fGrad.addColorStop(0, shadowVeinRgb);
      fGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = fGrad;
      ctx.lineWidth = 0.78;
      ctx.beginPath();
      ctx.moveTo(forkX, forkY);
      ctx.quadraticCurveTo(forkX + side * 24, forkY - 64, fxEnd, fyEnd);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  // Species-tailored epidermal micro-cells / cuticle striations
  const isStreaky = species === 'tulip' || species === 'lily' || species === 'dahlia';
  const cellCount = isStreaky ? 1200 : 1450;
  for (let i = 0; i < cellCount; i++) {
    const light = rand() > 0.46;
    ctx.fillStyle = light
      ? 'rgba(255, 250, 246, 0.028)'
      : 'rgba(84, 40, 56, 0.021)';
    const w = isStreaky ? 1.0 : 1.4;
    const h = isStreaky ? 7 + rand() * 9 : 3.2 + rand() * 4.2;
    ctx.fillRect(rand() * 512, rand() * 512, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPetalRoughnessMap(
  speciesOrWaxy: string | boolean = 'rose'
): THREE.CanvasTexture {
  const species =
    typeof speciesOrWaxy === 'string'
      ? speciesOrWaxy
      : speciesOrWaxy
        ? 'tulip'
        : 'rose';
  const [canvas, ctx] = makeCanvas(256);
  const rand = mulberry32(hashSeed(`${species}-rough-v2`));

  // Species-calibrated epidermal roughness (0..255 -> 0..1 linear roughness)
  const profile: Record<
    string,
    { mid: number; edge: number; base: number; streak: number; jitter: number }
  > = {
    rose: { mid: 188, edge: 228, base: 168, streak: 10, jitter: 22 },
    peony: { mid: 172, edge: 218, base: 158, streak: 14, jitter: 20 },
    tulip: { mid: 148, edge: 196, base: 138, streak: 24, jitter: 16 },
    lily: { mid: 134, edge: 188, base: 124, streak: 18, jitter: 15 },
    ranunculus: { mid: 166, edge: 214, base: 154, streak: 14, jitter: 18 },
    dahlia: { mid: 178, edge: 222, base: 162, streak: 18, jitter: 20 },
  };
  const cfg = profile[species] ?? profile.rose;

  const baseGrad = ctx.createLinearGradient(0, 256, 0, 0);
  baseGrad.addColorStop(0, `rgb(${cfg.base},${cfg.base},${cfg.base})`);
  baseGrad.addColorStop(0.35, `rgb(${cfg.mid},${cfg.mid},${cfg.mid})`);
  baseGrad.addColorStop(1, `rgb(${cfg.edge},${cfg.edge},${cfg.edge})`);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft lateral matte gradient toward thin rims
  const rimGrad = ctx.createLinearGradient(0, 0, 256, 0);
  rimGrad.addColorStop(0, `rgba(${cfg.edge},${cfg.edge},${cfg.edge},0.88)`);
  rimGrad.addColorStop(0.24, `rgba(${cfg.mid},${cfg.mid},${cfg.mid},0)`);
  rimGrad.addColorStop(0.76, `rgba(${cfg.mid},${cfg.mid},${cfg.mid},0)`);
  rimGrad.addColorStop(1, `rgba(${cfg.edge},${cfg.edge},${cfg.edge},0.88)`);
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Longitudinal cuticle streaks & subtle smooth vein channels
  for (let i = -9; i <= 9; i++) {
    const norm = i / 9;
    const smoothV = Math.max(95, cfg.mid - 20);
    ctx.strokeStyle = `rgba(${smoothV},${smoothV},${smoothV},0.28)`;
    ctx.lineWidth = i === 0 ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(128 + norm * 26, 256);
    ctx.bezierCurveTo(
      128 + norm * 48,
      180,
      128 + norm * 86,
      96,
      128 + norm * 124,
      12
    );
    ctx.stroke();
  }

  for (let i = 0; i < 42; i++) {
    const x = 16 + rand() * 224;
    const shade = Math.max(95, Math.min(242, Math.round(cfg.mid + (rand() - 0.5) * cfg.streak * 2)));
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.24)`;
    ctx.lineWidth = 1.0 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + (x - 128) * 0.25, 16);
    ctx.stroke();
  }

  // Lily throat papillae zone is slightly more matte than smooth waxy blade
  if (species === 'lily') {
    const throatPatch = ctx.createRadialGradient(128, 168, 6, 128, 168, 56);
    throatPatch.addColorStop(0, 'rgba(196,196,196,0.45)');
    throatPatch.addColorStop(1, 'rgba(196,196,196,0)');
    ctx.fillStyle = throatPatch;
    ctx.fillRect(64, 104, 128, 128);
  }

  for (let i = 0; i < 1050; i++) {
    const shade = Math.max(
      90,
      Math.min(245, Math.round(cfg.mid + (rand() - 0.5) * cfg.jitter * 2))
    );
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.34)`;
    ctx.fillRect(rand() * 256, rand() * 256, 1.1, 5 + rand() * 7);
  }

  // Roughness map stays in linear NoColorSpace
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createPetalBumpTexture(species = 'rose'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const rand = mulberry32(hashSeed(`${species}-bump-v2`));
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  const veinIntensity =
    species === 'lily' || species === 'dahlia'
      ? 0.34
      : species === 'peony' || species === 'ranunculus'
        ? 0.26
        : 0.22;

  for (let i = -10; i <= 10; i++) {
    const norm = i / 10;
    const x0 = 128 + norm * 26;
    const x1 = 128 + norm * 48;
    const x2 = 128 + norm * 86;
    const x3 = 128 + norm * 124;

    // Subtle recessed groove flanking a gentle raised vein ridge
    const grooveGrad = ctx.createLinearGradient(x0, 256, x3, 14);
    grooveGrad.addColorStop(0, `rgba(92,92,92,${(veinIntensity * 0.8).toFixed(2)})`);
    grooveGrad.addColorStop(0.65, `rgba(98,98,98,${(veinIntensity * 0.55).toFixed(2)})`);
    grooveGrad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.strokeStyle = grooveGrad;
    ctx.lineWidth = i === 0 ? 3.2 : 1.9;
    ctx.beginPath();
    ctx.moveTo(x0, 256);
    ctx.bezierCurveTo(x1, 180, x2, 96, x3, 14);
    ctx.stroke();

    const ridgeGrad = ctx.createLinearGradient(x0, 256, x3, 14);
    ridgeGrad.addColorStop(0, `rgba(176,176,176,${veinIntensity.toFixed(2)})`);
    ridgeGrad.addColorStop(0.65, `rgba(168,168,168,${(veinIntensity * 0.7).toFixed(2)})`);
    ridgeGrad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.strokeStyle = ridgeGrad;
    ctx.lineWidth = i === 0 ? 2.0 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.8, 256);
    ctx.bezierCurveTo(x1 + 0.8, 180, x2 + 0.8, 96, x3 + 0.8, 14);
    ctx.stroke();
  }

  // Species micro-relief grain: longitudinal cuticle striations for tulip/lily/dahlia, soft velvet cells for rose/peony
  const isStreaky = species === 'tulip' || species === 'lily' || species === 'dahlia';
  for (let i = 0; i < 950; i++) {
    const shade = Math.floor(114 + rand() * 30);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(
      rand() * 256,
      rand() * 256,
      isStreaky ? 0.9 : 1.2,
      isStreaky ? 7 + rand() * 7 : 3 + rand() * 3.5
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  // Data map stays in linear space
  return tex;
}

export function createLeafTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#233b2d');
  grad.addColorStop(0.5, '#2d4a3a');
  grad.addColorStop(1, '#3d614c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Central midrib
  ctx.strokeStyle = 'rgba(154, 188, 158, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.lineTo(128, 10);
  ctx.stroke();

  // Lateral veins
  ctx.strokeStyle = 'rgba(136, 174, 144, 0.25)';
  ctx.lineWidth = 1.4;
  for (let y = 220; y >= 40; y -= 24) {
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(84, y - 14, 34, y - 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(172, y - 14, 222, y - 34);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParchmentTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#fbf4e4');
  grad.addColorStop(0.5, '#f4e8cf');
  grad.addColorStop(1, '#ead7b5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Faint handwritten ink lines on the rising 3D letter
  ctx.strokeStyle = 'rgba(78, 56, 38, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 48; y <= 200; y += 22) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(190 + Math.sin(y) * 28, y);
    ctx.stroke();
  }

  // Gold wax seal emblem
  ctx.fillStyle = '#c84b62';
  ctx.beginPath();
  ctx.arc(128, 218, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4c878';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
