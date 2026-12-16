import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GARDEN_CONFIG } from '../config';
import { qualityManager, type QualityMode } from '../utils/qualityManager';
import { buildLoveCompanions, type LoveCompanionsHandle } from './loveCompanions';
import {
  buildProceduralFlower,
  type FloatingFlowerInstance,
} from './proceduralFlowers';
import { createContactShadowTexture, createSoftGlowTexture } from './proceduralTextures';
import { buildTreasureChest, type TreasureChestHandle } from './treasureChest';
import {
  buildWinterEnvironment,
  groundHeightAt,
} from './winterEnvironment';

export interface GardenCanvasProps {
  scrollProgress: number;
  entered: boolean;
  motionTilt: { x: number; y: number };
  reducedMotion: boolean;
  clearingActive: boolean;
  chestReadyToOpen: boolean;
  chestOpenRequested: boolean;
  externalBlowImpulse: { seq: number; strength: number };
  qualityMode: QualityMode;
  onChestProgress: (progress: number) => void;
  onChestTapped: () => void;
  onWebGLUnsupported: () => void;
}

// Module-level pre-allocated scratch math objects (zero GC inside tick loop)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 1.8, -8);
const _bouquetFlowerTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

// Bouquet layout offsets so all 6 flowers interlock naturally into one arrangement
const BOUQUET_OFFSETS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
}> = [
  { pos: [0.0, 0.42, 0.08], rot: [0.15, 0.0, 0.0] },
  { pos: [-0.52, 0.16, 0.22], rot: [0.22, 0.3, 0.36] },
  { pos: [0.52, 0.18, 0.2], rot: [0.2, -0.35, -0.34] },
  { pos: [-0.34, 0.3, -0.26], rot: [-0.18, 0.4, 0.24] },
  { pos: [0.36, 0.28, -0.24], rot: [-0.16, -0.45, -0.25] },
  { pos: [0.02, -0.1, 0.44], rot: [0.42, 0.1, -0.04] },
];

function computeCameraWaypoint(
  progress: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3
) {
  // Piecewise smooth story waypoints across the continuous winter garden
  const waypoints: Array<{
    p: number;
    pos: [number, number, number];
    look: [number, number, number];
  }> = [
    // 0.00: Standing at the entrance of the snowy rose archway
    { p: 0.0, pos: [0, 1.75, 6.4], look: [0, 1.7, -10] },
    // 0.10: Stepping through the archway into the vast winter garden
    { p: 0.1, pos: [0, 2.1, -11.5], look: [0, 2.0, -35] },
    // 0.19: Chapter 1 - July Rose (x = -3.4, z = -24)
    { p: 0.19, pos: [-1.1, 2.25, -20.2], look: [-3.4, 1.75, -24] },
    // 0.29: Chapter 2 - August Peony (x = 3.6, z = -34)
    { p: 0.29, pos: [1.3, 2.3, -30.2], look: [3.6, 1.8, -34] },
    // 0.40: Chapter 3 - September Tulip (x = -3.8, z = -45)
    { p: 0.4, pos: [-1.4, 2.35, -41.2], look: [-3.8, 1.85, -45] },
    // 0.51: Chapter 4 - October Lily (x = 3.4, z = -56)
    { p: 0.51, pos: [1.1, 2.35, -52.2], look: [3.4, 1.85, -56] },
    // 0.62: Chapter 5 - November Ranunculus (x = -3.2, z = -67)
    { p: 0.62, pos: [-1.0, 2.3, -63.2], look: [-3.2, 1.8, -67] },
    // 0.73: Chapter 6 - December Dahlia (x = 2.8, z = -78)
    { p: 0.73, pos: [0.8, 2.35, -74.2], look: [2.8, 1.8, -78] },
    // 0.83: Bouquet Convergence (center at [0, 2.35, -88])
    { p: 0.83, pos: [0, 2.65, -83.4], look: [0, 2.35, -88] },
    // 0.92: Hidden Treasure Chest Clearing (chest at [0, y, -96])
    { p: 0.92, pos: [0, 2.35, -92.1], look: [0, 0.95, -96] },
    // 1.00: Christmas Finale framing chest + floating bouquet + aurora garden
    { p: 1.0, pos: [0, 2.95, -81.8], look: [0, 2.35, -92] },
  ];

  let seg = 0;
  while (seg < waypoints.length - 2 && progress > waypoints[seg + 1].p) {
    seg++;
  }
  const a = waypoints[seg];
  const b = waypoints[seg + 1];
  const rawT = THREE.MathUtils.clamp((progress - a.p) / (b.p - a.p), 0, 1);
  const t = rawT * rawT * (3 - 2 * rawT);

  outPos.set(
    THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
    THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
    THREE.MathUtils.lerp(a.pos[2], b.pos[2], t)
  );
  outLook.set(
    THREE.MathUtils.lerp(a.look[0], b.look[0], t),
    THREE.MathUtils.lerp(a.look[1], b.look[1], t),
    THREE.MathUtils.lerp(a.look[2], b.look[2], t)
  );
}

export const GardenCanvas: React.FC<GardenCanvasProps> = ({
  scrollProgress,
  entered,
  motionTilt,
  reducedMotion,
  clearingActive,
  chestReadyToOpen,
  chestOpenRequested,
  externalBlowImpulse,
  onChestProgress,
  onChestTapped,
  onWebGLUnsupported,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // Latest reactive props stored in refs so WebGL mounts once and never resets
  const stateRef = useRef({
    scrollProgress,
    entered,
    motionTilt,
    reducedMotion,
    clearingActive,
    chestReadyToOpen,
    chestOpenRequested,
  });
  stateRef.current = {
    scrollProgress,
    entered,
    motionTilt,
    reducedMotion,
    clearingActive,
    chestReadyToOpen,
    chestOpenRequested,
  };

  const callbacksRef = useRef({
    onChestProgress,
    onChestTapped,
    onWebGLUnsupported,
  });
  callbacksRef.current = {
    onChestProgress,
    onChestTapped,
    onWebGLUnsupported,
  };

  const chestRef = useRef<TreasureChestHandle | null>(null);
  const lastBlowSeqRef = useRef(0);

  // Forward microphone breath bursts directly to the 3D chest snow-scattering engine
  useEffect(() => {
    if (
      externalBlowImpulse.seq > lastBlowSeqRef.current &&
      chestRef.current
    ) {
      lastBlowSeqRef.current = externalBlowImpulse.seq;
      const dir = (Math.random() - 0.5) * 2;
      const pct = chestRef.current.scatterAt(dir, externalBlowImpulse.strength);
      callbacksRef.current.onChestProgress(pct);
    }
  }, [externalBlowImpulse]);

  // Trigger chest physical opening when requested by UI or 3D tap
  useEffect(() => {
    if (chestOpenRequested && chestRef.current && !chestRef.current.isOpened()) {
      chestRef.current.triggerOpen();
    }
  }, [chestOpenRequested]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL guard per Three.js skill guidelines
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebGLUnsupported();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgArchway = new THREE.Color('#243831'); // Warm evergreen archway mist
    const bgMidnight = new THREE.Color('#172B25'); // Midnight evergreen winter garden sky
    const currentBg = bgArchway.clone();
    scene.background = currentBg;
    scene.fog = new THREE.FogExp2('#243831', 0.022);

    // Mandatory studio environment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const isMobile = window.innerWidth < 768;
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 58 : 48,
      container.clientWidth / container.clientHeight,
      0.1,
      190
    );
    camera.position.set(0, 1.75, 6.4);
    camera.lookAt(0, 1.7, -10);

    // 3-Point Lighting Rig (Warm golden sun key + Evergreen hemisphere + Warm rim)
    const hemiLight = new THREE.HemisphereLight('#d9b66f', '#172B25', 0.95);
    scene.add(hemiLight);

    const previewParams = new URLSearchParams(window.location.search);
    const previewMode = previewParams.get('botanical-preview');
    const previewView = previewParams.get('view');
    const previewBloomRaw = Number(previewParams.get('bloom'));
    const previewBloom =
      previewParams.has('bloom') && Number.isFinite(previewBloomRaw)
        ? THREE.MathUtils.clamp(previewBloomRaw, 0, 1)
        : 1.0;

    const keyLight = new THREE.DirectionalLight('#ffeaac', 1.7);
    keyLight.position.set(10, 20, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isMobile ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isMobile ? 1024 : 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight('#53bcad', 0.5);
    rimLight.position.set(-14, 12, -45);
    scene.add(rimLight);

    // Focused warm spotlight following active chapters & bouquet
    const focusGlowLight = new THREE.PointLight('#ffd996', 2.8, 15, 1.4);
    focusGlowLight.position.set(0, 4.2, -24);
    scene.add(focusGlowLight);

    // Build Environment, 6 Standalone 3D Flowers, Bouquet Ribbon, & Treasure Chest
    const winterEnv = buildWinterEnvironment();
    if (!previewMode) {
      scene.add(winterEnv.group);
    }

    const sharedShadowTex = createContactShadowTexture();
    const glowSpriteTex = createSoftGlowTexture();

    // Optional neutral studio ground plane when ?botanical-preview is active
    let previewGroundGeo: THREE.PlaneGeometry | null = null;
    let previewGroundMat: THREE.MeshStandardMaterial | null = null;
    if (previewMode) {
      const isBacklitView = previewView === 'backlit' && previewMode !== 'all';
      scene.background = new THREE.Color(isBacklitView ? '#18212e' : '#28313e');
      scene.fog = null;
      if (isBacklitView) {
        hemiLight.intensity = 0.42;
        keyLight.color.set('#ffd99a');
        keyLight.intensity = 2.05;
        focusGlowLight.color.set('#ffd99a');
        focusGlowLight.intensity = 0.9;
      }
      previewGroundGeo = new THREE.PlaneGeometry(32, 24);
      previewGroundGeo.rotateX(-Math.PI * 0.5);
      previewGroundMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(isBacklitView ? '#7a8798' : '#cfd7e2'),
        roughness: 0.88,
        metalness: 0.02,
      });
      const previewGround = new THREE.Mesh(previewGroundGeo, previewGroundMat);
      previewGround.position.set(0, 0, -4);
      previewGround.receiveShadow = true;
      scene.add(previewGround);
    }

    const flowers: FloatingFlowerInstance[] = GARDEN_CONFIG.chapters.map((ch, idx) => {
      const f = buildProceduralFlower(
        ch,
        previewMode ? () => 0 : groundHeightAt,
        sharedShadowTex
      );
      if (previewMode) {
        const isAll = previewMode === 'all';
        if (isAll) {
          const col = idx % 3;
          const row = Math.floor(idx / 3);
          f.basePosition.set((col - 1) * 2.4, 1.45, -row * 3.0);
          f.root.position.copy(f.basePosition);
          f.setBloom(previewBloom);
          scene.add(f.root);
          scene.add(f.shadowMesh);
        } else if (ch.species === previewMode) {
          f.basePosition.set(0, 1.42, 0);
          f.root.position.copy(f.basePosition);
          f.setBloom(previewBloom);
          scene.add(f.root);
          scene.add(f.shadowMesh);
        }
      } else {
        scene.add(f.root);
        scene.add(f.shadowMesh);
      }
      return f;
    });

    // Bouquet ribbon wrap (appears when the 6 flowers converge into a bouquet)
    const ribbonGroup = new THREE.Group();
    ribbonGroup.position.set(
      GARDEN_CONFIG.bouquet.centerPosition[0],
      GARDEN_CONFIG.bouquet.centerPosition[1] - 0.82,
      GARDEN_CONFIG.bouquet.centerPosition[2]
    );
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f4c878'),
      roughness: 0.32,
      metalness: 0.35,
      sheen: 0.8,
      transparent: true,
      opacity: 0,
    });
    const ribbonKnotGeo = new THREE.TorusGeometry(0.18, 0.05, 10, 24);
    ribbonKnotGeo.rotateX(Math.PI * 0.5);
    const ribbonKnot = new THREE.Mesh(ribbonKnotGeo, ribbonMat);
    const ribbonTailGeo = new THREE.PlaneGeometry(0.1, 0.65);
    ribbonTailGeo.translate(0, -0.32, 0);
    const tailL = new THREE.Mesh(ribbonTailGeo, ribbonMat);
    tailL.position.set(-0.08, -0.02, 0.15);
    tailL.rotation.set(0.15, 0, 0.25);
    const tailR = new THREE.Mesh(ribbonTailGeo, ribbonMat);
    tailR.position.set(0.08, -0.02, 0.15);
    tailR.rotation.set(0.15, 0, -0.25);
    ribbonGroup.add(ribbonKnot, tailL, tailR);
    scene.add(ribbonGroup);

    // Golden particle trail ring around the bouquet
    const trailCount = 72;
    const trailPos = new Float32Array(trailCount * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    const trailMat = new THREE.PointsMaterial({
      map: glowSpriteTex,
      color: new THREE.Color('#ffd996'),
      size: 0.32,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;
    scene.add(trailPoints);

    const chest = buildTreasureChest(groundHeightAt);
    chestRef.current = chest;
    if (!previewMode) {
      scene.add(chest.group);
      scene.add(chest.shadowMesh);
    }

    const companionPlacements: Array<'arch' | 'peony' | 'ranunculus' | 'chest' | 'letter'> = [
      'arch',
      'peony',
      'ranunculus',
      'chest',
      'letter',
    ];
    const loveCompanions = companionPlacements.map((p) => buildLoveCompanions(p));
    loveCompanions.forEach((c) => {
      if (!previewMode) {
        scene.add(c.group);
      }
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Desktop mouse parallax & pointer swipe/tap handlers for the treasure chest
    const mouseParallax = { x: 0, y: 0 };
    const smoothedParallax = { x: 0, y: 0 };
    let isPointerDown = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseParallax.x = nx;
      mouseParallax.y = ny;

      if (isPointerDown && stateRef.current.clearingActive && !chest.isOpened()) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        const speed = Math.hypot(dx, dy);
        if (speed > 6) {
          const pct = chest.scatterAt(
            Math.sign(dx) || 0.5,
            THREE.MathUtils.clamp(speed / 28, 0.5, 1.8)
          );
          callbacksRef.current.onChestProgress(pct);
        }
      }
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const handlePointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      _raycaster.setFromCamera(_pointerNdc, camera);

      if (stateRef.current.clearingActive && !chest.isOpened()) {
        const hits = _raycaster.intersectObject(chest.group, true);
        if (hits.length > 0) {
          if (stateRef.current.chestReadyToOpen) {
            callbacksRef.current.onChestTapped();
          } else {
            const pct = chest.scatterAt((Math.random() - 0.5) * 1.6, 0.9);
            callbacksRef.current.onChestProgress(pct);
          }
        }
      } else if (stateRef.current.chestReadyToOpen && !chest.isOpened()) {
        const hits = _raycaster.intersectObject(chest.group, true);
        if (hits.length > 0) {
          callbacksRef.current.onChestTapped();
        }
      }
    };

    const handlePointerUp = () => {
      isPointerDown = false;
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove, {
      passive: true,
    });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.fov = w < 768 ? 58 : 48;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      callbacksRef.current.onWebGLUnsupported();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Animation loop with software WebGL pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let smoothedProgress = stateRef.current.scrollProgress;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;

      const dampFactor = st.reducedMotion
        ? 1
        : 1 - Math.exp(-5.2 * delta);

      smoothedProgress = THREE.MathUtils.lerp(
        smoothedProgress,
        st.scrollProgress,
        dampFactor
      );

      if (previewMode) {
        if (previewMode === 'all') {
          camera.position.set(0, 4.4, 4.2);
          camera.lookAt(0, 1.35, -1.4);
          keyLight.target.position.set(0, 1.2, -1.5);
          keyLight.position.set(6, 12, 6);
          focusGlowLight.position.set(0, 3.8, 1.2);
        } else if (previewView === 'closeup') {
          camera.position.set(0, 1.88, 1.24);
          camera.lookAt(0, 1.5, 0);
          keyLight.target.position.set(0, 1.4, 0);
          keyLight.position.set(4.5, 9, 5.5);
          focusGlowLight.position.set(0, 3.0, 1.4);
        } else if (previewView === 'backlit') {
          camera.position.set(0, 2.25, 2.25);
          camera.lookAt(0, 1.48, 0);
          keyLight.target.position.set(0, 1.45, 0);
          keyLight.position.set(-1.6, 3.4, -5.2);
          focusGlowLight.position.set(-1.2, 2.1, -1.8);
        } else {
          camera.position.set(0, 2.55, 2.35);
          camera.lookAt(0, 1.5, 0);
          keyLight.target.position.set(0, 1.4, 0);
          keyLight.position.set(4.5, 9, 5.5);
          focusGlowLight.position.set(0, 3.0, 1.4);
        }
      } else {
        // Blend sky & fog seamlessly from Reference 1 misty archway -> Reference 2 midnight garden
        const skyBlend = THREE.MathUtils.smoothstep(smoothedProgress, 0.04, 0.22);
        currentBg.copy(bgArchway).lerp(bgMidnight, skyBlend);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(currentBg);
          scene.fog.density = THREE.MathUtils.lerp(0.022, 0.014, skyBlend);
        }

        // Combine phone tilt + desktop mouse parallax smoothly
        const targetPx = st.reducedMotion
          ? 0
          : THREE.MathUtils.clamp(
              st.motionTilt.x +
                mouseParallax.x * GARDEN_CONFIG.interactions.desktopParallaxSensitivity,
              -0.8,
              0.8
            );
        const targetPy = st.reducedMotion
          ? 0
          : THREE.MathUtils.clamp(
              st.motionTilt.y +
                mouseParallax.y * GARDEN_CONFIG.interactions.desktopParallaxSensitivity,
              -0.6,
              0.6
            );
        smoothedParallax.x = THREE.MathUtils.lerp(
          smoothedParallax.x,
          targetPx,
          dampFactor
        );
        smoothedParallax.y = THREE.MathUtils.lerp(
          smoothedParallax.y,
          targetPy,
          dampFactor
        );

        // Camera spline + subtle idle breathing on opening screen
        computeCameraWaypoint(smoothedProgress, _camTargetPos, _camTargetLook);
        if (!st.entered && smoothedProgress < 0.03 && !st.reducedMotion) {
          _camTargetPos.z -= Math.sin(elapsed * 0.35) * 0.45 + 0.35;
        }

        _camTargetPos.x += smoothedParallax.x * 0.65;
        _camTargetPos.y += smoothedParallax.y * 0.38;
        _camTargetLook.x += smoothedParallax.x * 0.25;
        _camTargetLook.y += smoothedParallax.y * 0.18;

        camera.position.lerp(_camTargetPos, dampFactor);
        _camCurrentLook.lerp(_camTargetLook, dampFactor);
        camera.lookAt(_camCurrentLook);

        // Keep keyLight shadow frustum & focus glow tracking the active garden Z
        keyLight.target.position.set(0, 0, _camCurrentLook.z);
        keyLight.position.set(10, 20, _camCurrentLook.z + 12);
        focusGlowLight.position.set(
          _camCurrentLook.x,
          _camCurrentLook.y + 1.8,
          _camCurrentLook.z + 2.2
        );
      }

      // Bouquet convergence progress (0.78 -> 0.86), remains assembled through finale
      const bouquetBlend = THREE.MathUtils.smoothstep(
        smoothedProgress,
        0.77,
        0.84
      );
      // In the chest clearing (0.89..0.95), keep bouquet hovered slightly above/behind chest
      const finaleLift = THREE.MathUtils.smoothstep(
        smoothedProgress,
        0.95,
        1.0
      );

      if (previewMode) {
        for (let i = 0; i < flowers.length; i++) {
          const fl = flowers[i];
          fl.setBloom(previewBloom);
          fl.updateFloat(0, 0, 0, 0);
          fl.root.position.y = fl.basePosition.y;
          fl.headGroup.rotation.set(0.28, 0.35, 0);
        }
      } else {
        // Optimize shadows during bouquet convergence to prevent mobile frame drop
        const shouldCastShadow = bouquetBlend < 0.05;
        for (let i = 0; i < flowers.length; i++) {
          const fl = flowers[i];
          fl.root.traverse((n) => {
            if (n instanceof THREE.Mesh && n.castShadow !== shouldCastShadow) {
              n.castShadow = shouldCastShadow;
            }
          });
        }
        for (let i = 0; i < flowers.length; i++) {
          const fl = flowers[i];
          const ch = GARDEN_CONFIG.chapters[i];

          // Scroll-driven bloom from bud -> full bloom during each flower's chapter
          const [bStart, bEnd] = ch.bloomScrollWindow;
          const chapterBloom = THREE.MathUtils.smoothstep(
            smoothedProgress,
            bStart - 0.04,
            bEnd - 0.02
          );
          fl.setBloom(Math.max(0.12, chapterBloom));

          if (bouquetBlend > 0.001) {
            const offset = BOUQUET_OFFSETS[i];
            const bCenter = GARDEN_CONFIG.bouquet.centerPosition;
            const arcLift = Math.sin(bouquetBlend * Math.PI) * 1.65;
            const bZ = THREE.MathUtils.lerp(bCenter[2], bCenter[2] - 2.2, finaleLift);

            _bouquetFlowerTarget.set(
              bCenter[0] + offset.pos[0],
              bCenter[1] + offset.pos[1] + Math.sin(elapsed * 0.9 + i) * 0.04,
              bZ + offset.pos[2]
            );

            fl.root.position.lerpVectors(
              fl.basePosition,
              _bouquetFlowerTarget,
              bouquetBlend
            );
            fl.root.position.y += arcLift;

            fl.headGroup.rotation.x = THREE.MathUtils.lerp(
              fl.headGroup.rotation.x,
              offset.rot[0],
              bouquetBlend
            );
            fl.headGroup.rotation.y = THREE.MathUtils.lerp(
              fl.headGroup.rotation.y,
              offset.rot[1] + Math.sin(elapsed * 0.4) * 0.08,
              bouquetBlend
            );
            fl.headGroup.rotation.z = THREE.MathUtils.lerp(
              fl.headGroup.rotation.z,
              offset.rot[2],
              bouquetBlend
            );
          }

          fl.updateFloat(
            st.reducedMotion ? 0 : elapsed,
            smoothedParallax.x,
            smoothedParallax.y,
            bouquetBlend
          );
        }
      }

      // Ribbon & golden particle trails around the assembled bouquet
      const ribbonOpacity = THREE.MathUtils.smoothstep(
        bouquetBlend,
        0.65,
        1.0
      );
      ribbonMat.opacity = ribbonOpacity * 0.95;
      ribbonGroup.position.z = THREE.MathUtils.lerp(
        GARDEN_CONFIG.bouquet.centerPosition[2],
        GARDEN_CONFIG.bouquet.centerPosition[2] - 2.2,
        finaleLift
      );
      ribbonGroup.position.y =
        GARDEN_CONFIG.bouquet.centerPosition[1] -
        0.82 +
        Math.sin(elapsed * 0.9) * 0.04;

      // Golden trail particles swirling during bouquet formation & finale
      const trailActive = bouquetBlend > 0.02;
      trailMat.opacity = trailActive
        ? Math.sin(Math.min(1, bouquetBlend) * Math.PI * 0.65) * 0.72 +
          finaleLift * 0.35
        : 0;
      if (trailActive) {
        const tAttr = trailGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < trailCount; i++) {
          const a = (i / trailCount) * Math.PI * 2 + elapsed * 0.65;
          const r = 1.15 + Math.sin(elapsed * 1.4 + i) * 0.35;
          trailPos[i * 3] = Math.cos(a) * r;
          trailPos[i * 3 + 1] =
            GARDEN_CONFIG.bouquet.centerPosition[1] +
            Math.sin(elapsed * 1.2 + i * 0.4) * 0.85;
          trailPos[i * 3 + 2] =
            ribbonGroup.position.z + Math.sin(a) * r;
        }
        tAttr.needsUpdate = true;
      }

      // Snowfall thickens during bouquet, chest, and Christmas finale
      const snowIntensity =
        1 + THREE.MathUtils.smoothstep(smoothedProgress, 0.78, 1.0) * 0.65;

      winterEnv.update(
        st.reducedMotion ? 0 : elapsed,
        delta,
        snowIntensity,
        smoothedParallax.x,
        smoothedParallax.y,
        smoothedProgress
      );

      chest.update(delta, elapsed);
      loveCompanions.forEach((c) => c.update(elapsed, st.reducedMotion));

      renderer.render(scene, camera);

      // FPS tracking for auto quality adjustment
      frameCount++;
      if (elapsed - lastFpsCheck >= 1.0) {
        const fps = frameCount / (elapsed - lastFpsCheck);
        qualityManager.updatePerformance(fps, elapsed);
        frameCount = 0;
        lastFpsCheck = elapsed;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    let frameCount = 0;
    let lastFpsCheck = 0;
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );

      winterEnv.dispose();
      flowers.forEach((f) => f.dispose());
      chest.dispose();
      loveCompanions.forEach((c) => c.dispose());
      previewGroundGeo?.dispose();
      previewGroundMat?.dispose();
      sharedShadowTex.dispose();
      glowSpriteTex.dispose();
      ribbonKnotGeo.dispose();
      ribbonTailGeo.dispose();
      ribbonMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`fixed inset-0 w-screen h-screen overflow-hidden ${
        clearingActive ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      aria-label="Interactive 3D Enchanted Winter Garden"
    />
  );
};
