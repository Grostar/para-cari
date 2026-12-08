(() => {
  'use strict';

  /* ========================================================================
     Referencias del DOM y estado
     ======================================================================== */

  const canvas = document.getElementById('hearts-canvas');
  const introScreen = document.getElementById('intro-screen');
  const revealScreen = document.getElementById('reveal-screen');
  const birthdayHeading = document.getElementById('birthday-heading');
  const revealBtn = document.getElementById('reveal-btn');
  const wishBtn = document.getElementById('wish-btn');
  const wishFeedback = document.getElementById('wish-feedback');
  const audioControls = document.getElementById('audio-controls');
  const muteAudioBtn = document.getElementById('mute-audio-btn');
  const replayAudioBtn = document.getElementById('replay-audio-btn');

  if (!canvas || !introScreen || !revealScreen || !revealBtn) {
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true });

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;

  let isRevealed = false;
  let isMuted = false;
  let wishIndex = 0;
  let wishSwapTimer = null;
  let lastArpeggioAt = 0;
  let lastChimeAt = 0;

  const WISH_MESSAGES = [
    'Ojalá todos tus deseos de hoy se cumplan muy pronto, Cari.',
    'Que nunca falten motivos para ver esa sonrisa tuya.',
    'Por muchísimos cumpleaños más celebrándote de cerca.',
    'Lo más bonito de este nuevo año apenas acaba de empezar.',
    'Un deseo más guardado en secreto solo para ti, Lucía.'
  ];

  /* ========================================================================
     Motor de Sonido Web Audio API (Cajita de música / Piano eléctrico suave)
     ======================================================================== */

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext || null;
  const hasWebAudio = typeof AudioContextCtor === 'function';

  let audioCtx = null;
  let masterGain = null;
  let wetDelayNode = null;

  function ensureAudioGraph() {
    if (!hasWebAudio) return false;

    try {
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(isMuted ? 0.0001 : 0.24, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);

        // Eco suave tipo sala cálida para dar aire a las notas
        wetDelayNode = audioCtx.createDelay(1.0);
        wetDelayNode.delayTime.setValueAtTime(0.32, audioCtx.currentTime);

        const wetFeedbackGain = audioCtx.createGain();
        wetFeedbackGain.gain.setValueAtTime(0.24, audioCtx.currentTime);

        const wetFilter = audioCtx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.setValueAtTime(2200, audioCtx.currentTime);

        const wetOutputGain = audioCtx.createGain();
        wetOutputGain.gain.setValueAtTime(0.28, audioCtx.currentTime);

        wetDelayNode.connect(wetFilter);
        wetFilter.connect(wetFeedbackGain);
        wetFeedbackGain.connect(wetDelayNode);
        wetFilter.connect(wetOutputGain);
        wetOutputGain.connect(masterGain);
      }

      // Maneja tanto 'suspended' como 'interrupted' en iOS Safari / WhatsApp WebView
      if (audioCtx.state !== 'running') {
        audioCtx.resume().catch(() => {});
      }

      return true;
    } catch {
      return false;
    }
  }

  function playMusicBoxNote(freq, startTime, duration, volume) {
    if (!audioCtx || !masterGain) return;

    try {
      const noteGain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, startTime);
      filter.frequency.exponentialRampToValueAtTime(1100, startTime + duration);

      // Cuerpo cálido (fundamental seno)
      const oscMain = audioCtx.createOscillator();
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, startTime);

      // Brillo delicado de cajita de música (octava superior muy suave)
      const oscBell = audioCtx.createOscillator();
      const bellGain = audioCtx.createGain();
      oscBell.type = 'triangle';
      oscBell.frequency.setValueAtTime(freq * 2, startTime);
      bellGain.gain.setValueAtTime(0.11, startTime);
      bellGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.45);

      // Envolvente suave sin clics
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(volume, startTime + 0.028);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      oscMain.connect(filter);
      oscBell.connect(bellGain);
      bellGain.connect(filter);
      filter.connect(noteGain);

      noteGain.connect(masterGain);
      if (wetDelayNode) {
        noteGain.connect(wetDelayNode);
      }

      oscMain.onended = () => {
        try {
          oscMain.disconnect();
          oscBell.disconnect();
          bellGain.disconnect();
          filter.disconnect();
          noteGain.disconnect();
        } catch {
          // Desconexión segura
        }
      };

      oscMain.start(startTime);
      oscBell.start(startTime);
      oscMain.stop(startTime + duration + 0.06);
      oscBell.stop(startTime + duration + 0.06);
    } catch {
      // Silencio seguro si el dispositivo limita voces simultáneas
    }
  }

  function playBirthdayArpeggio() {
    if (isMuted) return;
    const nowMs = performance.now();
    if (nowMs - lastArpeggioAt < 480) return;
    lastArpeggioAt = nowMs;

    if (!ensureAudioGraph() || !audioCtx) return;

    const now = audioCtx.currentTime + 0.04;

    // Acorde cálido Fmaj9 arpegiado con cadencia dulce y luminosa
    const notes = [
      { freq: 349.23, offset: 0.00, dur: 2.3, vol: 0.24 }, // F4
      { freq: 440.00, offset: 0.16, dur: 2.1, vol: 0.22 }, // A4
      { freq: 523.25, offset: 0.33, dur: 2.0, vol: 0.22 }, // C5
      { freq: 659.25, offset: 0.51, dur: 2.2, vol: 0.20 }, // E5
      { freq: 783.99, offset: 0.72, dur: 2.4, vol: 0.19 }, // G5
      { freq: 880.00, offset: 0.95, dur: 2.7, vol: 0.18 }, // A5
      { freq: 1046.50, offset: 1.24, dur: 3.1, vol: 0.16 } // C6
    ];

    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      playMusicBoxNote(n.freq, now + n.offset, n.dur, n.vol);
    }
  }

  function playWishChime() {
    if (isMuted) return;
    const nowMs = performance.now();
    if (nowMs - lastChimeAt < 240) return;
    lastChimeAt = nowMs;

    if (!ensureAudioGraph() || !audioCtx) return;

    const now = audioCtx.currentTime + 0.02;
    const chime = [
      { freq: 659.25, offset: 0.00, dur: 1.5, vol: 0.15 }, // E5
      { freq: 880.00, offset: 0.12, dur: 1.7, vol: 0.15 }, // A5
      { freq: 1174.66, offset: 0.26, dur: 2.1, vol: 0.13 } // D6
    ];

    for (let i = 0; i < chime.length; i += 1) {
      const n = chime[i];
      playMusicBoxNote(n.freq, now + n.offset, n.dur, n.vol);
    }
  }

  function setMuted(nextMuted) {
    isMuted = nextMuted;
    if (muteAudioBtn) {
      muteAudioBtn.setAttribute('aria-pressed', String(isMuted));
      muteAudioBtn.setAttribute(
        'aria-label',
        isMuted ? 'Activar sonido' : 'Silenciar sonido'
      );
    }

    if (audioCtx && masterGain) {
      try {
        masterGain.gain.setTargetAtTime(
          isMuted ? 0.0001 : 0.24,
          audioCtx.currentTime,
          0.04
        );
      } catch {
        // Ignorar si AudioContext no está listo
      }
    }
  }

  /* ========================================================================
     Motor Visual en HTML5 Canvas (Corazones Bézier + Micro-partículas)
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

  const HEART_PALETTE = [
    { fill: '#F7C6D9', rim: 'rgba(255, 255, 255, 0.72)', glow: 'rgba(247, 198, 217, 0.34)' },
    { fill: '#F2A6C2', rim: 'rgba(255, 253, 251, 0.65)', glow: 'rgba(242, 166, 194, 0.34)' },
    { fill: '#E285A8', rim: 'rgba(255, 253, 251, 0.56)', glow: 'rgba(226, 133, 168, 0.30)' },
    { fill: '#FFFDFB', rim: 'rgba(242, 166, 194, 0.60)', glow: 'rgba(255, 255, 255, 0.44)' },
    { fill: '#F3E8DD', rim: 'rgba(226, 133, 168, 0.44)', glow: 'rgba(247, 198, 217, 0.28)' }
  ];

  // Ráfaga dorada-rosada sutil para "Pedir un deseo" en armonía con crema, perla y rosa
  const WISH_PALETTE = [
    { fill: '#FFFDFB', rim: 'rgba(235, 199, 158, 0.78)', glow: 'rgba(245, 224, 196, 0.44)' },
    { fill: '#F5E4CE', rim: 'rgba(255, 255, 255, 0.82)', glow: 'rgba(247, 198, 217, 0.38)' },
    { fill: '#F7C6D9', rim: 'rgba(255, 255, 255, 0.80)', glow: 'rgba(247, 198, 217, 0.40)' },
    { fill: '#F2A6C2', rim: 'rgba(255, 253, 251, 0.76)', glow: 'rgba(242, 166, 194, 0.38)' },
    { fill: '#E285A8', rim: 'rgba(250, 246, 240, 0.76)', glow: 'rgba(226, 133, 168, 0.34)' }
  ];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function getMaxHearts() {
    return viewportW < 640 ? 115 : 165;
  }

  function getSparkleCount() {
    if (prefersReducedMotion) return 14;
    return viewportW < 640 ? 28 : 44;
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

    // Reposiciona proporcionalmente partículas al girar el móvil o redimensionar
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

    syncSparkles();
    if (prefersReducedMotion) {
      renderFrame(0);
    }
  }

  function createSparkle(randomY) {
    const isStar = Math.random() < 0.32;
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

  /**
   * Dibuja un corazón vectorial suave y orgánico con curvas cúbicas de Bézier
   * centrado visualmente en (0, 0) y escalado por `size`.
   */
  function drawBezierHeart(context, size, tone, depthLayer, alpha) {
    context.save();
    context.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Halo difuso para profundidad de campo sin el coste de ctx.filter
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
    context.bezierCurveTo(
      -s * 0.14, -s * 0.08,
      -s * 0.96, -s * 0.18,
      -s * 0.96, s * 0.34
    );
    context.bezierCurveTo(
      -s * 0.96, s * 0.86,
      -s * 0.32, s * 1.18,
      0, s * 1.46
    );
    context.bezierCurveTo(
      s * 0.32, s * 1.18,
      s * 0.96, s * 0.86,
      s * 0.96, s * 0.34
    );
    context.bezierCurveTo(
      s * 0.96, -s * 0.18,
      s * 0.14, -s * 0.08,
      0, s * 0.36
    );
    context.closePath();

    const grad = context.createLinearGradient(-s * 0.65, -s * 0.1, s * 0.65, s * 1.35);
    grad.addColorStop(0, '#FFFDFB');
    grad.addColorStop(0.26, tone.fill);
    grad.addColorStop(1, tone.fill);

    context.fillStyle = grad;
    context.fill();

    // Borde sutil translúcido para definición editorial
    context.lineWidth = depthLayer === 2 ? 1.15 : 0.85;
    context.strokeStyle = tone.rim;
    context.stroke();

    // Reflejo especular diminuto en el lóbulo izquierdo (en capas nítidas)
    if (depthLayer > 0 && s >= 8) {
      context.beginPath();
      context.ellipse(-s * 0.38, s * 0.32, s * 0.17, s * 0.09, -0.52, 0, Math.PI * 2);
      context.fillStyle = 'rgba(255, 255, 255, 0.42)';
      context.fill();
    }

    context.restore();
  }

  /**
   * Al llegar al tope de corazones activos, retira primero el corazón más
   * próximo a desvanecerse para evitar desapariciones bruscas en pantalla.
   */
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

  /**
   * Crea un corazón flotante orgánico que asciende desde la parte inferior.
   */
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

  /**
   * Dispara una ráfaga elegante de corazones desde (x, y).
   */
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
        maxRadius: count > 20 ? 150 : 68,
        alpha: count > 20 ? 0.52 : 0.38,
        age: 0,
        duration: count > 20 ? 0.85 : 0.58,
        color: palette === WISH_PALETTE ? 'rgba(245, 228, 206, 0.9)' : 'rgba(242, 166, 194, 0.85)'
      });
    }

    const effectiveCount = prefersReducedMotion ? Math.min(count, 7) : count;

    for (let i = 0; i < effectiveCount; i += 1) {
      const spreadAngle = (Math.PI * 2 * i) / effectiveCount + rand(-0.28, 0.28);
      const speed = prefersReducedMotion
        ? rand(18, 42)
        : rand(speedMin, speedMax);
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

    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = sp.color;
    context.translate(sp.x, sp.y);

    if (sp.isStar) {
      const r = sp.radius;
      const inner = r * 0.28;
      context.beginPath();
      context.moveTo(0, -r);
      context.quadraticCurveTo(inner, -inner, r, 0);
      context.quadraticCurveTo(inner, inner, 0, r);
      context.quadraticCurveTo(-inner, inner, -r, 0);
      context.quadraticCurveTo(-inner, -inner, 0, -r);
      context.closePath();
      context.fill();
    } else {
      context.beginPath();
      context.arc(0, 0, sp.radius, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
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

    // 2. Ondas perladas expansivas al tocar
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

    // 3. Generación continua y serena de corazones tras la revelación
    if (isRevealed && !prefersReducedMotion) {
      ambientHeartTimer += dt;
      const spawnInterval = viewportW < 640 ? 0.56 : 0.42;
      if (ambientHeartTimer >= spawnInterval) {
        ambientHeartTimer = 0;
        spawnAmbientHeart(false);
      }
    }

    // 4. Física y renderizado de corazones (ordenados por capa de profundidad)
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

        // Cálculo de entrada y salida suave de opacidad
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

  function animationLoop(timestamp) {
    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }
    const dt = Math.min((timestamp - lastFrameTime) * 0.001, 0.05);
    lastFrameTime = timestamp;

    updateAndDraw(dt, timestamp * 0.001);

    // En modo reduced-motion, detenemos el bucle una vez terminadas ráfagas y ondas
    const hasActiveBurst = hearts.some((h) => h.kind === 'burst') || ripples.length > 0;
    if (prefersReducedMotion && !hasActiveBurst) {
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
     Secuencia Cinematográfica de Revelación (Fase 1 -> Fase 2)
     ======================================================================== */

  function revealAudioControls() {
    if (!audioControls || !hasWebAudio) return;

    audioControls.hidden = false;
    audioControls.setAttribute('aria-hidden', 'false');
    if (muteAudioBtn) muteAudioBtn.disabled = false;
    if (replayAudioBtn) replayAudioBtn.disabled = false;

    void audioControls.offsetWidth;
    window.requestAnimationFrame(() => {
      audioControls.classList.add('is-visible');
    });
  }

  function triggerReveal() {
    if (isRevealed) return;
    isRevealed = true;
    revealBtn.disabled = true;

    // 1. Punto exacto del botón protagonista
    const rect = revealBtn.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    // 2. Melodía suave en Web Audio API (desbloqueada en el gesto del usuario)
    playBirthdayArpeggio();

    // 3. Explosión inicial elegante desde el centro del botón
    const burstCount = viewportW < 640 ? 40 : 54;
    spawnHeartBurst(originX, originY, {
      count: burstCount,
      speedMin: 110,
      speedMax: viewportW < 640 ? 320 : 410,
      sizeMin: 8,
      sizeMax: 21,
      palette: HEART_PALETTE,
      withRipple: true,
      upwardBias: -105
    });

    // Sembrar corazones serenos en el arranque
    const initialAmbient = prefersReducedMotion ? 10 : 8;
    for (let i = 0; i < initialAmbient; i += 1) {
      spawnAmbientHeart(prefersReducedMotion);
    }
    ensureLoopRunning();

    // 4. Transición cinematográfica de salida de Fase 1 (superpuesta en grid-area 1/1)
    introScreen.classList.add('is-leaving');
    introScreen.setAttribute('aria-hidden', 'true');

    const revealDelay = prefersReducedMotion ? 180 : 420;
    const hideIntroDelay = prefersReducedMotion ? 360 : 740;

    window.setTimeout(() => {
      introScreen.hidden = true;
    }, hideIntroDelay);

    // 5. Aparición escalonada de la tarjeta editorial + controles de audio
    window.setTimeout(() => {
      revealScreen.hidden = false;
      revealScreen.setAttribute('aria-hidden', 'false');

      // Reflow + doble rAF para garantizar que Safari y Firefox disparen la transición
      void revealScreen.offsetWidth;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          revealScreen.classList.add('is-visible');
          revealAudioControls();
          if (birthdayHeading) {
            birthdayHeading.focus({ preventScroll: true });
          }
        });
      });
    }, revealDelay);
  }

  /* ========================================================================
     Interacción "Pedir un deseo" y Ráfagas al Tocar la Pantalla
     ======================================================================== */

  function handleWishClick() {
    if (!wishBtn || !wishFeedback) return;

    const rect = wishBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    spawnHeartBurst(x, y, {
      count: viewportW < 640 ? 18 : 26,
      speedMin: 95,
      speedMax: 270,
      sizeMin: 7.5,
      sizeMax: 17.5,
      palette: WISH_PALETTE,
      withRipple: true,
      upwardBias: -95
    });
    ensureLoopRunning();
    playWishChime();

    const nextText = WISH_MESSAGES[wishIndex % WISH_MESSAGES.length];
    wishIndex += 1;

    if (wishSwapTimer) {
      window.clearTimeout(wishSwapTimer);
    }

    if (wishFeedback.classList.contains('is-shown') && !prefersReducedMotion) {
      wishFeedback.classList.remove('is-shown');
      wishSwapTimer = window.setTimeout(() => {
        wishFeedback.textContent = nextText;
        wishFeedback.classList.add('is-shown');
      }, 220);
    } else {
      wishFeedback.textContent = nextText;
      wishFeedback.classList.add('is-shown');
    }
  }

  function isButtonTarget(target) {
    return target instanceof Element && Boolean(target.closest('button'));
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
    if (!isRevealed) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (isButtonTarget(event.target)) return;

    spawnTapBurstAt(event.clientX, event.clientY);
  }

  let lastTouchTimestamp = 0;
  function handleScreenTouchStart(event) {
    if (!isRevealed || !event.touches || event.touches.length === 0) return;
    if (isButtonTarget(event.target)) return;

    lastTouchTimestamp = performance.now();
    const touch = event.touches[0];
    spawnTapBurstAt(touch.clientX, touch.clientY);
  }

  function handleScreenMouseDown(event) {
    if (!isRevealed || event.button !== 0) return;
    if (performance.now() - lastTouchTimestamp < 600) return;
    if (isButtonTarget(event.target)) return;

    spawnTapBurstAt(event.clientX, event.clientY);
  }

  /* ========================================================================
     Eventos y ciclo de vida
     ======================================================================== */

  revealBtn.addEventListener('click', triggerReveal);

  if (wishBtn) {
    wishBtn.addEventListener('click', handleWishClick);
  }

  if (muteAudioBtn) {
    muteAudioBtn.addEventListener('click', () => {
      setMuted(!isMuted);
      if (!isMuted) {
        ensureAudioGraph();
      }
    });
  }

  if (replayAudioBtn) {
    replayAudioBtn.addEventListener('click', () => {
      if (isMuted) {
        setMuted(false);
      }
      playBirthdayArpeggio();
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
    } else if (!prefersReducedMotion) {
      ensureLoopRunning();
    }
  });

  function handleReducedMotionChange(event) {
    prefersReducedMotion = event.matches;
    syncSparkles();
    if (prefersReducedMotion) {
      ripples.length = 0;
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
