import * as THREE from 'three';

/**
 * Builds the Gangwon-do Inje Speedium landscape:
 * - Rolling mountain backdrop & textured valley floor
 * - Main Grandstand with colorful SD crowd dots
 * - Pit Building & Race Control Tower
 * - Iconic Inje Speedium Hotel & Condominium on the T3-T4 hill
 * - Instanced Gangwon pine & autumn/summer mountain trees
 * - Stylized bright sky & clouds
 */
export function buildInjeScenery(track) {
  const group = new THREE.Group();

  // 1. Valley Terrain Floor sized for the full 1km+ real Inje Speedium circuit
  const terrainGeo = new THREE.PlaneGeometry(3000, 3000, 88, 88);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const distFromCenter = Math.hypot(x, z);
    // Keep inner circuit valley safely below lowest track elevation (~6.5m),
    // then rise into dramatic Gangwon-do mountain peaks outside r > 620m
    let h = 1.5 + Math.sin(x * 0.012) * 1.4 + Math.cos(z * 0.011) * 1.4;
    if (distFromCenter > 620) {
      const m = (distFromCenter - 620) / 720;
      const ridge =
        Math.sin(x * 0.007 + 1.2) * Math.cos(z * 0.006) * 75 +
        Math.sin(x * 0.018 - z * 0.015) * 32 +
        115;
      h += Math.pow(m, 1.35) * Math.max(30, ridge);
    }
    posAttr.setY(i, h);
  }
  terrainGeo.computeVertexNormals();

  // Vertex colors for rich Gangwon mountain greens + rocky peaks
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(0x427238);
  const cMid = new THREE.Color(0x2d5a34);
  const cPeak = new THREE.Color(0x4b6358);
  const tmpC = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 25) tmpC.copy(cLow).lerp(cMid, THREE.MathUtils.clamp(y / 25, 0, 1));
    else tmpC.copy(cMid).lerp(cPeak, THREE.MathUtils.clamp((y - 25) / 110, 0, 1));
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Main Grandstand & Pit Complex along the Start/Finish Straight
  const startFrame = track.sampleAt(track.startFinishS);
  const flatTangent = new THREE.Vector3(startFrame.tangent.x, 0, startFrame.tangent.z).normalize();
  const flatUp = new THREE.Vector3(0, 1, 0);
  const flatLeft = new THREE.Vector3().crossVectors(flatUp, flatTangent).normalize();
  const straightQuat = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(flatLeft, flatUp, flatTangent)
  );
  // Rotate 180° around Y so local +X points toward track right (+right)
  const facingTrackRightQuat = straightQuat.clone().multiply(
    new THREE.Quaternion().setFromAxisAngle(flatUp, Math.PI)
  );

  // Main Grandstand (left/west side of straight, facing track)
  const grandstand = buildGrandstand();
  grandstand.position.copy(startFrame.pos)
    .addScaledVector(startFrame.right, -(track.halfWidth + 20))
    .addScaledVector(startFrame.tangent, 12);
  grandstand.position.y = startFrame.pos.y - 0.5;
  grandstand.quaternion.copy(facingTrackRightQuat);
  if (track.courseId !== 'south') {
    group.add(grandstand);
  }

  // Pit Garages & Race Control Tower (right/east side of straight, exact real Inje GPX side!)
  const pitComplex = buildPitComplex();
  pitComplex.position.copy(startFrame.pos)
    .addScaledVector(startFrame.right, track.halfWidth + 16)
    .addScaledVector(startFrame.tangent, -8);
  pitComplex.position.y = startFrame.pos.y - 0.5;
  pitComplex.quaternion.copy(facingTrackRightQuat);
  if (track.courseId !== 'south') {
    group.add(pitComplex);
  }

  // 3. Iconic Inje Speedium Hotel & Condo perched on the eastern hillside overlooking Main Straight & Pit!
  const hotel = buildInjeHotel();
  if (track.courseId === 'south') {
    hotel.position.set(220, 40, 120);
    hotel.rotation.y = -2.1;
  } else {
    // Sits cleanly on the wide plateau between Main Straight (x=116) & Eastern Ridge (x=360)
    hotel.position.set(242, 34, -105);
    hotel.rotation.y = -Math.PI * 0.45;
  }
  group.add(hotel);

  // 4. Instanced Gangwon Pine Trees scattered around mountains & clear of track!
  group.add(buildPineForest(track));

  // 5. Stylized Fluffy Clouds high in the sky
  group.add(buildClouds());

  return group;
}

function buildGrandstand() {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.2 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 });

  // Stepped tiers (running along Z = track forward, facing +X toward track)
  const length = 115;
  for (let tier = 0; tier < 6; tier++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.3 + tier * 1.1, length),
      concreteMat
    );
    step.position.set(-tier * 2.0, (1.3 + tier * 1.1) * 0.5, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Colorful spectator dots (tiny stylized SD crowd!)
  const crowdGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const count = 240;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, count);
  const dummy = new THREE.Object3D();
  const palette = [0xff4757, 0x38bdf8, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7, 0xffffff];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const tier = Math.floor(Math.random() * 6);
    dummy.position.set(
      -tier * 2.0 + 0.3,
      1.6 + tier * 1.1,
      (Math.random() - 0.5) * (length - 8)
    );
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[i % palette.length]);
    crowd.setColorAt(i, color);
  }
  g.add(crowd);

  // Signature curved cantilevered canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, length + 4), roofMat);
  roof.position.set(-6.0, 12.8, 0);
  roof.rotation.z = -0.14;
  roof.castShadow = true;
  g.add(roof);

  // Red front fascia stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, length + 4), redMat);
  stripe.position.set(1.8, 11.7, 0);
  g.add(stripe);

  // Support pillars
  for (let z = -50; z <= 50; z += 20) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 13.5, 8), concreteMat);
    p.position.set(-11.5, 6.75, z);
    g.add(p);
  }

  return g;
}

function buildPitComplex() {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

  // Main Pit Building (long sleek 2-story paddock)
  const building = new THREE.Mesh(new THREE.BoxGeometry(14, 7.5, 96), wallMat);
  building.position.set(7, 3.75, 0);
  building.castShadow = true;
  building.receiveShadow = true;
  g.add(building);

  // Pit garage shutter bays
  for (let z = -40; z <= 40; z += 10) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 7.2), darkMat);
    bay.position.set(-0.05, 1.9, z);
    g.add(bay);
  }

  // Second floor hospitality windows
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.0, 90), glassMat);
  win.position.set(-0.05, 5.4, 0);
  g.add(win);

  // Red roofline stripe
  const trim = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.7, 96.5), accentMat);
  trim.position.set(7, 7.6, 0);
  g.add(trim);

  // Race Control Tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 18, 12), wallMat);
  tower.position.set(8, 9, 28);
  tower.castShadow = true;
  g.add(tower);

  const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.8, 12.6), glassMat);
  towerGlass.position.set(8, 15.2, 28);
  g.add(towerGlass);

  return g;
}

function buildInjeHotel() {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.75 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x7c5c44, roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.2, metalness: 0.6 });

  // Hillside concrete pedestal
  const ped = new THREE.Mesh(new THREE.BoxGeometry(72, 26, 26), trimMat);
  ped.position.set(0, -13, 0);
  g.add(ped);

  // Main curved-feel resort hotel block + condo wing
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(58, 22, 16), baseMat);
  mainWing.position.set(0, 11, 0);
  mainWing.castShadow = true;
  g.add(mainWing);

  const sideWing = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 28), baseMat);
  sideWing.position.set(-28, 8, 12);
  sideWing.castShadow = true;
  g.add(sideWing);

  // Window bands
  for (let floor = 0; floor < 5; floor++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(55, 2.0, 16.4), winMat);
    band.position.set(0, 3.5 + floor * 3.8, 0);
    g.add(band);
  }

  // Roof signboard
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 96;
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('INJE SPEEDIUM HOTEL', 256, 50);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(30, 4.2, 0.8),
    new THREE.MeshStandardMaterial({ map: signTex })
  );
  sign.position.set(0, 24.2, 6);
  g.add(sign);

  return g;
}

function buildPineForest(track) {
  const forest = new THREE.Group();
  const candidates = [];
  const clearance = track.halfWidth + track.runoffWidth + 14;

  // Deterministic pseudo-random for nice repeatable Gangwon forest
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1100; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 60 + rand() * 980;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Ensure tree is never on top of the track, grandstand, pit area, or hotel
    let tooClose = false;
    let nearestY = 4;
    let bestDistSq = Infinity;
    for (let k = 0; k < track.samples.length; k += 5) {
      const sp = track.samples[k].pos;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < clearance * clearance) {
        tooClose = true;
        break;
      }
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        nearestY = sp.y;
      }
    }
    // Keep Main Straight paddock/grandstand & hotel footprint clear
    if (!tooClose && x > 65 && x < 285 && z > -210 && z < 10) tooClose = true;
    if (tooClose) continue;

    // Approximate terrain height
    const distFromCenter = Math.hypot(x, z);
    let y = 1.5 + Math.sin(x * 0.012) * 1.4 + Math.cos(z * 0.011) * 1.4;
    if (distFromCenter > 620) {
      const m = (distFromCenter - 620) / 720;
      const ridge =
        Math.sin(x * 0.007 + 1.2) * Math.cos(z * 0.006) * 75 +
        Math.sin(x * 0.018 - z * 0.015) * 32 +
        115;
      y += Math.pow(m, 1.35) * Math.max(30, ridge);
    } else if (bestDistSq < 2400) {
      y = Math.max(y, nearestY - 9);
    }

    candidates.push({
      x,
      y,
      z,
      scale: 0.8 + rand() * 1.15,
      rotY: rand() * Math.PI * 2,
      hueShift: rand(),
    });
  }

  const count = candidates.length;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 3.8, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const crown1Geo = new THREE.ConeGeometry(3.4, 7.5, 7);
  const crown2Geo = new THREE.ConeGeometry(2.5, 6.2, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns1 = new THREE.InstancedMesh(crown1Geo, foliageMat, count);
  const crowns2 = new THREE.InstancedMesh(crown2Geo, foliageMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const greens = [0x1e5631, 0x2a6f3d, 0x357a38, 0x1b4d2e, 0x4b7f36];

  for (let i = 0; i < count; i++) {
    const t = candidates[i];
    dummy.position.set(t.x, t.y + 1.9 * t.scale, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 6.5 * t.scale, t.z);
    dummy.updateMatrix();
    crowns1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 10.2 * t.scale, t.z);
    dummy.updateMatrix();
    crowns2.setMatrixAt(i, dummy.matrix);

    color.setHex(greens[Math.floor(t.hueShift * greens.length)]);
    crowns1.setColorAt(i, color);
    color.offsetHSL(0, 0, 0.04);
    crowns2.setColorAt(i, color);
  }

  forest.add(trunks, crowns1, crowns2);
  return forest;
}

function buildClouds() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    emissive: 0xdbeafe,
    emissiveIntensity: 0.25,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);

  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const angle = (i / 16) * Math.PI * 2 + 0.3;
    const dist = 260 + (i % 3) * 140;
    cloud.position.set(Math.cos(angle) * dist, 130 + (i % 4) * 18, Math.sin(angle) * dist);

    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(puffGeo, mat);
      puff.position.set((p - 1.5) * 14, (p % 2) * 4, (p % 2 - 0.5) * 6);
      const sx = 15 + (p === 1 || p === 2 ? 7 : 0);
      puff.scale.set(sx, 8 + (p % 2) * 3, 12);
      cloud.add(puff);
    }
    g.add(cloud);
  }
  return g;
}
