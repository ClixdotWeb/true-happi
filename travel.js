// Travelling product: the Happi Mix / Happi Yum boxes fly down the page as you scroll.
//   hero  ->  Pick card  ->  (Mix box leaps into the "What goes into Happi Mix" section)
//                        ->  (Yum box leaps into the "What goes into Happi Yum" section)
// One scrubbed ScrollTrigger per leg (so it reverses exactly). The boxes are drawn by one render loop from
// T = sum of the legs' progress, between the *live* screen positions of two landing places.
// Only transform and opacity are animated. Not built with prefers-reduced-motion.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, r = document) => r.querySelector(s);
  const html = document.documentElement;
  const BASE = 300; // box element width in px; scale = wanted width / BASE

  /* ---------- layer: two boxes ---------- */
  const layer = document.createElement('div');
  layer.className = 'tr'; layer.setAttribute('aria-hidden', 'true');
  const mkBox = (key) => {
    const b = document.createElement('div');
    b.className = 'tr-box'; b.dataset.key = key;
    b.innerHTML = `<div class="tr-fly"><span class="tr-shadow"></span><div class="tr-bob"><img src="assets/box-${key}.webp" alt="" decoding="async"></div></div>`;
    layer.append(b);
    gsap.set(b, { xPercent: -50, yPercent: -50, transformOrigin: '50% 60%' });
    return b;
  };
  const boxes = { mix: mkBox('mix'), yum: mkBox('yum') };
  document.body.append(layer);

  // document position that ignores transforms (sections animate)
  const docBox = (el) => {
    let x = 0, y = 0, n = el;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
  };
  const imgOf = (card, wrapSel) => $(wrapSel + ' .box', card);
  const place = (key, p, w, rot, o) => gsap.set(boxes[key], { x: p.x, y: p.y, scale: w / BASE, rotation: rot, opacity: o });
  const hide = (...k) => k.forEach((x) => { boxes[x].style.opacity = 0; });

  const pickCard = { mix: $('.pick .arch.mix'), yum: $('.pick .arch.yum') };
  const story = { mix: $('#happi-mix .story-box'), yum: $('#happi-yum .story-box') };
  let pick = {}, st = {}, small = false, vw = innerWidth, vh = innerHeight, lead = 'mix';
  const P = [{ v: 0 }, { v: 0 }, { v: 0 }];

  function measure() {
    vw = innerWidth; vh = innerHeight; small = vw < 760;
    ['mix', 'yum'].forEach((k) => {
      const card = pickCard[k], wrap = card && $('.card-box', card), img = wrap && $('.box', wrap);
      if (img) { const d = docBox(img.offsetWidth ? img : wrap); if (!img.offsetWidth) d.w = wrap.offsetWidth * 0.8; pick[k] = d; }
      const sb = story[k], si = sb && $('.box', sb);
      if (si) { const d = docBox(si.offsetWidth ? si : sb); st[k] = d; }
    });
  }
  const heroLive = () => {
    const el = $('.hs-slide.is-active .hs-box') || $('.hs-box');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: el.offsetWidth, rot: -8, key: $('.hs-slide.is-active')?.dataset.slide || 'mix' };
  };

  /* ---------- scroll ranges, one scrubbed tween per leg ---------- */
  let R = [];
  const ranges = () => {
    const q = vh * 0.25;
    const a = [0, Math.max(q, (pick[lead] ? pick[lead].y : vh * 2) - vh * 0.62)];
    let prev = a[1];
    const mk = (s, e) => { s = Math.max(s, prev); e = Math.max(e, s + q); prev = e; return [s, e]; };
    const b = mk(pick.mix ? pick.mix.y - vh * 0.4 : prev, st.mix ? st.mix.y - vh * 0.55 : prev);
    const c = mk(b[1] + vh * 0.05, st.yum ? st.yum.y - vh * 0.55 : prev);
    return [a, b, c];
  };
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    measure();
    lead = (heroLive() || {}).key || 'mix';
    P.forEach((p) => { p.v = 0; });
    for (let k = 0; k < 3; k++) {
      gsap.to(P[k], { v: 1, ease: 'none', scrollTrigger: { trigger: document.body, scrub: 0.8, invalidateOnRefresh: true,
        start: () => { R = ranges(); return R[k][0]; }, end: () => { R = ranges(); return R[k][1]; } } });
    }
    gsap.ticker.add(render);
    return () => { gsap.ticker.remove(render); ['tr-fly', 'tr-pm', 'tr-py', 'tr-sm', 'tr-sy'].forEach((c) => html.classList.remove(c)); hide('mix', 'yum'); };
  });
  ScrollTrigger.addEventListener('refreshInit', () => measure());
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  document.fonts?.ready.then(() => ScrollTrigger.refresh());

  /* ---------- drawing ---------- */
  const eIO = gsap.parseEase('power2.inOut'), eOut = gsap.parseEase('power2.out'), eBack = gsap.parseEase('back.out(1.3)');
  const lerp = (a, b, f) => a + (b - a) * f;
  const live = (d, s) => ({ x: d.x, y: d.y - s, w: d.w });

  function render() {
    const s = scrollY;
    const T = P[0].v + P[1].v + P[2].v;
    const k = Math.min(2, Math.floor(T + 1e-6)), f = Math.min(1, T - k);
    const on = (c, v) => html.classList.toggle(c, v);
    // the real images stay hidden only while a travelling box stands in for them
    on('tr-fly', T > 0.0005);
    on('tr-pm', T < 0.9995 || T > 1.0005);   // Pick Mix card image
    on('tr-py', T < 0.9995 || T > 2.0005);   // Pick Yum card image
    on('tr-sm', T < 1.9995);                 // story Mix image (appears when the box lands)
    on('tr-sy', T < 2.9995);                 // story Yum image
    hide('mix', 'yum');
    const A = small ? 10 : 80;

    if (T <= 0.0005) { lead = (heroLive() || {}).key || lead; return; }
    if (k === 0) {
      const a = heroLive() || { x: vw / 2, y: vh / 2, w: 260, rot: -8 };
      if (f < 0.12 && a.key) lead = a.key;
      const pk = pick[lead]; if (!pk || f >= 0.9995) return;
      const b = live(pk, s), e = eIO(f), g = eBack(f), sg = b.x < a.x ? -1 : 1;
      place(lead, { x: lerp(a.x, b.x, e) + Math.sin(Math.PI * e) * A * sg, y: lerp(a.y, b.y, e) }, lerp(a.w, b.w, g), lerp(a.rot, 0, g), 1);
      const ok = lead === 'mix' ? 'yum' : 'mix', ob = pick[ok];
      if (ob && f > 0.03) { const o = eOut(f), ty = ob.y - s;
        place(ok, { x: ob.x, y: lerp(vh + 200, ty, o) }, lerp(ob.w * 0.7, ob.w, o), lerp(ok === 'yum' ? 14 : -14, 0, o), 1); }
      return;
    }
    // k = 1: Mix box leaps from its Pick card into the Mix section; k = 2: same for Yum
    const key = k === 1 ? 'mix' : 'yum';
    const from = pick[key], to = st[key];
    if (!from || !to || f <= 0.0005 || f >= 0.9995) return;
    const a = live(from, s), b = live(to, s), e = eIO(f), g = eBack(f);
    const sg = k === 1 ? 1 : -1, tilt = Math.sin(Math.PI * e) * (k === 1 ? -14 : 14);
    place(key, { x: lerp(a.x, b.x, e) + Math.sin(Math.PI * e) * A * sg, y: lerp(a.y, b.y, e) }, lerp(a.w, b.w, g), tilt, 1);
  }
})();
