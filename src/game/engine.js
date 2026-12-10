import * as THREE from 'three';
import { InjeTrack } from './tracks.js';
import { buildInjeScenery } from './scenery.js';
import { createSDBikeRig, LIVERY_COLORS, BIKE_SPECS } from './bikeModel.js';
import { BikePhysics } from './physics.js';
import { getAIRosterForBike, AIRiderController } from './ai.js';
import { MotoAudio } from './audio.js';
import { GameHUD, formatTime } from './hud.js';

const STORAGE_KEY = 'inje_sd_moto_records_v1';
const RACE_LAPS = 3;
const CAMERA_MODES = ['다이내믹 체이스', '로우 액션', '헬멧 1인칭'];

class SmokeSystem {
  constructor(scene, maxParticles = 55) {
    this.particles = [];
    const geo = new THREE.SphereGeometry(0.22, 6, 6);
    for (let i = 0; i < maxParticles; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
      });
    }
    this.cursor = 0;
  }

  emit(pos, colorHex = 0xe2e8f0, size = 1.0) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(size);
    p.mesh.visible = true;
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.55;
    p.vel.set((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 2.2);
    p.life = 0.48 + Math.random() * 0.22;
    p.maxLife = p.life;
  }

  update(dt) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.multiplyScalar(1 + dt * 2.6);
      p.mat.opacity = (p.life / p.maxLife) * 0.52;
    }
  }
}

export class InjeSDMotoEngine {
  constructor(canvas, initialConfig, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.hud = new GameHUD();
    this.audio = new MotoAudio();

    this.config = {
      courseId: 'full',
      mode: 'race',
      bikeType: 'r3',
      colorId: 'newbie15',
      helmetStyle: 'aero',
      raceNumber: 15,
      ...initialConfig,
    };

    this.records = this._loadRecords();
    this.state = 'menu';
    this.cameraMode = 0;
    this.disposed = false;
    this.rafId = 0;

    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, wheelie: false };

    this._initRenderer();
    this._initLighting();
    this.smoke = new SmokeSystem(this.scene);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.racersGroup = new THREE.Group();
    this.scene.add(this.racersGroup);
    this.turntableGroup = new THREE.Group();
    this.scene.add(this.turntableGroup);

    this.turntableAngle = 0.55;
    this.isDraggingTurntable = false;
    this.lastDragX = 0;

    this.track = null;
    this.racers = [];
    this.playerRacer = null;
    this.ghostRig = null;
    this.ghostData = null;
    this.currentLapGhostBuf = [];
    this.ghostSampleAccum = 0;

    this.countdownTimer = 0;
    this.lastCountdownStep = -1;
    this.raceElapsed = 0;
    this.lapStartElapsed = 0;
    this.bestSessionLap = Infinity;
    this.bestSectors = [Infinity, Infinity, Infinity];
    this.currentSectorIdx = 0;
    this.sectorStartElapsed = 0;
    this.camPosSmooth = new THREE.Vector3();
    this.camLookSmooth = new THREE.Vector3();
    this.camRollSmooth = 0;

    this._buildTurntableStage();
    this._bindEvents();
    this._loadCourseWorld(this.config.courseId);
    this._rebuildPreviewBike();

    this.callbacks.onRecordsChange?.({ ...this.records });

    this.lastFrameTime = performance.now();
    this._loop = this._loop.bind(this);
    this.rafId = requestAnimationFrame(this._loop);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7cc4f8);
    this.scene.fog = new THREE.FogExp2(0x9bd0f5, 0.00072);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 2200);
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3b6232, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 2.2);
    sun.position.set(160, 240, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 520;
    const d = 140;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;
  }

  _buildTurntableStage() {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.4, 0.34, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.65 })
    );
    ped.position.y = -0.17;
    ped.receiveShadow = true;
    this.turntableGroup.add(ped);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.14, 0.045, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    this.turntableGroup.add(ring);

    this.previewMount = new THREE.Group();
    this.turntableGroup.add(this.previewMount);
  }

  _bindEvents() {
    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };

    this._onPointerDown = (e) => {
      if (this.state !== 'menu') return;
      this.isDraggingTurntable = true;
      this.lastDragX = e.clientX;
    };

    this._onPointerMove = (e) => {
      if (!this.isDraggingTurntable || this.state !== 'menu') return;
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.turntableAngle += dx * 0.01;
    };

    this._onPointerUp = () => {
      this.isDraggingTurntable = false;
    };

    this._onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.state !== 'menu') e.preventDefault();
      }
      if (e.repeat) return;

      if (e.code === 'KeyC' && (this.state === 'racing' || this.state === 'countdown')) {
        this.cycleCamera();
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      } else if (e.code === 'Escape' && (this.state === 'racing' || this.state === 'paused')) {
        this.togglePause();
      } else if (e.code === 'KeyR' && this.state === 'racing' && this.playerRacer) {
        this.playerRacer.physics.recoverToTrack();
        this.hud.toast('코스 중앙으로 복귀했습니다');
      }
    };

    this._onKeyUp = (e) => {
      this.keys[e.code] = false;
    };

    window.addEventListener('resize', this._onResize);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.audio.setEngineActive(false);
    if (this.audio.ctx && this.audio.ctx.state !== 'closed') {
      this.audio.ctx.close().catch(() => {});
    }
    this.renderer.dispose();
  }

  // ---------- Public API called by React UI ----------
  updateConfig(partial) {
    const prevCourse = this.config.courseId;
    const prevBike = this.config.bikeType;
    const prevColor = this.config.colorId;
    const prevHelmet = this.config.helmetStyle;
    const prevNum = this.config.raceNumber;

    Object.assign(this.config, partial);

    if (this.config.courseId !== prevCourse) {
      this.ghostData = null;
      this._loadCourseWorld(this.config.courseId);
    }
    if (
      this.config.bikeType !== prevBike ||
      this.config.colorId !== prevColor ||
      this.config.helmetStyle !== prevHelmet ||
      this.config.raceNumber !== prevNum
    ) {
      this._rebuildPreviewBike();
    }
  }

  setTouchInput(key, active) {
    this.touch[key] = active;
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
    this.hud.toast(`📷 시점: ${CAMERA_MODES[this.cameraMode]}`, 1400);
  }

  toggleMute() {
    this.audio.init();
    const muted = this.audio.toggleMute();
    this.callbacks.onMuteChange?.(muted);
    return muted;
  }

  togglePause() {
    if (this.state === 'racing') {
      this.state = 'paused';
      this.audio.setEngineActive(false);
      this.callbacks.onStateChange?.('paused', {
        courseInfo: `${this.track.def.name} · ${this.config.mode === 'race' ? 'AI 라이벌 레이스' : '타임어택'}`,
      });
    } else if (this.state === 'paused') {
      this.state = 'racing';
      this.audio.setEngineActive(true);
      this.lastFrameTime = performance.now();
      this.callbacks.onStateChange?.('racing');
    }
  }

  returnToGarage() {
    this.state = 'menu';
    this.audio.setEngineActive(false);
    this.hud.show(false);
    this.turntableGroup.visible = true;
    while (this.racersGroup.children.length > 0) {
      this.racersGroup.remove(this.racersGroup.children[0]);
    }
    this.racers = [];
    this.ghostRig = null;
    this.callbacks.onStateChange?.('menu');
  }

  startSession() {
    this.audio.init();
    const spec = BIKE_SPECS[this.config.bikeType];
    this.audio.setBikeProfile(spec.engineProfile, spec.engineBaseHz);
    this.audio.setEngineActive(true);

    this.turntableGroup.visible = false;
    this.hud.show(true);
    this.hud.setTrack(this.track, this.config.mode);
    this.hud.resetSectors();

    while (this.racersGroup.children.length > 0) {
      this.racersGroup.remove(this.racersGroup.children[0]);
    }
    this.racers = [];
    this.ghostRig = null;
    this.currentLapGhostBuf = [];
    this.ghostSampleAccum = 0;

    this.raceElapsed = 0;
    this.lapStartElapsed = 0;
    this.bestSessionLap = this.records[this.config.courseId] || Infinity;
    this.bestSectors = [Infinity, Infinity, Infinity];
    this.currentSectorIdx = 0;
    this.sectorStartElapsed = 0;

    const sfS = this.track.startFinishS;

    if (this.config.mode === 'race') {
      const roster = getAIRosterForBike(this.config.bikeType);
      const gridConfigs = [
        { isPlayer: false, profile: roster[0] },
        { isPlayer: false, profile: roster[1] },
        { isPlayer: false, profile: roster[2] },
        { isPlayer: false, profile: roster[3] },
        { isPlayer: true },
        { isPlayer: false, profile: roster[4] },
      ];

      gridConfigs.forEach((slot, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2 === 0 ? -2.8 : 2.8;
        const startS = sfS - 7.0 - row * 7.5 - (idx % 2) * 2.5;

        if (slot.isPlayer) {
          const rig = createSDBikeRig(this.config);
          const phys = new BikePhysics(this.track, this.config.bikeType, true);
          phys.resetOnGrid(startS, col);
          this.racersGroup.add(rig.root);
          const livery = LIVERY_COLORS.find((c) => c.id === this.config.colorId) || LIVERY_COLORS[0];
          const racer = {
            name: `Newbie (#${this.config.raceNumber})`,
            isPlayer: true,
            rig,
            physics: phys,
            ai: null,
            lap: 1,
            finished: false,
            finishTime: 0,
            bestLap: Infinity,
            dotColor: `#${livery.primary.toString(16).padStart(6, '0')}`,
          };
          this.racers.push(racer);
          this.playerRacer = racer;
        } else {
          const p = slot.profile;
          const rig = createSDBikeRig({
            bikeType: p.bikeType,
            colorId: p.colorId,
            helmetStyle: p.helmetStyle,
            raceNumber: p.raceNumber,
          });
          const phys = new BikePhysics(this.track, p.bikeType, false);
          phys.resetOnGrid(startS, col);
          this.racersGroup.add(rig.root);
          const livery = LIVERY_COLORS.find((c) => c.id === p.colorId) || LIVERY_COLORS[0];
          this.racers.push({
            name: `${p.name} (#${p.raceNumber})`,
            isPlayer: false,
            rig,
            physics: phys,
            ai: new AIRiderController(p, phys),
            lap: 1,
            finished: false,
            finishTime: 0,
            bestLap: Infinity,
            dotColor: `#${livery.primary.toString(16).padStart(6, '0')}`,
          });
        }
      });
    } else {
      const rig = createSDBikeRig(this.config);
      const phys = new BikePhysics(this.track, this.config.bikeType, true);
      phys.resetOnGrid(sfS - 5.0, 0);
      this.racersGroup.add(rig.root);
      const racer = {
        name: `Newbie (#${this.config.raceNumber})`,
        isPlayer: true,
        rig,
        physics: phys,
        ai: null,
        lap: 1,
        finished: false,
        finishTime: 0,
        bestLap: Infinity,
        dotColor: '#ff4757',
      };
      this.racers.push(racer);
      this.playerRacer = racer;

      if (this.ghostData && this.ghostData.length > 2) {
        this._spawnGhostBike();
      }
    }

    this._syncRacerTransforms(0.016, 0);
    this._snapCameraToPlayer();

    this.state = 'countdown';
    this.countdownTimer = 0;
    this.lastCountdownStep = -1;
    this.track.setGantryLights(0, false);
    this.hud.setCountdown(true, 0, 'READY', false);
    this.callbacks.onStateChange?.('countdown');
  }

  _loadCourseWorld(courseId) {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.track = new InjeTrack(courseId);
    this.worldGroup.add(this.track.group);
    this.worldGroup.add(buildInjeScenery(this.track));

    const sf = this.track.sampleAt(this.track.startFinishS);
    this.turntableGroup.position.copy(sf.pos).addScaledVector(sf.up, 0.08);
  }

  _rebuildPreviewBike() {
    while (this.previewMount.children.length > 0) {
      this.previewMount.remove(this.previewMount.children[0]);
    }
    this.previewRig = createSDBikeRig({
      bikeType: this.config.bikeType,
      colorId: this.config.colorId,
      helmetStyle: this.config.helmetStyle,
      raceNumber: this.config.raceNumber,
    });
    this.previewMount.add(this.previewRig.root);
  }

  _loadRecords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveRecord(courseId, lapSec) {
    if (!Number.isFinite(lapSec) || lapSec <= 5) return false;
    const prev = this.records[courseId];
    if (!prev || lapSec < prev) {
      this.records[courseId] = lapSec;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
      } catch {
        // Ignore storage errors
      }
      this.callbacks.onRecordsChange?.({ ...this.records });
      return true;
    }
    return false;
  }

  _spawnGhostBike() {
    if (this.ghostRig) {
      this.racersGroup.remove(this.ghostRig.root);
    }
    this.ghostRig = createSDBikeRig({
      bikeType: this.config.bikeType,
      colorId: this.config.colorId,
      helmetStyle: this.config.helmetStyle,
      raceNumber: this.config.raceNumber,
      isGhost: true,
    });
    this.racersGroup.add(this.ghostRig.root);
  }

  _readPlayerInput() {
    const k = this.keys;
    const t = this.touch;
    const throttle = (k.KeyW || k.ArrowUp || t.gas) ? 1 : 0;
    const brake = (k.KeyS || k.ArrowDown || t.brake) ? 1 : 0;
    let steer = 0;
    if (k.KeyA || k.ArrowLeft || t.left) steer -= 1;
    if (k.KeyD || k.ArrowRight || t.right) steer += 1;
    const wheelie = !!(k.ShiftLeft || k.ShiftRight || k.Space || t.wheelie);
    return { throttle, brake, steer, wheelie };
  }

  _snapCameraToPlayer() {
    const p = this.playerRacer.physics;
    this.camPosSmooth.copy(p.worldPos)
      .addScaledVector(p.forwardDir, -7.2)
      .addScaledVector(p.upDir, 3.0);
    this.camLookSmooth.copy(p.worldPos)
      .addScaledVector(p.forwardDir, 10.0)
      .addScaledVector(p.upDir, 1.3);
    this.camRollSmooth = 0;
    this.camera.position.copy(this.camPosSmooth);
    this.camera.lookAt(this.camLookSmooth);
  }

  _updateCamera(dt) {
    const p = this.playerRacer.physics;
    const speedNorm = THREE.MathUtils.clamp(p.speed / 78, 0, 1.15);

    if (this.cameraMode === 2) {
      const eyeOffset = new THREE.Vector3(
        -Math.sin(p.leanRad) * 0.65,
        1.56 - Math.abs(Math.sin(p.leanRad)) * 0.28 + p.wheelieRad * 0.6,
        0.35
      ).applyQuaternion(p.worldQuat);

      const camPos = p.worldPos.clone().add(eyeOffset);
      const lookPos = p.worldPos.clone()
        .addScaledVector(p.forwardDir, 32)
        .addScaledVector(p.upDir, 1.4 + p.wheelieRad * 8);

      this.camera.position.copy(camPos);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 72 + speedNorm * 12 + p.slipstream * 5, dt * 6);
      this.camera.updateProjectionMatrix();

      const upTilted = p.upDir.clone().applyAxisAngle(p.forwardDir, p.leanRad * 0.62);
      this.camera.up.lerp(upTilted, dt * 12);
      this.camera.lookAt(lookPos);
      return;
    }

    const isLow = this.cameraMode === 1;
    const backDist = (isLow ? 4.9 : 6.8) + speedNorm * 1.4 + p.slipstream * 0.9;
    const height = (isLow ? 1.95 : 2.85) + Math.max(0, -p.slope * 2.5);
    const lookAhead = isLow ? 12.0 : 16.0;

    let shakeX = 0, shakeY = 0;
    if (p.onCurb && p.speed > 10) {
      shakeX = (Math.random() - 0.5) * 0.14;
      shakeY = (Math.random() - 0.5) * 0.14;
    } else if (p.offTrack && p.speed > 12) {
      shakeX = (Math.random() - 0.5) * 0.18;
      shakeY = (Math.random() - 0.5) * 0.18;
    }

    const desiredPos = p.worldPos.clone()
      .addScaledVector(p.forwardDir, -backDist)
      .addScaledVector(p.upDir, height)
      .addScaledVector(p.rightDir, -p.leanRad * 0.85 + shakeX);
    desiredPos.y += shakeY;

    const desiredLook = p.worldPos.clone()
      .addScaledVector(p.forwardDir, lookAhead)
      .addScaledVector(p.upDir, 1.35 + p.wheelieRad * 1.1);

    const posAlpha = 1 - Math.exp(-10.5 * dt);
    const lookAlpha = 1 - Math.exp(-14.0 * dt);
    this.camPosSmooth.lerp(desiredPos, posAlpha);
    this.camLookSmooth.lerp(desiredLook, lookAlpha);

    this.camRollSmooth = THREE.MathUtils.lerp(this.camRollSmooth, p.leanRad * (isLow ? 0.24 : 0.14), dt * 7);
    const upVec = new THREE.Vector3(0, 1, 0).applyAxisAngle(p.forwardDir, this.camRollSmooth);
    this.camera.up.lerp(upVec, dt * 10);

    const targetFov = (isLow ? 66 : 60) + speedNorm * 13 + p.slipstream * 6;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 6);
    this.camera.updateProjectionMatrix();

    this.camera.position.copy(this.camPosSmooth);
    this.camera.lookAt(this.camLookSmooth);
  }

  _syncRacerTransforms(dt, elapsedSec) {
    for (const r of this.racers) {
      const p = r.physics;
      r.rig.root.position.copy(p.worldPos);
      r.rig.root.quaternion.copy(p.worldQuat);
      r.rig.animate({
        speedMs: p.speed,
        leanRad: p.leanRad,
        steerRad: p.steerVisual,
        wheelieRad: p.wheelieRad,
        brakeAmount: p.brake,
        backfire: p.backfire,
        dt,
        time: elapsedSec,
      });

      if ((p.slipAmount > 0.35 || p.offTrack) && p.speed > 12 && Math.random() < 0.45) {
        const rearPos = p.worldPos.clone().addScaledVector(p.forwardDir, -0.8);
        rearPos.y += 0.22;
        this.smoke.emit(rearPos, p.offTrack ? 0xb8a88a : 0xe2e8f0, p.offTrack ? 1.2 : 0.8);
      }
    }
  }

  _checkLapsAndSectors() {
    const trackLen = this.track.length;

    for (const r of this.racers) {
      if (r.finished) continue;
      const completedLaps = Math.floor(r.physics.totalDistance / trackLen);
      const expectedLap = Math.max(1, completedLaps + 1);

      if (r.isPlayer && r.physics.totalDistance >= 0) {
        const lapDist = r.physics.totalDistance % trackLen;
        const secIdx = Math.min(2, Math.floor((lapDist / trackLen) * 3));
        if (secIdx > this.currentSectorIdx) {
          const secTime = this.raceElapsed - this.sectorStartElapsed;
          const prevBest = this.bestSectors[this.currentSectorIdx];
          const isBest = secTime < prevBest;
          const delta = Number.isFinite(prevBest) ? secTime - prevBest : null;
          if (isBest) this.bestSectors[this.currentSectorIdx] = secTime;
          this.hud.setSectorTime(this.currentSectorIdx, secTime, isBest, delta);
          this.currentSectorIdx = secIdx;
          this.sectorStartElapsed = this.raceElapsed;
        }
      }

      if (expectedLap > r.lap) {
        const lapDuration = this.raceElapsed - this.lapStartElapsed;

        if (r.isPlayer) {
          const sec3Time = this.raceElapsed - this.sectorStartElapsed;
          const isSec3Best = sec3Time < this.bestSectors[2];
          const sec3Delta = Number.isFinite(this.bestSectors[2]) ? sec3Time - this.bestSectors[2] : null;
          if (isSec3Best) this.bestSectors[2] = sec3Time;
          this.hud.setSectorTime(2, sec3Time, isSec3Best, sec3Delta);

          const isNewBest = lapDuration < r.bestLap;
          if (isNewBest) r.bestLap = lapDuration;

          const isAllTimeBest = lapDuration < this.bestSessionLap;
          if (isAllTimeBest) {
            this.bestSessionLap = lapDuration;
            this._saveRecord(this.config.courseId, lapDuration);
            if (this.config.mode === 'timeattack' && this.currentLapGhostBuf.length > 10) {
              this.ghostData = this.currentLapGhostBuf.slice();
              this._spawnGhostBike();
            }
          }

          this.audio.playLapChime(isAllTimeBest);

          if (this.config.mode === 'race' && expectedLap > RACE_LAPS) {
            r.finished = true;
            r.finishTime = this.raceElapsed;
            this._finishRace();
            return;
          } else {
            if (isAllTimeBest) {
              this.hud.toast(`🏆 NEW BEST LAP! ${formatTime(lapDuration)}`, 2800);
            } else if (this.config.mode === 'race' && expectedLap === RACE_LAPS) {
              this.hud.toast('🔥 FINAL LAP! 마지막 바퀴!', 2400);
            } else {
              this.hud.toast(`LAP ${r.lap} · ${formatTime(lapDuration)}`, 2000);
            }
          }

          this.lapStartElapsed = this.raceElapsed;
          this.sectorStartElapsed = this.raceElapsed;
          this.currentSectorIdx = 0;
          this.currentLapGhostBuf = [];
        } else if (this.config.mode === 'race' && expectedLap > RACE_LAPS) {
          r.finished = true;
          r.finishTime = this.raceElapsed;
        }

        r.lap = expectedLap;
      }
    }
  }

  _updateGhost(dt, lapTime) {
    if (this.config.mode !== 'timeattack') return null;

    this.ghostSampleAccum += dt;
    if (this.ghostSampleAccum >= 0.1 && this.playerRacer.physics.totalDistance >= 0) {
      this.ghostSampleAccum = 0;
      const p = this.playerRacer.physics;
      this.currentLapGhostBuf.push({
        t: lapTime,
        s: p.s,
        lat: p.lateral,
        psi: p.psi,
        lean: p.leanRad,
        wheelie: p.wheelieRad,
      });
    }

    if (!this.ghostRig || !this.ghostData || this.ghostData.length < 2) return null;
    const buf = this.ghostData;
    const t = lapTime;
    if (t > buf[buf.length - 1].t) {
      this.ghostRig.root.visible = false;
      return null;
    }
    this.ghostRig.root.visible = true;

    let idx = 0;
    while (idx < buf.length - 2 && buf[idx + 1].t < t) idx++;
    const a = buf[idx];
    const b = buf[idx + 1];
    const frac = THREE.MathUtils.clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1);

    let ds = b.s - a.s;
    if (ds < -this.track.length * 0.5) ds += this.track.length;
    const s = this.track.wrapS(a.s + ds * frac);
    const lat = THREE.MathUtils.lerp(a.lat, b.lat, frac);
    const psi = THREE.MathUtils.lerp(a.psi, b.psi, frac);
    const lean = THREE.MathUtils.lerp(a.lean, b.lean, frac);
    const wheelie = THREE.MathUtils.lerp(a.wheelie, b.wheelie, frac);

    const frame = this.track.sampleAt(s);
    const pos = frame.pos.clone().addScaledVector(frame.right, lat);
    const left = frame.right.clone().negate();
    const quat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(left, frame.up, frame.tangent)
    );
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -psi));

    this.ghostRig.root.position.copy(pos);
    this.ghostRig.root.quaternion.copy(quat);
    this.ghostRig.animate({
      speedMs: 45,
      leanRad: lean,
      steerRad: 0,
      wheelieRad: wheelie,
      brakeAmount: 0,
      backfire: 0,
      dt,
      time: t,
    });
    return pos;
  }

  _getSortedStandings() {
    return this.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.physics.totalDistance - a.physics.totalDistance;
    });
  }

  _finishRace() {
    this.state = 'finished';
    this.audio.setEngineActive(false);

    const standings = this._getSortedStandings();
    const playerRank = standings.findIndex((r) => r.isPlayer) + 1;

    const rows = standings.map((r, idx) => {
      let timeStr = '';
      if (r.finished) {
        timeStr = formatTime(r.finishTime);
      } else {
        const remDist = Math.max(0, RACE_LAPS * this.track.length - r.physics.totalDistance);
        const estSec = this.raceElapsed + remDist / Math.max(25, r.physics.speed);
        timeStr = `+${(estSec - this.playerRacer.finishTime).toFixed(2)}s`;
      }
      return {
        rank: idx + 1,
        name: r.name,
        dotColor: r.dotColor,
        isPlayer: r.isPlayer,
        timeStr,
      };
    });

    this.callbacks.onStateChange?.('finished', {
      playerRank,
      totalTime: formatTime(this.playerRacer.finishTime),
      bestLap: formatTime(this.playerRacer.bestLap),
      topSpeed: `${Math.round(this.playerRacer.physics.topSpeedKmh)} km/h`,
      standings: rows,
    });
  }

  _loop(now) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._loop);
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    if (this.state === 'menu') {
      if (!this.isDraggingTurntable) {
        this.turntableAngle += dt * 0.45;
      }
      this.previewMount.rotation.y = this.turntableAngle;
      if (this.previewRig) {
        this.previewRig.animate({
          speedMs: 0,
          leanRad: Math.sin(now * 0.0014) * 0.09,
          steerRad: Math.sin(now * 0.0011) * 0.15,
          wheelieRad: 0,
          brakeAmount: 0,
          backfire: 0,
          dt,
          time: now * 0.001,
        });
      }

      const stagePos = this.turntableGroup.position;
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(stagePos.x - 3.6, stagePos.y + 1.65, stagePos.z + 3.1);
      this.camera.lookAt(stagePos.x, stagePos.y + 0.88, stagePos.z);

      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'paused' || this.state === 'finished') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const allPhysics = this.racers.map((r) => r.physics);
    if (this.state === 'countdown') {
      this.countdownTimer += dt;
      const step = Math.floor(this.countdownTimer / 0.65);

      if (step !== this.lastCountdownStep) {
        this.lastCountdownStep = step;
        if (step >= 1 && step <= 5) {
          this.track.setGantryLights(step, false);
          this.hud.setCountdown(true, step, step >= 4 ? 'SET...' : 'READY', false);
          this.audio.playCountdownBeep(false);
        } else if (step === 6) {
          this.track.setGantryLights(5, true);
          this.hud.setCountdown(true, 5, 'GO!!', true);
          this.audio.playCountdownBeep(true);
          this.state = 'racing';
          this.callbacks.onStateChange?.('racing');
          setTimeout(() => {
            if (!this.disposed && this.state === 'racing') {
              this.hud.setCountdown(false, 0, '');
              this.track.setGantryLights(0, false);
            }
          }, 900);
        }
      }

      const pInput = this._readPlayerInput();
      this.playerRacer.physics.update(dt, pInput, [], false);
      this.audio.update(this.playerRacer.physics);
      this._syncRacerTransforms(dt, now * 0.001);
      this._updateCamera(dt);
      this._updateHudFrame(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.raceElapsed += dt;
    const pInput = this._readPlayerInput();

    for (const r of this.racers) {
      if (r.isPlayer) {
        r.physics.update(dt, pInput, allPhysics, true);
      } else {
        const aiIn = r.ai.computeInput(dt, this.track, allPhysics, this.playerRacer.physics);
        r.physics.update(dt, aiIn, allPhysics, true);
      }
    }

    this._checkLapsAndSectors();
    if (this.state !== 'racing') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const lapTime = Math.max(0, this.raceElapsed - this.lapStartElapsed);
    const ghostPos = this._updateGhost(dt, lapTime);

    const pp = this.playerRacer.physics.worldPos;
    this.sunLight.position.set(pp.x + 110, pp.y + 180, pp.z + 90);
    this.sunLight.target.position.copy(pp);
    this.sunLight.target.updateMatrixWorld();

    this._syncRacerTransforms(dt, now * 0.001);
    this.smoke.update(dt);
    this.audio.update(this.playerRacer.physics);
    this._updateCamera(dt);
    this._updateHudFrame(ghostPos);

    this.renderer.render(this.scene, this.camera);
  }

  _updateHudFrame(ghostPos) {
    const standings = this._getSortedStandings();
    const rank = standings.findIndex((r) => r.isPlayer) + 1;
    const lapTime = this.state === 'racing' ? Math.max(0, this.raceElapsed - this.lapStartElapsed) : 0;

    this.hud.update({
      phys: this.playerRacer.physics,
      rank,
      totalRacers: this.racers.length,
      lap: this.playerRacer.lap,
      totalLaps: RACE_LAPS,
      mode: this.config.mode,
      lapTime,
      bestLap: this.bestSessionLap,
      racers: this.racers,
      ghostPos,
    });
  }
}
