import * as THREE from 'three';

export const COURSE_DEFS = {
  full: {
    id: 'full',
    name: '인제스피디움 풀코스',
    shortLabel: 'INJE FULL · 3.908KM',
    displayLengthKm: 3.908,
    corners: 19,
    trackWidth: 14.5,
    runoffWidth: 9.0,
    samples: 900,
    // Clockwise around Gangwon mountain slope with dramatic 36m+ elevation swings
    points: [
      [-175, 12.0, -130], // Main straight entry
      [-55,  12.0, -130], // Start / Finish line zone
      [75,   12.0, -130], // End of grandstand
      [195,  11.5, -130], // Heavy braking T1
      [275,  16.5, -108], // T1 Uphill right sweep
      [322,  25.5, -38],  // T2 Steep uphill climb
      [280,  33.0, 32],   // T3 Triple-apex exit
      [208,  36.5, 18],   // T4 Hotel Overlook left crest
      [158,  41.0, 76],   // T5 Mountain ridge right
      [226,  45.0, 152],  // T6 Highest peak blind crest!
      [172,  38.0, 224],  // T7 Fast downhill right
      [78,   29.0, 214],  // T8 Compression dip
      [26,   34.5, 148],  // T9 Uphill left-right
      [-38,  36.0, 196],  // T10 Crest before plunge
      [-126, 23.0, 244],  // T11 Steep downhill plunge!
      [-224, 11.5, 214],  // T12 Downhill braking hairpin
      [-260, 8.0,  128],  // T13 Valley hairpin
      [-166, 11.5, 92],   // T14 Technical S-curve
      [-112, 16.0, 26],   // T15 Mid-course chicane
      [-216, 17.0, -14],  // T16 Tight right-left
      [-276, 14.0, -70],  // T17-18 Sweep back north
      [-248, 12.5, -120], // T19 Final corner onto main straight
    ],
  },
  north: {
    id: 'north',
    name: '인제스피디움 북코스',
    shortLabel: 'INJE NORTH · 2.577KM',
    displayLengthKm: 2.577,
    corners: 12,
    trackWidth: 14.5,
    runoffWidth: 9.0,
    samples: 660,
    points: [
      [-175, 12.0, -130],
      [-55,  12.0, -130],
      [75,   12.0, -130],
      [195,  11.5, -130],
      [275,  16.5, -108],
      [322,  25.5, -38],
      [280,  33.0, 32],
      [208,  36.5, 18],
      [158,  41.0, 76],
      [226,  45.0, 152],
      [172,  38.0, 224],
      [78,   29.0, 214],
      [20,   33.0, 146],  // North-South cutoff entry
      [-45,  24.0, 84],   // Fast downhill linking chute
      [-112, 16.5, 26],   // Rejoin T15
      [-216, 17.0, -14],
      [-276, 14.0, -70],
      [-248, 12.5, -120],
    ],
  },
  south: {
    id: 'south',
    name: '인제스피디움 남코스',
    shortLabel: 'INJE SOUTH · 1.375KM',
    displayLengthKm: 1.375,
    corners: 8,
    trackWidth: 13.8,
    runoffWidth: 8.5,
    samples: 460,
    points: [
      [-150, 10.5, 118],
      [-48,  10.5, 118],  // South Start/Finish straight
      [48,   12.0, 126],
      [108,  19.0, 168],  // T1 Uphill right
      [74,   25.5, 236],  // T2 Blind ridge hairpin
      [-24,  22.5, 228],  // T3 Technical left
      [-114, 14.0, 256],  // T4 Downhill dive
      [-210, 8.0,  218],  // T5 Valley hairpin
      [-236, 9.5,  144],  // T6-T7 Double apex right
      [-198, 10.5, 118],  // T8 Exit onto South straight
    ],
  },
};

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base tarmac
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain noise
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 36 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Darker rubberized racing groove near center
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  grad.addColorStop(0.22, 'rgba(15,17,22,0.22)');
  grad.addColorStop(0.5, 'rgba(12,14,18,0.34)');
  grad.addColorStop(0.78, 'rgba(15,17,22,0.22)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // White track limit lines on left & right edges
  ctx.fillStyle = 'rgba(245, 248, 255, 0.92)';
  ctx.fillRect(14, 0, 12, 512);
  ctx.fillRect(486, 0, 12, 512);

  // Faint center guide ticks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(254, 0, 4, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Red & White FIA curbs
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 128, 64, 128);

  // Subtle grip grooves
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 64, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunoffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Left inner shoulder -> gravel/grass blend
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#4d7c3f');
  g.addColorStop(0.35, '#8a8270'); // gravel edge
  g.addColorStop(0.55, '#4b7b3e');
  g.addColorStop(1.0, '#365e2d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(text, bg = '#ffffff', fg = '#111827', border = '#ef4444') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = fg;
  ctx.font = '900 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class InjeTrack {
  constructor(courseId = 'full') {
    this.def = COURSE_DEFS[courseId] || COURSE_DEFS.full;
    this.courseId = this.def.id;
    this.width = this.def.trackWidth;
    this.halfWidth = this.width * 0.5;
    this.runoffWidth = this.def.runoffWidth;
    this.wallHalfWidth = this.halfWidth + this.runoffWidth - 0.8;

    const vecPoints = this.def.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(vecPoints, true, 'catmullrom', 0.45);
    this.length = this.curve.getLength();
    this.sampleCount = this.def.samples;
    this.step = this.length / this.sampleCount;

    this.samples = [];
    this._buildSamples();

    this.group = new THREE.Group();
    this.startLights = [];
    this._buildMeshes();
    this._computeBounds();
  }

  _buildSamples() {
    const N = this.sampleCount;
    const rawPoints = this.curve.getSpacedPoints(N);
    const upWorld = new THREE.Vector3(0, 1, 0);

    // First pass: position, tangent, horizontal right
    for (let i = 0; i < N; i++) {
      const pPrev = rawPoints[(i - 1 + N) % N];
      const pCurr = rawPoints[i];
      const pNext = rawPoints[(i + 1) % N];

      const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, upWorld).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      this.samples.push({
        s: i * this.step,
        pos: pCurr.clone(),
        tangent,
        right,
        up,
        curvature: 0,
        bankAngle: 0,
        slope: tangent.y,
        curbLeft: false,
        curbRight: false,
      });
    }

    // Second pass: signed curvature (positive = right turn, negative = left turn)
    for (let i = 0; i < N; i++) {
      const sPrev = this.samples[(i - 3 + N) % N];
      const sCurr = this.samples[i];
      const sNext = this.samples[(i + 3) % N];

      const t1 = new THREE.Vector2(sPrev.tangent.x, sPrev.tangent.z).normalize();
      const t2 = new THREE.Vector2(sNext.tangent.x, sNext.tangent.z).normalize();
      const cross = t1.x * t2.y - t1.y * t2.x; // >0 = turning right (clockwise in XZ)
      const dot = THREE.MathUtils.clamp(t1.dot(t2), -1, 1);
      const angle = Math.atan2(cross, dot);
      const dist = 6 * this.step;
      sCurr.curvature = angle / dist;
    }

    // Smooth curvature & apply subtle motorcycle-friendly banking
    const smoothed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let acc = 0;
      for (let k = -4; k <= 4; k++) {
        acc += this.samples[(i + k + N) % N].curvature;
      }
      smoothed[i] = acc / 9;
    }

    for (let i = 0; i < N; i++) {
      const sm = this.samples[i];
      sm.curvature = smoothed[i];
      // Bank slightly into corners (up to ~6.5 deg)
      sm.bankAngle = THREE.MathUtils.clamp(-sm.curvature * 3.8, -0.115, 0.115);

      const qBank = new THREE.Quaternion().setFromAxisAngle(sm.tangent, sm.bankAngle);
      sm.right.applyQuaternion(qBank).normalize();
      sm.up.applyQuaternion(qBank).normalize();

      // Place curbs on corner apexes & exits
      if (sm.curvature > 0.0085) {
        sm.curbRight = true; // inside of right turn
        if (sm.curvature > 0.015) sm.curbLeft = true;
      } else if (sm.curvature < -0.0085) {
        sm.curbLeft = true; // inside of left turn
        if (sm.curvature < -0.015) sm.curbRight = true;
      }
    }
  }

  _computeBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const s of this.samples) {
      minX = Math.min(minX, s.pos.x);
      maxX = Math.max(maxX, s.pos.x);
      minZ = Math.min(minZ, s.pos.z);
      maxZ = Math.max(maxZ, s.pos.z);
      minY = Math.min(minY, s.pos.y);
      maxY = Math.max(maxY, s.pos.y);
    }
    this.bounds = { minX, maxX, minZ, maxZ, minY, maxY };
  }

  wrapS(s) {
    let r = s % this.length;
    if (r < 0) r += this.length;
    return r;
  }

  /**
   * Interpolated track frame at distance s along centerline.
   */
  sampleAt(s, out = null) {
    const ws = this.wrapS(s);
    const f = ws / this.step;
    const i0 = Math.floor(f) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const t = f - Math.floor(f);

    const a = this.samples[i0];
    const b = this.samples[i1];

    const res = out || {
      s: ws,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      curvature: 0,
      slope: 0,
      curbLeft: false,
      curbRight: false,
    };

    res.s = ws;
    res.pos.lerpVectors(a.pos, b.pos, t);
    res.tangent.lerpVectors(a.tangent, b.tangent, t).normalize();
    res.right.lerpVectors(a.right, b.right, t).normalize();
    res.up.lerpVectors(a.up, b.up, t).normalize();
    res.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, t);
    res.slope = THREE.MathUtils.lerp(a.slope, b.slope, t);
    res.curbLeft = a.curbLeft || b.curbLeft;
    res.curbRight = a.curbRight || b.curbRight;
    return res;
  }

  /**
   * Convert (s, lateralOffset, heightOffset) into world position.
   */
  getWorldPos(s, lateral = 0, height = 0, target = new THREE.Vector3()) {
    const frame = this.sampleAt(s);
    target.copy(frame.pos)
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.up, height);
    return target;
  }

  /**
   * Look-ahead recommended speed (m/s) for AI & corner indicators.
   */
  getCornerDifficultyAt(s) {
    let maxCurv = 0;
    for (let d = 12; d <= 90; d += 12) {
      const f = this.sampleAt(s + d);
      maxCurv = Math.max(maxCurv, Math.abs(f.curvature));
    }
    return maxCurv;
  }

  _buildMeshes() {
    const N = this.sampleCount;
    const hw = this.halfWidth;
    const rw = this.runoffWidth;

    // 1. Main Asphalt Surface Ribbon
    const asphaltGeo = this._buildRibbonGeometry(-hw, hw, 0.0, 0.0, 0.14);
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: createAsphaltTexture(),
      roughness: 0.82,
      metalness: 0.05,
    });
    const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphaltMesh.receiveShadow = true;
    this.group.add(asphaltMesh);

    // 2. Left & Right Runoff Shoulders (Gravel + Grass skirt sloping down to terrain)
    const runoffTex = createRunoffTexture();
    const runoffMat = new THREE.MeshStandardMaterial({
      map: runoffTex,
      roughness: 0.95,
      metalness: 0.0,
    });

    const leftRunoff = this._buildRibbonGeometry(-(hw + rw), -hw, -0.35, -0.02, 0.12);
    const rightRunoff = this._buildRibbonGeometry(hw, hw + rw, -0.02, -0.35, 0.12);
    const leftMesh = new THREE.Mesh(leftRunoff, runoffMat);
    const rightMesh = new THREE.Mesh(rightRunoff, runoffMat);
    leftMesh.receiveShadow = true;
    rightMesh.receiveShadow = true;
    this.group.add(leftMesh, rightMesh);

    // Embankment skirts so raised uphill/downhill sections look solidly sculpted into the mountainside
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x3b6232,
      roughness: 0.96,
    });
    const leftSkirt = this._buildSkirtGeometry(-(hw + rw), -(hw + rw + 26), -0.35, -36);
    const rightSkirt = this._buildSkirtGeometry(hw + rw, hw + rw + 26, -0.35, -36);
    const lSkirtMesh = new THREE.Mesh(leftSkirt, skirtMat);
    const rSkirtMesh = new THREE.Mesh(rightSkirt, skirtMat);
    lSkirtMesh.receiveShadow = true;
    rSkirtMesh.receiveShadow = true;
    this.group.add(lSkirtMesh, rSkirtMesh);

    // 3. FIA Red & White Curbs on corners
    this._buildCurbs();

    // 4. Armco Safety Guardrails along outer runoff edges
    this._buildGuardrails();

    // 5. Start / Finish Line Checkers, Grid Boxes, and Overhead Inje Gantry
    this._buildStartFinishComplex();

    // 6. Braking Distance Boards & Corner Chevron Signs
    this._buildCornerSignage();
  }

  _buildRibbonGeometry(offsetL, offsetR, liftL, liftR, uvScaleV) {
    const N = this.sampleCount;
    const positions = new Float32Array((N + 1) * 2 * 3);
    const normals = new Float32Array((N + 1) * 2 * 3);
    const uvs = new Float32Array((N + 1) * 2 * 2);
    const indices = [];

    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();

    for (let i = 0; i <= N; i++) {
      const s = this.samples[i % N];
      pL.copy(s.pos).addScaledVector(s.right, offsetL).addScaledVector(s.up, liftL);
      pR.copy(s.pos).addScaledVector(s.right, offsetR).addScaledVector(s.up, liftR);

      const vi = i * 6;
      positions[vi]     = pL.x; positions[vi + 1] = pL.y; positions[vi + 2] = pL.z;
      positions[vi + 3] = pR.x; positions[vi + 4] = pR.y; positions[vi + 5] = pR.z;

      normals[vi]     = s.up.x; normals[vi + 1] = s.up.y; normals[vi + 2] = s.up.z;
      normals[vi + 3] = s.up.x; normals[vi + 4] = s.up.y; normals[vi + 5] = s.up.z;

      const ui = i * 4;
      const vCoord = i * this.step * uvScaleV;
      uvs[ui] = 0; uvs[ui + 1] = vCoord;
      uvs[ui + 2] = 1; uvs[ui + 3] = vCoord;

      if (i < N) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  _buildSkirtGeometry(innerOffset, outerOffset, innerLift, outerDropY) {
    const N = this.sampleCount;
    const positions = new Float32Array((N + 1) * 2 * 3);
    const indices = [];
    const pIn = new THREE.Vector3();
    const pOut = new THREE.Vector3();

    for (let i = 0; i <= N; i++) {
      const s = this.samples[i % N];
      pIn.copy(s.pos).addScaledVector(s.right, innerOffset).addScaledVector(s.up, innerLift);
      pOut.copy(s.pos).addScaledVector(s.right, outerOffset);
      pOut.y = Math.min(pIn.y - 6, outerDropY);

      const vi = i * 6;
      const swap = outerOffset < innerOffset;
      const a = swap ? pOut : pIn;
      const b = swap ? pIn : pOut;

      positions[vi]     = a.x; positions[vi + 1] = a.y; positions[vi + 2] = a.z;
      positions[vi + 3] = b.x; positions[vi + 4] = b.y; positions[vi + 5] = b.z;

      if (i < N) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _buildCurbs() {
    const curbMat = new THREE.MeshStandardMaterial({
      map: createCurbTexture(),
      roughness: 0.72,
    });

    const hw = this.halfWidth;
    const curbWidth = 1.45;
    const N = this.sampleCount;

    const buildSideCurbs = (isRight) => {
      const positions = [];
      const normals = [];
      const uvs = [];
      const indices = [];
      let vCursor = 0;

      const p1 = new THREE.Vector3();
      const p2 = new THREE.Vector3();
      const p3 = new THREE.Vector3();
      const p4 = new THREE.Vector3();

      for (let i = 0; i < N; i++) {
        const a = this.samples[i];
        const b = this.samples[(i + 1) % N];
        const active = isRight ? (a.curbRight && b.curbRight) : (a.curbLeft && b.curbLeft);
        if (!active) continue;

        const inner = isRight ? hw - 0.15 : -(hw + curbWidth);
        const outer = isRight ? hw + curbWidth : -(hw - 0.15);
        const liftIn = isRight ? 0.04 : 0.12;
        const liftOut = isRight ? 0.12 : 0.04;

        p1.copy(a.pos).addScaledVector(a.right, inner).addScaledVector(a.up, liftIn);
        p2.copy(a.pos).addScaledVector(a.right, outer).addScaledVector(a.up, liftOut);
        p3.copy(b.pos).addScaledVector(b.right, inner).addScaledVector(b.up, liftIn);
        p4.copy(b.pos).addScaledVector(b.right, outer).addScaledVector(b.up, liftOut);

        const base = positions.length / 3;
        positions.push(
          p1.x, p1.y, p1.z,
          p2.x, p2.y, p2.z,
          p3.x, p3.y, p3.z,
          p4.x, p4.y, p4.z
        );
        normals.push(
          a.up.x, a.up.y, a.up.z,
          a.up.x, a.up.y, a.up.z,
          b.up.x, b.up.y, b.up.z,
          b.up.x, b.up.y, b.up.z
        );
        const vNext = vCursor + this.step * 0.28;
        uvs.push(0, vCursor, 1, vCursor, 0, vNext, 1, vNext);
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        vCursor = vNext;
      }

      if (positions.length === 0) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, curbMat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };

    buildSideCurbs(true);
    buildSideCurbs(false);
  }

  _buildGuardrails() {
    const N = this.sampleCount;
    const offset = this.halfWidth + this.runoffWidth - 0.3;
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.45,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });

    const buildRail = (sideSign) => {
      const positions = [];
      const indices = [];
      const pBot = new THREE.Vector3();
      const pTop = new THREE.Vector3();
      const stride = 2;

      let count = 0;
      for (let i = 0; i <= N; i += stride) {
        const s = this.samples[i % N];
        pBot.copy(s.pos).addScaledVector(s.right, sideSign * offset).addScaledVector(s.up, 0.15);
        pTop.copy(pBot).addScaledVector(s.up, 0.95);
        positions.push(pBot.x, pBot.y, pBot.z, pTop.x, pTop.y, pTop.z);
        if (count > 0) {
          const prev = (count - 1) * 2;
          const curr = count * 2;
          indices.push(prev, prev + 1, curr, prev + 1, curr + 1, curr);
        }
        count++;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      this.group.add(new THREE.Mesh(geo, railMat));
    };

    buildRail(-1);
    buildRail(1);

    // Instanced guardrail posts
    const postGeo = new THREE.BoxGeometry(0.16, 1.25, 0.16);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const postStride = 6;
    const postCount = Math.floor(N / postStride) * 2;
    const inst = new THREE.InstancedMesh(postGeo, postMat, postCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < N; i += postStride) {
      const s = this.samples[i];
      for (const side of [-1, 1]) {
        if (idx >= postCount) break;
        dummy.position.copy(s.pos)
          .addScaledVector(s.right, side * (offset + 0.15))
          .addScaledVector(s.up, 0.35);
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    this.group.add(inst);
  }

  _buildStartFinishComplex() {
    const startS = 70; // Start/Finish line distance along spline
    this.startFinishS = startS;
    const frame = this.sampleAt(startS);

    const makeTrackQuat = (f) => {
      const left = f.right.clone().negate();
      return new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(left, f.up, f.tangent)
      );
    };

    const quat = makeTrackQuat(frame);

    // Checkered tarmac strip
    const checkerGeo = new THREE.PlaneGeometry(this.width - 0.8, 3.6);
    checkerGeo.rotateX(-Math.PI / 2);
    const checkerMat = new THREE.MeshStandardMaterial({
      map: createCheckerTexture(),
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const checker = new THREE.Mesh(checkerGeo, checkerMat);
    checker.position.copy(frame.pos).addScaledVector(frame.up, 0.03);
    checker.quaternion.copy(quat);
    this.group.add(checker);

    // Starting Grid painted boxes behind the start line
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -2.8 : 2.8;
      const gs = this.wrapS(startS - 7 - row * 7.5 - (i % 2) * 2.5);
      const gf = this.sampleAt(gs);
      const gQuat = makeTrackQuat(gf);
      const box = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.25), gridMat);
      box.rotateX(-Math.PI / 2);
      box.position.copy(gf.pos).addScaledVector(gf.right, col).addScaledVector(gf.up, 0.04);
      box.quaternion.copy(gQuat);
      this.group.add(box);
    }

    // Overhead INJE SPEEDIUM Start Gantry
    const gantry = new THREE.Group();
    gantry.position.copy(frame.pos);
    gantry.quaternion.copy(quat);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 });
    const span = this.width + 5.2;

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.2, 1.3), pillarMat);
    leftPillar.position.set(-span / 2, 4.6, 0);
    leftPillar.castShadow = true;

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.2, 1.3), pillarMat);
    rightPillar.position.set(span / 2, 4.6, 0);
    rightPillar.castShadow = true;

    // Banner bridge
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 192;
    const bctx = bannerCanvas.getContext('2d');
    const bgGrad = bctx.createLinearGradient(0, 0, 1024, 0);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.5, '#1e293b');
    bgGrad.addColorStop(1, '#0f172a');
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, 1024, 192);
    bctx.fillStyle = '#ff4757';
    bctx.fillRect(0, 0, 1024, 18);
    bctx.fillRect(0, 174, 1024, 18);
    bctx.fillStyle = '#ffffff';
    bctx.font = '900 72px sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('INJE SPEEDIUM  ·  SD MOTO GP', 512, 98);

    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    const beamMat = [
      accentMat, accentMat, accentMat, accentMat,
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 }),
    ];
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 2.3, 1.5), beamMat);
    beam.position.set(0, 8.2, 0);
    beam.castShadow = true;

    gantry.add(leftPillar, rightPillar, beam);

    // 5 Start Lights hanging beneath gantry facing the starting grid (-Z)
    this.startLights = [];
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.9, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
    );
    housing.position.set(0, 6.5, -0.45);
    gantry.add(housing);

    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        emissive: 0x000000,
        emissiveIntensity: 2.0,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), mat);
      bulb.position.set(-2.0 + i * 1.0, 6.5, -0.78);
      gantry.add(bulb);
      this.startLights.push(mat);
    }

    this.group.add(gantry);
  }

  setGantryLights(redCount, green = false) {
    for (let i = 0; i < this.startLights.length; i++) {
      const m = this.startLights[i];
      if (green) {
        m.color.setHex(0x22c55e);
        m.emissive.setHex(0x22c55e);
      } else if (i < redCount) {
        m.color.setHex(0xef4444);
        m.emissive.setHex(0xef4444);
      } else {
        m.color.setHex(0x27272a);
        m.emissive.setHex(0x000000);
      }
    }
  }

  _buildCornerSignage() {
    const N = this.sampleCount;
    const chevRightTex = createSignTexture('>>>', '#facc15', '#111827', '#111827');
    const chevLeftTex = createSignTexture('<<<', '#facc15', '#111827', '#111827');
    const b100Tex = createSignTexture('100m', '#ffffff', '#111827', '#ef4444');
    const b50Tex = createSignTexture('50m', '#ffffff', '#111827', '#ef4444');

    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    const signGeo = new THREE.BoxGeometry(2.6, 1.3, 0.14);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6);

    let lastCornerIdx = -40;
    for (let i = 20; i < N - 20; i += 4) {
      const curv = this.samples[i].curvature;
      if (Math.abs(curv) > 0.0175 && i - lastCornerIdx > 32) {
        lastCornerIdx = i;
        const isRight = curv > 0;
        const outSide = isRight ? -1 : 1; // outside of the corner!

        // Place 2 chevron boards on the outside of the corner apex
        for (const offsetIdx of [0, 7]) {
          const s = this.samples[(i + offsetIdx) % N];
          const board = new THREE.Group();
          const tex = isRight ? chevRightTex : chevLeftTex;
          const face = new THREE.Mesh(
            signGeo,
            new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
          );
          face.position.y = 1.9;
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.y = 1.0;
          board.add(face, post);

          board.position.copy(s.pos)
            .addScaledVector(s.right, outSide * (this.halfWidth + this.runoffWidth - 1.2));
          // Face oncoming riders
          board.lookAt(s.pos.clone().addScaledVector(s.tangent, -25));
          this.group.add(board);
        }

        // Place 100m & 50m braking boards ahead of sharp corners
        const placeBrakeBoard = (distBefore, tex) => {
          const bf = this.sampleAt(this.samples[i].s - distBefore);
          const board = new THREE.Group();
          const face = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 1.05, 0.12),
            new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })
          );
          face.position.y = 1.5;
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.y = 0.8;
          board.add(face, post);
          board.position.copy(bf.pos)
            .addScaledVector(bf.right, outSide * (this.halfWidth + 3.2));
          board.lookAt(bf.pos.clone().addScaledVector(bf.tangent, -30));
          this.group.add(board);
        };

        placeBrakeBoard(65, b100Tex);
        placeBrakeBoard(34, b50Tex);
      }
    }
  }
}
