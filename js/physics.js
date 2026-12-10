import * as THREE from 'three';
import { BIKE_SPECS } from './bikeModel.js';

const GEAR_THRESHOLDS = [0.0, 0.22, 0.40, 0.56, 0.72, 0.87, 1.15];

export class BikePhysics {
  constructor(track, bikeType = 'superbike', isPlayer = false) {
    this.track = track;
    this.spec = BIKE_SPECS[bikeType] || BIKE_SPECS.superbike;
    this.isPlayer = isPlayer;

    // Curvilinear state on track
    this.s = 0;           // Wrapped arc-length [0, track.length)
    this.totalDistance = 0; // Unwrapped distance for race ranking
    this.lateral = 0;     // Signed offset along frame.right (+right, -left)
    this.psi = 0;         // Heading angle relative to track tangent (+right, -left)

    // Dynamics
    this.speed = 0;       // m/s
    this.leanRad = 0;     // + leans right, - leans left
    this.steerSmooth = 0;
    this.steerVisual = 0;
    this.wheelieRad = 0;
    this.wheelieTimer = 0;
    this.gear = 1;
    this.prevGear = 1;
    this.rpm = 0.16;      // Normalized [0.12 .. 1.0]
    this.backfire = 0;    // Exhaust flame decay [0..1]

    // Telemetry & feedback
    this.throttle = 0;
    this.brake = 0;
    this.slipAmount = 0;
    this.slipstream = 0;  // [0..1]
    this.onCurb = false;
    this.offTrack = false;
    this.kneeDown = false;
    this.elevation = 10;
    this.slope = 0;
    this.topSpeedKmh = 0;
    this.justShifted = false;
    this.hitWall = false;

    // World transforms (updated every step)
    this.worldPos = new THREE.Vector3();
    this.worldQuat = new THREE.Quaternion();
    this.forwardDir = new THREE.Vector3(0, 0, 1);
    this.upDir = new THREE.Vector3(0, 1, 0);
    this.rightDir = new THREE.Vector3(1, 0, 0);

    // Scratch vectors
    this._frame = null;
    this._leftVec = new THREE.Vector3();
    this._basisMat = new THREE.Matrix4();
    this._yawQuat = new THREE.Quaternion();
    this._upAxis = new THREE.Vector3(0, 1, 0);
  }

  resetOnGrid(s, lateral) {
    this.s = this.track.wrapS(s);
    // Negative offset behind start/finish line becomes negative totalDistance until crossing line
    const rel = s - this.track.startFinishS;
    this.totalDistance = rel;
    this.lateral = lateral;
    this.psi = 0;
    this.speed = 0;
    this.leanRad = 0;
    this.steerSmooth = 0;
    this.steerVisual = 0;
    this.wheelieRad = 0;
    this.wheelieTimer = 0;
    this.gear = 1;
    this.prevGear = 1;
    this.rpm = 0.18;
    this.backfire = 0;
    this.slipAmount = 0;
    this.slipstream = 0;
    this.onCurb = false;
    this.offTrack = false;
    this.kneeDown = false;
    this.topSpeedKmh = 0;
    this.justShifted = false;
    this.hitWall = false;
    this._syncWorldTransform();
  }

  recoverToTrack() {
    this.lateral = THREE.MathUtils.clamp(this.lateral, -this.track.halfWidth + 2, this.track.halfWidth - 2);
    this.psi = 0;
    this.leanRad = 0;
    this.wheelieRad = 0;
    this.speed = Math.min(this.speed, 14);
    this._syncWorldTransform();
  }

  /**
   * Step motorcycle physics.
   * input: { throttle [0..1], brake [0..1], steer [-1 left .. +1 right], wheelie bool }
   * otherBikes: array of BikePhysics for slipstream & soft bump physics
   */
  update(dt, input, otherBikes = [], allowMove = true) {
    const safeDt = Math.min(dt, 0.05);
    this.justShifted = false;
    this.hitWall = false;

    const thr = allowMove ? THREE.MathUtils.clamp(input.throttle || 0, 0, 1) : 0;
    const brk = allowMove ? THREE.MathUtils.clamp(input.brake || 0, 0, 1) : 0;
    const steer = allowMove ? THREE.MathUtils.clamp(input.steer || 0, -1, 1) : 0;
    const wantWheelie = allowMove && !!input.wheelie;

    this.throttle = thr;
    this.brake = brk;

    // Pre-race revving on the starting grid!
    if (!allowMove) {
      const revTarget = (input.throttle || 0) > 0.1 ? 0.82 + Math.sin(performance.now() * 0.03) * 0.08 : 0.18;
      this.rpm = THREE.MathUtils.lerp(this.rpm, revTarget, safeDt * 10);
      this.backfire = Math.max(0, this.backfire - safeDt * 4);
      this._syncWorldTransform();
      return;
    }

    const frame = this.track.sampleAt(this.s, this._frame);
    this._frame = frame;
    this.elevation = frame.pos.y;
    this.slope = frame.slope;

    // --- 1. Slipstream Calculation ---
    let targetDraft = 0;
    if (this.speed > 24 && otherBikes.length > 0) {
      for (const other of otherBikes) {
        if (other === this) continue;
        let ds = other.s - this.s;
        if (ds < -this.track.length * 0.5) ds += this.track.length;
        if (ds > this.track.length * 0.5) ds -= this.track.length;
        if (ds > 3.5 && ds < 30.0) {
          const dLat = Math.abs(other.lateral - this.lateral);
          if (dLat < 2.6) {
            const strength = (1 - (ds - 3.5) / 26.5) * (1 - dLat / 2.6);
            targetDraft = Math.max(targetDraft, strength);
          }
        }
      }
    }
    this.slipstream = THREE.MathUtils.lerp(
      this.slipstream,
      targetDraft,
      safeDt * (targetDraft > this.slipstream ? 2.4 : 3.5)
    );

    // --- 2. Surface & Off-Track Detection ---
    const absLat = Math.abs(this.lateral);
    const hw = this.track.halfWidth;
    const isRightSide = this.lateral > 0;
    const hasCurbHere = isRightSide ? frame.curbRight : frame.curbLeft;
    this.onCurb = hasCurbHere && absLat >= hw - 0.35 && absLat <= hw + 1.5;
    this.offTrack = absLat > hw + (hasCurbHere ? 1.45 : 0.65);

    // --- 3. Longitudinal Forces (Engine, Gravity, Aero Drag, Braking) ---
    const baseMaxMs = this.spec.maxSpeedKmh / 3.6;
    const slipBoostMax = baseMaxMs * (1 + this.slipstream * 0.14);
    const effectiveMaxMs = this.offTrack ? baseMaxMs * 0.68 : slipBoostMax;

    // Power curve drops smoothly as speed approaches Vmax
    const speedRatio = THREE.MathUtils.clamp(this.speed / effectiveMaxMs, 0, 1.3);
    const powerFactor = Math.max(0.06, 1.0 - Math.pow(speedRatio, 1.55));
    const wheelieBonus = this.wheelieRad > 0.1 ? 1.05 : 1.0;
    const slipAccelBonus = 1 + this.slipstream * 0.18;

    let accel = thr * this.spec.accel * powerFactor * wheelieBonus * slipAccelBonus;

    // Inje Speedium dramatic uphill / downhill gravity effect!
    const gravitySlope = -13.5 * frame.slope;
    accel += gravitySlope;

    // Aerodynamic + rolling drag
    const dragCoeff = this.offTrack ? 0.0065 : 0.0022;
    const rollingRes = this.offTrack ? 7.5 : (this.onCurb ? 1.8 : 1.4);
    accel -= dragCoeff * this.speed * this.speed + (this.speed > 0.5 ? rollingRes : 0);

    // Engine braking when coasting
    if (thr < 0.05 && this.speed > 1) {
      accel -= 5.4;
    }

    // Front + Rear Brakes (forgiving trail-braking so late downhill braking feels confident)
    const leanBrakePenalty = 1 - Math.abs(this.leanRad) * 0.1;
    const brakeForce = brk * this.spec.brake * 1.15 * (this.offTrack ? 0.8 : 1.0) * leanBrakePenalty;
    accel -= brakeForce;

    // Scrub slight speed when scrubbing hard at extreme lean
    const leanDrag = Math.abs(this.leanRad) * Math.abs(this.leanRad) * 3.6;
    accel -= leanDrag;

    this.speed = Math.max(0, this.speed + accel * safeDt);
    if (this.speed > effectiveMaxMs * 1.06) {
      this.speed = THREE.MathUtils.lerp(this.speed, effectiveMaxMs * 1.03, safeDt * 2.5);
    }

    const kmh = this.speed * 3.6;
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    // --- 4. Gearbox & RPM ---
    const normSpd = THREE.MathUtils.clamp(this.speed / baseMaxMs, 0, 1.15);
    let g = 1;
    for (let i = 1; i <= 6; i++) {
      if (normSpd >= GEAR_THRESHOLDS[i - 1]) g = i;
    }
    this.prevGear = this.gear;
    this.gear = g;
    if (this.gear !== this.prevGear) {
      this.justShifted = true;
      if (this.gear > this.prevGear || (this.gear < this.prevGear && this.speed > 25)) {
        this.backfire = 0.95;
      }
    }
    const gMin = GEAR_THRESHOLDS[this.gear - 1];
    const gMax = GEAR_THRESHOLDS[this.gear];
    const gearFrac = THREE.MathUtils.clamp((normSpd - gMin) / Math.max(0.08, gMax - gMin), 0, 1);
    const targetRpm = 0.26 + gearFrac * 0.72 + (thr * 0.04);
    this.rpm = THREE.MathUtils.lerp(this.rpm, THREE.MathUtils.clamp(targetRpm, 0.16, 1.0), safeDt * 14);
    this.backfire = Math.max(0, this.backfire - safeDt * 3.4);
    if (this.slipstream > 0.65 && thr > 0.8 && Math.random() < 0.08) {
      this.backfire = Math.max(this.backfire, 0.55);
    }

    // --- 5. Lean Angle & Motorcycle Cornering Physics ---
    // Subtle input smoothing so keyboard taps feel progressive rather than twitchy
    const steerAlpha = 1 - Math.exp(-(Math.abs(steer) < 0.05 ? 14.0 : 10.5) * safeDt);
    this.steerSmooth = THREE.MathUtils.lerp(this.steerSmooth, steer, steerAlpha);

    const maxLeanRad = THREE.MathUtils.degToRad(this.spec.maxLeanDeg);
    // Low speeds need less lean; heavy braking slightly limits max lean
    const speedLeanScale = THREE.MathUtils.clamp(this.speed / 12, 0.15, 1.0);
    const wheelieSteerScale = this.wheelieRad > 0.12 ? 0.35 : 1.0;
    const targetLean = this.steerSmooth * maxLeanRad * speedLeanScale * wheelieSteerScale * (1 - brk * 0.14);

    // Lean inertia (smooth progressive lean-in, slightly crisper upright return on exit)
    const returningUpright = Math.abs(targetLean) < Math.abs(this.leanRad) && Math.sign(targetLean) === Math.sign(this.leanRad);
    const leanRate = this.spec.leanSpeed * (this.offTrack ? 0.75 : 1.0) * (returningUpright ? 1.15 : 1.0);
    this.leanRad = THREE.MathUtils.lerp(this.leanRad, targetLean, 1 - Math.exp(-leanRate * safeDt));
    this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, -this.steerSmooth, safeDt * 10);
    this.kneeDown = Math.abs(this.leanRad) > 0.72 && this.speed > 22 && !this.offTrack;

    // Yaw rate from lean angle (motorcycle camber thrust with arcade-friendly grip)
    const highSpeedStability = 1 / (1 + Math.max(0, this.speed - 40) * 0.0085);
    const gripFactor = this.spec.grip * 1.12 * (this.offTrack ? 0.78 : (this.onCurb ? 0.96 : 1.0));
    const speedTurnRamp = THREE.MathUtils.clamp(this.speed / 6.5, 0, 1);

    const yawRate =
      Math.tan(this.leanRad) * 0.98 * this.spec.turnRate * highSpeedStability * gripFactor * speedTurnRamp;

    // Tire slip / skid intensity (hard braking or pushing high throttle at max lean)
    let targetSlip = 0;
    if (brk > 0.65 && this.speed > 18) targetSlip = Math.max(targetSlip, (brk - 0.5) * 1.4);
    if (Math.abs(this.leanRad) > 0.78 && thr > 0.85 && this.speed > 38) targetSlip = Math.max(targetSlip, 0.55);
    if (this.offTrack && this.speed > 14) targetSlip = Math.max(targetSlip, 0.8);
    this.slipAmount = THREE.MathUtils.lerp(this.slipAmount, targetSlip, safeDt * 8);

    // --- 6. Wheelie Dynamics ---
    const canWheelie =
      wantWheelie &&
      thr > 0.45 &&
      this.speed > 10 &&
      this.speed < effectiveMaxMs * 0.94 &&
      Math.abs(this.leanRad) < 0.34 &&
      !this.offTrack;

    if (canWheelie) {
      const targetW = 0.44 * this.spec.wheeliePower;
      this.wheelieRad = THREE.MathUtils.lerp(this.wheelieRad, Math.min(0.5, targetW), safeDt * 4.5);
      this.wheelieTimer += safeDt;
    } else {
      this.wheelieRad = THREE.MathUtils.lerp(this.wheelieRad, 0, safeDt * (brk > 0.2 ? 12 : 7));
      if (this.wheelieRad < 0.04) this.wheelieTimer = 0;
    }

    // --- 7. Integrate Curvilinear Position along Inje Speedium ---
    const denom = Math.max(0.32, 1.0 - frame.curvature * this.lateral);
    const ds = (this.speed * Math.cos(this.psi) / denom) * safeDt;
    const dLat = this.speed * Math.sin(this.psi) * safeDt;
    const dPsi = (yawRate - frame.curvature * (ds / Math.max(safeDt, 0.0001))) * safeDt;

    this.s = this.track.wrapS(this.s + ds);
    this.totalDistance += ds;
    this.lateral += dLat;
    this.psi = THREE.MathUtils.clamp(this.psi + dPsi, -0.88, 0.88);

    // Friendly self-stabilizing alignment for player on keyboard when not actively steering
    if (this.isPlayer && Math.abs(steer) < 0.05 && this.speed > 5) {
      this.psi *= Math.exp(-2.6 * safeDt);
    }

    // --- 8. Guardrail Barrier Deflection (forgiving soft slide back onto track) ---
    const maxLat = this.track.wallHalfWidth;
    if (this.lateral > maxLat) {
      this.lateral = maxLat;
      this.psi = Math.min(this.psi * -0.2, -0.1);
      this.speed *= 0.91;
      this.leanRad *= 0.6;
      this.hitWall = true;
    } else if (this.lateral < -maxLat) {
      this.lateral = -maxLat;
      this.psi = Math.max(this.psi * -0.2, 0.1);
      this.speed *= 0.91;
      this.leanRad *= 0.6;
      this.hitWall = true;
    }

    // --- 9. Soft Bike-to-Bike Separation ---
    if (otherBikes.length > 0) {
      for (const other of otherBikes) {
        if (other === this) continue;
        let dsDiff = this.s - other.s;
        if (dsDiff > this.track.length * 0.5) dsDiff -= this.track.length;
        if (dsDiff < -this.track.length * 0.5) dsDiff += this.track.length;
        const dLatDiff = this.lateral - other.lateral;
        const dist = Math.hypot(dsDiff, dLatDiff);
        const minSep = 1.65;
        if (dist > 0.001 && dist < minSep) {
          const push = (minSep - dist) * 0.45;
          this.lateral += (dLatDiff / dist) * push;
          this.s = this.track.wrapS(this.s + (dsDiff / dist) * push * 0.3);
          this.speed *= 0.985;
        }
      }
    }

    this._syncWorldTransform();
  }

  _syncWorldTransform() {
    const f = this.track.sampleAt(this.s, this._frame);
    this._frame = f;

    // World position on road surface
    this.worldPos.copy(f.pos).addScaledVector(f.right, this.lateral);

    // Right-handed track basis: +X = left (-right), +Y = up, +Z = tangent
    this._leftVec.copy(f.right).negate();
    this._basisMat.makeBasis(this._leftVec, f.up, f.tangent);
    this.worldQuat.setFromRotationMatrix(this._basisMat);

    // Apply local heading yaw (-psi around local +Y turns nose toward right when psi > 0)
    this._yawQuat.setFromAxisAngle(this._upAxis, -this.psi);
    this.worldQuat.multiply(this._yawQuat);

    this.forwardDir.set(0, 0, 1).applyQuaternion(this.worldQuat);
    this.upDir.set(0, 1, 0).applyQuaternion(this.worldQuat);
    this.rightDir.set(-1, 0, 0).applyQuaternion(this.worldQuat);
  }
}
