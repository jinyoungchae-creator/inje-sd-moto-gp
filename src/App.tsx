import React, { useEffect, useRef, useState } from 'react';
import { InjeSDMotoEngine } from './game/engine.js';
import { LIVERY_COLORS, BIKE_SPECS } from './game/bikeModel.js';
import { formatTime } from './game/hud.js';

const COURSES = [
  { id: 'full', name: '풀코스 (Full)', len: '3.908 km', meta: '19코너 · 고저차 40m · 업힐 & 다운힐' },
  { id: 'north', name: '북코스 (North)', len: '2.577 km', meta: '12코너 · 고속 능선 & 블라인드 크레스트' },
  { id: 'south', name: '남코스 (South)', len: '1.375 km', meta: '8코너 · 테크니컬 헤어핀 & S자 연속' },
];

const BIKE_TYPES = [
  { id: 'superbike', name: '슈퍼바이크', cc: '1000cc · 리터급', span: 'span-3' },
  { id: 'naked', name: '네이키드', cc: '800cc · 미들급', span: 'span-3' },
  { id: 'ninja400', name: '닌자 400', cc: '399cc · 쿼터', span: 'span-2' },
  { id: 'r3', name: 'YZF-R3', cc: '321cc · 쿼터', span: 'span-2' },
  { id: 'minigp', name: '미니 GP', cc: '250cc · 코너링', span: 'span-2' },
];

const HELMET_STYLES = [
  { id: 'aero', label: '에어로 핀' },
  { id: 'cat', label: '고양이 귀' },
  { id: 'horns', label: '악마 뿔' },
  { id: 'wings', label: '날개' },
  { id: 'visor', label: '레트로 고글' },
];

const FAVORITE_NUMBERS = [1, 7, 10, 15, 20, 27, 46, 58, 63, 77, 88, 93, 96, 97, 99];

interface RaceResult {
  playerRank: number;
  totalTime: string;
  bestLap: string;
  topSpeed: string;
  standings: Array<{
    rank: number;
    name: string;
    dotColor: string;
    isPlayer: boolean;
    timeStr: string;
  }>;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<any>(null);

  const [courseId, setCourseId] = useState<'full' | 'north' | 'south'>('full');
  const [mode, setMode] = useState<'race' | 'timeattack'>('race');
  const [bikeType, setBikeType] = useState<'superbike' | 'naked' | 'ninja400' | 'r3' | 'minigp'>('r3');
  const [colorId, setColorId] = useState<string>('newbie15');
  const [helmetStyle, setHelmetStyle] = useState<string>('aero');
  const [raceNumber, setRaceNumber] = useState<number>(15);

  const [gameState, setGameState] = useState<'menu' | 'countdown' | 'racing' | 'paused' | 'finished'>('menu');
  const [muted, setMuted] = useState<boolean>(false);
  const [records, setRecords] = useState<Record<string, number>>({});
  const [pauseInfo, setPauseInfo] = useState<string>('인제스피디움 풀코스');
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new InjeSDMotoEngine(
      canvasRef.current,
      { courseId, mode, bikeType, colorId, helmetStyle, raceNumber },
      {
        onStateChange: (nextState: any, payload?: any) => {
          setGameState(nextState);
          if (nextState === 'paused' && payload?.courseInfo) {
            setPauseInfo(payload.courseInfo);
          }
          if (nextState === 'finished' && payload) {
            setRaceResult(payload);
          }
        },
        onMuteChange: (isMuted: boolean) => setMuted(isMuted),
        onRecordsChange: (recs: Record<string, number>) => setRecords(recs),
      }
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.updateConfig({ courseId, mode, bikeType, colorId, helmetStyle, raceNumber });
  }, [courseId, mode, bikeType, colorId, helmetStyle, raceNumber]);

  const stats = BIKE_SPECS[bikeType].uiStats;

  const stepNumber = (delta: number) => {
    const idx = FAVORITE_NUMBERS.indexOf(raceNumber);
    const nextIdx = (idx + delta + FAVORITE_NUMBERS.length) % FAVORITE_NUMBERS.length;
    setRaceNumber(FAVORITE_NUMBERS[nextIdx]);
  };

  const bindTouch = (key: string) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(key, true);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(key, false);
    },
    onTouchCancel: (e: React.TouchEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(key, false);
    },
  });

  return (
    <>
      <canvas id="game-canvas" ref={canvasRef} />
      <div id="speed-lines" className="speed-lines" />

      {/* ================= MENU / GARAGE OVERLAY ================= */}
      <div id="menu-overlay" className={`overlay menu-overlay ${gameState !== 'menu' ? 'hidden' : ''}`}>
        <div className="menu-header">
          <div className="brand-badge">GANGWON · KOREA · 3.908 KM</div>
          <h1>
            INJE SPEEDIUM <span className="accent">SD MOTO</span>
          </h1>
          <p className="subtitle">강원도 인제스피디움의 고저차와 19개 코너를 달리는 3D SD 모터사이클 레이싱</p>
        </div>

        <div className="menu-grid">
          {/* Left Panel: Course & Mode */}
          <section className="glass-panel left-panel">
            <div className="panel-section">
              <h2>
                코스 선택 <span className="en-tag">CIRCUIT</span>
              </h2>
              <div className="course-cards">
                {COURSES.map((c) => (
                  <button
                    key={c.id}
                    className={`course-card ${courseId === c.id ? 'active' : ''}`}
                    onClick={() => setCourseId(c.id as 'full' | 'north' | 'south')}
                  >
                    <div className="course-card-top">
                      <span className="course-name">{c.name}</span>
                      <span className="course-len">{c.len}</span>
                    </div>
                    <div className="course-meta">{c.meta}</div>
                    <div className="course-record">
                      베스트: {records[c.id] ? formatTime(records[c.id]) : '--:--.---'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-section">
              <h2>
                게임 모드 <span className="en-tag">MODE</span>
              </h2>
              <div className="mode-toggle">
                <button
                  className={`mode-btn ${mode === 'race' ? 'active' : ''}`}
                  onClick={() => setMode('race')}
                >
                  <span className="mode-title">🏁 AI 라이벌 레이스</span>
                  <span className="mode-desc">AI 5명과 3랩 그리드 대결</span>
                </button>
                <button
                  className={`mode-btn ${mode === 'timeattack' ? 'active' : ''}`}
                  onClick={() => setMode('timeattack')}
                >
                  <span className="mode-title">⏱️ 타임어택</span>
                  <span className="mode-desc">섹터 기록 &amp; 베스트 고스트 도전</span>
                </button>
              </div>
            </div>

            <div className="panel-section controls-mini">
              <div className="ctrl-row">
                <kbd>W</kbd>/<kbd>↑</kbd> 가속 <kbd>S</kbd>/<kbd>↓</kbd> 브레이크 <kbd>A</kbd>
                <kbd>D</kbd> 코너링(린)
              </div>
              <div className="ctrl-row">
                <kbd>Shift</kbd>/<kbd>Space</kbd> 윌리(Wheelie) <kbd>C</kbd> 카메라 <kbd>R</kbd> 코스복귀{' '}
                <kbd>M</kbd> 음소거
              </div>
            </div>
          </section>

          {/* Center: 3D SD Bike Turntable */}
          <div className="turntable-stage">
            <div className="turntable-hint">드래그로 SD 라이더 회전 · 실시간 프리뷰</div>
            <button className="start-btn" onClick={() => engineRef.current?.startSession()}>
              <span>레이스 출발</span>
              <small>START ENGINE</small>
            </button>
          </div>

          {/* Right Panel: SD Rider & Bike Garage */}
          <section className="glass-panel right-panel">
            <div className="panel-section">
              <h2>
                바이크 클래스 <span className="en-tag">BIKE</span>
              </h2>
              <div className="bike-type-grid">
                {BIKE_TYPES.map((b) => (
                  <button
                    key={b.id}
                    className={`bike-type-btn ${b.span} ${bikeType === b.id ? 'active' : ''}`}
                    onClick={() =>
                      setBikeType(b.id as 'superbike' | 'naked' | 'ninja400' | 'r3' | 'minigp')
                    }
                  >
                    <span className="bt-name">{b.name}</span>
                    <span className="bt-cc">{b.cc}</span>
                  </button>
                ))}
              </div>
              <div className="stat-bars">
                <div className="stat-row">
                  <span>최고속도</span>
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${stats.speed}%` }} />
                  </div>
                </div>
                <div className="stat-row">
                  <span>가속력</span>
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${stats.accel}%` }} />
                  </div>
                </div>
                <div className="stat-row">
                  <span>코너링</span>
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${stats.handling}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="panel-section">
              <h2>
                팀 컬러 &amp; 슈트 <span className="en-tag">LIVERY</span>
              </h2>
              <div className="color-swatches">
                {LIVERY_COLORS.map((c: any) => (
                  <button
                    key={c.id}
                    className={`swatch ${colorId === c.id ? 'active' : ''}`}
                    style={{
                      background: c.isNewbieSuit
                        ? 'linear-gradient(135deg, #151922 50%, #e11d2e 50%)'
                        : `#${c.primary.toString(16).padStart(6, '0')}`,
                    }}
                    title={c.name}
                    onClick={() => setColorId(c.id)}
                  />
                ))}
              </div>
            </div>

            <div className="panel-section">
              <h2>
                SD 헬멧 파츠 <span className="en-tag">HELMET</span>
              </h2>
              <div className="helmet-grid">
                {HELMET_STYLES.map((h) => (
                  <button
                    key={h.id}
                    className={`chip-btn ${helmetStyle === h.id ? 'active' : ''}`}
                    onClick={() => setHelmetStyle(h.id)}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-section number-row">
              <label>엔트리 넘버</label>
              <div className="number-picker">
                <button className="icon-btn" onClick={() => stepNumber(-1)}>
                  ◀
                </button>
                <span className="race-num-badge">{raceNumber}</span>
                <button className="icon-btn" onClick={() => stepNumber(1)}>
                  ▶
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ================= IN-GAME HUD (60fps direct DOM updates via GameHUD) ================= */}
      <div id="hud" className="hud hidden">
        <div className="hud-top-left">
          <div className="hud-card pos-card" id="pos-card">
            <div className="pos-rank" id="hud-pos">
              1<span className="pos-suffix">ST</span>
            </div>
            <div className="pos-sub" id="hud-pos-total">
              / 6
            </div>
          </div>
          <div className="hud-card lap-card">
            <div className="hud-label" id="hud-course-label">
              INJE FULL
            </div>
            <div className="lap-val" id="hud-lap">
              LAP 1 / 3
            </div>
            <div className="elevation-tag" id="hud-elevation">
              고도 10m · 평지
            </div>
          </div>
        </div>

        <div className="hud-top-center">
          <div className="timer-pill">
            <div className="timer-main" id="hud-lap-time">
              00:00.000
            </div>
            <div className="timer-sub-row">
              <span>
                BEST <strong id="hud-best-time">--:--.---</strong>
              </span>
              <span id="hud-delta" className="delta-badge" />
            </div>
            <div className="sectors-row" id="hud-sectors">
              <span className="sector-chip" id="sec-1">
                S1 --.-
              </span>
              <span className="sector-chip" id="sec-2">
                S2 --.-
              </span>
              <span className="sector-chip" id="sec-3">
                S3 --.-
              </span>
            </div>
          </div>
        </div>

        <div className="hud-top-right">
          <div className="hud-actions">
            <button
              className="hud-mini-btn"
              title="카메라 전환 (C)"
              onClick={() => engineRef.current?.cycleCamera()}
            >
              📷 시점
            </button>
            <button
              className="hud-mini-btn"
              title="사운드 토글 (M)"
              onClick={() => engineRef.current?.toggleMute()}
            >
              {muted ? '🔇 음소거' : '🔊 소리'}
            </button>
            <button
              className="hud-mini-btn"
              title="일시정지 (ESC)"
              onClick={() => engineRef.current?.togglePause()}
            >
              ⏸ 메뉴
            </button>
          </div>
          <div className="minimap-wrap">
            <canvas id="minimap-canvas" width={180} height={180} />
            <div className="minimap-label">MINIMAP</div>
          </div>
        </div>

        <div id="countdown-banner" className="countdown-banner hidden">
          <div className="start-lights" id="start-lights">
            <span className="light" />
            <span className="light" />
            <span className="light" />
            <span className="light" />
            <span className="light" />
          </div>
          <div className="countdown-text" id="countdown-text">
            READY
          </div>
        </div>

        <div id="toast-stack" className="toast-stack" />

        <div className="hud-bottom-left">
          <div id="badge-slipstream" className="status-pill slipstream hidden">
            <span className="pill-title">💨 SLIPSTREAM</span>
            <div className="pill-meter">
              <div id="slipstream-fill" className="pill-fill" />
            </div>
          </div>
          <div id="badge-wheelie" className="status-pill wheelie hidden">
            <span className="pill-title">🔥 WHEELIE</span>
            <span id="wheelie-time" className="pill-val">
              0.0s
            </span>
          </div>
          <div id="badge-kneedown" className="status-pill kneedown hidden">
            <span className="pill-title">⚡ KNEE DOWN!</span>
          </div>
          <div id="badge-offtrack" className="status-pill offtrack hidden">
            <span className="pill-title">⚠️ OFF TRACK</span>
          </div>
        </div>

        <div className="hud-bottom-center">
          <div className="lean-gauge">
            <svg viewBox="0 0 180 76" width="180" height="76">
              <path
                d="M 20 64 A 70 70 0 0 1 160 64"
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                id="lean-arc-left"
                d="M 90 14 A 70 70 0 0 0 20 64"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="110"
                strokeDashoffset="110"
              />
              <path
                id="lean-arc-right"
                d="M 90 14 A 70 70 0 0 1 160 64"
                fill="none"
                stroke="#f97316"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="110"
                strokeDashoffset="110"
              />
              <line
                id="lean-needle"
                x1="90"
                y1="64"
                x2="90"
                y2="16"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="90" cy="64" r="5" fill="#ffffff" />
            </svg>
            <div className="lean-readout" id="hud-lean">
              0°
            </div>
          </div>
        </div>

        <div className="hud-bottom-right">
          <div className="speedo-panel">
            <div className="rpm-bar-wrap">
              <div className="rpm-bar">
                <div id="rpm-fill" className="rpm-fill" />
              </div>
            </div>
            <div className="speedo-main">
              <div className="gear-box">
                <span className="gear-label">GEAR</span>
                <span id="hud-gear" className="gear-val">
                  1
                </span>
              </div>
              <div className="speed-box">
                <span id="hud-speed" className="speed-val">
                  0
                </span>
                <span className="speed-unit">km/h</span>
              </div>
            </div>
            <div className="pedal-bars">
              <div className="pedal-wrap">
                <span className="p-lbl">THR</span>
                <div className="p-bar">
                  <div id="bar-thr" className="p-fill thr" />
                </div>
              </div>
              <div className="pedal-wrap">
                <span className="p-lbl">BRK</span>
                <div className="p-bar">
                  <div id="bar-brk" className="p-fill brk" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="touch-controls">
          <div className="touch-left">
            <button className="touch-btn" {...bindTouch('left')}>
              ◀
            </button>
            <button className="touch-btn" {...bindTouch('right')}>
              ▶
            </button>
          </div>
          <div className="touch-right">
            <button className="touch-btn small" {...bindTouch('wheelie')}>
              윌리
            </button>
            <button className="touch-btn brake" {...bindTouch('brake')}>
              BRK
            </button>
            <button className="touch-btn gas" {...bindTouch('gas')}>
              GAS
            </button>
          </div>
        </div>
      </div>

      {/* ================= PAUSE MODAL ================= */}
      {gameState === 'paused' && (
        <div className="overlay modal-overlay">
          <div className="modal-card">
            <h2>일시정지</h2>
            <p className="modal-sub">{pauseInfo}</p>
            <div className="modal-actions">
              <button className="primary-btn" onClick={() => engineRef.current?.togglePause()}>
                계속 달리기
              </button>
              <button className="secondary-btn" onClick={() => engineRef.current?.startSession()}>
                처음부터 다시 시작
              </button>
              <button className="ghost-btn" onClick={() => engineRef.current?.returnToGarage()}>
                개러지 / 코스 선택으로
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= FINISH / RESULTS MODAL ================= */}
      {gameState === 'finished' && raceResult && (
        <div className="overlay modal-overlay">
          <div className="modal-card result-card">
            <div className="result-badge">
              {raceResult.playerRank === 1 ? '🏆 CHAMPION · CHECKERED FLAG' : '🏁 CHECKERED FLAG'}
            </div>
            <h2>{raceResult.playerRank === 1 ? '1위 우승!' : `${raceResult.playerRank}위 피니시!`}</h2>
            <div className="result-stats">
              <div className="r-stat">
                <span>총 주행시간</span>
                <strong>{raceResult.totalTime}</strong>
              </div>
              <div className="r-stat">
                <span>베스트 랩</span>
                <strong>{raceResult.bestLap}</strong>
              </div>
              <div className="r-stat">
                <span>최고 속도</span>
                <strong>{raceResult.topSpeed}</strong>
              </div>
            </div>
            <div className="standings-list">
              {raceResult.standings.map((row) => (
                <div key={row.rank} className={`standing-row ${row.isPlayer ? 'is-player' : ''}`}>
                  <div className="standing-left">
                    <span>
                      <strong>{row.rank}위</strong>
                    </span>
                    <span className="standing-dot" style={{ background: row.dotColor }} />
                    <span>{row.name}</span>
                  </div>
                  <span>{row.timeStr}</span>
                </div>
              ))}
            </div>
            <div className="modal-actions horizontal">
              <button className="primary-btn" onClick={() => engineRef.current?.startSession()}>
                다시 레이스
              </button>
              <button className="secondary-btn" onClick={() => engineRef.current?.returnToGarage()}>
                개러지로 돌아가기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
