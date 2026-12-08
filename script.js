(() => {
  'use strict';

  /* ========================================================================
     Referencias del DOM y máquina de estados
     Fases: 'intro' -> 'story' -> 'heartReady' -> 'letter'
     ======================================================================== */

  const canvas = document.getElementById('hearts-canvas');
  const mainStage = document.getElementById('main-stage');
  const introScreen = document.getElementById('intro-screen');
  const revealBtn = document.getElementById('reveal-btn');

  const heartStage = document.getElementById('heart-stage');
  const giantHeartBtn = document.getElementById('giant-heart-btn');

  const revealScreen = document.getElementById('reveal-screen');
  const birthdayHeading = document.getElementById('birthday-heading');
  const surpriseBtn = document.getElementById('surprise-btn');

  const surpriseModal = document.getElementById('surprise-modal');
  const surpriseSheetWrap = surpriseModal ? surpriseModal.querySelector('.surprise-sheet-wrap') : null;
  const surpriseBackdrop = document.getElementById('surprise-backdrop');
  const surpriseTitle = document.getElementById('surprise-title');
  const closeSurpriseX = document.getElementById('close-surprise-x');
  const closeSurpriseBtn = document.getElementById('close-surprise-btn');

  const audioControls = document.getElementById('audio-controls');
  const muteAudioBtn = document.getElementById('mute-audio-btn');
  const replayAudioBtn = document.getElementById('replay-audio-btn');

  if (!canvas || !introScreen || !revealBtn || !heartStage || !giantHeartBtn || !revealScreen) {
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true });

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;

  let phase = 'intro'; // 'intro' | 'story' | 'heartReady' | 'letter'
  let isSurpriseOpen = false;
  let surpriseCloseTimer = null;
  let isMuted = false;

  /* ========================================================================
     Motor Musical Web Audio API
     Vals romántico suave tipo cajita de música / piano de fieltro + celesta
     ======================================================================== */

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext || null;
  const hasWebAudio = typeof AudioContextCtor === 'function';

  let audioCtx = null;
  let masterGain = null;
  let waltzBus = null;
  let wetDelayNode = null;
  let activeWaltzOscs = [];
  let musicLoopTimer = null;
  let musicPlaying = false;
  let lastReplayAt = 0;
  let lastChimeAt = 0;

  // Melodía original en compás de vals tierno (F mayor / D menor cálido, ~13.2s por ciclo)
  const ROMANTIC_WALTZ = [
    // Compás 1 — Fmaj7
    { t: 0.00, f: 174.61, d: 1.7, v: 0.14, pad: true }, // F3
    { t: 0.00, f: 523.25, d: 1.2, v: 0.18 },            // C5
    { t: 0.44, f: 261.63, d: 1.0, v: 0.09, pad: true }, // C4
    { t: 0.44, f: 659.25, d: 1.1, v: 0.18 },            // E5
    { t: 0.88, f: 329.63, d: 1.0, v: 0.09, pad: true }, // E4
    { t: 0.88, f: 698.46, d: 1.3, v: 0.20 },            // F5
    { t: 1.32, f: 880.00, d: 1.8, v: 0.19 },            // A5
    // Compás 2 — Dm9
    { t: 1.76, f: 146.83, d: 1.8, v: 0.13, pad: true }, // D3
    { t: 1.76, f: 783.99, d: 1.3, v: 0.18 },            // G5
    { t: 2.20, f: 220.00, d: 1.1, v: 0.09, pad: true }, // A3
    { t: 2.20, f: 698.46, d: 1.2, v: 0.17 },            // F5
    { t: 2.64, f: 329.63, d: 1.1, v: 0.09, pad: true }, // E4
    { t: 2.64, f: 659.25, d: 1.6, v: 0.17 },            // E5
    { t: 3.08, f: 587.33, d: 1.5, v: 0.16 },            // D5
    // Compás 3 — Bbmaj7
    { t: 3.52, f: 233.08, d: 1.8, v: 0.13, pad: true }, // Bb3
    { t: 3.52, f: 587.33, d: 1.2, v: 0.18 },            // D5
    { t: 3.96, f: 293.66, d: 1.0, v: 0.09, pad: true }, // D4
    { t: 3.96, f: 698.46, d: 1.2, v: 0.18 },            // F5
    { t: 4.40, f: 349.23, d: 1.1, v: 0.09, pad: true }, // F4
    { t: 4.40, f: 880.00, d: 1.5, v: 0.19 },            // A5
    { t: 4.84, f: 783.99, d: 1.4, v: 0.18 },            // G5
    // Compás 4 — C9sus4 -> C7
    { t: 5.28, f: 130.81, d: 2.0, v: 0.13, pad: true }, // C3
    { t: 5.28, f: 698.46, d: 1.2, v: 0.17 },            // F5
    { t: 5.72, f: 261.63, d: 1.1, v: 0.09, pad: true }, // C4
    { t: 5.72, f: 659.25, d: 1.6, v: 0.18 },            // E5
    { t: 6.16, f: 392.00, d: 1.2, v: 0.09, pad: true }, // G4
    { t: 6.16, f: 523.25, d: 1.9, v: 0.16 },            // C5
    // Compás 5 — Fmaj9 (vuelo luminoso)
    { t: 7.04, f: 174.61, d: 1.8, v: 0.14, pad: true }, // F3
    { t: 7.04, f: 659.25, d: 1.2, v: 0.18 },            // E5
    { t: 7.48, f: 261.63, d: 1.1, v: 0.09, pad: true }, // C4
    { t: 7.48, f: 698.46, d: 1.2, v: 0.19 },            // F5
    { t: 7.92, f: 392.00, d: 1.1, v: 0.09, pad: true }, // G4
    { t: 7.92, f: 880.00, d: 1.3, v: 0.19 },            // A5
    { t: 8.36, f: 1046.50, d: 2.1, v: 0.17 },           // C6
    // Compás 6 — Am7 / Dm7
    { t: 8.80, f: 220.00, d: 1.8, v: 0.12, pad: true }, // A3
    { t: 8.80, f: 932.33, d: 1.2, v: 0.16 },            // Bb5
    { t: 9.24, f: 329.63, d: 1.1, v: 0.09, pad: true }, // E4
    { t: 9.24, f: 880.00, d: 1.3, v: 0.17 },            // A5
    { t: 9.68, f: 392.00, d: 1.1, v: 0.09, pad: true }, // G4
    { t: 9.68, f: 783.99, d: 1.6, v: 0.17 },            // G5
    // Compás 7 — Gm7 -> C9
    { t: 10.56, f: 196.00, d: 1.8, v: 0.13, pad: true }, // G3
    { t: 10.56, f: 698.46, d: 1.2, v: 0.17 },            // F5
    { t: 11.00, f: 293.66, d: 1.1, v: 0.09, pad: true }, // D4
    { t: 11.00, f: 659.25, d: 1.2, v: 0.17 },            // E5
    { t: 11.44, f: 261.63, d: 1.2, v: 0.09, pad: true }, // C4
    { t: 11.44, f: 587.33, d: 1.3, v: 0.16 },            // D5
    { t: 11.88, f: 659.25, d: 1.5, v: 0.17 },            // E5
    // Compás 8 — Resolución cálida Fmaj9
    { t: 12.32, f: 174.61, d: 2.6, v: 0.14, pad: true }, // F3
    { t: 12.32, f: 349.23, d: 2.4, v: 0.09, pad: true }, // F4
    { t: 12.32, f: 440.00, d: 2.4, v: 0.09, pad: true }, // A4
    { t: 12.32, f: 698.46, d: 2.8, v: 0.19 }             // F5
  ];

  const WALTZ_CYCLE_MS = 15200;

  function ensureAudioGraph() {
    if (!hasWebAudio) return false;

    try {
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(isMuted ? 0.0001 : 0.25, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);

        // Eco cálido de sala suave
        wetDelayNode = audioCtx.createDelay(1.0);
        wetDelayNode.delayTime.setValueAtTime(0.36, audioCtx.currentTime);

        const wetFeedbackGain = audioCtx.createGain();
        wetFeedbackGain.gain.setValueAtTime(0.24, audioCtx.currentTime);

        const wetFilter = audioCtx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.setValueAtTime(2000, audioCtx.currentTime);

        const wetOutputGain = audioCtx.createGain();
        wetOutputGain.gain.setValueAtTime(0.28, audioCtx.currentTime);

        wetDelayNode.connect(wetFilter);
        wetFilter.connect(wetFeedbackGain);
        wetFeedbackGain.connect(wetDelayNode);
        wetFilter.connect(wetOutputGain);
        wetOutputGain.connect(masterGain);

        waltzBus = audioCtx.createGain();
        waltzBus.gain.setValueAtTime(1, audioCtx.currentTime);
        waltzBus.connect(masterGain);
        waltzBus.connect(wetDelayNode);
      }

      if (audioCtx.state !== 'running') {
        audioCtx.resume().catch(() => {});
      }

      return true;
    } catch {
      return false;
    }
  }

  function playNote(freq, startTime, duration, volume, isPad, targetBus, trackArray) {
    if (!audioCtx || !masterGain) return;

    try {
      const noteGain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isPad ? 1300 : 3200, startTime);
      filter.frequency.exponentialRampToValueAtTime(isPad ? 520 : 1050, startTime + duration);

      const oscMain = audioCtx.createOscillator();
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, startTime);

      const oscOver = audioCtx.createOscillator();
      const overGain = audioCtx.createGain();
      oscOver.type = 'triangle';
      oscOver.frequency.setValueAtTime(isPad ? freq * 1.5 : freq * 2, startTime);
      overGain.gain.setValueAtTime(isPad ? 0.05 : 0.11, startTime);
      overGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.5);

      const attack = isPad ? 0.09 : 0.026;
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(volume, startTime + attack);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      oscMain.connect(filter);
      oscOver.connect(overGain);
      overGain.connect(filter);
      filter.connect(noteGain);

      if (targetBus) {
        noteGain.connect(targetBus);
      } else {
        noteGain.connect(masterGain);
        if (wetDelayNode) {
          noteGain.connect(wetDelayNode);
        }
      }

      if (trackArray) {
        trackArray.push(oscMain, oscOver);
      }

      oscMain.onended = () => {
        try {
          oscMain.disconnect();
          oscOver.disconnect();
          overGain.disconnect();
          filter.disconnect();
          noteGain.disconnect();
        } catch {
          // Desconexión segura
        }
      };

      oscMain.start(startTime);
      oscOver.start(startTime);
      oscMain.stop(startTime + duration + 0.06);
      oscOver.stop(startTime + duration + 0.06);
    } catch {
      // Silencio seguro si el navegador limita voces
    }
  }

  function stopWaltzPlayback() {
    if (musicLoopTimer !== null) {
      window.clearTimeout(musicLoopTimer);
      musicLoopTimer = null;
    }

    if (!audioCtx) {
      activeWaltzOscs = [];
      return;
    }

    const oldOscs = activeWaltzOscs;
    activeWaltzOscs = [];

    if (waltzBus) {
      const oldBus = waltzBus;
      try {
        const now = audioCtx.currentTime;
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setTargetAtTime(0.0001, now, 0.018);

        waltzBus = audioCtx.createGain();
        waltzBus.gain.setValueAtTime(1, now);
        waltzBus.connect(masterGain);
        if (wetDelayNode) {
          waltzBus.connect(wetDelayNode);
        }

        window.setTimeout(() => {
          for (let i = 0; i < oldOscs.length; i += 1) {
            try {
              oldOscs[i].stop();
              oldOscs[i].disconnect();
            } catch {
              // Ya detenido
            }
          }
          try {
            oldBus.disconnect();
          } catch {
            // Ya desconectado
          }
        }, 90);
      } catch {
        // Silencio seguro
      }
    }
  }

  function scheduleWaltzBar() {
    if (!musicPlaying || isMuted || document.visibilityState === 'hidden') return;
    if (!ensureAudioGraph() || !audioCtx || !waltzBus) return;

    stopWaltzPlayback();
    const base = audioCtx.currentTime + 0.05;
    for (let i = 0; i < ROMANTIC_WALTZ.length; i += 1) {
      const n = ROMANTIC_WALTZ[i];
      playNote(n.f, base + n.t, n.d, n.v, Boolean(n.pad), waltzBus, activeWaltzOscs);
    }

    musicLoopTimer = window.setTimeout(scheduleWaltzBar, WALTZ_CYCLE_MS);
  }

  function startRomanticMusic() {
    musicPlaying = true;
    scheduleWaltzBar();
  }

  function playSparkleFlourish(notes) {
    if (isMuted) return;
    const nowMs = performance.now();
    if (nowMs - lastChimeAt < 260) return;
    lastChimeAt = nowMs;

    if (!ensureAudioGraph() || !audioCtx) return;
    const now = audioCtx.currentTime + 0.02;
    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      playNote(n.freq, now + n.offset, n.dur, n.vol, false, null, null);
    }
  }

  function playHeartOpenChime() {
    playSparkleFlourish([
      { freq: 523.25, offset: 0.00, dur: 1.8, vol: 0.18 }, // C5
      { freq: 659.25, offset: 0.09, dur: 1.9, vol: 0.18 }, // E5
      { freq: 783.99, offset: 0.18, dur: 2.0, vol: 0.17 }, // G5
      { freq: 1046.50, offset: 0.28, dur: 2.4, vol: 0.16 } // C6
    ]);
  }

  // Guiño delicado tipo celesta navideña al desplegar «El Cascanueces»
  function playNutcrackerChime() {
    playSparkleFlourish([
      { freq: 1318.51, offset: 0.00, dur: 1.1, vol: 0.13 }, // E6
      { freq: 1046.50, offset: 0.11, dur: 1.1, vol: 0.13 }, // C6
      { freq: 1318.51, offset: 0.22, dur: 1.2, vol: 0.14 }, // E6
      { freq: 1244.51, offset: 0.34, dur: 1.2, vol: 0.12 }, // D#6
      { freq: 1567.98, offset: 0.48, dur: 2.2, vol: 0.15 }  // G6
    ]);
  }

  function setMuted(nextMuted, autoResumeMusic) {
    isMuted = nextMuted;
    if (muteAudioBtn) {
      muteAudioBtn.setAttribute('aria-pressed', String(isMuted));
      muteAudioBtn.setAttribute('aria-label', isMuted ? 'Activar sonido' : 'Silenciar sonido');
    }

    if (audioCtx && masterGain) {
      try {
        masterGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.25, audioCtx.currentTime, 0.04);
      } catch {
        // Ignorar si no está listo
      }
    }

    if (isMuted) {
      stopWaltzPlayback();
    } else if (autoResumeMusic && musicPlaying) {
      scheduleWaltzBar();
    }
  }

  function revealAudioControls() {
    if (!audioControls || !hasWebAudio) return;
    if (!audioControls.hidden) return;

    audioControls.hidden = false;
    audioControls.setAttribute('aria-hidden', 'false');
    if (muteAudioBtn) muteAudioBtn.disabled = false;
    if (replayAudioBtn) replayAudioBtn.disabled = false;

    void audioControls.offsetWidth;
    window.requestAnimationFrame(() => {
      audioControls.classList.add('is-visible');
    });
  }

  /* ========================================================================
     Motor Visual en HTML5 Canvas:
     1) Micro-partículas flotantes
     2) Historia animada: línea -> pasto -> nube -> semilla -> tallo -> corazón gigante
     3) Explosión y lluvia continua de corazones Bézier
     ======================================================================== */

  let viewportW = document.documentElement.clientWidth || window.innerWidth;
  let viewportH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId = null;
  let lastFrameTime = 0;
  let ambientHeartTimer = 0;

  const sparkles = [];
  const hearts = [];
  const ripples = [];

  // Estado de la escena cinematográfica del pasto, nube, semilla y corazón gigante
  const story = {
    active: false,
    time: 0,
    fadeOut: 1,
    fadingOut: false,
    seedBurstDone: false,
    heartReadyTriggered: false,
    grassBlades: [],
    flowers: [],
    seedTrail: []
  };

  const HEART_PALETTE = [
    { fill: '#F7C6D9', rim: 'rgba(255, 255, 255, 0.72)', glow: 'rgba(247, 198, 217, 0.34)' },
    { fill: '#F2A6C2', rim: 'rgba(255, 253, 251, 0.65)', glow: 'rgba(242, 166, 194, 0.34)' },
    { fill: '#E285A8', rim: 'rgba(255, 253, 251, 0.56)', glow: 'rgba(226, 133, 168, 0.30)' },
    { fill: '#FFFDFB', rim: 'rgba(242, 166, 194, 0.60)', glow: 'rgba(255, 255, 255, 0.44)' },
    { fill: '#F3E8DD', rim: 'rgba(226, 133, 168, 0.44)', glow: 'rgba(247, 198, 217, 0.28)' }
  ];

  const SURPRISE_PALETTE = [
    { fill: '#FFFDFB', rim: 'rgba(235, 199, 158, 0.78)', glow: 'rgba(245, 224, 196, 0.44)' },
    { fill: '#F5E4CE', rim: 'rgba(255, 255, 255, 0.82)', glow: 'rgba(247, 198, 217, 0.38)' },
    { fill: '#F7C6D9', rim: 'rgba(255, 255, 255, 0.80)', glow: 'rgba(247, 198, 217, 0.40)' },
    { fill: '#F2A6C2', rim: 'rgba(255, 253, 251, 0.76)', glow: 'rgba(242, 166, 194, 0.38)' },
    { fill: '#E285A8', rim: 'rgba(250, 246, 240, 0.76)', glow: 'rgba(226, 133, 168, 0.34)' }
  ];

  const GRASS_COLORS = ['#9BB793', '#8AA982', '#ADC5A5', '#7F9E77', '#BDD2B5'];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function clamp01(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutSine(t) {
    const x = clamp01(t);
    return -(Math.cos(Math.PI * x) - 1) / 2;
  }

  function easeOutBackSoft(t) {
    const x = clamp01(t);
    const c1 = 1.25;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function getStoryMetrics() {
    const cx = viewportW * 0.5;
    const groundY = Math.round(viewportH * 0.69);
    const meadowHalfW = Math.min(viewportW * 0.42, 310);
    const cloudY = Math.round(viewportH * 0.16);
    const heartRadius = Math.min(viewportW * 0.34, viewportH * 0.21, 136);
    const stemHeight = Math.min(viewportH * 0.24, heartRadius * 1.48);
    const heartCenterY = Math.max(heartRadius * 1.05 + 56, groundY - stemHeight - heartRadius * 0.38);

    return { cx, groundY, meadowHalfW, cloudY, heartRadius, stemHeight, heartCenterY };
  }

  function syncHeartOverlayPosition() {
    const m = getStoryMetrics();
    const hitSize = Math.round(m.heartRadius * 2.05);
    heartStage.style.setProperty('--heart-cx', `${m.cx}px`);
    heartStage.style.setProperty('--heart-cy', `${m.heartCenterY}px`);
    heartStage.style.setProperty('--heart-hit', `${hitSize}px`);
  }

  function buildMeadowGeometry() {
    story.grassBlades = [];
    story.flowers = [];
    story.seedTrail = [];

    const bladeCount = viewportW < 640 ? 64 : 88;
    for (let i = 0; i < bladeCount; i += 1) {
      // u en [-1, 1] — más frondoso en el centro y más suave hacia los extremos
      const u = -1 + (2 * i) / (bladeCount - 1) + rand(-0.015, 0.015);
      const distFromCenter = Math.abs(u);
      const envelope = Math.max(0.26, 1 - Math.pow(distFromCenter, 1.85));
      story.grassBlades.push({
        u,
        height: rand(16, 44) * envelope,
        lean: rand(-14, 14) + u * 6,
        width: rand(1.6, 3.0) * (0.75 + 0.25 * envelope),
        delay: distFromCenter * 0.52 + rand(0, 0.22),
        swayPhase: rand(0, Math.PI * 2),
        swaySpeed: rand(1.4, 2.3),
        color: pick(GRASS_COLORS)
      });
    }

    const flowerCount = viewportW < 640 ? 7 : 10;
    for (let i = 0; i < flowerCount; i += 1) {
      const u = rand(-0.82, 0.82);
      if (Math.abs(u) < 0.12) continue; // Deja libre el centro exacto para la semilla
      story.flowers.push({
        u,
        stemH: rand(18, 34) * (1 - Math.abs(u) * 0.45),
        lean: rand(-6, 6),
        size: rand(3.0, 4.6),
        delay: 0.48 + Math.abs(u) * 0.45 + rand(0, 0.2),
        color: Math.random() < 0.65 ? '#F7C6D9' : '#FFFDFB'
      });
    }
  }

  function getMaxHearts() {
    return viewportW < 640 ? 115 : 165;
  }

  function getSparkleCount() {
    if (prefersReducedMotion) return 14;
    return viewportW < 640 ? 28 : 44;
  }

  function createSparkle(randomY) {
    const isStar = Math.random() < 0.34;
    return {
      x: rand(0, viewportW),
      y: randomY ? rand(0, viewportH) : viewportH + rand(6, 40),
      radius: isStar ? rand(2.2, 4.2) : rand(1.1, 2.7),
      vy: rand(-8, -22),
      vx: rand(-5, 5),
      phase: rand(0, Math.PI * 2),
      twinkleSpeed: rand(1.1, 2.6),
      baseAlpha: rand(0.22, 0.62),
      isStar,
      color: Math.random() < 0.55 ? '#FFFFFF' : '#F7C6D9'
    };
  }

  function syncSparkles() {
    const target = getSparkleCount();
    while (sparkles.length < target) {
      sparkles.push(createSparkle(true));
    }
    if (sparkles.length > target) {
      sparkles.length = target;
    }
  }

  function resizeCanvas() {
    const prevW = viewportW;
    const prevH = viewportH;
    const rect = canvas.getBoundingClientRect();

    viewportW = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
    viewportH = Math.max(1, Math.round(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(viewportW * dpr));
    canvas.height = Math.max(1, Math.floor(viewportH * dpr));

    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (prevW > 0 && prevH > 0 && (prevW !== viewportW || prevH !== viewportH)) {
      const scaleX = viewportW / prevW;
      const scaleY = viewportH / prevH;

      for (let i = 0; i < sparkles.length; i += 1) {
        sparkles[i].x *= scaleX;
        sparkles[i].y *= scaleY;
      }
      for (let i = 0; i < hearts.length; i += 1) {
        hearts[i].x *= scaleX;
        hearts[i].y *= scaleY;
      }
    }

    syncHeartOverlayPosition();
    syncSparkles();
    if (prefersReducedMotion) {
      renderFrame(0);
    }
  }

  /**
   * Corazón vectorial Bézier centrado en (0, 0) escalado por `size`.
   */
  function drawBezierHeart(context, size, tone, depthLayer, alpha) {
    context.save();
    context.globalAlpha = Math.max(0, Math.min(1, alpha));

    if (depthLayer === 0) {
      const haloRadius = size * 1.55;
      const halo = context.createRadialGradient(0, 0, size * 0.15, 0, 0, haloRadius);
      halo.addColorStop(0, tone.glow);
      halo.addColorStop(1, 'rgba(247, 198, 217, 0)');
      context.fillStyle = halo;
      context.beginPath();
      context.arc(0, 0, haloRadius, 0, Math.PI * 2);
      context.fill();
    }

    const s = size;
    context.translate(0, -s * 0.68);

    context.beginPath();
    context.moveTo(0, s * 0.36);
    context.bezierCurveTo(-s * 0.14, -s * 0.08, -s * 0.96, -s * 0.18, -s * 0.96, s * 0.34);
    context.bezierCurveTo(-s * 0.96, s * 0.86, -s * 0.32, s * 1.18, 0, s * 1.46);
    context.bezierCurveTo(s * 0.32, s * 1.18, s * 0.96, s * 0.86, s * 0.96, s * 0.34);
    context.bezierCurveTo(s * 0.96, -s * 0.18, s * 0.14, -s * 0.08, 0, s * 0.36);
    context.closePath();

    const grad = context.createLinearGradient(-s * 0.65, -s * 0.1, s * 0.65, s * 1.35);
    grad.addColorStop(0, '#FFFDFB');
    grad.addColorStop(0.26, tone.fill);
    grad.addColorStop(1, tone.fill);

    context.fillStyle = grad;
    context.fill();

    context.lineWidth = depthLayer === 2 ? 1.15 : 0.85;
    context.strokeStyle = tone.rim;
    context.stroke();

    if (depthLayer > 0 && s >= 8) {
      context.beginPath();
      context.ellipse(-s * 0.38, s * 0.32, s * 0.17, s * 0.09, -0.52, 0, Math.PI * 2);
      context.fillStyle = 'rgba(255, 255, 255, 0.42)';
      context.fill();
    }

    context.restore();
  }

  function traceGiantHeartPath(context, s) {
    context.beginPath();
    context.moveTo(0, s * 0.34);
    context.bezierCurveTo(-s * 0.16, -s * 0.12, -s * 1.02, -s * 0.20, -s * 1.02, s * 0.35);
    context.bezierCurveTo(-s * 1.02, s * 0.88, -s * 0.34, s * 1.24, 0, s * 1.54);
    context.bezierCurveTo(s * 0.34, s * 1.24, s * 1.02, s * 0.88, s * 1.02, s * 0.35);
    context.bezierCurveTo(s * 1.02, -s * 0.20, s * 0.16, -s * 0.12, 0, s * 0.34);
    context.closePath();
  }

  /**
   * Corazón rosa gigante escultural que nace de la semilla («De Abraham»).
   */
  function drawGiantHeroHeart(context, cx, cy, radius, scale, timeSec, opacity) {
    if (scale <= 0.01 || opacity <= 0.01) return;

    const pulse = prefersReducedMotion ? 1 : 1 + Math.sin(timeSec * 2.3) * 0.024;
    const s = radius * scale * pulse;

    context.save();
    context.translate(cx, cy);
    context.globalAlpha = clamp01(opacity);

    // Aura luminosa rosa pastel detrás del corazón gigante
    const aura = context.createRadialGradient(0, 0, s * 0.25, 0, 0, s * 1.85);
    aura.addColorStop(0, 'rgba(247, 198, 217, 0.56)');
    aura.addColorStop(0.52, 'rgba(242, 166, 194, 0.22)');
    aura.addColorStop(1, 'rgba(247, 198, 217, 0)');
    context.fillStyle = aura;
    context.beginPath();
    context.arc(0, 0, s * 1.85, 0, Math.PI * 2);
    context.fill();

    // Trazado Bézier del corazón gigante centrado visualmente
    context.save();
    context.translate(0, -s * 0.66);

    traceGiantHeartPath(context, s);

    // Sombra editorial suave
    context.shadowColor = 'rgba(226, 133, 168, 0.36)';
    context.shadowBlur = 32;
    context.shadowOffsetY = 14;

    const fillGrad = context.createLinearGradient(-s * 0.75, -s * 0.1, s * 0.8, s * 1.48);
    fillGrad.addColorStop(0, '#FFFDFB');
    fillGrad.addColorStop(0.24, '#F7C6D9');
    fillGrad.addColorStop(0.68, '#F2A6C2');
    fillGrad.addColorStop(1, '#E285A8');
    context.fillStyle = fillGrad;
    context.fill();

    context.shadowColor = 'transparent';
    context.lineWidth = 2.2;
    context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    context.stroke();

    // Filo interior perlado real (re-trazado a escala 0.92)
    context.save();
    context.translate(0, s * 0.055);
    traceGiantHeartPath(context, s * 0.92);
    context.lineWidth = 1;
    context.strokeStyle = 'rgba(255, 253, 251, 0.52)';
    context.stroke();
    context.restore();

    // Brillo especular delicado en lóbulo superior izquierdo
    context.beginPath();
    context.ellipse(-s * 0.44, s * 0.30, s * 0.20, s * 0.095, -0.52, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 255, 255, 0.46)';
    context.fill();

    context.restore();

    // Destellos diminutos orbitando suavemente alrededor del corazón gigante
    if (scale > 0.7) {
      const orbitAlpha = clamp01((scale - 0.7) / 0.3) * opacity;
      const starPositions = [
        { ang: -2.4, dist: 1.24, r: 4.2, sp: 1.8 },
        { ang: -0.6, dist: 1.28, r: 3.6, sp: 2.2 },
        { ang: 0.42, dist: 1.18, r: 3.2, sp: 1.5 },
        { ang: 2.55, dist: 1.22, r: 3.8, sp: 2.0 }
      ];
      for (let i = 0; i < starPositions.length; i += 1) {
        const st = starPositions[i];
        const tw = prefersReducedMotion ? 0.85 : 0.45 + 0.55 * Math.sin(timeSec * st.sp + i * 1.7);
        const sx = Math.cos(st.ang) * s * st.dist;
        const sy = Math.sin(st.ang) * s * st.dist;
        drawFourPointStar(context, sx, sy, st.r, '#FFFDFB', orbitAlpha * tw);
      }
    }

    context.restore();
  }

  function drawFourPointStar(context, x, y, r, color, alpha) {
    context.save();
    context.globalAlpha = clamp01(alpha);
    context.translate(x, y);
    context.fillStyle = color;
    const inner = r * 0.28;
    context.beginPath();
    context.moveTo(0, -r);
    context.quadraticCurveTo(inner, -inner, r, 0);
    context.quadraticCurveTo(inner, inner, 0, r);
    context.quadraticCurveTo(-inner, inner, -r, 0);
    context.quadraticCurveTo(-inner, -inner, 0, -r);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawFluffyCloud(context, x, y, scale, alpha) {
    if (alpha <= 0.01) return;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.globalAlpha = clamp01(alpha);

    // Sombra suave crema-rosa bajo la nube
    context.shadowColor = 'rgba(226, 133, 168, 0.2)';
    context.shadowBlur = 22;
    context.shadowOffsetY = 10;

    const grad = context.createLinearGradient(0, -34, 0, 24);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.72, '#FFFDFB');
    grad.addColorStop(1, '#F3E8DD');
    context.fillStyle = grad;

    context.beginPath();
    context.arc(-44, 6, 22, 0, Math.PI * 2);
    context.arc(-18, -8, 30, 0, Math.PI * 2);
    context.arc(18, -6, 27, 0, Math.PI * 2);
    context.arc(46, 7, 20, 0, Math.PI * 2);
    context.rect(-44, 6, 90, 20);
    context.fill();

    // Base plana mullida
    context.shadowColor = 'transparent';
    context.beginPath();
    context.ellipse(0, 17, 56, 12, 0, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }

  function drawLeaf(context, x, y, angle, length, progress) {
    if (progress <= 0.01) return;
    const L = length * easeOutCubic(progress);
    const W = L * 0.42;

    context.save();
    context.translate(x, y);
    context.rotate(angle);

    const grad = context.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, '#8BA984');
    grad.addColorStop(1, '#B7CEAF');

    context.fillStyle = grad;
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(L * 0.45, -W, L, 0);
    context.quadraticCurveTo(L * 0.45, W, 0, 0);
    context.closePath();
    context.fill();

    // Nervadura central fina
    context.strokeStyle = 'rgba(255, 253, 251, 0.55)';
    context.lineWidth = 0.85;
    context.beginPath();
    context.moveTo(L * 0.1, 0);
    context.lineTo(L * 0.82, 0);
    context.stroke();

    context.restore();
  }

  /**
   * Renderiza toda la historia animada:
   * 0.55s–1.40s: Línea horizontal fina en el centro
   * 1.25s–2.45s: La línea brota y se transforma en pasto suave + florecitas
   * 1.90s–6.30s: Nube perlada cruza el cielo
   * 3.20s–4.25s: Semilla cae de la nube al centro del pasto
   * 4.30s–5.45s: Tallo y hojitas brotan hacia arriba
   * 5.15s–6.65s: Corazón rosa gigante «De Abraham» florece y espera el toque
   */
  function updateAndDrawStory(dt, timeSec) {
    if (!story.active || !ctx) return;

    if (!prefersReducedMotion) {
      story.time += dt;
    }

    if (story.fadingOut) {
      story.fadeOut = Math.max(0, story.fadeOut - dt * 1.45);
      if (story.fadeOut <= 0) {
        story.active = false;
        return;
      }
    }

    const t = story.time;
    const m = getStoryMetrics();
    const alphaMult = story.fadeOut;

    ctx.save();
    ctx.globalAlpha = alphaMult;

    // --- 1. Línea horizontal inicial que da origen al pasto ---
    const lineProgress = easeInOutSine((t - 0.55) / 0.85);
    if (lineProgress > 0) {
      const halfSpan = m.meadowHalfW * lineProgress;

      // Sombra suave de tierra bajo el pasto
      const grassMaturity = clamp01((t - 1.35) / 0.9);
      if (grassMaturity > 0) {
        const groundGlow = ctx.createRadialGradient(
          m.cx,
          m.groundY + 4,
          10,
          m.cx,
          m.groundY + 4,
          m.meadowHalfW * 1.05
        );
        groundGlow.addColorStop(0, `rgba(155, 183, 147, ${0.24 * grassMaturity})`);
        groundGlow.addColorStop(0.65, `rgba(189, 210, 181, ${0.12 * grassMaturity})`);
        groundGlow.addColorStop(1, 'rgba(189, 210, 181, 0)');
        ctx.fillStyle = groundGlow;
        ctx.beginPath();
        ctx.ellipse(m.cx, m.groundY + 5, m.meadowHalfW * 1.04, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Línea editorial (se funde suavemente con la base del pasto)
      const lineGrad = ctx.createLinearGradient(m.cx - halfSpan, m.groundY, m.cx + halfSpan, m.groundY);
      lineGrad.addColorStop(0, 'rgba(155, 183, 147, 0)');
      lineGrad.addColorStop(0.14, 'rgba(138, 169, 130, 0.82)');
      lineGrad.addColorStop(0.5, 'rgba(127, 158, 119, 0.95)');
      lineGrad.addColorStop(0.86, 'rgba(138, 169, 130, 0.82)');
      lineGrad.addColorStop(1, 'rgba(155, 183, 147, 0)');

      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.cx - halfSpan, m.groundY);
      ctx.lineTo(m.cx + halfSpan, m.groundY);
      ctx.stroke();

      // Brillo sutil en las puntas mientras se dibuja la línea
      if (lineProgress > 0.04 && lineProgress < 0.98) {
        const tipAlpha = Math.sin(lineProgress * Math.PI) * 0.9;
        drawFourPointStar(ctx, m.cx - halfSpan, m.groundY, 4.2, '#FFFDFB', tipAlpha);
        drawFourPointStar(ctx, m.cx + halfSpan, m.groundY, 4.2, '#FFFDFB', tipAlpha);
      }
    }

    // --- 2. Transformación de la línea en pasto vivo y florecitas ---
    if (t > 1.2) {
      const impactRipple = t > 4.22 && t < 5.05 ? Math.sin(((t - 4.22) / 0.83) * Math.PI) : 0;

      for (let i = 0; i < story.grassBlades.length; i += 1) {
        const b = story.grassBlades[i];
        const grow = easeOutCubic((t - (1.25 + b.delay)) / 0.72);
        if (grow <= 0) continue;

        const baseX = m.cx + b.u * m.meadowHalfW;
        const breeze = prefersReducedMotion
          ? 0
          : Math.sin(timeSec * b.swaySpeed + b.swayPhase) * (3.2 * grow);
        const ripplePush = impactRipple * (b.u < 0 ? -1 : 1) * Math.max(0, 1 - Math.abs(b.u) * 2.8) * 10;

        const tipX = baseX + (b.lean + breeze + ripplePush) * grow;
        const tipY = m.groundY - b.height * grow;
        const ctrlX = baseX + (b.lean * 0.35 + breeze * 0.5) * grow;
        const ctrlY = m.groundY - b.height * 0.52 * grow;

        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX, m.groundY + 0.5);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.stroke();
      }

      // Florecitas diminutas rosa pastel y perla
      for (let i = 0; i < story.flowers.length; i += 1) {
        const fl = story.flowers[i];
        const fGrow = easeOutCubic((t - (1.45 + fl.delay)) / 0.65);
        if (fGrow <= 0) continue;

        const fx = m.cx + fl.u * m.meadowHalfW;
        const sway = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.6 + i) * 2.2;
        const topX = fx + (fl.lean + sway) * fGrow;
        const topY = m.groundY - fl.stemH * fGrow;

        ctx.strokeStyle = '#9BB793';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(fx, m.groundY);
        ctx.quadraticCurveTo(fx + fl.lean * 0.4, m.groundY - fl.stemH * 0.5 * fGrow, topX, topY);
        ctx.stroke();

        const bloom = easeOutBackSoft((fGrow - 0.5) / 0.5);
        if (bloom > 0) {
          ctx.fillStyle = fl.color;
          ctx.beginPath();
          ctx.arc(topX, topY, fl.size * bloom, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#E285A8';
          ctx.beginPath();
          ctx.arc(topX, topY, fl.size * 0.34 * bloom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // --- 3. Nube perlada que cruza el cielo (pasa exactamente por el centro en t = 3.22s) ---
    if (t >= 1.85 && t <= 6.8) {
      const startX = -110;
      const endX = viewportW + 140;
      const cloudSpeed = (m.cx - startX) / (3.22 - 1.85);
      const cloudX = prefersReducedMotion
        ? m.cx + Math.min(viewportW * 0.24, 150)
        : startX + (t - 1.85) * cloudSpeed;
      const cloudBob = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.5) * 4;
      const cloudAlpha =
        prefersReducedMotion
          ? 0.82
          : clamp01((t - 1.85) / 0.45) * clamp01((endX - cloudX) / 140);
      const cloudScale = viewportW < 640 ? 0.84 : 1.04;

      if (cloudX < endX + 40) {
        drawFluffyCloud(ctx, cloudX, m.cloudY + cloudBob, cloudScale, cloudAlpha * 0.95);
      }
    }

    // --- 4. Semilla luminosa que cae de la nube al centro del pasto ---
    const seedStart = 3.22;
    const seedEnd = 4.25;
    if (!prefersReducedMotion && t >= seedStart && t <= seedEnd) {
      const p = clamp01((t - seedStart) / (seedEnd - seedStart));
      // Caída acelerada suave con leve balanceo romántico
      const fallEase = p * p * (2.2 - 1.2 * p);
      const seedStartY = m.cloudY + 18;
      const seedX = m.cx + Math.sin(p * Math.PI * 2.2) * (1 - p) * 14;
      const seedY = seedStartY + (m.groundY - 4 - seedStartY) * fallEase;

      // Estela diminuta de brillo detrás de la semilla
      story.seedTrail.push({ x: seedX, y: seedY, alpha: 0.72, r: rand(1.4, 2.6) });
      if (story.seedTrail.length > 18) {
        story.seedTrail.shift();
      }

      for (let i = 0; i < story.seedTrail.length; i += 1) {
        const pt = story.seedTrail[i];
        pt.alpha *= 0.9;
        ctx.save();
        ctx.globalAlpha = pt.alpha * alphaMult;
        ctx.fillStyle = '#F7C6D9';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dibujo de la semilla en forma de gota perlada-rosa
      ctx.save();
      ctx.translate(seedX, seedY);
      ctx.rotate(Math.cos(p * Math.PI * 2.2) * 0.16);

      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
      glow.addColorStop(0, 'rgba(247, 198, 217, 0.75)');
      glow.addColorStop(1, 'rgba(247, 198, 217, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(5.5, -2, 5.5, 5.5, 0, 7.5);
      ctx.bezierCurveTo(-5.5, 5.5, -5.5, -2, 0, -8);
      ctx.closePath();

      const seedGrad = ctx.createLinearGradient(0, -8, 0, 8);
      seedGrad.addColorStop(0, '#FFFDFB');
      seedGrad.addColorStop(0.55, '#F2A6C2');
      seedGrad.addColorStop(1, '#E285A8');
      ctx.fillStyle = seedGrad;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      ctx.restore();
    }

    // Pequeño destello mágico al tocar el pasto
    if (!story.seedBurstDone && t >= seedEnd) {
      story.seedBurstDone = true;
      if (!prefersReducedMotion) {
        ripples.push({
          x: m.cx,
          y: m.groundY,
          radius: 4,
          maxRadius: 56,
          alpha: 0.48,
          age: 0,
          duration: 0.65,
          color: 'rgba(242, 166, 194, 0.85)'
        });
        spawnHeartBurst(m.cx, m.groundY - 4, {
          count: 7,
          speedMin: 45,
          speedMax: 115,
          sizeMin: 4.5,
          sizeMax: 8.5,
          palette: HEART_PALETTE,
          withRipple: false,
          upwardBias: -75
        });
      }
    }

    // --- 5. Tallo botánico y hojitas que nacen desde la semilla ---
    const stemStart = 4.35;
    const stemProgress = easeOutCubic((t - stemStart) / 1.15);
    if (stemProgress > 0) {
      const stemTopY = m.heartCenterY + m.heartRadius * 0.42;
      const totalH = Math.max(40, m.groundY - stemTopY);
      const currentH = totalH * stemProgress;
      const currentTopY = m.groundY - currentH;

      // Curva S elegante (evaluada exactamente para anclar las hojas al tallo)
      const sway = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.45) * 2.5;
      const p0x = m.cx;
      const p0y = m.groundY + 1;
      const cp1x = m.cx - 10 * stemProgress;
      const cp1y = m.groundY - currentH * 0.35;
      const cp2x = m.cx + 10 * stemProgress + sway;
      const cp2y = m.groundY - currentH * 0.72;
      const p3x = m.cx + sway * 0.4;
      const p3y = currentTopY;

      const evalCubic = (u, a, b, c, d) => {
        const inv = 1 - u;
        return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
      };

      const stemGrad = ctx.createLinearGradient(m.cx, m.groundY, m.cx, currentTopY);
      stemGrad.addColorStop(0, '#7E9C77');
      stemGrad.addColorStop(0.6, '#9AB692');
      stemGrad.addColorStop(1, '#B3C9AC');

      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p3x, p3y);
      ctx.stroke();

      // Dos hojitas tiernas ancladas exactamente sobre la curva del tallo
      const leftLeafP = clamp01((stemProgress - 0.36) / 0.42);
      const rightLeafP = clamp01((stemProgress - 0.55) / 0.4);
      const leafLen = viewportW < 640 ? 22 : 28;

      if (leftLeafP > 0) {
        const uLeft = clamp01(0.36 / stemProgress);
        drawLeaf(
          ctx,
          evalCubic(uLeft, p0x, cp1x, cp2x, p3x),
          evalCubic(uLeft, p0y, cp1y, cp2y, p3y),
          -2.55,
          leafLen,
          leftLeafP
        );
      }
      if (rightLeafP > 0) {
        const uRight = clamp01(0.56 / stemProgress);
        drawLeaf(
          ctx,
          evalCubic(uRight, p0x, cp1x, cp2x, p3x),
          evalCubic(uRight, p0y, cp1y, cp2y, p3y),
          -0.58,
          leafLen * 0.94,
          rightLeafP
        );
      }
    }

    // --- 6. Corazón rosa gigante que florece directamente desde la punta del tallo ---
    const heartStart = 5.18;
    const heartProgress = clamp01((t - heartStart) / 1.38);
    if (heartProgress > 0) {
      const heartScale = easeOutBackSoft(heartProgress);
      const heartY = m.heartCenterY + (1 - easeOutCubic(heartProgress)) * (m.heartRadius * 0.42);
      drawGiantHeroHeart(ctx, m.cx, heartY, m.heartRadius, heartScale, timeSec, alphaMult);
    }

    // Activar el botón interactivo «De Abraham» en cuanto florece el corazón
    if (!story.heartReadyTriggered && t >= 6.32) {
      story.heartReadyTriggered = true;
      activateGiantHeartButton();
    }

    ctx.restore();
  }

  /* ========================================================================
     Partículas de corazones flotantes y ráfagas
     ======================================================================== */

  function pushHeart(heart) {
    const cap = getMaxHearts();
    if (hearts.length >= cap) {
      let evictIndex = 0;
      let highestProgress = -1;
      for (let i = 0; i < hearts.length; i += 1) {
        const progress = hearts[i].age / hearts[i].life;
        if (progress > highestProgress) {
          highestProgress = progress;
          evictIndex = i;
        }
      }
      hearts.splice(evictIndex, 1);
    }
    hearts.push(heart);
  }

  function spawnAmbientHeart(startAnywhere) {
    const depthLayer = Math.random() < 0.34 ? 0 : Math.random() < 0.76 ? 1 : 2;
    const sizeRange =
      depthLayer === 0 ? [6, 10.5] : depthLayer === 1 ? [10, 16] : [15, 22];

    const size = rand(sizeRange[0], sizeRange[1]);
    const maxAlpha =
      depthLayer === 0 ? rand(0.28, 0.48) : depthLayer === 1 ? rand(0.56, 0.8) : rand(0.76, 0.94);

    pushHeart({
      kind: 'ambient',
      x: rand(viewportW * 0.04, viewportW * 0.96),
      y: startAnywhere ? rand(viewportH * 0.12, viewportH * 0.92) : viewportH + size * 2.2,
      vx: rand(-10, 10),
      vy:
        depthLayer === 0
          ? rand(-24, -40)
          : depthLayer === 1
            ? rand(-36, -58)
            : rand(-48, -74),
      drag: 1,
      gravity: 0,
      size,
      scale: startAnywhere ? 1 : 0.65,
      targetScale: 1,
      rotation: rand(-0.35, 0.35),
      rotSpeed: rand(-0.45, 0.45),
      swayAmp: rand(12, 34),
      swayFreq: rand(0.75, 1.55),
      phase: rand(0, Math.PI * 2),
      age: 0,
      life: rand(10, 16),
      maxAlpha,
      depthLayer,
      tone: pick(HEART_PALETTE)
    });
  }

  function spawnHeartBurst(x, y, options) {
    const {
      count = 12,
      speedMin = 90,
      speedMax = 280,
      sizeMin = 7.5,
      sizeMax = 18.5,
      palette = HEART_PALETTE,
      withRipple = true,
      upwardBias = -70
    } = options || {};

    if (withRipple && !prefersReducedMotion) {
      ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: count > 20 ? 175 : 68,
        alpha: count > 20 ? 0.54 : 0.38,
        age: 0,
        duration: count > 20 ? 0.9 : 0.58,
        color: palette === SURPRISE_PALETTE ? 'rgba(245, 228, 206, 0.9)' : 'rgba(242, 166, 194, 0.85)'
      });
    }

    const effectiveCount = prefersReducedMotion ? Math.min(count, 8) : count;

    for (let i = 0; i < effectiveCount; i += 1) {
      const spreadAngle = (Math.PI * 2 * i) / effectiveCount + rand(-0.28, 0.28);
      const speed = prefersReducedMotion ? rand(18, 42) : rand(speedMin, speedMax);
      const depthLayer = Math.random() < 0.28 ? 0 : Math.random() < 0.72 ? 1 : 2;
      const size = rand(sizeMin, sizeMax) * (depthLayer === 0 ? 0.76 : depthLayer === 2 ? 1.12 : 1);

      pushHeart({
        kind: 'burst',
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed + (prefersReducedMotion ? -12 : upwardBias),
        drag: 0.955,
        gravity: prefersReducedMotion ? -6 : -28,
        size,
        scale: prefersReducedMotion ? 0.92 : 0.25,
        targetScale: 1,
        rotation: rand(-0.55, 0.55),
        rotSpeed: rand(-1.3, 1.3),
        swayAmp: rand(8, 24),
        swayFreq: rand(1.1, 2.2),
        phase: rand(0, Math.PI * 2),
        age: 0,
        life: prefersReducedMotion ? rand(3.2, 4.8) : rand(3.4, 6.2),
        maxAlpha: depthLayer === 0 ? rand(0.38, 0.58) : rand(0.72, 0.96),
        depthLayer,
        tone: pick(palette)
      });
    }
  }

  function drawSparkle(context, sp, timeSec) {
    const twinkle = prefersReducedMotion
      ? 0.85
      : 0.55 + 0.45 * Math.sin(timeSec * sp.twinkleSpeed + sp.phase);
    const alpha = sp.baseAlpha * twinkle;

    if (sp.isStar) {
      drawFourPointStar(context, sp.x, sp.y, sp.radius, sp.color, alpha);
    } else {
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = sp.color;
      context.beginPath();
      context.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function updateAndDraw(dt, timeSec) {
    if (!ctx) return;
    ctx.clearRect(0, 0, viewportW, viewportH);

    // 1. Micro-partículas brillantes de fondo
    for (let i = 0; i < sparkles.length; i += 1) {
      const sp = sparkles[i];
      if (!prefersReducedMotion) {
        sp.y += sp.vy * dt;
        sp.x += (sp.vx + Math.sin(timeSec * 0.7 + sp.phase) * 6) * dt;

        if (sp.y < -12) {
          sp.y = viewportH + rand(6, 28);
          sp.x = rand(0, viewportW);
        }
        if (sp.x < -12) sp.x = viewportW + 10;
        if (sp.x > viewportW + 12) sp.x = -10;
      }
      drawSparkle(ctx, sp, timeSec);
    }

    // 2. Historia animada (pasto, nube, semilla, tallo y corazón gigante)
    updateAndDrawStory(dt, timeSec);

    // 3. Ondas perladas expansivas
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.age += dt;
      const progress = rp.age / rp.duration;
      if (progress >= 1) {
        ripples.splice(i, 1);
        continue;
      }
      const eased = 1 - Math.pow(1 - progress, 3);
      const radius = rp.radius + (rp.maxRadius - rp.radius) * eased;
      const alpha = rp.alpha * (1 - progress);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Lluvia continua y serena de corazones tras abrir el corazón gigante
    if (phase === 'letter' && !prefersReducedMotion) {
      ambientHeartTimer += dt;
      const spawnInterval = viewportW < 640 ? 0.44 : 0.34;
      if (ambientHeartTimer >= spawnInterval) {
        ambientHeartTimer = 0;
        spawnAmbientHeart(false);
      }
    }

    // 5. Física y renderizado de corazones Bézier (ordenados por profundidad)
    for (let layer = 0; layer <= 2; layer += 1) {
      for (let i = hearts.length - 1; i >= 0; i -= 1) {
        const h = hearts[i];
        if (h.depthLayer !== layer) continue;

        if (!prefersReducedMotion) {
          h.age += dt;
          if (h.kind === 'burst') {
            const damping = Math.pow(h.drag, dt * 60);
            h.vx *= damping;
            h.vy = h.vy * damping + h.gravity * dt;
            h.x += (h.vx + Math.sin(h.age * h.swayFreq + h.phase) * h.swayAmp) * dt;
            h.y += h.vy * dt;
          } else {
            h.x += (h.vx + Math.sin(h.age * h.swayFreq + h.phase) * h.swayAmp) * dt;
            h.y += h.vy * dt;
          }

          h.scale += (h.targetScale - h.scale) * Math.min(1, dt * 6.5);
          h.rotation += h.rotSpeed * dt;
        } else if (h.kind === 'burst') {
          h.age += dt;
          h.y += h.vy * dt * 0.25;
          h.x += h.vx * dt * 0.2;
        }

        const fadeIn = Math.min(1, h.age / 0.35);
        const fadeOutStart = h.life * 0.68;
        const fadeOut =
          h.age > fadeOutStart
            ? Math.max(0, 1 - (h.age - fadeOutStart) / (h.life - fadeOutStart))
            : 1;

        const isOffTop = h.y < -h.size * 3.5;
        const isExpired = h.age >= h.life || isOffTop;

        if (isExpired && (!prefersReducedMotion || h.kind === 'burst')) {
          hearts.splice(i, 1);
          continue;
        }

        const alpha = h.maxAlpha * (prefersReducedMotion && h.kind === 'ambient' ? 1 : fadeIn * fadeOut);
        const swayTilt = Math.sin(h.age * h.swayFreq + h.phase) * 0.14;

        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rotation + swayTilt);
        ctx.scale(h.scale, h.scale);
        drawBezierHeart(ctx, h.size, h.tone, h.depthLayer, alpha);
        ctx.restore();
      }
    }
  }

  function renderFrame(dt) {
    updateAndDraw(dt, performance.now() * 0.001);
  }

  function hasActiveCanvasMotion() {
    return (
      hearts.some((h) => h.kind === 'burst') ||
      ripples.length > 0 ||
      (story.active && story.fadingOut)
    );
  }

  function animationLoop(timestamp) {
    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }
    const dt = Math.min((timestamp - lastFrameTime) * 0.001, 0.05);
    lastFrameTime = timestamp;

    updateAndDraw(dt, timestamp * 0.001);

    if (prefersReducedMotion && !hasActiveCanvasMotion()) {
      rafId = null;
      return;
    }

    rafId = window.requestAnimationFrame(animationLoop);
  }

  function ensureLoopRunning() {
    if (rafId === null && document.visibilityState !== 'hidden') {
      lastFrameTime = 0;
      rafId = window.requestAnimationFrame(animationLoop);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* ========================================================================
     Transiciones de Fases:
     Fase 1 (Intro) -> Fase 2 (Historia + Corazón Gigante) -> Fase 3 (Carta) -> Fase 4 (Sorpresa)
     ======================================================================== */

  function startStorySequence() {
    if (phase !== 'intro') return;
    phase = 'story';
    revealBtn.blur();
    revealBtn.disabled = true;

    // 1. Música romántica continua desde el primer gesto
    startRomanticMusic();
    revealAudioControls();

    // 2. Desaparece todo poco a poco
    introScreen.classList.add('is-leaving');
    introScreen.setAttribute('aria-hidden', 'true');

    const hideIntroDelay = prefersReducedMotion ? 360 : 900;
    window.setTimeout(() => {
      introScreen.hidden = true;
    }, hideIntroDelay);

    // 3. Inicia la escena del pasto, nube, semilla y corazón gigante
    buildMeadowGeometry();
    syncHeartOverlayPosition();
    story.active = true;
    story.fadingOut = false;
    story.fadeOut = 1;
    story.seedBurstDone = false;
    story.heartReadyTriggered = false;

    // Respaldo seguro si Canvas 2D no estuviera disponible o con movimiento reducido
    if (!ctx || prefersReducedMotion) {
      story.time = 6.7;
      story.seedBurstDone = true;
      story.heartReadyTriggered = true;
      if (ctx) renderFrame(0);
      window.setTimeout(activateGiantHeartButton, 350);
    } else {
      story.time = 0;
      ensureLoopRunning();
    }
  }

  function activateGiantHeartButton() {
    if (phase !== 'story') return;
    phase = 'heartReady';

    syncHeartOverlayPosition();
    heartStage.hidden = false;
    heartStage.setAttribute('aria-hidden', 'false');
    giantHeartBtn.disabled = false;

    void heartStage.offsetWidth;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        heartStage.classList.add('is-ready');
        giantHeartBtn.focus({ preventScroll: true });
      });
    });
  }

  function openGiantHeartToLetter() {
    if (phase !== 'heartReady') return;
    phase = 'letter';
    giantHeartBtn.blur();
    giantHeartBtn.disabled = true;

    const m = getStoryMetrics();

    // 1. Sonido cristalino de apertura + explosión de corazones desde el corazón gigante
    playHeartOpenChime();

    const burstCount = viewportW < 640 ? 46 : 62;
    spawnHeartBurst(m.cx, m.heartCenterY, {
      count: burstCount,
      speedMin: 115,
      speedMax: viewportW < 640 ? 330 : 420,
      sizeMin: 8,
      sizeMax: 21,
      palette: HEART_PALETTE,
      withRipple: true,
      upwardBias: -100
    });

    const initialAmbient = prefersReducedMotion ? 12 : 14;
    for (let i = 0; i < initialAmbient; i += 1) {
      spawnAmbientHeart(true);
    }

    // 2. Desvanece el corazón gigante y el pasto
    heartStage.classList.remove('is-ready');
    heartStage.classList.add('is-opening');
    heartStage.setAttribute('aria-hidden', 'true');
    story.fadingOut = true;
    ensureLoopRunning();

    window.setTimeout(() => {
      heartStage.hidden = true;
    }, 450);

    // 3. Aparece la carta editorial de cumpleaños con fade-up escalonado
    const letterDelay = prefersReducedMotion ? 180 : 380;
    window.setTimeout(() => {
      revealScreen.hidden = false;
      revealScreen.setAttribute('aria-hidden', 'false');

      void revealScreen.offsetWidth;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          revealScreen.classList.add('is-visible');
          if (birthdayHeading) {
            birthdayHeading.focus({ preventScroll: true });
          }
        });
      });
    }, letterDelay);
  }

  /* ========================================================================
     Fase 4: Despliegue de la Sorpresa Final («A Cari, y por último…»)
     ======================================================================== */

  function setBackgroundInert(inert) {
    if (mainStage) {
      mainStage.inert = inert;
      if (inert) {
        mainStage.setAttribute('aria-hidden', 'true');
      } else {
        mainStage.removeAttribute('aria-hidden');
      }
    }
    if (audioControls && !audioControls.hidden) {
      audioControls.inert = inert;
      audioControls.setAttribute('aria-hidden', inert ? 'true' : 'false');
    }
  }

  function getModalFocusables() {
    if (!surpriseModal) return [];
    return Array.from(
      surpriseModal.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden);
  }

  function openSurpriseModal() {
    if (!surpriseModal || isSurpriseOpen) return;
    isSurpriseOpen = true;

    if (surpriseCloseTimer !== null) {
      window.clearTimeout(surpriseCloseTimer);
      surpriseCloseTimer = null;
    }

    if (surpriseBtn) {
      const rect = surpriseBtn.getBoundingClientRect();
      spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
        count: viewportW < 640 ? 22 : 30,
        speedMin: 95,
        speedMax: 280,
        sizeMin: 7.5,
        sizeMax: 18,
        palette: SURPRISE_PALETTE,
        withRipple: true,
        upwardBias: -95
      });
      ensureLoopRunning();
    }

    playNutcrackerChime();

    document.body.classList.add('modal-open');
    setBackgroundInert(true);
    surpriseModal.hidden = false;
    surpriseModal.setAttribute('aria-hidden', 'false');

    if (surpriseSheetWrap) {
      surpriseSheetWrap.scrollTop = 0;
    }

    void surpriseModal.offsetWidth;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!isSurpriseOpen) return;
        surpriseModal.classList.add('is-open');
        if (surpriseTitle) {
          surpriseTitle.focus({ preventScroll: true });
        }
      });
    });
  }

  function closeSurpriseModal() {
    if (!surpriseModal || !isSurpriseOpen) return;
    isSurpriseOpen = false;

    // Restaura accesibilidad del fondo y mueve el foco ANTES de poner aria-hidden al modal
    setBackgroundInert(false);
    if (surpriseBtn) {
      surpriseBtn.focus({ preventScroll: true });
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    surpriseModal.classList.remove('is-open');
    surpriseModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (surpriseCloseTimer !== null) {
      window.clearTimeout(surpriseCloseTimer);
    }

    const closeDelay = prefersReducedMotion ? 380 : 560;
    surpriseCloseTimer = window.setTimeout(() => {
      surpriseCloseTimer = null;
      if (!isSurpriseOpen) {
        surpriseModal.hidden = true;
      }
    }, closeDelay);
  }

  /* ========================================================================
     Interactividad al tocar la pantalla tras revelar la carta
     ======================================================================== */

  function isInteractiveTarget(target) {
    const el = target instanceof Element ? target : target && target.parentElement;
    return Boolean(el && el.closest('button, .surprise-sheet'));
  }

  function spawnTapBurstAt(clientX, clientY) {
    spawnHeartBurst(clientX, clientY, {
      count: viewportW < 640 ? 9 : 13,
      speedMin: 70,
      speedMax: 195,
      sizeMin: 6.5,
      sizeMax: 15,
      palette: HEART_PALETTE,
      withRipple: true,
      upwardBias: -68
    });
    ensureLoopRunning();
  }

  function handleScreenPointerDown(event) {
    if (phase !== 'letter' || isSurpriseOpen) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;

    spawnTapBurstAt(event.clientX, event.clientY);
  }

  let lastTouchTimestamp = 0;
  function handleScreenTouchStart(event) {
    if (phase !== 'letter' || isSurpriseOpen || !event.touches || event.touches.length === 0) return;
    if (isInteractiveTarget(event.target)) return;

    lastTouchTimestamp = performance.now();
    const touch = event.touches[0];
    spawnTapBurstAt(touch.clientX, touch.clientY);
  }

  function handleScreenMouseDown(event) {
    if (phase !== 'letter' || isSurpriseOpen || event.button !== 0) return;
    if (performance.now() - lastTouchTimestamp < 600) return;
    if (isInteractiveTarget(event.target)) return;

    spawnTapBurstAt(event.clientX, event.clientY);
  }

  /* ========================================================================
     Eventos y ciclo de vida
     ======================================================================== */

  revealBtn.addEventListener('click', startStorySequence);
  giantHeartBtn.addEventListener('click', openGiantHeartToLetter);

  if (surpriseBtn) {
    surpriseBtn.addEventListener('click', openSurpriseModal);
  }
  if (closeSurpriseX) {
    closeSurpriseX.addEventListener('click', closeSurpriseModal);
  }
  if (closeSurpriseBtn) {
    closeSurpriseBtn.addEventListener('click', closeSurpriseModal);
  }
  if (surpriseBackdrop) {
    surpriseBackdrop.addEventListener('click', closeSurpriseModal);
  }

  window.addEventListener('keydown', (event) => {
    if (!isSurpriseOpen) return;

    if (event.key === 'Escape') {
      closeSurpriseModal();
      return;
    }

    if (event.key === 'Tab') {
      const focusables = getModalFocusables();
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;

      if (event.shiftKey) {
        if (current === first || !surpriseModal.contains(current) || current === surpriseTitle) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !surpriseModal.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  if (muteAudioBtn) {
    muteAudioBtn.addEventListener('click', () => {
      setMuted(!isMuted, true);
    });
  }

  if (replayAudioBtn) {
    replayAudioBtn.addEventListener('click', () => {
      const nowMs = performance.now();
      if (nowMs - lastReplayAt < 500) return;
      lastReplayAt = nowMs;

      if (isMuted) {
        setMuted(false, false);
      }
      startRomanticMusic();
      replayAudioBtn.classList.remove('is-pulsing');
      void replayAudioBtn.offsetWidth;
      replayAudioBtn.classList.add('is-pulsing');
    });
  }

  if ('PointerEvent' in window) {
    window.addEventListener('pointerdown', handleScreenPointerDown, { passive: true });
  } else {
    window.addEventListener('touchstart', handleScreenTouchStart, { passive: true });
    window.addEventListener('mousedown', handleScreenMouseDown, { passive: true });
  }

  let resizeRaf = null;
  function scheduleResize() {
    if (resizeRaf !== null) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = null;
      resizeCanvas();
    });
  }

  window.addEventListener('resize', scheduleResize, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleResize, { passive: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopLoop();
      stopWaltzPlayback();
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    } else {
      if (!prefersReducedMotion || hasActiveCanvasMotion()) {
        ensureLoopRunning();
      }
      if (musicPlaying && !isMuted) {
        scheduleWaltzBar();
      }
    }
  });

  function handleReducedMotionChange(event) {
    prefersReducedMotion = event.matches;
    syncSparkles();
    if (prefersReducedMotion) {
      ripples.length = 0;
      if (story.fadingOut) {
        story.active = false;
        story.fadingOut = false;
        story.fadeOut = 0;
      } else if (phase === 'story' && story.active) {
        story.time = 6.7;
        story.seedBurstDone = true;
        if (!story.heartReadyTriggered) {
          story.heartReadyTriggered = true;
          activateGiantHeartButton();
        }
      }
      stopLoop();
      renderFrame(0);
    } else {
      ensureLoopRunning();
    }
  }

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(handleReducedMotionChange);
  }

  // Inicialización
  resizeCanvas();
  if (!prefersReducedMotion) {
    ensureLoopRunning();
  }
})();
