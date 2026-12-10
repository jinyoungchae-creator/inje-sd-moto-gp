import * as THREE from 'three';

export const AI_ROSTER = [
  {
    name: '인제 호랑이',
    bikeType: 'superbike',
    colorId: 'sunset',
    helmetStyle: 'horns',
    raceNumber: 93,
    skill: 0.97,
    aggression: 0.85,
    preferredLine: -0.2,
  },
  {
    name: '설악 번개',
    bikeType: 'superbike',
    colorId: 'yamaha',
    helmetStyle: 'aero',
    raceNumber: 20,
    skill: 0.94,
    aggression: 0.72,
    preferredLine: 0.15,
  },
  {
    name: '미니 로켓',
    bikeType: 'minigp',
    colorId: 'sakura',
    helmetStyle: 'cat',
    raceNumber: 7,
    skill: 0.92,
    aggression: 0.65,
    preferredLine: -0.35,
  },
  {
    name: '강원 치타',
    bikeType: 'naked',
    colorId: 'kawa',
    helmetStyle: 'wings',
    raceNumber: 65,
    skill: 0.89,
    aggression: 0.78,
    preferredLine: 0.3,
  },
  {
    name: '태백 드리프터',
    bikeType: 'naked',
    colorId: 'mint',
    helmetStyle: 'visor',
    raceNumber: 12,
    skill: 0.86,
    aggression: 0.6,
    preferredLine: -0.1,
  },
];

export class AIRiderController {
  constructor(profile, physics) {
    this.profile = profile;
    this.physics = physics;
    this.laneBias = profile.preferredLine * 2.5;
    this.laneChangeTimer = 1 + Math.random() * 3;
    this.wobblePhase = Math.random() * Math.PI * 2;
  }

  /**
   * Compute steering, throttle, brake, and occasional celebratory wheelie inputs.
   */
  computeInput(dt, track, allBikes, playerBike) {
    const phys = this.physics;
    this.laneChangeTimer -= dt;
    this.wobblePhase += dt * 1.4;

    if (this.laneChangeTimer <= 0) {
      this.laneChangeTimer = 2.0 + Math.random() * 3.0;
      this.laneBias = (Math.random() - 0.5) * 3.8;
    }

    // 1. Look-ahead curvature analysis for racing line & target corner speed
    let maxAheadCurv = 0;
    let apexCurv = 0;
    for (let d = 16; d <= 120; d += 12) {
      const f = track.sampleAt(phys.s + d);
      const ac = Math.abs(f.curvature);
      if (ac > maxAheadCurv) {
        maxAheadCurv = ac;
      }
      if (d >= 16 && d <= 48 && Math.abs(f.curvature) > Math.abs(apexCurv)) {
        apexCurv = f.curvature;
      }
    }

    // Apex hugging target lateral offset (hug inside of turn!)
    const hw = track.halfWidth - 2.1;
    let targetLat = this.laneBias * 0.6 + Math.sin(this.wobblePhase) * 0.5;
    if (Math.abs(apexCurv) > 0.008) {
      targetLat = THREE.MathUtils.clamp(Math.sign(apexCurv) * hw * 0.78, -hw, hw);
    }

    // 2. Dynamic Overtaking / Avoidance of bikes directly ahead
    for (const other of allBikes) {
      if (other === phys) continue;
      let ds = other.s - phys.s;
      if (ds < -track.length * 0.5) ds += track.length;
      if (ds > track.length * 0.5) ds -= track.length;
      if (ds > 1.0 && ds < 16.0) {
        const dLat = other.lateral - phys.lateral;
        if (Math.abs(dLat) < 2.6) {
          // Sidestep toward the clearer side
          const passDir = other.lateral > 0 ? -1 : 1;
          targetLat = THREE.MathUtils.clamp(other.lateral + passDir * 3.2, -hw, hw);
          break;
        }
      }
    }

    // 3. Target Speed Calculation (physics-aware corner speed + gentle rubber-banding for close battles!)
    const maxV = (phys.spec.maxSpeedKmh / 3.6) * this.profile.skill;
    let targetSpeed = maxV;
    if (maxAheadCurv > 0.005) {
      // Corner speed inversely related to curvature
      const cornerV = Math.sqrt(26.5 / Math.max(0.0055, maxAheadCurv)) * (0.9 + this.profile.skill * 0.14);
      targetSpeed = Math.min(maxV, Math.max(19, cornerV));
    }

    // Gentle competitive rubber-banding so 3-lap races stay exciting
    if (playerBike) {
      const gap = phys.totalDistance - playerBike.totalDistance;
      if (gap > 110) {
        targetSpeed *= 0.93;
      } else if (gap < -120) {
        targetSpeed *= 1.06;
      }
    }

    // 4. Longitudinal Throttle / Brake PID
    let throttle = 1.0;
    let brake = 0.0;
    const speedErr = targetSpeed - phys.speed;
    if (speedErr < -4.5) {
      throttle = 0.0;
      brake = THREE.MathUtils.clamp((-speedErr - 3.5) / 14.0, 0.2, 1.0);
    } else if (speedErr < 0) {
      throttle = THREE.MathUtils.clamp(1 + speedErr / 5.0, 0.15, 0.8);
      brake = 0.0;
    }

    // 5. Lateral & Heading Steering Controller
    const latErr = targetLat - phys.lateral;
    const desiredPsi = THREE.MathUtils.clamp(latErr * 0.075, -0.42, 0.42);
    const currFrame = track.sampleAt(phys.s + 10);
    // Feedforward corner curvature + heading correction
    const psiErr = desiredPsi - phys.psi;
    const curvFF = currFrame.curvature * phys.speed * 0.95;
    const steer = THREE.MathUtils.clamp(psiErr * 2.4 + curvFF, -1, 1);

    // 6. Occasional fun Wheelie on straight exits!
    const onStraight = maxAheadCurv < 0.005 && Math.abs(steer) < 0.12;
    const wheelie =
      onStraight &&
      throttle > 0.9 &&
      phys.speed > 28 &&
      phys.speed < 48 &&
      Math.sin(this.wobblePhase * 0.5) > 0.88;

    return { throttle, brake, steer, wheelie };
  }
}
