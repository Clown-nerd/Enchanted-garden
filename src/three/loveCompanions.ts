import * as THREE from 'three';
import { createSoftGlowTexture } from './proceduralTextures';

export interface LoveCompanionsHandle {
  group: THREE.Group;
  update: (elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function buildLoveCompanions(
  placement: 'arch' | 'peony' | 'ranunculus' | 'chest' | 'letter'
): LoveCompanionsHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Materials
  const teddyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b87a4d'),
    roughness: 0.82,
    metalness: 0.02,
  });
  const teddyMuzzleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9a87d'),
    roughness: 0.84,
  });
  const bunnyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8f9fa'),
    roughness: 0.85,
    metalness: 0.02,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f5c2c7'),
    roughness: 0.8,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1f1917'),
    roughness: 0.2,
    metalness: 0.1,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8929a'),
    roughness: 0.9,
    transparent: true,
    opacity: 0.65,
  });
  disposables.push(
    teddyMat,
    teddyMuzzleMat,
    bunnyMat,
    innerEarMat,
    eyeMat,
    blushMat
  );

  // Character A: Brown Teddy Bear
  const bearGroup = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.32, 14, 12);
  bodyGeo.scale(1, 1.2, 0.9);
  const bearBody = new THREE.Mesh(bodyGeo, teddyMat);
  bearBody.position.y = 0.32;
  bearBody.castShadow = true;

  const headGeo = new THREE.SphereGeometry(0.26, 14, 12);
  const bearHead = new THREE.Mesh(headGeo, teddyMat);
  bearHead.position.set(0, 0.74, 0.04);
  bearHead.castShadow = true;

  const earGeo = new THREE.SphereGeometry(0.1, 10, 10);
  const bearEarL = new THREE.Mesh(earGeo, teddyMat);
  bearEarL.position.set(-0.2, 0.96, 0.02);
  const bearEarR = new THREE.Mesh(earGeo, teddyMat);
  bearEarR.position.set(0.2, 0.96, 0.02);

  const muzzleGeo = new THREE.SphereGeometry(0.11, 10, 10);
  muzzleGeo.scale(1.2, 0.85, 1);
  const bearMuzzle = new THREE.Mesh(muzzleGeo, teddyMuzzleMat);
  bearMuzzle.position.set(0, 0.69, 0.22);

  const noseGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const bearNose = new THREE.Mesh(noseGeo, eyeMat);
  bearNose.position.set(0, 0.72, 0.31);

  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const bearEyeL = new THREE.Mesh(eyeGeo, eyeMat);
  bearEyeL.position.set(-0.09, 0.78, 0.26);
  const bearEyeR = new THREE.Mesh(eyeGeo, eyeMat);
  bearEyeR.position.set(0.09, 0.78, 0.26);

  const cheekGeo = new THREE.SphereGeometry(0.045, 8, 8);
  cheekGeo.scale(1.2, 0.8, 1);
  const bearCheekL = new THREE.Mesh(cheekGeo, blushMat);
  bearCheekL.position.set(-0.14, 0.7, 0.24);
  const bearCheekR = new THREE.Mesh(cheekGeo, blushMat);
  bearCheekR.position.set(0.14, 0.7, 0.24);

  // Arms reaching forward to embrace bunny
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.26, 6, 10);
  armGeo.rotateZ(Math.PI * 0.35);
  const bearArmR = new THREE.Mesh(armGeo, teddyMat);
  bearArmR.position.set(0.22, 0.45, 0.22);
  bearArmR.castShadow = true;

  bearGroup.add(
    bearBody,
    bearHead,
    bearEarL,
    bearEarR,
    bearMuzzle,
    bearNose,
    bearEyeL,
    bearEyeR,
    bearCheekL,
    bearCheekR,
    bearArmR
  );
  disposables.push(
    bodyGeo,
    headGeo,
    earGeo,
    muzzleGeo,
    noseGeo,
    eyeGeo,
    cheekGeo,
    armGeo
  );

  // Character B: White Bunny
  const bunnyGroup = new THREE.Group();
  bunnyGroup.position.set(-0.35, 0, 0.12);

  const bBodyGeo = new THREE.SphereGeometry(0.26, 14, 12);
  bBodyGeo.scale(1, 1.25, 0.9);
  const bunnyBody = new THREE.Mesh(bBodyGeo, bunnyMat);
  bunnyBody.position.y = 0.28;
  bunnyBody.castShadow = true;

  const bHeadGeo = new THREE.SphereGeometry(0.22, 14, 12);
  const bunnyHead = new THREE.Mesh(bHeadGeo, bunnyMat);
  bunnyHead.position.set(0, 0.65, 0.02);
  bunnyHead.castShadow = true;

  const earShapeGeo = new THREE.CapsuleGeometry(0.05, 0.28, 8, 10);
  const bunnyEarL = new THREE.Mesh(earShapeGeo, bunnyMat);
  bunnyEarL.position.set(-0.09, 0.98, -0.04);
  bunnyEarL.rotation.z = -0.12;
  const bunnyEarR = new THREE.Mesh(earShapeGeo, bunnyMat);
  bunnyEarR.position.set(0.09, 1.0, -0.02);
  bunnyEarR.rotation.z = 0.08;

  const innerEarGeo = new THREE.CapsuleGeometry(0.028, 0.18, 6, 8);
  const bunnyInnerL = new THREE.Mesh(innerEarGeo, innerEarMat);
  bunnyInnerL.position.set(-0.09, 0.96, -0.02);
  bunnyInnerL.rotation.z = -0.12;
  const bunnyInnerR = new THREE.Mesh(innerEarGeo, innerEarMat);
  bunnyInnerR.position.set(0.09, 0.98, 0.0);
  bunnyInnerR.rotation.z = 0.08;

  const bNoseGeo = new THREE.SphereGeometry(0.022, 8, 8);
  bNoseGeo.scale(1.2, 0.8, 1);
  const bunnyNose = new THREE.Mesh(bNoseGeo, eyeMat);
  bunnyNose.position.set(0, 0.62, 0.22);

  const bEyeL = new THREE.Mesh(eyeGeo, eyeMat);
  bEyeL.position.set(-0.07, 0.68, 0.2);
  const bEyeR = new THREE.Mesh(eyeGeo, eyeMat);
  bEyeR.position.set(0.07, 0.68, 0.2);

  const bunnyCheekL = new THREE.Mesh(cheekGeo, blushMat);
  bunnyCheekL.position.set(-0.11, 0.62, 0.18);
  const bunnyCheekR = new THREE.Mesh(cheekGeo, blushMat);
  bunnyCheekR.scale.setScalar(0.9);
  bunnyCheekR.position.set(0.11, 0.62, 0.18);

  const bArmGeo = new THREE.CapsuleGeometry(0.055, 0.22, 6, 10);
  bArmGeo.rotateZ(-Math.PI * 0.35);
  const bunnyArmL = new THREE.Mesh(bArmGeo, bunnyMat);
  bunnyArmL.position.set(-0.18, 0.4, 0.2);
  bunnyArmL.castShadow = true;

  bunnyGroup.add(
    bunnyBody,
    bunnyHead,
    bunnyEarL,
    bunnyEarR,
    bunnyInnerL,
    bunnyInnerR,
    bunnyNose,
    bEyeL,
    bEyeR,
    bunnyCheekL,
    bunnyCheekR,
    bunnyArmL
  );
  disposables.push(bBodyGeo, bHeadGeo, earShapeGeo, innerEarGeo, bNoseGeo, bArmGeo);

  group.add(bearGroup, bunnyGroup);

  // Floating Pink Hearts drifting upward from the embracing pair
  const glowTex = createSoftGlowTexture();
  disposables.push(glowTex);

  const heartCount = 6;
  const heartPos = new Float32Array(heartCount * 3);
  const heartSeeds = new Float32Array(heartCount);
  for (let i = 0; i < heartCount; i++) {
    heartPos[i * 3] = (Math.random() - 0.5) * 0.5;
    heartPos[i * 3 + 1] = 0.7 + Math.random() * 0.5;
    heartPos[i * 3 + 2] = 0.2 + Math.random() * 0.3;
    heartSeeds[i] = Math.random() * Math.PI * 2;
  }
  const heartGeo = new THREE.BufferGeometry();
  heartGeo.setAttribute('position', new THREE.BufferAttribute(heartPos, 3));
  const heartMat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color('#f5cfd2'),
    size: 0.22,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartPoints = new THREE.Points(heartGeo, heartMat);
  group.add(heartPoints);
  disposables.push(heartGeo, heartMat);

  // Positioning based on placement chapter / location
  if (placement === 'arch') {
    group.position.set(1.4, 0.02, 3.2);
    group.rotation.y = -0.45;
  } else if (placement === 'peony') {
    group.position.set(3.8, 0.02, -33.2);
    group.rotation.y = -0.6;
  } else if (placement === 'ranunculus') {
    group.position.set(-3.4, 0.02, -66.2);
    group.rotation.y = 0.55;
  } else if (placement === 'chest') {
    group.position.set(-0.85, 0.02, -95.2);
    group.rotation.y = 0.35;
  } else if (placement === 'letter') {
    group.position.set(0.0, 0.02, -91.5);
    group.rotation.y = 0.0;
  }

  const update = (elapsed: number, reducedMotion: boolean) => {
    if (reducedMotion) return;

    // Gentle breathing & body sway
    const breath = Math.sin(elapsed * 2.2) * 0.018;
    bearGroup.position.y = breath;
    bunnyGroup.position.y = breath * 0.9;

    // Head tilt closeness
    bearHead.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    bunnyHead.rotation.z = -Math.sin(elapsed * 1.1) * 0.04;

    // Floating hearts drifting upward
    const hAttr = heartGeo.attributes.position as THREE.BufferAttribute;
    const arr = hAttr.array as Float32Array;
    for (let i = 0; i < heartCount; i++) {
      const idx = i * 3;
      arr[idx + 1] += 0.18 * 0.016; // speed
      arr[idx] += Math.sin(elapsed * 2.0 + heartSeeds[i]) * 0.003;
      if (arr[idx + 1] > 1.6) {
        arr[idx + 1] = 0.7;
        arr[idx] = (Math.random() - 0.5) * 0.4;
      }
    }
    hAttr.needsUpdate = true;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
