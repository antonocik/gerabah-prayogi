/* Dry leaves drifting through the hero on a slow wind.
   Canvas, not DOM: each leaf needs a rotation, a tumble, and a sway that changes
   every frame. One canvas costs one paint per frame and never touches the layout
   tree. Motion stops when the hero leaves the viewport, when the tab is hidden,
   and altogether for visitors who ask for reduced motion. */
window.LEAVES = (function () {
  /* dry-leaf browns and olives, each with the shadow tone it folds into */
  const TONES = [
    ['#B07B3E', '#6E431A'],
    ['#8F5A2A', '#553111'],
    ['#7C7642', '#464427'],
    ['#A1662F', '#5E3512'],
    ['#6C4A25', '#3E2A11'],
    ['#9A6B34', '#5C3C16'],
  ];

  const STEPS = 16;

  let canvas = null;
  let ctx = null;
  let leaves = [];
  let raf = 0;
  let w = 0;
  let h = 0;
  let last = 0;
  let clock = 0;
  let running = false;
  let onScreen = true;
  let observer = null;
  let watcher = null;
  let density = 1;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- leaf ---------- */

  /* Width runs from nothing at the tip to nothing at the base, so the outline
     comes out pointed at both ends the way a dried leaf does. `bend` pulls the
     blade sideways, which is what keeps it from looking like a paper cut-out. */
  const widthAt = (t, wid, bend) =>
    wid * Math.sin(Math.PI * Math.pow(t, 0.82)) * (1 - 0.18 * t) + bend * Math.sin(Math.PI * t);

  function blade(len, wid, bend) {
    const half = len / 2;
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i += 1) {
      const t = i / STEPS;
      const y = -half + t * len;
      const x = widthAt(t, wid, bend);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = STEPS; i >= 0; i -= 1) {
      const t = i / STEPS;
      const y = -half + t * len;
      ctx.lineTo(-widthAt(t, wid, bend) + 2 * bend * Math.sin(Math.PI * t), y);
    }
    ctx.closePath();
  }

  function midrib(len, bend) {
    const half = len / 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      const y = -half * 0.92 + t * len * 0.96;
      const x = bend * Math.sin(Math.PI * t);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function veins(len, wid, bend) {
    const half = len / 2;
    for (let i = 1; i <= 3; i += 1) {
      const t = 0.18 + i * 0.2;
      const y = -half + t * len;
      const x = bend * Math.sin(Math.PI * t);
      const reach = wid * Math.sin(Math.PI * Math.pow(t, 0.82)) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + reach, y + len * 0.1);
      ctx.moveTo(x, y);
      ctx.lineTo(x - reach, y + len * 0.1);
      ctx.stroke();
    }
  }

  function stem(len, bend) {
    const half = len / 2;
    ctx.beginPath();
    ctx.moveTo(0, half * 0.96);
    ctx.lineTo(bend * 0.3, half + len * 0.13);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  function draw(l) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.rot);
    /* the blade never quite disappears edge-on: a real leaf tumbles, it does not
       turn into a knife */
    ctx.scale(0.36 + 0.64 * Math.abs(Math.cos(l.flip)) * l.depth, l.depth);
    ctx.globalAlpha = l.alpha;

    blade(l.len, l.wid, l.bend);
    ctx.fillStyle = l.tone;
    ctx.fill();

    /* shade one side of the blade: a leaf that falls edge-on still has a fold,
       and the fold is what stops it reading as a flat petal */
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = l.alpha * 0.34;
    ctx.fillStyle = l.dark;
    ctx.fillRect(l.wid * 0.1, -l.len, l.wid * 1.6, l.len * 2);
    ctx.restore();

    ctx.globalAlpha = l.alpha;
    ctx.strokeStyle = 'rgba(48, 26, 10, 0.32)';
    ctx.lineWidth = 0.7;
    blade(l.len, l.wid, l.bend);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(40, 22, 8, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = l.alpha * 0.62;
    midrib(l.len, l.bend);

    if (l.len > 30) {
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = l.alpha * 0.38;
      veins(l.len, l.wid, l.bend);
    }

    ctx.globalAlpha = l.alpha * 0.75;
    stem(l.len, l.bend);

    ctx.restore();
  }

  /* ---------- simulation ---------- */

  function spawn(l, fresh) {
    l.depth = rand(0.5, 1.15);
    l.len = rand(34, 62) * l.depth;
    l.wid = l.len * rand(0.21, 0.31);
    l.bend = l.len * rand(-0.09, 0.09);
    l.x = rand(-20, w + 20);
    l.y = fresh ? rand(-h * 0.4, h) : rand(-h * 0.4, -l.len);
    l.fall = rand(13, 28) * l.depth;
    l.swayAmp = rand(10, 28);
    l.swayFreq = rand(0.25, 0.7);
    l.phase = rand(0, Math.PI * 2);
    l.rot = rand(0, Math.PI * 2);
    l.spin = rand(-0.4, 0.4);
    l.flip = rand(0, Math.PI * 2);
    l.flipSpeed = rand(0.35, 1.1);
    l.alpha = rand(0.52, 0.92) * (0.62 + l.depth * 0.38);
    const tone = TONES[(Math.random() * TONES.length) | 0];
    l.tone = tone[0];
    l.dark = tone[1];
    l.baseX = l.x;
    return l;
  }

  function build() {
    /* a still frame needs more leaves than a moving one to register at all,
       and a short band at the top of an inner page needs fewer than the hero */
    const perBand = parseFloat(canvas && canvas.dataset.leavesDensity) || 1;
    /* a phone shows a narrow but very tall hero, so height counts too */
    const vertical = Math.min(1.7, Math.max(1, h / 700));
    const base = Math.min(26, Math.max(9, Math.round((w / 72) * perBand * vertical)));
    const count = Math.round(base * density);
    leaves = [];
    for (let i = 0; i < count; i += 1) leaves.push(spawn({}, true));
  }

  function resize() {
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    const prevW = w;
    const prevH = h;
    w = box.width;
    h = box.height;
    if (!w || !h) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.round(w * dpr);
    const pxH = Math.round(h * dpr);
    /* assigning width or height wipes the canvas, so only do it when the box
       really changed and always repaint afterwards if nothing else will */
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* the hero grows once the web font and the vessels settle, so leaves placed
       against the first, cramped box have to be dealt again */
    const grew = Math.abs(h - prevH) > prevH * 0.15 || Math.abs(w - prevW) > prevW * 0.15;
    if (!leaves.length || grew) build();
    if (!running) still();
  }

  function step(dt) {
    /* a lazy gust, so the drift is never quite the same twice */
    const wind = Math.sin(clock * 0.17) * 16 + Math.sin(clock * 0.05 + 1.3) * 9;

    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < leaves.length; i += 1) {
      const l = leaves[i];
      l.y += l.fall * dt;
      l.phase += l.swayFreq * dt;
      l.rot += l.spin * dt;
      l.flip += l.flipSpeed * dt;
      l.x = l.baseX + Math.sin(l.phase) * l.swayAmp + wind * (0.4 + l.depth * 0.8);

      if (l.y - l.len > h || l.x < -80 || l.x > w + 80) spawn(l, false);

      draw(l);
    }
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;
    step(dt);
    raf = window.requestAnimationFrame(frame);
  }

  function play() {
    if (running || !ctx) return;
    running = true;
    last = 0;
    raf = window.requestAnimationFrame(frame);
  }

  function pause() {
    running = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function still() {
    ctx.clearRect(0, 0, w, h);
    leaves.forEach(draw);
  }

  /* ---------- mount ---------- */

  function mount(root) {
    const el = (root || document).querySelector('[data-leaves]');
    if (!el) {
      teardown();
      return;
    }
    const same = el === canvas;
    if (same) pause();
    else {
      teardown();
      canvas = el;
      ctx = canvas.getContext('2d');
      if (!ctx) return;
    }

    density = reduceMotion.matches ? 1.5 : 1;
    leaves = [];
    resize();

    /* observed in every mode: the hero changes height as fonts and vessels
       settle, and a still frame has to be re-dealt at the final size */
    if (!observer && 'ResizeObserver' in window) {
      observer = new ResizeObserver(() => resize());
      observer.observe(canvas);
    }

    if (reduceMotion.matches) {
      if (!running) still();
      return;
    }

    if ('IntersectionObserver' in window) {
      onScreen = false;
      watcher = new IntersectionObserver(
        (entries) => {
          onScreen = entries[0].isIntersecting;
          if (onScreen && !document.hidden) play();
          else pause();
        },
        { rootMargin: '120px' }
      );
      watcher.observe(canvas);
    }

    play();
  }

  function teardown() {
    pause();
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (watcher) {
      watcher.disconnect();
      watcher = null;
    }
    canvas = null;
    ctx = null;
    leaves = [];
  }

  document.addEventListener('visibilitychange', () => {
    if (!canvas || reduceMotion.matches) return;
    if (document.hidden) pause();
    else if (onScreen) play();
  });

  window.addEventListener('resize', () => {
    if (!canvas) return;
    resize();
  });

  function onMotionChange() {
    if (!canvas) return;
    const host = canvas.parentNode;
    if (host) mount(host);
  }

  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onMotionChange);
  else if (reduceMotion.addListener) reduceMotion.addListener(onMotionChange);

  return { mount, teardown };
})();
