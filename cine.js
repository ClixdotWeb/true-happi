// Scroll-driven "What goes into ..." stories.
// One timeline and one ScrollTrigger per section; timeline units = % of its scroll.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return; // static layout stays
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Switch for the two scroll stories (Happi Mix, Happi Yum). Off: the plain static sections show.
  const STORIES_ON = false;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.header');

  /* ---------- smooth scrolling (Lenis, driven by GSAP's ticker) ---------- */
  let lenis;
  const raf = (time) => lenis.raf(time * 1000);
  function setSmooth(on) {
    if (on && !lenis && window.Lenis) {
      lenis = new Lenis();
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    } else if (!on && lenis) {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenis = null;
    }
  }
  const goTo = (hash) => {
    const target = document.querySelector(hash);
    if (!target) return;
    if (lenis) lenis.scrollTo(hash === '#top' ? 0 : target, { offset: -header.offsetHeight });
    else target.scrollIntoView();
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.getAttribute('href') === '#' || !lenis) return;
    e.preventDefault();
    history.pushState(null, '', link.getAttribute('href'));
    goTo(link.getAttribute('href'));
  });
  const cart = document.querySelector('#cart');
  document.querySelector('#cartBtn').addEventListener('click', () => lenis?.stop());
  cart.addEventListener('close', () => lenis?.start());

  const el = (tag, cls, parent, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    parent?.appendChild(n);
    return n;
  };
  const img = (src, cls, parent, alt = '') => {
    const n = el('img', cls, parent);
    n.src = src;
    n.alt = alt;
    return n;
  };
  // seeded, so a rebuild looks the same
  const rand = (i) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); };
  const loaded = new Map();
  const MIX_ASSETS = [
    ...[...document.querySelectorAll("#happi-mix ol li img")].map((i) => i.getAttribute("src")),
    "assets/box-mix.webp", "assets/bowl-happi-mix.webp", "assets/spoon-mix.webp", "assets/mill-bg.webp",
  ];
  const preload = () => Promise.all(MIX_ASSETS.map((src) => {
    const i = new Image();
    i.src = src;
    return i.decode().catch(() => {}).then(() => loaded.set(src, i));
  }));

  let context, stages = [];
  function destroy() {
    context?.revert(); // kills the timelines and ScrollTriggers, and removes the pin spacers
    context = null;
    stages.forEach(({ stage, section }) => {
      stage.remove();
      section.classList.remove('cine');
    });
    stages = [];
  }
  function build() {
    destroy();
    setSmooth(!reduce.matches);
    // too short to pin a scene (phone held sideways): keep the static layout
    if (!STORIES_ON || reduce.matches || innerHeight < 500) return;
    context = gsap.context(() => {
      buildMix();
      buildYumVideo();
    });
  }

  /* ---------- Happi Yum: the video, scrubbed by scroll ---------- */
  const FRAMES = 150, VW = 1280, VH = 720;
  let frames, onFrame = () => {};
  function loadFrames() {
    frames ||= Array.from({ length: FRAMES }, (_, i) => {
      const pic = new Image();
      pic.onload = () => onFrame(i);
      pic.src = `assets/yum-frames/f${String(i).padStart(3, '0')}.webp?v=2`;
      return pic;
    });
  }

  function buildYumVideo() {
    const section = document.querySelector('#happi-yum');
    loadFrames();
    section.classList.add('cine');
    const stage = el('div', 'cine-stage vid-stage', section);
    stages.push({ stage, section });
    const W = stage.clientWidth, H = stage.clientHeight, phone = W < 760;

    const canvas = el('canvas', 'v-canvas', stage);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Sprouted ragi, badam, banana and dates blending into a bowl of porridge');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const g = canvas.getContext('2d');

    const copy = el('div', 'v-copy', stage);
    const one = el('div', 'v-step', copy,
      '<h2>Good things <em>go in</em></h2><ul><li>Sprouted Ragi</li><li>Badam</li><li>Banana</li><li>Dates</li></ul>');
    const two = el('div', 'v-step', copy, '<h2>Sweetened with date powder. <em>No added sugar.</em></h2>');
    const three = el('div', 'v-step', copy, '<h2>Happi Yum, <em>made with care</em></h2>');
    three.append(section.querySelector(':scope > .buy').cloneNode(true));
    const box = img('assets/box-yum.png', 'v-box', stage, 'Happi Yum box');

    // where the video frame sits, for a given scroll position
    const top = phone ? copy.offsetTop + copy.offsetHeight : 0; // text is above it on phones
    const room = H - top;
    const mix = (p, q, k) => p + (q - p) * k;
    const place = (p) => {
      let scale, x, y;
      if (phone) {
        const k = Math.min(1, Math.max(0, (p - 0.68) / 0.12)); // make space for the box
        const wide = Math.min(W / (0.64 * VW), room / VH);
        const end = Math.min((W * 1.17) / VW, wide);
        scale = mix(wide, end, k);
        x = mix(W / 2, W * 0.66, k) - 0.665 * VW * scale;
        y = top + (room - VH * scale) * 0.6;
      } else {
        scale = Math.min(Math.max(W / VW, H / VH), Math.min(W / VW, H / VH) * 1.12);
        x = W - VW * scale * (W / H < 1.9 ? 0.95 : 1);
        y = H - VH * scale;
      }
      return { x, y, w: VW * scale, h: VH * scale };
    };

    // erase softly along any frame edge that falls inside the stage
    const feather = (x0, y0, x1, y1) => {
      const fade = g.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(0, 0, W, H);
    };
    let progress = 0, current = 0;
    const draw = () => {
      current = Math.round(Math.min(1, progress / 0.92) * (FRAMES - 1));
      let i = current;
      while (i > 0 && !(frames[i].complete && frames[i].naturalWidth)) i--;
      if (!frames[i].naturalWidth) return;
      const { x, y, w, h } = place(progress);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.imageSmoothingQuality = 'high';
      g.drawImage(frames[i], x, y, w, h);
      g.globalCompositeOperation = 'destination-out';
      const soft = Math.min(110, w * 0.12);
      if (x > 0.5) feather(x, 0, x + soft, 0);
      if (x + w < W - 0.5) feather(x + w, 0, x + w - soft, 0);
      if (y > 0.5) feather(0, y, 0, y + soft);
      if (y + h < H - 0.5) feather(0, y + h, 0, y + h - soft * 0.35);
      g.globalCompositeOperation = 'source-over';
    };
    onFrame = (i) => { if (i <= current) draw(); };
    draw();

    // the box stands beside the bowl as it is in the last frames
    const end = place(1);
    const boxH = phone ? Math.min(W * 0.4, room * 0.55) : Math.min(end.h * 0.42, H * 0.46);
    const boxW = boxH * (box.naturalWidth / box.naturalHeight || 0.88);
    const boxX = phone ? Math.max(6, W * 0.02) : Math.max(12, end.x + end.w * 0.42 - boxW);
    gsap.set(box, { width: boxW, height: boxH, x: boxX, y: Math.min(H - boxH - 8, end.y + end.h * 0.97 - boxH) });

    gsap.set([two, three, box], { autoAlpha: 0 });
    const state = { p: 0 };
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: stage,
        start: () => `top ${header.offsetHeight}px`,
        end: () => `+=${innerHeight * 4}`,
        pin: true,
        scrub: 1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    tl.fromTo(state, { p: 0 }, { p: 1, duration: 100, onUpdate: () => { progress = state.p; draw(); } }, 0)
      .fromTo(one.querySelectorAll('li'), { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: 4, stagger: 3.5, immediateRender: true }, 2)
      .to(one, { autoAlpha: 0, y: -16, duration: 5 }, 27)
      .fromTo(two, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 5, immediateRender: false }, 30)
      .to(two, { autoAlpha: 0, y: -16, duration: 5 }, 67)
      .fromTo(three, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 5, immediateRender: false }, 70)
      .fromTo(box, { autoAlpha: 0, x: boxX - Math.min(160, W * 0.3) }, { autoAlpha: 1, x: boxX, duration: 12, immediateRender: false }, 76);
  }

  /* ---------- Happi Mix: orbit, mill, flour, bowl, box ----------
     One tall "world" (mill, stream, bowl, floor) is moved up by a camera value, so the
     descent is continuous. The ingredient piles are drawn in screen space and fly into
     the mill's current position. Everything moves with transform and opacity only. */
  const POWDER = '#DC9E55'; // the colour of the powder in the bowl photo

  // smooth, never-reversing curve through the keys (no stop-and-go between scenes)
  const monotone = (pts) => {
    const n = pts.length, dx = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
      const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
    }
    return (x) => {
      x = Math.min(pts[n - 1][0], Math.max(pts[0][0], x));
      let i = 0;
      while (i < n - 2 && x > pts[i + 1][0]) i++;
      const h = dx[i], u = (x - pts[i][0]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * h * t[i]
        + (-2 * u3 + 3 * u2) * pts[i + 1][1] + (u3 - u2) * h * t[i + 1];
    };
  };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, k) => a + (b - a) * k;

  const MILL_BACK = `<svg viewBox="0 0 400 430" width="100%" height="100%" aria-hidden="true"><defs>
    <linearGradient id="mstone" x1="0" x2="1"><stop offset="0" stop-color="#EBDCC5"/><stop offset=".5" stop-color="#FBF1DF"/><stop offset="1" stop-color="#DCC8AA"/></linearGradient>
    <linearGradient id="mdisc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF8EA"/><stop offset="1" stop-color="#E7D6BA"/></linearGradient></defs>
    <ellipse cx="200" cy="418" rx="165" ry="11" fill="rgba(35,31,85,.2)"/>
    <path d="M186 360h28l8 44h-44z" fill="#D5BF9C"/><ellipse cx="200" cy="405" rx="22" ry="4" fill="#8E7556"/>
    <rect x="38" y="352" width="324" height="46" rx="22" fill="#E3D0B3"/><rect x="38" y="352" width="324" height="16" rx="8" fill="#F4E6CD"/>
    <path d="M70 188h260q22 0 22 24v132q0 22-22 22H70q-22 0-22-22V212q0-24 22-24z" fill="url(#mstone)"/>
    <rect x="62" y="222" width="276" height="36" rx="18" fill="url(#mdisc)" stroke="#D5C0A0" stroke-width="2"/>
    <rect x="62" y="272" width="276" height="36" rx="18" fill="url(#mdisc)" stroke="#D5C0A0" stroke-width="2"/>
    <g stroke="#D5C0A0" stroke-width="2" stroke-linecap="round"><path d="M100 240h30M150 240h20M240 240h40M300 240h14M90 290h24M140 290h40M220 290h24M280 290h34"/></g>
    <path d="M18 34L132 190h136L382 34z" fill="#C7B0E8"/><ellipse cx="200" cy="34" rx="182" ry="22" fill="#8366B8"/></svg>`;
  const MILL_FRONT = `<svg viewBox="0 0 400 430" width="100%" height="100%" aria-hidden="true"><defs>
    <linearGradient id="mglass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity=".34"/></linearGradient></defs>
    <path d="M18 34Q200 70 382 34L268 190H132z" fill="url(#mglass)" stroke="rgba(255,255,255,.85)" stroke-width="3" stroke-linejoin="round"/>
    <path d="M62 54L150 172" stroke="rgba(255,255,255,.7)" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M18 34Q200 70 382 34" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>
    <rect x="124" y="184" width="152" height="14" rx="7" fill="#E7D6BA" stroke="#D5C0A0" stroke-width="2"/></svg>`;

  function buildMix() {
    const section = document.querySelector('#happi-mix');
    const data = [...section.querySelectorAll('ol li')].map((li) => ({
      label: li.querySelector('span').innerHTML,
      plain: li.querySelector('span').textContent.toLowerCase(),
      src: li.querySelector('img').getAttribute('src'),
    }));
    section.classList.add('cine');
    const stage = el('div', 'cine-stage mill-stage', section);
    stages.push({ stage, section });
    const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, V = H;
    const phone = W < 700, twin = W >= 760;

    /* ---- layers, back to front ---- */
    const wall = el('div', 'm-wall', stage);
    wall.style.backgroundSize = `100% ${V / 0.8967}px`;
    const dots = Array.from({ length: 12 }, (_, i) => {
      const d = el('i', 'm-dust', stage);
      const s = 5 + rand(i + 5) * 9;
      d.style.width = d.style.height = `${s}px`;
      return { d, x: rand(i + 11) * W, y: rand(i + 21) * V, depth: 0.12 + rand(i + 31) * 0.5, set: gsap.quickSetter(d, 'y', 'px') };
    });
    dots.forEach((o) => gsap.set(o.d, { x: o.x }));
    const sweep = el('div', 'm-sweep', stage);
    const worldBack = el('div', 'm-world m-back', stage);
    const itemsLayer = el('div', 'm-items', stage);
    const worldFront = el('div', 'm-world m-front', stage);
    const vignette = el('div', 'm-vig', stage);

    /* ---- caption (title first, the rest fade in over it) ---- */
    const title = el('h2', 'c-title', stage, 'What goes into <em>Happi Mix</em>');
    const caps = [
      el('h2', 'm-cap', stage, '18 wholesome <em>ingredients</em>'),
      el('h2', 'm-cap', stage, 'Stone-milled <em>with care</em>'),
      el('h2', 'm-cap', stage, 'No maida. No added sugar. <em>No preservatives.</em>'),
      el('h2', 'm-cap', stage, 'Rich in protein and fiber, <em>with calcium and iron</em>'),
    ];
    const final = el('div', 'm-final', stage, '<h2>Happi Mix, <em>made with love</em></h2>');
    final.appendChild(section.querySelector(':scope > .buy').cloneNode(true));

    /* ---- first frame: the ingredient column above the small box ---- */
    const pBox = loaded.get('assets/box-mix.webp');
    const aspect = pBox.naturalHeight / pBox.naturalWidth || 1.13;
    const bh = Math.min(H * 0.33, W * 0.56 * aspect, 360), bw = bh / aspect;
    const smallH = Math.min(H * (twin ? 0.22 : H < 560 ? 0.14 : 0.17), bh);
    const small = smallH / bh;
    const top = title.offsetTop + title.offsetHeight + (H < 560 ? 2 : 12);
    const rows = twin ? 5 : 10;
    const columnBottom = H - smallH - (H < 560 ? 10 : 18);
    const rowH = (columnBottom - top) / rows;
    const half = twin ? Math.min(W / 4 - 10, 310) : Math.min(W / 2 - 4, 330);
    const imgW = Math.min(rowH * 1.75, half * (twin ? 0.49 : 0.46));
    const arrowW = Math.max(16, Math.min(half * 0.15, 56));
    const font = Math.max(13, Math.min(rowH * (twin ? 0.34 : 0.42), half * (twin ? 0.122 : 0.12), 30));

    const pulses = ['green', 'rajma', 'black', 'horse'], nuts = ['badam', 'pista', 'cashew'];
    const counts = [0, 0, 0];
    const items = data.map((d, i) => {
      const t = twin && i >= 9 ? 1 : 0;
      const j = i - t * 9;
      const solo = twin ? j === (t ? 8 : 0) : i === 0 || i === data.length - 1;
      const odd = j % 2 === 1;
      const side = solo ? -1 : (odd !== (t === 1) ? -1 : 1);
      let row;
      if (!twin) row = i === 0 ? 0 : i === data.length - 1 ? 9 : Math.ceil(i / 2);
      else row = t ? (solo ? 4 : Math.floor(j / 2)) : Math.ceil(j / 2);
      const mid = twin ? cx + (t ? half : -half) : cx;
      const pic = loaded.get(d.src);
      const k = Math.min((imgW * 1.14) / pic.naturalWidth, (rowH * 1.08) / pic.naturalHeight);
      const w = pic.naturalWidth * k, h = pic.naturalHeight * k;
      const x = solo ? mid : mid + side * (imgW / 2 + 2);
      const y = top + rowH * (row + 0.5) + (!solo && side > 0 ? rowH * 0.12 : 0);

      const fly = el('div', 'c-fly', itemsLayer);
      const bob = el('div', 'c-bob', fly);
      bob.style.animationDelay = `${-rand(i) * 3}s`;
      img(d.src, '', bob);
      Object.assign(fly.style, { width: `${w}px`, height: `${h}px`, margin: `${-h / 2}px 0 0 ${-w / 2}px` });
      const edge = x + side * (imgW / 2 + 2);
      const arrow = el('span', `c-arrow${side > 0 ? ' flip' : ''}`, stage,
        '<svg viewBox="0 0 60 30"><path d="M3 18C16 4 36 4 54 18M53 7l1 11-11 1"/></svg>');
      Object.assign(arrow.style, { width: `${arrowW}px`, height: `${arrowW / 2}px`,
        left: `${side < 0 ? edge - arrowW : edge}px`, top: `${y - arrowW / 4}px` });
      const label = el('span', 'c-label', stage, d.label);
      const lw = Math.max(56, half - imgW - arrowW - 4);
      const near = edge + side * (arrowW + 2);
      Object.assign(label.style, { width: `${lw}px`, height: `${rowH}px`, fontSize: `${font}px`,
        left: `${side < 0 ? near - lw : near}px`, top: `${y - rowH / 2}px`,
        justifyContent: side < 0 ? 'flex-end' : 'flex-start' });

      // grains go into the mill first, then pulses, then nuts
      const kind = nuts.some((s) => d.plain.includes(s)) ? 2 : pulses.some((s) => d.plain.includes(s)) ? 1 : 0;
      const start = [27, 33.5, 38][kind] + counts[kind]++ * (kind === 0 ? 0.55 : 0.4);
      gsap.set(fly, { x, y });
      return {
        fly, label, arrow, x, y, i, start,
        phase: (i / data.length) * Math.PI * 2 + rand(i + 3) * 0.5,
        spin: (0.85 + rand(i + 9) * 0.5) * Math.PI * 2 * 1.2,
        wobble: (rand(i + 14) - 0.5) * 30,
        set: {
          x: gsap.quickSetter(fly, 'x', 'px'), y: gsap.quickSetter(fly, 'y', 'px'),
          r: gsap.quickSetter(fly, 'rotation', 'deg'), s: gsap.quickSetter(fly, 'scale'),
          o: gsap.quickSetter(fly, 'opacity'),
        },
        shown: true,
      };
    });

    // the small box under the column
    const box0 = el('div', 'm-box0', worldBack);
    el('div', 'c-shadow', box0);
    img('assets/box-mix.webp', 'c-closed', box0, 'Happi Mix box');
    Object.assign(box0.style, { width: `${bw}px`, height: `${bh}px` });
    gsap.set(box0, { x: cx - bw / 2, y: H - bh - 6, scale: small, transformOrigin: '50% 100%' });

    /* ---- the mill ---- */
    const mW = Math.min(W * 0.62, V * 0.62, 410), sc = mW / 400;
    const rimWorld = V * 1.12;
    const millTop = rimWorld - 34 * sc;
    const spoutY = millTop + 405 * sc;
    const millX = cx - mW / 2;
    const millEls = [];
    const mkMill = (parent, svg) => {
      const m = el('div', 'm-mill', parent);
      millEls.push(m);
      Object.assign(m.style, { width: `${mW}px`, height: `${mW * 1.075}px` });
      gsap.set(m, { x: millX, y: millTop });
      return el('div', 'm-mill-in', m, svg);
    };
    const millIn = [mkMill(worldBack, MILL_BACK), mkMill(worldFront, MILL_FRONT)];

    /* ---- flour: stream, glow, flakes, puff ---- */
    const Ls = V * 0.4;
    const sw = Math.max(6, mW * 0.035);
    const glow = el('div', 'm-glow', worldBack);
    Object.assign(glow.style, { width: `${mW * 0.9}px`, height: `${Ls * 1.2}px` });
    gsap.set(glow, { x: cx - mW * 0.45, y: spoutY - 12, autoAlpha: 0 });
    const stream = el('div', 'm-stream', worldFront);
    Object.assign(stream.style, { width: `${sw}px`, height: `${Ls}px`, background: `linear-gradient(90deg,#C98B45,${POWDER} 40%,#F0C486 60%,#C98B45)` });
    gsap.set(stream, { x: cx - sw / 2, y: spoutY, scaleY: 0, transformOrigin: '50% 0%', autoAlpha: 0 });
    const flakes = Array.from({ length: 18 }, (_, i) => {
      const f = el('i', 'm-flake', worldFront);
      const s = 3 + rand(i + 50) * 4;
      f.style.width = f.style.height = `${s}px`;
      gsap.set(f, { opacity: 0 });
      return { i, set: { x: gsap.quickSetter(f, 'x', 'px'), y: gsap.quickSetter(f, 'y', 'px'), o: gsap.quickSetter(f, 'opacity') } };
    });
    const puffX = cx, puffY = millTop + 262 * sc;
    const puff = Array.from({ length: 16 }, (_, i) => {
      const f = el('i', 'm-flake big', worldFront);
      gsap.set(f, { x: puffX, y: puffY, autoAlpha: 0 });
      return { f, a: (i / 16) * Math.PI * 2 + rand(i + 70), r: mW * (0.32 + rand(i + 80) * 0.3) };
    });

    /* ---- bowl, floor, scattered pieces, final box and spoon ---- */
    const pBowl = loaded.get('assets/bowl-happi-mix.webp');
    const pairW = Math.min(W - 24, 680);
    const boxEndH = Math.min(V * 0.42, 330, pairW * 0.44 * aspect), boxEndW = boxEndH / aspect;
    const bowlW = Math.min(pairW * 0.5, boxEndW * 1.5);
    const bowlH = bowlW * (pBowl.naturalHeight / pBowl.naturalWidth);
    const finalBottom = V * 0.94;
    const bowlTopWorld = spoutY + Ls - bowlH * 0.14;
    const camF = bowlTopWorld - (finalBottom - bowlH);
    const bowlFinalX = cx + pairW / 4 - bowlW / 2;

    const bowlBack = el('div', 'm-bowl', worldBack);
    el('div', 'c-shadow', bowlBack);
    img('assets/bowl-happi-mix.webp', '', bowlBack, 'Bowl of Happi Mix powder');
    Object.assign(bowlBack.style, { width: `${bowlW}px`, height: `${bowlH}px` });
    gsap.set(bowlBack, { x: cx - bowlW / 2, y: bowlTopWorld, transformOrigin: '50% 100%' });
    const bowlFront = el('div', 'm-bowl-front', worldFront);
    Object.assign(bowlFront.style, { width: `${bowlW}px`, height: `${bowlH}px` });
    gsap.set(bowlFront, { x: cx - bowlW / 2, y: bowlTopWorld });

    const bandH = (V / 0.8967) * 0.1033;
    const floor = el('div', 'm-floor', worldBack);
    Object.assign(floor.style, {
      height: `${bandH + 900}px`,
      background: `url(assets/mill-bg.webp) 0 ${-(V / 0.8967 - bandH)}px/100% ${V / 0.8967}px no-repeat, linear-gradient(#C4A8E0,#C4A8E0) 0 ${bandH}px/100% 900px no-repeat`,
    });
    gsap.set(floor, { x: 0, y: V * 0.8967 + camF });

    const bitSrc = ['assets/ing/badam.webp', 'assets/ing/cashew.webp', 'assets/ing/pista.webp'];
    const spots = [[-0.12, 0.74, 0.2], [0.98, 0.78, 0.18], [0.3, 1.02, 0.17], [0.74, 1.04, 0.19], [-0.2, 0.98, 0.15], [1.08, 1.0, 0.16]];
    const bits = spots.map(([fx, fy, fs], k) => {
      const src = bitSrc[k % 3], p = loaded.get(src);
      const w = bowlW * fs, h = w * (p.naturalHeight / p.naturalWidth);
      const b = el('div', 'm-bit', bowlFront);
      Object.assign(b.style, { width: `${w}px`, height: `${h}px`, left: `${bowlW * fx - w / 2}px`, top: `${bowlH * fy - h}px` });
      img(src, '', b);
      gsap.set(b, { autoAlpha: 0 });
      return b;
    });

    const box = el('div', 'm-box', stage);
    el('div', 'c-shadow', box);
    img('assets/box-mix.webp', 'c-closed', box, 'Happi Mix box');
    Object.assign(box.style, { width: `${boxEndW}px`, height: `${boxEndH}px` });
    const boxEndX = cx - pairW / 4 - boxEndW / 2, boxEndY = finalBottom - boxEndH;
    gsap.set(box, { x: boxEndX, y: V + 40, rotation: 10, transformOrigin: '50% 100%' });

    const pSpoon = loaded.get('assets/spoon-mix.webp');
    const spoonX0 = cx + pairW / 4 - bowlW * 0.2;
    const spoonW = Math.min(bowlW * 0.95, W - 6 - spoonX0);
    const spoonH = spoonW * (pSpoon.naturalHeight / pSpoon.naturalWidth);
    const spoon = img('assets/spoon-mix.webp', 'm-spoon', stage);
    Object.assign(spoon.style, { width: `${spoonW}px`, height: `${spoonH}px` });
    gsap.set(spoon, { x: W + 20, y: finalBottom - spoonH * 0.92, rotation: -4 });

    /* ---- the camera and everything drawn from the scroll position ---- */
    const cam = monotone([[0, 0], [8, 0], [25, V * 0.12], [45, V], [65, V * 1.1], [85, camF], [100, camF]]);
    const setWorld = gsap.quickSetter([worldBack, worldFront], 'y', 'px');
    const setSweep = gsap.quickSetter(sweep, 'x', 'px');
    const ring = { y: V * 0.5, rx: Math.min(W * 0.4, 520), ry: Math.min(W * 0.4, 520) * (phone ? 0.34 : 0.28), tilt: -0.18 };
    const orbBase = phone ? 1.9 : 2.0, DUR = 6.5;
    const tilted = (dx, dy) => ({ x: cx + dx * Math.cos(ring.tilt) - dy * Math.sin(ring.tilt), y: ring.y + dx * Math.sin(ring.tilt) + dy * Math.cos(ring.tilt) });

    const render = (p) => {
      const c = cam(p);
      setWorld(-c);
      setSweep(lerp(-W * 0.7, W * 1.2, p / 100));
      dots.forEach((o) => { o.set(((o.y - c * o.depth) % (V + 60) + V + 60) % (V + 60) - 30); });

      const blend = smooth((p - 8) / 12);
      const funnelY = millTop + 110 * sc - c;
      items.forEach((it) => {
        if (p >= 45) { if (it.shown) { it.fly.style.visibility = 'hidden'; it.shown = false; } return; }
        if (!it.shown) { it.fly.style.visibility = ''; it.shown = true; }
        if (p <= 8) { it.set.x(it.x); it.set.y(it.y); it.set.r(0); it.set.s(1); it.set.o(1); return; }
        const th = it.phase + it.spin * (p - 8) / 37;
        const u = clamp01((p - it.start) / DUR);
        let pos, s, o = 1;
        if (p >= it.start) {
          const e = u * u * (3 - 2 * u), f = 1 - Math.pow(u, 1.2);
          const ang = th + Math.PI * 2 * u;
          const cyS = lerp(ring.y, funnelY, Math.pow(u, 1.5));
          const r = tilted(f * ring.rx * Math.cos(ang), f * ring.ry * Math.sin(ang));
          pos = { x: r.x, y: r.y - ring.y + cyS };
          const dn = (Math.sin(ang) + 1) / 2;
          s = lerp(orbBase * lerp(0.62, 1.2, dn), 0.16, e);
          o = u > 0.88 ? 1 - (u - 0.88) / 0.12 : 1;
          if (u >= 1) { it.set.o(0); return; }
        } else {
          pos = tilted(ring.rx * Math.cos(th), ring.ry * Math.sin(th));
          const dn = (Math.sin(th) + 1) / 2;
          s = orbBase * lerp(0.62, 1.2, dn);
          o = 0.72 + 0.28 * dn;
        }
        const rot = it.wobble * Math.sin(th * 0.6 + it.i);
        it.set.x(lerp(it.x, pos.x, blend)); it.set.y(lerp(it.y, pos.y, blend));
        it.set.s(lerp(1, s, blend)); it.set.r(lerp(0, rot, blend)); it.set.o(o);
      });

      // flour falling along the stream
      const live = clamp01((p - 47) / 3) * (1 - clamp01((p - 80) / 3));
      flakes.forEach((fl) => {
        const q = (p * 0.55 + fl.i / flakes.length) % 1;
        fl.set.x(cx + Math.sin(fl.i * 3.1 + p * 0.2) * sw * 1.8);
        fl.set.y(spoutY + q * Ls * clamp01((p - 46) / 6));
        fl.set.o(live * (q < 0.1 ? q * 10 : q > 0.85 ? (1 - q) / 0.15 : 1));
      });
    };

    /* ---- timeline: one proxy for the continuous parts, tweens for the rest ---- */
    gsap.set([...caps, final, glow], { autoAlpha: 0 });
    gsap.set(final.querySelectorAll('.buy'), { autoAlpha: 1 });
    const state = { p: 0 };
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: stage,
        start: () => `top ${header.offsetHeight}px`,
        end: () => `+=${innerHeight * (phone ? 4 : 5)}`,
        pin: true,
        scrub: 1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    tl.fromTo(state, { p: 0 }, { p: 100, duration: 100, onUpdate: () => render(state.p) }, 0);
    render(0);

    // 0-8 first frame, then the labels let go
    tl.to([title, ...items.map((it) => it.label), ...items.map((it) => it.arrow)], { autoAlpha: 0, duration: 3.5 }, 8)
      .to(box0, { autoAlpha: 0, duration: 6 }, 10);
    const cap = (node, a, b) => tl
      .fromTo(node, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 3, immediateRender: false }, a)
      .to(node, { autoAlpha: 0, y: -10, duration: 3 }, b);
    cap(caps[0], 11, 22);
    cap(caps[1], 27, 41);
    cap(caps[2], 47, 62);
    cap(caps[3], 67, 81);

    // 45-65 grinding: a puff, the mill trembles, the stream starts
    puff.forEach((o, i) => {
      tl.fromTo(o.f, { autoAlpha: 0.9, x: puffX, y: puffY, scale: 0.3 },
        { x: puffX + Math.cos(o.a) * o.r, y: puffY + Math.sin(o.a) * o.r * 0.7, scale: 1.4, duration: 5, immediateRender: false }, 44.5 + i * 0.05)
        .to(o.f, { autoAlpha: 0, duration: 2.5 }, 47);
    });
    tl.to(millIn, { keyframes: { x: [0, -1.6, 1.6, -1.2, 1.2, -0.8, 0.8, -1.4, 1.4, -0.6, 0.6, 0], easeEach: 'none' }, duration: 17 }, 45)
      .to(glow, { autoAlpha: 0.9, duration: 5 }, 46)
      .to(stream, { autoAlpha: 1, duration: 0.5 }, 46)
      .fromTo(stream, { scaleY: 0 }, { scaleY: 1, duration: 7, immediateRender: false }, 46)
      .to([stream, glow], { autoAlpha: 0, duration: 3 }, 79);

    // the mill leaves upward once the flour is down
    tl.to(millEls, { y: millTop - mW * 1.3, duration: 10, ease: 'power1.in' }, 80);

    // 65-85 the bowl comes into view under the stream; pieces settle around it
    tl.to(bowlBack, { keyframes: { scaleY: [1, 0.96, 1.02, 1], easeEach: 'none' }, duration: 5 }, 78);
    bits.forEach((b, k) => {
      tl.fromTo(b, { autoAlpha: 0, y: -V * 0.7, rotation: -140 }, { autoAlpha: 1, y: 0, rotation: (rand(k + 2) - 0.5) * 60, duration: 3.2, ease: 'power2.in', immediateRender: false }, 76 + k * 0.9)
        .to(b, { y: -16, duration: 0.9, ease: 'power2.out' }, '>')
        .to(b, { y: 0, duration: 0.9, ease: 'power2.in' }, '>')
        .to(b, { y: -5, duration: 0.5, ease: 'power2.out' }, '>')
        .to(b, { y: 0, duration: 0.5, ease: 'power2.in' }, '>');
    });

    // 85-100 the bowl steps aside, the real box rises, the spoon comes in
    tl.to([bowlBack, bowlFront], { x: bowlFinalX, duration: 9, ease: 'power1.inOut' }, 83)
      .to(box, { keyframes: { y: [V + 40, boxEndY - 16, boxEndY + 3, boxEndY - 4, boxEndY], rotation: [10, -2, 1.2, -0.4, 0], easeEach: 'power1.inOut' }, duration: 9 }, 85)
      .to(spoon, { x: spoonX0, rotation: -8, duration: 8, ease: 'power2.out' }, 91)
      .fromTo(final, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 4, immediateRender: false }, 86);
  }

  Promise.all([preload(), document.fonts.ready]).then(() => {
    build();
    ScrollTrigger.refresh();
    // a link straight to a later section must still land there once the pins add height
    if (location.hash) goTo(location.hash);
    addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

    let w = innerWidth, h = innerHeight, timer;
    addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // ignore the small height changes of a phone's address bar
        if (innerWidth === w && Math.abs(innerHeight - h) < 120) return;
        w = innerWidth;
        h = innerHeight;
        build();
        ScrollTrigger.refresh();
      }, 200);
    });
    reduce.addEventListener('change', () => { build(); ScrollTrigger.refresh(); });
  });
})();
