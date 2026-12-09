// Hero slider: two slides, one GSAP timeline per transition.
// Only transform and opacity are animated. Idle floating is CSS on inner wrappers.
(() => {
  const root = document.querySelector('.hs');
  if (!root) return;

  const slides = [...root.querySelectorAll('.hs-slide')];
  const N = slides.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const AUTOPLAY = 6;

  const COPY = [
    { id: 'mix', accent: '#CDB4F0', chips: ['<b>9</b><span>Powerful Millets</span>', '<span>Rich in Protein &amp; Fiber</span>'] },
    { id: 'yum', accent: '#FFD9A0', chips: ['<span>Source of Protein</span>', '<span>Rich in Fiber &amp; Natural</span>'] },
  ];
  const card = root.querySelector('.hs-card-text');
  const addBtn = root.querySelector('.hs-add');
  const bar = root.querySelector('.hs-prog i');

  const parts = slides.map((el) => ({
    el,
    bg: el.querySelector('.hs-bg'),
    glow: el.querySelector('.hs-glow'),
    head: el.querySelector('.hs-head'),
    splash: el.querySelector('.hs-splash'),
    box: el.querySelector('.hs-box'),
    items: [...el.querySelectorAll('.hs-item')],
    pars: [...el.querySelectorAll('.hs-par')],
  }));
  const rot = (it) => parseFloat(it.dataset.rot) || 0;
  const BOX_ROT = -8;

  // resting pose of one slide
  const rest = (p) => {
    gsap.set([p.bg, p.glow], { opacity: 1, scale: 1 });
    gsap.set(p.head, { x: 0 });
    gsap.set(p.splash, { scale: 1, rotation: 0, opacity: 1 });
    gsap.set(p.box, { x: 0, y: 0, scale: 1, rotation: BOX_ROT, opacity: 1 });
    p.items.forEach((it) => gsap.set(it, { x: 0, y: 0, rotation: rot(it), scale: 1, opacity: 1 }));
  };

  let cur = 0, busy = false, queued = null, ready = false;
  parts.forEach((p, i) => { rest(p); gsap.set(p.el, { zIndex: i === cur ? 2 : 1, autoAlpha: i === cur ? 1 : 0 }); });
  document.documentElement.classList.add('hs-ready'); // from here JS owns slide visibility
  root.style.setProperty('--accent', COPY[0].accent);

  const setCopy = (i) => {
    card.innerHTML = COPY[i].chips.map((c) => `<div class="hs-chip">${c}</div>`).join('');
    addBtn.dataset.add = COPY[i].id;
    const peek = root.querySelector('.hs-peek'); if (peek) peek.setAttribute('href', i === 1 ? '#happi-yum' : '#happi-mix');
  };

  /* ---------- autoplay with a thin progress line ---------- */
  let prog, hover = false, onScreen = true, dragging = false;
  const wantPlay = () => ready && onScreen && !dragging && !document.hidden && !busy;
  const sync = () => {
    syncVid();
    if (!prog) return;
    wantPlay() ? prog.resume() : prog.pause();
  };
  const startProgress = () => {
    prog?.kill();
    gsap.set(bar, { scaleX: 0 });
    prog = gsap.to(bar, { scaleX: 1, duration: AUTOPLAY, ease: 'none', onComplete: () => go(1) });
    sync();
  };

  /* ---------- video mode: landscape desktop, pre-rendered clips drive the slides ----------
     Four <video>s stay loaded and are swapped on clip boundaries (no loading gap):
     mix-idle, yum-idle (loops) and mix-to-yum, yum-to-mix (play once). Each transition ends on the
     frame its idle loop starts from. If anything fails, html.hs-vid-off brings the layered slides back. */
  const VQ = matchMedia('(min-width: 900px) and (min-aspect-ratio: 5/4)');
  const saveData = !!navigator.connection?.saveData;
  const CLIPS = 'assets/hero/clips/';
  const vidWrap = root.querySelector('.hs-vid');
  const VIDEO_ON = false; // video clips disabled: layered slider is the hero
  let vid = null, vidState = (saveData || !VIDEO_ON) ? 'failed' : 'idle'; // idle | loading | ok | failed
  if (saveData || !VIDEO_ON) document.documentElement.classList.add('hs-vid-off');
  const videoWanted = () => vidWrap && vidState !== 'failed' && VQ.matches && !reduce.matches;
  const useVideo = () => !!vid && vidState === 'ok' && VQ.matches && !reduce.matches;

  // The clips carry a baked-in navbar (top ~9%) and bottom card/arrows (below ~84%). Scale the clip so
  // that band sits just outside the hero, whatever the window's shape (object-position y is 40%).
  const fitVideo = () => {
    if (!vidWrap) return;
    const W = vidWrap.clientWidth, H = vidWrap.clientHeight;
    if (!W || !H) return;
    const ch = 720 * Math.max(W / 1280, H / 720);
    const top = (H - ch) * 0.4;
    const s = Math.max(1, H / (0.75 * ch));
    const oy = s > 1 ? (top + 0.09 * ch) * s / (s - 1) : H / 2;
    vidWrap.style.setProperty('--vz', s.toFixed(4));
    vidWrap.style.setProperty('--vo', `${oy.toFixed(1)}px`);
  };
  if (vidWrap) { fitVideo(); new ResizeObserver(fitVideo).observe(vidWrap); }

  const syncLayered = (i) => parts.forEach((p, k) => { rest(p); gsap.set(p.el, { zIndex: k === i ? 2 : 1, autoAlpha: k === i ? 1 : 0 }); });

  function syncVid() {
    if (!useVideo() || !vid.active) return;
    const on = onScreen && !document.hidden;
    if (on) vid.active.play().catch(() => {}); else vid.active.pause();
  }

  const stopAll = () => vid?.all.forEach((v) => { v.pause(); v.classList.remove('on', 'top'); });
  function showIdle(id, restart = true) {
    const el = vid.idle[id];
    vid.all.forEach((v) => { if (v !== el) { v.classList.remove('top'); } });
    if (restart) el.currentTime = 0;
    el.classList.add('on', 'top');
    vid.active = el;
    vidWrap.dataset.cur = id;
    return el;
  }

  function videoFail() {
    if (vidState === 'failed') return;
    vidState = 'failed';
    document.documentElement.classList.add('hs-vid-off');
    stopAll();
    syncLayered(cur);
    setCopy(cur);
    root.style.setProperty('--accent', COPY[cur].accent);
  }

  function applyMode() {
    if (!vid || vidState !== 'ok') return;
    if (useVideo()) { stopAll(); showIdle(COPY[cur].id); syncVid(); }
    else stopAll();
    syncLayered(cur);
  }

  function initVideo() {
    if (!videoWanted() || vidState !== 'idle') return Promise.resolve();
    vidState = 'loading';
    const make = (name, loop) => {
      const v = document.createElement('video');
      v.muted = v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.loop = loop; v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1;
      v.setAttribute('aria-hidden', 'true');
      v.src = `${CLIPS}${name}.mp4`;
      vidWrap.appendChild(v);
      return v;
    };
    const idle = { mix: make('mix-idle', true), yum: make('yum-idle', true) };
    const tr = { 'mix-to-yum': make('mix-to-yum', false), 'yum-to-mix': make('yum-to-mix', false) };
    const all = [...Object.values(idle), ...Object.values(tr)];
    return new Promise((resolve) => {
      let left = all.length, over = false;
      const timer = setTimeout(() => { over = true; videoFail(); resolve(); }, 10000);
      all.forEach((v) => {
        const one = () => { if (over) return; v.removeEventListener('loadeddata', one); if (--left === 0) {
          clearTimeout(timer);
          vid = { idle, tr, all, active: null };
          vidState = 'ok';
          applyMode();
          resolve();
        } };
        v.addEventListener('loadeddata', one);
        v.addEventListener('error', () => { if (!over) { over = true; clearTimeout(timer); videoFail(); resolve(); } }, { once: true });
        if (v.readyState >= 2) one();
      });
    });
  }

  function goVideo(to) {
    busy = true;
    prog?.kill();
    gsap.set(bar, { scaleX: 0 });
    const from = cur;
    cur = to;
    slides[from].classList.remove('is-active'); slides[to].classList.add('is-active');
    slides[from].setAttribute('aria-hidden', 'true'); slides[to].setAttribute('aria-hidden', 'false');

    const clip = vid.tr[`${COPY[from].id}-to-${COPY[to].id}`];
    const idleFrom = vid.idle[COPY[from].id];
    let finished = false, cardOut = false, swapped = false, raf = 0, guard = 0;

    const tick = () => {
      if (finished) return;
      const t = clip.currentTime;
      if (!cardOut && t > 0.45) { cardOut = true; gsap.to(card, { y: -14, opacity: 0, duration: 0.3, ease: 'power2.in' }); }
      if (!swapped && t > 0.9) {
        swapped = true;
        setCopy(to);
        gsap.fromTo(card, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out', immediateRender: false });
        gsap.to(root, { '--accent': COPY[to].accent, duration: 0.8, ease: 'none' });
      }
      raf = requestAnimationFrame(tick);
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf); clearTimeout(guard);
      clip.removeEventListener('ended', finish);
      if (!swapped) { setCopy(to); gsap.set(card, { y: 0, opacity: 1 }); root.style.setProperty('--accent', COPY[to].accent); }
      const el = showIdle(COPY[to].id);              // destination loop goes on top first ...
      el.play().catch(() => {});
      requestAnimationFrame(() => { clip.classList.remove('on', 'top'); clip.pause(); clip.currentTime = 0; }); // ... then the clip leaves
      syncLayered(to);
      busy = false;
      if (queued) { const q = queued; queued = null; go(q.dir, q.to); return; }
      startProgress();
      syncVid();
    };

    const fail = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf); clearTimeout(guard);
      videoFail();
      busy = false;
      startProgress();
    };

    clip.currentTime = 0;
    clip.classList.add('on', 'top');
    idleFrom.classList.remove('top');
    clip.addEventListener('ended', finish, { once: true });
    clip.addEventListener('error', fail, { once: true });
    clip.play().then(() => {
      requestAnimationFrame(() => { idleFrom.classList.remove('on'); idleFrom.pause(); idleFrom.currentTime = 0; });
      vid.active = clip;
      raf = requestAnimationFrame(tick);
      guard = setTimeout(fail, 8000);              // the clip is 3.4s; if it has not ended by now, something is stuck
    }).catch(fail);
  }

  VQ.addEventListener('change', () => { if (!busy) { initVideo().then(applyMode); } });
  reduce.addEventListener('change', () => { if (!busy) applyMode(); });

  /* ---------- the transition ---------- */
  function go(dir, target) {
    if (!ready) return;
    const to = target ?? (cur + dir + N) % N;
    if (busy) { queued = { dir, to }; return; } // only the latest click is kept
    if (to === cur) return;
    if (useVideo()) { goVideo(to); return; }
    busy = true;
    prog?.kill();
    gsap.set(bar, { scaleX: 0 });

    const a = parts[cur], b = parts[to], d = dir || 1;
    const vw = innerWidth;
    gsap.set(a.el, { zIndex: 1 });
    gsap.set(b.el, { zIndex: 2, autoAlpha: 1 });
    b.el.setAttribute('aria-hidden', 'false');
    a.el.setAttribute('aria-hidden', 'true');
    a.el.classList.remove('is-active');
    b.el.classList.add('is-active');
    cur = to;

    const done = () => {
      gsap.set(a.el, { autoAlpha: 0 });
      busy = false;
      if (queued) { const q = queued; queued = null; go(q.dir, q.to); return; }
      startProgress();
    };

    if (reduce.matches) { // simple crossfade
      rest(b);
      setCopy(to);
      root.style.setProperty('--accent', COPY[to].accent);
      gsap.timeline({ onComplete: done })
        .fromTo(b.el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 0)
        .to(a.el, { autoAlpha: 0, duration: 0.5 }, 0);
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'expo.inOut' }, onComplete: done });
    tl.timeScale(2.2); // faster slide (about 0.5s)
    root._tl = tl; // handle for tests

    // headline: the old one leaves to the left as the new one arrives from the right
    tl.to(a.head, { x: -d * vw, duration: 1.1 }, 0)
      .fromTo(b.head, { x: d * vw }, { x: 0, duration: 1.1 }, 0);

    // background and glow
    tl.fromTo(b.bg, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.inOut' }, 0)
      .fromTo(b.glow, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 0)
      .to(a.glow, { opacity: 0, scale: 1.2, duration: 0.8, ease: 'power2.in' }, 0);

    // box: the old one drifts off and tips over, the new one enters and settles
    tl.to(a.box, { x: -d * vw * 0.2, rotation: BOX_ROT - 18 * d, scale: 0.85, opacity: 0, duration: 1 }, 0)
      .fromTo(b.box, { x: d * vw * 0.3, rotation: BOX_ROT + 18 * d, scale: 0.85, opacity: 0 },
        { x: 0, rotation: BOX_ROT, scale: 1, opacity: 1, duration: 1.1, ease: 'back.out(1.4)' }, 0.12);

    // splash
    tl.to(a.splash, { scale: 1.15, opacity: 0, duration: 0.8, ease: 'power2.in' }, 0)
      .fromTo(b.splash, { scale: 0.6, rotation: -8 * d, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 1.1 }, 0.2);

    // ingredients: each layer travels a different distance, a little spin on the way
    a.items.forEach((it, i) => {
      const f = parseFloat(it.dataset.f) || 1;
      tl.to(it, { x: -d * vw * 0.45 * f, rotation: rot(it) - d * (40 + i * 9), opacity: 0, duration: 1 }, i * 0.04);
    });
    b.items.forEach((it, i) => {
      const f = parseFloat(it.dataset.f) || 1;
      tl.fromTo(it, { x: d * vw * 0.5 * f, rotation: rot(it) + d * (50 + i * 9), opacity: 0 },
        { x: 0, rotation: rot(it), opacity: 1, duration: 1.1 }, 0.05 + i * 0.04);
    });

    // bottom-left card: the text slides up and out, swaps, then slides back in
    tl.to(card, { y: -14, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0)
      .add(() => { setCopy(to); }, 0.36)
      .fromTo(card, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out', immediateRender: false }, 0.37)
      .to(root, { '--accent': COPY[to].accent, duration: 0.8, ease: 'none' }, 0);
  }

  /* ---------- controls ---------- */
  root.querySelector('.hs-next').addEventListener('click', () => go(1));
  root.querySelector('.hs-prev').addEventListener('click', () => go(-1));

  document.addEventListener('keydown', (e) => {
    if (!onScreen || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  });

  // pause on hover and while the page is hidden or the hero is off screen
  document.addEventListener('visibilitychange', sync);
  const io = new IntersectionObserver(([en]) => {
    onScreen = en.isIntersecting;
    sync();
  }, { threshold: 0.35 });
  io.observe(root);

  // header sits over the hero, then turns cream
  const header = document.querySelector('.header');
  const over = new IntersectionObserver(([en]) => document.body.classList.toggle('on-hero', en.isIntersecting),
    { rootMargin: `-${(header?.offsetHeight || 80) + 4}px 0px 0px 0px` });
  over.observe(root);

  /* ---------- drag / swipe: follows the finger, snaps on release ---------- */
  let sx = 0, sy = 0, st = 0, dx = 0, down = false;
  const follow = (x) => {
    if (useVideo()) return; // video slides cannot follow a finger; a swipe just triggers the next clip
    const p = parts[cur];
    gsap.set(p.head, { x });
    gsap.set(p.box, { x: x * 0.5 });
    p.items.forEach((it) => gsap.set(it, { x: x * 0.35 * (parseFloat(it.dataset.f) || 1) }));
  };
  root.addEventListener('pointerdown', (e) => {
    if (busy || !ready || e.button > 0 || e.target.closest('button, a')) return;
    down = true; dragging = false; sx = e.clientX; sy = e.clientY; st = performance.now(); dx = 0;
  });
  root.addEventListener('pointermove', (e) => {
    if (!down) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!dragging) {
      if (Math.abs(mx) < 8 || Math.abs(mx) < Math.abs(my) * 1.2) return;
      dragging = true;
      root.classList.add('dragging');
      try { root.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      sync();
    }
    dx = mx;
    follow(dx);
  });
  const release = () => {
    if (!down) return;
    down = false;
    if (!dragging) return;
    dragging = false;
    root.classList.remove('dragging');
    const v = Math.abs(dx) / Math.max(1, performance.now() - st);
    if (Math.abs(dx) > innerWidth * 0.18 || v > 0.5) go(dx < 0 ? 1 : -1);
    else {
      const p = parts[cur];
      gsap.to(p.head, { x: 0, duration: 0.5, ease: 'power3.out' });
      gsap.to(p.box, { x: 0, duration: 0.5, ease: 'power3.out' });
      gsap.to(p.items, { x: 0, duration: 0.5, ease: 'power3.out' });
      sync();
    }
  };
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);

  /* ---------- mouse parallax (desktop only) ---------- */
  if (fine.matches) {
    const movers = parts.flatMap((p) => p.pars.map((el) => ({
      x: gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' }),
      y: gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' }),
      d: parseFloat(el.dataset.d) || 0,
    })));
    root.addEventListener('pointermove', (e) => {
      if (reduce.matches || dragging || e.pointerType !== 'mouse') return;
      const nx = (e.clientX / innerWidth - 0.5) * 2, ny = (e.clientY / innerHeight - 0.5) * 2;
      movers.forEach((m) => { m.x(-nx * m.d); m.y(-ny * m.d * 0.6); });
    });
    root.addEventListener('pointerleave', () => movers.forEach((m) => { m.x(0); m.y(0); }));
  }

  /* ---------- start once both slides are decoded ---------- */
  const imgs = [...root.querySelectorAll('img')];
  const clipsReady = initVideo(); // starts loading the clips straight away, in parallel with the images
  Promise.all([...imgs.map((i) => i.decode().catch(() => {})), clipsReady]).then(() => {
    ready = true;
    startProgress();
    // a later layout change (rotation, fonts) needs no work: positions are CSS, only offsets are in px
  });
  // fade the stage in once slide 1 is decoded and Anton is loaded (never later than 2 s)
  const show = () => document.documentElement.classList.add('hs-shown');
  const safety = setTimeout(show, 2000);
  Promise.all([...root.querySelectorAll('.hs-slide.is-active img')].map((i) => i.decode().catch(() => {})),
    document.fonts ? document.fonts.load('400 100px Anton').catch(() => {}) : null).then(() => { clearTimeout(safety); show(); });
})();
