import * as THREE from 'three';

export const LIVERY_COLORS = [
  { id: 'crimson',  name: '크림슨 레드', primary: 0xe6243b, accent: 0xffffff, rim: 0xff4757 },
  { id: 'yamaha',   name: '레이싱 블루', primary: 0x1d4ed8, accent: 0xf8fafc, rim: 0x38bdf8 },
  { id: 'kawa',     name: '라임 그린',   primary: 0x22c55e, accent: 0x111827, rim: 0x4ade80 },
  { id: 'sunset',   name: '선셋 옐로우', primary: 0xf59e0b, accent: 0x1e293b, rim: 0xfde047 },
  { id: 'sakura',   name: '사쿠라 핑크', primary: 0xf43f8e, accent: 0xffffff, rim: 0xf9a8d4 },
  { id: 'carbon',   name: '카본 블랙',   primary: 0x1f2937, accent: 0xff6b00, rim: 0xf97316 },
  { id: 'mint',     name: '민트 시안',   primary: 0x06b6d4, accent: 0xffffff, rim: 0x67e8f9 },
  { id: 'ktm',      name: '오렌지 팩토리', primary: 0xf97316, accent: 0x0f172a, rim: 0xfb923c },
];

export const BIKE_SPECS = {
  superbike: {
    id: 'superbike',
    name: '슈퍼바이크 1000cc',
    raceClass: 'open',
    maxSpeedKmh: 288,
    accel: 34.0,
    brake: 48.0,
    turnRate: 1.82,
    leanSpeed: 3.9,
    maxLeanDeg: 52,
    grip: 1.0,
    wheeliePower: 1.08,
    engineBaseHz: 92,
    engineProfile: 'inline4',
    uiStats: { speed: 96, accel: 92, handling: 76 },
  },
  naked: {
    id: 'naked',
    name: '미들급 네이키드 800cc',
    raceClass: 'open',
    maxSpeedKmh: 262,
    accel: 35.5,
    brake: 49.0,
    turnRate: 2.0,
    leanSpeed: 4.3,
    maxLeanDeg: 51,
    grip: 1.06,
    wheeliePower: 1.15,
    engineBaseHz: 70,
    engineProfile: 'twin',
    uiStats: { speed: 84, accel: 90, handling: 85 },
  },
  ninja400: {
    id: 'ninja400',
    name: '닌자 400 (399cc)',
    raceClass: 'quarter',
    maxSpeedKmh: 232,
    accel: 31.5,
    brake: 50.5,
    turnRate: 2.12,
    leanSpeed: 4.6,
    maxLeanDeg: 52.5,
    grip: 1.13,
    wheeliePower: 0.96,
    engineBaseHz: 82,
    engineProfile: 'twin',
    uiStats: { speed: 75, accel: 82, handling: 91 },
  },
  r3: {
    id: 'r3',
    name: 'YZF-R3 (321cc)',
    raceClass: 'quarter',
    maxSpeedKmh: 222,
    accel: 30.2,
    brake: 51.0,
    turnRate: 2.19,
    leanSpeed: 4.8,
    maxLeanDeg: 53.5,
    grip: 1.17,
    wheeliePower: 0.92,
    engineBaseHz: 98,
    engineProfile: 'twin',
    uiStats: { speed: 71, accel: 78, handling: 95 },
  },
  minigp: {
    id: 'minigp',
    name: '미니 GP 250cc',
    raceClass: 'mini',
    maxSpeedKmh: 204,
    accel: 28.5,
    brake: 52.5,
    turnRate: 2.28,
    leanSpeed: 5.1,
    maxLeanDeg: 54,
    grip: 1.22,
    wheeliePower: 0.86,
    engineBaseHz: 118,
    engineProfile: 'single',
    uiStats: { speed: 64, accel: 72, handling: 98 },
  },
};

function createNumberTexture(numberText, bgHex, fgHex = '#111827') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);

  // Cute racing plate border
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.roundRect(10, 14, 108, 100, 20);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = '#111827';
  ctx.stroke();

  ctx.fillStyle = fgHex;
  ctx.font = 'italic 900 66px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numberText), 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an articulated 3D SD Motorcycle + Rider rig.
 * Forward direction is +Z, Up is +Y, Right is -X (so Three.js lookAt/rotation matches standard +Z forward).
 * Ground contact patch is at Y = 0.
 */
export function createSDBikeRig(config = {}) {
  const {
    bikeType = 'superbike',
    colorId = 'crimson',
    helmetStyle = 'aero',
    raceNumber = 46,
    isGhost = false,
  } = config;

  const livery = LIVERY_COLORS.find((c) => c.id === colorId) || LIVERY_COLORS[0];
  const isMini = bikeType === 'minigp';
  const isNaked = bikeType === 'naked';
  const isNinja400 = bikeType === 'ninja400';
  const isR3 = bikeType === 'r3';
  const isQuarter = isNinja400 || isR3;

  const makeMat = (opts) => {
    if (isGhost) {
      return new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.38,
        roughness: 0.2,
      });
    }
    return new THREE.MeshStandardMaterial(opts);
  };

  const primaryMat = makeMat({ color: livery.primary, roughness: 0.25, metalness: 0.25 });
  const accentMat = makeMat({ color: livery.accent, roughness: 0.35, metalness: 0.15 });
  const darkMetalMat = makeMat({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
  const silverMat = makeMat({ color: 0xd1d5db, roughness: 0.3, metalness: 0.85 });
  const tireMat = makeMat({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
  const rimMat = makeMat({ color: livery.rim, roughness: 0.3, metalness: 0.5 });
  const visorMat = makeMat({ color: 0x0f172a, roughness: 0.08, metalness: 0.9 });
  const glassMat = makeMat({
    color: 0x93c5fd,
    transparent: true,
    opacity: isGhost ? 0.25 : 0.42,
    roughness: 0.1,
    metalness: 0.3,
  });
  const suitDarkMat = makeMat({ color: 0x1f2937, roughness: 0.65 });
  const goldMat = makeMat({ color: 0xfacc15, roughness: 0.3, metalness: 0.75 });

  // Hierarchy: root -> leanPivot -> pitchPivot (at rear wheel contact) -> chassisGroup
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const scaleFactor = isMini ? 0.87 : (isQuarter ? 0.94 : 1.0);
  const wheelRadius = isMini ? 0.34 : (isQuarter ? 0.365 : 0.38);
  const wheelWidth = isMini ? 0.25 : (isQuarter ? 0.21 : 0.23);
  const rearZ = isMini ? -0.64 : (isQuarter ? -0.73 : -0.78);
  const frontZ = isMini ? 0.68 : (isQuarter ? 0.77 : 0.82);

  // Pitch pivot sits at the rear tire contact patch so wheelie rotates cleanly around rear tire!
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0, rearZ);
  leanPivot.add(pitchPivot);

  const chassis = new THREE.Group();
  chassis.position.set(0, 0, -rearZ);
  chassis.scale.setScalar(scaleFactor);
  pitchPivot.add(chassis);

  // ---------- Helper: Build cute chubby SD Wheel ----------
  const buildWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius - 0.09, wheelWidth * 0.48, 12, 22),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = !isGhost;
    wg.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.58, wheelRadius * 0.58, wheelWidth * 0.72, 12),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);

    // Brake disc & spoke bars so spin is clearly visible!
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(wheelWidth * 0.82, wheelRadius * 1.15, 0.06),
      silverMat
    );
    wg.add(spoke);
    const spoke2 = spoke.clone();
    spoke2.rotation.x = Math.PI / 2;
    wg.add(spoke2);
    return wg;
  };

  // Rear Wheel + Swingarm
  const rearWheel = buildWheel();
  rearWheel.position.set(0, wheelRadius, rearZ);
  chassis.add(rearWheel);

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.75), silverMat);
  swingarm.position.set(0, wheelRadius + 0.04, rearZ + 0.32);
  chassis.add(swingarm);

  // Engine Block + Lower Belly Pan
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.66), darkMetalMat);
  engine.position.set(0, 0.52, -0.02);
  engine.castShadow = !isGhost;
  chassis.add(engine);

  // Side / Under-tail Race Exhaust Muffler
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.085, 0.72, 10),
    silverMat
  );
  exhaustPipe.rotation.x = Math.PI / 2 - 0.25;
  exhaustPipe.position.set(-0.24, 0.54, rearZ + 0.12);
  chassis.add(exhaustPipe);

  // Exhaust Backfire Flame Cone
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff7b00,
    transparent: true,
    opacity: 0.0,
  });
  const exhaustFlame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 8), flameMat);
  exhaustFlame.rotation.x = -Math.PI / 2 - 0.25;
  exhaustFlame.position.set(-0.24, 0.63, rearZ - 0.34);
  chassis.add(exhaustFlame);

  // Fuel Tank (SD chubby sculpted look)
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), primaryMat);
  tank.scale.set(0.92, 0.78, 1.38);
  tank.position.set(0, 0.92, 0.12);
  tank.castShadow = !isGhost;
  chassis.add(tank);

  // Seat & Tail Cowl
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.52), suitDarkMat);
  seat.position.set(0, 0.85, -0.35);
  chassis.add(seat);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), primaryMat);
  tail.rotation.x = -Math.PI / 2 + 0.24;
  tail.scale.set(1.05, 1.0, 0.65);
  tail.position.set(0, 0.98, -0.78);
  tail.castShadow = !isGhost;
  chassis.add(tail);

  // Glowing LED Tail Light
  const tailLightMat = makeMat({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.5,
  });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.06), tailLightMat);
  tailLight.position.set(0, 1.01, -1.07);
  chassis.add(tailLight);

  // ---------- Bike-Type Specific Fairings & Styling ----------
  const numTex = createNumberTexture(raceNumber, `#${livery.primary.toString(16).padStart(6, '0')}`);
  const numPlateMat = isGhost ? primaryMat : new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.3 });

  if (isNaked) {
    // Exposed colorful Trellis Frame tubes!
    const tubeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.75, 6);
    for (const sx of [-0.21, 0.21]) {
      const tube1 = new THREE.Mesh(tubeGeo, accentMat);
      tube1.rotation.x = Math.PI / 2 - 0.35;
      tube1.position.set(sx, 0.72, 0.05);
      chassis.add(tube1);
      const tube2 = new THREE.Mesh(tubeGeo, accentMat);
      tube2.rotation.x = Math.PI / 2 + 0.4;
      tube2.position.set(sx, 0.62, 0.05);
      chassis.add(tube2);
    }
    // Lower chin spoiler
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.54), primaryMat);
    chin.position.set(0, 0.32, 0.15);
    chassis.add(chin);
  } else {
    // Full Aero Fairing (Superbike or chubby Mini GP)
    const sideFairingGeo = new THREE.BoxGeometry(0.54, 0.56, 0.88);
    const fairing = new THREE.Mesh(sideFairingGeo, primaryMat);
    fairing.position.set(0, 0.64, 0.28);
    fairing.castShadow = !isGhost;
    chassis.add(fairing);

    // Accent racing stripe on side fairings
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.565, 0.12, 0.72), accentMat);
    stripe.position.set(0, 0.68, 0.28);
    chassis.add(stripe);

    // MotoGP front aero winglets on Superbike
    if (bikeType === 'superbike') {
      for (const sx of [-0.34, 0.34]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.24), darkMetalMat);
        wing.position.set(sx, 0.76, 0.58);
        wing.rotation.z = sx > 0 ? -0.18 : 0.18;
        chassis.add(wing);
      }
    } else if (isNinja400) {
      // Ninja 400 sharp angular layered side air-vent fins & chin spoiler!
      for (const sx of [-0.29, 0.29]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.54), darkMetalMat);
        fin.position.set(sx, 0.62, 0.34);
        fin.rotation.x = 0.22;
        chassis.add(fin);
      }
      const chin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.42), darkMetalMat);
      chin.position.set(0, 0.33, 0.44);
      chassis.add(chin);
    } else if (isR3) {
      // YZF-R3 sleek recessed side gills & compact athletic belly pan
      for (const sx of [-0.28, 0.28]) {
        const gill = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.42), accentMat);
        gill.position.set(sx, 0.74, 0.32);
        gill.rotation.x = -0.18;
        chassis.add(gill);
      }
    }
  }

  // ---------- Front Fork + Steering Assembly ----------
  const frontFork = new THREE.Group();
  frontFork.position.set(0, 0.86, frontZ - 0.24);
  chassis.add(frontFork);

  // Upside-down Gold Racing Forks
  for (const sx of [-0.16, 0.16]) {
    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.86, 8), goldMat);
    forkTube.position.set(sx, -0.22, 0.12);
    forkTube.rotation.x = -0.34;
    frontFork.add(forkTube);
  }

  // Front Wheel (child of frontFork so it steers!)
  const frontWheel = buildWheel();
  frontWheel.position.set(0, wheelRadius - 0.86, 0.24);
  frontFork.add(frontWheel);

  // Front Fender
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.42), primaryMat);
  fender.position.set(0, wheelRadius - 0.5, 0.26);
  frontFork.add(fender);

  // Handlebars + Grips
  const barWidth = isNaked ? 0.84 : 0.72;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, barWidth, 8), darkMetalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.18, -0.02);
  frontFork.add(bar);

  // Nose Cowl / Headlight + Number Plate
  if (isNaked) {
    // Dual aggressive round LED headlights
    const hlBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.22), darkMetalMat);
    hlBody.position.set(0, 0.08, 0.22);
    frontFork.add(hlBody);
    const ledMat = makeMat({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.8 });
    for (const sx of [-0.11, 0.11]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), ledMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(sx, 0.08, 0.33);
      frontFork.add(lamp);
    }
    const numMini = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.22), numPlateMat);
    numMini.position.set(0, 0.28, 0.18);
    numMini.rotation.x = -0.35;
    frontFork.add(numMini);
  } else {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), primaryMat);
    nose.scale.set(isQuarter ? 0.88 : 0.95, isNinja400 ? 0.76 : 0.82, isQuarter ? 1.24 : 1.15);
    nose.position.set(0, 0.12, 0.24);
    frontFork.add(nose);

    const screen = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glassMat);
    screen.scale.set(0.86, isR3 ? 0.82 : 0.7, 1.12);
    screen.position.set(0, isR3 ? 0.34 : 0.3, 0.15);
    frontFork.add(screen);

    // Distinct Quarter-Class Face Details!
    const ledMat = makeMat({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.7 });
    if (isR3) {
      // Iconic YZF-R3 central M1-style Ram-Air center duct + slim twin LED eyes!
      const duct = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.14), darkMetalMat);
      duct.position.set(0, 0.06, 0.52);
      frontFork.add(duct);
      for (const sx of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.08), ledMat);
        eye.position.set(sx, 0.08, 0.50);
        eye.rotation.z = sx > 0 ? 0.2 : -0.2;
        frontFork.add(eye);
      }
    } else if (isNinja400) {
      // Iconic Ninja 400 sharp angled twin headlights & aggressive chin brow!
      for (const sx of [-0.13, 0.13]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.1), ledMat);
        eye.position.set(sx, 0.06, 0.52);
        eye.rotation.z = sx > 0 ? 0.34 : -0.34;
        eye.rotation.y = sx > 0 ? 0.22 : -0.22;
        frontFork.add(eye);
      }
    }

    const numPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.28), numPlateMat);
    numPlate.position.set(0, isQuarter ? 0.25 : 0.18, isQuarter ? 0.48 : 0.56);
    numPlate.rotation.x = -0.45;
    frontFork.add(numPlate);
  }

  // ---------- ADORABLE SD RIDER ----------
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.92, -0.18);
  chassis.add(riderGroup);

  // Compact Racing Suit Torso (tucked forward)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.28, 8, 12), primaryMat);
  torso.position.set(0, 0.28, 0.08);
  torso.rotation.x = isNaked ? 0.32 : 0.55;
  torso.castShadow = !isGhost;
  riderGroup.add(torso);

  // Racing aerodynamic speed hump on back!
  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.26), accentMat);
  hump.position.set(0, 0.44, -0.12);
  hump.rotation.x = 0.5;
  riderGroup.add(hump);

  // Cute Chibi Arms reaching for handlebars
  for (const sx of [-0.26, 0.26]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 8), suitDarkMat);
    arm.position.set(sx, 0.26, 0.34);
    arm.rotation.x = 1.15;
    arm.rotation.z = sx > 0 ? 0.22 : -0.22;
    riderGroup.add(arm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), accentMat);
    glove.position.set(sx * 1.1, 0.16, 0.56);
    riderGroup.add(glove);
  }

  // Articulated Legs (flare outward for Knee-Down hang-off!)
  const makeLeg = (sideSign) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(sideSign * 0.16, 0.05, -0.04);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 8), suitDarkMat);
    thigh.position.set(sideSign * 0.06, -0.06, 0.12);
    thigh.rotation.x = 1.05;
    legPivot.add(thigh);

    // Bright Knee Slider Puck!
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.14), goldMat);
    slider.position.set(sideSign * 0.16, -0.14, 0.26);
    legPivot.add(slider);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.24), primaryMat);
    boot.position.set(sideSign * 0.08, -0.34, 0.06);
    legPivot.add(boot);

    return legPivot;
  };

  // In +Z forward, +X is rider's LEFT, -X is rider's RIGHT
  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);
  riderGroup.add(leftLeg, rightLeg);

  // ---------- OVERSIZED SD HELMET (Star of the show!) ----------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, isNaked ? 0.18 : 0.3);
  riderGroup.add(headGroup);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 16), primaryMat);
  helmetShell.scale.set(1.0, 0.96, 1.08);
  helmetShell.castShadow = !isGhost;
  headGroup.add(helmetShell);

  // Racing center stripe on helmet
  const helmetStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.365, 0.042, 8, 20, Math.PI * 1.1),
    accentMat
  );
  helmetStripe.rotation.y = Math.PI / 2;
  helmetStripe.rotation.z = -0.3;
  headGroup.add(helmetStripe);

  // Glossy Curved Visor + Cute Expressive Eyes Hint
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.355, 16, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.3, Math.PI * 0.34),
    visorMat
  );
  visor.position.set(0, 0.02, 0.06);
  headGroup.add(visor);

  // Helmet Accessories!
  if (helmetStyle === 'aero') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.28), accentMat);
    fin.position.set(0, 0.16, -0.34);
    fin.rotation.x = 0.25;
    headGroup.add(fin);
  } else if (helmetStyle === 'cat') {
    const earGeo = new THREE.ConeGeometry(0.12, 0.26, 4);
    const innerGeo = new THREE.ConeGeometry(0.065, 0.16, 4);
    const pinkMat = makeMat({ color: 0xfda4af, roughness: 0.4 });
    for (const sx of [-0.2, 0.2]) {
      const ear = new THREE.Mesh(earGeo, primaryMat);
      ear.position.set(sx, 0.35, -0.02);
      ear.rotation.z = sx > 0 ? -0.35 : 0.35;
      ear.rotation.y = Math.PI / 4;
      headGroup.add(ear);

      const inner = new THREE.Mesh(innerGeo, pinkMat);
      inner.position.set(sx, 0.34, 0.04);
      inner.rotation.z = sx > 0 ? -0.35 : 0.35;
      headGroup.add(inner);
    }
  } else if (helmetStyle === 'horns') {
    const hornMat = makeMat({ color: 0xef4444, roughness: 0.25, metalness: 0.2 });
    const hornGeo = new THREE.ConeGeometry(0.08, 0.32, 8);
    for (const sx of [-0.19, 0.19]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(sx, 0.36, 0.06);
      horn.rotation.z = sx > 0 ? -0.45 : 0.45;
      horn.rotation.x = 0.35;
      headGroup.add(horn);
    }
  } else if (helmetStyle === 'wings') {
    const wingMat = makeMat({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0.2, roughness: 0.25 });
    for (const sx of [-0.36, 0.36]) {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.36), wingMat);
      w1.position.set(sx, 0.14, -0.14);
      w1.rotation.z = sx > 0 ? 0.55 : -0.55;
      w1.rotation.y = sx > 0 ? -0.35 : 0.35;
      headGroup.add(w1);
    }
  } else if (helmetStyle === 'visor') {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.04, 6, 20), darkMetalMat);
    strap.rotation.x = Math.PI / 2 - 0.25;
    strap.position.set(0, 0.16, 0);
    headGroup.add(strap);
    for (const sx of [-0.14, 0.14]) {
      const goggle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 12), goldMat);
      goggle.rotation.x = Math.PI / 2 - 0.2;
      goggle.position.set(sx, 0.2, 0.34);
      headGroup.add(goggle);
    }
  }

  // Knee-down spark burst (tiny bright star near left/right knee)
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 });
  const sparkMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), sparkMat);
  chassis.add(sparkMesh);

  return {
    root,
    leanPivot,
    pitchPivot,
    chassis,
    frontFork,
    frontWheel,
    rearWheel,
    riderGroup,
    headGroup,
    leftLeg,
    rightLeg,
    exhaustFlame,
    flameMat,
    tailLightMat,
    sparkMesh,
    sparkMat,
    wheelRadius,
    /**
     * Update all dynamic visual animations each frame.
     * leanRad: >0 leans right (-X side), <0 leans left (+X side)
     * wheelieRad: >0 pitches nose up
     */
    animate({ speedMs, leanRad, steerRad, wheelieRad, brakeAmount, backfire, dt, time }) {
      const wheelSpin = (speedMs / wheelRadius) * dt;
      frontWheel.rotation.x += wheelSpin * (wheelieRad > 0.06 ? 0.25 : 1.0);
      rearWheel.rotation.x += wheelSpin;

      // Lean roll around Z: positive leanRad = lean right (-X side down => +Z roll? Wait:
      // Right-hand rule on +Z axis: rotating +theta moves +Y toward -X (Right side!).
      // YES! So leanPivot.rotation.z = +leanRad leans toward the RIGHT (-X)!
      leanPivot.rotation.z = leanRad;

      // Wheelie pitches nose (+Z) UP -> rotation around X by -wheelieRad!
      // Nose dive under braking -> small positive X rotation!
      const diveRad = brakeAmount * 0.065;
      pitchPivot.rotation.x = -wheelieRad + diveRad;

      // Subtle fork steer
      frontFork.rotation.y = steerRad * 0.28;

      // SD Rider Hang-Off & Knee-Down animation!
      const leanNorm = THREE.MathUtils.clamp(leanRad / 0.85, -1, 1);
      riderGroup.position.x = -leanNorm * 0.24;
      riderGroup.rotation.z = leanNorm * 0.22;
      // Keep head slightly counter-level looking into the corner apex!
      headGroup.rotation.z = -leanNorm * 0.34;
      headGroup.rotation.y = -leanNorm * 0.42;

      // Flare inside knee out for Knee-Down!
      if (leanNorm > 0.15) {
        rightLeg.rotation.z = -leanNorm * 0.72;
        leftLeg.rotation.z = 0;
      } else if (leanNorm < -0.15) {
        leftLeg.rotation.z = -leanNorm * 0.72;
        rightLeg.rotation.z = 0;
      } else {
        leftLeg.rotation.z = 0;
        rightLeg.rotation.z = 0;
      }

      // Brake tail light glow
      if (!isGhost) {
        tailLightMat.emissiveIntensity = 1.2 + brakeAmount * 3.8;
      }

      // Exhaust backfire pop
      if (backfire > 0.01) {
        flameMat.opacity = Math.min(0.95, backfire);
        const s = 0.7 + Math.random() * 0.6;
        exhaustFlame.scale.set(s, 0.8 + backfire * 0.8, s);
      } else {
        flameMat.opacity = 0;
      }

      // Knee slider sparks when knee-down at speed!
      const absLean = Math.abs(leanRad);
      if (!isGhost && absLean > 0.73 && speedMs > 22) {
        sparkMat.opacity = 0.65 + Math.sin(time * 55) * 0.35;
        sparkMesh.position.set(leanRad > 0 ? -0.58 : 0.58, 0.38, -0.05);
        sparkMesh.rotation.set(time * 22, time * 17, 0);
        sparkMesh.scale.setScalar(0.6 + Math.random() * 0.9);
      } else {
        sparkMat.opacity = 0;
      }
    },
  };
}
