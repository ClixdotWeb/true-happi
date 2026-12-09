// Scroll flow for the sections after the hero: Pick, Promise, Gift, How and the footer.
// The hero and the two ingredient stories (cine.js, hero.js) are left alone.
// Only transform and opacity are animated, every tween is scrubbed to the scroll (so it reverses),
// and nothing runs with prefers-reduced-motion.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- one-time DOM prep (idempotent; harmless without motion) ---------- */

  // floating ingredients behind a section
  const DECO = {
    pick: [
      { src: 'badam', x: '7%', y: '9%', w: 'clamp(70px,9vw,132px)', r: -25, s: 0.9 },
      { src: 'cashew', x: '91%', y: '13%', w: 'clamp(70px,9vw,130px)', r: 20, s: 1.3 },
      { src: 'pista', x: '11%', y: '47%', w: 'clamp(46px,5.5vw,80px)', r: 35, s: 1.1, m: 1 },
      { src: 'y-dates', x: '93%', y: '50%', w: 'clamp(60px,8vw,118px)', r: -15, s: 0.8, m: 1 },
      { src: 'y-banana', x: '5%', y: '84%', w: 'clamp(80px,10vw,150px)', r: 12, s: 1.2 },
      { src: 'greengram', x: '88%', y: '88%', w: 'clamp(60px,7vw,104px)', r: 0, s: 1 },
      { src: 'rajma', x: '50%', y: '3%', w: 'clamp(46px,5vw,76px)', r: 30, s: 0.7, m: 1 },
      { src: 'y-almond', x: '48%', y: '97%', w: 'clamp(56px,6vw,90px)', r: -30, s: 0.6, m: 1 },
    ],
    how: [
      { src: 'badam', x: '6%', y: '14%', w: 'clamp(60px,8vw,118px)', r: 20, s: 1.1 },
      { src: 'y-dates', x: '93%', y: '22%', w: 'clamp(56px,7vw,104px)', r: -20, s: 0.8 },
      { src: 'cashew', x: '90%', y: '80%', w: 'clamp(64px,8vw,120px)', r: 15, s: 1.3 },
      { src: 'pista', x: '8%', y: '86%', w: 'clamp(44px,5vw,74px)', r: -35, s: 0.9, m: 1 },
    ],
  };
  const decoOf = {};
  Object.entries(DECO).forEach(([sel, list]) => {
    const sec = $('.' + sel);
    if (!sec || $('.flow-deco', sec)) return;
    const box = document.createElement('div');
    box.className = 'flow-deco';
    box.setAttribute('aria-hidden', 'true');
    list.forEach((d) => {
      const im = document.createElement('img');
      im.src = `assets/ing/${d.src}.webp`;
      im.alt = '';
      im.decoding = 'async';
      im.loading = 'lazy';
      im.style.setProperty('--x', d.x); im.style.setProperty('--y', d.y); im.style.setProperty('--w', d.w);
      if (d.m) im.className = 'd-m';
      im.dataset.r = d.r; im.dataset.s = d.s;
      box.appendChild(im);
    });
    sec.prepend(box);
    decoOf[sel] = $$('img', box);
  });

  // blob behind each product box in the Pick cards
  const NS = 'http://www.w3.org/2000/svg';
  const blobPath = (ph, amp) => {
    const n = 8, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 70 * (1 + amp * Math.sin(ph + i * 1.7) + amp * 0.6 * Math.sin(ph * 1.3 - i * 2.3));
      pts.push([100 + Math.cos(a) * r, 100 + Math.sin(a) * r]);
    }
    let d = '';
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      if (i === 0) d += `M${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  };
  $$('.pick .card-box').forEach((cb) => {
    if ($('.flow-blob', cb)) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'flow-blob');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', blobPath(0, 0.12));
    svg.appendChild(p);
    cb.prepend(svg);
  });

  // promise sentence: every word and icon becomes its own unit
  const big = $('.promise .big');
  let units = [];
  if (big) {
    if (big.dataset.split) units = $$('.fw', big).filter((u) => u.parentNode === big);
    else {
      big.dataset.split = '1';
      [...big.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const s = document.createElement('span');
            s.className = 'fw';
            s.textContent = part;
            frag.append(s);
            units.push(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) { n.classList.add('fw'); units.push(n); }
      });
    }
  }

  /* ---------- scroll tweens (rebuilt automatically when the screen size or the motion setting changes) ---------- */
  const mm = gsap.matchMedia();
  mm.add({ desk: '(min-width: 760px)', ok: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
    if (!ctx.conditions.ok) return;
    const desk = ctx.conditions.desk;
    const sc = (trigger, start, end, scrub = 0.8) => ({ trigger, start, end, scrub });

    // hero: the slider slowly pushes in and drifts up as the page scrolls away
    const hero = $('#hero');
    if (hero) {
      gsap.to($$('.hs-stage, .hs-vid', hero), {
        yPercent: 9, scale: 1.07, ease: 'none', transformOrigin: '50% 40%',
        scrollTrigger: sc(hero, 'top top', 'bottom top', true),
      });
    }

    // drifting ingredients: each moves at its own speed with a little spin
    Object.entries(decoOf).forEach(([sel, imgs]) => {
      const sec = $('.' + sel);
      imgs.forEach((im) => {
        const r = +im.dataset.r, s = +im.dataset.s * (desk ? 1 : 0.6);
        gsap.fromTo(im, { y: 150 * s, rotation: r - 18, scale: 0.7 },
          { y: -150 * s, rotation: r + 28, scale: 1, ease: 'none',
            scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1 } });
        // fade in quickly at the start of the pass, so items do not pop
        gsap.fromTo(im, { opacity: 0 }, { opacity: 1, ease: 'none',
          scrollTrigger: { trigger: sec, start: 'top 90%', end: 'top 55%', scrub: true } });
      });
    });

    // Pick: heading, cards, boxes and blobs
    const pick = $('.pick');
    if (pick) {
      const heading = $('.curve', pick);
      if (heading) gsap.fromTo(heading, { y: 60, scale: 0.8, rotation: -5, opacity: 0 },
        { y: 0, scale: 1, rotation: 0, opacity: 1, ease: 'none', scrollTrigger: sc(heading, 'top 95%', 'top 62%') });

      $$('.arch', pick).forEach((card, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        gsap.fromTo(card, { y: 130, x: desk ? side * 70 : 0, rotation: side * 5, scale: 0.9, opacity: 0 },
          { y: 0, x: 0, rotation: 0, scale: 1, opacity: 1, ease: 'none', scrollTrigger: sc(card, 'top 96%', 'top 48%') });

        const box = $('.card-box .box', card);
        const wrap = $('.card-box', card);
        const blob = $('.flow-blob', card);
        if (box) {
          gsap.fromTo(box, { y: 90, rotation: side * -20, scale: 0.65, opacity: 0.2, transformOrigin: '50% 100%' },
            { y: 0, rotation: 0, scale: 1, opacity: 1, ease: 'back.out(1.5)', scrollTrigger: sc(card, 'top 85%', 'top 38%', 0.9) });
        }
        if (wrap) {
          gsap.fromTo(wrap, { y: 0 }, { y: -34, ease: 'none', scrollTrigger: sc(card, 'top 40%', 'bottom top', 1) });
        }
        if (blob) {
          const path = $('path', blob);
          gsap.fromTo(blob, { scale: 0.3, rotation: -30, opacity: 0 },
            { scale: 1.05, rotation: 70 * side, opacity: 1, ease: 'none', scrollTrigger: { ...sc(card, 'top 92%', 'bottom top', 1),
              onUpdate: (self) => path.setAttribute('d', blobPath(self.progress * Math.PI * 4 + i, 0.14)) } });
        }
      });
    }

    // Promise: words and icons pop in one by one
    const promise = $('.promise');
    if (promise && units.length) {
      const eyebrow = $('.eyebrow', promise);
      if (eyebrow) gsap.fromTo(eyebrow, { y: 30, opacity: 0, letterSpacing: '.3em' }, { y: 0, opacity: 1, letterSpacing: '0em', ease: 'none', scrollTrigger: sc(promise, 'top 85%', 'top 55%') });
      const tl = gsap.timeline({ scrollTrigger: sc(promise, 'top 72%', 'center 42%', 1) });
      units.forEach((u, i) => {
        const icon = u.tagName.toLowerCase() === 'svg';
        tl.fromTo(u, icon ? { scale: 0, rotation: -180, opacity: 0 } : { y: 36, rotation: (i % 2 ? 4 : -4), opacity: 0 },
          { scale: 1, y: 0, rotation: 0, opacity: 1, ease: 'back.out(1.6)', duration: 1 }, i * 0.35);
      });
    }

    // Gift: the green card rises, the sticker swings in
    const gift = $('.gift');
    if (gift) {
      gsap.fromTo(gift, { y: 90, scale: 0.9, opacity: 0.2 }, { y: 0, scale: 1, opacity: 1, ease: 'none', scrollTrigger: sc(gift, 'top 98%', 'top 55%') });
      const fig = $('figure', gift), img = $('figure img', gift), cloud = $('.cloud', gift);
      if (fig) gsap.fromTo(fig, { y: 120, x: desk ? 80 : 0, opacity: 0, scale: 0.8 }, { y: 0, x: 0, opacity: 1, scale: 1, ease: 'back.out(1.4)', scrollTrigger: sc(gift, 'top 85%', 'top 30%', 1) });
      if (img) gsap.fromTo(img, { rotation: -14 }, { rotation: 0, ease: 'none', scrollTrigger: sc(gift, 'top 85%', 'center 40%', 1) });
      if (cloud) gsap.fromTo(cloud, { x: -60 }, { x: 80, ease: 'none', scrollTrigger: sc(gift, 'top bottom', 'bottom top', 1) });
    }

    // How: flower steps pop in and spin gently as you scroll
    const how = $('.how');
    if (how) {
      const h2 = $('h2', how);
      if (h2) gsap.fromTo(h2, { y: 50, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: sc(h2, 'top 95%', 'top 65%') });
      $$('ol > li', how).forEach((li, i) => {
        const petal = $('.petal', li), p = $('p', li), flower = $('.petal svg', li);
        const st = { trigger: li, start: 'top 92%', end: 'top 55%', scrub: 0.9 };
        if (petal) gsap.fromTo(petal, { scale: 0, rotation: -70 + i * 15, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, ease: 'back.out(1.7)', scrollTrigger: st });
        if (p) gsap.fromTo(p, { y: 30, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { ...st, start: 'top 85%', end: 'top 50%' } });
        if (flower) gsap.fromTo(flower, { rotation: 0 }, { rotation: 120 * (i % 2 ? -1 : 1), ease: 'none', scrollTrigger: { trigger: li, start: 'top bottom', end: 'bottom top', scrub: 1 } });
      });
    }

    // Footer: logo card and stickers drop in
    const footer = $('.footer');
    if (footer) {
      const st = { trigger: footer, start: 'top 92%', end: 'top 40%', scrub: 0.9 };
      const logo = $('.logo-card', footer), tag = $('.tagline', footer), nav = $('nav', footer);
      if (logo) gsap.fromTo(logo, { y: 70, scale: 0.8, rotation: -6, opacity: 0 }, { y: 0, scale: 1, rotation: 0, opacity: 1, ease: 'back.out(1.6)', scrollTrigger: st });
      if (tag) gsap.fromTo(tag, { y: 40, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { ...st, start: 'top 85%' } });
      if (nav) gsap.fromTo(nav, { y: 30, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { ...st, start: 'top 80%' } });
      $$('.stickers li', footer).forEach((li, i) => {
        gsap.fromTo(li, { y: 60, scale: 0.4, rotation: (i % 2 ? 1 : -1) * 18, opacity: 0 },
          { y: 0, scale: 1, rotation: 0, opacity: 1, ease: 'back.out(2)', scrollTrigger: { trigger: footer, start: `top ${75 - i * 4}%`, end: `top ${35 - i * 4}%`, scrub: 0.8 } });
      });
    }

    // positions change when images load or the story sections pin, so measure again once
    addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  });
})();
