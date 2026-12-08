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

  const openPdfTrigger = document.getElementById('open-pdf-trigger');
  const pdfGate = document.getElementById('pdf-gate');
  const pdfUnlockForm = document.getElementById('pdf-unlock-form');
  const pdfPasswordInput = document.getElementById('pdf-password-input');
  const pdfUnlockSubmit = document.getElementById('pdf-unlock-submit');
  const pdfGateError = document.getElementById('pdf-gate-error');
  const pdfDirectLink = document.getElementById('pdf-direct-link');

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
     Motor Musical Web Audio API — Balada Romántica Cinematográfica
     Piano de fieltro cálido + cuerdas suaves envolventes + reverb de sala
     ======================================================================== */

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext || null;
  const hasWebAudio = typeof AudioContextCtor === 'function';

  let audioCtx = null;
  let masterGain = null;
  let musicBus = null;
  let reverbSend = null;
  let activeMusicOscs = [];
  let musicLoopTimer = null;
  let musicPlaying = false;
  let musicGen = 0;
  let lastReplayAt = 0;
  let lastChimeAt = 0;

  // Balada lenta y profunda en La bemol mayor (Abmaj9 -> Eb/G -> Fm9 -> Dbmaj9 -> Bbm9 -> Eb13sus4 -> Abmaj9)
  // Duración por ciclo completo: 25.0s (~66 BPM con respiro natural al resolver)
  const ROMANTIC_STRINGS = [
    { t: 0.0, d: 3.4, freqs: [207.65, 311.13, 392.00], v: 0.042 }, // Abmaj7 pad
    { t: 3.2, d: 3.4, freqs: [196.00, 311.13, 392.00], v: 0.040 }, // Eb/G pad
    { t: 6.4, d: 3.5, freqs: [174.61, 261.63, 349.23], v: 0.044 }, // Fm9 pad
    { t: 9.6, d: 3.6, freqs: [138.59, 277.18, 349.23], v: 0.044 }, // Dbmaj7 pad
    { t: 12.8, d: 3.4, freqs: [233.08, 277.18, 349.23], v: 0.040 }, // Bbm7 pad
    { t: 16.0, d: 3.4, freqs: [155.56, 277.18, 392.00], v: 0.042 }, // Eb9sus4 pad
    { t: 19.2, d: 4.4, freqs: [207.65, 311.13, 415.30], v: 0.045 }  // Abmaj9 resolución
  ];

  const ROMANTIC_PIANO = [
    // Frase 1 — Abmaj9 (ternura inicial mientras nace la línea y el pasto)
    { t: 0.00, f: 103.83, d: 3.4, v: 0.20 }, // Ab2
    { t: 0.36, f: 155.56, d: 2.8, v: 0.13 }, // Eb3
    { t: 0.72, f: 207.65, d: 2.6, v: 0.14 }, // Ab3
    { t: 1.08, f: 233.08, d: 2.4, v: 0.13 }, // Bb3
    { t: 1.44, f: 261.63, d: 2.5, v: 0.14 }, // C4
    { t: 0.80, f: 523.25, d: 2.3, v: 0.20 }, // C5 (melodía)
    { t: 1.86, f: 622.25, d: 1.7, v: 0.21 }, // Eb5
    { t: 2.58, f: 523.25, d: 1.9, v: 0.18 }, // C5

    // Frase 2 — Eb/G (llega la nube por el cielo)
    { t: 3.20, f: 98.00,  d: 3.4, v: 0.19 }, // G2
    { t: 3.56, f: 155.56, d: 2.8, v: 0.13 }, // Eb3
    { t: 3.92, f: 196.00, d: 2.6, v: 0.13 }, // G3
    { t: 4.28, f: 233.08, d: 2.4, v: 0.13 }, // Bb3
    { t: 4.64, f: 311.13, d: 2.4, v: 0.13 }, // Eb4
    { t: 3.60, f: 466.16, d: 2.2, v: 0.19 }, // Bb4 (melodía)
    { t: 4.72, f: 523.25, d: 1.6, v: 0.20 }, // C5
    { t: 5.50, f: 466.16, d: 1.9, v: 0.18 }, // Bb4

    // Frase 3 — Fm9 (la semilla cae suavemente al pasto)
    { t: 6.40, f: 87.31,  d: 3.5, v: 0.20 }, // F2
    { t: 6.76, f: 130.81, d: 2.9, v: 0.13 }, // C3
    { t: 7.12, f: 174.61, d: 2.6, v: 0.14 }, // F3
    { t: 7.48, f: 207.65, d: 2.5, v: 0.13 }, // Ab3
    { t: 7.84, f: 261.63, d: 2.4, v: 0.13 }, // C4
    { t: 6.65, f: 415.30, d: 2.0, v: 0.19 }, // Ab4 (melodía)
    { t: 7.60, f: 523.25, d: 1.8, v: 0.21 }, // C5
    { t: 8.38, f: 622.25, d: 1.7, v: 0.22 }, // Eb5
    { t: 9.02, f: 698.46, d: 2.1, v: 0.22 }, // F5 (vuelo emotivo al florecer el corazón)

    // Frase 4 — Dbmaj9 (florece el corazón gigante «De Abraham»)
    { t: 9.60, f: 138.59, d: 3.6, v: 0.19 }, // Db3
    { t: 9.96, f: 207.65, d: 2.9, v: 0.13 }, // Ab3
    { t: 10.32, f: 261.63, d: 2.7, v: 0.14 }, // C4
    { t: 10.68, f: 311.13, d: 2.5, v: 0.13 }, // Eb4
    { t: 11.04, f: 349.23, d: 2.5, v: 0.13 }, // F4
    { t: 9.92, f: 830.61, d: 2.4, v: 0.20 }, // Ab5 (clímax dulce)
    { t: 10.96, f: 698.46, d: 1.8, v: 0.19 }, // F5
    { t: 11.78, f: 622.25, d: 2.0, v: 0.19 }, // Eb5

    // Frase 5 — Bbm9 (intimidad y calidez)
    { t: 12.80, f: 116.54, d: 3.4, v: 0.19 }, // Bb2
    { t: 13.16, f: 174.61, d: 2.8, v: 0.13 }, // F3
    { t: 13.52, f: 207.65, d: 2.6, v: 0.13 }, // Ab3
    { t: 13.88, f: 261.63, d: 2.5, v: 0.13 }, // C4
    { t: 14.24, f: 277.18, d: 2.4, v: 0.13 }, // Db4
    { t: 13.12, f: 554.37, d: 2.1, v: 0.19 }, // Db5 (melodía)
    { t: 14.20, f: 523.25, d: 1.8, v: 0.19 }, // C5
    { t: 15.05, f: 466.16, d: 1.9, v: 0.18 }, // Bb4

    // Frase 6 — Eb13sus4 -> Eb7 (suspiro antes de resolver)
    { t: 16.00, f: 155.56, d: 3.4, v: 0.18 }, // Eb3
    { t: 16.36, f: 207.65, d: 2.8, v: 0.13 }, // Ab3
    { t: 16.72, f: 233.08, d: 2.6, v: 0.13 }, // Bb3
    { t: 17.08, f: 261.63, d: 2.5, v: 0.13 }, // C4
    { t: 17.44, f: 311.13, d: 2.5, v: 0.13 }, // Eb4
    { t: 16.30, f: 523.25, d: 1.9, v: 0.19 }, // C5
    { t: 17.30, f: 466.16, d: 1.9, v: 0.19 }, // Bb4
    { t: 18.22, f: 392.00, d: 2.0, v: 0.17 }, // G4

    // Frase 7 — Abmaj9 (abrazo final largo y cálido)
    { t: 19.20, f: 103.83, d: 4.4, v: 0.20 }, // Ab2
    { t: 19.56, f: 155.56, d: 3.8, v: 0.13 }, // Eb3
    { t: 19.92, f: 207.65, d: 3.6, v: 0.14 }, // Ab3
    { t: 20.28, f: 233.08, d: 3.4, v: 0.13 }, // Bb3
    { t: 20.64, f: 261.63, d: 3.4, v: 0.14 }, // C4
    { t: 19.50, f: 415.30, d: 3.8, v: 0.21 }, // Ab4 (resolución)
    { t: 20.90, f: 523.25, d: 3.2, v: 0.17 }, // C5
    { t: 21.75, f: 622.25, d: 3.0, v: 0.15 }  // Eb5
  ];

  const BALLAD_CYCLE_MS = 25000;

  function createWarmHallImpulse(context) {
    const duration = 2.6;
    const rate = context.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = context.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const decay = Math.pow(1 - i / length, 2.75);
        const white = Math.random() * 2 - 1;
        // Suavizado paso-bajo para que la cola sea aterciopelada, nunca metálica
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay;
      }
    }
    return impulse;
  }

  function ensureAudioGraph() {
    if (!hasWebAudio) return false;

    try {
      // Permite reproducir audio en iOS 17+ incluso con el interruptor físico en silencio
      if ('audioSession' in navigator && navigator.audioSession) {
        try {
          navigator.audioSession.type = 'playback';
        } catch {
          // Navegador sin soporte de escritura en audioSession
        }
      }

      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(isMuted ? 0.0001 : 0.34, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);

        // Bus musical creado primero para garantizar sonido seco incluso si falla la reverb
        musicBus = audioCtx.createGain();
        musicBus.gain.setValueAtTime(1, audioCtx.currentTime);
        musicBus.connect(masterGain);

        try {
          const convolver = audioCtx.createConvolver();
          convolver.buffer = createWarmHallImpulse(audioCtx);

          const reverbFilter = audioCtx.createBiquadFilter();
          reverbFilter.type = 'lowpass';
          reverbFilter.frequency.setValueAtTime(2100, audioCtx.currentTime);

          const reverbReturn = audioCtx.createGain();
          reverbReturn.gain.setValueAtTime(0.42, audioCtx.currentTime);

          reverbSend = audioCtx.createGain();
          reverbSend.gain.setValueAtTime(0.68, audioCtx.currentTime);

          reverbSend.connect(convolver);
          convolver.connect(reverbFilter);
          reverbFilter.connect(reverbReturn);
          reverbReturn.connect(masterGain);

          musicBus.connect(reverbSend);
        } catch {
          reverbSend = null;
        }
      }

      return Boolean(audioCtx && masterGain && musicBus);
    } catch {
      return false;
    }
  }

  /**
   * Nota de piano de fieltro íntimo (fundamental cálida + 2º armónico suave + ligero unísono).
   */
  function playFeltPianoNote(freq, startTime, duration, volume, targetBus, trackArray) {
    if (!audioCtx || !masterGain) return;

    try {
      const noteGain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2400, freq * 5.2), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.4), startTime + duration);

      const osc1 = audioCtx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);

      const osc2 = audioCtx.createOscillator();
      const osc2Gain = audioCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      osc2.detune.setValueAtTime(1.8, startTime);
      osc2Gain.gain.setValueAtTime(0.22, startTime);
      osc2Gain.gain.exponentialRampToValueAtTime(0.002, startTime + duration * 0.52);

      const oscWarm = audioCtx.createOscillator();
      const warmGain = audioCtx.createGain();
      oscWarm.type = 'triangle';
      oscWarm.frequency.setValueAtTime(freq, startTime);
      oscWarm.detune.setValueAtTime(-2.2, startTime);
      warmGain.gain.setValueAtTime(0.16, startTime);
      warmGain.gain.exponentialRampToValueAtTime(0.002, startTime + duration * 0.65);

      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(volume, startTime + 0.036);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      oscWarm.connect(warmGain);
      warmGain.connect(filter);
      filter.connect(noteGain);

      if (targetBus) {
        noteGain.connect(targetBus);
      } else {
        noteGain.connect(masterGain);
        if (reverbSend) noteGain.connect(reverbSend);
      }

      if (trackArray) {
        trackArray.push(osc1, osc2, oscWarm);
      }

      osc1.onended = () => {
        try {
          osc1.disconnect();
          osc2.disconnect();
          oscWarm.disconnect();
          osc2Gain.disconnect();
          warmGain.disconnect();
          filter.disconnect();
          noteGain.disconnect();
        } catch {
          // Desconexión segura
        }
      };

      const stopAt = startTime + duration + 0.08;
      osc1.start(startTime);
      osc2.start(startTime);
      oscWarm.start(startTime);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      oscWarm.stop(stopAt);
    } catch {
      // Silencio seguro
    }
  }

  /**
   * Colchón aterciopelado de cuerdas románticas con ataque lento y filtro cálido.
   */
  function playWarmStringChord(freqs, startTime, duration, volume, targetBus, trackArray) {
    if (!audioCtx || !targetBus) return;

    try {
      const chordGain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(640, startTime);

      const attack = Math.min(1.05, duration * 0.32);
      const releaseStart = Math.max(startTime + attack, startTime + duration - 1.15);

      chordGain.gain.setValueAtTime(0.0001, startTime);
      chordGain.gain.linearRampToValueAtTime(volume, startTime + attack);
      chordGain.gain.setValueAtTime(volume, releaseStart);
      chordGain.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);

      filter.connect(chordGain);
      chordGain.connect(targetBus);

      const createdOscs = [];
      for (let i = 0; i < freqs.length; i += 1) {
        const f = freqs[i];
        const oscA = audioCtx.createOscillator();
        const oscB = audioCtx.createOscillator();
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(f, startTime);
        oscB.frequency.setValueAtTime(f, startTime);
        oscA.detune.setValueAtTime(-4.5, startTime);
        oscB.detune.setValueAtTime(4.5, startTime);
        oscA.connect(filter);
        oscB.connect(filter);
        createdOscs.push(oscA, oscB);
        if (trackArray) trackArray.push(oscA, oscB);
      }

      const stopAt = startTime + duration + 0.1;
      if (createdOscs.length > 0) {
        createdOscs[0].onended = () => {
          try {
            for (let i = 0; i < createdOscs.length; i += 1) {
              createdOscs[i].disconnect();
            }
            filter.disconnect();
            chordGain.disconnect();
          } catch {
            // Desconexión segura
          }
        };
      }

      for (let i = 0; i < createdOscs.length; i += 1) {
        createdOscs[i].start(startTime);
        createdOscs[i].stop(stopAt);
      }
    } catch {
      // Silencio seguro
    }
  }

  function stopMusicPlayback(immediate) {
    musicGen += 1;

    if (musicLoopTimer !== null) {
      window.clearTimeout(musicLoopTimer);
      musicLoopTimer = null;
    }

    if (!audioCtx) {
      activeMusicOscs = [];
      return;
    }

    const oldOscs = activeMusicOscs;
    activeMusicOscs = [];

    if (musicBus) {
      const oldBus = musicBus;
      const disposeOld = () => {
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
      };

      try {
        const now = audioCtx.currentTime;
        oldBus.gain.cancelScheduledValues(now);

        musicBus = audioCtx.createGain();
        musicBus.gain.setValueAtTime(1, now);
        musicBus.connect(masterGain);
        if (reverbSend) {
          musicBus.connect(reverbSend);
        }

        if (immediate) {
          oldBus.gain.setValueAtTime(0.0001, now);
          disposeOld();
        } else {
          oldBus.gain.setTargetAtTime(0.0001, now, 0.02);
          window.setTimeout(disposeOld, 100);
        }
      } catch {
        disposeOld();
      }
    }
  }

  function scheduleBalladCycle() {
    if (!musicPlaying || isMuted || document.visibilityState === 'hidden') return;
    if (!ensureAudioGraph() || !audioCtx || !musicBus) return;

    stopMusicPlayback(false);
    const gen = musicGen;

    const launchNotes = () => {
      if (gen !== musicGen || !musicPlaying || isMuted || document.visibilityState === 'hidden') return;
      if (!audioCtx || !musicBus || audioCtx.state !== 'running') return;

      const base = audioCtx.currentTime + 0.06;

      for (let i = 0; i < ROMANTIC_STRINGS.length; i += 1) {
        const s = ROMANTIC_STRINGS[i];
        playWarmStringChord(s.freqs, base + s.t, s.d, s.v, musicBus, activeMusicOscs);
      }

      for (let i = 0; i < ROMANTIC_PIANO.length; i += 1) {
        const n = ROMANTIC_PIANO[i];
        playFeltPianoNote(n.f, base + n.t, n.d, n.v, musicBus, activeMusicOscs);
      }

      musicLoopTimer = window.setTimeout(scheduleBalladCycle, BALLAD_CYCLE_MS);
    };

    if (audioCtx.state === 'running') {
      launchNotes();
    } else {
      try {
        audioCtx.resume().then(launchNotes).catch(() => {});
      } catch {
        // El siguiente toque del usuario recuperará el audio
      }
    }
  }

  function startRomanticMusic() {
    musicPlaying = true;
    scheduleBalladCycle();
  }

  function recoverAudioOnGesture() {
    if (musicPlaying && !isMuted && audioCtx && audioCtx.state !== 'running') {
      scheduleBalladCycle();
    }
  }

  function playSparkleFlourish(notes) {
    if (isMuted) return;
    const nowMs = performance.now();
    if (nowMs - lastChimeAt < 260) return;
    lastChimeAt = nowMs;

    if (!ensureAudioGraph() || !audioCtx) return;

    const trigger = () => {
      if (!audioCtx || isMuted || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime + 0.02;
      for (let i = 0; i < notes.length; i += 1) {
        const n = notes[i];
        playFeltPianoNote(n.freq, now + n.offset, n.dur, n.vol, null, null);
      }
    };

    if (audioCtx.state === 'running') {
      trigger();
    } else {
      try {
        audioCtx.resume().then(trigger).catch(() => {});
      } catch {
        // Silencio seguro
      }
    }
  }

  function playHeartOpenChime() {
    playSparkleFlourish([
      { freq: 415.30, offset: 0.00, dur: 2.1, vol: 0.16 }, // Ab4
      { freq: 523.25, offset: 0.11, dur: 2.2, vol: 0.16 }, // C5
      { freq: 622.25, offset: 0.22, dur: 2.3, vol: 0.16 }, // Eb5
      { freq: 830.61, offset: 0.35, dur: 2.8, vol: 0.15 }  // Ab5
    ]);
  }

  // Guiño delicado tipo celesta de ballet al desplegar «El Cascanueces»
  function playNutcrackerChime() {
    playSparkleFlourish([
      { freq: 1244.51, offset: 0.00, dur: 1.3, vol: 0.12 }, // Eb6
      { freq: 1046.50, offset: 0.13, dur: 1.3, vol: 0.12 }, // C6
      { freq: 1244.51, offset: 0.26, dur: 1.4, vol: 0.13 }, // Eb6
      { freq: 1174.66, offset: 0.40, dur: 1.4, vol: 0.11 }, // D6
      { freq: 1661.22, offset: 0.56, dur: 2.4, vol: 0.14 }  // Ab6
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
        masterGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.34, audioCtx.currentTime, 0.05);
      } catch {
        // Ignorar si no está listo
      }
    }

    if (isMuted) {
      stopMusicPlayback(false);
    } else if (autoResumeMusic && musicPlaying) {
      scheduleBalladCycle();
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
     2) Historia animada PAUSADA Y GRADUAL (siempre visible paso a paso):
        0.00s–1.15s: Desaparece todo poco a poco
        1.00s–2.35s: Sale una línea delicada en el centro
        2.15s–3.85s: La línea se transforma en pasto suave + florecitas
        3.15s–7.20s: Una nube perlada cruza el cielo (pasa por el centro a las 5.05s)
        5.05s–6.55s: Cae una semilla luminosa de la nube al centro del pasto
        6.70s–8.35s: La semilla brota en un tallo con hojitas
        8.05s–10.00s: Florece un corazón rosa gigante «De Abraham»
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
    {
      light: '#FFFDFB',
      mid: '#FAD2E1',
      fill: '#F2A6C2',
      deep: '#E285A8',
      rim: 'rgba(255, 255, 255, 0.84)',
      glow: 'rgba(247, 198, 217, 0.40)'
    },
    {
      light: '#FFFDFB',
      mid: '#F7C6D9',
      fill: '#E994B4',
      deep: '#D9759B',
      rim: 'rgba(255, 253, 251, 0.78)',
      glow: 'rgba(242, 166, 194, 0.38)'
    },
    {
      light: '#FFFFFF',
      mid: '#FCE4EE',
      fill: '#F7C6D9',
      deep: '#E99BB9',
      rim: 'rgba(255, 255, 255, 0.90)',
      glow: 'rgba(247, 198, 217, 0.42)'
    },
    {
      light: '#FFFFFF',
      mid: '#FFFDFB',
      fill: '#FAF0F4',
      deep: '#F3D6E2',
      rim: 'rgba(226, 133, 168, 0.62)',
      glow: 'rgba(255, 255, 255, 0.50)'
    },
    {
      light: '#FFFDFB',
      mid: '#F7ECE2',
      fill: '#F3E8DD',
      deep: '#E8D5C7',
      rim: 'rgba(226, 133, 168, 0.52)',
      glow: 'rgba(247, 198, 217, 0.32)'
    }
  ];

  const SURPRISE_PALETTE = [
    {
      light: '#FFFFFF',
      mid: '#FFF8F0',
      fill: '#F5E4CE',
      deep: '#E8CCA8',
      rim: 'rgba(255, 255, 255, 0.88)',
      glow: 'rgba(245, 224, 196, 0.46)'
    },
    {
      light: '#FFFDFB',
      mid: '#FAD2E1',
      fill: '#F2A6C2',
      deep: '#E285A8',
      rim: 'rgba(255, 255, 255, 0.86)',
      glow: 'rgba(247, 198, 217, 0.42)'
    },
    {
      light: '#FFFFFF',
      mid: '#FCE4EE',
      fill: '#F7C6D9',
      deep: '#E590B1',
      rim: 'rgba(255, 255, 255, 0.88)',
      glow: 'rgba(247, 198, 217, 0.44)'
    }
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
    const c1 = 1.15;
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
      const u = -1 + (2 * i) / (bladeCount - 1) + rand(-0.015, 0.015);
      const distFromCenter = Math.abs(u);
      const envelope = Math.max(0.26, 1 - Math.pow(distFromCenter, 1.85));
      story.grassBlades.push({
        u,
        height: rand(16, 44) * envelope,
        lean: rand(-14, 14) + u * 6,
        width: rand(1.6, 3.0) * (0.75 + 0.25 * envelope),
        delay: distFromCenter * 0.65 + rand(0, 0.26),
        swayPhase: rand(0, Math.PI * 2),
        swaySpeed: rand(1.2, 2.0),
        color: pick(GRASS_COLORS)
      });
    }

    const flowerCount = viewportW < 640 ? 7 : 10;
    for (let i = 0; i < flowerCount; i += 1) {
      const u = rand(-0.82, 0.82);
      if (Math.abs(u) < 0.12) continue;
      story.flowers.push({
        u,
        stemH: rand(18, 34) * (1 - Math.abs(u) * 0.45),
        lean: rand(-6, 6),
        size: rand(3.0, 4.6),
        delay: 0.55 + Math.abs(u) * 0.5 + rand(0, 0.24),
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
  }

  /**
   * Traza una silueta de corazón romántico redondeada, plena y escultórica
   * (extensión vertical ≈ [-0.13s, +1.46s], compensada con translateY(-0.62s)).
   */
  function traceSculptedHeartPath(context, s) {
    context.beginPath();
    context.moveTo(0, s * 0.20);
    context.bezierCurveTo(-s * 0.14, -s * 0.24, -s * 0.96, -s * 0.26, -s * 1.02, s * 0.26);
    context.bezierCurveTo(-s * 1.08, s * 0.76, -s * 0.56, s * 1.14, 0, s * 1.46);
    context.bezierCurveTo(s * 0.56, s * 1.14, s * 1.08, s * 0.76, s * 1.02, s * 0.26);
    context.bezierCurveTo(s * 0.96, -s * 0.26, s * 0.14, -s * 0.24, 0, s * 0.20);
    context.closePath();
  }

  /**
   * Dibuja un corazón vectorial escultórico de lujo (cuarzo rosa, porcelana o filigrana).
   */
  function drawBezierHeart(context, size, tone, depthLayer, alpha, style) {
    context.save();
    context.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Halo bokeh difuso para dar profundidad de campo real
    if (depthLayer === 0 || depthLayer === 2) {
      const haloRadius = size * (depthLayer === 0 ? 1.65 : 1.4);
      const halo = context.createRadialGradient(0, 0, size * 0.15, 0, 0, haloRadius);
      halo.addColorStop(0, tone.glow);
      halo.addColorStop(1, 'rgba(247, 198, 217, 0)');
      context.fillStyle = halo;
      context.beginPath();
      context.arc(0, 0, haloRadius, 0, Math.PI * 2);
      context.fill();
    }

    const s = size;
    context.translate(0, -s * 0.62);
    traceSculptedHeartPath(context, s);

    if (style === 'filigree') {
      // Corazón editorial de filigrana translúcida en armonía con su propia paleta
      context.fillStyle = tone.glow;
      context.fill();
      context.lineWidth = Math.max(1.0, s * 0.085);
      context.strokeStyle = tone.deep;
      context.stroke();

      if (s >= 9) {
        context.save();
        context.translate(0, s * 0.08);
        traceSculptedHeartPath(context, s * 0.84);
        context.lineWidth = 0.75;
        context.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        context.stroke();
        context.restore();
      }
      context.restore();
      return;
    }

    // Sombreado radial tridimensional estilo cuarzo rosa iluminado desde arriba a la izquierda
    const grad = context.createRadialGradient(
      -s * 0.36,
      s * 0.16,
      s * 0.06,
      s * 0.06,
      s * 0.62,
      s * 1.48
    );
    grad.addColorStop(0, tone.light);
    grad.addColorStop(0.28, tone.mid);
    grad.addColorStop(0.72, tone.fill);
    grad.addColorStop(1, tone.deep);

    context.fillStyle = grad;
    context.fill();

    // Borde perlado fino
    context.lineWidth = depthLayer === 2 ? 1.25 : 0.9;
    context.strokeStyle = tone.rim;
    context.stroke();

    // Brillo curvo de seda contenido limpiamente dentro del lóbulo izquierdo + gotita de luz
    if (depthLayer > 0 && s >= 7.5) {
      context.beginPath();
      context.moveTo(-s * 0.64, s * 0.34);
      context.quadraticCurveTo(-s * 0.56, s * 0.04, -s * 0.32, s * 0.04);
      context.lineCap = 'round';
      context.lineWidth = Math.max(1.05, s * 0.095);
      context.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      context.stroke();

      if (s >= 12) {
        context.beginPath();
        context.arc(-s * 0.66, s * 0.54, Math.max(0.85, s * 0.052), 0, Math.PI * 2);
        context.fillStyle = 'rgba(255, 255, 255, 0.58)';
        context.fill();

        // Suave luz reflejada perlada en el borde inferior derecho
        context.beginPath();
        context.moveTo(s * 0.54, s * 0.84);
        context.quadraticCurveTo(s * 0.30, s * 1.09, s * 0.06, s * 1.26);
        context.lineWidth = Math.max(0.85, s * 0.062);
        context.strokeStyle = 'rgba(255, 253, 251, 0.42)';
        context.stroke();
      }
    }

    context.restore();
  }

  function drawGiantHeroHeart(context, cx, cy, radius, scale, timeSec, opacity) {
    if (scale <= 0.01 || opacity <= 0.01) return;

    const pulse = prefersReducedMotion
      ? 1 + Math.sin(timeSec * 1.4) * 0.01
      : 1 + Math.sin(timeSec * 2.1) * 0.024;
    const s = radius * scale * pulse;

    context.save();
    context.translate(cx, cy);
    context.globalAlpha = clamp01(opacity);

    // Doble halo luminoso envolvente detrás del corazón gigante
    const outerAura = context.createRadialGradient(0, 0, s * 0.35, 0, 0, s * 2.05);
    outerAura.addColorStop(0, 'rgba(247, 198, 217, 0.52)');
    outerAura.addColorStop(0.48, 'rgba(242, 166, 194, 0.24)');
    outerAura.addColorStop(1, 'rgba(247, 198, 217, 0)');
    context.fillStyle = outerAura;
    context.beginPath();
    context.arc(0, 0, s * 2.05, 0, Math.PI * 2);
    context.fill();

    const innerAura = context.createRadialGradient(0, -s * 0.08, s * 0.1, 0, 0, s * 1.25);
    innerAura.addColorStop(0, 'rgba(255, 253, 251, 0.65)');
    innerAura.addColorStop(1, 'rgba(255, 253, 251, 0)');
    context.fillStyle = innerAura;
    context.beginPath();
    context.arc(0, 0, s * 1.25, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.translate(0, -s * 0.62);

    traceSculptedHeartPath(context, s);

    // Sombra escultórica suave
    context.shadowColor = 'rgba(218, 120, 158, 0.38)';
    context.shadowBlur = 36;
    context.shadowOffsetY = 16;

    // Gradiente radial 3D de cuarzo rosa perlado
    const fillGrad = context.createRadialGradient(
      -s * 0.34,
      s * 0.16,
      s * 0.08,
      s * 0.05,
      s * 0.62,
      s * 1.54
    );
    fillGrad.addColorStop(0, '#FFFDFB');
    fillGrad.addColorStop(0.24, '#FBD7E5');
    fillGrad.addColorStop(0.58, '#F4AFC9');
    fillGrad.addColorStop(0.86, '#E88EB1');
    fillGrad.addColorStop(1, '#DA759D');
    context.fillStyle = fillGrad;
    context.fill();

    // Borde exterior blanco perlado nítido
    context.shadowColor = 'transparent';
    context.lineWidth = 2.4;
    context.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    context.stroke();

    // Filigrana interior perlada doble
    context.save();
    context.translate(0, s * 0.05);
    traceSculptedHeartPath(context, s * 0.925);
    context.lineWidth = 1.1;
    context.strokeStyle = 'rgba(255, 253, 251, 0.58)';
    context.stroke();
    context.restore();

    // Reflejo de seda curvo contenido limpiamente dentro de la filigrana del lóbulo izquierdo
    context.beginPath();
    context.moveTo(-s * 0.68, s * 0.35);
    context.quadraticCurveTo(-s * 0.60, s * 0.04, -s * 0.34, s * 0.04);
    context.lineCap = 'round';
    context.lineWidth = Math.max(3.6, s * 0.052);
    context.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    context.stroke();

    context.beginPath();
    context.arc(-s * 0.69, s * 0.53, Math.max(2.3, s * 0.026), 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 255, 255, 0.56)';
    context.fill();

    // Suave luz reflejada en el contorno inferior derecho (efecto volumen cristal)
    context.beginPath();
    context.moveTo(s * 0.72, s * 0.72);
    context.quadraticCurveTo(s * 0.44, s * 1.08, s * 0.08, s * 1.32);
    context.lineCap = 'round';
    context.lineWidth = Math.max(2, s * 0.026);
    context.strokeStyle = 'rgba(255, 253, 251, 0.46)';
    context.stroke();

    context.restore();

    if (scale > 0.7) {
      const orbitAlpha = clamp01((scale - 0.7) / 0.3) * opacity;
      const starPositions = [
        { ang: -2.4, dist: 1.26, r: 4.5, sp: 1.6 },
        { ang: -0.62, dist: 1.30, r: 3.9, sp: 2.0 },
        { ang: 0.44, dist: 1.20, r: 3.4, sp: 1.4 },
        { ang: 2.55, dist: 1.24, r: 4.0, sp: 1.8 },
        { ang: -1.56, dist: 1.15, r: 3.2, sp: 2.2 }
      ];
      for (let i = 0; i < starPositions.length; i += 1) {
        const st = starPositions[i];
        const tw = prefersReducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(timeSec * st.sp + i * 1.7);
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

    context.strokeStyle = 'rgba(255, 253, 251, 0.55)';
    context.lineWidth = 0.85;
    context.beginPath();
    context.moveTo(L * 0.1, 0);
    context.lineTo(L * 0.82, 0);
    context.stroke();

    context.restore();
  }

  /**
   * Historia animada pausada y gradual (siempre avanza paso a paso, incluso si el SO
   * tiene desactivados los efectos de ventanas / prefers-reduced-motion).
   */
  function updateAndDrawStory(dt, timeSec) {
    if (!story.active || !ctx) return;

    story.time += dt;

    if (story.fadingOut) {
      story.fadeOut = Math.max(0, story.fadeOut - dt * 1.25);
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

    // --- 1. Línea horizontal fina que nace poco a poco en el medio (1.00s -> 2.35s) ---
    const lineProgress = easeInOutSine((t - 1.00) / 1.35);
    if (lineProgress > 0) {
      const halfSpan = m.meadowHalfW * lineProgress;

      const grassMaturity = clamp01((t - 2.25) / 1.3);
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

      if (lineProgress > 0.04 && lineProgress < 0.98) {
        const tipAlpha = Math.sin(lineProgress * Math.PI) * 0.9;
        drawFourPointStar(ctx, m.cx - halfSpan, m.groundY, 4.2, '#FFFDFB', tipAlpha);
        drawFourPointStar(ctx, m.cx + halfSpan, m.groundY, 4.2, '#FFFDFB', tipAlpha);
      }
    }

    // --- 2. Transformación gradual de la línea en pasto suave y florecitas (2.15s -> 3.95s) ---
    if (t > 2.1) {
      const impactRipple = t > 6.52 && t < 7.45 ? Math.sin(((t - 6.52) / 0.93) * Math.PI) : 0;

      for (let i = 0; i < story.grassBlades.length; i += 1) {
        const b = story.grassBlades[i];
        const grow = easeOutCubic((t - (2.15 + b.delay)) / 0.95);
        if (grow <= 0) continue;

        const baseX = m.cx + b.u * m.meadowHalfW;
        const breeze = prefersReducedMotion
          ? Math.sin(timeSec * 0.7 + b.swayPhase) * (1.2 * grow)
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

      for (let i = 0; i < story.flowers.length; i += 1) {
        const fl = story.flowers[i];
        const fGrow = easeOutCubic((t - (2.4 + fl.delay)) / 0.85);
        if (fGrow <= 0) continue;

        const fx = m.cx + fl.u * m.meadowHalfW;
        const sway = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.4 + i) * 2.0;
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

    // --- 3. Nube perlada que cruza suavemente el cielo (pasa por el centro exacto en t = 5.05s) ---
    const cloudEnter = 3.15;
    const cloudCenterAt = 5.05;
    if (t >= cloudEnter && t <= 9.6) {
      const startX = -115;
      const endX = viewportW + 145;
      const cloudSpeed = (m.cx - startX) / (cloudCenterAt - cloudEnter);
      const cloudX = startX + (t - cloudEnter) * cloudSpeed;
      const cloudBob = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.35) * 4;
      const cloudAlpha = clamp01((t - cloudEnter) / 0.55) * clamp01((endX - cloudX) / 145);
      const cloudScale = viewportW < 640 ? 0.84 : 1.04;

      if (cloudX < endX + 40) {
        drawFluffyCloud(ctx, cloudX, m.cloudY + cloudBob, cloudScale, cloudAlpha * 0.95);
      }
    }

    // --- 4. Semilla luminosa que cae de la nube al centro del pasto (5.05s -> 6.55s) ---
    const seedStart = cloudCenterAt;
    const seedEnd = 6.55;
    if (t >= seedStart && t <= seedEnd) {
      const p = clamp01((t - seedStart) / (seedEnd - seedStart));
      const fallEase = p * p * (2.15 - 1.15 * p);
      const seedStartY = m.cloudY + 18;
      const seedX = m.cx + Math.sin(p * Math.PI * 2.2) * (1 - p) * (prefersReducedMotion ? 5 : 14);
      const seedY = seedStartY + (m.groundY - 4 - seedStartY) * fallEase;

      story.seedTrail.push({ x: seedX, y: seedY, alpha: 0.72, r: rand(1.4, 2.6) });
      if (story.seedTrail.length > 20) {
        story.seedTrail.shift();
      }

      const trailDecay = Math.pow(0.91, dt * 60);
      for (let i = 0; i < story.seedTrail.length; i += 1) {
        const pt = story.seedTrail[i];
        pt.alpha *= trailDecay;
        ctx.save();
        ctx.globalAlpha = pt.alpha * alphaMult;
        ctx.fillStyle = '#F7C6D9';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(seedX, seedY);
      ctx.rotate(Math.cos(p * Math.PI * 2.2) * 0.14);

      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
      glow.addColorStop(0, 'rgba(247, 198, 217, 0.78)');
      glow.addColorStop(1, 'rgba(247, 198, 217, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.bezierCurveTo(5.8, -2, 5.8, 5.8, 0, 8);
      ctx.bezierCurveTo(-5.8, 5.8, -5.8, -2, 0, -8.5);
      ctx.closePath();

      const seedGrad = ctx.createLinearGradient(0, -8.5, 0, 8);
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

    // Destello tierno al caer la semilla en el pasto
    if (!story.seedBurstDone && t >= seedEnd) {
      story.seedBurstDone = true;
      story.seedTrail.length = 0;
      ripples.push({
        x: m.cx,
        y: m.groundY,
        radius: 4,
        maxRadius: 58,
        alpha: 0.48,
        age: 0,
        duration: 0.75,
        color: 'rgba(242, 166, 194, 0.85)'
      });
      spawnHeartBurst(m.cx, m.groundY - 4, {
        count: prefersReducedMotion ? 5 : 8,
        speedMin: 40,
        speedMax: 105,
        sizeMin: 4.5,
        sizeMax: 8.5,
        palette: HEART_PALETTE,
        withRipple: false,
        upwardBias: -72
      });
    }

    // --- 5. Tallo botánico y hojitas que crecen poco a poco desde la semilla (6.70s -> 8.35s) ---
    const stemStart = 6.70;
    const stemProgress = easeOutCubic((t - stemStart) / 1.65);
    if (stemProgress > 0) {
      const stemTopY = m.heartCenterY + m.heartRadius * 0.42;
      const totalH = Math.max(40, m.groundY - stemTopY);
      const currentH = totalH * stemProgress;
      const currentTopY = m.groundY - currentH;

      const sway = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.35) * 2.4;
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

      const leftLeafP = clamp01((stemProgress - 0.34) / 0.42);
      const rightLeafP = clamp01((stemProgress - 0.54) / 0.4);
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

    // --- 6. Corazón rosa gigante «De Abraham» floreciendo lentamente (8.05s -> 10.00s) ---
    const heartStart = 8.05;
    const heartProgress = clamp01((t - heartStart) / 1.95);
    if (heartProgress > 0) {
      const heartScale = prefersReducedMotion
        ? easeOutCubic(heartProgress)
        : easeOutBackSoft(heartProgress);
      const heartY = m.heartCenterY + (1 - easeOutCubic(heartProgress)) * (m.heartRadius * 0.42);
      drawGiantHeroHeart(ctx, m.cx, heartY, m.heartRadius, heartScale, timeSec, alphaMult);
    }

    // Activar el texto y toque «De Abraham» cuando el corazón alcanza su esplendor
    if (!story.heartReadyTriggered && t >= 9.65) {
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
    while (hearts.length >= cap) {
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

  function pickHeartStyle() {
    const r = Math.random();
    return r < 0.14 ? 'filigree' : 'glossy';
  }

  /**
   * Genera un corazón flotante orgánico alrededor de la pantalla.
   * Si `perimeterOnly` es true (en intro/historia), sale por los laterales/alrededores
   * para enmarcar suavemente la escena sin tapar el centro.
   */
  function spawnAmbientHeart(startAnywhere, perimeterOnly) {
    const depthLayer = Math.random() < 0.34 ? 0 : Math.random() < 0.76 ? 1 : 2;
    const sizeRange =
      depthLayer === 0 ? [6.5, 11] : depthLayer === 1 ? [11, 17] : [16, 23.5];

    const size = rand(sizeRange[0], sizeRange[1]);
    const maxAlpha =
      depthLayer === 0 ? rand(0.32, 0.52) : depthLayer === 1 ? rand(0.62, 0.84) : rand(0.80, 0.96);

    let x;
    if (perimeterOnly) {
      // Bordes izquierdo y derecho (más espacio libre en el centro para el texto/corazón gigante)
      const onLeft = Math.random() < 0.5;
      const bandMax = viewportW < 640 ? 0.24 : 0.29;
      x = onLeft
        ? rand(viewportW * 0.03, viewportW * bandMax)
        : rand(viewportW * (1 - bandMax), viewportW * 0.97);
    } else {
      x = rand(viewportW * 0.03, viewportW * 0.97);
    }

    const speedFactor = prefersReducedMotion ? 0.62 : 1;

    pushHeart({
      kind: 'ambient',
      x,
      y: startAnywhere ? rand(viewportH * 0.08, viewportH * 0.94) : viewportH + size * 2.2,
      vx: rand(-8, 8) * speedFactor,
      vy:
        (depthLayer === 0
          ? rand(-22, -38)
          : depthLayer === 1
            ? rand(-34, -56)
            : rand(-46, -70)) * speedFactor,
      drag: 1,
      gravity: 0,
      size,
      scale: startAnywhere ? 1 : 0.55,
      targetScale: 1,
      rotation: rand(-0.34, 0.34),
      rotSpeed: rand(-0.38, 0.38) * speedFactor,
      swayAmp: rand(12, 32) * speedFactor,
      swayFreq: rand(0.7, 1.45),
      phase: rand(0, Math.PI * 2),
      age: startAnywhere ? rand(0.4, 3.2) : 0,
      life: rand(11, 17),
      maxAlpha,
      depthLayer,
      tone: pick(HEART_PALETTE),
      style: pickHeartStyle()
    });
  }

  function seedSurroundingHearts() {
    if (!ctx) return;
    const base = viewportW < 640 ? 11 : 16;
    const initialCount = prefersReducedMotion ? Math.round(base * 0.75) : base;
    for (let i = 0; i < initialCount; i += 1) {
      spawnAmbientHeart(true, true);
    }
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

    if (withRipple) {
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

    const effectiveCount = prefersReducedMotion ? Math.min(count, 16) : count;

    for (let i = 0; i < effectiveCount; i += 1) {
      const spreadAngle = (Math.PI * 2 * i) / effectiveCount + rand(-0.28, 0.28);
      const speed = prefersReducedMotion ? rand(speedMin * 0.5, speedMax * 0.5) : rand(speedMin, speedMax);
      const depthLayer = Math.random() < 0.28 ? 0 : Math.random() < 0.72 ? 1 : 2;
      const size = rand(sizeMin, sizeMax) * (depthLayer === 0 ? 0.76 : depthLayer === 2 ? 1.12 : 1);

      pushHeart({
        kind: 'burst',
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed + (prefersReducedMotion ? upwardBias * 0.5 : upwardBias),
        drag: 0.955,
        gravity: prefersReducedMotion ? -14 : -28,
        size,
        scale: 0.3,
        targetScale: 1,
        rotation: rand(-0.55, 0.55),
        rotSpeed: prefersReducedMotion ? rand(-0.4, 0.4) : rand(-1.3, 1.3),
        swayAmp: prefersReducedMotion ? rand(4, 10) : rand(8, 24),
        swayFreq: rand(1.1, 2.2),
        phase: rand(0, Math.PI * 2),
        age: 0,
        life: rand(3.4, 5.8),
        maxAlpha: depthLayer === 0 ? rand(0.38, 0.58) : rand(0.74, 0.96),
        depthLayer,
        tone: pick(palette),
        style: pickHeartStyle()
      });
    }
  }

  function drawSparkle(context, sp, timeSec) {
    const twinkle = prefersReducedMotion
      ? 0.8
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

    // 4. Corazones flotando solos de forma continua por los alrededores en TODAS las fases
    ambientHeartTimer += dt;
    const isLetterPhase = phase === 'letter';
    const baseInterval = isLetterPhase
      ? (viewportW < 640 ? 0.40 : 0.30)
      : (viewportW < 640 ? 0.72 : 0.52);
    const spawnInterval = prefersReducedMotion ? baseInterval * 1.35 : baseInterval;
    if (ambientHeartTimer >= spawnInterval) {
      ambientHeartTimer = 0;
      spawnAmbientHeart(false, !isLetterPhase);
    }

    // 5. Física y renderizado de corazones Bézier (ordenados por profundidad)
    for (let layer = 0; layer <= 2; layer += 1) {
      for (let i = hearts.length - 1; i >= 0; i -= 1) {
        const h = hearts[i];
        if (h.depthLayer !== layer) continue;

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

        const fadeIn = Math.min(1, h.age / 0.45);
        const fadeOutStart = h.life * 0.72;
        const fadeOut =
          h.age > fadeOutStart
            ? Math.max(0, 1 - (h.age - fadeOutStart) / (h.life - fadeOutStart))
            : 1;

        const isOffTop = h.y < -h.size * 3.5;
        if (h.age >= h.life || isOffTop) {
          hearts.splice(i, 1);
          continue;
        }

        const alpha = h.maxAlpha * fadeIn * fadeOut;
        const swayTilt = Math.sin(h.age * h.swayFreq + h.phase) * 0.14;

        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rotation + swayTilt);
        ctx.scale(h.scale, h.scale);
        drawBezierHeart(ctx, h.size, h.tone, h.depthLayer, alpha, h.style);
        ctx.restore();
      }
    }
  }

  function animationLoop(timestamp) {
    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }
    const dt = Math.min((timestamp - lastFrameTime) * 0.001, 0.05);
    lastFrameTime = timestamp;

    updateAndDraw(dt, timestamp * 0.001);
    rafId = window.requestAnimationFrame(animationLoop);
  }

  function ensureLoopRunning() {
    if (!ctx) return;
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

    // 1. Balada romántica continua desde el primer clic
    startRomanticMusic();
    revealAudioControls();

    // 2. Desaparece todo poco a poco (1.15s)
    introScreen.classList.add('is-leaving');
    introScreen.setAttribute('aria-hidden', 'true');

    window.setTimeout(() => {
      introScreen.hidden = true;
    }, 1150);

    // 3. Inicia siempre paso a paso: línea -> pasto -> nube -> semilla -> tallo -> corazón gigante
    buildMeadowGeometry();
    syncHeartOverlayPosition();
    story.active = true;
    story.time = 0;
    story.fadingOut = false;
    story.fadeOut = 1;
    story.seedBurstDone = false;
    story.heartReadyTriggered = false;

    if (!ctx) {
      // Respaldo solo si el navegador no soporta Canvas 2D
      story.heartReadyTriggered = true;
      window.setTimeout(activateGiantHeartButton, 500);
    } else {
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
        if (phase !== 'heartReady') return;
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

    const initialAmbient = prefersReducedMotion ? 10 : 14;
    for (let i = 0; i < initialAmbient; i += 1) {
      spawnAmbientHeart(true, false);
    }

    heartStage.classList.remove('is-ready');
    heartStage.classList.add('is-opening');
    heartStage.setAttribute('aria-hidden', 'true');
    story.fadingOut = true;
    ensureLoopRunning();

    window.setTimeout(() => {
      heartStage.hidden = true;
    }, 520);

    const letterDelay = prefersReducedMotion ? 320 : 420;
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
      surpriseModal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }

  /* ========================================================================
     Descifrado en navegador del PDF oficial (PBKDF2-SHA256 + AES-256-GCM)
     ======================================================================== */

  let encryptedPdfCache = null;
  let decryptedPdfUrl = null;
  let unlockedHashCache = null;
  let isUnlockingPdf = false;

  function preloadEncryptedPdf() {
    if (encryptedPdfCache) return Promise.resolve(encryptedPdfCache);
    return fetch('entradas-protegidas.bin', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then((buf) => {
        encryptedPdfCache = new Uint8Array(buf);
        return encryptedPdfCache;
      });
  }

  async function decryptOfficialPdf(password) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Web Crypto API no disponible en este navegador');
    }

    const payload = await preloadEncryptedPdf();
    if (payload.byteLength <= 44) {
      throw new Error('Archivo cifrado inválido');
    }

    const salt = payload.slice(0, 16);
    const iv = payload.slice(16, 28);
    const ciphertextWithTag = payload.slice(28);

    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    const aesKey = await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 150000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      ciphertextWithTag
    );

    return new Blob([plainBuffer], { type: 'application/pdf' });
  }

  function resetPdfGate() {
    if (pdfGate) pdfGate.hidden = true;
    if (openPdfTrigger) {
      openPdfTrigger.hidden = false;
      openPdfTrigger.setAttribute('aria-expanded', 'false');
    }
    if (pdfPasswordInput) {
      pdfPasswordInput.value = '';
      pdfPasswordInput.classList.remove('is-error');
    }
    if (pdfGateError) pdfGateError.textContent = '';
    if (pdfDirectLink) {
      pdfDirectLink.hidden = true;
      pdfDirectLink.setAttribute('href', '#');
    }
  }

  function showPdfPasswordGate() {
    if (!pdfGate || !openPdfTrigger) return;
    preloadEncryptedPdf().catch(() => {});

    openPdfTrigger.hidden = true;
    openPdfTrigger.setAttribute('aria-expanded', 'true');
    pdfGate.hidden = false;

    if (pdfGateError) pdfGateError.textContent = '';
    if (pdfPasswordInput) {
      pdfPasswordInput.value = '';
      pdfPasswordInput.classList.remove('is-error');
      pdfPasswordInput.focus({ preventScroll: true });
    }
  }

  async function handlePdfUnlockSubmit(event) {
    event.preventDefault();
    if (isUnlockingPdf || !pdfPasswordInput) return;

    const candidate = pdfPasswordInput.value.trim();
    if (!candidate) {
      if (pdfGateError) pdfGateError.textContent = 'Escribe la contraseña primero.';
      pdfPasswordInput.classList.remove('is-error');
      void pdfPasswordInput.offsetWidth;
      pdfPasswordInput.classList.add('is-error');
      pdfPasswordInput.focus();
      return;
    }

    // Si ya se descifró previamente en esta sesión, reutilizamos el Blob si coincide con el hash
    if (decryptedPdfUrl && unlockedHashCache) {
      try {
        const digestBuf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(candidate));
        const hex = Array.from(new Uint8Array(digestBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
        if (hex === unlockedHashCache) {
          const w = window.open(decryptedPdfUrl, '_blank', 'noopener,noreferrer');
          if (!w && pdfDirectLink) {
            pdfDirectLink.href = decryptedPdfUrl;
            pdfDirectLink.hidden = false;
          }
          return;
        }
      } catch {}
    }

    isUnlockingPdf = true;
    if (pdfUnlockSubmit) pdfUnlockSubmit.disabled = true;
    if (pdfGateError) pdfGateError.textContent = 'Comprobando…';

    // Abrimos pestaña en blanco de forma síncrona dentro del gesto para evitar bloqueo de popups en iOS/WhatsApp
    let targetTab = null;
    try {
      targetTab = window.open('about:blank', '_blank');
    } catch {
      targetTab = null;
    }

    try {
      const pdfBlob = await decryptOfficialPdf(candidate);
      try {
        const digestBuf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(candidate));
        unlockedHashCache = Array.from(new Uint8Array(digestBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        unlockedHashCache = null;
      }
      if (decryptedPdfUrl) {
        URL.revokeObjectURL(decryptedPdfUrl);
      }
      decryptedPdfUrl = URL.createObjectURL(pdfBlob);

      if (pdfGateError) pdfGateError.textContent = '';
      if (pdfPasswordInput) pdfPasswordInput.classList.remove('is-error');

      if (pdfDirectLink) {
        pdfDirectLink.href = decryptedPdfUrl;
        pdfDirectLink.hidden = false;
      }

      if (targetTab && !targetTab.closed) {
        targetTab.opener = null;
        targetTab.location.href = decryptedPdfUrl;
      } else {
        window.open(decryptedPdfUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      if (targetTab && !targetTab.closed) {
        try { targetTab.close(); } catch {}
      }
      if (pdfGateError) {
        pdfGateError.textContent = 'Esa no es la contraseña… Pista: nuestro número, Cari.';
      }
      pdfPasswordInput.classList.remove('is-error');
      void pdfPasswordInput.offsetWidth;
      pdfPasswordInput.classList.add('is-error');
      pdfPasswordInput.select();
    } finally {
      isUnlockingPdf = false;
      if (pdfUnlockSubmit) pdfUnlockSubmit.disabled = false;
    }
  }

  function openSurpriseModal() {
    if (!surpriseModal || isSurpriseOpen) return;
    isSurpriseOpen = true;
    preloadEncryptedPdf().catch(() => {});
    resetPdfGate();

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
    surpriseModal.inert = false;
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

    setBackgroundInert(false);
    if (surpriseBtn) {
      surpriseBtn.focus({ preventScroll: true });
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    surpriseModal.classList.remove('is-open');
    surpriseModal.inert = true;
    surpriseModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (surpriseCloseTimer !== null) {
      window.clearTimeout(surpriseCloseTimer);
    }

    const closeDelay = 580;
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
    return Boolean(el && el.closest('a, button, .surprise-sheet'));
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
    recoverAudioOnGesture();
    if (phase !== 'letter' || isSurpriseOpen) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;

    spawnTapBurstAt(event.clientX, event.clientY);
  }

  let lastTouchTimestamp = 0;
  function handleScreenTouchStart(event) {
    recoverAudioOnGesture();
    if (phase !== 'letter' || isSurpriseOpen || !event.touches || event.touches.length === 0) return;
    if (isInteractiveTarget(event.target)) return;

    lastTouchTimestamp = performance.now();
    const touch = event.touches[0];
    spawnTapBurstAt(touch.clientX, touch.clientY);
  }

  function handleScreenMouseDown(event) {
    recoverAudioOnGesture();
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
  if (openPdfTrigger) {
    openPdfTrigger.addEventListener('click', showPdfPasswordGate);
  }
  if (pdfUnlockForm) {
    pdfUnlockForm.addEventListener('submit', handlePdfUnlockSubmit);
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

      const idx = focusables.indexOf(document.activeElement);
      if (event.shiftKey) {
        if (idx <= 0) {
          event.preventDefault();
          focusables[focusables.length - 1].focus();
        }
      } else if (idx === -1 || idx === focusables.length - 1) {
        event.preventDefault();
        focusables[0].focus();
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
      stopMusicPlayback(true);
      if (audioCtx && audioCtx.state === 'running') {
        try {
          audioCtx.suspend().catch(() => {});
        } catch {
          // Suspensión segura
        }
      }
    } else {
      ensureLoopRunning();
      if (musicPlaying && !isMuted) {
        scheduleBalladCycle();
      }
    }
  });

  function handleReducedMotionChange(event) {
    prefersReducedMotion = event.matches;
    syncSparkles();
    ensureLoopRunning();
  }

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(handleReducedMotionChange);
  }

  // Inicialización: corazones flotando suavemente por los alrededores desde el inicio
  resizeCanvas();
  seedSurroundingHearts();
  ensureLoopRunning();
})();
