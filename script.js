// Prices in rupees. null = not confirmed yet.
const PRODUCTS = {
  mix: { name: 'Happi Mix', price: 299, img: 'assets/box-mix.webp' }, // DEMO price, replace before launch
  yum: { name: 'Happi Yum', price: 349, img: 'assets/box-yum.webp' },
};
const KEY = 'truehappi-cart';
const $ = (s) => document.querySelector(s);
const rupees = (n) => '₹' + n.toLocaleString('en-IN');

document.querySelectorAll('[data-price]').forEach((el) => {
  const { price } = PRODUCTS[el.dataset.price];
  el.textContent = price === null ? 'Price to be added' : rupees(price);
  el.classList.toggle('tbc', price === null);
});

/* cart */
let cart = { mix: 0, yum: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const id in cart) cart[id] = Math.max(0, Math.floor(saved?.[id]) || 0);
} catch { /* storage unavailable or corrupt: start empty */ }

function render() {
  const ids = Object.keys(cart).filter((id) => cart[id] > 0);
  const count = ids.reduce((n, id) => n + cart[id], 0);
  $('#cartCount').textContent = count;
  $('#cartCount').hidden = !count;
  $('#cartBtn').setAttribute('aria-label', `Open cart, ${count} items`);

  $('#cartItems').innerHTML = ids.map((id) => {
    const p = PRODUCTS[id];
    return `<li><img src="${p.img}" alt="">
      <span class="info"><b>${p.name}</b><br>${p.price === null ? 'Price to be added' : rupees(p.price)}</span>
      <button type="button" data-step="-1" data-id="${id}" aria-label="Remove one ${p.name}">−</button>
      <b>${cart[id]}</b>
      <button type="button" data-step="1" data-id="${id}" aria-label="Add one ${p.name}">+</button></li>`;
  }).join('') || '<li>Your basket is empty. Pick your Happi!</li>';

  const known = ids.reduce((n, id) => n + (PRODUCTS[id].price ?? 0) * cart[id], 0);
  const missing = ids.some((id) => PRODUCTS[id].price === null);
  $('#cartTotal').textContent = !count ? ''
    : missing ? `Total: to be confirmed${known ? ` (${rupees(known)} + unpriced items)` : ''}`
    : `Total: ${rupees(known)}`;
  $('#checkout').disabled = !count;
  $('#checkoutNote').textContent = '';
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* ignore */ }
}

document.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add]');
  if (add) {
    const id = add.dataset.add;
    cart[id]++;
    render();
    $('#live').textContent = `${PRODUCTS[id].name} added to cart`;
    add.classList.remove('bounce');
    void add.offsetWidth; // restart the animation
    add.classList.add('bounce');
  }
  const step = e.target.closest('[data-step]');
  if (step) {
    cart[step.dataset.id] = Math.max(0, cart[step.dataset.id] + Number(step.dataset.step));
    render();
  }
});

const dialog = $('#cart');
$('#cartBtn').addEventListener('click', () => dialog.showModal());
$('#cartClose').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
$('#checkout').addEventListener('click', () => { location.href = 'checkout.html'; });
render();

/* mobile menu */
const nav = $('#nav'), menuBtn = $('#menuBtn');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', open);
};
menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ingredients appear one by one */
const items = document.querySelectorAll('.tower li, .column li');
if ('IntersectionObserver' in window) {
  let queue = 0;
  const io = new IntersectionObserver((entries) => {
    entries.filter((en) => en.isIntersecting).forEach((en) => {
      io.unobserve(en.target);
      setTimeout(() => { en.target.classList.add('in'); queue--; }, queue++ * 180);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  items.forEach((li) => io.observe(li));
} else {
  items.forEach((li) => li.classList.add('in'));
}

/* ingredient ring: ingredients sit on a big white ring; arrows / tap / auto-turn rotate it */
(() => {
  const ORBIT_ON = false; // simple tile layout is used instead of the ring
  if (!ORBIT_ON) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".story .tower, .story .column").forEach((list) => {
    const items = [...list.children];
    const n = items.length, wrap = n > 8, step = wrap ? 360 / n : 30;
    const orb = document.createElement("div");
    orb.className = "orb";
    list.before(orb); orb.append(list); list.classList.add("orb-items");
    const name = document.createElement("div"); name.className = "orb-name"; name.setAttribute("aria-hidden", "true");
    const ctl = document.createElement("div"); ctl.className = "orb-ctl";
    const mk = (t, l, d) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("aria-label", l); b.onclick = () => { go(d); pause(5000); }; ctl.append(b); return b; };
    const prev = mk("\u2190", "Previous ingredient", -1), next = mk("\u2192", "Next ingredient", 1);
    orb.append(name, ctl);
    const pbox = list.closest(".story").querySelector(".story-box"); if (pbox) orb.append(pbox);
    const head = list.closest(".story").querySelector("h2"); if (head) orb.prepend(head); // headline sits behind the box, inside the stage
    const label = (li) => li.querySelector("span").innerHTML.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
    let cur = 0, tgt = 0, raf = 0, held = 0, vis = false;
    const clampT = () => { if (!wrap) tgt = Math.max(0, Math.min(n - 1, tgt)); };
    function draw() {
      const R = parseFloat(getComputedStyle(orb).getPropertyValue("--R")) || 150;
      items.forEach((li, i) => {
        let a = ((i - cur) * step) % 360; if (a > 180) a -= 360; if (a <= -180) a += 360;
        const abs = Math.abs(a), k = Math.max(0, Math.min(1, (78 - abs) / 26));
        const sc = 0.62 + 0.38 * Math.max(0, 1 - abs / 70) + (abs < step / 2 ? 0.18 : 0);
        li.style.transform = "translate(-50%,-50%) rotate(" + a.toFixed(2) + "deg) translateX(" + (-R) + "px) rotate(" + (-a).toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
        li.style.opacity = k.toFixed(2); li.style.visibility = k > 0 ? "visible" : "hidden";
        li.style.zIndex = abs < step / 2 ? 3 : 1;
      });
      const idx = ((Math.round(cur) % n) + n) % n;
      if (name.dataset.i !== String(idx)) { name.dataset.i = idx; name.textContent = label(items[idx]); name.classList.remove("pop"); void name.offsetWidth; name.classList.add("pop"); }
      prev.disabled = !wrap && tgt <= 0; next.disabled = !wrap && tgt >= n - 1;
    }
    function frame() { cur += (tgt - cur) * 0.14; if (Math.abs(tgt - cur) < 0.002) cur = tgt; draw(); raf = cur === tgt ? 0 : requestAnimationFrame(frame); }
    function go(d) { tgt += d; clampT(); if (reduce) { cur = tgt; draw(); } else if (!raf) raf = requestAnimationFrame(frame); }
    function pause(ms) { held = Date.now() + ms; }
    items.forEach((li, i) => li.addEventListener("click", () => { let d = i - Math.round(cur); if (wrap) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; } tgt = Math.round(cur) + d; clampT(); pause(5000); if (!raf) raf = requestAnimationFrame(frame); }));
    // mouse drag (touch keeps scrolling the page)
    let drag = false, y0 = 0, t0 = 0;
    orb.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.target.closest("button")) return; drag = true; y0 = e.clientY; t0 = tgt; });
    addEventListener("pointermove", (e) => { if (!drag) return; tgt = t0 - (e.clientY - y0) / 60; clampT(); if (!raf) raf = requestAnimationFrame(frame); });
    addEventListener("pointerup", () => { if (!drag) return; drag = false; tgt = Math.round(tgt); clampT(); pause(5000); if (!raf) raf = requestAnimationFrame(frame); });
    new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(orb);
    orb.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pause(1e9); });
    orb.addEventListener("pointerleave", () => pause(1500));
    if (!reduce) setInterval(() => { if (!vis || document.hidden || Date.now() < held) return; if (!wrap && tgt >= n - 1) tgt = -1; go(1); }, 2600);
    addEventListener("resize", draw); draw();
  });
})();
