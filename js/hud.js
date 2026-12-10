import * as THREE from 'three';

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec - Math.floor(sec)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatShortSec(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--.-';
  return `${sec.toFixed(1)}s`;
}

export class GameHUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      posCard: document.getElementById('pos-card'),
      pos: document.getElementById('hud-pos'),
      posTotal: document.getElementById('hud-pos-total'),
      courseLabel: document.getElementById('hud-course-label'),
      lap: document.getElementById('hud-lap'),
      elevation: document.getElementById('hud-elevation'),
      lapTime: document.getElementById('hud-lap-time'),
      bestTime: document.getElementById('hud-best-time'),
      delta: document.getElementById('hud-delta'),
      sec1: document.getElementById('sec-1'),
      sec2: document.getElementById('sec-2'),
      sec3: document.getElementById('sec-3'),
      countdownBanner: document.getElementById('countdown-banner'),
      countdownText: document.getElementById('countdown-text'),
      startLights: Array.from(document.querySelectorAll('#start-lights .light')),
      toastStack: document.getElementById('toast-stack'),
      badgeSlip: document.getElementById('badge-slipstream'),
      slipFill: document.getElementById('slipstream-fill'),
      badgeWheelie: document.getElementById('badge-wheelie'),
      wheelieTime: document.getElementById('wheelie-time'),
      badgeKnee: document.getElementById('badge-kneedown'),
      badgeOff: document.getElementById('badge-offtrack'),
      leanArcLeft: document.getElementById('lean-arc-left'),
      leanArcRight: document.getElementById('lean-arc-right'),
      leanNeedle: document.getElementById('lean-needle'),
      leanReadout: document.getElementById('hud-lean'),
      rpmFill: document.getElementById('rpm-fill'),
      gear: document.getElementById('hud-gear'),
      speed: document.getElementById('hud-speed'),
      barThr: document.getElementById('bar-thr'),
      barBrk: document.getElementById('bar-brk'),
      speedLines: document.getElementById('speed-lines'),
      minimap: document.getElementById('minimap-canvas'),
    };
    this.mmCtx = this.el.minimap.getContext('2d');
    this.trackOutline = [];
    this.mmTransform = null;
  }

  setTrack(track, mode) {
    this.el.courseLabel.textContent = track.def.shortLabel;
    this.el.posCard.classList.toggle('hidden', mode === 'timeattack');

    // Precompute minimap projection
    const { minX, maxX, minZ, maxZ, minY, maxY } = track.bounds;
    const pad = 18;
    const w = this.el.minimap.width;
    const h = this.el.minimap.height;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5 - minX * scale;
    const offZ = (h - spanZ * scale) * 0.5 - minZ * scale;

    this.mmTransform = { scale, offX, offZ, minY, maxY: Math.max(minY + 1, maxY) };
    this.trackOutline = [];
    const stride = Math.max(1, Math.floor(track.samples.length / 180));
    for (let i = 0; i < track.samples.length; i += stride) {
      const s = track.samples[i];
      this.trackOutline.push({
        x: s.pos.x * scale + offX,
        y: s.pos.z * scale + offZ,
        elevNorm: (s.pos.y - minY) / (this.mmTransform.maxY - minY),
      });
    }
    const sf = track.sampleAt(track.startFinishS);
    this.sfPoint = {
      x: sf.pos.x * scale + offX,
      y: sf.pos.z * scale + offZ,
    };
  }

  show(visible) {
    this.el.hud.classList.toggle('hidden', !visible);
    if (!visible) {
      this.el.speedLines.style.opacity = '0';
    }
  }

  setCountdown(visible, redCount, text, isGo = false) {
    this.el.countdownBanner.classList.toggle('hidden', !visible);
    if (!visible) return;
    this.el.countdownText.textContent = text;
    this.el.countdownText.style.color = isGo ? '#4ade80' : '#ffffff';
    this.el.startLights.forEach((l, idx) => {
      l.classList.remove('red', 'green');
      if (isGo) l.classList.add('green');
      else if (idx < redCount) l.classList.add('red');
    });
  }

  toast(message, durationMs = 2200) {
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = message;
    this.el.toastStack.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.25s ease';
      setTimeout(() => div.remove(), 260);
    }, durationMs);
  }

  resetSectors() {
    this.el.sec1.textContent = 'S1 --.-';
    this.el.sec2.textContent = 'S2 --.-';
    this.el.sec3.textContent = 'S3 --.-';
    this.el.sec1.classList.remove('best');
    this.el.sec2.classList.remove('best');
    this.el.sec3.classList.remove('best');
    this.el.delta.textContent = '';
    this.el.delta.className = 'delta-badge';
  }

  setSectorTime(idx, secTime, isBest, deltaSec = null) {
    const chip = idx === 0 ? this.el.sec1 : idx === 1 ? this.el.sec2 : this.el.sec3;
    chip.textContent = `S${idx + 1} ${formatShortSec(secTime)}`;
    chip.classList.toggle('best', !!isBest);
    if (deltaSec !== null && Number.isFinite(deltaSec)) {
      const sign = deltaSec <= 0 ? '' : '+';
      this.el.delta.textContent = `${sign}${deltaSec.toFixed(2)}s`;
      this.el.delta.className = `delta-badge ${deltaSec <= 0 ? 'faster' : 'slower'}`;
    }
  }

  update({ phys, rank, totalRacers, lap, totalLaps, mode, lapTime, bestLap, racers, ghostPos }) {
    // Position
    if (mode === 'race') {
      const suffix = rank === 1 ? 'ST' : rank === 2 ? 'ND' : rank === 3 ? 'RD' : 'TH';
      this.el.pos.innerHTML = `${rank}<span class="pos-suffix">${suffix}</span>`;
      this.el.posTotal.textContent = `/ ${totalRacers}`;
      this.el.lap.textContent = `LAP ${Math.min(lap, totalLaps)} / ${totalLaps}`;
    } else {
      this.el.lap.textContent = `LAP ${lap} · TIME ATTACK`;
    }

    // Elevation & Grade display (Inje Speedium signature!)
    const gradePct = Math.round(phys.slope * 100);
    let gradeText = '평지';
    if (gradePct >= 4) gradeText = `⛰️ 오르막 +${gradePct}%`;
    else if (gradePct <= -4) gradeText = `⬇️ 내리막 ${gradePct}%`;
    this.el.elevation.textContent = `고도 ${Math.round(phys.elevation)}m · ${gradeText}`;

    // Timers
    this.el.lapTime.textContent = formatTime(lapTime);
    this.el.bestTime.textContent = formatTime(bestLap);

    // Speedo, Gear, RPM, Pedals
    const kmh = Math.round(phys.speed * 3.6);
    this.el.speed.textContent = String(kmh);
    this.el.gear.textContent = String(phys.gear);
    this.el.rpmFill.style.width = `${Math.round(THREE.MathUtils.clamp(phys.rpm * 100, 5, 100))}%`;
    this.el.barThr.style.width = `${Math.round(phys.throttle * 100)}%`;
    this.el.barBrk.style.width = `${Math.round(phys.brake * 100)}%`;

    // Lean Angle Gauge
    const leanDeg = Math.round(THREE.MathUtils.radToDeg(phys.leanRad));
    const maxDeg = 55;
    const norm = THREE.MathUtils.clamp(leanDeg / maxDeg, -1, 1);
    const arcLen = 110;
    if (norm < 0) {
      this.el.leanArcLeft.style.strokeDashoffset = String(arcLen * (1 - Math.abs(norm)));
      this.el.leanArcRight.style.strokeDashoffset = String(arcLen);
      this.el.leanReadout.textContent = `L ${Math.abs(leanDeg)}°`;
    } else if (norm > 0) {
      this.el.leanArcRight.style.strokeDashoffset = String(arcLen * (1 - norm));
      this.el.leanArcLeft.style.strokeDashoffset = String(arcLen);
      this.el.leanReadout.textContent = `R ${leanDeg}°`;
    } else {
      this.el.leanArcLeft.style.strokeDashoffset = String(arcLen);
      this.el.leanArcRight.style.strokeDashoffset = String(arcLen);
      this.el.leanReadout.textContent = '0°';
    }
    const needleAngle = norm * (Math.PI * 0.44);
    const nx = 90 + Math.sin(needleAngle) * 48;
    const ny = 64 - Math.cos(needleAngle) * 48;
    this.el.leanNeedle.setAttribute('x2', nx.toFixed(1));
    this.el.leanNeedle.setAttribute('y2', ny.toFixed(1));

    // Dynamic Status Badges
    const hasSlip = phys.slipstream > 0.14;
    this.el.badgeSlip.classList.toggle('hidden', !hasSlip);
    if (hasSlip) {
      this.el.slipFill.style.width = `${Math.round(phys.slipstream * 100)}%`;
    }

    const hasWheelie = phys.wheelieRad > 0.1;
    this.el.badgeWheelie.classList.toggle('hidden', !hasWheelie);
    if (hasWheelie) {
      this.el.wheelieTime.textContent = `${phys.wheelieTimer.toFixed(1)}s`;
    }

    this.el.badgeKnee.classList.toggle('hidden', !phys.kneeDown);
    this.el.badgeOff.classList.toggle('hidden', !phys.offTrack);

    // Speed lines intensity at high speed or slipstream
    const speedIntensity = THREE.MathUtils.clamp((kmh - 190) / 110, 0, 0.55) + phys.slipstream * 0.55;
    this.el.speedLines.style.opacity = String(Math.min(1, speedIntensity));

    // Minimap
    this._drawMinimap(racers, ghostPos);
  }

  _drawMinimap(racers, ghostPos) {
    const ctx = this.mmCtx;
    const w = this.el.minimap.width;
    const h = this.el.minimap.height;
    ctx.clearRect(0, 0, w, h);

    if (!this.mmTransform || this.trackOutline.length < 2) return;
    const { scale, offX, offZ } = this.mmTransform;

    // Track outline colored by elevation (blue/green valley -> amber/red mountain ridge!)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    this.trackOutline.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = 3.5;
    for (let i = 0; i < this.trackOutline.length; i++) {
      const a = this.trackOutline[i];
      const b = this.trackOutline[(i + 1) % this.trackOutline.length];
      const hue = 150 - a.elevNorm * 135; // Green low -> Yellow mid -> Red-orange high peak
      ctx.strokeStyle = `hsl(${hue}, 85%, 56%)`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Start/Finish marker
    if (this.sfPoint) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this.sfPoint.x - 4, this.sfPoint.y - 4, 8, 8);
    }

    // Ghost dot (Time Attack)
    if (ghostPos) {
      const gx = ghostPos.x * scale + offX;
      const gy = ghostPos.z * scale + offZ;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.beginPath();
      ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // AI Riders
    for (const r of racers) {
      if (r.isPlayer) continue;
      const rx = r.physics.worldPos.x * scale + offX;
      const ry = r.physics.worldPos.z * scale + offZ;
      ctx.fillStyle = r.dotColor || '#facc15';
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Player Dot (on top!)
    const player = racers.find((r) => r.isPlayer);
    if (player) {
      const px = player.physics.worldPos.x * scale + offX;
      const py = player.physics.worldPos.z * scale + offZ;
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      ctx.arc(px, py, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
