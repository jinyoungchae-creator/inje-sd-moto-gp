import * as THREE from 'three';

/**
 * Authentic Gangwon-do Inje Speedium 3D Architecture & Trackside Environment
 * Aligned directly to the real 25Hz RaceBox GPX coordinate system:
 *  - Main Straight runs North (-Z) along x ≈ +116m
 *  - East (+X) of Main Straight: Pit Lane, Pit Wall, 3F Pit Building, Control Tower, Paddock Plaza
 *  - West (-X) of Main Straight: 3F Main Grandstand + NW Hillside 7F Hotel & 8F Condo Resort + Classic Car Museum
 *  - Trackside: Sponsor Overpass Bridges, FIA Marshal Posts, Red/White Tire Barriers, Concrete Retaining Walls, Light Towers
 */
export function buildInjeScenery(track) {
  const group = new THREE.Group();

  // 1. Valley Terrain & Surrounding Gangwon Mountains
  group.add(buildTerrain());

  // 2. Main Straight Architectural Complex (Full & North Courses)
  const startFrame = track.sampleAt(track.startFinishS);
  const flatTangent = new THREE.Vector3(startFrame.tangent.x, 0, startFrame.tangent.z).normalize();
  const flatUp = new THREE.Vector3(0, 1, 0);
  const flatLeft = new THREE.Vector3().crossVectors(flatUp, flatTangent).normalize();
  const straightQuat = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(flatLeft, flatUp, flatTangent)
  );
  // Local +X points toward track right (+East on Main Straight), local +Z points along track tangent (+North)
  const eastFacingQuat = straightQuat.clone().multiply(
    new THREE.Quaternion().setFromAxisAngle(flatUp, Math.PI)
  );

  if (track.courseId !== 'south') {
    // 2A. 3-Story Main Grandstand (West side, facing East toward Main Straight)
    const grandstand = buildMainGrandstand();
    grandstand.position.copy(startFrame.pos)
      .addScaledVector(startFrame.right, -(track.halfWidth + 22))
      .addScaledVector(startFrame.tangent, 16);
    grandstand.position.y = startFrame.pos.y - 0.5;
    grandstand.quaternion.copy(eastFacingQuat);
    group.add(grandstand);

    // 2B. Pit Wall, Pit Lane Apron, 3F Pit Building, Tall Glass Control Tower & Timing Pylon (East side)
    const pitComplex = buildPitAndControlComplex();
    pitComplex.position.copy(startFrame.pos)
      .addScaledVector(startFrame.right, track.halfWidth + 11)
      .addScaledVector(startFrame.tangent, -4);
    pitComplex.position.y = startFrame.pos.y - 0.5;
    pitComplex.quaternion.copy(eastFacingQuat);
    group.add(pitComplex);

    // 2C. Paddock Plaza with Team Tents & Race Transporter Trucks behind Pit Building
    const paddock = buildPaddockPlaza();
    paddock.position.copy(startFrame.pos)
      .addScaledVector(startFrame.right, track.halfWidth + 68)
      .addScaledVector(startFrame.tangent, -12);
    paddock.position.y = startFrame.pos.y - 0.6;
    paddock.quaternion.copy(eastFacingQuat);
    group.add(paddock);

    // 2D. Main Straight Floodlight Towers
    group.add(buildLightTowers(track));
  }

  // 3. Iconic Inje Speedium 7F Hotel & 8F Condominium Resort on the North-West Hillside!
  // Real satellite position: perched prominently on the NW hill overlooking the Main Straight & North Loop!
  const resort = buildInjeHotelAndCondo();
  if (track.courseId === 'south') {
    resort.position.set(225, 36, 95);
    resort.rotation.y = -2.25;
  } else {
    // NW Hillside behind Grandstand (x ≈ -28, z ≈ -135), elevated dramatically at y=36m facing East (+X) over the circuit!
    resort.position.set(-34, 34, -125);
    resort.rotation.y = Math.PI * 0.46;
  }
  group.add(resort);

  // 4. Classic Car Museum / Welcome Pavilion near the Grandstand & Resort terrace
  if (track.courseId !== 'south') {
    const museum = buildClassicCarMuseum();
    museum.position.set(18, 22, -238);
    museum.rotation.y = 0.25;
    group.add(museum);
  }

  // 5. Overhead Sponsor Bridges (Back Straight Uphill & Final Straight Entry)
  group.add(buildOverpassBridges(track));

  // 6. Trackside FIA Marshal Flag Posts around the entire circuit
  group.add(buildMarshalPosts(track));

  // 7. Red & White Tire Barrier Walls at heavy braking hairpins & outer corners
  group.add(buildTireBarriers(track));

  // 8. Mountain Rock-Cut Concrete Retaining Walls on steep elevation climbs/descents
  group.add(buildRetainingWalls(track));

  // 9. Instanced Gangwon Pine Forest
  group.add(buildPineForest(track));

  // 10. Stylized Clouds
  group.add(buildClouds());

  return group;
}

function buildTerrain() {
  const terrainGeo = new THREE.PlaneGeometry(3000, 3000, 92, 92);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const distFromCenter = Math.hypot(x, z);

    // Subtle NW resort hillside rise cleanly behind Grandstand (x < 10, z in [-280..+20])
    let h = 1.5 + Math.sin(x * 0.012) * 1.4 + Math.cos(z * 0.011) * 1.4;
    if (x < 40 && x > -260 && z > -320 && z < 40) {
      const hillDist = Math.hypot((x + 85) / 145, (z + 135) / 170);
      if (hillDist < 1.0) {
        h += Math.pow(1 - hillDist, 1.4) * 32.0;
      }
    }
    if (distFromCenter > 620) {
      const m = (distFromCenter - 620) / 720;
      const ridge =
        Math.sin(x * 0.007 + 1.2) * Math.cos(z * 0.006) * 75 +
        Math.sin(x * 0.018 - z * 0.015) * 32 +
        118;
      h += Math.pow(m, 1.35) * Math.max(32, ridge);
    }
    posAttr.setY(i, h);
  }
  terrainGeo.computeVertexNormals();

  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(0x427238);
  const cMid = new THREE.Color(0x2d5a34);
  const cPeak = new THREE.Color(0x4b6358);
  const tmpC = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 28) tmpC.copy(cLow).lerp(cMid, THREE.MathUtils.clamp(y / 28, 0, 1));
    else tmpC.copy(cMid).lerp(cPeak, THREE.MathUtils.clamp((y - 28) / 115, 0, 1));
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
  );
  terrainMesh.receiveShadow = true;
  return terrainMesh;
}

function makeBannerTexture(text, subtext, bg = '#0f172a', accent = '#e11d48', fg = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 174, 1024, 18);
  ctx.fillStyle = fg;
  ctx.font = '900 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, subtext ? 78 : 98);
  if (subtext) {
    ctx.fillStyle = '#fde047';
    ctx.font = '700 32px sans-serif';
    ctx.fillText(subtext, 512, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMainGrandstand() {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const darkConcMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.75 });

  const length = 156;

  // Lower concourse podium wall
  const baseWall = new THREE.Mesh(new THREE.BoxGeometry(18, 3.6, length), darkConcMat);
  baseWall.position.set(-9, 1.8, 0);
  baseWall.castShadow = true;
  baseWall.receiveShadow = true;
  g.add(baseWall);

  // 3-Tier stepped seating bowl (20,000-seat Inje Grandstand style)
  for (let tier = 0; tier < 8; tier++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.15 + tier * 1.15, length),
      tier % 2 === 0 ? concreteMat : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 })
    );
    step.position.set(-tier * 2.0, 3.2 + (1.15 + tier * 1.15) * 0.5, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // VIP Skybox glass gallery at upper concourse
  const skybox = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, length - 12), glassMat);
  skybox.position.set(-16.5, 13.8, 0);
  g.add(skybox);

  // Colorful spectator dots (stylized SD fans cheering!)
  const crowdGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const count = 360;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, count);
  const dummy = new THREE.Object3D();
  const palette = [0xff4757, 0x38bdf8, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7, 0xffffff];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const tier = i % 8;
    dummy.position.set(
      -tier * 2.0 + 0.35,
      4.5 + tier * 1.15,
      ((i * 37) % 1000 / 1000 - 0.5) * (length - 10)
    );
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[i % palette.length]);
    crowd.setColorAt(i, color);
  }
  g.add(crowd);

  // Iconic White Ribbed Cantilever Canopy Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(21, 0.9, length + 6), roofMat);
  roof.position.set(-8.5, 17.6, 0);
  roof.rotation.z = -0.15;
  roof.castShadow = true;
  g.add(roof);

  // Roof steel arch ribs
  for (let z = -72; z <= 72; z += 18) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(22.5, 1.3, 0.65), redMat);
    rib.position.set(-8.5, 18.1, z);
    rib.rotation.z = -0.15;
    g.add(rib);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 17.5, 8), concreteMat);
    pillar.position.set(-16.2, 8.75, z);
    g.add(pillar);
  }

  // Front fascia signboard facing the track
  const signTex = makeBannerTexture('INJE SPEEDIUM', 'GANGWON MOTORSPORT PARK', '#0f172a', '#ef4444');
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 2.2, 64),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  fascia.position.set(1.6, 16.0, 0);
  g.add(fascia);

  return g;
}

function buildPitAndControlComplex() {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const grayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.12, metalness: 0.8 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 });
  const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 });

  const pitLen = 148;

  // Paved Pit Lane Apron between Pit Wall and Pit Building
  const apron = new THREE.Mesh(new THREE.BoxGeometry(20, 0.25, pitLen + 36), tarmacMat);
  apron.position.set(10, 0.1, 0);
  apron.receiveShadow = true;
  g.add(apron);

  // Concrete Pit Wall + Red-White Safety Fence separating track & pit lane
  const pitWall = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, pitLen + 26), wallMat);
  pitWall.position.set(-0.5, 0.7, 0);
  pitWall.castShadow = true;
  g.add(pitWall);

  const wallTopStripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, pitLen + 26), redMat);
  wallTopStripe.position.set(-0.5, 1.35, 0);
  g.add(wallTopStripe);

  // Team Pit Wall Timing Canopies
  for (let z = -48; z <= 48; z += 24) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 6.2), darkMat);
    stand.position.set(1.3, 1.5, z);
    g.add(stand);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.9, 5.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.position.set(0.05, 1.9, z);
    g.add(screen);
  }

  // 3-Story Main Pit Building (1F: 24 Pit Garages, 2F: W Lounge glass, 3F: Hospitality Terrace)
  const building = new THREE.Mesh(new THREE.BoxGeometry(18, 12.2, pitLen), wallMat);
  building.position.set(22, 6.1, 0);
  building.castShadow = true;
  building.receiveShadow = true;
  g.add(building);

  // 1F Garage Shutter Bays (14 pairs)
  for (let z = -65; z <= 65; z += 10) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.8, 7.2), darkMat);
    bay.position.set(12.9, 2.0, z);
    g.add(bay);
    // Warm garage interior glow strip
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.35, 6.4),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    glow.position.set(12.6, 3.7, z);
    g.add(glow);
  }

  // 2F W-Lounge Panoramic Glass Band
  const win2F = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, pitLen - 6), glassMat);
  win2F.position.set(12.9, 6.4, 0);
  g.add(win2F);

  // 3F Press & Observation Balcony + Red Fascia
  const win3F = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, pitLen - 12), glassMat);
  win3F.position.set(12.9, 10.1, 0);
  g.add(win3F);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.85, pitLen + 1), redMat);
  roofTrim.position.set(22, 12.4, 0);
  g.add(roofTrim);

  // Rooftop Banner Board ("INJE SPEEDIUM PIT BUILDING")
  const roofBannerTex = makeBannerTexture('INJE SPEEDIUM · PIT PADDOCK', 'FIA GRADE 2 CIRCUIT', '#0f172a', '#ef4444');
  const roofSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 2.8, 56),
    new THREE.MeshStandardMaterial({ map: roofBannerTex, roughness: 0.4 })
  );
  roofSign.position.set(13.2, 14.2, -18);
  g.add(roofSign);

  // Iconic Tall Glass Race Control Tower right near the Start/Finish Line!
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(13, 24, 15), grayMat);
  towerBase.position.set(19, 12, 34);
  towerBase.castShadow = true;
  g.add(towerBase);

  // Cantilevered 360-degree glass control room on top
  const controlRoom = new THREE.Mesh(new THREE.BoxGeometry(15.2, 5.2, 17.2), glassMat);
  controlRoom.position.set(18, 22.8, 34);
  g.add(controlRoom);

  const towerCap = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.0, 18.2), redMat);
  towerCap.position.set(18, 25.8, 34);
  g.add(towerCap);

  // Rooftop radar & comms mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 7, 8), wallMat);
  mast.position.set(18, 29.5, 34);
  g.add(mast);

  // Digital Position Leaderboard Pylon right next to Start Line
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13.5, 2.6), darkMat);
  pylon.position.set(3.2, 6.75, 16);
  pylon.castShadow = true;
  g.add(pylon);
  const ledTex = makeBannerTexture('1  2  3', 'INJE LIVE', '#090d16', '#22c55e', '#fde047');
  const pylonFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 10.5),
    new THREE.MeshBasicMaterial({ map: ledTex })
  );
  pylonFace.position.set(1.85, 7.2, 16);
  pylonFace.rotation.y = -Math.PI / 2;
  g.add(pylonFace);

  return g;
}

function buildPaddockPlaza() {
  const g = new THREE.Group();
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.22, 145),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  plaza.receiveShadow = true;
  g.add(plaza);

  // Team Paddock Tents & Race Transporter Trucks
  const tentColors = [0xef4444, 0x2563eb, 0x16a34a, 0xf59e0b, 0xf8fafc, 0x06b6d4];
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

  for (let i = 0; i < 6; i++) {
    const z = -52 + i * 21;
    // Team canopy tent
    const canopyMat = new THREE.MeshStandardMaterial({ color: tentColors[i], roughness: 0.55 });
    const tentTop = new THREE.Mesh(new THREE.ConeGeometry(5.5, 2.2, 4), canopyMat);
    tentTop.rotation.y = Math.PI / 4;
    tentTop.position.set(-14, 4.1, z);
    tentTop.castShadow = true;
    g.add(tentTop);
    const tentBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.0, 7.2), whiteMat);
    tentBody.position.set(-14, 1.5, z);
    g.add(tentBody);

    // Race Transporter Semi-Trailer parked behind tent
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(13.5, 3.8, 3.0), canopyMat);
    trailer.position.set(10, 2.4, z);
    trailer.castShadow = true;
    g.add(trailer);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 2.8), darkMat);
    cab.position.set(18.2, 1.9, z);
    g.add(cab);
  }
  return g;
}

function buildInjeHotelAndCondo() {
  const g = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.68 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0x9a826c, roughness: 0.78 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x293548, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15, metalness: 0.7 });

  // Hillside terraced stone foundation pedestal
  const ped = new THREE.Mesh(new THREE.BoxGeometry(142, 34, 34), warmStoneMat);
  ped.position.set(0, -17, 0);
  g.add(ped);

  // 7-Story Inje Speedium Hotel (South wing, terraced circuit-view facade)
  const hotel = new THREE.Mesh(new THREE.BoxGeometry(64, 26, 20), creamMat);
  hotel.position.set(-32, 13, 0);
  hotel.castShadow = true;
  g.add(hotel);

  // 8-Story Inje Speedium Condominium (North wing, slightly taller & angled!)
  const condo = new THREE.Mesh(new THREE.BoxGeometry(62, 31, 20), creamMat);
  condo.position.set(36, 15.5, 4);
  condo.rotation.y = -0.14;
  condo.castShadow = true;
  g.add(condo);

  // Connecting sky-lobby bridge between Hotel & Condo
  const connector = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 14), glassMat);
  connector.position.set(2, 6, 1);
  g.add(connector);

  // Circuit-View Glass Balcony Bands on Hotel (7 floors)
  for (let fl = 0; fl < 6; fl++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(61, 2.0, 20.6), glassMat);
    band.position.set(-32, 3.6 + fl * 3.8, 0);
    g.add(band);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(62, 0.45, 21.0), darkTrimMat);
    rail.position.set(-32, 2.4 + fl * 3.8, 0);
    g.add(rail);
  }

  // Circuit-View Glass Balcony Bands on Condo (8 floors)
  for (let fl = 0; fl < 7; fl++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(59, 2.1, 20.6), glassMat);
    band.position.set(36, 3.6 + fl * 4.0, 4);
    band.rotation.y = -0.14;
    g.add(band);
  }

  // Hotel Sky Lounge Penthouse Cap
  const lounge = new THREE.Mesh(new THREE.BoxGeometry(36, 4.2, 15), glassMat);
  lounge.position.set(-32, 28, 0);
  g.add(lounge);
  const loungeRoof = new THREE.Mesh(new THREE.BoxGeometry(40, 1.0, 17), darkTrimMat);
  loungeRoof.position.set(-32, 30.4, 0);
  g.add(loungeRoof);

  // Prominent Rooftop Signboards
  const hotelTex = makeBannerTexture('INJE SPEEDIUM HOTEL', 'CIRCUIT VIEW RESORT', '#0f172a', '#f59e0b', '#ffffff');
  const hotelSign = new THREE.Mesh(
    new THREE.BoxGeometry(34, 4.8, 0.9),
    new THREE.MeshStandardMaterial({ map: hotelTex, roughness: 0.35 })
  );
  hotelSign.position.set(-32, 33.2, 7.5);
  g.add(hotelSign);

  const condoTex = makeBannerTexture('INJE SPEEDIUM CONDO', 'GANGWON · KOREA', '#1e293b', '#38bdf8', '#ffffff');
  const condoSign = new THREE.Mesh(
    new THREE.BoxGeometry(32, 4.5, 0.9),
    new THREE.MeshStandardMaterial({ map: condoTex, roughness: 0.35 })
  );
  condoSign.position.set(36, 33.4, 11.5);
  condoSign.rotation.y = -0.14;
  g.add(condoSign);

  return g;
}

function buildClassicCarMuseum() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(34, 9.5, 22),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
  );
  body.position.y = 4.75;
  body.castShadow = true;
  g.add(body);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(34.5, 4.2, 18),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.7 })
  );
  glass.position.y = 5.4;
  g.add(glass);

  const tex = makeBannerTexture('CLASSIC CAR MUSEUM', 'INJE SPEEDIUM', '#0f172a', '#facc15');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(22, 2.8, 0.6),
    new THREE.MeshStandardMaterial({ map: tex })
  );
  sign.position.set(0, 11.0, 11);
  g.add(sign);
  return g;
}

function buildLightTowers(track) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.4 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const sfS = track.startFinishS;

  for (let offset = -120; offset <= 160; offset += 56) {
    const f = track.sampleAt(sfS + offset);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 17, 8), poleMat);
      pole.position.copy(f.pos)
        .addScaledVector(f.right, side * (track.halfWidth + 14.5))
        .addScaledVector(f.up, 8.5);
      g.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.8), lampMat);
      head.position.copy(f.pos)
        .addScaledVector(f.right, side * (track.halfWidth + 13.5))
        .addScaledVector(f.up, 17.0);
      head.lookAt(f.pos.clone().addScaledVector(f.up, 1));
      g.add(head);
    }
  }
  return g;
}

function buildOverpassBridges(track) {
  const g = new THREE.Group();
  const bridgeSpecs = [];
  if (track.courseId === 'full') {
    bridgeSpecs.push(
      { s: 1380, title: 'INJE SPEEDIUM · UPHILL', sub: 'ELEVATION +41M', accent: '#ef4444' },
      { s: 3560, title: 'NEXEN · SD MOTO GP', sub: 'MAIN STRAIGHT ENTRY', accent: '#38bdf8' }
    );
  } else if (track.courseId === 'north') {
    bridgeSpecs.push(
      { s: 1380, title: 'INJE NORTH CIRCUIT', sub: 'MOUNTAIN RIDGE', accent: '#f59e0b' }
    );
  } else {
    bridgeSpecs.push(
      { s: 820, title: 'INJE SOUTH CIRCUIT', sub: 'TECHNICAL LOOP', accent: '#22c55e' }
    );
  }

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.35 });
  const span = track.width + track.runoffWidth * 1.4;

  for (const spec of bridgeSpecs) {
    const f = track.sampleAt(spec.s);
    const left = f.right.clone().negate();
    const quat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(left, f.up, f.tangent)
    );

    const bridge = new THREE.Group();
    bridge.position.copy(f.pos);
    bridge.quaternion.copy(quat);

    // Tall concrete/steel piers on both sides
    for (const sx of [-span * 0.5, span * 0.5]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 10.5, 3.2), steelMat);
      pier.position.set(sx, 5.2, 0);
      pier.castShadow = true;
      bridge.add(pier);
    }

    // Enclosed pedestrian overpass deck + vivid sponsor graphics on both sides
    const tex = makeBannerTexture(spec.title, spec.sub, '#0f172a', spec.accent);
    const deckMat = [
      steelMat, steelMat, steelMat, steelMat,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }),
    ];
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span + 2.4, 3.0, 3.4), deckMat);
    deck.position.set(0, 8.8, 0);
    deck.castShadow = true;
    bridge.add(deck);

    g.add(bridge);
  }
  return g;
}

function buildMarshalPosts(track) {
  const g = new THREE.Group();
  const N = track.sampleCount;
  const boothPositions = [];
  const stride = Math.max(40, Math.floor(N / 16));

  for (let i = 30; i < N - 20; i += stride) {
    const s = track.samples[i];
    // Place on inside/safe side of corner outside guardrail
    const side = s.curvature >= 0 ? 1 : -1;
    const pos = s.pos.clone()
      .addScaledVector(s.right, side * (track.halfWidth + track.runoffWidth + 1.8));
    boothPositions.push({ pos, tangent: s.tangent, up: s.up });
  }

  const count = boothPositions.length;
  const boothGeo = new THREE.BoxGeometry(2.4, 2.7, 2.4);
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const roofGeo = new THREE.BoxGeometry(2.9, 0.35, 2.9);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 });

  const booths = new THREE.InstancedMesh(boothGeo, boothMat, count);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, count);
  const dummy = new THREE.Object3D();

  boothPositions.forEach((b, idx) => {
    const yaw = Math.atan2(b.tangent.x, b.tangent.z);
    dummy.position.copy(b.pos).addScaledVector(b.up, 1.35);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    booths.setMatrixAt(idx, dummy.matrix);

    dummy.position.copy(b.pos).addScaledVector(b.up, 2.85);
    dummy.updateMatrix();
    roofs.setMatrixAt(idx, dummy.matrix);
  });

  g.add(booths, roofs);
  return g;
}

function buildTireBarriers(track) {
  const g = new THREE.Group();
  const N = track.sampleCount;
  const blocks = [];

  for (let i = 0; i < N; i += 2) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) > 0.018) {
      const outSide = s.curvature > 0 ? -1 : 1; // outside of corner!
      const pos = s.pos.clone()
        .addScaledVector(s.right, outSide * (track.halfWidth + track.runoffWidth - 0.95));
      blocks.push({ pos, tangent: s.tangent, up: s.up, red: (i / 2) % 2 === 0 });
    }
  }

  if (blocks.length === 0) return g;
  const geo = new THREE.BoxGeometry(1.1, 1.15, 2.4);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const inst = new THREE.InstancedMesh(geo, mat, blocks.length);
  const dummy = new THREE.Object3D();
  const cRed = new THREE.Color(0xdc2626);
  const cWhite = new THREE.Color(0xf8fafc);

  blocks.forEach((b, idx) => {
    dummy.position.copy(b.pos).addScaledVector(b.up, 0.58);
    dummy.rotation.set(0, Math.atan2(b.tangent.x, b.tangent.z), 0);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
    inst.setColorAt(idx, b.red ? cRed : cWhite);
  });

  g.add(inst);
  return g;
}

function buildRetainingWalls(track) {
  const g = new THREE.Group();
  const N = track.sampleCount;
  const panels = [];

  // Inje Speedium's signature concrete hillside retaining walls on steep uphill/downhill slopes!
  for (let i = 0; i < N; i += 3) {
    const s = track.samples[i];
    if (Math.abs(s.slope) > 0.048) {
      const side = s.curvature >= 0 ? -1 : 1;
      const pos = s.pos.clone()
        .addScaledVector(s.right, side * (track.halfWidth + track.runoffWidth + 2.8));
      panels.push({ pos, tangent: s.tangent, up: s.up });
    }
  }

  if (panels.length === 0) return g;
  const geo = new THREE.BoxGeometry(1.6, 5.8, 7.6);
  const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92 });
  const inst = new THREE.InstancedMesh(geo, mat, panels.length);
  const dummy = new THREE.Object3D();

  panels.forEach((p, idx) => {
    dummy.position.copy(p.pos).addScaledVector(p.up, 2.2);
    dummy.rotation.set(0, Math.atan2(p.tangent.x, p.tangent.z), 0);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
  });

  g.add(inst);
  return g;
}

function buildPineForest(track) {
  const forest = new THREE.Group();
  const candidates = [];
  const clearance = track.halfWidth + track.runoffWidth + 14;

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1150; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 65 + rand() * 980;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Keep Grandstand, Pit Complex, Paddock Plaza, Hotel/Condo, and Classic Car Museum footprint clear!
    if (x > -115 && x < 285 && z > -275 && z < 45) continue;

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
    if (tooClose) continue;

    const distFromCenter = Math.hypot(x, z);
    let y = 1.5 + Math.sin(x * 0.012) * 1.4 + Math.cos(z * 0.011) * 1.4;
    if (distFromCenter > 620) {
      const m = (distFromCenter - 620) / 720;
      const ridge =
        Math.sin(x * 0.007 + 1.2) * Math.cos(z * 0.006) * 75 +
        Math.sin(x * 0.018 - z * 0.015) * 32 +
        118;
      y += Math.pow(m, 1.35) * Math.max(32, ridge);
    } else if (bestDistSq < 2400) {
      y = Math.max(y, nearestY - 9);
    }

    candidates.push({
      x,
      y,
      z,
      scale: 0.85 + rand() * 1.2,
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

  for (let i = 0; i < 18; i++) {
    const cloud = new THREE.Group();
    const angle = (i / 18) * Math.PI * 2 + 0.3;
    const dist = 320 + (i % 3) * 190;
    cloud.position.set(Math.cos(angle) * dist, 145 + (i % 4) * 20, Math.sin(angle) * dist);

    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(puffGeo, mat);
      puff.position.set((p - 1.5) * 16, (p % 2) * 4.5, (p % 2 - 0.5) * 7);
      const sx = 17 + (p === 1 || p === 2 ? 8 : 0);
      puff.scale.set(sx, 8.5 + (p % 2) * 3, 13);
      cloud.add(puff);
    }
    g.add(cloud);
  }
  return g;
}
