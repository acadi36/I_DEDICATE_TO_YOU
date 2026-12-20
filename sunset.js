/* ============================================================
   ESCENARIO DE ATARDECER REALISTA Y DINÁMICO (Canvas 2D)
   Evoluciona suavemente según el progreso de la canción (0 -> 1)
   y mantiene movimiento continuo de nubes, agua, estrellas y aves.
   ============================================================ */
window.createDynamicSunset = function createDynamicSunset(canvas, options = {}) {
  if (!canvas || !canvas.getContext) {
    return { setProgress() {} };
  }

  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const theme = options.theme || 'calido-pastel';

  let width = 0;
  let height = 0;
  let dpr = 1;
  let targetProgress = 0.25;
  let smoothProgress = 0.25;
  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  // Paletas por tema (inicio = hora dorada, fin = crepúsculo)
  const PALETTES = {
    'calido-pastel': {
      skyTopStart: [110, 128, 178],
      skyTopEnd: [36, 32, 68],
      skyMidStart: [232, 166, 152],
      skyMidEnd: [148, 86, 124],
      skyLowStart: [255, 214, 172],
      skyLowEnd: [236, 142, 118],
      sunCore: [255, 248, 224],
      sunRim: [255, 178, 116],
      cloudLit: [255, 216, 186],
      cloudShade: [116, 78, 108],
      waterTop: [120, 74, 102],
      waterBot: [44, 28, 52],
      mountain1: [76, 48, 72],
      mountain2: [44, 28, 48],
    },
    'oscuro-neon': {
      skyTopStart: [46, 38, 92],
      skyTopEnd: [14, 12, 34],
      skyMidStart: [158, 62, 134],
      skyMidEnd: [72, 34, 96],
      skyLowStart: [255, 122, 156],
      skyLowEnd: [198, 72, 128],
      sunCore: [255, 236, 242],
      sunRim: [255, 92, 168],
      cloudLit: [255, 168, 204],
      cloudShade: [54, 28, 78],
      waterTop: [96, 38, 88],
      waterBot: [18, 12, 36],
      mountain1: [44, 22, 62],
      mountain2: [18, 10, 32],
    },
    polaroid: {
      skyTopStart: [126, 136, 148],
      skyTopEnd: [58, 56, 66],
      skyMidStart: [212, 176, 152],
      skyMidEnd: [134, 106, 102],
      skyLowStart: [246, 222, 194],
      skyLowEnd: [204, 152, 124],
      sunCore: [255, 246, 226],
      sunRim: [232, 184, 142],
      cloudLit: [248, 226, 204],
      cloudShade: [110, 96, 94],
      waterTop: [108, 92, 90],
      waterBot: [48, 40, 44],
      mountain1: [78, 68, 66],
      mountain2: [44, 38, 40],
    },
  };

  const P = PALETTES[theme] || PALETTES['calido-pastel'];

  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpColor = (c1, c2, t, alpha = 1) =>
    `rgba(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(
      lerp(c1[1], c2[1], t)
    )}, ${Math.round(lerp(c1[2], c2[2], t))}, ${alpha})`;

  // Estrellas
  const stars = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.48,
    r: 0.6 + Math.random() * 1.15,
    phase: Math.random() * Math.PI * 2,
    speed: 1.1 + Math.random() * 1.6,
  }));

  // Nubes en capas
  const clouds = Array.from({ length: 7 }, (_, i) => ({
    x: (i / 7) * 1.25 - 0.12,
    y: 0.16 + (i % 4) * 0.085 + Math.random() * 0.03,
    w: 0.22 + Math.random() * 0.18,
    h: 0.032 + Math.random() * 0.025,
    speed: 0.0045 + Math.random() * 0.0055,
    puffs: 3 + (i % 3),
    opacity: 0.34 + Math.random() * 0.24,
  }));

  // Aves lejanas
  const birds = Array.from({ length: 3 }, (_, i) => ({
    x: -0.15 - i * 0.18,
    y: 0.28 + i * 0.055,
    speed: 0.018 + i * 0.004,
    scale: 0.75 + i * 0.15,
    flapPhase: i * 1.7,
  }));

  // Brillos del agua (generados deterministamente)
  const ripples = Array.from({ length: 28 }, (_, i) => ({
    depth: i / 28,
    offset: (Math.random() - 0.5) * 0.65,
    phase: Math.random() * Math.PI * 2,
    speed: 1.2 + Math.random() * 1.5,
  }));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSky(t) {
    const horizonY = height * 0.68;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, lerpColor(P.skyTopStart, P.skyTopEnd, t));
    skyGrad.addColorStop(0.56, lerpColor(P.skyMidStart, P.skyMidEnd, t));
    skyGrad.addColorStop(1, lerpColor(P.skyLowStart, P.skyLowEnd, t));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 2);
    return horizonY;
  }

  function drawStars(t) {
    const visibility = Math.max(0, Math.min(1, (t - 0.18) / 0.65));
    if (visibility <= 0.01) return;
    for (const s of stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(elapsed * s.speed + s.phase);
      const alpha = visibility * twinkle * 0.78;
      ctx.fillStyle = `rgba(255, 248, 236, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSun(t, horizonY) {
    const sunX = width * 0.5;
    // El sol desciende suavemente hacia el horizonte
    const sunY = lerp(height * 0.48, horizonY - 2, t);
    const sunRadius = Math.max(22, Math.min(width, height) * 0.105);

    // Halo atmosférico amplio
    const halo = ctx.createRadialGradient(
      sunX,
      sunY,
      sunRadius * 0.3,
      sunX,
      sunY,
      sunRadius * 4.2
    );
    halo.addColorStop(0, lerpColor(P.sunCore, P.sunRim, t * 0.35, 0.55));
    halo.addColorStop(0.35, lerpColor(P.sunRim, P.skyLowEnd, t, 0.28));
    halo.addColorStop(1, 'rgba(255, 160, 120, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius * 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Disco solar con recorte sutil en el horizonte
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, horizonY);
    ctx.clip();

    const disc = ctx.createRadialGradient(
      sunX,
      sunY - sunRadius * 0.15,
      sunRadius * 0.1,
      sunX,
      sunY,
      sunRadius
    );
    disc.addColorStop(0, lerpColor(P.sunCore, P.sunRim, t * 0.25, 0.98));
    disc.addColorStop(1, lerpColor(P.sunRim, P.skyLowEnd, t * 0.4, 0.85));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return { sunX, sunY, sunRadius };
  }

  function drawClouds(dt, t) {
    for (const c of clouds) {
      if (!reducedMotion) {
        c.x += c.speed * dt;
        if (c.x - c.w > 1.15) c.x = -c.w - 0.1;
      }

      const cx = c.x * width;
      const cy = c.y * height;
      const cw = c.w * width;
      const ch = c.h * height;

      // Parte superior sombreada
      ctx.save();
      const grad = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch * 0.8);
      grad.addColorStop(0, lerpColor(P.cloudShade, P.skyTopEnd, t * 0.4, c.opacity * 0.65));
      grad.addColorStop(0.65, lerpColor(P.cloudShade, P.skyMidEnd, t * 0.35, c.opacity * 0.52));
      grad.addColorStop(1, lerpColor(P.cloudLit, P.sunRim, t * 0.35, c.opacity * 0.85));
      ctx.fillStyle = grad;

      ctx.beginPath();
      for (let i = 0; i < c.puffs; i++) {
        const px = cx + (i - (c.puffs - 1) / 2) * (cw * 0.34);
        const py = cy + Math.sin(i * 1.4) * (ch * 0.22);
        const rx = cw * (0.28 + (i === 1 ? 0.1 : 0));
        const ry = ch * (0.72 + (i === 1 ? 0.22 : 0));
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMountains(horizonY, t) {
    // Cordillera lejana
    ctx.fillStyle = lerpColor(P.mountain1, P.mountain2, t * 0.45, 0.72);
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 1);
    ctx.bezierCurveTo(width * 0.18, horizonY - 26, width * 0.32, horizonY - 12, width * 0.5, horizonY - 18);
    ctx.bezierCurveTo(width * 0.68, horizonY - 24, width * 0.84, horizonY - 34, width, horizonY - 10);
    ctx.lineTo(width, horizonY + 1);
    ctx.closePath();
    ctx.fill();

    // Laderas laterales más cercanas (dejan abierto el reflejo del sol)
    ctx.fillStyle = lerpColor(P.mountain2, [16, 10, 22], t * 0.35, 0.92);
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 1);
    ctx.quadraticCurveTo(width * 0.16, horizonY - 28, width * 0.34, horizonY + 1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(width, horizonY + 1);
    ctx.quadraticCurveTo(width * 0.82, horizonY - 32, width * 0.66, horizonY + 1);
    ctx.closePath();
    ctx.fill();
  }

  function drawWater(horizonY, sunX, sunRadius, t) {
    const waterH = height - horizonY;
    const grad = ctx.createLinearGradient(0, horizonY, 0, height);
    grad.addColorStop(0, lerpColor(P.skyLowStart, P.waterTop, 0.52 + t * 0.25));
    grad.addColorStop(0.28, lerpColor(P.waterTop, P.waterBot, t * 0.35));
    grad.addColorStop(1, lerpColor(P.waterBot, [14, 10, 22], t * 0.45));
    ctx.fillStyle = grad;
    ctx.fillRect(0, horizonY, width, waterH + 2);

    // Línea brillante del horizonte
    ctx.fillStyle = lerpColor(P.sunCore, P.sunRim, t * 0.5, 0.32);
    ctx.fillRect(0, horizonY, width, 1.2);

    // Reflejo solar ondulante
    for (const r of ripples) {
      const y = horizonY + 4 + r.depth * (waterH - 8);
      const wave = reducedMotion
        ? 0
        : Math.sin(elapsed * r.speed + r.phase) * (6 + r.depth * 14);
      const spread = (sunRadius * (0.45 + r.depth * 2.1)) + Math.abs(r.offset) * 18;
      const x = sunX + r.offset * spread * 0.55 + wave;
      const lineW = Math.max(8, spread * (0.38 + 0.35 * (1 - r.depth)));
      const lineH = 1.1 + r.depth * 1.9;
      const alpha = (0.45 - r.depth * 0.28) * (0.7 + 0.3 * Math.sin(elapsed * 2 + r.phase));

      ctx.fillStyle = lerpColor(P.sunCore, P.sunRim, r.depth * 0.65, Math.max(0.06, alpha));
      ctx.fillRect(x - lineW / 2, y, lineW, lineH);
    }
  }

  function drawBirds(dt, t) {
    const birdAlpha = Math.max(0.18, 0.58 - t * 0.38);
    ctx.strokeStyle = `rgba(38, 22, 34, ${birdAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';

    for (const b of birds) {
      if (!reducedMotion) {
        b.x += b.speed * dt;
        if (b.x > 1.18) {
          b.x = -0.15;
          b.y = 0.24 + Math.random() * 0.16;
        }
      }
      const bx = b.x * width;
      const by = b.y * height + Math.sin(elapsed * 1.5 + b.flapPhase) * 3;
      const flap = reducedMotion ? 2 : Math.sin(elapsed * 6.5 + b.flapPhase) * 3.2;
      const wing = 6.5 * b.scale;

      ctx.beginPath();
      ctx.moveTo(bx - wing, by + flap);
      ctx.quadraticCurveTo(bx - wing * 0.4, by - 3.5 * b.scale, bx, by);
      ctx.quadraticCurveTo(bx + wing * 0.4, by - 3.5 * b.scale, bx + wing, by + flap);
      ctx.stroke();
    }
  }

  function render(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    // Suaviza la transición del progreso; si no hay audio reproduciendo, respira suavemente
    smoothProgress = lerp(smoothProgress, targetProgress, dt * 1.8);
    const breath = reducedMotion ? 0 : Math.sin(elapsed * 0.14) * 0.06;
    const t = Math.max(0, Math.min(1, smoothProgress + breath));

    if (width > 0 && height > 0) {
      ctx.clearRect(0, 0, width, height);
      const horizonY = drawSky(t);
      drawStars(t);
      const { sunX, sunRadius } = drawSun(t, horizonY);
      drawClouds(dt, t);
      drawMountains(horizonY, t);
      drawWater(horizonY, sunX, sunRadius, t);
      drawBirds(dt, t);
    }

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(render);
    }
  }

  resize();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) render(performance.now());
    });
    ro.observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  render(performance.now());

  return {
    setProgress(progress) {
      if (Number.isFinite(progress)) {
        targetProgress = Math.max(0, Math.min(1, progress));
        if (reducedMotion) {
          smoothProgress = targetProgress;
          render(performance.now());
        }
      }
    },
    destroy() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    },
  };
};
